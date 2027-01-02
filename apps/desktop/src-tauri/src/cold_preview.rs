//! 纯冷启动外链「首屏预览」：停靠浏览器加载过的自有公开页面，在页面稳定后抓一张
//! WebView2 视口截图缓存到本机；下次进程尚未启动（纯冷）点同一外链时，主窗纯原生壳
//! 一亮就把缓存图贴进停靠内容区，真正的 WebView2 页面仍在后台照常加载并在完成后接管。
//!
//! 约束：
//! - 只缓存 `aizhs.top` / `fast.aizhs.top` 的公开营销/文档路径（忽略查询参数），
//!   不缓存 `/chat` 等登录态页面，也不缓存任何第三方页面，避免把私人内容落盘或回显。
//! - 绝不冒充"实时页面已加载"：缓存图是独立的临时静态子窗，真实页面 Finished 后
//!   立即销毁；任何失败（无缓存/解码失败/窗口不可见）都无声跳过，不影响正常链路。

use std::sync::atomic::{AtomicBool, Ordering as AtomicOrdering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

use tauri::AppHandle;
use tauri::Url;

use crate::embedded_browser_dock::DockRect;

#[cfg(target_os = "windows")]
struct PrebuiltDib {
    raw: isize,
}

#[cfg(target_os = "windows")]
impl PrebuiltDib {
    fn take(&mut self) -> isize {
        let raw = self.raw;
        self.raw = 0;
        raw
    }
}

#[cfg(target_os = "windows")]
impl Drop for PrebuiltDib {
    fn drop(&mut self) {
        if self.raw != 0 {
            unsafe {
                windows::Win32::Graphics::Gdi::DeleteObject(
                    windows::Win32::Graphics::Gdi::HGDIOBJ(self.raw as *mut core::ffi::c_void),
                );
            }
            self.raw = 0;
        }
    }
}

struct Preloaded {
    key: String,
    width: u32,
    height: u32,
    rgba: Vec<u8>,
    decode_ms: u128,
    #[cfg(target_os = "windows")]
    dib: Option<PrebuiltDib>,
}

static PRELOAD: Mutex<Option<Preloaded>> = Mutex::new(None);
/// 1.52.7: 后台预解码进行中标志 + 完成通知。主线程到点先等一小段复用预解码 DIB，
/// 避免重复在主线程同步解码/缩放（100% CPU 下实测会多花 ~200ms 并与后台线程抢核）。
static PRELOAD_LOADING: AtomicBool = AtomicBool::new(false);
static PRELOAD_CV: std::sync::OnceLock<std::sync::Condvar> = std::sync::OnceLock::new();

fn preload_cv() -> &'static std::sync::Condvar {
    PRELOAD_CV.get_or_init(|| std::sync::Condvar::new())
}

#[cfg(target_os = "windows")]
struct OverlayState {
    hwnd: isize,
    hbmp: isize,
    app: AppHandle,
}

#[cfg(target_os = "windows")]
static OVERLAY: Mutex<Option<OverlayState>> = Mutex::new(None);

fn preview_disabled() -> bool {
    matches!(
        std::env::var("IHUI_COLD_PREVIEW").as_deref(),
        Ok("0") | Ok("off") | Ok("false")
    )
}

fn preview_root() -> Option<std::path::PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    let dir = std::path::PathBuf::from(base)
        .join(crate::app_identity::get())
        .join("cold-preview");
    let _ = std::fs::create_dir_all(&dir);
    Some(dir)
}

fn path_key(path: &str) -> Option<String> {
    let path = path.trim().to_ascii_lowercase();
    let trimmed = path.trim_end_matches('/');
    let allowed = trimmed.is_empty()
        || trimmed == "/pricing"
        || trimmed.starts_with("/pricing/")
        || trimmed == "/download"
        || trimmed.starts_with("/download/")
        || trimmed == "/enterprise"
        || trimmed.starts_with("/enterprise/")
        || trimmed == "/product"
        || trimmed.starts_with("/product/")
        || trimmed == "/docs"
        || trimmed.starts_with("/docs/")
        || trimmed == "/about"
        || trimmed == "/help"
        || trimmed == "/terms"
        || trimmed == "/privacy"
        || trimmed == "/agreement";
    if !allowed {
        return None;
    }
    let mut key = String::new();
    if trimmed.is_empty() {
        key.push_str("index");
    } else {
        for ch in trimmed.trim_start_matches('/').chars() {
            if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' {
                key.push(ch);
            } else {
                key.push('_');
            }
        }
    }
    Some(key)
}

/// 缓存键：仅 `aizhs.top` 系主机的公开页面，返回 eg `pricing`；其它一律 None。
pub(crate) fn preview_key(url: &Url) -> Option<String> {
    if !matches!(url.scheme(), "https" | "http") {
        return None;
    }
    let host = url.host_str()?.to_ascii_lowercase();
    if host != "www.aizhs.top" && host != "aizhs.top" && host != "fast.aizhs.top" {
        return None;
    }
    path_key(url.path())
}

