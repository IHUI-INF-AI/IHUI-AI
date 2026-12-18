// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 右侧工作区停靠浏览器（2026-12-01）。
//
// 产品要求：内置浏览器不再默认弹独立窗口，而是作为主窗右侧工作区的一块子
// WebView2 显示；工作区顶部是页面/浏览器标签栏，浏览器内部再有自己的标签栏。
// 本模块用 Tauri unstable 多 webview 的 `Window::add_child`，把每个浏览器标签
// 挂到 **main** 窗口，按前端量出的宿位矩形摆放；不再创建第二個顶层窗口。
//
// 注意：`add_child` 内部会 `run_on_main_thread` 阻塞等待，命令必须 async；
// 本模块的写命令都是 async（或只在非主线程调用），避免死锁。

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Url, Webview, WebviewBuilder,
    WebviewUrl,
};

#[cfg(target_os = "windows")]
use windows::core::w;
#[cfg(target_os = "windows")]
use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
#[cfg(target_os = "windows")]
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
#[cfg(target_os = "windows")]
use windows::Win32::UI::Controls::{
    InitCommonControlsEx, TCITEMW, TCM_DELETEALLITEMS, TCM_GETCURSEL, TCM_INSERTITEMW,
    TCM_SETCURSEL, TCN_SELCHANGE, TCIF_TEXT, INITCOMMONCONTROLSEX, ICC_TAB_CLASSES, NMHDR,
};
#[cfg(target_os = "windows")]
use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
#[cfg(target_os = "windows")]
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DestroyWindow, FindWindowExW, GetClientRect, GetWindowLongPtrW, GetWindowRect,
    SendMessageW, SetParent, SetWindowLongPtrW, SetWindowPos, GWL_STYLE, HWND_TOP, SWP_FRAMECHANGED,
    SWP_NOACTIVATE, SWP_NOZORDER, SWP_SHOWWINDOW, WINDOW_EX_STYLE, WINDOW_STYLE, WM_NCDESTROY,
    WM_NOTIFY, WS_CAPTION, WS_CHILD, WS_CLIPCHILDREN, WS_CLIPSIBLINGS, WS_MAXIMIZEBOX,
    WS_MINIMIZEBOX, WS_POPUP, WS_SYSMENU, WS_THICKFRAME, WS_VISIBLE,
};

const DOCK_TAB_PREFIX: &str = "ihui-dock-tab-";
const DOCK_HOME: &str = "https://aizhs.top/";
const SENTINEL_HOST: &str = "browser.ihui.invalid";
const BROWSER_PROFILE_DIR: &str = "builtin-browser-profile";
/// 浏览器标签栏高度（物理像素）。宿位窗口顶部留出这条原生标签栏，
/// 子 WebView2 从它下面开始，避免网页盖住标签。
const NATIVE_TAB_H: i32 = 0;
#[cfg(target_os = "windows")]
const NATIVE_TAB_CTRL_ID: usize = 0x1D0C;

static DOCK_SEQ: AtomicU64 = AtomicU64::new(0);
/// 原生标签栏句柄：(标签 id，宿位窗口 HWND，SysTabControl32 HWND)。
/// 句柄只存 isize，避免把 HWND 塞进跨线程静态变量。
#[cfg(target_os = "windows")]
static NATIVE_TABS: Mutex<Vec<(u64, isize, isize)>> = Mutex::new(Vec::new());
/// 程序自己刷新标签控件期间置位：TCM_DELETEALLITEMS/TCM_SETCURSEL 也可能
/// 触发 TCN_SELCHANGE，若不屏蔽就会「选择变化→switch_tab→emit→再刷新」自激。
#[cfg(target_os = "windows")]
static NATIVE_TAB_REFRESHING: AtomicBool = AtomicBool::new(false);
/// 合并刷新请求：布局回执与标题回执可能高频触发，只保留一次待执行刷新。
#[cfg(target_os = "windows")]
static NATIVE_TABSTRIP_PENDING: AtomicBool = AtomicBool::new(false);
static TITLE_REFRESH_SEQ: AtomicU64 = AtomicU64::new(0);

/// 恢复/建窗时的默认宿位；前端挂载后会立刻用真实 `getBoundingClientRect` 覆盖。
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DockTab {
    id: u64,
    url: String,
    title: String,
    active: bool,
}

#[derive(Default)]
struct DockState {
    next_id: u64,
    open: bool,
    /// 前端工作区是否已经把宿位铺出来。AI 先发起导航时前端可能还没打开
    /// 工作区，这时只建会话、不显示，等 `embedded_browser_dock_bounds`
    /// 带着真实矩形到达后再显示，避免页面先浮在首页右侧。
    visible: bool,
    picked: bool,
    rect: Option<DockRect>,
    tabs: Vec<DockTab>,
    active: Option<u64>,
}

/// 停靠浏览器会话。所有标签都是 main 窗口的子 webview；`open=false` 只表示
/// 当前被工作区切走（webview 隐藏、页面状态保留），不是销毁。
pub struct DockManager {
    state: Mutex<DockState>,
    /// 建窗串行化：前端轮询/布局变化可能并发调 open，不能同时 add_child 同一标签。
    opening: Mutex<()>,
}

impl Default for DockManager {
    fn default() -> Self {
        Self {
            state: Mutex::new(DockState::default()),
            opening: Mutex::new(()),
        }
    }
}

fn state(app: &AppHandle) -> std::sync::MutexGuard<'_, DockState> {
    app.state::<DockManager>()
        .inner()
        .state
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn opening(app: &AppHandle) -> std::sync::MutexGuard<'_, ()> {
    app.state::<DockManager>()
        .inner()
        .opening
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn tab_label(id: u64) -> String {
    format!("{DOCK_TAB_PREFIX}{id}")
}

/// 每个标签一个无边框子窗口作宿位。Tauri 的 `Window::add_child` 在**已经带
/// webview 的 main 窗口**上会返回 `0x8007139F`（parent 资源状态不对）；先建一个
/// 纯 Window 宿位、再把 webview 作为它的子级，才能真嵌进主窗。
fn host_label(id: u64) -> String {
    format!("ihui-dock-host-{id}")
}

