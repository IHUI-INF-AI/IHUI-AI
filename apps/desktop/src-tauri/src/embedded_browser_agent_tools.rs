// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 内置浏览器 AI 自动操作的底层支撑：页内脚本注入、CDP 真鼠键、脚本弹窗接管、
//! 动作时间线、文件上传与整页/元素截图。动作分发仍在 `embedded_browser_agent.rs`。

use std::collections::{HashSet, VecDeque};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::embedded_browser::{active_webview, BROWSER_WINDOW_LABEL};
use crate::embedded_browser_agent::eval_json_on;
use crate::embedded_browser_dock as dock;

/// 与 `scripts/build-desktop-page-api.mjs` 生成的资源逐字节一致（`--check` 守门）。
pub(crate) const PAGE_API_JS: &str = include_str!("../resources/ihui-page-api.js");
pub(crate) const OBSERVE_JS: &str = include_str!("../resources/ihui-agent-observe.js");
pub(crate) const TOOLS_JS: &str = include_str!("../resources/ihui-agent-tools.js");
/// 同步弹窗垫片：Tauri 的 dialog 插件会把 `window.confirm/alert` 全局改成返回 Promise 的
/// 异步函数（页面拿到 `[object Promise]`，而且原生模态会卡住脚本线程）。这里改由页内
/// 同步策略表直接裁决并记账：宿主在每个动作前把策略下发进页面、动作后收回事件日志，
/// 页面既拿到同步返回值，又永远不会被系统弹窗阻塞。
pub(crate) const DIALOG_SHIM_JS: &str = r#"(function(){
  try {
    if (window.__ihuiDialogShim) { return; }
    var state = { defaultChoice: 'dismiss', nextChoice: null, promptText: null, events: [], seq: 0 };
    window.__ihuiDialogShim = 1;
    function clip(v, max) {
      try { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); } catch (e) { return ''; }
    }
    function pick() {
      if (state.nextChoice === 'accept' || state.nextChoice === 'dismiss') {
        var c = state.nextChoice;
        state.nextChoice = null;
        return { choice: c, source: 'one-shot-rule' };
      }
      return { choice: state.defaultChoice === 'accept' ? 'accept' : 'dismiss', source: 'default-rule' };
    }
    function record(kind, message, picked, resultText) {
      state.seq += 1;
      var url = '';
      try { url = String(location.href || '').split(/[?#]/)[0].slice(0, 300); } catch (e) {}
      var entry = {
        seq: state.seq,
        ts: Date.now(),
        kind: kind,
        message: clip(message, 500),
        url: url,
        handled: picked.choice === 'accept' ? 'accepted' : 'dismissed',
        choiceSource: picked.source
      };
      if (kind === 'prompt' && picked.choice === 'accept') { entry.resultText = clip(resultText, 300); }
      state.events.push(entry);
      while (state.events.length > 20) { state.events.shift(); }
      return entry;
    }
    window.__ihuiDialogSync = function (cfg) {
      cfg = cfg || {};
      state.defaultChoice = cfg.defaultChoice === 'accept' ? 'accept' : 'dismiss';
      state.nextChoice = (cfg.nextChoice === 'accept' || cfg.nextChoice === 'dismiss') ? cfg.nextChoice : null;
      state.promptText = (typeof cfg.promptText === 'string') ? cfg.promptText : null;
      return true;
    };
    window.__ihuiDialogDrain = function () {
      var out = state.events.slice();
      state.events.length = 0;
      return out;
    };
    window.alert = function (message) {
      try {
        var p = pick();
        record('alert', message === undefined ? '' : String(message), p, null);
      } catch (e) {}
    };
    window.confirm = function (message) {
      try {
        var p = pick();
        record('confirm', message === undefined ? '' : String(message), p, null);
        return p.choice === 'accept';
      } catch (e) { return false; }
    };
    window.prompt = function (message, defaultText) {
      try {
        var p = pick();
        var def = defaultText === undefined ? '' : String(defaultText);
        var res = p.choice === 'accept' ? (state.promptText !== null ? state.promptText : def) : null;
        record('prompt', message === undefined ? '' : String(message), p, res);
        return res;
      } catch (e) { return null; }
    };
  } catch (e) {}
})();"#;

fn parse_dialog_marker(native_kind: &'static str, raw: &str) -> (&'static str, String) {
    if let Some(rest) = raw.strip_prefix("__IHUI_DIALOG__") {
        if let Some((marker, body)) = rest.split_once("__") {
            let kind = match marker {
                "alert" => Some("alert"),
                "confirm" => Some("confirm"),
                "prompt" => Some("prompt"),
                _ => None,
            };
            if let Some(kind) = kind {
                return (kind, body.to_string());
            }
        }
    }
    (native_kind, raw.to_string())
}

/// 取当前 AI 操作目标：停靠标签优先，其次独立浏览器窗口活动标签。
pub(crate) fn active_agent_webview(app: &AppHandle, dock_tabs: bool) -> Option<tauri::webview::Webview> {
    if dock_tabs {
        dock::active_webview(app)
    } else {
        active_webview(app)
    }
}

pub(crate) fn handle_ready(app: &AppHandle) -> bool {
    dock::has_tabs(app) || app.get_window(BROWSER_WINDOW_LABEL).is_some()
}

fn clip(text: &str, max: usize) -> String {
    let mut out: String = text.chars().take(max).collect();
    if text.chars().count() > max {
        out.push('…');
    }
    out
}

/// 页内脚本是否齐全；缺哪份补哪份（老标签页没有 initialization_script，首次动作兜底注入）。
pub(crate) async fn ensure_assets_on(wv: &tauri::webview::Webview) -> Result<(), String> {
    let probe = "(function(){try{return {ok:true,tools:!!window.__ihuiAgentTools,page:!!(window.__ihuiPageApiV1&&window.__ihuiPageApiV1.schema===1),obs:!!window.__ihuiAgentObs,dialog:!!window.__ihuiDialogShim};}catch(e){return {ok:false,error:(e&&e.message)||String(e)};}})();";
    let state = eval_json_on(wv, probe, Duration::from_millis(3000)).await?;
    if state.get("page").and_then(Value::as_bool) != Some(true) {
        let _ = eval_json_on(wv, PAGE_API_JS, Duration::from_millis(4000)).await?;
    }
    if state.get("obs").and_then(Value::as_bool) != Some(true) {
        let _ = eval_json_on(wv, OBSERVE_JS, Duration::from_millis(4000)).await?;
    }
    if state.get("tools").and_then(Value::as_bool) != Some(true) {
        let _ = eval_json_on(wv, TOOLS_JS, Duration::from_millis(4000)).await?;
    }
    if state.get("dialog").and_then(Value::as_bool) != Some(true) {
        let _ = eval_json_on(wv, DIALOG_SHIM_JS, Duration::from_millis(3000)).await?;
    }
    Ok(())
}

