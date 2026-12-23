// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 税局会话保活（2026-12-17 立，`tax_session_keepalive`）。
//!
//! 目标：一次登录 → 之后每次打开桌面端/内置浏览器都是已登录态，会话不掉。
//!
//! 四件事，缺一不可：
//! ① **同源心跳**：税局（吉林省电子税务局，新电局）的服务端会话靠访问滑动续期；
//!    而税局前置 WAF（HTTP 412 动态挑战）只认真实浏览器上下文里发出的请求 ——
//!    服务端直连一律 412。所以心跳必须从页面里发：停在税局域的停靠标签每 8 分钟
//!    同源 GET 一次门户接口（`/mhzx/api/mh/mhsy/getUserInfo`），会话持续被续期。
//! ② **会话票转持久**：税局的关键 Cookie（tpass 票据等）是会话级（无过期时间），//!
//!    WebView2 关窗时会直接丢掉。每轮保活把 chinatax 域内的会话级票续成 30 天持久、
//!    剩余不足 7 天的续回 30 天（复用 store_browser 的续期判据，只动过期时间）。
//! ③ **快照落盘 + 回写号池**：把 chinatax 域的 Cookie（含 HttpOnly）+ **当前 etax 域**
//!    的 localStorage 写到 `etax-session.json`，并 POST 回管理员号池；下次启动/换机
//!    进税局域时先拉号池再 `seed_tax_session` 补种 ⇒ 免账号/验证码/短信直接进门户。
//! ④ **只认真实登录态**：税局接口即使令牌无效也回 HTTP 200（响应体里 `code=9997`）。
//!    快照回写与心跳必须解析响应体，绝不能把登录页/失效页当成健康会话去覆盖号池。
//!
//! 页面内运行态挂在 `window.__ihuiTaxKeepalive`（beats/ok/fail/lastStatus/authOk）。

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, Url, Webview, WebviewBuilder, WebviewUrl,
};
use crate::store_browser::CookieJar;

/// 保活环间隔：8 分钟（税局会话空闲超时按分钟计，8 分钟留足余量且不形成机器特征）。
const TAX_KEEPALIVE_INTERVAL: Duration = Duration::from_secs(8 * 60);
const TAX_DOMAIN: &str = "chinatax.gov.cn";
const ETAX_HOST_MARK: &str = "etax.jilin.chinatax.gov.cn";
const TPASS_HOST_MARK: &str = "tpass.jilin.chinatax.gov.cn";
pub(crate) const TAX_LOGIN_URL: &str = "https://etax.jilin.chinatax.gov.cn:8443/loginb/";
/// 电子税务局自己的统一认证单点登录桥接入口：由官方生成并保存 OAuth2 state，
/// 再 302 到统一认证授权页；主会话有效时带 code 回到官方回调，完成换票并续上主会话。
/// 不能由我们手工拼随机 state 直跳 tpass 授权页，否则官方回调校验 state 可能不认。
const TAX_SSO_BRIDGE_URL: &str = "https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/ssoLogin";
const TAX_SSO_BRIDGE_REQUEST_PATH: &str = "/mhsy/index";
/// 每 3 轮 8 分钟心跳（24 分钟）让隐藏保活窗回访一次统一认证主入口，再返回电子税务局。
const TAX_SSO_BOUNCE_TICKS: u32 = 3;
/// 在统一认证主入口停留的时间：等页面脚本完成会话校验与 Cookie 刷新，再回电子税务局。
const TAX_SSO_BOUNCE_DWELL: Duration = Duration::from_secs(15);
/// 超过该时长没有跑过心跳，说明电脑休眠/桌面端被挂起过；恢复后立刻回访统一认证，
/// 不再按周期计数等下一个 24 分钟，避免在睡眠恢复后的空档里把剩余主会话耗掉。
const TAX_RESUME_GAP: Duration = Duration::from_secs(30 * 60);

/// 严格按 URL 主机名判 etax 门户源：tpass 登录页的 redirect_uri 查询串里也带
/// `etax.jilin.chinatax.gov.cn` 字样，绝不能拿 `contains` 当来源判断，否则会把
/// etax 的 localStorage 写进 tpass 源、并在 tpass 登录页上误触发 reload/心跳。
pub(crate) fn is_etax_url(url: &str) -> bool {
    Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(|h| h.eq_ignore_ascii_case(ETAX_HOST_MARK)))
        .unwrap_or(false)
}

/// 生成电子税务局官方单点登录桥接地址，供隐藏保活窗顶层回访用。
fn tax_sso_bounce_url() -> Option<Url> {
    let mut url = Url::parse(TAX_SSO_BRIDGE_URL).ok()?;
    url.query_pairs_mut()
        .append_pair("requestPath", TAX_SSO_BRIDGE_REQUEST_PATH);
    Some(url)
}
/// 隐藏保活窗（不进标签栏、不可见、不占任务栏）：只做同源心跳与 Cookie 续期，
/// 关掉所有内置浏览器标签、把主窗收进托盘后仍持续保活；启动即常驻。
const KEEPER_WEBVIEW_LABEL: &str = "ihui-tax-keeper";
const KEEPER_HOST_LABEL: &str = "ihui-tax-keeper-host-panel";
/// 保活 WebView 必须独占一个 profile 目录：WebView2 同一 user-data-folder 不允许
/// 创建两套环境选项不同的 WebView2 环境（实测停靠浏览器 add_child 全部报
/// `0x8007139F`，整块页面区全黑）。与停靠浏览器彻底分开，登录态通过
/// `etax-session.json` 快照补种，互不抢目录锁。
const KEEPER_PROFILE_DIR: &str = "builtin-browser-profile/tax-keeper-profile";