fn new_token() -> String {
    let n = DOCK_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
    let t = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("dock-{n:x}-{t:x}")
}

fn browser_data_dir(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?.join(BROWSER_PROFILE_DIR);
    match std::fs::create_dir_all(&dir) {
        Ok(()) => Some(dir),
        Err(e) => {
            log::warn!("[embedded-browser-dock] 创建 profile 目录失败: {e}");
            None
        }
    }
}

fn in_window(app: &AppHandle) -> Result<tauri::Window, String> {
    app.get_window("main")
        .ok_or_else(|| "主窗口未就绪".to_string())
}

fn default_rect(app: &AppHandle) -> DockRect {
    let win = in_window(app).ok();
    let (mut w, mut h) = (1320.0_f64, 820.0_f64);
    if let Some(win) = win {
        if let (Ok(size), Ok(scale)) = (win.inner_size(), win.scale_factor()) {
            if scale > 0.0 {
                w = size.width as f64 / scale;
                h = size.height as f64 / scale;
                if w < 320.0 || h < 240.0 {
                    w = 1320.0;
                    h = 820.0;
                }
            }
        }
    }
    // 右侧工作区：远程前端已自带地址栏/标签行，原生页从 40% 起点铺到右边，
    // 顶部让出地址栏 + 浏览器标签行约 108 CSS px。
    let x = (w * 0.40).max(12.0);
    let width = (w - x).max(320.0);
    let y = 108.0_f64.min((h * 0.22).max(56.0));
    let height = (h - y).max(320.0);
    DockRect { x, y, width, height }
}

fn rect_of(app: &AppHandle) -> DockRect {
    let s = state(app);
    s.rect.unwrap_or_else(|| default_rect(app))
}

fn clamp_rect(mut rect: DockRect, app: &AppHandle) -> DockRect {
    if let Ok(win) = in_window(app) {
        // 主窗最小化时 inner_size() 只剩标题栏尺寸，拿它做上限会把停靠面板
        // 压成 80px。最小化/尺寸异常时不夹取，恢复后由前端重报 rect。
        if win.is_minimized().unwrap_or(false) {
            return rect;
        }
        if let (Ok(size), Ok(scale)) = (win.inner_size(), win.scale_factor()) {
            if scale > 0.0 {
                let max_w = size.width as f64 / scale;
                let max_h = size.height as f64 / scale;
                if max_w >= 320.0 && max_h >= 240.0 {
                    rect.x = rect.x.max(0.0);
                    rect.y = rect.y.max(0.0);
                    rect.width = rect.width.clamp(80.0, (max_w - rect.x).max(80.0));
                    rect.height = rect.height.clamp(80.0, (max_h - rect.y).max(80.0));
                }
            }
        }
    }
    rect
}

fn set_bounds(app: &AppHandle, id: u64, rect: DockRect) {
    let visible = state(app).visible;
    if let Some(host) = app.get_window(&host_label(id)) {
        place_host(app, &host, rect);
        // 宿位是否显示由工作区状态决定：AI 先导航、前端还没打开工作区时
        // 必须保持隐藏，等前端量出真实宿位后再显示。
        if visible {
            let _ = host.show();
        } else {
            let _ = host.hide();
        }
    }
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        // 远程前端已自带地址栏/标签行，不再给原生标签栏留高度。
        // 子 WebView 必须用物理像素：rect 是 CSS/逻辑像素，150% 缩放下直接当
        // PhysicalSize 会让页面只剩面板 2/3 宽。
        let scale = in_window(app)
            .ok()
            .and_then(|w| w.scale_factor().ok())
            .filter(|s| *s > 0.0)
            .unwrap_or(1.0);
        let content_w = (rect.width * scale).round() as u32;
        let content_h = ((rect.height * scale) - NATIVE_TAB_H as f64).max(80.0).round() as u32;
        let _ = wv.set_position(PhysicalPosition::new(0, NATIVE_TAB_H));
        let _ = wv.set_size(PhysicalSize::new(content_w.max(1), content_h.max(1)));
        // 宿位隐藏时子 webview 也一并隐藏，避免它单独留在主窗上。
        if visible {
            let _ = wv.show();
        } else {
            let _ = wv.hide();
        }
    }
    schedule_native_tabstrip(app);
}

/// 把宿位窗口真正变成主窗口的 **WS_CHILD 子窗口**（2026-12-03）。
///
/// 旧实现走 `SetParent(None)` + `GWLP_HWNDPARENT`，得到的是 owner 顶层窗：
/// 只是刚好覆盖在工作区位置，主窗移动不跟随、外框还会越出主窗，实际仍是
/// 一个浮窗。这里改成：
/// 1. 清掉 `WS_POPUP`/标题栏/可缩放等顶层样式，补 `WS_CHILD`；
/// 2. `SetParent(host, main)`，子窗坐标改为主窗客户区坐标；
/// 3. `SetWindowPos` 用物理像素定位到前端量出的矩形。
/// 子窗随主窗移动/最小化自动跟随，前端只需要在布局变化时重报矩形。
#[cfg(target_os = "windows")]
fn place_host(app: &AppHandle, host: &tauri::Window, rect: DockRect) {
    let Ok(main) = in_window(app) else { return };
    let (Ok(main_hwnd), Ok(host_hwnd), Ok(scale)) =
        (main.hwnd(), host.hwnd(), main.scale_factor())
    else {
        return;
    };
    if scale <= 0.0 {
        return;
    }
    let style = unsafe { GetWindowLongPtrW(host_hwnd, GWL_STYLE) };
    let top_level_bits = WS_POPUP.0 as isize
        | WS_CAPTION.0 as isize
        | WS_THICKFRAME.0 as isize
        | WS_SYSMENU.0 as isize
        | WS_MINIMIZEBOX.0 as isize
        | WS_MAXIMIZEBOX.0 as isize;
    let child_style = (style & !top_level_bits)
        | WS_CHILD.0 as isize
        | WS_CLIPSIBLINGS.0 as isize
        | WS_CLIPCHILDREN.0 as isize;
    unsafe {
        SetWindowLongPtrW(host_hwnd, GWL_STYLE, child_style);
        let _ = SetParent(host_hwnd, Some(main_hwnd));
    }
    let w = (rect.width * scale).round().max(1.0) as i32;
    let h = (rect.height * scale).round().max(1.0) as i32;
    unsafe {
        let _ = SetWindowPos(
            host_hwnd,
            Some(HWND_TOP),
            (rect.x * scale).round() as i32,
            (rect.y * scale).round() as i32,
            w,
            h,
            SWP_NOACTIVATE | SWP_FRAMECHANGED,
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn place_host(app: &AppHandle, host: &tauri::Window, rect: DockRect) {
    let Ok(main) = in_window(app) else { return };
    let scale = main.scale_factor().unwrap_or(1.0);
    let origin = main.outer_position().unwrap_or(PhysicalPosition::new(0, 0));
    let x = origin.x + (rect.x * scale).round() as i32;
    let y = origin.y + (rect.y * scale).round() as i32;
    let _ = host.set_position(PhysicalPosition::new(x, y));
    let _ = host.set_size(PhysicalSize::new(
        (rect.width * scale).round().max(1.0) as u32,
        (rect.height * scale).round().max(1.0) as u32,
    ));
}

fn apply_rect_to_all(app: &AppHandle, rect: DockRect) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        set_bounds(app, id, rect);
    }
}

fn views(app: &AppHandle) -> Vec<DockTab> {
    let s = state(app);
    s.tabs
        .iter()
        .map(|t| DockTab {
            id: t.id,
            url: t.url.clone(),
            title: t.title.clone(),
            active: s.active == Some(t.id),
        })
        .collect()
}

fn emit_tabs(app: &AppHandle) {
    let tabs = views(app);
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-tabs",
        json!({ "tabs": tabs }),
    );
    schedule_native_tabstrip(app);
}

