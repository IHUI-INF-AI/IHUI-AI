// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


//! 微信式快捷键截屏(平台独占:Windows 桌面端,2026-12-31 立)。
//!
//! 按 Alt+A(默认,可在本机「桌面操控设置」改键)或 Ctrl+Shift+S:先冻结全部显示器的当前画面,
//! 再为每块屏拉起一个铺满屏幕的置顶覆盖层窗口;鼠标移过时自动高亮光标下的完整容器窗口,
//! 单击即截取该窗口;也可拖动自由框选,松开鼠标即把成品复制到剪贴板
//! (随后可在任意输入框 Ctrl+V 粘贴,包括主窗对话输入框);按住 Shift 松手则进入标注模式,
//! 用矩形 / 椭圆 / 箭头 / 画笔 / 马赛克 / 文字标注后可另存为 PNG 或回车完成;Esc 或右键取消。
//!
//! 复用面:`desktop_computer::capture_monitor_rgba`(同一路 WGC 采集 + 读回)、
//! `crate::clipboard_set("image")`(剪贴板写图唯一出口)、`desktop_xiaofang_settings`
//! (快捷键改键持久化)。覆盖层窗口能力只在本机 `capabilities/desktop-screenshot.json`,
//! 不向远程 origin 开放;远程网页只能经既有 `desktop_hud_action("screenshot-open")` 唤起。
//!
//! 会话与窗口生命周期(2027-01-01 按李总连续触发失败/响应慢反馈重做):
//! - 状态机 `STATE`(Idle/Opening/Active)+ 单调 token 保证同一时刻只有一条打开流程,
//!   重复触发直接忽略;异步回调回来先比对 token,过期结果丢弃——不会再出现两条流程并发
//!   建同名窗口(`a webview with label ... already exists`)导致整次截屏失败;
//! - 完成/取消不销毁窗口,而是隐藏留作「暖窗口」(WARM)长期复用;应用启动后还会在后台
//!   预先建好隐藏覆盖层,首次按快捷键也能直接复用已建好的 WebView2(省掉冷启重建窗口的数秒)。

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, LazyLock, Mutex};

use base64::Engine as _;
use serde_json::{json, Value};
use tauri::Manager;

use crate::desktop_xiaofang_settings;

/// 覆盖层窗口 label 前缀(后接显示器序号);能力文件按 `desktop-screenshot-*` 授权。
pub const OVERLAY_LABEL_PREFIX: &str = "desktop-screenshot-";
const PROFILE_DIR_PREFIX: &str = "desktop-screenshot-profile-";
/// 默认快捷键与微信 Windows 版一致(Alt+A);环境变量 `IHUI_SCREENSHOT_SHORTCUT` 可覆盖默认值。
pub const DEFAULT_SCREENSHOT_SHORTCUT: &str = "Alt+A";
/// 一次打开流程最长的「无进展」时限(毫秒):超过还没把覆盖层亮出来才判定卡死、允许复位重来。
const OPEN_STALL_MS: u64 = 15_000;

struct Shot {
    monitor_index: usize,
    label: String,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
    scale: f64,
    image_width: u32,
    image_height: u32,
    png_base64: String,
    primary: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Phase {
    Idle,
    /// 已受理一次打开:采集或建窗在途,覆盖层尚未 ready。
    Opening,
    /// 至少一块屏的覆盖层已 ready 并显示。
    Active,
}

struct Session {
    shots: Vec<Shot>,
    prev_foreground: isize,
    /// 会话代号:每次受理打开时分配;异步回调回来先比对,过期的直接丢弃。
    token: u64,
}

#[derive(Clone)]
struct ShotGeom {
    monitor_index: usize,
    label: String,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
    scale: f64,
}

/// 截屏会话状态机:phase 记当前阶段,token 是本次打开的代号,since_ms 是进入当前阶段的时刻。
struct ScreenState {
    phase: Phase,
    token: u64,
    since_ms: u64,
}

static STATE: Mutex<ScreenState> = Mutex::new(ScreenState {
    phase: Phase::Idle,
    token: 0,
    since_ms: 0,
});
static SESSION: Mutex<Option<Session>> = Mutex::new(None);
/// 暖窗口几何(上次关闭或启动预热时记下):再次打开时直接复用这些隐藏窗口,不重新建 WebView2。
static WARM: Mutex<Vec<ShotGeom>> = Mutex::new(Vec::new());
/// 多屏时哪一块覆盖层的页面当前有选区:有选区的屏优先保留键盘焦点,
/// 避免鼠标滑到另一块屏时把 Enter/Esc/Ctrl+C 抢到无选区的屏上。
static SELECTION_OWNER: Mutex<Option<String>> = Mutex::new(None);
/// 当前已注册的截屏快捷键(供设置页改键时注销旧键)。
static SHORTCUT: LazyLock<Mutex<Option<String>>> = LazyLock::new(|| Mutex::new(None));
/// 贴图置顶窗口的 PNG data URL(按窗口 label 存,页面初始化时取走;关闭后清掉)。
static PIN_IMAGES: LazyLock<Mutex<HashMap<String, String>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));
static PIN_SEQ: AtomicU64 = AtomicU64::new(1);
const PIN_LABEL_PREFIX: &str = "desktop-screenshot-pin-";

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// 一次截屏从按下快捷键起的基准时刻(Unix 毫秒),只用于分段耗时日志对齐(排查延迟用)。
static FLOW_START_MS: AtomicU64 = AtomicU64::new(0);

fn flow_ms() -> u64 {
    let started = FLOW_START_MS.load(Ordering::SeqCst);
    if started == 0 {
        0
    } else {
        now_ms().saturating_sub(started)
    }
}

/// 这次异步回调领到的 token 还是不是当前这次打开的(过期结果一律丢弃,不碰新会话状态)。
#[cfg(target_os = "windows")]
fn token_is_current(token: u64) -> bool {
    STATE.lock().map(|st| st.token == token).unwrap_or(false)
}

/// 尝试进入打开流程并领一个本次打开的 token;当前不允许重开(重复触发)时返回 `None`。
/// `Phase::Active` 时只有覆盖层窗口全都不在了(被外部销毁的失效会话)才复位重开。
#[cfg(target_os = "windows")]
fn begin_open(app: &tauri::AppHandle) -> Result<Option<u64>, String> {
    let now = now_ms();
    let mut st = STATE.lock().map_err(|_| "截屏状态锁异常".to_string())?;
    match st.phase {
        Phase::Idle => {}
        Phase::Opening => {
            if now.saturating_sub(st.since_ms) < OPEN_STALL_MS {
                log::info!("[screenshot] 忽略重复触发:上一次截屏仍在打开中");
                return Ok(None);
            }
            log::warn!(
                "[screenshot] 上一次打开已 {}ms 无进展，复位后重新打开",
                now.saturating_sub(st.since_ms)
            );
            if let Ok(mut guard) = SESSION.lock() {
                *guard = None;
            }
        }
        Phase::Active => {
            let alive = SESSION
                .lock()
                .ok()
                .and_then(|guard| {
                    guard.as_ref().map(|session| {
                        session
                            .shots
                            .iter()
                            .any(|shot| app.get_webview_window(&shot.label).is_some())
                    })
                })
                .unwrap_or(false);
            if alive {
                log::info!("[screenshot] 忽略重复触发:截屏界面已打开");
                return Ok(None);
            }
            log::warn!("[screenshot] 截屏窗口已被外部销毁，复位后重新打开");
            if let Ok(mut guard) = SESSION.lock() {
                *guard = None;
            }
        }
    }
    st.token = st.token.wrapping_add(1).max(1);
    st.phase = Phase::Opening;
    st.since_ms = now;
    Ok(Some(st.token))
}

/// 放弃本次打开(隐私拦截/起线程失败):仅当 token 仍是当前时把状态机复位回 Idle。
/// 暖窗口不销毁,留在后台供下次截屏直接复用。
#[cfg(target_os = "windows")]
fn abandon_open(_app: &tauri::AppHandle, token: u64) {
    if let Ok(mut st) = STATE.lock() {
        if st.token == token {
            st.phase = Phase::Idle;
            st.since_ms = now_ms();
        }
    }
}

/// 打开失败:仅当 token 仍是当前时复位状态并提示(过期的失败不影响新会话)。
#[cfg(target_os = "windows")]
fn fail_open(app: &tauri::AppHandle, token: u64, err: &str) {
    if !token_is_current(token) {
        return;
    }
    abandon_open(app, token);
    crate::auto_refresh::notify(app, "截屏未能打开", err);
}

/// 打开一次截屏:采集在后台线程做(避免卡住主线程),采集完成后在主线程建/复用覆盖层窗口。
pub fn open(app: &tauri::AppHandle) -> Result<(), String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        return Err("截屏仅支持 Windows 桌面端".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        let token = match begin_open(app)? {
            Some(token) => token,
            None => return Ok(()),
        };
        FLOW_START_MS.store(now_ms(), Ordering::SeqCst);
        // 快捷键一触发就让本地 OCR 引擎在后台加载并预热，和覆盖层打开/用户框选并行；
        // 等用户点“提取文字/一键打码”时 worker 已就绪，避免首次识别再等模型冷启动。
        prewarm_ocr_worker(app);
        // 这里只做毫秒级的窗口级检查(敏感应用/隐私标题);「焦点是否在密码输入框」是跨进程
        // UI Automation 查询,实测对 WebView2 内容能卡 15 秒甚至一直不回,不能放在快捷键
        // 回调线程上串行等——挪到采集线程里与采集并行做(见 capture_and_create)。
        log::info!("[screenshot] open: 开始窗口级隐私检查");
        if let Some(reason) = crate::desktop_privacy::active_window_shield_reason() {
            log::info!("[screenshot] open: 隐私检查拦截: {reason}");
            abandon_open(app, token);
            return Err(format!("当前界面受隐私保护，已阻止截屏：{reason}"));
        }
        log::info!("[screenshot] open: 隐私检查通过，启动采集线程");
        let handle = app.clone();
        let spawned = std::thread::Builder::new()
            .name("ihui-screenshot-open".to_string())
            .spawn(move || {
                if let Err(err) = capture_and_create(&handle, token) {
                    log::warn!("[screenshot] 打开截屏失败: {err}");
                    fail_open(&handle, token, &err);
                }
            });
        if let Err(err) = spawned {
            abandon_open(app, token);
            return Err(format!("启动截屏线程失败: {err}"));
        }
        Ok(())
    }
}