static STARTED: AtomicBool = AtomicBool::new(false);
/// 逐条删除已保存密码/自动填充时需要短暂释放 dock-profile 的 SQLite 独占锁：
/// 暂停期间既不能保留旧保活窗，也不能让 30 秒巡检把它重新建出来。
static PROFILE_WRITE_PAUSED: AtomicBool = AtomicBool::new(false);
static PULLING: AtomicBool = AtomicBool::new(false);
/// 最新有效税局快照还没成功写进管理员号池（例如本站主窗尚未登录/网络抖动）。
/// 置位后由常驻巡检每 30 秒检查一次：本站登录态一出现就立刻用本地快照补推，
/// 不再等下一个 8 分钟心跳周期；成功后才清位。
static VAULT_PUSH_PENDING: AtomicBool = AtomicBool::new(false);
static VAULT_RETRYING: AtomicBool = AtomicBool::new(false);
static KEEPER_CREATING: AtomicBool = AtomicBool::new(false);
/// 保活窗真实加载过页面（wry 创建失败时 add_child 仍可能返回 Ok，必须用页面加载事件验真）。
static KEEPER_LOADED: AtomicBool = AtomicBool::new(false);
static KEEPER_ATTEMPT: Mutex<Option<Instant>> = Mutex::new(None);
/// 保活窗停在 tpass 登录页时，已经尝试回 etax 门户的快照 savedAt：
/// 同一份快照只尝试一次（有效票一次就进门户；失效票不会形成 reload 死循环），
/// 新快照（新登录）savedAt 变大后再试一次。
static KEEPER_TRIED_SAVED_AT: Mutex<i64> = Mutex::new(0);

fn local_snapshot_saved_at(app: &AppHandle) -> i64 {
    let Ok(base) = app.path().app_local_data_dir() else {
        return 0;
    };
    let Ok(raw) = std::fs::read_to_string(base.join("etax-session.json")) else {
        return 0;
    };
    serde_json::from_str::<serde_json::Value>(&raw)
        .ok()
        .and_then(|v| v.get("savedAt").and_then(|x| x.as_i64()))
        .unwrap_or(0)
}
/// 每个 webview 的快照回写串行化（key = webview label），避免同一页面并发探测/写盘。
static SNAPSHOT_BUSY: Mutex<Option<HashMap<String, bool>>> = Mutex::new(None);
/// 同一 webview 的页面加载处理去重：一次页面加载可能触发多条 Finished 事件（子框架/重复回执），
/// 并发进入会同时探测、同时覆盖补种、多次 reload；按 webview 串行化，后来的直接跳过。
static HANDLE_BUSY: Mutex<Option<HashMap<String, bool>>> = Mutex::new(None);

fn enter_handle(label: &str) -> bool {
    let mut g = HANDLE_BUSY.lock().unwrap_or_else(|e| e.into_inner());
    let m = g.get_or_insert_with(HashMap::new);
    if m.get(label).copied().unwrap_or(false) {
        false
    } else {
        m.insert(label.to_string(), true);
        true
    }
}

fn leave_handle(label: &str) {
    let mut g = HANDLE_BUSY.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(m) = g.as_mut() {
        m.insert(label.to_string(), false);
    }
}

struct HandleBusyGuard(String);
impl Drop for HandleBusyGuard {
    fn drop(&mut self) {
        leave_handle(&self.0);
    }
}


