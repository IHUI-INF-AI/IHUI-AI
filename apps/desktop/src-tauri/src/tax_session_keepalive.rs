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
