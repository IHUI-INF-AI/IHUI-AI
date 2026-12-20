// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 停靠内置浏览器的整页翻译：语言归一、长文分段、免费翻译接口解析与内存缓存。
//!
//! 页面文本的提取与回写由 `embedded_browser_dock` 里的注入脚本完成；
//! 这里只负责把文本送到免费接口（MyMemory，免密钥、零付费）并返回译文。
//! 纯函数全部可在无网络环境下单测，真实网络调用只发生在 `translate_texts`。

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{LazyLock, Mutex, OnceLock};
use std::time::Duration;

const API_ENDPOINT: &str = "https://api.mymemory.translated.net/get";
const MAX_CHUNK_BYTES: usize = 420;
const MAX_CACHE_ENTRIES: usize = 4000;
const API_MAX_ATTEMPTS: u32 = 3;

#[derive(Debug, PartialEq, Eq)]
enum ApiReply {
    Text(String),
    SameLanguage,
}

/// 把前端传来的界面语言归一成翻译目标语言白名单；未知值回落到简体中文。
pub fn normalize_target_lang(raw: Option<&str>) -> &'static str {
    let raw = raw.unwrap_or("").trim();
    if raw.eq_ignore_ascii_case("zh-tw") || raw.eq_ignore_ascii_case("zh-hk") {
        "zh-TW"
    } else if raw.eq_ignore_ascii_case("en") || raw.to_ascii_lowercase().starts_with("en-") {
        "en"
    } else if raw.eq_ignore_ascii_case("ja") || raw.to_ascii_lowercase().starts_with("ja-") {
        "ja"
    } else if raw.eq_ignore_ascii_case("ko") || raw.to_ascii_lowercase().starts_with("ko-") {
        "ko"
    } else {
        "zh-CN"
    }
}

/// 免费接口使用的目标语言代码（与界面语言代码分开，避免把 `en` 等简写直接透传）。
pub fn provider_target_lang(target_lang: &str) -> &'static str {
    match target_lang {
        "zh-TW" => "zh-TW",
        "en" => "en-US",
        "ja" => "ja-JP",
        "ko" => "ko-KR",
        _ => "zh-CN",
    }
}

/// 按 UTF-8 字节上限切分长文本：优先在句末标点或空格处断开，绝不切碎多字节字符。
pub fn split_text_chunks(text: &str, max_bytes: usize) -> Vec<String> {
    let max_bytes = max_bytes.max(8);
    if text.len() <= max_bytes {
        return vec![text.to_string()];
    }
    let mut out = Vec::new();
    let mut start = 0usize;
    while start < text.len() {
        let mut end = (start + max_bytes).min(text.len());
        while end > start && !text.is_char_boundary(end) {
            end -= 1;
        }
        if end < text.len() {
            let min_cut = start + max_bytes / 2;
            let slice = &text[start..end];
            let mut preferred = None;
            for (idx, ch) in slice.char_indices().rev() {
                if matches!(ch, '。' | '！' | '？' | '.' | '!' | '?' | '；' | ';' | '，' | ',' | ' ' | '\n') {
                    let abs = start + idx + ch.len_utf8();
                    if abs > min_cut {
                        preferred = Some(abs);
                        break;
                    }
                }
            }
            if let Some(cut) = preferred {
                end = cut;
            }
        }
        let piece = text[start..end].trim();
        if !piece.is_empty() {
            out.push(piece.to_string());
        }
        start = end;
    }
    out
}