/// 注入税局页面的保活心跳（幂等：已装过直接 return）。
///
/// 关键：`getUserInfo` 令牌失效时也回 HTTP 200，必须解析 JSON 里的 Data.code/msg；
/// 只有真的拿到有效用户态才记 ok，否则记 fail 并保留 authOk=false 供排障。
/// 统一认证主会话需要顶层导航才能执行其自身前端校验并刷新；由 Rust 定时把隐藏保活窗
/// 静默导航到 tpass 主页再返回电子税务局，不依赖会被页面 CSP 拦截的 iframe/fetch。
pub(crate) const TAX_KEEPALIVE_SCRIPT: &str = r#"
(function () {
  if (window.__ihuiTaxKeepalive && window.__ihuiTaxKeepalive.timer) return;
  var kb = { startedAt: Date.now(), beats: 0, ok: 0, fail: 0, lastStatus: null, lastAt: null, authOk: null };
  kb.timer = setInterval(function () { kb.beat && kb.beat(); }, 480000);
  kb.beat = function () {
    try {
      return fetch("/mhzx/api/mh/mhsy/getUserInfo?_ihui_ts=" + Date.now(), {
        credentials: "include",
        cache: "no-store",
        signal: (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(15000) : undefined
      }).then(function (r) {
        kb.beats++; kb.lastStatus = r.status; kb.lastAt = Date.now();
        if (!r.ok) { kb.fail++; kb.authOk = false; return kb.lastStatus; }
        return r.text().then(function (text) {
          var j = null; try { j = JSON.parse(text); } catch (e) {}
          var d = (j && j.Response && j.Response.Data !== undefined) ? j.Response.Data : ((j && j.data !== undefined) ? j.data : j);
          var code = (d && typeof d === "object" && d.code !== undefined) ? Number(d.code) : null;
          var msg = (d && typeof d === "object") ? String(d.msg || d.message || d.Msg || "") : "";
          var bad = !j
            || code === 9997 || code === 401 || code === 403 || code === 500 || code === 502 || code === 503
            || /令牌无效|未登录|未登陆|请重新登录|请登录|登录已失效|会话.{0,6}(失效|过期|超时)|未认证/.test(msg);
          if (bad) { kb.fail++; kb.authOk = false; kb.lastError = msg || (j ? ("code=" + code) : "not_json"); }
          else { kb.ok++; kb.authOk = true; kb.lastError = ""; }
          try { localStorage.setItem("ihui_tax_keepalive", JSON.stringify({ beats: kb.beats, ok: kb.ok, fail: kb.fail, lastStatus: kb.lastStatus, lastAt: kb.lastAt, authOk: kb.authOk })); } catch (e) {}
          return kb.lastStatus;
        });
      }).catch(function (e) {
        kb.beats++; kb.fail++; kb.authOk = false; kb.lastAt = Date.now(); kb.lastError = String(e);
        return 0;
      });
    } catch (e) { kb.fail++; kb.authOk = false; return 0; }
  };
  window.__ihuiTaxKeepalive = kb;
  kb.beat();
})();
"#;

/// 一次性探测当前页面是否处于真实已登录税局会话（异步 fetch 写 window 变量，Rust 轮询读取）。
/// 用轮询而不是同步 XHR：同步 XHR 会把页面主线程卡住数秒，影响用户点击。
const TAX_AUTH_PROBE_SCRIPT: &str = r#"
(function () {
  try {
    window.__ihuiTaxAuthProbe = { pending: true, authOk: false, at: Date.now() };
    var token = "";
    try { token = localStorage.getItem("xwcj_tpass_token") || ""; } catch (e) {}
    if (!token) {
      window.__ihuiTaxAuthProbe = { pending: false, authOk: false, status: 0, reason: "no_local_token", tokenLen: 0, href: location.href, at: Date.now() };
      return;
    }
    var ctrl = (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(12000) : undefined;
    fetch("/mhzx/api/mh/mhsy/getUserInfo?_ihui_ts=" + Date.now(), {
      credentials: "include", cache: "no-store", signal: ctrl
    }).then(function (r) {
      return r.text().then(function (text) {
        var j = null; try { j = JSON.parse(text); } catch (e) {}
        var d = (j && j.Response && j.Response.Data !== undefined) ? j.Response.Data : ((j && j.data !== undefined) ? j.data : j);
        var code = (d && typeof d === "object" && d.code !== undefined) ? Number(d.code) : null;
        var msg = (d && typeof d === "object") ? String(d.msg || d.message || d.Msg || "") : "";
        var codeBad = code === 9997 || code === 401 || code === 403 || code === 404 || code === 500 || code === 502 || code === 503;
        var msgBad = /令牌无效|未登录|未登陆|请重新登录|请登录|登录已失效|会话.{0,6}(失效|过期|超时)|未认证/.test(msg);
        var authOk = r.status === 200 && !!j && !codeBad && !msgBad;
        window.__ihuiTaxAuthProbe = {
          pending: false, authOk: authOk, status: r.status,
          code: (code === null || isNaN(code)) ? null : code,
          msg: msg.slice(0, 80), tokenLen: token.length, href: location.href, at: Date.now()
        };
      });
    }).catch(function (e) {
      window.__ihuiTaxAuthProbe = { pending: false, authOk: false, status: 0, reason: String(e && e.message || e).slice(0, 120), at: Date.now() };
    });
  } catch (e) {
    window.__ihuiTaxAuthProbe = { pending: false, authOk: false, status: 0, reason: String(e && e.message || e), at: Date.now() };
  }
})();
"#;

/// 探测指定 webview 当前是否真实已登录税局。
pub(crate) async fn probe_tax_auth(wv: &tauri::webview::Webview) -> bool {
    let _ = wv.eval(TAX_AUTH_PROBE_SCRIPT);
    for i in 0..20 {
        // 无令牌时脚本同步写入结果，150ms 即可返回；有令牌时等 getUserInfo 回包（最长 10s）。
        if i == 0 {
            tokio::time::sleep(Duration::from_millis(150)).await;
        } else {
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
        let expr = "JSON.stringify(window.__ihuiTaxAuthProbe || null)";
        if let Ok(v) = crate::embedded_browser_agent::eval_json_on(wv, expr, Duration::from_secs(1)).await {
            if v.is_object() {
                let pending = v.get("pending").and_then(|x| x.as_bool()).unwrap_or(false);
                if !pending {
                    let ok = v.get("authOk").and_then(|x| x.as_bool()).unwrap_or(false);
                    if !ok {
                        let status = v.get("status").and_then(|x| x.as_u64()).unwrap_or(0);
                        let code = v.get("code").and_then(|x| x.as_i64()).unwrap_or(0);
                        let reason = v.get("reason").and_then(|x| x.as_str()).unwrap_or("");
                        let msg = v.get("msg").and_then(|x| x.as_str()).unwrap_or("");
                        log::info!(
                            "[tax-session] 当前页面非有效登录态(status={status} code={code} msg={msg} reason={reason})"
                        );
                    }
                    return ok;
                }
            }
        }
    }
    log::warn!("[tax-session] 登录态探测超时，按未登录处理");
    false
}

fn keeper_alive(app: &AppHandle) -> bool {
    app.get_webview(KEEPER_WEBVIEW_LABEL).is_some()
}

/// 隐藏保活窗自愈：wry 创建失败（例如旧进程遗留的 WebView2 还占着 dock-profile）
/// 时 `add_child` 仍可能返回 Ok，但永远不会有页面加载；15 秒等不到加载事件就销毁重建，
/// 启动后每 30 秒巡检一次，直到真正加载成功。
fn ensure_keeper(app: &AppHandle) {
    if PROFILE_WRITE_PAUSED.load(Ordering::SeqCst) {
        return;
    }
    if let Some(wv) = app.get_webview(KEEPER_WEBVIEW_LABEL) {
        // 即使保活宿主窗已存在，也每轮强制压回工具窗 + 隐藏，防止被任何外部消息重新显示。
        if let Some(host) = app.get_window(KEEPER_HOST_LABEL) {
            harden_keeper_host(&host);
        }
        if KEEPER_LOADED.load(Ordering::SeqCst) {
            return;
        }
        let waited = KEEPER_ATTEMPT
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .map(|t| t.elapsed())
            .unwrap_or(Duration::ZERO);
        if waited < Duration::from_secs(15) {
            return;
        }
        log::warn!("[tax-session] 隐藏保活窗 15 秒未完成页面加载，判定创建失效并重建");
        let _ = wv.close();
        if let Some(h) = app.get_window(KEEPER_HOST_LABEL) {
            let _ = h.close();
        }
        *KEEPER_ATTEMPT.lock().unwrap_or_else(|e| e.into_inner()) = None;
    } else if KEEPER_LOADED.swap(false, Ordering::SeqCst) {
        log::info!("[tax-session] 隐藏保活窗已不在，准备重建");
    }
    if KEEPER_CREATING.swap(true, Ordering::SeqCst) {
        return;
    }
    KEEPER_LOADED.store(false, Ordering::SeqCst);
    *KEEPER_ATTEMPT.lock().unwrap_or_else(|e| e.into_inner()) = Some(Instant::now());
    let app_build = app.clone();
    let scheduled = app.run_on_main_thread(move || {
        let res = build_keeper(&app_build);
        KEEPER_CREATING.store(false, Ordering::SeqCst);
        match res {
            Ok(()) => log::info!("[tax-session] 隐藏保活窗已创建，等待页面加载验证"),
            Err(e) => log::warn!("[tax-session] 创建隐藏保活窗失败: {e}"),
        }
    });
    if let Err(e) = scheduled {
        KEEPER_CREATING.store(false, Ordering::SeqCst);
        log::warn!("[tax-session] 调度隐藏保活窗创建失败: {e}");
    }
}

/// 写入停靠资料库前临时关闭隐藏保活窗并阻止巡检重建，返回是否确实暂停了保活窗。
pub(crate) fn suspend_keeper_for_profile_write(app: &AppHandle) -> bool {
    PROFILE_WRITE_PAUSED.store(true, Ordering::SeqCst);
    let had_webview = app.get_webview(KEEPER_WEBVIEW_LABEL).is_some();
    let had_host = app.get_window(KEEPER_HOST_LABEL).is_some();
    if let Some(wv) = app.get_webview(KEEPER_WEBVIEW_LABEL) {
        let _ = wv.close();
    }
    if let Some(host) = app.get_window(KEEPER_HOST_LABEL) {
        let _ = host.close();
    }
    KEEPER_LOADED.store(false, Ordering::SeqCst);
    *KEEPER_ATTEMPT.lock().unwrap_or_else(|e| e.into_inner()) = None;
    log::info!(
        "[tax-session] 为写入已保存数据临时关闭隐藏保活窗 webview={had_webview} host={had_host}"
    );
    had_webview || had_host
}

/// 停靠资料库写完后恢复隐藏保活窗；由常驻巡检与自愈逻辑继续兜底。
pub(crate) fn resume_keeper_after_profile_write(app: &AppHandle) {
    PROFILE_WRITE_PAUSED.store(false, Ordering::SeqCst);
    ensure_keeper(app);
}

/// 把保活宿主窗钉死为“永远不可见、永不进 Alt-Tab/任务栏、永不抢焦点”的工具窗。
///
/// 必须在 `add_child` **之前**调用：Tauri 创建隐藏窗到 `host.hide()` 之间有一小段
/// 可见窗口，会被用户看到闪出一个独立浏览器小窗；先把扩展样式与隐藏态落下去堵死。
#[cfg(target_os = "windows")]
fn harden_keeper_host(host: &tauri::Window) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, ShowWindow, GWL_EXSTYLE, SW_HIDE,
        WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    };
    if let Ok(hwnd) = host.hwnd() {
        let native = HWND(hwnd.0);
        unsafe {
            let ex = GetWindowLongPtrW(native, GWL_EXSTYLE);
            let next = ex | ((WS_EX_NOACTIVATE.0 | WS_EX_TOOLWINDOW.0) as isize);
            if next != ex {
                SetWindowLongPtrW(native, GWL_EXSTYLE, next);
            }
            let _ = ShowWindow(native, SW_HIDE);
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn harden_keeper_host(_host: &tauri::Window) {}

fn build_keeper(app: &AppHandle) -> Result<(), String> {
    if keeper_alive(app) {
        return Err("保活 WebView 标签仍被占用，等待下一轮重试".to_string());
    }
    let login = Url::parse(TAX_LOGIN_URL).map_err(|e| format!("税局入口地址无效: {e}"))?;
    let profile_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("取本机数据目录失败: {e}"))?
        .join(KEEPER_PROFILE_DIR);
    let _ = std::fs::create_dir_all(&profile_dir);
    // 宿主窗口全程隐藏：不进任务栏、不可见、不能被用户点到；不放进 dock state，
    // 因此永远不会出现在标签栏/标签计数里。
    let host = if let Some(existing) = app.get_window(KEEPER_HOST_LABEL) {
        existing
    } else {
        tauri::WindowBuilder::new(app, KEEPER_HOST_LABEL.to_string())
            .decorations(false)
            .shadow(false)
            .resizable(false)
            .skip_taskbar(true)
            .focused(false)
            .visible(false)
            .position(0.0, 0.0)
            .inner_size(320.0, 200.0)
            .build()
            .map_err(|e| format!("创建保活宿主窗口失败: {e}"))?
    };
    harden_keeper_host(&host);
    let app_load = app.clone();
    let builder = WebviewBuilder::new(
        KEEPER_WEBVIEW_LABEL.to_string(),
        WebviewUrl::External(login.clone()),
    )
    // 独立 profile + 独立命令行参数：不占停靠浏览器的调试端口，不与停靠页抢目录锁。
    .additional_browser_args(&crate::embedded_browser::browser_args_for_keepalive())
    .data_directory(profile_dir)
    .on_page_load(move |_wv, payload| {
        if !matches!(payload.event(), PageLoadEvent::Finished) {
            return;
        }
        if !KEEPER_LOADED.swap(true, Ordering::SeqCst) {
            log::info!("[tax-session] 隐藏保活窗已加载页面（关掉浏览器标签也继续保活）");
        }
        let url = payload.url().to_string();
        if !url.contains(TAX_DOMAIN) {
            return;
        }
        let app_k = app_load.clone();
        tauri::async_runtime::spawn(async move {
            std::thread::sleep(Duration::from_millis(300));
            if let Some(wv) = app_k.get_webview(KEEPER_WEBVIEW_LABEL) {
                handle_tax_page_loaded(&app_k, &wv, &url).await;
            }
        });
    });
    let wv = host
        .add_child(
            builder,
            PhysicalPosition::new(0, 0),
            PhysicalSize::new(320, 200),
        )
        .map_err(|e| format!("创建保活 WebView 失败: {e}"))?;
    let _ = host.hide();
    let _ = wv.navigate(login);
    Ok(())
}

/// 税局页面（停靠标签/隐藏保活窗）加载完成后的统一入口：
/// ① 拉号池最新快照（本地无/旧时）；② 实测登录态后决定是否覆盖补种；
/// ③ 在 etax 源挂同源心跳、把会话 Cookie 续期 30 天并回写本地+号池。
pub(crate) async fn handle_tax_page_loaded(app: &AppHandle, wv: &Webview, url: &str) {
    // 页面加载回调到真正处理之间可能已经 30x 跳转（etax loginb ↔ tpass 登录页）：
    // 必须用 webview 当下真实 URL，绝不能用回调里那份过期地址判来源/写 localStorage。
    let actual_url = wv.url().map(|u| u.to_string()).unwrap_or_else(|_| url.to_string());
    let url = actual_url.as_str();
    if !url.contains(TAX_DOMAIN) {
        return;
    }
    if crate::embedded_browser_dock::is_sso_callback_url(url) {
        log::info!("[tax-session] SSO 回调页跳过补种/刷新，等待跳转门户");
        return;
    }
    let handle_label = wv.label().to_string();
    if !enter_handle(&handle_label) {
        return;
    }
    let _busy_guard = HandleBusyGuard(handle_label);
    let _ = pull_from_vault(app).await;
    let on_etax = is_etax_url(url);
    if !on_etax {
        // tpass/znhd 等其它税局源：只覆盖种 Cookie（种完会记账，同一快照不重复）；
        // 绝不在这里跳回 etax，否则会话失效时 etax→tpass→etax 会形成重定向死循环。
        let _ = crate::embedded_browser_dock::seed_tax_session(app, wv, url).await;
        // TPass 登录域：把跨域快照里的父域 token 副本收敛到当前主机。否则 js-cookie
        // 先读到父域旧票，刚登录写入的新票会被旧票压住，userinfo 带旧 JWT 返回 2101
        // 并被踢到 sessionInvalid。保持同一张票值不变，只去掉会抢顺序的旧域副本。
        if let Ok(parsed) = Url::parse(url) {
            if parsed
                .host_str()
                .map(|h| h.eq_ignore_ascii_case(TPASS_HOST_MARK))
                .unwrap_or(false)
            {
                let removed = crate::store_browser::isolate_tax_host_token_cookie(wv, TPASS_HOST_MARK);
                if removed > 0 {
                    log::info!(
                        "[tax-session] TPass 登录域收敛 token Cookie: 删除旧域副本 {removed} 枚，仅保留当前主机票"
                    );
                }
            }
        }
        ensure_started(app);
        return;
    }
    if crate::embedded_browser_dock::seed_tax_session(app, wv, url).await {
        let _ = wv.eval("setTimeout(function(){try{location.reload()}catch(e){}},500)");
        ensure_started(app);
        return;
    }
    crate::embedded_browser::set_suspend(wv, false);
    crate::embedded_browser::set_memory_low(wv, false);
    let renewed = crate::store_browser::renew_tax_cookies(wv);
    if renewed > 0 {
        log::info!("[tax-session] 税局会话 Cookie 续期为 30 天持久 {renewed} 枚");
    }
    let _ = wv.eval(TAX_KEEPALIVE_SCRIPT);
    let _ = wv.eval(
        "window.__ihuiTaxKeepalive && window.__ihuiTaxKeepalive.beat && window.__ihuiTaxKeepalive.beat();",
    );
    let _ = save_snapshot_webview(app, wv).await;
    ensure_started(app);
}

/// 登录成功/号池更新后把隐藏保活窗拉回 etax 源（它若停在 tpass 登录页，先补种新票再回门户）。
async fn kick_keeper(app: &AppHandle) {
    ensure_keeper(app);
    let Some(wv) = app.get_webview(KEEPER_WEBVIEW_LABEL) else {
        return;
    };
    let url = wv.url().map(|u| u.to_string()).unwrap_or_default();
    if is_etax_url(&url) {
        handle_tax_page_loaded(app, &wv, &url).await;
    } else if url.contains(TAX_DOMAIN) {
        // 保活窗停在 tpass 登录页：先拉号池最新快照；新快照（或种入新快照）才回
        // etax 门户尝试一次。同一 savedAt 绝不重复跳转，避免失效会话时 etax↔tpass 死循环。
        let _ = pull_from_vault(app).await;
        let saved_at = local_snapshot_saved_at(app);
        let seeded = crate::embedded_browser_dock::seed_tax_session(app, &wv, &url).await;
        let mut tried = KEEPER_TRIED_SAVED_AT
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        if seeded || (saved_at > 0 && saved_at > *tried) {
            *tried = saved_at;
            drop(tried);
            if let Ok(login) = Url::parse(TAX_LOGIN_URL) {
                let _ = wv.navigate(login);
            }
        }
    } else if let Ok(login) = Url::parse(TAX_LOGIN_URL) {
        let _ = wv.navigate(login);
    }
}

/// 进程内只启动一次：启动后先短间隔补拉几轮（等本站登录票/号池就绪），
/// 之后每 8 分钟对隐藏保活窗与所有税局停靠标签做一轮保活。
pub(crate) fn ensure_started(app: &AppHandle) {
    if STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(2));
        // 启动阶段 token/号池可能还没就绪：6 次、每次间隔 20 秒的轻量补拉。
        for i in 0..6 {
            tick(&app, false);
            if i < 5 {
                std::thread::sleep(Duration::from_secs(20));
            }
        }
        // 启动后立刻走一次顶层授权回访：若桌面端关闭期间统一认证主票仍有效，
        // 第一时间换新业务票并把主会话活动续上，不等第一个 24 分钟周期。
        tick(&app, true);
        let mut last_tick = Instant::now();
        let mut ticks_since_sso_bounce = 0u32;
        loop {
            std::thread::sleep(Duration::from_secs(30));
            ensure_keeper(&app);
            // 本站登录态可能晚于桌面端启动才出现（用户稍后登录主窗）：一旦出现就立刻补推
            // 最近一份有效税局快照，不等 8 分钟心跳周期，也不要求用户再打开税局页面。
            if VAULT_PUSH_PENDING.load(Ordering::SeqCst)
                && crate::desktop_agent_bridge::agent_token(&app).is_some()
            {
                let app_retry = app.clone();
                tauri::async_runtime::spawn(async move {
                    retry_pending_vault_push(&app_retry).await;
                });
            }
            if last_tick.elapsed() >= TAX_KEEPALIVE_INTERVAL {
                let idle = last_tick.elapsed();
                last_tick = Instant::now();
                let woke_from_long_pause = idle >= TAX_RESUME_GAP;
                ticks_since_sso_bounce += 1;
                let bounce_sso =
                    woke_from_long_pause || ticks_since_sso_bounce >= TAX_SSO_BOUNCE_TICKS;
                if bounce_sso {
                    ticks_since_sso_bounce = 0;
                }
                tick(&app, bounce_sso);
            }
        }
    });
}

