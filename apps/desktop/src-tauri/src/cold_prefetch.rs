//! 纯冷启动首条外链的 HTML 预取：进程刚启动（窗口和 WebView2 控制器都还没建）就用
//! 后台线程请求目标公开页，把最终 HTML 留在内存；wry 建好控制器、准备 Navigate 时
//! 通过 `WebResourceRequested` 直接回这份新鲜响应，把网络等待与 300~500ms 的建控制器
//! 时间重叠。只预取自有域名公开路径（与首屏预览同一白名单），失败/超时/重定向到
//! 别的 URL 一律放弃回落正常网络导航，绝不返回旧缓存或第三方内容。
//!
//! 2027-01-01 再压：HTML 到手后立刻把首文档交给 wry 首航（不再等子资源），同时起后台
//! 并行预取首屏关键子资源（脚本/样式/字体/首屏图片），每取回一条就写入共享池；wry 的
//! WebResourceRequested 处理器在 WebView2 真正发请求时查池——已就绪就内存回包，尚未就绪
//! 直接回落网络，不阻塞 HTML 首航，也不存在「等子资源错过首航连 HTML 预取一起作废」的窗口。

use std::collections::HashSet;
use std::sync::mpsc::{self, Receiver};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use tauri::Url;

const PREFETCH_MAX_BYTES: usize = 4 * 1024 * 1024;
const PREFETCH_WAIT_MS: u64 = 30;
const RESOURCE_MAX_BYTES: usize = 8 * 1024 * 1024;
const RESOURCE_TOTAL_MAX_BYTES: usize = 24 * 1024 * 1024;
const RESOURCE_MAX_COUNT: usize = 24;

struct Pending {
    url: String,
    rx: Receiver<wry::PrefetchedDocument>,
}

/// 主界面首页只预取关键子资源（脚本/样式/字体/首屏图），不拦截/替换首文档：
/// 首页 HTML 继续由 WebView 带用户 Cookie 向服务器要（语言/主题/货币/登录态全部不受影响）。
struct HomePending {
    url: String,
    rx: Receiver<wry::ResourcePrefetchHint>,
}

static PENDING: OnceLock<Mutex<Option<Pending>>> = OnceLock::new();
/// 主界面线上首页的独立子资源预取槽：与首条外链预取并行启动，主界面挂载时由 wry 提示消费。
static HOME_PENDING: OnceLock<Mutex<Option<HomePending>>> = OnceLock::new();

fn slot() -> &'static Mutex<Option<Pending>> {
    PENDING.get_or_init(|| Mutex::new(None))
}

fn home_slot() -> &'static Mutex<Option<HomePending>> {
    HOME_PENDING.get_or_init(|| Mutex::new(None))
}