#[cfg(target_os = "windows")]
fn capture_and_create(app: &tauri::AppHandle, token: u64) -> Result<(), String> {
    let monitors = crate::remote::capture::list_monitors();
    if monitors.is_empty() {
        return Err("没有检测到可用显示器".to_string());
    }
    log::info!(
        "[screenshot] t+{}ms 采集开始: 显示器 {} 块 ({})",
        flow_ms(),
        monitors.len(),
        monitors
            .iter()
            .map(|m| format!("{}x{}@{}", m.width, m.height, m.dpi_x))
            .collect::<Vec<_>>()
            .join(", ")
    );
    let cursor = crate::desktop_cursor_overlay::cursor_position();
    let cursor_monitor = cursor
        .and_then(|(cx, cy)| {
            monitors
                .iter()
                .find(|m| {
                    cx >= m.x as f64
                        && cx < (m.x + m.width) as f64
                        && cy >= m.y as f64
                        && cy < (m.y + m.height) as f64
                })
                .map(|m| m.index)
        })
        .or_else(|| monitors.iter().find(|m| m.primary).map(|m| m.index))
        .unwrap_or(monitors[0].index);
    let prev_foreground = foreground_window_raw();
    // 密码输入框检查与采集并行:UIA 查询给 1.2 秒上限、不 join(采集结束时没答就按「读不到」放行)。
    let (password_tx, password_rx) = std::sync::mpsc::channel::<bool>();
    let _ = std::thread::Builder::new()
        .name("ihui-uia-password".to_string())
        .spawn(move || {
            let flag =
                crate::desktop_uia::focused_is_password_within(std::time::Duration::from_millis(1200));
            let _ = password_tx.send(flag);
        });
    let freeze_started = std::time::Instant::now();
    // 各屏采集 + 编码互相独立:并行做,总耗时取最慢那一屏(串行时两屏相加要翻倍)。
    let shots = std::thread::scope(|scope| -> Result<Vec<Shot>, String> {
        let handles: Vec<_> = monitors
            .iter()
            .map(|m| {
                scope.spawn(move || -> Result<Shot, String> {
                    let capture_started = std::time::Instant::now();
                    let (width, height, rgba) =
                        crate::desktop_computer::capture_monitor_rgba(m.index)
                            .map_err(|err| format!("采集第 {} 块屏画面失败: {err}", m.index + 1))?;
                    let capture_ms = capture_started.elapsed().as_millis();
                    let encode_started = std::time::Instant::now();
                    let png =
                        crate::desktop_computer::encode_monitor_png_base64(&rgba, width, height)?;
                    log::info!(
                        "[screenshot] t+{}ms 第 {} 块屏冻结帧就绪: 采集 {capture_ms}ms, 编码 {}ms, 图像 {width}x{height} (显示器 {}x{})",
                        flow_ms(),
                        m.index + 1,
                        encode_started.elapsed().as_millis(),
                        m.width,
                        m.height
                    );
                    let scale = ((m.dpi_x.max(m.dpi_y) as f64) / 96.0).clamp(0.5, 8.0);
                    Ok(Shot {
                        monitor_index: m.index,
                        label: format!("{OVERLAY_LABEL_PREFIX}{}", m.index),
                        x: m.x,
                        y: m.y,
                        width: m.width,
                        height: m.height,
                        scale,
                        image_width: width,
                        image_height: height,
                        png_base64: png,
                        primary: m.index == cursor_monitor,
                    })
                })
            })
            .collect();
        let mut out = Vec::with_capacity(handles.len());
        for handle in handles {
            out.push(
                handle
                    .join()
                    .map_err(|_| "截屏采集线程异常退出".to_string())??,
            );
        }
        Ok(out)
    })?;
    // 采集这段时间里密码框检查若已答复且命中,就地拦下(还没答复就按「读不到」放行,不再等)。
    if let Ok(true) = password_rx.try_recv() {
        log::info!("[screenshot] 隐私检查拦截: 焦点在密码输入框");
        return Err("当前界面受隐私保护，已阻止截屏：密码输入框已拦截截屏".to_string());
    }
    if !token_is_current(token) {
        log::info!("[screenshot] 采集完成时本次打开已过期(token={token})，丢弃结果");
        return Ok(());
    }
    let geoms: Vec<ShotGeom> = shots
        .iter()
        .map(|shot| ShotGeom {
            monitor_index: shot.monitor_index,
            label: shot.label.clone(),
            x: shot.x,
            y: shot.y,
            width: shot.width,
            height: shot.height,
            scale: shot.scale,
        })
        .collect();
    if let Ok(mut guard) = SESSION.lock() {
        *guard = Some(Session {
            shots,
            prev_foreground,
            token,
        });
    }
    log::info!(
        "[screenshot] t+{}ms 全部冻结帧就绪(用时 {}ms), 开始建/复用覆盖层窗口",
        flow_ms(),
        freeze_started.elapsed().as_millis()
    );
    schedule_sync(app, token, Arc::new(geoms), 0);
    Ok(())
}

/// 把「建/复用覆盖层窗口」排到主线程执行;撞上正在销毁的同名旧窗口(label 仍在册)时稍后重试。
#[cfg(target_os = "windows")]
fn schedule_sync(app: &tauri::AppHandle, token: u64, geoms: Arc<Vec<ShotGeom>>, attempt: u32) {
    let handle = app.clone();
    let geoms_for_main = geoms.clone();
    let scheduled = app.run_on_main_thread(move || {
        if !token_is_current(token) {
            return;
        }
        match sync_overlay_windows(&handle, &geoms_for_main) {
            Ok(()) => {}
            Err((err, retryable)) if retryable && attempt < 30 => {
                log::info!("[screenshot] 覆盖层窗口尚在销毁中，稍后重试(第 {} 次): {err}", attempt + 1);
                let retry_handle = handle.clone();
                let _ = std::thread::Builder::new()
                    .name("ihui-screenshot-retry".to_string())
                    .spawn(move || {
                        std::thread::sleep(std::time::Duration::from_millis(80));
                        schedule_sync(&retry_handle, token, geoms_for_main, attempt + 1);
                    });
            }
            Err((err, _)) => {
                log::warn!("[screenshot] 同步覆盖层窗口失败: {err}");
                fail_open(&handle, token, &err);
            }
        }
    });
    if let Err(err) = scheduled {
        fail_open(app, token, &format!("调度覆盖层窗口失败: {err}"));
    }
}

/// 暖窗口复用/预热窗口时调用页面取画面的入口:页面刚加载完找不到函数就稍后重试,
/// 不会把「窗口刚建好但脚本还没执行完」这一次调用丢掉。
#[cfg(target_os = "windows")]
const BEGIN_SHOT_SCRIPT: &str = "(function(){var n=0;function go(){if(typeof window.__ihuiShotBegin==='function'){window.__ihuiShotBegin();}else if(n++<120){setTimeout(go,25);}}go();})()";

/// 建一块隐藏的整屏覆盖层窗口(冷启建窗与启动预热共用这一份)。
#[cfg(target_os = "windows")]
fn build_overlay_window(
    app: &tauri::AppHandle,
    g: &ShotGeom,
    prewarm: bool,
) -> Result<tauri::WebviewWindow, String> {
    let css_width = (g.width as f64 / g.scale).max(1.0);
    let css_height = (g.height as f64 / g.scale).max(1.0);
    let url = tauri::WebviewUrl::App("desktop-screenshot.html".into());
    let mut builder = tauri::WebviewWindowBuilder::new(app, g.label.as_str(), url)
        .title("智汇AI 截屏")
        .inner_size(css_width, css_height)
        // 创建时就直接落在目标屏的坐标上:create 默认位置可能落在别的显示器上,
        // 窗口会按那块屏的 DPI 建 WebView2(副屏实测拿到 dpr=2 而不是 1.75,画面被放大 8/7 裁切)。
        .position(g.x as f64 / g.scale, g.y as f64 / g.scale)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .decorations(false)
        .shadow(false)
        .visible(false);
    if let Some(dir) = shot_profile_dir(app, g.monitor_index) {
        builder = builder.data_directory(dir);
    }
    let t_build = std::time::Instant::now();
    let win = builder.build().map_err(|err| {
        format!("创建第 {} 块屏的截屏窗口失败: {err}", g.monitor_index + 1)
    })?;
    log::info!(
        "[screenshot] t+{}ms 第 {} 块屏窗口 build 完成 (build 用时 {}ms{})",
        flow_ms(),
        g.monitor_index + 1,
        t_build.elapsed().as_millis(),
        if prewarm { ", 启动预热" } else { "" }
    );
    let _ = win.set_position(tauri::PhysicalPosition::new(g.x, g.y));
    let _ = win.set_size(tauri::PhysicalSize::new(g.width as u32, g.height as u32));
    disable_round_corners(&win);
    if let Ok(hwnd) = win.hwnd() {
        let dpi = unsafe {
            windows::Win32::UI::HiDpi::GetDpiForWindow(windows::Win32::Foundation::HWND(hwnd.0))
        };
        log::info!(
            "[screenshot] t+{}ms 第 {} 块屏覆盖层窗口已建: dpi={dpi} scale={:?} inner={:?}",
            flow_ms(),
            g.monitor_index + 1,
            win.scale_factor(),
            win.inner_size()
        );
    }
    Ok(win)
}

