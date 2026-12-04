// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 原生桌面 agent-control 桥(2026-12-01 立)。
//!
//! 为什么住在 Rust 而不是页面 hook:正式发布壳加载的是“桌面工作台”页面,实测
//! `useAgentControl` 不在这条挂载链上;继续往前端 chunk 里塞 hook 只能得到
//! “能力不上报 / 端点不在线 / execute 超时”。本模块直接在主进程里完成三件事:
//!
//!   1. 用主窗的登录态(`auth_token` cookie,或 `IHUI_DESKTOP_AGENT_TOKEN` 环境变量)
//!      向 api 上报 `endpoint:desktop` + `desktopBrowserActions`(18 个动作:15 基础 + 交收权三动作);
//!   2. 连 api 的 `/ws/notifications`,消费 `agent.action` 的 `desktop_browser` 指令;
//!   3. 直接调 Rust `embedded_browser_agent` 执行,并把回执 POST 回
//!      `/api/agent-control/result`。
//!
//! 这条链完全绕过页面 React,主窗页面即使是一张静态壳也能工作;浏览器动作仍然
//! 落在真正的 WebView2 上(与页面 hook 走的是同一个 Rust 执行面)。
//!
//! 支持 `ws://` 与 `wss://`;生产 TLS 根证书走 webpki-roots,由
//! `tokio-tungstenite` 处理握手、帧、ping/pong,避免自写 TLS/帧层。

use std::{
    collections::{HashMap, HashSet},
    env,
    sync::{Mutex, OnceLock},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tokio::time::{sleep, timeout};
use tokio_tungstenite::{connect_async, tungstenite::Message};

// 动作面单一真相源(2026-12-04 收口)。
//
// 此前本文件抄了一份 `DESKTOP_BROWSER_ACTIONS`,只列了 15 个基础动作,漏掉
// `control`/`handoff`/`resume` —— 而本模块头注释第 12 行写着"18 个动作",自检
// (`desktop_browser_selftest.rs`)也硬性要求 ≥18,于是三层自相矛盾:注释说 18、
// 常量写 15、自检判红。后果不是显示问题:能力上报经 `/api/agent-control/capability`
// 上去就是 15,服务端据此认定端侧不认交收权,模型工具面直接少三项。
//
// 现在直接引用 `embedded_browser_agent::AGENT_ACTIONS`——执行面与上报面同一份常量,
// 结构上不可能再漂移(仓规 §0.6 单一真相源)。web 侧 `use-agent-control.ts` 与
// ai-service 的 `_DESKTOP_BROWSER_ACTIONS` 跨语言,由守门 `check-desktop-browser-actions-parity.mjs` 对账。
use crate::embedded_browser_agent::AGENT_ACTIONS;

const CAPABILITY_INTERVAL: Duration = Duration::from_secs(60);
const RECONNECT_INTERVAL: Duration = Duration::from_secs(5);
const WS_IDLE_TIMEOUT: Duration = Duration::from_secs(35);

static INSTANCE_ID: OnceLock<String> = OnceLock::new();

fn instance_id() -> &'static str {
    INSTANCE_ID.get_or_init(|| format!("desktop-native-{}", std::process::id()))
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn api_base() -> String {
    env::var("IHUI_DESKTOP_AGENT_API")
        .ok()
        .map(|v| v.trim().trim_end_matches('/').to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "http://127.0.0.1:8802".to_string())
}

/// 主窗 `auth_token` cookie 在 main webview 旁边再挂子 webview(dock)后，`win.cookies()`
/// 会间歇性返回空；桥不能因此把自己判成“未登录”。首次取到的 token 缓存住，
/// 后续 cookie 读不到时继续用缓存（登出/换号时 cookie 仍会覆盖缓存）。
fn token_cache() -> &'static Mutex<Option<String>> {
    static CACHE: OnceLock<Mutex<Option<String>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(None))
}

fn cached_token() -> Option<String> {
    token_cache().lock().ok().and_then(|g| g.clone())
}

fn remember_token(token: &str) {
    if let Ok(mut g) = token_cache().lock() {
        *g = Some(token.to_string());
    }
}

