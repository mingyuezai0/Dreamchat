//! Keep unrecognised properties and their order, including plugin data in old saves.
//! Opening a save and importing a conversation share exactly one normalisation path.
use crate::{context, json, list, or, text, yes, V};
type Error = &'static str;
type Items<'a> = Result<&'a mut Vec<V>, Error>;

fn array<'a>(v: &'a mut V, key: &str) -> Items<'a> {
    if !v.is_object() {
        return Err("记录格式错误");
    }
    if !v[key].is_array() {
        v[key] = json!([]);
    }
    v[key].as_array_mut().ok_or("列表格式错误")
}
fn strings(v: &mut V, keys: &[&str]) {
    for &key in keys {
        if !v[key].is_string() {
            v[key] = json!("");
        }
    }
}
fn flag(v: &mut V, k: &str, default: bool) {
    if !v[k].is_boolean() {
        v[k] = json!(default);
    }
}
fn temperature(v: &mut V, k: &str, default: f64) {
    if !v[k].as_f64().is_some_and(|t| (0.0..=2.0).contains(&t)) {
        v[k] = json!(default);
    }
}
fn level(v: &mut V, default: &V) {
    if !matches!(
        text(&v["thinkLevel"]),
        "off" | "low" | "medium" | "high" | "xhigh" | "max"
    ) {
        v["thinkLevel"] = default.clone();
    }
}
pub fn settings(mut v: V) -> V {
    if !v.is_object() {
        v = json!({});
    }
    v.as_object_mut().unwrap().shift_remove("thinking");
    v["apiBase"] = json!(or(&v["apiBase"], "https://api.deepseek.com/v1"));
    v["model"] = json!(or(&v["model"], "deepseek-v4-flash"));
    strings(&mut v, &["apiKey"]);
    level(&mut v, &json!("high"));
    if !matches!(text(&v["motion"]), "full" | "less" | "off") {
        v["motion"] = json!("full");
    }
    if !matches!(text(&v["theme"]), "dark" | "scroll") {
        v["theme"] = json!("default");
    }
    if v["relMode"] != "name" {
        v["relMode"] = json!("avatar");
    }
    let faces = match v["diceFaces"].as_u64() {
        Some(n @ (4 | 6 | 8 | 12)) => n,
        _ => 6,
    };
    v["diceFaces"] = json!(faces);
    if list(&v["diceLabels"]).len() != faces as usize {
        v["diceLabels"] = V::Null;
    }
    flag(&mut v, "hideChipAvatar", false);
    flag(&mut v, "keepReplyTop", true);
    flag(&mut v, "webSearch", true);
    temperature(&mut v, "contTemp", 0.7);
    let limit = context::limit(&v["ctxLen"]);
    v["ctxLen"] = json!(if limit == 0 {
        context::DEFAULT_LIMIT
    } else {
        limit
    });
    v
}

// Retain the existing story wire format so even older readers render a group correctly.
fn canonical_mode(mode: &V) -> &'static str {
    match text(mode) {
        "dm" => "dm",
        "plain" => "plain",
        // In 0.5.1 and earlier "chat" was a multi-character group.
        _ => "story",
    }
}

struct Sequence(u64);
impl Sequence {
    fn fresh(&mut self) -> V {
        let id = self.0;
        self.0 = self.0.saturating_add(1);
        json!(id)
    }
    fn assign(&mut self, item: &mut V) -> Result<(), Error> {
        if !item.is_object() {
            return Err("记录格式错误，已保留原始数据");
        }
        if !item["id"].is_number() || !yes(&item["id"]) {
            item["id"] = self.fresh();
        } else if let Some(id) = item["id"].as_u64() {
            self.0 = self.0.max(id.saturating_add(1));
        }
        Ok(())
    }
    fn keywords(&mut self, item: &mut V, key: &str) -> Result<(), Error> {
        let keywords = array(item, key)?;
        keywords.retain(V::is_object);
        for k in keywords {
            strings(k, &["key", "detail"]);
            if !k["id"].is_number() {
                k["id"] = self.fresh();
            }
        }
        Ok(())
    }
    fn member(&mut self, c: &mut V) -> Result<(), Error> {
        if !c.is_object() {
            return Err("角色格式错误");
        }
        if c.get("present").is_none() {
            c["present"] = json!(true);
        }
        strings(c, &["memory"]);
        if !matches!(text(&c["role"]), "main" | "minor" | "extra") {
            c["role"] = json!("minor");
        }
        Ok(())
    }

    fn create(&mut self, mut args: V) -> Result<V, Error> {
        for c in array(&mut args, "chars")? {
            self.member(c)?;
            self.assign(c)?;
        }
        for m in array(&mut args, "history")? {
            self.assign(m)?;
        }
        let plain = args["mode"] == "plain";
        Ok(json!({
            "id":self.fresh(),"mode":canonical_mode(&args["mode"]),"name":args["name"],"chars":args["chars"],"history":args["history"],
            "selectedNext":[],"randomOrder":false,"world":"","worldMem":"","worldMemAt":0,"player":"",
            "breakPrompt":"","apiKey":"","avatar":null,"autoMemory":!plain,"summary":"","summaryTs":0,
            "webSearch":plain,
            "autoSummary":0,"maxReplyLen":if plain{0}else if args["mode"]=="dm"{50}else{150},"minReplyLen":5,"forceLen":0,"forceOn":false,
            "temperature":0.9,"contTemp":0.7,"thinkLevel":args["think"],"ctxLen":0,"calDate":"",
            "calAt":0,"relations":[],"relationsTs":0,"createdAt":args["now"],"lastActiveAt":args["now"]
        }))
    }

