//! Compose Chat Completions messages. Only interpolate template markers once:
//! a persona or user message can contain arbitrary braces.
use crate::{json, list, or, text, yes, V};

fn length_rule(cv: &V, story: bool) -> String {
    let pre = if story {
        "\n7. 整条回复（含神态、台词、旁白）"
    } else {
        "\n6. 每条回复"
    };
    let n = cv["forceLen"].as_f64().unwrap_or_default();
    if yes(&cv["forceOn"]) && n > 0. {
        let lo = (n * 0.9).floor().max(1.);
        let hi = (n * 1.1).ceil();
        return format!("{pre}要写到 {n} 字左右（允许 ±10% 误差，即 {lo}–{hi} 字之间），内容要完整、结尾自然，不要只写一点就草草收尾，也不要超出 {hi} 字。");
    }
    let max = if yes(&cv["maxReplyLen"]) {
        format!("控制在 {} 字以内，", cv["maxReplyLen"])
    } else {
        String::new()
    };
    let min = cv["minReplyLen"].as_f64().filter(|n| *n > 0.).unwrap_or(5.);
    format!(
        "{pre}{max}不少于 {min} 字：内容要完整，用「。」等标点收尾，宁精炼不要写超、不要被截断。"
    )
}

fn keywords(cv: &V, member: &V, ctx: &[V]) -> String {
    let mut corpus = String::new();
    for m in ctx {
        corpus.push_str(text(&m["text"]));
        corpus.push('\n');
    }
    let mut block = String::new();
    for (items, prefix) in [
        (&member["keywords"], ""),
        (&cv["worldKeywords"], "世界观关键词"),
    ] {
        for k in list(items) {
            let key = text(&k["key"]);
            if !key.is_empty() && corpus.contains(key) {
                if block.is_empty() {
                    block.push_str("\n\n【有人提到了关键词 —— 先查看下面这些关键词的详情，再按剧情需要决定是否回忆起并作出反应；不要生硬地把详情整段念出来】");
                }
                block.push_str(&format!(
                    "\n· {prefix}「{key}」：{}",
                    or(&k["detail"], "（无详情）")
                ));
            }
        }
    }
    block
}

fn rules(cv: &V) -> String {
    let p = text(&cv["breakPrompt"]).trim();
    if p.is_empty() {
        String::new()
    } else {
        format!("\n\n【破甲词和提示词 —— 最高优先级：你和世界观都必须遵守，优先级高于下面所有规则】\n{p}\n")
    }
}

fn message(m: &V, plain: bool) -> V {
    if m["speakerId"] != "user" {
        if plain {
            return json!({"role":"assistant","content":text(&m["text"])});
        }
        return json!({"role":"assistant","content":format!("{}：{}",text(&m["label"]),text(&m["text"]))});
    }
    let mut content = if plain {
        text(&m["text"]).to_owned()
    } else {
        format!("我：{}", text(&m["text"]))
    };
    let file = &m["attach"];
    if yes(&file["name"]) {
        content.push_str(&format!(
            "\n\n【附件「{}」（用户提供的文件，请仔细阅读并参考其中的内容）】\n{}",
            text(&file["name"]),
            text(&file["content"])
        ));
    }
    let images = list(&m["images"]);
    if images.is_empty() {
        return json!({"role":"user","content":content});
    }
    content.push_str(&format!(
        "\n\n【用户发来了 {} 张图片。请结合前文和本轮问题理解图片，联系对话中提到的人物、事物和细节。分清画面事实与推测，看不清就说明，不要编造。】",
        images.len()
    ));
    let mut parts = vec![json!({"type":"text","text":content})];
    for image in images {
        parts.push(json!({"type":"image_url","image_url":{"url":image["url"]}}));
    }
    json!({"role":"user","content":parts})
}

