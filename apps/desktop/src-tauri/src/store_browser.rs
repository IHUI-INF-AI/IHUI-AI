// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 应用上架平台「每账号独立浏览器」窗口(2026-11-14 立)。
//!
//! 号池里的商店账号按账号 id 各开一个 WebviewWindow,并给每个窗口指定独立的
//! WebView2 data_directory —— Cookie/LocalStorage 各自落盘、互不覆盖,关窗或
//! 重启应用后再打开仍是原账号的登录态。窗口不登记进 capabilities 的 windows 面,
//! 外部站点拿不到任何 IPC。

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::webview::cookie::{Cookie, Expiration, SameSite};
use tauri::{AppHandle, Manager, WebviewWindow};

const STORE_WINDOW_PREFIX: &str = "store-account-";
/// 已打开账号窗口的静默保活间隔:太密会触发平台风控,太疏起不到滑动续期作用。
const KEEPALIVE_INTERVAL: Duration = Duration::from_secs(300);

/// 内置浏览器里「商店后台标签」的映射:标签 id → 平台码。
///
/// 默认形态是**程序自己的内置浏览器一窗多标签**(用户口径 2026-11-15:
/// "不要跳出程序外单独开这么多窗口")。标签共享内置浏览器那一份 profile,
/// 靠 Cookie 域天然隔离各平台;这份映射只用于两件事 —— 心跳续期时按平台
/// 定位标签、关窗回写种子时知道哪些 Cookie 该抄进哪个平台槽。
static STORE_TABS: Mutex<Vec<(u64, String)>> = Mutex::new(Vec::new());
/// 启动批量开后台标签期间置位：税局保活线程必须等这批标签全部建完再动 WebView，
/// 避免两边同时向 Windows 主线程投 WebView2 调用互相等死（2026-12-24 实测偶发卡死）。
static STORE_TABS_OPENING: AtomicUsize = AtomicUsize::new(0);

pub(crate) fn store_tabs_opening() -> bool {
    STORE_TABS_OPENING.load(Ordering::SeqCst) > 0
}

struct StoreTabsOpeningGuard;
impl StoreTabsOpeningGuard {
    fn enter() -> Self {
        STORE_TABS_OPENING.fetch_add(1, Ordering::SeqCst);
        Self
    }
}
impl Drop for StoreTabsOpeningGuard {
    fn drop(&mut self) {
        STORE_TABS_OPENING.fetch_sub(1, Ordering::SeqCst);
    }
}
/// 启动批量建标签期间，页面加载回调只登记「待补种」而不读写 Cookie：
/// 建新 WebView（add_child）同时另一线程读 Cookie 会偶发把主线程卡死。
static PENDING_SEED: Mutex<Vec<(u64, String)>> = Mutex::new(Vec::new());
static PENDING_SEED_WORKER: AtomicBool = AtomicBool::new(false);
/// 空白页标签已补发过一次首次导航（每标签只补一次，避免死循环刷日志/占满线程）。
static BLANK_NAV_RETRY_TABS: Mutex<Vec<u64>> = Mutex::new(Vec::new());
/// 补种线程收尾时自动复位 `PENDING_SEED_WORKER`：即使线程中途 panic 也不会把
/// 保活线程永远卡在「等首航种子收尾」的等待里。
struct PendingSeedWorkerReset;
impl Drop for PendingSeedWorkerReset {
    fn drop(&mut self) {
        PENDING_SEED_WORKER.store(false, Ordering::SeqCst);
    }
}

pub(crate) fn store_background_busy() -> bool {
    store_tabs_opening()
        || PENDING_SEED_WORKER.load(Ordering::SeqCst)
        || !PENDING_SEED
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .is_empty()
}

fn start_pending_seed_worker(app: &AppHandle) {
    // 即使队列为空也要起：批量建标签时页面回调可能早于 remember_store_tab 丢失，
    // 由 worker 统一补扫 STORE_TABS 里尚未注入的标签。
    if PENDING_SEED_WORKER.swap(true, Ordering::SeqCst) {
        return;
    }
    let app_worker = app.clone();
    std::thread::spawn(move || {
        let _reset = PendingSeedWorkerReset;
        // 等批量建标签/首帧导航稳下来再统一补种，避免页面回调早于 remember_store_tab
        // 登记而丢失（实测 19 个平台里只有 5 个收到注入，其余永远停在登录页）。
        std::thread::sleep(Duration::from_millis(1500));
        let mut wait_rounds = 0u32;
        loop {
            let batch: Vec<(u64, String)> = {
                let mut q = PENDING_SEED.lock().unwrap_or_else(|e| e.into_inner());
                let mut out: Vec<(u64, String)> = q.drain(..).collect();
                let seeded = SEEDED_TABS.lock().unwrap_or_else(|e| e.into_inner());
                let tabs = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
                for (id, code) in tabs.iter() {
                    if !seeded.contains(id) && !out.iter().any(|(i, _)| i == id) {
                        out.push((*id, code.clone()));
                    }
                }
                out
            };
            if batch.is_empty() {
                break;
            }
            let mut wait_again = false;
            let mut issued_blank_retry = false;
            for (id, code) in batch {
                if store_tabs_opening() {
                    let mut q = PENDING_SEED.lock().unwrap_or_else(|e| e.into_inner());
                    if !q.iter().any(|(i, _)| *i == id) {
                        q.push((id, code));
                    }
                    std::thread::sleep(Duration::from_millis(200));
                    continue;
                }
                let Some(wv) =
                    app_worker.get_webview(&crate::embedded_browser::tab_webview_label(id))
                else {
                    // 标签映射在 worker 启动后消失（已被关闭/销毁）：记入已处理，避免
                    // 每次循环都把同一个死 id 重新塞回队列形成空转死循环。
                    let mut seeded = SEEDED_TABS.lock().unwrap_or_else(|e| e.into_inner());
                    if !seeded.contains(&id) {
                        seeded.push(id);
                    }
                    continue;
                };
                let url = wv.url().map(|u| u.to_string()).unwrap_or_default();
                if !(url.starts_with("http://") || url.starts_with("https://")) {
                    // child WebView 还没导航出 about:blank：留到下一轮，别把空页当首载标记已种
                    if wait_rounds >= 40 {
                        // 空白页 16 秒仍未首航：原地补发一次平台入口导航（首航任务偶发
                        // 未落地时可由这里自愈），再等一轮；仍失败才放弃并标记已处理，
                        // 绝不能每轮重复 log+mark 空转（曾把日志刷到每秒轮转 40KB）。
                        let first_retry = {
                            let mut g = BLANK_NAV_RETRY_TABS
                                .lock()
                                .unwrap_or_else(|e| e.into_inner());
                            if g.contains(&id) {
                                false
                            } else {
                                g.push(id);
                                true
                            }
                        };
                        if first_retry {
                            if let Some(p) = STORE_AUTO_OPEN
                                .iter()
                                .find(|p| p.provider_code == code.as_str())
                            {
                                log::warn!(
                                    "[store-browser] 标签 {} 一直停在空白页，补发一次入口导航: {}",
                                    code,
                                    p.login_url
                                );
                                let ok = if native_webview_navigate(&wv, p.login_url) {
                                    true
                                } else if let Ok(u) = tauri::Url::parse(p.login_url) {
                                    wv.navigate(u).is_ok()
                                } else {
                                    false
                                };
                                if ok {
                                    let mut q = PENDING_SEED
                                        .lock()
                                        .unwrap_or_else(|e| e.into_inner());
                                    if !q.iter().any(|(i, _)| *i == id) {
                                        q.push((id, code));
                                    }
                                    wait_again = true;
                                    issued_blank_retry = true;
                                    continue;
                                }
                            }
                        }
                        log::warn!("[store-browser] 标签 {} 一直停在空白页，跳过种子注入", code);
                        {
                            let mut seeded = SEEDED_TABS.lock().unwrap_or_else(|e| e.into_inner());
                            if !seeded.contains(&id) {
                                seeded.push(id);
                            }
                        }
                        mark_store_tab_seeded(id);
                        continue;
                    }
                    let mut q = PENDING_SEED.lock().unwrap_or_else(|e| e.into_inner());
                    if !q.iter().any(|(i, _)| *i == id) {
                        q.push((id, code));
                    }
                    wait_again = true;
                    continue;
                }
                on_browser_page_loaded_inner(&app_worker, id, &wv, &code);
            }
            if wait_again {
                if issued_blank_retry {
                    wait_rounds = 0;
                } else {
                    wait_rounds += 1;
                }
                std::thread::sleep(Duration::from_millis(400));
            }
        }
    });
}

/// 已完成种子注入的标签 id。
///
/// 注入只能做一次(且在 CoreWebView2 就绪之后),重复注入会把平台自己刚更新的票
/// 用旧种子顶回去 —— 那正是「登录完反而掉线」的成因。
static SEEDED_TABS: Mutex<Vec<u64>> = Mutex::new(Vec::new());
/// 已因 Google CookieMismatch 清过旧票的标签(每标签最多清一次):
/// 旧快照里的失效 Google 票会让登录页直接变成「Cookie 设置存在问题」,用户连扫码入口都看不到。
static AUTH_ERROR_RESET_TABS: Mutex<Vec<u64>> = Mutex::new(Vec::new());
/// 种子注入后的首次回跳重试（每标签最多一次）：SSO 偶发慢半拍/Google 首跳
/// 落到营销页时再回平台入口试一次，避免永久停在登录/营销页。
static POST_SEED_RETRY: Mutex<Vec<u64>> = Mutex::new(Vec::new());
/// 最近一轮保活探针对每个平台的结论：1=确认存活，-1=掉线/待确认，0=尚未判定。
/// 掉线或待确认的平台一律禁止回写号池种子，避免把登录页下发的匿名 Cookie
/// 覆盖进上次有效的登录态（尤其页面卡死、探针超时或 URL 还在原控制台时）。
static STORE_SESSION_STATE: Mutex<Vec<(String, i8)>> = Mutex::new(Vec::new());

fn mark_store_session_state(code: &str, state: i8) {
    let mut guard = STORE_SESSION_STATE.lock().unwrap_or_else(|e| e.into_inner());
    guard.retain(|(c, _)| c != code);
    guard.push((code.to_string(), state));
}

fn store_session_state(code: &str) -> i8 {
    let guard = STORE_SESSION_STATE.lock().unwrap_or_else(|e| e.into_inner());
    guard
        .iter()
        .find(|(c, _)| c == code)
        .map(|(_, s)| *s)
        .unwrap_or(0)
}

/// 记下「这个标签属于哪个平台」。同一平台重开时先摘旧 id,避免僵尸映射。
fn remember_store_tab(id: u64, platform_code: &str) {
    let mut guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
    guard.retain(|(_, code)| code.as_str() != platform_code);
    guard.push((id, platform_code.to_string()));
}

/// 取某平台对应的标签 id(不存在返回 None)。
fn store_tab_id(platform_code: &str) -> Option<u64> {
    let guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
    guard
        .iter()
        .find(|(_, code)| code.as_str() == platform_code)
        .map(|(id, _)| *id)
}

/// 取某平台当前登录态的 Cookie 罐。
///
/// 内置浏览器标签优先(默认形态),其次是旧形态的独立窗口;两者都没有 ⇒ None。
fn store_platform_cookies(
    app: &AppHandle,
    platform_code: &str,
    default_uid: &str,
) -> Option<Vec<Cookie<'static>>> {
    if let Some(id) = store_tab_id(platform_code) {
        if let Some(wv) = app.get_webview(&crate::embedded_browser::tab_webview_label(id)) {
            if let Ok(list) = wv.jar_cookies() {
                return Some(list);
            }
        }
    }
    let key = format!("{}__{}", platform_code, fnv1a_base36(default_uid));
    app.get_webview_window(&window_label(&key))
        .and_then(|w| w.jar_cookies().ok())
}

/// 商店平台登录页允许主机(与 packages/shared/src/constants/store-platforms.ts 对齐)。
/// 即使本机没有该平台的种子文件,也不允许把任意站点装进商店账号窗口。
const STORE_PLATFORM_LOGIN_HOSTS: &[(&str, &str)] = &[
    ("huawei-agc", "developer.huawei.com"),
    ("oppo-store", "open.oppomobile.com"),
    ("vivo-store", "dev.vivo.com.cn"),
    ("xiaomi-store", "dev.mi.com"),
    ("honor-store", "developer.honor.com"),
    ("yyb-store", "app.open.qq.com"),
    ("google-play", "play.google.com"),
    ("apkpure", "developer.apkpure.com"),
    ("360-store", "dev.360.cn"),
    ("ali-store", "aliapp-open.9game.cn"),
    ("meizu", "open.flyme.cn"),
    ("samsung", "seller.samsungapps.com"),
    ("wechat-mp", "mp.weixin.qq.com"),
    ("alipay-open", "open.alipay.com"),
    ("douyin-open", "developer.open-douyin.com"),
    ("baidu-miniapp", "smartprogram.baidu.com"),
    ("kuaishou-open", "open.kuaishou.com"),
    ("app-store-connect", "appstoreconnect.apple.com"),
    ("chrome-web-store", "chrome.google.com"),
];

/// 本机会话种子目录:优先环境变量,其次常见同步盘盘符(与项目密钥纪律同口径)。
fn secret_dir() -> Option<PathBuf> {
    if let Some(v) = std::env::var_os("IHUI_SECRET_DIR") {
        let p = PathBuf::from(v);
        if p.is_dir() {
            return Some(p);
        }
    }
    for p in [
        "F:\\BaiduSyncdisk\\密钥",
        "D:\\BaiduSyncdisk\\密钥",
        "E:\\BaiduSyncdisk\\密钥",
    ] {
        let pb = PathBuf::from(p);
        if pb.is_dir() {
            return Some(pb);
        }
    }
    // 无同步盘时回落到应用数据目录（云端号池登录后回写 seed 的默认落点）。
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        let pb = PathBuf::from(local).join(crate::app_identity::get());
        if pb.is_dir() {
            return Some(pb);
        }
    }
    None
}

/// 读取 `store-sessions.json` 里某个平台的登录态种子(只从本机密钥库读,不进仓)。
fn load_session_seed(platform_code: &str) -> Option<serde_json::Value> {
    if platform_code.is_empty() {
        return None;
    }
    let raw = std::fs::read_to_string(secret_dir()?.join("store-sessions.json")).ok()?;
    let v: serde_json::Value = serde_json::from_str(&raw).ok()?;
    v.get("systems")?.get(platform_code).cloned()
}

/// 判断种子里的 Cookie 是否覆盖目标主机（按浏览器同款域匹配，避免把别家域 Cookie 发出去）。
fn seed_cookie_header_for_host(seed: &serde_json::Value, host: &str) -> Option<String> {
    let cookies = seed.get("cookies")?.as_array()?;
    let host = host.trim().trim_end_matches('.').to_ascii_lowercase();
    let mut parts: Vec<String> = Vec::new();
    for c in cookies {
        let name = c.get("name").and_then(|v| v.as_str()).unwrap_or("").trim();
        let value = c.get("value").and_then(|v| v.as_str()).unwrap_or("");
        if name.is_empty() {
            continue;
        }
        let domain = c
            .get("domain")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .trim_start_matches('.')
            .to_ascii_lowercase();
        if domain.is_empty() || !(host == domain || host.ends_with(&format!(".{domain}"))) {
            continue;
        }
        parts.push(format!("{name}={value}"));
    }
    if parts.is_empty() {
        None
    } else {
        Some(parts.join("; "))
    }
}

/// 启动自动打开后台标签前的轻量探活：只给「种子仍在且平台接口仍认这枚会话」的平台
/// 建隐藏页。未登录/已过期的平台不建任何 WebView（当前实测多数平台停在登录页却常驻
/// 渲染进程），等用户主动点开登录或后续云端 HTTP 保活接管；手动打开不受此限制。
async fn store_seed_session_alive(p: &AutoOpenPlatform) -> bool {
    let Some(seed) = load_session_seed(p.provider_code) else {
        return false;
    };
    let Some(base) = tauri::Url::parse(p.login_url).ok() else {
        return false;
    };
    let hint = if p.keepalive_hint.starts_with("http://") || p.keepalive_hint.starts_with("https://") {
        p.keepalive_hint.to_string()
    } else {
        format!(
            "{}{}",
            base.origin().ascii_serialization(),
            p.keepalive_hint
        )
    };
    let Ok(url) = reqwest::Url::parse(&hint) else {
        return false;
    };
    let Some(host) = url.host_str().map(str::to_string) else {
        return false;
    };
    let Some(cookie) = seed_cookie_header_for_host(&seed, &host) else {
        return false;
    };
    let Ok(client) = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(8))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0")
        .build()
    else {
        return false;
    };
    match client
        .get(url)
        .header(reqwest::header::COOKIE, cookie)
        .header(reqwest::header::ACCEPT, "text/html,application/json;q=0.9,*/*;q=0.8")
        .send()
        .await
    {
        Ok(resp) => {
            let status = resp.status();
            if status.is_success() {
                log::info!(
                    "[store-browser] 平台 {} 种子会话探活通过({}),本次保留后台保活",
                    p.provider_code,
                    status.as_u16()
                );
                true
            } else {
                log::info!(
                    "[store-browser] 平台 {} 种子会话已失效({}),不自动打开后台标签",
                    p.provider_code,
                    status.as_u16()
                );
                false
            }
        }
        Err(e) => {
            log::info!(
                "[store-browser] 平台 {} 种子会话探活失败,不自动打开后台标签: {}",
                p.provider_code,
                e
            );
            false
        }
    }
}

/// 把登录态种子拼成页面初始化脚本:在页面脚本之前写 Cookie/LocalStorage/SessionStorage。
///
/// 语义是**每页只补缺**(见下方循环里的 `if (existing[c.name])`):同名 Cookie 已在就跳过,
/// 所以永远不会用旧种子覆盖平台/用户刚登录得到的新值。为什么不做「一次性哨兵」:
/// 原生 CookieManager 会静默拒收个别值(实测 base64 尾 `=` 的两枚会话 Cookie),
/// 一次即弃就再也补不回来;而 HttpOnly Cookie 浏览器禁止 JS 改写,补写被静默忽略,
/// 所以「每页补缺」对真会话是安全空操作(Google/vivo/华为 的关键会话正是 HttpOnly)。
pub(crate) fn build_seed_script(seed: &serde_json::Value) -> String {
    build_seed_script_with_mode(seed, false)
}

/// 覆盖式补种脚本：号池快照比当前 profile 里的旧票更新、且实测当前未登录时使用。
/// 只覆盖快照里存在的 localStorage 键；仍只在种子所属域名上执行，绝不写到其它源。
pub(crate) fn build_seed_script_overwrite(seed: &serde_json::Value) -> String {
    build_seed_script_with_mode(seed, true)
}

fn build_seed_script_with_mode(seed: &serde_json::Value, overwrite: bool) -> String {
    let seed_json = serde_json::to_string(seed).unwrap_or_else(|_| "null".to_string());
    let overwrite_js = if overwrite { "true" } else { "false" };
    format!(
        r#"
(function () {{
  try {{
    var seed = {seed_json};
    if (!seed) return;
    var OVERWRITE = {overwrite_js};
    // 初始化脚本也会在第三方子 frame 执行:只允许顶层文档,且当前站点必须属于种子 Cookie 域,
    // 否则广告/埋点 iframe 会把种子值写进它自己 origin 的存储。
    if (window.top !== window) return;
    var cookieDomain = String(seed.cookieDomain || '');
    var domain = cookieDomain.toLowerCase().replace(/^\./, '');
    if (!domain) return;
    var host = String(location.hostname || '').toLowerCase();
    if (host !== domain && host.slice(-(domain.length + 1)) !== '.' + domain) return;
    // sessionStorage 是「每会话」存储:哨兵在也要补,否则重启后种子里的
    // sessionStorage 永远缺失(vivo 的内置登录态就依赖它)。
    var ss = seed.sessionStorage || {{}};
    for (var k2 in ss) {{
      try {{ if (OVERWRITE || sessionStorage.getItem(k2) === null) sessionStorage.setItem(k2, ss[k2]); }} catch (e) {{}}
    }}
    // Cookie 只交给原生 CookieManager 写:JS 里 document.cookie 看不到 HttpOnly 票,
    // 以前在这里「补写」会把原生写好的 HttpOnly 票覆盖成非 HttpOnly、还会给
    // host-only 票多造一份 `.host` 域副本(Google CookieMismatch/重复票根因)。
    // localStorage 只在本次浏览器里首次看到该平台域时写一次(写前就落标记),
    // 之后页面自己刷新/轮换的 token 不再被旧快照覆盖;初始化脚本必须早于页面
    // 自己的 JS 执行,否则华为等 SPA 首帧读不到 localStorage 会立刻踢回登录页。
    var MARK = '__ihui_ls_seeded_v1';
    var already = false;
    try {{ already = localStorage.getItem(MARK) === '1'; }} catch (e) {{}}
    // 站点在登录/登出时会清空 localStorage,把 MARK 一起清掉;若只认 localStorage,
    // 下一次文档加载会把旧种子重新灌进同源存储、覆盖刚登录拿到的新 token。
    // 再用一枚 host-only Cookie 做同源哨兵:清 localStorage 不会清掉它。
    // 覆盖模式(种子 savedAt 更新且当前未登录)必须连 localStorage 一起覆盖:
    // 旧哨兵只防“普通初始化脚本”覆盖页面新 token,不能反过来挡住新号池快照。
    if (!already) {{
      try {{ already = document.cookie.indexOf('__ihui_ls_seed_done=1') >= 0; }} catch (e) {{}}
    }}
    if (!already || OVERWRITE) {{
      var ls = seed.localStorage || {{}};
      for (var k in ls) {{
        try {{
          if (OVERWRITE || localStorage.getItem(k) === null) localStorage.setItem(k, ls[k]);
        }} catch (e) {{}}
      }}
      try {{ localStorage.setItem(MARK, '1'); }} catch (e) {{}}
      try {{ document.cookie = '__ihui_ls_seed_done=1; path=/; max-age=31536000; SameSite=Lax'; }} catch (e) {{}}
    }}
  }} catch (e) {{}}
}})();
"#
    )
}

/// 把种子 Cookie **以原生 CookieManager 写进窗口 profile**(支持 HttpOnly)。
///
/// 为什么不能只靠初始化脚本:`document.cookie` 既读不到也写不了 HttpOnly Cookie,而
/// Google/vivo/华为的关键会话 Cookie 恰恰是 HttpOnly —— 只走 JS 的种子对它们等于没种
/// (还会因回读不到而反复重试)。这里改由 WebView2 CookieManager 直写,页面首帧请求即带上。
///
/// 安全:只允许写该平台自己的 Cookie 域(与 `build_store_page_script` 同一条判据),
/// 防止被 XSS 的线上页借 IPC 把 Cookie 注入任意站点。返回 (补写成功条数, 已有跳过条数)。
/// 能读写 Cookie 的 webview。
///
/// 商店账号有两种承载形态,共用同一套种子注入 / 续期 / 回写逻辑:
/// ① **内置浏览器的标签页**(默认,`browser-tab-<id>` 子 webview,一窗多标签);
/// ② 旧形态的每账号独立窗口(`WebviewWindow`,独立 data_directory)。
/// 两者 Cookie API 完全同形,故用 trait 抹平,免得逻辑写两份。
pub(crate) trait CookieJar {
    fn jar_cookies(&self) -> tauri::Result<Vec<Cookie<'static>>>;
    fn jar_set_cookie(&self, cookie: Cookie<'_>) -> tauri::Result<()>;
    fn jar_delete_cookie(&self, cookie: Cookie<'static>) -> tauri::Result<()>;
    /// 按原始 Domain 属性写入（`.chinatax.gov.cn` 这类前导点必须保留，
    /// 否则 WebView2 会落成 host-only Cookie，只发父域、不发 tpass/etax 子域）。
    fn jar_set_cookie_domain(&self, cookie: Cookie<'_>, domain_attr: &str) -> tauri::Result<()> {
        let _ = domain_attr;
        self.jar_set_cookie(cookie)
    }
    fn jar_delete_cookie_domain(
        &self,
        cookie: Cookie<'static>,
        domain_attr: &str,
    ) -> tauri::Result<()> {
        let _ = domain_attr;
        self.jar_delete_cookie(cookie)
    }
}

impl CookieJar for WebviewWindow {
    fn jar_cookies(&self) -> tauri::Result<Vec<Cookie<'static>>> {
        self.cookies()
    }
    fn jar_set_cookie(&self, cookie: Cookie<'_>) -> tauri::Result<()> {
        self.set_cookie(cookie)
    }
    fn jar_delete_cookie(&self, cookie: Cookie<'static>) -> tauri::Result<()> {
        self.delete_cookie(cookie)
    }
}

#[cfg(windows)]
fn native_webview_cookie_op(
    wv: &tauri::webview::Webview,
    name: &str,
    value: &str,
    domain_attr: &str,
    path: &str,
    expires: Option<i64>,
    http_only: Option<bool>,
    secure: Option<bool>,
    same_site: Option<SameSite>,
    delete: bool,
) -> bool {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_COOKIE_SAME_SITE_KIND_LAX, COREWEBVIEW2_COOKIE_SAME_SITE_KIND_NONE,
        COREWEBVIEW2_COOKIE_SAME_SITE_KIND_STRICT, ICoreWebView2_2,
    };
    use windows_core::{Interface, HSTRING};
    let name_h = HSTRING::from(name.to_string());
    let value_h = HSTRING::from(value.to_string());
    let domain_h = HSTRING::from(domain_attr.to_string());
    let path_h = HSTRING::from(path.to_string());
    let delivered = wv.with_webview(move |pw| {
        let run = || -> windows_core::Result<()> {
            let controller = pw.controller();
            let core = unsafe { controller.CoreWebView2()? };
            let core2: ICoreWebView2_2 = core.cast()?;
            let mgr = unsafe { core2.CookieManager()? };
            let c = unsafe { mgr.CreateCookie(&name_h, &value_h, &domain_h, &path_h)? };
            if delete {
                unsafe { mgr.DeleteCookie(&c)? };
                return Ok(());
            }
            if let Some(exp) = expires {
                unsafe { c.SetExpires(exp as f64)? };
            }
            if let Some(h) = http_only {
                unsafe { c.SetIsHttpOnly(h)? };
            }
            if let Some(s) = secure {
                unsafe { c.SetIsSecure(s)? };
            }
            if let Some(ss) = same_site {
                let kind = match ss {
                    SameSite::Lax => COREWEBVIEW2_COOKIE_SAME_SITE_KIND_LAX,
                    SameSite::Strict => COREWEBVIEW2_COOKIE_SAME_SITE_KIND_STRICT,
                    SameSite::None => COREWEBVIEW2_COOKIE_SAME_SITE_KIND_NONE,
                };
                unsafe { c.SetSameSite(kind)? };
            }
            unsafe { mgr.AddOrUpdateCookie(&c)? };
            Ok(())
        };
        if let Err(e) = run() {
            log::warn!("[store-browser] 原生 Cookie 操作失败: {e}");
        }
    });
    // with_webview 只是把闭包投递到 UI 线程(`send_user_message` 异步返回)。
    // 这里只能判断「已投递」,不能等 AtomicBool(以前等它 ⇒ 永远 false ⇒ 每次
    // 都回落 Tauri set_cookie;而 wry 的 cookie.domain() 会剥掉前导点,回落结果
    // 变成 host-only 副本,与原生闭包稍后写入的 `.domain` 票并存,Google 等
    // 站点看到同名重复 Cookie 直接判 CookieMismatch)。
    delivered.is_ok()
}

