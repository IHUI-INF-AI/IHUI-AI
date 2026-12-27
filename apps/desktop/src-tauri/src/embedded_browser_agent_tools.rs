// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 内置浏览器 AI 自动操作的底层支撑：页内脚本注入、CDP 真鼠键、脚本弹窗接管、
//! 动作时间线、文件上传与整页/元素截图。动作分发仍在 `embedded_browser_agent.rs`。

use std::collections::{HashMap, HashSet, VecDeque};
use std::path::PathBuf;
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
/// 运行时助手全局隐藏垫片：把宿主用到的 46 个 `__ihui*` 助手改为全局词法绑定（`let`），
/// 不挂在 `window` 上，`Object.keys` / `for..in` / `Object.getOwnPropertyNames` / `Reflect.ownKeys`
/// 均看不到助手；后续初始化脚本、资源脚本与 Rust 侧 eval 通过裸标识符直接访问。
pub(crate) const HELPER_HIDE_JS: &str = "let __ihuiLexical = true, __ihuiNav, __ihuiBarInstalled, __ihuiBarRender, __ihuiPick, __ihuiPickActive, __ihuiPickOff, __ihuiAgentBadge, __ihuiAgentConfirm, __ihuiAgentBusy, __ihuiAgentLockSync, __ihuiAgentObs, __ihuiAgentTools, __ihuiPageApiV1, __ihuiAgentPageApiInstall, __ihuiAgentPageApiError, __ihuiAgentToolsError, __ihuiFrameAssist, __ihuiFrameChildEls, __ihuiFrameAnnounce, __ihuiFrameRectOf, __ihuiFrameFid, __ihuiRespFloor, __ihuiNetIdleSince, __ihuiDialogShim, __ihuiDialogSync, __ihuiDialogDrain, __ihuiWindowShim, __ihuiSeq, __ihuiChildren, __ihuiChildPostMessage, __ihuiContextMenu, __ihuiOpenerBridge, __IHUI_DOCK_PICK_READY, __ihuiDockPickStart, __ihuiDockPickStop, __ihuiDockMeasure, __ihuiDockSig, __ihuiDockSentAt, __ihuiDockRo, __ihuiDockRaf, __ihuiDockSeen, __ihuiDockTimer, __ihuiSourceProbe, __ihuiTranslateState, __ihuiFind, __IHUI_READER_ON, __IHUI_READER_PREV_OVERFLOW;";
/// 同步弹窗垫片：Tauri 的 dialog 插件会把 `window.confirm/alert` 全局改成返回 Promise 的
/// 异步函数（页面拿到 `[object Promise]`，而且原生模态会卡住脚本线程）。这里改由页内
/// 同步策略表直接裁决并记账：宿主在每个动作前把策略下发进页面、动作后收回事件日志，
/// 页面既拿到同步返回值，又永远不会被系统弹窗阻塞。
pub(crate) const DIALOG_SHIM_JS: &str = r#"(function(){
  try {
    if (__ihuiDialogShim) { return; }
    var state = { defaultChoice: 'dismiss', nextChoice: null, promptText: null, events: [], seq: 0 };
    __ihuiDialogShim = 1;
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
    __ihuiDialogSync = function (cfg) {
      cfg = cfg || {};
      state.defaultChoice = cfg.defaultChoice === 'accept' ? 'accept' : 'dismiss';
      state.nextChoice = (cfg.nextChoice === 'accept' || cfg.nextChoice === 'dismiss') ? cfg.nextChoice : null;
      state.promptText = (typeof cfg.promptText === 'string') ? cfg.promptText : null;
      return true;
    };
    __ihuiDialogDrain = function () {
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
    let probe = "(function(){try{return {ok:true,tools:!!__ihuiAgentTools,page:!!(__ihuiPageApiV1&&__ihuiPageApiV1.schema===1),obs:!!__ihuiAgentObs,dialog:!!__ihuiDialogShim};}catch(e){return {ok:false,error:(e&&e.message)||String(e)};}})();";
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

/// 调页内 `__ihuiAgentTools.<fn>(...args)`：参数由 Rust 侧 JSON 序列化，结果必为 JSON。
pub(crate) async fn call_tool_on(
    wv: &tauri::webview::Webview,
    fn_name: &str,
    args: Vec<Value>,
    timeout: Duration,
) -> Result<Value, String> {
    let args_json = serde_json::to_string(&args).map_err(|e| format!("序列化参数失败: {e}"))?;
    let fn_json = serde_json::to_string(fn_name).unwrap_or_else(|_| "\"\"".to_string());
    let script = format!(
        "(function(){{try{{var t=__ihuiAgentTools;if(!t)return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本未安装，请刷新页面或稍后重试'}};var fn=t[{fn_json}];if(typeof fn!=='function')return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本缺少方法'}};var args={args_json};return fn.apply(t,args);}}catch(e){{return {{ok:false,code:'SCRIPT_ERROR',error:(e&&e.message)||String(e)}};}}}})();"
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

// ==================== 子框架（含跨域 iframe）支持 ====================
//
// WebView2 把跨域 iframe 放进独立的 OOPIF 渲染进程，顶层 CDP 的 Page.getFrameTree
// 只返回主框架（2026-12-21 实测），因此不能用 CDP 枚举/执行跨域框架。改用 WebView2
// 原生 Frame API + 页内 postMessage 几何握手：
// 1) 在停靠浏览器/独立浏览器的 CoreWebView2 上挂 FrameCreated 钩子，把所有框架句柄
//    （含动态创建/嵌套子框架，Frame7.FrameCreated）登记到 UI 线程注册表；
// 2) 初始化脚本在全部框架执行（PAGE_API_JS / TOOLS_JS 自动放行子框架），动作脚本经
//    CoreWebView2Frame2.ExecuteScript 在目标文档内直接求值；
// 3) 框架内文档跳转后 Frame 句柄仍对应同一框架元素（FrameId 稳定），无需重建上下文；
// 4) 坐标由子框架 announce + 父框架按 event.source 认领 iframe 元素回报矩形，逐级
//    累加得到顶层视口偏移，供 CDP 真鼠键与元素截图使用。

#[derive(Clone, Debug)]
pub(crate) struct FrameTarget {
    pub frame_id: String,
    pub url: String,
    pub offset: (f64, f64),
    pub depth: usize,
}

#[cfg(windows)]
#[derive(Clone)]
struct FrameRec {
    frame: webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Frame,
    parent_id: Option<String>,
    depth: usize,
}

#[cfg(windows)]
thread_local! {
    static FRAME_REG: std::cell::RefCell<HashMap<String, FrameRec>> = std::cell::RefCell::new(HashMap::new());
    static FRAME_HOOKED: std::cell::RefCell<HashMap<String, usize>> = std::cell::RefCell::new(HashMap::new());
}

#[derive(Clone, Debug)]
struct FrameBrief {
    frame_id: String,
    parent_id: Option<String>,
    depth: usize,
}

fn frame_ref_map() -> &'static Mutex<HashMap<String, String>> {
    static MAP: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    MAP.get_or_init(|| Mutex::new(HashMap::new()))
}

fn ref_owner_key(wv: &tauri::webview::Webview, handle: &str) -> String {
    format!("{}::{}", wv.label(), handle)
}

/// 顶层请求归一化：空 / main / top / 0 返回 None（=顶层），其余原样返回框架 ID。
fn normalize_frame_req(raw: Option<&str>) -> Option<String> {
    let s = raw?.trim();
    if s.is_empty() {
        return None;
    }
    let lower = s.to_ascii_lowercase();
    if matches!(lower.as_str(), "main" | "top" | "0") {
        return None;
    }
    Some(s.to_string())
}

fn url_origin(raw: &str) -> Option<String> {
    let u = tauri::Url::parse(raw).ok()?;
    let scheme = u.scheme();
    if scheme == "file" {
        return Some("file://".to_string());
    }
    if scheme != "http" && scheme != "https" && scheme != "chrome-extension" {
        return None;
    }
    let host = u.host_str()?;
    let host_port = match u.port() {
        Some(p) if !((scheme == "http" && p == 80) || (scheme == "https" && p == 443)) => {
            format!("{host}:{p}")
        }
        _ => host.to_string(),
    };
    Some(format!("{scheme}://{host_port}"))
}

/// 对外输出的框架 URL：去掉查询串/片段（避免把 token 带进时间线/结果），并限长。
pub(crate) fn sanitize_frame_url(raw: &str) -> String {
    let t = raw.trim();
    if t.is_empty() {
        return String::new();
    }
    let stripped = t.split(['?', '#']).next().unwrap_or(t);
    if stripped.chars().count() > 300 {
        let mut out: String = stripped.chars().take(300).collect();
        out.push('…');
        out
    } else {
        stripped.to_string()
    }
}

/// WebView2 Frame2.ExecuteScript 返回的是「脚本完成值的 JSON 字面量」；若完成值是字符串
/// （例如脚本里自己 JSON.stringify 了一次），再尝试解一层。
fn parse_frame_script_result(raw: &str) -> Result<Value, String> {
    let value: Value = serde_json::from_str(raw)
        .map_err(|e| format!("框架脚本返回值不是合法 JSON: {e}"))?;
    if let Value::String(inner) = &value {
        if let Ok(parsed) = serde_json::from_str::<Value>(inner) {
            return Ok(parsed);
        }
    }
    Ok(value)
}

#[cfg(windows)]
fn register_frame_handle(
    label: String,
    frame: webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Frame,
    parent_id: Option<String>,
    depth: usize,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2Frame5, ICoreWebView2Frame7};
    use webview2_com::{FrameChildFrameCreatedEventHandler, FrameDestroyedEventHandler};
    use windows_core::Interface;
    let Ok(f5) = frame.cast::<ICoreWebView2Frame5>() else {
        log::warn!("[embedded-browser] 框架不支持 Frame5.FrameId，跳过登记");
        return;
    };
    let mut id: u32 = 0;
    if let Err(e) = unsafe { f5.FrameId(&mut id) } {
        log::warn!("[embedded-browser] 读取框架 FrameId 失败: {e}");
        return;
    }
    let fid = format!("f{id}");
    let key = format!("{label}::{fid}");
    FRAME_REG.with(|cell| {
        if let Ok(mut reg) = cell.try_borrow_mut() {
            reg.insert(
                key.clone(),
                FrameRec {
                    frame: frame.clone(),
                    parent_id: parent_id.clone(),
                    depth,
                },
            );
        }
    });
    log::info!("[embedded-browser] 登记框架 {key} parent={parent_id:?} depth={depth}");

    let key_gone = key.clone();
    let destroyed = FrameDestroyedEventHandler::create(Box::new(move |_sender, _args| {
        FRAME_REG.with(|cell| {
            if let Ok(mut reg) = cell.try_borrow_mut() {
                reg.remove(&key_gone);
            }
        });
        Ok(())
    }));
    let mut tok_destroyed = 0i64;
    let _ = unsafe { frame.add_Destroyed(&destroyed, &mut tok_destroyed) };

    // 嵌套框架（Frame7.add_FrameCreated）；运行时不支持时嵌套层仅能由父框架页内遍历覆盖
    if let Ok(f7) = frame.cast::<ICoreWebView2Frame7>() {
        let label_child = label.clone();
        let parent_fid = fid.clone();
        let child_depth = depth + 1;
        let child_handler = FrameChildFrameCreatedEventHandler::create(Box::new(move |_sender, args| {
            if let Some(args) = args {
                if let Ok(child) = unsafe { args.Frame() } {
                    register_frame_handle(label_child.clone(), child, Some(parent_fid.clone()), child_depth);
                }
            }
            Ok(())
        }));
        let mut tok_child = 0i64;
        let _ = unsafe { f7.add_FrameCreated(&child_handler, &mut tok_child) };
    }
}

#[cfg(windows)]
fn install_frame_hooks_core(
    core: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2,
    label: &str,
) -> windows_core::Result<()> {
    use webview2_com::FrameCreatedEventHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_4;
    use windows_core::Interface;
    let core4: ICoreWebView2_4 = core.cast()?;
    let label = label.to_string();
    let handler = FrameCreatedEventHandler::create(Box::new(move |_sender, args| {
        let Some(args) = args else { return Ok(()); };
        if let Ok(frame) = unsafe { args.Frame() } {
            register_frame_handle(label.clone(), frame, None, 1);
        }
        Ok(())
    }));
    let mut token = 0i64;
    unsafe { core4.add_FrameCreated(&handler, &mut token)?; }
    Ok(())
}

/// 给一个 webview 挂框架钩子（幂等；CoreWebView2 指针变化时重挂）。
#[cfg(windows)]
pub(crate) fn install_frame_hooks(wv: &tauri::webview::Webview) {
    let label = wv.label().to_string();
    let label_plugin = label.clone();
    let delivered = wv.with_webview(move |pw| {
        let core = match unsafe { pw.controller().CoreWebView2() } {
            Ok(c) => c,
            Err(e) => {
                log::warn!("[embedded-browser] 挂框架钩子取 CoreWebView2 失败({label_plugin}): {e}");
                return;
            }
        };
        let raw = {
            use windows_core::Interface;
            core.as_raw() as usize
        };
        let need = FRAME_HOOKED.with(|m| {
            let mut m = m.borrow_mut();
            if m.get(&label_plugin).copied() == Some(raw) {
                false
            } else {
                m.insert(label_plugin.clone(), raw);
                true
            }
        });
        if !need {
            return;
        }
        if let Err(e) = install_frame_hooks_core(&core, &label_plugin) {
            log::warn!("[embedded-browser] 挂 FrameCreated 钩子失败({label_plugin}): {e}");
        }
    });
    if let Err(e) = delivered {
        log::warn!("[embedded-browser] with_webview 挂框架钩子失败({label}): {e}");
    }
}

#[cfg(not(windows))]
pub(crate) fn install_frame_hooks(_wv: &tauri::webview::Webview) {}

#[cfg(windows)]
async fn call_frame_exec_on(
    wv: &tauri::webview::Webview,
    frame_id: &str,
    script: String,
    timeout: Duration,
) -> Result<Value, String> {
    use webview2_com::ExecuteScriptCompletedHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Frame2;
    use windows_core::Interface;
    let label = wv.label().to_string();
    let key = format!("{label}::{frame_id}");
    let frame_id_owned = frame_id.to_string();
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let delivered = wv.with_webview(move |_pw| {
        let frame = FRAME_REG.with(|cell| {
            cell.try_borrow()
                .ok()
                .and_then(|reg| reg.get(&key).map(|r| r.frame.clone()))
        });
        let Some(frame) = frame else {
            let _ = tx.send(Err(format!("框架 {frame_id_owned} 不可用（可能已销毁或正在跳转）")));
            return;
        };
        let Ok(frame2) = frame.cast::<ICoreWebView2Frame2>() else {
            let _ = tx.send(Err("当前 WebView2 不支持在框架内执行脚本".to_string()));
            return;
        };
        let tx_cb = tx.clone();
        let handler = ExecuteScriptCompletedHandler::create(Box::new(move |hr, raw: String| {
            if let Err(e) = hr {
                let _ = tx_cb.send(Err(format!("框架脚本执行失败: {e}")));
            } else {
                let _ = tx_cb.send(Ok(raw));
            }
            Ok(())
        }));
        if let Err(e) = unsafe {
            frame2.ExecuteScript(&windows_core::HSTRING::from(script.as_str()), &handler)
        } {
            let _ = tx.send(Err(format!("框架脚本执行失败: {e}")));
        }
    });
    if let Err(e) = delivered {
        return Err(format!("无法访问停靠浏览器框架: {e}"));
    }
    let timeout_ms = timeout.as_millis().max(1) as u64;
    let raw = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_millis(timeout_ms)))
        .await
        .map_err(|e| format!("等待框架脚本任务失败: {e}"))?
        .map_err(|_| "等待框架脚本返回超时".to_string())??;
    parse_frame_script_result(&raw)
}