/// 启动后在后台预热所有显示器的隐藏覆盖层窗口:首次按快捷键直接复用暖窗口,
/// 不再临时建 WebView2(实测冷建两块屏要 2~3 秒)。只在空闲时做,不打断正在进行的截屏。
#[cfg(target_os = "windows")]
fn prewarm_overlay_windows(app: &tauri::AppHandle) {
    let idle = STATE.lock().map(|st| st.phase == Phase::Idle).unwrap_or(false);
    if !idle {
        return;
    }
    // 同步在后台建好每块屏的常驻 WGC 采集会话:首次/后续截屏不再临时 CreateForMonitor(0.8~1.9 秒)。
    crate::desktop_computer::prewarm_screenshot_capture_async();
    let monitors = crate::remote::capture::list_monitors();
    if monitors.is_empty() {
        return;
    }
    let geoms: Vec<ShotGeom> = monitors
        .iter()
        .map(|m| {
            let scale = ((m.dpi_x.max(m.dpi_y) as f64) / 96.0).clamp(0.5, 8.0);
            ShotGeom {
                monitor_index: m.index,
                label: format!("{OVERLAY_LABEL_PREFIX}{}", m.index),
                x: m.x,
                y: m.y,
                width: m.width,
                height: m.height,
                scale,
            }
        })
        .collect();
    let mut retained: Vec<ShotGeom> = Vec::new();
    let mut created = 0usize;
    let mut reused = 0usize;
    for g in &geoms {
        if let Some(win) = app.get_webview_window(&g.label) {
            let _ = win.set_position(tauri::PhysicalPosition::new(g.x, g.y));
            let _ = win.set_size(tauri::PhysicalSize::new(g.width as u32, g.height as u32));
            disable_round_corners(&win);
            reused += 1;
            retained.push(g.clone());
            continue;
        }
        match build_overlay_window(app, g, true) {
            Ok(_) => {
                created += 1;
                retained.push(g.clone());
            }
            Err(err) => log::warn!("[screenshot] 启动预热覆盖层失败: {err}"),
        }
    }
    if !retained.is_empty() {
        if let Ok(mut guard) = WARM.lock() {
            *guard = retained;
        }
        log::info!("[screenshot] 截屏覆盖层启动预热完成: 新建 {created} 块屏, 复用 {reused} 块屏");
    }
}

/// 排一个后台预热任务:应用启动 delay_ms 后建好隐藏覆盖层,让首次截屏也走暖窗口。
pub fn schedule_prewarm(app: &tauri::AppHandle, delay_ms: u64) {
    #[cfg(target_os = "windows")]
    {
        let handle = app.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
            if crate::desktop_prefs::silent_launch_requested() {
                return;
            }
            let main_handle = handle.clone();
            if let Err(err) =
                handle.run_on_main_thread(move || prewarm_overlay_windows(&main_handle))
            {
                log::warn!("[screenshot] 调度覆盖层预热失败: {err}");
            }
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, delay_ms);
    }
}

/// 同步各屏覆盖层窗口:已有窗口直接复用(摆回本屏几何 + 让页面重新取画面),缺的才新建。
/// 返回 `Err((原因, 是否可重试))`:新建撞上 `already exists` 时是「同名旧窗口还在异步销毁」,
/// 稍后重试即可;其它错误不可重试。
#[cfg(target_os = "windows")]
fn sync_overlay_windows(
    app: &tauri::AppHandle,
    geoms: &[ShotGeom],
) -> Result<(), (String, bool)> {
    log::info!(
        "[screenshot] t+{}ms 开始同步 {} 块屏的覆盖层窗口",
        flow_ms(),
        geoms.len()
    );
    let warm = WARM.lock().map(|g| g.clone()).unwrap_or_default();
    let mut reused = 0usize;
    let mut created = 0usize;
    let mut retained: Vec<ShotGeom> = Vec::new();
    for g in geoms {
        if let Some(win) = app.get_webview_window(&g.label) {
            // 暖窗口复用:不重建 WebView2(重建又慢又有同名竞态),只把它摆回本屏几何,
            // 再让页面调 __ihuiShotBegin 重新走 init 取本次的新画面。
            let _ = win.set_position(tauri::PhysicalPosition::new(g.x, g.y));
            let _ = win.set_size(tauri::PhysicalSize::new(g.width as u32, g.height as u32));
            disable_round_corners(&win);
            if let Err(err) = win.eval(BEGIN_SHOT_SCRIPT) {
                log::warn!("[screenshot] 暖窗口取画面脚本投递失败({}): {err}", g.label);
            }
            log::info!(
                "[screenshot] t+{}ms 第 {} 块屏复用暖窗口",
                flow_ms(),
                g.monitor_index + 1
            );
            reused += 1;
            retained.push(g.clone());
            continue;
        }
        match build_overlay_window(app, g, false) {
            Ok(_) => {
                created += 1;
                retained.push(g.clone());
            }
            Err(text) => {
                let retryable = text.contains("already exists");
                log::warn!("[screenshot] {text}");
                return Err((text, retryable));
            }
        }
    }
    // 显示器变少时多出来的暖窗口顺手销毁(label 不在本次几何里,不会与新建的撞名)。
    for old in &warm {
        if !geoms.iter().any(|g| g.label == old.label) {
            if let Some(win) = app.get_webview_window(&old.label) {
                let _ = win.destroy();
            }
        }
    }
    if created + reused == 0 {
        return Err(("没有创建任何截屏窗口".to_string(), false));
    }
    if let Ok(mut guard) = WARM.lock() {
        *guard = retained;
    }
    log::info!(
        "[screenshot] t+{}ms 覆盖层窗口就绪: 复用 {reused} 块屏, 新建 {created} 块屏",
        flow_ms()
    );
    Ok(())
}

fn shot_profile_dir(app: &tauri::AppHandle, index: usize) -> Option<std::path::PathBuf> {
    let dir = app
        .path()
        .app_local_data_dir()
        .ok()?
        .join(format!("{PROFILE_DIR_PREFIX}{index}"));
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

/// 覆盖层是整屏置顶无边框窗:Win11 默认圆角会让屏幕四角露出下面的桌面,这里显式禁用圆角。
#[cfg(target_os = "windows")]
fn disable_round_corners(win: &tauri::WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
    };
    let Ok(hwnd) = win.hwnd() else {
        return;
    };
    let native = HWND(hwnd.0);
    let pref = DWMWCP_DONOTROUND;
    unsafe {
        let _ = DwmSetWindowAttribute(
            native,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &pref as *const _ as *const core::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );
    }
}

#[cfg(target_os = "windows")]
fn foreground_window_raw() -> isize {
    use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    unsafe { GetForegroundWindow().0 as isize }
}

/// 把覆盖层窗口显示出来;`activate` 的那一块拿到键盘焦点(其余屏不抢焦点)。
#[cfg(target_os = "windows")]
fn show_overlay_window(win: &tauri::WebviewWindow, activate: bool) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, ShowWindow, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SWP_SHOWWINDOW, SW_SHOW, SW_SHOWNOACTIVATE,
    };
    let Ok(hwnd) = win.hwnd() else {
        let _ = win.show();
        if activate {
            let _ = win.set_focus();
        }
        return;
    };
    let native = HWND(hwnd.0);
    unsafe {
        let _ = ShowWindow(native, if activate { SW_SHOW } else { SW_SHOWNOACTIVATE });
        let flags = if activate {
            SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW
        } else {
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW
        };
        let _ = SetWindowPos(native, Some(HWND_TOPMOST), 0, 0, 0, 0, flags);
        if activate {
            crate::desktop_computer::bring_window_to_front(hwnd.0 as isize);
            // bring_window_to_front 把焦点给了顶层窗口;还必须把键盘焦点交给 WebView2 内容,
            // 否则打开后直接按 Esc/回车/Ctrl+C 页面收不到,必须先鼠标点一下画面才行。
            let webview: &tauri::Webview<_> = win.as_ref();
            if let Err(err) = webview.set_focus() {
                log::warn!("[screenshot] 覆盖层网页聚焦失败: {err}");
            }
        }
    }
}

fn decode_png_base64(raw: &str) -> Result<Vec<u8>, String> {
    let trimmed = raw.trim();
    let body = trimmed
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(trimmed);
    if body.is_empty() {
        return Err("截图数据为空".to_string());
    }
    if body.len() > 48 * 1024 * 1024 {
        return Err("截图数据过大（超过 48MB 上限）".to_string());
    }
    base64::engine::general_purpose::STANDARD
        .decode(body)
        .map_err(|err| format!("截图数据解码失败: {err}"))
}

#[cfg(target_os = "windows")]
fn default_save_filename() -> String {
    use windows::Win32::System::SystemInformation::GetLocalTime;
    let t = unsafe { GetLocalTime() };
    format!(
        "智汇AI截图_{:04}{:02}{:02}_{:02}{:02}{:02}.png",
        t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond
    )
}

