// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! AI 屏幕标注层 —— 2026-12-23 立(Skydive 类「边想边指」的可见反馈层)。
//!
//! 供 `overlay_annotate` 工具调用:在真实屏幕坐标上画框/椭圆/箭头/高亮圈或文字标注,
//! 让李总一眼看见 AI 指的是哪个按钮/区域。窗口本身鼠标穿透、置顶不抢焦点、不进任务栏,
//! 并从截屏/录屏排除(复用 HUD 的 `exclude_from_capture`),不会污染模型下一帧截图。
//! 没有 Tauri IPC 命令暴露给网页;只有 Rust 侧电脑控制会话动作可以触发。

use std::{
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Condvar, Mutex, OnceLock,
    },
    time::{Duration, Instant},
};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};

pub const ANNOTATION_WINDOW_LABEL: &str = "desktop-annotation-overlay";
const ANNOTATION_PROFILE_DIR: &str = "desktop-annotation-overlay-profile";
const DEFAULT_DURATION_MS: u64 = 2600;
const MIN_DURATION_MS: u64 = 800;
const MAX_DURATION_MS: u64 = 8000;
/// 常驻标注上限;与 `desktop-annotation.js` 的 `MAX_PERSISTENT` 同值。
pub const MAX_PERSISTENT: usize = 24;
/// 自由画笔最多接收的轨迹点数量(超出拒绝,避免一条标注拖垮透明层)。
const MAX_FREEHAND_POINTS: usize = 400;
/// 悬停小 × 的命中半径(逻辑像素,换算乘当前缩放)。
const DELETE_HIT_RADIUS_CSS: f64 = 20.0;

static APP: OnceLock<AppHandle> = OnceLock::new();
static SEQ: AtomicU64 = AtomicU64::new(0);
/// 常驻标注的唯一真相源:Rust 侧保存几何与 id,游标轮询据此判断「悬停小 ×」;
/// 页面只负责按 payload 渲染。上限 24 条,超限丢最旧一条。
static PERSISTENT: Mutex<Vec<PersistentAnnotation>> = Mutex::new(Vec::new());
/// 当前鼠标悬停的标注 id(0 表示没有悬停)。
static HOVER_ID: AtomicU64 = AtomicU64::new(0);
/// 透明标注层当前是否可见(避免隐藏时轮询误切鼠标穿透)。
static OVERLAY_VISIBLE: AtomicBool = AtomicBool::new(false);
/// 最近一次临时标注的过期时刻;用于判断删掉最后一条常驻后要不要立刻隐藏窗口。
static TRANSIENT_DEADLINE: Mutex<Option<Instant>> = Mutex::new(None);
/// 隐藏后到销毁整个浮层窗口的宽限期(毫秒)。标注层用独立 WebView2 profile,常驻就是
/// 6 个进程 / 约 320MB;隐藏宽限期内有新标注直接复用,超时无动作就关窗让进程组退出。
const IDLE_DESTROY_MS: u64 = 20_000;
/// 空闲回收代数:每次显示/隐藏都换一代,旧的回收线程见代数变了(期间又标注过)就作废。
static IDLE_DESTROY_GEN: AtomicU64 = AtomicU64::new(0);
/// 悬停守望线程的休眠闸:标注层不可见时线程挂在条件变量上,不再每 35ms 空转一次。
static HOVER_WAKE_LOCK: Mutex<()> = Mutex::new(());
static HOVER_WAKE: Condvar = Condvar::new();

#[derive(Debug, Clone)]
struct PersistentAnnotation {
    id: u64,
    scale: f64,
    handle_x: f64,
    handle_y: f64,
}

#[derive(Debug, Clone, PartialEq)]
struct AnnotationSpec {
    kind: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    to_x: f64,
    to_y: f64,
    points: Vec<(f64, f64)>,
    label: String,
    duration_ms: u64,
    persist: bool,
    accent_color: Option<String>,
    text_color: Option<String>,
    background_color: Option<String>,
}

fn positive_scale(scale: f64) -> f64 {
    if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    }
}

