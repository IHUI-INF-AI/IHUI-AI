// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! 原生桌面 agent-control 桥(2026-12-01 立)。
//!
//! 为什么住在 Rust 而不是页面 hook:正式发布壳加载的是“桌面工作台”页面,实测
//! `useAgentControl` 不在这条挂载链上;继续往前端 chunk 里塞 hook 只能得到
//! “能力不上报 / 端点不在线 / execute 超时”。本模块直接在主进程里完成三件事:
//!
//!   1. 用主窗的登录态(`auth_token` cookie,或 `IHUI_DESKTOP_AGENT_TOKEN` 环境变量)
//!      向 api 上报 `endpoint:desktop` + `desktopBrowserActions`(15 个动作);
//!   2. 连 api 的 `/ws/notifications`,消费 `agent.action` 的 `desktop_browser` 指令;
//!   3. 直接调 Rust `embedded_browser_agent` 执行,并把回执 POST 回
//!      `/api/agent-control/result`。
//!
//! 这条链完全绕过页面 React,主窗页面即使是一张静态壳也能工作;浏览器动作仍然
//! 落在真正的 WebView2 上(与页面 hook 走的是同一个 Rust 执行面)。
//!
//! 只支持 `ws://`(本机/内网验证);生产 `wss://` 需要 TLS 层,当前先由
//! `IHUI_DESKTOP_AGENT_WS` 明确拒绝而不是静默降级。这样验证结果不会冒充线上。

use std::{
    collections::{HashMap, HashSet},
    env,
    io,
    sync::OnceLock,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    time::{sleep, timeout},
};

/// 与 `apps/web/src/hooks/use-agent-control.ts` 的 DESKTOP_BROWSER_ACTIONS
/// 以及 `embedded_browser_agent.rs` 的 AGENT_ACTIONS 逐字一致。
/// 少一个动作不是“少一个按钮”,而是端能力上报缺项 → 模型工具面直接少一项。
const DESKTOP_BROWSER_ACTIONS: &[&str] = &[
    "state",
    "navigate",
    "click",
    "type",
    "extract_dom",
    "scroll",
    "wait_for_element",
    "screenshot",
    "new_tab",
    "switch_tab",
    "close_tab",
    "back",
    "forward",
    "reload",
    "home",
];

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

fn agent_token(app: &AppHandle) -> Option<String> {
    if let Ok(v) = env::var("IHUI_DESKTOP_AGENT_TOKEN") {
        let v = v.trim().to_string();
        if !v.is_empty() {
            return Some(v);
        }
    }
    let win = app.get_webview_window("main")?;
    let cookies = win.cookies().ok()?;
    cookies
        .iter()
        .find(|c| c.name() == "auth_token")
        .map(|c| c.value().to_string())
        .filter(|v| !v.is_empty())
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
        "desktopBrowserActions": DESKTOP_BROWSER_ACTIONS,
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

fn ws_endpoint() -> Result<(String, u16, String), String> {
    let full = env::var("IHUI_DESKTOP_AGENT_WS")
        .unwrap_or_else(|_| format!("{}/ws/notifications", api_base().replace("http://", "ws://")));
    if let Some(rest) = full.strip_prefix("wss://") {
        let _ = rest;
        return Err("当前原生桥只支持 ws://(本机验证);生产 wss 需要 TLS 层".to_string());
    }
    let rest = full
        .strip_prefix("ws://")
        .ok_or_else(|| format!("IHUI_DESKTOP_AGENT_WS 不是 ws:// URL: {full}"))?;
    let (authority, path) = match rest.find('/') {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, "/ws/notifications"),
    };
    let (host, port) = match authority.rsplit_once(':') {
        Some((h, p)) => (h.to_string(), p.parse::<u16>().unwrap_or(80)),
        None => (authority.to_string(), 80),
    };
    if host.is_empty() {
        return Err(format!("IHUI_DESKTOP_AGENT_WS 缺 host: {full}"));
    }
    Ok((host, port, path.to_string()))
}

async fn ws_connect(ticket: &str) -> Result<TcpStream, String> {
    let (host, port, path) = ws_endpoint()?;
    let mut stream = TcpStream::connect((host.as_str(), port))
        .await
        .map_err(|e| format!("连接 {host}:{port} 失败: {e}"))?;
    let key = {
        // RFC 6455 的 Sec-WebSocket-Key 必须是 16 字节随机数的 base64(24 字符);
        // 之前用可变长度字符串当 key,@fastify/websocket 直接回 400 Bad Request。
        let mut bytes = [0u8; 16];
        let now = now_millis();
        for (i, b) in bytes.iter_mut().enumerate() {
            *b = ((now >> (i % 8 * 8)) & 0xff) as u8 ^ (std::process::id() as u8) ^ (i as u8);
        }
        B64.encode(bytes)
    };
    let sep = if path.contains('?') { '&' } else { '?' };
    let request = format!(
        "GET {path}{sep}token={ticket} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
    );
    stream
        .write_all(request.as_bytes())
        .await
        .map_err(|e| format!("WS 握手写入失败: {e}"))?;
    let mut head = Vec::with_capacity(1024);
    let mut b = [0u8; 1];
    loop {
        stream
            .read_exact(&mut b)
            .await
            .map_err(|e| format!("WS 握手读取失败: {e}"))?;
        head.push(b[0]);
        if head.ends_with(b"\r\n\r\n") {
            break;
        }
        if head.len() > 8192 {
            return Err("WS 握手响应头过长".to_string());
        }
    }
    let text = String::from_utf8_lossy(&head);
    if !text.starts_with("HTTP/1.1 101") && !text.starts_with("HTTP/1.0 101") {
        return Err(format!("WS 握手未升级: {}", text.chars().take(200).collect::<String>()));
    }
    Ok(stream)
}