impl CookieJar for tauri::webview::Webview {
    fn jar_cookies(&self) -> tauri::Result<Vec<Cookie<'static>>> {
        self.cookies()
    }
    fn jar_set_cookie(&self, cookie: Cookie<'_>) -> tauri::Result<()> {
        self.set_cookie(cookie)
    }
    fn jar_delete_cookie(&self, cookie: Cookie<'static>) -> tauri::Result<()> {
        self.delete_cookie(cookie)
    }
    fn jar_set_cookie_domain(&self, cookie: Cookie<'_>, domain_attr: &str) -> tauri::Result<()> {
        #[cfg(windows)]
        {
            let expires = if let Some(ma) = cookie.max_age() {
                Some((tauri::webview::cookie::time::OffsetDateTime::now_utc() + ma).unix_timestamp())
            } else {
                cookie.expires_datetime().map(|dt| dt.unix_timestamp())
            };
            let ok = native_webview_cookie_op(
                self,
                cookie.name(),
                cookie.value(),
                domain_attr,
                cookie.path().unwrap_or("/"),
                expires,
                cookie.http_only(),
                cookie.secure(),
                cookie.same_site(),
                false,
            );
            if ok {
                // 旧版本/旧登录可能在同一个 profile 留下 `chinatax.gov.cn` host-only
                // 同名副本；跨子域票只认 `.chinatax.gov.cn`，顺手清掉 host-only 副本，
                // 避免请求同时带两枚同名 Cookie 让服务端取错值。
                if domain_attr.starts_with('.') {
                    let host_only = domain_attr.trim_start_matches('.');
                    let _ = native_webview_cookie_op(
                        self,
                        cookie.name(),
                        "",
                        host_only,
                        cookie.path().unwrap_or("/"),
                        None,
                        None,
                        None,
                        None,
                        true,
                    );
                }
                return Ok(());
            }
        }
        self.set_cookie(cookie)
    }
    fn jar_delete_cookie_domain(
        &self,
        cookie: Cookie<'static>,
        domain_attr: &str,
    ) -> tauri::Result<()> {
        #[cfg(windows)]
        {
            let ok = native_webview_cookie_op(
                self,
                cookie.name(),
                cookie.value(),
                domain_attr,
                cookie.path().unwrap_or("/"),
                None,
                None,
                None,
                None,
                true,
            );
            if ok {
                return Ok(());
            }
        }
        self.delete_cookie(cookie)
    }
}

fn seed_native_cookies<W: CookieJar>(
    win: &W,
    host: &str,
    seed: &serde_json::Value,
) -> (usize, usize) {
    seed_native_cookies_with_policy(win, host, seed, false)
}

/// 种子上写回 WebView2 的 Domain 属性:普通票一律保留前导点(域票),只有 `__Host-`
/// 或明确 hostOnly 的票才落到精确主机。单拎出来便于回归测试。
/// 把「种子 localStorage/sessionStorage 注入脚本」注册成该标签的初始化脚本：
/// WebView2 在新文档创建、页面自身 JS 执行之前运行，解决华为/小米/vivo 等
/// SPA 首帧读不到 localStorage 就立刻跳登录页的问题。
#[cfg(target_os = "windows")]
fn register_store_storage_init_script(wv: &tauri::webview::Webview, seed: &serde_json::Value) -> bool {
    use webview2_com::AddScriptToExecuteOnDocumentCreatedCompletedHandler;
    use windows_core::HSTRING;
    // 初始化脚本只补缺、绝不覆盖页面自己已经写入的新 token:用 overwrite 模式时,
    // 站点登录过程清空 localStorage 后哨兵丢失,下一次文档加载会把旧种子覆盖到
    // 刚登录的新值上,表现就是「扫完又掉登录」。
    let script = build_seed_script(seed);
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
                    &HSTRING::from(script.as_str()),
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
    if delivered.is_err() {
        return false;
    }
    matches!(rx.recv_timeout(Duration::from_secs(4)), Ok(Ok(_)))
}

/// 原生导航：作为 `with_webview` 消息排在 Cookie 写入之后，保证页面首请求
/// 一定带上刚补的票（Tauri 的 `navigate` 与原生写队列曾出现抢跑，Google 首跳
/// 因此落到未登录营销页）。
#[cfg(target_os = "windows")]
fn native_webview_navigate(wv: &tauri::webview::Webview, url: &str) -> bool {
    use windows_core::HSTRING;
    let url_h = HSTRING::from(url.to_string());
    let delivered = wv.with_webview(move |pw| {
        let run = || -> windows_core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            unsafe { core.Navigate(&url_h)?; }
            Ok(())
        };
        if let Err(e) = run() {
            log::warn!("[store-browser] 原生导航失败: {e}");
        }
    });
    delivered.is_ok()
}

#[cfg(not(target_os = "windows"))]
fn native_webview_navigate(_wv: &tauri::webview::Webview, _url: &str) -> bool {
    false
}

/// 同步执行顶层文档脚本并取回 JSON 结果。只在阻塞线程（页面加载 worker / 保活线程）调用，
/// 内部只等 `timeout`，绝不占 Tokio 工作线程。
#[cfg(target_os = "windows")]
fn native_webview_eval_json_sync(
    wv: &tauri::webview::Webview,
    script: &str,
    timeout: Duration,
) -> Option<serde_json::Value> {
    use webview2_com::ExecuteScriptCompletedHandler;
    use windows_core::HSTRING;
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_fail = tx.clone();
    let script_owned = script.to_string();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx.clone();
            let handler = ExecuteScriptCompletedHandler::create(Box::new(
                move |hr, raw: String| {
                    let out = match hr {
                        Ok(()) => Ok(raw),
                        Err(e) => Err(format!("脚本执行失败: {e}")),
                    };
                    let _ = tx_handler.send(out);
                    Ok(())
                },
            ));
            unsafe {
                core.ExecuteScript(&HSTRING::from(script_owned.as_str()), &handler)?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("ExecuteScript 调用失败: {e}")));
        }
    });
    if delivered.is_err() {
        return None;
    }
    match rx.recv_timeout(timeout) {
        Ok(Ok(raw)) => crate::embedded_browser_agent::parse_script_result(&raw).ok(),
        _ => None,
    }
}

#[cfg(not(target_os = "windows"))]
fn native_webview_eval_json_sync(
    _wv: &tauri::webview::Webview,
    _script: &str,
    _timeout: Duration,
) -> Option<serde_json::Value> {
    None
}

/// 带超时投递 eval：后台保活线程绝不能因为某个标签页渲染进程卡死而被
/// `wv.eval` 的无超时等待拖死（`wv.eval` 在 tracing 开启时会同步等回执）。
#[cfg(target_os = "windows")]
fn native_webview_eval_bounded(wv: &tauri::webview::Webview, script: &str, timeout: Duration) -> bool {
    use webview2_com::ExecuteScriptCompletedHandler;
    use windows_core::HSTRING;
    let (tx, rx) = std::sync::mpsc::channel::<()>();
    let tx_call = tx.clone();
    let script_owned = script.to_string();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows::core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx.clone();
            let handler = ExecuteScriptCompletedHandler::create(Box::new(
                move |_hr, _raw: String| {
                    let _ = tx_handler.send(());
                    Ok(())
                },
            ));
            unsafe {
                core.ExecuteScript(&HSTRING::from(script_owned.as_str()), &handler)?;
            }
            Ok(())
        })();
        if outcome.is_err() {
            let _ = tx_call.send(());
        }
    });
    delivered.is_ok() && rx.recv_timeout(timeout).is_ok()
}

#[cfg(not(target_os = "windows"))]
fn native_webview_eval_bounded(_wv: &tauri::webview::Webview, _script: &str, _timeout: Duration) -> bool {
    false
}

/// 采集当前平台主控制台域(与 `STORE_PLATFORM_LOGIN_HOSTS` 同一份)的 localStorage/sessionStorage。
/// 只认精确主域，避免把 SSO/账号中心域的临时键混进目标站点；页面未登录或域不符时返回 None。
fn capture_store_storage(
    app: &AppHandle,
    p: &AutoOpenPlatform,
) -> Option<(
    serde_json::Map<String, serde_json::Value>,
    serde_json::Map<String, serde_json::Value>,
)> {
    let tab_id = store_tab_id(p.provider_code)?;
    let wv = app.get_webview(&crate::embedded_browser::tab_webview_label(tab_id))?;
    let host = wv
        .url()
        .ok()
        .and_then(|u| u.host_str().map(|h| h.to_ascii_lowercase()))?;
    let expected_host = STORE_PLATFORM_LOGIN_HOSTS
        .iter()
        .find(|(code, _)| *code == p.provider_code)
        .map(|(_, host)| *host)
        .unwrap_or("");
    if expected_host.is_empty() || host != expected_host {
        return None;
    }
    let script = r#"(function(){try{var out={localStorage:{},sessionStorage:{}};var ls=window.localStorage;var n=Math.min(ls.length,400);for(var i=0;i<n;i++){var k=ls.key(i);if(!k||k.indexOf('__ihui_')===0)continue;var v=ls.getItem(k);if(typeof v==='string'&&v.length<=65536)out.localStorage[k]=v;}var ss=window.sessionStorage;var m=Math.min(ss.length,400);for(var j=0;j<m;j++){var k2=ss.key(j);if(!k2||k2.indexOf('__ihui_')===0)continue;var v2=ss.getItem(k2);if(typeof v2==='string'&&v2.length<=65536)out.sessionStorage[k2]=v2;}return JSON.stringify(out);}catch(e){return JSON.stringify({error:String(e)});}})()"#;
    let value = native_webview_eval_json_sync(&wv, script, Duration::from_secs(4))?;
    if value.get("error").is_some() {
        return None;
    }
    let clean_map = |key: &str| -> serde_json::Map<String, serde_json::Value> {
        value
            .get(key)
            .and_then(|v| v.as_object())
            .map(|m| {
                m.iter()
                    .filter(|(k, v)| !k.starts_with("__ihui_") && v.is_string())
                    .map(|(k, v)| (k.clone(), v.clone()))
                    .collect()
            })
            .unwrap_or_default()
    };
    Some((clean_map("localStorage"), clean_map("sessionStorage")))
}

#[cfg(not(target_os = "windows"))]
fn register_store_storage_init_script(_wv: &tauri::webview::Webview, _seed: &serde_json::Value) -> bool {
    false
}

fn seed_cookie_domain_attr(rec_domain: &str, name: &str, host_only: bool) -> String {
    let d = rec_domain.trim().trim_start_matches('.').to_ascii_lowercase();
    if host_only || name.starts_with("__Host-") {
        d
    } else {
        format!(".{d}")
    }
}

/// 续期写回时的 Domain 属性:读回的 cookie 已丢了前导点,按域票补回,避免跨子域票降级。
fn renew_cookie_domain_attr(raw_domain: &str, name: &str) -> String {
    let d = raw_domain.trim().trim_start_matches('.').to_ascii_lowercase();
    if name.starts_with("__Host-") {
        d
    } else {
        format!(".{d}")
    }
}

/// 取域名的主域(近似 eTLD+1):`id1.cloud.huawei.com` → `huawei.com`,
/// `dev.vivo.com.cn` → `vivo.com.cn`。用于放行同一主体的登录 SSO 票。
fn seed_domain_base(host: &str) -> String {
    let h = host.trim().trim_start_matches('.').to_ascii_lowercase();
    let parts: Vec<&str> = h.split('.').filter(|x| !x.is_empty()).collect();
    if parts.len() <= 2 {
        return parts.join(".");
    }
    let last2 = format!("{}.{}", parts[parts.len() - 2], parts[parts.len() - 1]);
    let two_level = matches!(
        last2.as_str(),
        "com.cn" | "net.cn" | "org.cn" | "gov.cn" | "com.hk" | "com.tw" | "co.jp" | "co.uk"
    );
    let n = if two_level && parts.len() >= 3 { 3 } else { 2 };
    parts[parts.len() - n..].join(".")
}

/// 种子/回写允许的域范围:同站子域 + 同一主域 + 平台登录确实跨主域的固定别名。
/// 商店后台的登录态常横跨多个主域(华为 id1.cloud.huawei.com、小米 account.xiaomi.com、
/// 应用宝 ptlogin2.qq.com、APKPure 走 Google 登录),旧实现按 cookieDomain 做严格后缀
/// 校验会把 SSO 会话票整批丢掉,表现就是「注入了但仍是登录页」。
fn seed_domain_allowed(platform_domain: &str, rec_domain: &str) -> bool {
    let a = platform_domain.trim().trim_start_matches('.').to_ascii_lowercase();
    let b = rec_domain.trim().trim_start_matches('.').to_ascii_lowercase();
    if a.is_empty() || b.is_empty() {
        return false;
    }
    let under = |x: &str, y: &str| x == y || x.ends_with(&format!(".{y}"));
    if under(&a, &b) || under(&b, &a) {
        return true;
    }
    let ba = seed_domain_base(&a);
    let bb = seed_domain_base(&b);
    if ba == bb {
        return true;
    }
    matches!(
        (ba.as_str(), bb.as_str()),
        ("mi.com", "xiaomi.com")
            | ("xiaomi.com", "mi.com")
            | ("oppomobile.com", "oppo.com")
            | ("oppo.com", "oppomobile.com")
            | ("open-douyin.com", "douyin.com")
            | ("douyin.com", "open-douyin.com")
            | ("open-douyin.com", "snssdk.com")
            | ("snssdk.com", "open-douyin.com")
            | ("flyme.cn", "meizu.com")
            | ("meizu.com", "flyme.cn")
            | ("samsungapps.com", "samsung.com")
            | ("samsung.com", "samsungapps.com")
            | ("9game.cn", "taobao.com")
            | ("taobao.com", "9game.cn")
            | ("9game.cn", "alipay.com")
            | ("alipay.com", "9game.cn")
            | ("9game.cn", "alibaba.com")
            | ("alibaba.com", "9game.cn")
            | ("alipay.com", "taobao.com")
            | ("taobao.com", "alipay.com")
            | ("taobao.com", "alibaba.com")
            | ("alibaba.com", "taobao.com")
            | ("alipay.com", "alibaba.com")
            | ("alibaba.com", "alipay.com")
            | ("apkpure.com", "google.com")
            | ("google.com", "apkpure.com")
    )
}

#[cfg(test)]
mod store_cookie_domain_tests {
    use super::{
        renew_cookie_domain_attr, seed_cookie_domain_attr, seed_domain_allowed, seed_domain_base,
        seed_needs_refresh, Cookie,
    };

    #[test]
    fn sso_cookie_domains_are_allowed_across_login_hosts() {
        assert_eq!(seed_domain_base("id1.cloud.huawei.com"), "huawei.com");
        assert_eq!(seed_domain_base("dev.vivo.com.cn"), "vivo.com.cn");
        assert!(seed_domain_allowed("developer.huawei.com", "id1.cloud.huawei.com"));
        assert!(seed_domain_allowed("dev.mi.com", "account.xiaomi.com"));
        assert!(seed_domain_allowed("app.open.qq.com", "ptlogin2.qq.com"));
        assert!(seed_domain_allowed("developer.apkpure.com", "accounts.google.com"));
        assert!(seed_domain_allowed("open.oppomobile.com", "id.oppo.com"));
        assert!(!seed_domain_allowed("developer.huawei.com", "evil.example.com"));
    }

    #[test]
    fn domain_cookie_keeps_leading_dot_for_subdomain_hosts() {
        assert_eq!(
            seed_cookie_domain_attr("open-douyin.com", "passport_csrf_token", false),
            ".open-douyin.com"
        );
        assert_eq!(
            seed_cookie_domain_attr("google.com", "SID", false),
            ".google.com"
        );
        assert_eq!(
            seed_cookie_domain_attr("apple.com", "myacinfo", false),
            ".apple.com"
        );
    }

    #[test]
    fn host_prefix_or_explicit_host_only_stays_host_only() {
        assert_eq!(
            seed_cookie_domain_attr("accounts.google.com", "__Host-PSID", false),
            "accounts.google.com"
        );
        assert_eq!(
            seed_cookie_domain_attr("google.com", "SID", true),
            "google.com"
        );
    }

    #[test]
    fn renewal_keeps_domain_scope_instead_of_downgrading_to_host_only() {
        assert_eq!(
            renew_cookie_domain_attr("open-douyin.com", "sessionid"),
            ".open-douyin.com"
        );
        assert_eq!(
            renew_cookie_domain_attr(".google.com", "SID"),
            ".google.com"
        );
        assert_eq!(
            renew_cookie_domain_attr("accounts.google.com", "__Host-PSID"),
            "accounts.google.com"
        );
    }

    #[test]
    fn seed_refresh_detects_newer_saved_at_and_ignores_legacy_sentinel() {
        let legacy = vec![Cookie::new("__ihui_seed_v1", "1")];
        assert!(!seed_needs_refresh(
            &legacy,
            &serde_json::json!({"savedAt": 200})
        ));
        let stamped = vec![Cookie::new("__ihui_seed_v1", "v2:100")];
        assert!(seed_needs_refresh(
            &stamped,
            &serde_json::json!({"savedAt": 200})
        ));
        assert!(!seed_needs_refresh(
            &stamped,
            &serde_json::json!({"savedAt": 100})
        ));
        assert!(!seed_needs_refresh(
            &[],
            &serde_json::json!({"savedAt": 200})
        ));
        // 旧 host-only "1" 排在新 v2 哨兵前面时，仍必须识别出新种子需要刷新。
        let both_legacy_first = vec![
            Cookie::new("__ihui_seed_v1", "1"),
            Cookie::new("__ihui_seed_v1", "v2:100"),
        ];
        assert!(seed_needs_refresh(
            &both_legacy_first,
            &serde_json::json!({"savedAt": 200})
        ));
        let both_newest_first = vec![
            Cookie::new("__ihui_seed_v1", "v2:100"),
            Cookie::new("__ihui_seed_v1", "1"),
        ];
        assert!(seed_needs_refresh(
            &both_newest_first,
            &serde_json::json!({"savedAt": 200})
        ));
    }

    #[test]
    fn overwrite_seed_script_rewrites_storage_despite_old_marker() {
        let seed = serde_json::json!({
            "cookieDomain": "app.open.qq.com",
            "savedAt": 200,
            "localStorage": {"$loginInfo": "fresh"},
            "sessionStorage": {"k": "v"}
        });
        let script = super::build_seed_script_overwrite(&seed);
        assert!(script.contains("if (!already || OVERWRITE)"));
        assert!(script.contains("OVERWRITE || localStorage.getItem(k) === null"));
        assert!(script.contains("OVERWRITE || sessionStorage.getItem(k2) === null"));
    }
}

