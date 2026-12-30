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

/// 测试页:一个输入框 + 一个按钮 + 结果节点(基础流程),外加 2026-12-27
/// 新增动作自检夹具:下拉框/属性按钮/悬停区/按键输入/网络请求/原生拖拽/
/// 文件选择框/弹窗/列表/表单/同源与跨域 iframe/长页锚点。
/// 按钮用 onclick 写 `#out` 和 `document.title`,这样 click/type/extract 三面
/// 都能在页面真实状态里互相验证,而不是各说各话。
const TEST_HTML_TEMPLATE: &str = r#"<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>内置浏览器自检</title>
<style>#drop{width:140px;height:60px;background:#ddd}#hoverBox{width:140px;height:40px;background:#eee}</style>
</head>
<body>
  <h1>IHUI Desktop Browser Selftest</h1>
  <input id="kw" placeholder="在这里输入" />
  <button id="go" type="button">搜索</button>
  <div id="out">未点击</div>
  <select id="sel"><option value="a">选项A</option><option value="b">选项B</option></select>
  <button id="attrBtn" type="button" data-k="v1" aria-label="属性按钮">属性按钮</button>
  <div id="hoverBox">悬停区</div>
  <div id="hoverOut">未悬停</div>
  <input id="keyInput" placeholder="按键测试" />
  <div id="keyOut">未按键</div>
  <button id="fetchBtn" type="button">发起请求</button>
  <div id="netOut">未请求</div>
  <div id="drag" draggable="true">拖我</div>
  <div id="drop">拖到这</div>
  <div id="dragOut">未拖拽</div>
  <iframe id="sameFrame" src="/frame.html" width="200" height="60"></iframe>
  <iframe id="crossFrame" src="__CROSS_ORIGIN__" width="200" height="60"></iframe>
  <input id="file" type="file" multiple />
  <div id="fileOut">未上传</div>
  <button id="alertBtn" type="button">弹窗</button>
  <a id="dlLink" href="/download/selftest-download.txt" download>下载自检文件</a>
  <ul id="list"><li class="item">甲</li><li class="item">乙</li></ul>
  <div id="textBox">自检文本内容 自检文本内容</div>
  <form><input id="f1" placeholder="字段一" /><input id="f2" placeholder="字段二" /></form>
  <div style="height:1600px"></div>
  <div id="bottomAnchor">底部锚点</div>
  <script>
    document.getElementById('go').onclick = function () {
      var v = document.getElementById('kw').value;
      document.getElementById('out').textContent = '结果:' + v;
      document.title = '已点击:' + v;
    };
    var hoverBox = document.getElementById('hoverBox');
    function markHover() { document.getElementById('hoverOut').textContent = '已悬停'; }
    hoverBox.addEventListener('mouseenter', markHover);
    hoverBox.addEventListener('mouseover', markHover);
    hoverBox.addEventListener('mousemove', markHover);
    document.getElementById('keyInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { document.getElementById('keyOut').textContent = '已按键'; }
    });
    document.getElementById('fetchBtn').onclick = function () {
      console.log('自检控制台日志');
      fetch('/api/ping').then(function (r) { return r.text(); }).then(function (t) {
        document.getElementById('netOut').textContent = '已请求:' + t;
      });
    };
    var dragEl = document.getElementById('drag');
    var dropEl = document.getElementById('drop');
    dragEl.addEventListener('dragstart', function (e) {
      if (e.dataTransfer) { try { e.dataTransfer.setData('text/plain', 'ok'); e.dataTransfer.effectAllowed = 'move'; } catch (_) {} }
    });
    dropEl.addEventListener('dragover', function (e) { e.preventDefault(); });
    dropEl.addEventListener('drop', function (e) { e.preventDefault(); document.getElementById('dragOut').textContent = '已拖拽'; });
    document.getElementById('file').addEventListener('change', function (e) {
      var n = (e.target.files && e.target.files.length) || 0;
      document.getElementById('fileOut').textContent = '已选择:' + n;
    });
    document.getElementById('alertBtn').onclick = function () { alert('自检弹窗'); };
  </script>
</body></html>"#;

const FRAME_HTML: &str = r#"<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>同源框架</title></head>
<body><button id="frameBtn" type="button">同源按钮</button>
<script>document.getElementById('frameBtn').onclick = function () { document.title = '同源已点击'; };</script>
</body></html>"#;

const CROSS_FRAME_HTML: &str = r#"<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>跨域框架</title>
<style>body{margin:8px}#xdrop{width:150px;height:34px;background:#cfe;font-size:12px}#xout{font-size:12px}</style>
</head>
<body><button id="crossBtn" type="button">跨域按钮</button>
<button id="xnetBtn" type="button">跨域请求</button>
<div id="xdrop">跨域落点</div>
<div id="xout">未拖拽</div>
<div style="height:420px"></div>
<div id="xbottom" style="height:120px;background:#dfd">跨域底部</div>
<script>
document.getElementById('crossBtn').onclick = function () { document.title = '跨域已点击'; };
document.getElementById('xnetBtn').onclick = function () {
  fetch('/api/ping').then(function (r) { return r.text(); }).then(function () { document.title = '跨域请求完成'; });
};
var xd = document.getElementById('xdrop');
xd.addEventListener('dragover', function (e) { e.preventDefault(); });
xd.addEventListener('drop', function (e) {
  e.preventDefault();
  document.getElementById('xout').textContent = '跨域已拖拽:' + (e.isTrusted ? 'trusted' : 'synthetic');
  document.title = '跨域已拖拽';
});
</script>
</body></html>"#;

fn test_html(cross_origin: &str) -> String {
    TEST_HTML_TEMPLATE.replace("__CROSS_ORIGIN__", cross_origin)
}

/// 只监听 127.0.0.1 的最小 HTTP 服务:首页回页面 HTML,`/api/ping` 回 JSON,
/// `/frame.html` 回同源 iframe 页。跨域 iframe 用另一个监听端口(= 另一个源)承载。
fn spawn_test_server(page_html: String) -> Result<(u16, thread::JoinHandle<()>), String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("绑定测试端口失败: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("读取测试端口失败: {e}"))?
        .port();
    let handle = thread::spawn(move || {
        for stream in listener.incoming().take(200) {
            let Ok(mut stream) = stream else { continue };
            let mut buf = [0u8; 4096];
            let n = stream.read(&mut buf).unwrap_or(0);
            let req = String::from_utf8_lossy(&buf[..n]);
            let path = req.split_whitespace().nth(1).unwrap_or("/");
            // P8: 慢速下载端点——每 50ms 只发 64KB，留足时间真机验证暂停/继续/取消。
            if let Some(rest) = path.strip_prefix("/slow-download/") {
                let raw_name = rest.split(['?', '#']).next().unwrap_or("selftest-slow.bin");
                let safe: String = raw_name
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
                    .collect();
                let name = if safe.is_empty() {
                    "selftest-slow.bin".to_string()
                } else {
                    safe
                };
                let total = 8_000_000usize;
                let header = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Disposition: attachment; filename=\"{name}\"\r\nContent-Length: {total}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n"
                );
                let _ = stream.set_nodelay(true);
                if stream.write_all(header.as_bytes()).is_ok() {
                    let chunk = vec![b'x'; 64 * 1024];
                    let mut sent = 0usize;
                    while sent < total {
                        let n = (total - sent).min(chunk.len());
                        if stream.write_all(&chunk[..n]).is_err() {
                            break;
                        }
                        sent += n;
                        thread::sleep(Duration::from_millis(50));
                    }
                }
                continue;
            }
            let (content_type, extra_headers, body): (&str, String, String) = if path.starts_with("/api/ping") {
                (
                    "application/json; charset=utf-8",
                    String::new(),
                    "{\"ok\":true,\"tag\":\"selftest-ping\"}".to_string(),
                )
            } else if path.starts_with("/frame.html") {
                ("text/html; charset=utf-8", String::new(), FRAME_HTML.to_string())
            } else if let Some(rest) = path.strip_prefix("/download/") {
                let raw_name = rest.split(['?', '#']).next().unwrap_or("selftest-download.txt");
                let safe: String = raw_name
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
                    .collect();
                let name = if safe.is_empty() {
                    "selftest-download.txt".to_string()
                } else {
                    safe
                };
                (
                    "text/plain; charset=utf-8",
                    format!("Content-Disposition: attachment; filename=\"{name}\"\r\n"),
                    "selftest-download-body".to_string(),
                )
            } else {
                ("text/html; charset=utf-8", String::new(), page_html.clone())
            };
            let response = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: {content_type}\r\n{extra_headers}Content-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n{body}",
                body.len()
            );
            let _ = stream.write_all(response.as_bytes());
        }
    });
    Ok((port, handle))
}

fn start_test_server() -> Result<(u16, u16, thread::JoinHandle<()>, thread::JoinHandle<()>), String> {
    // 先起跨域页(另一个端口 = 另一个 origin),再把地址写进主测试页 iframe。
    let (cross_port, cross_handle) = spawn_test_server(CROSS_FRAME_HTML.to_string())?;
    let html = test_html(&format!("http://127.0.0.1:{cross_port}/"));
    let (port, main_handle) = spawn_test_server(html)?;
    Ok((port, cross_port, main_handle, cross_handle))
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

/// P6: 等当前活动页真正切到 expected_path 且自检主页面 #kw 已就绪(导航/重载异步完成)。
async fn wait_selftest_page_at(app: &AppHandle, expected_path: &str, tries: usize) -> bool {
    let want = format!("{expected_path}|1|complete");
    for _ in 0..tries.max(1) {
        tokio::time::sleep(Duration::from_millis(120)).await;
        if let Ok(v) = eval_page(
            app,
            "(function(){return location.pathname+'|'+(document.getElementById('kw')?1:0)+'|'+document.readyState;})()",
        )
        .await
        {
            if v.as_str() == Some(want.as_str()) {
                return true;
            }
        }
    }
    false
}

/// P6: 从 state/window 结果里取活动标签 id 与 URL。
fn dock_active_tab_id(state: &Value) -> u64 {
    state.pointer("/window/active").and_then(Value::as_u64).unwrap_or(0)
}

fn dock_active_tab_url(state: &Value) -> String {
    let active = dock_active_tab_id(state);
    state
        .pointer("/window/tabs")
        .and_then(Value::as_array)
        .and_then(|tabs| {
            tabs.iter()
                .find(|t| t.get("id").and_then(Value::as_u64) == Some(active))
                .and_then(|t| t.get("url"))
                .and_then(Value::as_str)
        })
        .unwrap_or("")
        .to_string()
}

async fn poll_page_string(app: &AppHandle, expr: &str, wants: impl Fn(&str) -> bool) -> String {
    let mut last = String::new();
    for _ in 0..30 {
        tokio::time::sleep(Duration::from_millis(150)).await;
        if let Ok(v) = eval_page(app, expr).await {
            last = v.as_str().map(str::to_string).unwrap_or_default();
            if wants(&last) {
                return last;
            }
        }
    }
    last
}

/// P9: 轮询 permissions list,等待某类真实权限请求进入待处理清单(返回 {id, origin, kind})。
async fn poll_pending_permission(app: &AppHandle, kind: &str, tries: usize) -> Option<Value> {
    for _ in 0..tries.max(1) {
        if let Ok(v) = call(app, "permissions", json!({ "operation": "list" })).await {
            if let Some(item) = v
                .pointer("/data/pending")
                .and_then(Value::as_array)
                .and_then(|arr| {
                    arr.iter()
                        .find(|item| item.get("kind").and_then(Value::as_str) == Some(kind))
                })
            {
                return Some(item.clone());
            }
        }
        tokio::time::sleep(Duration::from_millis(120)).await;
    }
    None
}

/// P9: 等页面真正重载完成(重载会清掉重载前写入的 `window.__p9mark` 标记)。
async fn wait_selftest_page_reloaded(app: &AppHandle, tries: usize) -> bool {
    for _ in 0..tries.max(1) {
        tokio::time::sleep(Duration::from_millis(120)).await;
        if let Ok(v) = eval_page(
            app,
            "(function(){return (typeof window.__p9mark==='undefined') && location.pathname==='/' && (document.getElementById('kw')?1:0) && document.readyState==='complete' ? 'fresh':'old';})()",
        )
        .await
        {
            if v.as_str() == Some("fresh") {
                return true;
            }
        }
    }
    false
}

/// P9: 在页面内查询某项权限的真实状态(granted/prompt/denied)。
async fn poll_page_permission_state(app: &AppHandle, name: &str, tries: usize) -> String {
    let script = format!(
        "(function(){{window.__p9perm='';try{{navigator.permissions.query({{name:'{name}'}}).then(function(p){{window.__p9perm=p.state;}}).catch(function(e){{window.__p9perm='err:'+e;}});}}catch(e){{window.__p9perm='err:'+e;}}return 'asked';}})()"
    );
    for _ in 0..tries.max(1) {
        let _ = eval_page(app, &script).await;
        tokio::time::sleep(Duration::from_millis(150)).await;
        if let Ok(v) = eval_page(
            app,
            "(function(){return typeof window.__p9perm==='string'?window.__p9perm:'';})()",
        )
        .await
        {
            if let Some(s) = v.as_str() {
                if !s.is_empty() && !s.starts_with("err:") {
                    return s.to_string();
                }
            }
        }
    }
    String::new()
}

/// P7: 用户剪贴板备份与还原。内容只留在内存,不写日志、不写证据 JSON。
enum ClipboardBackupKind {
    Empty,
    Text(String),
    ImagePng(String),
}

struct ClipboardBackup {
    kind: ClipboardBackupKind,
    restored: bool,
}

impl ClipboardBackup {
    fn capture() -> Self {
        let mut kind = ClipboardBackupKind::Empty;
        if let Ok(mut cb) = arboard::Clipboard::new() {
            if let Ok(text) = cb.get_text() {
                if !text.is_empty() {
                    kind = ClipboardBackupKind::Text(text);
                }
            } else if let Ok(img) = cb.get_image() {
                if let Some(rgba) = image::RgbaImage::from_raw(
                    img.width as u32,
                    img.height as u32,
                    img.bytes.to_vec(),
                ) {
                    let mut buf = std::io::Cursor::new(Vec::new());
                    if image::DynamicImage::ImageRgba8(rgba)
                        .write_to(&mut buf, image::ImageFormat::Png)
                        .is_ok()
                    {
                        kind = ClipboardBackupKind::ImagePng(
                            base64::engine::general_purpose::STANDARD.encode(buf.into_inner()),
                        );
                    }
                }
            }
        }
        Self { kind, restored: false }
    }

    fn kind_label(&self) -> &'static str {
        match self.kind {
            ClipboardBackupKind::Empty => "empty",
            ClipboardBackupKind::Text(_) => "text",
            ClipboardBackupKind::ImagePng(_) => "image",
        }
    }

    fn content_len(&self) -> usize {
        match &self.kind {
            ClipboardBackupKind::Empty => 0,
            ClipboardBackupKind::Text(t) => t.chars().count(),
            ClipboardBackupKind::ImagePng(b64) => b64.len(),
        }
    }

    fn restore(&mut self) -> Result<(), String> {
        if self.restored {
            return Ok(());
        }
        let mut cb = arboard::Clipboard::new().map_err(|e| format!("打开系统剪贴板失败: {e}"))?;
        match &self.kind {
            ClipboardBackupKind::Empty => {
                let _ = cb.clear();
            }
            ClipboardBackupKind::Text(t) => {
                cb.set_text(t.clone())
                    .map_err(|e| format!("还原文本剪贴板失败: {e}"))?;
            }
            ClipboardBackupKind::ImagePng(b64) => {
                let bytes = base64::engine::general_purpose::STANDARD
                    .decode(b64)
                    .map_err(|e| format!("还原剪贴板图片解码失败: {e}"))?;
                let rgba = image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
                    .map_err(|e| format!("还原剪贴板图片失败: {e}"))?
                    .to_rgba8();
                let (width, height) = (rgba.width() as usize, rgba.height() as usize);
                let data = arboard::ImageData {
                    width,
                    height,
                    bytes: std::borrow::Cow::Owned(rgba.into_raw()),
                };
                cb.set_image(data)
                    .map_err(|e| format!("还原图片剪贴板失败: {e}"))?;
            }
        }
        self.restored = true;
        Ok(())
    }

    fn matches_current(&self) -> bool {
        let Ok(mut cb) = arboard::Clipboard::new() else {
            return false;
        };
        match &self.kind {
            ClipboardBackupKind::Empty => {
                cb.get_text().map(|t| t.is_empty()).unwrap_or(true) && cb.get_image().is_err()
            }
            ClipboardBackupKind::Text(t) => cb.get_text().map(|cur| cur == *t).unwrap_or(false),
            ClipboardBackupKind::ImagePng(b64) => {
                let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64) else {
                    return false;
                };
                let Ok(expect) = image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
                else {
                    return false;
                };
                let expect = expect.to_rgba8();
                match cb.get_image() {
                    Ok(cur) => {
                        cur.width == expect.width() as usize
                            && cur.height == expect.height() as usize
                            && cur.bytes.as_ref() == expect.as_raw().as_slice()
                    }
                    Err(_) => false,
                }
            }
        }
    }
}

impl Drop for ClipboardBackup {
    fn drop(&mut self) {
        let _ = self.restore();
    }
}

struct ComputerControlRestore {
    original: Option<bool>,
}

impl ComputerControlRestore {
    fn enable_for_selftest() -> Result<Self, String> {
        let original = crate::desktop_xiaofang_settings::computer_control_enabled();
        if !original {
            crate::desktop_xiaofang_settings::set_computer_control(true)
                .map_err(|e| format!("开启电脑控制测试开关失败: {e}"))?;
        }
        Ok(Self {
            original: Some(original),
        })
    }

    fn disable_for_selftest() -> Result<Self, String> {
        let original = crate::desktop_xiaofang_settings::computer_control_enabled();
        if original {
            crate::desktop_xiaofang_settings::set_computer_control(false)
                .map_err(|e| format!("关闭电脑控制测试开关失败: {e}"))?;
        }
        Ok(Self {
            original: Some(original),
        })
    }

    fn restore(&mut self) -> Result<(), String> {
        if let Some(original) = self.original.take() {
            crate::desktop_xiaofang_settings::set_computer_control(original)
                .map_err(|e| format!("还原电脑控制开关失败: {e}"))?;
        }
        Ok(())
    }
}

impl Drop for ComputerControlRestore {
    fn drop(&mut self) {
        let _ = self.restore();
    }
}

/// 本地假代理:所有请求回 407,用于真机验证 check_proxy 的代理探测与错误归类路径(不依赖外部代理)。
fn spawn_proxy_407(
) -> Result<(u16, Arc<std::sync::atomic::AtomicBool>, thread::JoinHandle<()>), String> {
    let listener =
        TcpListener::bind("127.0.0.1:0").map_err(|e| format!("启动 407 代理测试端口失败: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("读取 407 代理测试端口失败: {e}"))?
        .port();
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("设置 407 代理端口非阻塞失败: {e}"))?;
    let stop = Arc::new(std::sync::atomic::AtomicBool::new(false));
    let stop_bg = stop.clone();
    let handle = thread::spawn(move || {
        let deadline = Instant::now() + Duration::from_secs(20);
        while !stop_bg.load(std::sync::atomic::Ordering::Relaxed) && Instant::now() < deadline {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_millis(400)));
                    let mut buf = [0u8; 1024];
                    let _ = stream.read(&mut buf);
                    let _ = stream.write_all(
                        b"HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm=\"ihui-selftest\"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                    );
                    let _ = stream.flush();
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    thread::sleep(Duration::from_millis(20));
                }
                Err(_) => break,
            }
        }
    });
    Ok((port, stop, handle))
}

#[cfg(target_os = "windows")]
#[derive(Clone)]
struct SelftestTopWindow {
    hwnd: isize,
    pid: u32,
    class: String,
    title: String,
    visible: bool,
    top: bool,
}

#[cfg(target_os = "windows")]
fn selftest_process_tree() -> Vec<u32> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    let mut pairs: Vec<(u32, u32)> = Vec::new();
    unsafe {
        if let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) {
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };
            if Process32FirstW(snap, &mut entry).is_ok() {
                loop {
                    pairs.push((entry.th32ProcessID, entry.th32ParentProcessID));
                    if Process32NextW(snap, &mut entry).is_err() {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snap);
        }
    }
    let mut pids = vec![std::process::id()];
    loop {
        let mut added = false;
        for (pid, ppid) in &pairs {
            if pids.contains(ppid) && !pids.contains(pid) {
                pids.push(*pid);
                added = true;
            }
        }
        if !added {
            break;
        }
    }
    pids
}

/// P11: 列出当前所有进程 pid，用于判断打开文件后触发的新进程是否由本次自检拉起。
#[cfg(target_os = "windows")]
fn selftest_all_pids() -> Vec<u32> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    let mut pids: Vec<u32> = Vec::new();
    unsafe {
        if let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) {
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };
            if Process32FirstW(snap, &mut entry).is_ok() {
                loop {
                    pids.push(entry.th32ProcessID);
                    if Process32NextW(snap, &mut entry).is_err() {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snap);
        }
    }
    pids
}

/// P11: 仅终止本次自检新拉起且不在自检前进程清单中的进程，避免默认应用留下后台进程。
#[cfg(target_os = "windows")]
fn selftest_pid_alive(pid: u32) -> bool {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION};
    if pid == 0 {
        return false;
    }
    unsafe {
        if let Ok(h) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            let _ = CloseHandle(h);
            true
        } else {
            false
        }
    }
}

#[cfg(target_os = "windows")]
fn selftest_terminate_pid(pid: u32) -> bool {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        OpenProcess, TerminateProcess, WaitForSingleObject, PROCESS_TERMINATE,
    };
    if pid == 0 || !selftest_pid_alive(pid) {
        return false;
    }
    let mut terminated = false;
    for _ in 0..3 {
        unsafe {
            if let Ok(h) = OpenProcess(PROCESS_TERMINATE, false, pid) {
                if TerminateProcess(h, 1).is_ok() {
                    terminated = true;
                }
                let _ = WaitForSingleObject(h, 1000);
                let _ = CloseHandle(h);
            }
        }
        std::thread::sleep(std::time::Duration::from_millis(150));
        if !selftest_pid_alive(pid) {
            return true;
        }
    }
    terminated && !selftest_pid_alive(pid)
}

/// P7: 列出本自检进程树(含 WebView2 子进程)的顶层窗口,供受控打印验收捕获并关闭原生打印窗口。
#[cfg(target_os = "windows")]
fn selftest_top_windows() -> Vec<SelftestTopWindow> {
    use windows::core::BOOL;
    use windows::Win32::Foundation::{HWND, LPARAM};
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumChildWindows, EnumWindows, GetClassNameW, GetWindowTextW, GetWindowThreadProcessId,
        IsWindowVisible,
    };
    unsafe extern "system" fn collect(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let out = &mut *(lparam.0 as *mut Vec<SelftestTopWindow>);
        let mut pid: u32 = 0;
        let _ = GetWindowThreadProcessId(hwnd, Some(&mut pid));
        let mut title_buf = vec![0u16; 512];
        let title_len = GetWindowTextW(hwnd, &mut title_buf).max(0) as usize;
        let title = String::from_utf16_lossy(&title_buf[..title_len.min(title_buf.len())]);
        let mut class_buf = vec![0u16; 256];
        let class_len = GetClassNameW(hwnd, &mut class_buf).max(0) as usize;
        let class = String::from_utf16_lossy(&class_buf[..class_len.min(class_buf.len())]);
        out.push(SelftestTopWindow {
            hwnd: hwnd.0 as isize,
            pid,
            class,
            title,
            visible: IsWindowVisible(hwnd).as_bool(),
            top: true,
        });
        BOOL(1)
    }
    let mut top: Vec<SelftestTopWindow> = Vec::new();
    unsafe {
        let _ = EnumWindows(
            Some(collect),
            LPARAM(&mut top as *mut Vec<SelftestTopWindow> as isize),
        );
        let tops: Vec<isize> = top.iter().map(|w| w.hwnd).collect();
        for h in tops {
            let mut children: Vec<SelftestTopWindow> = Vec::new();
            let _ = EnumChildWindows(
                Some(HWND(h as *mut core::ffi::c_void)),
                Some(collect),
                LPARAM(&mut children as *mut Vec<SelftestTopWindow> as isize),
            );
            for c in &mut children {
                c.top = false;
            }
            top.extend(children);
        }
    }
    top
}

