//! 原生常驻看屏守护(第105批,2026-12-29)。
//!
//! 立因:此前显式后台看屏(30fps 视频流)完全由 Web 页面的 `use-realtime-voice` 轮询驱动 ——
//! 主窗页面一关/卸载,取帧循环就停,服务端语音流连接也随页面断开,看屏即中断。本模块在桌面
//! 主进程里常驻一条**不依赖任何页面**的异步任务:自己连 `/ws/voice/stream`,发 `watch_start`,
//! 按 33ms 节拍从原生视频流引擎取帧并上送 `screen_frame`,直到显式关闭或进程退出。
//!
//! 入口全部挂在既有 `desktop_hud_action` 窄桥(不新增 Tauri 命令/IPC 白名单):
//! - `watch-daemon:start[:会话标识]` 开启(默认关闭,显式授权;并把偏好写入 skydive-settings),
//! - `watch-daemon:stop` 关闭(清偏好并停原生引擎),
//! - `watch-daemon:status` 查询运行态(连接/上送帧数/最近错误)。
//! 应用启动时若 `watch_daemon_enabled` 为真,`lib.rs` setup 会自动恢复守护线程;配合托盘常驻与
//! 开机自启,主窗关闭/隐藏期间仍持续看屏。
//!
//! 诚实边界:
//! - 仍跑在桌面主进程内:主进程被彻底退出后停止(独立系统服务/独立进程守护仍未实现);
//! - 鉴权复用主窗 `auth_token`(经 `desktop_agent_bridge::agent_token`)缓存,未登录时按退避重试;
//! - 服务端 `watch_start` 首次校验依赖主进程既有的桌面原生桥在线(读取前台窗口),
//!   桥未上线时服务端回 `reason=unavailable`,本模块每 5 秒重发一次直到可用;
//! - 与页面同时开启看屏时共用同一个原生引擎会话与帧槽,可能互相取走帧(同一用户同一时刻只应
//!   由一端驱动看屏);`superseded`(被新连接接管)时不再重发 `watch_start`。

use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, LazyLock, Mutex, MutexGuard,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tauri::AppHandle;
use tokio::time::timeout;
use tokio_tungstenite::{connect_async, tungstenite::Message};

/// 未显式给会话标识时的默认看屏会话名。
const DEFAULT_SESSION: &str = "watch_daemon";
/// 与 30fps 视频流引擎一致的取帧节拍(33ms 一拍)。
const VIDEO_TICK_MS: u64 = 33;
/// 单次等待服务端下行消息的时间片,保证 33ms 取帧不被阻塞。
const READ_SLICE_MS: u64 = 12;
/// 连接心跳周期:与网页语音客户端一致,10 秒一次 ping。
const PING_INTERVAL_MS: u64 = 10_000;
/// 服务端 `unavailable`(桌面桥未上线)时的 `watch_start` 重发周期。
const WATCH_RETRY_MS: u64 = 5_000;
/// 取帧逻辑每拍最多轮询的显示器数,与服务端 `LIVE_SCREEN_MAX_DISPLAYS` 一致。
const MAX_DAEMON_DISPLAYS: usize = 4;
/// 未登录 / 建连失败时的重连退避:1s 起步翻倍,上限 30s。
const BACKOFF_INITIAL_MS: u64 = 1_000;
const BACKOFF_MAX_MS: u64 = 30_000;
/// 尚未取到登录令牌时的等待间隔。
const TOKEN_WAIT_MS: u64 = 3_000;

struct DaemonState {
    generation: u64,
    running: bool,
    connected: bool,
    stop_flag: Arc<AtomicBool>,
    session: String,
    continuity_id: String,
    frames_sent: u64,
    last_error: String,
    started_at_ms: u64,
    last_frame_at_ms: u64,
    focus_window: String,
}

impl Default for DaemonState {
    fn default() -> Self {
        Self {
            generation: 0,
            running: false,
            connected: false,
            stop_flag: Arc::new(AtomicBool::new(false)),
            session: String::new(),
            continuity_id: String::new(),
            frames_sent: 0,
            last_error: String::new(),
            started_at_ms: 0,
            last_frame_at_ms: 0,
            focus_window: String::new(),
        }
    }
}

static DAEMON: LazyLock<Mutex<DaemonState>> = LazyLock::new(|| Mutex::new(DaemonState::default()));