/// 登录态取值序的唯一实现:环境变量 → 主窗 cookie → 首次成功缓存。
/// `pub(crate)` 是为了让 `desktop_browser_selftest` 复用同一条取值序,
/// 而不是自建第二套(自建必然漂移:自检只认 cookie,产品还认环境变量)。
pub(crate) fn agent_token(app: &AppHandle) -> Option<String> {
    if let Ok(v) = env::var("IHUI_DESKTOP_AGENT_TOKEN") {
        let v = v.trim().to_string();
        if !v.is_empty() {
            remember_token(&v);
            return Some(v);
        }
    }
    if let Some(win) = app.get_webview_window("main") {
        if let Ok(cookies) = win.cookies() {
            if let Some(c) = cookies.iter().find(|c| c.name() == "auth_token") {
                let v = c.value().trim().to_string();
                if !v.is_empty() {
                    remember_token(&v);
                    return Some(v);
                }
            }
        }
    }
    cached_token()
}

fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        // 本机验证时系统代理 127.0.0.1:7897 会把 127.0.0.1 也劫走;这里明确 no_proxy。
        .no_proxy()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("构建 HTTP client 失败: {e}"))
}

async fn post_json(
    client: &reqwest::Client,
    url: &str,
    token: &str,
    body: &Value,
) -> Result<Value, String> {
    let resp = client
        .post(url)
        .bearer_auth(token)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .body(body.to_string())
        .send()
        .await
        .map_err(|e| format!("POST {url} 失败: {e}"))?;
    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("读取 {url} 响应失败: {e}"))?;
    if !status.is_success() {
        return Err(format!(
            "POST {url} HTTP {status}: {}",
            text.chars().take(300).collect::<String>()
        ));
    }
    serde_json::from_str::<Value>(&text)
        .map_err(|e| format!("解析 {url} 响应失败: {e}(前300字:{})", text.chars().take(300).collect::<String>()))
    }

async fn capability_report(app: &AppHandle) -> Result<Value, String> {
    let token = agent_token(app).ok_or_else(|| "没有 auth_token / IHUI_DESKTOP_AGENT_TOKEN".to_string())?;
    let client = http_client()?;
    let body = json!({
        "endpoint": "desktop",
        "instanceId": instance_id(),
        "browserActions": [],
        "desktopBrowserActions": AGENT_ACTIONS,
        "computerActions": [],
        "reportedAt": now_millis().to_string(),
        "version": env!("CARGO_PKG_VERSION"),
    });
    let url = format!("{}/api/agent-control/capability", api_base());
    post_json(&client, &url, &token, &body).await
}

/// POST `/ws/ticket`(根路径)和 `/api/ws/ticket`(带 api 前缀)两路都试:
/// 不同部署版本把 ws 插件挂在不同的前缀上,端上只认一条就会“明明登录了却连不上”。
async fn ws_ticket(client: &reqwest::Client, token: &str) -> Result<String, String> {
    let mut last = String::new();
    for path in ["/ws/ticket", "/api/ws/ticket"] {
        let url = format!("{}{}", api_base(), path);
        match client
            .post(&url)
            .bearer_auth(token)
            .header("Accept", "application/json")
            .send()
            .await
        {
            Ok(resp) => {
                let status = resp.status();
                let text = resp.text().await.unwrap_or_default();
                if !status.is_success() {
                    last = format!("POST {url} HTTP {status}: {}", text.chars().take(200).collect::<String>());
                    continue;
                }
                let v: Value = match serde_json::from_str(&text) {
                    Ok(v) => v,
                    Err(e) => {
                        last = format!("解析 {url} 失败: {e}");
                        continue;
                    }
                };
                let field = v
                    .get("data")
                    .and_then(|d| d.get("wsToken").or_else(|| d.get("ticket")))
                    .and_then(Value::as_str)
                    .unwrap_or("");
                if !field.is_empty() && field != "***" {
                    return Ok(field.to_string());
                }
                last = format!("{url} 没有返回可用 wsToken: {}", text.chars().take(200).collect::<String>());
            }
            Err(e) => last = format!("POST {url} 失败: {e}"),
        }
    }
    Err(last)
}

