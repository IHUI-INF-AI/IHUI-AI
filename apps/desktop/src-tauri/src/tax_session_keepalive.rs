// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 税局会话保活（2026-12-17 立，`tax_session_keepalive`）。
//!
//! 目标：一次登录 → 之后每次打开桌面端/内置浏览器都是已登录态，会话不掉。
//!
//! 三件事，缺一不可：
//! ① **同源心跳**：税局（吉林省电子税务局，新电局）的服务端会话靠访问滑动续期；
//!    而税局前置 WAF（HTTP 412 动态挑战）只认真实浏览器上下文里发出的请求 ——
//!    服务端直连一律 412。所以心跳必须从页面里发：停在税局域的停靠标签每 8 分钟
//!    同源 GET 一次门户接口（`/mhzx/api/mh/mhsy/getUserInfo`），会话持续被续期。
//! ② **会话票转持久**：税局的关键 Cookie（tpass 票据等）是会话级（无过期时间），
//!    WebView2 关窗时会直接丢掉。每轮保活把 chinatax 域内的会话级票续成 30 天持久、
//!    剩余不足 7 天的续回 30 天（复用 store_browser 的续期判据，只动过期时间）。
//! ③ **快照落盘**：把 chinatax 域的 Cookie（含 HttpOnly）+ 页面 localStorage 写到
//!    应用本地数据目录的 `etax-session.json`；下次启动进税局域时 `seed_tax_session`
//!    按快照补种 ⇒ 即便 profile 被清/换机，凭票直接进，不用再扫码/验证码。
//!
//! 页面内运行态挂在 `window.__ihuiTaxKeepalive`（beats/ok/fail/lastStatus/lastAt）。

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager};
use crate::store_browser::CookieJar;

/// 保活环间隔：8 分钟（税局会话空闲超时按分钟计，8 分钟留足余量且不形成机器特征）。
const TAX_KEEPALIVE_INTERVAL: Duration = Duration::from_secs(8 * 60);
const TAX_DOMAIN: &str = "chinatax.gov.cn";

static STARTED: AtomicBool = AtomicBool::new(false);

/// 注入税局页面的保活心跳（幂等：已装过直接 return）。
/// 同源 fetch 带 15 秒超时，绝不无限挂起；结果只写页面内存 + `ihui_tax_keepalive` 一项轻量 localStorage。
pub(crate) const TAX_KEEPALIVE_SCRIPT: &str = r#"
(function () {
  if (window.__ihuiTaxKeepalive && window.__ihuiTaxKeepalive.timer) return;
  var kb = { startedAt: Date.now(), beats: 0, ok: 0, fail: 0, lastStatus: null, lastAt: null };
  kb.timer = setInterval(function () { kb.beat && kb.beat(); }, 480000);
  kb.beat = function () {
    try {
      return fetch("/mhzx/api/mh/mhsy/getUserInfo", {
        credentials: "include",
        cache: "no-store",
        signal: (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(15000) : undefined
      }).then(function (r) {
        kb.beats++; kb.lastStatus = r.status; kb.lastAt = Date.now();
        if (r.ok) { kb.ok++; } else { kb.fail++; }
        try { localStorage.setItem("ihui_tax_keepalive", JSON.stringify({ beats: kb.beats, ok: kb.ok, fail: kb.fail, lastStatus: kb.lastStatus, lastAt: kb.lastAt })); } catch (e) {}
        return kb.lastStatus;
      }).catch(function (e) {
        kb.fail++; kb.lastAt = Date.now(); kb.lastError = String(e);
        return 0;
      });
    } catch (e) { kb.fail++; return 0; }
  };
  window.__ihuiTaxKeepalive = kb;
  kb.beat();
})();
"#;

/// 进程内只启动一次：每 8 分钟对停在税局域的停靠标签做一轮保活。
pub(crate) fn ensure_started(app: &AppHandle) {
    if STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(TAX_KEEPALIVE_INTERVAL);
        tick(&app);
    });
}

