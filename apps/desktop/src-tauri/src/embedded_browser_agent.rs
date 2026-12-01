// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 内置浏览器(AI 自主操控执行面)—— 2026-11-30 立。
//!
//! ## 为什么单独一个模块
//!
//! `embedded_browser.rs` 是**用户面**:工具条、地址栏、标签、点选、画中画。它跑在
//! 第三方站点里,没有 IPC(见该模块头注释),页面与宿主只有哨兵导航一条回路。
//! AI 要"点、填、读、截图",需要一条**能从 Rust 取回结构化结果**的通道 ——
//! WebView2 的 `ICoreWebView2::ExecuteScript` 正好给这个能力:脚本在活动页顶层帧执行,
//! 结果以 JSON 回传给完成回调,不依赖页面 CSP、不需要给第三方 origin 开 IPC。
//!
//! ## 与 Browser Hub 的关系(两条产品线,不得混用)
//!
//! - **Browser Hub**(服务端 Playwright + CDP 画面流):给工作区面板用,登录态是服务端
//!   Chromium 自己的;AI 工具 `browser_*` 的 `session_id` 走那条。
//! - **本模块**:给桌面端原生内置浏览器用,登录态就是用户自己在这个窗口里登的
//!   (企鹅号/知乎等)。AI 工具 `desktop_browser` 走 `category='desktop_browser'`
//!   → api → 桌面 webview → 本模块命令。
//!
//! ## 安全边界
//!
//! - 只操作**活动标签**;`is_browsable_url` 由 `embedded_browser` 单源把关。
//! - 脚本是 Rust 现拼的固定模板,用户参数一律 `serde_json::to_string` 转义后内嵌,
//!   不存在把任意 JS 透传进来的入口(本模块**不提供** raw eval 动作)。
//! - 页面本身无法伪造结果:返回值来自 WebView2 完成回调,不是页面可写的变量。
//! - 动作面默认开启;需要关闭时在桌面端进程环境设 `IHUI_DESKTOP_BROWSER_CONTROL=0`
//!   (与 computer_control 同型,避免网页脚本借 XSS 静默点站内按钮/读页面)。
//!
//! ## 失焦即挂起,动作前必须唤醒
//!
//! 内置浏览器窗口失焦时 `lib.rs` 会对内容 webview 调 `TrySuspend`(省内存)。
//! 只走 `ExecuteScript` 的读写动作由 [`eval_json`] 自己 Resume;但
//! `back/forward/reload/home/new_tab/switch_tab` 走的是 `handle_sentinel`,
//! 它内部用 `wv.eval` / `wv.navigate` —— 不先唤醒同样表现为"发了没反应"。
//! 故这些分支统一在动作前后调 [`resume_active`],不依赖窗口当前是否在前台。

use std::time::Duration;

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::embedded_browser::{
    active_webview, embedded_browser_state, handle_sentinel, is_browsable_url, set_memory_low,
    set_suspend, SentinelAction, BROWSER_WINDOW_LABEL,
};
use crate::embedded_browser_dock as dock;

/// 动作白名单。新增动作必须同步:
/// ① `apps/web/src/hooks/use-agent-control.ts` 的 `DESKTOP_BROWSER_ACTIONS`
/// ② `apps/ai-service/app/services/mcp_server.py` 的 `desktop_browser` 工具 schema。
pub const AGENT_ACTIONS: &[&str] = &[
    "state",
    "navigate",
    "click",
    "type",
    "extract_dom",
    "scroll",
    "wait_for_element",
    "screenshot",
    "new_tab",
    "switch_tab",
    "close_tab",
    "back",
    "forward",
    "reload",
    "home",
];

