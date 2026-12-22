// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 停靠内置浏览器的广告与跟踪请求拦截规则。
//!
//! 这里只做纯规则判定（好测、可跨平台编译）；真正的 WebView2 事件挂载在
//! `embedded_browser_dock::install_dock_adblock`。规则按主机名后缀匹配：
//! `doubleclick.net` 同时命中 `ad.doubleclick.net`，但不会误伤
//! `notdoubleclick.net` 这种仅是字符串后缀的普通站点。
//!
//! 在内置广告拦截之上还支持用户/AI 自定义请求规则：`block` 拦截指定 URL 模式，
//! `allow` 放行（优先级最高，可用来给内置广告拦截加白名单）；模式是 URL 子串，
//! 含 `*`/`?` 时按通配符匹配。规则持久化到 `<app_data_dir>/ai-browser-request-rules.json`，
//! 并在进程内累计命中统计。

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};

/// 常见广告、统计与跟踪网络域名（按主机名后缀匹配）。
const BLOCKED_DOMAINS: &[&str] = &[
    // Google 广告与统计
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagservices.com",
    "adservice.google.com",
    "adservices.google.com",
    "google-analytics.com",
    "googletagmanager.com",
    "2mdn.net",
    // 国际广告交易 / 追踪
    "adnxs.com",
    "adsrvr.org",
    "amazon-adsystem.com",
    "advertising.com",
    "adroll.com",
    "bidswitch.net",
    "casalemedia.com",
    "contextweb.com",
    "criteo.com",
    "criteo.net",
    "crwdcntrl.net",
    "demdex.net",
    "everesttech.net",
    "exelator.com",
    "indexww.com",
    "mathtag.com",
    "mgid.com",
    "moatads.com",
    "openx.net",
    "outbrain.com",
    "pubmatic.com",
    "revcontent.com",
    "rlcdn.com",
    "rubiconproject.com",
    "sharethrough.com",
    "spotxchange.com",
    "taboola.com",
    "teads.tv",
    "tremorhub.com",
    "yieldmo.com",
    "zemanta.com",
    // 统计 / 会话回放
    "scorecardresearch.com",
    "quantserve.com",
    "quantcount.com",
    "hotjar.com",
    "fullstory.com",
    "mouseflow.com",
    "mixpanel.com",
    "amplitude.com",
    "segment.io",
    "segment.com",
    "appsflyer.com",
    "adjust.com",
    "kochava.com",
    "statcounter.com",
    "histats.com",
    "addthis.com",
    "cnzz.com",
    "umeng.com",
    "51.la",
    "51yes.com",
    // 国内广告联盟
    "pos.baidu.com",
    "cpro.baidustatic.com",
    "hm.baidu.com",
    "eclick.baidu.com",
    "online.baidu.com",
    "atanx.alicdn.com",
    "mmstat.com",
    "gdt.qq.com",
    "pangle.io",
    "pangolin-sdk-toutiao.com",
    "propellerads.com",
    "popads.net",
    "adcash.com",
    "exoclick.com",
];

/// 主机名是否命中拦截名单（精确匹配或子域名后缀匹配）。
pub fn is_blocked_host(host: &str) -> bool {
    let host = host.trim().trim_end_matches('.').to_ascii_lowercase();
    if host.is_empty() {
        return false;
    }
    BLOCKED_DOMAINS.iter().any(|blocked| {
        host == *blocked
            || (host.len() > blocked.len()
                && host.ends_with(*blocked)
                && host.as_bytes()[host.len() - blocked.len() - 1] == b'.')
    })
}

/// 是否应当拦截这个请求地址。只处理 http/https/ws/wss，页面内 `data:` 等不碰。
pub fn should_block_url(raw_url: &str) -> bool {
    let Ok(parsed) = tauri::Url::parse(raw_url) else {
        return false;
    };
    if !matches!(parsed.scheme(), "http" | "https" | "ws" | "wss") {
        return false;
    }
    parsed.host_str().map(is_blocked_host).unwrap_or(false)
}

pub const REQUEST_RULES_FILE_NAME: &str = "ai-browser-request-rules.json";
const MAX_CUSTOM_RULES: usize = 200;
static RULE_SEQ: AtomicU64 = AtomicU64::new(0);
static RULE_STORE_PATH: OnceLock<PathBuf> = OnceLock::new();