fn lock_daemon() -> MutexGuard<'static, DaemonState> {
    DAEMON.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn valid_session(raw: &str) -> bool {
    !raw.is_empty()
        && raw.len() <= 64
        && raw
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
}

fn status_value_locked(state: &DaemonState) -> Value {
    json!({
        "running": state.running,
        "connected": state.connected,
        "session": state.session,
        "continuityId": state.continuity_id,
        "framesSent": state.frames_sent,
        "lastError": state.last_error,
        "startedAt": state.started_at_ms,
        "lastFrameAt": state.last_frame_at_ms,
        "focusWindow": state.focus_window,
        "generation": state.generation,
    })
}

pub fn status() -> Value {
    status_value_locked(&lock_daemon())
}

fn is_current(generation: u64) -> bool {
    lock_daemon().generation == generation
}

async fn sleep_or_stop(stop: &Arc<AtomicBool>, ms: u64) {
    let deadline = Instant::now() + Duration::from_millis(ms);
    while !stop.load(Ordering::SeqCst) {
        let now = Instant::now();
        if now >= deadline {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100).min(deadline - now)).await;
    }
}

/// `watch-daemon:*` 动作解析(纯函数,可单测)。
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum DaemonAction {
    Start(Option<String>),
    Stop,
    Status,
}

pub(crate) fn parse_daemon_action(raw: &str) -> Option<Result<DaemonAction, String>> {
    let trimmed = raw.trim();
    let lower = trimmed.to_ascii_lowercase();
    if !lower.starts_with("watch-daemon:") {
        return None;
    }
    if lower == "watch-daemon:status" {
        return Some(Ok(DaemonAction::Status));
    }
    if lower == "watch-daemon:stop" {
        return Some(Ok(DaemonAction::Stop));
    }
    if lower == "watch-daemon:start" {
        return Some(Ok(DaemonAction::Start(None)));
    }
    if lower.starts_with("watch-daemon:start:") {
        let session = trimmed
            .get("watch-daemon:start:".len()..)
            .unwrap_or("")
            .trim()
            .to_string();
        if !valid_session(&session) {
            return Some(Err("常驻看屏守护会话标识无效".to_string()));
        }
        return Some(Ok(DaemonAction::Start(Some(session))));
    }
    Some(Err(format!("不支持的常驻看屏守护动作: {trimmed}")))
}

/// `desktop_hud_action` 分派入口:非本模块动作返回 None。
pub fn handle_action(app: &AppHandle, raw: &str) -> Option<Result<Value, String>> {
    let action = parse_daemon_action(raw)?;
    Some(match action {
        Ok(DaemonAction::Status) => Ok(status()),
        Ok(DaemonAction::Stop) => Ok(stop()),
        Ok(DaemonAction::Start(session)) => start(app.clone(), session.as_deref()),
        Err(error) => Err(error),
    })
}

/// 是否已开启常驻看屏守护(给设置页/状态查询用)。
pub fn is_running() -> bool {
    lock_daemon().running
}

/// 开启常驻看屏守护:默认关闭、显式调用才开启;同会话重复调用只确认状态。
pub fn start(app: AppHandle, session: Option<&str>) -> Result<Value, String> {
    let session = session.unwrap_or(DEFAULT_SESSION).trim().to_string();
    if !valid_session(&session) {
        return Err("常驻看屏守护会话标识无效".to_string());
    }
    let mut state = lock_daemon();
    if state.running && state.session == session {
        return Ok(status_value_locked(&state));
    }
    // 重开/换会话:先让旧任务退出,再递增代际让旧任务无法再改状态。
    state.stop_flag.store(true, Ordering::SeqCst);
    state.generation = state.generation.saturating_add(1);
    let generation = state.generation;
    let stop_flag = Arc::new(AtomicBool::new(false));
    let continuity_id = format!("daemon-{}-{}", std::process::id(), now_ms());
    state.stop_flag = stop_flag.clone();
    state.running = true;
    state.connected = false;
    state.session = session.clone();
    state.continuity_id = continuity_id.clone();
    state.frames_sent = 0;
    state.last_error.clear();
    state.started_at_ms = now_ms();
    state.last_frame_at_ms = 0;
    state.focus_window.clear();
    let snapshot = status_value_locked(&state);
    drop(state);
    if let Err(error) = crate::desktop_skydive_settings::set_watch_daemon_enabled(true) {
        log::warn!("[watch-daemon] 持久化看屏守护偏好失败: {error}");
    }
    log::info!("[watch-daemon] 启动原生常驻看屏守护 session={session}");
    tauri::async_runtime::spawn(async move {
        run_loop(app, generation, stop_flag, session, continuity_id).await;
    });
    Ok(snapshot)
}

