//! 纯冷启动首条外链的 HTML 预取：进程刚启动（窗口和 WebView2 控制器都还没建）就用
//! 后台线程请求目标公开页，把最终 HTML 留在内存；wry 建好控制器、准备 Navigate 时
//! 通过 `WebResourceRequested` 直接回这份新鲜响应，把网络等待与 300~500ms 的建控制器
//! 时间重叠。只预取自有域名公开路径（与首屏预览同一白名单），失败/超时/重定向到
//! 别的 URL 一律放弃回落正常网络导航，绝不返回旧缓存或第三方内容。

use std::sync::mpsc::{self, Receiver};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use tauri::Url;

const PREFETCH_MAX_BYTES: usize = 4 * 1024 * 1024;
const PREFETCH_WAIT_MS: u64 = 25;

struct Pending {
    url: String,
    rx: Receiver<wry::PrefetchedDocument>,
}

static PENDING: OnceLock<Mutex<Option<Pending>>> = OnceLock::new();

fn slot() -> &'static Mutex<Option<Pending>> {
    PENDING.get_or_init(|| Mutex::new(None))
}

/// run() 极早期调用：命中原生公开页面才起后台预取线程；整个进程只第一次生效。
pub(crate) fn start_for_url(url: &Url) {
    if crate::cold_preview::preview_key(url).is_none() {
        return;
    }
    let target = url.to_string();
    let url_for_thread = target.clone();
    let (tx, rx) = mpsc::channel::<wry::PrefetchedDocument>();
    if let Ok(mut g) = slot().lock() {
        if g.is_some() {
            return;
        }
        *g = Some(Pending {
            url: target.clone(),
            rx,
        });
    } else {
        return;
    }
    crate::startup_trace("prefetch-start");
    let _ = std::thread::Builder::new()
        .name("ihui-cold-prefetch".into())
        .spawn(move || {
            let started = std::time::Instant::now();
            let doc = fetch_document(&url_for_thread);
            match doc {
                Some(doc) => {
                    log::info!(
                        "[cold-prefetch] 首文档预取完成 {} bytes, {}ms, status={}",
                        doc.body.len(),
                        started.elapsed().as_millis(),
                        doc.status
                    );
                    crate::startup_trace("prefetch-done");
                    let _ = tx.send(doc);
                }
                None => {
                    crate::startup_trace("prefetch-miss");
                    log::info!(
                        "[cold-prefetch] 首文档预取未命中/失败，回落正常网络 ({:?})",
                        started.elapsed()
                    );
                }
            }
        });
}

fn fetch_document(url: &str) -> Option<wry::PrefetchedDocument> {
    let client = reqwest::blocking::Client::builder()
        .connect_timeout(Duration::from_millis(450))
        .timeout(Duration::from_millis(2200))
        .redirect(reqwest::redirect::Policy::limited(3))
        .user_agent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
             (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .build()
        .ok()?;
    let mut resp = client
        .get(url)
        .header(
            reqwest::header::ACCEPT,
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        )
        .send()
        .ok()?;
    // 只接受最终 URL 与目标完全一致（无跨路径重定向，相对资源基准才不会错）。
    if resp.url().as_str() != url {
        log::info!(
            "[cold-prefetch] 最终地址不同（{} != {}），放弃预取响应",
            resp.url(),
            url
        );
        return None;
    }
    let status = resp.status();
    if !status.is_success() {
        return None;
    }
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("text/html; charset=utf-8")
        .to_string();
    if !content_type.to_ascii_lowercase().contains("text/html") {
        return None;
    }
    if let Some(len) = resp.content_length() {
        if len > PREFETCH_MAX_BYTES as u64 {
            return None;
        }
    }
    let mut body = Vec::new();
    let mut buf = [0u8; 16384];
    loop {
        use std::io::Read as _;
        let n = resp.read(&mut buf).ok()?;
        if n == 0 {
            break;
        }
        if body.len() + n > PREFETCH_MAX_BYTES {
            return None;
        }
        body.extend_from_slice(&buf[..n]);
    }
    if body.is_empty() {
        return None;
    }
    let mut headers = vec![
        ("content-type".to_string(), content_type),
        ("content-length".to_string(), body.len().to_string()),
        ("cache-control".to_string(), "no-store".to_string()),
    ];
    // 保留上游少量对渲染有意义的头（不保留 content-encoding，body 已被 reqwest 解压）。
    for key in ["content-language", "x-frame-options"] {
        if let Some(v) = resp.headers().get(key).and_then(|v| v.to_str().ok()) {
            headers.push((key.to_string(), v.to_string()));
        }
    }
    Some(wry::PrefetchedDocument {
        url: url.to_string(),
        status: status.as_u16(),
        reason: status.canonical_reason().unwrap_or("OK").to_string(),
        headers,
        body,
    })
}

/// 停靠首条外链建窗（create_tab_locked）里调用：URL 匹配就把等待闭包登记给 wry；
/// wry 在 Navigate 前最多等 25ms 拿预取结果，拿不到就正常走网络（绝不白等拖慢导航）。
pub(crate) fn take_wry_hint(url: &str) -> Option<wry::PrefetchWait> {
    let pending = slot().lock().ok()?.take()?;
    if pending.url != url {
        log::info!(
            "[cold-prefetch] 打开地址与预取地址不同（{} != {}），放弃预取",
            url,
            pending.url
        );
        return None;
    }
    let rx = pending.rx;
    Some(Box::new(move || {
        rx.recv_timeout(Duration::from_millis(PREFETCH_WAIT_MS)).ok()
    }))
}
