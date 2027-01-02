// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 「网络加速 · 8K」本机托管（桌面端独占，2026-12-26）。
//!
//! 用户在「设置 → 客户端」点一次开关，桌面端自己把整条链路拉起来，不需要用户装
//! Python / Node / 任何代理软件：
//!   1. 调内置 Node 跑 `resources/net-accel/setup.cjs`（生成本机专属 CA + 叶子证书、
//!      免费注册用户自己的 WARP 身份、生成 mihomo 配置与 40 个通道端口）；
//!   2. 把本机 CA 装进「当前用户受信任根证书」（crypt32 直写；已信任就直接跳过，
//!      首次未信任由 Windows 弹一次「安全警告」请用户点「是」，不反复打扰）；
//!   3. 用随包分发的 `mihomo.exe`（本地配置 `mihomo.yaml`）与 `accel.cjs`（本地 8K
//!      加速器）起两个隐藏子进程，并在启动时清掉上次遗留的同名进程；
//!   4. 把 Windows 系统代理（HKCU Internet Settings）指向 `127.0.0.1:17890`，并备份原值；
//!      当前进程有管理员权限时同时开全机 TUN 接管（wintun.dll，老 WarpMihomo 同款分流规则），
//!      不认系统代理的进程（命令行、Git、游戏等）也走同一套分流；没有管理员权限则退回系统代理模式；
//! 关闭时反向执行：停子进程 + 还原系统代理原值（证书保留，下次复用）。
//! 应用退出（`RunEvent::Exit`）同样还原系统代理，避免把用户网络留在死端口上；
//! 但保留「上次是开启态」的标记，下次启动自动恢复。
//!
//! 边界：只绑 127.0.0.1；端口 17890/19090/18899/35500-35539 与生产 WarpMihomo 错开；
//! 所有派生进程 `CREATE_NO_WINDOW`（仓库 §0a 16 铁律）；不下载/不执行任何外部脚本。

use serde::{Deserialize, Serialize};
use std::collections::{HashSet, VecDeque};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use futures_util::stream::{FuturesUnordered, StreamExt};
use tauri::{AppHandle, Manager};

/// 混合代理端口（系统代理指向它）。开发构建(debug_assertions)整体换一套端口 + 独立数据目录,
/// 与正式版彻底分家——2026-12-30 实测 `tauri dev` 验证时曾与正式版共用同一份 net-accel 状态、
/// 同一个 mihomo 与同一套系统代理:开发端一退出就把加速停了/把「开启意愿」写成 false,
/// 正式版的 APKPure 页面随即因 DNS 污染打不开,看上去就是"登录又掉了"。
#[cfg(not(debug_assertions))]
pub const MIXED_PORT: u16 = 17890;
#[cfg(debug_assertions)]
pub const MIXED_PORT: u16 = 27890;
/// 非 8K 影院 googlevideo 动画走的内核普通回退端口（不占 8K 干净节点通路）
#[cfg(not(debug_assertions))]
pub const FALLBACK_PORT: u16 = 17891;
#[cfg(debug_assertions)]
pub const FALLBACK_PORT: u16 = 27891;
/// mihomo 控制接口端口（只读探活）
#[cfg(not(debug_assertions))]
pub const API_PORT: u16 = 19090;
#[cfg(debug_assertions)]
pub const API_PORT: u16 = 29090;
/// 本地 8K 加速器监听端口（mihomo 把 googlevideo 流量送进来）
#[cfg(not(debug_assertions))]
pub const ACCEL_PORT: u16 = 18899;
#[cfg(debug_assertions)]
pub const ACCEL_PORT: u16 = 28899;
/// 节点专属端口起点（40 条通道，一节点一端口）
#[cfg(not(debug_assertions))]
pub const SLOT_BASE: u16 = 35500;
#[cfg(debug_assertions)]
pub const SLOT_BASE: u16 = 45500;
/// 免费 WARP 身份目标数量
const WANT_IDS: u32 = 12;
/// 至少要有这么多身份才允许启用
const MIN_IDS: u32 = 6;
/// 节点名单自动更新间隔：4 小时一次（免费公开节点寿命短，定期从免费公开源换最新最快的 40 个）
const NODES_REFRESH_INTERVAL_MS: u64 = 4 * 3600 * 1000;
/// 链路要连续健康这么久（秒）才触发自动更新，避免刚开启/刚恢复就抢带宽影响上网
const NODES_REFRESH_MIN_HEALTHY_SECS: u64 = 45;
/// 自动更新失败后的退避时间（秒）：期间不重试，等下一轮
const NODES_REFRESH_RETRY_SECS: u64 = 15 * 60;
/// 自动更新脚本整个流程的超时（秒）：拉源 + 实测 300~400 个候选 + 热重载留足余量
const NODES_REFRESH_TIMEOUT_SECS: u64 = 360;
/// 8K 加速池并发：每节点 3 路（40 节点=120 路连续取流），预取窗口 120 块；实测 120 路持续吞吐约 84.7Mbps，
/// 对 45.4Mbps 的 8K 片源仍有约 1.87 倍余量，同时比 160 路少 40 条 TLS 连接、峰值内存更低
pub const ACCEL_LANE_MULTIPLIER: u32 = 3;
pub const ACCEL_AHEAD_BLOCKS: usize = 120;
/// 真实 8K 速度区间：按 8K 加速池同款并发与分块口径，固定 10 秒时间窗口统计完成字节数，取最近 5 次区间。
/// 完整池采样较吃带宽，界面打开时约每 60 秒采一次；界面关闭不采，正在播放 8K 时不抢带宽。
const LIVE_SPEED_INTERVAL_MS: u64 = 60_000;
const LIVE_SPEED_WINDOW: usize = 5;
const LIVE_SPEED_LANE_BYTES: u64 = 1024 * 1024;
const LIVE_SPEED_SAMPLE_SECS: u64 = 10;
const LIVE_SPEED_BLOCK_SLOTS: u64 = 360;
/// 8K 片源约 45.4 Mbps，稳定线留约 10% 余量；区间下限达到它才判定「稳定可看 8K」
pub const LIVE_SPEED_STABLE_MIN_MBPS: f64 = 50.0;
const LIVE_SPEED_STABLE_MIN_SAMPLES: u32 = 3;
static LIVE_SPEED_RUNNING: AtomicBool = AtomicBool::new(false);
static LIVE_SPEED_LAST_SPAWN_MS: AtomicU64 = AtomicU64::new(0);
static LIVE_SPEED_GEN: AtomicU64 = AtomicU64::new(0);
static LIVE_SPEED_HISTORY: OnceLock<Mutex<VecDeque<f64>>> = OnceLock::new();

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetAccel8kStatus {
    /// 是否有一键看 8K 的守护任务在跑
    pub active: bool,
    /// idle | enabling | probing | switching | opening | loading | tuning | playing | rotating | error
    pub phase: String,
    pub message: String,
    /// 当前选中的干净节点
    pub node: String,
    /// 播放器实际画质标签（如 4320p60 HDR）
    pub quality: String,
    pub width: u32,
    pub height: u32,
    pub dropped_frames: u64,
    pub total_frames: u64,
    pub buffered_secs: f64,
    pub playing: bool,
    /// 已探测的节点数
    pub tried: u32,
    /// 干净节点总数
    pub clean_nodes: u32,
    pub tab_id: Option<u64>,
    pub url: String,
    pub updated_at_ms: u64,
}

impl Default for NetAccel8kStatus {
    fn default() -> Self {
        NetAccel8kStatus {
            active: false,
            phase: "idle".into(),
            message: String::new(),
            node: String::new(),
            quality: String::new(),
            width: 0,
            height: 0,
            dropped_frames: 0,
            total_frames: 0,
            buffered_secs: 0.0,
            playing: false,
            tried: 0,
            clean_nodes: 0,
            tab_id: None,
            url: String::new(),
            updated_at_ms: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetAccelStatus {
    /// 是否支持托管（目前只在 Windows 实现）
    pub supported: bool,
    /// 用户上次是否开启（跨启动保留）
    pub enabled: bool,
    /// 链路是否真的在跑（子进程活着 + 系统代理指向我们）
    pub running: bool,
    /// idle | preparing | starting | running | stopping | error
    pub phase: String,
    /// 进度/错误的人话说明
    pub message: String,
    pub mixed_port: u16,
    pub api_port: u16,
    pub accel_port: u16,
    /// 系统代理当前是否指向本机加速端口
    pub system_proxy: bool,
    /// 一键看 8K 在线视频的守护状态
    pub watch: NetAccel8kStatus,
    /// 节点名单自动更新：最近一次成功更新时间（毫秒时间戳；0 = 还没自动更新过，用的随包名单）
    #[serde(default)]
    pub nodes_updated_at_ms: u64,
    /// 当前生效的节点数量（自动更新名单优先，0 = 未读到）
    #[serde(default)]
    pub nodes_count: u32,
    /// 新版本总开关已内置 8K 干净节点自动优选（Web 据此隐藏旧版单独的「一键看 8K」按钮）
    #[serde(default)]
    pub auto8k: bool,
    /// 真实 8K 速度区间：最近一次 8K 加速池实测速率（Mbps；0 = 还没测出/已停止，保留旧版字段兼容）
    #[serde(default)]
    pub live_speed_mbps: f64,
    /// 最近 5 次 8K 加速池实测的区间下限（Mbps）
    #[serde(default)]
    pub live_speed_min_mbps: f64,
    /// 最近 5 次 8K 加速池实测的区间上限（Mbps）
    #[serde(default)]
    pub live_speed_max_mbps: f64,
    /// 当前区间包含的真实样本次数
    #[serde(default)]
    pub live_speed_samples: u32,
    /// 样本已足够且区间下限达到 8K 稳定线（≥50 Mbps）
    #[serde(default)]
    pub live_speed_stable: bool,
    /// 实测来源（8K 加速池路数）
    #[serde(default)]
    pub live_speed_node: String,
    /// 最近一次池实测成功时间（毫秒时间戳；0 = 未测过）
    #[serde(default)]
    pub live_speed_updated_at_ms: u64,
}

impl NetAccelStatus {
    fn idle() -> Self {
        NetAccelStatus {
            supported: cfg!(windows),
            enabled: false,
            running: false,
            phase: "idle".into(),
            message: String::new(),
            mixed_port: MIXED_PORT,
            api_port: API_PORT,
            accel_port: ACCEL_PORT,
            system_proxy: false,
            watch: NetAccel8kStatus::default(),
            nodes_updated_at_ms: 0,
            nodes_count: 0,
            auto8k: true,
            live_speed_mbps: 0.0,
            live_speed_min_mbps: 0.0,
            live_speed_max_mbps: 0.0,
            live_speed_samples: 0,
            live_speed_stable: false,
            live_speed_node: String::new(),
            live_speed_updated_at_ms: 0,
        }
    }
}

fn live_speed_history() -> &'static Mutex<VecDeque<f64>> {
    LIVE_SPEED_HISTORY.get_or_init(|| Mutex::new(VecDeque::new()))
}

fn clear_live_speed_history() {
    live_speed_history()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clear();
}

fn round_speed(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

/// 把滚动样本窗口折算成稳定速度区间（下限、上限，保留 1 位小数）。
pub fn live_speed_range_of(samples: &VecDeque<f64>) -> (f64, f64) {
    let mut lo = f64::INFINITY;
    let mut hi = f64::NEG_INFINITY;
    for &v in samples {
        if v.is_finite() && v > 0.0 {
            lo = lo.min(v);
            hi = hi.max(v);
        }
    }
    if !lo.is_finite() || !hi.is_finite() {
        return (0.0, 0.0);
    }
    (round_speed(lo), round_speed(hi))
}

fn reset_live_speed_fields(s: &mut NetAccelStatus) {
    s.live_speed_mbps = 0.0;
    s.live_speed_min_mbps = 0.0;
    s.live_speed_max_mbps = 0.0;
    s.live_speed_samples = 0;
    s.live_speed_stable = false;
    s.live_speed_node.clear();
    s.live_speed_updated_at_ms = 0;
}

fn state_slot() -> &'static Mutex<NetAccelStatus> {
    static STATE: OnceLock<Mutex<NetAccelStatus>> = OnceLock::new();
    STATE.get_or_init(|| Mutex::new(NetAccelStatus::idle()))
}

fn read_state() -> NetAccelStatus {
    state_slot().lock().unwrap_or_else(|e| e.into_inner()).clone()
}

fn write_state(f: impl FnOnce(&mut NetAccelStatus)) {
    let mut g = state_slot().lock().unwrap_or_else(|e| e.into_inner());
    f(&mut g);
}

fn set_phase(phase: &str, msg: impl Into<String>) {
    let msg = msg.into();
    write_state(|s| {
        s.phase = phase.to_string();
        s.message = msg;
        s.running = phase == "running";
    });
}

// ---------- 一键看 8K：守护状态 / 取消代次 ----------

/// 8K 在线影院演示片：91 秒 4320p60（AV1，约 45 Mbps，比 50~70 Mbps 的 8K HDR 长片更耐抖）
const YT_VIDEO_ID: &str = "wrFKWVcQYKQ";
const YT_WATCH_URL: &str = "https://www.youtube.com/watch?v=wrFKWVcQYKQ";
/// 本地 8K 影院页路径前缀（由桌面端内置回环 HTTP 服务承载）
const CINEMA_PATH: &str = "/ihui-8k/";
const GROUP_8K: &str = "🎯 8K 节点";
const GROUP_YT: &str = "📹 油管视频";
const GROUP_AUTO: &str = "♻️ 自动选择";
const GROUP_UPSTREAM: &str = "🛰 整合代理";

fn watch_slot() -> &'static Mutex<NetAccel8kStatus> {
    static WATCH: OnceLock<Mutex<NetAccel8kStatus>> = OnceLock::new();
    WATCH.get_or_init(|| Mutex::new(NetAccel8kStatus::default()))
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn watch_snapshot() -> NetAccel8kStatus {
    watch_slot().lock().unwrap_or_else(|e| e.into_inner()).clone()
}

fn watch_set(f: impl FnOnce(&mut NetAccel8kStatus)) {
    let mut g = watch_slot().lock().unwrap_or_else(|e| e.into_inner());
    f(&mut g);
    g.updated_at_ms = now_ms();
}

/// 每次点击「一键看 8K」/关闭加速/退出应用都会自增；旧任务发现代次变了立即停手。
static WATCH_GEN: AtomicU64 = AtomicU64::new(0);

fn watch_alive(gen: u64) -> bool {
    WATCH_GEN.load(Ordering::SeqCst) == gen
}

fn watch_set_phase(gen: u64, phase: &str, msg: impl Into<String>) {
    if !watch_alive(gen) {
        return;
    }
    let msg = msg.into();
    watch_set(|w| {
        w.active = true;
        w.phase = phase.to_string();
        w.message = msg;
        w.playing = phase == "playing";
    });
}

fn cancel_watch() {
    WATCH_GEN.fetch_add(1, Ordering::SeqCst);
    watch_set(|w| {
        *w = NetAccel8kStatus::default();
    });
}

// ---------- 路径 ----------

/// 数据目录：`%LOCALAPPDATA%\IHUI\net-accel`（不放仓库、不放安装目录，升级不丢身份/证书）。
/// 开发构建(debug_assertions)落 `%LOCALAPPDATA%\IHUI-dev\net-accel-dev`,不与正式版共用
/// 身份/证书/pid/开启状态——开发端退出时只杀自己 pids.json 里的进程、只还原自己写过的代理。
pub fn data_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    if cfg!(debug_assertions) {
        base.join("IHUI-dev").join("net-accel-dev")
    } else {
        base.join("IHUI").join("net-accel")
    }
}

/// 资源目录：安装包 `resource_dir()/net-accel`；开发态回落到源码树 `resources/net-accel`。
fn resource_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(dir) = app.path().resource_dir() {
        // Tauri 的 resource_dir 可能带 Windows verbatim 前缀 `\\?\D:\...`：
        // Node 作为脚本参数解析会报 `EISDIR: lstat 'D:'`，这里先剥成普通路径。
        let p = simplify_path(dir).join("net-accel");
        if p.is_dir() {
            return Some(p);
        }
    }
    let dev = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join("net-accel");
    if dev.is_dir() {
        return Some(dev);
    }
    None
}

// ---------- 隐藏子进程（复用 device_executor 的实现，不另写第二份） ----------

use crate::device_executor::{find_node, hidden_command, simplify_path};

fn kill_pid(pid: u32) {
    if pid == 0 {
        return;
    }
    let _ = hidden_command("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

fn read_pids(data: &Path) -> (Option<u32>, Option<u32>) {
    let Ok(raw) = std::fs::read_to_string(data.join("pids.json")) else {
        return (None, None);
    };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return (None, None);
    };
    (
        v.get("mihomo").and_then(|x| x.as_u64()).map(|x| x as u32),
        v.get("accel").and_then(|x| x.as_u64()).map(|x| x as u32),
    )
}

fn write_pids(data: &Path, mihomo: Option<u32>, accel: Option<u32>) {
    let _ = std::fs::write(
        data.join("pids.json"),
        serde_json::json!({ "mihomo": mihomo, "accel": accel }).to_string(),
    );
}

/// 清掉上一次留下的子进程（pid 来自我们自己的 pids.json，只动这两个 pid）。
fn kill_recorded(data: &Path) {
    let (m, a) = read_pids(data);
    if let Some(p) = a {
        kill_pid(p);
    }
    if let Some(p) = m {
        kill_pid(p);
    }
    let _ = std::fs::remove_file(data.join("pids.json"));
    let _ = std::fs::remove_file(data.join(".accel-idle"));
}

/// 加速器无播放时已写 `.accel-idle` 标记；按 pid 把它的工作集还给系统（仅 Windows）。
#[cfg(windows)]
fn trim_accel_if_idle(data: &Path) {
    let marker = data.join(".accel-idle");
    let Ok(meta) = std::fs::metadata(&marker) else {
        return;
    };
    if let Ok(modified) = meta.modified() {
        if modified.elapsed().map(|d| d.as_millis() < 1500).unwrap_or(false) {
            return;
        }
    }
    let (_, accel) = read_pids(data);
    if let Some(pid) = accel {
        if win::process_alive(pid) {
            let _ = win::trim_working_set(pid);
        }
    }
}

fn port_open(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(400)).is_ok()
}