/// 关闭常驻看屏守护:停任务、清偏好,并停掉它驱动过的原生看屏引擎。
pub fn stop() -> Value {
    let was_running;
    {
        let mut state = lock_daemon();
        was_running = state.running;
        state.stop_flag.store(true, Ordering::SeqCst);
        state.generation = state.generation.saturating_add(1);
        state.running = false;
        state.connected = false;
        state.session.clear();
        state.continuity_id.clear();
        state.focus_window.clear();
    }
    if was_running {
        let _ = crate::desktop_background_watch::handle_action("watch-engine:stop");
        if let Err(error) = crate::desktop_skydive_settings::set_watch_daemon_enabled(false) {
            log::warn!("[watch-daemon] 清除看屏守护偏好失败: {error}");
        }
        log::info!("[watch-daemon] 已停止原生常驻看屏守护");
    }
    status()
}

fn set_connected(generation: u64, connected: bool) {
    let mut state = lock_daemon();
    if state.generation == generation {
        state.connected = connected;
    }
}

fn set_error(generation: u64, message: &str) {
    let mut state = lock_daemon();
    if state.generation == generation {
        state.last_error = message.chars().take(240).collect();
    }
}

fn record_frames(generation: u64, count: u64) {
    let mut state = lock_daemon();
    if state.generation == generation {
        state.frames_sent = state.frames_sent.saturating_add(count);
        state.last_frame_at_ms = now_ms();
    }
}

fn record_focus(generation: u64, focus: &str) {
    let mut state = lock_daemon();
    if state.generation == generation {
        state.focus_window = focus.chars().take(120).collect();
    }
}

fn finalize(generation: u64) {
    let mut state = lock_daemon();
    if state.generation == generation {
        state.running = false;
        state.connected = false;
    }
}

fn next_backoff_ms(current: u64) -> u64 {
    current.saturating_mul(2).min(BACKOFF_MAX_MS)
}

/// 估算 token 长度(仅用于日志脱敏,不打印真实值)。
fn redact_url(url: &str) -> String {
    match url.split_once('?') {
        Some((base, _query)) => format!("{base}?token=***"),
        None => url.to_string(),
    }
}

