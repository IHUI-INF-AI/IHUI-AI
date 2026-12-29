// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 原生桌面 agent-control 桥(2026-12-01 立)。
//!
//! 为什么住在 Rust 而不是页面 hook:正式发布壳加载的是“桌面工作台”页面,实测
//! `useAgentControl` 不在这条挂载链上;继续往前端 chunk 里塞 hook 只能得到
//! “能力不上报 / 端点不在线 / execute 超时”。本模块直接在主进程里完成三件事:
//!
//!   1. 用主窗的登录态(`auth_token` cookie,或 `IHUI_DESKTOP_AGENT_TOKEN` 环境变量)
//!      向 api 上报 `endpoint:desktop` + `desktopBrowserActions`(18 个动作:15 基础 + 交收权三动作);
//!   2. 连 api 的 `/ws/notifications`,消费 `agent.action` 的 `desktop_browser` 指令;
//!   3. 直接调 Rust `embedded_browser_agent` 执行,并把回执 POST 回
//!      `/api/agent-control/result`。
//!
//! 这条链完全绕过页面 React,主窗页面即使是一张静态壳也能工作;浏览器动作仍然
//! 落在真正的 WebView2 上(与页面 hook 走的是同一个 Rust 执行面)。
//!
//! 支持 `ws://` 与 `wss://`;生产 TLS 根证书走 webpki-roots,由
//! `tokio-tungstenite` 处理握手、帧、ping/pong,避免自写 TLS/帧层。

