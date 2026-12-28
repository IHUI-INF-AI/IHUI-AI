// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! SSE 边车。
//!
//! 形态刻意是**独立进程**而不是改写 `apps/api` 的 SSE 路由：
//! 现有路由里混着会话注册、重放缓冲、计费与降级，直接替换风险过高；边车只做
//! "上游流 → 下游流" 的传输层职责，可用环境变量选择性接入，出问题可整进程摘掉。
//!
//! 能力：
//! - 固定上游地址（不做任意 URL 代理，杜绝 SSRF）；
//! - Bearer token 鉴权（常量时间比较）；
//! - 并发上限（信号量，满则 503，不排队打爆上游）；
//! - 心跳注释帧（默认 15s），空闲连接不被中间层掐断；
//! - 背压沿用 axum/reqwest 的流式 poll，不把整段 SSE 缓进内存。

use std::net::{IpAddr, SocketAddr};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;

use axum::body::{Body, Bytes};
use axum::extract::State;
use axum::http::{header, HeaderMap, HeaderName, HeaderValue, Request, Response, StatusCode};
use axum::routing::{any, get};
use axum::{Json, Router};
use futures_util::StreamExt;
use reqwest::Url;
use serde_json::json;
use tokio::net::TcpListener;

const DEFAULT_BIND: &str = "127.0.0.1:8799";
const DEFAULT_MAX_CONNECTIONS: usize = 128;
const DEFAULT_HEARTBEAT_SECS: u64 = 15;
const DEFAULT_CONNECT_TIMEOUT_SECS: u64 = 10;

#[derive(Debug, Clone)]
pub struct Config {
    pub bind: SocketAddr,
    pub upstream: Url,
    pub token: Option<String>,
    pub max_connections: usize,
    pub heartbeat: Duration,
    pub connect_timeout: Duration,
}

impl Config {
    /// 从环境读取；任何一项非法都返回可读错误，不带着半截配置启动。
    pub fn from_env() -> Result<Self, String> {
        Self::from_lookup(|key| std::env::var(key).ok())
    }

    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, String> {
        let bind_raw = lookup("IHUI_SSE_BIND").unwrap_or_else(|| DEFAULT_BIND.to_string());
        let bind: SocketAddr = bind_raw
            .parse()
            .map_err(|error| format!("IHUI_SSE_BIND 非法（{bind_raw}）: {error}"))?;

        let upstream_raw = lookup("IHUI_SSE_UPSTREAM")
            .filter(|value| !value.trim().is_empty())
            .ok_or_else(|| "缺少 IHUI_SSE_UPSTREAM（固定上游 SSE 地址）".to_string())?;
        let upstream = Url::parse(upstream_raw.trim())
            .map_err(|error| format!("IHUI_SSE_UPSTREAM 非法: {error}"))?;
        if !matches!(upstream.scheme(), "http" | "https") {
            return Err("IHUI_SSE_UPSTREAM 只接受 http/https".into());
        }

        let token = lookup("IHUI_SSE_TOKEN")
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());

        if token.is_none() && !is_loopback(&bind.ip()) {
            return Err("非回环监听必须配置 IHUI_SSE_TOKEN".into());
        }

        let max_connections = parse_usize(
            lookup("IHUI_SSE_MAX_CONNECTIONS"),
            DEFAULT_MAX_CONNECTIONS,
            "IHUI_SSE_MAX_CONNECTIONS",
        )?;
        let heartbeat_secs = parse_usize(
            lookup("IHUI_SSE_HEARTBEAT_SECS"),
            DEFAULT_HEARTBEAT_SECS as usize,
            "IHUI_SSE_HEARTBEAT_SECS",
        )?;
        let connect_timeout_secs = parse_usize(
            lookup("IHUI_SSE_CONNECT_TIMEOUT_SECS"),
            DEFAULT_CONNECT_TIMEOUT_SECS as usize,
            "IHUI_SSE_CONNECT_TIMEOUT_SECS",
        )?;