fn tick(app: &AppHandle, bounce_sso: bool) {
    ensure_keeper(app);
    // 隐藏保活窗：在 etax 源就心跳 + 续期 + 回写；停在 tpass 时尝试用号池新快照拉回 etax。
    if let Some(wv) = app.get_webview(KEEPER_WEBVIEW_LABEL) {
        let url = wv.url().map(|u| u.to_string()).unwrap_or_default();
        if url.contains(TAX_DOMAIN) {
            if is_etax_url(&url) && !crate::embedded_browser_dock::is_sso_callback_url(&url) {
                let bounced = if bounce_sso {
                    match tax_sso_bounce_url() {
                        Some(authorize) => {
                            let _ = wv.navigate(authorize);
                            log::info!("[tax-session] 隐藏保活窗顶层回访官方单点登录桥接入口，由官方生成 state 刷新主会话并换票");
                            let app_k = app.clone();
                            tauri::async_runtime::spawn(async move {
                                tokio::time::sleep(TAX_SSO_BOUNCE_DWELL).await;
                                if let Some(wv) = app_k.get_webview(KEEPER_WEBVIEW_LABEL) {
                                    if let Ok(login) = Url::parse(TAX_LOGIN_URL) {
                                        let _ = wv.navigate(login);
                                    }
                                }
                            });
                            true
                        }
                        None => false,
                    }
                } else {
                    false
                };
                if !bounced {
                    beat_tax_webview(app, &wv, "保活窗");
                }
            } else {
                let app_k = app.clone();
                tauri::async_runtime::spawn(async move { kick_keeper(&app_k).await });
            }
        } else if let Ok(login) = Url::parse(TAX_LOGIN_URL) {
            let _ = wv.navigate(login);
        }
    }
    for (id, url) in crate::embedded_browser_dock::tab_urls(app) {
        if !url.contains(TAX_DOMAIN) || !is_etax_url(&url) {
            continue;
        }
        if crate::embedded_browser_dock::is_sso_callback_url(&url) {
            continue;
        }
        let Some(wv) = app.get_webview(&crate::embedded_browser_dock::webview_label(id)) else {
            continue;
        };
        beat_tax_webview(app, &wv, &format!("tab {id}"));
    }
}