fn preview_file(key: &str) -> Option<std::path::PathBuf> {
    let root = preview_root()?;
    let file = root.join(format!("{key}.jpg"));
    // 2027-01-02(1.52.6 首次启动也有预览):新装/升级后还没抓过真实主界面截图时，
    // 给首页回退一份随包内置的首页首屏图；后续正常启动抓到真实截图会原子覆盖它，
    // 下一次启动始终优先展示用户自己的上一屏界面。
    if key == "index" && !file.is_file() {
        const DEFAULT_PREVIEW: &[u8] = include_bytes!("../resources/startup-preview.jpg");
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let tmp = root.join(format!("index.jpg.{stamp}.tmp"));
        if std::fs::write(&tmp, DEFAULT_PREVIEW).is_ok() {
            if std::fs::rename(&tmp, &file).is_err() {
                let _ = std::fs::remove_file(&tmp);
            }
        }
    }
    Some(file)
}

/// 极早期（run() 里、窗口诞生前）在后台线程读图解码为 BGRA，主线程到点只做一次
/// 内存拷贝建 DIB，不把 JPEG 解码压在建窗关键路径上。
pub(crate) fn preload_for_url_async(url: &Url) {
    if preview_disabled() {
        return;
    }
    let Some(key) = preview_key(url) else {
        return;
    };
    let Some(file) = preview_file(&key) else {
        return;
    };
    if !file.is_file() {
        return;
    }
    PRELOAD_LOADING.store(true, AtomicOrdering::Release);
    let spawned = std::thread::Builder::new()
        .name("ihui-cold-preview-load".into())
        .spawn(move || {
            // 2027-01-02(1.51.5 首屏预览再压):后台预解码时直接按当前屏幕可用区物理尺寸
            // 做完 cover 裁切+双线性缩放并建好 DIB。此前主线程 show_for_cold_tab 遇到缓存图
            // 与窗口尺寸不一致会同步做 Triangle 重采样（实测在 99% CPU 负载下占首屏 ~200ms）；
            // 现在这一步与窗口/控制器创建并行在后台完成，主线程直接挂预建位图。
            let target = work_area_target_size();
            if let Some(pre) = decode_cached_key(&key, true, target) {
                log::info!(
                    "[cold-preview] 预解码完成 {}x{} 用时 {}ms",
                    pre.width,
                    pre.height,
                    pre.decode_ms
                );
                if let Ok(mut slot) = PRELOAD.lock() {
                    *slot = Some(pre);
                }
            }
            PRELOAD_LOADING.store(false, AtomicOrdering::Release);
            preload_cv().notify_all();
        });
    if spawned.is_err() {
        PRELOAD_LOADING.store(false, AtomicOrdering::Release);
        preload_cv().notify_all();
    }
}

#[cfg(target_os = "windows")]
fn work_area_target_size() -> Option<(u32, u32)> {
    use winapi::shared::windef::RECT;
    use winapi::um::winuser::{SystemParametersInfoW, SPI_GETWORKAREA};
    let mut rect: RECT = unsafe { std::mem::zeroed() };
    let ok = unsafe {
        SystemParametersInfoW(SPI_GETWORKAREA, 0, &mut rect as *mut _ as *mut _, 0)
    };
    if ok == 0 {
        return None;
    }
    let w = (rect.right - rect.left).max(0) as u32;
    let h = (rect.bottom - rect.top).max(0) as u32;
    if (320..=8192).contains(&w) && (240..=8192).contains(&h) {
        Some((w, h))
    } else {
        None
    }
}

