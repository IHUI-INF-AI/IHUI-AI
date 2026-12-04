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
                // 18 = 15 个基础动作 + 交收权三动作(control/handoff/resume)。门槛按现行动作面判:
                // 只报 15 的旧壳不认这三个动作,模型调 handoff 会被端侧打成 UNSUPPORTED_ACTION。
                if a >= 18 {
                    actions = a;
                    registered = true;
                    break;
                }
                last_err = format!(
                    "desktop 端上报的 desktopBrowserActions={a}(期望 ≥18:15 基础 + control/handoff/resume 交收权三动作;不到说明桌面端没升级)"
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