fn beat_tax_webview(app: &AppHandle, wv: &Webview, who: &str) {
    // 失焦/最小化/隐藏时 WebView2 可能被挂起，先唤醒再投脚本。
    crate::embedded_browser::set_suspend(wv, false);
    crate::embedded_browser::set_memory_low(wv, false);
    let renewed = crate::store_browser::renew_tax_cookies(wv);
    if renewed > 0 {
        log::info!("[tax-session] 税局会话 Cookie 续期为 30 天持久 {renewed} 枚 ({who})");
    }
    // 先把保活脚本补/激活在页面里，再打一拍；只有真实登录态才会回写号池快照。
    let _ = wv.eval(TAX_KEEPALIVE_SCRIPT);
    let _ = wv.eval(
        "window.__ihuiTaxKeepalive && window.__ihuiTaxKeepalive.beat && window.__ihuiTaxKeepalive.beat();",
    );
    let app_save = app.clone();
    let label = wv.label().to_string();
    tauri::async_runtime::spawn(async move {
        if let Some(wv) = app_save.get_webview(&label) {
            let _ = save_snapshot_webview(&app_save, &wv).await;
        }
    });
}

/// 从管理员号池拉取已托管的税局会话快照，写入本地 `etax-session.json`。
///
/// 链路：任意合法载体（桌面端内置浏览器 / 豆包内置浏览器）登录一次 → 税局票存进
/// admin 号池 → 桌面端内置浏览器打开税局域时自动补种 ⇒ 免账号/验证码/短信直接进门户。
/// 比较两边新鲜度：本地快照不存在/损坏/缺 `xwcj_tpass_token`/比号池旧才覆盖；
/// 本地刚保活回写的不被旧号池顶掉。进程内 single-flight，避免页面重定向风暴打爆接口。
pub(crate) async fn pull_from_vault(app: &AppHandle) -> bool {
    if PULLING.swap(true, Ordering::SeqCst) {
        return false;
    }
    let result = pull_from_vault_inner(app).await;
    PULLING.store(false, Ordering::SeqCst);
    result
}