fn port_free(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

fn wait_port(port: u16, secs: u64) -> bool {
    let start = Instant::now();
    while start.elapsed() < Duration::from_secs(secs) {
        if port_open(port) {
            return true;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    false
}

/// 等一组端口全部释放（taskkill 后内核/Node 退出与端口回收有延迟，立刻检查会误判“被占用”）。
fn wait_ports_free(ports: &[u16], secs: u64) -> bool {
    let start = Instant::now();
    loop {
        if ports.iter().all(|p| port_free(*p)) {
            return true;
        }
        if start.elapsed() >= Duration::from_secs(secs) {
            return false;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
}

fn op_lock() -> &'static Mutex<()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
}

/// 应用正在退出：阻止进行中的准备流程在退出后又把系统代理切回本机端口。
static EXITING: AtomicBool = AtomicBool::new(false);
/// 后台看门狗只起一次。
#[cfg(windows)]
static WATCHDOG_STARTED: AtomicBool = AtomicBool::new(false);
/// 正在执行开启/自动恢复流程（do_enable 持锁期间为 true），看门狗此时不插手，避免重复拉起。
static ENABLE_IN_FLIGHT: AtomicBool = AtomicBool::new(false);
/// 正在后台执行「节点名单自动更新」（同一进程只允许一个更新线程）。
static NODES_REFRESH_RUNNING: AtomicBool = AtomicBool::new(false);

/// 节点名单自动更新：距上次失败（或被另一进程抢跑让路）后，下一次允许再试的时间点。
fn nodes_refresh_retry_slot() -> &'static Mutex<Option<std::time::Instant>> {
    static SLOT: OnceLock<Mutex<Option<std::time::Instant>>> = OnceLock::new();
    SLOT.get_or_init(|| Mutex::new(None))
}

/// 解析 nodes-refresh-meta.json：返回（最近成功更新时间毫秒时间戳，节点数）。
fn parse_nodes_meta(text: &str) -> (u64, u32) {
    let v = match serde_json::from_str::<serde_json::Value>(text) {
        Ok(v) => v,
        Err(_) => return (0, 0),
    };
    let updated = v.get("updatedAt").and_then(|x| x.as_u64()).unwrap_or(0);
    let count = v.get("nodesCount").and_then(|x| x.as_u64()).unwrap_or(0);
    if updated == 0 || count == 0 {
        return (0, 0);
    }
    (updated, count.min(u32::MAX as u64) as u32)
}

/// 读数据目录里的节点更新信息：优先 nodes-refresh-meta.json（成功更新后写入）；
/// 没有时若已有人放了 nodes-live.json 就报它的节点数（时间戳记 0）。
fn read_nodes_meta(data: &Path) -> (u64, u32) {
    let text = std::fs::read_to_string(data.join("nodes-refresh-meta.json")).unwrap_or_default();
    let (ts, count) = parse_nodes_meta(&text);
    if count > 0 {
        return (ts, count);
    }
    let live = std::fs::read_to_string(data.join("nodes-live.json")).unwrap_or_default();
    if let Ok(serde_json::Value::Array(a)) = serde_json::from_str::<serde_json::Value>(&live) {
        if !a.is_empty() {
            return (0, a.len().min(u32::MAX as usize) as u32);
        }
    }
    (0, 0)
}

/// 该不该自动更新节点名单：从未成功更新过 → 马上该更新；更新过 → 超过间隔再更新；
/// 失败退避期内 → 不试。
#[cfg(windows)]
fn nodes_refresh_due(data: &Path) -> bool {
    if let Some(until) = *nodes_refresh_retry_slot().lock().unwrap_or_else(|e| e.into_inner()) {
        if std::time::Instant::now() < until {
            return false;
        }
    }
    let (updated, count) = read_nodes_meta(data);
    if updated == 0 || count == 0 {
        return true;
    }
    now_ms().saturating_sub(updated) >= NODES_REFRESH_INTERVAL_MS
}

fn write_enabled_marker(enabled: bool) {
    let _ = std::fs::write(
        data_dir().join("state.json"),
        format!("{{\"enabled\":{enabled}}}"),
    );
}

/// 整条链路是否健康：两个子进程都活着，混合端口 / 控制口 / 加速器端口都在监听。
fn link_healthy() -> bool {
    #[cfg(windows)]
    {
        let data = data_dir();
        let (m, a) = read_pids(&data);
        match (m, a) {
            (Some(mp), Some(ap)) => {
                win::process_alive(mp)
                    && win::process_alive(ap)
                    && port_open(MIXED_PORT)
                    && port_open(API_PORT)
                    && port_open(ACCEL_PORT)
            }
            _ => false,
        }
    }
    #[cfg(not(windows))]
    {
        false
    }
}

// ---------- Windows 系统代理 / CA ----------

#[cfg(windows)]
mod win {
    use std::ffi::c_void;
    use std::path::Path;
    use winreg::enums::*;
    use winreg::RegKey;

    const INET_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Internet Settings";

    #[derive(serde::Serialize, serde::Deserialize)]
    pub struct ProxyBackup {
        pub enable: u32,
        pub server: String,
        pub over: String,
        pub pac: String,
    }

    /// 读当前系统代理（备份用）
    pub fn read_proxy() -> ProxyBackup {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let key = match hkcu.open_subkey_with_flags(INET_KEY, KEY_READ) {
            Ok(k) => k,
            Err(_) => {
                return ProxyBackup {
                    enable: 0,
                    server: String::new(),
                    over: String::new(),
                    pac: String::new(),
                }
            }
        };
        ProxyBackup {
            enable: key.get_value::<u32, _>("ProxyEnable").unwrap_or(0),
            server: key.get_value::<String, _>("ProxyServer").unwrap_or_default(),
            over: key.get_value::<String, _>("ProxyOverride").unwrap_or_default(),
            pac: key.get_value::<String, _>("AutoConfigURL").unwrap_or_default(),
        }
    }

    fn write_values(enable: u32, server: &str, over: &str, pac: &str) -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let key = hkcu
            .open_subkey_with_flags(INET_KEY, KEY_READ | KEY_WRITE)
            .map_err(|e| format!("打开系统代理设置失败: {e}"))?;
        key.set_value("ProxyEnable", &enable)
            .map_err(|e| format!("写系统代理开关失败: {e}"))?;
        if server.is_empty() {
            let _ = key.delete_value("ProxyServer");
        } else {
            key.set_value("ProxyServer", &server)
                .map_err(|e| format!("写系统代理地址失败: {e}"))?;
        }
        if over.is_empty() {
            let _ = key.delete_value("ProxyOverride");
        } else {
            let _ = key.set_value("ProxyOverride", &over);
        }
        if pac.is_empty() {
            let _ = key.delete_value("AutoConfigURL");
        } else {
            let _ = key.set_value("AutoConfigURL", &pac);
        }
        notify_wininet();
        Ok(())
    }

    /// 把系统代理指向本机加速端口（首次调用前把原值落到 backup 文件）
    pub fn enable_system_proxy(data: &Path, port: u16) -> Result<(), String> {
        let backup_path = data.join("proxy-backup.json");
        if !backup_path.exists() {
            let b = read_proxy();
            let txt = serde_json::to_string(&b).map_err(|e| e.to_string())?;
            std::fs::write(&backup_path, txt).map_err(|e| format!("备份系统代理失败: {e}"))?;
        }
        write_values(
            1,
            &format!("127.0.0.1:{port}"),
            "localhost;127.*;10.*;192.168.*;<local>",
            "",
        )
    }

    /// 还原系统代理原值（没备份就只把开关关掉，不猜别的值）
    pub fn restore_system_proxy(data: &Path) {
        let backup_path = data.join("proxy-backup.json");
        let restored = std::fs::read_to_string(&backup_path)
            .ok()
            .and_then(|t| serde_json::from_str::<ProxyBackup>(&t).ok());
        match restored {
            Some(b) => {
                // 备份本身就指向本机加速端口（历史脏备份）时绝不能还原回去，否则又把用户网络留在死端口
                if b.server.contains(&format!("127.0.0.1:{}", super::MIXED_PORT)) {
                    let _ = write_values(0, "", &b.over, &b.pac);
                } else {
                    let _ = write_values(b.enable, &b.server, &b.over, &b.pac);
                }
                let _ = std::fs::remove_file(&backup_path);
            }
            None => {
                // 没备份：只把「指向我们」的那一项关掉并清掉死地址，别动用户的其它设置
                let now = read_proxy();
                if now.server.contains(&format!("127.0.0.1:{}", super::MIXED_PORT)) {
                    let _ = write_values(0, "", &now.over, &now.pac);
                }
            }
        }
    }

    pub fn system_proxy_is_ours() -> bool {
        let b = read_proxy();
        b.enable == 1 && b.server.contains(&format!("127.0.0.1:{}", super::MIXED_PORT))
    }

    #[link(name = "wininet")]
    extern "system" {
        fn InternetSetOptionW(
            hinternet: *mut c_void,
            dwoption: u32,
            lpbuffer: *const c_void,
            dwbufferlength: u32,
        ) -> i32;
    }

    fn notify_wininet() {
        // INTERNET_OPTION_SETTINGS_CHANGED = 39, INTERNET_OPTION_REFRESH = 37
        unsafe {
            InternetSetOptionW(std::ptr::null_mut(), 39, std::ptr::null(), 0);
            InternetSetOptionW(std::ptr::null_mut(), 37, std::ptr::null(), 0);
        }
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CertOpenStore(
            store_provider: *const u8,
            encoding_type: u32,
            crypt_prov: usize,
            flags: u32,
            para: *const c_void,
        ) -> *mut c_void;
        fn CertAddEncodedCertificateToStore(
            store: *mut c_void,
            encoding_type: u32,
            encoded: *const u8,
            encoded_len: u32,
            disposition: u32,
            ctx: *mut *mut c_void,
        ) -> i32;
        fn CertCloseStore(store: *mut c_void, flags: u32) -> i32;
    }

    /// 本机当前用户根证书库里是否已经有这张 CA（按指纹查注册表投影）。
    /// Windows 的根证书库落在 HKCU\Software\Microsoft\SystemCertificates\Root\Certificates\<SHA1>。
    pub fn root_ca_trusted(thumbprint: &str) -> bool {
        let thumb = thumbprint.trim();
        if thumb.is_empty() {
            return false;
        }
        let subkey = format!("Software\\Microsoft\\SystemCertificates\\Root\\Certificates\\{thumb}");
        winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
            .open_subkey(&subkey)
            .is_ok()
    }

    /// 把 PEM 证书装进「当前用户 → 受信任的根证书颁发机构」。
    /// 已在根证书库则直接跳过：对已存在的 Root 证书再调 `CertAddEncodedCertificateToStore`
    /// 仍会让 Windows 弹出「安全警告」并阻塞工作线程（实测），导致每次开启都卡住。
    /// 首次未信任时由 Windows 弹一次安全确认，用户点「是」后生效。
    pub fn install_root_ca(pem_path: &Path, thumbprint: &str) -> Result<(), String> {
        if root_ca_trusted(thumbprint) {
            return Ok(());
        }
        use base64::Engine as _;
        let pem = std::fs::read_to_string(pem_path).map_err(|e| format!("读 CA 证书失败: {e}"))?;
        let body: String = pem
            .lines()
            .filter(|l| !l.trim_start().starts_with("-----"))
            .collect::<Vec<_>>()
            .join("");
        let der = base64::engine::general_purpose::STANDARD
            .decode(body.as_bytes())
            .map_err(|e| format!("CA 证书解码失败: {e}"))?;
        let root: Vec<u16> = "ROOT\0".encode_utf16().collect();
        const CERT_STORE_PROV_SYSTEM_W: usize = 10;
        const CERT_SYSTEM_STORE_CURRENT_USER: u32 = 0x0001_0000;
        const X509_ASN_ENCODING_OR_PKCS7: u32 = 0x0001_0001;
        const CERT_STORE_ADD_REPLACE_EXISTING: u32 = 3;
        unsafe {
            let store = CertOpenStore(
                CERT_STORE_PROV_SYSTEM_W as *const u8,
                0,
                0,
                CERT_SYSTEM_STORE_CURRENT_USER,
                root.as_ptr() as *const c_void,
            );
            if store.is_null() {
                return Err("打开当前用户根证书库失败".into());
            }
            let ok = CertAddEncodedCertificateToStore(
                store,
                X509_ASN_ENCODING_OR_PKCS7,
                der.as_ptr(),
                der.len() as u32,
                CERT_STORE_ADD_REPLACE_EXISTING,
                std::ptr::null_mut(),
            );
            CertCloseStore(store, 0);
            if ok == 0 {
                return Err("未信任本机证书：首次开启请在 Windows 弹出的「安全警告」里点「是」".into());
            }
        }
        Ok(())
    }

    #[link(name = "shell32")]
    extern "system" {
        fn IsUserAnAdmin() -> i32;
    }

    /// 当前进程是否以管理员身份运行：TUN 虚拟网卡（wintun）必须管理员权限。
    pub fn is_elevated() -> bool {
        unsafe { IsUserAnAdmin() != 0 }
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut c_void;
        fn GetExitCodeProcess(handle: *mut c_void, code: *mut u32) -> i32;
        fn CloseHandle(handle: *mut c_void) -> i32;
    }

    /// 进程是否仍活着（不误把已退出但 pid 残留当成健康）。
    pub fn process_alive(pid: u32) -> bool {
        if pid == 0 {
            return false;
        }
        const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;
        const STILL_ACTIVE: u32 = 259;
        unsafe {
            let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if h.is_null() {
                return false;
            }
            let mut code = 0u32;
            let ok = GetExitCodeProcess(h, &mut code);
            CloseHandle(h);
            ok != 0 && code == STILL_ACTIVE
        }
    }

    #[link(name = "psapi")]
    extern "system" {
        fn EmptyWorkingSet(handle: *mut c_void) -> i32;
    }

    /// 把加速器空闲进程的物理内存工作集还给系统：JS 堆/连接已清空，但 Node/V8/OpenSSL
    /// 的已释放页仍留在工作集里；空闲时调用 EmptyWorkingSet，任务管理器内存降到近 0，
    /// 下次播放请求到来再按需换回物理内存。只对带空闲标记的加速器 pid 调用。
    pub fn trim_working_set(pid: u32) -> bool {
        if pid == 0 {
            return false;
        }
        const PROCESS_SET_QUOTA: u32 = 0x0100;
        const PROCESS_QUERY_INFORMATION: u32 = 0x0400;
        unsafe {
            let h = OpenProcess(PROCESS_SET_QUOTA | PROCESS_QUERY_INFORMATION, 0, pid);
            if h.is_null() {
                return false;
            }
            let ok = EmptyWorkingSet(h);
            CloseHandle(h);
            ok != 0
        }
    }

    // ---- 跨进程「开启 / 关闭」操作闸（2027-01-02 修 8K 双开） ----
    // 主进程和隐藏待命 broker（--broker）各跑一条 net_accel 看门狗，两边都盯 state.json。
    // 只要「开启意愿」先落盘、链路还没起来（用户点开启 / 开机自动恢复 / 断线自愈），两边最多
    // 4 秒内都会判定“不健康 → 去 do_enable”，各拉一份 mihomo 抢同一组端口
    // (17890/19090/35500-35539) 和同一块 wintun 网卡 "Mihomo"：一边 bind 失败、一边 TUN
    // 建不出来，失败的进程还留成没有端口的僵尸内核，8K 启用链路必挂。
    // 用系统命名互斥量把「开启 / 关闭」整台机器串行化：谁抢到谁干活，没抢到的让路。
    #[link(name = "kernel32")]
    extern "system" {
        fn CreateMutexW(attrs: *mut c_void, initial_owner: i32, name: *const u16) -> *mut c_void;
        fn WaitForSingleObject(handle: *mut c_void, ms: u32) -> u32;
        fn ReleaseMutex(handle: *mut c_void) -> i32;
    }

    static OP_GATE_HANDLE: std::sync::OnceLock<usize> = std::sync::OnceLock::new();

    /// 跨进程操作权：Drop 释放。拿不到系统互斥量句柄时退化成「恒拿到」，不阻断正常使用。
    pub struct OpGate(Option<*mut c_void>);

    impl Drop for OpGate {
        fn drop(&mut self) {
            if let Some(h) = self.0 {
                unsafe {
                    ReleaseMutex(h);
                }
            }
        }
    }

    /// 尝试拿跨进程操作权，最多等 `wait_ms` 毫秒；被另一个进程占着就返回 None（让路）。
    pub fn op_gate_try(wait_ms: u32) -> Option<OpGate> {
        const WAIT_OBJECT_0: u32 = 0;
        const WAIT_ABANDONED: u32 = 0x80;
        let raw = *OP_GATE_HANDLE.get_or_init(|| unsafe {
            let name: Vec<u16> = "Local\\IHUI_NetAccel_Op_Gate\0".encode_utf16().collect();
            CreateMutexW(std::ptr::null_mut(), 0, name.as_ptr()) as usize
        });
        let h = raw as *mut c_void;
        if h.is_null() {
            return Some(OpGate(None));
        }
        let r = unsafe { WaitForSingleObject(h, wait_ms) };
        if r == WAIT_OBJECT_0 || r == WAIT_ABANDONED {
            Some(OpGate(Some(h)))
        } else {
            None
        }
    }
}

// ---------- 主流程 ----------

fn setup_result_line(text: &str) -> Option<serde_json::Value> {
    text.lines()
        .rev()
        .find_map(|l| l.strip_prefix("RESULT "))
        .and_then(|j| serde_json::from_str::<serde_json::Value>(j).ok())
}

/// 调 setup.cjs（幂等）：证书 / 免费 WARP 身份 / mihomo.yaml / ports.txt / 分流规则集
/// `tun`：是否开全机 TUN 接管（只在有管理员权限时为 true，否则生成纯系统代理配置）
fn run_setup(app: &AppHandle, data: &Path, res: &Path, tun: bool) -> Result<serde_json::Value, String> {
    let node = find_node(Some(app)).ok_or_else(|| "没找到内置 Node 运行时，无法准备加速组件".to_string())?;
    let setup_js = res.join("setup.cjs");
    if !setup_js.is_file() {
        return Err(format!("缺少准备脚本 {}", setup_js.display()));
    }
    let out_path = data.join("setup.out.log");
    let out = std::fs::OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(true)
        .open(&out_path)
        .map_err(|e| format!("打开准备日志失败: {e}"))?;
    let err = out.try_clone().map_err(|e| format!("复制日志句柄失败: {e}"))?;
    let mut cmd = hidden_command(&node);
    cmd.arg(&setup_js)
        .arg("--data")
        .arg(data)
        .arg("--res")
        .arg(res)
        .arg("--accel-port")
        .arg(ACCEL_PORT.to_string())
        .arg("--slot-base")
        .arg(SLOT_BASE.to_string())
        .arg("--want-ids")
        .arg(WANT_IDS.to_string())
        .arg("--min-ids")
        .arg(MIN_IDS.to_string())
        .arg("--api-port")
        .arg(API_PORT.to_string())
        .arg("--mixed-port")
        .arg(MIXED_PORT.to_string())
        .arg("--fallback-port")
        .arg(FALLBACK_PORT.to_string())
        .arg("--tun")
        .arg(if tun { "true" } else { "false" })
        .stdin(Stdio::null())
        .stdout(Stdio::from(out))
        .stderr(Stdio::from(err));
    let mut child: Child = cmd.spawn().map_err(|e| format!("启动准备脚本失败: {e}"))?;
    let start = Instant::now();
    let mut status = None;
    while start.elapsed() < Duration::from_secs(180) {
        match child.try_wait() {
            Ok(Some(st)) => {
                status = Some(st);
                break;
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(300)),
            Err(e) => return Err(format!("等待准备脚本失败: {e}")),
        }
    }
    if status.is_none() {
        let _ = child.kill();
        return Err("准备免费 WARP 身份超时（3 分钟）：请稍后重试".into());
    }
    let text = std::fs::read_to_string(&out_path).unwrap_or_default();
    let result = setup_result_line(&text);
    let ok = result
        .as_ref()
        .and_then(|v| v.get("ok"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    if !ok {
        let detail = result
            .as_ref()
            .and_then(|v| v.get("error"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| {
                text.lines()
                    .last()
                    .unwrap_or("准备脚本没有返回结果")
                    .chars()
                    .take(200)
                    .collect()
            });
        return Err(detail);
    }
    Ok(result.unwrap_or(serde_json::Value::Null))
}

/// 追加一行「节点自动更新」摘要到 nodes-refresh.log（不弹窗、只落文件）。
#[cfg(windows)]
fn append_nodes_log(data: &Path, line: &str) {
    use std::io::Write;
    let path = data.join("nodes-refresh.log");
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(f, "{line}");
    }
}

/// 调 nodes-refresh.cjs：从免费公开源拉节点 → 临时内核实测延迟 → 选前 40 个写 nodes-live.json →
/// setup.cjs 重生成配置 → 正式内核热重载；脚本内部任何一步失败都会自动回滚旧名单。
#[cfg(windows)]
fn run_nodes_refresh(app: &AppHandle, data: &Path, res: &Path) -> Result<serde_json::Value, String> {
    let node = find_node(Some(app)).ok_or_else(|| "没找到内置 Node 运行时".to_string())?;
    let script = res.join("nodes-refresh.cjs");
    if !script.is_file() {
        return Err(format!("缺少节点自动更新脚本 {}", script.display()));
    }
    let out_path = data.join("nodes-refresh.out.log");
    let out = std::fs::OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(true)
        .open(&out_path)
        .map_err(|e| format!("打开节点更新日志失败: {e}"))?;
    let err = out.try_clone().map_err(|e| format!("复制日志句柄失败: {e}"))?;
    let mut cmd = hidden_command(&node);
    cmd.arg(&script)
        .arg("--data")
        .arg(data)
        .arg("--res")
        .arg(res)
        .arg("--node")
        .arg(&node)
        .arg("--proxy")
        .arg(format!("http://127.0.0.1:{MIXED_PORT}"))
        .arg("--api")
        .arg(format!("http://127.0.0.1:{API_PORT}"))
        .arg("--accel-port")
        .arg(ACCEL_PORT.to_string())
        .arg("--slot-base")
        .arg(SLOT_BASE.to_string())
        .arg("--api-port")
        .arg(API_PORT.to_string())
        .arg("--mixed-port")
        .arg(MIXED_PORT.to_string())
        .arg("--fallback-port")
        .arg(FALLBACK_PORT.to_string())
        .arg("--want-ids")
        .arg(WANT_IDS.to_string())
        .arg("--min-ids")
        .arg(MIN_IDS.to_string())
        .arg("--tun")
        .arg(if win::is_elevated() { "true" } else { "false" })
        .stdin(Stdio::null())
        .stdout(Stdio::from(out))
        .stderr(Stdio::from(err));
    let mut child: Child = cmd.spawn().map_err(|e| format!("启动节点更新脚本失败: {e}"))?;
    let start = Instant::now();
    let mut status = None;
    while start.elapsed() < Duration::from_secs(NODES_REFRESH_TIMEOUT_SECS) {
        match child.try_wait() {
            Ok(Some(st)) => {
                status = Some(st);
                break;
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(500)),
            Err(e) => return Err(format!("等待节点更新脚本失败: {e}")),
        }
    }
    if status.is_none() {
        let _ = child.kill();
        let _ = child.wait();
        return Err("节点自动更新超时（6 分钟），已中止本次更新".into());
    }
    let text = std::fs::read_to_string(&out_path).unwrap_or_default();
    let result = setup_result_line(&text);
    let ok = result
        .as_ref()
        .and_then(|v| v.get("ok"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    if !ok {
        let detail = result
            .as_ref()
            .and_then(|v| v.get("error"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| {
                text.lines()
                    .last()
                    .unwrap_or("节点更新脚本没有返回结果")
                    .chars()
                    .take(200)
                    .collect()
            });
        return Err(detail);
    }
    Ok(result.unwrap_or(serde_json::Value::Null))
}

/// 后台线程跑一次节点自动更新（不阻塞看门狗）；成功/失败都记 nodes-refresh.log 并安排下次时间。
#[cfg(windows)]
fn spawn_nodes_refresh(app: &AppHandle, data: &Path) {
    if NODES_REFRESH_RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    let data = data.to_path_buf();
    std::thread::spawn(move || {
        let outcome = match resource_dir(&app) {
            Some(res) => run_nodes_refresh(&app, &data, &res),
            None => Err("安装包缺少 net-accel 资源目录".to_string()),
        };
        let line = match &outcome {
            Ok(v) => {
                let skipped = v.get("skipped").and_then(|x| x.as_bool()).unwrap_or(false);
                if skipped {
                    // 另一个进程（主进程/隐藏 broker）正在更新，稍后再看
                    *nodes_refresh_retry_slot().lock().unwrap_or_else(|e| e.into_inner()) =
                        Some(std::time::Instant::now() + Duration::from_secs(90));
                    "跳过：另一个进程正在更新节点名单".to_string()
                } else {
                    *nodes_refresh_retry_slot().lock().unwrap_or_else(|e| e.into_inner()) = None;
                    let nodes = v.get("nodes").and_then(|x| x.as_u64()).unwrap_or(0);
                    let avg = v.get("avgDelay").and_then(|x| x.as_u64()).unwrap_or(0);
                    let kept = v.get("keptPrev").and_then(|x| x.as_u64()).unwrap_or(0);
                    format!("成功：{nodes} 个节点，平均延迟 {avg}ms，保留旧节点 {kept} 个")
                }
            }
            Err(e) => {
                *nodes_refresh_retry_slot().lock().unwrap_or_else(|e| e.into_inner()) =
                    Some(std::time::Instant::now() + Duration::from_secs(NODES_REFRESH_RETRY_SECS));
                format!("失败（{} 分钟后重试）：{e}", NODES_REFRESH_RETRY_SECS / 60)
            }
        };
        append_nodes_log(&data, &format!("[{}] 节点自动更新{line}", now_ms()));
        NODES_REFRESH_RUNNING.store(false, Ordering::SeqCst);
        let refreshed = outcome
            .as_ref()
            .map(|v| v.get("ok").and_then(|x| x.as_bool()).unwrap_or(false)
                && !v.get("skipped").and_then(|x| x.as_bool()).unwrap_or(false))
            .unwrap_or(false);
        if refreshed && state_enabled() && link_healthy() {
            // 节点名单热切换后，8K 干净节点池也跟着重选，保证自动用上最新最快的节点。
            spawn_auto_optimize_8k();
        }
    });
}

/// 把随包的数据库文件拷进数据目录（mihomo 启动要读；缺了会自己联网下载，离线机器就起不来）
/// 同时同步 wintun.dll（TUN 虚拟网卡驱动，mihomo 从数据目录/-d 加载）与分流规则集 ruleset/*.list。
fn ensure_data_assets(res: &Path, data: &Path) {
    for name in ["geoip.metadb", "geosite.dat", "country.mmdb", "wintun.dll"] {
        let src = res.join(name);
        let dst = data.join(name);
        if src.is_file() && !dst.is_file() {
            let _ = std::fs::copy(&src, &dst);
        }
    }
    let rs_src = res.join("ruleset");
    if rs_src.is_dir() {
        let rs_dst = data.join("ruleset");
        let _ = std::fs::create_dir_all(&rs_dst);
        if let Ok(rd) = std::fs::read_dir(&rs_src) {
            for ent in rd.flatten() {
                let src = ent.path();
                if !src.is_file() {
                    continue;
                }
                let Some(name) = src.file_name() else { continue };
                let dst = rs_dst.join(name);
                let same = match (std::fs::read(&src), std::fs::read(&dst)) {
                    (Ok(a), Ok(b)) => a == b,
                    _ => false,
                };
                if !same {
                    let _ = std::fs::copy(&src, &dst);
                }
            }
        }
    }
}

fn spawn_logged(cmd: &mut Command, log_path: &Path) -> Result<Child, String> {
    let out = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_path)
        .map_err(|e| format!("打开日志失败: {e}"))?;
    let err = out.try_clone().map_err(|e| format!("复制日志句柄失败: {e}"))?;
    cmd.stdin(Stdio::null())
        .stdout(Stdio::from(out))
        .stderr(Stdio::from(err));
    cmd.spawn().map_err(|e| format!("启动失败: {e}"))
}

#[cfg(not(windows))]
fn do_enable(_app: &AppHandle) -> Result<(), String> {
    Err("当前系统暂不支持：网络加速 8K 目前只在 Windows 桌面端提供".into())
}

#[cfg(windows)]
fn do_enable(app: &AppHandle) -> Result<(), String> {
    struct InFlightGuard;
    impl Drop for InFlightGuard {
        fn drop(&mut self) {
            ENABLE_IN_FLIGHT.store(false, Ordering::SeqCst);
        }
    }
    ENABLE_IN_FLIGHT.store(true, Ordering::SeqCst);
    let _inflight = InFlightGuard;
    // 跨进程互斥（主进程 / 隐藏 broker 各有一条看门狗）：抢不到说明另一进程正在开/关，这里让路，
    // 由它收尾；看门狗下一轮复查 link_healthy() 通过就自然放行，不再两边各拉一份 mihomo 互抢端口。
    let Some(_op_gate) = win::op_gate_try(1500) else {
        set_phase(
            "preparing",
            "另一个进程正在开启网络加速，等待其完成后会自动就绪…",
        );
        return Ok(());
    };
    // 等闸期间链路已被（本轮或另一进程）拉起来：直接算成功，别推倒重来。
    // 注意必须把本进程状态也同步成 running，否则界面会一直停在「正在开启」并且看不到自动 8K 状态。
    if link_healthy() && win::system_proxy_is_ours() {
        write_enabled_marker(true);
        set_phase(
            "running",
            format!("已启用：复用已有加速链路，出口 127.0.0.1:{MIXED_PORT}"),
        );
        write_state(|s| {
            s.enabled = true;
            s.running = true;
        });
        if !EXITING.load(Ordering::SeqCst) {
            spawn_auto_optimize_8k();
        }
        return Ok(());
    }
    let _guard = op_lock().lock().unwrap_or_else(|e| e.into_inner());
    match do_enable_inner(app) {
        Ok(()) => Ok(()),
        Err(e) => {
            let data = data_dir();
            kill_recorded(&data);
            if win::system_proxy_is_ours() {
                win::restore_system_proxy(&data);
            }
            let proxy_clean = !win::system_proxy_is_ours();
            write_enabled_marker(false);
            write_state(|s| s.enabled = false);
            if proxy_clean {
                Err(e)
            } else {
                Err(format!(
                    "{e}；系统代理未能自动还原，请在 Windows 设置 → 网络和 Internet → 代理 里关闭「使用代理服务器」"
                ))
            }
        }
    }
}

#[cfg(windows)]
fn do_enable_inner(app: &AppHandle) -> Result<(), String> {
    let data = data_dir();
    std::fs::create_dir_all(&data).map_err(|e| format!("建数据目录失败: {e}"))?;
    // 安全第一：如果系统代理还指向上次遗留的本机端口，先撤下来再准备，
    // 避免准备耗时或准备失败时把用户网络留在死端口上。
    if win::system_proxy_is_ours() {
        win::restore_system_proxy(&data);
    }

    let res = resource_dir(app).ok_or_else(|| "安装包缺少 net-accel 资源目录".to_string())?;
    let mihomo_exe = res.join("mihomo.exe");
    if !mihomo_exe.is_file() {
        return Err("安装包缺少内置 mihomo 内核（mihomo.exe）".into());
    }
    let accel_js = res.join("accel.cjs");
    let accel_native = res.join("ihui-net-accel.exe");
    if !accel_native.is_file() && !accel_js.is_file() {
        return Err("安装包缺少本地加速器（ihui-net-accel.exe / accel.cjs）".into());
    }

    // 0) 清掉上次残留（pid 来自自己的记录），并等内核/Node 退出、端口真正释放后再做占用检查
    kill_recorded(&data);
    let _ = wait_ports_free(&[MIXED_PORT, FALLBACK_PORT, API_PORT, ACCEL_PORT], 8);

    // 1) 端口占用检查（提示用户关掉占用程序，别悄悄换端口）
    for (p, label) in [
        (MIXED_PORT, "混合代理端口"),
        (FALLBACK_PORT, "普通视频回退端口"),
        (API_PORT, "内核控制端口"),
        (ACCEL_PORT, "本地加速器端口"),
    ] {
        if !port_free(p) {
            return Err(format!("{label} {p} 已被其它程序占用，请先关掉它再试"));
        }
    }

    // 2) 准备：证书 / 免费 WARP 身份 / 配置
    // TUN 全机接管要管理员权限（创建 wintun 虚拟网卡）；没有就只开系统代理模式，浏览器照样走加速。
    let tun_ok = win::is_elevated();
    set_phase("preparing", "正在准备本机证书与免费 WARP 身份（首次约半分钟）…");
    ensure_data_assets(&res, &data);
    let result = run_setup(app, &data, &res, tun_ok)?;
    if EXITING.load(Ordering::SeqCst) {
        return Err("应用正在退出，已取消开启".into());
    }
    let thumb = result
        .get("thumbprint")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    // 3) 把本机 CA 装进当前用户根证书库（已信任直接跳过；首次需用户在 Windows 确认框点「是」）
    let trusted = win::root_ca_trusted(&thumb);
    if !trusted {
        set_phase(
            "starting",
            "首次开启：请在 Windows 弹出的「安全警告」里点「是」信任本机证书（只需一次）…",
        );
    } else {
        set_phase("starting", "正在启动本地 8K 加速内核…");
    }
    let ca = data.join("ca.crt");
    if ca.is_file() {
        win::install_root_ca(&ca, &thumb)?;
    }

    // 4) 启动 mihomo 内核
    let log = data.join("mihomo.log");
    let mut m = hidden_command(&mihomo_exe.to_string_lossy());
    m.arg("-d").arg(&data).arg("-f").arg(data.join("mihomo.yaml"));
    let mihomo = spawn_logged(&mut m, &log)?;
    let mihomo_pid = mihomo.id();
    write_pids(&data, Some(mihomo_pid), None);
    if !wait_port(API_PORT, 25) {
        kill_pid(mihomo_pid);
        let _ = std::fs::remove_file(data.join("pids.json"));
        return Err(format!("加速内核启动超时（控制端口 {API_PORT} 没起来）"));
    }
    if !wait_port(MIXED_PORT, 10) {
        kill_pid(mihomo_pid);
        let _ = std::fs::remove_file(data.join("pids.json"));
        return Err(format!("加速内核启动超时（混合代理端口 {MIXED_PORT} 没起来）"));
    }

    // 5) 启动本地 8K 加速器：优先原生 Rust 版（无 Node 运行时底座、内存占用更低），缺原生二进制时回退 Node 脚本
    let use_native = accel_native.is_file();
    let mut a = if use_native {
        let native_s = accel_native.to_string_lossy().to_string();
        hidden_command(&native_s)
    } else {
        let node = find_node(Some(app)).ok_or_else(|| "没找到内置 Node 运行时".to_string())?;
        let mut c = hidden_command(&node);
        // --expose-gc 让加速器在空闲收完连接后主动回收 V8/Buffer 包装对象；限制堆上限与新生代，压低 Node 运行时底噪
        c.arg("--expose-gc")
            .arg("--max-old-space-size=64")
            .arg("--max-semi-space-size=2")
            .arg(&accel_js);
        c.env("UV_THREADPOOL_SIZE", "32");
        c
    };
    a.arg("--data")
        .arg(&data)
        .arg("--listen")
        .arg(ACCEL_PORT.to_string())
        .arg("--fallback-port")
        .arg(FALLBACK_PORT.to_string())
        .arg("--lanes-mult")
        .arg(ACCEL_LANE_MULTIPLIER.to_string())
        .arg("--ahead-blocks")
        .arg(ACCEL_AHEAD_BLOCKS.to_string());
    let accel = spawn_logged(&mut a, &data.join("accel.out.log"))?;
    let accel_pid = accel.id();
    write_pids(&data, Some(mihomo_pid), Some(accel_pid));
    if !wait_port(ACCEL_PORT, 15) {
        kill_pid(accel_pid);
        kill_pid(mihomo_pid);
        let _ = std::fs::remove_file(data.join("pids.json"));
        return Err(format!("本地 8K 加速器启动超时（端口 {ACCEL_PORT} 没起来）"));
    }

    // 6) 切换系统代理（先备份原值）
    if EXITING.load(Ordering::SeqCst) {
        kill_recorded(&data);
        return Err("应用正在退出，已取消开启".into());
    }
    win::enable_system_proxy(&data, MIXED_PORT)?;
    if !win::system_proxy_is_ours() {
        return Err("系统代理没能切到本机加速端口（可能被安全软件拦截）".into());
    }
    if EXITING.load(Ordering::SeqCst) {
        win::restore_system_proxy(&data);
        kill_recorded(&data);
        return Err("应用正在退出，已取消开启".into());
    }

    // 7) 记住「用户要的是开启态」
    write_enabled_marker(true);
    write_state(|s| {
        s.enabled = true;
        s.running = true;
    });
    let mode = if tun_ok {
        "全机加速（TUN + 系统代理）"
    } else {
        "系统代理模式"
    };
    set_phase(
        "running",
        format!("已启用：{mode}，本机证书 {thumb}，出口 127.0.0.1:{MIXED_PORT}"),
    );
    LIVE_SPEED_GEN.fetch_add(1, Ordering::SeqCst);
    LIVE_SPEED_LAST_SPAWN_MS.store(0, Ordering::SeqCst);
    clear_live_speed_history();
    write_state(reset_live_speed_fields);
    // 总开关一开，8K 节点优选自动在后台完成；界面不再单设「一键看 8K」按钮。
    if !EXITING.load(Ordering::SeqCst) {
        spawn_auto_optimize_8k();
    }
    let _ = (mihomo_pid, accel_pid);
    Ok(())
}

fn do_disable() {
    cancel_watch();
    let _guard = op_lock().lock().unwrap_or_else(|e| e.into_inner());
    // 跨进程操作闸：等另一个进程的开启/自愈流程收手（最多 8 秒）再清场，避免一边起一边杀。
    #[cfg(windows)]
    let _op_gate = win::op_gate_try(8000);
    let data = data_dir();
    kill_recorded(&data);
    #[cfg(windows)]
    win::restore_system_proxy(&data);
    write_enabled_marker(false);
    LIVE_SPEED_GEN.fetch_add(1, Ordering::SeqCst);
    LIVE_SPEED_LAST_SPAWN_MS.store(0, Ordering::SeqCst);
    clear_live_speed_history();
    set_phase("idle", "已关闭，系统代理已还原");
    write_state(|s| {
        s.enabled = false;
        reset_live_speed_fields(s);
    });
}

fn state_enabled() -> bool {
    let raw = std::fs::read_to_string(data_dir().join("state.json")).unwrap_or_default();
    serde_json::from_str::<serde_json::Value>(&raw)
        .ok()
        .and_then(|v| v.get("enabled").and_then(|b| b.as_bool()))
        .unwrap_or(false)
}

/// 把子进程是否活着同步进状态（错误/进行中状态不动）
fn refresh_running() {
    let alive = link_healthy();
    write_state(|s| {
        s.running = s.phase == "running" && alive;
    });
}

/// 后台看门狗：链路断了自动恢复；三次仍失败就断开系统代理，保证用户能正常上网。
/// 以落盘的开启标记（state.json）为准，不依赖内存里的 phase：只要用户要的是开启态，
/// 链路不健康或系统代理没指向我们就自愈；正在执行的开启流程由 ENABLE_IN_FLIGHT 让路。
#[cfg(windows)]
fn ensure_watchdog(app: &AppHandle) {
    if WATCHDOG_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let mut window_start = Instant::now();
        let mut recoveries = 0u32;
        let mut give_up_until: Option<Instant> = None;
        let mut healthy_since: Option<Instant> = None;
        let mut auto8k_retry_after: Option<Instant> = None;
        loop {
            std::thread::sleep(Duration::from_secs(4));
            let data = data_dir();
            let enabled = state_enabled();
            if enabled {
                if ENABLE_IN_FLIGHT.load(Ordering::SeqCst) {
                    // 开启/恢复流程正在执行（prepare/start），由执行线程负责收尾
                    healthy_since = None;
                    continue;
                }
                if let Some(until) = give_up_until {
                    if Instant::now() < until {
                        healthy_since = None;
                        continue;
                    }
                    give_up_until = None;
                    window_start = Instant::now();
                    recoveries = 0;
                }
                if link_healthy() {
                    if !win::system_proxy_is_ours() {
                        let _ = win::enable_system_proxy(&data, MIXED_PORT);
                    }
                    // 链路已被另一个进程拉起时，本进程状态可能还停在 preparing/error；
                    // 以真实链路为准同步成 running，避免界面一直显示「正在开启」。
                    let st = read_state();
                    if st.phase != "running" || !st.running {
                        write_enabled_marker(true);
                        set_phase(
                            "running",
                            format!("已启用：加速链路已就绪，出口 127.0.0.1:{MIXED_PORT}"),
                        );
                    }
                    // 没有播放时把 8K 加速器的空闲工作集还给系统，保证后台不占用户物理内存
                    trim_accel_if_idle(&data);
                    // 链路健康期间顺便检查「节点名单自动更新」：连续健康 45 秒、没在看 8K、
                    // 距上次成功更新超过 4 小时（或从未更新过/上次失败已过退避期）就后台跑一次。
                    let since = *healthy_since.get_or_insert_with(Instant::now);
                    if !NODES_REFRESH_RUNNING.load(Ordering::SeqCst)
                        && since.elapsed() >= Duration::from_secs(NODES_REFRESH_MIN_HEALTHY_SECS)
                        && !watch_snapshot().active
                        && nodes_refresh_due(&data)
                    {
                        spawn_nodes_refresh(&app, &data);
                    }
                    // 8K 自动优选连续失败后不要一直卡在失败态：链路健康时每 10 分钟自动再试一次。
                    let watch_now = watch_snapshot();
                    if watch_now.phase == "ready" {
                        auto8k_retry_after = None;
                    } else if watch_now.phase == "error"
                        && !watch_now.active
                        && !NODES_REFRESH_RUNNING.load(Ordering::SeqCst)
                        && auto8k_retry_after.map_or(true, |t| Instant::now() >= t)
                    {
                        auto8k_retry_after =
                            Some(Instant::now() + Duration::from_secs(AUTO8K_ERROR_RETRY_SECS));
                        spawn_auto_optimize_8k();
                    }
                    continue;
                }
                healthy_since = None;
                if window_start.elapsed() > Duration::from_secs(180) {
                    window_start = Instant::now();
                    recoveries = 0;
                }
                recoveries += 1;
                if recoveries > 2 {
                    kill_recorded(&data);
                    win::restore_system_proxy(&data);
                    // 2026-12-30:这里原来把 state.json 的 enabled 写成 false——等于把用户
                    // 「要开加速」的意愿抹掉,一次暂时失败(如开机瞬间网络还没好)之后重启也
                    // 不再自动恢复,加速永远悄悄关着,APKPure 等外网页面因此打不开被误当成
                    // 登录掉线。现在只断开系统代理保证能正常上网,开启意愿保留,冷却 5 分钟
                    // 后自动再试;用户手动点关闭(net_accel_disable)仍会清掉开启意愿。
                    set_phase(
                        "error",
                        "加速链路暂时不可用，已先断开系统代理恢复上网；约 5 分钟后自动重试",
                    );
                    give_up_until = Some(Instant::now() + Duration::from_secs(300));
                    window_start = Instant::now();
                    recoveries = 0;
                    continue;
                }
                set_phase("preparing", "加速链路异常，正在自动恢复…");
                ENABLE_IN_FLIGHT.store(true, Ordering::SeqCst);
                if let Err(e) = do_enable(&app) {
                    set_phase(
                        "error",
                        format!("加速链路异常且自动恢复失败，已断开系统代理恢复上网：{e}"),
                    );
                }
            } else if win::system_proxy_is_ours() && !link_healthy() {
                // 兜底清理：已经不在开启态却还指着我们的死端口，把系统代理撤下来
                win::restore_system_proxy(&data);
                healthy_since = None;
            }
        }
    });
}

// ---------- 对外入口 ----------

/// 应用启动时调用：读上次的开启标记，是就自动恢复整条链路（后台线程，不阻塞启动）。
pub fn init(app: &AppHandle) {
    #[cfg(windows)]
    {
        // 启动先自救：上次异常退出留下指向我们端口的系统代理、但服务没在跑，先还原上网。
        let data = data_dir();
        if win::system_proxy_is_ours() && !link_healthy() {
            win::restore_system_proxy(&data);
        }
    }
    let enabled = state_enabled();
    write_state(|s| {
        s.supported = cfg!(windows);
        s.enabled = enabled;
        if enabled {
            s.phase = "preparing".into();
            s.message = "正在自动恢复上次开启的网络加速…".into();
        }
    });
    #[cfg(windows)]
    {
        ensure_watchdog(app);
        if enabled {
            ENABLE_IN_FLIGHT.store(true, Ordering::SeqCst);
            let app = app.clone();
            std::thread::spawn(move || {
                if let Err(e) = do_enable(&app) {
                    set_phase("error", format!("自动恢复失败：{e}"));
                }
            });
        }
    }
}

/// 应用退出时调用：停子进程 + 还原系统代理（保留开启标记，下次启动自动恢复）。
pub fn on_app_exit() {
    EXITING.store(true, Ordering::SeqCst);
    cancel_watch();
    let data = data_dir();
    kill_recorded(&data);
    #[cfg(windows)]
    win::restore_system_proxy(&data);
}

#[tauri::command]
pub fn net_accel_status() -> NetAccelStatus {
    refresh_running();
    let mut s = read_state();
    #[cfg(windows)]
    {
        s.system_proxy = win::system_proxy_is_ours();
    }
    s.enabled = state_enabled();
    s.watch = watch_snapshot();
    let (nodes_updated_at_ms, nodes_count) = read_nodes_meta(&data_dir());
    s.nodes_updated_at_ms = nodes_updated_at_ms;
    s.nodes_count = nodes_count;
    if s.running && !s.watch.active && !s.watch.playing {
        maybe_spawn_live_speed_probe();
    }
    s
}

#[tauri::command]
pub fn net_accel_enable(app: AppHandle) -> Result<NetAccelStatus, String> {
    if !cfg!(windows) {
        return Err("当前系统暂不支持：网络加速 8K 目前只在 Windows 桌面端提供".into());
    }
    let cur = read_state();
    if cur.running || cur.phase == "preparing" || cur.phase == "starting" {
        return Ok(net_accel_status());
    }
    set_phase("preparing", "正在开启网络加速…");
    ENABLE_IN_FLIGHT.store(true, Ordering::SeqCst);
    write_enabled_marker(true);
    write_state(|s| s.enabled = true);
    let handle = app.clone();
    std::thread::spawn(move || {
        if let Err(e) = do_enable(&handle) {
            set_phase("error", format!("开启失败：{e}"));
        }
    });
    Ok(net_accel_status())
}

#[tauri::command]
pub fn net_accel_disable() -> Result<NetAccelStatus, String> {
    set_phase("stopping", "正在关闭网络加速…");
    do_disable();
    Ok(net_accel_status())
}

#[tauri::command]
pub fn net_accel_watch_8k(app: AppHandle) -> Result<NetAccelStatus, String> {
    if !cfg!(windows) {
        return Err("当前系统暂不支持：一键看 8K 仅 Windows 桌面端提供".into());
    }
    let gen = WATCH_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    watch_set(|w| {
        *w = NetAccel8kStatus {
            active: true,
            phase: "enabling".into(),
            message: "正在准备一键 8K 观看…".into(),
            url: YT_WATCH_URL.to_string(),
            ..NetAccel8kStatus::default()
        };
        w.updated_at_ms = now_ms();
    });
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(e) = watch_task(handle, gen).await {
            if watch_alive(gen) {
                watch_set(|w| {
                    w.active = false;
                    w.phase = "error".into();
                    w.message = e;
                    w.playing = false;
                });
                if let Ok(api) = api_http() {
                    restore_auto_selectors(&api).await;
                }
            }
        }
    });
    Ok(net_accel_status())
}

// ---------- 一键看 8K：探测干净节点 / 自动换节点 / 画质守护 ----------

#[derive(Debug, Clone)]
struct CleanNode {
    node: String,
    port: u16,
    latency_ms: u64,
    mbps: f64,
    video_url: String,
    audio_url: String,
}

fn now_ms_local() -> u64 {
    now_ms()
}

fn short_node(name: &str) -> &str {
    name.split('-').next().unwrap_or(name)
}

fn watch_log(line: &str) {
    use std::io::Write;
    let data = data_dir();
    let _ = std::fs::create_dir_all(&data);
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(data.join("watch-8k.log"))
    {
        let _ = writeln!(f, "{} {line}", now_ms_local());
    }
}

fn api_http() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|e| format!("初始化本机内核控制客户端失败: {e}"))
}