fn encode_query_value(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for byte in raw.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// 把后端 HTTP(S) 基址折成语音流 WS 地址并把登录令牌放进查询参数(纯函数,可单测)。
pub(crate) fn voice_stream_ws_url(api_base: &str, token: &str) -> Result<String, String> {
    let base = api_base.trim().trim_end_matches('/');
    let ws = if let Some(rest) = base.strip_prefix("https://") {
        format!("wss://{rest}")
    } else if let Some(rest) = base.strip_prefix("http://") {
        format!("ws://{rest}")
    } else if base.starts_with("ws://") || base.starts_with("wss://") {
        base.to_string()
    } else {
        return Err(format!("后端基址既不是 http:// 也不是 https://: {base}"));
    };
    Ok(format!(
        "{ws}/ws/voice/stream?token={}",
        encode_query_value(token.trim())
    ))
}

/// `watch_start` 载荷:常驻守护只做看屏理解,不启用后台主动动作(零主动操作授权)。
pub(crate) fn watch_start_payload(continuity_id: &str) -> Value {
    json!({
        "type": "watch_start",
        "continuityId": continuity_id,
        "backgroundActionEnabled": false,
        "backgroundActionGoal": "",
    })
}

/// 把原生引擎的一帧(变化帧/视频帧)折成服务端 `screen_frame` 载荷;非变化帧或空图返回 None。
pub(crate) fn build_screen_frame_payload(frame: &Value) -> Option<Value> {
    if frame.get("changed").and_then(Value::as_bool) != Some(true) {
        return None;
    }
    let screenshot = frame.get("screenshot").and_then(Value::as_str)?;
    if screenshot.trim().is_empty() {
        return None;
    }
    let mime = frame
        .get("mime")
        .and_then(Value::as_str)
        .filter(|value| !value.trim().is_empty())
        .unwrap_or("image/png");
    let mut payload = json!({
        "type": "screen_frame",
        "image": format!("data:{mime};base64,{screenshot}"),
    });
    if let Some(index) = frame.get("displayIndex").and_then(Value::as_u64) {
        payload["displayIndex"] = json!(index);
    }
    if let Some(ratio) = frame.get("changedRatio").and_then(Value::as_f64) {
        payload["changedRatio"] = json!(ratio);
    }
    if let Some(count) = frame.get("displayCount").and_then(Value::as_u64) {
        if count > 0 {
            payload["displayCount"] = json!(count);
        }
    }
    Some(payload)
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) struct ScreenWatchState {
    pub enabled: bool,
    pub reason: String,
    pub focus_window: String,
}

/// 解析服务端下行的 `screen_watch` 消息;其它下行消息返回 None。
pub(crate) fn parse_screen_watch(text: &str) -> Option<ScreenWatchState> {
    let value: Value = serde_json::from_str(text).ok()?;
    if value.get("type").and_then(Value::as_str) != Some("screen_watch") {
        return None;
    }
    Some(ScreenWatchState {
        enabled: value.get("enabled").and_then(Value::as_bool).unwrap_or(false),
        reason: value
            .get("reason")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string(),
        focus_window: value
            .get("focusWindow")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string(),
    })
}

async fn run_loop(
    app: AppHandle,
    generation: u64,
    stop: Arc<AtomicBool>,
    session: String,
    continuity: String,
) {
    let mut backoff_ms = BACKOFF_INITIAL_MS;
    let mut last_logged = String::new();
    while !stop.load(Ordering::SeqCst) && is_current(generation) {
        let Some(token) = crate::desktop_agent_bridge::agent_token(&app)
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty())
        else {
            set_error(generation, "尚未登录:等待主窗登录态");
            sleep_or_stop(&stop, TOKEN_WAIT_MS).await;
            continue;
        };
        let base = crate::desktop_agent_bridge::api_base(&app);
        let url = match voice_stream_ws_url(&base, &token) {
            Ok(url) => url,
            Err(error) => {
                set_error(generation, &error);
                sleep_or_stop(&stop, TOKEN_WAIT_MS).await;
                continue;
            }
        };
        match connect_async(&url).await {
            Ok((mut ws, _response)) => {
                backoff_ms = BACKOFF_INITIAL_MS;
                last_logged.clear();
                set_connected(generation, true);
                set_error(generation, "");
                log::info!(
                    "[watch-daemon] 语音流已连接 {}",
                    redact_url(&url)
                );
                let outcome = pump_session(&mut ws, &stop, generation, &session, &continuity).await;
                set_connected(generation, false);
                if is_current(generation) {
                    let _ = crate::desktop_background_watch::handle_action("watch-engine:stop");
                }
                if let Err(error) = outcome {
                    if !stop.load(Ordering::SeqCst) && is_current(generation) {
                        if error != last_logged {
                            log::warn!("[watch-daemon] {error}");
                            last_logged = error.clone();
                        }
                        set_error(generation, &error);
                    }
                }
            }
            Err(error) => {
                let message = format!("语音流连接失败: {error}");
                if message != last_logged {
                    log::warn!(
                        "[watch-daemon] {message} ({})",
                        redact_url(&url)
                    );
                    last_logged = message.clone();
                }
                set_error(generation, &message);
            }
        }
        if stop.load(Ordering::SeqCst) || !is_current(generation) {
            break;
        }
        sleep_or_stop(&stop, backoff_ms).await;
        backoff_ms = next_backoff_ms(backoff_ms);
    }
    finalize(generation);
}

