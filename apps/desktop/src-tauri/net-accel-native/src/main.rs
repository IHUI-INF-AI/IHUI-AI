// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Rust 原生 8K 本地加速器：替代 Node 版，目标是去掉 Node 运行时底座并保持 8K 分块预取语义。
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use rustls::pki_types::{
    CertificateDer, PrivateKeyDer, PrivatePkcs1KeyDer, PrivatePkcs8KeyDer, PrivateSec1KeyDer,
    ServerName,
};
use std::collections::{HashMap, HashSet};
use std::io::Write as _;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncSeekExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Mutex;
use tokio_rustls::client::TlsStream;
use tokio_rustls::rustls::ServerConfig;
use tokio_rustls::{TlsAcceptor, TlsConnector};

const BLOCK: u64 = 1024 * 1024;
const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

fn now_sec() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64())
        .unwrap_or(0.0)
}

fn log_msg(data: &Path, line: &str) {
    use std::io::Write;
    let d = now_sec() as u64
        % 86400;
    let hh = d / 3600;
    let mm = (d % 3600) / 60;
    let ss = d % 60;
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(data.join("accel.log"))
    {
        let _ = writeln!(f, "{:02}:{:02}:{:02} {}", hh, mm, ss, line);
    }
}

fn find_sub(hay: &[u8], needle: &[u8]) -> Option<usize> {
    hay.windows(needle.len()).position(|w| w == needle)
}

async fn read_head<S: AsyncRead + Unpin>(
    s: &mut S,
    buf: &mut Vec<u8>,
    timeout_ms: u64,
) -> Result<Option<Vec<u8>>, String> {
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    loop {
        if let Some(pos) = find_sub(buf, b"\r\n\r\n") {
            let head = buf[..pos].to_vec();
            buf.drain(..pos + 4);
            return Ok(Some(head));
        }
        if buf.len() > 65536 {
            return Err("header too large".into());
        }
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err("timeout".into());
        }
        let mut tmp = [0u8; 4096];
        match tokio::time::timeout(left, s.read(&mut tmp)).await {
            Err(_) => return Err("timeout".into()),
            Ok(Ok(0)) => {
                if buf.is_empty() {
                    return Ok(None);
                }
                return Err("EOF".into());
            }
            Ok(Ok(n)) => buf.extend_from_slice(&tmp[..n]),
            Ok(Err(e)) => return Err(e.to_string()),
        }
    }
}

fn parse_headers(head: &[u8]) -> (String, HashMap<String, String>) {
    let text = String::from_utf8_lossy(head);
    let mut lines = text.split(|c| c == '\r' || c == '\n');
    let first = lines.next().unwrap_or("").trim().to_string();
    let mut hdrs = HashMap::new();
    for line in lines {
        if line.is_empty() {
            continue;
        }
        if let Some(i) = line.find(':') {
            hdrs.insert(
                line[..i].trim().to_ascii_lowercase(),
                line[i + 1..].trim().to_string(),
            );
        }
    }
    (first, hdrs)
}

fn parse_connect_host(target: &str) -> String {
    if let Some(rest) = target.strip_prefix('[') {
        if let Some(end) = rest.find(']') {
            return rest[..end].to_string();
        }
    }
    if target.matches(':').count() == 1 {
        if let Some(i) = target.find(':') {
            return target[..i].to_string();
        }
    }
    target.to_string()
}

fn alt_key_of(raw: &str) -> String {
    let Ok(u) = url::Url::parse(raw) else {
        return String::new();
    };
    let mut itag = String::new();
    let mut clen = String::new();
    let mut lmt = String::new();
    let mut id = String::new();
    for (k, v) in u.query_pairs() {
        match k.as_ref() {
            "itag" => itag = v.to_string(),
            "clen" => clen = v.to_string(),
            "lmt" => lmt = v.to_string(),
            "id" => id = v.to_string(),
            _ => {}
        }
    }
    if itag.is_empty() {
        return String::new();
    }
    if !clen.is_empty() && !lmt.is_empty() {
        format!("{itag}\0{clen}\0{lmt}")
    } else if !id.is_empty() {
        format!("{id}\0{itag}")
    } else {
        String::new()
    }
}

#[derive(Clone)]
struct AltInfo {
    host: String,
    path: String,
    expire: u64,
}

#[derive(Clone)]
struct BlockMeta {
    path: PathBuf,
    length: u64,
}

struct Entry {
    id: u64,
    url: String,
    alt_key: String,
    blocks: HashMap<u64, BlockMeta>,
    claimed: HashSet<u64>,
    claim_t: HashMap<u64, f64>,
    tries: HashMap<u64, u32>,
    total: Option<u64>,
    play: u64,
    ctype: String,
    last: f64,
    clients: Arc<AtomicUsize>,
    dead: bool,
}

impl Entry {
    fn new(id: u64, url: String, alt_key: String) -> Self {
        let now = now_sec();
        Entry {
            id,
            url,
            alt_key,
            blocks: HashMap::new(),
            claimed: HashSet::new(),
            claim_t: HashMap::new(),
            tries: HashMap::new(),
            total: None,
            play: 0,
            ctype: "video/mp4".into(),
            last: now,
            clients: Arc::new(AtomicUsize::new(0)),
            dead: false,
        }
    }
}

#[derive(Clone, Default)]
struct PortHealth {
    fails: u32,
    bad_until: f64,
    busy: u32,
    last: f64,
}

struct State {
    entries: HashMap<String, Entry>,
    health: HashMap<u16, PortHealth>,
    active_ports: Vec<u16>,
    port_rr: usize,
    port_alt: HashMap<u16, HashMap<String, AltInfo>>,
    alt_keys: HashSet<String>,
    final_url: HashMap<(u16, String), String>,
    tls: TlsConnector,
    fallback_port: u16,
    passthrough_active: usize,
    open_conns: Arc<AtomicUsize>,
    ahead: u64,
    next_id: u64,
    in_flight: usize,
}

fn build_upstream_tls() -> TlsConnector {
    let mut roots = rustls::RootCertStore::empty();
    roots.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());
    let mut cfg = rustls::ClientConfig::builder()
        .with_root_certificates(roots)
        .with_no_client_auth();
    cfg.alpn_protocols = vec![b"http/1.1".to_vec()];
    TlsConnector::from(Arc::new(cfg))
}

