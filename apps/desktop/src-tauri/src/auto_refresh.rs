// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 线上前端自动刷新 + 断网兜底(2026-09-17 薄壳化配套,同日极致化修订)。
//! 2026-09-22 抖动修复:探活改为「同轮重试 + 连续失败阈值」滞回判定。
//!
//! 薄壳模式下 main 窗口的加载地址由 tauri.conf.json / `--config` 覆盖决定:
//! 1. [启动序列·永不白屏] main 窗口 conf `visible: false`,本模块探活(≤2 次,单次超时 12s)后:
//!    在线 → show(远程页已在后台加载);离线 → 切内置 `offline://` 兜底页 + show。
//! 2. [自动刷新] 每 3 分钟抓取线上 HTML,提取首个 `/_next/static/` 资源路径段为
//!    构建指纹(Next16 随机 chunk 命名,部署后必变、不含时间戳,零误报)。
//!    指纹变化 → 若窗口聚焦则挂起 pending,失焦后自动 `location.reload()`,
//!    不打断正在进行的对话;防抖 10 分钟防反复部署干扰。
//! 3. [断网守卫] 每 15 秒 HEAD 健康检查;同轮内最多重试 2 次(间隔 2s),
//!    仅当**连续 3 轮**(≈45s)全部失败才切 offline 页;恢复只需单次成功,
//!    且优先回跳「切离线前用户所在地址」而非一律回首页。
//! 4. [通知] 离线/恢复/热刷新经系统通知告知(tauri_plugin_notification)。

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, Instant};

use tauri::{Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_updater::UpdaterExt;

/// 离线兜底页地址(与后端基址无关,任何窗口 origin 下都加载它)
const OFFLINE_URL: &str = "http://offline.localhost/index.html";
/// 健康检查间隔(秒)
const HEALTH_SECS: u64 = 15;
/// 单轮探活的最大尝试次数:瞬时抖动多为单次失败,同轮重试一次即可滤掉绝大多数
const PROBE_ATTEMPTS: u32 = 2;
/// 单轮内两次尝试之间的间隔(秒)
const PROBE_RETRY_GAP_SECS: u64 = 2;
/// 连续失败阈值:连续 N 轮探活全部失败才判定离线(3 × 15s ≈ 45s)。
///
/// 2026-09-22 修复「页面反复抖动」:
/// 原实现是「单次失败即切离线页」——真机日志
/// (`%LOCALAPPDATA%\com.ihui.desktop\logs\智汇AI.log`)实测 41 分钟内 8 次
/// 「切离线 → 约 30s 后切回」,每次都是**单轮瞬时失败**(同机直连与走本地代理
/// 各测 8 次均 200 / ≤1.04s,证明底层只是低概率抖动),却把用户整页替换掉
/// (未发送内容、当前会话路由全部丢失)。改为滞回判定:单次失败只计数不动页面。
const OFFLINE_AFTER_FAILS: u32 = 3;
/// 每 N 轮健康检查做一次构建指纹轮询(12 × 15s = 3 分钟)
const REFRESH_EVERY_ROUNDS: u32 = 12;
/// 热刷新防抖(秒):两次 reload 至少间隔 10 分钟
const RELOAD_DEBOUNCE_SECS: u64 = 600;
/// 前端指纹抓取的响应体上限(字节,512 KB)。
///
/// 指纹只出现在 HTML 首个 `/_next/static/` 片段处,正常页面远小于此值;
/// 超限视为异常页(错误页/代理注入页/超大响应),放弃本轮而不是整段读进内存。
const FINGERPRINT_MAX_BODY_BYTES: u64 = 512 * 1024;
/// 常驻循环准入的轮询步长(毫秒)。
///
/// 与 lib.rs 启动健康门的 `STARTUP_HEALTH_GATE_POLL_MS` 取同一档:两边判的是**同一枚**
/// 就绪标志,步长不同只会让"谁先看见"变得不可解释(票 P1 僵尸实例,2026-10-22)。
const LOOP_ADMISSION_POLL_MS: u64 = 200;

// ── 探活结果分级(2026-11-12 立)──
// 网络不可达 / 服务端 5xx / 出口门拒绝过去被一律折叠成 false,服务端维护被误报成
// 「网络连接不可用」。此后通知、窗口标题、离线页文案按档显示,真相源只此一份枚举。

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ProbeOutcome {
    Healthy,
    Unreachable,
    ServerError(u16),
    GateDenied,
}

impl ProbeOutcome {
    pub(crate) fn is_healthy(&self) -> bool {
        matches!(self, Self::Healthy)
    }

    /// 枚举的可序列化投影(code / status_code / from_code):当前分级文案走进程内状态,
    /// 这组逆函数由 roundtrip 单测钉住,保留给后续 query / IPC 通道复用,故放行 dead_code。
    #[allow(dead_code)]
    pub(crate) fn code(&self) -> &'static str {
        match self {
            Self::Healthy => "healthy",
            Self::Unreachable => "unreachable",
            Self::ServerError(_) => "server",
            Self::GateDenied => "gate",
        }
    }

    #[allow(dead_code)]
    pub(crate) fn status_code(&self) -> u16 {
        match self {
            Self::ServerError(s) => *s,
            _ => 0,
        }
    }

    #[allow(dead_code)]
    pub(crate) fn from_code(code: &str, status: u16) -> Self {
        match code {
            "healthy" => Self::Healthy,
            "unreachable" => Self::Unreachable,
            "server" => Self::ServerError(status),
            "gate" => Self::GateDenied,
            _ => Self::Unreachable,
        }
    }

    pub(crate) fn notice_body(&self) -> String {
        match self {
            Self::Healthy => "连接正常".to_string(),
            Self::Unreachable => "云端服务暂不可用,已切换到连接页并自动重试".to_string(),
            Self::ServerError(_) => "云端服务正在恢复,已切换到连接页并自动重试".to_string(),
            Self::GateDenied => "云端服务连接暂时受限,已切换到连接页并自动重试".to_string(),
        }
    }

    pub(crate) fn title_suffix(&self) -> &'static str {
        match self {
            Self::Healthy => "在线",
            Self::Unreachable | Self::ServerError(_) | Self::GateDenied => {
                "服务恢复中,自动重试"
            }
        }
    }

    pub(crate) fn page_reason_label(&self) -> &'static str {
        match self {
            Self::Healthy => "运行正常",
            Self::Unreachable => "暂时无法连接",
            Self::ServerError(_) => "服务恢复中",
            Self::GateDenied => "连接暂时受限",
        }
    }

    /// 页面主状态区的语义色档。只决定视觉强调，不改变探活分级本身。
    pub(crate) fn page_tone(&self) -> &'static str {
        match self {
            Self::Healthy => "ok",
            Self::Unreachable => "warn",
            Self::ServerError(_) => "info",
            Self::GateDenied => "warn",
        }
    }

    pub(crate) fn page_detail(&self) -> String {
        match self {
            Self::Healthy => "云端服务连接正常，正在进入工作区。".to_string(),
            Self::Unreachable => {
                "云端服务暂时不可用，系统正在自动恢复，请稍候。".to_string()
            }
            Self::ServerError(_) => {
                "云端服务正在恢复，系统会自动重试，请稍候。".to_string()
            }
            Self::GateDenied => {
                "当前无法连接云端服务，系统会自动重试，请稍候。".to_string()
            }
        }
    }

    pub(crate) fn page_heading(&self) -> &'static str {
        match self {
            Self::Healthy => "服务已恢复",
            Self::Unreachable | Self::ServerError(_) | Self::GateDenied => "正在恢复服务",
        }
    }
}

/// 当前记录的探针结果(进程内状态):offline 协议据此渲染分级文案,导航 URL 保持不变,
/// 无需解析 query。读写都用 into_inner 兜底 poison,不让一次 panic 毒死整条离线链。
static LAST_PROBE_OUTCOME: std::sync::Mutex<ProbeOutcome> =
    std::sync::Mutex::new(ProbeOutcome::Unreachable);

pub(crate) fn set_last_probe_outcome(outcome: ProbeOutcome) {
    *LAST_PROBE_OUTCOME
        .lock()
        .unwrap_or_else(|e| e.into_inner()) = outcome;
}

pub(crate) fn last_probe_outcome() -> ProbeOutcome {
    *LAST_PROBE_OUTCOME
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

/// offline 协议入口:把内嵌 HTML 的占位符按当前探针结果与主题替换后返回。
/// 只做纯字符串替换,HTML 内容里的换行不额外处理;替换后不得残留任何占位符。
/// 副作用:消费一次「立即重新检测」回执标志(单次显示,再刷新回到默认提示)。
pub(crate) fn render_offline_page(theme: &str) -> String {
    let outcome = last_probe_outcome();
    let detail = outcome.page_detail();
    let theme = normalize_offline_theme(Some(theme));
    let retry_note = if take_retry_ack() {
        "已重新连接；恢复后自动进入工作区"
    } else {
        "每 15 秒自动重试，也可以立即重新连接"
    };
    include_str!("../offline/index.html")
        .replace("{{OFFLINE_THEME}}", theme)
        .replace("{{OFFLINE_STATE_TONE}}", outcome.page_tone())
        .replace("{{OFFLINE_REASON_LABEL}}", outcome.page_reason_label())
        .replace("{{OFFLINE_HEADING}}", outcome.page_heading())
        .replace("{{OFFLINE_DETAIL}}", detail.as_str())
        .replace("{{OFFLINE_RETRY_NOTE}}", retry_note)
}

const OFFLINE_SERVICES: [(&str, &str); 8] = [
    ("postgres", "数据库"),
    ("api", "接口服务"),
    ("web", "网页服务"),
    ("api-router", "接口路由"),
    ("web-router", "网页路由"),
    ("ai", "智能服务"),
    ("tunnel", "公网隧道"),
    ("deploy-loop", "自动部署"),
];

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn service_row(name: &str, detail: &str, class: &str) -> String {
    format!(
        "<div class=\"service {class}\"><span class=\"service-dot\"></span><div class=\"service-body\"><div class=\"service-name\">{}</div><div class=\"service-state\">{}</div></div></div>",
        escape_html(name),
        escape_html(detail)
    )
}

fn offline_service_snapshot() -> (String, String, String, u8) {
    let state_dir = std::env::var("IHUI_STATE_DIR")
        .unwrap_or_else(|_| "D:\\DevEnv\\state".to_string());
    let path = std::path::Path::new(&state_dir).join("production-guard.json");
    let fresh = std::fs::metadata(&path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|mtime| std::time::SystemTime::now().duration_since(mtime).ok())
        .map(|age| age < std::time::Duration::from_secs(180))
        .unwrap_or(false);
    let parsed = std::fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<serde_json::Value>(&raw).ok());

    if !fresh {
        let rows = OFFLINE_SERVICES
            .iter()
            .map(|(_, name)| service_row(name, "等待新一轮巡检", "starting"))
            .collect::<Vec<_>>()
            .join("");
        return (
            rows,
            "等待新一轮巡检".to_string(),
            "正在启动".to_string(),
            0,
        );
    }

    let Some(value) = parsed else {
        let rows = OFFLINE_SERVICES
            .iter()
            .map(|(_, name)| service_row(name, "等待新一轮巡检", "starting"))
            .collect::<Vec<_>>()
            .join("");
        return (
            rows,
            "等待新一轮巡检".to_string(),
            "正在启动".to_string(),
            0,
        );
    };

    let mut rows = String::new();
    if let Some(checks) = value.get("checks").and_then(|v| v.as_array()) {
        for check in checks {
            let name = check.get("name").and_then(|v| v.as_str()).unwrap_or("服务");
            let detail = check.get("detail").and_then(|v| v.as_str()).unwrap_or("状态未知");
            let status = check.get("status").and_then(|v| v.as_str()).unwrap_or("starting");
            let class = match status {
                "ok" => "ok",
                "warn" => "warn",
                "fail" => "fail",
                _ => "starting",
            };
            rows.push_str(&service_row(name, detail, class));
        }
    }

    if rows.is_empty() {
        rows = OFFLINE_SERVICES
            .iter()
            .map(|(_, name)| service_row(name, "等待新一轮巡检", "starting"))
            .collect::<Vec<_>>()
            .join("");
    }

    let ok = value
        .get("summary")
        .and_then(|v| v.get("ok"))
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    let total = value
        .get("summary")
        .and_then(|v| v.get("total"))
        .and_then(|v| v.as_u64())
        .unwrap_or(OFFLINE_SERVICES.len() as u64);
    let progress = if total == 0 {
        0
    } else {
        ((ok.min(total) * 100) / total) as u8
    };
    let last_check = value
        .get("lastCheckAt")
        .and_then(|v| v.as_str())
        .map(|s| {
            s.get(11..19)
                .map(|clock| format!("{clock}"))
                .unwrap_or_else(|| s.to_string())
        })
        .unwrap_or_else(|| "刚刚".to_string());
    let summary = format!("{ok} / {total} 项正常");
    (rows, last_check, summary, progress)
}

/// 离线页「立即重新检测」请求(单次闩锁)。由 offline 协议置位,
/// 常驻循环下一轮读走后清零;RETRY_ACK 只管页面那句一次性回执。
static IMMEDIATE_PROBE: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);
static RETRY_ACK: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

pub(crate) fn request_immediate_probe() {
    IMMEDIATE_PROBE.store(true, Ordering::Release);
    RETRY_ACK.store(true, Ordering::Release);
}

fn take_retry_ack() -> bool {
    RETRY_ACK.swap(false, Ordering::AcqRel)
}

fn take_immediate_probe_request() -> bool {
    IMMEDIATE_PROBE.swap(false, Ordering::AcqRel)
}

/// 离线页只认两档主题;未知值一律回落亮色,不把用户原始 query 带进页面。
pub(crate) fn normalize_offline_theme(raw: Option<&str>) -> &'static str {
    let normalized = raw.unwrap_or("").trim().to_ascii_lowercase();
    match normalized.as_str() {
        "dark" => "dark",
        "light" => "light",
        _ => "light",
    }
}

/// 从 `?theme=...` query 读主题;没带主题时回落到当前工作区/系统主题。
pub(crate) fn resolved_offline_theme(query: Option<&str>) -> &'static str {
    if let Some(query) = query {
        for part in query.split('&') {
            if let Some(value) = part.strip_prefix("theme=") {
                match value.trim().to_ascii_lowercase().as_str() {
                    "dark" => return "dark",
                    "light" => return "light",
                    _ => break,
                }
            }
        }
    }
    current_offline_theme()
}

/// 当前工作区的主题:优先用窗口顶栏像素实测（用户眼前的真实档），其次网页最近一次
/// 显式上报，最后读 Windows 系统的 `AppsUseLightTheme`。启动探活发生在线上页加载之前时，
/// 可能只有系统档；像素实测能纠正"上报仍是上一轮浅色"的过期值。
pub(crate) fn current_offline_theme() -> &'static str {
    #[cfg(target_os = "windows")]
    if let Some(dark) = crate::window_chrome::sampled_theme_is_dark("main") {
        return if dark { "dark" } else { "light" };
    }
    #[cfg(target_os = "windows")]
    if let Some(dark) = crate::window_chrome::reported_theme_is_dark("main") {
        return if dark { "dark" } else { "light" };
    }
    if system_prefers_dark() {
        "dark"
    } else {
        "light"
    }
}

#[cfg(target_os = "windows")]
fn system_prefers_dark() -> bool {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ};
    use winreg::RegKey;
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey_with_flags(
            "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
            KEY_READ,
        )
        .ok()
        .and_then(|key| key.get_value::<u32, _>("AppsUseLightTheme").ok())
        .map(|light| light == 0)
        .unwrap_or(false)
}

#[cfg(not(target_os = "windows"))]
fn system_prefers_dark() -> bool {
    false
}

/// 离线页导航地址:主题必须进 query,页面和原生窗控才有同一个事实源。
pub(crate) fn offline_url(theme: &str) -> String {
    format!(
        "{OFFLINE_URL}?theme={}",
        normalize_offline_theme(Some(theme))
    )
}