/// 关闭截屏:隐藏覆盖层窗口(留作暖窗口常驻复用,不销毁)、清会话、还原截屏前的前台窗口。
/// 暖窗口一直保留到应用退出;显示器变化时由下次同步按新几何增删。
pub fn close_session(app: &tauri::AppHandle) {
    let session = SESSION.lock().ok().and_then(|mut guard| guard.take());
    let mut warm: Vec<ShotGeom> = Vec::new();
    if let Some(session) = session {
        for shot in &session.shots {
            if let Some(win) = app.get_webview_window(&shot.label) {
                #[cfg(target_os = "windows")]
                hide_overlay_window(&win);
                // 清空页面状态并释放整屏位图(隐藏窗口留着,下次 __ihuiShotBegin 再重新取画面)。
                let _ = win.eval("window.__ihuiShotClose&&window.__ihuiShotClose()");
                warm.push(ShotGeom {
                    monitor_index: shot.monitor_index,
                    label: shot.label.clone(),
                    x: shot.x,
                    y: shot.y,
                    width: shot.width,
                    height: shot.height,
                    scale: shot.scale,
                });
            }
        }
        #[cfg(target_os = "windows")]
        if session.prev_foreground != 0 {
            crate::desktop_computer::bring_window_to_front(session.prev_foreground);
        }
    }
    if let Ok(mut st) = STATE.lock() {
        st.phase = Phase::Idle;
        st.since_ms = now_ms();
    }
    if let Ok(mut guard) = WARM.lock() {
        *guard = warm;
    }
    if let Ok(mut owner) = SELECTION_OWNER.lock() {
        *owner = None;
    }
}

/// 隐藏覆盖层窗口(不销毁):留作暖窗口,下次截屏直接复用。
#[cfg(target_os = "windows")]
fn hide_overlay_window(win: &tauri::WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_HIDE};
    if let Ok(hwnd) = win.hwnd() {
        unsafe {
            let _ = ShowWindow(HWND(hwnd.0), SW_HIDE);
        }
    } else {
        let _ = win.hide();
    }
}

/// 截屏快捷键按下后的统一处理:系统热键回调与优先钩子线程共用这一处,不重复写两套。
#[cfg(target_os = "windows")]
pub(crate) fn screenshot_hotkey_pressed(app: &tauri::AppHandle) {
    log::info!("[screenshot] 截屏快捷键已按下");
    if crate::desktop_prefs::silent_launch_requested() {
        log::info!("[screenshot] 静默启动中，忽略截屏快捷键");
        return;
    }
    if let Err(err) = open(app) {
        log::warn!("[screenshot] 快捷键触发截屏失败: {err}");
        crate::auto_refresh::notify(app, "截屏未能打开", &err);
    }
}

/// 启动时注册默认/已保存的截屏快捷键(默认 Alt+A,与微信一致)。
pub fn install_initial_screenshot_shortcut(app: &tauri::AppHandle) -> Result<String, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        return Ok(String::new());
    }
    #[cfg(target_os = "windows")]
    {
        let normalized = desktop_xiaofang_settings::normalize_hud_shortcut(
            &desktop_xiaofang_settings::effective_screenshot_shortcut(),
        )?;
        // 2026-12-31 李总定规「快捷键必须以我们的优先」:先装 WH_KEYBOARD_LL 低级键盘钩子,
        // 它先于系统热键(RegisterHotKey)分发看到按键,命中即吞掉并触发截屏——即使 Alt+A
        // 已被微信等应用先注册成系统热键也照样由智汇AI 优先响应。
        let hook_result = crate::desktop_screenshot_hotkey::install(app, &normalized);
        // 系统热键照旧注册一份(没被占用时双保险;实际按键先被上面的钩子吞掉,不会双触发)。
        let plugin_result = register_screenshot_shortcut(app, &normalized);
        match (&hook_result, &plugin_result) {
            (Ok(()), Ok(())) => {}
            (Ok(()), Err(err)) => {
                log::warn!("[screenshot] 系统热键 {normalized} 注册未成功({err})，由优先钩子接管");
            }
            (Err(err), Ok(())) => {
                log::warn!("[screenshot] 截屏快捷键优先钩子安装失败({err})，由系统热键兜底");
            }
            (Err(hook_err), Err(plugin_err)) => {
                return Err(format!("{hook_err}；{plugin_err}"));
            }
        }
        if let Ok(mut guard) = SHORTCUT.lock() {
            *guard = Some(normalized.clone());
        }
        Ok(normalized)
    }
}

#[cfg(target_os = "windows")]
fn register_screenshot_shortcut(app: &tauri::AppHandle, shortcut: &str) -> Result<(), String> {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
    app.global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            screenshot_hotkey_pressed(app);
        })
        .map_err(|error| {
            format!(
                "快捷键 {shortcut} 注册失败（可能已被系统或其它应用占用，例如微信正在使用 {shortcut}）: {error}"
            )
        })
}

/// 设置页改键:先注册新键成功再注销旧键,失败保留旧键;持久化失败则撤回新键并恢复旧键。
pub fn apply_screenshot_shortcut(app: &tauri::AppHandle, raw: &str) -> Result<String, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, raw);
        return Err("截屏仅支持 Windows 桌面端".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        let normalized = desktop_xiaofang_settings::normalize_hud_shortcut(raw)?;
        if normalized.eq_ignore_ascii_case(&desktop_xiaofang_settings::effective_hud_shortcut()) {
            return Err(format!("快捷键 {normalized} 已用于显示/收起协作条，请换一个"));
        }
        if normalized.eq_ignore_ascii_case(crate::desktop_hud_window::DEFAULT_HUD_MODE_SHORTCUT) {
            return Err(format!("快捷键 {normalized} 已用于切换语音/打字，请换一个"));
        }
        if normalized.eq_ignore_ascii_case("Ctrl+Shift+S") {
            return Err("Ctrl+Shift+S 固定用于截屏，直接使用它即可".to_string());
        }
        let previous = SHORTCUT.lock().ok().and_then(|guard| guard.clone());
        if previous.as_deref() == Some(normalized.as_str()) {
            desktop_xiaofang_settings::set_screenshot_shortcut(&normalized)?;
            return Ok(normalized);
        }
        // 优先钩子先切到新键(主通道):即使新键已被别的应用占为系统热键也照样生效。
        crate::desktop_screenshot_hotkey::install(app, &normalized)?;
        // 系统热键照旧同步注册一份(没被占用时双保险);被占用失败不拦截改键。
        let plugin_new = register_screenshot_shortcut(app, &normalized);
        if let Err(err) = &plugin_new {
            log::warn!("[screenshot] 系统热键 {normalized} 注册未成功({err})，由优先钩子接管");
        }
        if let Err(error) = desktop_xiaofang_settings::set_screenshot_shortcut(&normalized) {
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            // 持久化失败:钩子切回旧键,撤回刚注册的系统热键并恢复旧键。
            if let Some(prev) = previous.as_deref() {
                let _ = crate::desktop_screenshot_hotkey::install(app, prev);
                if plugin_new.is_ok() {
                    let _ = app.global_shortcut().unregister(normalized.as_str());
                }
                let _ = register_screenshot_shortcut(app, prev);
            }
            return Err(error);
        }
        if let Some(prev) = previous.as_deref() {
            if !prev.eq_ignore_ascii_case(&normalized) {
                use tauri_plugin_global_shortcut::GlobalShortcutExt;
                let _ = app.global_shortcut().unregister(prev);
            }
        }
        if let Ok(mut guard) = SHORTCUT.lock() {
            *guard = Some(normalized.clone());
        }
        Ok(normalized)
    }
}

// ================== Tauri 命令(仅本机覆盖层窗口 / 主窗经 desktop_hud_action 唤起) ==================

/// 主窗或既有桌面通道唤起截屏(远程页走 `desktop_hud_action("screenshot-open")`,不直接调本命令)。
#[tauri::command]
pub fn screenshot_overlay_open(app: tauri::AppHandle) -> Result<(), String> {
    open(&app)
}

/// 覆盖层页面加载后取自己那块屏的冻结画面与几何(每块屏一个窗口,label 后缀即显示器序号)。
#[tauri::command]
pub fn screenshot_overlay_init(window: tauri::WebviewWindow) -> Result<Value, String> {
    let label = window.label().to_string();
    let guard = SESSION.lock().map_err(|_| "截屏会话锁异常".to_string())?;
    let session = guard
        .as_ref()
        .ok_or_else(|| "截屏会话不存在或已结束".to_string())?;
    let shot = session
        .shots
        .iter()
        .find(|shot| shot.label == label)
        .ok_or_else(|| "找不到该窗口对应的截屏画面".to_string())?;
    Ok(json!({
        "image": shot.png_base64,
        "imageWidth": shot.image_width,
        "imageHeight": shot.image_height,
        "windowWidth": shot.width,
        "windowHeight": shot.height,
        "scaleFactor": shot.scale,
        "monitorIndex": shot.monitor_index,
        "monitorCount": session.shots.len(),
        "primary": shot.primary,
        // 本屏左上角在虚拟桌面里的物理坐标:页面据此把「光标下窗口」的虚拟桌面矩形换算到本屏画布坐标。
        "monitorX": shot.x,
        "monitorY": shot.y,
    }))
}

/// 页面已把冻结画面画完:显示该屏覆盖层;光标所在屏的窗口拿键盘焦点。
#[tauri::command]
pub fn screenshot_overlay_ready(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let label = window.label().to_string();
        let primary = SESSION
            .lock()
            .ok()
            .and_then(|guard| {
                guard.as_ref().and_then(|session| {
                    session
                        .shots
                        .iter()
                        .find(|shot| shot.label == label)
                        .map(|shot| shot.primary)
                })
            })
            .unwrap_or(false);
        show_overlay_window(&window, primary);
        if let Ok(mut st) = STATE.lock() {
            if st.phase == Phase::Opening {
                st.phase = Phase::Active;
                st.since_ms = now_ms();
            }
        }
        log::info!("[screenshot] t+{}ms 页面就绪，显示覆盖层", flow_ms());
        prewarm_ocr_worker(&app);
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, &window);
    }
    Ok(())
}