/// 经本地 mihomo 单节点 HTTP 端口 CONNECT 隧道后做 TLS 握手；返回可复用的上游加密连接。
/// 自己管理连接与 16KiB 级读缓冲，不经过通用 HTTP 客户端的额外连接池/任务/大缓冲。
async fn open_tls_tunnel(port: u16, host: &str, tls: &TlsConnector) -> Result<TlsStream<TcpStream>, String> {
    let tcp = tokio::time::timeout(
        Duration::from_secs(10),
        TcpStream::connect(("127.0.0.1", port)),
    )
    .await
    .map_err(|_| "connect timeout".to_string())?
    .map_err(|e| e.to_string())?;
    let _ = tcp.set_nodelay(true);
    let mut tcp = tcp;
    let req = format!("CONNECT {host}:443 HTTP/1.1\r\nHost: {host}:443\r\n\r\n");
    tokio::time::timeout(Duration::from_secs(10), tcp.write_all(req.as_bytes()))
        .await
        .map_err(|_| "CONNECT write timeout".to_string())?
        .map_err(|e| e.to_string())?;
    let mut buf: Vec<u8> = Vec::new();
    let deadline = Instant::now() + Duration::from_secs(10);
    loop {
        if let Some(pos) = find_sub(&buf, b"\r\n\r\n") {
            let head = String::from_utf8_lossy(&buf[..pos]).to_string();
            let code = head
                .split_whitespace()
                .nth(1)
                .and_then(|x| x.parse::<u16>().ok())
                .unwrap_or(0);
            if code != 200 {
                return Err(format!("CONNECT {code}"));
            }
            break;
        }
        if buf.len() > 16384 {
            return Err("CONNECT header too large".into());
        }
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err("CONNECT timeout".into());
        }
        let mut tmp = [0u8; 1024];
        match tokio::time::timeout(left, tcp.read(&mut tmp)).await {
            Err(_) => return Err("CONNECT timeout".into()),
            Ok(Ok(0)) => return Err("CONNECT EOF".into()),
            Ok(Ok(n)) => buf.extend_from_slice(&tmp[..n]),
            Ok(Err(e)) => return Err(e.to_string()),
        }
    }
    let sn = ServerName::try_from(host.to_string()).map_err(|e| e.to_string())?;
    let stream = tokio::time::timeout(Duration::from_secs(15), tls.connect(sn, tcp))
        .await
        .map_err(|_| "tls handshake timeout".to_string())?
        .map_err(|e| e.to_string())?;
    Ok(stream)
}

struct RespHead {
    status: u16,
    headers: HashMap<String, String>,
}

struct UpstreamConn {
    port: u16,
    host: String,
    stream: TlsStream<TcpStream>,
    buf: Vec<u8>,
    dead: bool,
}

impl UpstreamConn {
    async fn connect(port: u16, host: &str, tls: &TlsConnector) -> Result<Self, String> {
        let stream = open_tls_tunnel(port, host, tls).await?;
        Ok(UpstreamConn {
            port,
            host: host.to_string(),
            stream,
            buf: Vec::new(),
            dead: false,
        })
    }

    fn matches(&self, port: u16, host: &str) -> bool {
        !self.dead && self.port == port && self.host == host
    }

    async fn read_head(&mut self, timeout_ms: u64) -> Result<Vec<u8>, String> {
        let deadline = Instant::now() + Duration::from_millis(timeout_ms);
        loop {
            if let Some(pos) = find_sub(&self.buf, b"\r\n\r\n") {
                let head = self.buf[..pos].to_vec();
                self.buf.drain(..pos + 4);
                return Ok(head);
            }
            if self.buf.len() > 65536 {
                return Err("header too large".into());
            }
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return Err("timeout".into());
            }
            let mut tmp = [0u8; 4096];
            match tokio::time::timeout(left, self.stream.read(&mut tmp)).await {
                Err(_) => return Err("timeout".into()),
                Ok(Ok(0)) => return Err("EOF".into()),
                Ok(Ok(n)) => self.buf.extend_from_slice(&tmp[..n]),
                Ok(Err(e)) => return Err(e.to_string()),
            }
        }
    }

    async fn request(
        &mut self,
        host: &str,
        path: &str,
        start: u64,
        end: u64,
    ) -> Result<RespHead, String> {
        let req = format!(
            "GET {path} HTTP/1.1\r\nHost: {host}\r\nUser-Agent: {UA}\r\nAccept-Encoding: identity\r\nRange: bytes={start}-{end}\r\nConnection: keep-alive\r\n\r\n"
        );
        tokio::time::timeout(Duration::from_secs(15), self.stream.write_all(req.as_bytes()))
            .await
            .map_err(|_| "write timeout".to_string())?
            .map_err(|e| e.to_string())?;
        let head = self.read_head(15000).await?;
        let (status_line, headers) = parse_headers(&head);
        let status = status_line
            .split_whitespace()
            .nth(1)
            .and_then(|x| x.parse::<u16>().ok())
            .ok_or_else(|| "bad status line".to_string())?;
        Ok(RespHead { status, headers })
    }

    /// 按 Content-Length 精确读取一个视频分块并边收边落盘，固定 8KiB 读缓冲，不缓存整块到内存。
    /// 只接受带明确 Content-Length 的未压缩 206 分块；分块编码/压缩/长度异常一律报错，绝不把坏数据写进缓存。
    async fn read_body_to_file(
        &mut self,
        head: &RespHead,
        part: &Path,
        live: &AtomicUsize,
    ) -> Result<(u64, Option<u64>, String), String> {
        let total = head
            .headers
            .get("content-range")
            .and_then(|v| parse_cr_total(v));
        let ctype = head
            .headers
            .get("content-type")
            .cloned()
            .unwrap_or_default();
        let te = head
            .headers
            .get("transfer-encoding")
            .map(|v| v.to_ascii_lowercase())
            .unwrap_or_default();
        let ce = head
            .headers
            .get("content-encoding")
            .map(|v| v.to_ascii_lowercase())
            .unwrap_or_default();
        let cl_opt = head
            .headers
            .get("content-length")
            .and_then(|v| v.trim().parse::<u64>().ok());
        let conn_close = head
            .headers
            .get("connection")
            .map(|v| v.to_ascii_lowercase().contains("close"))
            .unwrap_or(false);
        if te.contains("chunked") || cl_opt.is_none() {
            self.dead = true;
            return Err("unsupported body framing".into());
        }
        if !ce.is_empty() && ce != "identity" {
            self.dead = true;
            return Err("unsupported content-encoding".into());
        }
        let cl = cl_opt.unwrap_or(0);
        if cl == 0 || cl > BLOCK {
            self.dead = true;
            return Err("bad content-length".into());
        }
        if conn_close {
            self.dead = true;
        }
        let mut f = std::fs::File::create(part).map_err(|e| e.to_string())?;
        let mut written: u64 = 0;
        let initial = std::mem::take(&mut self.buf);
        if initial.len() as u64 > cl {
            self.dead = true;
            return Err("body overrun".into());
        }
        if !initial.is_empty() {
            f.write_all(&initial).map_err(|e| e.to_string())?;
            written = initial.len() as u64;
        }
        let mut tmp = [0u8; 8192];
        while written < cl {
            if live.load(Ordering::Relaxed) == 0 {
                drop(f);
                let _ = std::fs::remove_file(part);
                return Err("client gone".into());
            }
            let take = (cl - written).min(tmp.len() as u64) as usize;
            let n = match tokio::time::timeout(Duration::from_secs(15), self.stream.read(&mut tmp[..take])).await {
                Err(_) => {
                    drop(f);
                    return Err("timeout".into());
                }
                Ok(Ok(0)) => {
                    drop(f);
                    return Err("EOF".into());
                }
                Ok(Ok(n)) => n,
                Ok(Err(e)) => {
                    drop(f);
                    return Err(e.to_string());
                }
            };
            if let Err(e) = f.write_all(&tmp[..n]) {
                drop(f);
                return Err(e.to_string());
            }
            written += n as u64;
        }
        let _ = f.flush();
        drop(f);
        Ok((written, total, ctype))
    }
}