use std::{
    collections::{HashMap, HashSet},
    env,
    sync::{Mutex, OnceLock},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tokio::time::{sleep, timeout};
use tokio_tungstenite::{
    connect_async,
    tungstenite::{Error as WsError, Message},
};

// 动作面单一真相源(2026-12-04 收口)。
//
// 此前本文件抄了一份 `DESKTOP_BROWSER_ACTIONS`,只列了 15 个基础动作,漏掉
// `control`/`handoff`/`resume` —— 而本模块头注释第 12 行写着"18 个动作",自检
// (`desktop_browser_selftest.rs`)也硬性要求 ≥18,于是三层自相矛盾:注释说 18、
// 常量写 15、自检判红。后果不是显示问题:能力上报经 `/api/agent-control/capability`
// 上去就是 15,服务端据此认定端侧不认交收权,模型工具面直接少三项。
//
// 现在直接引用 `embedded_browser_agent::AGENT_ACTIONS`——执行面与上报面同一份常量,
// 结构上不可能再漂移(仓规 §0.6 单一真相源)。web 侧 `use-agent-control.ts` 与
// ai-service 的 `_DESKTOP_BROWSER_ACTIONS` 跨语言,由守门 `check-desktop-browser-actions-parity.mjs` 对账。
use crate::embedded_browser_agent::AGENT_ACTIONS;

const CAPABILITY_INTERVAL: Duration = Duration::from_secs(60);
const RECONNECT_INTERVAL: Duration = Duration::from_secs(5);
const WS_IDLE_TIMEOUT: Duration = Duration::from_secs(35);

static INSTANCE_ID: OnceLock<String> = OnceLock::new();

fn instance_id() -> &'static str {
    INSTANCE_ID.get_or_init(|| format!("desktop-native-{}", std::process::id()))
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// 后端基址 —— 与前端 `apps/web/src/lib/api-base-url.ts` **同一判定语义**。
///
/// 立因(2026-12-04 收口):旧实现默认硬编码 `http://127.0.0.1:8802`,而生产
/// 启动链路(`scripts/**`)从不设置 `IHUI_DESKTOP_AGENT_API` ⇒ 用户机器上的桥
/// 永远打向本机 8802(没跑后端 = ECONNREFUSED)⇒ 能力上报永远失败、WS 永远连不上,
/// AI 侧看不到 `desktop` 端点,内置浏览器在真实用户机上等于不可用。
/// 自检能过是因为它显式设了 `IHUI_DESKTOP_AGENT_API`,掩盖了这条默认值的错。
///
/// 判定序(逐条对应前端那份实现):
/// 1. `IHUI_DESKTOP_AGENT_API` 显式覆盖(本地联调 / 自检);
/// 2. 主窗 origin 可直接当基址:远端站点(生产薄壳)→ 同源 `/api/*`;
///    `localhost:8801`(dev server)→ 同源,经 next rewrites 反代 8802/8803;
/// 3. 配置初始 URL(启动早期活 URL 还是 about:blank 时的真源);
/// 4. 本地壳 / 其它回环 → `http://127.0.0.1:8802`(三端本机联调语义)。
pub(crate) fn api_base(app: &AppHandle) -> String {
    if let Ok(v) = env::var("IHUI_DESKTOP_AGENT_API") {
        let v = v.trim().trim_end_matches('/').to_string();
        if !v.is_empty() {
            return v;
        }
    }
    if let Some(origin) = window_origin_for_api(app) {
        return origin;
    }
    if let Some(url) = crate::auto_refresh::configured_main_window_url(app.config()) {
        if url.scheme() == "http" || url.scheme() == "https" {
            return url.origin().ascii_serialization();
        }
    }
    "http://127.0.0.1:8802".to_string()
}

/// 主窗 origin 能否直接当后端基址 —— 与前端 `api-base-url.ts` 的
/// `LOCAL_HOSTNAMES` / `isLocalWebDevOrigin` 同表。
///
/// 占位页(离线兜底 `offline.localhost` / 本地协议壳 `tauri.localhost`)返回 `None`:
/// 它们没有可用的 `/api/*`,交回配置初始 URL 或本机 8802。
fn window_origin_for_api(app: &AppHandle) -> Option<String> {
    let main_win = app.get_webview_window("main")?;
    let url = main_win.url().ok()?;
    api_origin_for(&url)
}

/// 纯判定(可单测,不依赖 `AppHandle`):该 URL 的 origin 能否直接当后端基址。
fn api_origin_for(url: &tauri::Url) -> Option<String> {
    if url.scheme() != "http" && url.scheme() != "https" {
        return None;
    }
    if crate::auto_refresh::is_placeholder_page(url) {
        return None;
    }
    let host = url.host_str()?.to_ascii_lowercase();
    let is_loopback = matches!(host.as_str(), "localhost" | "127.0.0.1" | "::1" | "[::1]");
    if is_loopback && url.port() != Some(8801) {
        // 非 dev server 的本地 origin(本地静态壳等)→ 本机 API,语义同前端第 3b 条。
        return None;
    }
    Some(url.origin().ascii_serialization())
}

/// macOS 专用:直接读 WKWebsiteDataStore 的持久 Cookie 仓库。
///
/// 为什么不用 `win.cookies()`:2026-12-28 实测采样钉死 macOS 启动 60s 卡死。
/// Tauri 把 `WebviewWindow::cookies()` 派发到主线程;wry 0.55.1 在里面用嵌套
/// NSRunLoop(`acceptInputForMode:beforeDate:`)等 `getAllCookies` 回调,而此期间
/// 窗口重绘回调又去抢 tao 事件循环互斥锁 ⇒ 主线程自锁,主文档永远加载不完,
/// 启动健康门 60s 后按僵尸实例退出(日志只有 `启动健康门:60ms...` 且无任何桥日志)。
/// 这里改成:主线程建窗时只留 `defaultDataStore` 指针;后台线程把
/// `getAllCookies` 非阻塞派发回主队列等回调,绝不在主线程里嵌套泵事件循环。
#[cfg(target_os = "macos")]
mod macos_cookie_store {
    use std::ptr::NonNull;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::mpsc;
    use std::time::Duration;

    use block2::RcBlock;
    use dispatch2::DispatchQueue;
    use objc2::rc::Retained;
    use objc2_foundation::{MainThreadMarker, NSArray, NSHTTPCookie};
    use objc2_web_kit::{WKHTTPCookieStore, WKWebsiteDataStore};

    static STORE_PTR: AtomicUsize = AtomicUsize::new(0);

    /// 必须在 Tauri setup 的主线程里调用一次(此时持有 MainThreadMarker)。
    pub(crate) fn init() {
        if STORE_PTR.load(Ordering::Acquire) != 0 {
            return;
        }
        let Some(mtm) = MainThreadMarker::new() else {
            log::warn!("[desktop-agent-native] macOS Cookie 仓库初始化不在主线程,跳过");
            return;
        };
        let store = unsafe { WKWebsiteDataStore::defaultDataStore(mtm) };
        let ptr = (&*store as *const WKWebsiteDataStore) as usize;
        if STORE_PTR
            .compare_exchange(0, ptr, Ordering::AcqRel, Ordering::Acquire)
            .is_ok()
        {
            // 进程生命周期常驻;避免 Retained 在静态里需要 Send/Sync。
            std::mem::forget(store);
        }
    }

    /// 从主窗的持久 Cookie 仓库读 `auth_token`;超时 2s 返回 None(不阻塞主线程)。
    pub(crate) fn auth_token() -> Option<String> {
        let ptr = STORE_PTR.load(Ordering::Acquire);
        if ptr == 0 {
            return None;
        }
        let (tx, rx) = mpsc::channel::<Option<String>>();
        DispatchQueue::main().exec_async(move || unsafe {
            let store = &*(ptr as *const WKWebsiteDataStore);
            let cookie_store: Retained<WKHTTPCookieStore> = store.httpCookieStore();
            let block = RcBlock::new(move |cookies: NonNull<NSArray<NSHTTPCookie>>| {
                let arr = cookies.as_ref();
                let mut found = None;
                for cookie in arr.to_vec() {
                    if cookie.name().to_string() == "auth_token" {
                        let value = cookie.value().to_string();
                        if !value.trim().is_empty() {
                            found = Some(value);
                            break;
                        }
                    }
                }
                let _ = tx.send(found);
            });
            cookie_store.getAllCookies(&block);
        });
        rx.recv_timeout(Duration::from_secs(2)).ok().flatten()
    }
}

/// 主窗 `auth_token` cookie 在 main webview 旁边再挂子 webview(dock)后，`win.cookies()`
/// 会间歇性返回空；桥不能因此把自己判成“未登录”。首次取到的 token 缓存住，
/// 后续 cookie 读不到时继续用缓存（登出/换号时 cookie 仍会覆盖缓存）。
fn token_cache() -> &'static Mutex<Option<String>> {
    static CACHE: OnceLock<Mutex<Option<String>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(None))
}