fn read_slot_ports(data: &Path) -> Result<Vec<u16>, String> {
    let raw = std::fs::read_to_string(data.join("ports.txt"))
        .map_err(|e| format!("读取节点通道清单失败: {e}"))?;
    let ports: Vec<u16> = raw
        .split_whitespace()
        .filter_map(|s| s.parse::<u16>().ok())
        .collect();
    if ports.is_empty() {
        return Err("节点通道清单为空，请关闭后重新开启网络加速".into());
    }
    Ok(ports)
}

async fn api_get_proxies(client: &reqwest::Client) -> Result<serde_json::Value, String> {
    let url = format!("http://127.0.0.1:{API_PORT}/proxies");
    let res = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("读取内核节点列表失败: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("读取内核节点列表失败 HTTP {}", res.status()));
    }
    let text = res.text().await.map_err(|e| format!("读取内核节点列表失败: {e}"))?;
    serde_json::from_str(&text).map_err(|e| format!("解析内核节点列表失败: {e}"))
}

/// 读取 8K 优选结果里的签名直链：优先未过期的那条，作为 8K 加速池真实吞吐的测试片源。
fn read_clean_video_url(data: &Path) -> Option<String> {
    let raw = std::fs::read_to_string(data.join("clean-nodes.json")).ok()?;
    let list: Vec<serde_json::Value> = serde_json::from_str(&raw).ok()?;
    let now = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    let mut fallback = None;
    for item in list {
        let Some(url) = item.get("videoUrl").and_then(|x| x.as_str()) else {
            continue;
        };
        if !url.starts_with("https://") {
            continue;
        }
        if fallback.is_none() {
            fallback = Some(url.to_string());
        }
        if let Ok(parsed) = reqwest::Url::parse(url) {
            let mut expire = 0u64;
            for (k, v) in parsed.query_pairs() {
                if k == "expire" {
                    expire = v.parse().unwrap_or(0);
                }
            }
            if expire == 0 || expire > now + 30 {
                return Some(url.to_string());
            }
        }
    }
    fallback
}