fn drop_lane_conn(conn: &mut Option<UpstreamConn>, open_conns: &AtomicUsize) {
    if conn.take().is_some() {
        open_conns.fetch_sub(1, Ordering::SeqCst);
    }
}

fn claim_lane_port(st: &mut State, lid: usize, tried: &HashSet<u16>) -> Option<u16> {
    let n = st.active_ports.len();
    if n == 0 {
        return None;
    }
    let home = st.active_ports[lid % n];
    let now = now_sec();
    if !tried.contains(&home) {
        if let Some(h) = st.health.get(&home) {
            if h.bad_until <= now {
                let h = st.health.get_mut(&home)?;
                h.busy += 1;
                h.last = now;
                return Some(home);
            }
        }
    }
    pick_port(st, tried)
}

fn pick_port(st: &mut State, tried: &HashSet<u16>) -> Option<u16> {
    let now = now_sec();
    let n = st.active_ports.len();
    if n == 0 {
        return None;
    }
    let mut best: Option<(u32, f64, usize)> = None;
    let mut best_p: Option<u16> = None;
    for i in 0..n {
        let p = st.active_ports[(st.port_rr + i) % n];
        if tried.contains(&p) {
            continue;
        }
        let Some(h) = st.health.get(&p) else { continue };
        if h.bad_until > now {
            continue;
        }
        let score = (h.busy, h.last, (i + st.port_rr) % n);
        let better = match &best {
            None => true,
            Some(b) => {
                score.0 < b.0
                    || (score.0 == b.0 && (score.1 < b.1 || (score.1 == b.1 && score.2 < b.2)))
            }
        };
        if better {
            best = Some(score);
            best_p = Some(p);
        }
    }
    let p = best_p?;
    st.port_rr = (st.port_rr + 1) % n;
    if let Some(h) = st.health.get_mut(&p) {
        h.busy += 1;
        h.last = now;
    }
    Some(p)
}

fn port_release(st: &mut State, p: u16, ok: bool, hard: bool) {
    let now = now_sec();
    let Some(h) = st.health.get_mut(&p) else {
        return;
    };
    h.busy = h.busy.saturating_sub(1);
    if ok {
        h.fails = 0;
    } else {
        h.fails += 1;
        if hard || h.fails >= 2 {
            let cools = if hard { 25.0 } else { 0.0 };
            h.bad_until = now + (8.0 * h.fails as f64 + cools).min(90.0);
            h.fails = 0;
        }
    }
}

fn refresh_assets(data: &Path, ports_all: &[u16], st: &mut State) {
    let raw = std::fs::read_to_string(data.join("clean-ports.txt")).unwrap_or_default();
    let allowed: HashSet<u16> = ports_all.iter().copied().collect();
    let clean: Vec<u16> = raw
        .split_whitespace()
        .filter_map(|x| x.parse::<u16>().ok())
        .filter(|p| allowed.contains(p))
        .collect();
    st.active_ports = if clean.is_empty() {
        ports_all.to_vec()
    } else {
        clean
    };
    let Ok(raw_nodes) = std::fs::read_to_string(data.join("clean-nodes.json")) else {
        return;
    };
    let Ok(list) = serde_json::from_str::<serde_json::Value>(&raw_nodes) else {
        return;
    };
    let mut map: HashMap<u16, HashMap<String, AltInfo>> = HashMap::new();
    let mut keys = HashSet::new();
    if let Some(arr) = list.as_array() {
        for item in arr {
            let Some(port) = item.get("port").and_then(|x| x.as_u64()) else {
                continue;
            };
            let port = port as u16;
            let mut m: HashMap<String, AltInfo> = HashMap::new();
            for k in ["videoUrl", "audioUrl"] {
                let Some(raw) = item.get(k).and_then(|x| x.as_str()) else {
                    continue;
                };
                let Ok(u) = url::Url::parse(raw) else { continue };
                let mut itag = String::new();
                let mut clen = String::new();
                let mut lmt = String::new();
                let mut id = String::new();
                let mut expire = 0u64;
                for (qk, qv) in u.query_pairs() {
                    match qk.as_ref() {
                        "itag" => itag = qv.to_string(),
                        "clen" => clen = qv.to_string(),
                        "lmt" => lmt = qv.to_string(),
                        "id" => id = qv.to_string(),
                        "expire" => expire = qv.parse().unwrap_or(0),
                        _ => {}
                    }
                }
                if itag.is_empty() || (clen.is_empty() && id.is_empty()) {
                    continue;
                }
                let key = if !clen.is_empty() && !lmt.is_empty() {
                    format!("{itag}\0{clen}\0{lmt}")
                } else {
                    format!("{id}\0{itag}")
                };
                let path = format!(
                    "{}{}",
                    u.path(),
                    u.query().map(|q| format!("?{q}")).unwrap_or_default()
                );
                m.insert(
                    key.clone(),
                    AltInfo {
                        host: u.host_str().unwrap_or("").to_string(),
                        path,
                        expire,
                    },
                );
                keys.insert(key);
            }
            if !m.is_empty() {
                map.insert(port, m);
            }
        }
    }
    st.port_alt = map;
    st.alt_keys = keys;
}

fn block_dir(data: &Path) -> PathBuf {
    data.join("block-cache")
}

fn entry_dir(data: &Path, id: u64) -> PathBuf {
    block_dir(data).join(format!("e-{}-{}", std::process::id(), id))
}

const DEFAULT_AHEAD: u64 = 120;