fn remember_token(token: &str) {
    if let Ok(mut g) = token_cache().lock() {
        *g = Some(token.to_string());
    }
}

/// 被服务端 401 否定后清缓存:下一轮强制重新读主窗 Cookie,不拿旧缓存死磕。
fn forget_cached_token() {
    if let Ok(mut g) = token_cache().lock() {
        *g = None;
    }
}

fn unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// 从 JWT 的 payload 段读 `exp`(秒)。不是 JWT / 无 exp 返回 None —— 不凭猜测判过期
/// (环境变量里的非 JWT 令牌照旧原样可用)。
fn jwt_exp_secs(token: &str) -> Option<u64> {
    use base64::engine::general_purpose::URL_SAFE_NO_PAD;
    use base64::Engine as _;
    let payload = token.split('.').nth(1)?;
    let bytes = URL_SAFE_NO_PAD.decode(payload).ok()?;
    let v: Value = serde_json::from_slice(&bytes).ok()?;
    v.get("exp").and_then(Value::as_u64)
}

/// 令牌是否已过期(提前 30s 视为过期:临界点发出去必 401)。
fn token_expired(token: &str, now_secs: u64) -> bool {
    matches!(jwt_exp_secs(token), Some(exp) if exp <= now_secs.saturating_add(30))
}

/// 登录态取值序的唯一实现(2026-12-29 加固):主窗第一方 Cookie → 环境变量兜底 → 首次成功缓存。
///
/// 为什么 Cookie 排第一(而不是环境变量):本机曾留下一个 64 位不透明串
/// `IHUI_DESKTOP_AGENT_TOKEN`;旧序环境变量优先,而 `token_expired` 只对 JWT 判过期
/// (不透明串恒判「未过期」)⇒ 它永久盖住主窗里刚轮转的有效 Cookie,401 后清缓存也只会
/// 再次取回同一个死串,capability/WS 永远连不上。主窗 Cookie 无效/过期时才轮到环境变量
/// (本地验证入口)与缓存兜底。纯函数便于单测钉住优先级。
fn pick_agent_token(
    cookie: Option<&str>,
    env_token: Option<&str>,
    cached: Option<&str>,
    now_secs: u64,
) -> Option<String> {
    [cookie, env_token, cached]
        .into_iter()
        .flatten()
        .map(str::trim)
        .find(|v| !v.is_empty() && !token_expired(v, now_secs))
        .map(str::to_string)
}

/// 读主窗第一方 `auth_token` Cookie(macOS 走持久 Cookie 仓库)。
fn main_window_cookie_token(app: &AppHandle) -> Option<String> {
    #[cfg(target_os = "macos")]
    {
        macos_cookie_store::auth_token()
    }
    #[cfg(not(target_os = "macos"))]
    {
        let win = app.get_webview_window("main")?;
        let cookies = win.cookies().ok()?;
        let c = cookies.iter().find(|c| c.name() == "auth_token")?;
        let v = c.value().trim().to_string();
        (!v.is_empty()).then_some(v)
    }
}

/// `pub(crate)` 是为了让 `desktop_browser_selftest` 复用同一条取值序,
/// 而不是自建第二套(自建必然漂移)。
pub(crate) fn agent_token(app: &AppHandle) -> Option<String> {
    let now = unix_secs();
    let cookie = main_window_cookie_token(app);
    let env_token = env::var("IHUI_DESKTOP_AGENT_TOKEN").ok();
    let cached = token_cache().lock().ok().and_then(|g| g.clone());
    match pick_agent_token(cookie.as_deref(), env_token.as_deref(), cached.as_deref(), now) {
        Some(token) => {
            remember_token(&token);
            Some(token)
        }
        None => {
            // 过期/无效缓存绝不再当登录态用 —— 线上实测 capability/ws 拿着过期
            // access token 连续 401 三小时+(5 分钟一枪),主窗 Cookie 换新后该桥也看不见。
            forget_cached_token();
            None
        }
    }
}

/// macOS 主线程 setup 期初始化持久 Cookie 仓库指针(见 `macos_cookie_store` 头注)。
#[cfg(target_os = "macos")]
pub(crate) fn init_macos_cookie_store() {
    macos_cookie_store::init();
}

fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        // 本机验证时系统代理 127.0.0.1:7897 会把 127.0.0.1 也劫走;这里明确 no_proxy。
        .no_proxy()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("构建 HTTP client 失败: {e}"))
}