fn decode_html_entities(input: &str) -> String {
    input
        .replace("&quot;", "\"")
        .replace("&#34;", "\"")
        .replace("&#39;", "'")
        .replace("&#x27;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
}

/// 解析 MyMemory 返回体。`responseStatus` 新版可能是数字也可能是字符串，两者都接受。
fn interpret_response_body(body: &str) -> Result<ApiReply, String> {
    let parsed: serde_json::Value =
        serde_json::from_str(body).map_err(|e| format!("翻译服务返回内容无法解析: {e}"))?;
    let status_text = match parsed.get("responseStatus") {
        Some(serde_json::Value::Number(n)) => n.as_i64().map(|v| v.to_string()).unwrap_or_default(),
        Some(serde_json::Value::String(s)) => s.trim().to_string(),
        Some(other) => other.to_string(),
        None => String::new(),
    };
    let details = parsed
        .get("responseDetails")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .to_string();
    let translated = parsed
        .get("responseData")
        .and_then(|d| d.get("translatedText"))
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    if status_text == "200" && !translated.is_empty() {
        let upper = translated.to_ascii_uppercase();
        if upper.starts_with("MYMEMORY WARNING") || upper.contains("USED ALL YOUR FREE") {
            return Err("免费翻译服务今日额度已用尽，请明天再试或减少一次翻译的文本量".to_string());
        }
        return Ok(ApiReply::Text(decode_html_entities(&translated)));
    }
    let upper_details = details.to_ascii_uppercase();
    if upper_details.contains("SELECT TWO DISTINCT LANGUAGES") {
        return Ok(ApiReply::SameLanguage);
    }
    if status_text == "403" || status_text == "429" || upper_details.contains("QUOTA") || upper_details.contains("LIMIT") {
        return Err("免费翻译服务暂时受限（额度用尽或请求过于频繁），请稍后再试".to_string());
    }
    if !details.is_empty() {
        return Err(format!("翻译服务返回错误: {details}"));
    }
    Err(format!("翻译服务返回异常状态: {status_text}"))
}

static TRANSLATION_CACHE: LazyLock<Mutex<HashMap<String, String>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));
static CACHE_FILE: OnceLock<PathBuf> = OnceLock::new();
static CACHE_HYDRATED: AtomicBool = AtomicBool::new(false);

/// 指定落盘文件并首次载入磁盘缓存；重复调用只生效第一次。
pub fn set_cache_file(path: PathBuf) {
    if CACHE_FILE.set(path).is_ok() {
        hydrate_cache();
    }
}

fn hydrate_cache() {
    if CACHE_HYDRATED.swap(true, Ordering::SeqCst) {
        return;
    }
    let Some(path) = CACHE_FILE.get() else {
        return;
    };
    let Ok(raw) = std::fs::read_to_string(path) else {
        return;
    };
    let Ok(loaded) = serde_json::from_str::<HashMap<String, String>>(&raw) else {
        return;
    };
    let mut guard = TRANSLATION_CACHE.lock().unwrap_or_else(|e| e.into_inner());
    for (key, value) in loaded {
        if guard.len() >= MAX_CACHE_ENTRIES {
            break;
        }
        guard.insert(key, value);
    }
}

fn persist_cache() {
    let Some(path) = CACHE_FILE.get() else {
        return;
    };
    let snapshot = TRANSLATION_CACHE
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    let Ok(text) = serde_json::to_string(&snapshot) else {
        return;
    };
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, text).is_ok() && std::fs::rename(&tmp, path).is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
}

fn cache_get(key: &str) -> Option<String> {
    TRANSLATION_CACHE
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(key)
        .cloned()
}

fn cache_put(key: String, value: String) {
    let mut guard = TRANSLATION_CACHE.lock().unwrap_or_else(|e| e.into_inner());
    if guard.len() >= MAX_CACHE_ENTRIES {
        guard.clear();
    }
    guard.insert(key, value);
}

fn build_client() -> Result<reqwest::Client, String> {
    let mut builder = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("ihui-desktop-browser-translate/1.0");
    #[cfg(windows)]
    if let Some(proxy) = crate::auto_refresh::system_proxy_url() {
        if let Ok(px) = reqwest::Proxy::all(&proxy) {
            builder = builder.proxy(px);
        }
    }
    builder.build().map_err(|e| format!("创建翻译请求客户端失败: {e}"))
}