/// `overwrite=true`：号池里的新快照替换 profile 里的旧票（仅在实测当前未登录时由
/// 税局会话补种调用）；其余调用方一律保持“只补缺不覆盖”。
fn seed_native_cookies_with_policy<W: CookieJar>(
    win: &W,
    host: &str,
    seed: &serde_json::Value,
    overwrite: bool,
) -> (usize, usize) {
    let Some(domain) = seed
        .get("cookieDomain")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().trim_start_matches('.').to_ascii_lowercase())
    else {
        return (0, 0);
    };
    let host = host.to_ascii_lowercase();
    if domain.is_empty() || !(host == domain || host.ends_with(&format!(".{domain}"))) {
        return (0, 0);
    }
    let Some(list) = seed.get("cookies").and_then(|v| v.as_array()) else {
        return (0, 0);
    };
    // 只补缺、不覆盖:种子是「上次关窗时的快照」,而 profile 里可能已经有更新的一次登录
    // (例如上次登录到一半进程被结束,种子还是旧的)。无条件写会把新的会话票用旧值顶掉,
    // 那正是「登录完反而掉线」的成因。按 (name, domain, path) 判重即可
    // —— 同三元组在 Cookie 规范里就是同一条 Cookie。
    let now_ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    // 值相同但域属性/过期时间可能仍是旧版本写坏的:此时不跳过,交给下面按正确
    // Domain 重写(原生通道会顺手清掉同名 host-only 副本);值不同说明 profile 里
    // 已有更新的一次登录,才保持「只补缺不覆盖」。
    let raw_existing = win.jar_cookies().unwrap_or_default();
    let existing: std::collections::HashMap<(String, String, String), (String, bool)> =
        raw_existing
            .iter()
            .map(|c| {
                let expired = matches!(
                    c.expires(),
                    Some(Expiration::DateTime(dt)) if dt.unix_timestamp() <= now_ts
                );
                (
                    (
                        c.name().to_string(),
                        c.domain()
                            .unwrap_or("")
                            .trim_start_matches('.')
                            .to_ascii_lowercase(),
                        c.path().unwrap_or("/").to_string(),
                    ),
                    (c.value().to_string(), expired),
                )
            })
            .collect();
    // 覆盖式补种：先删掉 chinatax 域内全部旧 Cookie（含同名但不同 domain/path 的
    // 旧 host-only 票、过期 WAF 一次性票），防止新旧两枚同名票同时发出时旧票排前。
    // 仅在实测当前未登录/令牌失效后调用，随后的 reload 会从税局重新拿一份 WAF 校验票。
    if overwrite {
        let mut removed = 0usize;
        for c in &raw_existing {
            let d = c.domain().unwrap_or("").trim_start_matches('.').to_ascii_lowercase();
            if d == domain || d.ends_with(&format!(".{domain}")) {
                // 根域票两种形态（domain / host-only）一起清：只删剥点后的 host-only
                // 删不掉 `.google.com` 这类跨子域父域票；非根域平台同理，同时尝试
                // `.d` 与 `d`，保证旧匿名票/旧 host-only 副本不和新种子并存。
                let mut cleared = false;
                if win
                    .jar_delete_cookie_domain(c.clone(), &format!(".{d}"))
                    .is_ok()
                {
                    removed += 1;
                    cleared = true;
                }
                if win.jar_delete_cookie_domain(c.clone(), &d).is_ok() {
                    removed += 1;
                    cleared = true;
                }
                if !cleared {
                    log::debug!("[store-browser] 旧票清理未生效 domain={d}");
                }
            }
        }
        if removed > 0 {
            log::info!("[store-browser] 旧会话票清理 {removed} 枚，准备覆盖为号池新快照");
        }
    }
    let ttl = tauri::webview::cookie::time::Duration::days(365);
    let mut applied = 0usize;
    let mut skipped = 0usize;
    for item in list {
        let name = item.get("name").and_then(|v| v.as_str()).unwrap_or("");
        if name.is_empty() {
            continue;
        }
        let value = item.get("value").and_then(|v| v.as_str()).unwrap_or("");
        let path = item.get("path").and_then(|v| v.as_str()).unwrap_or("/");
        // 逐条用自己的 domain: 种子是「关窗快照」,同一平台常横跨多个域 —— Google 的 SID 在
        // `.google.com`,而 LSID / `__Host-*PSID` 在 `accounts.google.com` 且是 host-only。
        // 旧实现把整份种子统一塞进 cookieDomain,host-only 票会被写到父域,服务端收不到 ⇒
        // 表现成「cookie 明明注入了 32/32,页面还是未登录」(2026-11-15 实测 Google Play)。
        let raw_domain = item
            .get("domain")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .unwrap_or("");
        let rec_domain = raw_domain.trim_start_matches('.').to_ascii_lowercase();
        let rec_domain = if rec_domain.is_empty() {
            domain.clone()
        } else {
            rec_domain
        };
        // 站内校验: 放行同站、同主域与平台固定别名(SSO 登录票跨子域/跨主域),拒绝无关域。
        if !seed_domain_allowed(&domain, &rec_domain) {
            continue;
        }
        if !overwrite {
            if let Some((old_value, expired)) =
                existing.get(&(name.to_string(), rec_domain.clone(), path.to_string()))
            {
                if !*expired && old_value != value {
                    skipped += 1;
                    continue;
                }
            }
        }
        let http_only = item
            .get("httpOnly")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let secure = item.get("secure").and_then(|v| v.as_bool()).unwrap_or(true);
        // 只有 `__Host-` 或显式 hostOnly 的票才必须落成 host-only。其余票一律保留 Domain 属性:
        // 种子里的 `.open-douyin.com` / `.google.com` / `.apple.com` 跨子域共享,若剥掉前导点
        // 写回 WebView2 会变成只发根域的 host-only 票,`developer.*` / `play.*` /
        // `appstoreconnect.*` 的首帧请求根本带不上,表现就是「注入成功仍跳登录页」。
        // 老快照没有 hostOnly 字段且 domain 可能已被旧 dump 剥过点,按域票恢复最稳妥。
        let host_only = name.starts_with("__Host-")
            || item.get("hostOnly").and_then(|v| v.as_bool()).unwrap_or(false);
        // SameSite 必须保留原始语义: None/Lax/Strict 照写; 未指定(老快照无字段/Chrome
        // samesite=-1)不调用 SetSameSite, 走浏览器默认。若把「未指定」统一当 None 写入,
        // 所有 secure=false 的会话票(SID / HW_id / BDUSS 等)会被 Chromium 以
        // 「SameSite=None 但缺 Secure」整条拒收, 表现就是「注入计数成功、页面仍登录页」。
        let same_site = match item.get("sameSite").and_then(|v| v.as_str()) {
            Some("Strict") => Some(SameSite::Strict),
            Some("Lax") => Some(SameSite::Lax),
            Some("None") => Some(SameSite::None),
            _ => None,
        };
        // 保留种子原始过期时间(只要剩余寿命比 30 天长,避免把 2028 年才过期的
        // Google/华为票缩短成 30 天);会话票仍统一转 30 天持久。
        let cookie_ttl = match item.get("expires").and_then(|v| v.as_i64()) {
            Some(exp) if exp > now_ts => {
                let remain = exp - now_ts;
                let cap = 365 * 24 * 3600;
                tauri::webview::cookie::time::Duration::seconds(remain.min(cap))
            }
            _ => ttl,
        };
        let mut builder = Cookie::build((name.to_string(), value.to_string()))
            .path(path.to_string())
            .secure(secure)
            .http_only(http_only)
            .max_age(cookie_ttl);
        if let Some(ss) = same_site {
            builder = builder.same_site(ss);
        }
        if !host_only {
            builder = builder.domain(format!(".{rec_domain}"));
        }
        let domain_attr = seed_cookie_domain_attr(&rec_domain, name, host_only);
        if win.jar_set_cookie_domain(builder.build(), &domain_attr).is_ok() {
            applied += 1;
        }
    }
    // 种子哨兵走原生写:后续重启据此判断「这个 profile 已经打上号池快照」,
    // 并在号池种子 savedAt 变新时覆盖旧票，避免旧登录票顶住新同步的 Cookie。
    // 哨兵值带种子 savedAt(v2:<秒>);旧版写的 "1" 保留兼容、不主动清现场。
    let seed_stamp = seed.get("savedAt").and_then(|v| v.as_i64()).unwrap_or(0);
    // 只有整批铺入(覆盖重种,或没有因同名旧票被跳过)才把哨兵推进到本次 savedAt;
    // 否则旧票还在、却把哨兵写成最新,下一轮再也触发不了覆盖重种(实测支付宝/三星踩过)。
    if (applied > 0 || seed_stamp > 0) && (overwrite || skipped == 0) {
        let sentinel_value = if seed_stamp > 0 {
            format!("v2:{seed_stamp}")
        } else {
            "1".to_string()
        };
        let mut sb = Cookie::build(("__ihui_seed_v1", sentinel_value))
            .path("/")
            .secure(true)
            .http_only(false)
            .same_site(SameSite::Lax)
            .max_age(tauri::webview::cookie::time::Duration::days(365));
        let sentinel_attr = format!(".{domain}");
        sb = sb.domain(&sentinel_attr);
        let _ = win.jar_set_cookie_domain(sb.build(), &sentinel_attr);
    }
    (applied, skipped)
}

/// 号池里的种子 savedAt 比 profile 上次落种的哨兵更新 ⇒ 需要清旧票重种。
/// 旧版哨兵值 "1" 没有时间戳，不做判断，避免误清窗口里刚产生的新登录态；
/// 同一 profile 可能同时存在旧 host-only `"1"` 与新 `.domain` 的 `v2:` 哨兵。
/// 19 个平台共用同一份 Cookie 罐，哨兵又都叫 `__ihui_seed_v1`，必须只认本平台
/// `cookieDomain` 下的哨兵；否则别的平台刚回写的新 savedAt 会把本平台挡住
/// (实测支付宝全量 135 枚被应用宝同值哨兵拦成只补缺、旧票继续顶掉新登录)。
fn seed_needs_refresh(cs: &[Cookie<'static>], seed: &serde_json::Value) -> bool {
    let Some(saved) = seed.get("savedAt").and_then(|v| v.as_i64()) else {
        return false;
    };
    if saved <= 0 {
        return false;
    }
    let seed_domain = seed
        .get("cookieDomain")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .trim_start_matches('.')
        .to_ascii_lowercase();
    let newest = cs
        .iter()
        .filter(|c| c.name() == "__ihui_seed_v1")
        .filter(|c| {
            if seed_domain.is_empty() {
                return true;
            }
            let d = c
                .domain()
                .unwrap_or("")
                .trim_start_matches('.')
                .to_ascii_lowercase();
            d == seed_domain || d.ends_with(&format!(".{seed_domain}"))
        })
        .filter_map(|c| c.value().strip_prefix("v2:"))
        .filter_map(|s| s.parse::<i64>().ok())
        .max();
    matches!(newest, Some(old) if old < saved)
}

/// 本平台自己的种子哨兵是否存在。19 个平台共用同一份 Cookie 罐且哨兵同名，
/// 绝不能把别的平台的哨兵当成「本平台已经种过」——否则新平台首次补种会被当成
/// 已有哨兵而只补缺，匿名 Cookie 挡住有效种子。
fn seed_own_sentinel_present(cs: &[Cookie<'static>], seed: &serde_json::Value) -> bool {
    let seed_domain = seed
        .get("cookieDomain")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .trim_start_matches('.')
        .to_ascii_lowercase();
    cs.iter()
        .filter(|c| c.name() == "__ihui_seed_v1")
        .any(|c| {
            if seed_domain.is_empty() {
                return true;
            }
            let d = c
                .domain()
                .unwrap_or("")
                .trim_start_matches('.')
                .to_ascii_lowercase();
            d == seed_domain || d.ends_with(&format!(".{seed_domain}"))
        })
}

/// 后台商店标签**首次导航前**预种 Cookie/存储脚本。
///
/// 根因:后台标签创建时直接加载平台 URL,未带票的首跳会被平台判成匿名会话,
/// Google 等站点立刻下发过期 Set-Cookie 把 profile 里的有效票清掉;等页面
/// `Finished` 再补种,种子已经被清空或已被重定向到 SSO 页,形成「注入成功仍
/// 在登录页」的死循环。这里在 about:blank 阶段先写号池种子,再导航到入口。
///
/// 只补缺不覆盖:profile 里若已有更新的一轮登录(有哨兵且票更新),保留现场;
/// 真有缺口时随后页面加载回调仍会按原逻辑判登录页并覆盖重种。
/// 返回预种成功枚数(0 表示非商店入口 URL 或没有种子)。
pub(crate) fn preseed_store_tab_before_navigation(
    wv: &tauri::webview::Webview,
    initial_url: &str,
) -> usize {
    let trimmed = initial_url.trim_end_matches('/');
    let Some(p) = STORE_AUTO_OPEN
        .iter()
        .find(|p| p.login_url.trim_end_matches('/') == trimmed)
    else {
        return 0;
    };
    let Some(seed) = load_session_seed(p.provider_code) else {
        return 0;
    };
    let domain = platform_domain(p);
    let want = seed
        .get("cookies")
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);
    // 首次启动时 WebView2 的 CookieManager 可能仍在挂载:失败时静默返回,
    // 页面加载回调里的原补种路径仍会兜底,绝不让预种阻断导航。
    let existing = wv.jar_cookies().unwrap_or_default();
    let has_sentinel = seed_own_sentinel_present(&existing, &seed);
    let refresh = seed_needs_refresh(&existing, &seed);
    let overwrite = !has_sentinel || refresh;
    if refresh {
        log::info!(
            "[store-browser] 标签 {} 检测到号池种子 savedAt 更新，覆盖旧票重种",
            p.provider_code
        );
    }
    let (applied, skipped) = seed_native_cookies_with_policy(wv, &domain, &seed, overwrite);
    let _ = register_store_storage_init_script(wv, &seed);
    log::info!(
        "[store-browser] 标签 {} 首航前预种 {}/{} 枚(已有 {} 跳过)",
        p.provider_code,
        applied,
        want,
        skipped
    );
    applied
}

/// 给内置浏览器标签（`tauri::webview::Webview`）补种 Cookie 的公开入口。
/// `etax-session.json` 这类“页面快照”没有 `store-sessions.json` 的 systems 包装，
/// 调用方拼好 `{cookieDomain,cookies,localStorage}` 后直接走同一条只补缺逻辑。
pub(crate) fn seed_native_cookies_for_webview(
    wv: &tauri::webview::Webview,
    host: &str,
    seed: &serde_json::Value,
) -> (usize, usize) {
    seed_native_cookies(wv, host, seed)
}

/// 覆盖式补种税局 Cookie：只在实测当前未登录/登录令牌已失效时使用。
pub(crate) fn overwrite_native_cookies_for_webview(
    wv: &tauri::webview::Webview,
    host: &str,
    seed: &serde_json::Value,
) -> (usize, usize) {
    seed_native_cookies_with_policy(wv, host, seed, true)
}

/// 把账号窗口里的 Cookie 续期落盘。
///
/// 两件事,同一个动作:
/// ① **会话级 Cookie(session cookie,无 Expires)转持久** —— WebView2 关闭 data_directory
///    时会丢弃 session cookie,而多数商店后台的关键票(SESSION / JSESSIONID / sid)恰恰不带
///    Expires。用户「登录完关窗」那一刻,刚拿到的票就被浏览器扔了,下次开窗又要重登 ——
///    这不是种子丢了,是票压根没落盘。
/// ② `renew_persistent` 为真时,把**剩余不足 7 天**的持久 Cookie 也续回 30 天 —— 服务端不
///    一定每次响应都重发 Set-Cookie,光靠它滑动,过期时间迟早会走到头。本地每 10 分钟续一次,
///    才叫「一直活着」。
///
/// 只改过期时间,值/域/路径/HttpOnly/SameSite 一个字节不动;`__ihui_seed_v1` 哨兵跳过。
///
/// `domain_filter`: `Some(站点根)` 时只动该域内的票 —— 内置浏览器的标签与主程序
/// **共享同一份 profile**,不限域会把本站自己的会话票也一并改成 30 天持久,越界。
fn renew_store_cookies<W: CookieJar>(
    win: &W,
    renew_persistent: bool,
    domain_filter: Option<&str>,
) -> usize {
    let Ok(cookies) = win.jar_cookies() else {
        return 0;
    };
    // 续期到一年:即使机器长时间休眠/离线,恢复后仍有窗口重新保活;
    // 每轮巡检只对会话级或剩余不足 7 天的票续期,不会反复覆写平台自己的过期策略。
    let ttl = tauri::webview::cookie::time::Duration::days(365);
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let mut n = 0usize;
    for c in cookies {
        let name = c.name().to_string();
        if name.is_empty() || name == "__ihui_seed_v1" {
            continue;
        }
        if let Some(f) = domain_filter {
            let d = c
                .domain()
                .unwrap_or("")
                .trim_start_matches('.')
                .to_ascii_lowercase();
            if d.is_empty() || !seed_domain_allowed(f, &d) {
                continue;
            }
        }
        let raw_domain = c
            .domain()
            .unwrap_or("")
            .trim_start_matches('.')
            .to_ascii_lowercase();
        // 每次保活巡检先清掉同名 host-only 副本：历史版本把 `.chinatax.gov.cn`
        // 写成了 `chinatax.gov.cn`，若不清干净，WebView2 会同时发送两枚同名 Cookie，
        // 服务端可能拿到旧值；跨子域根域票只保留带前导点的那一枚。
        if raw_domain == "chinatax.gov.cn" && !name.starts_with("__Host-") {
            let dup = Cookie::build((name.clone(), String::new()))
                .path(c.path().unwrap_or("/").to_string())
                .domain("chinatax.gov.cn")
                .build();
            let _ = win.jar_delete_cookie_domain(dup, "chinatax.gov.cn");
        }
        match c.expires() {
            // 还是新鲜的持久 Cookie ⇒ 不动它,免得每轮心跳都去覆写平台自己设的过期策略
            Some(Expiration::DateTime(dt)) => {
                if !renew_persistent || dt.unix_timestamp() - now > 7 * 86_400 {
                    continue;
                }
            }
            // 会话级(含显式 Session)⇒ 必须转持久,否则关窗即丢
            _ => {}
        }
        let mut b = Cookie::build((name.clone(), c.value().to_string()))
            .path(c.path().unwrap_or("/").to_string())
            .secure(c.secure().unwrap_or(true))
            .http_only(c.http_only().unwrap_or(false))
            .max_age(ttl);
        if let Some(d) = c.domain() {
            // `__Host-` 前缀按规范禁止带 domain(否则浏览器拒收),只能落在当前主机。
            // 其余 Cookie 读回时前导点已被 cookie crate 剥掉,续期写回时必须补回域属性,
            // 否则 `.google.com` / `.open-douyin.com` 会被降级成只发根域的 host-only 票。
            if !name.starts_with("__Host-") {
                b = b.domain(format!(".{}", d.trim_start_matches('.')));
            }
        }
        if let Some(ss) = c.same_site() {
            b = b.same_site(ss);
        }
        // 同上:续期不能把跨子域域票降级成 host-only。
        let domain_attr = renew_cookie_domain_attr(&raw_domain, &name);
        if win.jar_set_cookie_domain(b.build(), &domain_attr).is_ok() {
            n += 1;
        }
    }
    n
}

/// 税局会话票续期（2026-12-17 立，给 `tax_session_keepalive` 用）。
///
/// 只动 chinatax 域内的票：会话级 Cookie 转 30 天持久（关浏览器/重启桌面端不掉登录），
/// 剩余不足 7 天的持久票续回 30 天。与商店账号保活同一套判据，不碰本站其他域的票。
pub(crate) fn renew_tax_cookies(wv: &tauri::webview::Webview) -> usize {
    renew_store_cookies(wv, true, Some("chinatax.gov.cn"))
}

/// 把各账号窗口当前 profile 里的 Cookie 回写到本机密钥库种子文件(跨机恢复用)。
///
/// 只改 `systems.<platform>.cookies` 与 `savedAt`,其余字段(localStorage/sessionStorage/
/// 注释)原样保留;种子文件不存在时跳过 —— 不在密钥目录里凭空造文件。
/// **不打印任何 Cookie 值**,只在调用方日志里报条数。
/// 号池里一枚 Cookie 的身份键:同名 + 同域(去前导点小写) + 同路径即同一条票。
fn cookie_identity(v: &serde_json::Value) -> String {
    format!(
        "{}\u{1}{}\u{1}{}",
        v.get("name").and_then(|x| x.as_str()).unwrap_or(""),
        v.get("domain")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .trim_start_matches('.')
            .to_ascii_lowercase(),
        v.get("path").and_then(|x| x.as_str()).unwrap_or("/")
    )
}

/// 当前页面是不是「登录页/注册页/账号选择页」。用于阻止未登录页面把匿名 Cookie
/// 回写进号池、覆盖上次已保存的登录态种子。
fn url_looks_logged_out(url: &str) -> bool {
    let u = url.trim().to_ascii_lowercase();
    if u.is_empty() || u.starts_with("about:") {
        return false;
    }
    let markers = [
        "accounts.google.com",
        "cookiemismatch",
        "google.play/business",
        "account.xiaomi.com",
        "id.vivo.com.cn",
        "hnid-",
        "account.honor.com",
        "id1.cloud.huawei.com",
        "passport.baidu.com",
        "passport.kuaishou.com",
        "passport.tencent.com",
        "ptlogin2.",
        "auth.alipay.com",
        "login.alipay.com",
        "login.taobao.com",
        "account.apple.com",
        "appleid.apple.com",
        "/login",
        "login_page",
        "loginauth",
        "/signin",
        "sign_in",
        "/register",
        "cas/portal",
        "service/login",
        "oauth/login",
        "oauth2/login",
        "/p/login",
        "developer/index.html",
        "/webstore/devconsole/register",
    ];
    markers.iter().any(|m| u.contains(m))
}

/// 微信公众平台掉线后根路径仍是 200 的扫码登录页，URL 不含 `/login`，
/// 只看 URL 关键字会把匿名状态回写进号池。这里用页面内容与接口探针双重判定：
/// 页面出现登录表单/扫码文案，或最近一次保活 GET `/` 返回登录页，都视为已掉线。
fn wechat_mp_page_logged_out(wv: &tauri::webview::Webview) -> bool {
    let script = r##"(function(){try{
      if ((location.hostname || "") !== "mp.weixin.qq.com") return JSON.stringify({ loggedOut: false });
      if (window.__ihuiStoreSessionLost === true) return JSON.stringify({ loggedOut: true, reason: "session-lost" });
      var p = location.pathname || "";
      var text = (document.body && document.body.innerText || "").slice(0, 30000);
      var hasLoginForm = !!document.querySelector("#login_form, form.login_form, .login_form");
      var loginDom = !!document.querySelector(".login__type__container, .qr_login, #wx_login, .login_frame");
      var loginText = (text.indexOf("扫码登录") >= 0 && text.indexOf("账号登录") >= 0)
        || text.indexOf("请使用微信扫描二维码登录") >= 0
        || text.indexOf("使用微信扫一扫") >= 0;
      var onConsole = p.indexOf("/wxamp/") === 0 && p.indexOf("/login") < 0;
      return JSON.stringify({ loggedOut: hasLoginForm || loginDom || (loginText && !onConsole) });
    }catch(e){ return JSON.stringify({ loggedOut: false, error: String(e) }); }})()"##;
    native_webview_eval_json_sync(wv, script, Duration::from_secs(3))
        .and_then(|v| v.get("loggedOut").and_then(|x| x.as_bool()))
        .unwrap_or(false)
}

/// 通用页面级掉线探针：除 URL 关键字外，再检查可见密码框、登录表单和扫码登录文案。
/// 很多 SPA 控制台在掉线后 URL 仍停在 `/console` 一小段时间，只看 URL 会把匿名 Cookie
/// 提前回写进号池；这里用页面真实内容兜住这段窗口。
fn generic_page_logged_out(wv: &tauri::webview::Webview) -> bool {
    let script = r##"(function(){try{
      if (window.__ihuiStoreSessionLost === true) return JSON.stringify({ loggedOut: true, reason: "session-lost" });
      var full = String(location.href || "").toLowerCase();
      var loginUrl = /(accounts\.google\.com|auth\.alipay\.com|account\.xiaomi\.com|id\.vivo\.com\.cn|hnid-|id1\.cloud\.huawei\.com|passport\.baidu\.com|passport\.kuaishou\.com|passport\.tencent\.com|ptlogin2\.|login\.taobao\.com|account\.apple\.com|appleid\.apple\.com|\/login|login_page|loginauth|\/signin|sign_in|\/register|cas\/portal|service\/login|oauth\/login|oauth2\/login|\/p\/login|devconsole\/register)/i;
      if (loginUrl.test(full)) return JSON.stringify({ loggedOut: true, reason: "url" });
      var text = ((document.body && document.body.innerText) || "").slice(0, 30000);
      var host = String(location.hostname || "").toLowerCase();
      var path = String(location.pathname || "");
      var head = text.slice(0, 600);
      // 营销首页/门户首页会用「登录/注册」替代控制台入口，URL 不含 login 也不能回写匿名票。
      if (host === "app.open.qq.com" && (path === "/" || path.indexOf("/p/") === 0)
          && /登\s*录/.test(head) && head.indexOf("注册") >= 0) {
        return JSON.stringify({ loggedOut: true, reason: "yyb-marketing" });
      }
      // 魅族开放平台已登录首页的静态壳里仍可能带隐藏的「登录/注册」模板文本，
      // 不能按文案判掉线；魅族改用账号状态接口探针(window.__ihuiStoreKeepalive 内)。
      if (host === "developer.apkpure.com" && path.indexOf("/console") !== 0
          && /SIGN\s*IN|登\s*录/i.test(head)) {
        return JSON.stringify({ loggedOut: true, reason: "apkpure-signin" });
      }
      // Google Play 登录后先显示「选择开发者账号」是正常的开发者选择页（不是掉线），
      // 由页面脚本自动点选 IHUI AI 开发者进入控制台；真正掉线由上面的 loginUrl 兜住。
      // 快手开放平台未登录时根路径是公开营销首页,带头部「登录/注册」和控制台导航,
      // 根路径 fetch 200 不能当成已登录。
      if (host === "open.kuaishou.com" && /登\s*录\s*\/\s*注\s*册/.test(head)
          && text.indexOf("退出") < 0) {
        return JSON.stringify({ loggedOut: true, reason: "kuaishou-marketing" });
      }
      // 华为 HarmonyOS 开发者中心会话失效时控制台只停在空白 loading 壳(接口 401),
      // 不能再靠根路径 200 误判存活。
      if (host === "developer.huawei.com" && path.indexOf("hdc-console") >= 0
          && text.trim().length < 12) {
        return JSON.stringify({ loggedOut: true, reason: "huawei-blank" });
      }
      var visible = function (el) {
        try {
          var s = getComputedStyle(el); var r = el.getBoundingClientRect();
          return s && s.display !== "none" && s.visibility !== "hidden"
            && parseFloat(s.opacity || "1") > 0.05 && r.width > 2 && r.height > 2;
        } catch (e) { return false; }
      };
      var pwd = false;
      var inputs = document.querySelectorAll('input[type="password"]');
      for (var i = 0; i < inputs.length; i++) { if (visible(inputs[i])) { pwd = true; break; } }
      var loginDom = false;
      var sels = ['#login_form', 'form.login_form', '.login_form', '.login__type__container', '.qr_login', '#wx_login', '.login_frame',
        '[class*="login-container"]', '[class*="login_container"]', '[class*="login-form"]', '[class*="login_form"]',
        '[class*="signin-form"]', '[class*="signin_form"]'];
      for (var j = 0; j < sels.length && !loginDom; j++) {
        var els = document.querySelectorAll(sels[j]);
        for (var k = 0; k < els.length; k++) {
          var el = els[k];
          if (!visible(el)) continue;
          var r = el.getBoundingClientRect();
          if (r.width * r.height > 12000) { loginDom = true; break; }
        }
      }
      var qrLogin = text.indexOf("扫码登录") >= 0
        && (text.indexOf("账号登录") >= 0 || text.indexOf("密码登录") >= 0 || text.indexOf("验证码登录") >= 0);
      var otherLogin = text.indexOf("请使用微信扫一扫") >= 0 || text.indexOf("使用微信扫一扫") >= 0
        || text.indexOf("请使用支付宝扫一扫") >= 0 || text.indexOf("使用支付宝扫一扫") >= 0
        || text.indexOf("请使用钉钉扫一扫") >= 0 || text.indexOf("请先登录后继续") >= 0
        || text.indexOf("请先登录") >= 0 || text.indexOf("登录后即可继续") >= 0
        || text.indexOf("登录已失效") >= 0 || text.indexOf("登录已过期") >= 0 || text.indexOf("会话已过期") >= 0;
      return JSON.stringify({ loggedOut: pwd || loginDom || qrLogin || otherLogin,
        reason: pwd ? "password-form" : loginDom ? "login-dom" : (qrLogin || otherLogin) ? "login-text" : "none" });
    }catch(e){ return JSON.stringify({ loggedOut: false, error: String(e) }); }})()"##;
    native_webview_eval_json_sync(wv, script, Duration::from_secs(3))
        .and_then(|v| v.get("loggedOut").and_then(|x| x.as_bool()))
        .unwrap_or(false)
}