/// 与 show_for_cold_tab 原 cover 裁切语义一致（等比铺满裁切、不拉伸），但用双线性采样
/// 一次输出目标尺寸 RGBA，避免主线程再分配/裁剪/重采样。源尺寸与目标相同不走这里。
#[cfg(target_os = "windows")]
fn cover_resize_bilinear(
    src: &[u8],
    sw: u32,
    sh: u32,
    dw: u32,
    dh: u32,
) -> Option<Vec<u8>> {
    if sw == 0 || sh == 0 || dw == 0 || dh == 0 {
        return None;
    }
    let src_need = (sw as usize).checked_mul(sh as usize)?.checked_mul(4)?;
    if src.len() < src_need {
        return None;
    }
    let s_ar = sw as f64 / sh as f64;
    let d_ar = dw as f64 / dh as f64;
    let (cw, ch) = if s_ar > d_ar {
        (sh as f64 * d_ar, sh as f64)
    } else {
        (sw as f64, sw as f64 / d_ar)
    };
    let cx = (sw as f64 - cw) / 2.0;
    let cy = (sh as f64 - ch) / 2.0;
    let sx_scale = cw / dw as f64;
    let sy_scale = ch / dh as f64;
    let max_x = (sw - 1) as f64;
    let max_y = (sh - 1) as f64;
    let src_row_bytes = sw as usize * 4;
    let dst_row_bytes = dw as usize * 4;
    // 1.52.8: 定点 8-bit 双线性（0..256 权重）替代逐通道 f32 插值，同一视觉语义下
    // 内层循环全整数、无浮点转换，首次启动解码缩放再省一半 CPU 时间。
    let xmap: Vec<(usize, usize, u32)> = (0..dw)
        .map(|x| {
            let fx = (cx + (x as f64 + 0.5) * sx_scale - 0.5).clamp(0.0, max_x);
            let x0 = fx.floor() as usize;
            let x1 = (x0 + 1).min((sw - 1) as usize);
            (x0 * 4, x1 * 4, ((fx - x0 as f64) * 256.0).round() as u32)
        })
        .collect();
    let mut out = vec![0u8; dh as usize * dst_row_bytes];
    for y in 0..dh as usize {
        let fy = (cy + (y as f64 + 0.5) * sy_scale - 0.5).clamp(0.0, max_y);
        let y0 = fy.floor() as usize;
        let y1 = (y0 + 1).min((sh - 1) as usize);
        let wy = ((fy - y0 as f64) * 256.0).round() as u32;
        let r0 = &src[y0 * src_row_bytes..(y0 + 1) * src_row_bytes];
        let r1 = &src[y1 * src_row_bytes..(y1 + 1) * src_row_bytes];
        let orow = &mut out[y * dst_row_bytes..(y + 1) * dst_row_bytes];
        let wy0 = 256 - wy;
        for (x, &(i0, i1, wx)) in xmap.iter().enumerate() {
            let wx0 = 256 - wx;
            let w00 = wx0 * wy0;
            let w01 = wx * wy0;
            let w10 = wx0 * wy;
            let w11 = wx * wy;
            let o = x * 4;
            for c in 0..3 {
                let v = (r0[i0 + c] as u32 * w00
                    + r0[i1 + c] as u32 * w01
                    + r1[i0 + c] as u32 * w10
                    + r1[i1 + c] as u32 * w11
                    + 32768)
                    >> 16;
                orow[o + c] = v as u8;
            }
            orow[o + 3] = 255;
        }
    }
    Some(out)
}

#[cfg(target_os = "windows")]
fn build_prebuilt_dib(width: u32, height: u32, rgba: &[u8]) -> Option<PrebuiltDib> {
    use windows::Win32::Graphics::Gdi::{
        CreateDIBSection, DeleteObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
        HGDIOBJ,
    };
    let total = (width as usize).checked_mul(height as usize)?.checked_mul(4)?;
    if rgba.len() < total {
        return None;
    }
    let mut bmi = BITMAPINFO::default();
    bmi.bmiHeader = BITMAPINFOHEADER {
        biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
        biWidth: width as i32,
        biHeight: -(height as i32),
        biPlanes: 1,
        biBitCount: 32,
        biCompression: BI_RGB.0,
        ..Default::default()
    };
    let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
    let hbmp = match unsafe { CreateDIBSection(None, &bmi, DIB_RGB_COLORS, &mut bits, None, 0) } {
        Ok(b) => b,
        Err(_) => return None,
    };
    if bits.is_null() {
        let _ = unsafe { DeleteObject(HGDIOBJ(hbmp.0)) };
        return None;
    }
    unsafe {
        let dst = std::slice::from_raw_parts_mut(bits as *mut u8, total);
        for (d, s) in dst.chunks_exact_mut(4).zip(rgba.chunks_exact(4)) {
            d[0] = s[2];
            d[1] = s[1];
            d[2] = s[0];
            d[3] = 255;
        }
    }
    Some(PrebuiltDib {
        raw: hbmp.0 as isize,
    })
}

