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

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use serde_json::{json, Value};
use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Url, Webview,
    WebviewBuilder, WebviewUrl,
};

#[cfg(target_os = "windows")]
use windows::core::w;
#[cfg(target_os = "windows")]
use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, POINT, WPARAM};
#[cfg(target_os = "windows")]
use windows::Win32::Graphics::Gdi::ClientToScreen;
#[cfg(target_os = "windows")]
use windows::Win32::Graphics::Gdi::{
    CombineRgn, CreateRectRgn, CreateRoundRectRgn, DeleteObject, RedrawWindow, SetWindowRgn,
    HGDIOBJ, RGN_OR, RDW_ALLCHILDREN, RDW_FRAME, RDW_INVALIDATE,
    RDW_UPDATENOW,
};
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
    CreateWindowExW, DestroyWindow, FindWindowExW, GetClientRect, GetParent, GetWindowLongPtrW,
    GetWindowRect, IsIconic, SendMessageW, SetParent, SetWindowLongPtrW, SetWindowPos, GWL_STYLE,
    HWND_TOP, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    SWP_NOZORDER, SWP_SHOWWINDOW, WINDOW_EX_STYLE, WINDOW_STYLE, WM_NCDESTROY, WM_NOTIFY,
    WS_CAPTION, WS_CHILD, WS_CLIPCHILDREN, WS_CLIPSIBLINGS, WS_MAXIMIZEBOX, WS_MINIMIZEBOX,
    WS_POPUP, WS_SYSMENU, WS_THICKFRAME, WS_VISIBLE, WM_NCCALCSIZE,
};

const DOCK_TAB_PREFIX: &str = "ihui-dock-tab-";
const DOCK_HOME: &str = "https://aizhs.top/";
const SENTINEL_HOST: &str = "browser.ihui.invalid";
const BROWSER_PROFILE_DIR: &str = "builtin-browser-profile";
const DEFAULT_CONTAINER_ID: &str = "default";
const CONTAINER_FILE: &str = "dock-containers.json";

/// 身份容器的上游代理节点（住宅/机房 IP）。仅作用于该容器的 WebView2 数据目录。
#[derive(Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct DockProxyConfig {
    /// http / https / socks5
    protocol: String,
    host: String,
    port: u16,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    username: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    password: Option<String>,
}

impl DockProxyConfig {
    fn host_for_url(&self) -> String {
        let trimmed = self.host.trim();
        if trimmed.contains(':') && !trimmed.starts_with('[') {
            format!("[{trimmed}]")
        } else {
            trimmed.to_string()
        }
    }

    fn server_arg(&self) -> String {
        format!("{}://{}:{}", self.protocol, self.host_for_url(), self.port)
    }
}

/// 多身份容器：每个容器一份独立 WebView2 数据目录（Cookie / 缓存 / 本地存储互不相通）。
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DockContainer {
    id: String,
    name: String,
    #[serde(default)]
    created_at: u64,
    /// 容器级自定义浏览器标识（桌面 UA）。留空表示沿用 WebView2 默认桌面标识。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    user_agent: Option<String>,
    /// 容器级时区（IANA 名称，如 Asia/Shanghai）；通过 CDP 时区覆盖注入页面。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    timezone: Option<String>,
    /// 容器级页面语言（BCP 47，如 zh-CN）；通过 CDP locale 覆盖注入页面。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    locale: Option<String>,
    /// 容器级 CPU 核心数（navigator.hardwareConcurrency）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    cpu_cores: Option<u32>,
    /// 容器级设备内存 GB（navigator.deviceMemory）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    device_memory: Option<u32>,
    /// 容器级存储配额 MB（navigator.storage.estimate().quota，512/1024/2048/4096/8192）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    storage_quota_mb: Option<u32>,
    /// 容器级 WebGL 厂商字符串（UNMASKED_VENDOR_WEBGL）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    webgl_vendor: Option<String>,
    /// 容器级 WebGL 渲染器字符串（UNMASKED_RENDERER_WEBGL）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    webgl_renderer: Option<String>,
    /// 容器级屏幕宽度（screen.width / availWidth，单位 CSS 像素）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    screen_width: Option<u32>,
    /// 容器级屏幕高度（screen.height / availHeight，单位 CSS 像素）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    screen_height: Option<u32>,
    /// 容器级屏幕缩放（window.devicePixelRatio）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    device_pixel_ratio: Option<f64>,
    /// 容器级屏幕色深（screen.colorDepth / pixelDepth，16/24/30/32）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    screen_color_depth: Option<u32>,
    /// 是否对该容器启用 Canvas 指纹噪声保护（按容器 id 生成稳定确定性扰动）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    canvas_noise: Option<bool>,
    /// 是否对该容器启用 Canvas 文字测宽指纹保护（measureText 亚像素级稳定扰动）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    text_metrics_noise: Option<bool>,
    /// 是否对该容器启用 AudioContext 指纹噪声保护（按容器 id 生成稳定确定性扰动）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    audio_noise: Option<bool>,
    /// 容器级音频采样率（44100 / 48000 Hz），同步 AudioContext / OfflineAudioContext。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    audio_sample_rate: Option<u32>,
    /// 容器级媒体编解码支持档位（standard / extended / minimal）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    media_codec_profile: Option<String>,
    /// 是否对该容器启用 WebGL readPixels 指纹噪声保护（按容器 id 稳定扰动像素）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    webgl_noise: Option<bool>,
    /// 是否对该容器启用 Client Rects / Range 测量噪声保护（亚像素级稳定扰动）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    client_rects_noise: Option<bool>,
    /// 容器级系统平台（navigator.platform，如 Win32 / MacIntel / Linux x86_64）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    platform: Option<String>,
    /// 是否禁用该容器的 WebRTC（隐藏 RTCPeerConnection，防止真实 IP 泄漏）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    disable_web_rtc: Option<bool>,
    /// 容器级最大触摸点数（navigator.maxTouchPoints，0-10）；None 表示沿用默认。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    max_touch_points: Option<u32>,
    /// 容器级 Do Not Track 值（"1" 开启 / "0" 关闭）；None 表示沿用默认。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    do_not_track: Option<String>,
    /// 容器级插件列表模式（"pdf" 仅 PDF 查看器 / "none" 隐藏插件）；None 表示沿用默认。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    plugins_mode: Option<String>,
    /// 容器级摄像头数量（navigator.mediaDevices.enumerateDevices，0-8）；None 表示沿用真实设备。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    camera_count: Option<u32>,
    /// 容器级麦克风数量（0-8）；None 表示沿用真实设备。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    microphone_count: Option<u32>,
    /// 容器级扬声器数量（0-8）；None 表示沿用真实设备。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    speaker_count: Option<u32>,
    /// 容器级地理定位纬度（-90 至 90）；需与经度成对配置。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    geo_latitude: Option<f64>,
    /// 容器级地理定位经度（-180 至 180）；需与纬度成对配置。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    geo_longitude: Option<f64>,
    /// 容器级地理定位精度（米，1-100000）；默认 50。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    geo_accuracy: Option<u32>,
    /// 容器级电池电量百分比（0-100）；None 表示沿用真实电池。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    battery_level: Option<u32>,
    /// 容器级电池充电状态；None 表示沿用真实状态。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    battery_charging: Option<bool>,
    /// 是否屏蔽运动/环境传感器与方向事件。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    disable_sensors: Option<bool>,
    /// 容器级网络类型（navigator.connection.effectiveType）：slow-2g / 2g / 3g / 4g。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    connection_type: Option<String>,
    /// 是否禁用该容器硬件加速（WebView2 启动参数关闭 GPU/2D 加速与合成）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    disable_gpu: Option<bool>,
    /// 容器级 WebRTC 局域网 IP 伪装（私有 IPv4，如 192.168.1.100）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    lan_ip: Option<String>,
    /// 容器级 WebRTC 公网 IP 伪装（srflx/prflx 候选）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    webrtc_public_ip: Option<String>,
    /// 容器级系统字体列表档位（windows / macos / minimal）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    font_profile: Option<String>,
    /// 容器级语音合成列表档位（windows / macos / silent）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    speech_voices: Option<String>,
    /// 容器级 WebGPU 适配器档位（nvidia-rtx3060 / amd-rx6700xt / intel-iris-xe / apple-m2 / disabled）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    webgpu_profile: Option<String>,
    /// 容器级键盘布局档位（us / uk / de / fr）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    keyboard_layout: Option<String>,
    /// 容器级颜色方案媒体查询（light / dark）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    color_scheme: Option<String>,
    /// 容器级减少动态效果媒体查询（reduce / no-preference）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    reduced_motion: Option<String>,
    /// 容器级对比度媒体查询（more / less / no-preference）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    contrast: Option<String>,
    /// 容器级减少透明度媒体查询（reduce / no-preference）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    reduced_transparency: Option<String>,
    /// 容器级强制颜色模式媒体查询（active / none）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    forced_colors: Option<String>,
    /// 容器级反色显示媒体查询（inverted / none）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    inverted_colors: Option<String>,
    /// 容器级色域媒体查询（srgb / p3 / rec2020）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    color_gamut: Option<String>,
    /// 容器级动态范围媒体查询（standard / high）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    dynamic_range: Option<String>,
    /// 容器级减少数据流量媒体查询（reduce / no-preference）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    prefers_reduced_data: Option<String>,
    /// 容器级通知权限状态（granted / denied / default）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    notification_permission: Option<String>,
    /// 容器级摄像头权限状态（granted / denied / default）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    camera_permission: Option<String>,
    /// 容器级麦克风权限状态（granted / denied / default）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    microphone_permission: Option<String>,
    /// 容器级剪贴板权限状态（granted / denied / default，同时作用于 clipboard-read/clipboard-write）。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    clipboard_permission: Option<String>,
    /// 容器级上游代理节点；None 表示沿用系统代理/直连。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    proxy: Option<DockProxyConfig>,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ContainerStore {
    containers: Vec<DockContainer>,
    #[serde(default)]
    active: String,
}

static CONTAINER_STORE: OnceLock<Mutex<Option<ContainerStore>>> = OnceLock::new();

fn default_container() -> DockContainer {
    DockContainer {
        id: DEFAULT_CONTAINER_ID.to_string(),
        name: "默认身份".to_string(),
        created_at: 0,
        user_agent: None,
        timezone: None,
        locale: None,
        cpu_cores: None,
        device_memory: None,
        storage_quota_mb: None,
        webgl_vendor: None,
        webgl_renderer: None,
        screen_width: None,
        screen_height: None,
        device_pixel_ratio: None,
        screen_color_depth: None,
        canvas_noise: None,
        text_metrics_noise: None,
        audio_noise: None,
        audio_sample_rate: None,
        media_codec_profile: None,
        webgl_noise: None,
        client_rects_noise: None,
        platform: None,
        disable_web_rtc: None,
        max_touch_points: None,
        do_not_track: None,
        plugins_mode: None,
        camera_count: None,
        microphone_count: None,
        speaker_count: None,
        geo_latitude: None,
        geo_longitude: None,
        geo_accuracy: None,
        battery_level: None,
        battery_charging: None,
        disable_sensors: None,
        connection_type: None,
        disable_gpu: None,
        lan_ip: None,
        webrtc_public_ip: None,
        font_profile: None,
        speech_voices: None,
        webgpu_profile: None,
        keyboard_layout: None,
        color_scheme: None,
        reduced_motion: None,
        contrast: None,
        reduced_transparency: None,
        forced_colors: None,
        inverted_colors: None,
        color_gamut: None,
        dynamic_range: None,
        prefers_reduced_data: None,
        notification_permission: None,
        camera_permission: None,
        microphone_permission: None,
        clipboard_permission: None,
        proxy: None,
    }
}

fn container_store_path(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let _ = std::fs::create_dir_all(&dir);
    dir.join(CONTAINER_FILE)
}

fn normalize_container_store(mut store: ContainerStore) -> ContainerStore {
    if !store.containers.iter().any(|c| c.id == DEFAULT_CONTAINER_ID) {
        store.containers.insert(0, default_container());
    }
    if !store
        .containers
        .iter()
        .any(|c| c.id == store.active)
    {
        store.active = DEFAULT_CONTAINER_ID.to_string();
    }
    store
}

fn container_lock(app: &AppHandle) -> std::sync::MutexGuard<'static, Option<ContainerStore>> {
    let m = CONTAINER_STORE.get_or_init(|| {
        let loaded = std::fs::read_to_string(container_store_path(app))
            .ok()
            .and_then(|raw| serde_json::from_str::<ContainerStore>(&raw).ok())
            .map(normalize_container_store)
            .unwrap_or_else(|| ContainerStore {
                containers: vec![default_container()],
                active: DEFAULT_CONTAINER_ID.to_string(),
            });
        Mutex::new(Some(loaded))
    });
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

fn save_container_store(app: &AppHandle, store: &ContainerStore) {
    if let Ok(text) = serde_json::to_string_pretty(store) {
        write_json_atomic(&container_store_path(app), &text);
    }
}

fn container_exists(app: &AppHandle, id: &str) -> bool {
    let mut guard = container_lock(app);
    let Some(store) = guard.as_mut() else {
        return id == DEFAULT_CONTAINER_ID;
    };
    *guard = Some(normalize_container_store(store.clone()));
    guard
        .as_ref()
        .map(|s| s.containers.iter().any(|c| c.id == id))
        .unwrap_or(false)
}

/// 新标签默认落入当前选中的身份容器。
pub fn active_container_id(app: &AppHandle) -> String {
    let mut guard = container_lock(app);
    let Some(store) = guard.as_mut() else {
        return DEFAULT_CONTAINER_ID.to_string();
    };
    *guard = Some(normalize_container_store(store.clone()));
    guard
        .as_ref()
        .map(|s| s.active.clone())
        .unwrap_or_else(|| DEFAULT_CONTAINER_ID.to_string())
}

fn container_profile_name(id: &str) -> String {
    if id == DEFAULT_CONTAINER_ID {
        "dock-profile".to_string()
    } else {
        format!("dock-profile-{id}")
    }
}

fn validate_container_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("容器名称不能为空".to_string());
    }
    if trimmed.chars().count() > 24 {
        return Err("容器名称最多 24 个字".to_string());
    }
    Ok(trimmed.to_string())
}

/// 规范化容器自定义浏览器标识：空串表示清除覆盖；拒绝换行/控制字符防止头注入。
fn clean_container_user_agent(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().count() > 512 {
        return Err("浏览器标识最多 512 个字符".to_string());
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("浏览器标识不能包含换行或控制字符".to_string());
    }
    if trimmed.len() < 8 || !trimmed.contains('/') {
        return Err("浏览器标识格式不正确（应类似 Mozilla/5.0 ...）".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

/// 规范化容器时区：支持 UTC 或 IANA 区域名（如 Asia/Shanghai）。
fn clean_container_timezone(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().count() > 64 {
        return Err("时区名称最多 64 个字符".to_string());
    }
    let valid_chars = trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '+' | '-' | '/'));
    let valid_shape = trimmed == "UTC"
        || (trimmed.contains('/')
            && !trimmed.starts_with('/')
            && !trimmed.ends_with('/')
            && !trimmed.contains("..")
            && !trimmed.contains("//"));
    if !valid_chars || !valid_shape {
        return Err("时区格式不正确，请填写 IANA 时区名（如 Asia/Shanghai）或 UTC".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

/// 规范化容器页面语言：BCP 47 形式（如 zh-CN、en-US），下划线自动转连字符。
fn clean_container_locale(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim().replace('_', "-");
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().count() > 35 {
        return Err("语言代码最多 35 个字符".to_string());
    }
    let valid = trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-')
        && !trimmed.starts_with('-')
        && !trimmed.ends_with('-')
        && !trimmed.contains("--");
    if !valid {
        return Err("语言格式不正确，请填写 BCP 47 语言代码（如 zh-CN、en-US）".to_string());
    }
    let normalized = trimmed
        .split('-')
        .enumerate()
        .map(|(idx, part)| {
            if idx == 0 {
                part.to_ascii_lowercase()
            } else if part.len() == 2 {
                part.to_ascii_uppercase()
            } else {
                part.to_string()
            }
        })
        .collect::<Vec<_>>()
        .join("-");
    Ok(Some(normalized))
}

/// 按容器 id 读取环境配置快照（不存在时返回 None）。
fn container_spec_by_id(app: &AppHandle, id: &str) -> Option<DockContainer> {
    let mut guard = container_lock(app);
    let store = guard.as_mut()?;
    *guard = Some(normalize_container_store(store.clone()));
    guard
        .as_ref()?
        .containers
        .iter()
        .find(|c| c.id == id)
        .cloned()
}

/// 读取标签所属身份容器的环境配置。
fn tab_container_spec(app: &AppHandle, tab_id: u64) -> Option<DockContainer> {
    let container_id = {
        let s = state(app);
        s.tabs
            .iter()
            .find(|t| t.id == tab_id)
            .map(|t| t.container.clone())?
    };
    container_spec_by_id(app, &container_id)
}

/// 规范化容器音频采样率：空串清除；仅支持 44100 / 48000 Hz。
fn clean_container_audio_sample_rate(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| matches!(*v, 44100 | 48000))
        .map(Some)
        .ok_or_else(|| "音频采样率仅支持 44100 或 48000 Hz".to_string())
}

/// 规范化容器媒体编解码支持档位：空串清除；仅支持 standard / extended / minimal。
fn clean_container_media_codec_profile(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "standard" | "extended" | "minimal") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("媒体编解码档位仅支持 standard / extended / minimal".to_string())
}

/// 规范化容器 CPU 核心数：空串清除；合法范围 1-128。
fn clean_container_cpu_cores(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| (1..=128).contains(v))
        .map(Some)
        .ok_or_else(|| "CPU 核心数需为 1-128 的整数".to_string())
}

/// 规范化容器设备内存（GB）：空串清除；合法范围 1-64。
fn clean_container_device_memory(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| (1..=64).contains(v))
        .map(Some)
        .ok_or_else(|| "设备内存需为 1-64 的整数（GB）".to_string())
}

/// 规范化容器存储配额（MB）：空串清除；仅支持 512 / 1024 / 2048 / 4096 / 8192。
fn clean_container_storage_quota_mb(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| matches!(*v, 512 | 1024 | 2048 | 4096 | 8192))
        .map(Some)
        .ok_or_else(|| "存储配额仅支持 512 MB / 1 GB / 2 GB / 4 GB / 8 GB".to_string())
}

/// 规范化容器 WebGL 厂商/渲染器字符串：空串清除，拒绝控制字符与超长内容。
fn clean_container_webgl_string(raw: &str, label: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().count() > 160 {
        return Err(format!("{label}最多 160 个字符"));
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err(format!("{label}不能包含换行或控制字符"));
    }
    Ok(Some(trimmed.to_string()))
}

/// 判断容器配置是否属于移动端形态（UA 或系统平台字段命中移动端关键字）。
/// 页面注入脚本与浏览器启动参数共用这一判据，避免触控媒体特征两处漂移。
fn container_spec_is_mobile(spec: &DockContainer) -> bool {
    let ua = spec.user_agent.as_deref().unwrap_or("").to_ascii_lowercase();
    let plat = spec.platform.as_deref().unwrap_or("").to_ascii_lowercase();
    ua.contains("mobile")
        || ua.contains("android")
        || ua.contains("iphone")
        || ua.contains("ipad")
        || plat.contains("iphone")
        || plat.contains("ipad")
        || plat.contains("android")
}

/// 从已转小写的容器 UA 中取指定标记后的首个数字段作为主版本号。
fn container_ua_major_after(ua_lower: &str, marker: &str) -> Option<u32> {
    let idx = ua_lower.find(marker)?;
    let rest = &ua_lower[idx + marker.len()..];
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse().ok()
}

/// 移动端容器需要隐藏的宿主 WebView2 桌面专属 API。
/// 返回 (window 全局键, navigator 键) 两张清单，供注入脚本从 window/原型上删除。
/// 真实移动端 Chrome 的支持门槛：
/// - File System Access 选择器：Android Chrome 132+（此前无接口）；
/// - WebUSB：Android Chrome 117+；Web Serial：Android Chrome 148+（完整支持）；
/// - WebHID：Android Chrome 158+ 且 Android 17+；
/// - Document Picture-in-Picture、Launch Handler、Local Font Access：Android 至今不支持。
/// 非 Android 移动端（iPhone/iPad）一律按不支持处理。
fn container_mobile_hide_desktop_apis(
    spec: &DockContainer,
) -> (Vec<&'static str>, Vec<&'static str>) {
    if !container_spec_is_mobile(spec) {
        return (Vec::new(), Vec::new());
    }
    let ua = spec.user_agent.as_deref().unwrap_or("").to_ascii_lowercase();
    let is_android = ua.contains("android");
    let android_major = container_ua_major_after(&ua, "android ");
    let chrome_major = container_ua_major_after(&ua, "chrome/")
        .or_else(|| container_ua_major_after(&ua, "chromium/"))
        .or_else(|| container_ua_major_after(&ua, "edga/"));
    let below = |value: Option<u32>, min: u32| value.map_or(true, |v| v < min);

    let mut win: Vec<&'static str> = vec![
        "documentPictureInPicture",
        "DocumentPictureInPicture",
        "launchQueue",
        "LaunchQueue",
        "LaunchParams",
        "queryLocalFonts",
        "FontData",
        "getScreenDetails",
        "ScreenDetails",
        "ScreenDetailed",
    ];
    let mut nav: Vec<&'static str> = Vec::new();

    if !is_android || below(chrome_major, 132) {
        win.extend([
            "showOpenFilePicker",
            "showSaveFilePicker",
            "showDirectoryPicker",
        ]);
    }
    if !is_android || below(chrome_major, 117) {
        win.extend([
            "USB",
            "USBConnectionEvent",
            "USBDevice",
            "USBConfiguration",
            "USBInterface",
            "USBAlternateInterface",
            "USBEndpoint",
            "USBInTransferResult",
            "USBOutTransferResult",
            "USBControlTransferParameters",
        ]);
        nav.push("usb");
    }
    if !is_android || below(chrome_major, 148) {
        win.extend(["Serial", "SerialPort"]);
        nav.push("serial");
    }
    if !is_android || below(chrome_major, 158) || below(android_major, 17) {
        win.extend([
            "HID",
            "HIDDevice",
            "HIDConnectionEvent",
            "HIDInputReportEvent",
        ]);
        nav.push("hid");
    }
    (win, nav)
}

/// 容器是否应按宿主平台的滚动条形态使用自动隐藏/叠加滚动条：macOS 默认
/// 叠加滚动条（不占布局宽度，实测 width=0），iOS/Android 移动端同样不占布局；
/// Windows/Linux 桌面 Chrome 为经典滚动条（占 15px 布局宽度）。
fn container_prefers_overlay_scrollbar(spec: &DockContainer) -> bool {
    let ua = spec.user_agent.as_deref().unwrap_or("").to_ascii_lowercase();
    let plat = spec.platform.as_deref().unwrap_or("").to_ascii_lowercase();
    container_spec_is_mobile(spec)
        || ua.contains("macintosh")
        || ua.contains("mac os x")
        || plat.contains("mac")
}

/// 容器平台系统栏占用的屏幕可用区域扣减（宽, 高，单位 CSS 像素）。
/// 真实桌面浏览器不会把 `screen.availHeight` 报成和 `screen.height` 完全相等：
/// macOS 顶部有菜单栏（典型 25px），Windows 底部任务栏（典型 40px），Linux 桌面面板（典型 27px）；
/// 移动端无系统任务栏/菜单栏，可用区域等于屏幕区域。平台未指定时按本机宿主 Windows 口径扣减。
fn container_screen_avail_inset(spec: &DockContainer) -> (u32, u32) {
    if container_spec_is_mobile(spec) {
        return (0, 0);
    }
    let ua = spec.user_agent.as_deref().unwrap_or("").to_ascii_lowercase();
    let plat = spec.platform.as_deref().unwrap_or("").to_ascii_lowercase();
    if ua.contains("macintosh")
        || ua.contains("mac os x")
        || plat.contains("mac")
    {
        (0, 25)
    } else if ua.contains("linux") || ua.contains("x11") || plat.contains("linux") || plat.contains("x11")
    {
        (0, 27)
    } else {
        (0, 40)
    }
}

/// 容器是否需要强制 HDR10 显示色彩配置：实测 Windows WebView2 默认把 CSS
/// `(dynamic-range: high)` 与 `(color: 10)` 判为否，且 CDP 131 没有颜色位深覆盖项、
/// 忽略 dynamic-range 模拟；追加 `--force-color-profile=hdr10` 可让浏览器真实
/// 屏幕信息变成 10bit/component + HDR，同步修复这两项 CSS 媒体查询与 matchMedia。
fn container_force_color_profile(spec: &DockContainer) -> Option<&'static str> {
    if spec.dynamic_range.as_deref().map(str::trim) == Some("high")
        || spec.screen_color_depth == Some(30)
    {
        Some("hdr10")
    } else {
        None
    }
}

/// 供启动期 `--user-agent` 使用的容器浏览器标识。
/// SharedWorker / ServiceWorker 等上下文发起的 WebSocket 握手不继承页面 CDP 的 UA 覆盖，
/// 也不经过按标签的 WebResourceRequested 请求拦截，必须在浏览器进程启动参数里固定 UA。
/// UA 含双引号或反斜杠时不写入命令行，避免破坏 WebView2 参数的引号边界。
fn container_startup_user_agent(spec: &DockContainer) -> Option<&str> {
    let ua = spec.user_agent.as_deref()?.trim();
    if ua.is_empty() || ua.contains('"') || ua.contains('\\') {
        None
    } else {
        Some(ua)
    }
}

/// 容器触控/指针 CSS 媒体特征对应的启动期 Blink 设置。
/// 0 触摸点固定为纯鼠标（fine + hover）；>0 且移动端为触摸优先（coarse + hover:none）；
/// >0 且桌面端为触屏笔记本形态（主指针 fine，同时可用 coarse，悬浮 hover）。
fn container_touch_media_blink_settings(spec: &DockContainer) -> Option<&'static str> {
    let touch = spec.max_touch_points?;
    if touch == 0 {
        Some("primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4")
    } else if container_spec_is_mobile(spec) {
        Some("primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2")
    } else {
        Some("primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=6")
    }
}

/// 真实桌面浏览器窗口外框相对视口多出的逻辑像素：
/// 左右边框共 16px、标签栏/地址栏共 88px。与注入脚本 screenDims 保持同一口径。
const DOCK_SCREEN_OUTER_FRAME_W: u32 = 16;
const DOCK_SCREEN_OUTER_FRAME_H: u32 = 88;

/// 停靠窗实际视口大于容器配置屏幕时，把有效屏幕尺寸撑到至少容纳窗口外框 + 平台系统栏，
/// 保证 `innerWidth <= screen.width`、`outerWidth > innerWidth`、`outer <= avail` 同时成立。
/// 未超过配置屏幕时保持原配置不变；viewport 为 None 时按原配置返回（单测/离线路径）。
/// 撑开或移动端容器在停靠视口方向与屏幕方向相反时交换宽高，保证 `screen.orientation`
/// 与 CSS `orientation` 媒体查询同口径；桌面未撑开的小窗口保留原屏幕方向（竖屏显示器可开横屏小窗）。
fn container_effective_screen_dims(
    spec: &DockContainer,
    viewport: Option<(u32, u32)>,
) -> (Option<u32>, Option<u32>) {
    let (_, inset_y) = container_screen_avail_inset(spec);
    let mut expanded = false;
    let mut sw = spec.screen_width;
    if let (Some(w), Some((vw, _))) = (sw, viewport) {
        if vw > 0 {
            let need_w = vw.saturating_add(DOCK_SCREEN_OUTER_FRAME_W);
            if need_w > w {
                sw = Some(need_w);
                expanded = true;
            }
        }
    }
    let mut sh = spec.screen_height;
    if let (Some(h), Some((_, vh))) = (sh, viewport) {
        if vh > 0 {
            let need_h = vh
                .saturating_add(DOCK_SCREEN_OUTER_FRAME_H)
                .saturating_add(inset_y);
            if need_h > h {
                sh = Some(need_h);
                expanded = true;
            }
        }
    }
    if let (Some(w), Some(h), Some((vw, vh))) = (sw, sh, viewport) {
        if vw > 0
            && vh > 0
            && (container_spec_is_mobile(spec) || expanded)
            && ((vw >= vh) != (w >= h))
        {
            return (Some(h), Some(w));
        }
    }
    (sw, sh)
}

/// 供 CDP 屏幕覆盖读取的当前停靠视口逻辑尺寸（CSS 像素）。
#[cfg(target_os = "windows")]
fn dock_screen_viewport_hint() -> Option<(u32, u32)> {
    let guard = LAST_DOCK_RECT.lock().ok()?;
    let rect = (*guard)?;
    let w = rect.width.round();
    let h = (rect.height - NATIVE_TAB_H as f64).round();
    if w > 0.0 && h > 0.0 {
        Some((w as u32, h as u32))
    } else {
        None
    }
}

#[cfg(not(target_os = "windows"))]
fn dock_screen_viewport_hint() -> Option<(u32, u32)> {
    None
}

/// 把容器环境配置翻译成 CDP 覆盖调用参数（按需生成，空配置不调用）。
fn container_screen_cdp_call(spec: &DockContainer) -> Option<(&'static str, String)> {
    if spec.screen_width.is_none() && spec.screen_height.is_none() && spec.device_pixel_ratio.is_none() {
        return None;
    }
    let (effective_sw, effective_sh) =
        container_effective_screen_dims(spec, dock_screen_viewport_hint());
    let mut payload = json!({
        "width": 0,
        "height": 0,
        "mobile": false,
        "dontSetVisibleSize": true,
    });
    if let Some(dpr) = spec.device_pixel_ratio {
        payload["deviceScaleFactor"] = json!(dpr);
    }
    if let Some(w) = effective_sw {
        payload["screenWidth"] = json!(w);
    }
    if let Some(h) = effective_sh {
        payload["screenHeight"] = json!(h);
    }
    Some(("Emulation.setDeviceMetricsOverride", payload.to_string()))
}

/// 把容器环境配置翻译成 CDP 覆盖调用参数（按需生成，空配置不调用）。
fn container_emulation_cdp_calls(spec: &DockContainer) -> Vec<(&'static str, String)> {
    let mut calls = Vec::new();
    if let Some(tz) = spec.timezone.as_deref().filter(|s| !s.is_empty()) {
        calls.push((
            "Emulation.setTimezoneOverride",
            json!({ "timezoneId": tz }).to_string(),
        ));
    }
    if let Some(locale) = spec.locale.as_deref().filter(|s| !s.is_empty()) {
        calls.push((
            "Emulation.setLocaleOverride",
            json!({ "locale": locale }).to_string(),
        ));
    }
    if let Some(call) = container_screen_cdp_call(spec) {
        calls.push(call);
    }
    calls
}

/// 按 UA + 容器系统平台推导 navigator.platform（与前端注入脚本保持同一套规则）。
fn container_nav_platform_for_ua(ua: &str, platform_override: Option<&str>) -> String {
    if let Some(p) = platform_override.map(str::trim).filter(|s| !s.is_empty()) {
        return p.to_string();
    }
    let lc = ua.to_ascii_lowercase();
    if lc.contains("windows") {
        "Win32".to_string()
    } else if lc.contains("iphone") {
        "iPhone".to_string()
    } else if lc.contains("ipad") {
        "MacIntel".to_string()
    } else if lc.contains("android") {
        "Linux armv8l".to_string()
    } else if lc.contains("macintosh") || lc.contains("mac os x") {
        "MacIntel".to_string()
    } else if lc.contains("cros") {
        "Linux x86_64".to_string()
    } else if lc.contains("linux") {
        "Linux x86_64".to_string()
    } else {
        String::new()
    }
}

/// 从 Android UA 提取系统版本并归一化为三段（例如 Android 14 -> 14.0.0）。
fn container_ua_android_version(ua: &str) -> Option<String> {
    let lc = ua.to_ascii_lowercase();
    let idx = lc.find("android ")?;
    let rest = &ua[idx + "android ".len()..];
    let raw: String = rest
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == '.')
        .collect();
    let mut parts = raw.split('.').filter(|s| !s.is_empty());
    let major = parts.next()?;
    let minor = parts.next().unwrap_or("0");
    let patch = parts.next().unwrap_or("0");
    Some(format!("{major}.{minor}.{patch}"))
}

/// 从 Android UA 的 `Android <版本>; <机型>` 段提取机型（例如 Pixel 8 / Redmi Note 11）。
fn container_ua_android_model(ua: &str) -> String {
    let lc = ua.to_ascii_lowercase();
    let Some(idx) = lc.find("android ") else {
        return String::new();
    };
    let rest = &ua[idx + "android ".len()..];
    let Some(semi) = rest.find(';') else {
        return String::new();
    };
    let after = rest[semi + 1..].trim_start();
    let end = after.find(|c| c == ')' || c == ';').unwrap_or(after.len());
    let mut model = after[..end].trim();
    if let Some(build) = model.find(" Build/") {
        model = model[..build].trim();
    }
    model.to_string()
}

/// 生成 CDP `userAgentMetadata`（让 Sec-CH-UA* 请求头与页面内 userAgentData 保持一致）。
fn container_ua_metadata_value(ua: &str, platform_override: Option<&str>) -> Value {
    let lc = ua.to_ascii_lowercase();
    let android_model = if lc.contains("android") {
        container_ua_android_model(ua)
    } else {
        String::new()
    };
    // 与注入脚本一致：Android/iOS 等移动 UA 优先按 UA 推导系统；桌面 UA 允许按显式系统平台覆盖。
    // 注意 navigator.platform 的 Android 真值是 "Linux armv8l"，不能拿它反推 OS 为 Linux。
    let info: (&str, String, &str) = if lc.contains("android") {
        (
            "Android",
            container_ua_android_version(ua).unwrap_or_else(|| "14.0.0".to_string()),
            "arm",
        )
    } else if let Some(p) = platform_override.map(str::trim).filter(|s| !s.is_empty()) {
        let pl = p.to_ascii_lowercase();
        if pl.starts_with("win") {
            ("Windows", "10.0.0".to_string(), "x86")
        } else if pl.contains("mac") {
            ("macOS", "14.6.0".to_string(), "arm")
        } else if pl.contains("iphone") || pl.contains("ipad") || pl.contains("ios") {
            ("iOS", "17.5.0".to_string(), "arm")
        } else if pl.contains("android") {
            ("Android", "14.0.0".to_string(), "arm")
        } else if pl.contains("linux") {
            (
                "Linux",
                "6.8.0".to_string(),
                if pl.contains("arm") || pl.contains("aarch") { "arm" } else { "x86" },
            )
        } else {
            (p, "10.0.0".to_string(), "x86")
        }
    } else if lc.contains("windows") {
        ("Windows", "10.0.0".to_string(), "x86")
    } else if lc.contains("iphone") {
        ("iOS", "17.5.0".to_string(), "arm")
    } else if lc.contains("ipad") {
        ("iOS", "17.5.0".to_string(), "arm")
    } else if lc.contains("macintosh") || lc.contains("mac os x") {
        ("macOS", "14.6.0".to_string(), "arm")
    } else if lc.contains("cros") {
        ("Chrome OS", "15.0.0".to_string(), "x86")
    } else if lc.contains("linux") {
        ("Linux", "6.8.0".to_string(), "x86")
    } else {
        ("Windows", "10.0.0".to_string(), "x86")
    };
    let major = ["edg/", "chrome/", "chromium/", "opr/"]
        .iter()
        .find_map(|prefix| {
            lc.find(prefix).and_then(|idx| {
                let rest = &ua[idx + prefix.len()..];
                let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
                (!digits.is_empty()).then_some(digits)
            })
        })
        .unwrap_or_else(|| "131".to_string());
    let full = format!("{major}.0.0.0");
    let is_edge = lc.contains("edg/");
    let brand_names: [&str; 3] = if is_edge {
        ["Not_A Brand", "Chromium", "Microsoft Edge"]
    } else {
        ["Not_A Brand", "Chromium", "Google Chrome"]
    };
    // 与页面注入脚本和真实 Chromium 一致：GREASE 品牌 Not_A Brand 固定 24，
    // 其他品牌才跟随主版本号（此前误把 24 也写成主版本，导致顶层请求头与页面 userAgentData 对不上）。
    let brand_version = |brand: &str| if brand == "Not_A Brand" { "24".to_string() } else { major.clone() };
    let brands: Vec<Value> = brand_names
        .iter()
        .map(|brand| json!({ "brand": brand, "version": brand_version(brand) }))
        .collect();
    let full_version_list: Vec<Value> = brand_names
        .iter()
        .map(|brand| {
            let version = if *brand == "Not_A Brand" {
                "24.0.0.0".to_string()
            } else {
                full.clone()
            };
            json!({ "brand": brand, "version": version })
        })
        .collect();
    let mobile = lc.contains("mobile")
        || lc.contains("android")
        || lc.contains("iphone")
        || lc.contains("ipad");
    json!({
        "brands": brands,
        "fullVersionList": full_version_list,
        "platform": info.0,
        "platformVersion": info.1,
        "architecture": info.2,
        "model": android_model,
        "mobile": mobile,
        "bitness": "64",
        "wow64": false,
    })
}

/// 由语言标签推导浏览器语言列表（如 zh-CN -> ["zh-CN", "zh"]），与 Accept-Language 共用同一套口径。
fn locale_language_list(locale: &str) -> Vec<String> {
    let normalized = locale.trim().replace('_', "-");
    if normalized.is_empty() {
        return Vec::new();
    }
    let primary = normalized.split('-').next().unwrap_or("");
    let mut list = vec![normalized.clone()];
    if !primary.is_empty() && !primary.eq_ignore_ascii_case(&normalized) {
        list.push(primary.to_string());
    }
    list
}

/// 生成与容器语言标签一致的 Accept-Language 语言列表；WebView2/Chromium 会按顺序自动补 q 权重。
fn accept_language_for_locale(locale: &str) -> String {
    locale_language_list(locale).join(",")
}

/// 生成与 Chromium 原生一致的 Accept-Language 请求头权重（ja-JP,ja;q=0.9）。
fn accept_language_header_for_locale(locale: &str) -> String {
    let list = locale_language_list(locale);
    if list.is_empty() {
        return String::new();
    }
    if list.len() == 1 {
        return list[0].clone();
    }
    let mut out = String::new();
    for (idx, lang) in list.iter().enumerate() {
        if idx == 0 {
            out.push_str(lang);
        } else {
            out.push_str(&format!(",{lang};q={:.1}", 0.9 - 0.1 * (idx as f64 - 1.0)));
        }
    }
    out
}

/// 每个标签当前应下发的 Accept-Language 覆盖值；Worker 专用线程发起的脚本请求
/// 不经过 CDP 顶层 locale 覆盖，需要靠 WebView2 请求拦截层按此表补齐，清空容器时移除。
fn dock_request_accept_language() -> &'static Mutex<HashMap<u64, String>> {
    static MAP: OnceLock<Mutex<HashMap<u64, String>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn set_dock_request_accept_language(tab_id: u64, locale: Option<&str>) {
    let value = locale
        .map(accept_language_header_for_locale)
        .filter(|v| !v.is_empty());
    let mut map = dock_request_accept_language()
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    match value {
        Some(v) => {
            map.insert(tab_id, v);
        }
        None => {
            map.remove(&tab_id);
        }
    }
}

fn dock_request_accept_language_for(tab_id: u64) -> Option<String> {
    dock_request_accept_language()
        .lock()
        .ok()
        .and_then(|m| m.get(&tab_id).cloned())
}

/// 跨域 OOPIF 请求由 WebView2 浏览器进程重新生成 Client Hints，不继承顶层 CDP 的
/// userAgentMetadata（实测会退回宿主 Windows + Edge 版本）。请求拦截层按容器有效 UA
/// 与平台覆盖重写这些请求头，使子帧首包与页面内指纹一致。
#[derive(Clone)]
struct DockRequestClientHints {
    sec_ch_ua: String,
    sec_ch_ua_mobile: String,
    sec_ch_ua_platform: String,
    full_version: String,
    full_version_list: String,
    platform_version: String,
    architecture: String,
    bitness: String,
    model: String,
    wow64: String,
    form_factors: String,
}

#[derive(Clone)]
struct DockRequestUaIdentity {
    user_agent: String,
    client_hints: Option<DockRequestClientHints>,
}

const DOCK_CLIENT_HINT_HEADERS: [&str; 11] = [
    "Sec-CH-UA",
    "Sec-CH-UA-Mobile",
    "Sec-CH-UA-Platform",
    "Sec-CH-UA-Full-Version",
    "Sec-CH-UA-Full-Version-List",
    "Sec-CH-UA-Platform-Version",
    "Sec-CH-UA-Arch",
    "Sec-CH-UA-Bitness",
    "Sec-CH-UA-Model",
    "Sec-CH-UA-WoW64",
    "Sec-CH-UA-Form-Factors",
];

fn dock_request_ua_identities() -> &'static Mutex<HashMap<u64, DockRequestUaIdentity>> {
    static MAP: OnceLock<Mutex<HashMap<u64, DockRequestUaIdentity>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn set_dock_request_ua_identity(tab_id: u64, identity: Option<DockRequestUaIdentity>) {
    let mut map = dock_request_ua_identities()
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    match identity {
        Some(v) => {
            map.insert(tab_id, v);
        }
        None => {
            map.remove(&tab_id);
        }
    }
}

fn dock_request_ua_identity_for(tab_id: u64) -> Option<DockRequestUaIdentity> {
    dock_request_ua_identities()
        .lock()
        .ok()
        .and_then(|m| m.get(&tab_id).cloned())
}

/// 每个标签按容器字体档位计算出的隐藏宿主字体族（小写）：CDP Fetch 响应拦截层
/// 重写跨域样式表时使用，与页面注入脚本共用 container_font_isolation_plan 同一份清单。
fn dock_request_blocked_local_fonts() -> &'static Mutex<HashMap<u64, Vec<String>>> {
    static MAP: OnceLock<Mutex<HashMap<u64, Vec<String>>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn set_dock_request_blocked_local_fonts(tab_id: u64, blocked: Option<Vec<String>>) {
    let mut map = dock_request_blocked_local_fonts()
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    match blocked {
        Some(v) if !v.is_empty() => {
            map.insert(tab_id, v);
        }
        _ => {
            map.remove(&tab_id);
        }
    }
}

fn dock_request_blocked_local_fonts_for(tab_id: u64) -> Vec<String> {
    dock_request_blocked_local_fonts()
        .lock()
        .ok()
        .and_then(|m| m.get(&tab_id).cloned())
        .unwrap_or_default()
}

fn dock_request_container_ids() -> &'static Mutex<HashMap<u64, String>> {
    static MAP: OnceLock<Mutex<HashMap<u64, String>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn set_dock_request_container_id(tab_id: u64, container_id: Option<&str>) {
    let mut map = dock_request_container_ids()
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    match container_id {
        Some(v) => {
            map.insert(tab_id, v.to_string());
        }
        None => {
            map.remove(&tab_id);
        }
    }
}

fn container_worker_preludes() -> &'static Mutex<HashMap<String, String>> {
    static MAP: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn clear_container_worker_prelude(container_id: &str) {
    container_worker_preludes()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(container_id);
}

fn set_container_worker_prelude(container_id: &str, prelude: &str) {
    if container_id.is_empty() || prelude.is_empty() {
        return;
    }
    container_worker_preludes()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(container_id.to_string(), prelude.to_string());
}

/// 合成 Worker 引导脚本响应所需的容器 Worker 前置脚本。
/// 页面侧会被改写到带 `__ihui_worker_wrap=1` 标记的同源脚本 URL，本函数按查询参数
/// 取回原脚本地址与经典/模块类型，把容器指纹前置脚本与 `importScripts`/`import`
/// 拼成完整脚本，由请求拦截层作为同源 JavaScript 响应返回。
/// 专用 Worker 与 SharedWorker 共用该通道，避免专用 Worker 落到 blob: 包装地址后
/// `location.host` 为空，导致 Worker 内用相对地址构造 WebSocket 等行为与原生不一致。
/// 仅处理 Worker/SharedWorker：实测 WebView2 的 ServiceWorker 脚本下载绕过该拦截层
/// （会直达源站并因包装查询串 404），ServiceWorker 注册保持原样不改写。
fn dock_worker_wrapper_script(tab_id: u64, uri: &str) -> Option<String> {
    let parsed = Url::parse(uri).ok()?;
    let mut is_wrap = false;
    let mut kind = String::new();
    let mut is_module = false;
    let mut orig = String::new();
    for (key, value) in parsed.query_pairs() {
        match key.as_ref() {
            "__ihui_worker_wrap" => is_wrap = value == "1",
            "__ihui_worker_kind" => kind = value.into_owned(),
            "__ihui_worker_module" => is_module = value == "1",
            "__ihui_worker_orig" => orig = value.into_owned(),
            _ => {}
        }
    }
    if !is_wrap || orig.is_empty() || (kind != "shared" && kind != "worker") {
        return None;
    }
    let container_id = dock_request_container_ids()
        .lock()
        .ok()
        .and_then(|m| m.get(&tab_id).cloned())?;
    let prelude = container_worker_preludes()
        .lock()
        .ok()
        .and_then(|m| m.get(&container_id).cloned())?;
    let orig_json = serde_json::to_string(&orig).ok()?;
    let mut body = format!(
        "const __IHUI_ORIG_BASE_URL__ = {orig_json};\n{prelude}\n;"
    );
    if is_module {
        // ES 模块的静态 import 会被提升到整段脚本之前执行，导致原脚本先于容器前置脚本运行；
        // 这里与 blob 包装通道一致改用动态 import，保证前置脚本先落地再加载原模块。
        body.push_str(&format!("await import({orig_json});"));
    } else {
        body.push_str(&format!("importScripts({orig_json});"));
    }
    Some(body)
}

fn service_worker_prelude_hashes() -> &'static Mutex<HashMap<String, u64>> {
    static MAP: OnceLock<Mutex<HashMap<String, u64>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

static SERVICE_WORKER_EVAL_SEQ: AtomicU64 = AtomicU64::new(7401);

#[cfg(target_os = "windows")]
fn service_worker_eval_waiters(
) -> &'static Mutex<HashMap<String, (u64, std::sync::mpsc::Sender<String>)>> {
    static MAP: OnceLock<
        Mutex<HashMap<String, (u64, std::sync::mpsc::Sender<String>)>>,
    > = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn service_worker_eval_request_id() -> u64 {
    SERVICE_WORKER_EVAL_SEQ.fetch_add(1, Ordering::Relaxed)
}

/// 校验暂停期 `Runtime.evaluate` 的回执：只有拿到本次递增 id 且没有协议错误/JS 异常才算
/// 容器 prelude 已真正写入 ServiceWorker 全局，避免把异步投递成功的空壳当注入成功。
/// 重试必须换新 id：同一会话重复投递同一 id 会被 Chromium 以 `Duplicate id in protocol
/// request` 拒绝，旧待回执请求还会把会话卡住导致 ServiceWorker 一直停在等调试器状态。
fn service_worker_eval_ok(reply: &str) -> bool {
    let Ok(v) = serde_json::from_str::<Value>(reply) else {
        return false;
    };
    v.get("id")
        .and_then(Value::as_u64)
        .is_some_and(|id| id >= 7401)
        && v.get("error").is_none()
        && v.get("result")
            .and_then(|r| r.get("exceptionDetails"))
            .is_none()
}

fn worker_prelude_hash(prelude: &str) -> u64 {
    use std::hash::{Hash, Hasher};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    prelude.hash(&mut hasher);
    hasher.finish()
}

fn service_worker_watch_generation() -> &'static Mutex<HashMap<u64, u64>> {
    static MAP: OnceLock<Mutex<HashMap<u64, u64>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 每次文档加载完成给该标签分配新的代号；旧页面加载派出的轮询任务看到代号变化即自行退出，
/// 避免多次导航叠加后台任务。
fn arm_service_worker_watch(tab_id: u64) -> u64 {
    let mut map = service_worker_watch_generation()
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    let next = map.get(&tab_id).copied().unwrap_or(0).saturating_add(1);
    map.insert(tab_id, next);
    next
}

/// 已经给该标签注册过 CDP 自动附加监听（每个标签只注册一次，跟随 WebView 生命周期）。
fn service_worker_autoattach_tabs() -> &'static Mutex<std::collections::HashSet<u64>> {
    static SET: OnceLock<Mutex<std::collections::HashSet<u64>>> = OnceLock::new();
    SET.get_or_init(|| Mutex::new(std::collections::HashSet::new()))
}

fn service_worker_watch_alive(tab_id: u64, generation: u64) -> bool {
    service_worker_watch_generation()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&tab_id)
        .copied()
        == Some(generation)
}
fn dock_format_brand_list(list: &[Value], version_key: &str) -> Option<String> {
    let parts: Vec<String> = list
        .iter()
        .filter_map(|item| {
            let brand = item.get("brand")?.as_str()?;
            let version = item.get(version_key)?.as_str()?;
            Some(format!("\"{brand}\";v=\"{version}\""))
        })
        .collect();
    (!parts.is_empty()).then(|| parts.join(", "))
}

fn container_request_ua_identity(
    effective_ua: Option<&str>,
    platform_override: Option<&str>,
) -> Option<DockRequestUaIdentity> {
    let ua = effective_ua?.trim();
    if ua.is_empty() {
        return None;
    }
    let lc = ua.to_ascii_lowercase();
    let is_chromium = lc.contains("chrome/")
        || lc.contains("chromium/")
        || lc.contains("edg/")
        || lc.contains("opr/")
        || lc.contains("crios/");
    if !is_chromium {
        return Some(DockRequestUaIdentity {
            user_agent: ua.to_string(),
            client_hints: None,
        });
    }
    let meta = container_ua_metadata_value(ua, platform_override);
    let sec_ch_ua = dock_format_brand_list(meta.get("brands")?.as_array()?, "version")?;
    let full_version_list =
        dock_format_brand_list(meta.get("fullVersionList")?.as_array()?, "version")?;
    let major = meta
        .get("brands")
        .and_then(Value::as_array)
        .and_then(|b| b.last())
        .and_then(|b| b.get("version"))
        .and_then(Value::as_str)
        .unwrap_or("131");
    let mobile = meta.get("mobile").and_then(Value::as_bool).unwrap_or(false);
    let platform = meta.get("platform").and_then(Value::as_str).unwrap_or("");
    let notes = DockRequestClientHints {
        sec_ch_ua,
        sec_ch_ua_mobile: if mobile { "?1" } else { "?0" }.to_string(),
        sec_ch_ua_platform: format!("\"{platform}\""),
        full_version: format!("\"{major}.0.0.0\""),
        full_version_list,
        platform_version: format!(
            "\"{}\"",
            meta.get("platformVersion")
                .and_then(Value::as_str)
                .unwrap_or("10.0.0")
        ),
        architecture: format!(
            "\"{}\"",
            meta.get("architecture")
                .and_then(Value::as_str)
                .unwrap_or("x86")
        ),
        bitness: format!(
            "\"{}\"",
            meta.get("bitness").and_then(Value::as_str).unwrap_or("64")
        ),
        model: format!(
            "\"{}\"",
            meta.get("model").and_then(Value::as_str).unwrap_or("")
        ),
        wow64: if meta.get("wow64").and_then(Value::as_bool).unwrap_or(false) {
            "?1".to_string()
        } else {
            "?0".to_string()
        },
        form_factors: if mobile { "\"Mobile\"" } else { "\"Desktop\"" }.to_string(),
    };
    Some(DockRequestUaIdentity {
        user_agent: ua.to_string(),
        client_hints: Some(notes),
    })
}

fn sync_dock_request_identity(
    tab_id: u64,
    spec: Option<&DockContainer>,
    effective_ua: Option<&str>,
) {
    set_dock_request_accept_language(tab_id, spec.and_then(|c| c.locale.as_deref()));
    set_dock_request_container_id(tab_id, spec.map(|c| c.id.as_str()));
    let blocked_local_fonts = spec
        .and_then(|c| c.font_profile.as_deref())
        .map(|profile| {
            container_font_isolation_plan(
                profile,
                container_installed_font_families(),
                container_font_substitute_names(),
            )
            .2
        });
    set_dock_request_blocked_local_fonts(tab_id, blocked_local_fonts);
    let platform = spec.and_then(|c| c.platform.as_deref());
    set_dock_request_ua_identity(
        tab_id,
        container_request_ua_identity(effective_ua, platform),
    );
}

/// 把自定义 UA 同步下发到 CDP 层：浏览器请求头里的 User-Agent 与
/// Sec-CH-UA / Sec-CH-UA-Platform / Sec-CH-UA-Mobile 才能和页面内指纹一致。
/// 非 Chromium UA 不带 userAgentMetadata，避免凭空冒出 Client Hints 请求头。
fn ua_override_cdp_call(
    ua: &str,
    platform_override: Option<&str>,
    locale: Option<&str>,
) -> (&'static str, String) {
    let trimmed = ua.trim();
    let nav_platform = container_nav_platform_for_ua(trimmed, platform_override);
    let lc = trimmed.to_ascii_lowercase();
    let is_chromium = lc.contains("chrome/")
        || lc.contains("chromium/")
        || lc.contains("edg/")
        || lc.contains("opr/")
        || lc.contains("crios/");
    let mut payload = json!({ "userAgent": trimmed });
    if !nav_platform.is_empty() {
        payload["platform"] = json!(nav_platform);
    }
    if is_chromium {
        payload["userAgentMetadata"] = container_ua_metadata_value(trimmed, platform_override);
    }
    if let Some(locale) = locale.map(str::trim).filter(|s| !s.is_empty()) {
        payload["acceptLanguage"] = json!(accept_language_for_locale(locale));
    }
    ("Emulation.setUserAgentOverride", payload.to_string())
}

/// 清空 CDP 自定义 UA 覆盖（传入空 userAgent 会恢复 WebView2 原生默认值）。
fn ua_clear_cdp_call() -> (&'static str, String) {
    ("Emulation.setUserAgentOverride", json!({ "userAgent": "" }).to_string())
}

/// 决定 CDP 层的有效 UA：容器自定义 UA 或站点移动版 UA 优先；
/// 只配了系统平台或语言时回落到宿主默认 UA，用来补齐 Client Hints 平台与 Accept-Language。
fn container_cdp_effective_user_agent<'a>(
    desired_ua: Option<&'a str>,
    platform_override: Option<&str>,
    default_ua: Option<&'a str>,
    locale: Option<&str>,
) -> Option<&'a str> {
    let explicit = desired_ua.map(str::trim).filter(|s| !s.is_empty());
    if explicit.is_some() {
        return explicit;
    }
    let platform = platform_override.map(str::trim).filter(|s| !s.is_empty());
    if platform.is_some() {
        return default_ua.map(str::trim).filter(|s| !s.is_empty());
    }
    let has_locale = locale.map(str::trim).is_some_and(|s| !s.is_empty());
    if has_locale {
        return default_ua.map(str::trim).filter(|s| !s.is_empty());
    }
    None
}

/// 生成一条 UA/Client Hints/Accept-Language 的 CDP 覆盖调用；无需要覆盖时清空恢复宿主默认。
fn container_ua_cdp_call(
    desired_ua: Option<&str>,
    platform_override: Option<&str>,
    default_ua: Option<&str>,
    locale: Option<&str>,
) -> (&'static str, String) {
    match container_cdp_effective_user_agent(desired_ua, platform_override, default_ua, locale) {
        Some(ua) => ua_override_cdp_call(ua, platform_override, locale),
        None => ua_clear_cdp_call(),
    }
}

/// 容器环境 CDP 调用集合：时区/语言 + 按需 UA 元数据与 Accept-Language 覆盖。
/// 只配置了系统平台或语言、没填自定义 UA 时，用宿主默认 UA 补齐 Client Hints 平台和请求语言，
/// 避免请求头 Sec-CH-UA-Platform / Accept-Language 与页面内指纹对不上。
fn container_cdp_env_calls(
    spec: &DockContainer,
    desired_ua: Option<&str>,
    default_ua: Option<&str>,
) -> Vec<(&'static str, String)> {
    let mut calls = container_emulation_cdp_calls(spec);
    if let Some(call) = container_media_cdp_call_merged(spec, None) {
        calls.push(call);
    }
    let platform = spec.platform.as_deref();
    let locale = spec.locale.as_deref();
    if container_cdp_effective_user_agent(desired_ua, platform, default_ua, locale).is_some() {
        calls.push(container_ua_cdp_call(
            desired_ua, platform, default_ua, locale,
        ));
    }
    calls
}

/// 规范化容器屏幕宽/高：空串清除；分别限制 800-7680 / 600-4320 的整数。
fn clean_container_screen_dimension(
    raw: &str,
    label: &str,
    min: u32,
    max: u32,
) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| (min..=max).contains(v))
        .map(Some)
        .ok_or_else(|| format!("{label}需为 {min}-{max} 的整数"))
}

/// 规范化容器屏幕缩放（devicePixelRatio）：空串清除；范围 0.5-4，保留两位小数。
fn clean_container_device_pixel_ratio(raw: &str) -> Result<Option<f64>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite() && (0.5..=4.0).contains(v))
        .map(|v| Some((v * 100.0).round() / 100.0))
        .ok_or_else(|| "屏幕缩放需为 0.5-4 之间的数字".to_string())
}

/// 规范化容器屏幕色深（screen.colorDepth / pixelDepth）：空串清除；仅接受 16 / 24 / 30 / 32。
fn clean_container_screen_color_depth(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| matches!(v, 16 | 24 | 30 | 32))
        .map(Some)
        .ok_or_else(|| "屏幕色深仅支持 16 / 24 / 30 / 32 位".to_string())
}

/// 规范化容器网络类型（navigator.connection.effectiveType）：空串清除，仅接受四档预设。
fn clean_container_connection_type(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "slow-2g" | "2g" | "3g" | "4g") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("网络类型仅支持 slow-2g / 2g / 3g / 4g".to_string())
}

/// 容器网络类型对应的 RTT(ms)、下行带宽(Mbps)与省流量标记，主页面与 Worker 共用同一口径。
fn connection_type_metrics(net: &str) -> (u32, f64, bool) {
    match net {
        "slow-2g" => (2000u32, 0.05f64, true),
        "2g" => (1400u32, 0.25f64, true),
        "3g" => (300u32, 1.5f64, false),
        _ => (50u32, 10.0f64, false),
    }
}

/// 判断 IPv4 是否属于可伪装的局域网私有/链路本地网段。
fn is_private_lan_ipv4(raw: &str) -> bool {
    let Ok(ip) = raw.parse::<std::net::Ipv4Addr>() else {
        return false;
    };
    let o = ip.octets();
    o[0] == 10
        || (o[0] == 172 && (16..=31).contains(&o[1]))
        || (o[0] == 192 && o[1] == 168)
        || (o[0] == 169 && o[1] == 254)
}

/// 规范化容器 WebRTC 局域网 IP：空串清除，仅接受私有/链路本地 IPv4。
fn clean_container_lan_ip(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if !is_private_lan_ipv4(trimmed) {
        return Err(
            "局域网 IP 需为 192.168.x.x / 10.x.x.x / 172.16-31.x.x 格式".to_string(),
        );
    }
    Ok(Some(trimmed.to_string()))
}

/// 判断 IPv4 是否为可用于 WebRTC 伪装的公网地址（排除内网/回环/保留段）。
fn is_public_ipv4(raw: &str) -> bool {
    let Ok(ip) = raw.parse::<std::net::Ipv4Addr>() else {
        return false;
    };
    let o = ip.octets();
    if o[0] == 0
        || o[0] == 10
        || o[0] == 127
        || o[0] >= 224
        || (o[0] == 100 && (64..=127).contains(&o[1]))
        || (o[0] == 169 && o[1] == 254)
        || (o[0] == 172 && (16..=31).contains(&o[1]))
        || (o[0] == 192 && o[1] == 168)
        || (o[0] == 192 && o[1] == 0 && (o[2] == 0 || o[2] == 2))
        || (o[0] == 198 && (o[1] == 18 || o[1] == 19))
        || (o[0] == 198 && o[1] == 51 && o[2] == 100)
        || (o[0] == 203 && o[1] == 0 && o[2] == 113)
    {
        return false;
    }
    true
}

/// 规范化容器 WebRTC 公网 IP：空串清除，仅接受公网 IPv4。
fn clean_container_webrtc_public_ip(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if !is_public_ipv4(trimmed) {
        return Err("公网 IP 需为有效的公网 IPv4 地址".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

/// 规范化容器系统字体列表档位：空串清除，仅接受 windows / macos / minimal。
fn clean_container_font_profile(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "windows" | "macos" | "minimal") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("字体列表仅支持 windows / macos / minimal".to_string())
}

/// 规范化容器语音合成列表档位：空串清除，仅接受 windows / macos / silent。
fn clean_container_speech_voices(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "windows" | "macos" | "silent") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("语音合成列表仅支持 windows / macos / silent".to_string())
}

/// 规范化容器 WebGPU 适配器档位：空串清除。
fn clean_container_webgpu_profile(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(
        trimmed,
        "nvidia-rtx3060" | "amd-rx6700xt" | "intel-iris-xe" | "apple-m2" | "disabled"
    ) {
        return Ok(Some(trimmed.to_string()));
    }
    Err("WebGPU 适配器仅支持 nvidia-rtx3060 / amd-rx6700xt / intel-iris-xe / apple-m2 / disabled"
        .to_string())
}

/// 规范化容器键盘布局档位：空串清除，仅接受 us / uk / de / fr。
fn clean_container_keyboard_layout(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "us" | "uk" | "de" | "fr") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("键盘布局仅支持 us / uk / de / fr".to_string())
}

/// 规范化容器颜色方案媒体查询：空串清除，仅接受 light / dark。
fn clean_container_color_scheme(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "light" | "dark") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("颜色方案仅支持 light / dark".to_string())
}

/// 规范化容器减少动态效果媒体查询：空串清除，仅接受 reduce / no-preference。
fn clean_container_reduced_motion(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "reduce" | "no-preference") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("动态效果偏好仅支持 reduce / no-preference".to_string())
}

/// 规范化容器对比度媒体查询：空串清除，仅接受 more / less / no-preference。
fn clean_container_contrast(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "more" | "less" | "no-preference") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("对比度偏好仅支持 more / less / no-preference".to_string())
}

/// 规范化容器减少透明度媒体查询：空串清除，仅接受 reduce / no-preference。
fn clean_container_reduced_transparency(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "reduce" | "no-preference") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("减少透明度偏好仅支持 reduce / no-preference".to_string())
}

/// 规范化容器强制颜色模式媒体查询：空串清除，仅接受 active / none。
fn clean_container_forced_colors(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "active" | "none") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("强制颜色模式仅支持 active / none".to_string())
}

/// 规范化容器反色显示媒体查询：空串清除，仅接受 inverted / none。
fn clean_container_inverted_colors(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "inverted" | "none") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("反色显示偏好仅支持 inverted / none".to_string())
}

/// 规范化容器色域媒体查询：空串清除，仅接受 srgb / p3 / rec2020。
fn clean_container_color_gamut(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "srgb" | "p3" | "rec2020") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("色域偏好仅支持 srgb / p3 / rec2020".to_string())
}

/// 规范化容器动态范围媒体查询：空串清除，仅接受 standard / high。
fn clean_container_dynamic_range(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "standard" | "high") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("动态范围仅支持 standard / high".to_string())
}

/// 规范化容器减少数据流量媒体查询：空串清除，仅接受 reduce / no-preference。
fn clean_container_prefers_reduced_data(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "reduce" | "no-preference") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("减少数据流量偏好仅支持 reduce / no-preference".to_string())
}

/// 规范化容器通知权限状态：空串清除，仅接受 granted / denied / default。
fn clean_container_notification_permission(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "granted" | "denied" | "default") {
        return Ok(Some(trimmed.to_string()));
    }
    Err("通知权限仅支持 granted / denied / default".to_string())
}

fn clean_container_permission_state(raw: &str, label: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if matches!(trimmed, "granted" | "denied" | "default") {
        return Ok(Some(trimmed.to_string()));
    }
    Err(format!("{label}仅支持 granted / denied / default"))
}

/// 规范化容器系统平台字符串（navigator.platform）：空串清除，最多 64 字，拒绝控制字符。
fn clean_container_platform(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().count() > 64 {
        return Err("系统平台最多 64 个字符".to_string());
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("系统平台不能包含换行或控制字符".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

/// 规范化容器触摸点数：空串清除；合法范围 0-10。
fn clean_container_touch_points(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| *v <= 10)
        .map(Some)
        .ok_or_else(|| "触摸点数需为 0-10 的整数".to_string())
}

/// 规范化容器 Do Not Track：空串/默认清除；"1" 开启、"0" 关闭。
fn clean_container_do_not_track(raw: &str) -> Result<Option<String>, String> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "" | "default" => Ok(None),
        "1" | "true" => Ok(Some("1".to_string())),
        "0" | "false" => Ok(Some("0".to_string())),
        _ => Err("Do Not Track 仅支持 1、0 或留空".to_string()),
    }
}

/// 规范化容器插件列表模式：空串/默认清除；仅支持 pdf / none。
fn clean_container_plugins_mode(raw: &str) -> Result<Option<String>, String> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "" | "default" => Ok(None),
        "pdf" => Ok(Some("pdf".to_string())),
        "none" => Ok(Some("none".to_string())),
        _ => Err("插件列表模式仅支持 pdf 或 none".to_string()),
    }
}

/// 规范化容器媒体设备数量：空串清除；合法范围 0-8。
fn clean_container_media_count(raw: &str, label: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| *v <= 8)
        .map(Some)
        .ok_or_else(|| format!("{label}需为 0-8 的整数"))
}

/// 规范化容器地理纬度：空串清除；范围 -90 至 90，保留 6 位小数。
fn clean_container_geo_latitude(raw: &str) -> Result<Option<f64>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite() && (-90.0..=90.0).contains(v))
        .map(|v| Some((v * 1_000_000.0).round() / 1_000_000.0))
        .ok_or_else(|| "纬度需为 -90 至 90 之间的数字".to_string())
}

/// 规范化容器地理经度：空串清除；范围 -180 至 180，保留 6 位小数。
fn clean_container_geo_longitude(raw: &str) -> Result<Option<f64>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite() && (-180.0..=180.0).contains(v))
        .map(|v| Some((v * 1_000_000.0).round() / 1_000_000.0))
        .ok_or_else(|| "经度需为 -180 至 180 之间的数字".to_string())
}

/// 规范化容器地理定位精度（米）：空串清除；范围 1-100000。
fn clean_container_geo_accuracy(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| (1..=100_000).contains(v))
        .map(Some)
        .ok_or_else(|| "定位精度需为 1-100000 的整数（米）".to_string())
}

/// 规范化容器电池电量百分比：空串清除；范围 0-100。
fn clean_container_battery_level(raw: &str) -> Result<Option<u32>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    trimmed
        .parse::<u32>()
        .ok()
        .filter(|v| *v <= 100)
        .map(Some)
        .ok_or_else(|| "电池电量需为 0-100 的整数".to_string())
}

/// 按容器 id 生成稳定的 FNV-1a 种子，保证同一容器 Canvas/Audio 噪声跨刷新稳定、
/// 不同容器之间互相区分。
fn container_fingerprint_seed(id: &str) -> u32 {
    let mut hash: u32 = 2_166_136_261;
    for byte in id.as_bytes() {
        hash ^= u32::from(*byte);
        hash = hash.wrapping_mul(16_777_619);
    }
    hash.max(1)
}

/// 生成注入到容器页面的硬件/屏幕/媒体指纹覆盖脚本（文档创建前执行）。
/// 覆盖 navigator.hardwareConcurrency / deviceMemory、WebGL 厂商/渲染器、
/// screen.width/height/availWidth/availHeight、devicePixelRatio，以及可选的
/// Canvas / OfflineAudioContext / AnalyserNode 确定性噪声；
/// 全部用可配置属性定义，页面自身的正常能力不受影响。
/// 补丁源码伪装前置代码：安装阶段标记被改写/包装的函数并记录其原生名，
/// 让 `Function.prototype.toString.call(fn)` 与 `fn.toString()` 仍返回
/// `function <name>() { [native code] }`，避免站点通过函数源码对比识别环境伪造；
/// 页面自定义函数不受影响。安装结束后恢复 `Object.defineProperty`。
const NATIVE_MASK_SETUP_JS: &str = r#"const __ihuiOrigToString = Function.prototype.toString;
const __ihuiOrigDefineProperty = Object.defineProperty;
const __ihuiNativeNames = new WeakMap();
const __ihuiMarkNative = function (fn, name) {
  try {
    if (typeof fn !== 'function') return fn;
    let src = '';
    try { src = __ihuiOrigToString.call(fn); } catch (e) {}
    const nativeLike = /\[native code\]\s*$/.test(src);
    if (typeof name === 'string' && name) {
      if (!__ihuiNativeNames.has(fn)) {
        __ihuiNativeNames.set(fn, name);
        try { __ihuiOrigDefineProperty(fn, 'name', { value: name, configurable: true }); } catch (e) {}
      }
    } else if (!nativeLike || (/^function\s*\(\s*\)\s*\{\s*\[native code\]\s*\}$/.test(src) && fn.name)) {
      const auto = String(fn.name || '');
      __ihuiNativeNames.set(fn, auto);
    }
  } catch (e) {}
  return fn;
};
const __ihuiMaskedToString = function () {
  if (typeof this !== 'function') return __ihuiOrigToString.call(this);
  try {
    const nm = __ihuiNativeNames.get(this);
    if (typeof nm === 'string') return 'function ' + nm + '() { [native code] }';
  } catch (e) {}
  return __ihuiOrigToString.call(this);
};
try { __ihuiOrigDefineProperty(__ihuiMaskedToString, 'name', { value: 'toString', configurable: true }); } catch (e) {}
try { __ihuiOrigDefineProperty(__ihuiMaskedToString, 'length', { value: 0, configurable: true }); } catch (e) {}
__ihuiMarkNative(__ihuiMaskedToString, 'toString');
try { __ihuiOrigDefineProperty(Function.prototype, 'toString', { value: __ihuiMaskedToString, writable: true, configurable: true }); } catch (e) {}
try {
  Object.defineProperty = function (obj, prop, desc) {
    try {
      if (desc && typeof desc === 'object') {
        const key = (typeof prop === 'string' || typeof prop === 'number') ? String(prop) : '';
        if (typeof desc.value === 'function') __ihuiMarkNative(desc.value, key);
        if (typeof desc.get === 'function') __ihuiMarkNative(desc.get, key ? 'get ' + key : '');
        if (typeof desc.set === 'function') __ihuiMarkNative(desc.set, key ? 'set ' + key : '');
      }
    } catch (e) {}
    return __ihuiOrigDefineProperty(obj, prop, desc);
  };
} catch (e) {}
"#;

/// 自动化特征清理：隐藏 `navigator.webdriver` 并移除常见 WebDriver/自动化注入全局变量；
/// 与 NATIVE_MASK_SETUP_JS 同轮注入，getter 自动登记原生名，页面脚本执行前完成。
const AUTOMATION_SHIM_JS: &str = r#"(function () {
  try {
    if (__ihuiGuard['__ihuiAutomationShimPatched']) return;
    __ihuiGuard['__ihuiAutomationShimPatched'] = true;
  } catch (e) { return; }
  try {
    const falseGetter = function () { return false; };
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: falseGetter, configurable: true, enumerable: true });
  } catch (e) {
    try { Object.defineProperty(navigator, 'webdriver', { get: function () { return false; }, configurable: true }); } catch (e2) {}
  }
  try {
    const re = /^(?:\$?cdc_|__webdriver|__selenium|__fxdriver|__driver_|__playwright|__puppeteer|callSelenium|_phantom|__nightmare|domAutomation)/;
    const keys = Object.getOwnPropertyNames(window);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!k || !re.test(k)) continue;
      try { delete window[k]; } catch (e) {}
      try { if (window[k] !== undefined) Object.defineProperty(window, k, { value: undefined, configurable: true, enumerable: false, writable: false }); } catch (e) {}
    }
  } catch (e) {}
})();
"#;

/// 桌面 Chromium 宿主对象补齐：WebView2 清理掉 `chrome.webview` 后通常只剩空壳，
/// 按真实 Chrome 页面补齐 `chrome.app` / `chrome.csi` / `chrome.loadTimes` / `chrome.runtime`
/// 的常见接口，避免被 `Object.keys(window.chrome)` 或 `chrome.runtime` 检测识别为 WebView/自动化环境；
/// 非 Chromium UA 直接跳过（由 UA 品牌补丁移除 window.chrome）。
const CHROME_OBJECT_SHIM_JS: &str = r#"(function () {
  try {
    if (__ihuiGuard['__ihuiChromeShimPatched']) return;
    const ua = String((navigator && navigator.userAgent) || '');
    if (!/Chrome\/|Chromium\/|Edg\//.test(ua)) return;
    __ihuiGuard['__ihuiChromeShimPatched'] = true;
  } catch (e) { return; }
  const def = function (obj, key, value) {
    try { Object.defineProperty(obj, key, { value: value, writable: true, enumerable: true, configurable: true }); } catch (e) {}
  };
  try {
    let c = window.chrome;
    if (!c || (typeof c !== 'object' && typeof c !== 'function')) {
      c = {};
      Object.defineProperty(window, 'chrome', { value: c, writable: true, enumerable: true, configurable: true });
    }
    if (!c.app) {
      const app = {};
      const installState = {}; def(installState, 'DISABLED', 'disabled'); def(installState, 'INSTALLED', 'installed'); def(installState, 'NOT_INSTALLED', 'not_installed');
      const runningState = {}; def(runningState, 'CANNOT_RUN', 'cannot_run'); def(runningState, 'READY_TO_RUN', 'ready_to_run'); def(runningState, 'RUNNING', 'running');
      def(app, 'InstallState', installState);
      def(app, 'RunningState', runningState);
      def(app, 'isInstalled', false);
      def(app, 'getDetails', function getDetails() { return null; });
      def(app, 'getIsInstalled', function getIsInstalled() { return false; });
      def(c, 'app', app);
    }
    def(c, 'csi', function csi() {
      let ns = 0;
      try { ns = (performance.timing && performance.timing.navigationStart) || (Date.now() - 1); } catch (e) { ns = Date.now() - 1; }
      const now = Date.now();
      return { onloadT: ns + 120, startE: ns + 20, pageT: Math.max(1, now - ns), tran: 15, navigationStart: ns };
    });
    def(c, 'loadTimes', function loadTimes() {
      const now = Date.now() / 1000;
      let ns = now - 0.2;
      try { if (performance.timing && performance.timing.navigationStart) ns = performance.timing.navigationStart / 1000; } catch (e) {}
      return {
        requestTime: ns, startLoadTime: ns + 0.01, commitLoadTime: ns + 0.04, finishDocumentLoadTime: ns + 0.12,
        finishLoadTime: ns + 0.15, firstPaintTime: ns + 0.09, firstPaintAfterLoadTime: 0,
        navigationType: 'Other', wasFetchedViaSpdy: true, wasNpnNegotiated: true,
        npnNegotiatedProtocol: 'h2', wasAlternateProtocolAvailable: false, connectionInfo: 'h2',
      };
    });
    if (!c.runtime) {
      const runtime = {};
      def(runtime, 'OnInstalledReason', { CHROME_UPDATE: 'chrome_update', INSTALL: 'install', SHARED_MODULE_UPDATE: 'shared_module_update', UPDATE: 'update' });
      def(runtime, 'PlatformArch', { ARM: 'arm', ARM64: 'arm64', MIPS: 'mips', MIPS64: 'mips64', X86_32: 'x86-32', X86_64: 'x86-64' });
      def(runtime, 'PlatformOs', { ANDROID: 'android', CROS: 'cros', LINUX: 'linux', MAC: 'mac', OPENBSD: 'openbsd', WIN: 'win' });
      def(runtime, 'getManifest', function getManifest() { return {}; });
      def(runtime, 'getURL', function getURL(path) { return String(path == null ? '' : path); });
      def(runtime, 'connect', function connect() { return null; });
      def(runtime, 'sendMessage', function sendMessage() { return undefined; });
      def(c, 'runtime', runtime);
    }
  } catch (e) {}
})();
"#;

/// 跨域 iframe / OOPIF 无法继承 CDP 的时区覆盖：文档创建前注入同一时区补丁，
/// 顶层文档检测到原生时区已等于目标时区时直接跳过，避免影响已由 CDP 校正的宿主行为。
/// 占位符：__TZ_GLOBAL__ = window/self，__TZ__ = 目标 IANA 时区 JSON，__TZ_LOCALE__ = 语言 JSON。
const TIMEZONE_PATCH_JS: &str = r#"(function () {
  const G = __TZ_GLOBAL__;
  try { if (__ihuiGuard['__ihuiTzPatched']) return; } catch (e) { return; }
  const TZ = __TZ__, LOCALE = __TZ_LOCALE__;
  try { if (Intl.DateTimeFormat().resolvedOptions().timeZone === TZ) return; } catch (e) {}
  __ihuiGuard['__ihuiTzPatched'] = true;
  const NativeDTF = Intl.DateTimeFormat;
  const supported = NativeDTF.supportedLocalesOf ? NativeDTF.supportedLocalesOf.bind(NativeDTF) : function () { return []; };
  function PatchedDTF(locales, options) {
    const opts = options == null ? {} : Object.assign({}, options);
    if (!opts.timeZone) opts.timeZone = TZ;
    return new NativeDTF(locales, opts);
  }
  try {
    PatchedDTF.prototype = NativeDTF.prototype;
    Object.setPrototypeOf(PatchedDTF, NativeDTF);
    PatchedDTF.supportedLocalesOf = supported;
    try { Object.defineProperty(PatchedDTF, 'name', { value: 'DateTimeFormat', configurable: true }); } catch (e) {}
    Object.defineProperty(Intl, 'DateTimeFormat', { value: PatchedDTF, writable: true, configurable: true });
  } catch (e) {}
  const partsCache = {};
  function baseFormatter(opts) {
    const key = Object.keys(opts).sort().map(function (k) { return k + ':' + opts[k]; }).join('|');
    let f = partsCache[key];
    if (!f) { f = new NativeDTF('en-US', Object.assign({ timeZone: TZ }, opts)); partsCache[key] = f; }
    return f;
  }
  function partMap(d) {
    const out = {};
    const list = baseFormatter({ hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d);
    for (let i = 0; i < list.length; i++) out[list[i].type] = list[i].value;
    return out;
  }
  function utcOf(d) {
    const p = partMap(d);
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  function offsetMinutes(d) { return Math.round((d.getTime() - utcOf(d)) / 60000); }
  function tzLabel(d) {
    try {
      const f = new NativeDTF(LOCALE || undefined, { timeZone: TZ, timeZoneName: 'long' });
      const list = f.formatToParts(d);
      for (let i = 0; i < list.length; i++) if (list[i].type === 'timeZoneName') return list[i].value;
    } catch (e) {}
    return TZ;
  }
  function enMap(d) {
    const out = {};
    const list = baseFormatter({ weekday: 'short', month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    for (let i = 0; i < list.length; i++) out[list[i].type] = list[i].value;
    return out;
  }
  function gmtLabel(d) {
    const off = -offsetMinutes(d);
    const sign = off >= 0 ? '+' : '-';
    const a = Math.abs(off);
    return 'GMT' + sign + String(Math.floor(a / 60)).padStart(2, '0') + String(a % 60).padStart(2, '0');
  }
  try {
    Object.defineProperty(Date.prototype, 'getTimezoneOffset', {
      configurable: true, writable: true,
      value: function () { const d = new Date(this.getTime()); return isNaN(d.getTime()) ? NaN : offsetMinutes(d); },
    });
    Object.defineProperty(Date.prototype, 'toString', {
      configurable: true, writable: true,
      value: function () {
        const d = new Date(this.getTime()); if (isNaN(d.getTime())) return 'Invalid Date';
        const p = enMap(d);
        return p.weekday + ' ' + p.month + ' ' + p.day + ' ' + p.year + ' ' + p.hour + ':' + p.minute + ':' + p.second + ' ' + gmtLabel(d) + ' (' + tzLabel(d) + ')';
      },
    });
    Object.defineProperty(Date.prototype, 'toTimeString', {
      configurable: true, writable: true,
      value: function () {
        const d = new Date(this.getTime()); if (isNaN(d.getTime())) return 'Invalid Date';
        const p = enMap(d);
        return p.hour + ':' + p.minute + ':' + p.second + ' ' + gmtLabel(d) + ' (' + tzLabel(d) + ')';
      },
    });
    Object.defineProperty(Date.prototype, 'toDateString', {
      configurable: true, writable: true,
      value: function () {
        const d = new Date(this.getTime()); if (isNaN(d.getTime())) return 'Invalid Date';
        const p = enMap(d);
        return p.weekday + ' ' + p.month + ' ' + p.day + ' ' + p.year;
      },
    });
    function localeOpts(base, options) {
      const opts = Object.assign({}, base, options || {});
      if (!opts.timeZone) opts.timeZone = TZ;
      return opts;
    }
    Object.defineProperty(Date.prototype, 'toLocaleString', {
      configurable: true, writable: true,
      value: function (locales, options) { return new NativeDTF(locales || LOCALE || undefined, localeOpts({ year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }, options)).format(this); },
    });
    Object.defineProperty(Date.prototype, 'toLocaleDateString', {
      configurable: true, writable: true,
      value: function (locales, options) { return new NativeDTF(locales || LOCALE || undefined, localeOpts({ year: 'numeric', month: 'numeric', day: 'numeric' }, options)).format(this); },
    });
    Object.defineProperty(Date.prototype, 'toLocaleTimeString', {
      configurable: true, writable: true,
      value: function (locales, options) { return new NativeDTF(locales || LOCALE || undefined, localeOpts({ hour: 'numeric', minute: 'numeric', second: 'numeric' }, options)).format(this); },
    });
  } catch (e) {}
})();"#;


/// 跨域 iframe / OOPIF 与跨进程 Worker 无法继承 CDP 的 locale 覆盖：默认区域会回落到宿主语言，
/// 出现 navigator.language=ja-JP 但 Intl.DateTimeFormat().resolvedOptions().locale=zh-CN 的矛盾。
/// 该补丁仅在原生默认 locale 与目标不一致时包装 Intl 构造器与 toLocale* 方法，显式传入 locale 的调用保持原样。
/// 占位符：__LOC_GLOBAL__ = window/self，__LOCALE__ = 目标 BCP 47 语言 JSON。
const LOCALE_PATCH_JS: &str = r#"(function () {
  const G = __LOC_GLOBAL__;
  try { if (__ihuiGuard['__ihuiLocalePatched']) return; } catch (e) { return; }
  const TARGET = __LOCALE__;
  if (!TARGET) return;
  let native = '';
  try { native = Intl.DateTimeFormat().resolvedOptions().locale || ''; } catch (e) {}
  if (String(native).toLowerCase() === String(TARGET).toLowerCase()) return;
  __ihuiGuard['__ihuiLocalePatched'] = true;
  const IntlObj = G.Intl || (typeof Intl !== 'undefined' ? Intl : null);
  if (!IntlObj) return;
  const withTarget = function (args) {
    const out = Array.prototype.slice.call(args || []);
    const defaulted = out.length === 0 || out[0] === undefined || out[0] === null;
    if (defaulted) out[0] = TARGET;
    return { args: out, defaulted: defaulted };
  };
  const settle = function (out, defaulted) {
    if (!defaulted || !out || typeof out.resolvedOptions !== 'function') return out;
    try {
      const origResolve = out.resolvedOptions.bind(out);
      Object.defineProperty(out, 'resolvedOptions', {
        configurable: true,
        writable: true,
        value: function () {
          const r = origResolve();
          try {
            if (r && typeof r.locale === 'string' && r.locale.toLowerCase() !== String(TARGET).toLowerCase()) {
              const copy = Object.assign({}, r);
              copy.locale = TARGET;
              return copy;
            }
          } catch (e) {}
          return r;
        },
      });
    } catch (e) {}
    return out;
  };
  const names = ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat', 'ListFormat', 'DisplayNames', 'Segmenter', 'DurationFormat'];
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    try {
      const Native = IntlObj[name];
      if (typeof Native !== 'function') continue;
      const Patched = new Proxy(Native, {
        construct: function (target, args) { const p = withTarget(args); return settle(Reflect.construct(target, p.args, target), p.defaulted); },
        apply: function (target, thisArg, args) { const p = withTarget(args); return settle(Reflect.apply(target, thisArg, p.args), p.defaulted); },
      });
      Object.defineProperty(IntlObj, name, { value: Patched, writable: true, configurable: true });
    } catch (e) {}
  }
  const wrapMethod = function (proto, key) {
    try {
      const orig = proto && proto[key];
      if (typeof orig !== 'function') return;
      const fn = function (locales, options) {
        const loc = (locales === undefined || locales === null) ? TARGET : locales;
        return orig.call(this, loc, options);
      };
      try { Object.defineProperty(fn, 'name', { value: key, configurable: true }); } catch (e) {}
      try { Object.defineProperty(fn, 'length', { value: orig.length, configurable: true }); } catch (e) {}
      Object.defineProperty(proto, key, { value: fn, writable: true, configurable: true });
    } catch (e) {}
  };
  wrapMethod(G.Date && Date.prototype, 'toLocaleString');
  wrapMethod(G.Date && Date.prototype, 'toLocaleDateString');
  wrapMethod(G.Date && Date.prototype, 'toLocaleTimeString');
  wrapMethod(G.Number && Number.prototype, 'toLocaleString');
  wrapMethod(G.BigInt && BigInt.prototype, 'toLocaleString');
  wrapMethod(G.String && String.prototype, 'toLocaleLowerCase');
  wrapMethod(G.String && String.prototype, 'toLocaleUpperCase');
  wrapMethod(G.Array && Array.prototype, 'toLocaleString');
})();"#;

fn locale_patch_script(global: &str, locale: &str) -> String {
    let locale_json = serde_json::to_string(locale).unwrap_or_else(|_| "\"\"".to_string());
    LOCALE_PATCH_JS
        .replace("__LOC_GLOBAL__", global)
        .replace("__LOCALE__", &locale_json)
}

const MEDIA_CODEC_SUPPORT_JS: &str = r#"const PROFILE = __PROFILE__;
  const norm = function (s) { return String(s || '').trim().toLowerCase(); };
  const support = function (type) {
    const t = norm(type);
    if (!t) return null;
    if (t.indexOf('video/') !== 0 && t.indexOf('audio/') !== 0) return null;
    const m = t.match(/codecs\s*=\s*"?([^";]+)"?/);
    const codec = m ? m[1].split(',')[0].trim() : '';
    const extOnly = /^av01\.|^hev1\.|^hvc1\.|^dvh1\.|^dvhe\.|^ac-3|^ec-3|^mlpa/.test(codec) || t.indexOf('audio/flac') === 0;
    if (extOnly) return PROFILE === 'extended';
    const legacy = /^avc1\.|^avc3\.|^mp4a\.|^mp3/.test(codec) || t.indexOf('video/mp4') === 0 || t.indexOf('audio/mp4') === 0;
    if (legacy && !codec) return true;
    if (/^avc1\.|^avc3\.|^mp4a\.|^mp3/.test(codec)) return true;
    const open = /^vp8/.test(codec) || /^vp0?9/.test(codec) || /^opus/.test(codec) || /^vorbis/.test(codec) || t.indexOf('video/webm') === 0 || t.indexOf('audio/webm') === 0 || t.indexOf('audio/ogg') === 0 || t.indexOf('video/ogg') === 0;
    if (open) return PROFILE !== 'minimal';
    if (t.indexOf('video/') === 0 || t.indexOf('audio/') === 0) return false;
    return null;
  };
  const supportCodec = function (codec, isAudio) {
    const c = norm(codec);
    if (!c) return null;
    if (isAudio) {
      if (/^flac|^ac-3|^ec-3|^mlpa/.test(c)) return PROFILE === 'extended';
      if (/^opus|^vorbis/.test(c)) return PROFILE !== 'minimal';
      if (/^mp4a|^aac|^mp3/.test(c)) return true;
      return false;
    }
    if (/^av01|^hev1|^hvc1|^dvh1|^dvhe/.test(c)) return PROFILE === 'extended';
    if (/^vp8|^vp0?9/.test(c)) return PROFILE !== 'minimal';
    if (/^avc1|^avc3/.test(c)) return true;
    return false;
  };
  const supportRtpCodec = function (mime, isAudio) {
    const t = norm(mime);
    if (!t) return null;
    if (t.indexOf('audio/') === 0) {
      if (/^audio\/flac$|^audio\/ac-?3$|^audio\/ec-?3$|^audio\/mlpa$/.test(t)) return PROFILE === 'extended';
      if (/^audio\/opus$|^audio\/vorbis$/.test(t)) return PROFILE !== 'minimal';
      return null;
    }
    if (t.indexOf('video/') === 0) {
      if (/^video\/av1$|^video\/h26[56]$|^video\/dolby/.test(t)) return PROFILE === 'extended';
      if (/^video\/vp[89]$/.test(t)) return PROFILE !== 'minimal';
      return null;
    }
    return null;
  };
  const supportImage = function (type) {
    const t = norm(type);
    if (!t) return null;
    if (t.indexOf('image/') !== 0) return null;
    if (/^image\/avif$|^image\/heic$|^image\/heif$|^image\/jxl$/.test(t)) return PROFILE === 'extended';
    return true;
  };"#;

const WEBGPU_PROFILE_PATCH_JS: &str = r#"(function (G, NAV, NAVPROTO, PRESET, DISABLED) {
  if (__ihuiGuard['__ihuiWebgpuPatched']) return;
  __ihuiGuard['__ihuiWebgpuPatched'] = true;
  const def = function (obj, key, value) {
    try { Object.defineProperty(obj, key, { value: value, enumerable: true, configurable: true, writable: true }); } catch (e) { try { obj[key] = value; } catch (e2) {} }
  };
  if (DISABLED) {
    try { Object.defineProperty(NAVPROTO, 'gpu', { get: function () { return undefined; }, configurable: true }); } catch (e) {}
    try { Object.defineProperty(NAV, 'gpu', { get: function () { return undefined; }, configurable: true }); } catch (e) {}
    try { if (typeof G.GPU !== 'undefined') Object.defineProperty(G, 'GPU', { value: undefined, configurable: true }); } catch (e) {}
    return;
  }
  const P = G.GPUAdapter && GPUAdapter.prototype;
  const buildInfo = function (base) {
    const info = Object.create(G.GPUAdapterInfo ? GPUAdapterInfo.prototype : Object.prototype);
    def(info, 'vendor', PRESET.vendor);
    def(info, 'architecture', PRESET.architecture);
    def(info, 'device', PRESET.device);
    def(info, 'description', PRESET.description);
    const extras = ['subgroupMinSize', 'subgroupMaxSize', 'isFallbackAdapter'];
    for (let i = 0; i < extras.length; i++) {
      const key = extras[i];
      let val;
      try { if (base && key in base) val = base[key]; } catch (e) {}
      if (val === undefined) {
        if (key === 'subgroupMinSize') val = 4;
        else if (key === 'subgroupMaxSize') val = 128;
        else val = false;
      }
      def(info, key, val);
    }
    return info;
  };
  const buildFeatures = function () {
    const set = new Set(['depth-clip-control', 'depth32float-stencil8', 'texture-compression-bc', 'timestamp-query', 'indirect-first-instance', 'shader-f16', 'rg11b10ufloat-renderable', 'bgra8unorm-storage']);
    try {
      if (G.GPUSupportedFeatures && GPUSupportedFeatures.prototype) {
        return new Proxy(set, {
          get: function (target, prop) {
            const v = Reflect.get(target, prop, target);
            return typeof v === 'function' ? v.bind(target) : v;
          },
          getPrototypeOf: function () { return GPUSupportedFeatures.prototype; },
        });
      }
    } catch (e) {}
    return set;
  };
  const buildLimits = function () {
    const vals = {
      maxTextureDimension1D: 16384, maxTextureDimension2D: 16384, maxTextureDimension3D: 8192,
      maxTextureArrayLayers: 256, maxBindGroups: 4, maxBindGroupsPlusVertexBuffers: 24,
      maxBindingsPerBindGroup: 640, maxDynamicUniformBuffersPerPipelineLayout: 8,
      maxDynamicStorageBuffersPerPipelineLayout: 4, maxSampledTexturesPerShaderStage: 16,
      maxSamplersPerShaderStage: 16, maxStorageBuffersPerShaderStage: 8,
      maxStorageTexturesPerShaderStage: 4, maxUniformBuffersPerShaderStage: 12,
      maxUniformBufferBindingSize: 65536, maxStorageBufferBindingSize: 134217728,
      minUniformBufferOffsetAlignment: 256, minStorageBufferOffsetAlignment: 256,
      maxVertexBuffers: 8, maxBufferSize: 268435456, maxVertexAttributes: 16,
      maxVertexBufferArrayStride: 2048, maxInterStageShaderComponents: 60,
      maxInterStageShaderVariables: 16, maxColorAttachments: 8,
      maxColorAttachmentBytesPerSample: 32, maxComputeWorkgroupStorageSize: 32768,
      maxComputeInvocationsPerWorkgroup: 1024, maxComputeWorkgroupSizeX: 1024,
      maxComputeWorkgroupSizeY: 1024, maxComputeWorkgroupSizeZ: 64,
      maxComputeWorkgroupsPerDimension: 65535
    };
    const proto = G.GPUSupportedLimits && GPUSupportedLimits.prototype;
    const obj = proto ? Object.create(proto) : {};
    Object.keys(vals).forEach(function (k) { def(obj, k, vals[k]); });
    return obj;
  };
  const decorateDevice = function (device) {
    if (!device) return makeFakeDevice();
    try {
      def(device, 'features', buildFeatures());
      def(device, 'limits', buildLimits());
    } catch (e) {}
    return device;
  };
  const decorateAdapter = function (adapter) {
    if (!adapter) return makeFakeAdapter();
    try { def(adapter, 'features', buildFeatures()); } catch (e) {}
    try { def(adapter, 'limits', buildLimits()); } catch (e) {}
    try {
      if (!__ihuiSeen('__ihuiGpuAdapterDecorated').has(adapter)) {
        __ihuiSeen('__ihuiGpuAdapterDecorated').add(adapter);
        const origDevice = adapter.requestDevice;
        if (typeof origDevice === 'function') {
          const wrappedDevice = function () {
            let pending;
            try { pending = origDevice.apply(this, arguments); } catch (e) { return Promise.reject(e); }
            return Promise.resolve(pending).then(decorateDevice);
          };
          def(adapter, 'requestDevice', wrappedDevice);
        }
      }
    } catch (e) {}
    return adapter;
  };
  const makeFakeDevice = function () {
    const noop = function () {};
    return {
      features: buildFeatures(),
      limits: buildLimits(),
      lost: new Promise(function () {}),
      queue: {
        submit: noop,
        onSubmittedWorkDone: function () { return Promise.resolve(); },
        writeBuffer: noop,
        writeTexture: noop,
        copyExternalImageToTexture: noop
      },
      destroy: noop,
      addEventListener: noop,
      removeEventListener: noop,
      createShaderModule: function () { return { getCompilationInfo: function () { return Promise.resolve({ messages: [] }); } }; },
      createBuffer: function () { return { destroy: noop, mapAsync: function () { return Promise.resolve(); }, getMappedRange: function () { return new ArrayBuffer(8); }, unmap: noop }; },
      createTexture: function () { return { createView: function () { return {}; }, destroy: noop }; },
      createSampler: function () { return {}; },
      createBindGroupLayout: function () { return {}; },
      createBindGroup: function () { return {}; },
      createPipelineLayout: function () { return {}; },
      createComputePipeline: function () { return { getBindGroupLayout: function () { return {}; } }; },
      createComputePipelineAsync: function () { return Promise.resolve({ getBindGroupLayout: function () { return {}; } }); },
      createRenderPipeline: function () { return { getBindGroupLayout: function () { return {}; } }; },
      createRenderPipelineAsync: function () { return Promise.resolve({ getBindGroupLayout: function () { return {}; } }); },
      createCommandEncoder: function () {
        const pass = { setPipeline: noop, setBindGroup: noop, dispatchWorkgroups: noop, draw: noop, end: noop };
        return { beginComputePass: function () { return pass; }, beginRenderPass: function () { return pass; }, finish: function () { return {}; } };
      },
      createQuerySet: function () { return {}; }
    };
  };
  const makeFakeAdapter = function () {
    const adapter = P ? Object.create(P) : {};
    const info = buildInfo(null);
    def(adapter, 'info', info);
    def(adapter, 'features', buildFeatures());
    def(adapter, 'limits', buildLimits());
    def(adapter, 'isFallbackAdapter', false);
    def(adapter, 'isCompatibilityMode', false);
    def(adapter, 'requestDevice', function () { return Promise.resolve(makeFakeDevice()); });
    def(adapter, 'requestAdapterInfo', function () { return Promise.resolve(info); });
    return adapter;
  };
  const makeFakeGpu = function () {
    const gpu = G.GPU && GPU.prototype ? Object.create(GPU.prototype) : {};
    def(gpu, 'requestAdapter', function () { return Promise.resolve(makeFakeAdapter()); });
    def(gpu, 'getPreferredCanvasFormat', function () { return 'bgra8unorm'; });
    def(gpu, 'wgslLanguageFeatures', new Set(['readonly_and_readwrite_storage_textures']));
    return gpu;
  };
  if (!G.GPU) {
    const GPUStub = function GPU() {};
    GPUStub.prototype.requestAdapter = __ihuiMarkNative(function () { return Promise.resolve(makeFakeAdapter()); }, 'requestAdapter');
    GPUStub.prototype.getPreferredCanvasFormat = __ihuiMarkNative(function () { return 'bgra8unorm'; }, 'getPreferredCanvasFormat');
    try { Object.defineProperty(G, 'GPU', { value: GPUStub, writable: true, configurable: true }); } catch (e) {}
  }
  const GP = G.GPU && GPU.prototype;
  if (GP) {
    try {
      const desc = Object.getOwnPropertyDescriptor(P || {}, 'info');
      const origGet = desc && desc.get;
      if (P && desc && desc.configurable !== false) {
        Object.defineProperty(P, 'info', {
          configurable: true,
          enumerable: desc.enumerable,
          get: function () {
            let base = null;
            try { base = origGet ? origGet.call(this) : null; } catch (e) {}
            return buildInfo(base);
          },
        });
      }
      const wrapAdapterGetter = function (key, build) {
        if (!P) return;
        try {
          const d = Object.getOwnPropertyDescriptor(P, key);
          if (d && d.configurable === false) return;
          Object.defineProperty(P, key, {
            configurable: true,
            enumerable: d ? d.enumerable : true,
            get: function () { return build(); },
          });
        } catch (e) {}
      };
      wrapAdapterGetter('features', buildFeatures);
      wrapAdapterGetter('limits', buildLimits);
      const DP = G.GPUDevice && GPUDevice.prototype;
      if (DP) {
        ['features', 'limits'].forEach(function (key) {
          try {
            const d = Object.getOwnPropertyDescriptor(DP, key);
            if (d && d.configurable === false) return;
            const build = key === 'features' ? buildFeatures : buildLimits;
            Object.defineProperty(DP, key, {
              configurable: true,
              enumerable: d ? d.enumerable : true,
              get: function () { return build(); },
            });
          } catch (e) {}
        });
      }
      if (P && typeof P.requestAdapterInfo === 'function') {
        P.requestAdapterInfo = function () {
          const self = this;
          return Promise.resolve().then(function () { return self.info; });
        };
      }
      if (typeof GP.requestAdapter === 'function') {
        const origReq = GP.requestAdapter;
        GP.requestAdapter = function () {
          const self = this;
          let pending;
          try { pending = origReq.apply(self, arguments); } catch (e) { return Promise.resolve(decorateAdapter(null)); }
          return Promise.resolve(pending).then(function (adapter) {
            return decorateAdapter(adapter);
          }, function () {
            return decorateAdapter(null);
          });
        };
      }
    } catch (e) {}
  }
  try {
    let nativeGpu = null;
    try { nativeGpu = NAV.gpu; } catch (e) {}
    if (!nativeGpu) {
      Object.defineProperty(NAVPROTO, 'gpu', { get: function () { return makeFakeGpu(); }, configurable: true });
      try { Object.defineProperty(NAV, 'gpu', { get: function () { return makeFakeGpu(); }, configurable: true }); } catch (e) {}
    }
  } catch (e) {}

})(__TARGET_GLOBAL__, __TARGET_NAV__, __TARGET_NAV_PROTO__, __PRESET__, __DISABLED__);"#;

fn webgpu_profile_preset(profile: &str) -> (&'static str, &'static str, &'static str, &'static str) {
    match profile {
        "nvidia-rtx3060" => ("nvidia", "ampere", "0x2504", "NVIDIA GeForce RTX 3060"),
        "amd-rx6700xt" => ("amd", "rdna-2", "0x73df", "AMD Radeon RX 6700 XT"),
        "intel-iris-xe" => ("intel", "gen-12lp", "0x9a49", "Intel(R) Iris(R) Xe Graphics"),
        _ => ("apple", "metal-3", "", "Apple M2"),
    }
}

/// 各字体档位允许暴露的字体族清单；页面注入脚本与启动期 CSS 字体隔离共用这一份，
/// 避免两处清单漂移导致 DOM 测宽与 queryLocalFonts / fonts.check 口径不一致。
fn container_font_profile_families(profile: &str) -> &'static [&'static str] {
    match profile {
        "macos" => &[
            "American Typewriter",
            "Arial",
            "Arial Black",
            "Avenir",
            "Avenir Next",
            "Courier",
            "Courier New",
            "Georgia",
            "Helvetica",
            "Helvetica Neue",
            "Hiragino Kaku Gothic ProN",
            "Menlo",
            "Monaco",
            "Optima",
            "Palatino",
            "PingFang SC",
            "SF Pro Display",
            "SF Pro Text",
            "Songti SC",
            "STHeiti",
            "Times New Roman",
            "Trebuchet MS",
            "Verdana",
        ],
        "minimal" => &["Arial", "Courier New", "Segoe UI", "Times New Roman"],
        _ => &[
            "Arial",
            "Arial Black",
            "Calibri",
            "Cambria",
            "Candara",
            "Comic Sans MS",
            "Consolas",
            "Constantia",
            "Corbel",
            "Courier New",
            "Georgia",
            "Impact",
            "Lucida Console",
            "Microsoft JhengHei",
            "Microsoft YaHei",
            "MingLiU",
            "MS Gothic",
            "Palatino Linotype",
            "Segoe UI",
            "SimSun",
            "Tahoma",
            "Times New Roman",
            "Trebuchet MS",
            "Verdana",
        ],
    }
}

/// 把注册表里的字体名规范化为 CSS 字体族名：去掉 `(TrueType)` 等后缀，
/// 拆分 `A & B` 复合条目并去重。
fn parse_font_registry_names<I: IntoIterator<Item = String>>(names: I) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in names {
        let mut base = raw.as_str();
        if let Some(pos) = base.rfind(" (") {
            if base.ends_with(')') {
                base = &base[..pos];
            }
        }
        for part in base.split(" & ") {
            let family = part.trim().trim_start_matches('@').trim();
            if family.is_empty() {
                continue;
            }
            if !out.iter().any(|x| x.eq_ignore_ascii_case(family)) {
                out.push(family.to_string());
            }
        }
    }
    out.sort_by(|a, b| a.to_lowercase().cmp(&b.to_lowercase()));
    out
}

/// 读取本机 Windows 已安装字体族（HKLM/HKCU 的 Fonts 注册表键），进程内只读一次。
#[cfg(target_os = "windows")]
fn container_installed_font_families() -> &'static [String] {
    static CACHE: OnceLock<Vec<String>> = OnceLock::new();
    CACHE.get_or_init(|| {
        use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
        use winreg::RegKey;
        let mut names: Vec<String> = Vec::new();
        for (root, sub) in [
            (
                HKEY_LOCAL_MACHINE,
                r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts",
            ),
            (
                HKEY_CURRENT_USER,
                r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts",
            ),
        ] {
            let Ok(key) = RegKey::predef(root).open_subkey(sub) else {
                continue;
            };
            for (value_name, _) in key.enum_values().flatten() {
                names.push(value_name);
            }
        }
        parse_font_registry_names(names)
    })
}

#[cfg(not(target_os = "windows"))]
fn container_installed_font_families() -> &'static [String] {
    static EMPTY: OnceLock<Vec<String>> = OnceLock::new();
    EMPTY.get_or_init(Vec::new)
}

/// 读取 Windows 字体替换表（FontSubstitutes）里的别名（如 Helvetica -> Arial、Times -> Times New Roman）。
/// 这些名字未安装但会被系统字体映射命中，DOM 测宽会像“已安装”，需要一并映射到等宽基线隐藏。
#[cfg(target_os = "windows")]
fn container_font_substitute_names() -> &'static [String] {
    static CACHE: OnceLock<Vec<String>> = OnceLock::new();
    CACHE.get_or_init(|| {
        use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
        use winreg::RegKey;
        let mut out: Vec<String> = Vec::new();
        for (root, sub) in [
            (
                HKEY_LOCAL_MACHINE,
                r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\FontSubstitutes",
            ),
            (
                HKEY_CURRENT_USER,
                r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\FontSubstitutes",
            ),
        ] {
            let Ok(key) = RegKey::predef(root).open_subkey(sub) else {
                continue;
            };
            for (name, _) in key.enum_values().flatten() {
                let trimmed = name.trim();
                if trimmed.is_empty() || trimmed.contains(',') {
                    continue;
                }
                if !out.iter().any(|x| x.eq_ignore_ascii_case(trimmed)) {
                    out.push(trimmed.to_string());
                }
            }
        }
        out.sort_by(|a, b| a.to_lowercase().cmp(&b.to_lowercase()));
        out
    })
}

#[cfg(not(target_os = "windows"))]
fn container_font_substitute_names() -> &'static [String] {
    static EMPTY: OnceLock<Vec<String>> = OnceLock::new();
    EMPTY.get_or_init(Vec::new)
}

fn css_quote_font_family(family: &str) -> String {
    let mut out = String::with_capacity(family.len() + 2);
    out.push('"');
    for ch in family.chars() {
        match ch {
            '"' | '\\' => {
                out.push('\\');
                out.push(ch);
            }
            '\n' | '\r' => {}
            _ => out.push(ch),
        }
    }
    out.push('"');
    out
}

/// 档位内缺失字体（例如 Windows 上的 Helvetica/Menlo）的近似替代字体，
/// 让 DOM 测宽与 queryLocalFonts / document.fonts.check 的“已安装”结论一致。
fn container_font_profile_substitute(family: &str) -> &'static str {
    let lower = family.to_lowercase();
    if lower.contains("menlo") || lower.contains("monaco") || lower == "courier" {
        return "local(\"Consolas\"),local(\"Courier New\")";
    }
    if lower.contains("pingfang")
        || lower.contains("hiragino")
        || lower.contains("songti")
        || lower.contains("stheiti")
        || lower.contains("heiti")
        || lower.contains("yahei")
        || lower.contains("simsun")
        || lower.contains("mingliu")
        || lower.contains("jhenghei")
        || lower.contains("gothic")
    {
        return "local(\"Microsoft YaHei\"),local(\"Arial\")";
    }
    if lower.contains("palatino") || lower.contains("typewriter") {
        return "local(\"Georgia\"),local(\"Times New Roman\")";
    }
    "local(\"Arial\"),local(\"Segoe UI\")"
}

/// 生成注入 `document.adoptedStyleSheets` 的字体隔离 CSS：
/// 1. 档位内缺失的字体用近似字体补齐（修复 DOM 字体宽与 API 口径不一致）；
/// 2. 档位外且本机已安装的宿主字体统一映射到 Consolas 等宽基线，使 DOM 测宽
///    与 monospace 基线一致（常见字体指纹探测会判定“未安装”）。
/// 返回 (CSS 文本, 注入的字体族小写列表, 页面 @font-face local() 需屏蔽的字体族小写列表)；
/// 前者用于从 FontFaceSet 枚举中隐藏合成 face，后者用于清洗页面自建 @font-face 的 local() 源。
fn container_font_isolation_plan(
    profile: &str,
    installed: &[String],
    extra_hidden: &[String],
) -> (String, Vec<String>, Vec<String>) {
    let allowed = container_font_profile_families(profile);
    let mut aliases: Vec<(String, &'static str)> = Vec::new();
    let mut isolated: Vec<String> = Vec::new();
    let mut blocked_local: Vec<String> = Vec::new();
    let mut push_alias = |family: &str, source: &'static str, hidden: bool| {
        let key = family.to_lowercase();
        if !isolated.contains(&key) {
            if hidden {
                blocked_local.push(key.clone());
            }
            isolated.push(key);
            aliases.push((family.to_string(), source));
        }
    };
    for family in allowed {
        if installed.iter().any(|x| x.eq_ignore_ascii_case(family)) {
            continue;
        }
        push_alias(family, container_font_profile_substitute(family), false);
    }
    for family in installed.iter().chain(extra_hidden.iter()) {
        if allowed.iter().any(|a| a.eq_ignore_ascii_case(family)) {
            continue;
        }
        push_alias(
            family,
            "local(\"Consolas\"),local(\"Courier New\")",
            true,
        );
    }
    let mut css = String::new();
    for (family, source) in &aliases {
        css.push_str("@font-face{font-family:");
        css.push_str(&css_quote_font_family(family));
        css.push_str(";src:");
        css.push_str(source);
        css.push_str("}");
    }
    (css, isolated, blocked_local)
}

/// 按 CSS Syntax 规则解码字体名里的反斜杠转义（如 `Microsoft\20 YaHei`、`Ari\61 l`、`\000061`）。
/// 与页面注入脚本内的 decodeCssFontName 保持同一语义，供原生侧重写跨域样式表使用。
fn decode_css_font_name(raw: &str) -> String {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = String::with_capacity(raw.len());
    let mut i = 0usize;
    while i < chars.len() {
        let ch = chars[i];
        if ch != '\\' {
            out.push(ch);
            i += 1;
            continue;
        }
        i += 1;
        if i >= chars.len() {
            break;
        }
        let mut hex = String::new();
        while i < chars.len() && hex.len() < 6 && chars[i].is_ascii_hexdigit() {
            hex.push(chars[i]);
            i += 1;
        }
        if !hex.is_empty() {
            let mut cp = u32::from_str_radix(&hex, 16).unwrap_or(0);
            if cp == 0 || cp > 0x10FFFF || (0xD800..=0xDFFF).contains(&cp) {
                cp = 0xFFFD;
            }
            out.push(char::from_u32(cp).unwrap_or('\u{FFFD}'));
            if i < chars.len() && matches!(chars[i], ' ' | '\t' | '\n' | '\r' | '\x0c') {
                if chars[i] == '\r' && i + 1 < chars.len() && chars[i + 1] == '\n' {
                    i += 1;
                }
                i += 1;
            }
        } else if matches!(chars[i], '\n' | '\r' | '\x0c') {
            if chars[i] == '\r' && i + 1 < chars.len() && chars[i + 1] == '\n' {
                i += 1;
            }
            i += 1;
        } else {
            out.push(chars[i]);
            i += 1;
        }
    }
    out
}

fn css_skip_trivia(bytes: &[u8], mut i: usize) -> usize {
    loop {
        while i < bytes.len() && matches!(bytes[i], b' ' | b'\t' | b'\n' | b'\r' | 0x0c) {
            i += 1;
        }
        if i + 1 < bytes.len() && bytes[i] == b'/' && bytes[i + 1] == b'*' {
            let mut j = i + 2;
            while j + 1 < bytes.len() && !(bytes[j] == b'*' && bytes[j + 1] == b'/') {
                j += 1;
            }
            if j + 1 < bytes.len() {
                i = j + 2;
                continue;
            }
        }
        return i;
    }
}

/// 解析 local( ... ) 括号内的字体族名，返回 (原始文本, 右括号之后的位置)。
fn parse_css_local_args(text: &str, open_paren: usize) -> Option<(String, usize)> {
    let bytes = text.as_bytes();
    let len = bytes.len();
    let i = css_skip_trivia(bytes, open_paren + 1);
    if i >= len {
        return None;
    }
    if bytes[i] == b'"' || bytes[i] == b'\'' {
        let quote = bytes[i];
        let mut raw = String::new();
        let mut j = i + 1;
        let mut closed = false;
        while j < len {
            let ch = text[j..].chars().next()?;
            if ch == '\\' {
                raw.push(ch);
                j += 1;
                if j < len {
                    let next = text[j..].chars().next()?;
                    // CRLF 行延续按 CSS 规则整段忽略
                    if next == '\r' {
                        j += 1;
                        if j < len && bytes[j] == b'\n' {
                            j += 1;
                        }
                    } else {
                        raw.push(next);
                        j += next.len_utf8();
                    }
                }
                continue;
            }
            if ch as u32 == quote as u32 {
                j += 1;
                closed = true;
                break;
            }
            raw.push(ch);
            j += ch.len_utf8();
        }
        if !closed {
            return None;
        }
        let end = css_skip_trivia(bytes, j);
        if end < len && bytes[end] == b')' {
            return Some((raw, end + 1));
        }
        return None;
    }
    let mut raw = String::new();
    let mut j = i;
    while j < len {
        let ch = text[j..].chars().next()?;
        if ch == '\\' {
            raw.push(ch);
            j += 1;
            if j < len {
                let next = text[j..].chars().next()?;
                raw.push(next);
                j += next.len_utf8();
            }
            continue;
        }
        if ch == ')' {
            let trimmed = raw.trim().to_string();
            if trimmed.is_empty() {
                return None;
            }
            return Some((trimmed, j + 1));
        }
        if ch == ';' || ch == '{' || ch == '}' || ch == '"' || ch == '\'' || ch == '(' {
            return None;
        }
        raw.push(ch);
        j += ch.len_utf8();
    }
    None
}

/// 原生侧 CSS 清洗：仅把命中隐藏宿主字体清单的 `local(...)` 替换为缺失占位字体，
/// 其余内容逐字保留；注释、字符串字面量内的同名文本不误改。与注入脚本同用 blocked_local 清单。
fn rewrite_css_local_fonts(text: &str, blocked_local: &[String]) -> String {
    if blocked_local.is_empty() {
        return text.to_string();
    }
    let bytes = text.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut i = 0usize;
    while i < len {
        // 跳过注释
        if i + 1 < len && bytes[i] == b'/' && bytes[i + 1] == b'*' {
            let start = i;
            let mut j = i + 2;
            while j + 1 < len && !(bytes[j] == b'*' && bytes[j + 1] == b'/') {
                j += 1;
            }
            let end = if j + 1 < len { j + 2 } else { len };
            out.push_str(&text[start..end]);
            i = end;
            continue;
        }
        // 原样复制字符串字面量，避免误改 content 等声明里的 local(...) 文本
        if bytes[i] == b'"' || bytes[i] == b'\'' {
            let start = i;
            let quote = bytes[i];
            i += 1;
            while i < len {
                if bytes[i] == b'\\' {
                    i += 1;
                    if i < len {
                        let ch = text[i..].chars().next().unwrap_or(' ');
                        i += ch.len_utf8();
                    }
                    continue;
                }
                if bytes[i] == quote {
                    i += 1;
                    break;
                }
                let ch = text[i..].chars().next().unwrap_or(' ');
                i += ch.len_utf8();
            }
            out.push_str(&text[start..i]);
            continue;
        }
        let ident_boundary = i == 0
            || !(bytes[i - 1].is_ascii_alphanumeric() || bytes[i - 1] == b'-' || bytes[i - 1] == b'_');
        if ident_boundary
            && i + 5 <= len
            && bytes[i..i + 5].eq_ignore_ascii_case(b"local")
        {
            let after_name = css_skip_trivia(bytes, i + 5);
            if after_name < len && bytes[after_name] == b'(' {
                if let Some((raw_name, end)) = parse_css_local_args(text, after_name) {
                    let decoded = decode_css_font_name(&raw_name).trim().to_lowercase();
                    if blocked_local.iter().any(|b| b.eq_ignore_ascii_case(&decoded)) {
                        out.push_str("local(\"__ihui_missing_font__\")");
                    } else {
                        out.push_str(&text[i..end]);
                    }
                    i = end;
                    continue;
                }
            }
        }
        let ch = text[i..].chars().next().unwrap_or('\0');
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum CssFontSanitizeEncoding {
    Utf8,
    Latin1,
    Utf16Le,
    Utf16Be,
}

/// 从 Content-Type 头提取 charset 参数（去引号并转小写）。
fn css_content_type_charset(content_type: &str) -> Option<String> {
    content_type.split(';').skip(1).find_map(|part| {
        let (key, value) = part.trim().split_once('=')?;
        if key.trim().eq_ignore_ascii_case("charset") {
            Some(value.trim().trim_matches(['"', '\'']).to_ascii_lowercase())
        } else {
            None
        }
    })
}

/// 从 ASCII 兼容样式表开头的 `@charset "..."` 声明读取编码名。
fn css_prefix_charset(raw: &[u8]) -> Option<String> {
    let head = &raw[..raw.len().min(128)];
    let text = String::from_utf8_lossy(head);
    let trimmed = text.trim_start_matches('\u{feff}').trim_start();
    let rest = trimmed.strip_prefix("@charset")?.trim_start();
    let quote = *rest.as_bytes().first()?;
    if quote != b'"' && quote != b'\'' {
        return None;
    }
    let end = rest[1..].find(quote as char)? + 1;
    Some(rest[1..end].to_string().to_ascii_lowercase())
}

fn css_utf16_units(raw: &[u8], little_endian: bool) -> Option<Vec<u16>> {
    if raw.len() % 2 != 0 {
        return None;
    }
    Some(
        raw.chunks_exact(2)
            .map(|pair| {
                if little_endian {
                    u16::from_le_bytes([pair[0], pair[1]])
                } else {
                    u16::from_be_bytes([pair[0], pair[1]])
                }
            })
            .collect(),
    )
}

/// 解码样式表响应体：支持 BOM / Content-Type charset=UTF-16 以及 GBK、Latin-1 等
/// ASCII 兼容编码（逐字节拉丁映射，清洗后逐字节还原，原编码字节不丢失）。
fn decode_css_font_sanitize_text(
    raw: &[u8],
    content_type: Option<&str>,
) -> Option<(String, CssFontSanitizeEncoding)> {
    if let Some(rest) = raw.strip_prefix(&[0xFF, 0xFE]) {
        let units = css_utf16_units(rest, true)?;
        return String::from_utf16(&units)
            .ok()
            .map(|text| (text, CssFontSanitizeEncoding::Utf16Le));
    }
    if let Some(rest) = raw.strip_prefix(&[0xFE, 0xFF]) {
        let units = css_utf16_units(rest, false)?;
        return String::from_utf16(&units)
            .ok()
            .map(|text| (text, CssFontSanitizeEncoding::Utf16Be));
    }
    let declared = content_type
        .and_then(css_content_type_charset)
        .or_else(|| css_prefix_charset(raw));
    if let Some(charset) = declared.as_deref() {
        if charset == "utf-16le" || charset == "utf-16" {
            if let Some(units) = css_utf16_units(raw, true) {
                if let Ok(text) = String::from_utf16(&units) {
                    return Some((text, CssFontSanitizeEncoding::Utf16Le));
                }
            }
        } else if charset == "utf-16be" {
            if let Some(units) = css_utf16_units(raw, false) {
                if let Ok(text) = String::from_utf16(&units) {
                    return Some((text, CssFontSanitizeEncoding::Utf16Be));
                }
            }
        }
    }
    if let Ok(text) = std::str::from_utf8(raw) {
        return Some((text.to_string(), CssFontSanitizeEncoding::Utf8));
    }
    Some((
        raw.iter().map(|&byte| byte as char).collect(),
        CssFontSanitizeEncoding::Latin1,
    ))
}

fn encode_css_font_sanitize_text(
    text: &str,
    encoding: CssFontSanitizeEncoding,
) -> Option<Vec<u8>> {
    match encoding {
        CssFontSanitizeEncoding::Utf8 => Some(text.as_bytes().to_vec()),
        CssFontSanitizeEncoding::Latin1 => {
            let mut out = Vec::with_capacity(text.len());
            for ch in text.chars() {
                let code = ch as u32;
                if code > 0xFF {
                    return None;
                }
                out.push(code as u8);
            }
            Some(out)
        }
        CssFontSanitizeEncoding::Utf16Le => {
            let mut out = vec![0xFF, 0xFE];
            for unit in text.encode_utf16() {
                out.extend_from_slice(&unit.to_le_bytes());
            }
            Some(out)
        }
        CssFontSanitizeEncoding::Utf16Be => {
            let mut out = vec![0xFE, 0xFF];
            for unit in text.encode_utf16() {
                out.extend_from_slice(&unit.to_be_bytes());
            }
            Some(out)
        }
    }
}

/// 原生 CSS `local()` 清洗的字节入口：按样式表实际编码解码、清洗后按原编码回写；
/// 无需改动时返回 None，调用方直接放行原响应。
fn rewrite_css_local_fonts_response(
    raw: &[u8],
    blocked_local: &[String],
    content_type: Option<&str>,
) -> Option<Vec<u8>> {
    if blocked_local.is_empty() {
        return None;
    }
    let (text, encoding) = decode_css_font_sanitize_text(raw, content_type)?;
    let rewritten = rewrite_css_local_fonts(&text, blocked_local);
    if rewritten == text {
        return None;
    }
    encode_css_font_sanitize_text(&rewritten, encoding)
}

fn container_fingerprint_script(spec: &DockContainer) -> Option<String> {
    clear_container_worker_prelude(&spec.id);
    let vendor = spec
        .webgl_vendor
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let renderer = spec
        .webgl_renderer
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let screen_color_depth = spec
        .screen_color_depth
        .filter(|v| matches!(v, 16 | 24 | 30 | 32));
    let has_screen = spec.screen_width.is_some()
        || spec.screen_height.is_some()
        || spec.device_pixel_ratio.is_some()
        || screen_color_depth.is_some();
    let canvas_noise = spec.canvas_noise == Some(true);
    let text_metrics_noise = spec.text_metrics_noise == Some(true);
    let audio_noise = spec.audio_noise == Some(true);
    let audio_sample_rate = spec.audio_sample_rate.filter(|v| matches!(*v, 44100 | 48000));
    let media_codec_profile = spec
        .media_codec_profile
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "standard" | "extended" | "minimal"));
    let storage_quota_mb = spec
        .storage_quota_mb
        .filter(|v| matches!(*v, 512 | 1024 | 2048 | 4096 | 8192));
    let webgl_noise = spec.webgl_noise == Some(true);
    let client_rects_noise = spec.client_rects_noise == Some(true);
    let platform = spec
        .platform
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let has_ua = spec
        .user_agent
        .as_deref()
        .map(str::trim)
        .is_some_and(|s| !s.is_empty());
    let locale = spec
        .locale
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let timezone = spec
        .timezone
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let has_system_fp = platform.is_some() || has_ua;
    let disable_web_rtc = spec.disable_web_rtc == Some(true);
    let max_touch_points = spec.max_touch_points;
    let do_not_track = spec
        .do_not_track
        .as_deref()
        .map(str::trim)
        .filter(|s| *s == "1" || *s == "0");
    let plugins_mode = spec
        .plugins_mode
        .as_deref()
        .map(str::trim)
        .filter(|s| *s == "pdf" || *s == "none");
    let camera_count = spec.camera_count;
    let microphone_count = spec.microphone_count;
    let speaker_count = spec.speaker_count;
    let has_media_counts =
        camera_count.is_some() || microphone_count.is_some() || speaker_count.is_some();
    let geo_latitude = spec
        .geo_latitude
        .filter(|v| v.is_finite() && (-90.0..=90.0).contains(v));
    let geo_longitude = spec
        .geo_longitude
        .filter(|v| v.is_finite() && (-180.0..=180.0).contains(v));
    let has_geo = geo_latitude.is_some() && geo_longitude.is_some();
    let geo_accuracy = spec.geo_accuracy.filter(|v| (1..=100_000).contains(v)).unwrap_or(50);
    let battery_level = spec.battery_level.filter(|v| *v <= 100);
    let battery_charging = spec.battery_charging.unwrap_or(true);
    let disable_sensors = spec.disable_sensors == Some(true);
    let connection_type = spec
        .connection_type
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "slow-2g" | "2g" | "3g" | "4g"));
    let lan_ip = spec
        .lan_ip
        .as_deref()
        .map(str::trim)
        .filter(|v| is_private_lan_ipv4(v));
    let font_profile = spec
        .font_profile
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "windows" | "macos" | "minimal"));
    let webrtc_public_ip = spec
        .webrtc_public_ip
        .as_deref()
        .map(str::trim)
        .filter(|v| is_public_ipv4(v));
    let speech_voices = spec
        .speech_voices
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "windows" | "macos" | "silent"));
    let webgpu_profile = spec.webgpu_profile.as_deref().map(str::trim).filter(|v| {
        matches!(
            *v,
            "nvidia-rtx3060" | "amd-rx6700xt" | "intel-iris-xe" | "apple-m2" | "disabled"
        )
    });
    let keyboard_layout = spec
        .keyboard_layout
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "us" | "uk" | "de" | "fr"));
    let color_scheme = spec
        .color_scheme
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "light" | "dark"));
    let reduced_motion = spec
        .reduced_motion
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "reduce" | "no-preference"));
    let contrast = spec
        .contrast
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "more" | "less" | "no-preference"));
    let reduced_transparency = spec
        .reduced_transparency
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "reduce" | "no-preference"));
    let forced_colors = spec
        .forced_colors
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "active" | "none"));
    let inverted_colors = spec
        .inverted_colors
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "inverted" | "none"));
    let color_gamut = spec
        .color_gamut
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "srgb" | "p3" | "rec2020"));
    let dynamic_range = spec
        .dynamic_range
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "standard" | "high"));
    let prefers_reduced_data = spec
        .prefers_reduced_data
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "reduce" | "no-preference"));
    let notification_permission = spec
        .notification_permission
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "granted" | "denied" | "default"));
    let camera_permission = spec
        .camera_permission
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "granted" | "denied" | "default"));
    let microphone_permission = spec
        .microphone_permission
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "granted" | "denied" | "default"));
    let clipboard_permission = spec
        .clipboard_permission
        .as_deref()
        .map(str::trim)
        .filter(|v| matches!(*v, "granted" | "denied" | "default"));
    if spec.cpu_cores.is_none()
        && spec.device_memory.is_none()
        && vendor.is_none()
        && renderer.is_none()
        && !has_screen
        && !canvas_noise
        && !text_metrics_noise
        && !audio_noise
        && audio_sample_rate.is_none()
        && media_codec_profile.is_none()
        && storage_quota_mb.is_none()
        && !webgl_noise
        && !client_rects_noise
        && !has_system_fp
        && !disable_web_rtc
        && max_touch_points.is_none()
        && do_not_track.is_none()
        && plugins_mode.is_none()
        && !has_media_counts
        && !has_geo
        && battery_level.is_none()
        && !disable_sensors
        && connection_type.is_none()
        && lan_ip.is_none()
        && webrtc_public_ip.is_none()
        && font_profile.is_none()
        && speech_voices.is_none()
        && webgpu_profile.is_none()
        && keyboard_layout.is_none()
        && color_scheme.is_none()
        && reduced_motion.is_none()
        && contrast.is_none()
        && reduced_transparency.is_none()
        && forced_colors.is_none()
        && inverted_colors.is_none()
        && color_gamut.is_none()
        && dynamic_range.is_none()
        && prefers_reduced_data.is_none()
        && notification_permission.is_none()
        && camera_permission.is_none()
        && microphone_permission.is_none()
        && clipboard_permission.is_none()
        && locale.is_none()
        && timezone.is_none()
        && !container_spec_is_mobile(spec)
    {
        return None;
    }
    let seed = container_fingerprint_seed(&spec.id);
    let mut js = String::from("(() => {\n");
    js.push_str(NATIVE_MASK_SETUP_JS);
    js.push_str("const __ihuiGuard = Object.create(null);\nconst __ihuiSeen = function (key) { let s = __ihuiGuard['s:' + key]; if (!s) s = __ihuiGuard['s:' + key] = new WeakSet(); return s; };\n");
    js.push_str("\ntry {\n");
    js.push_str(AUTOMATION_SHIM_JS);
    js.push_str(CHROME_OBJECT_SHIM_JS);
    if let Some(locale) = locale {
        let normalized = locale.replace('_', "-");
        let langs = locale_language_list(&normalized);
        let locale_json = serde_json::to_string(&normalized).unwrap_or_else(|_| "\"\"".to_string());
        let langs_json = serde_json::to_string(&langs).unwrap_or_else(|_| "[]".to_string());
        let lang_js = r#"(function () {
  if (__ihuiGuard['__ihuiLanguagePatched']) return;
  __ihuiGuard['__ihuiLanguagePatched'] = true;
  const LANG = __LOCALE__;
  const LANGS = Object.freeze(__LANGS__);
  const defNav = function (key, value) {
    const getter = function () { return value; };
    let onProto = false;
    try { Object.defineProperty(Navigator.prototype, key, { get: getter, configurable: true }); onProto = true; } catch (e) {}
    let mismatch = false;
    try { mismatch = navigator[key] !== value; } catch (e) { mismatch = true; }
    if (!onProto || mismatch) { try { Object.defineProperty(navigator, key, { get: getter, configurable: true }); } catch (e) {} }
  };
  try {
    defNav('language', LANG);
    defNav('languages', LANGS);
  } catch (e) {}
})();
"#
        .replace("__LOCALE__", &locale_json)
        .replace("__LANGS__", &langs_json);
        js.push_str(&lang_js);
        js.push_str(&locale_patch_script("window", &normalized));
    }
    if let Some(tz) = timezone {
        let tz_json = serde_json::to_string(tz).unwrap_or_else(|_| "\"UTC\"".to_string());
        let locale_json = serde_json::to_string(&locale).unwrap_or_else(|_| "null".to_string());
        js.push_str(
            &TIMEZONE_PATCH_JS
                .replace("__TZ_GLOBAL__", "window")
                .replace("__TZ__", &tz_json)
                .replace("__TZ_LOCALE__", &locale_json),
        );
    }
    if let Some(cores) = spec.cpu_cores {
        js.push_str(&format!(
            "try {{ Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {{ get: () => {cores}, configurable: true }}); }} catch (e) {{ try {{ Object.defineProperty(navigator, 'hardwareConcurrency', {{ get: () => {cores}, configurable: true }}); }} catch (e2) {{}} }}\n"
        ));
    }
    if let Some(memory) = spec.device_memory {
        js.push_str(&format!(
            "try {{ Object.defineProperty(Navigator.prototype, 'deviceMemory', {{ get: () => {memory}, configurable: true }}); }} catch (e) {{ try {{ Object.defineProperty(navigator, 'deviceMemory', {{ get: () => {memory}, configurable: true }}); }} catch (e2) {{}} }}\n"
        ));
        let used_heap: u64 = 9_437_184 + u64::from(memory) * 1_048_576;
        let total_heap: u64 = used_heap + 6_815_744;
        let heap_limit: u64 = u64::from(memory.min(8)) * 536_870_912;
        let heap_js = r#"(function () {
  if (__ihuiGuard['__ihuiMemoryInfoPatched']) return;
  __ihuiGuard['__ihuiMemoryInfoPatched'] = true;
  const INFO = Object.freeze({ jsHeapSizeLimit: __LIMIT__, totalJSHeapSize: __TOTAL__, usedJSHeapSize: __USED__ });
  const getInfo = function () { return INFO; };
  try { Object.defineProperty(performance, 'memory', { configurable: true, enumerable: true, get: getInfo }); } catch (e) {}
  try { if (window.Performance && Performance.prototype) Object.defineProperty(Performance.prototype, 'memory', { configurable: true, enumerable: true, get: getInfo }); } catch (e) {}
})();
"#
            .replace("__LIMIT__", &heap_limit.to_string())
            .replace("__TOTAL__", &total_heap.to_string())
            .replace("__USED__", &used_heap.to_string());
        js.push_str(&heap_js);
    }
    if vendor.is_some() || renderer.is_some() {
        let vendor_json =
            serde_json::to_string(&vendor).unwrap_or_else(|_| "null".to_string());
        let renderer_json =
            serde_json::to_string(&renderer).unwrap_or_else(|_| "null".to_string());
        let webgl = r#"(function () {
  const VENDOR = __VENDOR__;
  const RENDERER = __RENDERER__;
  const caps = (function () {
    const t = String(RENDERER || '') + ' ' + String(VENDOR || '');
    if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(t)) {
      return { size: 8192, viewport: 16384, tex: 16, vtex: 16, ctex: 32, attrib: 16, vu: 4095, fu: 1024, vary: 30, samples: 4, point: 1024, aniso: 4 };
    }
    if (/apple|\bm1\b|\bm2\b|\bm3\b|metal/i.test(t)) {
      return { size: 16384, viewport: 16384, tex: 16, vtex: 16, ctex: 32, attrib: 16, vu: 1024, fu: 1024, vary: 31, samples: 4, point: 511, aniso: 16 };
    }
    return { size: 16384, viewport: 32767, tex: 16, vtex: 16, ctex: 32, attrib: 16, vu: 4095, fu: 1024, vary: 30, samples: 8, point: 1024, aniso: 16 };
  })();
  const ALLOWED_EXT = [
    'ANGLE_instanced_arrays', 'EXT_blend_minmax', 'EXT_clip_control', 'EXT_color_buffer_float',
    'EXT_color_buffer_half_float', 'EXT_conservative_depth', 'EXT_depth_clamp', 'EXT_disjoint_timer_query',
    'EXT_disjoint_timer_query_webgl2', 'EXT_float_blend', 'EXT_frag_depth', 'EXT_polygon_offset_clamp',
    'EXT_render_snorm', 'EXT_sRGB', 'EXT_shader_texture_lod', 'EXT_texture_compression_bptc',
    'EXT_texture_compression_rgtc', 'EXT_texture_filter_anisotropic', 'EXT_texture_mirror_clamp_to_edge',
    'EXT_texture_norm16', 'KHR_parallel_shader_compile', 'OES_draw_buffers_indexed', 'OES_element_index_uint',
    'OES_fbo_render_mipmap', 'OES_sample_variables', 'OES_standard_derivatives', 'OES_texture_float',
    'OES_texture_float_linear', 'OES_texture_half_float', 'OES_texture_half_float_linear',
    'OES_vertex_array_object', 'WEBGL_blend_func_extended', 'WEBGL_clip_cull_distance',
    'WEBGL_color_buffer_float', 'WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_etc',
    'WEBGL_compressed_texture_etc1', 'WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb',
    'WEBGL_debug_renderer_info', 'WEBGL_depth_texture', 'WEBGL_draw_buffers', 'WEBGL_lose_context',
    'WEBGL_multi_draw', 'WEBGL_polygon_mode', 'WEBGL_provoking_vertex', 'WEBGL_stencil_texturing',
  ];
  const ALLOWED_SET = {};
  for (let i = 0; i < ALLOWED_EXT.length; i++) ALLOWED_SET[ALLOWED_EXT[i]] = true;
  const PRECISION = {
    0x8DF2: [127, 127, 23],
    0x8DF1: [15, 15, 10],
    0x8DF0: [15, 15, 10],
    0x8DF5: [31, 31, 0],
    0x8DF4: [15, 15, 0],
    0x8DF3: [15, 15, 0],
  };
  const pickPrecision = function (shaderType, precisionType) {
    if (shaderType !== 0x8B31 && shaderType !== 0x8B30) return null;
    const p = PRECISION[precisionType];
    if (!p) return null;
    return { rangeMin: p[0], rangeMax: p[1], precision: p[2] };
  };
  const patchApi = function (proto) {
    if (!proto || __ihuiSeen('__ihuiApiPatched').has(proto)) return;
    try {
      __ihuiSeen('__ihuiApiPatched').add(proto);
      if (proto.getSupportedExtensions) {
        const origList = proto.getSupportedExtensions;
        proto.getSupportedExtensions = __ihuiMarkNative(function () {
          const list = origList.call(this);
          if (!Array.isArray(list)) return list;
          return list.filter(function (name) { return !!ALLOWED_SET[name]; });
        }, 'getSupportedExtensions');
      }
      if (proto.getExtension) {
        const origGet = proto.getExtension;
        proto.getExtension = __ihuiMarkNative(function (name) {
          if (typeof name === 'string' && !ALLOWED_SET[name]) return null;
          return origGet.call(this, name);
        }, 'getExtension');
      }
      if (proto.getShaderPrecisionFormat) {
        const origPrec = proto.getShaderPrecisionFormat;
        proto.getShaderPrecisionFormat = __ihuiMarkNative(function (shaderType, precisionType) {
          const hit = pickPrecision(shaderType, precisionType);
          if (hit) return hit;
          return origPrec.call(this, shaderType, precisionType);
        }, 'getShaderPrecisionFormat');
      }
    } catch (e) {}
  };
  const isGL2 = function (ctx) {
    return typeof window.WebGL2RenderingContext === 'function' && ctx instanceof window.WebGL2RenderingContext;
  };
  const patch = function (proto) {
    if (!proto || !proto.getParameter || __ihuiSeen('__ihuiFpPatched').has(proto)) return;
    try {
      __ihuiSeen('__ihuiFpPatched').add(proto);
      const orig = proto.getParameter;
      proto.getParameter = __ihuiMarkNative(function (param) {
        if (VENDOR !== null && (param === 0x9245 || param === 0x1F00)) return VENDOR;
        if (RENDERER !== null && (param === 0x9246 || param === 0x1F01)) return RENDERER;
        if (RENDERER !== null) {
          switch (param) {
            case 0x0D33: case 0x851C: case 0x84E8: return caps.size;
            case 0x0D3A: return new Int32Array([caps.viewport, caps.viewport]);
            case 0x8872: return caps.tex;
            case 0x8B4C: return caps.vtex;
            case 0x8B4D: return caps.ctex;
            case 0x8869: return caps.attrib;
            case 0x8DFB: return caps.vu;
            case 0x8DFD: return caps.fu;
            case 0x8DFC: return caps.vary;
            case 0x8D57: return isGL2(this) ? caps.samples : orig.call(this, param);
            case 0x846E: return new Float32Array([1, 1]);
            case 0x846D: return new Float32Array([1, caps.point]);
            case 0x84FF: {
              const cur = orig.call(this, param);
              if (cur !== null && cur !== undefined) return caps.aniso;
              break;
            }
          }
        }
        return orig.call(this, param);
      }, 'getParameter');
      if (proto.getContextAttributes) {
        const origAttrs = proto.getContextAttributes;
        proto.getContextAttributes = __ihuiMarkNative(function () {
          const attrs = origAttrs.call(this);
          if (!attrs) return attrs;
          const out = Object.assign({}, attrs);
          out.alpha = true;
          out.antialias = true;
          out.depth = true;
          out.desynchronized = false;
          out.failIfMajorPerformanceCaveat = false;
          out.powerPreference = 'default';
          out.premultipliedAlpha = true;
          out.preserveDrawingBuffer = false;
          out.stencil = false;
          return out;
        }, 'getContextAttributes');
        try { proto.getContextAttributes.toString = Function.prototype.toString.bind(origAttrs); } catch (e) {}
      }
    } catch (e) {}
  };
  try { patch(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype); } catch (e) {}
  try { patch(window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype); } catch (e) {}
  try { patchApi(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype); } catch (e) {}
  try { patchApi(window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype); } catch (e) {}
  __ihuiGuard['__ihuiWebglApiPatched'] = true;
  __ihuiGuard['__ihuiWebglCapsPatched'] = true;
  __ihuiGuard['__ihuiWebglAttrsPatched'] = true;
})();
"#
        .replace("__VENDOR__", &vendor_json)
        .replace("__RENDERER__", &renderer_json);
        js.push_str(&webgl);
    }
    if has_screen
        || max_touch_points.is_some()
        || color_scheme.is_some()
        || reduced_motion.is_some()
        || contrast.is_some()
        || reduced_transparency.is_some()
        || forced_colors.is_some()
        || inverted_colors.is_some()
        || color_gamut.is_some()
        || dynamic_range.is_some()
        || prefers_reduced_data.is_some()
    {
        let sw = spec
            .screen_width
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let sh = spec
            .screen_height
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let dpr = spec
            .device_pixel_ratio
            .map(|v| format!("{v:.2}"))
            .unwrap_or_else(|| "null".to_string());
        let forced_color_profile = container_force_color_profile(spec);
        // HDR10 色彩配置下浏览器真实屏幕为 10bit/component（CSS color:10、dynamic-range:high），
        // 页面注入的 screen.colorDepth 与 matchMedia 必须同口径，避免 24/30 与 CSS 相互拆穿。
        let color_depth = if forced_color_profile.is_some() {
            Some(30)
        } else {
            screen_color_depth
        }
        .map(|v| v.to_string())
        .unwrap_or_else(|| "null".to_string());
        let dynamic_range_eff = if forced_color_profile.is_some() {
            Some("high")
        } else {
            dynamic_range
        };
        let touch_json = max_touch_points
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let color_scheme_json =
            serde_json::to_string(&color_scheme).unwrap_or_else(|_| "null".to_string());
        let reduced_motion_json =
            serde_json::to_string(&reduced_motion).unwrap_or_else(|_| "null".to_string());
        let contrast_json =
            serde_json::to_string(&contrast).unwrap_or_else(|_| "null".to_string());
        let reduced_transparency_json =
            serde_json::to_string(&reduced_transparency).unwrap_or_else(|_| "null".to_string());
        let forced_colors_json =
            serde_json::to_string(&forced_colors).unwrap_or_else(|_| "null".to_string());
        let inverted_colors_json =
            serde_json::to_string(&inverted_colors).unwrap_or_else(|_| "null".to_string());
        let color_gamut_json =
            serde_json::to_string(&color_gamut).unwrap_or_else(|_| "null".to_string());
        let dynamic_range_json =
            serde_json::to_string(&dynamic_range_eff).unwrap_or_else(|_| "null".to_string());
        let prefers_reduced_data_json = serde_json::to_string(&prefers_reduced_data)
            .unwrap_or_else(|_| "null".to_string());
        let mobile_json = if container_spec_is_mobile(spec) { "true" } else { "false" };
        // 屏幕可用区域（availWidth/availHeight）按平台系统栏扣减，避免和整屏宽高完全相等。
        let (avail_inset_x, avail_inset_y) = container_screen_avail_inset(spec);
        let sw_avail = spec
            .screen_width
            .map(|v| v.saturating_sub(avail_inset_x).to_string())
            .unwrap_or_else(|| "null".to_string());
        let sh_avail = spec
            .screen_height
            .map(|v| v.saturating_sub(avail_inset_y).to_string())
            .unwrap_or_else(|| "null".to_string());
        let screen = r#"(function () {
  if (__ihuiGuard['__ihuiScreenPatched']) return;
  __ihuiGuard['__ihuiScreenPatched'] = true;
  const SW = __SW__, SH = __SH__, DPR = __DPR__, CDEPTH = __CDEPTH__;
  const AW = __AW__, AH = __AH__;
  const HAS_SCREEN = __HAS_SCREEN__;
  const TOUCH = __TOUCH__, MOBILE = __MOBILE__;
  const COLOR_SCHEME = __COLOR_SCHEME__, REDUCED_MOTION = __REDUCED_MOTION__, CONTRAST = __CONTRAST__;
  const REDUCED_TRANSPARENCY = __REDUCED_TRANSPARENCY__, FORCED_COLORS = __FORCED_COLORS__, INVERTED_COLORS = __INVERTED_COLORS__;
  const COLOR_GAMUT = __COLOR_GAMUT__, DYNAMIC_RANGE = __DYNAMIC_RANGE__, PREFERS_REDUCED_DATA = __PREFERS_REDUCED_DATA__;
  const def = function (obj, key, val) {
    if (!obj || val === null) return;
    try { Object.defineProperty(obj, key, { get: function () { return val; }, configurable: true }); } catch (e) {}
  };
  const defGet = function (obj, key, getter) {
    if (!obj) return;
    try { Object.defineProperty(obj, key, { get: getter, configurable: true }); } catch (e) {}
  };
  // Chromium 的 window.outerWidth/outerHeight 在任意子帧都取顶层窗口矩形（RootWindowRect），
  // 停靠子窗无边框时即顶层视口尺寸；先捕获原生 getter，供跨域/沙箱子帧与顶层共用同一
  // 有效屏幕尺寸和窗口外框，避免各帧各算一套 screen/outer 被指纹关联拆穿。
  const nativeRootDims = (function () {
    try {
      const wd = Object.getOwnPropertyDescriptor(window, 'outerWidth') || (window.Window && Object.getOwnPropertyDescriptor(Window.prototype, 'outerWidth'));
      const hd = Object.getOwnPropertyDescriptor(window, 'outerHeight') || (window.Window && Object.getOwnPropertyDescriptor(Window.prototype, 'outerHeight'));
      if (wd && typeof wd.get === 'function' && hd && typeof hd.get === 'function') {
        return function () {
          try {
            const w = Number(wd.get.call(window)) || 0;
            const h = Number(hd.get.call(window)) || 0;
            return [w, h];
          } catch (e) { return [0, 0]; }
        };
      }
    } catch (e) {}
    return function () { return [0, 0]; };
  })();
  const topViewport = function () {
    const iw = Number(window.innerWidth) || 0;
    const ih = Number(window.innerHeight) || 0;
    if (window === window.top) return [iw, ih];
    try {
      const tw = Number(window.top.innerWidth) || 0;
      const th = Number(window.top.innerHeight) || 0;
      if (tw > 0 && th > 0) return [tw, th];
    } catch (e) {}
    const root = nativeRootDims();
    if (root[0] > 0 && root[1] > 0) return root;
    return [iw, ih];
  };
  // 停靠窗实际视口可能大于容器配置屏幕：JS 的 screen 宽高随视口自动撑到至少容纳
  // 窗口外框（16px 左右边框、88px 标签/地址栏），可用区域继续按平台系统栏扣减。
  // 与 Rust 侧 container_effective_screen_dims 同口径：撑开或移动端容器遇到方向相反时
  // 交换宽高，保证 screen.orientation 与 CSS orientation 一致；避免 innerWidth > screen.width
  // 与 outerWidth === innerWidth 暴露停靠 WebView 环境，并保证 CSS device-width 同源。
  const screenDims = function () {
    let w = SW, h = SH;
    let expanded = false;
    const vp = topViewport();
    const iw = vp[0], ih = vp[1];
    if (w !== null && iw > 0) {
      const needW = iw + 16;
      if (needW > w) { w = needW; expanded = true; }
    }
    if (h !== null && ih > 0) {
      const insetY = (SH !== null && AH !== null) ? Math.max(0, SH - AH) : 0;
      const needH = ih + 88 + insetY;
      if (needH > h) { h = needH; expanded = true; }
    }
    if (w !== null && h !== null && iw > 0 && ih > 0 && (MOBILE || expanded)) {
      if ((iw >= ih) !== (w >= h)) { const t = w; w = h; h = t; }
    }
    return [w, h];
  };
  const screenAvail = function () {
    const dims = screenDims();
    let aw = AW, ah = AH;
    if (AW !== null && dims[0] !== null) {
      const insetX = (SW !== null && AW !== null) ? Math.max(0, SW - AW) : 0;
      aw = Math.max(0, dims[0] - insetX);
    }
    if (AH !== null && dims[1] !== null) {
      const insetY = (SH !== null && AH !== null) ? Math.max(0, SH - AH) : 0;
      ah = Math.max(0, dims[1] - insetY);
    }
    return [aw, ah];
  };
  const screenOrientationType = function () {
    const dims = screenDims();
    const w = dims[0] !== null ? dims[0] : (Number(window.screen && screen.width) || 0);
    const h = dims[1] !== null ? dims[1] : (Number(window.screen && screen.height) || 0);
    return h > w ? 'portrait-primary' : 'landscape-primary';
  };
  // 真实移动端浏览器横屏时方向角为 90°、window.orientation 同为 90；桌面保持 0。
  const screenOrientationAngle = function () {
    if (!MOBILE) return 0;
    const dims = screenDims();
    const w = dims[0] !== null ? dims[0] : (Number(window.screen && screen.width) || 0);
    const h = dims[1] !== null ? dims[1] : (Number(window.screen && screen.height) || 0);
    return w > h ? 90 : 0;
  };
  try {
    if (window.Screen && Screen.prototype) {
      if (SW !== null) defGet(Screen.prototype, 'width', function () { return screenDims()[0]; });
      if (SH !== null) defGet(Screen.prototype, 'height', function () { return screenDims()[1]; });
      if (AW !== null) defGet(Screen.prototype, 'availWidth', function () { return screenAvail()[0]; });
      if (AH !== null) defGet(Screen.prototype, 'availHeight', function () { return screenAvail()[1]; });
      def(Screen.prototype, 'availLeft', 0);
      def(Screen.prototype, 'availTop', 0);
      def(Screen.prototype, 'colorDepth', CDEPTH);
      def(Screen.prototype, 'pixelDepth', CDEPTH);
    }
  } catch (e) {}
  try {
    if (window.screen) {
      if (SW !== null) defGet(screen, 'width', function () { return screenDims()[0]; });
      if (SH !== null) defGet(screen, 'height', function () { return screenDims()[1]; });
      if (AW !== null) defGet(screen, 'availWidth', function () { return screenAvail()[0]; });
      if (AH !== null) defGet(screen, 'availHeight', function () { return screenAvail()[1]; });
      def(screen, 'availLeft', 0);
      def(screen, 'availTop', 0);
      def(screen, 'colorDepth', CDEPTH);
      def(screen, 'pixelDepth', CDEPTH);
    }
  } catch (e) {}
  // Window Management API 的 getScreenDetails 会返回多屏拓扑与每屏尺寸/缩放/色深；
  // 只改 screen.* 会被它拆穿，因此配置任一屏幕字段时统一接管为与 screen 一致的单屏详情。
  // 但桌面 Chrome 才暴露该 API，Android/iOS Chrome 没有 getScreenDetails、
  // ScreenDetails/ScreenDetailed 与 screen.isExtended；移动端容器必须删除宿主 WebView2 暴露的接口。
  if (HAS_SCREEN) {
    if (!MOBILE) {
    try {
      if (window.Screen && Screen.prototype) def(Screen.prototype, 'isExtended', false);
      if (window.screen) def(screen, 'isExtended', false);
    } catch (e) {}
    try {
      const sdProto = (window.ScreenDetailed && ScreenDetailed.prototype) || (window.Screen && Screen.prototype) || Object.prototype;
      const detailed = Object.create(sdProto);
      const orientation = {
        angle: 0,
        onchange: null,
        addEventListener: function () {},
        removeEventListener: function () {},
        dispatchEvent: function () { return true; },
      };
      try { Object.defineProperty(orientation, 'type', { get: screenOrientationType, enumerable: true, configurable: true }); } catch (e) { orientation.type = screenOrientationType(); }
      const detailGetters = {
        width: function () { const d = screenDims(); return d[0] !== null ? d[0] : (Number(window.screen && screen.width) || 0); },
        height: function () { const d = screenDims(); return d[1] !== null ? d[1] : (Number(window.screen && screen.height) || 0); },
        availWidth: function () {
          const d = screenDims(), a = screenAvail();
          const w = d[0] !== null ? d[0] : (Number(window.screen && screen.width) || 0);
          return a[0] !== null ? a[0] : (Number(window.screen && screen.availWidth) || w);
        },
        availHeight: function () {
          const d = screenDims(), a = screenAvail();
          const h = d[1] !== null ? d[1] : (Number(window.screen && screen.height) || 0);
          return a[1] !== null ? a[1] : (Number(window.screen && screen.availHeight) || h);
        },
        availLeft: function () { return 0; },
        availTop: function () { return 0; },
        left: function () { return 0; },
        top: function () { return 0; },
        colorDepth: function () { return CDEPTH !== null ? CDEPTH : (Number(window.screen && (screen.colorDepth || screen.pixelDepth)) || 24); },
        pixelDepth: function () { return CDEPTH !== null ? CDEPTH : (Number(window.screen && (screen.pixelDepth || screen.colorDepth)) || 24); },
        devicePixelRatio: function () { return DPR !== null ? DPR : (Number(window.devicePixelRatio) || 1); },
        isExtended: function () { return false; },
        isInternal: function () { return true; },
        label: function () { return ''; },
      };
      Object.keys(detailGetters).forEach(function (k) {
        try { Object.defineProperty(detailed, k, { get: detailGetters[k], enumerable: true, configurable: true }); } catch (e) {}
      });
      try { Object.defineProperty(detailed, 'orientation', { get: function () { return orientation; }, enumerable: true, configurable: true }); } catch (e) {}
      try { Object.defineProperty(detailed, Symbol.toStringTag, { value: 'ScreenDetailed', configurable: true }); } catch (e) {}
      const screens = Object.freeze([detailed]);
      const makeDetails = function () {
        const d = typeof EventTarget === 'function' ? new EventTarget() : {};
        if (typeof EventTarget !== 'function') {
          d.addEventListener = function () {};
          d.removeEventListener = function () {};
          d.dispatchEvent = function () { return true; };
        }
        try {
          Object.defineProperties(d, {
            currentScreen: { get: function () { return detailed; }, enumerable: true, configurable: true },
            screens: { get: function () { return screens; }, enumerable: true, configurable: true },
            oncurrentscreenchange: { value: null, writable: true, enumerable: true, configurable: true },
            onscreenschange: { value: null, writable: true, enumerable: true, configurable: true },
          });
        } catch (e) {}
        try { Object.defineProperty(d, Symbol.toStringTag, { value: 'ScreenDetails', configurable: true }); } catch (e) {}
        return d;
      };
      const fakeGetScreenDetails = function getScreenDetails() {
        try { return Promise.resolve(makeDetails()); } catch (e) { return Promise.reject(e); }
      };
      try { Object.defineProperty(window, 'getScreenDetails', { value: fakeGetScreenDetails, writable: true, configurable: true }); } catch (e) {}
      try { if (window.Window && Window.prototype) Object.defineProperty(Window.prototype, 'getScreenDetails', { value: fakeGetScreenDetails, writable: true, configurable: true }); } catch (e) {}
    } catch (e) {}
    }
  }
  try {
    if (SW !== null && SH !== null) {
      if (window.ScreenOrientation && ScreenOrientation.prototype) {
        defGet(ScreenOrientation.prototype, 'type', screenOrientationType);
        defGet(ScreenOrientation.prototype, 'angle', screenOrientationAngle);
      }
      if (window.screen && screen.orientation) {
        defGet(screen.orientation, 'type', screenOrientationType);
        defGet(screen.orientation, 'angle', screenOrientationAngle);
      }
      defGet(window, 'orientation', screenOrientationAngle);
    }
  } catch (e) {}
  try { def(window, 'devicePixelRatio', DPR); } catch (e) {}
  try { if (window.Window && Window.prototype) def(Window.prototype, 'devicePixelRatio', DPR); } catch (e) {}
  // 真实浏览器外框比视口多一圈边框和顶部标签/地址栏；停靠子窗的 innerWidth 与
  // outerWidth 原本相等，容易被风控判为“自动化/WebView”。同时把窗口坐标归零，
  // 并与已配置的屏幕可用区域保持 outer <= avail，避免出现比可用桌面还大的窗口。
  try {
    const outerW = function () {
      const iw = topViewport()[0];
      const plus = iw + 16;
      const awNow = screenAvail()[0];
      if (SW === null || AW === null) return plus;
      return plus > awNow ? Math.max(iw, awNow) : plus;
    };
    const outerH = function () {
      const ih = topViewport()[1];
      const plus = ih + 88;
      const ahNow = screenAvail()[1];
      if (SH === null || AH === null) return plus;
      return plus > ahNow ? Math.max(ih, ahNow) : plus;
    };
    defGet(window, 'outerWidth', outerW);
    defGet(window, 'outerHeight', outerH);
    defGet(window, 'screenX', function () { return 0; });
    defGet(window, 'screenY', function () { return 0; });
    defGet(window, 'screenLeft', function () { return 0; });
    defGet(window, 'screenTop', function () { return 0; });
    if (window.Window && Window.prototype) {
      defGet(Window.prototype, 'outerWidth', outerW);
      defGet(Window.prototype, 'outerHeight', outerH);
      defGet(Window.prototype, 'screenX', function () { return 0; });
      defGet(Window.prototype, 'screenY', function () { return 0; });
      defGet(Window.prototype, 'screenLeft', function () { return 0; });
      defGet(Window.prototype, 'screenTop', function () { return 0; });
    }
  } catch (e) {}
  // 非整数 DPR/高缩放下 visualViewport.width 会返回 1699.333… 这类小数，而 innerWidth 是取整后的 1699；
  // 停靠窗没有捏合缩放，按 innerWidth/innerHeight 归一化亚像素差，避免视口宽高被拿来识别 WebView。
  try {
    if (window.VisualViewport && VisualViewport.prototype) {
      const vvProto = VisualViewport.prototype;
      const vvW = Object.getOwnPropertyDescriptor(vvProto, 'width');
      const vvH = Object.getOwnPropertyDescriptor(vvProto, 'height');
      if (vvW && vvW.get) {
        const vvWidthGetter = function () {
          const raw = vvW.get.call(this);
          const iw = Number(window.innerWidth) || 0;
          return iw > 0 && Math.abs(raw - iw) < 2 ? iw : raw;
        };
        try { __ihuiMarkNative(vvWidthGetter, 'get width'); } catch (e) {}
        defGet(vvProto, 'width', vvWidthGetter);
      }
      if (vvH && vvH.get) {
        const vvHeightGetter = function () {
          const raw = vvH.get.call(this);
          const ih = Number(window.innerHeight) || 0;
          return ih > 0 && Math.abs(raw - ih) < 2 ? ih : raw;
        };
        try { __ihuiMarkNative(vvHeightGetter, 'get height'); } catch (e) {}
        defGet(vvProto, 'height', vvHeightGetter);
      }
    }
  } catch (e) {}
  // 只改 screen.width / devicePixelRatio 会被 CSS 媒体查询拆穿：
  // matchMedia('(resolution: 2dppx)') 或 '(device-width: 1280px)' 仍会读到宿主真实值。
  // 把设备尺寸/分辨率/宽高比媒体查询改为按本容器配置求值，其余未知查询原样交给浏览器。
  try {
    if (typeof window.matchMedia === 'function') {
      const nativeMM = window.matchMedia.bind(window);
      const EPS = 0.001;
      const parsePx = function (raw) {
        const m = String(raw || '').trim().match(/^(-?[0-9.]+)px$/i);
        return m ? parseFloat(m[1]) : null;
      };
      const parseRatio = function (raw) {
        const s = String(raw || '').trim();
        const m = s.match(/^([0-9.]+)\s*\/\s*([0-9.]+)$/);
        if (m) return parseFloat(m[1]) / parseFloat(m[2]);
        const f = parseFloat(s);
        return isFinite(f) ? f : null;
      };
      const parseDppx = function (raw) {
        const m = String(raw || '').trim().match(/^([0-9.]+)\s*(dppx|x|dpi|dpcm)?$/i);
        if (!m) return null;
        const v = parseFloat(m[1]);
        if (!isFinite(v)) return null;
        const u = (m[2] || 'dppx').toLowerCase();
        if (u === 'dpi') return v / 96;
        if (u === 'dpcm') return (v * 2.54) / 96;
        return v;
      };
      const evalFeature = function (feature, value) {
        const f = feature.trim().toLowerCase();
        const v = String(value || '').trim();
        if (f === 'device-width' || f === 'min-device-width' || f === 'max-device-width') {
          if (SW === null) return null;
          const ew = screenDims()[0];
          if (ew === null) return null;
          const n = parsePx(v);
          if (n === null) return null;
          return f === 'device-width' ? Math.abs(ew - n) <= EPS : f === 'min-device-width' ? ew >= n : ew <= n;
        }
        if (f === 'device-height' || f === 'min-device-height' || f === 'max-device-height') {
          if (SH === null) return null;
          const eh = screenDims()[1];
          if (eh === null) return null;
          const n = parsePx(v);
          if (n === null) return null;
          return f === 'device-height' ? Math.abs(eh - n) <= EPS : f === 'min-device-height' ? eh >= n : eh <= n;
        }
        if (f === 'resolution' || f === 'min-resolution' || f === 'max-resolution') {
          if (DPR === null) return null;
          const n = parseDppx(v);
          if (n === null) return null;
          return f === 'resolution' ? Math.abs(DPR - n) <= EPS : f === 'min-resolution' ? DPR + EPS >= n : DPR - EPS <= n;
        }
        if (f === '-webkit-device-pixel-ratio' || f === '-webkit-min-device-pixel-ratio' || f === '-webkit-max-device-pixel-ratio') {
          if (DPR === null) return null;
          const n = parseFloat(v);
          if (!isFinite(n)) return null;
          return f === '-webkit-device-pixel-ratio' ? Math.abs(DPR - n) <= EPS : f === '-webkit-min-device-pixel-ratio' ? DPR + EPS >= n : DPR - EPS <= n;
        }
        if (f === 'device-aspect-ratio' || f === 'min-device-aspect-ratio' || f === 'max-device-aspect-ratio') {
          if (SW === null || SH === null) return null;
          const ed = screenDims();
          if (ed[0] === null || ed[1] === null) return null;
          const n = parseRatio(v);
          if (n === null || !isFinite(n)) return null;
          const cur = ed[0] / ed[1];
          return f === 'device-aspect-ratio' ? Math.abs(cur - n) <= EPS : f === 'min-device-aspect-ratio' ? cur + EPS >= n : cur - EPS <= n;
        }
        if (f === 'orientation') {
          if (v !== 'landscape' && v !== 'portrait') return null;
          const landscape = Number(window.innerWidth) >= Number(window.innerHeight);
          return v === 'landscape' ? landscape : !landscape;
        }
        if (f === 'pointer' || f === 'any-pointer') {
          if (TOUCH === null) return null;
          if (v !== 'fine' && v !== 'coarse' && v !== 'none') return null;
          if (TOUCH === 0) return v === 'fine';
          if (MOBILE) return v === 'coarse';
          return v === 'fine' || (f === 'any-pointer' && v === 'coarse');
        }
        if (f === 'hover' || f === 'any-hover') {
          if (TOUCH === null) return null;
          if (v !== 'hover' && v !== 'none') return null;
          if (TOUCH === 0) return v === 'hover';
          if (MOBILE) return v === 'none';
          return v === 'hover';
        }
        if (f === 'prefers-color-scheme') {
          if (COLOR_SCHEME === null) return null;
          if (v !== 'light' && v !== 'dark') return null;
          return v === COLOR_SCHEME;
        }
        if (f === 'prefers-reduced-motion') {
          if (REDUCED_MOTION === null) return null;
          if (v !== 'reduce' && v !== 'no-preference') return null;
          return v === REDUCED_MOTION;
        }
        if (f === 'prefers-contrast') {
          if (CONTRAST === null) return null;
          if (v !== 'more' && v !== 'less' && v !== 'no-preference') return null;
          return v === CONTRAST;
        }
        if (f === 'prefers-reduced-transparency') {
          if (REDUCED_TRANSPARENCY === null) return null;
          if (v !== 'reduce' && v !== 'no-preference') return null;
          return v === REDUCED_TRANSPARENCY;
        }
        if (f === 'forced-colors') {
          if (FORCED_COLORS === null) return null;
          if (v !== 'active' && v !== 'none') return null;
          return v === FORCED_COLORS;
        }
        if (f === 'inverted-colors') {
          // WebView2 131 的 CSS 引擎不支持该媒体特性（@media 永不命中），不能只把
          // matchMedia 伪造成 true；交回原生实现，由原生与 CSS 同为不支持/同为 CDP 结果。
          return null;
        }
        if (f === 'color-gamut') {
          if (COLOR_GAMUT === null) return null;
          if (v !== 'srgb' && v !== 'p3' && v !== 'rec2020') return null;
          if (COLOR_GAMUT === 'rec2020') return true;
          if (COLOR_GAMUT === 'p3') return v === 'srgb' || v === 'p3';
          return v === 'srgb';
        }
        if (f === 'dynamic-range') {
          if (DYNAMIC_RANGE === null) return null;
          if (v !== 'standard' && v !== 'high') return null;
          return DYNAMIC_RANGE === 'high' ? true : v === 'standard';
        }
        if (f === 'prefers-reduced-data') {
          // 同上：真实 CSS 不支持时保持原生 false，避免 matchMedia 与 CSS 相互拆穿。
          return null;
        }
        if (f === 'display-mode') {
          if (v === 'browser') return true;
          if (v === 'standalone' || v === 'minimal-ui' || v === 'fullscreen' || v === 'window-controls-overlay') return false;
          return null;
        }
        if (f === 'update') {
          if (v === 'fast') return true;
          if (v === 'slow') return false;
          return null;
        }
        if (f === 'scripting') {
          if (v === 'enabled') return true;
          if (v === 'none' || v === 'initial-only') return false;
          return null;
        }
        return null;
      };
      const evalQuery = function (q) {
        const text = String(q || '').trim().toLowerCase();
        if (!text) return null;
        const parts = text.split(/\s+and\s+/);
        let negate = false;
        const clauses = [];
        for (let i = 0; i < parts.length; i++) {
          let p = parts[i].trim();
          if (i === 0) {
            if (p.indexOf('not ') === 0) { negate = true; p = p.slice(4).trim(); }
            else if (p.indexOf('only ') === 0) { p = p.slice(5).trim(); }
          }
          if (p === 'screen' || p === 'all') continue;
          if (p === 'print' || p === 'speech') { clauses.push(false); continue; }
          if (p.charAt(0) === '(' && p.charAt(p.length - 1) === ')') {
            const inner = p.slice(1, -1);
            const idx = inner.indexOf(':');
            if (idx < 0) return null;
            const r = evalFeature(inner.slice(0, idx), inner.slice(idx + 1));
            if (r === null) return null;
            clauses.push(!!r);
          } else return null;
        }
        let result = clauses.length ? clauses.every(Boolean) : true;
        if (negate) result = !result;
        return result;
      };
      const patchedMM = function (query) {
        const q = String(query == null ? '' : query);
        try {
          const top = q.split(',');
          let any = false;
          for (let i = 0; i < top.length; i++) {
            const r = evalQuery(top[i]);
            if (r === null) return nativeMM(q);
            if (r) any = true;
          }
          const list = Object.create(window.MediaQueryList && MediaQueryList.prototype ? MediaQueryList.prototype : Object.prototype);
          const listeners = [];
          Object.defineProperties(list, {
            media: { value: q, configurable: true },
            matches: { value: any, configurable: true, enumerable: true },
            onchange: { value: null, writable: true, configurable: true },
          });
          list.addListener = function (fn) { if (fn) listeners.push(fn); };
          list.removeListener = function (fn) { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
          list.addEventListener = function (type, fn) { if (type === 'change' && fn) listeners.push(fn); };
          list.removeEventListener = function (type, fn) { if (type === 'change') { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); } };
          list.dispatchEvent = function (ev) {
            const copy = listeners.slice();
            for (let i = 0; i < copy.length; i++) {
              try {
                const fn = copy[i];
                if (typeof fn === 'function') fn.call(list, ev);
                else if (fn && typeof fn.handleEvent === 'function') fn.handleEvent(ev);
              } catch (e) {}
            }
            return true;
          };
          return list;
        } catch (e) { return nativeMM(q); }
      };
      __ihuiMarkNative(patchedMM, 'matchMedia');
      try { window.matchMedia = patchedMM; } catch (e) {}
      try { if (window.Window && Window.prototype) Object.defineProperty(Window.prototype, 'matchMedia', { value: patchedMM, writable: true, configurable: true }); } catch (e) {}
    }
  } catch (e) {}
})();
"#
        .replace("__SW__", &sw)
        .replace("__SH__", &sh)
        .replace("__AW__", &sw_avail)
        .replace("__AH__", &sh_avail)
        .replace("__DPR__", &dpr)
        .replace("__CDEPTH__", &color_depth)
        .replace("__HAS_SCREEN__", if has_screen { "true" } else { "false" })
        .replace("__TOUCH__", &touch_json)
        .replace("__MOBILE__", &mobile_json)
        .replace("__COLOR_SCHEME__", &color_scheme_json)
        .replace("__REDUCED_MOTION__", &reduced_motion_json)
        .replace("__CONTRAST__", &contrast_json)
        .replace("__REDUCED_TRANSPARENCY__", &reduced_transparency_json)
        .replace("__FORCED_COLORS__", &forced_colors_json)
        .replace("__INVERTED_COLORS__", &inverted_colors_json)
        .replace("__COLOR_GAMUT__", &color_gamut_json)
        .replace("__DYNAMIC_RANGE__", &dynamic_range_json)
        .replace("__PREFERS_REDUCED_DATA__", &prefers_reduced_data_json);
        js.push_str(&screen);
    }
    if container_spec_is_mobile(spec) {
        let (hide_win, hide_nav) = container_mobile_hide_desktop_apis(spec);
        let hide_win_json = serde_json::to_string(&hide_win).unwrap_or_else(|_| "[]".to_string());
        let hide_nav_json = serde_json::to_string(&hide_nav).unwrap_or_else(|_| "[]".to_string());
        let mobile_apis = r#"(function () {
  if (__ihuiGuard['__ihuiMobileDesktopApiHidden']) return;
  __ihuiGuard['__ihuiMobileDesktopApiHidden'] = true;
  const WIN = __WIN__;
  const NAV = __NAV__;
  const drop = function (obj, key) {
    if (!obj) return;
    try { delete obj[key]; } catch (e) {}
    try {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        Object.defineProperty(obj, key, { value: undefined, configurable: true, writable: true });
      }
    } catch (e) {}
  };
  for (let i = 0; i < WIN.length; i++) {
    drop(window, WIN[i]);
    try { if (window.Window && Window.prototype) drop(Window.prototype, WIN[i]); } catch (e) {}
  }
  for (let i = 0; i < NAV.length; i++) {
    drop(window.navigator, NAV[i]);
    try { if (window.Navigator && Navigator.prototype) drop(Navigator.prototype, NAV[i]); } catch (e) {}
  }
  try { if (window.Screen && Screen.prototype) drop(Screen.prototype, 'isExtended'); } catch (e) {}
  try { if (window.screen) drop(window.screen, 'isExtended'); } catch (e) {}
})();
"#
            .replace("__WIN__", &hide_win_json)
            .replace("__NAV__", &hide_nav_json);
        js.push_str(&mobile_apis);
    }
    if canvas_noise {
        let canvas = r#"(function () {
  if (__ihuiGuard['__ihuiCanvasNoisePatched']) return;
  __ihuiGuard['__ihuiCanvasNoisePatched'] = true;
  const SEED = __SEED__;
  const proto = window.HTMLCanvasElement && HTMLCanvasElement.prototype;
  const nativeGet = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype.getImageData;
  if (!proto || !nativeGet) return;
  const perturb = function (data, w, h) {
    if (!data || !w || !h) return;
    const total = w * h;
    if (total <= 0 || data.length < total * 4) return;
    const i1 = (SEED % total) * 4;
    data[i1] = (data[i1] + ((SEED & 1) ? 1 : 255)) & 255;
    const i2 = (((SEED * 31 + 17) % total) * 4) + 1;
    data[i2] = (data[i2] + ((SEED & 2) ? 1 : 255)) & 255;
  };
  try {
    Object.defineProperty(CanvasRenderingContext2D.prototype, 'getImageData', {
      configurable: true,
      writable: true,
      value: function () {
        const out = nativeGet.apply(this, arguments);
        try { perturb(out.data, out.width, out.height); } catch (e) {}
        return out;
      },
    });
  } catch (e) {}
  try {
    const offProto = window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype;
    if (offProto && offProto.getImageData) {
      const nativeOff = offProto.getImageData;
      Object.defineProperty(offProto, 'getImageData', {
        configurable: true,
        writable: true,
        value: function () {
          const out = nativeOff.apply(this, arguments);
          try { perturb(out.data, out.width, out.height); } catch (e) {}
          return out;
        },
      });
    }
  } catch (e) {}
  const clonePerturbed = function (canvas) {
    try {
      const w = canvas.width, h = canvas.height;
      if (!w || !h) return null;
      const clone = document.createElement('canvas');
      clone.width = w;
      clone.height = h;
      const ctx = clone.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(canvas, 0, 0);
      const img = nativeGet.call(ctx, 0, 0, w, h);
      perturb(img.data, w, h);
      ctx.putImageData(img, 0, 0);
      return clone;
    } catch (e) { return null; }
  };
  const nativeToDataURL = proto.toDataURL;
  try {
    proto.toDataURL = __ihuiMarkNative(function () {
      const clone = clonePerturbed(this);
      if (!clone) return nativeToDataURL.apply(this, arguments);
      return nativeToDataURL.apply(clone, arguments);
    }, 'toDataURL');
  } catch (e) {}
  const nativeToBlob = proto.toBlob;
  try {
    proto.toBlob = __ihuiMarkNative(function () {
      const args = Array.prototype.slice.call(arguments);
      const clone = clonePerturbed(this);
      if (!clone) return nativeToBlob.apply(this, args);
      return nativeToBlob.apply(clone, args);
    }, 'toBlob');
  } catch (e) {}
  const offCanvasProto = window.OffscreenCanvas && OffscreenCanvas.prototype;
  const nativeConvertToBlob = offCanvasProto && offCanvasProto.convertToBlob;
  if (offCanvasProto && typeof nativeConvertToBlob === 'function') {
    try {
      offCanvasProto.convertToBlob = __ihuiMarkNative(function () {
        try {
          const w = this.width, h = this.height;
          if (w && h) {
            const tmp = new OffscreenCanvas(w, h);
            const ctx = tmp.getContext('2d');
            if (ctx) {
              ctx.drawImage(this, 0, 0);
              const img = ctx.getImageData(0, 0, w, h);
              ctx.putImageData(img, 0, 0);
              return nativeConvertToBlob.apply(tmp, arguments);
            }
          }
        } catch (e) {}
        return nativeConvertToBlob.apply(this, arguments);
      }, 'convertToBlob');
    } catch (e) {}
  }
})();
"#
        .replace("__SEED__", &seed.to_string());
        js.push_str(&canvas);
    }
    if text_metrics_noise {
        let text_metrics = r#"(function () {
  if (__ihuiGuard['__ihuiTextMetricsNoisePatched']) return;
  __ihuiGuard['__ihuiTextMetricsNoisePatched'] = true;
  const SEED = __SEED__;
  const hashOf = function (font, text) {
    let h = SEED >>> 0;
    const src = String(font || '') + '|' + String(text || '');
    for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 16777619) >>> 0;
    return h;
  };
  const bump = function (value, hash) {
    if (typeof value !== 'number' || !isFinite(value) || value === 0) return value;
    const delta = (((hash % 2001) - 1000) / 1000) * 0.06;
    return value + (value < 0 ? -delta : delta);
  };
  const metricKeys = ['width', 'actualBoundingBoxLeft', 'actualBoundingBoxRight', 'actualBoundingBoxAscent', 'actualBoundingBoxDescent', 'fontBoundingBoxAscent', 'fontBoundingBoxDescent', 'emHeightAscent', 'emHeightDescent', 'hangingBaseline', 'alphabeticBaseline', 'ideographicBaseline'];
  const wrapMetrics = function (metrics, font, text) {
    if (!metrics) return metrics;
    const hash = hashOf(font, text);
    return new Proxy(metrics, {
      get: function (target, prop) {
        const val = Reflect.get(target, prop, target);
        if (typeof prop === 'string' && metricKeys.indexOf(prop) !== -1) return bump(val, (hash + prop.length * 131) >>> 0);
        return val;
      },
    });
  };
  const patchProto = function (proto) {
    if (!proto || typeof proto.measureText !== 'function' || __ihuiSeen('__ihuiMeasureTextPatched').has(proto)) return;
    __ihuiSeen('__ihuiMeasureTextPatched').add(proto);
    const orig = proto.measureText;
    proto.measureText = __ihuiMarkNative(function (text) {
      const metrics = orig.apply(this, arguments);
      let font = '';
      try { font = this.font; } catch (e) {}
      return wrapMetrics(metrics, font, text);
    }, 'measureText');
  };
  try { patchProto(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype); } catch (e) {}
  try { patchProto(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype); } catch (e) {}
})();
"#
        .replace("__SEED__", &seed.to_string());
        js.push_str(&text_metrics);
    }
    if audio_noise {
        let audio = r#"(function () {
  if (__ihuiGuard['__ihuiAudioNoisePatched']) return;
  __ihuiGuard['__ihuiAudioNoisePatched'] = true;
  const SEED = __SEED__;
  const perturbBuffer = function (buffer) {
    try {
      const getData = AudioBuffer.prototype.getChannelData;
      const channels = buffer.numberOfChannels;
      for (let c = 0; c < channels; c++) {
        const data = getData.call(buffer, c);
        if (!data || !data.length) continue;
        const eps = ((SEED + c) & 1) ? 0.00000025 : -0.00000025;
        const i = (SEED + c * 131) % data.length;
        data[i] = data[i] + eps;
        const j = (SEED * 17 + c * 977) % data.length;
        data[j] = data[j] - eps;
      }
    } catch (e) {}
    return buffer;
  };
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  try {
    if (Offline && Offline.prototype && Offline.prototype.startRendering) {
      const origStart = Offline.prototype.startRendering;
      Object.defineProperty(Offline.prototype, 'startRendering', {
        configurable: true,
        writable: true,
        value: function () {
          return origStart.apply(this, arguments).then(function (buffer) {
            return perturbBuffer(buffer);
          });
        },
      });
    }
  } catch (e) {}
  try {
    const Base = window.BaseAudioContext && BaseAudioContext.prototype;
    if (Base && typeof Base.decodeAudioData === 'function') {
      const origDecode = Base.decodeAudioData;
      Base.decodeAudioData = function () {
        return origDecode.apply(this, arguments).then(function (buffer) {
          return perturbBuffer(buffer);
        });
      };
    }
  } catch (e) {}
  try {
    const analyser = window.AnalyserNode && AnalyserNode.prototype;
    if (analyser) {
      if (typeof analyser.getFloatFrequencyData === 'function') {
        const orig = analyser.getFloatFrequencyData;
        analyser.getFloatFrequencyData = function (arr) {
          orig.apply(this, arguments);
          try {
            if (arr && arr.length) {
              const i = SEED % arr.length;
              if (isFinite(arr[i])) arr[i] = arr[i] + (((SEED & 1) ? 1 : -1) * 0.00001);
            }
          } catch (e) {}
        };
      }
      if (typeof analyser.getByteFrequencyData === 'function') {
        const orig = analyser.getByteFrequencyData;
        analyser.getByteFrequencyData = function (arr) {
          orig.apply(this, arguments);
          try {
            if (arr && arr.length) {
              const i = SEED % arr.length;
              let d = (SEED & 1) ? 1 : -1;
              if (arr[i] <= 0 && d < 0) d = 1;
              if (arr[i] >= 255 && d > 0) d = -1;
              arr[i] = arr[i] + d;
            }
          } catch (e) {}
        };
      }
      if (typeof analyser.getFloatTimeDomainData === 'function') {
        const orig = analyser.getFloatTimeDomainData;
        analyser.getFloatTimeDomainData = function (arr) {
          orig.apply(this, arguments);
          try {
            if (arr && arr.length) {
              const i = SEED % arr.length;
              const d = ((SEED & 1) ? 1 : -1) * 0.00000025;
              let v = arr[i] + d;
              if (v > 1 || v < -1) v = arr[i] - d;
              if (v >= -1 && v <= 1) arr[i] = v;
            }
          } catch (e) {}
        };
      }
      if (typeof analyser.getByteTimeDomainData === 'function') {
        const orig = analyser.getByteTimeDomainData;
        analyser.getByteTimeDomainData = function (arr) {
          orig.apply(this, arguments);
          try {
            if (arr && arr.length) {
              const i = SEED % arr.length;
              let d = (SEED & 1) ? 1 : -1;
              if (arr[i] <= 0 && d < 0) d = 1;
              if (arr[i] >= 255 && d > 0) d = -1;
              arr[i] = arr[i] + d;
            }
          } catch (e) {}
        };
      }
    }
  } catch (e) {}
})();
"#
        .replace("__SEED__", &seed.to_string());
        js.push_str(&audio);
    }
    if let Some(rate) = audio_sample_rate {
        let audio_hardware = r#"(function () {
  if (__ihuiGuard['__ihuiAudioHardwarePatched']) return;
  __ihuiGuard['__ihuiAudioHardwarePatched'] = true;
  const RATE = __RATE__;
  const Base = window.BaseAudioContext && window.BaseAudioContext.prototype;
  try {
    if (Base) {
      Object.defineProperty(Base, 'sampleRate', {
        configurable: true,
        get: function () { return RATE; },
      });
      try {
        Object.defineProperty(Base, 'baseLatency', {
          configurable: true,
          get: function () { return 512 / RATE; },
        });
      } catch (e) {}
      try {
        const AC = window.AudioContext && window.AudioContext.prototype;
        if (AC) {
          Object.defineProperty(AC, 'baseLatency', {
            configurable: true,
            get: function () { return 512 / RATE; },
          });
          Object.defineProperty(AC, 'outputLatency', {
            configurable: true,
            get: function () { return 1024 / RATE; },
          });
        }
      } catch (e) {}
    }
  } catch (e) {}
  try {
    const AB = window.AudioBuffer && window.AudioBuffer.prototype;
    if (AB) {
      Object.defineProperty(AB, 'sampleRate', {
        configurable: true,
        get: function () { return RATE; },
      });
    }
  } catch (e) {}
  const patchCtor = function (name) {
    try {
      const Orig = window[name];
      if (typeof Orig !== 'function') return;
      const Wrapped = new Proxy(Orig, {
        construct: function (target, args, newTarget) {
          try {
            if (name === 'AudioContext' || name === 'webkitAudioContext') {
              const src = args[0] && typeof args[0] === 'object' ? args[0] : {};
              const opts = Object.assign({}, src);
              opts.sampleRate = RATE;
              return Reflect.construct(target, [opts], newTarget);
            }
            if (name === 'OfflineAudioContext' || name === 'webkitOfflineAudioContext') {
              if (args.length >= 3 && typeof args[0] !== 'object') {
                return Reflect.construct(target, [args[0], args[1], RATE], newTarget);
              }
              const src = args[0] && typeof args[0] === 'object' ? args[0] : {};
              const opts = Object.assign({}, src);
              opts.sampleRate = RATE;
              return Reflect.construct(target, [opts], newTarget);
            }
          } catch (e) {}
          return Reflect.construct(target, args, newTarget);
        },
      });
      Object.defineProperty(window, name, { configurable: true, writable: true, value: Wrapped });
      try {
        Object.defineProperty(Wrapped, 'toString', {
          configurable: true,
          value: Function.prototype.toString.bind(Orig),
        });
      } catch (e) {}
      try {
        Object.defineProperty(Orig.prototype, 'constructor', {
          configurable: true,
          writable: true,
          value: Wrapped,
        });
      } catch (e) {}
    } catch (e) {}
  };
  ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'webkitOfflineAudioContext'].forEach(patchCtor);
})();
"#
            .replace("__RATE__", &rate.to_string());
        js.push_str(&audio_hardware);
    }
    if let Some(mb) = storage_quota_mb {
        let quota_bytes = (mb as u64) * 1024 * 1024;
        let storage_quota = r#"(function () {
  if (__ihuiGuard['__ihuiStorageQuotaPatched']) return;
  __ihuiGuard['__ihuiStorageQuotaPatched'] = true;
  const QUOTA = __QUOTA__;
  const SM = window.StorageManager && window.StorageManager.prototype;
  if (!SM || typeof SM.estimate !== 'function') return;
  const orig = SM.estimate;
  const wrapped = function () {
    return Promise.resolve(orig.apply(this, arguments)).then(function (est) {
      const out = Object.assign({}, est || {});
      out.quota = QUOTA;
      if (typeof out.usage !== 'number' || out.usage < 0) out.usage = 0;
      if (out.usage > QUOTA) out.usage = Math.floor(QUOTA * 0.01);
      if (out.usageDetails && typeof out.usageDetails === 'object') {
        out.usageDetails = Object.assign({}, out.usageDetails);
      }
      return out;
    }, function () { return { quota: QUOTA, usage: 0 }; });
  };
  __ihuiMarkNative(wrapped, 'estimate');
  try { Object.defineProperty(SM, 'estimate', { configurable: true, writable: true, value: wrapped }); } catch (e) {}
})();
"#
            .replace("__QUOTA__", &quota_bytes.to_string());
        js.push_str(&storage_quota);
    }
    if let Some(profile) = media_codec_profile {
        let media_profile_json = serde_json::to_string(profile).unwrap_or_else(|_| "\"extended\"".to_string());
        let codec_profile = r#"(function () {
  if (__ihuiGuard['__ihuiMediaCodecPatched']) return;
  __ihuiGuard['__ihuiMediaCodecPatched'] = true;
  __SUPPORT__
  const wrapMethod = function (owner, key, make) {
    if (!owner || typeof owner[key] !== 'function') return;
    const orig = owner[key];
    const wrapped = make(orig);
    try { Object.defineProperty(wrapped, 'toString', { configurable: true, value: Function.prototype.toString.bind(orig) }); } catch (e) {}
    try { Object.defineProperty(owner, key, { configurable: true, writable: true, value: wrapped }); } catch (e) {}
  };
  if (window.HTMLMediaElement && HTMLMediaElement.prototype) {
    wrapMethod(HTMLMediaElement.prototype, 'canPlayType', function (orig) {
      return function (type) {
        const s = support(type);
        if (s === null) return orig.apply(this, arguments);
        return s ? 'probably' : '';
      };
    });
  }
  ['MediaSource', 'ManagedMediaSource'].forEach(function (name) {
    const Ctor = window[name];
    if (!Ctor || typeof Ctor.isTypeSupported !== 'function') return;
    wrapMethod(Ctor, 'isTypeSupported', function (orig) {
      return function (type) {
        const s = support(type);
        if (s === null) return orig.apply(this, arguments);
        return s;
      };
    });
  });
  if (window.MediaRecorder && typeof MediaRecorder.isTypeSupported === 'function') {
    wrapMethod(MediaRecorder, 'isTypeSupported', function (orig) {
      return function (type) {
        const s = support(type);
        if (s === null) return orig.apply(this, arguments);
        return s;
      };
    });
  }
  const MC = navigator.mediaCapabilities;
  if (MC && typeof MC.decodingInfo === 'function') {
    wrapMethod(MC, 'decodingInfo', function (orig) {
      return function (config) {
        const c = config || {};
        const ct = c.video && c.video.contentType ? c.video.contentType : (c.audio && c.audio.contentType ? c.audio.contentType : '');
        const s = support(ct);
        if (s === null) return orig.apply(MC, arguments);
        if (!s) return Promise.resolve({ supported: false, smooth: false, powerEfficient: false });
        return Promise.resolve({ supported: true, smooth: true, powerEfficient: PROFILE !== 'minimal' });
      };
    });
  }
  if (MC && typeof MC.encodingInfo === 'function') {
    wrapMethod(MC, 'encodingInfo', function (orig) {
      return function (config) {
        const c = config || {};
        const ct = c.video && c.video.contentType ? c.video.contentType : (c.audio && c.audio.contentType ? c.audio.contentType : '');
        const s = support(ct);
        if (s === null) return orig.apply(MC, arguments);
        if (!s) return Promise.resolve({ supported: false, smooth: false, powerEfficient: false });
        return Promise.resolve({ supported: true, smooth: true, powerEfficient: PROFILE !== 'minimal' });
      };
    });
  }
  [['VideoDecoder', false], ['AudioDecoder', true], ['VideoEncoder', false], ['AudioEncoder', true]].forEach(function (pair) {
    const Ctor = window[pair[0]];
    if (!Ctor || typeof Ctor.isConfigSupported !== 'function') return;
    wrapMethod(Ctor, 'isConfigSupported', function (orig) {
      return function (config) {
        const c = config || {};
        const isAudio = pair[1];
        const codec = typeof c.codec === 'string' ? c.codec : '';
        if (!codec) return orig.apply(Ctor, arguments);
        const s = supportCodec(codec, isAudio);
        if (s === null) return orig.apply(Ctor, arguments);
        return Promise.resolve({ supported: s, config: Object.assign({}, c) });
      };
    });
  });
  ['RTCRtpSender', 'RTCRtpReceiver'].forEach(function (name) {
    const Ctor = window[name];
    if (!Ctor || typeof Ctor.getCapabilities !== 'function') return;
    wrapMethod(Ctor, 'getCapabilities', function (orig) {
      return function (kind) {
        const caps = orig.apply(Ctor, arguments);
        if (!caps || !Array.isArray(caps.codecs)) return caps;
        const isAudio = String(kind || '').toLowerCase() === 'audio';
        const filtered = caps.codecs.filter(function (c) {
          const mime = c && c.mimeType ? c.mimeType : '';
          return supportRtpCodec(mime, isAudio) !== false;
        });
        if (filtered.length === caps.codecs.length) return caps;
        const out = Object.assign({}, caps);
        out.codecs = filtered;
        return out;
      };
    });
  });
  if (window.ImageDecoder && typeof ImageDecoder.isTypeSupported === 'function') {
    wrapMethod(ImageDecoder, 'isTypeSupported', function (orig) {
      return function (type) {
        const s = supportImage(type);
        if (s === null) return orig.apply(ImageDecoder, arguments);
        return Promise.resolve(s);
      };
    });
  }
})();
"#
            .replace("__SUPPORT__", &MEDIA_CODEC_SUPPORT_JS.replace("__PROFILE__", &media_profile_json));
        js.push_str(&codec_profile);
    }
    if webgl_noise {
        let webgl_noise_js = r#"(function () {
  if (__ihuiGuard['__ihuiWebglNoisePatched']) return;
  __ihuiGuard['__ihuiWebglNoisePatched'] = true;
  const SEED = __SEED__;
  const perturb = function (pixels) {
    if (!pixels || typeof pixels.length !== 'number' || pixels.length < 8) return;
    if (pixels.BYTES_PER_ELEMENT !== 1) return;
    const total = pixels.length;
    const i1 = SEED % total;
    pixels[i1] = (pixels[i1] + ((SEED & 1) ? 1 : 255)) & 255;
    const i2 = (SEED * 53 + 29) % total;
    pixels[i2] = (pixels[i2] + ((SEED & 2) ? 1 : 254)) & 255;
  };
  const patch = function (proto) {
    if (!proto || typeof proto.readPixels !== 'function' || __ihuiSeen('__ihuiReadPixelsPatched').has(proto)) return;
    __ihuiSeen('__ihuiReadPixelsPatched').add(proto);
    const orig = proto.readPixels;
    proto.readPixels = __ihuiMarkNative(function () {
      const res = orig.apply(this, arguments);
      try { perturb(arguments[6]); } catch (e) {}
      return res;
    }, 'readPixels');
  };
  try { patch(window.WebGLRenderingContext && WebGLRenderingContext.prototype); } catch (e) {}
  try { patch(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype); } catch (e) {}
  try {
    const glCanvases = new WeakSet();
    const markGetContext = function (proto) {
      if (!proto || typeof proto.getContext !== 'function' || __ihuiSeen('__ihuiWebglExportMarked').has(proto)) return;
      __ihuiSeen('__ihuiWebglExportMarked').add(proto);
      const orig = proto.getContext;
      proto.getContext = __ihuiMarkNative(function (type) {
        const ctx = orig.apply(this, arguments);
        try { if (typeof type === 'string' && /^webgl/i.test(type) && ctx) glCanvases.add(this); } catch (e) {}
        return ctx;
      }, 'getContext');
    };
    markGetContext(window.HTMLCanvasElement && HTMLCanvasElement.prototype);
    markGetContext(window.OffscreenCanvas && OffscreenCanvas.prototype);
    const ep = window.HTMLCanvasElement && HTMLCanvasElement.prototype;
    if (ep && !__ihuiSeen('__ihuiWebglExportNoisePatched').has(ep)) {
      __ihuiSeen('__ihuiWebglExportNoisePatched').add(ep);
      const nativeToDataURL = ep.toDataURL;
      const nativeToBlob = ep.toBlob;
      const clonePerturbed = function (canvas) {
        try {
          const w = canvas.width, h = canvas.height;
          if (!w || !h) return null;
          const clone = document.createElement('canvas');
          clone.width = w; clone.height = h;
          const ctx = clone.getContext('2d');
          if (!ctx) return null;
          ctx.drawImage(canvas, 0, 0);
          const img = ctx.getImageData(0, 0, w, h);
          perturb(img.data);
          ctx.putImageData(img, 0, 0);
          return clone;
        } catch (e) { return null; }
      };
      if (typeof nativeToDataURL === 'function') {
        ep.toDataURL = __ihuiMarkNative(function () {
          if (!glCanvases.has(this)) return nativeToDataURL.apply(this, arguments);
          const clone = clonePerturbed(this);
          if (!clone) return nativeToDataURL.apply(this, arguments);
          return nativeToDataURL.apply(clone, arguments);
        }, 'toDataURL');
      }
      if (typeof nativeToBlob === 'function') {
        ep.toBlob = __ihuiMarkNative(function () {
          if (!glCanvases.has(this)) return nativeToBlob.apply(this, arguments);
          const clone = clonePerturbed(this);
          if (!clone) return nativeToBlob.apply(this, arguments);
          return nativeToBlob.apply(clone, arguments);
        }, 'toBlob');
      }
    }
    const ocp = window.OffscreenCanvas && OffscreenCanvas.prototype;
    if (ocp && typeof ocp.convertToBlob === 'function' && !__ihuiSeen('__ihuiWebglExportNoisePatched').has(ocp)) {
      __ihuiSeen('__ihuiWebglExportNoisePatched').add(ocp);
      const nativeConvert = ocp.convertToBlob;
      ocp.convertToBlob = __ihuiMarkNative(function () {
        if (!glCanvases.has(this)) return nativeConvert.apply(this, arguments);
        try {
          const w = this.width, h = this.height;
          if (w && h) {
            const tmp = new OffscreenCanvas(w, h);
            const ctx = tmp.getContext('2d');
            if (ctx) {
              ctx.drawImage(this, 0, 0);
              const img = ctx.getImageData(0, 0, w, h);
              perturb(img.data);
              ctx.putImageData(img, 0, 0);
              return nativeConvert.apply(tmp, arguments);
            }
          }
        } catch (e) {}
        return nativeConvert.apply(this, arguments);
      }, 'convertToBlob');
    }
  } catch (e) {}
})();
"#
        .replace("__SEED__", &seed.to_string());
        js.push_str(&webgl_noise_js);
    }
    if client_rects_noise {
        let rects_noise_js = r#"(function () {
  if (__ihuiGuard['__ihuiClientRectsNoisePatched']) return;
  __ihuiGuard['__ihuiClientRectsNoisePatched'] = true;
  const SEED = __SEED__;
  const unit = function (slot) {
    const n = Math.imul((SEED + slot * 7919) >>> 0, 2654435761) >>> 0;
    return ((n % 2001) - 1000) / 10000000;
  };
  const makeRect = function (src, slot) {
    const baseX = Number(src && src.x) || 0;
    const baseY = Number(src && src.y) || 0;
    const baseW = Number(src && src.width) || 0;
    const baseH = Number(src && src.height) || 0;
    const x = baseX + unit(slot);
    const y = baseY + unit(slot + 1);
    const width = Math.max(0, baseW + unit(slot + 2));
    const height = Math.max(0, baseH + unit(slot + 3));
    try {
      if (typeof DOMRect === 'function') return new DOMRect(x, y, width, height);
    } catch (e) {}
    return {
      x: x, y: y, width: width, height: height,
      top: y, left: x, right: x + width, bottom: y + height,
      toJSON: function () { return { x: this.x, y: this.y, width: this.width, height: this.height, top: this.top, right: this.right, bottom: this.bottom, left: this.left }; },
    };
  };
  const patchRect = function (proto, key) {
    if (!proto || typeof proto[key] !== 'function' || proto[key].__ihuiRectNoisePatched) return;
    const orig = proto[key];
    const wrapped = function () {
      const raw = orig.apply(this, arguments);
      if (key === 'getClientRects') {
        const out = [];
        for (let i = 0; i < raw.length; i++) out.push(makeRect(raw[i], i * 19));
        out.item = function (i) { return out[i] || null; };
        return out;
      }
      return makeRect(raw, 0);
    };
    __ihuiSeen('__ihuiRectNoisePatched').add(wrapped);
    try { Object.defineProperty(proto, key, { value: wrapped, configurable: true, writable: true }); } catch (e) { try { proto[key] = wrapped; } catch (e2) {} }
  };
  try { patchRect(window.Element && Element.prototype, 'getBoundingClientRect'); } catch (e) {}
  try { patchRect(window.Element && Element.prototype, 'getClientRects'); } catch (e) {}
  try { patchRect(window.Range && Range.prototype, 'getBoundingClientRect'); } catch (e) {}
  try { patchRect(window.Range && Range.prototype, 'getClientRects'); } catch (e) {}
})();
"#
        .replace("__SEED__", &seed.to_string());
        js.push_str(&rects_noise_js);
    }
    if has_system_fp {
        let platform_json =
            serde_json::to_string(&platform).unwrap_or_else(|_| "null".to_string());
        let system = r#"(function () {
  const PLATFORM_OVERRIDE = __PLATFORM__;
  const ua = String((navigator && navigator.userAgent) || '');
  const detect = function () {
    if (/Windows/i.test(ua)) return { nav: 'Win32', os: 'Windows', ver: '10.0.0', arch: 'x86', model: '' };
    if (/iPhone/i.test(ua)) return { nav: 'iPhone', os: 'iOS', ver: '17.5.0', arch: 'arm', model: '' };
    if (/iPad/i.test(ua)) return { nav: 'MacIntel', os: 'iOS', ver: '17.5.0', arch: 'arm', model: '' };
    if (/Android/i.test(ua)) {
      const av = ua.match(/Android\s+(\d+(?:\.\d+)*)/i);
      let ver = '14.0.0';
      if (av) { const ps = av[1].split('.'); ver = (ps[0] || '14') + '.' + (ps[1] || '0') + '.' + (ps[2] || '0'); }
      const am = ua.match(/Android\s+[\d.]+\s*;\s*([^;)]+)/i);
      let model = am ? am[1].replace(/\s+Build\/.*$/i, '').trim() : '';
      return { nav: 'Linux armv8l', os: 'Android', ver: ver, arch: 'arm', model: model };
    }
    if (/Macintosh|Mac OS X/i.test(ua)) return { nav: 'MacIntel', os: 'macOS', ver: '14.6.0', arch: 'arm', model: '' };
    if (/CrOS/i.test(ua)) return { nav: 'Linux x86_64', os: 'Chrome OS', ver: '15.0.0', arch: 'x86', model: '' };
    if (/Linux/i.test(ua)) return { nav: 'Linux x86_64', os: 'Linux', ver: '6.8.0', arch: 'x86', model: '' };
    return null;
  };
  let info = detect();
  if (PLATFORM_OVERRIDE) {
    const p = String(PLATFORM_OVERRIDE);
    if (/Android|iPhone|iPad/i.test(ua) && info) {
      info = { nav: p, os: info.os, ver: info.ver, arch: info.arch, model: info.model || '' };
    } else {
      let os = p, ver = '10.0.0', arch = 'x86';
      if (/^Win/i.test(p)) { os = 'Windows'; }
      else if (/Mac/i.test(p)) { os = 'macOS'; ver = '14.6.0'; arch = 'arm'; }
      else if (/iPhone|iPad|iOS/i.test(p)) { os = 'iOS'; ver = '17.5.0'; arch = 'arm'; }
      else if (/Android/i.test(p)) { os = 'Android'; ver = '14.0.0'; arch = 'arm'; }
      else if (/Linux/i.test(p)) { os = 'Linux'; ver = '6.8.0'; arch = /arm|aarch/i.test(p) ? 'arm' : 'x86'; }
      info = { nav: p, os: os, ver: ver, arch: arch, model: '' };
    }
  }
  if (info) {
    try { Object.defineProperty(Navigator.prototype, 'platform', { get: function () { return info.nav; }, configurable: true }); }
    catch (e) { try { Object.defineProperty(navigator, 'platform', { get: function () { return info.nav; }, configurable: true }); } catch (e2) {} }
  }
  try {
    const isFirefox = /Firefox\//i.test(ua);
    const isSafari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua);
    const brandVendor = isFirefox ? '' : (isSafari ? 'Apple Computer, Inc.' : 'Google Inc.');
    const productSub = isFirefox ? '20100101' : '20030107';
    const defBrand = function (key, value) {
      try { Object.defineProperty(Navigator.prototype, key, { get: function () { return value; }, configurable: true }); }
      catch (e) { try { Object.defineProperty(navigator, key, { get: function () { return value; }, configurable: true }); } catch (e2) {} }
    };
    if (info) defBrand('appVersion', ua.replace(/^Mozilla\//, ''));
    defBrand('appName', 'Netscape');
    defBrand('appCodeName', 'Mozilla');
    defBrand('product', 'Gecko');
    defBrand('vendor', brandVendor);
    defBrand('vendorSub', '');
    defBrand('productSub', productSub);
    if (isFirefox) {
      const oscpu = /Windows/i.test(ua) ? 'Windows NT 10.0; Win64; x64'
        : /Macintosh|Mac OS X/i.test(ua) ? 'Intel Mac OS X 10.15'
        : /Android/i.test(ua) ? 'Linux armv8l'
        : /Linux/i.test(ua) ? 'Linux x86_64' : '';
      defBrand('oscpu', oscpu);
      defBrand('buildID', '20240701000000');
    }
    const chromiumUa = /Chrome\/|Chromium\/|Edg\//.test(ua);
    if (!chromiumUa) {
      try { delete window.chrome; } catch (e) {}
      try {
        if (typeof window.chrome !== 'undefined') {
          Object.defineProperty(window, 'chrome', { value: undefined, configurable: true, enumerable: false, writable: false });
        }
      } catch (e) {}
    }
    __ihuiGuard['__ihuiUaBrandPatched'] = true;
  } catch (e) {}
  if (!info || !/Chrome\/|Chromium\/|Edg\//.test(ua)) {
    try { delete window.NavigatorUAData; } catch (e) {}
    try { if (typeof window.NavigatorUAData !== 'undefined') Object.defineProperty(window, 'NavigatorUAData', { value: undefined, configurable: true, writable: true }); } catch (e) {}
    try { delete Navigator.prototype.userAgentData; } catch (e) {}
    if (typeof navigator.userAgentData !== 'undefined') {
      try { Object.defineProperty(Navigator.prototype, 'userAgentData', { get: function () { return undefined; }, configurable: true }); }
      catch (e) { try { Object.defineProperty(navigator, 'userAgentData', { get: function () { return undefined; }, configurable: true }); } catch (e2) {} }
    }
    return;
  }
  const majorMatch = ua.match(/(?:Chrome|Chromium)\/(\d+)/);
  const major = majorMatch ? majorMatch[1] : '131';
  const isEdge = /Edg\//.test(ua);
  const full = major + '.0.0.0';
  const brands = isEdge
    ? [{ brand: 'Not_A Brand', version: '24' }, { brand: 'Chromium', version: major }, { brand: 'Microsoft Edge', version: major }]
    : [{ brand: 'Not_A Brand', version: '24' }, { brand: 'Chromium', version: major }, { brand: 'Google Chrome', version: major }];
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const brandsValue = (function () {
    const list = brands.map(function (b) { return { brand: b.brand, version: b.version }; });
    try { return Object.freeze(list); } catch (e) { return list; }
  })();
  const fullVersionValue = function () {
    return brands.map(function (b) { return { brand: b.brand, version: b.brand === 'Not_A Brand' ? '24.0.0.0' : full }; });
  };
  const high = function (hints) {
    if (arguments.length === 0) throw new TypeError("Failed to execute 'getHighEntropyValues' on 'NavigatorUAData': 1 argument required, but only 0 present.");
    let list = [];
    if (hints != null) {
      if (typeof hints !== 'object' || typeof hints.length !== 'number') {
        throw new TypeError("Failed to execute 'getHighEntropyValues' on 'NavigatorUAData': The provided value cannot be converted to a sequence.");
      }
      list = Array.prototype.slice.call(hints);
    }
    const out = { brands: brandsValue, mobile: mobile, platform: info.os };
    const vals = {
      platformVersion: info.ver,
      architecture: info.arch,
      model: info.model || '',
      uaFullVersion: full,
      bitness: '64',
      wow64: false,
      formFactors: mobile ? ['Mobile'] : ['Desktop'],
    };
    for (let i = 0; i < list.length; i++) {
      const k = String(list[i]);
      if (k === 'fullVersionList') out[k] = fullVersionValue();
      else if (Object.prototype.hasOwnProperty.call(vals, k)) out[k] = vals[k];
    }
    return Promise.resolve(out);
  };
  __ihuiMarkNative(high, 'getHighEntropyValues');
  const toJSON = __ihuiMarkNative(function () { return { brands: brandsValue, mobile: mobile, platform: info.os }; }, 'toJSON');
  let nativeUAData = null;
  try {
    const desc = window.Navigator && Navigator.prototype ? Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgentData') : null;
    if (desc && typeof desc.get === 'function') nativeUAData = desc.get.call(navigator);
  } catch (e) {}
  const NativeUAData = window.NavigatorUAData;
  const uaProto = (NativeUAData && NativeUAData.prototype) || (nativeUAData && Object.getPrototypeOf(nativeUAData));
  let patchedProto = false;
  if (uaProto) {
    try {
      Object.defineProperty(uaProto, 'brands', { configurable: true, enumerable: true, get: function () { return brandsValue; } });
      Object.defineProperty(uaProto, 'mobile', { configurable: true, enumerable: true, get: function () { return mobile; } });
      Object.defineProperty(uaProto, 'platform', { configurable: true, enumerable: true, get: function () { return info.os; } });
      Object.defineProperty(uaProto, 'getHighEntropyValues', { configurable: true, enumerable: true, writable: true, value: high });
      Object.defineProperty(uaProto, 'toJSON', { configurable: true, enumerable: true, writable: true, value: toJSON });
      patchedProto = true;
    } catch (e) {}
  }
  let uaData = nativeUAData;
  if (!uaData && uaProto) {
    try { uaData = Object.create(uaProto); } catch (e) { uaData = null; }
  }
  if (!uaData || !patchedProto) {
    uaData = { brands: brandsValue, mobile: mobile, platform: info.os, getHighEntropyValues: high, toJSON: toJSON };
  }
  if (!(nativeUAData && patchedProto)) {
    try { Object.defineProperty(Navigator.prototype, 'userAgentData', { get: function () { return uaData; }, configurable: true }); }
    catch (e) { try { Object.defineProperty(navigator, 'userAgentData', { get: function () { return uaData; }, configurable: true }); } catch (e2) {} }
  }
})();
"#
        .replace("__PLATFORM__", &platform_json);
        js.push_str(&system);
    }
    if max_touch_points.is_some()
        || do_not_track.is_some()
        || plugins_mode.is_some()
        || has_media_counts
        || camera_permission.is_some()
        || microphone_permission.is_some()
    {
        let touch_json = max_touch_points
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let dnt_json =
            serde_json::to_string(&do_not_track).unwrap_or_else(|_| "null".to_string());
        let plugins_json =
            serde_json::to_string(&plugins_mode).unwrap_or_else(|_| "null".to_string());
        let cam_json = camera_count
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let mic_json = microphone_count
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let spk_json = speaker_count
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let cam_perm_json =
            serde_json::to_string(&camera_permission).unwrap_or_else(|_| "null".to_string());
        let mic_perm_json =
            serde_json::to_string(&microphone_permission).unwrap_or_else(|_| "null".to_string());
        let device = r#"(function () {
  if (__ihuiGuard['__ihuiDevicePatched']) return;
  __ihuiGuard['__ihuiDevicePatched'] = true;
  const TOUCH = __TOUCH__, DNT = __DNT__, PLUGINS = __PLUGINS__;
  const CAMERAS = __CAM__, MICS = __MIC__, SPEAKERS = __SPK__, SEED = __SEED__;
  const CAM_PERM = __CAM_PERM__, MIC_PERM = __MIC_PERM__;
  const defNav = function (key, getter) {
    try { Object.defineProperty(Navigator.prototype, key, { get: getter, configurable: true }); }
    catch (e) { try { Object.defineProperty(navigator, key, { get: getter, configurable: true }); } catch (e2) {} }
  };
  if (TOUCH !== null) {
    defNav('maxTouchPoints', function () { return TOUCH; });
    // 触屏指纹不只看 maxTouchPoints：真实触屏设备 window 上存在 ontouch* 事件处理器。
    // Windows 桌面宿主默认没有这些属性，只改数字会形成“有触摸点却收不到触摸事件”的组合。
    try {
      if (TOUCH > 0) {
        ['ontouchstart', 'ontouchmove', 'ontouchend', 'ontouchcancel'].forEach(function (name) {
          if (!(name in window)) {
            try { Object.defineProperty(window, name, { value: null, writable: true, configurable: true }); } catch (e) {}
          }
        });
        if (typeof window.TouchEvent !== 'function') {
          const TouchEventCtor = function TouchEvent() { throw new TypeError('Illegal constructor'); };
          const base = window.UIEvent || window.Event;
          if (base && base.prototype) {
            try { TouchEventCtor.prototype = Object.create(base.prototype, { constructor: { value: TouchEventCtor, configurable: true, writable: true } }); } catch (e) {}
          }
          try { __ihuiMarkNative(TouchEventCtor, 'TouchEvent'); } catch (e) {}
      try { window.TouchEvent = TouchEventCtor; } catch (e) {}
        }
      }
    } catch (e) {}
  }
  if (DNT !== null) {
    defNav('doNotTrack', function () { return DNT; });
    try { Object.defineProperty(window, 'doNotTrack', { get: function () { return DNT; }, configurable: true }); } catch (e) {}
  }
  if (PLUGINS === 'pdf' || PLUGINS === 'none') {
    try {
      const pluginNames = PLUGINS === 'pdf'
        ? ['PDF Viewer', 'Chrome PDF Viewer', 'Chromium PDF Viewer', 'Microsoft Edge PDF Viewer', 'WebKit built-in PDF']
        : [];
      const iteratorOf = function (getItem, count) {
        return function () {
          let i = 0;
          return { next: function () { return i < count ? { value: getItem(i++), done: false } : { value: undefined, done: true }; } };
        };
      };
      const mimeProto = (window.MimeType && window.MimeType.prototype) ? window.MimeType.prototype : null;
      const pluginProto = (window.Plugin && window.Plugin.prototype) ? window.Plugin.prototype : null;
      const pluginArrayProto = (window.PluginArray && window.PluginArray.prototype) ? window.PluginArray.prototype : null;
      const mimeArrayProto = (window.MimeTypeArray && window.MimeTypeArray.prototype) ? window.MimeTypeArray.prototype : null;
      const mimeStore = new WeakMap();
      const pluginStore = new WeakMap();
      const pluginArrayStore = new WeakMap();
      const mimeArrayStore = new WeakMap();
      const patchGetter = function (proto, field, read) {
        if (!proto) return;
        try {
          const desc = Object.getOwnPropertyDescriptor(proto, field);
          const origGet = desc && typeof desc.get === 'function' ? desc.get : null;
          const getter = function () {
            const value = read(this);
            if (value !== undefined) return value;
            return origGet ? origGet.call(this) : undefined;
          };
          Object.defineProperty(proto, field, { get: getter, enumerable: desc ? !!desc.enumerable : true, configurable: true });
        } catch (e) {}
      };
      const patchMethod = function (proto, key, read, fallback) {
        if (!proto) return;
        try {
          const orig = typeof proto[key] === 'function' ? proto[key] : null;
          const method = function () {
            const owner = read(this);
            if (owner) return fallback.apply(null, [owner].concat(Array.prototype.slice.call(arguments)));
            return orig ? orig.apply(this, arguments) : undefined;
          };
          Object.defineProperty(proto, key, { value: method, writable: true, configurable: true, enumerable: false });
        } catch (e) {}
      };
      if (!__ihuiGuard['__ihuiPluginObjectsPatched']) {
        __ihuiGuard['__ihuiPluginObjectsPatched'] = true;
        if (mimeProto) {
          ['type', 'suffixes', 'description', 'enabledPlugin'].forEach(function (field) {
            patchGetter(mimeProto, field, function (self) {
              const values = mimeStore.get(self);
              return values ? values[field] : undefined;
            });
          });
          try {
            const origToJSON = typeof mimeProto.toJSON === 'function' ? mimeProto.toJSON : null;
            const toJSON = function () {
              const values = mimeStore.get(this);
              if (values) return { type: values.type, suffixes: values.suffixes, description: values.description, enabledPlugin: values.enabledPlugin };
              return origToJSON ? origToJSON.call(this) : {};
            };
            Object.defineProperty(mimeProto, 'toJSON', { value: toJSON, writable: true, configurable: true });
          } catch (e) {}
        }
        if (pluginProto) {
          patchGetter(pluginProto, 'name', function (self) { const v = pluginStore.get(self); return v ? v.name : undefined; });
          patchGetter(pluginProto, 'filename', function (self) { const v = pluginStore.get(self); return v ? v.filename : undefined; });
          patchGetter(pluginProto, 'description', function (self) { const v = pluginStore.get(self); return v ? v.description : undefined; });
          patchGetter(pluginProto, 'length', function (self) { const v = pluginStore.get(self); return v ? v.mimes.length : undefined; });
          patchMethod(pluginProto, 'item', function (self) { return pluginStore.get(self); }, function (values, index) { return values.mimes[index] || null; });
          patchMethod(pluginProto, 'namedItem', function (self) { return pluginStore.get(self); }, function (values, name) {
            const key = String(name);
            for (let i = 0; i < values.mimes.length; i++) if (values.mimes[i].type === key) return values.mimes[i];
            return null;
          });
          try {
            const origIter = pluginProto[Symbol.iterator];
            const iter = function () {
              const values = pluginStore.get(this);
              if (values) return iteratorOf(function (i) { return values.mimes[i]; }, values.mimes.length)();
              return typeof origIter === 'function' ? origIter.call(this) : undefined;
            };
            Object.defineProperty(pluginProto, Symbol.iterator, { value: iter, writable: true, configurable: true });
          } catch (e) {}
        }
        if (pluginArrayProto) {
          patchGetter(pluginArrayProto, 'length', function (self) { const v = pluginArrayStore.get(self); return v ? v.plugins.length : undefined; });
          patchMethod(pluginArrayProto, 'item', function (self) { return pluginArrayStore.get(self); }, function (values, index) { return values.plugins[index] || null; });
          patchMethod(pluginArrayProto, 'namedItem', function (self) { return pluginArrayStore.get(self); }, function (values, name) {
            const key = String(name);
            for (let i = 0; i < values.plugins.length; i++) if (values.plugins[i].name === key) return values.plugins[i];
            return null;
          });
          patchMethod(pluginArrayProto, 'refresh', function (self) { return pluginArrayStore.get(self); }, function () {});
          try {
            const origIter = pluginArrayProto[Symbol.iterator];
            const iter = function () {
              const values = pluginArrayStore.get(this);
              if (values) return iteratorOf(function (i) { return values.plugins[i]; }, values.plugins.length)();
              return typeof origIter === 'function' ? origIter.call(this) : undefined;
            };
            Object.defineProperty(pluginArrayProto, Symbol.iterator, { value: iter, writable: true, configurable: true });
          } catch (e) {}
        }
        if (mimeArrayProto) {
          patchGetter(mimeArrayProto, 'length', function (self) { const v = mimeArrayStore.get(self); return v ? v.mimes.length : undefined; });
          patchMethod(mimeArrayProto, 'item', function (self) { return mimeArrayStore.get(self); }, function (values, index) { return values.mimes[index] || null; });
          patchMethod(mimeArrayProto, 'namedItem', function (self) { return mimeArrayStore.get(self); }, function (values, name) {
            const key = String(name);
            for (let i = 0; i < values.mimes.length; i++) if (values.mimes[i].type === key) return values.mimes[i];
            return null;
          });
          try {
            const origIter = mimeArrayProto[Symbol.iterator];
            const iter = function () {
              const values = mimeArrayStore.get(this);
              if (values) return iteratorOf(function (i) { return values.mimes[i]; }, values.mimes.length)();
              return typeof origIter === 'function' ? origIter.call(this) : undefined;
            };
            Object.defineProperty(mimeArrayProto, Symbol.iterator, { value: iter, writable: true, configurable: true });
          } catch (e) {}
        }
      }
      const makeMime = function (type, plugin) {
        if (!mimeProto) return { description: 'Portable Document Format', suffixes: 'pdf', type: type, enabledPlugin: plugin };
        const mime = Object.create(mimeProto);
        mimeStore.set(mime, { description: 'Portable Document Format', suffixes: 'pdf', type: type, enabledPlugin: plugin });
        return mime;
      };
      const makePlugin = function (name) {
        const plugin = pluginProto ? Object.create(pluginProto) : { name: name, filename: 'internal-pdf-viewer', description: 'Portable Document Format' };
        const m1 = makeMime('application/pdf', plugin);
        const m2 = makeMime('text/pdf', plugin);
        const mimes = [m1, m2];
        if (pluginProto) {
          pluginStore.set(plugin, { name: name, filename: 'internal-pdf-viewer', description: 'Portable Document Format', mimes: mimes });
        } else {
          Object.defineProperty(plugin, 'length', { value: 2, configurable: true });
          plugin.item = function (i) { return mimes[i] || null; };
          plugin.namedItem = function (n) { const key = String(n); for (let i = 0; i < mimes.length; i++) if (mimes[i].type === key) return mimes[i]; return null; };
          plugin[Symbol.iterator] = iteratorOf(function (i) { return mimes[i]; }, mimes.length);
        }
        Object.defineProperty(plugin, 0, { value: m1, enumerable: true, configurable: true });
        Object.defineProperty(plugin, 1, { value: m2, enumerable: true, configurable: true });
        return plugin;
      };
      const plugins = pluginNames.map(makePlugin);
      const pluginList = pluginArrayProto ? Object.create(pluginArrayProto) : {};
      for (let i = 0; i < plugins.length; i++) Object.defineProperty(pluginList, i, { value: plugins[i], enumerable: true, configurable: true });
      if (pluginArrayProto) pluginArrayStore.set(pluginList, { plugins: plugins });
      else {
        Object.defineProperty(pluginList, 'length', { value: plugins.length, configurable: true });
        pluginList.item = function (i) { return plugins[i] || null; };
        pluginList.namedItem = function (n) { const key = String(n); for (let i = 0; i < plugins.length; i++) if (plugins[i].name === key) return plugins[i]; return null; };
        pluginList.refresh = function () {};
        pluginList[Symbol.iterator] = iteratorOf(function (i) { return plugins[i]; }, plugins.length);
      }
      const mimeEntries = plugins.length ? [plugins[0].item(0), plugins[0].item(1)] : [];
      const mimeList = mimeArrayProto ? Object.create(mimeArrayProto) : {};
      for (let i = 0; i < mimeEntries.length; i++) Object.defineProperty(mimeList, i, { value: mimeEntries[i], enumerable: true, configurable: true });
      if (mimeArrayProto) mimeArrayStore.set(mimeList, { mimes: mimeEntries });
      else {
        Object.defineProperty(mimeList, 'length', { value: mimeEntries.length, configurable: true });
        mimeList.item = function (i) { return mimeEntries[i] || null; };
        mimeList.namedItem = function (n) { const key = String(n); for (let i = 0; i < mimeEntries.length; i++) if (mimeEntries[i].type === key) return mimeEntries[i]; return null; };
        mimeList[Symbol.iterator] = iteratorOf(function (i) { return mimeEntries[i]; }, mimeEntries.length);
      }
      defNav('plugins', function () { return pluginList; });
      defNav('mimeTypes', function () { return mimeList; });
      defNav('pdfViewerEnabled', function () { return PLUGINS === 'pdf'; });
    } catch (e) {}
  }
  if (CAMERAS !== null || MICS !== null || SPEAKERS !== null || CAM_PERM !== null || MIC_PERM !== null) {
    const hex64 = function (kind, index) {
      let s = SEED >>> 0;
      for (let i = 0; i < kind.length; i++) s = Math.imul(s ^ kind.charCodeAt(i), 16777619) >>> 0;
      s = (s ^ Math.imul(index + 1, 374761393)) >>> 0;
      let out = '';
      for (let i = 0; i < 32; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        out += (s >>> 24).toString(16).padStart(2, '0');
      }
      return out;
    };
    const deviceLabel = function (kind) {
      if (kind === 'videoinput' && CAM_PERM === 'granted') return 'HD Webcam';
      if (kind === 'audioinput' && MIC_PERM === 'granted') return 'Internal Microphone';
      return '';
    };
    const mdiProto = (window.MediaDeviceInfo && window.MediaDeviceInfo.prototype) ? window.MediaDeviceInfo.prototype : null;
    const mdiStore = new WeakMap();
    if (mdiProto && !__ihuiGuard['__ihuiMediaDeviceInfoPatched']) {
      __ihuiGuard['__ihuiMediaDeviceInfoPatched'] = true;
      ['deviceId', 'groupId', 'kind', 'label'].forEach(function (field) {
        try {
          const desc = Object.getOwnPropertyDescriptor(mdiProto, field);
          const origGet = desc && typeof desc.get === 'function' ? desc.get : null;
          const getter = function () {
            const values = mdiStore.get(this);
            if (values) return values[field];
            return origGet ? origGet.call(this) : undefined;
          };
          Object.defineProperty(mdiProto, field, {
            get: getter,
            enumerable: desc ? !!desc.enumerable : true,
            configurable: true,
          });
        } catch (e) {}
      });
      try {
        const origToJSON = typeof mdiProto.toJSON === 'function' ? mdiProto.toJSON : null;
        const toJSON = function () {
          const values = mdiStore.get(this);
          if (values) return { deviceId: values.deviceId, groupId: values.groupId, kind: values.kind, label: values.label };
          return origToJSON ? origToJSON.call(this) : {};
        };
        Object.defineProperty(mdiProto, 'toJSON', { value: toJSON, writable: true, configurable: true });
      } catch (e) {}
    }
    const makeDevices = function (kind, count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        const values = {
          deviceId: hex64(kind, i),
          groupId: hex64(kind + ':group', 0),
          kind: kind,
          label: deviceLabel(kind),
        };
        if (mdiProto) {
          const item = Object.create(mdiProto);
          mdiStore.set(item, values);
          out.push(item);
        } else {
          out.push({
            deviceId: values.deviceId,
            groupId: values.groupId,
            kind: values.kind,
            label: values.label,
            toJSON: function () { return { deviceId: this.deviceId, groupId: this.groupId, kind: this.kind, label: this.label }; }
          });
        }
      }
      return out;
    };
    const patchDevices = function (target) {
      if (!target || __ihuiSeen('__ihuiMediaPatched').has(target)) return false;
      if (typeof target.enumerateDevices !== 'function') return false;
      __ihuiSeen('__ihuiMediaPatched').add(target);
      const orig = target.enumerateDevices;
      const patched = function () {
        const self = this, args = arguments;
        return orig.apply(self, args).then(function (native) {
          let out = Array.prototype.slice.call(native || []);
          const override = { videoinput: CAMERAS, audioinput: MICS, audiooutput: SPEAKERS };
          Object.keys(override).forEach(function (kind) {
            const count = override[kind];
            if (count === null) return;
            out = out.filter(function (d) { return !d || d.kind !== kind; });
            out = out.concat(makeDevices(kind, count));
          });
          return out;
        });
      };
      try {
        Object.defineProperty(target, 'enumerateDevices', { value: patched, writable: true, configurable: true, enumerable: true });
        return true;
      } catch (e) {
        try { target.enumerateDevices = patched; return true; } catch (e2) { return false; }
      }
    };
    const fakeTrackStore = new WeakMap();
    const trackProto = (window.MediaStreamTrack && MediaStreamTrack.prototype) ? MediaStreamTrack.prototype : null;
    if (trackProto && !__ihuiGuard['__ihuiMediaStreamTrackPatched']) {
      __ihuiGuard['__ihuiMediaStreamTrackPatched'] = true;
      try {
        const labelDesc = Object.getOwnPropertyDescriptor(trackProto, 'label');
        const origLabelGet = labelDesc && typeof labelDesc.get === 'function' ? labelDesc.get : null;
        const labelGetter = function () {
          const values = fakeTrackStore.get(this);
          if (values && typeof values.label === 'string') return values.label;
          return origLabelGet ? origLabelGet.call(this) : '';
        };
        Object.defineProperty(trackProto, 'label', { get: labelGetter, enumerable: labelDesc ? !!labelDesc.enumerable : true, configurable: true });
      } catch (e) {}
      try {
        const origGetSettings = typeof trackProto.getSettings === 'function' ? trackProto.getSettings : null;
        const patchedGetSettings = function () {
          const values = fakeTrackStore.get(this);
          if (!values) return origGetSettings ? origGetSettings.apply(this, arguments) : {};
          let settings = {};
          if (origGetSettings) {
            try { settings = origGetSettings.call(this) || {}; } catch (e) { settings = {}; }
          }
          const out = {};
          for (const key in settings) out[key] = settings[key];
          if (values.deviceId) out.deviceId = values.deviceId;
          if (values.groupId) out.groupId = values.groupId;
          return out;
        };
        Object.defineProperty(trackProto, 'getSettings', { value: patchedGetSettings, writable: true, configurable: true, enumerable: false });
      } catch (e) {}
      try {
        const origGetCapabilities = typeof trackProto.getCapabilities === 'function' ? trackProto.getCapabilities : null;
        const patchedGetCapabilities = function () {
          const values = fakeTrackStore.get(this);
          if (!values) return origGetCapabilities ? origGetCapabilities.apply(this, arguments) : {};
          let caps = {};
          if (origGetCapabilities) {
            try { caps = origGetCapabilities.call(this) || {}; } catch (e) { caps = {}; }
          }
          const out = {};
          for (const key in caps) out[key] = caps[key];
          if (values.deviceId) out.deviceId = values.deviceId;
          if (values.groupId) out.groupId = values.groupId;
          return out;
        };
        Object.defineProperty(trackProto, 'getCapabilities', { value: patchedGetCapabilities, writable: true, configurable: true, enumerable: false });
      } catch (e) {}
      try {
        const origStop = typeof trackProto.stop === 'function' ? trackProto.stop : null;
        const patchedStop = function () {
          const values = fakeTrackStore.get(this);
          if (values && typeof values.stop === 'function') {
            const cleanup = values.stop;
            values.stop = null;
            try { cleanup(); } catch (e) {}
          }
          return origStop ? origStop.apply(this, arguments) : undefined;
        };
        Object.defineProperty(trackProto, 'stop', { value: patchedStop, writable: true, configurable: true, enumerable: false });
      } catch (e) {}
    }
    const makeFakeVideoTrack = function () {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const grad = ctx.createLinearGradient(0, 0, 640, 480);
          grad.addColorStop(0, '#20344a');
          grad.addColorStop(1, '#7fa5c9');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 640, 480);
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          for (let i = 0; i < 18; i++) {
            const x = (SEED + i * 97) % 600;
            const y = (SEED + i * 53) % 420;
            ctx.fillRect(x, y, 36 + (i % 4) * 12, 8);
          }
          ctx.fillStyle = '#ffffff';
          ctx.font = '24px sans-serif';
          ctx.fillText('IHUI Camera', 24, 448);
        }
        const cap = typeof canvas.captureStream === 'function' ? canvas.captureStream(5) : null;
        const track = cap && cap.getVideoTracks ? cap.getVideoTracks()[0] || null : null;
        if (track) {
          try {
            if (trackProto && Object.getPrototypeOf(track) !== trackProto) Object.setPrototypeOf(track, trackProto);
          } catch (e) {}
          fakeTrackStore.set(track, {
            label: 'HD Webcam',
            deviceId: hex64('videoinput', 0),
            groupId: hex64('videoinput:group', 0),
            stop: null,
          });
        }
        return track;
      } catch (e) { return null; }
    };
    const makeFakeAudioTrack = function () {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        const ac = new AC();
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const dest = ac.createMediaStreamDestination();
        osc.frequency.value = 440;
        gain.gain.value = 0.0001;
        osc.connect(gain);
        gain.connect(dest);
        osc.start();
        if (ac.state === 'suspended' && typeof ac.resume === 'function') {
          try { const p = ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
        }
        const track = dest.stream.getAudioTracks()[0] || null;
        if (track) {
          fakeTrackStore.set(track, {
            label: 'Internal Microphone',
            deviceId: hex64('audioinput', 0),
            groupId: hex64('audioinput:group', 0),
            stop: function () {
              try { osc.stop(); } catch (e) {}
              try { if (ac.close) { const p = ac.close(); if (p && p.catch) p.catch(function () {}); } } catch (e) {}
            },
          });
        }
        return track;
      } catch (e) { return null; }
    };
    const makeSyntheticStream = function (wantVideo, wantAudio) {
      const stream = new MediaStream();
      if (wantVideo) {
        const vt = makeFakeVideoTrack();
        if (!vt) return null;
        stream.addTrack(vt);
      }
      if (wantAudio) {
        const at = makeFakeAudioTrack();
        if (!at) {
          stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
          return null;
        }
        stream.addTrack(at);
      }
      return stream;
    };
    const patchUserMedia = function (target) {
      if (!target || typeof target.getUserMedia !== 'function') return false;
      if (__ihuiSeen('__ihuiGumPatched').has(target)) return true;
      __ihuiSeen('__ihuiGumPatched').add(target);
      const origGum = target.getUserMedia;
      const patchedGum = function (constraints) {
        const c = constraints || {};
        const wantVideo = c.video !== undefined && c.video !== false;
        const wantAudio = c.audio !== undefined && c.audio !== false;
        if (!wantVideo && !wantAudio) return origGum.apply(this, arguments);
        if ((wantVideo && CAM_PERM === 'denied') || (wantAudio && MIC_PERM === 'denied')) {
          return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
        }
        if ((wantVideo && CAMERAS === 0) || (wantAudio && MICS === 0)) {
          return Promise.reject(new DOMException('Requested device not found', 'NotFoundError'));
        }
        const fakeVideo = wantVideo && CAMERAS !== null && CAMERAS > 0;
        const fakeAudio = wantAudio && MICS !== null && MICS > 0;
        if ((!wantVideo || fakeVideo) && (!wantAudio || fakeAudio)) {
          try {
            const stream = makeSyntheticStream(!!wantVideo, !!wantAudio);
            if (stream) return Promise.resolve(stream);
          } catch (e) {}
          return Promise.reject(new DOMException('Could not start synthetic media source', 'NotReadableError'));
        }
        return origGum.apply(this, arguments);
      };
      try {
        Object.defineProperty(target, 'getUserMedia', { value: patchedGum, writable: true, configurable: true, enumerable: true });
        return true;
      } catch (e) {
        try { target.getUserMedia = patchedGum; return true; } catch (e2) { return false; }
      }
    };
    let devicesProtoPatched = false;
    try { if (window.MediaDevices && MediaDevices.prototype) devicesProtoPatched = patchDevices(MediaDevices.prototype); } catch (e) {}
    if (!devicesProtoPatched) { try { if (navigator.mediaDevices) patchDevices(navigator.mediaDevices); } catch (e) {} }
    let gumProtoPatched = false;
    try { if (window.MediaDevices && MediaDevices.prototype) gumProtoPatched = patchUserMedia(MediaDevices.prototype); } catch (e) {}
    if (!gumProtoPatched) { try { if (navigator.mediaDevices) patchUserMedia(navigator.mediaDevices); } catch (e) {} }
  }
})();
"#
        .replace("__TOUCH__", &touch_json)
        .replace("__DNT__", &dnt_json)
        .replace("__PLUGINS__", &plugins_json)
        .replace("__CAM__", &cam_json)
        .replace("__MIC__", &mic_json)
        .replace("__SPK__", &spk_json)
        .replace("__CAM_PERM__", &cam_perm_json)
        .replace("__MIC_PERM__", &mic_perm_json)
        .replace("__SEED__", &seed.to_string());
        js.push_str(&device);
    }
    if has_geo || battery_level.is_some() || disable_sensors {
        let geo_lat_json = geo_latitude
            .map(|v| format!("{v}"))
            .unwrap_or_else(|| "null".to_string());
        let geo_lon_json = geo_longitude
            .map(|v| format!("{v}"))
            .unwrap_or_else(|| "null".to_string());
        let batt_level_json = battery_level
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let status = r#"(function () {
  const LAT = __LAT__, LON = __LON__, ACC = __ACC__;
  const BATT_LEVEL = __BATT_LEVEL__, BATT_CHARGING = __BATT_CHARGING__;
  const DISABLE_SENSORS = __SENSORS__;
  const tag = function (obj, name) {
    try { Object.defineProperty(obj, Symbol.toStringTag, { value: name, configurable: true }); } catch (e) {}
    return obj;
  };
  const OVERRIDES = {};
  if (LAT !== null && LON !== null) OVERRIDES.geolocation = 'granted';
  if (DISABLE_SENSORS) {
    ['accelerometer', 'gyroscope', 'magnetometer', 'ambient-light-sensor'].forEach(function (name) {
      OVERRIDES[name] = 'denied';
    });
    ['usb', 'bluetooth', 'hid', 'serial', 'getGamepads', 'requestMIDIAccess'].forEach(function (name) {
      var hide = function () { return undefined; };
      var onProto = false;
      try { Object.defineProperty(Navigator.prototype, name, { configurable: true, get: hide }); onProto = true; } catch (e) {}
      if (!onProto || navigator[name] !== undefined) { try { Object.defineProperty(navigator, name, { configurable: true, get: hide }); } catch (e) {} }
    });
    ['USB', 'Bluetooth', 'HID', 'Serial', 'Gamepad', 'MIDI'].forEach(function (name) {
      try { Object.defineProperty(window, name, { configurable: true, get: function () { return undefined; } }); } catch (e) {}
    });
  }
  if (Object.keys(OVERRIDES).length) {
    try {
      const statusProto = (window.PermissionStatus && window.PermissionStatus.prototype) ? window.PermissionStatus.prototype : null;
      const statusStore = new WeakMap();
      const statusState = new WeakMap();
      if (statusProto && !__ihuiGuard['__ihuiPermissionStatusPatched']) {
        __ihuiGuard['__ihuiPermissionStatusPatched'] = true;
        ['name', 'state'].forEach(function (key) {
          try {
            const desc = Object.getOwnPropertyDescriptor(statusProto, key);
            const origGet = desc && typeof desc.get === 'function' ? desc.get : null;
            Object.defineProperty(statusProto, key, {
              get: function () {
                const stored = statusStore.get(this);
                if (stored) return stored[key];
                return origGet ? origGet.call(this) : undefined;
              },
              enumerable: desc ? !!desc.enumerable : true,
              configurable: true
            });
          } catch (e) {}
        });
        try {
          const desc = Object.getOwnPropertyDescriptor(statusProto, 'onchange');
          const origSet = desc && typeof desc.set === 'function' ? desc.set : null;
          const ensureState = function (self) {
            let state = statusState.get(self);
            if (!state) { state = { handler: null, wrapper: null }; statusState.set(self, state); }
            return state;
          };
          Object.defineProperty(statusProto, 'onchange', {
            get: function () {
              const stored = statusStore.get(this);
              if (!stored) return desc && typeof desc.get === 'function' ? desc.get.call(this) : null;
              const state = statusState.get(this);
              return state && typeof state.handler === 'function' ? state.handler : null;
            },
            set: function (value) {
              const stored = statusStore.get(this);
              if (!stored) { if (origSet) origSet.call(this, value); return; }
              const state = ensureState(this);
              if (state.wrapper) { try { this.removeEventListener('change', state.wrapper); } catch (e) {} state.wrapper = null; }
              const next = typeof value === 'function' ? value : null;
              state.handler = next;
              if (next) {
                const wrapper = function (event) {
                  const current = state.handler;
                  if (typeof current === 'function') { try { current.call(this, event); } catch (e) {} }
                };
                state.wrapper = wrapper;
                try { this.addEventListener('change', wrapper); } catch (e) { state.wrapper = null; }
              }
            },
            enumerable: desc ? !!desc.enumerable : true,
            configurable: true
          });
        } catch (e) {}
      }
      const makeStatus = function (name, state) {
        if (!statusProto) {
          return tag({
            name: name,
            state: state,
            onchange: null,
            addEventListener: function () {},
            removeEventListener: function () {},
            dispatchEvent: function () { return true; }
          }, 'PermissionStatus');
        }
        const status = typeof EventTarget !== 'undefined' ? new EventTarget() : {};
        try {
          if (Object.getPrototypeOf(status) !== statusProto) Object.setPrototypeOf(status, statusProto);
        } catch (e) {}
        statusStore.set(status, { name: name, state: state });
        return status;
      };
      const PermissionsCtor = window.Permissions;
      let origQuery = null;
      let permissionsProto = null;
      if (PermissionsCtor && PermissionsCtor.prototype && typeof PermissionsCtor.prototype.query === 'function') {
        permissionsProto = PermissionsCtor.prototype;
        origQuery = permissionsProto.query;
      } else if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        origQuery = navigator.permissions.query.bind(navigator.permissions);
      }
      if (origQuery) {
        const query = function (desc) {
          const name = desc && desc.name;
          if (name && Object.prototype.hasOwnProperty.call(OVERRIDES, name)) {
            return Promise.resolve(makeStatus(name, OVERRIDES[name]));
          }
          return origQuery.apply(this, arguments);
        };
        __ihuiMarkNative(query, 'query');
        if (permissionsProto) {
          try {
            const qdesc = Object.getOwnPropertyDescriptor(permissionsProto, 'query');
            Object.defineProperty(permissionsProto, 'query', {
              value: query,
              writable: qdesc ? !!qdesc.writable : true,
              configurable: true,
              enumerable: qdesc ? !!qdesc.enumerable : true
            });
          } catch (e) {}
        } else {
          try { Object.defineProperty(navigator.permissions, 'query', { value: query, configurable: true, writable: true }); }
          catch (e) { navigator.permissions.query = query; }
        }
      }
    } catch (e) {}
  }
  if (LAT !== null && LON !== null) {
    const coordsProto = (window.GeolocationCoordinates && window.GeolocationCoordinates.prototype) ? window.GeolocationCoordinates.prototype : null;
    const positionProto = (window.GeolocationPosition && window.GeolocationPosition.prototype) ? window.GeolocationPosition.prototype : null;
    const geoProto = (window.Geolocation && window.Geolocation.prototype) ? window.Geolocation.prototype : null;
    const coordsStore = new WeakMap();
    const positionStore = new WeakMap();
    const geoStore = new WeakMap();
    const coordValues = {
      latitude: LAT, longitude: LON, accuracy: ACC,
      altitude: null, altitudeAccuracy: null, heading: null, speed: null
    };
    if (coordsProto && !__ihuiGuard['__ihuiGeoCoordsPatched']) {
      __ihuiGuard['__ihuiGeoCoordsPatched'] = true;
      ['latitude', 'longitude', 'accuracy', 'altitude', 'altitudeAccuracy', 'heading', 'speed'].forEach(function (key) {
        try {
          const desc = Object.getOwnPropertyDescriptor(coordsProto, key);
          const origGet = desc && typeof desc.get === 'function' ? desc.get : null;
          Object.defineProperty(coordsProto, key, {
            get: function () {
              const stored = coordsStore.get(this);
              if (stored) return stored[key];
              return origGet ? origGet.call(this) : undefined;
            },
            enumerable: desc ? !!desc.enumerable : true,
            configurable: true
          });
        } catch (e) {}
      });
      try {
        const desc = Object.getOwnPropertyDescriptor(coordsProto, 'toJSON');
        const origToJSON = desc && typeof desc.value === 'function' ? desc.value : (typeof coordsProto.toJSON === 'function' ? coordsProto.toJSON : null);
        const toJSON = function () {
          const stored = coordsStore.get(this);
          if (!stored) return origToJSON ? origToJSON.apply(this, arguments) : {};
          return {
            latitude: stored.latitude, longitude: stored.longitude, accuracy: stored.accuracy,
            altitude: stored.altitude, altitudeAccuracy: stored.altitudeAccuracy, heading: stored.heading, speed: stored.speed
          };
        };
        Object.defineProperty(coordsProto, 'toJSON', { value: toJSON, writable: desc ? !!desc.writable : true, configurable: true, enumerable: desc ? !!desc.enumerable : true });
      } catch (e) {}
    }
    if (positionProto && !__ihuiGuard['__ihuiGeoPositionPatched']) {
      __ihuiGuard['__ihuiGeoPositionPatched'] = true;
      ['coords', 'timestamp'].forEach(function (key) {
        try {
          const desc = Object.getOwnPropertyDescriptor(positionProto, key);
          const origGet = desc && typeof desc.get === 'function' ? desc.get : null;
          Object.defineProperty(positionProto, key, {
            get: function () {
              const stored = positionStore.get(this);
              if (stored) return stored[key];
              return origGet ? origGet.call(this) : undefined;
            },
            enumerable: desc ? !!desc.enumerable : true,
            configurable: true
          });
        } catch (e) {}
      });
    }
    const makeCoords = function () {
      if (!coordsProto) {
        return tag({
          latitude: LAT, longitude: LON, accuracy: ACC,
          altitude: null, altitudeAccuracy: null, heading: null, speed: null,
          toJSON: function () {
            return {
              latitude: LAT, longitude: LON, accuracy: ACC,
              altitude: null, altitudeAccuracy: null, heading: null, speed: null
            };
          }
        }, 'GeolocationCoordinates');
      }
      const coords = Object.create(coordsProto);
      coordsStore.set(coords, coordValues);
      return coords;
    };
    const makePosition = function () {
      const coords = makeCoords();
      const timestamp = Date.now();
      if (!positionProto) return { coords: coords, timestamp: timestamp };
      const position = Object.create(positionProto);
      positionStore.set(position, { coords: coords, timestamp: timestamp });
      return position;
    };
    let watchSeq = 0;
    const timers = Object.create(null);
    const geoMethods = {
      getCurrentPosition: function (success, error) {
        if (typeof success === 'function') {
          setTimeout(function () { try { success(makePosition()); } catch (e) {} }, 0);
        }
      },
      watchPosition: function (success, error) {
        const id = ++watchSeq;
        timers[id] = setTimeout(function () {
          delete timers[id];
          if (typeof success === 'function') { try { success(makePosition()); } catch (e) {} }
        }, 0);
        return id;
      },
      clearWatch: function (id) {
        if (timers[id]) { clearTimeout(timers[id]); delete timers[id]; }
      }
    };
    let geo;
    if (geoProto) {
      geo = Object.create(geoProto);
      geoStore.set(geo, geoMethods);
      if (!__ihuiGuard['__ihuiGeolocationPatched']) {
        __ihuiGuard['__ihuiGeolocationPatched'] = true;
        ['getCurrentPosition', 'watchPosition', 'clearWatch'].forEach(function (key) {
          try {
            const desc = Object.getOwnPropertyDescriptor(geoProto, key);
            const orig = desc && typeof desc.value === 'function' ? desc.value : (typeof geoProto[key] === 'function' ? geoProto[key] : null);
            const method = function () {
              const stored = geoStore.get(this);
              if (stored && typeof stored[key] === 'function') return stored[key].apply(this, arguments);
              return orig ? orig.apply(this, arguments) : undefined;
            };
            Object.defineProperty(geoProto, key, { value: method, writable: desc ? !!desc.writable : true, configurable: true, enumerable: desc ? !!desc.enumerable : true });
          } catch (e) {}
        });
      }
    } else {
      geo = tag({
        getCurrentPosition: geoMethods.getCurrentPosition,
        watchPosition: geoMethods.watchPosition,
        clearWatch: geoMethods.clearWatch
      }, 'Geolocation');
    }
    try {
      const desc = Object.getOwnPropertyDescriptor(Navigator.prototype, 'geolocation');
      Object.defineProperty(Navigator.prototype, 'geolocation', {
        get: function () { return geo; },
        configurable: true,
        enumerable: desc ? !!desc.enumerable : true
      });
    } catch (e) {
      try {
        const desc = Object.getOwnPropertyDescriptor(navigator, 'geolocation');
        Object.defineProperty(navigator, 'geolocation', {
          get: function () { return geo; },
          configurable: true,
          enumerable: desc ? !!desc.enumerable : true
        });
      } catch (e2) {}
    }
  }
  if (BATT_LEVEL !== null) {
    const ratio = Math.max(0, Math.min(1, BATT_LEVEL / 100));
    const charging = BATT_CHARGING === true;
    const dischargingTime = charging ? Infinity : Math.max(60, Math.round(ratio * 6 * 3600));
    const values = {
      charging: charging,
      chargingTime: charging ? 0 : Infinity,
      dischargingTime: dischargingTime,
      level: ratio
    };
    const batteryProto = (window.BatteryManager && window.BatteryManager.prototype) ? window.BatteryManager.prototype : null;
    const batteryStore = new WeakMap();
    const batteryState = new WeakMap();
    const batteryHandlerKeys = ['onchargingchange', 'onchargingtimechange', 'ondischargingtimechange', 'onlevelchange'];
    if (batteryProto && !__ihuiGuard['__ihuiBatteryPatched']) {
      __ihuiGuard['__ihuiBatteryPatched'] = true;
      ['charging', 'chargingTime', 'dischargingTime', 'level'].forEach(function (key) {
        try {
          const desc = Object.getOwnPropertyDescriptor(batteryProto, key);
          const origGet = desc && typeof desc.get === 'function' ? desc.get : null;
          Object.defineProperty(batteryProto, key, {
            get: function () {
              const stored = batteryStore.get(this);
              if (stored) return stored[key];
              return origGet ? origGet.call(this) : undefined;
            },
            enumerable: desc ? !!desc.enumerable : true,
            configurable: true
          });
        } catch (e) {}
      });
      batteryHandlerKeys.forEach(function (key) {
        const type = key.slice(2);
        try {
          const desc = Object.getOwnPropertyDescriptor(batteryProto, key);
          const origSet = desc && typeof desc.set === 'function' ? desc.set : null;
          const ensureState = function (self) {
            let state = batteryState.get(self);
            if (!state) {
              state = { handlers: Object.create(null), wrappers: Object.create(null) };
              batteryState.set(self, state);
            }
            return state;
          };
          Object.defineProperty(batteryProto, key, {
            get: function () {
              const stored = batteryStore.get(this);
              if (!stored) return desc && typeof desc.get === 'function' ? desc.get.call(this) : null;
              const state = batteryState.get(this);
              return state && state.handlers[key] ? state.handlers[key] : null;
            },
            set: function (value) {
              const stored = batteryStore.get(this);
              if (!stored) {
                if (origSet) origSet.call(this, value);
                return;
              }
              const state = ensureState(this);
              if (state.wrappers[key]) {
                try { this.removeEventListener(type, state.wrappers[key]); } catch (e) {}
                delete state.wrappers[key];
              }
              const next = typeof value === 'function' ? value : null;
              state.handlers[key] = next;
              if (next) {
                const wrapper = function (event) {
                  const current = state.handlers[key];
                  if (typeof current === 'function') {
                    try { current.call(this, event); } catch (e) {}
                  }
                };
                state.wrappers[key] = wrapper;
                try { this.addEventListener(type, wrapper); } catch (e) { delete state.wrappers[key]; }
              }
            },
            enumerable: desc ? !!desc.enumerable : true,
            configurable: true
          });
        } catch (e) {}
      });
    }
    const manager = typeof EventTarget !== 'undefined' ? new EventTarget() : {};
    if (batteryProto) {
      try {
        if (Object.getPrototypeOf(manager) !== batteryProto) Object.setPrototypeOf(manager, batteryProto);
      } catch (e) {}
      batteryStore.set(manager, values);
    } else {
      ['charging', 'chargingTime', 'dischargingTime', 'level'].forEach(function (key) {
        try {
          Object.defineProperty(manager, key, {
            get: function () { return values[key]; },
            enumerable: true,
            configurable: true
          });
        } catch (e) {}
      });
      batteryHandlerKeys.forEach(function (key) {
        try { manager[key] = null; } catch (e) {}
      });
      tag(manager, 'BatteryManager');
    }
    const getBattery = __ihuiMarkNative(function () { return Promise.resolve(manager); }, 'getBattery');
    try { Object.defineProperty(Navigator.prototype, 'getBattery', { value: getBattery, configurable: true, writable: true, enumerable: true }); }
    catch (e) { try { Object.defineProperty(navigator, 'getBattery', { value: getBattery, configurable: true, writable: true }); } catch (e2) {} }
  }
  if (DISABLE_SENSORS) {
    const sensorGlobals = [
      'Accelerometer', 'LinearAccelerationSensor', 'GravitySensor', 'Gyroscope',
      'AbsoluteOrientationSensor', 'RelativeOrientationSensor', 'Magnetometer',
      'AmbientLightSensor', 'DeviceMotionEvent', 'DeviceOrientationEvent'
    ];
    sensorGlobals.forEach(function (name) {
      try { Object.defineProperty(window, name, { get: function () { return undefined; }, configurable: true }); } catch (e) {}
    });
    ['ondevicemotion', 'ondeviceorientation', 'ondeviceorientationabsolute'].forEach(function (name) {
      try {
        Object.defineProperty(window, name, {
          get: function () { return null; },
          set: function () {},
          configurable: true
        });
      } catch (e) {}
    });
    const eventTypes = ['devicemotion', 'deviceorientation', 'deviceorientationabsolute'];
    try {
      const proto = EventTarget.prototype;
      if (proto && !__ihuiSeen('__ihuiSensorBlocked').has(proto)) {
        __ihuiSeen('__ihuiSensorBlocked').add(proto);
        const origAdd = proto.addEventListener;
        const origRemove = proto.removeEventListener;
        proto.addEventListener = __ihuiMarkNative(function (type) {
          if (eventTypes.indexOf(String(type).toLowerCase()) >= 0) return;
          return origAdd.apply(this, arguments);
        }, 'addEventListener');
        proto.removeEventListener = __ihuiMarkNative(function (type) {
          if (eventTypes.indexOf(String(type).toLowerCase()) >= 0) return;
          return origRemove.apply(this, arguments);
        }, 'removeEventListener');
      }
    } catch (e) {}
  }
})();
"#
        .replace("__LAT__", &geo_lat_json)
        .replace("__LON__", &geo_lon_json)
        .replace("__ACC__", &geo_accuracy.to_string())
        .replace("__BATT_LEVEL__", &batt_level_json)
        .replace("__BATT_CHARGING__", &battery_charging.to_string())
        .replace("__SENSORS__", &disable_sensors.to_string());
        js.push_str(&status);
    }
    if let Some(net) = connection_type {
        let (rtt, downlink, save_data) = connection_type_metrics(net);
        let net_js = r#"(function () {
  if (__ihuiGuard['__ihuiConnectionPatched']) return;
  __ihuiGuard['__ihuiConnectionPatched'] = true;
  const conn = {};
  let connProto = null;
  try {
    if (window.NetworkInformation && NetworkInformation.prototype) {
      Object.setPrototypeOf(conn, NetworkInformation.prototype);
      connProto = NetworkInformation.prototype;
    }
  } catch (e) {}
  if (!connProto) { try { const p = Object.getPrototypeOf(conn); if (p && p !== Object.prototype) connProto = p; } catch (e) {} }
  const def = function (name, value) {
    const getter = function () { return value; };
    let onProto = false;
    if (connProto) { try { Object.defineProperty(connProto, name, { configurable: true, enumerable: true, get: getter }); onProto = true; } catch (e) {} }
    let mismatch = false;
    try { mismatch = conn[name] !== value; } catch (e) { mismatch = true; }
    if (!onProto || mismatch) { try { Object.defineProperty(conn, name, { configurable: true, enumerable: true, get: getter }); } catch (e) {} }
  };
  def('effectiveType', __TYPE__);
  def('rtt', __RTT__);
  def('downlink', __DOWNLINK__);
  def('saveData', __SAVE_DATA__);
  let onNavProto = false;
  try {
    Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, enumerable: true, get: function () { return conn; } });
    onNavProto = true;
  } catch (e) {}
  let navMismatch = false;
  try { navMismatch = navigator.connection !== conn; } catch (e) { navMismatch = true; }
  if (!onNavProto || navMismatch) {
    try { Object.defineProperty(navigator, 'connection', { configurable: true, enumerable: true, get: function () { return conn; } }); } catch (e) {}
  }
})();
"#
        .replace(
            "__TYPE__",
            &serde_json::to_string(net).unwrap_or_else(|_| "\"4g\"".to_string()),
        )
        .replace("__RTT__", &rtt.to_string())
        .replace(
            "__DOWNLINK__",
            &serde_json::to_string(&downlink).unwrap_or_else(|_| "10.0".to_string()),
        )
        .replace("__SAVE_DATA__", &save_data.to_string());
        js.push_str(&net_js);
    }
    if let Some(profile) = font_profile {
        let families = container_font_profile_families(profile);
        let (font_isolation_css, font_isolation_families, font_blocked_local) =
            container_font_isolation_plan(
                profile,
                container_installed_font_families(),
                container_font_substitute_names(),
            );
        let isolation_css_json = serde_json::to_string(&font_isolation_css)
            .unwrap_or_else(|_| "\"\"".to_string());
        let isolation_families_json = serde_json::to_string(&font_isolation_families)
            .unwrap_or_else(|_| "[]".to_string());
        let blocked_local_json = serde_json::to_string(&font_blocked_local)
            .unwrap_or_else(|_| "[]".to_string());
        let families_json =
            serde_json::to_string(&families).unwrap_or_else(|_| "[]".to_string());
        let fallback_family = if profile == "macos" { "Helvetica" } else { "Arial" };
        let fallback_json =
            serde_json::to_string(fallback_family).unwrap_or_else(|_| "\"Arial\"".to_string());
        let font_js = r#"(function () {
  if (__ihuiGuard['__ihuiFontProfilePatched']) return;
  __ihuiGuard['__ihuiFontProfilePatched'] = true;
  const FAMILIES = __FAMILIES__;
  const ISOLATION_FAMILIES = __ISOLATION_FAMILIES__;
  const ISOLATION_CSS = __ISOLATION_CSS__;
  const ISOLATED = new Set(ISOLATION_FAMILIES.map(function (f) { return String(f).toLowerCase(); }));
  const BLOCKED_LOCAL = new Set(__BLOCKED_LOCAL__.map(function (f) { return String(f).toLowerCase(); }));
  // 用构造样式表承载 @font-face 别名：不插入 DOM（document.styleSheets / querySelector 不可见），
  // 同步生效（首屏脚本即命中），并把构造样式表从 document.adoptedStyleSheets 读取结果中隐藏。
  try {
    if (window.CSSStyleSheet && document.adoptedStyleSheets) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(ISOLATION_CSS);
      const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'adoptedStyleSheets');
      if (desc && typeof desc.get === 'function' && typeof desc.set === 'function') {
        const origGet = desc.get;
        const origSet = desc.set;
        const visibleSheets = function (doc) {
          const out = [];
          try {
            const list = origGet.call(doc) || [];
            for (let i = 0; i < list.length; i++) {
              if (list[i] !== sheet) out.push(list[i]);
            }
          } catch (e) {}
          return out;
        };
        const getter = __ihuiMarkNative(function () { return visibleSheets(this); }, 'get adoptedStyleSheets');
        const setter = __ihuiMarkNative(function (value) {
          const list = [];
          if (value) {
            for (let i = 0; i < value.length; i++) {
              if (value[i] !== sheet) { sanitizeSheet(value[i]); list.push(value[i]); }
            }
          }
          list.push(sheet);
          return origSet.call(this, list);
        }, 'set adoptedStyleSheets');
        Object.defineProperty(Document.prototype, 'adoptedStyleSheets', {
          configurable: true,
          enumerable: desc.enumerable,
          get: getter,
          set: setter
        });
        origSet.call(document, visibleSheets(document).concat([sheet]));
      }
    }
  } catch (e) {}
  // 页面自定义 @font-face 的 local() 会绕过族名别名直接解析系统字体
  // （如 @font-face{font-family:Leak;src:local("Microsoft YaHei")} 再测自定义族宽度），
  // 这里统一清洗 CSSOM / 构造样式表 / <style>/<link>/Shadow DOM，并在布局测量前兜底扫描。
  function decodeCssFontName(raw) {
    const text = String(raw || '');
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch !== '\\') { out += ch; continue; }
      i++;
      if (i >= text.length) break;
      let hex = '';
      while (i < text.length && hex.length < 6 && /[0-9a-fA-F]/.test(text[i])) {
        hex += text[i]; i++;
      }
      if (hex) {
        let cp = parseInt(hex, 16);
        if (!cp || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) cp = 0xfffd;
        out += String.fromCodePoint(cp);
        if (i < text.length && /\s/.test(text[i])) {
          if (text[i] === '\r' && text[i + 1] === '\n') i++;
          i++;
        }
        i--;
      } else if (text[i] === '\n' || text[i] === '\r' || text[i] === '\f') {
        if (text[i] === '\r' && text[i + 1] === '\n') i++;
      } else {
        out += text[i];
      }
    }
    return out;
  }
  function rewriteCssLocalFonts(text) {
    if (typeof text !== 'string' || !/local/i.test(text)) return text;
    return text.replace(/local(?:\s|\/\*[\s\S]*?\*\/)*\((?:\s|\/\*[\s\S]*?\*\/)*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|((?:\\.|[^)'"\s/]|\/(?!\*))+))(?:\s|\/\*[\s\S]*?\*\/)*\)/gi, function (m, a, b, c) {
      const rawName = a !== undefined ? a : (b !== undefined ? b : c);
      const name = decodeCssFontName(rawName).trim().toLowerCase();
      return BLOCKED_LOCAL.has(name) ? 'local("__ihui_missing_font__")' : m;
    });
  }
  const sanitizedSheets = new WeakSet();
  const trackedShadowRoots = [];
  function sanitizeRuleList(rules) {
    if (!rules) return;
    let count = 0;
    try { count = rules.length; } catch (e) { return; }
    for (let i = 0; i < count; i++) {
      let rule = null;
      try { rule = rules[i]; } catch (e) { continue; }
      if (!rule) continue;
      try { if (rule.styleSheet) sanitizeSheet(rule.styleSheet); } catch (e) {}
      try {
        if (rule.style && typeof rule.style.getPropertyValue === 'function' && typeof rule.style.setProperty === 'function') {
          const src = rule.style.getPropertyValue('src');
          const next = rewriteCssLocalFonts(src);
          if (next !== src) rule.style.setProperty('src', next);
        }
      } catch (e) {}
    }
  }
  function sanitizeSheet(sheet) {
    if (!sheet || sanitizedSheets.has(sheet)) return;
    sanitizedSheets.add(sheet);
    try { sanitizeRuleList(sheet.cssRules); } catch (e) {}
  }
  function sanitizeDocumentFonts() {
    try {
      const sheets = document.styleSheets || [];
      for (let i = 0; i < sheets.length; i++) sanitizeSheet(sheets[i]);
    } catch (e) {}
    for (let i = 0; i < trackedShadowRoots.length; i++) {
      const root = trackedShadowRoots[i];
      try {
        const sheets = root.styleSheets || [];
        for (let j = 0; j < sheets.length; j++) sanitizeSheet(sheets[j]);
        const adopted = root.adoptedStyleSheets || [];
        for (let j = 0; j < adopted.length; j++) sanitizeSheet(adopted[j]);
      } catch (e) {}
    }
  }
  try {
    const CSSP = window.CSSStyleSheet && CSSStyleSheet.prototype;
    if (CSSP && !__ihuiSeen('__ihuiCssFontSanitizePatched').has(CSSP)) {
      __ihuiSeen('__ihuiCssFontSanitizePatched').add(CSSP);
      const origInsert = CSSP.insertRule;
      if (typeof origInsert === 'function') {
        CSSP.insertRule = __ihuiMarkNative(function insertRule(rule, index) {
          const rewritten = rewriteCssLocalFonts(String(rule));
          const out = arguments.length >= 2 ? origInsert.call(this, rewritten, index) : origInsert.call(this, rewritten);
          sanitizeSheet(this);
          return out;
        }, 'insertRule');
      }
      const origReplaceSync = CSSP.replaceSync;
      if (typeof origReplaceSync === 'function') {
        CSSP.replaceSync = __ihuiMarkNative(function replaceSync(text) {
          const out = origReplaceSync.call(this, rewriteCssLocalFonts(String(text)));
          sanitizeSheet(this);
          return out;
        }, 'replaceSync');
      }
      const origReplace = CSSP.replace;
      if (typeof origReplace === 'function') {
        CSSP.replace = __ihuiMarkNative(function replace(text) {
          return origReplace.call(this, rewriteCssLocalFonts(String(text)));
        }, 'replace');
      }
    }
  } catch (e) {}
  try {
    const CSSDP = window.CSSStyleDeclaration && CSSStyleDeclaration.prototype;
    if (CSSDP && !__ihuiSeen('__ihuiCssDeclarationFontSanitizePatched').has(CSSDP)) {
      __ihuiSeen('__ihuiCssDeclarationFontSanitizePatched').add(CSSDP);
      const origSetProperty = CSSDP.setProperty;
      if (typeof origSetProperty === 'function') {
        CSSDP.setProperty = __ihuiMarkNative(function setProperty(prop, value, priority) {
          const name = String(prop);
          const next = name.toLowerCase() === 'src' ? rewriteCssLocalFonts(String(value)) : value;
          return arguments.length >= 3 ? origSetProperty.call(this, name, next, priority) : origSetProperty.call(this, name, next);
        }, 'setProperty');
      }
      const cssTextDesc = Object.getOwnPropertyDescriptor(CSSDP, 'cssText');
      if (cssTextDesc && typeof cssTextDesc.set === 'function' && cssTextDesc.configurable !== false) {
        Object.defineProperty(CSSDP, 'cssText', {
          configurable: true,
          enumerable: cssTextDesc.enumerable,
          get: cssTextDesc.get,
          set: __ihuiMarkNative(function (value) {
            return cssTextDesc.set.call(this, rewriteCssLocalFonts(String(value)));
          }, 'set cssText')
        });
      }
      const srcDesc = Object.getOwnPropertyDescriptor(CSSDP, 'src');
      if (srcDesc && typeof srcDesc.set === 'function' && srcDesc.configurable !== false) {
        Object.defineProperty(CSSDP, 'src', {
          configurable: true,
          enumerable: srcDesc.enumerable,
          get: srcDesc.get,
          set: __ihuiMarkNative(function (value) {
            return srcDesc.set.call(this, rewriteCssLocalFonts(String(value)));
          }, 'set src')
        });
      } else {
        Object.defineProperty(CSSDP, 'src', {
          configurable: true,
          enumerable: true,
          get: __ihuiMarkNative(function () { return this.getPropertyValue('src'); }, 'get src'),
          set: __ihuiMarkNative(function (value) {
            this.setProperty('src', rewriteCssLocalFonts(String(value)));
          }, 'set src')
        });
      }
    }
  } catch (e) {}
  try {
    if (typeof MutationObserver === 'function') {
      const mo = new MutationObserver(function () { sanitizeDocumentFonts(); });
      mo.observe(document, { childList: true, subtree: true, characterData: true });
    }
  } catch (e) {}
  try {
    document.addEventListener('load', function (ev) {
      const t = ev && ev.target;
      if (t && (t.tagName === 'LINK' || t.tagName === 'STYLE')) {
        sanitizeSheet(t.sheet);
      }
    }, true);
  } catch (e) {}
  try {
    const attachProto = window.Element && Element.prototype;
    const origAttachShadow = attachProto && attachProto.attachShadow;
    if (typeof origAttachShadow === 'function' && !__ihuiSeen('__ihuiShadowFontSanitizePatched').has(attachProto)) {
      __ihuiSeen('__ihuiShadowFontSanitizePatched').add(attachProto);
      attachProto.attachShadow = __ihuiMarkNative(function attachShadow() {
        const root = origAttachShadow.apply(this, arguments);
        try {
          if (root) {
            trackedShadowRoots.push(root);
            if (typeof MutationObserver === 'function') {
              const mo = new MutationObserver(function () { sanitizeDocumentFonts(); });
              mo.observe(root, { childList: true, subtree: true, characterData: true });
            }
          }
        } catch (e) {}
        return root;
      }, 'attachShadow');
    }
  } catch (e) {}
  try {
    if (!__ihuiSeen('__ihuiFontMeasureSanitizePatched').has(window)) {
      __ihuiSeen('__ihuiFontMeasureSanitizePatched').add(window);
      const patchBeforeMeasure = function (proto, prop) {
        if (!proto) return;
        try {
          const desc = Object.getOwnPropertyDescriptor(proto, prop);
          if (!desc || desc.configurable === false) return;
          if (typeof desc.value === 'function') {
            const orig = desc.value;
            const wrapper = __ihuiMarkNative(function () {
              sanitizeDocumentFonts();
              return orig.apply(this, arguments);
            }, String(prop));
            Object.defineProperty(proto, prop, {
              configurable: true,
              enumerable: desc.enumerable,
              writable: desc.writable,
              value: wrapper
            });
          } else if (typeof desc.get === 'function') {
            const origGet = desc.get;
            const outDesc = {
              configurable: true,
              enumerable: desc.enumerable,
              get: __ihuiMarkNative(function () {
                sanitizeDocumentFonts();
                return origGet.call(this);
              }, 'get ' + String(prop))
            };
            if (desc.set) outDesc.set = desc.set;
            Object.defineProperty(proto, prop, outDesc);
          }
        } catch (e) {}
      };
      patchBeforeMeasure(window.Element && Element.prototype, 'getBoundingClientRect');
      patchBeforeMeasure(window.Element && Element.prototype, 'getClientRects');
      patchBeforeMeasure(window.Range && Range.prototype, 'getBoundingClientRect');
      patchBeforeMeasure(window.Range && Range.prototype, 'getClientRects');
      patchBeforeMeasure(window.SVGTextContentElement && SVGTextContentElement.prototype, 'getComputedTextLength');
      patchBeforeMeasure(window.SVGTextContentElement && SVGTextContentElement.prototype, 'getSubStringLength');
      patchBeforeMeasure(window.SVGGraphicsElement && SVGGraphicsElement.prototype, 'getBBox');
      const metrics = ['offsetWidth','offsetHeight','offsetTop','offsetLeft','clientWidth','clientHeight','clientTop','clientLeft','scrollWidth','scrollHeight'];
      for (let i = 0; i < metrics.length; i++) {
        patchBeforeMeasure(window.HTMLElement && HTMLElement.prototype, metrics[i]);
      }
      if (typeof window.getComputedStyle === 'function' && !__ihuiSeen('__ihuiGetComputedStyleSanitizePatched').has(window)) {
        __ihuiSeen('__ihuiGetComputedStyleSanitizePatched').add(window);
        const origGCS = window.getComputedStyle;
        const wrappedGCS = __ihuiMarkNative(function getComputedStyle() {
          sanitizeDocumentFonts();
          return origGCS.apply(this, arguments);
        }, 'getComputedStyle');
        try { Object.defineProperty(window, 'getComputedStyle', { configurable: true, enumerable: true, writable: true, value: wrappedGCS }); }
        catch (e) { try { window.getComputedStyle = wrappedGCS; } catch (e2) {} }
      }
    }
  } catch (e) {}
  sanitizeDocumentFonts();
  // 从 FontFaceSet 枚举中隐藏隔离用合成 face（size / forEach / values / keys / entries / 迭代器），
  // 让 document.fonts 保持页面自己声明的字体集合，不暴露宿主字体清单。
  try {
    const FFS = window.FontFaceSet && FontFaceSet.prototype;
    const nativeForEach = FFS && FFS.forEach;
    const nativeSizeDesc = FFS && Object.getOwnPropertyDescriptor(FFS, 'size');
    const nativeIterDesc = FFS && Object.getOwnPropertyDescriptor(FFS, Symbol.iterator);
    const showFace = function (face) {
      const fam = String(face && face.family || '').replace(/["']/g, '').toLowerCase();
      return !ISOLATED.has(fam);
    };
    const collectFaces = function (set) {
      const out = [];
      if (nativeForEach) {
        nativeForEach.call(set, function (face) { if (showFace(face)) out.push(face); });
      }
      return out;
    };
    const makeIter = function (entries) {
      let i = 0;
      const it = {
        next: function () { return i < entries.length ? { value: entries[i++], done: false } : { value: undefined, done: true }; },
        return: function () { i = entries.length; return { value: undefined, done: true }; }
      };
      try { Object.defineProperty(it, Symbol.toStringTag, { configurable: true, value: 'FontFaceSet Iterator' }); } catch (e) {}
      return it;
    };
    if (FFS && nativeForEach && !__ihuiSeen('__ihuiFontSetEnumPatched').has(FFS)) {
      __ihuiSeen('__ihuiFontSetEnumPatched').add(FFS);
      FFS.forEach = __ihuiMarkNative(function forEach(cb, thisArg) {
        const list = collectFaces(this);
        for (let i = 0; i < list.length; i++) { cb.call(thisArg, list[i], list[i], this); }
      }, 'forEach');
      FFS.values = __ihuiMarkNative(function values() { return makeIter(collectFaces(this)); }, 'values');
      FFS.keys = __ihuiMarkNative(function keys() { return makeIter(collectFaces(this)); }, 'keys');
      FFS.entries = __ihuiMarkNative(function entries() {
        const list = collectFaces(this);
        return makeIter(list.map(function (f) { return [f, f]; }));
      }, 'entries');
      if (nativeSizeDesc && typeof nativeSizeDesc.get === 'function') {
        Object.defineProperty(FFS, 'size', {
          configurable: true,
          enumerable: nativeSizeDesc.enumerable,
          get: __ihuiMarkNative(function () { return collectFaces(this).length; }, 'get size')
        });
      }
      if (nativeIterDesc && typeof nativeIterDesc.value === 'function') {
        Object.defineProperty(FFS, Symbol.iterator, {
          configurable: true,
          enumerable: nativeIterDesc.enumerable,
          writable: nativeIterDesc.writable,
          value: __ihuiMarkNative(function values() { return makeIter(collectFaces(this)); }, 'values')
        });
      }
    }
  } catch (e) {}
  const ALLOWED = new Set(FAMILIES.map(function (f) { return f.toLowerCase(); }));
  const list = FAMILIES.map(function (f) {
    return {
      family: f,
      fullName: f,
      postscriptName: f.replace(/\s+/g, '') + '-Regular',
      style: 'Regular'
    };
  });
  const query = function () { return Promise.resolve(list.slice()); };
  if (!__IS_MOBILE__) {
    try {
      Object.defineProperty(window, 'queryLocalFonts', { configurable: true, writable: true, value: query });
    } catch (e) {
      try { window.queryLocalFonts = query; } catch (e2) {}
    }
  }
  const FALLBACK = __FALLBACK__;
  const GENERIC = new Set(['sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system', 'blinkmacsystemfont', 'inherit', 'initial', 'unset']);
  const firstFamily = function (raw) {
    const s = String(raw || '');
    if (!/\d+(?:\.\d+)?(?:px|pt|em|rem|%)/i.test(s)) return '';
    const quoted = s.match(/["']([^"']+)["']/);
    if (quoted) return quoted[1].trim();
    const m = s.match(/\d+(?:\.\d+)?(?:px|pt|em|rem|%)(?:\s*\/\s*[^\s]+)?\s+(.+)$/i);
    if (!m) return '';
    const rest = m[1].split(',')[0].trim();
    if (ALLOWED.has(rest.toLowerCase())) return rest;
    const words = rest.split(/\s+/);
    return words.length ? words[words.length - 1].replace(/^["']|["']$/g, '') : '';
  };
  const loadedFamilies = function (set) {
    const out = new Set();
    try {
      set.forEach(function (face) {
        const fam = String(face.family || '').replace(/["']/g, '').toLowerCase();
        if (!ISOLATED.has(fam)) out.add(fam);
      });
    } catch (e) {}
    return out;
  };
  const fontCheckVerdict = function (set, font) {
    const raw = String(font || '');
    const families = [];
    raw.replace(/["']([^"']+)["']/g, function (_, name) { families.push(name.toLowerCase()); return ''; });
    if (!families.length) {
      const fam = firstFamily(raw);
      if (fam) families.push(fam.toLowerCase());
    }
    if (!families.length) return null;
    const loaded = loadedFamilies(set);
    for (let i = 0; i < families.length; i++) {
      const fam = families[i];
      if (loaded.has(fam)) continue;
      if (GENERIC.has(fam)) return null;
      return ALLOWED.has(fam);
    }
    return null;
  };
  const OrigFontFace = window.FontFace;
  try {
    const proto = window.FontFaceSet && FontFaceSet.prototype;
    if (proto && proto.check && !__ihuiSeen('__ihuiFontCheckPatched').has(proto)) {
      __ihuiSeen('__ihuiFontCheckPatched').add(proto);
      const origCheck = proto.check;
      proto.check = __ihuiMarkNative(function (font, text) {
        const verdict = fontCheckVerdict(this, font);
        if (verdict === null) return origCheck.apply(this, arguments);
        return verdict;
      }, 'check');
    }
    if (proto && proto.load && !__ihuiSeen('__ihuiFontLoadPatched').has(proto)) {
      __ihuiSeen('__ihuiFontLoadPatched').add(proto);
      const origLoad = proto.load;
      proto.load = __ihuiMarkNative(function (font, text) {
        const fam = firstFamily(font);
        if (!fam) return origLoad.apply(this, arguments);
        const key = fam.toLowerCase();
        if (GENERIC.has(key) || loadedFamilies(this).has(key)) return origLoad.apply(this, arguments);
        if (!ALLOWED.has(key)) return Promise.resolve([]);
        const synth = function () {
          if (typeof OrigFontFace !== 'function') return Promise.resolve([]);
          try {
            const face = new OrigFontFace(fam, 'local("Arial")');
            const pending = typeof face.load === 'function' ? face.load() : Promise.resolve(face);
            return Promise.resolve(pending).then(function () { return [face]; }).catch(function () { return []; });
          } catch (e) { return Promise.resolve([]); }
        };
        return origLoad.apply(this, arguments).then(function (faces) {
          return faces && faces.length ? faces : synth();
        }).catch(function () { return synth(); });
      }, 'load');
    }
  } catch (e) {}
  if (typeof OrigFontFace === 'function') {
    const rewriteLocalSources = function (source) {
      if (typeof source !== 'string') return source;
      return source.replace(/local(?:\s|\/\*[\s\S]*?\*\/)*\((?:\s|\/\*[\s\S]*?\*\/)*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|((?:\\.|[^)'"\s/]|\/(?!\*))+))(?:\s|\/\*[\s\S]*?\*\/)*\)/gi, function (m, a, b, c) {
        const rawName = a !== undefined ? a : (b !== undefined ? b : c);
        const name = decodeCssFontName(rawName).trim();
        return ALLOWED.has(name.toLowerCase()) ? 'local("Arial")' : 'local("__ihui_missing_font__")';
      });
    };
    const WrappedFontFace = function FontFace(family, source, descriptors) {
      if (!(this instanceof WrappedFontFace)) {
        throw new TypeError("Failed to construct 'FontFace': Please use the 'new' operator, this DOM object constructor cannot be called as a function.");
      }
      const src = rewriteLocalSources(source);
      return arguments.length >= 3
        ? new OrigFontFace(family, src, descriptors)
        : new OrigFontFace(family, src);
    };
    try { WrappedFontFace.prototype = OrigFontFace.prototype; } catch (e) {}
    try { __ihuiMarkNative(WrappedFontFace, 'FontFace'); } catch (e) {}
    try { Object.defineProperty(window, 'FontFace', { configurable: true, writable: true, value: WrappedFontFace }); }
    catch (e) { try { window.FontFace = WrappedFontFace; } catch (e2) {} }
  }
  const normalizeFont = function (raw) {
    const m = String(raw || '').match(/^([\s\S]*?\d+(?:\.\d+)?px(?:\s*\/\s*[^\s]+)?\s+)(.+)$/i);
    if (!m) return raw;
    const first = m[2].split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (!first) return raw;
    const lower = first.toLowerCase();
    if (GENERIC.has(lower) || ALLOWED.has(lower)) return raw;
    return m[1] + JSON.stringify(FALLBACK);
  };
  const patchCanvasFont = function (proto) {
    if (!proto || __ihuiSeen('__ihuiCanvasFontPatched').has(proto)) return;
    const desc = Object.getOwnPropertyDescriptor(proto, 'font');
    if (!desc || typeof desc.set !== 'function' || desc.configurable === false) return;
    try {
      __ihuiSeen('__ihuiCanvasFontPatched').add(proto);
      Object.defineProperty(proto, 'font', {
        configurable: true,
        enumerable: desc.enumerable,
        get: desc.get,
        set: function (value) { return desc.set.call(this, normalizeFont(value)); }
      });
    } catch (e) {}
  };
  try { patchCanvasFont(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype); } catch (e) {}
  try { patchCanvasFont(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype); } catch (e) {}
})();
"#
            .replace("__FAMILIES__", &families_json)
            .replace("__FALLBACK__", &fallback_json)
            .replace("__ISOLATION_FAMILIES__", &isolation_families_json)
            .replace("__ISOLATION_CSS__", &isolation_css_json)
            .replace("__BLOCKED_LOCAL__", &blocked_local_json)
            .replace("__IS_MOBILE__", if container_spec_is_mobile(spec) { "true" } else { "false" });
        js.push_str(&font_js);
    }
    if let Some(voices) = speech_voices {
        let defs: Vec<(&str, &str, bool)> = match voices {
            "windows" => vec![
                ("Microsoft David - English (United States)", "en-US", true),
                ("Microsoft Zira - English (United States)", "en-US", false),
                ("Microsoft Mark - English (United States)", "en-US", false),
                ("Microsoft Huihui - Chinese (Simplified, PRC)", "zh-CN", false),
                ("Microsoft Kangkang - Chinese (Simplified, PRC)", "zh-CN", false),
                ("Microsoft Yaoyao - Chinese (Simplified, PRC)", "zh-CN", false),
                ("Microsoft Haruka - Japanese (Japan)", "ja-JP", false),
                ("Microsoft Heami - Korean (Korea)", "ko-KR", false),
            ],
            "macos" => vec![
                ("Samantha", "en-US", true),
                ("Alex", "en-US", false),
                ("Victoria", "en-US", false),
                ("Ting-Ting", "zh-CN", false),
                ("Mei-Jia", "zh-TW", false),
                ("Yuna", "ko-KR", false),
                ("Kyoko", "ja-JP", false),
            ],
            _ => Vec::new(),
        };
        let voices_json = serde_json::to_string(
            &defs
                .iter()
                .map(|(name, lang, is_default)| {
                    serde_json::json!({
                        "name": name,
                        "lang": lang,
                        "default": *is_default,
                    })
                })
                .collect::<Vec<_>>(),
        )
        .unwrap_or_else(|_| "[]".to_string());
        let speech_js = r#"(function () {
  if (__ihuiGuard['__ihuiSpeechVoicesPatched']) return;
  __ihuiGuard['__ihuiSpeechVoicesPatched'] = true;
  const DEFS = __VOICES__;
  const proto = window.SpeechSynthesisVoice && SpeechSynthesisVoice.prototype;
  const voiceStore = new WeakMap();
  let protoPatched = false;
  const ensureVoiceProto = function () {
    if (protoPatched || !proto) return;
    ['voiceURI', 'name', 'lang', 'localService', 'default'].forEach(function (key) {
      try {
        Object.defineProperty(proto, key, {
          configurable: true,
          enumerable: true,
          get: function () {
            const rec = voiceStore.get(this);
            return rec ? rec[key] : undefined;
          },
        });
      } catch (e) {}
    });
    protoPatched = true;
  };
  if (proto) ensureVoiceProto();
  const list = DEFS.map(function (v) {
    const voice = proto ? Object.create(proto) : {};
    const values = { voiceURI: v.name, name: v.name, lang: v.lang, localService: true, default: !!v.default };
    if (proto) {
      voiceStore.set(voice, values);
    } else {
      Object.keys(values).forEach(function (key) {
        try { Object.defineProperty(voice, key, { value: values[key], configurable: true, enumerable: true }); } catch (e) { voice[key] = values[key]; }
      });
    }
    return voice;
  });
  const getVoices = __ihuiMarkNative(function () { return list.slice(); }, 'getVoices');
  let synthProtoOk = false;
  try {
    const P = window.SpeechSynthesis && SpeechSynthesis.prototype;
    if (P) {
      Object.defineProperty(P, 'getVoices', { configurable: true, writable: true, value: getVoices });
      synthProtoOk = true;
    }
  } catch (e) {}
  try {
    const synth = window.speechSynthesis;
    if (synth) {
      let mismatch = false;
      try { mismatch = synth.getVoices !== getVoices; } catch (e) { mismatch = true; }
      if (!synthProtoOk || mismatch) Object.defineProperty(synth, 'getVoices', { configurable: true, writable: true, value: getVoices });
    }
  } catch (e) {}
})();
"#
        .replace("__VOICES__", &voices_json);
        js.push_str(&speech_js);
    }
    if let Some(profile) = webgpu_profile {
        let disabled = profile == "disabled";
        let preset_json = if disabled {
            "null".to_string()
        } else {
            let (vendor, architecture, device, description) = webgpu_profile_preset(profile);
            serde_json::to_string(&serde_json::json!({
                "vendor": vendor,
                "architecture": architecture,
                "device": device,
                "description": description,
            }))
            .unwrap_or_else(|_| "null".to_string())
        };
        let gpu_js = WEBGPU_PROFILE_PATCH_JS
            .replace("__TARGET_GLOBAL__", "window")
            .replace("__TARGET_NAV__", "navigator")
            .replace("__TARGET_NAV_PROTO__", "Navigator.prototype")
            .replace("__PRESET__", &preset_json)
            .replace("__DISABLED__", if disabled { "true" } else { "false" });
        js.push_str(&gpu_js);
    }
    if let Some(layout) = keyboard_layout {
        let mut overrides = match layout {
            "uk" => serde_json::json!({
                "IntlBackslash": "\\",
                "Digit2": "\"",
                "Digit3": "£",
                "Quote": "#",
                "Backslash": "~",
            }),
            "de" => serde_json::json!({
                "IntlBackslash": "<",
                "Backquote": "^",
                "Minus": "ß",
                "Equal": "´",
                "KeyY": "z",
                "KeyZ": "y",
                "BracketLeft": "ü",
                "BracketRight": "+",
                "Semicolon": "ö",
                "Quote": "ä",
                "Backslash": "#",
                "Slash": "-",
            }),
            "fr" => serde_json::json!({
                "IntlBackslash": "<",
                "Backquote": "²",
                "Digit1": "&",
                "Digit2": "é",
                "Digit3": "\"",
                "Digit4": "'",
                "Digit5": "(",
                "Digit6": "-",
                "Digit7": "è",
                "Digit8": "_",
                "Digit9": "ç",
                "Digit0": "à",
                "Minus": ")",
                "Equal": "=",
                "KeyQ": "a",
                "KeyW": "z",
                "KeyA": "q",
                "BracketLeft": "^",
                "BracketRight": "$",
                "Backslash": "*",
                "Semicolon": "m",
                "Quote": "ù",
                "Comma": ";",
            }),
            _ => serde_json::json!({}),
        };
        if let Some(obj) = overrides.as_object_mut() {
            obj.insert("__layout".to_string(), serde_json::json!(layout));
        }
        let overrides_json = serde_json::to_string(&overrides).unwrap_or_else(|_| "{}".to_string());
        let keyboard_js = r#"(function () {
  if (__ihuiGuard['__ihuiKeyboardLayoutPatched']) return;
  __ihuiGuard['__ihuiKeyboardLayoutPatched'] = true;
  const OVERRIDES = __OVERRIDES__;
  const base = {
    Backquote: '`', Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5', Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0', Minus: '-', Equal: '=',
    KeyQ: 'q', KeyW: 'w', KeyE: 'e', KeyR: 'r', KeyT: 't', KeyY: 'y', KeyU: 'u', KeyI: 'i', KeyO: 'o', KeyP: 'p', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', KeyG: 'g', KeyH: 'h', KeyJ: 'j', KeyK: 'k', KeyL: 'l', Semicolon: ';', Quote: "'",
    KeyZ: 'z', KeyX: 'x', KeyC: 'c', KeyV: 'v', KeyB: 'b', KeyN: 'n', KeyM: 'm', Comma: ',', Period: '.', Slash: '/',
  };
  for (const k in OVERRIDES) {
    if (k !== '__layout' && Object.prototype.hasOwnProperty.call(OVERRIDES, k)) base[k] = OVERRIDES[k];
  }
  const map = new Map(Object.keys(base).map(function (k) { return [k, base[k]]; }));
  const getLayoutMap = function () { return Promise.resolve(new Map(map)); };
  try {
    const P = window.Keyboard && Keyboard.prototype;
    if (P) Object.defineProperty(P, 'getLayoutMap', { value: getLayoutMap, configurable: true, writable: true });
  } catch (e) {}
  try {
    const kb = navigator.keyboard;
    if (kb) {
      Object.defineProperty(kb, 'getLayoutMap', { value: getLayoutMap, configurable: true, writable: true });
    } else {
      const proto = window.Keyboard ? Keyboard.prototype : Object.prototype;
      const fake = Object.create(proto);
      Object.defineProperty(fake, 'getLayoutMap', { value: getLayoutMap, configurable: true, writable: true });
      Object.defineProperty(Navigator.prototype, 'keyboard', { configurable: true, get: function () { return fake; } });
    }
  } catch (e) {}
})();
"#
        .replace("__OVERRIDES__", &overrides_json);
        js.push_str(&keyboard_js);
    }
    let mut permission_overrides = serde_json::Map::new();
    if let Some(state) = notification_permission {
        permission_overrides.insert("notifications".to_string(), serde_json::json!(state));
    }
    if let Some(state) = camera_permission {
        permission_overrides.insert("camera".to_string(), serde_json::json!(state));
    }
    if let Some(state) = microphone_permission {
        permission_overrides.insert("microphone".to_string(), serde_json::json!(state));
    }
    if let Some(state) = clipboard_permission {
        permission_overrides.insert("clipboard-read".to_string(), serde_json::json!(state));
        permission_overrides.insert("clipboard-write".to_string(), serde_json::json!(state));
    }
    if !permission_overrides.is_empty() {
        let overrides_json = serde_json::Value::Object(permission_overrides)
            .to_string();
        let perm_js = r#"(function () {
  if (__ihuiGuard['__ihuiPermissionsPatched']) return;
  __ihuiGuard['__ihuiPermissionsPatched'] = true;
  const OVER = __OVERRIDES__;
  const NOTIF = Object.prototype.hasOwnProperty.call(OVER, 'notifications') ? OVER['notifications'] : null;
  if (NOTIF !== null) {
    __ihuiGuard['__ihuiNotificationPermissionPatched'] = true;
    try {
      const NativeN = window.Notification;
      if (NativeN) {
        const ProxyN = new Proxy(NativeN, {
          get: function (target, prop) {
            if (prop === 'permission') return NOTIF;
            if (prop === 'requestPermission') return function () { return Promise.resolve(NOTIF); };
            const v = Reflect.get(target, prop, target);
            return typeof v === 'function' ? v.bind(target) : v;
          },
          construct: function (target, args) { return Reflect.construct(target, args, target); },
        });
        try {
          Object.defineProperty(window, 'Notification', { value: ProxyN, configurable: true, writable: true });
        } catch (e) {
          try { window.Notification = ProxyN; } catch (e2) {}
        }
      }
    } catch (e) {}
  }
  try {
    const P = window.Permissions && Permissions.prototype;
    const origQuery = P && P.query;
    if (origQuery) {
      const wrap = function (ps, state) {
        return new Proxy(ps, {
          get: function (t, p) {
            if (p === 'state') return state;
            const v = Reflect.get(t, p, t);
            return typeof v === 'function' ? v.bind(t) : v;
          },
          getOwnPropertyDescriptor: function (t, p) {
            if (p === 'state') return { configurable: true, enumerable: true, value: state, writable: false };
            return Reflect.getOwnPropertyDescriptor(t, p);
          },
        });
      };
      P.query = __ihuiMarkNative(function (desc) {
        return origQuery.apply(this, arguments).then(function (ps) {
          try {
            if (desc && typeof desc.name === 'string' && Object.prototype.hasOwnProperty.call(OVER, desc.name)) {
              return wrap(ps, OVER[desc.name]);
            }
          } catch (e) {}
          return ps;
        });
      }, 'query');
    }
  } catch (e) {}
})();
"#
        .replace("__OVERRIDES__", &overrides_json);
        js.push_str(&perm_js);
    }
    if disable_web_rtc {
        let webrtc = r#"(function () {
  try { delete window.RTCPeerConnection; } catch (e) {}
  try { delete window.webkitRTCPeerConnection; } catch (e) {}
  try {
    if (typeof window.RTCPeerConnection !== 'undefined') {
      Object.defineProperty(window, 'RTCPeerConnection', { get: function () { return undefined; }, configurable: true });
    }
  } catch (e) {}
  try {
    if (typeof window.webkitRTCPeerConnection !== 'undefined') {
      Object.defineProperty(window, 'webkitRTCPeerConnection', { get: function () { return undefined; }, configurable: true });
    }
  } catch (e) {}
})();
"#;
        js.push_str(webrtc);
    }
    if lan_ip.is_some() || webrtc_public_ip.is_some() {
        let ip_json = serde_json::to_string(&lan_ip).unwrap_or_else(|_| "null".to_string());
        let public_ip_json = serde_json::to_string(&webrtc_public_ip)
            .unwrap_or_else(|_| "null".to_string());
        let lan_js = r#"(function () {
  if (!window.RTCPeerConnection || __ihuiGuard['__ihuiLanIpPatched']) return;
  const LAN_IP = __LAN_IP__;
  const PUBLIC_IP = __PUBLIC_IP__;
  __ihuiGuard['__ihuiLanIpPatched'] = true;
  __ihuiGuard['__ihuiWebrtcPublicIpPatched'] = true;
  const rewriteSdp = function (sdp) {
    if (typeof sdp !== 'string') return sdp;
    const isLanV4 = function (ip) {
      const p = ip.split('.').map(Number);
      if (p.length !== 4 || p.some(function (n) { return !Number.isInteger(n) || n < 0 || n > 255; })) return false;
      return p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 169 && p[1] === 254);
    };
    let out = sdp.replace(/(candidate:\S+ \d+ \S+ \d+ )(\S+)( \d+ typ )(host|srflx|relay|prflx)/g, function (m, a, host, c, typ) {
      if (typ === 'host') return LAN_IP ? a + LAN_IP + c + typ : m;
      if (typ === 'srflx' || typ === 'prflx' || typ === 'relay') return PUBLIC_IP ? a + PUBLIC_IP + c + typ : m;
      return m;
    });
    if (PUBLIC_IP || LAN_IP) {
      out = out.replace(/(c=IN IP4 )(\d{1,3}(?:\.\d{1,3}){3})/g, function (m, a, ip) {
        if (ip === '0.0.0.0') return m;
        const lan = isLanV4(ip);
        if (lan && LAN_IP) return a + LAN_IP;
        if (!lan && ip.indexOf('127.') !== 0 && PUBLIC_IP) return a + PUBLIC_IP;
        return m;
      });
    }
    if (LAN_IP) {
      out = out.replace(/(\braddr )(\S+)( rport )/g, function (m, a, host, c) {
        return a + LAN_IP + c;
      });
    }
    return out;
  };
  const rewriteCandidate = function (cand) {
    if (!cand || typeof cand.candidate !== 'string' || !cand.candidate) return cand;
    const text = rewriteSdp(cand.candidate);
    if (text === cand.candidate) return cand;
    try {
      return new RTCIceCandidate({
        candidate: text,
        sdpMid: cand.sdpMid,
        sdpMLineIndex: cand.sdpMLineIndex,
        usernameFragment: cand.usernameFragment
      });
    } catch (e) {
      return { candidate: text, sdpMid: cand.sdpMid, sdpMLineIndex: cand.sdpMLineIndex, usernameFragment: cand.usernameFragment };
    }
  };
  const wrapDesc = function (desc) {
    if (!desc || typeof desc.sdp !== 'string') return desc;
    const sdp = rewriteSdp(desc.sdp);
    if (sdp === desc.sdp) return desc;
    try { return new RTCSessionDescription({ type: desc.type, sdp: sdp }); } catch (e) { return { type: desc.type, sdp: sdp }; }
  };
  const wrapEvent = function (ev, pc) {
    if (!ev || ev.type !== 'icecandidate' || !ev.candidate) return ev;
    const next = rewriteCandidate(ev.candidate);
    if (next === ev.candidate) return ev;
    try {
      return new RTCPeerConnectionIceEvent('icecandidate', { candidate: next, url: ev.url });
    } catch (e) {
      return { type: 'icecandidate', candidate: next, url: ev.url || null, target: pc, currentTarget: pc };
    }
  };
  const wrapReport = function (report) {
    if (!report || typeof report.forEach !== 'function') return report;
    const fix = function (stat) {
      if (!stat || stat.type !== 'local-candidate') return stat;
      const ctype = stat.candidateType;
      const target = ctype === 'host' ? LAN_IP : (ctype === 'srflx' || ctype === 'prflx' || ctype === 'relay') ? PUBLIC_IP : null;
      if (!target && !LAN_IP) return stat;
      let copy = null;
      const ensure = function () { if (!copy) copy = {}; for (const k in stat) copy[k] = stat[k]; return copy; };
      try {
        if (target) {
          const out = ensure();
          out.ip = target;
          out.address = target;
        }
        if ('relatedAddress' in stat && stat.relatedAddress && LAN_IP) ensure().relatedAddress = LAN_IP;
      } catch (e) {}
      return copy || stat;
    };
    const api = {
      get: function (id) { return fix(report.get(id)); },
      forEach: function (cb, thisArg) { report.forEach(function (v, k) { cb.call(thisArg, fix(v), k, api); }); },
      entries: function () {
        const out = [];
        report.forEach(function (v, k) { out.push([k, fix(v)]); });
        return out[Symbol.iterator]();
      },
      values: function () {
        const out = [];
        report.forEach(function (v) { out.push(fix(v)); });
        return out[Symbol.iterator]();
      },
      keys: function () { return report.keys(); },
      get size() { return report.size; }
    };
    api[Symbol.iterator] = function () { return api.entries(); };
    return api;
  };
  const patchInstance = function (pc) {
    try {
      const nativeProto = window.RTCPeerConnection.prototype;
      const origAdd = pc.addEventListener.bind(pc);
      const origRemove = pc.removeEventListener.bind(pc);
      const listenerMap = new WeakMap();
      const wrapListener = function (listener) {
        if (typeof listener !== 'function') return listener;
        let wrapped = listenerMap.get(listener);
        if (!wrapped) {
          wrapped = function (ev) { return listener.call(this, wrapEvent(ev, pc)); };
          listenerMap.set(listener, wrapped);
        }
        return wrapped;
      };
      pc.addEventListener = function (type, listener, options) {
        if (String(type) === 'icecandidate') return origAdd(type, wrapListener(listener), options);
        return origAdd(type, listener, options);
      };
      pc.removeEventListener = function (type, listener, options) {
        if (String(type) === 'icecandidate' && listenerMap.has(listener)) return origRemove(type, listenerMap.get(listener), options);
        return origRemove(type, listener, options);
      };
      let oncandidate = null;
      Object.defineProperty(pc, 'onicecandidate', {
        configurable: true,
        get: function () { return oncandidate; },
        set: function (fn) {
          oncandidate = typeof fn === 'function' ? fn : null;
          const wrapped = oncandidate ? function (ev) { return oncandidate.call(pc, wrapEvent(ev, pc)); } : null;
          try {
            const desc = Object.getOwnPropertyDescriptor(nativeProto, 'onicecandidate');
            if (desc && desc.set) desc.set.call(pc, wrapped);
          } catch (e) {}
        }
      });
      ['localDescription', 'currentLocalDescription', 'pendingLocalDescription'].forEach(function (key) {
        try {
          const desc = Object.getOwnPropertyDescriptor(nativeProto, key);
          if (desc && desc.get) Object.defineProperty(pc, key, { configurable: true, get: function () { return wrapDesc(desc.get.call(pc)); } });
        } catch (e) {}
      });
      const origSetLocal = pc.setLocalDescription.bind(pc);
      pc.setLocalDescription = function () {
        const out = origSetLocal.apply(pc, arguments);
        if (out && typeof out.then === 'function') return out.then(function (v) { return wrapDesc(v); });
        return out;
      };
      const origCreateOffer = pc.createOffer && pc.createOffer.bind(pc);
      if (origCreateOffer) pc.createOffer = function () {
        const out = origCreateOffer.apply(pc, arguments);
        if (out && typeof out.then === 'function') return out.then(function (v) { return wrapDesc(v); });
        return out;
      };
      const origGetStats = pc.getStats && pc.getStats.bind(pc);
      if (origGetStats) pc.getStats = function () {
        return origGetStats.apply(pc, arguments).then(function (r) { return wrapReport(r); });
      };
    } catch (e) {}
  };
  try {
    const Orig = window.RTCPeerConnection;
    const Proxied = new Proxy(Orig, {
      construct: function (target, args, newTarget) {
        const pc = Reflect.construct(target, args, newTarget === Proxied ? target : newTarget);
        patchInstance(pc);
        return pc;
      }
    });
    Object.defineProperty(window, 'RTCPeerConnection', { configurable: true, writable: true, value: Proxied });
    if (window.webkitRTCPeerConnection === Orig) {
      Object.defineProperty(window, 'webkitRTCPeerConnection', { configurable: true, writable: true, value: Proxied });
    }
  } catch (e) {}
})();
"#
            .replace("__LAN_IP__", &ip_json)
            .replace("__PUBLIC_IP__", &public_ip_json);
        js.push_str(&lan_js);
    }
    let worker_has_nav_fp = has_system_fp
        || locale.is_some()
        || spec.cpu_cores.is_some()
        || spec.device_memory.is_some()
        || connection_type.is_some();
    let worker_has_storage_quota = storage_quota_mb.is_some();
    let worker_has_media_codec = media_codec_profile.is_some();
    let worker_has_webgpu = webgpu_profile.is_some();
    if canvas_noise
        || text_metrics_noise
        || webgl_noise
        || worker_has_nav_fp
        || worker_has_storage_quota
        || worker_has_media_codec
        || worker_has_webgpu
        || vendor.is_some()
        || renderer.is_some()
    {
        let worker_cpu_json = spec
            .cpu_cores
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let worker_mem_json = spec
            .device_memory
            .map(|v| v.to_string())
            .unwrap_or_else(|| "null".to_string());
        let worker_platform_json =
            serde_json::to_string(&platform).unwrap_or_else(|_| "null".to_string());
        let worker_ua_json = serde_json::to_string(
            &spec
                .user_agent
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty()),
        )
        .unwrap_or_else(|_| "null".to_string());
        let (worker_lang_json, worker_langs_json) = match locale {
            Some(raw) => {
                let normalized = raw.replace('_', "-");
                let langs = locale_language_list(&normalized);
                (
                    serde_json::to_string(&normalized).unwrap_or_else(|_| "null".to_string()),
                    serde_json::to_string(&langs).unwrap_or_else(|_| "null".to_string()),
                )
            }
            None => ("null".to_string(), "null".to_string()),
        };
        let worker_tz_patch_js = match timezone {
            Some(tz) => {
                let tz_json = serde_json::to_string(tz).unwrap_or_else(|_| "\"UTC\"".to_string());
                TIMEZONE_PATCH_JS
                    .replace("__TZ_GLOBAL__", "self")
                    .replace("__TZ__", &tz_json)
                    .replace("__TZ_LOCALE__", &worker_lang_json)
            }
            None => String::new(),
        };
        let worker_locale_patch_js = match locale {
            Some(raw) => locale_patch_script("self", &raw.replace('_', "-")),
            None => String::new(),
        };
        let worker_vendor_json = serde_json::to_string(&vendor).unwrap_or_else(|_| "null".to_string());
        let worker_renderer_json =
            serde_json::to_string(&renderer).unwrap_or_else(|_| "null".to_string());
        let worker_conn_json = match connection_type {
            Some(net) => {
                let (rtt, downlink, save_data) = connection_type_metrics(net);
                serde_json::json!({
                    "effectiveType": net,
                    "rtt": rtt,
                    "downlink": downlink,
                    "saveData": save_data
                })
                .to_string()
            }
            None => "null".to_string(),
        };
        let worker_quota_json = storage_quota_mb
            .map(|mb| ((mb as u64) * 1024 * 1024).to_string())
            .unwrap_or_else(|| "null".to_string());
        let worker_media_json = media_codec_profile
            .map(|profile| serde_json::to_string(profile).unwrap_or_else(|_| "null".to_string()))
            .unwrap_or_else(|| "null".to_string());
        let worker_media_support_js = match media_codec_profile {
            Some(profile) => {
                let profile_json = serde_json::to_string(profile).unwrap_or_else(|_| "\"extended\"".to_string());
                MEDIA_CODEC_SUPPORT_JS.replace("__PROFILE__", &profile_json)
            }
            None => "const PROFILE = 'extended'; const support = function () { return null; };".to_string(),
        };
        let worker_webgpu_patch_js = match webgpu_profile {
            Some(profile) => {
                let disabled = profile == "disabled";
                let preset_json = if disabled {
                    "null".to_string()
                } else {
                    let (vendor, architecture, device, description) = webgpu_profile_preset(profile);
                    serde_json::to_string(&serde_json::json!({
                        "vendor": vendor,
                        "architecture": architecture,
                        "device": device,
                        "description": description,
                    }))
                    .unwrap_or_else(|_| "null".to_string())
                };
                WEBGPU_PROFILE_PATCH_JS
                    .replace("__TARGET_GLOBAL__", "self")
                    .replace("__TARGET_NAV__", "self.navigator")
                    .replace("__TARGET_NAV_PROTO__", "(typeof WorkerNavigator !== 'undefined' && WorkerNavigator.prototype) || Object.getPrototypeOf(self.navigator) || self.navigator")
                    .replace("__PRESET__", &preset_json)
                    .replace("__DISABLED__", if disabled { "true" } else { "false" })
            }
            None => String::new(),
        };
        let worker_prelude = r#"(function __ihuiWorkerPrelude() {
  __NATIVE_MASK_SETUP__
  const __ihuiGuard = Object.create(null);
  const __ihuiSeen = function (key) { let s = __ihuiGuard['s:' + key]; if (!s) s = __ihuiGuard['s:' + key] = new WeakSet(); return s; };
  try {
  const SEED = __SEED__;
  const CANVAS = __CANVAS__, TEXT = __TEXT__, WEBGL = __WEBGL__;
  const __IHUI_BASE__ = (typeof __IHUI_ORIG_BASE_URL__ === 'string' && __IHUI_ORIG_BASE_URL__) ? __IHUI_ORIG_BASE_URL__ : '';
  let __ihuiRawWrapperHref = '';
  try { __ihuiRawWrapperHref = (self.location && typeof self.location.href === 'string') ? self.location.href : ''; } catch (e) {}
  const WORKER_CPU = __WCPU__, WORKER_MEM = __WMEM__;
  const WORKER_PLATFORM = __WPLATFORM__, WORKER_UA = __WUA__;
  const WORKER_LANG = __WLANG__, WORKER_LANGS = __WLANGS__;
  __WORKER_LOCALE_PATCH__
  __WORKER_TZ_PATCH__
  const WORKER_CONN = __WCONN__;
  const WORKER_QUOTA = __WQUOTA__;
  const WORKER_MEDIA = __WMEDIA__;
  const WGL_VENDOR = __WVENDOR__, WGL_RENDERER = __WRENDERER__;
  // 第 100 批：模块 SharedWorker 包装脚本用顶层 await import 加载原脚本，连接事件可能在原脚本
  // 注册 onconnect / addEventListener('connect') 之前派发导致连接丢失。这里提前挂接 connect
  // 监听并暂存早到的连接事件，待原脚本注册处理器后补发；专用 Worker 无 SharedWorkerGlobalScope 不受影响。
  try {
    if (typeof SharedWorkerGlobalScope !== 'undefined' && typeof self !== 'undefined'
        && self instanceof SharedWorkerGlobalScope && !__ihuiGuard['__ihuiSharedConnectBridge']) {
      // 实测 WebView2 把 onconnect 装成 Worker 全局对象自有的可配置访问器（不在
      // SharedWorkerGlobalScope.prototype 上），因此先查 self 自有描述符，没有才沿原型链找。
      let __ihuiSwOnTarget = self;
      let __ihuiSwDescOn = Object.getOwnPropertyDescriptor(self, 'onconnect');
      if (!__ihuiSwDescOn) {
        let __ihuiSwP = Object.getPrototypeOf(self);
        while (__ihuiSwP && !__ihuiSwDescOn) {
          __ihuiSwDescOn = Object.getOwnPropertyDescriptor(__ihuiSwP, 'onconnect');
          if (__ihuiSwDescOn) __ihuiSwOnTarget = __ihuiSwP;
          __ihuiSwP = Object.getPrototypeOf(__ihuiSwP);
        }
      }
      const __ihuiSwAdd = EventTarget.prototype.addEventListener;
      const __ihuiSwRemove = EventTarget.prototype.removeEventListener;
      const __ihuiSwDescAdd = Object.getOwnPropertyDescriptor(EventTarget.prototype, 'addEventListener');
      const __ihuiSwDescRemove = Object.getOwnPropertyDescriptor(EventTarget.prototype, 'removeEventListener');
      if (__ihuiSwDescOn && __ihuiSwDescOn.configurable !== false && __ihuiSwDescAdd && __ihuiSwDescAdd.configurable !== false) {
        let __ihuiSwHandler = null;
        let __ihuiSwClearTimer = 0;
        const __ihuiSwListeners = [];
        const __ihuiSwPending = [];
        const __ihuiSwCall = function (target, ev) {
          try {
            if (typeof target === 'function') target.call(self, ev);
            else if (target && typeof target.handleEvent === 'function') target.handleEvent(ev);
          } catch (e) {
            setTimeout(function () { throw e; }, 0);
          }
        };
        const __ihuiSwFlushPending = function () {
          if (__ihuiSwClearTimer) return;
          __ihuiSwClearTimer = setTimeout(function () {
            __ihuiSwClearTimer = 0;
            __ihuiSwPending.length = 0;
          }, 0);
        };
        const __ihuiSwEarlyConnect = function (ev) {
          if (!__ihuiSwHandler && !__ihuiSwListeners.length) {
            __ihuiSwPending.push({ ev: ev, handlerDone: false, delivered: [] });
            return;
          }
          if (__ihuiSwHandler) __ihuiSwCall(__ihuiSwHandler, ev);
          __ihuiSwListeners.slice().forEach(function (l) { __ihuiSwCall(l, ev); });
        };
        __ihuiSwAdd.call(self, 'connect', __ihuiSwEarlyConnect);
        Object.defineProperty(__ihuiSwOnTarget, 'onconnect', {
          configurable: __ihuiSwDescOn.configurable,
          enumerable: __ihuiSwDescOn.enumerable,
          get: __ihuiMarkNative(function () { return __ihuiSwHandler; }, 'get onconnect'),
          set: __ihuiMarkNative(function (fn) {
            __ihuiSwHandler = (typeof fn === 'function' || (fn && typeof fn === 'object')) ? fn : null;
            if (__ihuiSwHandler && __ihuiSwPending.length) {
              __ihuiSwPending.forEach(function (entry) {
                if (!entry.handlerDone) { entry.handlerDone = true; __ihuiSwCall(__ihuiSwHandler, entry.ev); }
              });
              __ihuiSwFlushPending();
            }
          }, 'set onconnect'),
        });
        Object.defineProperty(EventTarget.prototype, 'addEventListener', {
          configurable: __ihuiSwDescAdd.configurable,
          enumerable: __ihuiSwDescAdd.enumerable,
          writable: __ihuiSwDescAdd.writable === true,
          value: __ihuiMarkNative(function (type, listener) {
            if (this === self && String(type) === 'connect' && listener != null) {
              if (__ihuiSwListeners.indexOf(listener) < 0) __ihuiSwListeners.push(listener);
              if (__ihuiSwPending.length) {
                __ihuiSwPending.forEach(function (entry) {
                  if (entry.delivered.indexOf(listener) < 0) {
                    entry.delivered.push(listener);
                    __ihuiSwCall(listener, entry.ev);
                  }
                });
                __ihuiSwFlushPending();
              }
              return;
            }
            return __ihuiSwAdd.apply(this, arguments);
          }, 'addEventListener'),
        });
        if (__ihuiSwDescRemove && __ihuiSwDescRemove.configurable !== false) {
          Object.defineProperty(EventTarget.prototype, 'removeEventListener', {
            configurable: __ihuiSwDescRemove.configurable,
            enumerable: __ihuiSwDescRemove.enumerable,
            writable: __ihuiSwDescRemove.writable === true,
            value: __ihuiMarkNative(function (type, listener) {
              if (this === self && String(type) === 'connect') {
                const idx = __ihuiSwListeners.indexOf(listener);
                if (idx >= 0) __ihuiSwListeners.splice(idx, 1);
                return;
              }
              return __ihuiSwRemove.apply(this, arguments);
            }, 'removeEventListener'),
          });
        }
        __ihuiGuard['__ihuiSharedConnectBridge'] = true;
      }
    }
  } catch (e) {}
  // 第 99 批：专用 Worker/SharedWorker 的同源包装脚本 URL 带有 __ihui_worker_wrap 查询标记，
  // Worker 内主动读 location.href/search/toString 会看到宿主辅助参数；这里在包装脚本执行前
  // 把 WorkerLocation 原型上的地址分量改为原始脚本 URL，与原生 Worker 一致。
  // 第 103 批：blob/data/filesystem 兜底 Worker 实际加载的是包装 blob URL（不含查询标记），
  // 通过 __IHUI_ORIG_BASE_URL__ 注入的原始脚本地址还原 location 全字段，避免包装 blob URL 暴露。
  try {
    if (!__ihuiGuard['__ihuiWorkerLocPatched']) {
      const __ihuiLocRef = self.location;
      const __ihuiLocHref = (__ihuiLocRef && typeof __ihuiLocRef.href === 'string') ? __ihuiLocRef.href : '';
      const __ihuiLocSearch = (__ihuiLocRef && typeof __ihuiLocRef.search === 'string') ? __ihuiLocRef.search : '';
      const __ihuiLocWrapMarker = __ihuiLocSearch.indexOf('__ihui_worker_wrap=1') >= 0;
      const __ihuiLocBlobFallback = /^blob:/i.test(__ihuiLocHref) && !!__IHUI_BASE__ && __IHUI_BASE__ !== __ihuiLocHref;
      if (__ihuiLocHref && (__ihuiLocWrapMarker || __ihuiLocBlobFallback)) {
        const __ihuiRealLoc = new URL(__IHUI_BASE__ || __ihuiLocHref);
        if (__ihuiRealLoc && __ihuiRealLoc.href) {
          const __ihuiLocProto = Object.getPrototypeOf(__ihuiLocRef);
          const __ihuiLocValues = {
            href: __ihuiRealLoc.href,
            origin: __ihuiRealLoc.origin,
            protocol: __ihuiRealLoc.protocol,
            host: __ihuiRealLoc.host,
            hostname: __ihuiRealLoc.hostname,
            port: __ihuiRealLoc.port,
            pathname: __ihuiRealLoc.pathname,
            search: __ihuiRealLoc.search,
            hash: __ihuiRealLoc.hash,
          };
          Object.keys(__ihuiLocValues).forEach(function (key) {
            try {
              const d = Object.getOwnPropertyDescriptor(__ihuiLocProto, key);
              if (!d || d.configurable === false || typeof d.get !== 'function') return;
              Object.defineProperty(__ihuiLocProto, key, {
                configurable: d.configurable,
                enumerable: d.enumerable,
                get: __ihuiMarkNative(function () {
                  if (this !== __ihuiLocRef) throw new TypeError('Illegal invocation');
                  return __ihuiLocValues[key];
                }, 'get ' + key),
              });
            } catch (e) {}
          });
          try {
            const td = Object.getOwnPropertyDescriptor(__ihuiLocProto, 'toString');
            if (td && td.configurable !== false) {
              Object.defineProperty(__ihuiLocProto, 'toString', {
                configurable: td.configurable,
                enumerable: td.enumerable,
                writable: td.writable === true,
                value: __ihuiMarkNative(function () {
                  if (this !== __ihuiLocRef) throw new TypeError('Illegal invocation');
                  return __ihuiRealLoc.href;
                }, 'toString'),
              });
            }
          } catch (e) {}
          __ihuiGuard['__ihuiWorkerLocPatched'] = true;
        }
      }
    }
  } catch (e) {}
  try {
    const wn = self.navigator;
    if (wn) {
      const wp = (typeof WorkerNavigator !== 'undefined' && WorkerNavigator.prototype) || Object.getPrototypeOf(wn) || wn;
      const def = function (key, value) {
        const getter = function () { return value; };
        let onProto = false;
        try { Object.defineProperty(wp, key, { get: getter, configurable: true }); onProto = true; } catch (e) {}
        let mismatch = false;
        try { mismatch = wn[key] !== value; } catch (e) { mismatch = true; }
        if (!onProto || mismatch) { try { Object.defineProperty(wn, key, { get: getter, configurable: true }); } catch (e) {} }
      };
      if (typeof WORKER_CPU === 'number') def('hardwareConcurrency', WORKER_CPU);
      if (typeof WORKER_MEM === 'number') def('deviceMemory', WORKER_MEM);
      def('webdriver', false);
      const ua = (typeof WORKER_UA === 'string' && WORKER_UA) ? WORKER_UA : String(wn.userAgent || '');
      if (typeof WORKER_UA === 'string' && WORKER_UA) def('userAgent', WORKER_UA);
      let plat = (typeof WORKER_PLATFORM === 'string' && WORKER_PLATFORM) ? WORKER_PLATFORM : '';
      if (!plat) {
        if (/Windows/i.test(ua)) plat = 'Win32';
        else if (/iPhone/i.test(ua)) plat = 'iPhone';
        else if (/iPad/i.test(ua)) plat = 'MacIntel';
        else if (/Android/i.test(ua)) plat = 'Linux armv8l';
        else if (/Macintosh|Mac OS X/i.test(ua)) plat = 'MacIntel';
        else if (/CrOS/i.test(ua)) plat = 'Linux x86_64';
        else if (/Linux/i.test(ua)) plat = 'Linux x86_64';
      }
      if (plat) def('platform', plat);
      if (typeof WORKER_UA === 'string' && WORKER_UA) {
        def('appVersion', WORKER_UA.replace(/^Mozilla\//, ''));
        def('appName', 'Netscape');
        def('appCodeName', 'Mozilla');
        def('product', 'Gecko');
      }
      if (ua) {
        const isFirefox = /Firefox\//i.test(ua);
        const isSafari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua);
        def('vendor', isFirefox ? '' : (isSafari ? 'Apple Computer, Inc.' : 'Google Inc.'));
        def('vendorSub', '');
        def('productSub', isFirefox ? '20100101' : '20030107');
      }
      if (typeof WORKER_LANG === 'string' && WORKER_LANG) {
        def('language', WORKER_LANG);
        if (Array.isArray(WORKER_LANGS)) def('languages', Object.freeze(WORKER_LANGS.slice()));
      }
      if (typeof WORKER_UA === 'string' && WORKER_UA) {
        const chromiumUa = /Chrome\/|Chromium\/|Edg\//.test(ua);
        if (!chromiumUa) {
          def('userAgentData', undefined);
          try { delete self.NavigatorUAData; } catch (e) {}
          try { if (typeof self.NavigatorUAData !== 'undefined') Object.defineProperty(self, 'NavigatorUAData', { value: undefined, configurable: true, writable: true }); } catch (e) {}
        } else {
          const majorMatch = ua.match(/(?:Chrome|Chromium)\/(\d+)/);
          const major = majorMatch ? majorMatch[1] : '131';
          const isEdge = /Edg\//.test(ua);
          const full = major + '.0.0.0';
          const brands = isEdge
            ? [{ brand: 'Not_A Brand', version: '24' }, { brand: 'Chromium', version: major }, { brand: 'Microsoft Edge', version: major }]
            : [{ brand: 'Not_A Brand', version: '24' }, { brand: 'Chromium', version: major }, { brand: 'Google Chrome', version: major }];
          const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
          let workerModel = '';
          let osInfo;
          if (/Android/i.test(ua)) {
            const av = ua.match(/Android\s+(\d+(?:\.\d+)*)/i);
            let ver = '14.0.0';
            if (av) { const ps = av[1].split('.'); ver = (ps[0] || '14') + '.' + (ps[1] || '0') + '.' + (ps[2] || '0'); }
            const am = ua.match(/Android\s+[\d.]+\s*;\s*([^;)]+)/i);
            workerModel = am ? am[1].replace(/\s+Build\/.*$/i, '').trim() : '';
            osInfo = { os: 'Android', ver: ver, arch: 'arm' };
          } else if (/iPhone|iPad/i.test(ua)) {
            osInfo = { os: 'iOS', ver: '17.5.0', arch: 'arm' };
          } else {
            osInfo = plat === 'MacIntel' ? { os: 'macOS', ver: '14.6.0', arch: 'arm' }
              : /Win/i.test(plat) ? { os: 'Windows', ver: '10.0.0', arch: 'x86' }
              : /iPhone|iPad|iOS/i.test(plat) ? { os: 'iOS', ver: '17.5.0', arch: 'arm' }
              : /Android/i.test(plat) ? { os: 'Android', ver: '14.0.0', arch: 'arm' }
              : /Linux/i.test(plat) ? { os: 'Linux', ver: '6.8.0', arch: 'x86' }
              : { os: '', ver: '', arch: '' };
          }
          const brandsValue = (function () {
            const list = brands.map(function (b) { return { brand: b.brand, version: b.version }; });
            try { return Object.freeze(list); } catch (e) { return list; }
          })();
          const fullVersionValue = function () {
            return brands.map(function (b) { return { brand: b.brand, version: b.brand === 'Not_A Brand' ? '24.0.0.0' : full }; });
          };
          const high = function (hints) {
            if (arguments.length === 0) throw new TypeError("Failed to execute 'getHighEntropyValues' on 'NavigatorUAData': 1 argument required, but only 0 present.");
            let list = [];
            if (hints != null) {
              if (typeof hints !== 'object' || typeof hints.length !== 'number') {
                throw new TypeError("Failed to execute 'getHighEntropyValues' on 'NavigatorUAData': The provided value cannot be converted to a sequence.");
              }
              list = Array.prototype.slice.call(hints);
            }
            const out = { brands: brandsValue, mobile: mobile, platform: osInfo.os };
            const vals = {
              platformVersion: osInfo.ver, architecture: osInfo.arch, model: workerModel,
              uaFullVersion: full, bitness: '64', wow64: false, formFactors: mobile ? ['Mobile'] : ['Desktop'],
            };
            for (let i = 0; i < list.length; i++) {
              const k = String(list[i]);
              if (k === 'fullVersionList') out[k] = fullVersionValue();
              else if (Object.prototype.hasOwnProperty.call(vals, k)) out[k] = vals[k];
            }
            return Promise.resolve(out);
          };
          __ihuiMarkNative(high, 'getHighEntropyValues');
          const toJSON = __ihuiMarkNative(function () { return { brands: brandsValue, mobile: mobile, platform: osInfo.os }; }, 'toJSON');
          let nativeWorkerUAData = null;
          try {
            const wdesc = Object.getOwnPropertyDescriptor(wp, 'userAgentData') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(wn) || {}, 'userAgentData');
            if (wdesc && typeof wdesc.get === 'function') nativeWorkerUAData = wdesc.get.call(wn);
          } catch (e) {}
          const NativeWorkerUAData = self.NavigatorUAData || (typeof NavigatorUAData !== 'undefined' ? NavigatorUAData : null);
          const uaProto = (NativeWorkerUAData && NativeWorkerUAData.prototype) || (nativeWorkerUAData && Object.getPrototypeOf(nativeWorkerUAData));
          let patchedProto = false;
          if (uaProto) {
            try {
              Object.defineProperty(uaProto, 'brands', { configurable: true, enumerable: true, get: function () { return brandsValue; } });
              Object.defineProperty(uaProto, 'mobile', { configurable: true, enumerable: true, get: function () { return mobile; } });
              Object.defineProperty(uaProto, 'platform', { configurable: true, enumerable: true, get: function () { return osInfo.os; } });
              Object.defineProperty(uaProto, 'getHighEntropyValues', { configurable: true, enumerable: true, writable: true, value: high });
              Object.defineProperty(uaProto, 'toJSON', { configurable: true, enumerable: true, writable: true, value: toJSON });
              patchedProto = true;
            } catch (e) {}
          }
          if (!(nativeWorkerUAData && patchedProto)) {
            let uaData = null;
            if (uaProto) { try { uaData = Object.create(uaProto); } catch (e) { uaData = null; } }
            if (!uaData || !patchedProto) {
              uaData = { brands: brandsValue, mobile: mobile, platform: osInfo.os, getHighEntropyValues: high, toJSON: toJSON };
            }
            def('userAgentData', uaData);
          }
        }
      }
      if (WORKER_CONN) {
        const conn = {};
        let connProto = null;
        try {
          const ctor = (typeof NetworkInformation !== 'undefined') ? NetworkInformation : null;
          const candidate = (ctor && ctor.prototype) || null;
          if (candidate && candidate !== Object.prototype) { Object.setPrototypeOf(conn, candidate); connProto = candidate; }
        } catch (e) {}
        const defConn = function (key, value) {
          const getter = function () { return value; };
          let onProto = false;
          if (connProto) { try { Object.defineProperty(connProto, key, { configurable: true, enumerable: true, get: getter }); onProto = true; } catch (e) {} }
          let mismatch = false;
          try { mismatch = conn[key] !== value; } catch (e) { mismatch = true; }
          if (!onProto || mismatch) { try { Object.defineProperty(conn, key, { configurable: true, enumerable: true, get: getter }); } catch (e) {} }
        };
        defConn('effectiveType', WORKER_CONN.effectiveType);
        defConn('rtt', WORKER_CONN.rtt);
        defConn('downlink', WORKER_CONN.downlink);
        defConn('saveData', WORKER_CONN.saveData);
        def('connection', conn);
      }
    }
  } catch (e) {}
  if (typeof WORKER_QUOTA === 'number') {
    try {
      const ws = self.navigator && self.navigator.storage;
      const sp = ws && Object.getPrototypeOf(ws);
      const origEst = sp && sp.estimate;
      if (sp && typeof origEst === 'function' && !__ihuiSeen('__ihuiWorkerStoragePatched').has(sp)) {
        __ihuiSeen('__ihuiWorkerStoragePatched').add(sp);
        const wrappedEst = function () {
          return Promise.resolve(origEst.apply(this, arguments)).then(function (est) {
            const out = Object.assign({}, est || {});
            out.quota = WORKER_QUOTA;
            if (typeof out.usage !== 'number' || out.usage < 0) out.usage = 0;
            if (out.usage > WORKER_QUOTA) out.usage = Math.floor(WORKER_QUOTA * 0.01);
            if (out.usageDetails && typeof out.usageDetails === 'object') out.usageDetails = Object.assign({}, out.usageDetails);
            return out;
          }, function () { return { quota: WORKER_QUOTA, usage: 0 }; });
        };
        __ihuiMarkNative(wrappedEst, 'estimate');
        try { Object.defineProperty(sp, 'estimate', { configurable: true, writable: true, value: wrappedEst }); } catch (e) {}
      }
    } catch (e) {}
  }
  if (WORKER_MEDIA) {
    try {
      const mc = self.navigator && self.navigator.mediaCapabilities;
      __MEDIA_SUPPORT__
      if (mc) {
        const wrapInfo = function (key) {
          const orig = mc[key];
          if (typeof orig !== 'function') return;
          const wrapped = function (config) {
            const c = config || {};
            const ct = c.video && c.video.contentType ? c.video.contentType : (c.audio && c.audio.contentType ? c.audio.contentType : '');
            const s = support(ct);
            if (s === null) return orig.apply(mc, arguments);
            if (!s) return Promise.resolve({ supported: false, smooth: false, powerEfficient: false });
            return Promise.resolve({ supported: true, smooth: true, powerEfficient: PROFILE !== 'minimal' });
          };
          try { Object.defineProperty(wrapped, 'toString', { configurable: true, value: Function.prototype.toString.bind(orig) }); } catch (e) {}
          try { Object.defineProperty(mc, key, { configurable: true, writable: true, value: wrapped }); } catch (e) {}
        };
        wrapInfo('decodingInfo');
        wrapInfo('encodingInfo');
      }
      [['VideoDecoder', false], ['AudioDecoder', true], ['VideoEncoder', false], ['AudioEncoder', true]].forEach(function (pair) {
        const Ctor = self[pair[0]];
        if (!Ctor || typeof Ctor.isConfigSupported !== 'function') return;
        const orig = Ctor.isConfigSupported;
        const wrapped = function (config) {
          const c = config || {};
          const isAudio = pair[1];
          const codec = typeof c.codec === 'string' ? c.codec : '';
          if (!codec) return orig.apply(Ctor, arguments);
          const s = supportCodec(codec, isAudio);
          if (s === null) return orig.apply(Ctor, arguments);
          return Promise.resolve({ supported: s, config: Object.assign({}, c) });
        };
        try { Object.defineProperty(wrapped, 'toString', { configurable: true, value: Function.prototype.toString.bind(orig) }); } catch (e) {}
        try { Object.defineProperty(Ctor, 'isConfigSupported', { configurable: true, writable: true, value: wrapped }); } catch (e) {}
      });
      if (self.ImageDecoder && typeof self.ImageDecoder.isTypeSupported === 'function') {
        const Ctor = self.ImageDecoder;
        const orig = Ctor.isTypeSupported;
        const wrapped = function (type) {
          const s = supportImage(type);
          if (s === null) return orig.apply(Ctor, arguments);
          return Promise.resolve(s);
        };
        try { Object.defineProperty(wrapped, 'toString', { configurable: true, value: Function.prototype.toString.bind(orig) }); } catch (e) {}
        try { Object.defineProperty(Ctor, 'isTypeSupported', { configurable: true, writable: true, value: wrapped }); } catch (e) {}
      }
    } catch (e) {}
  }
  __WWEBGPU_PATCH__
  const __ihuiResolve = function (u) {
    try {
      if (!__IHUI_BASE__ || typeof u !== 'string') return u;
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u) || u.indexOf('//') === 0) return u;
      return new URL(u, __IHUI_BASE__).href;
    } catch (e) { return u; }
  };
  try {
    const nativeFetch = self.fetch;
    if (typeof nativeFetch === 'function') {
      self.fetch = __ihuiMarkNative(function (input, init) {
        try { input = __ihuiResolve(input); } catch (e) {}
        return nativeFetch.call(this, input, init);
      }, 'fetch');
    }
  } catch (e) {}
  try {
    if (self.XMLHttpRequest && XMLHttpRequest.prototype && XMLHttpRequest.prototype.open) {
      const nativeOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = __ihuiMarkNative(function () {
        const args = Array.prototype.slice.call(arguments);
        try { if (args.length > 1) args[1] = __ihuiResolve(args[1]); } catch (e) {}
        return nativeOpen.apply(this, args);
      }, 'open');
    }
  } catch (e) {}
  try {
    const nativeImportScripts = self.importScripts;
    if (typeof nativeImportScripts === 'function') {
      self.importScripts = __ihuiMarkNative(function () {
        const args = Array.prototype.slice.call(arguments).map(function (u) {
          try { return __ihuiResolve(String(u)); } catch (e) { return u; }
        });
        return nativeImportScripts.apply(self, args);
      }, 'importScripts');
    }
  } catch (e) {}
  if (CANVAS) {
    const perturb = function (data, w, h) {
      if (!data || !w || !h) return;
      const total = w * h;
      if (total <= 0 || data.length < total * 4) return;
      const i1 = (SEED % total) * 4;
      data[i1] = (data[i1] + ((SEED & 1) ? 1 : 255)) & 255;
      const i2 = (((SEED * 31 + 17) % total) * 4) + 1;
      data[i2] = (data[i2] + ((SEED & 2) ? 1 : 255)) & 255;
    };
    const proto = typeof OffscreenCanvasRenderingContext2D !== 'undefined' && OffscreenCanvasRenderingContext2D.prototype;
    if (proto && proto.getImageData && !__ihuiSeen('__ihuiWorkerCanvasPatched').has(proto)) {
      __ihuiSeen('__ihuiWorkerCanvasPatched').add(proto);
      const nativeGet = proto.getImageData;
      try {
        Object.defineProperty(proto, 'getImageData', {
          configurable: true, writable: true,
          value: function () {
            const out = nativeGet.apply(this, arguments);
            try { perturb(out.data, out.width, out.height); } catch (e) {}
            return out;
          },
        });
      } catch (e) {}
    }
    const offProto = typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype;
    const nativeConvert = offProto && offProto.convertToBlob;
    if (offProto && typeof nativeConvert === 'function' && !__ihuiSeen('__ihuiWorkerConvertPatched').has(offProto)) {
      __ihuiSeen('__ihuiWorkerConvertPatched').add(offProto);
      try {
        offProto.convertToBlob = __ihuiMarkNative(function () {
          try {
            const w = this.width, h = this.height;
            if (w && h) {
              const tmp = new OffscreenCanvas(w, h);
              const ctx = tmp.getContext('2d');
              if (ctx) {
                ctx.drawImage(this, 0, 0);
                const img = ctx.getImageData(0, 0, w, h);
                ctx.putImageData(img, 0, 0);
                return nativeConvert.apply(tmp, arguments);
              }
            }
          } catch (e) {}
          return nativeConvert.apply(this, arguments);
        }, 'convertToBlob');
      } catch (e) {}
    }
  }
  if (TEXT) {
    const tproto = typeof OffscreenCanvasRenderingContext2D !== 'undefined' && OffscreenCanvasRenderingContext2D.prototype;
    if (tproto && typeof tproto.measureText === 'function' && !__ihuiSeen('__ihuiWorkerMeasurePatched').has(tproto)) {
      __ihuiSeen('__ihuiWorkerMeasurePatched').add(tproto);
      const hashOf = function (font, text) {
        let h = SEED >>> 0;
        const src = String(font || '') + '|' + String(text || '');
        for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 16777619) >>> 0;
        return h;
      };
      const bump = function (value, hash) {
        if (typeof value !== 'number' || !isFinite(value) || value === 0) return value;
        const delta = (((hash % 2001) - 1000) / 1000) * 0.06;
        return value + (value < 0 ? -delta : delta);
      };
      const metricKeys = ['width', 'actualBoundingBoxLeft', 'actualBoundingBoxRight', 'actualBoundingBoxAscent', 'actualBoundingBoxDescent', 'fontBoundingBoxAscent', 'fontBoundingBoxDescent', 'emHeightAscent', 'emHeightDescent', 'hangingBaseline', 'alphabeticBaseline', 'ideographicBaseline'];
      const wrapMetrics = function (metrics, font, text) {
        if (!metrics) return metrics;
        const hash = hashOf(font, text);
        return new Proxy(metrics, {
          get: function (target, prop) {
            const val = Reflect.get(target, prop, target);
            if (typeof prop === 'string' && metricKeys.indexOf(prop) !== -1) return bump(val, (hash + prop.length * 131) >>> 0);
            return val;
          },
        });
      };
      const orig = tproto.measureText;
      tproto.measureText = __ihuiMarkNative(function (text) {
        const metrics = orig.apply(this, arguments);
        let font = '';
        try { font = this.font; } catch (e) {}
        return wrapMetrics(metrics, font, text);
      }, 'measureText');
    }
  }
  if (WEBGL) {
    const perturbPixels = function (pixels) {
      if (!pixels || typeof pixels.length !== 'number' || pixels.length < 8) return;
      if (pixels.BYTES_PER_ELEMENT !== 1) return;
      const total = pixels.length;
      const i1 = SEED % total;
      pixels[i1] = (pixels[i1] + ((SEED & 1) ? 1 : 255)) & 255;
      const i2 = (SEED * 53 + 29) % total;
      pixels[i2] = (pixels[i2] + ((SEED & 2) ? 1 : 254)) & 255;
    };
    const patchGL = function (proto) {
      if (!proto || typeof proto.readPixels !== 'function' || __ihuiSeen('__ihuiWorkerReadPixelsPatched').has(proto)) return;
      __ihuiSeen('__ihuiWorkerReadPixelsPatched').add(proto);
      const orig = proto.readPixels;
      proto.readPixels = __ihuiMarkNative(function () {
        const res = orig.apply(this, arguments);
        try { perturbPixels(arguments[6]); } catch (e) {}
        return res;
      }, 'readPixels');
    };
    try { if (typeof WebGLRenderingContext !== 'undefined') patchGL(WebGLRenderingContext.prototype); } catch (e) {}
    try { if (typeof WebGL2RenderingContext !== 'undefined') patchGL(WebGL2RenderingContext.prototype); } catch (e) {}
    try {
      const wGlCanvases = new WeakSet();
      const wMark = function (proto) {
        if (!proto || typeof proto.getContext !== 'function' || __ihuiSeen('__ihuiWorkerWebglExportMarked').has(proto)) return;
        __ihuiSeen('__ihuiWorkerWebglExportMarked').add(proto);
        const orig = proto.getContext;
        proto.getContext = __ihuiMarkNative(function (type) {
          const ctx = orig.apply(this, arguments);
          try { if (typeof type === 'string' && /^webgl/i.test(type) && ctx) wGlCanvases.add(this); } catch (e) {}
          return ctx;
        }, 'getContext');
      };
      const ocp = typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype;
      wMark(ocp);
      if (ocp && typeof ocp.convertToBlob === 'function' && !__ihuiSeen('__ihuiWorkerWebglExportPatched').has(ocp)) {
        __ihuiSeen('__ihuiWorkerWebglExportPatched').add(ocp);
        const nativeConvert = ocp.convertToBlob;
        ocp.convertToBlob = __ihuiMarkNative(function () {
          if (!wGlCanvases.has(this)) return nativeConvert.apply(this, arguments);
          try {
            const w = this.width, h = this.height;
            if (w && h) {
              const tmp = new OffscreenCanvas(w, h);
              const ctx = tmp.getContext('2d');
              if (ctx) {
                ctx.drawImage(this, 0, 0);
                const img = ctx.getImageData(0, 0, w, h);
                perturbPixels(img.data);
                ctx.putImageData(img, 0, 0);
                return nativeConvert.apply(tmp, arguments);
              }
            }
          } catch (e) {}
          return nativeConvert.apply(this, arguments);
        }, 'convertToBlob');
      }
    } catch (e) {}
  }
  if (WGL_VENDOR !== null || WGL_RENDERER !== null) {
    const ALLOWED_EXT = [
      'ANGLE_instanced_arrays', 'EXT_blend_minmax', 'EXT_clip_control', 'EXT_color_buffer_float',
      'EXT_color_buffer_half_float', 'EXT_conservative_depth', 'EXT_depth_clamp', 'EXT_disjoint_timer_query',
      'EXT_disjoint_timer_query_webgl2', 'EXT_float_blend', 'EXT_frag_depth', 'EXT_polygon_offset_clamp',
      'EXT_render_snorm', 'EXT_sRGB', 'EXT_shader_texture_lod', 'EXT_texture_compression_bptc',
      'EXT_texture_compression_rgtc', 'EXT_texture_filter_anisotropic', 'EXT_texture_mirror_clamp_to_edge',
      'EXT_texture_norm16', 'KHR_parallel_shader_compile', 'OES_draw_buffers_indexed', 'OES_element_index_uint',
      'OES_fbo_render_mipmap', 'OES_sample_variables', 'OES_standard_derivatives', 'OES_texture_float',
      'OES_texture_float_linear', 'OES_texture_half_float', 'OES_texture_half_float_linear',
      'OES_vertex_array_object', 'WEBGL_blend_func_extended', 'WEBGL_clip_cull_distance',
      'WEBGL_color_buffer_float', 'WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_etc',
      'WEBGL_compressed_texture_etc1', 'WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb',
      'WEBGL_debug_renderer_info', 'WEBGL_depth_texture', 'WEBGL_draw_buffers', 'WEBGL_lose_context',
      'WEBGL_multi_draw', 'WEBGL_polygon_mode', 'WEBGL_provoking_vertex', 'WEBGL_stencil_texturing',
    ];
    const ALLOWED_SET = {};
    for (let i = 0; i < ALLOWED_EXT.length; i++) ALLOWED_SET[ALLOWED_EXT[i]] = true;
    const PRECISION = { 0x8DF2: [127, 127, 23], 0x8DF1: [15, 15, 10], 0x8DF0: [15, 15, 10], 0x8DF5: [31, 31, 0], 0x8DF4: [15, 15, 0], 0x8DF3: [15, 15, 0] };
    const caps = (function () {
      const t = String(WGL_RENDERER || '') + ' ' + String(WGL_VENDOR || '');
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(t)) {
        return { size: 8192, viewport: 16384, tex: 16, vtex: 16, ctex: 32, attrib: 16, vu: 4095, fu: 1024, vary: 30, samples: 4, point: 1024, aniso: 4 };
      }
      if (/apple|\bm1\b|\bm2\b|\bm3\b|metal/i.test(t)) {
        return { size: 16384, viewport: 16384, tex: 16, vtex: 16, ctex: 32, attrib: 16, vu: 1024, fu: 1024, vary: 31, samples: 4, point: 511, aniso: 16 };
      }
      return { size: 16384, viewport: 32767, tex: 16, vtex: 16, ctex: 32, attrib: 16, vu: 4095, fu: 1024, vary: 30, samples: 8, point: 1024, aniso: 16 };
    })();
    const isGL2 = function (ctx) { return typeof WebGL2RenderingContext === 'function' && ctx instanceof WebGL2RenderingContext; };
    const patchWgl = function (proto) {
      if (!proto || !proto.getParameter || __ihuiSeen('__ihuiWorkerGlVendorPatched').has(proto)) return;
      __ihuiSeen('__ihuiWorkerGlVendorPatched').add(proto);
      const orig = proto.getParameter;
      proto.getParameter = __ihuiMarkNative(function (param) {
        if (WGL_VENDOR !== null && (param === 0x9245 || param === 0x1F00)) return WGL_VENDOR;
        if (WGL_RENDERER !== null && (param === 0x9246 || param === 0x1F01)) return WGL_RENDERER;
        if (WGL_RENDERER !== null) {
          switch (param) {
            case 0x0D33: case 0x851C: case 0x84E8: return caps.size;
            case 0x0D3A: return new Int32Array([caps.viewport, caps.viewport]);
            case 0x8872: return caps.tex;
            case 0x8B4C: return caps.vtex;
            case 0x8B4D: return caps.ctex;
            case 0x8869: return caps.attrib;
            case 0x8DFB: return caps.vu;
            case 0x8DFD: return caps.fu;
            case 0x8DFC: return caps.vary;
            case 0x8D57: return isGL2(this) ? caps.samples : orig.call(this, param);
            case 0x846E: return new Float32Array([1, 1]);
            case 0x846D: return new Float32Array([1, caps.point]);
            case 0x84FF: { const cur = orig.call(this, param); if (cur !== null && cur !== undefined) return caps.aniso; break; }
          }
        }
        return orig.call(this, param);
      }, 'getParameter');
      if (proto.getExtension) {
        const origGet = proto.getExtension;
        proto.getExtension = __ihuiMarkNative(function (name) {
          if (typeof name === 'string' && !ALLOWED_SET[name]) return null;
          return origGet.call(this, name);
        }, 'getExtension');
      }
      if (proto.getSupportedExtensions) {
        const origList = proto.getSupportedExtensions;
        proto.getSupportedExtensions = __ihuiMarkNative(function () {
          const list = origList.call(this);
          if (!Array.isArray(list)) return list;
          return list.filter(function (name) { return !!ALLOWED_SET[name]; });
        }, 'getSupportedExtensions');
      }
      if (proto.getShaderPrecisionFormat) {
        const origPrec = proto.getShaderPrecisionFormat;
        proto.getShaderPrecisionFormat = __ihuiMarkNative(function (shaderType, precisionType) {
          const p = PRECISION[precisionType];
          if ((shaderType === 0x8B31 || shaderType === 0x8B30) && p) return { rangeMin: p[0], rangeMax: p[1], precision: p[2] };
          return origPrec.call(this, shaderType, precisionType);
        }, 'getShaderPrecisionFormat');
      }
      if (proto.getContextAttributes) {
        const origAttrs = proto.getContextAttributes;
        proto.getContextAttributes = __ihuiMarkNative(function () {
          const attrs = origAttrs.call(this);
          if (!attrs) return attrs;
          return Object.assign({}, attrs, { alpha: true, antialias: true, depth: true, desynchronized: false, failIfMajorPerformanceCaveat: false, powerPreference: 'default', premultipliedAlpha: true, preserveDrawingBuffer: false, stencil: false });
        }, 'getContextAttributes');
      }
    };
    try { if (typeof WebGLRenderingContext !== 'undefined') patchWgl(WebGLRenderingContext.prototype); } catch (e) {}
    try { if (typeof WebGL2RenderingContext !== 'undefined') patchWgl(WebGL2RenderingContext.prototype); } catch (e) {}
  }
  try {
    const NativeWorker = self.Worker;
    if (typeof NativeWorker === 'function' && !__ihuiGuard['__ihuiNestedWorkerPatched']) {
      const SELF_SRC = '(' + __ihuiWorkerPrelude.toString() + ')();\n';
      const resolveNestedTarget = function (raw) {
        try {
          if (raw instanceof URL) raw = raw.href;
          if (typeof raw !== 'string') return '';
          const base = __IHUI_BASE__ || ((self.location && self.location.href) ? self.location.href : '');
          const resolved = new URL(raw, base);
          const origin = (self.location && self.location.origin) ? self.location.origin : '';
          if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
            return resolved.origin === origin ? resolved.href : '';
          }
          if (resolved.protocol === 'blob:') {
            return resolved.origin === origin ? resolved.href : '';
          }
          if (resolved.protocol === 'filesystem:') {
            return resolved.origin === origin ? resolved.href : '';
          }
          if (resolved.protocol === 'data:') {
            return resolved.href;
          }
          return '';
        } catch (e) { return ''; }
      };
      const wrapNestedSource = function (target, isModule) {
        const base = 'const __IHUI_ORIG_BASE_URL__ = ' + JSON.stringify(target) + ';\n';
        return base + SELF_SRC + '\n;' + (isModule
          ? 'await import(' + JSON.stringify(target) + ');'
          : 'importScripts(' + JSON.stringify(target) + ');');
      };
      const spawnNestedWrapped = function (url, options, target, isModule) {
        const blob = new Blob([wrapNestedSource(target, isModule)], { type: 'text/javascript' });
        const blobUrl = URL.createObjectURL(blob);
        try {
          const worker = new NativeWorker(blobUrl, options);
          setTimeout(function () { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 60000);
          return worker;
        } catch (e) {
          try { URL.revokeObjectURL(blobUrl); } catch (e2) {}
          return new NativeWorker(url, options);
        }
      };
      const NestedWrappedWorker = function Worker(url, options) {
        try {
          const opts = options || {};
          const isModule = opts.type === 'module';
          if (!opts.type || opts.type === 'classic' || isModule) {
            const target = resolveNestedTarget(url);
            if (target) return spawnNestedWrapped(url, options, target, isModule);
          }
        } catch (e) {}
        return new NativeWorker(url, options);
      };
      NestedWrappedWorker.prototype = NativeWorker.prototype;
      try { Object.defineProperty(NestedWrappedWorker, 'toString', { value: Function.prototype.toString.bind(NativeWorker), configurable: true }); } catch (e) {}
      try { Object.defineProperty(self, 'Worker', { configurable: true, writable: true, value: NestedWrappedWorker }); } catch (e) {}
      __ihuiGuard['__ihuiNestedWorkerPatched'] = true;
    }
  } catch (e) {}
  // 第 102 批：经典/共享 Worker 走同源包装脚本的 importScripts 通道时，V8 异常堆栈会
  // 带上包装脚本自身的调用帧（含 __ihui_worker_wrap 查询标记或包装 blob URL）；这里在
  // Worker 全局拦截 Error.prepareStackTrace 过滤包装帧，并把 Error 构造器用 Proxy 还原成
  // 原生外观（隐藏准备函数、维护页面可见的 stackTraceLimit=用户值），blob/data 兜底同口径。
  try {
    if (!__ihuiGuard['__ihuiWorkerErrorStackPatched'] && typeof self.Error === 'function') {
      const __ihuiOrigError = self.Error;
      let __ihuiErrUserLimit = (typeof __ihuiOrigError.stackTraceLimit === 'number') ? __ihuiOrigError.stackTraceLimit : 10;
      let __ihuiErrUserPrepare = undefined;
      let __ihuiErrProxy = null;
      const __ihuiErrWrapperHref = __ihuiRawWrapperHref;
      const __ihuiErrBaseHref = __IHUI_BASE__;
      const __ihuiErrIsWrapper = function (file) {
        if (!file || typeof file !== 'string') return false;
        if (file.indexOf('__ihui_worker_wrap=1') >= 0) return true;
        if (__ihuiErrWrapperHref && file === __ihuiErrWrapperHref && __ihuiErrWrapperHref !== __ihuiErrBaseHref) return true;
        return false;
      };
      const __ihuiErrLimitNum = function () {
        const v = __ihuiErrUserLimit;
        if (v === Infinity) return Infinity;
        if (typeof v === 'number' && v >= 0) return Math.floor(v);
        return 10;
      };
      const __ihuiErrSetLimit = function (v) {
        __ihuiErrUserLimit = v;
        let internal = v;
        if (v === Infinity) internal = Infinity;
        else if (typeof v === 'number' && isFinite(v)) internal = Math.max(0, Math.floor(v)) + 8;
        try { __ihuiOrigError.stackTraceLimit = internal; } catch (e) {}
      };
      const __ihuiErrPrepare = function (err, frames) {
        const limit = __ihuiErrLimitNum();
        const kept = [];
        if (frames && frames.length) {
          for (let i = 0; i < frames.length; i++) {
            if (kept.length >= limit) break;
            const f = frames[i];
            let file = '';
            try { file = f && typeof f.getFileName === 'function' ? f.getFileName() : ''; } catch (e) {}
            if (__ihuiErrIsWrapper(file)) continue;
            kept.push(f);
          }
        }
        if (typeof __ihuiErrUserPrepare === 'function') return __ihuiErrUserPrepare.call(__ihuiErrProxy, err, kept);
        let head = '';
        try {
          const nm = err && err.name != null ? String(err.name) : '';
          const msg = err && err.message != null ? String(err.message) : '';
          head = nm ? (msg ? nm + ': ' + msg : nm) : msg;
        } catch (e) { head = ''; }
        const lines = head ? [head] : [];
        for (let i = 0; i < kept.length; i++) {
          let s = '';
          try { s = String(kept[i]); } catch (e) { s = ''; }
          lines.push('    at ' + s);
        }
        return lines.join('\n');
      };
      try { Object.defineProperty(__ihuiOrigError, 'stackTraceLimit', { configurable: true, writable: true, enumerable: false, value: (__ihuiErrUserLimit === Infinity ? Infinity : __ihuiErrUserLimit + 8) }); } catch (e) {}
      try { Object.defineProperty(__ihuiOrigError, 'prepareStackTrace', { configurable: true, writable: true, enumerable: false, value: __ihuiErrPrepare }); } catch (e) {}
      __ihuiMarkNative(__ihuiErrPrepare, 'prepareStackTrace');
      __ihuiErrProxy = new Proxy(__ihuiOrigError, {
        get: function (t, p) {
          if (p === 'prepareStackTrace') return __ihuiErrUserPrepare;
          if (p === 'stackTraceLimit') return __ihuiErrUserLimit;
          return Reflect.get(t, p, t);
        },
        set: function (t, p, v) {
          if (p === 'prepareStackTrace') { __ihuiErrUserPrepare = (typeof v === 'function') ? v : undefined; return true; }
          if (p === 'stackTraceLimit') { __ihuiErrSetLimit(v); return true; }
          return Reflect.set(t, p, v, t);
        },
        has: function (t, p) {
          if (p === 'prepareStackTrace') return typeof __ihuiErrUserPrepare !== 'undefined';
          return Reflect.has(t, p);
        },
        getOwnPropertyDescriptor: function (t, p) {
          if (p === 'prepareStackTrace') {
            if (typeof __ihuiErrUserPrepare === 'undefined') return undefined;
            return { value: __ihuiErrUserPrepare, writable: true, enumerable: false, configurable: true };
          }
          if (p === 'stackTraceLimit') return { value: __ihuiErrUserLimit, writable: true, enumerable: false, configurable: true };
          return Reflect.getOwnPropertyDescriptor(t, p);
        },
        ownKeys: function (t) {
          const keys = Reflect.ownKeys(t);
          const idx = keys.indexOf('prepareStackTrace');
          if (idx >= 0 && typeof __ihuiErrUserPrepare === 'undefined') keys.splice(idx, 1);
          return keys;
        },
        defineProperty: function (t, p, d) {
          if (p === 'prepareStackTrace') {
            if (d && 'value' in d) __ihuiErrUserPrepare = (typeof d.value === 'function') ? d.value : undefined;
            else __ihuiErrUserPrepare = undefined;
            return true;
          }
          if (p === 'stackTraceLimit' && d && 'value' in d) { __ihuiErrSetLimit(d.value); return true; }
          return Reflect.defineProperty(t, p, d);
        },
        deleteProperty: function (t, p) {
          if (p === 'prepareStackTrace') { __ihuiErrUserPrepare = undefined; return true; }
          return Reflect.deleteProperty(t, p);
        },
      });
      __ihuiMarkNative(__ihuiErrProxy, 'Error');
      try { Object.defineProperty(__ihuiOrigError.prototype, 'constructor', { value: __ihuiErrProxy, writable: true, enumerable: false, configurable: true }); } catch (e) {}
      const __ihuiErrCtorNames = ['EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError', 'AggregateError'];
      for (let i = 0; i < __ihuiErrCtorNames.length; i++) {
        try {
          const c = self[__ihuiErrCtorNames[i]];
          if (typeof c === 'function' && Object.getPrototypeOf(c) === __ihuiOrigError) Object.setPrototypeOf(c, __ihuiErrProxy);
        } catch (e) {}
      }
      try {
        if (self.WebAssembly) {
          const waNames = ['CompileError', 'LinkError', 'RuntimeError'];
          for (let i = 0; i < waNames.length; i++) {
            const c = self.WebAssembly[waNames[i]];
            if (typeof c === 'function' && Object.getPrototypeOf(c) === __ihuiOrigError) Object.setPrototypeOf(c, __ihuiErrProxy);
          }
        }
      } catch (e) {}
      try { Object.defineProperty(self, 'Error', { configurable: true, writable: true, enumerable: false, value: __ihuiErrProxy }); } catch (e) { try { self.Error = __ihuiErrProxy; } catch (e2) {} }
      __ihuiGuard['__ihuiWorkerErrorStackPatched'] = true;
    }
  } catch (e) {}
  } finally {
    try { Object.defineProperty = __ihuiOrigDefineProperty; } catch (e) {}
  }
})();"#
            .replace("__NATIVE_MASK_SETUP__", NATIVE_MASK_SETUP_JS)
            .replace("__SEED__", &seed.to_string())
            .replace("__CANVAS__", if canvas_noise { "true" } else { "false" })
            .replace("__TEXT__", if text_metrics_noise { "true" } else { "false" })
            .replace("__WEBGL__", if webgl_noise { "true" } else { "false" })
            .replace("__WCPU__", &worker_cpu_json)
            .replace("__WMEM__", &worker_mem_json)
            .replace("__WPLATFORM__", &worker_platform_json)
            .replace("__WUA__", &worker_ua_json)
            .replace("__WLANG__", &worker_lang_json)
            .replace("__WLANGS__", &worker_langs_json)
            .replace("__WORKER_LOCALE_PATCH__", &worker_locale_patch_js)
            .replace("__WORKER_TZ_PATCH__", &worker_tz_patch_js)
            .replace("__WCONN__", &worker_conn_json)
            .replace("__WQUOTA__", &worker_quota_json)
            .replace("__WMEDIA__", &worker_media_json)
            .replace("__MEDIA_SUPPORT__", &worker_media_support_js)
            .replace("__WVENDOR__", &worker_vendor_json)
            .replace("__WRENDERER__", &worker_renderer_json)
            .replace("__WWEBGPU_PATCH__", &worker_webgpu_patch_js);
        // Worker 前置脚本同时供请求拦截层合成 SharedWorker 引导脚本，
        // 让不出现在页面 Worker 构造链上的 SharedWorker 也命中同一容器指纹。
        // ServiceWorker 脚本下载不经 WebView2 请求拦截层，不在此列。
        set_container_worker_prelude(&spec.id, &worker_prelude);
        let prelude_json =
            serde_json::to_string(&worker_prelude).unwrap_or_else(|_| "\"\"".to_string());
        let worker_wrap = r#"(function () {
  if (__ihuiGuard['__ihuiWorkerNoisePatched']) return;
  const NativeWorker = window.Worker;
  if (typeof NativeWorker !== 'function') return;
  try { if (!__ihuiGuard['__ihuiBlobWrapOrigins']) __ihuiGuard['__ihuiBlobWrapOrigins'] = Object.create(null); } catch (e) {}
  const rememberBlobWrap = function (wrappedUrl, original) {
    try {
      const m = __ihuiGuard['__ihuiBlobWrapOrigins'];
      if (m && wrappedUrl && original) m[wrappedUrl] = original;
    } catch (e) {}
  };
  const PRELUDE = __PRELUDE__;
  const pageOrigin = (function () {
    try {
      if (self.origin && self.origin !== 'null') return String(self.origin);
    } catch (e) {}
    try {
      if (location.origin && location.origin !== 'null') return String(location.origin);
    } catch (e) {}
    try {
      if (location.ancestorOrigins && location.ancestorOrigins.length && location.ancestorOrigins[0] !== 'null') return String(location.ancestorOrigins[0]);
    } catch (e) {}
    return '';
  })();
  const buildWrappedUrl = function (raw, kind, isModule) {
    try {
      if (raw instanceof URL) raw = raw.href;
      if (typeof raw !== 'string' || !raw) return '';
      const resolved = new URL(raw, document.baseURI || location.href);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return '';
      if (resolved.origin !== pageOrigin) return '';
      if (resolved.search && resolved.search.indexOf('__ihui_worker_wrap=') >= 0) return '';
      const base = resolved.origin + resolved.pathname + resolved.search;
      const sep = resolved.search ? '&' : '?';
      return base + sep + '__ihui_worker_wrap=1&__ihui_worker_kind=' + kind + '&__ihui_worker_module=' + (isModule ? '1' : '0') + '&__ihui_worker_orig=' + encodeURIComponent(resolved.href);
    } catch (e) { return ''; }
  };
  const resolveTarget = function (raw) {
    try {
      if (raw instanceof URL) raw = raw.href;
      if (typeof raw !== 'string') return '';
      const resolved = new URL(raw, document.baseURI || location.href);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        return resolved.origin === pageOrigin ? resolved.href : '';
      }
      if (resolved.protocol === 'blob:') {
        return resolved.origin === pageOrigin ? resolved.href : '';
      }
      if (resolved.protocol === 'filesystem:') {
        return resolved.origin === pageOrigin ? resolved.href : '';
      }
      if (resolved.protocol === 'data:') {
        return resolved.href;
      }
      return '';
    } catch (e) { return ''; }
  };
  const wrapSource = function (target, isModule) {
    const base = 'const __IHUI_ORIG_BASE_URL__ = ' + JSON.stringify(target) + ';\n';
    return base + PRELUDE + '\n;' + (isModule
      ? 'await import(' + JSON.stringify(target) + ');'
      : 'importScripts(' + JSON.stringify(target) + ');');
  };
  const spawnWrapped = function (url, options, target, isModule) {
    const blob = new Blob([wrapSource(target, isModule)], { type: 'text/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    rememberBlobWrap(blobUrl, target);
    try {
      const worker = new NativeWorker(blobUrl, options);
      setTimeout(function () { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 60000);
      return worker;
    } catch (e) {
      try { URL.revokeObjectURL(blobUrl); } catch (e2) {}
      return new NativeWorker(url, options);
    }
  };
  const blobSharedCache = Object.create(null);
  const buildBlobSharedUrl = function (raw, isModule) {
    try {
      const target = resolveTarget(raw);
      if (!target) return '';
      const key = (isModule ? 'm:' : 'c:') + target;
      if (blobSharedCache[key]) return blobSharedCache[key];
      const source = 'const __IHUI_ORIG_BASE_URL__ = ' + JSON.stringify(target) + ';\n' + PRELUDE + '\n;' + (isModule
        ? 'import ' + JSON.stringify(target) + ';'
        : 'importScripts(' + JSON.stringify(target) + ');');
      const blob = new Blob([source], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      rememberBlobWrap(url, target);
      blobSharedCache[key] = url;
      return url;
    } catch (e) { return ''; }
  };
  const WrappedWorker = function Worker(url, options) {
    try {
      const opts = options || {};
      const isModule = opts.type === 'module';
      if (!opts.type || opts.type === 'classic' || isModule) {
        const wrapped = buildWrappedUrl(url, 'worker', isModule);
        if (wrapped) return new NativeWorker(wrapped, options);
        const target = resolveTarget(url);
        if (target) return spawnWrapped(url, options, target, isModule);
      }
    } catch (e) {}
    return new NativeWorker(url, options);
  };
  WrappedWorker.prototype = NativeWorker.prototype;
  try { Object.defineProperty(WrappedWorker, 'toString', { value: Function.prototype.toString.bind(NativeWorker), configurable: true }); } catch (e) {}
  try { Object.defineProperty(window, 'Worker', { configurable: true, writable: true, value: WrappedWorker }); } catch (e) {}
  const NativeSharedWorker = window.SharedWorker;
  if (typeof NativeSharedWorker === 'function') {
    const WrappedSharedWorker = function SharedWorker(scriptURL, options) {
      try {
        const isModule = !!(options && options.type === 'module');
        let wrapped = buildWrappedUrl(scriptURL, 'shared', isModule);
        if (!wrapped) wrapped = buildBlobSharedUrl(scriptURL, isModule);
        if (wrapped) return new NativeSharedWorker(wrapped, options);
      } catch (e) {}
      return new NativeSharedWorker(scriptURL, options);
    };
    WrappedSharedWorker.prototype = NativeSharedWorker.prototype;
    try { Object.defineProperty(WrappedSharedWorker, 'toString', { value: Function.prototype.toString.bind(NativeSharedWorker), configurable: true }); } catch (e) {}
    try { Object.defineProperty(window, 'SharedWorker', { configurable: true, writable: true, value: WrappedSharedWorker }); } catch (e) {}
  }
  __ihuiGuard['__ihuiWorkerNoisePatched'] = true;
})();
"#
            .replace("__PRELUDE__", &prelude_json);
        js.push_str(&worker_wrap);
        // 第 102 批：专用 Worker 走同源包装脚本 URL 会被页面 Resource Timing 记录原始包装地址
        // （含 __ihui_worker_wrap 标记），站点可经 performance.getEntries/PerformanceObserver 读取。
        // 这里把资源条目代理成原始 Worker 脚本地址，getEntriesByName 同时支持按原始 URL 命中。
        js.push_str(r#"(function () {
  if (__ihuiGuard['__ihuiPerfWrapSanitized']) return;
  if (typeof performance !== 'object' || !performance) return;
  const __ihuiPerfOrigFromWrapper = function (raw) {
    if (typeof raw !== 'string' || !raw) return '';
    if (raw.indexOf('__ihui_worker_wrap=1') >= 0) {
      try {
        const u = new URL(raw);
        if (u.searchParams.get('__ihui_worker_wrap') === '1') return u.searchParams.get('__ihui_worker_orig') || '';
      } catch (e) {}
    }
    try {
      const bm = __ihuiGuard['__ihuiBlobWrapOrigins'];
      if (bm && Object.prototype.hasOwnProperty.call(bm, raw)) return bm[raw] || '';
    } catch (e) {}
    return '';
  };
  const __ihuiPerfProxyRaw = new WeakMap();
  const __ihuiPerfEntryCache = new WeakMap();
  const __ihuiPerfSanitizeEntry = function (entry) {
    try {
      if (!entry || entry.entryType !== 'resource') return entry;
      const orig = __ihuiPerfOrigFromWrapper(entry.name);
      if (!orig) return entry;
      const cached = __ihuiPerfEntryCache.get(entry);
      if (cached) return cached;
      const proxy = new Proxy(entry, {
        get: function (target, prop) {
          if (prop === 'name') return orig;
          return Reflect.get(target, prop, target);
        },
      });
      __ihuiPerfEntryCache.set(entry, proxy);
      __ihuiPerfProxyRaw.set(proxy, entry);
      return proxy;
    } catch (e) { return entry; }
  };
  try {
    const __ihuiPRT = self.PerformanceResourceTiming && self.PerformanceResourceTiming.prototype;
    const __ihuiPE = self.PerformanceEntry && self.PerformanceEntry.prototype;
    const __ihuiToJsonOwner = (__ihuiPRT && typeof __ihuiPRT.toJSON === 'function') ? __ihuiPRT : ((__ihuiPE && typeof __ihuiPE.toJSON === 'function') ? __ihuiPE : null);
    if (__ihuiToJsonOwner) {
      const __ihuiRawToJSON = __ihuiToJsonOwner.toJSON;
      const __ihuiPatchedToJSON = __ihuiMarkNative(function toJSON() {
        const raw = __ihuiPerfProxyRaw.get(this) || this;
        const obj = __ihuiRawToJSON.call(raw);
        if (obj && typeof obj === 'object') {
          const orig = __ihuiPerfOrigFromWrapper(raw && raw.name);
          if (orig) obj.name = orig;
        }
        return obj;
      }, 'toJSON');
      const td = Object.getOwnPropertyDescriptor(__ihuiToJsonOwner, 'toJSON');
      Object.defineProperty(__ihuiToJsonOwner, 'toJSON', {
        configurable: td ? td.configurable : true,
        enumerable: td ? td.enumerable : false,
        writable: td ? td.writable === true : true,
        value: __ihuiPatchedToJSON,
      });
    }
  } catch (e) {}
  const __ihuiPerfSanitizeList = function (list) {
    if (!list || typeof list.length !== 'number') return list;
    const out = [];
    for (let i = 0; i < list.length; i++) out.push(__ihuiPerfSanitizeEntry(list[i]));
    return out;
  };
  const __ihuiPerfCollectByName = function (rawResources, direct, name, type) {
    const out = [];
    const rawName = (typeof name === 'string') ? name : String(name);
    if (direct && typeof direct.length === 'number') {
      for (let i = 0; i < direct.length; i++) {
        const item = direct[i];
        if (item && __ihuiPerfOrigFromWrapper(item.name)) continue;
        out.push(item);
      }
    }
    if ((type === undefined || type === 'resource') && rawResources && typeof rawResources.length === 'number') {
      for (let i = 0; i < rawResources.length; i++) {
        const rawItem = rawResources[i];
        const orig = rawItem ? __ihuiPerfOrigFromWrapper(rawItem.name) : '';
        if (orig && orig === rawName) out.push(rawItem);
      }
    }
    try { out.sort(function (a, b) { return (Number(a && a.startTime) || 0) - (Number(b && b.startTime) || 0); }); } catch (e) {}
    return out;
  };
  try {
    const __ihuiPerfProto = self.Performance && self.Performance.prototype;
    if (__ihuiPerfProto && typeof __ihuiPerfProto.getEntries === 'function') {
      const __ihuiRawGetEntries = __ihuiPerfProto.getEntries;
      const __ihuiRawGetByType = __ihuiPerfProto.getEntriesByType;
      const __ihuiRawGetByName = __ihuiPerfProto.getEntriesByName;
      const patchPerf = function (key, fn) {
        const d = Object.getOwnPropertyDescriptor(__ihuiPerfProto, key);
        Object.defineProperty(__ihuiPerfProto, key, {
          configurable: d ? d.configurable : true,
          enumerable: d ? d.enumerable : true,
          writable: d ? d.writable === true : true,
          value: fn,
        });
      };
      patchPerf('getEntries', __ihuiMarkNative(function getEntries() {
        return __ihuiPerfSanitizeList(__ihuiRawGetEntries.call(this));
      }, 'getEntries'));
      patchPerf('getEntriesByType', __ihuiMarkNative(function getEntriesByType(type) {
        return __ihuiPerfSanitizeList(__ihuiRawGetByType.call(this, type));
      }, 'getEntriesByType'));
      patchPerf('getEntriesByName', __ihuiMarkNative(function getEntriesByName(name, type) {
        let direct = [];
        try { direct = __ihuiRawGetByName.call(this, name, type); } catch (e) {}
        let rawRes = [];
        if (type === undefined || type === 'resource') {
          try { rawRes = __ihuiRawGetByType.call(this, 'resource'); } catch (e) {}
        }
        return __ihuiPerfSanitizeList(__ihuiPerfCollectByName(rawRes, direct, name, type));
      }, 'getEntriesByName'));
    }
  } catch (e) {}
  try {
    const __ihuiNativePO = self.PerformanceObserver;
    if (typeof __ihuiNativePO === 'function' && !__ihuiGuard['__ihuiPerfObserverPatched']) {
      const __ihuiObserverListCache = new WeakMap();
      const __ihuiWrapObserverList = function (list) {
        try {
          if (!list) return list;
          const cached = __ihuiObserverListCache.get(list);
          if (cached) return cached;
          const m = Object.create(null);
          const wrap = new Proxy(list, {
            get: function (target, prop) {
              if (prop === 'getEntries' || prop === 'getEntriesByType' || prop === 'getEntriesByName') {
                if (!m[prop]) {
                  if (prop === 'getEntries') {
                    m[prop] = __ihuiMarkNative(function getEntries() {
                      return __ihuiPerfSanitizeList(target.getEntries.apply(target, arguments));
                    }, 'getEntries');
                  } else if (prop === 'getEntriesByType') {
                    m[prop] = __ihuiMarkNative(function getEntriesByType(type) {
                      return __ihuiPerfSanitizeList(target.getEntriesByType.apply(target, arguments));
                    }, 'getEntriesByType');
                  } else {
                    m[prop] = __ihuiMarkNative(function getEntriesByName(name, type) {
                      let direct = [];
                      try { direct = target.getEntriesByName(name, type); } catch (e) {}
                      let rawRes = [];
                      if (type === undefined || type === 'resource') {
                        try { rawRes = target.getEntriesByType('resource'); } catch (e) {}
                      }
                      return __ihuiPerfSanitizeList(__ihuiPerfCollectByName(rawRes, direct, name, type));
                    }, 'getEntriesByName');
                  }
                }
                return m[prop];
              }
              return Reflect.get(target, prop, target);
            },
          });
          __ihuiObserverListCache.set(list, wrap);
          return wrap;
        } catch (e) { return list; }
      };
      const __ihuiWrappedPO = function PerformanceObserver(callback) {
        if (!(this instanceof __ihuiWrappedPO)) throw new TypeError("Failed to construct 'PerformanceObserver': Please use the 'new' operator, this DOM object constructor cannot be called as a function.");
        const wrappedCallback = (typeof callback === 'function')
          ? function (entries, observer) { return callback.call(this, __ihuiWrapObserverList(entries), observer); }
          : callback;
        return new __ihuiNativePO(wrappedCallback);
      };
      __ihuiWrappedPO.prototype = __ihuiNativePO.prototype;
      try {
        const sd = Object.getOwnPropertyDescriptor(__ihuiNativePO, 'supportedEntryTypes');
        if (sd && typeof sd.get === 'function') {
          const getter = __ihuiMarkNative(function () { return __ihuiNativePO.supportedEntryTypes; }, 'get supportedEntryTypes');
          Object.defineProperty(__ihuiWrappedPO, 'supportedEntryTypes', { get: getter, enumerable: sd.enumerable, configurable: sd.configurable });
        } else if (sd) {
          Object.defineProperty(__ihuiWrappedPO, 'supportedEntryTypes', sd);
        }
      } catch (e) {}
      __ihuiMarkNative(__ihuiWrappedPO, 'PerformanceObserver');
      try {
        const rawTake = __ihuiNativePO.prototype.takeRecords;
        if (typeof rawTake === 'function') {
          const trd = Object.getOwnPropertyDescriptor(__ihuiNativePO.prototype, 'takeRecords');
          Object.defineProperty(__ihuiNativePO.prototype, 'takeRecords', {
            configurable: trd ? trd.configurable : true,
            enumerable: trd ? trd.enumerable : true,
            writable: trd ? trd.writable === true : true,
            value: __ihuiMarkNative(function takeRecords() {
              return __ihuiPerfSanitizeList(rawTake.call(this));
            }, 'takeRecords'),
          });
        }
      } catch (e) {}
      try { Object.defineProperty(__ihuiNativePO.prototype, 'constructor', { value: __ihuiWrappedPO, writable: true, enumerable: false, configurable: true }); } catch (e) {}
      try { Object.defineProperty(self, 'PerformanceObserver', { configurable: true, writable: true, enumerable: false, value: __ihuiWrappedPO }); } catch (e) {}
      __ihuiGuard['__ihuiPerfObserverPatched'] = true;
    }
  } catch (e) {}
  __ihuiGuard['__ihuiPerfWrapSanitized'] = true;
})();
"#);
    }
    js.push_str("} finally {\n  try { Object.defineProperty = __ihuiOrigDefineProperty; } catch (e) {}\n}\n})();");
    Some(js)
}

/// 规范化容器代理协议：仅接受 HTTP / HTTPS / SOCKS5（socks5h 归一为 socks5）。
fn normalize_container_proxy_protocol(raw: &str) -> Result<String, String> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "" | "http" => Ok("http".to_string()),
        "https" => Ok("https".to_string()),
        "socks5" | "socks5h" => Ok("socks5".to_string()),
        other => Err(format!(
            "不支持的代理协议: {other}（仅支持 http / https / socks5）"
        )),
    }
}

fn clean_container_proxy_host(raw: &str) -> Result<String, String> {
    let mut host = raw.trim().to_string();
    if host.starts_with('[') && host.ends_with(']') && host.len() > 2 {
        host = host[1..host.len() - 1].to_string();
    }
    if host.is_empty() {
        return Err("代理主机不能为空".to_string());
    }
    if host.chars().count() > 253 {
        return Err("代理主机最多 253 个字符".to_string());
    }
    if host.parse::<std::net::Ipv6Addr>().is_ok() {
        return Ok(host);
    }
    let valid_hostname = host
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        && !host.starts_with('.')
        && !host.ends_with('.')
        && !host.contains("..");
    if !valid_hostname {
        return Err("代理主机格式不正确，请填写 IP 或域名（不含协议/端口/空格）".to_string());
    }
    Ok(host.to_ascii_lowercase())
}

fn clean_container_proxy_username(raw: &str) -> Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().count() > 256 || trimmed.chars().any(|c| c.is_control()) {
        return Err("代理账号过长或包含控制字符".to_string());
    }
    Ok(Some(trimmed.to_string()))
}

fn clean_container_proxy_password(raw: &str) -> Result<Option<String>, String> {
    if raw.is_empty() {
        return Ok(None);
    }
    if raw.chars().count() > 256 || raw.chars().any(|c| c.is_control()) {
        return Err("代理密码过长或包含控制字符".to_string());
    }
    Ok(Some(raw.to_string()))
}

/// 给停靠浏览器拼命令行参数：容器配了自定义代理节点时，替换系统代理参数，
/// 只保留本地回环直连，并强制 WebRTC 不走非代理 UDP（防止真实 IP 经 STUN 泄漏）；
/// 未配置时完全沿用系统代理策略。
/// 默认容器的停靠浏览器启动参数。任何共用 `dock-profile` 的隐藏窗（如税局保活窗）
/// 必须使用逐字相同的参数，否则 WebView2 第二个环境创建必报 0x8007139F。
pub(crate) fn shared_dock_browser_args() -> String {
    container_browser_args(None)
}

fn container_browser_args(container: Option<&DockContainer>) -> String {
    let base = crate::embedded_browser::browser_args_with_extensions();
    let proxy = container.and_then(|c| c.proxy.as_ref());
    let disable_gpu = container.and_then(|c| c.disable_gpu).unwrap_or(false);
    // 语言标签放到 WebView2 浏览器进程启动参数上，而不是只靠 CDP / 请求拦截：
    // 跨进程 OOPIF 里的 nested Worker 请求不经过顶层 CDP locale，请求拦截也不一定覆盖，
    // 只有浏览器进程级 --lang / --accept-lang 能让所有子进程的默认 Accept-Language 一致。
    let locale = container
        .and_then(|c| c.locale.as_deref())
        .map(|v| v.trim().replace('_', "-"))
        .filter(|v| !v.is_empty());
    let cleaned = base
        .split_whitespace()
        .filter(|token| {
            !token.starts_with("--proxy-server=")
                && !token.starts_with("--proxy-bypass-list=")
                && !token.starts_with("--force-webrtc-ip-handling-policy=")
                && !token.starts_with("--lang=")
                && !token.starts_with("--accept-lang=")
                && !token.starts_with("--disable-quic")
                && !token.starts_with("--dns-prefetch-disable")
                && !token.starts_with("--blink-settings=")
                && !token.starts_with("--force-color-profile=")
                && !token.starts_with("--user-agent=")
                && !matches!(
                    *token,
                    "--disable-gpu"
                        | "--disable-gpu-compositing"
                        | "--disable-accelerated-2d-canvas"
                        | "--disable-site-isolation-trials"
                )
        })
        // 跨站 iframe 默认是独立渲染进程 OOPIF，顶层 WebResourceRequested 与 CDP
        // 都覆盖不到它，宿主 Edge 的 Client Hints 会在 OOPIF 首包/子请求里原样泄漏。
        // 指纹浏览器同一容器内关闭站点隔离，让跨域子帧与顶层同一进程并走同一套
        // 请求拦截与 UA 身份改写；容器之间仍由独立 WebView2 环境隔离。
        .map(|token| {
            if let Some(rest) = token.strip_prefix("--disable-features=") {
                format!("--disable-features={rest},IsolateOrigins,site-per-process")
            } else {
                token.to_string()
            }
        })
        .collect::<Vec<_>>()
        .join(" ");
    let mut args = cleaned;
    args.push_str(" --disable-site-isolation-trials");
    if let Some(proxy) = proxy {
        args.push_str(&format!(
            " --proxy-server={} --proxy-bypass-list=localhost;127.0.0.1;::1 --force-webrtc-ip-handling-policy=disable_non_proxied_udp --disable-quic --dns-prefetch-disable",
            proxy.server_arg()
        ));
    }
    if disable_gpu {
        args.push_str(" --disable-gpu --disable-gpu-compositing --disable-accelerated-2d-canvas");
    }
    if let Some(locale) = locale {
        let langs = accept_language_for_locale(&locale);
        if !langs.is_empty() {
            // --lang 决定界面/浏览器默认语言，--accept-lang 决定网络层初始 Accept-Language；
            // 两者同源同一 locale，页面内 navigator.language 仍由既有注入保持同一值。
            args.push_str(&format!(" --lang={locale} --accept-lang={langs}"));
        }
    }
    if let Some(ua) = container.and_then(container_startup_user_agent) {
        // 启动期全局 UA：让 SharedWorker / ServiceWorker 等独立网络上下文的
        // WebSocket 握手也使用容器标识，避免露出宿主 Windows Edge UA。
        args.push_str(&format!(" --user-agent=\"{ua}\""));
    }
    if let Some(profile) = container.and_then(container_force_color_profile) {
        args.push_str(&format!(" --force-color-profile={profile}"));
    }
    if container.is_some_and(container_prefers_overlay_scrollbar) {
        // macOS/iOS/Android 容器在 Windows WebView2 上默认仍是 15px 经典滚动条，
        // 页面用 innerWidth - clientWidth 即可识破平台伪装；强制叠加滚动条让布局宽度
        // 与对应平台的真实 Chrome 一致（macOS 默认自动隐藏、不占布局）。
        args.push_str(" --enable-features=OverlayScrollbar");
    }
    if let Some(touch_media) = container.and_then(container_touch_media_blink_settings) {
        // 容器配置了触摸点数时把 CSS 真实媒体查询也固定到同一形态：
        // 0 点隐藏宿主触屏（any-pointer: coarse 不再泄漏宿主硬件），移动端为触摸优先，
        // 桌面触屏为 fine 主指针 + coarse 可用，与页面内 matchMedia 判据保持同源。
        args.push_str(&format!(" --blink-settings={touch_media}"));
    }
    args
}

/// 判断 WebView2 抛来的认证挑战 URI 是否就是当前容器的代理节点，
/// 避免把代理账号密码误填给需要 Basic 认证的普通网站。
fn proxy_auth_uri_matches(uri: &str, proxy: &DockProxyConfig) -> bool {
    let Ok(parsed) = Url::parse(uri) else {
        return false;
    };
    let Some(host) = parsed.host_str() else {
        return false;
    };
    if !host.eq_ignore_ascii_case(proxy.host.trim_matches(|c| c == '[' || c == ']')) {
        return false;
    }
    match parsed.port() {
        Some(port) => port == proxy.port,
        None => true,
    }
}

/// 安装代理认证处理器：WebView2 的 BasicAuthenticationRequested 同时覆盖代理 407 挑战；
/// 仅当挑战 URI 命中当前容器代理节点时才自动填入账号密码。
#[cfg(target_os = "windows")]
fn install_dock_proxy_auth(
    app: &AppHandle,
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    container: &str,
) {
    use webview2_com::BasicAuthenticationRequestedEventHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_10;
    use windows::core::{Interface, HSTRING, PCWSTR, PWSTR};

    let Ok(core10) = core.cast::<ICoreWebView2_10>() else {
        log::warn!("[embedded-browser-dock] 当前 WebView2 不支持代理认证事件接口");
        return;
    };
    let app_handler = app.clone();
    let container_handler = container.to_string();
    let handler = BasicAuthenticationRequestedEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let Some(spec) = container_spec_by_id(&app_handler, &container_handler) else {
            return Ok(());
        };
        let Some(proxy) = spec.proxy.as_ref() else {
            return Ok(());
        };
        let Some(username) = proxy.username.as_deref().filter(|s| !s.is_empty()) else {
            return Ok(());
        };
        let mut raw_uri = PWSTR::null();
        let _ = unsafe { args.Uri(&mut raw_uri) };
        let uri = if raw_uri.is_null() {
            String::new()
        } else {
            unsafe { raw_uri.to_string() }.unwrap_or_default()
        };
        if !proxy_auth_uri_matches(&uri, proxy) {
            return Ok(());
        }
        let Ok(response) = (unsafe { args.Response() }) else {
            return Ok(());
        };
        let user_wide = HSTRING::from(username);
        let _ = unsafe { response.SetUserName(PCWSTR(user_wide.as_ptr())) };
        let password = proxy.password.as_deref().unwrap_or("");
        let pass_wide = HSTRING::from(password);
        let _ = unsafe { response.SetPassword(PCWSTR(pass_wide.as_ptr())) };
        Ok(())
    }));
    let mut token = 0i64;
    if let Err(e) = unsafe { core10.add_BasicAuthenticationRequested(&handler, &mut token) } {
        log::warn!("[embedded-browser-dock] 安装代理认证处理器失败: {e}");
    }
}

fn containers_json(app: &AppHandle) -> Value {
    let mut guard = container_lock(app);
    let Some(store) = guard.as_mut() else {
        return json!({ "active": DEFAULT_CONTAINER_ID, "containers": [default_container()] });
    };
    *guard = Some(normalize_container_store(store.clone()));
    let store = guard.as_ref().unwrap();
    let list = store
        .containers
        .iter()
        .map(|c| {
            json!({
                "id": c.id,
                "name": c.name,
                "createdAt": c.created_at,
                "default": c.id == DEFAULT_CONTAINER_ID,
                "userAgent": c.user_agent,
                "timezone": c.timezone,
                "locale": c.locale,
                "cpuCores": c.cpu_cores,
                "deviceMemory": c.device_memory,
                "storageQuotaMb": c.storage_quota_mb,
                "webglVendor": c.webgl_vendor,
                "webglRenderer": c.webgl_renderer,
                "screenWidth": c.screen_width,
                "screenHeight": c.screen_height,
                "devicePixelRatio": c.device_pixel_ratio,
                "screenColorDepth": c.screen_color_depth,
                "canvasNoise": c.canvas_noise,
                "textMetricsNoise": c.text_metrics_noise,
                "audioNoise": c.audio_noise,
                "audioSampleRate": c.audio_sample_rate,
                "mediaCodecProfile": c.media_codec_profile,
                "webglNoise": c.webgl_noise,
                "clientRectsNoise": c.client_rects_noise,
                "platform": c.platform,
                "disableWebRtc": c.disable_web_rtc,
                "maxTouchPoints": c.max_touch_points,
                "doNotTrack": c.do_not_track,
                "pluginsMode": c.plugins_mode,
                "cameraCount": c.camera_count,
                "microphoneCount": c.microphone_count,
                "speakerCount": c.speaker_count,
                "geoLatitude": c.geo_latitude,
                "geoLongitude": c.geo_longitude,
                "geoAccuracy": c.geo_accuracy,
                "batteryLevel": c.battery_level,
                "batteryCharging": c.battery_charging,
                "disableSensors": c.disable_sensors,
                "connectionType": c.connection_type,
                "disableGpu": c.disable_gpu,
                "lanIp": c.lan_ip,
                "webrtcPublicIp": c.webrtc_public_ip,
                "fontProfile": c.font_profile,
                "speechVoices": c.speech_voices,
                "webgpuProfile": c.webgpu_profile,
                "keyboardLayout": c.keyboard_layout,
                "colorScheme": c.color_scheme,
                "reducedMotion": c.reduced_motion,
                "contrast": c.contrast,
                "reducedTransparency": c.reduced_transparency,
                "forcedColors": c.forced_colors,
                "invertedColors": c.inverted_colors,
                "colorGamut": c.color_gamut,
                "dynamicRange": c.dynamic_range,
                "prefersReducedData": c.prefers_reduced_data,
                "notificationPermission": c.notification_permission,
                "cameraPermission": c.camera_permission,
                "microphonePermission": c.microphone_permission,
                "clipboardPermission": c.clipboard_permission,
                "proxy": c.proxy.as_ref().map(|p| json!({
                    "protocol": p.protocol,
                    "host": p.host,
                    "port": p.port,
                    "username": p.username,
                    "hasPassword": p.password.as_deref().is_some_and(|s| !s.is_empty()),
                })),
            })
        })
        .collect::<Vec<_>>();
    json!({ "active": store.active, "containers": list })
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct ProxyExitInfo {
    ip: String,
    location: String,
}

/// 代理检测出口 IP 服务的语言：只接受前端已知五语，其它一律回落中文。
fn normalize_proxy_check_lang(raw: Option<&str>) -> &'static str {
    match raw.map(str::trim).unwrap_or("") {
        "zh-TW" => "zh-TW",
        "en" => "en",
        "ja" => "ja",
        "ko" => "ko",
        _ => "zh-CN",
    }
}

/// 解析出口 IP 检测响应：兼容 ipwho.is（ip/country/region/city/connection.isp）、
/// ipinfo.io（ip/city/region/country/org）与 api.ipify.org（仅 ip）。
fn parse_proxy_exit_info(body: &str) -> Option<ProxyExitInfo> {
    let value: Value = serde_json::from_str(body.trim()).ok()?;
    if value.get("success").and_then(Value::as_bool) == Some(false) {
        return None;
    }
    let ip = value.get("ip").and_then(Value::as_str)?.trim();
    if ip.is_empty() {
        return None;
    }
    let mut parts: Vec<String> = Vec::new();
    let org = value
        .get("org")
        .and_then(Value::as_str)
        .or_else(|| value.pointer("/connection/isp").and_then(Value::as_str))
        .or_else(|| value.pointer("/connection/org").and_then(Value::as_str));
    for raw in [
        value.get("country").and_then(Value::as_str),
        value.get("region").and_then(Value::as_str),
        value.get("city").and_then(Value::as_str),
        org,
    ] {
        if let Some(part) = raw.map(str::trim).filter(|s| !s.is_empty()) {
            if !parts.iter().any(|p| p == part) {
                parts.push(part.to_string());
            }
        }
    }
    Some(ProxyExitInfo {
        ip: ip.to_string(),
        location: parts.join(" · "),
    })
}

/// 解析本次要检测的代理配置：优先用表单当前值；未传密码时，只有主机/端口/账号
/// 与已保存配置一致才复用已存密码，避免把旧密码误发给新节点。
fn resolve_proxy_check_config(
    stored: Option<&DockContainer>,
    proxy_protocol: Option<&str>,
    proxy_host: Option<&str>,
    proxy_port: Option<u16>,
    proxy_username: Option<&str>,
    proxy_password: Option<&str>,
) -> Result<DockProxyConfig, String> {
    let stored_proxy = stored.and_then(|c| c.proxy.as_ref());
    let host_raw = proxy_host.map(str::trim).filter(|s| !s.is_empty());
    let Some(host_raw) = host_raw else {
        return stored_proxy
            .cloned()
            .ok_or_else(|| "尚未配置代理节点，请先填写代理主机和端口".to_string());
    };
    let protocol = match proxy_protocol {
        Some(raw) => normalize_container_proxy_protocol(raw)?,
        None => stored_proxy
            .map(|p| p.protocol.clone())
            .unwrap_or_else(|| "http".to_string()),
    };
    let host = clean_container_proxy_host(host_raw)?;
    let port = proxy_port
        .or_else(|| stored_proxy.map(|p| p.port))
        .ok_or_else(|| "检测代理需要填写端口".to_string())?;
    if port == 0 {
        return Err("代理端口需在 1-65535 之间".to_string());
    }
    let username = match proxy_username {
        Some(raw) => clean_container_proxy_username(raw)?,
        None => stored_proxy.and_then(|p| p.username.clone()),
    };
    let password = match proxy_password {
        Some(raw) => clean_container_proxy_password(raw)?,
        None => stored_proxy
            .filter(|p| p.host == host && p.port == port && p.username == username)
            .and_then(|p| p.password.clone()),
    };
    Ok(DockProxyConfig {
        protocol,
        host,
        port,
        username,
        password,
    })
}

fn build_container_proxy_client(proxy: &DockProxyConfig) -> Result<reqwest::Client, String> {
    let server_arg = proxy.server_arg();
    let mut req_proxy = reqwest::Proxy::all(server_arg.as_str())
        .map_err(|e| format!("代理配置无效：{e}"))?;
    if let Some(user) = proxy.username.as_deref().filter(|s| !s.is_empty()) {
        req_proxy = req_proxy.basic_auth(user, proxy.password.as_deref().unwrap_or(""));
    }
    reqwest::Client::builder()
        .proxy(req_proxy)
        .connect_timeout(Duration::from_secs(4))
        .timeout(Duration::from_secs(7))
        .build()
        .map_err(|e| format!("代理检测客户端初始化失败：{e}"))
}

fn describe_proxy_check_error(err: &reqwest::Error) -> String {
    let lower = err.to_string().to_ascii_lowercase();
    let debug = format!("{err:?}").to_ascii_lowercase();
    if err.is_timeout() {
        "代理检测超时，请检查节点是否可用".to_string()
    } else if debug.contains("407")
        || debug.contains("proxy authentication")
        || debug.contains("authentication required")
        || debug.contains("proxy auth")
    {
        "代理认证失败，请检查账号密码".to_string()
    } else if lower.contains("proxy")
        || lower.contains("socks")
        || debug.contains("proxy")
        || debug.contains("socks")
    {
        "代理节点连接失败，请检查协议、主机、端口与账号密码".to_string()
    } else if err.is_connect() {
        "无法连接代理节点，请检查主机、端口与账号密码".to_string()
    } else {
        format!("代理检测请求失败：{err}")
    }
}

/// 依次尝试多个免费出口 IP 源（都走容器配置的代理），首个成功即返回。
async fn probe_proxy_exit(
    client: &reqwest::Client,
    lang: &str,
) -> Result<ProxyExitInfo, String> {
    let endpoints = [
        (
            "https://ipwho.is",
            format!("https://ipwho.is/?lang={lang}"),
        ),
        ("https://ipinfo.io", "https://ipinfo.io/json".to_string()),
        (
            "https://api.ipify.org",
            "https://api.ipify.org?format=json".to_string(),
        ),
    ];
    let mut first_error: Option<String> = None;
    let mut last_error = String::new();
    for (guard_target, url) in endpoints {
        if let Err(denied) = crate::egress_gate::guard_egress_target(guard_target) {
            last_error = format!("出口门拒绝检测源：{denied}");
            continue;
        }
        match client
            .get(&url)
            .header("Accept", "application/json")
            .header("User-Agent", "IHUI-ProxyCheck/1.0")
            .send()
            .await
        {
            Ok(resp) => {
                if resp.status() == reqwest::StatusCode::PROXY_AUTHENTICATION_REQUIRED {
                    return Err("代理认证失败，请检查账号密码".to_string());
                }
                if !resp.status().is_success() {
                    last_error = format!("出口检测源返回 HTTP {}", resp.status().as_u16());
                    continue;
                }
                match resp.text().await {
                    Ok(body) => match parse_proxy_exit_info(&body) {
                        Some(info) => return Ok(info),
                        None => last_error = "出口检测源返回内容无法解析".to_string(),
                    },
                    Err(e) => {
                        let message = describe_proxy_check_error(&e);
                        first_error.get_or_insert_with(|| message.clone());
                        last_error = message;
                    }
                }
            }
            Err(e) => {
                let message = describe_proxy_check_error(&e);
                if message == "代理认证失败，请检查账号密码" {
                    return Err(message);
                }
                first_error.get_or_insert_with(|| message.clone());
                last_error = message;
            }
        }
    }
    Err(first_error
        .or_else(|| (!last_error.is_empty()).then_some(last_error))
        .unwrap_or_else(|| "代理检测失败，请检查节点配置".to_string()))
}

/// 当前设置的主页(非法/空值回退到内置默认主页)。
fn dock_home() -> String {
    let home = crate::browser_settings::current().home_page;
    if crate::embedded_browser::is_browsable_url(&home) {
        home
    } else {
        DOCK_HOME.to_string()
    }
}

/// 页面加载卡死自愈的"已修过"记账（key = `标签id|URL`）。
/// 同一标签同一 URL 只自动清缓存重载一次：坏站若在"慢"与"重载"之间来回，
/// 无限自愈会变成无限刷新。
static STALL_REPAIRED: OnceLock<Mutex<std::collections::HashSet<String>>> = OnceLock::new();
/// 浏览器标签栏高度（物理像素）。宿位窗口顶部留出这条原生标签栏，
/// 子 WebView2 从它下面开始，避免网页盖住标签。
const NATIVE_TAB_H: i32 = 0;

/// 页面适配只允许走 WebView2 原生 zoom，禁止再对页面根节点写 `style.zoom`。
/// 2026-12-11 真机事故：`body/html` 的 CSS zoom 会让“看到的字符位置”和
/// Chromium 的命中坐标错开（税局登录页点密码框落偏），叠加系统 DPI 与
/// WebView2 自带 zoom 后必现。这里只做旧版本残留清理，不再改任何尺寸。
const FIT_TO_PANEL_SCRIPT: &str = r#"
(function(){
  var d=document.documentElement;
  if(d && d.style && d.style.zoom) d.style.zoom='';
  if(document.body && document.body.style.zoom) document.body.style.zoom='';
  var st=document.getElementById('ihui-hide-scrollbar');
  if(st && st.parentNode) st.parentNode.removeChild(st);
  if(document.body && document.body.style.width) document.body.style.width='';
})();
"#;
#[cfg(target_os = "windows")]
const NATIVE_TAB_CTRL_ID: usize = 0x1D0C;

static DOCK_SEQ: AtomicU64 = AtomicU64::new(0);
/// 主窗最近一次收到的停靠矩形（已含内容区内边距补偿）。主窗 WM_SIZE 时
/// 不等前端 ResizeObserver 回传，直接按新客户区右/下缘重算，页面才会跟手。
#[cfg(target_os = "windows")]
static LAST_DOCK_RECT: Mutex<Option<DockRect>> = Mutex::new(None);
/// 桌面端自己从主 WebView2 DOM 里量出来的**当前可见宿位**。线上旧前端 chunk
/// 可能还在用全局 querySelector 量到隐藏宿位并每 2s 回传错误 x（实测 1536
/// 窗口下报 449，正确是 576，页面左边直接压进左侧 AI 面板 159px）。以这份
/// 实测值为准，旧通道偏离超过 8px 的矩形直接丢弃，不让它把页面拉回去。
static MEASURED_DOCK_RECT: Mutex<Option<DockRect>> = Mutex::new(None);
/// 停靠页右缘相对主窗客户区右缘预留的间距（CSS px）。与工作区卡片 `pr-2`、
/// 底部 `bottom-2` 同为 0.5rem(8px)：右侧和底部保留同一条卡片留白，不贴到窗口边框。
const DOCK_RIGHT_GAP: f64 = 8.0;
/// 实测宿位到主窗客户区右/下缘的间距（CSS px）。窗口尺寸变化时沿用，
/// 页面右/下边始终与工作区容器留同样间距，不贴到窗口边框上。
static DOCK_EDGE_GAP: Mutex<(f64, f64)> = Mutex::new((8.0, 8.0));
/// 工作区当前是否可见。前端量不到可见宿位（工作区被折叠/收起）时置 true，
/// 原生页随即隐藏并且不再被窗口 reflow 重新摆出来；量到有效宿位后恢复。
static DOCK_HIDDEN: AtomicBool = AtomicBool::new(false);
/// 主界面弹层（设置/时间线/菜单等）打开期间，前端要求隐藏原生停靠页。
/// 与 DOCK_HIDDEN 分开：周期性容器实测会清掉 DOCK_HIDDEN，但弹层期间不能再把
/// 子 WebView 顶回前台盖住弹层。
static DOCK_PAGE_HIDDEN: AtomicBool = AtomicBool::new(false);
/// 原生停靠页是否已经拿到过一份可信几何（主 WebView2 实测或前端有效上报）。
/// 建窗瞬间先隐藏宿位，等第一份可信几何回来再揭幕：否则宿位会按默认矩形
/// 先闪一下，再被真实容器矩形拉回去，用户看到的就是"刚打开就漂一下"。
static DOCK_GEOMETRY_TRUSTED: AtomicBool = AtomicBool::new(false);
/// 按站点记忆的用户缩放倍率（千分之一，1000 = 100%，缺省 = 100%）。
/// 真实浏览器按站点而不是全局记倍率：同一站点所有标签共用，切标签/导航/重启都恢复；
/// 不同站点互不影响。`apply_page_zoom` 仍只写 WebView2 原生 zoom，不碰任何 CSS zoom。
/// 旧实现是单个进程内 `USER_ZOOM_MILLI`，所有标签共用且重启归零，本轮收口。
static DOCK_ZOOM_BY_ORIGIN: Mutex<Option<HashMap<String, u32>>> = Mutex::new(None);
const DOCK_ZOOM_FILE_NAME: &str = "dock-zoom.json";
/// 每个子 WebView 上一次已应用的缩放键。旧实现用单个全局 LAST_W，新标签页
/// 与旧标签宽度/倍率相同时会命中缓存而跳过 set_zoom，新标签就停在 100%，
/// 固定宽税局页右侧被裁——这是“重新打开/切标签后样式又窜了”的根因。
static LAST_ZOOM_BY_LABEL: Mutex<Option<HashMap<String, u64>>> = Mutex::new(None);
/// 每个标签最近一次真正下发的 (矩形, 显隐, 宿主 hwnd)。
/// 2026-12-17 对标 Chrome（运行时流畅度）：拖分隔条时前端 ResizeObserver、400ms 实测环、
/// 1.5s 看门狗会把同一份矩形反复送进来。三者都没变就直接返回，不再重复
/// SetWindowSubclass + SetWindowPos(FRAMECHANGED) + CreateRoundRectRgn + set_size + eval。
static LAST_APPLIED_BOUNDS: Mutex<Option<HashMap<String, (DockRect, bool, isize)>>> =
    Mutex::new(None);

/// 直接改过宿位显隐（hide_host / show_only / page_visible）后清掉去重记录，
/// 让下一次 set_bounds_impl 一定重新落位，不会被去重误吞。
fn forget_applied_bounds(id: u64) {
    if let Ok(mut g) = LAST_APPLIED_BOUNDS.lock() {
        if let Some(map) = g.as_mut() {
            map.remove(&tab_label(id));
        }
    }
}

const USER_ZOOM_MIN: f64 = 0.5;
const USER_ZOOM_MAX: f64 = 2.5;
const USER_ZOOM_STEP: f64 = 0.1;

/// 缩放归属键：`协议://主机[:端口]`；非 http/https / 无法解析归到 `about:blank`。
/// 只按站点（origin）记忆，与 Chrome/Edge 的按站点缩放口径一致，不把路径也算进去。
fn zoom_origin_key(url: &str) -> String {
    match Url::parse(url.trim()) {
        Ok(u) if u.scheme() == "http" || u.scheme() == "https" => {
            let host = u.host_str().unwrap_or("").to_ascii_lowercase();
            match u.port() {
                Some(port) => format!("{}://{}:{}", u.scheme(), host, port),
                None => format!("{}://{}", u.scheme(), host),
            }
        }
        _ => "about:blank".to_string(),
    }
}

fn clamp_zoom_milli(milli: u32) -> u32 {
    let min = (USER_ZOOM_MIN * 1000.0).round() as u32;
    let max = (USER_ZOOM_MAX * 1000.0).round() as u32;
    milli.clamp(min, max)
}

fn load_zoom_map_from(path: &Path) -> HashMap<String, u32> {
    let mut out = HashMap::new();
    let Ok(raw) = std::fs::read_to_string(path) else {
        return out;
    };
    let Ok(value) = serde_json::from_str::<Value>(&raw) else {
        return out;
    };
    if let Some(obj) = value.as_object() {
        for (origin, milli) in obj {
            if let Some(n) = milli.as_u64() {
                if n >= 100 {
                    out.insert(origin.clone(), clamp_zoom_milli(n as u32));
                }
            }
        }
    }
    out
}

fn zoom_map_path(app: &AppHandle) -> Option<PathBuf> {
    browser_data_dir(app).map(|dir| dir.join(DOCK_ZOOM_FILE_NAME))
}

fn ensure_zoom_map_loaded(app: &AppHandle) {
    let mut guard = DOCK_ZOOM_BY_ORIGIN.lock().unwrap_or_else(|e| e.into_inner());
    if guard.is_none() {
        let loaded = zoom_map_path(app)
            .map(|p| load_zoom_map_from(&p))
            .unwrap_or_default();
        *guard = Some(loaded);
    }
}

fn save_zoom_map(app: &AppHandle) {
    let snapshot = {
        let guard = DOCK_ZOOM_BY_ORIGIN.lock().unwrap_or_else(|e| e.into_inner());
        guard.clone().unwrap_or_default()
    };
    let Some(path) = zoom_map_path(app) else {
        return;
    };
    let obj: serde_json::Map<String, Value> = snapshot
        .into_iter()
        .map(|(k, v)| (k, Value::from(v)))
        .collect();
    match serde_json::to_vec_pretty(&Value::Object(obj)) {
        Ok(bytes) => {
            if let Err(e) = std::fs::write(&path, bytes) {
                log::warn!("[embedded-browser-dock] 保存按站点缩放失败: {e}");
            }
        }
        Err(e) => log::warn!("[embedded-browser-dock] 序列化按站点缩放失败: {e}"),
    }
}

fn origin_zoom_milli(origin: &str) -> u32 {
    let guard = DOCK_ZOOM_BY_ORIGIN.lock().unwrap_or_else(|e| e.into_inner());
    guard
        .as_ref()
        .and_then(|m| m.get(origin).copied())
        .unwrap_or(1000)
}

fn origin_zoom_factor(origin: &str) -> f64 {
    origin_zoom_milli(origin) as f64 / 1000.0
}

fn set_origin_zoom_milli(app: &AppHandle, origin: &str, milli: u32) -> f64 {
    let clamped = clamp_zoom_milli(milli);
    {
        let mut guard = DOCK_ZOOM_BY_ORIGIN.lock().unwrap_or_else(|e| e.into_inner());
        let map = guard.get_or_insert_with(HashMap::new);
        if clamped == 1000 {
            map.remove(origin);
        } else {
            map.insert(origin.to_string(), clamped);
        }
    }
    save_zoom_map(app);
    clamped as f64 / 1000.0
}
/// 页面底部两个圆角的半径（CSS px），由前端按工作区承载面自身的圆角实测回传；
/// 原生侧落位时按当前缩放换算成物理像素裁剪宿主，保证与工作区圆角一致。
/// 初始值取工作区内容区的实测圆角 8：线上旧前端还没开始回传 radius 的那几秒，
/// 页面底部也不会突然变直角。
static DOCK_CORNER_RADIUS: Mutex<f64> = Mutex::new(8.0);
/// 前端最近一次上报的原始矩形（未换算、未夹取）。校准脚本量出真实内容区后，
/// 用它反推「上报 → 真实边界」的偏差。
static LAST_REPORTED: Mutex<Option<DockRect>> = Mutex::new(None);
/// 页内实测环最近一次有效落位的时间戳。
/// 只有一个权威源：实测环活着的时候，前端 `embedded_browser_dock_bounds` 的上报
/// 只记录不落位——两套测量各写各的，页面就会在两个矩形之间来回跳（用户看到的"漂移"）。
static LAST_MEASURED_AT: Mutex<Option<std::time::Instant>> = Mutex::new(None);
/// 实测环超过这个时长没回来，才允许前端上报接手（页面重载/注入失败时的兜底）。
const MEASURED_FRESH: std::time::Duration = std::time::Duration::from_millis(2500);
/// 「权威宿位」info 日志的节流时间戳（2026-12-17 对标 Chrome）：拖分隔条时实测按帧到达，
/// 每帧一条 info 会被日志插件同时写文件并转发到主 WebView 控制台 —— 拖拽本身就被日志拖抖。
/// 限速 1 条/秒，静止后的常规落位照记。
static LAST_AUTHORITY_LOG_AT: Mutex<Option<std::time::Instant>> = Mutex::new(None);
/// 上报矩形到工作区真实内容区的偏差（左 / 上 / 宽 / 高，CSS px）。
/// 由主 WebView2 的 DOM 实测校准一次得出，之后所有上报都按这个偏差换算；
/// 校准前也不套用任何固定布局常量，页面就按前端给的原值落位。
static DOCK_CALIB: Mutex<Option<(f64, f64, f64, f64)>> = Mutex::new(None);
/// 校准脚本：从主界面 DOM 量出工作区内容区的真实矩形（去掉内外边距与边框），
/// 连同底部圆角一起回传给原生侧，一次性把「前端上报」和「真实边界」对齐。
#[allow(dead_code)]
const DOCK_CALIB_SCRIPT: &str = r#"
(function(){
  try{
    var el=document.querySelector('[data-testid="web-work-panel"]');
    if(!el) return;
    var er=el.getBoundingClientRect();
    function n(v){var f=parseFloat(v);return (f===f&&isFinite(f))?f:0;}
    var host=null, ha=0;
    (function walk(node, depth){
      if(depth>3||!node.children) return;
      for(var i=0;i<node.children.length;i++){
        var ch=node.children[i];
        if(!ch||!ch.getBoundingClientRect) continue;
        var rr=ch.getBoundingClientRect();
        if(rr.width>=er.width*0.85 && rr.height>=er.height*0.3 && rr.top>=er.top+8){
          var a=rr.width*rr.height;
          if(a>ha){ha=a;host=ch;}
        }
        walk(ch, depth+1);
      }
    })(el, 0);
    if(!host) return;
    var r=host.getBoundingClientRect();
    var cs=getComputedStyle(host);
    var pl=n(cs.paddingLeft), pr=n(cs.paddingRight), pt=n(cs.paddingTop), pb=n(cs.paddingBottom);
    var bl=n(cs.borderLeftWidth), br=n(cs.borderRightWidth), bt=n(cs.borderTopWidth), bb=n(cs.borderBottomWidth);
    var x=r.left+bl+pl, y=r.top+bt+pt;
    var w=r.width-bl-br-pl-pr, h=r.height-bt-bb-pt-pb;
    if(w<80||h<80) return;
    var rad=n(cs.borderBottomLeftRadius);
    if(!(rad>=0&&rad<=40)) rad=8;
    window.__TAURI_INTERNALS__.invoke('embedded_browser_dock_measured',{x:x,y:y,width:w,height:h,radius:rad,dock:true});
  }catch(e){}
})();
"#;
/// 每个 webview（停靠标签/隐藏保活窗）已处理过的税局快照时间（key = webview label）。
/// 按 webview 分别记账而不是全局布尔：不同标签各自有独立的渲染器内存，但共享
/// dock-profile 的 Cookie 罐；同一份快照在同一 webview 只补种一次，防止无效票
/// 导致无限 reload；号池/本地快照更新（savedAt 变大）后自动重新补种。
static ETAX_SEEDED: Mutex<Option<HashMap<String, i64>>> = Mutex::new(None);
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
    #[serde(default)]
    favicon: String,
    #[serde(default)]
    muted: bool,
    #[serde(default)]
    pinned: bool,
    /// 后台休眠中：webview 已释放，只保留标签元数据；点击/切换时按原 URL 重建页面。
    #[serde(default)]
    discarded: bool,
    /// 所属身份容器（独立数据目录）；默认 `default`。
    #[serde(default = "default_container_id")]
    container: String,
    /// 后台保活专用标签(店铺账号自动登录/续期)：不占用户标签位、不回收、不显示在标签条，
    /// 用户主动点开时由 switch_tab 提升为普通标签。
    #[serde(default)]
    background: bool,
}

fn default_container_id() -> String {
    DEFAULT_CONTAINER_ID.to_string()
}

#[derive(Default)]
struct DockState {
    next_id: u64,
    open: bool,
    picked: bool,
    rect: Option<DockRect>,
    tabs: Vec<DockTab>,
    active: Option<u64>,
    /// 每个标签最后一次处于前台/发生交互的时间戳（毫秒）：后台闲置休眠只按它算。
    last_used_ms: HashMap<u64, u64>,
    /// 当前进程创建过的全部宿位窗口 id。`tabs` 只记成功 add_child 的标签；
    /// 建窗成功、add_child 失败的半成品不会进 tabs，如果只按 tabs 收尾，
    /// 它就会永远留在最上层，把已有真页面整块盖黑（用户反复看到的"黑屏/重复停靠窗"）。
    hosts: Vec<u64>,
    /// 弹窗式新窗口：`(url, opener 标签 id)`。前端调 new_tab 时按 url 认领。
    ///
    /// 2026-12-14 立（根治"政务/银行 SSO 登录成功却回到未登录"）：多合一登录页靠
    /// `window.opener.postMessage(code)` 把授权码交回发起页；停靠标签是**独立顶层
    /// webview**，`window.opener` 天生是 null，消息发给了空气，主标签拿不到 code，
    /// 于是 SSO 侧明明登录成功、业务侧永远未登录。这里记下谁是 opener，
    /// 在新标签里注入代理 opener，把消息/导航转回发起标签（真实弹窗语义）。
    pending_openers: Vec<(String, u64)>,
    /// 已建立的 opener 关系：子标签 -> 发起标签。
    openers: HashMap<u64, u64>,
    /// 子标签 -> 父页给它的窗口 key（父页按 key 找到自己那个假子窗对象）。
    child_keys: HashMap<u64, String>,
    /// 每个标签当前注册的容器全帧指纹脚本 id（WebView2 AddScriptToExecuteOnDocumentCreated）。
    fp_scripts: HashMap<u64, String>,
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

fn track_host(app: &AppHandle, id: u64) {
    let mut s = state(app);
    if !s.hosts.contains(&id) {
        s.hosts.push(id);
    }
}

fn untrack_host(app: &AppHandle, id: u64) {
    let mut s = state(app);
    s.hosts.retain(|h| *h != id);
}

fn hide_host(app: &AppHandle, id: u64) {
    if let Some(host) = app.get_window(&host_label(id)) {
        let _ = host.hide();
    }
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        let _ = wv.hide();
    }
    // 直接隐藏过 => 落位去重记录作废，下一次 set_bounds_impl 才会把宿位重新摆出来。
    forget_applied_bounds(id);
}

/// 先隐藏再关闭：Tauri 的 close 是异步投递，关闭落地前空壳仍可能在最上层。
/// 隐藏后立刻从总账摘除，后续 sweep 不会再把它当活宿主。
fn close_host(app: &AppHandle, id: u64) {
    hide_host(app, id);
    if let Some(host) = app.get_window(&host_label(id)) {
        let _ = host.close();
    }
    untrack_host(app, id);
    // 子 webview 关闭（关标签、闲置休眠、暂挂写资料库）后 CDP 覆盖随之失效，
    // 必须同步忘掉该标签的模拟状态，避免下次展示 get 时谎报仍在生效。
    forget_tab_emulation(id);
}

/// 收掉所有"不在 tabs 里"的宿位。建窗成功但 add_child 失败的半成品、
/// 已被 close_tab 摘掉的旧宿主，都必须在这里先隐藏再关闭，绝不能留在最上层。
fn sweep_orphan_hosts(app: &AppHandle, keep: Option<u64>) {
    let (hosts, tab_ids) = {
        let s = state(app);
        (s.hosts.clone(), s.tabs.iter().map(|t| t.id).collect::<Vec<_>>())
    };
    for id in hosts {
        if Some(id) == keep || tab_ids.contains(&id) {
            continue;
        }
        close_host(app, id);
    }
}

fn hide_all_hosts(app: &AppHandle) {
    let hosts = {
        let s = state(app);
        s.hosts.clone()
    };
    for id in hosts {
        hide_host(app, id);
    }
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
        if let (Ok(size), Ok(scale)) = (win.outer_size(), win.scale_factor()) {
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
        if let (Ok(size), Ok(scale)) = (win.outer_size(), win.scale_factor()) {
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

#[cfg(target_os = "windows")]
fn clamp_to_main_client(app: &AppHandle, rect: DockRect) -> DockRect {
    let Ok(main) = in_window(app) else { return rect };
    let Ok(scale) = main.scale_factor() else {
        return rect;
    };
    if scale <= 0.0 {
        return rect;
    }
    // 上限必须是**客户区**尺寸：主窗四周还有一圈非客户区（实测左 11px、上 2px），
    // 用外框宽高当上限，页面右/下就永远差这一圈，看起来就是"到不了边"。
    let Ok(hwnd) = main.hwnd() else { return rect };
    let mut client = Default::default();
    if unsafe { GetClientRect(hwnd, &mut client) }.is_err() {
        return rect;
    }
    let main_w = client.right as f64 / scale;
    let main_h = client.bottom as f64 / scale;
    if main_w < 80.0 || main_h < 80.0 {
        return rect;
    }
    let x = rect.x.max(0.0);
    let y = rect.y.max(0.0);
    // 右缘/下缘都收到客户区内侧同一条预留间距(DOCK_RIGHT_GAP 8px)，与工作区
    // 卡片 `pr-2`/`bottom-2` 一致。只信上报矩形会在旧 chunk 或测量瞬时把页面
    // 顶到窗口边框，这里做最后一道硬约束，任何窗口尺寸下都保留 8px。
    let right_limit = main_w - DOCK_RIGHT_GAP;
    let bottom_limit = main_h - DOCK_RIGHT_GAP;
    DockRect {
        x,
        y,
        width: rect.width.min((right_limit - x).max(80.0)),
        height: rect.height.min((bottom_limit - y).max(80.0)),
    }
}

#[cfg(not(target_os = "windows"))]
fn clamp_to_main_client(_app: &AppHandle, rect: DockRect) -> DockRect {
    rect
}

/// 所有站点保持 100% 原生视口,只叠加用户 Ctrl+/- 倍率。
///
/// 2026-12-12 根治(税局登录“各种请求失败”):此前对 chinatax.gov.cn 按
/// `rect.width / 1280` 强制缩放。停靠面板 882 宽时倍率 0.689,页面里出现
/// `innerWidth=1281 > outerWidth=883`、`devicePixelRatio=0.861` 这种真实浏览器
/// 不可能出现的组合,税局 WAF 环境检测直接判定异常,登录/二维码/滑块接口返回
/// 412、400 或“请求失败”。税局页面本身能响应式收缩,不再按 1280 强制缩放。
/// 返回本次是否真的下发了倍率（没变 = false）。
fn apply_page_zoom(wv: &Webview, url: &str, rect: &DockRect) -> bool {
    let is_tax = url.contains("chinatax.gov.cn");
    let base_zoom = 1.0;
    // 用户缩放与停靠适配相乘：税局页先按面板宽度缩到能整列显示，再叠加
    // Ctrl+/- 的站点倍率；普通站点 base=1，只受该站点自己的倍率影响。
    let origin = zoom_origin_key(url);
    let user_zoom = origin_zoom_factor(&origin);
    let page_zoom = (base_zoom * user_zoom).clamp(0.25, 3.0);
    // 2026-12-17 对标 Chrome：缓存按「标签 → 实际下发的倍率」记。
    // 旧键把宽度也掺进去，宽度一变化（拖分隔条）就当成新倍率，每一帧都重发一次
    // set_zoom(1.0)（跨进程调用）。新标签查不到记录自然照发，不会漏。
    let key = page_zoom.to_bits();
    {
        let mut guard = LAST_ZOOM_BY_LABEL.lock().unwrap_or_else(|e| e.into_inner());
        let map = guard.get_or_insert_with(HashMap::new);
        if map.get(wv.label()) == Some(&key) {
            return false;
        }
        map.insert(wv.label().to_string(), key);
    }
    log::info!(
        "[zoom] url={} rect={:.1} is_tax={} base={:.3} user={:.3} zoom={:.3}",
        url,
        rect.width,
        is_tax,
        base_zoom,
        user_zoom,
        page_zoom
    );
    let _ = wv.set_zoom(page_zoom);
    true
}


fn set_bounds(app: &AppHandle, id: u64, rect: DockRect) {
    // 2026-12-10 立（"拖分隔条/缩放窗口，网页不跟着变"）：旧实现把调用方给的
    // 矩形**丢掉**，改从主 WebView2 注入 JS 再量一次，等于把"跟随尺寸"绑在一条
    // eval→invoke 回调的异步链上。那条链只要有一次没回来（主线程忙、注入被拦），
    // 页面就永远停在打开瞬间的尺寸，之后所有 ResizeObserver 都被静默丢弃。
    // 现在前端直接量内容区（ResizeObserver 实时触发）并带圆角回传，这里只落位。
    //
    // 落位（SetWindowPos / webview.set_size / set_zoom / eval）都是只有主线程能做的
    // 调用；这个函数在 async 命令与事件回调里都会被调到（那时不在主线程），
    // 直接调就会「跨线程等主线程」，一旦主线程也在等某个锁就是整个进程卡死。
    // 统一投递到主线程（投递不阻塞），任何线程调都安全。
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || set_bounds_impl(&handle, id, rect, false));
}

/// 由主 WebView2 实测出的页面视口（面板外框 + 工具栏下沿）已经是最终边界，
/// 这里只做落位，不再叠加任何布局常量。
fn set_bounds_exact(app: &AppHandle, id: u64, rect: DockRect, _extend_to_window: bool) {
    set_bounds_impl(app, id, rect, false);
}

fn set_bounds_impl(app: &AppHandle, id: u64, rect: DockRect, _extend_to_window: bool) {
    // 折叠隐藏期间也要落位，只是不显示页面（place_host 按 DOCK_HIDDEN 决定 show）。
    // 否则折叠时前端的一次上报会把位置和尺寸丢掉，展开后页面停在创建窗口时的默认矩形上。
    // 页面 = 工作区容器的边框盒，逐像素跟随，不改一个数：
    // 不左移、也不按窗口客户区右/下缘外扩。容器多大页面就多大，窗口缩放时前端
    // 重量一次、这里原样落位，WebView2 跟着 set_size ⇒ 页面真正重排。
    // （2026-12-10 用户口径："网页页面嵌在这个容器内，大小一致"）
    let mut rect = clamp_to_main_client(app, rect);
    // 页面只占工作区容器自己的可见外框：右侧、底部与容器留同样的间距，
    // 与左侧 AI 面板上下 8px 间距一致，不再外扩到窗口边框。
    #[cfg(target_os = "windows")]
    if let Ok(mut last) = LAST_DOCK_RECT.lock() {
        *last = Some(rect);
    }
    // 只有当前活动标签允许显示：apply_rect_to_all 会遍历全部标签，非活动标签
    // 也摆到同一矩形并 SWP_SHOWWINDOW 的话，谁最后落位谁盖住别人（"样式又窜了"）。
    let active = {
        let s = state(app);
        s.active == Some(id)
    };
    let show = active
        && !DOCK_HIDDEN.load(Ordering::SeqCst)
        && !DOCK_PAGE_HIDDEN.load(Ordering::SeqCst)
        && DOCK_GEOMETRY_TRUSTED.load(Ordering::SeqCst);
    // 弹层只隐藏宿主窗，子 WebView 自身保持“可见”，否则 Chromium 会把页面
    // 当后台页节流，AI 在弹层打开期间回放会每一步卡 5 秒。
    let wv_show = active
        && !DOCK_HIDDEN.load(Ordering::SeqCst)
        && DOCK_GEOMETRY_TRUSTED.load(Ordering::SeqCst);
    // 2026-12-17 对标 Chrome（运行时流畅度）：同一份 (矩形, 显隐, 宿主) 已经在位就什么都不做。
    // 此前每一次上报都要 SetWindowPos(FRAMECHANGED) + 重建圆角 Region + set_size + eval 一遍。
    #[cfg(target_os = "windows")]
    {
        let hwnd_key = app
            .get_window(&host_label(id))
            .and_then(|h| h.hwnd().ok())
            .map(|h| h.0 as isize)
            .unwrap_or(0);
        let mut guard = LAST_APPLIED_BOUNDS.lock().unwrap_or_else(|e| e.into_inner());
        let map = guard.get_or_insert_with(HashMap::new);
        let label = tab_label(id);
        if let Some((prev, prev_show, prev_hwnd)) = map.get(&label) {
            if *prev_show == show
                && *prev_hwnd == hwnd_key
                && (prev.x - rect.x).abs() <= 0.5
                && (prev.y - rect.y).abs() <= 0.5
                && (prev.width - rect.width).abs() <= 0.5
                && (prev.height - rect.height).abs() <= 0.5
            {
                return;
            }
        }
        map.insert(label, (rect, show, hwnd_key));
    }
    if let Some(host) = app.get_window(&host_label(id)) {
        place_host(app, &host, rect, show);
    }
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        // 活动标签在可信几何到达后要显式 show：create/show_only 阶段为了防闪
        // 先把 webview 藏过，若这里只摆宿位不显页面，宿主可见但内容仍是空白。
        if wv_show {
            let _ = wv.show();
        } else {
            let _ = wv.hide();
        }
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
        if active {
            schedule_dock_screen_cdp_sync(app, id);
        }
        let url = {
            let s = state(app);
            s.tabs
                .iter()
                .find(|t| t.id == id)
                .map(|t| t.url.clone())
                .unwrap_or_default()
        };
        let zoom_changed = apply_page_zoom(&wv, &url, &rect);
        // 税局交给 WebView2 的 zoom；其他站点才叠前端 FIT（只清理旧版 CSS zoom 残留）。
        // 2026-12-17 对标 Chrome：只在倍率真的变了时才往页面里 eval 一次 ——
        // 此前拖分隔条每帧都 eval，等于每帧往页面里插一段同步脚本。首次落位与
        // on_page_load 各跑一次，清理语义不变。
        if zoom_changed && !url.contains("chinatax.gov.cn") {
            let _ = wv.eval(FIT_TO_PANEL_SCRIPT);
        }
    }
    schedule_native_tabstrip(app);
}

/// 宿位是主窗的**真子窗口**（WS_CHILD），不是 owner 顶层窗。
/// owner 窗虽然能浮在主 WebView2 上方，但它不参与主窗裁剪：主窗一拖、面板一窄，
/// 页面就会露到工作区外面，或者被当成独立窗。改成 child 后由 Windows 统一裁剪，
/// 主窗最小化/移动/关闭时自动跟随，任务栏里也不会多出一个窗口。
#[cfg(target_os = "windows")]
const DOCK_NC_SUBCLASS_ID: usize = 0xD0CC;

/// 宿主窗口的 WM_NCCALCSIZE 一律返回 0：客户区 = 整个窗口矩形。
/// 否则 DWM 会给它留一圈非客户区（实测左 11px、上 2px），WebView2 只能画在
/// 客户区里，页面就永远比容器小一圈，右/下露出卡片底色（用户反复说的"黑边"）。
#[cfg(target_os = "windows")]
unsafe extern "system" fn dock_nc_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _ref: usize,
) -> LRESULT {
    if msg == WM_NCCALCSIZE && wparam.0 != 0 {
        return LRESULT(0);
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

/// 把停靠宿主窗当主窗客户区的子控件摆位：去边框、改 style、再按 rect 落位。
#[cfg(target_os = "windows")]
fn place_host(app: &AppHandle, host: &tauri::Window, rect: DockRect, show: bool) {
    let Ok(main) = in_window(app) else { return };
    let (Ok(main_hwnd), Ok(host_hwnd), Ok(scale)) =
        (main.hwnd(), host.hwnd(), main.scale_factor())
    else {
        return;
    };
    if scale <= 0.0 {
        return;
    }
    // 首次把 owner 顶层窗改成 WS_CHILD。SetParent 本身不改样式，必须同时
    // 去掉 POPUP/CAPTION/THICKFRAME 并补 WS_CHILD，否则 Windows 仍按顶层窗排版。
    unsafe {
        if GetParent(host_hwnd).ok() != Some(main_hwnd) {
            let style = GetWindowLongPtrW(host_hwnd, GWL_STYLE) as u32;
            let child_style = (style | WS_CHILD.0)
                & !(WS_POPUP.0
                    | WS_CAPTION.0
                    | WS_THICKFRAME.0
                    | WS_MINIMIZEBOX.0
                    | WS_MAXIMIZEBOX.0
                    | WS_SYSMENU.0);
            let _ = SetParent(host_hwnd, Some(main_hwnd));
            let _ = SetWindowLongPtrW(host_hwnd, GWL_STYLE, child_style as isize);
            let _ = SetWindowPos(
                host_hwnd,
                None,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED | SWP_NOACTIVATE,
            );
        }
    }
    // 客户区必须是整个窗口矩形：DWM 默认给宿主窗留的非客户区会让页面比容器
    // 少一圈（实测右 11px、下 13px），露出的就是工作区卡片底色。
    unsafe {
        let _ = SetWindowSubclass(host_hwnd, Some(dock_nc_proc), DOCK_NC_SUBCLASS_ID, 0);
        let _ = SetWindowPos(
            host_hwnd,
            None,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED | SWP_NOACTIVATE,
        );
    }
    // 宿主是 Tauri 的 Window，即使去掉 CAPTION/THICKFRAME，仍保留一圈
    // 不可见非客户区（实测左 9px、上 1px）。WebView2 子窗只能画在客户区里，
    // 若直接把外框对齐面板，页面会从客户区原点开始，左/上各缩一圈。
    // 这里量出真实客户区相对外框的偏移/总边框，把宿主外框反向补偿，
    // 让客户区（也就是网页可视区）严格落在 rect 上。
    let mut wr = Default::default();
    let mut cr = Default::default();
    let mut origin = POINT { x: 0, y: 0 };
    let _ = unsafe { GetWindowRect(host_hwnd, &mut wr) };
    let _ = unsafe { GetClientRect(host_hwnd, &mut cr) };
    let _ = unsafe { ClientToScreen(host_hwnd, &mut origin) };
    let frame_left = origin.x - wr.left;
    let frame_top = origin.y - wr.top;
    let frame_w = (wr.right - wr.left) - cr.right;
    let frame_h = (wr.bottom - wr.top) - cr.bottom;
    let x = (rect.x * scale).round() as i32 - frame_left;
    let y = (rect.y * scale).round() as i32 - frame_top;
    let w = (rect.width * scale).round().max(1.0) as i32 + frame_w;
    let h = (rect.height * scale).round().max(1.0) as i32 + frame_h;
    // 子窗的外框也不能越过主窗可见外沿，否则 WebView2 的合成面会画到任务栏上。
    // 注意这里要用主窗 outer 宽高、扣掉主窗客户区原点偏移，而不是 inner_size：
    // 用户看到的工作区右缘是窗口外沿，客户区右侧还有一圈非客户区。
    let mut main_window = Default::default();
    let mut main_client_origin = POINT { x: 0, y: 0 };
    let (cw, ch) = if unsafe { GetWindowRect(main_hwnd, &mut main_window) }.is_ok()
        && unsafe { ClientToScreen(main_hwnd, &mut main_client_origin) }.as_bool()
    {
        (
            (main_window.right - main_window.left) - (main_client_origin.x - main_window.left),
            (main_window.bottom - main_window.top) - (main_client_origin.y - main_window.top),
        )
    } else {
        (i32::MAX, i32::MAX)
    };
    let x = x.max(0);
    let y = y.max(0);
    // 主窗最小化时 GetWindowRect/ClientToScreen 读到的是最小化伪矩形，按它裁剪会把
    // 宿主压成 1px 小窗，之后新建的 WebView2 控制器还会直接失败；此时保留原矩形。
    let minimized = unsafe { IsIconic(main_hwnd).as_bool() };
    let (w, h) = if minimized {
        (w, h)
    } else {
        (w.min((cw - x).max(1)), h.min((ch - y).max(1)))
    };
    // child 坐标就是主窗客户区坐标，不能再加 ClientToScreen 的屏幕原点。
    if !show {
        let _ = host.hide();
    }
    unsafe {
        let flags = if show {
            SWP_NOACTIVATE | SWP_SHOWWINDOW
        } else {
            SWP_NOACTIVATE
        };
        let _ = SetWindowPos(
            host_hwnd,
            Some(HWND_TOP),
            x,
            y,
            w,
            h,
            flags,
        );
        // 圆角必须和工作区卡片（rounded-xl，12px）同心，不能各自算一套：
        // 前端有实测值就用实测值，没有（旧前端）就按卡片默认 12px。
        let css_radius = DOCK_CORNER_RADIUS
            .lock()
            .map(|r| if *r > 0.0 { *r } else { 12.0 })
            .unwrap_or(12.0);
        let radius = (css_radius * scale).round().max(2.0) as i32;
        let mut client = Default::default();
        let _ = GetClientRect(host_hwnd, &mut client);
        let (cw, ch) = (client.right, client.bottom);
        if cw > radius * 2 && ch > radius * 2 {
            // 上沿（地址栏下）直角；底部两个角与卡片圆弧完全重合（左右对称），
            // 页面四周不再外扩到窗口边，所以角上不会露出一块方形色块。
            let full = CreateRoundRectRgn(0, 0, cw + 1, ch + 1, radius * 2, radius * 2);
            let top = CreateRectRgn(0, 0, cw + 1, ch - radius);
            let _ = CombineRgn(Some(full), Some(full), Some(top), RGN_OR);
            let _ = DeleteObject(HGDIOBJ::from(top));
            let _ = SetWindowRgn(host_hwnd, Some(full), true);
        } else {
            let _ = SetWindowRgn(host_hwnd, None, true);
        }
    }
    if show {
        let _ = host.show();
    }
}

/// 最近一次真正发过主窗测量的时刻（reflow_for_main_resize 的合并窗口起点）。
#[cfg(target_os = "windows")]
static REFLOW_LAST: Mutex<Option<std::time::Instant>> = Mutex::new(None);
/// 合并窗口内是否已经排了一次尾随补量：拖动窗口一帧能来好几次 Resize，
/// 只留「首帧立即量 + 窗口结束后补一枪」。
#[cfg(target_os = "windows")]
static REFLOW_TRAILING: AtomicBool = AtomicBool::new(false);

/// 主窗尺寸变化时**重新量容器**，不按“客户区右/下缘”把页面强行拉成窗口宽。
/// 由 lib.rs 的 `WindowEvent::Resized`（主线程）调用。
/// 旧实现 rect.width = client.right - x 会让页面宽度恒等于窗口宽：窗口一缩，
/// WebView2 只是被裁掉、内容不重排；窗口一放，页面又溢出容器到窗口边——
/// 这就是用户反复看到的“页面不跟着工作区变、右侧底部越界”。容器宽高由前端
/// DOM 决定，缩放后立刻让前端重量一次，按真实容器落位。
///
/// 2026-12-17 对标 Chrome（运行时流畅度）：拖动/缩放窗口时 WM_SIZE 每帧都来，
/// 此前每一帧都往主 WebView2 eval 一次测量（强制布局 + 一串跨进程落位）。这里按
/// 90ms 合并：首帧立即量，窗口内后续事件只挂一个尾随补量，松手后的最终尺寸仍落位。
#[cfg(target_os = "windows")]
pub fn reflow_for_main_resize(app: &AppHandle) {
    {
        let mut last = REFLOW_LAST.lock().unwrap_or_else(|e| e.into_inner());
        let now = std::time::Instant::now();
        if let Some(t) = *last {
            if now.duration_since(t) < Duration::from_millis(90) {
                if !REFLOW_TRAILING.swap(true, Ordering::AcqRel) {
                    let handle = app.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(90));
                        if let Ok(mut l) = REFLOW_LAST.lock() {
                            *l = Some(std::time::Instant::now());
                        }
                        // 先清标记再量：这期间新来的 Resize 会看到窗口空而立刻发下一轮。
                        REFLOW_TRAILING.store(false, Ordering::Release);
                        measure_dock_from_frontend(&handle);
                    });
                }
                return;
            }
        }
        *last = Some(now);
    }
    measure_dock_from_frontend(app);
}

/// 直接从主 WebView2 的 DOM 里量「当前真正可见」的 `[data-ihui-dock-host]`，
/// 走独立命令 `embedded_browser_dock_measured` 回填。旧生产 chunk 的
/// 2s 轮询可能选中隐藏宿位、报出错误 x；这份实测值用于压住它。
/// 停靠区实测脚本：定义 `__ihuiDockMeasure`，挂 ResizeObserver（事件驱动）+ 1000ms 兜底环。
///
/// 2026-12-17 对标 Chrome（运行时流畅度）：此前的 `measure_dock_from_frontend` 每次调用都
/// 把整段（≈9KB）重新 eval 一遍，还顺带 clearInterval 重建 400ms 定时环 —— 主窗 Resize
/// 每帧一次、看门狗每 1.5s 一次、文档就绪再补两次，等于主界面一直在重打脚本 + 重排。
/// 脚本只该装一次：页面里已有 `__ihuiDockMeasure` 时只轻触发一次测量，不再重打、不重建定时环。
/// 测量触发改成宿位尺寸一变就按帧派发（ResizeObserver + rAF），拖分隔条/拉窗口即时跟手。
#[cfg(target_os = "windows")]
const DOCK_MEASURE_JS: &str = r#"
(function () {
  __ihuiDockMeasure = function () {
  try {
    var styleId = 'ihui-dock-zero-padding';
    var style = document.getElementById(styleId);
    if (!style) {
      style = document.createElement('style');
      style.id = styleId;
      style.textContent = '.work-panel-content:has([data-ihui-dock-host]){position:relative!important;padding:0!important;border-radius:12px!important;overflow:hidden!important;}.ihui-dock-corner-mask{position:absolute!important;inset:0!important;pointer-events:none!important;z-index:20!important;background:radial-gradient(circle at 0 0,transparent 11px,var(--ihui-dock-mask,#17171a) 11.5px) top left/12px 12px no-repeat,radial-gradient(circle at 100% 0,transparent 11px,var(--ihui-dock-mask,#17171a) 11.5px) top right/12px 12px no-repeat,radial-gradient(circle at 0 100%,transparent 11px,var(--ihui-dock-mask,#17171a) 11.5px) bottom left/12px 12px no-repeat,radial-gradient(circle at 100% 100%,transparent 11px,var(--ihui-dock-mask,#17171a) 11.5px) bottom right/12px 12px no-repeat!important;}[data-ihui-dock-host]{width:100%!important;height:100%!important;}';
      (document.head || document.documentElement).appendChild(style);
    }
    var shellStyle = document.getElementById('ihui-shell-hide-scrollbar');
    if (!shellStyle) {
      shellStyle = document.createElement('style');
      shellStyle.id = 'ihui-shell-hide-scrollbar';
      shellStyle.textContent = '*::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}*{scrollbar-width:none!important;-ms-overflow-style:none!important;}html,body,#__next{overflow:hidden!important;}';
      (document.head || document.documentElement).appendChild(shellStyle);
    }
    // 2026-12-17 对标 Chrome（空闲零唤醒）：隐藏态 / 几何没变时不再每 400ms 打一次 IPC。
    // 同一结论 1.2s 内只上报一次（原生侧 MEASURED_FRESH=2.5s 的新鲜窗口仍然保得住）；
    // 调试明细（两次 elementFromPoint + ai-panel 矩形 + 拼串）只在真需要时由 devtools 看，
    // 实测环里不再逐拍做 —— 那是每 400ms 的额外命中测试 + 强制布局。
    var report = function (payload, sig) {
      if (!window.__TAURI_INTERNALS__ || !window.__TAURI_INTERNALS__.invoke) return;
      var now = Date.now();
      if (__ihuiDockSig === sig && now - (__ihuiDockSentAt || 0) < 1200) return;
      __ihuiDockSig = sig;
      __ihuiDockSentAt = now;
      try {
        window.__TAURI_INTERNALS__.invoke('embedded_browser_dock_measured', payload).catch(function () {});
      } catch (e) {}
    };
    var reportHidden = function () {
      report({ x: 0, y: 0, width: 0, height: 0, dock: false }, 'h');
    };
    // 2026-12-17 对标 Chrome（隐藏零唤醒）：窗口最小化/托盘（document.hidden）时不做任何
    // DOM 读取与几何计算，只维持隐藏上报（同结论 1.2s 去重），回到前台立即恢复实测。
    if (document.hidden) { reportHidden(); return; }
    // 没有宿位（面板收起 / 不是停靠浏览器）：一次 querySelector 判空就返回，
    // 不再 slice 整份 NodeList、也不再逐个量矩形。
    if (!document.querySelector('[data-ihui-dock-host]')) { reportHidden(); return; }
    var hosts = Array.prototype.slice.call(document.querySelectorAll('[data-ihui-dock-host]'));
    // 2026-12-17 对标 Chrome（事件驱动取代纯轮询）：给每个宿位挂 ResizeObserver，
    // 拖分隔条 / 拉窗口 / 面板展开收起时按帧合并（rAF）立刻实测回传，不再干等 400ms 定时环
    // （此前拖分隔条时原生页最多滞后 400ms 才跟上，手感就是"卡"）。定时环降频为兜底。
    if (typeof ResizeObserver === 'function') {
      if (!__ihuiDockRo) {
        __ihuiDockRo = new ResizeObserver(function () {
          if (__ihuiDockRaf) return;
          __ihuiDockRaf = window.requestAnimationFrame(function () {
            __ihuiDockRaf = 0;
            try { __ihuiDockMeasure(); } catch (e) {}
          });
        });
        __ihuiDockSeen = new WeakSet();
      }
      for (var oi = 0; oi < hosts.length; oi++) {
        if (!__ihuiDockSeen.has(hosts[oi])) {
          __ihuiDockSeen.add(hosts[oi]);
          try { __ihuiDockRo.observe(hosts[oi]); } catch (e) {}
        }
      }
    }
    var best = null, bestArea = 0;
    for (var i = 0; i < hosts.length; i++) {
      var r = hosts[i].getBoundingClientRect();
      if (r.width < 80 || r.height < 80) continue;
      if (r.right <= 0 || r.bottom <= 0) continue;
      var area = r.width * r.height;
      if (area > bestArea) { bestArea = area; best = hosts[i]; }
    }
    if (!best) {
      // 工作区被折叠/宿位不可见：通知原生层把页面收起来，不能让原生页留在旧位置
      // 盖住已经变大的 AI 面板（这就是“缩小/折叠工作区后页面不跟着变”的根因）。
      reportHidden();
      return;
    }
    var hostRect = best.getBoundingClientRect();
    var panel = best.closest ? best.closest('[data-testid="web-work-panel"]') : null;
    if (!panel) panel = document.querySelector('[data-testid="web-work-panel"]');
    if (!panel) return;
    // 停靠档面板和工作区卡片必须共用同一条右留白：卡片的右 8px 来自 MainShell 的
    // pr-2，面板却是 absolute inset-x-0 直接铺到窗口右缘，于是"工作区右侧相对程序
    // 最右侧的预留间距"整条消失。这里把停靠档（position:absolute）的面板右缘收回到
    // 同一个 0.5rem，页面跟着容器一起收，卡片里不会出现黑边；full/float 两档不动。
    try {
      if (getComputedStyle(panel).position === 'absolute') {
        panel.style.setProperty('right', '8px', 'important');
      } else if (panel.style.getPropertyValue('right')) {
        panel.style.removeProperty('right');
      }
    } catch (e) {}
    var panelRect = panel.getBoundingClientRect();
    // 面板自身可能被更外层的工作区容器裁剪（左侧边栏/右侧留白都算容器边界），
    // 所以把面板与全部祖先的可见矩形求交；交出来的才是用户真正看到的工作区。
    var bounds = {
      left: panelRect.left,
      right: panelRect.right,
      bottom: panelRect.bottom
    };
    var clip = panel.parentElement;
    while (clip && clip !== document.documentElement) {
      var cr = clip.getBoundingClientRect();
      if (cr.width > 0 && cr.height > 0) {
        if (cr.left > bounds.left) bounds.left = cr.left;
        if (cr.right < bounds.right) bounds.right = cr.right;
        if (cr.bottom < bounds.bottom) bounds.bottom = cr.bottom;
      }
      clip = clip.parentElement;
    }
    // 页面区域 = 宿位父容器（WorkPanel 内容区）的边框盒：地址栏/工具条下沿到面板底部
    // 留白之上、与地址栏左右对齐的那整块内容区（含它自身的内边距，内边距也是这块
    // 区域的一部分，扣掉会露出一条深色带）。
    // - 上缘：父容器上沿即工具条下沿；父容器若把工具条也包进去（上沿远高于宿位），
    //   则退回宿位上沿，绝不盖住地址栏
    // - 不超出面板可见范围，也不超出主窗
    // 页面与这块区域完全重合：不再“铺到窗口边”压掉面板底边，也不再只在宿位里
    // 留出地址栏下的深色带。底部圆角 = 父容器自身的圆角，上角保持直角。
    var content = best.parentElement || best;
    var cs = getComputedStyle(content);
    var cc = content.getBoundingClientRect();
    var cbl = parseFloat(cs.borderLeftWidth) || 0;
    var cbt = parseFloat(cs.borderTopWidth) || 0;
    var cbr = parseFloat(cs.borderRightWidth) || 0;
    var cbb = parseFloat(cs.borderBottomWidth) || 0;
    var sx = cc.left + cbl;
    // 页面 = 容器卡片内容区（边框盒）：上缘取容器自己的上沿（即工具条/地址栏下沿），
    // 不用宿位占位块的上沿——新 UI 把标签条/地址栏换了排版后，占位块会被内容流往下
    // 推，页面跟着下移就是"地址栏下面空一条"的根因。
    var sy = cc.top + cbt;
    if (sy < bounds.top) sy = bounds.top;
    // 右/下沿取容器内容区自身的边，再收回面板可见范围：页面与容器严丝合缝，
    // 卡片到窗口底那条留白是卡片外边距，不归页面。
    var sright = cc.right - cbr;
    var sbottom = cc.bottom - cbb;
    if (sright > bounds.right) sright = bounds.right;
    if (sbottom > bounds.bottom) sbottom = bounds.bottom;
    if (sx < bounds.left) sx = bounds.left;
    // 遮挡裁剪：AI 会话面板等浮层比内容区 z 更高，在 DOM 里盖在宿位上。
    // 只按面板矩形铺，原生页会钻到浮层底下，只露出右半截（用户看到的就是
    // “页面偏左钻到工作区外面”）。这里用 elementsFromPoint 逐点实测该坐标
    // 最上层到底还是不是宿位，把被盖住的四边裁掉，页只填真正露出来的洞。
    var _hit = function (px, py) {
      var st = null;
      try { st = document.elementsFromPoint(px, py); } catch (e) { return true; }
      if (!st || !st.length) return true;
      for (var k = 0; k < st.length; k++) {
        var el = st[k];
        if (el === best || (best.contains && best.contains(el))) return true;
        // 停靠浏览器自己的 HTML 浮层（右键菜单/弹层/查找条等）也长在本面板里：
        // 它们出现时前端会先垫快照再隐藏原生页，这是正常临时态，不能当成
        // “宿位被别的面板盖住”去上报隐藏——否则 1s 测量环正好在抓帧途中把原生页
        // 收掉，抓帧超时后屏幕兜底就只拍到主界面（黑底快照）。只有本面板之外的
        // 浮层（如 AI 会话面板盖过来）才算真的被遮挡。
        if (panel && el.closest && el.closest('[data-testid="web-work-panel"]') === panel) return true;
        if (el === document.body || el === document.documentElement) return false;
        if (el.contains && el.contains(best)) continue;
        return false;
      }
      return false;
    };
    // 逐点实测只用来判"整块被别的浮层盖住"（折叠态、纯 AI 面板态），绝不再用它
    // 往里收边：收边会让页面比容器小一圈，用户看到的就是"底下/右侧一条缝"。
    if (!_hit(Math.round((sx + sright) / 2), Math.round((sy + sbottom) / 2))) {
      reportHidden();
      return;
    }
    var isDock = panelRect.width >= window.innerWidth * 0.45;
    var target = {
      x: sx,
      y: sy,
      width: sright - sx,
      height: sbottom - sy
    };
    if (target.width < 80 || target.height < 80) return;
    // 圆角取工作区卡片（面板）自身的圆角：内容区被注入样式设成 12px，但页面是
    // 原生窗口画在上面，必须自己裁出同一套圆弧，底部两角才和卡片重合。
    var pcs2 = getComputedStyle(panel);
    var radius = parseFloat(pcs2.borderBottomLeftRadius);
    if (!isFinite(radius) || pcs2.borderBottomLeftRadius.indexOf('%') >= 0) radius = 12;
    if (radius < 0 || radius > 24) radius = 12;
    var rx = Math.round(target.x), ry = Math.round(target.y);
    var rw = Math.round(target.width), rh = Math.round(target.height);
    report(
      { x: rx, y: ry, width: rw, height: rh, radius: radius, dock: isDock },
      rx + ',' + ry + ',' + rw + 'x' + rh + ',' + radius + ',' + (isDock ? 1 : 0)
    );
  } catch (e) {}
  };
  try { __ihuiDockMeasure(); } catch (e) {}
  if (__ihuiDockTimer) { try { clearInterval(__ihuiDockTimer); } catch (e) {} }
  // 回到前台（取消最小化/从托盘恢复）立刻补测一次，不等兜底环。
  try {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { try { __ihuiDockMeasure(); } catch (e) {} }
    });
  } catch (e) {}
  // 2026-12-17 对标 Chrome：真正触发测量的已改成 ResizeObserver（上面按帧派发），
  // 这个定时环只做兜底（RO 覆盖不到的删除/重建等）；降频到 1000ms 少做 60% 的强制布局。
  // 上报去重阈值 1200ms、原生侧新鲜窗口 2500ms：1000ms 环命中去重后每 2s 仍会实报一次，新鲜窗口保得住。
  __ihuiDockTimer = setInterval(function () { try { __ihuiDockMeasure(); } catch (e) {} }, 1000);
})();
"#;

/// 从主 WebView2 的 DOM 里量「当前真正可见」的 `[data-ihui-dock-host]`，
/// 走独立命令 `embedded_browser_dock_measured` 回填。旧生产 chunk 的
/// 2s 轮询可能选中隐藏宿位、报出错误 x；这份实测值用于压住它。
///
/// 2026-12-17 对标 Chrome（运行时流畅度）：整段脚本只在页面还没有 `__ihuiDockMeasure`
/// （首次加载 / 整页重载）时注入一次；已有函数时只轻触发一次测量 —— 主窗 Resize、
/// 1.5s 看门狗、文档就绪补拍都走这条轻路径，不再每次重打 ≈9KB 脚本、不再重建定时环。
#[cfg(target_os = "windows")]
pub fn measure_dock_from_frontend(app: &AppHandle) {
    let Some(main) = app.get_webview("main") else {
        return;
    };
    let _ = main.eval(format!(
        "(function(){{if(typeof __ihuiDockMeasure==='function'){{try{{__ihuiDockMeasure();}}catch(e){{}}return;}}{DOCK_MEASURE_JS}}})();"
    ));
}

/// 每 1.5s 兜底量一次可见宿位：主窗跨断点缩放后，旧前端可能还在拿隐藏
/// 宿位回传错误 x；这里持续把真实可见宿位拉回工作区容器内。
/// 同一节拍也承担后台标签空闲休眠巡检：设置项 `idle_discard_secs` 每次现读，
/// 改完立即生效，不需要重启或重启 watchdog。
pub fn spawn_dock_layout_watchdog(app: AppHandle) {
    ensure_zoom_map_loaded(&app);
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_millis(1500));
        if has_tabs(&app) {
            measure_dock_from_frontend(&app);
            discard_idle_tabs(&app);
        }
    });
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

fn apply_rect_exact_to_all(app: &AppHandle, rect: DockRect, _extend_to_window: bool) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        set_bounds_exact(app, id, rect, false);
    }
}

fn views(app: &AppHandle) -> Vec<DockTab> {
    let s = state(app);
    s.tabs
        .iter()
        .filter(|t| !t.background)
        .map(|t| DockTab {
            id: t.id,
            url: t.url.clone(),
            title: t.title.clone(),
            active: s.active == Some(t.id),
            favicon: t.favicon.clone(),
            muted: t.muted,
            pinned: t.pinned,
            discarded: t.discarded,
            container: t.container.clone(),
            background: false,
        })
        .collect()
}

fn now_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn touch_tab_used(s: &mut DockState, id: u64) {
    s.last_used_ms.insert(id, now_unix_ms());
}

/// 计入停靠标签上限的标签数：about:blank 是前端首帧占位/弹窗临时空页，不算真实标签。
fn real_tab_count(s: &DockState) -> usize {
    s.tabs
        .iter()
        .filter(|t| t.url != "about:blank" && !t.background)
        .count()
}

/// 后台标签空闲休眠：只休眠非当前、非固定、仍有页面且空闲超过当前设置秒数的标签。
/// 关闭该功能（设置 0）时直接跳过；释放过程保留标签条目，点击时再按原 URL 重建。
fn discard_idle_tabs(app: &AppHandle) {
    let idle_secs = crate::browser_settings::current().idle_discard_secs as u64;
    if idle_secs == 0 {
        return;
    }
    let now = now_unix_ms();
    let cutoff = now.saturating_sub(idle_secs.saturating_mul(1000));
    let candidates = {
        let s = state(app);
        if s.tabs.len() <= 1 {
            return;
        }
        s.tabs
            .iter()
            .filter(|t| {
                s.active != Some(t.id)
                    && !t.pinned
                    && !t.discarded
                    && !t.background
                    && t.url != "about:blank"
                    && (t.url.starts_with("http://") || t.url.starts_with("https://"))
                    && s.last_used_ms.get(&t.id).copied().unwrap_or(now) <= cutoff
            })
            .map(|t| t.id)
            .collect::<Vec<_>>()
    };
    if candidates.is_empty() {
        return;
    }
    for id in candidates {
        // 真正回收空闲标签(释放标签位与 WebView 内存),而不是只把条目留在标签栏占位。
        if let Err(e) = close_tab(app, id) {
            log::warn!("[embedded-browser-dock] 自动回收空闲标签失败 id={id}: {e}");
            continue;
        }
        log::info!("[embedded-browser-dock] 后台标签自动回收 id={id} idleSecs={idle_secs}");
    }
}

/// 停靠标签 `(id, url)` 快照：给后台任务（税局会话保活）按域筛选标签用。
pub(crate) fn tab_urls(app: &AppHandle) -> Vec<(u64, String)> {
    let s = state(app);
    s.tabs.iter().map(|t| (t.id, t.url.clone())).collect()
}

/// 停靠标签 webview 的 label（与 `tab_label` 同源，供外部模块取 webview）。
pub(crate) fn webview_label(id: u64) -> String {
    tab_label(id)
}

fn emit_tabs(app: &AppHandle) {
    let tabs = views(app);
    let containers = containers_json(app);
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-tabs",
        json!({
            "tabs": tabs,
            "containers": containers.get("containers").cloned().unwrap_or(Value::Array(Vec::new())),
            "activeContainer": containers.get("active").cloned().unwrap_or(json!(DEFAULT_CONTAINER_ID)),
        }),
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
    // 2026-12-17 对标 Chrome：原生 SysTabControl32 高度为 0（标签行由前端画）时直接返回。
    // 此前每次落位（拖分隔条每帧）都往主线程投递一次刷新闭包，进了 refresh 才因高度 0 退出，白跑一趟。
    if NATIVE_TAB_H <= 0 {
        return;
    }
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
                SWP_NOACTIVATE | SWP_NOZORDER | SWP_SHOWWINDOW,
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

/// 点开宿主「浏览器」工作区页签。前端 TagsView 对账在「已有停靠 Tab 但面板收起」
/// 时不会自动展开，原生页就会铺在首页上且看不到地址栏；直接点前端自己的
/// `handleBrowserTagClick`（公开可测 DOM）。
///
/// 2026-12-23:冷启动/外部唤起时 main 页面可能尚未加载完成 —— 之前直接 eval 的
/// setTimeout 会随旧文档导航一起消失,浏览器标签永远切不过去。这里先等
/// `MAIN_PAGE_READY`,再点立即/延时多次,覆盖首帧水合与慢加载。
fn reveal_browser_tag(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        for _ in 0..60 {
            if crate::main_page_ready() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(500));
        }
        let Some(main) = app.get_webview("main") else {
            return;
        };
        // eval 是主线程专属调用；本函数也可能跑在 async 命令线程上，必须投递。
        let _ = app.run_on_main_thread(move || {
            let _ = main.eval(
                r#"(function(){
  function clickBrowser(){
    var el=document.querySelector('[data-testid="tagsview-browser-tag"]');
    if(!el) return false;
    el.click();
    return true;
  }
  setTimeout(clickBrowser, 300);
  setTimeout(clickBrowser, 1200);
  setTimeout(clickBrowser, 3000);
  setTimeout(clickBrowser, 6000);
})();"#,
            );
        });
    });
}

fn update_tab(app: &AppHandle, id: u64, url: Option<String>, title: Option<String>) {
    let changed = {
        let mut s = state(app);
        if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
            let mut changed = false;
            if let Some(url) = url {
                if t.url != url {
                    t.url = url;
                    t.favicon.clear();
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
        let _ = crate::browser_bookmarks::record_visit(&app, &url, &title);
        refresh_favicon(&app, id);
    });
}

/// 从页面 `<link rel="icon">` 读 favicon 地址（https、http 本机/内网站点、data 图标都可展示，与主窗 img-src CSP 对齐）。
const FAVICON_SCRIPT: &str = r#"(function(){try{var ls=document.querySelectorAll('link[rel*="icon"]');var href='';for(var i=0;i<ls.length;i++){if(ls[i].href){href=ls[i].href;break;}}if(!href){href=location.origin+'/favicon.ico';}return /^(https?:\/\/|data:image\/)/i.test(href)?href:'';}catch(e){return '';}})()"#;

fn update_tab_favicon(app: &AppHandle, id: u64, favicon: String) {
    let changed = {
        let mut s = state(app);
        if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
            if t.favicon != favicon {
                t.favicon = favicon;
                true
            } else {
                false
            }
        } else {
            false
        }
    };
    if changed {
        emit_tabs(app);
    }
}

fn refresh_favicon(app: &AppHandle, id: u64) {
    let Some(wv) = app.get_webview(&tab_label(id)) else {
        return;
    };
    let app = app.clone();
    let _ = wv.eval_with_callback(FAVICON_SCRIPT, move |raw| {
        let favicon = serde_json::from_str::<String>(&raw).unwrap_or_default();
        update_tab_favicon(&app, id, favicon);
    });
}

fn mute_script(muted: bool) -> &'static str {
    if muted {
        "document.querySelectorAll('audio,video').forEach(function(m){try{m.muted=true;}catch(e){}});"
    } else {
        "document.querySelectorAll('audio,video').forEach(function(m){try{m.muted=false;}catch(e){}});"
    }
}

fn sync_tab_mute(app: &AppHandle, id: u64) {
    let muted = state(app)
        .tabs
        .iter()
        .find(|t| t.id == id)
        .map(|t| t.muted)
        .unwrap_or(false);
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        let _ = wv.eval(mute_script(muted));
    }
}

fn pick_script(token: &str) -> String {
    let token_lit = serde_json::to_string(token).unwrap_or_else(|_| "\"\"".to_string());
    r#"(() => {
  if (__IHUI_DOCK_PICK_READY) return;
  __IHUI_DOCK_PICK_READY = true;
  var token = __IHUI_DOCK_PICK_TOKEN__;
  var started = false;
  var hl = null;
  var prevCursor = null;
  function selectorOf(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return '#' + el.id;
    var path = [];
    var node = el;
    while (node && node.nodeType === 1 && node !== document.body && node !== document.documentElement && path.length < 6) {
      var tag = node.tagName.toLowerCase();
      var idx = 1;
      var sib = node;
      while ((sib = sib.previousElementSibling)) { if (sib.tagName === node.tagName) idx++; }
      path.unshift(tag + ':nth-of-type(' + idx + ')');
      node = node.parentElement;
    }
    return path.join(' > ') || el.tagName.toLowerCase();
  }
  var lastX = -1;
  var lastY = -1;
  function paint(rect, visible) {
    if (!hl) return;
    if (!visible) { hl.style.display = 'none'; return; }
    hl.style.display = 'block';
    hl.style.left = rect.left + 'px';
    hl.style.top = rect.top + 'px';
    hl.style.width = rect.width + 'px';
    hl.style.height = rect.height + 'px';
  }
  function refresh() {
    if (!started || !hl) return;
    if (lastX < 0 || lastY < 0) { paint(null, false); return; }
    var el = document.elementFromPoint(lastX, lastY);
    if (!el || el === hl || el === document.body || el === document.documentElement || !el.getBoundingClientRect) { paint(null, false); return; }
    paint(el.getBoundingClientRect(), true);
  }
  function onMove(ev) {
    if (!started || !hl) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    refresh();
  }
  function onScroll() { refresh(); }
  function stop() {
    if (!started) return;
    started = false;
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('click', onClick, true);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', onScroll);
    if (hl && hl.parentNode) hl.parentNode.removeChild(hl);
    hl = null;
    if (prevCursor !== null) {
      document.documentElement.style.cursor = prevCursor;
      prevCursor = null;
    }
  }
  function payload(el) {
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    return {
      selector: selectorOf(el),
      tag: String(el.tagName || '').toLowerCase(),
      id: String(el.id || ''),
      cls: String((el.className && typeof el.className === 'string') ? el.className.slice(0, 160) : ''),
      text: String((el.innerText || el.textContent || '').trim()).replace(/\s+/g, ' ').slice(0, 200),
      rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
      x: Math.round(r.left), y: Math.round(r.top),
      w: Math.round(r.width), h: Math.round(r.height),
      url: location.href,
      title: document.title
    };
  }
  function onClick(ev) {
    if (!started) return;
    if (!ev.isTrusted) return;
    var el = ev.target;
    if (!el || !el.tagName || el === hl || el === document.body || el === document.documentElement) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    var data = payload(el);
    stop();
    location.href = 'https://browser.ihui.invalid/picked?d=' + encodeURIComponent(JSON.stringify(data)) + '&t=' + encodeURIComponent(token);
  }
  function start() {
    if (started) return;
    started = true;
    lastX = -1;
    lastY = -1;
    hl = document.createElement('div');
    hl.setAttribute('data-ihui-dock-pick', '1');
    var s = hl.style;
    s.position = 'fixed';
    s.left = '0px';
    s.top = '0px';
    s.width = '0px';
    s.height = '0px';
    s.zIndex = '2147483646';
    s.pointerEvents = 'none';
    s.boxSizing = 'border-box';
    s.border = '2px solid #6366f1';
    s.background = 'rgba(99,102,241,0.12)';
    s.borderRadius = '2px';
    s.display = 'none';
    (document.documentElement || document.body).appendChild(hl);
    prevCursor = document.documentElement.style.cursor;
    document.documentElement.style.cursor = 'crosshair';
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
  }
  __ihuiDockPickStart = start;
  __ihuiDockPickStop = stop;
})();"#
    .replace("__IHUI_DOCK_PICK_TOKEN__", &token_lit)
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
/// 税局会话落盘快照 `etax-session.json` → 内置浏览器 CookieManager + localStorage。
///
/// 旧实现每个标签用 `tab-<pid>-<id>` 的一次性数据目录，重启必换 pid，等于每次
/// 都把税局登录态清空 —— 用户扫码一次，下次打开仍是“未登录”。这里两件事一起收口：
/// ① 标签数据目录改成稳定的 `tab-<id>`（见 create_tab）；② 首次进税局域时把快照里
/// 的 Cookie（含 HttpOnly）走原生 CookieManager 补种，再补 localStorage 后刷一次页。
/// 只补缺不覆盖：profile 里已有更新的登录票时，绝不用旧快照顶掉。
fn seeded_snapshot_of(label: &str) -> i64 {
    ETAX_SEEDED
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .as_ref()
        .and_then(|m| m.get(label).copied())
        .unwrap_or(0)
}

fn mark_seeded_snapshot(label: &str, saved_at: i64) {
    let mut g = ETAX_SEEDED.lock().unwrap_or_else(|e| e.into_inner());
    g.get_or_insert_with(HashMap::new)
        .insert(label.to_string(), saved_at);
}

/// SSO 一次性授权码回调页：绝不能 reload/覆盖存储，否则刚签发的 code 会被烧掉，
/// 或把登录刚写入的新令牌顶成旧快照值。
pub(crate) fn is_sso_callback_url(url: &str) -> bool {
    url.contains("/tpass/code") || url.contains("code=")
}

pub(crate) async fn seed_tax_session(app: &AppHandle, wv: &Webview, current_url: &str) -> bool {
    let Ok(base) = app.path().app_local_data_dir() else {
        return false;
    };
    let path = base.join("etax-session.json");
    let Ok(raw) = std::fs::read_to_string(&path) else {
        log::warn!("[embedded-browser-dock] 税局会话快照不存在: {}", path.display());
        return false;
    };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) else {
        log::warn!("[embedded-browser-dock] 税局会话快照解析失败: {}", path.display());
        return false;
    };
    let meta_saved_at = std::fs::metadata(&path)
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let saved_at = v
        .get("savedAt")
        .and_then(|x| x.as_i64())
        .filter(|n| *n > 0)
        .unwrap_or(meta_saved_at.max(1));
    let label = wv.label().to_string();
    if seeded_snapshot_of(&label) == saved_at {
        return false;
    }
    if is_sso_callback_url(current_url) {
        log::info!("[embedded-browser-dock] SSO 回调页跳过补种，避免烧掉一次性授权码");
        return false;
    }
    let on_etax_origin = crate::tax_session_keepalive::is_etax_url(current_url);
    let cookies = v
        .get("cookies")
        .and_then(|v| v.as_array())
        .map(|arr| {
            // 只种“登录票”，不种税局的防机器人/风控票：
            // `uePThbGlcxt8O` 是 412 挑战服务端下发的一次性校验票（2036 年过期），
            // 把旧快照里的值硬塞回去会让新请求继续 412，页面只剩顶部导航白屏；
            // `ZNHD_SECURITY_CHECK_TOKEN` 同属一次性校验。让 WebView 自己拿新的，
            // 再用旧快照里的 tpass / ueP...P / token 还原登录态。
            arr.iter()
                .filter(|c| {
                    let name = c.get("name").and_then(|v| v.as_str()).unwrap_or("");
                    !name.eq_ignore_ascii_case("uePThbGlcxt8O")
                        && !name.eq_ignore_ascii_case("ZNHD_SECURITY_CHECK_TOKEN")
                        && !name.starts_with("sensorsdata")
                        && !name.starts_with("sajssdk")
                })
                .cloned()
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    let localStorage = v
        .get("localStorage")
        .cloned()
        .unwrap_or_else(|| json!({}));
    let has_token = localStorage
        .get("xwcj_tpass_token")
        .and_then(|x| x.as_str())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);
    if !has_token {
        log::info!("[embedded-browser-dock] 本地税局快照缺少登录令牌，跳过补种");
        return false;
    }
    // 当前 profile 已是有效登录态（例如用户刚完成真实登录/扫码，比旧快照更新）：
    // 保留现场，绝不用号池旧票覆盖新登录，并把这份快照记为已核对避免反复探测。
    if on_etax_origin && crate::tax_session_keepalive::probe_tax_auth(wv).await {
        log::info!("[embedded-browser-dock] 当前 profile 已是有效税局登录态，保留现场不覆盖快照");
        mark_seeded_snapshot(&label, saved_at);
        return false;
    }
    let seed = json!({
        "cookieDomain": "chinatax.gov.cn",
        "cookies": cookies,
        "localStorage": localStorage,
    });
    log::info!(
        "[embedded-browser-dock] 税局会话覆盖补种开始: on_etax={} cookies={} localStorage={}",
        on_etax_origin,
        seed.get("cookies").and_then(|v| v.as_array()).map(|a| a.len()).unwrap_or(0),
        seed.get("localStorage").and_then(|v| v.as_object()).map(|o| o.len()).unwrap_or(0)
    );
    // 实测当前 profile 未登录（登录页/9997 失效/无令牌）⇒ 号池/本地快照是权威版本：
    // 先清理旧票再覆盖写，绝不能“只补缺”让同名旧 Cookie/旧 token 继续抢占登录态。
    let (applied, skipped) =
        crate::store_browser::overwrite_native_cookies_for_webview(wv, "chinatax.gov.cn", &seed);
    let ls_count = seed
        .get("localStorage")
        .and_then(|v| v.as_object())
        .map(|o| o.len())
        .unwrap_or(0);
    // localStorage 按源隔离：只有当前确在 etax 门户源上才写入；
    // 若当前在 tpass 登录页，先只种跨域的 Cookie，由调用方导航回 etax 入口再补种。
    if on_etax_origin && ls_count > 0 {
        let _ = wv.eval(crate::store_browser::build_seed_script_overwrite(&seed));
    }
    // 不论 etax 还是 tpass：Cookie 已覆盖种入就记下这份快照 savedAt，同一份快照
    // 不在同一 webview 反复覆盖/反复触发跳转；号池有新快照（savedAt 变大）会再次补种。
    mark_seeded_snapshot(&label, saved_at);
    log::info!(
        "[embedded-browser-dock] 税局会话补种完成: cookies applied={applied} skipped={skipped}, localStorage={}",
        if on_etax_origin { ls_count } else { 0 }
    );
    // etax 源：已覆盖 Cookie/localStorage，需要 reload 一次让页面用新票重走门户；
    // tpass 等其它源：Cookie 已种但写不了 etax 的 localStorage，必须导航回 etax 入口。
    true
}

/// 停靠浏览器下载记录（进程内，最近 50 条）。真实浏览器的下载必须先接管
/// DownloadStarting，否则 WebView2 会弹自己的下载窗，用户在工作区里看不到进度，
/// 下载完也不知道文件落在哪。
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockDownload {
    pub id: String,
    pub tab_id: u64,
    pub url: String,
    pub file_name: String,
    pub path: String,
    pub total: i64,
    pub received: i64,
    pub state: String,
    #[serde(default)]
    pub paused: bool,
}

static DOCK_DOWNLOADS: OnceLock<Mutex<Vec<DockDownload>>> = OnceLock::new();
static DOCK_DOWNLOADS_FILE: OnceLock<PathBuf> = OnceLock::new();
static TRANSLATE_CACHE_PATH: OnceLock<PathBuf> = OnceLock::new();
static DOCK_DOWNLOAD_SEQ: AtomicU64 = AtomicU64::new(0);
/// 正在进行的下载对应的 WebView2 操作句柄，供暂停/继续/取消命令调用。
/// COM 接口由 WebView2 运行时持有，命令在 Tauri 主线程同步执行，按 id 取用。
#[cfg(target_os = "windows")]
struct SendDownloadOp(webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2DownloadOperation);
#[cfg(target_os = "windows")]
unsafe impl Send for SendDownloadOp {}
#[cfg(target_os = "windows")]
impl Clone for SendDownloadOp {
    fn clone(&self) -> Self {
        Self(self.0.clone())
    }
}
#[cfg(target_os = "windows")]
static DOCK_DOWNLOAD_OPS: OnceLock<Mutex<HashMap<String, SendDownloadOp>>> = OnceLock::new();

const DOCK_PERMISSION_KINDS: [&str; 7] = [
    "camera",
    "microphone",
    "geolocation",
    "notifications",
    "clipboard",
    "files",
    "other",
];
/// 站点权限记忆：key = `origin|kind`，value = 是否允许。默认拒绝，
/// 用户在权限面板里明确打开后才会放行，避免网页静默拿到摄像头/麦克风。
/// 首次访问时从应用数据目录的 `dock-permissions.json` 恢复，改动即时落盘。
static DOCK_PERMISSIONS: OnceLock<Mutex<HashMap<String, bool>>> = OnceLock::new();
static DOCK_PERMISSIONS_FILE: OnceLock<PathBuf> = OnceLock::new();
/// “仅本次运行允许”的临时授权：不落盘，重启即失效，和永久授权分开记。
static DOCK_SESSION_PERMISSIONS: OnceLock<Mutex<HashMap<String, bool>>> = OnceLock::new();
/// 等待用户在权限提示条里作答的请求：requestId -> (origin, kind)。
static DOCK_PENDING_PERMISSIONS: OnceLock<Mutex<HashMap<String, (String, String)>>> = OnceLock::new();

fn dock_data_file(
    app: &AppHandle,
    slot: &'static OnceLock<PathBuf>,
    name: &str,
) -> &'static PathBuf {
    slot.get_or_init(|| {
        let dir = app
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| std::env::temp_dir());
        let _ = std::fs::create_dir_all(&dir);
        dir.join(name)
    })
}

fn write_json_atomic(path: &std::path::Path, text: &str) {
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, text).is_ok() {
        let _ = std::fs::rename(&tmp, path);
    }
}

fn downloads_store(app: &AppHandle) -> &'static Mutex<Vec<DockDownload>> {
    DOCK_DOWNLOADS.get_or_init(|| {
        let loaded = std::fs::read_to_string(dock_data_file(app, &DOCK_DOWNLOADS_FILE, "dock-downloads.json"))
            .ok()
            .and_then(|raw| serde_json::from_str::<Vec<DockDownload>>(&raw).ok())
            .unwrap_or_default();
        // 上次进程退出时还在写的任务已无 WebView2 句柄可续传，统一标记为中断。
        let restored: Vec<DockDownload> = loaded
            .into_iter()
            .map(|mut d| {
                if d.state == "progress" {
                    d.state = "interrupted".to_string();
                }
                d.paused = false;
                d
            })
            .take(50)
            .collect();
        Mutex::new(restored)
    })
}

fn save_downloads(app: &AppHandle) {
    let snapshot = downloads_snapshot(app);
    if let Ok(text) = serde_json::to_string(&snapshot) {
        write_json_atomic(
            dock_data_file(app, &DOCK_DOWNLOADS_FILE, "dock-downloads.json"),
            &text,
        );
    }
}

fn downloads_snapshot(app: &AppHandle) -> Vec<DockDownload> {
    downloads_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
}

/// 停靠浏览器按站点记住「移动版 / 桌面版网页」偏好。
/// key = http(s) 的主机名[:端口]，只保存需要移动版标识的站点；没有记录即默认桌面版。
static DOCK_SITE_MODES: OnceLock<Mutex<HashMap<String, bool>>> = OnceLock::new();
static DOCK_SITE_MODES_FILE: OnceLock<PathBuf> = OnceLock::new();
/// 每个标签最近一次已经下发的「站点|模式」，避免页面加载完成后重复设置或重载。
static DOCK_SITE_MODE_APPLIED: OnceLock<Mutex<HashMap<u64, String>>> = OnceLock::new();
/// 每个标签第一次改浏览器标识前读到的 WebView2 默认桌面标识，切回桌面版时原样恢复。
static DOCK_DEFAULT_USER_AGENTS: OnceLock<Mutex<HashMap<u64, String>>> = OnceLock::new();

/// 移动版网页浏览器标识：真实 Android 手机上的 Chrome，网站据此返回移动版排版。
const MOBILE_SITE_USER_AGENT: &str = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

fn site_mode_key(url: &str) -> Option<String> {
    let parsed = Url::parse(url).ok()?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return None;
    }
    let host = parsed.host_str()?.trim().to_ascii_lowercase();
    if host.is_empty() {
        return None;
    }
    Some(match parsed.port() {
        Some(port) => format!("{host}:{port}"),
        None => host,
    })
}

fn site_modes_store(app: &AppHandle) -> &'static Mutex<HashMap<String, bool>> {
    DOCK_SITE_MODES.get_or_init(|| {
        let loaded = std::fs::read_to_string(dock_data_file(
            app,
            &DOCK_SITE_MODES_FILE,
            "dock-site-modes.json",
        ))
        .ok()
        .and_then(|raw| serde_json::from_str::<HashMap<String, bool>>(&raw).ok())
        .unwrap_or_default();
        let cleaned = loaded
            .into_iter()
            .filter(|(key, mobile)| !key.is_empty() && *mobile)
            .collect();
        Mutex::new(cleaned)
    })
}

fn save_site_modes(app: &AppHandle) {
    let snapshot = site_modes_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    if let Ok(text) = serde_json::to_string(&snapshot) {
        write_json_atomic(
            dock_data_file(app, &DOCK_SITE_MODES_FILE, "dock-site-modes.json"),
            &text,
        );
    }
}

fn site_mode_is_mobile(app: &AppHandle, key: &str) -> bool {
    site_modes_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(key)
        .copied()
        .unwrap_or(false)
}

fn site_mode_applied_map() -> &'static Mutex<HashMap<u64, String>> {
    DOCK_SITE_MODE_APPLIED.get_or_init(|| Mutex::new(HashMap::new()))
}

fn site_mode_fingerprint(key: &str, mobile: bool, desktop_ua: Option<&str>) -> String {
    format!("{key}|{mobile}|{}", desktop_ua.unwrap_or(""))
}

fn mark_site_mode_applied(id: u64, key: &str, mobile: bool, desktop_ua: Option<&str>) {
    site_mode_applied_map()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(id, site_mode_fingerprint(key, mobile, desktop_ua));
}

fn site_mode_applied_key(id: u64) -> Option<String> {
    site_mode_applied_map()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&id)
        .cloned()
}

fn default_user_agent_map() -> &'static Mutex<HashMap<u64, String>> {
    DOCK_DEFAULT_USER_AGENTS.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 读取该标签已缓存的 WebView2 原生默认 UA（需先由 set_webview_user_agent 记录）。
fn cached_default_user_agent(id: u64) -> Option<String> {
    default_user_agent_map()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&id)
        .cloned()
        .filter(|s| !s.trim().is_empty())
}

/// 按目标浏览器标识设置当前网页控件：`Some(ua)` 写入指定标识，`None` 恢复该标签
/// 原生 WebView2 默认桌面标识。WebView2 的设置接口只能在界面线程调用，这里用通道
/// 等它真正执行完再返回，保证「先改标识、再重载/首次打开」不会颠倒顺序。
///
/// 注意：WebView2 的 SetUserAgent 传空字符串在部分运行时不会真的恢复默认值，
/// 所以第一次修改前先把该标签原生桌面标识读出来记下，切回时原样写回。
#[cfg(target_os = "windows")]
fn set_webview_user_agent(wv: &Webview, id: u64, target: Option<&str>) -> Result<(), String> {
    use std::sync::mpsc;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings2;
    use windows_core::{Interface, HSTRING, PCWSTR, PWSTR};
    let desired = target.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let (tx, rx) = mpsc::channel::<Result<(), String>>();
    wv.with_webview(move |pw| {
        let result = (|| -> Result<(), String> {
            let controller = pw.controller();
            let core = unsafe { controller.CoreWebView2() }
                .map_err(|e| format!("取不到网页控件: {e}"))?;
            let settings = unsafe { core.Settings() }.map_err(|e| format!("取不到网页设置: {e}"))?;
            let settings2: ICoreWebView2Settings2 = settings
                .cast()
                .map_err(|e| format!("当前网页控件不支持浏览器标识设置: {e}"))?;
            let default_ua = {
                let cached = default_user_agent_map()
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .get(&id)
                    .cloned();
                match cached {
                    Some(ua) => ua,
                    None => {
                        let mut raw = PWSTR::null();
                        let current = if unsafe { settings2.UserAgent(&mut raw) }.is_ok()
                            && !raw.is_null()
                        {
                            unsafe { raw.to_string() }.unwrap_or_default()
                        } else {
                            String::new()
                        };
                        if !current.is_empty() {
                            default_user_agent_map()
                                .lock()
                                .unwrap_or_else(|e| e.into_inner())
                                .insert(id, current.clone());
                        }
                        current
                    }
                }
            };
            let target_ua = match desired {
                Some(ua) => ua,
                None if default_ua.is_empty() => {
                    return Err("取不到默认桌面浏览器标识，无法恢复桌面版".to_string());
                }
                None => default_ua,
            };
            let agent = HSTRING::from(target_ua);
            unsafe { settings2.SetUserAgent(PCWSTR(agent.as_ptr())) }
                .map_err(|e| format!("设置浏览器标识失败: {e}"))?;
            Ok(())
        })();
        let _ = tx.send(result);
    })
    .map_err(|e| format!("访问网页控件失败: {e}"))?;
    match rx.recv_timeout(Duration::from_secs(4)) {
        Ok(result) => result,
        Err(_) => Err("设置浏览器标识超时".to_string()),
    }
}

#[cfg(not(target_os = "windows"))]
fn set_webview_user_agent(_wv: &Webview, _id: u64, _target: Option<&str>) -> Result<(), String> {
    Err("浏览器标识设置仅支持桌面端 Windows".to_string())
}

/// 按站点偏好 + 容器自定义桌面标识，算出该标签此刻应写入的 UA；`None` = 原生默认。
fn desired_site_user_agent(
    mobile: bool,
    container: Option<&DockContainer>,
) -> Option<String> {
    if mobile {
        return Some(MOBILE_SITE_USER_AGENT.to_string());
    }
    container
        .and_then(|c| c.user_agent.as_deref())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

#[cfg(target_os = "windows")]
async fn run_container_cdp_calls(wv: &Webview, calls: Vec<(&'static str, String)>) -> bool {
    let mut all_ok = true;
    for (method, params) in calls {
        if let Err(e) = call_dock_cdp_method(wv, method, params).await {
            log::warn!("[embedded-browser-dock] 容器环境覆盖 {method} 失败: {e}");
            all_ok = false;
        }
    }
    all_ok
}

#[cfg(not(target_os = "windows"))]
async fn run_container_cdp_calls(_wv: &Webview, _calls: Vec<(&'static str, String)>) -> bool {
    false
}

/// 同步单个标签的容器指纹脚本：改用 WebView2 原生 `AddScriptToExecuteOnDocumentCreated`，
/// 它会在顶层文档及所有子帧（含跨域 iframe / OOPIF）创建时执行；旧的 CDP
/// `Page.addScriptToEvaluateOnNewDocument` 只作用于顶层目标，跨域 iframe 会漏出宿主指纹。
#[cfg(target_os = "windows")]
async fn add_dock_init_script(
    wv: &tauri::webview::Webview,
    source: String,
) -> Result<String, String> {
    use webview2_com::AddScriptToExecuteOnDocumentCreatedCompletedHandler;
    use windows_core::HSTRING;
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_ok = tx.clone();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx_ok.clone();
            let handler = AddScriptToExecuteOnDocumentCreatedCompletedHandler::create(Box::new(
                move |hr, id: String| {
                    let out = match hr {
                        Ok(()) => Ok(id),
                        Err(e) => Err(format!("AddScriptToExecuteOnDocumentCreated 失败: {e}")),
                    };
                    let _ = tx_handler.send(out);
                    Ok(())
                },
            ));
            unsafe {
                core.AddScriptToExecuteOnDocumentCreated(
                    &HSTRING::from(source.as_str()),
                    &handler,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!(
                "AddScriptToExecuteOnDocumentCreated 调用失败: {e}"
            )));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("AddScriptToExecuteOnDocumentCreated 调用失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(Duration::from_secs(12))
    })
    .await
    .map_err(|e| format!("等待 AddScriptToExecuteOnDocumentCreated 返回失败: {e}"))?;
    match waited {
        Ok(Ok(id)) => Ok(id),
        Ok(Err(e)) => Err(e),
        Err(_) => Err("AddScriptToExecuteOnDocumentCreated 超时".to_string()),
    }
}

#[cfg(target_os = "windows")]
fn remove_dock_init_script(wv: &tauri::webview::Webview, id: String) {
    use windows_core::HSTRING;
    let id_log = id.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            unsafe {
                core.RemoveScriptToExecuteOnDocumentCreated(&HSTRING::from(id.as_str()))?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            log::warn!("[embedded-browser-dock] 移除全帧指纹脚本失败 {id_log}: {e}");
        }
    });
    if let Err(e) = delivered {
        log::warn!("[embedded-browser-dock] 移除全帧指纹脚本调用失败: {e}");
    }
}

#[cfg(target_os = "windows")]
async fn apply_container_fingerprint_script(
    app: &AppHandle,
    tab_id: u64,
    wv: &Webview,
    script: Option<String>,
) -> Result<(), String> {
    let previous = { state(app).fp_scripts.get(&tab_id).cloned() };
    if let Some(old_id) = previous {
        remove_dock_init_script(wv, old_id);
        state(app).fp_scripts.remove(&tab_id);
    }
    if let Some(source) = script {
        let identifier = add_dock_init_script(wv, source).await?;
        if !identifier.is_empty() {
            state(app).fp_scripts.insert(tab_id, identifier);
        }
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
async fn apply_container_fingerprint_script(
    _app: &AppHandle,
    _tab_id: u64,
    _wv: &Webview,
    _script: Option<String>,
) -> Result<(), String> {
    Err("容器硬件指纹覆盖仅支持桌面端 Windows".to_string())
}

/// 页面加载完成后按当前站点偏好与容器自定义 UA 校正浏览器标识；若与已下发值不同则重载一次。
fn apply_site_mode_for_url(app: &AppHandle, id: u64, url: &str, reload_if_changed: bool) {
    let Some(key) = site_mode_key(url) else {
        return;
    };
    let mobile = site_mode_is_mobile(app, &key);
    let container = tab_container_spec(app, id);
    let desktop_ua = container.as_ref().and_then(|c| c.user_agent.clone());
    let wanted = site_mode_fingerprint(&key, mobile, desktop_ua.as_deref());
    if site_mode_applied_key(id).as_deref() == Some(wanted.as_str()) {
        return;
    }
    let Some(wv) = app.get_webview(&tab_label(id)) else {
        return;
    };
    let target = desired_site_user_agent(mobile, container.as_ref());
    let platform_override = container.as_ref().and_then(|c| c.platform.clone());
    let locale_override = container.as_ref().and_then(|c| c.locale.clone());
    match set_webview_user_agent(&wv, id, target.as_deref()) {
        Ok(()) => {
            mark_site_mode_applied(id, &key, mobile, desktop_ua.as_deref());
            let app_cdp = app.clone();
            let target_cdp = target.clone();
            let default_ua = cached_default_user_agent(id);
            sync_dock_request_identity(
                id,
                container.as_ref(),
                target.as_deref().or(default_ua.as_deref()),
            );
            tauri::async_runtime::spawn(async move {
                if let Some(wv_cdp) = app_cdp.get_webview(&tab_label(id)) {
                    let call = container_ua_cdp_call(
                        target_cdp.as_deref(),
                        platform_override.as_deref(),
                        default_ua.as_deref(),
                        locale_override.as_deref(),
                    );
                    let _ = run_container_cdp_calls(&wv_cdp, vec![call]).await;
                    if reload_if_changed {
                        tokio::time::sleep(Duration::from_millis(80)).await;
                        let _ = wv_cdp.reload();
                        log::info!(
                            "[embedded-browser-dock] 站点 {key} 已切换为{}版并重载",
                            if mobile { "移动" } else { "桌面" }
                        );
                    }
                }
            });
        }
        Err(e) => log::warn!(
            "[embedded-browser-dock] 应用站点浏览模式失败 host={key} mobile={mobile}: {e}"
        ),
    }
}

fn active_site_mode_json(app: &AppHandle) -> Value {
    match current_url(app).as_deref().and_then(site_mode_key) {
        Some(key) => {
            let mobile = site_mode_is_mobile(app, &key);
            json!({ "host": key, "mobile": mobile })
        }
        None => json!({ "host": "", "mobile": false }),
    }
}

fn set_active_site_mode(app: &AppHandle, mobile: bool) -> Result<Value, String> {
    let url = current_url(app).ok_or_else(|| "当前没有可切换的网页".to_string())?;
    let key = site_mode_key(&url).ok_or_else(|| "当前页面不支持切换移动版/桌面版".to_string())?;
    let id = active_id(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let wv = app
        .get_webview(&tab_label(id))
        .ok_or_else(|| "当前网页尚未准备好，请稍后再试".to_string())?;
    {
        let mut modes = site_modes_store(app).lock().unwrap_or_else(|e| e.into_inner());
        if mobile {
            modes.insert(key.clone(), true);
        } else {
            modes.remove(&key);
        }
    }
    save_site_modes(app);
    let container = tab_container_spec(app, id);
    let desktop_ua = container.as_ref().and_then(|c| c.user_agent.clone());
    let target = desired_site_user_agent(mobile, container.as_ref());
    set_webview_user_agent(&wv, id, target.as_deref())?;
    let default_ua = cached_default_user_agent(id);
    sync_dock_request_identity(
        id,
        container.as_ref(),
        target.as_deref().or(default_ua.as_deref()),
    );
    let platform_override = container.as_ref().and_then(|c| c.platform.clone());
    let locale_override = container.as_ref().and_then(|c| c.locale.clone());
    mark_site_mode_applied(id, &key, mobile, desktop_ua.as_deref());
    let app_cdp = app.clone();
    let target_cdp = target.clone();
    tauri::async_runtime::spawn(async move {
        if let Some(wv_cdp) = app_cdp.get_webview(&tab_label(id)) {
            let call = container_ua_cdp_call(
                target_cdp.as_deref(),
                platform_override.as_deref(),
                default_ua.as_deref(),
                locale_override.as_deref(),
            );
            let _ = run_container_cdp_calls(&wv_cdp, vec![call]).await;
            let _ = wv_cdp.reload();
        }
    });
    log::info!("[embedded-browser-dock] 用户切换站点 {key} 为{}版", if mobile { "移动" } else { "桌面" });
    Ok(json!({ "host": key, "mobile": mobile }))
}

/// 读取当前站点是否处于移动版网页模式（页面工具菜单展示对应切换项）。
#[tauri::command]
pub fn embedded_browser_dock_get_site_mode(app: AppHandle) -> Value {
    active_site_mode_json(&app)
}

/// 切换当前站点为移动版或桌面版网页，按站点记忆并立即重载页面生效。
#[tauri::command]
pub async fn embedded_browser_dock_set_site_mode(
    app: AppHandle,
    mobile: bool,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || set_active_site_mode(&app, mobile))
        .await
        .map_err(|e| format!("切换移动版/桌面版失败: {e}"))?
}

/// 从正在运行的 WebView2 下载句柄现读实时字节数：StateChanged 只在状态切换时触发，
/// 传输过程中不会持续派发事件；下载面板轮询时调用本函数刷新进度，暂停/继续后的
/// 进度条与剩余大小才会真实走动。
#[cfg(target_os = "windows")]
fn refresh_download_progress(app: &AppHandle) {
    let ops: Vec<(String, SendDownloadOp)> = match DOCK_DOWNLOAD_OPS.get() {
        Some(map) => map
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .iter()
            .map(|(k, v)| (k.clone(), v.clone()))
            .collect(),
        None => return,
    };
    if ops.is_empty() {
        return;
    }
    let mut updates = Vec::with_capacity(ops.len());
    for (id, op) in ops {
        let mut received = 0i64;
        let mut total = 0i64;
        if unsafe { op.0.BytesReceived(&mut received) }.is_err() {
            continue;
        }
        let _ = unsafe { op.0.TotalBytesToReceive(&mut total) };
        updates.push((id, received, total));
    }
    let mut list = downloads_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    for (id, received, total) in updates {
        if let Some(item) = list.iter_mut().find(|d| d.id == id && d.state == "progress") {
            item.received = received;
            if total > 0 {
                item.total = total;
            }
        }
    }
}

fn emit_downloads(app: &AppHandle) {
    let snapshot = downloads_snapshot(app);
    save_downloads(app);
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-downloads",
        json!({ "downloads": snapshot }),
    );
}

fn download_dir(_app: &AppHandle) -> PathBuf {
    let configured = crate::browser_settings::current().download_dir;
    if !configured.trim().is_empty() {
        return PathBuf::from(configured);
    }
    let home = std::env::var_os("USERPROFILE")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    home.join("Downloads").join("IHUI")
}

fn safe_file_name(raw: &str, url: &str) -> String {
    let mut name = raw.trim().to_string();
    if name.is_empty() {
        name = Url::parse(url)
            .ok()
            .and_then(|u| u.path_segments().and_then(|s| s.last()).map(str::to_string))
            .unwrap_or_default();
    }
    // 只保留最后一段，去掉路径分隔符和 Windows 非法字符。
    name = name
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("download")
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '|' | '?' | '*') {
                '_'
            } else {
                c
            }
        })
        .collect();
    name = name.trim_matches(['.', ' ']).to_string();
    if name.is_empty() {
        name = "download".to_string();
    }
    if name.chars().count() > 120 {
        name = name.chars().take(120).collect();
    }
    name
}

/// RFC 5987 的 `filename*=` 值按规范是百分号编码的 UTF-8；不解码会把
/// `%E6%B5%8B...` 原样写进文件名，列表和落盘路径都变成乱码。
fn percent_decode_utf8(raw: &str) -> String {
    let hex = |b: u8| -> Option<u8> {
        match b {
            b'0'..=b'9' => Some(b - b'0'),
            b'a'..=b'f' => Some(b - b'a' + 10),
            b'A'..=b'F' => Some(b - b'A' + 10),
            _ => None,
        }
    };
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(h), Some(l)) = (hex(bytes[i + 1]), hex(bytes[i + 2])) {
                out.push((h << 4) | l);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn file_name_from_disposition(disposition: &str, url: &str) -> String {
    let mut chosen = String::new();
    for part in disposition.split(';') {
        let part = part.trim();
        let lower = part.to_ascii_lowercase();
        if let Some(rest) = lower.strip_prefix("filename*=") {
            // filename*=UTF-8''%E4%B8%AD%E6%96%87.pdf
            let raw = &part[part.len() - rest.len()..];
            let raw = raw.rsplit("''").next().unwrap_or(raw);
            chosen = percent_decode_utf8(raw.trim_matches('"'));
            break;
        }
        if let Some(rest) = lower.strip_prefix("filename=") {
            let raw = &part[part.len() - rest.len()..];
            chosen = raw.trim_matches('"').to_string();
        }
    }
    safe_file_name(&chosen, url)
}

fn unique_download_path(dir: &std::path::Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let path = std::path::Path::new(name);
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("download");
    let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("");
    for i in 1..10_000u32 {
        let candidate = if ext.is_empty() {
            dir.join(format!("{stem} ({i})"))
        } else {
            dir.join(format!("{stem} ({i}).{ext}"))
        };
        if !candidate.exists() {
            return candidate;
        }
    }
    dir.join(format!("{stem}-{}", new_token()))
}

fn permission_key(origin: &str, kind: &str) -> String {
    format!("{origin}|{kind}")
}

fn permission_origin(raw_url: &str) -> String {
    Url::parse(raw_url)
        .ok()
        .and_then(|u| {
            let host = u.host_str()?;
            let port = u.port().map(|p| format!(":{p}")).unwrap_or_default();
            Some(format!("{}://{}{}", u.scheme(), host, port))
        })
        .unwrap_or_else(|| raw_url.to_string())
}

fn permission_kind_name(kind: webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_PERMISSION_KIND) -> &'static str {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    if kind == COREWEBVIEW2_PERMISSION_KIND_CAMERA {
        "camera"
    } else if kind == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE {
        "microphone"
    } else if kind == COREWEBVIEW2_PERMISSION_KIND_GEOLOCATION {
        "geolocation"
    } else if kind == COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS {
        "notifications"
    } else if kind == COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ {
        "clipboard"
    } else if kind == COREWEBVIEW2_PERMISSION_KIND_FILE_READ_WRITE {
        "files"
    } else {
        "other"
    }
}

#[cfg(target_os = "windows")]
fn permission_kind_from_name(name: &str) -> Option<webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_PERMISSION_KIND> {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    match name {
        "camera" => Some(COREWEBVIEW2_PERMISSION_KIND_CAMERA),
        "microphone" => Some(COREWEBVIEW2_PERMISSION_KIND_MICROPHONE),
        "geolocation" => Some(COREWEBVIEW2_PERMISSION_KIND_GEOLOCATION),
        "notifications" => Some(COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS),
        "clipboard" => Some(COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ),
        "files" => Some(COREWEBVIEW2_PERMISSION_KIND_FILE_READ_WRITE),
        _ => None,
    }
}

/// 把用户在权限提示条 / 站点权限面板里的选择同步进 WebView2 自己的权限库。
/// WebView2 会把 PermissionRequested 回调里给出的 DENY 记成站点级拒绝，重载后不再发事件；
/// 因此必须用 Profile4.SetPermissionState 覆盖（Some(true)=允许、Some(false)=拒绝、None=恢复默认/清除）。
#[cfg(target_os = "windows")]
fn schedule_reload_after_permission(app: Option<AppHandle>) {
    if let Some(app) = app {
        let app_inner = app.clone();
        let _ = app.run_on_main_thread(move || {
            let _ = reload_active(&app_inner);
        });
    }
}

/// 把用户在权限提示条 / 站点权限面板里的选择同步进 WebView2 自己的权限库。
/// WebView2 会把 PermissionRequested 回调里给出的 DENY 记成站点级拒绝，重载后不再发事件；
/// 因此必须用 Profile4.SetPermissionState 覆盖（Some(true)=允许、Some(false)=拒绝、None=恢复默认/清除）。
#[cfg(target_os = "windows")]
fn set_webview2_permission(
    app: &AppHandle,
    origin: &str,
    kind: &str,
    allowed: Option<bool>,
    reload_after: bool,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Profile4, ICoreWebView2_13, COREWEBVIEW2_PERMISSION_KIND_AUTOPLAY,
        COREWEBVIEW2_PERMISSION_KIND_LOCAL_FONTS,
        COREWEBVIEW2_PERMISSION_KIND_MIDI_SYSTEM_EXCLUSIVE_MESSAGES,
        COREWEBVIEW2_PERMISSION_KIND_MULTIPLE_AUTOMATIC_DOWNLOADS,
        COREWEBVIEW2_PERMISSION_KIND_OTHER_SENSORS, COREWEBVIEW2_PERMISSION_KIND_WINDOW_MANAGEMENT,
        COREWEBVIEW2_PERMISSION_STATE_ALLOW, COREWEBVIEW2_PERMISSION_STATE_DEFAULT,
        COREWEBVIEW2_PERMISSION_STATE_DENY,
    };
    use webview2_com::SetPermissionStateCompletedHandler;
    use windows::core::{Interface, PCWSTR};
    // WebView2 的“其他权限”实际是一组细分权限；应用层把它们合并展示成 other，
    // 落库时必须逐个写进 Profile4，否则“其他权限”永远只是内存里的摆设。
    let kinds: Vec<_> = if kind == "other" {
        vec![
            COREWEBVIEW2_PERMISSION_KIND_AUTOPLAY,
            COREWEBVIEW2_PERMISSION_KIND_LOCAL_FONTS,
            COREWEBVIEW2_PERMISSION_KIND_MIDI_SYSTEM_EXCLUSIVE_MESSAGES,
            COREWEBVIEW2_PERMISSION_KIND_MULTIPLE_AUTOMATIC_DOWNLOADS,
            COREWEBVIEW2_PERMISSION_KIND_OTHER_SENSORS,
            COREWEBVIEW2_PERMISSION_KIND_WINDOW_MANAGEMENT,
        ]
    } else if let Some(kind_enum) = permission_kind_from_name(kind) {
        vec![kind_enum]
    } else {
        if reload_after {
            let _ = reload_active(app);
        }
        return;
    };
    let Some(wv) = active_webview(app) else {
        return;
    };
    let state = match allowed {
        Some(true) => COREWEBVIEW2_PERMISSION_STATE_ALLOW,
        Some(false) => COREWEBVIEW2_PERMISSION_STATE_DENY,
        None => COREWEBVIEW2_PERMISSION_STATE_DEFAULT,
    };
    let origin_owned = origin.to_string();
    let app_for_reload = if reload_after { Some(app.clone()) } else { None };
    let _ = wv.with_webview(move |pw| {
        let controller = pw.controller();
        let Ok(core) = (unsafe { controller.CoreWebView2() }) else {
            schedule_reload_after_permission(app_for_reload.clone());
            return;
        };
        let core13: ICoreWebView2_13 = match core.cast() {
            Ok(x) => x,
            Err(e) => {
                log::warn!("[embedded-browser-dock] 权限同步失败(CoreWebView2_13 不可用): {e}");
                schedule_reload_after_permission(app_for_reload.clone());
                return;
            }
        };
        let Ok(profile) = (unsafe { core13.Profile() }) else {
            schedule_reload_after_permission(app_for_reload.clone());
            return;
        };
        let profile4: ICoreWebView2Profile4 = match profile.cast() {
            Ok(x) => x,
            Err(e) => {
                log::warn!("[embedded-browser-dock] 权限同步失败(Profile4 不可用): {e}");
                schedule_reload_after_permission(app_for_reload.clone());
                return;
            }
        };
        let wide: Vec<u16> = origin_owned.encode_utf16().chain(std::iter::once(0)).collect();
        let pending = std::sync::Arc::new(std::sync::atomic::AtomicUsize::new(kinds.len()));
        for kind_enum in kinds {
            let pending_for_handler = pending.clone();
            let app_for_handler = app_for_reload.clone();
            let handler = SetPermissionStateCompletedHandler::create(Box::new(move |hr| {
                if let Err(e) = hr {
                    log::warn!("[embedded-browser-dock] 权限同步回调失败: {e}");
                }
                if pending_for_handler.fetch_sub(1, Ordering::SeqCst) == 1 {
                    // 必须等最后一个权限写完 WebView2 权限库再重载，否则页面可能仍按旧状态加载。
                    schedule_reload_after_permission(app_for_handler.clone());
                }
                Ok(())
            }));
            if let Err(e) = unsafe {
                profile4.SetPermissionState(kind_enum, PCWSTR(wide.as_ptr()), state, &handler)
            } {
                log::warn!("[embedded-browser-dock] 权限同步调用失败: {e}");
                if pending.fetch_sub(1, Ordering::SeqCst) == 1 {
                    schedule_reload_after_permission(app_for_reload.clone());
                }
            }
        }
    });
}

#[cfg(not(target_os = "windows"))]
fn set_webview2_permission(
    app: &AppHandle,
    _origin: &str,
    _kind: &str,
    _allowed: Option<bool>,
    reload_after: bool,
) {
    if reload_after {
        let _ = reload_active(app);
    }
}

fn permissions_store(app: &AppHandle) -> &'static Mutex<HashMap<String, bool>> {
    DOCK_PERMISSIONS.get_or_init(|| {
        let loaded = std::fs::read_to_string(dock_data_file(
            app,
            &DOCK_PERMISSIONS_FILE,
            "dock-permissions.json",
        ))
        .ok()
        .and_then(|raw| serde_json::from_str::<HashMap<String, bool>>(&raw).ok())
        .unwrap_or_default();
        Mutex::new(loaded)
    })
}

fn save_permissions(app: &AppHandle) {
    let snapshot = permissions_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    if let Ok(text) = serde_json::to_string(&snapshot) {
        write_json_atomic(
            dock_data_file(app, &DOCK_PERMISSIONS_FILE, "dock-permissions.json"),
            &text,
        );
    }
}

/// 读取权限状态：先查本次运行临时授权，再查持久化记忆；None = 从未决定，需要询问用户。
fn permission_state(app: &AppHandle, origin: &str, kind: &str) -> Option<bool> {
    let key = permission_key(origin, kind);
    if let Some(v) = DOCK_SESSION_PERMISSIONS
        .get_or_init(|| Mutex::new(HashMap::new()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&key)
        .copied()
    {
        return Some(v);
    }
    permissions_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&key)
        .copied()
}

fn permission_map_for(origin: &str, map: &HashMap<String, bool>) -> serde_json::Map<String, Value> {
    let session = DOCK_SESSION_PERMISSIONS
        .get_or_init(|| Mutex::new(HashMap::new()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    let mut out = serde_json::Map::new();
    for kind in DOCK_PERMISSION_KINDS {
        let key = permission_key(origin, kind);
        let allowed = session
            .get(&key)
            .copied()
            .or_else(|| map.get(&key).copied())
            .unwrap_or(false);
        out.insert(kind.to_string(), Value::Bool(allowed));
    }
    out
}

fn permission_sites_snapshot(app: &AppHandle) -> Vec<Value> {
    let map = permissions_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    let mut origins: Vec<String> = map
        .keys()
        .filter_map(|key| key.rsplit_once('|').map(|(origin, _)| origin.to_string()))
        .collect();
    origins.sort();
    origins.dedup();
    origins
        .into_iter()
        .map(|origin| {
            let perms = permission_map_for(&origin, &map);
            json!({ "origin": origin, "permissions": perms })
        })
        .collect()
}

/// 接管下载：统一存到 `Downloads\IHUI`，记录进度并推送前端；不再弹 WebView2
/// 自带下载窗。文件名优先 Content-Disposition，缺省取 URL 最后一段。
#[cfg(target_os = "windows")]
fn install_dock_downloads(
    app: &AppHandle,
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    tab_id: u64,
) {
    use webview2_com::{DownloadStartingEventHandler, StateChangedEventHandler};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2DownloadOperation, ICoreWebView2_4, COREWEBVIEW2_DOWNLOAD_STATE_COMPLETED,
        COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED,
    };
    use windows::core::{Interface, HSTRING, PCWSTR, PWSTR};
    let Ok(core4) = core.cast::<ICoreWebView2_4>() else {
        log::warn!("[embedded-browser-dock] 当前 WebView2 不支持下载事件接口");
        return;
    };

    let app_start = app.clone();
    let handler = DownloadStartingEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let dir = download_dir(&app_start);
        let _ = std::fs::create_dir_all(&dir);
        let op = unsafe { args.DownloadOperation()? };
        let mut raw_url = PWSTR::null();
        let _ = unsafe { op.Uri(&mut raw_url) };
        let url = if raw_url.is_null() {
            String::new()
        } else {
            unsafe { raw_url.to_string() }.unwrap_or_default()
        };
        let mut raw_cd = PWSTR::null();
        let _ = unsafe { op.ContentDisposition(&mut raw_cd) };
        let disposition = if raw_cd.is_null() {
            String::new()
        } else {
            unsafe { raw_cd.to_string() }.unwrap_or_default()
        };
        let name = file_name_from_disposition(&disposition, &url);
        let path = unique_download_path(&dir, &name);
        let path_text = path.to_string_lossy().to_string();
        let hpath = HSTRING::from(path_text.as_str());
        // 先设目标路径再标 Handled：WebView2 才会按我们给的落点写文件。
        let _ = unsafe { args.SetResultFilePath(PCWSTR(hpath.as_ptr())) };
        let _ = unsafe { args.SetHandled(true) };

        let id = format!(
            "{tab_id}-{}-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0),
            DOCK_DOWNLOAD_SEQ.fetch_add(1, Ordering::Relaxed) + 1
        );
        let mut total = 0i64;
        let _ = unsafe { op.TotalBytesToReceive(&mut total) };
        {
            DOCK_DOWNLOAD_OPS
                .get_or_init(|| Mutex::new(HashMap::new()))
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .insert(id.clone(), SendDownloadOp(op.clone()));
        }
        {
            let mut list = downloads_store(&app_start)
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            list.insert(
                0,
                DockDownload {
                    id: id.clone(),
                    tab_id,
                    url: url.clone(),
                    file_name: name,
                    path: path_text.clone(),
                    total,
                    received: 0,
                    state: "progress".to_string(),
                    paused: false,
                },
            );
            list.truncate(50);
        }
        emit_downloads(&app_start);

        let app_state = app_start.clone();
        let id_state = id.clone();
        let op_state: ICoreWebView2DownloadOperation = op.clone();
        let state_handler = StateChangedEventHandler::create(Box::new(move |_sender, _args| {
            let mut state = COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED;
            let _ = unsafe { op_state.State(&mut state) };
            let mut received = 0i64;
            let _ = unsafe { op_state.BytesReceived(&mut received) };
            let mut total = 0i64;
            let _ = unsafe { op_state.TotalBytesToReceive(&mut total) };
            let label = if state == COREWEBVIEW2_DOWNLOAD_STATE_COMPLETED {
                "completed"
            } else if state == COREWEBVIEW2_DOWNLOAD_STATE_INTERRUPTED {
                "interrupted"
            } else {
                "progress"
            };
            {
                let mut list = downloads_store(&app_state)
                    .lock()
                    .unwrap_or_else(|e| e.into_inner());
                if let Some(item) = list.iter_mut().find(|d| d.id == id_state) {
                    item.received = received;
                    item.total = total;
                    // WebView2 把「用户点暂停」也报成 INTERRUPTED：暂停标记必须先于
                    // 状态分支判断，且不能在收到这个事件时被清掉，否则任务会被误当成
                    // 中断结束（继续按钮消失、句柄被回收，无法续传）。
                    if label == "progress" {
                        item.state = "progress".to_string();
                    } else if item.paused && label == "interrupted" {
                        // 保持暂停中的“进行中/已暂停”展示，等待用户点继续或取消。
                    } else {
                        if label != "progress" {
                            item.paused = false;
                        }
                        item.state = label.to_string();
                    }
                }
            }
            let paused_kept = downloads_store(&app_state)
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .iter()
                .any(|d| d.id == id_state && d.paused && d.state == "progress");
            if label != "progress" && !paused_kept {
                if let Some(ops) = DOCK_DOWNLOAD_OPS.get() {
                    ops.lock().unwrap_or_else(|e| e.into_inner()).remove(&id_state);
                }
            }
            emit_downloads(&app_state);
            Ok(())
        }));
        let mut token = 0i64;
        let _ = unsafe { op.add_StateChanged(&state_handler, &mut token) };
        Ok(())
    }));
    let mut token = 0i64;
    let _ = unsafe { core4.add_DownloadStarting(&handler, &mut token) };
}

/// 把「自动填充表单 / 保存并自动填写密码 / 网站首选外观」同步到 WebView2 共享 Profile。
/// Profile 的这几个开关作用于整个用户配置目录，设置一次即对所有停靠标签生效；
/// 旧版 WebView2 运行时若没有该接口，只记录警告，不影响网页正常打开。
#[cfg(target_os = "windows")]
fn apply_dock_profile_settings(
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
) -> bool {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PREFERRED_COLOR_SCHEME_AUTO, COREWEBVIEW2_PREFERRED_COLOR_SCHEME_DARK,
        COREWEBVIEW2_PREFERRED_COLOR_SCHEME_LIGHT, ICoreWebView2Profile6, ICoreWebView2_13,
    };
    use windows::core::Interface;

    let settings = crate::browser_settings::current();
    let profile = core
        .cast::<ICoreWebView2_13>()
        .and_then(|core13| unsafe { core13.Profile() });
    let profile = match profile {
        Ok(p) => p,
        Err(e) => {
            log::warn!("[embedded-browser-dock] 当前 WebView2 取不到用户配置目录接口: {e}");
            return false;
        }
    };
    let mut ok = true;
    let scheme = match settings.preferred_color_scheme.as_str() {
        "light" => COREWEBVIEW2_PREFERRED_COLOR_SCHEME_LIGHT,
        "dark" => COREWEBVIEW2_PREFERRED_COLOR_SCHEME_DARK,
        _ => COREWEBVIEW2_PREFERRED_COLOR_SCHEME_AUTO,
    };
    if let Err(e) = unsafe { profile.SetPreferredColorScheme(scheme) } {
        log::warn!("[embedded-browser-dock] 设置网站外观失败: {e}");
        ok = false;
    }
    let profile6 = match profile.cast::<ICoreWebView2Profile6>() {
        Ok(p) => p,
        Err(e) => {
            log::warn!("[embedded-browser-dock] 当前 WebView2 不支持自动填充/密码保存接口: {e}");
            return false;
        }
    };
    if let Err(e) = unsafe { profile6.SetIsGeneralAutofillEnabled(settings.autofill_enabled) } {
        log::warn!("[embedded-browser-dock] 设置常规自动填充失败: {e}");
        ok = false;
    }
    if let Err(e) =
        unsafe { profile6.SetIsPasswordAutosaveEnabled(settings.password_save_enabled) }
    {
        log::warn!("[embedded-browser-dock] 设置密码保存失败: {e}");
        ok = false;
    }
    if ok {
        log::info!(
            "[embedded-browser-dock] 网站外观={} 自动填充={} 密码保存={} 已应用到 WebView2 Profile",
            settings.preferred_color_scheme,
            settings.autofill_enabled,
            settings.password_save_enabled
        );
    }
    ok
}

/// 设置保存后立即把网站外观/自动填充/密码保存应用到已有停靠标签（无需重启）。
pub fn apply_browser_profile_settings(app: &AppHandle) {
    #[cfg(target_os = "windows")]
    {
        for id in tab_ids(app) {
            let Some(wv) = app.get_webview(&tab_label(id)) else {
                continue;
            };
            let _ = wv.with_webview(|pw| {
                if let Ok(core) = unsafe { pw.controller().CoreWebView2() } {
                    let _ = apply_dock_profile_settings(&core);
                }
            });
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
    }
}

/// 跨域样式表响应改写（第 97 批）：页面内脚本无法读取跨域 CSSOM，由 WebView2 原生侧
/// 通过 CDP Fetch 域在响应阶段截获 stylesheet 响应，按当前标签容器的隐藏字体清单清洗
/// `@font-face local()` 后原样回填；未命中或读取失败一律放行，避免影响正常页面。
/// 同一个暂停请求只允许一个处理任务认领（WebView2 在导航切换或重复派发时可能对同一
/// requestId 再次投递 `Fetch.requestPaused`；第二个处理者再调 continue/fulfill 会报
/// 参数错误并把已放行请求误判成失败）。集合按最近 4096 条滚动，防止长会话无界增长。
#[cfg(target_os = "windows")]
fn dock_css_font_claim_request(tab_id: u64, request_id: &str) -> bool {
    static SEEN: OnceLock<Mutex<std::collections::HashSet<String>>> = OnceLock::new();
    let seen = SEEN.get_or_init(|| Mutex::new(std::collections::HashSet::new()));
    let mut guard = seen.lock().unwrap_or_else(|e| e.into_inner());
    if guard.len() >= 4096 {
        guard.clear();
    }
    guard.insert(format!("{tab_id}:{request_id}"))
}

#[cfg(target_os = "windows")]
async fn continue_paused_css_response(wv: &tauri::webview::Webview, request_id: &str) {
    let params = json!({ "requestId": request_id }).to_string();
    if let Err(e) = call_dock_cdp_method(wv, "Fetch.continueResponse", params.clone()).await {
        log::debug!("[embedded-browser-dock] Fetch.continueResponse 失败，改试 continueRequest: {e}");
        if let Err(e2) = call_dock_cdp_method(wv, "Fetch.continueRequest", params).await {
            let fail = json!({ "requestId": request_id, "errorReason": "Failed" }).to_string();
            match call_dock_cdp_method(wv, "Fetch.failRequest", fail).await {
                Ok(_) => log::warn!(
                    "[embedded-browser-dock] 样式表暂停请求放行失败，强制结束以免页面卡住: {e2}"
                ),
                Err(_) => log::debug!(
                    "[embedded-browser-dock] 样式表暂停请求已失效（导航取消或已处理），不再兜底: {e2}"
                ),
            }
        }
    }
}

#[cfg(target_os = "windows")]
async fn handle_css_font_request_paused(app: &AppHandle, tab_id: u64, raw_json: &str) {
    let Ok(event) = serde_json::from_str::<Value>(raw_json) else {
        return;
    };
    let Some(request_id) = event.get("requestId").and_then(Value::as_str) else {
        return;
    };
    if !dock_css_font_claim_request(tab_id, request_id) {
        log::debug!(
            "[embedded-browser-dock] 忽略重复的样式表暂停事件 tab={tab_id} requestId={request_id}"
        );
        return;
    }
    let Some(wv) = app.get_webview(&tab_label(tab_id)) else {
        return;
    };
    let blocked = dock_request_blocked_local_fonts_for(tab_id);
    if blocked.is_empty() {
        continue_paused_css_response(&wv, request_id).await;
        return;
    }
    let status = event
        .get("responseStatusCode")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    if !(200..=299).contains(&status) {
        continue_paused_css_response(&wv, request_id).await;
        return;
    }
    let body_params = json!({ "requestId": request_id }).to_string();
    let body_res = match call_dock_cdp_method(&wv, "Fetch.getResponseBody", body_params).await {
        Ok(v) => v,
        Err(e) => {
            log::debug!("[embedded-browser-dock] 跨域样式表读响应体失败，放行: {e}");
            continue_paused_css_response(&wv, request_id).await;
            return;
        }
    };
    let Some(body_text) = body_res.get("body").and_then(Value::as_str) else {
        continue_paused_css_response(&wv, request_id).await;
        return;
    };
    let is_base64 = body_res
        .get("base64Encoded")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let raw_bytes = if is_base64 {
        use base64::Engine;
        match base64::engine::general_purpose::STANDARD.decode(body_text) {
            Ok(v) => v,
            Err(_) => {
                continue_paused_css_response(&wv, request_id).await;
                return;
            }
        }
    } else {
        body_text.as_bytes().to_vec()
    };
    let content_type = event
        .get("responseHeaders")
        .and_then(Value::as_array)
        .and_then(|list| {
            list.iter().find_map(|header| {
                let name = header.get("name").and_then(Value::as_str)?;
                if name.eq_ignore_ascii_case("content-type") {
                    header.get("value").and_then(Value::as_str).map(str::to_string)
                } else {
                    None
                }
            })
        });
    let Some(rewritten) = rewrite_css_local_fonts_response(&raw_bytes, &blocked, content_type.as_deref())
    else {
        continue_paused_css_response(&wv, request_id).await;
        return;
    };
    let mut headers: Vec<Value> = Vec::new();
    if let Some(list) = event.get("responseHeaders").and_then(Value::as_array) {
        for header in list {
            let name = header.get("name").and_then(Value::as_str).unwrap_or("");
            let value = header.get("value").and_then(Value::as_str).unwrap_or("");
            let lower = name.to_ascii_lowercase();
            if matches!(
                lower.as_str(),
                "content-length" | "content-encoding" | "transfer-encoding"
            ) {
                continue;
            }
            headers.push(json!({ "name": name, "value": value }));
        }
    }
    use base64::Engine;
    let encoded = base64::engine::general_purpose::STANDARD.encode(&rewritten);
    let fulfill = json!({
        "requestId": request_id,
        "responseCode": status,
        "responseHeaders": headers,
        "body": encoded,
    })
    .to_string();
    match call_dock_cdp_method(&wv, "Fetch.fulfillRequest", fulfill).await {
        Ok(_) => {
            log::info!(
                "[embedded-browser-dock] 已重写跨域样式表 local() 字体源 tab={tab_id} url={}",
                event
                    .get("request")
                    .and_then(|r| r.get("url"))
                    .and_then(Value::as_str)
                    .unwrap_or("")
            );
        }
        Err(e) => {
            log::warn!("[embedded-browser-dock] 回填跨域样式表失败，改放行: {e}");
            continue_paused_css_response(&wv, request_id).await;
        }
    }
}

/// 已经成功开启样式表响应拦截的标签（每个 WebView 只注册一次 Fetch 域事件）。
#[cfg(target_os = "windows")]
fn dock_css_font_intercept_tabs() -> &'static Mutex<std::collections::HashSet<u64>> {
    static SET: OnceLock<Mutex<std::collections::HashSet<u64>>> = OnceLock::new();
    SET.get_or_init(|| Mutex::new(std::collections::HashSet::new()))
}

#[cfg(target_os = "windows")]
fn enable_dock_css_font_intercept_core(
    app: &AppHandle,
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    tab_id: u64,
    notify: Option<std::sync::mpsc::Sender<Result<(), String>>>,
) -> windows::core::Result<()> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use webview2_com::DevToolsProtocolEventReceivedEventHandler;
    use windows_core::HSTRING;
    {
        let inserted = dock_css_font_intercept_tabs()
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(tab_id);
        if !inserted {
            if let Some(tx) = notify {
                let _ = tx.send(Ok(()));
            }
            return Ok(());
        }
    }
    let app_evt = app.clone();
    let handler = DevToolsProtocolEventReceivedEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut raw = windows_core::PWSTR::null();
        if unsafe { args.ParameterObjectAsJson(&mut raw) }.is_ok() {
            if let Ok(json) = unsafe { raw.to_string() } {
                let app_task = app_evt.clone();
                tauri::async_runtime::spawn(async move {
                    handle_css_font_request_paused(&app_task, tab_id, &json).await;
                });
            }
        }
        Ok(())
    }));
    let receiver = match unsafe {
        core.GetDevToolsProtocolEventReceiver(&HSTRING::from("Fetch.requestPaused"))
    } {
        Ok(r) => r,
        Err(e) => {
            dock_css_font_intercept_tabs()
                .lock()
                .unwrap_or_else(|er| er.into_inner())
                .remove(&tab_id);
            if let Some(tx) = notify {
                let _ = tx.send(Err(format!("订阅 Fetch.requestPaused 失败: {e}")));
            }
            return Err(e);
        }
    };
    let mut token = 0i64;
    if let Err(e) = unsafe { receiver.add_DevToolsProtocolEventReceived(&handler, &mut token) } {
        dock_css_font_intercept_tabs()
            .lock()
            .unwrap_or_else(|er| er.into_inner())
            .remove(&tab_id);
        if let Some(tx) = notify {
            let _ = tx.send(Err(format!("注册 Fetch.requestPaused 回调失败: {e}")));
        }
        return Err(e);
    }
    // 订阅随 WebView 存续，保留引用直到销毁
    std::mem::forget(receiver);
    std::mem::forget(handler);
    let params = json!({
        "patterns": [{
            "urlPattern": "*",
            "resourceType": "Stylesheet",
            "requestStage": "Response"
        }]
    })
    .to_string();
    let notify_done = notify;
    let enable_handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |hr, _raw| {
        let outcome = match hr {
            Ok(()) => Ok(()),
            Err(e) => Err(format!("Fetch.enable 失败: {e}")),
        };
        if outcome.is_err() {
            dock_css_font_intercept_tabs()
                .lock()
                .unwrap_or_else(|er| er.into_inner())
                .remove(&tab_id);
        }
        if let Some(tx) = notify_done {
            let _ = tx.send(outcome);
        }
        Ok(())
    }));
    match unsafe {
        core.CallDevToolsProtocolMethod(
            &HSTRING::from("Fetch.enable"),
            &HSTRING::from(params.as_str()),
            &enable_handler,
        )
    } {
        Ok(()) => {
            std::mem::forget(enable_handler);
            Ok(())
        }
        Err(e) => {
            dock_css_font_intercept_tabs()
                .lock()
                .unwrap_or_else(|er| er.into_inner())
                .remove(&tab_id);
            log::warn!("[embedded-browser-dock] 开启样式表响应拦截失败: {e}");
            Err(e)
        }
    }
}

/// 新标签创建早期调用：仅对配置了字体隔离档位且本机确有需隐藏字体的容器开启响应拦截，
/// 普通标签不注册 Fetch 域，避免所有样式表多一次暂停/放行往返。
#[cfg(target_os = "windows")]
fn install_dock_css_font_intercept(
    app: &AppHandle,
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    tab_id: u64,
    has_blocked: bool,
) {
    if !has_blocked {
        return;
    }
    if let Err(e) = enable_dock_css_font_intercept_core(app, core, tab_id, None) {
        log::warn!("[embedded-browser-dock] 样式表响应拦截未开启 tab={tab_id}: {e}");
    }
}

/// 已有标签更新容器字体档位后、reload 之前调用：等待 Fetch.enable 回执再放行刷新，
/// 保证从“无字体档位”切换到“有字体档位”时跨域样式表也立即进入改写范围。
#[cfg(target_os = "windows")]
async fn ensure_dock_css_font_intercept_on_webview(
    app: &AppHandle,
    tab_id: u64,
) -> Result<(), String> {
    if dock_css_font_intercept_tabs()
        .lock()
        .ok()
        .map(|s| s.contains(&tab_id))
        .unwrap_or(false)
    {
        return Ok(());
    }
    if dock_request_blocked_local_fonts_for(tab_id).is_empty() {
        return Ok(());
    }
    let Some(wv) = app.get_webview(&tab_label(tab_id)) else {
        return Ok(());
    };
    let app_clone = app.clone();
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            enable_dock_css_font_intercept_core(&app_clone, &core, tab_id, Some(tx))
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("准备样式表响应拦截失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("准备样式表响应拦截失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(Duration::from_secs(3))
    })
    .await
    .map_err(|e| format!("等待样式表响应拦截就绪失败: {e}"))?;
    match waited {
        Ok(Ok(())) => Ok(()),
        Ok(Err(e)) => Err(e),
        Err(_) => Err("等待 Fetch.enable 回执超时".to_string()),
    }
}

/// 字体隔离期间同时关闭该标签 HTTP 缓存并让页面请求绕过 ServiceWorker：
/// ① CDP `Network.setCacheDisabled`：否则先以允许宿主字体的档位访问后，样式表已进入
/// HTTP 缓存；切换到需要隐藏宿主字体的档位再刷新时，缓存直接供给样式表，根本不产生
/// 网络请求，响应拦截里的 local() 字体清洗完全没有机会执行。
/// ② CDP `Network.setBypassServiceWorker`：站点 ServiceWorker 若用 CacheStorage 缓存
/// 样式表并直接 respondWith 返回，请求不再稳定进入网络层，响应拦截与后续清理链路都
/// 可能被绕开（例如流式响应/不透明响应等边界）；显式旁路 ServiceWorker 让页面子资源
/// 重新走网络并经 Fetch 响应拦截清洗。仅在确有屏蔽字体时启用，避免拖累普通标签。
fn dock_font_isolation_cache_cdp_calls(disabled: bool) -> Vec<(&'static str, String)> {
    vec![
        ("Network.enable", "{}".to_string()),
        (
            "Network.setCacheDisabled",
            json!({ "cacheDisabled": disabled }).to_string(),
        ),
        (
            "Network.setBypassServiceWorker",
            json!({ "bypass": disabled }).to_string(),
        ),
    ]
}

/// 已有 WebView 的容器字体档位切换后确保开启响应拦截（非 Windows 为空实现）。
#[cfg(not(target_os = "windows"))]
async fn ensure_dock_css_font_intercept_on_webview(
    _app: &AppHandle,
    _tab_id: u64,
) -> Result<(), String> {
    Ok(())
}

/// 挂载广告/跟踪请求拦截与自定义请求规则：所有请求先经过 allow 规则放行（可附带请求头改写），
/// 再依次匹配自定义 block/mock/redirect 规则与内置广告拦截。mock 返回本地伪造响应，
/// redirect 返回 3xx + Location，block 返回 403 空响应；每次命中都记入统计。
/// 内置开关每次判定时现读设置，用户关掉后无需重建标签立即放行（自定义规则仍生效）。
#[cfg(target_os = "windows")]
fn install_dock_adblock(
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    environment: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Environment,
    tab_id: u64,
) {
    use crate::browser_adblock::{resolve_and_record, RuleDecision};
    use webview2_com::WebResourceRequestedEventHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL;
    use windows::core::{w, HSTRING, PCWSTR, PWSTR};
    use windows::Win32::System::Com::StructuredStorage::CreateStreamOnHGlobal;
    use windows::Win32::System::Com::IStream;

    fn reason_phrase(status: u16) -> &'static str {
        match status {
            200 => "OK",
            201 => "Created",
            202 => "Accepted",
            204 => "No Content",
            206 => "Partial Content",
            301 => "Moved Permanently",
            302 => "Found",
            303 => "See Other",
            304 => "Not Modified",
            307 => "Temporary Redirect",
            308 => "Permanent Redirect",
            400 => "Bad Request",
            401 => "Unauthorized",
            403 => "Forbidden",
            404 => "Not Found",
            405 => "Method Not Allowed",
            409 => "Conflict",
            422 => "Unprocessable Entity",
            429 => "Too Many Requests",
            500 => "Internal Server Error",
            502 => "Bad Gateway",
            503 => "Service Unavailable",
            504 => "Gateway Timeout",
            _ => "OK",
        }
    }

    /// 写进内存流并返回可交给 CreateWebResourceResponse 的 IStream。
    fn stream_from_body(body: &str) -> Option<IStream> {
        let stream: IStream = unsafe { CreateStreamOnHGlobal(Default::default(), true) }.ok()?;
        let bytes = body.as_bytes();
        if !bytes.is_empty() {
            let mut written: u32 = 0;
            let hr = unsafe {
                stream.Write(
                    bytes.as_ptr() as *const core::ffi::c_void,
                    bytes.len() as u32,
                    Some(&mut written),
                )
            };
            if hr.is_err() {
                return None;
            }
        }
        let _ = unsafe {
            stream.Seek(0, windows::Win32::System::Com::STREAM_SEEK_SET, None)
        };
        Some(stream)
    }

    let env_handler = environment.clone();
    let handler = WebResourceRequestedEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let Ok(request) = (unsafe { args.Request() }) else {
            return Ok(());
        };
        // Worker 脚本请求不走 CDP 顶层 locale 覆盖；复用本处已挂载的全量请求拦截，
        // 为 WebView2 请求事件可见的文档/子帧/同进程 Worker 请求补齐容器语言头。
        if let Some(accept_language) = dock_request_accept_language_for(tab_id) {
            if let Ok(headers) = unsafe { request.Headers() } {
                let hname = HSTRING::from("Accept-Language");
                let hvalue = HSTRING::from(accept_language.as_str());
                if let Err(e) = unsafe {
                    headers.SetHeader(PCWSTR(hname.as_ptr()), PCWSTR(hvalue.as_ptr()))
                } {
                    log::debug!(
                        "[embedded-browser-dock] 标签 {tab_id} 改写 Accept-Language 失败: {e}"
                    );
                }
            }
        }
        if let Some(identity) = dock_request_ua_identity_for(tab_id) {
            if let Ok(headers) = unsafe { request.Headers() } {
                let set_header = |name: &str, value: &str| {
                    let hname = HSTRING::from(name);
                    let hvalue = HSTRING::from(value);
                    let _ = unsafe {
                        headers.SetHeader(PCWSTR(hname.as_ptr()), PCWSTR(hvalue.as_ptr()))
                    };
                };
                set_header("User-Agent", identity.user_agent.as_str());
                match identity.client_hints.as_ref() {
                    Some(hints) => {
                        set_header("Sec-CH-UA", hints.sec_ch_ua.as_str());
                        set_header("Sec-CH-UA-Mobile", hints.sec_ch_ua_mobile.as_str());
                        set_header("Sec-CH-UA-Platform", hints.sec_ch_ua_platform.as_str());
                        // 高熵提示只在站点通过 Accept-CH 主动请求时覆盖；不主动凭空添加，
                        // 避免与真实 Chrome 未协商时的请求头集合不一致。
                        let high: [(&str, &String); 8] = [
                            ("Sec-CH-UA-Full-Version", &hints.full_version),
                            ("Sec-CH-UA-Full-Version-List", &hints.full_version_list),
                            ("Sec-CH-UA-Platform-Version", &hints.platform_version),
                            ("Sec-CH-UA-Arch", &hints.architecture),
                            ("Sec-CH-UA-Bitness", &hints.bitness),
                            ("Sec-CH-UA-Model", &hints.model),
                            ("Sec-CH-UA-WoW64", &hints.wow64),
                            ("Sec-CH-UA-Form-Factors", &hints.form_factors),
                        ];
                        for (name, value) in high {
                            let hname = HSTRING::from(name);
                            let mut present = windows::core::BOOL(0);
                            if unsafe {
                                headers.Contains(PCWSTR(hname.as_ptr()), &mut present)
                            }
                            .is_ok()
                                && present.as_bool()
                            {
                                set_header(name, value.as_str());
                            }
                        }
                    }
                    None => {
                        // 非 Chromium UA 在真实浏览器没有 Client Hints，移除 OOPIF 宿主进程补出的头。
                        for name in DOCK_CLIENT_HINT_HEADERS {
                            let hname = HSTRING::from(name);
                            let _ = unsafe { headers.RemoveHeader(PCWSTR(hname.as_ptr())) };
                        }
                    }
                }
            }
        }
        let mut raw = PWSTR::null();
        if unsafe { request.Uri(&mut raw) }.is_err() || raw.is_null() {
            return Ok(());
        }
        let uri = unsafe { raw.to_string() }.unwrap_or_default();
        // SharedWorker / ServiceWorker 引导脚本：页面侧把同源脚本 URL 附上包装标记，
        // 这里直接返回“容器 Worker 前置脚本 + 原脚本 importScripts/import”的同源 JS 响应，
        // 不请求远端、不改变原脚本目录与默认 scope，使两类 Worker 命中同一容器指纹。
        if let Some(wrapped) = dock_worker_wrapper_script(tab_id, &uri) {
            let stream = stream_from_body(&wrapped);
            let response = unsafe {
                env_handler.CreateWebResourceResponse(
                    stream.as_ref(),
                    200,
                    w!("OK"),
                    w!("Content-Type: text/javascript; charset=utf-8\r\nCache-Control: no-store\r\n"),
                )
            };
            match response {
                Ok(response) => {
                    let _ = unsafe { args.SetResponse(&response) };
                    log::debug!(
                        "[embedded-browser-dock] 标签 {tab_id} 已返回 Worker 引导脚本（{} 字节）: {uri}",
                        wrapped.len()
                    );
                }
                Err(e) => {
                    log::warn!("[embedded-browser-dock] 构造 Worker 引导脚本响应失败: {e}");
                }
            }
            return Ok(());
        }
        let builtin_enabled = crate::browser_settings::current().block_ads;
        let plan = resolve_and_record(&uri, builtin_enabled);

        // allow：放行，并把规则里的请求头改写应用到本次请求。
        if plan.decision.is_none() && plan.matched_action == "allow" {
            if !plan.set_request_headers.is_empty() || !plan.remove_request_headers.is_empty() {
                if let Ok(headers) = unsafe { request.Headers() } {
                    for name in &plan.remove_request_headers {
                        let hname = HSTRING::from(name.as_str());
                        let _ = unsafe { headers.RemoveHeader(PCWSTR(hname.as_ptr())) };
                    }
                    for (name, value) in &plan.set_request_headers {
                        let hname = HSTRING::from(name.as_str());
                        let hvalue = HSTRING::from(value.as_str());
                        let _ = unsafe {
                            headers.SetHeader(PCWSTR(hname.as_ptr()), PCWSTR(hvalue.as_ptr()))
                        };
                    }
                    log::debug!(
                        "[embedded-browser-dock] 标签 {tab_id} 已改写请求头（规则 {}）: {uri}",
                        plan.matched_rule.clone().unwrap_or_default()
                    );
                }
            }
            return Ok(());
        }

        let Some(decision) = plan.decision.clone() else {
            return Ok(());
        };

        match &decision {
            RuleDecision::Builtin | RuleDecision::Custom(_) => {
                let (reason, source) = match &decision {
                    RuleDecision::Builtin => (
                        HSTRING::from("Blocked by IHUI AdBlock"),
                        "内置广告拦截".to_string(),
                    ),
                    RuleDecision::Custom(id) => (
                        HSTRING::from("Blocked by IHUI Request Rule"),
                        format!("自定义请求规则 {id}"),
                    ),
                    _ => unreachable!(),
                };
                let response = unsafe {
                    env_handler.CreateWebResourceResponse(
                        None::<&IStream>,
                        403,
                        PCWSTR(reason.as_ptr()),
                        w!("Content-Type: text/plain\r\n"),
                    )
                };
                if let Ok(response) = response {
                    let _ = unsafe { args.SetResponse(&response) };
                    log::debug!(
                        "[embedded-browser-dock] 标签 {tab_id} 已拦截请求（{source}）: {uri}"
                    );
                }
            }
            RuleDecision::Mock(id) => {
                let status = plan.status.unwrap_or(200);
                let reason = HSTRING::from(reason_phrase(status));
                let mut headers_raw = String::new();
                let has_ct = plan
                    .headers
                    .keys()
                    .any(|k| k.eq_ignore_ascii_case("content-type"));
                if !has_ct {
                    let ct = if plan.content_type.trim().is_empty() {
                        "text/plain; charset=utf-8"
                    } else {
                        plan.content_type.trim()
                    };
                    headers_raw.push_str(&format!("Content-Type: {ct}\r\n"));
                }
                for (k, v) in &plan.headers {
                    headers_raw.push_str(&format!("{k}: {v}\r\n"));
                }
                let wide: Vec<u16> = headers_raw.encode_utf16().chain(Some(0)).collect();
                let stream = stream_from_body(&plan.body);
                let response = unsafe {
                    env_handler.CreateWebResourceResponse(
                        stream.as_ref(),
                        status as i32,
                        PCWSTR(reason.as_ptr()),
                        PCWSTR(wide.as_ptr()),
                    )
                };
                match response {
                    Ok(response) => {
                        let _ = unsafe { args.SetResponse(&response) };
                        log::debug!(
                            "[embedded-browser-dock] 标签 {tab_id} 已返回本地模拟响应（规则 {id}, {status}, {} 字节）: {uri}",
                            plan.body.len()
                        );
                    }
                    Err(e) => {
                        log::warn!("[embedded-browser-dock] 构造模拟响应失败（规则 {id}）: {e}");
                    }
                }
            }
            RuleDecision::Redirect(id) => {
                let status = plan.status.unwrap_or(302);
                let reason = HSTRING::from(reason_phrase(status));
                let headers_raw = format!(
                    "Location: {}\r\nContent-Type: text/plain; charset=utf-8\r\n",
                    plan.redirect_to
                );
                let wide: Vec<u16> = headers_raw.encode_utf16().chain(Some(0)).collect();
                let response = unsafe {
                    env_handler.CreateWebResourceResponse(
                        None::<&IStream>,
                        status as i32,
                        PCWSTR(reason.as_ptr()),
                        PCWSTR(wide.as_ptr()),
                    )
                };
                if let Ok(response) = response {
                    let _ = unsafe { args.SetResponse(&response) };
                    log::debug!(
                        "[embedded-browser-dock] 标签 {tab_id} 已重定向（规则 {id}, {status} -> {}）: {uri}",
                        plan.redirect_to
                    );
                }
            }
        }
        Ok(())
    }));
    if let Err(e) =
        unsafe { core.AddWebResourceRequestedFilter(w!("*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL) }
    {
        log::warn!("[embedded-browser-dock] 安装请求拦截过滤规则失败: {e}");
        return;
    }
    let mut token = 0i64;
    if let Err(e) = unsafe { core.add_WebResourceRequested(&handler, &mut token) } {
        log::warn!("[embedded-browser-dock] 挂载请求拦截事件失败: {e}");
    }
}

/// 权限请求：默认拒绝并推送提示；用户在权限面板里放行后，页面重新请求即可通过。
#[cfg(target_os = "windows")]
fn install_dock_permissions(
    app: &AppHandle,
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
) {
    use webview2_com::PermissionRequestedEventHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PERMISSION_STATE_ALLOW, COREWEBVIEW2_PERMISSION_STATE_DENY,
    };
    use windows::core::PWSTR;

    let app_perm = app.clone();
    let handler = PermissionRequestedEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut raw_url = PWSTR::null();
        let _ = unsafe { args.Uri(&mut raw_url) };
        let raw_url = if raw_url.is_null() {
            String::new()
        } else {
            unsafe { raw_url.to_string() }.unwrap_or_default()
        };
        let origin = permission_origin(&raw_url);
        let mut kind = webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_PERMISSION_KIND_UNKNOWN_PERMISSION;
        let _ = unsafe { args.PermissionKind(&mut kind) };
        let name = permission_kind_name(kind);
        let decision = permission_state(&app_perm, &origin, name);
        let state = if decision == Some(true) {
            COREWEBVIEW2_PERMISSION_STATE_ALLOW
        } else {
            COREWEBVIEW2_PERMISSION_STATE_DENY
        };
        let _ = unsafe { args.SetState(state) };
        match decision {
            Some(true) => {}
            Some(false) => {
                let _ = app_perm.emit_to(
                    "main",
                    "embedded-browser://dock-permission",
                    json!({ "origin": origin, "kind": name, "allowed": false }),
                );
            }
            None => {
                // 从未决定过：先拒绝这一次并弹出授权条；用户选“仅本次/始终允许”后
                // 后端重载当前页面，页面再次请求时按已记录的决定放行。
                let request_id = new_token();
                DOCK_PENDING_PERMISSIONS
                    .get_or_init(|| Mutex::new(HashMap::new()))
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .insert(request_id.clone(), (origin.clone(), name.to_string()));
                let _ = app_perm.emit_to(
                    "main",
                    "embedded-browser://dock-permission-request",
                    json!({ "id": request_id, "origin": origin, "kind": name }),
                );
                // WebView2 会把本次自动 DENY 记成站点级记忆，导致用户暂不回答/刷新后
                // 下次访问直接拒绝且再也不弹授权条。这里在拒绝完当前请求后把 WebView2
                // 自己的状态恢复为 DEFAULT，让后续访问仍能重新请求并触发授权条。
                let reset_app = app_perm.clone();
                let reset_origin = origin.clone();
                let reset_name = name.to_string();
                let _ = app_perm.run_on_main_thread(move || {
                    set_webview2_permission(&reset_app, &reset_origin, &reset_name, None, false);
                });
            }
        }
        Ok(())
    }));
    let mut token = 0i64;
    let _ = unsafe { core.add_PermissionRequested(&handler, &mut token) };
}

/// 读取右侧浏览器的下载列表（含上次运行保留下来的已完成/中断记录）。
#[tauri::command]
pub fn embedded_browser_dock_downloads(app: AppHandle) -> Value {
    #[cfg(target_os = "windows")]
    refresh_download_progress(&app);
    json!({ "downloads": downloads_snapshot(&app) })
}

/// 清空下载记录；仍在进行的任务保留在列表里继续显示进度。
#[tauri::command]
pub fn embedded_browser_dock_downloads_clear(app: AppHandle) -> Value {
    {
        let mut list = downloads_store(&app)
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        list.retain(|d| d.state == "progress");
    }
    emit_downloads(&app);
    json!({ "downloads": downloads_snapshot(&app) })
}

/// 控制下载任务：pause / resume / cancel。
#[tauri::command]
pub fn embedded_browser_dock_download_action(
    app: AppHandle,
    id: String,
    action: String,
) -> Result<Value, String> {
    #[cfg(target_os = "windows")]
    {
        let op = DOCK_DOWNLOAD_OPS
            .get_or_init(|| Mutex::new(HashMap::new()))
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .get(&id)
            .cloned()
            .ok_or_else(|| "下载任务已结束或无法控制".to_string())?;
        if !matches!(action.as_str(), "pause" | "resume" | "cancel") {
            return Err(format!("不支持的下载操作: {action}"));
        }
        // 先把用户意图写进状态再调 WebView2：Pause()/Resume() 会同步派发
        // StateChanged（暂停也报 INTERRUPTED），标记必须先到位，事件回调才不会
        // 把“用户暂停”误判成“任务中断结束”。
        {
            let mut list = downloads_store(&app)
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            if let Some(item) = list.iter_mut().find(|d| d.id == id) {
                match action.as_str() {
                    "pause" => {
                        item.paused = true;
                        item.state = "progress".to_string();
                    }
                    "resume" => {
                        item.paused = false;
                        item.state = "progress".to_string();
                    }
                    "cancel" => {
                        item.paused = false;
                        item.state = "interrupted".to_string();
                    }
                    _ => {}
                }
            }
        }
        match action.as_str() {
            "pause" => unsafe { op.0.Pause().map_err(|e| format!("暂停下载失败: {e}"))? },
            "resume" => unsafe { op.0.Resume().map_err(|e| format!("继续下载失败: {e}"))? },
            "cancel" => unsafe { op.0.Cancel().map_err(|e| format!("取消下载失败: {e}"))? },
            _ => {}
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, &id, &action);
        return Err("当前平台不支持下载控制".to_string());
    }
    #[cfg(target_os = "windows")]
    if action == "cancel" {
        if let Some(ops) = DOCK_DOWNLOAD_OPS.get() {
            ops.lock().unwrap_or_else(|e| e.into_inner()).remove(&id);
        }
    }
    emit_downloads(&app);
    Ok(json!({ "downloads": downloads_snapshot(&app) }))
}

/// 打开指定的下载文件。
#[tauri::command]
pub fn embedded_browser_dock_open_download(path: String) -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg(&path)
        .spawn()
        .map_err(|e| format!("打开下载文件失败: {e}"))?;
    Ok(())
}

/// 在资源管理器中定位指定的下载文件。
#[tauri::command]
pub fn embedded_browser_dock_reveal_download(path: String) -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg(format!("/select,{path}"))
        .spawn()
        .map_err(|e| format!("打开下载目录失败: {e}"))?;
    Ok(())
}

/// 下载另存为：把已下载的文件复制到用户选择的新位置。
#[tauri::command]
pub fn embedded_browser_dock_save_file_as(source: String, target: String) -> Result<String, String> {
    let src = PathBuf::from(source.trim());
    let dst = PathBuf::from(target.trim());
    if source.trim().is_empty() || !src.is_file() {
        return Err("原下载文件不存在或已被移动".to_string());
    }
    if target.trim().is_empty() {
        return Err("请选择另存到的位置".to_string());
    }
    if src == dst {
        return Ok(dst.to_string_lossy().to_string());
    }
    if let Some(parent) = dst.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::copy(&src, &dst).map_err(|e| format!("另存下载文件失败: {e}"))?;
    Ok(dst.to_string_lossy().to_string())
}

/// 写入 base64 数据(页面截图落盘等)。
#[tauri::command]
pub fn embedded_browser_dock_save_base64(path: String, data_base64: String) -> Result<String, String> {
    use base64::Engine;
    let target = PathBuf::from(path.trim());
    if path.trim().is_empty() {
        return Err("保存路径不能为空".to_string());
    }
    if let Some(parent) = target.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let raw = data_base64
        .split_once(',')
        .map(|(_, b)| b)
        .unwrap_or(data_base64.as_str());
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(raw.trim())
        .map_err(|e| format!("图片数据解码失败: {e}"))?;
    std::fs::write(&target, bytes).map_err(|e| format!("写入文件失败: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

async fn active_page_source_dom(app: &AppHandle) -> Result<String, String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let script = "JSON.stringify({html:(document.documentElement?document.documentElement.outerHTML:'')})";
    let value = crate::embedded_browser_agent::eval_json_on(&wv, script, Duration::from_secs(6)).await?;
    Ok(value.get("html").and_then(Value::as_str).unwrap_or("").to_string())
}

/// 取服务器返回的原始网页源码：在页内 fetch 当前地址（带 cookie、优先命中缓存），
/// 结果写到 window 上再轮询回来——WebView2 的 ExecuteScript 不等 Promise，
/// 不能直接把 fetch 的返回值当脚本结果。
async fn active_page_source(app: &AppHandle) -> Result<String, String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let start_script = r##"(function(){
  try {
    __ihuiSourceProbe = { done: false, ok: false, text: '', error: '' };
    fetch(location.href, { credentials: 'include', cache: 'force-cache' }).then(function(r){
      return r.text().then(function(t){ return { ok: r.ok, status: r.status, text: t }; });
    }).then(function(x){
      __ihuiSourceProbe = { done: true, ok: x.ok, status: x.status, text: x.text, error: '' };
    }).catch(function(e){
      __ihuiSourceProbe = { done: true, ok: false, text: '', error: String((e && e.message) || e) };
    });
    return JSON.stringify({ started: true });
  } catch (e) {
    return JSON.stringify({ started: false, error: String((e && e.message) || e) });
  }
})()"##;
    let started = crate::embedded_browser_agent::eval_json_on(&wv, start_script, Duration::from_secs(5)).await;
    if started.is_ok() {
        let poll_script = "JSON.stringify((function(){var p=__ihuiSourceProbe||{};return {done:!!p.done,ok:!!p.ok,text:p.text||'',error:p.error||''};})())";
        for _ in 0..24 {
            let _ = tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_millis(120))).await;
            if let Ok(value) = crate::embedded_browser_agent::eval_json_on(&wv, poll_script, Duration::from_secs(4)).await {
                if value.get("done").and_then(Value::as_bool) == Some(true) {
                    let text = value.get("text").and_then(Value::as_str).unwrap_or("");
                    if !text.trim().is_empty() {
                        return Ok(text.to_string());
                    }
                    log::info!(
                        "[embedded-browser-dock] 原始源码 fetch 无内容，回退 DOM：{}",
                        value.get("error").and_then(Value::as_str).unwrap_or("")
                    );
                    break;
                }
            }
        }
    }
    // 站点禁止 fetch 自身、页面是内联文档或超时：回退到 DOM 序列化，保证“查看源码”始终有内容。
    active_page_source_dom(app).await
}

/// 读取当前页原始 HTML 源码(给“查看源码”面板用)；拿不到原始响应时回退 DOM 序列化。
#[tauri::command]
pub async fn embedded_browser_dock_page_source(app: AppHandle) -> Result<String, String> {
    active_page_source(&app).await
}

/// 用 WebView2 的 CDP `Page.captureSnapshot` 抓当前页的完整 MHTML（含图片/样式等资源）。
#[cfg(target_os = "windows")]
async fn active_page_mhtml(app: &AppHandle) -> Result<String, String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows_core::HSTRING;
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_ok = tx.clone();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx_ok.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |hr, raw: String| {
                let out = match hr {
                    Ok(()) => serde_json::from_str::<Value>(&raw)
                        .ok()
                        .and_then(|v| v.get("data").and_then(Value::as_str).map(str::to_string))
                        .filter(|s| !s.trim().is_empty())
                        .ok_or_else(|| "页面归档返回为空".to_string()),
                    Err(e) => Err(format!("页面归档失败: {e}")),
                };
                let _ = tx_handler.send(out);
                Ok(())
            }));
            unsafe {
                core.CallDevToolsProtocolMethod(
                    &HSTRING::from("Page.captureSnapshot"),
                    &HSTRING::from(r#"{"format":"mhtml"}"#),
                    &handler,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("抓取网页归档失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("抓取网页归档失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(12)))
        .await
        .map_err(|e| format!("等待网页归档失败: {e}"))?;
    match waited {
        Ok(Ok(data)) => Ok(data),
        Ok(Err(e)) => Err(e),
        Err(_) => Err("抓取网页归档超时".to_string()),
    }
}

#[cfg(not(target_os = "windows"))]
async fn active_page_mhtml(_app: &AppHandle) -> Result<String, String> {
    Err("网页归档仅支持 Windows(WebView2)".to_string())
}

/// 保存网页：`.mhtml/.mht` 用 CDP 抓完整 MHTML（含资源），`.html/.htm` 保存渲染后的 HTML。
#[tauri::command]
pub async fn embedded_browser_dock_save_page(app: AppHandle, path: String) -> Result<String, String> {
    let target = PathBuf::from(path.trim());
    if path.trim().is_empty() {
        return Err("保存路径不能为空".to_string());
    }
    let ext = target
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let body = if ext == "mhtml" || ext == "mht" {
        active_page_mhtml(&app).await?
    } else {
        active_page_source_dom(&app).await?
    };
    if let Some(parent) = target.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(&target, body.as_bytes()).map_err(|e| format!("保存网页失败: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

/// 阅读模式：白名单构建正文 DOM（保留标题/段落/图片/链接/列表/表格/代码），
/// 支持五语言标签与暗色主题；刷新同地址自动重注，退出时还原页面滚动。
const READER_SCRIPT: &str = r##"(function(){
  var CFG = __IHUI_READER_CONFIG__;
  var LBL = (CFG && CFG.labels) || {};
  function exitReader() {
    var old = document.getElementById('__ihui_reader_root');
    if (old) old.remove();
    try { document.documentElement.style.overflow = __IHUI_READER_PREV_OVERFLOW || ''; } catch (e) {}
    __IHUI_READER_ON = false;
  }
  try {
    if (document.getElementById('__ihui_reader_root')) {
      if (CFG && CFG.ensure) return JSON.stringify({ on: true });
      exitReader();
      return JSON.stringify({ on: false });
    }
    if (!document.body) return JSON.stringify({ on: false, error: 'document not ready' });
    var DROP = { SCRIPT:1, STYLE:1, NOSCRIPT:1, IFRAME:1, FORM:1, BUTTON:1, INPUT:1, SELECT:1, TEXTAREA:1, NAV:1, HEADER:1, FOOTER:1, ASIDE:1, SVG:1, CANVAS:1, VIDEO:1, AUDIO:1, OBJECT:1, EMBED:1, TEMPLATE:1 };
    var KEEP = { H1:1, H2:1, H3:1, H4:1, H5:1, H6:1, P:1, UL:1, OL:1, LI:1, BLOCKQUOTE:1, PRE:1, CODE:1, IMG:1, FIGURE:1, FIGCAPTION:1, A:1, STRONG:1, B:1, EM:1, I:1, BR:1, HR:1, TABLE:1, THEAD:1, TBODY:1, TR:1, TH:1, TD:1, SUP:1, SUB:1, SPAN:1, DIV:1 };
    function safeHref(h) {
      try {
        var u = new URL(String(h || ''), location.href);
        if (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'mailto:') return u.href;
      } catch (e) {}
      return '';
    }
    function safeImg(h) {
      try {
        var u = new URL(String(h || ''), location.href);
        if (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'data:') return u.href;
      } catch (e) {}
      return '';
    }
    function scoreOf(el) {
      if (!el || !el.innerText || el.innerText.trim().length < 20) return 0;
      var paragraphs = el.querySelectorAll('p').length;
      var headings = el.querySelectorAll('h1,h2,h3').length;
      var images = el.querySelectorAll('img').length;
      var lists = el.querySelectorAll('li').length;
      var weight = paragraphs * 5 + headings * 2 + images * 2 + lists;
      var len = el.innerText.trim().length;
      if (el.tagName === 'BODY') weight += 6;
      return weight + Math.min(40, Math.floor(len / 180));
    }
    var pool = [document.querySelector('article'), document.querySelector('main'), document.querySelector('[role="main"]'), document.querySelector('.article-content'), document.querySelector('.post-content'), document.querySelector('.entry-content')];
    var best = null, bestScore = -1;
    for (var i = 0; i < pool.length; i++) {
      if (!pool[i] || pool[i] === document.body) continue;
      var s = scoreOf(pool[i]);
      if (s > bestScore) { best = pool[i]; bestScore = s; }
    }
    if (!best || bestScore < 8) best = document.body;
    var article = best || document.body;
    var budget = 6000;
    function copyChildren(src, dst, depth) {
      if (depth > 32 || budget <= 0) return;
      for (var n = src.firstChild; n; n = n.nextSibling) {
        if (budget <= 0) break;
        convert(n, dst, depth + 1);
      }
    }
    function convert(node, out, depth) {
      if (!node || depth > 32 || budget <= 0) return;
      if (node.nodeType === 3) {
        var tx = node.nodeValue || '';
        if (tx.trim()) { budget--; out.appendChild(document.createTextNode(tx)); }
        return;
      }
      if (node.nodeType !== 1) return;
      var tag = String(node.tagName || '').toUpperCase();
      if (DROP[tag]) return;
      var noise = (String(node.className || '') + ' ' + String(node.id || '')).toLowerCase();
      if (/(^|[\s_-])(ad|ads|advert|advertisement|banner|promo|sponsor|share|social|comments?|related|recommend|subscribe|newsletter)([\s_-]|$)/.test(noise)) return;
      try {
        var st = window.getComputedStyle(node);
        if (st && (st.display === 'none' || st.visibility === 'hidden')) return;
      } catch (e) {}
      if (tag === 'IMG') {
        var src = safeImg(node.currentSrc || node.getAttribute('src') || node.getAttribute('data-src') || '');
        if (src) {
          budget--;
          var img = document.createElement('img');
          img.src = src;
          img.alt = node.getAttribute('alt') || '';
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          out.appendChild(img);
        }
        return;
      }
      if (tag === 'A') {
        var href = safeHref(node.getAttribute('href'));
        if (!href) { copyChildren(node, out, depth); return; }
        budget--;
        var a = document.createElement('a');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noreferrer noopener';
        copyChildren(node, a, depth);
        out.appendChild(a);
        return;
      }
      if (tag === 'PRE') {
        budget--;
        var pre = document.createElement('pre');
        var codeEl = node.querySelector('code');
        pre.textContent = String((node.innerText || codeEl || node).innerText || node.textContent || '');
        out.appendChild(pre);
        return;
      }
      if (!KEEP[tag]) { copyChildren(node, out, depth); return; }
      budget--;
      var el = document.createElement(tag.toLowerCase());
      copyChildren(node, el, depth);
      out.appendChild(el);
    }
    var contentBody = document.createElement('div');
    contentBody.className = 'rd-body';
    copyChildren(article, contentBody, 0);
    var hasText = (contentBody.textContent || '').trim().length > 0 || contentBody.querySelector('img') !== null;
    if (!hasText) {
      var plain = String((article.innerText || '').trim());
      if (plain) {
        var paras = plain.split(/\n{2,}/);
        for (var pi = 0; pi < paras.length && pi < 600; pi++) {
          if (!paras[pi].trim()) continue;
          var pp = document.createElement('p');
          pp.textContent = paras[pi].trim();
          contentBody.appendChild(pp);
        }
        hasText = true;
      }
    }
    var dark = !!(CFG && CFG.dark);
    var palette = dark
      ? { bg:'#15171a', fg:'#e6e8eb', title:'#f2f4f7', muted:'#9aa3ad', card:'#1e2228', border:'#363c45', code:'#1b2027', quote:'#a9b2bd' }
      : { bg:'#f6f3ec', fg:'#1f2328', title:'#111111', muted:'#6b6b63', card:'#ffffff', border:'#d8d4ca', code:'#ebe7dd', quote:'#55524b' };
    var root = document.createElement('div');
    root.id = '__ihui_reader_root';
    root.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:' + palette.bg + ';color:' + palette.fg + ';overflow:auto;padding:40px 20px 96px;box-sizing:border-box;';
    var sheet = document.createElement('style');
    sheet.textContent =
      '#__ihui_reader_root .rd-wrap{max-width:760px;margin:0 auto;font:18px/1.85 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;}' +
      '#__ihui_reader_root .rd-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;max-width:760px;margin:0 auto 18px;font:14px/1.4 -apple-system,"Microsoft YaHei",sans-serif;color:' + palette.muted + ';}' +
      '#__ihui_reader_root .rd-actions{display:flex;align-items:center;gap:8px;}' +
      '#__ihui_reader_root .rd-close,#__ihui_reader_root .rd-font{border:1px solid ' + palette.border + ';background:' + palette.card + ';color:' + palette.fg + ';border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit;}' +
      '#__ihui_reader_root .rd-font{padding:5px 10px;font-weight:600;}' +
      '#__ihui_reader_root .rd-close:disabled,#__ihui_reader_root .rd-font:disabled{opacity:.4;cursor:default;}' +
      '#__ihui_reader_root h1{font-size:1.56em;line-height:1.35;margin:0 0 24px;color:' + palette.title + ';}' +
      '#__ihui_reader_root h2{font-size:1.22em;line-height:1.45;margin:28px 0 10px;color:' + palette.title + ';}' +
      '#__ihui_reader_root h3{font-size:1.06em;line-height:1.45;margin:22px 0 8px;color:' + palette.title + ';}' +
      '#__ihui_reader_root p{margin:0 0 16px;}' +
      '#__ihui_reader_root a{color:#4f8ff7;text-decoration:underline;}' +
      '#__ihui_reader_root img{display:block;max-width:100%;height:auto;margin:14px auto;border-radius:8px;}' +
      '#__ihui_reader_root figure{margin:16px 0;}' +
      '#__ihui_reader_root figcaption{color:' + palette.muted + ';font-size:.78em;text-align:center;}' +
      '#__ihui_reader_root pre{white-space:pre-wrap;background:' + palette.code + ';padding:12px 14px;border-radius:8px;font-size:.78em;overflow:auto;}' +
      '#__ihui_reader_root code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}' +
      '#__ihui_reader_root blockquote{border-left:3px solid ' + palette.border + ';margin:0 0 16px;padding-left:14px;color:' + palette.quote + ';}' +
      '#__ihui_reader_root ul,#__ihui_reader_root ol{padding-left:1.6em;margin:0 0 16px;}' +
      '#__ihui_reader_root table{border-collapse:collapse;width:100%;margin:0 0 16px;font-size:.83em;}' +
      '#__ihui_reader_root th,#__ihui_reader_root td{border:1px solid ' + palette.border + ';padding:6px 10px;text-align:left;}' +
      '#__ihui_reader_root hr{border:none;border-top:1px solid ' + palette.border + ';margin:24px 0;}' +
      '#__ihui_reader_root .rd-empty{color:' + palette.muted + ';}';
    root.appendChild(sheet);
    var bar = document.createElement('div');
    bar.className = 'rd-bar';
    var tip = document.createElement('span');
    tip.textContent = LBL.title || '阅读模式';
    var actions = document.createElement('div');
    actions.className = 'rd-actions';
    var fontMinus = document.createElement('button');
    fontMinus.className = 'rd-font';
    fontMinus.type = 'button';
    fontMinus.textContent = 'A−';
    fontMinus.title = LBL.fontSmaller || '缩小字号';
    fontMinus.setAttribute('aria-label', fontMinus.title);
    var fontPlus = document.createElement('button');
    fontPlus.className = 'rd-font';
    fontPlus.type = 'button';
    fontPlus.textContent = 'A+';
    fontPlus.title = LBL.fontLarger || '放大字号';
    fontPlus.setAttribute('aria-label', fontPlus.title);
    var close = document.createElement('button');
    close.className = 'rd-close';
    close.type = 'button';
    close.textContent = LBL.exit || '退出阅读模式';
    close.onclick = exitReader;
    actions.appendChild(fontMinus);
    actions.appendChild(fontPlus);
    actions.appendChild(close);
    bar.appendChild(tip);
    bar.appendChild(actions);
    var wrap = document.createElement('div');
    wrap.className = 'rd-wrap';
    var MIN_FONT = 14, MAX_FONT = 24, FONT_STEP = 2, FONT_KEY = '__ihui_reader_font_size';
    var fontSize = 18;
    try {
      var savedFont = parseInt(window.localStorage.getItem(FONT_KEY) || '', 10);
      if (savedFont >= MIN_FONT && savedFont <= MAX_FONT) fontSize = savedFont;
    } catch (e) {}
    function applyFontSize(next, persist) {
      fontSize = Math.max(MIN_FONT, Math.min(MAX_FONT, next));
      wrap.style.fontSize = fontSize + 'px';
      fontMinus.disabled = fontSize <= MIN_FONT;
      fontPlus.disabled = fontSize >= MAX_FONT;
      if (persist) {
        try { window.localStorage.setItem(FONT_KEY, String(fontSize)); } catch (e) {}
      }
    }
    fontMinus.onclick = function () { applyFontSize(fontSize - FONT_STEP, true); };
    fontPlus.onclick = function () { applyFontSize(fontSize + FONT_STEP, true); };
    applyFontSize(fontSize, false);
    if (!hasText || !contentBody.querySelector('h1')) {
      var h1 = document.createElement('h1');
      h1.textContent = document.title || '';
      wrap.appendChild(h1);
    }
    if (hasText) {
      wrap.appendChild(contentBody);
    } else {
      var empty = document.createElement('p');
      empty.className = 'rd-empty';
      empty.textContent = LBL.empty || '这个页面没有可提取的正文。';
      wrap.appendChild(empty);
    }
    root.appendChild(bar);
    root.appendChild(wrap);
    __IHUI_READER_PREV_OVERFLOW = document.documentElement.style.overflow || '';
    document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(root);
    __IHUI_READER_ON = true;
    return JSON.stringify({ on: true });
  } catch (e) {
    return JSON.stringify({ on: false, error: String((e && e.message) || e) });
  }
})()"##;

static READER_TAB_STATE: Mutex<Option<HashMap<u64, (String, Value)>>> = Mutex::new(None);

fn reader_url_key(url: &str) -> String {
    url.split('#').next().unwrap_or(url).to_string()
}

fn reader_config(labels: Option<Value>, dark: Option<bool>) -> Value {
    let label_of = |key: &str, fallback: &str| -> String {
        labels
            .as_ref()
            .and_then(|v| v.get(key))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(fallback)
            .to_string()
    };
    json!({
        "labels": {
            "title": label_of("title", "阅读模式"),
            "exit": label_of("exit", "退出阅读模式"),
            "empty": label_of("empty", "这个页面没有可提取的正文。"),
            "fontSmaller": label_of("fontSmaller", "缩小字号"),
            "fontLarger": label_of("fontLarger", "放大字号")
        },
        "dark": dark.unwrap_or(false)
    })
}

fn render_reader_script(config: &Value) -> String {
    let cfg = serde_json::to_string(config).unwrap_or_else(|_| "{}".to_string());
    READER_SCRIPT.replace("__IHUI_READER_CONFIG__", &cfg)
}

fn reader_state_store() -> &'static Mutex<Option<HashMap<u64, (String, Value)>>> {
    {
        let mut guard = READER_TAB_STATE.lock().unwrap_or_else(|e| e.into_inner());
        if guard.is_none() {
            *guard = Some(HashMap::new());
        }
    }
    &READER_TAB_STATE
}

/// 当前标签加载完成后，如阅读模式原本开启且仍是同一地址，自动重新进入阅读模式
/// （刷新不丢阅读模式；跳到别的页面自动清掉旧状态）。
pub fn reinject_reader_if_needed(app: &AppHandle, id: u64, url: &str) {
    // 新建/恢复标签会先落一次 about:blank 的 Finished，不能把它当成“跳到别的页”
    // 而清掉刚转移过来的阅读模式状态。
    if url.trim().is_empty() || url == "about:blank" {
        return;
    }
    let key = reader_url_key(url);
    let config = {
        let mut guard = reader_state_store().lock().unwrap_or_else(|e| e.into_inner());
        let Some(map) = guard.as_mut() else { return };
        match map.get(&id).cloned() {
            Some((saved_url, cfg)) if saved_url == key => Some(cfg),
            Some(_) => {
                map.remove(&id);
                None
            }
            None => None,
        }
    };
    let Some(mut config) = config else { return };
    if let Some(obj) = config.as_object_mut() {
        obj.insert("ensure".to_string(), Value::Bool(true));
    }
    let app_owned = app.clone();
    tauri::async_runtime::spawn(async move {
        spawn_blocking_sleep(Duration::from_millis(180)).await;
        let Some(wv) = app_owned.get_webview(&tab_label(id)) else { return };
        let script = render_reader_script(&config);
        if let Ok(value) = crate::embedded_browser_agent::eval_json_on(&wv, &script, Duration::from_secs(5)).await {
            log::info!(
                "[embedded-browser-dock] 阅读模式自动重注 id={id} on={}",
                value.get("on").and_then(Value::as_bool).unwrap_or(false)
            );
        }
    });
}

/// 切换当前页的沉浸阅读模式(提取正文到干净浮层，再按一次退出)。
#[tauri::command]
pub async fn embedded_browser_dock_reader_mode(
    app: AppHandle,
    labels: Option<Value>,
    dark: Option<bool>,
) -> Result<bool, String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    // 阅读模式会重建页面主体 DOM：先还原整页翻译的原文，避免翻译状态指向已脱离文档的节点而无法恢复。
    let _ = crate::embedded_browser_agent::eval_json_on(
        &wv,
        TRANSLATE_RESTORE_SCRIPT,
        Duration::from_secs(3),
    )
    .await;
    let config = reader_config(labels, dark);
    let script = render_reader_script(&config);
    let value = crate::embedded_browser_agent::eval_json_on(&wv, &script, Duration::from_secs(5)).await?;
    if let Some(err) = value.get("error").and_then(Value::as_str) {
        if !err.is_empty() {
            return Err(format!("进入阅读模式失败: {err}"));
        }
    }
    let on = value.get("on").and_then(Value::as_bool).unwrap_or(false);
    let active_id = state(&app).active;
    let active_url = {
        let s = state(&app);
        s.active
            .and_then(|id| s.tabs.iter().find(|t| t.id == id))
            .map(|t| t.url.clone())
            .unwrap_or_default()
    };
    if let Some(id) = active_id {
        let mut guard = reader_state_store().lock().unwrap_or_else(|e| e.into_inner());
        let map = guard.get_or_insert_with(HashMap::new);
        if on {
            map.insert(id, (reader_url_key(&active_url), config));
        } else {
            map.remove(&id);
        }
    }
    Ok(on)
}

/// 显式设定阅读模式开关（AI 动作使用）：先探测当前状态，避免“切到目标态”被误做成来回切换。
pub async fn embedded_browser_dock_reader_set(
    app: AppHandle,
    enabled: Option<bool>,
    dark: Option<bool>,
) -> Result<bool, String> {
    if let Some(want) = enabled {
        if let Some(wv) = active_webview(&app) {
            let probe = r##"(function(){try{return JSON.stringify({on: !!__IHUI_READER_ON})}catch(e){return JSON.stringify({on:false})}})()"##;
            if let Ok(value) = crate::embedded_browser_agent::eval_json_on(
                &wv,
                probe,
                Duration::from_secs(3),
            )
            .await
            {
                let current = value.get("on").and_then(Value::as_bool).unwrap_or(false);
                if current == want {
                    return Ok(current);
                }
            }
        }
    }
    embedded_browser_dock_reader_mode(app, None, dark).await
}

const TRANSLATE_RESTORE_SCRIPT: &str = r##"(function(){
  try {
    var st = __ihuiTranslateState;
    if (!st || !st.active) {
      if (st) __ihuiTranslateState = null;
      return JSON.stringify({ ok: true, restored: false, count: 0 });
    }
    var count = 0;
    for (var i = 0; i < st.nodes.length; i++) {
      var it = st.nodes[i];
      if (it && it.node && it.node.isConnected) {
        try { it.node.nodeValue = it.original; count++; } catch (e) {}
      }
    }
    if (typeof st.prevLang === 'string') {
      try { document.documentElement.lang = st.prevLang; } catch (e) {}
    }
    __ihuiTranslateState = null;
    return JSON.stringify({ ok: true, restored: true, count: count });
  } catch (e) {
    return JSON.stringify({ ok: false, restored: false, error: String((e && e.message) || e) });
  }
})()"##;

const TRANSLATE_EXTRACT_TEMPLATE: &str = r##"(function(){
  try {
    var TARGET = __IHUI_TRANSLATE_TARGET__;
    var existing = __ihuiTranslateState;
    if (existing && existing.active) {
      return JSON.stringify({ ok: true, active: true, texts: [], count: 0, truncated: false });
    }
    var root = document.body;
    if (!root) return JSON.stringify({ ok: true, active: false, texts: [], count: 0, truncated: false });
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, SVG: 1, CANVAS: 1, IFRAME: 1, SELECT: 1, OPTION: 1, MATH: 1, TEMPLATE: 1 };
    var MAX_NODES = 500;
    var MAX_CHARS = 4800;
    var nodes = [];
    var unique = [];
    var seen = Object.create(null);
    var totalChars = 0;
    var truncated = false;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('svg, [contenteditable=""], [contenteditable="true"], .notranslate, [translate="no"], [data-ihui-translate-skip], [aria-hidden="true"]')) return NodeFilter.FILTER_REJECT;
        var cs = window.getComputedStyle ? window.getComputedStyle(p) : null;
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return NodeFilter.FILTER_REJECT;
        var raw = node.nodeValue || '';
        var t = raw.trim();
        if (t.length < 2) return NodeFilter.FILTER_REJECT;
        if (!/[\p{L}]/u.test(t)) return NodeFilter.FILTER_REJECT;
        if (TARGET.indexOf('zh') === 0) {
          var cjk = (t.match(/[\u3400-\u9fff]/g) || []).length;
          var latin = (t.match(/[A-Za-z]/g) || []).length;
          if (cjk >= 2 && cjk >= latin) return NodeFilter.FILTER_REJECT;
        } else if (TARGET === 'en') {
          if (/[A-Za-z]/.test(t) && !/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f]/.test(t)) return NodeFilter.FILTER_REJECT;
        } else if (TARGET === 'ja') {
          if (/[\u3040-\u30ff]/.test(t) && !/[A-Za-z]{2,}/.test(t)) return NodeFilter.FILTER_REJECT;
        } else if (TARGET === 'ko') {
          if (/[\uac00-\ud7af]/.test(t) && !/[A-Za-z]{2,}/.test(t)) return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      if (nodes.length >= MAX_NODES || totalChars >= MAX_CHARS) { truncated = true; break; }
      var original = n.nodeValue || '';
      var key = original.trim();
      if (!key) continue;
      totalChars += key.length;
      nodes.push({ node: n, original: original });
      if (!seen[key]) { seen[key] = 1; unique.push(key); }
    }
    __ihuiTranslateState = { active: false, target: TARGET, nodes: nodes };
    return JSON.stringify({
      ok: true,
      active: false,
      texts: unique,
      count: nodes.length,
      truncated: truncated,
      pageLang: (document.documentElement.lang || '').slice(0, 24),
      title: (document.title || '').slice(0, 120)
    });
  } catch (e) {
    return JSON.stringify({ ok: false, active: false, error: String((e && e.message) || e) });
  }
})()"##;

const TRANSLATE_APPLY_TEMPLATE: &str = r##"(function(){
  try {
    var st = __ihuiTranslateState;
    if (!st || !Array.isArray(st.nodes)) return JSON.stringify({ ok: false, error: '翻译状态丢失' });
    var map = __IHUI_TRANSLATE_MAP__;
    var target = __IHUI_TRANSLATE_TARGET__;
    var changed = 0;
    for (var i = 0; i < st.nodes.length; i++) {
      var it = st.nodes[i];
      if (!it || !it.node || !it.node.isConnected) continue;
      var key = (it.original || '').trim();
      if (!Object.prototype.hasOwnProperty.call(map, key)) continue;
      var tr = map[key];
      if (typeof tr !== 'string' || !tr) continue;
      var m = it.original.match(/^(\s*)([\s\S]*?)(\s*)$/);
      var lead = m ? m[1] : '';
      var tail = m ? m[3] : '';
      try {
        it.node.nodeValue = lead + tr.trim() + tail;
        changed++;
      } catch (e) {}
    }
    st.active = true;
    st.target = target;
    try {
      st.prevLang = document.documentElement.lang || '';
      document.documentElement.lang = target;
    } catch (e) {}
    return JSON.stringify({ ok: true, changed: changed });
  } catch (e) {
    return JSON.stringify({ ok: false, error: String((e && e.message) || e) });
  }
})()"##;

fn build_translate_extract_script(target_lang: &str) -> String {
    let target = serde_json::to_string(target_lang).unwrap_or_else(|_| "\"zh-CN\"".to_string());
    TRANSLATE_EXTRACT_TEMPLATE.replace("__IHUI_TRANSLATE_TARGET__", &target)
}

fn build_translate_apply_script(
    map: &std::collections::HashMap<String, String>,
    target_lang: &str,
) -> String {
    let map_json = serde_json::to_string(map).unwrap_or_else(|_| "{}".to_string());
    let target = serde_json::to_string(target_lang).unwrap_or_else(|_| "\"zh-CN\"".to_string());
    TRANSLATE_APPLY_TEMPLATE
        .replace("__IHUI_TRANSLATE_MAP__", &map_json)
        .replace("__IHUI_TRANSLATE_TARGET__", &target)
}

/// 切换当前页的整页翻译：未翻译时提取正文并调用免费接口后回写译文，已翻译时恢复原文。
#[tauri::command]
pub async fn embedded_browser_dock_translate_page(
    app: AppHandle,
    target_lang: Option<String>,
) -> Result<Value, String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    crate::browser_translate::set_cache_file(
        dock_data_file(
            &app,
            &TRANSLATE_CACHE_PATH,
            "browser-translate-cache.json",
        )
        .clone(),
    );
    let target = crate::browser_translate::normalize_target_lang(target_lang.as_deref()).to_string();
    let restored = crate::embedded_browser_agent::eval_json_on(
        &wv,
        TRANSLATE_RESTORE_SCRIPT,
        Duration::from_secs(5),
    )
    .await?;
    if restored.get("ok").and_then(Value::as_bool) == Some(false) {
        return Err(format!(
            "恢复原文失败: {}",
            restored.get("error").and_then(Value::as_str).unwrap_or("未知错误")
        ));
    }
    if restored.get("restored").and_then(Value::as_bool) == Some(true) {
        let count = restored.get("count").and_then(Value::as_u64).unwrap_or(0);
        log::info!("[embedded-browser-dock] 页面翻译已恢复原文 count={count}");
        return Ok(serde_json::json!({ "state": "restored", "count": count }));
    }
    let extract_script = build_translate_extract_script(&target);
    let data = crate::embedded_browser_agent::eval_json_on(
        &wv,
        &extract_script,
        Duration::from_secs(6),
    )
    .await?;
    if data.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!(
            "提取页面文本失败: {}",
            data.get("error").and_then(Value::as_str).unwrap_or("未知错误")
        ));
    }
    let texts: Vec<String> = data
        .get("texts")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().map(ToString::to_string))
                .collect()
        })
        .unwrap_or_default();
    let total = data.get("count").and_then(Value::as_u64).unwrap_or(0);
    let truncated = data.get("truncated").and_then(Value::as_bool).unwrap_or(false);
    if total == 0 || texts.is_empty() {
        log::info!("[embedded-browser-dock] 页面翻译无待译文本 target={target}");
        return Ok(serde_json::json!({
            "state": "noop",
            "count": 0,
            "total": 0,
            "truncated": truncated,
            "target": target
        }));
    }
    log::info!(
        "[embedded-browser-dock] 页面翻译开始 target={target} texts={} total={total} truncated={truncated}",
        texts.len()
    );
    let started = std::time::Instant::now();
    let translated = crate::browser_translate::translate_texts(&target, &texts)
        .await
        .map_err(|e| {
            log::warn!("[embedded-browser-dock] 页面翻译失败 target={target}: {e}");
            e
        })?;
    let apply_script = build_translate_apply_script(&translated, &target);
    let applied = crate::embedded_browser_agent::eval_json_on(
        &wv,
        &apply_script,
        Duration::from_secs(6),
    )
    .await?;
    if applied.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!(
            "写回译文失败: {}",
            applied.get("error").and_then(Value::as_str).unwrap_or("未知错误")
        ));
    }
    let changed = applied.get("changed").and_then(Value::as_u64).unwrap_or(0);
    log::info!(
        "[embedded-browser-dock] 页面翻译完成 target={target} changed={changed} elapsed_ms={}",
        started.elapsed().as_millis()
    );
    Ok(serde_json::json!({
        "state": "translated",
        "count": changed,
        "total": total,
        "truncated": truncated,
        "target": target
    }))
}

pub(crate) async fn spawn_blocking_sleep(dur: Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(dur)).await;
}

/// 提取当前页上下文（标题 / 网址 / 简介 / 选区 / 正文摘录），供“发送到对话”。
/// 有选区时前端优先发送选区；无选区时发送正文摘录，长度由脚本与前端二次裁剪。
const PAGE_CONTEXT_SCRIPT: &str = r##"(function(){
  try {
    var sel = '';
    try { sel = String(window.getSelection ? window.getSelection().toString() : '').trim(); } catch (e) {}
    var desc = '';
    var meta = document.querySelector('meta[name="description"],meta[property="og:description"]');
    if (meta) desc = String(meta.getAttribute('content') || '').trim();
    var root = document.getElementById('__ihui_reader_root');
    var article = root ? root.querySelector('.rd-wrap') : (document.querySelector('article') || document.querySelector('main'));
    var bodyText = '';
    if (article) bodyText = String(article.innerText || '').trim();
    if (!bodyText && document.body) bodyText = String(document.body.innerText || '').trim();
    bodyText = bodyText.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return JSON.stringify({
      title: String(document.title || ''),
      url: String(location.href || ''),
      description: desc.slice(0, 1000),
      selection: sel.slice(0, 6000),
      text: bodyText.slice(0, 12000),
      reader: !!root
    });
  } catch (e) {
    return JSON.stringify({ error: String((e && e.message) || e) });
  }
})()"##;

/// 读取当前页上下文（给“将当前页发送到对话”用）。
#[tauri::command]
pub async fn embedded_browser_dock_page_context(app: AppHandle) -> Result<Value, String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let value = crate::embedded_browser_agent::eval_json_on(&wv, PAGE_CONTEXT_SCRIPT, Duration::from_secs(5)).await?;
    if let Some(err) = value.get("error").and_then(Value::as_str) {
        if !err.is_empty() {
            return Err(format!("提取页面内容失败: {err}"));
        }
    }
    Ok(value)
}

/// 选中当前停靠页全部内容：输入框聚焦时选中输入框，否则选中整页正文；供网页右键菜单「全选」使用。
#[tauri::command]
pub fn embedded_browser_dock_select_all(app: AppHandle) -> Result<(), String> {
    eval_active(&app, SELECT_ALL_PAGE_JS)
}

/// 抓取当前活动停靠页截图（页面工具“截图/截图发送到对话”用，用户主动触发）。
#[tauri::command]
pub async fn embedded_browser_dock_screenshot(app: AppHandle) -> Result<Value, String> {
    crate::embedded_browser_agent::capture_dock_for_user(&app).await
}

/// 截取当前活动停靠页整页长截图并写入下载目录，返回文件路径与尺寸。
#[tauri::command]
pub async fn embedded_browser_dock_full_screenshot(app: AppHandle) -> Result<Value, String> {
    #[cfg(target_os = "windows")]
    {
        let shot = capture_full_page_active(&app).await?;
        let dir = download_dir(&app);
        std::fs::create_dir_all(&dir).map_err(|e| format!("创建下载目录失败: {e}"))?;
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let path = unique_download_path(&dir, &format!("page-full-{stamp}.png"));
        std::fs::write(&path, &shot.bytes).map_err(|e| format!("保存整页截图失败: {e}"))?;
        Ok(serde_json::json!({
            "ok": true,
            "path": path.to_string_lossy().to_string(),
            "width": shot.width,
            "height": shot.height,
            "truncated": shot.truncated,
            "bytes": shot.bytes.len(),
        }))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        Err("整页长截图仅支持 Windows".to_string())
    }
}

/// 调整单个标签的状态：静音 / 固定。
#[tauri::command]
pub fn embedded_browser_dock_tab_action(
    app: AppHandle,
    id: u64,
    action: String,
) -> Result<(), String> {
    let muted_now: Option<bool> = {
        let mut s = state(&app);
        let Some(tab) = s.tabs.iter_mut().find(|t| t.id == id) else {
            return Err("标签不存在".to_string());
        };
        match action.as_str() {
            "mute" => {
                tab.muted = true;
                Some(true)
            }
            "unmute" => {
                tab.muted = false;
                Some(true)
            }
            "toggle-mute" => {
                tab.muted = !tab.muted;
                Some(true)
            }
            "pin" => {
                tab.pinned = true;
                None
            }
            "unpin" => {
                tab.pinned = false;
                None
            }
            "toggle-pin" => {
                tab.pinned = !tab.pinned;
                None
            }
            other => return Err(format!("不支持的标签操作: {other}")),
        }
    };
    if muted_now.is_some() {
        sync_tab_mute(&app, id);
    } else {
        let mut s = state(&app);
        let (mut pinned, rest): (Vec<DockTab>, Vec<DockTab>) =
            s.tabs.iter().cloned().partition(|t| t.pinned);
        pinned.extend(rest);
        s.tabs = pinned;
    }
    emit_tabs(&app);
    Ok(())
}

/// 读取各站点的权限记录（7 类权限 + 已记住的全部站点）。
#[tauri::command]
pub fn embedded_browser_dock_permissions(app: AppHandle) -> Value {
    let origin = active_webview(&app)
        .and_then(|wv| {
            let label = wv.label().to_string();
            state(&app)
                .tabs
                .iter()
                .find(|t| tab_label(t.id) == label)
                .map(|t| t.url.clone())
        })
        .map(|url| permission_origin(&url))
        .unwrap_or_default();
    let map = permissions_store(&app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    let permissions = permission_map_for(&origin, &map);
    let sites = permission_sites_snapshot(&app);
    json!({ "origin": origin, "permissions": permissions, "sites": sites })
}

/// 对权限请求条上的选择作答：allow-once / always / deny。
#[tauri::command]
pub fn embedded_browser_dock_permission_decide(
    app: AppHandle,
    id: String,
    decision: String,
) -> Result<(), String> {
    let (origin, kind) = DOCK_PENDING_PERMISSIONS
        .get_or_init(|| Mutex::new(HashMap::new()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(&id)
        .ok_or_else(|| "权限请求已处理或已过期".to_string())?;
    let key = permission_key(&origin, &kind);
    match decision.as_str() {
        "allow-once" => {
            DOCK_SESSION_PERMISSIONS
                .get_or_init(|| Mutex::new(HashMap::new()))
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .insert(key, true);
            set_webview2_permission(&app, &origin, &kind, Some(true), true);
        }
        "always" => {
            {
                let mut map = permissions_store(&app)
                    .lock()
                    .unwrap_or_else(|e| e.into_inner());
                map.insert(key.clone(), true);
            }
            save_permissions(&app);
            DOCK_SESSION_PERMISSIONS
                .get_or_init(|| Mutex::new(HashMap::new()))
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .remove(&key);
            set_webview2_permission(&app, &origin, &kind, Some(true), true);
        }
        "deny" => {
            {
                let mut map = permissions_store(&app)
                    .lock()
                    .unwrap_or_else(|e| e.into_inner());
                map.insert(key.clone(), false);
            }
            save_permissions(&app);
            set_webview2_permission(&app, &origin, &kind, Some(false), false);
        }
        other => return Err(format!("不支持的权限选择: {other}")),
    }
    Ok(())
}

/// 设置某个站点的权限（允许或拒绝），即时写入磁盘。
#[tauri::command]
pub fn embedded_browser_dock_permission_set(
    app: AppHandle,
    origin: String,
    kind: String,
    allowed: bool,
) -> Result<(), String> {
    let key = permission_key(&origin, &kind);
    {
        let mut map = permissions_store(&app)
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        map.insert(key.clone(), allowed);
    }
    save_permissions(&app);
    DOCK_SESSION_PERMISSIONS
        .get_or_init(|| Mutex::new(HashMap::new()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(&key);
    set_webview2_permission(&app, &origin, &kind, Some(allowed), true);
    Ok(())
}

/// 清除某个站点或全部站点的权限记忆（origin 为空表示全部清除）。
#[tauri::command]
pub fn embedded_browser_dock_permission_clear(
    app: AppHandle,
    origin: Option<String>,
) -> Result<(), String> {
    let mut webview_resets: Vec<(String, String)> = Vec::new();
    let target_owned = origin
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    {
        let mut map = permissions_store(&app)
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let mut session = DOCK_SESSION_PERMISSIONS
            .get_or_init(|| Mutex::new(HashMap::new()))
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        match target_owned.as_deref() {
            Some(target) => {
                let prefix = format!("{target}|");
                map.retain(|key, _| !key.starts_with(&prefix));
                session.retain(|key, _| !key.starts_with(&prefix));
                for kind in DOCK_PERMISSION_KINDS {
                    webview_resets.push((target.to_string(), kind.to_string()));
                }
            }
            None => {
                for key in map.keys().chain(session.keys()) {
                    if let Some((o, k)) = key.split_once('|') {
                        webview_resets.push((o.to_string(), k.to_string()));
                    }
                }
                map.clear();
                session.clear();
            }
        }
    }
    if let Some(pending_mutex) = DOCK_PENDING_PERMISSIONS.get() {
        let mut pending = pending_mutex.lock().unwrap_or_else(|e| e.into_inner());
        match target_owned.as_deref() {
            Some(target) => {
                pending.retain(|_, (o, k)| {
                    if o == target {
                        webview_resets.push((o.clone(), k.clone()));
                        false
                    } else {
                        true
                    }
                });
            }
            None => {
                for (_, (o, k)) in pending.drain() {
                    webview_resets.push((o, k));
                }
            }
        }
    }
    save_permissions(&app);
    for (origin_item, kind_item) in webview_resets {
        set_webview2_permission(&app, &origin_item, &kind_item, None, false);
    }
    Ok(())
}

/// 清除停靠浏览器专属 profile 的指定浏览数据，供站点数据与自动填充/密码清理共用同一套 WebView2 调用与超时保护。
#[cfg(target_os = "windows")]
async fn clear_profile_browsing_data(
    app: &AppHandle,
    kinds: webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_BROWSING_DATA_KINDS,
    action: &'static str,
) -> Result<(), String> {
    use webview2_com::ClearBrowsingDataCompletedHandler;
    use windows_core::Interface;
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let core13 = core.cast::<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_13>()?;
            let profile = unsafe { core13.Profile()? };
            let profile2 = profile.cast::<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Profile2>()?;
            let tx_handler = tx.clone();
            let handler = ClearBrowsingDataCompletedHandler::create(Box::new(move |hr| {
                let out = match hr {
                    Ok(()) => Ok(()),
                    Err(e) => Err(format!("{action}失败: {e}")),
                };
                let _ = tx_handler.send(out);
                Ok(())
            }));
            unsafe { profile2.ClearBrowsingData(kinds, &handler)? };
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("{action}调用失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("{action}调用失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(20)))
        .await
        .map_err(|e| format!("等待{action}失败: {e}"))?;
    match waited {
        Ok(result) => result,
        Err(_) => Err(format!("{action}超时")),
    }
}

/// 清除停靠浏览器专属 profile 的 Cookie 与站点数据（本地存储、IndexedDB、Web SQL、文件系统、Cache Storage、Service Worker），
/// 不改动 HTTP 磁盘缓存（由「清除缓存并重载」负责）与主应用登录态（停靠浏览器使用独立 dock-profile）。
#[cfg(target_os = "windows")]
async fn clear_profile_site_data(app: &AppHandle) -> Result<(), String> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_BROWSING_DATA_KINDS_ALL_DOM_STORAGE,
        COREWEBVIEW2_BROWSING_DATA_KINDS_CACHE_STORAGE, COREWEBVIEW2_BROWSING_DATA_KINDS_COOKIES,
        COREWEBVIEW2_BROWSING_DATA_KINDS_FILE_SYSTEMS,
        COREWEBVIEW2_BROWSING_DATA_KINDS_INDEXED_DB,
        COREWEBVIEW2_BROWSING_DATA_KINDS_LOCAL_STORAGE,
        COREWEBVIEW2_BROWSING_DATA_KINDS_SERVICE_WORKERS, COREWEBVIEW2_BROWSING_DATA_KINDS_WEB_SQL,
    };
    let kinds = COREWEBVIEW2_BROWSING_DATA_KINDS_COOKIES
        | COREWEBVIEW2_BROWSING_DATA_KINDS_ALL_DOM_STORAGE
        | COREWEBVIEW2_BROWSING_DATA_KINDS_LOCAL_STORAGE
        | COREWEBVIEW2_BROWSING_DATA_KINDS_INDEXED_DB
        | COREWEBVIEW2_BROWSING_DATA_KINDS_WEB_SQL
        | COREWEBVIEW2_BROWSING_DATA_KINDS_FILE_SYSTEMS
        | COREWEBVIEW2_BROWSING_DATA_KINDS_CACHE_STORAGE
        | COREWEBVIEW2_BROWSING_DATA_KINDS_SERVICE_WORKERS;
    clear_profile_browsing_data(app, kinds, "清除站点数据").await
}

#[cfg(not(target_os = "windows"))]
async fn clear_profile_site_data(_app: &AppHandle) -> Result<(), String> {
    Err("清除站点数据仅支持 Windows(WebView2)".to_string())
}

/// 清除当前停靠浏览器 profile 的 Cookie 与站点数据，成功后重载当前页使其立即反映退出登录/空存储状态。
#[tauri::command]
pub async fn embedded_browser_dock_clear_site_data(app: AppHandle) -> Result<Value, String> {
    clear_profile_site_data(&app).await?;
    log::info!("[embedded-browser-dock] 已清除 Cookie 与站点数据");
    let _ = reload_active(&app);
    Ok(json!({ "ok": true }))
}

/// 只清除指定站点的 Cookie / 本地存储 / 缓存数据（其他站点登录态不受影响）。
#[tauri::command]
pub async fn embedded_browser_dock_clear_origin_data(
    app: AppHandle,
    origin: Option<String>,
) -> Result<Value, String> {
    let raw = origin
        .filter(|s| !s.trim().is_empty())
        .or_else(|| current_url(&app))
        .ok_or_else(|| "没有可清除的站点，请传 origin 或在活动标签里调用".to_string())?;
    let target = permission_origin(&raw);
    if target.is_empty() {
        return Err(format!("无法识别站点: {raw}"));
    }
    #[cfg(target_os = "windows")]
    {
        use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
        use windows_core::HSTRING;
        let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
        let params = json!({ "origin": target, "storageTypes": "all" }).to_string();
        let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
        let tx_ok = tx.clone();
        let delivered = wv.with_webview(move |pw| {
            let outcome = (|| -> windows::core::Result<()> {
                let core = unsafe { pw.controller().CoreWebView2()? };
                let tx_handler = tx_ok.clone();
                let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                    move |hr, _raw: String| {
                        let out = match hr {
                            Ok(()) => Ok(()),
                            Err(e) => Err(format!("清除站点数据失败: {e}")),
                        };
                        let _ = tx_handler.send(out);
                        Ok(())
                    },
                ));
                let method = HSTRING::from("Storage.clearDataForOrigin");
                let params = HSTRING::from(params.as_str());
                unsafe { core.CallDevToolsProtocolMethod(&method, &params, &handler) }
            })();
            if let Err(e) = outcome {
                let _ = tx.send(Err(format!("清除站点数据失败: {e}")));
            }
        });
        if let Err(e) = delivered {
            return Err(format!("无法访问停靠浏览器: {e}"));
        }
        tauri::async_runtime::spawn_blocking(move || {
            rx.recv_timeout(Duration::from_secs(10))
                .map_err(|_| "清除站点数据超时".to_string())
        })
        .await
        .map_err(|e| format!("清除站点数据任务失败: {e}"))??;
        let _ = reload_active(&app);
        log::info!("[embedded-browser-dock] 已清除站点数据 origin={target}");
        return Ok(json!({ "ok": true, "origin": target }));
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, target);
        Err("单站点清除数据仅支持 Windows（WebView2）".to_string())
    }
}

/// 模拟离线/高延迟/限速网络条件（用于验证弱网与离线回退），reset=true 恢复正常。
#[tauri::command]
pub async fn embedded_browser_dock_network_conditions(
    app: AppHandle,
    offline: Option<bool>,
    latency_ms: Option<u64>,
    download_kbps: Option<u64>,
    upload_kbps: Option<u64>,
    reset: Option<bool>,
) -> Result<Value, String> {
    let is_reset = reset.unwrap_or(false);
    let off = if is_reset { false } else { offline.unwrap_or(false) };
    let latency = if is_reset { 0 } else { latency_ms.unwrap_or(0).min(30_000) };
    let down = if is_reset { 0 } else { download_kbps.unwrap_or(0).min(1_000_000) };
    let up = if is_reset { 0 } else { upload_kbps.unwrap_or(0).min(1_000_000) };
    #[cfg(target_os = "windows")]
    {
        let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
        let _ = call_dock_cdp_method(&wv, "Network.enable", "{}".to_string()).await;
        let params = json!({
            "offline": off,
            "latency": latency,
            "downloadThroughput": if down == 0 { -1.0 } else { down as f64 * 1024.0 },
            "uploadThroughput": if up == 0 { -1.0 } else { up as f64 * 1024.0 },
        });
        let _ = call_dock_cdp_method(
            &wv,
            "Network.emulateNetworkConditions",
            params.to_string(),
        )
        .await?;
        log::info!(
            "[embedded-browser-dock] 网络条件 offline={} latency={}ms down={}KB/s up={}KB/s reset={}",
            off, latency, down, up, is_reset
        );
        Ok(json!({
            "ok": true,
            "offline": off,
            "latencyMs": latency,
            "downloadKBps": down,
            "uploadKBps": up,
            "reset": is_reset
        }))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, off, latency, down, up, is_reset);
        Err("网络条件模拟仅支持 Windows（WebView2）".to_string())
    }
}

/// 页面模拟的视口参数（CDP Emulation.setDeviceMetricsOverride）。
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockEmulationViewport {
    pub width: u32,
    pub height: u32,
    pub device_scale_factor: f64,
    pub mobile: bool,
}

/// 页面模拟的地理位置覆盖（CDP Emulation.setGeolocationOverride）。
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockEmulationGeolocation {
    pub latitude: f64,
    pub longitude: f64,
    pub accuracy: f64,
}

/// 每个标签最近一次应用的设备/环境模拟状态（仅内存，不持久化）。
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockEmulationState {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub viewport: Option<DockEmulationViewport>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color_scheme: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reduced_motion: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forced_colors: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub prefers_contrast: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub timezone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub geolocation: Option<DockEmulationGeolocation>,
}

static DOCK_EMULATION: OnceLock<Mutex<HashMap<u64, DockEmulationState>>> = OnceLock::new();

fn emulation_store() -> &'static Mutex<HashMap<u64, DockEmulationState>> {
    DOCK_EMULATION.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 当前标签是否正处于页面模拟视口（emulate viewport）状态；此时容器屏幕指标不能覆盖它。
fn tab_emulation_viewport_active(tab_id: u64) -> bool {
    emulation_store()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&tab_id)
        .and_then(|s| s.viewport.as_ref())
        .is_some()
}

/// 读取标签当前的页面环境模拟状态（无则 None）。
fn tab_emulation_state(tab_id: u64) -> Option<DockEmulationState> {
    emulation_store()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(&tab_id)
        .cloned()
}

/// 容器 CDP 覆盖中尚未被页面模拟状态覆盖的部分：重置/回滚/清空字段后补回到容器基线。
fn container_emulation_cdp_calls_missing(
    spec: &DockContainer,
    state: &DockEmulationState,
) -> Vec<(&'static str, String)> {
    container_emulation_cdp_calls(spec)
        .into_iter()
        .filter(|(method, _)| match *method {
            "Emulation.setTimezoneOverride" => state.timezone.is_none(),
            "Emulation.setLocaleOverride" => state.locale.is_none(),
            "Emulation.setDeviceMetricsOverride" => state.viewport.is_none(),
            _ => true,
        })
        .collect()
}

/// 把容器显示偏好配置翻译为 CSS 媒体特性名值对（与页面注入 matchMedia 口径一致）。
fn container_media_feature_pairs(spec: &DockContainer) -> Vec<(&'static str, String)> {
    let mut out: Vec<(&'static str, String)> = Vec::new();
    let mut push = |name: &'static str, raw: Option<&str>| {
        if let Some(v) = raw.map(str::trim).filter(|v| !v.is_empty()) {
            out.push((name, v.to_string()));
        }
    };
    push("prefers-color-scheme", spec.color_scheme.as_deref());
    push("prefers-reduced-motion", spec.reduced_motion.as_deref());
    push("prefers-contrast", spec.contrast.as_deref());
    push("prefers-reduced-transparency", spec.reduced_transparency.as_deref());
    push("forced-colors", spec.forced_colors.as_deref());
    push("inverted-colors", spec.inverted_colors.as_deref());
    push("color-gamut", spec.color_gamut.as_deref());
    push("dynamic-range", spec.dynamic_range.as_deref());
    push("prefers-reduced-data", spec.prefers_reduced_data.as_deref());
    out
}

/// 合并容器显示偏好与页面模拟覆盖，输出 CDP Emulation.setEmulatedMedia 的 features 列表。
fn merged_media_features(spec: &DockContainer, state: Option<&DockEmulationState>) -> Vec<Value> {
    let mut pairs = container_media_feature_pairs(spec);
    let upsert = |pairs: &mut Vec<(&'static str, String)>, name: &'static str, value: &Option<String>| {
        if let Some(v) = value.as_deref().map(str::trim).filter(|v| !v.is_empty()) {
            if let Some(slot) = pairs.iter_mut().find(|(k, _)| *k == name) {
                slot.1 = v.to_string();
            } else {
                pairs.push((name, v.to_string()));
            }
        }
    };
    if let Some(st) = state {
        upsert(&mut pairs, "prefers-color-scheme", &st.color_scheme);
        upsert(&mut pairs, "prefers-reduced-motion", &st.reduced_motion);
        upsert(&mut pairs, "prefers-contrast", &st.prefers_contrast);
        upsert(&mut pairs, "forced-colors", &st.forced_colors);
    }
    pairs
        .into_iter()
        .map(|(name, value)| json!({ "name": name, "value": value }))
        .collect()
}

/// 容器显示偏好 + 页面模拟覆盖的 CSS 媒体查询 CDP 调用；两者都为空时返回 None。
fn container_media_cdp_call_merged(
    spec: &DockContainer,
    state: Option<&DockEmulationState>,
) -> Option<(&'static str, String)> {
    let features = merged_media_features(spec, state);
    if features.is_empty() {
        return None;
    }
    Some((
        "Emulation.setEmulatedMedia",
        json!({ "features": features }).to_string(),
    ))
}

/// 页面模拟清除某类字段后，把容器对应且未被页面模拟覆盖的时区/语言/屏幕 CDP 覆盖重新落回，
/// 避免 reset / 清空字段 / 应用失败回滚把 CDP 环境留在宿主默认值。
async fn reapply_container_cdp(
    app: &AppHandle,
    tab_id: u64,
    wv: &Webview,
    state: &DockEmulationState,
) {
    if let Some(spec) = tab_container_spec(app, tab_id) {
        let mut calls = container_emulation_cdp_calls_missing(&spec, state);
        if let Some(call) = container_media_cdp_call_merged(&spec, Some(state)) {
            calls.push(call);
        }
        if !calls.is_empty() {
            let _ = run_container_cdp_calls(wv, calls).await;
        }
    }
}

/// 标签宿主关闭后清掉其页面环境模拟记录（仅内存态，无持久化）。
fn forget_tab_emulation(tab_id: u64) {
    if let Some(store) = DOCK_EMULATION.get() {
        store.lock().unwrap_or_else(|e| e.into_inner()).remove(&tab_id);
    }
}

/// 停靠窗拖拽/缩放后，把新视口对应的有效屏幕尺寸防抖同步到 CDP：
/// JS 侧 screen 宽高是动态 getter 会立即跟上，但 CSS `(device-width)` 媒体查询
/// 依赖 CDP 覆盖，若不重下发会停在旧视口对应的屏幕宽度。180ms 防抖让最后一次
/// 落位生效，相同有效尺寸去重，避免拖分隔条时每帧发一次 CDP。
static DOCK_SCREEN_CDP_SYNC: OnceLock<Mutex<HashMap<u64, String>>> = OnceLock::new();

fn schedule_dock_screen_cdp_sync(app: &AppHandle, tab_id: u64) {
    static SYNC_GEN: AtomicU64 = AtomicU64::new(0);
    let gen_id = SYNC_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(180)).await;
        if SYNC_GEN.load(Ordering::SeqCst) != gen_id {
            return;
        }
        if tab_emulation_viewport_active(tab_id) {
            return;
        }
        let Some(spec) = tab_container_spec(&app, tab_id) else {
            return;
        };
        if spec.screen_width.is_none()
            && spec.screen_height.is_none()
            && spec.device_pixel_ratio.is_none()
        {
            return;
        }
        let Some(call) = container_screen_cdp_call(&spec) else {
            return;
        };
        let key = format!("{}:{}", call.0, call.1);
        {
            let store = DOCK_SCREEN_CDP_SYNC.get_or_init(|| Mutex::new(HashMap::new()));
            let mut guard = store.lock().unwrap_or_else(|e| e.into_inner());
            if guard.get(&tab_id).map(String::as_str) == Some(key.as_str()) {
                return;
            }
            guard.insert(tab_id, key);
        }
        let applied = if let Some(wv) = app.get_webview(&tab_label(tab_id)) {
            run_container_cdp_calls(&wv, vec![call]).await
        } else {
            false
        };
        if !applied {
            if let Some(store) = DOCK_SCREEN_CDP_SYNC.get() {
                store.lock().unwrap_or_else(|e| e.into_inner()).remove(&tab_id);
            }
        }
    });
}

fn emulation_viewport(v: &Value) -> Result<DockEmulationViewport, String> {
    let obj = v.as_object().ok_or_else(|| {
        "emulate 的 viewport 必须是对象，例如 {width:390,height:844,deviceScaleFactor:2,mobile:true}"
            .to_string()
    })?;
    let width_f = obj
        .get("width")
        .and_then(Value::as_f64)
        .ok_or_else(|| "viewport 缺少数字 width".to_string())?;
    let height_f = obj
        .get("height")
        .and_then(Value::as_f64)
        .ok_or_else(|| "viewport 缺少数字 height".to_string())?;
    if !width_f.is_finite() || (width_f - width_f.round()).abs() > 0.01 {
        return Err("viewport.width 必须是整数".to_string());
    }
    if !height_f.is_finite() || (height_f - height_f.round()).abs() > 0.01 {
        return Err("viewport.height 必须是整数".to_string());
    }
    let width = width_f.round() as i64;
    let height = height_f.round() as i64;
    if !(100..=8000).contains(&width) || !(100..=8000).contains(&height) {
        return Err("viewport.width / height 允许范围是 100-8000".to_string());
    }
    let scale = match obj.get("deviceScaleFactor") {
        None | Some(Value::Null) => 1.0,
        Some(v) => v
            .as_f64()
            .ok_or_else(|| "viewport.deviceScaleFactor 必须是数字".to_string())?,
    };
    if !scale.is_finite() || !(0.5..=4.0).contains(&scale) {
        return Err("viewport.deviceScaleFactor 允许范围是 0.5-4".to_string());
    }
    let mobile = match obj.get("mobile") {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(_) => return Err("viewport.mobile 必须是布尔值".to_string()),
    };
    Ok(DockEmulationViewport {
        width: width as u32,
        height: height as u32,
        device_scale_factor: (scale * 100.0).round() / 100.0,
        mobile,
    })
}

fn emulation_optional_string(v: &Value, field: &str) -> Result<Option<String>, String> {
    if v.is_null() {
        return Ok(None);
    }
    let s = v
        .as_str()
        .ok_or_else(|| format!("emulate 的 {field} 必须是字符串或 null"))?
        .trim();
    if s.is_empty() {
        return Ok(None);
    }
    Ok(Some(s.to_string()))
}

fn emulation_color_scheme(v: &Value) -> Result<Option<String>, String> {
    if v.is_null() {
        return Ok(None);
    }
    let raw = v
        .as_str()
        .ok_or_else(|| "emulate 的 colorScheme 必须是字符串".to_string())?
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "" | "no-preference" | "auto" | "none" => Ok(None),
        "light" | "dark" => Ok(Some(raw)),
        _ => Err("emulate 的 colorScheme 只支持 light / dark / no-preference".to_string()),
    }
}

fn emulation_reduced_motion(v: &Value) -> Result<Option<String>, String> {
    if v.is_null() {
        return Ok(None);
    }
    let raw = v
        .as_str()
        .ok_or_else(|| "emulate 的 reducedMotion 必须是字符串".to_string())?
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "" | "no-preference" | "auto" | "none" => Ok(None),
        "reduce" => Ok(Some(raw)),
        _ => Err("emulate 的 reducedMotion 只支持 reduce / no-preference".to_string()),
    }
}

fn emulation_forced_colors(v: &Value) -> Result<Option<String>, String> {
    if v.is_null() {
        return Ok(None);
    }
    let raw = v
        .as_str()
        .ok_or_else(|| "emulate 的 forcedColors 必须是字符串".to_string())?
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "" | "no-preference" | "auto" | "none" => Ok(None),
        "active" => Ok(Some(raw)),
        _ => Err("emulate 的 forcedColors 只支持 active / none".to_string()),
    }
}

fn emulation_prefers_contrast(v: &Value) -> Result<Option<String>, String> {
    if v.is_null() {
        return Ok(None);
    }
    let raw = v
        .as_str()
        .ok_or_else(|| "emulate 的 prefersContrast 必须是字符串".to_string())?
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "" | "no-preference" | "auto" | "none" => Ok(None),
        "more" | "less" => Ok(Some(raw)),
        _ => Err("emulate 的 prefersContrast 只支持 more / less / no-preference".to_string()),
    }
}

fn emulation_geolocation(v: &Value) -> Result<Option<DockEmulationGeolocation>, String> {
    if v.is_null() {
        return Ok(None);
    }
    let obj = v.as_object().ok_or_else(|| {
        "emulate 的 geolocation 必须是对象或 null，例如 {latitude:39.9042,longitude:116.4074,accuracy:30}"
            .to_string()
    })?;
    let lat = obj
        .get("latitude")
        .and_then(Value::as_f64)
        .ok_or_else(|| "geolocation 缺少数字 latitude".to_string())?;
    let lon = obj
        .get("longitude")
        .and_then(Value::as_f64)
        .ok_or_else(|| "geolocation 缺少数字 longitude".to_string())?;
    if !lat.is_finite() || !(-90.0..=90.0).contains(&lat) {
        return Err("geolocation.latitude 允许范围是 -90 到 90".to_string());
    }
    if !lon.is_finite() || !(-180.0..=180.0).contains(&lon) {
        return Err("geolocation.longitude 允许范围是 -180 到 180".to_string());
    }
    let accuracy = match obj.get("accuracy") {
        None | Some(Value::Null) => 20.0,
        Some(v) => v
            .as_f64()
            .ok_or_else(|| "geolocation.accuracy 必须是数字".to_string())?,
    };
    if !accuracy.is_finite() || !(1.0..=100_000.0).contains(&accuracy) {
        return Err("geolocation.accuracy 允许范围是 1-100000 米".to_string());
    }
    Ok(Some(DockEmulationGeolocation {
        latitude: (lat * 1_000_000.0).round() / 1_000_000.0,
        longitude: (lon * 1_000_000.0).round() / 1_000_000.0,
        accuracy: (accuracy * 100.0).round() / 100.0,
    }))
}

fn emulation_timezone(v: &Value) -> Result<Option<String>, String> {
    let Some(s) = emulation_optional_string(v, "timezone")? else {
        return Ok(None);
    };
    let first_ok = s.chars().next().map(|c| c.is_ascii_alphabetic()).unwrap_or(false);
    let valid = first_ok
        && s.len() <= 64
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '/' | '_' | '-' | '+'));
    if !valid {
        return Err("emulate 的 timezone 需要合法的 IANA 时区名（例如 Asia/Shanghai 或 UTC）".to_string());
    }
    Ok(Some(s))
}

fn emulation_locale(v: &Value) -> Result<Option<String>, String> {
    let Some(s) = emulation_optional_string(v, "locale")? else {
        return Ok(None);
    };
    let first_ok = s.chars().next().map(|c| c.is_ascii_alphabetic()).unwrap_or(false);
    let valid = first_ok
        && s.len() <= 32
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'));
    if !valid {
        return Err("emulate 的 locale 需要类似 zh-CN / en-US 的语言标签".to_string());
    }
    Ok(Some(s))
}

#[cfg(target_os = "windows")]
async fn apply_emulation_fields(
    wv: &Webview,
    next: &DockEmulationState,
    viewport: bool,
    media: bool,
    timezone: bool,
    locale: bool,
    geolocation: bool,
) -> Result<(), String> {
    if viewport {
        if let Some(vp) = &next.viewport {
            let params = json!({
                "width": vp.width,
                "height": vp.height,
                "deviceScaleFactor": vp.device_scale_factor,
                "mobile": vp.mobile,
                "screenWidth": vp.width,
                "screenHeight": vp.height,
            });
            call_dock_cdp_method(wv, "Emulation.setDeviceMetricsOverride", params.to_string())
                .await?;
        } else {
            call_dock_cdp_method(wv, "Emulation.clearDeviceMetricsOverride", "{}".to_string())
                .await?;
        }
    }
    if media {
        let mut features: Vec<Value> = Vec::new();
        if let Some(scheme) = &next.color_scheme {
            features.push(json!({ "name": "prefers-color-scheme", "value": scheme }));
        }
        if let Some(motion) = &next.reduced_motion {
            features.push(json!({ "name": "prefers-reduced-motion", "value": motion }));
        }
        if let Some(forced) = &next.forced_colors {
            features.push(json!({ "name": "forced-colors", "value": forced }));
        }
        if let Some(contrast) = &next.prefers_contrast {
            features.push(json!({ "name": "prefers-contrast", "value": contrast }));
        }
        call_dock_cdp_method(
            wv,
            "Emulation.setEmulatedMedia",
            json!({ "features": features }).to_string(),
        )
        .await?;
    }
    if timezone {
        let tz = next.timezone.clone().unwrap_or_default();
        call_dock_cdp_method(
            wv,
            "Emulation.setTimezoneOverride",
            json!({ "timezoneId": tz }).to_string(),
        )
        .await?;
    }
    if locale {
        let loc = next.locale.clone().unwrap_or_default();
        call_dock_cdp_method(
            wv,
            "Emulation.setLocaleOverride",
            json!({ "locale": loc }).to_string(),
        )
        .await?;
    }
    if geolocation {
        if let Some(geo) = &next.geolocation {
            let params = json!({
                "latitude": geo.latitude,
                "longitude": geo.longitude,
                "accuracy": geo.accuracy,
            });
            call_dock_cdp_method(wv, "Emulation.setGeolocationOverride", params.to_string())
                .await?;
        } else {
            call_dock_cdp_method(wv, "Emulation.clearGeolocationOverride", "{}".to_string())
                .await?;
        }
    }
    Ok(())
}

/// 模拟设备视口、深浅色/减弱动效/强制配色/高对比度偏好、时区、语言与地理位置；reset=true 或 operation=reset 全部恢复。
#[tauri::command]
pub async fn embedded_browser_dock_emulate(app: AppHandle, params: Value) -> Result<Value, String> {
    #[cfg(target_os = "windows")]
    {
        let obj = params
            .as_object()
            .ok_or_else(|| "emulate 参数必须是对象".to_string())?;
        let tab_id = active_tab_id(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
        let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
        let op_raw = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .unwrap_or_default();
        let reset_flag = obj.get("reset").and_then(Value::as_bool).unwrap_or(false);
        let has_fields = [
            "viewport",
            "colorScheme",
            "reducedMotion",
            "forcedColors",
            "prefersContrast",
            "timezone",
            "locale",
            "geolocation",
        ]
        .iter()
        .any(|k| obj.contains_key(*k));
        if reset_flag && has_fields {
            return Err("emulate 的 reset=true 不能同时携带模拟参数；只清视口可用 viewport:null".to_string());
        }
        if reset_flag && matches!(op_raw.as_str(), "set" | "apply") {
            return Err("emulate 的 reset=true 不能与 operation=set 同时使用".to_string());
        }
        let operation = match op_raw.as_str() {
            "" => {
                if reset_flag {
                    "reset"
                } else if has_fields {
                    "set"
                } else {
                    "get"
                }
            }
            "reset" | "clear" => {
                if has_fields {
                    return Err("emulate reset 不能同时携带模拟参数".to_string());
                }
                "reset"
            }
            "get" | "status" | "state" => {
                if has_fields {
                    return Err("emulate get 不接收模拟参数".to_string());
                }
                "get"
            }
            "set" | "apply" => "set",
            other => {
                return Err(format!(
                    "emulate 不支持 operation={other}；可用 get / set / reset"
                ));
            }
        };
        let prev = emulation_store()
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .get(&tab_id)
            .cloned()
            .unwrap_or_default();

        if operation == "get" {
            return Ok(json!({
                "ok": true,
                "action": "emulate",
                "operation": "get",
                "tabId": tab_id,
                "emulation": prev,
                "applied": [],
            }));
        }

        if operation == "reset" {
            let next = DockEmulationState::default();
            apply_emulation_fields(&wv, &next, true, true, true, true, true).await?;
            emulation_store()
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .remove(&tab_id);
            reapply_container_cdp(&app, tab_id, &wv, &next).await;
            log::info!("[embedded-browser-dock] 已重置页面环境模拟 tab={tab_id}");
            return Ok(json!({
                "ok": true,
                "action": "emulate",
                "operation": "reset",
                "tabId": tab_id,
                "reset": true,
                "emulation": next,
                "applied": ["viewport", "colorScheme", "reducedMotion", "forcedColors", "prefersContrast", "timezone", "locale", "geolocation"],
            }));
        }

        let mut next = prev.clone();
        let mut applied: Vec<&'static str> = Vec::new();
        let viewport_given = obj.contains_key("viewport");
        if viewport_given {
            let raw = &obj["viewport"];
            if raw.is_null() {
                next.viewport = None;
            } else {
                next.viewport = Some(emulation_viewport(raw)?);
            }
            applied.push("viewport");
        }
        let color_given = obj.contains_key("colorScheme");
        if color_given {
            next.color_scheme = emulation_color_scheme(&obj["colorScheme"])?;
            applied.push("colorScheme");
        }
        let motion_given = obj.contains_key("reducedMotion");
        if motion_given {
            next.reduced_motion = emulation_reduced_motion(&obj["reducedMotion"])?;
            applied.push("reducedMotion");
        }
        let forced_given = obj.contains_key("forcedColors");
        if forced_given {
            next.forced_colors = emulation_forced_colors(&obj["forcedColors"])?;
            applied.push("forcedColors");
        }
        let contrast_given = obj.contains_key("prefersContrast");
        if contrast_given {
            next.prefers_contrast = emulation_prefers_contrast(&obj["prefersContrast"])?;
            applied.push("prefersContrast");
        }
        let tz_given = obj.contains_key("timezone");
        if tz_given {
            next.timezone = emulation_timezone(&obj["timezone"])?;
            applied.push("timezone");
        }
        let locale_given = obj.contains_key("locale");
        if locale_given {
            next.locale = emulation_locale(&obj["locale"])?;
            applied.push("locale");
        }
        let geo_given = obj.contains_key("geolocation");
        if geo_given {
            next.geolocation = emulation_geolocation(&obj["geolocation"])?;
            applied.push("geolocation");
        }
        if applied.is_empty() {
            return Err("emulate set 至少需要 viewport / colorScheme / reducedMotion / forcedColors / prefersContrast / timezone / locale / geolocation 之一".to_string());
        }
        let media_changed = color_given || motion_given || forced_given || contrast_given;
        if let Err(err) = apply_emulation_fields(
            &wv,
            &next,
            viewport_given,
            media_changed,
            tz_given,
            locale_given,
            geo_given,
        )
        .await
        {
            let _ = apply_emulation_fields(&wv, &prev, true, true, true, true, true).await;
            reapply_container_cdp(&app, tab_id, &wv, &prev).await;
            return Err(format!("页面环境模拟失败: {err}"));
        }
        {
            let mut store = emulation_store().lock().unwrap_or_else(|e| e.into_inner());
            if next == DockEmulationState::default() {
                store.remove(&tab_id);
            } else {
                store.insert(tab_id, next.clone());
            }
        }
        reapply_container_cdp(&app, tab_id, &wv, &next).await;
        log::info!(
            "[embedded-browser-dock] 页面环境模拟 tab={} applied={:?}",
            tab_id,
            applied
        );
        Ok(json!({
            "ok": true,
            "action": "emulate",
            "operation": "set",
            "tabId": tab_id,
            "emulation": next,
            "applied": applied,
        }))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, params);
        Err("设备与环境模拟仅支持 Windows（WebView2）".to_string())
    }
}

/// 清除停靠浏览器专属 profile 已保存的表单自动填充与密码，不退出网站登录态，也不影响书签与历史。
#[cfg(target_os = "windows")]
async fn clear_profile_autofill_data(app: &AppHandle) -> Result<(), String> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_BROWSING_DATA_KINDS_GENERAL_AUTOFILL,
        COREWEBVIEW2_BROWSING_DATA_KINDS_PASSWORD_AUTOSAVE,
    };
    let kinds = COREWEBVIEW2_BROWSING_DATA_KINDS_GENERAL_AUTOFILL
        | COREWEBVIEW2_BROWSING_DATA_KINDS_PASSWORD_AUTOSAVE;
    clear_profile_browsing_data(app, kinds, "清除自动填充与密码").await
}

#[cfg(not(target_os = "windows"))]
async fn clear_profile_autofill_data(_app: &AppHandle) -> Result<(), String> {
    Err("清除自动填充与密码仅支持 Windows(WebView2)".to_string())
}

/// 清除当前停靠浏览器 profile 中已保存的表单自动填充内容与密码。
#[tauri::command]
pub async fn embedded_browser_dock_clear_autofill(app: AppHandle) -> Result<Value, String> {
    clear_profile_autofill_data(&app).await?;
    log::info!("[embedded-browser-dock] 已清除自动填充与密码");
    Ok(json!({ "ok": true }))
}

/// 停靠浏览器已安装的 Chromium 扩展（来自 WebView2 专属 profile）。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockExtensionInfo {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    /// manifest 声明的弹窗页相对路径（action/browser_action/page_action.default_popup）。
    #[serde(default)]
    pub popup_path: Option<String>,
    /// manifest 声明的选项页相对路径（options_ui.page / options_page）。
    #[serde(default)]
    pub options_path: Option<String>,
    /// manifest 声明扩展图标的 data URL（仅限安装目录内的图片，体积上限 128KB）。
    #[serde(default)]
    pub icon_data_url: Option<String>,
}

/// 扩展安装来源记录：WebView2 只返回扩展 id/名称/启用态，不提供 manifest，
/// 想安全地打开扩展自己的弹窗页/选项页，需要记住它当初从哪个本地文件夹导入。
static DOCK_EXTENSION_SOURCES: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
static DOCK_EXTENSION_SOURCES_FILE: OnceLock<PathBuf> = OnceLock::new();

fn extension_sources_store(app: &AppHandle) -> &'static Mutex<HashMap<String, String>> {
    DOCK_EXTENSION_SOURCES.get_or_init(|| {
        let loaded = std::fs::read_to_string(dock_data_file(
            app,
            &DOCK_EXTENSION_SOURCES_FILE,
            "dock-extension-sources.json",
        ))
        .ok()
        .and_then(|raw| serde_json::from_str::<HashMap<String, String>>(&raw).ok())
        .unwrap_or_default();
        Mutex::new(loaded)
    })
}

fn remember_extension_source(app: &AppHandle, id: &str, folder: &str) {
    {
        let mut guard = extension_sources_store(app)
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.insert(id.to_string(), folder.to_string());
        let snapshot = guard.clone();
        drop(guard);
        if let Ok(text) = serde_json::to_string(&snapshot) {
            write_json_atomic(
                dock_data_file(app, &DOCK_EXTENSION_SOURCES_FILE, "dock-extension-sources.json"),
                &text,
            );
        }
    }
}

fn forget_extension_source(app: &AppHandle, id: &str) {
    let snapshot = {
        let mut guard = extension_sources_store(app)
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.remove(id);
        guard.clone()
    };
    if let Ok(text) = serde_json::to_string(&snapshot) {
        write_json_atomic(
            dock_data_file(app, &DOCK_EXTENSION_SOURCES_FILE, "dock-extension-sources.json"),
            &text,
        );
    }
}

/// 安全归一扩展页面的相对路径：禁止绝对路径、反斜杠、协议、查询串与 `..` 穿越。
fn safe_extension_page_path(raw: &str) -> Option<String> {
    let mut s = raw.trim().replace('\\', "/");
    while let Some(rest) = s.strip_prefix("./") {
        s = rest.to_string();
    }
    let s = s.trim_start_matches('/');
    if s.is_empty() || s.contains(':') || s.contains('?') || s.contains('#') {
        return None;
    }
    let segments: Vec<&str> = s.split('/').collect();
    if segments
        .iter()
        .any(|seg| seg.is_empty() || *seg == "." || *seg == ".." || seg.contains('\0'))
    {
        return None;
    }
    Some(segments.join("/"))
}

fn extension_manifest_pages(manifest: &Value) -> (Option<String>, Option<String>) {
    let popup = manifest
        .get("action")
        .or_else(|| manifest.get("browser_action"))
        .or_else(|| manifest.get("page_action"))
        .and_then(|action| action.get("default_popup"))
        .and_then(Value::as_str)
        .and_then(safe_extension_page_path);
    let options = manifest
        .get("options_ui")
        .and_then(|ui| ui.get("page"))
        .and_then(Value::as_str)
        .or_else(|| manifest.get("options_page").and_then(Value::as_str))
        .and_then(safe_extension_page_path);
    (popup, options)
}

fn extension_manifest_icon_path(manifest: &Value) -> Option<String> {
    fn pick_icon(value: &Value) -> Option<String> {
        if let Some(raw) = value.as_str() {
            return safe_extension_page_path(raw);
        }
        let obj = value.as_object()?;
        for key in ["32", "48", "16", "128", "24", "64"] {
            if let Some(raw) = obj.get(key).and_then(Value::as_str) {
                if let Some(path) = safe_extension_page_path(raw) {
                    return Some(path);
                }
            }
        }
        obj.values()
            .filter_map(Value::as_str)
            .find_map(safe_extension_page_path)
    }
    let action_icon = manifest
        .get("action")
        .or_else(|| manifest.get("browser_action"))
        .or_else(|| manifest.get("page_action"))
        .and_then(|action| action.get("default_icon"))
        .and_then(pick_icon);
    action_icon.or_else(|| manifest.get("icons").and_then(pick_icon))
}

fn extension_icon_data_url(folder: &str, manifest: &Value) -> Option<String> {
    let rel = extension_manifest_icon_path(manifest)?;
    let path = PathBuf::from(folder).join(rel);
    let meta = std::fs::metadata(&path).ok()?;
    if !meta.is_file() || meta.len() == 0 || meta.len() > 128 * 1024 {
        return None;
    }
    let bytes = std::fs::read(&path).ok()?;
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        _ => return None,
    };
    use base64::Engine;
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    Some(format!("data:{mime};base64,{encoded}"))
}

fn extension_source_details(folder: &str) -> (Option<String>, Option<String>, Option<String>) {
    let manifest_path = PathBuf::from(folder).join("manifest.json");
    let manifest = std::fs::read_to_string(&manifest_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<Value>(&raw).ok());
    match manifest {
        Some(value) => {
            let (popup, options) = extension_manifest_pages(&value);
            (popup, options, extension_icon_data_url(folder, &value))
        }
        None => (None, None, None),
    }
}

fn extension_pages_for_source(folder: &str) -> (Option<String>, Option<String>) {
    let (popup, options, _) = extension_source_details(folder);
    (popup, options)
}

/// 校验用户挑选的扩展文件夹：必须是目录，且包含合法的 manifest.json（含 manifest_version）。
fn validate_extension_folder(folder_path: &str) -> Result<PathBuf, String> {
    let trimmed = folder_path.trim();
    if trimmed.is_empty() {
        return Err("请选择扩展文件夹".to_string());
    }
    let dir = PathBuf::from(trimmed);
    if !dir.is_dir() {
        return Err("所选路径不是文件夹".to_string());
    }
    let manifest_path = dir.join("manifest.json");
    if !manifest_path.is_file() {
        return Err("所选文件夹缺少 manifest.json，不是可加载的 Chromium 扩展".to_string());
    }
    let raw = std::fs::read_to_string(&manifest_path)
        .map_err(|e| format!("无法读取 manifest.json: {e}"))?;
    let manifest: Value = serde_json::from_str(&raw)
        .map_err(|e| format!("manifest.json 不是合法的 JSON: {e}"))?;
    if manifest.get("manifest_version").and_then(Value::as_u64).is_none() {
        return Err("manifest.json 缺少合法的 manifest_version".to_string());
    }
    Ok(dir)
}

#[cfg(target_os = "windows")]
unsafe fn dock_extension_info(ext: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2BrowserExtension) -> DockExtensionInfo {
    use windows::core::PWSTR;
    let mut raw_id = PWSTR::null();
    let id = if unsafe { ext.Id(&mut raw_id) }.is_ok() && !raw_id.is_null() {
        unsafe { raw_id.to_string() }.unwrap_or_default()
    } else {
        String::new()
    };
    let mut raw_name = PWSTR::null();
    let name = if unsafe { ext.Name(&mut raw_name) }.is_ok() && !raw_name.is_null() {
        unsafe { raw_name.to_string() }.unwrap_or_default()
    } else {
        String::new()
    };
    let mut raw_enabled = windows_core::BOOL(0);
    let enabled = unsafe { ext.IsEnabled(&mut raw_enabled) }.is_ok() && raw_enabled.as_bool();
    DockExtensionInfo {
        name: if name.trim().is_empty() { id.clone() } else { name },
        id,
        enabled,
        popup_path: None,
        options_path: None,
        icon_data_url: None,
    }
}

#[cfg(target_os = "windows")]
unsafe fn find_dock_extension(
    list: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2BrowserExtensionList,
    id: &str,
) -> Result<Option<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2BrowserExtension>, String> {
    let mut count = 0u32;
    unsafe { list.Count(&mut count) }.map_err(|e| format!("读取扩展数量失败: {e}"))?;
    for index in 0..count {
        let ext = unsafe { list.GetValueAtIndex(index) }
            .map_err(|e| format!("读取扩展条目失败: {e}"))?;
        if unsafe { dock_extension_info(&ext) }.id == id {
            return Ok(Some(ext));
        }
    }
    Ok(None)
}

/// 在停靠浏览器专属 profile 上执行扩展管理操作：把 COM 调用投递到主线程，再异步等待回调结果。
#[cfg(target_os = "windows")]
async fn run_dock_profile7_task<T, F>(app: &AppHandle, task: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce(
            webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Profile7,
            std::sync::mpsc::Sender<Result<T, String>>,
        ) + Send
        + 'static,
{
    use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2Profile7, ICoreWebView2_13};
    use windows_core::Interface;
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let (tx, rx) = std::sync::mpsc::channel::<Result<T, String>>();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows_core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let core13 = core.cast::<ICoreWebView2_13>()?;
            let profile = unsafe { core13.Profile()? };
            let profile7 = profile.cast::<ICoreWebView2Profile7>()?;
            task(profile7, tx.clone());
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("当前 WebView2 不支持浏览器扩展管理: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("扩展管理调用失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(20)))
        .await
        .map_err(|e| format!("等待扩展管理结果失败: {e}"))?;
    match waited {
        Ok(result) => result,
        Err(_) => Err("扩展管理操作超时".to_string()),
    }
}

#[cfg(target_os = "windows")]
async fn list_dock_extensions(app: &AppHandle) -> Result<Vec<DockExtensionInfo>, String> {
    use webview2_com::ProfileGetBrowserExtensionsCompletedHandler;
    let mut items = run_dock_profile7_task(app, |profile7, tx| {
        let tx_handler = tx.clone();
        let handler = ProfileGetBrowserExtensionsCompletedHandler::create(Box::new(move |hr, list| {
            let out = (|| -> Result<Vec<DockExtensionInfo>, String> {
                hr.map_err(|e| format!("读取扩展列表失败: {e}"))?;
                let list = list.ok_or_else(|| "读取扩展列表为空".to_string())?;
                let mut count = 0u32;
                unsafe { list.Count(&mut count) }.map_err(|e| format!("读取扩展数量失败: {e}"))?;
                let mut items = Vec::with_capacity(count as usize);
                for index in 0..count {
                    let ext = unsafe { list.GetValueAtIndex(index) }
                        .map_err(|e| format!("读取扩展条目失败: {e}"))?;
                    items.push(unsafe { dock_extension_info(&ext) });
                }
                Ok(items)
            })();
            let _ = tx_handler.send(out);
            Ok(())
        }));
        if let Err(e) = unsafe { profile7.GetBrowserExtensions(&handler) } {
            let _ = tx.send(Err(format!("读取扩展列表调用失败: {e}")));
        }
    })
    .await?;
    let sources = extension_sources_store(app)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    for item in &mut items {
        if let Some(folder) = sources.get(&item.id) {
            let (popup, options, icon) = extension_source_details(folder);
            item.popup_path = popup;
            item.options_path = options;
            item.icon_data_url = icon;
        }
    }
    Ok(items)
}

#[cfg(target_os = "windows")]
async fn add_dock_extension(app: &AppHandle, folder_path: String) -> Result<DockExtensionInfo, String> {
    use webview2_com::ProfileAddBrowserExtensionCompletedHandler;
    let dir = validate_extension_folder(&folder_path)?;
    let path_owned = dir.to_string_lossy().to_string();
    let path_for_com = path_owned.clone();
    let mut info = run_dock_profile7_task(app, move |profile7, tx| {
        let tx_handler = tx.clone();
        let handler = ProfileAddBrowserExtensionCompletedHandler::create(Box::new(move |hr, ext| {
            let out = (|| -> Result<DockExtensionInfo, String> {
                hr.map_err(|e| format!("加载扩展失败: {e}"))?;
                let ext = ext.ok_or_else(|| "加载扩展未返回扩展信息".to_string())?;
                let info = unsafe { dock_extension_info(&ext) };
                if info.id.trim().is_empty() {
                    return Err("加载扩展后未返回有效扩展 ID".to_string());
                }
                Ok(info)
            })();
            let _ = tx_handler.send(out);
            Ok(())
        }));
        let wide: Vec<u16> = path_for_com.encode_utf16().chain(std::iter::once(0)).collect();
        if let Err(e) = unsafe { profile7.AddBrowserExtension(windows::core::PCWSTR(wide.as_ptr()), &handler) } {
            let _ = tx.send(Err(format!("加载扩展调用失败: {e}")));
        }
    })
    .await?;
    remember_extension_source(app, &info.id, &path_owned);
    let (popup, options, icon) = extension_source_details(&path_owned);
    info.popup_path = popup;
    info.options_path = options;
    info.icon_data_url = icon;
    Ok(info)
}

#[cfg(target_os = "windows")]
async fn set_dock_extension_enabled(
    app: &AppHandle,
    extension_id: String,
    enabled: bool,
) -> Result<(), String> {
    use webview2_com::{BrowserExtensionEnableCompletedHandler, ProfileGetBrowserExtensionsCompletedHandler};
    run_dock_profile7_task(app, move |profile7, tx| {
        let tx_list = tx.clone();
        let tx_op = tx.clone();
        let id_for_list = extension_id.clone();
        let handler = ProfileGetBrowserExtensionsCompletedHandler::create(Box::new(move |hr, list| {
            let found = (|| -> Result<Option<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2BrowserExtension>, String> {
                hr.map_err(|e| format!("读取扩展列表失败: {e}"))?;
                let list = list.ok_or_else(|| "读取扩展列表为空".to_string())?;
                unsafe { find_dock_extension(&list, &id_for_list) }
            })();
            match found {
                Err(e) => {
                    let _ = tx_list.send(Err(e));
                }
                Ok(None) => {
                    let _ = tx_list.send(Err(format!("未找到扩展: {id_for_list}")));
                }
                Ok(Some(ext)) => {
                    let handler = BrowserExtensionEnableCompletedHandler::create(Box::new(move |hr| {
                        let out = match hr {
                            Ok(()) => Ok(()),
                            Err(e) => Err(format!("切换扩展启用状态失败: {e}")),
                        };
                        let _ = tx_op.send(out);
                        Ok(())
                    }));
                    if let Err(e) = unsafe { ext.Enable(enabled, &handler) } {
                        let _ = tx_list.send(Err(format!("切换扩展启用状态调用失败: {e}")));
                    }
                }
            }
            Ok(())
        }));
        if let Err(e) = unsafe { profile7.GetBrowserExtensions(&handler) } {
            let _ = tx.send(Err(format!("读取扩展列表调用失败: {e}")));
        }
    })
    .await
}

#[cfg(target_os = "windows")]
async fn remove_dock_extension(app: &AppHandle, extension_id: String) -> Result<(), String> {
    use webview2_com::{BrowserExtensionRemoveCompletedHandler, ProfileGetBrowserExtensionsCompletedHandler};
    let id_for_task = extension_id.clone();
    let outcome = run_dock_profile7_task(app, move |profile7, tx| {
        let tx_list = tx.clone();
        let tx_op = tx.clone();
        let id_for_list = id_for_task.clone();
        let handler = ProfileGetBrowserExtensionsCompletedHandler::create(Box::new(move |hr, list| {
            let found = (|| -> Result<Option<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2BrowserExtension>, String> {
                hr.map_err(|e| format!("读取扩展列表失败: {e}"))?;
                let list = list.ok_or_else(|| "读取扩展列表为空".to_string())?;
                unsafe { find_dock_extension(&list, &id_for_list) }
            })();
            match found {
                Err(e) => {
                    let _ = tx_list.send(Err(e));
                }
                Ok(None) => {
                    let _ = tx_list.send(Err(format!("未找到扩展: {id_for_list}")));
                }
                Ok(Some(ext)) => {
                    let handler = BrowserExtensionRemoveCompletedHandler::create(Box::new(move |hr| {
                        let out = match hr {
                            Ok(()) => Ok(()),
                            Err(e) => Err(format!("移除扩展失败: {e}")),
                        };
                        let _ = tx_op.send(out);
                        Ok(())
                    }));
                    if let Err(e) = unsafe { ext.Remove(&handler) } {
                        let _ = tx_list.send(Err(format!("移除扩展调用失败: {e}")));
                    }
                }
            }
            Ok(())
        }));
        if let Err(e) = unsafe { profile7.GetBrowserExtensions(&handler) } {
            let _ = tx.send(Err(format!("读取扩展列表调用失败: {e}")));
        }
    })
    .await;
    if outcome.is_ok() {
        forget_extension_source(app, &extension_id);
    }
    outcome
}

#[cfg(not(target_os = "windows"))]
async fn list_dock_extensions(_app: &AppHandle) -> Result<Vec<DockExtensionInfo>, String> {
    Err("浏览器扩展管理仅支持 Windows(WebView2)".to_string())
}

#[cfg(not(target_os = "windows"))]
async fn add_dock_extension(_app: &AppHandle, _folder_path: String) -> Result<DockExtensionInfo, String> {
    Err("浏览器扩展管理仅支持 Windows(WebView2)".to_string())
}

#[cfg(not(target_os = "windows"))]
async fn set_dock_extension_enabled(
    _app: &AppHandle,
    _extension_id: String,
    _enabled: bool,
) -> Result<(), String> {
    Err("浏览器扩展管理仅支持 Windows(WebView2)".to_string())
}

#[cfg(not(target_os = "windows"))]
async fn remove_dock_extension(_app: &AppHandle, _extension_id: String) -> Result<(), String> {
    Err("浏览器扩展管理仅支持 Windows(WebView2)".to_string())
}

/// 列出停靠浏览器已安装的 Chromium 扩展及启用状态。
#[tauri::command]
pub async fn embedded_browser_dock_extensions_list(app: AppHandle) -> Result<Vec<DockExtensionInfo>, String> {
    list_dock_extensions(&app).await
}

/// 从本地未打包扩展文件夹安装 Chromium 扩展（文件夹需包含 manifest.json），安装后重载当前页使内容脚本立即生效。
#[tauri::command]
pub async fn embedded_browser_dock_extension_add(
    app: AppHandle,
    path: String,
) -> Result<DockExtensionInfo, String> {
    let info = add_dock_extension(&app, path).await?;
    log::info!("[embedded-browser-dock] 已加载扩展 id={} name={}", info.id, info.name);
    let _ = reload_active(&app);
    Ok(info)
}

/// 启用或停用指定浏览器扩展，成功后重载当前页让内容脚本变化立即体现。
#[tauri::command]
pub async fn embedded_browser_dock_extension_set_enabled(
    app: AppHandle,
    id: String,
    enabled: bool,
) -> Result<(), String> {
    set_dock_extension_enabled(&app, id.clone(), enabled).await?;
    log::info!("[embedded-browser-dock] 已设置扩展启用状态 id={id} enabled={enabled}");
    let _ = reload_active(&app);
    Ok(())
}

/// 移除指定浏览器扩展，成功后重载当前页。
#[tauri::command]
pub async fn embedded_browser_dock_extension_remove(
    app: AppHandle,
    id: String,
) -> Result<(), String> {
    remove_dock_extension(&app, id.clone()).await?;
    log::info!("[embedded-browser-dock] 已移除扩展 id={id}");
    let _ = reload_active(&app);
    Ok(())
}

/// 打开扩展在 manifest 中声明的弹窗页（popup）或选项页（options）：
/// 只从记录过的安装目录读取 manifest 并校验相对路径，不接受前端传入任意 URL。
#[tauri::command]
pub async fn embedded_browser_dock_extension_open_page(
    app: AppHandle,
    id: String,
    kind: String,
) -> Result<Value, String> {
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric()) {
        return Err("扩展 ID 不合法".to_string());
    }
    if kind != "popup" && kind != "options" {
        return Err("不支持的扩展页面类型".to_string());
    }
    let folder = {
        let guard = extension_sources_store(&app)
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.get(&id).cloned()
    }
    .ok_or_else(|| "未找到该扩展的安装来源，请重新导入扩展文件夹".to_string())?;
    let (popup, options) = extension_pages_for_source(&folder);
    let rel = (if kind == "popup" { popup } else { options }).ok_or_else(|| {
        if kind == "popup" {
            "该扩展未声明弹窗页".to_string()
        } else {
            "该扩展未声明选项页".to_string()
        }
    })?;
    let parsed: Url = format!("chrome-extension://{id}/{rel}")
        .parse()
        .map_err(|e| format!("扩展页面地址解析失败: {e}"))?;
    let max_tabs = crate::browser_settings::current().max_dock_tabs as usize;
    let count = { real_tab_count(&state(&app)) };
    if count >= max_tabs {
        return Err(format!(
            "停靠面板标签已达上限（{max_tabs} 个），可在浏览器设置里调大上限或关闭不用的标签"
        ));
    }
    let (_value, tab_id) = new_tab_with_id(&app, Some("about:blank".to_string()))?;
    let wv = app
        .get_webview(&tab_label(tab_id))
        .ok_or_else(|| "新建标签页失败".to_string())?;
    if let Err(e) = wv.navigate(parsed.clone()) {
        let _ = close_tab(&app, tab_id);
        return Err(format!("打开扩展页面失败: {e}"));
    }
    update_tab(&app, tab_id, Some(parsed.to_string()), None);
    log::info!(
        "[embedded-browser-dock] 已打开扩展页面 id={id} kind={kind} tab={tab_id}"
    );
    Ok(json!({ "ok": true, "tabId": tab_id, "url": parsed.to_string() }))
}

/// 打印 / 另存 PDF：优先走 WebView2 原生打印预览（含“另存为 PDF”），
/// 原生接口不可用时退回页面 `window.print()`。
#[tauri::command]
pub fn embedded_browser_dock_print(app: AppHandle) -> Result<(), String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    #[cfg(target_os = "windows")]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2_16, COREWEBVIEW2_PRINT_DIALOG_KIND_BROWSER,
        };
        use windows::core::Interface;
        let (tx, rx) = std::sync::mpsc::channel::<bool>();
        let delivered = wv.with_webview(move |pw| {
            let ok = (|| -> windows::core::Result<()> {
                let core = unsafe { pw.controller().CoreWebView2() }?;
                let core16: ICoreWebView2_16 = core.cast()?;
                unsafe { core16.ShowPrintUI(COREWEBVIEW2_PRINT_DIALOG_KIND_BROWSER)? };
                Ok(())
            })()
            .is_ok();
            let _ = tx.send(ok);
        });
        if delivered.is_ok() {
            if let Ok(true) = rx.recv_timeout(Duration::from_secs(3)) {
                return Ok(());
            }
        }
    }
    wv.eval("window.print()")
        .map_err(|e| format!("打开打印预览失败: {e}"))
}

/// 无界面导出 PDF（WebView2 ICoreWebView2_7.PrintToPdf）：AI 直接把当前活动页保存为 PDF。
#[tauri::command]
pub async fn embedded_browser_dock_print_pdf(
    app: AppHandle,
    path: String,
    landscape: Option<bool>,
    print_background: Option<bool>,
    scale: Option<f64>,
    overwrite: Option<bool>,
) -> Result<Value, String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let raw = path.trim();
    if raw.is_empty() {
        return Err("print_pdf 缺少 path".to_string());
    }
    let mut target = PathBuf::from(raw);
    if !target.is_absolute() {
        target = download_dir(&app).join(target);
    }
    if target.extension().is_none() {
        target.set_extension("pdf");
    }
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("创建 PDF 输出目录失败: {e}"))?;
    }
    if target.exists() && overwrite != Some(true) {
        return Err(format!(
            "目标文件已存在: {}（如需覆盖请传 overwrite=true）",
            target.display()
        ));
    }
    if target.exists() {
        let _ = std::fs::remove_file(&target);
    }
    let path_string = target.to_string_lossy().to_string();
    #[cfg(target_os = "windows")]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE, COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT,
            ICoreWebView2Environment6, ICoreWebView2_2, ICoreWebView2_7,
        };
        use webview2_com::PrintToPdfCompletedHandler;
        use windows_core::Interface;
        let path_cb = path_string.clone();
        let (tx, rx) = std::sync::mpsc::channel::<Result<bool, String>>();
        let delivered = wv.with_webview(move |pw| {
            let prepared = (|| -> Result<_, String> {
                let core = unsafe { pw.controller().CoreWebView2() }
                    .map_err(|e| format!("获取 WebView2 失败: {e}"))?;
                let core7: ICoreWebView2_7 = core
                    .cast()
                    .map_err(|e| format!("当前 WebView2 不支持 PrintToPdf: {e}"))?;
                let core2: ICoreWebView2_2 = core
                    .cast()
                    .map_err(|e| format!("当前 WebView2 不支持环境读取: {e}"))?;
                let env = unsafe { core2.Environment() }
                    .and_then(|e| e.cast::<ICoreWebView2Environment6>())
                    .map_err(|e| format!("当前 WebView2 不支持打印设置: {e}"))?;
                let settings = unsafe { env.CreatePrintSettings() }
                    .map_err(|e| format!("创建打印设置失败: {e}"))?;
                let orientation = if landscape.unwrap_or(false) {
                    COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE
                } else {
                    COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT
                };
                let scale = scale.unwrap_or(1.0).clamp(0.1, 2.0);
                unsafe {
                    let _ = settings.SetOrientation(orientation);
                    let _ = settings.SetShouldPrintBackgrounds(print_background.unwrap_or(true).into());
                    let _ = settings.SetScaleFactor(scale);
                }
                Ok((core7, settings))
            })();
            let (core7, settings) = match prepared {
                Ok(v) => v,
                Err(e) => {
                    let _ = tx.send(Err(e));
                    return;
                }
            };
            let tx_cb = tx.clone();
            let handler = PrintToPdfCompletedHandler::create(Box::new(move |hr, success| {
                let result = match hr {
                    Ok(()) if success => Ok(true),
                    Ok(()) => Ok(false),
                    Err(e) => Err(format!("导出 PDF 失败: {e}")),
                };
                let _ = tx_cb.send(result);
                Ok(())
            }));
            let out = windows_core::HSTRING::from(path_cb.as_str());
            if let Err(e) = unsafe { core7.PrintToPdf(&out, &settings, &handler) } {
                let _ = tx.send(Err(format!("启动 PDF 导出失败: {e}")));
            }
        });
        if let Err(e) = delivered {
            return Err(format!("无法访问停靠浏览器: {e}"));
        }
        let result = tauri::async_runtime::spawn_blocking(move || {
            rx.recv_timeout(Duration::from_secs(30))
                .map_err(|_| "导出 PDF 超时（30 秒）".to_string())
        })
        .await
        .map_err(|e| format!("导出 PDF 任务失败: {e}"))??;
        if !result? {
            return Err("导出 PDF 未成功（页面可能尚未就绪或文件无法写入）".to_string());
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (
            wv,
            landscape,
            print_background,
            scale,
            overwrite,
        );
        return Err("导出 PDF 仅支持 Windows（WebView2）".to_string());
    }
    let bytes = std::fs::metadata(&target).map(|m| m.len()).unwrap_or(0);
    if bytes == 0 {
        return Err("导出 PDF 结果为空".to_string());
    }
    log::info!("[embedded-browser-dock] 已导出 PDF path={path_string} bytes={bytes}");
    Ok(json!({ "ok": true, "path": path_string, "bytes": bytes }))
}

/// 把“页面有焦点时”的浏览器快捷键接住：WebView2 子窗吃掉键盘事件，父 React
/// 的 onKeyDown 根本收不到。这里在 controller 的 AcceleratorKeyPressed 上拦截
/// Ctrl+F / Ctrl+加减0 / Ctrl+T/W/Tab，转成主窗事件，由停靠面板执行同一套动作。
/// 不在这里直接调导航/缩放：事件回调线程不是命令线程，转给前端最稳。
/// 每个停靠标签都装的页面补丁（2026-12-14 真机根治"登录成功仍显示未登录"）。
///
/// 真实浏览器里 `window.open()` 返回一个可用窗口对象；税局/银行多合一登录页在
/// 打开 SSO 页后，靠这个返回值判断"弹窗开成功了"，成功才走弹窗回收授权码的路径
/// （`opener.postMessage` / `opener.location = redirect` / 自关）。
///
/// 停靠标签是顶层 webview，WebView2 在我们 `SetHandled(true)` 后把 window.open 的
/// 返回值变成 null ⇒ 页面认定"被拦截" ⇒ 立刻 fallback 成 `location.href`，把**当前
/// 标签**顶去 SSO。SSO 页于是变成一个没人接应的孤立页面：票写进去了，但没人回传
/// 授权码，业务会话永远建不起来 —— 用户看到的就是"验证码都过了，还是未登录"。
///
/// 这里给 window.open 一个假子窗对象（不返回 null），并接住页面发给它的动作，
/// 由宿主把这些动作真实派发到我们新建的标签上，语义与真实弹窗一致。
const PAGE_WINDOW_SHIM_JS: &str = r#"(function(){
  try {
    if (__ihuiWindowShim) { return; }
    __ihuiWindowShim = 1;
  } catch (e) { return; }
  function post(o) {
    try {
      window.dispatchEvent(new CustomEvent('__ihui_host_post_v1', { detail: JSON.stringify(o) }));
    } catch (e) {}
  }
  __ihuiSeq = __ihuiSeq || 0;
  var children = {};
  // 相对地址按当前页解析：window.open('/a/b','_self') 必须落在本站绝对地址上。
  function absUrl(x) {
    try { return new URL(String(x), location.href).href; } catch (e) { return String(x); }
  }
  window.open = function(url, name, features) {
    var u = String(url == null ? 'about:blank' : url);
    var abs = absUrl(u);
    var nm = String(name == null ? '' : name).toLowerCase();
    // 与 Chrome 一致：_self/_top/_parent 是当前标签内导航，不新开窗口，返回当前 window。
    if (nm === '_self' || nm === '_top' || nm === '_parent') {
      try { location.href = abs; } catch (e) {}
      return window;
    }
    __ihuiSeq += 1;
    var key = 'k' + __ihuiSeq + '-' + Date.now().toString(36);
    var loc = {
      href: abs,
      toString: function(){ return abs; },
      valueOf: function(){ return abs; },
      assign: function(x){ post({ __ihuiChildCmd: 1, key: key, cmd: 'nav', url: String(x) }); },
      replace: function(x){ post({ __ihuiChildCmd: 1, key: key, cmd: 'nav', url: String(x) }); },
      reload: function(){ post({ __ihuiChildCmd: 1, key: key, cmd: 'reload' }); }
    };
    var child = {
      closed: false, name: name || '', opener: window, parent: window,
      focus: function(){}, blur: function(){},
      postMessage: function(msg, origin){
        post({ __ihuiChildCmd: 1, key: key, cmd: 'msg',
               msg: typeof msg === 'string' ? msg : JSON.stringify(msg),
               origin: origin || '*' });
      },
      close: function(){ child.closed = true; post({ __ihuiChildCmd: 1, key: key, cmd: 'close' }); },
      document: null
    };
    child.window = child; child.self = child; child.top = child;
    try {
      Object.defineProperty(child, 'location', {
        get: function(){ return loc; },
        set: function(v){ post({ __ihuiChildCmd: 1, key: key, cmd: 'nav', url: String(v) }); },
        configurable: true
      });
    } catch (e) { child.location = loc; }
    children[key] = child;
    __ihuiChildren = children;
    post({ __ihuiOpen: 1, key: key, url: abs, name: name || '' });
    return child;
  };
  // 子标签把授权码/导航意图回传时，宿主会调到这里，按真实弹窗派发 message 事件。
  __ihuiChildPostMessage = function(key, msg, origin) {
    var c = children[key];
    if (!c) { return false; }
    try {
      var ev = new MessageEvent('message', { data: msg, origin: origin || '', source: c });
      if (typeof window.onmessage === 'function') {
        try { window.onmessage.call(window, ev); } catch (e) {}
      }
      window.dispatchEvent(ev);
    } catch (e) {}
    return true;
  };
})();"#;

/// 停靠页右键菜单脚本：拦截 WebView2 默认菜单，把坐标、选中文本、链接、图片和输入框
/// 上下文经 WebMessage 上报宿主，由主界面按统一设计弹出菜单（复制/搜索/发送到对话/打开链接图片等）。
/// 坐标用 CSS 像素 + 视口宽高上报，前端按宿位矩形等比换算，缩放与 DPI 变化都不会错位。
/// 停靠标签公共宿主桥接隐藏脚本：在页面脚本运行前把 Tauri / WebView2 宿主痕迹从
/// 网页全局对象移除，内部脚本（弹窗代理、右键菜单、opener 代理）统一通过私有事件
/// 通道回传宿主消息，避免第三方页面通过 `__TAURI_INTERNALS__`、`isTauri` 或
/// `window.chrome.webview` 识别桌面宿主。
const PAGE_HOST_BRIDGE_SHIM_JS: &str = r#"(function(){
  var nativePost = null;
  try {
    var wv = window.chrome && window.chrome.webview;
    if (wv && typeof wv.postMessage === 'function') nativePost = wv.postMessage.bind(wv);
  } catch (e) {}
  try {
    window.addEventListener('__ihui_host_post_v1', function (ev) {
      if (!ev || typeof ev.detail !== 'string') { return; }
      try { if (nativePost) { nativePost(ev.detail); } } catch (e) {}
    }, false);
  } catch (e) {}
  function hide(obj, key) {
    if (!obj) { return; }
    try { delete obj[key]; } catch (e) {}
    try {
      if (obj[key] !== undefined) {
        Object.defineProperty(obj, key, { value: undefined, configurable: true, enumerable: false, writable: false });
      }
    } catch (e) {}
  }
  hide(window, '__TAURI_INTERNALS__');
  hide(window, '__TAURI__');
  hide(window, 'isTauri');
  try { hide(window.chrome, 'webview'); } catch (e) {}
})();"#;

const PAGE_CONTEXT_MENU_JS: &str = r#"(function(){
  try {
    if (__ihuiContextMenu) { return; }
    __ihuiContextMenu = 1;
  } catch (e) { return; }
  function sendHost(payload) {
    try {
      window.dispatchEvent(new CustomEvent('__ihui_host_post_v1', { detail: payload }));
    } catch (e) {}
  }
  function clip(v, max) {
    try { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); } catch (e) { return ''; }
  }
  function clipText(v, max) {
    try { return String(v == null ? '' : v).replace(/\r\n/g, '\n').trim().slice(0, max); } catch (e) { return ''; }
  }
  function absUrl(u) {
    try { return new URL(String(u || ''), location.href).href; } catch (e) { return String(u || ''); }
  }
  function selectionOf(el, tag) {
    try {
      if (el && (tag === 'INPUT' || tag === 'TEXTAREA') && typeof el.selectionStart === 'number') {
        var start = el.selectionStart;
        var end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
        if (end > start) { return String(el.value || '').slice(start, end); }
      }
      return window.getSelection ? String(window.getSelection().toString() || '') : '';
    } catch (e) { return ''; }
  }
  // 右键按下瞬间先记住选区：部分 WebView2/CDP 合成右键会在 contextmenu 前清掉页面选区。
  var rightDownSel = '';
  window.addEventListener('mousedown', function(e){
    if (e.button !== 2) { return; }
    try {
      var el = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
      var tag = el && el.tagName ? String(el.tagName).toUpperCase() : '';
      rightDownSel = selectionOf(el, tag);
    } catch (err) { rightDownSel = ''; }
  }, true);
  window.addEventListener('contextmenu', function(e){
    try {
      // 冒泡阶段才看：页面自己的 contextmenu 监听（元素/文档）必须原样收到。
      // 旧实现用捕获 + stopPropagation，会把所有网页自己的右键逻辑吞掉（真机验收复现）。
      if (e.defaultPrevented) { return; }
      var el = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
      var tag = el && el.tagName ? String(el.tagName).toUpperCase() : '';
      var sel = selectionOf(el, tag) || rightDownSel || '';
      rightDownSel = '';
      var linkEl = el && el.closest ? el.closest('a[href]') : null;
      var link = linkEl ? absUrl(linkEl.getAttribute('href') || linkEl.href || '') : '';
      var imgEl = el && el.closest ? el.closest('img') : null;
      var image = imgEl ? absUrl(imgEl.currentSrc || imgEl.src || '') : '';
      var editable = tag === 'INPUT' || tag === 'TEXTAREA' || !!(el && el.isContentEditable);
      try { if (editable && el && typeof el.focus === 'function') el.focus(); } catch (err) {}
      var payload = JSON.stringify({
        __ihuiContextMenu: 1,
        x: Number(e.clientX) || 0,
        y: Number(e.clientY) || 0,
        vw: Number(window.innerWidth) || 0,
        vh: Number(window.innerHeight) || 0,
        selection: clipText(sel, 4000),
        link: clip(link, 2048),
        image: clip(image, 2048),
        editable: editable ? 1 : 0
      });
      // 等事件派发彻底结束再判定：页面若在 window 级监听里 preventDefault，就不弹宿主菜单。
      setTimeout(function () {
        try {
          if (e.defaultPrevented) { return; }
          e.preventDefault();
          sendHost(payload);
        } catch (err) {}
      }, 0);
    } catch (err) {}
  }, false);
})();"#;

/// 右键菜单「全选」：输入框聚焦时选中输入框内容，否则选中整页正文。
const SELECT_ALL_PAGE_JS: &str = r#"(function(){
  try {
    var el = document.activeElement;
    var tag = el && el.tagName ? String(el.tagName).toUpperCase() : '';
    if (el && (tag === 'INPUT' || tag === 'TEXTAREA') && typeof el.select === 'function') {
      el.select();
      return true;
    }
    if (el && el.isContentEditable) {
      var er = document.createRange();
      er.selectNodeContents(el);
      var es = window.getSelection();
      es.removeAllRanges();
      es.addRange(er);
      return true;
    }
    var root = document.body || document.documentElement;
    if (!root) { return false; }
    var range = document.createRange();
    range.selectNodeContents(root);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  } catch (e) { return false; }
})();"#;

/// 接住注入脚本从子标签发回的 opener 消息，转给发起标签执行（真实弹窗语义）。
#[cfg(target_os = "windows")]
fn install_dock_opener_channel(
    app: &AppHandle,
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    tab_id: u64,
) {
    use webview2_com::WebMessageReceivedEventHandler;
    use windows::core::PWSTR;

    let app_msg = app.clone();
    let handler = WebMessageReceivedEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut raw = PWSTR::null();
        if unsafe { args.TryGetWebMessageAsString(&mut raw) }.is_err() {
            return Ok(());
        }
        let text = unsafe { raw.to_string() }.unwrap_or_default();
        let Ok(v) = serde_json::from_str::<Value>(&text) else {
            return Ok(());
        };

        // ⓪ 页面右键：转成主界面事件，统一弹自定义右键菜单（默认 WebView2 菜单已关闭）。
        if v.get("__ihuiContextMenu").and_then(|x| x.as_u64()) == Some(1) {
            let text_field = |key: &str, max_chars: usize| -> String {
                v.get(key)
                    .and_then(|x| x.as_str())
                    .unwrap_or("")
                    .chars()
                    .take(max_chars)
                    .collect()
            };
            let payload = json!({
                "tabId": tab_id,
                "x": v.get("x").and_then(|x| x.as_f64()).unwrap_or(0.0),
                "y": v.get("y").and_then(|x| x.as_f64()).unwrap_or(0.0),
                "vw": v.get("vw").and_then(|x| x.as_f64()).unwrap_or(0.0),
                "vh": v.get("vh").and_then(|x| x.as_f64()).unwrap_or(0.0),
                "selection": text_field("selection", 4000),
                "link": text_field("link", 2048),
                "image": text_field("image", 2048),
                "editable": v.get("editable").and_then(|x| x.as_u64()) == Some(1),
            });
            let _ = app_msg.emit_to("main", "embedded-browser://dock-context-menu", payload);
            return Ok(());
        }

        // ① 父页调 window.open：宿主真的开一个标签，并绑定 opener/key 关系。
        if v.get("__ihuiOpen").and_then(|x| x.as_u64()) == Some(1) {
            let url = v
                .get("url")
                .and_then(|x| x.as_str())
                .unwrap_or("about:blank")
                .to_string();
            let key = v
                .get("key")
                .and_then(|x| x.as_str())
                .unwrap_or_default()
                .to_string();
            let parent = tab_id;
            let app2 = app_msg.clone();
            tauri::async_runtime::spawn(async move {
                match new_popup_tab(&app2, url.clone(), parent, key) {
                    Ok(child) => log::info!(
                        "[embedded-browser-dock] window.open → 标签 {child}（opener={parent}）{url}"
                    ),
                    Err(e) => log::warn!(
                        "[embedded-browser-dock] window.open 开标签失败 opener={parent} url={url}: {e}"
                    ),
                }
            });
            return Ok(());
        }

        // ② 父页对那个假子窗下指令（改地址/发消息/关窗）：派发到真实子标签。
        if v.get("__ihuiChildCmd").and_then(|x| x.as_u64()) == Some(1) {
            let key = v
                .get("key")
                .and_then(|x| x.as_str())
                .unwrap_or_default()
                .to_string();
            let cmd = v
                .get("cmd")
                .and_then(|x| x.as_str())
                .unwrap_or_default()
                .to_string();
            let child_id = {
                let s = state(&app_msg);
                s.child_keys
                    .iter()
                    .find(|(_, k)| k.as_str() == key)
                    .map(|(id, _)| *id)
            };
            let Some(child_id) = child_id else {
                return Ok(());
            };
            let Some(child) = app_msg.get_webview(&tab_label(child_id)) else {
                return Ok(());
            };
            match cmd.as_str() {
                "nav" => {
                    let u = v.get("url").and_then(|x| x.as_str()).unwrap_or_default();
                    if !u.is_empty() {
                        let _ = child.eval(format!("location.href = {}", js_string(u)));
                    }
                }
                "reload" => {
                    let _ = child.eval("location.reload()");
                }
                "msg" => {
                    let m = v.get("msg").and_then(|x| x.as_str()).unwrap_or_default();
                    let o = v.get("origin").and_then(|x| x.as_str()).unwrap_or("*");
                    let _ = child.eval(format!(
                        "window.postMessage({}, {})",
                        js_string(m),
                        js_string(o)
                    ));
                }
                "close" => {
                    let app2 = app_msg.clone();
                    // 登录页自己 window.close() 时同样先续期+回写种子,再销毁 webview。
                    // Cookie 读取在 Windows 主线程会死锁,必须放阻塞线程池执行。
                    tauri::async_runtime::spawn(async move {
                        let _ = tauri::async_runtime::spawn_blocking(move || {
                            if let Some(wv) = app2.get_webview(&tab_label(child_id)) {
                                crate::store_browser::flush_store_tab_before_close(&app2, child_id);
                                let _ = wv.close();
                            }
                        })
                        .await;
                    });
                    let _ = app_msg.emit_to(
                        "main",
                        "embedded-browser://dock-close-tab",
                        json!({ "id": child_id }),
                    );
                }
                _ => {}
            }
            return Ok(());
        }

        // ③ 子页把授权码/导航意图回传给父页。
        if v.get("__ihuiOpener").and_then(|x| x.as_u64()) != Some(1) {
            return Ok(());
        }
        let kind = v
            .get("kind")
            .and_then(|x| x.as_str())
            .unwrap_or_default()
            .to_string();
        let payload = v
            .get("payload")
            .and_then(|x| x.as_str())
            .unwrap_or_default()
            .to_string();
        let origin = v
            .get("origin")
            .and_then(|x| x.as_str())
            .unwrap_or("*")
            .to_string();
        let (opener_id, child_key) = {
            let s = state(&app_msg);
            (
                s.openers.get(&tab_id).copied(),
                s.child_keys.get(&tab_id).cloned().unwrap_or_default(),
            )
        };
        let Some(opener_id) = opener_id else {
            return Ok(());
        };
        let Some(opener) = app_msg.get_webview(&tab_label(opener_id)) else {
            return Ok(());
        };
        match kind.as_str() {
            "msg" => {
                // 优先走假子窗对象派发（页面里 source 才是它认识的那个窗）；
                // 没有补丁（老页面）时退回普通 postMessage。
                let _ = opener.eval(format!(
                    "(function(){{var k={};var m={};var o={};var ok=false;\
                     try{{ok=typeof __ihuiChildPostMessage==='function'&&__ihuiChildPostMessage(k,m,o);}}catch(e){{}}\
                     if(!ok){{try{{window.postMessage(m,o);}}catch(e){{}}}}}})()",
                    js_string(&child_key),
                    js_string(&payload),
                    js_string(&origin)
                ));
                log::info!(
                    "[embedded-browser-dock] 子页回传消息 tab={tab_id} → opener={opener_id} key={child_key}"
                );
            }
            "nav" => {
                let _ = opener.eval(format!(
                    "(function(){{ var u = {}; if (u) location.href = u; }})()",
                    js_string(&payload)
                ));
                log::info!(
                    "[embedded-browser-dock] 子页回传导航 tab={tab_id} → opener={opener_id}: {payload}"
                );
            }
            "reload" => {
                let _ = opener.eval("location.reload()");
            }
            "close" => {
                // 登录页自己 window.close()：宿主统一收尾并同步标签栏，不留残壳。
                let app2 = app_msg.clone();
                tauri::async_runtime::spawn(async move {
                    if let Some(wv) = app2.get_webview(&tab_label(tab_id)) {
                        let _ = wv.close();
                    }
                });
                let _ = app_msg.emit_to(
                    "main",
                    "embedded-browser://dock-close-tab",
                    json!({ "id": tab_id }),
                );
            }
            _ => {}
        }
        Ok(())
    }));
    let mut token = 0i64;
    let _ = unsafe { core.add_WebMessageReceived(&handler, &mut token) };
}

/// 停靠标签的 opener 代理脚本（2026-12-14 根治"SSO 登录成功仍显示未登录"）。
///
/// 真实浏览器里 `window.open()` 出来的窗口有 `window.opener`；政务/银行多合一登录页
/// 正是靠 `opener.postMessage(code)`（或改 `opener.location`）把授权码交回发起页。
/// 停靠标签是独立顶层 webview，`window.opener` 恒为 null，消息发给了空气 —— 于是
/// SSO 侧认证成功、主标签永远拿不到业务会话。这里给弹窗式子标签装一个代理 opener，
/// 把 postMessage / 导航 / 自关全部转回发起标签，语义与真实弹窗一致。
const OPENER_PROXY_JS: &str = r#"(function(){
  try {
    if (__ihuiOpenerBridge) { return; }
    __ihuiOpenerBridge = 1;
  } catch (e) { return; }
  var OPEN_URL = __OPEN_URL__;
  function send(kind, payload, origin) {
    try {
      window.dispatchEvent(new CustomEvent('__ihui_host_post_v1', { detail: JSON.stringify({
        __ihuiOpener: 1,
        kind: kind,
        payload: payload == null ? "" : String(payload),
        origin: origin || "*"
      }) }));
    } catch (e) {}
  }
  var loc = {
    href: OPEN_URL,
    origin: (function(){ try { return new URL(OPEN_URL).origin; } catch (e) { return ""; } })(),
    toString: function(){ return OPEN_URL; },
    valueOf: function(){ return OPEN_URL; },
    assign: function(u){ send("nav", u); },
    replace: function(u){ send("nav", u); },
    reload: function(){ send("reload"); }
  };
  var openerProxy = { closed: false, blur: function(){}, focus: function(){} };
  try {
    Object.defineProperty(openerProxy, "postMessage", {
      value: function(msg, origin){ send("msg", typeof msg === "string" ? msg : JSON.stringify(msg), origin); },
      configurable: true
    });
    Object.defineProperty(openerProxy, "close", {
      value: function(){ send("close"); }, configurable: true
    });
    Object.defineProperty(openerProxy, "location", {
      get: function(){ return loc; },
      set: function(v){ send("nav", v); },
      configurable: true
    });
  } catch (e) {}
  try {
    Object.defineProperty(window, "opener", {
      get: function(){ return openerProxy; },
      set: function(){},
      configurable: true
    });
  } catch (e) {
    try { window.opener = openerProxy; } catch (e2) {}
  }
  // 登录页常以 window.close() 结束自己：交给宿主关标签，避免留下残壳。
  try {
    Object.defineProperty(window, "close", {
      value: function(){ send("close"); },
      configurable: true
    });
  } catch (e) {}
})();"#;

/// 把宿主 SQL/JSON 字符串安全塞进脚本：走 serde_json 转义，杜绝引号注入。
fn js_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

/// 给某个弹窗式标签注入代理 opener（每次导航后都要重注入，SPA 重载会丢）。
fn inject_opener_proxy(app: &AppHandle, id: u64) {
    let opener_id = {
        let s = state(app);
        s.openers.get(&id).copied()
    };
    let Some(opener_id) = opener_id else {
        return;
    };
    let open_url = app
        .get_webview(&tab_label(opener_id))
        .and_then(|w| w.url().ok())
        .map(|u| u.to_string())
        .unwrap_or_default();
    let Some(wv) = app.get_webview(&tab_label(id)) else {
        return;
    };
    let script = OPENER_PROXY_JS.replace("__OPEN_URL__", &js_string(&open_url));
    if let Err(e) = wv.eval(&script) {
        log::warn!("[embedded-browser-dock] 注入 opener 代理失败 tab={id}: {e}");
    }
}

#[cfg(target_os = "windows")]
fn install_dock_accelerator(
    app: &AppHandle,
    wv: &Webview,
    tab_id: u64,
    container: &str,
    has_font_block: bool,
) {
    use webview2_com::{AcceleratorKeyPressedEventHandler, NewWindowRequestedEventHandler};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN, COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN,
    };
    use windows::core::PWSTR;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT};

    let app = app.clone();
    let container_id = container.to_string();
    let _ = wv.with_webview(move |pw| {
        let controller = pw.controller();
        let environment = pw.environment();
        let app_handler = app.clone();
        let handler = AcceleratorKeyPressedEventHandler::create(Box::new(move |_sender, args| {
            let Some(args) = args else {
                return Ok(());
            };
            let mut kind = COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN;
            unsafe { args.KeyEventKind(&mut kind)? };
            if kind != COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN
                && kind != COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN
            {
                return Ok(());
            }
            let ctrl = unsafe { GetKeyState(VK_CONTROL.0 as i32) } < 0;
            let alt = unsafe { GetKeyState(VK_MENU.0 as i32) } < 0;
            let shift = unsafe { GetKeyState(VK_SHIFT.0 as i32) } < 0;
            let mut vk = 0u32;
            unsafe { args.VirtualKey(&mut vk)? };
            let action = if ctrl {
                match vk {
                    0x44 if !shift => Some("favorite"),          // D 收藏当前页
                    0x46 => Some("find"),                 // F
                    0x48 if !shift => Some("history"),           // H 历史记录
                    0x4A if !shift => Some("downloads"),         // J 下载
                    0x4C => Some("focus-address"),        // L
                    0x50 if !shift => Some("print"),             // P 打印/另存 PDF
                    0x52 => Some(if shift { "hard-reload" } else { "reload" }), // R（Shift 忽略缓存）
                    0x53 if !shift => Some("save-page"),         // S 保存网页
                    0x55 if !shift => Some("view-source"),       // U 查看源码
                    0xBB | 0x6B => Some("zoom-in"),       // OEM + / 小键盘 +
                    0xBD | 0x6D => Some("zoom-out"),      // OEM - / 小键盘 -
                    0x30 | 0x60 => Some("zoom-reset"),    // 0 / 小键盘 0
                    0x31..=0x38 => Some(
                        ["tab-1", "tab-2", "tab-3", "tab-4", "tab-5", "tab-6", "tab-7", "tab-8"]
                            [(vk - 0x31) as usize],
                    ),
                    0x39 => Some("tab-last"),
                    0x54 => Some(if shift { "reopen-tab" } else { "new-tab" }), // T
                    0x57 => Some("close-tab"),            // W
                    0x09 => Some(if shift { "prev-tab" } else { "next-tab" }), // Tab
                    0x2E if shift => Some("clear-data"),  // Ctrl+Shift+Delete 清除数据
                    _ => None,
                }
            } else if alt && vk == 0x25 {
                Some("back")
            } else if alt && vk == 0x27 {
                Some("forward")
            } else if vk == 0x74 {
                Some(if shift { "hard-reload" } else { "reload" }) // F5（Shift 忽略缓存）
            } else if vk == 0x7B {
                Some("devtools")
            } else {
                None
            };
            if let Some(action) = action {
                let _ = app_handler.emit_to(
                    "main",
                    "embedded-browser://dock-shortcut",
                    json!({ "action": action }),
                );
                let _ = unsafe { args.SetHandled(true) };
            }
            Ok(())
        }));
        let mut token = 0i64;
        let _ = unsafe { controller.add_AcceleratorKeyPressed(&handler, &mut token) };

        // target=_blank / window.open：不弹独立窗，交给停靠面板新建内部标签。
        // 事件回调里直接 add_child 会跨线程等主线程，故只发事件，前端调 new_tab。
        let Ok(core) = (unsafe { controller.CoreWebView2() }) else {
            return;
        };
        apply_dock_profile_settings(&core);
        // 网页右键统一由页面注入脚本上报宿主、主界面弹自定义菜单，关闭 WebView2 自带原生菜单。
        if let Ok(settings) = unsafe { core.Settings() } {
            if let Err(e) = unsafe { settings.SetAreDefaultContextMenusEnabled(false) } {
                log::warn!("[embedded-browser-dock] 关闭 WebView2 默认右键菜单失败: {e}");
            }
        }
        install_dock_adblock(&core, &environment, tab_id);
        install_dock_css_font_intercept(&app, &core, tab_id, has_font_block);
        install_dock_downloads(&app, &core, tab_id);
        install_dock_permissions(&app, &core);
        install_dock_proxy_auth(&app, &core, &container_id);
        install_dock_opener_channel(&app, &core, tab_id);
        let app_new = app.clone();
        let new_window_handler =
            NewWindowRequestedEventHandler::create(Box::new(move |_sender, args| {
                let Some(args) = args else {
                    return Ok(());
                };
                let mut raw = PWSTR::null();
                unsafe { args.Uri(&mut raw)? };
                let uri = unsafe { raw.to_string() }.unwrap_or_default();
                if uri.is_empty() {
                    return Ok(());
                }
                // 记住"谁开的这个窗口"：新标签建好后要给它注入代理 opener。
                let fallback_container = active_container_id(&app_new);
                let opener_container = {
                    let mut s = state(&app_new);
                    s.pending_openers.retain(|(u, _)| u != &uri);
                    s.pending_openers.push((uri.clone(), tab_id));
                    if s.pending_openers.len() > 16 {
                        s.pending_openers.remove(0);
                    }
                    popup_target_container_for(&s.tabs, tab_id, &fallback_container)
                };
                // 不再交给前端去建标签：前端遇到同站点标签会"复用导航"，弹窗关系就丢了。
                // 这里由宿主自己建标签（异步，绕开 COM 回调线程不能 add_child 的限制），
                // 建完立刻绑定 opener。标签栏由 new_tab 内部的 tabs 事件同步。
                let app_spawn = app_new.clone();
                let uri_spawn = uri.clone();
                let container_spawn = opener_container.clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = new_tab_in_container(
                        &app_spawn,
                        Some(uri_spawn.clone()),
                        Some(container_spawn.clone()),
                    ) {
                        log::warn!(
                            "[embedded-browser-dock] 弹窗开标签失败 opener={tab_id} container={container_spawn} url={uri_spawn}: {e}"
                        );
                    } else {
                        log::info!(
                            "[embedded-browser-dock] 弹窗已开为标签 opener={tab_id} container={container_spawn} url={uri_spawn}"
                        );
                    }
                });
                let _ = unsafe { args.SetHandled(true) };
                Ok(())
            }));
        let mut token2 = 0i64;
        let _ = unsafe { core.add_NewWindowRequested(&new_window_handler, &mut token2) };
    });
}

#[cfg(not(target_os = "windows"))]
fn install_dock_accelerator(
    _app: &AppHandle,
    _wv: &Webview,
    _tab_id: u64,
    _container: &str,
    _has_font_block: bool,
) {}

fn create_tab(
    app: &AppHandle,
    url: Url,
    rect: DockRect,
    container: &str,
    background: bool,
) -> Result<u64, String> {
    if !container_exists(app, container) {
        return Err(format!("身份容器不存在: {container}"));
    }
    let container = container.to_string();
    let id = {
        let mut s = state(app);
        s.next_id += 1;
        s.next_id
    };
    let label = tab_label(id);
    let host_label = host_label(id);
    let container_spec = container_spec_by_id(app, &container);
    if let Some(old) = app.get_webview(&label) {
        let _ = old.close();
    }
    if let Some(old) = app.get_window(&host_label) {
        let _ = old.close();
    }
    // 新标签宿位与子 WebView 一律先以隐藏态创建（可见性由建完后的 show_only 按全局
    // 几何状态统一决定）。不能在这里清 DOCK_GEOMETRY_TRUSTED / DOCK_HIDDEN：那是整个
    // 停靠区共享的度量状态，清掉会把已有标签一起藏掉，而随后的测量又因矩形未变提前
    // 返回，导致新建标签永久停留在隐藏态（页面区全黑）。首次打开时 trusted 本就为
    // false，天然等到第一份可信几何再揭幕，不会闪默认矩形。
    log::info!(
        "[embedded-browser-dock] 新建宿位开始 id={id} background={background} container={container}"
    );
    let host = tauri::WindowBuilder::new(app, host_label.clone())
        .decorations(false)
        // 无边框窗默认带"阴影边框"(tao 的 UNDECORATED_SHADOW)：客户区会被内缩
        // 左8/上1/右8/下8 的非客户区。宿主已是主窗的真子窗口，这圈非客户区
        // 既不画任何东西（露出底下过期像素，最大化时就是右/下两条白边），
        // 又会盖住工作区左缘的分隔条。关掉阴影边框后客户区 = 整个宿主外框。
        .shadow(false)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        // 网页自身背景透明时不能把主界面透出来；宿主先铺不透明白底，页面只负责内容。
        .background_color(tauri::webview::Color(0xff, 0xff, 0xff, 0xff))
        .position(0.0, 0.0)
        .inner_size(rect.width, rect.height)
        .build()
        .map_err(|e| format!("创建右侧浏览器宿位失败: {e}"))?;
    // 建窗成功就先记账：即使下面 add_child 失败、这个 id 进不了 tabs，
    // sweep/close/destroy 也能找到它，不会留下盖住真页面的空壳。
    track_host(app, id);
    log::info!("[embedded-browser-dock] 新建宿位成功 id={id}");
    let token = new_token();
    let app_nav = app.clone();
    let app_load = app.clone();
    let token_nav = token.clone();
    let browser_args_str = container_browser_args(container_spec.as_ref());
    // 宿位先建在 about:blank，目标地址只在 add_child 成功后显式导航一次：
    // 直接给目标地址会被 Builder 先加载一次、末尾又显式 navigate 一次，下载链接
    // 等响应会触发两次 DownloadStarting（用户点一次重试出现两条下载记录）。
    let initial_url = Url::parse("about:blank").unwrap_or_else(|_| url.clone());
    let mut builder = WebviewBuilder::new(label.clone(), WebviewUrl::External(initial_url))
        // 原生 UA，避免与 WebView2 的 UA-CH 不一致触发税局风控。
        .additional_browser_args(&browser_args_str)
        // 停靠形态也必须挂交收权胶囊/提示条/确认条(2026-12-05):旧实现只注入
        // pick_script,页面里没有 __ihuiAgentBadge/__ihuiAgentConfirm —— AI 交权
        // 或要确认时,dock 用户屏幕上什么提示都没有。同一份 BAR_JS 以"只挂 agent UI"
        // 模式注入,不画页面工具条(标签栏/地址栏由主窗 React 负责)。
        .initialization_script(crate::embedded_browser_agent_tools::HELPER_HIDE_JS)
        .initialization_script(crate::embedded_browser::bar_js_agent_only(&token))
        .initialization_script(pick_script(&token))
        // AI 自动操作共享层：@ihui/dom-actions 页内核 + 观测采集 + 定位/动作辅助。
        .initialization_script(crate::embedded_browser_agent_tools::PAGE_API_JS)
        .initialization_script(crate::embedded_browser_agent_tools::OBSERVE_JS)
        .initialization_script(crate::embedded_browser_agent_tools::TOOLS_JS)
        .initialization_script(crate::embedded_browser_agent_tools::DIALOG_SHIM_JS)
        // 弹窗语义补丁：window.open 必须返回可用窗口对象，否则登录页会 fallback 成
        // 同标签跳转，SSO 授权码就没人接应（真机"登录成功仍显示未登录"的根因）。
        .initialization_script(PAGE_WINDOW_SHIM_JS)
        .initialization_script(PAGE_CONTEXT_MENU_JS)
        .initialization_script(PAGE_HOST_BRIDGE_SHIM_JS)
        .on_navigation(move |u| {
            if let Some(data) = is_pick_navigation(u, &token_nav) {
                state(&app_nav).picked = false;
                let _ = app_nav.emit_to(
                    "main",
                    "embedded-browser://element-picked",
                    data,
                );
                return false;
            }
            // 停靠形态的交收权/确认哨兵(2026-12-05):旧实现直接放行,点胶囊会
            // 导航到 browser.ihui.invalid/agent-control 这个不存在的域,页面直接跳走。
            // 与独立窗同一条派发入口,令牌校验同样强制。
            if let Some(action) = crate::embedded_browser::parse_sentinel(u) {
                if !crate::embedded_browser::sentinel_dispatch_allowed(u, &action, &token_nav) {
                    return false;
                }
                let a = app_nav.clone();
                tauri::async_runtime::spawn(async move {
                    crate::embedded_browser::handle_sentinel(a, action).await;
                });
                return false;
            }
            true
        })
        .on_page_load(move |wv, payload| {
            crate::embedded_browser_agent_tools::install_dialog_handler(&wv);
            crate::embedded_browser_agent_tools::install_frame_hooks(&wv);
            let url = payload.url().to_string();
            let app = app_load.clone();
            if url.contains("chinatax.gov.cn") {
                log::info!(
                    "[embedded-browser-dock] 税局页面加载事件 {:?}: {}",
                    payload.event(),
                    url
                );
            }
            update_tab(&app, id, Some(url.clone()), None);
            // 弹窗式标签：每次导航都补一次代理 opener。
            // 登录页拿到 code 后要么整页跳走、要么在 SPA 内切路由，自定义属性会被清掉；
            // 只在建标签时注入一次，第 2 次导航起就又会退化成 opener=null。
            if matches!(
                payload.event(),
                PageLoadEvent::Started | PageLoadEvent::Finished
            ) {
                inject_opener_proxy(&app, id);
            }
            // 每次导航开始都校正一次容器级时区/语言覆盖：WebView2 新建、恢复或
            // 跨文档导航后可能丢失 CDP 覆盖，这里补上，保证容器环境稳定。
            if matches!(payload.event(), PageLoadEvent::Started) {
                let spec_opt = tab_container_spec(&app, id);
                let mobile = site_mode_key(&url)
                    .map(|key| site_mode_is_mobile(&app, &key))
                    .unwrap_or(false);
                let desired = desired_site_user_agent(mobile, spec_opt.as_ref());
                let default_ua = cached_default_user_agent(id);
                let mut env_calls = spec_opt
                    .as_ref()
                    .map(|spec| {
                        container_cdp_env_calls(spec, desired.as_deref(), default_ua.as_deref())
                    })
                    .unwrap_or_default();
                if tab_emulation_viewport_active(id) {
                    env_calls.retain(|(method, _)| *method != "Emulation.setDeviceMetricsOverride");
                }
                if let Some(spec) = spec_opt.as_ref() {
                    let emu_state = tab_emulation_state(id);
                    env_calls.retain(|(method, _)| *method != "Emulation.setEmulatedMedia");
                    if let Some(call) = container_media_cdp_call_merged(spec, emu_state.as_ref()) {
                        env_calls.push(call);
                    }
                }
                if !env_calls.is_empty() {
                    let app_env = app.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Some(wv_env) = app_env.get_webview(&tab_label(id)) {
                            let _ = run_container_cdp_calls(&wv_env, env_calls).await;
                        }
                    });
                }
            }
            // 2026-12-10 真机事故兜底:标签 profile 的 HTTP 缓存损坏时,解析器会永远
            // 卡在 <script src> 上(readyState 恒为 loading、整页白、刷新无效),而
            // 网络本身是通的。这里在导航开始时挂一个 12 秒探针:仍 loading 且正文为空
            // ⇒ 清一次磁盘缓存(不动 Cookie)再重载;同一标签+URL 只自动修一次,
            // 防止坏站在"加载慢"与"重载"之间死循环。
            // 2026-12-11 真机事故:税局 SSO 回调页(`/mhzx/api/mh/tpass/code?code=...`)
            // 的 code 是一次性票,重载一次即作废。自愈探针若在这类 URL 上触发重载,
            // 会把刚拿到的登录票烧掉 ⇒ 用户看到“扫码成功但仍是未登录”。回调页一律不探。
            let sso_callback = url.contains("/tpass/code") || url.contains("code=");
            if matches!(payload.event(), PageLoadEvent::Started) && !sso_callback {
                // 在导航一开始就挂好 ServiceWorker 自动附加，避免站点在文档解析阶段（早于
                // Finished）就同步注册 SW、抢在自动附加开启前启动顶层脚本。
                #[cfg(target_os = "windows")]
                {
                    let app_auto = app.clone();
                    let tab_auto = id;
                    tauri::async_runtime::spawn(async move {
                        ensure_service_worker_autoattach(app_auto, tab_auto).await;
                    });
                }
                let app_stall = app.clone();
                let url_stall = url.clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(Duration::from_millis(12_000)).await;
                    let Some(wv_stall) = app_stall.get_webview(&tab_label(id)) else {
                        return;
                    };
                    let probe = "JSON.stringify({r:document.readyState,b:(document.body?document.body.innerText:\"\").length})";
                    let Ok(v) = crate::embedded_browser_agent::eval_json_on(
                        &wv_stall,
                        probe,
                        Duration::from_secs(3),
                    )
                    .await
                    else {
                        return;
                    };
                    let state = v.get("r").and_then(|x| x.as_str()).unwrap_or("");
                    let body_len = v.get("b").and_then(|x| x.as_u64()).unwrap_or(1);
                    if state != "loading" || body_len > 0 {
                        return;
                    }
                    let key = format!("{id}|{url_stall}");
                    let first = {
                        let set = STALL_REPAIRED
                            .get_or_init(|| Mutex::new(std::collections::HashSet::new()));
                        let mut g = set.lock().unwrap_or_else(|e| e.into_inner());
                        g.insert(key)
                    };
                    if !first {
                        return;
                    }
                    log::warn!(
                        "[embedded-browser-dock] 页面加载卡死(12s 仍 loading 且无正文),清磁盘缓存后重载: {url_stall}"
                    );
                    let cleared = crate::embedded_browser::clear_disk_cache(&wv_stall);
                    log::info!("[embedded-browser-dock] 清磁盘缓存结果={cleared},开始重载");
                    let _ = wv_stall.reload();
                });
            }
            if matches!(payload.event(), PageLoadEvent::Finished) {
                // 导航到别的站点后按该站点记住的偏好校正浏览器标识；若刚刚切换了模式，
                // 会在这里自动重载一次以拿到对应版本页面（已一致时不会重复刷新）。
                {
                    let app_mode = app.clone();
                    let url_mode = url.clone();
                    tauri::async_runtime::spawn(async move {
                        apply_site_mode_for_url(&app_mode, id, &url_mode, true);
                    });
                }
                // 容器 ServiceWorker 指纹：WebView2 的 SW 脚本下载绕过请求拦截层，页面文档就绪后
                // 持续监听该 WebView 的调试目标，把容器 Worker prelude 通过 CDP 会话注入
                // 新出现的 service_worker 目标。前 18 次加密轮询覆盖首屏，之后降频常驻到
                // 标签关闭或下一次导航（代号变更自动退出），覆盖用户交互后才懒注册的 SW。
                #[cfg(target_os = "windows")]
                {
                    let app_sw = app.clone();
                    let url_sw = url.clone();
                    let watch_gen = arm_service_worker_watch(id);
                    {
                        let app_auto = app.clone();
                        tauri::async_runtime::spawn(async move {
                            ensure_service_worker_autoattach(app_auto, id).await;
                        });
                    }
                    tauri::async_runtime::spawn(async move {
                        let mut attempt = 0usize;
                        loop {
                            let delay_ms = if attempt == 0 {
                                350
                            } else if attempt < 18 {
                                700
                            } else {
                                4000
                            };
                            tokio::time::sleep(Duration::from_millis(delay_ms)).await;
                            attempt += 1;
                            if !service_worker_watch_alive(id, watch_gen) {
                                break;
                            }
                            let Some(spec_sw) = tab_container_spec(&app_sw, id) else {
                                break;
                            };
                            let Some(wv_sw) = app_sw.get_webview(&tab_label(id)) else {
                                break;
                            };
                            match patch_container_service_workers(&wv_sw, &spec_sw.id, &url_sw).await {
                                Ok(n) if n > 0 => log::info!(
                                    "[embedded-browser-dock] 标签 {id} 已注入容器 ServiceWorker 指纹 {n} 个(第{attempt}次探测)"
                                ),
                                Ok(_) => {}
                                Err(e) => log::debug!(
                                    "[embedded-browser-dock] 标签 {id} ServiceWorker 指纹轮询未命中: {e}"
                                ),
                            }
                            // 首个 SW 注入后继续低频守望：站点可能稍后再注册第二个 SW 或版本更新。
                        }
                    });
                }
                // 店铺后台标签：CoreWebView2 此时才真正就绪，种子注入必须在这一刻
                // （与旧独立窗 on_browser_page_loaded 同一语义）。Cookie 调用不能
                // 留在 on_page_load 回调线程上，投递到异步任务并延后一拍。
                {
                    let app_seed = app.clone();
                    tauri::async_runtime::spawn(async move {
                        tokio::time::sleep(Duration::from_millis(200)).await;
                        // 页面加载后回写/续期 Cookie 会同步等 WebView2 回执(单次最长 4 秒),
                        // 绝不能在 Tokio 工作线程上跑，否则 19 个标签一起加载时全部工作线程被占死，
                        // 连建标签的 oneshot 回执都要排队几十秒。
                        let _ = tauri::async_runtime::spawn_blocking(move || {
                            if let Some(wv_seed) = app_seed.get_webview(&tab_label(id)) {
                                crate::store_browser::on_browser_page_loaded(&app_seed, id, &wv_seed);
                            }
                        })
                        .await;
                    });
                }
                // 页面导航完成后 WebView2 会重置 zoom，必须重新按当前宿位缩放。
                if let Some(rect) = LAST_DOCK_RECT.lock().ok().and_then(|r| *r) {
                    apply_page_zoom(&wv, &url, &rect);
                }
                reinject_reader_if_needed(&app, id, &url);
                crate::browser_store::record_visit(&app, &url, &url);
                let _ = crate::browser_bookmarks::record_visit(&app, &url, &url);
                sync_tab_mute(&app, id);
                refresh_title(&app, id);
                // 停靠形态没有工具条,胶囊/提示条/确认条全靠推送;导航到新文档后
                // 注入脚本内部的 agentPhase 归 idle、确认条默认 display:none,
                // 不推就是"AI 等你操作/等你确认"凭空消失,用户看不到条、只能等
                // 60 秒超时。独立窗走 refresh_active_bar → push_bar_state 已含
                // confirm,这里补上同一批(2026-12-05,与 dock 交收权注入同族修复)。
                crate::embedded_browser_agent::push_badge(&app);
                // 文档就绪后再量一次宽度：固定宽页面缩到面板内，响应式页面保持 100%。
                // 税局交给 WebView2 的 zoom，不再叠前端 CSS zoom。
                if !url.contains("chinatax.gov.cn") {
                    let _ = wv.eval(FIT_TO_PANEL_SCRIPT);
                }
                // 税局：快照里的登录票在首帧前没有覆盖到这个标签的新 profile，
                // 文档就绪后补种，再刷一次让业务页拿到票，用户不必每次重扫码。
                // 必须离开 on_page_load 回调线程再做 CookieManager 调用：这里直接
                // 调 wv.cookies()/set_cookie 会在主线程等待自身，页面卡白且后续日志
                // 一条都不出（2026-12-09 实测）。挪到异步线程，延迟 300ms 等文档稳定。
                if url.contains("chinatax.gov.cn") {
                    let app_seed = app.clone();
                    tauri::async_runtime::spawn(async move {
                        tokio::time::sleep(Duration::from_millis(300)).await;
                        if let Some(wv) = app_seed.get_webview(&tab_label(id)) {
                            crate::tax_session_keepalive::handle_tax_page_loaded(&app_seed, &wv, &url)
                                .await;
                        }
                    });
                }
                // 文档就绪后校准一次停靠边界真值（投递到主线程，安全）。
                schedule_dock_calibration(&app);
            }
            // 首次 add_child 后页面的 CoreWebView2 才真正就绪；这里不重复建 webview。
            let _ = wv;
        });
    // 停靠标签共用**同一份** WebView2 profile（`dock-profile`）。
    //
    // 2026-12-14 立（根治“登录完还是未登录”）：旧实现每个标签一份 `tab-<id>` 数据目录，
    // 于是每个标签各有独立 Cookie 罐。而税局/商店的登录都是「弹窗里登录、主标签用票」——
    // SSO 在弹窗标签里种下的会话票全落在弹窗自己的罐里，主标签永远拿不到，
    // 表现就是用户扫码/输密码明明成功、回到主标签仍显示未登录。
    // 主窗已占用默认 profile，子 webview 再用同一目录会 0x8007139F（文件夹被锁），
    // 故这里用**专属的 dock-profile**：与主窗隔离，但所有停靠标签之间共享。
    // 目录跨启动稳定（不带 pid），登录态才能留住。
    if let Some(base) = browser_data_dir(app) {
        // 不同身份容器使用独立数据目录，彼此 Cookie/本地存储/缓存互不相通。
        let dir = base.join(container_profile_name(&container));
        let _ = std::fs::create_dir_all(&dir);
        builder = builder.data_directory(dir);
    }
    // 停靠浏览器支持 Chromium 扩展（仅 Windows WebView2）：与主窗隔离的 dock-profile
    // 正好满足「启用扩展的 WebView 必须使用独立数据目录」约束；扩展由设置里的
    // 扩展管理面板通过 Profile7.AddBrowserExtension 安装到该 profile，跨启动保留。
    #[cfg(target_os = "windows")]
    {
        builder = builder.browser_extensions_enabled(true);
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
            favicon: String::new(),
            muted: false,
            pinned: false,
            discarded: false,
            container: container.clone(),
            background,
        });
        if background {
            touch_tab_used(&mut s, id);
        } else {
            let prev_active = s.active;
            s.active = Some(id);
            // 旧活动标签从这一刻起才算“转入后台”，空闲休眠倒计时必须从切走时开始，
            // 否则一个看了很久的标签刚切走 1.5 秒就会被误判为闲置超时。
            if let Some(prev) = prev_active {
                if prev != id {
                    touch_tab_used(&mut s, prev);
                }
            }
            touch_tab_used(&mut s, id);
        }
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
    let deferred_fp_script = container_spec.as_ref().and_then(container_fingerprint_script);
    let has_font_block = container_spec
        .as_ref()
        .and_then(|c| c.font_profile.as_deref())
        .map(|profile| {
            !container_font_isolation_plan(
                profile,
                container_installed_font_families(),
                container_font_substitute_names(),
            )
            .2
            .is_empty()
        })
        .unwrap_or(false);
    let mut deferred_container_calls: Option<Vec<(&'static str, String)>> = None;
    match host.add_child(
        builder,
        PhysicalPosition::new(0, NATIVE_TAB_H),
        PhysicalSize::new(
            (rect.width * scale).round().max(1.0) as u32,
            (((rect.height * scale) - NATIVE_TAB_H as f64).max(80.0)).round() as u32,
        ),
    ) {
        Ok(wv) => {
            // 先 add_child 再把宿位收编为主窗子窗：主窗最小化时，子窗的 WebView2
            // 控制器创建会以 E_INVALIDARG(参数错误) 失败；放在主窗最小化前仍是独立
            // 隐藏顶层窗，能正常建 WebView2，之后再由 place_host 挂成子窗。
            place_host(app, &host, rect, false);
            install_dock_accelerator(app, &wv, id, &container, has_font_block);
            crate::embedded_browser_agent_tools::install_frame_hooks(&wv);
            if let (Ok(pos), Ok(size)) = (wv.position(), wv.size()) {
                log::info!(
                    "[embedded-browser-dock] add_child ok id={id} pos=({:.0},{:.0}) size=({:.0},{:.0})",
                    pos.x, pos.y, size.width, size.height
                );
            }
            // 新标签在首次导航前先套用该站点的移动版/桌面版偏好与容器自定义 UA，
            // 否则网站已经按桌面 UA 返回页面，再去改 UA 就得白刷新一次。
            let desktop_ua = container_spec
                .as_ref()
                .and_then(|c| c.user_agent.clone())
                .filter(|s| !s.is_empty());
            let initial_mobile = site_mode_key(url.as_str())
                .map(|key| site_mode_is_mobile(app, &key))
                .unwrap_or(false);
            let initial_ua = desired_site_user_agent(initial_mobile, container_spec.as_ref());
            if let Some(key) = site_mode_key(url.as_str()) {
                if initial_ua.is_some() {
                    match set_webview_user_agent(&wv, id, initial_ua.as_deref()) {
                        Ok(()) => mark_site_mode_applied(id, &key, initial_mobile, desktop_ua.as_deref()),
                        Err(e) => log::warn!(
                            "[embedded-browser-dock] 新标签套用站点/容器标识失败 host={key}: {e}"
                        ),
                    }
                } else {
                    mark_site_mode_applied(id, &key, initial_mobile, desktop_ua.as_deref());
                }
            }
            // 只配置系统平台、没填自定义 UA 的新标签：先读出并缓存宿主默认 UA，
            // 下面 CDP 才能带上当前运行时版本，把 Sec-CH-UA-Platform 同步成容器平台。
            let has_platform = container_spec
                .as_ref()
                .and_then(|c| c.platform.as_deref())
                .map(|p| !p.trim().is_empty())
                .unwrap_or(false);
            if initial_ua.is_none() && has_platform {
                if let Err(e) = set_webview_user_agent(&wv, id, None) {
                    log::warn!(
                        "[embedded-browser-dock] 新标签读取宿主默认标识失败: {e}"
                    );
                }
            }
            schedule_native_tabstrip(app);
            // 容器级时区/语言/UA 元数据必须赶在首次导航前经 CDP 写入，脚本才能拿到正确环境；
            // 硬件指纹脚本同样要在首次导航前注册，有配置时把首次导航挪到异步任务里。
            let env_spec = container_spec_by_id(app, &container);
            let default_ua = cached_default_user_agent(id);
            sync_dock_request_identity(
                id,
                env_spec.as_ref().or(container_spec.as_ref()),
                initial_ua.as_deref().or(default_ua.as_deref()),
            );
            let mut env_calls = env_spec
                .as_ref()
                .map(|spec| {
                    container_cdp_env_calls(spec, initial_ua.as_deref(), default_ua.as_deref())
                })
                .unwrap_or_default();
            if !dock_request_blocked_local_fonts_for(id).is_empty() {
                env_calls.extend(dock_font_isolation_cache_cdp_calls(true));
            }
            if !env_calls.is_empty() {
                deferred_container_calls = Some(env_calls);
            }
        }
        Err(e) => {
            let mut s = state(app);
            s.tabs.retain(|t| t.id != id);
            if s.active == Some(id) {
                s.active = s.tabs.last().map(|t| t.id);
            }
            drop(s);
            // 先隐藏再关闭，且从总账摘除；否则异步 close 落地前，空壳仍在
            // 最上层把已有真页面盖黑，后续重试还会多出一个重复停靠窗。
            close_host(app, id);
            return Err(format!("创建右侧浏览器标签失败: {e}"));
        }
    }
    // 成功建窗后，顺手把历史遗留的孤儿宿位清掉。
    sweep_orphan_hosts(app, Some(id));
    // 5 秒兜底：若主界面 DOM 测量一直没回来（旧前端/注入失败），不能让页面
    // 永久隐藏；按当前矩形揭幕一次，后续 measured 到达仍会按权威值重落位。
    {
        let app_fallback = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(5000));
            if DOCK_HIDDEN.load(Ordering::SeqCst) {
                return;
            }
            let active = {
                let s = state(&app_fallback);
                s.active == Some(id)
            };
            if !active || DOCK_GEOMETRY_TRUSTED.load(Ordering::SeqCst) {
                return;
            }
            DOCK_GEOMETRY_TRUSTED.store(true, Ordering::SeqCst);
            show_only(&app_fallback, id);
        });
    }

    // add_child 不会自动加载 Builder 里的 URL，显式导航一次（与独立窗同一条实测结论）。
    if deferred_container_calls.is_some() || deferred_fp_script.is_some() {
        let calls = deferred_container_calls.unwrap_or_default();
        let fp_script = deferred_fp_script;
        let app_nav = app.clone();
        let label_nav = label.clone();
        let url_nav = url.clone();
        tauri::async_runtime::spawn(async move {
            let Some(wv_nav) = app_nav.get_webview(&label_nav) else {
                return;
            };
            if fp_script.is_some() {
                if let Err(e) =
                    apply_container_fingerprint_script(&app_nav, id, &wv_nav, fp_script).await
                {
                    log::warn!("[embedded-browser-dock] 标签 {id} 容器硬件指纹注册失败: {e}");
                }
            }
            let _ = run_container_cdp_calls(&wv_nav, calls).await;
            // 必须在首次导航前完成 ServiceWorker 自动附加，否则文档解析期同步注册的
            // 顶层 ServiceWorker 可能抢在 setAutoAttach 之前执行脚本，首屏信标读到宿主值。
            #[cfg(target_os = "windows")]
            {
                // ServiceWorker 自动附加是首帧前加固项，但 CDP 回执在后台多标签并发建窗时
                // 可能十几秒才回来；首航绝不能被它无限拖住（税局保活窗 15 秒就超时重建，
                // 19 个商店标签也会被串成几分钟）。最多等 3 秒，超时继续首航，异步登记仍生效。
                if tokio::time::timeout(
                    Duration::from_secs(3),
                    ensure_service_worker_autoattach(app_nav.clone(), id),
                )
                .await
                .is_err()
                {
                    log::debug!("[embedded-browser-dock] 标签 {id} ServiceWorker 自动附加等待超时，继续首航");
                }
            }
            // 商店后台标签:首次导航前先把号池种子写进 Cookie 罐/首帧存储脚本,
            // 避免无票首跳被平台判匿名并清掉有效 Cookie(Google 等会直接过期旧票)。
            // 预种内部有 4 秒同步 CDP 回执等待；绝不能占着 Tokio 工作线程阻塞，
            // 否则 19 个标签的异步首航任务会排队串行，税局保活窗 15 秒都被拖到超时重建。
            let wv_preseed = wv_nav.clone();
            let url_preseed = url_nav.clone();
            let pre = tauri::async_runtime::spawn_blocking(move || {
                crate::store_browser::preseed_store_tab_before_navigation(
                    &wv_preseed,
                    url_preseed.as_str(),
                )
            })
            .await
            .unwrap_or(0);
            if pre > 0 {
                tokio::time::sleep(std::time::Duration::from_millis(400)).await;
            }
            log::info!("[embedded-browser-dock] 标签 {id} 首次导航提交 pre={pre} url={url_nav}");
            match wv_nav.navigate(url_nav.clone()) {
                Ok(()) => log::info!("[embedded-browser-dock] 标签 {id} 首次导航已投递"),
                Err(e) => log::warn!("[embedded-browser-dock] 标签 {id} 容器环境首次导航失败: {e}"),
            }
        });
    } else {
        #[cfg(target_os = "windows")]
        {
            let app_nav = app.clone();
            let label_nav = label.clone();
            let url_nav = url.clone();
            tauri::async_runtime::spawn(async move {
                // 同首航任务：最多等 3 秒，别让 ServiceWorker 回执拖死普通标签首航。
                if tokio::time::timeout(
                    Duration::from_secs(3),
                    ensure_service_worker_autoattach(app_nav.clone(), id),
                )
                .await
                .is_err()
                {
                    log::debug!("[embedded-browser-dock] 标签 {id} ServiceWorker 自动附加等待超时，继续首航");
                }
                if let Some(wv_nav) = app_nav.get_webview(&label_nav) {
                    let wv_preseed = wv_nav.clone();
                    let url_preseed = url_nav.clone();
                    let pre = tauri::async_runtime::spawn_blocking(move || {
                        crate::store_browser::preseed_store_tab_before_navigation(
                            &wv_preseed,
                            url_preseed.as_str(),
                        )
                    })
                    .await
                    .unwrap_or(0);
                    if pre > 0 {
                        tokio::time::sleep(std::time::Duration::from_millis(400)).await;
                    }
                    log::info!("[embedded-browser-dock] 标签 {id} 首次导航提交 pre={pre} url={url_nav}");
                    match wv_nav.navigate(url_nav.clone()) {
                        Ok(()) => log::info!("[embedded-browser-dock] 标签 {id} 首次导航已投递"),
                        Err(e) => log::warn!("[embedded-browser-dock] 标签 {id} 首次导航失败: {e}"),
                    }
                }
            });
        }
        #[cfg(not(target_os = "windows"))]
        if let Some(wv) = app.get_webview(&label) {
            if let Err(e) = wv.navigate(url.clone()) {
                log::warn!("[embedded-browser-dock] 标签 {id} 首次导航失败: {e}");
            }
        }
    }
    Ok(id)
}

/// 截图兜底时把当前活动标签页重新举到最上层：屏幕抓取会先唤起主窗口聚焦，
/// 主窗口被激活后可能盖住独立宿位窗口，抓到主窗 HTML 而不是停靠网页。
pub(crate) fn raise_active_for_capture(app: &AppHandle) {
    let active = {
        let s = state(app);
        if !s.open {
            None
        } else {
            s.active.filter(|id| {
                s.tabs
                    .iter()
                    .any(|t| t.id == *id && !t.discarded)
            })
        }
    };
    if let Some(id) = active {
        show_only(app, id);
    }
}

fn show_only(app: &AppHandle, id: u64) {
    // 先收孤儿：失败建窗的 id 不在 tabs 里，只遍历 tabs 永远隐藏不到它。
    sweep_orphan_hosts(app, Some(id));
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    let can_show = !DOCK_HIDDEN.load(Ordering::SeqCst)
        && DOCK_GEOMETRY_TRUSTED.load(Ordering::SeqCst);
    // 弹层隐藏只针对宿主窗显隐；wv 自身仍按“有这个活动标签”保持可见，避免后台节流。
    let can_show_host = can_show && !DOCK_PAGE_HIDDEN.load(Ordering::SeqCst);
    for tab_id in ids {
        let active = tab_id == id && can_show_host;
        let wv_active = tab_id == id && can_show;
        // 这里直接改宿位显隐（绕过 set_bounds_impl），落位去重记录随之作废。
        forget_applied_bounds(tab_id);
        if let Some(host) = app.get_window(&host_label(tab_id)) {
            if active {
                let _ = host.show();
                #[cfg(target_os = "windows")]
                if let Ok(hwnd) = host.hwnd() {
                    unsafe {
                        let _ = SetWindowPos(
                            hwnd,
                            Some(HWND_TOP),
                            0,
                            0,
                            0,
                            0,
                            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
                        );
                    }
                }
            } else {
                let _ = host.hide();
            }
        }
        if let Some(wv) = app.get_webview(&tab_label(tab_id)) {
            if wv_active {
                let _ = wv.show();
            } else {
                let _ = wv.hide();
            }
        }
    }
}

fn ensure_open(app: &AppHandle, url: Url, rect: Option<DockRect>, announce: bool) -> Result<(), String> {
    let _guard = opening(app);
    let rect = clamp_rect(rect.unwrap_or_else(|| rect_of(app)), app);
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
        show_only(app, active);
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
        show_only(app, id);
        emit_tabs(app);
        if announce {
            emit_open_request(app, url.as_str());
        }
        return Ok(());
    }

    let container = active_container_id(app);
    let id = create_tab(app, url.clone(), rect, &container, false)?;
    {
        let mut s = state(app);
        s.open = true;
        s.rect = Some(rect);
        s.active = Some(id);
    }
    apply_rect_to_all(app, rect);
    show_only(app, id);
    emit_tabs(app);
    if announce {
        emit_open_request(app, url.as_str());
        reveal_browser_tag(app);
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
    s.tabs.iter().any(|t| !t.background)
}

pub fn tab_id_at(app: &AppHandle, index: usize) -> Option<u64> {
    let s = state(app);
    s.tabs
        .iter()
        .filter(|t| !t.background)
        .nth(index)
        .map(|t| t.id)
}

pub fn tab_ids(app: &AppHandle) -> Vec<u64> {
    let s = state(app);
    s.tabs
        .iter()
        .filter(|t| !t.background)
        .map(|t| t.id)
        .collect()
}

pub fn active_webview(app: &AppHandle) -> Option<Webview> {
    let id = active_id(app)?;
    app.get_webview(&tab_label(id))
}

pub(crate) fn active_tab_id(app: &AppHandle) -> Option<u64> {
    active_id(app)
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

/// 当前活动标签站点的 origin（scheme://host[:port]）。
pub fn current_origin(app: &AppHandle) -> String {
    current_url(app)
        .map(|u| permission_origin(&u))
        .unwrap_or_default()
}

pub fn state_json(app: &AppHandle) -> Value {
    let s = state(app);
    let tabs = s
        .tabs
        .iter()
        .filter(|t| !t.background)
        .map(|t| {
            json!({
                "id": t.id,
                "url": t.url,
                "title": t.title,
                "active": s.active == Some(t.id),
                "favicon": t.favicon,
                "muted": t.muted,
                "pinned": t.pinned,
                "discarded": t.discarded,
                "container": t.container,
            })
        })
        .collect::<Vec<_>>();
    let url = s
        .active
        .and_then(|id| s.tabs.iter().find(|t| t.id == id))
        .map(|t| t.url.clone());
    // 弹窗 opener 关系一并回给控制面：SSO 登录排查时要能直接看出"谁是弹窗、谁开的"。
    let openers = s
        .openers
        .iter()
        .map(|(k, v)| json!({ "tab": k, "opener": v }))
        .collect::<Vec<_>>();
    json!({
        "open": s.open,
        "url": url,
        "tabs": tabs,
        "active": s.active,
        "degraded": false,
        "docked": true,
        "openers": openers,
        "pendingOpeners": s.pending_openers.len(),
        "containers": containers_json(app).get("containers").cloned().unwrap_or(Value::Array(Vec::new())),
        "activeContainer": containers_json(app).get("active").cloned().unwrap_or(json!(DEFAULT_CONTAINER_ID)),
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

/// 强制刷新（忽略缓存）的 CDP 参数：只让本次导航绕过 HTTP 缓存，不删除磁盘缓存，
/// 也不会影响其它标签页的缓存复用。
const HARD_RELOAD_CDP_PARAMS: &str = r#"{"ignoreCache":true}"#;

/// 强制刷新当前标签页：通过 WebView2 的 CDP `Page.reload` 带 `ignoreCache` 重载。
#[cfg(target_os = "windows")]
async fn hard_reload_active(app: &AppHandle) -> Result<(), String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows_core::HSTRING;
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let tx_ok = tx.clone();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx_ok.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |hr, _raw: String| {
                let out = match hr {
                    Ok(()) => Ok(()),
                    Err(e) => Err(format!("强制刷新失败: {e}")),
                };
                let _ = tx_handler.send(out);
                Ok(())
            }));
            unsafe {
                core.CallDevToolsProtocolMethod(
                    &HSTRING::from("Page.reload"),
                    &HSTRING::from(HARD_RELOAD_CDP_PARAMS),
                    &handler,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("强制刷新失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("强制刷新失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(8)))
        .await
        .map_err(|e| format!("等待强制刷新失败: {e}"))?;
    match waited {
        Ok(Ok(())) => Ok(()),
        Ok(Err(e)) => Err(e),
        Err(_) => Err("强制刷新超时".to_string()),
    }
}

#[cfg(not(target_os = "windows"))]
async fn hard_reload_active(_app: &AppHandle) -> Result<(), String> {
    Err("强制刷新仅支持 Windows(WebView2)".to_string())
}

/// 整页长截图的最大宽高（CSS 像素）：避免超长页面一次生成过大的位图撑爆内存。
const FULL_PAGE_MAX_WIDTH: f64 = 4000.0;
const FULL_PAGE_MAX_HEIGHT: f64 = 16000.0;

#[cfg(target_os = "windows")]
struct FullPageShot {
    bytes: Vec<u8>,
    width: u32,
    height: u32,
    truncated: bool,
}

/// 调用活动页 WebView2 的 CDP 方法并解析 JSON 返回值。
#[cfg(target_os = "windows")]
async fn call_dock_cdp_method(
    wv: &tauri::webview::Webview,
    method: &'static str,
    params: String,
) -> Result<Value, String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows_core::HSTRING;
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_ok = tx.clone();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx_ok.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                move |hr, raw: String| {
                    let out = match hr {
                        Ok(()) => Ok(raw),
                        Err(e) => Err(format!("{method} 失败: {e}")),
                    };
                    let _ = tx_handler.send(out);
                    Ok(())
                },
            ));
            unsafe {
                core.CallDevToolsProtocolMethod(
                    &HSTRING::from(method),
                    &HSTRING::from(params.as_str()),
                    &handler,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("{method} 调用失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("{method} 调用失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(Duration::from_secs(12))
    })
    .await
    .map_err(|e| format!("等待 {method} 返回失败: {e}"))?;
    let raw = match waited {
        Ok(Ok(raw)) => raw,
        Ok(Err(e)) => return Err(e),
        Err(_) => return Err(format!("{method} 超时")),
    };
    serde_json::from_str(&raw).map_err(|e| format!("{method} 返回无法解析: {e}"))
}

/// 调用指定扁平 CDP 会话（如 ServiceWorker 目标）的方法并解析 JSON 返回值。
/// WebView2 159 上旧的 `Target.sendMessageToTarget` 非扁平投递会返回
/// `0x80070057 参数错误`，导致被 `waitForDebuggerOnStart` 暂停的 ServiceWorker 无法注入
/// 也无法放行；统一改用 `CallDevToolsProtocolMethodForSession`（ICoreWebView2_11）直接
/// 向扁平 sessionId 发命令，回执由命令完成回调同步返回，不再依赖事件中转。
#[cfg(target_os = "windows")]
async fn call_dock_cdp_session_method(
    wv: &tauri::webview::Webview,
    session_id: &str,
    method: &'static str,
    params: String,
) -> Result<Value, String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_11;
    use windows_core::{Interface, HSTRING};
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_ok = tx.clone();
    let tx_fail = tx.clone();
    let session_owned = session_id.to_string();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let core11: ICoreWebView2_11 = core.cast()?;
            let tx_handler = tx_ok.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                move |hr, raw: String| {
                    let out = match hr {
                        Ok(()) => Ok(raw),
                        Err(e) => Err(format!("{method} 失败: {e}")),
                    };
                    let _ = tx_handler.send(out);
                    Ok(())
                },
            ));
            unsafe {
                core11.CallDevToolsProtocolMethodForSession(
                    &HSTRING::from(session_owned.as_str()),
                    &HSTRING::from(method),
                    &HSTRING::from(params.as_str()),
                    &handler,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("{method} 调用失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("{method} 调用失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(Duration::from_secs(12))
    })
    .await
    .map_err(|e| format!("等待 {method} 返回失败: {e}"))?;
    let raw = match waited {
        Ok(Ok(raw)) => raw,
        Ok(Err(e)) => return Err(e),
        Err(_) => return Err(format!("{method} 超时")),
    };
    serde_json::from_str(&raw).map_err(|e| format!("{method} 返回无法解析: {e}"))
}

/// 为停靠标签注册 `Target.setAutoAttach`（waitForDebuggerOnStart=true）：新 ServiceWorker 在脚本
/// 执行前被暂停并上报 `Target.attachedToTarget`，宿主先投递容器 prelude 再放行，覆盖 top-level /
/// install 阶段就开始读取设备指纹的站点；非目标或非同源目标一律立即放行，绝不把业务 Worker 卡死。
#[cfg(target_os = "windows")]
async fn ensure_service_worker_autoattach(app: AppHandle, tab_id: u64) {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use webview2_com::DevToolsProtocolEventReceivedEventHandler;
    use windows_core::HSTRING;
    {
        let mut set = service_worker_autoattach_tabs()
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        if !set.insert(tab_id) {
            return;
        }
    }
    let Some(wv) = app.get_webview(&tab_label(tab_id)) else {
        service_worker_autoattach_tabs()
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&tab_id);
        return;
    };
    let app_evt = app.clone();
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    let tx_fail = tx.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let handler = DevToolsProtocolEventReceivedEventHandler::create(Box::new(
                move |_sender, args| {
                    let Some(args) = args else {
                        return Ok(());
                    };
                    let mut raw = windows_core::PWSTR::null();
                    if unsafe { args.ParameterObjectAsJson(&mut raw) }.is_ok() {
                        if let Ok(json) = unsafe { raw.to_string() } {
                            if json.contains("waitingForDebugger") {
                                let app_task = app_evt.clone();
                                tauri::async_runtime::spawn(async move {
                                    handle_service_worker_attached(&app_task, tab_id, json).await;
                                });
                            }
                        }
                    }
                    Ok(())
                },
            ));
            let receiver = unsafe {
                core.GetDevToolsProtocolEventReceiver(&HSTRING::from(
                    "Target.attachedToTarget",
                ))
            }?;
            let mut token = 0i64;
            unsafe {
                receiver.add_DevToolsProtocolEventReceived(&handler, &mut token)?;
            }
            // 事件订阅随 WebView 存续；把接收器留在进程内直到 WebView 销毁，避免刚注册就被释放。
            std::mem::forget(receiver);
            std::mem::forget(handler);
            // 同时订阅暂停期会话回执：Target.sendMessageToTarget 只是异步投递，
            // 必须从 Target.receivedMessageFromTarget 拿到本次递增 id 的 Runtime.evaluate 回执，
            // 才能确认 prelude 已真正进入 ServiceWorker，而不是在上下文未就绪时静默丢失。
            let eval_handler = DevToolsProtocolEventReceivedEventHandler::create(Box::new(
                move |_sender, args| {
                    let Some(args) = args else {
                        return Ok(());
                    };
                    let mut raw = windows_core::PWSTR::null();
                    if unsafe { args.ParameterObjectAsJson(&mut raw) }.is_ok() {
                        if let Ok(json) = unsafe { raw.to_string() } {
                            if let Ok(v) = serde_json::from_str::<Value>(&json) {
                                let Some(session_id) =
                                    v.get("sessionId").and_then(Value::as_str)
                                else {
                                    return Ok(());
                                };
                                let Some(message) =
                                    v.get("message").and_then(Value::as_str)
                                else {
                                    return Ok(());
                                };
                                let Some(reply_id) = serde_json::from_str::<Value>(message)
                                    .ok()
                                    .and_then(|m| m.get("id").and_then(Value::as_u64))
                                else {
                                    return Ok(());
                                };
                                let waiter = service_worker_eval_waiters()
                                    .lock()
                                    .ok()
                                    .and_then(|mut m| {
                                        if m.get(session_id).map(|(id, _)| *id)
                                            == Some(reply_id)
                                        {
                                            m.remove(session_id)
                                        } else {
                                            None
                                        }
                                    });
                                if let Some((_id, tx_reply)) = waiter {
                                    let _ = tx_reply.send(message.to_string());
                                }
                            }
                        }
                    }
                    Ok(())
                },
            ));
            let eval_receiver = unsafe {
                core.GetDevToolsProtocolEventReceiver(&HSTRING::from(
                    "Target.receivedMessageFromTarget",
                ))
            }?;
            let mut eval_token = 0i64;
            unsafe {
                eval_receiver.add_DevToolsProtocolEventReceived(&eval_handler, &mut eval_token)?;
            }
            std::mem::forget(eval_receiver);
            std::mem::forget(eval_handler);
            let tx_ok = tx.clone();
            let done = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                move |hr, _raw: String| {
                    let out = match hr {
                        Ok(()) => Ok(()),
                        Err(e) => Err(format!("Target.setAutoAttach 失败: {e}")),
                    };
                    let _ = tx_ok.send(out);
                    Ok(())
                },
            ));
            let params = r#"{"autoAttach":true,"waitForDebuggerOnStart":true,"flatten":true}"#;
            unsafe {
                core.CallDevToolsProtocolMethod(
                    &HSTRING::from("Target.setAutoAttach"),
                    &HSTRING::from(params),
                    &done,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("注册 ServiceWorker 自动附加失败: {e}")));
        }
    });
    let outcome = if let Err(e) = delivered {
        Err(format!("注册 ServiceWorker 自动附加失败: {e}"))
    } else {
        tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(8)))
            .await
            .ok()
            .and_then(|r| r.ok())
            .unwrap_or_else(|| Err("注册 ServiceWorker 自动附加超时".to_string()))
    };
    match outcome {
        Ok(()) => log::info!("[embedded-browser-dock] 标签 {tab_id} 已开启 ServiceWorker 自动附加(启动前注入)"),
        Err(e) => {
            service_worker_autoattach_tabs()
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .remove(&tab_id);
            log::debug!("[embedded-browser-dock] 标签 {tab_id} ServiceWorker 自动附加未开启: {e}");
        }
    }
}

#[cfg(target_os = "windows")]
fn dock_frame_origin_from_url(raw: &str) -> Option<String> {
    let parsed = Url::parse(raw).ok()?;
    let effective = match parsed.scheme() {
        "http" | "https" => parsed,
        "blob" | "filesystem" => Url::parse(parsed.path()).ok()?,
        _ => return None,
    };
    if !matches!(effective.scheme(), "http" | "https") {
        return None;
    }
    Some(effective.origin().ascii_serialization())
}

#[cfg(target_os = "windows")]
fn collect_dock_frame_origins(node: &Value, out: &mut std::collections::HashSet<String>) {
    if let Some(frame) = node.get("frame") {
        if let Some(origin) = frame
            .get("securityOrigin")
            .and_then(Value::as_str)
            .and_then(dock_frame_origin_from_url)
        {
            out.insert(origin);
        }
        if let Some(origin) = frame
            .get("url")
            .and_then(Value::as_str)
            .and_then(dock_frame_origin_from_url)
        {
            out.insert(origin);
        }
    }
    if let Some(children) = node.get("childFrames").and_then(Value::as_array) {
        for child in children {
            collect_dock_frame_origins(child, out);
        }
    }
}

/// 取当前 WebView 顶层及所有子框架的源（含跨域 iframe）。
/// 跨域 iframe 在关闭站点隔离后与顶层同进程，它也可以注册自己的 ServiceWorker；
/// 只按顶层页面源过滤会把这类 ServiceWorker 漏给宿主原生指纹，因此按整棵帧树放行。
#[cfg(target_os = "windows")]
async fn dock_frame_origins(
    wv: &Webview,
    fallback_url: Option<&str>,
) -> std::collections::HashSet<String> {
    let mut origins = std::collections::HashSet::new();
    if let Ok(tree) = call_dock_cdp_method(wv, "Page.getFrameTree", "{}".to_string()).await {
        if let Some(root) = tree.get("frameTree") {
            collect_dock_frame_origins(root, &mut origins);
        }
    }
    if origins.is_empty() {
        if let Some(origin) = fallback_url.and_then(dock_frame_origin_from_url) {
            origins.insert(origin);
        }
    }
    origins
}

#[cfg(target_os = "windows")]
async fn handle_service_worker_attached(app: &AppHandle, tab_id: u64, raw: String) {
    let Ok(v) = serde_json::from_str::<Value>(&raw) else {
        return;
    };
    let Some(session_id) = v.get("sessionId").and_then(Value::as_str) else {
        return;
    };
    let info = v.get("targetInfo").cloned().unwrap_or(Value::Null);
    let target_type = info.get("type").and_then(Value::as_str).unwrap_or("");
    let waiting = v
        .get("waitingForDebugger")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let Some(wv) = app.get_webview(&tab_label(tab_id)) else {
        return;
    };
    if waiting {
        if let Err(e) = call_dock_cdp_session_method(
            &wv,
            session_id,
            "Runtime.runIfWaitingForDebugger",
            "{}".to_string(),
        )
        .await
        {
            log::warn!("[embedded-browser-dock] 标签 {tab_id} ServiceWorker 放行失败: {e}");
        }
        let _ = tauri::async_runtime::spawn_blocking(|| {
            std::thread::sleep(Duration::from_millis(150))
        })
        .await;
    }
    if waiting && target_type == "service_worker" {
        if let Some(spec) = tab_container_spec(app, tab_id) {
            let prelude = container_worker_preludes()
                .lock()
                .ok()
                .and_then(|m| m.get(&spec.id).cloned())
                .unwrap_or_default();
            let page_url = wv.url().ok().map(|u| u.as_str().to_string());
            let allowed_origins = dock_frame_origins(&wv, page_url.as_deref()).await;
            let target_origin = info
                .get("url")
                .and_then(Value::as_str)
                .and_then(|u| Url::parse(u).ok())
                .map(|u| u.origin().ascii_serialization());
            let same_origin = target_origin
                .as_ref()
                .is_some_and(|origin| allowed_origins.contains(origin));
            if same_origin && !prelude.is_empty() {
                if let Err(e) = call_dock_cdp_session_method(
                    &wv,
                    session_id,
                    "Runtime.enable",
                    "{}".to_string(),
                )
                .await
                {
                    log::warn!("[embedded-browser-dock] 标签 {tab_id} ServiceWorker Runtime.enable 失败: {e}");
                }
                let deadline = std::time::Instant::now() + Duration::from_secs(3);
                let mut injected = false;
                let mut last_err = String::new();
                loop {
                    let eval_params = json!({
                        "expression": prelude.as_str(),
                        "returnByValue": false,
                        "awaitPromise": false
                    })
                    .to_string();
                    match call_dock_cdp_session_method(
                        &wv,
                        session_id,
                        "Runtime.evaluate",
                        eval_params,
                    )
                    .await
                    {
                        Ok(reply) => {
                            if reply.get("exceptionDetails").is_none() {
                                injected = true;
                            } else {
                                last_err = reply.to_string().chars().take(300).collect();
                            }
                        }
                        Err(e) => {
                            last_err = e;
                        }
                    }
                    if injected || std::time::Instant::now() >= deadline {
                        break;
                    }
                    let _ = tauri::async_runtime::spawn_blocking(|| {
                        std::thread::sleep(Duration::from_millis(80))
                    })
                    .await;
                }
                if injected {
                    if let Some(target_id) = info.get("targetId").and_then(Value::as_str) {
                        service_worker_prelude_hashes()
                            .lock()
                            .unwrap_or_else(|e| e.into_inner())
                            .insert(target_id.to_string(), worker_prelude_hash(&prelude));
                    }
                    log::info!(
                        "[embedded-browser-dock] 标签 {tab_id} 已在 ServiceWorker 启动前注入容器指纹(已确认回执)"
                    );
                } else {
                    log::warn!(
                        "[embedded-browser-dock] 标签 {tab_id} ServiceWorker 启动前注入未确认: {last_err}"
                    );
                }
            }
        }
    }
}

/// 通过 WebView2 调试协议把容器 Worker 前置脚本注入该 WebView 下已启动的 ServiceWorker。
/// WebView2 的 ServiceWorker 脚本下载不经过 per-webview 请求拦截层，因此改用根目标上的
/// `Target.getTargets` 发现 service_worker 目标，`Target.attachToTarget`（非扁平）拿会话，
/// 再用 `Target.sendMessageToTarget` 向该会话投递 `Runtime.evaluate` 执行同一份容器 prelude。
/// 按 targetId + prelude 指纹去重，避免页面多次加载时对同一 Worker 重复注入。
#[cfg(target_os = "windows")]
async fn patch_container_service_workers(
    wv: &Webview,
    container_id: &str,
    page_url: &str,
) -> Result<usize, String> {
    let allowed_origins = dock_frame_origins(wv, Some(page_url)).await;
    let prelude = container_worker_preludes()
        .lock()
        .ok()
        .and_then(|m| m.get(container_id).cloned())
        .unwrap_or_default();
    if prelude.is_empty() {
        return Ok(0);
    }
    let hash = worker_prelude_hash(&prelude);
    let targets = call_dock_cdp_method(wv, "Target.getTargets", "{}".to_string()).await?;
    let infos = targets
        .get("targetInfos")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let live_ids: std::collections::HashSet<String> = infos
        .iter()
        .filter_map(|t| t.get("targetId").and_then(Value::as_str).map(String::from))
        .collect();
    {
        let mut map = service_worker_prelude_hashes()
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        map.retain(|id, _| live_ids.contains(id));
    }
    let mut patched = 0usize;
    for info in infos {
        if info.get("type").and_then(Value::as_str) != Some("service_worker") {
            continue;
        }
        let Some(target_id) = info.get("targetId").and_then(Value::as_str) else {
            continue;
        };
        // 只注入属于当前标签帧树（顶层或跨域 iframe）的 ServiceWorker，避免同进程里
        // 其他站点/标签的工作线程被套上本容器指纹。
        if !allowed_origins.is_empty() {
            let target_origin = info
                .get("url")
                .and_then(Value::as_str)
                .and_then(|u| Url::parse(u).ok())
                .map(|u| u.origin().ascii_serialization());
            if !target_origin
                .as_ref()
                .is_some_and(|origin| allowed_origins.contains(origin))
            {
                continue;
            }
        }
        {
            let map = service_worker_prelude_hashes()
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            if map.get(target_id).copied() == Some(hash) {
                continue;
            }
        }
        let attach_params = json!({ "targetId": target_id, "flatten": true }).to_string();
        let attach = match call_dock_cdp_method(
            wv,
            "Target.attachToTarget",
            attach_params,
        )
        .await
        {
            Ok(v) => v,
            Err(e) => {
                log::debug!("[embedded-browser-dock] ServiceWorker 目标附加失败 {target_id}: {e}");
                continue;
            }
        };
        let Some(session_id) = attach.get("sessionId").and_then(Value::as_str) else {
            continue;
        };
        let eval_params = json!({
            "expression": prelude,
            "returnByValue": false,
            "awaitPromise": false
        })
        .to_string();
        match call_dock_cdp_session_method(wv, session_id, "Runtime.evaluate", eval_params).await {
            Ok(reply) if reply.get("exceptionDetails").is_none() => {
                service_worker_prelude_hashes()
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .insert(target_id.to_string(), hash);
                patched += 1;
            }
            Ok(reply) => {
                log::debug!(
                    "[embedded-browser-dock] ServiceWorker 注入异常 {target_id}: {}",
                    reply.to_string().chars().take(200).collect::<String>()
                );
            }
            Err(e) => {
                log::debug!("[embedded-browser-dock] ServiceWorker 注入失败 {target_id}: {e}");
            }
        }
    }
    Ok(patched)
}
fn full_page_capture_params(width: f64, height: f64) -> String {
    serde_json::json!({
        "format": "png",
        "captureBeyondViewport": true,
        "fromSurface": true,
        "clip": {
            "x": 0,
            "y": 0,
            "width": width,
            "height": height,
            "scale": 1
        }
    })
    .to_string()
}

#[cfg(target_os = "windows")]
async fn capture_full_page_active(app: &AppHandle) -> Result<FullPageShot, String> {
    use base64::Engine;
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let metrics =
        call_dock_cdp_method(&wv, "Page.getLayoutMetrics", "{}".to_string()).await?;
    let size = metrics
        .get("cssContentSize")
        .or_else(|| metrics.get("contentSize"))
        .ok_or_else(|| "页面尺寸信息为空".to_string())?;
    let raw_width = size.get("width").and_then(Value::as_f64).unwrap_or(0.0);
    let raw_height = size.get("height").and_then(Value::as_f64).unwrap_or(0.0);
    if !(raw_width.is_finite() && raw_height.is_finite()) || raw_width < 1.0 || raw_height < 1.0 {
        return Err("页面尺寸无效，无法整页截图".to_string());
    }
    let width = raw_width.ceil().clamp(1.0, FULL_PAGE_MAX_WIDTH);
    let height = raw_height.ceil().clamp(1.0, FULL_PAGE_MAX_HEIGHT);
    let truncated = raw_width > FULL_PAGE_MAX_WIDTH || raw_height > FULL_PAGE_MAX_HEIGHT;
    let params = full_page_capture_params(width, height);
    let shot = call_dock_cdp_method(&wv, "Page.captureScreenshot", params).await?;
    let b64 = shot
        .get("data")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "整页截图返回为空".to_string())?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| format!("整页截图解码失败: {e}"))?;
    if bytes.is_empty() {
        return Err("整页截图结果为空".to_string());
    }
    Ok(FullPageShot {
        bytes,
        width: width.round() as u32,
        height: height.round() as u32,
        truncated,
    })
}

/// 手动「修复页面」：只清磁盘缓存(不动 Cookie / 登录态)后重载当前标签。
/// 与 12 秒自动自愈同一条底层能力；给用户一个白屏时的确定出口。
pub fn repair_active(app: &AppHandle) -> Result<(), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let cleared = crate::embedded_browser::clear_disk_cache(&wv);
    log::info!("[embedded-browser-dock] 手动修复页面: 清磁盘缓存={cleared}");
    wv.reload().map_err(|e| format!("修复重载失败: {e}"))
}

pub fn home_active(app: &AppHandle) -> Result<(), String> {
    navigate_active(app, &dock_home())
}

pub fn new_tab(app: &AppHandle, url: Option<String>) -> Result<Value, String> {
    let (value, _id) = new_tab_with_id(app, url)?;
    Ok(value)
}

/// 在指定身份容器里新开标签；不给 container 时落当前激活容器。
pub fn new_tab_in_container(
    app: &AppHandle,
    url: Option<String>,
    container: Option<String>,
) -> Result<Value, String> {
    let (value, _id) = new_tab_with_id_container(app, url, container)?;
    Ok(value)
}

/// 供 legacy embedded_browser::open_tab_for_url 转发：新建停靠标签，
/// 返回标签 id 与 webview label（保持旧调用方的返回契约）。
pub(crate) fn new_tab_labelled(
    app: &AppHandle,
    url: String,
    title: Option<String>,
) -> Option<(u64, String)> {
    let (_value, id) = new_tab_with_id(app, Some(url)).ok()?;
    if let Some(t) = title {
        let mut s = state(app);
        if let Some(tab) = s.tabs.iter_mut().find(|tab| tab.id == id) {
            tab.title = t;
        }
    }
    Some((id, webview_label(id)))
}

/// 后台保活标签（店铺账号自动登录用）：不激活、不展开工作区、不占用户标签位、
/// 不进标签条、不被回收。用户主动点开时由 `switch_tab` 提升为普通标签。
/// 页面加载回调与普通标签完全同一条（种子注入/保活脚本照常工作）。
/// 异步版新建后台标签：一律把真正的建窗 `WindowBuilder::build`/`add_child` 投到
/// 主线程执行，调用方（tokio 工作线程）只等结果。后台线程直接建 WebView2 时若
/// 与前一个标签的页面加载回调撞在一起，会偶发把主线程互等卡死（2026-12-24 实测）。
pub(crate) async fn new_background_tab_labelled_async(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Option<(u64, String)> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let app_main = app.clone();
    if app
        .run_on_main_thread(move || {
            let res = new_background_tab_labelled(&app_main, url, title);
            let _ = tx.send(res);
        })
        .is_err()
    {
        return None;
    }
    rx.await.ok().flatten()
}

pub(crate) fn new_background_tab_labelled(
    app: &AppHandle,
    url: String,
    title: Option<String>,
) -> Option<(u64, String)> {
    let container = active_container_id(app);
    new_background_tab_in_container(app, url, title, &container)
}

/// 指定身份容器的后台保活标签：税局保活必须固定落默认容器（dock-profile），
/// 与停靠税局标签共用同一份 Cookie 罐，绝不跟随用户当前切到的其它身份容器。
pub(crate) fn new_background_tab_in_default_container(
    app: &AppHandle,
    url: String,
    title: Option<String>,
) -> Option<(u64, String)> {
    new_background_tab_in_container(app, url, title, DEFAULT_CONTAINER_ID)
}

fn new_background_tab_in_container(
    app: &AppHandle,
    url: String,
    title: Option<String>,
    container: &str,
) -> Option<(u64, String)> {
    let parsed = Url::parse(&url).ok()?;
    let rect = rect_of(app);
    let id = create_tab(app, parsed, rect, container, true).ok()?;
    if let Some(t) = title {
        let mut s = state(app);
        if let Some(tab) = s.tabs.iter_mut().find(|tab| tab.id == id) {
            tab.title = t;
        }
    }
    Some((id, webview_label(id)))
}

/// 默认浏览器 / 外部链接入口：在右侧工作区浏览器**新标签**打开 URL，并展开工作区。
/// 与 [`open_default`]（AI navigate，复用/导航当前标签）不同：外链不覆盖用户
/// 正在看的页面；也绝不创建独立浏览器窗口（独立窗只能由用户显式「弹出」）。
pub async fn open_link(app: AppHandle, url: String) -> Result<Value, String> {
    if !crate::embedded_browser::is_browsable_url(&url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let (state_value, id) = new_tab_with_id(&app, Some(parsed.to_string()))?;
    // 外链是用户当下要看的页面：通知前端收起本地文档工作区视图，避免挡住刚打开的授权/登录页。
    let _ = app.emit_to(
        "main",
        "desktop-external-url-opened",
        json!({ "url": parsed.to_string(), "tabId": id }),
    );
    // 外部链接抵达:必须先把主窗显示并带到前台,用户才能第一时间看到打开的页面。
    crate::reveal_main_window(
        &app,
        "default_browser_open_link",
        "默认浏览器/外部程序打开链接",
    );
    reveal_browser_tag(&app);
    // 启动恢复/后台任务可能在同一时刻把其他标签(如税局会话)设为活动页;
    // 在短窗口内把本次外链标签重新置前,确保用户第一眼看到的就是跳转目标。
    let keep_app = app.clone();
    std::thread::spawn(move || {
        for ms in [350_u64, 1200, 2800] {
            std::thread::sleep(std::time::Duration::from_millis(ms));
            let (alive, active) = {
                let s = state(&keep_app);
                (s.tabs.iter().any(|t| t.id == id), s.active == Some(id))
            };
            if !alive {
                break;
            }
            if !active {
                let _ = switch_tab(&keep_app, id);
            }
        }
    });
    Ok(state_value)
}

/// 第 104 批：弹窗目标标签应继承发起标签的身份容器：WebView2 `NewWindowRequested`
/// （`<a target="_blank">` 等原生通道）与页面脚本 `window.open` 通道必须共用这一规则，
/// 不能落到当前选中容器，否则多容器并存时弹窗会带着另一套指纹和登录态打开。
fn popup_target_container_for(tabs: &[DockTab], opener_id: u64, fallback: &str) -> String {
    tabs.iter()
        .find(|t| t.id == opener_id)
        .map(|t| t.container.trim())
        .filter(|c| !c.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| fallback.to_string())
}

/// 页面 `window.open` 出来的弹窗标签：建标签，并把 opener / 窗口 key 绑上。
fn new_popup_tab(app: &AppHandle, url: String, parent: u64, key: String) -> Result<u64, String> {
    // 弹窗属于发起页所在的同一身份容器，否则 SSO 弹窗里的登录态回不到主标签。
    let fallback_container = active_container_id(app);
    let parent_container = {
        let s = state(app);
        popup_target_container_for(&s.tabs, parent, &fallback_container)
    };
    let (_value, id) = new_tab_with_id_container(app, Some(url), Some(parent_container))?;
    {
        let mut s = state(app);
        s.openers.insert(id, parent);
        s.child_keys.insert(id, key);
    }
    inject_opener_proxy(app, id);
    Ok(id)
}

fn new_tab_with_id(app: &AppHandle, url: Option<String>) -> Result<(Value, u64), String> {
    new_tab_with_id_container(app, url, None)
}

fn new_tab_with_id_container(
    app: &AppHandle,
    url: Option<String>,
    container: Option<String>,
) -> Result<(Value, u64), String> {
    let container = container
        .filter(|c| !c.trim().is_empty())
        .unwrap_or_else(|| active_container_id(app));
    if !container_exists(app, &container) {
        return Err(format!("身份容器不存在: {container}"));
    }
    let target = url.clone().unwrap_or_else(dock_home);
    // about:blank 是页面先开空白窗再写地址的常见套路，必须放行（随后由父页下发的导航指令接手）。
    if target != "about:blank" && !crate::embedded_browser::is_browsable_url(&target) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = target
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let was_open = is_open(app);
    // 停靠面板标签上限：每次新建前现读设置（默认 10，4~20），与“独立窗口”分开计数；
    // about:blank 是前端首帧占位/弹窗临时空页，不计入真实标签数。
    if target != "about:blank" {
        let max_tabs = crate::browser_settings::current().max_dock_tabs as usize;
        loop {
            let count = { real_tab_count(&state(app)) };
            if count < max_tabs {
                break;
            }
            // 标签位满时自动回收最久未用的非固定、非当前标签腾位；
            // 只有所有标签都被固定/都在用时才拒绝，不让外部登录回跳只留一条后台日志。
            let evict = {
                let s = state(app);
                let active = s.active;
                s.tabs
                    .iter()
                    .filter(|t| {
                        t.url != "about:blank" && !t.pinned && !t.background && Some(t.id) != active
                    })
                    .min_by_key(|t| s.last_used_ms.get(&t.id).copied().unwrap_or(0))
                    .map(|t| t.id)
            };
            let Some(evict_id) = evict else {
                return Err(format!(
                    "停靠面板标签已达上限（{max_tabs} 个），可在浏览器设置里调大上限或关闭不用的标签"
                ));
            };
            log::info!(
                "[embedded-browser-dock] 标签位已满，自动回收最久未用的非固定标签 {evict_id} 腾位"
            );
            close_tab(app, evict_id)?;
        }
    }
    let _guard = opening(app);
    let rect = clamp_rect(rect_of(app), app);
    // 弹窗式子窗口：认领"谁开的我"（先按完整地址，再按同站点兜底），建好后装代理 opener。
    let opener_id = {
        let mut s = state(app);
        let idx = s
            .pending_openers
            .iter()
            .position(|(u, _)| u == &target)
            .or_else(|| {
                let host = Url::parse(&target)
                    .ok()
                    .and_then(|u| u.host_str().map(|h| h.to_string()));
                host.and_then(|h| {
                    s.pending_openers.iter().position(|(u, _)| {
                        Url::parse(u)
                            .ok()
                            .and_then(|p| p.host_str().map(|x| x == h))
                            .unwrap_or(false)
                    })
                })
            })
            // 弹窗几乎不会并发：只剩一条待认领时直接归给它，避免前端规范化过的
            // 地址（去 hash、补斜杠）与事件里的原始 url 对不上而丢 opener。
            .or_else(|| {
                if s.pending_openers.len() == 1 {
                    Some(0)
                } else {
                    None
                }
            });
        idx.map(|i| s.pending_openers.remove(i).1)
    };
    let id = create_tab(app, parsed, rect, &container, false)?;
    if let Some(opener_id) = opener_id {
        {
            let mut s = state(app);
            s.openers.insert(id, opener_id);
        }
        inject_opener_proxy(app, id);
        log::info!("[embedded-browser-dock] 新标签 {id} 绑定 opener={opener_id} url={target}");
    }
    {
        let mut s = state(app);
        s.open = true;
        s.rect = Some(rect);
        s.active = Some(id);
    }
    show_only(app, id);
    emit_tabs(app);
    if !was_open {
        emit_open_request(app, &target);
    }
    Ok((state_json(app), id))
}

/// 把休眠标签按原 URL 重新物化：新建一个 webview 后沿用旧标签的 id 位置与元数据，
/// 外部仍拿到新 id（前端从 emit 的 tab 列表同步），避免复用尚未释放的窗口 label。
fn materialize_discarded_tab(app: &AppHandle, old_id: u64) -> Result<u64, String> {
    let (url, title, favicon, muted, pinned, index, opener, child_key, container) = {
        let s = state(app);
        let index = s
            .tabs
            .iter()
            .position(|t| t.id == old_id)
            .ok_or_else(|| format!("标签 {old_id} 不存在"))?;
        let t = &s.tabs[index];
        if !t.discarded {
            return Ok(old_id);
        }
        (
            t.url.clone(),
            t.title.clone(),
            t.favicon.clone(),
            t.muted,
            t.pinned,
            index,
            s.openers.get(&old_id).copied(),
            s.child_keys.get(&old_id).cloned(),
            t.container.clone(),
        )
    };
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("恢复休眠标签地址失败: {e}"))?;
    let prev_trusted = DOCK_GEOMETRY_TRUSTED.load(Ordering::SeqCst);
    let rect = rect_of(app);
    let new_id = create_tab(app, parsed, rect, &container, false)?;
    {
        let mut s = state(app);
        let new_pos = s
            .tabs
            .iter()
            .position(|t| t.id == new_id)
            .ok_or_else(|| "恢复休眠标签失败：新标签未落账".to_string())?;
        let mut tab = s.tabs.remove(new_pos);
        tab.title = title;
        tab.favicon = favicon;
        tab.muted = muted;
        tab.pinned = pinned;
        tab.discarded = false;
        let insert_at = index.min(s.tabs.len());
        s.tabs.insert(insert_at, tab);
        s.tabs.retain(|t| t.id != old_id);
        s.active = Some(new_id);
        s.open = true;
        if let Some(parent) = opener {
            s.openers.insert(new_id, parent);
        }
        if let Some(key) = child_key {
            s.child_keys.insert(new_id, key);
        }
        s.openers.remove(&old_id);
        s.child_keys.remove(&old_id);
        s.last_used_ms.remove(&old_id);
        touch_tab_used(&mut s, new_id);
    }
    {
        let mut guard = reader_state_store().lock().unwrap_or_else(|e| e.into_inner());
        if let Some(map) = guard.as_mut() {
            if let Some(state_value) = map.remove(&old_id) {
                map.insert(new_id, state_value);
            }
        }
    }
    DOCK_GEOMETRY_TRUSTED.store(prev_trusted, Ordering::SeqCst);
    inject_opener_proxy(app, new_id);
    log::info!("[embedded-browser-dock] 休眠标签恢复 old={old_id} new={new_id} url={url}");
    Ok(new_id)
}

pub fn switch_tab(app: &AppHandle, id: u64) -> Result<(), String> {
    let discarded = {
        let s = state(app);
        let Some(tab) = s.tabs.iter().find(|t| t.id == id) else {
            return Err(format!("标签 {id} 不存在"));
        };
        tab.discarded
    };
    let target = if discarded {
        materialize_discarded_tab(app, id)?
    } else {
        id
    };
    {
        let mut s = state(app);
        if !s.tabs.iter().any(|t| t.id == target) {
            return Err(format!("标签 {target} 不存在"));
        }
        if s.active != Some(target) {
            if let Some(prev) = s.active {
                touch_tab_used(&mut s, prev);
            }
        }
        s.active = Some(target);
        s.open = true;
        if let Some(tab) = s.tabs.iter_mut().find(|t| t.id == target) {
            tab.background = false;
        }
        touch_tab_used(&mut s, target);
    }
    apply_rect_to_all(app, rect_of(app));
    show_only(app, target);
    schedule_dock_screen_cdp_sync(app, target);
    emit_tabs(app);
    Ok(())
}

#[derive(Clone)]
struct ClosedTab {
    url: String,
    title: String,
    container: String,
}

static CLOSED_TABS: OnceLock<Mutex<Vec<ClosedTab>>> = OnceLock::new();

fn push_closed_tab(tab: ClosedTab) {
    let m = CLOSED_TABS.get_or_init(|| Mutex::new(Vec::new()));
    let mut guard = m.lock().unwrap_or_else(|e| e.into_inner());
    guard.push(tab);
    while guard.len() > 20 {
        guard.remove(0);
    }
}

pub fn close_tab(app: &AppHandle, id: u64) -> Result<(), String> {
    let closed = {
        let s = state(app);
        s.tabs
            .iter()
            .find(|t| t.id == id)
            .map(|t| {
                (
                    ClosedTab {
                        url: t.url.clone(),
                        title: t.title.clone(),
                        container: t.container.clone(),
                    },
                    t.background,
                )
            })
    };
    if let Some((c, background)) = closed {
        // 只记真正有页面的普通标签；空白弹窗/占位/后台保活标签不占用户重开栈。
        if !background && c.url != "about:blank" && !c.url.is_empty() {
            push_closed_tab(c);
        }
    }
    // 先隐藏再关闭，避免异步 close 落地前旧页面仍盖在新活动页上。
    set_dock_request_accept_language(id, None);
    set_dock_request_ua_identity(id, None);
    set_dock_request_container_id(id, None);
    service_worker_watch_generation()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(&id);
    service_worker_autoattach_tabs()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(&id);
    // 关标签前先把店铺账号的会话票转持久并回写号池种子;webview 销毁后再读就晚了。
    crate::store_browser::flush_store_tab_before_close(app, id);
    close_host(app, id);
    let next = {
        let mut s = state(app);
        let old_index = s.tabs.iter().position(|t| t.id == id);
        s.tabs.retain(|t| t.id != id);
        s.last_used_ms.remove(&id);
        s.openers.remove(&id);
        s.child_keys.remove(&id);
        if let Some(guard) = READER_TAB_STATE.lock().ok().as_mut() {
            if let Some(map) = guard.as_mut() {
                map.remove(&id);
            }
        }
        if s.active == Some(id) {
            s.active = old_index
                .and_then(|idx| s.tabs.get(idx).filter(|t| !t.background).map(|t| t.id))
                .or_else(|| {
                    s.tabs
                        .iter()
                        .rev()
                        .find(|t| !t.background)
                        .map(|t| t.id)
                });
        }
        if let Some(active) = s.active {
            touch_tab_used(&mut s, active);
        }
        if !s.tabs.iter().any(|t| !t.background) {
            s.open = false;
        }
        s.active
    };
    // 把失败建窗留下的其他孤儿也一并收掉。
    sweep_orphan_hosts(app, next);
    if let Some(next) = next {
        show_only(app, next);
    }
    emit_tabs(app);
    Ok(())
}

/// 关闭其他标签（保留 `keep`，不传则保留当前活动标签）。
pub fn close_other_tabs(app: &AppHandle, keep: Option<u64>) -> Result<Value, String> {
    let keep_id = keep.or_else(|| state(app).active).ok_or_else(|| "没有可保留的活动标签".to_string())?;
    if !state(app).tabs.iter().any(|t| t.id == keep_id) {
        return Err(format!("标签 {keep_id} 不存在"));
    }
    let ids: Vec<u64> = state(app)
        .tabs
        .iter()
        .filter(|t| t.id != keep_id && !t.background)
        .map(|t| t.id)
        .collect();
    for id in ids {
        close_tab(app, id)?;
    }
    // 注意：不能写成 `if let Some(id) = state(app)...`——临时锁守卫会活到 if let 整块，
    // 随后 switch_tab 再取同一把锁就会自锁（2026-12-21 实测卡死整壳）。
    let keep_tab = {
        let s = state(app);
        s.tabs.iter().find(|t| t.id == keep_id).map(|t| t.id)
    };
    if let Some(id) = keep_tab {
        switch_tab(app, id)?;
    }
    Ok(state_json(app))
}

/// 关闭指定标签右侧的全部标签（`tab_id` 不传则用当前活动标签）。
pub fn close_tabs_to_right(app: &AppHandle, tab_id: Option<u64>) -> Result<Value, String> {
    let target = tab_id.or_else(|| state(app).active).ok_or_else(|| "没有活动标签".to_string())?;
    let ids: Vec<u64> = {
        let s = state(app);
        let index = s
            .tabs
            .iter()
            .position(|t| t.id == target)
            .ok_or_else(|| format!("标签 {target} 不存在"))?;
        s.tabs
            .iter()
            .skip(index + 1)
            .filter(|t| !t.background)
            .map(|t| t.id)
            .collect()
    };
    for id in ids {
        close_tab(app, id)?;
    }
    Ok(state_json(app))
}

/// 重新打开最近关闭的标签（落回它原来的身份容器）。
pub fn reopen_closed_tab(app: &AppHandle) -> Result<Value, String> {
    // 跳过已随身份容器删除而失效的历史条目，避免重开时返回“容器不存在”。
    let closed = loop {
        let next = {
            let m = CLOSED_TABS.get_or_init(|| Mutex::new(Vec::new()));
            let mut guard = m.lock().unwrap_or_else(|e| e.into_inner());
            guard.pop()
        };
        match next {
            Some(entry) if container_exists(app, &entry.container) => break Some(entry),
            Some(entry) => {
                log::info!(
                    "[embedded-browser-dock] 跳过已失效容器的关闭标签 container={} url={}",
                    entry.container,
                    entry.url
                );
            }
            None => break None,
        }
    }
    .ok_or_else(|| "没有可重新打开的已关闭标签".to_string())?;
    let (value, id) = new_tab_with_id_container(
        app,
        Some(closed.url.clone()),
        Some(closed.container.clone()),
    )?;
    let title = closed.title;
    if !title.is_empty() {
        let mut s = state(app);
        if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
            t.title = title;
        }
    }
    Ok(value)
}

/// 复制标签（新标签沿用原 URL 与身份容器）。
pub fn duplicate_tab(app: &AppHandle, tab_id: Option<u64>) -> Result<Value, String> {
    let id = tab_id.or_else(|| state(app).active).ok_or_else(|| "没有可复制的标签".to_string())?;
    let (url, container) = {
        let s = state(app);
        let t = s.tabs.iter().find(|t| t.id == id).ok_or_else(|| format!("标签 {id} 不存在"))?;
        (t.url.clone(), t.container.clone())
    };
    new_tab_in_container(app, Some(url), Some(container))
}

/// 按标题/URL/身份容器名搜索标签。
pub fn search_tabs(app: &AppHandle, query: &str) -> Value {
    let needle = query.trim().to_lowercase();
    let s = state(app);
    let matches = s
        .tabs
        .iter()
        .filter(|t| {
            needle.is_empty()
                || t.title.to_lowercase().contains(&needle)
                || t.url.to_lowercase().contains(&needle)
                || t.container.to_lowercase().contains(&needle)
        })
        .map(|t| {
            json!({
                "id": t.id,
                "title": t.title,
                "url": t.url,
                "container": t.container,
                "active": s.active == Some(t.id),
                "muted": t.muted,
                "pinned": t.pinned,
                "discarded": t.discarded,
            })
        })
        .collect::<Vec<_>>();
    json!(matches)
}

/// 停靠浏览器写资料库（逐条删除已保存密码/自动填充）前的临时挂起凭据。
/// WebView2 运行时会对 `Login Data` / `Web Data` 持有独占锁，直接写入会报
/// `database is locked`；先关闭全部标签 webview 但保留标签元数据，写完再按原
/// 地址把当前活动标签重建回来，其余标签保持休眠，用户点击时再按需恢复。
pub struct DockProfileWriteResume {
    active: Option<u64>,
    keeper: bool,
    suspended: bool,
}

pub(crate) fn suspend_dock_for_profile_write(app: &AppHandle) -> DockProfileWriteResume {
    let keeper = crate::tax_session_keepalive::suspend_keeper_for_profile_write(app);
    let (ids, active) = {
        let s = state(app);
        let ids = s
            .tabs
            .iter()
            .filter(|t| !t.discarded)
            .map(|t| t.id)
            .collect::<Vec<_>>();
        let active = if s.open {
            s.active
                .filter(|id| s.tabs.iter().any(|t| t.id == *id && !t.discarded))
        } else {
            None
        };
        (ids, active)
    };
    if ids.is_empty() {
        return DockProfileWriteResume {
            active: None,
            keeper,
            suspended: keeper,
        };
    }
    for id in &ids {
        close_host(app, *id);
    }
    {
        let mut s = state(app);
        for id in &ids {
            if let Some(tab) = s.tabs.iter_mut().find(|t| t.id == *id) {
                tab.discarded = true;
            }
            s.last_used_ms.remove(id);
        }
    }
    log::info!(
        "[embedded-browser-dock] 为写入已保存数据临时挂起 {} 个标签, active={:?}",
        ids.len(),
        active
    );
    DockProfileWriteResume {
        active,
        keeper,
        suspended: true,
    }
}

pub(crate) fn resume_dock_after_profile_write(app: &AppHandle, resume: DockProfileWriteResume) {
    if !resume.suspended {
        return;
    }
    let mut resumed_active = false;
    if let Some(id) = resume.active {
        match switch_tab(app, id) {
            Ok(()) => resumed_active = true,
            Err(e) => log::warn!("[embedded-browser-dock] 写资料库后恢复活动标签失败: {e}"),
        }
    }
    if !resumed_active {
        emit_tabs(app);
    }
    if resume.keeper {
        crate::tax_session_keepalive::resume_keeper_after_profile_write(app);
    }
}

pub fn destroy(app: &AppHandle) {
    let hosts = {
        let s = state(app);
        s.hosts.clone()
    };
    // 总账里既有成功标签，也有 add_child 失败的空壳；全部先隐藏再关闭。
    for id in hosts {
        close_host(app, id);
    }
    {
        let mut s = state(app);
        s.tabs.clear();
        s.active = None;
        s.open = false;
    }
    // 关窗是异步的，500ms 后再补一次 sweep，收掉 close 尚未落地的残留。
    let app_late = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(500));
        sweep_orphan_hosts(&app_late, None);
    });
    // 条子跟着停靠栏一起没了:让等着的确认立刻作废,别让模型白等到超时。
    crate::embedded_browser_agent::expire_pending_confirm();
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

/// 在右侧工作区打开浏览器停靠视图。
#[tauri::command]
pub async fn embedded_browser_dock_open(
    app: AppHandle,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    radius: Option<f64>,
    navigate: Option<bool>,
) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed != "about:blank" && !crate::embedded_browser::is_browsable_url(trimmed) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    if let Some(r) = radius.filter(|r| r.is_finite() && *r >= 0.0 && *r <= 40.0) {
        if let Ok(mut rr) = DOCK_CORNER_RADIUS.lock() {
            *rr = r;
        }
    }
    let parsed: Url = trimmed
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let rect = clamp_rect(dock_rect_from_frontend(x, y, width, height, radius.is_some()), &app);
    let should_navigate = navigate.unwrap_or(true);
    {
        let mut s = state(&app);
        s.rect = Some(rect);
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

/// 文档就绪后从主 WebView2 DOM 量一次工作区内容区真实矩形并回传校准。
/// eval 只有主线程能做，这里统一投递；任何一步失败都静默，页面就按前端上报原值落位。
fn schedule_dock_calibration(app: &AppHandle) {
    // 只有一套测量口径：页内 400ms 实测环 + 这里/看门狗补拍，全部走
    // `measure_dock_from_frontend`。旧 `DOCK_CALIB_SCRIPT` 量的是另一个 DOM
    // 节点，两套路径天然差 3~5px，谁后到谁落位，页面就会在两个矩形之间漂。
    measure_dock_from_frontend(app);
    // 前端首帧布局可能比文档就绪晚一拍，再补一次覆盖慢加载。
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1200));
        measure_dock_from_frontend(&handle);
    });
}

/// 把前端回传的矩形还原成「工作区内容区边框盒」。
/// 新前端（2026-12-10 起）自己量内容区并连同底部圆角一起回传；旧前端只量宿位
/// （宿位被容器 `p-2` 四边各内缩 8px）且不传 radius。旧契约按旧契约还原，
/// 新前端上线后自动走精确值 —— 这不是无条件的固定补偿，只在旧契约下生效。
fn dock_rect_from_frontend(x: f64, y: f64, width: f64, height: f64, has_radius: bool) -> DockRect {
    // 新前端自己量内容区并带 radius 回传，已经是最终边界。
    if has_radius {
        return DockRect { x, y, width, height };
    }
    // 旧前端上报的是被容器内边距缩过一圈的宿位，偏差由 DOM 校准脚本实测；
    // 校准前按原值落位 —— 不套固定常量，避免「猜出来的补偿」再次错位。
    match DOCK_CALIB.lock().ok().and_then(|c| *c) {
        Some((dx, dy, dw, dh)) => DockRect {
            x: x + dx,
            y: y + dy,
            width: width + dw,
            height: height + dh,
        },
        None => DockRect { x, y, width, height },
    }
}

/// 应用停靠视图的布局边界（位置与大小）。
#[tauri::command]
pub fn embedded_browser_dock_bounds(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    radius: Option<f64>,
) -> Result<(), String> {
    // 前端量到的内容区不可见（工作区折叠/整个面板收起）：把原生页收起来，
    // 别让它停在旧位置盖住已经变大的 AI 面板。
    if width < 80.0 || height < 80.0 {
        DOCK_HIDDEN.store(true, Ordering::SeqCst);
        DOCK_GEOMETRY_TRUSTED.store(false, Ordering::SeqCst);
        if let Ok(mut m) = MEASURED_DOCK_RECT.lock() {
            *m = None;
        }
        hide_all_hosts(&app);
        return Ok(());
    }
    DOCK_HIDDEN.store(false, Ordering::SeqCst);
    DOCK_GEOMETRY_TRUSTED.store(true, Ordering::SeqCst);
    if let Some(r) = radius.filter(|r| r.is_finite() && *r >= 0.0 && *r <= 40.0) {
        if let Ok(mut rr) = DOCK_CORNER_RADIUS.lock() {
            *rr = r;
        }
    }
    if let Ok(mut rep) = LAST_REPORTED.lock() {
        *rep = Some(DockRect { x, y, width, height });
    }
    // 单一权威源：页内实测环 2.5s 内有有效回传时，这份上报只用于校准，不参与落位。
    if let Ok(g) = LAST_MEASURED_AT.lock() {
        if let Some(t) = *g {
            if t.elapsed() < MEASURED_FRESH {
                return Ok(());
            }
        }
    }
    let rect = clamp_rect(dock_rect_from_frontend(x, y, width, height, radius.is_some()), &app);
    // 记下内容区到主窗客户区右/下缘的间距（窗口尺寸变化时 reflow 沿用），
    // 页面右/下边才不会贴到窗口边框上。
    #[cfg(target_os = "windows")]
    if let (Some(main), Some(scale)) = (
        app.get_webview_window("main"),
        in_window(&app).ok().and_then(|w| w.scale_factor().ok()),
    ) {
        let mut client = Default::default();
        if scale > 0.0
            && main.hwnd().is_ok()
            && unsafe { GetClientRect(main.hwnd().unwrap_or_default(), &mut client) }.is_ok()
        {
            if let Ok(mut gap) = DOCK_EDGE_GAP.lock() {
                *gap = (
                    (client.right as f64 / scale - rect.x - rect.width).clamp(0.0, 24.0),
                    (client.bottom as f64 / scale - rect.y - rect.height).clamp(0.0, 24.0),
                );
            }
        }
    }
    {
        let mut m = MEASURED_DOCK_RECT.lock().map_err(|e| e.to_string())?;
        if let Some(prev) = *m {
            // 拖分隔条时 ResizeObserver 每帧都会打进来；没有真实位移就不必再
            // SetWindowPos + 重设 webview 尺寸 + 重刷页面脚本（那是每帧几十次白工）。
            if (prev.x - rect.x).abs() <= 1.0
                && (prev.y - rect.y).abs() <= 1.0
                && (prev.width - rect.width).abs() <= 1.0
                && (prev.height - rect.height).abs() <= 1.0
            {
                return Ok(());
            }
        }
        log::info!(
            "[embedded-browser-dock] 落位 x={} y={} w={} h={} r={}",
            rect.x,
            rect.y,
            rect.width,
            rect.height,
            radius.unwrap_or(-1.0)
        );
        *m = Some(rect);
    }
    {
        let mut s = state(&app);
        s.rect = Some(rect);
    }
    #[cfg(target_os = "windows")]
    if let Ok(mut last) = LAST_DOCK_RECT.lock() {
        *last = Some(rect);
    }
    apply_rect_to_all(&app, rect);
    Ok(())
}

/// 桌面端自己从主 WebView2 DOM 量出的权威宿位。只由 `measure_dock_from_frontend`
/// 调用，不经过线上旧前端 chunk，避免错误 x 把页面拉到工作区外。
#[tauri::command]
#[allow(unreachable_code)]
pub fn embedded_browser_dock_measured(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    radius: Option<f64>,
    dock: Option<bool>,
) -> Result<(), String> {
    // 宿位不可见（工作区折叠/收起）：把原生页全部隐藏，并清掉记忆的矩形，
    // 这样工作区重新展开后第一份有效测量一定会重新落位并显示。
    if width < 80.0 || height < 80.0 {
        DOCK_HIDDEN.store(true, Ordering::SeqCst);
        DOCK_GEOMETRY_TRUSTED.store(false, Ordering::SeqCst);
        if let Ok(mut m) = MEASURED_DOCK_RECT.lock() {
            *m = None;
        }
        hide_all_hosts(&app);
        return Ok(());
    }
    if let Ok(mut t) = LAST_MEASURED_AT.lock() {
        *t = Some(std::time::Instant::now());
    }
    DOCK_GEOMETRY_TRUSTED.store(true, Ordering::SeqCst);
    let was_hidden = DOCK_HIDDEN.swap(false, Ordering::SeqCst);
    if let Some(r) = radius.filter(|r| r.is_finite() && *r >= 0.0 && *r <= 40.0) {
        if let Ok(mut rr) = DOCK_CORNER_RADIUS.lock() {
            *rr = r;
        }
    }
    // 校准：这次实测的是真实内容区，和最近一次前端上报一比，就得到
    // 「上报 → 真实边界」的四边偏差；之后 bounds 的每份上报都按它换算，
    // 拖动、折叠、窗口缩放都落到同一套真值上。
    if let Some(rep) = LAST_REPORTED.lock().ok().and_then(|r| *r) {
        let (dx, dy, dw, dh) = (x - rep.x, y - rep.y, width - rep.width, height - rep.height);
        if dx.abs() <= 200.0 && dy.abs() <= 200.0 && dw.abs() <= 400.0 && dh.abs() <= 400.0 {
            if let Ok(mut c) = DOCK_CALIB.lock() {
                *c = Some((dx, dy, dw, dh));
            }
            // 偏差恒为 0（或只有 1px 内的取整抖动）属正常态（每秒都在校准），走 debug 丢弃；
            // 2026-12-17 对标 Chrome：拖分隔条时实测按帧到，1px 级取整差若也记 info，
            // 日志插件会把每行同时写盘并转发到主 WebView 控制台。只有真偏差（>2px）才记 info。
            let aligned = dx.abs() <= 2.0 && dy.abs() <= 2.0 && dw.abs() <= 2.0 && dh.abs() <= 2.0;
            log::log!(
                if aligned {
                    log::Level::Debug
                } else {
                    log::Level::Info
                },
                "[embedded-browser-dock] 边界校准 上报={}x{}@{},{} 真值={}x{}@{},{} 偏差={},{},{},{}",
                rep.width,
                rep.height,
                rep.x,
                rep.y,
                width,
                height,
                x,
                y,
                dx,
                dy,
                dw,
                dh
            );
        }
    }
    // 折叠刚恢复：折叠期间 bounds 的上报只落位不显示，这里用最近一次上报
    // 补一次落位并把页面重新显示出来。
    if was_hidden {
        if let Some(rep) = LAST_REPORTED.lock().ok().and_then(|r| *r) {
            apply_rect_exact_to_all(&app, rep, false);
        }
    }
    // 实测值就是权威宿位，直接落位（以前这里 return，只拿它做校准，真正落位全靠
    // 前端上报；前端一旦没跟上窗口缩放，页面就停在旧尺寸——用户看到的"网页不跟着变"）。
    let anchor = DockRect { x, y, width, height };
    let rect = clamp_rect(anchor, &app);
    // 记下实测间距，窗口尺寸变化时沿用（reflow_for_main_resize）。
    #[cfg(target_os = "windows")]
    if let (Some(main), Some(scale)) = (
        app.get_webview_window("main"),
        in_window(&app).ok().and_then(|w| w.scale_factor().ok()),
    ) {
        let mut client = Default::default();
        if scale > 0.0
            && main.hwnd().is_ok()
            && unsafe { GetClientRect(main.hwnd().unwrap_or_default(), &mut client) }.is_ok()
        {
            if let Ok(mut gap) = DOCK_EDGE_GAP.lock() {
                *gap = (
                    (client.right as f64 / scale - anchor.x - anchor.width).clamp(0.0, 24.0),
                    (client.bottom as f64 / scale - anchor.y - anchor.height).clamp(0.0, 24.0),
                );
            }
        }
    }
    {
        let mut measured = MEASURED_DOCK_RECT.lock().map_err(|e| e.to_string())?;
        if let Some(m) = *measured {
            // 1.5s 探针会因前端像素取整轻微抖动 3~4px，没必要跟着挪宿主；
            // 只有真实改变窗口/拖分隔条（>3px）才重新落位。
            if (m.x - anchor.x).abs() <= 3.0
                && (m.y - anchor.y).abs() <= 3.0
                && (m.width - anchor.width).abs() <= 3.0
                && (m.height - anchor.height).abs() <= 3.0
            {
                return Ok(());
            }
        }
        if measured.map_or(true, |m| {
            (m.x - anchor.x).abs() > 2.0
                || (m.y - anchor.y).abs() > 2.0
                || (m.width - anchor.width).abs() > 2.0
                || (m.height - anchor.height).abs() > 2.0
        }) {
            // 2026-12-17 对标 Chrome：拖分隔条时这条按帧命中，info 会同时写盘并转发进
            // 主 WebView 控制台（日志插件双 target），把拖拽拖慢 —— 限速 1 条/秒。
            let now = std::time::Instant::now();
            let allow = match LAST_AUTHORITY_LOG_AT.lock() {
                Ok(mut g) => {
                    let due = g
                        .as_ref()
                        .map_or(true, |t| now.duration_since(*t) >= Duration::from_millis(1000));
                    if due {
                        *g = Some(now);
                    }
                    due
                }
                Err(_) => true,
            };
            if allow {
                log::info!(
                    "[embedded-browser-dock] 权威宿位 x={} y={} w={} h={}",
                    anchor.x,
                    anchor.y,
                    anchor.width,
                    anchor.height
                );
            }
        }
        *measured = Some(anchor);
    }
    {
        let mut s = state(&app);
        s.rect = Some(rect);
    }
    {
        let mut last = LAST_DOCK_RECT.lock().map_err(|e| e.to_string())?;
        *last = Some(rect);
    }
    apply_rect_exact_to_all(&app, rect, dock.unwrap_or(true));
    Ok(())
}

/// 关闭当前活动的浏览器标签页。
#[tauri::command]
pub fn embedded_browser_dock_close(app: AppHandle) -> Result<(), String> {
    {
        let mut s = state(&app);
        s.open = false;
    }
    // 隐藏总账里的全部宿主（含失败建窗留下的空壳），不能只遍历 tabs。
    hide_all_hosts(&app);
    emit_tabs(&app);
    Ok(())
}

/// 销毁右侧浏览器实例并清理其资源。
#[tauri::command]
pub fn embedded_browser_dock_destroy(app: AppHandle) -> Result<(), String> {
    destroy(&app);
    Ok(())
}

/// 把当前标签页导航到指定地址。
#[tauri::command]
pub async fn embedded_browser_dock_navigate(app: AppHandle, url: String) -> Result<(), String> {
    navigate_active(&app, &url)
}

/// 当前标签页后退一页。
#[tauri::command]
pub fn embedded_browser_dock_back(app: AppHandle) -> Result<(), String> {
    back_active(&app)
}

/// 当前标签页前进一页。
#[tauri::command]
pub fn embedded_browser_dock_forward(app: AppHandle) -> Result<(), String> {
    forward_active(&app)
}

/// 刷新当前标签页。
#[tauri::command]
pub fn embedded_browser_dock_reload(app: AppHandle) -> Result<(), String> {
    reload_active(&app)
}

/// 强制刷新当前标签页（忽略 HTTP 缓存，不删除磁盘缓存）。
#[tauri::command]
pub async fn embedded_browser_dock_hard_reload(app: AppHandle) -> Result<(), String> {
    hard_reload_active(&app).await
}

/// 修复页面：清磁盘缓存(不动 Cookie)后重载活动标签 —— 白屏/卡加载的确定出口。
#[tauri::command]
pub fn embedded_browser_dock_repair(app: AppHandle) -> Result<(), String> {
    repair_active(&app)
}

/// 停止加载当前标签页。
#[tauri::command]
pub fn embedded_browser_dock_stop(app: AppHandle) -> Result<(), String> {
    eval_active_stop(&app)
}

/// 回到首页（工作台地址）。
#[tauri::command]
pub fn embedded_browser_dock_home(app: AppHandle) -> Result<(), String> {
    home_active(&app)
}

/// 进入元素抓取模式，把页面元素信息带回工作台。
#[tauri::command]
pub fn embedded_browser_dock_pick(app: AppHandle, enabled: bool) -> Result<(), String> {
    let script = if enabled {
        "__ihuiDockPickStart && __ihuiDockPickStart();"
    } else {
        "__ihuiDockPickStop && __ihuiDockPickStop();"
    };
    eval_active(&app, script)?;
    let mut s = state(&app);
    s.picked = enabled;
    Ok(())
}

/// 读取当前标签页的地址与标题。
#[tauri::command]
pub fn embedded_browser_dock_url(app: AppHandle) -> Result<String, String> {
    current_url(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())
}

/// 列出身份容器与当前激活容器。
#[tauri::command]
pub fn embedded_browser_dock_containers(app: AppHandle) -> Value {
    containers_json(&app)
}

/// 新建身份容器（独立 WebView2 数据目录）。
#[tauri::command]
pub fn embedded_browser_dock_container_create(app: AppHandle, name: String) -> Result<Value, String> {
    let name = validate_container_name(&name)?;
    let mut guard = container_lock(&app);
    let Some(store) = guard.as_mut() else {
        return Err("容器存储未初始化".to_string());
    };
    *guard = Some(normalize_container_store(store.clone()));
    let store = guard.as_mut().unwrap();
    if store.containers.iter().any(|c| c.name == name) {
        return Err(format!("已存在同名身份容器: {name}"));
    }
    let max_no = store
        .containers
        .iter()
        .filter_map(|c| c.id.strip_prefix('c').and_then(|n| n.parse::<u32>().ok()))
        .max()
        .unwrap_or(0);
    let id = format!("c{}", max_no + 1);
    let created = DockContainer {
        id: id.clone(),
        name,
        created_at: now_unix_ms(),
        user_agent: None,
        timezone: None,
        locale: None,
        cpu_cores: None,
        device_memory: None,
        storage_quota_mb: None,
        webgl_vendor: None,
        webgl_renderer: None,
        screen_width: None,
        screen_height: None,
        device_pixel_ratio: None,
        screen_color_depth: None,
        canvas_noise: None,
        text_metrics_noise: None,
        audio_noise: None,
        audio_sample_rate: None,
        media_codec_profile: None,
        webgl_noise: None,
        client_rects_noise: None,
        platform: None,
        disable_web_rtc: None,
        max_touch_points: None,
        do_not_track: None,
        plugins_mode: None,
        camera_count: None,
        microphone_count: None,
        speaker_count: None,
        geo_latitude: None,
        geo_longitude: None,
        geo_accuracy: None,
        battery_level: None,
        battery_charging: None,
        disable_sensors: None,
        connection_type: None,
        disable_gpu: None,
        lan_ip: None,
        webrtc_public_ip: None,
        font_profile: None,
        speech_voices: None,
        webgpu_profile: None,
        keyboard_layout: None,
        color_scheme: None,
        reduced_motion: None,
        contrast: None,
        reduced_transparency: None,
        forced_colors: None,
        inverted_colors: None,
        color_gamut: None,
        dynamic_range: None,
        prefers_reduced_data: None,
        notification_permission: None,
        camera_permission: None,
        microphone_permission: None,
        clipboard_permission: None,
        proxy: None,
    };
    store.containers.push(created);
    let snapshot = store.clone();
    drop(guard);
    save_container_store(&app, &snapshot);
    let result = containers_json(&app);
    log::info!("[embedded-browser-dock] 新建身份容器 id={id}");
    emit_tabs(&app);
    Ok(result)
}

/// 重命名身份容器（默认容器也可改名）。
#[tauri::command]
pub fn embedded_browser_dock_container_rename(
    app: AppHandle,
    id: String,
    name: String,
) -> Result<Value, String> {
    let name = validate_container_name(&name)?;
    let mut guard = container_lock(&app);
    let Some(store) = guard.as_mut() else {
        return Err("容器存储未初始化".to_string());
    };
    *guard = Some(normalize_container_store(store.clone()));
    let store = guard.as_mut().unwrap();
    if store.containers.iter().any(|c| c.id != id && c.name == name) {
        return Err(format!("已存在同名身份容器: {name}"));
    }
    let target = store
        .containers
        .iter_mut()
        .find(|c| c.id == id)
        .ok_or_else(|| format!("身份容器不存在: {id}"))?;
    target.name = name;
    let snapshot = store.clone();
    drop(guard);
    save_container_store(&app, &snapshot);
    emit_tabs(&app);
    Ok(containers_json(&app))
}

/// 检测身份容器的代理节点连通性并查询出口 IP / 归属地 / 延迟。
///
/// 优先检测表单当前提交的协议/主机/端口/账号；未传密码时，仅在主机/端口/账号与已保存
/// 配置一致时复用已存密码。省略 `proxyHost` 时直接检测该容器已保存的代理节点。
/// 检测请求本身强制走该代理，不读取系统代理，也不会修改容器里已保存的配置。
#[tauri::command]
pub async fn embedded_browser_dock_proxy_check(
    app: AppHandle,
    id: Option<String>,
    proxy_protocol: Option<String>,
    proxy_host: Option<String>,
    proxy_port: Option<u16>,
    proxy_username: Option<String>,
    proxy_password: Option<String>,
    lang: Option<String>,
) -> Result<Value, String> {
    let stored = id.as_deref().and_then(|cid| container_spec_by_id(&app, cid));
    let proxy = resolve_proxy_check_config(
        stored.as_ref(),
        proxy_protocol.as_deref(),
        proxy_host.as_deref(),
        proxy_port,
        proxy_username.as_deref(),
        proxy_password.as_deref(),
    )?;
    let client = build_container_proxy_client(&proxy)?;
    let started = Instant::now();
    let info = probe_proxy_exit(&client, normalize_proxy_check_lang(lang.as_deref())).await?;
    let latency_ms = started.elapsed().as_millis().min(u64::MAX as u128) as u64;
    Ok(json!({
        "ok": true,
        "ip": info.ip,
        "location": info.location,
        "latencyMs": latency_ms,
        "protocol": proxy.protocol,
        "host": proxy.host,
        "port": proxy.port,
    }))
}

/// 更新身份容器的环境指纹（自定义 UA / 时区 / 语言 / 硬件指纹 / 上游代理节点）。
///
/// 传 `clear=true` 会清空 UA/时区/语言/硬件指纹；否则只更新本次传入的字段（空串表示清除该项）。
/// 代理字段通过 `proxyProtocol/proxyHost/proxyPort/proxyUsername/proxyPassword` 更新，
/// `clearProxy=true` 或 `proxyHost` 传空串表示清除代理。修改代理要求该容器当前没有
/// 打开中的标签（WebView2 同一数据目录的参数必须保持一致，否则会拒建 0x8007139F）。
/// 环境指纹更新后，该容器内已打开的标签会被异步套用新指纹并刷新一次。
#[tauri::command]
pub fn embedded_browser_dock_container_update(
    app: AppHandle,
    id: String,
    user_agent: Option<String>,
    timezone: Option<String>,
    locale: Option<String>,
    cpu_cores: Option<String>,
    device_memory: Option<String>,
    storage_quota_mb: Option<String>,
    webgl_vendor: Option<String>,
    webgl_renderer: Option<String>,
    screen_width: Option<String>,
    screen_height: Option<String>,
    device_pixel_ratio: Option<String>,
    screen_color_depth: Option<String>,
    canvas_noise: Option<bool>,
    text_metrics_noise: Option<bool>,
    audio_noise: Option<bool>,
    audio_sample_rate: Option<String>,
    media_codec_profile: Option<String>,
    webgl_noise: Option<bool>,
    client_rects_noise: Option<bool>,
    platform: Option<String>,
    disable_web_rtc: Option<bool>,
    max_touch_points: Option<String>,
    do_not_track: Option<String>,
    plugins_mode: Option<String>,
    camera_count: Option<String>,
    microphone_count: Option<String>,
    speaker_count: Option<String>,
    geo_latitude: Option<String>,
    geo_longitude: Option<String>,
    geo_accuracy: Option<String>,
    battery_level: Option<String>,
    battery_charging: Option<bool>,
    disable_sensors: Option<bool>,
    connection_type: Option<String>,
    disable_gpu: Option<bool>,
    lan_ip: Option<String>,
    webrtc_public_ip: Option<String>,
    font_profile: Option<String>,
    speech_voices: Option<String>,
    webgpu_profile: Option<String>,
    keyboard_layout: Option<String>,
    color_scheme: Option<String>,
    reduced_motion: Option<String>,
    contrast: Option<String>,
    reduced_transparency: Option<String>,
    forced_colors: Option<String>,
    inverted_colors: Option<String>,
    color_gamut: Option<String>,
    dynamic_range: Option<String>,
    prefers_reduced_data: Option<String>,
    notification_permission: Option<String>,
    camera_permission: Option<String>,
    microphone_permission: Option<String>,
    clipboard_permission: Option<String>,
    clear: Option<bool>,
    proxy_protocol: Option<String>,
    proxy_host: Option<String>,
    proxy_port: Option<u16>,
    proxy_username: Option<String>,
    proxy_password: Option<String>,
    clear_proxy: Option<bool>,
) -> Result<Value, String> {
    let clear_all = clear.unwrap_or(false);
    let ua_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        user_agent
            .map(|raw| clean_container_user_agent(&raw))
            .transpose()?
    };
    let tz_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        timezone
            .map(|raw| clean_container_timezone(&raw))
            .transpose()?
    };
    let locale_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        locale
            .map(|raw| clean_container_locale(&raw))
            .transpose()?
    };
    let cpu_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        cpu_cores
            .map(|raw| clean_container_cpu_cores(&raw))
            .transpose()?
    };
    let memory_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        device_memory
            .map(|raw| clean_container_device_memory(&raw))
            .transpose()?
    };
    let storage_quota_mb_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        storage_quota_mb
            .map(|raw| clean_container_storage_quota_mb(&raw))
            .transpose()?
    };
    let webgl_vendor_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        webgl_vendor
            .map(|raw| clean_container_webgl_string(&raw, "WebGL 厂商"))
            .transpose()?
    };
    let webgl_renderer_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        webgl_renderer
            .map(|raw| clean_container_webgl_string(&raw, "WebGL 渲染器"))
            .transpose()?
    };
    let screen_width_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        screen_width
            .map(|raw| clean_container_screen_dimension(&raw, "屏幕宽度", 800, 7680))
            .transpose()?
    };
    let screen_height_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        screen_height
            .map(|raw| clean_container_screen_dimension(&raw, "屏幕高度", 600, 4320))
            .transpose()?
    };
    let dpr_patch: Option<Option<f64>> = if clear_all {
        Some(None)
    } else {
        device_pixel_ratio
            .map(|raw| clean_container_device_pixel_ratio(&raw))
            .transpose()?
    };
    let color_depth_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        screen_color_depth
            .map(|raw| clean_container_screen_color_depth(&raw))
            .transpose()?
    };
    let canvas_noise_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        canvas_noise.map(Some)
    };
    let text_metrics_noise_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        text_metrics_noise.map(Some)
    };
    let audio_noise_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        audio_noise.map(Some)
    };
    let audio_sample_rate_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        audio_sample_rate
            .map(|raw| clean_container_audio_sample_rate(&raw))
            .transpose()?
    };
    let media_codec_profile_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        media_codec_profile
            .map(|raw| clean_container_media_codec_profile(&raw))
            .transpose()?
    };
    let webgl_noise_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        webgl_noise.map(Some)
    };
    let client_rects_noise_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        client_rects_noise.map(Some)
    };
    let platform_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        platform.map(|raw| clean_container_platform(&raw)).transpose()?
    };
    let disable_web_rtc_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        disable_web_rtc.map(Some)
    };
    let touch_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        max_touch_points
            .map(|raw| clean_container_touch_points(&raw))
            .transpose()?
    };
    let dnt_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        do_not_track
            .map(|raw| clean_container_do_not_track(&raw))
            .transpose()?
    };
    let plugins_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        plugins_mode
            .map(|raw| clean_container_plugins_mode(&raw))
            .transpose()?
    };
    let camera_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        camera_count
            .map(|raw| clean_container_media_count(&raw, "摄像头数量"))
            .transpose()?
    };
    let microphone_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        microphone_count
            .map(|raw| clean_container_media_count(&raw, "麦克风数量"))
            .transpose()?
    };
    let speaker_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        speaker_count
            .map(|raw| clean_container_media_count(&raw, "扬声器数量"))
            .transpose()?
    };
    let geo_lat_patch: Option<Option<f64>> = if clear_all {
        Some(None)
    } else {
        geo_latitude
            .map(|raw| clean_container_geo_latitude(&raw))
            .transpose()?
    };
    let geo_lon_patch: Option<Option<f64>> = if clear_all {
        Some(None)
    } else {
        geo_longitude
            .map(|raw| clean_container_geo_longitude(&raw))
            .transpose()?
    };
    let geo_acc_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        geo_accuracy
            .map(|raw| clean_container_geo_accuracy(&raw))
            .transpose()?
    };
    let battery_level_patch: Option<Option<u32>> = if clear_all {
        Some(None)
    } else {
        battery_level
            .map(|raw| clean_container_battery_level(&raw))
            .transpose()?
    };
    let battery_charging_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        battery_charging.map(Some)
    };
    let disable_sensors_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        disable_sensors.map(Some)
    };
    let connection_type_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        connection_type
            .map(|raw| clean_container_connection_type(&raw))
            .transpose()?
    };
    let disable_gpu_patch: Option<Option<bool>> = if clear_all {
        Some(None)
    } else {
        disable_gpu.map(Some)
    };
    let lan_ip_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        lan_ip
            .map(|raw| clean_container_lan_ip(&raw))
            .transpose()?
    };
    let webrtc_public_ip_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        webrtc_public_ip
            .map(|raw| clean_container_webrtc_public_ip(&raw))
            .transpose()?
    };
    let font_profile_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        font_profile
            .map(|raw| clean_container_font_profile(&raw))
            .transpose()?
    };
    let speech_voices_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        speech_voices
            .map(|raw| clean_container_speech_voices(&raw))
            .transpose()?
    };
    let webgpu_profile_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        webgpu_profile
            .map(|raw| clean_container_webgpu_profile(&raw))
            .transpose()?
    };
    let keyboard_layout_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        keyboard_layout
            .map(|raw| clean_container_keyboard_layout(&raw))
            .transpose()?
    };
    let color_scheme_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        color_scheme
            .map(|raw| clean_container_color_scheme(&raw))
            .transpose()?
    };
    let reduced_motion_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        reduced_motion
            .map(|raw| clean_container_reduced_motion(&raw))
            .transpose()?
    };
    let contrast_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        contrast
            .map(|raw| clean_container_contrast(&raw))
            .transpose()?
    };
    let reduced_transparency_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        reduced_transparency
            .map(|raw| clean_container_reduced_transparency(&raw))
            .transpose()?
    };
    let forced_colors_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        forced_colors
            .map(|raw| clean_container_forced_colors(&raw))
            .transpose()?
    };
    let inverted_colors_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        inverted_colors
            .map(|raw| clean_container_inverted_colors(&raw))
            .transpose()?
    };
    let color_gamut_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        color_gamut
            .map(|raw| clean_container_color_gamut(&raw))
            .transpose()?
    };
    let dynamic_range_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        dynamic_range
            .map(|raw| clean_container_dynamic_range(&raw))
            .transpose()?
    };
    let prefers_reduced_data_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        prefers_reduced_data
            .map(|raw| clean_container_prefers_reduced_data(&raw))
            .transpose()?
    };
    let notification_permission_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        notification_permission
            .map(|raw| clean_container_notification_permission(&raw))
            .transpose()?
    };
    let camera_permission_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        camera_permission
            .map(|raw| clean_container_permission_state(&raw, "摄像头权限"))
            .transpose()?
    };
    let microphone_permission_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        microphone_permission
            .map(|raw| clean_container_permission_state(&raw, "麦克风权限"))
            .transpose()?
    };
    let clipboard_permission_patch: Option<Option<String>> = if clear_all {
        Some(None)
    } else {
        clipboard_permission
            .map(|raw| clean_container_permission_state(&raw, "剪贴板权限"))
            .transpose()?
    };
    let tab_ids: Vec<u64> = {
        let s = state(&app);
        s.tabs
            .iter()
            .filter(|t| t.container == id)
            .map(|t| t.id)
            .collect()
    };
    let old_spec = container_spec_by_id(&app, &id)
        .ok_or_else(|| format!("身份容器不存在: {id}"))?;
    let old_touch_blink = container_touch_media_blink_settings(&old_spec);
    let old_overlay_scrollbar = container_prefers_overlay_scrollbar(&old_spec);
    let old_color_profile = container_force_color_profile(&old_spec);
    let old_startup_ua = container_startup_user_agent(&old_spec).map(str::to_string);
    let merged_geo_lat = match &geo_lat_patch {
        Some(v) => *v,
        None => old_spec.geo_latitude,
    };
    let merged_geo_lon = match &geo_lon_patch {
        Some(v) => *v,
        None => old_spec.geo_longitude,
    };
    if merged_geo_lat.is_some() != merged_geo_lon.is_some() {
        return Err("纬度与经度需同时填写或同时清空".to_string());
    }
    let geo_coords_cleared =
        (geo_lat_patch.is_some() || geo_lon_patch.is_some()) && merged_geo_lat.is_none();
    if !geo_coords_cleared
        && merged_geo_lat.is_none()
        && geo_acc_patch.is_some_and(|v| v.is_some())
    {
        return Err("设置定位精度前需先填写纬度和经度".to_string());
    }
    let merged_battery_level = match &battery_level_patch {
        Some(v) => *v,
        None => old_spec.battery_level,
    };
    let merged_battery_charging = match &battery_charging_patch {
        Some(v) => *v,
        None => old_spec.battery_charging,
    };
    if merged_battery_level.is_none() {
        if battery_charging_patch.is_some_and(|v| v.is_some()) {
            return Err("设置电池充电状态前需先填写电池电量".to_string());
        }
    } else if merged_battery_charging.is_none() {
        return Err("设置电池电量后需选择充电状态".to_string());
    }
    let proxy_patch: Option<Option<DockProxyConfig>> = if clear_proxy.unwrap_or(false)
        || proxy_host
            .as_deref()
            .map(|h| h.trim().is_empty())
            .unwrap_or(false)
    {
        Some(None)
    } else if proxy_protocol.is_some()
        || proxy_host.is_some()
        || proxy_port.is_some()
        || proxy_username.is_some()
        || proxy_password.is_some()
    {
        let protocol = match proxy_protocol {
            Some(raw) => normalize_container_proxy_protocol(&raw)?,
            None => old_spec
                .proxy
                .as_ref()
                .map(|p| p.protocol.clone())
                .unwrap_or_else(|| "http".to_string()),
        };
        let host_raw = proxy_host
            .or_else(|| old_spec.proxy.as_ref().map(|p| p.host.clone()))
            .ok_or_else(|| "设置容器代理需要 proxyHost（主机/IP）".to_string())?;
        let host = clean_container_proxy_host(&host_raw)?;
        let port = proxy_port
            .or_else(|| old_spec.proxy.as_ref().map(|p| p.port))
            .ok_or_else(|| "设置容器代理需要 proxyPort（端口）".to_string())?;
        if port == 0 {
            return Err("代理端口需在 1-65535 之间".to_string());
        }
        let username = match proxy_username {
            Some(raw) => clean_container_proxy_username(&raw)?,
            None => old_spec.proxy.as_ref().and_then(|p| p.username.clone()),
        };
        let password = match proxy_password {
            Some(raw) => clean_container_proxy_password(&raw)?,
            None => old_spec.proxy.as_ref().and_then(|p| p.password.clone()),
        };
        Some(Some(DockProxyConfig {
            protocol,
            host,
            port,
            username,
            password,
        }))
    } else {
        None
    };
    if let Some(next) = proxy_patch.clone() {
        if old_spec.proxy != next && !tab_ids.is_empty() {
            return Err(format!(
                "该身份容器还有 {} 个标签打开，请先关闭它们再修改代理节点",
                tab_ids.len()
            ));
        }
    }
    if let Some(next) = disable_gpu_patch {
        if old_spec.disable_gpu != next && !tab_ids.is_empty() {
            return Err(format!(
                "该身份容器还有 {} 个标签打开，请先关闭它们再修改硬件加速设置",
                tab_ids.len()
            ));
        }
    }
    let spec = {
        let mut guard = container_lock(&app);
        let Some(store) = guard.as_mut() else {
            return Err("容器存储未初始化".to_string());
        };
        *guard = Some(normalize_container_store(store.clone()));
        let store = guard.as_mut().unwrap();
        let target = store
            .containers
            .iter_mut()
            .find(|c| c.id == id)
            .ok_or_else(|| format!("身份容器不存在: {id}"))?;
        if let Some(next) = ua_patch {
            target.user_agent = next;
        }
        if let Some(next) = tz_patch {
            target.timezone = next;
        }
        if let Some(next) = locale_patch {
            target.locale = next;
        }
        if let Some(next) = cpu_patch {
            target.cpu_cores = next;
        }
        if let Some(next) = memory_patch {
            target.device_memory = next;
        }
        if let Some(next) = storage_quota_mb_patch {
            target.storage_quota_mb = next;
        }
        if let Some(next) = webgl_vendor_patch {
            target.webgl_vendor = next;
        }
        if let Some(next) = webgl_renderer_patch {
            target.webgl_renderer = next;
        }
        if let Some(next) = screen_width_patch {
            target.screen_width = next;
        }
        if let Some(next) = screen_height_patch {
            target.screen_height = next;
        }
        if let Some(next) = dpr_patch {
            target.device_pixel_ratio = next;
        }
        if let Some(next) = color_depth_patch {
            target.screen_color_depth = next;
        }
        if let Some(next) = canvas_noise_patch {
            target.canvas_noise = next;
        }
        if let Some(next) = text_metrics_noise_patch {
            target.text_metrics_noise = next;
        }
        if let Some(next) = audio_noise_patch {
            target.audio_noise = next;
        }
        if let Some(next) = audio_sample_rate_patch {
            target.audio_sample_rate = next;
        }
        if let Some(next) = media_codec_profile_patch {
            target.media_codec_profile = next;
        }
        if let Some(next) = webgl_noise_patch {
            target.webgl_noise = next;
        }
        if let Some(next) = client_rects_noise_patch {
            target.client_rects_noise = next;
        }
        if let Some(next) = platform_patch {
            target.platform = next;
        }
        if let Some(next) = disable_web_rtc_patch {
            target.disable_web_rtc = next;
        }
        if let Some(next) = touch_patch {
            target.max_touch_points = next;
        }
        if let Some(next) = dnt_patch {
            target.do_not_track = next;
        }
        if let Some(next) = plugins_patch {
            target.plugins_mode = next;
        }
        if let Some(next) = camera_patch {
            target.camera_count = next;
        }
        if let Some(next) = microphone_patch {
            target.microphone_count = next;
        }
        if let Some(next) = speaker_patch {
            target.speaker_count = next;
        }
        if let Some(next) = geo_lat_patch {
            target.geo_latitude = next;
        }
        if let Some(next) = geo_lon_patch {
            target.geo_longitude = next;
        }
        if let Some(next) = geo_acc_patch {
            target.geo_accuracy = next;
        }
        if let Some(next) = battery_level_patch {
            target.battery_level = next;
        }
        if let Some(next) = battery_charging_patch {
            target.battery_charging = next;
        }
        if target.geo_latitude.is_none() || target.geo_longitude.is_none() {
            target.geo_latitude = None;
            target.geo_longitude = None;
            target.geo_accuracy = None;
        }
        if target.battery_level.is_none() {
            target.battery_charging = None;
        }
        if let Some(next) = disable_sensors_patch {
            target.disable_sensors = next;
        }
        if let Some(next) = connection_type_patch {
            target.connection_type = next;
        }
        if let Some(next) = disable_gpu_patch {
            target.disable_gpu = next;
        }
        if let Some(next) = lan_ip_patch {
            target.lan_ip = next;
        }
        if let Some(next) = webrtc_public_ip_patch {
            target.webrtc_public_ip = next;
        }
        if let Some(next) = font_profile_patch {
            target.font_profile = next;
        }
        if let Some(next) = speech_voices_patch {
            target.speech_voices = next;
        }
        if let Some(next) = webgpu_profile_patch {
            target.webgpu_profile = next;
        }
        if let Some(next) = keyboard_layout_patch {
            target.keyboard_layout = next;
        }
        if let Some(next) = color_scheme_patch {
            target.color_scheme = next;
        }
        if let Some(next) = reduced_motion_patch {
            target.reduced_motion = next;
        }
        if let Some(next) = contrast_patch {
            target.contrast = next;
        }
        if let Some(next) = reduced_transparency_patch {
            target.reduced_transparency = next;
        }
        if let Some(next) = forced_colors_patch {
            target.forced_colors = next;
        }
        if let Some(next) = inverted_colors_patch {
            target.inverted_colors = next;
        }
        if let Some(next) = color_gamut_patch {
            target.color_gamut = next;
        }
        if let Some(next) = dynamic_range_patch {
            target.dynamic_range = next;
        }
        if let Some(next) = prefers_reduced_data_patch {
            target.prefers_reduced_data = next;
        }
        if let Some(next) = notification_permission_patch {
            target.notification_permission = next;
        }
        if let Some(next) = camera_permission_patch {
            target.camera_permission = next;
        }
        if let Some(next) = microphone_permission_patch {
            target.microphone_permission = next;
        }
        if let Some(next) = clipboard_permission_patch {
            target.clipboard_permission = next;
        }
        if let Some(next) = proxy_patch {
            target.proxy = next;
        }
        let snapshot = store.clone();
        drop(guard);
        save_container_store(&app, &snapshot);
        snapshot
            .containers
            .iter()
            .find(|c| c.id == id)
            .cloned()
            .ok_or_else(|| format!("身份容器不存在: {id}"))?
    };
    let tab_count = tab_ids.len();
    let startup_args_changed =
        old_touch_blink != container_touch_media_blink_settings(&spec)
            || old_overlay_scrollbar != container_prefers_overlay_scrollbar(&spec)
            || old_color_profile != container_force_color_profile(&spec)
            || old_startup_ua.as_deref() != container_startup_user_agent(&spec);
    if startup_args_changed && !tab_ids.is_empty() {
        // 触摸/指针 CSS 媒体特征由 WebView2 启动期 --blink-settings 决定，平台滚动条
        // 叠加模式由启动参数 --enable-features=OverlayScrollbar 决定，两者都无法在活 WebView
        // 上热改；启动参数变化时按「休眠标签」既有机制释放旧 webview 并用新参数重建：当前
        // 活动标签立即恢复，其余标签保持休眠、点击时按原 URL 重建，保证新旧页面 CSS 与
        // matchMedia、滚动条几何始终同源。
        let live_ids: Vec<u64> = {
            let s = state(&app);
            s.tabs
                .iter()
                .filter(|t| t.container == id && !t.discarded)
                .map(|t| t.id)
                .collect()
        };
        if !live_ids.is_empty() {
            let active_id = {
                let s = state(&app);
                s.active.filter(|a| live_ids.contains(a))
            };
            for tab_id in &live_ids {
                close_host(&app, *tab_id);
            }
            {
                let mut s = state(&app);
                for tab_id in &live_ids {
                    if let Some(tab) = s.tabs.iter_mut().find(|t| t.id == *tab_id) {
                        tab.discarded = true;
                    }
                    s.last_used_ms.remove(tab_id);
                }
            }
            emit_tabs(&app);
            let app_bg = app.clone();
            tauri::async_runtime::spawn(async move {
                if let Some(active) = active_id {
                    let _ = tauri::async_runtime::spawn_blocking(move || {
                        // 旧宿主窗的异步关闭还没落地就立刻建新 WebView2 会撞
                        // HRESULT 0x8007139F（组或资源状态不正确），必须等旧窗与
                        // 旧子 WebView 都被 Tauri 回收后再按新启动参数重建。
                        let deadline = Instant::now() + Duration::from_secs(5);
                        loop {
                            let gone = app_bg.get_window(&host_label(active)).is_none()
                                && app_bg.get_webview(&tab_label(active)).is_none();
                            if gone || Instant::now() >= deadline {
                                break;
                            }
                            std::thread::sleep(Duration::from_millis(80));
                        }
                        std::thread::sleep(Duration::from_millis(250));
                        if let Err(e) = switch_tab(&app_bg, active) {
                            log::warn!(
                                "[embedded-browser-dock] 启动参数变更后重建活动标签失败 id={active}: {e}"
                            );
                            emit_tabs(&app_bg);
                        }
                    })
                    .await;
                } else {
                    emit_tabs(&app_bg);
                }
            });
            log::info!(
                "[embedded-browser-dock] 启动参数变更重建容器标签 id={id} tabs={tab_count} active={active_id:?}"
            );
            emit_tabs(&app);
            return Ok(containers_json(&app));
        }
    }
    if !tab_ids.is_empty() {
        let app_bg = app.clone();
        let spec_bg = spec.clone();
        tauri::async_runtime::spawn(async move {
            for tab_id in tab_ids {
                let Some(wv) = app_bg.get_webview(&tab_label(tab_id)) else {
                    continue;
                };
                let url = {
                    let s = state(&app_bg);
                    s.tabs
                        .iter()
                        .find(|t| t.id == tab_id)
                        .map(|t| t.url.clone())
                };
                let site_key = url.as_deref().and_then(site_mode_key);
                let mobile = site_key
                    .as_deref()
                    .map(|key| site_mode_is_mobile(&app_bg, key))
                    .unwrap_or(false);
                let target = desired_site_user_agent(mobile, Some(&spec_bg));
                if let Err(e) = set_webview_user_agent(&wv, tab_id, target.as_deref()) {
                    log::warn!("[embedded-browser-dock] 更新容器 UA 失败 tab={tab_id}: {e}");
                }
                let default_ua = cached_default_user_agent(tab_id);
                sync_dock_request_identity(
                    tab_id,
                    Some(&spec_bg),
                    target.as_deref().or(default_ua.as_deref()),
                );
                let has_font_block =
                    !dock_request_blocked_local_fonts_for(tab_id).is_empty();
                let mut calls: Vec<(&'static str, String)> =
                    dock_font_isolation_cache_cdp_calls(has_font_block);
                match spec_bg.timezone.as_deref().filter(|s| !s.is_empty()) {
                    Some(tz) => calls.push((
                        "Emulation.setTimezoneOverride",
                        json!({ "timezoneId": tz }).to_string(),
                    )),
                    None => calls.push((
                        "Emulation.setTimezoneOverride",
                        json!({ "timezoneId": "" }).to_string(),
                    )),
                }
                match spec_bg.locale.as_deref().filter(|s| !s.is_empty()) {
                    Some(locale) => calls.push((
                        "Emulation.setLocaleOverride",
                        json!({ "locale": locale }).to_string(),
                    )),
                    None => calls.push((
                        "Emulation.setLocaleOverride",
                        json!({ "locale": "" }).to_string(),
                    )),
                }
                let ua_call = container_ua_cdp_call(
                    target.as_deref(),
                    spec_bg.platform.as_deref(),
                    default_ua.as_deref(),
                    spec_bg.locale.as_deref(),
                );
                calls.push(ua_call);
                if !tab_emulation_viewport_active(tab_id) {
                    match container_screen_cdp_call(&spec_bg) {
                        Some(call) => calls.push(call),
                        None => calls.push(("Emulation.clearDeviceMetricsOverride", "{}".to_string())),
                    }
                }
                let emu_state = tab_emulation_state(tab_id);
                match container_media_cdp_call_merged(&spec_bg, emu_state.as_ref()) {
                    Some(call) => calls.push(call),
                    None => calls.push((
                        "Emulation.setEmulatedMedia",
                        json!({ "features": [] }).to_string(),
                    )),
                }
                let _ = run_container_cdp_calls(&wv, calls).await;
                let fp_script = container_fingerprint_script(&spec_bg);
                if let Err(e) =
                    apply_container_fingerprint_script(&app_bg, tab_id, &wv, fp_script).await
                {
                    log::warn!(
                        "[embedded-browser-dock] 更新容器硬件指纹失败 tab={tab_id}: {e}"
                    );
                }
                if let Some(key) = site_key.as_deref() {
                    mark_site_mode_applied(tab_id, key, mobile, spec_bg.user_agent.as_deref());
                }
                if let Err(e) = ensure_dock_css_font_intercept_on_webview(&app_bg, tab_id).await {
                    log::warn!("[embedded-browser-dock] 更新字体档位后开启样式表拦截失败 tab={tab_id}: {e}");
                }
                let _ = wv.reload();
            }
        });
    }
    log::info!(
        "[embedded-browser-dock] 更新容器环境指纹 id={id} tabs={tab_count}"
    );
    emit_tabs(&app);
    Ok(containers_json(&app))
}

/// 选择后续新标签默认进入的身份容器（已有标签保持各自容器不变）。
#[tauri::command]
pub fn embedded_browser_dock_container_select(app: AppHandle, id: String) -> Result<Value, String> {
    if !container_exists(&app, &id) {
        return Err(format!("身份容器不存在: {id}"));
    }
    let mut guard = container_lock(&app);
    let Some(store) = guard.as_mut() else {
        return Err("容器存储未初始化".to_string());
    };
    store.active = id;
    let snapshot = store.clone();
    drop(guard);
    save_container_store(&app, &snapshot);
    emit_tabs(&app);
    Ok(containers_json(&app))
}

/// 删除身份容器：默认容器不可删；仍有标签打开时需先关闭；同步清理该容器独立数据目录。
#[tauri::command]
pub fn embedded_browser_dock_container_delete(app: AppHandle, id: String) -> Result<Value, String> {
    if id == DEFAULT_CONTAINER_ID {
        return Err("默认身份容器不可删除".to_string());
    }
    if !container_exists(&app, &id) {
        return Err(format!("身份容器不存在: {id}"));
    }
    let open_count = {
        let s = state(&app);
        s.tabs.iter().filter(|t| t.container == id).count()
    };
    if open_count > 0 {
        return Err(format!("该身份容器还有 {open_count} 个标签打开，请先关闭它们再删除"));
    }
    let mut guard = container_lock(&app);
    let Some(store) = guard.as_mut() else {
        return Err("容器存储未初始化".to_string());
    };
    store.containers.retain(|c| c.id != id);
    if store.active == id {
        store.active = DEFAULT_CONTAINER_ID.to_string();
    }
    let snapshot = store.clone();
    drop(guard);
    save_container_store(&app, &snapshot);
    if let Ok(mut guard) = CLOSED_TABS.get_or_init(|| Mutex::new(Vec::new())).lock() {
        guard.retain(|c| c.container != id);
    }
    if let Some(base) = browser_data_dir(&app) {
        let dir = base.join(container_profile_name(&id));
        let _ = std::fs::remove_dir_all(dir);
    }
    log::info!("[embedded-browser-dock] 已删除身份容器 id={id}");
    emit_tabs(&app);
    Ok(containers_json(&app))
}

/// 重新打开最近关闭的标签（落回原身份容器）。
#[tauri::command]
pub async fn embedded_browser_dock_reopen_closed_tab(app: AppHandle) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || reopen_closed_tab(&app))
        .await
        .map_err(|e| format!("重新打开标签任务失败: {e}"))?
}

/// 复制指定标签（沿用 URL 与身份容器）。
#[tauri::command]
pub async fn embedded_browser_dock_duplicate_tab(
    app: AppHandle,
    id: Option<u64>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || duplicate_tab(&app, id))
        .await
        .map_err(|e| format!("复制标签任务失败: {e}"))?
}

/// 关闭除保留标签外的其他标签。
#[tauri::command]
pub async fn embedded_browser_dock_close_other_tabs(
    app: AppHandle,
    tab_id: Option<u64>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || close_other_tabs(&app, tab_id))
        .await
        .map_err(|e| format!("关闭其他标签失败: {e}"))?
}

/// 关闭指定标签右侧的全部标签。
#[tauri::command]
pub async fn embedded_browser_dock_close_tabs_to_right(
    app: AppHandle,
    tab_id: Option<u64>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || close_tabs_to_right(&app, tab_id))
        .await
        .map_err(|e| format!("关闭右侧标签失败: {e}"))?
}

/// 按标题/URL/身份容器名搜索标签。
#[tauri::command]
pub fn embedded_browser_dock_search_tabs(app: AppHandle, query: String) -> Value {
    search_tabs(&app, &query)
}

/// 新建标签页。
///
/// 2026-12-14 立（根治”第二个标签永久白屏/未响应”）：`create_tab` 内部要调
/// `WindowBuilder::add_child`，而 add_child **必须等主线程**执行。同步 `#[tauri::command]`
/// 恰好就在主线程上跑 ⇒ 第二个标签一建就把自己锁死（日志停在 `add_child id=N`，
/// 再也没有 `add_child ok`，用户侧看到窗口出来但一直未响应）。
/// 首个标签不出问题是因为它由 `open_default`（async）在异步线程上建。
/// 这里统一挪到阻塞线程池，与 `open_default` 走同一条安全路径。
#[tauri::command]
pub async fn embedded_browser_dock_new_tab(
    app: AppHandle,
    url: Option<String>,
    container: Option<String>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || new_tab_in_container(&app, url, container))
        .await
        .map_err(|e| format!("新建标签失败: {e}"))?
}

/// 切换到指定的标签页；休眠标签会在此按原 URL 重建页面，必须走阻塞线程池
/// （避免在 UI 线程里 `add_child` 等主线程而自锁）。
#[tauri::command]
pub async fn embedded_browser_dock_switch_tab(app: AppHandle, id: u64) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || switch_tab(&app, id))
        .await
        .map_err(|e| format!("切换标签失败: {e}"))?
}

/// 关闭指定的标签页。
#[tauri::command]
pub async fn embedded_browser_dock_close_tab(app: AppHandle, id: u64) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || close_tab(&app, id))
        .await
        .map_err(|e| format!("关闭标签失败: {e}"))?
}

/// 标签拖拽排序：只改会话顺序并推送前端，不重建 webview、不丢页面状态。
#[tauri::command]
pub fn embedded_browser_dock_reorder_tabs(app: AppHandle, ids: Vec<u64>) -> Result<(), String> {
    {
        let mut s = state(&app);
        let mut ordered: Vec<DockTab> = Vec::with_capacity(s.tabs.len());
        for id in ids {
            if let Some(pos) = s.tabs.iter().position(|t| t.id == id) {
                ordered.push(s.tabs.remove(pos));
            }
        }
        // 未出现在 ids 里的标签（旧前端竞态）保持原顺序追加，不能悄悄丢掉。
        ordered.append(&mut s.tabs);
        s.tabs = ordered;
    }
    emit_tabs(&app);
    Ok(())
}

/// 上报页面可见性，用于后台标签页的渲染节流。
#[tauri::command]
pub fn embedded_browser_dock_page_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    DOCK_PAGE_HIDDEN.store(!visible, Ordering::SeqCst);
    let active = { state(&app).active };
    if let Some(id) = active {
        if let Some(host) = app.get_window(&host_label(id)) {
            if visible {
                if !DOCK_HIDDEN.load(Ordering::SeqCst)
                    && DOCK_GEOMETRY_TRUSTED.load(Ordering::SeqCst)
                {
                    let _ = host.show();
                }
            } else {
                let _ = host.hide();
            }
            forget_applied_bounds(id);
        }
    }
    Ok(())
}

/// 列出右侧浏览器全部标签（供前端标签条渲染）。
#[tauri::command]
pub fn embedded_browser_dock_tabs(app: AppHandle) -> Value {
    json!({ "tabs": views(&app) })
}

/// 读取右侧浏览器的本地快照（收藏、历史等），供页面恢复。
#[tauri::command]
pub fn embedded_browser_dock_store(app: AppHandle) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::snapshot(&app)
}

/// 收藏/取消收藏当前页面，返回最新快照。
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

/// 按 URL 删除一条收藏，返回最新快照。
#[tauri::command]
pub fn embedded_browser_dock_favorite_remove(app: AppHandle, url: String) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::remove_favorite(&app, &url);
    crate::browser_store::snapshot(&app)
}

/// 清空浏览历史，返回最新快照。
#[tauri::command]
pub fn embedded_browser_dock_history_clear(app: AppHandle) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::clear_history(&app);
    crate::browser_store::snapshot(&app)
}

/// 用户主动点工作区浏览器工具条「弹出窗口」→ 把当前标签变成独立窗。
/// 2026-12-17 产品规则：独立窗**只能**由这个用户主动入口打开；程序自动打开
/// （打开方式/账号后台/SSO/签到等）一律走右侧工作区标签。
#[tauri::command]
pub async fn embedded_browser_dock_popout(app: AppHandle) -> Result<(), String> {
    let (active_id, url) = {
        let s = state(&app);
        let id = s
            .active
            .ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
        let url = s
            .tabs
            .iter()
            .find(|t| t.id == id)
            .map(|t| t.url.clone())
            .ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
        (id, url)
    };
    crate::embedded_browser::open_popout_window(app.clone(), url, None)
        .await
        .map_err(|e| e.to_string())?;
    // 只把当前标签移交给独立窗；其余停靠标签和面板必须保留，不能一锅端。
    close_tab(&app, active_id)?;
    let remaining = { state(&app).tabs.len() };
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-popped-out",
        json!({ "remaining": remaining, "docked": remaining > 0 }),
    );
    Ok(())
}

/// 打开右侧浏览器的开发者工具（仅调试构建可用）。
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

/// 用户缩放（真实浏览器能力）：action = in / out / reset / get，返回新的百分比倍率。
/// 按当前标签所在站点（origin）记忆并落盘 `dock-zoom.json`，同一站点所有标签共用；
/// 只改 WebView2 原生 zoom，不碰页面 CSS。
#[tauri::command]
pub fn embedded_browser_dock_zoom(app: AppHandle, action: String) -> Result<f64, String> {
    ensure_zoom_map_loaded(&app);
    let (active_id, active_url) = {
        let s = state(&app);
        let id = s.active;
        let url = id
            .and_then(|id| s.tabs.iter().find(|t| t.id == id))
            .map(|t| t.url.clone())
            .unwrap_or_default();
        (id, url)
    };
    let origin = zoom_origin_key(&active_url);
    let current_milli = origin_zoom_milli(&origin);
    let next_milli = if let Some(raw) = action.strip_prefix("set:") {
        let percent = raw
            .trim()
            .trim_end_matches('%')
            .parse::<f64>()
            .map_err(|_| format!("不支持的缩放比例: {raw}"))?;
        clamp_zoom_milli((percent * 10.0).round().max(0.0) as u32)
    } else {
        match action.as_str() {
            "in" => clamp_zoom_milli(current_milli.saturating_add((USER_ZOOM_STEP * 1000.0).round() as u32)),
            "out" => clamp_zoom_milli(current_milli.saturating_sub((USER_ZOOM_STEP * 1000.0).round() as u32)),
            "reset" => 1000,
            "get" => current_milli,
            other => return Err(format!("不支持的缩放动作: {other}")),
        }
    };
    if action == "get" {
        return Ok(next_milli as f64 / 1000.0);
    }
    let factor = set_origin_zoom_milli(&app, &origin, next_milli);
    if let Some(active_id) = active_id {
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || {
            let rect = rect_of(&handle);
            let tabs: Vec<(u64, String)> = {
                let s = state(&handle);
                s.tabs
                    .iter()
                    .filter(|t| !t.discarded)
                    .map(|t| (t.id, t.url.clone()))
                    .collect()
            };
            for (id, url) in tabs {
                // 同一站点的标签一起变；其他站点保持各自记住的比例。
                if id == active_id || zoom_origin_key(&url) == origin {
                    if let Some(wv) = handle.get_webview(&tab_label(id)) {
                        apply_page_zoom(&wv, &url, &rect);
                    }
                }
            }
        });
    }
    Ok(factor)
}

/// 页内查找（真实浏览器能力）：在页面里收集全部命中并用 CSS Custom Highlight
/// 高亮，返回命中总数与当前序号；比 `window.find` 多出计数和全部标记。
const FIND_SCRIPT: &str = r#"
(function(){
  try{
    var needle=__NEEDLE__, forward=__FORWARD__, matchCase=__MATCH_CASE__;
    var KEY='ihui-find', ACTIVE='ihui-find-active';
    var style=document.getElementById('ihui-find-style');
    if(!style){
      style=document.createElement('style'); style.id='ihui-find-style';
      style.textContent='::highlight(ihui-find){background:#ffe58f;color:inherit}::highlight(ihui-find-active){background:#ff9632;color:#111}';
      (document.head||document.documentElement).appendChild(style);
    }
    if(!needle){
      if(window.CSS&&CSS.highlights){CSS.highlights.delete(KEY);CSS.highlights.delete(ACTIVE);}
      __ihuiFind=null;
      return JSON.stringify({count:0,index:-1});
    }
    if(!(window.CSS&&CSS.highlights&&window.Highlight)){
      var found=window.find(needle,matchCase,!forward,true,false,false,false);
      return JSON.stringify({count:found?1:0,index:found?1:0,fallback:true});
    }
    var BLOCK={P:1,DIV:1,LI:1,TD:1,TH:1,TR:1,H1:1,H2:1,H3:1,H4:1,H5:1,H6:1,SECTION:1,ARTICLE:1,HEADER:1,FOOTER:1,PRE:1,BLOCKQUOTE:1,TABLE:1,UL:1,OL:1,DL:1,DT:1,DD:1,NAV:1,ASIDE:1,MAIN:1,FORM:1};
    var walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{
      acceptNode:function(n){
        var p=n.parentElement;
        if(!p) return NodeFilter.FILTER_REJECT;
        var tag=p.tagName;
        if(tag==='SCRIPT'||tag==='STYLE'||tag==='NOSCRIPT'||tag==='TEXTAREA') return NodeFilter.FILTER_REJECT;
        return n.nodeValue?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
      }
    });
    var entries=[], joined='', lastParent=null, node;
    while((node=walker.nextNode())){
      var p=node.parentElement;
      if(lastParent&&p!==lastParent&&!lastParent.contains(p)&&!p.contains(lastParent)&&(BLOCK[p.tagName]||BLOCK[lastParent.tagName])){
        joined+='\n';
      }
      var start=joined.length;
      joined+=node.nodeValue;
      entries.push({node:node,start:start,end:joined.length});
      lastParent=p;
    }
    var hay=matchCase?joined:joined.toLowerCase();
    var find=matchCase?needle:needle.toLowerCase();
    var starts=[], from=0, at;
    while((at=hay.indexOf(find,from))!==-1){
      starts.push(at);
      from=at+Math.max(1,find.length);
      if(starts.length>=2000) break;
    }
    var groups=[], flat=[], allHl=new Highlight();
    for(var i=0;i<starts.length;i++){
      var a=starts[i], b=a+find.length, grp=[];
      for(var j=0;j<entries.length;j++){
        var e=entries[j];
        if(e.end<=a) continue;
        if(e.start>=b) break;
        var s=Math.max(a,e.start)-e.start;
        var t=Math.min(b,e.end)-e.start;
        if(t<=s) continue;
        var r=document.createRange();
        r.setStart(e.node,s); r.setEnd(e.node,t);
        grp.push(r); flat.push(r); allHl.add(r);
      }
      if(grp.length) groups.push(grp);
    }
    var count=groups.length;
    if(!count){
      if(window.CSS&&CSS.highlights){CSS.highlights.delete(KEY);CSS.highlights.delete(ACTIVE);}
      __ihuiFind={key:needle+'\u0000'+(matchCase?'1':'0'),index:-1};
      return JSON.stringify({count:0,index:0});
    }
    var key=needle+'\u0000'+(matchCase?'1':'0');
    var prev=__ihuiFind;
    var oldIndex=(prev&&prev.key===key)?prev.index:-1;
    var next=oldIndex<0?(forward?0:count-1):(oldIndex+(forward?1:-1)+count)%count;
    CSS.highlights.set(KEY,allHl);
    var activeHl=new Highlight();
    for(var k=0;k<groups[next].length;k++) activeHl.add(groups[next][k]);
    CSS.highlights.set(ACTIVE,activeHl);
    var activeRange=groups[next][0];
    var el=activeRange&&(activeRange.startContainer.parentElement||activeRange.startContainer.parentNode);
    if(el&&el.scrollIntoView){el.scrollIntoView({block:'center'});}
    __ihuiFind={key:key,index:next};
    return JSON.stringify({count:count,index:next+1});
  }catch(e){return JSON.stringify({count:0,index:-1,error:String(e)});}
})()
"#;

/// 页内查找：空文本表示清除高亮。返回 `{count,index}`，前端显示“当前/总数”。
/// 支持跨文本节点匹配、大小写开关与最多 2000 处命中。
#[tauri::command]
pub async fn embedded_browser_dock_find(
    app: AppHandle,
    text: String,
    forward: Option<bool>,
    match_case: Option<bool>,
) -> Result<Value, String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let needle = serde_json::to_string(&text).map_err(|e| format!("查找文本编码失败: {e}"))?;
    let js = FIND_SCRIPT
        .replace("__NEEDLE__", &needle)
        .replace("__FORWARD__", if forward.unwrap_or(true) { "true" } else { "false" })
        .replace("__MATCH_CASE__", if match_case.unwrap_or(false) { "true" } else { "false" });
    crate::embedded_browser_agent::eval_json_on(&wv, &js, Duration::from_secs(5)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extension_page_paths_are_sanitized_and_manifest_parsed() {
        assert_eq!(safe_extension_page_path("popup.html").as_deref(), Some("popup.html"));
        assert_eq!(
            safe_extension_page_path("./pages/options.html").as_deref(),
            Some("pages/options.html")
        );
        assert_eq!(safe_extension_page_path("/popup.html").as_deref(), Some("popup.html"));
        assert_eq!(safe_extension_page_path("../secret.html"), None);
        assert_eq!(safe_extension_page_path("pages/../../secret.html"), None);
        assert_eq!(safe_extension_page_path("https://evil.example/x.html"), None);
        assert_eq!(safe_extension_page_path("popup.html?x=1"), None);
        assert_eq!(safe_extension_page_path("popup.html#hash"), None);
        assert_eq!(safe_extension_page_path("pages\\popup.html").as_deref(), Some("pages/popup.html"));
        let manifest: Value = serde_json::from_str(
            r#"{"manifest_version":3,"action":{"default_popup":"ui/popup.html"},"options_ui":{"page":"ui/options.html"}}"#,
        )
        .unwrap();
        let (popup, options) = extension_manifest_pages(&manifest);
        assert_eq!(popup.as_deref(), Some("ui/popup.html"));
        assert_eq!(options.as_deref(), Some("ui/options.html"));
        let legacy: Value = serde_json::from_str(
            r#"{"manifest_version":2,"browser_action":{"default_popup":"pop.html"},"options_page":"opt.html"}"#,
        )
        .unwrap();
        let (popup2, options2) = extension_manifest_pages(&legacy);
        assert_eq!(popup2.as_deref(), Some("pop.html"));
        assert_eq!(options2.as_deref(), Some("opt.html"));
    }

    #[test]
    fn extension_manifest_icon_paths_are_sanitized_and_encoded() {
        let manifest: Value = serde_json::from_str(
            r#"{"manifest_version":3,"action":{"default_icon":{"16":"icons/16.png","32":"icons/32.png"}},"icons":{"48":"icons/48.png"}}"#,
        )
        .unwrap();
        assert_eq!(
            extension_manifest_icon_path(&manifest).as_deref(),
            Some("icons/32.png")
        );
        let single: Value = serde_json::from_str(
            r#"{"manifest_version":3,"icons":{"16":"../../secret.png"}}"#,
        )
        .unwrap();
        assert_eq!(extension_manifest_icon_path(&single), None);
        let fallback: Value = serde_json::from_str(
            r#"{"manifest_version":2,"browser_action":{"default_icon":"icon.svg"}}"#,
        )
        .unwrap();
        assert_eq!(
            extension_manifest_icon_path(&fallback).as_deref(),
            Some("icon.svg")
        );

        let base = std::env::temp_dir().join(format!(
            "ihui-dock-icon-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0)
        ));
        let icons = base.join("icons");
        std::fs::create_dir_all(&icons).unwrap();
        std::fs::write(base.join("manifest.json"), serde_json::to_string(&manifest).unwrap()).unwrap();
        std::fs::write(icons.join("32.png"), [137u8, 80, 78, 71]).unwrap();
        let data = extension_icon_data_url(&base.to_string_lossy(), &manifest).unwrap();
        assert!(data.starts_with("data:image/png;base64,"), "图标应编码为 PNG data URL");
        assert_eq!(
            extension_source_details(&base.to_string_lossy()),
            (
                None,
                None,
                Some(data.clone())
            )
        );
        std::fs::write(icons.join("32.png"), vec![0u8; 128 * 1024 + 1]).unwrap();
        assert!(extension_icon_data_url(&base.to_string_lossy(), &manifest).is_none());
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn pick_navigation_requires_token() {
        let u: Url = "https://browser.ihui.invalid/picked?d=%7B%7D&t=abc"
            .parse()
            .unwrap();
        assert!(is_pick_navigation(&u, "wrong").is_none());
        assert_eq!(is_pick_navigation(&u, "abc").as_deref(), Some("{}"));
    }

    #[test]
    fn site_mode_key_normalizes_host_and_rejects_non_web() {
        assert_eq!(
            site_mode_key("https://Example.COM/path/a?b=1#c").as_deref(),
            Some("example.com")
        );
        assert_eq!(
            site_mode_key("http://127.0.0.1:8766/page").as_deref(),
            Some("127.0.0.1:8766")
        );
        assert_eq!(
            site_mode_key("https://example.com:443/other").as_deref(),
            Some("example.com")
        );
        assert_eq!(site_mode_key("about:blank"), None);
        assert_eq!(site_mode_key("ftp://example.com"), None);
        assert!(MOBILE_SITE_USER_AGENT.contains("Mobile"));
    }

    #[test]
    fn container_environment_values_are_validated() {
        assert_eq!(
            clean_container_user_agent("  Mozilla/5.0 (Windows NT 10.0) TestKit/1.0 ").unwrap().as_deref(),
            Some("Mozilla/5.0 (Windows NT 10.0) TestKit/1.0")
        );
        assert_eq!(clean_container_user_agent("   ").unwrap(), None);
        assert!(clean_container_user_agent("Mozilla/5.0\r\nX-Inject: 1").is_err());
        assert!(clean_container_user_agent("short").is_err());

        assert_eq!(clean_container_timezone(" Asia/Shanghai ").unwrap().as_deref(), Some("Asia/Shanghai"));
        assert_eq!(clean_container_timezone("UTC").unwrap().as_deref(), Some("UTC"));
        assert_eq!(clean_container_timezone("").unwrap(), None);
        assert!(clean_container_timezone("Asia//Shanghai").is_err());
        assert!(clean_container_timezone("Asia/../etc").is_err());
        assert!(clean_container_timezone("not a zone").is_err());

        assert_eq!(clean_container_locale(" zh_cn ").unwrap().as_deref(), Some("zh-CN"));
        assert_eq!(clean_container_locale("en-US").unwrap().as_deref(), Some("en-US"));
        assert_eq!(clean_container_locale("").unwrap(), None);
        assert!(clean_container_locale("zh--CN").is_err());
        assert!(clean_container_locale("-zh").is_err());
    }

    #[test]
    fn container_hardware_fingerprint_values_and_script() {
        assert_eq!(clean_container_cpu_cores(" 8 ").unwrap(), Some(8));
        assert_eq!(clean_container_cpu_cores("").unwrap(), None);
        assert!(clean_container_cpu_cores("0").is_err());
        assert!(clean_container_cpu_cores("129").is_err());
        assert!(clean_container_cpu_cores("abc").is_err());
        assert_eq!(clean_container_device_memory("16").unwrap(), Some(16));
        assert_eq!(clean_container_device_memory("").unwrap(), None);
        assert!(clean_container_device_memory("0").is_err());
        assert!(clean_container_device_memory("65").is_err());
        assert_eq!(
            clean_container_storage_quota_mb(" 2048 ").unwrap(),
            Some(2048)
        );
        assert_eq!(
            clean_container_storage_quota_mb("8192").unwrap(),
            Some(8192)
        );
        assert_eq!(clean_container_storage_quota_mb("").unwrap(), None);
        assert!(clean_container_storage_quota_mb("1000").is_err());
        assert_eq!(
            clean_container_webgl_string("  IHUI GPU  ", "WebGL 厂商").unwrap().as_deref(),
            Some("IHUI GPU")
        );
        assert_eq!(clean_container_webgl_string("   ", "WebGL 厂商").unwrap(), None);
        assert!(clean_container_webgl_string("GPU\nX", "WebGL 厂商").is_err());

        let mut spec = default_container();
        assert!(container_fingerprint_script(&spec).is_none());
        spec.cpu_cores = Some(4);
        spec.device_memory = Some(8);
        spec.webgl_vendor = Some("IHUI GPU".to_string());
        spec.webgl_renderer = Some("IHUI ANGLE Renderer".to_string());
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("hardwareConcurrency"));
        assert!(js.contains("get: () => 4"));
        assert!(js.contains("deviceMemory"));
        assert!(js.contains("get: () => 8"));
        assert!(js.contains("__ihuiMemoryInfoPatched"));
        assert!(js.contains("const __ihuiGuard = Object.create(null);"));
        assert!(js.contains("__ihuiGuard['__ihuiMemoryInfoPatched']"));
        assert!(!js.contains("Object.defineProperty(window, '__ihuiMemoryInfoPatched'"));
        assert!(js.contains("jsHeapSizeLimit: 4294967296"));
        assert!(js.contains("__ihuiWorkerPrelude"));
        assert!(js.contains("const WORKER_CPU = 4, WORKER_MEM = 8;"));
        assert!(js.contains("WorkerNavigator.prototype"));
        assert!(!js.contains("__WCPU__"));
        assert!(!js.contains("__WMEM__"));
        assert!(js.contains("\"IHUI GPU\""));
        assert!(js.contains("\"IHUI ANGLE Renderer\""));
        assert!(js.contains("0x9245"));
        assert!(js.contains("0x9246"));
        assert!(js.contains("__ihuiWebglCapsPatched"));
        assert!(js.contains("__ihuiSeen('__ihuiWebglCapsPatched').has("));
        assert!(!js.contains("Object.defineProperty(proto, '__ihuiWebglCapsPatched'"));
        assert!(js.contains("__ihuiWebglApiPatched"));
        assert!(js.contains("__ihuiWebglAttrsPatched"));
        assert!(js.contains("getContextAttributes"));
        assert!(js.contains("powerPreference"));
        assert!(js.contains("getSupportedExtensions"));
        assert!(js.contains("WEBGL_debug_shaders") == false);
        assert!(js.contains("getShaderPrecisionFormat"));
        assert!(js.contains("0x8DF2"));
        assert!(js.contains("0x8DF5"));
        assert!(js.contains("0x8B30"));
        assert!(js.contains("0x0D33"));
        assert!(js.contains("0x8DFB"));
        assert!(js.contains("0x846D"));
        assert!(js.contains("Int32Array([caps.viewport, caps.viewport])"));
    }

    #[test]
    fn mobile_screen_script_hides_desktop_window_management_api() {
        let mut spec = default_container();
        spec.user_agent = Some(
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
                .to_string(),
        );
        spec.platform = Some("Linux armv8l".to_string());
        spec.screen_width = Some(800);
        spec.screen_height = Some(1600);
        spec.max_touch_points = Some(5);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const TOUCH = 5, MOBILE = true;"));
        assert!(js.contains("if (MOBILE) {"));
        assert!(js.contains("if (!MOBILE) {"));
        assert!(js.contains("delete window.getScreenDetails;"));
        assert!(js.contains("delete Window.prototype.getScreenDetails;"));
        assert!(js.contains("delete window.ScreenDetails;"));
        assert!(js.contains("delete window.ScreenDetailed;"));
        assert!(js.contains("delete Screen.prototype.isExtended;"));
        assert!(js.contains("delete screen.isExtended;"));
        assert!(js.contains("const AW = 800, AH = 1600;"));
        let hide_at = js.find("delete window.getScreenDetails;").unwrap();
        let fake_at = js.find("const fakeGetScreenDetails").unwrap();
        assert!(hide_at < fake_at);

        let mut desktop = default_container();
        desktop.screen_width = Some(1920);
        desktop.screen_height = Some(1080);
        let desktop_js = container_fingerprint_script(&desktop).unwrap();
        assert!(desktop_js.contains("const TOUCH = null, MOBILE = false;"));
        assert!(desktop_js.contains("const fakeGetScreenDetails"));
        assert!(desktop_js.contains("def(Screen.prototype, 'isExtended', false)"));
    }

    #[test]
    fn container_screen_avail_area_follows_platform_chrome() {
        let mut spec = default_container();
        spec.screen_width = Some(1920);
        spec.screen_height = Some(1080);
        // 未指定平台时沿用宿主 Windows 任务栏口径（扣 40px 高度）。
        assert_eq!(container_screen_avail_inset(&spec), (0, 40));
        let win_js = container_fingerprint_script(&spec).unwrap();
        assert!(win_js.contains("const AW = 1920, AH = 1040;"));
        assert!(win_js.contains("if (AW !== null) defGet(Screen.prototype, 'availWidth'"));
        assert!(win_js.contains("if (AH !== null) defGet(Screen.prototype, 'availHeight'"));
        assert!(win_js.contains("if (AW !== null) defGet(screen, 'availWidth'"));
        assert!(win_js.contains("if (AH !== null) defGet(screen, 'availHeight'"));
        assert!(win_js.contains("const screenDims = function ()"));
        assert!(win_js.contains("const screenAvail = function ()"));
        assert!(win_js.contains("const needW = iw + 16;"));
        assert!(win_js.contains("const needH = ih + 88 + insetY;"));
        assert!(win_js.contains("if (SW === null || AW === null) return plus;"));
        assert!(win_js.contains("return plus > ahNow ? Math.max(ih, ahNow) : plus;"));
        assert!(win_js.contains("__ihuiMarkNative(vvWidthGetter, 'get width')"));
        assert!(win_js.contains("__ihuiMarkNative(vvHeightGetter, 'get height')"));
        assert!(!win_js.contains("__AW__"));
        assert!(!win_js.contains("__AH__"));

        spec.platform = Some("MacIntel".to_string());
        assert_eq!(container_screen_avail_inset(&spec), (0, 25));
        let mac_js = container_fingerprint_script(&spec).unwrap();
        assert!(mac_js.contains("const AW = 1920, AH = 1055;"));

        spec.platform = Some("Win32".to_string());
        assert_eq!(container_screen_avail_inset(&spec), (0, 40));

        spec.platform = Some("Linux x86_64".to_string());
        assert_eq!(container_screen_avail_inset(&spec), (0, 27));

        spec.platform = None;
        spec.user_agent = Some(
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"
                .to_string(),
        );
        assert_eq!(container_screen_avail_inset(&spec), (0, 0));
        let mobile_js = container_fingerprint_script(&spec).unwrap();
        assert!(mobile_js.contains("const AW = 1920, AH = 1080;"));

        let mut height_only = default_container();
        height_only.screen_height = Some(900);
        let height_js = container_fingerprint_script(&height_only).unwrap();
        assert!(height_js.contains("const SW = null, SH = 900,"));
        assert!(height_js.contains("const AW = null, AH = 860;"));
    }

    #[test]
    fn container_mobile_hides_desktop_only_apis_by_ua_version() {
        let mut android131 = default_container();
        android131.user_agent = Some(
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
                .to_string(),
        );
        android131.platform = Some("Linux armv8l".to_string());
        let (win, nav) = container_mobile_hide_desktop_apis(&android131);
        for key in [
            "documentPictureInPicture",
            "DocumentPictureInPicture",
            "launchQueue",
            "LaunchQueue",
            "LaunchParams",
            "queryLocalFonts",
            "FontData",
            "getScreenDetails",
            "ScreenDetails",
            "ScreenDetailed",
            "showOpenFilePicker",
            "showSaveFilePicker",
            "showDirectoryPicker",
            "Serial",
            "SerialPort",
            "HID",
            "HIDDevice",
            "HIDConnectionEvent",
            "HIDInputReportEvent",
        ] {
            assert!(win.contains(&key), "Android 131 应隐藏桌面接口 {key}");
        }
        // Chrome Android 117+ 已支持 WebUSB，131 容器必须保留。
        assert!(!win.contains(&"USB"));
        assert!(nav.contains(&"serial"));
        assert!(nav.contains(&"hid"));
        assert!(!nav.contains(&"usb"));

        // 仅配置移动端 UA（没有任何其它指纹项）也必须注入隐藏脚本。
        let js = container_fingerprint_script(&android131)
            .expect("移动端容器仅凭 UA 就应生成隐藏桌面 API 的注入脚本");
        assert!(js.contains("__ihuiMobileDesktopApiHidden"));
        assert!(js.contains("showOpenFilePicker"));
        assert!(js.contains("documentPictureInPicture"));

        // 字体档位脚本在移动端不得重新注入 queryLocalFonts。
        let mut android_font = android131.clone();
        android_font.font_profile = Some("minimal".to_string());
        let font_js = container_fingerprint_script(&android_font).unwrap();
        assert!(font_js.contains("if (!true) {"));
        assert!(!font_js.contains("if (!__IS_MOBILE__)"));

        // Chrome Android 160 + Android 17：文件选择器/Web Serial/WebHID/WebUSB 均已支持，保留。
        let mut android160 = default_container();
        android160.user_agent = Some(
            "Mozilla/5.0 (Linux; Android 17; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36"
                .to_string(),
        );
        android160.platform = Some("Linux armv8l".to_string());
        let (win160, nav160) = container_mobile_hide_desktop_apis(&android160);
        assert!(!win160.iter().any(|k| k.starts_with("USB")));
        assert!(!win160.contains(&"showOpenFilePicker"));
        assert!(!win160.contains(&"Serial"));
        assert!(!win160.contains(&"HID"));
        assert!(!nav160.contains(&"usb"));
        assert!(!nav160.contains(&"serial"));
        assert!(!nav160.contains(&"hid"));
        assert!(win160.contains(&"documentPictureInPicture"));
        assert!(win160.contains(&"queryLocalFonts"));
        assert!(win160.contains(&"getScreenDetails"));

        // Chrome 158 但系统仍是 Android 14：WebHID 需要 Android 17，仍隐藏；其余保留。
        let mut android14_158 = default_container();
        android14_158.user_agent = Some(
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36"
                .to_string(),
        );
        android14_158.platform = Some("Linux armv8l".to_string());
        let (win158, nav158) = container_mobile_hide_desktop_apis(&android14_158);
        assert!(nav158.contains(&"hid"));
        assert!(!nav158.contains(&"serial"));
        assert!(!nav158.contains(&"usb"));
        assert!(!win158.contains(&"showOpenFilePicker"));
        assert!(win158.contains(&"HID"));

        // iPhone 容器：所有桌面 USB/Serial/HID/文件选择器接口都不应出现。
        let mut iphone = default_container();
        iphone.user_agent = Some(
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
                .to_string(),
        );
        iphone.platform = Some("iPhone".to_string());
        let (win_ios, nav_ios) = container_mobile_hide_desktop_apis(&iphone);
        assert!(win_ios.contains(&"showOpenFilePicker"));
        assert!(win_ios.contains(&"USB"));
        assert!(win_ios.contains(&"Serial"));
        assert!(win_ios.contains(&"HID"));
        assert!(nav_ios.contains(&"usb"));
        assert!(nav_ios.contains(&"serial"));
        assert!(nav_ios.contains(&"hid"));

        // 桌面 Mac 容器保持全部宿主桌面接口，不注入移动端隐藏脚本。
        let mut mac = default_container();
        mac.platform = Some("MacIntel".to_string());
        mac.screen_width = Some(1440);
        mac.screen_height = Some(900);
        mac.font_profile = Some("macos".to_string());
        let (mac_win, mac_nav) = container_mobile_hide_desktop_apis(&mac);
        assert!(mac_win.is_empty() && mac_nav.is_empty());
        let mac_js = container_fingerprint_script(&mac).unwrap();
        assert!(!mac_js.contains("__ihuiMobileDesktopApiHidden"));
        assert!(mac_js.contains("if (!false) {"));
    }

    #[test]
    fn container_effective_screen_dims_fit_dock_viewport() {
        let mut mac = default_container();
        mac.platform = Some("MacIntel".to_string());
        mac.screen_width = Some(900);
        mac.screen_height = Some(1600);
        // 没有视口线索时保持容器配置不变，旧单测/离线反推不受影响。
        assert_eq!(
            container_effective_screen_dims(&mac, None),
            (Some(900), Some(1600))
        );
        // 停靠视口 1699×904：屏幕宽至少 1699+16=1715，高 1600 已足够。
        assert_eq!(
            container_effective_screen_dims(&mac, Some((1699, 904))),
            (Some(1715), Some(1600))
        );
        // 视口 1000×1500：屏幕高至少 1500+88+25(macOS 菜单栏)=1613。
        assert_eq!(
            container_effective_screen_dims(&mac, Some((1000, 1500))),
            (Some(1016), Some(1613))
        );
        // 视口小于配置屏幕时保持配置值。
        assert_eq!(
            container_effective_screen_dims(&mac, Some((800, 800))),
            (Some(900), Some(1600))
        );
        // 常见 1440×900 Mac 容器遇到 1699×904 停靠视口：宽 1715，高 904+88+25=1017。
        mac.screen_width = Some(1440);
        mac.screen_height = Some(900);
        assert_eq!(
            container_effective_screen_dims(&mac, Some((1699, 904))),
            (Some(1715), Some(1017))
        );
        let mut width_only = default_container();
        width_only.screen_width = Some(1280);
        assert_eq!(
            container_effective_screen_dims(&width_only, Some((1699, 904))),
            (Some(1715), None)
        );
    }

    #[test]
    fn container_effective_screen_dims_align_orientation_with_viewport() {
        let mut android = default_container();
        android.user_agent = Some(
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
                .to_string(),
        );
        android.platform = Some("Linux armv8l".to_string());
        android.screen_width = Some(800);
        android.screen_height = Some(1600);
        // 移动端竖屏配置遇到横屏停靠视口：有效屏幕随横屏视口翻转为 1600×1537，
        // 避免 screen.orientation=portrait 与 CSS orientation=landscape 互相拆穿。
        assert_eq!(
            container_effective_screen_dims(&android, Some((1521, 584))),
            (Some(1600), Some(1537))
        );
        // 移动端竖屏配置遇到竖屏视口：保持竖屏，不翻转。
        assert_eq!(
            container_effective_screen_dims(&android, Some((700, 1200))),
            (Some(800), Some(1600))
        );
        // 移动端横屏配置遇到竖屏停靠视口：翻转回竖屏并保证覆盖视口外框。
        android.screen_width = Some(1600);
        android.screen_height = Some(800);
        assert_eq!(
            container_effective_screen_dims(&android, Some((700, 1200))),
            (Some(1288), Some(1600))
        );

        let mut mac = default_container();
        mac.platform = Some("MacIntel".to_string());
        mac.screen_width = Some(900);
        mac.screen_height = Some(1600);
        // 桌面未撑开时保持原配置（竖屏显示器允许打开横屏小窗）。
        assert_eq!(
            container_effective_screen_dims(&mac, Some((800, 800))),
            (Some(900), Some(1600))
        );
        // 桌面被停靠横屏视口撑开后仍为竖屏时翻转，保证与视口方向一致。
        assert_eq!(
            container_effective_screen_dims(&mac, Some((1521, 584))),
            (Some(1600), Some(1537))
        );
        let js = container_fingerprint_script(&android).unwrap();
        assert!(js.contains("const screenOrientationAngle = function ()"));
        assert!(js.contains("return w > h ? 90 : 0;"));
        assert!(js.contains("defGet(ScreenOrientation.prototype, 'angle', screenOrientationAngle)"));
        assert!(js.contains("defGet(window, 'orientation', screenOrientationAngle)"));
        assert!(js.contains("if ((iw >= ih) !== (w >= h)) { const t = w; w = h; h = t; }"));
    }

    #[test]
    fn container_screen_media_fingerprint_values_and_script() {
        assert_eq!(
            clean_container_screen_dimension(" 1920 ", "屏幕宽度", 800, 7680).unwrap(),
            Some(1920)
        );
        assert_eq!(
            clean_container_screen_dimension("", "屏幕宽度", 800, 7680).unwrap(),
            None
        );
        assert!(clean_container_screen_dimension("799", "屏幕宽度", 800, 7680).is_err());
        assert!(clean_container_screen_dimension("7681", "屏幕宽度", 800, 7680).is_err());
        assert!(clean_container_screen_dimension("abc", "屏幕宽度", 800, 7680).is_err());
        assert_eq!(
            clean_container_screen_dimension("1080", "屏幕高度", 600, 4320).unwrap(),
            Some(1080)
        );
        assert!(clean_container_screen_dimension("599", "屏幕高度", 600, 4320).is_err());

        assert_eq!(clean_container_device_pixel_ratio(" 1.25 ").unwrap(), Some(1.25));
        assert_eq!(clean_container_device_pixel_ratio("1.256").unwrap(), Some(1.26));
        assert_eq!(clean_container_device_pixel_ratio("").unwrap(), None);
        assert!(clean_container_device_pixel_ratio("0.49").is_err());
        assert!(clean_container_device_pixel_ratio("4.01").is_err());
        assert!(clean_container_device_pixel_ratio("NaN").is_err());

        assert_eq!(clean_container_screen_color_depth(" 24 ").unwrap(), Some(24));
        assert_eq!(clean_container_screen_color_depth("16").unwrap(), Some(16));
        assert_eq!(clean_container_screen_color_depth("30").unwrap(), Some(30));
        assert_eq!(clean_container_screen_color_depth("32").unwrap(), Some(32));
        assert_eq!(clean_container_screen_color_depth("").unwrap(), None);
        assert!(clean_container_screen_color_depth("20").is_err());
        assert!(clean_container_screen_color_depth("64").is_err());

        let mut toggles_only = default_container();
        toggles_only.canvas_noise = Some(false);
        toggles_only.text_metrics_noise = Some(false);
        toggles_only.audio_noise = Some(false);
        toggles_only.webgl_noise = Some(false);
        toggles_only.client_rects_noise = Some(false);
        assert!(container_fingerprint_script(&toggles_only).is_none());

        let mut spec = default_container();
        spec.id = "c7".to_string();
        spec.screen_width = Some(1920);
        spec.screen_height = Some(1080);
        spec.device_pixel_ratio = Some(1.25);
        spec.screen_color_depth = Some(24);
        spec.canvas_noise = Some(true);
        spec.text_metrics_noise = Some(true);
        spec.audio_noise = Some(true);
        spec.webgl_noise = Some(true);
        spec.client_rects_noise = Some(true);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const SW = 1920, SH = 1080, DPR = 1.25, CDEPTH = 24;"));
        assert!(js.contains("const HAS_SCREEN = true;"));
        assert!(js.contains("getScreenDetails"));
        assert!(js.contains("ScreenDetailed"));
        assert!(js.contains("ScreenDetails"));
        assert!(js.contains("isExtended"));
        assert!(js.contains("__ihuiScreenPatched"));
        assert!(!js.contains("__HAS_SCREEN__"));
        assert!(js.contains("'colorDepth'"));
        assert!(js.contains("'pixelDepth'"));
        assert!(js.contains("__ihuiCanvasNoisePatched"));
        assert!(js.contains("getImageData"));
        assert!(js.contains("__ihuiTextMetricsNoisePatched"));
        assert!(js.contains("measureText"));
        assert!(js.contains("actualBoundingBoxRight"));
        assert!(js.contains("OffscreenCanvasRenderingContext2D"));
        assert!(js.contains("toDataURL"));
        assert!(js.contains("convertToBlob"));
        assert!(js.contains("__ihuiWorkerNoisePatched"));
        assert!(js.contains("buildWrappedUrl"));
        assert!(js.contains("__ihui_worker_wrap=1"));
        assert!(js.contains("buildBlobSharedUrl"));
        assert!(js.contains("blobSharedCache"));
        assert!(js.contains("resolved.protocol === 'data:'"));
        assert!(js.contains("resolved.protocol === 'filesystem:'"));
        assert!(js.matches("resolved.protocol === 'data:'").count() >= 2);
        assert!(js.matches("resolved.protocol === 'filesystem:'").count() >= 2);
        assert!(js.contains("document.baseURI || location.href"));
        assert!(js.contains("if (self.origin && self.origin !== 'null')"));
        assert!(js.contains("resolved.origin !== pageOrigin"));
        assert!(js.contains("'import ' + JSON.stringify(target)"));
        assert!(js.contains("NativeSharedWorker"));
        assert!(!js.contains("ServiceWorkerContainer.prototype"));
        assert!(!js.contains("__ihuiServiceWorkerWrapPatched"));
        assert!(js.contains("__ihuiWorkerCanvasPatched"));
        assert!(js.contains("__ihuiSeen('__ihuiWorkerCanvasPatched').has(proto)"));
        assert!(js.contains("const __ihuiGuard = Object.create(null);"));
        assert!(!js.contains("Object.defineProperty(proto, '__ihuiWorkerCanvasPatched'"));
        assert!(js.contains("__ihuiWorkerConvertPatched"));
        assert!(js.contains("__ihuiWorkerMeasurePatched"));
        assert!(js.contains("__ihuiWorkerReadPixelsPatched"));
        assert!(js.contains("__ihuiWorkerPrelude"));
        assert!(js.contains("__ihuiNestedWorkerPatched"));
        assert!(js.contains("NestedWrappedWorker"));
        assert!(js.contains("importScripts"));
        assert!(js.contains("__IHUI_ORIG_BASE_URL__"));
        assert!(js.contains("await import("));
        assert!(js.contains("XMLHttpRequest.prototype.open"));
        assert!(js.contains("nativeImportScripts"));
        assert!(js.contains("startRendering"));
        assert!(js.contains("getFloatFrequencyData"));
        assert!(js.contains("getByteFrequencyData"));
        assert!(js.contains("getFloatTimeDomainData"));
        assert!(js.contains("getByteTimeDomainData"));
        assert!(js.contains("decodeAudioData"));
        assert!(js.contains("perturbBuffer"));
        assert!(js.contains("__ihuiWebglNoisePatched"));
        assert!(js.contains("readPixels"));
        assert!(js.contains("__ihuiWebglExportNoisePatched"));
        assert!(js.contains("__ihuiWebglExportMarked"));
        assert!(js.contains("__ihuiWorkerWebglExportMarked"));
        assert!(js.contains("__ihuiWorkerWebglExportPatched"));
        assert!(js.contains("__ihuiClientRectsNoisePatched"));
        assert!(js.contains("getBoundingClientRect"));
        assert!(js.contains("getClientRects"));
        let seed = container_fingerprint_seed("c7");
        assert_eq!(seed, container_fingerprint_seed("c7"));
        assert_ne!(seed, container_fingerprint_seed("c8"));
        assert!(js.contains(&format!("const SEED = {seed};")));
    }

    #[test]
    fn container_system_and_webrtc_fingerprint_values_and_script() {
        assert_eq!(
            clean_container_platform("  MacIntel  ").unwrap().as_deref(),
            Some("MacIntel")
        );
        assert_eq!(clean_container_platform("   ").unwrap(), None);
        assert!(clean_container_platform("Linux\nX").is_err());
        assert!(clean_container_platform(&"x".repeat(65)).is_err());

        assert_eq!(
            clean_container_connection_type(" 4g ").unwrap().as_deref(),
            Some("4g")
        );
        assert_eq!(clean_container_connection_type("").unwrap(), None);
        assert!(clean_container_connection_type("5g").is_err());

        assert_eq!(
            clean_container_lan_ip(" 192.168.1.100 ").unwrap().as_deref(),
            Some("192.168.1.100")
        );
        assert_eq!(clean_container_lan_ip("10.8.0.2").unwrap().as_deref(), Some("10.8.0.2"));
        assert_eq!(clean_container_lan_ip("").unwrap(), None);
        assert!(clean_container_lan_ip("8.8.8.8").is_err());
        assert!(clean_container_lan_ip("127.0.0.1").is_err());
        assert!(clean_container_lan_ip("not-an-ip").is_err());
        assert_eq!(
            clean_container_webrtc_public_ip(" 45.77.12.34 ")
                .unwrap()
                .as_deref(),
            Some("45.77.12.34")
        );
        assert_eq!(clean_container_webrtc_public_ip("").unwrap(), None);
        assert!(clean_container_webrtc_public_ip("192.168.1.100").is_err());
        assert!(clean_container_webrtc_public_ip("127.0.0.1").is_err());
        assert!(clean_container_webrtc_public_ip("192.0.2.10").is_err());
        assert!(clean_container_webrtc_public_ip("not-an-ip").is_err());
        assert_eq!(
            clean_container_font_profile(" macos ").unwrap().as_deref(),
            Some("macos")
        );
        assert_eq!(clean_container_font_profile("").unwrap(), None);
        assert!(clean_container_font_profile("linux").is_err());
        assert_eq!(
            clean_container_speech_voices(" macos ").unwrap().as_deref(),
            Some("macos")
        );
        assert_eq!(
            clean_container_speech_voices("silent").unwrap().as_deref(),
            Some("silent")
        );
        assert_eq!(clean_container_speech_voices("").unwrap(), None);
        assert!(clean_container_speech_voices("linux").is_err());
        assert_eq!(
            clean_container_webgpu_profile(" nvidia-rtx3060 ")
                .unwrap()
                .as_deref(),
            Some("nvidia-rtx3060")
        );
        assert_eq!(
            clean_container_webgpu_profile("disabled").unwrap().as_deref(),
            Some("disabled")
        );
        assert_eq!(clean_container_webgpu_profile("").unwrap(), None);
        assert!(clean_container_webgpu_profile("apple-m9").is_err());
        assert_eq!(
            clean_container_keyboard_layout(" de ").unwrap().as_deref(),
            Some("de")
        );
        assert_eq!(clean_container_keyboard_layout("").unwrap(), None);
        assert!(clean_container_keyboard_layout("jp").is_err());
        assert_eq!(
            clean_container_audio_sample_rate(" 44100 ").unwrap(),
            Some(44100)
        );
        assert_eq!(
            clean_container_audio_sample_rate("48000").unwrap(),
            Some(48000)
        );
        assert_eq!(clean_container_audio_sample_rate("").unwrap(), None);
        assert!(clean_container_audio_sample_rate("96000").is_err());
        assert_eq!(
            clean_container_media_codec_profile(" extended ").unwrap().as_deref(),
            Some("extended")
        );
        assert_eq!(clean_container_media_codec_profile("minimal").unwrap().as_deref(), Some("minimal"));
        assert_eq!(clean_container_media_codec_profile("").unwrap(), None);
        assert!(clean_container_media_codec_profile("ultra").is_err());
        assert_eq!(
            clean_container_color_scheme(" dark ").unwrap().as_deref(),
            Some("dark")
        );
        assert_eq!(clean_container_color_scheme("").unwrap(), None);
        assert!(clean_container_color_scheme("auto").is_err());
        assert_eq!(
            clean_container_reduced_motion(" reduce ").unwrap().as_deref(),
            Some("reduce")
        );
        assert_eq!(clean_container_reduced_motion("").unwrap(), None);
        assert!(clean_container_reduced_motion("slow").is_err());
        assert_eq!(
            clean_container_contrast(" more ").unwrap().as_deref(),
            Some("more")
        );
        assert_eq!(clean_container_contrast("").unwrap(), None);
        assert!(clean_container_contrast("high").is_err());
        assert_eq!(
            clean_container_reduced_transparency(" reduce ").unwrap().as_deref(),
            Some("reduce")
        );
        assert_eq!(clean_container_reduced_transparency("").unwrap(), None);
        assert!(clean_container_reduced_transparency("opaque").is_err());
        assert_eq!(
            clean_container_forced_colors(" active ").unwrap().as_deref(),
            Some("active")
        );
        assert_eq!(clean_container_forced_colors("none").unwrap().as_deref(), Some("none"));
        assert_eq!(clean_container_forced_colors("").unwrap(), None);
        assert!(clean_container_forced_colors("dark").is_err());
        assert_eq!(
            clean_container_inverted_colors(" inverted ").unwrap().as_deref(),
            Some("inverted")
        );
        assert_eq!(clean_container_inverted_colors("none").unwrap().as_deref(), Some("none"));
        assert_eq!(clean_container_inverted_colors("").unwrap(), None);
        assert!(clean_container_inverted_colors("invert").is_err());
        assert_eq!(
            clean_container_color_gamut(" p3 ").unwrap().as_deref(),
            Some("p3")
        );
        assert_eq!(
            clean_container_color_gamut("rec2020").unwrap().as_deref(),
            Some("rec2020")
        );
        assert_eq!(clean_container_color_gamut("").unwrap(), None);
        assert!(clean_container_color_gamut("adobergb").is_err());
        assert_eq!(
            clean_container_dynamic_range(" high ").unwrap().as_deref(),
            Some("high")
        );
        assert_eq!(
            clean_container_dynamic_range("standard").unwrap().as_deref(),
            Some("standard")
        );
        assert_eq!(clean_container_dynamic_range("").unwrap(), None);
        assert!(clean_container_dynamic_range("hdr").is_err());
        assert_eq!(
            clean_container_prefers_reduced_data(" reduce ")
                .unwrap()
                .as_deref(),
            Some("reduce")
        );
        assert_eq!(
            clean_container_prefers_reduced_data("no-preference")
                .unwrap()
                .as_deref(),
            Some("no-preference")
        );
        assert_eq!(clean_container_prefers_reduced_data("").unwrap(), None);
        assert!(clean_container_prefers_reduced_data("slow").is_err());
        assert_eq!(
            clean_container_notification_permission(" granted ")
                .unwrap()
                .as_deref(),
            Some("granted")
        );
        assert_eq!(
            clean_container_notification_permission("default").unwrap().as_deref(),
            Some("default")
        );
        assert_eq!(clean_container_notification_permission("").unwrap(), None);
        assert!(clean_container_notification_permission("prompt").is_err());
        assert_eq!(
            clean_container_permission_state(" denied ", "摄像头权限")
                .unwrap()
                .as_deref(),
            Some("denied")
        );
        assert_eq!(
            clean_container_permission_state("", "剪贴板权限").unwrap(),
            None
        );
        assert!(clean_container_permission_state("prompt", "摄像头权限")
            .unwrap_err()
            .contains("摄像头权限"));

        let mut lan_font_only = default_container();
        lan_font_only.lan_ip = Some("192.168.1.100".to_string());
        lan_font_only.font_profile = Some("macos".to_string());
        let lf_js = container_fingerprint_script(&lan_font_only).unwrap();
        assert!(lf_js.contains("const LAN_IP = \"192.168.1.100\";"));
        assert!(lf_js.contains("__ihuiLanIpPatched"));
        assert!(lf_js.contains("RTCPeerConnectionIceEvent"));
        assert!(lf_js.contains("__ihuiFontProfilePatched"));
        assert!(lf_js.contains("queryLocalFonts"));
        assert!(lf_js.contains("Helvetica Neue"));
        assert!(lf_js.contains("__ihuiFontCheckPatched"));
        assert!(lf_js.contains("__ihuiFontLoadPatched"));
        assert!(lf_js.contains("rewriteLocalSources"));
        assert!(lf_js.contains("WrappedFontFace"));
        assert!(lf_js.contains("__ihui_missing_font__"));
        assert!(lf_js.contains("__ihuiCanvasFontPatched"));
        assert!(lf_js.contains("normalizeFont"));
        assert!(lf_js.contains("CanvasRenderingContext2D"));
        assert!(lf_js.contains("__ihuiCssFontSanitizePatched"));
        assert!(lf_js.contains("__ihuiCssDeclarationFontSanitizePatched"));
        assert!(lf_js.contains("rewriteCssLocalFonts"));
        assert!(lf_js.contains("decodeCssFontName"));
        assert!(lf_js.contains("__ihuiCssDeclarationFontSanitizePatched"));

        let mut public_ip_only = default_container();
        public_ip_only.webrtc_public_ip = Some("45.77.12.34".to_string());
        let pub_js = container_fingerprint_script(&public_ip_only).unwrap();
        assert!(pub_js.contains("const LAN_IP = null;"));
        assert!(pub_js.contains("const PUBLIC_IP = \"45.77.12.34\";"));
        assert!(pub_js.contains("__ihuiLanIpPatched"));
        assert!(pub_js.contains("__ihuiWebrtcPublicIpPatched"));
        assert!(pub_js.contains("srflx"));
        assert!(pub_js.contains("relatedAddress"));

        let mut voices_only = default_container();
        voices_only.speech_voices = Some("macos".to_string());
        let voices_js = container_fingerprint_script(&voices_only).unwrap();
        assert!(voices_js.contains("__ihuiSpeechVoicesPatched"));
        assert!(voices_js.contains("speechSynthesis"));
        assert!(voices_js.contains("getVoices"));
        assert!(voices_js.contains("voiceStore = new WeakMap()"));
        assert!(voices_js.contains("ensureVoiceProto"));
        assert!(voices_js.contains("synthProtoOk"));
        assert!(voices_js.contains("__ihuiMarkNative(function () { return list.slice(); }, 'getVoices')"));
        assert!(voices_js.contains("Samantha"));
        assert!(voices_js.contains("Ting-Ting"));
        let mut silent_voices = default_container();
        silent_voices.speech_voices = Some("silent".to_string());
        let silent_js = container_fingerprint_script(&silent_voices).unwrap();
        assert!(silent_js.contains("__ihuiSpeechVoicesPatched"));
        assert!(silent_js.contains("const DEFS = [];"));

        let mut gpu_only = default_container();
        gpu_only.webgpu_profile = Some("nvidia-rtx3060".to_string());
        let gpu_js = container_fingerprint_script(&gpu_only).unwrap();
        assert!(gpu_js.contains("__ihuiWebgpuPatched"));
        assert!(gpu_js.contains("\"vendor\":\"nvidia\""));
        assert!(gpu_js.contains("\"architecture\":\"ampere\""));
        assert!(gpu_js.contains("NVIDIA GeForce RTX 3060"));
        assert!(gpu_js.contains("requestAdapterInfo"));
        assert!(gpu_js.contains("makeFakeAdapter"));
        assert!(gpu_js.contains("makeFakeDevice"));
        assert!(gpu_js.contains("requestDevice"));
        assert!(gpu_js.contains("GPUSupportedLimits"));
        assert!(gpu_js.contains("GPUStub"));
        assert!(gpu_js.contains("wrapAdapterGetter('features', buildFeatures)"));
        assert!(gpu_js.contains("wrapAdapterGetter('limits', buildLimits)"));
        assert!(gpu_js.contains("decorateAdapter"));
        assert!(gpu_js.contains("decorateDevice"));
        assert!(gpu_js.contains("GPUDevice && GPUDevice.prototype"));
        assert!(gpu_js.contains("origDevice"));
        assert!(gpu_js.contains("maxTextureDimension1D: 16384"));
        assert!(gpu_js.contains("maxComputeInvocationsPerWorkgroup: 1024"));
        assert!(!gpu_js.contains("WGL_VENDOR"));
        let mut worker_gl_only = default_container();
        worker_gl_only.webgl_vendor = Some("NVIDIA Corporation".to_string());
        worker_gl_only.webgl_renderer = Some("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)".to_string());
        let worker_gl_js = container_fingerprint_script(&worker_gl_only).unwrap();
        assert!(worker_gl_js.contains("__ihuiWorkerGlVendorPatched"));
        assert!(worker_gl_js.contains("WGL_VENDOR"));
        assert!(worker_gl_js.contains("def('vendor'"));
        assert!(worker_gl_js.contains("productSub"));
        assert!(!worker_gl_js.contains("__WVENDOR__"));
        assert!(!worker_gl_js.contains("__WRENDERER__"));
        let mut gpu_off = default_container();
        gpu_off.webgpu_profile = Some("disabled".to_string());
        let gpu_off_js = container_fingerprint_script(&gpu_off).unwrap();
        assert!(gpu_off_js.contains("__ihuiWebgpuPatched"));
        assert!(gpu_off_js.contains("Navigator.prototype, 'gpu'"));
        assert!(gpu_off_js.contains("typeof WorkerNavigator !== 'undefined'"));
        assert!(gpu_off_js.contains("self.navigator, 'gpu'") || gpu_off_js.contains("WorkerNavigator.prototype") );
        assert_eq!(gpu_off_js.matches("__ihuiWebgpuPatched").count(), 2);
        assert!(gpu_js.contains("self.navigator"));
        assert!(gpu_js.contains("WorkerNavigator"));
        assert_eq!(gpu_js.matches("__ihuiWebgpuPatched").count(), 2);
        assert!(!gpu_js.contains("__TARGET_"));
        assert!(!gpu_js.contains("__PRESET__"));
        assert!(!gpu_js.contains("__WWEBGPU_PATCH__"));

        let mut keyboard_only = default_container();
        keyboard_only.keyboard_layout = Some("de".to_string());
        let keyboard_js = container_fingerprint_script(&keyboard_only).unwrap();
        assert!(keyboard_js.contains("__ihuiKeyboardLayoutPatched"));
        assert!(keyboard_js.contains("\"KeyY\":\"z\""));
        assert!(keyboard_js.contains("getLayoutMap"));
        assert!(keyboard_js.contains("Keyboard.prototype"));

        let mut quota_only = default_container();
        quota_only.storage_quota_mb = Some(1024);
        let quota_js = container_fingerprint_script(&quota_only).unwrap();
        assert!(quota_js.contains("const QUOTA = 1073741824"));
        assert!(quota_js.contains("__ihuiStorageQuotaPatched"));
        assert!(quota_js.contains("__ihuiMarkNative(wrapped, 'estimate');"));
        assert!(quota_js.contains("__ihuiMarkNative(wrappedEst, 'estimate');"));
        assert!(!quota_js.contains("Function.prototype.toString.bind(orig"));
        assert!(quota_js.contains("StorageManager"));
        assert!(quota_js.contains("estimate"));
        assert!(quota_js.contains("WORKER_QUOTA"));
        assert!(quota_js.contains("__ihuiWorkerStoragePatched"));
        assert!(!quota_js.contains("__QUOTA__"));
        assert!(!quota_js.contains("__WQUOTA__"));
        let mut codec_worker_only = default_container();
        codec_worker_only.media_codec_profile = Some("extended".to_string());
        let codec_worker_js = container_fingerprint_script(&codec_worker_only).unwrap();
        assert!(codec_worker_js.contains("WORKER_MEDIA"));
        assert!(codec_worker_js.contains("wrapInfo('decodingInfo')"));
        assert!(codec_worker_js.contains("wrapInfo('encodingInfo')"));
        assert!(codec_worker_js.contains("supportCodec"));
        assert!(codec_worker_js.contains("VideoDecoder"));
        assert!(codec_worker_js.contains("AudioDecoder"));
        assert!(codec_worker_js.contains("VideoEncoder"));
        assert!(codec_worker_js.contains("AudioEncoder"));
        assert!(codec_worker_js.contains("isConfigSupported"));
        assert!(codec_worker_js.contains("ImageDecoder"));
        assert!(codec_worker_js.contains("supportImage"));
        assert!(codec_worker_js.contains("const PROFILE = \"extended\""));
        assert!(!codec_worker_js.contains("__WMEDIA__"));
        assert!(!codec_worker_js.contains("__MEDIA_SUPPORT__"));

        let mut codec_only = default_container();
        codec_only.media_codec_profile = Some("extended".to_string());
        let codec_js = container_fingerprint_script(&codec_only).unwrap();
        assert!(codec_js.contains("__ihuiMediaCodecPatched"));
        assert!(codec_js.contains("const PROFILE = 'extended'"));
        assert!(codec_js.contains("canPlayType"));
        assert!(codec_js.contains("isTypeSupported"));
        assert!(codec_js.contains("MediaRecorder"));
        assert!(codec_js.contains("encodingInfo"));
        assert!(codec_js.contains("decodingInfo"));
        assert!(codec_js.contains("supportCodec"));
        assert!(codec_js.contains("VideoDecoder"));
        assert!(codec_js.contains("AudioDecoder"));
        assert!(codec_js.contains("VideoEncoder"));
        assert!(codec_js.contains("AudioEncoder"));
        assert!(codec_js.contains("isConfigSupported"));
        assert!(codec_js.contains("supportRtpCodec"));
        assert!(codec_js.contains("supportImage"));
        assert!(codec_js.contains("ImageDecoder"));
        assert!(codec_js.contains("image\\/avif"));
        assert!(codec_js.contains("RTCRtpSender"));
        assert!(codec_js.contains("RTCRtpReceiver"));
        assert!(codec_js.contains("getCapabilities"));
        assert!(codec_js.contains("video\\/vp[89]"));
        assert!(codec_js.contains("MediaCapabilities") == false || codec_js.contains("mediaCapabilities"));
        assert!(codec_js.contains("__ihuiMediaCodecPatched"));
        assert!(!codec_js.contains("__SUPPORT__"));
        assert!(codec_js.contains("const PROFILE = \"extended\""));

        let mut audio_rate_only = default_container();
        audio_rate_only.audio_sample_rate = Some(44100);
        let audio_rate_js = container_fingerprint_script(&audio_rate_only).unwrap();
        assert!(audio_rate_js.contains("const RATE = 44100"));
        assert!(audio_rate_js.contains("__ihuiAudioHardwarePatched"));
        assert!(audio_rate_js.contains("BaseAudioContext"));
        assert!(audio_rate_js.contains("AudioBuffer"));
        assert!(audio_rate_js.contains("OfflineAudioContext"));
        assert!(audio_rate_js.contains("baseLatency"));
        assert!(audio_rate_js.contains("outputLatency"));
        assert!(!audio_rate_js.contains("__RATE__"));

        let mut prefs_only = default_container();
        prefs_only.color_scheme = Some("dark".to_string());
        prefs_only.reduced_motion = Some("reduce".to_string());
        prefs_only.contrast = Some("more".to_string());
        prefs_only.reduced_transparency = Some("reduce".to_string());
        prefs_only.forced_colors = Some("active".to_string());
        prefs_only.inverted_colors = Some("inverted".to_string());
        prefs_only.color_gamut = Some("p3".to_string());
        prefs_only.dynamic_range = Some("high".to_string());
        prefs_only.prefers_reduced_data = Some("reduce".to_string());
        let prefs_js = container_fingerprint_script(&prefs_only).unwrap();
        assert!(prefs_js.contains("COLOR_SCHEME = \"dark\""));
        assert!(prefs_js.contains("REDUCED_MOTION = \"reduce\""));
        assert!(prefs_js.contains("CONTRAST = \"more\""));
        assert!(prefs_js.contains("REDUCED_TRANSPARENCY = \"reduce\""));
        assert!(prefs_js.contains("FORCED_COLORS = \"active\""));
        assert!(prefs_js.contains("INVERTED_COLORS = \"inverted\""));
        assert!(prefs_js.contains("const HAS_SCREEN = false;"));
        assert!(prefs_js.contains("COLOR_GAMUT = \"p3\""));
        assert!(prefs_js.contains("DYNAMIC_RANGE = \"high\""));
        assert!(prefs_js.contains("PREFERS_REDUCED_DATA = \"reduce\""));
        assert!(prefs_js.contains("prefers-color-scheme"));
        assert!(prefs_js.contains("prefers-reduced-motion"));
        assert!(prefs_js.contains("prefers-contrast"));
        assert!(prefs_js.contains("prefers-reduced-transparency"));
        assert!(prefs_js.contains("forced-colors"));
        assert!(prefs_js.contains("inverted-colors"));
        assert!(prefs_js.contains("color-gamut"));
        assert!(prefs_js.contains("dynamic-range"));
        assert!(prefs_js.contains("prefers-reduced-data"));
        assert!(!prefs_js.contains("__COLOR_SCHEME__"));
        assert!(!prefs_js.contains("__REDUCED_TRANSPARENCY__"));
        assert!(!prefs_js.contains("__COLOR_GAMUT__"));
        assert!(!prefs_js.contains("__DYNAMIC_RANGE__"));
        assert!(!prefs_js.contains("__PREFERS_REDUCED_DATA__"));

        let mut notif_only = default_container();
        notif_only.notification_permission = Some("granted".to_string());
        let notif_js = container_fingerprint_script(&notif_only).unwrap();
        assert!(notif_js.contains("__ihuiPermissionsPatched"));
        assert!(notif_js.contains("__ihuiNotificationPermissionPatched"));
        assert!(notif_js.contains("\"notifications\":\"granted\""));
        assert!(notif_js.contains("const NOTIF ="));
        assert!(notif_js.contains("requestPermission"));
        assert!(notif_js.contains("Permissions.prototype"));
        assert!(notif_js.contains("notifications"));

        let mut perm_only = default_container();
        perm_only.camera_permission = Some("granted".to_string());
        perm_only.microphone_permission = Some("denied".to_string());
        perm_only.clipboard_permission = Some("default".to_string());
        let perm_js = container_fingerprint_script(&perm_only).unwrap();
        assert!(perm_js.contains("__ihuiPermissionsPatched"));
        assert!(perm_js.contains("\"camera\":\"granted\""));
        assert!(perm_js.contains("\"microphone\":\"denied\""));
        assert!(perm_js.contains("\"clipboard-read\":\"default\""));
        assert!(perm_js.contains("\"clipboard-write\":\"default\""));
        assert!(!perm_js.contains("\"notifications\":\""));

        let mut orientation_only = default_container();
        orientation_only.screen_width = Some(1080);
        orientation_only.screen_height = Some(1920);
        let orientation_js = container_fingerprint_script(&orientation_only).unwrap();
        assert!(orientation_js.contains("return h > w ? 'portrait-primary' : 'landscape-primary';"));
        assert!(orientation_js.contains("defGet(ScreenOrientation.prototype, 'type', screenOrientationType)"));
        assert!(orientation_js.contains("const screenOrientationType = function ()"));
        assert!(orientation_js.contains("const screenOrientationAngle = function ()"));
        assert!(orientation_js.contains("defGet(ScreenOrientation.prototype, 'angle', screenOrientationAngle)"));
        assert!(orientation_js.contains("defGet(window, 'orientation', screenOrientationAngle)"));
        assert!(orientation_js.contains("def(Screen.prototype, 'availLeft', 0)"));
        assert!(orientation_js.contains("def(screen, 'availTop', 0)"));
        assert!(orientation_js.contains("ScreenOrientation.prototype"));
        assert!(orientation_js.contains("__ihuiScreenPatched"));
        assert!(orientation_js.contains("const nativeRootDims = (function ()"));
        assert!(orientation_js.contains("const topViewport = function ()"));
        assert!(orientation_js.contains("const vp = topViewport();"));
        assert!(orientation_js.contains("const iw = topViewport()[0];"));
        assert!(orientation_js.contains("const ih = topViewport()[1];"));
        assert!(orientation_js.contains("defGet(window, 'outerWidth', outerW)"));
        assert!(orientation_js.contains("defGet(window, 'outerHeight', outerH)"));
        assert!(orientation_js.contains("defGet(Window.prototype, 'outerWidth', outerW)"));
        assert!(orientation_js.contains("defGet(window, 'screenX', function () { return 0; })"));
        assert!(orientation_js.contains("defGet(window, 'screenLeft', function () { return 0; })"));
        assert!(orientation_js.contains("const nativeMM = window.matchMedia.bind(window);"));
        assert!(orientation_js.contains("device-width"));
        assert!(orientation_js.contains("-webkit-device-pixel-ratio"));
        assert!(orientation_js.contains("window.matchMedia = patchedMM"));
        assert!(orientation_js.contains("const TOUCH = null, MOBILE = false;"));
        assert!(orientation_js.contains("f === 'pointer' || f === 'any-pointer'"));
        assert!(orientation_js.contains("f === 'hover' || f === 'any-hover'"));

        let mut net_only = default_container();
        net_only.connection_type = Some("3g".to_string());
        let net_js = container_fingerprint_script(&net_only).unwrap();
        assert!(net_js.contains("__ihuiConnectionPatched"));
        assert!(net_js.contains("connProto = NetworkInformation.prototype"));
        assert!(net_js.contains("if (!onProto || mismatch)"));
        assert!(net_js.contains("if (!onNavProto || navMismatch)"));
        assert!(net_js.contains("wn[key] !== value"));
        let mut sens = default_container();
        sens.disable_sensors = Some(true);
        let sens_js = container_fingerprint_script(&sens).unwrap();
        assert!(sens_js.contains("if (!onProto || navigator[name] !== undefined)"));
        assert!(net_js.contains("def('effectiveType', \"3g\")"));
        assert!(net_js.contains("def('rtt', 300)"));
        assert!(net_js.contains("def('downlink', 1.5)"));
        assert!(net_js.contains("def('saveData', false)"));
        assert!(net_js.contains("Navigator.prototype, 'connection'"));
        assert!(net_js.contains("WORKER_CONN"));
        assert!(net_js.contains("def('appVersion', WORKER_UA.replace"));
        assert!(net_js.contains("effectiveType: WORKER_CONN.effectiveType"));
        assert!(net_js.contains("\"effectiveType\":\"3g\""));
        assert!(net_js.contains("\"rtt\":300"));
        assert!(!net_js.contains("__WCONN__"));
        assert!(!net_js.contains("PLATFORM_OVERRIDE"));

        let mut spec = default_container();
        spec.disable_web_rtc = Some(false);
        assert!(container_fingerprint_script(&spec).is_none());

        spec.platform = Some("MacIntel".to_string());
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const PLATFORM_OVERRIDE = \"MacIntel\";"));
        assert!(js.contains("Navigator.prototype, 'platform'"));
        assert!(js.contains("userAgentData"));
        assert!(js.contains("getHighEntropyValues"));
        assert!(js.contains("__ihuiUaBrandPatched"));
        assert!(js.contains("brandsValue"));
        assert!(js.contains("NativeUAData && NativeUAData.prototype"));
        assert!(js.contains("Object.create(uaProto)"));
        assert!(js.contains("__ihuiMarkNative(high, 'getHighEntropyValues')"));
        assert!(js.contains("delete window.NavigatorUAData"));
        assert!(js.contains("nativeWorkerUAData"));
        assert!(js.contains("delete self.NavigatorUAData"));
        assert!(js.contains("productSub"));
        assert!(js.contains("delete window.chrome"));
        assert!(js.contains("Object.defineProperty(window, 'chrome'"));
        assert!(js.contains("oscpu"));
        assert!(js.contains("buildID"));
        assert!(js.contains("platformVersion"));
        assert!(js.contains("vals[k]"));
        assert!(js.contains("Object.prototype.hasOwnProperty.call(vals, k)"));
        assert!(!js.contains("delete window.RTCPeerConnection"));

        let mut ua_only = default_container();
        ua_only.user_agent = Some(
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string(),
        );
        let ua_js = container_fingerprint_script(&ua_only).unwrap();
        assert!(ua_js.contains("const PLATFORM_OVERRIDE = null;"));
        assert!(ua_js.contains("userAgentData"));
        assert!(ua_js.contains("formFactors: mobile ? ['Mobile'] : ['Desktop']"));

        let mut webrtc_only = default_container();
        webrtc_only.disable_web_rtc = Some(true);
        let rtc_js = container_fingerprint_script(&webrtc_only).unwrap();
        assert!(rtc_js.contains("delete window.RTCPeerConnection"));
        assert!(rtc_js.contains("delete window.webkitRTCPeerConnection"));
        assert!(!rtc_js.contains("PLATFORM_OVERRIDE"));
    }

    #[test]
    fn container_device_browser_fingerprint_values_and_script() {
        assert_eq!(clean_container_touch_points(" 5 ").unwrap(), Some(5));
        assert_eq!(clean_container_touch_points("0").unwrap(), Some(0));
        assert_eq!(clean_container_touch_points("").unwrap(), None);
        assert!(clean_container_touch_points("11").is_err());
        assert!(clean_container_touch_points("-1").is_err());

        assert_eq!(clean_container_do_not_track(" 1 ").unwrap().as_deref(), Some("1"));
        assert_eq!(clean_container_do_not_track("0").unwrap().as_deref(), Some("0"));
        assert_eq!(clean_container_do_not_track("").unwrap(), None);
        assert!(clean_container_do_not_track("yes").is_err());

        assert_eq!(clean_container_plugins_mode(" PDF ").unwrap().as_deref(), Some("pdf"));
        assert_eq!(clean_container_plugins_mode("none").unwrap().as_deref(), Some("none"));
        assert_eq!(clean_container_plugins_mode("").unwrap(), None);
        assert!(clean_container_plugins_mode("flash").is_err());

        assert_eq!(clean_container_media_count(" 2 ", "摄像头数量").unwrap(), Some(2));
        assert_eq!(clean_container_media_count("0", "麦克风数量").unwrap(), Some(0));
        assert_eq!(clean_container_media_count("", "扬声器数量").unwrap(), None);
        assert!(clean_container_media_count("9", "摄像头数量").is_err());

        let mut spec = default_container();
        spec.id = "c9".to_string();
        spec.max_touch_points = Some(5);
        spec.do_not_track = Some("1".to_string());
        spec.plugins_mode = Some("pdf".to_string());
        spec.camera_count = Some(2);
        spec.microphone_count = Some(0);
        spec.speaker_count = Some(1);
        spec.camera_permission = Some("granted".to_string());
        spec.microphone_permission = Some("denied".to_string());
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const TOUCH = 5, DNT = \"1\", PLUGINS = \"pdf\";"));
        assert!(js.contains("const CAMERAS = 2, MICS = 0, SPEAKERS = 1"));
        assert!(js.contains("CAM_PERM = \"granted\", MIC_PERM = \"denied\""));
        assert!(js.contains("'maxTouchPoints'"));
        assert!(js.contains("__ihuiDevicePatched"));
        assert!(js.contains("ontouchstart"));
        assert!(js.contains("ontouchcancel"));
        assert!(js.contains("TouchEventCtor"));
        assert!(js.contains("'doNotTrack'"));
        assert!(js.contains("'plugins'"));
        assert!(js.contains("'mimeTypes'"));
        assert!(js.contains("'pdfViewerEnabled'"));
        assert!(js.contains("Microsoft Edge PDF Viewer"));
        assert!(js.contains("enumerateDevices"));
        assert!(js.contains("__ihuiMediaPatched"));
        assert!(js.contains("__ihuiMediaDeviceInfoPatched"));
        assert!(js.contains("const mdiProto = (window.MediaDeviceInfo && window.MediaDeviceInfo.prototype) ? window.MediaDeviceInfo.prototype : null;"));
        assert!(js.contains("const mdiStore = new WeakMap();"));
        assert!(js.contains("const item = Object.create(mdiProto);"));
        assert!(js.contains("mdiStore.set(item, values);"));
        assert!(js.contains("Object.defineProperty(mdiProto, field,"));
        assert!(js.contains("Object.defineProperty(mdiProto, 'toJSON', { value: toJSON, writable: true, configurable: true });"));
        assert!(js.contains("Object.defineProperty(target, 'enumerateDevices'"));
        assert!(js.contains("devicesProtoPatched = patchDevices(MediaDevices.prototype)"));
        assert!(js.contains("__ihuiPluginObjectsPatched"));
        assert!(js.contains("const mimeStore = new WeakMap();"));
        assert!(js.contains("const pluginStore = new WeakMap();"));
        assert!(js.contains("const pluginArrayStore = new WeakMap();"));
        assert!(js.contains("const mimeArrayStore = new WeakMap();"));
        assert!(js.contains("Object.defineProperty(pluginProto, field, { get: getter"));
        assert!(js.contains("Object.defineProperty(pluginArrayProto, key, { value: method"));
        assert!(js.contains("const mime = Object.create(mimeProto);"));
        assert!(js.contains("const plugin = pluginProto ? Object.create(pluginProto)"));
        assert!(js.contains("const pluginList = pluginArrayProto ? Object.create(pluginArrayProto) : {};"));
        assert!(js.contains("const mimeList = mimeArrayProto ? Object.create(mimeArrayProto) : {};"));
        assert!(js.contains("if (pluginArrayProto) pluginArrayStore.set(pluginList, { plugins: plugins });"));
        assert!(js.contains("patchUserMedia"));
        assert!(js.contains("__ihuiMediaStreamTrackPatched"));
        assert!(js.contains("const fakeTrackStore = new WeakMap();"));
        assert!(js.contains("Object.setPrototypeOf(track, trackProto)"));
        assert!(js.contains("Object.defineProperty(trackProto, 'label', { get: labelGetter"));
        assert!(js.contains("Object.defineProperty(trackProto, 'getSettings', { value: patchedGetSettings"));
        assert!(js.contains("Object.defineProperty(trackProto, 'getCapabilities', { value: patchedGetCapabilities"));
        assert!(js.contains("Object.defineProperty(trackProto, 'stop', { value: patchedStop"));
        assert!(js.contains("Object.defineProperty(target, 'getUserMedia', { value: patchedGum"));
        assert!(js.contains("gumProtoPatched = patchUserMedia(MediaDevices.prototype)"));
        assert!(js.contains("if (!gumProtoPatched)"));
        assert!(!js.contains("Object.defineProperty(track, 'label'"));
        assert!(!js.contains("Object.defineProperty(track, 'getSettings'"));
        assert!(!js.contains("Object.defineProperty(track, 'stop'"));
        assert!(js.contains("makeSyntheticStream"));
        assert!(js.contains("captureStream"));
        assert!(js.contains("NotAllowedError"));
        assert!(js.contains("NotFoundError"));
        assert!(js.contains("deviceLabel"));
        assert!(js.contains("HD Webcam"));
        assert!(js.contains("Internal Microphone"));
        let seed = container_fingerprint_seed("c9");
        assert!(js.contains(&format!("SEED = {seed}")));
        assert!(js.contains("const TOUCH = 5, MOBILE = false;"));
        assert!(js.contains("any-pointer"));

        let mut mobile_touch = default_container();
        mobile_touch.max_touch_points = Some(5);
        mobile_touch.user_agent = Some("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36".to_string());
        let mobile_js = container_fingerprint_script(&mobile_touch).unwrap();
        assert!(mobile_js.contains("const TOUCH = 5, MOBILE = true;"));
        assert!(mobile_js.contains("return v === 'coarse';"));
        assert!(mobile_js.contains("return v === 'none';"));

        let mut only_off = default_container();
        only_off.do_not_track = Some("0".to_string());
        let off_js = container_fingerprint_script(&only_off).unwrap();
        assert!(off_js.contains("DNT = \"0\""));
        assert!(off_js.contains("PLUGINS = null"));
        assert!(off_js.contains("CAMERAS = null, MICS = null, SPEAKERS = null"));

        let mut only_empty_plugin = default_container();
        only_empty_plugin.plugins_mode = Some("none".to_string());
        let none_js = container_fingerprint_script(&only_empty_plugin).unwrap();
        assert!(none_js.contains("PLUGINS = \"none\""));
        assert!(none_js.contains("PLUGINS === 'pdf'"));

        let mut perm_only = default_container();
        perm_only.camera_permission = Some("denied".to_string());
        let perm_js = container_fingerprint_script(&perm_only).unwrap();
        assert!(perm_js.contains("CAMERAS = null, MICS = null, SPEAKERS = null"));
        assert!(perm_js.contains("CAM_PERM = \"denied\", MIC_PERM = null"));
        assert!(perm_js.contains("patchUserMedia"));
        assert!(perm_js.contains("NotAllowedError"));
    }

    #[test]
    fn container_location_status_fingerprint_values_and_script() {
        assert_eq!(clean_container_geo_latitude(" 39.9042 ").unwrap(), Some(39.9042));
        assert_eq!(clean_container_geo_latitude("-90").unwrap(), Some(-90.0));
        assert_eq!(clean_container_geo_latitude("").unwrap(), None);
        assert!(clean_container_geo_latitude("90.1").is_err());
        assert!(clean_container_geo_latitude("abc").is_err());

        assert_eq!(clean_container_geo_longitude(" 116.4074 ").unwrap(), Some(116.4074));
        assert_eq!(clean_container_geo_longitude("180").unwrap(), Some(180.0));
        assert_eq!(clean_container_geo_longitude("").unwrap(), None);
        assert!(clean_container_geo_longitude("-180.1").is_err());

        assert_eq!(clean_container_geo_accuracy(" 50 ").unwrap(), Some(50));
        assert_eq!(clean_container_geo_accuracy("").unwrap(), None);
        assert!(clean_container_geo_accuracy("0").is_err());
        assert!(clean_container_geo_accuracy("100001").is_err());

        assert_eq!(clean_container_battery_level(" 73 ").unwrap(), Some(73));
        assert_eq!(clean_container_battery_level("0").unwrap(), Some(0));
        assert_eq!(clean_container_battery_level("100").unwrap(), Some(100));
        assert_eq!(clean_container_battery_level("").unwrap(), None);
        assert!(clean_container_battery_level("101").is_err());

        let mut spec = default_container();
        spec.id = "g1".to_string();
        spec.geo_latitude = Some(39.9042);
        spec.geo_longitude = Some(116.4074);
        spec.geo_accuracy = Some(25);
        spec.battery_level = Some(73);
        spec.battery_charging = Some(true);
        spec.disable_sensors = Some(true);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const LAT = 39.9042, LON = 116.4074, ACC = 25;"));
        assert!(js.contains("const BATT_LEVEL = 73, BATT_CHARGING = true;"));
        assert!(js.contains("const DISABLE_SENSORS = true;"));
        assert!(js.contains("getCurrentPosition"));
        assert!(js.contains("watchPosition"));
        assert!(js.contains("clearWatch"));
        assert!(js.contains("'geolocation'"));
        assert!(js.contains("'Geolocation'"));
        assert!(js.contains("__ihuiPermissionStatusPatched"));
        assert!(js.contains("const statusProto = (window.PermissionStatus && window.PermissionStatus.prototype) ? window.PermissionStatus.prototype : null;"));
        assert!(js.contains("statusStore.set(status, { name: name, state: state });"));
        assert!(js.contains("__ihuiGeoCoordsPatched"));
        assert!(js.contains("__ihuiGeoPositionPatched"));
        assert!(js.contains("__ihuiGeolocationPatched"));
        assert!(js.contains("const coordsProto = (window.GeolocationCoordinates && window.GeolocationCoordinates.prototype) ? window.GeolocationCoordinates.prototype : null;"));
        assert!(js.contains("const positionProto = (window.GeolocationPosition && window.GeolocationPosition.prototype) ? window.GeolocationPosition.prototype : null;"));
        assert!(js.contains("const geoProto = (window.Geolocation && window.Geolocation.prototype) ? window.Geolocation.prototype : null;"));
        assert!(js.contains("coordsStore.set(coords, coordValues);"));
        assert!(js.contains("positionStore.set(position, { coords: coords, timestamp: timestamp });"));
        assert!(js.contains("geoStore.set(geo, geoMethods);"));
        assert!(js.contains("getBattery"));
        assert!(js.contains("'BatteryManager'"));
        assert!(js.contains("__ihuiBatteryPatched"));
        assert!(js.contains("const batteryStore = new WeakMap();"));
        assert!(js.contains("const batteryState = new WeakMap();"));
        assert!(js.contains("const batteryProto = (window.BatteryManager && window.BatteryManager.prototype) ? window.BatteryManager.prototype : null;"));
        assert!(js.contains("Object.setPrototypeOf(manager, batteryProto)"));
        assert!(js.contains("batteryHandlerKeys"));
        assert!(js.contains("const getBattery = __ihuiMarkNative(function () { return Promise.resolve(manager); }, 'getBattery');"));
        assert!(js.contains("Object.defineProperty(batteryProto, key, {"));
        assert!(js.contains("__ihuiSensorBlocked"));
        assert!(js.contains("deviceorientation"));
        assert!(js.contains("DeviceMotionEvent"));

        let mut coords_only = default_container();
        coords_only.geo_latitude = Some(-33.8688);
        coords_only.geo_longitude = Some(151.2093);
        let coords_js = container_fingerprint_script(&coords_only).unwrap();
        assert!(coords_js.contains("const LAT = -33.8688, LON = 151.2093, ACC = 50;"));
        assert!(coords_js.contains("const BATT_LEVEL = null, BATT_CHARGING = true;"));
        assert!(coords_js.contains("getCurrentPosition"));

        let mut battery_only = default_container();
        battery_only.battery_level = Some(15);
        battery_only.battery_charging = Some(false);
        let battery_js = container_fingerprint_script(&battery_only).unwrap();
        assert!(battery_js.contains("const LAT = null, LON = null, ACC = 50;"));
        assert!(battery_js.contains("const BATT_LEVEL = 15, BATT_CHARGING = false;"));
        assert!(battery_js.contains("getBattery"));
        assert!(battery_js.contains("const DISABLE_SENSORS = false;"));
        assert!(battery_js.contains("if (LAT !== null && LON !== null)"));

        let mut sensors_only = default_container();
        sensors_only.disable_sensors = Some(true);
        let sensors_js = container_fingerprint_script(&sensors_only).unwrap();
        assert!(sensors_js.contains("const DISABLE_SENSORS = true;"));
        assert!(sensors_js.contains("__ihuiSensorBlocked"));

        let mut accuracy_only = default_container();
        accuracy_only.geo_accuracy = Some(30);
        assert!(container_fingerprint_script(&accuracy_only).is_none());
    }

    #[test]
    fn container_timezone_all_frame_script_keeps_native_match_guard() {
        let mut spec = default_container();
        spec.timezone = Some("Asia/Tokyo".to_string());
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("__ihuiTzPatched"));
        assert!(js.contains("Intl.DateTimeFormat().resolvedOptions().timeZone === TZ"));
        assert!(js.contains("const TZ = \"Asia/Tokyo\""));
        assert!(js.contains("PatchedDTF"));
        assert!(js.contains("Date.prototype, 'getTimezoneOffset'"));
        assert!(js.contains("WORKER_TZ_PATCH"));
        assert!(!js.contains("__TZ__"));
        assert!(!js.contains("__WORKER_TZ_PATCH__"));
        let mut with_locale = spec.clone();
        with_locale.locale = Some("ja-JP".to_string());
        let tz_js = container_fingerprint_script(&with_locale).unwrap();
        assert!(tz_js.contains("const TZ = \"Asia/Tokyo\", LOCALE = \"ja-JP\""));
        assert!(tz_js.contains("Asia/Tokyo"));
        assert!(tz_js.contains("__ihuiLocalePatched"));
        assert!(tz_js.contains("const TARGET = \"ja-JP\""));
        assert!(tz_js.contains("Intl.DateTimeFormat().resolvedOptions().locale"));
        assert!(tz_js.contains("copy.locale = TARGET"));
        assert!(tz_js.contains("hour: 'numeric', minute: 'numeric', second: 'numeric'"));
        assert!(!tz_js.contains("__WORKER_LOCALE_PATCH__"));
        assert!(!tz_js.contains("__LOC_GLOBAL__"));
        assert!(!tz_js.contains("__LOCALE__"));
    }

    #[test]
    fn container_fingerprint_native_mask_wraps_main_and_worker() {
        let mut spec = default_container();
        spec.locale = Some("ja-JP".to_string());
        spec.timezone = Some("Asia/Tokyo".to_string());
        spec.canvas_noise = Some(true);
        spec.audio_sample_rate = Some(44100);
        spec.webgl_vendor = Some("Google Inc.".to_string());
        spec.webgl_renderer = Some("ANGLE (NVIDIA)".to_string());
        spec.speech_voices = Some("windows".to_string());
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const __ihuiNativeNames = new WeakMap()"));
        assert!(js.contains("const __ihuiMaskedToString = function ()"));
        assert!(js.contains("if (typeof nm === 'string') return 'function ' + nm + '() { [native code] }';"));
        assert!(js.contains("Object.defineProperty = __ihuiOrigDefineProperty"));
        assert!(js.contains("__ihuiOrigDefineProperty(fn, 'name', { value: name, configurable: true })"));
        assert!(js.contains("const __ihuiOrigToString"));
        assert!(js.contains("proto.toDataURL = __ihuiMarkNative(function ()"));
        assert!(js.contains("proto.measureText = __ihuiMarkNative(function (text)"));
        assert!(js.contains("proto.getParameter = __ihuiMarkNative(function (param)"));
        assert!(js.contains("self.fetch = __ihuiMarkNative(function (input, init)"));
        assert!(js.contains("ocp.convertToBlob = __ihuiMarkNative(function ()"));
        assert!(!js.contains("__NATIVE_MASK_SETUP__"));
    }

    #[test]
    fn container_media_features_match_display_preferences_and_state_overrides() {
        let mut spec = default_container();
        assert!(container_media_cdp_call_merged(&spec, None).is_none());
        spec.color_scheme = Some("dark".to_string());
        spec.reduced_motion = Some("reduce".to_string());
        spec.contrast = Some("more".to_string());
        spec.reduced_transparency = Some("reduce".to_string());
        spec.forced_colors = Some("active".to_string());
        spec.inverted_colors = Some("inverted".to_string());
        spec.color_gamut = Some("p3".to_string());
        spec.dynamic_range = Some("high".to_string());
        spec.prefers_reduced_data = Some("reduce".to_string());
        let call = container_media_cdp_call_merged(&spec, None).expect("media call");
        assert_eq!(call.0, "Emulation.setEmulatedMedia");
        let payload: Value = serde_json::from_str(&call.1).unwrap();
        let features = payload.get("features").and_then(Value::as_array).unwrap();
        let find = |name: &str| {
            features
                .iter()
                .find(|f| f.get("name").and_then(Value::as_str) == Some(name))
                .and_then(|f| f.get("value").and_then(Value::as_str))
        };
        assert_eq!(find("prefers-color-scheme"), Some("dark"));
        assert_eq!(find("prefers-reduced-motion"), Some("reduce"));
        assert_eq!(find("prefers-contrast"), Some("more"));
        assert_eq!(find("prefers-reduced-transparency"), Some("reduce"));
        assert_eq!(find("forced-colors"), Some("active"));
        assert_eq!(find("inverted-colors"), Some("inverted"));
        assert_eq!(find("color-gamut"), Some("p3"));
        assert_eq!(find("dynamic-range"), Some("high"));
        assert_eq!(find("prefers-reduced-data"), Some("reduce"));
        let state = DockEmulationState {
            color_scheme: Some("light".to_string()),
            reduced_motion: Some("no-preference".to_string()),
            prefers_contrast: Some("less".to_string()),
            forced_colors: Some("none".to_string()),
            ..Default::default()
        };
        let merged = container_media_cdp_call_merged(&spec, Some(&state)).expect("merged");
        let payload2: Value = serde_json::from_str(&merged.1).unwrap();
        let features2 = payload2.get("features").and_then(Value::as_array).unwrap();
        let find2 = |name: &str| {
            features2
                .iter()
                .find(|f| f.get("name").and_then(Value::as_str) == Some(name))
                .and_then(|f| f.get("value").and_then(Value::as_str))
        };
        assert_eq!(find2("prefers-color-scheme"), Some("light"));
        assert_eq!(find2("prefers-reduced-motion"), Some("no-preference"));
        assert_eq!(find2("prefers-contrast"), Some("less"));
        assert_eq!(find2("forced-colors"), Some("none"));
        assert_eq!(find2("prefers-reduced-data"), Some("reduce"));
    }

    #[test]
    fn container_emulation_calls_cover_timezone_and_locale() {
        let mut spec = default_container();
        assert!(container_emulation_cdp_calls(&spec).is_empty());
        spec.timezone = Some("Asia/Shanghai".to_string());
        spec.locale = Some("zh-CN".to_string());
        let calls = container_emulation_cdp_calls(&spec);
        assert_eq!(calls.len(), 2);
        assert_eq!(calls[0].0, "Emulation.setTimezoneOverride");
        let tz: Value = serde_json::from_str(&calls[0].1).unwrap();
        assert_eq!(tz.get("timezoneId").and_then(Value::as_str), Some("Asia/Shanghai"));
        assert_eq!(calls[1].0, "Emulation.setLocaleOverride");
        let loc: Value = serde_json::from_str(&calls[1].1).unwrap();
        assert_eq!(loc.get("locale").and_then(Value::as_str), Some("zh-CN"));
    }

    #[test]
    fn container_screen_cdp_override_aligns_css_media_without_changing_viewport() {
        let mut spec = default_container();
        assert!(container_screen_cdp_call(&spec).is_none());

        spec.device_pixel_ratio = Some(1.75);
        spec.screen_width = Some(1440);
        spec.screen_height = Some(900);
        let call = container_screen_cdp_call(&spec).expect("screen call");
        assert_eq!(call.0, "Emulation.setDeviceMetricsOverride");
        let payload: Value = serde_json::from_str(&call.1).unwrap();
        assert_eq!(payload.get("width").and_then(Value::as_u64), Some(0));
        assert_eq!(payload.get("height").and_then(Value::as_u64), Some(0));
        assert_eq!(payload.get("dontSetVisibleSize").and_then(Value::as_bool), Some(true));
        assert_eq!(payload.get("deviceScaleFactor").and_then(Value::as_f64), Some(1.75));
        assert_eq!(payload.get("screenWidth").and_then(Value::as_u64), Some(1440));
        assert_eq!(payload.get("screenHeight").and_then(Value::as_u64), Some(900));
        let calls = container_emulation_cdp_calls(&spec);
        assert!(calls
            .iter()
            .any(|(method, _)| *method == "Emulation.setDeviceMetricsOverride"));

        let mut width_only = default_container();
        width_only.screen_width = Some(1280);
        let width_payload: Value =
            serde_json::from_str(&container_screen_cdp_call(&width_only).unwrap().1).unwrap();
        assert!(width_payload.get("deviceScaleFactor").is_none());
        assert_eq!(width_payload.get("screenWidth").and_then(Value::as_u64), Some(1280));

        let mut depth_only = default_container();
        depth_only.screen_color_depth = Some(24);
        assert!(container_screen_cdp_call(&depth_only).is_none());

        let mut dpr_only = default_container();
        dpr_only.device_pixel_ratio = Some(1.25);
        let dpr_payload: Value =
            serde_json::from_str(&container_screen_cdp_call(&dpr_only).unwrap().1).unwrap();
        assert_eq!(dpr_payload.get("deviceScaleFactor").and_then(Value::as_f64), Some(1.25));
        assert!(dpr_payload.get("screenWidth").is_none());
    }

    #[test]
    fn container_cdp_missing_restores_only_unemulated_fields() {
        let mut spec = default_container();
        spec.timezone = Some("Asia/Tokyo".to_string());
        spec.locale = Some("de-DE".to_string());
        spec.device_pixel_ratio = Some(1.75);
        spec.screen_width = Some(1440);
        spec.screen_height = Some(900);
        let names = |state: &DockEmulationState| -> Vec<&'static str> {
            container_emulation_cdp_calls_missing(&spec, state)
                .into_iter()
                .map(|(method, _)| method)
                .collect()
        };
        let base = names(&DockEmulationState::default());
        assert!(base.contains(&"Emulation.setTimezoneOverride"));
        assert!(base.contains(&"Emulation.setLocaleOverride"));
        assert!(base.contains(&"Emulation.setDeviceMetricsOverride"));
        let tz = DockEmulationState {
            timezone: Some("America/New_York".to_string()),
            ..Default::default()
        };
        let tz_names = names(&tz);
        assert!(!tz_names.contains(&"Emulation.setTimezoneOverride"));
        assert!(tz_names.contains(&"Emulation.setLocaleOverride"));
        assert!(tz_names.contains(&"Emulation.setDeviceMetricsOverride"));
        let vp = DockEmulationState {
            viewport: Some(DockEmulationViewport {
                width: 390,
                height: 844,
                device_scale_factor: 2.0,
                mobile: true,
            }),
            ..Default::default()
        };
        let vp_names = names(&vp);
        assert!(vp_names.contains(&"Emulation.setTimezoneOverride"));
        assert!(vp_names.contains(&"Emulation.setLocaleOverride"));
        assert!(!vp_names.contains(&"Emulation.setDeviceMetricsOverride"));
        let both = DockEmulationState {
            locale: Some("fr-FR".to_string()),
            ..vp
        };
        let both_names = names(&both);
        assert_eq!(both_names, vec!["Emulation.setTimezoneOverride"]);
    }

    #[test]
    fn container_locale_syncs_language_list_and_accept_language() {
        let mut spec = default_container();
        spec.locale = Some("en-US".to_string());
        let host_ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0";
        let calls = container_cdp_env_calls(&spec, None, Some(host_ua));
        assert_eq!(calls.len(), 2);
        assert_eq!(calls[0].0, "Emulation.setLocaleOverride");
        assert_eq!(calls[1].0, "Emulation.setUserAgentOverride");
        let payload: Value = serde_json::from_str(&calls[1].1).unwrap();
        assert_eq!(payload.get("userAgent").and_then(Value::as_str), Some(host_ua));
        assert_eq!(
            payload.get("acceptLanguage").and_then(Value::as_str),
            Some("en-US,en")
        );
        assert_eq!(container_cdp_env_calls(&spec, None, None).len(), 1);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("__ihuiLanguagePatched"));
        assert!(js.contains("const LANG = \"en-US\""));
        assert!(js.contains("const LANGS = Object.freeze([\"en-US\",\"en\"])"));
        assert!(js.contains("defNav('language', LANG)"));
        assert!(js.contains("defNav('languages', LANGS)"));
        assert!(js.contains("navigator[key] !== value"));
        assert_eq!(locale_language_list("zh_CN"), vec!["zh-CN", "zh"]);
        assert_eq!(accept_language_for_locale("ja-JP"), "ja-JP,ja");
        assert_eq!(accept_language_header_for_locale("ja-JP"), "ja-JP,ja;q=0.9");
        assert_eq!(accept_language_header_for_locale("de"), "de");
        set_dock_request_accept_language(991, Some("ja-JP"));
        assert_eq!(
            dock_request_accept_language_for(991).as_deref(),
            Some("ja-JP,ja;q=0.9")
        );
        set_dock_request_accept_language(991, None);
        assert_eq!(dock_request_accept_language_for(991), None);

        spec.locale = Some("ja".to_string());
        let single = container_cdp_env_calls(&spec, None, Some(host_ua));
        let single_payload: Value = serde_json::from_str(&single[1].1).unwrap();
        assert_eq!(
            single_payload.get("acceptLanguage").and_then(Value::as_str),
            Some("ja")
        );
        let single_js = container_fingerprint_script(&spec).unwrap();
        assert!(single_js.contains("const LANGS = Object.freeze([\"ja\"])"));

        spec.user_agent = Some(
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36".to_string(),
        );
        spec.platform = Some("MacIntel".to_string());
        spec.locale = Some("ja-JP".to_string());
        let both = container_cdp_env_calls(&spec, spec.user_agent.as_deref(), None);
        assert_eq!(both.len(), 2);
        let both_payload: Value = serde_json::from_str(&both[1].1).unwrap();
        assert_eq!(
            both_payload.get("acceptLanguage").and_then(Value::as_str),
            Some("ja-JP,ja")
        );
        assert_eq!(both_payload.get("platform").and_then(Value::as_str), Some("MacIntel"));
    }

    #[test]
    fn container_ua_cdp_override_syncs_client_hints_with_platform() {
        let mut spec = default_container();
        spec.user_agent = Some(
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36".to_string(),
        );
        spec.platform = Some("MacIntel".to_string());
        let calls = container_cdp_env_calls(&spec, spec.user_agent.as_deref(), None);
        assert_eq!(calls.len(), 1);
        assert_eq!(calls[0].0, "Emulation.setUserAgentOverride");
        let payload: Value = serde_json::from_str(&calls[0].1).unwrap();
        assert!(payload.get("userAgent").and_then(Value::as_str).unwrap().contains("Macintosh"));
        assert_eq!(payload.get("platform").and_then(Value::as_str), Some("MacIntel"));
        let meta = payload.get("userAgentMetadata").unwrap();
        assert_eq!(meta.get("platform").and_then(Value::as_str), Some("macOS"));
        assert_eq!(meta.get("platformVersion").and_then(Value::as_str), Some("14.6.0"));
        assert_eq!(meta.get("architecture").and_then(Value::as_str), Some("arm"));
        assert_eq!(meta.get("mobile").and_then(Value::as_bool), Some(false));
        assert_eq!(meta.get("bitness").and_then(Value::as_str), Some("64"));
        let brands = meta.get("brands").and_then(Value::as_array).unwrap();
        assert!(brands.iter().any(|b| b.get("brand").and_then(Value::as_str) == Some("Google Chrome")
            && b.get("version").and_then(Value::as_str) == Some("130")));
        let full = meta.get("fullVersionList").and_then(Value::as_array).unwrap();
        assert!(full.iter().any(|b| b.get("version").and_then(Value::as_str) == Some("130.0.0.0")));

        // 只有平台、没有自定义 UA：不下发空覆盖；拿到宿主默认 UA 后用它补齐 Client Hints 平台。
        spec.user_agent = None;
        assert!(container_cdp_env_calls(&spec, None, None).is_empty());
        let host_ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0";
        let platform_only = container_cdp_env_calls(&spec, None, Some(host_ua));
        assert_eq!(platform_only.len(), 1);
        let p_payload: Value = serde_json::from_str(&platform_only[0].1).unwrap();
        assert_eq!(p_payload.get("userAgent").and_then(Value::as_str), Some(host_ua));
        assert_eq!(p_payload.get("platform").and_then(Value::as_str), Some("MacIntel"));
        let p_meta = p_payload.get("userAgentMetadata").unwrap();
        assert_eq!(p_meta.get("platform").and_then(Value::as_str), Some("macOS"));
        assert_eq!(p_meta.get("platformVersion").and_then(Value::as_str), Some("14.6.0"));
        let p_brands = p_meta.get("brands").and_then(Value::as_array).unwrap();
        assert!(p_brands
            .iter()
            .any(|b| b.get("brand").and_then(Value::as_str) == Some("Microsoft Edge")
                && b.get("version").and_then(Value::as_str) == Some("159")));
        let fallback_clear = container_ua_cdp_call(None, None, Some(host_ua), None);
        assert_eq!(
            serde_json::from_str::<Value>(&fallback_clear.1)
                .unwrap()
                .get("userAgent")
                .and_then(Value::as_str),
            Some("")
        );
        // Firefox UA 不带 Client Hints 元数据。
        let ff = ua_override_cdp_call(
            "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0",
            Some("Linux x86_64"),
            None,
        );
        let ff_payload: Value = serde_json::from_str(&ff.1).unwrap();
        assert_eq!(ff_payload.get("platform").and_then(Value::as_str), Some("Linux x86_64"));
        assert!(ff_payload.get("userAgentMetadata").is_none());
        let cleared = ua_clear_cdp_call();
        let clear_payload: Value = serde_json::from_str(&cleared.1).unwrap();
        assert_eq!(clear_payload.get("userAgent").and_then(Value::as_str), Some(""));
    }

    #[test]
    fn container_android_uach_platform_model_follows_ua_not_linux_nav_platform() {
        let ua14 = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
        let ua12 = "Mozilla/5.0 (Linux; Android 12; Redmi Note 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
        assert_eq!(container_ua_android_version(ua14).as_deref(), Some("14.0.0"));
        assert_eq!(container_ua_android_version(ua12).as_deref(), Some("12.0.0"));
        assert_eq!(container_ua_android_model(ua14), "Pixel 8");
        assert_eq!(container_ua_android_model(ua12), "Redmi Note 11");

        let meta = container_ua_metadata_value(ua14, Some("Linux armv8l"));
        assert_eq!(meta.get("platform").and_then(Value::as_str), Some("Android"));
        assert_eq!(meta.get("platformVersion").and_then(Value::as_str), Some("14.0.0"));
        assert_eq!(meta.get("model").and_then(Value::as_str), Some("Pixel 8"));
        assert_eq!(meta.get("architecture").and_then(Value::as_str), Some("arm"));
        assert_eq!(meta.get("mobile").and_then(Value::as_bool), Some(true));

        let (_, call) = ua_override_cdp_call(ua14, Some("Linux armv8l"), None);
        let payload: Value = serde_json::from_str(&call).unwrap();
        assert_eq!(payload.get("platform").and_then(Value::as_str), Some("Linux armv8l"));
        let cdp_meta = payload.get("userAgentMetadata").unwrap();
        assert_eq!(cdp_meta.get("platform").and_then(Value::as_str), Some("Android"));
        assert_eq!(cdp_meta.get("platformVersion").and_then(Value::as_str), Some("14.0.0"));
        assert_eq!(cdp_meta.get("model").and_then(Value::as_str), Some("Pixel 8"));

        let ident = container_request_ua_identity(Some(ua14), Some("Linux armv8l")).unwrap();
        let hints = ident.client_hints.unwrap();
        assert_eq!(hints.sec_ch_ua_platform, "\"Android\"");
        assert_eq!(hints.platform_version, "\"14.0.0\"");
        assert_eq!(hints.model, "\"Pixel 8\"");
        assert_eq!(hints.sec_ch_ua_mobile, "?1");

        let mut spec = default_container();
        spec.user_agent = Some(ua14.to_string());
        spec.platform = Some("Linux armv8l".to_string());
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("const PLATFORM_OVERRIDE = \"Linux armv8l\";"));
        assert!(js.contains("if (/Android|iPhone|iPad/i.test(ua) && info)"));
        assert!(js.contains("model: info.model || ''"));
        assert!(js.contains("workerModel"));
        assert!(js.contains("os: 'Android'"));

        // 桌面回归：Mac platform override 仍按平台推导 macOS。
        let mac_meta = container_ua_metadata_value(
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            Some("MacIntel"),
        );
        assert_eq!(mac_meta.get("platform").and_then(Value::as_str), Some("macOS"));
        assert_eq!(mac_meta.get("platformVersion").and_then(Value::as_str), Some("14.6.0"));
        assert_eq!(mac_meta.get("model").and_then(Value::as_str), Some(""));
    }

    #[test]
    fn container_overlay_scrollbar_args_follow_platform() {
        let mut mac = default_container();
        mac.platform = Some("MacIntel".to_string());
        mac.user_agent = Some("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string());
        let mac_args = container_browser_args(Some(&mac));
        assert!(mac_args.split_whitespace().any(|t| t == "--enable-features=OverlayScrollbar"));
        assert_eq!(mac_args.matches("--enable-features=OverlayScrollbar").count(), 1);

        let mut android = default_container();
        android.platform = Some("Linux armv8l".to_string());
        android.user_agent = Some("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36".to_string());
        assert!(container_browser_args(Some(&android)).contains("--enable-features=OverlayScrollbar"));

        let mut iphone = default_container();
        iphone.platform = Some("iPhone".to_string());
        assert!(container_browser_args(Some(&iphone)).contains("--enable-features=OverlayScrollbar"));

        let mut win = default_container();
        win.platform = Some("Win32".to_string());
        win.user_agent = Some("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string());
        assert!(!container_browser_args(Some(&win)).contains("--enable-features=OverlayScrollbar"));

        let mut linux = default_container();
        linux.platform = Some("Linux x86_64".to_string());
        linux.user_agent = Some("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string());
        assert!(!container_browser_args(Some(&linux)).contains("--enable-features=OverlayScrollbar"));
    }

    #[test]
    fn container_force_color_profile_args_follow_hdr_and_depth() {
        let mut c = default_container();
        let base_args = container_browser_args(Some(&c));
        assert!(!base_args.contains("--force-color-profile="));

        c.dynamic_range = Some("high".to_string());
        let high_args = container_browser_args(Some(&c));
        assert_eq!(high_args.matches("--force-color-profile=hdr10").count(), 1);

        c.dynamic_range = Some("standard".to_string());
        assert!(!container_browser_args(Some(&c)).contains("--force-color-profile="));

        c.screen_color_depth = Some(30);
        let depth_args = container_browser_args(Some(&c));
        assert_eq!(depth_args.matches("--force-color-profile=hdr10").count(), 1);

        c.screen_color_depth = Some(24);
        assert!(!container_browser_args(Some(&c)).contains("--force-color-profile="));

        c.screen_color_depth = Some(30);
        c.dynamic_range = Some("high".to_string());
        let both_args = container_browser_args(Some(&c));
        assert_eq!(both_args.matches("--force-color-profile=hdr10").count(), 1);
    }

    #[test]
    #[test]
    fn container_font_isolation_aliases_host_fonts_and_missing_profile_fonts() {
        let parsed = parse_font_registry_names(vec![
            "Arial (TrueType)".to_string(),
            "Microsoft YaHei & Microsoft YaHei UI (TrueType)".to_string(),
            "Segoe UI Bold (TrueType)".to_string(),
            "@Batang (TrueType)".to_string(),
        ]);
        assert!(parsed.iter().any(|f| f == "Arial"));
        assert!(parsed.iter().any(|f| f == "Microsoft YaHei"));
        assert!(parsed.iter().any(|f| f == "Microsoft YaHei UI"));
        assert!(parsed.iter().any(|f| f == "Batang"));
        assert!(!parsed.iter().any(|f| f.contains("TrueType")));
        let installed = vec![
            "Arial".to_string(),
            "Microsoft YaHei".to_string(),
            "Segoe UI".to_string(),
            "Consolas".to_string(),
        ];
        let extra = vec!["Helvetica".to_string(), "Times".to_string()];
        let (css, isolated, blocked) = container_font_isolation_plan("macos", &installed, &extra);
        assert!(css.contains("@font-face{font-family:\"Microsoft YaHei\";src:local(\"Consolas\"),local(\"Courier New\")}"));
        assert!(css.contains("@font-face{font-family:\"Segoe UI\";src:local(\"Consolas\"),local(\"Courier New\")}"));
        assert!(css.contains("@font-face{font-family:\"Helvetica\";src:local(\"Arial\"),local(\"Segoe UI\")}"));
        assert!(css.contains("@font-face{font-family:\"Menlo\";src:local(\"Consolas\"),local(\"Courier New\")}"));
        assert!(!css.contains("font-family:\"Arial\";"));
        assert!(isolated.iter().any(|f| f == "microsoft yahei"));
        assert!(isolated.iter().any(|f| f == "helvetica"));
        assert!(!isolated.iter().any(|f| f == "arial"));
        assert!(blocked.iter().any(|f| f == "microsoft yahei"));
        assert!(!blocked.iter().any(|f| f == "helvetica"));
        let (win_css, _, win_blocked) = container_font_isolation_plan("windows", &installed, &extra);
        assert!(win_blocked.iter().any(|f| f == "helvetica"));
        assert!(!win_css.contains("font-family:\"Microsoft YaHei\""));
        assert!(!win_css.contains("font-family:\"Arial\""));
        assert!(win_css.contains("font-family:\"Helvetica\";src:local(\"Consolas\")"));
        assert!(win_css.contains("font-family:\"Times\";src:local(\"Consolas\")"));
        let (min_css, _, _) = container_font_isolation_plan("minimal", &installed, &extra);
        assert!(min_css.contains("font-family:\"Helvetica\";src:local(\"Consolas\")"));
        assert!(min_css.contains("font-family:\"Microsoft YaHei\";src:local(\"Consolas\")"));
        assert!(!min_css.contains("font-family:\"Segoe UI\""));
    }

    #[test]
    fn rewrite_css_local_fonts_only_replaces_blocked_local_entries() {
        let blocked = vec!["microsoft yahei".to_string(), "arial".to_string()];
        let css = r#"@font-face{font-family:"X";src:local("Microsoft YaHei"),url(a.woff2) format("woff2")}
@font-face{font-family:"Y";src:local(Ari\61 l)}
@font-face{font-family:"Z";src:local("Segoe UI")}
@font-face{font-family:"C";src:local(/*c*/ 'Microsoft\20 YaHei')}
.x{content:"local('Microsoft YaHei')"}
.y{background:url("local(Microsoft YaHei)")}
/* local("Microsoft YaHei") */
"#;
        let out = rewrite_css_local_fonts(css, &blocked);
        assert_eq!(out.matches("__ihui_missing_font__").count(), 3);
        assert!(out.contains("src:local(\"__ihui_missing_font__\"),url(a.woff2) format(\"woff2\")"));
        assert!(out.contains("@font-face{font-family:\"Z\";src:local(\"Segoe UI\")}"));
        assert!(out.contains(".x{content:\"local('Microsoft YaHei')\"}"));
        assert!(out.contains(".y{background:url(\"local(Microsoft YaHei)\")}"));
        assert!(out.contains("/* local(\"Microsoft YaHei\") */"));
        assert_eq!(rewrite_css_local_fonts(css, &[]), css);
        assert_eq!(decode_css_font_name(r"Ari\61 l"), "Arial");
    }

    #[test]
    fn rewrite_css_local_fonts_handles_non_utf8_stylesheets() {
        let blocked = vec!["microsoft yahei".to_string()];
        // GBK：非法 UTF-8 注释后紧跟 local()，必须按原 GBK 字节回写。
        let mut gbk = b"@charset \"GBK\";\n/*".to_vec();
        gbk.extend_from_slice(&[0xD6, 0xD0, 0xCE, 0xC4]);
        gbk.extend_from_slice(b"*/\n@font-face{font-family:\"LeakGBK\";src:local(\"Microsoft YaHei\");}");
        let out_gbk = rewrite_css_local_fonts_response(&gbk, &blocked, None).expect("gbk rewritten");
        assert!(String::from_utf8_lossy(&out_gbk).contains("local(\"__ihui_missing_font__\")"));
        assert!(out_gbk
            .windows(4)
            .any(|window| window == &[0xD6, 0xD0, 0xCE, 0xC4][..]));

        // UTF-16LE BOM：解码清洗后按 UTF-16LE BOM 回写。
        let utf16_css = "@font-face{font-family:\"LeakUTF16\";src:local(\"Microsoft YaHei\");}";
        let mut utf16 = vec![0xFF, 0xFE];
        for unit in utf16_css.encode_utf16() {
            utf16.extend_from_slice(&unit.to_le_bytes());
        }
        let out_utf16 =
            rewrite_css_local_fonts_response(&utf16, &blocked, None).expect("utf16 rewritten");
        assert!(out_utf16.starts_with(&[0xFF, 0xFE]));
        let units: Vec<u16> = out_utf16[2..]
            .chunks_exact(2)
            .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
            .collect();
        let decoded = String::from_utf16(&units).expect("valid utf16");
        assert!(decoded.contains("local(\"__ihui_missing_font__\")"));
        assert!(decoded.contains("LeakUTF16"));

        // UTF-16LE 无 BOM 但 Content-Type 声明 charset：仍可清洗。
        let mut utf16_no_bom = Vec::new();
        for unit in utf16_css.encode_utf16() {
            utf16_no_bom.extend_from_slice(&unit.to_le_bytes());
        }
        assert!(rewrite_css_local_fonts_response(
            &utf16_no_bom,
            &blocked,
            Some("text/css; charset=utf-16le")
        )
        .is_some());

        // Latin-1 / 任意 ASCII 兼容非 UTF-8 编码：保留原始高位字节。
        let mut latin1 = b"/*caf".to_vec();
        latin1.push(0xE9);
        latin1.extend_from_slice(
            b"*/@font-face{font-family:\"LeakLatin1\";src:local(\"Microsoft YaHei\");}",
        );
        let out_latin1 = rewrite_css_local_fonts_response(
            &latin1,
            &blocked,
            Some("text/css; charset=iso-8859-1"),
        )
        .expect("latin1 rewritten");
        assert!(out_latin1.contains(&0xE9));
        assert!(String::from_utf8_lossy(&out_latin1).contains("local(\"__ihui_missing_font__\")"));

        // 合法 UTF-8 且未命中隐藏字体时不改写响应。
        let untouched = "@font-face{font-family:\"Z\";src:local(\"Segoe UI\");}";
        assert!(rewrite_css_local_fonts_response(untouched.as_bytes(), &blocked, None).is_none());
    }

    #[test]
    fn font_isolation_cache_cdp_calls_toggle_cache_disabled() {
        let on = dock_font_isolation_cache_cdp_calls(true);
        assert_eq!(on.len(), 3);
        assert_eq!(on[0].0, "Network.enable");
        assert_eq!(on[1].0, "Network.setCacheDisabled");
        let params: Value = serde_json::from_str(&on[1].1).expect("valid json");
        assert_eq!(params.get("cacheDisabled").and_then(Value::as_bool), Some(true));
        assert_eq!(on[2].0, "Network.setBypassServiceWorker");
        let bypass: Value = serde_json::from_str(&on[2].1).expect("valid json");
        assert_eq!(bypass.get("bypass").and_then(Value::as_bool), Some(true));
        let off = dock_font_isolation_cache_cdp_calls(false);
        let params_off: Value = serde_json::from_str(&off[1].1).expect("valid json");
        assert_eq!(params_off.get("cacheDisabled").and_then(Value::as_bool), Some(false));
        let bypass_off: Value = serde_json::from_str(&off[2].1).expect("valid json");
        assert_eq!(bypass_off.get("bypass").and_then(Value::as_bool), Some(false));
    }

    #[test]
    fn container_startup_user_agent_follows_custom_ua() {
        let mut c = default_container();
        assert!(!container_browser_args(Some(&c)).contains("--user-agent="));
        c.user_agent = Some("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string());
        let args = container_browser_args(Some(&c));
        assert_eq!(args.matches("--user-agent=\"").count(), 1);
        assert!(args.contains("--user-agent=\"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36\""));
        c.user_agent = Some("Mozilla/5.0 (\"quoted\") Custom/1".to_string());
        assert!(!container_browser_args(Some(&c)).contains("--user-agent="));
    }

    fn container_proxy_is_validated_and_builds_browser_args() {
        assert_eq!(normalize_container_proxy_protocol("SOCKS5h").unwrap(), "socks5");
        assert_eq!(normalize_container_proxy_protocol("").unwrap(), "http");
        assert!(normalize_container_proxy_protocol("ftp").is_err());
        assert_eq!(clean_container_proxy_host(" 1.2.3.4 ").unwrap(), "1.2.3.4");
        assert_eq!(clean_container_proxy_host("[2001:db8::1]").unwrap(), "2001:db8::1");
        assert!(clean_container_proxy_host("1.2.3.4:8080").is_err());
        assert!(clean_container_proxy_host("").is_err());

        let mut spec = default_container();
        let base_args = container_browser_args(Some(&spec));
        assert!(base_args.contains("--disable-features="));
        assert!(base_args.contains("IsolateOrigins,site-per-process"));
        assert!(base_args.contains("--disable-site-isolation-trials"));
        assert_eq!(base_args.matches("--disable-site-isolation-trials").count(), 1);
        assert!(!base_args.contains("--blink-settings="));
        spec.max_touch_points = Some(0);
        let touch0_args = container_browser_args(Some(&spec));
        assert!(touch0_args.contains(
            "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"
        ));
        spec.max_touch_points = Some(5);
        let touch5_args = container_browser_args(Some(&spec));
        assert!(touch5_args.contains("availablePointerTypes=6"));
        spec.user_agent = Some("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36".to_string());
        let mobile_args = container_browser_args(Some(&spec));
        assert!(mobile_args.contains(
            "--blink-settings=primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2"
        ));
        assert_eq!(mobile_args.matches("--blink-settings=").count(), 1);
        spec.max_touch_points = None;
        assert!(!container_browser_args(Some(&spec)).contains("--blink-settings="));
        spec.user_agent = None;
        spec.proxy = Some(DockProxyConfig {
            protocol: "socks5".to_string(),
            host: "2001:db8::1".to_string(),
            port: 1080,
            username: Some("u".to_string()),
            password: Some("p".to_string()),
        });
        let args = container_browser_args(Some(&spec));
        assert!(args.contains("--proxy-server=socks5://[2001:db8::1]:1080"));
        assert_eq!(args.matches("--proxy-server=").count(), 1);
        assert!(args.contains("--proxy-bypass-list=localhost;127.0.0.1;::1"));
        assert!(args.contains(
            "--force-webrtc-ip-handling-policy=disable_non_proxied_udp"
        ));
        assert_eq!(
            args.matches("--force-webrtc-ip-handling-policy=").count(),
            1
        );
        // 2026-12-24 第72批：代理容器禁用 QUIC 与 DNS 预取，避免 UDP/本地域名预解析绕过代理节点。
        assert!(args.split_whitespace().any(|t| t == "--disable-quic"));
        assert_eq!(args.matches("--disable-quic").count(), 1);
        assert!(args.split_whitespace().any(|t| t == "--dns-prefetch-disable"));
        assert_eq!(args.matches("--dns-prefetch-disable").count(), 1);
        assert!(!args.contains("*.gov.cn"));
        spec.disable_gpu = Some(true);
        let gpu_args = container_browser_args(Some(&spec));
        assert!(gpu_args.contains("--proxy-server=socks5://[2001:db8::1]:1080"));
        let tokens: Vec<&str> = gpu_args.split_whitespace().collect();
        assert!(tokens.contains(&"--disable-gpu"));
        assert!(tokens.contains(&"--disable-gpu-compositing"));
        assert!(tokens.contains(&"--disable-accelerated-2d-canvas"));
        spec.proxy = None;
        let gpu_only = container_browser_args(Some(&spec));
        assert!(gpu_only.split_whitespace().any(|t| t == "--disable-gpu"));
        assert!(!gpu_only.contains("--proxy-server="));
        assert!(!gpu_only.contains("--disable-quic"));
        assert!(!gpu_only.contains("--dns-prefetch-disable"));
    }

    #[test]
    fn container_locale_sets_browser_process_language_args() {
        let mut spec = default_container();
        let base_args = container_browser_args(Some(&spec));
        assert!(base_args.contains("IsolateOrigins,site-per-process"));
        assert!(base_args.contains("--disable-site-isolation-trials"));
        spec.locale = Some("de_DE".to_string());
        let args = container_browser_args(Some(&spec));
        let tokens: Vec<&str> = args.split_whitespace().collect();
        assert!(tokens.contains(&"--lang=de-DE"));
        assert!(tokens.contains(&"--accept-lang=de-DE,de"));
        assert_eq!(args.matches("--lang=").count(), 1);
        assert_eq!(args.matches("--accept-lang=").count(), 1);
        spec.locale = Some("ja-JP".to_string());
        spec.proxy = Some(DockProxyConfig {
            protocol: "http".to_string(),
            host: "127.0.0.1".to_string(),
            port: 18080,
            username: None,
            password: None,
        });
        spec.disable_gpu = Some(true);
        let combo = container_browser_args(Some(&spec));
        let combo_tokens: Vec<&str> = combo.split_whitespace().collect();
        assert!(combo_tokens.contains(&"--lang=ja-JP"));
        assert!(combo_tokens.contains(&"--accept-lang=ja-JP,ja"));
        assert!(combo_tokens.contains(&"--proxy-server=http://127.0.0.1:18080"));
        assert!(combo_tokens.contains(&"--disable-gpu"));
        spec.locale = None;
        let no_locale = container_browser_args(Some(&spec));
        assert!(!no_locale.contains("--lang="));
        assert!(!no_locale.contains("--accept-lang="));
    }

    #[test]
    fn container_request_ua_identity_matches_ooplif_client_hints() {
        let mac_ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
        let id = container_request_ua_identity(Some(mac_ua), None).unwrap();
        assert_eq!(id.user_agent, mac_ua);
        let hints = id.client_hints.unwrap();
        assert_eq!(
            hints.sec_ch_ua,
            "\"Not_A Brand\";v=\"24\", \"Chromium\";v=\"131\", \"Google Chrome\";v=\"131\""
        );
        assert_eq!(hints.sec_ch_ua_mobile, "?0");
        assert_eq!(hints.sec_ch_ua_platform, "\"macOS\"");
        assert_eq!(hints.full_version, "\"131.0.0.0\"");
        assert_eq!(
            hints.full_version_list,
            "\"Not_A Brand\";v=\"24.0.0.0\", \"Chromium\";v=\"131.0.0.0\", \"Google Chrome\";v=\"131.0.0.0\""
        );
        assert_eq!(hints.platform_version, "\"14.6.0\"");
        assert_eq!(hints.architecture, "\"arm\"");
        assert_eq!(hints.bitness, "\"64\"");
        assert_eq!(hints.model, "\"\"");
        assert_eq!(hints.wow64, "?0");
        assert_eq!(hints.form_factors, "\"Desktop\"");
        let win = container_request_ua_identity(Some(mac_ua), Some("Win32")).unwrap();
        assert_eq!(win.client_hints.unwrap().sec_ch_ua_platform, "\"Windows\"");

        let edge_android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Edg/131.0.0.0";
        let edge = container_request_ua_identity(Some(edge_android), None).unwrap();
        let eh = edge.client_hints.unwrap();
        assert!(eh.sec_ch_ua.contains("\"Microsoft Edge\";v=\"131\""));
        assert_eq!(eh.sec_ch_ua_mobile, "?1");
        assert_eq!(eh.sec_ch_ua_platform, "\"Android\"");
        assert_eq!(eh.form_factors, "\"Mobile\"");

        let firefox = container_request_ua_identity(
            Some("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0"),
            None,
        )
        .unwrap();
        assert!(firefox.client_hints.is_none());
        assert!(container_request_ua_identity(None, None).is_none());

        let mut spec = default_container();
        spec.locale = Some("de-DE".to_string());
        spec.platform = Some("MacIntel".to_string());
        sync_dock_request_identity(992, Some(&spec), Some(mac_ua));
        assert_eq!(
            dock_request_accept_language_for(992).as_deref(),
            Some("de-DE,de;q=0.9")
        );
        assert_eq!(
            dock_request_ua_identity_for(992)
                .unwrap()
                .client_hints
                .unwrap()
                .sec_ch_ua_platform,
            "\"macOS\""
        );
        sync_dock_request_identity(992, None, None);
        assert!(dock_request_ua_identity_for(992).is_none());
        assert!(dock_request_accept_language_for(992).is_none());
    }

    #[test]
    fn proxy_check_parses_exit_info_and_language() {
        let ipwho: Value = serde_json::from_str(
            r#"{"success":true,"ip":"203.0.113.7","country":"中国","region":"吉林省","city":"长春","connection":{"isp":"Example ISP"}}"#,
        )
        .unwrap();
        let info = parse_proxy_exit_info(&ipwho.to_string()).unwrap();
        assert_eq!(info.ip, "203.0.113.7");
        assert_eq!(info.location, "中国 · 吉林省 · 长春 · Example ISP");

        let ipinfo: Value = serde_json::from_str(
            r#"{"ip":"198.51.100.9","city":"Tokyo","region":"Tokyo","country":"JP","org":"AS64500 Example"}"#,
        )
        .unwrap();
        let info = parse_proxy_exit_info(&ipinfo.to_string()).unwrap();
        assert_eq!(info.ip, "198.51.100.9");
        assert_eq!(info.location, "JP · Tokyo · AS64500 Example");

        let ipify: Value = serde_json::from_str(r#"{"ip":"192.0.2.4"}"#).unwrap();
        let info = parse_proxy_exit_info(&ipify.to_string()).unwrap();
        assert_eq!(info.ip, "192.0.2.4");
        assert!(info.location.is_empty());

        assert!(parse_proxy_exit_info(
            r#"{"success":false,"message":"reserved range"}"#
        )
        .is_none());
        assert!(parse_proxy_exit_info("not json").is_none());

        assert_eq!(normalize_proxy_check_lang(Some("zh-TW")), "zh-TW");
        assert_eq!(normalize_proxy_check_lang(Some("ja")), "ja");
        assert_eq!(normalize_proxy_check_lang(Some("fr")), "zh-CN");
        assert_eq!(normalize_proxy_check_lang(None), "zh-CN");
    }

    #[test]
    fn proxy_check_reuses_saved_password_only_for_same_node() {
        let stored = DockContainer {
            proxy: Some(DockProxyConfig {
                protocol: "http".to_string(),
                host: "203.0.113.9".to_string(),
                port: 8080,
                username: Some("alice".to_string()),
                password: Some("s3cret".to_string()),
            }),
            ..default_container()
        };
        let same = resolve_proxy_check_config(
            Some(&stored),
            Some("http"),
            Some("203.0.113.9"),
            Some(8080),
            Some("alice"),
            None,
        )
        .unwrap();
        assert_eq!(same.password.as_deref(), Some("s3cret"));

        let changed_host = resolve_proxy_check_config(
            Some(&stored),
            Some("http"),
            Some("203.0.113.10"),
            Some(8080),
            Some("alice"),
            None,
        )
        .unwrap();
        assert_eq!(changed_host.password, None);

        let saved_only = resolve_proxy_check_config(
            Some(&stored),
            None,
            None,
            None,
            None,
            None,
        )
        .unwrap();
        assert_eq!(saved_only.host, "203.0.113.9");
        assert_eq!(saved_only.password.as_deref(), Some("s3cret"));

        assert!(resolve_proxy_check_config(
            Some(&default_container()),
            Some("http"),
            Some("203.0.113.9"),
            Some(0),
            None,
            None,
        )
        .is_err());
    }

    #[test]
    fn proxy_auth_uri_matches_only_proxy_node() {
        let proxy = DockProxyConfig {
            protocol: "http".to_string(),
            host: "203.0.113.9".to_string(),
            port: 8080,
            username: None,
            password: None,
        };
        assert!(proxy_auth_uri_matches("http://203.0.113.9:8080/", &proxy));
        assert!(!proxy_auth_uri_matches("http://203.0.113.9:9090/", &proxy));
        assert!(!proxy_auth_uri_matches("https://example.com/login", &proxy));
        assert!(!proxy_auth_uri_matches("not a uri", &proxy));
    }

    #[test]
    fn hard_reload_cdp_params_ignore_cache() {
        let params: Value = serde_json::from_str(HARD_RELOAD_CDP_PARAMS).unwrap();
        assert_eq!(params.get("ignoreCache").and_then(Value::as_bool), Some(true));
    }

    #[test]
    fn full_page_capture_params_beyond_viewport() {
        let params: Value = serde_json::from_str(&full_page_capture_params(900.0, 2400.0)).unwrap();
        assert_eq!(params.get("captureBeyondViewport").and_then(Value::as_bool), Some(true));
        assert_eq!(params.get("format").and_then(Value::as_str), Some("png"));
        let clip = params.get("clip").unwrap();
        assert_eq!(clip.get("width").and_then(Value::as_f64), Some(900.0));
        assert_eq!(clip.get("height").and_then(Value::as_f64), Some(2400.0));
        assert_eq!(clip.get("scale").and_then(Value::as_f64), Some(1.0));
        assert!(FULL_PAGE_MAX_HEIGHT >= 12000.0);
    }

    #[test]
    fn pick_script_has_selector_highlight_and_self_stop() {
        let js = pick_script("tok");
        assert!(js.contains("selector: selectorOf(el)"));
        assert!(js.contains("ev.isTrusted"));
        assert!(js.contains("crosshair"));
        assert!(js.contains("removeEventListener('click', onClick, true)"));
        assert!(js.contains("\"tok\""));
        assert!(!js.contains("__IHUI_DOCK_PICK_TOKEN__"));
        // 滚动/尺寸变化时按上次指针位置重新计算高亮，且不再使用会漏掉移动的 mouseover。
        assert!(js.contains("addEventListener('scroll', onScroll, true)"));
        assert!(js.contains("elementFromPoint(lastX, lastY)"));
        assert!(js.contains("addEventListener('mousemove', onMove, true)"));
    }

    #[test]
    fn page_context_script_reads_selection_and_reader_content() {
        assert!(PAGE_CONTEXT_SCRIPT.contains("getSelection"));
        assert!(PAGE_CONTEXT_SCRIPT.contains("__ihui_reader_root"));
        assert!(PAGE_CONTEXT_SCRIPT.contains("slice(0, 6000)"));
        assert!(PAGE_CONTEXT_SCRIPT.contains("slice(0, 12000)"));
        assert!(PAGE_CONTEXT_SCRIPT.contains("meta[name=\"description\"]"));
    }

    #[test]
    fn find_script_supports_match_case_and_cross_node_ranges() {
        let js = FIND_SCRIPT
            .replace("__NEEDLE__", "\"Needle\"")
            .replace("__FORWARD__", "true")
            .replace("__MATCH_CASE__", "true");
        assert!(!js.contains("__MATCH_CASE__"));
        assert!(js.contains("window.find(needle,matchCase,!forward"));
        assert!(js.contains("var entries=[]"));
        assert!(js.contains("groups.push(grp)"));
        assert!(js.contains("starts.length>=2000"));
    }

    #[test]
    fn zoom_origin_key_tracks_site_not_path() {
        assert_eq!(
            zoom_origin_key("https://Example.COM/path/a?b=1#c"),
            "https://example.com"
        );
        assert_eq!(
            zoom_origin_key("https://example.com:443/other"),
            "https://example.com"
        );
        assert_eq!(
            zoom_origin_key("http://localhost:3000/page"),
            "http://localhost:3000"
        );
        assert_eq!(zoom_origin_key("about:blank"), "about:blank");
        assert_eq!(zoom_origin_key("file:///C:/a.html"), "about:blank");
        assert_ne!(
            zoom_origin_key("https://a.com/one"),
            zoom_origin_key("https://b.com/one")
        );
        assert_eq!(clamp_zoom_milli(100), 500);
        assert_eq!(clamp_zoom_milli(9999), 2500);
    }

    #[test]
    fn reader_script_supports_i18n_dark_and_media() {
        let cfg = reader_config(
            Some(json!({ "title": "Reader", "exit": "Exit", "empty": "No article" })),
            Some(true),
        );
        let js = render_reader_script(&cfg);
        assert!(!js.contains("__IHUI_READER_CONFIG__"));
        assert!(js.contains("\"dark\":true"));
        assert!(js.contains("\"title\":\"Reader\""));
        assert!(js.contains("safeImg"));
        assert!(js.contains("safeHref"));
        assert!(js.contains("#15171a"));
        assert!(js.contains("figcaption"));
        assert!(js.contains("exitReader"));
        assert!(js.contains("fontSmaller"));
        assert!(js.contains("applyFontSize"));
        let fallback = reader_config(None, None);
        assert_eq!(fallback["labels"]["title"], "阅读模式");
        assert_eq!(fallback["labels"]["fontLarger"], "放大字号");
        assert_eq!(fallback["dark"], false);
    }

    #[test]
    fn page_context_menu_script_reports_context_and_suppresses_default_menu() {
        assert!(PAGE_CONTEXT_MENU_JS.contains("__ihuiContextMenu"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("contextmenu"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("mousedown"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("selectionOf"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("rightDownSel"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("preventDefault"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("a[href]"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("closest('img')"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("selection"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("selectionStart"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("clipText"));
        assert!(PAGE_CONTEXT_MENU_JS.contains("__ihui_host_post_v1"));
        assert!(PAGE_HOST_BRIDGE_SHIM_JS.contains("__TAURI_INTERNALS__"));
        assert!(PAGE_HOST_BRIDGE_SHIM_JS.contains("isTauri"));
        assert!(PAGE_HOST_BRIDGE_SHIM_JS.contains("window.chrome"));
        assert!(PAGE_HOST_BRIDGE_SHIM_JS.contains("webview"));
        assert!(SELECT_ALL_PAGE_JS.contains("selectNodeContents"));
        assert!(SELECT_ALL_PAGE_JS.contains("el.select()"));
    }

    #[test]
    fn extension_folder_validation_rejects_invalid_manifests() {
        let base = std::env::temp_dir().join(format!(
            "ihui-dock-ext-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0)
        ));
        let missing = base.join("missing");
        std::fs::create_dir_all(&missing).unwrap();
        assert!(validate_extension_folder("").is_err());
        assert!(validate_extension_folder(&missing.to_string_lossy()).is_err());

        // 缺少 manifest.json
        assert!(validate_extension_folder(&missing.to_string_lossy())
            .unwrap_err()
            .contains("manifest.json"));

        // manifest.json 不是合法 JSON
        std::fs::write(missing.join("manifest.json"), "{not-json").unwrap();
        assert!(validate_extension_folder(&missing.to_string_lossy())
            .unwrap_err()
            .contains("合法的 JSON"));

        // 缺少 manifest_version
        std::fs::write(missing.join("manifest.json"), r#"{"name":"demo"}"#).unwrap();
        assert!(validate_extension_folder(&missing.to_string_lossy())
            .unwrap_err()
            .contains("manifest_version"));

        // 合法扩展清单
        std::fs::write(
            missing.join("manifest.json"),
            r#"{"manifest_version":3,"name":"Demo","version":"1.0"}"#,
        )
        .unwrap();
        let ok = validate_extension_folder(&missing.to_string_lossy()).unwrap();
        assert_eq!(ok, missing);

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn forgetting_tab_emulation_clears_only_target() {
        let a = 9_900_001u64;
        let b = 9_900_002u64;
        {
            let mut store = emulation_store().lock().unwrap();
            store.insert(a, DockEmulationState { timezone: Some("UTC".to_string()), ..Default::default() });
            store.insert(b, DockEmulationState { color_scheme: Some("dark".to_string()), ..Default::default() });
        }
        forget_tab_emulation(a);
        {
            let store = emulation_store().lock().unwrap();
            assert!(!store.contains_key(&a));
            assert_eq!(store.get(&b).and_then(|s| s.color_scheme.as_deref()), Some("dark"));
        }
        forget_tab_emulation(b);
        forget_tab_emulation(9_900_003u64);
        assert!(!emulation_store().lock().unwrap().contains_key(&b));
    }

    #[test]
    fn emulation_viewport_and_preference_parsing() {
        let vp = emulation_viewport(
            &json!({"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": true}),
        )
        .unwrap();
        assert_eq!(vp.width, 390);
        assert_eq!(vp.height, 844);
        assert_eq!(vp.device_scale_factor, 2.0);
        assert!(vp.mobile);
        assert!(emulation_viewport(&json!({"width": 50, "height": 800})).is_err());
        assert!(emulation_viewport(&json!({"width": 390})).is_err());
        assert!(
            emulation_viewport(&json!({"width": 390, "height": 844, "deviceScaleFactor": 9}))
                .is_err()
        );
        assert_eq!(
            emulation_color_scheme(&json!("DARK")).unwrap().as_deref(),
            Some("dark")
        );
        assert_eq!(emulation_color_scheme(&json!("no-preference")).unwrap(), None);
        assert!(emulation_color_scheme(&json!("blue")).is_err());
        assert_eq!(
            emulation_reduced_motion(&json!("reduce")).unwrap().as_deref(),
            Some("reduce")
        );
        assert!(emulation_reduced_motion(&json!("slow")).is_err());
        assert_eq!(
            emulation_forced_colors(&json!("ACTIVE")).unwrap().as_deref(),
            Some("active")
        );
        assert_eq!(emulation_forced_colors(&json!("none")).unwrap(), None);
        assert_eq!(emulation_forced_colors(&json!(null)).unwrap(), None);
        assert!(emulation_forced_colors(&json!("blue")).is_err());
        assert_eq!(
            emulation_prefers_contrast(&json!("MORE")).unwrap().as_deref(),
            Some("more")
        );
        assert_eq!(
            emulation_prefers_contrast(&json!("less")).unwrap().as_deref(),
            Some("less")
        );
        assert_eq!(emulation_prefers_contrast(&json!("no-preference")).unwrap(), None);
        assert_eq!(emulation_prefers_contrast(&json!(null)).unwrap(), None);
        assert!(emulation_prefers_contrast(&json!("ultra")).is_err());
        let geo = emulation_geolocation(
            &json!({"latitude": 39.9042, "longitude": 116.4074, "accuracy": 30}),
        )
        .unwrap()
        .unwrap();
        assert_eq!(geo.latitude, 39.9042);
        assert_eq!(geo.longitude, 116.4074);
        assert_eq!(geo.accuracy, 30.0);
        let geo_default = emulation_geolocation(&json!({"latitude": -33.8688197, "longitude": 151.2092955}))
            .unwrap()
            .unwrap();
        assert_eq!(geo_default.accuracy, 20.0);
        assert_eq!(geo_default.latitude, -33.86882);
        assert_eq!(emulation_geolocation(&json!(null)).unwrap(), None);
        assert!(emulation_geolocation(&json!({"latitude": 91, "longitude": 0})).is_err());
        assert!(emulation_geolocation(&json!({"latitude": 0, "longitude": -181})).is_err());
        assert!(
            emulation_geolocation(&json!({"latitude": 0, "longitude": 0, "accuracy": 0})).is_err()
        );
        assert!(emulation_geolocation(&json!({"latitude": "39", "longitude": 116})).is_err());
        assert!(emulation_geolocation(&json!("39,116")).is_err());
        assert_eq!(
            emulation_timezone(&json!("Asia/Shanghai")).unwrap().as_deref(),
            Some("Asia/Shanghai")
        );
        assert_eq!(emulation_timezone(&json!("")).unwrap(), None);
        assert!(emulation_timezone(&json!("Asia/Shanghai;drop")).is_err());
        assert_eq!(
            emulation_locale(&json!("zh-CN")).unwrap().as_deref(),
            Some("zh-CN")
        );
        assert!(emulation_locale(&json!("中文")).is_err());
        let state = DockEmulationState {
            viewport: Some(vp),
            color_scheme: Some("dark".to_string()),
            reduced_motion: None,
            forced_colors: Some("active".to_string()),
            prefers_contrast: Some("more".to_string()),
            timezone: Some("Asia/Shanghai".to_string()),
            locale: Some("zh-CN".to_string()),
            geolocation: Some(geo),
        };
        let val = serde_json::to_value(&state).unwrap();
        assert_eq!(val["viewport"]["deviceScaleFactor"], 2.0);
        assert_eq!(val["colorScheme"], "dark");
        assert_eq!(val["forcedColors"], "active");
        assert_eq!(val["prefersContrast"], "more");
        assert_eq!(val["timezone"], "Asia/Shanghai");
        assert_eq!(val["geolocation"]["latitude"], 39.9042);
        assert_eq!(val["geolocation"]["longitude"], 116.4074);
        assert_eq!(val["geolocation"]["accuracy"], 30.0);
        assert!(val.get("reducedMotion").is_none());
    }

    #[test]
    fn container_fingerprint_automation_shim_and_display_mode() {
        let mut spec = default_container();
        spec.screen_width = Some(1600);
        spec.screen_height = Some(900);
        spec.device_pixel_ratio = Some(1.25);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("__ihuiAutomationShimPatched"));
        assert!(js.contains("Navigator.prototype, 'webdriver'"));
        assert!(js.contains("const falseGetter = function () { return false; };"));
        assert!(js.contains("cdc_"));
        assert!(js.contains("__webdriver"));
        assert!(js.contains("domAutomation"));
        assert!(js.contains("display-mode"));
        assert!(js.contains("window-controls-overlay"));
        assert!(js.contains("f === 'update'"));
        assert!(js.contains("f === 'scripting'"));
        assert!(js.contains("def('webdriver', false)"));
    }

    #[test]
    fn container_fingerprint_chrome_object_shim() {
        let mut spec = default_container();
        spec.canvas_noise = Some(true);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("__ihuiChromeShimPatched"));
        assert!(js.contains("if (!c.app)"));
        assert!(js.contains("def(c, 'csi', function csi()"));
        assert!(js.contains("def(c, 'loadTimes', function loadTimes()"));
        assert!(js.contains("if (!c.runtime)"));
        assert!(js.contains("function getManifest() { return {}; }"));
        assert!(js.contains("function sendMessage() { return undefined; }"));
        assert!(js.contains("if (!/Chrome\\/|Chromium\\/|Edg\\//.test(ua)) return;"));
    }

    #[test]
    fn helper_globals_hide_prelude_covers_runtime_helpers() {
        let js = crate::embedded_browser_agent_tools::HELPER_HIDE_JS;
        assert!(js.starts_with("let __ihuiLexical = true, "));
        assert!(js.ends_with(";"));
        assert!(!js.contains("Object.defineProperty(window"));
        assert!(!js.contains("Object.getOwnPropertyDescriptor"));
        assert!(js.contains("__ihuiNav"));
        assert!(js.contains("__ihuiBarInstalled"));
        assert!(js.contains("__ihuiBarRender"));
        assert!(js.contains("__ihuiPick"));
        assert!(js.contains("__ihuiPickActive"));
        assert!(js.contains("__ihuiPickOff"));
        assert!(js.contains("__ihuiAgentBadge"));
        assert!(js.contains("__ihuiAgentConfirm"));
        assert!(js.contains("__ihuiAgentBusy"));
        assert!(js.contains("__ihuiAgentObs"));
        assert!(js.contains("__ihuiAgentTools"));
        assert!(js.contains("__ihuiPageApiV1"));
        assert!(js.contains("__ihuiAgentPageApiInstall"));
        assert!(js.contains("__ihuiAgentPageApiError"));
        assert!(js.contains("__ihuiAgentToolsError"));
        assert!(js.contains("__ihuiFrameAssist"));
        assert!(js.contains("__ihuiFrameChildEls"));
        assert!(js.contains("__ihuiFrameAnnounce"));
        assert!(js.contains("__ihuiFrameRectOf"));
        assert!(js.contains("__ihuiFrameFid"));
        assert!(js.contains("__ihuiRespFloor"));
        assert!(js.contains("__ihuiNetIdleSince"));
        assert!(js.contains("__ihuiDialogShim"));
        assert!(js.contains("__ihuiDialogSync"));
        assert!(js.contains("__ihuiDialogDrain"));
        assert!(js.contains("__ihuiWindowShim"));
        assert!(js.contains("__ihuiSeq"));
        assert!(js.contains("__ihuiChildren"));
        assert!(js.contains("__ihuiChildPostMessage"));
        assert!(js.contains("__ihuiContextMenu"));
        assert!(js.contains("__ihuiOpenerBridge"));
        assert!(js.contains("__IHUI_DOCK_PICK_READY"));
        assert!(js.contains("__ihuiDockPickStart"));
        assert!(js.contains("__ihuiDockPickStop"));
        assert!(js.contains("__ihuiDockMeasure"));
        assert!(js.contains("__ihuiDockSig"));
        assert!(js.contains("__ihuiDockSentAt"));
        assert!(js.contains("__ihuiDockRo"));
        assert!(js.contains("__ihuiDockRaf"));
        assert!(js.contains("__ihuiDockSeen"));
        assert!(js.contains("__ihuiDockTimer"));
        assert!(js.contains("__ihuiSourceProbe"));
        assert!(js.contains("__ihuiTranslateState"));
        assert!(js.contains("__ihuiFind"));
        assert!(js.contains("__IHUI_READER_ON"));
        assert!(js.contains("__IHUI_READER_PREV_OVERFLOW"));
        let dock_src = include_str!("embedded_browser_dock.rs");
        let browser_src = include_str!("embedded_browser.rs");
        let dock_hide = dock_src.find(".initialization_script(crate::embedded_browser_agent_tools::HELPER_HIDE_JS)").unwrap();
        let dock_bar = dock_src.find(".initialization_script(crate::embedded_browser::bar_js_agent_only(&token))").unwrap();
        assert!(dock_hide < dock_bar);
        let browser_hide = browser_src.find(".initialization_script(crate::embedded_browser_agent_tools::HELPER_HIDE_JS)").unwrap();
        let browser_bar = browser_src.find(".initialization_script(bar_js_with_token(&sentinel_token))").unwrap();
        assert!(browser_hide < browser_bar);
        assert!(!TRANSLATE_RESTORE_SCRIPT.contains("delete __ihuiTranslateState"));
        assert!(TRANSLATE_RESTORE_SCRIPT.contains("__ihuiTranslateState = null"));
    }

    #[test]
    fn dock_worker_wrapper_serves_shared_and_dedicated_worker_scripts() {
        let mut spec = default_container();
        spec.id = "worker-wrap-test-9931".to_string();
        spec.locale = Some("de-DE".to_string());
        spec.cpu_cores = Some(8);
        let js = container_fingerprint_script(&spec).unwrap();
        assert!(js.contains("__ihuiWorkerPrelude"));
        assert!(js.contains("buildWrappedUrl"));
        assert!(js.contains("__ihuiWorkerLocPatched"));
        assert!(js.contains("__ihuiLocBlobFallback"));
        assert!(js.contains("__ihuiSharedConnectBridge"));
        assert!(js.contains("Illegal invocation"));
        assert!(js.contains("__ihuiWorkerErrorStackPatched"));
        assert!(js.contains("__ihuiPerfWrapSanitized"));
        assert!(js.contains("__ihuiPerfOrigFromWrapper"));
        assert!(js.contains("buildWrappedUrl(url, 'worker', isModule)"));
        assert!(!js.contains("ServiceWorkerContainer.prototype"));

        let tab_id = 9931u64;
        sync_dock_request_identity(
            tab_id,
            Some(&spec),
            Some("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"),
        );
        let shared_uri = "http://probe.test/sw.js?__ihui_worker_wrap=1&__ihui_worker_kind=shared&__ihui_worker_module=0&__ihui_worker_orig=http%3A%2F%2Fprobe.test%2Fsw.js";
        let shared = dock_worker_wrapper_script(tab_id, shared_uri).expect("shared wrapper");
        assert!(shared.contains("__ihuiWorkerPrelude"));
        assert!(shared.contains("const __IHUI_ORIG_BASE_URL__ = \"http://probe.test/sw.js\";"));
        assert!(shared.contains("importScripts(\"http://probe.test/sw.js\");"));

        let module_uri = "http://probe.test/sw.js?__ihui_worker_wrap=1&__ihui_worker_kind=shared&__ihui_worker_module=1&__ihui_worker_orig=http%3A%2F%2Fprobe.test%2Fsw.js";
        let module = dock_worker_wrapper_script(tab_id, module_uri).expect("module shared wrapper");
        assert!(module.contains("await import(\"http://probe.test/sw.js\");"));
        assert!(!module.contains("importScripts("));

        let worker_uri = "http://probe.test/dw.js?__ihui_worker_wrap=1&__ihui_worker_kind=worker&__ihui_worker_module=0&__ihui_worker_orig=http%3A%2F%2Fprobe.test%2Fdw.js";
        let worker = dock_worker_wrapper_script(tab_id, worker_uri).expect("dedicated worker wrapper");
        assert!(worker.contains("__ihuiWorkerPrelude"));
        assert!(worker.contains("const __IHUI_ORIG_BASE_URL__ = \"http://probe.test/dw.js\";"));
        assert!(worker.contains("importScripts(\"http://probe.test/dw.js\");"));

        let worker_module_uri = "http://probe.test/dw.mjs?__ihui_worker_wrap=1&__ihui_worker_kind=worker&__ihui_worker_module=1&__ihui_worker_orig=http%3A%2F%2Fprobe.test%2Fdw.mjs";
        let worker_module = dock_worker_wrapper_script(tab_id, worker_module_uri).expect("module dedicated worker wrapper");
        assert!(worker_module.contains("await import(\"http://probe.test/dw.mjs\");"));
        assert!(!worker_module.contains("importScripts("));

        assert!(dock_worker_wrapper_script(
            tab_id,
            "http://probe.test/sw.js?__ihui_worker_wrap=1&__ihui_worker_kind=service&__ihui_worker_orig=http%3A%2F%2Fprobe.test%2Fsw.js"
        )
        .is_none());

        assert!(dock_worker_wrapper_script(tab_id, "http://probe.test/sw.js").is_none());
        assert!(dock_worker_wrapper_script(
            tab_id,
            "http://probe.test/sw.js?__ihui_worker_wrap=1&__ihui_worker_kind=other&__ihui_worker_orig=http%3A%2F%2Fprobe.test%2Fsw.js"
        )
        .is_none());
        sync_dock_request_identity(tab_id, None, None);
        assert!(dock_worker_wrapper_script(tab_id, shared_uri).is_none());
        assert_eq!(worker_prelude_hash("a"), worker_prelude_hash("a"));
        assert_ne!(worker_prelude_hash("a"), worker_prelude_hash("b"));
        let dock_src = include_str!("embedded_browser_dock.rs");
        assert!(dock_src.contains("Target.sendMessageToTarget"));
        assert!(dock_src.contains("patch_container_service_workers"));
        assert!(dock_src.contains("service_worker_watch_alive"));
        assert!(dock_src.contains("Target.setAutoAttach"));
        assert!(dock_src.contains("handle_service_worker_attached"));
        assert!(dock_src.contains("Runtime.runIfWaitingForDebugger"));
        assert!(dock_src.contains("Page.getFrameTree"));
        assert!(dock_src.contains("collect_dock_frame_origins"));
        assert!(dock_src.contains("Target.receivedMessageFromTarget"));
        assert!(dock_src.contains("service_worker_eval_waiters"));
        assert!(service_worker_eval_ok(
            r#"{"id":7401,"result":{"result":{"type":"undefined"}}}"#
        ));
        assert!(!service_worker_eval_ok(
            r#"{"id":7401,"error":{"code":-32000,"message":"Cannot find default execution context"}}"#
        ));
        assert!(!service_worker_eval_ok(
            r#"{"id":7401,"result":{"result":{},"exceptionDetails":{"text":"err"}}}"#
        ));
        let mut frame_origins = std::collections::HashSet::new();
        collect_dock_frame_origins(
            &json!({
                "frame": { "url": "https://top.test/app" },
                "childFrames": [
                    { "frame": { "url": "https://widget.test/embed" } },
                    { "frame": { "url": "about:blank" } },
                    { "frame": { "url": "blob:https://blob.test/0f1e2d3c" } },
                    { "frame": { "url": "filesystem:https://fs.test/temporary/doc.html" } },
                    { "frame": { "url": "about:srcdoc", "securityOrigin": "https://srcdoc.test" } }
                ]
            }),
            &mut frame_origins,
        );
        assert!(frame_origins.contains("https://top.test"));
        assert!(frame_origins.contains("https://widget.test"));
        assert!(frame_origins.contains("https://blob.test"));
        assert!(frame_origins.contains("https://fs.test"));
        assert!(frame_origins.contains("https://srcdoc.test"));
        assert_eq!(frame_origins.len(), 5);
        let gen = arm_service_worker_watch(987654);
        assert!(service_worker_watch_alive(987654, gen));
        assert!(!service_worker_watch_alive(987654, gen.saturating_sub(1)));
    }

    #[test]
    fn popup_target_container_inherits_opener_tab_not_active() {
        let tab = |id: u64, container: &str| DockTab {
            id,
            url: String::new(),
            title: String::new(),
            active: false,
            favicon: String::new(),
            muted: false,
            pinned: false,
            discarded: false,
            container: container.to_string(),
            background: false,
        };
        let tabs = vec![tab(1, "default"), tab(2, "mac-de"), tab(3, "   ")];
        assert_eq!(popup_target_container_for(&tabs, 2, "default"), "mac-de");
        assert_eq!(popup_target_container_for(&tabs, 3, "default"), "default");
        assert_eq!(popup_target_container_for(&tabs, 99, "default"), "default");
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