// ==================== 原生标签栏（Win32 SysTabControl32） ====================
//
// 远程站点前端不一定部署 dock 模式；不能指望前端一定画出浏览器标签栏。
// 宿位窗口顶部直接放一条原生 Win32 Tab 控件，标签始终在右侧工作区顶部可见，
// 点击标签由 Rust 切换对应子 WebView；网页内容从标签栏下方开始。

#[cfg(target_os = "windows")]
fn schedule_native_tabstrip(app: &AppHandle) {
    if NATIVE_TABSTRIP_PENDING.swap(true, Ordering::AcqRel) {
        return;
    }
    let runner = app.clone();
    let inner = app.clone();
    let _ = runner.run_on_main_thread(move || unsafe {
        NATIVE_TABSTRIP_PENDING.store(false, Ordering::Release);
        refresh_native_tabstrip(&inner);
    });
}

#[cfg(not(target_os = "windows"))]
fn schedule_native_tabstrip(_app: &AppHandle) {}

#[cfg(target_os = "windows")]
unsafe fn ensure_common_controls() {
    let icc = INITCOMMONCONTROLSEX {
        dwSize: std::mem::size_of::<INITCOMMONCONTROLSEX>() as u32,
        dwICC: ICC_TAB_CLASSES,
    };
    let _ = InitCommonControlsEx(&icc);
}

#[cfg(target_os = "windows")]
unsafe fn native_tab_control_for_host(host: isize) -> Option<isize> {
    let list = NATIVE_TABS.lock().ok()?;
    list.iter()
        .find(|(_, h, _)| *h == host)
        .map(|(_, _, c)| *c)
}

/// 用 Win32 直接把宿位内的原生标签栏与 WebView 子窗切成上下两块。
///
/// 不依赖 WebView2 的兄弟窗口 z-order：WebView2 的合成表面通常盖住普通
/// GDI 子控件，标签栏和网页一旦重叠就永远看不到标签。唯一可靠做法是让
/// WebView 从 32px 标签栏下方开始，两者不重叠。
#[cfg(target_os = "windows")]
unsafe fn layout_native_host(host_h: isize) {
    let host = HWND(host_h as *mut _);
    let mut client = Default::default();
    if GetClientRect(host, &mut client).is_err() {
        return;
    }
    let width = (client.right - client.left).max(1);
    let height = (client.bottom - client.top).max(1);
    if let Some(ctrl_h) = native_tab_control_for_host(host_h) {
        let ctrl = HWND(ctrl_h as *mut _);
        let mut tr = Default::default();
        let _ = GetWindowRect(ctrl, &mut tr);
        if tr.right - tr.left != width || tr.bottom - tr.top != NATIVE_TAB_H {
            let _ = SetWindowPos(
                ctrl,
                Some(HWND(std::ptr::null_mut())),
                0,
                0,
                width,
                NATIVE_TAB_H,
                SWP_NOACTIVATE | SWP_SHOWWINDOW,
            );
        }
    }
    // WRY 的 webview 宿主类名固定为 WRY_WEBVIEW，且是宿位窗口的直接子窗。
    if let Ok(wv) = FindWindowExW(Some(host), None, w!("WRY_WEBVIEW"), None) {
        let desired_h = (height - NATIVE_TAB_H).max(1);
        let mut wr = Default::default();
        let _ = GetWindowRect(wv, &mut wr);
        // 只在尺寸不一致时动窗口：WebView2 页面 resize 会回传前端，前端再报
        // 布局，若每次刷新都 SetWindowPos 就是自激死循环（曾把 C 盘日志写满）。
        if wr.right - wr.left != width || wr.bottom - wr.top != desired_h {
            let _ = SetWindowPos(
                wv,
                None,
                0,
                NATIVE_TAB_H,
                width,
                desired_h,
                SWP_NOACTIVATE | SWP_NOZORDER,
            );
        }
    }
}

