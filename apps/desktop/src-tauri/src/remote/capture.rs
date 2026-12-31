// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! WGC（Windows Graphics Capture，系统自带的窗口与屏幕捕获接口）屏幕采集。
//!
//! 采到的帧是显卡里的纹理，全程不落内存，下游直接交给视频处理器转 NV12、
//! 再注册进硬件编码器。采集用自由线程帧池，任意线程都能取帧。

use std::sync::{LazyLock, Mutex};

use windows::core::{factory, BOOL, Interface};
use windows::Graphics::Capture::{
    Direct3D11CaptureFrame, Direct3D11CaptureFramePool, GraphicsCaptureItem, GraphicsCaptureSession,
};
use windows::Graphics::DirectX::Direct3D11::IDirect3DDevice;
use windows::Graphics::DirectX::DirectXPixelFormat;
use windows::Win32::Foundation::{HMODULE, LPARAM, RECT, TRUE};
use windows::Win32::Graphics::Direct3D::D3D_FEATURE_LEVEL_11_0;
use windows::Win32::Graphics::Direct3D11::{
    D3D11CreateDevice, ID3D11Device, ID3D11DeviceContext, ID3D11Multithread, ID3D11Texture2D,
    D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_SDK_VERSION,
};
use windows::Win32::Graphics::Dxgi::IDXGIDevice;
use windows::Win32::Graphics::Gdi::{
    EnumDisplayMonitors, GetMonitorInfoW, HDC, HMONITOR, MONITORINFOEXW,
};
use windows::Win32::System::WinRT::Direct3D11::{
    CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess,
};
use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::WindowsAndMessaging::MONITORINFOF_PRIMARY;

/// 一台显示器在系统里的样子(物理像素坐标 + 工作区 + 有效 DPI)。
/// 序号用于前端/AI 选择要采或操作的显示器;坐标统一是虚拟桌面物理像素。
#[derive(Clone, Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorDescriptor {
    pub index: usize,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub work_x: i32,
    pub work_y: i32,
    pub work_width: i32,
    pub work_height: i32,
    pub dpi_x: u32,
    pub dpi_y: u32,
    pub scale_percent: u32,
    pub primary: bool,
}

#[derive(Clone)]
struct RawMonitor {
    handle: HMONITOR,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
    work_x: i32,
    work_y: i32,
    work_width: i32,
    work_height: i32,
    dpi_x: u32,
    dpi_y: u32,
    primary: bool,
    name: String,
}

pub(crate) fn dpi_scale_percent(dpi_x: u32, dpi_y: u32) -> u32 {
    let dpi = dpi_x.max(dpi_y).max(96) as f64;
    // 96 DPI = 100%;四舍五入到整数百分比(125/150/175/200 等)。
    ((dpi / 96.0) * 100.0).round() as u32
}

unsafe extern "system" fn enum_monitor_proc(
    hmon: HMONITOR,
    _hdc: HDC,
    _rect: *mut RECT,
    data: LPARAM,
) -> BOOL {
    let list = &mut *(data.0 as *mut Vec<RawMonitor>);
    let mut info = MONITORINFOEXW::default();
    info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
    if GetMonitorInfoW(hmon, &mut info.monitorInfo).as_bool() {
        let name: String = String::from_utf16_lossy(
            &info
                .szDevice
                .iter()
                .take_while(|&&c| c != 0)
                .copied()
                .collect::<Vec<u16>>(),
        );
        let r = info.monitorInfo.rcMonitor;
        let wr = info.monitorInfo.rcWork;
        let mut dpi_x = 96u32;
        let mut dpi_y = 96u32;
        if GetDpiForMonitor(hmon, MDT_EFFECTIVE_DPI, &mut dpi_x, &mut dpi_y).is_err()
            || dpi_x == 0
            || dpi_y == 0
        {
            dpi_x = 96;
            dpi_y = 96;
        }
        list.push(RawMonitor {
            handle: hmon,
            x: r.left,
            y: r.top,
            width: r.right - r.left,
            height: r.bottom - r.top,
            work_x: wr.left,
            work_y: wr.top,
            work_width: wr.right - wr.left,
            work_height: wr.bottom - wr.top,
            dpi_x,
            dpi_y,
            primary: (info.monitorInfo.dwFlags & MONITORINFOF_PRIMARY) != 0,
            name,
        });
    }
    TRUE
}

fn raw_monitors() -> Vec<RawMonitor> {
    let mut list: Vec<RawMonitor> = Vec::new();
    let _ = unsafe {
        EnumDisplayMonitors(
            None,
            None,
            Some(enum_monitor_proc),
            LPARAM(&mut list as *mut _ as isize),
        )
    };
    list
}