pub(crate) async fn ensure_assets(app: &AppHandle, dock_tabs: bool) -> Result<tauri::webview::Webview, String> {
    let wv = active_agent_webview(app, dock_tabs)
        .ok_or_else(|| "内置浏览器没有活动标签".to_string())?;
    ensure_assets_on(&wv).await?;
    Ok(wv)
}

/// 调页内 `window.__ihuiAgentTools.<fn>(...args)`：参数由 Rust 侧 JSON 序列化，结果必为 JSON。
pub(crate) async fn call_tool_on(
    wv: &tauri::webview::Webview,
    fn_name: &str,
    args: Vec<Value>,
    timeout: Duration,
) -> Result<Value, String> {
    let args_json = serde_json::to_string(&args).map_err(|e| format!("序列化参数失败: {e}"))?;
    let fn_json = serde_json::to_string(fn_name).unwrap_or_else(|_| "\"\"".to_string());
    let script = format!(
        "(function(){{try{{var t=window.__ihuiAgentTools;if(!t)return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本未安装，请刷新页面或稍后重试'}};var fn=t[{fn_json}];if(typeof fn!=='function')return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本缺少方法'}};var args={args_json};return fn.apply(t,args);}}catch(e){{return {{ok:false,code:'SCRIPT_ERROR',error:(e&&e.message)||String(e)}};}}}})();"
    );
    eval_json_on(wv, &script, timeout).await
}

pub(crate) async fn call_tool(
    app: &AppHandle,
    dock_tabs: bool,
    fn_name: &str,
    args: Vec<Value>,
    timeout: Duration,
) -> Result<Value, String> {
    let wv = ensure_assets(app, dock_tabs).await?;
    call_tool_on(&wv, fn_name, args, timeout).await
}

// ==================== 操作时间线 ====================

struct Timeline {
    entries: VecDeque<Value>,
    seq: u64,
}

static TIMELINE: OnceLock<Mutex<Timeline>> = OnceLock::new();

fn timeline_lock() -> std::sync::MutexGuard<'static, Timeline> {
    let m = TIMELINE.get_or_init(|| {
        Mutex::new(Timeline {
            entries: VecDeque::new(),
            seq: 0,
        })
    });
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

/// 给时间线生成“可追责但不泄密”的目标摘要：只留定位条件/URL 去查询串，绝不记录输入文本/密码。
pub(crate) fn safe_target(action: &str, params: &Value) -> Option<String> {
    let obj = params.as_object()?;
    for key in ["ref", "selector", "xpath", "textMatch", "roleName", "label", "placeholder", "title", "alt"] {
        if let Some(v) = obj.get(key) {
            if let Some(s) = v.as_str() {
                if !s.trim().is_empty() {
                    return Some(clip(&format!("{key}={s}"), 140));
                }
            }
        }
    }
    if let Some(x) = obj.get("x").and_then(Value::as_f64) {
        if let Some(y) = obj.get("y").and_then(Value::as_f64) {
            return Some(format!("x={x:.0},y={y:.0}"));
        }
    }
    if action == "navigate" {
        if let Some(url) = obj.get("url").and_then(Value::as_str) {
            let base = url.split(['?', '#']).next().unwrap_or(url);
            return Some(clip(base, 140));
        }
    }
    if action == "press_key" || action == "history" || action == "state" || action == "control" {
        return None;
    }
    if let Some(kind) = obj.get("key").and_then(Value::as_str) {
        return Some(format!("key={}", clip(kind, 40)));
    }
    None
}

pub(crate) fn record_action(action: &str, params: &Value, ok: bool, duration_ms: u64, code: Option<&str>, error: Option<&str>) {
    let mut guard = timeline_lock();
    guard.seq += 1;
    let mut entry = json!({
        "seq": guard.seq,
        "ts": now_ms(),
        "action": action,
        "ok": ok,
        "durationMs": duration_ms,
    });
    if let Some(target) = safe_target(action, params) {
        entry["target"] = json!(target);
    }
    if let Some(c) = code {
        if !c.is_empty() {
            entry["code"] = json!(c);
        }
    }
    if let Some(e) = error {
        if !e.is_empty() {
            entry["error"] = json!(clip(e, 180));
        }
    }
    guard.entries.push_back(entry);
    while guard.entries.len() > 60 {
        guard.entries.pop_front();
    }
}

pub(crate) fn timeline_recent(limit: usize) -> Vec<Value> {
    let guard = timeline_lock();
    let n = limit.clamp(1, 60);
    guard
        .entries
        .iter()
        .rev()
        .take(n)
        .cloned()
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .collect()
}

fn now_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

// ==================== 脚本弹窗(dialog)接管 ====================

struct DialogState {
    default_choice: String,
    next_choice: Option<String>,
    prompt_text: Option<String>,
    last: Option<Value>,
    log: VecDeque<Value>,
    count: u64,
}

impl Default for DialogState {
    fn default() -> Self {
        Self {
            default_choice: "dismiss".to_string(),
            next_choice: None,
            prompt_text: None,
            last: None,
            log: VecDeque::new(),
            count: 0,
        }
    }
}

static DIALOG: OnceLock<Mutex<DialogState>> = OnceLock::new();

fn dialog_lock() -> std::sync::MutexGuard<'static, DialogState> {
    let m = DIALOG.get_or_init(|| Mutex::new(DialogState::default()));
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

pub(crate) fn dialog_snapshot() -> Value {
    let g = dialog_lock();
    json!({
        "defaultChoice": g.default_choice,
        "nextChoice": g.next_choice,
        "promptText": g.prompt_text,
        "count": g.count as u64,
        "last": g.last,
        "log": g.log.iter().cloned().collect::<Vec<_>>(),
    })
}

pub(crate) fn dialog_command(params: &Value) -> Value {
    let mut g = dialog_lock();
    if params.get("reset").and_then(Value::as_bool) == Some(true) {
        g.last = None;
        g.log.clear();
        g.next_choice = None;
        g.prompt_text = None;
    }
    if let Some(choice) = params
        .get("defaultChoice")
        .or_else(|| params.get("default"))
        .and_then(Value::as_str)
    {
        let c = normalize_choice(choice);
        if let Some(v) = c {
            g.default_choice = v.to_string();
        }
    }
    let one_shot = params.get("choice").and_then(Value::as_str);
    if let Some(choice) = one_shot {
        if let Some(v) = normalize_choice(choice) {
            g.next_choice = Some(v.to_string());
        }
    }
    if let Some(text) = params.get("promptText").and_then(Value::as_str) {
        g.prompt_text = Some(clip(text, 2000));
    }
    drop(g);
    json!({
        "ok": true,
        "action": "dialog",
        "dialog": dialog_snapshot(),
        "hint": "choice 只作用于下一次弹窗；defaultChoice 持久生效；弹窗出现时由宿主立即按策略接受或取消，不会卡住页面。",
    })
}