fn action_enabled() -> bool {
    // 默认开启:调用面只有 App 自己的前端(第三方页面没有 IPC,见 embedded_browser
    // 头注释),且服务端还要过"已验证主体 + 定址投递"两道;真正需要关的时候用
    // `IHUI_DESKTOP_BROWSER_CONTROL=0` 显式关掉(与 computer_control 的默认关不同档,
    // 后者是整机键鼠,风险面大得多)。兼容 0/false/off/no 四种写法。
    let raw = std::env::var("IHUI_DESKTOP_BROWSER_CONTROL").unwrap_or_default();
    !matches!(
        raw.trim().to_ascii_lowercase().as_str(),
        "0" | "false" | "off" | "no"
    )
}

fn require_enabled() -> Result<(), String> {
    if action_enabled() {
        Ok(())
    } else {
        Err(
            "内置浏览器 AI 控制已被关闭:当前进程设置了 IHUI_DESKTOP_BROWSER_CONTROL=0,去掉该变量并重启桌面端即可恢复"
                .into(),
        )
    }
}

/// 唤醒当前活动标签:失焦时 webview 会被 TrySuspend,`handle_sentinel` 的
/// eval/navigate 不会自己 Resume —— 动作前不唤醒 = 命令投进去没反应。
fn resume_active(app: &AppHandle) {
    let wv = if dock::has_tabs(app) {
        dock::active_webview(app)
    } else {
        active_webview(app)
    };
    if let Some(wv) = wv {
        set_suspend(&wv, false);
        set_memory_low(&wv, false);
    }
}

fn p_str(params: &Value, key: &str) -> Option<String> {
    params
        .get(key)
        .and_then(Value::as_str)
        .map(|s| s.to_string())
        .filter(|s| !s.is_empty())
}

fn p_u64(params: &Value, key: &str) -> Option<u64> {
    params.get(key).and_then(|v| {
        v.as_u64()
            .or_else(|| v.as_i64().and_then(|n| u64::try_from(n).ok()))
            .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
    })
}

fn p_bool(params: &Value, key: &str, default: bool) -> bool {
    params.get(key).and_then(Value::as_bool).unwrap_or(default)
}

/// 把 JS 求值结果解析成 JSON。WebView2 对 `ExecuteScript` 的返回是"结果值的 JSON 文本";
/// 若脚本返回的是字符串(例如二次 stringify),再解一层,避免调用方拿到 `"\"{...}\""`.
fn parse_script_result(raw: &str) -> Result<Value, String> {
    let value: Value = serde_json::from_str(raw)
        .map_err(|e| format!("脚本返回值不是合法 JSON: {e}(原始前 200 字:{})", truncate(raw, 200)))?;
    if let Value::String(inner) = &value {
        if let Ok(parsed) = serde_json::from_str::<Value>(inner) {
            return Ok(parsed);
        }
    }
    Ok(value)
}

fn truncate(s: &str, max: usize) -> String {
    if s.len() <= max {
        return s.to_string();
    }
    let mut out: String = s.chars().take(max).collect();
    out.push('…');
    out
}

/// 在活动标签顶层帧执行一段同步 JS,返回其 JSON 结果(超时即失败,绝不无限等)。
async fn eval_json(app: &AppHandle, script: &str, timeout: Duration) -> Result<Value, String> {
    let wv = if dock::has_tabs(app) {
        dock::active_webview(app)
    } else {
        active_webview(app)
    }
    .ok_or_else(|| "内置浏览器窗口未打开".to_string())?;
    // 失焦时 lib.rs 会把浏览器 webview 挂起(TrySuspend)。AI 动作在后台发起,
    // 不先 Resume 会表现为"脚本投进去没反应",必须显式唤醒。
    crate::embedded_browser::set_suspend(&wv, false);
    crate::embedded_browser::set_memory_low(&wv, false);
    eval_json_on(&wv, script, timeout).await
}