/// 列出当前激活的显示器。没点亮的虚拟屏不会出现在这里。
pub fn list_monitors() -> Vec<MonitorDescriptor> {
    raw_monitors()
        .into_iter()
        .enumerate()
        .map(|(index, m)| MonitorDescriptor {
            index,
            name: m.name,
            x: m.x,
            y: m.y,
            width: m.width,
            height: m.height,
            work_x: m.work_x,
            work_y: m.work_y,
            work_width: m.work_width,
            work_height: m.work_height,
            dpi_x: m.dpi_x,
            dpi_y: m.dpi_y,
            scale_percent: dpi_scale_percent(m.dpi_x, m.dpi_y),
            primary: m.primary,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dpi_缩放百分比按九十六基准四舍五入() {
        assert_eq!(dpi_scale_percent(96, 96), 100);
        assert_eq!(dpi_scale_percent(120, 120), 125);
        assert_eq!(dpi_scale_percent(144, 144), 150);
        assert_eq!(dpi_scale_percent(192, 192), 200);
        assert_eq!(dpi_scale_percent(0, 0), 100);
    }
}

/// 一帧采到的画面。纹理活到本结构被释放为止；释放时关闭 WGC 帧。
pub struct CapturedFrame {
    texture: ID3D11Texture2D,
    frame: Direct3D11CaptureFrame,
}

impl CapturedFrame {
    pub fn texture(&self) -> &ID3D11Texture2D {
        &self.texture
    }
}

impl Drop for CapturedFrame {
    fn drop(&mut self) {
        let _ = self.frame.Close();
    }
}

/// 一路屏幕采集。同一时刻只允许一个线程轮询取帧。
pub struct ScreenCapture {
    device: ID3D11Device,
    context: ID3D11DeviceContext,
    pool: Direct3D11CaptureFramePool,
    session: GraphicsCaptureSession,
    width: u32,
    height: u32,
    monitor_name: String,
}

/// 截屏路径共享的 D3D11 设备/上下文缓存(进程内长期复用)。
/// 每次截屏都 `D3D11CreateDevice` 冷启动要 30~700ms(生产日志实测 500~700ms);
/// 设备开启多线程保护(`ID3D11Multithread::SetMultithreadProtected`),两块屏并行读回也安全。
static SHARED_CAPTURE_DEVICE: LazyLock<Mutex<Option<(ID3D11Device, ID3D11DeviceContext)>>> =
    LazyLock::new(|| Mutex::new(None));

fn create_capture_device() -> Result<(ID3D11Device, ID3D11DeviceContext), String> {
    let mut device: Option<ID3D11Device> = None;
    let mut context: Option<ID3D11DeviceContext> = None;
    unsafe {
        D3D11CreateDevice(
            None,
            windows::Win32::Graphics::Direct3D::D3D_DRIVER_TYPE_HARDWARE,
            HMODULE::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,
            Some(&[D3D_FEATURE_LEVEL_11_0]),
            D3D11_SDK_VERSION,
            Some(&mut device),
            None,
            Some(&mut context),
        )
        .map_err(|e| format!("创建 D3D11 设备失败：{e}"))?;
    }
    let device = device.ok_or_else(|| "D3D11 设备为空".to_string())?;
    let context = context.ok_or_else(|| "D3D11 上下文为空".to_string())?;
    if let Ok(mt) = device.cast::<ID3D11Multithread>() {
        unsafe {
            let _ = mt.SetMultithreadProtected(true);
        }
    }
    Ok((device, context))
}

fn shared_capture_device() -> Result<(ID3D11Device, ID3D11DeviceContext), String> {
    let mut guard = SHARED_CAPTURE_DEVICE
        .lock()
        .map_err(|_| "截屏设备缓存锁异常".to_string())?;
    if let Some((device, context)) = guard.as_ref() {
        return Ok((device.clone(), context.clone()));
    }
    let (device, context) = create_capture_device()?;
    *guard = Some((device.clone(), context.clone()));
    Ok((device, context))
}

fn reset_shared_capture_device() {
    if let Ok(mut guard) = SHARED_CAPTURE_DEVICE.lock() {
        *guard = None;
    }
}

impl ScreenCapture {
    /// `monitor_index` 为 None 时采主屏。
    pub fn new(monitor_index: Option<usize>) -> Result<Self, String> {
        Self::new_with_device(monitor_index, false)
    }

    /// 截屏专用:复用进程内共享的 D3D11 设备(省掉每次冷建设备 30~700ms,生产日志实测 500~700ms);
    /// 共享设备失效(驱动重置等)时丢缓存自动重建一次。共享设备开了多线程保护,两屏并行读回安全。
    pub fn new_shared(monitor_index: Option<usize>) -> Result<Self, String> {
        match Self::new_with_device(monitor_index, true) {
            Ok(capture) => Ok(capture),
            Err(first) => {
                reset_shared_capture_device();
                Self::new_with_device(monitor_index, true).map_err(|_| first)
            }
        }
    }

    fn new_with_device(monitor_index: Option<usize>, shared_device: bool) -> Result<Self, String> {
        unsafe {
            // 返回失败通常表示已初始化过，忽略即可。
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let monitors = raw_monitors();
        if monitors.is_empty() {
            return Err("没有枚举到可用显示器".to_string());
        }
        let index = monitor_index.unwrap_or_else(|| {
            monitors
                .iter()
                .position(|m| m.primary)
                .unwrap_or(0)
        });
        let target = monitors
            .get(index)
            .ok_or_else(|| format!("显示器序号 {index} 超出范围，当前只有 {} 台", monitors.len()))?
            .clone();

        // 分段打点(排查截屏冷启动慢):设备/采集项/帧池/会话启动各占多少毫秒一看日志就明白。
        let t_dev = std::time::Instant::now();
        let (device, context) = if shared_device {
            shared_capture_device()?
        } else {
            create_capture_device()?
        };
        let dev_ms = t_dev.elapsed().as_millis();

        let dxgi_device: IDXGIDevice = device
            .cast()
            .map_err(|e| format!("取 DXGI 设备失败：{e}"))?;
        let winrt_device: IDirect3DDevice = unsafe {
            CreateDirect3D11DeviceFromDXGIDevice(&dxgi_device)
                .map_err(|e| format!("转 WinRT 设备失败：{e}"))?
                .cast()
                .map_err(|e| format!("取 WinRT 设备接口失败：{e}"))?
        };

        let t_item = std::time::Instant::now();
        let interop = factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()
            .map_err(|e| format!("取采集项工厂失败：{e}"))?;
        let item: GraphicsCaptureItem = unsafe {
            interop
                .CreateForMonitor(target.handle)
                .map_err(|e| format!("为该显示器创建采集项失败：{e}"))?
        };
        let size = item
            .Size()
            .map_err(|e| format!("读取采集项尺寸失败：{e}"))?;
        if size.Width <= 0 || size.Height <= 0 {
            return Err(format!(
                "采集项尺寸无效（{}x{}），该显示器可能未激活",
                size.Width, size.Height
            ));
        }
        let item_ms = t_item.elapsed().as_millis();

        // 三帧缓冲：少一帧容易在编码抖动时丢帧，多一帧只会多占显存。
        let t_pool = std::time::Instant::now();
        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(
            &winrt_device,
            DirectXPixelFormat::B8G8R8A8UIntNormalized,
            3,
            size,
        )
        .map_err(|e| format!("创建帧池失败：{e}"))?;
        let pool_ms = t_pool.elapsed().as_millis();
        let t_start = std::time::Instant::now();
        let session = pool
            .CreateCaptureSession(&item)
            .map_err(|e| format!("创建采集会话失败：{e}"))?;
        session
            .StartCapture()
            .map_err(|e| format!("启动采集失败：{e}"))?;
        // 常驻采集会一直持有会话:必须关掉系统截屏黄框,旧系统不支持则忽略。
        if let Err(err) = session.SetIsBorderRequired(false) {
            log::debug!("[capture] 关闭采集边框失败(系统不支持则忽略): {err}");
        }
        let start_ms = t_start.elapsed().as_millis();
        log::info!(
            "[capture] 采集初始化明细: 设备 {dev_ms}ms, 采集项 {item_ms}ms, 帧池 {pool_ms}ms, 会话启动 {start_ms}ms, 合计 {}ms",
            t_dev.elapsed().as_millis()
        );

        Ok(Self {
            device,
            context,
            pool,
            session,
            width: size.Width as u32,
            height: size.Height as u32,
            monitor_name: target.name,
        })
    }

    /// 是否会采集画面里的系统鼠标指针(用户主动截屏的冻结画面不需要指针，关闭它让成品与微信一致)。
    pub fn set_cursor_capture(&self, enabled: bool) -> Result<(), String> {
        self.session
            .SetIsCursorCaptureEnabled(enabled)
            .map_err(|e| format!("设置光标采集失败：{e}"))
    }

    pub fn device(&self) -> &ID3D11Device {
        &self.device
    }

    pub fn context(&self) -> &ID3D11DeviceContext {
        &self.context
    }

    pub fn width(&self) -> u32 {
        self.width
    }

    pub fn height(&self) -> u32 {
        self.height
    }

    pub fn monitor_name(&self) -> &str {
        &self.monitor_name
    }

    /// 有新帧就返回；没有则立即返回 None，由调用方决定等多久。
    pub fn try_next_frame(&self) -> Option<CapturedFrame> {
        let frame = self.pool.TryGetNextFrame().ok()?;
        let surface = match frame.Surface() {
            Ok(s) => s,
            Err(_) => {
                let _ = frame.Close();
                return None;
            }
        };
        let access = match surface.cast::<IDirect3DDxgiInterfaceAccess>() {
            Ok(a) => a,
            Err(_) => {
                let _ = frame.Close();
                return None;
            }
        };
        let texture = match unsafe { access.GetInterface::<ID3D11Texture2D>() } {
            Ok(t) => t,
            Err(_) => {
                let _ = frame.Close();
                return None;
            }
        };
        Some(CapturedFrame { texture, frame })
    }
}

impl Drop for ScreenCapture {
    fn drop(&mut self) {
        let _ = self.session.Close();
        let _ = self.pool.Close();
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