fn normalize_choice(raw: &str) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "accept" | "ok" | "true" | "confirm" => Some("accept"),
        "dismiss" | "cancel" | "false" => Some("dismiss"),
        _ => None,
    }
}

/// 合并页内弹窗日志回宿主：计数、最近一条、容量 20 与一次性 choice 消费都在这里统一。
fn merge_dialog_events(events: Vec<Value>) {
    let mut g = dialog_lock();
    for mut entry in events {
        let source = entry
            .get("choiceSource")
            .and_then(Value::as_str)
            .unwrap_or("default-rule")
            .to_string();
        let handled = entry
            .get("handled")
            .and_then(Value::as_str)
            .unwrap_or("dismissed")
            .to_string();
        g.count += 1;
        entry["seq"] = json!(g.count);
        if entry.get("ts").and_then(Value::as_u64).is_none() {
            entry["ts"] = json!(now_ms() as u64);
        }
        g.last = Some(entry.clone());
        g.log.push_back(entry);
        while g.log.len() > 20 {
            g.log.pop_front();
        }
        if source == "one-shot-rule" {
            g.next_choice = None;
            if handled == "accepted" {
                g.prompt_text = None;
            }
        }
    }
}

/// 动作前：先把页内已发生的弹窗日志收回来，再把宿主弹窗策略下发进活动页。
/// 只用轻量 eval，不走 ensure_assets 的 3 秒探针；失败静默（页面没准备好就等下一次）。
pub(crate) async fn dialog_sync_to_page(app: &AppHandle, dock_tabs: bool) {
    let Some(wv) = active_agent_webview(app, dock_tabs) else {
        return;
    };
    let drain_js = "(function(){try{return (typeof window.__ihuiDialogDrain==='function')?window.__ihuiDialogDrain():[];}catch(e){return [];}})();";
    if let Ok(Value::Array(events)) = eval_json_on(&wv, drain_js, Duration::from_millis(1200)).await {
        if !events.is_empty() {
            merge_dialog_events(events);
        }
    }
    let cfg = {
        let g = dialog_lock();
        json!({
            "defaultChoice": g.default_choice,
            "nextChoice": g.next_choice,
            "promptText": g.prompt_text,
        })
    };
    let sync_js = format!(
        "(function(){{try{{if(typeof window.__ihuiDialogSync!=='function')return false;window.__ihuiDialogSync({cfg});return true;}}catch(e){{return false;}}}})();"
    );
    let first = eval_json_on(&wv, &sync_js, Duration::from_millis(1200))
        .await
        .unwrap_or(Value::Bool(false));
    if first.as_bool() != Some(true) {
        let _ = eval_json_on(&wv, DIALOG_SHIM_JS, Duration::from_millis(2000)).await;
        let _ = eval_json_on(&wv, &sync_js, Duration::from_millis(1200)).await;
    }
}

/// 只收页内弹窗日志、不下发策略（动作返回后调用，让 state/history 马上看到刚发生的弹窗）。
pub(crate) async fn dialog_drain_from_page(app: &AppHandle, dock_tabs: bool) {
    let Some(wv) = active_agent_webview(app, dock_tabs) else {
        return;
    };
    let drain_js = "(function(){try{return (typeof window.__ihuiDialogDrain==='function')?window.__ihuiDialogDrain():[];}catch(e){return [];}})();";
    if let Ok(Value::Array(events)) = eval_json_on(&wv, drain_js, Duration::from_millis(1200)).await {
        if !events.is_empty() {
            merge_dialog_events(events);
        }
    }
}

#[cfg(windows)]
fn dialog_registered() -> &'static Mutex<HashSet<String>> {
    static SET: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
    SET.get_or_init(|| Mutex::new(HashSet::new()))
}

/// 为指定 webview 注册脚本弹窗接管（每个 label 只注册一次）。
#[cfg(windows)]
pub(crate) fn install_dialog_handler(wv: &tauri::webview::Webview) {
    let label = wv.label().to_string();
    let label_for_install = label.clone();
    let delivered = wv.with_webview(move |pw| {
        let core = match unsafe { pw.controller().CoreWebView2() } {
            Ok(c) => c,
            Err(e) => {
                log::warn!("[embedded-browser-agent] 取 CoreWebView2(弹窗接管) 失败: {e}");
                return;
            }
        };
        install_dialog_handler_core(&core, &label_for_install);
    });
    if let Err(e) = delivered {
        log::warn!("[embedded-browser-agent] 投递弹窗接管失败: {e}");
    } else {
        log::info!("[embedded-browser-agent] 已投递弹窗接管 label={label}");
    }
}

#[cfg(not(windows))]
pub(crate) fn install_dialog_handler(_wv: &tauri::webview::Webview) {}

#[cfg(windows)]
pub(crate) fn install_dialog_handler_core(
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    label: &str,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use webview2_com::ScriptDialogOpeningEventHandler;
    use windows_core::{HSTRING, PCWSTR, PWSTR};

    {
        let mut set = match dialog_registered().lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        if !set.insert(label.to_string()) {
            return;
        }
    }

    let handler = ScriptDialogOpeningEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else {
            return Ok(());
        };
        let mut uri = String::new();
        if let Ok(mut raw) = unsafe {
            let mut ptr = PWSTR::null();
            args.Uri(&mut ptr).map(|_| ptr)
        } {
            uri = unsafe { raw.to_string() }.unwrap_or_default();
        }
        let kind_code = unsafe {
            let mut k = COREWEBVIEW2_SCRIPT_DIALOG_KIND_ALERT;
            let _ = args.Kind(&mut k);
            k
        };
        let native_kind = if kind_code == COREWEBVIEW2_SCRIPT_DIALOG_KIND_CONFIRM {
            "confirm"
        } else if kind_code == COREWEBVIEW2_SCRIPT_DIALOG_KIND_PROMPT {
            "prompt"
        } else if kind_code == COREWEBVIEW2_SCRIPT_DIALOG_KIND_BEFOREUNLOAD {
            "beforeunload"
        } else {
            "alert"
        };
        let mut raw_message = String::new();
        if let Ok(ptr) = unsafe {
            let mut raw = PWSTR::null();
            args.Message(&mut raw).map(|_| raw)
        } {
            raw_message = unsafe { ptr.to_string() }.unwrap_or_default();
        }
        let (kind, message) = parse_dialog_marker(native_kind, &raw_message);
        let marked = raw_message.starts_with("__IHUI_DIALOG__");
        let mut default_text = String::new();
        if kind == "prompt" {
            if let Ok(ptr) = unsafe {
                let mut raw = PWSTR::null();
                args.DefaultText(&mut raw).map(|_| raw)
            } {
                default_text = unsafe { ptr.to_string() }.unwrap_or_default();
            }
        }

        let (accept, reason, prompt_value) = {
            let mut g = dialog_lock();
            let prompt_value = g.prompt_text.clone();
            let (choice, reason) = if kind == "beforeunload" {
                ("accept".to_string(), "auto-accept-beforeunload".to_string())
            } else if let Some(next) = g.next_choice.take() {
                if next == "accept" {
                    g.prompt_text = None;
                }
                (next, "one-shot-rule".to_string())
            } else {
                (g.default_choice.clone(), "default-rule".to_string())
            };
            // 先决定并把结果写入日志再调用 COM，避免回调里重入锁。
            let accept = choice == "accept";
            let result_text = if kind == "prompt" {
                if accept {
                    prompt_value.clone().unwrap_or_else(|| default_text.clone())
                } else {
                    String::new()
                }
            } else if kind == "confirm" && marked {
                if accept { "1".to_string() } else { String::new() }
            } else {
                String::new()
            };
            g.count += 1;
            let entry = json!({
                "seq": g.count as u64,
                "ts": now_ms(),
                "kind": kind,
                "message": clip(&message, 500),
                "url": clip(uri.split(['?', '#']).next().unwrap_or(&uri), 300),
                "handled": if accept { "accepted" } else { "dismissed" },
                "choiceSource": reason,
                "resultText": if kind == "prompt" && accept { Some(clip(&result_text, 300)) } else { None },
            });
            g.last = Some(entry.clone());
            g.log.push_back(entry);
            while g.log.len() > 20 {
                g.log.pop_front();
            }
            (accept, reason, result_text)
        };

        if accept {
            if kind == "prompt" || marked {
                let h = HSTRING::from(prompt_value.as_str());
                let _ = unsafe { args.SetResultText(PCWSTR::from_raw(h.as_ptr())) };
            }
            let _ = unsafe { args.Accept() };
        }
        let _ = reason;
        Ok(())
    }));
    let mut token = 0i64;
    let res = unsafe { core.add_ScriptDialogOpening(&handler, &mut token) };
    if let Err(e) = res {
        log::warn!("[embedded-browser-agent] 注册脚本弹窗接管失败: {e}");
        if let Ok(mut set) = dialog_registered().lock() {
            set.remove(label);
        }
    }
}

