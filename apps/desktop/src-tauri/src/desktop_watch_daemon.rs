// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 原生常驻看屏守护(第105批 2026-12-29;第106批补独立侧车进程)。
//!
//! 立因:此前显式后台看屏(30fps 视频流)完全由 Web 页面的 `use-realtime-voice` 轮询驱动 ——
//! 主窗页面一关/卸载,取帧循环就停,服务端语音流连接也随页面断开,看屏即中断。
//!
//! 两条载体共用同一套看屏会话逻辑(`pump_session`/`send_changed_frames`):
//! - **主进程内守护**(第105批):不依赖任何页面,自己连 `/ws/voice/stream` 发 `watch_start`,
//!   按 33ms 节拍从原生视频流引擎取帧上送 `screen_frame`;
//! - **独立侧车进程**(第106批):主程序以本可执行文件加 `--watch-daemon-sidecar` 参数
//!   脱离拉起一只无窗口子进程(早于 Tauri 单实例/窗口构建直接进入本模块),主程序彻底退出后
//!   它仍留在用户会话里继续看屏;主程序存活期间每隔 10 秒把最新访问令牌写入应用配置目录的
//!   令牌文件供侧车重连时取用(不写日志/不入库)。当前默认访问令牌有效期 30 天(2026-12-08
//!   李总定案;旧版签发的令牌仍按当时 15 分钟过期),主程序退出后侧车凭最近一次令牌续看,
//!   不抢用刷新令牌(刷新令牌一轮换旧的重放会撤销整个登录族),令牌失效后按退避等待,
//!   主程序下次启动写入新令牌即恢复。
//!
//! 入口全部挂在既有 `desktop_hud_action` 窄桥(不新增 Tauri 命令/IPC 白名单):
//! - `watch-daemon:start[:会话标识]` 开启(默认关闭,显式授权;并把偏好写入 xiaofang-settings),
//! - `watch-daemon:stop` 关闭(清偏好、写停止标志并回收侧车进程、停原生引擎),
//! - `watch-daemon:status` 查询运行态(连接/上送帧数/最近错误,侧车模式读侧车状态文件)。
//! 应用启动时若 `watch_daemon_enabled` 为真,`lib.rs` setup 会自动恢复;配合托盘常驻与
//! 开机自启,主窗关闭/隐藏甚至主程序退出期间仍持续看屏(受访问令牌有效期约束)。
//!
//! 诚实边界:
//! - 独立侧车仍是**当前登录用户会话里的用户态进程**,不是系统服务(Windows 服务在
//!   Session 0 拿不到桌面画面);系统注销/重启后需主程序重新拉起;
//! - 登录令牌只由主程序唯一续期;主程序不在时侧车凭最近一次访问令牌续看,令牌过期后等待,
//!   不触碰刷新令牌;
//! - 服务端 `watch_start` 带 `standalone: true` 时可不依赖主进程桌面桥直接进入收帧态;
//! - 与页面同时开启看屏时共用同一个原生引擎会话与帧槽,同一用户同一时刻只应由一端驱动看屏;
//!   `superseded`(被新连接接管)时不再重发 `watch_start`。

use std::{
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, LazyLock, Mutex, MutexGuard,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use futures_util::{future::Either, future::select, pin_mut, SinkExt, StreamExt};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tokio::time::timeout;
use tokio_tungstenite::{connect_async, tungstenite::Message};

/// 未显式给会话标识时的默认看屏会话名。
const DEFAULT_SESSION: &str = "watch_daemon";
/// 独立取帧线程空闲时的休眠间隔;Windows 下用 1ms 定时器精度,两屏 30fps 时取帧线程约 3ms 一拍。
const FRAME_SENDER_IDLE_SLEEP_MS: u64 = 4;
/// 独立取帧线程刚取到帧后的短休眠,避免忙等同时继续及时取下一屏的帧。
const FRAME_SENDER_BUSY_SLEEP_MS: u64 = 1;
/// 取帧线程到异步发送循环之间的帧缓冲上限,足够吸收偶发的发送抖动。
const FRAME_SENDER_CHANNEL_CAPACITY: usize = 64;
/// 单次等待服务端下行消息的时间片,避免下行消息处理拖住帧上送。
const READ_SLICE_MS: u64 = 4;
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
/// 主程序把最新访问令牌同步给独立侧车的间隔。
const TOKEN_BRIDGE_INTERVAL_MS: u64 = 10_000;
/// 独立侧车进程的命令行开关(同一可执行文件的隐藏子模式,不创建窗口)。
pub const SIDECAR_FLAG: &str = "--watch-daemon-sidecar";
/// 侧车状态文件 / 令牌文件 / 停止标志 / 进程号文件(都在应用配置目录,文件名唯一)。
const SIDECAR_TOKEN_FILE: &str = "watch-daemon-token.json";
const SIDECAR_STATUS_FILE: &str = "watch-daemon-sidecar.json";
const SIDECAR_STOP_FILE: &str = "watch-daemon.stop";
const SIDECAR_PID_FILE: &str = "watch-daemon.pid";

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
    /// 当前载体:"sidecar"(独立侧车进程) / "in_process"(主进程内守护) / "starting"。
    mode: String,
    /// 侧车状态文件路径(仅 sidecar 模式用于合并实时状态)。
    status_file: String,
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
            mode: String::new(),
            status_file: String::new(),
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
        "mode": state.mode,
    })
}