/// 在当前宿位窗口顶部创建/更新 SysTabControl32；必须主线程调用。
#[cfg(target_os = "windows")]
unsafe fn refresh_native_tabstrip(app: &AppHandle) {
    // 远程前端已经渲染「浏览器标签页」行，原生 SysTabControl32 是重复的第二层。
    // 高度置 0 时把历史控件全部销毁并直接返回，页面由子 WebView 铺满。
    if NATIVE_TAB_H <= 0 {
        if let Ok(mut list) = NATIVE_TABS.lock() {
            for (_id, _host, ctrl) in list.drain(..) {
                let _ = DestroyWindow(HWND(ctrl as *mut _));
            }
        }
        return;
    }
    ensure_common_controls();
    let tabs = views(app);
    let active = active_id(app);

    // 清掉已经关闭的宿位，避免静态表越积越大。
    {
        if let Ok(mut list) = NATIVE_TABS.lock() {
            list.retain(|(id, _host, ctrl)| {
                if app.get_window(&host_label(*id)).is_none() {
                    let _ = DestroyWindow(HWND(*ctrl as *mut _));
                    false
                } else {
                    true
                }
            });
        }
    }

    for tab in &tabs {
        let Some(host) = app.get_window(&host_label(tab.id)) else {
            continue;
        };
        let Ok(hwnd) = host.hwnd() else {
            continue;
        };
        let host_h = hwnd.0 as isize;
        let ctrl_h = {
            let existing = native_tab_control_for_host(host_h);
            if let Some(c) = existing {
                c
            } else {
                let mut client = Default::default();
                let _ = GetClientRect(hwnd, &mut client);
                let width = (client.right - client.left).max(1);
                let module = match GetModuleHandleW(None) {
                    Ok(m) => m,
                    Err(_) => continue,
                };
                let ctrl = match CreateWindowExW(
                    WINDOW_EX_STYLE(0),
                    w!("SysTabControl32"),
                    w!(""),
                    WINDOW_STYLE(
                        WS_CHILD.0 | WS_VISIBLE.0 | WS_CLIPSIBLINGS.0 | WS_CLIPCHILDREN.0,
                    ),
                    0,
                    0,
                    width,
                    NATIVE_TAB_H,
                    Some(hwnd),
                    None,
                    Some(HINSTANCE(module.0)),
                    None,
                ) {
                    Ok(c) => c,
                    Err(e) => {
                        log::warn!("[embedded-browser-dock] 创建原生标签栏失败: {e}");
                        continue;
                    }
                };
                let data = Box::into_raw(Box::new(app.clone())) as usize;
                let _ = SetWindowSubclass(
                    hwnd,
                    Some(native_tab_subclass),
                    NATIVE_TAB_CTRL_ID,
                    data,
                );
                let c = ctrl.0 as isize;
                if let Ok(mut list) = NATIVE_TABS.lock() {
                    list.push((tab.id, host_h, c));
                }
                c
            }
        };
        let ctrl = HWND(ctrl_h as *mut _);
        let mut client = Default::default();
        let _ = GetClientRect(hwnd, &mut client);
        let width = (client.right - client.left).max(1);
        let _ = SetWindowPos(
            ctrl,
            None,
            0,
            0,
            width,
            NATIVE_TAB_H,
            SWP_NOZORDER | SWP_NOACTIVATE,
        );
        // 下面整段是程序更新标签，控件可能因此发 TCN_SELCHANGE；先置守卫，
        // 让子类过程直接放行、不再回调 switch_tab，避免自激刷新。
        NATIVE_TAB_REFRESHING.store(true, Ordering::Release);
        let _ = SendMessageW(ctrl, TCM_DELETEALLITEMS, Some(WPARAM(0)), Some(LPARAM(0)));
        for (idx, t) in tabs.iter().enumerate() {
            let mut title = if t.title.trim().is_empty() {
                t.url.clone()
            } else {
                t.title.clone()
            };
            if title == DOCK_HOME {
                title = "首页".to_string();
            }
            if title.chars().count() > 28 {
                title = title.chars().take(28).collect::<String>() + "…";
            }
            let mut text: Vec<u16> = title.encode_utf16().collect();
            text.push(0);
            let mut item = TCITEMW::default();
            item.mask = TCIF_TEXT;
            item.pszText = windows::core::PWSTR(text.as_mut_ptr());
            item.cchTextMax = (text.len().saturating_sub(1)) as i32;
            let _ = SendMessageW(
                ctrl,
                TCM_INSERTITEMW,
                Some(WPARAM(idx)),
                Some(LPARAM(&item as *const _ as isize)),
            );
        }
        let active_idx = tabs
            .iter()
            .position(|t| Some(t.id) == active)
            .unwrap_or(0);
        let _ = SendMessageW(
            ctrl,
            TCM_SETCURSEL,
            Some(WPARAM(active_idx)),
            Some(LPARAM(0)),
        );
        NATIVE_TAB_REFRESHING.store(false, Ordering::Release);
        layout_native_host(host_h);
    }
}

#[cfg(target_os = "windows")]
unsafe extern "system" fn native_tab_subclass(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _uid: usize,
    data: usize,
) -> LRESULT {
    if msg == WM_NCDESTROY {
        let _ = RemoveWindowSubclass(hwnd, Some(native_tab_subclass), NATIVE_TAB_CTRL_ID);
        if data != 0 {
            drop(Box::from_raw(data as *mut AppHandle));
        }
        return DefSubclassProc(hwnd, msg, wparam, lparam);
    }
    if msg == WM_NOTIFY && lparam.0 != 0 {
        if NATIVE_TAB_REFRESHING.load(Ordering::Acquire) {
            return DefSubclassProc(hwnd, msg, wparam, lparam);
        }
        let hdr = &*(lparam.0 as *const NMHDR);
        if hdr.code == TCN_SELCHANGE {
            if let Some(ctrl) = native_tab_control_for_host(hwnd.0 as isize) {
                let idx = SendMessageW(
                    HWND(ctrl as *mut _),
                    TCM_GETCURSEL,
                    Some(WPARAM(0)),
                    Some(LPARAM(0)),
                )
                .0;
                if idx >= 0 {
                    let app = &*(data as *const AppHandle);
                    let id = state(app)
                        .tabs
                        .get(idx as usize)
                        .map(|t| t.id);
                    if let Some(id) = id {
                        if active_id(app) != Some(id) {
                            let _ = switch_tab(app, id);
                        }
                    }
                }
            }
        }
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

fn emit_open_request(app: &AppHandle, url: &str) {
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-open-request",
        json!({ "url": url }),
    );
}

fn update_tab(app: &AppHandle, id: u64, url: Option<String>, title: Option<String>) {
    let changed = {
        let mut s = state(app);
        if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
            let mut changed = false;
            if let Some(url) = url {
                if t.url != url {
                    t.url = url;
                    changed = true;
                }
            }
            if let Some(title) = title {
                if !title.is_empty() && t.title != title {
                    t.title = title;
                    changed = true;
                }
            }
            changed
        } else {
            false
        }
    };
    if changed {
        emit_tabs(app);
    }
}