#[cfg(test)]
mod store_login_guard_tests {
    use super::url_looks_logged_out;

    #[test]
    fn known_store_login_landings_are_detected() {
        for url in [
            "https://auth.alipay.com/login/index.htm",
            "https://account.apple.com/sign-in",
            "https://seller.samsungapps.com/login/signIn.as",
            "https://passport.tencent.com/login",
            "https://login.taobao.com/member/login.jhtml",
            "https://open.oppomobile.com/public/login/login_page.html",
            "https://app.open.qq.com/p/login",
            "https://account.xiaomi.com/fe/service/login/password",
            "https://dev.vivo.com.cn/",
            "https://hnid-drcn.cloud.honor.com/CAS/portal/loginAuth.html",
            "https://id1.cloud.huawei.com/CAS/portal/loginAuth.html",
            "https://passport.kuaishou.com/pc/account/login",
        ] {
            assert!(url_looks_logged_out(url), "应判为未登录: {url}");
        }
    }

    #[test]
    fn store_console_urls_are_not_misjudged_as_login() {
        for url in [
            "https://open.kuaishou.com/console",
            "https://open.alipay.com/develop/mini/sub/dev-manage?appId=1",
            "https://dev.vivo.com.cn/documentCenter/doc/1",
            "https://app.open.qq.com/app/detail/123",
            "https://open.oppomobile.com/new/developmentDoc/info",
            "https://mp.weixin.qq.com/wxamp/home/guide",
            "https://dev.mi.com/xiaomihyperos/documentation/detail",
        ] {
            assert!(!url_looks_logged_out(url), "不应误判为未登录: {url}");
        }
    }
}

/// 读取微信页面内保活探针的异步结论：`pending`/`alive`/`lost`/`unknown`。
fn wechat_mp_probe_status(wv: &tauri::webview::Webview) -> Option<(String, bool)> {
    let script = r#"(function(){try{return JSON.stringify({state:String(window.__ihuiStoreProbeState||""),lost:window.__ihuiStoreSessionLost===true});}catch(e){return JSON.stringify({state:"unknown",lost:false});}})()"#;
    let v = native_webview_eval_json_sync(wv, script, Duration::from_secs(3))?;
    let state = v
        .get("state")
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    let lost = v.get("lost").and_then(|x| x.as_bool()).unwrap_or(false);
    Some((state, lost))
}

/// 页面级掉线判定（URL 关键字 + 通用页面内容 + 微信专用内容校验）。
fn webview_page_logged_out(wv: &tauri::webview::Webview, code: &str) -> bool {
    match wv.url() {
        Ok(url) if url_looks_logged_out(url.as_str()) => true,
        Ok(_) => {
            generic_page_logged_out(wv)
                || (code == "wechat-mp" && wechat_mp_page_logged_out(wv))
        }
        _ => false,
    }
}

/// 找到该平台标签当前 URL,判断是否还在登录/注册阶段。没有标签或读不到 URL 时不拦截。
fn platform_page_logged_out(app: &AppHandle, code: &str) -> bool {
    let tab_id = {
        let guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
        guard
            .iter()
            .find(|(_, c)| c.as_str() == code)
            .map(|(id, _)| *id)
    };
    let Some(tab_id) = tab_id else {
        return false;
    };
    let Some(wv) = app.get_webview(&crate::embedded_browser::tab_webview_label(tab_id)) else {
        return false;
    };
    webview_page_logged_out(&wv, code)
}

fn store_seed_write_allowed() -> bool {
    // e2e 测试构建(独立 target 目录)绝不能回写真实用户密钥库里的号池种子:
    // 测试常在未登录态打开页面,会把线上几十枚会话票冲成 1~2 枚匿名票,
    // 导致真机扫码登录后下次启动又被坏快照顶掉。测试要写请显式指定独立目录。
    let exe_lower = std::env::current_exe()
        .map(|p| p.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    let exe_name = std::path::Path::new(&exe_lower)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("");
    let is_e2e_build = exe_lower.contains("cargo-target-e2e")
        || exe_lower.contains("e2e_")
        || exe_lower.contains(".ihui-agent\\tmp\\")
        || (exe_name.starts_with("ihui-desktop-") && exe_name != "ihui-desktop.exe");
    !((is_e2e_build || std::env::var_os("IHUI_E2E").is_some())
        && std::env::var_os("IHUI_E2E_ALLOW_SECRET_WRITE").is_none())
}

fn dump_store_sessions(app: &AppHandle, only_code: Option<&str>, require_verified: bool) -> usize {
    let _dump_guard = DUMP_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    if !store_seed_write_allowed() {
        log::info!("[store-browser] e2e 运行时不回写真实号池(保留现有种子)");
        return 0;
    }
    let Some(dir) = secret_dir() else {
        return 0;
    };
    let path = dir.join("store-sessions.json");
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return 0;
    };
    let Ok(mut root) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return 0;
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let mut written = 0usize;
    let mut written_codes: Vec<String> = Vec::new();
    for p in STORE_AUTO_OPEN {
        if let Some(only) = only_code {
            if p.provider_code != only {
                continue;
            }
        }
        // 保活轮次只允许回写「本轮探针确认存活(state=1)」的平台：0=未判定/未探到，
        // 绝不能像 2026-12-26 实测那样把已退出账号的 google-play 旧 Cookie 继续当有效种子刷新。
        let session_state = store_session_state(p.provider_code);
        if session_state < 0 || (require_verified && session_state != 1) {
            continue;
        }
        if platform_page_logged_out(app, p.provider_code) {
            continue;
        }
        // Cookie 罐二选一:内置浏览器的标签页(默认形态)优先,其次是旧形态的独立窗口。
        // 下面统一按「本平台自己的域」过滤,别把第三方埋点 Cookie 抄进密钥库。
        let Some(cookies) = store_platform_cookies(app, p.provider_code, p.default_uid) else {
            continue;
        };
        // 登录态不只在 Cookie：华为/小米/vivo 等 SPA 还把会话 token 放在 localStorage，
        // vivo 的控制台首帧甚至会读 sessionStorage。只存 Cookie 的话重启后页面以为未登录，
        // 立刻把刚扫完的账号踢回登录页；这里把主控制台域的存储一并采回号池。
        let captured_storage = capture_store_storage(app, p);
        let domain = platform_domain(p);
        let arr: Vec<serde_json::Value> = cookies
            .iter()
            .filter(|c| {
                if c.name().is_empty() || c.name() == "__ihui_seed_v1" {
                    return false;
                }
                let d = c.domain().unwrap_or("").trim_start_matches('.').to_ascii_lowercase();
                // 应用宝的平台域是 qq.com，而微信公众平台同属 qq.com 子域；共享 profile
                // 下不能把 *.weixin.qq.com 的票抄进应用宝种子，否则会跨平台污染。
                if p.provider_code == "yyb-store"
                    && (d == "weixin.qq.com" || d.ends_with(".weixin.qq.com"))
                {
                    return false;
                }
                !d.is_empty() && !domain.is_empty() && seed_domain_allowed(&domain, &d)
            })
            .map(|c| {
                let mut obj = serde_json::Map::new();
                obj.insert(
                    "name".to_string(),
                    serde_json::Value::String(c.name().to_string()),
                );
                obj.insert(
                    "value".to_string(),
                    serde_json::Value::String(c.value().to_string()),
                );
                if let Some(d) = c.domain() {
                    // 统一保存带前导点的 Domain 属性:WebView2 的 cookie crate 读回时已把
                    // `.google.com` 剥成 `google.com`,原样写进快照会丢掉跨子域语义。
                    let cleaned = d.trim_start_matches('.');
                    let stored = if c.name().starts_with("__Host-") {
                        cleaned.to_string()
                    } else {
                        format!(".{cleaned}")
                    };
                    obj.insert("domain".to_string(), serde_json::Value::String(stored));
                }
                if let Some(p) = c.path() {
                    obj.insert("path".to_string(), serde_json::Value::String(p.to_string()));
                }
                obj.insert(
                    "secure".to_string(),
                    serde_json::Value::Bool(c.secure().unwrap_or(true)),
                );
                if c.http_only().unwrap_or(false) {
                    obj.insert("httpOnly".to_string(), serde_json::Value::Bool(true));
                }
                if c.name().starts_with("__Host-") {
                    obj.insert("hostOnly".to_string(), serde_json::Value::Bool(true));
                }
                // SameSite 必须原样带走: 明确值照写; 浏览器未指定(None)写 "Unspecified",
                // 下次补种才不会误当 SameSite=None 写入而被拒收(尤其 secure=false 的票)。
                let label = match c.same_site() {
                    Some(SameSite::Strict) => "Strict",
                    Some(SameSite::Lax) => "Lax",
                    Some(SameSite::None) => "None",
                    None => "Unspecified",
                };
                obj.insert(
                    "sameSite".to_string(),
                    serde_json::Value::String(label.to_string()),
                );
                match c.expires() {
                    Some(Expiration::DateTime(dt)) => {
                        obj.insert(
                            "expires".to_string(),
                            serde_json::Value::Number(dt.unix_timestamp().into()),
                        );
                        obj.insert("session".to_string(), serde_json::Value::Bool(false));
                    }
                    // 会话级 Cookie(无 Expires / 显式 Session)单独标出来,便于排查
                    // 「关窗即丢」与续期是否真的把它转成了持久票。
                    _ => {
                        obj.insert("session".to_string(), serde_json::Value::Bool(true));
                    }
                }
                serde_json::Value::Object(obj)
            })
            .collect();
        // WebView2 的 Cookie 罐里，同一枚票可能同时存在 host-only 与带点域两份
        // （历史版本/平台自身写法的差异），原样回写会在号池文件里叠出一倍重复项。
        // 按 (name, domain, path) 去重；值相同的保留一份即可，避免重启补种时互相覆盖。
        let mut seen_cookie_keys = std::collections::HashSet::new();
        let arr: Vec<serde_json::Value> = arr
            .into_iter()
            .filter(|v| seen_cookie_keys.insert(cookie_identity(v)))
            .collect();
        if arr.is_empty() {
            continue;
        }
        if let Some(systems) = root
            .get_mut("systems")
            .and_then(|v| v.as_object_mut())
        {
            let slot = systems
                .entry(p.provider_code.to_string())
                .or_insert_with(|| {
                    let mut obj = serde_json::Map::new();
                    obj.insert(
                        "cookieDomain".to_string(),
                        serde_json::Value::String(domain.to_string()),
                    );
                    obj.insert("localStorage".to_string(), serde_json::json!({}));
                    obj.insert("sessionStorage".to_string(), serde_json::Value::Object(Default::default()));
                    obj.insert(
                        "source".to_string(),
                        serde_json::Value::String("desktop-auto-save".to_string()),
                    );
                    serde_json::Value::Object(obj)
                })
                .as_object_mut();
            if let Some(slot) = slot {
                // 防回写退化：页面刚跳到登录页/账号选择页时,罐里常只剩 1~2 枚匿名票;
                // 以前这种快照会把号池里几十枚有效种子整组冲掉,下次启动自然保不住。
                // 当前域 Cookie 数明显塌缩时判定「未登录/加载中」,跳过回写保留旧种子。
                let prev_len = slot
                    .get("cookies")
                    .and_then(|v| v.as_array())
                    .map(|a| a.len())
                    .unwrap_or(0);
                if prev_len >= 8 && arr.len() * 3 < prev_len {
                    log::warn!(
                        "[store-browser] 平台 {} 当前仅 {} 枚 Cookie(号池已有 {} 枚),判定未登录/加载中,跳过回写保护旧种子",
                        p.provider_code,
                        arr.len(),
                        prev_len
                    );
                    continue;
                }
                // 当前 Cookie 罐里还没有的旧票先保留(例如刚用外部实时会话合并进号池,
                // 标签尚未加载完成时别的标签先触发回写,不能把还没补种的新票冲掉);
                // 同一身份以当前罐为准。过期票直接丢弃。
                let mut merged = arr;
                let mut keys: std::collections::HashSet<String> =
                    merged.iter().map(cookie_identity).collect();
                if let Some(prev) = slot.get("cookies").and_then(|v| v.as_array()) {
                    for old in prev {
                        let k = cookie_identity(old);
                        if !keys.insert(k) {
                            continue;
                        }
                        let exp = old
                            .get("expires")
                            .or_else(|| old.get("expirationDate"))
                            .and_then(|v| v.as_i64());
                        if let Some(e) = exp {
                            if e > 0 && e <= now {
                                continue;
                            }
                        }
                        merged.push(old.clone());
                    }
                }
                slot.insert("cookies".to_string(), serde_json::Value::Array(merged));
                slot.insert("savedAt".to_string(), serde_json::Value::Number(now.into()));
                // 合并最新页面存储：以当前页面为准覆盖同名键，同时保留旧快照里页面此次尚未写出的键
                // （SPA 首屏可能晚于 load 事件才把其余 token 写进 storage）。
                if let Some((ls, ss)) = captured_storage {
                    let mut changed = false;
                    for (field, map) in [("localStorage", ls), ("sessionStorage", ss)] {
                        if map.is_empty() {
                            continue;
                        }
                        let entry = slot
                            .entry(field.to_string())
                            .or_insert_with(|| serde_json::json!({}));
                        if let Some(obj) = entry.as_object_mut() {
                            for (k, v) in map {
                                if obj.get(&k) != Some(&v) {
                                    obj.insert(k, v);
                                    changed = true;
                                }
                            }
                        }
                    }
                    if changed {
                        log::info!(
                            "[store-browser] 平台 {} 登录存储已更新 localStorage={} sessionStorage={}",
                            p.provider_code,
                            slot.get("localStorage")
                                .and_then(|v| v.as_object())
                                .map(|m| m.len())
                                .unwrap_or(0),
                            slot.get("sessionStorage")
                                .and_then(|v| v.as_object())
                                .map(|m| m.len())
                                .unwrap_or(0)
                        );
                    }
                }
                written += 1;
                written_codes.push(p.provider_code.to_string());
            }
        }
    }
    if written > 0 {
        // 同步盘/杀软扫描大文件时 std::fs::write 可能阻塞分钟级；期间持续刷保活心跳，
        // 防止看门狗把正在写盘判成线程卡死而并排重启第二个保活线程。
        let hb_stop = Arc::new(AtomicBool::new(false));
        let hb_stop_worker = hb_stop.clone();
        let hb_handle = std::thread::spawn(move || {
            while !hb_stop_worker.load(Ordering::Relaxed) {
                keepalive_beat();
                std::thread::sleep(Duration::from_secs(1));
            }
        });
        if let Ok(text) = serde_json::to_string_pretty(&root) {
            // 先写临时文件再原子替换,避免同步盘写一半或崩溃留下坏 JSON 把整份号池种子弄丢。
            let tmp = path.with_extension("json.tmp");
            if std::fs::write(&tmp, text).is_ok() {
                // 号池文件可能被人工设为只读保护；只读属性会拦住 Windows 的
                // rename 覆盖，导致续期结果看似成功、其实没落盘。写前清掉只读。
                if let Ok(meta) = std::fs::metadata(&path) {
                    if meta.permissions().readonly() {
                        let mut perms = meta.permissions();
                        perms.set_readonly(false);
                        let _ = std::fs::set_permissions(&path, perms);
                    }
                }
                if let Err(e) = std::fs::rename(&tmp, &path) {
                    log::warn!("[store-browser] 号池种子写盘失败: {e}");
                    let _ = std::fs::remove_file(&tmp);
                } else if let Ok(meta) = std::fs::metadata(&path) {
                    // 写回后恢复只读保护:并行运行的旧版/测试进程没有「写前清只读」
                    // 逻辑,只读文件让它们 rename 覆盖失败,不会再悄悄把几十枚种子冲成 1~2 枚;
                    // 本进程下一轮写盘前会自行清只读再恢复。
                    let mut perms = meta.permissions();
                    perms.set_readonly(true);
                    let _ = std::fs::set_permissions(&path, perms);
                }
            }
        }
        hb_stop.store(true, Ordering::Relaxed);
        let _ = hb_handle.join();
        // 登录态落盘后异步回写云端号池：桌面端不必再为这 19 个平台常驻隐藏页保活。
        push_store_sessions_to_cloud(app, &root, written_codes);
    }
    written
}

/// 把刚落盘的内置浏览器登录快照回写云端号池（明文只在内存与 HTTPS 请求里，不打印）。
fn push_store_sessions_to_cloud(
    app: &AppHandle,
    root: &serde_json::Value,
    codes: Vec<String>,
) {
    if codes.is_empty() {
        return;
    }
    let Some(token) = crate::desktop_agent_bridge::agent_token(app) else {
        log::info!("[store-browser] 当前未登录本站，{} 个平台种子暂只落本机，登录后再次打开会自动回写云端", codes.len());
        return;
    };
    let api = crate::desktop_agent_bridge::api_base(app);
    let base = api.trim_end_matches('/').to_string();
    let payloads: Vec<serde_json::Value> = STORE_AUTO_OPEN
        .iter()
        .filter(|p| codes.iter().any(|c| c == p.provider_code))
        .filter_map(|p| {
            let slot = root.pointer(&format!("/systems/{}", p.provider_code))?;
            let cookies = slot.get("cookies")?.as_array()?;
            if cookies.is_empty() {
                return None;
            }
            let now = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs() as i64)
                .unwrap_or(0);
            let mut body = serde_json::Map::new();
            body.insert(
                "providerCode".to_string(),
                serde_json::Value::String(p.provider_code.to_string()),
            );
            body.insert("cookies".to_string(), serde_json::Value::Array(cookies.clone()));
            if let Some(ls) = slot.get("localStorage").filter(|v| v.is_object()) {
                body.insert("localStorage".to_string(), ls.clone());
            }
            if let Some(ss) = slot.get("sessionStorage").filter(|v| v.is_object()) {
                body.insert("sessionStorage".to_string(), ss.clone());
            }
            let saved = slot.get("savedAt").and_then(|v| v.as_i64()).unwrap_or(now);
            body.insert("savedAtEpoch".to_string(), serde_json::Value::Number(saved.into()));
            Some(serde_json::Value::Object(body))
        })
        .collect();
    if payloads.is_empty() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let Ok(client) = reqwest::Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(15))
            .build()
        else {
            return;
        };
        for payload in payloads {
            let code = payload
                .get("providerCode")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let cookie_count = payload
                .get("cookies")
                .and_then(|v| v.as_array())
                .map(|a| a.len())
                .unwrap_or(0);
            let url = format!("{}/api/admin/store-session/push", base);
            match client
                .post(&url)
                .bearer_auth(&token)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .body(payload.to_string())
                .send()
                .await
            {
                Ok(resp) if resp.status().is_success() => {
                    log::info!(
                        "[store-browser] 平台 {} 会话快照已回写云端号池: cookies={}",
                        code,
                        cookie_count
                    );
                }
                Ok(resp) => {
                    log::warn!(
                        "[store-browser] 平台 {} 回写云端号池失败 HTTP {}",
                        code,
                        resp.status().as_u16()
                    );
                }
                Err(e) => {
                    log::warn!("[store-browser] 平台 {} 回写云端号池请求失败: {e}", code);
                }
            }
        }
    });
}