impl AnnotationSpec {
    /// 删除小 × 的屏幕物理坐标(屏幕物理像素),与 `desktop-annotation.js` 的定位共用同一份换算。
    fn handle_point(&self, origin_x: i32, origin_y: i32, scale: f64) -> (f64, f64) {
        let scale = positive_scale(scale);
        let _ = (origin_x, origin_y);
        match self.kind.as_str() {
            "box" | "spotlight" | "ellipse" => (
                self.x.max(self.x + self.width),
                self.y.min(self.y + self.height),
            ),
            "arrow" => (self.to_x + 14.0 * scale, self.to_y - 14.0 * scale),
            "label" => (self.x + 14.0 * scale, self.y - 16.0 * scale),
            "freehand" => {
                let Some((first_x, first_y)) = self.points.first().copied() else {
                    return (self.x, self.y);
                };
                let mut max_x = first_x;
                let mut min_y = first_y;
                for (px, py) in &self.points {
                    max_x = max_x.max(*px);
                    min_y = min_y.min(*py);
                }
                (max_x, min_y - 12.0 * scale)
            }
            _ => (self.x, self.y),
        }
    }

    fn payload(&self, origin_x: i32, origin_y: i32, scale: f64, seq: u64) -> Value {
        let scale = positive_scale(scale);
        let (handle_x, handle_y) = self.handle_point(origin_x, origin_y, scale);
        json!({
            "kind": self.kind,
            "x": self.x,
            "y": self.y,
            "width": self.width,
            "height": self.height,
            "toX": self.to_x,
            "toY": self.to_y,
            "points": self.points,
            "label": self.label,
            "persist": self.persist,
            "accentColor": self.accent_color,
            "textColor": self.text_color,
            "backgroundColor": self.background_color,
            "originX": origin_x,
            "originY": origin_y,
            "scale": scale,
            "seq": seq,
            "id": seq,
            "handleX": handle_x,
            "handleY": handle_y,
        })
    }
}

fn number(params: &Value, key: &str) -> Option<f64> {
    params.get(key).and_then(Value::as_f64).filter(|v| v.is_finite())
}

/// 只接受 #RGB / #RRGGBB,避免把任意 CSS 字符串拼进透明标注页样式。
fn is_hex_color(value: &str) -> bool {
    let bytes = value.as_bytes();
    matches!(bytes.len(), 4 | 7)
        && bytes[0] == b'#'
        && bytes[1..].iter().all(u8::is_ascii_hexdigit)
}

fn color_param(params: &Value, keys: &[&str]) -> Result<Option<String>, String> {
    for key in keys {
        let Some(raw) = params.get(*key) else {
            continue;
        };
        if raw.is_null() {
            continue;
        }
        let value = raw
            .as_str()
            .ok_or_else(|| format!("{key} 必须是十六进制颜色(如 #38bdf8)"))?
            .trim();
        if value.is_empty() {
            continue;
        }
        if !is_hex_color(value) {
            return Err(format!(
                "不支持的颜色值 {key}={value}(仅支持 #RGB 或 #RRGGBB)"
            ));
        }
        return Ok(Some(value.to_ascii_lowercase()));
    }
    Ok(None)
}

fn parse_freehand_points(params: &Value) -> Result<Vec<(f64, f64)>, String> {
    let raw = params
        .get("points")
        .and_then(Value::as_array)
        .ok_or("自由画笔缺少 points 坐标数组")?;
    if raw.len() < 2 {
        return Err("自由画笔至少需要 2 个坐标点".to_string());
    }
    if raw.len() > MAX_FREEHAND_POINTS {
        return Err(format!(
            "自由画笔最多支持 {MAX_FREEHAND_POINTS} 个坐标点"
        ));
    }
    let mut points = Vec::with_capacity(raw.len());
    for (index, item) in raw.iter().enumerate() {
        let pair = if let Some(values) = item.as_array() {
            (
                values.first().and_then(Value::as_f64),
                values.get(1).and_then(Value::as_f64),
            )
        } else {
            (
                item.get("x").and_then(Value::as_f64),
                item.get("y").and_then(Value::as_f64),
            )
        };
        match pair {
            (Some(px), Some(py)) if px.is_finite() && py.is_finite() => points.push((px, py)),
            _ => return Err(format!("自由画笔第 {} 个坐标点无效", index + 1)),
        }
    }
    Ok(points)
}