fn refresh_title(app: &AppHandle, id: u64) {
    let Some(wv) = app.get_webview(&tab_label(id)) else {
        return;
    };
    let app = app.clone();
    let seq = TITLE_REFRESH_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
    let _ = wv.eval_with_callback("document.title", move |raw| {
        // 只让最新一次标题刷新落地，旧页面/旧重定向的回调不能覆盖新标题。
        if TITLE_REFRESH_SEQ.load(Ordering::Acquire) != seq {
            return;
        }
        let title = serde_json::from_str::<String>(&raw).unwrap_or_else(|_| {
            raw.trim_matches('"').trim().to_string()
        });
        if title.is_empty() {
            return;
        }
        update_tab(&app, id, None, Some(title.clone()));
        let url = {
            let s = state(&app);
            s.tabs
                .iter()
                .find(|t| t.id == id)
                .map(|t| t.url.clone())
                .unwrap_or_default()
        };
        crate::browser_store::record_visit(&app, &url, &title);
    });
}

fn pick_script(token: &str) -> String {
    let token = serde_json::to_string(token).unwrap_or_else(|_| "\"\"".to_string());
    format!(
        r#"(() => {{
  if (window.__IHUI_DOCK_PICK_READY) return;
  window.__IHUI_DOCK_PICK_READY = true;
  var token = {token};
  var started = false;
  function payload(el) {{
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : {{left:0,top:0,width:0,height:0}};
    return {{
      tag: String(el.tagName || '').toLowerCase(),
      id: String(el.id || ''),
      cls: String((el.className && typeof el.className === 'string') ? el.className.slice(0, 160) : ''),
      text: String((el.innerText || el.textContent || '').trim().slice(0, 180)),
      x: Math.round(r.left), y: Math.round(r.top),
      w: Math.round(r.width), h: Math.round(r.height),
      url: location.href
    }};
  }}
  function onClick(ev) {{
    if (!started) return;
    var el = ev.target;
    if (!el || !el.tagName) return;
    ev.preventDefault();
    ev.stopPropagation();
    var data = payload(el);
    location.href = 'https://{SENTINEL_HOST}/picked?d=' + encodeURIComponent(JSON.stringify(data)) + '&t=' + encodeURIComponent(token);
  }}
  window.__ihuiDockPickStart = function() {{
    if (started) return;
    started = true;
    document.addEventListener('click', onClick, true);
  }};
  window.__ihuiDockPickStop = function() {{
    started = false;
    document.removeEventListener('click', onClick, true);
  }};
}})();"#
    )
}

fn is_pick_navigation(url: &Url, token: &str) -> Option<String> {
    if url.host_str() != Some(SENTINEL_HOST) || url.path() != "/picked" {
        return None;
    }
    let mut data = None;
    let mut got_token = None;
    for (k, v) in url.query_pairs() {
        if k == "d" {
            data = Some(v.to_string());
        } else if k == "t" {
            got_token = Some(v.to_string());
        }
    }
    if got_token.as_deref() != Some(token) {
        return None;
    }
    data
}

/// 建一个主窗口子 webview，返回标签 id。
fn create_tab(app: &AppHandle, url: Url, rect: DockRect) -> Result<u64, String> {
    let id = {
        let mut s = state(app);
        s.next_id += 1;
        s.next_id
    };
    let label = tab_label(id);
    let host_label = host_label(id);
    if let Some(old) = app.get_webview(&label) {
        let _ = old.close();
    }
    if let Some(old) = app.get_window(&host_label) {
        let _ = old.close();
    }
    let host = tauri::WindowBuilder::new(app, host_label.clone())
        .decorations(false)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        // 先隐藏建窗：AI 可能在前端工作区还没展开时就调用导航，这时不能
        // 让宿位以默认矩形先浮在首页上；等前端报来真实矩形再 show。
        .visible(false)
        .position(0.0, 0.0)
        .inner_size(rect.width, rect.height)
        .build()
        .map_err(|e| format!("创建右侧浏览器宿位失败: {e}"))?;
    place_host(app, &host, rect);
    let token = new_token();
    let app_nav = app.clone();
    let app_load = app.clone();
    let token_nav = token.clone();
    let mut builder = WebviewBuilder::new(label.clone(), WebviewUrl::External(url.clone()))
        .user_agent(crate::embedded_browser::CHROME_UA)
        .additional_browser_args(crate::embedded_browser::WEBVIEW2_BROWSER_ARGS)
        .initialization_script(pick_script(&token))
        .on_navigation(move |u| {
            if let Some(data) = is_pick_navigation(u, &token_nav) {
                let _ = app_nav.emit_to(
                    "main",
                    "embedded-browser://element-picked",
                    data,
                );
                return false;
            }
            true
        })
        .on_page_load(move |wv, payload| {
            let url = payload.url().to_string();
            let app = app_load.clone();
            update_tab(&app, id, Some(url.clone()), None);
            if matches!(payload.event(), PageLoadEvent::Finished) {
                crate::browser_store::record_visit(&app, &url, &url);
                refresh_title(&app, id);
            }
            // 首次 add_child 后页面的 CoreWebView2 才真正就绪；这里不重复建 webview。
            let _ = wv;
        });
    // 每个标签独立 WebView2 数据目录：主窗已占用默认 profile，子 webview 再用同一
    // 目录会报 0x8007139F（用户数据文件夹被另一个浏览器实例锁住）；pid+tab 唯一目录
    // 可让每次启动/每个标签都拿到干净环境，避免旧 msedgewebview2 残留锁。
    if let Some(base) = browser_data_dir(app) {
        let dir = base.join(format!("tab-{}-{id}", std::process::id()));
        builder = builder.data_directory(dir);
    }
    // 先把标签行放进去，再 add_child：page_load 回调可能在 add_child 返回前就来，
    // 那时如果会话里还没有这一行，URL/标题更新会被丢掉，标签栏只能停在初始 URL。
    {
        let mut s = state(app);
        s.tabs.retain(|t| t.id != id);
        s.tabs.push(DockTab {
            id,
            url: url.to_string(),
            title: url.to_string(),
            active: false,
        });
        s.active = Some(id);
    }
    let scale = in_window(app)
        .ok()
        .and_then(|w| w.scale_factor().ok())
        .filter(|s| *s > 0.0)
        .unwrap_or(1.0);
    log::info!(
        "[embedded-browser-dock] add_child id={id} rect=({:.0},{:.0},{:.0},{:.0}) scale={scale} url={url}",
        rect.x, rect.y, rect.width, rect.height
    );
    match host.add_child(
        builder,
        PhysicalPosition::new(0, NATIVE_TAB_H),
        PhysicalSize::new(
            (rect.width * scale).round().max(1.0) as u32,
            (((rect.height * scale) - NATIVE_TAB_H as f64).max(80.0)).round() as u32,
        ),
    ) {
        Ok(wv) => {
            if let (Ok(pos), Ok(size)) = (wv.position(), wv.size()) {
                log::info!(
                    "[embedded-browser-dock] add_child ok id={id} pos=({:.0},{:.0}) size=({:.0},{:.0})",
                    pos.x, pos.y, size.width, size.height
                );
            }
            let _ = wv.hide();
            schedule_native_tabstrip(app);
        }
        Err(e) => {
            let mut s = state(app);
            s.tabs.retain(|t| t.id != id);
            if s.active == Some(id) {
                s.active = s.tabs.last().map(|t| t.id);
            }
            let _ = host.close();
            return Err(format!("创建右侧浏览器标签失败: {e}"));
        }
    }

    // add_child 不会自动加载 Builder 里的 URL，显式导航一次（与独立窗同一条实测结论）。
    if let Some(wv) = app.get_webview(&label) {
        if let Err(e) = wv.navigate(url.clone()) {
            log::warn!("[embedded-browser-dock] 标签 {id} 首次导航失败: {e}");
        }
    }
    if state(app).visible {
        show_only(app, id);
    } else {
        hide_all(app);
    }
    Ok(id)
}