/// run() 极早期调用：命中自有公开页面才起后台预取线程；整个进程只第一次生效。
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
            let Some(client) = build_client() else {
                crate::startup_trace("prefetch-miss");
                return;
            };
            let doc = fetch_document(&client, &url_for_thread);
            match doc {
                Some(mut doc) => {
                    let html_ms = started.elapsed().as_millis();
                    let base = Url::parse(&url_for_thread).ok();
                    let resource_urls = base
                        .as_ref()
                        .map(|b| extract_resource_urls(&doc.body, b))
                        .unwrap_or_default();
                    let wanted = resource_urls.len();
                    let cache = doc.resource_cache.clone();
                    doc.resource_urls = resource_urls.clone();
                    log::info!(
                        "[cold-prefetch] 首文档预取完成 {} bytes, {}ms, status={}; 解析出关键子资源 {} 条，立即交首航并在后台预取",
                        doc.body.len(),
                        html_ms,
                        doc.status,
                        wanted
                    );
                    crate::startup_trace("prefetch-done");
                    if tx.send(doc).is_err() {
                        // 首航已经等不及回落正常网络了：别再后台空拉一串子资源挤占带宽。
                        return;
                    }
                    if wanted > 0 {
                        let res_started = Instant::now();
                        let (served, bytes) = prefetch_resources(client, resource_urls, cache);
                        log::info!(
                            "[cold-prefetch] 关键子资源预取完成 {}/{} 条 {} bytes 用时 {}ms",
                            served,
                            wanted,
                            bytes,
                            res_started.elapsed().as_millis()
                        );
                        crate::startup_trace("prefetch-res-done");
                    }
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

/// 冷启动外链同时并行解析主界面线上首页并预取其关键子资源（JS/CSS/字体/首屏图），
/// 主界面第二套 WebView 挂载后精确命中的资源直接内存回包，省掉首屏渲染阻塞资源的网络往返；
/// 首文档 HTML 不替换，仍由 WebView 带 Cookie 正常请求。
pub(crate) fn start_home_for_url(url: &Url) {
    if crate::cold_preview::preview_key(url).is_none() {
        return;
    }
    if std::env::var("IHUI_COLD_HOME_PREFETCH").ok().as_deref() == Some("0") {
        return;
    }
    let target = url.to_string();
    let url_for_thread = target.clone();
    let (tx, rx) = mpsc::channel::<wry::ResourcePrefetchHint>();
    if let Ok(mut g) = home_slot().lock() {
        if g.is_some() {
            return;
        }
        *g = Some(HomePending {
            url: target.clone(),
            rx,
        });
    } else {
        return;
    }
    crate::startup_trace("home-prefetch-start");
    let _ = std::thread::Builder::new()
        .name("ihui-cold-home-prefetch".into())
        .spawn(move || {
            let started = std::time::Instant::now();
            let Some(client) = build_client() else {
                crate::startup_trace("home-prefetch-miss");
                return;
            };
            match fetch_document(&client, &url_for_thread) {
                Some(doc) => {
                    let html_ms = started.elapsed().as_millis();
                    let base = Url::parse(&url_for_thread).ok();
                    let resource_urls = base
                        .as_ref()
                        .map(|b| extract_resource_urls(&doc.body, b))
                        .unwrap_or_default();
                    let wanted = resource_urls.len();
                    let cache = doc.resource_cache.clone();
                    log::info!(
                        "[cold-home-prefetch] 首页资源清单解析完成 {} bytes, {}ms, status={}; 关键子资源 {} 条（只预取子资源，不替换首文档）",
                        doc.body.len(),
                        html_ms,
                        doc.status,
                        wanted
                    );
                    crate::startup_trace("home-prefetch-done");
                    if tx
                        .send(wry::ResourcePrefetchHint {
                            url: doc.url.clone(),
                            resource_urls: resource_urls.clone(),
                            resource_cache: cache.clone(),
                        })
                        .is_err()
                    {
                        return;
                    }
                    if wanted > 0 {
                        let res_started = Instant::now();
                        let (served, bytes) = prefetch_resources(client, resource_urls, cache);
                        log::info!(
                            "[cold-home-prefetch] 首页关键子资源预取完成 {}/{} 条 {} bytes 用时 {}ms",
                            served,
                            wanted,
                            bytes,
                            res_started.elapsed().as_millis()
                        );
                        crate::startup_trace("home-prefetch-res-done");
                    }
                }
                None => {
                    crate::startup_trace("home-prefetch-miss");
                    log::info!(
                        "[cold-home-prefetch] 首页资源清单预取未命中/失败，回落正常网络 ({:?})",
                        started.elapsed()
                    );
                }
            }
        });
}

fn ipv4_for(host: &str, port: u16) -> Option<std::net::SocketAddr> {
    use std::net::ToSocketAddrs;
    (host, port)
        .to_socket_addrs()
        .ok()?
        .find(|addr| addr.is_ipv4())
}

fn build_client() -> Option<reqwest::blocking::Client> {
    let mut builder = reqwest::blocking::Client::builder()
        .connect_timeout(Duration::from_millis(1200))
        .timeout(Duration::from_millis(4000))
        .redirect(reqwest::redirect::Policy::limited(3))
        .user_agent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
             (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        );
    // 2027-01-02：fast.aizhs.top 同时有 AAAA 与 A 记录，本机 IPv6 出口不通时 hyper 会先连
    // AAAA 干等整个 connect_timeout（冷启动实测 800ms 整预取直接 miss）。预取客户端显式
    // 钉住 IPv4 地址，仍按域名做 TLS 校验，不走系统代理；普通 WebView2 导航不受影响。
    for (host, port) in [
        ("fast.aizhs.top", 8443_u16),
        ("www.aizhs.top", 443_u16),
        ("aizhs.top", 443_u16),
    ] {
        if let Some(addr) = ipv4_for(host, port) {
            builder = builder.resolve(host, addr);
        }
    }
    builder.build().ok()
}

/// 公网 `www.aizhs.top` 经 Cloudflare 回源，实测公开页首字节 2 秒以上；
/// 自有加速入口 `fast.aizhs.top:8443` 直连源站同构页面仅几十毫秒。这里只把**预取拉取**
/// 改走快速入口，最终回给 WebView2 的 URL 仍是用户点击的原地址（cookie/登录态/接口全不变）。
fn fast_mirror_url(url: &str) -> Option<String> {
    let mut u = Url::parse(url).ok()?;
    let host = u.host_str()?.to_ascii_lowercase();
    if host != "www.aizhs.top" && host != "aizhs.top" {
        return None;
    }
    if u.set_scheme("https").is_err() {
        return None;
    }
    u.set_host(Some("fast.aizhs.top")).ok()?;
    u.set_port(Some(8443)).ok()?;
    u.set_fragment(None);
    Some(u.to_string())
}

fn read_limited(resp: &mut reqwest::blocking::Response, max: usize) -> Option<Vec<u8>> {
    if let Some(len) = resp.content_length() {
        if len > max as u64 {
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
        if body.len() + n > max {
            return None;
        }
        body.extend_from_slice(&buf[..n]);
    }
    Some(body)
}

fn fetch_document(client: &reqwest::blocking::Client, url: &str) -> Option<wry::PrefetchedDocument> {
    if let Some(mirror) = fast_mirror_url(url) {
        if let Some(doc) = fetch_document_from(client, &mirror, url) {
            log::info!("[cold-prefetch] 首文档走快速通道命中：{}", mirror);
            return Some(doc);
        }
        log::info!("[cold-prefetch] 快速通道未命中，回退原地址预取：{}", url);
    }
    fetch_document_from(client, url, url)
}

fn fetch_document_from(
    client: &reqwest::blocking::Client,
    fetch_url: &str,
    original_url: &str,
) -> Option<wry::PrefetchedDocument> {
    let mut resp = client
        .get(fetch_url)
        .header(
            reqwest::header::ACCEPT,
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        )
        .send()
        .ok()?;
    // 只接受最终 URL 与本次抓取目标完全一致（无跨路径重定向，相对资源基准才不会错）。
    if resp.url().as_str() != fetch_url {
        log::info!(
            "[cold-prefetch] 最终地址不同（{} != {}），放弃预取响应",
            resp.url(),
            fetch_url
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
    let body = read_limited(&mut resp, PREFETCH_MAX_BYTES)?;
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
    // 关键：交回 wry 的 URL 必须是用户点击的原地址，WebResourceRequested 才能拦截匹配，
    // 页面 origin 也仍是 www.aizhs.top，后续接口与登录态不受快速通道影响。
    Some(wry::PrefetchedDocument {
        url: original_url.to_string(),
        status: status.as_u16(),
        reason: status.canonical_reason().unwrap_or("OK").to_string(),
        headers,
        body,
        resource_urls: Vec::new(),
        resource_cache: Arc::new(wry::PrefetchResourceCache::new()),
    })
}

fn fetch_one_resource(
    client: &reqwest::blocking::Client,
    original_url: &str,
) -> Option<wry::PrefetchedResource> {
    if let Some(mirror) = fast_mirror_url(original_url) {
        if let Some(res) = fetch_one_resource_from(client, &mirror, original_url) {
            return Some(res);
        }
    }
    fetch_one_resource_from(client, original_url, original_url)
}

fn fetch_one_resource_from(
    client: &reqwest::blocking::Client,
    fetch_url: &str,
    original_url: &str,
) -> Option<wry::PrefetchedResource> {
    let mut resp = client
        .get(fetch_url)
        .header(reqwest::header::ACCEPT, "*/*")
        .send()
        .ok()?;
    if resp.url().as_str() != fetch_url {
        return None;
    }
    let status = resp.status();
    if !status.is_success() {
        return None;
    }
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())?
        .to_string();
    let body = read_limited(&mut resp, RESOURCE_MAX_BYTES)?;
    if body.is_empty() {
        return None;
    }
    let mut headers = vec![
        ("content-type".to_string(), content_type),
        ("content-length".to_string(), body.len().to_string()),
        ("cache-control".to_string(), "no-store".to_string()),
    ];
    for key in ["access-control-allow-origin", "cross-origin-resource-policy"] {
        if let Some(v) = resp.headers().get(key).and_then(|v| v.to_str().ok()) {
            headers.push((key.to_string(), v.to_string()));
        }
    }
    Some(wry::PrefetchedResource {
        // 池键保持 WebView2 实际请求的原 URL；正文可来自快速通道。
        url: original_url.to_string(),
        status: status.as_u16(),
        reason: status.canonical_reason().unwrap_or("OK").to_string(),
        headers,
        body,
    })
}

fn decode_attr(raw: &str) -> String {
    raw.replace("&amp;", "&")
        .replace("&#38;", "&")
        .replace("&#x2F;", "/")
        .replace("&#x2f;", "/")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}

/// 在单个标签文本里取属性值（属性名大小写不敏感，要求前面是空白边界，避免 data-src 之类误命中）。
fn tag_attr(tag: &str, name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let mut from = 0usize;
    while let Some(rel) = lower[from..].find(name) {
        let idx = from + rel;
        let after = idx + name.len();
        let prev_ok = idx == 0 || bytes[idx - 1].is_ascii_whitespace();
        if prev_ok && after < bytes.len() && bytes[after] == b'=' {
            let mut j = after + 1;
            while j < bytes.len() && bytes[j].is_ascii_whitespace() {
                j += 1;
            }
            if j >= bytes.len() {
                return None;
            }
            if bytes[j] == b'"' || bytes[j] == b'\'' {
                let quote = bytes[j];
                let start = j + 1;
                let mut k = start;
                while k < bytes.len() && bytes[k] != quote {
                    k += 1;
                }
                if k <= bytes.len() {
                    return Some(decode_attr(&tag[start..k]));
                }
            } else {
                let start = j;
                let mut k = j;
                while k < bytes.len()
                    && !bytes[k].is_ascii_whitespace()
                    && bytes[k] != b'>'
                    && bytes[k] != b'/'
                {
                    k += 1;
                }
                return Some(decode_attr(&tag[start..k]));
            }
        }
        from = after;
    }
    None
}

fn is_critical_link_rel(rel: &str) -> bool {
    rel.split_whitespace().any(|r| {
        matches!(
            r.to_ascii_lowercase().as_str(),
            "stylesheet" | "preload" | "modulepreload"
        )
    })
}

/// 从 HTML 里提取首屏关键子资源：脚本、样式/预加载、首屏图片；只保留与文档同源同端口的 URL，
/// 顺序按「脚本 → 样式/预加载 → 图片」，去重并限条数。
fn extract_resource_urls(html: &[u8], base: &Url) -> Vec<String> {
    let text = String::from_utf8_lossy(html);
    let lower = text.to_ascii_lowercase();
    let mut out: Vec<String> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for kind in ["script", "link", "img"] {
        let needle = format!("<{kind}");
        let mut pos = 0usize;
        while let Some(rel) = lower[pos..].find(&needle) {
            let start = pos + rel;
            let after = start + needle.len();
            if after < lower.len() {
                let c = lower.as_bytes()[after];
                if !(c.is_ascii_whitespace() || c == b'>' || c == b'/') {
                    pos = after;
                    continue;
                }
            }
            let Some(gt_rel) = lower[after..].find('>') else {
                break;
            };
            let end = after + gt_rel;
            let tag = &text[start..=end];
            pos = end + 1;
            let raw = match kind {
                "script" | "img" => tag_attr(tag, "src"),
                "link" => {
                    let relv = tag_attr(tag, "rel").unwrap_or_default();
                    if is_critical_link_rel(&relv) {
                        tag_attr(tag, "href")
                    } else {
                        None
                    }
                }
                _ => None,
            };
            let Some(raw) = raw else { continue };
            let raw = raw.trim();
            if raw.is_empty()
                || raw.starts_with("data:")
                || raw.starts_with("javascript:")
                || raw.starts_with('#')
            {
                continue;
            }
            let Ok(abs) = base.join(raw) else { continue };
            if !matches!(abs.scheme(), "http" | "https") {
                continue;
            }
            if abs.host_str() != base.host_str()
                || abs.port_or_known_default() != base.port_or_known_default()
            {
                continue;
            }
            let mut abs = abs;
            abs.set_fragment(None);
            let s = abs.to_string();
            if s == base.as_str() {
                continue;
            }
            if seen.insert(s.clone()) {
                out.push(s);
                if out.len() >= RESOURCE_MAX_COUNT {
                    return out;
                }
            }
        }
    }
    out
}

/// 后台并行预取关键子资源：每取回一条立即写入共享池供 wry 首航请求命中；
/// 不设总等待窗口（不阻塞已交给 wry 的 HTML 首航），单条各自超时，总量超限的丢弃。
fn prefetch_resources(
    client: reqwest::blocking::Client,
    urls: Vec<String>,
    cache: Arc<wry::PrefetchResourceCache>,
) -> (usize, usize) {
    let wanted = urls.len();
    if wanted == 0 {
        return (0, 0);
    }
    let (tx, rx) = mpsc::channel::<(usize, Option<wry::PrefetchedResource>, usize)>();
    for (idx, url) in urls.iter().enumerate() {
        let c = client.clone();
        let u = url.clone();
        let tx = tx.clone();
        let _ = std::thread::Builder::new()
            .name(format!("ihui-cold-res-{idx}"))
            .spawn(move || {
                let res = fetch_one_resource(&c, &u);
                let bytes = res.as_ref().map(|r| r.body.len()).unwrap_or(0);
                let _ = tx.send((idx, res, bytes));
            });
    }
    drop(tx);
    let mut received = 0usize;
    let mut total = 0usize;
    let mut served = 0usize;
    while received < wanted {
        match rx.recv() {
            Ok((_idx, res, bytes)) => {
                received += 1;
                if let Some(r) = res {
                    if total + bytes <= RESOURCE_TOTAL_MAX_BYTES {
                        total += bytes;
                        served += 1;
                        cache.insert(r);
                    }
                }
            }
            Err(_) => break,
        }
    }
    (served, total)
}

/// 停靠首条外链建窗（create_tab_locked）里调用：URL 匹配就把等待闭包登记给 wry；
/// wry 在 Navigate 前最多等 30ms 拿预取结果，拿不到就正常走网络（绝不白等拖慢导航）。
pub(crate) fn take_wry_hint(url: &str) -> Option<wry::PrefetchWait> {
    take_hint(slot(), url, "[cold-prefetch] 打开地址与预取地址不同")
}

/// 主界面子 WebView 建窗前调用：URL 匹配就登记「只预取子资源」等待闭包（不替换首文档）。
pub(crate) fn take_home_wry_hint(url: &str) -> Option<wry::ResourcePrefetchWait> {
    let pending = home_slot().lock().ok()?.take()?;
    if pending.url != url {
        log::info!(
            "[cold-home-prefetch] 主界面地址与预取地址不同（{url} != {}），放弃预取",
            pending.url
        );
        return None;
    }
    let rx = pending.rx;
    Some(Box::new(move || {
        rx.recv_timeout(Duration::from_millis(PREFETCH_WAIT_MS)).ok()
    }))
}

fn take_hint(
    slot_ref: &'static Mutex<Option<Pending>>,
    url: &str,
    mismatch_prefix: &'static str,
) -> Option<wry::PrefetchWait> {
    let pending = slot_ref.lock().ok()?.take()?;
    if pending.url != url {
        log::info!("{mismatch_prefix}（{url} != {}），放弃预取", pending.url);
        return None;
    }
    let rx = pending.rx;
    Some(Box::new(move || {
        rx.recv_timeout(Duration::from_millis(PREFETCH_WAIT_MS)).ok()
    }))
}