fn read_sidecar_status_file(path: &str) -> Option<Value> {
    let text = std::fs::read_to_string(path).ok()?;
    serde_json::from_str::<Value>(&text).ok()
}

/// 对外状态:sidecar 模式时合并独立侧车状态文件里的实时读数;侧车已退出则如实标记停止。
pub fn status() -> Value {
    let (mut snapshot, mode, status_file) = {
        let state = lock_daemon();
        (
            status_value_locked(&state),
            state.mode.clone(),
            state.status_file.clone(),
        )
    };
    if mode != "sidecar" || status_file.is_empty() {
        return snapshot;
    }
    let Some(side) = read_sidecar_status_file(&status_file) else {
        return snapshot;
    };
    for key in [
        "connected",
        "framesSent",
        "lastError",
        "startedAt",
        "lastFrameAt",
        "focusWindow",
        "pid",
        "engine",
    ] {
        if let Some(value) = side.get(key) {
            snapshot[key] = value.clone();
        }
    }
    if side.get("running").and_then(Value::as_bool) == Some(false) {
        snapshot["running"] = Value::Bool(false);
        snapshot["connected"] = Value::Bool(false);
    }
    snapshot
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
        Ok(DaemonAction::Stop) => Ok(stop_with_app(Some(app))),
        Ok(DaemonAction::Start(session)) => start(app.clone(), session.as_deref()),
        Err(error) => Err(error),
    })
}

/// 是否已开启常驻看屏守护(给设置页/状态查询用)。
pub fn is_running() -> bool {
    status()
        .get("running")
        .and_then(Value::as_bool)
        .unwrap_or(false)
}

/// 开启常驻看屏守护:默认关闭、显式调用才开启;优先拉起独立侧车进程,失败回落主进程内守护。
pub fn start(app: AppHandle, session: Option<&str>) -> Result<Value, String> {
    let session = session.unwrap_or(DEFAULT_SESSION).trim().to_string();
    if !valid_session(&session) {
        return Err("常驻看屏守护会话标识无效".to_string());
    }
    {
        let state = lock_daemon();
        if state.running && state.session == session && state.mode == "sidecar" {
            drop(state);
            return Ok(status());
        }
    }
    let (generation, stop_flag, continuity_id) = {
        let mut state = lock_daemon();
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
        state.mode = "starting".to_string();
        state.status_file = sidecar_paths(&app)
            .map(|paths| paths.status_file.to_string_lossy().to_string())
            .unwrap_or_default();
        (generation, stop_flag, continuity_id)
    };
    if let Err(error) = crate::desktop_xiaofang_settings::set_watch_daemon_enabled(true) {
        log::warn!("[watch-daemon] 持久化看屏守护偏好失败: {error}");
    }
    match spawn_sidecar(&app, &session, &continuity_id) {
        Ok(()) => {
            {
                let mut state = lock_daemon();
                if state.generation == generation {
                    state.mode = "sidecar".to_string();
                    state.last_error.clear();
                }
            }
            log::info!(
                "[watch-daemon] 已拉起独立看屏侧车进程 session={session} pid={}",
                read_pid_file(&sidecar_paths(&app).map(|p| p.pid_file).unwrap_or_default())
                    .unwrap_or(0)
            );
            spawn_token_bridge(app.clone(), generation, stop_flag);
        }
        Err(error) => {
            log::warn!("[watch-daemon] 独立看屏进程启动失败,回落主进程内守护: {error}");
            {
                let mut state = lock_daemon();
                if state.generation == generation {
                    state.mode = "in_process".to_string();
                    state.last_error = format!("独立看屏进程启动失败,已回落主进程内守护: {error}")
                        .chars()
                        .take(240)
                        .collect();
                }
            }
            log::info!("[watch-daemon] 启动主进程内常驻看屏守护 session={session}");
            tauri::async_runtime::spawn(async move {
                run_loop(app, generation, stop_flag, session, continuity_id).await;
            });
        }
    }
    Ok(status())
}

/// 关闭常驻看屏守护:停任务、清偏好、回收侧车进程,并停掉它驱动过的原生看屏引擎。
pub fn stop() -> Value {
    stop_with_app(None)
}