/// 离线页「立即重试」用的带参地址:保留主题,避免重试一次又回到另一档配色。
pub(crate) fn offline_retry_url(theme: &str) -> String {
    format!(
        "{OFFLINE_URL}?theme={}&retry=1",
        normalize_offline_theme(Some(theme))
    )
}

/// 常驻循环准入判据(纯函数,便于单测)。
///
/// 立因(2026-10-22,票 P1 僵尸实例):tauri-runtime-wry 2.11.4 的 `Message::CreateWebview`
/// 失败时只在 `handle_user_message` 里写一行 `log::error!`,而 `create_webview()` 照旧返回
/// `Ok(DetachedWebview)` ⇒ 窗口注册表里 main 仍在、`get_webview_window("main")` 照旧回
/// Some。于是"有没有窗口"这条判据分不出"有没有渲染端",旧实现在创建失败后照常进常驻
/// 循环,对一个不存在的渲染端 eval/探活,并一直占住 EBWebView 数据目录(下一次启动跟着
/// 撞锁)—— 这正是"僵尸实例"的形态。
///
/// 唯一活着的那一头是"主文档加载完成过"(lib.rs 的 `MAIN_PAGE_READY`,与启动健康门
/// 同一枚标志):没加载完成就一次都不该跑;已收到停机请求同理(健康门已判出半启动)。
fn should_enter_resident_loop(page_ready: bool, shutdown: bool) -> bool {
    page_ready && !shutdown
}

/// 后端基址(2026-10-13 立,桌面端「开发后端」联调)。
///
/// 单一真源 = main 窗口的 origin,**不再硬编码线上**:
/// - 窗口 `https://aizhs.top`(生产薄壳常态)⇒ 三个值与旧常量逐字节等价;
/// - 窗口 `http://localhost:8801`(`pnpm dev:desktop:saas` 开发后端联调,
///   见 scripts/desktop-dev-saas.mjs)⇒ 探活/指纹/离线恢复全部指向本机
///   后端(next dev rewrites → api 8802 / ai-service 8803),不会出现
///   「本地后端在跑、却拿线上生产当探活目标」的假离线,恢复时也不会被顶回线上首页。
///
/// ⚠ 读取时机(2026-10-13 CDP 实证):setup 期 WebView2 的 `Source` 还没提交首次
/// 导航,`w.url()` 是 `about:blank`/空串。必须经 `effective_main_window_url`
/// 回落**配置初始 URL**(`--config` 覆盖在编译期已合进内嵌配置),否则 dev 后端
/// 会静默退回生产默认。
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct BackendBase {
    /// 构建指纹轮询目标 + 离线恢复回跳目标(origin 根路径)
    pub(crate) frontend_url: String,
    /// 健康检查目标(origin + /api/health)
    pub(crate) health_url: String,
    /// 可恢复地址判据:窗口 origin 前缀(跨「离线→在线」保留用户所在页用)
    pub(crate) origin_prefix: String,
}

impl Default for BackendBase {
    /// 生产默认(线上薄壳)。窗口 URL 取不到 / 非 http(s) 时退回这里 ——
    /// 线上薄壳是唯一已知生产形态,猜错方向的代价仅是 dev 期间探活打向生产,
    /// 而 dev 后端的正规入口本来就是显式改窗口 URL。
    fn default() -> Self {
        Self {
            frontend_url: "https://aizhs.top/".to_string(),
            health_url: "https://aizhs.top/api/health".to_string(),
            origin_prefix: "https://aizhs.top".to_string(),
        }
    }
}

/// 从 main 窗口当前 URL 解析后端基址(纯函数,便于单测)。
///
/// 只认 http/https:自定义协议(tauri:// / offline:// 等)没有可探活的后端,
/// 一律退回生产默认。origin 取 `scheme://host[:port]`,**不含路径** ——
/// 窗口在 `/agents?x=1` 与在 `/` 必须得到同一个基址。
pub(crate) fn resolve_backend_base(window_url: Option<&tauri::Url>) -> BackendBase {
    let Some(url) = window_url else {
        return BackendBase::default();
    };
    if url.scheme() != "http" && url.scheme() != "https" {
        return BackendBase::default();
    }
    // 占位页(离线兜底 / 本地协议壳)不是用户站点:拿它的 origin 当后端基址会得到
    // 永远探不通的目标(见 `is_placeholder_page` 头注)。按「活 URL 未就绪」处理。
    if is_placeholder_page(url) {
        return BackendBase::default();
    }
    // http(s) 的 origin 恒为 scheme://host[:port](无尾斜杠、无路径)
    let origin = url.origin().ascii_serialization();
    // 2026-12-04 修:前端回跳地址必须保留原路径 —— 曾硬编码 `{origin}/`,
    // 导致任何非首页入口(如远程控制联调的 /remote)在探活成功后被强行拽回首页。
    // 生产薄壳路径恒为 `/`,行为与旧实现逐字节等价。
    let path = url.path();
    let query = url.query().map(|q| format!("?{q}")).unwrap_or_default();
    BackendBase {
        health_url: format!("{origin}/api/health"),
        frontend_url: format!("{origin}{path}{query}"),
        origin_prefix: origin,
    }
}

/// main 窗口在**配置**里的初始 URL —— setup 期活 URL 还不可读时的真源。
///
/// 只认 `WebviewUrl::External`:薄壳态 main 窗口永远是绝对地址(线上
/// `https://aizhs.top/`,或开发后端联调的 `http://localhost:8801/`)。
/// 后者由 `scripts/desktop-dev-saas.mjs` 经 `tauri dev --config` 覆盖,而
/// `--config` 的合并发生在**编译期**(tauri-codegen 读 `TAURI_CONFIG` env 后
/// `json_patch::merge` 进内嵌配置),所以运行期 `app.config()` 拿到的一定是
/// 覆盖后的值 —— 2026-10-13 CDP 实证:webview 命令行里的
/// `--remote-debugging-port=9333`(同一次 `--config` 传的)确实生效了。
///
/// `App(PathBuf)`(相对路径)在 dev 下要再拼 `build.devUrl`、生产下拼
/// `frontendDist`,不在本模块职责内,返回 None 让调用方回落生产默认。
pub(crate) fn configured_main_window_url(config: &tauri::Config) -> Option<tauri::Url> {
    let win = config.app.windows.iter().find(|w| w.label == "main")?;
    match &win.url {
        tauri::WebviewUrl::External(url) => Some(url.clone()),
        // 2026-12-28(冷启动外链对标 Chrome):带外链参数冷启动时主窗配置被临时换成
        // 本地引导页 cold-boot.html，这里还原成配置原本的线上首页，供探活/指纹/
        // 离线恢复/悬浮窗等所有取基址的链路复用（绝不把引导页当站点）。
        tauri::WebviewUrl::App(path) if path.ends_with("cold-boot.html") => {
            crate::cold_boot_original_home_url()
        }
        _ => None,
    }
}

/// 占位页 host —— 壳自己的离线兜底页与 Tauri 本地协议壳,两者都**不是**用户所在的站点。
///
/// 立因(2026-12-04 真机自检实测):主窗被离线兜底页接管后 `w.url()` =
/// `http://offline.localhost/index.html`,旧实现照它算后端基址 ⇒ 探活目标变成
/// `http://offline.localhost/api/health`。这个目标既不是后端(是本机内嵌页),
/// 又被出口门按 `.localhost` 后缀判拒 ⇒ 永远判离线 ⇒ 再次切兜底页,形成
/// 「离线 → 切兜底页 → 拿兜底页当后端 → 更离线」的死循环(实测主窗被反复导航,
/// 注入的 IPC 探针变量每次随整页替换被抹掉)。
pub(crate) fn is_placeholder_page(url: &tauri::Url) -> bool {
    matches!(
        url.host_str(),
        Some(h) if h.eq_ignore_ascii_case("offline.localhost")
            || h.eq_ignore_ascii_case("tauri.localhost")
    ) || url.path().ends_with("/cold-boot.html")
}

/// main 窗口"当前应处"的 URL 与来源标注:活 URL 仅在**已是 http(s)** 时采纳,
/// 否则退回配置初始 URL。
///
/// 为什么不能只读活 URL(2026-10-13 CDP 实证踩坑):
/// setup 期 WebView2 的 `Source` 尚未提交首次导航,`w.url()` 拿到的是
/// `about:blank`(或空串解析失败)。旧写法
/// `app.get_webview_window("main").and_then(|w| w.url().ok())` 于是变 None,
/// 回落生产默认 ⇒ 开发后端联调时探活打向线上生产、离线恢复把用户顶回线上首页。
/// 而窗口导航历史第 0 条明明是 `http://localhost:8801/`(`--config` 覆盖已生效),
/// 纯粹是读取时机太早 —— 与"页面加载失败"无关,是读取面的缺陷。
///
/// 返回的来源串只进日志,用于上线后一眼区分"读了活 URL"还是"回落了配置"。
fn effective_main_window_url(app: &tauri::AppHandle) -> Option<(tauri::Url, &'static str)> {
    // IHUI_WEB_URL 显式覆盖(本地联调):与 master_float_base 同一口径。
    // 只在前端联调时设置,生产壳不设 ⇒ 行为不变;设置后探活/恢复目标跟随该地址,
    // 避免本机联调时生产后端抖动把主窗踢去离线兜底页。
    if let Ok(raw) = std::env::var("IHUI_WEB_URL") {
        let raw = raw.trim();
        if !raw.is_empty() {
            if let Ok(url) = tauri::Url::parse(raw) {
                if (url.scheme() == "http" || url.scheme() == "https") && !is_placeholder_page(&url) {
                    return Some((url, "IHUI_WEB_URL 环境变量"));
                }
            }
        }
    }
    if let Some(w) = app.get_webview_window("main") {
        if let Ok(url) = w.url() {
            if (url.scheme() == "http" || url.scheme() == "https") && !is_placeholder_page(&url) {
                return Some((url, "窗口当前 URL"));
            }
        }
    }
    configured_main_window_url(app.config()).map(|url| (url, "配置初始 URL(活 URL 尚未就绪)"))
}

/// 从线上 HTML 提取构建指纹。
/// 2026-09-17 修订:Next16 线上 chunk 为随机命名(如 chunks/0kfiffa3czsbc.css),
/// 无 main-app- 前缀——改为取首个 `/_next/static/` 资源路径段(部署后必变,零误报)。
/// 2026-11-29 修订(票:桌面端「应用更新 / 立即更新」卡片反复出现):
/// 旧实现只取**首个** `/_next/static/` 段,线上那一段正好是 `chunks/<hash>.css` ——
/// 而 Next 的 CSS chunk 名是**内容哈希**,只改 JS 的部署根本不会让它变 ⇒ 指纹不变 ⇒
/// 常驻循环永不换页 ⇒ 渲染端一直跑旧 bundle,只能靠 web 那张手动卡片提示用户点。
/// 改为「首段 + **全量 chunk 集哈希**」指纹。
///
/// 2026-11-30 三次修订(两次实测都被同一类坑咬到):
///   · 首个 .js 是框架 polyfill(`chunks/1xyaj8wvocyiz.js`) —— 名恒定;
///   · 末枚 .js 也可能是两次构建之间**内容未变**的框架 chunk(实测 41o4ue6f9eg54.js 跨两版恒定)。
/// 只要挑"某一枚"就有挑到恒定 chunk 的风险。这里改成对**整份 HTML 里出现的全部**
/// `/_next/static/` 段按出现顺序做 FNV-1a 64 位哈希:任何一枚 chunk 增删/改名/换内容哈希
/// 都会让指纹变,不存在"恰好挑中不变那枚"的漏检形态。首段仍保留在指纹里便于人看日志。
fn extract_frontend_fingerprint(html: &str) -> Option<String> {
    let segs = next_static_segments(html);
    let first = segs.first()?;
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for seg in &segs {
        for b in seg.as_bytes() {
            hash ^= u64::from(*b);
            hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
        }
        // 段与段之间混入分隔符,避免 ["ab","c"] 与 ["a","bc"] 哈希相撞。
        hash ^= 0x1f;
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    Some(format!("{first}|{hash:016x}"))
}

/// 扫出 HTML 里所有合法的静态资源段(按前缀分组、组内按出现顺序)。
///
/// 2026-12-23:线上 HTML 已由边缘层改写成 `/__edge/...` 资源(js/head-*.js、
/// css/css-*.css、chunks/static/chunks/*.js……),整份 HTML 里 `/_next/static/`
/// 出现 0 次。旧实现只认 `/_next/static/` ⇒ 永远提取不到指纹 ⇒ baseline 恒为
/// None ⇒ `refresh_baseline` 每轮(约 15s)都去抓一次整页 HTML 并刷 WARN
/// 「未能从 HTML 提取构建指纹」。两族前缀都认,文件名里的内容哈希照旧纳入整集哈希。
fn next_static_segments(html: &str) -> Vec<String> {
    const PREFIXES: [&str; 2] = ["/_next/static/", "/__edge/"];
    let mut out = Vec::new();
    for key in PREFIXES {
        let mut from = 0usize;
        while let Some(rel) = html[from..].find(key) {
            let start = from + rel + key.len();
            from = start;
            let rest = &html[start..];
            let Some(end) = rest.find(|c: char| {
                c == '"' || c == '\'' || c == ')' || c == ' ' || c == '\\' || c == '<'
            }) else {
                continue;
            };
            let seg = &rest[..end];
            let ok = !seg.is_empty()
                && seg.len() <= 120
                && seg
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || "-_./".contains(c));
            if ok {
                out.push(seg.to_string());
            }
        }
    }
    out
}

/// 系统通知唯一出口(在线/离线/热刷新三条链共用一份版式)。
/// 2026-10-21 提为 `pub(crate)`(票 L7220 P3):启动健康门判出"半启动"时要经**同一枚**
/// 出口说话 —— 通知面写第二份就等于给"用户能不能看见这条故障"再立一个会漂移的真相源。
pub(crate) fn notify(app: &tauri::AppHandle, title: &str, body: &str) {
    let _ = app
        .notification()
        .builder()
        .title(title)
        .body(body)
        .show();
}

/// 常驻循环停机请求(票 L7220 P3,2026-10-21 立)。
///
/// 立因:lib.rs 的启动健康门判出"webview 根本没建出来"那一型时,本模块的循环**已经
/// 起来了**(或即将起来),而它每轮都在对一个不存在的渲染端做 `eval`/`url()`——那既是
/// 静默浪费,也是"僵尸进程一直探活"的形态。清理动作没有第二处,只有这里能停。
///
/// 形态:单向闩锁,一次启动只跑一个常驻循环 ⇒ 不提供复位。`request_shutdown()` 之后
/// 循环最多再走完**当前那一轮**(探活是 await 的,不可打断),不会立刻中断在途请求 ——
/// 这是取舍,不是遗漏:强行打断 reqwest 在途请求换来的收益是零,代价是把"停机"变成
/// 一个会留半截状态的动作品。
static RESIDENT_LOOP_SHUTDOWN: AtomicBool = AtomicBool::new(false);

/// 请求常驻循环停机(由 lib.rs 的启动健康门在判定"半启动"后调用)。
pub(crate) fn request_shutdown() {
    RESIDENT_LOOP_SHUTDOWN.store(true, Ordering::SeqCst);
}

/// 常驻循环每一轮开头问一次:该收了吗。
pub(crate) fn shutdown_requested() -> bool {
    RESIDENT_LOOP_SHUTDOWN.load(Ordering::SeqCst)
}

/// 把字符串安全嵌入 JS 表达式(JSON 转义)。
/// 直接 `format!("location.href='{url}'")` 在 URL 含 `'` / `\` 时会破坏脚本并静默失效。
fn js_string(s: &str) -> String {
    serde_json::to_string(s).unwrap_or_else(|_| "\"\"".to_string())
}