fn next_task(st: &mut State) -> Option<(String, u64)> {
    let now = now_sec();
    let ahead = st.ahead;
    let mut best: Option<((u64, u64, u64), String, u64)> = None;
    let mut hedge: Option<((u64, u64, u64), String, u64)> = None;
    for (url, e) in st.entries.iter() {
        if e.dead || e.clients.load(Ordering::Relaxed) == 0 {
            continue;
        }
        let pb = e.play / BLOCK;
        let nb = match e.total {
            Some(t) => (t + BLOCK - 1) / BLOCK,
            None => pb.saturating_add(ahead),
        };
        let end = nb.min(pb.saturating_add(ahead));
        for idx in pb..end {
            if e.blocks.contains_key(&idx) {
                continue;
            }
            let tries = e.tries.get(&idx).copied().unwrap_or(0);
            let key = (idx - pb, idx, e.id);
            if e.claimed.contains(&idx) {
                let ct = e.claim_t.get(&idx).copied().unwrap_or(0.0);
                if tries < 5 && now - ct > 2.0 {
                    if hedge.as_ref().map(|h| key < h.0).unwrap_or(true) {
                        hedge = Some((key, url.clone(), idx));
                    }
                }
                continue;
            }
            if tries >= 8 {
                continue;
            }
            if best.as_ref().map(|b| key < b.0).unwrap_or(true) {
                best = Some((key, url.clone(), idx));
            }
        }
    }
    let (_, url, idx) = hedge.or(best)?;
    let e = st.entries.get_mut(&url)?;
    e.claimed.insert(idx);
    *e.tries.entry(idx).or_insert(0) += 1;
    e.claim_t.insert(idx, now);
    Some((url, idx))
}

fn parse_cr_total(raw: &str) -> Option<u64> {
    let slash = raw.rfind('/')?;
    let t = raw[slash + 1..].trim();
    if t == "*" {
        None
    } else {
        t.parse::<u64>().ok()
    }
}

fn resolve_redirect(base: &str, loc: &str) -> String {
    if loc.starts_with("http://") || loc.starts_with("https://") {
        return loc.to_string();
    }
    url::Url::parse(base)
        .ok()
        .and_then(|u| u.join(loc).ok())
        .map(|u| u.to_string())
        .unwrap_or_else(|| loc.to_string())
}

async fn process_task(
    state: Arc<Mutex<State>>,
    data: PathBuf,
    lid: usize,
    url: String,
    idx: u64,
    lane_conn: &mut Option<UpstreamConn>,
    open_conns: &AtomicUsize,
) {
    let mut tried: HashSet<u16> = HashSet::new();
    let mut force_port: Option<u16> = None;
    let mut redirects = 0u32;
    let mut ok = false;
    let mut last_err = String::new();
    for attempt in 0..5u32 {
        {
            let mut st = state.lock().await;
            let live = st
                .entries
                .get(&url)
                .map(|e| !e.dead && e.clients.load(Ordering::Relaxed) > 0)
                .unwrap_or(false);
            if !live {
                if let Some(e) = st.entries.get_mut(&url) {
                    e.claimed.remove(&idx);
                }
                return;
            }
        }
        let forced = force_port.take();
        let mut port_opt = {
            let mut st = state.lock().await;
            match forced {
                Some(fp) => {
                    if let Some(h) = st.health.get_mut(&fp) {
                        let now = now_sec();
                        h.busy += 1;
                        h.last = now;
                        Some(fp)
                    } else {
                        None
                    }
                }
                None => claim_lane_port(&mut st, lid, &tried),
            }
        };
        if port_opt.is_none() {
            tokio::time::sleep(Duration::from_millis(500)).await;
            let mut st = state.lock().await;
            port_opt = claim_lane_port(&mut st, lid, &tried);
        }
        let Some(port) = port_opt else {
            last_err = "no healthy port".into();
            break;
        };
        tried.insert(port);
        let prep = {
            let mut st = state.lock().await;
            let now = now_sec();
            let needs_redirect_url = st.final_url.get(&(port, url.clone())).cloned();
            let Some(e) = st.entries.get(&url) else {
                port_release(&mut st, port, true, false);
                return;
            };
            let req_url = if let Some(f) = needs_redirect_url {
                f
            } else if !e.alt_key.is_empty() {
                if let Some(a) = st
                    .port_alt
                    .get(&port)
                    .and_then(|m| m.get(&e.alt_key))
                    .filter(|a| a.expire == 0 || now + 30.0 < a.expire as f64)
                    .cloned()
                {
                    format!("https://{}{}", a.host, a.path)
                } else {
                    e.url.clone()
                }
            } else {
                e.url.clone()
            };
            let start = idx * BLOCK;
            if let Some(t) = e.total {
                if start >= t {
                    if let Some(e) = st.entries.get_mut(&url) {
                        e.blocks.insert(
                            idx,
                            BlockMeta {
                                path: PathBuf::new(),
                                length: 0,
                            },
                        );
                        e.claimed.remove(&idx);
                        e.claim_t.remove(&idx);
                        e.tries.remove(&idx);
                    }
                    port_release(&mut st, port, true, false);
                    ok = true;
                    break;
                }
            }
            let end = match e.total {
                Some(t) => (start + BLOCK - 1).min(t.saturating_sub(1)),
                None => start + BLOCK - 1,
            };
            let entry_id = e.id;
            let live_counter = e.clients.clone();
            let tls = st.tls.clone();
            (req_url, start, end, entry_id, live_counter, tls)
        };
        let (req_url, start, end, entry_id, live_counter, tls) = prep;
        let Ok(parsed) = url::Url::parse(&req_url) else {
            let mut st = state.lock().await;
            port_release(&mut st, port, false, false);
            last_err = "bad url".into();
            continue;
        };
        let Some(host) = parsed.host_str().map(|x| x.to_string()) else {
            let mut st = state.lock().await;
            port_release(&mut st, port, false, false);
            last_err = "bad host".into();
            continue;
        };
        let path = format!(
            "{}{}",
            parsed.path(),
            parsed.query().map(|q| format!("?{q}")).unwrap_or_default()
        );
        let need_new = lane_conn
            .as_ref()
            .map(|c| !c.matches(port, &host))
            .unwrap_or(true);
        if need_new {
            drop_lane_conn(lane_conn, open_conns);
            match UpstreamConn::connect(port, &host, &tls).await {
                Ok(c) => {
                    *lane_conn = Some(c);
                    open_conns.fetch_add(1, Ordering::SeqCst);
                }
                Err(e) => {
                    last_err = e;
                    let mut st = state.lock().await;
                    port_release(&mut st, port, false, false);
                    continue;
                }
            }
        }
        let head_res = {
            let conn = lane_conn.as_mut().unwrap();
            conn.request(&host, &path, start, end).await
        };
        let head = match head_res {
            Ok(h) => h,
            Err(e) => {
                last_err = e;
                drop_lane_conn(lane_conn, open_conns);
                let mut st = state.lock().await;
                port_release(&mut st, port, false, false);
                continue;
            }
        };
        let stt = head.status;
        if matches!(stt, 301 | 302 | 303 | 307) {
            let loc = head.headers.get("location").cloned().unwrap_or_default();
            drop_lane_conn(lane_conn, open_conns);
            let abs = resolve_redirect(&req_url, &loc);
            let mut st = state.lock().await;
            if !loc.is_empty() {
                st.final_url.insert((port, url.clone()), abs);
            }
            // 普通 CDN 跳转不是节点故障：不记冷却，下一次继续用同一端口走解析后的新地址
            port_release(&mut st, port, true, false);
            drop(st);
            if loc.is_empty() {
                last_err = "redirect without location".into();
                continue;
            }
            redirects += 1;
            if redirects > 4 {
                last_err = "too many redirects".into();
                break;
            }
            tried.remove(&port);
            force_port = Some(port);
            continue;
        }
        if stt != 206 {
            drop_lane_conn(lane_conn, open_conns);
            let hard = matches!(stt, 403 | 407 | 502);
            let drop_final = matches!(stt, 403 | 410);
            let mut st = state.lock().await;
            if drop_final {
                st.final_url.remove(&(port, url.clone()));
            }
            port_release(&mut st, port, false, hard);
            last_err = format!("status {stt}");
            continue;
        }
        let dir = entry_dir(&data, entry_id);
        let bin = dir.join(format!("{idx}.bin"));
        let part = dir.join(format!("{idx}.bin.part-{lid}-{attempt}-{}", std::process::id()));
        if std::fs::create_dir_all(&dir).is_err() {
            let mut st = state.lock().await;
            port_release(&mut st, port, false, false);
            last_err = "mkdir failed".into();
            continue;
        }
        let body_res = {
            let conn = lane_conn.as_mut().unwrap();
            conn.read_body_to_file(&head, &part, &live_counter).await
        };
        match body_res {
            Ok((written, total, ctype)) => {
                if lane_conn.as_ref().map(|c| c.dead).unwrap_or(true) {
                    drop_lane_conn(lane_conn, open_conns);
                }
                let mut drop_files: Vec<PathBuf> = Vec::new();
                let mut done = false;
                {
                    let mut st = state.lock().await;
                    if let Some(e) = st.entries.get_mut(&url) {
                        if e.dead {
                            let _ = std::fs::remove_file(&part);
                            e.claimed.remove(&idx);
                            port_release(&mut st, port, true, false);
                            ok = true;
                            break;
                        }
                        let target = if e.blocks.contains_key(&idx) {
                            None
                        } else {
                            Some(bin.clone())
                        };
                        if let Some(target) = target {
                            if std::fs::rename(&part, &target).is_err() {
                                let _ = std::fs::remove_file(&part);
                            }
                            e.blocks.insert(
                                idx,
                                BlockMeta {
                                    path: target,
                                    length: written,
                                },
                            );
                        } else {
                            let _ = std::fs::remove_file(&part);
                        }
                        if let Some(t) = total {
                            e.total = Some(t);
                        }
                        if !ctype.is_empty()
                            && (ctype.contains("video")
                                || ctype.contains("audio")
                                || ctype.contains("mp4")
                                || ctype.contains("octet"))
                        {
                            e.ctype = ctype.clone();
                        }
                        e.claimed.remove(&idx);
                        e.claim_t.remove(&idx);
                        e.tries.remove(&idx);
                        e.last = now_sec();
                        let pb = e.play / BLOCK;
                        let min_keep = pb.saturating_sub(8);
                        let old: Vec<u64> = e
                            .blocks
                            .keys()
                            .copied()
                            .filter(|k| *k < min_keep)
                            .collect();
                        for k in old {
                            if let Some(b) = e.blocks.remove(&k) {
                                if !b.path.as_os_str().is_empty() {
                                    drop_files.push(b.path);
                                }
                            }
                            e.claim_t.remove(&k);
                            e.tries.remove(&k);
                            e.claimed.remove(&k);
                        }
                        done = true;
                    } else {
                        let _ = std::fs::remove_file(&part);
                    }
                    port_release(&mut st, port, true, false);
                }
                for p in drop_files {
                    let _ = std::fs::remove_file(p);
                }
                if done {
                    if idx % 32 == 0 {
                        log_msg(
                            &data,
                            &format!(
                                "lane={} {} len={} port={} attempt={}",
                                lid, idx, written, port, attempt
                            ),
                        );
                    }
                    ok = true;
                    break;
                }
            }
            Err(e) => {
                let _ = std::fs::remove_file(&part);
                drop_lane_conn(lane_conn, open_conns);
                let mut st = state.lock().await;
                port_release(&mut st, port, false, false);
                last_err = e;
            }
        }
    }
    if !ok {
        let mut st = state.lock().await;
        if let Some(e) = st.entries.get_mut(&url) {
            e.claimed.remove(&idx);
            let t = e.tries.entry(idx).or_insert(0);
            if *t >= 8 {
                *t = 8;
            }
        }
        let _ = last_err;
    }
}