/// 对**指定 webview** 执行同步 JS 并取回 JSON。
///
/// 从 [`eval_json`] 抽出来是为了真机自检能直接对主窗(线上 https://aizhs.top)
/// 调 `__TAURI_INTERNALS__.invoke`:那条路径才经过 Tauri ACL,
/// 能证明 `allow-embedded-browser-agent` 真的放行了(而不是只证明 Rust 函数能跑)。
pub(crate) async fn eval_json_on(
    wv: &tauri::webview::Webview,
    script: &str,
    timeout: Duration,
) -> Result<Value, String> {
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
    let tx_fail = tx.clone();

    #[cfg(windows)]
    {
        use webview2_com::ExecuteScriptCompletedHandler;
        use windows_core::HSTRING;

        let script_owned = script.to_string();
        let delivered = wv.with_webview(move |pw| {
            let controller = pw.controller();
            let core = match unsafe { controller.CoreWebView2() } {
                Ok(c) => c,
                Err(e) => {
                    let _ = tx_fail.send(Err(format!("取 CoreWebView2 失败: {e}")));
                    return;
                }
            };
            let handler = ExecuteScriptCompletedHandler::create(Box::new(move |hr, raw: String| {
                let out = match hr {
                    Ok(()) => Ok(raw),
                    Err(e) => Err(format!("脚本执行失败: {e}")),
                };
                let _ = tx.send(out);
                Ok(())
            }));
            unsafe {
                let _ = core.ExecuteScript(&HSTRING::from(script_owned.as_str()), &handler);
            }
        });
        if let Err(e) = delivered {
            return Err(format!("投递脚本到 WebView 失败: {e}"));
        }
    }

    #[cfg(not(windows))]
    {
        let _ = (tx_fail, script);
        return Err("内置浏览器 AI 控制仅支持 Windows(WebView2)".to_string());
    }

    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(timeout))
        .await
        .map_err(|e| format!("等待脚本结果失败: {e}"))?;
    match waited {
        Ok(Ok(raw)) => parse_script_result(&raw),
        Ok(Err(e)) => Err(e),
        Err(_) => Err(format!("脚本执行超时({}ms)", timeout.as_millis())),
    }
}

/// JS 通用包装:`try/catch` 收敛为结构化错误,任何异常都不上抛成 HRESULT 丢信息。
fn wrap_script(body: &str) -> String {
    format!(
        "(function(){{try{{{body}}}catch(e){{return {{ok:false,error:(e&&e.message)||String(e),code:'SCRIPT_ERROR'}};}}}})();"
    )
}

fn selector_literal(selector: &str) -> String {
    serde_json::to_string(selector).unwrap_or_else(|_| "\"\"".to_string())
}

fn text_literal(text: &str) -> String {
    serde_json::to_string(text).unwrap_or_else(|_| "\"\"".to_string())
}

fn click_script(selector: &str) -> String {
    let sel = selector_literal(selector);
    wrap_script(&format!(
        r#"
    var sel = {sel};
    var el = document.querySelector(sel);
    if (!el) return {{ok:false,error:'ELEMENT_NOT_FOUND',code:'ELEMENT_NOT_FOUND',selector:sel}};
    if (el.disabled === true) return {{ok:false,error:'ELEMENT_DISABLED',code:'ELEMENT_DISABLED',selector:sel}};
    try {{ el.scrollIntoView({{block:'center',inline:'center'}}); }} catch(_) {{ try {{ el.scrollIntoView(); }} catch(__) {{}} }}
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    ['pointerdown','mousedown','pointerup','mouseup'].forEach(function(t) {{
      var ev;
      if (t.indexOf('pointer') === 0 && typeof PointerEvent !== 'undefined') {{
        ev = new PointerEvent(t, {{bubbles:true,cancelable:true,clientX:cx,clientY:cy,pointerId:1,pointerType:'mouse',isPrimary:true}});
      }} else {{
        ev = new MouseEvent(t, {{bubbles:true,cancelable:true,clientX:cx,clientY:cy,button:0}});
      }}
      try {{ el.dispatchEvent(ev); }} catch(__) {{}}
    }});
    try {{ if (typeof el.focus === 'function') el.focus(); }} catch(__) {{}}
    try {{ if (typeof el.click === 'function') el.click(); }} catch(__) {{}}
    return {{ok:true,selector:sel,tag:String(el.tagName||''),text:String(el.innerText||el.value||'').slice(0,200),rect:{{x:r.left,y:r.top,w:r.width,h:r.height}},url:location.href}};
"#
    ))
}