    fn conversation(&mut self, args: &mut V, import: bool) -> Result<V, Error> {
        let mut v = args["value"].take();
        if !v.is_object() {
            return Err("会话格式错误");
        }
        for k in ["chars", "history", "selectedNext", "relations"] {
            array(&mut v, k)?;
        }
        flag(&mut v, "randomOrder", false);
        v["name"] = json!(or(&v["name"], if import { "未命名群聊" } else { "群聊" }));
        strings(
            &mut v,
            &[
                "world",
                "worldMem",
                "player",
                "apiKey",
                "apiBase",
                "model",
                "summary",
                "breakPrompt",
            ],
        );
        for k in [
            "worldMemAt",
            "summaryTs",
            "autoSummary",
            "calAt",
            "usageIn",
            "usageOut",
            "usageCalls",
            "relationsTs",
        ] {
            if !v[k].is_number() {
                v[k] = json!(0);
            }
        }
        flag(&mut v, "autoMemory", true);
        v["mode"] = json!(canonical_mode(&v["mode"]));
        let plain = v["mode"] == "plain";
        flag(&mut v, "webSearch", plain);
        let max = if plain {
            0
        } else if v["mode"] == "story" {
            150
        } else {
            50
        };
        if plain {
            v["autoMemory"] = json!(false);
            v["maxReplyLen"] = json!(0);
            v["forceOn"] = json!(false);
            v["autoSummary"] = json!(0);
        }
        for (k, default) in [("maxReplyLen", max), ("minReplyLen", 5), ("forceLen", 0)] {
            if !v[k].as_f64().is_some_and(|n| n >= 0.) {
                v[k] = json!(default);
            }
        }
        flag(&mut v, "forceOn", false);
        temperature(&mut v, "temperature", 0.9);
        temperature(&mut v, "contTemp", 0.7);
        level(&mut v, &args["think"]);
        let limit = context::limit(&v["ctxLen"]);
        v["ctxLen"] = json!(limit);
        let total = if limit > 0 {
            limit
        } else {
            args["global"]
                .as_u64()
                .filter(|n| *n > 0)
                .unwrap_or(context::DEFAULT_LIMIT)
        };
        v["autoSummary"] = json!(context::summary_percent(
            v["autoSummary"].as_f64().unwrap_or_default(),
            total
        ));
        if !yes(&args["validDate"]) {
            v["calDate"] = json!("");
        }
        if !context::valid_ratio(&v["tokRatio"]) {
            v["tokRatio"] = json!(0);
        }
        if !yes(&v["avatar"]["mode"]) {
            v["avatar"] = V::Null;
        }
        flag(&mut v, "compressMem", false);
        self.keywords(&mut v, "worldKeywords")?;
        let count = list(&v["history"])
            .iter()
            .filter(|m| m["speakerId"] == "user")
            .count() as u64;
        let chars = array(&mut v, "chars")?;
        chars.retain(|c| !yes(&c["isNpc"]));
        for c in chars.iter_mut() {
            self.member(c)?;
            if import {
                c["name"] = json!(or(&c["name"], "AI"));
            }
            self.keywords(c, "keywords")?;
            if !import {
                self.assign(c)?;
            }
            if !c["lastMemAt"].as_u64().is_some_and(|n| n <= count) {
                c["lastMemAt"] = json!(0);
            }
        }
        if import {
            let id = self.fresh();
            for c in chars {
                self.assign(c)?;
            }
            v["id"] = id;
            v["lastActiveAt"] = args["now"].take();
        }
        if v["worldMemAt"].as_f64().unwrap_or(0.) > count as f64 {
            v["worldMemAt"] = json!(0);
        }
        for m in array(&mut v, "history")? {
            self.assign(m)?;
        }
        if !import {
            self.assign(&mut v)?;
        }
        Ok(v)
    }

    fn library(&mut self, mut args: V) -> Result<V, Error> {
        let mut items = args["value"].take();
        for c in array(&mut items, "cards")? {
            self.entry(c, &args["avatar"], &["persona", "memory", "firstMes"])?;
        }
        let bin = array(&mut items, "trash")?;
        bin.retain(|t| {
            t["data"].is_object() && matches!(text(&t["kind"]), "card" | "world" | "conv")
        });
        bin.truncate(30);
        for t in bin {
            if t["kind"] == "conv" {
                t["data"]["mode"] = json!(canonical_mode(&t["data"]["mode"]));
            }
            if !t["id"].is_number() {
                t["id"] = self.fresh();
            }
            if !t["name"].is_string() {
                t["name"] = json!("未命名");
            }
            if !t["at"].is_number() {
                t["at"] = args["now"].clone();
            }
        }
        for w in array(&mut items, "worlds")? {
            self.entry(w, &args["worldCover"], &["world"])?;
        }
        Ok(items)
    }
    fn entry(&mut self, v: &mut V, avatar: &V, keys: &[&str]) -> Result<(), Error> {
        if !v.is_object() {
            return Err("资料格式错误");
        }
        v["name"] = json!(or(&v["name"], "未命名"));
        if !yes(&v["avatar"]["mode"]) {
            v["avatar"] = avatar.clone();
        }
        strings(v, keys);
        self.keywords(v, "keywords")?;
        self.assign(v)
    }
}

pub fn records(op: &str, mut args: V) -> Result<V, Error> {
    let mut seq = Sequence(args["seq"].as_u64().unwrap_or(1));
    let value = match op {
        "new" => seq.create(args)?,
        "library" => seq.library(args)?,
        "conversation" | "import" => seq.conversation(&mut args, op == "import")?,
        _ => return Err("未知记录类型"),
    };
    Ok(json!({"seq":seq.0,"value":value}))
}
