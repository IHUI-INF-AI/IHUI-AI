// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! WorkBuddy / Trae「网页登录自动添加账号」——**项目内嵌浏览器版**(2026-10-16 改版)。
//!
//! Trae(2026-12-22 第 240 批补齐):读内嵌浏览器对 `api.trae.cn` 的 cookie jar(含
//! HttpOnly)→ Rust 侧 `POST /cloudide/api/v3/common/GetUserToken` 纯 Cookie 换 JWT →
//! 解出 uid/昵称/到期时刻。换票判据与号池 `trae-adapter.ts` 同源(同一端点、同一组
//! 站点身份头),前端 `checkinTraeWebLoginProbe()` / Magpie 登录面板据此把账号写入号池。
//!
//! ## 形态演进
//!
//! - 2026-10-12 初版:内嵌 WebView2 弹窗加载 www.workbuddy.cn,probe 从弹窗
//!   cookie jar(`cookies_for_url`)读登录态。
//! - 2026-10-15 改版:用户拍板「弹窗形式不对,应该是打开浏览器去扫码」,
//!   改外部真 Chrome 窗口 + CDP(`Storage.getCookies`)回收登录态。
//! - **2026-10-16 本版**:用户再拍板「要项目里内嵌的浏览器(遵循统一工程规范
//!   内嵌浏览器)」。内嵌形态回归,**窗口形态升级为完整浏览器**(不再是当年那个
//!   小弹窗:自绘工具条 + 地址栏 + 1280×860 窗口 + Chrome UA),登录态回收回到
//!   **内嵌窗 cookie jar**(`cookies_for_url`,含 HttpOnly)——与 10-12 初版同一机制,
//!   比 CDP 更直接:窗口就是我们自己的 webview,不需要绕调试协议。
//!
//! ## 链路
//!
//! 1. 前端调 `embedded_browser_open(WB_WEB_LOGIN_URL)` 在项目内嵌浏览器里打开
//!    **真实登录页**(扫码/账号密码);
//! 2. `checkin_workbuddy_web_login_probe()`:读内嵌窗 cookie jar → 过滤
//!    workbuddy.cn 域族 → Rust 侧直调 `/console/accounts` 验证登录态并取 uid/昵称;
//! 3. 验证通过 → 返回 {status:"ok", cookie, accounts},前端自动入库并
//!    `embedded_browser_close` 收尾。
//!    F-060 残留:整串 cookie 仍是入库契约的一部分(`checkin/page.tsx` 的
//!    `jwt: probe.cookie`),要收窄回传面必须与前端同批改,单侧删字段会让
//!    WorkBuddy 网页登录导入写出空 jwt。本文件只先收掉 `expect` 建客户端的 panic。
//!
//! 窗口开/关**不在此文件**:统一走 `embedded_browser` 模块(单一真相源,免得
//! 同一个窗口有两套建窗代码)。本文件只负责「探针 + 判据」。
//!
//! ## 服务端契约(2026-10-12 asar 独立分析实证,未变)
//!
//! 签到接口本域 `/v2/billing/meter/daily-checkin`;网页版全 Cookie 认证;
//! Cookie 30 天滚动,过期由签到 401 → SessionDead 永久冷却 → 提示重新网页登录。
//!
//! 判据与执行分离:纯函数(cookie 拼接/响应解析)在此文件可单测,
//! `#[tauri::command]` 只做编排。HTTP 用 reqwest(无 json feature,取 text 再解析,
//! 与 lib.rs 同一约束,不开第二份依赖)。

use std::sync::OnceLock;
use std::time::Duration;

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use serde::Serialize;
use tauri::Url;

use crate::checkin_capture::jwt_payload_user_id;
use crate::embedded_browser::active_webview;
use crate::IpcError;