fn decode_cached_key(key: &str, prebuild_dib: bool, target_size: Option<(u32, u32)>) -> Option<Preloaded> {
    let start = std::time::Instant::now();
    let file = preview_file(key)?;
    let bytes = std::fs::read(&file).ok()?;
    let img = image::load_from_memory(&bytes).ok()?;
    let rgba = img.to_rgba8();
    let (mut width, mut height) = (rgba.width(), rgba.height());
    if width == 0 || height == 0 || width > 8192 || height > 8192 {
        return None;
    }
    let mut rgba = rgba.into_raw();
    // JPEG 解码输出 alpha 恒为 255；DIB 构建时也会统一写 255，去掉整幅 4.6M 像素
    // 的 alpha 复写循环（后台预解码少一遍全图内存写，首屏预览更早就绪）。
    #[cfg(target_os = "windows")]
    if let Some((tw, th)) = target_size {
        if (tw, th) != (width, height) {
            if let Some(resized) = cover_resize_bilinear(&rgba, width, height, tw, th) {
                rgba = resized;
                width = tw;
                height = th;
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    let _ = target_size;
    let decode_ms = start.elapsed().as_millis();
    #[cfg(target_os = "windows")]
    {
        // 后台预解码线程顺手把整幅 BGRA 直接写进 DIB：主线程到时只建窗挂图，
        // 不再在主线程做整幅像素换序和 DIB 拷贝（实测这段占首屏 20~30ms）。
        let dib = if prebuild_dib {
            build_prebuilt_dib(width, height, &rgba)
        } else {
            None
        };
        Some(Preloaded {
            key: key.to_string(),
            width,
            height,
            rgba,
            decode_ms,
            dib,
        })
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = prebuild_dib;
        Some(Preloaded {
            key: key.to_string(),
            width,
            height,
            rgba,
            decode_ms,
        })
    }
}

/// 停靠页稳定后落一张当前视口 JPEG（仅公开白名单路径，且同键 15 分钟内不重复抓）。
pub(crate) fn save_screenshot(url: &Url, jpeg: &[u8]) -> bool {
    let Some(key) = preview_key(url) else {
        return false;
    };
    let Some(file) = preview_file(&key) else {
        return false;
    };
    if jpeg.len() < 512 || jpeg.len() > 8 * 1024 * 1024 {
        return false;
    }
    if let Ok(meta) = std::fs::metadata(&file) {
        if let Ok(modified) = meta.modified() {
            if SystemTime::now()
                .duration_since(modified)
                .map(|d| d < Duration::from_secs(900))
                .unwrap_or(false)
            {
                return false;
            }
        }
    }
    let tmp = file.with_extension(format!("tmp{}", std::process::id()));
    if std::fs::write(&tmp, jpeg).is_err() {
        return false;
    }
    if std::fs::rename(&tmp, &file).is_err() {
        let _ = std::fs::remove_file(&tmp);
        return false;
    }
    log::info!("[cold-preview] 已缓存页面预览 {key}.jpg ({} bytes)", jpeg.len());
    true
}

/// 2027-01-02(1.51.9):全窗缓存预览是独立拥有者弹窗，天然压在 owner 的 Tauri 窗口之上；
/// 它只是一张 Static 位图，对鼠标点击没有任何处理 ⇒ 用户点预览图上画着的关闭按钮时，
/// 点击被这张静态位图吞掉，主窗/原生窗控根本收不到，表现就是「关闭按钮点了没反应」。
/// 用 subclass 对所有命中测试回 HTTRANSPARENT：同一线程里的鼠标消息会继续往下发给
/// 下面的原生窗控 overlay（先抬到预览之上）或主窗，预览只负责看、绝不拦输入。
#[cfg(target_os = "windows")]
unsafe extern "system" fn preview_mouse_passthrough_subclass(
    hwnd: windows::Win32::Foundation::HWND,
    msg: u32,
    wparam: windows::Win32::Foundation::WPARAM,
    lparam: windows::Win32::Foundation::LPARAM,
    _id: usize,
    _ref_data: usize,
) -> windows::Win32::Foundation::LRESULT {
    if msg == windows::Win32::UI::WindowsAndMessaging::WM_NCHITTEST {
        return windows::Win32::Foundation::LRESULT(
            windows::Win32::UI::WindowsAndMessaging::HTTRANSPARENT as isize,
        );
    }
    windows::Win32::UI::Shell::DefSubclassProc(hwnd, msg, wparam, lparam)
}

/// 冷启动首条外链挂停靠 WebView2 之前调用：纯原生主窗一出现就把缓存预览贴到停靠
/// 内容区，随后由 `raise_if_visible` 在宿位落位后再抬到最上层，真实页面 Finished
/// 后由 `schedule_hide` 收起销毁。
#[cfg(target_os = "windows")]
pub(crate) fn show_for_cold_tab(app: &AppHandle, rect: DockRect, url: &Url) {
    use windows::Win32::Foundation::{HWND, POINT, RECT};
    use windows::Win32::Graphics::Gdi::{
        ClientToScreen, CreateDIBSection, DeleteObject, SetWindowRgn, UpdateWindow,
        BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HGDIOBJ,
    };
    use windows::Win32::UI::HiDpi::GetDpiForWindow;
    use windows::Win32::UI::Shell::SetWindowSubclass;
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, GetClientRect, IsWindowVisible, SendMessageW, SetWindowPos, ShowWindow,
        HWND_TOP, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW, WS_EX_NOACTIVATE,
        WS_EX_TOOLWINDOW, WS_POPUP,
    };
    use windows::core::w;

    if preview_disabled() {
        return;
    }
    let Some(key) = preview_key(url) else {
        return;
    };
    let pre = match PRELOAD.lock() {
        Ok(mut slot) => {
            let deadline = std::time::Instant::now() + Duration::from_millis(90);
            loop {
                match slot.take() {
                    Some(p) if p.key == key => break Some(p),
                    Some(p) => {
                        *slot = Some(p);
                        break None;
                    }
                    None => {
                        if !PRELOAD_LOADING.load(AtomicOrdering::Acquire) {
                            break None;
                        }
                        let now = std::time::Instant::now();
                        if now >= deadline {
                            break None;
                        }
                        let wait = deadline.saturating_duration_since(now);
                        let (next, _) = preload_cv()
                            .wait_timeout(slot, wait)
                            .unwrap_or_else(|e| e.into_inner());
                        slot = next;
                    }
                }
            }
        }
        Err(_) => None,
    };
    // 后台预解码线程若被开机高峰挤占（有时几百毫秒才跑完），这里同步兜底一次，
    // 把首屏预览的等待上限锁死在一次 JPEG 解码（约 40ms），不让首屏继续空窗。
    let mut pre = match pre {
        Some(p) => p,
        None => match decode_cached_key(&key, false, None) {
            Some(p) => {
                log::info!(
                    "[cold-preview] 同步兜底解码 {}x{} 用时 {}ms",
                    p.width,
                    p.height,
                    p.decode_ms
                );
                p
            }
            None => return,
        },
    };
    let Some(main_hwnd) = crate::main_window_hwnd() else {
        return;
    };
    if !unsafe { IsWindowVisible(main_hwnd).as_bool() } {
        return;
    }
    let dpi = unsafe { GetDpiForWindow(main_hwnd) };
    if dpi <= 0 {
        return;
    }
    let scale = dpi as f64 / 96.0;
    let mut client_rect = RECT::default();
    if unsafe { GetClientRect(main_hwnd, &mut client_rect) }.is_err() {
        return;
    }
    let mut origin = POINT::default();
    if !unsafe { ClientToScreen(main_hwnd, &mut origin) }.as_bool() {
        return;
    }
    let x = (rect.x * scale).round() as i32;
    let y = (rect.y * scale).round() as i32;
    let w = (rect.width * scale).round().max(1.0) as i32;
    let h = (rect.height * scale).round().max(1.0) as i32;
    let (w, h) = (
        w.min((client_rect.right - client_rect.left - x).max(1)),
        h.min((client_rect.bottom - client_rect.top - y).max(1)),
    );
    if w < 8 || h < 8 {
        return;
    }

    let (src_w, src_h) = (pre.width, pre.height);
    // 后台预解码线程已把整幅 BGRA 直接写进同尺寸 DIB 时，主线程直接挂图，零换序零拷贝。
    #[cfg(target_os = "windows")]
    let prebuilt_exact = pre
        .dib
        .as_ref()
        .map(|d| d.raw != 0)
        .unwrap_or(false)
        && src_w == w as u32
        && src_h == h as u32;
    #[cfg(not(target_os = "windows"))]
    let prebuilt_exact = false;
    let hbmp = if prebuilt_exact {
        #[cfg(target_os = "windows")]
        {
            let raw = pre.dib.as_mut().map(|d| d.take()).unwrap_or(0);
            if raw == 0 {
                return;
            }
            windows::Win32::Graphics::Gdi::HBITMAP(raw as *mut core::ffi::c_void)
        }
        #[cfg(not(target_os = "windows"))]
        {
            return;
        }
    } else {
        let mut bgra = if src_w == w as u32 && src_h == h as u32 {
            let mut bgra = pre.rgba;
            for px in bgra.chunks_exact_mut(4) {
                px.swap(0, 2);
            }
            bgra
        } else if (src_w as i64 - w as i64).abs() <= 1 && (src_h as i64 - h as i64).abs() <= 1 {
            // 1px 级舍入差直接居中裁切，免掉整幅重采样，首屏更快。
            let src = match image::RgbaImage::from_raw(src_w, src_h, pre.rgba) {
                Some(img) => img,
                None => return,
            };
            let cx = (src_w - w as u32) / 2;
            let cy = (src_h - h as u32) / 2;
            let cropped = image::imageops::crop_imm(&src, cx, cy, w as u32, h as u32).to_image();
            let mut bgra = cropped.into_raw();
            for px in bgra.chunks_exact_mut(4) {
                px.swap(0, 2);
            }
            bgra
        } else {
            // 窗口尺寸与截图时不一致时按等比铺满裁切（cover），绝不拉伸变形。
            let src = match image::RgbaImage::from_raw(pre.width, pre.height, pre.rgba) {
                Some(img) => img,
                None => return,
            };
            let src_ar = pre.width as f64 / pre.height.max(1) as f64;
            let dst_ar = w as f64 / h.max(1) as f64;
            let (cw, ch) = if src_ar > dst_ar {
                (
                    ((pre.height as f64 * dst_ar).round() as u32).clamp(1, pre.width),
                    pre.height,
                )
            } else {
                (
                    pre.width,
                    ((pre.width as f64 / dst_ar).round() as u32).clamp(1, pre.height),
                )
            };
            let cx = (pre.width - cw) / 2;
            let cy = (pre.height - ch) / 2;
            let cropped = image::imageops::crop_imm(&src, cx, cy, cw, ch).to_image();
            let resized = image::imageops::resize(
                &cropped,
                w as u32,
                h as u32,
                image::imageops::FilterType::Triangle,
            );
            let mut bgra = resized.into_raw();
            for px in bgra.chunks_exact_mut(4) {
                px.swap(0, 2);
            }
            bgra
        };

        let mut bmi = BITMAPINFO::default();
        bmi.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        };
        let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
        let hbmp = match unsafe {
            CreateDIBSection(None, &bmi, DIB_RGB_COLORS, &mut bits, None, 0)
        } {
            Ok(b) => b,
            Err(_) => return,
        };
        if bits.is_null() || bgra.len() < (w as usize * h as usize * 4) {
            let _ = unsafe { DeleteObject(HGDIOBJ(hbmp.0)) };
            return;
        }
        unsafe {
            std::ptr::copy_nonoverlapping(
                bgra.as_ptr(),
                bits as *mut u8,
                w as usize * h as usize * 4,
            );
        }
        hbmp
    };

    let Ok(module) = (unsafe { windows::Win32::System::LibraryLoader::GetModuleHandleW(None) }) else {
        let _ = unsafe { DeleteObject(HGDIOBJ(hbmp.0)) };
        return;
    };
    // 顶层 WS_POPUP 归属主窗（owner=main_hwnd）：WebView2 运行期会创建自己的子窗
    // 盖住同主窗下的普通子窗（实测预览会被黑色未绘表面顶掉约 0.4s），顶层归属弹窗
    // 天然压在 owner 所有子窗之上，真实页面首帧落定后再隐藏销毁，不再出现黑闪。
    // SS_BITMAP (0x0E) | SS_REALSIZECONTROL (0x40)：位图按当前物理尺寸铺满。
    let style = WS_POPUP.0 | 0x000E | 0x0040;
    let ex_style = WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
    let hwnd = match unsafe {
        CreateWindowExW(
            ex_style,
            w!("Static"),
            w!(""),
            windows::Win32::UI::WindowsAndMessaging::WINDOW_STYLE(style),
            origin.x + x,
            origin.y + y,
            w,
            h,
            Some(main_hwnd),
            None,
            Some(windows::Win32::Foundation::HINSTANCE(module.0)),
            None,
        )
    } {
        Ok(h) => h,
        Err(_) => {
            let _ = unsafe { DeleteObject(HGDIOBJ(hbmp.0)) };
            return;
        }
    };
    // STM_SETIMAGE = 0x0172, IMAGE_BITMAP = 0
    let old = unsafe { SendMessageW(hwnd, 0x0172, Some(windows::Win32::Foundation::WPARAM(0)), Some(windows::Win32::Foundation::LPARAM(hbmp.0 as isize))) };
    if old.0 != 0 {
        let _ = unsafe { DeleteObject(HGDIOBJ(old.0 as *mut core::ffi::c_void)) };
    }
    // 1.51.9:预览只负责显示，所有鼠标命中透传给下面的原生窗控/主窗（见函数注释）。
    let _ = unsafe {
        SetWindowSubclass(
            hwnd,
            Some(preview_mouse_passthrough_subclass),
            0xC01D,
            0,
        )
    };
    // 停靠容器统一 12 CSS 像素圆角；预览窗与真实宿位同一圆角边界，接管时不出现直角跳变。
    let radius = (12.0 * scale).round().max(0.0) as i32;
    let region = unsafe { windows::Win32::Graphics::Gdi::CreateRoundRectRgn(0, 0, w + 1, h + 1, radius * 2, radius * 2) };
    if !region.is_invalid() {
        let _ = unsafe { SetWindowRgn(hwnd, Some(region), true) };
    }
    // 1.51.9:如果原生三键 overlay 已经先建好，就把预览直接插在 overlay 之下显示
    // （实测 SetWindowPos 的 hWndInsertAfter=overlay 能让同属主弹窗排在它下面），
    // 避免「先 HWND_TOP 亮预览、几十毫秒后再把 overlay 抬回来」那一下点击仍被预览吞掉。
    let ov_raw = crate::window_chrome::caption_overlay_hwnd("main");
    let insert_after = if ov_raw != 0 {
        windows::Win32::Foundation::HWND(ov_raw as *mut core::ffi::c_void)
    } else {
        HWND_TOP
    };
    let _ = unsafe {
        SetWindowPos(
            hwnd,
            Some(insert_after),
            origin.x + x,
            origin.y + y,
            w,
            h,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )
    };
    // 静态控件默认窗口底色是白色，显示后立刻同步重绘一次，避免首帧闪白。
    let _ = unsafe { UpdateWindow(hwnd) };
    // 1.51.9:预览窗刚被抬到最上层，会把先建好的原生三键压在下面；立刻把窗控插回预览之上，
    // 保证全窗缓存预览期间右上角关闭按钮仍然可见、可点、有 hover 反馈。
    crate::window_chrome::raise_caption_overlay_above("main", hwnd.0 as isize);
    let main_hwnd_isize = main_hwnd.0 as isize;
    let _ = main_hwnd_isize;
    let mut slot = match OVERLAY.lock() {
        Ok(s) => s,
        Err(_) => return,
    };
    if let Some(prev) = slot.take() {
        let _ = unsafe { ShowWindow(windows::Win32::Foundation::HWND(prev.hwnd as *mut core::ffi::c_void), windows::Win32::UI::WindowsAndMessaging::SW_HIDE) };
        let _ = unsafe { windows::Win32::UI::WindowsAndMessaging::DestroyWindow(windows::Win32::Foundation::HWND(prev.hwnd as *mut core::ffi::c_void)) };
        let _ = unsafe { DeleteObject(HGDIOBJ(prev.hbmp as *mut core::ffi::c_void)) };
    }
    *slot = Some(OverlayState {
        hwnd: hwnd.0 as isize,
        hbmp: hbmp.0 as isize,
        app: app.clone(),
    });
    drop(slot);
    schedule_hide(6000);
    crate::startup_trace("cold-preview-shown");
    log::info!("[cold-preview] 已显示冷启动首屏预览 {key}.jpg 区域=({x},{y},{w},{h})");
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn show_for_cold_tab(_app: &AppHandle, _rect: DockRect, _url: &Url) {}

/// 宿位 place_host 把真实 WebView2 宿主抬到最上层之后调用，再次把预览窗抬到同区最上层
/// （两者同一主窗子窗，Z 序只在兄弟间竞争，不碰其它窗口）。
#[cfg(target_os = "windows")]
pub(crate) fn raise_if_visible() {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        IsWindow, SetWindowPos, HWND_TOP, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW,
    };
    let hwnd_isize = OVERLAY
        .lock()
        .ok()
        .and_then(|g| g.as_ref().map(|s| s.hwnd));
    let Some(raw) = hwnd_isize else { return };
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    if unsafe { IsWindow(Some(hwnd)).as_bool() } {
        let ov_raw = crate::window_chrome::caption_overlay_hwnd("main");
        let insert_after = if ov_raw != 0 {
            HWND(ov_raw as *mut core::ffi::c_void)
        } else {
            HWND_TOP
        };
        let _ = unsafe {
            SetWindowPos(
                hwnd,
                Some(insert_after),
                0,
                0,
                0,
                0,
                SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
            )
        };
        // 预览每抬一次都会压过原生三键 overlay，必须同步把 overlay 插回预览之上，
        // 否则停靠宿位落位抬高预览之后，右上角关闭按钮又被位图盖住、点不到。
        crate::window_chrome::raise_caption_overlay_above("main", raw);
    }
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn raise_if_visible() {}

/// 冷启动接管预览的收尾条件：主界面已挂载 ∧ 首条外链已 Finished ∧ 主界面首页已 Finished，
/// 三者齐备才撤缓存预览，保证撤掉瞬间露出的就是完整真界面（左侧栏不会空白等首页）。
static HANDOFF_MAIN_ATTACHED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);
static HANDOFF_DOCK_FINISHED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);
static HANDOFF_MAIN_PAGE_FINISHED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