fn tick(app: &AppHandle) {
    for (id, url) in crate::embedded_browser_dock::tab_urls(app) {
        if !url.contains(TAX_DOMAIN) {
            continue;
        }
        let Some(wv) = app.get_webview(&crate::embedded_browser_dock::webview_label(id)) else {
            continue;
        };
        // 失焦/最小化时 WebView2 可能被挂起，先唤醒再投脚本。
        crate::embedded_browser::set_suspend(&wv, false);
        crate::embedded_browser::set_memory_low(&wv, false);
        let renewed = crate::store_browser::renew_tax_cookies(&wv);
        if renewed > 0 {
            log::info!("[tax-session] 税局会话 Cookie 续期为 30 天持久 {renewed} 枚 (tab {id})");
        }
        // 先确保心跳脚本在（页面重载后可能已丢），再打一拍。
        let _ = wv.eval(TAX_KEEPALIVE_SCRIPT);
        let _ = wv.eval(
            "window.__ihuiTaxKeepalive && window.__ihuiTaxKeepalive.beat && window.__ihuiTaxKeepalive.beat();",
        );
        save_snapshot(app, id);
    }
}

/// 从管理员号池拉取已托管的税局会话快照，写入本地 `etax-session.json`。
///
/// 链路：任意合法载体（桌面端内置浏览器 / 豆包内置浏览器）登录一次 → 税局票存进
/// admin 号池 → 桌面端内置浏览器打开税局域时自动补种 ⇒ 免账号/验证码/短信直接进门户。
/// 比较两边新鲜度：本地快照不存在/损坏/比号池旧才覆盖；本地刚保活回写的不被旧号池顶掉。
pub(crate) async fn pull_from_vault(app: &AppHandle) -> bool {
    let Ok(base_dir) = app.path().app_local_data_dir() else {
        return false;
    };
    let path = base_dir.join("etax-session.json");
    let local_saved_at: i64 = if path.exists() {
        std::fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
            .and_then(|v| v.get("savedAt").and_then(|x| x.as_i64()))
            .unwrap_or(0)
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
        log::info!("[tax-session] 本地税局会话快照不比号池旧，跳过拉取");
        return false;
    }
    let ls = data
        .get("localStorage")
        .filter(|x| x.is_object())
        .cloned()
        .unwrap_or_else(|| serde_json::json!({}));
    let saved_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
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

/// 把税局域 Cookie（含 HttpOnly）+ 页面 localStorage 落盘到 `etax-session.json`，
/// 供下次启动 `seed_tax_session` 补种。只写文件、不打印任何票值。
pub(crate) fn save_snapshot(app: &AppHandle, tab_id: u64) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let Some(wv) = app.get_webview(&crate::embedded_browser_dock::webview_label(tab_id)) else {
            return;
        };
        let Ok(cookies) = wv.jar_cookies() else {
            return;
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
            return;
        }
        let ls_js = r#"JSON.stringify((function(){var o={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k==="ihui_tax_keepalive")continue;o[k]=localStorage.getItem(k);}}catch(e){}return o;})())"#;
        let ls = crate::embedded_browser_agent::eval_json_on(&wv, ls_js, Duration::from_secs(3))
            .await
            .unwrap_or(serde_json::Value::Null);
        let ls_obj = if ls.is_object() {
            ls
        } else {
            serde_json::json!({})
        };
        let Ok(base) = app.path().app_local_data_dir() else {
            return;
        };
        let path = base.join("etax-session.json");
        let saved_at = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let cookie_count = items.len();
        let ls_count = ls_obj.as_object().map(|o| o.len()).unwrap_or(0);
        let snapshot = serde_json::json!({
            "cookieDomain": TAX_DOMAIN,
            "cookies": items,
            "localStorage": ls_obj,
            "savedAt": saved_at,
        });
        match std::fs::write(&path, snapshot.to_string()) {
            Ok(()) => log::info!(
                "[tax-session] 税局会话快照已回写: cookies={cookie_count} localStorage={ls_count}"
            ),
            Err(e) => log::warn!("[tax-session] 税局会话快照写入失败: {e}"),
        }
    });
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