/// 完成:把成品 PNG 写到剪贴板(复用 clipboard_set 的图片通道),然后关闭全部覆盖层。
#[tauri::command]
pub async fn screenshot_overlay_done(
    app: tauri::AppHandle,
    png_base64: String,
) -> Result<Value, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, &png_base64);
        return Err("截屏仅支持 Windows 桌面端".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        let bytes = decode_png_base64(&png_base64)?;
        let normalized = base64::engine::general_purpose::STANDARD.encode(&bytes);
        crate::clipboard_set(normalized, Some("image".to_string())).await?;
        log::info!("[screenshot] 截图已复制到剪贴板 ({} 字节)", bytes.len());
        close_session(&app);
        Ok(json!({ "ok": true }))
    }
}

/// 另存为 PNG:弹系统保存对话框;用户选好路径并写盘成功后关闭覆盖层,取消则留在截屏界面。
#[tauri::command]
pub async fn screenshot_overlay_save(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    png_base64: String,
) -> Result<Value, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, &png_base64);
        return Err("截屏仅支持 Windows 桌面端".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        let bytes = decode_png_base64(&png_base64)?;
        let default_name = default_save_filename();
        let (tx, rx) = std::sync::mpsc::channel::<Option<String>>();
        {
            use tauri_plugin_dialog::DialogExt;
            app.dialog()
                .file()
                .set_parent(&window)
                .set_title("保存截图")
                .add_filter("PNG 图片", &["png"])
                .set_file_name(default_name)
                .save_file(move |path| {
                    let _ = tx.send(path.map(|p| p.to_string()));
                });
        }
        match rx.recv_timeout(std::time::Duration::from_secs(300)) {
            Ok(Some(path)) => {
                if let Err(err) = std::fs::write(&path, &bytes) {
                    restore_overlay_focus_soon(&app, &window);
                    return Err(format!("写入截图失败: {err}"));
                }
                log::info!("[screenshot] 截图已保存: {path}");
                close_session(&app);
                Ok(json!({ "saved": true }))
            }
            Ok(None) => {
                // 系统保存对话框关闭后焦点会落回顶层窗口而不是 WebView 内容,
                // 延时把键盘焦点交还覆盖层页面,否则后续 Esc/Enter 快捷键会失灵。
                restore_overlay_focus_soon(&app, &window);
                Ok(json!({ "saved": false }))
            }
            Err(_) => Err("等待保存位置超时".to_string()),
        }
    }
}

/// 保存对话框取消/失败后,把键盘焦点还给仍处于激活态的覆盖层网页。
#[cfg(target_os = "windows")]
fn restore_overlay_focus_soon(app: &tauri::AppHandle, window: &tauri::WebviewWindow) {
    let app_handle = app.clone();
    let label = window.label().to_string();
    let _ = std::thread::Builder::new()
        .name("ihui-screenshot-refocus".to_string())
        .spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(90));
            let app_for_main = app_handle.clone();
            let _ = app_handle.run_on_main_thread(move || {
                let active = STATE
                    .lock()
                    .map(|st| st.phase == Phase::Active)
                    .unwrap_or(false);
                if active {
                    if let Some(current) = app_for_main.get_webview_window(&label) {
                        show_overlay_window(&current, true);
                    }
                }
            });
        });
}

/// 页面选区状态变化时上报:当前哪块屏的选区占着键盘焦点。
#[tauri::command]
pub fn screenshot_overlay_selection_changed(window: tauri::WebviewWindow, active: bool) {
    if let Ok(mut owner) = SELECTION_OWNER.lock() {
        if active {
            *owner = Some(window.label().to_string());
        } else if owner.as_deref() == Some(window.label()) {
            *owner = None;
        }
    }
}

/// 鼠标移到某块屏的覆盖层时申请键盘焦点(多屏下 C 取色/Enter/Esc 才能落到光标所在屏)。
#[tauri::command]
pub fn screenshot_overlay_focus(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
) -> Result<(), String> {
    let label = window.label().to_string();
    let owner_snapshot = SELECTION_OWNER.lock().ok().and_then(|guard| guard.clone());
    if let Some(owner_label) = owner_snapshot.as_deref() {
        if owner_label != label {
            return Ok(());
        }
    }
    #[cfg(target_os = "windows")]
    {
        let Ok(hwnd) = window.hwnd() else {
            return Ok(());
        };
        let current = foreground_window_raw();
        if current == hwnd.0 as isize {
            return Ok(());
        }
        log::info!(
            "[screenshot] focus 请求 {label} current={current} self={}",
            hwnd.0 as isize
        );
        // 只有当前前台是本应用的窗口(覆盖层或同进程窗口)时才切换焦点,不抢别的前台应用。
        let fg_is_ours = app
            .webview_windows()
            .values()
            .filter_map(|w| w.hwnd().ok())
            .any(|h| h.0 as isize == current);
        if !fg_is_ours {
            use windows::Win32::UI::WindowsAndMessaging::{
                GetForegroundWindow, GetWindowThreadProcessId,
            };
            let mut pid = 0u32;
            unsafe {
                GetWindowThreadProcessId(GetForegroundWindow(), Some(&mut pid));
            }
            if pid != std::process::id() {
                return Ok(());
            }
        }
        show_overlay_window(&window, true);
        log::info!(
            "[screenshot] focus 结果 {label} fg={}",
            foreground_window_raw()
        );
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, &window);
    }
    Ok(())
}

/// 取消截屏(Esc / 右键 / 取消按钮):关闭全部覆盖层,不写剪贴板。
#[tauri::command]
pub fn screenshot_overlay_cancel(app: tauri::AppHandle) -> Result<(), String> {
    close_session(&app);
    Ok(())
}

// ================== 悬停窗口自动识别 ==================

/// 把虚拟桌面坐标下的窗口矩形换算成「本屏局部坐标」并与本屏求交;交集不足 2 像素视为无效。
fn hover_local_rect(
    win: (i32, i32, i32, i32),
    monitor: (i32, i32, i32, i32),
) -> Option<(i32, i32, i32, i32)> {
    let (wx, wy, ww, wh) = win;
    let (mx, my, mw, mh) = monitor;
    let left = wx.max(mx);
    let top = wy.max(my);
    let right = wx.saturating_add(ww).min(mx.saturating_add(mw));
    let bottom = wy.saturating_add(wh).min(my.saturating_add(mh));
    let w = right - left;
    let h = bottom - top;
    if w < 2 || h < 2 {
        None
    } else {
        Some((left - mx, top - my, w, h))
    }
}

#[cfg(target_os = "windows")]
struct HoverWindow {
    x: i32,
    y: i32,
    width: i32,
    height: i32,
    title: String,
}

#[cfg(target_os = "windows")]
struct HoverSearch {
    px: i32,
    py: i32,
    exclude: Vec<isize>,
    found: Option<HoverWindow>,
}

/// EnumWindows 自上而下(Z 序)枚举顶层窗口:跳过不可见/最小化/点击穿透(WS_EX_TRANSPARENT)/
/// 被 DWM 遮盖(cloaked)/截屏覆盖层自己的窗口,第一个包含光标的窗口就是用户看到的那个窗口。
#[cfg(target_os = "windows")]
unsafe extern "system" fn enum_window_at_point(
    hwnd: windows::Win32::Foundation::HWND,
    lparam: windows::Win32::Foundation::LPARAM,
) -> windows::core::BOOL {
    use windows::core::BOOL;
    use windows::Win32::Foundation::RECT;
    use windows::Win32::Graphics::Dwm::{
        DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetWindowLongPtrW, GetWindowRect, IsIconic, IsWindowVisible, GWL_EXSTYLE,
        WS_EX_TRANSPARENT,
    };
    let search = &mut *(lparam.0 as *mut HoverSearch);
    if search.found.is_some() {
        return BOOL(0);
    }
    if hwnd.0.is_null() || search.exclude.contains(&(hwnd.0 as isize)) {
        return BOOL(1);
    }
    if !IsWindowVisible(hwnd).as_bool() || IsIconic(hwnd).as_bool() {
        return BOOL(1);
    }
    // 桌面本体(Progman/WorkerW)铺满整屏,不算「一个窗口」:悬停在空桌面上不高亮,方便直接拖选。
    let mut class_buf = [0u16; 64];
    let class_len = GetClassNameW(hwnd, &mut class_buf);
    if class_len > 0 {
        let class = String::from_utf16_lossy(&class_buf[..class_len as usize]);
        if class == "Progman" || class == "WorkerW" {
            return BOOL(1);
        }
    }
    let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
    if ex_style & (WS_EX_TRANSPARENT.0 as u32) != 0 {
        return BOOL(1);
    }
    let mut cloaked: u32 = 0;
    let _ = DwmGetWindowAttribute(
        hwnd,
        DWMWA_CLOAKED,
        &mut cloaked as *mut u32 as *mut core::ffi::c_void,
        std::mem::size_of::<u32>() as u32,
    );
    if cloaked != 0 {
        return BOOL(1);
    }
    let mut rect = RECT::default();
    let mut ok = DwmGetWindowAttribute(
        hwnd,
        DWMWA_EXTENDED_FRAME_BOUNDS,
        &mut rect as *mut RECT as *mut core::ffi::c_void,
        std::mem::size_of::<RECT>() as u32,
    )
    .is_ok();
    if !ok || rect.right <= rect.left || rect.bottom <= rect.top {
        ok = GetWindowRect(hwnd, &mut rect).is_ok();
    }
    if !ok || rect.right <= rect.left || rect.bottom <= rect.top {
        return BOOL(1);
    }
    if search.px < rect.left
        || search.px >= rect.right
        || search.py < rect.top
        || search.py >= rect.bottom
    {
        return BOOL(1);
    }
    let title = crate::desktop_computer::window_title_text(hwnd);
    search.found = Some(HoverWindow {
        x: rect.left,
        y: rect.top,
        width: rect.right - rect.left,
        height: rect.bottom - rect.top,
        title,
    });
    BOOL(0)
}