fn stop_with_app(app: Option<&AppHandle>) -> Value {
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
        state.mode.clear();
        state.status_file.clear();
    }
    if let Some(app) = app {
        stop_sidecar(app);
    }
    if was_running {
        let _ = crate::desktop_background_watch::handle_action("watch-engine:stop");
        if let Err(error) = crate::desktop_xiaofang_settings::set_watch_daemon_enabled(false) {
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
/// `standalone` 为真时告诉服务端这是不依赖主进程桌面桥的独立侧车(可直接进入收帧态)。
pub(crate) fn watch_start_payload(continuity_id: &str, standalone: bool) -> Value {
    let mut payload = json!({
        "type": "watch_start",
        "continuityId": continuity_id,
        "backgroundActionEnabled": false,
        "backgroundActionGoal": "",
    });
    if standalone {
        payload["standalone"] = Value::Bool(true);
    }
    payload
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
    if let Some(keyframe) = frame.get("keyframe").and_then(Value::as_bool) {
        payload["keyframe"] = json!(keyframe);
    }
    if let Some(codec) = frame.get("codec").and_then(Value::as_str) {
        if !codec.trim().is_empty() {
            payload["codec"] = json!(codec);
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

// ─────────────────────────── 第106批:独立侧车进程 ───────────────────────────

struct SidecarPaths {
    token_file: PathBuf,
    stop_file: PathBuf,
    status_file: PathBuf,
    pid_file: PathBuf,
}

fn sidecar_paths(app: &AppHandle) -> Option<SidecarPaths> {
    let dir = app.path().app_config_dir().ok()?;
    Some(SidecarPaths {
        token_file: dir.join(SIDECAR_TOKEN_FILE),
        stop_file: dir.join(SIDECAR_STOP_FILE),
        status_file: dir.join(SIDECAR_STATUS_FILE),
        pid_file: dir.join(SIDECAR_PID_FILE),
    })
}

fn read_pid_file(path: &Path) -> Option<u32> {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| text.trim().parse::<u32>().ok())
}

#[cfg(target_os = "windows")]
fn terminate_pid(pid: u32) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let _ = Command::new("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW)
        .status();
}

#[cfg(not(target_os = "windows"))]
fn terminate_pid(pid: u32) {
    let _ = Command::new("kill")
        .args(["-9", &pid.to_string()])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

/// 写访问令牌文件(只落应用配置目录,供独立侧车重连取用;不写日志)。
fn write_watch_token_file(path: &Path, token: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建令牌目录失败: {e}"))?;
    }
    let body = serde_json::to_vec(&json!({ "token": token.trim() }))
        .map_err(|e| format!("序列化令牌失败: {e}"))?;
    std::fs::write(path, body).map_err(|e| format!("写令牌文件失败: {e}"))
}

/// 解析令牌文件(纯函数,可单测;缺字段/空白一律 None)。
pub(crate) fn parse_watch_token_text(text: &str) -> Option<String> {
    let value: Value = serde_json::from_str(text).ok()?;
    let token = value.get("token").and_then(Value::as_str)?.trim();
    if token.is_empty() {
        None
    } else {
        Some(token.to_string())
    }
}

/// 令牌文件是否已经保存了给定令牌:文件被清理/写坏时主程序桥会立即补写自愈。
fn token_file_matches(path: &Path, token: &str) -> bool {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| parse_watch_token_text(&text))
        .map(|saved| saved == token.trim())
        .unwrap_or(false)
}

/// 由主程序以脱离方式拉起独立侧车(同可执行文件 + 隐藏子模式参数,无控制台窗口)。
fn spawn_sidecar(app: &AppHandle, session: &str, continuity: &str) -> Result<(), String> {
    let paths = sidecar_paths(app).ok_or_else(|| "取应用配置目录失败".to_string())?;
    if let Some(dir) = paths.stop_file.parent() {
        std::fs::create_dir_all(dir).map_err(|e| format!("创建配置目录失败: {e}"))?;
    }
    let _ = std::fs::remove_file(&paths.stop_file);
    // 结束上次遗留的侧车(进程号来自本模块自己的 pid 文件)。
    if let Some(pid) = read_pid_file(&paths.pid_file) {
        terminate_pid(pid);
        let _ = std::fs::remove_file(&paths.pid_file);
    }
    if let Some(token) = crate::desktop_agent_bridge::agent_token(app) {
        let token = token.trim().to_string();
        if !token.is_empty() {
            write_watch_token_file(&paths.token_file, &token)?;
        }
    }
    let exe = std::env::current_exe().map_err(|e| format!("取当前可执行文件路径失败: {e}"))?;
    let api = crate::desktop_agent_bridge::api_base(app);
    let mut command = Command::new(exe);
    command
        .arg(SIDECAR_FLAG)
        .env("IHUI_WATCH_DAEMON_API", api)
        .env("IHUI_WATCH_DAEMON_TOKEN_FILE", &paths.token_file)
        .env("IHUI_WATCH_DAEMON_STATUS_FILE", &paths.status_file)
        .env("IHUI_WATCH_DAEMON_STOP_FILE", &paths.stop_file)
        .env("IHUI_WATCH_DAEMON_PID_FILE", &paths.pid_file)
        .env("IHUI_WATCH_DAEMON_SESSION", session)
        .env("IHUI_WATCH_DAEMON_CONTINUITY", continuity)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if crate::computer_control_enabled() {
        command.env("IHUI_DESKTOP_COMPUTER_CONTROL", "1");
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
        const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
        // 主进程由 orphan_guard 挂进 kill-on-close 作业对象(带 BREAKAWAY_OK);
        // 侧车必须显式脱离该作业,否则主程序退出/被强杀时内核会连侧车一起终止,
        // "退出后继续看屏"永远不成立。旧系统/外部作业不允许脱离时退回原标志,不阻断启动。
        command.creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP | CREATE_BREAKAWAY_FROM_JOB);
    }
    let child = match command.spawn() {
        Ok(child) => child,
        Err(first) => {
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
                log::warn!("[watch-daemon] 脱离作业对象拉起侧车失败,回退普通拉起: {first}");
                command.creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP);
            }
            command
                .spawn()
                .map_err(|e| format!("启动独立看屏进程失败: {e}"))?
        }
    };
    std::fs::write(&paths.pid_file, child.id().to_string())
        .map_err(|e| format!("写看屏进程号失败: {e}"))?;
    Ok(())
}