async fn post_json(
    client: &reqwest::Client,
    url: &str,
    token: &str,
    body: &Value,
) -> Result<Value, String> {
    let resp = client
        .post(url)
        .bearer_auth(token)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .body(body.to_string())
        .send()
        .await
        .map_err(|e| format!("POST {url} 失败: {e}"))?;
    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("读取 {url} 响应失败: {e}"))?;
    if !status.is_success() {
        return Err(format!(
            "POST {url} HTTP {status}: {}",
            text.chars().take(300).collect::<String>()
        ));
    }
    serde_json::from_str::<Value>(&text)
        .map_err(|e| format!("解析 {url} 响应失败: {e}(前300字:{})", text.chars().take(300).collect::<String>()))
    }

async fn capability_report(app: &AppHandle) -> Result<Value, String> {
    let token = agent_token(app).ok_or_else(|| "没有 auth_token / IHUI_DESKTOP_AGENT_TOKEN".to_string())?;
    let client = http_client()?;
    let body = json!({
        "endpoint": "desktop",
        "instanceId": instance_id(),
        "browserActions": [],
        "desktopBrowserActions": AGENT_ACTIONS,
        // 2026-12-23:原生桥接管桌面电脑控制(总开关未开时上报空数组)。
        "computerActions": crate::desktop_computer::reported_actions(),
        "reportedAt": now_millis().to_string(),
        "version": env!("CARGO_PKG_VERSION"),
    });
    let url = format!("{}/api/agent-control/capability", api_base(app));
    post_json(&client, &url, &token, &body).await
}

/// POST `/ws/ticket`(根路径)和 `/api/ws/ticket`(带 api 前缀)两路都试:
/// 不同部署版本把 ws 插件挂在不同的前缀上,端上只认一条就会“明明登录了却连不上”。
async fn ws_ticket(app: &AppHandle, client: &reqwest::Client, token: &str) -> Result<String, String> {
    // 两路都失败时把每路的错误都保留(此前只留最后一条,/ws/ticket 的 401 被
    // /api/ws/ticket 的 404 盖住,日志读起来像"路由不存在"而真凶是令牌被拒)。
    let mut failures: Vec<String> = Vec::new();
    for path in ["/ws/ticket", "/api/ws/ticket"] {
        let url = format!("{}{}", api_base(app), path);
        match client
            .post(&url)
            .bearer_auth(token)
            .header("Accept", "application/json")
            .send()
            .await
        {
            Ok(resp) => {
                let status = resp.status();
                let text = resp.text().await.unwrap_or_default();
                if !status.is_success() {
                    failures.push(format!(
                        "POST {url} HTTP {status}: {}",
                        text.chars().take(200).collect::<String>()
                    ));
                    continue;
                }
                let v: Value = match serde_json::from_str(&text) {
                    Ok(v) => v,
                    Err(e) => {
                        failures.push(format!("解析 {url} 失败: {e}"));
                        continue;
                    }
                };
                let field = v
                    .get("data")
                    .and_then(|d| d.get("wsToken").or_else(|| d.get("ticket")))
                    .and_then(Value::as_str)
                    .unwrap_or("");
                if !field.is_empty() && field != "***" {
                    return Ok(field.to_string());
                }
                failures.push(format!(
                    "{url} 没有返回可用 wsToken: {}",
                    text.chars().take(200).collect::<String>()
                ));
            }
            Err(e) => failures.push(format!("POST {url} 失败: {e}")),
        }
    }
    Err(failures.join("; "))
}

fn ws_url(app: &AppHandle, ticket: &str) -> Result<String, String> {
    let api = api_base(app);
    let default_url = if let Some(rest) = api.strip_prefix("https://") {
        format!("wss://{rest}/ws/notifications")
    } else if let Some(rest) = api.strip_prefix("http://") {
        format!("ws://{rest}/ws/notifications")
    } else {
        return Err(format!("后端基址既不是 http:// 也不是 https://: {api}"));
    };
    let full = env::var("IHUI_DESKTOP_AGENT_WS").unwrap_or(default_url);
    if !full.starts_with("ws://") && !full.starts_with("wss://") {
        return Err(format!("IHUI_DESKTOP_AGENT_WS 不是 ws/wss URL: {full}"));
    }
    let sep = if full.contains('?') { '&' } else { '?' };
    Ok(format!("{full}{sep}token={ticket}"))
}

/// 把 WS 升级的 `Location` 归一成下一次连接目标(纯函数,可单测)。
///
/// - 绝对 http(s)/ws(s):仅把 http(s) 换成 ws(s);
/// - 相对路径:按当前 URL 的 origin 补全(`Url::join`);
/// - 其它 scheme:拒绝 —— 不给任意协议开口子。
fn ws_target_from_location(current: &str, location: &str) -> Result<String, String> {
    let absolute = if location.starts_with("http://")
        || location.starts_with("https://")
        || location.starts_with("ws://")
        || location.starts_with("wss://")
    {
        location.to_string()
    } else {
        tauri::Url::parse(current)
            .and_then(|base| base.join(location))
            .map(|u| u.to_string())
            .map_err(|e| format!("解析 WS 重定向 Location 失败: {e}"))?
    };
    if let Some(rest) = absolute.strip_prefix("https://") {
        Ok(format!("wss://{rest}"))
    } else if let Some(rest) = absolute.strip_prefix("http://") {
        Ok(format!("ws://{rest}"))
    } else if absolute.starts_with("wss://") || absolute.starts_with("ws://") {
        Ok(absolute)
    } else {
        Err(format!("WS 重定向目标不是 http(s)/ws(s): {absolute}"))
    }
}