/// 网页版站点根(本域 API 基址:/console/accounts、/v2/billing/meter/* 都挂在它下面)。
/// 注意:**不是**登录入口 —— 开窗用的是真实登录页 `WB_WEB_LOGIN_URL`
/// (https://www.workbuddy.cn/login/?platform=website&state=2&product=workbuddy&
/// redirect_uri=…,扫码/账号密码);裸 origin 是产品营销首页,没有登录入口
/// (2026-10-15 实证修正)。
pub const WB_WEB_ORIGIN: &str = "https://www.workbuddy.cn";
/// WorkBuddy 网页登录**真实登录页**(扫码/账号密码)。与前端 tauri-bridge.ts 的
/// `WB_WEB_LOGIN_URL` 逐字同值(一处语义两处定义:前端给主窗口流程开窗用,
/// Rust 给内嵌浏览器哨兵 `wb-checkin-login` 建窗用)。redirect_uri 指回本站首页,
/// 登录成功后落地;/login/ 之外的裸 origin 是营销首页,没有登录入口(2026-10-15 实证)。
pub const WB_WEB_LOGIN_URL: &str = "https://www.workbuddy.cn/login/?platform=website&state=2&product=workbuddy&redirect_uri=https%3A%2F%2Fwww.workbuddy.cn%2F";
/// /console/accounts 响应里取账号的 JSON 路径:data.accounts[]。
const ACCOUNTS_PATH: &str = "/console/accounts";
/// 轮询时把 cookie 换登录态的 HTTP 超时。
const PROBE_HTTP_TIMEOUT_SECS: u64 = 10;

// ---------------------------------------------------------------------------
// 纯函数(单测覆盖)
// ---------------------------------------------------------------------------

