// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


//! 微信式快捷键截屏(平台独占:Windows 桌面端,2026-12-31 立)。
//!
//! 按 Alt+A(默认,可在本机「桌面操控设置」改键)或 Ctrl+Shift+S:先冻结全部显示器的当前画面,
//! 再为每块屏拉起一个铺满屏幕的置顶覆盖层窗口;用户在冻结画面上拖动框选区域,
//! 用矩形 / 椭圆 / 箭头 / 画笔 / 马赛克 / 文字标注,回车或双击把成品复制到剪贴板
//! (随后可在任意输入框 Ctrl+V 粘贴,包括主窗对话输入框),也可另存为 PNG;Esc 或右键取消。
//!
//! 复用面:`desktop_computer::capture_monitor_rgba`(同一路 WGC 采集 + 读回)、
//! `crate::clipboard_set("image")`(剪贴板写图唯一出口)、`desktop_xiaofang_settings`
//! (快捷键改键持久化)。覆盖层窗口能力只在本机 `capabilities/desktop-screenshot.json`,
//! 不向远程 origin 开放;远程网页只能经既有 `desktop_hud_action("screenshot-open")` 唤起。

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex};

use base64::Engine as _;
use serde_json::{json, Value};
use tauri::Manager;

use crate::desktop_xiaofang_settings;

/// 覆盖层窗口 label 前缀(后接显示器序号);能力文件按 `desktop-screenshot-*` 授权。
pub const OVERLAY_LABEL_PREFIX: &str = "desktop-screenshot-";
const PROFILE_DIR_PREFIX: &str = "desktop-screenshot-profile-";
/// 默认快捷键与微信 Windows 版一致(Alt+A);环境变量 `IHUI_SCREENSHOT_SHORTCUT` 可覆盖默认值。
pub const DEFAULT_SCREENSHOT_SHORTCUT: &str = "Alt+A";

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

struct Session {
    shots: Vec<Shot>,
    prev_foreground: isize,
    /// 会话建立时刻(Unix 毫秒),用于识别「覆盖层窗口被外部销毁」的失效会话。
    started_ms: u64,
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

static SESSION: Mutex<Option<Session>> = Mutex::new(None);
/// 同一次截屏只允许一个打开流程(在途采集或覆盖层已显示)。
static OPENING: AtomicBool = AtomicBool::new(false);
/// OPENING 置位时刻(Unix 毫秒):会话还没建出来(采集在途)时用它判断采集线程是否已异常消失。
static OPEN_SINCE_MS: AtomicU64 = AtomicU64::new(0);
/// 当前已注册的截屏快捷键(供设置页改键时注销旧键)。
static SHORTCUT: LazyLock<Mutex<Option<String>>> = LazyLock::new(|| Mutex::new(None));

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

/// OPENING 卡死自愈:①会话建立后覆盖层窗口被外部销毁(全部不存在,且已过宽限期);
/// ②采集线程异常消失(SESSION 一直为空且 OPENING 置位超过 15 秒)。命中则让 open() 复位重开,
/// 避免一次异常之后截屏快捷键/入口永久静默失效。
fn opening_is_stale(app: &tauri::AppHandle) -> bool {
    let now = now_ms();
    let guard = match SESSION.lock() {
        Ok(guard) => guard,
        Err(_) => return false,
    };
    match guard.as_ref() {
        Some(session) => {
            now.saturating_sub(session.started_ms) > 1_200
                && session
                    .shots
                    .iter()
                    .all(|shot| app.get_webview_window(&shot.label).is_none())
        }
        None => {
            let since = OPEN_SINCE_MS.load(Ordering::SeqCst);
            since != 0 && now.saturating_sub(since) > 15_000
        }
    }
}

/// 打开一次截屏:采集在后台线程做(避免卡住主线程),采集完成后在主线程建覆盖层窗口。
pub fn open(app: &tauri::AppHandle) -> Result<(), String> {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        return Err("截屏仅支持 Windows 桌面端".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        if OPENING.swap(true, Ordering::SeqCst) {
            if !opening_is_stale(app) {
                return Ok(());
            }
            log::warn!("[screenshot] 上次截屏会话已失效(覆盖层窗口已不在)，自动复位后重新打开");
            if let Ok(mut guard) = SESSION.lock() {
                *guard = None;
            }
            OPENING.store(false, Ordering::SeqCst);
            if OPENING.swap(true, Ordering::SeqCst) {
                return Ok(());
            }
        }
        OPEN_SINCE_MS.store(now_ms(), Ordering::SeqCst);
        FLOW_START_MS.store(now_ms(), Ordering::SeqCst);
        // 这里只做毫秒级的窗口级检查(敏感应用/隐私标题);「焦点是否在密码输入框」是跨进程
        // UI Automation 查询,实测对 WebView2 内容能卡 15 秒甚至一直不回,不能放在快捷键
        // 回调线程上串行等——挪到采集线程里与采集并行做(见 capture_and_create)。
        log::info!("[screenshot] open: 开始窗口级隐私检查");
        if let Some(reason) = crate::desktop_privacy::active_window_shield_reason() {
            log::info!("[screenshot] open: 隐私检查拦截: {reason}");
            OPENING.store(false, Ordering::SeqCst);
            return Err(format!("当前界面受隐私保护，已阻止截屏：{reason}"));
        }
        log::info!("[screenshot] open: 隐私检查通过，启动采集线程");
        let handle = app.clone();
        let spawned = std::thread::Builder::new()
            .name("ihui-screenshot-open".to_string())
            .spawn(move || {
                if let Err(err) = capture_and_create(&handle) {
                    log::warn!("[screenshot] 打开截屏失败: {err}");
                    OPENING.store(false, Ordering::SeqCst);
                    crate::auto_refresh::notify(&handle, "截屏未能打开", &err);
                }
            });
        if let Err(err) = spawned {
            OPENING.store(false, Ordering::SeqCst);
            return Err(format!("启动截屏线程失败: {err}"));
        }
        Ok(())
    }
}

#[cfg(target_os = "windows")]
fn capture_and_create(app: &tauri::AppHandle) -> Result<(), String> {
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
            started_ms: now_ms(),
        });
    }
    log::info!(
        "[screenshot] t+{}ms 全部冻结帧就绪(用时 {}ms), 开始建覆盖层窗口",
        flow_ms(),
        freeze_started.elapsed().as_millis()
    );
    let app_main = app.clone();
    app.run_on_main_thread(move || {
        if let Err(err) = create_overlay_windows(&app_main, &geoms) {
            log::warn!("[screenshot] 创建截屏覆盖层失败: {err}");
            close_session(&app_main);
            crate::auto_refresh::notify(&app_main, "截屏未能打开", &err);
        }
    })
    .map_err(|err| format!("调度覆盖层窗口失败: {err}"))?;
    Ok(())
}