fn normalize_annotation(params: &Value) -> Result<AnnotationSpec, String> {
    let kind = params
        .get("kind")
        .and_then(Value::as_str)
        .unwrap_or("box")
        .trim()
        .to_ascii_lowercase();
    let dur = params
        .get("durationMs")
        .and_then(Value::as_u64)
        .unwrap_or(DEFAULT_DURATION_MS)
        .clamp(MIN_DURATION_MS, MAX_DURATION_MS);
    let label: String = params
        .get("label")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .chars()
        .take(60)
        .collect();
    let persist = params
        .get("persist")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let accent_color = color_param(params, &["accentColor", "accent_color", "accent"])?;
    let text_color = color_param(params, &["textColor", "text_color"])?;
    let background_color =
        color_param(params, &["backgroundColor", "background_color", "background"])?;
    let x = number(params, "x");
    let y = number(params, "y");
    let mut spec = AnnotationSpec {
        kind: kind.clone(),
        x: x.unwrap_or(0.0),
        y: y.unwrap_or(0.0),
        width: 0.0,
        height: 0.0,
        to_x: x.unwrap_or(0.0),
        to_y: y.unwrap_or(0.0),
        points: Vec::new(),
        label,
        duration_ms: dur,
        persist,
        accent_color,
        text_color,
        background_color,
    };
    match kind.as_str() {
        "box" | "spotlight" | "ellipse" => {
            spec.x = x.ok_or("缺少横坐标 x")?;
            spec.y = y.ok_or("缺少纵坐标 y")?;
            let width = number(params, "width").ok_or("画框缺少宽度 width")?;
            let height = number(params, "height").ok_or("画框缺少高度 height")?;
            if width <= 0.0 || height <= 0.0 {
                return Err("画框宽度和高度必须大于 0".to_string());
            }
            spec.width = width;
            spec.height = height;
        }
        "arrow" => {
            spec.x = x.ok_or("缺少横坐标 x")?;
            spec.y = y.ok_or("缺少纵坐标 y")?;
            spec.to_x = number(params, "toX").ok_or("箭头缺少终点横坐标 toX")?;
            spec.to_y = number(params, "toY").ok_or("箭头缺少终点纵坐标 toY")?;
        }
        "label" => {
            spec.x = x.ok_or("缺少横坐标 x")?;
            spec.y = y.ok_or("缺少纵坐标 y")?;
            if spec.label.is_empty() {
                return Err("文字标注缺少 label".to_string());
            }
        }
        "freehand" | "pen" => {
            let points = parse_freehand_points(params)?;
            spec.kind = "freehand".to_string();
            spec.x = x.unwrap_or(points[0].0);
            spec.y = y.unwrap_or(points[0].1);
            spec.to_x = spec.x;
            spec.to_y = spec.y;
            spec.points = points;
        }
        _ => return Err(format!("不支持的标注类型: {kind}")),
    }
    Ok(spec)
}

fn virtual_screen_bounds() -> (i32, i32, i32, i32) {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::UI::WindowsAndMessaging::{
            GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN,
            SM_YVIRTUALSCREEN,
        };
        let x = unsafe { GetSystemMetrics(SM_XVIRTUALSCREEN) };
        let y = unsafe { GetSystemMetrics(SM_YVIRTUALSCREEN) };
        let w = unsafe { GetSystemMetrics(SM_CXVIRTUALSCREEN) }.max(1);
        let h = unsafe { GetSystemMetrics(SM_CYVIRTUALSCREEN) }.max(1);
        (x, y, w, h)
    }
    #[cfg(not(target_os = "windows"))]
    {
        (0, 0, 1920, 1080)
    }
}

fn annotation_profile_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app
        .path()
        .app_local_data_dir()
        .ok()?
        .join(ANNOTATION_PROFILE_DIR);
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