async fn fetch_translation(
    client: &reqwest::Client,
    provider_lang: &str,
    text: &str,
) -> Result<ApiReply, String> {
    let langpair = format!("Autodetect|{provider_lang}");
    let mut last_error = String::new();
    for attempt in 0..API_MAX_ATTEMPTS {
        let res = client
            .get(API_ENDPOINT)
            .query(&[("q", text), ("langpair", langpair.as_str())])
            .send()
            .await;
        match res {
            Ok(resp) => {
                let status = resp.status();
                let body = match resp.text().await {
                    Ok(body) => body,
                    Err(e) => {
                        last_error = format!("读取翻译响应失败: {e}");
                        if attempt + 1 < API_MAX_ATTEMPTS {
                            let _ = crate::embedded_browser_dock::spawn_blocking_sleep(
                                Duration::from_millis(500 * (attempt as u64 + 1)),
                            )
                            .await;
                            continue;
                        }
                        return Err(last_error);
                    }
                };
                if status.as_u16() == 429 || status.is_server_error() {
                    last_error = if status.as_u16() == 429 {
                        "免费翻译服务请求过于频繁，请稍后再试".to_string()
                    } else {
                        format!("免费翻译服务暂时不可用（HTTP {}）", status.as_u16())
                    };
                    if attempt + 1 < API_MAX_ATTEMPTS {
                        let _ = crate::embedded_browser_dock::spawn_blocking_sleep(
                            Duration::from_millis(700 * (attempt as u64 + 1)),
                        )
                        .await;
                        continue;
                    }
                    return Err(last_error);
                }
                return interpret_response_body(&body);
            }
            Err(e) => {
                last_error = if e.is_timeout() {
                    "页面翻译超时，请检查网络后重试".to_string()
                } else {
                    format!("请求免费翻译服务失败: {e}")
                };
                if attempt + 1 < API_MAX_ATTEMPTS {
                    let _ = crate::embedded_browser_dock::spawn_blocking_sleep(
                        Duration::from_millis(500 * (attempt as u64 + 1)),
                    )
                    .await;
                    continue;
                }
            }
        }
    }
    Err(last_error)
}