/// 真实 8K 加速池端口：优先用自动优选写出的 clean-ports.txt，缺省回落全部节点通道。
fn read_live_pool_ports(data: &Path) -> Result<Vec<u16>, String> {
    let base = read_slot_ports(data)?;
    let clean_raw = std::fs::read_to_string(data.join("clean-ports.txt")).unwrap_or_default();
    let allowed: HashSet<u16> = base.iter().copied().collect();
    let clean: Vec<u16> = clean_raw
        .split_whitespace()
        .filter_map(|s| s.parse::<u16>().ok())
        .filter(|p| allowed.contains(p))
        .collect();
    if clean.is_empty() {
        Ok(base)
    } else {
        Ok(clean)
    }
}

async fn live_speed_range_bytes(
    client: &reqwest::Client,
    url: &str,
    start: u64,
    end: u64,
) -> u64 {
    let range = format!("bytes={start}-{end}");
    let Ok(mut res) = client
        .get(url)
        .header("Range", range)
        .header("Accept-Encoding", "identity")
        .send()
        .await
    else {
        return 0;
    };
    if !res.status().is_success() {
        return 0;
    }
    // 边收边计数，不把 1MiB 整块读进内存：120 路并发测速时避免额外占约 120MiB 峰值内存
    let mut total = 0u64;
    loop {
        match res.chunk().await {
            Ok(Some(chunk)) => total += chunk.len() as u64,
            Ok(None) => return total,
            Err(_) => return 0,
        }
    }
}