#[cfg(not(windows))]
async fn call_frame_exec_on(
    _wv: &tauri::webview::Webview,
    _frame_id: &str,
    _script: String,
    _timeout: Duration,
) -> Result<Value, String> {
    Err("跨域框架内执行仅支持 Windows WebView2".to_string())
}

async fn frame_records_on(wv: &tauri::webview::Webview) -> Vec<FrameBrief> {
    #[cfg(windows)]
    {
        let label = wv.label().to_string();
        let (tx, rx) = std::sync::mpsc::channel::<Vec<FrameBrief>>();
        let delivered = wv.with_webview(move |_pw| {
            let prefix = format!("{label}::");
            let mut list = Vec::new();
            FRAME_REG.with(|cell| {
                if let Ok(reg) = cell.try_borrow() {
                    for (key, rec) in reg.iter() {
                        if let Some(fid) = key.strip_prefix(prefix.as_str()) {
                            list.push(FrameBrief {
                                frame_id: fid.to_string(),
                                parent_id: rec.parent_id.clone(),
                                depth: rec.depth,
                            });
                        }
                    }
                }
            });
            let _ = tx.send(list);
        });
        if delivered.is_err() {
            return Vec::new();
        }
        let mut list = tauri::async_runtime::spawn_blocking(move || {
            rx.recv_timeout(Duration::from_millis(2000)).unwrap_or_default()
        })
        .await
        .unwrap_or_default();
        list.sort_by(|a, b| {
            let ka = a.frame_id.strip_prefix('f').and_then(|s| s.parse::<u32>().ok()).unwrap_or(0);
            let kb = b.frame_id.strip_prefix('f').and_then(|s| s.parse::<u32>().ok()).unwrap_or(0);
            a.depth.cmp(&b.depth).then_with(|| ka.cmp(&kb))
        });
        list
    }
    #[cfg(not(windows))]
    {
        let _ = wv;
        Vec::new()
    }
}

async fn frame_meta_on(wv: &tauri::webview::Webview, frame_id: &str) -> Result<Value, String> {
    const META_JS: &str = "(function(){try{return {ok:true,url:String(location.href||''),title:String(document.title||''),readyState:String(document.readyState||''),origin:String(location.origin||''),name:String(window.name||''),viewport:{w:Number(window.innerWidth)||0,h:Number(window.innerHeight)||0},scrollX:Number(window.scrollX)||0,scrollY:Number(window.scrollY)||0,tools:!!__ihuiAgentTools,page:!!(__ihuiPageApiV1&&__ihuiPageApiV1.schema===1),obs:!!__ihuiAgentObs};}catch(e){return {ok:false,code:'SCRIPT_ERROR',error:String((e&&e.message)||e)};}})()";
    let v = call_frame_exec_on(wv, frame_id, META_JS.to_string(), Duration::from_millis(4000)).await?;
    if v.get("ok").and_then(Value::as_bool) == Some(true) {
        return Ok(v);
    }
    Err(v.get("error")
        .and_then(Value::as_str)
        .unwrap_or("读取框架信息失败")
        .to_string())
}

/// 确保框架文档里装有页内 API / 定位动作脚本（初始化脚本已覆盖常规场景，这里兜底老框架）。
async fn ensure_frame_asset_on(wv: &tauri::webview::Webview, frame_id: &str) -> Result<(), String> {
    let meta = frame_meta_on(wv, frame_id).await?;
    let tools = meta.get("tools").and_then(Value::as_bool).unwrap_or(false);
    let page = meta.get("page").and_then(Value::as_bool).unwrap_or(false);
    let obs = meta.get("obs").and_then(Value::as_bool).unwrap_or(false);
    if tools && page && obs {
        return Ok(());
    }
    if !page {
        let script = format!("__ihuiFrameAssist = true;\n{PAGE_API_JS}");
        call_frame_exec_on(wv, frame_id, script, Duration::from_millis(8000)).await?;
    }
    if !obs {
        let script = format!("__ihuiFrameAssist = true;\n{OBSERVE_JS}");
        let _ = call_frame_exec_on(wv, frame_id, script, Duration::from_millis(8000)).await;
    }
    if !tools || !page {
        let script = format!("__ihuiFrameAssist = true;\n{TOOLS_JS}");
        call_frame_exec_on(wv, frame_id, script, Duration::from_millis(8000)).await?;
    }
    let meta2 = frame_meta_on(wv, frame_id).await?;
    if meta2.get("tools").and_then(Value::as_bool) != Some(true) {
        return Err("框架内页面动作脚本注入失败".to_string());
    }
    Ok(())
}

/// 子框架 announce 自己 → 父框架用 event.source 认领 iframe 元素 → 回报子框架在父视口内的
/// 内容区矩形（已扣边框/内边距）。返回 (x, y, w, h)。
async fn frame_announce_and_rect_on(
    wv: &tauri::webview::Webview,
    child_fid: &str,
    parent_fid: Option<&str>,
) -> Result<(f64, f64, f64, f64), String> {
    let fid_json = serde_json::to_string(child_fid).unwrap_or_else(|_| "\"\"".to_string());
    let announce = format!(
        "(function(){{try{{return __ihuiFrameAnnounce ? __ihuiFrameAnnounce({fid_json}) : {{ok:false,code:'FRAME_HELPER_MISSING'}};}}catch(e){{return {{ok:false,code:'SCRIPT_ERROR',error:String((e&&e.message)||e)}};}}}})()"
    );
    let query = format!(
        "(function(){{try{{return __ihuiFrameRectOf ? __ihuiFrameRectOf({fid_json}) : {{ok:false,code:'FRAME_HELPER_MISSING'}};}}catch(e){{return {{ok:false,code:'SCRIPT_ERROR',error:String((e&&e.message)||e)}};}}}})()"
    );
    let mut last_err = String::new();
    for attempt in 0..30 {
        if attempt == 0 || attempt == 6 || attempt == 14 || attempt == 22 {
            match call_frame_exec_on(wv, child_fid, announce.clone(), Duration::from_millis(3000)).await {
                Ok(v) if v.get("ok").and_then(Value::as_bool) == Some(true) => {}
                Ok(v) => {
                    last_err = v
                        .get("error")
                        .and_then(Value::as_str)
                        .unwrap_or("框架未响应定位握手")
                        .to_string();
                }
                Err(e) => last_err = e,
            }
            if attempt == 0 {
                // postMessage 是异步任务，留一个事件循环让父页面先认领 iframe 元素
                tokio::time::sleep(Duration::from_millis(14)).await;
            }
        }
        let looked = match parent_fid {
            Some(pid) => call_frame_exec_on(wv, pid, query.clone(), Duration::from_millis(3000)).await,
            None => eval_json_on(wv, &query, Duration::from_millis(3000)).await,
        };
        if let Ok(v) = looked {
            if v.get("ok").and_then(Value::as_bool) == Some(true)
                && v.get("x").and_then(Value::as_f64).is_some()
                && v.get("y").and_then(Value::as_f64).is_some()
            {
                return Ok((
                    v.get("x").and_then(Value::as_f64).unwrap_or(0.0),
                    v.get("y").and_then(Value::as_f64).unwrap_or(0.0),
                    v.get("w").and_then(Value::as_f64).unwrap_or(0.0),
                    v.get("h").and_then(Value::as_f64).unwrap_or(0.0),
                ));
            }
            if last_err.is_empty() {
                last_err = v
                    .get("error")
                    .and_then(Value::as_str)
                    .or_else(|| v.get("code").and_then(Value::as_str))
                    .unwrap_or("父框架未找到子框架元素")
                    .to_string();
            }
        }
        tokio::time::sleep(Duration::from_millis(22)).await;
    }
    Err(if last_err.is_empty() {
        format!("无法定位框架 {child_fid} 在父页面中的位置")
    } else {
        format!("无法定位框架 {child_fid} 在父页面中的位置: {last_err}")
    })
}