/// 一条自定义请求规则。
/// `action`:
/// - `allow` 放行（优先，可同时附带 `request_headers` / `remove_request_headers` 改写请求头）；
/// - `block` 拦截（返回 403 空响应）；
/// - `mock` 直接返回本地伪造响应（`status` / `headers` / `body` / `content_type`）；
/// - `redirect` 返回 3xx 并带 `Location: redirect_to`（默认 302）。
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RequestRule {
    pub id: String,
    pub pattern: String,
    pub action: String,
    #[serde(default)]
    pub note: String,
    pub created_at: i64,
    #[serde(default)]
    pub status: Option<u16>,
    #[serde(default)]
    pub headers: BTreeMap<String, String>,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub content_type: String,
    #[serde(default)]
    pub redirect_to: String,
    #[serde(default)]
    pub request_headers: BTreeMap<String, String>,
    #[serde(default)]
    pub remove_request_headers: Vec<String>,
}

/// 新增/更新规则时的可选项。缺省字段为空，不影响 block / allow 旧行为。
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RuleOptions {
    pub status: Option<u16>,
    pub headers: BTreeMap<String, String>,
    pub body: String,
    pub content_type: String,
    pub redirect_to: String,
    pub request_headers: BTreeMap<String, String>,
    pub remove_request_headers: Vec<String>,
}

/// 一次请求的完整处理计划（放行请求头改写 / 拦截 / 伪造响应 / 重定向）。
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RequestPlan {
    pub decision: Option<RuleDecision>,
    pub matched_rule: Option<String>,
    pub matched_action: String,
    pub status: Option<u16>,
    pub headers: BTreeMap<String, String>,
    pub body: String,
    pub content_type: String,
    pub redirect_to: String,
    pub set_request_headers: Vec<(String, String)>,
    pub remove_request_headers: Vec<String>,
}

/// 持久化文件结构。
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct RequestRuleFile {
    rules: Vec<RequestRule>,
}

/// 拦截命中统计（本次进程启动或上次 clear 以来的累计值）。
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RequestRuleStats {
    pub blocked_total: u64,
    pub builtin_blocked: u64,
    pub custom_blocked: u64,
    #[serde(default)]
    pub mocked_total: u64,
    #[serde(default)]
    pub redirected_total: u64,
    #[serde(default)]
    pub allowed_total: u64,
    #[serde(default)]
    pub header_modified_total: u64,
}

/// 一次请求拦截的命中来源。
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RuleDecision {
    Builtin,
    Custom(String),
    Mock(String),
    Redirect(String),
}

#[derive(Default)]
struct RuleRuntime {
    rules: Vec<RequestRule>,
    stats: RequestRuleStats,
    hits: HashMap<String, u64>,
}

fn runtime() -> &'static Mutex<RuleRuntime> {
    static RT: OnceLock<Mutex<RuleRuntime>> = OnceLock::new();
    RT.get_or_init(|| Mutex::new(RuleRuntime::default()))
}

fn lock_runtime() -> std::sync::MutexGuard<'static, RuleRuntime> {
    runtime().lock().unwrap_or_else(|e| e.into_inner())
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn normalize_pattern(raw: &str) -> Result<String, String> {
    let p = raw.trim();
    if p.is_empty() {
        return Err("请求规则模式不能为空".to_string());
    }
    if p.chars().count() > 300 {
        return Err("请求规则模式不能超过 300 个字符".to_string());
    }
    if p.chars().any(|c| c.is_control()) {
        return Err("请求规则模式不能包含换行或控制字符".to_string());
    }
    if p.chars().all(|c| c == '*' || c == '?') {
        return Err("请求规则模式不能只由通配符组成（会拦截全部请求）".to_string());
    }
    Ok(p.to_string())
}

fn normalize_action(raw: &str) -> Result<String, String> {
    let a = raw.trim().to_ascii_lowercase();
    match a.as_str() {
        "block" | "allow" | "mock" | "redirect" => Ok(a),
        other => Err(format!(
            "request_rules 规则效果不支持: {other}（可选 allow/block/mock/redirect）"
        )),
    }
}

fn normalize_header_map(raw: &BTreeMap<String, String>, label: &str) -> Result<BTreeMap<String, String>, String> {
    if raw.len() > 50 {
        return Err(format!("{label}不能超过 50 个请求头"));
    }
    let mut out = BTreeMap::new();
    for (name, value) in raw {
        let name = name.trim();
        if name.is_empty()
            || name.len() > 64
            || !name
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
        {
            return Err(format!("{label}名称不合法: {name:?}（只允许字母、数字、-、_）"));
        }
        let value = value.trim();
        if value.chars().count() > 800 {
            return Err(format!("{label} {name} 的值不能超过 800 个字符"));
        }
        if value.chars().any(|c| c == '\r' || c == '\n' || c == '\0') {
            return Err(format!("{label} {name} 的值不能包含换行或控制字符"));
        }
        out.insert(name.to_string(), value.to_string());
    }
    Ok(out)
}