#[cfg(target_os = "windows")]
fn top_window_at_point(px: i32, py: i32, exclude: &[isize]) -> Option<HoverWindow> {
    use windows::Win32::Foundation::LPARAM;
    use windows::Win32::UI::WindowsAndMessaging::EnumWindows;
    let mut search = HoverSearch {
        px,
        py,
        exclude: exclude.to_vec(),
        found: None,
    };
    unsafe {
        let _ = EnumWindows(
            Some(enum_window_at_point),
            LPARAM(&mut search as *mut HoverSearch as isize),
        );
    }
    search.found
}

/// 悬停识别:返回光标下(覆盖层之下)那个顶层窗口在本屏画布物理坐标下的矩形;无命中返回 null。
/// 只用 Win32 窗口树(枚举 + 矩形,毫秒级),不做跨进程 UIA 查询,避免拖慢鼠标移动;
/// 覆盖层自己的窗口在枚举时被排除,所以拿到的是用户真正看到的那个窗口。
#[tauri::command]
pub fn screenshot_overlay_window_at(window: tauri::WebviewWindow) -> Result<Value, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
        Ok(Value::Null)
    }
    #[cfg(target_os = "windows")]
    {
        let Some((cx, cy)) = crate::desktop_cursor_overlay::cursor_position() else {
            return Ok(Value::Null);
        };
        let mut exclude: Vec<isize> = Vec::new();
        if let Ok(guard) = SESSION.lock() {
            if let Some(session) = guard.as_ref() {
                for shot in &session.shots {
                    if let Some(win) = window.app_handle().get_webview_window(&shot.label) {
                        if let Ok(hwnd) = win.hwnd() {
                            exclude.push(hwnd.0 as isize);
                        }
                    }
                }
            }
        }
        let Some(hit) = top_window_at_point(cx.round() as i32, cy.round() as i32, &exclude) else {
            return Ok(Value::Null);
        };
        let label = window.label().to_string();
        let monitor = SESSION.lock().ok().and_then(|guard| {
            guard.as_ref().and_then(|session| {
                session
                    .shots
                    .iter()
                    .find(|shot| shot.label == label)
                    .map(|shot| (shot.x, shot.y, shot.width, shot.height))
            })
        });
        let Some(monitor) = monitor else {
            return Ok(Value::Null);
        };
        match hover_local_rect((hit.x, hit.y, hit.width, hit.height), monitor) {
            Some((x, y, width, height)) => Ok(json!({
                "x": x,
                "y": y,
                "width": width,
                "height": height,
                "title": hit.title,
            })),
            None => Ok(Value::Null),
        }
    }
}

/// 对选区截图(不含标注)做本机离线 OCR:优先内置 PP-OCRv6 小模型(中英混排/标点准确率高),
/// 未携带 OCR 运行时的旧包或异常时回落 Windows 自带 OCR。零付费、不联网,返回逐行文字与位置。
#[tauri::command]
pub async fn screenshot_overlay_ocr(
    app: tauri::AppHandle,
    png_base64: String,
) -> Result<Value, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, png_base64);
        Err("文字识别仅支持 Windows 桌面端".to_string())
    }
    #[cfg(target_os = "windows")]
    {
        let ocr_started = std::time::Instant::now();
        let bytes = decode_png_base64(&png_base64)?;
        let trimmed = png_base64.trim();
        let bare = trimmed
            .strip_prefix("data:image/png;base64,")
            .unwrap_or(trimmed)
            .to_string();
        let worker_dir = resolve_ocr_worker_dir(&app);
        if let Some(dir) = worker_dir {
            let bare_for_worker = bare.clone();
            let rapid = tauri::async_runtime::spawn_blocking(move || {
                ocr_with_rapid_worker(&dir, &bare_for_worker)
            })
            .await
            .map_err(|err| format!("文字识别任务异常: {err}"))?;
            match rapid {
                Ok(result) => {
                    let engine = result.get("engine").and_then(Value::as_str).unwrap_or("rapidocr");
                    let lines = result.get("lineCount").and_then(Value::as_u64).unwrap_or(0);
                    log::info!(
                        "[screenshot] OCR 完成: 引擎={engine} 行数={lines} 用时={}ms",
                        ocr_started.elapsed().as_millis()
                    );
                    return Ok(result);
                }
                Err(err) => {
                    log::warn!("[screenshot] RapidOCR 失败，回落 Windows OCR: {err}");
                }
            }
        } else {
            log::warn!("[screenshot] 未找到内置 RapidOCR 运行时，回落 Windows OCR");
        }
        let fallback = tauri::async_runtime::spawn_blocking(move || ocr_png_bytes(&bytes))
            .await
            .map_err(|err| format!("文字识别任务异常: {err}"))?;
        match &fallback {
            Ok(result) => {
                let lines = result.get("lineCount").and_then(Value::as_u64).unwrap_or(0);
                log::info!(
                    "[screenshot] OCR 完成: 引擎=windows-ocr 行数={lines} 用时={}ms",
                    ocr_started.elapsed().as_millis()
                );
            }
            Err(err) => log::warn!("[screenshot] Windows OCR 失败: {err}"),
        }
        fallback
    }
}

#[cfg(target_os = "windows")]
struct RapidOcrWorker {
    child: Child,
    stdin: ChildStdin,
    stdout: BufReader<std::process::ChildStdout>,
    ready: bool,
}

#[cfg(target_os = "windows")]
impl RapidOcrWorker {
    fn spawn(dir: &Path) -> Result<Self, String> {
        use std::os::windows::process::CommandExt;
        let python = dir.join("python.exe");
        let worker = dir.join("ocr_worker.py");
        if !python.is_file() || !worker.is_file() {
            return Err(format!("OCR 运行时缺失：{}", dir.display()));
        }
        let mut command = Command::new(&python);
        command
            .arg("-u")
            .arg(&worker)
            .current_dir(dir)
            .env("PYTHONUTF8", "1")
            .env("PYTHONIOENCODING", "utf-8")
            .env("PYTHONWARNINGS", "ignore")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        let mut child = command
            .spawn()
            .map_err(|err| format!("启动 OCR 引擎失败: {err}"))?;
        let stdin = child
            .stdin
            .take()
            .ok_or_else(|| "OCR 引擎 stdin 不可用".to_string())?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| "OCR 引擎 stdout 不可用".to_string())?;
        Ok(Self {
            child,
            stdin,
            stdout: BufReader::new(stdout),
            ready: false,
        })
    }

    fn is_alive(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }

    fn request(&mut self, image_base64: &str) -> Result<Value, String> {
        if !self.ready {
            let mut hello = String::new();
            let read = self
                .stdout
                .read_line(&mut hello)
                .map_err(|err| format!("OCR 引擎握手失败: {err}"))?;
            if read == 0 {
                return Err("OCR 引擎未就绪即退出".to_string());
            }
            let value: Value = serde_json::from_str(hello.trim())
                .map_err(|err| format!("OCR 引擎握手响应异常: {err}"))?;
            if value.get("ready").and_then(Value::as_bool) != Some(true) {
                let msg = value
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("未知错误");
                return Err(format!("OCR 引擎初始化失败: {msg}"));
            }
            self.ready = true;
        }
        let payload = json!({ "image": image_base64 });
        writeln!(self.stdin, "{payload}").map_err(|err| format!("发送 OCR 请求失败: {err}"))?;
        self.stdin
            .flush()
            .map_err(|err| format!("刷新 OCR 请求失败: {err}"))?;
        let mut line = String::new();
        let read = self
            .stdout
            .read_line(&mut line)
            .map_err(|err| format!("读取 OCR 结果失败: {err}"))?;
        if read == 0 {
            return Err("OCR 引擎异常退出".to_string());
        }
        let value: Value = serde_json::from_str(line.trim())
            .map_err(|err| format!("OCR 结果不是有效 JSON: {err}"))?;
        if let Some(err) = value.get("error").and_then(Value::as_str) {
            return Err(format!("OCR 识别失败: {err}"));
        }
        Ok(value)
    }
}

#[cfg(target_os = "windows")]
static RAPID_OCR_WORKER: LazyLock<Mutex<Option<RapidOcrWorker>>> =
    LazyLock::new(|| Mutex::new(None));

/// 优先从环境变量/安装目录资源/可执行文件同级的 remote-host 目录寻找内置 OCR 运行时。
#[cfg(target_os = "windows")]
fn resolve_ocr_worker_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(dir) = std::env::var("IHUI_OCR_RESOURCE_DIR") {
        if !dir.trim().is_empty() {
            candidates.push(PathBuf::from(dir));
        }
    }
    if let Ok(resource_dir) = app.path().resource_dir() {
        candidates.push(resource_dir.join("remote-host"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            candidates.push(parent.join("remote-host"));
            candidates.push(parent.join("resources").join("remote-host"));
        }
    }
    candidates.into_iter().find(|dir| {
        dir.join("python.exe").is_file()
            && dir.join("ocr_worker.py").is_file()
            && dir.join("ocr_models").join("PP-OCRv6_rec_small.onnx").is_file()
    })
}

#[cfg(target_os = "windows")]
fn ensure_rapid_ocr_worker(dir: &Path) -> Result<(), String> {
    let mut guard = RAPID_OCR_WORKER
        .lock()
        .map_err(|_| "OCR 引擎锁异常".to_string())?;
    if let Some(worker) = guard.as_mut() {
        if worker.is_alive() {
            return Ok(());
        }
        *guard = None;
    }
    *guard = Some(RapidOcrWorker::spawn(dir)?);
    Ok(())
}

