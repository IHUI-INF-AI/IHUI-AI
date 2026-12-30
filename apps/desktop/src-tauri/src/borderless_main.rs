// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 主窗"真无边框":去掉 WS_THICKFRAME 那圈 8px 的 DWM 缩放边框。
//!
//! 为什么必须去掉:decorations=false 的 Tauri 窗口仍保留 WS_THICKFRAME 供用户
//! 拖边缩放,DWM 会在客户区之外画一圈约 8px 的深色框架。WebView2 是 child 窗,
//! 只能画在客户区内 —— 无论内嵌页面怎么铺,窗口右/下最外侧那 8px 永远露窗口底色
//! (用户反复反馈的"底部黑边/漏黑边"就是这个)。
//!
//! 去掉后客户区 = 窗口外框,页面能真正铺到物理边缘;拖拽缩放改由窗口子类化在
//! 客户区边缘 6px 内返回 HTLEFT/HTRIGHT/HTTOP/HTBOTTOM/四角 交还系统 resize 循环。
//! 最大化时窗口边缘落在屏幕外,hit-test 直接交还 DefSubclassProc(系统按默认处理)。
#![cfg(target_os = "windows")]

use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
};
use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::{
    GetSystemMetrics, GetWindowLongPtrW, GetWindowRect, IsZoomed, SetWindowLongPtrW, SetWindowPos,
    GWL_STYLE, HTBOTTOM, HTBOTTOMLEFT, HTBOTTOMRIGHT, HTLEFT, HTRIGHT, HTTOP, HTTOPLEFT, HTTOPRIGHT,
    NCCALCSIZE_PARAMS, SM_CXSCREEN, SM_CYSCREEN, STYLESTRUCT, SWP_FRAMECHANGED, SWP_NOACTIVATE,
    SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WM_NCCALCSIZE, WM_NCHITTEST, WM_STYLECHANGING,
    WS_THICKFRAME,
};

const HIT_SUBCLASS_ID: usize = 0xB0DE;
const RESIZE_EDGE: i32 = 6;

/// 去掉主窗的缩放边框,并挂上边缘拖拽子类过程。幂等:重复调用只是再设一次同样的样式。
pub fn strip_resize_frame(window: &tauri::WebviewWindow) {
    let Ok(h) = window.hwnd() else {
        log::warn!("[borderless] 取主窗句柄失败,跳过去边框");
        return;
    };
    strip_resize_frame_raw(HWND(h.0));
}

/// 冷启动外链「两段式主窗」第一段:主窗先作为纯原生 Tauri Window 出现(尚无 WebView2),
/// 与 WebviewWindow 完全同配置、同 HWND 样式归一,之后再把 label 同为 main 的子 webview
/// 挂进来;两层共用这一份去边框/边缘拖拽子类实现,禁止另写第二套。
pub fn strip_resize_frame_window(window: &tauri::Window) {
    let Ok(h) = window.hwnd() else {
        log::warn!("[borderless] 取主窗句柄失败,跳过去边框");
        return;
    };
    strip_resize_frame_raw(HWND(h.0));
}