/// 停止独立侧车:写停止标志、撤掉令牌文件,等待自退,超时按 pid 结束该子进程。
fn stop_sidecar(app: &AppHandle) {
    let Some(paths) = sidecar_paths(app) else {
        return;
    };
    let _ = std::fs::write(&paths.stop_file, b"1");
    let _ = std::fs::remove_file(&paths.token_file);
    for _ in 0..20 {
        if !paths.pid_file.exists() {
            return;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    if let Some(pid) = read_pid_file(&paths.pid_file) {
        terminate_pid(pid);
    }
    let _ = std::fs::remove_file(&paths.pid_file);
    let _ = std::fs::remove_file(&paths.stop_file);
}

/// 主程序存活期间唯一负责把最新访问令牌写给侧车(刷新令牌绝不外借)。
fn spawn_token_bridge(app: AppHandle, generation: u64, stop: Arc<AtomicBool>) {
    let Some(paths) = sidecar_paths(&app) else {
        return;
    };
    std::thread::spawn(move || {
        let mut last_token = String::new();
        loop {
            if stop.load(Ordering::SeqCst) || !is_current(generation) {
                return;
            }
            if let Some(token) = crate::desktop_agent_bridge::agent_token(&app) {
                let token = token.trim().to_string();
                if !token.is_empty()
                    && (token != last_token || !token_file_matches(&paths.token_file, &token))
                {
                    if write_watch_token_file(&paths.token_file, &token).is_ok() {
                        last_token = token;
                    }
                }
            }
            let mut slept = 0u64;
            while slept < TOKEN_BRIDGE_INTERVAL_MS {
                if stop.load(Ordering::SeqCst) || !is_current(generation) {
                    return;
                }
                std::thread::sleep(Duration::from_millis(200));
                slept += 200;
            }
        }
    });
}

struct SidecarConfig {
    api: String,
    token_file: PathBuf,
    status_file: PathBuf,
    stop_file: PathBuf,
    pid_file: PathBuf,
    session: String,
    continuity: String,
}

fn env_trim(key: &str) -> String {
    std::env::var(key)
        .unwrap_or_default()
        .trim()
        .to_string()
}

fn sidecar_config_from_env() -> Option<SidecarConfig> {
    let api = env_trim("IHUI_WATCH_DAEMON_API");
    let token_file = PathBuf::from(env_trim("IHUI_WATCH_DAEMON_TOKEN_FILE"));
    let status_file = PathBuf::from(env_trim("IHUI_WATCH_DAEMON_STATUS_FILE"));
    let stop_file = PathBuf::from(env_trim("IHUI_WATCH_DAEMON_STOP_FILE"));
    let pid_file = PathBuf::from(env_trim("IHUI_WATCH_DAEMON_PID_FILE"));
    if api.is_empty()
        || token_file.as_os_str().is_empty()
        || status_file.as_os_str().is_empty()
        || stop_file.as_os_str().is_empty()
    {
        return None;
    }
    let session_raw = env_trim("IHUI_WATCH_DAEMON_SESSION");
    let session = if valid_session(&session_raw) {
        session_raw
    } else {
        DEFAULT_SESSION.to_string()
    };
    let continuity_raw = env_trim("IHUI_WATCH_DAEMON_CONTINUITY");
    let continuity = if !continuity_raw.is_empty() && continuity_raw.len() <= 96 {
        continuity_raw
    } else {
        format!("sidecar-{}-{}", std::process::id(), now_ms())
    };
    Some(SidecarConfig {
        api,
        token_file,
        status_file,
        stop_file,
        pid_file,
        session,
        continuity,
    })
}

struct SidecarStatus {
    running: bool,
    connected: bool,
    frames_sent: u64,
    last_error: String,
    started_at_ms: u64,
    last_frame_at_ms: u64,
    focus_window: String,
}

fn lock_sidecar_status(status: &Mutex<SidecarStatus>) -> MutexGuard<'_, SidecarStatus> {
    status.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn flush_sidecar_status(config: &SidecarConfig, status: &Mutex<SidecarStatus>) {
    let engine = crate::desktop_background_watch::handle_action("watch-engine:status")
        .and_then(|result| result.ok())
        .unwrap_or(Value::Null);
    let snapshot = lock_sidecar_status(status);
    let payload = json!({
        "mode": "sidecar",
        "pid": std::process::id(),
        "running": snapshot.running,
        "connected": snapshot.connected,
        "session": config.session,
        "continuityId": config.continuity,
        "framesSent": snapshot.frames_sent,
        "lastError": snapshot.last_error,
        "startedAt": snapshot.started_at_ms,
        "lastFrameAt": snapshot.last_frame_at_ms,
        "focusWindow": snapshot.focus_window,
        "engine": engine,
    });
    drop(snapshot);
    if let Some(parent) = config.status_file.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if let Ok(bytes) = serde_json::to_vec(&payload) {
        let _ = std::fs::write(&config.status_file, bytes);
    }
}

struct SidecarObserver<'a> {
    config: &'a SidecarConfig,
    status: &'a Mutex<SidecarStatus>,
}

impl WatchObserver for SidecarObserver<'_> {
    fn is_stopped(&self) -> bool {
        self.config.stop_file.exists()
    }

    fn on_connected(&self, connected: bool) {
        lock_sidecar_status(self.status).connected = connected;
    }

    fn on_error(&self, message: &str) {
        lock_sidecar_status(self.status).last_error = message.chars().take(240).collect();
    }

    fn on_frames(&self, count: u64) {
        let mut state = lock_sidecar_status(self.status);
        state.frames_sent = state.frames_sent.saturating_add(count);
        state.last_frame_at_ms = now_ms();
    }

    fn on_focus(&self, focus: &str) {
        lock_sidecar_status(self.status).focus_window = focus.chars().take(120).collect();
    }

    fn flush(&self) {
        flush_sidecar_status(self.config, self.status);
    }
}