#[cfg(target_os = "windows")]
fn ocr_with_rapid_worker(dir: &Path, image_base64: &str) -> Result<Value, String> {
    let mut guard = RAPID_OCR_WORKER
        .lock()
        .map_err(|_| "OCR 引擎锁异常".to_string())?;
    if let Some(worker) = guard.as_mut() {
        if !worker.is_alive() {
            *guard = None;
        }
    }
    if guard.is_none() {
        *guard = Some(RapidOcrWorker::spawn(dir)?);
    }
    let result = guard
        .as_mut()
        .ok_or_else(|| "OCR 引擎未启动".to_string())?
        .request(image_base64);
    if result.is_err() {
        *guard = None;
    }
    result
}

#[cfg(target_os = "windows")]
fn prewarm_ocr_worker(app: &tauri::AppHandle) {
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Some(dir) = resolve_ocr_worker_dir(&handle) {
            if let Err(err) = ensure_rapid_ocr_worker(&dir) {
                log::warn!("[screenshot] OCR 引擎预热失败: {err}");
            }
        }
    });
}

#[cfg(not(target_os = "windows"))]
fn prewarm_ocr_worker(_app: &tauri::AppHandle) {}

#[cfg(target_os = "windows")]
fn ocr_png_bytes(bytes: &[u8]) -> Result<Value, String> {
    use image::GenericImageView;
    use std::io::Cursor;
    use windows::Graphics::Imaging::BitmapDecoder;
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};

    let orig = image::load_from_memory(bytes).map_err(|err| format!("截图解码失败: {err}"))?;
    let (orig_w, orig_h) = orig.dimensions();
    // Windows OCR 单边上限 10000 像素;正常屏幕不会超,但 8K/拼接超宽时先等比缩小再识别,坐标按比例还原。
    let max_edge = 9000u32;
    let (feed, scale_x, scale_y) = if orig_w > max_edge || orig_h > max_edge {
        let ratio = (max_edge as f64 / orig_w.max(orig_h) as f64).min(1.0);
        let nw = ((orig_w as f64 * ratio).round() as u32).max(1);
        let nh = ((orig_h as f64 * ratio).round() as u32).max(1);
        let resized = orig.resize(nw, nh, image::imageops::FilterType::Lanczos3);
        let mut cursor = Cursor::new(Vec::new());
        resized
            .write_to(&mut cursor, image::ImageOutputFormat::Png)
            .map_err(|err| format!("截图缩放失败: {err}"))?;
        (
            cursor.into_inner(),
            orig_w as f32 / nw as f32,
            orig_h as f32 / nh as f32,
        )
    } else {
        (bytes.to_vec(), 1.0f32, 1.0f32)
    };

    // 阻塞线程里没做过 COM 初始化,先按多线程套间初始化(WinRT OCR 需要)。
    let _ = unsafe {
        windows::Win32::System::Com::CoInitializeEx(
            None,
            windows::Win32::System::Com::COINIT_MULTITHREADED,
        )
    };

    let to_err = |err: windows::core::Error| format!("Windows 文字识别失败: {err}");
    let no_lang = || {
        "本机没有可用的 Windows 文字识别语言包，请在 Windows 设置里安装中文语言包".to_string()
    };

    let stream = InMemoryRandomAccessStream::new().map_err(to_err)?;
    let writer = DataWriter::CreateDataWriter(&stream).map_err(to_err)?;
    writer.WriteBytes(&feed).map_err(to_err)?;
    writer.StoreAsync().map_err(to_err)?.get().map_err(to_err)?;
    writer.FlushAsync().map_err(to_err)?.get().map_err(to_err)?;
    let _ = writer.DetachStream();
    stream.Seek(0).map_err(to_err)?;

    let decoder = BitmapDecoder::CreateAsync(&stream)
        .map_err(to_err)?
        .get()
        .map_err(to_err)?;
    let bitmap = decoder
        .GetSoftwareBitmapAsync()
        .map_err(to_err)?
        .get()
        .map_err(to_err)?;

    let engine = match OcrEngine::TryCreateFromUserProfileLanguages() {
        Ok(engine) => engine,
        Err(_) => {
            let langs = OcrEngine::AvailableRecognizerLanguages().map_err(|_| no_lang())?;
            let count = langs.Size().unwrap_or(0);
            let mut picked: Option<windows::Globalization::Language> = None;
            for i in 0..count {
                if let Ok(lang) = langs.GetAt(i) {
                    let tag = lang
                        .LanguageTag()
                        .map(|value| value.to_string_lossy())
                        .unwrap_or_default();
                    if tag.eq_ignore_ascii_case("zh-Hans-CN") || tag.eq_ignore_ascii_case("zh-CN") {
                        picked = Some(lang);
                        break;
                    }
                    if picked.is_none() {
                        picked = Some(lang);
                    }
                }
            }
            let lang = picked.ok_or_else(no_lang)?;
            OcrEngine::TryCreateFromLanguage(&lang)
                .map_err(|_| "创建 Windows 文字识别引擎失败，请确认已安装中文语言包".to_string())?
        }
    };

    let result = engine
        .RecognizeAsync(&bitmap)
        .map_err(to_err)?
        .get()
        .map_err(to_err)?;
    let lines = result.Lines().map_err(to_err)?;
    let line_count = lines.Size().unwrap_or(0);
    let mut text_lines: Vec<String> = Vec::new();
    let mut out_lines: Vec<Value> = Vec::new();
    for i in 0..line_count {
        let line = lines.GetAt(i).map_err(to_err)?;
        let raw_text = line
            .Text()
            .map(|value| value.to_string_lossy())
            .unwrap_or_default();
        let raw_text_trimmed = raw_text.trim().to_string();
        let words = line.Words().map_err(to_err)?;
        let word_count = words.Size().unwrap_or(0);
        let mut out_words: Vec<Value> = Vec::new();
        let (mut min_x, mut min_y, mut max_x, mut max_y) =
            (f32::INFINITY, f32::INFINITY, f32::NEG_INFINITY, f32::NEG_INFINITY);
        // 先把本行逐词取出来（文字 + OCR 缩放位图坐标下的包围盒）。
        let mut raw_words: Vec<(String, f32, f32, f32, f32)> = Vec::new();
        for j in 0..word_count {
            let word = words.GetAt(j).map_err(to_err)?;
            let rect = word.BoundingRect().map_err(to_err)?;
            if !(rect.Width > 0.0) || !(rect.Height > 0.0) {
                continue;
            }
            let word_text = word
                .Text()
                .map(|value| value.to_string_lossy())
                .unwrap_or_default();
            let wt = word_text.trim().to_string();
            if wt.is_empty() {
                continue;
            }
            raw_words.push((wt, rect.X, rect.Y, rect.Width, rect.Height));
        }
        // Windows OCR 的中文 Line.Text() 会在每个汉字之间插空格（"智 汇 A | OCR"），
        // 直接复制很难看；改用逐词包围盒重排：相邻词间距大于 0.25 字高才补空格
        // （实测汉字字距约 0.18 字高、词间空格约 0.36 字高），中文标点两侧不补空格。
        // OCR 常把字母 I 识别成细竖线 "|"（如 "A | OCR"），夹在字母/数字之间时还原为 I。
        let mut norm_words: Vec<String> = Vec::with_capacity(raw_words.len());
        for (idx, (raw_wt, ..)) in raw_words.iter().enumerate() {
            let mut wt = raw_wt.clone();
            if wt == "|" {
                let prev_alpha = idx
                    .checked_sub(1)
                    .and_then(|p| raw_words.get(p))
                    .and_then(|(t, ..)| t.chars().last())
                    .map(|c| c.is_ascii_alphabetic())
                    .unwrap_or(false);
                let next_alnum = raw_words
                    .get(idx + 1)
                    .and_then(|(t, ..)| t.chars().next())
                    .map(|c| c.is_ascii_alphanumeric())
                    .unwrap_or(false);
                if prev_alpha && next_alnum {
                    wt = "I".to_string();
                }
            }
            norm_words.push(wt);
        }
        let is_cjk_ideograph = |c: char| {
            matches!(
                c,
                '\u{3400}'..='\u{4DBF}' | '\u{4E00}'..='\u{9FFF}' | '\u{F900}'..='\u{FAFF}'
            )
        };
        let is_single_cjk = |text: &str| {
            let mut chars = text.chars();
            matches!((chars.next(), chars.next()), (Some(c), None) if is_cjk_ideograph(c))
        };
        let mut assembled = String::new();
        let mut prev_right = f32::NEG_INFINITY;
        let mut prev_height = 0.0f32;
        let mut prev_last = '\0';
        let mut prev2_last = '\0';
        let mut prev_single_cjk = false;
        let mut has_prev_word = false;
        for (idx, (_, rx, ry, rw, rh)) in raw_words.iter().enumerate() {
            let wx = (rx * scale_x).round().max(0.0) as i32;
            let wy = (ry * scale_y).round().max(0.0) as i32;
            let ww = (rw * scale_x).round().max(1.0) as i32;
            let wh = (rh * scale_y).round().max(1.0) as i32;
            min_x = min_x.min(wx as f32);
            min_y = min_y.min(wy as f32);
            max_x = max_x.max((wx + ww) as f32);
            max_y = max_y.max((wy + wh) as f32);
            let wt = norm_words[idx].as_str();
            let cur_first = wt.chars().next().unwrap_or('\0');
            let cur_single_cjk = is_single_cjk(wt);
            if has_prev_word {
                let max_h = prev_height.max(*rh).max(1.0);
                let gap = *rx - prev_right;
                let no_space_after = matches!(
                    prev_last,
                    '：' | ':' | '，' | ',' | '。' | '．' | '.' | '；' | ';' | '！' | '!' | '？' | '?' | '、'
                        | '（' | '(' | '【' | '[' | '《' | '“' | '"' | '—' | '-' | '/' | '|'
                );
                let no_space_before = matches!(
                    cur_first,
                    '，' | ',' | '。' | '．' | '.' | '；' | ';' | '：' | ':' | '！' | '!' | '？' | '?' | '、'
                        | '）' | ')' | '】' | ']' | '》' | '”' | '"' | '％' | '%' | '|'
                );
                // 单个汉字夹在字母/数字中间（常见于 OCR 把 "IHU2027" 误拆成 "IHU 卜2027"）时两侧都不补空格。
                let next_first_alnum = norm_words
                    .get(idx + 1)
                    .and_then(|t| t.chars().next())
                    .map(|c| c.is_ascii_alphanumeric())
                    .unwrap_or(false);
                let cjk_bridge = (prev_single_cjk
                    && prev2_last.is_ascii_alphanumeric()
                    && cur_first.is_ascii_alphanumeric())
                    || (cur_single_cjk
                        && prev_last.is_ascii_alphanumeric()
                        && next_first_alnum);
                if !(no_space_after || no_space_before || cjk_bridge) && gap > max_h * 0.25 {
                    assembled.push(' ');
                }
            }
            assembled.push_str(wt);
            prev2_last = prev_last;
            prev_last = wt.chars().last().unwrap_or('\0');
            prev_single_cjk = cur_single_cjk;
            prev_right = rx + rw;
            prev_height = *rh;
            has_prev_word = true;
            out_words.push(json!({
                "text": wt,
                "x": wx,
                "y": wy,
                "width": ww,
                "height": wh,
            }));
        }
        let assembled_text = assembled.trim().to_string();
        let text = if assembled_text.is_empty() {
            raw_text_trimmed
        } else {
            assembled_text
        };
        if text.is_empty() {
            continue;
        }
        let (lx, ly, lw, lh) = if min_x.is_finite() && max_x > min_x && max_y > min_y {
            (
                min_x.round() as i32,
                min_y.round() as i32,
                (max_x - min_x).round().max(1.0) as i32,
                (max_y - min_y).round().max(1.0) as i32,
            )
        } else {
            (0, 0, 0, 0)
        };
        out_lines.push(json!({
            "text": text,
            "x": lx,
            "y": ly,
            "width": lw,
            "height": lh,
            "words": out_words,
        }));
        text_lines.push(text);
    }
    Ok(json!({
        "text": text_lines.join("\n"),
        "lines": out_lines,
        "lineCount": out_lines.len(),
        "width": orig_w,
        "height": orig_h,
    }))
}