async fn lane(lid: usize, state: Arc<Mutex<State>>, data: PathBuf) {
    let mut lane_conn: Option<UpstreamConn> = None;
    let mut idle_since = 0f64;
    let open_conns = {
        let st = state.lock().await;
        st.open_conns.clone()
    };
    loop {
        let task = {
            let mut st = state.lock().await;
            next_task(&mut st)
        };
        let Some((url, idx)) = task else {
            if lane_conn.is_some() {
                if idle_since == 0.0 {
                    idle_since = now_sec();
                } else if now_sec() - idle_since > 3.0 {
                    drop_lane_conn(&mut lane_conn, &open_conns);
                    idle_since = 0.0;
                }
            }
            tokio::time::sleep(Duration::from_millis(40)).await;
            continue;
        };
        idle_since = 0.0;
        {
            let mut st = state.lock().await;
            st.in_flight += 1;
        }
        process_task(state.clone(), data.clone(), lid, url, idx, &mut lane_conn, &open_conns).await;
        {
            let mut st = state.lock().await;
            st.in_flight = st.in_flight.saturating_sub(1);
        }
    }
}
fn parse_range(hdrs: &HashMap<String, String>, req_path: &str, total: u64) -> (u64, u64) {
    let mut rng = hdrs.get("range").cloned();
    if rng.is_none() {
        if let Some(qi) = req_path.find('?') {
            for part in req_path[qi + 1..].split('&') {
                if let Some(v) = part.strip_prefix("range=") {
                    rng = Some(v.replace("%3d", "=").replace("%3D", "="));
                }
            }
        }
    }
    let mut a: u64 = 0;
    let mut b: Option<u64> = None;
    if let Some(r) = rng {
        if r.to_ascii_lowercase().starts_with("bytes=") {
            let first = r[6..].split(',').next().unwrap_or("").trim();
            if let Some(dash) = first.find('-') {
                let s = &first[..dash];
                let e = &first[dash + 1..];
                if s.is_empty() && !e.is_empty() {
                    if let Ok(n) = e.parse::<u64>() {
                        a = total.saturating_sub(n);
                        b = Some(total.saturating_sub(1));
                    }
                } else {
                    a = s.parse::<u64>().unwrap_or(0);
                    b = if e.is_empty() {
                        None
                    } else {
                        e.parse::<u64>().ok()
                    };
                }
            }
        }
    }
    let last = total.saturating_sub(1);
    (a, b.unwrap_or(last).min(last))
}