// G-379,2026-10-07
/// 宿主发起整页导航前先触发"存草稿"——与 lib.rs CloseRequested 是**同一道闸**:
/// 那边注释原文"三种去向都照发…先存草稿"(无条件 `emit("desktop-before-close")`),
/// 而本模块的热刷新/离线切换同样由宿主掀掉渲染端,CloseRequested 根本不会走,
/// 那条 emit 一次都不发生 ⇒ 正在编辑的草稿随页面一起丢。导航前补发同一事件,
/// 前端消费链与关窗路径完全一致(use-desktop.ts listen → dispatchEvent → 存草稿)。
///
/// emit 是 fire-and-forget,而紧随的 eval 会立刻开始卸载页面 ⇒ 同一轮里 emit 必输给
/// unload,"发了事件"不等于"草稿存住"。故发完等一拍再返回,给监听链留落盘时间
/// (关窗路径有 prevent_close 顶着不缺这一拍,导航路径必须自己等)。失败只告警:
/// 存草稿闸与深链复位闸同纪律——闸失败不拦导航,导航照走,不能因存草稿卡死重连。
const DRAFT_FLUSH_GRACE: Duration = Duration::from_millis(200);

async fn emit_before_close_for_navigation(window: &tauri::WebviewWindow) {
    if let Err(e) = window.emit("desktop-before-close", ()) {
        log::warn!("[auto-refresh] 导航前 emit desktop-before-close 失败: {e}");
    }
    tokio::time::sleep(DRAFT_FLUSH_GRACE).await;
}

/// 壳**自身配置**的后端 origin —— 编译期内嵌配置,或启动期 `--config` 覆盖
/// (`app.config()` 读到的一定是合并后的值)。由机主/启动器决定,远程页面改写不了。
fn configured_backend_origin(app: &tauri::AppHandle) -> Option<String> {
    let url = configured_main_window_url(app.config())?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return None;
    }
    Some(url.origin().ascii_serialization())
}

fn url_origin(raw: &str) -> Option<String> {
    tauri::Url::parse(raw)
        .ok()
        .map(|u| u.origin().ascii_serialization())
}

/// 探活/指纹抓取的出口门前置:壳自身后端 origin 免门,其余原判。
///
/// 立因(2026-12-04 真机实测):出口门的内网段规则(`127.0.0.0/8`、`localhost`、
/// `.localhost`)是**硬规则**,而桌面端的开发后端本来就在回环上
/// (`--config` 把 main 窗口指向 `http://localhost:8801/`,而
/// `scripts/desktop-dev-saas.mjs` 从不设 `IHUI_EGRESS_ALLOW_DOMAINS`)。
/// 不放行这一枚,dev 壳每轮探活都被判 `internal-range` ⇒ 永远离线 ⇒ 首屏直接
/// 进兜底页;随后基址又被兜底页顶掉,形成死循环(见 `is_placeholder_page`)。
///
/// 安全边界:只豁免**启动配置里的那一枚 origin**;活 URL 导航到别的回环地址
/// 不享受豁免,仍走 `egress_gate` 原判 —— 不给"远程页面把窗口导到任意本机端口"
/// 开口子。
fn guard_shell_backend(app: &tauri::AppHandle, target: &str) -> Result<(), String> {
    if let Some(self_origin) = configured_backend_origin(app) {
        if url_origin(target).as_deref() == Some(self_origin.as_str()) {
            // 2026-12-26:这句以前每 15 秒健康探活都打一条 INFO，一天刷掉几万行/频繁触发日志轮转；
            // 同一「目标|后端 origin」只记一次首条，其余静默（放行行为不变）。
            static EXEMPT_LOGGED: std::sync::OnceLock<
                std::sync::Mutex<std::collections::HashSet<String>>,
            > = std::sync::OnceLock::new();
            let set = EXEMPT_LOGGED.get_or_init(|| {
                std::sync::Mutex::new(std::collections::HashSet::new())
            });
            let first = match set.lock() {
                Ok(mut g) => g.insert(format!("{target}|{self_origin}")),
                Err(_) => true,
            };
            if first {
                log::info!(
                    "[auto-refresh] {target} 是壳配置的后端 origin({self_origin})⇒ 免出口门(与显式放行等价)"
                );
            }
            return Ok(());
        }
    }
    crate::egress_gate::guard_egress_target(target)
}

/// 探活一次(HEAD /api/health),按失败档分级返回 `ProbeOutcome`:仅 2xx 为健康。
///
/// 出站前先过出口门(`egress_gate`,Z17 与 CLI 同源腿):enforce 档拒绝 ⇒ `GateDenied`
/// 并**具名**留痕,不静默把拒绝伪装成网络失败;请求发不出 ⇒ `Unreachable`;
/// 有响应但非 2xx ⇒ `ServerError(status)`;2xx ⇒ `Healthy`。
async fn probe_health(
    app: &tauri::AppHandle,
    client: &reqwest::Client,
    health_url: &str,
) -> ProbeOutcome {
    if let Err(denied) = guard_shell_backend(app, health_url) {
        log::warn!("[auto-refresh] 探活目标被出口门拒绝: {denied}");
        return ProbeOutcome::GateDenied;
    }
    match client.head(health_url).send().await {
        Ok(resp) => {
            let status = resp.status();
            if status.is_success() {
                ProbeOutcome::Healthy
            } else {
                ProbeOutcome::ServerError(status.as_u16())
            }
        }
        Err(_) => ProbeOutcome::Unreachable,
    }
}

/// 全失败一轮的合并判据只有这一份:ServerError > GateDenied > Unreachable。
/// 同档取 next,ServerError 同档取较大的 status;Healthy 不该出现在这条路径。
fn merge_probe_outcomes(prev: ProbeOutcome, next: ProbeOutcome) -> ProbeOutcome {
    fn rank(o: ProbeOutcome) -> u8 {
        match o {
            ProbeOutcome::Healthy => 3,
            ProbeOutcome::ServerError(_) => 2,
            ProbeOutcome::GateDenied => 1,
            ProbeOutcome::Unreachable => 0,
        }
    }
    if rank(prev) > rank(next) {
        return prev;
    }
    if rank(next) > rank(prev) {
        return next;
    }
    match (prev, next) {
        (ProbeOutcome::ServerError(a), ProbeOutcome::ServerError(b)) => {
            ProbeOutcome::ServerError(a.max(b))
        }
        _ => next,
    }
}

/// 单轮探活:同一轮内最多尝试 `PROBE_ATTEMPTS` 次,任一次成功即返回 `Healthy`。
/// 全失败时用 `merge_probe_outcomes` 合并 —— 失败档合并判据只有这一份。
///
/// 存在的意义:滤掉**单次瞬时报文丢失**。健康检查的结论会驱动"整页替换用户界面"
/// 这种破坏性动作,单次采样的误判代价远高于多打一次轻量 HEAD 请求。
async fn probe_health_with_retry(
    app: &tauri::AppHandle,
    client: &reqwest::Client,
    health_url: &str,
) -> ProbeOutcome {
    let mut merged = ProbeOutcome::Unreachable;
    for attempt in 1..=PROBE_ATTEMPTS {
        let outcome = probe_health(app, client, health_url).await;
        if outcome.is_healthy() {
            if attempt > 1 {
                log::info!("[auto-refresh] 探活第 {attempt} 次成功(已滤掉前序瞬时失败)");
            }
            return ProbeOutcome::Healthy;
        }
        merged = merge_probe_outcomes(merged, outcome);
        if attempt < PROBE_ATTEMPTS {
            tokio::time::sleep(Duration::from_secs(PROBE_RETRY_GAP_SECS)).await;
        }
    }
    merged
}

/// 「是否应从在线切到离线」—— 纯函数,便于单测。
///
/// 语义:连续失败轮数达到 `OFFLINE_AFTER_FAILS` 才切;单次失败只累计计数,不动用户页面。
/// 已处于离线态时恒为 false —— 否则每轮都会重复导航 + 重复弹通知。
fn should_go_offline(currently_offline: bool, consecutive_fails: u32) -> bool {
    !currently_offline && consecutive_fails >= OFFLINE_AFTER_FAILS
}

/// 「是否应从离线恢复到在线」—— 纯函数,便于单测。
///
/// 语义:单次成功即恢复。恢复侧刻意不做滞回 —— 停留在离线页对用户零价值,
/// 而误判恢复的代价只是"再多等一轮"(下一轮失败会重新走阈值判定)。
fn should_recover(currently_offline: bool, healthy: bool) -> bool {
    currently_offline && healthy
}

/// 离线前记下的「用户原本所在地址」能否作为恢复目标。
///
/// 必须落在窗口所在前端 origin 内,否则保留一个不可用地址会让恢复动作把用户送到
/// 错误站点。`origin_prefix` 由 `resolve_backend_base` 从窗口 URL 派生(生产 =
/// `https://aizhs.top`,开发后端联调 = `http://localhost:8801`)。
/// 注意前缀比对后必须紧跟 `/` 或结束 —— 否则 `https://aizhs.top.evil.com/` 也会命中。
fn is_resumable_url(url: &str, origin_prefix: &str) -> bool {
    match url.strip_prefix(origin_prefix) {
        Some(rest) => rest.is_empty() || rest.starts_with('/'),
        None => false,
    }
}

/// ── 更新检查世代互斥(G-698)──
///
/// 每小时静默链(本模块 `check_app_update`)与托盘→前端链(lib.rs emit + 前端
/// useUpdater)并存,两条链都可能「请求在飞时被新检查取代」。互斥范围必须覆盖
/// 「请求 + 结果处理」:每次发起检查先在此领取自增 checkId;结果/进度回调携带
/// 该 checkId,处理前与当前世代比对,不一致即旧世代迟到回调,一律作废
/// (不写任何状态、不触发任何副作用)。
static UPDATE_CHECK_GENERATION: AtomicU64 = AtomicU64::new(0);

/// 发起一次新的更新检查:世代 +1,返回本次检查的 checkId(回调据此比对)。
pub(crate) fn issue_update_check_id() -> u64 {
    UPDATE_CHECK_GENERATION.fetch_add(1, Ordering::SeqCst) + 1
}

/// 作废当前在飞的更新检查回调(托盘→前端链发起检查前调用:新检查一旦开始,
/// 旧检查的迟到回调就没有消费价值,按 checkId 作废)。
pub(crate) fn invalidate_inflight_update_checks() {
    UPDATE_CHECK_GENERATION.fetch_add(1, Ordering::SeqCst);
}

/// 旧世代迟到回调判定:回调携带的 checkId ≠ 当前世代 → 作废。纯函数,便于单测。
fn is_stale_update_check(check_id: u64) -> bool {
    check_id != UPDATE_CHECK_GENERATION.load(Ordering::SeqCst)
}

/// 进程内「安装链在飞」互斥(F-132)。
///
/// 世代检查只能证明"这条检查链还没被取代",证明不了"另一条链此刻没有在装" ——
/// 两条链各自持有互不相同的 checkId 时可以同时通过世代检查,于是并发拉起两个安装器
/// 互相覆盖。故安装动作另加一道进程内互斥:同一时刻只允许一条安装链。
static INSTALL_IN_FLIGHT: AtomicBool = AtomicBool::new(false);

/// 安装互斥的 RAII 凭证:离开作用域(含 `?`/提前 `return`/panic 展开)即释放。
/// 用 Drop 而不是在每个出口手写 `store(false)`,是为了让"异常路径忘记释放"不可能发生。
struct InstallSlot;

impl Drop for InstallSlot {
    fn drop(&mut self) {
        INSTALL_IN_FLIGHT.store(false, Ordering::SeqCst);
    }
}

/// 抢占安装槽位:已有安装链在飞 ⇒ None(调用方记日志后放弃本次安装)。
fn try_acquire_install_slot() -> Option<InstallSlot> {
    INSTALL_IN_FLIGHT
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .ok()
        .map(|_| InstallSlot)
}

/// 应用自更新检查(每小时一次):经 tauri updater 的**单端点** `https://aizhs.top/desktop-feed.json`
/// (见 tauri.conf.json 的 plugins.updater.endpoints;2026-10-05 机主拍板定稿,不再有多端点回退,
/// 原先的 Gitee raw 端点已随桌面 feed 真源化删除)检查新版,
/// 有则下载+静默安装(安装器接管前先做退出准备,应用退出后重启即新版)。
/// **开发构建例外**:函数体首按 `cfg!(debug_assertions)` 早退,不下载不重启(见该处注释)。
///
/// 返回值 = 本次检查是否走到了「网络层」:`true` 覆盖三类 —— 发现新版(含安装失败)、
/// 已是最新、以及被新检查取代而作废;`false` 仅指**检查本身没成立**(updater 初始化失败 /
/// feed 不可达 / manifest 非法)。调用方据此决定启动近侧要不要补一次重试 ——
/// 此前该函数无返回值,首检失败只能等下一个整点小时,静默期内故障与「已是最新」不可区分。
async fn check_app_update(app: &tauri::AppHandle) -> bool {
    // 开发构建(debug_assertions:`tauri dev` / `tauri build --debug`)一律不自更新。
    // 实测危害:`pnpm dev:desktop:saas` 起来的壳照样读线上 feed,下载 7.9MB 后静默安装并
    // 自杀重启,把正在改代码的人从自己的会话里踢出去(取证窗口连续两次因此中断);
    // 而 dev 壳跑的是未审构建,"升级"到线上版本等于把开发环境换成发布版。
    // release 安装包行为不变;人工「检查更新」(前端非 silent 路径)不受本判据影响。
    if cfg!(debug_assertions) {
        log::info!("[auto-refresh] site=debug_no_self_update 开发构建跳过应用自更新检查(不下载/不安装/不自重启)");
        return true;
    }
    // G-698:领取本次检查的 checkId。后面每个 await 点之后都要先确认世代未被
    // (另一条链的)新检查取代 —— 旧世代的迟到结果/回调一律按 checkId 作废。
    let check_id = issue_update_check_id();
    // G-699:退出准备是安装的硬前置。`updater_builder().on_before_exit(..)` 是插件
    // 提供的退出前钩子(install_inner 尾部拉起安装器 + std::process::exit(0) 之前
    // 调用,updater.rs:837-863):安装器覆盖可执行文件前,先把窗口状态落盘 ——
    // 与 lib.rs restart_app 的退出准备同款,静默更新不得丢窗口位置/尺寸。
    let updater = match app
        .updater_builder()
        .on_before_exit({
            let app = app.clone();
            move || {
                let _ = crate::save_window_state(Some("main".to_string()), app.clone());
                let _ = crate::save_window_state(Some("admin".to_string()), app.clone());
            }
        })
        .build()
    {
        Ok(u) => u,
        Err(e) => {
            log::warn!("[auto-refresh] updater 初始化失败: {e}");
            return false;
        }
    };
    // ⚠️ 原先写作 `let Ok(Some(update)) = updater.check().await else { return }`,
    // 把「无新版」与「feed 404 / manifest 解析失败 / 版本号不合法 / 网络不可达」
    // 一并静默吞掉。自更新是后台无人触发的链路,静默 = 用户永远收不到更新而日志里
    // 一行痕迹都没有,故障与"本来就是最新版"不可区分。改为三分支,只有 None 静默。
    let check_result = updater.check().await;
    // G-698:结果处理前校验世代 —— check().await 期间若托盘链发起了新检查,
    // 本次即成旧世代,迟到结果(含"无更新"与"发现新版")一律作废。
    if is_stale_update_check(check_id) {
        log::info!("[auto-refresh] 更新检查 #{check_id} 已被新检查取代 → 迟到结果作废");
        return true;
    }
    match check_result {
        Ok(Some(update)) => {
            let ver = update.version.clone();
            log::info!("[auto-refresh] 发现应用新版 {ver} → 下载安装");
            // ⚠️ 第二个闭包**不是**"退出前钩子"。插件签名是
            //   `download_and_install(on_chunk, on_download_finish)`,而
            //   updater.rs:710 在 `verify_signature()`(:712)**之前**就调用它。
            //   更早的历史实现还传过 `|| app.restart()` —— 字节一落地应用就自杀:
            //     · 验签结果永远拿不到(进程已没了),下面那个 Err 分支形同虚设;
            //     · `install()` 里的 ShellExecuteW 拉起安装器与它赛跑,能不能装上全看
            //   谁先动手 → 实测同一份 feed 一次装上、七次没装上且不留任何错误日志;
            //     · 新实例起来后又检测到同一个新版 → **每小时一次的无限重启循环**
            //   (测试里 33s 一轮,日志 12:00:21→12:03:38 连续七轮即为实证)。
            //   所以两个闭包都只挂 G-698 世代守卫(旧世代的迟到分片/完成事件直接
            //   丢弃,不得触发任何副作用),真正的退出准备挂在上面
            //   `updater_builder().on_before_exit(..)`(那个才是正确的时机)。
            //
            // F-132:世代检查必须前移到「进入下载安装」之前。download_and_install 内部
            // 已完成下载、验签并拉起安装器,事后才判世代只能作废日志,作废不了安装与
            // 随后的 std::process::exit(0)。
            if is_stale_update_check(check_id) {
                log::info!("[auto-refresh] 更新 #{check_id} 安装前已被新检查取代 → 不下载不安装");
                return true;
            }
            // F-132:另一条链可能持有互不相同的 checkId 同时通过世代检查,故安装动作
            // 再加一道进程内互斥。凭证在本函数所有出口(含 Err / 提前 return)随 Drop 释放。
            let Some(_install_slot) = try_acquire_install_slot() else {
                log::info!("[auto-refresh] 已有安装链在飞 → 更新 #{check_id} 放弃本次安装");
                return true;
            };
            // 通知放在两道闸之后:被作废/未抢到槽位的本次检查不得再对用户宣称"正在安装"。
            notify(app, "智汇AI", &format!("发现新版本 {ver},正在后台安装…"));
            // 2026-11-21 实测根治:不再走插件的安装腿。`install_inner` 在 tokio 工作线程
            // 直接 `ShellExecuteW(...)` 且**丢弃返回值**(updater.rs:854-865),随后
            // `std::process::exit(0)`;该线程没有 `CoInitializeEx`,shell 调用失败即整条
            // 更新静默死掉 —— 现场就是:进程消失、安装器从未启动、版本不变、日志一个字
            // 都没有,而下载与 minisign 验签其实都已成功(下载目录里躺着完整 10,283,360B
            // 安装器,人工用同一份包 `/UPDATE /S` 跑一次 exit=0 且版本立刻到位)。
            // 现改为:插件 `download()`(内含 verify_signature)→ 自己落盘 → `Command::new`
            // 拉起安装器 → 检查 spawn 结果 → 再退出。失败一律冒泡成 WARN,不再静默。
            let result = launch_verified_installer(app, &update, check_id).await;
            // 签名校验失败 / 下载中断 / 写临时文件失败都落在这里。只打插件给出的
            // 错误串(不含凭据、不含响应体),绝不打完整 manifest 或响应内容。
            if let Err(e) = result {
                // G-698:下载安装横跨多个 await,收尾同样先校验世代。
                if is_stale_update_check(check_id) {
                    log::info!(
                        "[auto-refresh] 更新 #{check_id} 安装收尾前已被新检查取代 → 结果作废"
                    );
                    return true;
                }
                log::warn!("[auto-refresh] 应用更新失败(含签名校验不通过): {e}");
            }
            // feed 已拿到 ⇒ 检查成立;安装失败只影响本轮,不该让上层判「检查没成立」
            true
        }
        Ok(None) => true,
        Err(e) => {
            log::warn!("[auto-refresh] 更新检查失败(feed 不可达或 manifest 非法): {e}");
            false
        }
    }
}