// ==================== CDP(DevTools 协议)真鼠键/截图/文件 ====================

#[cfg(windows)]
pub(crate) async fn call_cdp_on(
    wv: &tauri::webview::Webview,
    method: &str,
    params: Value,
    timeout: Duration,
) -> Result<Value, String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows_core::HSTRING;

    let method_owned = method.to_string();
    let method_for_err = method_owned.clone();
    let params_str = params.to_string();
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_ok = tx.clone();
    let tx_fail = tx.clone();
    let method_label = method_owned.clone();
    let method_param = method_owned.clone();
    let delivered = wv.with_webview(move |pw| {
        let outcome = (|| -> windows_core::Result<()> {
            let core = unsafe { pw.controller().CoreWebView2()? };
            let tx_handler = tx_ok.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                move |hr, raw: String| {
                    let out = match hr {
                        Ok(()) => Ok(raw),
                        Err(e) => Err(format!("{method_label} 失败: {e}")),
                    };
                    let _ = tx_handler.send(out);
                    Ok(())
                },
            ));
            unsafe {
                core.CallDevToolsProtocolMethod(
                    &HSTRING::from(method_param.as_str()),
                    &HSTRING::from(params_str.as_str()),
                    &handler,
                )?;
            }
            Ok(())
        })();
        if let Err(e) = outcome {
            let _ = tx_fail.send(Err(format!("{method_for_err} 调用失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("{method} 调用失败: {e}"));
    }
    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(timeout))
        .await
        .map_err(|e| format!("等待 {method} 返回失败: {e}"))?;
    let raw = match waited {
        Ok(Ok(raw)) => raw,
        Ok(Err(e)) => return Err(e),
        Err(_) => return Err(format!("{method} 超时")),
    };
    if raw.trim().is_empty() {
        return Ok(Value::Null);
    }
    serde_json::from_str(&raw).map_err(|e| format!("{method} 返回无法解析: {e}"))
}

#[cfg(not(windows))]
pub(crate) async fn call_cdp_on(
    _wv: &tauri::webview::Webview,
    _method: &str,
    _params: Value,
    _timeout: Duration,
) -> Result<Value, String> {
    Err("内置浏览器 AI CDP 能力仅支持 Windows".to_string())
}

/// 在页面挂一个短时“AI 正在操作”标志：BAR_JS 的 pointerdown 用户接管监听会据此
/// 忽略由 CDP(isTrusted=true) 产生的真实鼠标事件，避免 AI 点一下就把自己交权。
pub(crate) async fn set_busy(wv: &tauri::webview::Webview, busy: bool) {
    let script = format!(
        "(function(){{try{{window.__ihuiAgentBusy={};}}catch(e){{}}return true;}})();",
        if busy { "true" } else { "false" }
    );
    let _ = eval_json_on(wv, &script, Duration::from_millis(1500)).await;
}

pub(crate) async fn cdp_mouse_move(wv: &tauri::webview::Webview, x: f64, y: f64) -> Result<(), String> {
    call_cdp_on(
        wv,
        "Input.dispatchMouseEvent",
        json!({"type":"mouseMoved","x":x,"y":y,"button":"none","buttons":0}),
        Duration::from_millis(5000),
    )
    .await
    .map(|_| ())
}

pub(crate) async fn cdp_mouse_click(
    wv: &tauri::webview::Webview,
    x: f64,
    y: f64,
    opts: &Value,
) -> Result<(), String> {
    set_busy(wv, true).await;
    let result = async {
        cdp_mouse_move(wv, x, y).await?;
        let button = match opts.get("button").and_then(Value::as_str).unwrap_or("left") {
            "right" => "right",
            "middle" => "middle",
            _ => "left",
        };
        let click_count = opts.get("clickCount").and_then(Value::as_u64).unwrap_or(1).clamp(1, 3);
        let modifiers = modifiers_bits(opts);
        for i in 1..=click_count {
            call_cdp_on(
                wv,
                "Input.dispatchMouseEvent",
                json!({"type":"mousePressed","x":x,"y":y,"button":button,"buttons":buttons_mask(button),"clickCount":i,"modifiers":modifiers}),
                Duration::from_millis(5000),
            )
            .await?;
            call_cdp_on(
                wv,
                "Input.dispatchMouseEvent",
                json!({"type":"mouseReleased","x":x,"y":y,"button":button,"buttons":0,"clickCount":i,"modifiers":modifiers}),
                Duration::from_millis(5000),
            )
            .await?;
            if i < click_count {
                tokio::time::sleep(Duration::from_millis(45)).await;
            }
        }
        Ok::<(), String>(())
    }
    .await;
    set_busy(wv, false).await;
    result
}

fn buttons_mask(button: &str) -> u64 {
    match button {
        "right" => 2,
        "middle" => 4,
        _ => 1,
    }
}

pub(crate) fn modifiers_bits(opts: &Value) -> u64 {
    let mut bits = 0u64;
    if opts.get("alt").and_then(Value::as_bool) == Some(true) || has_modifier(opts, "alt") {
        bits |= 1;
    }
    if opts.get("ctrl").and_then(Value::as_bool) == Some(true) || has_modifier(opts, "ctrl") || has_modifier(opts, "control") {
        bits |= 2;
    }
    if opts.get("meta").and_then(Value::as_bool) == Some(true) || has_modifier(opts, "meta") || has_modifier(opts, "cmd") {
        bits |= 4;
    }
    if opts.get("shift").and_then(Value::as_bool) == Some(true) || has_modifier(opts, "shift") {
        bits |= 8;
    }
    bits
}

fn has_modifier(opts: &Value, name: &str) -> bool {
    match opts.get("modifiers") {
        Some(Value::Array(items)) => items.iter().any(|v| {
            v.as_str()
                .map(|s| s.eq_ignore_ascii_case(name))
                .unwrap_or(false)
        }),
        Some(Value::String(text)) => text
            .split(['+', ',', ' '])
            .any(|part| part.eq_ignore_ascii_case(name)),
        _ => false,
    }
}

pub(crate) async fn cdp_drag(
    wv: &tauri::webview::Webview,
    from_x: f64,
    from_y: f64,
    to_x: f64,
    to_y: f64,
    steps: u64,
) -> Result<(), String> {
    set_busy(wv, true).await;
    let result = async {
        cdp_mouse_move(wv, from_x, from_y).await?;
        call_cdp_on(
            wv,
            "Input.dispatchMouseEvent",
            json!({"type":"mousePressed","x":from_x,"y":from_y,"button":"left","buttons":1,"clickCount":1}),
            Duration::from_millis(5000),
        )
        .await?;
        let total = steps.clamp(3, 24);
        for i in 1..=total {
            let t = i as f64 / total as f64;
            let x = from_x + (to_x - from_x) * t;
            let y = from_y + (to_y - from_y) * t;
            call_cdp_on(
                wv,
                "Input.dispatchMouseEvent",
                json!({"type":"mouseMoved","x":x,"y":y,"button":"left","buttons":1}),
                Duration::from_millis(5000),
            )
            .await?;
            tokio::time::sleep(Duration::from_millis(18)).await;
        }
        call_cdp_on(
            wv,
            "Input.dispatchMouseEvent",
            json!({"type":"mouseReleased","x":to_x,"y":to_y,"button":"left","buttons":0,"clickCount":1}),
            Duration::from_millis(5000),
        )
        .await?;
        Ok::<(), String>(())
    }
    .await;
    set_busy(wv, false).await;
    result
}

/// 解析按键组合（如 "Ctrl+A"、"Shift+Tab"、"Enter"），返回 CDP 按键参数。
pub(crate) struct ParsedKey {
    pub key: String,
    pub code: String,
    pub vk: u32,
    pub modifiers: u64,
    pub text: Option<String>,
}

pub(crate) fn parse_key_combo(raw: &str, extra_modifiers: u64) -> Result<ParsedKey, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("press_key 缺少 key".to_string());
    }
    let parts: Vec<&str> = trimmed.split('+').map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
    if parts.is_empty() {
        return Err("press_key 缺少 key".to_string());
    }
    let mut mods = extra_modifiers;
    let main_raw = *parts.last().unwrap_or(&"");
    for part in &parts[..parts.len() - 1] {
        match part.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => mods |= 2,
            "shift" => mods |= 8,
            "alt" | "option" => mods |= 1,
            "meta" | "cmd" | "command" | "win" => mods |= 4,
            other => return Err(format!("不认识的修饰键: {other}（可用 Ctrl/Shift/Alt/Meta）")),
        }
    }
    let lower = main_raw.to_ascii_lowercase();
    fn mk_key(key: &str, code: &str, vk: u32, text: Option<&str>, mods: u64) -> ParsedKey {
        ParsedKey {
            key: key.to_string(),
            code: code.to_string(),
            vk,
            modifiers: mods,
            text: text.map(|s| s.to_string()),
        }
    }
    let parsed = match lower.as_str() {
        "enter" | "return" => mk_key("Enter", "Enter", 13, Some("\r"), mods),
        "tab" => mk_key("Tab", "Tab", 9, None, mods),
        "escape" | "esc" => mk_key("Escape", "Escape", 27, None, mods),
        "backspace" => mk_key("Backspace", "Backspace", 8, None, mods),
        "delete" | "del" => mk_key("Delete", "Delete", 46, None, mods),
        "arrowup" | "up" => mk_key("ArrowUp", "ArrowUp", 38, None, mods),
        "arrowdown" | "down" => mk_key("ArrowDown", "ArrowDown", 40, None, mods),
        "arrowleft" | "left" => mk_key("ArrowLeft", "ArrowLeft", 37, None, mods),
        "arrowright" | "right" => mk_key("ArrowRight", "ArrowRight", 39, None, mods),
        "space" | "spacebar" => mk_key(" ", "Space", 32, Some(" "), mods),
        "home" => mk_key("Home", "Home", 36, None, mods),
        "end" => mk_key("End", "End", 35, None, mods),
        "pageup" => mk_key("PageUp", "PageUp", 33, None, mods),
        "pagedown" => mk_key("PageDown", "PageDown", 34, None, mods),
        "insert" => mk_key("Insert", "Insert", 45, None, mods),
        _ if lower.starts_with('f') && lower[1..].parse::<u32>().map(|n| (1..=12).contains(&n)).unwrap_or(false) => {
            let n: u32 = lower[1..].parse().unwrap_or(1);
            mk_key(&format!("F{n}"), &format!("F{n}"), 111 + n, None, mods)
        }
        _ if main_raw.chars().count() == 1 => {
            let ch = main_raw.chars().next().unwrap();
            let base = ch.to_ascii_lowercase();
            let (code, vk, alt_text) = if ch.is_ascii_lowercase() || ch.is_ascii_uppercase() {
                (format!("Key{}", base.to_ascii_uppercase()), base.to_ascii_uppercase() as u32, Some(ch.to_string()))
            } else if ch.is_ascii_digit() {
                (format!("Digit{}", ch), ch as u32, Some(ch.to_string()))
            } else {
                (String::new(), ch as u32, Some(ch.to_string()))
            };
            if ch.is_ascii_uppercase() {
                mods |= 8;
            }
            let text = if mods & (2 | 4) != 0 { None } else { alt_text };
            ParsedKey {
                key: ch.to_string(),
                code,
                vk,
                modifiers: mods,
                text,
            }
        }
        _ => return Err(format!("不支持的按键: {main_raw}（支持 Enter/Tab/Escape/方向键/空格/单字符/F1-F12 及 Ctrl+X 组合）")),
    };
    Ok(parsed)
}