        Ok(Self {
            bind,
            upstream,
            token,
            max_connections,
            heartbeat: Duration::from_secs(heartbeat_secs as u64),
            connect_timeout: Duration::from_secs(connect_timeout_secs as u64),
        })
    }
}

fn parse_usize(
    value: Option<String>,
    default: usize,
    name: &str,
) -> Result<usize, String> {
    match value {
        None => Ok(default),
        Some(raw) => raw
            .trim()
            .parse::<usize>()
            .ok()
            .filter(|value| *value > 0)
            .ok_or_else(|| format!("{name} 需要正整数（收到 {raw}）")),
    }
}

fn is_loopback(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_loopback(),
        IpAddr::V6(v6) => v6.is_loopback(),
    }
}

struct AppState {
    config: Config,
    client: reqwest::Client,
    semaphore: Arc<tokio::sync::Semaphore>,
    active: Arc<AtomicUsize>,
}

/// 构造路由，供 `run` 与测试共用。
pub fn app(config: Config) -> Router {
    let max = config.max_connections;
    let client = reqwest::Client::builder()
        .connect_timeout(config.connect_timeout)
        .pool_max_idle_per_host(32)
        .build()
        .expect("reqwest client 初始化失败");
    let state = Arc::new(AppState {
        config,
        client,
        semaphore: Arc::new(tokio::sync::Semaphore::new(max)),
        active: Arc::new(AtomicUsize::new(0)),
    });

    Router::new()
        .route("/healthz", get(health))
        .route("/v1/chat/stream", any(proxy))
        .with_state(state)
}

async fn health(State(state): State<Arc<AppState>>) -> Json<serde_json::Value> {
    Json(json!({
        "status": "ok",
        "service": "ihui-sse",
        "active": state.active.load(Ordering::Relaxed),
        "max_connections": state.config.max_connections,
        "upstream": state.config.upstream.as_str(),
    }))
}

async fn proxy(
    State(state): State<Arc<AppState>>,
    request: Request<Body>,
) -> Response<Body> {
    if !authorized(&state.config, request.headers()) {
        return json_error(StatusCode::UNAUTHORIZED, "未授权：Bearer token 缺失或不匹配");
    }

    let permit = match state.semaphore.clone().try_acquire_owned() {
        Ok(permit) => permit,
        Err(_) => {
            return json_error(
                StatusCode::SERVICE_UNAVAILABLE,
                "连接数已满，请稍后重试（边车不做无界排队）",
            )
        }
    };

    let (parts, body) = request.into_parts();
    let mut upstream_url = state.config.upstream.clone();
    if let Some(query) = parts.uri.query() {
        upstream_url.set_query(Some(query));
    }

    let method = match reqwest::Method::from_bytes(parts.method.as_str().as_bytes()) {
        Ok(method) => method,
        Err(_) => return json_error(StatusCode::BAD_REQUEST, "不支持的请求方法"),
    };
    let headers = forwarded_headers(&parts.headers);
    let mut builder = state.client.request(method.clone(), upstream_url).headers(headers);
    if !matches!(method, reqwest::Method::GET | reqwest::Method::HEAD) {
        builder = builder.body(reqwest::Body::wrap_stream(body.into_data_stream()));
    }

    let upstream = match builder.send().await {
        Ok(response) => response,
        Err(error) => {
            return json_error(
                StatusCode::BAD_GATEWAY,
                &format!("上游连接失败: {error}"),
            )
        }
    };

    let status = StatusCode::from_u16(upstream.status().as_u16())
        .unwrap_or(StatusCode::BAD_GATEWAY);
    let is_sse = upstream
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(|value| value.to_ascii_lowercase().starts_with("text/event-stream"))
        .unwrap_or(false);

    let mut response = Response::new(Body::empty());
    *response.status_mut() = status;
    for (name, value) in upstream.headers() {
        if is_hop_by_hop(name) || name == header::CONTENT_LENGTH {
            continue;
        }
        response.headers_mut().insert(name.clone(), value.clone());
    }
    if is_sse {
        response.headers_mut().insert(
            header::CACHE_CONTROL,
            HeaderValue::from_static("no-cache, no-transform"),
        );
        response.headers_mut().insert(
            HeaderName::from_static("x-accel-buffering"),
            HeaderValue::from_static("no"),
        );
    }

    state.active.fetch_add(1, Ordering::Relaxed);
    let upstream_stream = upstream
        .bytes_stream()
        .map(|result| result.map_err(|error| std::io::Error::new(std::io::ErrorKind::Other, error)));

    let stream = if is_sse {
        let heartbeat = state.config.heartbeat;
        let mut upstream_stream = upstream_stream;
        async_stream::stream! {
            let mut ticker = tokio::time::interval(heartbeat);
            ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                tokio::select! {
                    item = upstream_stream.next() => match item {
                        Some(item) => yield item,
                        None => break,
                    },
                    _ = ticker.tick() => {
                        yield Ok(Bytes::from_static(b": ihui-sse heartbeat\n\n"));
                    }
                }
            }
        }
        .boxed()
    } else {
        upstream_stream.boxed()
    };

    let active = state.active.clone();
    let permit_guard = permit;
    let guarded = stream.map(move |item| {
        let _keep_alive = &permit_guard;
        item
    });
    // active 计数随 body 生命周期收口：连接结束/被丢弃时减一。
    let active_drop = ActiveDrop {
        active,
        done: false,
    };
    let body_stream = guarded.map(move |item| {
        let _keep = &active_drop;
        item
    });

    *response.body_mut() = Body::from_stream(body_stream);
    response
}