/// webview cookie jar → 请求头 Cookie 串("k=v; k2=v2")。空 jar 返回 None。
pub fn cookie_header_from_jar(cookies: &[tauri::webview::Cookie<'static>]) -> Option<String> {
    let parts: Vec<String> = cookies
        .iter()
        .filter(|c| !c.name().trim().is_empty())
        .map(|c| format!("{}={}", c.name(), c.value()))
        .collect();
    if parts.is_empty() {
        None
    } else {
        Some(parts.join("; "))
    }
}

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct WbWebAccount {
    pub uid: String,
    pub nickname: String,
}

/// 解析 /console/accounts 响应体 → 账号列表(uid 必填,nickname 是服务端明文)。
///
/// 响应结构双形态兼容(asar 侧 `http.get('/console/accounts')?.data?.accounts` 存在
/// axios 封装歧义:body 可能是 `{data:{accounts:[…]}}` 也可能直接 `{accounts:[…]}`)。
pub fn parse_accounts_body(body: &str) -> Vec<WbWebAccount> {
    let Ok(v) = serde_json::from_str::<serde_json::Value>(body) else {
        return Vec::new();
    };
    let list = v
        .get("data")
        .and_then(|d| d.get("accounts"))
        .or_else(|| v.get("accounts"))
        .and_then(|a| a.as_array());
    let Some(list) = list else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for item in list {
        let Some(uid) = item
            .get("uid")
            .and_then(|u| u.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        // nickname 服务端返回明文字符串;个别环境可能是 {$wbEncrypted} 信封 → 降级空串
        let nickname = item
            .get("nickname")
            .and_then(|n| n.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        out.push(WbWebAccount {
            uid: uid.to_string(),
            nickname,
        });
    }
    out
}

/// 用 Cookie 直调本域签到状态接口,验证「网页登录态能否驱动签到」。
///
/// 背景:签到 UI 只在桌面客户端(asar 实证),网页版 bundle 无 meter 端点 ⇒
/// 「Cookie 能否过 /v2/billing/meter/* 的鉴权」没有静态证据,只能真机探。
/// 该自检在 probe 的 ok 分支执行:200 ⇒ cookie_checkin_ok=true;401/403 ⇒ false
/// (登录态本身有效但签到接口不认 Cookie,前端如实告知用户);网络/其它 ⇒ None(未知)。
pub async fn probe_cookie_checkin(cookie_header: &str) -> Option<bool> {
    // 出站前过出口门(Z17 与 CLI 同源腿):被拒 ⇒ 报「未知」而不是伪报「登录态无效」,
    // 理由已具名出声(见 egress_gate::report_egress_warnings)。
    crate::egress_gate::guard_egress_target(&format!("{WB_WEB_ORIGIN}/v2/billing/meter/checkin-status")).ok()?;
    let resp = shared_client()
        .ok()?
        .post(format!("{WB_WEB_ORIGIN}/v2/billing/meter/checkin-status"))
        .header("accept", "application/json")
        .header("content-type", "application/json")
        .header("cookie", cookie_header)
        .header(
            "user-agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Desktop-Checkin",
        )
        .body("{}".to_string())
        .send()
        .await
        .ok()?;
    Some(matches!(resp.status().as_u16(), 200..=299))
}

// ---------------------------------------------------------------------------
// 探测结果(前端契约)
// ---------------------------------------------------------------------------

/// 「带 Cookie 直调服务端」的判定产物:账号列表 + 登录态能否驱动签到(实测;
/// None=网络原因未判定)。纯探测函数与命令共用,便于单测与两处入口复用。
pub struct ProbeOutcome {
    pub accounts: Vec<WbWebAccount>,
    pub cookie_checkin_ok: Option<bool>,
}

/// 带 Cookie 直调 `/console/accounts` 取账号 + 自检签到接口可用性。
///
/// 两条入口共用:①`checkin_workbuddy_web_login_probe`(读内嵌窗 cookie jar);
/// ②`checkin_workbuddy_web_login_probe_cookie`(用户粘贴的 Cookie,主窗专用)。
/// 判据与编排分离:本函数只做 HTTP + 解析,不碰任何 webview 状态。
pub async fn probe_cookie_accounts(cookie_header: &str) -> Result<ProbeOutcome, String> {
    let target = format!("{WB_WEB_ORIGIN}{ACCOUNTS_PATH}");
    if let Err(denied) = crate::egress_gate::guard_egress_target(&target) {
        return Err(format!("出口门拒绝该目标: {denied}"));
    }
    let resp = shared_client()?
        .get(format!("{WB_WEB_ORIGIN}{ACCOUNTS_PATH}"))
        .header("accept", "application/json")
        .header("cookie", cookie_header)
        .header(
            "user-agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Desktop-Checkin",
        )
        .send()
        .await
        .map_err(|e| format!("登录态验证请求失败: {e}"))?;
    match resp.status().as_u16() {
        200 => {
            let body = resp.text().await.unwrap_or_default();
            let accounts = parse_accounts_body(&body);
            if accounts.is_empty() {
                // 200 但解析不到账号:结构不符或登录态名存实亡
                return Err("登录态已失效(服务端未返回账号)".to_string());
            }
            let cookie_checkin_ok = probe_cookie_checkin(cookie_header).await;
            Ok(ProbeOutcome {
                accounts,
                cookie_checkin_ok,
            })
        }
        401 | 403 => Err("Cookie 未登录或已过期".to_string()),
        s => Err(format!("登录态验证失败(HTTP {s})")),
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum WebLoginProbe {
    /// 内嵌浏览器窗口已不在(用户关闭了窗口)。前端提示可重开。
    NoWindow,
    /// 窗口在,但 cookie jar 还没有 workbuddy.cn 域族的任何 cookie(未登录/加载中)。
    NoCookie,
    /// 有 cookie 但服务端说未登录(登录中/会话失效)。`message` 带原因
    /// (2026-10-18:粘贴路径要把「Cookie 无效/已过期」如实告知用户)。
    NotLoggedIn { message: String },
    /// 验证通过:cookie + 账号齐全,前端可自动回填。
    /// `cookie_checkin_ok`:网页登录态能否驱动签到接口(实测;None=网络原因未判定)。
    /// `cookie`(F-060):前端入库契约消费该字段(`jwt: probe.cookie`),故仍随 IPC
    /// 回传;收窄为"只留 Rust"需前后端同批改,单侧删字段会写出空 jwt。
    Ok {
        cookie: String,
        accounts: Vec<WbWebAccount>,
        cookie_checkin_ok: Option<bool>,
    },
    /// 本地/网络错误。
    Error { message: String },
}

/// 构建 HTTP 客户端(可失败,不 panic):非法配置 ⇒ Err 由调用方决定降级口径。
fn build_client(builder: reqwest::ClientBuilder) -> Result<reqwest::Client, String> {
    builder
        .timeout(Duration::from_secs(PROBE_HTTP_TIMEOUT_SECS))
        .build()
        .map_err(|e| format!("HTTP 客户端初始化失败: {e}"))
}

/// 进程内共享客户端(首次构建失败的结果一并缓存,避免每轮重试重建)。
fn shared_client() -> Result<&'static reqwest::Client, String> {
    static CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();
    CLIENT
        .get_or_init(|| build_client(reqwest::Client::builder()))
        .as_ref()
        .map_err(|e| e.clone())
}

// ---------------------------------------------------------------------------
// #[tauri::command] 薄胶水
// ---------------------------------------------------------------------------

/// 轮询探测(2026-10-16 内嵌浏览器版):读内嵌窗 cookie jar →
/// Rust 侧 GET /console/accounts 验证登录态并取账号。
///
/// 窗口由 `embedded_browser_open` 建(本文件不建窗:单一真相源)。
#[tauri::command]
pub async fn checkin_workbuddy_web_login_probe(app: tauri::AppHandle) -> Result<WebLoginProbe, IpcError> {
    let Some(win) = active_webview(&app) else {
        return Ok(WebLoginProbe::NoWindow);
    };
    let url = Url::parse(&format!("{WB_WEB_ORIGIN}/"))
        .map_err(|e| IpcError::internal(format!("URL 解析失败: {e}")))?;
    let cookies = win
        .cookies_for_url(url)
        .map_err(|e| IpcError::internal(format!("读取登录 Cookie 失败: {e}")))?;
    let Some(cookie_header) = cookie_header_from_jar(&cookies) else {
        // 加载诊断:无 cookie 有两种成因 —— 页面没加载出来(导航未发生/失败,
        // 窗口白屏)与已加载但用户还没登录。前者若继续按 NoCookie 等待,用户对
        // 着一扇白屏无限转圈;用当前地址把两者分开:窗口 URL 不在 workbuddy.cn
        // 域族(含子域,登录会跳子域)内 ⇒ 导航没成功,如实报错让用户重开。
        let navigated = win
            .url()
            .map(|u| {
                u.host_str()
                    .map(|h| h == "workbuddy.cn" || h.ends_with(".workbuddy.cn"))
                    .unwrap_or(false)
            })
            .unwrap_or(false);
        if !navigated {
            let current = win
                .url()
                .map(|u| u.to_string())
                .unwrap_or_else(|_| "<地址不可读>".to_string());
            return Ok(WebLoginProbe::Error {
                message: format!(
                    "登录页面还没加载成功(内嵌浏览器当前地址:{current})。请关闭后重试,或检查网络能否访问 www.workbuddy.cn。"
                ),
            });
        }
        return Ok(WebLoginProbe::NoCookie);
    };

    match probe_cookie_accounts(&cookie_header).await {
        Ok(outcome) => Ok(WebLoginProbe::Ok {
            cookie: cookie_header,
            accounts: outcome.accounts,
            cookie_checkin_ok: outcome.cookie_checkin_ok,
        }),
        Err(msg) => Ok(WebLoginProbe::NotLoggedIn {
            message: msg,
        }),
    }
}

/// 用**用户粘贴的 Cookie**直探测(2026-10-18 主窗默认浏览器版收尾):
/// 默认浏览器登录后应用读不到它的 cookie jar(浏览器安全隔离),由用户把 Cookie
/// 粘过来;粘贴路径与内嵌路径共用同一个服务端探测 ⇒ 同样能取到 uid/昵称,
/// 「记录好账号」不因入口不同而缺位。探测不到账号 ⇒ NotLoggedIn(带原因),
/// 前端如实拒绝入库,不落无名账号。
#[tauri::command]
pub async fn checkin_workbuddy_web_login_probe_cookie(
    cookie: String,
) -> Result<WebLoginProbe, IpcError> {
    let cookie_header = cookie.trim().replace('\n', " ");
    if cookie_header.is_empty() {
        return Ok(WebLoginProbe::NotLoggedIn {
            message: "Cookie 为空".to_string(),
        });
    }
    match probe_cookie_accounts(&cookie_header).await {
        Ok(outcome) => Ok(WebLoginProbe::Ok {
            cookie: cookie_header,
            accounts: outcome.accounts,
            cookie_checkin_ok: outcome.cookie_checkin_ok,
        }),
        Err(msg) => Ok(WebLoginProbe::NotLoggedIn { message: msg }),
    }
}

// ---------------------------------------------------------------------------
// Trae 网页登录探针(2026-12-22 第 240 批):Cookie → GetUserToken → JWT
// ---------------------------------------------------------------------------

/// Trae web 换票端点(与 `apps/api/src/services/upstream-adapters/trae-adapter.ts`
/// 的 `TRAE_GET_USER_TOKEN_URL` 逐字同值;线上实证纯 Cookie 无 body 无 Authorization)。
pub const TRAE_GET_USER_TOKEN_URL: &str =
    "https://api.trae.cn/cloudide/api/v3/common/GetUserToken";
/// 换票请求的站点身份(请求出自 work.trae.cn 页面,与 chat 的 solo.trae.cn 不同源)。
const TRAE_WEB_LOGIN_ORIGIN: &str = "https://work.trae.cn";
/// 换票 Cookie 的作用域(读内嵌浏览器对 API 域的 cookie jar,含 HttpOnly)。
const TRAE_API_ORIGIN: &str = "https://api.trae.cn";
const TRAE_WEB_USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TraeTokenInfo {
    pub token: String,
    pub uid: String,
    pub nickname: String,
    pub expires_at: Option<i64>,
}

/// Trae 网页登录探测结果(与前端 `TraeWebLoginProbe` 逐态对齐)。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum TraeWebLoginProbe {
    NoWindow,
    NoCookie,
    NotLoggedIn { message: String },
    Ok {
        token: String,
        uid: String,
        nickname: String,
        /// 后端入库契约需要它落 cookiesEnc(后续到期靠 Cookie→GetUserToken 自续),
        /// 与 WorkBuddy 探针同一取舍:凭据只经 IPC 回给已授权的桌面页面,落库即加密。
        cookie: String,
        /// 上游未给/JWT 无 exp 时省略字段(对齐前端 `expires_at?: number`,不伪造)。
        #[serde(skip_serializing_if = "Option::is_none")]
        expires_at: Option<i64>,
    },
    Error { message: String },
}

enum TraeProbeFailure {
    NotLoggedIn(String),
    Error(String),
}

fn host_is_trae(host: &str) -> bool {
    let h = host.trim().to_ascii_lowercase();
    ["trae.cn", "trae.com", "trae.ai"]
        .iter()
        .any(|d| h == *d || h.ends_with(&format!(".{d}")))
}

fn decode_jwt_payload(token: &str) -> Option<serde_json::Value> {
    let raw = token.trim().strip_prefix("Cloud-IDE-JWT ").unwrap_or(token.trim());
    let payload = raw.split('.').nth(1)?;
    let decoded = URL_SAFE_NO_PAD
        .decode(payload.trim_end_matches('='))
        .ok()?;
    serde_json::from_slice(&decoded).ok()
}

fn scalar_text(v: &serde_json::Value) -> Option<String> {
    match v {
        serde_json::Value::String(s) => {
            let trimmed = s.trim();
            (!trimmed.is_empty()).then(|| trimmed.to_string())
        }
        serde_json::Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

fn pick_text(obj: &serde_json::Value, keys: &[&str]) -> Option<String> {
    let map = obj.as_object()?;
    for k in keys {
        if let Some(v) = map.get(*k).and_then(scalar_text) {
            return Some(v);
        }
    }
    None
}

fn extract_trae_nickname(payload: Option<&serde_json::Value>) -> Option<String> {
    const KEYS: &[&str] = &[
        "nickname",
        "nick_name",
        "nickName",
        "name",
        "display_name",
        "displayName",
        "phone",
        "phone_number",
        "mobile",
        "email",
        "username",
        "account",
        "preferred_username",
    ];
    let p = payload?;
    let mut containers = vec![p];
    for nested in ["data", "user", "account", "profile"] {
        if let Some(obj) = p.get(nested) {
            containers.push(obj);
        }
    }
    containers.into_iter().find_map(|obj| pick_text(obj, KEYS))
}

/// 到期时刻只认 Unix 秒/毫秒(数字或数字串);ISO 串或其它形态返回 None,
/// 由 JWT `exp` 兜底,不伪造到期时间。
fn parse_expires_epoch(v: &serde_json::Value) -> Option<i64> {
    let n = match v {
        serde_json::Value::Number(n) => n.as_f64()?,
        serde_json::Value::String(s) => s.trim().parse::<f64>().ok()?,
        _ => return None,
    };
    if !n.is_finite() || n <= 0.0 {
        return None;
    }
    let secs = if n < 1e12 { n } else { n / 1000.0 };
    Some(secs.floor() as i64)
}

/// 解析 GetUserToken 响应(线上实证:`{ Result: { Token, ExpiredAt, UserID, TenantID } }`)。
///
/// Token 缺失/非 JSON ⇒ Err(调用方展示 Error,不假装还在登录中)。uid 以 JWT payload
/// 为准(data.id → auth_id → sub,复用签到采集同源判据 `jwt_payload_user_id`),
/// 解不出再用响应 `Result.UserID` 兜底。昵称取 JWT 内身份字段,全无则回落到 uid。
pub fn parse_trae_get_user_token_body(body: &str) -> Result<TraeTokenInfo, String> {
    let v: serde_json::Value =
        serde_json::from_str(body).map_err(|_| "GetUserToken 响应不是合法 JSON".to_string())?;
    let result = v
        .get("Result")
        .or_else(|| v.get("result"))
        .filter(|x| x.is_object());
    let container = result.unwrap_or(&v);
    let token = pick_text(container, &["Token", "token"])
        .or_else(|| pick_text(&v, &["Token", "token"]))
        .ok_or_else(|| "GetUserToken 响应缺少 Token".to_string())?;
    let payload = decode_jwt_payload(&token);
    let uid = jwt_payload_user_id(&token)
        .or_else(|| pick_text(container, &["UserID", "userId", "user_id"]))
        .or_else(|| pick_text(&v, &["UserID", "userId", "user_id"]))
        .ok_or_else(|| "GetUserToken 响应缺少可解析的用户 ID".to_string())?;
    let nickname = extract_trae_nickname(payload.as_ref()).unwrap_or_else(|| uid.clone());
    let expires_at = container
        .get("ExpiredAt")
        .or_else(|| container.get("TokenExpireAt"))
        .and_then(parse_expires_epoch)
        .or_else(|| {
            payload
                .as_ref()
                .and_then(|p| p.get("exp"))
                .and_then(serde_json::Value::as_i64)
        });
    Ok(TraeTokenInfo {
        token,
        uid,
        nickname,
        expires_at,
    })
}

async fn probe_trae_cookie_accounts(
    cookie_header: &str,
) -> Result<TraeTokenInfo, TraeProbeFailure> {
    if let Err(denied) = crate::egress_gate::guard_egress_target(TRAE_GET_USER_TOKEN_URL) {
        return Err(TraeProbeFailure::Error(format!(
            "出口门拒绝该目标: {denied}"
        )));
    }
    let client = shared_client().map_err(TraeProbeFailure::Error)?;
    let resp = client
        .post(TRAE_GET_USER_TOKEN_URL)
        .header("content-type", "application/json")
        .header("cookie", cookie_header)
        .header("origin", TRAE_WEB_LOGIN_ORIGIN)
        .header("referer", format!("{TRAE_WEB_LOGIN_ORIGIN}/"))
        .header("user-agent", TRAE_WEB_USER_AGENT)
        .send()
        .await
        .map_err(|e| TraeProbeFailure::Error(format!("Trae 登录态验证请求失败: {e}")))?;
    let status = resp.status().as_u16();
    match status {
        200..=299 => {
            let body = resp.text().await.unwrap_or_default();
            parse_trae_get_user_token_body(&body).map_err(|e| {
                TraeProbeFailure::Error(format!("Trae 登录态响应异常: {e}"))
            })
        }
        401 | 403 => Err(TraeProbeFailure::NotLoggedIn(
            "Cookie 未登录或已过期".to_string(),
        )),
        s => Err(TraeProbeFailure::Error(format!(
            "Trae 登录态验证失败(HTTP {s})"
        ))),
    }
}

/// 轮询探测(内嵌浏览器版):读内嵌窗对 api.trae.cn 的 cookie jar →
/// Rust 侧 POST GetUserToken 换 JWT → 解 uid/昵称/到期时刻。
///
/// 窗口由 `embedded_browser_open(TRAE_WEB_LOGIN_URL)` 建(本文件不建窗)。
#[tauri::command]
pub async fn checkin_trae_web_login_probe(
    app: tauri::AppHandle,
) -> Result<TraeWebLoginProbe, IpcError> {
    let Some(win) = active_webview(&app) else {
        return Ok(TraeWebLoginProbe::NoWindow);
    };
    let url = Url::parse(&format!("{TRAE_API_ORIGIN}/"))
        .map_err(|e| IpcError::internal(format!("URL 解析失败: {e}")))?;
    let cookies = win
        .cookies_for_url(url)
        .map_err(|e| IpcError::internal(format!("读取登录 Cookie 失败: {e}")))?;
    let Some(cookie_header) = cookie_header_from_jar(&cookies) else {
        let navigated = win
            .url()
            .map(|u| host_is_trae(u.host_str().unwrap_or("")))
            .unwrap_or(false);
        if !navigated {
            let current = win
                .url()
                .map(|u| u.to_string())
                .unwrap_or_else(|_| "<地址不可读>".to_string());
            return Ok(TraeWebLoginProbe::Error {
                message: format!(
                    "登录页面还没加载成功(内嵌浏览器当前地址:{current})。请关闭后重试,或检查网络能否访问 www.trae.cn。"
                ),
            });
        }
        return Ok(TraeWebLoginProbe::NoCookie);
    };
    match probe_trae_cookie_accounts(&cookie_header).await {
        Ok(info) => Ok(TraeWebLoginProbe::Ok {
            token: info.token,
            uid: info.uid,
            nickname: info.nickname,
            cookie: cookie_header,
            expires_at: info.expires_at,
        }),
        Err(TraeProbeFailure::NotLoggedIn(message)) => {
            Ok(TraeWebLoginProbe::NotLoggedIn { message })
        }
        Err(TraeProbeFailure::Error(message)) => Ok(TraeWebLoginProbe::Error { message }),
    }
}

// ================== 单测(纯判据区) ==================

#[cfg(test)]
mod tests {
    use super::*;
    use base64::Engine as _;

    #[test]
    fn cookie_header_from_jar_empty_and_filled() {
        // 空 jar ⇒ None(前端按 NoCookie 处理)
        assert!(cookie_header_from_jar(&[]).is_none());
        // 空名 cookie 跳过(防御:jar 里偶有畸形项)
        // Cookie::build 收 `Into<Cookie>`(元组 (name, value) 即其中一种),再链式设域/路径
        let c = |n: &str, v: &str| {
            tauri::webview::Cookie::build((n.to_string(), v.to_string()))
                .domain("www.workbuddy.cn")
                .path("/")
                .build()
        };
        let jar = vec![c("session_id", "abc123"), c("wb_uid", "u-1"), c("", "skip")];
        let header = cookie_header_from_jar(&jar).expect("jar 非空");
        assert_eq!(header, "session_id=abc123; wb_uid=u-1");
    }

    #[test]
    fn parse_accounts_body_ok_shape() {
        let body = r#"{"code":0,"data":{"accounts":[
            {"uid":"14f939c3-889b-4ea2-88b7-ca4582f3b435","nickname":"李总","uin":"330100052422"},
            {"uid":"","nickname":"缺失 uid 应跳过"}
        ]}}"#;
        let accounts = parse_accounts_body(body);
        assert_eq!(accounts.len(), 1);
        assert_eq!(accounts[0].uid, "14f939c3-889b-4ea2-88b7-ca4582f3b435");
        assert_eq!(accounts[0].nickname, "李总");
    }

    #[test]
    fn parse_accounts_body_bad_shapes() {
        // 非 JSON
        assert!(parse_accounts_body("<html>401</html>").is_empty());
        // 缺 data.accounts
        assert!(parse_accounts_body(r#"{"code":401,"msg":"unauthorized"}"#).is_empty());
        // accounts 非 list
        assert!(parse_accounts_body(r#"{"data":{"accounts":null}}"#).is_empty());
    }

    #[test]
    fn parse_accounts_body_top_level_accounts_fallback() {
        // 响应结构双形态:axios 封装歧义下 body 可能直接是顶层 accounts
        let body = r#"{"accounts":[{"uid":"u-top","nickname":"顶层"}]}"#;
        let accounts = parse_accounts_body(body);
        assert_eq!(accounts.len(), 1);
        assert_eq!(accounts[0].uid, "u-top");
        assert_eq!(accounts[0].nickname, "顶层");
    }

    #[test]
    fn ok_probe_serialization_matches_frontend_contract() {
        // F-060:前端 `importWbProbeAccounts` 用 `jwt: probe.cookie` 入库,
        // 故 cookie 必须仍在 IPC 载荷里(单侧删字段会写出空 jwt)。
        let raw = "session_id=SECRET-TOKEN-abc123; wb_uid=u-1; wb_uin=330100052422";
        let probe = WebLoginProbe::Ok {
            cookie: raw.to_string(),
            accounts: vec![WbWebAccount {
                uid: "u-1".to_string(),
                nickname: "李总".to_string(),
            }],
            cookie_checkin_ok: Some(true),
        };
        let json = serde_json::to_value(&probe).expect("WebLoginProbe 应可序列化");
        assert_eq!(json["status"], "ok");
        assert_eq!(json["cookie"], raw, "前端入库契约依赖该字段");
        assert_eq!(json["accounts"][0]["uid"], "u-1");
        assert_eq!(json["cookie_checkin_ok"], true);
    }

    #[test]
    fn build_client_invalid_config_returns_err_not_panic() {
        // 非法默认 User-Agent(含换行)会记入 builder 配置错误 → build() 返回 Err;
        // 旧实现 `.expect(...)` 在此处会 panic,新实现必须走 Err 传播。
        let built = build_client(reqwest::Client::builder().user_agent("bad\nagent"));
        assert!(built.is_err(), "非法配置应返回 Err 而非 panic");
    }

    fn fake_jwt(payload: serde_json::Value) -> String {
        let header = URL_SAFE_NO_PAD.encode(b"{\"alg\":\"none\"}");
        let body = URL_SAFE_NO_PAD.encode(payload.to_string().as_bytes());
        format!("{header}.{body}.sig")
    }

    #[test]
    fn trae_parse_body_ok_shape_and_serialization() {
        let jwt = fake_jwt(serde_json::json!({
            "data": {"id": 123456789},
            "nickname": "李总",
            "exp": 1_799_500_000
        }));
        let body = serde_json::json!({
            "Result": {"Token": jwt, "ExpiredAt": 1_799_000_000_000i64, "UserID": "other"}
        })
        .to_string();
        let info = parse_trae_get_user_token_body(&body).expect("应解析成功");
        assert_eq!(info.token, jwt);
        assert_eq!(info.uid, "123456789");
        assert_eq!(info.nickname, "李总");
        assert_eq!(info.expires_at, Some(1_799_000_000));

        let probe = TraeWebLoginProbe::Ok {
            token: info.token.clone(),
            uid: info.uid.clone(),
            nickname: info.nickname.clone(),
            cookie: "sessionid=trae-abc; uid_tt=u-1".to_string(),
            expires_at: info.expires_at,
        };
        let json = serde_json::to_value(&probe).expect("应可序列化");
        assert_eq!(json["status"], "ok");
        assert_eq!(json["token"], jwt);
        assert_eq!(json["uid"], "123456789");
        assert_eq!(json["nickname"], "李总");
        assert_eq!(json["cookie"], "sessionid=trae-abc; uid_tt=u-1");
        assert_eq!(json["expires_at"], 1_799_000_000i64);
    }

    #[test]
    fn trae_parse_body_falls_back_to_jwt_exp_and_sub_uid() {
        let jwt = fake_jwt(serde_json::json!({
            "sub": "2ea8afb3-1111-2222-3333-444455556666",
            "exp": 1_800_000_000
        }));
        let info = parse_trae_get_user_token_body(&format!(r#"{{"Result":{{"Token":"{jwt}"}}}}"#))
            .expect("应解析成功");
        assert_eq!(info.uid, "2ea8afb3-1111-2222-3333-444455556666");
        assert_eq!(info.nickname, info.uid, "无身份字段时昵称回落 uid");
        assert_eq!(info.expires_at, Some(1_800_000_000));
    }

    #[test]
    fn trae_parse_body_nickname_prefers_phone_and_user_id_fallback() {
        let jwt = fake_jwt(serde_json::json!({"auth_id": "auth-7", "phone": "13800000000"}));
        let body = format!(r#"{{"result":{{"token":"{jwt}","user_id":"fallback"}}}}"#);
        let info = parse_trae_get_user_token_body(&body).expect("应解析成功");
        assert_eq!(info.uid, "auth-7");
        assert_eq!(info.nickname, "13800000000");
        assert_eq!(info.expires_at, None);
    }

    #[test]
    fn trae_parse_body_rejects_missing_token_or_bad_json() {
        assert!(parse_trae_get_user_token_body("<html>401</html>").is_err());
        assert!(parse_trae_get_user_token_body(r#"{"Result":{}}"#).is_err());
        // JWT 里既无 data.id/auth_id/sub,响应也没有 UserID ⇒ 不落无名账号
        let jwt = fake_jwt(serde_json::json!({"exp": 1_800_000_000}));
        let body = format!(r#"{{"Result":{{"Token":"{jwt}"}}}}"#);
        assert!(parse_trae_get_user_token_body(&body).is_err());
    }

    #[test]
    fn trae_host_matching_and_probe_tags() {
        assert!(host_is_trae("www.trae.cn"));
        assert!(host_is_trae("api.trae.cn"));
        assert!(host_is_trae("trae.ai"));
        assert!(!host_is_trae("evil-trae.cn"));
        assert_eq!(
            serde_json::to_value(TraeWebLoginProbe::NoCookie)
                .unwrap()
                .get("status")
                .and_then(|v| v.as_str()),
            Some("no_cookie")
        );
        let ok_no_exp = serde_json::to_value(TraeWebLoginProbe::Ok {
            token: "jwt".into(),
            uid: "u".into(),
            nickname: "u".into(),
            cookie: "c=1".into(),
            expires_at: None,
        })
        .unwrap();
        assert!(ok_no_exp.get("expires_at").is_none(), "无到期时省略字段");
    }
}
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