fn normalize_remove_headers(list: &[String]) -> Result<Vec<String>, String> {
    if list.len() > 50 {
        return Err("removeRequestHeaders 不能超过 50 个请求头".to_string());
    }
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for raw in list {
        let name = raw.trim();
        if name.is_empty()
            || name.len() > 64
            || !name
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
        {
            return Err(format!("removeRequestHeaders 名称不合法: {name:?}"));
        }
        let lower = name.to_ascii_lowercase();
        if seen.insert(lower) {
            out.push(name.to_string());
        }
    }
    Ok(out)
}

fn normalize_rule_options(action: &str, opts: RuleOptions) -> Result<RuleOptions, String> {
    match action {
        "allow" => Ok(RuleOptions {
            request_headers: normalize_header_map(&opts.request_headers, "requestHeaders")?,
            remove_request_headers: normalize_remove_headers(&opts.remove_request_headers)?,
            ..RuleOptions::default()
        }),
        "block" => Ok(RuleOptions::default()),
        "mock" => {
            let status = opts.status.unwrap_or(200);
            if !(100..=599).contains(&status) {
                return Err("mock 的 status 必须是 100-599 的 HTTP 状态码".to_string());
            }
            if opts.body.len() > 64 * 1024 {
                return Err("mock 的 body 不能超过 64KB".to_string());
            }
            let mut content_type = opts.content_type.trim().to_string();
            if content_type.chars().count() > 120 || content_type.chars().any(|c| c.is_control()) {
                return Err("mock 的 contentType 不能超过 120 个字符且不能包含控制字符".to_string());
            }
            if content_type.is_empty() {
                let trimmed = opts.body.trim_start();
                content_type = if trimmed.starts_with('{') || trimmed.starts_with('[') {
                    "application/json; charset=utf-8".to_string()
                } else {
                    "text/plain; charset=utf-8".to_string()
                };
            }
            Ok(RuleOptions {
                status: Some(status),
                headers: normalize_header_map(&opts.headers, "headers")?,
                body: opts.body,
                content_type,
                ..RuleOptions::default()
            })
        }
        "redirect" => {
            let target = opts.redirect_to.trim();
            if target.is_empty() {
                return Err("redirect 规则需要 redirectTo 目标地址".to_string());
            }
            if target.chars().count() > 2000 || target.chars().any(|c| c.is_control()) {
                return Err("redirectTo 不能超过 2000 个字符且不能包含控制字符".to_string());
            }
            let Ok(parsed) = tauri::Url::parse(target) else {
                return Err(format!("redirectTo 不是合法 URL: {target}"));
            };
            if !matches!(parsed.scheme(), "http" | "https") {
                return Err("redirectTo 只支持 http/https 地址".to_string());
            }
            let status = opts.status.unwrap_or(302);
            if !(300..=399).contains(&status) {
                return Err("redirect 的 status 必须是 300-399 的 3xx 状态码".to_string());
            }
            Ok(RuleOptions {
                status: Some(status),
                redirect_to: target.to_string(),
                ..RuleOptions::default()
            })
        }
        other => Err(format!("request_rules 规则效果不支持: {other}")),
    }
}

/// 为 mock 规则拼 WebView2 需要的原始响应头字符串（包含 Content-Type）。
pub fn mock_headers_raw(rule: &RequestRule) -> String {
    let mut lines = Vec::new();
    let mut has_ct = false;
    for (k, v) in &rule.headers {
        if k.eq_ignore_ascii_case("content-type") {
            has_ct = true;
        }
        lines.push(format!("{k}: {v}\r\n"));
    }
    if !has_ct {
        let ct = if rule.content_type.trim().is_empty() {
            "text/plain; charset=utf-8"
        } else {
            rule.content_type.trim()
        };
        lines.insert(0, format!("Content-Type: {ct}\r\n"));
    }
    lines.concat()
}