/// 批量翻译去重后的文本，返回「原文 -> 译文」映射（键与传入字符串逐字一致）。
pub async fn translate_texts(
    target_lang: &str,
    texts: &[String],
) -> Result<HashMap<String, String>, String> {
    let provider_lang = provider_target_lang(target_lang);
    let client = build_client()?;
    let joiner = if provider_lang == "en-US" { " " } else { "" };
    let mut out = HashMap::new();
    let mut fetched_any = false;
    for text in texts {
        let key = text.trim().to_string();
        if key.is_empty() {
            continue;
        }
        let parts = split_text_chunks(&key, MAX_CHUNK_BYTES);
        let mut translated_parts = Vec::with_capacity(parts.len());
        for part in parts {
            let cache_key = format!("{provider_lang}\u{1f}{part}");
            if let Some(hit) = cache_get(&cache_key) {
                translated_parts.push(hit);
                continue;
            }
            let reply = fetch_translation(&client, provider_lang, &part).await?;
            let rendered = match reply {
                ApiReply::Text(t) => t,
                ApiReply::SameLanguage => part.clone(),
            };
            cache_put(cache_key, rendered.clone());
            fetched_any = true;
            translated_parts.push(rendered);
            let _ = crate::embedded_browser_dock::spawn_blocking_sleep(Duration::from_millis(40)).await;
        }
        let translated = translated_parts.join(joiner);
        if !translated.trim().is_empty() {
            out.insert(text.clone(), translated);
        }
    }
    if fetched_any {
        persist_cache();
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_locale_to_supported_target() {
        assert_eq!(normalize_target_lang(Some("zh-CN")), "zh-CN");
        assert_eq!(normalize_target_lang(Some("zh-TW")), "zh-TW");
        assert_eq!(normalize_target_lang(Some("zh-HK")), "zh-TW");
        assert_eq!(normalize_target_lang(Some("en")), "en");
        assert_eq!(normalize_target_lang(Some("en-GB")), "en");
        assert_eq!(normalize_target_lang(Some("ja")), "ja");
        assert_eq!(normalize_target_lang(Some("ko")), "ko");
        assert_eq!(normalize_target_lang(Some("fr")), "zh-CN");
        assert_eq!(normalize_target_lang(None), "zh-CN");
    }

    #[test]
    fn provider_lang_codes_match_my_memory() {
        assert_eq!(provider_target_lang("zh-CN"), "zh-CN");
        assert_eq!(provider_target_lang("zh-TW"), "zh-TW");
        assert_eq!(provider_target_lang("en"), "en-US");
        assert_eq!(provider_target_lang("ja"), "ja-JP");
        assert_eq!(provider_target_lang("ko"), "ko-KR");
    }

    #[test]
    fn splits_long_text_without_breaking_utf8() {
        let short = "Hello world";
        assert_eq!(split_text_chunks(short, 420), vec!["Hello world".to_string()]);
        let long = "这是一段很长的中文，用来验证分段时不会把多字节字符切碎。".repeat(12);
        let chunks = split_text_chunks(&long, 90);
        assert!(chunks.len() > 1, "长文必须被切成多段");
        for chunk in &chunks {
            assert!(chunk.len() <= 90);
            assert!(!chunk.is_empty());
        }
        let joined: String = chunks.concat();
        assert_eq!(joined.replace(char::is_whitespace, ""), long.replace(char::is_whitespace, ""));
    }

    #[test]
    fn parses_success_response_and_entities() {
        let body = r#"{"responseData":{"translatedText":"&lt;b&gt;Hello&lt;/b&gt; &amp; &quot;friends&quot;"},"responseStatus":200}"#;
        assert_eq!(
            interpret_response_body(body).unwrap(),
            ApiReply::Text("<b>Hello</b> & \"friends\"".to_string())
        );
        let str_status = r#"{"responseData":{"translatedText":"你好世界"},"responseStatus":"200"}"#;
        assert_eq!(
            interpret_response_body(str_status).unwrap(),
            ApiReply::Text("你好世界".to_string())
        );
    }

    #[test]
    fn disk_cache_hydrates_and_persists() {
        let path = std::env::temp_dir().join(format!(
            "ihui-translate-cache-test-{}.json",
            std::process::id()
        ));
        let mut seeded = HashMap::new();
        seeded.insert("en-US\u{1f}Hello".to_string(), "你好".to_string());
        std::fs::write(&path, serde_json::to_string(&seeded).unwrap()).unwrap();
        set_cache_file(path.clone());
        assert_eq!(
            cache_get("en-US\u{1f}Hello").as_deref(),
            Some("你好"),
            "启动后应从磁盘缓存恢复已有译文"
        );
        cache_put("zh-CN\u{1f}World".to_string(), "世界".to_string());
        persist_cache();
        let saved: HashMap<String, String> =
            serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(saved.get("en-US\u{1f}Hello").map(String::as_str), Some("你好"));
        assert_eq!(saved.get("zh-CN\u{1f}World").map(String::as_str), Some("世界"));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn parses_same_language_and_quota_errors() {
        let same = r#"{"responseData":{"translatedText":"PLEASE SELECT TWO DISTINCT LANGUAGES"},"responseStatus":403,"responseDetails":"PLEASE SELECT TWO DISTINCT LANGUAGES"}"#;
        assert_eq!(interpret_response_body(same).unwrap(), ApiReply::SameLanguage);
        let quota = r#"{"responseData":{"translatedText":"MYMEMORY WARNING: YOU USED ALL YOUR FREE QUOTA FOR TODAY"},"responseStatus":200}"#;
        let err = interpret_response_body(quota).unwrap_err();
        assert!(err.contains("额度"), "额度报错应给出可读提示: {err}");
        let limited = r#"{"responseStatus":429,"responseDetails":"Too many requests"}"#;
        assert!(interpret_response_body(limited).is_err());
    }
}