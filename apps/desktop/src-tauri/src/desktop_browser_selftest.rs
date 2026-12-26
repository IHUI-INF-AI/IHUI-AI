// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 内置浏览器 AI 执行面 · 真机自检(2026-11-30 立)。
//!
//! 为什么不是单测:点击/输入/读 DOM/截图依赖真实 WebView2 页面与真实窗口,
//! `tauri::test` 的 mock runtime 里 `ExecuteScript` 是空实现,断言只会自欺。
//! 本模块只在显式 `--features desktop-browser-selftest` 时编译,流程:
//!
//!   起本地 HTTP 测试页 → 打开内置浏览器 → wait_for_element → type → click
//!   → extract_dom 校验文字 → screenshot 落地 PNG → state 校验 → 关窗
//!
//! 输出 JSON 到 `IHUI_DESKTOP_BROWSER_SELFTEST_OUT`(默认 D:\IHUI-Build\…),
//! 每一步带真实耗时;失败即 `ok:false` + 出错步骤,不写"看起来成功"的空壳。

use std::{
    io::{Read, Write},
    net::TcpListener,
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

use base64::Engine;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

/// 测试页:一个输入框 + 一个按钮 + 结果节点。
/// 按钮用 onclick 写 `#out` 和 `document.title`,这样 click/type/extract 三面
/// 都能在页面真实状态里互相验证,而不是各说各话。
const TEST_HTML: &str = r#"<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>内置浏览器自检</title></head>
<body>
  <h1>IHUI Desktop Browser Selftest</h1>
  <input id="kw" placeholder="在这里输入" />
  <button id="go" type="button">搜索</button>
  <div id="out">未点击</div>
  <script>
    document.getElementById('go').onclick = function () {
      var v = document.getElementById('kw').value;
      document.getElementById('out').textContent = '结果:' + v;
      document.title = '已点击:' + v;
    };
  </script>
</body></html>"#;

fn start_test_server() -> Result<(u16, thread::JoinHandle<()>), String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("绑定测试端口失败: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("读取测试端口失败: {e}"))?
        .port();
    let handle = thread::spawn(move || {
        for stream in listener.incoming().take(80) {
            let Ok(mut stream) = stream else { continue };
            let mut buf = [0u8; 1024];
            let _ = stream.read(&mut buf);
            let body = TEST_HTML;
            let response = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = stream.write_all(response.as_bytes());
        }
    });
    Ok((port, handle))
}

async fn call(app: &AppHandle, action: &str, params: Value) -> Result<Value, String> {
    crate::embedded_browser_agent::embedded_browser_agent(
        app.clone(),
        action.to_string(),
        Some(params),
    )
    .await
}

/// 对当前活动浏览器页执行一段 JS。交收权/确认条都注入在页面里,
/// 自检必须读真实 DOM、点真实按钮,而不是只断言 Rust 状态机。
async fn eval_page(app: &AppHandle, script: &str) -> Result<Value, String> {
    let wv = if crate::embedded_browser_dock::has_tabs(app) {
        crate::embedded_browser_dock::active_webview(app)
    } else {
        crate::embedded_browser::active_webview(app)
    }
    .ok_or_else(|| "内置浏览器没有活动页".to_string())?;
    crate::embedded_browser_agent::eval_json_on(&wv, script, Duration::from_millis(8000)).await
}

/// 点页面上的按钮:点击会触发 `agent-control` / `agent-confirm` 哨兵导航,
/// 当前文档被导航中断,ExecuteScript 的完成回调可能永远不回来。
/// 超时在这里是**预期**,不能判失败 —— 点击是否生效由随后的 control/UI 断言证明。
async fn click_page(app: &AppHandle, script: &str) -> Result<(), String> {
    let wv = if crate::embedded_browser_dock::has_tabs(app) {
        crate::embedded_browser_dock::active_webview(app)
    } else {
        crate::embedded_browser::active_webview(app)
    }
    .ok_or_else(|| "内置浏览器没有活动页".to_string())?;
    let _ = crate::embedded_browser_agent::eval_json_on(
        &wv,
        script,
        Duration::from_millis(900),
    )
    .await;
    Ok(())
}

/// 读工具条/提示条/确认条的真实显示状态(页面 DOM)。
async fn page_agent_ui(app: &AppHandle) -> Result<Value, String> {
    eval_page(
        app,
        r#"JSON.stringify((function(){
  function txt(id){var e=document.getElementById(id);return e?String(e.textContent||'').trim():'';}
  function disp(id){var e=document.getElementById(id);return e?getComputedStyle(e).display:'missing';}
  return {
    badge: disp('__ihui_agent_badge'),
    badgeText: txt('__ihui_agent_badge'),
    hint: disp('__ihui_agent_hint'),
    hintText: txt('__ihui_agent_hint'),
    confirm: disp('__ihui_agent_confirm'),
    confirmText: txt('__ihui_agent_confirm')
  };
})())"#,
    )
    .await
}