#[cfg(target_os = "windows")]
fn set_click_through(win: &tauri::WebviewWindow, ignore: bool) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, SWP_FRAMECHANGED,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOZORDER, SWP_NOSIZE, WS_EX_TRANSPARENT,
    };

    let Ok(hwnd) = win.hwnd() else {
        return;
    };
    let native = HWND(hwnd.0);
    unsafe {
        let ex = GetWindowLongPtrW(native, GWL_EXSTYLE);
        let transparent = WS_EX_TRANSPARENT.0 as isize;
        let next = if ignore { ex | transparent } else { ex & !transparent };
        if next != ex {
            SetWindowLongPtrW(native, GWL_EXSTYLE, next);
        }
        // 只改 WS_EX_TRANSPARENT,不动可见状态;Tauri 的 set_ignore_cursor_events 会按旧窗口状态
        // 重算整套样式,而预热窗用 visible(false) 建出、又由 Win32 直接显示,状态不同步会误把窗口隐藏。
        let _ = SetWindowPos(
            native,
            None,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn set_click_through(win: &tauri::WebviewWindow, ignore: bool) {
    let _ = win.set_ignore_cursor_events(ignore);
}

fn ensure_window(app: &AppHandle) -> Result<tauri::WebviewWindow, String> {
    if let Some(win) = app.get_webview_window(ANNOTATION_WINDOW_LABEL) {
        return Ok(win);
    }
    let mut builder = WebviewWindowBuilder::new(
        app,
        ANNOTATION_WINDOW_LABEL,
        WebviewUrl::App("desktop-annotation.html".into()),
    )
    .title("IHUI 屏幕标注")
    .inner_size(800.0, 600.0)
    .resizable(false)
    .maximizable(false)
    .minimizable(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .focused(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .visible(false);
    if let Some(dir) = annotation_profile_dir(app) {
        builder = builder.data_directory(dir);
    }
    // 仅测试/取证:设置 IHUI_ANNOTATION_DEBUG_PORT 时给标注层单独开 CDP 口,生产不设即无行为。
    if let Ok(port) = std::env::var("IHUI_ANNOTATION_DEBUG_PORT") {
        if !port.is_empty() && port.chars().all(|c| c.is_ascii_digit()) {
            builder = builder.additional_browser_args(&format!("--remote-debugging-port={port} --remote-allow-origins=*"));
        }
    }
    let win = builder
        .build()
        .map_err(|e| format!("创建屏幕标注窗口失败: {e}"))?;
    set_click_through(&win, true);
    let _ = crate::desktop_hud_window::exclude_from_capture(&win);
    Ok(win)
}

/// 记录 AppHandle 并启动悬停小 × 的游标守望；标注窗口改为首次 `annotate` 时按需创建，
/// 避免冷启动同时拉起一个隐藏 WebView2。
pub fn init(app: AppHandle) {
    if APP.set(app.clone()).is_err() {
        return;
    }
    spawn_hover_watch(app);
}

fn transient_alive() -> bool {
    TRANSIENT_DEADLINE
        .lock()
        .ok()
        .and_then(|deadline| *deadline)
        .map(|deadline| Instant::now() < deadline)
        .unwrap_or(false)
}

/// 悬停命中测试:取离游标最近、且落在小 × 半径内的一条常驻标注(后画的优先)。
fn hit_test(cursor_x: f64, cursor_y: f64, hits: &[(u64, f64, f64, f64)]) -> Option<u64> {
    for (id, handle_x, handle_y, scale) in hits.iter().rev() {
        let radius = DELETE_HIT_RADIUS_CSS * positive_scale(*scale);
        let dx = cursor_x - *handle_x;
        let dy = cursor_y - *handle_y;
        if dx * dx + dy * dy <= radius * radius {
            return Some(*id);
        }
    }
    None
}

fn hover_hits() -> Vec<(u64, f64, f64, f64)> {
    PERSISTENT
        .lock()
        .map(|list| {
            list.iter()
                .map(|item| (item.id, item.handle_x, item.handle_y, item.scale))
                .collect()
        })
        .unwrap_or_default()
}

/// 标注层刚被点亮:叫醒挂在条件变量上的悬停守望线程。
fn wake_hover_watch() {
    HOVER_WAKE.notify_all();
}

/// 标注层不可见时的等待:挂在条件变量上(1 秒兜底超时,防止唤醒竞争丢通知),
/// 不再 35ms 空转一次;可见后立即恢复原来的 35ms 悬停检测节奏。
fn wait_hover_watch() {
    if let Ok(guard) = HOVER_WAKE_LOCK.lock() {
        if !OVERLAY_VISIBLE.load(Ordering::SeqCst) {
            let _ = HOVER_WAKE.wait_timeout(guard, Duration::from_secs(1));
        }
    }
}

/// 标注层隐藏后安排一次宽限回收:宽限期到且期间没有新标注把层重新点亮、也没有
/// 常驻标注,就关掉整个浮层窗口(下次 annotate 由 ensure_window 现场重建)。
fn schedule_idle_destroy(app: &AppHandle) {
    let gen = IDLE_DESTROY_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let app_wait = app.clone();
    let _ = std::thread::Builder::new()
        .name("ihui-annotation-reap".to_string())
        .spawn(move || {
            std::thread::sleep(Duration::from_millis(IDLE_DESTROY_MS));
            if IDLE_DESTROY_GEN.load(Ordering::SeqCst) != gen
                || OVERLAY_VISIBLE.load(Ordering::SeqCst)
            {
                return;
            }
            let app_main = app_wait.clone();
            let _ = app_wait.run_on_main_thread(move || {
                if IDLE_DESTROY_GEN.load(Ordering::SeqCst) != gen
                    || OVERLAY_VISIBLE.load(Ordering::SeqCst)
                {
                    return;
                }
                let has_persistent = PERSISTENT
                    .lock()
                    .map(|list| !list.is_empty())
                    .unwrap_or(false);
                if has_persistent {
                    return;
                }
                if let Some(win) = app_main.get_webview_window(ANNOTATION_WINDOW_LABEL) {
                    let _ = win.close();
                }
            });
        });
}

fn spawn_hover_watch(app: AppHandle) {
    let _ = std::thread::Builder::new()
        .name("ihui-annotation-hover".to_string())
        .spawn(move || {
            let mut hovered = 0u64;
            loop {
                if !OVERLAY_VISIBLE.load(Ordering::SeqCst) {
                    if hovered == 0 {
                        // 不可见且没有悬停残留:挂起等唤醒,不再每 35ms 醒一次白查。
                        wait_hover_watch();
                        continue;
                    }
                    hovered = 0;
                    HOVER_ID.store(0, Ordering::SeqCst);
                    let app_inner = app.clone();
                    let _ = app.run_on_main_thread(move || {
                        if let Some(win) = app_inner.get_webview_window(ANNOTATION_WINDOW_LABEL) {
                            set_click_through(&win, true);
                            let _ = win.eval(
                                "window.__ihuiHoverAnnotation && window.__ihuiHoverAnnotation(0,false)",
                            );
                        }
                    });
                    continue;
                }
                std::thread::sleep(Duration::from_millis(35));
                if !OVERLAY_VISIBLE.load(Ordering::SeqCst) {
                    continue;
                }
                let Some((cursor_x, cursor_y)) = crate::desktop_cursor_overlay::cursor_position()
                else {
                    continue;
                };
                let hits = hover_hits();
                let target = hit_test(cursor_x, cursor_y, &hits).unwrap_or(0);
                if target == hovered {
                    continue;
                }
                hovered = target;
                HOVER_ID.store(target, Ordering::SeqCst);
                let app_inner = app.clone();
                let _ = app.run_on_main_thread(move || {
                    let Some(win) = app_inner.get_webview_window(ANNOTATION_WINDOW_LABEL) else {
                        return;
                    };
                    if HOVER_ID.load(Ordering::SeqCst) != target {
                        return;
                    }
                    if target == 0 {
                        set_click_through(&win, true);
                        let _ = win.eval(
                            "window.__ihuiHoverAnnotation && window.__ihuiHoverAnnotation(0,false)",
                        );
                    } else {
                        let _ = win.eval(format!(
                            "window.__ihuiHoverAnnotation && window.__ihuiHoverAnnotation({target},true)"
                        ));
                        // 只有指针落在小 × 命中圈内才临时接收点击,移开立刻恢复鼠标穿透。
                        set_click_through(&win, false);
                    }
                });
            }
        });
}

/// 在真实屏幕坐标画一次标注;由 `desktop_computer::execute_session_action` 调用。
pub fn annotate(params: &Value) -> Result<Value, String> {
    let spec = normalize_annotation(params)?;
    let Some(app) = APP.get().cloned() else {
        return Err("屏幕标注层尚未初始化".to_string());
    };
    let seq = SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    let spec_for_main = spec.clone();
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Ok(win) = ensure_window(&app_for_main) else {
            return;
        };
        let (vx, vy, vw, vh) = virtual_screen_bounds();
        let scale = app_for_main
            .primary_monitor()
            .ok()
            .flatten()
            .map(|m| m.scale_factor())
            .unwrap_or_else(|| win.scale_factor().unwrap_or(1.0));
        if spec_for_main.persist {
            let (handle_x, handle_y) = spec_for_main.handle_point(vx, vy, scale);
            if let Ok(mut list) = PERSISTENT.lock() {
                list.push(PersistentAnnotation {
                    id: seq,
                    scale,
                    handle_x,
                    handle_y,
                });
                while list.len() > MAX_PERSISTENT {
                    list.remove(0);
                }
            }
        } else if let Ok(mut deadline) = TRANSIENT_DEADLINE.lock() {
            *deadline = Some(Instant::now() + Duration::from_millis(spec_for_main.duration_ms));
        }
        OVERLAY_VISIBLE.store(true, Ordering::SeqCst);
        // 点亮即作废待执行的空闲回收并叫醒悬停守望线程。
        IDLE_DESTROY_GEN.fetch_add(1, Ordering::SeqCst);
        wake_hover_watch();
        let _ = win.set_position(PhysicalPosition::new(vx, vy));
        let _ = win.set_size(PhysicalSize::new(vw as u32, vh as u32));
        let _ = crate::browser_pip_window::apply_pip_window_styles(&win);
        let _ = crate::browser_pip_window::show_pip_window_without_activating(&win);
        let payload = spec_for_main.payload(vx, vy, scale, seq);
        let _ = win.eval(format!(
            "window.__ihuiAnnotate && window.__ihuiAnnotate({payload})"
        ));
    });
    if !spec.persist {
        let hide_after = spec.duration_ms + 120;
        let app_for_hide = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(hide_after));
            if SEQ.load(Ordering::SeqCst) != seq {
                return;
            }
            if let Ok(mut deadline) = TRANSIENT_DEADLINE.lock() {
                *deadline = None;
            }
            let has_persistent = PERSISTENT
                .lock()
                .map(|list| !list.is_empty())
                .unwrap_or(false);
            let app_for_hide_inner = app_for_hide.clone();
            let _ = app_for_hide.run_on_main_thread(move || {
                if SEQ.load(Ordering::SeqCst) != seq {
                    return;
                }
                // 临时态过期:JS 侧自己清掉那一条;只有没有常驻标注时才清屏并隐藏窗口,
                // 不能把同时存在的常驻标注一起清掉。
                if !has_persistent {
                    if let Some(win) =
                        app_for_hide_inner.get_webview_window(ANNOTATION_WINDOW_LABEL)
                    {
                        let _ = win.eval(
                            "window.__ihuiClearAnnotations && window.__ihuiClearAnnotations()",
                        );
                        set_click_through(&win, true);
                        let _ = win.hide();
                    }
                    OVERLAY_VISIBLE.store(false, Ordering::SeqCst);
                    schedule_idle_destroy(&app_for_hide_inner);
                }
            });
        });
    }
    Ok(json!({
        "ok": true,
        "id": seq,
        "kind": spec.kind,
        "label": spec.label,
        "durationMs": if spec.persist { Value::Null } else { json!(spec.duration_ms) },
        "persist": spec.persist,
        "persistentLimit": MAX_PERSISTENT,
        "accentColor": spec.accent_color,
        "textColor": spec.text_color,
        "backgroundColor": spec.background_color,
    }))
}