fn ws_url(ticket: &str) -> Result<String, String> {
    let api = api_base();
    let default_url = if let Some(rest) = api.strip_prefix("https://") {
        format!("wss://{rest}/ws/notifications")
    } else if let Some(rest) = api.strip_prefix("http://") {
        format!("ws://{rest}/ws/notifications")
    } else {
        return Err(format!("IHUI_DESKTOP_AGENT_API 既不是 http:// 也不是 https://: {api}"));
    };
    let full = env::var("IHUI_DESKTOP_AGENT_WS").unwrap_or(default_url);
    if !full.starts_with("ws://") && !full.starts_with("wss://") {
        return Err(format!("IHUI_DESKTOP_AGENT_WS 不是 ws/wss URL: {full}"));
    }
    let sep = if full.contains('?') { '&' } else { '?' };
    Ok(format!("{full}{sep}token={ticket}"))
}

fn extract_action(payload: &[u8]) -> Option<(Value, Value, Option<Value>)> {
    let v: Value = serde_json::from_slice(payload).ok()?;
    let data = if v.get("type").and_then(Value::as_str) == Some("notification") {
        v.get("data")?.clone()
    } else if let Some(inner) = v.get("notification") {
        if inner.get("type").and_then(Value::as_str) == Some("notification") {
            inner.get("data")?.clone()
        } else {
            inner.clone()
        }
    } else {
        v.clone()
    };
    if data.get("type").and_then(Value::as_str) != Some("agent.action") {
        return None;
    }
    let request = data.get("request")?.clone();
    let assignment = data.get("assignment").cloned();
    Some((request, data, assignment))
}

async fn handle_action(app: &AppHandle, request: &Value, assignment: Option<&Value>) {
    if request.get("category").and_then(Value::as_str) != Some("desktop_browser") {
        return;
    }
    let request_id = request
        .get("requestId")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if request_id.is_empty() {
        return;
    }
    if let Some(a) = assignment {
        let ep = a.get("endpoint").and_then(Value::as_str);
        let inst = a.get("instanceId").and_then(Value::as_str);
        if ep != Some("desktop") || inst != Some(instance_id()) {
            log::warn!(
                "[desktop-agent-native] 指令 {request_id} 非本实例: {:?}/{:?},忽略",
                ep,
                inst
            );
            return;
        }
    }
    let action = match request.get("action").and_then(Value::as_str) {
        Some(a) => a.to_string(),
        None => return,
    };
    let params = request.get("params").cloned().unwrap_or_else(|| json!({}));
    let token = match agent_token(app) {
        Some(t) => t,
        None => {
            log::warn!("[desktop-agent-native] 执行 {request_id} 时没有登录态,回执失败");
            return;
        }
    };
    let started = Instant::now();
    let result = crate::embedded_browser_agent::embedded_browser_agent(
        app.clone(),
        action.clone(),
        Some(params),
    )
    .await;
    let duration = started.elapsed().as_millis() as u64;
    let (success, data, error, code) = match result {
        Ok(data) => {
            let ok = data.get("ok").and_then(Value::as_bool) != Some(false);
            if ok {
                (true, Some(data), None::<String>, None::<String>)
            } else {
                let msg = data
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("内置浏览器动作失败")
                    .to_string();
                (false, Some(data), Some(msg), Some("EXECUTION_FAILED".to_string()))
            }
        }
        Err(e) => (false, None, Some(e), Some("EXECUTION_FAILED".to_string())),
    };
    let mut body = json!({
        "requestId": request_id,
        "success": success,
        "durationMs": duration,
        "executedBy": "desktop",
    });
    if let Some(d) = data {
        body["data"] = d;
    }
    if let Some(e) = error {
        body["error"] = Value::String(e);
    }
    if let Some(c) = code {
        body["errorCode"] = Value::String(c);
    }
    if let Some(a) = assignment {
        if let Some(t) = a.get("token").and_then(Value::as_str) {
            body["responded"] = json!({
                "instanceId": instance_id(),
                "assignmentToken": t,
            });
        }
    }
    match http_client() {
        Ok(client) => {
            let url = format!("{}/api/agent-control/result", api_base());
            match post_json(&client, &url, &token, &body).await {
                Ok(v) => log::info!(
                    "[desktop-agent-native] {request_id} {action} → success={success} {duration}ms,回执 {:?}",
                    v.get("code")
                ),
                Err(e) => log::warn!("[desktop-agent-native] {request_id} 回执失败: {e}"),
            }
        }
        Err(e) => log::warn!("[desktop-agent-native] {request_id} 回执 client 失败: {e}"),
    }
}

