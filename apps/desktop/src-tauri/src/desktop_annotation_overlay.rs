// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! AI 屏幕标注层 —— 2026-12-23 立(Skydive 类「边想边指」的可见反馈层)。
//!
//! 供 `overlay_annotate` 工具调用:在真实屏幕坐标上画框、箭头、高亮圈或文字标注,
//! 让李总一眼看见 AI 指的是哪个按钮/区域。窗口本身鼠标穿透、置顶不抢焦点、不进任务栏,
//! 并从截屏/录屏排除(复用 HUD 的 `exclude_from_capture`),不会污染模型下一帧截图。
//! 没有 Tauri IPC 命令暴露给网页;只有 Rust 侧电脑控制会话动作可以触发。

use std::{
    sync::{
        atomic::{AtomicU64, Ordering},
        OnceLock,
    },
    time::Duration,
};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};

pub const ANNOTATION_WINDOW_LABEL: &str = "desktop-annotation-overlay";
const ANNOTATION_PROFILE_DIR: &str = "desktop-annotation-overlay-profile";
const DEFAULT_DURATION_MS: u64 = 2600;
const MIN_DURATION_MS: u64 = 800;
const MAX_DURATION_MS: u64 = 8000;

static APP: OnceLock<AppHandle> = OnceLock::new();
static SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, PartialEq)]
struct AnnotationSpec {
    kind: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    to_x: f64,
    to_y: f64,
    label: String,
    duration_ms: u64,
    persist: bool,
}

impl AnnotationSpec {
    fn payload(&self, origin_x: i32, origin_y: i32, scale: f64, seq: u64) -> Value {
        json!({
            "kind": self.kind,
            "x": self.x,
            "y": self.y,
            "width": self.width,
            "height": self.height,
            "toX": self.to_x,
            "toY": self.to_y,
            "label": self.label,
            "persist": self.persist,
            "originX": origin_x,
            "originY": origin_y,
            "scale": if scale.is_finite() && scale > 0.0 { scale } else { 1.0 },
            "seq": seq,
        })
    }
}

fn number(params: &Value, key: &str) -> Option<f64> {
    params.get(key).and_then(Value::as_f64).filter(|v| v.is_finite())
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
    let (x, y) = (
        number(params, "x").ok_or("缺少横坐标 x")?,
        number(params, "y").ok_or("缺少纵坐标 y")?,
    );
    let mut spec = AnnotationSpec {
        kind: kind.clone(),
        x,
        y,
        width: 0.0,
        height: 0.0,
        to_x: x,
        to_y: y,
        label,
        duration_ms: dur,
        persist,
    };
    match kind.as_str() {
        "box" | "spotlight" => {
            let width = number(params, "width").ok_or("画框缺少宽度 width")?;
            let height = number(params, "height").ok_or("画框缺少高度 height")?;
            if width <= 0.0 || height <= 0.0 {
                return Err("画框宽度和高度必须大于 0".to_string());
            }
            spec.width = width;
            spec.height = height;
        }
        "arrow" => {
            spec.to_x = number(params, "toX").ok_or("箭头缺少终点横坐标 toX")?;
            spec.to_y = number(params, "toY").ok_or("箭头缺少终点纵坐标 toY")?;
        }
        "label" => {
            if spec.label.is_empty() {
                return Err("文字标注缺少 label".to_string());
            }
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
    let win = builder
        .build()
        .map_err(|e| format!("创建屏幕标注窗口失败: {e}"))?;
    let _ = win.set_ignore_cursor_events(true);
    let _ = crate::desktop_hud_window::exclude_from_capture(&win);
    Ok(win)
}

/// 预热窗口(建窗耗时约数百毫秒,提前建好第一次标注不迟到)。
pub fn init(app: AppHandle) {
    if APP.set(app.clone()).is_err() {
        return;
    }
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        let _ = ensure_window(&app_for_main);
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
            let app_for_hide_inner = app_for_hide.clone();
            let _ = app_for_hide.run_on_main_thread(move || {
                if SEQ.load(Ordering::SeqCst) != seq {
                    return;
                }
                if let Some(win) =
                    app_for_hide_inner.get_webview_window(ANNOTATION_WINDOW_LABEL)
                {
                    let _ = win.eval(
                        "window.__ihuiClearAnnotations && window.__ihuiClearAnnotations()",
                    );
                    let _ = win.hide();
                }
            });
        });
    }
    Ok(json!({
        "ok": true,
        "kind": spec.kind,
        "label": spec.label,
        "durationMs": if spec.persist { Value::Null } else { json!(spec.duration_ms) },
        "persist": spec.persist,
    }))
}

/// 清除屏幕上的全部标注并隐藏透明层(用户说「清除标注」或点清除时调用)。
/// 序号自增让旧的自动隐藏定时器失效,避免清掉后又被旧定时器误隐藏新标注。
pub fn clear() -> Result<Value, String> {
    let Some(app) = APP.get().cloned() else {
        return Ok(json!({ "ok": true, "cleared": 0 }));
    };
    SEQ.fetch_add(1, Ordering::SeqCst);
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = app_for_main.get_webview_window(ANNOTATION_WINDOW_LABEL) {
            let _ = win.eval(
                "window.__ihuiClearAnnotations && window.__ihuiClearAnnotations()",
            );
            let _ = win.hide();
        }
    });
    Ok(json!({ "ok": true, "cleared": true }))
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
}