fn type_script(selector: &str, text: &str, clear: bool) -> String {
    let sel = selector_literal(selector);
    let txt = text_literal(text);
    wrap_script(&format!(
        r#"
    var sel = {sel};
    var text = {txt};
    var clear = {clear};
    var el = document.querySelector(sel);
    if (!el) return {{ok:false,error:'ELEMENT_NOT_FOUND',code:'ELEMENT_NOT_FOUND',selector:sel}};
    try {{ el.focus(); }} catch(_) {{}}
    if (el.isContentEditable) {{
      if (clear) el.textContent = '';
      var okExec = false;
      try {{ okExec = document.execCommand('insertText', false, text); }} catch(_) {{}}
      if (!okExec) el.textContent = (clear ? '' : el.textContent) + text;
    }} else {{
      var tag = String(el.tagName || '').toUpperCase();
      var proto = tag === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (!desc || !desc.set) return {{ok:false,error:'NOT_AN_INPUT',code:'NOT_AN_INPUT',selector:sel,tag:tag}};
      desc.set.call(el, clear ? text : (el.value || '') + text);
      el.dispatchEvent(new Event('input', {{bubbles:true}}));
      el.dispatchEvent(new Event('change', {{bubbles:true}}));
    }}
    return {{ok:true,selector:sel,value:String(el.value != null ? el.value : (el.textContent || '')).slice(0,500)}};
"#
    ))
}