/// 下载(插件内已验签)→ 自落盘 → 自行拉起安装器 → 退出进程(2026-11-21)。
///
/// 只补插件做错的那一步:它用 `ShellExecuteW` 拉起安装器却丢弃返回值,且调用线程
/// 未 `CoInitializeEx`,失败后照样 `exit(0)` ⇒ 外部只看到"应用消失、版本没变、
/// 无任何日志"。这里改用 `Command::new`(CreateProcess,不依赖 COM),把 spawn
/// 结果原样冒泡,使"安装器没能启动"这件事第一次变得可解释。
async fn launch_verified_installer(
    app: &tauri::AppHandle,
    update: &tauri_plugin_updater::Update,
    check_id: u64,
) -> Result<(), String> {
    let ver = update.version.clone();
    let bytes = update
        .download(|_received, _total| {}, || {})
        .await
        .map_err(|e| format!("下载/验签失败: {e}"))?;
    if is_stale_update_check(check_id) {
        return Err(format!("更新 #{check_id} 下载完成时已被新检查取代"));
    }
    // macOS 更新包是 `.app.tar.gz`（由 tauri-bundler 生成并签名），不是 Windows 的 setup.exe。
    // tauri-plugin-updater 的 `Update::install` 已在 macOS 上实现「解包 → 备份旧 .app →
    // 替换 /Applications/<app>.app → 清理」，直接交给插件，随后自行重启进入新版本。
    #[cfg(target_os = "macos")]
    {
        // G-699:与插件 on_before_exit 同款退出准备 —— 替换可执行文件前先落窗口状态。
        let _ = crate::save_window_state(Some("main".to_string()), app.clone());
        let _ = crate::save_window_state(Some("admin".to_string()), app.clone());
        update
            .install(&bytes)
            .map_err(|e| format!("安装 macOS 更新包失败: {e}"))?;
        write_pending_update(app, &ver, "app-bundle");
        log::info!("[auto-refresh] macOS 更新包已校验并替换应用 → 重启进入 {ver}");
        app.restart();
    }
    #[cfg(not(target_os = "macos"))]
    {
    // G-699:与插件 on_before_exit 同款退出准备 —— 安装器覆盖可执行文件前先落窗口状态。
    let _ = crate::save_window_state(Some("main".to_string()), app.clone());
    let _ = crate::save_window_state(Some("admin".to_string()), app.clone());
    let dir = std::env::temp_dir().join(format!("ihui-update-{ver}-{}", std::process::id()));
    std::fs::create_dir_all(&dir).map_err(|e| format!("创建更新目录失败: {e}"))?;
    let installer = dir.join(format!("ihui-{ver}-setup.exe"));
    std::fs::write(&installer, &bytes).map_err(|e| format!("写入安装器失败: {e}"))?;
    // 落一枚"待生效版本"回执:安装器是脱离作业的独立进程,它成功与否主进程看不到
    // (spawn 成功后本进程立刻 exit(0))。真结果核对放在下次启动(见
    // `reconcile_pending_update`),否则"安装器静默失败"与"从没进入过安装"在日志上
    // 仍然无法区分 —— 这一型坑本轮已经返工过两次。
    write_pending_update(app, &ver, &installer.display().to_string());
    // `/S` 静默 + `/R` 装完重启应用 + `/UPDATE` 覆盖升级(与人工实测可用的参数一致)。
    let mut cmd = std::process::Command::new(&installer);
    cmd.args(["/S", "/R", "/UPDATE"]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // DETACHED_PROCESS:安装器不继承本进程的句柄/控制台,父进程退出不会把它带走。
        cmd.creation_flags(0x0000_0008);
    }
    let child = cmd
        .spawn()
        .map_err(|e| format!("拉起安装器失败({}): {e}", installer.display()))?;
    log::info!(
        "[auto-refresh] 安装器已启动 pid={} path={}",
        child.id(),
        installer.display()
    );
    std::process::exit(0);
    }
}

/// 自更新"待生效版本"账本文件名(位于 `app_local_data_dir()` 下)。
const PENDING_UPDATE_FILE: &str = "pending-update.json";

/// 写回执(best-effort):写不进去只损失可解释性,绝不能因此阻断安装。
fn write_pending_update(app: &tauri::AppHandle, target: &str, installer: &str) {
    let Some(dir) = app.path().app_local_data_dir().ok() else {
        log::warn!("[auto-refresh] 取不到数据目录 → 跳过更新回执");
        return;
    };
    if let Err(e) = std::fs::create_dir_all(&dir) {
        log::warn!("[auto-refresh] 建数据目录失败 → 跳过更新回执: {e}");
        return;
    }
    let launched_at = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let payload = serde_json::json!({
        "target": target,
        "installer": installer,
        "launched_at": launched_at,
    });
    match serde_json::to_string_pretty(&payload) {
        Ok(text) => {
            if let Err(e) = std::fs::write(dir.join(PENDING_UPDATE_FILE), text) {
                log::warn!("[auto-refresh] 写入更新回执失败(不影响安装): {e}");
            }
        }
        Err(e) => log::warn!("[auto-refresh] 序列化更新回执失败(不影响安装): {e}"),
    }
}

/// 启动时核对上次自更新是否真生效(2026-11-21)。
///
/// 安装器以 detached + breakaway 方式拉起后,主进程立刻 `exit(0)`,安装器成功与否
/// 没有任何回执。若它静默失败(磁盘满/权限/安全软件拦截),现场就是"日志只有
/// 『安装器已启动』一行、版本没变",与"从来没进入过安装"在日志上完全不可区分。
/// 现在:成功 → INFO 一行;失败 → WARN 点名目标版本、当前版本与常见原因。
pub(crate) fn reconcile_pending_update(app: &tauri::AppHandle) {
    let Some(dir) = app.path().app_local_data_dir().ok() else {
        return;
    };
    let path = dir.join(PENDING_UPDATE_FILE);
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return; // 没有账本 = 上次没走到安装,正常态
    };
    let target = serde_json::from_str::<serde_json::Value>(&raw)
        .ok()
        .and_then(|v| {
            v.get("target")
                .and_then(|t| t.as_str())
                .map(str::to_owned)
        })
        .unwrap_or_default();
    let current = app.package_info().version.to_string();
    if target.is_empty() {
        log::warn!("[auto-refresh] 更新回执无法解析 → 丢弃:{raw}");
    } else if current == target {
        log::info!("[auto-refresh] 自更新回执核对一致:已升到 {target}");
    } else {
        log::warn!(
            "[auto-refresh] 自更新未生效:上次尝试升到 {target},当前仍是 {current} —— \
             安装器已启动但没完成安装(常见:磁盘空间不足/权限/安全软件拦截安装器)"
        );
    }
    if let Err(e) = std::fs::remove_file(&path) {
        log::warn!("[auto-refresh] 清理更新回执失败: {e}");
    }
}

/// 延迟清理历史版本残留的更新目录(每个约 10MB)。
///
/// `launch_verified_installer` 拉起安装器后立刻 `exit(0)`,落盘目录不会走析构,
/// 于是每升一版就在 `%TEMP%` 留一份安装器。启动后延迟 10 秒清:此刻若有安装器
/// 正在收尾,那一份删不掉是正常态,只计数不报错。
pub(crate) fn spawn_stale_update_dir_cleanup() {
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(10));
        let root = std::env::temp_dir();
        let Ok(entries) = std::fs::read_dir(&root) else {
            return;
        };
        let mut removed = 0usize;
        let mut busy = 0usize;
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if !name.starts_with("ihui-update-") {
                continue;
            }
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            match std::fs::remove_dir_all(&path) {
                Ok(()) => removed += 1,
                Err(_) => busy += 1,
            }
        }
        if removed > 0 || busy > 0 {
            log::info!("[auto-refresh] 更新目录清理:删除 {removed} 个,仍被占用跳过 {busy} 个");
        }
    });
}

/// 累计读取是否已超过指纹抓取上限(纯函数,便于单测;饱和加法防溢出)。
fn exceeds_body_limit(read_so_far: u64, incoming: u64) -> bool {
    read_so_far.saturating_add(incoming) > FINGERPRINT_MAX_BODY_BYTES
}

/// 有界读取前端响应体(F-133)。
///
/// 快路径先看 `Content-Length`:已声明超限的响应一个字节都不读;未声明(分块传输)
/// 或无 Length 时按 `chunk()` 增量累计,任一时刻超限立即中止 —— 内存占用上界是阈值
/// 加一个分片,而不是整段响应。
///
/// 用 `Response::chunk()` 而非 `bytes_stream()`:后者需要 reqwest 的 `stream`
/// 特性(本项目 Cargo.toml 未启用),`chunk()` 在默认特性下即可用。
async fn read_body_within_limit(mut resp: reqwest::Response) -> Option<String> {
    if let Some(len) = resp.content_length() {
        if exceeds_body_limit(0, len) {
            log::warn!(
                "[auto-refresh] 前端页面 Content-Length={len} 超过 {FINGERPRINT_MAX_BODY_BYTES} 字节上限 → 放弃本轮指纹"
            );
            return None;
        }
    }
    let mut buf: Vec<u8> = Vec::new();
    loop {
        match resp.chunk().await {
            Ok(Some(chunk)) => {
                if exceeds_body_limit(buf.len() as u64, chunk.len() as u64) {
                    log::warn!(
                        "[auto-refresh] 前端页面响应体超过 {FINGERPRINT_MAX_BODY_BYTES} 字节上限 → 放弃本轮指纹"
                    );
                    return None;
                }
                buf.extend_from_slice(&chunk);
            }
            Ok(None) => break,
            Err(_) => return None,
        }
    }
    Some(String::from_utf8_lossy(&buf).into_owned())
}

/// 抓取前端 HTML 并维护指纹基线;检测到更新时返回 true(调用方决定是否 reload)。
async fn refresh_baseline(
    client: &reqwest::Client,
    frontend_url: &str,
    baseline: &mut Option<String>,
    app: &tauri::AppHandle,
) -> bool {
    if let Err(denied) = guard_shell_backend(app, frontend_url) {
        log::warn!("[auto-refresh] 指纹抓取目标被出口门拒绝: {denied}");
        return false;
    }
    let Ok(resp) = client.get(frontend_url).send().await else {
        return false;
    };
    // F-133:有界读取,超大响应(错误页/代理注入页)不得整段读进内存。
    let Some(body) = read_body_within_limit(resp).await else {
        return false;
    };
    match extract_frontend_fingerprint(&body) {
        Some(fp) => {
            let changed = baseline.as_ref().map(|p| p != &fp).unwrap_or(false);
            match baseline {
                None => log::info!("[auto-refresh] 指纹基线建立: {fp}"),
                Some(_) if changed => log::info!("[auto-refresh] 检测到前端更新: {fp}"),
                _ => {}
            }
            *baseline = Some(fp);
            changed
        }
        None => {
            log::warn!("[auto-refresh] 未能从 HTML 提取构建指纹(页面结构变更?)");
            false
        }
    }
}

/// 启动后台守卫任务(在 setup 中调用一次)。
///
/// `reveal_on_probe` = 探活落定时**允许**把主窗口点亮。它必须由调用方把用户的
/// `launch_minimized` 开关递进来，而不是在这里再读一遍偏好：
/// 2026-09-28 真机实测「启动后先进托盘」在 8~11 秒后窗口自行转可见，成因就是这里
/// 在线/离线两个分支都无条件 `w.show()`(窗口以 visible:false 创建，历史上靠这一次
/// show 解决"永不出现")。同一件事在两处各读一次偏好必然漂移，所以判据只留 lib.rs 那一份。
/// 读取 Windows 系统代理(WinINET/IE 设置 —— Clash/v2rayN 等代理工具写入的就是它)。
/// 返回 `http://host:port` 形式的代理 URL;未启用 / 非 Windows / 读失败 ⇒ None。
///
/// 2026-10-13 立(遗留票收口,用户实测"按钮没反应"定案后):reqwest 默认只认
/// env 代理(HTTP(S)_PROXY);本机这类"系统代理必须"的环境里,从开始菜单/任务栏
/// 启动的壳没有 env ⇒ 探活直连 aizhs.top 超时,而 WebView2 走系统代理能加载线上页
/// ⇒ 探活与页面加载两条网络路结论相反,出现"探活在线、页面已死"的假在线态
/// (页面落 chrome-error 后 IPC 全拒,按钮全部静默失灵——见本文件探活成功分支的
/// webview 落点自愈)。本函数让探活与 webview 同路:env 代理优先(reqwest 默认),
/// env 缺席时叠读系统代理。
/// 非 Windows(macOS/Linux)没有 WinINET 系统代理表,显式返回 None。
/// (读系统代理仅 Windows 语义;缺这个桩会让全平台编译在调用点失败)
#[cfg(not(windows))]
pub(crate) fn system_proxy_url() -> Option<String> {
    None
}