/// 真实 8K 加速池吞吐采样：与加速器同款「每节点 4 路、每路 1MiB 分块连续预取」，
/// 用固定 10 秒窗口统计窗口内完成的字节数（避免最慢一路拖住整轮测速，贴近真实连续播放吞吐）。
/// 返回（加速池路数, 聚合 Mbps）；样本会进入滚动窗口，前端展示最近 5 次真实区间。
async fn live_speed_probe_once() -> Result<(u32, f64), String> {
    let data = data_dir();
    let url = read_clean_video_url(&data).ok_or_else(|| "8K 节点直链尚未就绪".to_string())?;
    let ports = read_live_pool_ports(&data)?;
    let port_count = ports.len();
    let lanes = (port_count * ACCEL_LANE_MULTIPLIER as usize)
        .min(ACCEL_AHEAD_BLOCKS)
        .max(1);
    let clients: Vec<Option<reqwest::Client>> = ports
        .iter()
        .map(|p| slot_proxy_client(*p, 10).ok())
        .collect();
    let started = Instant::now();
    let deadline = started + Duration::from_secs(LIVE_SPEED_SAMPLE_SECS);
    let next_block = Arc::new(AtomicU64::new(0));
    let mut tasks = FuturesUnordered::new();
    for lane in 0..lanes {
        let clients_ref = &clients;
        let url_l = url.clone();
        let next_ref = next_block.clone();
        tasks.push(async move {
            let mut bytes = 0u64;
            let mut step = 0usize;
            while Instant::now() < deadline {
                let block_idx = next_ref.fetch_add(1, Ordering::Relaxed);
                let slot = block_idx % LIVE_SPEED_BLOCK_SLOTS;
                let start = slot * LIVE_SPEED_LANE_BYTES;
                let end = start + LIVE_SPEED_LANE_BYTES - 1;
                let port_idx = (lane + step * 7) % port_count;
                step += 1;
                let Some(client) = clients_ref[port_idx].clone() else {
                    continue;
                };
                let n = live_speed_range_bytes(&client, &url_l, start, end).await;
                if n > 0 && Instant::now() <= deadline {
                    bytes += n;
                }
            }
            bytes
        });
    }
    let mut total_bytes = 0u64;
    while let Some(n) = tasks.next().await {
        total_bytes += n;
    }
    if total_bytes < 1024 * 1024 {
        return Err("8K 加速池实测未拿到有效数据".into());
    }
    let mbps = total_bytes as f64 * 8.0 / 1_000_000.0 / LIVE_SPEED_SAMPLE_SECS as f64;
    Ok((lanes as u32, mbps))
}

/// 界面轮询状态时触发（约每 60 秒一次）；后台无界面/8K 优选探测/正在播放 8K 期间不抢带宽。
fn maybe_spawn_live_speed_probe() {
    if LIVE_SPEED_RUNNING.load(Ordering::SeqCst) {
        return;
    }
    let now = now_ms();
    let last = LIVE_SPEED_LAST_SPAWN_MS.load(Ordering::SeqCst);
    if now.saturating_sub(last) < LIVE_SPEED_INTERVAL_MS {
        return;
    }
    if LIVE_SPEED_LAST_SPAWN_MS
        .compare_exchange(last, now, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }
    if LIVE_SPEED_RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    let gen = LIVE_SPEED_GEN.load(Ordering::SeqCst);
    tauri::async_runtime::spawn(async move {
        if let Ok((lanes, mbps)) = live_speed_probe_once().await {
            if LIVE_SPEED_GEN.load(Ordering::SeqCst) == gen {
                let updated = now_ms();
                let latest = round_speed(mbps);
                let (min, max, samples, stable) = {
                    let mut history =
                        live_speed_history().lock().unwrap_or_else(|e| e.into_inner());
                    history.push_back(mbps);
                    while history.len() > LIVE_SPEED_WINDOW {
                        history.pop_front();
                    }
                    let (lo, hi) = live_speed_range_of(&history);
                    let count = history.len() as u32;
                    (
                        lo,
                        hi,
                        count,
                        count >= LIVE_SPEED_STABLE_MIN_SAMPLES && lo >= LIVE_SPEED_STABLE_MIN_MBPS,
                    )
                };
                write_state(|s| {
                    if s.running {
                        s.live_speed_mbps = latest;
                        s.live_speed_min_mbps = min;
                        s.live_speed_max_mbps = max;
                        s.live_speed_samples = samples;
                        s.live_speed_stable = stable;
                        s.live_speed_node = format!("{lanes}路8K加速池");
                        s.live_speed_updated_at_ms = updated;
                    }
                });
            }
        }
        LIVE_SPEED_RUNNING.store(false, Ordering::SeqCst);
    });
}

async fn api_put_selector(
    client: &reqwest::Client,
    group: &str,
    choice: &str,
) -> Result<(), String> {
    let mut url = reqwest::Url::parse(&format!("http://127.0.0.1:{API_PORT}/proxies/"))
        .map_err(|e| format!("内核控制地址无效: {e}"))?;
    {
        let mut seg = url
            .path_segments_mut()
            .map_err(|_| "内核控制地址无法编码分组名".to_string())?;
        seg.pop_if_empty();
        seg.push(group);
    }
    let body = serde_json::json!({ "name": choice }).to_string();
    let mut last_err = String::new();
    for attempt in 0..3u32 {
        match client
            .put(url.clone())
            .header("Content-Type", "application/json")
            .body(body.clone())
            .send()
            .await
        {
            Ok(res) => {
                if res.status().is_success() {
                    return Ok(());
                }
                let code = res.status();
                let text = res.text().await.unwrap_or_default();
                last_err = format!(
                    "切换节点分组「{group}」失败 HTTP {code}: {}",
                    text.chars().take(120).collect::<String>()
                );
                // 404/400 说明分组不存在，重试无意义
                if code.as_u16() == 404 || code.as_u16() == 400 {
                    return Err(last_err);
                }
            }
            Err(e) => last_err = format!("切换节点分组失败: {e}"),
        }
        tokio::time::sleep(Duration::from_millis(250 * (attempt as u64 + 1))).await;
    }
    Err(last_err)
}

/// 切换 8K 节点分组失败不致命：影院页走「一节点一端口 + 独立签名直链」，
/// 不依赖 mihomo 的选择器分组；选择器只影响普通油管网页标签的出口。
async fn switch_selector_soft(client: &reqwest::Client, group: &str, choice: &str) {
    if let Err(e) = api_put_selector(client, group, choice).await {
        watch_log(&format!("selector switch soft-fail group={group} choice={choice}: {e}"));
    }
}

async fn restore_auto_selectors(client: &reqwest::Client) {
    let _ = api_put_selector(client, GROUP_YT, GROUP_UPSTREAM).await;
    let _ = api_put_selector(client, GROUP_8K, GROUP_AUTO).await;
}

fn extract_node_names(proxies: &serde_json::Value) -> Vec<String> {
    let map = proxies.get("proxies");
    for group in [GROUP_8K, GROUP_AUTO] {
        if let Some(arr) = map
            .and_then(|m| m.get(group))
            .and_then(|g| g.get("all"))
            .and_then(serde_json::Value::as_array)
        {
            let names: Vec<String> = arr
                .iter()
                .filter_map(serde_json::Value::as_str)
                .filter(|n| n.starts_with('N'))
                .map(str::to_string)
                .collect();
            if !names.is_empty() {
                return names;
            }
        }
    }
    Vec::new()
}

/// YouTube 网页播放器 2026 年起对 4320p 只发 SABR / 受限清单，且网页端直接请求会被风控；
/// 这里改用 yt-dlp 同款的 VISIONOS（Apple Vision Pro）InnerTube 客户端：先拿访客标识，
/// 再带 `X-Goog-Visitor-Id` 请求 player API，可直接拿到 4320p 直链（含音轨直链）。
const YT_VISIONOS_UA: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

fn visionos_player_body(video_id: &str, visitor_data: Option<&str>) -> serde_json::Value {
    let mut client = serde_json::json!({
        "clientName": "VISIONOS",
        "clientVersion": "1.02",
        "deviceMake": "Apple",
        "deviceModel": "RealityDevice17,1",
        "userAgent": YT_VISIONOS_UA,
        "osName": "visionOS",
        "osVersion": "26.5.23O471",
        "hl": "en",
        "timeZone": "UTC",
        "utcOffsetMinutes": 0
    });
    // 与 yt-dlp 一致：拿到访客标识后同时写进 client.context 与请求头/Cookie。
    // 实测缺失 context.client.visitorData 时更容易一直触发“确认您不是机器人”。
    if let Some(vd) = visitor_data.map(str::trim).filter(|s| !s.is_empty()) {
        if let Some(obj) = client.as_object_mut() {
            obj.insert("visitorData".to_string(), serde_json::Value::String(vd.to_string()));
        }
    }
    serde_json::json!({
        "context": { "client": client },
        "videoId": video_id,
        "contentCheckOk": true,
        "racyCheckOk": true,
        "playbackContext": { "contentPlaybackContext": { "html5Preference": "HTML5_PREF_WANTS" } }
    })
}

fn slot_proxy_client(port: u16, timeout_secs: u64) -> Result<reqwest::Client, String> {
    let proxy = reqwest::Proxy::all(format!("http://127.0.0.1:{port}"))
        .map_err(|e| format!("节点通道地址无效: {e}"))?;
    reqwest::Client::builder()
        .proxy(proxy)
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .map_err(|e| format!("初始化节点探测客户端失败: {e}"))
}

/// 一次完整的访客解析：先无访客标识请求拿 visitorData，再带完整标识重试一次。
async fn visionos_player_json_once(port: u16, video_id: &str) -> Option<serde_json::Value> {
    let client = slot_proxy_client(port, 10).ok()?;
    let url = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
    let body = visionos_player_body(video_id, None).to_string();
    let res = client
        .post(url)
        .header("Content-Type", "application/json")
        .header("User-Agent", YT_VISIONOS_UA)
        .header("Origin", "https://www.youtube.com")
        .header("X-YouTube-Client-Name", "101")
        .header("X-YouTube-Client-Version", "1.02")
        .header("Accept-Language", "en-US,en;q=0.9")
        .body(body)
        .send()
        .await
        .ok()?;
    if !res.status().is_success() {
        return None;
    }
    let first: serde_json::Value = serde_json::from_str(&res.text().await.ok()?).ok()?;
    if first.pointer("/playabilityStatus/status").and_then(|x| x.as_str()) == Some("OK") {
        return Some(first);
    }
    let vd = first
        .pointer("/responseContext/visitorData")
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    if vd.is_empty() {
        return Some(first);
    }
    let body2 = visionos_player_body(video_id, Some(&vd)).to_string();
    let res2 = client
        .post(url)
        .header("Content-Type", "application/json")
        .header("User-Agent", YT_VISIONOS_UA)
        .header("Origin", "https://www.youtube.com")
        .header("X-YouTube-Client-Name", "101")
        .header("X-YouTube-Client-Version", "1.02")
        .header("X-Goog-Visitor-Id", &vd)
        .header(
            "Cookie",
            format!(
                "VISITOR_INFO1_LIVE={vd}; VISITOR_PRIVACY_METADATA=CgJVUxIEGgAgKg%3D%3D"
            ),
        )
        .header("Accept-Language", "en-US,en;q=0.9")
        .body(body2)
        .send()
        .await
        .ok()?;
    if !res2.status().is_success() {
        return None;
    }
    serde_json::from_str(&res2.text().await.ok()?).ok()
}

/// 实测 YouTube 的“确认您不是机器人”风控会按请求随机触发：同一节点换全新访客标识
/// 连续多试几次，原本被拦的节点有机会自动放行，完全不需要用户手动操作。
const YT_PLAYER_ATTEMPTS: u32 = 3;

async fn visionos_player_json(port: u16, video_id: &str) -> Option<serde_json::Value> {
    let mut last_valid: Option<serde_json::Value> = None;
    for attempt in 0..YT_PLAYER_ATTEMPTS {
        if let Some(v) = visionos_player_json_once(port, video_id).await {
            if pick_streams(&v).is_some() {
                return Some(v);
            }
            last_valid = Some(v);
        }
        if attempt + 1 < YT_PLAYER_ATTEMPTS {
            sleep_ms(180 + u64::from(attempt) * 180).await;
        }
    }
    last_valid
}

#[derive(Debug, Clone)]
struct PlayerStreams {
    video_url: String,
    audio_url: String,
    width: u32,
    height: u32,
    quality: String,
    duration: f64,
    title: String,
}

fn pick_streams(v: &serde_json::Value) -> Option<PlayerStreams> {
    if v.pointer("/playabilityStatus/status").and_then(|x| x.as_str()) != Some("OK") {
        return None;
    }
    let arr = v
        .pointer("/streamingData/adaptiveFormats")
        .and_then(|x| x.as_array())?;
    let url_of = |f: &&serde_json::Value| {
        f.get("url")
            .and_then(|x| x.as_str())
            .filter(|s| s.starts_with("https://"))
            .map(str::to_string)
    };
    let mut vids: Vec<&serde_json::Value> = arr
        .iter()
        .filter(|f| {
            url_of(f).is_some()
                && f.get("height").and_then(|x| x.as_u64()).unwrap_or(0) >= 4320
                && f.get("mimeType")
                    .and_then(|x| x.as_str())
                    .map(|m| m.starts_with("video/"))
                    .unwrap_or(false)
        })
        .collect();
    if vids.is_empty() {
        return None;
    }
    // 同为 4320p 时优先 SDR（兼容性最好、码率更低），其次码率更低的，尽量让 8K 在线播放更耐抖
    vids.sort_by_key(|f| {
        let hdr = f
            .get("qualityLabel")
            .and_then(|x| x.as_str())
            .map(|s| s.contains("HDR"))
            .unwrap_or(false);
        let bitrate = f.get("bitrate").and_then(|x| x.as_u64()).unwrap_or(u64::MAX);
        (if hdr { 1u8 } else { 0u8 }, bitrate)
    });
    let vf = vids[0];
    let mut auds: Vec<&serde_json::Value> = arr
        .iter()
        .filter(|f| {
            url_of(f).is_some()
                && f.get("mimeType")
                    .and_then(|x| x.as_str())
                    .map(|m| m.starts_with("audio/mp4"))
                    .unwrap_or(false)
        })
        .collect();
    if auds.is_empty() {
        auds = arr
            .iter()
            .filter(|f| {
                url_of(f).is_some()
                    && f.get("mimeType")
                        .and_then(|x| x.as_str())
                        .map(|m| m.starts_with("audio/"))
                        .unwrap_or(false)
            })
            .collect();
    }
    if auds.is_empty() {
        return None;
    }
    auds.sort_by_key(|f| std::cmp::Reverse(f.get("bitrate").and_then(|x| x.as_u64()).unwrap_or(0)));
    let af = auds[0];
    let width = vf.get("width").and_then(|x| x.as_u64()).unwrap_or(7680) as u32;
    let height = vf.get("height").and_then(|x| x.as_u64()).unwrap_or(4320) as u32;
    let qlabel = vf.get("qualityLabel").and_then(|x| x.as_str()).unwrap_or("").trim();
    let quality = if qlabel.is_empty() {
        format!("{height}p")
    } else {
        qlabel.to_string()
    };
    let duration = v
        .pointer("/videoDetails/lengthSeconds")
        .and_then(|x| x.as_str())
        .and_then(|s| s.parse::<f64>().ok())
        .or_else(|| {
            vf.get("approxDurationMs")
                .and_then(|x| x.as_str())
                .and_then(|s| s.parse::<f64>().ok())
                .map(|ms| ms / 1000.0)
        })
        .unwrap_or(0.0);
    let title = v
        .pointer("/videoDetails/title")
        .and_then(|x| x.as_str())
        .unwrap_or("8K 在线影院")
        .to_string();
    Some(PlayerStreams {
        video_url: url_of(&vf)?,
        audio_url: url_of(&af)?,
        width,
        height,
        quality,
        duration,
        title,
    })
}

async fn extract_streams(port: u16, video_id: &str) -> Result<PlayerStreams, String> {
    let v = visionos_player_json(port, video_id)
        .await
        .ok_or_else(|| "读取 YouTube 8K 播放信息失败".to_string())?;
    let status = v
        .pointer("/playabilityStatus/status")
        .and_then(|x| x.as_str())
        .unwrap_or("");
    if status != "OK" {
        let reason = v
            .pointer("/playabilityStatus/reason")
            .and_then(|x| x.as_str())
            .unwrap_or("未知原因");
        return Err(format!("节点被 YouTube 风控：{reason}"));
    }
    pick_streams(&v).ok_or_else(|| "该节点未返回 4320p 直链".to_string())
}

async fn measure_video_bytes_mbps(
    port: u16,
    url: &str,
    bytes: u64,
    timeout_secs: u64,
) -> f64 {
    let Ok(client) = slot_proxy_client(port, timeout_secs) else {
        return 0.0;
    };
    let started = Instant::now();
    let range = format!("bytes=0-{}", bytes.saturating_sub(1));
    let Ok(res) = client
        .get(url)
        .header("Range", range)
        .header("Accept-Encoding", "identity")
        .send()
        .await
    else {
        return 0.0;
    };
    if !res.status().is_success() {
        return 0.0;
    }
    let Ok(data) = res.bytes().await else {
        return 0.0;
    };
    if data.is_empty() {
        return 0.0;
    }
    let secs = started.elapsed().as_secs_f64().max(0.05);
    data.len() as f64 * 8.0 / 1_000_000.0 / secs
}

/// 下载加速池的测速：用 2MiB 分块减少 TLS/302 首包开销对排名的干扰（实测同一节点
/// 首 1MiB 与随后 4MiB 的速度可差 3~5 倍，必须让快节点排到前面）。
async fn measure_stream_node_mbps(port: u16, url: &str) -> f64 {
    measure_video_bytes_mbps(port, url, 2 * 1024 * 1024, 12).await
}

async fn probe_node(port: u16, node: &str) -> Option<CleanNode> {
    let started = Instant::now();
    let v = visionos_player_json(port, YT_VIDEO_ID).await?;
    let streams = pick_streams(&v)?;
    if streams.height < 4320 || streams.width < 7680 {
        return None;
    }
    let latency_ms = started.elapsed().as_millis() as u64;
    // 这个节点只负责「解析出 4320p 直链」；真正的媒体分块已拆到独立加速池按全部节点实测筛选，
    // 所以这里不再下载测速，既避免重复占用带宽，也不会把「验证偶发慢但能过」的入口误删。
    Some(CleanNode {
        node: node.to_string(),
        port,
        latency_ms,
        mbps: 0.0,
        video_url: streams.video_url,
        audio_url: streams.audio_url,
    })
}