struct ActiveDrop {
    active: Arc<AtomicUsize>,
    done: bool,
}

impl Drop for ActiveDrop {
    fn drop(&mut self) {
        if !self.done {
            self.active.fetch_sub(1, Ordering::Relaxed);
        }
    }
}

fn authorized(config: &Config, headers: &HeaderMap) -> bool {
    let Some(expected) = config.token.as_deref() else {
        return true;
    };
    let Some(value) = headers.get(header::AUTHORIZATION).and_then(|value| value.to_str().ok())
    else {
        return false;
    };
    let Some(token) = value.strip_prefix("Bearer ") else {
        return false;
    };
    constant_time_eq(token.as_bytes(), expected.as_bytes())
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    let mut diff = 0u8;
    for (a, b) in left.iter().zip(right.iter()) {
        diff |= a ^ b;
    }
    diff == 0
}

fn forwarded_headers(headers: &HeaderMap) -> HeaderMap {
    let mut out = HeaderMap::new();
    for (name, value) in headers {
        if is_hop_by_hop(name)
            || name == header::HOST
            || name == header::CONTENT_LENGTH
            || name == header::ACCEPT_ENCODING
        {
            continue;
        }
        out.insert(name.clone(), value.clone());
    }
    out
}

fn is_hop_by_hop(name: &HeaderName) -> bool {
    matches!(
        name.as_str(),
        "connection"
            | "keep-alive"
            | "proxy-authenticate"
            | "proxy-authorization"
            | "te"
            | "trailer"
            | "transfer-encoding"
            | "upgrade"
    )
}

fn json_error(status: StatusCode, message: &str) -> Response<Body> {
    let body = json!({ "error": message });
    let mut response = Response::new(Body::from(body.to_string()));
    *response.status_mut() = status;
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json; charset=utf-8"),
    );
    response
}