fn extract_dom_script(selector: Option<&str>, attributes: &[String], max_nodes: usize) -> String {
    let sel = selector_literal(selector.unwrap_or("body"));
    let attrs = serde_json::to_string(attributes).unwrap_or_else(|_| "[]".to_string());
    wrap_script(&format!(
        r#"
    var sel = {sel};
    var attrs = {attrs};
    var max = {max_nodes};
    var root = document.querySelector(sel);
    if (!root) return {{ok:false,error:'ELEMENT_NOT_FOUND',code:'ELEMENT_NOT_FOUND',selector:sel}};
    var out = [];
    function pushEl(el) {{
      if (!el || out.length >= max) return;
      var r = el.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return;
      var item = {{tag:String(el.tagName||'').toLowerCase(),rect:{{x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}}};
      if (el.id) item.id = String(el.id);
      if (el.className && typeof el.className === 'string') item.cls = el.className.slice(0,120);
      attrs.forEach(function(a) {{
        if (a === 'text') {{ item.text = String(el.innerText || '').trim().slice(0,160); }}
        else if (a === 'value') {{ if ('value' in el && el.value != null) item.value = String(el.value).slice(0,160); }}
        else {{ var v = el.getAttribute && el.getAttribute(a); if (v) item[a] = String(v).slice(0,200); }}
      }});
      out.push(item);
    }}
    // 根节点自己也要回:调用方常把 selector 直接指到目标元素(如 #out),
    // 只回子节点会得到空数组 —— 2026-11-30 真机自检抓到的就是这个。
    pushEl(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
    var node = walker.nextNode();
    while (node && out.length < max) {{
      pushEl(node);
      node = walker.nextNode();
    }}
    return {{ok:true,url:location.href,title:document.title,count:out.length,nodes:out}};
"#
    ))
}

fn exists_script(selector: &str) -> String {
    let sel = selector_literal(selector);
    wrap_script(&format!(
        r#"
    var el = document.querySelector({sel});
    if (!el) return {{ok:true,found:false}};
    var r = el.getBoundingClientRect();
    return {{ok:true,found:true,visible:r.width>0&&r.height>0}};
"#
    ))
}

fn scroll_script(direction: &str, amount: i64, selector: Option<&str>) -> String {
    let sel = match selector {
        Some(s) => selector_literal(s),
        None => "null".to_string(),
    };
    let dir = text_literal(direction);
    wrap_script(&format!(
        r#"
    var dir = {dir};
    var amount = {amount};
    var target = {sel} ? document.querySelector({sel}) : null;
    if ({sel} && !target) return {{ok:false,error:'ELEMENT_NOT_FOUND',code:'ELEMENT_NOT_FOUND'}};
    var host = target || window;
    if (dir === 'down') {{ if (target) target.scrollTop += amount; else window.scrollBy(0, amount); }}
    else if (dir === 'up') {{ if (target) target.scrollTop -= amount; else window.scrollBy(0, -amount); }}
    else if (dir === 'right') {{ if (target) target.scrollLeft += amount; else window.scrollBy(amount, 0); }}
    else {{ if (target) target.scrollLeft -= amount; else window.scrollBy(-amount, 0); }}
    return {{ok:true,scrollY:(target?target.scrollTop:window.scrollY),scrollX:(target?target.scrollLeft:window.scrollX)}};
"#
    ))
}

fn page_info_script() -> String {
    wrap_script(
        r#"
    return {ok:true,url:location.href,title:document.title,readyState:document.readyState,scrollY:window.scrollY,viewport:{w:window.innerWidth,h:window.innerHeight}};
"#,
    )
}

/// 截图:直接抓浏览器窗口当前画面(物理像素 → PNG → base64)。
/// 用屏幕抓取而不是 WebView2 CapturePreview,是为了不引额外的 IStream 胶水;
/// 代价是窗口被遮挡时会拍到遮挡物 —— 故拍前先 show + 聚焦。
#[cfg(windows)]
fn capture_window(app: &AppHandle) -> Result<Value, String> {
    use base64::Engine;
    use screenshots::Screen;
    use std::io::Cursor;

    let window = app
        .get_window(BROWSER_WINDOW_LABEL)
        .ok_or_else(|| "内置浏览器窗口未打开".to_string())?;
    let _ = window.show();
    let _ = window.set_focus();
    std::thread::sleep(Duration::from_millis(120));

    let pos = window.outer_position().map_err(|e| format!("取窗口位置失败: {e}"))?;
    let size = window.outer_size().map_err(|e| format!("取窗口尺寸失败: {e}"))?;
    if size.width == 0 || size.height == 0 {
        return Err("浏览器窗口尺寸为 0,无法截图".to_string());
    }
    let cx = pos.x + (size.width as i32) / 2;
    let cy = pos.y + (size.height as i32) / 2;
    let screen = Screen::from_point(cx, cy).map_err(|e| format!("定位显示器失败: {e}"))?;
    let img = screen
        .capture_area(pos.x, pos.y, size.width, size.height)
        .map_err(|e| format!("截取浏览器窗口失败: {e}"))?;

    let dyn_img = image::DynamicImage::ImageRgba8(img);
    let mut buf = Cursor::new(Vec::new());
    dyn_img
        .write_to(&mut buf, image::ImageFormat::Png)
        .map_err(|e| format!("PNG 编码失败: {e}"))?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(buf.into_inner());
    Ok(json!({
        "ok": true,
        "screenshot": b64,
        "width": size.width,
        "height": size.height,
    }))
}

#[cfg(not(windows))]
fn capture_window(_app: &AppHandle) -> Result<Value, String> {
    Err("内置浏览器截图仅支持 Windows".to_string())
}

#[cfg(windows)]
fn capture_dock(app: &AppHandle) -> Result<Value, String> {
    use base64::Engine;
    use screenshots::Screen;
    use std::io::Cursor;

    let (pos, size) = dock::active_region(app)?;
    if size.width == 0 || size.height == 0 {
        return Err("停靠浏览器尺寸为 0,无法截图".to_string());
    }
    if let Some(main) = app.get_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
        std::thread::sleep(Duration::from_millis(140));
    }
    let screen = Screen::from_point(pos.x + (size.width as i32) / 2, pos.y + (size.height as i32) / 2)
        .map_err(|e| format!("定位显示器失败: {e}"))?;
    let img = screen
        .capture_area(pos.x, pos.y, size.width, size.height)
        .map_err(|e| format!("截取停靠浏览器失败: {e}"))?;
    let dyn_img = image::DynamicImage::ImageRgba8(img);
    let mut buf = Cursor::new(Vec::new());
    dyn_img
        .write_to(&mut buf, image::ImageFormat::Png)
        .map_err(|e| format!("PNG 编码失败: {e}"))?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(buf.into_inner());
    Ok(json!({
        "ok": true,
        "screenshot": b64,
        "width": size.width,
        "height": size.height,
        "docked": true,
    }))
}

#[cfg(not(windows))]
fn capture_dock(_app: &AppHandle) -> Result<Value, String> {
    Err("内置浏览器截图仅支持 Windows".to_string())
}

async fn wait_for_element(
    app: &AppHandle,
    selector: &str,
    timeout_ms: u64,
) -> Result<Value, String> {
    let deadline = std::time::Instant::now() + Duration::from_millis(timeout_ms);
    let script = exists_script(selector);
    loop {
        let probe = eval_json(app, &script, Duration::from_millis(2000)).await?;
        let found = probe.get("found").and_then(Value::as_bool).unwrap_or(false);
        let visible = probe.get("visible").and_then(Value::as_bool).unwrap_or(false);
        if found && visible {
            return Ok(json!({"ok": true, "found": true, "visible": true, "selector": selector}));
        }
        if std::time::Instant::now() >= deadline {
            return Ok(json!({
                "ok": false,
                "found": found,
                "visible": visible,
                "error": format!("等待元素超时({timeout_ms}ms)"),
                "code": "WAIT_TIMEOUT",
                "selector": selector,
            }));
        }
        tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_millis(300)))
            .await
            .map_err(|e| format!("等待重试失败: {e}"))?;
    }
}