/// 把当前选区(含标注)做成独立置顶贴图窗口,并结束本次截屏覆盖层。
#[tauri::command]
pub async fn screenshot_overlay_pin(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    png_base64: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<Value, String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, window, png_base64, x, y, width, height);
        Err("贴图置顶仅支持 Windows 桌面端".to_string())
    }
    #[cfg(target_os = "windows")]
    {
        let _ = decode_png_base64(&png_base64)?;
        if !x.is_finite() || !y.is_finite() || !width.is_finite() || !height.is_finite() {
            return Err("贴图区域无效".to_string());
        }
        let overlay_label = window.label().to_string();
        let geom = SESSION
            .lock()
            .ok()
            .and_then(|guard| {
                guard.as_ref().and_then(|session| {
                    session
                        .shots
                        .iter()
                        .find(|shot| shot.label == overlay_label)
                        .map(|shot| {
                            (
                                shot.monitor_index,
                                shot.x,
                                shot.y,
                                shot.width,
                                shot.height,
                                shot.scale,
                            )
                        })
                })
            })
            .ok_or_else(|| "截屏会话不存在，无法创建贴图".to_string())?;
        let (monitor_index, mon_x, mon_y, mon_w, mon_h, scale) = geom;
        let rx = (x.round() as i32).clamp(0, mon_w.max(1));
        let ry = (y.round() as i32).clamp(0, mon_h.max(1));
        let pw = (width.round() as i32).clamp(8, (mon_w - rx).max(8));
        let ph = (height.round() as i32).clamp(8, (mon_h - ry).max(8));
        let px = mon_x + rx;
        let py = mon_y + ry;
        let scale = if scale.is_finite() && scale > 0.0 {
            scale
        } else {
            1.0
        };
        let seq = PIN_SEQ.fetch_add(1, Ordering::SeqCst);
        let label = format!("{PIN_LABEL_PREFIX}{seq}");
        let image_url = if png_base64.starts_with("data:") {
            png_base64.clone()
        } else {
            format!("data:image/png;base64,{png_base64}")
        };
        PIN_IMAGES
            .lock()
            .map_err(|_| "贴图状态锁异常".to_string())?
            .insert(label.clone(), image_url);

        let url = tauri::WebviewUrl::App("desktop-screenshot-pin.html".into());
        let mut builder = tauri::WebviewWindowBuilder::new(&app, label.as_str(), url)
            .title("智汇AI 贴图")
            .inner_size((pw as f64 / scale).max(1.0), (ph as f64 / scale).max(1.0))
            .position(px as f64 / scale, py as f64 / scale)
            .resizable(false)
            .maximizable(false)
            .minimizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(true)
            .decorations(false)
            .shadow(false)
            .visible(false);
        let pin_profile = app
            .path()
            .app_local_data_dir()
            .ok()
            .map(|dir| dir.join(format!("desktop-screenshot-pin-profile-{seq}")));
        if let Some(dir) = pin_profile {
            let _ = std::fs::create_dir_all(&dir);
            builder = builder.data_directory(dir);
        }
        let win = match builder.build() {
            Ok(win) => win,
            Err(err) => {
                if let Ok(mut guard) = PIN_IMAGES.lock() {
                    guard.remove(&label);
                }
                return Err(format!("创建贴图窗口失败: {err}"));
            }
        };
        let _ = win.set_position(tauri::PhysicalPosition::new(px, py));
        let _ = win.set_size(tauri::PhysicalSize::new(pw as u32, ph as u32));
        disable_round_corners(&win);
        log::info!(
            "[screenshot] 创建贴图置顶窗口 {label} (屏 {monitor_index}): pos=({px},{py}) size={pw}x{ph} scale={scale}"
        );
        close_session(&app);
        Ok(json!({"ok": true, "label": label}))
    }
}

#[tauri::command]
pub fn screenshot_pin_init(window: tauri::WebviewWindow) -> Result<Value, String> {
    let label = window.label().to_string();
    let image = PIN_IMAGES
        .lock()
        .map_err(|_| "贴图状态锁异常".to_string())?
        .get(&label)
        .cloned()
        .ok_or_else(|| "贴图画面已失效，请重新截取".to_string())?;
    Ok(json!({ "image": image }))
}

#[tauri::command]
pub fn screenshot_pin_ready(window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        show_overlay_window(&window, true);
        log::info!("[screenshot] 贴图置顶窗口已显示: {}", window.label());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
    }
    Ok(())
}

#[tauri::command]
pub fn screenshot_pin_close(window: tauri::WebviewWindow) -> Result<(), String> {
    let label = window.label().to_string();
    if let Ok(mut guard) = PIN_IMAGES.lock() {
        guard.remove(&label);
    }
    let _ = window.destroy();
    Ok(())
}

#[tauri::command]
pub fn screenshot_pin_drag(window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
        use windows::Win32::UI::Input::KeyboardAndMouse::ReleaseCapture;
        use windows::Win32::UI::WindowsAndMessaging::{
            SendMessageW, HTCAPTION, WM_NCLBUTTONDOWN,
        };
        let hwnd = window
            .hwnd()
            .map_err(|err| format!("获取贴图窗口句柄失败: {err}"))?;
        unsafe {
            let _ = ReleaseCapture();
            SendMessageW(
                HWND(hwnd.0),
                WM_NCLBUTTONDOWN,
                Some(WPARAM(HTCAPTION as usize)),
                Some(LPARAM(0)),
            );
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hover_rect_is_clipped_to_monitor_local_coords() {
        // 窗口跨到本屏内:输出本屏局部坐标
        assert_eq!(
            hover_local_rect((100, 50, 400, 300), (0, 0, 1920, 1080)),
            Some((100, 50, 400, 300))
        );
        // 窗口从左侧副屏跨进主屏(left<0):裁到主屏边缘
        assert_eq!(
            hover_local_rect((-200, 100, 500, 400), (0, 0, 1920, 1080)),
            Some((0, 100, 300, 400))
        );
        // 窗口完全不在本屏:无交集
        assert_eq!(hover_local_rect((10, 10, 100, 100), (1920, 0, 1920, 1080)), None);
        // 只有 1 像素的擦边交集视为无效
        assert_eq!(hover_local_rect((0, 0, 100, 100), (99, 0, 1920, 1080)), None);
    }

    #[test]
    fn decode_png_base64_accepts_data_url_and_rejects_empty() {
        let raw = base64::engine::general_purpose::STANDARD.encode([1u8, 2, 3, 4]);
        assert_eq!(
            decode_png_base64(&format!("data:image/png;base64,{raw}")).unwrap(),
            vec![1, 2, 3, 4]
        );
        assert_eq!(decode_png_base64(&raw).unwrap(), vec![1, 2, 3, 4]);
        assert!(decode_png_base64("  ").is_err());
    }

    #[test]
    fn decode_png_base64_rejects_garbage() {
        assert!(decode_png_base64("!!!not-base64!!!").is_err());
    }
}