/// 注入每个账号登录窗的页面脚本。
///
/// 在**页面内存**里统计同源请求的方法/路径/查询参数/请求头/请求体参数名:
/// - 请求头只留可安全重放的字段,`cookie/host/origin/referer/sec-*` 等一律不采;
/// - 请求体只留参数名(JSON/表单顶层的 key),不留值;
/// - 同一 GET 出现 ≥3 次才认定为平台自己的轮询/心跳,保活时带捕获到的请求头重放;
/// - 识别不到就回退站点根。带 token/code/sign 的查询串、写操作和导出类接口一律跳过。
/// 所有值只存在当前页面内存,不落盘、不打印、不外发。
const STORE_PAGE_SCRIPT: &str = r#"
(function () {
  if (window.__ihuiStoreKeepaliveInstalled) return;
  var entries = Object.create(null);
  var order = [];
  var targetKey = null;
  var ALLOWED_HOSTS = __IHUI_API_HOSTS__ || [];
  var HINT = __IHUI_KEEPALIVE_HINT__ || "";
  var BAD = /(logout|signout|delete|remove|revoke|cancel|submit|publish|upload|create|update|save|pay|order|bind|unbind|export|download|report|attachment|refresh|renew|reset|stop|exit|enable|disable)/i;
  var SECRET = /([?&](code|token|access_token|ticket|sign|signature|secret|auth|sessionid|sid|jwt)=)/i;
  var STATIC = /\.(js|mjs|css|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|map)(\?|$)/i;
  var NOISE = ["_t", "t", "ts", "timestamp", "_", "r", "random", "callback"];
  var SKIP_HEADERS = {
    cookie: 1, host: 1, origin: 1, referer: 1, "user-agent": 1,
    "content-length": 1, "accept-encoding": 1, connection: 1,
    "transfer-encoding": 1, te: 1, trailer: 1, upgrade: 1
  };
  var SENSITIVE_HEADERS = /(token|secret|auth|sign|cookie|key|csrf|xsrf|session|sid)/i;
  function maskHeader(name, value) {
    if (!value) return "";
    if (SENSITIVE_HEADERS.test(name)) {
      // 探针报告只用于人工判断请求形态:敏感值一律全遮,不回传尾部字符。
      return "****";
    }
    return value.length > 200 ? value.slice(0, 200) + "…" : value;
  }
  function headersToPairs(headers) {
    var out = [];
    try {
      if (!headers) return out;
      if (typeof Headers !== "undefined" && headers instanceof Headers) {
        headers.forEach(function (v, k) { out.push([k, v]); });
      } else if (Array.isArray(headers)) {
        headers.forEach(function (p) {
          if (p && p.length >= 2) out.push([String(p[0]), String(p[1])]);
        });
      } else if (typeof headers === "object") {
        Object.keys(headers).forEach(function (k) { out.push([k, String(headers[k])]); });
      }
    } catch (e) {}
    return out;
  }
  function safePairs(pairs) {
    var out = [];
    for (var i = 0; i < pairs.length; i++) {
      var k = String(pairs[i][0] || "").toLowerCase();
      var v = String(pairs[i][1] || "");
      if (!k || SKIP_HEADERS[k] || /^sec-/.test(k) || /^proxy-/.test(k)) continue;
      if (v.length > 2000) continue;
      out.push([k, v]);
    }
    return out;
  }
  function bodyKeys(body) {
    var keys = [];
    try {
      if (!body) return keys;
      if (typeof body === "string") {
        try {
          var j = JSON.parse(body);
          if (j && typeof j === "object" && !Array.isArray(j)) keys = Object.keys(j);
        } catch (e) {
          if (/^[^=&]+=/.test(body)) {
            body.split("&").forEach(function (p) {
              var k = p.split("=")[0];
              if (k) keys.push(k);
            });
          }
        }
      } else if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
        body.forEach(function (_, k) { keys.push(k); });
      } else if (typeof FormData !== "undefined" && body instanceof FormData) {
        body.forEach(function (_, k) { keys.push(k); });
      }
    } catch (e) {}
    return keys.slice(0, 20);
  }
  function isAllowed(u) {
    if (u.origin === location.origin) return true;
    for (var i = 0; i < ALLOWED_HOSTS.length; i++) {
      if (u.host === ALLOWED_HOSTS[i]) return true;
    }
    return false;
  }
  var SENSITIVE_QUERY = /^(code|token|access_token|ticket|sign|signature|secret|auth|session|sessionid|sid|jwt|key|\$httpheaders)$/i;
  function maskQuery(search) {
    try {
      var params = new URLSearchParams(search || "");
      var out = new URLSearchParams();
      params.forEach(function (v, k) {
        if (SENSITIVE_QUERY.test(k) || /(token|secret|auth|sign)/i.test(k)) {
          out.append(k, v.length <= 4 ? "****" : "****" + v.slice(-4));
        } else {
          out.append(k, v);
        }
      });
      var s = out.toString();
      return s ? "?" + s : "";
    } catch (e) { return ""; }
  }
  function maskUrlForDisplay(raw) {
    try {
      var u = new URL(raw, location.href);
      return u.pathname + maskQuery(u.search);
    } catch (e) { return ""; }
  }
  // 已验证的平台会话入口:抓不到心跳时先用它,抓到更高频 GET 后自动覆盖
  window.__ihuiStoreKeepaliveTarget = HINT || null;
  window.__ihuiStoreKeepaliveDisplay = HINT ? maskUrlForDisplay(HINT) : null;
  window.__ihuiStoreKeepaliveHeaders = [];
  function record(method, url, headerPairs, keys) {
    try {
      if (!url || window.__ihuiKeepaliveRunning) return;
      var u = new URL(url, location.href);
      if (!isAllowed(u)) return;
      if (u.search.length > 4096) return;
      if (BAD.test(u.pathname) || BAD.test(u.search)) return;
      if (SECRET.test(u.search)) return;
      if (STATIC.test(u.pathname)) return;
      var stable = new URLSearchParams(u.search || "");
      for (var i = 0; i < NOISE.length; i++) stable.delete(NOISE[i]);
      // Google 的 $httpHeaders 每次带新的 SAPISIDHASH,不能让它把同一接口拆成无数 key
      stable.delete("$httpHeaders");
      stable.delete("$httpheaders");
      var stableQs = stable.toString();
      var m = String(method || "GET").toUpperCase();
      var key = m + " " + u.pathname + (stableQs ? "?" + stableQs : "");
      var rawPath = u.pathname + (u.search || "");
      var displayPath = u.pathname + maskQuery(u.search);
      var entry = entries[key];
      if (!entry) {
        entry = {
          method: m,
          rawPath: rawPath,
          displayPath: displayPath,
          count: 0,
          headers: [],
          bodyKeys: [],
          lastSeen: 0
        };
        entries[key] = entry;
        order.push(key);
      }
      entry.count += 1;
      entry.lastSeen = Date.now();
      entry.rawPath = rawPath;
      entry.displayPath = displayPath;
      if (headerPairs && headerPairs.length) entry.headers = headerPairs;
      if (keys && keys.length) entry.bodyKeys = keys;
      if (m === "GET" && entry.count >= 3) {
        var best = targetKey ? entries[targetKey] : null;
        if (!best || entry.count > best.count || key === targetKey) {
          targetKey = key;
          window.__ihuiStoreKeepaliveTarget = entry.rawPath;
          window.__ihuiStoreKeepaliveDisplay = entry.displayPath;
          window.__ihuiStoreKeepaliveHeaders = entry.headers || [];
        }
      }
    } catch (e) {}
  }
  try {
    var of = window.fetch;
    if (of) {
      window.fetch = function (input, init) {
        try {
          var method = (init && init.method) || (input && input.method) || "GET";
          var url = typeof input === "string" ? input : (input && input.url) || "";
          var hdrs = (init && init.headers) ||
            (typeof Request !== "undefined" && input instanceof Request ? input.headers : null);
          record(method, url, safePairs(headersToPairs(hdrs)), bodyKeys(init && init.body));
        } catch (e) {}
        return of.apply(this, arguments);
      };
    }
  } catch (e) {}
  try {
    var XO = XMLHttpRequest.prototype.open;
    var XH = XMLHttpRequest.prototype.setRequestHeader;
    var XS = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      try { this.__ihui = { method: method, url: url, headers: [], bodyKeys: [] }; } catch (e) {}
      return XO.apply(this, arguments);
    };
    XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
      try { if (this.__ihui) this.__ihui.headers.push([name, value]); } catch (e) {}
      return XH.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function (body) {
      try {
        if (this.__ihui) {
          this.__ihui.bodyKeys = bodyKeys(body);
          record(this.__ihui.method, this.__ihui.url, safePairs(this.__ihui.headers), this.__ihui.bodyKeys);
          this.__ihui = null;
        }
      } catch (e) {}
      return XS.apply(this, arguments);
    };
  } catch (e) {}
  window.__ihuiStoreKeepalive = function () {
    if (window.__ihuiKeepaliveRunning) return;
    window.__ihuiKeepaliveRunning = true;
    var isWx = location.hostname === "mp.weixin.qq.com";
    var isMeizu = location.hostname === "open.flyme.cn" || location.hostname === "www.flyme.cn";
    window.__ihuiStoreProbeState = "pending";
    window.__ihuiStoreSessionLost = false;
    var loginRe = /(accounts\.google\.com|auth\.alipay\.com|account\.xiaomi\.com|id\.vivo\.com\.cn|hnid-|id1\.cloud\.huawei\.com|passport\.baidu\.com|passport\.kuaishou\.com|passport\.tencent\.com|ptlogin2\.|login\.taobao\.com|account\.apple\.com|appleid\.apple\.com|\/login|login_page|loginauth|\/signin|sign_in|\/register|cas\/portal|service\/login|oauth\/login|oauth2\/login|\/p\/login|devconsole\/register)/i;
    function mark(res) {
      try {
        var finalUrl = String((res && res.url) || "");
        var status = res && typeof res.status === "number" ? res.status : 0;
        var lost = (!!finalUrl && loginRe.test(finalUrl))
          || status === 401 || status === 403 || (res && res.type === "opaqueredirect");
        window.__ihuiStoreSessionLost = lost;
        window.__ihuiStoreProbeState = lost ? "lost" : "alive";
      } catch (e) {
        window.__ihuiStoreProbeState = "unknown";
      }
    }
    try {
      if (isMeizu) {
        setTimeout(function () { window.__ihuiKeepaliveRunning = false; }, 60000);
        fetch("https://apiopen.flyme.cn/api/dev/v1/account/status", { credentials: "include", cache: "no-store" })
          .then(function (res) {
            if (!res.ok) { window.__ihuiStoreProbeState = "unknown"; return null; }
            return res.json();
          })
          .then(function (data) {
            if (!data) return;
            var logged = String(data.code || "") === "200";
            window.__ihuiStoreSessionLost = !logged;
            window.__ihuiStoreProbeState = logged ? "alive" : "lost";
          })
          .catch(function () { window.__ihuiStoreProbeState = "unknown"; })
          .then(function () { window.__ihuiKeepaliveRunning = false; });
        return;
      }
      // APKPure 开发者后台: /console/profile 未登录也返回 200 的 SPA 空壳 HTML，光看 fetch 状态
      // 判不出来(2026-12-30 实测清 cookie 后仍 200)；改调后台自己的用户信息接口，响应里的
      // is_user_login 才是真判据(已登录抓包确认 payload.userInfoResponse.is_user_login=true)。
      if (location.hostname === "developer.apkpure.com") {
        setTimeout(function () { window.__ihuiKeepaliveRunning = false; }, 60000);
        fetch("https://developer.apkpure.com/api/v1/user/info?hl=en", { credentials: "include", cache: "no-store" })
          .then(function (res) {
            if (res.status === 401 || res.status === 403) {
              window.__ihuiStoreSessionLost = true;
              window.__ihuiStoreProbeState = "lost";
              return null;
            }
            if (!res.ok) { window.__ihuiStoreProbeState = "unknown"; return null; }
            return res.text();
          })
          .then(function (tx) {
            if (tx === null) return;
            var logged = tx.indexOf("\"is_user_login\":true") >= 0;
            window.__ihuiStoreSessionLost = !logged;
            window.__ihuiStoreProbeState = logged ? "alive" : "lost";
          })
          .catch(function () { window.__ihuiStoreProbeState = "unknown"; })
          .then(function () { window.__ihuiKeepaliveRunning = false; });
        return;
      }
      var root = location.origin + "/";
      // 微信公众平台不能用固定 "/" 的本地假续期：用当前登录 Cookie 访问根路径，
      // 由平台 302 到最新 token 的控制台并刷新服务端会话；同时检查返回内容是否已变扫码页。
      var url = isWx ? root : (window.__ihuiStoreKeepaliveTarget || root);
      var headers = {};
      if (!isWx) {
        var pairs = window.__ihuiStoreKeepaliveHeaders || [];
        for (var i = 0; i < pairs.length; i++) headers[pairs[i][0]] = pairs[i][1];
      }
      setTimeout(function () { window.__ihuiKeepaliveRunning = false; }, 60000);
      fetch(url, { credentials: "include", cache: "no-store", headers: headers })
        .then(function (res) {
          if (isWx) {
            var finalPath = "";
            try { finalPath = new URL(res.url || url).pathname || "/"; } catch (e) {}
            // 登录有效时根路径会 302 到控制台(/wxamp/... 或 /cgi-bin/...)；
            // 掉线时根路径直接 200 停在 "/" 扫码页，不靠下载整页 HTML 就能判定。
            var reachedConsole = !!finalPath && finalPath !== "/" && finalPath.indexOf("/login") < 0;
            var lost = !res.ok || !reachedConsole;
            window.__ihuiStoreSessionLost = lost;
            window.__ihuiStoreProbeState = lost ? "lost" : "alive";
            return;
          }
          // 预置接口参数不兼容时(400/401/500),再用站点根兜底一次；只有兜底也失败
          // 或兜底响应本身就是登录页时才判掉线，避免把普通业务错误误判成退登。
          if (!res.ok && url !== root) {
            return fetch(root, { credentials: "include", cache: "no-store" })
              .then(function (r2) { mark(r2); })
              .catch(function () { window.__ihuiStoreProbeState = "unknown"; });
          }
          mark(res);
        })
        .catch(function () {
          if (isWx) {
            window.__ihuiStoreProbeState = "unknown";
            return;
          }
          if (url !== root) {
            return fetch(root, { credentials: "include", cache: "no-store" })
              .then(function (r2) { mark(r2); })
              .catch(function () { window.__ihuiStoreProbeState = "unknown"; });
          }
          window.__ihuiStoreProbeState = "unknown";
        })
        .then(function () { window.__ihuiKeepaliveRunning = false; });
    } catch (e) {
      window.__ihuiStoreProbeState = "unknown";
      window.__ihuiKeepaliveRunning = false;
    }
  };
  window.__ihuiStoreProbeReport = function () {
    var rows = [];
    for (var i = 0; i < order.length; i++) {
      var e = entries[order[i]];
      if (!e || e.count < 2) continue;
      rows.push({
        method: e.method,
        path: e.displayPath,
        count: e.count,
        headers: (e.headers || []).map(function (p) {
          return { name: p[0], value: maskHeader(p[0], p[1]) };
        }),
        bodyKeys: e.bodyKeys || [],
        replaySafe: e.method === "GET"
      });
    }
    rows.sort(function (a, b) { return b.count - a.count; });
    return JSON.stringify({
      target: window.__ihuiStoreKeepaliveDisplay || null,
      targetSource: targetKey ? "learned" : (HINT ? "hint" : null),
      rows: rows.slice(0, 12)
    });
  };
  // Google Play 已登录时首次进入控制台会停在「选择开发者账号」，自动点选 IHUI AI，
  // 避免后台保活标签一直停在选择页而没有真正进入控制台。
  (function autoPickGoogleDeveloper() {
    if (location.hostname !== "play.google.com") return;
    var attempts = 0;
    function pick() {
      try {
        if (location.pathname.indexOf("/console") !== 0) return;
        var text = (document.body && document.body.innerText) || "";
        if (text.indexOf("选择开发者账号") < 0) return;
        var items = Array.prototype.slice.call(document.querySelectorAll("developer-item"));
        var target = null;
        for (var i = 0; i < items.length; i++) {
          if ((items[i].textContent || "").indexOf("IHUI AI") >= 0) { target = items[i]; break; }
        }
        if (!target && items.length === 1) target = items[0];
        if (target) {
          ["mousedown", "mouseup", "click"].forEach(function (type) {
            target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
          });
          return;
        }
      } catch (e) {}
      if (++attempts < 30) setTimeout(pick, 1500);
    }
    setTimeout(pick, 1000);
    document.addEventListener("DOMContentLoaded", function () { setTimeout(pick, 800); });
  })();
  // APKPure 掉线自动重登(2026-12-30):云端探活判 down 时桌面端会把标签导航到带
  // __ihui_relogin=1 的登录页;本脚本自动点「使用 Google 账号登录」、在 Google 账号
  // 选择页点 ok502319984@gmail.com、在同意授权页点「继续」。只在带标记的 URL 生效,
  // 不干扰正常浏览;密码 / 短信验证码等必须人来做的步骤不在这里处理。
  (function apkpureAutoRelogin() {
    try {
      if ((location.search || "").indexOf("__ihui_relogin=1") < 0) return;
      var host = location.hostname || "";
      var RELOGIN_EMAIL = "ok502319984@gmail.com";
      var attempts = 0;
      var clicked = false;
      function fire(el) {
        // 只做一次原生 click():再叠加 dispatchEvent(mousedown/mouseup/click)会重复触发
        // 按钮的 window.open,一次点击弹出一串 Google 授权标签把登录标签挤掉。
        try { if (typeof el.click === "function") el.click(); } catch (e) {}
      }
      function textOf(el) {
        return String((el && (el.innerText || el.textContent || el.getAttribute("aria-label"))) || "");
      }
      function step() {
        if (clicked) return; // 只点一次:重复点会反复 window.open 弹出一堆 Google 授权标签把登录标签挤掉
        if (++attempts > 72) return; // 最多约 3 分钟
        try {
          if (/(^|\.)apkpure\.com$/.test(host)) {
            if (location.pathname.indexOf("/login") === 0) {
              var els = document.querySelectorAll('button, a, div[role="button"], span[role="button"]');
              for (var i = 0; i < els.length; i++) {
                var t0 = textOf(els[i]);
                if (t0.indexOf("使用 Google 账号登录") >= 0 || t0.indexOf("Login with Google") >= 0 || t0.indexOf("Continue with Google") >= 0 || t0.indexOf("Sign in with Google") >= 0) {
                  clicked = true;
                  fire(els[i]);
                  break;
                }
              }
            }
            return;
          }
          if (/(^|\.)google\.com$/.test(host)) {
            var nodes = document.querySelectorAll('a, li, div[role="link"], div[role="button"], button, span[role="button"]');
            for (var j = 0; j < nodes.length; j++) {
              if (textOf(nodes[j]).indexOf(RELOGIN_EMAIL) >= 0 && nodes[j].offsetParent !== null) { fire(nodes[j]); return; }
            }
            for (var k = 0; k < nodes.length; k++) {
              var t2 = textOf(nodes[k]).trim();
              if ((t2 === "继续" || t2 === "允许" || t2 === "确认" || t2 === "Continue" || t2 === "Allow") && nodes[k].offsetParent !== null) { fire(nodes[k]); return; }
            }
          }
        } catch (e) {}
      }
      setTimeout(step, 1200);
      var reloginTimer = setInterval(step, 2500);
      setTimeout(function () { clearInterval(reloginTimer); }, 180000);
    } catch (e) {}
  })();
  window.__ihuiStoreKeepaliveInstalled = true;
})();
"#;

static KEEPALIVE_STARTED: AtomicBool = AtomicBool::new(false);
/// 保活线程心跳(Unix 秒):每轮/每个标签都刷新，看门狗据此发现卡死并自愈重启。
static KEEPALIVE_LAST_BEAT: AtomicU64 = AtomicU64::new(0);
static KEEPALIVE_RECOVERIES: AtomicUsize = AtomicUsize::new(0);
static KEEPALIVE_WATCHDOG: AtomicBool = AtomicBool::new(false);
/// 多标签同时加载/关窗都会回写同一份种子文件,串行化防止并发 last-writer 互相覆盖。
static DUMP_LOCK: Mutex<()> = Mutex::new(());
/// 后台保活标签首次种子注入 + 页面脚本安装完成标记(用于串行建标签,避免新建
/// WebView 与已有标签的 Cookie 操作在主线程上互相卡死)。
static SEEDED_READY: Mutex<Vec<u64>> = Mutex::new(Vec::new());

fn mark_store_tab_seeded(tab_id: u64) {
    let mut guard = SEEDED_READY.lock().unwrap_or_else(|e| e.into_inner());
    if !guard.contains(&tab_id) {
        guard.push(tab_id);
    }
}

fn store_tab_seeded_ready(tab_id: u64) -> bool {
    let guard = SEEDED_READY.lock().unwrap_or_else(|e| e.into_inner());
    guard.contains(&tab_id)
}

/// Cookie 登录态摘要(只回统计与到期时间,**不回 Cookie 值**)。
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoreCookieSummary {
    total: usize,
    session_cookies: usize,
    persistent_cookies: usize,
    http_only_session_cookies: usize,
    http_only_persistent_cookies: usize,
    /// 未过期持久 Cookie 的最早到期(Unix 秒)
    earliest_expiry: Option<i64>,
    /// 未过期持久 Cookie 的最晚到期(Unix 秒)
    latest_expiry: Option<i64>,
}

/// 账号 id 只允许 ASCII 字母数字/`-`/`_`,避免路径穿越与非法窗口 label。
/// 清洗有损时追加原串的稳定哈希,避免 `a/b` 与 `a_b` 映射到同一个 profile 目录。
fn sanitize_profile_key(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .take(64)
        .collect();
    if cleaned.as_str() == raw {
        return cleaned;
    }
    let mut h: u32 = 0x811c_9dc5;
    for b in raw.as_bytes() {
        h ^= u32::from(*b);
        h = h.wrapping_mul(0x0100_0193);
    }
    format!("{cleaned}-{h:08x}")
}

fn window_label(key: &str) -> String {
    format!("{STORE_WINDOW_PREFIX}{key}")
}

/// 平台登录态所属的站点根:优先种子里的 `cookieDomain`,其次 API 主机。
fn platform_domain(p: &AutoOpenPlatform) -> String {
    load_session_seed(p.provider_code)
        .and_then(|s| {
            s.get("cookieDomain")
                .and_then(|v| v.as_str())
                .map(|d| d.trim_start_matches('.').to_ascii_lowercase())
        })
        .unwrap_or_else(|| p.api_hosts.first().map(|h| h.to_string()).unwrap_or_default())
}

/// 商店账号承载形态:默认在**程序自己的内置浏览器**里一窗多标签。
///
/// `IHUI_STORE_WINDOW_MODE=1` 退回「每平台一个独立 WebviewWindow」的旧形态
/// (账号间 profile 完全隔离,适合多账号同时在线);其余情况一律走内置标签。
fn store_tabs_mode() -> bool {
    // 2026-12-17 产品规则:任何时候都不弹独立浏览器窗,店铺后台一律走
    // 右侧工作区的内置浏览器标签。旧 IHUI_STORE_WINDOW_MODE=1 独立窗模式已废弃。
    true
}

/// 在内置浏览器里为各平台各开一个标签(用户口径:一窗多标签,不许跳出程序外)。
///
/// - `only`:`Some(&[平台码])` 只开这些;`None` 开 [`STORE_AUTO_OPEN`] 全量。
/// - `respect_visible_env`:`IHUI_STORE_LOGIN_VISIBLE` 只在启动自动打开时生效,
///   用户主动点开某个账号时不该被它挡住。
///
/// 已经存在的标签直接切过去,不会堆第二枚同名标签。
pub async fn open_store_accounts_as_tabs(
    app: &AppHandle,
    only: Option<&[String]>,
    respect_visible_env: bool,
) -> Result<usize, String> {
    let _opening_guard = StoreTabsOpeningGuard::enter();
    ensure_keepalive(app);
    let startup_auto_open = only.is_none();
    let mut opened = 0usize;
    let mut first_id: Option<u64> = None;
    let mut visible_id: Option<u64> = None;
    // 三星等平台的会话空闲窗口很短：启动时先把三星标签建出来并在首轮保活里先命中它，
    // 否则 19 个标签串行初始化几分钟会把它拖到过期才第一次访问。
    let mut ordered: Vec<&AutoOpenPlatform> = STORE_AUTO_OPEN.iter().collect();
    ordered.sort_by_key(|p| if p.provider_code == "samsung" { 0u8 } else { 1u8 });
    for p in ordered {
        // 注意:`IHUI_STORE_LOGIN_VISIBLE` 只决定**窗口亮不亮**,不决定开不开标签。
        // 早先这里用它过滤平台,结果默认(不设变量)一个标签都不开、保活全废 ——
        // 启动自动打开的语义是「后台静默把 7 个后台都挂上」,不是「等你点名才干活」。
        if let Some(list) = only {
            if !list.is_empty() && !list.iter().any(|c| c == p.provider_code) {
                continue;
            }
        }
        // 已有标签 ⇒ 切过去(重复点「打开」不该堆出第二枚同名标签)
        if let Some(id) = store_tab_id(p.provider_code) {
            if app
                .get_webview(&crate::embedded_browser::tab_webview_label(id))
                .is_some()
            {
                first_id.get_or_insert(id);
                opened += 1;
                continue;
            }
        }
        // 启动自动打开只保留「确实还有已登录会话」的平台；未登录/过期的不建隐藏
        // WebView（省下每平台一个渲染进程的内存），用户手动点开登录时仍按原流程建标签。
        if startup_auto_open && !store_seed_session_alive(p).await {
            continue;
        }
        let Some((id, _label)) = crate::embedded_browser::open_background_tab_for_url(
            app.clone(),
            p.login_url.to_string(),
            Some(p.label.to_string()),
        )
        .await
        else {
            log::warn!(
                "[store-browser] 平台 {} 在内置浏览器建后台标签失败,跳过",
                p.provider_code
            );
            continue;
        };
        remember_store_tab(id, p.provider_code);
        // 串行化后台保活标签:等本标签完成种子注入并 reload 完再建下一个,否则
        // "新建 WebView 的 add_child"与"上一标签页面回调里的 Cookie 读写"会在
        // Windows 主线程上互相等待。最多等 6 秒：个别平台被风控/网络拖慢时不必
        // 干等满 12 秒拖长启动，标签仍会在后续加载完成时照常注入种子。
        log::info!("[store-browser] 等待后台标签 {id} 完成种子/脚本初始化");
        if store_tabs_opening() {
            // 批量建标签阶段：页面加载回调只登记待补种队列，不在建下一台时抢读 Cookie。
            // 留 250ms 让首帧/回调完成登记，再建下一台；全部建完后由补种线程串行注入。
            tokio::time::sleep(std::time::Duration::from_millis(250)).await;
        } else {
            for _ in 0..30 {
                if store_tab_seeded_ready(id) {
                    break;
                }
                tokio::time::sleep(std::time::Duration::from_millis(200)).await;
            }
        }
        log::info!(
            "[store-browser] 后台标签 {id} 初始化等待结束 ready={}",
            store_tab_seeded_ready(id)
        );
        first_id.get_or_insert(id);
        if store_login_visible(p.provider_code) {
            visible_id = Some(id);
        }
        // 种子注入**不在这里做**:child webview 刚建时 CoreWebView2 还没就绪,
        // set_cookie 会返回 Ok 但被静默丢弃。统一由 `on_browser_page_loaded` 在
        // 首次加载完成时注入并 reload(见该函数注释)。
        opened += 1;
    }
    // 后台标签默认不激活、不展开右侧浏览器:只有用户主动点名打开(非启动引导),
    // 或 IHUI_STORE_LOGIN_VISIBLE 点名了某平台时,才把那一个标签推到前台。
    if let Some(id) = if respect_visible_env {
        visible_id
    } else {
        first_id
    } {
        crate::embedded_browser::activate_tab(app.clone(), id).await;
    }
    start_pending_seed_worker(app);
    if opened == 0 {
        if startup_auto_open {
            log::info!("[store-browser] 启动自动打开: 没有探活有效的已登录商店后台，跳过建隐藏标签");
            return Ok(0);
        }
        return Err("没有需要打开的商店后台(检查 only 点名)".to_string());
    }
    log::info!(
        "[store-browser] 内置浏览器已开 {} 个后台保活标签(不占用户标签位)",
        opened
    );
    Ok(opened)
}