async fn dispatch_payload(
    app: &AppHandle,
    payload: &[u8],
    seen: &mut HashSet<String>,
    assignment_tokens: &mut HashMap<String, String>,
) {
    if let Some((request, _data, assignment)) = extract_action(payload) {
        let request_id = request
            .get("requestId")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        if request_id.is_empty() || seen.contains(&request_id) {
            return;
        }
        seen.insert(request_id.clone());
        if seen.len() > 1024 {
            seen.clear();
        }
        if let Some(a) = &assignment {
            if let Some(t) = a.get("token").and_then(Value::as_str) {
                assignment_tokens.insert(request_id.clone(), t.to_string());
            }
        }
        handle_action(app, &request, assignment.as_ref()).await;
    }
}

async fn ws_loop_once(app: &AppHandle, seen: &mut HashSet<String>, assignment_tokens: &mut HashMap<String, String>) -> Result<(), String> {
    let token = agent_token(app).ok_or_else(|| "没有登录态".to_string())?;
    let client = http_client()?;
    let ticket = ws_ticket(&client, &token).await?;
    let url = ws_url(&ticket)?;
    let (mut ws, resp) = connect_async(&url)
        .await
        .map_err(|e| format!("WS 连接失败 {}: {e}", url.split('?').next().unwrap_or("")))?;
    log::info!(
        "[desktop-agent-native] WS 已连接 HTTP {},等待 desktop_browser 指令",
        resp.status()
    );

    loop {
        let msg = match timeout(WS_IDLE_TIMEOUT, ws.next()).await {
            Ok(Some(Ok(msg))) => msg,
            Ok(Some(Err(e))) => return Err(format!("WS 读消息失败: {e}")),
            Ok(None) => return Err("WS 流结束".to_string()),
            Err(_) => {
                // 空闲超时只发 ping,不立刻断;服务端保活帧会自然回来。
                ws.send(Message::Ping(Vec::new().into()))
                    .await
                    .map_err(|e| format!("WS ping 失败: {e}"))?;
                continue;
            }
        };
        match msg {
            Message::Text(text) => {
                dispatch_payload(app, text.as_bytes(), seen, assignment_tokens).await;
            }
            Message::Binary(binary) => {
                dispatch_payload(app, binary.as_ref(), seen, assignment_tokens).await;
            }
            Message::Ping(payload) => {
                ws.send(Message::Pong(payload))
                    .await
                    .map_err(|e| format!("WS pong 失败: {e}"))?;
            }
            Message::Close(_) => return Err("服务端关闭 WS".to_string()),
            Message::Pong(_) | Message::Frame(_) => {}
        }
    }
}

pub fn spawn(app: AppHandle) {
    // 能力上报:每 60s 一次。登录态可能晚于首帧到达,所以没 token 时也每 10s 重试。
    let cap_app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut last_token_missing = false;
        loop {
            if agent_token(&cap_app).is_some() {
                last_token_missing = false;
                match capability_report(&cap_app).await {
                    Ok(v) => log::info!(
                        "[desktop-agent-native] 能力上报 OK: {}",
                        v.get("data").and_then(|d| d.get("instanceId")).and_then(Value::as_str).unwrap_or(instance_id())
                    ),
                    Err(e) => log::warn!("[desktop-agent-native] 能力上报失败: {e}"),
                }
                sleep(CAPABILITY_INTERVAL).await;
            } else {
                if !last_token_missing {
                    log::warn!("[desktop-agent-native] 还没有登录态;每 10s 重试,不冒充已注册");
                    last_token_missing = true;
                }
                sleep(Duration::from_secs(10)).await;
            }
        }
    });

    // WS 消费:断线自动重连。连接成功就持续收帧;任何错误只回日志,主进程不退出。
    tauri::async_runtime::spawn(async move {
        let mut seen: HashSet<String> = HashSet::new();
        let mut assignment_tokens: HashMap<String, String> = HashMap::new();
        loop {
            if let Err(e) = ws_loop_once(&app, &mut seen, &mut assignment_tokens).await {
                log::warn!("[desktop-agent-native] WS 断开/未连上: {e};{}s 后重连", RECONNECT_INTERVAL.as_secs());
            }
            sleep(RECONNECT_INTERVAL).await;
        }
    });
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