pub(crate) async fn cdp_press_key(wv: &tauri::webview::Webview, parsed: &ParsedKey) -> Result<(), String> {
    set_busy(wv, true).await;
    let location = 0u64;
    let down_type = if parsed.text.is_some() { "keyDown" } else { "rawKeyDown" };
    let mut down = json!({
        "type": down_type,
        "key": parsed.key,
        "code": parsed.code,
        "windowsVirtualKeyCode": parsed.vk,
        "nativeVirtualKeyCode": parsed.vk,
        "modifiers": parsed.modifiers,
        "location": location,
    });
    if let Some(text) = &parsed.text {
        down["text"] = json!(text);
        down["unmodifiedText"] = json!(text);
    }
    let result = async {
        call_cdp_on(wv, "Input.dispatchKeyEvent", down, Duration::from_millis(5000)).await?;
        call_cdp_on(
            wv,
            "Input.dispatchKeyEvent",
            json!({
                "type": "keyUp",
                "key": parsed.key,
                "code": parsed.code,
                "windowsVirtualKeyCode": parsed.vk,
                "nativeVirtualKeyCode": parsed.vk,
                "modifiers": parsed.modifiers,
                "location": location,
            }),
            Duration::from_millis(5000),
        )
        .await?;
        Ok::<(), String>(())
    }
    .await;
    set_busy(wv, false).await;
    result
}