fn show_only(app: &AppHandle, id: u64) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for tab_id in ids {
        if let Some(host) = app.get_window(&host_label(tab_id)) {
            if tab_id == id {
                let _ = host.show();
            } else {
                let _ = host.hide();
            }
        }
        if let Some(wv) = app.get_webview(&tab_label(tab_id)) {
            if tab_id == id {
                let _ = wv.show();
            } else {
                let _ = wv.hide();
            }
        }
    }
}

/// 工作区还没展开时把全部停靠层藏起来（会话、标签、页面状态都保留）。
fn hide_all(app: &AppHandle) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for tab_id in ids {
        if let Some(host) = app.get_window(&host_label(tab_id)) {
            let _ = host.hide();
        }
        if let Some(wv) = app.get_webview(&tab_label(tab_id)) {
            let _ = wv.hide();
        }
    }
}

fn ensure_open(app: &AppHandle, url: Url, rect: Option<DockRect>, announce: bool) -> Result<(), String> {
    let _guard = opening(app);
    let frontend_rect = rect.is_some();
    let rect = clamp_rect(rect.unwrap_or_else(|| rect_of(app)), app);
    {
        let mut s = state(app);
        s.rect = Some(rect);
        // 只有前端真的把工作区宿位量出来（或此前已经量过）才显示。
        s.visible = s.visible || frontend_rect;
    }
    let already_active = {
        let mut s = state(app);
        s.rect = Some(rect);
        if s.open {
            if let Some(active) = s.active {
                if let Some(t) = s.tabs.iter_mut().find(|t| t.id == active) {
                    if t.url != url.as_str() {
                        if let Some(wv) = app.get_webview(&tab_label(active)) {
                            let _ = wv.navigate(url.clone());
                            t.url = url.to_string();
                        }
                    }
                }
                Some(active)
            } else {
                None
            }
        } else {
            None
        }
    };
    if let Some(active) = already_active {
        if state(app).visible {
            show_only(app, active);
        } else {
            hide_all(app);
        }
        return Ok(());
    }

    let existing = {
        let s = state(app);
        s.active.filter(|id| s.tabs.iter().any(|t| t.id == *id))
    };
    if let Some(id) = existing {
        {
            let mut s = state(app);
            s.open = true;
            s.rect = Some(rect);
            s.active = Some(id);
            if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
                if t.url != url.as_str() {
                    if let Some(wv) = app.get_webview(&tab_label(id)) {
                        let _ = wv.navigate(url.clone());
                        t.url = url.to_string();
                    }
                }
            }
        }
        apply_rect_to_all(app, rect);
        if state(app).visible {
            show_only(app, id);
        } else {
            hide_all(app);
        }
        emit_tabs(app);
        if announce {
            emit_open_request(app, url.as_str());
        }
        return Ok(());
    }

    let id = create_tab(app, url.clone(), rect)?;
    {
        let mut s = state(app);
        s.open = true;
        s.rect = Some(rect);
        s.active = Some(id);
    }
    apply_rect_to_all(app, rect);
    if state(app).visible {
        show_only(app, id);
    } else {
        hide_all(app);
    }
    emit_tabs(app);
    if announce {
        emit_open_request(app, url.as_str());
    }
    Ok(())
}

