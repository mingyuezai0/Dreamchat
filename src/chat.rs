use crate::{json, list, text, yes, V};
use std::collections::HashSet;

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "host")]
extern "C" {
    fn random() -> f64;
}
fn draw() -> f64 {
    #[cfg(target_arch = "wasm32")]
    // Host function has no arguments or access to Rust references.
    unsafe {
        random()
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        0.5
    }
}

pub fn targets(args: &V) -> V {
    let members = list(&args["chars"]);
    let selected = list(&args["selected"]);
    let mut targets = Vec::new();
    let mut absent = Vec::new();
    if args["mode"] == "dm" {
        if let Some(i) = members.iter().rposition(|c| yes(&c["present"])) {
            targets.push(i);
        }
    } else {
        for id in selected {
            if let Some(i) = members.iter().position(|c| c["id"] == *id) {
                if yes(&members[i]["present"]) {
                    targets.push(i);
                }
            }
        }
        for (i, c) in members.iter().enumerate() {
            let name = text(&c["name"]);
            if yes(&c["isTrans"]) || name.is_empty() || !text(&args["text"]).contains(name) {
                continue;
            }
            if !yes(&c["present"]) {
                absent.push(i);
            } else if !selected.contains(&c["id"]) {
                targets.push(i);
            }
        }
        if yes(&args["random"]) {
            for i in (1..targets.len()).rev() {
                targets.swap(i, (draw() * (i + 1) as f64) as usize);
            }
        }
        if let Some(i) = targets.iter().position(|&i| yes(&members[i]["isTrans"])) {
            targets[..=i].rotate_right(1);
        }
    }
    json!({"targets":targets,"absent":absent})
}

pub fn options(args: &V) -> V {
    let thinking = args["level"] != "off";
    let official = yes(&args["official"]);
    let mut body =
        json!({"model":args["model"],"stream":true,"stream_options":{"include_usage":true}});
    if official {
        body["thinking"] = json!({"type":if thinking{"enabled"}else{"disabled"}});
    }
    if thinking {
        body["reasoning_effort"] = args["level"].clone();
    }
    if !official || !thinking {
        body["temperature"] = args["temperature"].clone();
    }
    body
}

// Keep JS UTF-16 offsets so a cap is identical to String.slice even around emoji.
fn sentence_end(s: &str, cap: usize) -> usize {
    s.encode_utf16()
        .take(cap)
        .enumerate()
        .filter_map(|(i, c)| {
            if "。！？…\n\"”".encode_utf16().any(|p| p == c) {
                Some(i + 1)
            } else {
                None
            }
        })
        .last()
        .unwrap_or(cap)
}

// The browser decodes the byte stream and holds the last partial line between reads.
pub fn stream(args: &V) -> V {
    let mut stop = false;
    let mut delta = String::new();
    let mut usage = V::Null;
    let cap = args["cap"].as_u64().unwrap_or_default() as usize;
    let prefix = text(&args["text"]);
    let mut length = prefix.encode_utf16().count();
    let mut cut = None;
    for line in list(&args["lines"]) {
        let Some(payload) = text(line).trim().strip_prefix("data:").map(str::trim) else {
            continue;
        };
        if payload == "[DONE]" {
            stop = true;
            break;
        }
        let Ok(mut j) = serde_json::from_str::<V>(payload) else {
            continue;
        };
        if j["usage"]["prompt_tokens"].is_number() {
            usage = j["usage"].take();
        }
        let part = text(&j["choices"][0]["delta"]["content"]);
        if part.is_empty() {
            continue;
        }
        if cap > 0 && length >= cap {
            stop = true;
            break;
        }
        delta.push_str(part);
        length += part.encode_utf16().count();
        if cap > 0 && length >= cap {
            cut = Some(sentence_end(&format!("{prefix}{delta}"), cap));
            stop = true;
            break;
        }
    }
    json!({"delta":delta,"cut":cut,"stop":stop,"usage":usage})
}

pub fn relations(args: &V) -> V {
    let names = list(&args["names"]);
    let corpus = text(&args["corpus"]);
    let accept = |name: &str| {
        name == "我"
            || names.iter().any(|n| n == name)
            || ((2..=8).contains(&name.encode_utf16().count())
                && !matches!(name, "旁白" | "叙述" | "神态" | "动作" | "台词" | "玩家")
                && corpus.contains(name))
    };
    let mut seen = HashSet::new();
    let mut edges = vec![];
    for edge in list(&args["edges"]) {
        let (Some(a), Some(b)) = (edge["a"].as_str(), edge["b"].as_str()) else {
            continue;
        };
        let (a, b) = (a.trim(), b.trim());
        if a == b || !accept(a) || !accept(b) || !seen.insert((a.min(b), a.max(b))) {
            continue;
        }
        let rel = text(&edge["rel"]).trim();
        edges.push(json!({"a":a,"b":b,"rel":if rel.is_empty(){"相识"}else{rel}}));
    }
    V::Array(edges)
}