/// 校验并规范化上传文件：必须绝对路径、确实存在的普通文件、体积不超 100MB。
pub(crate) fn validate_upload_files(params: &Value) -> Result<Vec<String>, (String, String)> {
    let mut raw: Vec<String> = Vec::new();
    if let Some(arr) = params.get("files").and_then(Value::as_array) {
        for v in arr {
            if let Some(s) = v.as_str() {
                if !s.trim().is_empty() {
                    raw.push(s.trim().to_string());
                }
            }
        }
    } else if let Some(s) = params.get("file").and_then(Value::as_str) {
        if !s.trim().is_empty() {
            raw.push(s.trim().to_string());
        }
    }
    if raw.is_empty() {
        return Err(("PARAM_INVALID".to_string(), "upload_file 需要 files(绝对路径数组) 或 file".to_string()));
    }
    if raw.len() > 10 {
        return Err(("PARAM_INVALID".to_string(), "一次最多上传 10 个文件".to_string()));
    }
    let mut out = Vec::new();
    for item in raw {
        let path = std::path::Path::new(&item);
        if !path.is_absolute() {
            return Err(("PARAM_INVALID".to_string(), format!("上传文件必须是绝对路径: {item}")));
        }
        let meta = std::fs::metadata(path).map_err(|e| {
            ("FILE_NOT_FOUND".to_string(), format!("文件不存在或无法访问: {item} ({e})"))
        })?;
        if !meta.is_file() {
            return Err(("PARAM_INVALID".to_string(), format!("只能上传普通文件（不能是目录）: {item}")));
        }
        if meta.len() > 100 * 1024 * 1024 {
            return Err(("FILE_TOO_LARGE".to_string(), format!("文件超过 100MB 上限: {item}")));
        }
        // 保留调用方给的 Windows 绝对路径形态：canonicalize 会加 `\\?\` 前缀，
// Chromium 的 DOM.setFileInputFiles 对此并不总是接受。
        out.push(path.to_string_lossy().to_string());
    }
    Ok(out)
}

/// 通过 CDP Runtime.evaluate 取页面元素对象，再用 DOM.setFileInputFiles 设置文件。
#[cfg(windows)]
pub(crate) async fn set_file_input_files(
    wv: &tauri::webview::Webview,
    locator: &Value,
    files: &[String],
) -> Result<(), String> {
    let spec_json = locator.to_string();
    let expr = format!(
        "(function(){{try{{var t=window.__ihuiAgentTools;if(!t)return null;return t.elementFor({spec_json});}}catch(e){{return null;}}}})()"
    );
    let evaluated = call_cdp_on(
        wv,
        "Runtime.evaluate",
        json!({"expression":expr,"returnByValue":false,"awaitPromise":false,"userGesture":true}),
        Duration::from_millis(6000),
    )
    .await?;
    if let Some(exc) = evaluated.get("exceptionDetails") {
        return Err(format!("定位文件框失败: {}", clip(&exc.to_string(), 160)));
    }
    let object_id = evaluated
        .get("result")
        .and_then(|r| r.get("objectId"))
        .and_then(Value::as_str)
        .map(|s| s.to_string());
    let Some(object_id) = object_id else {
        return Err("NOT_AN_INPUT".to_string());
    };
    call_cdp_on(
        wv,
        "DOM.setFileInputFiles",
        json!({"files":files,"objectId":object_id}),
        Duration::from_millis(8000),
    )
    .await?;
    Ok(())
}

#[cfg(not(windows))]
pub(crate) async fn set_file_input_files(
    _wv: &tauri::webview::Webview,
    _locator: &Value,
    _files: &[String],
) -> Result<(), String> {
    Err("内置浏览器文件上传仅支持 Windows".to_string())
}

/// CDP 整页/元素截图，返回 PNG 的 base64 与尺寸。
pub(crate) async fn capture_cdp_region(
    wv: &tauri::webview::Webview,
    clip: Option<(f64, f64, f64, f64)>,
) -> Result<Value, String> {
    const MAX_W: f64 = 4000.0;
    const MAX_H: f64 = 16000.0;
    let (x, y, width, height, truncated) = if let Some((x, y, w, h)) = clip {
        if !(x.is_finite() && y.is_finite() && w.is_finite() && h.is_finite()) || w < 1.0 || h < 1.0 {
            return Err("截图区域尺寸无效".to_string());
        }
        let cw = w.ceil().clamp(1.0, MAX_W);
        let ch = h.ceil().clamp(1.0, MAX_H);
        (x.max(0.0), y.max(0.0), cw, ch, w > MAX_W || h > MAX_H)
    } else {
        let metrics = call_cdp_on(wv, "Page.getLayoutMetrics", json!({}), Duration::from_millis(8000)).await?;
        let size = metrics
            .get("cssContentSize")
            .or_else(|| metrics.get("contentSize"))
            .ok_or_else(|| "页面尺寸信息为空".to_string())?;
        let rw = size.get("width").and_then(Value::as_f64).unwrap_or(0.0);
        let rh = size.get("height").and_then(Value::as_f64).unwrap_or(0.0);
        if !(rw.is_finite() && rh.is_finite()) || rw < 1.0 || rh < 1.0 {
            return Err("页面尺寸无效，无法整页截图".to_string());
        }
        let cw = rw.ceil().clamp(1.0, MAX_W);
        let ch = rh.ceil().clamp(1.0, MAX_H);
        (0.0, 0.0, cw, ch, rw > MAX_W || rh > MAX_H)
    };
    let shot = call_cdp_on(
        wv,
        "Page.captureScreenshot",
        json!({
            "format":"png",
            "captureBeyondViewport":true,
            "fromSurface":true,
            "clip":{"x":x,"y":y,"width":width,"height":height,"scale":1}
        }),
        Duration::from_millis(15000),
    )
    .await?;
    let data = shot
        .get("data")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "CDP 截图返回为空".to_string())?;
    Ok(json!({
        "ok": true,
        "screenshot": data,
        "format": "png",
        "width": width.round() as u32,
        "height": height.round() as u32,
        "truncated": truncated,
        "source": "cdp",
    }))
}