/// AI 侧入口：默认打开/复用到右侧停靠层。`announce=true` 时发事件让前端把
/// 工作区「浏览器」Tab 自动展开；如果面板已开，前端会复用同一个 docked Tab。
pub async fn open_default(app: AppHandle, url: String) -> Result<Value, String> {
    if !crate::embedded_browser::is_browsable_url(&url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    ensure_open(&app, parsed, None, true)?;
    Ok(state_json(&app))
}

pub fn is_open(app: &AppHandle) -> bool {
    let s = state(app);
    s.open
}

pub fn has_tabs(app: &AppHandle) -> bool {
    let s = state(app);
    !s.tabs.is_empty()
}

pub fn tab_id_at(app: &AppHandle, index: usize) -> Option<u64> {
    let s = state(app);
    s.tabs.get(index).map(|t| t.id)
}

pub fn tab_ids(app: &AppHandle) -> Vec<u64> {
    let s = state(app);
    s.tabs.iter().map(|t| t.id).collect()
}

pub fn active_webview(app: &AppHandle) -> Option<Webview> {
    let id = active_id(app)?;
    app.get_webview(&tab_label(id))
}

fn active_id(app: &AppHandle) -> Option<u64> {
    let s = state(app);
    s.active
}

pub fn current_url(app: &AppHandle) -> Option<String> {
    let s = state(app);
    s.active
        .and_then(|id| s.tabs.iter().find(|t| t.id == id))
        .map(|t| t.url.clone())
}

pub fn state_json(app: &AppHandle) -> Value {
    let s = state(app);
    let tabs = s
        .tabs
        .iter()
        .map(|t| {
            json!({
                "id": t.id,
                "url": t.url,
                "title": t.title,
                "active": s.active == Some(t.id),
            })
        })
        .collect::<Vec<_>>();
    let url = s
        .active
        .and_then(|id| s.tabs.iter().find(|t| t.id == id))
        .map(|t| t.url.clone());
    json!({
        "open": s.open,
        "url": url,
        "tabs": tabs,
        "active": s.active,
        "degraded": false,
        "docked": true,
    })
}

pub fn navigate_active(app: &AppHandle, url: &str) -> Result<(), String> {
    if !crate::embedded_browser::is_browsable_url(url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let id = {
        let s = state(app);
        s.active
            .ok_or_else(|| "右侧浏览器没有活动标签".to_string())?
    };
    let wv = app
        .get_webview(&tab_label(id))
        .ok_or_else(|| "右侧浏览器标签 webview 不存在".to_string())?;
    wv.navigate(parsed.clone())
        .map_err(|e| format!("导航失败: {e}"))?;
    update_tab(app, id, Some(parsed.to_string()), None);
    Ok(())
}

pub fn eval_active(app: &AppHandle, js: &str) -> Result<(), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    wv.eval(js).map_err(|e| format!("执行脚本失败: {e}"))
}

pub fn eval_active_stop(app: &AppHandle) -> Result<(), String> {
    eval_active(app, "window.stop();")
}

pub fn back_active(app: &AppHandle) -> Result<(), String> {
    eval_active(app, "history.back();")
}

pub fn forward_active(app: &AppHandle) -> Result<(), String> {
    eval_active(app, "history.forward();")
}

pub fn reload_active(app: &AppHandle) -> Result<(), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    wv.reload().map_err(|e| format!("刷新失败: {e}"))
}

pub fn home_active(app: &AppHandle) -> Result<(), String> {
    navigate_active(app, DOCK_HOME)
}

pub fn new_tab(app: &AppHandle, url: Option<String>) -> Result<Value, String> {
    let target = url.clone().unwrap_or_else(|| DOCK_HOME.to_string());
    if !crate::embedded_browser::is_browsable_url(&target) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = target
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let was_open = is_open(app);
    let _guard = opening(app);
    let rect = clamp_rect(rect_of(app), app);
    let id = create_tab(app, parsed, rect)?;
    {
        let mut s = state(app);
        s.open = true;
        s.rect = Some(rect);
        s.active = Some(id);
    }
    if state(app).visible {
        show_only(app, id);
    } else {
        hide_all(app);
    }
    emit_tabs(app);
    if !was_open {
        emit_open_request(app, &target);
    }
    Ok(state_json(app))
}

pub fn switch_tab(app: &AppHandle, id: u64) -> Result<(), String> {
    {
        let mut s = state(app);
        if !s.tabs.iter().any(|t| t.id == id) {
            return Err(format!("标签 {id} 不存在"));
        }
        s.active = Some(id);
        s.open = true;
    }
    apply_rect_to_all(app, rect_of(app));
    if state(app).visible {
        show_only(app, id);
    } else {
        hide_all(app);
    }
    emit_tabs(app);
    Ok(())
}

pub fn close_tab(app: &AppHandle, id: u64) -> Result<(), String> {
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        let _ = wv.close();
    }
    if let Some(host) = app.get_window(&host_label(id)) {
        let _ = host.close();
    }
    let next = {
        let mut s = state(app);
        s.tabs.retain(|t| t.id != id);
        if s.active == Some(id) {
            s.active = s.tabs.last().map(|t| t.id);
        }
        if s.tabs.is_empty() {
            s.open = false;
            s.visible = false;
        }
        s.active
    };
    if let Some(next) = next {
        show_only(app, next);
    } else {
        hide_all(app);
    }
    emit_tabs(app);
    Ok(())
}

pub fn destroy(app: &AppHandle) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        if let Some(wv) = app.get_webview(&tab_label(id)) {
            let _ = wv.close();
        }
        if let Some(host) = app.get_window(&host_label(id)) {
            let _ = host.close();
        }
    }
    {
        let mut s = state(app);
        s.tabs.clear();
        s.active = None;
        s.open = false;
        s.visible = false;
        s.rect = None;
    }
    emit_tabs(app);
}

pub fn active_region(app: &AppHandle) -> Result<(tauri::PhysicalPosition<i32>, tauri::PhysicalSize<u32>), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let id = active_id(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let host = app
        .get_window(&host_label(id))
        .ok_or_else(|| "右侧浏览器宿位不存在".to_string())?;
    let wv_size = wv.size().map_err(|e| format!("取浏览器尺寸失败: {e}"))?;
    let host_pos = host
        .outer_position()
        .map_err(|e| format!("取浏览器宿位位置失败: {e}"))?;
    // 子 WebView 现在从宿位顶部 32px 标签栏下方开始；截图必须跳过标签栏，
    // 否则 AI 截图会把“首页 / 标签”当成网页内容。
    Ok((
        tauri::PhysicalPosition::new(host_pos.x, host_pos.y + NATIVE_TAB_H),
        tauri::PhysicalSize::new(wv_size.width, wv_size.height),
    ))
}