fn try_schedule_handoff(delay_ms: u64) {
    use std::sync::atomic::Ordering;
    if !show_overlay_active() {
        return;
    }
    if HANDOFF_MAIN_ATTACHED.load(Ordering::SeqCst)
        && HANDOFF_DOCK_FINISHED.load(Ordering::SeqCst)
        && HANDOFF_MAIN_PAGE_FINISHED.load(Ordering::SeqCst)
    {
        crate::startup_trace("cold-preview-handoff-both-ready");
        schedule_hide(delay_ms);
    }
}

pub(crate) fn on_main_attached() {
    HANDOFF_MAIN_ATTACHED.store(true, std::sync::atomic::Ordering::SeqCst);
    // 兜底：条件迟迟不齐（首页异常等）时 6s 后也要撤掉预览，绝不让静态图一直盖着。
    // 与 show_for_cold_tab 末尾的 6000ms 绝对兜底一致，绝不在真页面尚未首帧合成时掀开。
    if show_overlay_active() {
        schedule_hide(6000);
    }
    try_schedule_handoff(30);
}

/// 主界面已 Finished 后的短交接延迟：只留 1 个 60Hz 帧多一点让合成器落稳，
/// 允许用环境变量做 A/B（默认 24ms，旧值 40ms 可回退对比）。
fn main_handoff_delay_ms() -> u64 {
    std::env::var("IHUI_COLD_HANDOFF_DELAY_MS")
        .ok()
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(24)
}