async fn sleep_sidecar_until_stop(config: &SidecarConfig, ms: u64) {
    let deadline = Instant::now() + Duration::from_millis(ms);
    while !config.stop_file.exists() {
        let now = Instant::now();
        if now >= deadline {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100).min(deadline - now)).await;
    }
}

/// 独立侧车模式入口:在 `lib.rs::run()` 最前面调用;返回 true 表示本次进程是侧车且已跑完。
pub fn maybe_run_sidecar() -> bool {
    if !std::env::args().any(|arg| arg == SIDECAR_FLAG) {
        return false;
    }
    let code = tauri::async_runtime::block_on(async move {
        match sidecar_config_from_env() {
            Some(config) => run_sidecar(config).await,
            None => 2,
        }
    });
    std::process::exit(code);
}

async fn run_sidecar(config: SidecarConfig) -> i32 {
    let _ = std::fs::write(&config.pid_file, std::process::id().to_string());
    let status = Arc::new(Mutex::new(SidecarStatus {
        running: true,
        connected: false,
        frames_sent: 0,
        last_error: String::new(),
        started_at_ms: now_ms(),
        last_frame_at_ms: 0,
        focus_window: String::new(),
    }));
    flush_sidecar_status(&config, &status);
    let observer = SidecarObserver {
        config: &config,
        status: &status,
    };
    let mut backoff_ms = BACKOFF_INITIAL_MS;
    loop {
        if observer.is_stopped() {
            break;
        }
        let token = std::fs::read_to_string(&config.token_file)
            .ok()
            .and_then(|text| parse_watch_token_text(&text));
        let Some(token) = token else {
            observer.on_connected(false);
            observer.on_error("尚未取到登录令牌:等待主程序写入");
            observer.flush();
            sleep_sidecar_until_stop(&config, TOKEN_WAIT_MS).await;
            continue;
        };
        let url = match voice_stream_ws_url(&config.api, &token) {
            Ok(url) => url,
            Err(error) => {
                observer.on_error(&error);
                observer.flush();
                sleep_sidecar_until_stop(&config, TOKEN_WAIT_MS).await;
                continue;
            }
        };
        match connect_async(&url).await {
            Ok((mut ws, _response)) => {
                backoff_ms = BACKOFF_INITIAL_MS;
                observer.on_connected(true);
                observer.on_error("");
                observer.on_focus("");
                observer.flush();
                log::info!(
                    "[watch-daemon-sidecar] 语音流已连接 {}",
                    redact_url(&url)
                );
                if let Err(error) = pump_session(
                    &mut ws,
                    &observer,
                    &config.session,
                    &config.continuity,
                    true,
                )
                .await
                {
                    if !observer.is_stopped() {
                        log::warn!("[watch-daemon-sidecar] {error}");
                        observer.on_error(&error);
                    }
                }
                observer.on_connected(false);
                let _ = crate::desktop_background_watch::handle_action("watch-engine:stop");
                observer.flush();
            }
            Err(error) => {
                let message = format!("语音流连接失败: {error}");
                log::warn!(
                    "[watch-daemon-sidecar] {message} ({})",
                    redact_url(&url)
                );
                observer.on_connected(false);
                observer.on_error(&message);
                observer.flush();
            }
        }
        if observer.is_stopped() {
            break;
        }
        sleep_sidecar_until_stop(&config, backoff_ms).await;
        backoff_ms = next_backoff_ms(backoff_ms);
    }
    let _ = crate::desktop_background_watch::handle_action("watch-engine:stop");
    {
        let mut state = lock_sidecar_status(&status);
        state.running = false;
        state.connected = false;
    }
    flush_sidecar_status(&config, &status);
    let _ = std::fs::remove_file(&config.pid_file);
    let _ = std::fs::remove_file(&config.stop_file);
    0
}

trait WatchObserver: Send + Sync {
    fn is_stopped(&self) -> bool;
    fn on_connected(&self, connected: bool);
    fn on_error(&self, message: &str);
    fn on_frames(&self, count: u64);
    fn on_focus(&self, focus: &str);
    fn flush(&self) {}
}

struct InProcessObserver {
    generation: u64,
    stop: Arc<AtomicBool>,
}

impl WatchObserver for InProcessObserver {
    fn is_stopped(&self) -> bool {
        self.stop.load(Ordering::SeqCst) || !is_current(self.generation)
    }

    fn on_connected(&self, connected: bool) {
        set_connected(self.generation, connected);
    }