struct ClientGuard {
    live: Arc<AtomicUsize>,
}
impl Drop for ClientGuard {
    fn drop(&mut self) {
        self.live.fetch_sub(1, Ordering::SeqCst);
    }
}

async fn serve_video(
    stream: &mut tokio_rustls::server::TlsStream<TcpStream>,
    state: &Arc<Mutex<State>>,
    data: &Path,
    hostname: &str,
    req_path: &str,
    hdrs: &HashMap<String, String>,
    method: &str,
) -> bool {
    let url = format!("https://{hostname}{req_path}");
    let _ = std::fs::remove_file(data.join(".accel-idle"));
    if method.eq_ignore_ascii_case("HEAD") {
        // 仅探测元数据：走普通透传，不能为 HEAD 建预取条目白拉 120MB
        {
            let mut st = state.lock().await;
            st.passthrough_active += 1;
        }
        let r = passthrough_video(stream, state, data, hostname, req_path, hdrs, method).await;
        {
            let mut st = state.lock().await;
            st.passthrough_active = st.passthrough_active.saturating_sub(1);
        }
        return r;
    }
    let req_alt = alt_key_of(&url);
    let has_alt = {
        let st = state.lock().await;
        !req_alt.is_empty() && st.alt_keys.contains(&req_alt)
    };
    if !has_alt {
        {
            let mut st = state.lock().await;
            st.passthrough_active += 1;
        }
        let r = passthrough_video(stream, state, data, hostname, req_path, hdrs, method).await;
        {
            let mut st = state.lock().await;
            st.passthrough_active = st.passthrough_active.saturating_sub(1);
        }
        return r;
    }
    let live_counter;
    {
        let mut st = state.lock().await;
        if !st.entries.contains_key(&url) {
            st.next_id += 1;
            let id = st.next_id;
            let e = Entry::new(id, url.clone(), req_alt.clone());
            st.entries.insert(url.clone(), e);
        }
        let Some(e) = st.entries.get_mut(&url) else {
            return false;
        };
        e.clients.fetch_add(1, Ordering::SeqCst);
        e.last = now_sec();
        live_counter = e.clients.clone();
    }
    let _guard = ClientGuard { live: live_counter };
    let wait_deadline = Instant::now() + Duration::from_secs(25);
    let total_opt = loop {
        let (total, dead) = {
            let st = state.lock().await;
            let e = st.entries.get(&url);
            (
                e.and_then(|e| e.total),
                e.map(|e| e.dead).unwrap_or(true),
            )
        };
        if total.is_some() || dead || Instant::now() >= wait_deadline {
            break total;
        }
        tokio::time::sleep(Duration::from_millis(120)).await;
    };
    let Some(total) = total_opt else {
        let _ = stream
            .write_all(
                b"HTTP/1.1 504 Gateway Timeout\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            )
            .await;
        return false;
    };
    let (a0, _) = parse_range(hdrs, req_path, total);
    if a0 > 0 {
        let mut st = state.lock().await;
        if let Some(e) = st.entries.get_mut(&url) {
            e.play = a0;
        }
    }
    let (a, b) = parse_range(hdrs, req_path, total);
    if a > b || a >= total {
        let _ = stream
            .write_all(
                b"HTTP/1.1 416 Range Not Satisfiable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            )
            .await;
        return false;
    }
    let length = b - a + 1;
    let ctype = {
        let mut st = state.lock().await;
        if let Some(e) = st.entries.get_mut(&url) {
            e.play = a;
        }
        st.entries
            .get(&url)
            .map(|e| e.ctype.clone())
            .unwrap_or_else(|| "video/mp4".into())
    };
    let head = format!(
        "HTTP/1.1 206 Partial Content\r\nContent-Type: {}\r\nContent-Range: bytes {}-{}/{}\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nConnection: keep-alive\r\n\r\n",
        ctype, a, b, total, length
    );
    if stream.write_all(head.as_bytes()).await.is_err() {
        return false;
    }
    if method.eq_ignore_ascii_case("HEAD") {
        return true;
    }
    let t_start = Instant::now();
    let mut pos = a;
    let mut sent: u64 = 0;
    let mut buf = vec![0u8; 64 * 1024];
    while pos <= b {
        let bi = pos / BLOCK;
        let deadline = Instant::now() + Duration::from_secs(40);
        let block = loop {
            let got = {
                let mut st = state.lock().await;
                if let Some(e) = st.entries.get_mut(&url) {
                    e.play = pos;
                    e.last = now_sec();
                    if let Some(bl) = e.blocks.get(&bi).cloned() {
                        Some(Some(bl))
                    } else {
                        let t = e.tries.get(&bi).copied().unwrap_or(0);
                        if !e.claimed.contains(&bi) && t >= 8 {
                            e.tries.insert(bi, 0);
                        }
                        Some(None)
                    }
                } else {
                    None
                }
            };
            match got {
                None => break None,
                Some(Some(bl)) => break Some(bl),
                Some(None) => {}
            }
            if Instant::now() >= deadline {
                break None;
            }
            tokio::time::sleep(Duration::from_millis(25)).await;
        };
        let Some(bl) = block else {
            log_msg(data, &format!("block {bi} timeout"));
            return false;
        };
        let off = pos - bi * BLOCK;
        if bl.length <= off || bl.path.as_os_str().is_empty() {
            return false;
        }
        let len = (bl.length - off).min(b - pos + 1);
        let Ok(mut f) = tokio::fs::File::open(&bl.path).await else {
            return false;
        };
        if f.seek(std::io::SeekFrom::Start(off)).await.is_err() {
            return false;
        }
        let mut left = len;
        while left > 0 {
            let want = left.min(buf.len() as u64) as usize;
            let Ok(n) = f.read(&mut buf[..want]).await else {
                return false;
            };
            if n == 0 {
                return false;
            }
            if stream.write_all(&buf[..n]).await.is_err() {
                return false;
            }
            sent += n as u64;
            pos += n as u64;
            left -= n as u64;
            let mut st = state.lock().await;
            if let Some(e) = st.entries.get_mut(&url) {
                e.play = pos;
                e.last = now_sec();
            }
        }
        drop(f);
        let mut drop_files = Vec::new();
        {
            let mut st = state.lock().await;
            if let Some(e) = st.entries.get_mut(&url) {
                let pb = e.play / BLOCK;
                let min_keep = pb.saturating_sub(8);
                let old: Vec<u64> = e.blocks.keys().copied().filter(|k| *k < min_keep).collect();
                for k in old {
                    if let Some(bm) = e.blocks.remove(&k) {
                        if !bm.path.as_os_str().is_empty() {
                            drop_files.push(bm.path);
                        }
                    }
                    e.claim_t.remove(&k);
                    e.tries.remove(&k);
                    e.claimed.remove(&k);
                }
            }
        }
        for p in drop_files {
            let _ = std::fs::remove_file(p);
        }
    }
    let dt = t_start.elapsed().as_secs_f64().max(0.01);
    log_msg(
        data,
        &format!(
            "served {hostname} {:.1}MB in {:.1}s = {:.1} Mbps range={a}-{b}/{total}",
            sent as f64 / 1e6,
            t_start.elapsed().as_secs_f64(),
            sent as f64 * 8.0 / 1e6 / dt
        ),
    );
    true
}

async fn passthrough_video(
    stream: &mut tokio_rustls::server::TlsStream<TcpStream>,
    state: &Arc<Mutex<State>>,
    data: &Path,
    hostname: &str,
    req_path: &str,
    hdrs: &HashMap<String, String>,
    method: &str,
) -> bool {
    let (tls, port) = {
        let st = state.lock().await;
        (st.tls.clone(), st.fallback_port)
    };
    let mut up = match open_tls_tunnel(port, hostname, &tls).await {
        Ok(s) => s,
        Err(e) => {
            log_msg(data, &format!("passthrough connect fail {hostname}: {e}"));
            let _ = stream
                .write_all(b"HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                .await;
            return false;
        }
    };
    let m = if method.eq_ignore_ascii_case("HEAD") { "HEAD" } else { "GET" };
    let mut raw = format!(
        "{m} {req_path} HTTP/1.1\r\nHost: {hostname}\r\nUser-Agent: {UA}\r\nAccept-Encoding: identity\r\nConnection: close\r\n"
    );
    for k in ["range", "if-range", "accept", "referer", "origin"] {
        if let Some(v) = hdrs.get(k) {
            raw.push_str(&format!("{k}: {v}\r\n"));
        }
    }
    raw.push_str("\r\n");
    if tokio::time::timeout(Duration::from_secs(15), up.write_all(raw.as_bytes()))
        .await
        .is_err()
    {
        let _ = stream
            .write_all(b"HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            .await;
        return false;
    }
    let mut buf = [0u8; 16384];
    loop {
        match tokio::time::timeout(Duration::from_secs(30), up.read(&mut buf)).await {
            Ok(Ok(n)) if n > 0 => {
                if stream.write_all(&buf[..n]).await.is_err() {
                    break;
                }
            }
            _ => break,
        }
    }
    log_msg(data, &format!("passthrough {hostname} {method}"));
    false
}
async fn handle_client(
    tcp: TcpStream,
    state: Arc<Mutex<State>>,
    data: PathBuf,
    acceptor: TlsAcceptor,
) {
    let _ = tcp.set_nodelay(true);
    let mut tcp = tcp;
    let mut buf = Vec::new();
    let head = match read_head(&mut tcp, &mut buf, 30000).await {
        Ok(Some(h)) => h,
        _ => return,
    };
    let (first, _) = parse_headers(&head);
    if !first.to_ascii_uppercase().starts_with("CONNECT ") {
        let _ = tcp
            .write_all(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n")
            .await;
        return;
    }
    let target = first.split_whitespace().nth(1).unwrap_or("");
    let hostname = parse_connect_host(target);
    if tcp
        .write_all(b"HTTP/1.1 200 Connection established\r\n\r\n")
        .await
        .is_err()
    {
        return;
    }
    let tls = match tokio::time::timeout(Duration::from_secs(15), acceptor.accept(tcp)).await {
        Ok(Ok(t)) => t,
        _ => return,
    };
    let mut stream = tls;
    let mut buf: Vec<u8> = Vec::new();
    let mut host = hostname;
    loop {
        let head = match read_head(&mut stream, &mut buf, 180000).await {
            Ok(Some(h)) => h,
            _ => break,
        };
        let (first, mut hdrs) = parse_headers(&head);
        let mut parts = first.split_whitespace();
        let method = parts.next().unwrap_or("").to_string();
        let mut req_path = parts.next().unwrap_or("").to_string();
        if req_path.is_empty() {
            break;
        }
        if req_path.starts_with("http://") || req_path.starts_with("https://") {
            if let Ok(u) = url::Url::parse(&req_path) {
                if let Some(h) = u.host_str() {
                    host = h.to_string();
                }
                req_path = format!(
                    "{}{}",
                    u.path(),
                    u.query().map(|q| format!("?{q}")).unwrap_or_default()
                );
            }
        }
        if !method.eq_ignore_ascii_case("GET") && !method.eq_ignore_ascii_case("HEAD") {
            let _ = stream
                .write_all(
                    b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                )
                .await;
            break;
        }
        hdrs.retain(|_, v| !v.is_empty());
        let ok = serve_video(&mut stream, &state, &data, &host, &req_path, &hdrs, &method).await;
        if !ok {
            break;
        }
    }
}

fn parse_pem_blocks(pem: &str, label: &str) -> Vec<Vec<u8>> {
    let begin = format!("-----BEGIN {label}-----");
    let end = format!("-----END {label}-----");
    let mut out = Vec::new();
    let mut collecting = false;
    let mut b64 = String::new();
    for line in pem.lines() {
        let t = line.trim();
        if t == begin {
            collecting = true;
            b64.clear();
        } else if t == end && collecting {
            collecting = false;
            if let Ok(bytes) = B64.decode(b64.trim()) {
                out.push(bytes);
            }
        } else if collecting {
            b64.push_str(t);
        }
    }
    out
}

fn load_tls(data: &Path) -> Result<TlsAcceptor, String> {
    let cert_pem = std::fs::read_to_string(data.join("leaf.crt")).map_err(|e| e.to_string())?;
    let key_pem = std::fs::read_to_string(data.join("leaf.key")).map_err(|e| e.to_string())?;
    let certs: Vec<CertificateDer<'static>> = parse_pem_blocks(&cert_pem, "CERTIFICATE")
        .into_iter()
        .map(CertificateDer::from)
        .collect();
    if certs.is_empty() {
        return Err("no cert".into());
    }
    let mut key: Option<PrivateKeyDer<'static>> = None;
    for (label, kind) in [
        ("PRIVATE KEY", 0),
        ("RSA PRIVATE KEY", 1),
        ("EC PRIVATE KEY", 2),
    ] {
        let blocks = parse_pem_blocks(&key_pem, label);
        if let Some(der) = blocks.into_iter().next() {
            key = Some(match kind {
                0 => PrivateKeyDer::Pkcs8(PrivatePkcs8KeyDer::from(der)),
                1 => PrivateKeyDer::Pkcs1(PrivatePkcs1KeyDer::from(der)),
                _ => PrivateKeyDer::Sec1(PrivateSec1KeyDer::from(der)),
            });
            break;
        }
    }
    let key = key.ok_or_else(|| "no private key".to_string())?;
    let mut cfg = ServerConfig::builder()
        .with_no_client_auth()
        .with_single_cert(certs, key)
        .map_err(|e| e.to_string())?;
    cfg.alpn_protocols = vec![b"http/1.1".to_vec()];
    Ok(TlsAcceptor::from(Arc::new(cfg)))
}

fn parse_u16_arg(args: &HashMap<String, String>, key: &str, def: u16) -> u16 {
    args.get(key)
        .and_then(|v| v.parse::<u16>().ok())
        .unwrap_or(def)
}

/// 空闲/启动完成时把本进程已不用的物理页还给系统，不依赖桌面端看门狗是否及时触发。
#[cfg(windows)]
fn trim_self_working_set() {
    #[link(name = "psapi")]
    extern "system" {
        fn EmptyWorkingSet(h_process: *mut std::ffi::c_void) -> i32;
    }
    extern "system" {
        fn GetCurrentProcess() -> *mut std::ffi::c_void;
    }
    unsafe {
        EmptyWorkingSet(GetCurrentProcess());
    }
}

#[cfg(not(windows))]
fn trim_self_working_set() {}

async fn idle_loop(state: Arc<Mutex<State>>, data: PathBuf) {
    let mut was_idle = true;
    loop {
        tokio::time::sleep(Duration::from_secs(2)).await;
        let mut drop_dirs: Vec<PathBuf> = Vec::new();
        let mut became_idle = false;
        {
            let mut st = state.lock().await;
            let now = now_sec();
            let keys: Vec<String> = st
                .entries
                .iter()
                .filter(|(_, e)| {
                    e.clients.load(Ordering::Relaxed) == 0 && now - e.last > 15.0
                })
                .map(|(k, _)| k.clone())
                .collect();
            for k in keys {
                if let Some(e) = st.entries.remove(&k) {
                    drop_dirs.push(entry_dir(&data, e.id));
                    st.final_url.retain(|(_, u), _| u != &k);
                }
            }
            let live = st
                .entries
                .values()
                .any(|e| e.clients.load(Ordering::Relaxed) > 0)
                || st.passthrough_active > 0;
            let open_conns = st.open_conns.load(Ordering::Relaxed);
            let idle = !live && st.in_flight == 0 && open_conns == 0;
            if live {
                let _ = std::fs::remove_file(data.join(".accel-idle"));
            }
            if idle && !was_idle {
                let _ = std::fs::write(data.join(".accel-idle"), format!("{}", now_sec()));
                became_idle = true;
            }
            was_idle = idle;
        }
        for d in drop_dirs {
            let _ = tokio::fs::remove_dir_all(d).await;
        }
        if became_idle {
            trim_self_working_set();
            log_msg(&data, "closed idle upstream conns");
        }
    }
}

fn main() {
    // 限制工作线程栈、阻塞线程池规模：避免 120 路并发文件操作按需拉起大量阻塞线程吃内存
    let rt = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .thread_stack_size(1024 * 1024)
        .max_blocking_threads(8)
        .enable_all()
        .build()
        .expect("runtime");
    rt.block_on(run_main());
}

async fn run_main() {
    let _ = rustls::crypto::ring::default_provider().install_default();
    let mut args: HashMap<String, String> = HashMap::new();
    let argv: Vec<String> = std::env::args().skip(1).collect();
    let mut i = 0;
    while i < argv.len() {
        let a = &argv[i];
        if let Some(k) = a.strip_prefix("--") {
            if i + 1 < argv.len() && !argv[i + 1].starts_with("--") {
                args.insert(k.to_string(), argv[i + 1].clone());
                i += 2;
                continue;
            }
            args.insert(k.to_string(), "true".into());
        }
        i += 1;
    }
    let data = PathBuf::from(args.get("data").cloned().unwrap_or_else(|| ".".into()));
    let listen = parse_u16_arg(&args, "listen", 18899);
    let fallback_port = parse_u16_arg(&args, "fallback-port", 17891);
    let lane_mult = args
        .get("lanes-mult")
        .and_then(|v| v.parse::<usize>().ok())
        .unwrap_or(3)
        .max(1);
    let ahead = args
        .get("ahead-blocks")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(DEFAULT_AHEAD)
        .clamp(8, 480);
    let _ = std::fs::remove_dir_all(block_dir(&data));
    let ports_all: Vec<u16> = std::fs::read_to_string(data.join("ports.txt"))
        .unwrap_or_default()
        .split_whitespace()
        .filter_map(|x| x.parse::<u16>().ok())
        .collect();
    log_msg(
        &data,
        &format!(
            "=== ihui-net-accel-native starting === ports={} lane_mult={} ahead={} listen={}",
            ports_all.len(),
            lane_mult,
            ahead,
            listen
        ),
    );
    let acceptor = match load_tls(&data) {
        Ok(a) => a,
        Err(e) => {
            log_msg(&data, &format!("fatal tls: {e}"));
            std::process::exit(2);
        }
    };
    let mut health = HashMap::new();
    for p in &ports_all {
        health.insert(*p, PortHealth::default());
    }
    let mut st = State {
        entries: HashMap::new(),
        health,
        active_ports: ports_all.clone(),
        port_rr: 0,
        port_alt: HashMap::new(),
        alt_keys: HashSet::new(),
        final_url: HashMap::new(),
        tls: build_upstream_tls(),
        fallback_port,
        passthrough_active: 0,
        open_conns: Arc::new(AtomicUsize::new(0)),
        ahead,
        next_id: 0,
        in_flight: 0,
    };
    refresh_assets(&data, &ports_all, &mut st);
    let state = Arc::new(Mutex::new(st));
    let lanes = (ports_all.len() * lane_mult).max(1);
    {
        let state = state.clone();
        let data = data.clone();
        let ports_ref = ports_all.clone();
        tokio::spawn(async move {
            loop {
                tokio::time::sleep(Duration::from_secs(2)).await;
                let mut st = state.lock().await;
                refresh_assets(&data, &ports_ref, &mut st);
            }
        });
    }
    {
        let state = state.clone();
        let data = data.clone();
        tokio::spawn(idle_loop(state, data));
    }
    log_msg(&data, &format!("lanes={lanes}"));
    for lid in 0..lanes {
        let state = state.clone();
        let data = data.clone();
        tokio::spawn(lane(lid, state, data));
    }
    let _ = std::fs::remove_file(data.join(".accel-idle"));
    let listener = match TcpListener::bind(("127.0.0.1", listen)).await {
        Ok(l) => l,
        Err(e) => {
            log_msg(&data, &format!("fatal listen: {e}"));
            std::process::exit(1);
        }
    };
    log_msg(&data, &format!("listening on {listen}"));
    let _ = std::fs::write(data.join(".accel-idle"), format!("{}", now_sec()));
    trim_self_working_set();
    loop {
        match listener.accept().await {
            Ok((tcp, _)) => {
                let state = state.clone();
                let data = data.clone();
                let acceptor = acceptor.clone();
                tokio::spawn(handle_client(tcp, state, data, acceptor));
            }
            Err(_) => tokio::time::sleep(Duration::from_millis(50)).await,
        }
    }
}