/// 删除一条常驻标注(标注层右上角小 × 点击调用;只删指定 id,其余标注与临时标注保留)。
pub fn remove(id: u64) -> Result<Value, String> {
    let (removed, remaining) = {
        let Ok(mut list) = PERSISTENT.lock() else {
            return Err("标注状态暂不可用".to_string());
        };
        let before = list.len();
        list.retain(|item| item.id != id);
        (before - list.len(), list.len())
    };
    if removed == 0 {
        return Err("这条标注已经不在了".to_string());
    }
    if HOVER_ID.load(Ordering::SeqCst) == id {
        HOVER_ID.store(0, Ordering::SeqCst);
    }
    let keep_visible = remaining > 0 || transient_alive();
    if let Some(app) = APP.get().cloned() {
        let app_inner = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_inner.get_webview_window(ANNOTATION_WINDOW_LABEL) {
                let _ = win.eval(format!(
                    "window.__ihuiRemoveAnnotation && window.__ihuiRemoveAnnotation({id})"
                ));
                if !keep_visible {
                    let _ = win.eval(
                        "window.__ihuiHoverAnnotation && window.__ihuiHoverAnnotation(0,false)",
                    );
                    set_click_through(&win, true);
                    let _ = win.hide();
                    OVERLAY_VISIBLE.store(false, Ordering::SeqCst);
                    schedule_idle_destroy(&app_inner);
                }
            }
        });
    }
    Ok(json!({ "ok": true, "removed": true, "id": id, "remaining": remaining }))
}