    fn on_error(&self, message: &str) {
        set_error(self.generation, message);
    }

    fn on_frames(&self, count: u64) {
        record_frames(self.generation, count);
    }

    fn on_focus(&self, focus: &str) {
        record_focus(self.generation, focus);
    }
}

async fn run_loop(
    app: AppHandle,
    generation: u64,
    stop: Arc<AtomicBool>,
    session: String,
    continuity: String,
) {
    let observer = InProcessObserver {
        generation,
        stop: stop.clone(),
    };
    let mut backoff_ms = BACKOFF_INITIAL_MS;
    let mut last_logged = String::new();
    while !observer.is_stopped() {
        let Some(token) = crate::desktop_agent_bridge::agent_token(&app)
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty())
        else {
            observer.on_error("尚未登录:等待主窗登录态");
            sleep_or_stop(&stop, TOKEN_WAIT_MS).await;
            continue;
        };
        let base = crate::desktop_agent_bridge::api_base(&app);
        let url = match voice_stream_ws_url(&base, &token) {
            Ok(url) => url,
            Err(error) => {
                observer.on_error(&error);
                sleep_or_stop(&stop, TOKEN_WAIT_MS).await;
                continue;
            }
        };
        match connect_async(&url).await {
            Ok((mut ws, _response)) => {
                backoff_ms = BACKOFF_INITIAL_MS;
                last_logged.clear();
                observer.on_connected(true);
                observer.on_error("");
                log::info!("[watch-daemon] 语音流已连接 {}", redact_url(&url));
                let outcome =
                    pump_session(&mut ws, &observer, &session, &continuity, false).await;
                observer.on_connected(false);
                if !observer.is_stopped() {
                    let _ = crate::desktop_background_watch::handle_action("watch-engine:stop");
                }
                if let Err(error) = outcome {
                    if !observer.is_stopped() && error != last_logged {
                        log::warn!("[watch-daemon] {error}");
                        last_logged = error.clone();
                        observer.on_error(&error);
                    }
                }
            }
            Err(error) => {
                let message = format!("语音流连接失败: {error}");
                if message != last_logged {
                    log::warn!("[watch-daemon] {message} ({})", redact_url(&url));
                    last_logged = message.clone();
                }
                observer.on_error(&message);
            }
        }
        if observer.is_stopped() {
            break;
        }
        sleep_or_stop(&stop, backoff_ms).await;
        backoff_ms = next_backoff_ms(backoff_ms);
    }
    finalize(generation);
}

/// 独立取帧线程:Windows 异步定时器最小粒度常被量化到约 15.6ms,原先在异步循环里
/// 等下行消息(4ms)加取帧节拍(8ms)交替,两屏 30fps 时每屏实际只能取走约 31 帧/秒,
/// 引擎产出的帧在帧槽里被下一帧覆盖。这里把取帧挪到独立高精度线程按约 2–5ms 轮询,
/// 帧经有界通道交给异步循环立即发送,发送与下行消息读取互不阻塞。
struct FrameSender {
    enabled: Arc<AtomicBool>,
    stop: Arc<AtomicBool>,
    handle: Option<std::thread::JoinHandle<()>>,
}

impl FrameSender {
    fn start(tx: tokio::sync::mpsc::Sender<String>, session: &str) -> Result<Self, String> {
        let enabled = Arc::new(AtomicBool::new(false));
        let stop = Arc::new(AtomicBool::new(false));
        let thread_enabled = enabled.clone();
        let thread_stop = stop.clone();
        let thread_session = session.to_string();
        let handle = std::thread::Builder::new()
            .name("ihui-watch-frame-sender".to_string())
            .spawn(move || {
                #[cfg(target_os = "windows")]
                unsafe {
                    timeBeginPeriod(1);
                }
                while !thread_stop.load(Ordering::Acquire) {
                    if !thread_enabled.load(Ordering::Acquire) {
                        std::thread::sleep(Duration::from_millis(FRAME_SENDER_IDLE_SLEEP_MS));
                        continue;
                    }
                    let texts = collect_changed_frame_texts(&thread_session);
                    let sent_any = !texts.is_empty();
                    let mut closed = false;
                    for text in texts {
                        match tx.try_send(text) {
                            Ok(()) => {}
                            Err(tokio::sync::mpsc::error::TrySendError::Closed(_)) => {
                                closed = true;
                                break;
                            }
                            Err(tokio::sync::mpsc::error::TrySendError::Full(_)) => {}
                        }
                    }
                    if closed {
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(if sent_any {
                        FRAME_SENDER_BUSY_SLEEP_MS
                    } else {
                        FRAME_SENDER_IDLE_SLEEP_MS
                    }));
                }
                #[cfg(target_os = "windows")]
                unsafe {
                    timeEndPeriod(1);
                }
            })
            .map_err(|error| format!("启动看屏上送线程失败: {error}"))?;
        Ok(Self {
            enabled,
            stop,
            handle: Some(handle),
        })
    }

    fn set_enabled(&self, enabled: bool) {
        self.enabled.store(enabled, Ordering::Release);
    }
}

impl Drop for FrameSender {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Release);
        if let Some(handle) = self.handle.take() {
            let _ = handle.join();
        }
    }
}