/// 三条件（主界面已挂载 ∧ 外链页已 Finished ∧ 主界面首页已 Finished）末一项就绪时，
/// 在主线程直接小睡后销毁预览窗，不再多绕「后台计时线程 + 回投主线程」一跳
/// （高负载实测这一跳额外拖 35~45ms，极端负载下曾被同步页内脚本堵出 ~488ms 延迟）。
/// 只允许在主线程回调里调用（hide_now 必须回到创建预览窗的主线程）。
fn finish_handoff_direct() {
    crate::startup_trace("cold-preview-handoff-both-ready");
    let delay_ms = main_handoff_delay_ms();
    if delay_ms > 0 {
        std::thread::sleep(Duration::from_millis(delay_ms));
    }
    crate::startup_trace("cold-preview-hide-direct");
    hide_now();
}

pub(crate) fn on_dock_first_finished() {
    HANDOFF_DOCK_FINISHED.store(true, std::sync::atomic::Ordering::SeqCst);
    // 1.51.7：主界面先 Finished、停靠页后 Finished 时，说明两边都只剩主界面这首帧等待；
    // 旧逻辑不分先后一律按停靠页 480ms 慢等（实测偶发比其他轮次多停 ~0.5s），
    // 这里直接走主界面短延迟交接。
    if show_overlay_active()
        && HANDOFF_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
        && HANDOFF_MAIN_PAGE_FINISHED.load(std::sync::atomic::Ordering::SeqCst)
    {
        finish_handoff_direct();
        return;
    }
    // 停靠页先 Finished 时，还要等 350ms 后注入 240KB 级页内脚本（让它先完成首帧合成），
    // 实测 Finished+68ms 就撤预览会露出一整屏空白浏览器壳约 1s；这里等 480ms，
    // 留出首帧合成时间后再交棒给真实页面。
    try_schedule_handoff(480);
}

