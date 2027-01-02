//! Dreamchat domain layer. The host owns storage, time, randomness, network and DOM.
mod archive;
mod chat;
mod context;
mod prompt;

use serde_json::{json, Value as V};

fn list(v: &V) -> &[V] {
    v.as_array().map(Vec::as_slice).unwrap_or(&[])
}
fn text(v: &V) -> &str {
    v.as_str().unwrap_or_default()
}
fn or<'a>(v: &'a V, default: &'a str) -> &'a str {
    v.as_str().filter(|v| !v.is_empty()).unwrap_or(default)
}
fn yes(v: &V) -> bool {
    match v {
        V::Bool(b) => *b,
        V::Number(n) => n.as_f64() != Some(0.),
        V::String(s) => !s.is_empty(),
        V::Null => false,
        _ => true,
    }
}

pub fn execute(op: &str, mut data: V) -> Result<V, &'static str> {
    Ok(match op {
        "settings" => archive::settings(data),
        "new" | "conversation" | "import" | "library" => archive::records(op, data)?,
        "backup" => {
            let mut cv = data["conv"].take();
            let fields = cv.as_object_mut().ok_or("会话格式错误")?;
            // Local profile ids and endpoints have no meaning on the receiving device.
            for key in [
                "apiKey",
                "apiBase",
                "model",
                "profileId",
                "useGlobalKeyModel",
            ] {
                fields.shift_remove(key);
            }
            json!({"__mengyu_backup__":true,"version":1,"app":"梦语","exportedAt":data["now"],"conv":cv})
        }
        "contextLimit" => json!(context::limit(&data)),
        "memory" => context::participation(&data),
        "calibration" => context::calibrate(&data),
        "revise" => context::revision(&data),
        "targets" => chat::targets(&data),
        "messages" => prompt::build(&data),
        "options" => chat::options(&data),
        "stream" => chat::stream(&data),
        "relations" => chat::relations(&data),
        _ => return Err("未知的梦语核心操作"),
    })
}

// One synchronous call per request. JS only holds a view between reserve and run,
// and copies the response before another call can grow or reuse Wasm memory.
#[cfg(target_arch = "wasm32")]
mod wasm {
    use super::*;
    use std::cell::RefCell;
    thread_local! { static IO: RefCell<Vec<u8>> = const {RefCell::new(Vec::new())}; }

    #[no_mangle]
    pub extern "C" fn reserve(len: usize) -> *mut u8 {
        IO.with_borrow_mut(|buf| {
            buf.resize(len, 0);
            buf.as_mut_ptr()
        })
    }
    #[no_mangle]
    pub extern "C" fn run() -> *const u8 {
        IO.with_borrow_mut(|buf| {
            let result = serde_json::from_slice::<(String, V)>(buf)
                .map_err(|_| "读取数据失败，原存档未改动")
                .and_then(|(op, data)| execute(&op, data));
            buf.clear();
            let response = match result {
                Ok(value) => (None, value),
                Err(reason) => (Some(reason), V::Null),
            };
            serde_json::to_writer(&mut *buf, &response).unwrap();
            buf.as_ptr()
        })
    }
    #[no_mangle]
    pub extern "C" fn size() -> usize {
        IO.with_borrow(Vec::len)
    }
}