/// 逐级累加框架偏移，得到相对顶层视口的 (x, y, 框架盒宽, 框架盒高, depth)。
async fn frame_offset_on(
    wv: &tauri::webview::Webview,
    frame_id: &str,
) -> Result<(f64, f64, f64, f64, usize), String> {
    let records = frame_records_on(wv).await;
    let map: HashMap<&str, &FrameBrief> = records
        .iter()
        .map(|r| (r.frame_id.as_str(), r))
        .collect();
    let mut chain: Vec<FrameBrief> = Vec::new();
    let mut cursor = Some(frame_id.to_string());
    let mut guard = 0usize;
    while let Some(fid) = cursor {
        let Some(rec) = map.get(fid.as_str()) else {
            return Err(format!(
                "未找到框架 {fid}（可能已销毁或尚未登记，请重新获取 frames 列表）"
            ));
        };
        chain.push((*rec).clone());
        cursor = rec.parent_id.clone();
        guard += 1;
        if guard > 40 {
            return Err("框架层级过深或出现循环引用".to_string());
        }
    }
    let depth = chain.first().map(|r| r.depth).unwrap_or(1);
    let mut ox = 0.0f64;
    let mut oy = 0.0f64;
    let mut size = (0.0f64, 0.0f64);
    for rec in chain.iter().rev() {
        let rect = frame_announce_and_rect_on(wv, &rec.frame_id, rec.parent_id.as_deref()).await?;
        ox += rect.0;
        oy += rect.1;
        size = (rect.2, rect.3);
    }
    Ok((ox, oy, size.0, size.1, depth))
}

fn requested_frame_id(wv: &tauri::webview::Webview, params: &Value) -> Option<String> {
    let obj = params.as_object()?;
    if let Some(raw) = obj.get("frameId").and_then(Value::as_str) {
        return normalize_frame_req(Some(raw));
    }
    let ref_id = obj.get("ref").and_then(Value::as_str)?;
    frame_ref_map()
        .lock()
        .ok()
        .and_then(|map| map.get(&ref_owner_key(wv, ref_id)).cloned())
}

async fn resolve_frame_target_on(
    wv: &tauri::webview::Webview,
    params_hint: &Value,
) -> Result<Option<FrameTarget>, String> {
    let Some(requested) = requested_frame_id(wv, params_hint) else {
        return Ok(None);
    };
    let records = frame_records_on(wv).await;
    if !records.iter().any(|r| r.frame_id == requested) {
        return Err(format!(
            "未找到框架 {requested}（可能已销毁或尚未登记，请重新获取 frames 列表）"
        ));
    }
    ensure_frame_asset_on(wv, &requested).await?;
    let meta = frame_meta_on(wv, &requested).await?;
    let url = meta
        .get("url")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let (ox, oy, _w, _h, depth) = frame_offset_on(wv, &requested).await?;
    Ok(Some(FrameTarget {
        frame_id: requested,
        url,
        offset: (ox.round(), oy.round()),
        depth,
    }))
}

/// 记录快照 handle 归属的框架，后续动作只带 ref 不带 frameId 时也能落到正确框架。
pub(crate) fn remember_frame_refs(wv: &tauri::webview::Webview, frame_id: &str, snapshot: &Value) {
    let Some(rows) = snapshot.get("rows").and_then(Value::as_array) else {
        return;
    };
    let Ok(mut map) = frame_ref_map().lock() else {
        return;
    };
    if map.len() > 4000 {
        map.clear();
    }
    for row in rows {
        for key in ["handle", "ref"] {
            if let Some(handle) = row.get(key).and_then(Value::as_str) {
                if handle.starts_with("el:") {
                    map.insert(ref_owner_key(wv, handle), frame_id.to_string());
                }
            }
        }
    }
}

fn tool_call_script(fn_name: &str, args: &[Value]) -> Result<String, String> {
    let args_json = serde_json::to_string(args).map_err(|e| format!("序列化参数失败: {e}"))?;
    let fn_json = serde_json::to_string(fn_name).unwrap_or_else(|_| "\"\"".to_string());
    Ok(format!(
        "(function(){{try{{var t=__ihuiAgentTools;if(!t)return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本未安装到当前框架，请稍后重试'}};var fn=t[{fn_json}];if(typeof fn!=='function')return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本缺少方法'}};var args={args_json};return fn.apply(t,args);}}catch(e){{return {{ok:false,code:'SCRIPT_ERROR',error:(e&&e.message)||String(e)}};}}}})();"
    ))
}

async fn call_tool_script_on(
    wv: &tauri::webview::Webview,
    fn_name: &str,
    args: &[Value],
    timeout: Duration,
) -> Result<Value, String> {
    let script = tool_call_script(fn_name, args)?;
    eval_json_on(wv, &script, timeout).await
}

async fn eval_frame_script_with_retry(
    wv: &tauri::webview::Webview,
    _hint: &Value,
    target: &Option<FrameTarget>,
    script: &str,
    timeout: Duration,
) -> Result<Value, String> {
    let Some(t) = target else {
        return eval_json_on(wv, script, timeout).await;
    };
    call_frame_exec_on(wv, &t.frame_id, script.to_string(), timeout).await
}

/// 只解析当前动作的 webview 与目标框架（不调用页内工具），供截图等分支自行选择路径。
pub(crate) async fn resolve_active_target(
    app: &AppHandle,
    dock_tabs: bool,
    params_hint: &Value,
) -> Result<(tauri::webview::Webview, Option<FrameTarget>), String> {
    let wv = ensure_assets(app, dock_tabs).await?;
    let target = resolve_frame_target_on(&wv, params_hint).await?;
    Ok((wv, target))
}

/// 在动作参数指定的目标框架（或顶层）里调用页内工具函数。
pub(crate) async fn call_tool_for(
    app: &AppHandle,
    dock_tabs: bool,
    params_hint: &Value,
    fn_name: &str,
    args: Vec<Value>,
    timeout: Duration,
) -> Result<(Value, Option<FrameTarget>, tauri::webview::Webview), String> {
    let wv = ensure_assets(app, dock_tabs).await?;
    let mut target = resolve_frame_target_on(&wv, params_hint).await?;
    let script = tool_call_script(fn_name, &args)?;
    let value = eval_frame_script_with_retry(&wv, params_hint, &target, &script, timeout).await?;
    // prepare/prepareDrag/focus 可能把元素 scrollIntoView，连带滚动父页面或父框架；
    // 必须在页内准备完成后再量一次偏移，否则 CDP 真鼠键会点到滚动前的旧坐标。
    if let Some(t) = target.as_ref() {
        if let Ok((ox, oy, _w, _h, _d)) = frame_offset_on(&wv, &t.frame_id).await {
            if let Ok(meta) = frame_meta_on(&wv, &t.frame_id).await {
                let url = meta.get("url").and_then(Value::as_str).map(|s| s.to_string());
                if let Some(t) = target.as_mut() {
                    t.offset = (ox.round(), oy.round());
                    if let Some(u) = url {
                        t.url = u;
                    }
                }
            }
        }
    }
    Ok((value, target, wv))
}

/// 在动作参数指定的目标框架（或顶层）执行固定 JS 模板并取回 JSON。
pub(crate) async fn eval_script_for(
    app: &AppHandle,
    dock_tabs: bool,
    params_hint: &Value,
    script: &str,
    timeout: Duration,
) -> Result<(Value, Option<FrameTarget>, tauri::webview::Webview), String> {
    let wv = ensure_assets(app, dock_tabs).await?;
    let target = resolve_frame_target_on(&wv, params_hint).await?;
    let value = eval_frame_script_with_retry(&wv, params_hint, &target, script, timeout).await?;
    Ok((value, target, wv))
}

/// 读取观测数据：带 `frameId` 只读指定框架；不带 `frameId` 且 `scope=all`（默认）时聚合
/// 顶层与所有跨域 iframe（条目附带 frameId / frameUrl，按时间戳升序）；`scope=top` 只读顶层。
pub(crate) async fn observe_read_aggregate(
    app: &AppHandle,
    dock_tabs: bool,
    params: &Value,
    kind: &str,
    clear: bool,
    include_bodies: bool,
) -> Result<Value, String> {
    let wv = ensure_assets(app, dock_tabs).await?;
    let list_key = if kind == "console" { "console" } else { "network" };
    let opts = if include_bodies {
        json!({ "includeBodies": true })
    } else {
        json!({})
    };
    let requested = requested_frame_id(&wv, params);
    if let Some(fid) = requested {
        let records = frame_records_on(&wv).await;
        if !records.iter().any(|r| r.frame_id == fid) {
            return Err(format!(
                "未找到框架 {fid}（可能已销毁或尚未登记，请重新获取 frames 列表）"
            ));
        }
        ensure_frame_asset_on(&wv, &fid).await?;
        let raw_url = frame_meta_on(&wv, &fid)
            .await
            .ok()
            .and_then(|m| m.get("url").and_then(Value::as_str).map(|s| s.to_string()))
            .unwrap_or_default();
        let script = tool_call_script(
            "observeRead",
            &[json!(kind), json!(clear), opts],
        )?;
        let raw = call_frame_exec_on(&wv, &fid, script, Duration::from_millis(6000)).await?;
        if raw.get("ok").and_then(Value::as_bool) == Some(false) {
            return Ok(raw);
        }
        let mut out = raw.as_object().cloned().unwrap_or_default();
        let furl = sanitize_frame_url(
            raw.get("frameUrl")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
                .unwrap_or(&raw_url),
        );
        if let Some(arr) = out.get_mut(list_key).and_then(Value::as_array_mut) {
            for entry in arr {
                if let Some(o) = entry.as_object_mut() {
                    o.insert("frameId".to_string(), json!(fid));
                    o.insert("frameUrl".to_string(), json!(furl));
                }
            }
        }
        out.insert("ok".to_string(), json!(true));
        out.insert("scope".to_string(), json!("frame"));
        out.insert(
            "frames".to_string(),
            json!([{ "frameId": fid, "url": furl, "ok": true }]),
        );
        return Ok(Value::Object(out));
    }
    let scope = params
        .get("scope")
        .and_then(Value::as_str)
        .unwrap_or("all")
        .to_ascii_lowercase();
    let top_only = scope == "top"
        || scope == "main"
        || params
            .get("topOnly")
            .and_then(Value::as_bool)
            .unwrap_or(false);
    if top_only {
        return call_tool_script_on(
            &wv,
            "observeRead",
            &[json!(kind), json!(clear), opts],
            Duration::from_millis(6000),
        )
        .await;
    }
    let mut entries: Vec<Value> = Vec::new();
    let mut frames_meta: Vec<Value> = Vec::new();
    let mut pending_total = 0u64;
    let top_raw = call_tool_script_on(
        &wv,
        "observeRead",
        &[json!(kind), json!(clear), opts.clone()],
        Duration::from_millis(6000),
    )
    .await?;
    if top_raw.get("ok").and_then(Value::as_bool) == Some(false) {
        return Ok(top_raw);
    }
    let top_pending = top_raw.get("pending").and_then(Value::as_u64).unwrap_or(0);
    pending_total += top_pending;
    let top_url = sanitize_frame_url(
        top_raw
            .get("frameUrl")
            .and_then(Value::as_str)
            .unwrap_or(""),
    );
    if let Some(arr) = top_raw.get(list_key).and_then(Value::as_array) {
        for entry in arr {
            let mut e = entry.clone();
            if let Some(o) = e.as_object_mut() {
                o.insert("frameId".to_string(), json!("main"));
                o.insert("frameUrl".to_string(), json!(top_url));
            }
            entries.push(e);
        }
    }
    frames_meta.push(json!({
        "frameId": "main",
        "url": top_url,
        "ok": true,
        "pending": top_pending,
    }));
    for rec in frame_records_on(&wv).await {
        if let Err(e) = ensure_frame_asset_on(&wv, &rec.frame_id).await {
            frames_meta.push(json!({
                "frameId": rec.frame_id,
                "ok": false,
                "error": e,
            }));
            continue;
        }
        let meta_url = frame_meta_on(&wv, &rec.frame_id)
            .await
            .ok()
            .and_then(|m| m.get("url").and_then(Value::as_str).map(|s| s.to_string()))
            .unwrap_or_default();
        let script = tool_call_script(
            "observeRead",
            &[json!(kind), json!(clear), opts.clone()],
        )?;
        match call_frame_exec_on(&wv, &rec.frame_id, script, Duration::from_millis(6000)).await {
            Ok(raw) if raw.get("ok").and_then(Value::as_bool) != Some(false) => {
                let pending = raw.get("pending").and_then(Value::as_u64).unwrap_or(0);
                pending_total += pending;
                let furl = sanitize_frame_url(
                    raw.get("frameUrl")
                        .and_then(Value::as_str)
                        .filter(|s| !s.is_empty())
                        .unwrap_or(&meta_url),
                );
                if let Some(arr) = raw.get(list_key).and_then(Value::as_array) {
                    for entry in arr {
                        let mut e = entry.clone();
                        if let Some(o) = e.as_object_mut() {
                            o.insert("frameId".to_string(), json!(rec.frame_id));
                            o.insert("frameUrl".to_string(), json!(furl));
                        }
                        entries.push(e);
                    }
                }
                frames_meta.push(json!({
                    "frameId": rec.frame_id,
                    "url": furl,
                    "ok": true,
                    "pending": pending,
                }));
            }
            Ok(raw) => frames_meta.push(json!({
                "frameId": rec.frame_id,
                "url": sanitize_frame_url(&meta_url),
                "ok": false,
                "error": raw.get("error").cloned().unwrap_or(json!("框架观测读取失败")),
            })),
            Err(e) => frames_meta.push(json!({
                "frameId": rec.frame_id,
                "url": sanitize_frame_url(&meta_url),
                "ok": false,
                "error": e,
            })),
        }
    }
    entries.sort_by(|a, b| {
        let ta = a.get("ts").and_then(Value::as_f64).unwrap_or(0.0);
        let tb = b.get("ts").and_then(Value::as_f64).unwrap_or(0.0);
        ta.partial_cmp(&tb).unwrap_or(std::cmp::Ordering::Equal)
    });
    let mut out = serde_json::Map::new();
    out.insert("ok".to_string(), json!(true));
    out.insert("scope".to_string(), json!("all"));
    out.insert("pending".to_string(), json!(pending_total));
    out.insert(list_key.to_string(), Value::Array(entries));
    out.insert("frames".to_string(), Value::Array(frames_meta));
    Ok(Value::Object(out))
}