/// URL 是否匹配规则模式：不含通配符时按大小写不敏感子串匹配；含 `*`（任意长度）或 `?`（单字符）时按整条 URL 通配符匹配。
pub fn wildcard_matches(pattern: &str, url: &str) -> bool {
    let pat: Vec<char> = pattern.chars().flat_map(char::to_lowercase).collect();
    let text: Vec<char> = url.chars().flat_map(char::to_lowercase).collect();
    if pat.is_empty() {
        return false;
    }
    if !pat.iter().any(|c| *c == '*' || *c == '?') {
        return text.windows(pat.len()).any(|w| w == pat.as_slice());
    }
    let (mut pi, mut ti, mut star, mut mark) = (0usize, 0usize, None, 0usize);
    while ti < text.len() {
        if pi < pat.len() && (pat[pi] == '?' || pat[pi] == text[ti]) {
            pi += 1;
            ti += 1;
        } else if pi < pat.len() && pat[pi] == '*' {
            star = Some(pi);
            mark = ti;
            pi += 1;
        } else if let Some(s) = star {
            pi = s + 1;
            mark += 1;
            ti = mark;
        } else {
            return false;
        }
    }
    while pi < pat.len() && pat[pi] == '*' {
        pi += 1;
    }
    pi == pat.len()
}

/// 从文件读规则；文件不存在/损坏回空表，坏规则丢弃并记日志。
pub fn load_rules_from(path: &Path) -> Vec<RequestRule> {
    let raw = match std::fs::read(path) {
        Ok(bytes) => bytes,
        Err(_) => return Vec::new(),
    };
    let body = raw.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(&raw);
    let parsed: RequestRuleFile = match serde_json::from_slice(body) {
        Ok(v) => v,
        Err(e) => {
            log::warn!("[browser-adblock] {} 解析失败({e})，请求规则按空表处理", path.display());
            return Vec::new();
        }
    };
    let mut seen: HashSet<String> = HashSet::new();
    let mut out = Vec::new();
    for mut r in parsed.rules {
        let Ok(pattern) = normalize_pattern(&r.pattern) else { continue };
        let Ok(action) = normalize_action(&r.action) else { continue };
        let mut id = r.id.trim().to_string();
        if id.is_empty() || !seen.insert(id.clone()) {
            id = format!("rr-{}-{}", now_ms(), RULE_SEQ.fetch_add(1, Ordering::Relaxed));
            seen.insert(id.clone());
        }
        let opts = RuleOptions {
            status: r.status,
            headers: r.headers.clone(),
            body: r.body.clone(),
            content_type: r.content_type.clone(),
            redirect_to: r.redirect_to.clone(),
            request_headers: r.request_headers.clone(),
            remove_request_headers: r.remove_request_headers.clone(),
        };
        let Ok(opts) = normalize_rule_options(&action, opts) else { continue };
        r.id = id;
        r.pattern = pattern;
        r.action = action;
        r.note = r.note.trim().chars().take(200).collect();
        r.status = opts.status;
        r.headers = opts.headers;
        r.body = opts.body;
        r.content_type = opts.content_type;
        r.redirect_to = opts.redirect_to;
        r.request_headers = opts.request_headers;
        r.remove_request_headers = opts.remove_request_headers;
        out.push(r);
        if out.len() >= MAX_CUSTOM_RULES {
            break;
        }
    }
    out
}

/// 写规则文件（自动建父目录）。
pub fn save_rules_to(path: &Path, rules: &[RequestRule]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| format!("创建规则目录失败: {e}"))?;
    }
    let data = RequestRuleFile {
        rules: rules.to_vec(),
    };
    let text = serde_json::to_string_pretty(&data).map_err(|e| format!("序列化请求规则失败: {e}"))?;
    std::fs::write(path, text).map_err(|e| format!("写入请求规则文件失败: {e}"))
}

fn persist_rules(rules: &[RequestRule]) -> Result<(), String> {
    match RULE_STORE_PATH.get() {
        Some(path) => save_rules_to(path, rules),
        None => Ok(()),
    }
}

/// 启动时挂载规则存储路径并载入规则（应用 setup 调一次）。
pub fn init_rules_store(path: PathBuf) {
    let _ = RULE_STORE_PATH.set(path.clone());
    let loaded = load_rules_from(&path);
    let count = loaded.len();
    let mut rt = lock_runtime();
    rt.rules = loaded;
    drop(rt);
    log::info!("[browser-adblock] 已载入自定义请求规则 {count} 条: {}", path.display());
}

pub fn rules_snapshot() -> Vec<RequestRule> {
    lock_runtime().rules.clone()
}