async fn pull_from_vault_inner(app: &AppHandle) -> bool {
    let Ok(base_dir) = app.path().app_local_data_dir() else {
        return false;
    };
    let path = base_dir.join("etax-session.json");
    let local_saved_at: i64 = if path.exists() {
        let snap = std::fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok());
        let has_token = snap
            .as_ref()
            .and_then(|v| v.pointer("/localStorage/xwcj_tpass_token"))
            .and_then(|x| x.as_str())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);
        if has_token {
            snap.as_ref()
                .and_then(|v| v.get("savedAt"))
                .and_then(|x| x.as_i64())
                .unwrap_or(0)
        } else {
            // 旧版本曾在登录页回写过空/无令牌快照，本地时间戳会假新并挡住号池；
            // 凡是不含税局登录令牌的本地快照一律视为无效，强制从号池拉取。
            0
        }
    } else {
        0
    };
    let Some(token) = crate::desktop_agent_bridge::agent_token(app) else {
        log::info!("[tax-session] 未取到本站登录票，跳过从号池拉取税局会话");
        return false;
    };
    let api = crate::desktop_agent_bridge::api_base(app);
    let url = format!("{}/api/admin/tax-session/pull", api.trim_end_matches('/'));
    let Ok(client) = reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(15))
        .build()
    else {
        return false;
    };
    let resp = match client
        .post(&url)
        .bearer_auth(&token)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .body(r#"{"accountKey":"admin"}"#)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            log::warn!("[tax-session] 从号池拉取税局会话失败: {e}");
            return false;
        }
    };
    if !resp.status().is_success() {
        log::warn!("[tax-session] 从号池拉取税局会话返回 HTTP {}", resp.status());
        return false;
    }
    let Ok(text) = resp.text().await else {
        return false;
    };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) else {
        return false;
    };
    let data = v.get("data").cloned().unwrap_or(serde_json::Value::Null);
    let cookies = data
        .get("cookies")
        .and_then(|c| c.as_array())
        .cloned()
        .unwrap_or_default();
    if cookies.is_empty() {
        log::info!("[tax-session] 号池里还没有税局登录票，等待首次登录");
        return false;
    }
    let vault_saved_at = data
        .get("savedAtEpoch")
        .and_then(|x| x.as_i64())
        .unwrap_or(0);
    if vault_saved_at > 0 && vault_saved_at <= local_saved_at {
        // 本地已应用同一份或更新的快照：静默跳过，避免每次页面加载都刷日志。
        return false;
    }
    let ls = data
        .get("localStorage")
        .filter(|x| x.is_object())
        .cloned()
        .unwrap_or_else(|| serde_json::json!({}));
    if ls.get("xwcj_tpass_token").and_then(|x| x.as_str()).map(|s| s.trim().is_empty()).unwrap_or(true) {
        log::info!("[tax-session] 号池快照缺少税局登录令牌，跳过拉取");
        return false;
    }
    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    // 关键：本地快照保留号池那份快照的时间戳（而不是写成“现在”）。
    // 否则本地时间永远比号池新，号池之后收到新登录快照也会被误判成旧稿永远拉不下来。
    let saved_at = if vault_saved_at > 0 { vault_saved_at } else { now_secs };
    let cookie_count = cookies.len();
    let ls_count = ls.as_object().map(|o| o.len()).unwrap_or(0);
    let snapshot = serde_json::json!({
        "cookieDomain": TAX_DOMAIN,
        "cookies": cookies,
        "localStorage": ls,
        "savedAt": saved_at,
    });
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    match std::fs::write(&path, snapshot.to_string()) {
        Ok(()) => {
            log::info!(
                "[tax-session] 已从管理员号池拉取税局会话: cookies={cookie_count} localStorage={ls_count}"
            );
            true
        }
        Err(e) => {
            log::warn!("[tax-session] 写入号池税局会话快照失败: {e}");
            false
        }
    }
}