#[cfg(windows)]
pub(crate) fn system_proxy_url() -> Option<String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let settings = hkcu
        .open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings")
        .ok()?;
    let enabled: u32 = settings.get_value("ProxyEnable").ok()?;
    if enabled != 1 {
        return None;
    }
    let server: String = settings.get_value("ProxyServer").ok()?;
    // ProxyServer 两种形状:"127.0.0.1:7890"(全协议)或 "http=…;https=…;socks=…"(分协议)。
    // 分协议时优先 https 条目,退而 http —— 探活目标是 https://aizhs.top。
    let parsed = if server.contains('=') {
        let mut https: Option<&str> = None;
        let mut http: Option<&str> = None;
        for part in server.split(';') {
            let mut kv = part.splitn(2, '=');
            let k = kv.next().unwrap_or("").trim();
            let v = kv.next().unwrap_or("").trim();
            if v.is_empty() {
                continue;
            }
            match k {
                "https" => https = Some(v),
                "http" => http = Some(v),
                _ => {}
            }
        }
        https.or(http)?.to_string()
    } else {
        server
    };
    if parsed.is_empty() {
        return None;
    }
    let url = if parsed.starts_with("http://") || parsed.starts_with("https://") {
        parsed
    } else {
        format!("http://{parsed}")
    };
    // 2026-12-14(G-118 根治"内置浏览器全部请求失败"):WinINET 里的 ProxyServer
    // 是**上次**写进去的值,代理软件换端口/退出后它不会自动清 —— 之前直接把死端口
    // 写进 WebView2 的 --proxy-server,表现为整页 ERR_PROXY_CONNECTION_FAILED、
    // 税局登录验证码"请求失败"、SSO 回调拿不到授权码。这里先探活,探不通就沿
    // 常见本地代理端口找一个活的;全都不通返回 None ⇒ 上层不加代理参数,浏览器直连。
    if port_reachable(&host_port_of(&url)) {
        return Some(url);
    }
    for cand in LOCAL_PROXY_CANDIDATES {
        let c = host_port_of(cand);
        if c != host_port_of(&url) && port_reachable(&c) {
            return Some(format!("http://{c}"));
        }
    }
    None
}

/// 本机常见代理端口(Clash / Verge / v2rayN / sing-box 默认值)。
#[cfg(windows)]
const LOCAL_PROXY_CANDIDATES: [&str; 6] = [
    "127.0.0.1:7890",
    "127.0.0.1:7895",
    "127.0.0.1:7897",
    "127.0.0.1:7891",
    "127.0.0.1:10809",
    "127.0.0.1:1080",
];

/// 去掉 scheme 与尾斜杠,留 `host:port` 供 TCP 探活。
#[cfg(windows)]
fn host_port_of(proxy: &str) -> String {
    let s = proxy
        .trim()
        .trim_start_matches("http://")
        .trim_start_matches("https://")
        .trim_start_matches("socks5://")
        .trim_start_matches("socks5h://");
    s.trim_end_matches('/').to_string()
}

/// `host:port` 是否能在 300ms 内建立 TCP 连接。代理端口是本地回环,
/// 300ms 足够;超时按不可达处理,避免启动时被死端口拖慢。
#[cfg(windows)]
fn port_reachable(host_port: &str) -> bool {
    use std::net::{TcpStream, ToSocketAddrs};
    use std::time::Duration;
    if host_port.is_empty() {
        return false;
    }
    let addr = if host_port.contains(':') {
        host_port.to_string()
    } else {
        format!("{host_port}:80")
    };
    match addr.to_socket_addrs() {
        Ok(mut it) => match it.next() {
            Some(sa) => TcpStream::connect_timeout(&sa, Duration::from_millis(300)).is_ok(),
            None => false,
        },
        Err(_) => false,
    }
}

/// env 代理是否在位(reqwest 默认行为已覆盖它,无需我们再叠系统代理)。
fn env_proxy_present() -> bool {
    ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"]
        .iter()
        .any(|k| std::env::var_os(k).map(|v| !v.is_empty()).unwrap_or(false))
}

/// 探活 Client 构建失败(BUG-0041,2026-11-06)。
///
/// `reqwest::ClientBuilder::build()` **不是**不会失败的调用:reqwest 0.12.28 的
/// `ClientBuilder::build` 的 `#Errors` 明确写着「TLS 后端无法初始化 / 解析器无法
/// 加载系统配置」都会返回 `Err`,实现里另有 `empty supported tls versions` 与
/// `config.error` 两条早退。原实现两处 `.expect("auto-refresh: build reqwest client")`
/// 把这个可恢复错误升级成 panic,而 release 档 `[profile.release] panic = "abort"`
/// ⇒ 本地网络后端初始化失败会被放大成「启动即闪退」(整个进程被 abort,不是单任务)。
///
/// 代理/直连两档分开,是为了日志能直接指出坏的是哪一条探活路(两者参数不同,
/// 处置也不同)。
#[derive(Debug)]
enum ProbeClientError {
    /// 走 env/系统代理的探活 Client 构建失败
    Proxy(reqwest::Error),
    /// 命中回环/内网 bypass 判据的直连 Client 构建失败
    Direct(reqwest::Error),
}

impl ProbeClientError {
    fn label(&self) -> &'static str {
        match self {
            Self::Proxy(_) => "代理探活 Client",
            Self::Direct(_) => "直连探活 Client",
        }
    }
}

impl std::fmt::Display for ProbeClientError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        // reqwest::Error 的 Display 只印 `builder error`,真正原因
        // (`empty supported tls versions` 等)住在 source 链里 —— 不补这一层,
        // 日志里就只剩一句无信息量的 "builder error"。
        write!(f, "{} 构建失败", self.label())?;
        let mut source = std::error::Error::source(self);
        while let Some(err) = source {
            write!(f, ": {err}")?;
            source = err.source();
        }
        Ok(())
    }
}

impl std::error::Error for ProbeClientError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Proxy(e) | Self::Direct(e) => Some(e),
        }
    }
}

/// 探活 Client 的公共收尾:把 `build()` 的 `Result` 原样上抛,由调用方决定降级。
///
/// 单独成函数是为了让这条失败路径可被测试钉住:测试用「TLS 版本区间取反」构造
/// 确定性的 `Err`,断言这里返回错误而不是 panic(见
/// `probe_client_build_failure_is_returned_not_panicked`)。
fn build_client(
    builder: reqwest::ClientBuilder,
    wrap: fn(reqwest::Error) -> ProbeClientError,
) -> Result<reqwest::Client, ProbeClientError> {
    builder.build().map_err(wrap)
}

/// 探活 Client 构建:env 代理缺席时叠读 Windows 系统代理(见 system_proxy_url)。
fn build_probe_client() -> Result<reqwest::Client, ProbeClientError> {
    let mut builder = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("ihui-desktop-auto-refresh");
    #[cfg(windows)]
    if !env_proxy_present() {
        match system_proxy_url() {
            Some(p) => match reqwest::Proxy::all(&p) {
                Ok(px) => {
                    log::info!("[auto-refresh] 探活走系统代理 {p}(与 webview 同路)");
                    builder = builder.proxy(px);
                }
                Err(e) => log::warn!("[auto-refresh] 系统代理 {p} 解析失败,探活退回直连: {e}"),
            },
            None => {
                log::info!("[auto-refresh] 无 env/系统代理,探活直连");
            }
        }
    }
    build_client(builder, ProbeClientError::Proxy)
}

/// 直连 Client:目标 host 命中 `should_bypass_proxy` 时使用(见该函数头注)。
///
/// 与 `build_probe_client` 同参数(timeout/user_agent),唯一差别是 `.no_proxy()`
/// —— reqwest 的 `Proxy::all` 没有 bypass 列表,禁不掉已挂的 env 代理,
/// 所以这里整建一个不走任何代理的 Client,按目标 host 分流选用。
fn build_direct_probe_client() -> Result<reqwest::Client, ProbeClientError> {
    build_client(
        reqwest::Client::builder()
            .timeout(Duration::from_secs(12))
            .user_agent("ihui-desktop-auto-refresh")
            .no_proxy(),
        ProbeClientError::Direct,
    )
}

/// 探活/指纹目标是否应**绕过**系统/env 代理直连。
///
/// 2026-10-15 立(真机事故根治):本机 Clash Verge 系统代理(127.0.0.1:7897)下,
/// `build_probe_client` 的 `Proxy::all` 把 **localhost 探活也发给代理** ——
/// reqwest 的 `Proxy::all` 没有 bypass 列表(不像 WebView2 走 WinINET
/// ProxyOverride,`<local>` 默认 bypass),Clash 规则未 DIRECT localhost 时把
/// `http://localhost:8801/api/health` 导去节点 ⇒ 探活连续失败 ⇒ 桌面端稳态
/// 显示「网络连接不可用 · 自动重连」,而 WebView2 页面本身加载本地 dev server
/// 是通的 —— 纯假离线。真机日志 2026-10-15 14:45 起连续 9 轮全败实证
/// (`%LOCALAPPDATA%\com.ihui.desktop\logs\ihui-desktop.log`)。
///
/// 判据与系统代理 bypass 语义对齐:回环/内网 host 只有本机可达,永不走代理。
/// 公网地址(线上生产 aizhs.top 等)不命中,仍走 env/系统代理
/// (2026-10-13 遗留票的结论不动)。
pub(crate) fn should_bypass_proxy(host: &str) -> bool {
    // IPv6 字面量可能带方括号(url::Url::host_str 不带,调用方防御性处理)
    let host = host
        .trim()
        .trim_matches(|c| c == '[' || c == ']')
        .to_ascii_lowercase();
    if host == "localhost" || host == "0.0.0.0" || host == "::1" {
        return true;
    }
    // IPv4 点分四段逐段校验(避免引入 ipnetwork 依赖;非 IPv4 一律不 bypass)
    let octets: Option<Vec<u8>> = host.split('.').map(|s| s.parse::<u8>().ok()).collect();
    let Some(o) = octets.filter(|v| v.len() == 4) else {
        return false;
    };
    let (a, b) = (o[0], o[1]);
    a == 127 // 127.0.0.0/8 回环
        || a == 10 // 10.0.0.0/8
        || (a == 192 && b == 168) // 192.168.0.0/16
        || (a == 172 && (16..=31).contains(&b)) // 172.16.0.0/12
}

/// 按后端基址选探活 Client:回环/内网直连,公网走 env/系统代理。
///
/// 放在 `start()` 里二选一(而不是给 Client 挂 per-request bypass)——
/// reqwest 没有 per-request no_proxy,且一个 base 只有一个 origin,
/// 整生命周期只需判一次。
fn select_probe_client(base: &BackendBase) -> Result<reqwest::Client, ProbeClientError> {
    let host = tauri::Url::parse(&base.frontend_url)
        .ok()
        .and_then(|u| u.host_str().map(str::to_string));
    match host {
        Some(h) if should_bypass_proxy(&h) => {
            log::info!(
                "[auto-refresh] 探活目标 {h} 命中 bypass 判据(回环/内网)⇒ 直连,不走系统/env 代理"
            );
            build_direct_probe_client()
        }
        _ => build_probe_client(),
    }
}