fn extract_action(payload: &[u8]) -> Option<(Value, Value, Option<Value>)> {
    let v: Value = serde_json::from_slice(payload).ok()?;
    let data = if v.get("type").and_then(Value::as_str) == Some("notification") {
        v.get("data")?.clone()
    } else if let Some(inner) = v.get("notification") {
        if inner.get("type").and_then(Value::as_str) == Some("notification") {
            inner.get("data")?.clone()
        } else {
            inner.clone()
        }
    } else {
        v.clone()
    };
    if data.get("type").and_then(Value::as_str) != Some("agent.action") {
        return None;
    }
    let request = data.get("request")?.clone();
    let assignment = data.get("assignment").cloned();
    Some((request, data, assignment))
}

async fn handle_action(app: &AppHandle, request: &Value, assignment: Option<&Value>) {
    let category = match request.get("category").and_then(Value::as_str) {
        Some(c) if c == "desktop_browser" || c == "computer" => c,
        _ => return,
    };
    let request_id = request
        .get("requestId")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if request_id.is_empty() {
        return;
    }
    if let Some(a) = assignment {
        let ep = a.get("endpoint").and_then(Value::as_str);
        let inst = a.get("instanceId").and_then(Value::as_str);
        if ep != Some("desktop") || inst != Some(instance_id()) {
            log::warn!(
                "[desktop-agent-native] 指令 {request_id} 非本实例: {:?}/{:?},忽略",
                ep,
                inst
            );
            return;
        }
    }
    let action = match request.get("action").and_then(Value::as_str) {
        Some(a) => a.to_string(),
        None => return,
    };
    let params = request.get("params").cloned().unwrap_or_else(|| json!({}));
    let token = match agent_token(app) {
        Some(t) => t,
        None => {
            log::warn!("[desktop-agent-native] 执行 {request_id} 时没有登录态,回执失败");
            return;
        }
    };
    let started = Instant::now();
    let (success, data, error, code): (
        bool,
        Option<Value>,
        Option<String>,
        Option<String>,
    ) = match category {
        "desktop_browser" => {
            let result = crate::embedded_browser_agent::embedded_browser_agent(
                app.clone(),
                action.clone(),
                Some(params),
            )
            .await;
            match result {
                Ok(data) => {
                    let ok = data.get("ok").and_then(Value::as_bool) != Some(false);
                    if ok {
                        (true, Some(data), None, None)
                    } else {
                        let msg = data
                            .get("error")
                            .and_then(Value::as_str)
                            .unwrap_or("内置浏览器动作失败")
                            .to_string();
                        (false, Some(data), Some(msg), Some("EXECUTION_FAILED".to_string()))
                    }
                }
                Err(e) => (false, None, Some(e), Some("EXECUTION_FAILED".to_string())),
            }
        }
        "computer" => {
            let result = if crate::desktop_computer::DESKTOP_SESSION_ACTIONS
                .contains(&action.as_str())
            {
                crate::desktop_computer::execute_session_action(&action, &params).await
            } else {
                crate::desktop_computer::execute_action(&action, &params).await
            };
            match result {
                Ok(data) => (true, Some(data), None, None),
                Err(e) => {
                    let raw = e.code;
                    let code = if crate::desktop_computer::is_known_error_code(raw) {
                        raw.to_string()
                    } else {
                        "EXECUTION_FAILED".to_string()
                    };
                    (false, None, Some(e.message), Some(code))
                }
            }
        }
        _ => unreachable!(),
    };
    let duration = started.elapsed().as_millis() as u64;
    let mut body = json!({
        "requestId": request_id,
        "success": success,
        "durationMs": duration,
        "executedBy": "desktop",
    });
    if let Some(d) = data {
        body["data"] = d;
    }
    if let Some(e) = error {
        body["error"] = Value::String(e);
    }
    if let Some(c) = code {
        body["errorCode"] = Value::String(c);
    }
    if let Some(a) = assignment {
        if let Some(t) = a.get("token").and_then(Value::as_str) {
            body["responded"] = json!({
                "instanceId": instance_id(),
                "assignmentToken": t,
            });
        }
    }
    match http_client() {
        Ok(client) => {
            let url = format!("{}/api/agent-control/result", api_base(app));
            // 回执最多投三次(1s/3s 退避)。2026-12-04 真机实测:网关对刚签发的令牌
            // 会偶发回 403 CSRF,而回执一枪失败 api 侧就只能等到 30s 超时、判
            // executedBy=unknown —— 动作明明执行了却报超时。回执按 requestId 幂等,
            // 重复投递由 api 去重,所以重试是安全且必要的。
            let mut last_err = String::new();
            let mut delivered = false;
            for attempt in 0..3u32 {
                if attempt > 0 {
                    sleep(Duration::from_secs(if attempt == 1 { 1 } else { 3 })).await;
                }
                match post_json(&client, &url, &token, &body).await {
                    Ok(v) => {
                        log::info!(
                            "[desktop-agent-native] {request_id} {action} → success={success} {duration}ms,回执 {:?}",
                            v.get("code")
                        );
                        delivered = true;
                        break;
                    }
                    Err(e) => {
                        last_err = e;
                        if attempt < 2 {
                            log::warn!(
                                "[desktop-agent-native] {request_id} 回执失败(第 {} 次),将重试: {last_err}",
                                attempt + 1
                            );
                        }
                    }
                }
            }
            if !delivered {
                log::warn!("[desktop-agent-native] {request_id} 回执三次均失败: {last_err}");
            }
        }
        Err(e) => log::warn!("[desktop-agent-native] {request_id} 回执 client 失败: {e}"),
    }
}