#[cfg(target_os = "windows")]
fn create_overlay_windows(app: &tauri::AppHandle, geoms: &[ShotGeom]) -> Result<(), String> {
    log::info!("[screenshot] t+{}ms 开始创建 {} 个覆盖层窗口", flow_ms(), geoms.len());
    for g in geoms {
        if let Some(old) = app.get_webview_window(&g.label) {
            let _ = old.destroy();
        }
    }
    let mut created = 0usize;
    let mut last_err = String::new();
    for g in geoms {
        let css_width = (g.width as f64 / g.scale).max(1.0);
        let css_height = (g.height as f64 / g.scale).max(1.0);
        let mut builder = tauri::WebviewWindowBuilder::new(
            app,
            g.label.as_str(),
            tauri::WebviewUrl::App("desktop-screenshot.html".into()),
        )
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
        match builder.build() {
            Ok(win) => {
                created += 1;
                log::info!(
                    "[screenshot] t+{}ms 第 {} 块屏窗口 build 完成 (build 用时 {}ms)",
                    flow_ms(),
                    g.monitor_index + 1,
                    t_build.elapsed().as_millis()
                );
                let _ = win.set_position(tauri::PhysicalPosition::new(g.x, g.y));
                let _ = win.set_size(tauri::PhysicalSize::new(g.width as u32, g.height as u32));
                disable_round_corners(&win);
                #[cfg(target_os = "windows")]
                if let Ok(hwnd) = win.hwnd() {
                    let dpi = unsafe {
                        windows::Win32::UI::HiDpi::GetDpiForWindow(windows::Win32::Foundation::HWND(
                            hwnd.0,
                        ))
                    };
                    log::info!(
                        "[screenshot] t+{}ms 第 {} 块屏覆盖层窗口已建: dpi={dpi} scale={:?} inner={:?}",
                        flow_ms(),
                        g.monitor_index + 1,
                        win.scale_factor(),
                        win.inner_size()
                    );
                }
            }
            Err(err) => {
                last_err = format!("创建第 {} 块屏的截屏窗口失败: {err}", g.monitor_index + 1);
                log::warn!("[screenshot] {last_err}");
            }
        }
    }
    if created == 0 {
        return Err(if last_err.is_empty() {
            "没有创建任何截屏窗口".to_string()
        } else {
            last_err
        });
    }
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

/// 关闭全部覆盖层窗口、清掉会话并还原截屏前的前台窗口。
pub fn close_session(app: &tauri::AppHandle) {
    let session = SESSION.lock().ok().and_then(|mut guard| guard.take());
    if let Some(session) = session {
        for shot in &session.shots {
            if let Some(win) = app.get_webview_window(&shot.label) {
                let _ = win.destroy();
            }
        }
        #[cfg(target_os = "windows")]
        if session.prev_foreground != 0 {
            crate::desktop_computer::bring_window_to_front(session.prev_foreground);
        }
    }
    OPENING.store(false, Ordering::SeqCst);
    OPEN_SINCE_MS.store(0, Ordering::SeqCst);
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
        log::info!("[screenshot] t+{}ms 页面就绪，显示覆盖层", flow_ms());
        let _ = &app;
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
                .set_title("保存截图")
                .add_filter("PNG 图片", &["png"])
                .set_file_name(default_name)
                .save_file(move |path| {
                    let _ = tx.send(path.map(|p| p.to_string()));
                });
        }
        match rx.recv_timeout(std::time::Duration::from_secs(300)) {
            Ok(Some(path)) => {
                std::fs::write(&path, &bytes).map_err(|err| format!("写入截图失败: {err}"))?;
                log::info!("[screenshot] 截图已保存: {path}");
                close_session(&app);
                Ok(json!({ "saved": true }))
            }
            Ok(None) => Ok(json!({ "saved": false })),
            Err(_) => Err("等待保存位置超时".to_string()),
        }
    }
}

/// 取消截屏(Esc / 右键 / 取消按钮):关闭全部覆盖层,不写剪贴板。
#[tauri::command]
pub fn screenshot_overlay_cancel(app: tauri::AppHandle) -> Result<(), String> {
    close_session(&app);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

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