// ---------- 本机 8K 影院页（回环 HTTP，零外部依赖） ----------

fn js_json(s: &str) -> String {
    serde_json::to_string(s)
        .unwrap_or_else(|_| "\"\"".to_string())
        .replace('<', "\\u003c")
}

const CINEMA_HTML: &str = r####"<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>智汇AI · 8K 在线影院</title>
<style>
  :root { color-scheme: dark; }
  @font-face { font-family:'HarmonyOS Sans SC'; src:url('/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2'); font-weight:300; font-style:normal; font-display:swap; }
  @font-face { font-family:'HarmonyOS Sans SC'; src:url('/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2'); font-weight:400; font-style:normal; font-display:swap; }
  @font-face { font-family:'HarmonyOS Sans SC'; src:url('/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2'); font-weight:500; font-style:normal; font-display:swap; }
  @font-face { font-family:'HarmonyOS Sans SC'; src:url('/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2'); font-weight: 600 800; font-style:normal; font-display:swap; }
  html,body { margin:0; width:100%; height:100%; background:#000; overflow:hidden; font-family:'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif; color:#fff; }
  #stage { position:fixed; inset:0; display:flex; align-items:center; justify-content:center; background:#000; }
  #ihui8k-video { width:100%; height:100%; object-fit:contain; background:#000; outline:none; }
  .hud { position:fixed; left:14px; top:14px; display:flex; align-items:center; gap:8px; padding:7px 12px; border-radius:999px; background:#0a0a0c; border:1px solid rgba(255,255,255,.14); font-size:13px; line-height:1; letter-spacing:.2px; pointer-events:none; user-select:none; }
  .dot { width:8px; height:8px; border-radius:50%; background:#f59e0b; box-shadow:0 0 0 3px rgba(245,158,11,.18); }
  .dot.live { background:#22c55e; box-shadow:0 0 0 3px rgba(34,197,94,.18); }
  .sep { opacity:.35; }
  .muted { color:rgba(255,255,255,.68); }
  #veil { position:fixed; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; background:radial-gradient(ellipse at center, rgba(0,0,0,.25), rgba(0,0,0,.72)); z-index:5; cursor:pointer; transition:opacity .25s; }
  #veil.hidden { opacity:0; pointer-events:none; }
  .spinner { width:34px; height:34px; border-radius:50%; border:3px solid rgba(255,255,255,.2); border-top-color:#fff; animation:spin 1s linear infinite; }
  @keyframes spin { to { transform:rotate(360deg); } }
  #veilText { font-size:15px; color:rgba(255,255,255,.9); text-shadow:0 1px 4px rgba(0,0,0,.6); }
  #soundTip { position:fixed; left:50%; bottom:74px; transform:translateX(-50%); padding:8px 16px; border-radius:999px; background:#000; border:1px solid rgba(255,255,255,.16); font-size:13px; color:rgba(255,255,255,.92); z-index:4; cursor:pointer; user-select:none; white-space:nowrap; }
  #soundTip.hidden { display:none; }
</style></head>
<body>
<div id="stage"><video id="ihui8k-video" autoplay muted playsinline loop preload="auto"></video></div>
<audio id="ihui8k-audio" preload="auto" loop></audio>
<div class="hud"><span id="liveDot" class="dot"></span><span>智汇AI · 8K 影院</span><span class="sep">|</span><span id="hudQ">4320p60</span><span class="sep">|</span><span id="hudRes">加载中…</span><span class="sep">|</span><span class="muted" id="hudBuf">缓冲 0s</span></div>
<div id="veil"><div class="spinner" id="spinner"></div><div id="veilText">正在缓冲 8K 在线视频…</div></div>
<div id="soundTip">已静音自动播放 · 点击画面开启声音</div>
<script>
(function(){
  var VIDEO_URL = __VIDEO_URL_JSON__;
  var AUDIO_URL = __AUDIO_URL_JSON__;
  var NODE_NAME = __NODE_JSON__;
  var QUALITY = __QUALITY_JSON__;
  window.__IHUI8K_QUALITY__ = QUALITY;
  var v = document.getElementById('ihui8k-video');
  var a = document.getElementById('ihui8k-audio');
  var veil = document.getElementById('veil');
  var veilText = document.getElementById('veilText');
  var spinner = document.getElementById('spinner');
  var soundTip = document.getElementById('soundTip');
  var liveDot = document.getElementById('liveDot');
  var hudQ = document.getElementById('hudQ');
  var hudRes = document.getElementById('hudRes');
  var hudBuf = document.getElementById('hudBuf');
  var soundOn = false;
  function showSoundTip(text){
    soundTip.textContent = text;
    soundTip.classList.remove('hidden');
  }
  function setVeil(text, showSpin) {
    veil.classList.remove('hidden');
    veilText.textContent = text;
    spinner.style.display = showSpin ? '' : 'none';
  }
  function hideVeil(){ veil.classList.add('hidden'); }
  function syncAudio(force){
    if (!a || !a.src) return;
    if (force || Math.abs((a.currentTime||0) - (v.currentTime||0)) > 0.18) {
      try { a.currentTime = v.currentTime || 0; } catch (e) {}
    }
    a.volume = v.volume;
    a.muted = !soundOn || v.muted;
  }
  function playAudioIfNeeded(force){
    if (!a || !a.src || !soundOn) return;
    if (v.paused || v.readyState < 2) { try { a.pause(); } catch (e) {} return; }
    if (force) { try { a.currentTime = v.currentTime || 0; } catch (e) {} }
    a.volume = v.volume;
    a.muted = false;
    if (!v.paused && a.paused) { try { var p = a.play(); if (p && p.catch) p.catch(function(){}); } catch (e) {} }
  }
  function failSound(){
    soundOn = false;
    try { v.muted = true; a.muted = true; } catch (e) {}
    showSoundTip('点击画面开启 8K 声音');
  }
  function enableSound(){
    if (!a || !a.src) return;
    if (soundOn) { playAudioIfNeeded(true); soundTip.classList.add('hidden'); return; }
    soundOn = true;
    try { v.muted = false; v.volume = 1; } catch (e) {}
    syncAudio(true);
    try {
      var p = a.play();
      if (p && p.then) p.then(function(){ soundTip.classList.add('hidden'); }, failSound);
      else soundTip.classList.add('hidden');
    } catch (e) { failSound(); }
  }
  // 自动播放阶段必须保持静音：Chrome/WebView2 对「无用户手势取消静音」会直接拦下播放，
  // 复用旧标签页时尤其会卡在 0 秒。声音由用户点一下画面后 enableSound() 开启。
  try { v.muted = true; a.muted = true; } catch (e) {}
  v.src = VIDEO_URL;
  if (AUDIO_URL) a.src = AUDIO_URL;
  v.addEventListener('canplay', function(){
    if (v.paused && v.currentTime === 0 && !v.ended) {
      try { var p = v.play(); if (p && p.catch) p.catch(function(){}); } catch (e) {}
    }
  });
  v.addEventListener('playing', function(){ syncAudio(true); playAudioIfNeeded(false); });
  v.addEventListener('pause', function(){ try { a.pause(); } catch (e) {} });
  v.addEventListener('seeking', function(){ syncAudio(true); });
  v.addEventListener('seeked', function(){ syncAudio(true); playAudioIfNeeded(false); });
  v.addEventListener('timeupdate', function(){
    if (a.src && soundOn && !v.paused && !a.paused && Math.abs(a.currentTime - v.currentTime) > 0.25) syncAudio(true);
    if (a.src && soundOn && !v.paused && a.paused && a.readyState >= 2) playAudioIfNeeded(false);
  });
  v.addEventListener('volumechange', function(){ if (a && a.src) { a.volume = v.volume; a.muted = !soundOn || v.muted; if (!v.muted && soundOn && !v.paused) playAudioIfNeeded(false); } });
  v.addEventListener('waiting', function(){ try { a.pause(); } catch (e) {} setVeil('8K 缓冲中…', true); });
  v.addEventListener('stalled', function(){ try { a.pause(); } catch (e) {} setVeil('网络波动，正在重新缓冲…', true); });
  v.addEventListener('playing', function(){ hideVeil(); liveDot.classList.add('live'); });
  v.addEventListener('error', function(){ setVeil('8K 播放中断（错误码 ' + (v.error ? v.error.code : '?') + '），正在自动换节点…', false); liveDot.classList.remove('live'); });
  v.addEventListener('loadedmetadata', function(){
    hudRes.textContent = (v.videoWidth || 7680) + '×' + (v.videoHeight || 4320);
    hudQ.textContent = QUALITY + ' · ' + NODE_NAME;
  });
  v.addEventListener('click', function(){
    if (!soundOn) enableSound();
    if (v.paused) { try { var cp = v.play(); if (cp && cp.catch) cp.catch(function(){}); } catch (e) {} }
  });
  soundTip.addEventListener('click', function(e){ e.stopPropagation(); enableSound(); });
  veil.addEventListener('click', function(){ enableSound(); var p = v.play(); if (p && p.catch) p.catch(function(){}); });
  function tick(){
    try {
      var bf = v.buffered;
      var ahead = (bf && bf.length) ? Math.max(0, bf.end(bf.length - 1) - v.currentTime) : 0;
      hudBuf.textContent = '缓冲 ' + ahead.toFixed(1) + 's';
      if (!v.paused && v.videoWidth > 0) { liveDot.classList.add('live'); }
      // 声音开启后由同一个 250ms 轮询看住音画：视频缓冲/卡顿时暂停声音，
      // 任一方漂移超过 0.20s 立即把声音对齐到画面时间，避免只在 timeupdate 时才校正。
      if (soundOn && a && a.src) {
        if (v.paused || v.readyState < 3) { if (!a.paused) { try { a.pause(); } catch (e) {} } }
        else if (!a.paused && Math.abs((a.currentTime || 0) - (v.currentTime || 0)) > 0.20) { syncAudio(true); }
        else if (a.paused) { playAudioIfNeeded(false); }
      }
    } catch (e) {}
    window.setTimeout(tick, 250);
  }
  try {
    v.muted = true;
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function(){
      setVeil('点击画面开始播放 8K', false);
      var retry = function(){ if (v.paused && v.currentTime === 0) { try { var p2 = v.play(); if (p2 && p2.catch) p2.catch(function(){}); } catch (e) {} } };
      v.addEventListener('loadeddata', retry, { once: true });
      v.addEventListener('canplaythrough', retry, { once: true });
      window.setTimeout(retry, 1200);
    });
  } catch (e) {}
  tick();
})();
</script></body></html>
"####;

fn build_cinema_html(s: &PlayerStreams, node: &str) -> String {
    let node_short = short_node(node);
    CINEMA_HTML
        .replace("__VIDEO_URL_JSON__", &js_json(&s.video_url))
        .replace("__AUDIO_URL_JSON__", &js_json(&s.audio_url))
        .replace("__NODE_JSON__", &js_json(node_short))
        .replace("__QUALITY_JSON__", &js_json(&s.quality))
}

/// 极简回环静态页服务：只响应影院页与 favicon，随守护代次变化自动退出。
async fn start_cinema_server(page: Arc<Mutex<String>>, gen: u64) -> Result<u16, String> {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| format!("启动本机 8K 影院页失败: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("读取本机 8K 影院页端口失败: {e}"))?
        .port();
    tauri::async_runtime::spawn(async move {
        loop {
            if !watch_alive(gen) {
                break;
            }
            let accepted = tokio::time::timeout(Duration::from_millis(500), listener.accept()).await;
            let Ok(Ok((mut sock, _))) = accepted else { continue };
            let page_ref = page.clone();
            tauri::async_runtime::spawn(async move {
                let mut buf = [0u8; 4096];
                let n = tokio::time::timeout(Duration::from_secs(2), sock.read(&mut buf))
                    .await
                    .ok()
                    .and_then(|r| r.ok())
                    .unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]);
                let path = req
                    .lines()
                    .next()
                    .and_then(|l| l.split_whitespace().nth(1))
                    .unwrap_or("/");
                let font_body: Option<&'static [u8]> = match path {
                    "/fonts/HarmonyOS_SansSC_Light.woff2" => Some(&include_bytes!("../shell/fonts/HarmonyOS_SansSC_Light.woff2")[..]),
                    "/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2" => Some(&include_bytes!("../shell/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2")[..]),
                    "/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2" => Some(&include_bytes!("../shell/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2")[..]),
                    "/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2" => Some(&include_bytes!("../shell/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2")[..]),
                    _ => None,
                };
                let (status, ctype, body): (&str, &str, Vec<u8>) = if path.starts_with(CINEMA_PATH) || path == "/" {
                    let html = page_ref.lock().unwrap_or_else(|e| e.into_inner()).clone();
                    ("200 OK", "text/html; charset=utf-8", html.into_bytes())
                } else if let Some(bytes) = font_body {
                    ("200 OK", "font/woff2", bytes.to_vec())
                } else if path.starts_with("/favicon") {
                    ("204 No Content", "text/plain; charset=utf-8", Vec::new())
                } else {
                    ("404 Not Found", "text/plain; charset=utf-8", b"not found".to_vec())
                };
                let head = format!(
                    "HTTP/1.1 {status}\r\nContent-Type: {ctype}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
                    body.len()
                );
                let _ = sock.write_all(head.as_bytes()).await;
                if !body.is_empty() {
                    let _ = sock.write_all(body.as_slice()).await;
                }
                let _ = sock.shutdown().await;
            });
        }
    });
    Ok(port)
}

async fn open_watch_tab(app: &AppHandle, player_url: &str) -> Result<u64, String> {
    // 复用已有 8K 播放标签，避免每次点击都多开一个标签
    let st = crate::embedded_browser_dock::state_json(app);
    let tab_url = |t: &serde_json::Value| {
        t.get("url")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("")
            .to_string()
    };
    let existing = st
        .get("tabs")
        .and_then(serde_json::Value::as_array)
        .and_then(|tabs| {
            // 优先复用本机 8K 影院页标签，其次才是历史 YouTube 标签，避免把老标签当成播放器
            tabs.iter()
                .find_map(|t| {
                    if tab_url(t).contains(CINEMA_PATH) {
                        t.get("id").and_then(serde_json::Value::as_u64)
                    } else {
                        None
                    }
                })
                .or_else(|| {
                    tabs.iter().find_map(|t| {
                        if tab_url(t).contains("youtube.com/watch") {
                            t.get("id").and_then(serde_json::Value::as_u64)
                        } else {
                            None
                        }
                    })
                })
        });
    if let Some(id) = existing {
        let _ = crate::embedded_browser_dock::switch_tab(app, id);
        let _ = crate::embedded_browser_dock::navigate_active(app, player_url);
        crate::reveal_main_window(app, "net_accel_watch_8k", "一键看 8K 在线视频");
        crate::embedded_browser_dock::reveal_browser_tag(app);
        // 休眠标签在切换时会按原位置重新物化成新 id，这里以实际活动标签为准
        let active = crate::embedded_browser_dock::state_json(app)
            .get("active")
            .and_then(serde_json::Value::as_u64)
            .unwrap_or(id);
        return Ok(active);
    }
    let value = crate::embedded_browser_dock::open_link(app.clone(), player_url.to_string()).await?;
    value
        .get("active")
        .and_then(serde_json::Value::as_u64)
        .ok_or_else(|| "打开右侧浏览器 8K 播放页失败".to_string())
}

async fn sleep_ms(ms: u64) {
    tokio::time::sleep(Duration::from_millis(ms)).await;
}

/// 先写同目录临时文件再整体替换，避免加速器/内核读到半截文件；
/// 写失败时旧文件保持原样（后台重选失败不能把正在用的干净节点清单删没）。
fn write_text_atomic(path: &Path, text: &str) -> std::io::Result<()> {
    // 临时文件名带进程号，避免主进程与隐藏 broker 同时写入时互踩同一个 .tmp。
    let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
    std::fs::write(&tmp, text)?;
    match std::fs::rename(&tmp, path) {
        Ok(()) => Ok(()),
        Err(e) => {
            let _ = std::fs::remove_file(&tmp);
            Err(e)
        }
    }
}

async fn prepare_next_stream(
    api: &reqwest::Client,
    clean: &[CleanNode],
    tried: &mut HashSet<String>,
    current: &mut CleanNode,
    rotations: &mut u32,
    max_rotations: u32,
) -> Result<PlayerStreams, String> {
    loop {
        if *rotations >= max_rotations {
            return Err("多个干净节点都无法稳定播放 8K，请稍后重试".into());
        }
        let mut next = clean
            .iter()
            .find(|c| !tried.contains(&c.node) && c.node != current.node)
            .cloned();
        if next.is_none() && !tried.is_empty() {
            // 一轮干净节点都轮完了：清空已试集合再轮一轮（慢节点可能已恢复）
            tried.clear();
            next = clean.iter().find(|c| c.node != current.node).cloned();
        }
        let Some(next) = next else {
            return Err("所有干净节点都已尝试过，8K 播放仍未恢复，请稍后重试".into());
        };
        *rotations += 1;
        tried.insert(next.node.clone());
        *current = next;
        let node_name = current.node.clone();
        let node_short = short_node(&current.node).to_string();
        watch_set(|w| {
            w.node = node_name;
            w.phase = "rotating".into();
            w.message = format!("正在切换到下一个干净节点 {node_short} 并重新解析 8K 直链…");
            w.playing = false;
            w.width = 0;
            w.height = 0;
            w.dropped_frames = 0;
            w.buffered_secs = 0.0;
        });
        watch_log(&format!(
            "rotate -> {} ({:.1}Mbps {}ms)",
            current.node, current.mbps, current.latency_ms
        ));
        switch_selector_soft(api, GROUP_8K, &current.node).await;
        switch_selector_soft(api, GROUP_YT, GROUP_8K).await;
        match extract_streams(current.port, YT_VIDEO_ID).await {
            Ok(s) => return Ok(s),
            Err(e) => {
                watch_log(&format!("rotate extract failed on {}: {e}", current.node));
                continue;
            }
        }
    }
}

#[derive(Debug, Clone)]
struct StreamNode {
    node: String,
    port: u16,
    mbps: f64,
}

struct ProbeOutcome {
    clean: Vec<CleanNode>,
    stream_nodes: Vec<StreamNode>,
    total: usize,
}

/// 两步自动优选：
/// 1) 并发探测全部节点，自动重试拿到「能通过 YouTube 风控并直出 4320p」的干净入口（只用来解析直链）；
/// 2) 用其中一个入口拿到的 4320p 直链，实测全部节点的媒体分块下载速度，选出真正的下载加速池。
/// 实测同一签名直链跨节点下载可正常 206（包括被风控拦过的节点），因此不再浪费 28 个下载很快的节点。
/// 结果写入 clean-ports.txt（下载加速池）/ clean-nodes.json（免验证入口直链）。
/// 返回 None 表示探测期间任务被取消（关闭加速/应用退出/新任务接管）。
async fn probe_clean_nodes(gen: u64) -> Result<Option<ProbeOutcome>, String> {
    if !watch_alive(gen) {
        return Ok(None);
    }
    // 取节点清单与一节点一端口映射
    let data = data_dir();
    let api = api_http()?;
    let ports = read_slot_ports(&data)?;
    let mut proxies = api_get_proxies(&api).await?;
    let mut nodes = extract_node_names(&proxies);
    if nodes.is_empty() {
        // 老运行态可能还没热加载新分组：按当前磁盘配置强制重载一次
        let yaml = data.join("mihomo.yaml");
        if yaml.is_file() {
            if let Ok(url) = reqwest::Url::parse(&format!(
                "http://127.0.0.1:{API_PORT}/configs?force=true"
            )) {
                let body = serde_json::json!({ "path": yaml.to_string_lossy() }).to_string();
                let _ = api
                    .put(url)
                    .header("Content-Type", "application/json")
                    .body(body)
                    .send()
                    .await;
                sleep_ms(800).await;
                proxies = api_get_proxies(&api).await?;
                nodes = extract_node_names(&proxies);
            }
        }
    }
    if nodes.is_empty() {
        return Err("加速内核里没有 8K 节点分组，请先关闭再重新开启网络加速以升级配置".into());
    }
    let pairs: Vec<(u16, String)> = ports.into_iter().zip(nodes.into_iter()).collect();
    let total = pairs.len();
    if total == 0 {
        return Err("没有可探测的 8K 节点通道".into());
    }

    // 第一步：并发探测所有节点（每个节点内部自动重试访客验证），筛出能解析 4320p 的免验证入口
    watch_set_phase(
        gen,
        "probing",
        format!("正在并发检测 {total} 个免费节点（自动重试验证 + 4320p 直链）…"),
    );
    let mut futs = FuturesUnordered::new();
    for (port, node) in pairs.iter().cloned() {
        futs.push(async move { probe_node(port, &node).await });
    }
    let mut done = 0usize;
    let mut clean: Vec<CleanNode> = Vec::new();
    while let Some(res) = futs.next().await {
        if !watch_alive(gen) {
            return Ok(None);
        }
        done += 1;
        if let Some(c) = res {
            // 只要拿到一个免验证入口就能解析 4320p 直链，立即停止其余探测并开测下载池，
            // 不必等慢节点把重试用完，用户从开启加速到 8K 就绪的时间缩短一半以上。
            watch_log(&format!(
                "clean gateway found node={} port={} after {done}/{total}",
                c.node, c.port
            ));
            clean.push(c);
            break;
        }
        watch_set(|w| {
            w.active = true;
            w.phase = "probing".into();
            w.tried = done as u32;
            w.clean_nodes = 0;
            w.message = format!(
                "正在检测 {done}/{total} 个节点，自动重试寻找免验证的 8K 入口…"
            );
            w.updated_at_ms = now_ms();
        });
    }
    drop(futs);
    if !watch_alive(gen) {
        return Ok(None);
    }
    clean.sort_by(|a, b| {
        a.latency_ms
            .cmp(&b.latency_ms)
            .then_with(|| a.port.cmp(&b.port))
    });
    if clean.is_empty() {
        return Err("本轮没有节点通过 YouTube 验证，请稍后重试（系统会自动再试）".into());
    }

    // 第二步：用干净入口解析出的 4320p 直链实测全部节点的下载速度，选出下载加速池。
    // 实测同一签名直链经其它 WARP 节点下载仍返回 206（ip= 参数并不锁死出口），
    // 所以下载池可以包含被 YouTube 风控拦过、但媒体下载很快的节点。
    let test_url = clean[0].video_url.clone();
    let mut stream_nodes: Vec<StreamNode> = Vec::new();
    let mut stream_done = 0usize;
    for chunk in pairs.chunks(10) {
        if !watch_alive(gen) {
            return Ok(None);
        }
        let mut sfuts = FuturesUnordered::new();
        for (port, node) in chunk.iter().cloned() {
            let url = test_url.clone();
            sfuts.push(async move {
                let mbps = measure_stream_node_mbps(port, &url).await;
                (port, node, mbps)
            });
        }
        while let Some((port, node, mbps)) = sfuts.next().await {
            if !watch_alive(gen) {
                return Ok(None);
            }
            stream_done += 1;
            if mbps >= 0.35 {
                stream_nodes.push(StreamNode { node, port, mbps });
            }
            watch_set(|w| {
                w.active = true;
                w.phase = "probing".into();
                w.tried = stream_done as u32;
                w.clean_nodes = stream_nodes.len() as u32;
                w.message = format!(
                    "正在实测 8K 下载加速节点 {stream_done}/{total}，已选出 {} 个可用节点…",
                    stream_nodes.len()
                );
                w.updated_at_ms = now_ms();
            });
        }
    }
    if !watch_alive(gen) {
        return Ok(None);
    }
    stream_nodes.sort_by(|a, b| {
        b.mbps
            .partial_cmp(&a.mbps)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.port.cmp(&b.port))
    });
    if stream_nodes.is_empty() {
        // 极端情况下测速全被瞬时波动打挂：退回已验证的干净入口，至少保证 8K 可用
        watch_log("stream speed probe empty, fallback to clean gateways");
        stream_nodes = clean
            .iter()
            .map(|c| StreamNode {
                node: c.node.clone(),
                port: c.port,
                mbps: 0.0,
            })
            .collect();
    }
    // 下载加速池（clean-ports.txt）写全部实测可用的节点，按速度从高到低；本地加速器用它并行预取分块。
    let stream_ports = stream_nodes
        .iter()
        .map(|s| s.port.to_string())
        .collect::<Vec<_>>()
        .join("\n");
    // 免验证入口的直链仍按干净节点写 clean-nodes.json，让本地加速器识别本影院的 8K 轨道键。
    let node_urls: Vec<serde_json::Value> = clean
        .iter()
        .map(|c| {
            serde_json::json!({
                "port": c.port,
                "node": c.node,
                "mbps": c.mbps,
                "videoUrl": c.video_url,
                "audioUrl": c.audio_url,
            })
        })
        .collect();
    let raw_nodes = serde_json::to_string_pretty(&node_urls)
        .map_err(|e| format!("序列化 8K 干净节点清单失败：{e}"))?;
    // 两份文件都先写临时文件再替换；本次探测失败时保留上一份仍可用的清单。
    write_text_atomic(&data.join("clean-ports.txt"), &format!("{stream_ports}\n"))
        .map_err(|e| format!("写入 8K 下载加速池失败：{e}"))?;
    write_text_atomic(&data.join("clean-nodes.json"), &raw_nodes)
        .map_err(|e| format!("写入 8K 干净节点清单失败：{e}"))?;
    watch_log(&format!(
        "probe done total={total} clean_gateways={} stream_nodes={} best_stream={} {:.1}Mbps best_gateway={} {}ms",
        clean.len(),
        stream_nodes.len(),
        stream_nodes[0].node,
        stream_nodes[0].mbps,
        clean[0].node,
        clean[0].latency_ms
    ));
    Ok(Some(ProbeOutcome {
        clean,
        stream_nodes,
        total,
    }))
}

/// 后台自动优选 8K 干净节点：总开关一开就自动跑，不需要用户再点任何按钮。
/// 只做节点探测、优选和策略组切换；不打开播放器、不占用内置浏览器的标签页。
async fn auto_optimize_8k_task(gen: u64) -> Result<(), String> {
    let Some(ProbeOutcome {
        clean,
        stream_nodes,
        total,
    }) = probe_clean_nodes(gen).await?
    else {
        return Ok(());
    };
    if !watch_alive(gen) {
        return Ok(());
    }
    let api = api_http()?;
    let best = &clean[0];
    let stream_count = stream_nodes.len();
    let best_stream_mbps = stream_nodes.first().map(|s| s.mbps).unwrap_or(0.0);
    switch_selector_soft(&api, GROUP_8K, &best.node).await;
    switch_selector_soft(&api, GROUP_YT, GROUP_8K).await;
    if !watch_alive(gen) {
        return Ok(());
    }
    // 记住本次最优入口节点，下次开启/重启时先秒切到它，再后台复测最新节点，减少开头的等待空窗。
    let cache = serde_json::json!({
        "node": &best.node,
        "mbps": best_stream_mbps,
        "updatedAtMs": now_ms(),
    });
    if let Ok(raw) = serde_json::to_string_pretty(&cache) {
        if let Err(e) = write_text_atomic(&data_dir().join("auto8k-best.json"), &raw) {
            watch_log(&format!("auto optimize cache write failed: {e}"));
        }
    }
    let node = best.node.clone();
    let node_short = short_node(&node).to_string();
    let gateway_count = clean.len();
    let mbps = best_stream_mbps;
    watch_set(|w| {
        w.active = false;
        w.phase = "ready".into();
        w.message = format!(
            "已自动优选 8K 入口 {node_short}（免验证入口 {gateway_count} 个，可用下载节点 {stream_count} 个，最高约 {mbps:.1} Mbps）"
        );
        w.node = node;
        w.tried = total as u32;
        w.clean_nodes = stream_count as u32;
        w.playing = false;
        w.width = 0;
        w.height = 0;
        w.quality.clear();
    });
    watch_log(&format!(
        "auto optimize ready total={total} gateways={gateway_count} stream_nodes={stream_count} best={} best_stream={:.1}Mbps",
        clean[0].node, mbps
    ));
    Ok(())
}

/// 开启/重启时先应用上一次的最优节点（只影响选择器，不跳过后续复测）；
/// 缓存节点已失效时静默忽略，由后台探测选最新最优节点覆盖。
async fn apply_cached_auto8k_best(gen: u64) -> bool {
    if !watch_alive(gen) {
        return false;
    }
    let path = data_dir().join("auto8k-best.json");
    let Ok(text) = std::fs::read_to_string(&path) else {
        return false;
    };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) else {
        return false;
    };
    let Some(node) = v
        .get("node")
        .and_then(|x| x.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
    else {
        return false;
    };
    let Ok(api) = api_http() else {
        return false;
    };
    if api_put_selector(&api, GROUP_8K, node).await.is_err() {
        return false;
    }
    let _ = api_put_selector(&api, GROUP_YT, GROUP_8K).await;
    if watch_alive(gen) {
        watch_set(|w| {
            w.message = format!(
                "已先应用上次最优节点，正在复测最新 8K 节点（{}）…",
                short_node(node)
            );
        });
        watch_log(&format!("auto optimize applied cached best node={node}"));
    }
    true
}

/// 8K 自动优选失败后的自动重试间隔（秒）：先快试一次，再退避一次，避免短暂抖动直接判失败。
const AUTO8K_RETRY_DELAY_SECS: [u64; 2] = [15, 45];
/// 多次重试仍失败后，看门狗每隔这么久（秒）在链路健康时再自动试一次，避免一整天都停在失败态。
const AUTO8K_ERROR_RETRY_SECS: u64 = 600;

/// 判断自动优选失败是否值得自动重试：配置缺失类问题重试也不会好，直接提示用户重新开启。
fn is_auto8k_retryable(err: &str) -> bool {
    !(err.contains("没有 8K 节点分组")
        || err.contains("节点通道清单为空")
        || err.contains("读取节点通道清单失败")
        || err.contains("内核控制地址无效"))
}

/// 开启网络加速成功后自动拉起 8K 节点优选（后台线程，不阻塞启用流程）。
/// 偶发失败会自动重试两次（15 秒、45 秒），仍失败才给出提示；期间不打断主链路。
fn spawn_auto_optimize_8k() {
    // 已有探测/播放守护在跑就不打断（例如旧版界面手动拉起的 8K 影院或本轮优选尚未结束）。
    if watch_snapshot().active {
        return;
    }
    let gen = WATCH_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    watch_set(|w| {
        *w = NetAccel8kStatus {
            active: true,
            phase: "enabling".into(),
            message: "正在后台自动启用 8K 节点优选…".into(),
            ..NetAccel8kStatus::default()
        };
    });
    tauri::async_runtime::spawn(async move {
        let _ = apply_cached_auto8k_best(gen).await;
        for attempt in 0..=AUTO8K_RETRY_DELAY_SECS.len() {
            if !watch_alive(gen) {
                return;
            }
            match auto_optimize_8k_task(gen).await {
                Ok(()) => return,
                Err(e) => {
                    if !watch_alive(gen) {
                        return;
                    }
                    if attempt < AUTO8K_RETRY_DELAY_SECS.len() && is_auto8k_retryable(&e) {
                        let delay_secs = AUTO8K_RETRY_DELAY_SECS[attempt];
                        watch_set(|w| {
                            w.active = true;
                            w.phase = "probing".into();
                            w.message = format!(
                                "8K 自动优选暂未成功（{e}），{delay_secs} 秒后自动重试…"
                            );
                            w.tried = 0;
                            w.clean_nodes = 0;
                            w.playing = false;
                        });
                        watch_log(&format!(
                            "auto optimize retry in {delay_secs}s attempt={} err={e}",
                            attempt + 1
                        ));
                        sleep_ms(delay_secs.saturating_mul(1000)).await;
                        continue;
                    }
                    // 8K 优选失败不影响基础网络加速：只记录提示，主链路继续可用。
                    watch_set(|w| {
                        w.active = false;
                        w.phase = "error".into();
                        w.message = format!("8K 自动优选暂时未完成：{e}");
                        w.playing = false;
                    });
                    return;
                }
            }
        }
    });
}

async fn watch_task(app: AppHandle, gen: u64) -> Result<(), String> {
    if !watch_alive(gen) {
        return Ok(());
    }
    // 1) 确保加速链路在跑；未开启则自动开启并等它起来
    let st = net_accel_status();
    if !st.running {
        let need_start = !st.enabled || st.phase == "error" || st.phase == "idle";
        if need_start {
            let _ = net_accel_enable(app.clone());
        }
        let start = Instant::now();
        loop {
            if !watch_alive(gen) {
                return Ok(());
            }
            let s = net_accel_status();
            if s.running {
                break;
            }
            if s.phase == "error" {
                return Err(format!("开启网络加速失败：{}", s.message));
            }
            if start.elapsed() > Duration::from_secs(180) {
                return Err("等待网络加速开启超时（3 分钟）".into());
            }
            let msg = if s.message.is_empty() {
                "正在开启网络加速…".to_string()
            } else {
                format!("正在开启网络加速… {}", s.message)
            };
            watch_set_phase(gen, "enabling", msg);
            sleep_ms(800).await;
        }
    }
    if !watch_alive(gen) {
        return Ok(());
    }

    // 2-3) 两步自动优选：干净入口通过验证 + 全部节点实测选出下载加速池
    let Some(ProbeOutcome {
        clean,
        stream_nodes,
        total,
    }) = probe_clean_nodes(gen).await?
    else {
        return Ok(());
    };
    let stream_count = stream_nodes.len();
    let api = api_http()?;
    // 4) 从最快的干净节点开始，解析 4320p 视频直链 + 音轨直链（解析失败的节点自动顺延）
    let mut tried: HashSet<String> = HashSet::new();
    let mut rotations = 0u32;
    let max_rotations = ((clean.len() as u32).saturating_mul(2)).max(2);
    let mut current = clean[0].clone();
    tried.insert(current.node.clone());
    switch_selector_soft(&api, GROUP_8K, &current.node).await;
    switch_selector_soft(&api, GROUP_YT, GROUP_8K).await;

    let mut picked: Option<PlayerStreams> = None;
    let mut last_err = String::new();
    let mut pick_idx = 0usize;
    while pick_idx < clean.len().min(12) {
        if !watch_alive(gen) {
            return Ok(());
        }
        let cand = clean[pick_idx].clone();
        if pick_idx > 0 {
            current = cand.clone();
            tried.insert(cand.node.clone());
            let node_name = current.node.clone();
            let node_short = short_node(&current.node).to_string();
            watch_set(|w| {
                w.node = node_name;
                w.phase = "switching".into();
                w.message = format!("节点 {node_short} 解析失败，正在切换到下一个干净节点…");
                w.playing = false;
                w.width = 0;
                w.height = 0;
            });
            switch_selector_soft(&api, GROUP_8K, &current.node).await;
            switch_selector_soft(&api, GROUP_YT, GROUP_8K).await;
        }
        let node_short = short_node(&current.node).to_string();
        watch_set(|w| {
            w.node = current.node.clone();
            w.phase = "opening".into();
            w.message = format!("干净节点 {node_short} 已就绪，正在解析 4320p 直链与音轨…");
            w.playing = false;
        });
        match extract_streams(current.port, YT_VIDEO_ID).await {
            Ok(s) => {
                watch_log(&format!(
                    "streams picked node={} {}x{} quality={} duration={:.0}s",
                    current.node, s.width, s.height, s.quality, s.duration
                ));
                picked = Some(s);
                break;
            }
            Err(e) => {
                last_err = e;
                watch_log(&format!("extract failed on {}: {last_err}", current.node));
                pick_idx += 1;
            }
        }
    }
    let Some(first_streams) = picked else {
        return Err(format!("没有可用节点能解析 8K 直链（{last_err}）"));
    };

    // 5) 起本机回环影院页：播放器直接加载 4320p 直链，媒体分块全部经本地 8K 加速器
    let page: Arc<Mutex<String>> = Arc::new(Mutex::new(build_cinema_html(&first_streams, &current.node)));
    let server_port = start_cinema_server(page.clone(), gen).await?;
    let player_url = format!("http://127.0.0.1:{server_port}{CINEMA_PATH}");
    let tab_id = open_watch_tab(&app, &player_url).await?;
    let node_short = short_node(&current.node).to_string();
    watch_set(|w| {
        w.tab_id = Some(tab_id);
        w.url = format!("{player_url}?e=0");
        w.phase = "opening".into();
        w.message = format!("已打开本机 8K 影院页，正在建立 4320p 视频流（节点 {node_short}）…");
    });
    let label = crate::embedded_browser_dock::webview_label(tab_id);
    let mut streams = first_streams;
    let mut load_seq: u64 = 0;
    let mut load_started = Instant::now();
    let mut tuned_at: Option<Instant> = None;
    let mut last_time = 0.0f64;
    let mut last_frames = 0u64;
    let mut progress_at = Instant::now();
    let mut rate_at = Instant::now();
    let mut rate_media = 0.0f64;
    let mut slow_windows = 0u32;

    // 6) 守护循环：实时统计 / 出错或卡顿自动换节点并重新解析直链 / 暂停由用户控制
    loop {
        if !watch_alive(gen) {
            restore_auto_selectors(&api).await;
            return Ok(());
        }
        let Some(wv) = app.get_webview(&label) else {
            watch_set(|w| {
                w.active = false;
                w.phase = "idle".into();
                w.message = "8K 播放页已关闭，守护已停止".into();
                w.playing = false;
            });
            restore_auto_selectors(&api).await;
            return Ok(());
        };
        // 确保后台/失焦时也不挂起播放中的 WebView
        crate::embedded_browser::set_suspend(&wv, false);
        crate::embedded_browser::set_memory_low(&wv, false);
        let ev = crate::embedded_browser_agent::eval_json_on(
            &wv,
            CINEMA_STATUS_JS,
            Duration::from_millis(3000),
        )
        .await;
        let v = match ev {
            Ok(v) => v,
            Err(_) => {
                watch_set_phase(
                    gen,
                    "loading",
                    format!(
                        "正在加载本机 8K 影院页（节点 {}）…",
                        short_node(&current.node)
                    ),
                );
                watch_set(|w| {
                    w.playing = false;
                });
                sleep_ms(400).await;
                continue;
            }
        };
        let player = v.get("player").and_then(serde_json::Value::as_bool).unwrap_or(false);
        if !player {
            if load_started.elapsed() > Duration::from_secs(30) {
                watch_log(&format!("cinema page not ready after 30s on {}", current.node));
                watch_set(|w| {
                    w.phase = "rotating".into();
                    w.message = "8K 影院页加载超时，正在自动切换节点…".into();
                    w.playing = false;
                });
                let next_streams = prepare_next_stream(
                    &api,
                    &clean,
                    &mut tried,
                    &mut current,
                    &mut rotations,
                    max_rotations,
                )
                .await?;
                streams = next_streams;
                {
                    let mut guard = page.lock().unwrap_or_else(|e| e.into_inner());
                    *guard = build_cinema_html(&streams, &current.node);
                }
                load_seq += 1;
                load_started = Instant::now();
                tuned_at = None;
                last_time = 0.0;
                last_frames = 0;
                progress_at = Instant::now();
                if let Ok(u) = tauri::Url::parse(&format!("{player_url}?e={load_seq}")) {
                    let _ = wv.navigate(u);
                }
                continue;
            }
            watch_set_phase(
                gen,
                "loading",
                format!(
                    "正在加载本机 8K 影院页（节点 {}）…",
                    short_node(&current.node)
                ),
            );
            sleep_ms(400).await;
            continue;
        }

        let width = v.get("width").and_then(serde_json::Value::as_u64).unwrap_or(0) as u32;
        let height = v.get("height").and_then(serde_json::Value::as_u64).unwrap_or(0) as u32;
        let paused = v.get("paused").and_then(serde_json::Value::as_bool).unwrap_or(true);
        let ended = v.get("ended").and_then(serde_json::Value::as_bool).unwrap_or(false);
        let error_code = v.get("error").and_then(serde_json::Value::as_u64).unwrap_or(0) as u32;
        let dropped = v.get("dropped").and_then(serde_json::Value::as_u64).unwrap_or(0);
        let total_frames = v
            .get("totalFrames")
            .and_then(serde_json::Value::as_u64)
            .unwrap_or(0);
        let buffered = v
            .get("buffered")
            .and_then(serde_json::Value::as_f64)
            .unwrap_or(0.0);
        let current_time = v
            .get("currentTime")
            .and_then(serde_json::Value::as_f64)
            .unwrap_or(0.0);
        let quality_label = v
            .get("quality")
            .and_then(serde_json::Value::as_str)
            .unwrap_or("")
            .to_string();
        let is_8k = width >= 7680 && height >= 4320;
        let quality = if !quality_label.is_empty() {
            quality_label
        } else if is_8k {
            format!("{width}×{height}")
        } else {
            String::new()
        };
        let playing_now = !paused && !ended && height > 0;
        let node_name = current.node.clone();
        watch_set(|w| {
            w.node = node_name;
            w.width = width;
            w.height = height;
            w.quality = quality.clone();
            w.dropped_frames = dropped;
            w.total_frames = total_frames;
            w.buffered_secs = buffered;
            w.playing = playing_now && is_8k;
            w.clean_nodes = stream_count as u32;
            w.tried = total as u32;
        });

        if error_code != 0 {
            watch_log(&format!(
                "video error code={error_code} node={} size={width}x{height}",
                current.node
            ));
            watch_set(|w| {
                w.phase = "rotating".into();
                w.message = format!("8K 播放中断（错误码 {error_code}），正在自动切换节点…");
                w.playing = false;
            });
            let next_streams = prepare_next_stream(
                &api,
                &clean,
                &mut tried,
                &mut current,
                &mut rotations,
                max_rotations,
            )
            .await?;
            streams = next_streams;
            {
                let mut guard = page.lock().unwrap_or_else(|e| e.into_inner());
                *guard = build_cinema_html(&streams, &current.node);
            }
            load_seq += 1;
            load_started = Instant::now();
            tuned_at = None;
            last_time = 0.0;
            last_frames = 0;
            progress_at = Instant::now();
            if let Ok(u) = tauri::Url::parse(&format!("{player_url}?e={load_seq}")) {
                let _ = wv.navigate(u);
            }
            watch_set_phase(
                gen,
                "loading",
                format!(
                    "已切换到干净节点 {}，正在重新加载 8K 影院页…",
                    short_node(&current.node)
                ),
            );
            sleep_ms(600).await;
            continue;
        }

        if is_8k {
            let t0 = *tuned_at.get_or_insert_with(Instant::now);
            if paused || ended {
                watch_set(|w| {
                    w.phase = "playing".into();
                    w.playing = false;
                    w.message = format!(
                        "8K 已就绪（已暂停）· {} · {}×{} · 点击画面播放",
                        short_node(&current.node),
                        width,
                        height
                    );
                });
                progress_at = Instant::now();
                sleep_ms(800).await;
                continue;
            }
            if current_time > last_time + 0.05 || total_frames > last_frames {
                last_time = current_time;
                last_frames = total_frames;
                progress_at = Instant::now();
            }
            let secs = t0.elapsed().as_secs();
            watch_set(|w| {
                w.phase = "playing".into();
                w.playing = true;
                w.message = format!(
                    "正在 8K 实时播放 · {} · {}×{} · 丢帧 {}（已稳定 {} 秒）",
                    short_node(&current.node),
                    width,
                    height,
                    dropped,
                    secs
                );
            });
            // 实时性守护：能出画面但只有 0.5 倍速（缓冲反复追不上）也算不合格。
            // 连续两个 5 秒窗口实际播放速度低于 0.88 倍，就判定该直链源不够快并自动换节点。
            if current_time + 1.0 < rate_media {
                rate_media = current_time;
                rate_at = Instant::now();
                slow_windows = 0;
            } else if rate_at.elapsed() >= Duration::from_secs(5) {
                let dt = rate_at.elapsed().as_secs_f64();
                let dm = (current_time - rate_media).max(0.0);
                let ratio = if dt > 0.0 { dm / dt } else { 1.0 };
                rate_at = Instant::now();
                rate_media = current_time;
                if ratio < 0.88 {
                    slow_windows += 1;
                } else {
                    slow_windows = 0;
                }
                if slow_windows >= 2 {
                    watch_log(&format!(
                        "slow playback {ratio:.2}x at {current_time:.1}s buffered={buffered:.1}s node={}",
                        current.node
                    ));
                    watch_set(|w| {
                        w.phase = "rotating".into();
                        w.message = format!(
                            "8K 实时播放速度只有 {:.2} 倍（45Mbps 码率供不上），正在自动切换更快的节点…",
                            ratio
                        );
                        w.playing = false;
                    });
                    let next_streams = prepare_next_stream(
                        &api,
                        &clean,
                        &mut tried,
                        &mut current,
                        &mut rotations,
                        max_rotations,
                    )
                    .await?;
                    streams = next_streams;
                    {
                        let mut guard = page.lock().unwrap_or_else(|e| e.into_inner());
                        *guard = build_cinema_html(&streams, &current.node);
                    }
                    load_seq += 1;
                    load_started = Instant::now();
                    tuned_at = None;
                    last_time = 0.0;
                    last_frames = 0;
                    progress_at = Instant::now();
                    rate_media = 0.0;
                    rate_at = Instant::now();
                    slow_windows = 0;
                    if let Ok(u) = tauri::Url::parse(&format!("{player_url}?e={load_seq}")) {
                        let _ = wv.navigate(u);
                    }
                    watch_set_phase(
                        gen,
                        "loading",
                        format!(
                            "已切换到更快的干净节点 {}，正在重新加载 8K 影院页…",
                            short_node(&current.node)
                        ),
                    );
                    sleep_ms(600).await;
                    continue;
                }
            }
            if progress_at.elapsed() > Duration::from_secs(15) {
                watch_log(&format!(
                    "stall at {current_time:.1}s frames={total_frames} node={}",
                    current.node
                ));
                watch_set(|w| {
                    w.phase = "rotating".into();
                    w.message = "8K 画面卡住超过 15 秒，正在自动切换节点…".into();
                    w.playing = false;
                });
                let next_streams = prepare_next_stream(
                    &api,
                    &clean,
                    &mut tried,
                    &mut current,
                    &mut rotations,
                    max_rotations,
                )
                .await?;
                streams = next_streams;
                {
                    let mut guard = page.lock().unwrap_or_else(|e| e.into_inner());
                    *guard = build_cinema_html(&streams, &current.node);
                }
                load_seq += 1;
                load_started = Instant::now();
                tuned_at = None;
                last_time = 0.0;
                last_frames = 0;
                progress_at = Instant::now();
                if let Ok(u) = tauri::Url::parse(&format!("{player_url}?e={load_seq}")) {
                    let _ = wv.navigate(u);
                }
                watch_set_phase(
                    gen,
                    "loading",
                    format!(
                        "已切换到干净节点 {}，正在重新加载 8K 影院页…",
                        short_node(&current.node)
                    ),
                );
                sleep_ms(600).await;
                continue;
            }
            sleep_ms(800).await;
            continue;
        }

        if height == 0 {
            if load_started.elapsed() > Duration::from_secs(30) {
                watch_log(&format!("no first frame after 30s on {}", current.node));
                watch_set(|w| {
                    w.phase = "rotating".into();
                    w.message = "等待 8K 首帧超时，正在自动切换节点…".into();
                    w.playing = false;
                });
                let next_streams = prepare_next_stream(
                    &api,
                    &clean,
                    &mut tried,
                    &mut current,
                    &mut rotations,
                    max_rotations,
                )
                .await?;
                streams = next_streams;
                {
                    let mut guard = page.lock().unwrap_or_else(|e| e.into_inner());
                    *guard = build_cinema_html(&streams, &current.node);
                }
                load_seq += 1;
                load_started = Instant::now();
                tuned_at = None;
                last_time = 0.0;
                last_frames = 0;
                progress_at = Instant::now();
                if let Ok(u) = tauri::Url::parse(&format!("{player_url}?e={load_seq}")) {
                    let _ = wv.navigate(u);
                }
                continue;
            }
            watch_set_phase(
                gen,
                "loading",
                format!(
                    "正在等待 8K 解码出画面（节点 {}）…",
                    short_node(&current.node)
                ),
            );
            sleep_ms(600).await;
            continue;
        }

        // 已出画面但不是 4320p：理论上不会发生（直链只选 4320p），给出宽限后自动换节点
        if load_started.elapsed() > Duration::from_secs(10) {
            watch_log(&format!(
                "unexpected non-8k size {width}x{height} on {}",
                current.node
            ));
            watch_set(|w| {
                w.phase = "rotating".into();
                w.message = format!(
                    "当前画面只有 {}×{}，未达到 8K，正在自动切换节点…",
                    width, height
                );
                w.playing = false;
            });
            let next_streams = prepare_next_stream(
                &api,
                &clean,
                &mut tried,
                &mut current,
                &mut rotations,
                max_rotations,
            )
            .await?;
            streams = next_streams;
            {
                let mut guard = page.lock().unwrap_or_else(|e| e.into_inner());
                *guard = build_cinema_html(&streams, &current.node);
            }
            load_seq += 1;
            load_started = Instant::now();
            tuned_at = None;
            last_time = 0.0;
            last_frames = 0;
            progress_at = Instant::now();
            if let Ok(u) = tauri::Url::parse(&format!("{player_url}?e={load_seq}")) {
                let _ = wv.navigate(u);
            }
            sleep_ms(600).await;
            continue;
        }
        watch_set_phase(
            gen,
            "tuning",
            format!(
                "正在切到 8K（当前 {}×{}）…",
                width, height
            ),
        );
        sleep_ms(500).await;
    }
}

const CINEMA_STATUS_JS: &str = r##"(function(){
  try {
    var v = document.getElementById('ihui8k-video');
    if (!v) return { ok: true, player: false, href: location.href || '' };
    var q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null;
    var buffered = 0;
    try {
      var bf = v.buffered;
      if (bf && bf.length) buffered = Math.max(0, bf.end(bf.length - 1) - v.currentTime);
    } catch (e1) {}
    return {
      ok: true,
      player: true,
      href: location.href || '',
      quality: String(window.__IHUI8K_QUALITY__ || ''),
      width: v.videoWidth || 0,
      height: v.videoHeight || 0,
      paused: !!v.paused,
      ended: !!v.ended,
      currentTime: Number(v.currentTime || 0),
      duration: Number(v.duration || 0),
      readyState: Number(v.readyState || 0),
      muted: !!v.muted,
      dropped: q ? Number(q.droppedVideoFrames || 0) : 0,
      totalFrames: q ? Number(q.totalVideoFrames || 0) : 0,
      buffered: buffered,
      error: v.error ? Number(v.error.code || 1) : 0
    };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
})()"##;