/// `frames` 动作：列出页面所有框架（含跨域 iframe 与嵌套框架）及可操作的 frameId。
pub(crate) async fn frames_action(app: &AppHandle, dock_tabs: bool) -> Result<Value, String> {
    let wv = ensure_assets(app, dock_tabs).await?;
    // 顶层几何助手（__ihuiFrameRectOf）依赖 TOOLS_JS；ensure_assets 已保证安装。
    let main_info = call_tool_script_on(&wv, "pageInfo", &[], Duration::from_millis(5000))
        .await
        .unwrap_or(Value::Null);
    let main_url = main_info
        .get("url")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let main_origin = url_origin(&main_url).unwrap_or_default();
    let main_w = main_info
        .pointer("/viewport/w")
        .and_then(Value::as_f64)
        .unwrap_or(0.0);
    let main_h = main_info
        .pointer("/viewport/h")
        .and_then(Value::as_f64)
        .unwrap_or(0.0);
    let mut frames = vec![json!({
        "frameId": "main",
        "parentFrameId": Value::Null,
        "isMain": true,
        "depth": 0,
        "crossOrigin": false,
        "url": sanitize_frame_url(&main_url),
        "origin": main_origin,
        "name": clip(main_info.get("title").and_then(Value::as_str).unwrap_or(""), 120),
        "title": main_info.get("title").cloned().unwrap_or(json!("")),
        "readyState": main_info.get("readyState").cloned().unwrap_or(json!("")),
        "viewport": main_info.get("viewport").cloned().unwrap_or(json!({"w": 0, "h": 0})),
        "rect": {"x": 0, "y": 0, "w": main_w, "h": main_h},
    })];
    let records = frame_records_on(&wv).await;
    for rec in &records {
        let mut entry = json!({
            "frameId": rec.frame_id,
            "parentFrameId": rec.parent_id.clone().unwrap_or_else(|| "main".to_string()),
            "isMain": false,
            "depth": rec.depth,
            "crossOrigin": false,
        });
        match ensure_frame_asset_on(&wv, &rec.frame_id).await {
            Ok(()) => {
                match frame_meta_on(&wv, &rec.frame_id).await {
                    Ok(meta) => {
                        let url = meta
                            .get("url")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string();
                        let origin = meta
                            .get("origin")
                            .and_then(Value::as_str)
                            .map(|s| s.to_string())
                            .filter(|s| s != "null" && !s.is_empty())
                            .or_else(|| url_origin(&url))
                            .unwrap_or_default();
                        entry["url"] = json!(sanitize_frame_url(&url));
                        entry["origin"] = json!(origin);
                        entry["name"] = json!(clip(
                            meta.get("name").and_then(Value::as_str).unwrap_or(""),
                            120
                        ));
                        entry["title"] = meta.get("title").cloned().unwrap_or(json!(""));
                        entry["readyState"] = meta.get("readyState").cloned().unwrap_or(json!(""));
                        entry["viewport"] = meta
                            .get("viewport")
                            .cloned()
                            .unwrap_or(json!({"w": 0, "h": 0}));
                        entry["crossOrigin"] = json!(
                            !main_origin.is_empty()
                                && !origin.is_empty()
                                && origin != main_origin
                        );
                    }
                    Err(e) => {
                        entry["error"] = json!(clip(&e, 200));
                    }
                }
                match frame_offset_on(&wv, &rec.frame_id).await {
                    Ok((ox, oy, w, h, _d)) => {
                        entry["rect"] = json!({
                            "x": ox.round(),
                            "y": oy.round(),
                            "w": w.round(),
                            "h": h.round(),
                        });
                    }
                    Err(e) => {
                        entry["offsetError"] = json!(clip(&e, 200));
                    }
                }
            }
            Err(e) => {
                entry["error"] = json!(clip(&e, 200));
            }
        }
        frames.push(entry);
    }
    let cross_count = frames
        .iter()
        .filter(|f| f.get("crossOrigin").and_then(Value::as_bool) == Some(true))
        .count();
    Ok(json!({
        "ok": true,
        "action": "frames",
        "count": frames.len(),
        "crossOriginCount": cross_count,
        "frames": frames,
        "hint": "在 snapshot/click/type/hover/select_option/get_attribute/wait_for/wait_for_element/extract_dom/scroll/screenshot/upload_file/drag/press_key 等动作里传 frameId（或直接使用该框架 snapshot 返回的 ref）即可操作对应框架；主框架用 main 或省略 frameId",
    }))
}

fn frame_upload_mime(name: &str) -> &'static str {
    let ext = std::path::Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "pdf" => "application/pdf",
        "txt" => "text/plain",
        "json" => "application/json",
        "csv" => "text/csv",
        "html" | "htm" => "text/html",
        "zip" => "application/zip",
        _ => "application/octet-stream",
    }
}

/// 跨域框架内文件上传：CDP DOM.setFileInputFiles 只能作用于顶层 target，这里读取文件字节
/// 以 base64 传进框架文档，用 DataTransfer 构造 File 赋给 input.files 并派发 input/change。
/// 单次总大小上限 16MB（顶层上传仍走 CDP，不受此限）。
const FRAME_UPLOAD_MAX_BYTES: u64 = 16 * 1024 * 1024;

async fn set_file_input_files_frame(
    wv: &tauri::webview::Webview,
    target: &FrameTarget,
    locator: &Value,
    files: &[String],
) -> Result<(), String> {
    use base64::Engine as _;
    let mut total: u64 = 0;
    let mut payloads: Vec<Value> = Vec::new();
    for path in files {
        let meta = std::fs::metadata(path).map_err(|e| format!("读取文件信息失败({path}): {e}"))?;
        if !meta.is_file() {
            return Err(format!("不是普通文件: {path}"));
        }
        total = total.saturating_add(meta.len());
        if total > FRAME_UPLOAD_MAX_BYTES {
            return Err(
                "跨域框架内文件上传单次总大小上限为 16MB（顶层页面文件上传不受此限）".to_string(),
            );
        }
        let bytes = std::fs::read(path).map_err(|e| format!("读取文件失败({path}): {e}"))?;
        let name = std::path::Path::new(path)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file.bin")
            .to_string();
        let mime = frame_upload_mime(&name);
        payloads.push(json!({
            "name": name,
            "mime": mime,
            "b64": base64::engine::general_purpose::STANDARD.encode(&bytes),
        }));
    }
    let spec_json = locator.to_string();
    let files_json = serde_json::to_string(&payloads).map_err(|e| format!("序列化文件失败: {e}"))?;
    let script = format!(
        "(function(){{try{{var t=__ihuiAgentTools;if(!t)return {{ok:false,code:'PAGE_API_UNAVAILABLE',error:'页面动作脚本未安装到当前框架'}};var el=t.elementFor({spec_json});if(!el)return {{ok:false,code:'ELEMENT_NOT_FOUND',error:'未找到文件输入框'}};var tag=String(el.tagName||'').toLowerCase();var type=String(el.type||'').toLowerCase();if(tag!=='input'||type!=='file')return {{ok:false,code:'NOT_AN_INPUT',error:'目标不是文件输入框'}};function b64ToBytes(b64){{var bin=atob(b64);var out=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}}var items={files_json};var dt=new DataTransfer();for(var i=0;i<items.length;i++){{var item=items[i];var file=new File([b64ToBytes(item.b64)],item.name,{{type:item.mime}});dt.items.add(file);}}el.files=dt.files;el.dispatchEvent(new Event('input',{{bubbles:true}}));el.dispatchEvent(new Event('change',{{bubbles:true}}));return {{ok:true,action:'upload_file',count:el.files.length,names:Array.prototype.map.call(el.files,function(f){{return f.name;}})}};}}catch(e){{return {{ok:false,code:'SCRIPT_ERROR',error:String((e&&e.message)||e)}};}}}})()"
    );
    let out = call_frame_exec_on(wv, &target.frame_id, script, Duration::from_millis(20000)).await?;
    if out.get("ok").and_then(Value::as_bool) == Some(true) {
        return Ok(());
    }
    Err(out
        .get("error")
        .and_then(Value::as_str)
        .unwrap_or("框架内文件上传失败")
        .to_string())
}

/// 按目标选择上传通道：顶层走 CDP DOM.setFileInputFiles，跨域框架走 DataTransfer 注入。
pub(crate) async fn set_file_input_files_for(
    wv: &tauri::webview::Webview,
    target: Option<&FrameTarget>,
    locator: &Value,
    files: &[String],
) -> Result<(), String> {
    match target {
        Some(t) => set_file_input_files_frame(wv, t, locator, files).await,
        None => set_file_input_files(wv, locator, files).await,
    }
}

// ==================== 操作时间线 ====================

struct Timeline {
    entries: VecDeque<Value>,
    seq: u64,
}

static TIMELINE: OnceLock<Mutex<Timeline>> = OnceLock::new();
static TIMELINE_PATH: OnceLock<Option<PathBuf>> = OnceLock::new();

/// 初始化 AI 操作时间线的磁盘持久化：启动时从 JSON 读回最近 60 条并续上序号。
/// 落盘只包含动作名/目标摘要/耗时/错误码等可追责信息，不含输入文本或密码。
pub(crate) fn init_timeline_store(path: PathBuf) {
    let _ = TIMELINE_PATH.set(Some(path.clone()));
    let Ok(text) = std::fs::read_to_string(&path) else {
        return;
    };
    let Ok(payload) = serde_json::from_str::<Value>(&text) else {
        return;
    };
    let loaded: Vec<Value> = payload
        .get("entries")
        .and_then(Value::as_array)
        .map(|items| items.iter().cloned().rev().take(60).collect::<Vec<_>>())
        .unwrap_or_default()
        .into_iter()
        .rev()
        .collect();
    let persisted_seq = payload.get("seq").and_then(Value::as_u64).unwrap_or(0);
    let mut guard = timeline_lock();
    if guard.entries.is_empty() {
        guard.entries.extend(loaded);
        guard.seq = guard.seq.max(persisted_seq);
    }
}