async fn pump_session(
    ws: &mut tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>,
    stop: &Arc<AtomicBool>,
    generation: u64,
    session: &str,
    continuity: &str,
) -> Result<(), String> {
    let start_text = watch_start_payload(continuity).to_string();
    ws.send(Message::Text(start_text.into()))
        .await
        .map_err(|error| format!("发送 watch_start 失败: {error}"))?;
    match crate::desktop_background_watch::handle_action(&format!(
        "watch-engine:video-start:{session}"
    )) {
        Some(Ok(_)) => {}
        Some(Err(error)) => return Err(format!("启动原生看屏引擎失败: {error}")),
        None => return Err("原生看屏引擎未响应".to_string()),
    }
    let mut watch_enabled = false;
    let mut needs_retry = true;
    let mut last_ping = Instant::now();
    let mut next_retry = Instant::now() + Duration::from_millis(WATCH_RETRY_MS);
    let mut next_tick = Instant::now();
    loop {
        if stop.load(Ordering::SeqCst) || !is_current(generation) {
            let _ = ws
                .send(Message::Text("{\"type\":\"close\"}".to_string().into()))
                .await;
            return Ok(());
        }
        match timeout(Duration::from_millis(READ_SLICE_MS), ws.next()).await {
            Ok(Some(Ok(Message::Text(text)))) => {
                if let Some(update) = parse_screen_watch(&text) {
                    watch_enabled = update.enabled;
                    needs_retry = !update.enabled && update.reason != "superseded";
                    record_focus(generation, &update.focus_window);
                    if update.reason == "unavailable" {
                        set_error(
                            generation,
                            "服务端暂时读不到屏幕(需桌面原生桥在线且已开启电脑控制),稍后重试",
                        );
                    } else if update.enabled {
                        set_error(generation, "");
                    }
                }
            }
            Ok(Some(Ok(Message::Ping(payload)))) => {
                ws.send(Message::Pong(payload))
                    .await
                    .map_err(|error| format!("回复 ping 失败: {error}"))?;
            }
            Ok(Some(Ok(Message::Close(_)))) => {
                return Err("语音流被服务端关闭".to_string());
            }
            Ok(Some(Ok(_))) => {}
            Ok(Some(Err(error))) => return Err(format!("语音流读失败: {error}")),
            Ok(None) => return Err("语音流连接结束".to_string()),
            Err(_) => {}
        }
        let now = Instant::now();
        if now.duration_since(last_ping) >= Duration::from_millis(PING_INTERVAL_MS) {
            ws.send(Message::Text("{\"type\":\"ping\"}".to_string().into()))
                .await
                .map_err(|error| format!("发送心跳失败: {error}"))?;
            last_ping = now;
        }
        if !watch_enabled && needs_retry && now >= next_retry {
            ws.send(Message::Text(watch_start_payload(continuity).to_string().into()))
                .await
                .map_err(|error| format!("重发 watch_start 失败: {error}"))?;
            next_retry = now + Duration::from_millis(WATCH_RETRY_MS);
        }
        if watch_enabled && now >= next_tick {
            next_tick = now + Duration::from_millis(VIDEO_TICK_MS);
            send_changed_frames(ws, generation, session).await?;
        }
    }
}

