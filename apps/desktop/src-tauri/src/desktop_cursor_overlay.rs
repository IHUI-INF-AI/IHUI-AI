// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! AI 指针高亮层 —— 2026-12-23 立(Skydive 类实时电脑操作的可见反馈层)。
//!
//! 定位:AI 真正点到屏幕哪里、在哪里滚动,就在那里显示蓝白 AI 鼠标、动作标签与点击波纹。
//! 只负责「让用户看见 AI 的手落在哪」,不接收输入、不抢焦点、不参与动作判定:
//!   · 独立 220×100 透明置顶小窗 `desktop-cursor-overlay`,锚点固定在指针尖端
//!     (20,18),复用 `browser_pip_window` 的置顶/不抢焦点样式助手,并设置鼠标穿透
//!     `set_ignore_cursor_events(true)`;
//!   · 复用 `desktop_hud_window::exclude_from_capture`,从截屏/录屏排除,避免模型把
//!     自己的指针截进画面;
//!   · 页面 `shell/desktop-cursor.html` 纯 CSS 动画,单次约 900ms 后由 Rust 隐藏;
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
/// 窗口逻辑尺寸:左侧/上侧留出指针尖端锚点与标签空间,右侧/下侧容纳动作标签。
const OVERLAY_WIDTH: f64 = 220.0;
const OVERLAY_HEIGHT: f64 = 100.0;
/// 指针尖端在窗口内的逻辑像素坐标(与 desktop-cursor.html 中 .pointer 的 20,18 对齐)。
const ANCHOR_X: f64 = 20.0;
const ANCHOR_Y: f64 = 18.0;
/// 单次高亮展示时长(毫秒),略长于 CSS 动画 700ms,让用户看清 AI 鼠标与动作标签。
const PULSE_MS: u64 = 900;
/// 隐藏后到销毁整个浮层窗口的宽限期(毫秒)。宽限期内再来新动作直接复用窗口;
/// 超时仍无动作就把窗口连同它的独立 WebView2 进程组整个关掉(常驻 6 进程 / ~320MB)。
const IDLE_DESTROY_MS: u64 = 20_000;
const OVERLAY_PROFILE_DIR: &str = "desktop-cursor-overlay-profile";

static APP: OnceLock<AppHandle> = OnceLock::new();
static SEQ: AtomicU64 = AtomicU64::new(0);
/// 空闲回收代数:每次成功展示都换一代,宽限期到点若代数已被换掉(期间又亮过)就作废。
static IDLE_GEN: AtomicU64 = AtomicU64::new(0);

/// 记录 AppHandle；窗口改为首次 `pulse` 时按需创建，避免冷启动同时拉起一个隐藏 WebView2。
pub fn init(app: AppHandle) {
    let _ = APP.set(app);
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
    .title("IHUI AI 指针")
    .inner_size(OVERLAY_WIDTH, OVERLAY_HEIGHT)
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

/// 以指针尖端为锚点换算窗口左上角物理坐标(抽成纯函数便于单测多屏负坐标与缩放)。
fn anchored_top_left(x: f64, y: f64, scale: f64) -> (i32, i32) {
    let scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    (
        (x - ANCHOR_X * scale).round() as i32,
        (y - ANCHOR_Y * scale).round() as i32,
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

/// 在物理坐标 `(x, y)` 处亮起一次指针高亮;`kind` 支持 `click` / `scroll` / `move` / `drag` / `type`。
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
        let (px, py) = anchored_top_left(x, y, scale);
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
        // 空闲回收:隐藏后再等宽限期,期间没有新动作就把浮层窗口整个关掉。浮层用独立
        // WebView2 profile,常驻就是 6 个进程 / 约 320MB;关窗后浏览器、GPU、渲染进程
        // 一起退出,下次 pulse 由 ensure_overlay_window 现场重建(纯 CSS 动画,冷建只花百来毫秒)。
        let gen = IDLE_GEN.fetch_add(1, Ordering::SeqCst) + 1;
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(IDLE_DESTROY_MS));
            if SEQ.load(Ordering::SeqCst) != seq || IDLE_GEN.load(Ordering::SeqCst) != gen {
                return;
            }
            let reap_app = app.clone();
            let _ = app.run_on_main_thread(move || {
                if SEQ.load(Ordering::SeqCst) != seq || IDLE_GEN.load(Ordering::SeqCst) != gen {
                    return;
                }
                if let Some(win) = reap_app.get_webview_window(OVERLAY_WINDOW_LABEL) {
                    let _ = win.close();
                }
            });
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 指针尖端锚点按缩放换算物理像素() {
        assert_eq!(anchored_top_left(960.0, 540.0, 1.0), (940, 522));
        assert_eq!(anchored_top_left(1920.0, 1080.0, 1.5), (1890, 1053));
    }

    #[test]
    fn 负坐标副屏也能对齐锚点且非法缩放回退一() {
        assert_eq!(anchored_top_left(-300.0, 120.0, 1.0), (-320, 102));
        assert_eq!(anchored_top_left(100.0, 100.0, 0.0), (80, 82));
    }

    #[test]
    fn 未初始化时脉冲是静默空操作() {
        pulse("click", f64::NAN, 10.0);
        pulse("scroll", 10.0, 20.0);
        assert_eq!(SEQ.load(Ordering::SeqCst), 0);
    }
}