// ==================== 前端命令 ====================

#[tauri::command]
pub async fn embedded_browser_dock_open(
    app: AppHandle,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    navigate: Option<bool>,
) -> Result<(), String> {
    if !crate::embedded_browser::is_browsable_url(&url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let rect = clamp_rect(DockRect { x, y, width, height }, &app);
    let should_navigate = navigate.unwrap_or(true);
    {
        let mut s = state(&app);
        s.rect = Some(rect);
        // 前端带着真实宿位矩形来 open，说明工作区已经展开，可以显示。
        s.visible = true;
    }
    if !should_navigate {
        // 切回「浏览器」页面标签：恢复已有会话，不把页面导回 Tab 记的初始 URL。
        let existing = {
            let s = state(&app);
            s.active.filter(|id| s.tabs.iter().any(|t| t.id == *id))
        };
        if let Some(id) = existing {
            {
                let mut s = state(&app);
                s.open = true;
            }
            apply_rect_to_all(&app, rect);
            show_only(&app, id);
            emit_tabs(&app);
            return Ok(());
        }
    }
    ensure_open(&app, parsed, Some(rect), false)
}

#[tauri::command]
pub fn embedded_browser_dock_bounds(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    let rect = clamp_rect(DockRect { x, y, width, height }, &app);
    {
        let mut s = state(&app);
        s.rect = Some(rect);
        s.visible = true;
    }
    apply_rect_to_all(&app, rect);
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_close(app: AppHandle) -> Result<(), String> {
    let ids = {
        let mut s = state(&app);
        s.open = false;
        s.visible = false;
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        if let Some(wv) = app.get_webview(&tab_label(id)) {
            let _ = wv.hide();
        }
        if let Some(host) = app.get_window(&host_label(id)) {
            let _ = host.hide();
        }
    }
    emit_tabs(&app);
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_destroy(app: AppHandle) -> Result<(), String> {
    destroy(&app);
    Ok(())
}

#[tauri::command]
pub async fn embedded_browser_dock_navigate(app: AppHandle, url: String) -> Result<(), String> {
    navigate_active(&app, &url)
}

#[tauri::command]
pub fn embedded_browser_dock_back(app: AppHandle) -> Result<(), String> {
    back_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_forward(app: AppHandle) -> Result<(), String> {
    forward_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_reload(app: AppHandle) -> Result<(), String> {
    reload_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_stop(app: AppHandle) -> Result<(), String> {
    eval_active_stop(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_home(app: AppHandle) -> Result<(), String> {
    home_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_pick(app: AppHandle, enabled: bool) -> Result<(), String> {
    let script = if enabled {
        "window.__ihuiDockPickStart && window.__ihuiDockPickStart();"
    } else {
        "window.__ihuiDockPickStop && window.__ihuiDockPickStop();"
    };
    eval_active(&app, script)?;
    let mut s = state(&app);
    s.picked = enabled;
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_url(app: AppHandle) -> Result<String, String> {
    current_url(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())
}

#[tauri::command]
pub async fn embedded_browser_dock_new_tab(app: AppHandle, url: Option<String>) -> Result<Value, String> {
    // 必须 async：add_child 要等主线程建好 WebView2 才能返回；同步命令会占着
    // 主线程等自己，实测卡死在 add_child（2026-12-03 真机）。
    new_tab(&app, url)
}

#[tauri::command]
pub fn embedded_browser_dock_switch_tab(app: AppHandle, id: u64) -> Result<(), String> {
    switch_tab(&app, id)
}

#[tauri::command]
pub fn embedded_browser_dock_close_tab(app: AppHandle, id: u64) -> Result<(), String> {
    close_tab(&app, id)
}

#[tauri::command]
pub fn embedded_browser_dock_tabs(app: AppHandle) -> Value {
    json!({ "tabs": views(&app) })
}

#[tauri::command]
pub fn embedded_browser_dock_store(app: AppHandle) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::snapshot(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_favorite_toggle(app: AppHandle) -> Result<crate::browser_store::BrowserStoreData, String> {
    let (url, title) = {
        let s = state(&app);
        s.active
            .and_then(|id| s.tabs.iter().find(|t| t.id == id))
            .map(|t| (t.url.clone(), t.title.clone()))
            .ok_or_else(|| "右侧浏览器没有活动标签".to_string())?
    };
    if crate::browser_store::is_favorite(&app, &url) {
        crate::browser_store::remove_favorite(&app, &url);
    } else {
        crate::browser_store::add_favorite(&app, &url, &title);
    }
    Ok(crate::browser_store::snapshot(&app))
}

#[tauri::command]
pub fn embedded_browser_dock_favorite_remove(app: AppHandle, url: String) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::remove_favorite(&app, &url);
    crate::browser_store::snapshot(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_history_clear(app: AppHandle) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::clear_history(&app);
    crate::browser_store::snapshot(&app)
}

#[tauri::command]
pub async fn embedded_browser_dock_popout(app: AppHandle) -> Result<(), String> {
    let url = current_url(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    crate::embedded_browser::open_or_navigate(app.clone(), url, None)
        .await
        .map_err(|e| e.to_string())?;
    destroy(&app);
    let _ = app.emit_to("main", "embedded-browser://dock-popped-out", json!({}));
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_devtools(app: AppHandle) -> Result<(), String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    #[cfg(any(debug_assertions, feature = "devtools"))]
    {
        wv.open_devtools();
        Ok(())
    }
    #[cfg(not(any(debug_assertions, feature = "devtools")))]
    {
        let _ = wv;
        Err("当前构建未启用 DevTools".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pick_navigation_requires_token() {
        let u: Url = "https://browser.ihui.invalid/picked?d=%7B%7D&t=abc"
            .parse()
            .unwrap();
        assert!(is_pick_navigation(&u, "wrong").is_none());
        assert_eq!(is_pick_navigation(&u, "abc").as_deref(), Some("{}"));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