async fn send_changed_frames(
    ws: &mut tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>,
    generation: u64,
    session: &str,
) -> Result<(), String> {
    let mut sent = 0u64;
    for index in 0..MAX_DAEMON_DISPLAYS {
        if !is_current(generation) {
            break;
        }
        let action = if index == 0 {
            "watch-engine:next".to_string()
        } else {
            format!("watch-engine:next:{index}")
        };
        let value = match crate::desktop_background_watch::handle_action(&action) {
            Some(Ok(value)) => value,
            _ => break,
        };
        if value.get("engineActive").and_then(Value::as_bool) == Some(false) {
            // 引擎可能已因租约超时休眠:按同一会话重新开启视频模式,下一拍再取。
            let _ = crate::desktop_background_watch::handle_action(&format!(
                "watch-engine:video-start:{session}"
            ));
            break;
        }
        let count = value
            .get("displayCount")
            .and_then(Value::as_u64)
            .filter(|count| *count > 0)
            .unwrap_or(1) as usize;
        if let Some(payload) = build_screen_frame_payload(&value) {
            let text = serde_json::to_string(&payload)
                .map_err(|error| format!("序列化画面帧失败: {error}"))?;
            ws.send(Message::Text(text.into()))
                .await
                .map_err(|error| format!("上送画面帧失败: {error}"))?;
            sent = sent.saturating_add(1);
        }
        if index + 1 >= count.min(MAX_DAEMON_DISPLAYS) {
            break;
        }
    }
    if sent > 0 {
        record_frames(generation, sent);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 语音流地址按协议映射并编码令牌() {
        assert_eq!(
            voice_stream_ws_url("https://www.aizhs.top/", "a.b-c_d").unwrap(),
            "wss://www.aizhs.top/ws/voice/stream?token=a.b-c_d"
        );
        assert_eq!(
            voice_stream_ws_url("http://127.0.0.1:8802", "x+y z").unwrap(),
            "ws://127.0.0.1:8802/ws/voice/stream?token=x%2By%20z"
        );
        assert!(voice_stream_ws_url("ftp://bad", "t").is_err());
    }

    #[test]
    fn 看屏启动载荷不启用后台主动动作() {
        let payload = watch_start_payload("daemon-123-456");
        assert_eq!(payload["type"], "watch_start");
        assert_eq!(payload["continuityId"], "daemon-123-456");
        assert_eq!(payload["backgroundActionEnabled"], Value::Bool(false));
        assert_eq!(payload["backgroundActionGoal"], "");
    }

    #[test]
    fn 画面帧载荷要求变化帧且按类型拼data() {
        let jpeg_frame = json!({
            "changed": true,
            "screenshot": "QUJD",
            "mime": "image/jpeg",
            "displayIndex": 1,
            "changedRatio": 0.25,
            "displayCount": 2,
        });
        let payload = build_screen_frame_payload(&jpeg_frame).expect("jpeg frame payload");
        assert_eq!(payload["type"], "screen_frame");
        assert_eq!(payload["image"], "data:image/jpeg;base64,QUJD");
        assert_eq!(payload["displayIndex"], 1);
        assert_eq!(payload["displayCount"], 2);
        assert_eq!(payload["changedRatio"], 0.25);

        let unchanged = json!({ "changed": false, "screenshot": Value::Null });
        assert!(build_screen_frame_payload(&unchanged).is_none());
        let empty = json!({ "changed": true, "screenshot": "" });
        assert!(build_screen_frame_payload(&empty).is_none());
        let legacy_png = json!({ "changed": true, "screenshot": "QUJD" });
        assert_eq!(
            build_screen_frame_payload(&legacy_png).unwrap()["image"],
            "data:image/png;base64,QUJD"
        );
    }

    #[test]
    fn 解析服务端看屏状态消息() {
        let enabled = parse_screen_watch(
            r#"{"type":"screen_watch","enabled":true,"focusWindow":"记事本 - 未命名"}"#,
        )
        .expect("screen watch event");
        assert!(enabled.enabled);
        assert_eq!(enabled.focus_window, "记事本 - 未命名");
        assert_eq!(enabled.reason, "");

        let unavailable = parse_screen_watch(
            r#"{"type":"screen_watch","enabled":false,"reason":"unavailable"}"#,
        )
        .expect("unavailable event");
        assert!(!unavailable.enabled);
        assert_eq!(unavailable.reason, "unavailable");
        assert!(parse_screen_watch(r#"{"type":"pong"}"#).is_none());
        assert!(parse_screen_watch("not json").is_none());
    }

    #[test]
    fn 守护动作解析覆盖启动停止状态与非法输入() {
        assert_eq!(
            parse_daemon_action("watch-daemon:start"),
            Some(Ok(DaemonAction::Start(None)))
        );
        assert_eq!(
            parse_daemon_action(" watch-daemon:start:my_session-1 "),
            Some(Ok(DaemonAction::Start(Some("my_session-1".to_string()))))
        );
        assert_eq!(
            parse_daemon_action("watch-daemon:status"),
            Some(Ok(DaemonAction::Status))
        );
        assert_eq!(
            parse_daemon_action("watch-daemon:stop"),
            Some(Ok(DaemonAction::Stop))
        );
        assert!(parse_daemon_action("watch-daemon:start:bad session")
            .unwrap()
            .is_err());
        assert!(parse_daemon_action("watch-daemon:unknown")
            .unwrap()
            .is_err());
        assert_eq!(parse_daemon_action("watch-engine:status"), None);
    }

    #[test]
    fn 重连退避翻倍封顶() {
        assert_eq!(next_backoff_ms(1_000), 2_000);
        assert_eq!(next_backoff_ms(16_000), 30_000);
        assert_eq!(next_backoff_ms(30_000), 30_000);
    }
}