pub(crate) fn parse_screenshot_clip(rect: &Value, scroll: Option<(f64, f64)>) -> Option<(f64, f64, f64, f64)> {
    let x = rect.get("x").and_then(Value::as_f64)?;
    let y = rect.get("y").and_then(Value::as_f64)?;
    let w = rect.get("w").and_then(Value::as_f64)?;
    let h = rect.get("h").and_then(Value::as_f64)?;
    let sx = scroll.map(|s| s.0).unwrap_or(0.0);
    let sy = scroll.map(|s| s.1).unwrap_or(0.0);
    Some((x + sx, y + sy, w, h))
}

/// 等待轮询：统一入口在页内 `waitProbe`，返回 `Some(result)` 表示已满足或应终止。
pub(crate) async fn wait_until(
    app: &AppHandle,
    dock_tabs: bool,
    probe_params: Value,
    timeout_ms: u64,
    interval_ms: u64,
) -> Result<Value, String> {
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    let start = Instant::now();
    let interval = interval_ms.clamp(80, 2000);
    let mut last = Value::Null;
    let mut first_probe = true;
    loop {
        let mut probe_arg = probe_params.clone();
        if first_probe {
            first_probe = false;
            if let Some(obj) = probe_arg.as_object_mut() {
                obj.insert("_reset".to_string(), json!(true));
            }
        }
        let probe = call_tool(
            app,
            dock_tabs,
            "waitProbe",
            vec![probe_arg],
            Duration::from_millis(2500),
        )
        .await?;
        if probe.get("ok").and_then(Value::as_bool) == Some(false) {
            let code = probe.get("code").and_then(Value::as_str).unwrap_or("WAIT_FAILED");
            if code == "PAGE_API_UNAVAILABLE" || code == "SCRIPT_ERROR" {
                return Err(probe
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("等待条件探测失败")
                    .to_string());
            }
            return Ok(probe);
        }
        last = probe;
        if last.get("matched").and_then(Value::as_bool) == Some(true) {
            let mut out = last.clone();
            out["ok"] = json!(true);
            out["matched"] = json!(true);
            out["elapsedMs"] = json!(start.elapsed().as_millis() as u64);
            return Ok(out);
        }
        if Instant::now() >= deadline {
            let mut out = last.clone();
            out["ok"] = json!(false);
            out["matched"] = json!(false);
            out["code"] = json!("WAIT_TIMEOUT");
            out["error"] = json!(format!("等待超时({timeout_ms}ms)"));
            out["elapsedMs"] = json!(start.elapsed().as_millis() as u64);
            return Ok(out);
        }
        tokio::time::sleep(Duration::from_millis(interval)).await;
    }
}
// ==================== 单测(纯判据) ====================

#[cfg(test)]
mod tests {
    use super::*;