async fn dispatch_payload(
    app: &AppHandle,
    payload: &[u8],
    seen: &mut HashSet<String>,
    assignment_tokens: &mut HashMap<String, String>,
) {
    if let Some((request, _data, assignment)) = extract_action(payload) {
        let request_id = request
            .get("requestId")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        if request_id.is_empty() || seen.contains(&request_id) {
            return;
        }
        seen.insert(request_id.clone());
        if seen.len() > 1024 {
            seen.clear();
        }
        if let Some(a) = &assignment {
            if let Some(t) = a.get("token").and_then(Value::as_str) {
                assignment_tokens.insert(request_id.clone(), t.to_string());
            }
        }
        handle_action(app, &request, assignment.as_ref()).await;
    }
}

async fn ws_loop_once(app: &AppHandle, seen: &mut HashSet<String>, assignment_tokens: &mut HashMap<String, String>) -> Result<(), String> {
    let token = agent_token(app).ok_or_else(|| "没有登录态".to_string())?;
    let client = http_client()?;
    let ticket = ws_ticket(app, &client, &token).await?;
    let mut url = ws_url(app, &ticket)?;
    // WS 升级**不会**自动跟随 HTTP 3xx(浏览器会,tokio-tungstenite 不会)。
    // 实测(2026-12-04):生产窗口 origin `https://aizhs.top` 对
    // `wss://aizhs.top/ws/notifications` 回 `308 → https://www.aizhs.top/...`,
    // 不跟跳就永远连不上;而浏览器同源 WS 由浏览器自己跟跳,前端从未暴露此问题。
    // 这里跟最多 3 跳,只认 http(s)/ws(s),其余一律判失败。
    let mut hop = 0u8;
    let (mut ws, resp) = loop {
        match connect_async(&url).await {
            Ok(pair) => break pair,
            Err(WsError::Http(resp)) => {
                let status = resp.status();
                let location = resp
                    .headers()
                    .get("location")
                    .and_then(|v| v.to_str().ok())
                    .map(str::to_string);
                let Some(loc) = location else {
                    return Err(format!(
                        "WS 升级被拒 HTTP {status}: {}",
                        url.split('?').next().unwrap_or("")
                    ));
                };
                if !status.is_redirection() || hop >= 3 {
                    return Err(format!(
                        "WS 升级重定向异常 HTTP {status}(hop={hop}): {}",
                        url.split('?').next().unwrap_or("")
                    ));
                }
                let next = ws_target_from_location(&url, &loc)?;
                url = next;
                hop += 1;
                log::info!(
                    "[desktop-agent-native] WS 升级重定向 HTTP {status} → 跟随第 {hop} 跳: {}",
                    url.split('?').next().unwrap_or("")
                );
            }
            Err(e) => {
                return Err(format!(
                    "WS 连接失败 {}: {e}",
                    url.split('?').next().unwrap_or("")
                ))
            }
        }
    };
    log::info!(
        "[desktop-agent-native] WS 已连接 HTTP {},等待 desktop_browser / computer 指令",
        resp.status()
    );

    loop {
        let msg = match timeout(WS_IDLE_TIMEOUT, ws.next()).await {
            Ok(Some(Ok(msg))) => msg,
            Ok(Some(Err(e))) => return Err(format!("WS 读消息失败: {e}")),
            Ok(None) => return Err("WS 流结束".to_string()),
            Err(_) => {
                // 空闲超时只发 ping,不立刻断;服务端保活帧会自然回来。
                ws.send(Message::Ping(Vec::new().into()))
                    .await
                    .map_err(|e| format!("WS ping 失败: {e}"))?;
                continue;
            }
        };
        match msg {
            Message::Text(text) => {
                dispatch_payload(app, text.as_bytes(), seen, assignment_tokens).await;
            }
            Message::Binary(binary) => {
                dispatch_payload(app, binary.as_ref(), seen, assignment_tokens).await;
            }
            Message::Ping(payload) => {
                ws.send(Message::Pong(payload))
                    .await
                    .map_err(|e| format!("WS pong 失败: {e}"))?;
            }
            Message::Close(_) => return Err("服务端关闭 WS".to_string()),
            Message::Pong(_) | Message::Frame(_) => {}
        }
    }
}