/// 清除屏幕上的全部标注并隐藏透明层(用户说「清除标注」或点清除时调用)。
/// 序号自增让旧的自动隐藏定时器失效,避免清掉后又被旧定时器误隐藏新标注。
pub fn clear() -> Result<Value, String> {
    let cleared_persistent = PERSISTENT
        .lock()
        .map(|mut list| {
            let count = list.len();
            list.clear();
            count
        })
        .unwrap_or(0);
    HOVER_ID.store(0, Ordering::SeqCst);
    OVERLAY_VISIBLE.store(false, Ordering::SeqCst);
    if let Ok(mut deadline) = TRANSIENT_DEADLINE.lock() {
        *deadline = None;
    }
    let Some(app) = APP.get().cloned() else {
        return Ok(json!({ "ok": true, "cleared": cleared_persistent }));
    };
    SEQ.fetch_add(1, Ordering::SeqCst);
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = app_for_main.get_webview_window(ANNOTATION_WINDOW_LABEL) {
            let _ = win.eval(
                "window.__ihuiClearAnnotations && window.__ihuiClearAnnotations()",
            );
            let _ = win.eval(
                "window.__ihuiHoverAnnotation && window.__ihuiHoverAnnotation(0,false)",
            );
            set_click_through(&win, true);
            let _ = win.hide();
            schedule_idle_destroy(&app_for_main);
        }
    });
    Ok(json!({ "ok": true, "cleared": true, "persistent": cleared_persistent }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 画框需要合法宽高并限制时长与文案长度() {
        let spec = normalize_annotation(&json!({
            "kind": "box",
            "x": 10, "y": 20, "width": 100, "height": 40,
            "label": "长".repeat(70),
            "durationMs": 999999
        }))
        .unwrap();
        assert_eq!(spec.kind, "box");
        assert_eq!(spec.duration_ms, MAX_DURATION_MS);
        assert_eq!(spec.label.chars().count(), 60);
        assert!(normalize_annotation(&json!({"kind":"box","x":1,"y":2,"width":0,"height":10})).is_err());
    }

    #[test]
    fn 椭圆标注与画框共用包围盒校验和删除句柄() {
        let spec = normalize_annotation(&json!({
            "kind": "ellipse",
            "x": 20, "y": 30, "width": 200, "height": 80,
            "label": "圈出这里", "persist": true
        }))
        .unwrap();
        assert_eq!(spec.kind, "ellipse");
        assert_eq!((spec.x, spec.y, spec.width, spec.height), (20.0, 30.0, 200.0, 80.0));
        let (hx, hy) = spec.handle_point(0, 0, 1.0);
        assert_eq!((hx, hy), (220.0, 30.0));
        assert!(normalize_annotation(&json!({"kind":"ellipse","x":1,"y":2,"width":0,"height":10})).is_err());
    }

    #[test]
    fn 箭头与文字标注校验终点和文案() {
        let arrow = normalize_annotation(&json!({"kind":"arrow","x":5,"y":6,"toX":50,"toY":60})).unwrap();
        assert_eq!((arrow.to_x, arrow.to_y), (50.0, 60.0));
        assert!(normalize_annotation(&json!({"kind":"arrow","x":5,"y":6})).is_err());
        assert!(normalize_annotation(&json!({"kind":"label","x":5,"y":6,"label":" "})).is_err());
        assert!(normalize_annotation(&json!({"kind":"unknown","x":5,"y":6})).is_err());
    }

    #[test]
    fn 载荷带屏幕原点与缩放供前端换算() {
        let spec = normalize_annotation(&json!({"kind":"label","x":100,"y":200,"label":"点这里"})).unwrap();
        let payload = spec.payload(-1920, 0, 1.5, 7);
        assert_eq!(payload["originX"], -1920);
        assert_eq!(payload["scale"], 1.5);
        assert_eq!(payload["seq"], 7);
        assert_eq!(payload["label"], "点这里");
        assert_eq!(payload["persist"], false);
    }

    #[test]
    fn 常驻标注参数与载荷都标出persist() {
        let spec = normalize_annotation(&json!({
            "kind": "label", "x": 10, "y": 20, "label": "先看这里", "persist": true
        }))
        .unwrap();
        assert!(spec.persist);
        assert_eq!(spec.payload(0, 0, 1.0, 3)["persist"], true);
    }

    #[test]
    fn 标注支持自定义强调色与文字背景色并拒绝非法颜色() {
        let spec = normalize_annotation(&json!({
            "kind": "box",
            "x": 10, "y": 20, "width": 100, "height": 40,
            "label": "下一步",
            "accentColor": "#F97316",
            "textColor": "#0f0",
            "backgroundColor": "#111827"
        }))
        .unwrap();
        assert_eq!(spec.accent_color.as_deref(), Some("#f97316"));
        assert_eq!(spec.text_color.as_deref(), Some("#0f0"));
        assert_eq!(spec.background_color.as_deref(), Some("#111827"));
        let payload = spec.payload(0, 0, 1.0, 2);
        assert_eq!(payload["accentColor"], "#f97316");
        assert_eq!(payload["textColor"], "#0f0");
        assert_eq!(payload["backgroundColor"], "#111827");
        for bad in ["red", "#12", "#1234567", "url(x)", "#gggggg"] {
            assert!(
                normalize_annotation(&json!({
                    "kind": "box", "x": 1, "y": 2, "width": 10, "height": 10,
                    "accentColor": bad
                }))
                .is_err(),
                "应拒绝非法颜色 {bad}"
            );
        }
    }

    #[test]
    fn 自由画笔校验轨迹点并带出坐标与id() {
        let spec = normalize_annotation(&json!({
            "kind": "freehand",
            "points": [[10, 20], [30, 40], [50, 10]],
            "persist": true,
            "label": "沿这里划"
        }))
        .unwrap();
        assert_eq!(spec.kind, "freehand");
        assert_eq!(spec.points.len(), 3);
        assert_eq!((spec.x, spec.y), (10.0, 20.0));
        let payload = spec.payload(0, 0, 1.0, 9);
        assert_eq!(payload["points"][1][0], 30.0);
        assert_eq!(payload["points"][1][1], 40.0);
        assert_eq!(payload["id"], 9);
        assert_eq!(payload["handleX"], 50.0);
        assert_eq!(payload["handleY"], 10.0 - 12.0);
        // pen 是 freehand 的别名
        let pen = normalize_annotation(&json!({"kind": "pen", "points": [[1, 2], [3, 4]]})).unwrap();
        assert_eq!(pen.kind, "freehand");
        assert!(normalize_annotation(&json!({"kind": "freehand", "points": [[1, 2]]})).is_err());
        assert!(normalize_annotation(&json!({"kind": "freehand", "points": [[1, "x"], [2, 3]]})).is_err());
        assert!(normalize_annotation(&json!({"kind": "freehand", "points": []})).is_err());
    }

    #[test]
    fn 悬停命中按缩放半径选中最近的删除按钮() {
        assert_eq!(hit_test(112.0, 24.0, &[(7, 110.0, 20.0, 1.0)]), Some(7));
        assert_eq!(hit_test(112.0, 24.0, &[(7, 110.0, 20.0, 1.5)]), Some(7));
        assert_eq!(hit_test(160.0, 24.0, &[(7, 110.0, 20.0, 1.0)]), None);
        // 后画的在上层,重叠时优先命中的是后面的 id
        let hits = [(1, 100.0, 100.0, 1.0), (2, 104.0, 104.0, 1.0)];
        assert_eq!(hit_test(102.0, 102.0, &hits), Some(2));
        let box_spec = normalize_annotation(&json!({
            "kind": "box", "x": 10, "y": 20, "width": 100, "height": 40
        }))
        .unwrap();
        assert_eq!(box_spec.handle_point(-1920, 0, 1.5), (110.0, 20.0));
        let label = normalize_annotation(&json!({
            "kind": "label", "x": 100, "y": 200, "label": "点这里"
        }))
        .unwrap();
        assert_eq!(label.handle_point(0, 0, 1.5), (121.0, 176.0));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