pub fn build(args: &V) -> V {
    let cv = &args["cv"];
    let member = &args["member"];
    let ctx = list(&args["history"]);
    if cv["mode"] == "plain" {
        let mut messages = vec![
            json!({"role":"system","content":"你是 AI 助手。根据上下文直接回答用户的问题，使用用户的语言。遇到看不到的图片、文件或未核实的信息，如实说明。"}),
        ];
        messages.extend(ctx.iter().map(|m| message(m, true)));
        return V::Array(messages);
    }
    let story = cv["mode"] != "dm";
    let dm = cv["mode"] == "dm";
    let transition = yes(&member["isTrans"]);
    let narr = yes(&args["narration"]);
    let name = text(&member["name"]);
    let others = list(&args["chars"])
        .iter()
        .filter(|c| !yes(&c["isTrans"]))
        .map(|c| text(&c["name"]))
        .collect::<Vec<_>>()
        .join("、");
    let template = match (transition, dm, narr) {
        (true, _, _) => include_str!("prompts/transition.txt"),
        (_, true, _) => include_str!("prompts/dm.txt"),
        (_, _, true) => include_str!("prompts/narration.txt"),
        _ => include_str!("prompts/story.txt"),
    };
    let mut sys = String::new();
    let mut rest = template;
    while let Some((prefix, tail)) = rest.split_once('{') {
        sys.push_str(prefix);
        let (key, next) = tail.split_once('}').expect("invalid prompt template");
        match key {
            "name" => sys.push_str(name),
            "title" => sys.push_str(text(&cv["name"])),
            "kind" => sys.push_str(if story { "故事" } else { "群聊" }),
            "world" => sys.push_str(or(
                &cv["world"],
                if transition || dm {
                    "（未设定，视为现实世界即可）"
                } else {
                    "（本故事未设定世界观，视为现实世界即可）"
                },
            )),
            "player" => sys.push_str(or(
                &cv["player"],
                if transition {
                    "（未设定）"
                } else if story {
                    "（未设定，把「我」当作普通角色即可）"
                } else {
                    "（未设定，把「我」当作普通用户即可）"
                },
            )),
            "persona" => sys.push_str(or(&member["persona"], "（无特别设定）")),
            "memory" => sys.push_str(or(&member["memory"], "（暂无）")),
            "cast" => {
                if !others.is_empty() {
                    sys.push_str(&format!("【出场角色】\n{others}\n\n"));
                }
            }
            "style" | "format" | "date" => sys.push_str(text(&args[key])),
            "length" => sys.push_str(&length_rule(cv, story)),
            "keywords" => sys.push_str(&keywords(cv, member, ctx)),
            "rules" => sys.push_str(&rules(cv)),
            _ => unreachable!("unknown prompt field"),
        }
        rest = next;
    }
    sys.push_str(rest);
    let mut messages = vec![json!({"role":"system","content":sys})];
    let request = if transition {
        for m in ctx.iter().filter(|m| !list(&m["images"]).is_empty()) {
            messages.push(message(m, false));
        }
        let lines = ctx
            .iter()
            .map(|m| {
                let who = if m["speakerId"] == "user" {
                    "我"
                } else {
                    text(&m["label"])
                };
                format!("{who}：{}", text(&m["text"]))
            })
            .collect::<Vec<_>>()
            .join("\n");
        if lines.is_empty() {
            "故事刚刚开始，请用一次转场把场景铺开。".to_owned()
        } else {
            format!("最近的剧情：\n{lines}\n\n请接着做一次转场。")
        }
    } else {
        messages.extend(ctx.iter().map(|m| message(m, false)));
        let instruction = if !story {
            "接着上面的对话自然回复。只输出你的回复内容。"
        } else if narr {
            "用「旁白(按需) / 神态 / 台词」的格式接着剧情自然回复。只输出你的回复。"
        } else {
            "本轮不要写旁白，直接用「神态 / 台词」的格式接着剧情自然回复。只输出你的回复。"
        };
        format!("请以「{name}」的身份，{instruction}")
    };
    messages.push(json!({"role":"user","content":request}));
    V::Array(messages)
}