#[cfg(target_os = "windows")]
#[link(name = "winmm")]
extern "system" {
    fn timeBeginPeriod(u_period: u32) -> u32;
    fn timeEndPeriod(u_period: u32) -> u32;
}

/// 同步逐屏取走当前已产出的最新帧并序列化成 `screen_frame` 文本;不触碰 WebSocket。
fn collect_changed_frame_texts(session: &str) -> Vec<String> {
    collect_changed_frame_texts_with(session, |action| {
        crate::desktop_background_watch::handle_action(action)
    })
}

fn collect_changed_frame_texts_with<F>(session: &str, mut handle: F) -> Vec<String>
where
    F: FnMut(&str) -> Option<Result<Value, String>>,
{
    let mut texts = Vec::new();
    for index in 0..MAX_DAEMON_DISPLAYS {
        // 多屏时必须逐屏显式取帧:无编号的 `watch-engine:next` 只挑"最新入队的那一帧",
        // 两屏 30fps 交替入队会让另一屏长期抢不到出队机会、队列被新帧覆盖,总帧率卡在
        // 40–50fps。这里 0 号屏也走 `next:0`,保证每拍按屏各自取走最新帧。
        let action = format!("watch-engine:next:{index}");
        let value = match handle(&action) {
            Some(Ok(value)) => value,
            _ => break,
        };
        if value.get("engineActive").and_then(Value::as_bool) == Some(false) {
            // 引擎可能已因租约超时休眠:按同一会话重新开启视频模式,下一拍再取。
            let _ = handle(&format!("watch-engine:video-start:{session}"));
            break;
        }
        let count = value
            .get("displayCount")
            .and_then(Value::as_u64)
            .filter(|count| *count > 0)
            .unwrap_or(1) as usize;
        if let Some(payload) = build_screen_frame_payload(&value) {
            if let Ok(text) = serde_json::to_string(&payload) {
                texts.push(text);
            }
        }
        if index + 1 >= count.min(MAX_DAEMON_DISPLAYS) {
            break;
        }
    }
    texts
}

