// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 远程控制被控端：屏幕采集、硬件编码与会话编排。
//!
//! 对上层只暴露三件事：能不能采（probe）、开一路会话（start）、看会话状态（stats）。
//! 采集与编码都在独立线程，主线程不会被画面卡住。

pub mod avcc;
pub mod capture;
pub mod encoder;
pub mod engine;
pub mod input;
pub mod session;
pub mod transport;

use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use capture::MonitorDescriptor;
use encoder::{probe_nvenc, Codec};
use session::{SessionConfig, SessionHandle, SessionStats};
use tauri::AppHandle;

static ACTIVE: OnceLock<Mutex<Option<SessionHandle>>> = OnceLock::new();

fn active() -> &'static Mutex<Option<SessionHandle>> {
    ACTIVE.get_or_init(|| Mutex::new(None))
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct ProbeResult {
    pub monitors: Vec<MonitorDescriptor>,
    pub nvenc_available: bool,
    pub nvenc_version: Option<String>,
    pub nvenc_error: Option<String>,
}

/// 开播前先问一句：有哪些屏可采、硬件编码器能不能用。
#[tauri::command]
pub fn remote_probe() -> ProbeResult {
    let monitors = capture::list_monitors();
    match probe_nvenc() {
        Ok(version) => ProbeResult {
            monitors,
            nvenc_available: (version >> 4, version & 0xF) >= (12, 1),
            nvenc_version: Some(format!("{}.{}", version >> 4, version & 0xF)),
            nvenc_error: None,
        },
        Err(err) => ProbeResult {
            monitors,
            nvenc_available: false,
            nvenc_version: None,
            nvenc_error: Some(err),
        },
    }
}

/// 开一路被控会话。已有会话会先被正常收掉，同一时刻只允许一路。
#[tauri::command]
pub fn remote_session_start(
    monitor_index: Option<usize>,
    codec: Option<String>,
    bitrate_mbps: Option<u32>,
    fps: Option<u32>,
) -> Result<SessionStats, String> {
    let mut guard = active()
        .lock()
        .map_err(|_| "远程会话锁已损坏".to_string())?;
    if let Some(mut running) = guard.take() {
        running.shutdown();
    }

    let codec = match codec.as_deref() {
        Some("h264") => Codec::H264,
        _ => Codec::Hevc,
    };
    let handle = session::start(SessionConfig {
        monitor_index,
        codec,
        bitrate_mbps: bitrate_mbps.unwrap_or(20).clamp(4, 100),
        fps: fps.unwrap_or(60).clamp(15, 120),
        sink: None,
    })?;

    // 采集与编码器初始化在子线程里跑，给它一点时间把首帧准备好再回报，
    // 这样初始化失败能当场返回错误，而不是假装成功。
    std::thread::sleep(Duration::from_millis(250));
    let stats = handle.stats();
    if let Some(err) = &stats.last_error {
        let mut handle = handle;
        handle.shutdown();
        return Err(err.clone());
    }
    *guard = Some(handle);
    Ok(stats)
}

/// 停止指定远程会话。
#[tauri::command]
pub fn remote_session_stop() -> Result<(), String> {
    let mut guard = active()
        .lock()
        .map_err(|_| "远程会话锁已损坏".to_string())?;
    if let Some(mut handle) = guard.take() {
        handle.shutdown();
    }
    Ok(())
}

/// 查询远程会话统计（时延、码率等）。
#[tauri::command]
pub fn remote_session_stats() -> Option<SessionStats> {
    let guard = active().lock().ok()?;
    guard.as_ref().map(|handle| handle.stats())
}

/// 控制端每来一条鼠标键盘事件就调一次。单条注入耗时在微秒级，
/// 高频场景下前端可以攒批再发（传输层接入后走同一条通道）。
#[tauri::command]
pub fn remote_input_inject(event: input::InputEvent) -> Result<(), String> {
    input::inject(&event)
}

/// 连上服务端待命。同一时刻只保留一条连接，重复调用会先断开旧的。
#[tauri::command]
pub fn remote_transport_connect(url: String) -> Result<(), String> {
    transport::connect(url)
}

/// 断开当前远程传输连接。
#[tauri::command]
pub fn remote_transport_disconnect() {
    transport::disconnect()
}

/// 查询远程传输连接状态。
#[tauri::command]
pub fn remote_transport_status() -> transport::TransportStatus {
    transport::status()
}

/// 查询桌面端内置 Python 被控端是否可用、是否在跑。
#[tauri::command]
pub fn remote_host_engine_status(app: AppHandle) -> engine::EngineStatus {
    engine::status(&app)
}

/// 幂等确保内置被控端在跑：已用同一张主机票运行则直接返回；换票时平滑重启。
#[tauri::command]
pub fn remote_host_engine_ensure(
    app: AppHandle,
    host_token: String,
    device_id: String,
    name: String,
    api_base: String,
    ws_base: String,
) -> Result<engine::EngineStatus, String> {
    engine::ensure(&app, &host_token, &device_id, &name, &api_base, &ws_base)
}

/// 停掉内置被控端（用户手动关闭本机被控端时使用）。
#[tauri::command]
pub fn remote_host_engine_stop() -> Result<(), String> {
    engine::stop()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