/// 等主窗文档就绪:轮询 `document.readyState`,超时才判失败。
/// 期间 eval 抛错(正在导航 / webview 尚未挂载)不算失败 —— 那正是要等的东西。
async fn wait_main_ready(app: &AppHandle, timeout: Duration) -> Result<(), String> {
    let main = app
        .get_webview("main")
        .ok_or_else(|| "主窗口不存在".to_string())?;
    let deadline = Instant::now() + timeout;
    loop {
        if let Ok(v) = crate::embedded_browser_agent::eval_json_on(
            &main,
            "document.readyState",
            Duration::from_millis(2000),
        )
        .await
        {
            let state = v.as_str().unwrap_or_default();
            if state == "complete" || state == "interactive" {
                return Ok(());
            }
        }
        if Instant::now() >= deadline {
            return Err(format!("等主窗就绪超时({}s)", timeout.as_secs()));
        }
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
}

/// IPC/ACL 探针:从**主窗**(线上 https://aizhs.top,不是内置浏览器窗)走
/// `__TAURI_INTERNALS__.invoke` 调 `embedded_browser_agent`。
///
/// 为什么必须单独一条:直接调 Rust 函数只能证明执行面能跑,证明不了
/// `build.rs` 的命令表 + `capabilities/default.json` 的 allow-* 两处都登记了。
/// 少任一处,线上页的真实调用会报 "not allowed. Plugin not found",
/// 而真机自检仍全绿 —— 2026-11-30 二次审计抓到的正是这个缺口。
async fn ipc_probe(app: &AppHandle) -> Result<Value, String> {
    let main = app
        .get_webview("main")
        .ok_or_else(|| "主窗口不存在,无法做 IPC 探针".to_string())?;
    let start_script = r#"
(function(){
  window.__IHUI_AGENT_PROBE = { status: 'pending' };
  try {
    window.__TAURI_INTERNALS__.invoke('embedded_browser_agent', { action: 'state', params: {} })
      .then(function(r){ window.__IHUI_AGENT_PROBE = { status: 'ok', result: r }; })
      .catch(function(e){ window.__IHUI_AGENT_PROBE = { status: 'err', error: String((e && e.message) || e) }; });
    return { started: true };
  } catch (e) {
    window.__IHUI_AGENT_PROBE = { status: 'err', error: String(e) };
    return { started: false };
  }
})()
"#;
    // 注入 → 等 → 读,有限次重试(2026-12-04 真机撞到):主窗会被离线兜底页的自动刷新
    // 在 online/offline 之间来回导航,每次导航整个换掉 window,刚注入的探针变量随之丢失,
    // 静止等 600ms 再读必然是 missing。线上 502 抖动时这条会把"页面正在导航"误报成
    // "IPC 被拒/执行面坏了"。只在导航缝里丢一次不算失败,连续丢满才算。
    let mut last = String::from("(未开始)");
    for attempt in 0..8u32 {
        let started = match crate::embedded_browser_agent::eval_json_on(
            &main,
            start_script,
            Duration::from_millis(5000),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => {
                last = format!("注入抛错: {e}");
                tokio::time::sleep(Duration::from_millis(400)).await;
                continue;
            }
        };
        if started.get("started").and_then(Value::as_bool) != Some(true) {
            last = format!("注入返回非 started: {started}");
            tokio::time::sleep(Duration::from_millis(400)).await;
            continue;
        }
        tokio::time::sleep(Duration::from_millis(600)).await;
        let read = match crate::embedded_browser_agent::eval_json_on(
            &main,
            "JSON.stringify(window.__IHUI_AGENT_PROBE || {status:'missing'})",
            Duration::from_millis(5000),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => {
                last = format!("读回抛错: {e}");
                tokio::time::sleep(Duration::from_millis(400)).await;
                continue;
            }
        };
        match read.get("status").and_then(Value::as_str) {
            Some("ok") => {
                return Ok(json!({
                    "ok": true,
                    "via": "main-window-ipc",
                    "attempts": attempt + 1,
                    "result": read.get("result").cloned().unwrap_or(Value::Null),
                }))
            }
            Some("err") => {
                return Err(format!(
                    "主窗 IPC 调 embedded_browser_agent 被拒: {}",
                    read.get("error").and_then(Value::as_str).unwrap_or("(无错误信息)")
                ))
            }
            _ => {
                last = read.to_string();
                tokio::time::sleep(Duration::from_millis(400)).await;
            }
        }
    }
    Err(format!(
        "IPC 探针连续 8 次都没读到结果(主窗可能一直在导航,最后一次读回: {last})"
    ))
}

async fn read_json(resp: reqwest::Response, what: &str) -> Result<Value, String> {
    let text = resp
        .text()
        .await
        .map_err(|e| format!("读取 {what} 响应失败: {e}"))?;
    serde_json::from_str(&text).map_err(|e| format!("解析 {what} 响应失败: {e}(前 300 字:{})", text.chars().take(300).collect::<String>()))
}

/// 端到端探针(2026-11-30 立):不满足于"命令本身能跑",还要证
/// **能力上报 → api 择端 → WS 推送到本机 → 页面执行 → 回执**这条整链是通的。
///
/// 用主窗 WebView2 里的真实 `auth_token`(httpOnly)走用户 JWT,不用内部密钥冒充;
/// 没有登录态就明确失败,不静默跳过(自检的价值在于"当前真实环境跑通")。
async fn api_chain_probe(app: &AppHandle) -> Result<Value, String> {
    let main = app
        .get_webview_window("main")
        .ok_or_else(|| "主窗口不存在,无法读取登录态".to_string())?;
    // 主窗是线上页面(https://aizhs.top/agents),setup 里刚 spawn 时还可能是
    // tauri://localhost;等它真正落到 http(s) 再读 cookie,否则读不到登录态。
    for _ in 0..600 {
        if let Ok(url) = main.url() {
            if matches!(url.scheme(), "http" | "https") {
                break;
            }
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    // 登录态来源与产品同源(单一真相源,2026-12-04):cookie 优先,读不到时回落到
    // desktop_agent_bridge::agent_token() —— 它先认 IHUI_DESKTOP_AGENT_TOKEN
    // (产品正式支持的本地验证入口),再回落到首次成功缓存。旧实现自建第二套取值序
    // 只认 cookie,产品认两条而自检认一条,必然漂移:装了环境变量令牌的机器上
    // 原生桥能上报、自检却报"没有登录态"。两条路都取不到才明确失败,不静默跳过。
    let mut token_source = "cookie";
    let mut token = main
        .cookies()
        .unwrap_or_default()
        .iter()
        .find(|c| c.name() == "auth_token")
        .map(|c| c.value().trim().to_string())
        .filter(|v| !v.is_empty());
    if token.is_none() {
        token = crate::desktop_agent_bridge::agent_token(app);
        token_source = "agent_token";
    }
    let token = token.ok_or_else(|| {
        "没有可用登录态:主窗无 auth_token cookie,IHUI_DESKTOP_AGENT_TOKEN 也未设置\
         (端到端自检不冒充身份:要么先在主窗登录,要么注入该环境变量)"
            .to_string()
    })?;
    let mut origin = main
        .url()
        .map_err(|e| format!("读取主窗 URL 失败: {e}"))?
        .origin()
        .ascii_serialization();
    // 生产主域走 EdgeOne，Bearer 头在边缘会被折叠；自检可用独立 API 域直连同一绿色实例。
    if let Ok(v) = std::env::var("IHUI_DESKTOP_BROWSER_SELFTEST_API_ORIGIN") {
        let v = v.trim().trim_end_matches('/');
        if !v.is_empty() {
            origin = v.to_string();
        }
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(35))
        .build()
        .map_err(|e| format!("构建 HTTP client 失败: {e}"))?;

    // 能力上报是异步的,而且会碰到代理/网关的瞬时拒绝(2026-12-04 实测:
    // 刚登录的令牌偶发被 CSRF 钩子判「签名不符」⇒ 403,下一枪就好)。
    // 单次 GET 会把"还没落定"误报成"端不在线",所以这里限时轮询 20×2s。
    let mut last_err = String::from("能力上报尚未落定");
    let mut actions = 0u64;
    let mut registered = false;
    for _ in 0..20 {
        let resp = match client
            .get(format!("{origin}/api/agent-control/status"))
            .bearer_auth(&token)
            .header("Accept", "application/json")
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                last_err = format!("GET /status 失败: {e}");
                tokio::time::sleep(Duration::from_secs(2)).await;
                continue;
            }
        };
        if !resp.status().is_success() {
            last_err = format!("GET /status HTTP {}", resp.status());
            tokio::time::sleep(Duration::from_secs(2)).await;
            continue;
        }
        let status = match read_json(resp, "/status").await {
            Ok(v) => v,
            Err(e) => {
                last_err = e;
                tokio::time::sleep(Duration::from_secs(2)).await;
                continue;
            }
        };
        let endpoints = match status
            .get("data")
            .and_then(|d| d.get("endpoints"))
            .and_then(Value::as_array)
        {
            Some(a) => a,
            None => {
                last_err = format!("/status 响应缺 endpoints: {status}");
                tokio::time::sleep(Duration::from_secs(2)).await;
                continue;
            }
        };
        // 同一用户可能同时挂着多个 desktop 实例(旧壳/旧前端还没退出)。
        // 取 desktopBrowserActions 最大的那个,而不是数组里第一个 —— 否则旧实例
        // 的 0 会让探针误报"能力没上报",复验永远绿不了。
        let desktop = endpoints
            .iter()
            .filter(|e| e.get("endpoint").and_then(Value::as_str) == Some("desktop"))
            .max_by_key(|e| {
                e.get("desktopBrowserActions")
                    .and_then(Value::as_u64)
                    .unwrap_or(0)
            });
        match desktop {
            Some(d) => {
                let a = d
                    .get("desktopBrowserActions")
                    .and_then(Value::as_u64)
                    .unwrap_or(0);
                // 65 = 2026-12-22 现行动作面(Rust AGENT_ACTIONS / Web / ai-service 三处对账一致)。
                // 门槛按现行动作面判:旧壳不认这些动作,模型调会被端侧打成 UNSUPPORTED_ACTION。
                if a >= 65 {
                    actions = a;
                    registered = true;
                    break;
                }
                last_err = format!(
                    "desktop 端上报的 desktopBrowserActions={a}(期望 ≥65:含 2026-12-21/22 补齐的 snapshot/drag/upload_file/console_messages/network_requests/dialog/wait_for/request_rules/network_har/session/workflow/emulate/audit/inspect 等与交收权、页内确认;不到说明桌面端没升级)"
                );
            }
            None => {
                last_err = format!("没有在线的 desktop 端(能力还没上报?): {status}");
            }
        }
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
    if !registered {
        return Err(format!("等待 40s 仍未就绪: {last_err}"));
    }

    // 刚启动的壳能力上报会先于 WebSocket 握手到达；等连接落定再 execute，
    // 否则服务端择端时看到的是“有端点、无连接”，必然 30s TIMEOUT。
    tokio::time::sleep(Duration::from_secs(10)).await;

    let request_id = format!(
        "selftest-{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0)
    );
    let body = json!({
        "requestId": request_id,
        "category": "desktop_browser",
        "action": "state",
        "params": {},
        "timeout": 30_000,
    });
    let body_text =
        serde_json::to_string(&body).map_err(|e| format!("序列化 /execute 请求失败: {e}"))?;
    let exec_resp = client
        .post(format!("{origin}/api/agent-control/execute"))
        .bearer_auth(&token)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .body(body_text)
        .send()
        .await
        .map_err(|e| format!("POST /execute 失败: {e}"))?;
    if !exec_resp.status().is_success() {
        return Err(format!("POST /execute HTTP {}", exec_resp.status()));
    }
    let executed = read_json(exec_resp, "/execute").await?;
    let data = executed.get("data").cloned().unwrap_or(Value::Null);
    if data.get("success").and_then(Value::as_bool) != Some(true) {
        return Err(format!("api 链路回执失败: {executed}"));
    }
    if data.get("executedBy").and_then(Value::as_str) != Some("desktop") {
        return Err(format!("回执 executedBy 不是 desktop: {executed}"));
    }
    Ok(json!({
        "ok": true,
        "origin": origin,
        // 证据里如实写明这轮用的是哪条登录态来源:cookie=主窗真实登录态,
        // agent_token=环境变量/缓存。不写这一项就等于把"环境变量验证"伪装成
        // "主窗已登录",下一个人看证据会判断错。
        "tokenSource": token_source,
        "desktopBrowserActions": actions,
        "requestId": request_id,
        "success": true,
        "executedBy": "desktop",
        "reply": data,
    }))
}

/// 只取基线之后新写的行(基线 = 自检开始时的行数)。读不到返回空串——
/// 调用方据此报红,不静默放行。
fn audit_tail_text_from(baseline: usize, limit: usize) -> String {
    let Some(path) = crate::embedded_browser_agent::audit_new_path() else {
        return String::new();
    };
    let Ok(text) = std::fs::read_to_string(&path) else {
        return String::new();
    };
    let lines: Vec<&str> = text.lines().collect();
    let start = baseline.min(lines.len());
    let slice = &lines[start..];
    let from = slice.len().saturating_sub(limit);
    slice[from..].join("\n")
}

fn audit_line_count() -> usize {
    let Some(path) = crate::embedded_browser_agent::audit_new_path() else {
        return 0;
    };
    std::fs::read_to_string(&path)
        .map(|t| t.lines().count())
        .unwrap_or(0)
}

fn step(steps: &mut Vec<Value>, name: &str, started: Instant, result: &Value) {
    // 证据 JSON 不背 base64(一张 1280×860 PNG 就上百 KB):只留字节数,
    // 图本体单独落 PNG,账本才可读、可 diff。
    let mut slim = result.clone();
    if let Some(obj) = slim.as_object_mut() {
        if let Some(shot) = obj.remove("screenshot") {
            let len = shot.as_str().map(|s| s.len()).unwrap_or(0);
            obj.insert("screenshotBase64Length".to_string(), json!(len));
        }
    }
    steps.push(json!({
        "step": name,
        "ms": started.elapsed().as_millis() as u64,
        "ok": slim.get("ok").and_then(Value::as_bool).unwrap_or(false),
        "result": slim,
    }));
}

pub async fn run(app: AppHandle) -> Result<Value, String> {
    // 自检进程显式启用执行面(生产默认开启;IHUI_DESKTOP_BROWSER_CONTROL=0 可关)。
    std::env::set_var("IHUI_DESKTOP_BROWSER_CONTROL", "1");

    // 先等主窗就绪(2026-12-03):dev 模式下主窗加载 Next dev,首次编译可达数十秒,
    // 页面还在导航时 eval 会排队到超时 → 自检报"脚本执行超时",看着像执行面坏了,
    // 实际只是页面没就绪。真机第一次跑就撞的是这个假故障。
    wait_main_ready(&app, Duration::from_secs(120)).await?;

    let (port, _server) = start_test_server()?;
    let url = format!("http://127.0.0.1:{port}/");
    let mut steps: Vec<Value> = Vec::new();
    let started_all = Instant::now();
    // 审计基线:8d 只认这之后新写进来的行,历史行不能当成本次证据。
    let audit_baseline = audit_line_count();

    let t = Instant::now();
    let nav = call(&app, "navigate", json!({ "url": url })).await?;
    step(&mut steps, "navigate", t, &nav);

    // 先验真实 IPC/ACL:主窗是线上页,这条过了才说明线上前端能真的调到命令。
    let t = Instant::now();
    let ipc = ipc_probe(&app).await?;
    step(&mut steps, "ipc_probe", t, &ipc);

    let t = Instant::now();
    let wait = call(
        &app,
        "wait_for_element",
        json!({ "selector": "#kw", "waitMs": 15000 }),
    )
    .await?;
    step(&mut steps, "wait_for_element #kw", t, &wait);
    if wait.get("found").and_then(Value::as_bool) != Some(true) {
        return Err(format!("测试页未加载:#kw 未出现({wait})"));
    }

    let sample = "智汇AI自检-20261130";
    let t = Instant::now();
    let typed = call(
        &app,
        "type",
        json!({ "selector": "#kw", "text": sample, "clear": true }),
    )
    .await?;
    step(&mut steps, "type #kw", t, &typed);
    let value = typed.get("value").and_then(Value::as_str).unwrap_or("");
    if !value.contains(sample) {
        return Err(format!("输入未落到 #kw:期望包含 {sample},实际 {value}"));
    }

    let t = Instant::now();
    let clicked = call(&app, "click", json!({ "selector": "#go" })).await?;
    step(&mut steps, "click #go", t, &clicked);

    // onclick 同步执行,但留 200ms 给 React/浏览器事件循环(测试页是原生 DOM,
    // 这里只是防止极端调度下读出旧值)。
    tokio::time::sleep(Duration::from_millis(200)).await;

    let t = Instant::now();
    let dom = call(
        &app,
        "extract_dom",
        json!({ "selector": "#out", "attributes": ["text"], "maxNodes": 5 }),
    )
    .await?;
    step(&mut steps, "extract_dom #out", t, &dom);
    let out_text = dom
        .get("nodes")
        .and_then(Value::as_array)
        .and_then(|a| a.first())
        .and_then(|n| n.get("text"))
        .and_then(Value::as_str)
        .unwrap_or("");
    if !out_text.contains(sample) {
        return Err(format!("点击后 #out 内容不含输入值:实际 {out_text:?}"));
    }

    // ===== 交收权四相 + 页内确认(2026-12-05) =====
    // 这一段必须读真实 DOM、点真实按钮:只调 Rust 函数证明不了
    // "用户屏幕上真的看得到提示条/确认条",也证明不了哨兵回路带令牌能走通。

    // 1) AI 交权 → waiting_user + 提示条可见、带 message
    let t = Instant::now();
    let handoff = call(&app, "handoff", json!({ "message": "请确认输入框内容" })).await?;
    step(&mut steps, "handoff", t, &handoff);
    if handoff.pointer("/control/phase").and_then(Value::as_str) != Some("waiting_user") {
        return Err(format!("handoff 后 phase 不是 waiting_user: {handoff}"));
    }
    tokio::time::sleep(Duration::from_millis(500)).await;
    let ui = page_agent_ui(&app).await?;
    if ui.get("hint").and_then(Value::as_str) != Some("flex") {
        return Err(format!("交权提示条没有显示: ui={ui} handoff={handoff}"));
    }
    let hint_text = ui.get("hintText").and_then(Value::as_str).unwrap_or("");
    if !hint_text.contains("请确认输入框内容") {
        return Err(format!("提示条没有带上 handoff message: {ui}"));
    }

    // 2) 用户点「我已完成」→ idle(待命,不是 operating)
    let t = Instant::now();
    click_page(&app, "document.querySelector('#__ihui_agent_hint button').click()").await?;
    tokio::time::sleep(Duration::from_millis(900)).await;
    let done = call(&app, "control", json!({})).await?;
    step(&mut steps, "user_done", t, &done);
    if done.pointer("/control/phase").and_then(Value::as_str) != Some("idle") {
        // 诊断:区分"哨兵导航被放行跳到无效域"与"令牌被拒/点击没生效"。
        let href = eval_page(&app, "location.href").await.unwrap_or(Value::Null);
        let body = eval_page(&app, "document.body ? document.body.innerText.slice(0,80) : 'null'")
            .await
            .unwrap_or(Value::Null);
        return Err(format!(
            "用户点「我已完成」后 phase 不是 idle: {done} href={href} body={body}"
        ));
    }

    // 3) resume → operating
    let t = Instant::now();
    let resumed = call(&app, "resume", json!({})).await?;
    step(&mut steps, "resume", t, &resumed);
    if resumed.pointer("/control/phase").and_then(Value::as_str) != Some("operating") {
        return Err(format!("resume 后 phase 不是 operating: {resumed}"));
    }

    // 4) 用户点胶囊接管 → user_taken;AI 页面动作被 USER_TAKEOVER 拦住
    tokio::time::sleep(Duration::from_millis(500)).await;
    let t = Instant::now();
    click_page(&app, "document.getElementById('__ihui_agent_badge').click()").await?;
    tokio::time::sleep(Duration::from_millis(900)).await;
    let taken = call(&app, "control", json!({})).await?;
    step(&mut steps, "user_takeover", t, &taken);
    if taken.pointer("/control/phase").and_then(Value::as_str) != Some("user_taken") {
        return Err(format!("用户点胶囊后 phase 不是 user_taken: {taken}"));
    }
    let blocked = call(&app, "click", json!({ "selector": "#go" })).await?;
    step(&mut steps, "ai_blocked_by_takeover", t, &blocked);
    if blocked.get("code").and_then(Value::as_str) != Some("USER_TAKEOVER") {
        return Err(format!("用户接管后 AI 点击没有被拦: {blocked}"));
    }

    // 5) 用户点胶囊交还 → operating
    let t = Instant::now();
    click_page(&app, "document.getElementById('__ihui_agent_badge').click()").await?;
    tokio::time::sleep(Duration::from_millis(900)).await;
    let released = call(&app, "control", json!({})).await?;
    step(&mut steps, "user_release", t, &released);
    if released.pointer("/control/phase").and_then(Value::as_str) != Some("operating") {
        return Err(format!("用户交还后 phase 不是 operating: {released}"));
    }

    // 6) 确认条:后台等到条子出现 → 刷新页面验证新文档里条子恢复 → 点「同意执行」
    let seen: Arc<Mutex<Option<Value>>> = Arc::new(Mutex::new(None));
    let seen_after_reload: Arc<Mutex<Option<Value>>> = Arc::new(Mutex::new(None));
    let seen_bg = seen.clone();
    let after_bg = seen_after_reload.clone();
    let app_bg = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(900)).await;
        if let Ok(v) = page_agent_ui(&app_bg).await {
            *seen_bg.lock().unwrap() = Some(v);
        }
        // 刷新:确认条只活在上一个文档的 DOM 里。新文档要靠 on_page_load 主动推
        // 一次 `__ihuiAgentConfirm` 才能重画(dock 与独立窗两条腿都得推),不推 =
        // 用户看不到条、只能眼看 60 秒超时。与点击同理,导航会中断文档、回调可能
        // 不回来,所以借用 click_page 的"超时即忽略"口径。
        let _ = click_page(&app_bg, "location.reload()").await;
        tokio::time::sleep(Duration::from_millis(1800)).await;
        if let Ok(v) = page_agent_ui(&app_bg).await {
            *after_bg.lock().unwrap() = Some(v);
        }
        let _ = click_page(
            &app_bg,
            "document.querySelector('#__ihui_agent_confirm button').click()",
        )
        .await;
    });
    let t = Instant::now();
    let confirmed = call(
        &app,
        "confirm",
        json!({
            "targetAction": "click",
            "targetParams": { "selector": "#go" },
            "message": "允许 AI 点击搜索按钮吗?"
        }),
    )
    .await?;
    step(&mut steps, "confirm_approved", t, &confirmed);
    if confirmed.get("approved").and_then(Value::as_bool) != Some(true) {
        return Err(format!("页内确认没有拿到同意: {confirmed}"));
    }
    {
        let ui = seen.lock().unwrap().clone().unwrap_or(Value::Null);
        if ui.get("confirm").and_then(Value::as_str) != Some("flex") {
            return Err(format!("确认条在等待期间没有显示: {ui}"));
        }
        if !ui
            .get("confirmText")
            .and_then(Value::as_str)
            .unwrap_or("")
            .contains("允许 AI")
        {
            return Err(format!("确认条没有带 confirm message: {ui}"));
        }
    }
    {
        // 刷新后的新文档:on_page_load 不推状态的话这里就是 missing/none,
        // 用户在等待期间刷新一次页面就再也看不到确认条。
        let ui = seen_after_reload
            .lock()
            .unwrap()
            .clone()
            .unwrap_or(Value::Null);
        if ui.get("confirm").and_then(Value::as_str) != Some("flex") {
            return Err(format!("页面刷新后确认条没有恢复: {ui}"));
        }
    }

    // 7) 带 preApproved 执行 → 成功;同一份同意不能执行第二次
    let t = Instant::now();
    let approved_click = call(
        &app,
        "click",
        json!({ "selector": "#go", "preApproved": true }),
    )
    .await?;
    step(&mut steps, "click_after_confirm", t, &approved_click);
    if approved_click.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("确认后点击没有执行: {approved_click}"));
    }
    let replay = call(
        &app,
        "click",
        json!({ "selector": "#go", "preApproved": true }),
    )
    .await?;
    step(&mut steps, "confirm_single_use", t, &replay);
    if replay.get("code").and_then(Value::as_str) != Some("CONFIRM_REQUIRED") {
        return Err(format!("同一份同意被重复使用: {replay}"));
    }

    // 8) 用户点「我自己来」→ 拒绝并进 waiting_user;resume 收尾
    // 按钮顺序:0=同意执行 1=记住 5 分钟 2=我自己来(2026-12-05 加记住档后台位后移)
    let app_bg = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(900)).await;
        let _ = click_page(
            &app_bg,
            "document.querySelectorAll('#__ihui_agent_confirm button')[2].click()",
        )
        .await;
    });
    let t = Instant::now();
    let rejected = call(
        &app,
        "confirm",
        json!({
            "targetAction": "click",
            "targetParams": { "selector": "#go" },
            "message": "这次确认会被拒绝"
        }),
    )
    .await?;
    step(&mut steps, "confirm_rejected", t, &rejected);
    if rejected.get("approved").and_then(Value::as_bool) != Some(false) {
        return Err(format!("拒绝路径没有返回 approved=false: {rejected}"));
    }
    if rejected.pointer("/control/phase").and_then(Value::as_str) != Some("waiting_user") {
        return Err(format!("拒绝后没有进 waiting_user: {rejected}"));
    }
    let _ = call(&app, "resume", json!({})).await?;

    // 8b) waitSecs=5 且不点击 → 必须 CONFIRM_TIMEOUT,条子也要收掉
    // 等待上限可配(5..180 秒)才让这条分支在自检里跑得动;默认 60 秒会把自检拖死。
    let t = Instant::now();
    let timed_out = call(
        &app,
        "confirm",
        json!({
            "targetAction": "click",
            "targetParams": { "selector": "#go" },
            "message": "这张条没人点,应当 5 秒超时",
            "waitSecs": 5
        }),
    )
    .await?;
    step(&mut steps, "confirm_timeout", t, &timed_out);
    if timed_out.get("code").and_then(Value::as_str) != Some("CONFIRM_TIMEOUT") {
        return Err(format!("waitSecs=5 没有按超时收尾: {timed_out}"));
    }
    tokio::time::sleep(Duration::from_millis(500)).await;
    let after_timeout = page_agent_ui(&app).await?;
    if after_timeout.get("confirm").and_then(Value::as_str) == Some("flex") {
        return Err(format!("超时后确认条没有消失: {after_timeout}"));
    }

    // 8c) 「同意并记住 5 分钟」:同目标第二次执行不再要新凭据
    let _ = call(&app, "resume", json!({})).await?;
    let app_bg = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(900)).await;
        // 0=同意执行 1=记住 5 分钟 2=我自己来
        let _ = click_page(
            &app_bg,
            "document.querySelectorAll('#__ihui_agent_confirm button')[1].click()",
        )
        .await;
    });
    let t = Instant::now();
    let remembered = call(
        &app,
        "confirm",
        json!({
            "targetAction": "click",
            "targetParams": { "selector": "#go" },
            "message": "记住这次选择,5 分钟内不再问"
        }),
    )
    .await?;
    step(&mut steps, "confirm_remembered", t, &remembered);
    if remembered.get("approved").and_then(Value::as_bool) != Some(true) {
        return Err(format!("记住路径没有拿到同意: {remembered}"));
    }
    let first = call(
        &app,
        "click",
        json!({ "selector": "#go", "preApproved": true }),
    )
    .await?;
    step(&mut steps, "remember_first_click", t, &first);
    if first.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("记住后第一次点击没执行: {first}"));
    }
    // 一次性凭据已被第一次消费;第二次能过,靠的是「记住」窗口而不是凭据。
    let second = call(
        &app,
        "click",
        json!({ "selector": "#go", "preApproved": true }),
    )
    .await?;
    step(&mut steps, "remember_second_click", t, &second);
    if second.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("记住窗口内第二次点击被拦: {second}"));
    }

    // 8d) 审计真的落盘:只认本次基线之后新写的行(历史行不能当证据)。
    // remembered_hit 只有本次会写,出现即证明这些行是本次会话写的。
    let t = Instant::now();
    let tail = audit_tail_text_from(audit_baseline, 60);
    let missing: Vec<&str> = ["requested", "approved", "consumed", "remembered_hit"]
        .into_iter()
        .filter(|k| !tail.contains(&format!("\"event\":\"{k}\"")))
        .collect();
    if !missing.is_empty() {
        return Err(format!(
            "确认审计缺事件 {missing:?}(基线 {audit_baseline});基线后新增行: {tail}"
        ));
    }
    steps.push(json!({
        "step": "audit_log",
        "ms": t.elapsed().as_millis() as u64,
        "ok": true,
        "result": json!({ "checkedEvents": 4, "baseline": audit_baseline, "newLines": tail.lines().count() }),
    }));

    let t = Instant::now();
    let shot = call(&app, "screenshot", json!({})).await?;
    step(&mut steps, "screenshot", t, &shot);
    let shot_b64 = shot.get("screenshot").and_then(Value::as_str).unwrap_or("");
    if shot_b64.len() < 1024 {
        return Err(format!("截图疑似空图(base64 长度 {})", shot_b64.len()));
    }
    let shot_bytes = base64::engine::general_purpose::STANDARD
        .decode(shot_b64)
        .map_err(|e| format!("截图 base64 解码失败: {e}"))?;
    let shot_path = std::env::var("IHUI_DESKTOP_BROWSER_SELFTEST_PNG").unwrap_or_else(|_| {
        "D:\\IHUI-Build\\desktop-browser-selftest.png".to_string()
    });
    if let Some(parent) = std::path::Path::new(&shot_path).parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(&shot_path, &shot_bytes).map_err(|e| format!("写截图失败: {e}"))?;

    let t = Instant::now();
    let state = call(&app, "state", json!({})).await?;
    step(&mut steps, "state", t, &state);
    let active_url = state
        .get("window")
        .and_then(|w| w.get("url"))
        .and_then(Value::as_str)
        .unwrap_or("");
    if !active_url.contains("127.0.0.1") {
        return Err(format!("state 里的活动 URL 不是测试页: {active_url}"));
    }

    // 失焦挂起 → AI 动作唤醒:把主窗抢到前台,lib.rs 的 Focused(false) 会对
    // 内置浏览器 webview 调 TrySuspend;随后 state/click 必须仍能执行。
    let t = Instant::now();
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.set_focus();
    }
    tokio::time::sleep(Duration::from_millis(1200)).await;
    let suspended = call(&app, "state", json!({})).await?;
    step(&mut steps, "suspend_resume", t, &suspended);
    let resumed_page_ok = suspended
        .get("page")
        .and_then(|p| p.get("ok"))
        .and_then(Value::as_bool)
        .unwrap_or(false);
    if !resumed_page_ok {
        return Err(format!("失焦挂起后 state 没有唤醒页面: {suspended}"));
    }

    // 标签状态机:新建 → 切回 → 关掉新标签 → 刷新。
    // 这一段是 2026-11-30 二次审计补的 —— 首轮只验了单标签页面动作,
    // 新增的 new_tab/switch_tab/close_tab 在窗口关闭时还会静默空转。
    let t = Instant::now();
    let new_tab = call(&app, "new_tab", json!({ "url": url })).await?;
    step(&mut steps, "new_tab", t, &new_tab);
    let tabs_after_new = new_tab
        .get("window")
        .and_then(|w| w.get("tabs"))
        .and_then(Value::as_array)
        .map(|a| a.len())
        .unwrap_or(0);
    if tabs_after_new < 2 {
        return Err(format!("new_tab 后标签数仍为 {tabs_after_new}: {new_tab}"));
    }

    let t = Instant::now();
    let switched = call(&app, "switch_tab", json!({ "index": 0 })).await?;
    step(&mut steps, "switch_tab index=0", t, &switched);
    let active_after_switch = switched
        .get("window")
        .and_then(|w| w.get("active"))
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let first_tab_id = switched
        .get("window")
        .and_then(|w| w.get("tabs"))
        .and_then(Value::as_array)
        .and_then(|a| a.first())
        .and_then(|t| t.get("id"))
        .and_then(Value::as_u64)
        .unwrap_or(0);
    if active_after_switch != first_tab_id {
        return Err(format!(
            "switch_tab 后 active={active_after_switch},首标签 id={first_tab_id}: {switched}"
        ));
    }

    let t = Instant::now();
    let closed = call(&app, "close_tab", json!({ "index": 1 })).await?;
    step(&mut steps, "close_tab index=1", t, &closed);
    let tabs_after_close = closed
        .get("window")
        .and_then(|w| w.get("tabs"))
        .and_then(Value::as_array)
        .map(|a| a.len())
        .unwrap_or(0);
    if tabs_after_close != 1 {
        return Err(format!("close_tab 后标签数不是 1: {closed}"));
    }

    let t = Instant::now();
    let reloaded = call(&app, "reload", json!({})).await?;
    step(&mut steps, "reload", t, &reloaded);
    tokio::time::sleep(Duration::from_millis(300)).await;

    // 端到端(可选):真实登录态 → 线上 api → WS → 本机执行 → 回执。
    // 需要主窗已登录;未登录会明确失败(不是跳过),所以只在显式开启时跑。
    let api_chain = if std::env::var("IHUI_DESKTOP_BROWSER_SELFTEST_API").as_deref() == Ok("1") {
        let t = Instant::now();
        let probe = api_chain_probe(&app).await;
        match probe {
            Ok(v) => {
                step(&mut steps, "api_chain_probe", t, &v);
                v
            }
            Err(e) => {
                let v = json!({"ok": false, "error": e});
                step(&mut steps, "api_chain_probe", t, &v);
                return Err(format!("api 端到端探针失败: {v}"));
            }
        }
    } else {
        Value::Null
    };

    // 关窗:自检不把浏览器窗留给用户(也不污染真实标签账本)。
    crate::embedded_browser::embedded_browser_close(app.clone())
        .await
        .map_err(|e| format!("关闭自检浏览器窗失败: {e}"))?;
    // window.close() 是请求式关闭,等它真的从窗口表里消失再验"关窗后 new_tab"。
    for _ in 0..30 {
        if app.get_window(crate::embedded_browser::BROWSER_WINDOW_LABEL).is_none() {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }

    // 关窗后 new_tab:旧实现 handle_sentinel 见窗口不存在直接 return,
    // 会回 ok:true 但什么也没发生。这里必须证明它真的把窗和首标签建起来。
    let t = Instant::now();
    let reopened = call(&app, "new_tab", json!({ "url": url })).await?;
    step(&mut steps, "new_tab after closed", t, &reopened);
    let reopened_open = reopened
        .get("window")
        .and_then(|w| w.get("open"))
        .and_then(Value::as_bool)
        .unwrap_or(false);
    if !reopened_open {
        return Err(format!("关窗后 new_tab 没有重新开窗: {reopened}"));
    }

    crate::embedded_browser::embedded_browser_close(app.clone())
        .await
        .map_err(|e| format!("收尾关闭浏览器窗失败: {e}"))?;

    Ok(json!({
        "ok": true,
        "feature": "desktop_browser_ai_control",
        "url": url,
        "sample": sample,
        "durationMs": started_all.elapsed().as_millis() as u64,
        "screenshotBytes": shot_bytes.len(),
        "screenshotPath": shot_path,
        "apiChain": api_chain,
        "steps": steps,
    }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