pub fn rule_hits(id: &str) -> u64 {
    lock_runtime().hits.get(id).copied().unwrap_or(0)
}

pub fn stats_snapshot() -> RequestRuleStats {
    lock_runtime().stats
}

pub fn add_rule(pattern: &str, action: &str, note: &str) -> Result<RequestRule, String> {
    add_rule_with(pattern, action, note, RuleOptions::default())
}

pub fn add_rule_with(
    pattern: &str,
    action: &str,
    note: &str,
    opts: RuleOptions,
) -> Result<RequestRule, String> {
    let pattern = normalize_pattern(pattern)?;
    let action = normalize_action(action)?;
    let opts = normalize_rule_options(&action, opts)?;
    let note: String = note.trim().chars().take(200).collect();
    let mut rt = lock_runtime();
    if rt.rules.len() >= MAX_CUSTOM_RULES {
        return Err(format!(
            "请求规则数量已达上限 {MAX_CUSTOM_RULES} 条，请先删除不用的规则"
        ));
    }
    let rule = RequestRule {
        id: format!(
            "rr-{}-{}",
            now_ms(),
            RULE_SEQ.fetch_add(1, Ordering::Relaxed)
        ),
        pattern,
        action,
        note,
        created_at: now_ms(),
        status: opts.status,
        headers: opts.headers,
        body: opts.body,
        content_type: opts.content_type,
        redirect_to: opts.redirect_to,
        request_headers: opts.request_headers,
        remove_request_headers: opts.remove_request_headers,
    };
    rt.rules.push(rule.clone());
    let snapshot = rt.rules.clone();
    drop(rt);
    if let Err(e) = persist_rules(&snapshot) {
        let mut rt = lock_runtime();
        rt.rules.retain(|r| r.id != rule.id);
        return Err(e);
    }
    Ok(rule)
}

pub fn remove_rule(id: &str) -> Result<Option<RequestRule>, String> {
    let id = id.trim();
    if id.is_empty() {
        return Err("request_rules remove 需要 id".to_string());
    }
    let mut rt = lock_runtime();
    let Some(index) = rt.rules.iter().position(|r| r.id == id) else {
        return Ok(None);
    };
    let removed = rt.rules.remove(index);
    let snapshot = rt.rules.clone();
    let old_hits = rt.hits.get(id).copied();
    rt.hits.remove(id);
    drop(rt);
    if let Err(e) = persist_rules(&snapshot) {
        let mut rt = lock_runtime();
        rt.rules.insert(index, removed.clone());
        if let Some(h) = old_hits {
            rt.hits.insert(id.to_string(), h);
        }
        return Err(e);
    }
    Ok(Some(removed))
}

pub fn clear_rules() -> Result<usize, String> {
    let mut rt = lock_runtime();
    let old_rules = std::mem::take(&mut rt.rules);
    drop(rt);
    if let Err(e) = persist_rules(&[]) {
        let mut rt = lock_runtime();
        rt.rules = old_rules;
        return Err(e);
    }
    let mut rt = lock_runtime();
    let removed = old_rules.len();
    rt.hits.clear();
    rt.stats = RequestRuleStats::default();
    Ok(removed)
}

/// 生成一次请求的完整处理计划（不记命中）：allow 规则优先放行（可附带请求头改写），
/// 其次按新增顺序第一条 block/mock/redirect 自定义规则，最后才是内置广告拦截。
/// 只处理 http/https/ws/wss，页面内 `data:` 等不碰。
pub fn resolve_request(raw_url: &str, builtin_enabled: bool) -> RequestPlan {
    let Ok(parsed) = tauri::Url::parse(raw_url) else {
        return RequestPlan::default();
    };
    if !matches!(parsed.scheme(), "http" | "https" | "ws" | "wss") {
        return RequestPlan::default();
    }
    let rt = lock_runtime();
    if let Some(rule) = rt
        .rules
        .iter()
        .find(|r| r.action == "allow" && wildcard_matches(&r.pattern, raw_url))
    {
        return RequestPlan {
            matched_rule: Some(rule.id.clone()),
            matched_action: "allow".to_string(),
            set_request_headers: rule
                .request_headers
                .iter()
                .map(|(k, v)| (k.clone(), v.clone()))
                .collect(),
            remove_request_headers: rule.remove_request_headers.clone(),
            ..RequestPlan::default()
        };
    }
    if let Some(rule) = rt
        .rules
        .iter()
        .find(|r| r.action != "allow" && wildcard_matches(&r.pattern, raw_url))
    {
        let decision = match rule.action.as_str() {
            "block" => RuleDecision::Custom(rule.id.clone()),
            "mock" => RuleDecision::Mock(rule.id.clone()),
            "redirect" => RuleDecision::Redirect(rule.id.clone()),
            _ => return RequestPlan::default(),
        };
        return RequestPlan {
            decision: Some(decision),
            matched_rule: Some(rule.id.clone()),
            matched_action: rule.action.clone(),
            status: rule.status,
            headers: rule.headers.clone(),
            body: rule.body.clone(),
            content_type: rule.content_type.clone(),
            redirect_to: rule.redirect_to.clone(),
            ..RequestPlan::default()
        };
    }
    drop(rt);
    if builtin_enabled && parsed.host_str().map(is_blocked_host).unwrap_or(false) {
        return RequestPlan {
            decision: Some(RuleDecision::Builtin),
            matched_action: "builtin".to_string(),
            ..RequestPlan::default()
        };
    }
    RequestPlan::default()
}