/// 本站登录态晚到时的补推入口：直接读最近一份已验真落盘的本地快照补写号池，
/// 不依赖税局页面此刻仍打开着；失败保持待推状态，等下一轮 30 秒巡检再试。
async fn retry_pending_vault_push(app: &AppHandle) {
    if !VAULT_PUSH_PENDING.load(Ordering::SeqCst) {
        return;
    }
    if VAULT_RETRYING.swap(true, Ordering::SeqCst) {
        return;
    }
    let ok = retry_pending_vault_push_inner(app).await;
    VAULT_RETRYING.store(false, Ordering::SeqCst);
    if ok {
        VAULT_PUSH_PENDING.store(false, Ordering::SeqCst);
    }
}

async fn retry_pending_vault_push_inner(app: &AppHandle) -> bool {
    if crate::desktop_agent_bridge::agent_token(app).is_none() {
        return false;
    }
    let Ok(base) = app.path().app_local_data_dir() else {
        return false;
    };
    let Ok(raw) = std::fs::read_to_string(base.join("etax-session.json")) else {
        return false;
    };
    let Ok(snap) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return false;
    };
    let cookies = snap
        .get("cookies")
        .filter(|v| v.as_array().map(|a| !a.is_empty()).unwrap_or(false))
        .cloned();
    let ls = snap
        .get("localStorage")
        .filter(|v| v.is_object())
        .cloned();
    let (Some(cookies), Some(ls)) = (cookies, ls) else {
        return false;
    };
    let has_tpass_token = ls
        .get("xwcj_tpass_token")
        .and_then(|x| x.as_str())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);
    if !has_tpass_token {
        return false;
    }
    let saved_at = snap
        .get("savedAt")
        .and_then(|x| x.as_i64())
        .unwrap_or_else(|| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs() as i64)
                .unwrap_or(0)
        });
    push_snapshot_to_vault(app, &cookies, &ls, saved_at).await
}

/// 把已登录快照回写管理员号池（Cookie + localStorage）。只发计数日志，不打印任何票值。
async fn push_snapshot_to_vault(
    app: &AppHandle,
    cookies: &serde_json::Value,
    localStorage: &serde_json::Value,
    saved_at: i64,
) -> bool {
    let Some(token) = crate::desktop_agent_bridge::agent_token(app) else {
        // 没有本站登录票时先把待推标记立起来：主窗一登录，30 秒内自动补推。
        VAULT_PUSH_PENDING.store(true, Ordering::SeqCst);
        return false;
    };
    let api = crate::desktop_agent_bridge::api_base(app);
    let url = format!("{}/api/admin/tax-session/push", api.trim_end_matches('/'));
    let Ok(client) = reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(15))
        .build()
    else {
        VAULT_PUSH_PENDING.store(true, Ordering::SeqCst);
        return false;
    };
    let body = serde_json::json!({
        "accountKey": "admin",
        "cookies": cookies,
        "localStorage": localStorage,
        "savedAtEpoch": saved_at,
    });
    match client
        .post(&url)
        .bearer_auth(&token)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .body(body.to_string())
        .send()
        .await
    {
        Ok(resp) => {
            let status = resp.status();
            let text = resp.text().await.unwrap_or_default();
            if status.is_success() {
                VAULT_PUSH_PENDING.store(false, Ordering::SeqCst);
                log::info!(
                    "[tax-session] 已回写管理员号池: cookies={} localStorage={}",
                    cookies.as_array().map(|a| a.len()).unwrap_or(0),
                    localStorage.as_object().map(|o| o.len()).unwrap_or(0)
                );
                true
            } else {
                VAULT_PUSH_PENDING.store(true, Ordering::SeqCst);
                log::warn!(
                    "[tax-session] 回写管理员号池失败 HTTP {}: {}",
                    status.as_u16(),
                    text.chars().take(120).collect::<String>()
                );
                false
            }
        }
        Err(e) => {
            VAULT_PUSH_PENDING.store(true, Ordering::SeqCst);
            log::warn!("[tax-session] 回写管理员号池请求失败: {e}");
            false
        }
    }
}