/// 从云端号池拉取该平台最新会话快照并合并进本机种子文件，供打开页面前补种。
async fn pull_cloud_seed_before_open(app: &AppHandle, platform_code: &str) {
    if platform_code.is_empty() || !store_seed_write_allowed() {
        return;
    }
    let Some(token) = crate::desktop_agent_bridge::agent_token(app) else {
        return;
    };
    let api = crate::desktop_agent_bridge::api_base(app);
    let url = format!(
        "{}/api/admin/store-session/pull",
        api.trim_end_matches('/')
    );
    let Ok(client) = reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(4))
        .build()
    else {
        return;
    };
    let body = serde_json::json!({ "providerCode": platform_code });
    let Ok(resp) = client
        .post(&url)
        .bearer_auth(&token)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .body(body.to_string())
        .send()
        .await
    else {
        return;
    };
    if !resp.status().is_success() {
        return;
    }
    let Ok(text) = resp.text().await else {
        return;
    };
    let Ok(json) = serde_json::from_str::<serde_json::Value>(&text) else {
        return;
    };
    let Some(snapshot) = json.pointer("/data/snapshot").cloned() else {
        return;
    };
    let Some(dir) = secret_dir() else {
        return;
    };
    let _guard = DUMP_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let path = dir.join("store-sessions.json");
    let mut root = std::fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<serde_json::Value>(&raw).ok())
        .unwrap_or_else(|| serde_json::json!({ "systems": {} }));
    if !root.get("systems").map(|v| v.is_object()).unwrap_or(false) {
        root["systems"] = serde_json::json!({});
    }
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    if let Some(slot) = root
        .get_mut("systems")
        .and_then(|v| v.as_object_mut())
        .map(|m| {
            m.entry(platform_code.to_string())
                .or_insert_with(|| serde_json::json!({}))
        })
    {
        if !slot.is_object() {
            *slot = serde_json::json!({});
        }
        if let Some(cookies) = snapshot.get("cookies").filter(|v| v.is_array()) {
            slot["cookies"] = cookies.clone();
        }
        for field in ["localStorage", "sessionStorage"] {
            if let Some(map) = snapshot.get(field).and_then(|v| v.as_object()) {
                if !slot.get(field).map(|v| v.is_object()).unwrap_or(false) {
                    slot[field] = serde_json::json!({});
                }
                if let Some(obj) = slot.get_mut(field).and_then(|v| v.as_object_mut()) {
                    for (k, v) in map {
                        obj.insert(k.clone(), v.clone());
                    }
                }
            }
        }
        slot["savedAt"] = serde_json::Value::Number(now.into());
        slot["source"] = serde_json::Value::String("cloud-pull".to_string());
        if slot.get("cookieDomain").and_then(|v| v.as_str()).is_none() {
            if let Some(p) = STORE_AUTO_OPEN
                .iter()
                .find(|p| p.provider_code == platform_code)
            {
                slot["cookieDomain"] = serde_json::Value::String(platform_domain(p));
            }
        }
    }
    if let Ok(text) = serde_json::to_string_pretty(&root) {
        let tmp = path.with_extension("json.tmp");
        if std::fs::write(&tmp, text).is_ok() {
            if let Ok(meta) = std::fs::metadata(&path) {
                if meta.permissions().readonly() {
                    let mut perms = meta.permissions();
                    perms.set_readonly(false);
                    let _ = std::fs::set_permissions(&path, perms);
                }
            }
            if std::fs::rename(&tmp, &path).is_ok() {
                if let Ok(meta) = std::fs::metadata(&path) {
                    let mut perms = meta.permissions();
                    perms.set_readonly(true);
                    let _ = std::fs::set_permissions(&path, perms);
                }
                let count = root
                    .pointer(&format!("/systems/{}/cookies", platform_code))
                    .and_then(|v| v.as_array())
                    .map(|a| a.len())
                    .unwrap_or(0);
                log::info!(
                    "[store-browser] 平台 {} 已从云端号池拉取最新会话种子: cookies={}",
                    platform_code,
                    count
                );
            } else {
                let _ = std::fs::remove_file(&tmp);
            }
        }
    }
}

/// 在内置浏览器里开(或切到)某个平台的单个标签。
pub async fn open_single_account_tab(
    app: &AppHandle,
    url: &str,
    platform_code: &str,
    title: &str,
) -> Result<(), String> {
    ensure_keepalive(app);
    if let Some(id) = store_tab_id(platform_code) {
        if app
            .get_webview(&crate::embedded_browser::tab_webview_label(id))
            .is_some()
        {
            crate::embedded_browser::activate_tab(app.clone(), id).await;
            return Ok(());
        }
    }
    pull_cloud_seed_before_open(app, platform_code).await;
    let Some((id, _label)) =
        crate::embedded_browser::open_tab_for_url(app.clone(), url.to_string(), Some(title.to_string()))
            .await
    else {
        return Err("在内置浏览器里打开标签失败".to_string());
    };
    if !platform_code.is_empty() {
        remember_store_tab(id, platform_code);
    }
    // 种子注入同上:交给 `on_browser_page_loaded`(等 CoreWebView2 就绪)
    Ok(())
}

/// 内置浏览器关窗前的收尾:会话票转持久 + 回写种子。
///
/// 由 `embedded_browser` 的 `CloseRequested` 钩子调用 —— 必须在 webview 销毁**之前**,
/// 否则 CookieManager 已经没了,续期和回写都会落空。
pub fn flush_store_tabs_on_close(app: &AppHandle) {
    let tabs: Vec<(u64, String)> = {
        let guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
        guard.clone()
    };
    if tabs.is_empty() {
        return;
    }
    let mut kept = 0usize;
    for (id, code) in &tabs {
        let Some(wv) = app.get_webview(&crate::embedded_browser::tab_webview_label(*id)) else {
            continue;
        };
        let Some(p) = STORE_AUTO_OPEN
            .iter()
            .find(|p| p.provider_code == code.as_str())
        else {
            continue;
        };
        let domain = platform_domain(p);
        kept += renew_store_cookies(&wv, false, Some(domain.as_str()));
    }
    let written = dump_store_sessions(app, None, false);
    log::info!(
        "[store-browser] 内置浏览器关窗: {} 枚会话级 Cookie 已转持久, 回写 {} 个平台种子",
        kept,
        written
    );
    // 标签随窗口一起销毁,映射同时清掉(下次启动从零开始,不留僵尸 id)
    STORE_TABS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clear();
    SEEDED_TABS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clear();
}

/// 关闭**某一枚**商店标签之前:续期该平台的会话票 + 回写种子,然后摘掉映射。
///
/// 关窗有 `CloseRequested` 钩子兜底,但单关一个标签(工具条上的 ×)不会触发窗口事件 ——
/// webview 直接被销毁,那一次会话票就来不及转持久。所以关标签前也要走一遍。
pub fn flush_store_tab_before_close(app: &AppHandle, tab_id: u64) {
    let platform = {
        let guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
        guard
            .iter()
            .find(|(i, _)| *i == tab_id)
            .map(|(_, c)| c.clone())
    };
    let Some(code) = platform else {
        return;
    };
    if let Some(p) = STORE_AUTO_OPEN
        .iter()
        .find(|p| p.provider_code == code.as_str())
    {
        if let Some(wv) = app.get_webview(&crate::embedded_browser::tab_webview_label(tab_id)) {
            let domain = platform_domain(p);
            let kept = renew_store_cookies(&wv, false, Some(domain.as_str()));
            let written = dump_store_sessions(app, Some(code.as_str()), false);
            log::info!(
                "[store-browser] 标签 {} 关闭前: {} 枚会话级 Cookie 已转持久, 回写 {} 个平台种子",
                code,
                kept,
                written
            );
        }
    }
    STORE_TABS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .retain(|(i, _)| *i != tab_id);
    SEEDED_TABS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .retain(|i| *i != tab_id);
}

/// 内置浏览器的某个标签**页面加载完成**时调用:把登录态回写种子。
///
/// 为什么不能只靠关窗:实测窗口 `CloseRequested` 阶段子 webview 已经取不到
/// (`get_webview` 返回 None),那时再 dump 会写成 0 个平台 —— 用户「登录完就关窗」
/// 这个最常见动作恰好落空。登录成功后页面必然跳转一次,就在那一刻落盘;
/// 关窗钩子退化成兜底。
pub fn on_browser_page_loaded(app: &AppHandle, tab_id: u64, wv: &tauri::webview::Webview) {
    let platform = {
        let guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
        guard
            .iter()
            .find(|(i, _)| *i == tab_id)
            .map(|(_, c)| c.clone())
    };
    let Some(code) = platform else {
        return;
    };
    if store_tabs_opening() {
        let mut q = PENDING_SEED.lock().unwrap_or_else(|e| e.into_inner());
        if !q.iter().any(|(i, _)| *i == tab_id) {
            q.push((tab_id, code));
        }
        return;
    }
    on_browser_page_loaded_inner(app, tab_id, wv, &code);
}

fn on_browser_page_loaded_inner(
    app: &AppHandle,
    tab_id: u64,
    wv: &tauri::webview::Webview,
    code: &str,
) {
    // Google 的旧票失效/域副本冲突时,登录页会直接变成 CookieMismatch 提示页,
    // 用户连账号登录入口都看不到。仅针对这一个明确错误页清掉该平台失效旧票
    // (保留种子哨兵,避免下轮又把旧票补回来),再回到正常登录入口。
    let current_url = wv.url().map(|u| u.to_string()).unwrap_or_default();
    if current_url.contains("accounts.google.com/CookieMismatch") {
        let first_reset = {
            let mut guard = AUTH_ERROR_RESET_TABS
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            if guard.contains(&tab_id) {
                false
            } else {
                guard.push(tab_id);
                true
            }
        };
        if first_reset {
            if let Some(p) = STORE_AUTO_OPEN
                .iter()
                .find(|p| p.provider_code == code)
            {
                let domain = platform_domain(p);
                if let Ok(list) = wv.jar_cookies() {
                    for c in list {
                        let name = c.name();
                        if name.is_empty() || name == "__ihui_seed_v1" {
                            continue;
                        }
                        let raw_d = c.domain().unwrap_or("").to_string();
                        let d = raw_d.trim_start_matches('.').to_ascii_lowercase();
                        if d.is_empty() || !seed_domain_allowed(&domain, &d) {
                            continue;
                        }
                        let clean = raw_d.trim_start_matches('.');
                        let _ = wv.jar_delete_cookie_domain(c.clone(), &format!(".{clean}"));
                        if name.starts_with("__Host-") {
                            let _ = wv.jar_delete_cookie_domain(c, clean);
                        }
                    }
                }
                {
                    let mut seeded = SEEDED_TABS.lock().unwrap_or_else(|e| e.into_inner());
                    if !seeded.contains(&tab_id) {
                        seeded.push(tab_id);
                    }
                }
                log::warn!(
                    "[store-browser] 标签 {} 命中 Google CookieMismatch,已清掉失效旧票并回到登录入口",
                    code
                );
                let _ = native_webview_navigate(wv, p.login_url);
                return;
            }
        }
    }
    // ① 首次加载完成 ⇒ 注入种子。
    //    为什么不在建标签时注入:child webview 刚 `add_child` 时 CoreWebView2 尚未就绪,
    //    `set_cookie` 会**返回 Ok 但被静默丢弃**(实测 127 枚种子一枚都没落进 profile,
    //    页面全是未登录态)。`on_page_load` 触发时 CookieManager 才真正可用,此时注入
    //    再 reload 一次,首帧就带登录态。
    {
        let first = {
            let mut guard = SEEDED_TABS.lock().unwrap_or_else(|e| e.into_inner());
            if guard.contains(&tab_id) {
                false
            } else {
                guard.push(tab_id);
                true
            }
        };
        if first {
            if let Some(p) = STORE_AUTO_OPEN
                .iter()
                .find(|p| p.provider_code == code)
            {
                if let Some(seed) = load_session_seed(code) {
                    let domain = platform_domain(p);
                    let want = seed
                        .get("cookies")
                        .and_then(|v| v.as_array())
                        .map(|a| a.len())
                        .unwrap_or(0);
                    let before = wv.jar_cookies().map(|c| c.len()).unwrap_or(0);
                    // 只有 profile 里还没有种子哨兵(全新 profile、第一次补种)才允许
                    // 清空重种。一旦哨兵落过就绝不因为页面暂时落在登录页/SSO 页而
                    // 清 Cookie：用户刚扫码登录拿到的新票、或平台刚轮换的新 token
                    // 会被旧快照清掉，表现就是「扫完还是掉」。之后一律只补缺失项。
                    let existing = wv.jar_cookies().unwrap_or_default();
                    let has_sentinel = seed_own_sentinel_present(&existing, &seed);
                    let refresh = seed_needs_refresh(&existing, &seed);
                    if refresh {
                        log::info!(
                            "[store-browser] 标签 {code} 检测到号池种子 savedAt 更新，覆盖旧票重种"
                        );
                    }
                    let overwrite = !has_sentinel || refresh;
                    let (applied, skipped) =
                        seed_native_cookies_with_policy(wv, &domain, &seed, overwrite);
                    let after = wv.jar_cookies().map(|c| c.len()).unwrap_or(0);
                    // 原生只负责 HttpOnly 等 Cookie;localStorage/sessionStorage 与非
                    // HttpOnly 兜底仍走原页面初始化脚本,否则 vivo 这类依赖存储的登录态
                    // 在标签形态下永远恢复不了。
                    let has_js_storage = seed
                        .get("localStorage")
                        .and_then(|v| v.as_object())
                        .map(|m| !m.is_empty())
                        .unwrap_or(false)
                        || seed
                            .get("sessionStorage")
                            .and_then(|v| v.as_object())
                            .map(|m| !m.is_empty())
                            .unwrap_or(false);
                    let seed_script = if overwrite {
                        build_seed_script_overwrite(&seed)
                    } else {
                        build_seed_script(&seed)
                    };
                    let _ = wv.eval(seed_script);
                    // 初始化脚本要赶在每次新文档的页面 JS 之前落 localStorage/sessionStorage；
                    // 先注册再导航回平台入口，SSO 登录页之后的控制台首帧才能带齐存储态。
                    let _ = register_store_storage_init_script(wv, &seed);
                    log::info!(
                        "[store-browser] 标签 {} 就绪后注入 {}/{} 枚(已有 {} 跳过),Cookie 罐 {} -> {}",
                        code,
                        applied,
                        want,
                        skipped,
                        before,
                        after
                    );
                    if applied > 0 || has_js_storage {
                        // 首次无票导航常被 SSO 踢到登录页；补完票必须回到平台控制台
                        // 入口重新过一遍 SSO，而不是 reload 当前登录页（reload 登录页
                        // 永远不会触发已登录跳转，360/华为/小米等会一直停登录页）。
                        std::thread::sleep(Duration::from_millis(150));
                        if native_webview_navigate(wv, p.login_url) {
                            // 已投递原生导航
                        } else if let Ok(u) = tauri::Url::parse(p.login_url) {
                            let _ = wv.navigate(u);
                        } else {
                            let _ = wv.reload();
                        }
                        return;
                    }
                }
            }
            // 首次加载无需再 reload ⇒ 可以直接进入脚本安装阶段
        } else {
            // 注入后的回跳若仍落在登录/营销页（SSO 慢半拍、Google 首跳落
            // google.play/business），给每标签一次重新回平台入口的机会。
            let page_url = wv.url().map(|u| u.to_string()).unwrap_or_default();
            if url_looks_logged_out(&page_url) {
                let retry = {
                    let mut guard = POST_SEED_RETRY.lock().unwrap_or_else(|e| e.into_inner());
                    if guard.contains(&tab_id) {
                        false
                    } else {
                        guard.push(tab_id);
                        true
                    }
                };
                if retry {
                    if let Some(p) = STORE_AUTO_OPEN.iter().find(|p| p.provider_code == code) {
                        // 上一跳已经证实落在未登录页：profile 里的票可能被登录页下发的匿名
                        // 会话顶掉了，此时仅靠「只补缺」会永远绕过种子继续停在登录页。
                        // 用号池种子覆盖重种一次再回入口——若回落前 Cookie 轮换导致种子已失效，
                        // 下面的 POST_SEED_RETRY 只允许一次，不会死循环。
                        if let Some(seed) = load_session_seed(code) {
                            let domain = platform_domain(p);
                            let (applied, _skipped) =
                                seed_native_cookies_with_policy(wv, &domain, &seed, true);
                            let _ = wv.eval(build_seed_script_overwrite(&seed));
                            let _ = register_store_storage_init_script(wv, &seed);
                            log::info!(
                                "[store-browser] 标签 {} 落在未登录页，按号池种子覆盖重种 {}/{} 后回跳入口重试一次: {}",
                                code,
                                applied,
                                seed.get("cookies").and_then(|v| v.as_array()).map(|a| a.len()).unwrap_or(0),
                                page_url
                            );
                        } else {
                            log::info!(
                                "[store-browser] 标签 {} 仍在未登录页，回跳入口重试一次: {}",
                                code,
                                page_url
                            );
                        }
                        let _ = native_webview_navigate(wv, p.login_url);
                        return;
                    }
                }
            }
        }
    }
    // ①.5 每个页面加载后都装一次页面探针/保活脚本(脚本自带幂等哨兵)。标签形态此前
    // 只注 Cookie 不装脚本,10 分钟心跳只能改本地过期时间,从未真正向平台发过保活请求;
    // 服务器侧会话过期后,本地票再"长期有效"也会被一脚踢回登录页。
    if let Some(script) = store_page_script_for(code) {
        let _ = wv.eval(script);
    }
    // ② 页面加载阶段不再回写种子：SPA 控制台掉线后会在原 URL 先渲染匿名登录页 /
    //    空白骨架，页面动画和脚本还没跑完，这时抓 Cookie 等于把匿名票覆盖掉好种子。
    //    登录后回写统一交给 keepalive 轮次：它先跑页面探针、核验页面内容，确认存活
    //    才续期并落盘；扫码成功也最迟下一轮（≤60 秒）自动入库。
    mark_store_tab_seeded(tab_id);
}

/// 进程内只启动一次:每 10 分钟对**已打开**的账号窗口做一次同源静默 GET。
/// 不新开窗口、不导航、不读写页面内容;关掉窗口即自然停止请求。
fn keepalive_now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn keepalive_beat() {
    KEEPALIVE_LAST_BEAT.store(keepalive_now_secs(), Ordering::SeqCst);
}

/// 带心跳的长睡眠:休眠期间每秒刷新心跳，看门狗不会把正常等待误判为卡死。
fn keepalive_paced_sleep(secs: u64) {
    for _ in 0..secs {
        keepalive_beat();
        std::thread::sleep(Duration::from_secs(1));
    }
    keepalive_beat();
}

/// 进程内只启动一次:每 10 分钟对**已打开**的账号窗口做一次同源静默 GET。
/// 不新开窗口、不导航、不读写页面内容;关掉窗口即自然停止请求。
/// 内置看门狗:任一轮超过 180 秒无心跳即判定线程被某个卡死标签拖住，
/// 自动重启保活线程(最多 3 次)，避免"保活线程自己卡死后再也没人续期"。
fn ensure_keepalive(app: &AppHandle) {
    if KEEPALIVE_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    keepalive_beat();
    let app_worker = app.clone();
    std::thread::spawn(move || keepalive_worker_loop(app_worker));
    if KEEPALIVE_WATCHDOG.swap(true, Ordering::SeqCst) {
        return;
    }
    let app_wd = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(60));
        let last = KEEPALIVE_LAST_BEAT.load(Ordering::SeqCst);
        if last == 0 {
            continue;
        }
        let now = keepalive_now_secs();
        if now.saturating_sub(last) <= 180 {
            continue;
        }
        let attempt = KEEPALIVE_RECOVERIES.fetch_add(1, Ordering::SeqCst) + 1;
        if attempt > 3 {
            log::error!("[store-browser] 保活线程无心跳且已达自动重启上限(3 次)，停止自动重启");
            continue;
        }
        log::warn!(
            "[store-browser] 保活线程 {}s 无心跳，判定卡死，第 {} 次自动重启",
            now.saturating_sub(last),
            attempt
        );
        KEEPALIVE_STARTED.store(false, Ordering::SeqCst);
        keepalive_beat();
        ensure_keepalive(&app_wd);
    });
}

/// APKPure 掉线自动重登 · Google 授权页可信点击驱动(2026-12-30)。
///
/// APKPure 登录页的「使用 Google 账号登录」按钮由页面脚本合成点击即可弹出 Google 授权页
/// (豆包内置浏览器实测可弹)。但 Google 账号选择行不认脚本合成事件(实测 mousedown/mouseup/
/// click、PointerEvent、内层 div[role=link] 派发全都不跳转,页面一直「正在加载」),必须由
/// 浏览器内核发可信输入——复用已有的 CDP 鼠标点击 `embedded_browser_agent_tools::cdp_mouse_click`
/// (与 AI 真鼠键操作同一套 `Input.dispatchMouseEvent`)。Google 授权页在桌面端会被 dock 的
/// window.open 垫片开成一个新标签,不在 STORE_TABS 里,所以这里按 dock 标签 URL 快照找它,
/// 量出目标元素视口中心坐标后点击。
static APKPURE_RELOGIN_DRIVER_RUNNING: AtomicBool = AtomicBool::new(false);

/// 在 Google 授权页找「可点目标」并返回视口中心坐标(CSS 像素,与 CDP 输入同一坐标系):
/// ① 账号选择页里文本含 ok502319984@gmail.com 的可见节点;② 同意/继续按钮。
const GOOGLE_RELOGIN_HIT_JS: &str = r#"(function(){
  try {
    var EMAIL = "ok502319984@gmail.com";
    function textOf(el){ return String((el && (el.innerText || el.textContent || el.getAttribute("aria-label"))) || ""); }
    function center(el){
      var r = el.getBoundingClientRect();
      if (!r || r.width <= 0 || r.height <= 0) return null;
      if (r.bottom < 0 || r.right < 0 || r.top > window.innerHeight || r.left > window.innerWidth) return null;
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (!(x > 0 && y > 0)) return null;
      return { x: x, y: y };
    }
    var nodes = document.querySelectorAll('a, li, div[role="link"], div[role="button"], button, span[role="button"]');
    for (var i = 0; i < nodes.length; i++) {
      if (textOf(nodes[i]).indexOf(EMAIL) >= 0 && nodes[i].offsetParent !== null) {
        var c = center(nodes[i]);
        if (c) return { kind: "account", x: c.x, y: c.y };
      }
    }
    for (var j = 0; j < nodes.length; j++) {
      var t = textOf(nodes[j]).trim();
      if ((t === "继续" || t === "允许" || t === "确认" || t === "Continue" || t === "Allow") && nodes[j].offsetParent !== null) {
        var c2 = center(nodes[j]);
        if (c2) return { kind: "consent", x: c2.x, y: c2.y };
      }
    }
    return { kind: "none" };
  } catch (e) { return { kind: "error" }; }
})()"#;

/// Google 授权页「脚本点击」:直接由页面脚本点账号行 / 同意按钮。
///
/// 2026-12-30 二改:上一版用 cdp_mouse_click(进程内 CallDevToolsProtocolMethod 发
/// Input.dispatchMouseEvent)实测每次都 5 秒超时(隐藏窗口/去诊断口都复现),而用
/// 同一页面脚本 `el.click()` 点账号行(取文本含邮箱的最后一个可见节点,点它里面的
/// [role=button] 或它自己)能正常跳到同意页、同意页也会自动放行——所以改回脚本点击。
/// 返回 { kind: "account" | "consent" | "none" | "error" }。
const GOOGLE_RELOGIN_CLICK_JS: &str = r#"(function(){
  try {
    var EMAIL = "ok502319984@gmail.com";
    function textOf(el){ return String((el && (el.innerText || el.textContent || el.getAttribute("aria-label"))) || ""); }
    var els = document.querySelectorAll('[role="button"], li, div');
    var hit = null;
    for (var i = 0; i < els.length; i++) {
      if (els[i].offsetParent !== null && textOf(els[i]).indexOf(EMAIL) >= 0) hit = els[i];
    }
    if (hit) {
      var btn = hit.querySelector('[role="button"]') || hit;
      try { btn.click(); } catch (e) {}
      if (btn !== hit) { try { hit.click(); } catch (e2) {} }
      return { kind: "account" };
    }
    var nodes = document.querySelectorAll('button, a, div[role="button"], span[role="button"]');
    for (var j = 0; j < nodes.length; j++) {
      var t = textOf(nodes[j]).trim();
      if ((t === "继续" || t === "允许" || t === "确认" || t === "Continue" || t === "Allow") && nodes[j].offsetParent !== null) {
        try { nodes[j].click(); } catch (e3) {}
        return { kind: "consent" };
      }
    }
    return { kind: "none" };
  } catch (e) { return { kind: "error" }; }
})()"#;

/// gsi/transform 页面上「拿凭证」:Google 在账号&同意之后把签好的一次性 ID 凭证(JWT)
/// 放在页内联脚本 gis.provider.transform.bootstrap('base64...') 里(bootstrap 解码后
/// 含 eyJ... 的 JWT 串)。GSI SDK 本该把它 postMessage 回 opener 页面,但 WebView2 里
/// 弹窗是独立 dock 标签,SDK 在跨域 iframe 里注册的监听收不到宿主转发的 message,
/// 所以直接在 transform 标签里把 JWT 抠出来,再回到 APKPure 页面上下文里调它的登录接口。
const GS_TRANSFORM_JWT_JS: &str = r#"(function(){
  try {
    var ss = document.scripts;
    for (var i = 0; i < ss.length; i++) {
      var t = (!ss[i].src) && (ss[i].textContent || "");
      if (!t) continue;
      var m = /bootstrap\('([^']+)'\)/.exec(t);
      if (!m) continue;
      var bin = atob(m[1]);
      var j = /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.exec(bin);
      if (j) return { jwt: j[0] };
    }
    return { jwt: "" };
  } catch (e) { return { jwt: "", err: String(e) }; }
})()"#;

/// 在 APKPure 页面上下文里(带站点 Cookie)同步调 /auth/v3/google 建立登录会话。
/// __JWT__ 由调用方替换成 JSON 字符串字面量。
const APKPURE_GOOGLE_AUTH_JS: &str = r#"(function(){
  try {
    var x = new XMLHttpRequest();
    x.open("POST", "https://i.apkpure.com/auth/v3/google", false);
    x.withCredentials = true;
    x.setRequestHeader("Content-Type", "application/json");
    x.send(JSON.stringify({ credential: __JWT__, select_by: "auto" }));
    var b = x.responseText || "";
    // 实测 200 的响应体字面不一定是 "is_user_login":true(2026-12-30 06:23 已成功设置会话但被判 false)，
    // 放宽为: 200 且没有明确 false/error 就算成功;真伪由随后 reload 的 console 页兜底。
    var ok = x.status === 200 && (b.indexOf('"is_user_login":false') < 0 && !/error/i.test(b) || b.indexOf('"is_user_login":true') >= 0);
    return { status: x.status, ok: ok, snip: b.slice(0, 240) };
  } catch (e) { return { status: 0, ok: false, err: String(e) }; }
})()"#;