async fn read_u8(stream: &mut TcpStream) -> io::Result<u8> {
    let mut b = [0u8; 1];
    stream.read_exact(&mut b).await?;
    Ok(b[0])
}

async fn read_frame(stream: &mut TcpStream) -> Result<(u8, Vec<u8>), String> {
    let b1 = read_u8(stream).await.map_err(|e| format!("WS 读帧失败: {e}"))?;
    let b2 = read_u8(stream).await.map_err(|e| format!("WS 读帧失败: {e}"))?;
    let opcode = b1 & 0x0f;
    let masked = b2 & 0x80 != 0;
    let mut len = (b2 & 0x7f) as usize;
    if len == 126 {
        let mut ext = [0u8; 2];
        stream.read_exact(&mut ext).await.map_err(|e| format!("WS 读帧长度失败: {e}"))?;
        len = u16::from_be_bytes(ext) as usize;
    } else if len == 127 {
        let mut ext = [0u8; 8];
        stream.read_exact(&mut ext).await.map_err(|e| format!("WS 读帧长度失败: {e}"))?;
        len = usize::try_from(u64::from_be_bytes(ext)).unwrap_or(usize::MAX);
    }
    if len > 4 * 1024 * 1024 {
        return Err(format!("WS 帧过大: {len}"));
    }
    let mut mask = [0u8; 4];
    if masked {
        stream.read_exact(&mut mask).await.map_err(|e| format!("WS 读 mask 失败: {e}"))?;
    }
    let mut payload = vec![0u8; len];
    stream.read_exact(&mut payload).await.map_err(|e| format!("WS 读 payload 失败: {e}"))?;
    if masked {
        for (i, b) in payload.iter_mut().enumerate() {
            *b ^= mask[i % 4];
        }
    }
    Ok((opcode, payload))
}

async fn write_frame(stream: &mut TcpStream, opcode: u8, payload: &[u8]) -> Result<(), String> {
    let mask = [
        (now_millis() % 251) as u8,
        (std::process::id() % 251) as u8,
        0x5a,
        0xa5,
    ];
    let mut frame = Vec::with_capacity(payload.len() + 14);
    frame.push(0x80 | opcode);
    if payload.len() < 126 {
        frame.push(0x80 | payload.len() as u8);
    } else if payload.len() <= u16::MAX as usize {
        frame.push(0x80 | 126);
        frame.extend_from_slice(&(payload.len() as u16).to_be_bytes());
    } else {
        frame.push(0x80 | 127);
        frame.extend_from_slice(&(payload.len() as u64).to_be_bytes());
    }
    frame.extend_from_slice(&mask);
    for (i, b) in payload.iter().enumerate() {
        frame.push(*b ^ mask[i % 4]);
    }
    stream
        .write_all(&frame)
        .await
        .map_err(|e| format!("WS 写帧失败: {e}"))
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

async fn ws_loop_once(app: &AppHandle, seen: &mut HashSet<String>, assignment_tokens: &mut HashMap<String, String>) -> Result<(), String> {
    let token = agent_token(app).ok_or_else(|| "没有登录态".to_string())?;
    let client = http_client()?;
    let ticket = ws_ticket(&client, &token).await?;
    let mut stream = ws_connect(&ticket).await?;
    log::info!("[desktop-agent-native] WS 已连接,等待 desktop_browser 指令");

    loop {
        let frame = match timeout(WS_IDLE_TIMEOUT, read_frame(&mut stream)).await {
            Ok(Ok((opcode, payload))) => (opcode, payload),
            Ok(Err(e)) => return Err(e),
            Err(_) => {
                // 空闲超时只发 ping,不立刻断;服务端保活帧会自然回来。
                if let Err(e) = write_frame(&mut stream, 0x9, b"ihui-native").await {
                    return Err(e);
                }
                continue;
            }
        };
        let (opcode, payload) = frame;
        match opcode {
            0x1 => {
                if let Some((request, _data, assignment)) = extract_action(&payload) {
                    let request_id = request
                        .get("requestId")
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                    if request_id.is_empty() || seen.contains(&request_id) {
                        continue;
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
            0x8 => return Err("服务端关闭 WS".to_string()),
            0x9 => {
                if let Err(e) = write_frame(&mut stream, 0xA, &payload).await {
                    return Err(e);
                }
            }
            0xA => {}
            _ => {}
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