fn strip_resize_frame_raw(hwnd: HWND) {
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        // 无条件重设:窗口 show / window-state 恢复 / 越界夹取都会把 WS_THICKFRAME
        // 加回来,所以这里不做"已经去过就跳过"的优化,每次调用都以最终样式为准。
        let next = style & !(WS_THICKFRAME.0 as isize);
        SetWindowLongPtrW(hwnd, GWL_STYLE, next);
        let _ = SetWindowPos(
            hwnd,
            None,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
        );
        log::info!(
            "[borderless] 主窗样式已归一: 原=0x{style:X} 新=0x{next:X} 去缩放边框"
        );
        let ok = SetWindowSubclass(hwnd, Some(edge_hit_proc), HIT_SUBCLASS_ID, 0);
        log::info!("[borderless] 边缘拖拽子类 ok={}", ok.as_bool());
        // 历史 window-state 会把主窗恢复成超出真实屏幕的尺寸(实测 1863×814 落在
        // 1640×720 的屏上,右下 200 多像素落到屏幕外)。越界时贴回 (0,0)+屏幕大小,
        // 让"客户区=外框=屏幕"这条几何从启动第一帧就成立。
        let sw = GetSystemMetrics(SM_CXSCREEN);
        let sh = GetSystemMetrics(SM_CYSCREEN);
        let mut wr = RECT::default();
        if sw > 0 && sh > 0 && GetWindowRect(hwnd, &mut wr).is_ok() {
            let w = wr.right - wr.left;
            let h = wr.bottom - wr.top;
            if w > sw || h > sh || wr.left < 0 || wr.top < 0 {
                let _ = SetWindowPos(hwnd, None, 0, 0, sw, sh, SWP_NOZORDER | SWP_NOACTIVATE);
                log::info!("[borderless] 主窗越界已贴回屏幕 {sw}x{sh}(原 {w}x{h} at {},{})", wr.left, wr.top);
            }
        }
    }
}