/// 起一个最多跑 4 分钟的重登驱动:轮询 dock 标签,对 Google 授权页发页面脚本点击。
fn spawn_apkpure_relogin_driver(app: AppHandle) {
    if APKPURE_RELOGIN_DRIVER_RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        log::info!("[store-browser] apkpure 重登: 驱动启动");
        let start = std::time::Instant::now();
        let mut last_key = String::new();
        let mut last_at: Option<std::time::Instant> = None;
        let mut clicks = 0u32;
        let mut last_jwt_done = String::new();
        let mut iters = 0u32;
        loop {
            tokio::time::sleep(Duration::from_millis(1500)).await;
            iters += 1;
            if start.elapsed() > Duration::from_secs(240) {
                break;
            }
            let tabs_now = crate::embedded_browser_dock::tab_urls(&app);
            let tab_total = tabs_now.len();
            // 重新武装页面脚本:重种回跳/登录页重载会把页面里的脚本清掉(window 标记丢失),
            // 此时虽然 URL 带 __ihui_relogin=1 却没人去点 Google 登录——每轮补装一次(幂等)。
            // 优先对登录页(重登动作发生在它身上);列表里同时有 console 标签时别选错成 console。
            if let Some((aid, aurl)) = tabs_now
                .iter()
                .find(|(_, u)| u.contains("apkpure.com/login"))
                .or_else(|| tabs_now.iter().find(|(_, u)| u.contains("apkpure.com")))
                .cloned()
            {
                if let Some(awv) =
                    app.get_webview(&crate::embedded_browser_dock::webview_label(aid))
                {
                    // 重种回跳入口(console/profile)302 到登录页后标记 __ihui_relogin=1 可能丢失,
                    // 页面脚本只在带标记的 URL 上生效——这里补一次带标记的导航(不会再触发重种)。
                    if aurl.contains("apkpure.com/login") && !aurl.contains("__ihui_relogin=1") {
                        let _ = native_webview_eval_bounded(
                            &awv,
                            "try{location.href='https://apkpure.com/login?dev_next=%2F&hl=en&__ihui_relogin=1';}catch(e){}",
                            Duration::from_secs(2),
                        );
                    } else if let Some(script) = store_page_script_for("apkpure") {
                        let js = format!(
                            "if(!window.__ihuiStoreKeepaliveInstalled){{ {} }}",
                            script
                        );
                        let _ = native_webview_eval_bounded(&awv, &js, Duration::from_secs(2));
                    }
                }
            }
            // 优先非 transform 的授权页(账号选择/同意);只剩 transform 时取 id 最大(最新)的那个:
            // 旧会话遗留的 transform 标签 bootstrap 已变成占位空串(取不到 JWT),别被它挡住。
            let google_tab = tabs_now
                .into_iter()
                .filter(|(_, u)| {
                    let u = u.as_str();
                    u.contains("accounts.google.com") || u.contains("google.com/o/oauth2")
                })
                .collect::<Vec<_>>();
            let google_tab = google_tab
                .iter()
                .find(|(_, u)| !u.contains("gsi/transform"))
                .cloned()
                .or_else(|| {
                    google_tab
                        .iter()
                        .filter(|(_, u)| u.contains("gsi/transform"))
                        .max_by_key(|(id, _)| *id)
                        .cloned()
                });
            let Some((tab_id, gurl)) = google_tab else {
                if iters % 10 == 0 {
                    log::info!(
                        "[store-browser] apkpure 重登驱动: 暂无 Google 授权页标签(dock 标签数={})",
                        tab_total
                    );
                }
                continue;
            };
            if iters % 6 == 0 {
                log::info!(
                    "[store-browser] apkpure 重登驱动: 轮询 tab={} url={}",
                    tab_id,
                    gurl.chars().take(70).collect::<String>()
                );
            }
            let Some(wv) =
                app.get_webview(&crate::embedded_browser_dock::webview_label(tab_id))
            else {
                continue;
            };
            // 账号/同意流程走完、到 gsi/transform 时:取 JWT → 回 APKPure 页面调登录接口。
            if gurl.contains("gsi/transform") {
                let wv_jwt = wv.clone();
                let res = tauri::async_runtime::spawn_blocking(move || {
                    native_webview_eval_json_sync(
                        &wv_jwt,
                        GS_TRANSFORM_JWT_JS,
                        Duration::from_millis(1500),
                    )
                })
                .await
                .ok()
                .flatten();
                let jwt = res
                    .as_ref()
                    .and_then(|v| v.get("jwt").and_then(|x| x.as_str()).map(|s| s.to_string()))
                    .unwrap_or_default();
                if jwt.len() < 100 || jwt == last_jwt_done {
                    if iters % 4 == 0 {
                        log::info!(
                            "[store-browser] apkpure 重登: transform 取凭证 长度={} (res_none={})",
                            jwt.chars().count(),
                            res.is_none()
                        );
                    }
                    continue;
                }
                // 只有换会话成功才把这串 JWT 记为已消费;失败(如代理闪断 status=0)下一轮继续重试,
                // 免得首次失败后凭证白白过期。
                let Some((atab, aurl)) = crate::embedded_browser_dock::tab_urls(&app)
                    .into_iter()
                    .find(|(id, u)| *id != tab_id && u.contains("apkpure.com"))
                else {
                    log::info!("[store-browser] apkpure 重登: 没找到 apkpure 页面标签可换会话");
                    continue;
                };
                let Some(awv) =
                    app.get_webview(&crate::embedded_browser_dock::webview_label(atab))
                else {
                    log::info!("[store-browser] apkpure 重登: apkpure 标签 {} 拿不到 webview", atab);
                    continue;
                };
                let js = APKPURE_GOOGLE_AUTH_JS.replace(
                    "__JWT__",
                    &serde_json::to_string(&jwt).unwrap_or_else(|_| "\"\"".to_string()),
                );
                let awv_eval = awv.clone();
                let out = tauri::async_runtime::spawn_blocking(move || {
                    native_webview_eval_json_sync(&awv_eval, &js, Duration::from_millis(4000))
                })
                .await
                .ok()
                .flatten();
                let ok = out.as_ref().and_then(|v| v.get("ok")).and_then(|v| v.as_bool()).unwrap_or(false);
                let status = out.as_ref().and_then(|v| v.get("status")).and_then(|v| v.as_i64()).unwrap_or(0);
                let err = out
                    .as_ref()
                    .and_then(|v| v.get("err").and_then(|e| e.as_str()).map(|s| s.to_string()))
                    .unwrap_or_default();
                let snip = out
                    .as_ref()
                    .and_then(|v| v.get("snip").and_then(|e| e.as_str()).map(|s| s.to_string()))
                    .unwrap_or_default();
                log::info!(
                    "[store-browser] apkpure 重登: transform 凭证换会话 status={} ok={} err={} snip={} tab={}",
                    status,
                    ok,
                    err,
                    snip.replace('\n', " "),
                    aurl.chars().take(80).collect::<String>()
                );
                if ok {
                    last_jwt_done = jwt.clone();
                    clicks += 1;
                    let _ = awv.eval("location.href = 'https://developer.apkpure.com/console/profile'");
                    log::info!(
                        "[store-browser] apkpure 重登: 凭证已换到登录态，回开发者后台(第 {} 次)",
                        clicks
                    );
                }
                continue;
            }
            let wv_eval = wv.clone();
            let hit = tauri::async_runtime::spawn_blocking(move || {
                native_webview_eval_json_sync(
                    &wv_eval,
                    GOOGLE_RELOGIN_CLICK_JS,
                    Duration::from_millis(1500),
                )
            })
            .await
            .ok()
            .flatten();
            let Some(hit) = hit else { continue; };
            let kind = hit.get("kind").and_then(|v| v.as_str()).unwrap_or("");
            if kind != "account" && kind != "consent" {
                continue;
            }
            // 同一目标 3 秒内只点一次:页面还没跳转时不连点
            if last_at.map(|t| t.elapsed() < Duration::from_secs(3)).unwrap_or(false)
                && kind == last_key
            {
                continue;
            }
            last_key = kind.to_string();
            last_at = Some(std::time::Instant::now());
            clicks += 1;
            log::info!(
                "[store-browser] apkpure 重登: Google 授权页脚本点击 kind={}(第 {} 次)",
                kind,
                clicks
            );
        }
        APKPURE_RELOGIN_DRIVER_RUNNING.store(false, Ordering::SeqCst);
    });
}

fn keepalive_worker_loop(app: AppHandle) {
        // 启动/扫码登录后 60 秒先跑首轮(把刚拿到的会话票立刻转持久并回写),
        // 之后每 10 分钟一轮,避免用户刚登录完还没等到首轮就关窗丢票。
        let mut first_round = true;
        loop {
            keepalive_paced_sleep(if first_round { 60 } else { KEEPALIVE_INTERVAL.as_secs() });
            first_round = false;
            keepalive_beat();
            // 19 个后台标签逐个建宿位+预种+首航可能超过 60 秒；首轮保活必须等所有
            // 标签开完、首航种子 worker 收尾后再开始，否则会和正在首航的标签并发抢
            // 主线程，拖慢建标签甚至把首航导航饿死。
            // 最多等 60 秒让建标签/首航补种收尾；万一某个标签或被风控页卡住，
            // 绝不能无限等下去（实测重启后曾因此整轮保活永不启动）。
            let wait_start = std::time::Instant::now();
            while (store_tabs_opening() || PENDING_SEED_WORKER.load(Ordering::SeqCst))
                && wait_start.elapsed() < Duration::from_secs(60)
            {
                std::thread::sleep(Duration::from_millis(500));
                keepalive_beat();
            }
            if store_tabs_opening() || PENDING_SEED_WORKER.load(Ordering::SeqCst) {
                log::warn!(
                    "[store-browser] 首航等待超过 60s(opening={} seed_worker={})，跳过等待直接开始本轮保活",
                    store_tabs_opening(),
                    PENDING_SEED_WORKER.load(Ordering::SeqCst)
                );
            }
            keepalive_paced_sleep(2);
        STORE_SESSION_STATE
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        // ① 内置浏览器里的商店标签(默认形态):同一份续期逻辑作用到子 webview 上。
        //    标签与主窗**不共享** profile(内置浏览器走 `builtin-browser-profile`),
        //    但仍要按平台域过滤 —— 别把同 profile 里本站会话票也改成 30 天。
        let tabs: Vec<(u64, String)> = {
            let guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
            guard.clone()
        };
        for (id, code) in tabs {
            keepalive_beat();
            let Some(wv) = app.get_webview(&crate::embedded_browser::tab_webview_label(id)) else {
                // 标签已被用户关掉 ⇒ 摘掉映射,生命周期在这里自然收敛
                let mut guard = STORE_TABS.lock().unwrap_or_else(|e| e.into_inner());
                guard.retain(|(i, _)| *i != id);
                continue;
            };
            let domain = STORE_AUTO_OPEN
                .iter()
                .find(|p| p.provider_code == code.as_str())
                .map(platform_domain)
                .unwrap_or_default();
            if domain.is_empty() {
                continue;
            }
            // 先让页面里已安装的保活探针重放平台自己的同源心跳/会话接口,再做本地票续期。
            // 只续 Cookie 过期时间而不发请求只是「本地假保活」,服务端会话照样过期。
            let keepalive_js = store_page_script_for(&code)
                .map(|script| format!(
                    "if (!window.__ihuiStoreKeepaliveInstalled) {{ {} }}\nwindow.__ihuiStoreKeepalive && window.__ihuiStoreKeepalive();",
                    script
                ))
                .unwrap_or_else(|| {
                    "window.__ihuiStoreKeepalive && window.__ihuiStoreKeepalive();".to_string()
                });
            let _ = native_webview_eval_bounded(&wv, &keepalive_js, Duration::from_secs(4));
            // 全平台统一：等页面内真实保活探针拿回结果，并核对页面内容，确认服务端
            // 会话还活着才允许本地续期/回写。SPA 控制台掉线后会先在原 URL 渲染匿名
            // 登录表单，如果只看 URL 就续期+回写，会把匿名票覆盖进已保存的有效种子。
            let mut probe_state = String::new();
            let mut probe_lost = false;
            let (tries, step_ms) = if code == "wechat-mp" {
                (60u32, 300u64)
            } else {
                (150u32, 100u64)
            };
            for _ in 0..tries {
                std::thread::sleep(Duration::from_millis(step_ms));
                keepalive_beat();
                if let Ok(u) = wv.url() {
                    if url_looks_logged_out(u.as_str()) {
                        probe_lost = true;
                        probe_state = "lost".to_string();
                        break;
                    }
                }
                if let Some((state, lost)) = wechat_mp_probe_status(&wv) {
                    if !state.is_empty() && state != "pending" {
                        probe_state = state;
                        probe_lost = lost;
                        break;
                    }
                }
            }
            // 魅族以账号状态接口探针为准，页面隐藏模板文案不参与掉线判定。
            let page_lost = if code == "meizu" { false } else { webview_page_logged_out(&wv, &code) };
            if probe_lost || page_lost {
                if code == "apkpure" {
                    // APKPure 掉线自动重登(2026-12-30):导航到带标记的登录页,由页面脚本
                    // 自动点 Google 登录/选账号;已在登录页(带标记)时不反复导航。
                    let on_relogin_page = wv
                        .url()
                        .map(|u| u.as_str().contains("__ihui_relogin=1"))
                        .unwrap_or(false);
                    if !on_relogin_page {
                        // 用页面脚本导航(与探针同一通道,后台标签也稳):CoreWebView2.Navigate
                        // 在后台停靠标签上实测会交付成功但页面纹丝不动。
                        let nav_ok = native_webview_eval_bounded(
                            &wv,
                            "try{location.href='https://apkpure.com/login?dev_next=%2F&hl=en&__ihui_relogin=1';}catch(e){}",
                            Duration::from_secs(2),
                        );
                        log::info!(
                            "[store-browser] apkpure 已掉线，自动打开登录页尝试重新登录(nav_ok={})",
                            nav_ok
                        );
                    }
                    // 同时起 Google 授权页可信点击驱动:dock 把 Google 弹窗开成新标签后,
                    // 由 CDP 真鼠键点账号行/继续按钮(合成点击在 Google 页无效)。
                    spawn_apkpure_relogin_driver(app.clone());
                }
                let _ = native_webview_eval_bounded(
                    &wv,
                    "window.__ihuiStoreSessionLost = true;",
                    Duration::from_secs(1),
                );
                log::warn!(
                    "[store-browser] 标签 {} 已掉登录（页面/接口判定），跳过本轮续期与回写，保留上次有效种子",
                    code
                );
                mark_store_session_state(&code, -1);
                keepalive_paced_sleep(3);
                continue;
            }
            if probe_state != "alive" {
                // 没确认存活(含探针超时)时先按未登录态处理，避免本轮收尾的
                // dump_store_sessions 又把旧 Cookie 当有效登录态回写。
                let _ = native_webview_eval_bounded(
                    &wv,
                    "window.__ihuiStoreSessionLost = true;",
                    Duration::from_secs(1),
                );
                log::warn!(
                    "[store-browser] 标签 {} 保活校验未确认(state={})，本轮跳过续期与回写",
                    code,
                    if probe_state.is_empty() { "pending" } else { probe_state.as_str() }
                );
                mark_store_session_state(&code, -1);
                keepalive_paced_sleep(3);
                continue;
            }
            mark_store_session_state(&code, 1);
            let renewed = renew_store_cookies(&wv, true, Some(domain.as_str()));
            if renewed > 0 {
                log::info!("[store-browser] 标签 {} 续期 {} 枚 Cookie", code, renewed);
            }
            // 错峰 3 秒,避免多个账号同时请求形成机器特征
            keepalive_paced_sleep(3);
        }
        // ② 旧形态(`IHUI_STORE_WINDOW_MODE=1`):每账号独立窗口
        for (label, win) in app.webview_windows() {
            keepalive_beat();
            if !label.starts_with(STORE_WINDOW_PREFIX) {
                continue;
            }
            // 优先重放页面自己识别出的高频心跳 GET(带捕获到的请求头);没识别到则回退站点根
            let _ = win.eval("window.__ihuiStoreKeepalive && window.__ihuiStoreKeepalive()");
            // 顺手把会话票续成持久:服务端不一定每次响应都重发 Set-Cookie,光靠它滑动,
            // 过期时间迟早走到头;这里每轮把「会话级 + 剩余不足 7 天」的票续回一年。
            let renewed = renew_store_cookies(&win, true, None);
            if renewed > 0 {
                log::info!("[store-browser] {} 续期 {} 枚 Cookie", label, renewed);
            }
            // 错峰 3 秒,避免多个账号同时请求形成机器特征
            keepalive_paced_sleep(3);
        }
        // 每轮心跳后把各账号窗口的 Cookie 回写本机密钥库种子:登录一次后即自动备份,
        // 换机/重装时把种子带回即可复原登录态(只写密钥目录,不进仓、不打日志值)。
        let written = dump_store_sessions(&app, None, true);
        if written > 0 {
            log::info!("[store-browser] 已回写 {} 个平台的登录态种子", written);
        }
        keepalive_beat();
        }
}

/// 应用上架平台:每次启动自动打开的清单(与 packages/shared/src/constants/store-platforms.ts 对齐)。
///
/// 桌面端无 HTTP client,这里只保留「启动自动打开」所必需的最小字段;
/// 完整展示名/登录 URL/API 主机/保活入口仍以 TS 注册表为单一源。
struct AutoOpenPlatform {
    provider_code: &'static str,
    login_url: &'static str,
    default_uid: &'static str,
    label: &'static str,
    api_hosts: &'static [&'static str],
    keepalive_hint: &'static str,
}

const STORE_AUTO_OPEN: &[AutoOpenPlatform] = &[
    AutoOpenPlatform {
        provider_code: "huawei-agc",
        login_url: "https://developer.huawei.com/consumer/cn/console",
        default_uid: "186******08",
        label: "华为AGC",
        api_hosts: &["developer.huawei.com", "svc-drcn.developer.huawei.com"],
        keepalive_hint: "/consumer/cn/consoleIframe/api/credentials/0",
    },
    AutoOpenPlatform {
        provider_code: "oppo-store",
        login_url: "https://open.oppomobile.com/new/ecological/app",
        default_uid: "1267328360",
        label: "OPPO开放平台",
        api_hosts: &["open.oppomobile.com"],
        keepalive_hint: "/user/index/check-login.json",
    },
    AutoOpenPlatform {
        provider_code: "vivo-store",
        login_url: "https://dev.vivo.com.cn/manageCenter",
        default_uid: "iHui_Inf",
        label: "vivo开放平台",
        api_hosts: &["dev.vivo.com.cn"],
        keepalive_hint: "/webapi/user/info",
    },
    AutoOpenPlatform {
        provider_code: "xiaomi-store",
        login_url: "https://dev.mi.com/xiaomihyperos/console/app-manage/mobile",
        default_uid: "851635970",
        label: "小米开放平台",
        api_hosts: &["dev.mi.com"],
        keepalive_hint: "/xiaomihyperos",
    },
    AutoOpenPlatform {
        provider_code: "honor-store",
        login_url: "https://developer.honor.com/cn/manageCenter/overview",
        default_uid: "李春川",
        label: "荣耀开发者平台",
        api_hosts: &["developer.honor.com", "auth-drcn.developer.honor.com", "apigw.yun.hihonor.com"],
        keepalive_hint: "/portal/app/getAppList",
    },
    AutoOpenPlatform {
        provider_code: "yyb-store",
        login_url: "https://app.open.qq.com/",
        default_uid: "7350840021430848512",
        label: "腾讯应用宝",
        api_hosts: &["app.open.qq.com"],
        keepalive_hint: "/api/org/user/staffs",
    },
    AutoOpenPlatform {
        provider_code: "google-play",
        login_url: "https://play.google.com/console",
        default_uid: "ok502319984@gmail.com",
        label: "Google Play",
        api_hosts: &[
            "play.google.com",
            "playconsoleplatform-pa.clients6.google.com",
            "playconsoleapps-pa.clients6.google.com",
        ],
        keepalive_hint: "/console/developers",
    },
    AutoOpenPlatform {
        provider_code: "apkpure",
        login_url: "https://developer.apkpure.com/console/profile",
        default_uid: "ok502319984@gmail.com",
        label: "APKPure",
        api_hosts: &["developer.apkpure.com", "apkpure.com"],
        keepalive_hint: "/console/profile",
    },
    AutoOpenPlatform {
        provider_code: "360-store",
        login_url: "https://dev.360.cn/mod3/mobile/listnew",
        default_uid: "360U1338832782",
        label: "360移动开放平台",
        api_hosts: &["dev.360.cn"],
        keepalive_hint: "/mod3/mobile/listnew",
    },
    AutoOpenPlatform {
        provider_code: "ali-store",
        login_url: "https://aliapp-open.9game.cn/app/mng/index",
        default_uid: "426208071",
        label: "阿里应用分发",
        api_hosts: &["aliapp-open.9game.cn", "open.9game.cn", "9game.cn"],
        keepalive_hint: "/app/mng/index",
    },
    AutoOpenPlatform {
        provider_code: "meizu",
        login_url: "https://open.flyme.cn/",
        default_uid: "180338120",
        label: "魅族开放平台",
        api_hosts: &["open.flyme.cn", "developer.meizu.com"],
        keepalive_hint: "/",
    },
    AutoOpenPlatform {
        provider_code: "samsung",
        login_url: "https://seller.samsungapps.com/",
        default_uid: "355bd01e-f0a1-42aa-bcac-5cb5da1dfe68",
        label: "三星 Galaxy Store",
        api_hosts: &["seller.samsungapps.com", "devapi.samsungapps.com"],
        keepalive_hint: "/member/getSellerDetail.as",
    },
    AutoOpenPlatform {
        provider_code: "wechat-mp",
        login_url: "https://mp.weixin.qq.com/",
        default_uid: "wx27028e276ffdbc5d",
        label: "微信公众平台",
        api_hosts: &["mp.weixin.qq.com"],
        keepalive_hint: "/",
    },
    AutoOpenPlatform {
        provider_code: "alipay-open",
        login_url: "https://open.alipay.com/develop/manage",
        default_uid: "2021006179680080",
        label: "支付宝开放平台",
        api_hosts: &["open.alipay.com", "auth.alipay.com"],
        keepalive_hint: "/develop/manage",
    },
    AutoOpenPlatform {
        provider_code: "douyin-open",
        login_url: "https://developer.open-douyin.com/console",
        default_uid: "李春川",
        label: "抖音开放平台",
        api_hosts: &["developer.open-douyin.com"],
        keepalive_hint: "/console",
    },
    AutoOpenPlatform {
        provider_code: "baidu-miniapp",
        login_url: "https://smartprogram.baidu.com/developer/applist.html",
        default_uid: "李春川",
        label: "百度智能小程序",
        api_hosts: &["smartprogram.baidu.com"],
        keepalive_hint: "/developer/applist.html",
    },
    AutoOpenPlatform {
        provider_code: "kuaishou-open",
        login_url: "https://open.kuaishou.com/",
        default_uid: "李春川",
        label: "快手开放平台",
        api_hosts: &["open.kuaishou.com"],
        keepalive_hint: "/",
    },
    AutoOpenPlatform {
        provider_code: "app-store-connect",
        login_url: "https://appstoreconnect.apple.com/",
        default_uid: "李春川",
        label: "App Store Connect",
        api_hosts: &["appstoreconnect.apple.com"],
        keepalive_hint: "/apps",
    },
    AutoOpenPlatform {
        provider_code: "chrome-web-store",
        login_url: "https://chrome.google.com/webstore/devconsole",
        default_uid: "ok502319984@gmail.com",
        label: "Chrome 应用商店",
        api_hosts: &["chrome.google.com", "chromewebstore.google.com"],
        keepalive_hint: "/webstore/devconsole",
    },
];

/// 把页面探针/保活脚本渲染成可注入任一 store 标签的 JS(不依赖旧独立窗的初始化脚本)。
fn render_store_page_script(hosts: &[String], hint: &str) -> String {
    let hosts_json = serde_json::to_string(hosts).unwrap_or_else(|_| "[]".to_string());
    let hint_json = serde_json::to_string(hint).unwrap_or_else(|_| "\"\"".to_string());
    STORE_PAGE_SCRIPT
        .replace("__IHUI_API_HOSTS__", &hosts_json)
        .replace("__IHUI_KEEPALIVE_HINT__", &hint_json)
}

