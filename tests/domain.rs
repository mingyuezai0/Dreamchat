use dreamchat_core::execute;
use serde_json::{json, Value};

fn run(op: &str, v: Value) -> Value {
    execute(op, v).unwrap()
}

#[test]
fn new_conversations_have_no_members() {
    for mode in ["dm", "story"] {
        let created = run("new", json!({"mode":mode,"think":"low","now":1}));
        assert_eq!(created["value"]["chars"], json!([]));
        assert_eq!(created["value"]["mode"], mode);
        assert_eq!(
            created["value"]["maxReplyLen"],
            if mode == "dm" { 50 } else { 150 }
        );
    }
}

#[test]
fn plain_mode_has_no_character_prompt_or_reply_cap() {
    let cv = run("new", json!({"mode":"plain","think":"off"}))["value"].clone();
    assert_eq!(cv["mode"], "plain");
    assert_eq!(cv["webSearch"], true);
    assert_eq!(cv["maxReplyLen"], 0);
    assert_eq!(cv["autoMemory"], false);
    assert_eq!(cv["chars"], json!([]));
    for op in ["conversation", "import"] {
        let result = run(op, json!({"value":cv}));
        assert_eq!(result["value"]["mode"], "plain");
        assert_eq!(result["value"]["webSearch"], true);
    }
    let messages = run(
        "messages",
        json!({"cv":cv, "history":[
            {"speakerId":"user","text":"找上文提到的红车"},
            {"speakerId":"assistant","text":"请发图"},
            {"speakerId":"user","text":"在哪里？","images":[{"url":"data:image/png;base64,ABC"}]}
        ]}),
    );
    assert_eq!(messages.as_array().unwrap().len(), 4);
    assert_eq!(messages[1]["content"], "找上文提到的红车");
    assert_eq!(messages[2]["content"], "请发图");
    assert_eq!(
        messages[3]["content"][1]["image_url"]["url"],
        "data:image/png;base64,ABC"
    );
}

#[test]
fn context_and_search_defaults_allow_explicit_overrides() {
    let settings = run("settings", json!({}));
    assert_eq!(settings["ctxLen"], 1_000_000);
    assert_eq!(settings["webSearch"], true);
    let old = run("settings", json!({"ctxLen":"128K","webSearch":false}));
    assert_eq!(old["ctxLen"], 128_000);
    assert_eq!(old["webSearch"], false);
    for mode in ["chat", "dm", "story"] {
        let cv = run("conversation", json!({"value":{"mode":mode}}));
        assert_eq!(cv["value"]["webSearch"], false);
        let opted = run(
            "conversation",
            json!({"value":{"mode":mode,"webSearch":true}}),
        );
        assert_eq!(opted["value"]["webSearch"], true);
    }
}

#[test]
fn conversion_is_idempotent_and_keeps_custom_fields() {
    for mode in ["chat", "story", "dm"] {
        let original = json!({"mode":mode,"name":"🌙","id":22,"world":"雨夜","apiKey":"private","maxReplyLen":50,
            "autoSummary":30000,"ctxLen":"40k","extension":{"key":[null,true,12.34]},
            "history":[{"id":521,"text":"🔖","speakerId":"user"}],"chars":[{"id":14,"name":"A","lastMemAt":2}]});
        let load = |v: Value| run("conversation", json!({"value":v,"seq":1,"think":"low"}));
        let saved = load(original.clone());
        let cv = &saved["value"];
        assert_eq!(cv["mode"], if mode == "dm" { "dm" } else { "story" });
        assert_eq!(cv["chars"][0]["lastMemAt"], 0);
        assert_eq!(cv["autoSummary"], 75);
        assert_eq!(cv["maxReplyLen"], 50);
        for k in ["extension", "apiKey", "history", "name", "world"] {
            assert_eq!(cv[k], original[k]);
        }
        assert_eq!(saved["seq"], 522);
        assert_eq!(load(cv.clone()), saved);
        let backup = run("backup", json!({"conv":cv,"now":"2026-12-29"}));
        assert!(backup["conv"].get("apiKey").is_none());
        assert_eq!(backup["conv"]["extension"], original["extension"]);
    }
}

#[test]
fn invalid_records_are_not_turned_into_blank_saves() {
    for bad in [
        json!("invalid"),
        json!({"chars":[null]}),
        json!({"history":[7]}),
    ] {
        assert!(execute("conversation", json!({"value":bad})).is_err());
    }
}

#[test]
fn stream_stops_at_complete_sentence_and_preserves_usage() {
    let frame = run(
        "stream",
        json!({"text":"🌕","cap":6,"lines":["bad","data: {",
        "data: {\"usage\":{\"prompt_tokens\":600},\"choices\":[{\"delta\":{\"content\":\"很好。再见\"}}]}"]}),
    );
    assert_eq!(frame["usage"]["prompt_tokens"], 600);
    assert_eq!(frame["cut"], 5);
    assert_eq!(frame["stop"], true);
    assert_eq!(
        run("stream", json!({"lines":["data: [DONE]"]}))["stop"],
        true
    );
}

#[test]
fn memory_uses_only_participating_rounds() {
    let history = json!([{"speakerId":"user"},{"speakerId":2},{"speakerId":"user"},{"speakerId":3},{"speakerId":2,"status":"streaming"}]);
    assert_eq!(
        run("memory", json!({"id":2,"history":history})),
        json!([0, 1])
    );
    let correction = run(
        "revise",
        json!({"through":35,"index":12,"before":3,"lost":4,"members":[2,5,7,8],"date":40,"length":22,"world":8}),
    );
    assert_eq!(
        correction,
        json!({"members":[2,3,3,4],"date":22,"world":4,"invalidate":true})
    );
}

#[test]
fn limits_and_calibration() {
    for (s, value) in [
        ("0.5M", 500000),
        ("1,000k", 1000000),
        ("50M", 20000000),
        ("2.2.4", 0),
        ("1e3", 0),
        ("10，0 K", 100000),
    ] {
        assert_eq!(run("contextLimit", json!(s)), value);
    }
    assert_eq!(
        run("calibration", json!({"ratio":1.2,"tokens":750,"chars":500})),
        json!(1.29)
    );
    assert!(run(
        "calibration",
        json!({"ratio":1.2,"tokens":1501,"chars":500})
    )
    .is_null());
}

#[test]
fn transition_precedes_people_and_duplicate_relations_are_filtered() {
    let chars = json!([{"id":1,"name":"转场","isTrans":true,"present":true},{"id":2,"name":"林","present":true},{"id":3,"name":"夏","present":false}]);
    let reply = run(
        "targets",
        json!({"chars":chars,"selected":[2,1],"text":"@夏"}),
    );
    assert_eq!(reply, json!({"targets":[0,1],"absent":[2]}));
    let edges = json!([{"a":"我","b":"林"},{"a":"林","b":"我"},{"a":"林","b":"杜撰"}]);
    assert_eq!(
        run("relations", json!({"names":["林"],"edges":edges})),
        json!([{"a":"我","b":"林","rel":"相识"}])
    );
}