pub fn spawn(app: AppHandle) {
    // 能力上报:成功后每 60s 一次;失败按 3s→6s→12s→15s 退避重试。
    //
    // 2026-12-04 真机实测:网关/代理对刚签发的令牌会偶发回 403(下一枪就正常),
    // 旧实现失败后仍等 60s ⇒ 用户端在这 60s 内"不在线",AI 侧择端失败、自检判红。
    // 失败快退避既能自愈瞬时故障,又不会在真故障时打爆接口(上限 15s)。
    let cap_app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut last_token_missing = false;
        let mut retry_delay = Duration::from_secs(3);
        let mut auth_fail_streak: u32 = 0;
        loop {
            if agent_token(&cap_app).is_some() {
                last_token_missing = false;
                match capability_report(&cap_app).await {
                    Ok(v) => {
                        retry_delay = Duration::from_secs(3);
                        auth_fail_streak = 0;
                        log::info!(
                            "[desktop-agent-native] 能力上报 OK: {}",
                            v.get("data").and_then(|d| d.get("instanceId")).and_then(Value::as_str).unwrap_or(instance_id())
                        );
                        sleep(CAPABILITY_INTERVAL).await;
                    }
                    Err(e) => {
                        // 2026-12-23:令牌过期(401 Invalid or expired token)时 15 秒一枪永远打不通,
                        // 只会在用户机器上刷日志、空转网络。鉴权类失败拉长到 5 分钟一枪,日志只在
                        // 首次与每 10 次各记一条;令牌换新后下一枪(最迟 5 分钟)自动恢复。
                        if e.contains("HTTP 401") || e.contains("Invalid or expired token") {
                            // 2026-12-29:401 后清缓存,下一轮强制重读主窗 Cookie ——
                            // 旧实现在这里一直拿过期缓存死磕三小时+,主窗已换新 token 也接不回。
                            forget_cached_token();
                            auth_fail_streak += 1;
                            if auth_fail_streak == 1 || auth_fail_streak % 10 == 0 {
                                log::warn!(
                                    "[desktop-agent-native] 能力上报鉴权失败(令牌可能已过期,连续第 {auth_fail_streak} 次): {e};300s 后重试"
                                );
                            }
                            sleep(Duration::from_secs(300)).await;
                            continue;
                        }
                        auth_fail_streak = 0;
                        log::warn!(
                            "[desktop-agent-native] 能力上报失败: {e};{}s 后重试",
                            retry_delay.as_secs()
                        );
                        sleep(retry_delay).await;
                        retry_delay = (retry_delay * 2).min(Duration::from_secs(15));
                    }
                }
            } else {
                if !last_token_missing {
                    log::warn!("[desktop-agent-native] 还没有登录态;每 10s 重试,不冒充已注册");
                    last_token_missing = true;
                }
                sleep(Duration::from_secs(10)).await;
            }
        }
    });

    // WS 消费:断线自动重连。连接成功就持续收帧;任何错误只回日志,主进程不退出。
    //
    // 2026-12-23:连接前就失败(拿票 401 令牌过期 / 404 路由不存在 / 没有登录态)时,
    // 5 秒一枪重试必然同样失败,实测每 5 秒一条 WARN、6 分钟刷满一份 40KB 日志。
    // 这类失败退避到 60s,且同一错误只记首次与每 10 次;连上后掉线才按 5s 快速重连。
    tauri::async_runtime::spawn(async move {
        const MAX_RECONNECT: Duration = Duration::from_secs(60);
        let mut seen: HashSet<String> = HashSet::new();
        let mut assignment_tokens: HashMap<String, String> = HashMap::new();
        let mut same_fail: u32 = 0;
        let mut last_fail = String::new();
        loop {
            let mut delay = RECONNECT_INTERVAL;
            match ws_loop_once(&app, &mut seen, &mut assignment_tokens).await {
                Ok(()) => {
                    same_fail = 0;
                    last_fail.clear();
                }
                Err(e) => {
                    let pre_connect_fail = e.contains("HTTP 401")
                        || e.contains("HTTP 403")
                        || e.contains("HTTP 404")
                        || e.contains("没有登录态");
                    if pre_connect_fail {
                        // 401 是令牌被否:清缓存让下一轮重读主窗 Cookie(2026-12-29)。
                        if e.contains("HTTP 401") {
                            forget_cached_token();
                        }
                        delay = MAX_RECONNECT;
                    }
                    if e == last_fail {
                        same_fail += 1;
                    } else {
                        last_fail = e.clone();
                        same_fail = 1;
                    }
                    if same_fail == 1 || same_fail % 10 == 0 {
                        log::warn!(
                            "[desktop-agent-native] WS 断开/未连上(连续第 {same_fail} 次): {e};{}s 后重连",
                            delay.as_secs()
                        );
                    }
                }
            }
            sleep(delay).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn origin_of(raw: &str) -> Option<String> {
        api_origin_for(&tauri::Url::parse(raw).unwrap())
    }

    #[test]
    fn api_origin_follows_frontend_semantics() {
        // 生产薄壳:远端站点 ⇒ 同源 /api/*(与前端 api-base-url.ts 第 2 条一致)
        assert_eq!(
            origin_of("https://aizhs.top/agents?x=1").as_deref(),
            Some("https://aizhs.top")
        );
        // 开发后端联调:localhost:8801 同源,经 next rewrites 反代到 8802/8803
        assert_eq!(
            origin_of("http://localhost:8801/chat").as_deref(),
            Some("http://localhost:8801")
        );
        // 占位页与本地协议壳没有 /api/*:必须交回配置初始 URL / 本机 8802
        assert_eq!(origin_of("http://offline.localhost/index.html"), None);
        assert_eq!(origin_of("http://tauri.localhost/"), None);
        // 其它回环(非 dev server)走本机 API 语义
        assert_eq!(origin_of("http://127.0.0.1:9999/"), None);
        assert_eq!(origin_of("tauri://localhost/"), None);
    }

    #[test]
    fn ws_redirect_target_is_normalized() {
        // 实测形态(2026-12-04):aizhs.top 对 WS 升级回 308 → www.aizhs.top
        assert_eq!(
            ws_target_from_location(
                "wss://aizhs.top/ws/notifications?token=x",
                "https://www.aizhs.top/ws/notifications?token=x"
            )
            .unwrap(),
            "wss://www.aizhs.top/ws/notifications?token=x"
        );
        // 相对 Location:按当前 origin 补全
        assert_eq!(
            ws_target_from_location(
                "wss://aizhs.top/ws/notifications?token=x",
                "/ws/notifications?token=x"
            )
            .unwrap(),
            "wss://aizhs.top/ws/notifications?token=x"
        );
        // ws/wss 原样透传
        assert_eq!(
            ws_target_from_location("wss://a/ws", "wss://b/ws").unwrap(),
            "wss://b/ws"
        );
        // 其它协议拒绝
        assert!(ws_target_from_location("wss://a/ws", "file:///etc/passwd").is_err());
    }

    #[test]
    fn token_expiry_rejects_expired_jwt_but_keeps_opaque_tokens() {
        use base64::engine::general_purpose::URL_SAFE_NO_PAD;
        use base64::Engine as _;
        let enc = |s: &str| URL_SAFE_NO_PAD.encode(s.as_bytes());
        let jwt = format!(
            "{}.{}.sig",
            enc(r#"{"alg":"HS256"}"#),
            enc(r#"{"sub":"u","exp":1000}"#)
        );
        // 过期(含提前 30s 临界档)
        assert!(token_expired(&jwt, 1000));
        // 提前 30s 档的精确边界: now=970 ⇒ 970+30=1000 ⇒ 到期;now=969 仍剩 31s,不放行前不该判过期
        assert!(token_expired(&jwt, 970));
        assert!(token_expired(&jwt, 2000));
        // 未过期
        assert!(!token_expired(&jwt, 900));
        assert!(!token_expired(&jwt, 968));
        // 非 JWT(环境变量里的不透明令牌)不凭猜测判过期
        assert!(!token_expired("opaque-token", u64::MAX));
    }

    #[test]
    fn pick_agent_token_prefers_window_cookie_and_falls_back_safely() {
        use base64::engine::general_purpose::URL_SAFE_NO_PAD;
        use base64::Engine as _;
        let enc = |s: &str| URL_SAFE_NO_PAD.encode(s.as_bytes());
        let valid = format!(
            "{}.{}.sig",
            enc(r#"{"alg":"HS256"}"#),
            enc(r#"{"sub":"u","exp":2000}"#)
        );
        let expired = format!(
            "{}.{}.sig",
            enc(r#"{"alg":"HS256"}"#),
            enc(r#"{"sub":"u","exp":1000}"#)
        );
        let opaque = "opaque-env-token";
        // 主窗 Cookie 有效 ⇒ 一律优先(旧环境变量串不得再盖住第一方登录态)
        assert_eq!(
            pick_agent_token(Some(&valid), Some(opaque), Some(opaque), 1500),
            Some(valid.clone())
        );
        // Cookie 缺失/空白/过期 ⇒ 环境变量兜底(本地验证入口仍可用)
        assert_eq!(
            pick_agent_token(None, Some(opaque), None, 1500),
            Some(opaque.to_string())
        );
        assert_eq!(
            pick_agent_token(Some("  "), Some(opaque), None, 1500),
            Some(opaque.to_string())
        );
        assert_eq!(
            pick_agent_token(Some(&expired), Some(opaque), None, 1500),
            Some(opaque.to_string())
        );
        // 都没有有效令牌 ⇒ None(过期缓存在这一档被一起筛掉)
        assert_eq!(
            pick_agent_token(Some(&expired), None, Some(&expired), 1500),
            None
        );
        // 仅缓存有效 ⇒ 缓存兜底
        assert_eq!(
            pick_agent_token(None, None, Some(&valid), 1500),
            Some(valid.clone())
        );
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