fn persist_timeline(guard: &Timeline) {
    let Some(Some(path)) = TIMELINE_PATH.get() else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let payload = json!({
        "seq": guard.seq,
        "entries": guard.entries.iter().cloned().collect::<Vec<_>>(),
    });
    let Ok(bytes) = serde_json::to_vec_pretty(&payload) else {
        return;
    };
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, bytes).is_ok() {
        let _ = std::fs::remove_file(path);
        let _ = std::fs::rename(&tmp, path);
    }
}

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
    if action == "workflow" {
        let inferred = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "status".to_string());
        let mut parts = vec![format!("operation={}", clip(&inferred, 30))];
        if let Some(s) = obj.get("name").and_then(Value::as_str) {
            if !s.trim().is_empty() {
                parts.push(format!("name={}", clip(s.trim(), 40)));
            }
        } else if let Some(s) = obj.get("id").and_then(Value::as_str) {
            if !s.trim().is_empty() {
                parts.push(format!("id={}", clip(s.trim(), 40)));
            }
        }
        return Some(clip(&parts.join(" "), 140));
    }
    if action == "request_rules" {
        let op = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "list".to_string());
        let mut parts = vec![format!("operation={}", clip(&op, 30))];
        if let Some(a) = obj
            .get("ruleAction")
            .or_else(|| obj.get("rule_action"))
            .or_else(|| obj.get("effect"))
            .and_then(Value::as_str)
        {
            if !a.trim().is_empty() {
                parts.push(format!("action={}", clip(a.trim(), 20)));
            }
        }
        if let Some(p) = obj.get("pattern").and_then(Value::as_str) {
            if !p.trim().is_empty() {
                parts.push(format!("pattern={}", clip(p.trim(), 70)));
            }
        } else if let Some(id) = obj.get("id").and_then(Value::as_str) {
            if !id.trim().is_empty() {
                parts.push(format!("id={}", clip(id.trim(), 40)));
            }
        }
        return Some(clip(&parts.join(" "), 140));
    }
    if action == "network_har" {
        let mut parts: Vec<String> = Vec::new();
        for key in ["filter", "kind"] {
            if let Some(s) = obj.get(key).and_then(Value::as_str) {
                if !s.trim().is_empty() {
                    parts.push(format!("{key}={}", clip(s.trim(), 50)));
                }
            }
        }
        if let Some(code) = obj.get("status").and_then(Value::as_u64) {
            parts.push(format!("status={code}"));
        }
        if obj.get("failedOnly").and_then(Value::as_bool) == Some(true) {
            parts.push("failedOnly=true".to_string());
        }
        if parts.is_empty() {
            parts.push("scope=network".to_string());
        }
        return Some(clip(&parts.join(" "), 140));
    }
    if action == "session" {
        let op = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "export".to_string());
        let scope = obj
            .get("scope")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "site".to_string());
        return Some(clip(&format!("operation={op} scope={scope}"), 140));
    }
    if action == "page_markdown" {
        let mode = obj
            .get("mode")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| s == "full")
            .unwrap_or_else(|| "article".to_string());
        let mut parts = vec![format!("mode={mode}")];
        if let Some(sel) = obj.get("selector").and_then(Value::as_str) {
            if !sel.trim().is_empty() {
                parts.push(format!("selector={}", clip(sel.trim(), 60)));
            }
        }
        if let Some(path) = obj
            .get("saveTo")
            .or_else(|| obj.get("path"))
            .and_then(Value::as_str)
        {
            if !path.trim().is_empty() {
                parts.push(format!("saveTo={}", clip(path.trim(), 70)));
            }
        }
        return Some(clip(&parts.join(" "), 140));
    }
    if action == "drag" {
        let num = |v: Option<&Value>| -> Option<f64> {
            v.and_then(|v| v.as_f64().or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok())))
        };
        let from_obj = obj.get("from").and_then(Value::as_object);
        let to_obj = obj.get("to").and_then(Value::as_object);
        let mut parts: Vec<String> = Vec::new();
        if let (Some(fx), Some(fy)) = (
            num(obj.get("fromX").or_else(|| from_obj.and_then(|o| o.get("x")))),
            num(obj.get("fromY").or_else(|| from_obj.and_then(|o| o.get("y")))),
        ) {
            parts.push(format!("from={fx:.0},{fy:.0}"));
        } else if let Some(s) = obj
            .get("fromSelector")
            .and_then(Value::as_str)
            .or_else(|| from_obj.and_then(|o| o.get("selector")).and_then(Value::as_str))
            .or_else(|| obj.get("selector").and_then(Value::as_str))
            .or_else(|| from_obj.and_then(|o| o.get("ref")).and_then(Value::as_str))
            .or_else(|| obj.get("ref").and_then(Value::as_str))
            .or_else(|| obj.get("xpath").and_then(Value::as_str))
            .or_else(|| obj.get("textMatch").and_then(Value::as_str))
        {
            if !s.trim().is_empty() {
                parts.push(format!("from={}", clip(s.trim(), 70)));
            }
        }
        if let (Some(tx), Some(ty)) = (
            num(obj.get("toX").or_else(|| to_obj.and_then(|o| o.get("x")))),
            num(obj.get("toY").or_else(|| to_obj.and_then(|o| o.get("y")))),
        ) {
            parts.push(format!("to={tx:.0},{ty:.0}"));
        } else if let Some(s) = obj
            .get("toSelector")
            .and_then(Value::as_str)
            .or_else(|| obj.get("targetSelector").and_then(Value::as_str))
            .or_else(|| to_obj.and_then(|o| o.get("selector")).and_then(Value::as_str))
            .or_else(|| obj.get("toRef").and_then(Value::as_str))
            .or_else(|| to_obj.and_then(|o| o.get("ref")).and_then(Value::as_str))
        {
            if !s.trim().is_empty() {
                parts.push(format!("to={}", clip(s.trim(), 70)));
            }
        }
        if !parts.is_empty() {
            return Some(clip(&parts.join(" "), 140));
        }
    }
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
    if action == "audit" {
        let scope = match obj.get("categories") {
            Some(Value::Array(arr)) if !arr.is_empty() => arr
                .iter()
                .filter_map(Value::as_str)
                .map(|s| s.trim().to_ascii_lowercase())
                .filter(|s| !s.is_empty())
                .collect::<Vec<String>>()
                .join(","),
            Some(Value::String(s)) if !s.trim().is_empty() => s
                .split(',')
                .map(|x| x.trim().to_ascii_lowercase())
                .filter(|x| !x.is_empty())
                .collect::<Vec<String>>()
                .join(","),
            _ => String::new(),
        };
        let scope = if scope.is_empty() {
            "all".to_string()
        } else {
            scope
        };
        return Some(format!("categories={}", clip(&scope, 80)));
    }
    if action == "emulate" {
        let op = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| {
                if obj.get("reset").and_then(Value::as_bool) == Some(true) {
                    "reset".to_string()
                } else if [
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
                .any(|k| obj.contains_key(*k))
                {
                    "set".to_string()
                } else {
                    "get".to_string()
                }
            });
        return Some(format!("operation={}", clip(&op, 40)));
    }
    if action == "wait_for_download" {
        if let Some(id) = obj.get("id").and_then(Value::as_str) {
            if !id.trim().is_empty() {
                return Some(format!("id={}", clip(id, 60)));
            }
        }
        for key in ["fileNameContains", "filenameContains", "fileContains", "urlContains", "pathContains"] {
            if let Some(s) = obj.get(key).and_then(Value::as_str) {
                if !s.trim().is_empty() {
                    let v = if key == "urlContains" {
                        s.split(['?', '#']).next().unwrap_or(s).to_string()
                    } else {
                        s.to_string()
                    };
                    return Some(clip(&format!("{key}={v}"), 140));
                }
            }
        }
        let state = obj
            .get("state")
            .and_then(Value::as_str)
            .unwrap_or("complete");
        return Some(format!("state={}", clip(state, 30)));
    }
    if action == "selection" || action == "highlight" || action == "clipboard" {
        let inferred = match action {
            "clipboard" => {
                if obj.get("text").map(|v| !v.is_null()).unwrap_or(false) {
                    "write"
                } else {
                    "read"
                }
            }
            "highlight" => "show",
            _ => "read",
        };
        let op = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| inferred.to_string());
        return Some(format!("operation={}", clip(&op, 40)));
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
    record_action_with_target(
        action,
        safe_target(action, params),
        ok,
        duration_ms,
        code,
        error,
    );
}

/// 与 `record_action` 共用同一时间线/落盘/60 条上限;目标摘要由调用方给出并在此统一截断。
/// 桌面电脑控制等非网页动作走这里,避免为了记目标而塞入可能含输入内容的 params。
pub(crate) fn record_action_with_target(
    action: &str,
    target: Option<String>,
    ok: bool,
    duration_ms: u64,
    code: Option<&str>,
    error: Option<&str>,
) {
    let mut guard = timeline_lock();
    guard.seq += 1;
    let mut entry = json!({
        "seq": guard.seq,
        "ts": now_ms(),
        "action": action,
        "ok": ok,
        "durationMs": duration_ms,
    });
    if let Some(target) = target.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        entry["target"] = json!(clip(target, 140));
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
    persist_timeline(&guard);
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
    let drain_js = "(function(){try{return (typeof __ihuiDialogDrain==='function')?__ihuiDialogDrain():[];}catch(e){return [];}})();";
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
        "(function(){{try{{if(typeof __ihuiDialogSync!=='function')return false;__ihuiDialogSync({cfg});return true;}}catch(e){{return false;}}}})();"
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
    let drain_js = "(function(){try{return (typeof __ihuiDialogDrain==='function')?__ihuiDialogDrain():[];}catch(e){return [];}})();";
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
    // on_page_load 对每次导航/子帧都会回调：已注册过的 label 直接返回，避免重复
    // 投递 with_webview（主线程 COM 往返）并把日志刷爆、冲掉保活续期记录。
    {
        let set = match dialog_registered().lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        if set.contains(&label) {
            return;
        }
    }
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

/// 独立窗下载接管：复用停靠浏览器的 `install_dock_downloads`(统一落盘 Downloads\IHUI +
/// 记录到下载列表)，让 `wait_for_download` 在独立窗形态也能拿到真实下载进度。
/// on_page_load 每次导航都会回调，按 webview label 只投递一次。
#[cfg(windows)]
fn standalone_downloads_registered() -> &'static Mutex<HashSet<String>> {
    static REGISTERED: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
    REGISTERED.get_or_init(|| Mutex::new(HashSet::new()))
}

#[cfg(windows)]
pub(crate) fn install_standalone_downloads(
    app: &AppHandle,
    wv: &tauri::webview::Webview,
    tab_id: u64,
) {
    let label = wv.label().to_string();
    {
        let mut set = match standalone_downloads_registered().lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        if !set.insert(label.clone()) {
            return;
        }
    }
    let label_for_install = label.clone();
    let app_for_install = app.clone();
    let delivered = wv.with_webview(move |pw| {
        let core = match unsafe { pw.controller().CoreWebView2() } {
            Ok(c) => c,
            Err(e) => {
                log::warn!(
                    "[embedded-browser-agent] 取 CoreWebView2(独立窗下载接管) 失败: {e}"
                );
                if let Ok(mut set) = standalone_downloads_registered().lock() {
                    set.remove(&label_for_install);
                }
                return;
            }
        };
        crate::embedded_browser_dock::install_dock_downloads(&app_for_install, &core, tab_id);
    });
    if let Err(e) = delivered {
        if let Ok(mut set) = standalone_downloads_registered().lock() {
            set.remove(&label);
        }
        log::warn!("[embedded-browser-agent] 投递独立窗下载接管失败: {e}");
    } else {
        log::info!("[embedded-browser-agent] 已投递独立窗下载接管 label={label}");
    }
}

#[cfg(not(windows))]
pub(crate) fn install_standalone_downloads(
    _app: &AppHandle,
    _wv: &tauri::webview::Webview,
    _tab_id: u64,
) {}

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
    let flag = if busy { "true" } else { "false" };
    let script = format!(
        "(function(){{try{{__ihuiAgentBusy={flag};if(typeof __ihuiAgentLockSync==='function')__ihuiAgentLockSync({flag});}}catch(e){{}}return true;}})();"
    );
    let _ = eval_json_on(wv, &script, Duration::from_millis(1500)).await;
}

/// 把内置浏览器页面内的 CSS 坐标换算成屏幕物理坐标，并在该处亮起桌面 AI 指针。
/// 停靠标签的宿主窗与独立浏览器窗都以 Webview 所属窗口客户区为内容原点。
pub(crate) fn pulse_at(wv: &tauri::webview::Webview, kind: &'static str, x: f64, y: f64) {
    if !x.is_finite() || !y.is_finite() {
        return;
    }
    if let Some((sx, sy)) = cursor_screen_point(wv, x, y) {
        crate::desktop_cursor_overlay::pulse(kind, sx, sy);
    }
}

