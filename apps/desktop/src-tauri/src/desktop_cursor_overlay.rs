// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! AI 指针高亮层 —— 2026-12-23 立(Skydive 类实时电脑操作的可见反馈层)。
//!
//! 定位:AI 真正点到屏幕哪里、在哪里滚动,就在那里短暂亮起一圈水波光环。
//! 只负责「让用户看见 AI 的手落在哪」,不接收输入、不抢焦点、不参与动作判定:
//!   · 独立 72×72 透明置顶小窗 `desktop-cursor-overlay`,复用 `browser_pip_window`
//!     的置顶/不抢焦点样式助手,并设置鼠标穿透 `set_ignore_cursor_events(true)`;
//!   · 复用 `desktop_hud_window::exclude_from_capture`,从截屏/录屏排除,避免模型把
//!     自己的高亮光圈截进画面;
//!   · 页面 `shell/desktop-cursor.html` 纯 CSS 动画,单次约 650ms 后由 Rust 隐藏;
//!     连续动作按 `SEQ` 合并,旧定时器不会提前关掉新一次高亮;
//!   · 与 `desktop_hud_window` 一样独立 WebView2 profile,避免与主窗/画中画/HUD 抢目录。
//!   · 无 Tauri IPC 命令、无远程能力面:只有 Rust 侧动作成功后才触发,网页/模型无法直接调它。

use std::{
    sync::{
        atomic::{AtomicU64, Ordering},
        OnceLock,
    },
    time::Duration,
};

use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

/// 高亮层窗口 label(本地资源页,不挂在线上 Web 路由,不增加跨端页面债务)。
pub const OVERLAY_WINDOW_LABEL: &str = "desktop-cursor-overlay";
/// 窗口逻辑尺寸:中心对准动作点,四周留出光圈扩散余量。
const OVERLAY_SIZE: f64 = 72.0;
/// 单次高亮展示时长(毫秒),略长于 CSS 动画 620ms。
const PULSE_MS: u64 = 700;
const OVERLAY_PROFILE_DIR: &str = "desktop-cursor-overlay-profile";

static APP: OnceLock<AppHandle> = OnceLock::new();
static SEQ: AtomicU64 = AtomicU64::new(0);

/// 记录 AppHandle 并预热隐藏窗口(WebView2 建窗约数百毫秒,提前建好首击不迟到)。
pub fn init(app: AppHandle) {
    if APP.set(app.clone()).is_err() {
        return;
    }
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        let _ = ensure_overlay_window(&app_for_main);
    });
}

fn overlay_profile_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app
        .path()
        .app_local_data_dir()
        .ok()?
        .join(OVERLAY_PROFILE_DIR);
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

fn ensure_overlay_window(app: &AppHandle) -> Result<tauri::WebviewWindow, String> {
    if let Some(win) = app.get_webview_window(OVERLAY_WINDOW_LABEL) {
        return Ok(win);
    }
    let mut builder = WebviewWindowBuilder::new(
        app,
        OVERLAY_WINDOW_LABEL,
        WebviewUrl::App("desktop-cursor.html".into()),
    )
    .title("IHUI 指针高亮")
    .inner_size(OVERLAY_SIZE, OVERLAY_SIZE)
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
    if let Some(dir) = overlay_profile_dir(app) {
        builder = builder.data_directory(dir);
    }
    let win = builder
        .build()
        .map_err(|e| format!("创建指针高亮窗口失败: {e}"))?;
    let _ = win.set_ignore_cursor_events(true);
    let _ = crate::desktop_hud_window::exclude_from_capture(&win);
    Ok(win)
}

/// 以动作点为中心换算窗口左上角物理坐标(抽成纯函数便于单测多屏负坐标与缩放)。
fn centered_top_left(x: f64, y: f64, logical_size: f64, scale: f64) -> (i32, i32) {
    let scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    let half = (logical_size * scale / 2.0).round();
    (
        (x - half).round() as i32,
        (y - half).round() as i32,
    )
}

/// 当前鼠标物理坐标(滚动没有显式坐标时,用指针当前位置作为高亮锚点)。
pub fn cursor_position() -> Option<(f64, f64)> {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::POINT;
        use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
        let mut point = POINT::default();
        // SAFETY: GetCursorPos 只写调用方提供的栈上 POINT。
        if unsafe { GetCursorPos(&mut point) }.is_ok() {
            return Some((point.x as f64, point.y as f64));
        }
        None
    }
    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

/// 在物理坐标 `(x, y)` 处亮起一次指针高亮;`kind` 仅 `click` / `scroll`。
/// 未初始化(单测/无桌面壳)时静默 no-op,不影响动作结果。
pub fn pulse(kind: &'static str, x: f64, y: f64) {
    if !x.is_finite() || !y.is_finite() {
        return;
    }
    let Some(app) = APP.get().cloned() else {
        return;
    };
    let seq = SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    let app_for_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Ok(win) = ensure_overlay_window(&app_for_main) else {
            return;
        };
        // 多显示器混合 DPI:按动作点所在显示器的缩放换算,不能拿窗口当前所在屏的缩放将就。
        let scale = app_for_main
            .monitor_from_point(x, y)
            .ok()
            .flatten()
            .map(|monitor| monitor.scale_factor())
            .unwrap_or_else(|| win.scale_factor().unwrap_or(1.0));
        let (px, py) = centered_top_left(x, y, OVERLAY_SIZE, scale);
        let _ = win.set_position(PhysicalPosition::new(px, py));
        let _ = crate::browser_pip_window::apply_pip_window_styles(&win);
        let _ = crate::browser_pip_window::show_pip_window_without_activating(&win);
        // eval 不依赖能力文件,且 JS 函数未就绪时页面自身也会播放默认 click 动画。
        let _ = win.eval(format!(
            "window.__ihuiCursorPulse && window.__ihuiCursorPulse('{kind}',{seq})"
        ));
    });
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(PULSE_MS));
        if SEQ.load(Ordering::SeqCst) != seq {
            return;
        }
        let hide_app = app.clone();
        let _ = app.run_on_main_thread(move || {
            if SEQ.load(Ordering::SeqCst) != seq {
                return;
            }
            if let Some(win) = hide_app.get_webview_window(OVERLAY_WINDOW_LABEL) {
                let _ = win.hide();
            }
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 居中偏移按缩放换算物理像素() {
        assert_eq!(centered_top_left(960.0, 540.0, 72.0, 1.0), (924, 504));
        assert_eq!(centered_top_left(1920.0, 1080.0, 72.0, 1.5), (1866, 1026));
    }

    #[test]
    fn 负坐标副屏也能居中且非法缩放回退一() {
        assert_eq!(centered_top_left(-300.0, 120.0, 72.0, 1.0), (-336, 84));
        assert_eq!(centered_top_left(100.0, 100.0, 72.0, 0.0), (64, 64));
    }

    #[test]
    fn 未初始化时脉冲是静默空操作() {
        pulse("click", f64::NAN, 10.0);
        pulse("scroll", 10.0, 20.0);
        assert_eq!(SEQ.load(Ordering::SeqCst), 0);
    }
}