/// 评估一条请求（不记命中，供测试/兼容调用）。
pub fn evaluate_request(raw_url: &str, builtin_enabled: bool) -> Option<RuleDecision> {
    resolve_request(raw_url, builtin_enabled).decision
}

pub fn record_block(decision: &RuleDecision) {
    let mut rt = lock_runtime();
    rt.stats.blocked_total += 1;
    match decision {
        RuleDecision::Builtin => rt.stats.builtin_blocked += 1,
        RuleDecision::Custom(id) => {
            rt.stats.custom_blocked += 1;
            *rt.hits.entry(id.clone()).or_insert(0) += 1;
        }
        RuleDecision::Mock(id) | RuleDecision::Redirect(id) => {
            *rt.hits.entry(id.clone()).or_insert(0) += 1;
        }
    }
}

/// 计算并记录一次请求计划：WebView2 请求事件直接用这一个入口。
pub fn resolve_and_record(raw_url: &str, builtin_enabled: bool) -> RequestPlan {
    let plan = resolve_request(raw_url, builtin_enabled);
    let mut rt = lock_runtime();
    if let Some(id) = &plan.matched_rule {
        *rt.hits.entry(id.clone()).or_insert(0) += 1;
    }
    match plan.decision {
        Some(RuleDecision::Builtin) => {
            rt.stats.blocked_total += 1;
            rt.stats.builtin_blocked += 1;
        }
        Some(RuleDecision::Custom(_)) => {
            rt.stats.blocked_total += 1;
            rt.stats.custom_blocked += 1;
        }
        Some(RuleDecision::Mock(_)) => {
            rt.stats.mocked_total += 1;
        }
        Some(RuleDecision::Redirect(_)) => {
            rt.stats.redirected_total += 1;
        }
        None => {
            if plan.matched_action == "allow" {
                rt.stats.allowed_total += 1;
            }
        }
    }
    if !plan.set_request_headers.is_empty() || !plan.remove_request_headers.is_empty() {
        rt.stats.header_modified_total += 1;
    }
    plan
}