async fn pump_session(
    ws: &mut tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>,
    observer: &dyn WatchObserver,
    session: &str,
    continuity: &str,
    standalone: bool,
) -> Result<(), String> {
    let start_text = watch_start_payload(continuity, standalone).to_string();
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
    let (frame_tx, mut frame_rx) =
        tokio::sync::mpsc::channel::<String>(FRAME_SENDER_CHANNEL_CAPACITY);
    let frame_sender = FrameSender::start(frame_tx, session)?;
    let mut watch_enabled = false;
    let mut needs_retry = true;
    let mut last_ping = Instant::now();
    let mut next_retry = Instant::now() + Duration::from_millis(WATCH_RETRY_MS);
    let mut last_flush = Instant::now();
    enum WaitEvent {
        Frame(Option<String>),
        Read(Option<Result<Message, tokio_tungstenite::tungstenite::Error>>),
        Tick,
    }
    loop {
        if observer.is_stopped() {
            let _ = ws
                .send(Message::Text("{\"type\":\"close\"}".to_string().into()))
                .await;
            return Ok(());
        }
        // 同时等"独立取帧线程送来待发帧"与"服务端下行消息",4ms 没事件就醒来做心跳/重发/刷新。
        let event = {
            let recv = frame_rx.recv();
            let read = ws.next();
            pin_mut!(recv);
            pin_mut!(read);
            match timeout(
                Duration::from_millis(READ_SLICE_MS),
                select(recv, read),
            )
            .await
            {
                Ok(Either::Left((frame, _))) => WaitEvent::Frame(frame),
                Ok(Either::Right((message, _))) => WaitEvent::Read(message),
                Err(_) => WaitEvent::Tick,
            }
        };
        match event {
            WaitEvent::Frame(Some(text)) => {
                ws.send(Message::Text(text.into()))
                    .await
                    .map_err(|error| format!("上送画面帧失败: {error}"))?;
                observer.on_frames(1);
                continue;
            }
            WaitEvent::Frame(None) => {}
            WaitEvent::Read(Some(Ok(Message::Text(text)))) => {
                if let Some(update) = parse_screen_watch(&text) {
                    watch_enabled = update.enabled;
                    frame_sender.set_enabled(watch_enabled);
                    needs_retry = !update.enabled && update.reason != "superseded";
                    observer.on_focus(&update.focus_window);
                    if update.reason == "unavailable" {
                        observer.on_error(
                            "服务端暂时读不到屏幕(需桌面原生桥在线且已开启电脑控制),稍后重试",
                        );
                    } else if update.enabled {
                        observer.on_error("");
                    }
                }
            }
            WaitEvent::Read(Some(Ok(Message::Ping(payload)))) => {
                ws.send(Message::Pong(payload))
                    .await
                    .map_err(|error| format!("回复 ping 失败: {error}"))?;
            }
            WaitEvent::Read(Some(Ok(Message::Close(_)))) => {
                return Err("语音流被服务端关闭".to_string());
            }
            WaitEvent::Read(Some(Ok(_))) => {}
            WaitEvent::Read(Some(Err(error))) => return Err(format!("语音流读失败: {error}")),
            WaitEvent::Read(None) => return Err("语音流连接结束".to_string()),
            WaitEvent::Tick => {}
        }
        let now = Instant::now();
        if now.duration_since(last_ping) >= Duration::from_millis(PING_INTERVAL_MS) {
            ws.send(Message::Text("{\"type\":\"ping\"}".to_string().into()))
                .await
                .map_err(|error| format!("发送心跳失败: {error}"))?;
            last_ping = now;
        }
        if !watch_enabled && needs_retry && now >= next_retry {
            ws.send(Message::Text(watch_start_payload(continuity, standalone).to_string().into()))
                .await
                .map_err(|error| format!("重发 watch_start 失败: {error}"))?;
            next_retry = now + Duration::from_millis(WATCH_RETRY_MS);
        }
        if now.duration_since(last_flush) >= Duration::from_millis(1_000) {
            observer.flush();
            last_flush = now;
        }
    }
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
        let payload = watch_start_payload("daemon-123-456", false);
        assert_eq!(payload["type"], "watch_start");
        assert_eq!(payload["continuityId"], "daemon-123-456");
        assert_eq!(payload["backgroundActionEnabled"], Value::Bool(false));
        assert_eq!(payload["backgroundActionGoal"], "");
        assert!(payload.get("standalone").is_none());

        let standalone = watch_start_payload("sidecar-1-2", true);
        assert_eq!(standalone["standalone"], Value::Bool(true));
        assert_eq!(standalone["backgroundActionEnabled"], Value::Bool(false));
    }

    #[test]
    fn 令牌文件解析只认非空token字段() {
        assert_eq!(
            parse_watch_token_text(r#"{"token":"  eyJ.a.b  "}"#),
            Some("eyJ.a.b".to_string())
        );
        assert_eq!(parse_watch_token_text(r#"{"token":"   "}"#), None);
        assert_eq!(parse_watch_token_text(r#"{"other":"x"}"#), None);
        assert_eq!(parse_watch_token_text("not json"), None);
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

        let h264_frame = json!({
            "changed": true,
            "screenshot": "AAAB",
            "mime": "video/h264",
            "codec": "h264",
            "keyframe": true,
            "displayIndex": 0,
            "displayCount": 2,
        });
        let h264_payload = build_screen_frame_payload(&h264_frame).expect("h264 frame payload");
        assert_eq!(h264_payload["image"], "data:video/h264;base64,AAAB");
        assert_eq!(h264_payload["keyframe"], Value::Bool(true));
        assert_eq!(h264_payload["codec"], "h264");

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
    fn 四块屏逐屏取帧并按序号与显示块数上送() {
        use std::cell::RefCell;

        let calls = RefCell::new(Vec::new());
        let texts = collect_changed_frame_texts_with("four-screen-session", |action| {
            calls.borrow_mut().push(action.to_string());
            let index = action
                .strip_prefix("watch-engine:next:")
                .and_then(|value| value.parse::<usize>().ok())?;
            if index >= 4 {
                return None;
            }
            Some(Ok(json!({
                "changed": true,
                "screenshot": format!("QUJD{index}"),
                "mime": "image/jpeg",
                "displayIndex": index,
                "displayCount": 4,
            })))
        });

        assert_eq!(
            calls.into_inner(),
            vec![
                "watch-engine:next:0",
                "watch-engine:next:1",
                "watch-engine:next:2",
                "watch-engine:next:3",
            ]
        );
        let images: Vec<String> = texts
            .iter()
            .map(|text| {
                serde_json::from_str::<Value>(text).expect("frame json")["image"]
                    .as_str()
                    .expect("image data url")
                    .to_string()
            })
            .collect();
        assert_eq!(
            images,
            vec![
                "data:image/jpeg;base64,QUJD0",
                "data:image/jpeg;base64,QUJD1",
                "data:image/jpeg;base64,QUJD2",
                "data:image/jpeg;base64,QUJD3",
            ]
        );

        // displayCount=2 时只取前两块屏,不再请求后续屏。
        let two_calls = RefCell::new(Vec::new());
        let two_texts = collect_changed_frame_texts_with("two-screen-session", |action| {
            two_calls.borrow_mut().push(action.to_string());
            let index = action
                .strip_prefix("watch-engine:next:")
                .and_then(|value| value.parse::<usize>().ok())?;
            Some(Ok(json!({
                "changed": true,
                "screenshot": "QUJD",
                "displayIndex": index,
                "displayCount": 2,
            })))
        });
        assert_eq!(two_texts.len(), 2);
        assert_eq!(
            two_calls.into_inner(),
            vec!["watch-engine:next:0", "watch-engine:next:1"]
        );
    }

    #[test]
    fn 令牌文件缺失或损坏时主程序桥可检测并补写() {
        let path = std::env::temp_dir().join(format!(
            "ihui-watch-token-test-{}-{}.json",
            std::process::id(),
            now_ms()
        ));
        let _ = std::fs::remove_file(&path);
        assert!(!token_file_matches(&path, "eyJ.a.b"));
        write_watch_token_file(&path, "eyJ.a.b").expect("write token file");
        assert!(token_file_matches(&path, "eyJ.a.b"));
        assert!(!token_file_matches(&path, "eyJ.other"));
        std::fs::write(&path, "not-json").expect("corrupt token file");
        assert!(!token_file_matches(&path, "eyJ.a.b"));
        let _ = std::fs::remove_file(&path);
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