/// AI 操控内置浏览器的统一入口(桌面端 webview 通过 IPC 调用)。
///
/// `action` 必须在 [`AGENT_ACTIONS`] 内;`params` 的字段按动作取,未知字段忽略。
#[tauri::command]
pub async fn embedded_browser_agent(
    app: AppHandle,
    action: String,
    params: Option<Value>,
) -> Result<Value, String> {
    require_enabled()?;
    let params = params.unwrap_or_else(|| json!({}));
    let action = action.trim().to_string();
    if !AGENT_ACTIONS.contains(&action.as_str()) {
        return Err(format!("不支持的内置浏览器动作: {action}"));
    }

    // 停靠层优先:有 dock 标签时,所有页面级动作都落 main 窗右侧工作区的子 webview。
    let dock_tabs = dock::has_tabs(&app);
    let window_open = app.get_window(BROWSER_WINDOW_LABEL).is_some();
    if !dock_tabs && !window_open && action != "state" && action != "navigate" && action != "new_tab" {
        return Err("内置浏览器窗口未打开".to_string());
    }
    if dock_tabs || window_open {
        resume_active(&app);
    }

    match action.as_str() {
        "state" => {
            let state = if dock_tabs {
                dock::state_json(&app)
            } else {
                serde_json::to_value(embedded_browser_state(app.clone())).unwrap_or(Value::Null)
            };
            let open = state.get("open").and_then(Value::as_bool).unwrap_or(false);
            let page = if open {
                match eval_json(&app, &page_info_script(), Duration::from_millis(5000)).await {
                    Ok(v) => v,
                    Err(e) => json!({"ok": false, "error": e}),
                }
            } else {
                Value::Null
            };
            Ok(json!({"ok": true, "window": state, "page": page}))
        }
        "navigate" => {
            let url = p_str(&params, "url").ok_or_else(|| "navigate 缺少 url".to_string())?;
            if !is_browsable_url(&url) {
                return Err("内置浏览器只支持 http/https 地址".to_string());
            }
            let state = dock::open_default(app.clone(), url.clone()).await?;
            resume_active(&app);
            Ok(json!({"ok": true, "action": "navigate", "url": url, "window": state}))
        }
        "click" => {
            let selector =
                p_str(&params, "selector").ok_or_else(|| "click 缺少 selector".to_string())?;
            let result = eval_json(&app, &click_script(&selector), Duration::from_millis(8000)).await?;
            Ok(result)
        }
        "type" => {
            let selector =
                p_str(&params, "selector").ok_or_else(|| "type 缺少 selector".to_string())?;
            let text = params.get("text").and_then(Value::as_str).unwrap_or("").to_string();
            let clear = p_bool(&params, "clear", true);
            let result = eval_json(
                &app,
                &type_script(&selector, &text, clear),
                Duration::from_millis(8000),
            )
            .await?;
            Ok(result)
        }
        "extract_dom" => {
            let selector = p_str(&params, "selector");
            let attrs: Vec<String> = params
                .get("attributes")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(Value::as_str)
                        .map(|s| s.to_string())
                        .collect()
                })
                .unwrap_or_else(|| vec!["text".to_string(), "href".to_string()]);
            let max_nodes = p_u64(&params, "maxNodes").unwrap_or(60).clamp(1, 200) as usize;
            let result = eval_json(
                &app,
                &extract_dom_script(selector.as_deref(), &attrs, max_nodes),
                Duration::from_millis(10000),
            )
            .await?;
            Ok(result)
        }
        "scroll" => {
            let direction = p_str(&params, "direction").unwrap_or_else(|| "down".to_string());
            if !["up", "down", "left", "right"].contains(&direction.as_str()) {
                return Err(format!("scroll 不支持的方向: {direction}"));
            }
            let amount = params
                .get("amount")
                .and_then(Value::as_i64)
                .unwrap_or(300)
                .clamp(1, 5000);
            let selector = p_str(&params, "selector");
            let result = eval_json(
                &app,
                &scroll_script(&direction, amount, selector.as_deref()),
                Duration::from_millis(8000),
            )
            .await?;
            Ok(result)
        }
        "wait_for_element" => {
            let selector = p_str(&params, "selector")
                .ok_or_else(|| "wait_for_element 缺少 selector".to_string())?;
            // 端侧只认"等元素时长":优先 waitMs,兼容旧调用方传 timeout。
            // 服务端整单超时不会下发到这里(见 mcp_server `_tool_desktop_browser`)。
            let timeout = p_u64(&params, "waitMs")
                .or_else(|| p_u64(&params, "timeout"))
                .unwrap_or(10000)
                .clamp(500, 25000);
            wait_for_element(&app, &selector, timeout).await
        }
        "screenshot" => {
            if dock_tabs {
                capture_dock(&app)
            } else {
                capture_window(&app)
            }
        }
        "new_tab" => {
            let url = p_str(&params, "url");
            if let Some(ref u) = url {
                if !is_browsable_url(u) {
                    return Err("内置浏览器只支持 http/https 地址".to_string());
                }
            }
            let state = dock::new_tab(&app, url)?;
            resume_active(&app);
            Ok(json!({"ok": true, "action": "new_tab", "window": state}))
        }
        "switch_tab" => {
            let id = p_u64(&params, "tabId")
                .or_else(|| p_u64(&params, "index").and_then(|i| dock::tab_id_at(&app, i as usize)))
                .ok_or_else(|| "switch_tab 需要 tabId 或 index".to_string())?;
            if dock_tabs {
                dock::switch_tab(&app, id)?;
                resume_active(&app);
                return Ok(json!({"ok": true, "action": "switch_tab", "tabId": id, "window": dock::state_json(&app)}));
            }
            if !app
                .state::<crate::embedded_browser::BrowserManager>()
                .has_tab(id)
            {
                return Err(format!("标签 {id} 不存在"));
            }
            handle_sentinel(app.clone(), SentinelAction::Switch(id)).await;
            resume_active(&app);
            Ok(json!({"ok": true, "action": "switch_tab", "tabId": id, "window": embedded_browser_state(app.clone())}))
        }
        "close_tab" => {
            let id = p_u64(&params, "tabId")
                .or_else(|| p_u64(&params, "index").and_then(|i| dock::tab_id_at(&app, i as usize)))
                .ok_or_else(|| "close_tab 需要 tabId 或 index".to_string())?;
            if dock_tabs {
                dock::close_tab(&app, id)?;
                resume_active(&app);
                return Ok(json!({"ok": true, "action": "close_tab", "tabId": id, "window": dock::state_json(&app)}));
            }
            handle_sentinel(app.clone(), SentinelAction::CloseTab(id)).await;
            resume_active(&app);
            Ok(json!({"ok": true, "action": "close_tab", "tabId": id, "window": embedded_browser_state(app.clone())}))
        }
        "back" => {
            if dock_tabs {
                dock::back_active(&app)?;
                return Ok(json!({"ok": true, "action": "back", "window": dock::state_json(&app)}));
            }
            handle_sentinel(app.clone(), SentinelAction::Back).await;
            Ok(json!({"ok": true, "action": "back", "window": embedded_browser_state(app.clone())}))
        }
        "forward" => {
            if dock_tabs {
                dock::forward_active(&app)?;
                return Ok(json!({"ok": true, "action": "forward", "window": dock::state_json(&app)}));
            }
            handle_sentinel(app.clone(), SentinelAction::Forward).await;
            Ok(json!({"ok": true, "action": "forward", "window": embedded_browser_state(app.clone())}))
        }
        "reload" => {
            if dock_tabs {
                dock::reload_active(&app)?;
                return Ok(json!({"ok": true, "action": "reload", "window": dock::state_json(&app)}));
            }
            handle_sentinel(app.clone(), SentinelAction::Reload).await;
            Ok(json!({"ok": true, "action": "reload", "window": embedded_browser_state(app.clone())}))
        }
        "home" => {
            if dock_tabs {
                dock::home_active(&app)?;
                return Ok(json!({"ok": true, "action": "home", "window": dock::state_json(&app)}));
            }
            handle_sentinel(app.clone(), SentinelAction::Home).await;
            Ok(json!({"ok": true, "action": "home", "window": embedded_browser_state(app.clone())}))
        }
        _ => Err(format!("未实现的内置浏览器动作: {action}")),
    }
}

// ==================== 单测(纯判据) ====================

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn actions_are_whitelisted() {
        for a in AGENT_ACTIONS {
            assert!(!a.is_empty());
        }
        assert!(AGENT_ACTIONS.contains(&"click"));
        assert!(AGENT_ACTIONS.contains(&"screenshot"));
    }

    #[test]
    fn selector_is_json_escaped() {
        let script = click_script("a[href=\"x\"], .btn\\n");
        assert!(script.contains("document.querySelector"));
        // 引号必须被转义为 JSON 字符串,不能直接拼进 JS 字面量
        assert!(script.contains("\\\"x\\\""));
    }

    #[test]
    fn type_script_embeds_text_safely() {
        let script = type_script("#q", "他说\"你好\"\n第二行", true);
        assert!(script.contains("他说\\\"你好\\\""));
        assert!(!script.contains("他说\"你好\""));
    }

    #[test]
    fn script_result_handles_double_encoded_json() {
        let v = parse_script_result("\"{\\\"ok\\\":true}\"").unwrap();
        assert_eq!(v.get("ok").and_then(Value::as_bool), Some(true));
    }

    #[test]
    fn script_result_rejects_garbage() {
        assert!(parse_script_result("not json").is_err());
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