/// 取某平台在 `STORE_AUTO_OPEN` 里的保活配置,渲染成页面脚本。
fn store_page_script_for(provider_code: &str) -> Option<String> {
    let p = STORE_AUTO_OPEN
        .iter()
        .find(|p| p.provider_code == provider_code)?;
    let hosts: Vec<String> = p.api_hosts.iter().map(|h| (*h).to_string()).collect();
    Some(render_store_page_script(&hosts, p.keepalive_hint))
}

/// 组装账号窗口的页面脚本:在 STORE_PAGE_SCRIPT 前注入登录态种子(若本机密钥库有该平台种子)。
///
/// 种子只能用于该平台自己的域,否则拒绝打开(防 XSS 远程页借命令把 Cookie 注入任意站点)。
/// `platform_code` 为空时只返回基础页面脚本(无种子)。
fn build_store_page_script(
    parsed: &tauri::Url,
    platform_code: &str,
    hosts: Vec<String>,
    hint: String,
) -> Result<String, String> {
    let mut page_script = render_store_page_script(&hosts, &hint);
    if !platform_code.is_empty() {
        if let Some(seed) = load_session_seed(platform_code) {
            // 种子只能用于该平台自己的域:防止被 XSS 的线上页借命令把 Cookie 注入任意站点
            let domain = seed
                .get("cookieDomain")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .trim_start_matches('.')
                .to_ascii_lowercase();
            let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
            if domain.is_empty() || !(host == domain || host.ends_with(&format!(".{domain}"))) {
                return Err("登录页域名与该平台登录态不匹配,已拒绝打开".to_string());
            }
            page_script = format!("{}\n{}", build_seed_script(&seed), page_script);
        }
    }
    Ok(page_script)
}

/// 打开/聚焦某个商店账号的独立登录窗。
///
/// - `hidden=true`:建窗后立即隐藏(启动自动打开用,不抢焦点、不弹登录页到眼前)。
/// - `skip_if_exists=true`:窗口已存在则直接返回,不重新导航(避免冲掉已登录会话)。
/// 已存在的窗口默认按既有语义 navigate + show + focus;新建窗口写入独立 profile 并挂上初始化脚本。
fn open_store_window(
    app: &AppHandle,
    parsed: &tauri::Url,
    key: &str,
    title: &str,
    page_script: String,
    hidden: bool,
    skip_if_exists: bool,
) -> Result<(), String> {
    // 2026-12-17 产品规则:任何时候都不弹独立浏览器窗。
    // 该函数是旧的「每账号一个独立 profile 窗」实现，已由 store_tabs_mode() 恒真旁路；
    // 万一被别处触达，也强制改为右侧工作区的内置浏览器标签，绝不建顶层窗。
    let _ = (key, title, &page_script, hidden, skip_if_exists);
    ensure_keepalive(app);
    crate::embedded_browser_dock::new_tab(app, Some(parsed.to_string())).map(|_| ())
}

/// 复刻 web 端 `storeProfileKey` 的 FNV-1a 32 位哈希(base36),与
/// `apps/web/app/(main)/admin/relay/account-pool/page.tsx` 的 `storeProfileKey` 严格同形:
/// 窗口 label 必须完全一致,否则自动打开的隐藏窗与后台面板打开的可见窗会是两个独立
/// profile(登录态不共享,自动续命失效)。BMP 字符(含中文 uid)`charCodeAt` 等于其标量值,
/// 故按 `ch as u32` 迭代即可与 JS `charCodeAt` 对齐(JS 按 UTF-16 码元,但本清单的 uid 全在 BMP)。
fn fnv1a_base36(s: &str) -> String {
    let mut h: u32 = 0x811c_9dc5;
    for ch in s.chars() {
        h ^= ch as u32;
        h = h.wrapping_mul(0x0100_0193);
    }
    to_base36(h)
}

/// u32 → base36(JS `Number.prototype.toString(36)` 的对应实现)。
fn to_base36(mut n: u32) -> String {
    if n == 0 {
        return "0".to_string();
    }
    const DIGITS: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    let mut buf = [0u8; 7]; // u32 的 base36 最长 7 位
    let mut i = buf.len();
    while n > 0 {
        i -= 1;
        buf[i] = DIGITS[(n % 36) as usize];
        n /= 36;
    }
    String::from_utf8_lossy(&buf[i..]).into_owned()
}

/// 首次登录引导:判断本次启动是否要把某个平台的自动窗建成**可见**。
///
/// 默认隐藏 —— 登录态已就位时用户不该看见 7 个后台窗。但「首次登录」必须由人来做,
/// 隐藏窗里没法输入账号密码,所以留一个启动期开关 `IHUI_STORE_LOGIN_VISIBLE`:
/// 取 `1` / `all` 全平台可见,取平台码(逗号分隔,如 `xiaomi-store,vivo-store`)按白名单,
/// 未设或空则维持隐藏。只在建窗瞬间读一次,运行期改环境变量不影响已建窗口。
/// 外部浏览器模式: `IHUI_STORE_EXTERNAL_BROWSER=1` 时不再建 WebView2 窗口,而是把各平台的
/// 后台登录页交给**系统真实浏览器**(优先 Chrome)打开。
///
/// 为什么不复用 Chrome 的 profile 给 WebView2: 两者虽同为 Chromium,但 Chrome 的 User Data
/// 目录只服务 Chrome 自身(版本锁 + 私有 Schema + App-Bound/DPAPI 分级密钥),WebView2 指向它
/// 会直接损坏 Chrome 的登录态。要「用日常 Chrome 的登录」只有两条正路:
/// ① 本开关 —— 页面直接开在 Chrome 里,登录态天然就是 Chrome 自己那份;
/// ② `scripts/store-session/` 的同步器 —— 把 Chrome 已登录的票解密后灌进桌面端种子。
fn external_browser_enabled() -> bool {
    match std::env::var("IHUI_STORE_EXTERNAL_BROWSER") {
        Ok(v) => {
            let v = v.trim();
            v == "1" || v.eq_ignore_ascii_case("true") || v.eq_ignore_ascii_case("all")
        }
        Err(_) => false,
    }
}

/// 用系统真实浏览器打开一个 URL。优先 Chrome(用户日常那份 profile),找不到再退回默认浏览器。
fn launch_in_system_browser(url: &str) -> Result<(), String> {
    let candidates = [
        std::env::var("LOCALAPPDATA").ok(),
        std::env::var("ProgramFiles").ok(),
        std::env::var("ProgramFiles(x86)").ok(),
    ];
    let mut chrome: Option<PathBuf> = None;
    for base in candidates.into_iter().flatten() {
        let p = PathBuf::from(base).join("Google/Chrome/Application/chrome.exe");
        if p.is_file() {
            chrome = Some(p);
            break;
        }
    }
    if let Some(path) = chrome {
        std::process::Command::new(&path)
            .arg("--new-window")
            .arg(url)
            .spawn()
            .map_err(|e| format!("启动 Chrome 失败:{e}"))?;
        return Ok(());
    }
    let mut cmd = std::process::Command::new("cmd");
    cmd.args(["/c", "start", "", url]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW：不让浏览器启动壳闪黑框
    }
    cmd.spawn()
        .map_err(|e| format!("启动默认浏览器失败:{e}"))?;
    Ok(())
}

/// 一次把多个后台交给系统浏览器: Chrome 单次 `--new-window` 带全部 URL 时，
/// 第一个 URL 落在新窗口、其余成为**同一窗口的标签**。逐平台各调一次会弹出 N 个窗口，
/// 任务栏上难以分辨也容易误关，故批量走这里。
fn launch_in_system_browser_many(urls: &[&str]) -> Result<(), String> {
    if urls.is_empty() {
        return Ok(());
    }
    let candidates = [
        std::env::var("LOCALAPPDATA").ok(),
        std::env::var("ProgramFiles").ok(),
        std::env::var("ProgramFiles(x86)").ok(),
    ];
    let mut chrome: Option<PathBuf> = None;
    for base in candidates.into_iter().flatten() {
        let p = PathBuf::from(base).join("Google/Chrome/Application/chrome.exe");
        if p.is_file() {
            chrome = Some(p);
            break;
        }
    }
    if let Some(path) = chrome {
        let mut cmd = std::process::Command::new(&path);
        cmd.arg("--new-window");
        for u in urls {
            cmd.arg(u);
        }
        cmd.spawn()
            .map_err(|e| format!("启动 Chrome 失败:{e}"))?;
        return Ok(());
    }
    for u in urls {
        let mut cmd = std::process::Command::new("cmd");
        cmd.args(["/c", "start", "", u]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW：不让浏览器启动壳闪黑框
        }
        cmd.spawn()
            .map_err(|e| format!("启动默认浏览器失败:{e}"))?;
    }
    Ok(())
}

/// Windows 下拉起 `cmd /c start` 只用于唤起浏览器,不能附带黑色控制台。
#[cfg(windows)]
fn hide_console_window(cmd: &mut std::process::Command) {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x0800_0000);
}

fn store_login_visible(provider_code: &str) -> bool {
    let raw = std::env::var("IHUI_STORE_LOGIN_VISIBLE").unwrap_or_default();
    let raw = raw.trim();
    if raw.is_empty() {
        return false;
    }
    if raw == "1" || raw.eq_ignore_ascii_case("all") {
        return true;
    }
    raw.split(',')
        .map(str::trim)
        .any(|s| !s.is_empty() && s.eq_ignore_ascii_case(provider_code))
}

/// 桌面启动时自动打开全部应用上架平台账号的浏览器窗(默认隐藏,接 10 分钟心跳)。
///
/// 与手动「打开 / 切换」(`store_account_open`)共享同一套种子注入/页面脚本/心跳逻辑,
/// 只是窗口建为隐藏、且已存在则跳过(不重新导航,保护已登录会话)。各账号独立 profile
/// 落盘,登录态跨重启保留 —— 这就是「真实保活」:桌面一启动,7 个商店后台的登录态就自动
/// 维持,无需人工点开;首次由各后台面板手动打开登录一次后,后续全自动续。
///
/// 首次登录不想逐个去面板点,可用 `IHUI_STORE_LOGIN_VISIBLE` 让本次启动直接亮窗。
pub fn auto_open_store_accounts(app: &AppHandle) -> Result<(), String> {
    // 外部浏览器模式: 只把「用户点名的平台」交给系统浏览器,不建任何 WebView2 窗口。
    // 默认(未设开关)维持原行为 —— 7 个隐藏窗 + 10 分钟心跳 + 关窗落盘。
    if external_browser_enabled() {
        let mut urls: Vec<&str> = Vec::new();
        for p in STORE_AUTO_OPEN {
            if !store_login_visible(p.provider_code) {
                continue;
            }
            urls.push(p.login_url);
        }
        if urls.is_empty() {
            log::info!(
                "[store-browser] 外部浏览器模式: IHUI_STORE_LOGIN_VISIBLE 未点名任何平台,本次不打开后台"
            );
            return Ok(());
        }
        match launch_in_system_browser_many(&urls) {
            Ok(()) => log::info!(
                "[store-browser] 外部浏览器模式: 已用系统浏览器打开 {} 个后台(一窗多标签,不经 WebView2,保活由浏览器自身负责)",
                urls.len()
            ),
            Err(e) => log::warn!(
                "[store-browser] 外部浏览器模式: 系统浏览器启动失败,本批 {} 个后台全部未打开: {}",
                urls.len(),
                e
            ),
        }
        return Ok(());
    }
    // 排障/验收用点名打开:`IHUI_STORE_OPEN_TABS=apkpure,google-play` 时按「用户手动点开」
    // 的口径直接为点名平台建内置浏览器标签(跳过启动探活,空/过期种子也能开),用来验证
    // 掉线检测与自动重登;不点名则完全不影响正常启动路径。
    let open_only: Vec<String> = std::env::var("IHUI_STORE_OPEN_TABS")
        .unwrap_or_default()
        .split(',')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    if !open_only.is_empty() && store_tabs_mode() {
        let app_bg = app.clone();
        tauri::async_runtime::spawn(async move {
            for _ in 0..450 {
                if crate::main_page_ready() {
                    break;
                }
                tokio::time::sleep(std::time::Duration::from_millis(200)).await;
            }
            if !crate::main_page_ready() {
                log::warn!("[store-browser] IHUI_STORE_OPEN_TABS: 主文档 90 秒未就绪，本次跳过点名打开");
                return;
            }
            tokio::time::sleep(std::time::Duration::from_millis(500)).await;
            match open_store_accounts_as_tabs(&app_bg, Some(&open_only), false).await {
                Ok(n) => log::info!(
                    "[store-browser] IHUI_STORE_OPEN_TABS 点名打开: {} 个后台已作为内置浏览器标签打开",
                    n
                ),
                Err(e) => log::info!("[store-browser] IHUI_STORE_OPEN_TABS 点名打开跳过: {}", e),
            }
        });
        return Ok(());
    }
    // 默认形态：本地后台保活已整体交由云端号池（服务端轻量 HTTP 定时续期）。
    // 桌面端不再自动创建 19 个隐藏标签，只在用户点开某个平台时按需打开真实页面。
    // 故障排查时可用 IHUI_STORE_LOCAL_KEEPALIVE=1 显式恢复旧的本地常驻形态。
    if std::env::var("IHUI_STORE_LOCAL_KEEPALIVE").ok().as_deref() != Some("1") {
        log::info!(
            "[store-browser] 店铺会话保活已交由云端号池托管，桌面端不自动打开后台隐藏标签"
        );
        return Ok(());
    }
    // 默认形态:在**程序自己的内置浏览器**里一窗多标签打开,不跳出程序外。
    // 建标签必须跑在工作线程(`add_child` 会阻塞等主线程),故整体交给 async runtime。
    if store_tabs_mode() {
        let app_bg = app.clone();
        tauri::async_runtime::spawn(async move {
            // 等主文档首帧完成后再建后台标签：启动期 add_child 要占用主线程，若与主窗
            // 页加载抢主线程，会拖到启动健康门 60 秒超时把实例误判为僵尸强行退出
            // (2026-12-24 带 19 个后台标签实测复现)。
            for _ in 0..450 {
                if crate::main_page_ready() {
                    break;
                }
                tokio::time::sleep(std::time::Duration::from_millis(200)).await;
            }
            if !crate::main_page_ready() {
                log::warn!("[store-browser] 主文档 90 秒未就绪，本次跳过自动打开后台标签");
                return;
            }
            tokio::time::sleep(std::time::Duration::from_millis(500)).await;
            match open_store_accounts_as_tabs(&app_bg, None, true).await {
                Ok(n) => log::info!(
                    "[store-browser] 启动自动打开: {} 个后台已作为内置浏览器标签打开",
                    n
                ),
                Err(e) => log::info!("[store-browser] 启动自动打开跳过: {}", e),
            }
        });
        return Ok(());
    }
    for p in STORE_AUTO_OPEN {
        let parsed: tauri::Url = match p.login_url.parse() {
            Ok(u) => u,
            Err(e) => {
                log::warn!(
                    "[store-browser] 平台 {} 登录 URL 非法,跳过自动打开: {}",
                    p.provider_code,
                    e
                );
                continue;
            }
        };
        if parsed.scheme() != "https" && parsed.scheme() != "http" {
            continue;
        }
        // 窗口 key 必须与 web 端 `store_profile_key` 严格一致(providerCode__FNV1a(uid)),
        // 否则自动打开的隐藏窗与后台面板打开的可见窗会是两套独立 profile,登录态不共享。
        let key = format!("{}__{}", p.provider_code, fnv1a_base36(p.default_uid));
        let hosts: Vec<String> = p.api_hosts.iter().map(|h| (*h).to_string()).collect();
        match build_store_page_script(&parsed, p.provider_code, hosts, p.keepalive_hint.to_string()) {
            Ok(script) => {
                let visible = store_login_visible(p.provider_code);
                if let Err(e) =
                    open_store_window(app, &parsed, &key, p.label, script, !visible, true)
                {
                    log::warn!(
                        "[store-browser] 自动打开 {} 失败: {}",
                        p.provider_code,
                        e
                    );
                } else if visible {
                    log::info!(
                        "[store-browser] 平台 {} 以可见窗打开(首次登录引导),登录后关闭即可落盘",
                        p.provider_code
                    );
                }
            }
            Err(e) => {
                log::warn!(
                    "[store-browser] 平台 {} 种子域名不匹配,跳过自动打开: {}",
                    p.provider_code,
                    e
                );
            }
        }
    }
    Ok(())
}

/// 打开/聚焦某个商店账号的独立登录窗。已存在则导航到最新登录页并聚焦。
#[tauri::command]
pub async fn store_account_open(
    app: AppHandle,
    url: String,
    profile_key: String,
    title: String,
    platform_code: Option<String>,
    api_hosts: Option<Vec<String>>,
    keepalive_hint: Option<String>,
) -> Result<(), String> {
    let parsed: tauri::Url = url
        .parse()
        .map_err(|e| format!("登录页 URL 非法:{e}"))?;
    if parsed.scheme() != "https" && parsed.scheme() != "http" {
        return Err("只允许打开 http(s) 登录页".to_string());
    }
    let key = sanitize_profile_key(&profile_key);
    if key.is_empty() {
        return Err("账号标识为空".to_string());
    }
    // 平台码白名单 + 登录页主机 + profile 前缀三重绑定:本机没有种子文件时也必须成立,
    // 避免被 XSS 的远程页借命令把任意站点装进商店窗口或跨平台复用账号目录。
    let platform = platform_code.as_deref().unwrap_or("").trim();
    if !platform.is_empty() {
        let allowed_host = STORE_PLATFORM_LOGIN_HOSTS
            .iter()
            .find(|(code, _)| *code == platform)
            .map(|(_, host)| *host)
            .ok_or_else(|| "未知商店平台,已拒绝打开".to_string())?;
        let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
        if !(host == allowed_host || host.ends_with(&format!(".{allowed_host}"))) {
            return Err("登录页域名与该平台不匹配,已拒绝打开".to_string());
        }
        let prefix = format!("{}__", sanitize_profile_key(platform));
        if !key.starts_with(&prefix) {
            return Err("账号与平台不匹配,已拒绝打开".to_string());
        }
    }
    // 只接受纯主机名,避免把任意字符串注进页面脚本
    let hosts: Vec<String> = api_hosts
        .unwrap_or_default()
        .into_iter()
        .map(|h| h.trim().to_ascii_lowercase())
        .filter(|h| {
            !h.is_empty()
                && h.len() <= 120
                && h
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
        })
        .collect();
    let hint = keepalive_hint.unwrap_or_default();
    let hint = hint.trim();
    let hint = if hint.len() <= 2048
        && (hint.starts_with('/') || hint.starts_with("https://") || hint.starts_with("http://"))
    {
        hint.to_string()
    } else {
        String::new()
    };
    let page_script = build_store_page_script(&parsed, platform, hosts, hint)?;
    // 外部浏览器模式: 三重校验都过了之后,把这个后台直接开在用户日常 Chrome 里,
    // 不再另建 WebView2 窗口 —— 界面里点「打开」看到的就是自己熟悉的浏览器与登录态。
    if external_browser_enabled() {
        launch_in_system_browser(parsed.as_str())?;
        log::info!(
            "[store-browser] 外部浏览器模式: 平台 {} 已交给系统浏览器打开",
            if platform.is_empty() { "(未标注)" } else { platform }
        );
        return Ok(());
    }
    // 默认形态:在程序自己的内置浏览器里开一个标签(不新建独立窗口)
    if store_tabs_mode() {
        return open_single_account_tab(&app, parsed.as_str(), platform, &title).await;
    }
    open_store_window(&app, &parsed, &key, &title, page_script, false, false)
}

/// 按账号标识找当前承载该平台的停靠标签 WebView；旧独立窗形态作为兜底。
fn store_account_webview(app: &AppHandle, key: &str) -> Option<tauri::Webview> {
    let code = key.split("__").next().unwrap_or("");
    if code.is_empty() {
        return None;
    }
    let id = store_tab_id(code)?;
    app.get_webview(&crate::embedded_browser::tab_webview_label(id))
}

/// 读取某个账号登录窗的当前 URL;窗口未打开返回 null。
#[tauri::command]
pub async fn store_account_url(
    app: AppHandle,
    profile_key: String,
) -> Result<Option<String>, String> {
    let key = sanitize_profile_key(&profile_key);
    if key.is_empty() {
        return Ok(None);
    }
    let Some(wv) = store_account_webview(&app, &key) else {
        return Ok(None);
    };
    match wv.url() {
        Ok(url) => Ok(Some(url.to_string())),
        Err(_) => Ok(None),
    }
}

/// 读取某个账号当前标签的 Cookie 登录态摘要(不返回值);标签未打开返回 null。
#[tauri::command]
pub async fn store_account_session(
    app: AppHandle,
    profile_key: String,
) -> Result<Option<StoreCookieSummary>, String> {
    let key = sanitize_profile_key(&profile_key);
    if key.is_empty() {
        return Ok(None);
    }
    let result = tauri::async_runtime::spawn_blocking(move || -> Result<Option<StoreCookieSummary>, String> {
    let Some(wv) = store_account_webview(&app, &key) else {
        return Ok(None);
    };
    let cookies = wv
        .jar_cookies()
        .map_err(|e| format!("读取账号 Cookie 失败:{e}"))?;
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let mut total = 0usize;
    let mut session_cookies = 0usize;
    let mut persistent_cookies = 0usize;
    let mut http_only_session_cookies = 0usize;
    let mut http_only_persistent_cookies = 0usize;
    let mut earliest_expiry: Option<i64> = None;
    let mut latest_expiry: Option<i64> = None;
    for cookie in cookies {
        total += 1;
        let http_only = cookie.http_only().unwrap_or(false);
        match cookie.expires() {
            Some(Expiration::DateTime(dt)) => {
                let ts = dt.unix_timestamp();
                if ts <= now {
                    continue;
                }
                persistent_cookies += 1;
                if http_only {
                    http_only_persistent_cookies += 1;
                }
                earliest_expiry = Some(earliest_expiry.map_or(ts, |v| v.min(ts)));
                latest_expiry = Some(latest_expiry.map_or(ts, |v| v.max(ts)));
            }
            _ => {
                session_cookies += 1;
                if http_only {
                    http_only_session_cookies += 1;
                }
            }
        }
    }
    Ok(Some(StoreCookieSummary {
        total,
        session_cookies,
        persistent_cookies,
        http_only_session_cookies,
        http_only_persistent_cookies,
        earliest_expiry,
        latest_expiry,
    }))
    })
    .await
    .map_err(|e| format!("读取账号 Cookie 任务失败:{e}"))?;
    result
}

/// 读取页面脚本识别出的保活接口(**已脱敏的** path+query,不含域名与凭据);未识别到返回 null。
/// 重放用的原始 path(可能含 `$httpHeaders`)只留在页面内存,不经过 IPC 回包。
#[tauri::command]
pub async fn store_account_keepalive_target(
    app: AppHandle,
    profile_key: String,
) -> Result<Option<String>, String> {
    let key = sanitize_profile_key(&profile_key);
    if key.is_empty() {
        return Ok(None);
    }
    let Some(win) = store_account_webview(&app, &key) else {
        return Ok(None);
    };
    let (tx, rx) = std::sync::mpsc::channel::<String>();
    win.eval_with_callback(
        "window.__ihuiStoreKeepaliveDisplay || null",
        move |raw| {
            let _ = tx.send(raw);
        },
    )
    .map_err(|e| format!("读取保活接口失败:{e}"))?;
    let received = tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(Duration::from_secs(2))
    })
    .await
    .map_err(|e| format!("读取保活接口超时:{e}"))?;
    let Ok(raw) = received else {
        return Ok(None);
    };
    Ok(serde_json::from_str::<Option<String>>(&raw).ok().flatten())
}

/// 读取页面侧的网络分析报告:方法、路径、查询参数、请求头(值已脱敏)、请求体参数名。
#[tauri::command]
pub async fn store_account_probe(
    app: AppHandle,
    profile_key: String,
) -> Result<Option<serde_json::Value>, String> {
    let key = sanitize_profile_key(&profile_key);
    if key.is_empty() {
        return Ok(None);
    }
    let Some(win) = store_account_webview(&app, &key) else {
        return Ok(None);
    };
    let (tx, rx) = std::sync::mpsc::channel::<String>();
    win.eval_with_callback(
        "window.__ihuiStoreProbeReport ? window.__ihuiStoreProbeReport() : null",
        move |raw| {
            let _ = tx.send(raw);
        },
    )
    .map_err(|e| format!("读取接口分析失败:{e}"))?;
    let received = tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(Duration::from_secs(2))
    })
    .await
    .map_err(|e| format!("读取接口分析超时:{e}"))?;
    let Ok(raw) = received else {
        return Ok(None);
    };
    let parsed: serde_json::Value = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(_) => return Ok(None),
    };
    if parsed.is_null() {
        return Ok(None);
    }
    // JS 返回的是 JSON 字符串,回调再包一层 JSON;解两层
    if let serde_json::Value::String(inner) = parsed {
        return Ok(serde_json::from_str(&inner).ok());
    }
    Ok(Some(parsed))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