/// 启动边车；绑定失败直接返回错误，由 systemd/守护进程决定重试。
pub async fn run(config: Config) -> Result<(), String> {
    let listener = TcpListener::bind(config.bind)
        .await
        .map_err(|error| format!("绑定 {} 失败: {error}", config.bind))?;
    let local = listener
        .local_addr()
        .map_err(|error| format!("读取监听地址失败: {error}"))?;
    eprintln!(
        "ihui-sse 已启动 bind={} upstream={} max_connections={} heartbeat={:?}",
        local,
        config.upstream,
        config.max_connections,
        config.heartbeat
    );
    axum::serve(listener, app(config))
        .await
        .map_err(|error| format!("边车退出: {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Error;

    fn config_for(bind: &str, upstream: SocketAddr, token: Option<&str>) -> Config {
        Config {
            bind: bind.parse().unwrap(),
            upstream: Url::parse(&format!("http://{upstream}/stream")).unwrap(),
            token: token.map(str::to_string),
            max_connections: 8,
            heartbeat: Duration::from_secs(1),
            connect_timeout: Duration::from_secs(5),
        }
    }

    #[test]
    fn config_requires_upstream() {
        let error = Config::from_lookup(|_| None).unwrap_err();
        assert!(error.contains("IHUI_SSE_UPSTREAM"));
    }

    #[test]
    fn config_rejects_public_bind_without_token() {
        let error = Config::from_lookup(|key| match key {
            "IHUI_SSE_BIND" => Some("0.0.0.0:8799".to_string()),
            "IHUI_SSE_UPSTREAM" => Some("http://127.0.0.1:3000/stream".to_string()),
            _ => None,
        })
        .unwrap_err();
        assert!(error.contains("IHUI_SSE_TOKEN"));
    }

    #[test]
    fn constant_time_eq_compares_bytes() {
        assert!(constant_time_eq(b"abc", b"abc"));
        assert!(!constant_time_eq(b"abc", b"abd"));
        assert!(!constant_time_eq(b"abc", b"ab"));
    }

    async fn mock_upstream() -> SocketAddr {
        async fn stream() -> Response<Body> {
            let items = futures_util::stream::iter(vec![
                Ok::<Bytes, Error>(Bytes::from_static(b"data: one\n\n")),
                Ok::<Bytes, Error>(Bytes::from_static(b"data: two\n\n")),
            ]);
            let mut response = Response::new(Body::from_stream(items));
            response.headers_mut().insert(
                header::CONTENT_TYPE,
                HeaderValue::from_static("text/event-stream"),
            );
            response
        }
        let app = Router::new().route("/stream", get(stream));
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        });
        addr
    }

    async fn spawn_sidecar(upstream: SocketAddr) -> SocketAddr {
        let config = config_for("127.0.0.1:0", upstream, Some("secret"));
        let listener = TcpListener::bind(config.bind).await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            let _ = axum::serve(listener, app(config)).await;
        });
        addr
    }

    #[tokio::test]
    async fn proxies_sse_with_auth_and_heartbeat_headers() {
        let upstream = mock_upstream().await;
        let addr = spawn_sidecar(upstream).await;
        let response = reqwest::Client::new()
            .get(format!("http://{addr}/v1/chat/stream"))
            .header("authorization", "Bearer secret")
            .send()
            .await
            .unwrap();
        assert_eq!(response.status().as_u16(), 200);
        let content_type = response
            .headers()
            .get("content-type")
            .and_then(|value| value.to_str().ok())
            .unwrap_or_default();
        assert!(content_type.starts_with("text/event-stream"));
        let text = response.text().await.unwrap();
        assert!(text.contains("data: one"));
        assert!(text.contains("data: two"));
    }

    #[tokio::test]
    async fn rejects_missing_token() {
        let upstream = mock_upstream().await;
        let addr = spawn_sidecar(upstream).await;
        let response = reqwest::get(format!("http://{addr}/v1/chat/stream"))
            .await
            .unwrap();
        assert_eq!(response.status().as_u16(), 401);
    }

    #[tokio::test]
    async fn health_is_public() {
        let upstream = mock_upstream().await;
        let addr = spawn_sidecar(upstream).await;
        let response = reqwest::get(format!("http://{addr}/healthz"))
            .await
            .unwrap();
        assert_eq!(response.status().as_u16(), 200);
        let body = response.text().await.unwrap();
        assert!(body.contains("\"status\":\"ok\""));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