unsafe extern "system" fn edge_hit_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _ref_data: usize,
) -> LRESULT {
    // 真无边框的关键一步:DWM 把非客户区(那圈 8px)固定写死在 NCCALCSIZE 里,
    // 只清 WS_THICKFRAME 不够 —— 客户区仍比外框小 7/1/8/8。这里直接拦下
    // WM_NCCALCSIZE 返回 0,告诉系统"客户区就是整个窗口矩形",WebView2 才有
    // 可能铺到物理边缘。
    //
    // 2026-12-30 修正(最大化溢出工作区):不缩放窗口最大化时,Windows 会把外框
    // 放大一圈不可见缩放边框(-7..+7 逻辑像素)好让阴影/拉伸有地方画;无条件返回 0
    // 会让客户区跟着这圈溢出 —— 实测 3440×1356 工作区上客户区变成 3464×1380
    // (x=-12..3452,顶边=-12),底部压到任务栏下面 12px、网页视口左右各多 7 CSS px。
    // 最大化时把客户区钉回当前显示器的**可用工作区**(rcWork,屏幕坐标,已扣任务栏):
    // 普通态保持"客户区=窗口矩形",最大化态"客户区=工作区",两种形态都不越界。
    if msg == WM_NCCALCSIZE {
        if IsZoomed(hwnd).as_bool() {
            if let Some(work) = work_area_rect(hwnd) {
                if wparam.0 != 0 {
                    let params = lparam.0 as *mut NCCALCSIZE_PARAMS;
                    if !params.is_null() {
                        unsafe {
                            (*params).rgrc[0] = work;
                        }
                    }
                } else {
                    let rect = lparam.0 as *mut RECT;
                    if !rect.is_null() {
                        unsafe {
                            *rect = work;
                        }
                    }
                }
            }
        }
        return LRESULT(0);
    }
    // 2026-12-30:tao 的 set_visible/set_maximized/set_always_on_top 等会调用
    // SetWindowLongW(GWL_STYLE, to_window_styles()) 把 WS_THICKFRAME 写回来(并且
    // 在它内部 VISIBLE 标志与真实窗口脱节时顺手把 WS_VISIBLE 抹掉,窗口直接消失)。
    // 这里在样式真正落盘前把 WS_THICKFRAME 拦掉,保证任何 Tauri 侧样式重写之后
    // 主窗仍是无缩放边框的;清 WS_VISIBLE 的根因由窗口操作改走 Win32 命令根治。
    if msg == WM_STYLECHANGING {
        let ss = lparam.0 as *mut STYLESTRUCT;
        if !ss.is_null() {
            unsafe {
                (*ss).styleNew &= !(WS_THICKFRAME.0 as u32);
            }
        }
        return DefSubclassProc(hwnd, msg, wparam, lparam);
    }
    if msg == WM_NCHITTEST && !IsZoomed(hwnd).as_bool() {
        let mut r = RECT::default();
        if GetWindowRect(hwnd, &mut r).is_ok() {
            // lparam 是屏幕坐标(低 16 位 x、高 16 位 y,有符号)。
            let x = ((lparam.0 & 0xFFFF) as u16 as i16) as i32;
            let y = (((lparam.0 >> 16) & 0xFFFF) as u16 as i16) as i32;
            let left = x < r.left + RESIZE_EDGE;
            let right = x >= r.right - RESIZE_EDGE;
            let top = y < r.top + RESIZE_EDGE;
            let bottom = y >= r.bottom - RESIZE_EDGE;
            let hit = match (left, right, top, bottom) {
                (true, _, true, _) => Some(HTTOPLEFT),
                (_, true, true, _) => Some(HTTOPRIGHT),
                (true, _, _, true) => Some(HTBOTTOMLEFT),
                (_, true, _, true) => Some(HTBOTTOMRIGHT),
                (true, false, false, false) => Some(HTLEFT),
                (false, true, false, false) => Some(HTRIGHT),
                (false, false, true, false) => Some(HTTOP),
                (false, false, false, true) => Some(HTBOTTOM),
                _ => None,
            };
            if let Some(v) = hit {
                return LRESULT(v as isize);
            }
        }
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

/// 计算网页增量缩放后的窗口外框（物理像素）。
///
/// 2026-12-30 修复「从顶边往下拉，结果底边往上缩」：标准 Windows 窗口缩放必须
/// **被拖的那条边跟着光标走、对边钉死不动**——顶边往下拖是顶边下移、底边保持
/// 原位；左边往右拖是左边右移、右边保持原位。此前 north 分支只改高度不改顶边，
/// 把「顶边向下缩」做成了「顶边钉死、底边往上收」，与用户预期相反。
///
/// 同时保证：最小尺寸下限、拖到工作区边界即停（不把窗口挤离原位）、四角拖动
/// 同时锚定对角；工作区不可用/太小时退化为仅受最小尺寸约束。
pub(crate) fn compute_resize_rect(
    rc: RECT,
    direction: &str,
    dx: i32,
    dy: i32,
    min_w: i32,
    min_h: i32,
    work: Option<RECT>,
) -> RECT {
    let min_w = min_w.max(1);
    let min_h = min_h.max(1);
    let work = work.filter(|w| w.right - w.left >= min_w && w.bottom - w.top >= min_h);
    let (mut left, mut top, mut right, mut bottom) = (rc.left, rc.top, rc.right, rc.bottom);

    if direction.contains('w') {
        let fixed_right = work.map_or(right, |w| right.clamp(w.left + min_w, w.right));
        let max_w = work.map_or(i32::MAX, |w| fixed_right - w.left);
        let width = (fixed_right - (left + dx)).clamp(min_w, max_w);
        left = fixed_right - width;
        right = fixed_right;
    } else if direction.contains('e') {
        let fixed_left = work.map_or(left, |w| left.clamp(w.left, w.right - min_w));
        let max_w = work.map_or(i32::MAX, |w| w.right - fixed_left);
        let width = ((right + dx) - fixed_left).clamp(min_w, max_w);
        left = fixed_left;
        right = fixed_left + width;
    }

    if direction.contains('n') {
        let fixed_bottom = work.map_or(bottom, |w| bottom.clamp(w.top + min_h, w.bottom));
        let max_h = work.map_or(i32::MAX, |w| fixed_bottom - w.top);
        let height = (fixed_bottom - (top + dy)).clamp(min_h, max_h);
        top = fixed_bottom - height;
        bottom = fixed_bottom;
    } else if direction.contains('s') {
        let fixed_top = work.map_or(top, |w| top.clamp(w.top, w.bottom - min_h));
        let max_h = work.map_or(i32::MAX, |w| w.bottom - fixed_top);
        let height = ((bottom + dy) - fixed_top).clamp(min_h, max_h);
        top = fixed_top;
        bottom = fixed_top + height;
    }

    RECT {
        left,
        top,
        right,
        bottom,
    }
}

#[cfg(test)]
mod resize_rect_tests {
    use super::*;

    fn rect(l: i32, t: i32, r: i32, b: i32) -> RECT {
        RECT {
            left: l,
            top: t,
            right: r,
            bottom: b,
        }
    }

    fn tup(r: RECT) -> (i32, i32, i32, i32) {
        (r.left, r.top, r.right, r.bottom)
    }

    #[test]
    fn north_drag_down_moves_top_and_keeps_bottom_fixed() {
        let out = compute_resize_rect(rect(100, 100, 1600, 900), "n", 0, 80, 1024, 560, None);
        assert_eq!(tup(out), (100, 180, 1600, 900));
    }

    #[test]
    fn north_drag_up_moves_top_up_and_keeps_bottom_fixed() {
        let out = compute_resize_rect(rect(100, 100, 1600, 900), "n", 0, -60, 1024, 560, None);
        assert_eq!(tup(out), (100, 40, 1600, 900));
    }

    #[test]
    fn south_drag_down_keeps_top_fixed() {
        let out = compute_resize_rect(rect(100, 100, 1600, 900), "s", 0, 60, 1024, 560, None);
        assert_eq!(tup(out), (100, 100, 1600, 960));
    }

    #[test]
    fn west_and_east_keep_opposite_edge_fixed() {
        let w = compute_resize_rect(rect(100, 100, 1600, 900), "w", 80, 0, 1024, 560, None);
        assert_eq!(tup(w), (180, 100, 1600, 900));
        let e = compute_resize_rect(rect(100, 100, 1600, 900), "e", -80, 0, 1024, 560, None);
        assert_eq!(tup(e), (100, 100, 1520, 900));
    }

    #[test]
    fn north_min_height_clamp_keeps_bottom_fixed() {
        let out = compute_resize_rect(rect(100, 100, 1600, 900), "n", 0, 1000, 1024, 560, None);
        assert_eq!(tup(out), (100, 340, 1600, 900));
    }

    #[test]
    fn corner_nw_anchors_bottom_right() {
        let work = rect(0, 0, 1920, 1080);
        let out = compute_resize_rect(
            rect(200, 200, 1500, 900),
            "nw",
            100,
            50,
            1024,
            560,
            Some(work),
        );
        assert_eq!(tup(out), (300, 250, 1500, 900));
    }

    #[test]
    fn work_area_bounds_stop_dragged_edge_without_moving_opposite_edge() {
        let work = rect(0, 0, 1920, 1080);
        let n = compute_resize_rect(
            rect(100, 100, 1600, 1000),
            "n",
            0,
            -300,
            1024,
            560,
            Some(work),
        );
        assert_eq!(tup(n), (100, 0, 1600, 1000));
        let s = compute_resize_rect(
            rect(100, 100, 1600, 1000),
            "s",
            0,
            300,
            1024,
            560,
            Some(work),
        );
        assert_eq!(tup(s), (100, 100, 1600, 1080));
        let w = compute_resize_rect(
            rect(100, 100, 1600, 900),
            "w",
            -300,
            0,
            1024,
            560,
            Some(work),
        );
        assert_eq!(tup(w), (0, 100, 1600, 900));
        let e = compute_resize_rect(
            rect(100, 100, 1600, 900),
            "e",
            500,
            0,
            1024,
            560,
            Some(work),
        );
        assert_eq!(tup(e), (100, 100, 1920, 900));
    }
}

/// 取窗口所在显示器的可用工作区(rcWork,物理像素、屏幕坐标)。
/// 取不到显示器/信息时返回 None(调用方保持系统默认客户区,不拿整屏矩形冒判)。
unsafe fn work_area_rect(hwnd: HWND) -> Option<RECT> {
    let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
    if monitor.0.is_null() {
        return None;
    }
    let mut info: MONITORINFO = std::mem::zeroed();
    info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
    if !GetMonitorInfoW(monitor, &mut info).as_bool() {
        return None;
    }
    Some(info.rcWork)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