fn enter_snapshot(label: &str) -> bool {
    let mut g = SNAPSHOT_BUSY.lock().unwrap_or_else(|e| e.into_inner());
    let map = g.get_or_insert_with(HashMap::new);
    if map.get(label).copied().unwrap_or(false) {
        return false;
    }
    map.insert(label.to_string(), true);
    true
}

fn leave_snapshot(label: &str) {
    let mut g = SNAPSHOT_BUSY.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(map) = g.as_mut() {
        map.insert(label.to_string(), false);
    }
}

/// 税局会话快照回写入口（停靠标签）：只读其自身 webview，异步落盘并回写号池。
pub(crate) fn save_snapshot(app: &AppHandle, tab_id: u64) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let Some(wv) = app.get_webview(&crate::embedded_browser_dock::webview_label(tab_id)) else {
            return;
        };
        let _ = save_snapshot_webview(&app, &wv).await;
    });
}

/// 把税局域 Cookie（含 HttpOnly）+ 当前 etax 页面 localStorage 落盘到 `etax-session.json`，
/// 并回写管理员号池；只有真实已登录态才写，登录页/失效页绝不覆盖。
pub(crate) async fn save_snapshot_webview(app: &AppHandle, wv: &Webview) -> bool {
    let label = wv.label().to_string();
    if !enter_snapshot(&label) {
        return false;
    }
    let result = save_snapshot_webview_inner(app, wv, &label).await;
    leave_snapshot(&label);
    result
}

async fn save_snapshot_webview_inner(app: &AppHandle, wv: &Webview, label: &str) -> bool {
    // 先验真实登录态：避免把 tpass 登录页/过期页的 cookie 与空 localStorage 当成新快照。
    if !probe_tax_auth(wv).await {
        log::info!("[tax-session] 当前页面不是有效已登录会话，跳过快照回写");
        return false;
    }
    let Ok(cookies) = wv.jar_cookies() else {
        return false;
    };
    let mut items: Vec<serde_json::Value> = Vec::new();
    for c in cookies {
        let domain = c.domain().unwrap_or("").to_string();
        if !domain.contains(TAX_DOMAIN) {
            continue;
        }
        let expires = match c.expires() {
            Some(tauri::webview::cookie::Expiration::DateTime(dt)) => dt.unix_timestamp(),
            _ => -1,
        };
        items.push(serde_json::json!({
            "name": c.name(),
            "value": c.value(),
            "domain": domain,
            "path": c.path().unwrap_or("/"),
            "secure": c.secure().unwrap_or(true),
            "httpOnly": c.http_only().unwrap_or(false),
            "expires": expires,
        }));
    }
    if items.is_empty() {
        return false;
    }
    let ls_js = r#"JSON.stringify((function(){var o={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k==="ihui_tax_keepalive")continue;o[k]=localStorage.getItem(k);}}catch(e){}return o;})())"#;
    let ls = crate::embedded_browser_agent::eval_json_on(wv, ls_js, Duration::from_secs(3))
        .await
        .unwrap_or(serde_json::Value::Null);
    let ls_obj = if ls.is_object() {
        ls
    } else {
        serde_json::json!({})
    };
    let has_tpass_token = ls_obj
        .get("xwcj_tpass_token")
        .and_then(|x| x.as_str())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);
    if !has_tpass_token {
        log::info!("[tax-session] 当前页面缺少税局登录令牌，跳过快照回写");
        return false;
    }
    let Ok(base) = app.path().app_local_data_dir() else {
        return false;
    };
    let path = base.join("etax-session.json");
    let saved_at: i64 = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let cookie_count = items.len();
    let ls_count = ls_obj.as_object().map(|o| o.len()).unwrap_or(0);
    let cookies_val = serde_json::Value::Array(items);
    let snapshot = serde_json::json!({
        "cookieDomain": TAX_DOMAIN,
        "cookies": cookies_val.clone(),
        "localStorage": ls_obj.clone(),
        "savedAt": saved_at,
    });
    if let Err(e) = std::fs::write(&path, snapshot.to_string()) {
        log::warn!("[tax-session] 税局会话快照写入失败: {e}");
        return false;
    }
    log::info!(
        "[tax-session] 税局会话快照已回写本地: cookies={cookie_count} localStorage={ls_count}"
    );
    let _ = push_snapshot_to_vault(app, &cookies_val, &ls_obj, saved_at).await;
    // 其他标签刚完成真实登录并回写新快照：立即把停在 tpass 登录页的隐藏保活窗拉回 etax。
    if label != KEEPER_WEBVIEW_LABEL {
        let app_kick = app.clone();
        // 用独立线程解开 async 递归类型环（save_snapshot → kick_keeper → handle → save_snapshot）。
        std::thread::spawn(move || {
            tauri::async_runtime::block_on(kick_keeper(&app_kick));
        });
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sso_bounce_url_targets_official_etax_sso_bridge() {
        let url = tax_sso_bounce_url().expect("应能生成官方单点登录桥接地址");
        assert_eq!(url.host_str(), Some("etax.jilin.chinatax.gov.cn"));
        assert_eq!(url.path(), "/mhzx/api/mh/tpass/ssoLogin");
        let query: HashMap<String, String> = url.query_pairs().into_owned().collect();
        assert_eq!(
            query.get("requestPath").map(String::as_str),
            Some("/mhsy/index")
        );
    }
}