#[cfg(target_os = "windows")]
fn close_top_window(hwnd: isize) {
    use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
    use windows::Win32::UI::WindowsAndMessaging::{PostMessageW, WM_CLOSE};
    unsafe {
        let _ = PostMessageW(
            Some(HWND(hwnd as *mut core::ffi::c_void)),
            WM_CLOSE,
            WPARAM(0),
            LPARAM(0),
        );
    }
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
    // desktop_agent_bridge::agent_token() —— 它同样先认主窗 Cookie,再认环境变量
    // IHUI_DESKTOP_AGENT_TOKEN(本地验证入口),最后回落到首次成功缓存。旧实现自建第二套取值序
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

    // 自检专用进程可能复用上次运行残留的停靠标签（失败早退没走收尾/停靠页签跨进程恢复），
    // 先清空停靠实例再起测试页，保证「新开 1 个标签」「关标签后剩 1 个」这类断言有干净基线。
    crate::embedded_browser_dock::destroy(&app);
    tokio::time::sleep(Duration::from_millis(700)).await;

    let (port, _cross_port, _server, _cross_server) = start_test_server()?;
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
        let title = eval_page(&app, "document.title").await.unwrap_or(Value::Null);
        let body = eval_page(
            &app,
            "document.body ? document.body.innerText.slice(0,200) : 'null'",
        )
        .await
        .unwrap_or(Value::Null);
        return Err(format!(
            "点击后 #out 内容不含输入值:实际 {out_text:?}; clicked={clicked}; title={title}; body={body}"
        ));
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

    // 2) 用户点「我已完成」→ idle(待命,不是 operating);轮询等待状态落稳,避免固定等待在慢机/懒渲染时抖动。
    let t = Instant::now();
    click_page(&app, "document.querySelector('#__ihui_agent_hint button').click()").await?;
    let mut done = call(&app, "control", json!({})).await?;
    for _ in 0..30 {
        if done.pointer("/control/phase").and_then(Value::as_str) == Some("idle") {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
        done = call(&app, "control", json!({})).await?;
    }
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
    // 先等页内胶囊同步到「AI 操作中」(宿主状态推送与页面渲染是异步的,固定 500ms 会偶发读到上一态)。
    let mut badge_synced = false;
    for _ in 0..30 {
        let txt = eval_page(
            &app,
            "(document.getElementById('__ihui_agent_badge')||{}).textContent||''",
        )
        .await
        .ok()
        .and_then(|v| v.as_str().map(str::to_string))
        .unwrap_or_default();
        if txt.contains("AI 操作中") {
            badge_synced = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    if !badge_synced {
        return Err("点击胶囊前页内徽标未同步到「AI 操作中」".to_string());
    }
    let t = Instant::now();
    click_page(&app, "document.getElementById('__ihui_agent_badge').click()").await?;
    let mut taken = call(&app, "control", json!({})).await?;
    for _ in 0..30 {
        if taken.pointer("/control/phase").and_then(Value::as_str) == Some("user_taken") {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
        taken = call(&app, "control", json!({})).await?;
    }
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
    let mut released = call(&app, "control", json!({})).await?;
    for _ in 0..30 {
        if released.pointer("/control/phase").and_then(Value::as_str) == Some("operating") {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
        released = call(&app, "control", json!({})).await?;
    }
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
    let second_tab_id = new_tab
        .get("window")
        .and_then(|w| w.get("active"))
        .and_then(Value::as_u64)
        .unwrap_or(0);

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
    let closed = call(&app, "close_tab", json!({ "tabId": second_tab_id })).await?;
    step(&mut steps, "close_tab tabId", t, &closed);
    let closed_ids: Vec<u64> = closed
        .get("window")
        .and_then(|w| w.get("tabs"))
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|t| t.get("id").and_then(Value::as_u64))
                .collect()
        })
        .unwrap_or_default();
    if closed_ids.contains(&second_tab_id) || !closed_ids.contains(&first_tab_id) {
        return Err(format!(
            "close_tab 后标签集合不符合预期(应保留 {first_tab_id}、移除 {second_tab_id}): {closed}"
        ));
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

    // ===== 2026-12-27 新增动作真机自检 =====
    // 自检跑在独立窗形态(不是右侧停靠),只覆盖对独立窗同样生效的动作;
    // 停靠专属动作(emulate/wait_for_download/zoom 等)不在这里断言,避免把形态差异误报成缺陷。
    // 每个动作除工具返回 ok 外,还读页面真实状态交叉验证。
    let t = Instant::now();
    let ext_wait = call(
        &app,
        "wait_for_element",
        json!({ "selector": "#kw", "waitMs": 15000 }),
    )
    .await?;
    step(&mut steps, "extended: wait_for_element #kw", t, &ext_wait);
    if ext_wait.get("found").and_then(Value::as_bool) != Some(true) {
        return Err(format!("扩展段测试页未加载:#kw 未出现({ext_wait})"));
    }

    // 1) snapshot:语义化快照 + 句柄,后续直接用 ref 定位。
    let t = Instant::now();
    let snap = call(&app, "snapshot", json!({ "maxRows": 160 })).await?;
    step(&mut steps, "extended: snapshot", t, &snap);
    let snap_rows = snap
        .get("rows")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if snap.get("ok").and_then(Value::as_bool) != Some(true) || snap_rows.len() < 3 {
        return Err(format!("snapshot 返回异常: {snap}"));
    }
    let go_handle = snap_rows
        .iter()
        .find(|r| {
            ["name", "text", "label"].iter().any(|k| {
                r.get(*k)
                    .and_then(Value::as_str)
                    .map(|s| s.contains("搜索"))
                    .unwrap_or(false)
            })
        })
        .and_then(|r| {
            r.get("handle")
                .and_then(Value::as_str)
                .or_else(|| r.get("ref").and_then(Value::as_str))
        })
        .map(str::to_string)
        .ok_or_else(|| format!("snapshot 未产出「搜索」按钮句柄: {snap_rows:?}"))?;

    // 2) get_attribute:用 snapshot 句柄当 ref 取属性。
    let t = Instant::now();
    let attrs = call(
        &app,
        "get_attribute",
        json!({ "ref": go_handle, "attributes": ["id", "type"] }),
    )
    .await?;
    step(&mut steps, "extended: get_attribute(ref)", t, &attrs);
    let attrs_text = attrs.to_string();
    if attrs.get("ok").and_then(Value::as_bool) != Some(true)
        || !attrs_text.contains("\"go\"")
        || !attrs_text.contains("\"button\"")
    {
        return Err(format!("get_attribute 未取到 id/type: {attrs}"));
    }

    // 3) hover:CDP 真实鼠标悬停 → 页面 mouseenter 生效。
    let t = Instant::now();
    let hover = call(&app, "hover", json!({ "selector": "#hoverBox" })).await?;
    step(&mut steps, "extended: hover", t, &hover);
    tokio::time::sleep(Duration::from_millis(150)).await;
    let hover_text = eval_page(&app, "document.getElementById('hoverOut').textContent").await?;
    if hover.get("ok").and_then(Value::as_bool) != Some(true) || hover_text.as_str() != Some("已悬停") {
        return Err(format!("hover 未触发 mouseenter: {hover} / {hover_text}"));
    }

    // 4) press_key:聚焦输入框后回车 → keydown 生效。
    let t = Instant::now();
    let keyed = call(
        &app,
        "press_key",
        json!({ "selector": "#keyInput", "key": "Enter" }),
    )
    .await?;
    step(&mut steps, "extended: press_key Enter", t, &keyed);
    tokio::time::sleep(Duration::from_millis(120)).await;
    let key_text = eval_page(&app, "document.getElementById('keyOut').textContent").await?;
    if keyed.get("ok").and_then(Value::as_bool) != Some(true) || key_text.as_str() != Some("已按键") {
        return Err(format!("press_key Enter 未生效: {keyed} / {key_text}"));
    }

    // 5) select_option:选下拉项。
    let t = Instant::now();
    let selected = call(
        &app,
        "select_option",
        json!({ "selector": "#sel", "value": "b" }),
    )
    .await?;
    step(&mut steps, "extended: select_option", t, &selected);
    let sel_value = eval_page(&app, "document.getElementById('sel').value").await?;
    if selected.get("ok").and_then(Value::as_bool) != Some(true) || sel_value.as_str() != Some("b") {
        return Err(format!("select_option 未选中 b: {selected} / {sel_value}"));
    }

    // 6) fill_form:一次填多个字段。
    let t = Instant::now();
    let filled = call(
        &app,
        "fill_form",
        json!({
            "fields": [
                { "selector": "#f1", "value": "甲字段" },
                { "selector": "#f2", "value": "乙字段" }
            ]
        }),
    )
    .await?;
    step(&mut steps, "extended: fill_form", t, &filled);
    let f1_value = eval_page(&app, "document.getElementById('f1').value").await?;
    let f2_value = eval_page(&app, "document.getElementById('f2').value").await?;
    if filled.get("ok").and_then(Value::as_bool) != Some(true)
        || f1_value.as_str() != Some("甲字段")
        || f2_value.as_str() != Some("乙字段")
    {
        return Err(format!(
            "fill_form 未写入字段: {filled} / {f1_value} / {f2_value}"
        ));
    }

    // 7) extract_data:按 outline 模式抽出标题。
    let t = Instant::now();
    let extracted = call(
        &app,
        "extract_data",
        json!({ "modes": ["outline"] }),
    )
    .await?;
    step(&mut steps, "extended: extract_data outline", t, &extracted);
    if extracted.get("ok").and_then(Value::as_bool) != Some(true)
        || !extracted.to_string().contains("IHUI Desktop Browser Selftest")
    {
        return Err(format!("extract_data 未抽到标题大纲: {extracted}"));
    }

    // 8) page_markdown:全文转 Markdown。
    let t = Instant::now();
    let md = call(&app, "page_markdown", json!({ "mode": "full" })).await?;
    step(&mut steps, "extended: page_markdown", t, &md);
    if md.get("ok").and_then(Value::as_bool) != Some(true)
        || !md.to_string().contains("自检文本内容")
    {
        return Err(format!("page_markdown 未包含页面正文: {md}"));
    }

    // 9) wait_for:等文本出现 + 等网络空闲。
    let t = Instant::now();
    let waited_text = call(
        &app,
        "wait_for",
        json!({ "text": "底部锚点", "waitMs": 4000 }),
    )
    .await?;
    step(&mut steps, "extended: wait_for text", t, &waited_text);
    if waited_text.get("matched").and_then(Value::as_bool) != Some(true) {
        return Err(format!("wait_for 文本未匹配: {waited_text}"));
    }
    let t = Instant::now();
    let waited_idle = call(
        &app,
        "wait_for",
        json!({ "networkIdle": true, "quietMs": 300, "waitMs": 8000 }),
    )
    .await?;
    step(&mut steps, "extended: wait_for networkIdle", t, &waited_idle);
    if waited_idle.get("matched").and_then(Value::as_bool) != Some(true) {
        return Err(format!("wait_for networkIdle 未匹配: {waited_idle}"));
    }

    // 10) 网络与日志观测:click 发 fetch → console_messages / network_requests /
    //     network_har / wait_for_response 四路都能对上这次请求。
    let t = Instant::now();
    let fetch_clicked = call(&app, "click", json!({ "selector": "#fetchBtn" })).await?;
    step(&mut steps, "extended: click #fetchBtn", t, &fetch_clicked);
    tokio::time::sleep(Duration::from_millis(700)).await;
    let net_text = eval_page(&app, "document.getElementById('netOut').textContent").await?;
    if !net_text.as_str().unwrap_or("").contains("selftest-ping") {
        return Err(format!("fetch 未完成: {net_text}"));
    }

    let t = Instant::now();
    let console_msgs = call(&app, "console_messages", json!({ "limit": 100 })).await?;
    step(&mut steps, "extended: console_messages", t, &console_msgs);
    if console_msgs.get("ok").and_then(Value::as_bool) != Some(true)
        || !console_msgs.to_string().contains("自检控制台日志")
    {
        return Err(format!("console_messages 未捕获页面日志: {console_msgs}"));
    }

    let t = Instant::now();
    let net_reqs = call(
        &app,
        "network_requests",
        json!({ "filter": "/api/ping", "limit": 20 }),
    )
    .await?;
    step(&mut steps, "extended: network_requests", t, &net_reqs);
    if net_reqs.get("ok").and_then(Value::as_bool) != Some(true)
        || !net_reqs.to_string().contains("/api/ping")
    {
        return Err(format!("network_requests 未记录 /api/ping: {net_reqs}"));
    }

    let har_path = std::env::temp_dir().join(format!(
        "ihui-browser-selftest-{}.har",
        std::process::id()
    ));
    let har_path_text = har_path.to_string_lossy().to_string();
    let t = Instant::now();
    let har = call(
        &app,
        "network_har",
        json!({ "saveTo": har_path_text, "includeBodies": true }),
    )
    .await?;
    step(&mut steps, "extended: network_har", t, &har);
    let har_text = std::fs::read_to_string(&har_path).unwrap_or_default();
    let _ = std::fs::remove_file(&har_path);
    if har.get("ok").and_then(Value::as_bool) != Some(true)
        || !har_text.contains("\"version\": \"1.2\"")
        || !har_text.contains("/api/ping")
    {
        return Err(format!("network_har 未写出 HAR 1.2: {har}"));
    }

    let t = Instant::now();
    let resp = call(
        &app,
        "wait_for_response",
        json!({ "urlContains": "/api/ping", "waitMs": 5000 }),
    )
    .await?;
    step(&mut steps, "extended: wait_for_response", t, &resp);
    if resp.get("matched").and_then(Value::as_bool) != Some(true) {
        return Err(format!("wait_for_response 未匹配 /api/ping: {resp}"));
    }

    // 11) dialog:一次性 accept 策略 → alert 被页内弹窗引擎接受且不阻塞。
    let t = Instant::now();
    let dlg_set = call(&app, "dialog", json!({ "reset": true, "choice": "accept" })).await?;
    step(&mut steps, "extended: dialog setup", t, &dlg_set);
    let t = Instant::now();
    let alert_clicked = call(&app, "click", json!({ "selector": "#alertBtn" })).await?;
    step(&mut steps, "extended: click #alertBtn", t, &alert_clicked);
    tokio::time::sleep(Duration::from_millis(200)).await;
    // 第一次 dialog 调用把页内事件收回宿主,第二次才读到刚发生的那条。
    let _ = call(&app, "dialog", json!({})).await?;
    let dlg_after = call(&app, "dialog", json!({})).await?;
    step(&mut steps, "extended: dialog log", t, &dlg_after);
    let dlg_text = dlg_after.to_string();
    if dlg_after.get("ok").and_then(Value::as_bool) != Some(true)
        || !dlg_text.contains("自检弹窗")
        || !dlg_text.contains("accepted")
    {
        return Err(format!("dialog 未记录 alert 被接受: {dlg_after}"));
    }
    let _ = call(
        &app,
        "dialog",
        json!({ "reset": true, "defaultChoice": "dismiss" }),
    )
    .await?;

    // 12) storage:localStorage 写入 → 读回。
    let t = Instant::now();
    let st_set = call(
        &app,
        "storage",
        json!({ "area": "local", "operation": "set", "key": "selftest-key", "value": "selftest-value" }),
    )
    .await?;
    step(&mut steps, "extended: storage set", t, &st_set);
    let t = Instant::now();
    let st_get = call(
        &app,
        "storage",
        json!({ "area": "local", "operation": "get", "key": "selftest-key" }),
    )
    .await?;
    step(&mut steps, "extended: storage get", t, &st_get);
    if st_set.get("ok").and_then(Value::as_bool) != Some(true)
        || st_get.get("ok").and_then(Value::as_bool) != Some(true)
        || !st_get.to_string().contains("selftest-value")
    {
        return Err(format!("storage set/get 未往返: {st_set} / {st_get}"));
    }

    // 13) selection:选中整块文字(非输入框用元素范围选择) → 读回选区。
    let t = Instant::now();
    let sel_sel = call(
        &app,
        "selection",
        json!({ "operation": "select", "selector": "#textBox" }),
    )
    .await?;
    step(&mut steps, "extended: selection select", t, &sel_sel);
    let sel_read = call(&app, "selection", json!({ "operation": "read" })).await?;
    step(&mut steps, "extended: selection read", t, &sel_read);
    if sel_sel.get("ok").and_then(Value::as_bool) != Some(true)
        || sel_read.get("ok").and_then(Value::as_bool) != Some(true)
        || !sel_read.to_string().contains("自检")
    {
        return Err(format!("selection select/read 未生效: {sel_sel} / {sel_read}"));
    }

    // 14) highlight:页面标注 → 列表可查 → 清空。
    let t = Instant::now();
    let hl_show = call(
        &app,
        "highlight",
        json!({ "operation": "show", "selector": "#textBox", "annotation": "自检标注" }),
    )
    .await?;
    step(&mut steps, "extended: highlight show", t, &hl_show);
    let hl_list = call(&app, "highlight", json!({ "operation": "list" })).await?;
    step(&mut steps, "extended: highlight list", t, &hl_list);
    let hl_clear = call(&app, "highlight", json!({ "operation": "clear" })).await?;
    if hl_show.get("ok").and_then(Value::as_bool) != Some(true)
        || !hl_list.to_string().contains("自检标注")
        || hl_clear.get("ok").and_then(Value::as_bool) != Some(true)
    {
        return Err(format!(
            "highlight show/list/clear 未闭环: {hl_show} / {hl_list} / {hl_clear}"
        ));
    }

    // 15) inspect / audit:元素样式体检 + 整页质量体检。
    let t = Instant::now();
    let inspected = call(
        &app,
        "inspect",
        json!({ "selector": "#textBox", "props": ["color", "fontSize", "display"] }),
    )
    .await?;
    step(&mut steps, "extended: inspect", t, &inspected);
    let inspected_text = inspected.to_string();
    if inspected.get("ok").and_then(Value::as_bool) != Some(true)
        || !inspected_text.contains("font-size")
    {
        return Err(format!("inspect 未返回样式属性: {inspected}"));
    }
    let t = Instant::now();
    let audited = call(&app, "audit", json!({})).await?;
    step(&mut steps, "extended: audit", t, &audited);
    if audited.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("audit 失败: {audited}"));
    }

    // 16) frames:能同时列出同源与跨域 iframe,并能用 frameId 在跨域 iframe 里点按钮。
    let t = Instant::now();
    let frames1 = call(&app, "frames", json!({})).await?;
    step(&mut steps, "extended: frames", t, &frames1);
    let cross_count = frames1
        .get("crossOriginCount")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    if frames1.get("ok").and_then(Value::as_bool) != Some(true) || cross_count < 1 {
        return Err(format!("frames 未识别跨域 iframe: {frames1}"));
    }
    let cross_fid = frames1
        .get("frames")
        .and_then(Value::as_array)
        .and_then(|arr| {
            arr.iter()
                .find(|f| f.get("crossOrigin").and_then(Value::as_bool) == Some(true))
        })
        .and_then(|f| f.get("frameId").and_then(Value::as_str))
        .map(str::to_string)
        .ok_or_else(|| format!("frames 里没有 crossOrigin=true 的项: {frames1}"))?;
    let same_fid = frames1
        .get("frames")
        .and_then(Value::as_array)
        .and_then(|arr| {
            arr.iter().find(|f| {
                f.get("crossOrigin").and_then(Value::as_bool) == Some(false)
                    && f.get("url")
                        .and_then(Value::as_str)
                        .map(|u| u.contains("/frame.html"))
                        .unwrap_or(false)
            })
        })
        .and_then(|f| f.get("frameId").and_then(Value::as_str))
        .map(str::to_string);
    if let Some(same) = same_fid {
        let t = Instant::now();
        let same_click = call(
            &app,
            "click",
            json!({ "selector": "#frameBtn", "frameId": same }),
        )
        .await?;
        step(&mut steps, "extended: click in same-origin frame", t, &same_click);
        if same_click.get("ok").and_then(Value::as_bool) != Some(true) {
            return Err(format!("同源 iframe 点击失败: {same_click}"));
        }
    }
    let t = Instant::now();
    let cross_click = call(
        &app,
        "click",
        json!({ "selector": "#crossBtn", "frameId": cross_fid }),
    )
    .await?;
    step(&mut steps, "extended: click in cross-origin frame", t, &cross_click);
    if cross_click.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("跨域 iframe 点击失败: {cross_click}"));
    }
    let mut cross_title_ok = false;
    for _ in 0..12 {
        tokio::time::sleep(Duration::from_millis(200)).await;
        let frames2 = call(&app, "frames", json!({})).await?;
        cross_title_ok = frames2
            .get("frames")
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter()
                    .any(|f| f.get("title").and_then(Value::as_str) == Some("跨域已点击"))
            })
            .unwrap_or(false);
        if cross_title_ok {
            break;
        }
    }
    steps.push(json!({
        "step": "extended: cross-origin frame title",
        "ms": t.elapsed().as_millis() as u64,
        "ok": cross_title_ok,
        "result": { "title": if cross_title_ok { "跨域已点击" } else { "未变化" } },
    }));
    if !cross_title_ok {
        return Err("跨域 iframe 点击后标题未变为「跨域已点击」".to_string());
    }

    // 16b) 跨域 iframe 内 networkIdle 等待 + 顶层聚合各框架网络空闲(2026-12-27)。
    let t = Instant::now();
    let xnet_clicked = call(
        &app,
        "click",
        json!({ "selector": "#xnetBtn", "frameId": cross_fid }),
    )
    .await?;
    step(&mut steps, "extended: click #xnetBtn in cross-origin frame", t, &xnet_clicked);
    if xnet_clicked.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("跨域 iframe 内点击 #xnetBtn 失败: {xnet_clicked}"));
    }
    let t = Instant::now();
    let frame_idle = call(
        &app,
        "wait_for",
        json!({ "frameId": cross_fid, "networkIdle": true, "quietMs": 300, "waitMs": 5000 }),
    )
    .await?;
    step(&mut steps, "extended: wait_for networkIdle in cross-origin frame", t, &frame_idle);
    if frame_idle.get("ok").and_then(Value::as_bool) != Some(true)
        || frame_idle.get("matched").and_then(Value::as_bool) != Some(true)
    {
        return Err(format!("跨域 iframe 内 networkIdle 等待失败: {frame_idle}"));
    }
    let t = Instant::now();
    let top_idle = call(
        &app,
        "wait_for",
        json!({ "networkIdle": true, "quietMs": 300, "waitMs": 6000 }),
    )
    .await?;
    step(&mut steps, "extended: wait_for top networkIdle with frames", t, &top_idle);
    let frames_idle_ok = top_idle
        .get("framesNetworkIdle")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter().any(|f| {
                f.get("frameId").and_then(Value::as_str) == Some(cross_fid.as_str())
                    && f.get("matched").and_then(Value::as_bool) == Some(true)
            })
        })
        .unwrap_or(false);
    if top_idle.get("ok").and_then(Value::as_bool) != Some(true) || !frames_idle_ok {
        return Err(format!("顶层 networkIdle 未聚合跨域框架空闲状态: {top_idle}"));
    }

    // 17) drag:CDP 真实拖拽 → 页面 drop 事件生效。
    let t = Instant::now();
    let dragged = call(
        &app,
        "drag",
        json!({ "fromSelector": "#drag", "toSelector": "#drop", "steps": 12 }),
    )
    .await?;
    step(&mut steps, "extended: drag", t, &dragged);
    tokio::time::sleep(Duration::from_millis(250)).await;
    let drag_text = eval_page(&app, "document.getElementById('dragOut').textContent").await?;
    if dragged.get("ok").and_then(Value::as_bool) != Some(true) || drag_text.as_str() != Some("已拖拽") {
        return Err(format!("drag 未触发 drop: {dragged} / {drag_text}"));
    }

    // 18) upload_file:临时文件写入文件选择框并触发 change。
    let up_path = std::env::temp_dir().join(format!(
        "ihui-browser-selftest-upload-{}.txt",
        std::process::id()
    ));
    std::fs::write(&up_path, "自检上传文件内容").map_err(|e| format!("写上传夹具失败: {e}"))?;
    let t = Instant::now();
    let uploaded = call(
        &app,
        "upload_file",
        json!({
            "selector": "#file",
            "files": [up_path.to_string_lossy().to_string()]
        }),
    )
    .await?;
    step(&mut steps, "extended: upload_file", t, &uploaded);
    tokio::time::sleep(Duration::from_millis(150)).await;
    let file_text = eval_page(&app, "document.getElementById('fileOut').textContent").await?;
    let _ = std::fs::remove_file(&up_path);
    if uploaded.get("ok").and_then(Value::as_bool) != Some(true) || file_text.as_str() != Some("已选择:1") {
        return Err(format!(
            "upload_file 未写入文件选择框: {uploaded} / {file_text}"
        ));
    }

    // 19) 跨框架拖拽:主页面 #drag → 跨域 iframe 内 #xdrop(2026-12-27)。
    let _ = call(&app, "scroll", json!({ "direction": "up", "amount": 4000 })).await?;
    let t = Instant::now();
    let cross_dragged = call(
        &app,
        "drag",
        json!({
            "fromSelector": "#drag",
            "toSelector": "#xdrop",
            "toFrameId": cross_fid,
            "steps": 14
        }),
    )
    .await?;
    step(&mut steps, "extended: cross-frame drag", t, &cross_dragged);
    let mut cross_title_ok = false;
    for _ in 0..12 {
        tokio::time::sleep(Duration::from_millis(200)).await;
        let frames3 = call(&app, "frames", json!({})).await?;
        cross_title_ok = frames3
            .get("frames")
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter().any(|f| {
                    f.get("frameId").and_then(Value::as_str) == Some(cross_fid.as_str())
                        && f.get("title").and_then(Value::as_str) == Some("跨域已拖拽")
                })
            })
            .unwrap_or(false);
        if cross_title_ok {
            break;
        }
    }
    let cross_xout = call(
        &app,
        "extract_dom",
        json!({
            "frameId": cross_fid,
            "selector": "#xout",
            "attributes": ["text"],
            "maxNodes": 2
        }),
    )
    .await
    .unwrap_or(Value::Null);
    let cross_xout_text = cross_xout
        .pointer("/nodes/0/text")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let cross_trusted = cross_dragged.get("trustedDrop").and_then(Value::as_bool) == Some(true)
        && cross_xout_text.contains("trusted");
    let cross_drag_ok = cross_title_ok && cross_trusted;
    steps.push(json!({
        "step": "extended: cross-frame drag effect",
        "ms": t.elapsed().as_millis() as u64,
        "ok": cross_drag_ok,
        "result": {
            "title": if cross_title_ok { "跨域已拖拽" } else { "未变化" },
            "xout": cross_xout_text,
            "trustedDrop": cross_dragged.get("trustedDrop").cloned().unwrap_or(Value::Null),
            "method": cross_dragged.get("trustedDropMethod").cloned().unwrap_or(Value::Null),
        },
    }));
    if cross_dragged.get("ok").and_then(Value::as_bool) != Some(true) || !cross_drag_ok {
        return Err(format!(
            "跨框架拖拽未在跨域 iframe 内触发可信 drop(title_ok={cross_title_ok} xout={cross_xout_text}): {cross_dragged}"
        ));
    }

    // 19b) 跨域 iframe 整页截图(2026-12-27 P4):分块滚动抓取并拼接,校验确实覆盖到 iframe 底部内容。
    let t = Instant::now();
    let frame_full = call(
        &app,
        "screenshot",
        json!({ "frameId": cross_fid, "fullPage": true }),
    )
    .await?;
    let mut frame_full_ok = frame_full.get("ok").and_then(Value::as_bool) == Some(true)
        && frame_full.get("fullPage").and_then(Value::as_bool) == Some(true)
        && frame_full.get("truncated").and_then(Value::as_bool) == Some(false)
        && frame_full.get("frameId").and_then(Value::as_str) == Some(cross_fid.as_str())
        && frame_full.get("source").and_then(Value::as_str) == Some("cdp-frame-tiles");
    let ff_w = frame_full.get("width").and_then(Value::as_u64).unwrap_or(0);
    let ff_h = frame_full.get("height").and_then(Value::as_u64).unwrap_or(0);
    let ff_pw = frame_full.get("pixelWidth").and_then(Value::as_u64).unwrap_or(0);
    let ff_ph = frame_full.get("pixelHeight").and_then(Value::as_u64).unwrap_or(0);
    let ff_content_h = frame_full
        .pointer("/frameContent/height")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let ff_viewport_h = frame_full
        .pointer("/frameContent/viewportHeight")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let ff_tiles = frame_full
        .pointer("/tiles/count")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let mut bottom_px = json!([]);
    let mut last_px = json!([]);
    let mut png_dims = json!([0, 0]);
    if frame_full_ok {
        use image::GenericImageView as _;
        let b64 = frame_full
            .get("screenshot")
            .and_then(Value::as_str)
            .unwrap_or("");
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(b64)
            .map_err(|e| format!("跨域框架整页截图 base64 解码失败: {e}"))?;
        let img = image::load_from_memory(&bytes)
            .map_err(|e| format!("跨域框架整页截图 PNG 解析失败: {e}"))?;
        let (pw, ph) = img.dimensions();
        png_dims = json!([pw, ph]);
        if pw > 0 && ph > 0 {
            // 取靠近底部的横中位(#dfd 区块在 body 8px 边距以内,避开边距与边缘)。
            let sample_x = (pw / 2).min(pw - 1);
            let sample_y = ((ph as f64 * 0.9) as u32).min(ph - 1);
            let px = img.get_pixel(sample_x, sample_y).0;
            bottom_px = json!([px[0], px[1], px[2], px[3]]);
            // 右下角必须不透明:拼接画布漏行/漏列会留下透明像素(alpha=0)。
            let last = img.get_pixel(pw - 1, ph - 1).0;
            last_px = json!([last[0], last[1], last[2], last[3]]);
            // 底部区块 #dfd ≈ (221,255,221):绿色通道明显高于红/蓝,证明拼接图真的到了底部。
            let bottom_green = px[1] >= 245
                && (px[1] as i32) > (px[0] as i32) + 20
                && (px[1] as i32) > (px[2] as i32) + 20;
            frame_full_ok = frame_full_ok
                && ff_h >= ff_viewport_h + 100
                && ff_content_h == ff_h
                && pw as u64 == ff_pw
                && ph as u64 == ff_ph
                && ff_tiles >= 2
                && bottom_green
                && last[3] > 0;
        } else {
            frame_full_ok = false;
        }
    }
    steps.push(json!({
        "step": "extended: cross-origin frame fullPage screenshot",
        "ms": t.elapsed().as_millis() as u64,
        "ok": frame_full_ok,
        "result": {
            "width": ff_w,
            "height": ff_h,
            "pixelWidth": ff_pw,
            "pixelHeight": ff_ph,
            "pngDims": png_dims,
            "contentHeight": ff_content_h,
            "viewportHeight": ff_viewport_h,
            "tileCount": ff_tiles,
            "columns": frame_full.pointer("/tiles/columns").cloned().unwrap_or(Value::Null),
            "rows": frame_full.pointer("/tiles/rows").cloned().unwrap_or(Value::Null),
            "bottomPixel": bottom_px,
            "lastPixel": last_px,
            "screenshotBase64Length": frame_full.get("screenshot").and_then(Value::as_str).map(|s| s.len()).unwrap_or(0),
            "source": frame_full.get("source").cloned().unwrap_or(Value::Null),
            "frameUrl": frame_full.get("frameUrl").cloned().unwrap_or(Value::Null),
            "frameOffset": frame_full.get("frameOffset").cloned().unwrap_or(Value::Null),
            "truncated": frame_full.get("truncated").cloned().unwrap_or(Value::Null),
        },
    }));
    if !frame_full_ok {
        let mut brief = frame_full.clone();
        if let Some(obj) = brief.as_object_mut() {
            obj.insert(
                "screenshot".to_string(),
                json!(format!("<{} chars>", obj.get("screenshot").and_then(Value::as_str).map(|s| s.len()).unwrap_or(0))),
            );
        }
        return Err(format!("跨域 iframe fullPage 整页截图失败: {brief}"));
    }

    // 20) 页面环境模拟(emulate):设备视口/深浅色/减弱动效/时区/语言 → 页面真实读到 → 恢复原样。
    let base_probe = eval_page(
        &app,
        "(function(){return {w:innerWidth,dark:matchMedia('(prefers-color-scheme: dark)').matches,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,lang:navigator.language,langs:(navigator.languages||[]).join(','),intl:Intl.DateTimeFormat().resolvedOptions().locale};})()",
    )
    .await?;
    let base_langs = base_probe
        .get("langs")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let base_intl = base_probe
        .get("intl")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let base_width = base_probe.get("w").and_then(Value::as_f64).unwrap_or(0.0);
    let base_tz = base_probe
        .get("tz")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let t = Instant::now();
    let emu_set = call(
        &app,
        "emulate",
        json!({
            "operation": "set",
            "viewport": { "width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": true },
            "colorScheme": "dark",
            "reducedMotion": "reduce",
            "timezone": "Asia/Tokyo",
            "locale": "ja-JP",
            "geolocation": { "latitude": 35.68, "longitude": 139.76, "accuracy": 20 }
        }),
    )
    .await?;
    step(&mut steps, "extended: emulate set", t, &emu_set);
    let emu_probe = eval_page(
        &app,
        "(function(){return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,dark:matchMedia('(prefers-color-scheme: dark)').matches,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,lang:navigator.language,langs:(navigator.languages||[]).join(','),intl:Intl.DateTimeFormat().resolvedOptions().locale};})()",
    )
    .await?;
    let emu_get = call(&app, "emulate", json!({ "operation": "get" })).await?;
    let mut emu_ok = emu_set.get("ok").and_then(Value::as_bool) == Some(true)
        && emu_probe.get("w").and_then(Value::as_i64) == Some(390)
        && emu_probe.get("h").and_then(Value::as_i64) == Some(844)
        && emu_probe
            .get("dpr")
            .and_then(Value::as_f64)
            .map(|v| (v - 2.0).abs() < 0.01)
            .unwrap_or(false)
        && emu_probe.get("dark").and_then(Value::as_bool) == Some(true)
        && emu_probe.get("reduced").and_then(Value::as_bool) == Some(true)
        && emu_probe.get("tz").and_then(Value::as_str) == Some("Asia/Tokyo")
        && emu_probe
            .get("lang")
            .and_then(Value::as_str)
            .map(|s| s.to_ascii_lowercase().starts_with("ja"))
            .unwrap_or(false)
        && emu_probe
            .get("langs")
            .and_then(Value::as_str)
            .map(|s| s.to_ascii_lowercase().starts_with("ja"))
            .unwrap_or(false)
        && emu_probe
            .get("intl")
            .and_then(Value::as_str)
            .map(|s| s.to_ascii_lowercase().starts_with("ja"))
            .unwrap_or(false)
        && emu_get
            .get("emulation")
            .and_then(|e| e.get("viewport"))
            .and_then(|v| v.get("width"))
            .and_then(Value::as_i64)
            == Some(390);
    steps.push(json!({
        "step": "extended: emulate probe",
        "ms": t.elapsed().as_millis() as u64,
        "ok": emu_ok,
        "result": { "probe": emu_probe, "get": emu_get },
    }));
    if !emu_ok {
        return Err(format!(
            "emulate 未在页面真实生效(视口/深色/减弱动效/时区/语言): set={emu_set} probe={emu_probe} get={emu_get}"
        ));
    }
    let t = Instant::now();
    let emu_reset = call(&app, "emulate", json!({ "operation": "reset" })).await?;
    step(&mut steps, "extended: emulate reset", t, &emu_reset);
    let after_probe = eval_page(
        &app,
        "(function(){return {w:innerWidth,dark:matchMedia('(prefers-color-scheme: dark)').matches,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,lang:navigator.language,langs:(navigator.languages||[]).join(','),intl:Intl.DateTimeFormat().resolvedOptions().locale};})()",
    )
    .await?;
    let reset_ok = emu_reset.get("ok").and_then(Value::as_bool) == Some(true)
        && after_probe.get("w").and_then(Value::as_f64) == Some(base_width)
        && after_probe.get("dark").and_then(Value::as_bool)
            == base_probe.get("dark").and_then(Value::as_bool)
        && after_probe.get("tz").and_then(Value::as_str) == Some(base_tz.as_str())
        && after_probe.get("lang").and_then(Value::as_str)
            == base_probe.get("lang").and_then(Value::as_str)
        && after_probe.get("langs").and_then(Value::as_str) == Some(base_langs.as_str())
        && after_probe.get("intl").and_then(Value::as_str) == Some(base_intl.as_str());
    steps.push(json!({
        "step": "extended: emulate reset effect",
        "ms": t.elapsed().as_millis() as u64,
        "ok": reset_ok,
        "result": { "base": base_probe, "after": after_probe },
    }));
    if !reset_ok {
        return Err(format!(
            "emulate reset 未恢复页面原始环境: base={base_probe} after={after_probe} reset={emu_reset}"
        ));
    }

    // 21) 下载等待(wait_for_download):真实点击附件链接 → 接管落盘 → 等到 completed 且文件存在。
    let dl_name = format!(
        "selftest-download-{}.txt",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0)
    );
    let link_script = format!(
        "(function(){{var a=document.getElementById('dlLink');if(!a)return '';a.setAttribute('href','/download/{dl_name}');a.setAttribute('download','{dl_name}');return a.getAttribute('href');}})()"
    );
    let link_href = eval_page(&app, &link_script).await?;
    if link_href.as_str() != Some(format!("/download/{dl_name}").as_str()) {
        return Err(format!("下载链接未设置成功: {link_href}"));
    }
    let _ = call(&app, "click", json!({ "selector": "#dlLink" })).await;
    let t = Instant::now();
    let waited_dl = call(
        &app,
        "wait_for_download",
        json!({
            "fileNameContains": dl_name,
            "state": "completed",
            "timeoutMs": 15000
        }),
    )
    .await?;
    step(&mut steps, "extended: wait_for_download", t, &waited_dl);
    let dl = waited_dl.get("download").cloned().unwrap_or(Value::Null);
    let dl_path = dl
        .get("path")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let dl_ok = waited_dl.get("ok").and_then(Value::as_bool) == Some(true)
        && dl.get("fileName").and_then(Value::as_str) == Some(dl_name.as_str())
        && dl.get("state").and_then(Value::as_str) == Some("completed")
        && dl.get("fileExists").and_then(Value::as_bool) == Some(true);
    let _ = std::fs::remove_file(&dl_path);
    if !dl_ok {
        return Err(format!("wait_for_download 未等到落盘完成: {waited_dl}"));
    }

    // ===================== P6: 剩余动作真机覆盖 =====================
    // 说明: 2026-12-27 收口。P5 之后仍有一批已实现动作从未进入真机自检;这里逐项
    // 在真实 WebView2 + 独立 selftest profile 中执行并回读页面/磁盘结果,发现回归即红。
    // 整段用 Box::pin 把状态机放到堆上:展开后的 async 状态机很大,直接嵌在 run 的栈上
    // 会让 tokio worker 栈溢出(2026-12-27 首次运行实测)。
    let p6_stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let p6_dir = std::env::temp_dir().join(format!("ihui-selftest-p6-{p6_stamp}"));
    std::fs::create_dir_all(&p6_dir).map_err(|e| format!("创建 P6 临时目录失败: {e}"))?;
    let p6_origin = url.trim_end_matches('/').to_string();
    let p6_path = |name: &str| p6_dir.join(name).to_string_lossy().to_string();

    // 控制/导航/书签历史等只读与轻量管理动作。
    Box::pin(async {

    // 22) control / history:控制态只读探测与动作时间线。
    let t = Instant::now();
    let ctl = call(&app, "control", json!({})).await?;
    step(&mut steps, "p6: control", t, &ctl);
    if ctl.get("ok").and_then(Value::as_bool) != Some(true)
        || ctl.get("control").map(Value::is_object) != Some(true)
    {
        return Err(format!("control 未返回控制态对象: {ctl}"));
    }

    let t = Instant::now();
    let hist = call(&app, "history", json!({ "limit": 30 })).await?;
    step(&mut steps, "p6: history", t, &hist);
    let hist_len = hist
        .get("actions")
        .and_then(Value::as_array)
        .map(|a| a.len())
        .unwrap_or(0);
    let hist_has_click = hist
        .get("actions")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .any(|a| a.get("action").and_then(Value::as_str) == Some("click"))
        })
        .unwrap_or(false);
    if hist.get("ok").and_then(Value::as_bool) != Some(true) || hist_len == 0 || !hist_has_click {
        return Err(format!(
            "history 未包含近期动作时间线(长度 {hist_len},含 click={hist_has_click}): {hist}"
        ));
    }

    // 23) containers:列表 + 新建/改名/删除隔离容器(不切默认容器,不动主浏览器 profile)。
    let t = Instant::now();
    let c_list = call(&app, "containers", json!({ "operation": "list" })).await?;
    step(&mut steps, "p6: containers list", t, &c_list);
    let c_list_ok = c_list.get("ok").and_then(Value::as_bool) == Some(true)
        && c_list
            .pointer("/data/containers")
            .and_then(Value::as_array)
            .map(|a| !a.is_empty())
            .unwrap_or(false)
        && c_list
            .pointer("/data/active")
            .and_then(Value::as_str)
            .map(|s| !s.is_empty())
            .unwrap_or(false);
    if !c_list_ok {
        return Err(format!("containers list 返回异常: {c_list}"));
    }
    let c_name = format!("P6自检容器-{p6_stamp}");
    let c_new_name = format!("P6自检容器改-{p6_stamp}");
    let t = Instant::now();
    let c_created = call(
        &app,
        "containers",
        json!({ "operation": "create", "name": c_name }),
    )
    .await?;
    step(&mut steps, "p6: containers create", t, &c_created);
    let c_id = c_created
        .pointer("/data/containers")
        .and_then(Value::as_array)
        .and_then(|arr| {
            arr.iter()
                .find(|c| c.get("name").and_then(Value::as_str) == Some(c_name.as_str()))
                .and_then(|c| c.get("id"))
                .and_then(Value::as_str)
        })
        .unwrap_or("")
        .to_string();
    if c_id.is_empty() {
        return Err(format!("containers create 未生成容器 {c_name}: {c_created}"));
    }
    let t = Instant::now();
    let c_renamed = call(
        &app,
        "containers",
        json!({ "operation": "rename", "id": c_id, "name": c_new_name }),
    )
    .await?;
    step(&mut steps, "p6: containers rename", t, &c_renamed);
    let rename_ok = c_renamed
        .pointer("/data/containers")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter().any(|c| {
                c.get("id").and_then(Value::as_str) == Some(c_id.as_str())
                    && c.get("name").and_then(Value::as_str) == Some(c_new_name.as_str())
            })
        })
        .unwrap_or(false);
    if !rename_ok {
        return Err(format!("containers rename 未生效: {c_renamed}"));
    }
    let t = Instant::now();
    let c_deleted = call(
        &app,
        "containers",
        json!({ "operation": "delete", "id": c_id }),
    )
    .await?;
    step(&mut steps, "p6: containers delete", t, &c_deleted);
    let deleted_still_there = c_deleted
        .pointer("/data/containers")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().any(|c| c.get("id").and_then(Value::as_str) == Some(c_id.as_str())))
        .unwrap_or(true);
    if c_deleted.get("ok").and_then(Value::as_bool) != Some(true) || deleted_still_there {
        return Err(format!("containers delete 未移除容器: {c_deleted}"));
    }

    // 24) back / forward:真实 history 后退前进,以页面路径 + 就绪态回读。
    let second_path = "/__p6_second";
    let nav2_script = format!(
        "(function(){{location.href='{p6_origin}{second_path}';return {{ok:true,navigating:true}};}})()"
    );
    let t = Instant::now();
    let nav2 = eval_page(&app, &nav2_script).await?;
    step(&mut steps, "p6: history entry navigate", t, &nav2);
    let at_second = wait_selftest_page_at(&app, second_path, 40).await;
    if !at_second {
        return Err(format!(
            "P6 第二历史页未加载就绪: {}",
            eval_page(&app, "location.href").await.unwrap_or(Value::Null)
        ));
    }
    let t = Instant::now();
    let back_res = call(&app, "back", json!({})).await?;
    step(&mut steps, "p6: back", t, &back_res);
    let back_ok = wait_selftest_page_at(&app, "/", 40).await;
    if back_res.get("ok").and_then(Value::as_bool) != Some(true) || !back_ok {
        return Err(format!("back 未回到首页路径: {back_res}"));
    }
    let t = Instant::now();
    let fwd_res = call(&app, "forward", json!({})).await?;
    step(&mut steps, "p6: forward", t, &fwd_res);
    let fwd_ok = wait_selftest_page_at(&app, second_path, 40).await;
    if fwd_res.get("ok").and_then(Value::as_bool) != Some(true) || !fwd_ok {
        return Err(format!("forward 未前进到第二历史页: {fwd_res}"));
    }
    let t = Instant::now();
    let back_again = call(&app, "back", json!({})).await?;
    step(&mut steps, "p6: back again", t, &back_again);
    let back_again_ok = wait_selftest_page_at(&app, "/", 40).await;
    if back_again.get("ok").and_then(Value::as_bool) != Some(true) || !back_again_ok {
        return Err(format!("第二次 back 未回到首页路径: {back_again}"));
    }

    Ok::<(), String>(())
    })
    .await?;

    Box::pin(async {
    // 25) library:书签增改查导出/移除/导入与历史列表。
    let bm_title = format!("P6自检书签-{p6_stamp}");
    let bm_title2 = format!("P6自检书签改-{p6_stamp}");
    let bm_url = format!("{p6_origin}/?p6bookmark={p6_stamp}");
    let t = Instant::now();
    let bm_added = call(
        &app,
        "library",
        json!({
            "collection": "bookmarks",
            "operation": "add",
            "url": bm_url,
            "title": bm_title,
        }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark add", t, &bm_added);
    let bm_id = bm_added
        .pointer("/bookmark/id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if bm_id.is_empty() {
        return Err(format!("library bookmark add 未返回 id: {bm_added}"));
    }
    let t = Instant::now();
    let bm_updated = call(
        &app,
        "library",
        json!({
            "collection": "bookmarks",
            "operation": "update",
            "id": bm_id,
            "title": bm_title2,
            "url": bm_url,
        }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark update", t, &bm_updated);
    let t = Instant::now();
    let bm_list = call(
        &app,
        "library",
        json!({
            "collection": "bookmarks",
            "operation": "list",
            "query": bm_title2,
            "limit": 20,
        }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark list", t, &bm_list);
    let bm_list_ok = bm_list
        .get("items")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter().any(|b| {
                b.get("id").and_then(Value::as_str) == Some(bm_id.as_str())
                    && b.get("title").and_then(Value::as_str) == Some(bm_title2.as_str())
            })
        })
        .unwrap_or(false);
    if bm_updated.get("ok").and_then(Value::as_bool) != Some(true) || !bm_list_ok {
        return Err(format!("library bookmark update/list 未体现改名: {bm_updated} / {bm_list}"));
    }
    let bm_export_path = p6_path("bookmarks.html");
    let t = Instant::now();
    let bm_exported = call(
        &app,
        "library",
        json!({
            "collection": "bookmarks",
            "operation": "export",
            "path": bm_export_path,
        }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark export", t, &bm_exported);
    let bm_export_text = std::fs::read_to_string(&bm_export_path).unwrap_or_default();
    if bm_exported.get("ok").and_then(Value::as_bool) != Some(true)
        || !bm_export_text.contains(&bm_title2)
    {
        return Err(format!("library bookmark export 文件缺少测试书签: {bm_exported}"));
    }
    let t = Instant::now();
    let bm_removed = call(
        &app,
        "library",
        json!({ "collection": "bookmarks", "operation": "remove", "id": bm_id }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark remove", t, &bm_removed);
    let t = Instant::now();
    let bm_imported = call(
        &app,
        "library",
        json!({
            "collection": "bookmarks",
            "operation": "import",
            "path": bm_export_path,
        }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark import", t, &bm_imported);
    let t = Instant::now();
    let bm_after_import = call(
        &app,
        "library",
        json!({
            "collection": "bookmarks",
            "operation": "list",
            "query": bm_title2,
            "limit": 20,
        }),
    )
    .await?;
    step(&mut steps, "p6: library bookmark after import", t, &bm_after_import);
    let imported_id = bm_after_import
        .get("items")
        .and_then(Value::as_array)
        .and_then(|arr| {
            arr.iter()
                .find(|b| b.get("title").and_then(Value::as_str) == Some(bm_title2.as_str()))
                .and_then(|b| b.get("id"))
                .and_then(Value::as_str)
        })
        .unwrap_or("")
        .to_string();
    if bm_removed.get("ok").and_then(Value::as_bool) != Some(true)
        || bm_imported.get("ok").and_then(Value::as_bool) != Some(true)
        || imported_id.is_empty()
    {
        return Err(format!(
            "library bookmark remove/import 回读失败: removed={bm_removed} imported={bm_imported} list={bm_after_import}"
        ));
    }
    let _ = call(
        &app,
        "library",
        json!({ "collection": "bookmarks", "operation": "remove", "id": imported_id }),
    )
    .await;
    let t = Instant::now();
    let hist_list = call(
        &app,
        "library",
        json!({ "collection": "history", "operation": "list", "limit": 20 }),
    )
    .await?;
    step(&mut steps, "p6: library history list", t, &hist_list);
    if hist_list.get("ok").and_then(Value::as_bool) != Some(true)
        || hist_list.get("items").and_then(Value::as_array).is_none()
    {
        return Err(format!("library history list 返回异常: {hist_list}"));
    }

    // 26) request_rules:新增 mock 规则 → 页面 fetch 命中伪造响应 → 移除规则并核对计数复原。
    let rr_initial = call(&app, "request_rules", json!({ "operation": "list" })).await?;
    let rr_initial_count = rr_initial.get("count").and_then(Value::as_u64).unwrap_or(0);
    let rr_pattern = format!("*p6-mock-{p6_stamp}*");
    let rr_body = format!("P6MOCK:{p6_stamp}");
    let t = Instant::now();
    let rr_added = call(
        &app,
        "request_rules",
        json!({
            "operation": "add",
            "pattern": rr_pattern,
            "ruleAction": "mock",
            "status": 200,
            "contentType": "text/plain; charset=utf-8",
            "body": rr_body,
        }),
    )
    .await?;
    step(&mut steps, "p6: request_rules add mock", t, &rr_added);
    let rr_id = rr_added
        .pointer("/rule/id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if rr_id.is_empty() {
        return Err(format!("request_rules add 未返回规则 id: {rr_added}"));
    }
    let mock_fetch_script = format!(
        "(function(){{window.__p6rule='pending';fetch('/api/p6-mock-{p6_stamp}?t='+Date.now(),{{cache:'no-store'}}).then(function(r){{return r.text().then(function(t){{window.__p6rule='ok:'+r.status+':'+t;}});}}).catch(function(e){{window.__p6rule='err:'+String(e);}});return 'started';}})()"
    );
    let _ = eval_page(&app, &mock_fetch_script).await?;
    let mock_got = poll_page_string(&app, "String(window.__p6rule||'')", |s| {
        s != "pending" && !s.is_empty()
    })
    .await;
    let t = Instant::now();
    let mock_probe = json!({ "ok": mock_got == format!("ok:200:{rr_body}"), "meta": mock_got });
    steps.push(json!({
        "step": "p6: request_rules mock effect",
        "ms": t.elapsed().as_millis() as u64,
        "ok": mock_probe["ok"],
        "result": mock_probe,
    }));
    if mock_got != format!("ok:200:{rr_body}") {
        return Err(format!(
            "request_rules mock 未拦截页面请求: 期望 P6MOCK,实际 {mock_got}"
        ));
    }
    let t = Instant::now();
    let rr_removed = call(
        &app,
        "request_rules",
        json!({ "operation": "remove", "id": rr_id }),
    )
    .await?;
    step(&mut steps, "p6: request_rules remove", t, &rr_removed);
    let rr_final_count = rr_removed.get("count").and_then(Value::as_u64).unwrap_or(u64::MAX);
    if rr_removed.get("ok").and_then(Value::as_bool) != Some(true)
        || rr_final_count != rr_initial_count
    {
        return Err(format!(
            "request_rules remove 后计数未复原: 前 {rr_initial_count} 后 {rr_final_count}: {rr_removed}"
        ));
    }

    // 27) session:导出当前站 Cookie + localStorage/sessionStorage,清掉后导入还原。
    let sess_set = eval_page(
        &app,
        "(function(){localStorage.setItem('p6_session','local-ok');sessionStorage.setItem('p6_session','session-ok');document.cookie='p6cookie=1; path=/';return 'set';})()",
    )
    .await?;
    if sess_set.as_str() != Some("set") {
        return Err(format!("session 预置页面存储失败: {sess_set}"));
    }
    let sess_path = p6_path("session.json");
    let t = Instant::now();
    let sess_export = call(
        &app,
        "session",
        json!({ "operation": "export", "scope": "site", "path": sess_path }),
    )
    .await?;
    step(&mut steps, "p6: session export", t, &sess_export);
    let sess_file_text = std::fs::read_to_string(&sess_path).unwrap_or_default();
    let sess_export_ok = sess_export.get("ok").and_then(Value::as_bool) == Some(true)
        && sess_export.get("cookieCount").and_then(Value::as_u64).unwrap_or(0) >= 1
        && sess_export.get("localStorageCount").and_then(Value::as_u64).unwrap_or(0) >= 1
        && sess_file_text.contains("\"ihui-session\"");
    if !sess_export_ok {
        return Err(format!("session export 结果异常: {sess_export}"));
    }
    let _ = eval_page(
        &app,
        "(function(){localStorage.removeItem('p6_session');sessionStorage.removeItem('p6_session');document.cookie='p6cookie=; path=/; Max-Age=0';return 'cleared';})()",
    )
    .await?;
    tokio::time::sleep(Duration::from_millis(150)).await;
    let cleared_cookie = eval_page(&app, "document.cookie").await?;
    if cleared_cookie
        .as_str()
        .map(|s| s.contains("p6cookie=1"))
        .unwrap_or(false)
    {
        return Err(format!("session 预清除未生效: {cleared_cookie}"));
    }
    let t = Instant::now();
    let sess_import = call(
        &app,
        "session",
        json!({ "operation": "import", "scope": "site", "path": sess_path }),
    )
    .await?;
    step(&mut steps, "p6: session import", t, &sess_import);
    tokio::time::sleep(Duration::from_millis(250)).await;
    let restored = eval_page(
        &app,
        "(function(){return {l:localStorage.getItem('p6_session'),s:sessionStorage.getItem('p6_session'),c:document.cookie};})()",
    )
    .await?;
    let restored_ok = sess_import.get("ok").and_then(Value::as_bool) == Some(true)
        && restored.pointer("/l").and_then(Value::as_str) == Some("local-ok")
        && restored.pointer("/s").and_then(Value::as_str) == Some("session-ok")
        && restored
            .pointer("/c")
            .and_then(Value::as_str)
            .map(|c| c.contains("p6cookie=1"))
            .unwrap_or(false);
    if !restored_ok {
        return Err(format!("session import 未还原页面存储: import={sess_import} restored={restored}"));
    }

    Ok::<(), String>(())
    })
    .await?;

    Box::pin(async {
    // 28) page_source / save_page / print_pdf:真实可读文件与 PDF 魔数。
    let ps_path = p6_path("page-source.html");
    let t = Instant::now();
    let page_source = call(
        &app,
        "page_source",
        json!({ "saveTo": ps_path, "maxChars": 8000 }),
    )
    .await?;
    step(&mut steps, "p6: page_source", t, &page_source);
    let ps_content = page_source.get("content").and_then(Value::as_str).unwrap_or("");
    let ps_file = std::fs::read_to_string(&ps_path).unwrap_or_default();
    if page_source.get("ok").and_then(Value::as_bool) != Some(true)
        || !ps_content.contains("IHUI Desktop Browser Selftest")
        || !ps_file.contains("IHUI Desktop Browser Selftest")
    {
        return Err(format!("page_source 内容或落盘文件异常: {page_source}"));
    }
    let save_html_path = p6_path("saved.html");
    let t = Instant::now();
    let save_html = call(&app, "save_page", json!({ "path": save_html_path })).await?;
    step(&mut steps, "p6: save_page html", t, &save_html);
    let saved_html = std::fs::read_to_string(&save_html_path).unwrap_or_default();
    if save_html.get("ok").and_then(Value::as_bool) != Some(true)
        || !saved_html.contains("IHUI Desktop Browser Selftest")
    {
        return Err(format!("save_page html 未写入页面内容: {save_html}"));
    }
    let save_mhtml_path = p6_path("saved.mhtml");
    let t = Instant::now();
    let save_mhtml = call(&app, "save_page", json!({ "path": save_mhtml_path })).await?;
    step(&mut steps, "p6: save_page mhtml", t, &save_mhtml);
    let saved_mhtml = std::fs::read_to_string(&save_mhtml_path).unwrap_or_default();
    let mhtml_ok = save_mhtml.get("ok").and_then(Value::as_bool) == Some(true)
        && saved_mhtml.contains("IHUI Desktop Browser Selftest")
        && (saved_mhtml.contains("MIME-Version") || saved_mhtml.contains("Content-Type"));
    if !mhtml_ok {
        return Err(format!(
            "save_page mhtml 归档异常(bytes={}): {save_mhtml}",
            saved_mhtml.len()
        ));
    }
    let pdf_path = p6_path("selftest.pdf");
    let t = Instant::now();
    let pdf_res = call(
        &app,
        "print_pdf",
        json!({
            "path": pdf_path,
            "landscape": false,
            "printBackground": true,
            "scale": 1.0,
            "overwrite": true,
        }),
    )
    .await?;
    step(&mut steps, "p6: print_pdf", t, &pdf_res);
    let pdf_bytes = std::fs::read(&pdf_path).unwrap_or_default();
    if pdf_res.get("ok").and_then(Value::as_bool) != Some(true)
        || pdf_bytes.len() < 500
        || !pdf_bytes.starts_with(b"%PDF-")
    {
        return Err(format!(
            "print_pdf 未生成有效 PDF(字节 {}): {pdf_res}",
            pdf_bytes.len()
        ));
    }

    // 29) downloads:列表现存刚才的下载记录,清空后归零。
    let t = Instant::now();
    let d_list = call(&app, "downloads", json!({ "operation": "list" })).await?;
    step(&mut steps, "p6: downloads list", t, &d_list);
    let d_has = d_list
        .pointer("/data/downloads")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .any(|d| d.get("fileName").and_then(Value::as_str) == Some(dl_name.as_str()))
        })
        .unwrap_or(false);
    if d_list.get("ok").and_then(Value::as_bool) != Some(true) || !d_has {
        return Err(format!("downloads list 未包含刚下载的 {dl_name}: {d_list}"));
    }
    let t = Instant::now();
    let d_clear = call(&app, "downloads", json!({ "operation": "clear" })).await?;
    step(&mut steps, "p6: downloads clear", t, &d_clear);
    let d_left = d_clear
        .pointer("/data/downloads")
        .and_then(Value::as_array)
        .map(|a| a.len())
        .unwrap_or(1);
    if d_clear.get("ok").and_then(Value::as_bool) != Some(true) || d_left != 0 {
        return Err(format!("downloads clear 未清空记录: {d_clear}"));
    }

    // 30) permissions:列出当前站点 → 允许 geolocation → 回读为 true → 清除后恢复 false。
    let t = Instant::now();
    let perm_list0 = call(&app, "permissions", json!({ "operation": "list" })).await?;
    step(&mut steps, "p6: permissions list", t, &perm_list0);
    let perm_origin = perm_list0
        .pointer("/data/origin")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if perm_origin.is_empty() {
        return Err(format!("permissions list 未返回当前 origin: {perm_list0}"));
    }
    let t = Instant::now();
    let perm_set = call(
        &app,
        "permissions",
        json!({
            "operation": "set",
            "origin": perm_origin,
            "kind": "geolocation",
            "allowed": true,
        }),
    )
    .await?;
    step(&mut steps, "p6: permissions set", t, &perm_set);
    let t = Instant::now();
    let perm_list1 = call(&app, "permissions", json!({ "operation": "list" })).await?;
    step(&mut steps, "p6: permissions list after set", t, &perm_list1);
    let allowed_now = perm_list1
        .pointer("/data/permissions/geolocation")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    if perm_set.get("ok").and_then(Value::as_bool) != Some(true) || !allowed_now {
        return Err(format!("permissions set 未反映到列表: {perm_set} / {perm_list1}"));
    }
    let t = Instant::now();
    let perm_clear = call(
        &app,
        "permissions",
        json!({ "operation": "clear", "origin": perm_origin }),
    )
    .await?;
    step(&mut steps, "p6: permissions clear", t, &perm_clear);
    let t = Instant::now();
    let perm_list2 = call(&app, "permissions", json!({ "operation": "list" })).await?;
    step(&mut steps, "p6: permissions list after clear", t, &perm_list2);
    let allowed_after = perm_list2
        .pointer("/data/permissions/geolocation")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    if perm_clear.get("ok").and_then(Value::as_bool) != Some(true) || allowed_after {
        return Err(format!("permissions clear 未恢复默认拒绝: {perm_clear} / {perm_list2}"));
    }

    Ok::<(), String>(())
    })
    .await?;

    Box::pin(async {
    // 31) zoom:设 125% 后页面视口宽度真实变化,reset 回到 100% 与原始宽度。
    let t = Instant::now();
    let zoom_get0 = call(&app, "zoom", json!({ "action": "get" })).await?;
    step(&mut steps, "p6: zoom get", t, &zoom_get0);
    let zoom0 = zoom_get0.get("percent").and_then(Value::as_f64).unwrap_or(-1.0);
    if zoom_get0.get("ok").and_then(Value::as_bool) != Some(true) || (zoom0 - 100.0).abs() > 0.1 {
        return Err(format!("zoom 初始值不是 100%: {zoom_get0}"));
    }
    let t = Instant::now();
    // 窗口尺寸可能在前面用例期间被系统/布局调整,125% 前后都以当下 100% 宽度为基线。
    let zoom_base_width = eval_page(&app, "innerWidth").await?.as_f64().unwrap_or(0.0);
    let zoom_set = call(&app, "zoom", json!({ "action": "set", "percent": 125 })).await?;
    step(&mut steps, "p6: zoom set 125", t, &zoom_set);
    tokio::time::sleep(Duration::from_millis(350)).await;
    let zoom_width = eval_page(&app, "innerWidth").await?.as_f64().unwrap_or(0.0);
    let zoom_get1 = call(&app, "zoom", json!({ "action": "get" })).await?;
    let zoom1 = zoom_get1.get("percent").and_then(Value::as_f64).unwrap_or(-1.0);
    if zoom_set.get("ok").and_then(Value::as_bool) != Some(true)
        || (zoom1 - 125.0).abs() > 0.1
        || !(zoom_width > 0.0 && zoom_width < zoom_base_width - 1.0)
    {
        return Err(format!(
            "zoom 125% 未真实生效: set={zoom_set} get={zoom_get1} innerWidth={zoom_width} base={zoom_base_width} earlyBase={base_width}"
        ));
    }
    let t = Instant::now();
    let zoom_reset = call(&app, "zoom", json!({ "action": "reset" })).await?;
    step(&mut steps, "p6: zoom reset", t, &zoom_reset);
    tokio::time::sleep(Duration::from_millis(350)).await;
    let zoom_width2 = eval_page(&app, "innerWidth").await?.as_f64().unwrap_or(0.0);
    let zoom_get2 = call(&app, "zoom", json!({ "action": "get" })).await?;
    let zoom2 = zoom_get2.get("percent").and_then(Value::as_f64).unwrap_or(-1.0);
    if zoom_reset.get("ok").and_then(Value::as_bool) != Some(true)
        || (zoom2 - 100.0).abs() > 0.1
        || (zoom_width2 - zoom_base_width).abs() > 2.0
    {
        return Err(format!(
            "zoom reset 未恢复原视口: reset={zoom_reset} get={zoom_get2} innerWidth={zoom_width2} base={zoom_base_width}"
        ));
    }

    // 32) find:命中计数 + 清空高亮归零。
    let t = Instant::now();
    let find_hit = call(
        &app,
        "find",
        json!({ "text": "自检文本内容", "forward": true, "matchCase": false }),
    )
    .await?;
    step(&mut steps, "p6: find", t, &find_hit);
    let find_count = find_hit.get("count").and_then(Value::as_i64).unwrap_or(0);
    let find_index = find_hit.get("index").and_then(Value::as_i64).unwrap_or(-1);
    if find_hit.get("ok").and_then(Value::as_bool) != Some(true) || find_count < 1 || find_index < 1 {
        return Err(format!("find 未命中文档内文本: {find_hit}"));
    }
    let t = Instant::now();
    let find_clear = call(&app, "find", json!({ "clear": true })).await?;
    step(&mut steps, "p6: find clear", t, &find_clear);
    if find_clear.get("ok").and_then(Value::as_bool) != Some(true)
        || find_clear.get("count").and_then(Value::as_i64) != Some(0)
        || find_clear.get("index").and_then(Value::as_i64) != Some(-1)
    {
        return Err(format!("find clear 未归零: {find_clear}"));
    }

    // 33) reader:进入阅读模式真实生成阅读根节点,退出后还原页面。
    let t = Instant::now();
    let reader_on = call(&app, "reader", json!({ "enabled": true })).await?;
    step(&mut steps, "p6: reader on", t, &reader_on);
    tokio::time::sleep(Duration::from_millis(250)).await;
    let reader_probe_on = eval_page(
        &app,
        "(function(){return {on: !!window.__IHUI_READER_ON || !!document.getElementById('__ihui_reader_root'),kw: !!document.getElementById('kw')};})()",
    )
    .await?;
    if reader_on.get("ok").and_then(Value::as_bool) != Some(true)
        || reader_on.get("enabled").and_then(Value::as_bool) != Some(true)
        || reader_probe_on.get("on").and_then(Value::as_bool) != Some(true)
    {
        return Err(format!("reader on 未进入阅读模式: {reader_on} / {reader_probe_on}"));
    }
    let t = Instant::now();
    let reader_off = call(&app, "reader", json!({ "enabled": false })).await?;
    step(&mut steps, "p6: reader off", t, &reader_off);
    tokio::time::sleep(Duration::from_millis(200)).await;
    let reader_probe_off = eval_page(
        &app,
        "(function(){return {on: !!window.__IHUI_READER_ON || !!document.getElementById('__ihui_reader_root'),kw: !!document.getElementById('kw')};})()",
    )
    .await?;
    if reader_off.get("ok").and_then(Value::as_bool) != Some(true)
        || reader_off.get("enabled").and_then(Value::as_bool) != Some(false)
        || reader_probe_off.get("on").and_then(Value::as_bool) != Some(false)
        || reader_probe_off.get("kw").and_then(Value::as_bool) != Some(true)
    {
        return Err(format!("reader off 未还原页面: {reader_off} / {reader_probe_off}"));
    }

    // 34) site_mode:切移动版 UA 真实生效(重载后回读),切回桌面版恢复原 UA。
    let base_ua = eval_page(&app, "navigator.userAgent")
        .await?
        .as_str()
        .unwrap_or("")
        .to_string();
    let t = Instant::now();
    let sm_get0 = call(&app, "site_mode", json!({ "operation": "get" })).await?;
    step(&mut steps, "p6: site_mode get", t, &sm_get0);
    let sm_host = sm_get0
        .pointer("/data/host")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if sm_get0.get("ok").and_then(Value::as_bool) != Some(true) || sm_host.is_empty() {
        return Err(format!("site_mode get 未识别当前站点: {sm_get0}"));
    }
    let t = Instant::now();
    let sm_mobile = call(&app, "site_mode", json!({ "operation": "set", "mobile": true })).await?;
    step(&mut steps, "p6: site_mode set mobile", t, &sm_mobile);
    let ua_mobile = poll_page_string(&app, "navigator.userAgent", |s| s.contains("Mobile")).await;
    let sm_get1 = call(&app, "site_mode", json!({ "operation": "get" })).await?;
    if sm_mobile.get("ok").and_then(Value::as_bool) != Some(true)
        || !ua_mobile.contains("Mobile")
        || sm_get1.pointer("/data/mobile").and_then(Value::as_bool) != Some(true)
    {
        return Err(format!(
            "site_mode 移动版未生效: set={sm_mobile} ua={ua_mobile} get={sm_get1}"
        ));
    }
    let t = Instant::now();
    let sm_desktop = call(&app, "site_mode", json!({ "operation": "set", "mobile": false })).await?;
    step(&mut steps, "p6: site_mode set desktop", t, &sm_desktop);
    let ua_desktop = poll_page_string(&app, "navigator.userAgent", |s| {
        !s.is_empty() && s == base_ua
    })
    .await;
    let sm_get2 = call(&app, "site_mode", json!({ "operation": "get" })).await?;
    if sm_desktop.get("ok").and_then(Value::as_bool) != Some(true)
        || ua_desktop != base_ua
        || sm_get2.pointer("/data/mobile").and_then(Value::as_bool) != Some(false)
    {
        return Err(format!(
            "site_mode 切回桌面版未恢复 UA: set={sm_desktop} ua={ua_desktop} base={base_ua} get={sm_get2}"
        ));
    }
    let _ = wait_selftest_page_at(&app, "/", 30).await;

    // 35) network:离线条件真实让同源 fetch 失败,reset 后恢复成功。
    let net_script = r#"(function(){window.__p6net='pending';fetch('/api/ping?p6='+Date.now(),{cache:'no-store'}).then(function(r){return r.text().then(function(t){window.__p6net='ok:'+r.status+':'+t;});}).catch(function(e){window.__p6net='err:'+String(e);});return 'started';})()"#;
    let t = Instant::now();
    let net_off = call(&app, "network", json!({ "offline": true })).await?;
    step(&mut steps, "p6: network offline", t, &net_off);
    let _ = eval_page(&app, net_script).await?;
    let net_off_result = poll_page_string(&app, "String(window.__p6net||'')", |s| {
        s != "pending" && !s.is_empty()
    })
    .await;
    if net_off.get("ok").and_then(Value::as_bool) != Some(true)
        || !net_off_result.starts_with("err:")
    {
        return Err(format!(
            "network offline 后 fetch 仍成功或未完成: off={net_off} got={net_off_result}"
        ));
    }
    let t = Instant::now();
    let net_reset = call(&app, "network", json!({ "reset": true })).await?;
    step(&mut steps, "p6: network reset", t, &net_reset);
    let net_reset_script = r#"(function(){window.__p6net='pending';fetch('/api/ping?p6reset='+Date.now(),{cache:'no-store'}).then(function(r){return r.text().then(function(t){window.__p6net='ok:'+r.status+':'+t;});}).catch(function(e){window.__p6net='err:'+String(e);});return 'started';})()"#;
    let _ = eval_page(&app, net_reset_script).await?;
    let net_on_result = poll_page_string(&app, "String(window.__p6net||'')", |s| {
        s != "pending" && !s.is_empty()
    })
    .await;
    if net_reset.get("ok").and_then(Value::as_bool) != Some(true)
        || !net_on_result.starts_with("ok:200:")
        || !net_on_result.contains("selftest-ping")
    {
        return Err(format!(
            "network reset 后 fetch 未恢复: reset={net_reset} got={net_on_result}"
        ));
    }

    // 36) clipboard:关闭 computer_control 时 read 必须被拦,空文本 write 参数校验拒绝;
    // 不写系统剪贴板,避免污染李总正在使用的内容。
    let mut cc_gate = ComputerControlRestore::disable_for_selftest()?;
    let t = Instant::now();
    let clip_read = call(&app, "clipboard", json!({ "operation": "read" })).await?;
    step(&mut steps, "p6: clipboard read permission gate", t, &clip_read);
    let clip_read_ok = clip_read.get("ok").and_then(Value::as_bool) == Some(false)
        && clip_read.get("code").and_then(Value::as_str) == Some("COMPUTER_CONTROL_REQUIRED");
    cc_gate.restore()?;
    if !clip_read_ok {
        return Err(format!("clipboard read 未按权限门槛拦截: {clip_read}"));
    }
    let t = Instant::now();
    let clip_empty = call(&app, "clipboard", json!({ "operation": "write", "text": "" })).await?;
    step(&mut steps, "p6: clipboard empty write rejected", t, &clip_empty);
    if clip_empty.get("ok").and_then(Value::as_bool) != Some(false)
        || clip_empty.get("code").and_then(Value::as_str) != Some("PARAM_INVALID")
    {
        return Err(format!("clipboard 空文本写入未按参数校验拒绝: {clip_empty}"));
    }

    // 37) workflow:录制 type+click → 保存 → 清空页面 → 回放 → 核对真实结果 → 删除。
    let _ = eval_page(
        &app,
        "(function(){var k=document.getElementById('kw');if(k)k.value='';var o=document.getElementById('out');if(o)o.textContent='未点击';document.title='内置浏览器自检';return 'clean';})()",
    )
    .await?;
    let t = Instant::now();
    let wf_start = call(
        &app,
        "workflow",
        json!({ "operation": "record_start", "name": format!("P6工作流-{p6_stamp}") }),
    )
    .await?;
    step(&mut steps, "p6: workflow record_start", t, &wf_start);
    if wf_start.get("ok").and_then(Value::as_bool) != Some(true)
        || wf_start.get("recording").and_then(Value::as_bool) != Some(true)
    {
        return Err(format!("workflow record_start 失败: {wf_start}"));
    }
    let _ = call(
        &app,
        "type",
        json!({ "selector": "#kw", "text": "工作流自检", "clear": true }),
    )
    .await?;
    let _ = call(&app, "click", json!({ "selector": "#go" })).await?;
    tokio::time::sleep(Duration::from_millis(200)).await;
    let t = Instant::now();
    let wf_stop = call(
        &app,
        "workflow",
        json!({ "operation": "record_stop", "save": true }),
    )
    .await?;
    step(&mut steps, "p6: workflow record_stop", t, &wf_stop);
    let wf_id = wf_stop
        .pointer("/workflow/id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let wf_steps = wf_stop.get("steps").and_then(Value::as_u64).unwrap_or(0);
    if wf_stop.get("ok").and_then(Value::as_bool) != Some(true)
        || wf_stop.get("saved").and_then(Value::as_bool) != Some(true)
        || wf_id.is_empty()
        || wf_steps < 2
    {
        return Err(format!("workflow record_stop 保存异常: {wf_stop}"));
    }
    let _ = eval_page(
        &app,
        "(function(){var k=document.getElementById('kw');if(k)k.value='';var o=document.getElementById('out');if(o)o.textContent='未点击';document.title='内置浏览器自检';return 'clean2';})()",
    )
    .await?;
    let t = Instant::now();
    let wf_run = call(
        &app,
        "workflow",
        json!({ "operation": "run", "id": wf_id, "stepDelayMs": 10 }),
    )
    .await?;
    step(&mut steps, "p6: workflow run", t, &wf_run);
    tokio::time::sleep(Duration::from_millis(200)).await;
    let wf_out = eval_page(&app, "document.getElementById('out')?document.getElementById('out').textContent:''")
        .await?
        .as_str()
        .unwrap_or("")
        .to_string();
    let wf_kw = eval_page(&app, "document.getElementById('kw')?document.getElementById('kw').value:''")
        .await?
        .as_str()
        .unwrap_or("")
        .to_string();
    let wf_run_ok = wf_run.get("ok").and_then(Value::as_bool) == Some(true)
        && wf_run.get("failed").and_then(Value::as_u64) == Some(0)
        && wf_run.get("executed").and_then(Value::as_u64).unwrap_or(0) >= 2
        && wf_kw.contains("工作流自检")
        && wf_out.contains("结果:工作流自检");
    if !wf_run_ok {
        return Err(format!(
            "workflow run 未还原录制效果: run={wf_run} kw={wf_kw} out={wf_out}"
        ));
    }
    let t = Instant::now();
    let wf_delete = call(&app, "workflow", json!({ "operation": "delete", "id": wf_id })).await?;
    step(&mut steps, "p6: workflow delete", t, &wf_delete);
    if wf_delete.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("workflow delete 失败: {wf_delete}"));
    }

    Ok::<(), String>(())
    })
    .await?;

    Box::pin(async {
    // 38) translate:把页面置为纯中文后按 zh-CN 翻译,必须走真实动作链路并返回 noop(不依赖外网配额)。
    let _ = eval_page(
        &app,
        "(function(){document.body.textContent='纯中文内容测试';return 'zh-only';})()",
    )
    .await?;
    let t = Instant::now();
    let tr_noop = call(&app, "translate", json!({ "targetLang": "zh-CN" })).await?;
    step(&mut steps, "p6: translate zh-CN noop", t, &tr_noop);
    let tr_ok = tr_noop.get("ok").and_then(Value::as_bool) == Some(true)
        && tr_noop.get("state").and_then(Value::as_str) == Some("noop")
        && tr_noop.get("count").and_then(Value::as_u64) == Some(0);
    if !tr_ok {
        return Err(format!("translate 纯中文页面未返回 noop: {tr_noop}"));
    }
    let _ = call(&app, "reload", json!({})).await?;
    if !wait_selftest_page_at(&app, "/", 40).await {
        return Err("translate 测试后重载自检页未恢复".to_string());
    }

    // 39) clear_data:origin 只清当前站点存储;autofill 清自动填充;site 清全量 profile 存储并重载。
    let _ = eval_page(
        &app,
        "(function(){localStorage.setItem('p6_clear_origin','1');return 'set';})()",
    )
    .await?;
    let t = Instant::now();
    let clr_origin = call(
        &app,
        "clear_data",
        json!({ "target": "origin", "origin": p6_origin }),
    )
    .await?;
    step(&mut steps, "p6: clear_data origin", t, &clr_origin);
    if !wait_selftest_page_at(&app, "/", 40).await {
        return Err("clear_data origin 后页面重载未恢复".to_string());
    }
    let lv_origin = eval_page(&app, "localStorage.getItem('p6_clear_origin')").await?;
    if clr_origin.get("ok").and_then(Value::as_bool) != Some(true) || !lv_origin.is_null() {
        return Err(format!("clear_data origin 未清掉当前站点存储: {clr_origin} / {lv_origin}"));
    }
    let t = Instant::now();
    let clr_auto = call(&app, "clear_data", json!({ "target": "autofill" })).await?;
    step(&mut steps, "p6: clear_data autofill", t, &clr_auto);
    if clr_auto.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err(format!("clear_data autofill 失败: {clr_auto}"));
    }
    let _ = eval_page(
        &app,
        "(function(){localStorage.setItem('p6_clear_site','1');document.cookie='p6site=1; path=/';return 'set';})()",
    )
    .await?;
    let t = Instant::now();
    let clr_site = call(&app, "clear_data", json!({ "target": "site" })).await?;
    step(&mut steps, "p6: clear_data site", t, &clr_site);
    if !wait_selftest_page_at(&app, "/", 50).await {
        return Err("clear_data site 后页面重载未恢复".to_string());
    }
    let site_probe = eval_page(
        &app,
        "(function(){return {ls:localStorage.getItem('p6_clear_site'),cookie:document.cookie};})()",
    )
    .await?;
    let site_cleared = site_probe.get("ls").map(Value::is_null).unwrap_or(false)
        && site_probe
            .get("cookie")
            .and_then(Value::as_str)
            .map(|c| !c.contains("p6site=1"))
            .unwrap_or(false);
    if clr_site.get("ok").and_then(Value::as_bool) != Some(true) || !site_cleared {
        return Err(format!("clear_data site 未清空 profile 站点数据: {clr_site} / {site_probe}"));
    }

    // 40) extensions:临时本地扩展 → 列表识别 → 禁用回读 → 打开选项页(新标签) → 切回关标签 → 移除。
    let ext_dir = p6_dir.join("extension");
    std::fs::create_dir_all(&ext_dir).map_err(|e| format!("创建扩展测试目录失败: {e}"))?;
    std::fs::write(
        ext_dir.join("manifest.json"),
        r#"{"manifest_version":3,"name":"IHUI Selftest P6","version":"1.0.0","action":{"default_popup":"popup.html"},"options_ui":{"page":"options.html","open_in_tab":true}}"#,
    )
    .map_err(|e| format!("写扩展 manifest 失败: {e}"))?;
    std::fs::write(
        ext_dir.join("popup.html"),
        "<!doctype html><html><body><div id=\"p6-ext\">P6 popup</div></body></html>",
    )
    .map_err(|e| format!("写扩展 popup 失败: {e}"))?;
    std::fs::write(
        ext_dir.join("options.html"),
        "<!doctype html><html><body><div id=\"p6-ext-options\">P6 options</div></body></html>",
    )
    .map_err(|e| format!("写扩展 options 失败: {e}"))?;
    let state_before_ext = call(&app, "state", json!({})).await?;
    let orig_tab_id = dock_active_tab_id(&state_before_ext);
    let t = Instant::now();
    let ext_list0 = call(&app, "extensions", json!({ "operation": "list" })).await?;
    step(&mut steps, "p6: extensions list", t, &ext_list0);
    if ext_list0.get("ok").and_then(Value::as_bool) != Some(true)
        || ext_list0.get("extensions").and_then(Value::as_array).is_none()
    {
        return Err(format!("extensions list 返回异常: {ext_list0}"));
    }
    let t = Instant::now();
    let ext_add = call(
        &app,
        "extensions",
        json!({ "operation": "add", "path": ext_dir.to_string_lossy().to_string() }),
    )
    .await?;
    step(&mut steps, "p6: extensions add", t, &ext_add);
    let ext_id = ext_add
        .pointer("/extension/id")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if ext_add.get("ok").and_then(Value::as_bool) != Some(true) || ext_id.is_empty() {
        return Err(format!("extensions add 未返回扩展 id: {ext_add}"));
    }
    let ext_list1 = call(&app, "extensions", json!({ "operation": "list" })).await?;
    let ext_enabled1 = ext_list1
        .get("extensions")
        .and_then(Value::as_array)
        .and_then(|arr| {
            arr.iter()
                .find(|e| e.get("id").and_then(Value::as_str) == Some(ext_id.as_str()))
                .and_then(|e| e.get("enabled"))
                .and_then(Value::as_bool)
        })
        .unwrap_or(false);
    if !ext_enabled1 {
        return Err(format!("extensions list 未识别刚安装的启用扩展: {ext_list1}"));
    }
    let t = Instant::now();
    let ext_disable = call(
        &app,
        "extensions",
        json!({ "operation": "disable", "id": ext_id }),
    )
    .await?;
    step(&mut steps, "p6: extensions disable", t, &ext_disable);
    let ext_list2 = call(&app, "extensions", json!({ "operation": "list" })).await?;
    let ext_enabled2 = ext_list2
        .get("extensions")
        .and_then(Value::as_array)
        .and_then(|arr| {
            arr.iter()
                .find(|e| e.get("id").and_then(Value::as_str) == Some(ext_id.as_str()))
                .and_then(|e| e.get("enabled"))
                .and_then(Value::as_bool)
        })
        .unwrap_or(true);
    if ext_disable.get("ok").and_then(Value::as_bool) != Some(true) || ext_enabled2 {
        return Err(format!("extensions disable 未生效: {ext_disable} / {ext_list2}"));
    }
    let t = Instant::now();
    let ext_open = call(
        &app,
        "extensions",
        json!({ "operation": "open", "id": ext_id, "kind": "options" }),
    )
    .await?;
    step(&mut steps, "p6: extensions open options", t, &ext_open);
    let ext_tab_id = ext_open
        .pointer("/data/tabId")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let ext_url = ext_open
        .pointer("/data/url")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if ext_open.get("ok").and_then(Value::as_bool) != Some(true)
        || ext_tab_id == 0
        || !ext_url.starts_with(&format!("chrome-extension://{ext_id}/"))
        || !ext_url.ends_with("options.html")
    {
        return Err(format!("extensions open options 异常: {ext_open}"));
    }
    let t = Instant::now();
    let ext_sw_back = call(&app, "switch_tab", json!({ "tabId": orig_tab_id })).await?;
    step(&mut steps, "p6: switch back after extension tab", t, &ext_sw_back);
    let t = Instant::now();
    let ext_tab_closed = call(&app, "close_tab", json!({ "tabId": ext_tab_id })).await?;
    step(&mut steps, "p6: close extension tab", t, &ext_tab_closed);
    let t = Instant::now();
    let ext_remove = call(&app, "extensions", json!({ "operation": "remove", "id": ext_id })).await?;
    step(&mut steps, "p6: extensions remove", t, &ext_remove);
    let ext_list3 = call(&app, "extensions", json!({ "operation": "list" })).await?;
    let ext_still = ext_list3
        .get("extensions")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().any(|e| e.get("id").and_then(Value::as_str) == Some(ext_id.as_str())))
        .unwrap_or(true);
    if ext_sw_back.get("ok").and_then(Value::as_bool) != Some(true)
        || ext_tab_closed.get("ok").and_then(Value::as_bool) != Some(true)
        || ext_remove.get("ok").and_then(Value::as_bool) != Some(true)
        || ext_still
    {
        return Err(format!(
            "extensions 收尾失败: sw={ext_sw_back} close={ext_tab_closed} remove={ext_remove} list={ext_list3}"
        ));
    }
    let _ = wait_selftest_page_at(&app, "/", 40).await;

    // 41) home:导航到主页(结果里的活动标签 URL 同步变成主页地址),作为真实收尾动作。
    let t = Instant::now();
    let home_res = call(&app, "home", json!({})).await?;
    step(&mut steps, "p6: home", t, &home_res);
    let home_url = dock_active_tab_url(&home_res);
    if home_res.get("ok").and_then(Value::as_bool) != Some(true)
        || !home_url.contains("aizhs.top")
    {
        return Err(format!("home 未把活动标签导航到主页: {home_res}"));
    }

    let _ = std::fs::remove_dir_all(&p6_dir);

    Ok::<(), String>(())
    })
    .await?;

    // ===== P7: 收口剩余四个验收边界 =====
    // 1) containers update/select/check_proxy(及清理)
    // 2) clipboard 真实写/读/清(先备份用户剪贴板,结束原样恢复;不把内容写入证据)
    // 3) translate 真实在线翻译(英→中,随后恢复原文,不消耗付费额度)
    // 4) print 受控弹窗确认(捕获并关闭自检进程树新出现的原生打印窗口)
    Box::pin(async {
        let p7_stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);

        // P6 末尾 home 已跳主页;先回到自检页再验收 translate / print。
        let t = Instant::now();
        let back_nav = call(&app, "navigate", json!({ "url": p6_origin })).await?;
        step(&mut steps, "p7: navigate back selftest page", t, &back_nav);
        if !wait_selftest_page_at(&app, "/", 60).await {
            return Err("P7 无法回到自检页".to_string());
        }

        // ---- A. containers: update / select / check_proxy / delete ----
        let c_name = format!("P7自检容器-{p7_stamp}");
        let t = Instant::now();
        let c_created = call(
            &app,
            "containers",
            json!({ "operation": "create", "name": c_name }),
        )
        .await?;
        step(&mut steps, "p7: containers create", t, &c_created);
        let c_id = c_created
            .pointer("/data/containers")
            .and_then(Value::as_array)
            .and_then(|arr| {
                arr.iter()
                    .find(|c| c.get("name").and_then(Value::as_str) == Some(c_name.as_str()))
                    .and_then(|c| c.get("id"))
                    .and_then(Value::as_str)
            })
            .unwrap_or("")
            .to_string();
        if c_created.get("ok").and_then(Value::as_bool) != Some(true) || c_id.is_empty() {
            return Err(format!("P7 containers create 未生成容器: {c_created}"));
        }

        let t = Instant::now();
        let c_updated = call(
            &app,
            "containers",
            json!({
                "operation": "update",
                "id": c_id,
                "locale": "ja-JP",
                "timezone": "Asia/Tokyo",
                "cpuCores": "4"
            }),
        )
        .await?;
        step(&mut steps, "p7: containers update", t, &c_updated);
        let upd_ok = c_updated.get("ok").and_then(Value::as_bool) == Some(true)
            && c_updated
                .pointer("/data/containers")
                .and_then(Value::as_array)
                .and_then(|arr| {
                    arr.iter()
                        .find(|c| c.get("id").and_then(Value::as_str) == Some(c_id.as_str()))
                })
                .map(|c| {
                    c.get("locale").and_then(Value::as_str) == Some("ja-JP")
                        && c.get("timezone").and_then(Value::as_str) == Some("Asia/Tokyo")
                        && c.get("cpuCores").and_then(Value::as_i64) == Some(4)
                })
                .unwrap_or(false);
        if !upd_ok {
            return Err(format!("P7 containers update 未生效: {c_updated}"));
        }

        let t = Instant::now();
        let c_list2 = call(&app, "containers", json!({ "operation": "list" })).await?;
        step(&mut steps, "p7: containers update persisted", t, &c_list2);
        let persisted = c_list2
            .pointer("/data/containers")
            .and_then(Value::as_array)
            .and_then(|arr| {
                arr.iter()
                    .find(|c| c.get("id").and_then(Value::as_str) == Some(c_id.as_str()))
            })
            .map(|c| {
                c.get("locale").and_then(Value::as_str) == Some("ja-JP")
                    && c.get("timezone").and_then(Value::as_str) == Some("Asia/Tokyo")
                    && c.get("cpuCores").and_then(Value::as_i64) == Some(4)
            })
            .unwrap_or(false);
        if !persisted {
            return Err(format!("P7 containers update 未持久化: {c_list2}"));
        }

        let t = Instant::now();
        let c_selected = call(
            &app,
            "containers",
            json!({ "operation": "select", "id": c_id }),
        )
        .await?;
        step(&mut steps, "p7: containers select", t, &c_selected);
        let sel_ok = c_selected.get("ok").and_then(Value::as_bool) == Some(true)
            && c_selected.pointer("/data/active").and_then(Value::as_str)
                == Some(c_id.as_str());
        if !sel_ok {
            return Err(format!("P7 containers select 未切换活动容器: {c_selected}"));
        }
        if !wait_selftest_page_at(&app, "/", 20).await {
            return Err("P7 containers select 后当前自检标签异常".to_string());
        }

        let t = Instant::now();
        let c_back = call(
            &app,
            "containers",
            json!({ "operation": "select", "id": "default" }),
        )
        .await?;
        step(&mut steps, "p7: containers select default", t, &c_back);
        if c_back.get("ok").and_then(Value::as_bool) != Some(true)
            || c_back.pointer("/data/active").and_then(Value::as_str) != Some("default")
        {
            return Err(format!("P7 containers 恢复默认容器失败: {c_back}"));
        }

        // check_proxy 未配置代理:立即按参数校验拒绝。
        let t = Instant::now();
        let cp_missing = match call(
            &app,
            "containers",
            json!({ "operation": "check_proxy", "id": c_id }),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => json!({
                "ok": false,
                "action": "containers",
                "operation": "check_proxy",
                "code": "PROXY_NOT_CONFIGURED",
                "error": e
            }),
        };
        step(&mut steps, "p7: containers check_proxy no-config rejected", t, &cp_missing);
        if cp_missing.get("ok").and_then(Value::as_bool) != Some(false)
            || !cp_missing
                .get("error")
                .and_then(Value::as_str)
                .unwrap_or("")
                .contains("尚未配置代理节点")
        {
            return Err(format!("P7 check_proxy 未配置代理未按预期拒绝: {cp_missing}"));
        }

        // check_proxy 本地 407 假代理:验证真实代理探测与错误归类,不依赖外网代理节点。
        let (proxy_port, proxy_stop, proxy_handle) = spawn_proxy_407()?;
        let t = Instant::now();
        let cp_407 = match call(
            &app,
            "containers",
            json!({
                "operation": "check_proxy",
                "id": c_id,
                "proxyProtocol": "http",
                "proxyHost": "127.0.0.1",
                "proxyPort": proxy_port,
                "proxyUsername": "u",
                "proxyPassword": "p"
            }),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => json!({
                "ok": false,
                "action": "containers",
                "operation": "check_proxy",
                "code": "PROXY_CHECK_FAILED",
                "error": e
            }),
        };
        proxy_stop.store(true, std::sync::atomic::Ordering::Relaxed);
        let _ = proxy_handle.join();
        step(&mut steps, "p7: containers check_proxy local 407 path", t, &cp_407);
        let cp_err = cp_407.get("error").and_then(Value::as_str).unwrap_or("");
        if cp_407.get("ok").and_then(Value::as_bool) != Some(false)
            || !(cp_err.contains("代理") || cp_err.contains("连接") || cp_err.contains("超时"))
        {
            return Err(format!("P7 check_proxy 407 分支未返回代理错误: {cp_407}"));
        }

        let t = Instant::now();
        let c_deleted = call(
            &app,
            "containers",
            json!({ "operation": "delete", "id": c_id }),
        )
        .await?;
        step(&mut steps, "p7: containers delete", t, &c_deleted);
        let still_there = c_deleted
            .pointer("/data/containers")
            .and_then(Value::as_array)
            .map(|arr| arr.iter().any(|c| c.get("id").and_then(Value::as_str) == Some(c_id.as_str())))
            .unwrap_or(true);
        if c_deleted.get("ok").and_then(Value::as_bool) != Some(true) || still_there {
            return Err(format!("P7 containers delete 未清理容器: {c_deleted}"));
        }

        // ---- B. clipboard: 备份 → 开电脑控制 → 写/读/清 → 还原用户剪贴板 → 还原开关 ----
        let mut clip_backup = ClipboardBackup::capture();
        let backup_kind = clip_backup.kind_label().to_string();
        let backup_len = clip_backup.content_len();
        let t = Instant::now();
        step(
            &mut steps,
            "p7: clipboard snapshot",
            t,
            &json!({
                "ok": true,
                "action": "clipboard",
                "operation": "snapshot",
                "kind": backup_kind,
                "length": backup_len
            }),
        );

        let cc_before_p7 = crate::desktop_xiaofang_settings::computer_control_enabled();
        let mut cc_restore = ComputerControlRestore::enable_for_selftest()?;
        let t = Instant::now();
        let cc_on = crate::desktop_xiaofang_settings::computer_control_enabled();
        step(
            &mut steps,
            "p7: computer_control enable for clipboard",
            t,
            &json!({ "ok": cc_on, "action": "computer_control", "enabled": cc_on }),
        );
        if !cc_on {
            return Err("P7 电脑控制测试开关未开启".to_string());
        }

        let clip_token = format!("IHUI P7 剪贴板自检-{p7_stamp}");
        let t = Instant::now();
        let clip_w = call(
            &app,
            "clipboard",
            json!({ "operation": "write", "text": clip_token }),
        )
        .await?;
        step(&mut steps, "p7: clipboard write", t, &clip_w);
        if clip_w.get("ok").and_then(Value::as_bool) != Some(true)
            || clip_w.get("written").and_then(Value::as_bool) != Some(true)
        {
            return Err(format!("P7 clipboard write 失败: {clip_w}"));
        }

        let t = Instant::now();
        let clip_r = call(
            &app,
            "clipboard",
            json!({ "operation": "read", "maxChars": 4096 }),
        )
        .await?;
        step(&mut steps, "p7: clipboard read", t, &clip_r);
        let clip_got = clip_r.get("text").and_then(Value::as_str).unwrap_or("");
        if clip_r.get("ok").and_then(Value::as_bool) != Some(true)
            || clip_got != clip_token
            || clip_r.get("truncated").and_then(Value::as_bool) != Some(false)
        {
            return Err(format!(
                "P7 clipboard 读回不一致: got_len={} expect_len={}",
                clip_got.chars().count(),
                clip_token.chars().count()
            ));
        }

        let t = Instant::now();
        let clip_c = call(&app, "clipboard", json!({ "operation": "clear" })).await?;
        step(&mut steps, "p7: clipboard clear", t, &clip_c);
        if clip_c.get("ok").and_then(Value::as_bool) != Some(true)
            || clip_c.get("cleared").and_then(Value::as_bool) != Some(true)
        {
            return Err(format!("P7 clipboard clear 失败: {clip_c}"));
        }

        let t = Instant::now();
        let clip_after_clear = call(
            &app,
            "clipboard",
            json!({ "operation": "read", "maxChars": 4096 }),
        )
        .await?;
        step(&mut steps, "p7: clipboard read after clear", t, &clip_after_clear);
        let clear_ok = (clip_after_clear.get("ok").and_then(Value::as_bool) == Some(true)
            && clip_after_clear
                .get("text")
                .and_then(Value::as_str)
                .unwrap_or("")
                .is_empty())
            || (clip_after_clear.get("ok").and_then(Value::as_bool) == Some(false)
                && clip_after_clear.get("code").and_then(Value::as_str)
                    == Some("CLIPBOARD_UNAVAILABLE"));
        if !clear_ok {
            return Err(format!("P7 clipboard clear 后仍可读到内容: {clip_after_clear}"));
        }

        let t = Instant::now();
        let restore_res = clip_backup.restore();
        step(
            &mut steps,
            "p7: clipboard restore",
            t,
            &json!({
                "ok": restore_res.is_ok(),
                "action": "clipboard",
                "operation": "restore",
                "kind": clip_backup.kind_label(),
                "length": clip_backup.content_len(),
                "error": restore_res.err()
            }),
        );
        if !clip_backup.restored {
            return Err("P7 用户剪贴板备份还原失败".to_string());
        }
        let matches = clip_backup.matches_current();
        step(
            &mut steps,
            "p7: clipboard restore verified",
            Instant::now(),
            &json!({
                "ok": matches,
                "action": "clipboard",
                "operation": "restore_verify",
                "kind": clip_backup.kind_label()
            }),
        );
        if !matches {
            return Err("P7 用户剪贴板还原后内容/类型不一致".to_string());
        }

        let t = Instant::now();
        let cc_restore_res = cc_restore.restore();
        let cc_restore_ok = cc_restore_res.is_ok();
        let cc_restore_err = cc_restore_res.err();
        let cc_after = crate::desktop_xiaofang_settings::computer_control_enabled();
        step(
            &mut steps,
            "p7: computer_control restore",
            t,
            &json!({
                "ok": cc_restore_ok && cc_after == cc_before_p7,
                "action": "computer_control",
                "enabled": cc_after,
                "error": cc_restore_err
            }),
        );
        if !cc_restore_ok || cc_after != cc_before_p7 {
            return Err(format!(
                "P7 电脑控制开关未还原为原状态(期望 {cc_before_p7}, 实际 {cc_after})"
            ));
        }

        let mut cc_relock = ComputerControlRestore::disable_for_selftest()?;
        let t = Instant::now();
        let clip_relocked = call(&app, "clipboard", json!({ "operation": "read" })).await?;
        step(&mut steps, "p7: clipboard read gate restored", t, &clip_relocked);
        let relock_ok = clip_relocked.get("ok").and_then(Value::as_bool) == Some(false)
            && clip_relocked.get("code").and_then(Value::as_str)
                == Some("COMPUTER_CONTROL_REQUIRED");
        cc_relock.restore()?;
        if !relock_ok {
            return Err(format!("P7 关闭电脑控制后 clipboard read 未重新拦截: {clip_relocked}"));
        }

        // ---- C. translate: 真实在线英→中,再恢复原文 ----
        let _ = eval_page(
            &app,
            "(function(){document.body.textContent='Hello world';return 'en-only';})()",
        )
        .await?;
        let t = Instant::now();
        let tr_real = call(&app, "translate", json!({ "targetLang": "zh-CN" })).await?;
        step(&mut steps, "p7: translate real online", t, &tr_real);
        let tr_real_ok = tr_real.get("ok").and_then(Value::as_bool) == Some(true)
            && tr_real.get("state").and_then(Value::as_str) == Some("translated")
            && tr_real.get("count").and_then(Value::as_u64).unwrap_or(0) >= 1;
        if !tr_real_ok {
            return Err(format!("P7 translate 在线翻译未返回 translated: {tr_real}"));
        }
        let translated_text = eval_page(&app, "document.body?document.body.innerText:''")
            .await?
            .as_str()
            .unwrap_or("")
            .to_string();
        let has_cjk = translated_text
            .chars()
            .any(|c| ('\u{4e00}'..='\u{9fff}').contains(&c));
        let t = Instant::now();
        step(
            &mut steps,
            "p7: translate page has Chinese",
            t,
            &json!({
                "ok": has_cjk && translated_text.trim() != "Hello world",
                "action": "translate",
                "translatedLength": translated_text.chars().count(),
                "translatedText": translated_text
            }),
        );
        if !has_cjk || translated_text.trim() == "Hello world" {
            return Err(format!("P7 translate 页面未出现中文译文: {translated_text}"));
        }
        let t = Instant::now();
        let tr_restore = call(&app, "translate", json!({ "targetLang": "zh-CN" })).await?;
        step(&mut steps, "p7: translate restore original", t, &tr_restore);
        let restored_text = eval_page(&app, "document.body?document.body.innerText:''")
            .await?
            .as_str()
            .unwrap_or("")
            .to_string();
        if tr_restore.get("ok").and_then(Value::as_bool) != Some(true)
            || tr_restore.get("state").and_then(Value::as_str) != Some("restored")
            || !restored_text.contains("Hello world")
        {
            return Err(format!(
                "P7 translate 恢复原文失败: res={tr_restore} text={restored_text}"
            ));
        }
        let _ = call(&app, "reload", json!({})).await?;
        if !wait_selftest_page_at(&app, "/", 60).await {
            return Err("P7 translate 测试后重载自检页失败".to_string());
        }

        // ---- D. print: 真实调起原生打印窗口,捕获并在受控自检中立即关闭 ----
        #[cfg(target_os = "windows")]
        let print_before: Vec<isize> = selftest_top_windows()
            .into_iter()
            .map(|w| w.hwnd)
            .collect();
        #[cfg(target_os = "windows")]
        let print_preview_found = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        #[cfg(target_os = "windows")]
        let print_closer = {
            let before = print_before.clone();
            let found_flag = print_preview_found.clone();
            Some(thread::spawn(move || -> Vec<Value> {
                let deadline = Instant::now() + Duration::from_secs(4);
                let mut target: Option<(isize, u32, String, String)> = None;
                while Instant::now() < deadline {
                    thread::sleep(Duration::from_millis(80));
                    for w in selftest_top_windows() {
                        if before.contains(&w.hwnd) || w.top || !w.visible || w.title.trim().is_empty() {
                            continue;
                        }
                        // WebView2 浏览器打印预览是在当前 WebView2 窗口内新出现的
                        // Chrome_RenderWidgetHostHWND 子窗口,不是独立顶层窗口。
                        if w.class == "Chrome_RenderWidgetHostHWND" {
                            target = Some((w.hwnd, w.pid, w.class.clone(), w.title.clone()));
                            break;
                        }
                    }
                    if target.is_some() {
                        break;
                    }
                }
                if let Some((hwnd, pid, class, title)) = target {
                    found_flag.store(true, std::sync::atomic::Ordering::SeqCst);
                    // 让预览真正绘制并留出时间给自检验证「预览打开期间页面被模态阻塞」。
                    thread::sleep(Duration::from_millis(2500));
                    close_top_window(hwnd);
                    vec![json!({
                        "hwnd": hwnd.to_string(),
                        "pid": pid,
                        "class": class,
                        "title": title,
                        "top": false,
                        "visible": true,
                        "closed": true
                    })]
                } else {
                    Vec::new()
                }
            }))
        };
        #[cfg(not(target_os = "windows"))]
        let print_closer: Option<thread::JoinHandle<Vec<Value>>> = None;

        let t = Instant::now();
        let print_res = match call(&app, "print", json!({})).await {
            Ok(v) => v,
            Err(e) => json!({ "ok": false, "action": "print", "error": e }),
        };
        step(&mut steps, "p7: print action", t, &print_res);
        #[cfg(target_os = "windows")]
        {
            let wait_start = Instant::now();
            while !print_preview_found.load(std::sync::atomic::Ordering::SeqCst)
                && wait_start.elapsed() < Duration::from_millis(2000)
            {
                tokio::time::sleep(Duration::from_millis(40)).await;
            }
        }
        let preview_was_open = {
            #[cfg(target_os = "windows")]
            {
                print_preview_found.load(std::sync::atomic::Ordering::SeqCst)
            }
            #[cfg(not(target_os = "windows"))]
            {
                false
            }
        };
        let t = Instant::now();
        let eval_probe = if preview_was_open {
            tokio::time::sleep(Duration::from_millis(250)).await;
            let wv = if crate::embedded_browser_dock::has_tabs(&app) {
                crate::embedded_browser_dock::active_webview(&app)
            } else {
                crate::embedded_browser::active_webview(&app)
            };
            if let Some(wv) = wv {
                crate::embedded_browser_agent::eval_json_on(&wv, "1+1", Duration::from_millis(300)).await
            } else {
                Err("预览打开期间没有活动页".to_string())
            }
        } else {
            Err("未观察到打印预览窗口".to_string())
        };
        step(
            &mut steps,
            "p7: print preview opened and page responsive",
            t,
            &json!({
                "ok": preview_was_open,
                "action": "print",
                "previewSeen": preview_was_open,
                "pageResponsiveWhilePreviewOpen": eval_probe.is_ok(),
                "probeOk": eval_probe.is_ok(),
                "probeValue": eval_probe.as_ref().ok(),
                "probeError": eval_probe.as_ref().err().cloned().unwrap_or_default()
            }),
        );
        let print_windows = print_closer.map(|h| h.join().unwrap_or_default()).unwrap_or_default();
        log::info!(
            "[selftest] P7 print preview windows={}",
            serde_json::to_string(&print_windows).unwrap_or_default()
        );
        let print_closed_count = print_windows
            .iter()
            .filter(|w| w.get("closed").and_then(Value::as_bool) == Some(true))
            .count();
        step(
            &mut steps,
            "p7: print preview observed and closed",
            Instant::now(),
            &json!({
                "ok": print_closed_count > 0,
                "action": "print",
                "windowCount": print_windows.len(),
                "closedCount": print_closed_count,
                "windows": print_windows
            }),
        );
        if print_res.get("ok").and_then(Value::as_bool) != Some(true) {
            return Err(format!("P7 print 动作未返回成功: {print_res}"));
        }
        if print_closed_count == 0 {
            return Err(format!(
                "P7 print 未观察到原生打印预览窗口: printRes={} observed={}",
                print_res,
                serde_json::to_string(&print_windows).unwrap_or_default()
            ));
        }
        if !preview_was_open {
            return Err("P7 print 未在调用后及时观察到浏览器打印预览窗口".to_string());
        }
        let t = Instant::now();
        let page_alive = wait_selftest_page_at(&app, "/", 30).await;
        let page_path = eval_page(&app, "location.pathname").await.unwrap_or(Value::Null);
        step(
            &mut steps,
            "p7: page alive after print dialog closed",
            t,
            &json!({ "ok": page_alive, "action": "print", "path": page_path }),
        );
        if !page_alive {
            return Err("P7 关闭打印窗口后自检页无响应".to_string());
        }

        Ok::<(), String>(())
    })
    .await?;

    // ===== P8(2026-12-27): tabs 全操作 / scroll 真实位移 / workflow 元配置 / downloads 控制 =====
    Box::pin(async {
        let p8_stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let tab_ids = |v: &Value| -> Vec<u64> {
            v.get("window")
                .and_then(|w| w.get("tabs"))
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(|t| t.get("id").and_then(Value::as_u64))
                        .collect()
                })
                .unwrap_or_default()
        };
        let find_tab = |v: &Value, id: u64| -> Option<Value> {
            v.get("window")
                .and_then(|w| w.get("tabs"))
                .and_then(Value::as_array)
                .and_then(|arr| {
                    arr.iter()
                        .find(|t| t.get("id").and_then(Value::as_u64) == Some(id))
                        .cloned()
                })
        };

        // ---- A. scroll 真实滚动位移（不只调用无断言）----
        let _ = eval_page(&app, "window.scrollTo(0, 0); 'top'").await?;
        tokio::time::sleep(Duration::from_millis(100)).await;
        let t = Instant::now();
        let scroll_down = call(&app, "scroll", json!({ "direction": "down", "amount": 600 })).await?;
        tokio::time::sleep(Duration::from_millis(120)).await;
        let y_down = eval_page(&app, "window.scrollY").await?.as_f64().unwrap_or(0.0);
        let scroll_down_ok = scroll_down.get("ok").and_then(Value::as_bool) == Some(true) && y_down >= 120.0;
        step(
            &mut steps,
            "p8: scroll down moves viewport",
            t,
            &json!({
                "ok": scroll_down_ok,
                "action": "scroll",
                "direction": "down",
                "scrollY": y_down,
                "result": scroll_down
            }),
        );
        let t = Instant::now();
        let scroll_up = call(&app, "scroll", json!({ "direction": "up", "amount": 600 })).await?;
        tokio::time::sleep(Duration::from_millis(120)).await;
        let y_up = eval_page(&app, "window.scrollY").await?.as_f64().unwrap_or(0.0);
        let scroll_up_ok = scroll_up.get("ok").and_then(Value::as_bool) == Some(true)
            && y_up + 80.0 <= y_down;
        step(
            &mut steps,
            "p8: scroll up returns viewport",
            t,
            &json!({
                "ok": scroll_up_ok,
                "action": "scroll",
                "direction": "up",
                "scrollY": y_up,
                "previousScrollY": y_down,
                "result": scroll_up
            }),
        );
        if !scroll_down_ok || !scroll_up_ok {
            return Err(format!(
                "P8 scroll 位移断言失败: downOk={scroll_down_ok} yDown={y_down} upOk={scroll_up_ok} yUp={y_up}"
            ));
        }

        // ---- B. tabs 全操作 ----
        let t = Instant::now();
        let tabs_list = call(&app, "tabs", json!({ "operation": "list" })).await?;
        let list_ids = tab_ids(&tabs_list);
        let list_matches = tabs_list
            .get("matches")
            .and_then(Value::as_array)
            .map(|a| a.len())
            .unwrap_or(0);
        let tabs_list_ok = tabs_list.get("ok").and_then(Value::as_bool) == Some(true)
            && !list_ids.is_empty()
            && list_matches == list_ids.len();
        step(
            &mut steps,
            "p8: tabs list",
            t,
            &json!({
                "ok": tabs_list_ok,
                "action": "tabs",
                "operation": "list",
                "tabCount": list_ids.len(),
                "matchCount": list_matches,
                "active": tabs_list.get("window").and_then(|w| w.get("active")).cloned().unwrap_or(Value::Null)
            }),
        );
        if !tabs_list_ok {
            return Err(format!("P8 tabs list 失败: {tabs_list}"));
        }
        let orig_tab = tabs_list
            .get("window")
            .and_then(|w| w.get("active"))
            .and_then(Value::as_u64)
            .ok_or_else(|| "P8 tabs list 未返回活动标签".to_string())?;
        if !list_ids.contains(&orig_tab) {
            return Err(format!("P8 tabs list 活动标签 {orig_tab} 不在列表: {list_ids:?}"));
        }

        let t = Instant::now();
        let search_hit = call(&app, "tabs", json!({ "operation": "search", "query": "127.0.0.1" })).await?;
        let hit_count = search_hit
            .get("matches")
            .and_then(Value::as_array)
            .map(|a| a.len())
            .unwrap_or(0);
        let search_miss = call(
            &app,
            "tabs",
            json!({ "operation": "search", "query": "p8-no-such-tab-xyz" }),
        )
        .await?;
        let miss_count = search_miss
            .get("matches")
            .and_then(Value::as_array)
            .map(|a| a.len())
            .unwrap_or(0);
        let search_ok = search_hit.get("ok").and_then(Value::as_bool) == Some(true)
            && search_miss.get("ok").and_then(Value::as_bool) == Some(true)
            && hit_count >= 1
            && miss_count == 0;
        step(
            &mut steps,
            "p8: tabs search hit and miss",
            t,
            &json!({
                "ok": search_ok,
                "action": "tabs",
                "operation": "search",
                "hitCount": hit_count,
                "missCount": miss_count
            }),
        );
        if !search_ok {
            return Err(format!(
                "P8 tabs search 断言失败: hit={hit_count} miss={miss_count} hitRaw={search_hit} missRaw={search_miss}"
            ));
        }

        let t = Instant::now();
        let tab_only = call(&app, "tabs", json!({ "operation": "close_others", "tabId": orig_tab })).await?;
        let only_ids = tab_ids(&tab_only);
        let close_others_ok = tab_only.get("ok").and_then(Value::as_bool) == Some(true)
            && only_ids == vec![orig_tab];
        step(
            &mut steps,
            "p8: tabs close_others keeps target",
            t,
            &json!({
                "ok": close_others_ok,
                "action": "tabs",
                "operation": "close_others",
                "tabIds": only_ids
            }),
        );
        if !close_others_ok {
            return Err(format!("P8 tabs close_others 失败: ids={only_ids:?} raw={tab_only}"));
        }

        let extra_url = format!("{p6_origin}/?p8=new");
        let t = Instant::now();
        let tab_new = call(&app, "tabs", json!({ "operation": "new", "url": extra_url })).await?;
        let new_id = tab_new
            .get("window")
            .and_then(|w| w.get("active"))
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let new_url = tab_new
            .get("window")
            .and_then(|w| w.get("url"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let new_ok = tab_new.get("ok").and_then(Value::as_bool) == Some(true)
            && new_id != 0
            && new_id != orig_tab
            && tab_ids(&tab_new).len() == 2
            && new_url.contains("p8=new");
        step(
            &mut steps,
            "p8: tabs new creates active tab",
            t,
            &json!({
                "ok": new_ok,
                "action": "tabs",
                "operation": "new",
                "newTabId": new_id,
                "url": new_url,
                "tabIds": tab_ids(&tab_new)
            }),
        );
        if !new_ok {
            return Err(format!("P8 tabs new 失败: {tab_new}"));
        }

        let t = Instant::now();
        let tab_dup = call(&app, "tabs", json!({ "operation": "duplicate", "tabId": new_id })).await?;
        let dup_id = tab_dup
            .get("window")
            .and_then(|w| w.get("active"))
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let dup_url = tab_dup
            .get("window")
            .and_then(|w| w.get("url"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let dup_ok = tab_dup.get("ok").and_then(Value::as_bool) == Some(true)
            && dup_id != 0
            && dup_id != new_id
            && dup_id != orig_tab
            && tab_ids(&tab_dup).len() == 3
            && dup_url.contains("p8=new");
        step(
            &mut steps,
            "p8: tabs duplicate copies active tab",
            t,
            &json!({
                "ok": dup_ok,
                "action": "tabs",
                "operation": "duplicate",
                "sourceTabId": new_id,
                "dupTabId": dup_id,
                "url": dup_url,
                "tabIds": tab_ids(&tab_dup)
            }),
        );
        if !dup_ok {
            return Err(format!("P8 tabs duplicate 失败: {tab_dup}"));
        }

        let t = Instant::now();
        let tab_switch = call(&app, "tabs", json!({ "operation": "switch", "tabId": orig_tab })).await?;
        let switch_active = tab_switch
            .get("window")
            .and_then(|w| w.get("active"))
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let switch_ok = tab_switch.get("ok").and_then(Value::as_bool) == Some(true)
            && switch_active == orig_tab
            && tab_ids(&tab_switch).len() == 3;
        step(
            &mut steps,
            "p8: tabs switch activates target",
            t,
            &json!({
                "ok": switch_ok,
                "action": "tabs",
                "operation": "switch",
                "active": switch_active,
                "tabIds": tab_ids(&tab_switch)
            }),
        );
        if !switch_ok {
            return Err(format!("P8 tabs switch 失败: {tab_switch}"));
        }

        for (op, expect_muted) in [
            ("mute", true),
            ("unmute", false),
            ("toggle-mute", true),
            ("toggle-mute", false),
        ] {
            let t = Instant::now();
            let r = call(&app, "tabs", json!({ "operation": op, "tabId": orig_tab })).await?;
            let muted = find_tab(&r, orig_tab)
                .and_then(|tab| tab.get("muted").and_then(Value::as_bool))
                .unwrap_or(!expect_muted);
            let op_ok = r.get("ok").and_then(Value::as_bool) == Some(true) && muted == expect_muted;
            step(
                &mut steps,
                &format!("p8: tabs {op} -> muted={expect_muted}"),
                t,
                &json!({
                    "ok": op_ok,
                    "action": "tabs",
                    "operation": op,
                    "tabId": orig_tab,
                    "muted": muted
                }),
            );
            if !op_ok {
                return Err(format!("P8 tabs {op} 断言失败: muted={muted} expect={expect_muted} raw={r}"));
            }
        }

        for (op, expect_pinned, tag) in [
            ("pin", true, "pin"),
            ("unpin", false, "unpin"),
            ("toggle-pin", true, "toggle-pin"),
            ("unpin", false, "unpin-restore"),
        ] {
            let t = Instant::now();
            let r = call(&app, "tabs", json!({ "operation": op, "tabId": orig_tab })).await?;
            let pinned = find_tab(&r, orig_tab)
                .and_then(|tab| tab.get("pinned").and_then(Value::as_bool))
                .unwrap_or(!expect_pinned);
            let ids = tab_ids(&r);
            let first_id = ids.first().copied().unwrap_or(0);
            let op_ok = r.get("ok").and_then(Value::as_bool) == Some(true)
                && pinned == expect_pinned
                && (!expect_pinned || first_id == orig_tab);
            step(
                &mut steps,
                &format!("p8: tabs {tag} -> pinned={expect_pinned}"),
                t,
                &json!({
                    "ok": op_ok,
                    "action": "tabs",
                    "operation": op,
                    "tabId": orig_tab,
                    "pinned": pinned,
                    "tabIds": ids
                }),
            );
            if !op_ok {
                return Err(format!(
                    "P8 tabs {op} 断言失败: pinned={pinned} expect={expect_pinned} ids={ids:?} raw={r}"
                ));
            }
        }

        let t = Instant::now();
        let order_now = call(&app, "tabs", json!({ "operation": "list" })).await?;
        let order_before = tab_ids(&order_now);
        let mut reversed = order_before.clone();
        reversed.reverse();
        let reorder_r1 = call(&app, "tabs", json!({ "operation": "reorder", "ids": reversed })).await?;
        let mut order_flat = vec![orig_tab, new_id, dup_id];
        order_flat.retain(|id| order_before.contains(id));
        let reorder_r2 = call(&app, "tabs", json!({ "operation": "reorder", "ids": order_flat })).await?;
        let reorder_ok = order_before.len() == 3
            && reorder_r1.get("ok").and_then(Value::as_bool) == Some(true)
            && tab_ids(&reorder_r1) == reversed
            && reorder_r2.get("ok").and_then(Value::as_bool) == Some(true)
            && tab_ids(&reorder_r2) == order_flat;
        step(
            &mut steps,
            "p8: tabs reorder applies requested ids",
            t,
            &json!({
                "ok": reorder_ok,
                "action": "tabs",
                "operation": "reorder",
                "before": order_before,
                "reversed": reversed,
                "restored": order_flat
            }),
        );
        if !reorder_ok {
            return Err(format!(
                "P8 tabs reorder 失败: before={order_before:?} r1={reorder_r1} r2={reorder_r2}"
            ));
        }

        let t = Instant::now();
        let tab_close = call(&app, "tabs", json!({ "operation": "close", "tabId": dup_id })).await?;
        let ids_after_close = tab_ids(&tab_close);
        let close_ok = tab_close.get("ok").and_then(Value::as_bool) == Some(true)
            && ids_after_close.len() == 2
            && !ids_after_close.contains(&dup_id);
        step(
            &mut steps,
            "p8: tabs close removes target",
            t,
            &json!({
                "ok": close_ok,
                "action": "tabs",
                "operation": "close",
                "closedTabId": dup_id,
                "tabIds": ids_after_close
            }),
        );
        if !close_ok {
            return Err(format!("P8 tabs close 失败: {tab_close}"));
        }

        let t = Instant::now();
        let tab_reopen = call(&app, "tabs", json!({ "operation": "reopen" })).await?;
        let reopened_id = tab_reopen
            .get("window")
            .and_then(|w| w.get("active"))
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let reopened_url = tab_reopen
            .get("window")
            .and_then(|w| w.get("url"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let reopen_ok = tab_reopen.get("ok").and_then(Value::as_bool) == Some(true)
            && reopened_id != 0
            && reopened_id != dup_id
            && tab_ids(&tab_reopen).len() == 3
            && tab_ids(&tab_reopen).contains(&reopened_id)
            && reopened_url.contains("p8=new");
        step(
            &mut steps,
            "p8: tabs reopen restores closed tab",
            t,
            &json!({
                "ok": reopen_ok,
                "action": "tabs",
                "operation": "reopen",
                "reopenedTabId": reopened_id,
                "url": reopened_url,
                "tabIds": tab_ids(&tab_reopen)
            }),
        );
        if !reopen_ok {
            return Err(format!("P8 tabs reopen 失败: {tab_reopen}"));
        }

        let _ = call(
            &app,
            "tabs",
            json!({ "operation": "reorder", "ids": [orig_tab, new_id, reopened_id] }),
        )
        .await?;
        let t = Instant::now();
        let tab_close_right = call(&app, "tabs", json!({ "operation": "close_right", "tabId": orig_tab })).await?;
        let ids_after_right = tab_ids(&tab_close_right);
        let close_right_ok = tab_close_right.get("ok").and_then(Value::as_bool) == Some(true)
            && ids_after_right == vec![orig_tab];
        step(
            &mut steps,
            "p8: tabs close_right keeps left side",
            t,
            &json!({
                "ok": close_right_ok,
                "action": "tabs",
                "operation": "close_right",
                "keptTabId": orig_tab,
                "tabIds": ids_after_right
            }),
        );
        if !close_right_ok {
            return Err(format!("P8 tabs close_right 失败: ids={ids_after_right:?} raw={tab_close_right}"));
        }
        if let Err(err) = call(&app, "tabs", json!({ "operation": "switch", "tabId": orig_tab })).await {
            return Err(format!("P8 tabs 收尾切回原标签失败: {err}"));
        }
        tokio::time::sleep(Duration::from_millis(160)).await;
        if !wait_selftest_page_at(&app, "/", 25).await {
            return Err("P8 tabs 操作后自检页未恢复可操作状态".to_string());
        }

        // ---- C. workflow 元操作：list/get/update(改名+重试+定时)/schedule 关闭/delete ----
        let wf_name = format!("P8工作流-{p8_stamp}");
        let wf_rename = format!("P8工作流改名-{p8_stamp}");
        let t = Instant::now();
        let wf_start = call(
            &app,
            "workflow",
            json!({ "operation": "record_start", "name": wf_name }),
        )
        .await?;
        let wf_start_ok = wf_start.get("ok").and_then(Value::as_bool) == Some(true)
            && wf_start.get("recording").and_then(Value::as_bool) == Some(true);
        step(
            &mut steps,
            "p8: workflow record_start for meta ops",
            t,
            &wf_start,
        );
        if !wf_start_ok {
            return Err(format!("P8 workflow record_start 失败: {wf_start}"));
        }
        let _ = call(
            &app,
            "type",
            json!({ "selector": "#kw", "text": "P8元配置", "clear": true }),
        )
        .await?;
        let _ = call(&app, "click", json!({ "selector": "#go" })).await?;
        tokio::time::sleep(Duration::from_millis(200)).await;
        let t = Instant::now();
        let wf_stop = call(
            &app,
            "workflow",
            json!({ "operation": "record_stop", "save": true }),
        )
        .await?;
        let wf_id = wf_stop
            .get("workflow")
            .and_then(|w| w.get("id"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let wf_stop_ok = wf_stop.get("ok").and_then(Value::as_bool) == Some(true)
            && wf_stop.get("saved").and_then(Value::as_bool) == Some(true)
            && !wf_id.is_empty()
            && wf_stop.get("steps").and_then(Value::as_u64).unwrap_or(0) >= 2;
        step(&mut steps, "p8: workflow record_stop saved meta target", t, &wf_stop);
        if !wf_stop_ok {
            return Err(format!("P8 workflow record_stop 失败: {wf_stop}"));
        }

        let t = Instant::now();
        let wf_list = call(&app, "workflow", json!({ "operation": "list" })).await?;
        let list_has_wf = wf_list
            .get("workflows")
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter()
                    .any(|w| w.get("id").and_then(Value::as_str) == Some(wf_id.as_str()))
            })
            .unwrap_or(false);
        let wf_get = call(&app, "workflow", json!({ "operation": "get", "id": wf_id })).await?;
        let get_steps = wf_get
            .get("workflow")
            .and_then(|w| w.get("steps"))
            .and_then(Value::as_array)
            .map(|a| a.len())
            .unwrap_or(0);
        let wf_list_get_ok = wf_list.get("ok").and_then(Value::as_bool) == Some(true)
            && wf_get.get("ok").and_then(Value::as_bool) == Some(true)
            && list_has_wf
            && wf_get
                .get("workflow")
                .and_then(|w| w.get("id"))
                .and_then(Value::as_str)
                == Some(wf_id.as_str())
            && get_steps >= 2;
        step(
            &mut steps,
            "p8: workflow list and get",
            t,
            &json!({
                "ok": wf_list_get_ok,
                "action": "workflow",
                "listHasTarget": list_has_wf,
                "getSteps": get_steps,
                "workflowId": wf_id
            }),
        );
        if !wf_list_get_ok {
            return Err(format!(
                "P8 workflow list/get 失败: list={wf_list} get={wf_get}"
            ));
        }

        let t = Instant::now();
        let wf_update = call(
            &app,
            "workflow",
            json!({
                "operation": "update",
                "id": wf_id,
                "newName": wf_rename,
                "description": "P8 元配置自检",
                "retry": { "maxRetries": 1, "retryDelayMs": 50 },
                "schedule": { "everySecs": 60, "enabled": true }
            }),
        )
        .await?;
        let updated_wf = wf_update.get("workflow").cloned().unwrap_or(Value::Null);
        let upd_sched = updated_wf.get("schedule").cloned().unwrap_or(Value::Null);
        let upd_next = upd_sched
            .get("nextRunAt")
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let update_ok = wf_update.get("ok").and_then(Value::as_bool) == Some(true)
            && updated_wf.get("name").and_then(Value::as_str) == Some(wf_rename.as_str())
            && updated_wf.get("description").and_then(Value::as_str) == Some("P8 元配置自检")
            && updated_wf
                .get("retry")
                .and_then(|r| r.get("maxRetries"))
                .and_then(Value::as_u64)
                == Some(1)
            && upd_sched.get("everySecs").and_then(Value::as_u64) == Some(60)
            && upd_sched.get("enabled").and_then(Value::as_bool) == Some(true)
            && upd_next > 0;
        step(
            &mut steps,
            "p8: workflow update rename retry schedule",
            t,
            &json!({
                "ok": update_ok,
                "action": "workflow",
                "operation": "update",
                "name": updated_wf.get("name"),
                "retry": updated_wf.get("retry"),
                "schedule": upd_sched
            }),
        );
        if !update_ok {
            return Err(format!("P8 workflow update 失败: {wf_update}"));
        }
        let wf_get_by_name = call(
            &app,
            "workflow",
            json!({ "operation": "get", "name": wf_rename }),
        )
        .await?;
        let get_by_name_ok = wf_get_by_name.get("ok").and_then(Value::as_bool) == Some(true)
            && wf_get_by_name
                .get("workflow")
                .and_then(|w| w.get("id"))
                .and_then(Value::as_str)
                == Some(wf_id.as_str());
        step(
            &mut steps,
            "p8: workflow get by renamed name",
            Instant::now(),
            &json!({ "ok": get_by_name_ok, "action": "workflow", "operation": "get", "workflowId": wf_id }),
        );
        if !get_by_name_ok {
            return Err(format!("P8 workflow get by name 失败: {wf_get_by_name}"));
        }

        let t = Instant::now();
        let wf_disable = call(
            &app,
            "workflow",
            json!({
                "operation": "schedule",
                "id": wf_id,
                "everySecs": 120,
                "enabled": false
            }),
        )
        .await?;
        let disable_sched = wf_disable
            .get("workflow")
            .and_then(|w| w.get("schedule"))
            .cloned()
            .unwrap_or(Value::Null);
        let disable_ok = wf_disable.get("ok").and_then(Value::as_bool) == Some(true)
            && disable_sched.get("everySecs").and_then(Value::as_u64) == Some(120)
            && disable_sched.get("enabled").and_then(Value::as_bool) == Some(false)
            && disable_sched.get("nextRunAt").and_then(Value::as_u64) == Some(0);
        step(
            &mut steps,
            "p8: workflow schedule disabled clears nextRunAt",
            t,
            &json!({
                "ok": disable_ok,
                "action": "workflow",
                "operation": "schedule",
                "schedule": disable_sched
            }),
        );
        if !disable_ok {
            return Err(format!("P8 workflow schedule disable 失败: {wf_disable}"));
        }

        let t = Instant::now();
        let wf_clear_sched = call(
            &app,
            "workflow",
            json!({ "operation": "schedule", "id": wf_id, "schedule": Value::Null }),
        )
        .await?;
        let cleared_schedule_gone = wf_clear_sched
            .get("workflow")
            .map(|w| w.get("schedule").map(Value::is_null).unwrap_or(true))
            .unwrap_or(false);
        let clear_sched_ok = wf_clear_sched.get("ok").and_then(Value::as_bool) == Some(true)
            && cleared_schedule_gone;
        step(
            &mut steps,
            "p8: workflow schedule null removes schedule",
            t,
            &json!({
                "ok": clear_sched_ok,
                "action": "workflow",
                "operation": "schedule",
                "scheduleFieldPresent": !cleared_schedule_gone
            }),
        );
        if !clear_sched_ok {
            return Err(format!("P8 workflow schedule null 失败: {wf_clear_sched}"));
        }

        let t = Instant::now();
        let wf_delete = call(
            &app,
            "workflow",
            json!({ "operation": "delete", "id": wf_id }),
        )
        .await?;
        let wf_list_after = call(&app, "workflow", json!({ "operation": "list" })).await?;
        let still_listed = wf_list_after
            .get("workflows")
            .and_then(Value::as_array)
            .map(|arr| {
                arr.iter()
                    .any(|w| w.get("id").and_then(Value::as_str) == Some(wf_id.as_str()))
            })
            .unwrap_or(true);
        let delete_ok = wf_delete.get("ok").and_then(Value::as_bool) == Some(true) && !still_listed;
        step(
            &mut steps,
            "p8: workflow delete removes workflow",
            t,
            &json!({
                "ok": delete_ok,
                "action": "workflow",
                "operation": "delete",
                "workflowId": wf_id,
                "stillListed": still_listed
            }),
        );
        if !delete_ok {
            return Err(format!("P8 workflow delete 失败: delete={wf_delete} list={wf_list_after}"));
        }

        // ---- D. downloads 真机暂停/继续/取消（慢速下载端点提供真实传输窗口）----
        let t = Instant::now();
        let dl_list0 = call(&app, "downloads", json!({ "operation": "list" })).await?;
        let dl_list0_ok = dl_list0.get("ok").and_then(Value::as_bool) == Some(true)
            && dl_list0
                .get("data")
                .and_then(|d| d.get("downloads"))
                .and_then(Value::as_array)
                .is_some();
        step(
            &mut steps,
            "p8: downloads list",
            t,
            &json!({ "ok": dl_list0_ok, "action": "downloads", "operation": "list" }),
        );
        if !dl_list0_ok {
            return Err(format!("P8 downloads list 失败: {dl_list0}"));
        }
        let _ = eval_page(
            &app,
            "(function(){var a=document.createElement('a');a.href='/slow-download/p8-large.bin';a.download='p8-large.bin';document.body.appendChild(a);a.click();a.remove();return 'clicked';})()",
        )
        .await?;
        let find_download = |v: &Value, needle: &str| -> Option<Value> {
            v.get("data")
                .and_then(|d| d.get("downloads"))
                .and_then(Value::as_array)
                .and_then(|arr| {
                    arr.iter()
                        .find(|d| {
                            d.get("url")
                                .and_then(Value::as_str)
                                .map(|u| u.contains(needle))
                                .unwrap_or(false)
                        })
                        .cloned()
                })
        };
        let find_download_id = |v: &Value, id: &str| -> Option<Value> {
            v.get("data")
                .and_then(|d| d.get("downloads"))
                .and_then(Value::as_array)
                .and_then(|arr| {
                    arr.iter()
                        .find(|d| d.get("id").and_then(Value::as_str) == Some(id))
                        .cloned()
                })
        };
        let mut dl_started = Value::Null;
        for _ in 0..50 {
            tokio::time::sleep(Duration::from_millis(100)).await;
            let listing = call(&app, "downloads", json!({ "operation": "list" })).await?;
            if let Some(item) = find_download(&listing, "p8-large.bin") {
                dl_started = item;
                break;
            }
        }
        let dl_id = dl_started
            .get("id")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let dl_path = dl_started
            .get("path")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        // 等真实字节开始落盘再暂停，避免 0 字节瞬间只验证到状态位。
        let mut dl_progress = dl_started.clone();
        for _ in 0..40 {
            if !dl_id.is_empty()
                && dl_progress
                    .get("received")
                    .and_then(Value::as_i64)
                    .unwrap_or(0)
                    > 0
            {
                break;
            }
            tokio::time::sleep(Duration::from_millis(120)).await;
            let listing = call(&app, "downloads", json!({ "operation": "list" })).await?;
            if let Some(item) = find_download_id(&listing, &dl_id) {
                dl_progress = item;
            }
        }
        let received_start = dl_progress
            .get("received")
            .and_then(Value::as_i64)
            .unwrap_or(0);
        let dl_total = dl_progress
            .get("total")
            .and_then(Value::as_i64)
            .unwrap_or(0);
        let dl_started_ok = !dl_id.is_empty()
            && dl_progress.get("state").and_then(Value::as_str) == Some("progress")
            && received_start > 0
            && dl_total >= 8_000_000;
        let t = Instant::now();
        step(
            &mut steps,
            "p8: downloads slow task started",
            t,
            &json!({
                "ok": dl_started_ok,
                "action": "downloads",
                "operation": "list",
                "download": dl_progress
            }),
        );
        if !dl_started_ok {
            return Err(format!(
                "P8 慢速下载任务未进入带进度状态: id={dl_id} received={received_start} total={dl_total} item={dl_progress}"
            ));
        }

        let t = Instant::now();
        let dl_pause = call(
            &app,
            "downloads",
            json!({ "operation": "pause", "id": dl_id }),
        )
        .await?;
        let paused_item = find_download_id(&dl_pause, &dl_id).unwrap_or(Value::Null);
        let pause_ok = dl_pause.get("ok").and_then(Value::as_bool) == Some(true)
            && paused_item.get("paused").and_then(Value::as_bool) == Some(true)
            && paused_item.get("state").and_then(Value::as_str) == Some("progress");
        step(
            &mut steps,
            "p8: downloads pause marks paused",
            t,
            &json!({
                "ok": pause_ok,
                "action": "downloads",
                "operation": "pause",
                "download": paused_item
            }),
        );
        if !pause_ok {
            return Err(format!("P8 downloads pause 失败: {dl_pause}"));
        }
        // 暂停后连续两次采进度：真暂停时 BytesReceived 应基本不再增长（最多容忍一个在途分块）。
        let t = Instant::now();
        tokio::time::sleep(Duration::from_millis(250)).await;
        let l1 = call(&app, "downloads", json!({ "operation": "list" })).await?;
        let received_paused_1 = find_download_id(&l1, &dl_id)
            .and_then(|i| i.get("received").and_then(Value::as_i64))
            .unwrap_or(-1);
        tokio::time::sleep(Duration::from_millis(350)).await;
        let l2 = call(&app, "downloads", json!({ "operation": "list" })).await?;
        let paused_after = find_download_id(&l2, &dl_id).unwrap_or(Value::Null);
        let received_paused_2 = paused_after
            .get("received")
            .and_then(Value::as_i64)
            .unwrap_or(-1);
        let pause_halts_ok = received_paused_1 >= 0
            && received_paused_2 >= received_paused_1
            && received_paused_2 - received_paused_1 <= 65_536
            && paused_after.get("paused").and_then(Value::as_bool) == Some(true);
        step(
            &mut steps,
            "p8: downloads pause halts progress",
            t,
            &json!({
                "ok": pause_halts_ok,
                "action": "downloads",
                "operation": "list",
                "receivedBefore": received_start,
                "settledA": received_paused_1,
                "settledB": received_paused_2,
                "download": paused_after
            }),
        );
        if !pause_halts_ok {
            return Err(format!(
                "P8 downloads 暂停后进度仍在增长: receivedBefore={received_start} settledA={received_paused_1} settledB={received_paused_2} item={paused_after}"
            ));
        }

        let t = Instant::now();
        let dl_resume = call(
            &app,
            "downloads",
            json!({ "operation": "resume", "id": dl_id }),
        )
        .await?;
        let resumed_item = find_download_id(&dl_resume, &dl_id).unwrap_or(Value::Null);
        let mut resumed_after = resumed_item.clone();
        let mut received_resumed = resumed_after
            .get("received")
            .and_then(Value::as_i64)
            .unwrap_or(-1);
        for _ in 0..30 {
            if resumed_after.get("state").and_then(Value::as_str) != Some("progress")
                || received_resumed > received_paused_2
            {
                break;
            }
            tokio::time::sleep(Duration::from_millis(160)).await;
            let listing = call(&app, "downloads", json!({ "operation": "list" })).await?;
            if let Some(item) = find_download_id(&listing, &dl_id) {
                received_resumed = item
                    .get("received")
                    .and_then(Value::as_i64)
                    .unwrap_or(received_resumed);
                resumed_after = item;
            }
        }
        let resume_ok = dl_resume.get("ok").and_then(Value::as_bool) == Some(true)
            && resumed_item.get("paused").and_then(Value::as_bool) == Some(false)
            && resumed_item.get("state").and_then(Value::as_str) == Some("progress")
            && received_resumed > received_paused_2;
        step(
            &mut steps,
            "p8: downloads resume continues transfer",
            t,
            &json!({
                "ok": resume_ok,
                "action": "downloads",
                "operation": "resume",
                "receivedPaused": received_paused_2,
                "receivedAfterResume": received_resumed,
                "download": resumed_after
            }),
        );
        if !resume_ok {
            return Err(format!(
                "P8 downloads resume 后进度未继续增长: paused={received_paused_2} after={received_resumed} resumeRaw={dl_resume} last={resumed_after}"
            ));
        }

        let t = Instant::now();
        let dl_cancel = call(
            &app,
            "downloads",
            json!({ "operation": "cancel", "id": dl_id }),
        )
        .await?;
        let canceled_item = find_download_id(&dl_cancel, &dl_id).unwrap_or(Value::Null);
        let cancel_ok = dl_cancel.get("ok").and_then(Value::as_bool) == Some(true)
            && canceled_item.get("state").and_then(Value::as_str) == Some("interrupted")
            && canceled_item.get("paused").and_then(Value::as_bool) == Some(false);
        step(
            &mut steps,
            "p8: downloads cancel marks interrupted",
            t,
            &json!({
                "ok": cancel_ok,
                "action": "downloads",
                "operation": "cancel",
                "download": canceled_item
            }),
        );
        if !cancel_ok {
            return Err(format!("P8 downloads cancel 失败: {dl_cancel}"));
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
        let dl_file_removed = if !dl_path.is_empty() && std::path::Path::new(&dl_path).exists() {
            std::fs::remove_file(&dl_path).is_ok() || !std::path::Path::new(&dl_path).exists()
        } else {
            true
        };
        let t = Instant::now();
        let dl_clear = call(&app, "downloads", json!({ "operation": "clear" })).await?;
        let remaining_downloads = dl_clear
            .get("data")
            .and_then(|d| d.get("downloads"))
            .and_then(Value::as_array)
            .map(|a| a.len())
            .unwrap_or(usize::MAX);
        let clear_ok = dl_clear.get("ok").and_then(Value::as_bool) == Some(true)
            && remaining_downloads == 0
            && dl_file_removed;
        step(
            &mut steps,
            "p8: downloads clear removes canceled task",
            t,
            &json!({
                "ok": clear_ok,
                "action": "downloads",
                "operation": "clear",
                "remaining": remaining_downloads,
                "partialFileRemoved": dl_file_removed,
                "path": dl_path
            }),
        );
        if !clear_ok {
            return Err(format!(
                "P8 downloads clear 清理失败: remaining={remaining_downloads} fileRemoved={dl_file_removed} raw={dl_clear}"
            ));
        }

        Ok::<(), String>(())
    })
    .await?;

    // ===== P9(2026-12-27): 权限待处理请求的 allow-once/always/deny 真机闭环 + 下载打开/定位文件校验 =====
    Box::pin(async {
        let p9_stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let p9_geo_script = r#"(function(){window.__p9geo='requesting';try{navigator.geolocation.getCurrentPosition(function(){window.__p9geo='ok';},function(e){window.__p9geo='err:'+e.code;});}catch(e){window.__p9geo='throw:'+e;}return window.__p9geo;})()"#;
        let pending_has_id = |v: &Value, id: &str| -> bool {
            v.pointer("/data/pending")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .any(|item| item.get("id").and_then(Value::as_str) == Some(id))
                })
                .unwrap_or(false)
        };
        let pending_len = |v: &Value| -> usize {
            v.pointer("/data/pending")
                .and_then(Value::as_array)
                .map(|arr| arr.len())
                .unwrap_or(usize::MAX)
        };
        let permission_error_text = |v: &Value| -> String {
            v.get("error")
                .and_then(Value::as_str)
                .map(str::to_string)
                .or_else(|| {
                    v.get("code")
                        .and_then(Value::as_str)
                        .map(str::to_string)
                })
                .unwrap_or_default()
        };

        // 1) 先读当前 origin 并清空该站点权限，保证 geolocation 处于“从未决定”的默认态。
        let t = Instant::now();
        let p9_perm0 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_origin = p9_perm0
            .pointer("/data/origin")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let p9_clear0 = call(
            &app,
            "permissions",
            json!({ "operation": "clear", "origin": p9_origin }),
        )
        .await?;
        let p9_clear0_ok = !p9_origin.is_empty()
            && p9_clear0.get("ok").and_then(Value::as_bool) == Some(true);
        step(
            &mut steps,
            "p9: permissions clear before real request",
            t,
            &json!({
                "ok": p9_clear0_ok,
                "action": "permissions",
                "operation": "clear",
                "origin": p9_origin,
                "result": p9_clear0
            }),
        );
        if !p9_clear0_ok {
            return Err(format!("P9 permissions 初始清理失败: {p9_clear0}"));
        }
        tokio::time::sleep(Duration::from_millis(260)).await;

        // 2) 页面真实调用 getCurrentPosition → WebView2 触发 PermissionRequested → 待处理清单暴露请求 id。
        let t = Instant::now();
        let p9_geo0 = eval_page(&app, p9_geo_script).await?;
        let p9_pending1 = poll_pending_permission(&app, "geolocation", 40).await;
        let p9_id1 = p9_pending1
            .as_ref()
            .and_then(|p| p.get("id"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let p9_origin_matches = p9_pending1
            .as_ref()
            .and_then(|p| p.get("origin"))
            .and_then(Value::as_str)
            == Some(p9_origin.as_str());
        let p9_pending1_ok = !p9_id1.is_empty() && p9_origin_matches;
        step(
            &mut steps,
            "p9: real geolocation request appears in pending list",
            t,
            &json!({
                "ok": p9_pending1_ok,
                "action": "permissions",
                "operation": "list",
                "origin": p9_origin,
                "pageStarted": p9_geo0,
                "pending": p9_pending1
            }),
        );
        if !p9_pending1_ok {
            return Err(format!(
                "P9 未在 permissions pending 中看到真实 geolocation 请求: origin={p9_origin} pending={p9_pending1:?} page={p9_geo0}"
            ));
        }
        tokio::time::sleep(Duration::from_millis(160)).await;

        // 3) 非法 decision 必须被拒绝，且不能吞掉待处理请求（修掉先 remove 后校验的缺陷）。
        let t = Instant::now();
        let p9_bad = match call(
            &app,
            "permissions",
            json!({ "operation": "decide", "id": p9_id1, "decision": "bogus" }),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => json!({ "ok": false, "error": e }),
        };
        let p9_bad_err = permission_error_text(&p9_bad);
        let p9_still = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_still_has = pending_has_id(&p9_still, &p9_id1);
        let p9_bad_ok = p9_bad.get("ok").and_then(Value::as_bool) == Some(false)
            && p9_bad_err.contains("不支持的权限选择")
            && p9_still_has;
        step(
            &mut steps,
            "p9: invalid decision rejected without consuming pending request",
            t,
            &json!({
                "ok": p9_bad_ok,
                "action": "permissions",
                "operation": "decide",
                "error": p9_bad_err,
                "pendingStillPresent": p9_still_has
            }),
        );
        if !p9_bad_ok {
            return Err(format!(
                "P9 非法 decision 校验未按预期拦截: bad={p9_bad} pendingStill={p9_still_has} list={p9_still}"
            ));
        }

        // 4) allow-once：仅本次运行放行，页面真实重载后 permissions.query 报 granted，待处理项清除。
        let _ = eval_page(&app, "window.__p9mark='pre-reload'; 'marked'").await?;
        let t = Instant::now();
        let p9_dec1 = call(
            &app,
            "permissions",
            json!({ "operation": "decide", "id": p9_id1, "decision": "allow-once" }),
        )
        .await?;
        let p9_dec1_ok = p9_dec1.get("ok").and_then(Value::as_bool) == Some(true);
        step(
            &mut steps,
            "p9: permissions decide allow-once",
            t,
            &p9_dec1,
        );
        if !p9_dec1_ok {
            return Err(format!("P9 allow-once 决定失败: {p9_dec1}"));
        }
        let t = Instant::now();
        let p9_reloaded1 = wait_selftest_page_reloaded(&app, 40).await;
        let p9_state1 = if p9_reloaded1 {
            poll_page_permission_state(&app, "geolocation", 30).await
        } else {
            String::new()
        };
        let p9_list1 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_geo1 = p9_list1
            .pointer("/data/permissions/geolocation")
            .and_then(Value::as_bool)
            == Some(true);
        let p9_gone1 = !pending_has_id(&p9_list1, &p9_id1);
        let p9_once_ok = p9_reloaded1 && p9_geo1 && p9_gone1 && p9_state1 == "granted";
        step(
            &mut steps,
            "p9: allow-once reloads and grants geolocation for this session",
            t,
            &json!({
                "ok": p9_once_ok,
                "reloaded": p9_reloaded1,
                "pagePermission": p9_state1,
                "geolocationAllowed": p9_geo1,
                "pendingCleared": p9_gone1
            }),
        );
        if !p9_once_ok {
            return Err(format!(
                "P9 allow-once 未生效: reloaded={p9_reloaded1} state={p9_state1} allowed={p9_geo1} cleared={p9_gone1} list={p9_list1}"
            ));
        }

        // 5) 清理 allow-once，恢复默认并要求重新请求。
        let t = Instant::now();
        let p9_clear1 = call(
            &app,
            "permissions",
            json!({ "operation": "clear", "origin": p9_origin }),
        )
        .await?;
        tokio::time::sleep(Duration::from_millis(260)).await;
        let p9_list2 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_geo2 = p9_list2
            .pointer("/data/permissions/geolocation")
            .and_then(Value::as_bool)
            == Some(true);
        let p9_clear1_ok = p9_clear1.get("ok").and_then(Value::as_bool) == Some(true)
            && !p9_geo2
            && pending_len(&p9_list2) == 0;
        step(
            &mut steps,
            "p9: permissions clear resets allow-once",
            t,
            &json!({
                "ok": p9_clear1_ok,
                "action": "permissions",
                "operation": "clear",
                "geolocationAllowed": p9_geo2,
                "pendingCount": pending_len(&p9_list2)
            }),
        );
        if !p9_clear1_ok {
            return Err(format!(
                "P9 clear 后未恢复默认: clear={p9_clear1} list={p9_list2}"
            ));
        }

        // 6) 第二次真实请求 → always：持久记忆写入 sites，页面重载后 granted。
        let t = Instant::now();
        let _ = eval_page(&app, p9_geo_script).await?;
        let p9_pending2 = poll_pending_permission(&app, "geolocation", 40).await;
        let p9_id2 = p9_pending2
            .as_ref()
            .and_then(|p| p.get("id"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let p9_pending2_ok = !p9_id2.is_empty() && p9_id2 != p9_id1;
        step(
            &mut steps,
            "p9: second real geolocation request pending",
            t,
            &json!({
                "ok": p9_pending2_ok,
                "action": "permissions",
                "operation": "list",
                "pending": p9_pending2,
                "differentFromFirst": p9_id2 != p9_id1
            }),
        );
        if !p9_pending2_ok {
            return Err(format!(
                "P9 clear 后第二次 geolocation 未重新进入 pending: id1={p9_id1} pending2={p9_pending2:?}"
            ));
        }
        tokio::time::sleep(Duration::from_millis(160)).await;

        let _ = eval_page(&app, "window.__p9mark='pre-reload'; 'marked'").await?;
        let t = Instant::now();
        let p9_dec2 = call(
            &app,
            "permissions",
            json!({ "operation": "decide", "id": p9_id2, "decision": "always" }),
        )
        .await?;
        let p9_dec2_ok = p9_dec2.get("ok").and_then(Value::as_bool) == Some(true);
        step(&mut steps, "p9: permissions decide always", t, &p9_dec2);
        if !p9_dec2_ok {
            return Err(format!("P9 always 决定失败: {p9_dec2}"));
        }
        let t = Instant::now();
        let p9_reloaded2 = wait_selftest_page_reloaded(&app, 40).await;
        let p9_state2 = if p9_reloaded2 {
            poll_page_permission_state(&app, "geolocation", 30).await
        } else {
            String::new()
        };
        let p9_list3 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_geo3 = p9_list3
            .pointer("/data/permissions/geolocation")
            .and_then(Value::as_bool)
            == Some(true);
        let p9_gone2 = !pending_has_id(&p9_list3, &p9_id2);
        let p9_site_saved = p9_list3
            .pointer("/data/sites")
            .and_then(Value::as_array)
            .map(|sites| {
                sites.iter().any(|site| {
                    site.get("origin").and_then(Value::as_str) == Some(p9_origin.as_str())
                        && site
                            .pointer("/permissions/geolocation")
                            .and_then(Value::as_bool)
                            == Some(true)
                })
            })
            .unwrap_or(false);
        let p9_always_ok =
            p9_reloaded2 && p9_geo3 && p9_gone2 && p9_site_saved && p9_state2 == "granted";
        step(
            &mut steps,
            "p9: always persists permission and reloads page",
            t,
            &json!({
                "ok": p9_always_ok,
                "reloaded": p9_reloaded2,
                "pagePermission": p9_state2,
                "geolocationAllowed": p9_geo3,
                "pendingCleared": p9_gone2,
                "sitePersisted": p9_site_saved
            }),
        );
        if !p9_always_ok {
            return Err(format!(
                "P9 always 未持久化生效: reloaded={p9_reloaded2} state={p9_state2} allowed={p9_geo3} cleared={p9_gone2} persisted={p9_site_saved} list={p9_list3}"
            ));
        }

        // 7) 清理 always，准备 deny 路径。
        let t = Instant::now();
        let p9_clear2 = call(
            &app,
            "permissions",
            json!({ "operation": "clear", "origin": p9_origin }),
        )
        .await?;
        tokio::time::sleep(Duration::from_millis(260)).await;
        let p9_list4 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_clear2_ok = p9_clear2.get("ok").and_then(Value::as_bool) == Some(true)
            && p9_list4
                .pointer("/data/permissions/geolocation")
                .and_then(Value::as_bool)
                != Some(true)
            && pending_len(&p9_list4) == 0;
        step(
            &mut steps,
            "p9: permissions clear resets always",
            t,
            &json!({
                "ok": p9_clear2_ok,
                "action": "permissions",
                "operation": "clear",
                "pendingCount": pending_len(&p9_list4)
            }),
        );
        if !p9_clear2_ok {
            return Err(format!(
                "P9 clear(always) 后未恢复默认: clear={p9_clear2} list={p9_list4}"
            ));
        }

        // 8) 第三次真实请求 → deny：页面 permissions.query 报 denied，持久记住拒绝。
        let t = Instant::now();
        let _ = eval_page(&app, p9_geo_script).await?;
        let p9_pending3 = poll_pending_permission(&app, "geolocation", 40).await;
        let p9_id3 = p9_pending3
            .as_ref()
            .and_then(|p| p.get("id"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let p9_pending3_ok = !p9_id3.is_empty() && p9_id3 != p9_id1 && p9_id3 != p9_id2;
        step(
            &mut steps,
            "p9: third real geolocation request pending for deny",
            t,
            &json!({
                "ok": p9_pending3_ok,
                "action": "permissions",
                "operation": "list",
                "pending": p9_pending3
            }),
        );
        if !p9_pending3_ok {
            return Err(format!(
                "P9 第三次 geolocation 未进入 pending: pending3={p9_pending3:?}"
            ));
        }
        tokio::time::sleep(Duration::from_millis(160)).await;

        let t = Instant::now();
        let p9_dec3 = call(
            &app,
            "permissions",
            json!({ "operation": "decide", "id": p9_id3, "decision": "deny" }),
        )
        .await?;
        let p9_dec3_ok = p9_dec3.get("ok").and_then(Value::as_bool) == Some(true);
        step(&mut steps, "p9: permissions decide deny", t, &p9_dec3);
        if !p9_dec3_ok {
            return Err(format!("P9 deny 决定失败: {p9_dec3}"));
        }
        let t = Instant::now();
        let p9_state3 = poll_page_permission_state(&app, "geolocation", 30).await;
        let p9_list5 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_geo5 = p9_list5
            .pointer("/data/permissions/geolocation")
            .and_then(Value::as_bool)
            == Some(true);
        let p9_gone3 = !pending_has_id(&p9_list5, &p9_id3);
        let p9_deny_ok = !p9_geo5 && p9_gone3 && p9_state3 == "denied";
        step(
            &mut steps,
            "p9: deny blocks geolocation and clears pending",
            t,
            &json!({
                "ok": p9_deny_ok,
                "pagePermission": p9_state3,
                "geolocationAllowed": p9_geo5,
                "pendingCleared": p9_gone3
            }),
        );
        if !p9_deny_ok {
            return Err(format!(
                "P9 deny 未生效: pageState={p9_state3} allowed={p9_geo5} cleared={p9_gone3} list={p9_list5}"
            ));
        }

        // 9) 清理 deny 记录，恢复默认拒绝态。
        let t = Instant::now();
        let p9_clear3 = call(
            &app,
            "permissions",
            json!({ "operation": "clear", "origin": p9_origin }),
        )
        .await?;
        tokio::time::sleep(Duration::from_millis(260)).await;
        let p9_list6 = call(&app, "permissions", json!({ "operation": "list" })).await?;
        let p9_clear3_ok = p9_clear3.get("ok").and_then(Value::as_bool) == Some(true)
            && p9_list6
                .pointer("/data/permissions/geolocation")
                .and_then(Value::as_bool)
                != Some(true)
            && pending_len(&p9_list6) == 0;
        step(
            &mut steps,
            "p9: permissions clear resets deny",
            t,
            &json!({
                "ok": p9_clear3_ok,
                "action": "permissions",
                "operation": "clear",
                "pendingCount": pending_len(&p9_list6)
            }),
        );
        if !p9_clear3_ok {
            return Err(format!(
                "P9 clear(deny) 后未恢复默认: clear={p9_clear3} list={p9_list6}"
            ));
        }

        // 10) downloads open/reveal 参数校验：不存在的文件与空路径必须直接拒绝，不交给资源管理器。
        let p9_missing = std::env::temp_dir().join(format!("ihui-p9-missing-{p9_stamp}.bin"));
        let p9_missing_text = p9_missing.to_string_lossy().to_string();
        let t = Instant::now();
        let p9_open_missing = match call(
            &app,
            "downloads",
            json!({ "operation": "open", "path": p9_missing_text }),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => json!({ "ok": false, "error": e }),
        };
        let p9_open_missing_err = permission_error_text(&p9_open_missing);
        let p9_open_missing_ok = p9_open_missing.get("ok").and_then(Value::as_bool) == Some(false)
            && p9_open_missing_err.contains("下载文件不存在或已被移动");
        step(
            &mut steps,
            "p9: downloads open rejects missing file",
            t,
            &json!({
                "ok": p9_open_missing_ok,
                "action": "downloads",
                "operation": "open",
                "path": p9_missing_text,
                "error": p9_open_missing_err
            }),
        );
        if !p9_open_missing_ok {
            return Err(format!(
                "P9 downloads open 未拒绝不存在文件: {p9_open_missing}"
            ));
        }

        let t = Instant::now();
        let p9_reveal_missing = match call(
            &app,
            "downloads",
            json!({ "operation": "reveal", "path": p9_missing_text }),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => json!({ "ok": false, "error": e }),
        };
        let p9_reveal_missing_err = permission_error_text(&p9_reveal_missing);
        let p9_reveal_missing_ok =
            p9_reveal_missing.get("ok").and_then(Value::as_bool) == Some(false)
                && p9_reveal_missing_err.contains("下载文件不存在或已被移动");
        step(
            &mut steps,
            "p9: downloads reveal rejects missing file",
            t,
            &json!({
                "ok": p9_reveal_missing_ok,
                "action": "downloads",
                "operation": "reveal",
                "path": p9_missing_text,
                "error": p9_reveal_missing_err
            }),
        );
        if !p9_reveal_missing_ok {
            return Err(format!(
                "P9 downloads reveal 未拒绝不存在文件: {p9_reveal_missing}"
            ));
        }

        let t = Instant::now();
        let p9_open_blank = match call(
            &app,
            "downloads",
            json!({ "operation": "open", "path": "   " }),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => json!({ "ok": false, "error": e }),
        };
        let p9_open_blank_err = permission_error_text(&p9_open_blank);
        let p9_open_blank_ok = p9_open_blank.get("ok").and_then(Value::as_bool) == Some(false)
            && p9_open_blank_err.contains("下载文件路径不能为空");
        step(
            &mut steps,
            "p9: downloads open rejects blank path",
            t,
            &json!({
                "ok": p9_open_blank_ok,
                "action": "downloads",
                "operation": "open",
                "path": "   ",
                "error": p9_open_blank_err
            }),
        );
        if !p9_open_blank_ok {
            return Err(format!(
                "P9 downloads open 未拒绝空路径: {p9_open_blank}"
            ));
        }

        Ok::<(), String>(())
    })
    .await?;

    // ===== P10(2026-12-27): downloads reveal 真实拉起资源管理器定位文件并受控关闭，不碰用户已有窗口 =====
    Box::pin(async {
        let p10_stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let p10_dir = std::env::temp_dir().join(format!("ihui-p10-reveal-{p10_stamp}"));
        std::fs::create_dir_all(&p10_dir)
            .map_err(|e| format!("P10 创建临时目录失败: {e}"))?;
        let p10_file = p10_dir.join("p10-reveal-sample.txt");
        std::fs::write(&p10_file, b"p10 reveal probe")
            .map_err(|e| format!("P10 写入临时文件失败: {e}"))?;
        let p10_leaf = p10_dir
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();
        let before_windows: Vec<(isize, u32)> = selftest_top_windows()
            .into_iter()
            .filter(|w| w.top && w.visible && w.class == "CabinetWClass")
            .map(|w| (w.hwnd, w.pid))
            .collect();
        let before_hwnds: Vec<isize> = before_windows.iter().map(|(h, _)| *h).collect();
        let before_pids: Vec<u32> = before_windows.iter().map(|(_, p)| *p).collect();

        let t = Instant::now();
        let reveal_path = p10_file.to_string_lossy().to_string();
        let p10_reveal = call(
            &app,
            "downloads",
            json!({ "operation": "reveal", "path": reveal_path }),
        )
        .await?;
        let mut found: Option<SelftestTopWindow> = None;
        for _ in 0..60 {
            tokio::time::sleep(Duration::from_millis(150)).await;
            if let Some(w) = selftest_top_windows().into_iter().find(|w| {
                w.top
                    && w.visible
                    && w.class == "CabinetWClass"
                    && !before_hwnds.contains(&w.hwnd)
                    && w.title.contains(&p10_leaf)
            }) {
                found = Some(w);
                break;
            }
        }
        let hwnd = found.as_ref().map(|w| w.hwnd).unwrap_or(0);
        let window_title = found
            .as_ref()
            .map(|w| w.title.clone())
            .unwrap_or_default();
        let window_pid = found.as_ref().map(|w| w.pid).unwrap_or(0);
        if let Some(w) = &found {
            close_top_window(w.hwnd);
        }
        let mut closed = false;
        if found.is_some() {
            for _ in 0..30 {
                tokio::time::sleep(Duration::from_millis(120)).await;
                let still_visible = selftest_top_windows()
                    .into_iter()
                    .any(|w| w.top && w.hwnd == hwnd && w.visible);
                if !still_visible {
                    closed = true;
                    break;
                }
            }
            if !closed {
                close_top_window(hwnd);
            }
        }
        // 兜底清理：万一窗口标题未及时刷新，也按“新出现的 CabinetWClass 窗口”关闭本次探测窗口。
        let mut cleanup_extra: Vec<isize> = Vec::new();
        for w in selftest_top_windows() {
            if w.top
                && w.visible
                && w.class == "CabinetWClass"
                && !before_hwnds.contains(&w.hwnd)
                && (w.title.contains(&p10_leaf) || w.pid == window_pid || !before_pids.contains(&w.pid))
            {
                if w.hwnd != hwnd || !closed {
                    close_top_window(w.hwnd);
                    cleanup_extra.push(w.hwnd);
                }
            }
        }
        if !cleanup_extra.is_empty() {
            tokio::time::sleep(Duration::from_millis(300)).await;
        }
        for _ in 0..5 {
            if std::fs::remove_dir_all(&p10_dir).is_ok() {
                break;
            }
            tokio::time::sleep(Duration::from_millis(200)).await;
        }
        let p10_ok = p10_reveal.get("ok").and_then(Value::as_bool) == Some(true)
            && found.is_some()
            && closed
            && !before_hwnds.contains(&hwnd);
        step(
            &mut steps,
            "p10: downloads reveal opens explorer at file and closes cleanly",
            t,
            &json!({
                "ok": p10_ok,
                "action": "downloads",
                "operation": "reveal",
                "path": reveal_path,
                "explorerWindowFound": found.is_some(),
                "windowHwnd": hwnd,
                "windowPid": window_pid,
                "windowTitle": window_title,
                "newWindow": found.is_some() && !before_hwnds.contains(&hwnd),
                "closed": closed,
                "cleanupExtraWindows": cleanup_extra,
                "result": p10_reveal
            }),
        );
        if !p10_ok {
            return Err(format!(
                "P10 downloads reveal 未按预期拉起并受控关闭资源管理器窗口: found={} closed={closed} title={window_title} result={p10_reveal}",
                found.is_some()
            ));
        }
        Ok::<(), String>(())
    })
    .await?;

    // ===== P11(2026-12-27): downloads open 真实用系统默认关联应用打开唯一 PNG，断言新窗口后受控关闭 =====
    Box::pin(async {
        const TINY_PNG: &[u8] = &[
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48,
            0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x04, 0x00, 0x00,
            0x00, 0xB5, 0x1C, 0x0C, 0x02, 0x00, 0x00, 0x00, 0x0B, 0x49, 0x44, 0x41, 0x54, 0x78,
            0xDA, 0x63, 0x64, 0xF8, 0x0F, 0x00, 0x01, 0x05, 0x01, 0x01, 0x27, 0x18, 0xE3, 0x66,
            0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
        ];
        let p11_stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let p11_dir = std::env::temp_dir().join(format!("ihui-p11-open-{p11_stamp}"));
        std::fs::create_dir_all(&p11_dir)
            .map_err(|e| format!("P11 创建临时目录失败: {e}"))?;
        let p11_name = format!("ihui-open-{}.png", p11_stamp % 1_000_000);
        let p11_file = p11_dir.join(&p11_name);
        std::fs::write(&p11_file, TINY_PNG)
            .map_err(|e| format!("P11 写入临时 PNG 失败: {e}"))?;
        let before_windows: Vec<(isize, u32)> = selftest_top_windows()
            .into_iter()
            .filter(|w| w.top && w.visible)
            .map(|w| (w.hwnd, w.pid))
            .collect();
        let before_hwnds: Vec<isize> = before_windows.iter().map(|(h, _)| *h).collect();
        let before_window_pids: Vec<u32> = before_windows.iter().map(|(_, p)| *p).collect();
        let before_all_pids = selftest_all_pids();

        let t = Instant::now();
        let open_path = p11_file.to_string_lossy().to_string();
        let p11_open = call(
            &app,
            "downloads",
            json!({ "operation": "open", "path": open_path }),
        )
        .await?;
        let mut found: Option<SelftestTopWindow> = None;
        for _ in 0..100 {
            tokio::time::sleep(Duration::from_millis(150)).await;
            if let Some(w) = selftest_top_windows().into_iter().find(|w| {
                w.top
                    && w.visible
                    && !before_hwnds.contains(&w.hwnd)
                    && w.title.contains(&p11_name)
            }) {
                found = Some(w);
                break;
            }
        }
        let hwnd = found.as_ref().map(|w| w.hwnd).unwrap_or(0);
        let window_title = found
            .as_ref()
            .map(|w| w.title.clone())
            .unwrap_or_default();
        let window_class = found
            .as_ref()
            .map(|w| w.class.clone())
            .unwrap_or_default();
        let window_pid = found.as_ref().map(|w| w.pid).unwrap_or(0);
        if let Some(w) = &found {
            close_top_window(w.hwnd);
        }
        let mut closed = false;
        if found.is_some() {
            for _ in 0..30 {
                tokio::time::sleep(Duration::from_millis(120)).await;
                let still_visible = selftest_top_windows()
                    .into_iter()
                    .any(|w| w.top && w.hwnd == hwnd && w.visible);
                if !still_visible {
                    closed = true;
                    break;
                }
            }
            if !closed {
                close_top_window(hwnd);
            }
        }
        // 兜底清理：窗口标题未及时刷新时，关闭本次新出现且标题含唯一文件名的窗口。
        let mut cleanup_extra: Vec<isize> = Vec::new();
        for w in selftest_top_windows() {
            if w.top
                && w.visible
                && !before_hwnds.contains(&w.hwnd)
                && w.title.contains(&p11_name)
                && (w.hwnd != hwnd || !closed)
            {
                close_top_window(w.hwnd);
                cleanup_extra.push(w.hwnd);
            }
        }
        if !cleanup_extra.is_empty() {
            tokio::time::sleep(Duration::from_millis(300)).await;
        }
        let new_process = found.is_some()
            && window_pid != 0
            && !before_window_pids.contains(&window_pid)
            && !before_all_pids.contains(&window_pid);
        let mut process_terminated = false;
        if new_process {
            tokio::time::sleep(Duration::from_millis(350)).await;
            process_terminated = selftest_terminate_pid(window_pid);
        }
        for _ in 0..5 {
            if std::fs::remove_dir_all(&p11_dir).is_ok() {
                break;
            }
            tokio::time::sleep(Duration::from_millis(200)).await;
        }
        let p11_ok = p11_open.get("ok").and_then(Value::as_bool) == Some(true)
            && found.is_some()
            && closed
            && !before_hwnds.contains(&hwnd);
        step(
            &mut steps,
            "p11: downloads open launches default app window and closes cleanly",
            t,
            &json!({
                "ok": p11_ok,
                "action": "downloads",
                "operation": "open",
                "path": open_path,
                "fileName": p11_name,
                "appWindowFound": found.is_some(),
                "windowHwnd": hwnd,
                "windowPid": window_pid,
                "windowClass": window_class,
                "windowTitle": window_title,
                "closed": closed,
                "newProcess": new_process,
                "processTerminated": process_terminated,
                "cleanupExtraWindows": cleanup_extra,
                "result": p11_open
            }),
        );
        if !p11_ok {
            return Err(format!(
                "P11 downloads open 未按预期拉起默认关联应用窗口并受控关闭: found={} closed={closed} class={window_class} title={window_title} result={p11_open}",
                found.is_some()
            ));
        }
        Ok::<(), String>(())
    })
    .await?;

    crate::embedded_browser_dock::destroy(&app);
    tokio::time::sleep(Duration::from_millis(400)).await;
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