pub fn start(app: tauri::AppHandle, reveal_on_probe: bool) {
    tauri::async_runtime::spawn(async move {
        // 停机请求可能**早于**本函数到达(启动健康门排在 auto_refresh::start 之前,
        // 见 lib.rs 的形状锁用例「健康门排在常驻循环与退出兜底之前」):那时这里已经
        // 没有存在的理由,一次探活都不该再发。
        if shutdown_requested() {
            log::warn!("[auto-refresh] 常驻循环未启动:已收到停机请求(启动健康门判出半启动)");
            return;
        }
        // ── 后端基址:单一真源 = main 窗口的 origin(见 BackendBase 头注)──
        // 生产薄壳(aizhs.top)与旧硬编码常量逐字节等价;开发后端联调(localhost:8801)
        // 自动跟随本机后端。⚠ setup 期活 URL 可能还是 about:blank,必须回落配置初始
        // URL(2026-10-13 CDP 实证:只读活 URL 会让 dev 后端静默退回生产默认)。
        let (base, base_source) = match effective_main_window_url(&app) {
            Some((url, source)) => (resolve_backend_base(Some(&url)), source),
            None => (BackendBase::default(), "生产默认(取不到 http(s) URL)"),
        };
        log::info!(
            "[auto-refresh] 后端基址: frontend={} health={} origin={} 来源={}",
            base.frontend_url,
            base.health_url,
            base.origin_prefix,
            base_source
        );

        // 2026-10-15:回环/内网基址(localhost:8801 开发联调等)必须直连 ——
        // 系统代理(Clash)对 localhost 不保证 DIRECT,`Proxy::all` 无 bypass 列表,
        // 会把本机探活导去节点造成假离线(详见 select_probe_client 头注)。
        //
        // 2026-11-06(BUG-0041):该调用的失败面必须收在这里。reqwest 的
        // `ClientBuilder::build()` 会在 TLS 后端初始化 / 系统证书·DNS 配置加载失败时
        // 返回 Err,原实现在 `build_probe_client` 里 `.expect(...)` ⇒ release 档
        // `panic = "abort"` 直接把整个桌面进程打死(启动即闪退)。现在显式处理:
        // ① 记 error 级日志(含 source 链,见 ProbeClientError 的 Display);
        // ② **不伪造在线/离线结论** —— 探活客户端都建不出来,healthy 是"未判定"
        //   而不是"判定为离线",所以不切离线兜底页(WebView2 的网络栈与 reqwest
        //   独立,页面本身此刻可能完全正常),也不发"网络不可用"通知;
        // ③ 不进常驻探活循环(没有 client 的循环只会每轮空转),直接返回。
        // 窗口点亮不依赖本模块:远程页加载完成由 lib.rs 的 on_page_load 点亮。
        let client = match select_probe_client(&base) {
            Ok(client) => client,
            Err(err) => {
                log::error!(
                    "[auto-refresh] 探活 Client 构建失败 → 后台自动刷新/断网守卫本次不启动: {err}"
                );
                log::error!(
                    "[auto-refresh] 探活 Client 构建失败 → 本次不判在线/离线(未判定),主窗口仍由 page_load_finished 点亮"
                );
                return;
            }
        };

        // ── 启动序列:探活决定首屏,永不白屏 ──
        // 启动期用「同轮重试」而非 ON/OFF 阈值滞回:此刻只有"在线/离线"二选一,
        // 没有可保留的既有页面,尽早定论才对(阈值滞回是给稳态用的)。
        let outcome = probe_health_with_retry(&app, &client, &base.health_url).await;
        let healthy = outcome.is_healthy();
        if let Some(w) = app.get_webview_window("main") {
            if healthy {
                // ⚠️ 2026-10-16:点亮时机从「探活落定」改为「主文档加载完成」(lib.rs
                // on_page_load Finished + 15s 硬超时兜底)。探活只证后端活,此刻远程首页
                // 往往才开始加载,在这里 show 会亮出一个 chrome 缺席的空窗 —— 用户报
                // 「刚启动左上 logo/右上窗控按钮隔好久才出来」正是它。本分支只落在线态,
                // show 交给页面加载完成事件。
                log::info!("[auto-refresh] 启动探活成功 → 在线态落定,点亮交给 page_load_finished(不再此处 show)");
                // 2026-09-17 薄壳核心假设自检:远程页是否可用 Tauri IPC。
                // 机制:等页面稳定(8s) → JS 写 location.hash(#ipc-ok / #ipc-missing)→
                // Rust 读窗口 URL(原生属性,不受页面 title/CSP 干扰)并落日志 → 清 hash。
                let diag_win = w.clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(Duration::from_secs(8)).await;
                    let _ = diag_win.eval(concat!(
                        "try{location.hash=(typeof window.__TAURI_INTERNALS__!=='undefined')",
                        "?'ipc-ok':'ipc-missing';}catch(e){}"
                    ));
                    tokio::time::sleep(Duration::from_secs(2)).await;
                    if let Ok(u) = diag_win.url() {
                        log::info!("[auto-refresh] 远程页 IPC 自检: {u}");
                    }
                    let _ = diag_win.eval(
                        "try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}",
                    );
                });
            } else if crate::main_page_ready() {
                // 启动探活打的是 /api/health，页面本身可能已经正常加载（典型：
                // 生产 API 刚重启，health 短暂 502，但前端文档已 Finished）。
                // 旧逻辑此时仍整页跳离线兜底页，再跳回来——用户看到白闪 + 首屏
                // 多等 2~3 秒。主文档已就绪就保留前端页，交给常驻循环的
                // OFFLINE_AFTER_FAILS 阈值判定，不在启动瞬间反复导航。
                log::warn!(
                    "[auto-refresh] 启动探活失败但主文档已加载 → 保留前端页，交给常驻阈值判定"
                );
                if reveal_on_probe {
                    let _ = w.show();
                }
            } else {
                // 本地联调(2026-11-22):只调前端时后端可能没起,但不能因此把窗口踢到
                // offline 兜底页 —— 那样本地 web 的 HMR 根本看不到。显式 env 才生效,
                // 生产壳不设该变量,离线兜底语义不变。
                let keep_local = std::env::var("IHUI_DEV_KEEP_LOCAL_FRONTEND")
                    .ok()
                    .as_deref()
                    == Some("1")
                    && (base.frontend_url.contains("localhost")
                        || base.frontend_url.contains("127.0.0.1"));
                if keep_local {
                    log::warn!(
                        "[auto-refresh] 本地联调保持前端页(后端未就绪,不切离线兜底): {}",
                        base.frontend_url
                    );
                    if reveal_on_probe {
                        let _ = w.show();
                    }
                } else {
                // 2026-09-26 补(A10C-1 已知窗口):整页导航前必须复位深链闸门 ——
                // 重载期间渲染端不存在,未复位则此窗口期抵达的 ihui:// 链接会被直投给
                // 没有监听者的 webview 而静默消失(冷启动丢码同型)。就绪由新页面注册
                // 监听后调 take_pending_deep_links 重新点亮;复位调用点的对账判据见
                // lib.rs 测试「导航发起处无一例外必须先复位闸门」+ 守门 G 组。
                crate::reset_deep_link_gate_for_navigation("main");
                // 2026-10-30:托盘动作闸门同一时点复位(重载期间渲染端不在,动作须入队而非直投蒸发)
                crate::reset_tray_gate_for_navigation("main");
                // G-379,2026-10-07:导航前过存草稿闸(与 CloseRequested 同通道,下同)
                emit_before_close_for_navigation(&w).await;
                set_last_probe_outcome(outcome);
                let theme = current_offline_theme();
                let target = offline_url(theme);
                let _ = w.eval(&format!("location.href={}", js_string(&target)));
                let _ = w.set_title(&format!(
                    "{} · {}",
                    crate::localized_app_name(),
                    outcome.title_suffix()
                ));
                if reveal_on_probe {
                    log::info!("[window-show] site=auto_refresh_probe_offline trigger=启动探活失败已切离线兜底页且 reveal_on_probe=true ⇒ 点亮离线页");
                    let _ = w.show();
                } else {
                    log::info!("[auto-refresh] 离线兜底页已就绪,但用户要求启动后进托盘 → 保持隐藏");
                }
                notify(&app, "智汇AI", &outcome.notice_body());
                log::warn!("[auto-refresh] 启动探活失败 → 离线兜底页");
                }
            }
        }

        let mut offline = !healthy;
        let mut consecutive_fails: u32 = 0;
        // 切离线前用户所在地址(恢复时优先回跳,避免被踢回 /agents 首页)
        let mut resume_url: Option<String> = None;
        let mut baseline: Option<String> = None;
        let mut round: u32 = 0;
        let mut last_reload: Option<std::time::Instant> = None;
        let mut pending_reload = false;

        // ── 常驻循环准入(票 P1 僵尸实例,2026-10-22)──
        // 判据与立因见 `should_enter_resident_loop` 头注。放在启动探活**之后**是必须的:
        // 离线兜底页那次导航本身就会置位就绪(真机日志实测「切离线兜底页」下一行即
        // `page_load_finished`),所以 (b) 的兜底能力一格未削;而 webview 创建失败时
        // 那次 eval 根本落不到渲染端 ⇒ 永远等不到置位 ⇒ 循环一次都不起。
        // 停机请求由启动健康门在同一型下先置位(见 RESIDENT_LOOP_SHUTDOWN 头注)。
        while !should_enter_resident_loop(crate::main_page_ready(), shutdown_requested()) {
            if shutdown_requested() {
                log::warn!(
                    "[auto-refresh] 常驻循环未启动:主文档从未加载完成且已收到停机请求(启动健康门判出半启动)"
                );
                return;
            }
            tokio::time::sleep(Duration::from_millis(LOOP_ADMISSION_POLL_MS)).await;
        }
        log::info!("[auto-refresh] 主文档已加载完成 → 常驻循环准入");

        loop {
            // 每轮开头问一次(判据与不可打断在途探活的取舍见 RESIDENT_LOOP_SHUTDOWN 头注)。
            if shutdown_requested() {
                log::warn!(
                    "[auto-refresh] 收到停机请求 → 常驻循环在第 {round} 轮后退出(不再对不存在的渲染端探活/eval)"
                );
                return;
            }
            let outcome = probe_health_with_retry(&app, &client, &base.health_url).await;
            let now_healthy = outcome.is_healthy();

            if !now_healthy {
                consecutive_fails = consecutive_fails.saturating_add(1);
                if should_go_offline(offline, consecutive_fails) {
                    offline = true;
                    log::warn!(
                        "[auto-refresh] 连续 {consecutive_fails} 轮不可达 → 切换离线兜底页"
                    );
                    if let Some(w) = app.get_webview_window("main") {
                        // 记下用户当前所在地址:恢复时回原处,而不是一律回首页
                        resume_url = w
                            .url()
                            .ok()
                            .map(|u| u.to_string())
                            .filter(|u| is_resumable_url(u, &base.origin_prefix));
                        // 导航前复位深链闸门(同启动离线处,调用点对账见 lib.rs 测试)
                        crate::reset_deep_link_gate_for_navigation("main");
                        // 2026-10-30:托盘动作闸门同一时点复位(重载期间渲染端不在,动作须入队而非直投蒸发)
                        crate::reset_tray_gate_for_navigation("main");
                        // G-379,2026-10-07:导航前过存草稿闸
                        emit_before_close_for_navigation(&w).await;
                        set_last_probe_outcome(outcome);
                        let theme = current_offline_theme();
                        let target = offline_url(theme);
                        let _ = w.eval(&format!("location.href={}", js_string(&target)));
                        let _ = w.set_title(&format!(
                            "{} · {}",
                            crate::localized_app_name(),
                            outcome.title_suffix()
                        ));
                    }
                    notify(&app, "智汇AI", &outcome.notice_body());
                } else {
                    // 关键日志:单次失败只记录、不切页。线上出现此日志但页面未变 = 修复生效
                    log::warn!(
                        "[auto-refresh] 探活失败({consecutive_fails}/{OFFLINE_AFTER_FAILS}),未达阈值不切页"
                    );
                }
            } else {
                consecutive_fails = 0;
                // ── webview 落点自愈(2026-10-13 实测立,用户反馈"登录按钮又没反应")──
                // reqwest 探活与 WebView2 网络栈是两条路:探活成功 ≠ 页面加载成功。
                // 本机 CDP 实测:webview 导航 aizhs.top 三分之二概率 net::ERR_CONNECTION_CLOSED,
                // 页面落到 chrome-error://chromewebdata/ —— 此时 Tauri IPC 以
                // "Origin header is not a valid URL" 拒绝**一切** invoke,页面所有按钮
                // 静默无反应(用户感知即"在浏览器中登录点了没反应"),而壳因探活成功
                // 恒在线态、既不切离线页也无任何提示。每轮探活成功后校验 webview
                // 实际落点,落在错误页即自动重导航回前端页(base.frontend_url)。
                    if let Some(w) = app.get_webview_window("main") {
                        if let Ok(cur) = w.url() {
                            if cur.as_str().starts_with("chrome-error://") {
                                log::warn!(
                                    "[auto-refresh] webview 落在错误页({cur})但探活在环 → 自动重导航回前端"
                                );
                                // 导航前复位深链闸门(调用点对账见 lib.rs 测试)
                                crate::reset_deep_link_gate_for_navigation("main");
                                // 2026-10-30:托盘动作闸门同一时点复位(重载期间渲染端不在,动作须入队而非直投蒸发)
                                crate::reset_tray_gate_for_navigation("main");
                                // G-379,2026-10-07:导航前过存草稿闸
                                emit_before_close_for_navigation(&w).await;
                                let _ = w.eval(&format!("location.href={}", js_string(&base.frontend_url)));
                            let _ = w.set_title(&crate::localized_app_name());
                        }
                    }
                }
                if should_recover(offline, now_healthy) {
                    offline = false;
                    log::info!("[auto-refresh] 连接恢复 → 返回前端页");
                    baseline = None; // 恢复后重建指纹基线,避免陈旧基线误触发
                    pending_reload = false;
                    // 优先回到离线前用户所在地址;该地址不可用(或不存在)才回前端根
                    let target = resume_url
                        .take()
                        .filter(|u| is_resumable_url(u, &base.origin_prefix))
                        .unwrap_or_else(|| base.frontend_url.clone());
                    log::info!("[auto-refresh] 恢复目标: {target}");
                    if let Some(w) = app.get_webview_window("main") {
                        // 导航前复位深链闸门(调用点对账见 lib.rs 测试)
                        crate::reset_deep_link_gate_for_navigation("main");
                        // 2026-10-30:托盘动作闸门同一时点复位(重载期间渲染端不在,动作须入队而非直投蒸发)
                        crate::reset_tray_gate_for_navigation("main");
                        // G-379,2026-10-07:导航前过存草稿闸
                        emit_before_close_for_navigation(&w).await;
                        let _ = w.eval(&format!("location.href={}", js_string(&target)));
                        let _ = w.set_title(&crate::localized_app_name());
                    }
                    notify(&app, "智汇AI", "网络已恢复,已回到工作区");
                }
                round = round.wrapping_add(1);

                // 挂起的热刷新:窗口失焦后执行,不打断前台操作
                if pending_reload {
                    let focused = app
                        .get_webview_window("main")
                        .and_then(|w| w.is_focused().ok())
                        .unwrap_or(false);
                    if !focused {
                        pending_reload = false;
                        log::info!("[auto-refresh] 窗口已失焦 → 执行挂起的热刷新");
                        if let Some(w) = app.get_webview_window("main") {
                            // reload 前复位深链闸门(调用点对账见 lib.rs 测试)
                            crate::reset_deep_link_gate_for_navigation("main");
                            // 2026-10-30:托盘动作闸门同一时点复位(重载期间渲染端不在,动作须入队而非直投蒸发)
                            crate::reset_tray_gate_for_navigation("main");
                            // G-379,2026-10-07:reload 前过存草稿闸
                            emit_before_close_for_navigation(&w).await;
                            let _ = w.eval("location.reload()");
                        }
                    }
                }

                // 首轮立即建基线;此后每 REFRESH_EVERY_ROUNDS 轮检查一次
                if baseline.is_none() || round % REFRESH_EVERY_ROUNDS == 0 {
                    let changed = refresh_baseline(&client, &base.frontend_url, &mut baseline, &app).await;
                    if changed {
                        let debounced = last_reload
                            .map(|t| t.elapsed() < Duration::from_secs(RELOAD_DEBOUNCE_SECS))
                            .unwrap_or(false);
                        if debounced {
                            log::info!("[auto-refresh] 前端有更新,防抖窗口内跳过本轮");
                        } else {
                            last_reload = Some(std::time::Instant::now());
                            let focused = app
                                .get_webview_window("main")
                                .and_then(|w| w.is_focused().ok())
                                .unwrap_or(false);
                            if focused {
                                // 用户正在操作 → 挂起,失焦后自动刷
                                pending_reload = true;
                                log::info!("[auto-refresh] 窗口聚焦中,热刷新挂起待失焦");
                            } else {
                                if let Some(w) = app.get_webview_window("main") {
                                    // reload 前复位深链闸门(调用点对账见 lib.rs 测试)
                                    crate::reset_deep_link_gate_for_navigation("main");
                                    // 2026-10-30:托盘动作闸门同一时点复位(重载期间渲染端不在,动作须入队而非直投蒸发)
                                    crate::reset_tray_gate_for_navigation("main");
                                    // G-379,2026-10-07:reload 前过存草稿闸
                                    emit_before_close_for_navigation(&w).await;
                                    let _ = w.eval("location.reload()");
                                    notify(
                                        &app,
                                        "智汇AI",
                                        "检测到前端更新,已自动刷新到最新版本",
                                    );
                                }
                            }
                        }
                    }
                }

                // 应用自更新:启动 5 分钟(round==10)先检一次,失败 1 分钟后(round==12)重试,
                // 此后每小时(round % 120 == 0)一次。
                // 立因(2026-11-20 实测):原先只在 round % 120 触发 = 启动满 60 分钟才有第一次检查,
                // 而桌面端多数会话不足 60 分钟 —— 当天全部 7 份日志里没有一条 updater 记录,
                // 「自动更新失败」与「从未尝试过」在日志上完全不可区分。
                //
                // 2026-11-24(稳定 Launcher):Windows 的 zip 暂存/胶囊链由前端
                // `useUpdateReady` 驱动,这里**绝不能再跑旧安装器链**——旧链会在后台
                // 拉起 setup.exe 并 exit(0),正是用户明确要求删掉的“下载后退出安装”。
                // macOS/Linux 暂保留旧链（本任务 Windows 优先，后续再迁）。
                #[cfg(target_os = "windows")]
                {
                    if round == 10 {
                        log::info!(
                            "[auto-refresh] Windows 自更新已切到 v2 胶囊链(use-update-ready)，跳过旧安装器检查"
                        );
                    }
                }
                #[cfg(not(target_os = "windows"))]
                if round == 10 || round == 12 || (round > 0 && round % 120 == 0) {
                    let ok = check_app_update(&app).await;
                    if !ok {
                        log::warn!(
                            "[auto-refresh] 第 {round} 轮自更新检查未成立 → 下一个检查点继续重试"
                        );
                    }
                }
            }
            // 离线页的「立即重新连接」必须能打断当前 15 秒等待，而不是等这一觉睡完
            // 才把 IMMEDIATE_PROBE 读走。按 200ms 粒度看守闩锁，点击后下一轮立即探活。
            let wait_secs = if take_immediate_probe_request() { 0 } else { HEALTH_SECS };
            if wait_secs > 0 {
                let deadline = Instant::now() + Duration::from_secs(wait_secs);
                while Instant::now() < deadline {
                    if take_immediate_probe_request() {
                        break;
                    }
                    tokio::time::sleep(Duration::from_millis(LOOP_ADMISSION_POLL_MS)).await;
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    // ── 判定的核心回归点:单次瞬时失败绝不能触发"整页替换" ──

    #[test]
    fn single_transient_failure_must_not_go_offline() {
        assert!(!should_go_offline(false, 1), "单次失败就切页 = 2026-09-22 抖动事故本体");
        assert!(
            !should_go_offline(false, OFFLINE_AFTER_FAILS - 1),
            "阈值前一档仍不得切页"
        );
    }

    #[test]
    fn goes_offline_exactly_at_threshold() {
        assert!(should_go_offline(false, OFFLINE_AFTER_FAILS));
        assert!(should_go_offline(false, OFFLINE_AFTER_FAILS + 5));
    }

    #[test]
    fn already_offline_must_not_re_trigger_transition() {
        // 已离线时若仍返回 true,每轮都会重复导航 + 重复弹系统通知
        assert!(!should_go_offline(true, OFFLINE_AFTER_FAILS));
        assert!(!should_go_offline(true, 99));
    }

    #[test]
    fn recovers_on_single_success_only_when_offline() {
        assert!(should_recover(true, true));
        assert!(!should_recover(true, false), "仍不健康不得判恢复");
        assert!(!should_recover(false, true), "本就健康不得触发恢复导航");
        assert!(!should_recover(false, false));
    }

    #[test]
    fn resume_url_must_stay_inside_frontend_origin() {
        // 生产薄壳:origin 前缀 = https://aizhs.top
        assert!(is_resumable_url("https://aizhs.top", "https://aizhs.top"));
        assert!(is_resumable_url("https://aizhs.top/agents", "https://aizhs.top"));
        assert!(is_resumable_url("https://aizhs.top/agents/abc?x=1#y", "https://aizhs.top"));
        // 离线页自身不可作为恢复目标(否则会"恢复到离线页")
        assert!(!is_resumable_url(OFFLINE_URL, "https://aizhs.top"));
        // 异域地址必须拒绝
        assert!(!is_resumable_url("https://evil.example.com/agents", "https://aizhs.top"));
        // 前缀相近但不同域 —— 仅比对前缀会误放行,故必须要求紧跟 '/' 或结束
        assert!(!is_resumable_url("https://aizhs.top.evil.com/agents", "https://aizhs.top"));
        assert!(!is_resumable_url("https://aizhs.top2/agents", "https://aizhs.top"));
        // 开发后端联调:origin 前缀 = http://localhost:8801(同族判据换基址即用)
        assert!(is_resumable_url("http://localhost:8801", "http://localhost:8801"));
        assert!(is_resumable_url("http://localhost:8801/agents", "http://localhost:8801"));
        assert!(!is_resumable_url("http://localhost:8802/agents", "http://localhost:8801"));
        assert!(!is_resumable_url("https://aizhs.top/agents", "http://localhost:8801"));
    }

    // ── 后端基址派生(2026-10-13):窗口 origin 是唯一真源 ──

    #[test]
    fn backend_base_defaults_to_production_when_window_url_missing() {
        // 取不到窗口 URL(或非 http(s))⇒ 生产默认,与旧硬编码常量逐字节等价
        let base = resolve_backend_base(None);
        assert_eq!(base.frontend_url, "https://aizhs.top/");
        assert_eq!(base.health_url, "https://aizhs.top/api/health");
        assert_eq!(base.origin_prefix, "https://aizhs.top");
        assert_eq!(base, BackendBase::default());
    }

    #[test]
    fn backend_base_production_window_pins_origin_and_keeps_path() {
        // 生产窗口:探活与恢复判据固定为线上 origin;前端回跳地址保留当前路径与查询串(不保留 hash)。
        for (raw, expected_frontend) in [
            ("https://aizhs.top/", "https://aizhs.top/"),
            ("https://aizhs.top/agents", "https://aizhs.top/agents"),
            ("https://aizhs.top/agents/abc?x=1#y", "https://aizhs.top/agents/abc?x=1"),
        ] {
            let url = tauri::Url::parse(raw).unwrap();
            assert_eq!(
                resolve_backend_base(Some(&url)),
                BackendBase {
                    frontend_url: expected_frontend.to_string(),
                    ..BackendBase::default()
                },
                "生产窗口 {raw} 必须固定线上 origin,并在回跳地址保留路径与查询串"
            );
        }
    }

    #[test]
    fn backend_base_follows_local_dev_origin() {
        // 开发后端联调(pnpm dev:desktop:saas):窗口 http://localhost:8801
        // ⇒ 探活/指纹/恢复全部指向本机(next rewrites → 8802/8803)
        let url = tauri::Url::parse("http://localhost:8801/").unwrap();
        let base = resolve_backend_base(Some(&url));
        assert_eq!(base.frontend_url, "http://localhost:8801/");
        assert_eq!(base.health_url, "http://localhost:8801/api/health");
        assert_eq!(base.origin_prefix, "http://localhost:8801");
        // 深路径保留在回跳地址,但不改探活与恢复判据的 origin
        let deep = tauri::Url::parse("http://localhost:8801/agents/abc?x=1").unwrap();
        let deep_base = resolve_backend_base(Some(&deep));
        assert_eq!(deep_base.frontend_url, "http://localhost:8801/agents/abc?x=1");
        assert_eq!(deep_base.health_url, base.health_url);
        assert_eq!(deep_base.origin_prefix, base.origin_prefix);
    }

    // ── 代理 bypass 判据(2026-10-15):回环/内网探活永不走系统/env 代理 ──

    #[test]
    fn bypass_proxy_covers_loopback_and_private_rejects_public() {
        // 回环 / 特殊地址 —— 本机 dev 后端与内网部署的完整覆盖面
        assert!(should_bypass_proxy("localhost"));
        assert!(should_bypass_proxy("LOCALHOST"));
        assert!(should_bypass_proxy("127.0.0.1"));
        assert!(should_bypass_proxy("127.255.0.53"));
        assert!(should_bypass_proxy("::1"));
        assert!(should_bypass_proxy("[::1]"));
        assert!(should_bypass_proxy("0.0.0.0"));
        // RFC1918 内网段
        assert!(should_bypass_proxy("10.0.0.5"));
        assert!(should_bypass_proxy("10.255.255.255"));
        assert!(should_bypass_proxy("192.168.1.10"));
        assert!(should_bypass_proxy("172.16.0.1"));
        assert!(should_bypass_proxy("172.31.255.254"));
        // 公网与畸形输入一律不 bypass(线上生产 aizhs.top 仍走代理,2026-10-13 票结论不动)
        assert!(!should_bypass_proxy("aizhs.top"));
        assert!(!should_bypass_proxy("8.8.8.8"));
        assert!(!should_bypass_proxy("172.15.0.1"), "172.15 在 12 段外");
        assert!(!should_bypass_proxy("172.32.0.1"), "172.32 在 12 段外");
        assert!(!should_bypass_proxy("11.0.0.1"));
        assert!(!should_bypass_proxy("192.169.0.1"));
        assert!(!should_bypass_proxy("128.0.0.1"));
        assert!(!should_bypass_proxy(""));
        assert!(!should_bypass_proxy("1.2.3"), "非四段不是 IPv4");
        assert!(!should_bypass_proxy("999.1.1.1"), "段越界 parse 失败");
        assert!(!should_bypass_proxy("localhost.evil.com"), "仅精确命中 localhost");
        assert!(!should_bypass_proxy("fe80::1"), "IPv6 链路本地不在判据内(不猜)");
    }

    #[test]
    fn direct_probe_client_builds_and_bypass_holds_for_local_base() {
        // 直连 Client 可构建(reqwest no_proxy 分支不 panic),bypass 判据对
        // 开发后端基址的 host 命中 —— 两者合起来保证 select_probe_client
        // 在 localhost 联调态走直连分支。
        //
        // BUG-0041 起该函数返回 Result:正常参数必须成功(失败面由下方
        // `probe_client_build_failure_is_returned_not_panicked` 单独钉住)。
        assert!(
            build_direct_probe_client().is_ok(),
            "正常参数下直连探活 Client 必须可构建"
        );
        let base = resolve_backend_base(Some(&tauri::Url::parse("http://localhost:8801/").unwrap()));
        let host = tauri::Url::parse(&base.frontend_url)
            .ok()
            .and_then(|u| u.host_str().map(str::to_string))
            .expect("frontend_url 必须可解析出 host");
        assert_eq!(host, "localhost");
        assert!(should_bypass_proxy(&host));
    }

    // ── BUG-0041:探活 Client 构建失败必须可返回,不得 panic ──

    #[test]
    fn probe_client_build_failure_is_returned_not_panicked() {
        // 人为制造确定性故障:reqwest 的 TLS 版本区间取反(min=1.3 / max=1.2)。
        // reqwest-0.12.28 `src/async_impl/client.rs` 先按 min 过滤 ALL_VERSIONS、
        // 再按 max 过滤,两侧都留空集时走 `empty supported tls versions` 分支返回
        // `Err(builder error)` —— 正是原先 `.expect(...)` 会 panic 的那条路径。
        let faulty = reqwest::Client::builder()
            .min_tls_version(reqwest::tls::Version::TLS_1_3)
            .max_tls_version(reqwest::tls::Version::TLS_1_2);
        // 若有人把 map_err 改回 expect,本用例会以 "test panicked" 直接红 ——
        // 这正是要钉住的行为(不再是进程 abort 才能发现)。
        let err = build_client(faulty, ProbeClientError::Direct)
            .expect_err("TLS 版本区间取反必须返回 Err,不得 panic");
        let text = err.to_string();
        assert!(
            text.contains("直连探活 Client 构建失败"),
            "日志必须指出坏的是哪条探活路: {text}"
        );
        assert!(
            text.contains("empty supported tls versions"),
            "reqwest::Error 的 Display 只有 'builder error',根因必须由 source 链补上: {text}"
        );
        assert!(
            std::error::Error::source(&err).is_some(),
            "source 链不得为空(否则打印出来只有无信息量的 builder error)"
        );

        // 正向对照:同一构造入口给正常参数必须成功,不允许"为了让失败用例变绿而放宽断言"。
        assert!(
            build_client(reqwest::Client::builder(), ProbeClientError::Proxy).is_ok(),
            "正常参数不得被误判失败"
        );
    }

    #[test]
    fn backend_base_rejects_non_http_schemes() {
        // 自定义协议(tauri:// 等)没有可探活的后端 ⇒ 退回生产默认。
        // 注:offline 兜底页虽是 http(offline.localhost),但本模块只在 base 解析**之后**
        // 才可能把它写进窗口,启动期结构上读不到它,故不在此列。
        for raw in ["tauri://localhost/", "doom://index.html"] {
            let url = tauri::Url::parse(raw).unwrap();
            assert_eq!(
                resolve_backend_base(Some(&url)),
                BackendBase::default(),
                "非 http(s) 窗口 {raw} 必须退回生产默认"
            );
        }
    }

    #[test]
    fn placeholder_pages_are_not_backend_origins() {
        // 2026-12-04 真机实测:主窗被离线兜底页接管后,旧实现拿
        // `http://offline.localhost` 当后端基址 ⇒ 探活目标变成兜底页自己,
        // 且被出口门按 `.localhost` 后缀拒绝 ⇒ 永远离线 ⇒ 再次切兜底页的死循环。
        for raw in [
            "http://offline.localhost/index.html",
            "http://offline.localhost/index.html?theme=dark",
            "http://tauri.localhost/",
            // 2026-12-28 冷启动外链:主窗临时落本地引导页,不得拿它的 origin 当后端基址
            "http://localhost:8801/cold-boot.html",
            "http://tauri.localhost/cold-boot.html",
        ] {
            let url = tauri::Url::parse(raw).unwrap();
            assert!(is_placeholder_page(&url), "{raw} 必须判为占位页");
            assert_eq!(
                resolve_backend_base(Some(&url)),
                BackendBase::default(),
                "{raw} 不得被当成后端基址"
            );
        }
        // 正向对照:真实站点不得被误判
        for raw in ["https://aizhs.top/", "http://localhost:8801/"] {
            let url = tauri::Url::parse(raw).unwrap();
            assert!(!is_placeholder_page(&url), "{raw} 不是占位页");
        }
    }

    #[test]
    fn backend_base_setup_time_about_blank_falls_back_to_production() {
        // 2026-10-13 CDP 实证:setup 期 WebView2 的 Source 尚未提交首次导航,
        // `w.url()` 拿到 about:blank(或空串解析失败)。此测试锁住"非 http(s)
        // 一律回落生产默认"的语义;真正的修复在 effective_main_window_url ——
        // 活 URL 不可用时回落**配置初始 URL**,而不是直接认输。
        let url = tauri::Url::parse("about:blank").unwrap();
        assert_eq!(resolve_backend_base(Some(&url)), BackendBase::default());
    }

    #[test]
    fn configured_main_window_url_reads_external_main_window() {
        // 开发后端联调:`--config` 覆盖后的运行期配置里,main 窗口是 localhost:8801。
        // 这正是 setup 期活 URL 还不可读时要回落去找的真源。
        let config: tauri::Config = serde_json::from_value(serde_json::json!({
            "identifier": "com.ihui.desktop",
            "app": {
                "windows": [
                    { "label": "main", "url": "http://localhost:8801/" },
                    { "label": "admin", "url": "https://aizhs.top/" }
                ]
            }
        }))
        .unwrap();
        let url = configured_main_window_url(&config).expect("main 窗口必须取到 External URL");
        assert_eq!(url.as_str(), "http://localhost:8801/");
        // 只认 main:admin 的地址不能顶替
        assert_eq!(
            resolve_backend_base(Some(&url)).health_url,
            "http://localhost:8801/api/health"
        );
        // 生产薄壳同理:配置里是 aizhs.top 就得到旧常量
        let prod: tauri::Config = serde_json::from_value(serde_json::json!({
            "identifier": "com.ihui.desktop",
            "app": { "windows": [ { "label": "main", "url": "https://aizhs.top/" } ] }
        }))
        .unwrap();
        assert_eq!(
            resolve_backend_base(configured_main_window_url(&prod).as_ref()),
            BackendBase::default()
        );
    }

    #[test]
    fn configured_main_window_url_none_for_relative_or_missing_main() {
        // 相对路径(WebviewUrl::App)要再拼 devUrl/frontendDist,不在本模块职责内 ⇒ None
        let relative: tauri::Config = serde_json::from_value(serde_json::json!({
            "identifier": "com.ihui.desktop",
            "app": { "windows": [ { "label": "main", "url": "index.html" } ] }
        }))
        .unwrap();
        assert!(configured_main_window_url(&relative).is_none());
        // 没有 main 窗口 ⇒ None(不 panic)
        let no_main: tauri::Config = serde_json::from_value(serde_json::json!({
            "identifier": "com.ihui.desktop",
            "app": { "windows": [ { "label": "admin", "url": "https://aizhs.top/" } ] }
        }))
        .unwrap();
        assert!(configured_main_window_url(&no_main).is_none());
        // 空 windows ⇒ None
        let empty: tauri::Config = serde_json::from_value(serde_json::json!({
            "identifier": "com.ihui.desktop",
            "app": { "windows": [] }
        }))
        .unwrap();
        assert!(configured_main_window_url(&empty).is_none());
    }

    #[test]
    fn js_string_survives_quotes_and_backslashes() {
        assert_eq!(js_string("https://aizhs.top/agents"), "\"https://aizhs.top/agents\"");
        // 单引号不需要转义,但绝不能被"外层单引号包裹"的写法破坏(原实现即有此风险)
        assert_eq!(js_string("a'b"), "\"a'b\"");
        assert!(js_string("a\"b").contains("\\\""), "双引号必须转义");
        assert!(js_string("a\\b").contains("\\\\"), "反斜杠必须转义");
    }

    // ── 顺带钉住既有的指纹提取行为(改动不得回归) ──

    #[test]
    fn fingerprint_extracts_first_next_static_segment() {
        let html = r#"<script src="/_next/static/chunks/0kfiffa3czsbc.js"></script>"#;
        let fp = extract_frontend_fingerprint(html).expect("单段 HTML 必须给出指纹");
        assert!(fp.starts_with("chunks/0kfiffa3czsbc.js|"), "首段必须可读: {fp}");
        assert_eq!(fp.rsplit('|').next().unwrap().len(), 16, "哈希段必须 16 位: {fp}");
        assert!(extract_frontend_fingerprint("<html>no chunk here</html>").is_none());
        // 超长路径段视为异常(可能命中非资源内容),不得采信为指纹
        let long = format!("/_next/static/{}", "a".repeat(200));
        assert!(extract_frontend_fingerprint(&long).is_none());
    }

    // 2026-11-29:双段指纹 —— CSS 名是内容哈希(JS-only 部署不会变),必须再带 JS 侧信息,
    // 否则"部署了新前端但窗口一直跑旧 bundle"这件事永远没人发现。
    #[test]
    fn fingerprint_includes_chunk_set_hash_after_first_css() {
        let html = r#"<link rel="stylesheet" href="/_next/static/chunks/294od1kfcf2hu.css"><script src="/_next/static/chunks/1xyaj8wvocyiz.js"></script>"#;
        let fp = extract_frontend_fingerprint(html).expect("css+js 必须给出指纹");
        assert!(
            fp.starts_with("chunks/294od1kfcf2hu.css|"),
            "首段必须可读: {fp}"
        );
        // 只有 CSS 时退化成单段 + 哈希(不得 panic、不得返回空)
        let css_only = r#"<link rel="stylesheet" href="/_next/static/chunks/aaa.css">"#;
        let fp_css = extract_frontend_fingerprint(css_only).expect("css-only 必须给出指纹");
        assert!(fp_css.starts_with("chunks/aaa.css|"), "首段必须可读: {fp_css}");
    }

    // 2026-11-30:两次实测都撞到"某一枚 chunk 名跨构建恒定"(polyfill 恒定、末枚 js 也恒定)。
    // 结论:不能挑单枚 —— 整份 chunk 集必须参与哈希;任何一枚改名都要让指纹变。
    #[test]
    fn fingerprint_changes_when_any_chunk_in_the_set_changes() {
        let a = r#"<link rel="stylesheet" href="/_next/static/chunks/aaa.css"><script src="/_next/static/chunks/1xyaj8wvocyiz.js"></script><script src="/_next/static/chunks/41o4ue6f9eg54.js"></script>"#;
        let b = r#"<link rel="stylesheet" href="/_next/static/chunks/aaa.css"><script src="/_next/static/chunks/1xyaj8wvocyiz.js"></script><script src="/_next/static/chunks/99zz8y7x6w5v4.js"></script>"#;
        let fa = extract_frontend_fingerprint(a).expect("a 必须给出指纹");
        let fb = extract_frontend_fingerprint(b).expect("b 必须给出指纹");
        assert_ne!(fa, fb, "换掉任一 chunk 名后指纹必须变化");
        // 同一份 HTML 多次提取必须稳定(否则会误判抖动、每轮都换页)
        assert_eq!(fa, extract_frontend_fingerprint(a).unwrap());
    }

    // 2026-12-23:线上 HTML 已被边缘层改写成 `/__edge/...` 资源,全文 0 个 `/_next/static/`。
    // 旧实现只认 `/_next/static/` ⇒ baseline 永远是 None ⇒ 每 15 秒抓一次整页 HTML。
    #[test]
    fn fingerprint_recognizes_edge_prefixed_assets() {
        let html = r#"<link rel="stylesheet" href="/__edge/css/css-d462c6cc9101.css"><script src="/__edge/js/head-bb8df2a088ac.js"></script><script src="/__edge/js/route-7976aeebe0e9.js"></script>"#;
        let fp = extract_frontend_fingerprint(html).expect("__edge 资源必须能给出指纹");
        assert!(fp.starts_with("css/css-d462c6cc9101.css|"), "首段必须可读: {fp}");
        let changed = r#"<link rel="stylesheet" href="/__edge/css/css-d462c6cc9101.css"><script src="/__edge/js/head-000000000000.js"></script>"#;
        assert_ne!(fp, extract_frontend_fingerprint(changed).unwrap(), "换了 head 哈希指纹必须变化");
        assert_eq!(fp, extract_frontend_fingerprint(html).unwrap(), "同一份 HTML 多次提取必须稳定");
    }

    // ── G-698:更新检查世代互斥 —— 旧世代迟到回调必须按 checkId 作废 ──
    // (本文件唯一触碰 UPDATE_CHECK_GENERATION 的用例;其余用例并行跑互不干扰)

    #[test]
    fn stale_generation_callbacks_are_discarded_by_check_id() {
        // 发起一次检查:领取 checkId,当下不是旧世代
        let check_id = issue_update_check_id();
        assert!(!is_stale_update_check(check_id));
        // 另一条链(托盘检查/下一轮)发起新检查 → 世代推进 → 旧 checkId 作废
        invalidate_inflight_update_checks();
        assert!(
            is_stale_update_check(check_id),
            "旧世代迟到回调必须按 checkId 作废"
        );
        // 新检查自己的 checkId 在当下有效,且旧 checkId 依然作废
        let fresh_id = issue_update_check_id();
        assert!(!is_stale_update_check(fresh_id));
        assert!(is_stale_update_check(check_id));
        // 再次作废后,上一个"新"checkId 也随之变成旧世代
        invalidate_inflight_update_checks();
        assert!(is_stale_update_check(fresh_id));
    }

    // ── 票 L7220 P3:常驻循环的停机闩锁 ──
    // 本用例是 RESIDENT_LOOP_SHUTDOWN 唯一的置位者(其余用例一个都不启动常驻循环),
    // 所以"初值为未请求"这条断言在本测试二进制里成立;若将来有第二处消费或第二处
    // 置位,这条初值断言会先红,提示"一次启动一枚闩锁"这个前提已经不再成立。

    #[test]
    fn 停机请求是单向闩锁_置位后循环判据恒真() {
        assert!(
            !shutdown_requested(),
            "初值必须是未请求:否则 `start()` 一进来就 self-return,常驻循环永远不会跑"
        );
        request_shutdown();
        assert!(shutdown_requested(), "置位后循环必须读得到,否则停机是空动作");
        request_shutdown();
        assert!(shutdown_requested(), "重复请求必须幂等,不得翻转");
    }

    // ── 票 P1 僵尸实例(2026-10-22):创建失败 ⇒ 常驻循环一次都不许起 ──

    /// 纯函数两侧都要测:只测"拒绝"那一半,判据写成恒 false 也能绿,而正常运行
    /// (页面加载完成)就会永远起不来循环 —— 那是把僵尸换成"探活停摆"的另一种坏。
    #[test]
    fn 主文档未加载完成时不得进入常驻循环() {
        // 这一组就是 WebView2 创建失败的真实读数:`get_webview_window("main")` 回 Some,
        // 而主文档永远不会加载完成;健康门此刻还在等待档(未置位停机)。
        assert!(
            !should_enter_resident_loop(false, false),
            "页面从未加载完成却准入 ⇒ 对不存在的渲染端 eval,正是僵尸实例本体"
        );
        assert!(
            !should_enter_resident_loop(true, true),
            "已收到停机请求仍准入 ⇒ 健康门刚要退出,循环却又起来,清理动作被反向顶掉"
        );
        assert!(
            !should_enter_resident_loop(false, true),
            "既无渲染端又已停机,更不得准入"
        );
    }

    #[test]
    fn 主文档加载完成且未请求停机时准人() {
        assert!(
            should_enter_resident_loop(true, false),
            "健康启动被拒 ⇒ 常驻健康检查/热刷新/离线切换整条链停摆"
        );
    }

    /// 形状锁:判据写对了却漏接在常驻循环之前,是本票要防的失效型(旧守卫正是
    /// "在,却打不中")。标记用 `concat!` 拼,避免 `include_str!` 把本测试自己那串
    /// 也读成命中处(与 lib.rs 形状锁同一纪律)。
    #[test]
    fn 常驻循环前必须串上准入闸且离线兜底仍在其前() {
        const SRC: &str = include_str!("auto_refresh.rs");
        const M_LOOP: &str = concat!("lo", "op {");
        const M_ADMISSION: &str = concat!(
            "should_enter_resident_",
            "loop(crate::main_page_",
            "ready()"
        );
        const M_OFFLINE_FALLBACK: &str = concat!("启动探活失败 →", " 离线兜底页");

        // 唯一性:准入调用点只许一枚;常驻循环只在准入之后,且该区间内只许一枚。
        // 不能对全文数常驻循环标记:响应体分块读取也有一条合法循环,全文计数会把
        // 正常的分块读取误判成"第二条常驻循环"(2026-11-25 全 lib 实测踩到)。
        assert_eq!(
            SRC.matches(M_ADMISSION).count(),
            1,
            "准入判据应恰有一处调用(现 {} 处)⇒ 射程需重裁",
            SRC.matches(M_ADMISSION).count()
        );

        let admission = SRC.find(M_ADMISSION).expect("准入闸不见了");
        let after_admission = &SRC[admission..];
        assert_eq!(
            after_admission.matches(M_LOOP).count(),
            1,
            "准入闸之后应恰有一处常驻循环(现 {} 处)⇒ 准入闸可能被绕在另一条循环外面",
            after_admission.matches(M_LOOP).count()
        );
        let loop_at = admission + after_admission.find(M_LOOP).expect("常驻循环不见了");
        assert!(
            admission < loop_at,
            "准入闸排在常驻循环之后 ⇒ 创建失败时循环已经起来,本票修的就是这一型(反证)"
        );
        // (b) 的兜底能力不得被这道闸挤掉:启动探活的离线切页必须仍在准入之前,
        // 否则"离线首屏"根本没机会置位就绪,闸会把正常离线启动也判成僵尸。
        let fallback = SRC.find(M_OFFLINE_FALLBACK).expect("启动探活的离线兜底分支不见了");
        assert!(
            fallback < admission,
            "离线兜底切页被挪到准入闸之后 ⇒ 断网冷启动永远等不到就绪置位,正常用户被误杀"
        );
    }

    // ── 探活分级(2026-11-12):通知/标题/离线页按档显示,5xx 不得误报成断网 ──

    #[test]
    fn merge_probe_outcomes_prefers_server_error() {
        // 优先级:ServerError > GateDenied > Unreachable
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::Unreachable, ProbeOutcome::ServerError(503)),
            ProbeOutcome::ServerError(503)
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::ServerError(503), ProbeOutcome::Unreachable),
            ProbeOutcome::ServerError(503)
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::Unreachable, ProbeOutcome::GateDenied),
            ProbeOutcome::GateDenied
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::GateDenied, ProbeOutcome::Unreachable),
            ProbeOutcome::GateDenied
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::GateDenied, ProbeOutcome::ServerError(500)),
            ProbeOutcome::ServerError(500)
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::ServerError(500), ProbeOutcome::GateDenied),
            ProbeOutcome::ServerError(500)
        );
        // 同档取 next;ServerError 同档取较大的 status
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::ServerError(500), ProbeOutcome::ServerError(503)),
            ProbeOutcome::ServerError(503)
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::ServerError(503), ProbeOutcome::ServerError(500)),
            ProbeOutcome::ServerError(503)
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::Unreachable, ProbeOutcome::Unreachable),
            ProbeOutcome::Unreachable
        );
        assert_eq!(
            merge_probe_outcomes(ProbeOutcome::GateDenied, ProbeOutcome::GateDenied),
            ProbeOutcome::GateDenied
        );
    }

    #[test]
    fn probe_outcome_code_roundtrip() {
        for &o in &[
            ProbeOutcome::Healthy,
            ProbeOutcome::Unreachable,
            ProbeOutcome::ServerError(502),
            ProbeOutcome::GateDenied,
        ] {
            assert_eq!(ProbeOutcome::from_code(o.code(), o.status_code()), o);
        }
        assert_eq!(ProbeOutcome::from_code("unknown", 0), ProbeOutcome::Unreachable);
        assert_eq!(ProbeOutcome::Healthy.status_code(), 0);
        assert_eq!(ProbeOutcome::ServerError(502).status_code(), 502);
    }

    #[test]
    fn server_error_notice_must_not_blame_network() {
        let body = ProbeOutcome::ServerError(503).notice_body();
        assert!(body.contains("云端服务"), "通知应指向云端服务: {body}");
        assert!(!body.contains("网络连接不可用"), "不得误报成断网: {body}");
        assert!(!body.contains("本机网络"), "不得让用户检查本机网络: {body}");
        assert!(!body.contains("代理"), "不得把服务故障甩给代理设置: {body}");
        assert!(!body.contains("503"), "通知不得暴露 HTTP 状态码: {body}");
    }

    #[test]
    fn render_offline_page_has_no_unreplaced_marker() {
        let outcome = ProbeOutcome::ServerError(503);
        set_last_probe_outcome(outcome);
        let html = render_offline_page("light");
        assert!(!html.contains("{{"), "占位符必须全部替换");
        assert!(html.contains(outcome.page_reason_label()), "未注入分级原因标签");
        assert!(html.contains(outcome.page_heading()), "未注入分级标题");
        assert!(html.contains("<html lang=\"zh-CN\" class=\"light\">"), "未注入亮色主题");
        assert!(
            html.contains("<body class=\"font-sans antialiased tone-info\">"),
            "未注入状态语义色"
        );
        let detail = outcome.page_detail();
        assert!(html.contains(detail.as_str()), "未注入分级自查说明");
    }

    #[test]
    fn render_offline_page_honours_dark_theme() {
        set_last_probe_outcome(ProbeOutcome::Unreachable);
        let html = render_offline_page("dark");
        assert!(!html.contains("{{"), "暗色页也不能残留占位符");
        assert!(html.contains("<html lang=\"zh-CN\" class=\"dark\">"), "未注入暗色主题");
        assert!(
            html.contains("<body class=\"font-sans antialiased tone-warn\">"),
            "网络未就绪应走警告色"
        );
    }

    #[test]
    fn offline_theme_query_is_strictly_normalized() {
        assert_eq!(normalize_offline_theme(Some("dark")), "dark");
        assert_eq!(normalize_offline_theme(Some("light")), "light");
        assert_eq!(normalize_offline_theme(Some("Dark")), "dark");
        assert_eq!(normalize_offline_theme(Some("sepia")), "light");
        assert_eq!(resolved_offline_theme(Some("theme=dark&retry=1")), "dark");
        assert_eq!(resolved_offline_theme(Some("retry=1&theme=light")), "light");
        assert_eq!(
            offline_url("dark"),
            "http://offline.localhost/index.html?theme=dark"
        );
        assert_eq!(
            offline_retry_url("light"),
            "http://offline.localhost/index.html?theme=light&retry=1"
        );
    }

    // ── F-132:安装链进程内互斥 —— 同一时刻只允许一条安装 ──

    #[test]
    fn install_slot_is_exclusive_and_released_on_drop() {
        // 本用例是 INSTALL_IN_FLIGHT 唯一的置位者(其余用例不触碰安装链)。
        let first = try_acquire_install_slot().expect("首次必须抢到安装槽位");
        assert!(
            try_acquire_install_slot().is_none(),
            "在飞期间第二条安装链必须被拒绝(否则两个安装器互相覆盖)"
        );
        // 退出路径(含异常)靠 Drop 释放:模拟离开作用域
        drop(first);
        let again = try_acquire_install_slot().expect("释放后必须可再次获得");
        drop(again);
        assert!(
            try_acquire_install_slot().is_some(),
            "槽位释放后必须可重新抢占(否则一次失败会永久锁死更新)"
        );
        // 结尾显式释放,避免残留状态影响同进程其他用例
        INSTALL_IN_FLIGHT.store(false, Ordering::SeqCst);
    }

    // ── F-133:指纹抓取响应体上限 ──

    #[test]
    fn body_limit_rejects_oversized_responses() {
        // 恰好在阈值上允许(不多读一个字节),超过一个字节即拒绝
        assert!(!exceeds_body_limit(0, FINGERPRINT_MAX_BODY_BYTES));
        assert!(exceeds_body_limit(0, FINGERPRINT_MAX_BODY_BYTES + 1));
        // 分块累计:前一片未超限,累加后超限必须中止
        assert!(!exceeds_body_limit(FINGERPRINT_MAX_BODY_BYTES - 1, 1));
        assert!(exceeds_body_limit(FINGERPRINT_MAX_BODY_BYTES, 1));
        // 饱和加法:极大值不得 panic/回绕
        assert!(exceeds_body_limit(u64::MAX, 1));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