pub(crate) fn on_main_page_finished() {
    HANDOFF_MAIN_PAGE_FINISHED.store(true, std::sync::atomic::Ordering::SeqCst);
    if show_overlay_active()
        && HANDOFF_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
        && HANDOFF_DOCK_FINISHED.load(std::sync::atomic::Ordering::SeqCst)
    {
        finish_handoff_direct();
    } else {
        try_schedule_handoff(main_handoff_delay_ms());
    }
}

/// 真实页面加载完成后延迟一小段（让浏览器把首帧组合上去）再收起销毁预览窗。
/// 销毁 Win32 窗口必须回到创建它的主线程，后台线程只负责计时再投递。
pub(crate) fn schedule_hide(delay_ms: u64) {
    #[cfg(target_os = "windows")]
    let app = OVERLAY
        .lock()
        .ok()
        .and_then(|g| g.as_ref().map(|s| s.app.clone()));
    #[cfg(target_os = "windows")]
    let Some(app) = app else { return };
    let _ = std::thread::Builder::new()
        .name("ihui-cold-preview-hide".into())
        .spawn(move || {
            std::thread::sleep(Duration::from_millis(delay_ms));
            #[cfg(target_os = "windows")]
            let _ = app.run_on_main_thread(hide_now);
            #[cfg(not(target_os = "windows"))]
            hide_now();
        });
}