    fn timeline_test_lock() -> std::sync::MutexGuard<'static, ()> {
        static LOCK: std::sync::OnceLock<std::sync::Mutex<()>> = std::sync::OnceLock::new();
        LOCK.get_or_init(|| std::sync::Mutex::new(()))
            .lock()
            .unwrap_or_else(|e| e.into_inner())
    }

    fn dialog_test_lock() -> std::sync::MutexGuard<'static, ()> {
        static LOCK: std::sync::OnceLock<std::sync::Mutex<()>> = std::sync::OnceLock::new();
        LOCK.get_or_init(|| std::sync::Mutex::new(()))
            .lock()
            .unwrap_or_else(|e| e.into_inner())
    }

    #[test]
    fn safe_target_redacts_secrets_and_strips_url_query() {
        assert_eq!(
            safe_target("click", &json!({ "selector": "#pay", "text": "密码123", "value": "secret" })),
            Some("selector=#pay".to_string())
        );
        assert_eq!(
            safe_target(
                "navigate",
                &json!({ "url": "https://example.com/a/b?token=abc#frag" })
            ),
            Some("https://example.com/a/b".to_string())
        );
        assert_eq!(
            safe_target("click", &json!({ "x": 12.4, "y": 88.6 })),
            Some("x=12,y=89".to_string())
        );
        assert_eq!(safe_target("history", &json!({})), None);
        assert_eq!(
            safe_target("upload_file", &json!({ "selector": "#file", "files": ["C:\\secret.txt"] })),
            Some("selector=#file".to_string())
        );
    }

    #[test]
    fn timeline_records_order_and_never_leaks_text() {
        let _guard = timeline_test_lock();
        record_action("type", &json!({ "selector": "#pwd", "text": "超级机密密码" }), true, 12, None, None);
        record_action("wait_for", &json!({ "selector": "#done", "text": "加载完成" }), false, 500, Some("WAIT_TIMEOUT"), Some("等待超时"));
        let recent = timeline_recent(5);
        assert!(recent.len() >= 2);
        let last = recent.last().unwrap();
        assert_eq!(last.get("action").and_then(Value::as_str), Some("wait_for"));
        assert_eq!(last.get("ok").and_then(Value::as_bool), Some(false));
        assert_eq!(last.get("code").and_then(Value::as_str), Some("WAIT_TIMEOUT"));
        let typed = recent
            .iter()
            .rev()
            .find(|e| e.get("action").and_then(Value::as_str) == Some("type"))
            .expect("应记录 type 动作");
        assert_eq!(typed.get("target").and_then(Value::as_str), Some("selector=#pwd"));
        let text = serde_json::to_string(&recent).unwrap();
        assert!(!text.contains("超级机密密码"), "时间线泄漏了输入原文");
        assert!(!text.contains("加载完成"), "时间线泄漏了等待文本");
    }

    #[test]
    fn timeline_is_bounded_to_60_entries() {
        let _guard = timeline_test_lock();
        for i in 0..75 {
            record_action("click", &json!({ "selector": format!("#b{i}") }), true, 1, None, None);
        }
        let recent = timeline_recent(60);
        assert_eq!(recent.len(), 60);
        let oldest_seq = recent.first().and_then(|e| e.get("seq").and_then(Value::as_u64)).unwrap_or(0);
        let newest_seq = recent.last().and_then(|e| e.get("seq").and_then(Value::as_u64)).unwrap_or(0);
        assert_eq!(newest_seq - oldest_seq, 59);
    }

    #[test]
    fn dialog_command_sets_one_shot_default_and_resets() {
        let _guard = dialog_test_lock();
        let _ = dialog_command(&json!({ "reset": true }));
        let out = dialog_command(&json!({
            "defaultChoice": "accept",
            "choice": "dismiss",
            "promptText": "同意"
        }));
        assert_eq!(out.pointer("/dialog/defaultChoice").and_then(Value::as_str), Some("accept"));
        assert_eq!(out.pointer("/dialog/nextChoice").and_then(Value::as_str), Some("dismiss"));
        assert_eq!(out.pointer("/dialog/promptText").and_then(Value::as_str), Some("同意"));
        // 非法 choice 被忽略，不覆盖原策略
        let out = dialog_command(&json!({ "defaultChoice": "whatever" }));
        assert_eq!(out.pointer("/dialog/defaultChoice").and_then(Value::as_str), Some("accept"));
        let out = dialog_command(&json!({ "reset": true }));
        assert_eq!(out.pointer("/dialog/nextChoice"), Some(&Value::Null));
        assert_eq!(out.pointer("/dialog/promptText"), Some(&Value::Null));
    }

    #[test]
    fn key_combo_parser_handles_modifiers_and_function_keys() {
        let p = parse_key_combo("Ctrl+Shift+A", 0).expect("组合键应可解析");
        assert_eq!(p.key, "A");
        assert_eq!(p.modifiers & 2, 2, "缺 Ctrl 修饰");
        assert_eq!(p.modifiers & 8, 8, "缺 Shift 修饰");
        assert!(p.text.is_none(), "带 Ctrl 的按键不应写文本");
        let f12 = parse_key_combo("F12", 0).expect("F12 应可解析");
        assert_eq!(f12.code, "F12");
        let extra = parse_key_combo("Enter", 2).expect("额外修饰键应叠加");
        assert_eq!(extra.modifiers & 2, 2);
        assert!(parse_key_combo("Ctrl+NoSuchKey", 0).is_err());
        assert!(parse_key_combo("", 0).is_err());
    }

    #[test]
    fn upload_validation_requires_real_absolute_files() {
        let dir = std::env::temp_dir();
        let file = dir.join(format!("ihui-upload-test-{}.txt", std::process::id()));
        std::fs::write(&file, b"hello").expect("写临时文件失败");
        let ok = validate_upload_files(&json!({ "files": [file.to_string_lossy().to_string()] }))
            .expect("真实绝对路径应通过");
        assert_eq!(ok.len(), 1);
        let _ = std::fs::remove_file(&file);

        let missing = validate_upload_files(&json!({ "file": "relative.txt" }));
        assert!(missing.is_err(), "相对路径必须拒绝");
        let missing = dir.join("ihui-upload-not-exist-xyz.txt");
        let err = validate_upload_files(&json!({ "file": missing.to_string_lossy().to_string() }))
            .expect_err("不存在的文件必须拒绝");
        assert_eq!(err.0, "FILE_NOT_FOUND");
        let many: Vec<String> = (0..11).map(|i| format!("C:\\tmp\\f{i}.txt")).collect();
        let err = validate_upload_files(&json!({ "files": many })).expect_err("超过 10 个必须拒绝");
        assert_eq!(err.0, "PARAM_INVALID");
    }

    #[test]
    fn screenshot_clip_offsets_by_scroll_and_clamps_invalid() {
        let rect = json!({ "x": 10, "y": 20, "w": 30, "h": 40 });
        assert_eq!(parse_screenshot_clip(&rect, Some((5.0, 100.0))), Some((15.0, 120.0, 30.0, 40.0)));
        assert_eq!(parse_screenshot_clip(&rect, None), Some((10.0, 20.0, 30.0, 40.0)));
        assert_eq!(parse_screenshot_clip(&json!({ "x": 1 }), None), None);
    }

    #[test]
    fn dialog_marker_parser_restores_kind_and_strips_prefix() {
        assert_eq!(parse_dialog_marker("prompt", "__IHUI_DIALOG__confirm__确定继续吗？"), ("confirm", "确定继续吗？".to_string()));
        assert_eq!(parse_dialog_marker("prompt", "__IHUI_DIALOG__alert__保存成功"), ("alert", "保存成功".to_string()));
        assert_eq!(parse_dialog_marker("prompt", "__IHUI_DIALOG__prompt__请输入名称"), ("prompt", "请输入名称".to_string()));
        assert_eq!(parse_dialog_marker("prompt", "普通提示"), ("prompt", "普通提示".to_string()));
        assert_eq!(parse_dialog_marker("alert", "__IHUI_DIALOG__unknown__x"), ("alert", "__IHUI_DIALOG__unknown__x".to_string()));
    }

    #[test]
    fn merge_dialog_events_consumes_one_shot_and_caps_log() {
        let _guard = dialog_test_lock();
        let _ = dialog_command(&json!({
            "reset": true,
            "defaultChoice": "dismiss",
            "choice": "accept",
            "promptText": "李总"
        }));
        merge_dialog_events(vec![json!({
            "kind": "prompt",
            "message": "请输入名称",
            "handled": "accepted",
            "choiceSource": "one-shot-rule",
            "resultText": "李总"
        })]);
        let snap = dialog_snapshot();
        assert_eq!(snap["nextChoice"], Value::Null);
        assert_eq!(snap["promptText"], Value::Null);
        assert_eq!(snap["count"], 1);
        assert_eq!(snap["last"]["kind"], "prompt");
        assert_eq!(snap["last"]["seq"], 1);
        assert_eq!(snap["last"]["resultText"], "李总");

        let bulk: Vec<Value> = (0..25)
            .map(|i| {
                json!({
                    "kind": "alert",
                    "message": format!("提示{i}"),
                    "handled": "dismissed",
                    "choiceSource": "default-rule"
                })
            })
            .collect();
        merge_dialog_events(bulk);
        let snap = dialog_snapshot();
        assert_eq!(snap["count"], 26);
        assert_eq!(snap["log"].as_array().map(|a| a.len()), Some(20));
        assert_eq!(snap["log"][0]["seq"], 7);
        assert_eq!(snap["last"]["seq"], 26);
        let _ = dialog_command(&json!({ "reset": true }));
    }

    #[test]
    fn dialog_shim_runs_sync_policy_engine_without_native_prompt() {
        assert!(DIALOG_SHIM_JS.contains("__ihuiDialogShim"));
        assert!(DIALOG_SHIM_JS.contains("__ihuiDialogSync"));
        assert!(DIALOG_SHIM_JS.contains("__ihuiDialogDrain"));
        assert!(DIALOG_SHIM_JS.contains("window.confirm = function"));
        assert!(DIALOG_SHIM_JS.contains("window.alert = function"));
        assert!(DIALOG_SHIM_JS.contains("window.prompt = function"));
        assert!(DIALOG_SHIM_JS.contains("one-shot-rule"));
        assert!(DIALOG_SHIM_JS.contains("default-rule"));
        assert!(DIALOG_SHIM_JS.contains("p.choice === 'accept'"));
        assert!(!DIALOG_SHIM_JS.contains("nativePrompt"));
        assert!(!DIALOG_SHIM_JS.contains("__IHUI_DIALOG__"));
    }
}