/// 评估并记录命中，WebView2 请求事件/兼容测试入口。
pub fn evaluate_and_record(raw_url: &str, builtin_enabled: bool) -> Option<RuleDecision> {
    resolve_and_record(raw_url, builtin_enabled).decision
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_lock() -> std::sync::MutexGuard<'static, ()> {
        static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
        LOCK.get_or_init(|| Mutex::new(()))
            .lock()
            .unwrap_or_else(|e| e.into_inner())
    }

    fn reset_runtime() {
        let mut rt = lock_runtime();
        rt.rules.clear();
        rt.hits.clear();
        rt.stats = RequestRuleStats::default();
    }

    #[test]
    fn blocks_exact_and_subdomain_hosts() {
        assert!(is_blocked_host("doubleclick.net"));
        assert!(is_blocked_host("ad.doubleclick.net"));
        assert!(is_blocked_host("PAGEAD2.GOOGLESYNDICATION.COM."));
        assert!(is_blocked_host("hm.baidu.com"));
    }

    #[test]
    fn does_not_block_lookalike_or_normal_hosts() {
        assert!(!is_blocked_host("notdoubleclick.net"));
        assert!(!is_blocked_host("doubleclick.net.example.com"));
        assert!(!is_blocked_host("www.baidu.com"));
        assert!(!is_blocked_host("aizhs.top"));
        assert!(!is_blocked_host(""));
    }

    #[test]
    fn blocks_only_network_requests_to_blocked_hosts() {
        assert!(should_block_url("https://ad.doubleclick.net/ddm/ad?x=1"));
        assert!(should_block_url("http://pos.baidu.com/pos.php"));
        assert!(should_block_url("wss://hm.baidu.com/hm.js"));
        assert!(!should_block_url("https://aizhs.top/ads/landing"));
        assert!(!should_block_url("https://example.com/page?ref=doubleclick.net"));
        assert!(!should_block_url("data:text/html,<h1>hi</h1>"));
        assert!(!should_block_url("about:blank"));
    }

    #[test]
    fn wildcard_matching_handles_substring_and_glob() {
        assert!(wildcard_matches("tracker.js", "https://example.com/js/TRACKER.js?v=1"));
        assert!(wildcard_matches("*/block-allow.js", "http://127.0.0.1:8799/block-allow.js"));
        assert!(wildcard_matches("*://*.example.com/ad/*", "https://cdn.example.com/ad/banner.png"));
        assert!(wildcard_matches("*img?.png*", "https://x.test/img1.png"));
        assert!(!wildcard_matches("*/block-allow.js", "http://127.0.0.1:8799/block-allow.js.map"));
        assert!(!wildcard_matches("", "https://example.com/"));
    }

    #[test]
    fn custom_rules_block_allow_override_and_count_hits() {
        let _guard = test_lock();
        reset_runtime();
        let blocked = add_rule("*/block-allow.js", "block", "验收规则").expect("add block");
        assert_eq!(blocked.action, "block");
        assert_eq!(
            evaluate_and_record("http://127.0.0.1:8799/block-allow.js", false),
            Some(RuleDecision::Custom(blocked.id.clone()))
        );
        assert_eq!(rule_hits(&blocked.id), 1);
        let stats = stats_snapshot();
        assert_eq!(stats.blocked_total, 1);
        assert_eq!(stats.custom_blocked, 1);
        assert_eq!(stats.builtin_blocked, 0);

        let allowed = add_rule("127.0.0.1:8799/block-allow.js", "allow", "").expect("add allow");
        assert_eq!(allowed.action, "allow");
        assert_eq!(
            evaluate_request("http://127.0.0.1:8799/block-allow.js", true),
            None,
            "allow 规则必须优先于自定义 block 与内置广告拦截"
        );
        assert_eq!(
            evaluate_request("https://ad.doubleclick.net/a.js", true),
            Some(RuleDecision::Builtin)
        );
        assert_eq!(
            evaluate_request("https://ad.doubleclick.net/a.js", false),
            None
        );
        assert!(remove_rule(&blocked.id).expect("remove").is_some());
        assert!(remove_rule(&blocked.id).expect("remove again").is_none());
        let cleared = clear_rules().expect("clear");
        assert_eq!(cleared, 1);
        assert_eq!(stats_snapshot(), RequestRuleStats::default());
        reset_runtime();
    }

    #[test]
    fn invalid_rules_are_rejected() {
        let _guard = test_lock();
        reset_runtime();
        assert!(add_rule("   ", "block", "").is_err());
        assert!(add_rule("*", "block", "").is_err());
        assert!(add_rule("**??", "block", "").is_err());
        assert!(add_rule("ok.js", "bogus", "").is_err());
        assert!(add_rule_with("ok.js", "mock", "", RuleOptions { status: Some(99), ..Default::default() }).is_err());
        assert!(add_rule_with("ok.js", "mock", "", RuleOptions { body: "x".repeat(64 * 1024 + 1), ..Default::default() }).is_err());
        assert!(add_rule_with("ok.js", "mock", "", RuleOptions {
            headers: BTreeMap::from([("Bad Header".to_string(), "v".to_string())]),
            ..Default::default()
        }).is_err());
        assert!(add_rule_with("ok.js", "redirect", "", RuleOptions::default()).is_err());
        assert!(add_rule_with("ok.js", "redirect", "", RuleOptions {
            redirect_to: "javascript:alert(1)".to_string(),
            ..Default::default()
        }).is_err());
        assert!(add_rule_with("ok.js", "allow", "", RuleOptions {
            request_headers: BTreeMap::from([("X-Test".to_string(), "a\r\nb".to_string())]),
            ..Default::default()
        }).is_err());
        assert!(remove_rule("   ").is_err());
        assert!(rules_snapshot().is_empty());
    }

    #[test]
    fn mock_redirect_and_header_rules_plan_and_count() {
        let _guard = test_lock();
        reset_runtime();
        let mock = add_rule_with(
            "*/api/user",
            "mock",
            "伪造用户接口",
            RuleOptions {
                status: Some(201),
                headers: BTreeMap::from([("X-Mock".to_string(), "1".to_string())]),
                body: "{\"name\":\"李总\"}".to_string(),
                ..Default::default()
            },
        )
        .expect("add mock");
        assert_eq!(mock.status, Some(201));
        assert!(mock.content_type.contains("application/json"));
        let raw_headers = mock_headers_raw(&mock);
        assert!(raw_headers.contains("Content-Type: application/json"));
        assert!(raw_headers.contains("X-Mock: 1"));

        let redirect = add_rule_with(
            "*/old-page",
            "redirect",
            "",
            RuleOptions {
                redirect_to: "http://127.0.0.1:8798/new-page".to_string(),
                ..Default::default()
            },
        )
        .expect("add redirect");
        assert_eq!(redirect.status, Some(302));

        let header_rule = add_rule_with(
            "127.0.0.1:8798/api/echo",
            "allow",
            "改请求头",
            RuleOptions {
                request_headers: BTreeMap::from([("X-Debug".to_string(), "on".to_string())]),
                remove_request_headers: vec!["User-Agent".to_string()],
                ..Default::default()
            },
        )
        .expect("add allow+headers");

        let mock_plan = resolve_and_record("http://127.0.0.1:8798/api/user", false);
        assert_eq!(mock_plan.decision, Some(RuleDecision::Mock(mock.id.clone())));
        assert_eq!(mock_plan.status, Some(201));
        assert_eq!(mock_plan.body, "{\"name\":\"李总\"}");

        let redirect_plan = resolve_and_record("http://127.0.0.1:8798/old-page", false);
        assert_eq!(
            redirect_plan.decision,
            Some(RuleDecision::Redirect(redirect.id.clone()))
        );
        assert_eq!(redirect_plan.redirect_to, "http://127.0.0.1:8798/new-page");
        assert_eq!(redirect_plan.status, Some(302));

        let allow_plan = resolve_and_record("http://127.0.0.1:8798/api/echo?q=1", true);
        assert_eq!(allow_plan.decision, None);
        assert_eq!(allow_plan.matched_action, "allow");
        assert_eq!(allow_plan.set_request_headers, vec![("X-Debug".to_string(), "on".to_string())]);
        assert_eq!(allow_plan.remove_request_headers, vec!["User-Agent".to_string()]);

        assert_eq!(rule_hits(&mock.id), 1);
        assert_eq!(rule_hits(&redirect.id), 1);
        assert_eq!(rule_hits(&header_rule.id), 1);
        let stats = stats_snapshot();
        assert_eq!(stats.mocked_total, 1);
        assert_eq!(stats.redirected_total, 1);
        assert_eq!(stats.allowed_total, 1);
        assert_eq!(stats.header_modified_total, 1);
        assert_eq!(stats.blocked_total, 0);
        clear_rules().expect("clear");
        reset_runtime();
    }

    #[test]
    fn rule_store_roundtrip_filters_broken_entries() {
        let _guard = test_lock();
        reset_runtime();
        let dir = std::env::temp_dir().join(format!(
            "ihui-adblock-rules-{}-{}",
            std::process::id(),
            now_ms()
        ));
        let path = dir.join(REQUEST_RULES_FILE_NAME);
        let rules = vec![
            RequestRule {
                id: "rr-test-1".to_string(),
                pattern: "*/ads/*".to_string(),
                action: "block".to_string(),
                note: "广告位".to_string(),
                created_at: 1,
                ..RequestRule::default()
            },
            RequestRule {
                id: "rr-test-1".to_string(),
                pattern: "127.0.0.1:8799/allow.js".to_string(),
                action: "allow".to_string(),
                note: String::new(),
                created_at: 2,
                ..RequestRule::default()
            },
        ];
        save_rules_to(&path, &rules).expect("save rules");
        let loaded = load_rules_from(&path);
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[0].pattern, "*/ads/*");
        assert_eq!(loaded[1].action, "allow");
        assert_ne!(loaded[1].id, loaded[0].id, "重复 id 必须重新分配");
        let bad_path = dir.join("bad.json");
        std::fs::write(&bad_path, "{broken").expect("write broken");
        assert!(load_rules_from(&bad_path).is_empty());
        let _ = std::fs::remove_dir_all(dir);
    }
}