#[cfg(target_os = "windows")]
pub(crate) fn hide_now() {
    use windows::Win32::Graphics::Gdi::{DeleteObject, HGDIOBJ};
    use windows::Win32::UI::WindowsAndMessaging::{DestroyWindow, ShowWindow, SW_HIDE};
    use windows::Win32::Foundation::HWND;
    let state = OVERLAY.lock().ok().and_then(|mut g| g.take());
    let Some(state) = state else { return };
    let hwnd = HWND(state.hwnd as *mut core::ffi::c_void);
    let _ = unsafe {
        ShowWindow(hwnd, SW_HIDE);
        DestroyWindow(hwnd);
        DeleteObject(HGDIOBJ(state.hbmp as *mut core::ffi::c_void))
    };
    crate::startup_trace("cold-preview-hidden");
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn hide_now() {}

/// 冷启动紧急关闭：对当前全窗缓存预览做 DWM cloak 开关（跨线程安全，不依赖主线程消息泵）。
#[cfg(target_os = "windows")]
pub(crate) fn set_current_preview_cloak(on: bool) {
    use windows::Win32::Foundation::HWND;
    let raw = OVERLAY
        .lock()
        .ok()
        .and_then(|g| g.as_ref().map(|s| s.hwnd))
        .unwrap_or(0);
    if raw == 0 {
        return;
    }
    let value: i32 = if on { 1 } else { 0 };
    unsafe {
        let _ = windows::Win32::Graphics::Dwm::DwmSetWindowAttribute(
            HWND(raw as *mut core::ffi::c_void),
            windows::Win32::Graphics::Dwm::DWMWA_CLOAK,
            &value as *const i32 as *const core::ffi::c_void,
            std::mem::size_of::<i32>() as u32,
        );
    }
}

#[cfg(target_os = "windows")]
pub(crate) fn show_overlay_active() -> bool {
    OVERLAY.lock().ok().map(|g| g.is_some()).unwrap_or(false)
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn show_overlay_active() -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preview_key_only_public_own_pages() {
        let ok: Url = "https://fast.aizhs.top:8443/pricing?from=cold".parse().unwrap();
        assert_eq!(preview_key(&ok).as_deref(), Some("pricing"));
        let root: Url = "https://www.aizhs.top/".parse().unwrap();
        assert_eq!(preview_key(&root).as_deref(), Some("index"));
        let private: Url = "https://www.aizhs.top/chat/123".parse().unwrap();
        assert_eq!(preview_key(&private), None);
        let third: Url = "https://example.com/pricing".parse().unwrap();
        assert_eq!(preview_key(&third), None);
    }
}