#[allow(dead_code)]
fn _unused(_: &mut Command) {}

#[cfg(test)]
mod tests {
    use super::{
        live_speed_range_of, parse_nodes_meta, setup_result_line, LIVE_SPEED_STABLE_MIN_MBPS,
    };
    use std::collections::VecDeque;

    #[test]
    fn live_speed_range_uses_real_min_and_max_with_one_decimal() {
        let history = VecDeque::from(vec![31.26, 44.84, 38.0]);
        assert_eq!(live_speed_range_of(&history), (31.3, 44.8));
        let mut cold = VecDeque::new();
        cold.push_back(49.96);
        cold.push_back(51.2);
        let (lo, hi) = live_speed_range_of(&cold);
        assert!(lo < LIVE_SPEED_STABLE_MIN_MBPS && hi >= LIVE_SPEED_STABLE_MIN_MBPS);
        assert_eq!(live_speed_range_of(&VecDeque::new()), (0.0, 0.0));
    }

    #[test]
    fn setup_result_line_takes_last_result_json() {
        let text = "STEP 1\nRESULT {\"ok\":false,\"error\":\"old\"}\nSTEP 2\nRESULT {\"ok\":true,\"thumbprint\":\"ABC\"}\n";
        let v = setup_result_line(text).expect("应当解析到最后一行 RESULT");
        assert_eq!(v.get("ok").and_then(|x| x.as_bool()), Some(true));
        assert_eq!(v.get("thumbprint").and_then(|x| x.as_str()), Some("ABC"));
        assert!(setup_result_line("no result here").is_none());
    }

    #[test]
    fn parse_nodes_meta_reads_updated_at_and_count() {
        let text = r#"{"updatedAt":1767312000000,"nodesCount":40,"avgDelayMs":402,"nodes":[]}"#;
        assert_eq!(parse_nodes_meta(text), (1767312000000, 40));
        // 缺字段 / 坏 JSON / 0 节点一律按「没更新过」处理
        assert_eq!(parse_nodes_meta("{}"), (0, 0));
        assert_eq!(parse_nodes_meta("not json"), (0, 0));
        assert_eq!(parse_nodes_meta(r#"{"updatedAt":123,"nodesCount":0}"#), (0, 0));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
