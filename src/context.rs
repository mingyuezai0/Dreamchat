use crate::{json, list, text, V};

pub const DEFAULT_LIMIT: u64 = 1_000_000;

pub fn limit(v: &V) -> u64 {
    if let Some(n) = v.as_f64() {
        return n.round().clamp(0., 20_000_000.) as u64;
    }
    let s: String = text(v)
        .chars()
        .filter(|c| !c.is_whitespace() && !matches!(c, ',' | '，' | '\u{feff}'))
        .collect();
    let (digits, mult) = match s.as_bytes().last() {
        Some(b'k' | b'K') => (&s[..s.len() - 1], 1000.),
        Some(b'm' | b'M') => (&s[..s.len() - 1], 1_000_000.),
        _ => (s.as_str(), 1.),
    };
    if digits.starts_with('.')
        || digits.ends_with('.')
        || !digits.bytes().all(|c| c.is_ascii_digit() || c == b'.')
    {
        return 0;
    }
    let n = digits.parse::<f64>().unwrap_or_default();
    if !n.is_finite() {
        return 0;
    }
    (n * mult).round().min(20_000_000.) as u64
}

pub fn summary_percent(value: f64, limit: u64) -> u64 {
    if value <= 0. {
        return 0;
    }
    if matches!(value, 50. | 75. | 100.) {
        return value as u64;
    }
    let pct = (value / limit as f64 * 100.).round() as u64;
    [50_u64, 75, 100]
        .into_iter()
        .min_by_key(|n| n.abs_diff(pct))
        .unwrap()
}
pub fn valid_ratio(v: &V) -> bool {
    v.as_f64().is_some_and(|r| r > 0.3 && r < 3.)
}
pub fn calibrate(args: &V) -> V {
    let chars = args["chars"].as_f64().unwrap_or_default();
    let tokens = args["tokens"].as_f64().unwrap_or_default();
    if chars < 200. || tokens <= 0. || tokens > chars * 3. {
        return V::Null;
    }
    let old = if valid_ratio(&args["ratio"]) {
        args["ratio"].as_f64().unwrap()
    } else {
        1.
    };
    json!(((old * 0.7 + tokens / chars * 0.3) * 1000.).round() / 1000.)
}

// Return indices to preserve live message identity and avoid moving image payloads.
pub fn participation(args: &V) -> V {
    let history = list(&args["history"]);
    let mut recent: Vec<_> = history
        .iter()
        .enumerate()
        .rev()
        .take(25)
        .filter(|(_, m)| m["status"] != "streaming")
        .take(24)
        .collect();
    recent.reverse();
    let mut result = Vec::new();
    let mut start = 0;
    while start < recent.len() {
        let mut end = start + 1;
        while end < recent.len() && recent[end].1["speakerId"] != "user" {
            end += 1;
        }
        let round = &recent[start..end];
        if round.iter().any(|(_, m)| m["speakerId"] == args["id"]) {
            result.extend(round.iter().map(|(i, _)| *i));
        }
        start = end;
    }
    json!(result)
}

pub fn revision(args: &V) -> V {
    let before = args["before"].as_u64().unwrap_or_default();
    let lost = args["lost"].as_u64().unwrap_or_default();
    let adjust = |v: &V| {
        let n = v.as_u64().unwrap_or_default();
        if n > before {
            before.max(n.saturating_sub(lost))
        } else {
            n
        }
    };
    json!({
        "invalidate":args["index"].as_u64().unwrap_or_default()<args["through"].as_u64().unwrap_or_default(),
        "members":list(&args["members"]).iter().map(adjust).collect::<Vec<_>>(),
        "world":adjust(&args["world"]),
        "date":args["date"].as_u64().unwrap_or_default().min(args["length"].as_u64().unwrap_or_default())
    })
}