#[cfg(target_os = "windows")]
fn cursor_screen_point(wv: &tauri::webview::Webview, x: f64, y: f64) -> Option<(f64, f64)> {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::ClientToScreen;
    let window = wv.window();
    let hwnd = window.hwnd().ok()?;
    let scale = window.scale_factor().ok()?;
    if !scale.is_finite() || scale <= 0.0 {
        return None;
    }
    let mut origin = POINT { x: 0, y: 0 };
    // SAFETY: ClientToScreen 只读取传入窗口句柄并写入栈上 POINT。
    if unsafe { ClientToScreen(hwnd, &mut origin) }.as_bool() {
        Some((origin.x as f64 + x * scale, origin.y as f64 + y * scale))
    } else {
        None
    }
}

#[cfg(not(target_os = "windows"))]
fn cursor_screen_point(_wv: &tauri::webview::Webview, _x: f64, _y: f64) -> Option<(f64, f64)> {
    None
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

/// 跨框架拖拽的可信投放：顶层 CDP 鼠标拖拽未能把 drop 送进目标框架时，用 CDP
/// `Input.dispatchDragEvent` 在顶层视口坐标补发 dragEnter/dragOver/drop，由浏览器按坐标
/// 路由到目标框架（真机自检实测跨域 iframe 内收到 `isTrusted=true` 的 drop）。
pub(crate) async fn cdp_dispatch_drop_trusted(
    wv: &tauri::webview::Webview,
    to_x: f64,
    to_y: f64,
    text: &str,
) -> Result<(), String> {
    let data = json!({
        "items": [{ "mimeType": "text/plain", "data": text }],
        "dragOperationsMask": 1,
    });
    // 与 cdp_click/cdp_press_key 同一纪律：AI 真拖拽期间短暂置忙碌位，
    // 让页面锁罩 pointer-events 让路且窗口捕获监听不把可信拖拽当成用户接管。
    set_busy(wv, true).await;
    let mut failure: Option<String> = None;
    for event_type in ["dragEnter", "dragOver", "drop"] {
        let r = call_cdp_on(
            wv,
            "Input.dispatchDragEvent",
            json!({
                "type": event_type,
                "x": to_x,
                "y": to_y,
                "data": data.clone(),
            }),
            Duration::from_millis(5000),
        )
        .await;
        if let Err(e) = r {
            failure = Some(e);
            break;
        }
        tokio::time::sleep(Duration::from_millis(25)).await;
    }
    set_busy(wv, false).await;
    match failure {
        Some(e) => Err(e),
        None => Ok(()),
    }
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

/// 真实键盘输入步骤：ASCII 字母/数字/空格走逐键事件；其余字符（含中文与标点）
/// 通过 Input.insertText 成批提交，避免逐字符模拟输入法带来的兼容性问题。
#[derive(Debug, Clone, PartialEq)]
pub(crate) enum TypeStep {
    Key {
        key: String,
        code: String,
        vk: u32,
        modifiers: u64,
        text: Option<String>,
    },
    Insert(String),
}

fn flush_insert_pending(pending: &mut String, out: &mut Vec<TypeStep>) {
    if !pending.is_empty() {
        out.push(TypeStep::Insert(std::mem::take(pending)));
    }
}

pub(crate) fn plan_type_steps(text: &str) -> Vec<TypeStep> {
    let mut out: Vec<TypeStep> = Vec::new();
    let mut pending = String::new();
    for ch in text.chars() {
        if ch == '\n' {
            flush_insert_pending(&mut pending, &mut out);
            out.push(TypeStep::Key {
                key: "Enter".to_string(),
                code: "Enter".to_string(),
                vk: 13,
                modifiers: 0,
                text: Some("\r".to_string()),
            });
            continue;
        }
        if ch == ' ' {
            flush_insert_pending(&mut pending, &mut out);
            out.push(TypeStep::Key {
                key: " ".to_string(),
                code: "Space".to_string(),
                vk: 32,
                modifiers: 0,
                text: Some(" ".to_string()),
            });
            continue;
        }
        if ch.is_ascii_alphanumeric() {
            flush_insert_pending(&mut pending, &mut out);
            let (code, vk) = if ch.is_ascii_digit() {
                (format!("Digit{ch}"), ch as u32)
            } else {
                let upper = ch.to_ascii_uppercase();
                (format!("Key{upper}"), upper as u32)
            };
            let modifiers = if ch.is_ascii_uppercase() { 8 } else { 0 };
            out.push(TypeStep::Key {
                key: ch.to_string(),
                code,
                vk,
                modifiers,
                text: Some(ch.to_string()),
            });
            continue;
        }
        pending.push(ch);
    }
    flush_insert_pending(&mut pending, &mut out);
    out
}

async fn cdp_type_key(
    wv: &tauri::webview::Webview,
    key: &str,
    code: &str,
    vk: u32,
    modifiers: u64,
    text: Option<&str>,
) -> Result<(), String> {
    let down_type = if text.is_some() { "keyDown" } else { "rawKeyDown" };
    let mut down = json!({
        "type": down_type,
        "key": key,
        "code": code,
        "windowsVirtualKeyCode": vk,
        "nativeVirtualKeyCode": vk,
        "modifiers": modifiers,
    });
    if let Some(t) = text {
        down["text"] = json!(t);
        down["unmodifiedText"] = json!(t);
    }
    call_cdp_on(wv, "Input.dispatchKeyEvent", down, Duration::from_millis(5000)).await?;
    call_cdp_on(
        wv,
        "Input.dispatchKeyEvent",
        json!({
            "type": "keyUp",
            "key": key,
            "code": code,
            "windowsVirtualKeyCode": vk,
            "nativeVirtualKeyCode": vk,
            "modifiers": modifiers,
        }),
        Duration::from_millis(5000),
    )
    .await?;
    Ok(())
}

/// 用 CDP 真实鼠标点击聚焦后，发真实键盘事件（或 IME 提交）输入文本。
/// clear=true 先 Ctrl+A 全选再 Backspace 清空；clear=false 先 Ctrl+End 把光标移到末尾再追加。
pub(crate) async fn cdp_type_text(
    wv: &tauri::webview::Webview,
    x: f64,
    y: f64,
    text: &str,
    clear: bool,
) -> Result<(), String> {
    set_busy(wv, true).await;
    let steps = plan_type_steps(text);
    let result = async {
        cdp_mouse_move(wv, x, y).await?;
        call_cdp_on(
            wv,
            "Input.dispatchMouseEvent",
            json!({"type":"mousePressed","x":x,"y":y,"button":"left","buttons":1,"clickCount":1}),
            Duration::from_millis(5000),
        )
        .await?;
        call_cdp_on(
            wv,
            "Input.dispatchMouseEvent",
            json!({"type":"mouseReleased","x":x,"y":y,"button":"left","buttons":0,"clickCount":1}),
            Duration::from_millis(5000),
        )
        .await?;
        if clear {
            cdp_type_key(wv, "a", "KeyA", 65, 2, None).await?;
            cdp_type_key(wv, "Backspace", "Backspace", 8, 0, None).await?;
        } else {
            cdp_type_key(wv, "End", "End", 35, 2, None).await?;
        }
        for step in steps {
            match step {
                TypeStep::Key {
                    key,
                    code,
                    vk,
                    modifiers,
                    text,
                } => {
                    cdp_type_key(wv, &key, &code, vk, modifiers, text.as_deref()).await?;
                }
                TypeStep::Insert(chunk) => {
                    call_cdp_on(
                        wv,
                        "Input.insertText",
                        json!({"text": chunk}),
                        Duration::from_millis(5000),
                    )
                    .await?;
                }
            }
        }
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
/// `context_id` 为 `Some` 时在指定框架的隔离世界里取对象（跨域 iframe 文件上传）。
#[cfg(windows)]
pub(crate) async fn set_file_input_files_ctx(
    wv: &tauri::webview::Webview,
    context_id: Option<i64>,
    locator: &Value,
    files: &[String],
) -> Result<(), String> {
    let spec_json = locator.to_string();
    let expr = format!(
        "(function(){{try{{var t=__ihuiAgentTools;if(!t)return null;return t.elementFor({spec_json});}}catch(e){{return null;}}}})()"
    );
    let mut params = json!({"expression":expr,"returnByValue":false,"awaitPromise":false,"userGesture":true});
    if let Some(ctx) = context_id {
        params["contextId"] = json!(ctx);
    }
    let evaluated = call_cdp_on(
        wv,
        "Runtime.evaluate",
        params,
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

#[cfg(windows)]
pub(crate) async fn set_file_input_files(
    wv: &tauri::webview::Webview,
    locator: &Value,
    files: &[String],
) -> Result<(), String> {
    set_file_input_files_ctx(wv, None, locator, files).await
}

#[cfg(not(windows))]
pub(crate) async fn set_file_input_files_ctx(
    _wv: &tauri::webview::Webview,
    _context_id: Option<i64>,
    _locator: &Value,
    _files: &[String],
) -> Result<(), String> {
    Err("内置浏览器文件上传仅支持 Windows".to_string())
}

#[cfg(not(windows))]
pub(crate) async fn set_file_input_files(
    _wv: &tauri::webview::Webview,
    _locator: &Value,
    _files: &[String],
) -> Result<(), String> {
    Err("内置浏览器文件上传仅支持 Windows".to_string())
}

/// 截图尺寸上限（顶层整页与框架分块拼接共用同一套上限，避免两份阈值漂移）。
pub(crate) const CAPTURE_MAX_W: f64 = 4000.0;
pub(crate) const CAPTURE_MAX_H: f64 = 16000.0;

/// CDP 整页/元素截图，返回 PNG 的 base64 与尺寸。
pub(crate) async fn capture_cdp_region(
    wv: &tauri::webview::Webview,
    clip: Option<(f64, f64, f64, f64)>,
) -> Result<Value, String> {
    let (x, y, width, height, truncated) = if let Some((x, y, w, h)) = clip {
        if !(x.is_finite() && y.is_finite() && w.is_finite() && h.is_finite()) || w < 1.0 || h < 1.0 {
            return Err("截图区域尺寸无效".to_string());
        }
        let cw = w.ceil().clamp(1.0, CAPTURE_MAX_W);
        let ch = h.ceil().clamp(1.0, CAPTURE_MAX_H);
        (x.max(0.0), y.max(0.0), cw, ch, w > CAPTURE_MAX_W || h > CAPTURE_MAX_H)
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
        let cw = rw.ceil().clamp(1.0, CAPTURE_MAX_W);
        let ch = rh.ceil().clamp(1.0, CAPTURE_MAX_H);
        (0.0, 0.0, cw, ch, rw > CAPTURE_MAX_W || rh > CAPTURE_MAX_H)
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

/// 跨域 iframe 整页截图：WebView2 顶层 `Page.captureScreenshot` 只能抓到 iframe 当前可见盒，
/// 而 OOPIF 在 `Target.getTargets` 里并不作为独立目标暴露（2026-12-27 真机实测）。
/// 因此按框架自身视口逐块滚动、顶层 CDP 抓 composited 画面再在 Rust 侧拼接。
/// 捕获期间临时隐藏框架滚动条并固定 `scroll-behavior:auto`，结束后恢复原滚动位置。
const FRAME_FULLPAGE_BEGIN_JS: &str = r#"(function(){try{
  var de=document.documentElement, body=document.body;
  var st=document.getElementById('__ihui_fp_style');
  if(!st){ st=document.createElement('style'); st.id='__ihui_fp_style';
    st.textContent='html::-webkit-scrollbar{display:none!important}html{scrollbar-width:none!important}html,body{scroll-behavior:auto!important}';
    (document.head||de).appendChild(st);
  }
  if(window.__ihuiFpPrevScrollBehavior===undefined){ window.__ihuiFpPrevScrollBehavior=de.style.scrollBehavior||''; }
  de.style.scrollBehavior='auto';
  var sx=Number(window.scrollX)||0, sy=Number(window.scrollY)||0;
  var vw=Number(window.innerWidth)||0, vh=Number(window.innerHeight)||0;
  var sw=Math.max(vw, Number(de.scrollWidth)||0, body?Number(body.scrollWidth)||0:0);
  var sh=Math.max(vh, Number(de.scrollHeight)||0, body?Number(body.scrollHeight)||0:0);
  return {ok:true,vw:vw,vh:vh,sw:sw,sh:sh,sx:sx,sy:sy};
}catch(e){return {ok:false,error:String((e&&e.message)||e)};}})()"#;

fn frame_fullpage_restore_script(sx: f64, sy: f64) -> String {
    format!(
        "(function(){{try{{var de=document.documentElement;var st=document.getElementById('__ihui_fp_style');if(st&&st.parentNode)st.parentNode.removeChild(st);if(window.__ihuiFpPrevScrollBehavior!==undefined){{de.style.scrollBehavior=window.__ihuiFpPrevScrollBehavior;try{{delete window.__ihuiFpPrevScrollBehavior;}}catch(_){{}}}}window.scrollTo({sx},{sy});return {{ok:true}};}}catch(e){{return {{ok:false,error:String((e&&e.message)||e)}};}}}})()"
    )
}

fn frame_fullpage_scroll_script(x: f64, y: f64) -> String {
    format!(
        "(function(){{try{{window.scrollTo({x},{y});return {{ok:true,sx:Number(window.scrollX)||0,sy:Number(window.scrollY)||0}};}}catch(e){{return {{ok:false,error:String((e&&e.message)||e)}};}}}})()"
    )
}

pub(crate) async fn capture_frame_fullpage(
    wv: &tauri::webview::Webview,
    frame_id: &str,
    frame_url: &str,
    offset: (f64, f64),
) -> Result<Value, String> {
    use base64::Engine;
    use image::{DynamicImage, GenericImageView, ImageOutputFormat, RgbaImage};

    let begin = call_frame_exec_on(
        wv,
        frame_id,
        FRAME_FULLPAGE_BEGIN_JS.to_string(),
        Duration::from_millis(5000),
    )
    .await
    .map_err(|e| format!("读取框架整页尺寸失败: {e}"))?;
    if begin.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!(
            "读取框架整页尺寸失败: {}",
            begin.get("error").cloned().unwrap_or(json!("未知错误"))
        ));
    }
    let orig_sx = begin.get("sx").and_then(Value::as_f64).unwrap_or(0.0);
    let orig_sy = begin.get("sy").and_then(Value::as_f64).unwrap_or(0.0);
    let vw = begin.get("vw").and_then(Value::as_f64).unwrap_or(0.0);
    let vh = begin.get("vh").and_then(Value::as_f64).unwrap_or(0.0);
    let sw = begin.get("sw").and_then(Value::as_f64).unwrap_or(0.0);
    let sh = begin.get("sh").and_then(Value::as_f64).unwrap_or(0.0);
    let restore = frame_fullpage_restore_script(orig_sx, orig_sy);
    let outcome: Result<Value, String> = async {
        if !(vw.is_finite() && vh.is_finite() && vw >= 1.0 && vh >= 1.0) {
            return Err("目标框架视口尺寸无效，无法整页截图".to_string());
        }
        if !(sw.is_finite() && sh.is_finite() && sw >= 1.0 && sh >= 1.0) {
            return Err("目标框架内容尺寸无效，无法整页截图".to_string());
        }
        let out_w = sw.ceil().clamp(1.0, CAPTURE_MAX_W);
        let out_h = sh.ceil().clamp(1.0, CAPTURE_MAX_H);
        let truncated = sw > CAPTURE_MAX_W || sh > CAPTURE_MAX_H;
        let view_w = vw.ceil().max(1.0);
        let view_h = vh.ceil().max(1.0);
        let cols = ((out_w / vw).ceil() as usize).max(1);
        let rows = ((out_h / vh).ceil() as usize).max(1);
        if cols.saturating_mul(rows) > 256 {
            return Err(format!(
                "目标框架视口过小（{vw:.0}×{vh:.0}），整页需要 {} 个分块，超出 256 上限",
                cols.saturating_mul(rows)
            ));
        }
        let top_info =
            call_tool_on(wv, "pageInfo", vec![], Duration::from_millis(5000))
                .await
                .unwrap_or(Value::Null);
        let top_sx = top_info.get("scrollX").and_then(Value::as_f64).unwrap_or(0.0);
        let top_sy = top_info.get("scrollY").and_then(Value::as_f64).unwrap_or(0.0);
        let base_x = offset.0 + top_sx;
        let base_y = offset.1 + top_sy;
        let max_sx = (sw - vw).max(0.0);
        let max_sy = (sh - vh).max(0.0);

        let mut canvas: Option<RgbaImage> = None;
        let mut scale_x = 1.0f64;
        let mut scale_y = 1.0f64;
        let mut tile_count = 0usize;
        for row in 0..rows {
            for col in 0..cols {
                let x0 = col as f64 * vw;
                let y0 = row as f64 * vh;
                let actual_x = x0.min(max_sx);
                let actual_y = y0.min(max_sy);
                let scroll_script = frame_fullpage_scroll_script(actual_x, actual_y);
                let scrolled = call_frame_exec_on(
                    wv,
                    frame_id,
                    scroll_script,
                    Duration::from_millis(4000),
                )
                .await?;
                if scrolled.get("ok").and_then(Value::as_bool) != Some(true) {
                    return Err(format!(
                        "滚动框架到 ({actual_x:.0},{actual_y:.0}) 失败: {}",
                        scrolled.get("error").cloned().unwrap_or(json!("未知错误"))
                    ));
                }
                // 给 compositor 一帧时间把新滚动位置合成到顶层画面。
                tokio::time::sleep(Duration::from_millis(110)).await;
                let shot =
                    capture_cdp_region(wv, Some((base_x, base_y, view_w, view_h))).await?;
                let b64 = shot
                    .get("screenshot")
                    .and_then(Value::as_str)
                    .filter(|s| !s.trim().is_empty())
                    .ok_or_else(|| "框架分块截图返回为空".to_string())?;
                let bytes = base64::engine::general_purpose::STANDARD
                    .decode(b64)
                    .map_err(|e| format!("框架分块截图解码失败: {e}"))?;
                let tile_dyn = image::load_from_memory(&bytes)
                    .map_err(|e| format!("框架分块 PNG 解析失败: {e}"))?;
                let (img_w, img_h) = tile_dyn.dimensions();
                if img_w == 0 || img_h == 0 {
                    return Err("框架分块截图为空图".to_string());
                }
                if canvas.is_none() {
                    scale_x = img_w as f64 / view_w;
                    scale_y = img_h as f64 / view_h;
                    let canvas_w = (out_w * scale_x).round().max(1.0) as u32;
                    let canvas_h = (out_h * scale_y).round().max(1.0) as u32;
                    canvas = Some(RgbaImage::new(canvas_w, canvas_h));
                }
                let Some(ref mut cv) = canvas else { continue };
                let (canvas_w, canvas_h) = cv.dimensions();
                // 目标像素边界统一按画布边界对齐，保证最后一行/列不漏透明像素；
                // 源像素起点向下取整并向画布内裁切，差 1px 时最近邻补齐。
                let dst_px = |v: f64, s: f64, max: u32| -> u32 {
                    ((v * s).round().max(0.0) as i64).clamp(0, max as i64) as u32
                };
                let tile_w = (out_w - x0).min(vw);
                let tile_h = (out_h - y0).min(vh);
                let dst_x0 = dst_px(x0, scale_x, canvas_w).min(canvas_w - 1);
                let dst_y0 = dst_px(y0, scale_y, canvas_h).min(canvas_h - 1);
                let dst_x1 = if col + 1 == cols {
                    canvas_w
                } else {
                    dst_px(x0 + tile_w, scale_x, canvas_w)
                };
                let dst_y1 = if row + 1 == rows {
                    canvas_h
                } else {
                    dst_px(y0 + tile_h, scale_y, canvas_h)
                };
                let dst_w = dst_x1.saturating_sub(dst_x0).max(1);
                let dst_h = dst_y1.saturating_sub(dst_y0).max(1);
                let src_x = (((x0 - actual_x).max(0.0) * scale_x).floor() as i64)
                    .clamp(0, img_w.saturating_sub(1) as i64) as u32;
                let src_y = (((y0 - actual_y).max(0.0) * scale_y).floor() as i64)
                    .clamp(0, img_h.saturating_sub(1) as i64) as u32;
                let src_w = dst_w.min(img_w - src_x).max(1);
                let src_h = dst_h.min(img_h - src_y).max(1);
                let cropped = tile_dyn.crop_imm(src_x, src_y, src_w, src_h).to_rgba8();
                let fitted = if src_w == dst_w && src_h == dst_h {
                    cropped
                } else {
                    RgbaImage::from_fn(dst_w, dst_h, |px, py| {
                        let sx = (px * src_w / dst_w).min(src_w - 1);
                        let sy = (py * src_h / dst_h).min(src_h - 1);
                        *cropped.get_pixel(sx, sy)
                    })
                };
                image::imageops::replace(cv, &fitted, dst_x0 as i64, dst_y0 as i64);
                tile_count += 1;
            }
        }
        let Some(canvas) = canvas else {
            return Err("未生成任何框架截图分块".to_string());
        };
        let (pixel_w, pixel_h) = canvas.dimensions();
        let mut buf: Vec<u8> = Vec::new();
        {
            let mut cursor = std::io::Cursor::new(&mut buf);
            DynamicImage::ImageRgba8(canvas)
                .write_to(&mut cursor, ImageOutputFormat::Png)
                .map_err(|e| format!("框架整页拼接 PNG 编码失败: {e}"))?;
        }
        let data = base64::engine::general_purpose::STANDARD.encode(&buf);
        Ok(json!({
            "ok": true,
            "screenshot": data,
            "format": "png",
            "width": out_w.round() as u32,
            "height": out_h.round() as u32,
            "pixelWidth": pixel_w,
            "pixelHeight": pixel_h,
            "truncated": truncated,
            "source": "cdp-frame-tiles",
            "frameId": frame_id,
            "frameUrl": sanitize_frame_url(frame_url),
            "frameOffset": { "x": offset.0, "y": offset.1 },
            "frameContent": {
                "width": sw.round() as u32,
                "height": sh.round() as u32,
                "viewportWidth": vw.round() as u32,
                "viewportHeight": vh.round() as u32
            },
            "tiles": { "columns": cols, "rows": rows, "count": tile_count }
        }))
    }
    .await;
    let _restore_result =
        call_frame_exec_on(wv, frame_id, restore, Duration::from_millis(4000)).await;
    outcome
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
    wait_until_target(app, dock_tabs, &Value::Null, probe_params, timeout_ms, interval_ms).await
}

/// 带框架目标的等待轮询：`target_hint` 里可带 frameId / ref（跨域 iframe 同样可等待）。
pub(crate) async fn wait_until_target(
    app: &AppHandle,
    dock_tabs: bool,
    target_hint: &Value,
    probe_params: Value,
    timeout_ms: u64,
    interval_ms: u64,
) -> Result<Value, String> {
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    let start = Instant::now();
    let interval = interval_ms.clamp(80, 2000);
    let mut last = Value::Null;
    let mut first_probe = true;
    let wants_network_idle = probe_params
        .get("networkIdle")
        .and_then(Value::as_bool)
        == Some(true);
    loop {
        let mut probe_arg = probe_params.clone();
        let reset_this = first_probe;
        if first_probe {
            first_probe = false;
            if let Some(obj) = probe_arg.as_object_mut() {
                obj.insert("_reset".to_string(), json!(true));
            }
        }
        let (probe, _, wv) = call_tool_for(
            app,
            dock_tabs,
            target_hint,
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
        if last.get("matched").and_then(Value::as_bool) == Some(true)
            && wants_network_idle
            && requested_frame_id(&wv, target_hint).is_none()
        {
            // 顶层 networkIdle 必须同时看住所有已登记子框架(含跨域 iframe)的在途请求:
            // 页面自己的 fetch/XHR 观测脚本看不到跨域 iframe 里的请求。
            let (frames_ok, frames_info) =
                frames_network_idle_probe(&wv, &probe_params, reset_this).await;
            if let Some(obj) = last.as_object_mut() {
                obj.insert("framesNetworkIdle".to_string(), json!(frames_info));
                if !frames_ok {
                    obj.insert("matched".to_string(), json!(false));
                }
            }
        }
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

/// 顶层 networkIdle 等待时顺带探测所有已登记子框架(含跨域 iframe)的在途请求：
/// 每帧复用同一套 waitProbe networkIdle(各自的 __ihuiNetIdleSince 连续安静窗口)。
/// 框架正在导航/脚本不可用时按“不阻塞”处理并如实登记 skipped，避免顶层永远判忙。
async fn frames_network_idle_probe(
    wv: &tauri::webview::Webview,
    probe_params: &Value,
    reset: bool,
) -> (bool, Vec<Value>) {
    let records = frame_records_on(wv).await;
    let quiet = probe_params.get("networkIdleQuietMs").cloned();
    let mut all_ok = true;
    let mut list: Vec<Value> = Vec::new();
    for rec in records.iter() {
        let _ = ensure_frame_asset_on(wv, &rec.frame_id).await;
        let mut fp = serde_json::Map::new();
        fp.insert("networkIdle".to_string(), json!(true));
        if let Some(q) = &quiet {
            if !q.is_null() {
                fp.insert("networkIdleQuietMs".to_string(), q.clone());
            }
        }
        if reset {
            fp.insert("_reset".to_string(), json!(true));
        }
        let Ok(script) = tool_call_script("waitProbe", &[Value::Object(fp)]) else {
            continue;
        };
        match call_frame_exec_on(wv, &rec.frame_id, script, Duration::from_millis(2500)).await {
            Ok(v) if v.get("ok").and_then(Value::as_bool) != Some(false) => {
                let matched = v.get("matched").and_then(Value::as_bool) == Some(true);
                if !matched {
                    all_ok = false;
                }
                list.push(json!({
                    "frameId": rec.frame_id,
                    "matched": matched,
                    "pending": v.get("pendingRequests").cloned().unwrap_or(json!(0)),
                }));
            }
            Ok(v) => {
                list.push(json!({
                    "frameId": rec.frame_id,
                    "matched": true,
                    "skipped": true,
                    "error": v.get("error").cloned().unwrap_or(json!("框架探测失败")),
                }));
            }
            Err(e) => {
                list.push(json!({
                    "frameId": rec.frame_id,
                    "matched": true,
                    "skipped": true,
                    "error": e,
                }));
            }
        }
    }
    (all_ok, list)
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
    fn injected_scripts_include_response_wait_probe_and_body_capture() {
        assert!(TOOLS_JS.contains("function responseWaitProbe"));
        assert!(TOOLS_JS.contains("function selectionAction"));
        assert!(TOOLS_JS.contains("function inspectStyleAction"));
        assert!(TOOLS_JS.contains("INSPECT_DEFAULT_PROPS"));
        assert!(TOOLS_JS.contains("inspectStyle: inspectStyleAction"));
        assert!(TOOLS_JS.contains("function highlightAction"));
        assert!(TOOLS_JS.contains("__ihui_agent_highlight_root"));
        assert!(TOOLS_JS.contains("selection: selectionAction"));
        assert!(TOOLS_JS.contains("highlight: highlightAction"));
        assert!(TOOLS_JS.contains("params.waitResponse === true"));
        assert!(TOOLS_JS.contains("responseIncludeExisting === false"));
        assert!(TOOLS_JS.contains("candidate = responseBrief(e)"));
        assert!(TOOLS_JS.contains("if (candidate) out.candidate = candidate"));
        assert!(TOOLS_JS.contains("bodyKnown && (!bodyContains"));
        assert!(OBSERVE_JS.contains("var captureBodies = true;"));
        assert!(OBSERVE_JS.contains("rt === 'json'"));
        // 响应体断言条件不得进入时间线目标摘要
        assert_eq!(
            safe_target(
                "wait_for_response",
                &json!({"urlContains": "/api/pay", "bodyContains": "超级机密验证码"})
            ),
            None
        );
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
        assert_eq!(
            safe_target("drag", &json!({ "fromX": 10.2, "fromY": 20.8, "toX": 300.4, "toY": 180.6 })),
            Some("from=10,21 to=300,181".to_string())
        );
        assert_eq!(
            safe_target("drag", &json!({ "fromSelector": "#canvas", "toX": "200", "toY": 90 })),
            Some("from=#canvas to=200,90".to_string())
        );
        assert_eq!(
            safe_target("drag", &json!({ "from": { "x": 15, "y": 25 }, "to": { "selector": "#drop" } })),
            Some("from=15,25 to=#drop".to_string())
        );
        assert_eq!(
            safe_target("drag", &json!({ "fromX": 10, "fromY": 20, "toSelector": ".target", "secret": "不会透出" })),
            Some("from=10,20 to=.target".to_string())
        );
        assert_eq!(safe_target("history", &json!({})), None);
        assert_eq!(
            safe_target("upload_file", &json!({ "selector": "#file", "files": ["C:\\secret.txt"] })),
            Some("selector=#file".to_string())
        );
        assert_eq!(
            safe_target("audit", &json!({ "categories": ["seo", "a11y"] })),
            Some("categories=seo,a11y".to_string())
        );
        assert_eq!(safe_target("audit", &json!({})), Some("categories=all".to_string()));
        assert_eq!(
            safe_target("emulate", &json!({ "viewport": { "width": 390, "height": 844 }, "colorScheme": "dark" })),
            Some("operation=set".to_string())
        );
        assert_eq!(safe_target("emulate", &json!({})), Some("operation=get".to_string()));
        assert_eq!(
            safe_target("emulate", &json!({ "geolocation": { "latitude": 39.9042, "longitude": 116.4074 } })),
            Some("operation=set".to_string())
        );
        assert_eq!(
            safe_target("emulate", &json!({ "forcedColors": "active" })),
            Some("operation=set".to_string())
        );
        assert_eq!(
            safe_target("emulate", &json!({ "prefersContrast": "more" })),
            Some("operation=set".to_string())
        );
        assert_eq!(
            safe_target("emulate", &json!({ "reset": true })),
            Some("operation=reset".to_string())
        );
        assert_eq!(
            safe_target("wait_for_download", &json!({ "id": "7-1-1" })),
            Some("id=7-1-1".to_string())
        );
        assert_eq!(
            safe_target("wait_for_download", &json!({ "fileNameContains": "报表.csv", "state": "finished" })),
            Some("fileNameContains=报表.csv".to_string())
        );
        assert_eq!(
            safe_target("wait_for_download", &json!({ "urlContains": "https://example.com/file?token=abc" })),
            Some("urlContains=https://example.com/file".to_string())
        );
    }

    #[test]
    fn safe_target_redacts_selection_highlight_and_clipboard_payloads() {
        let clip_write = safe_target("clipboard", &json!({ "text": "超级机密剪贴板" }));
        assert_eq!(clip_write, Some("operation=write".to_string()));
        assert_eq!(
            safe_target("clipboard", &json!({ "operation": "read" })),
            Some("operation=read".to_string())
        );
        assert_eq!(
            safe_target("selection", &json!({ "operation": "copy", "text": "泄露文本" })),
            Some("operation=copy".to_string())
        );
        assert_eq!(
            safe_target("selection", &json!({ "selector": "#msg", "start": 2, "end": 8 })),
            Some("selector=#msg".to_string())
        );
        assert_eq!(
            safe_target(
                "highlight",
                &json!({ "selector": "#card-order", "annotation": "机密标注", "color": "green" })
            ),
            Some("selector=#card-order".to_string())
        );
        let rect_target = safe_target(
            "highlight",
            &json!({ "rect": { "x": 10, "y": 20, "w": 80, "h": 30 }, "annotation": "机密标注" }),
        );
        assert_eq!(rect_target, Some("operation=show".to_string()));
        let combined = format!("{clip_write:?}{rect_target:?}");
        assert!(!combined.contains("超级机密"));
        assert!(!combined.contains("机密标注"));
        assert!(!combined.contains("泄露文本"));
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
    fn plan_type_steps_splits_key_events_and_ime_chunks() {
        let steps = plan_type_steps("aZ1 中\n好!");
        assert_eq!(
            steps,
            vec![
                TypeStep::Key {
                    key: "a".to_string(),
                    code: "KeyA".to_string(),
                    vk: 65,
                    modifiers: 0,
                    text: Some("a".to_string()),
                },
                TypeStep::Key {
                    key: "Z".to_string(),
                    code: "KeyZ".to_string(),
                    vk: 90,
                    modifiers: 8,
                    text: Some("Z".to_string()),
                },
                TypeStep::Key {
                    key: "1".to_string(),
                    code: "Digit1".to_string(),
                    vk: 49,
                    modifiers: 0,
                    text: Some("1".to_string()),
                },
                TypeStep::Key {
                    key: " ".to_string(),
                    code: "Space".to_string(),
                    vk: 32,
                    modifiers: 0,
                    text: Some(" ".to_string()),
                },
                TypeStep::Insert("中".to_string()),
                TypeStep::Key {
                    key: "Enter".to_string(),
                    code: "Enter".to_string(),
                    vk: 13,
                    modifiers: 0,
                    text: Some("\r".to_string()),
                },
                TypeStep::Insert("好!".to_string()),
            ]
        );
        assert!(plan_type_steps("").is_empty());
        assert_eq!(
            plan_type_steps("你好，世界"),
            vec![TypeStep::Insert("你好，世界".to_string())]
        );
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
    fn frame_request_normalization_and_url_sanitize() {
        assert_eq!(normalize_frame_req(None), None);
        assert_eq!(normalize_frame_req(Some("")), None);
        assert_eq!(normalize_frame_req(Some("main")), None);
        assert_eq!(normalize_frame_req(Some("TOP")), None);
        assert_eq!(normalize_frame_req(Some("0")), None);
        assert_eq!(normalize_frame_req(Some("f12")), Some("f12".to_string()));
        assert_eq!(
            sanitize_frame_url("https://example.com/a/b?token=123#frag"),
            "https://example.com/a/b"
        );
        assert_eq!(sanitize_frame_url(""), "");
        assert_eq!(
            url_origin("https://Example.com:443/x"),
            Some("https://example.com".to_string())
        );
        assert_eq!(
            url_origin("http://127.0.0.1:8782/frame.html"),
            Some("http://127.0.0.1:8782".to_string())
        );
        assert_eq!(
            url_origin("http://localhost:80/x"),
            Some("http://localhost".to_string())
        );
        assert_eq!(url_origin("file:///C:/a.html"), Some("file://".to_string()));
        assert_eq!(url_origin("about:blank"), None);
        assert_eq!(url_origin("javascript:alert(1)"), None);
    }

    #[test]
    fn frame_script_result_parses_object_and_nested_json_string() {
        assert_eq!(
            parse_frame_script_result("{\"ok\":true,\"n\":1}").unwrap()["n"],
            json!(1)
        );
        assert_eq!(
            parse_frame_script_result("\"{\\\"ok\\\":true,\\\"code\\\":\\\"X\\\"}\"").unwrap()["code"],
            json!("X")
        );
        assert_eq!(parse_frame_script_result("null").unwrap(), Value::Null);
        assert!(parse_frame_script_result("not-json").is_err());
    }

    #[test]
    fn frame_upload_mime_guesses_common_types() {
        assert_eq!(frame_upload_mime("a.PNG"), "image/png");
        assert_eq!(frame_upload_mime("report.pdf"), "application/pdf");
        assert_eq!(frame_upload_mime("data.json"), "application/json");
        assert_eq!(frame_upload_mime("noext"), "application/octet-stream");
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


#[cfg(test)]
mod cursor_pointer_tests {
    use super::*;

    #[cfg(target_os = "windows")]
    fn client_to_physical(origin: (i32, i32), scale: f64, x: f64, y: f64) -> (f64, f64) {
        (origin.0 as f64 + x * scale, origin.1 as f64 + y * scale)
    }

    #[test]
    fn 内置浏览器落点按窗口原点与缩放换算屏幕坐标() {
        #[cfg(target_os = "windows")]
        {
            assert_eq!(client_to_physical((100, 50), 1.0, 220.0, 180.0), (320.0, 230.0));
            assert_eq!(client_to_physical((100, 50), 1.5, 220.0, 180.0), (430.0, 320.0));
            assert_eq!(client_to_physical((-800, 40), 1.25, 16.0, 8.0), (-780.0, 50.0));
        }
    }
}
