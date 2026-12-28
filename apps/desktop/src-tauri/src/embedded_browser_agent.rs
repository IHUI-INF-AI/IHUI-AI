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

use std::collections::BTreeMap;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::browser_bookmarks;
use crate::embedded_browser::{
    active_webview, embedded_browser_state, handle_sentinel, is_browsable_url, set_memory_low,
    set_suspend, SentinelAction, BROWSER_WINDOW_LABEL,
};
use crate::embedded_browser_agent_tools as agent_tools;
use crate::embedded_browser_workflows as workflows;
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
    // 交收权(2026-12-03):control=只读控制态;handoff=AI 主动交权;resume=AI 收回。
    // 三者与页面动作同走一条工具面,模型不必为"看一眼谁在控"多学一个工具。
    "control",
    "handoff",
    "resume",
    // 页内确认(2026-12-05):敏感动作在执行前请用户在页面顶部点「同意执行」,
    // 同意后签发一次性批准凭据;执行时带 preApproved=true 才放行。
    "confirm",
    // 2026-12-21 AI 自动操作补齐：语义快照+活句柄/高级交互/等待/观测/弹窗/上传/拖拽/时间线。
    "snapshot",
    "hover",
    "press_key",
    "select_option",
    "get_attribute",
    "wait_for",
    "wait_for_response",
    "console_messages",
    "network_requests",
    // 2026-12-22 网络调试深度：导出 HAR 1.2（可脱敏、可保存文件）。
    "network_har",
    "dialog",
    "upload_file",
    "drag",
    "history",
    // 跨域 iframe：列出页面所有框架（含 frameId）、在指定框架内操作。
    "frames",
    // 2026-12-21 原生浏览器能力补齐：标签管理等、身份容器、缩放/查找/阅读/翻译、导出 PDF、
    // 页面源码/保存、下载管理、站点权限/单站数据清理、扩展管理、移动版切换。
    "tabs",
    "containers",
    "zoom",
    "find",
    "reader",
    "translate",
    "print",
    "print_pdf",
    "page_source",
    // 2026-12-22 网页转干净 Markdown（可选正文/整页、可写 .md 文件）。
    "page_markdown",
    // 2026-12-22 登录态快照：导出/导入当前站点 Cookie（含 HttpOnly）与本地存储。
    "session",
    "save_page",
    "downloads",
    "permissions",
    "clear_data",
    "extensions",
    "site_mode",
    "network",
    // 2026-12-21 结构化数据提取、批量表单填写、页面存储与书签历史管理、自定义请求规则。
    "extract_data",
    "fill_form",
    "storage",
    "library",
    "request_rules",
    // 2026-12-21 页内选区、可视化高亮标注与系统剪贴板文本。
    "selection",
    "highlight",
    "clipboard",
    // 2026-12-22 元素样式/布局/对比度检查、设备与环境模拟、等待下载完成、整页质量体检。
    "inspect",
    "emulate",
    "wait_for_download",
    "audit",
    // 2026-12-22 自动化工作流: 把一段 AI 浏览器操作录成步骤并回放。
    "workflow",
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

// ==================== 控制权状态机(2026-12-03 立) ====================
//
// 为什么需要它:AI 在用户**已登录**的内置浏览器里点/填,用户必须能随时接手,
// 且接手后 AI 不能再偷偷点;反过来,AI 卡在登录/验证码/风控时,也要能把控制权
// 交出去、等用户做完再拿回来。这条"交收权"是上一版缺的另一半。
//
// 四相(对外词表,工具条胶囊与 `control` 动作共用):
//   idle          没有动作在跑
//   operating     AI 正在操作
//   waiting_user  AI 已交权,等用户完成一步(登录/验证码/风控)
//   user_taken    用户已接管,AI 动作一律被拦(USER_TAKEOVER)
//
// 同步方向:Rust 是唯一真相源 → [`push_badge`] 把快照推给工具条 JS
// (`__ihuiAgentBadge`);用户点胶囊/提示条走哨兵 `agent-control`
// 回到 [`apply_user_control`]。两个方向都只改这一份状态。

#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum ControlOwner {
    Agent,
    User,
}

impl ControlOwner {
    fn as_str(self) -> &'static str {
        match self {
            ControlOwner::Agent => "agent",
            ControlOwner::User => "user",
        }
    }
}

pub(crate) struct ControlState {
    owner: ControlOwner,
    phase: &'static str,
    /// 交权时给用户看的一句话(登录墙/验证码等);只在 waiting_user 有意义
    message: Option<String>,
    last_action: Option<String>,
    since_ms: u128,
    seq: u64,
}

impl Default for ControlState {
    fn default() -> Self {
        Self {
            owner: ControlOwner::Agent,
            phase: "idle",
            message: None,
            last_action: None,
            since_ms: now_ms(),
            seq: 0,
        }
    }
}

fn now_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

static CONTROL: std::sync::OnceLock<std::sync::Mutex<ControlState>> = std::sync::OnceLock::new();

fn control_lock() -> std::sync::MutexGuard<'static, ControlState> {
    let m = CONTROL.get_or_init(|| std::sync::Mutex::new(ControlState::default()));
    // 锁中毒:状态只是几个标量,取回内层继续用,不让一次 panic 把整条通路钉死
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

/// `operating` 档多久没有新动作就按 `idle` 上报。与工具条前端 `badgeTimer`
/// 的 120s 兜底同档(2026-12-04):两处判定必须一致,否则前端显示 idle、
/// `state` 却还报 operating,AI 会误以为上一个动作没结束。
const OPERATING_STALE_MS: u128 = 120_000;

/// 控制态快照(工具面 `control` 动作与工具条共用同一词表)。
pub(crate) fn control_snapshot() -> Value {
    let s = control_lock();
    // operating 超时按 idle 上报(2026-12-04):AI 断线/崩溃/被顶停后没人调 mark_*,
    // 状态会永远停在 operating。判定权在 Rust(唯一真相源),前端兜底只是显示层。
    // waiting_user / user_taken 是"等人",那是真实状态,不自动收。
    let phase = if s.phase == "operating" && now_ms().saturating_sub(s.since_ms) > OPERATING_STALE_MS
    {
        "idle"
    } else {
        s.phase
    };
    let timeline = agent_tools::timeline_recent(8);
    json!({
        "owner": s.owner.as_str(),
        "phase": phase,
        "message": s.message,
        "lastAction": s.last_action,
        "since": s.since_ms as u64,
        "seq": s.seq,
        "timeline": timeline,
        "lastDialog": agent_tools::dialog_snapshot().get("last").cloned().unwrap_or(Value::Null),
    })
}

fn is_user_owned() -> bool {
    control_lock().owner == ControlOwner::User
}

fn awaiting_user() -> bool {
    control_lock().phase == "waiting_user"
}

/// AI 发起一次动作:记 operating 并把"AI 正在操作"推到工具条。
fn mark_operating(action: &str) {
    let mut s = control_lock();
    s.owner = ControlOwner::Agent;
    s.phase = "operating";
    s.message = None;
    s.last_action = Some(action.to_string());
    s.since_ms = now_ms();
    s.seq += 1;
}

/// AI 主动交权:进 waiting_user,message 是给用户看的那句话。
fn mark_waiting(message: Option<String>) {
    let mut s = control_lock();
    s.owner = ControlOwner::Agent;
    s.phase = "waiting_user";
    s.message = message;
    s.since_ms = now_ms();
    s.seq += 1;
}

/// 动作失败/中途返回时把"AI 操作中"收回。
///
/// 为什么必须有:动作走 `?` 提前返回后,胶囊还亮着「AI 操作中」而 AI 其实早停了 ——
/// 假状态比没状态更糟(用户会以为 AI 还在跑,一直等)。只改 operating 一档:
/// waiting_user / user_taken 是"等人",不是"AI 在动",失败不该把它们抹掉。
/// 返回是否真的改了(调用方据此决定要不要推快照)。
fn reset_operating_to_idle() -> bool {
    let mut s = control_lock();
    if s.phase != "operating" {
        return false;
    }
    s.phase = "idle";
    s.message = None;
    s.last_action = Some("failed".to_string());
    s.since_ms = now_ms();
    s.seq += 1;
    true
}

/// 用户侧改控制权(工具条胶囊/提示条点击经哨兵进来)。
/// `to_user=true` = 用户接管;`false` = 用户交还。
/// `done=true` = 用户点了「我已完成」⇒ 回 **idle**(待命),不是 operating ——
/// 用户刚干完活、AI 还没动下一步,显示"AI 操作中"就是假状态。
pub(crate) fn apply_user_control(to_user: bool, done: bool) {
    {
        let mut s = control_lock();
        s.owner = if to_user { ControlOwner::User } else { ControlOwner::Agent };
        s.phase = if to_user {
            "user_taken"
        } else if done {
            "idle"
        } else {
            "operating"
        };
        s.message = None;
        // 先取字面量再 to_string:直接写 `if .. {} else {}.to_string()` 会被
        // 解析成「只在 else 分支调用方法」,两侧类型不一致(编译期就红)。
        let label = if to_user {
            "user-takeover"
        } else if done {
            "user-done"
        } else {
            "user-release"
        };
        s.last_action = Some(label.to_string());
        s.since_ms = now_ms();
        s.seq += 1;
    }
}

// ==================== 页内确认(2026-12-05) ====================
//
// 交收权解决"谁在操作";本段解决"这一步要不要用户点头"。
// 只靠模型在对话里自报"用户同意了"不算证据 —— 模型可能忘问,也可能被上下文
// 带偏。确认条把同意变成页面顶部的一次真实点击:
//
//   AI confirm(targetAction/targetParams) → 页面弹「同意执行 / 我自己来」
//     → 同意:签发一条只绑定"动作+目标"、120 秒内有效、只能用一次的批准凭据
//     → AI 带 preApproved=true 执行原动作 → 端侧校验并消费凭据
//
// 凭据不出端侧:页面拿不到,模型也不需要拿到;端侧只认指纹匹配。
// 用户点「我自己来」= 直接进 waiting_user(与 handoff 同一语义),AI 必须停手。

#[derive(Default)]
struct ConfirmState {
    /// 正在等用户点击的请求。
    pending_action: String,
    pending_target: String,
    pending_message: String,
    pending_expires_ms: u128,
    /// 用户的选择:None=等待,Some(true)=同意,Some(false)=拒绝。
    decision: Option<bool>,
    /// 拒绝/超时的原因码,随下一次读取取走。
    code: Option<String>,
    /// 已签发、尚未消费的批准凭据(绑定动作与目标)。
    grant_action: String,
    grant_target: String,
    grant_expires_ms: u128,
    /// 用户点了「同意并记住 5 分钟」:只对这一对**完全相同的动作+目标指纹**免问,
    /// 不是给整站发通行证 —— 换选择器、换地址、换动作都照样重新弹条。
    remembered_action: String,
    remembered_target: String,
    remembered_expires_ms: u128,
    seq: u64,
}

static CONFIRM: std::sync::OnceLock<std::sync::Mutex<ConfirmState>> = std::sync::OnceLock::new();

fn confirm_lock() -> std::sync::MutexGuard<'static, ConfirmState> {
    let m = CONFIRM.get_or_init(|| std::sync::Mutex::new(ConfirmState::default()));
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

/// 等用户点击的上限(默认值)。可由 confirm 的 waitSecs 覆盖,钳位见 [`clamp_wait_secs`]。
const CONFIRM_WAIT_SECS: u64 = 60;
/// waitSecs 的下限:再短用户根本来不及看到条子。
const CONFIRM_WAIT_MIN_SECS: u64 = 5;
/// waitSecs 的上限:再长就是变相挂死一次工具调用。
const CONFIRM_WAIT_MAX_SECS: u64 = 180;
/// 同意后凭据的有效期:给模型留出"看到 approved 再发执行"的往返时间。
const CONFIRM_GRANT_MS: u128 = 120_000;
/// 「同意并记住」的窗口:同动作+同目标在这段时间内不再弹条。
const CONFIRM_REMEMBER_MS: u128 = 300_000;

/// 把模型给的 waitSecs 钳进 [5,180];没给就用默认 60。
fn clamp_wait_secs(raw: Option<u64>) -> u64 {
    raw.map(|v| v.clamp(CONFIRM_WAIT_MIN_SECS, CONFIRM_WAIT_MAX_SECS))
        .unwrap_or(CONFIRM_WAIT_SECS)
}

/// 审计落点目录名:必须等于 tauri.conf.json 的 identifier(单测钉住)。
/// 原来硬编码 `ihui-desktop`,与 `com.ihui.desktop` 不符 —— 用户按"应用数据
/// 目录"去找审计会找不到(2026-12-05 修)。
const AUDIT_DIR_NAME: &str = "com.ihui.desktop";

pub(crate) fn audit_new_path() -> Option<std::path::PathBuf> {
    let appdata = std::env::var("APPDATA").ok()?;
    Some(
        std::path::Path::new(&appdata)
            .join(AUDIT_DIR_NAME)
            .join("agent-confirm-audit.jsonl"),
    )
}

/// 旧版落在 `%APPDATA%\ihui-desktop\`,首次写审计时搬一次;失败静默。
fn migrate_legacy_audit() {
    use std::sync::Once;
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        let Ok(appdata) = std::env::var("APPDATA") else {
            return;
        };
        let Some(new_path) = audit_new_path() else {
            return;
        };
        let legacy = std::path::Path::new(&appdata)
            .join("ihui-desktop")
            .join("agent-confirm-audit.jsonl");
        if !legacy.exists() || new_path.exists() {
            return;
        }
        if let Some(parent) = new_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::rename(&legacy, &new_path);
    });
}

/// 确认链路的本地审计:只记动作名与目标指纹哈希,不落选择器/文本原文。
/// 写失败一律静默 —— 审计不许影响动作本身。
fn audit_confirm(event: &str, action: &str, target: &str) {
    use std::io::Write as _;
    migrate_legacy_audit();
    let Some(path) = audit_new_path() else {
        return;
    };
    if let Some(dir) = path.parent() {
        if std::fs::create_dir_all(dir).is_err() {
            return;
        }
    }
    let action = action.replace(['"', '\\', '\n'], "");
    let line = format!(
        "{{\"ts\":{},\"event\":\"{event}\",\"action\":\"{action}\",\"targetHash\":\"{:016x}\"}}\n",
        now_ms(),
        stable_hash(target)
    );
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
    {
        let _ = f.write_all(line.as_bytes());
    }
}

fn stable_hash(s: &str) -> u64 {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    s.hash(&mut h);
    h.finish()
}

/// 确认目标指纹:只取会改变页面/传输数据的字段,text 只留哈希。
/// 密码/验证码原文不能因为"确认"再进一份内存、日志或回执。
fn confirm_target(action: &str, params: &Value) -> String {
    let mut parts = vec![action.to_string()];
    for key in [
        "selector",
        "ref",
        "url",
        "direction",
        "amount",
        "tabId",
        "index",
        "clear",
        "state",
        "key",
        "textMatch",
        "role",
        "roleName",
        "placeholder",
        "label",
        "x",
        "y",
        "from",
        "to",
        "toX",
        "toY",
        "area",
        "operation",
        "key",
        "prefix",
        "cookiePath",
        "domain",
        "maxAge",
        "sameSite",
        "secure",
        "collection",
        "id",
        "title",
        "scope",
        "replace",
        "allowCrossOrigin",
    ] {
        if let Some(v) = params.get(key) {
            let raw = match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            };
            parts.push(format!("{key}={raw}"));
        }
    }
    for key in ["text", "value", "files", "file", "fields", "path", "saveTo"] {
        if let Some(v) = params.get(key) {
            let raw = match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            };
            parts.push(format!("{key}#{:016x}", stable_hash(&raw)));
        }
    }
    parts.join("|")
}

/// 哪些动作是纯只读观测:用户接管/等待用户期间仍放行,不改页面也不抢控制权。
fn is_readonly_action(action: &str) -> bool {
    matches!(
        action,
        "state"
            | "control"
            | "history"
            | "snapshot"
            | "extract_dom"
            | "extract_data"
            | "get_attribute"
            | "inspect"
            | "audit"
            | "wait_for_response"
            | "console_messages"
            | "network_requests"
            | "network_har"
            | "page_markdown"
            | "page_source"
    )
}

/// 哪些动作值得让用户点一次确认:只读动作不烦用户,交收权/确认自身也不在此列。
fn is_confirmable_action(action: &str) -> bool {
    !matches!(
        action,
        "state"
            | "extract_dom"
            | "extract_data"
            | "screenshot"
            | "wait_for_element"
            | "control"
            | "handoff"
            | "resume"
            | "confirm"
            | "snapshot"
            | "get_attribute"
            | "inspect"
            | "audit"
            | "wait_for"
            | "wait_for_response"
            | "wait_for_download"
            | "emulate"
            | "console_messages"
            | "network_requests"
            | "network_har"
            | "page_markdown"
            | "history"
            | "dialog"
            | "highlight"
    )
}

/// 是否应写入 AI 操作时间线:读取时间线本身属于自省查询,
/// 既不是对页面的操作,又会被前端轮询反复触发,写入会把真实动作挤出历史。
fn should_record_action(action: &str) -> bool {
    // 空字符串也代表"本次不记录"(跳过时间线的轮询查询会被置空)，不能落进时间线。
    !action.is_empty() && action != "history"
}

/// 本次请求是否写入时间线: 工作流的只读查询(status/list/get)被时间线弹层每 2 秒轮询,
/// 写入会把 60 条上限全部刷成 operation=status, 把真正的操作挤出历史; 录制/停止/回放/删除仍记录。
fn should_log_timeline_action(action: &str, params: &Value) -> bool {
    if !should_record_action(action) {
        return false;
    }
    if action == "workflow" {
        let op = params
            .get("operation")
            .and_then(Value::as_str)
            .unwrap_or("status")
            .trim()
            .to_ascii_lowercase();
        return !matches!(op.as_str(), "status" | "list" | "get");
    }
    true
}

/// 推给页面确认条的公开快照(不吐凭据/指纹)。
pub(crate) fn confirm_public() -> Value {
    let s = confirm_lock();
    let now = now_ms();
    let pending = !s.pending_action.is_empty()
        && s.decision.is_none()
        && now < s.pending_expires_ms;
    // 剩余毫秒给页面画倒计时:条子到点作废,用户得知道还剩多久。
    let expires_in_ms = if pending {
        s.pending_expires_ms.saturating_sub(now) as u64
    } else {
        0
    };
    json!({
        "pending": pending,
        "action": if s.pending_action.is_empty() {
            Value::Null
        } else {
            Value::String(s.pending_action.clone())
        },
        "message": if s.pending_message.is_empty() {
            Value::Null
        } else {
            Value::String(s.pending_message.clone())
        },
        "approved": s.decision,
        "code": s.code,
        "expiresInMs": expires_in_ms,
        "seq": s.seq,
    })
}

/// 起一次等待。已有未决请求时拒绝(返回 false):单例状态只能挂一张条,
/// 覆盖会让前一个等待者永远等不到结果、只能干等到自己超时。
fn begin_confirm(action: &str, target: &str, message: &str, wait_secs: u64) -> bool {
    let mut s = confirm_lock();
    if !s.pending_action.is_empty() && s.decision.is_none() && now_ms() < s.pending_expires_ms {
        return false;
    }
    s.pending_action = action.to_string();
    s.pending_target = target.to_string();
    s.pending_message = message.to_string();
    s.pending_expires_ms = now_ms() + (wait_secs as u128) * 1000;
    s.decision = None;
    s.code = None;
    // 新请求一起步就作废旧凭据,避免"上一次同意"被这一轮误用。
    s.grant_action.clear();
    s.grant_target.clear();
    s.grant_expires_ms = 0;
    s.seq += 1;
    drop(s);
    audit_confirm("requested", action, target);
    true
}

/// 浏览器窗口/停靠栏被关掉时让等着的确认立即作废:条子已经随窗口消失,
/// 再让模型白等到 waitSecs 到点没有意义。走与超时同一条出口(CONFIRM_TIMEOUT),
/// 不引入新错误码;审计由 `confirm_decision` 的超时分支统一补。
pub(crate) fn expire_pending_confirm() -> bool {
    let mut s = confirm_lock();
    if s.pending_action.is_empty() || s.decision.is_some() {
        return false;
    }
    s.pending_expires_ms = now_ms();
    s.seq += 1;
    true
}

/// 用户点击确认条(哨兵进来)。`remember=true` = 「同意并记住 5 分钟」。
/// 返回是否真的改了等待中的请求。
pub(crate) fn apply_user_confirm(ok: bool, remember: bool) -> bool {
    let (action, target, remembered) = {
        let mut s = confirm_lock();
        if s.pending_action.is_empty() || s.decision.is_some() {
            return false;
        }
        if now_ms() >= s.pending_expires_ms {
            return false;
        }
        let action = s.pending_action.clone();
        let target = s.pending_target.clone();
        s.decision = Some(ok);
        if ok {
            // 凭据绑定本次请求的动作与目标;执行时指纹必须逐字一致。
            s.grant_action = s.pending_action.clone();
            s.grant_target = s.pending_target.clone();
            s.grant_expires_ms = now_ms() + CONFIRM_GRANT_MS;
            s.code = None;
            if remember {
                s.remembered_action = action.clone();
                s.remembered_target = target.clone();
                s.remembered_expires_ms = now_ms() + CONFIRM_REMEMBER_MS;
            }
        } else {
            s.code = Some("CONFIRM_REJECTED".to_string());
            // 用户说"我自己来" = 他要接手,直接进等待态,AI 不能再偷偷执行。
            // 拒绝同时收回「记住」—— 用户此刻明确不想让 AI 做这一类事。
            s.remembered_action.clear();
            s.remembered_target.clear();
            s.remembered_expires_ms = 0;
            mark_waiting(Some("你选择了自己完成这一步,做完点「我已完成」。".to_string()));
        }
        s.seq += 1;
        let remembered = remember && ok;
        (action, target, remembered)
    };
    audit_confirm(if ok { "approved" } else { "rejected" }, &action, &target);
    if remembered {
        audit_confirm("remembered_5m", &action, &target);
    }
    true
}

/// 取走一次确认结果(同意/拒绝/超时)。没有等待中的请求返回 None。
fn confirm_decision() -> Option<Result<bool, String>> {
    let mut s = confirm_lock();
    if s.pending_action.is_empty() {
        return None;
    }
    if let Some(ok) = s.decision {
        s.pending_action.clear();
        s.pending_target.clear();
        s.pending_message.clear();
        s.decision = None;
        let code = s.code.take().unwrap_or_default();
        s.seq += 1;
        return Some(if ok {
            Ok(true)
        } else {
            Err(if code.is_empty() {
                "CONFIRM_REJECTED".to_string()
            } else {
                code
            })
        });
    }
    if now_ms() >= s.pending_expires_ms {
        let action = std::mem::take(&mut s.pending_action);
        let target = std::mem::take(&mut s.pending_target);
        s.pending_message.clear();
        s.decision = None;
        s.code = Some("CONFIRM_TIMEOUT".to_string());
        s.seq += 1;
        drop(s);
        audit_confirm("expired", &action, &target);
        return Some(Err("CONFIRM_TIMEOUT".to_string()));
    }
    None
}

/// 执行前消费批准凭据。失败返回 (错误码, 给模型/用户看的话)。
fn consume_grant(action: &str, target: &str) -> Result<(), (String, String)> {
    let mut s = confirm_lock();
    // 懒清理过期的「记住」条目。
    if !s.remembered_action.is_empty() && now_ms() >= s.remembered_expires_ms {
        s.remembered_action.clear();
        s.remembered_target.clear();
        s.remembered_expires_ms = 0;
    }
    // 「同意并记住 5 分钟」优先:同一对动作+目标指纹在窗口内直接放行,
    // 不消耗一次性凭据(凭据仍留在账上给别的目标用不到 —— 因为指纹不同就是 MISMATCH)。
    if !s.remembered_action.is_empty()
        && s.remembered_action == action
        && s.remembered_target == target
    {
        drop(s);
        audit_confirm("remembered_hit", action, target);
        return Ok(());
    }
    if s.grant_action.is_empty() {
        return Err((
            "CONFIRM_REQUIRED".to_string(),
            "这一步需要用户在内置浏览器页面顶部点「同意执行」。先调用 action='confirm',\
             传 targetAction(要执行的动作)与 targetParams(该动作的参数),等用户点击后再带 preApproved=true 执行。"
                .to_string(),
        ));
    }
    if now_ms() > s.grant_expires_ms {
        s.grant_action.clear();
        s.grant_target.clear();
        s.seq += 1;
        return Err((
            "CONFIRM_EXPIRED".to_string(),
            "用户上一次同意已过期(120 秒)。请重新 action='confirm' 让用户确认。".to_string(),
        ));
    }
    if s.grant_action != action || s.grant_target != target {
        return Err((
            "CONFIRM_MISMATCH".to_string(),
            "用户同意的是另一个动作/目标,与本次执行不一致。请按原目标执行,或重新确认。".to_string(),
        ));
    }
    // 一次性:消费即作废,同一份同意不能执行第二次。
    s.grant_action.clear();
    s.grant_target.clear();
    s.grant_expires_ms = 0;
    s.seq += 1;
    drop(s);
    audit_confirm("consumed", action, target);
    Ok(())
}

/// 把内置浏览器带到用户眼前(交收权专用):AI 说"轮到你操作"时,
/// 窗口若在后台/最小化,提示条等于没提示 —— 交权必须可见。
///
/// 两种承载都要覆盖:独立窗 = `embedded-browser`;停靠模式没有独立窗,
/// 浏览器是主窗右侧的子 webview,提前主窗即可。
fn bring_to_front(app: &AppHandle) {
    if let Some(win) = app.get_window(crate::embedded_browser::BROWSER_WINDOW_LABEL) {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        return;
    }
    if let Some(main) = app.get_window("main") {
        let _ = main.show();
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
}

/// 当前有没有"能承载提示条"的活动页(2026-12-05)。
///
/// `bring_to_front` 只把窗口提起来,窗口没开/标签全关时页面上根本没有
/// `__ihuiAgentBadge` / `__ihuiAgentHint` 可挂 —— AI 拿到 `handoff ok=true`,
/// 用户屏幕上却什么都没有。交权前先问这一句,没有页就先开兜底页。
fn has_visible_page(app: &AppHandle) -> bool {
    if dock::has_tabs(app) {
        return true;
    }
    if app.get_window(crate::embedded_browser::BROWSER_WINDOW_LABEL).is_none() {
        return false;
    }
    // 独立窗存在但可能是空会话(标签全关),再问一次会话账本。
    !crate::embedded_browser::embedded_browser_state(app.clone())
        .tabs
        .is_empty()
}

/// 交权/确认前保证有一个能挂提示条的页面;没有就先开兜底页。
async fn ensure_confirm_page(app: &AppHandle) -> Result<(), String> {
    if has_visible_page(app) {
        return Ok(());
    }
    dock::open_default(app.clone(), crate::embedded_browser::HOME_URL.to_string())
        .await
        .map(|_| ())
        .map_err(|e| format!("需要打开内置浏览器,但兜底页打开失败: {e}"))
}

/// 把控制态快照推给工具条胶囊。失败一律忽略 —— UI 更新不许影响动作本身。
/// 确认条与胶囊同一批推(2026-12-05):导航到新页面后两者都要重新画上,
/// 否则"AI 等你确认"的条只在旧文档里存在。
pub(crate) fn push_badge(app: &AppHandle) {
    let snapshot = control_snapshot();
    let confirm = confirm_public();
    let script = format!(
        "(function(){{try{{if(__ihuiAgentBadge)__ihuiAgentBadge({});if(__ihuiAgentConfirm)__ihuiAgentConfirm({});}}catch(e){{}}}})();",
        snapshot, confirm
    );
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let _ = eval_json(&app, &script, Duration::from_millis(2000)).await;
    });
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

fn p_f64(params: &Value, key: &str) -> Option<f64> {
    params.get(key).and_then(|v| {
        v.as_f64()
            .or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
    })
}

/// 把 JS 求值结果解析成 JSON。WebView2 对 `ExecuteScript` 的返回是"结果值的 JSON 文本";
/// 若脚本返回的是字符串(例如二次 stringify),再解一层,避免调用方拿到 `"\"{...}\""`.
pub(crate) fn parse_script_result(raw: &str) -> Result<Value, String> {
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
        let label_owned = wv.label().to_string();
        let delivered = wv.with_webview(move |pw| {
            let controller = pw.controller();
            let core = match unsafe { controller.CoreWebView2() } {
                Ok(c) => c,
                Err(e) => {
                    let _ = tx_fail.send(Err(format!("取 CoreWebView2 失败: {e}")));
                    return;
                }
            };
            // 每个 webview 首次走 AI 脚本时顺手挂上脚本弹窗接管（老标签页也能被兜住）。
            crate::embedded_browser_agent_tools::install_dialog_handler_core(
                &core,
                &label_owned,
            );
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

/// 敏感字段取值脱敏(2026-12-04)。三个回执曾经把值原样带回:点密码框的 `text`、
/// 往密码框写值的 `value`、`extract_dom` 的 `value` 属性 —— 而回执会进模型上下文、
/// 进日志、随 `state` 上云。「AI 帮我填密码」于是等于「密码被抄进聊天记录」。
///
/// 回 `••••` 而不是空串:调用方需要知道"这里有值"才能继续流程(比如判断表单填没填),
/// 但不需要知道值本身。`type=password` 之外还认 `autocomplete` 的支付/验证码档和
/// `name` 里的强敏感词 —— 后者只匹配整词,避免把 `name="token-count"` 这类误伤。
const REDACT_VALUE_FN: &str = r#"
    function ihuiRedactValue(el, raw) {
      try {
        var ty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
        var ac = String((el.getAttribute && el.getAttribute('autocomplete')) || '').toLowerCase();
        var nm = String((el.getAttribute && el.getAttribute('name')) || '').toLowerCase();
        if (ty === 'password') return '\u2022\u2022\u2022\u2022';
        if (/cc-number|cc-csc|cc-exp|one-time-code|current-password|new-password/.test(ac)) return '\u2022\u2022\u2022\u2022';
        if (/(^|[-_])(password|passwd|pwd|cvv|cvc)([-_]|$)/.test(nm)) return '\u2022\u2022\u2022\u2022';
      } catch (_) {}
      return raw;
    }
"#;

fn selector_literal(selector: &str) -> String {
    serde_json::to_string(selector).unwrap_or_else(|_| "\"\"".to_string())
}

fn text_literal(text: &str) -> String {
    serde_json::to_string(text).unwrap_or_else(|_| "\"\"".to_string())
}

fn click_script(selector: &str) -> String {
    let sel = selector_literal(selector);
    let guard = REDACT_VALUE_FN;
    wrap_script(&format!(
        r#"
    {guard}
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
    // 敏感动作标记(2026-12-03):密码框/文件选择/提交支付类按钮 —— 只上报给工具面
    // 提醒模型"这一步值得先跟用户确认",不在端侧硬拦(硬拦会打断正常的已授权流程)。
    var sensitive = false;
    try {{
      var tg = String(el.tagName || '').toUpperCase();
      var ty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
      var label = String(el.innerText || el.value || el.getAttribute('aria-label') || '').slice(0, 120);
      var formText = el.form ? String(el.form.innerText || '').slice(0, 400) : '';
      sensitive = (tg === 'INPUT' && (ty === 'password' || ty === 'file'))
        || /提交|保存|发布|支付|付款|下单|购买|发送|上传|确认|授权|删除/.test(label)
        || /支付|付款|下单/.test(formText);
    }} catch (__) {{}}
    // 回执里的 text 也要过脱敏:点一个密码框,原实现会把 value 当 text 回传。
    var rawText = String(el.innerText || el.value || '').slice(0, 200);
    return {{ok:true,selector:sel,tag:String(el.tagName||''),text:String(ihuiRedactValue(el, rawText)),rect:{{x:r.left,y:r.top,w:r.width,h:r.height}},url:location.href,sensitive:sensitive}};
"#
    ))
}

fn type_script(selector: &str, text: &str, clear: bool) -> String {
    let sel = selector_literal(selector);
    let txt = text_literal(text);
    let guard = REDACT_VALUE_FN;
    wrap_script(&format!(
        r#"
    {guard}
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
      // React 受控组件(2026-12-04):直接用原型 setter 写值,DOM 的 value 变了,
      // 但 React 挂在元素上的 `_valueTracker` 还记着旧值 —— onChange 判定"没变"
      // 就不触发,表现为「填了,提交时是空的」。先把 tracker 记录清成空串,
      // 它只改内部记账、不动 DOM,是 React 社区的标准做法。
      try {{ if (el._valueTracker && el._valueTracker.setValue) el._valueTracker.setValue(''); }} catch(_) {{}}
      desc.set.call(el, clear ? text : (el.value || '') + text);
      el.dispatchEvent(new Event('input', {{bubbles:true}}));
      el.dispatchEvent(new Event('change', {{bubbles:true}}));
    }}
    // 敏感目标标记:往密码框/文件框写值属"传输",工具面据此提醒模型先确认。
    var sensitive = false;
    try {{
      var st = String(el.tagName || '').toUpperCase();
      var sty = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
      sensitive = (st === 'INPUT' && (sty === 'password' || sty === 'file'));
    }} catch (_) {{}}
    // 回执里的 value 必须脱敏:原实现把刚写进去的密码明文原样带回来,等于每次
    // 「AI 帮用户填密码」都把密码抄进模型上下文(2026-12-04)。
    var rawValue = String(el.value != null ? el.value : (el.textContent || '')).slice(0, 500);
    return {{ok:true,selector:sel,value:String(ihuiRedactValue(el, rawValue)),sensitive:sensitive}};
"#
    ))
}

fn extract_dom_script(selector: Option<&str>, attributes: &[String], max_nodes: usize) -> String {
    let sel = selector_literal(selector.unwrap_or("body"));
    let attrs = serde_json::to_string(attributes).unwrap_or_else(|_| "[]".to_string());
    let guard = REDACT_VALUE_FN;
    wrap_script(&format!(
        r#"
    {guard}
    var sel = {sel};
    var attrs = {attrs};
    var max = {max_nodes};
    var root = document.querySelector(sel);
    if (!root) return {{ok:false,error:'ELEMENT_NOT_FOUND',code:'ELEMENT_NOT_FOUND',selector:sel}};
    var out = [];
    function pushEl(el) {{
      if (!el || out.length >= max) return;
      if (el.closest && el.closest('[id^="__ihui_"]')) return;
      var r = el.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return;
      var item = {{tag:String(el.tagName||'').toLowerCase(),rect:{{x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}}};
      if (el.id) item.id = String(el.id);
      if (el.className && typeof el.className === 'string') item.cls = el.className.slice(0,120);
      attrs.forEach(function(a) {{
        if (a === 'text') {{ item.text = String(el.innerText || '').trim().slice(0,160); }}
        else if (a === 'value') {{ if ('value' in el && el.value != null) item.value = String(ihuiRedactValue(el, String(el.value))).slice(0,160); }}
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
    var rect = target ? target.getBoundingClientRect() : null;
    var cx = rect && rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth / 2;
    var cy = rect && rect.height > 0 ? rect.top + rect.height / 2 : window.innerHeight / 2;
    return {{ok:true,scrollY:(target?target.scrollTop:window.scrollY),scrollX:(target?target.scrollLeft:window.scrollX),cursor:{{x:cx,y:cy}}}};
"#
    ))
}

fn page_info_script() -> String {
    wrap_script(
        r#"
    var loginWall = false;
    try {
      // 登录墙三判:主机名是登录域 / 路径带登录词 / 页面有密码框。
      // 只作"建议交权"的信号(loginWall=true),不在端侧硬拦 ——
      // 有些站点登录后仍保留隐藏密码框,误判的代价必须是多问一句,不是阻断。
      if (/(^|\.)(login|signin|passport|sso|auth)\./.test(location.hostname)
          || /(login|signin|sign_in|passport|\/auth\/|sso)/i.test(location.pathname)) loginWall = true;
      if (!loginWall && document.querySelector('input[type=password]')) loginWall = true;
    } catch (e) {}
    return {ok:true,url:location.href,title:document.title,readyState:document.readyState,scrollY:window.scrollY,viewport:{w:window.innerWidth,h:window.innerHeight},loginWall:loginWall};
"#,
    )
}

/// 截图入口:优先 WebView2 内部抓帧(停靠/独立/多标签通吃),失败才回落屏幕抓取。
#[cfg(windows)]
async fn capture_page(app: &AppHandle, docked: bool) -> Result<Value, String> {
    match capture_webview(app).await {
        Ok(v) => Ok(v),
        Err(inner) => {
            // 内部抓帧在极旧 WebView2 Runtime / COM 异常时可能失败。这时退回屏幕抓取
            // 至少还能给出画面;代价是那一张会抢焦点 —— 是退化路径,不是常态。
            let fallback = if docked {
                capture_dock(app)
            } else {
                capture_window_screen(app)
            };
            fallback.map_err(|screen| format!("内部抓帧失败({inner});屏幕抓取也失败({screen})"))
        }
    }
}

/// 用 WebView2 自己的 `CapturePreview` 抓页面帧。
///
/// 为什么不再默认屏幕抓取(2026-12-03 改):屏幕抓取要求窗口可见且在最前,于是每截
/// 一张图都得 `show()` + `set_focus()`,AI 连续截三张就把用户正在别处打的字打断三次。
/// 内部抓帧只问渲染器要一帧 —— 窗口在后台、被遮挡、最小化都能拿到正确画面,零打扰。
#[cfg(windows)]
async fn capture_webview(app: &AppHandle) -> Result<Value, String> {
    let webview = agent_tools::active_agent_webview(app, dock::has_tabs(app))
        .ok_or_else(|| "内置浏览器窗口未打开".to_string())?;
    capture_webview_frame(&webview).await
}

/// 停靠浏览器“页面工具”里的截图（用户主动触发，不走 AI 控制权闸门）。
/// 用户点过页面即进入 user_taken 态，若复用 `embedded_browser_agent` 会被
/// `USER_TAKEOVER` 拦下；这里直接对活动停靠 webview 抓帧，失败再退回屏幕抓取。
pub(crate) async fn capture_dock_for_user(app: &AppHandle) -> Result<Value, String> {
    #[cfg(windows)]
    {
        if let Some(webview) = crate::embedded_browser_dock::active_webview(app) {
            match capture_webview_frame(&webview).await {
                Ok(mut value) => {
                    // 刚切换/关闭标签时 WebView2 偶尔会抓出整帧黑图（浏览器自己把首帧合成成黑底）。
                    // 垫底快照不允许把黑底交给前端：立即回落到屏幕抓取，在原生页被隐藏前拍到真实画面。
                    if value.get("blank").and_then(|v| v.as_bool()) == Some(true) {
                        log::warn!(
                            "[embedded-browser-dock] 内部抓帧为黑帧，回落到屏幕抓取垫底"
                        );
                        let mut screen = capture_dock(app).map_err(|screen| {
                            format!("内部抓帧为空帧;屏幕抓取也失败({screen})")
                        })?;
                        screen["docked"] = json!(true);
                        return Ok(screen);
                    }
                    value["docked"] = json!(true);
                    return Ok(value);
                }
                Err(inner) => {
                    log::warn!(
                        "[embedded-browser-dock] 内部抓帧失败，回落到屏幕抓取垫底: {inner}"
                    );
                    return capture_dock(app).map_err(|screen| {
                        format!("内部抓帧失败({inner});屏幕抓取也失败({screen})")
                    });
                }
            }
        }
        capture_dock(app)
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err("停靠浏览器截图仅支持 Windows".to_string())
    }
}

/// 判断 RGBA 像素是否整帧接近纯黑（WebView2 刚显隐/切换时可能抓到未合成的黑帧）。
/// 只看深色空白帧，避免把深色主题页面或正常白色空白页误判。
#[cfg(windows)]
fn rgba_pixels_are_dark_blank(pixels: &[u8]) -> bool {
    if pixels.is_empty() {
        return true;
    }
    pixels.chunks_exact(4).all(|px| {
        let alpha = px[3];
        alpha <= 8 || (px[0] <= 4 && px[1] <= 4 && px[2] <= 4)
    })
}

#[cfg(windows)]
fn png_bytes_are_dark_blank(bytes: &[u8]) -> bool {
    match image::load_from_memory(bytes) {
        Ok(img) => rgba_pixels_are_dark_blank(img.to_rgba8().as_raw()),
        Err(_) => false,
    }
}

#[cfg(windows)]
async fn capture_webview_frame(webview: &tauri::webview::Webview) -> Result<Value, String> {
    use base64::Engine;
    let mut last = None;
    for attempt in 0..3 {
        match capture_webview_frame_once(webview).await {
            Ok(bytes) => {
                if !png_bytes_are_dark_blank(&bytes) {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
                    return Ok(json!({
                        "ok": true,
                        "screenshot": b64,
                        "format": "png",
                        "source": "webview2",
                    }));
                }
                last = Some(bytes);
                if attempt < 2 {
                    tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_millis(90)))
                        .await
                        .map_err(|e| format!("等待重抓失败: {e}"))?;
                }
            }
            Err(e) => return Err(e),
        }
    }
    let bytes = last.ok_or_else(|| "抓帧结果为空".to_string())?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(json!({
        "ok": true,
        "screenshot": b64,
        "format": "png",
        "source": "webview2",
        "blank": true,
    }))
}

#[cfg(windows)]
async fn capture_webview_frame_once(webview: &tauri::webview::Webview) -> Result<Vec<u8>, String> {
    use std::sync::mpsc;
    use webview2_com::CapturePreviewCompletedHandler;
    use windows::Win32::System::Com::StructuredStorage::CreateStreamOnHGlobal;
    use windows::Win32::System::Com::IStream;
    let (tx, rx) = mpsc::channel::<Result<Vec<u8>, String>>();
    let tx_fail = tx.clone();
    let delivered = webview.with_webview(move |pw| {
        let controller = pw.controller();
        let core = match unsafe { controller.CoreWebView2() } {
            Ok(c) => c,
            Err(e) => {
                let _ = tx_fail.send(Err(format!("取 CoreWebView2 失败: {e}")));
                return;
            }
        };
        let stream: IStream = match unsafe { CreateStreamOnHGlobal(Default::default(), true) } {
            Ok(s) => s,
            Err(e) => {
                let _ = tx_fail.send(Err(format!("建内存流失败: {e}")));
                return;
            }
        };
        let stream_read = stream.clone();
        let handler = CapturePreviewCompletedHandler::create(Box::new(move |hr| {
            let out = match hr {
                Ok(()) => unsafe { read_stream_bytes(&stream_read) },
                Err(e) => Err(format!("WebView2 抓帧失败: {e}")),
            };
            let _ = tx.send(out);
            Ok(())
        }));
        unsafe {
            let _ = core.CapturePreview(
                webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
                &stream,
                &handler,
            );
        }
    });
    if let Err(e) = delivered {
        return Err(format!("投递抓帧请求失败: {e}"));
    }
    // 抓帧回调偶发不返回：等待时间必须明显短于前端垫底快照预算，超时立刻
    // 走屏幕抓取兜底，不能把调用方拖住 8 秒后让前端空手隐藏原生页。
    let waited = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_millis(650)))
        .await
        .map_err(|e| format!("等待抓帧结果失败: {e}"))?;
    let bytes = match waited {
        Ok(Ok(b)) => b,
        Ok(Err(e)) => return Err(e),
        Err(_) => return Err("抓帧超时(650ms)".to_string()),
    };
    if bytes.is_empty() {
        return Err("抓帧结果为空".to_string());
    }
    Ok(bytes)
}

/// 从 `IStream` 读出全部字节(CapturePreview 写进内存流的就是 PNG 编码后的图)。
#[cfg(windows)]
unsafe fn read_stream_bytes(stream: &windows::Win32::System::Com::IStream) -> Result<Vec<u8>, String> {
    use windows::Win32::System::Com::{STATFLAG_NONAME, STREAM_SEEK_SET};
    let mut stat = Default::default();
    stream
        .Stat(&mut stat, STATFLAG_NONAME)
        .map_err(|e| format!("读流大小失败: {e}"))?;
    let size = stat.cbSize as usize;
    if size == 0 {
        return Err("抓帧结果为空".to_string());
    }
    stream
        .Seek(0, STREAM_SEEK_SET, None)
        .map_err(|e| format!("回流首失败: {e}"))?;
    let mut buf = vec![0u8; size];
    let mut read: u32 = 0;
    stream
        .Read(buf.as_mut_ptr() as *mut _, size as u32, Some(&mut read))
        .ok()
        .map_err(|e| format!("读流失败: {e}"))?;
    buf.truncate(read as usize);
    Ok(buf)
}

/// 屏幕抓取(退化路径):抓浏览器窗口当前画面(物理像素 → PNG → base64)。
/// 代价是窗口被遮挡时会拍到遮挡物 —— 故拍前先 show + 聚焦。
#[cfg(windows)]
fn capture_window_screen(app: &AppHandle) -> Result<Value, String> {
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
fn capture_window_screen(_app: &AppHandle) -> Result<Value, String> {
    Err("内置浏览器截图仅支持 Windows".to_string())
}

#[cfg(not(windows))]
async fn capture_page(_app: &AppHandle, _docked: bool) -> Result<Value, String> {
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
    }
    // 主窗口被唤起聚焦后可能顶到停靠宿位上面，重新把活动标签的宿位举回最上层再抓屏。
    dock::raise_active_for_capture(app);
    std::thread::sleep(Duration::from_millis(140));
    let screen = Screen::from_point(pos.x + (size.width as i32) / 2, pos.y + (size.height as i32) / 2)
        .map_err(|e| format!("定位显示器失败: {e}"))?;
    let img = screen
        .capture_area(pos.x, pos.y, size.width, size.height)
        .map_err(|e| format!("截取停靠浏览器失败: {e}"))?;
    let blank = rgba_pixels_are_dark_blank(img.as_raw());
    let dyn_img = image::DynamicImage::ImageRgba8(img);
    let mut buf = Cursor::new(Vec::new());
    dyn_img
        .write_to(&mut buf, image::ImageFormat::Png)
        .map_err(|e| format!("PNG 编码失败: {e}"))?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(buf.into_inner());
    let mut out = json!({
        "ok": true,
        "screenshot": b64,
        "width": size.width,
        "height": size.height,
        "docked": true,
    });
    if blank {
        out["blank"] = json!(true);
    }
    Ok(out)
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

const LOCATOR_KEYS: &[&str] = &[
    "ref",
    "selector",
    "xpath",
    "textMatch",
    "role",
    "roleName",
    "label",
    "placeholder",
    "title",
    "alt",
    "exact",
    "x",
    "y",
];

/// 从动作参数里抽出定位条件（不把 text/clear 等业务字段混进去，避免确认指纹漂移）。
fn locator_from_params(params: &Value) -> Value {
    let mut map = serde_json::Map::new();
    for key in LOCATOR_KEYS {
        if let Some(v) = params.get(*key) {
            if !v.is_null() {
                map.insert((*key).to_string(), v.clone());
            }
        }
    }
    Value::Object(map)
}

fn require_locator(params: &Value, action: &str) -> Result<Value, String> {
    let loc = locator_from_params(params);
    if loc.as_object().map(|o| o.is_empty()).unwrap_or(true) {
        return Err(format!(
            "{action} 缺少定位条件：可用 ref(来自 snapshot)、selector、xpath、textMatch、role+roleName、label、placeholder、title、alt 或 x/y 坐标"
        ));
    }
    Ok(loc)
}

async fn do_click(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let loc = require_locator(params, "click")?;
    let opts = json!({
        "button": params.get("button").and_then(Value::as_str).unwrap_or("left"),
        "clickCount": params.get("clickCount").and_then(Value::as_u64).unwrap_or(1).clamp(1, 3),
        "modifiers": params.get("modifiers").cloned().unwrap_or(Value::Null),
        "ctrl": p_bool(params, "ctrl", false),
        "shift": p_bool(params, "shift", false),
        "alt": p_bool(params, "alt", false),
        "meta": p_bool(params, "meta", false),
    });
    let (prep, target, wv) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "prepare",
        vec![
            loc.clone(),
            json!({ "force": p_bool(params, "force", false) }),
        ],
        Duration::from_millis(8000),
    )
    .await?;
    if prep.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(prep);
    }
    let local_x = prep.get("x").and_then(Value::as_f64).unwrap_or(0.0);
    let local_y = prep.get("y").and_then(Value::as_f64).unwrap_or(0.0);
    let (ox, oy) = target.as_ref().map(|t| t.offset).unwrap_or((0.0, 0.0));
    let x = local_x + ox;
    let y = local_y + oy;
    let use_cdp = !p_bool(params, "synthetic", false)
        && params.get("useCdp").and_then(Value::as_bool).unwrap_or(true);
    agent_tools::pulse_at(&wv, "click", x, y);
    if use_cdp {
        match agent_tools::cdp_mouse_click(&wv, x, y, &opts).await {
            Ok(()) => {
                let mut out = prep;
                out["ok"] = json!(true);
                out["action"] = json!("click");
                out["method"] = json!("cdp");
                out["button"] = opts.get("button").cloned().unwrap_or(json!("left"));
                out["clickCount"] = opts.get("clickCount").cloned().unwrap_or(json!(1));
                if let Some(t) = &target {
                    out["x"] = json!(x);
                    out["y"] = json!(y);
                    out["frameX"] = json!(local_x);
                    out["frameY"] = json!(local_y);
                    out["frameId"] = json!(t.frame_id);
                    out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
                }
                return Ok(out);
            }
            Err(e) => {
                log::warn!("[embedded-browser-agent] CDP 点击失败，回落 JS 合成点击: {e}");
            }
        }
    }
    let mut synth_opts = opts;
    synth_opts["force"] = json!(p_bool(params, "force", false));
    let (mut out, target2, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "click",
        vec![loc, synth_opts],
        Duration::from_millis(8000),
    )
    .await?;
    if out.get("method").is_none() {
        out["method"] = json!("synthetic");
    }
    out["action"] = json!("click");
    if let Some(t) = &target2 {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

async fn do_hover(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let loc = require_locator(params, "hover")?;
    let (prep, target, wv) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "prepare",
        vec![
            loc.clone(),
            json!({ "force": p_bool(params, "force", false) }),
        ],
        Duration::from_millis(8000),
    )
    .await?;
    if prep.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(prep);
    }
    let local_x = prep.get("x").and_then(Value::as_f64).unwrap_or(0.0);
    let local_y = prep.get("y").and_then(Value::as_f64).unwrap_or(0.0);
    let (ox, oy) = target.as_ref().map(|t| t.offset).unwrap_or((0.0, 0.0));
    let x = local_x + ox;
    let y = local_y + oy;
    // 2026-12-24:悬停也走真实鼠键;AI 操作锁罩只在 busy 窗口放行,否则鼠标移动
    // 会被锁罩挡住,页面收不到 hover。包一层 busy,并把落点交给 AI 光标。
    agent_tools::set_busy(&wv, true).await;
    let hover_res = agent_tools::cdp_mouse_move(&wv, x, y).await;
    tokio::time::sleep(Duration::from_millis(80)).await;
    agent_tools::set_busy(&wv, false).await;
    match hover_res {
        Ok(()) => {
            agent_tools::pulse_at(&wv, "move", x, y);
            let mut out = prep;
            out["ok"] = json!(true);
            out["action"] = json!("hover");
            out["method"] = json!("cdp");
            if let Some(t) = &target {
                out["x"] = json!(x);
                out["y"] = json!(y);
                out["frameX"] = json!(local_x);
                out["frameY"] = json!(local_y);
                out["frameId"] = json!(t.frame_id);
                out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
            }
            return Ok(out);
        }
        Err(e) => {
            log::warn!("[embedded-browser-agent] CDP 悬停失败，回落 JS 事件: {e}");
        }
    }
    let (mut out, target2, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "hover",
        vec![loc],
        Duration::from_millis(6000),
    )
    .await?;
    out["action"] = json!("hover");
    if let Some(t) = &target2 {
        out["frameId"] = json!(t.frame_id);
    }
    Ok(out)
}

async fn do_type(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let loc = require_locator(params, "type")?;
    let text = params.get("text").and_then(Value::as_str).unwrap_or("").to_string();
    let clear = p_bool(params, "clear", true);
    let use_cdp = !p_bool(params, "synthetic", false)
        && params.get("useCdp").and_then(Value::as_bool).unwrap_or(true);

    // 优先走 CDP 真实点击 + 真实键盘事件：能触发 keydown/keypress/keyup、IME 输入与
    // React/受控组件状态更新；复选框/单选框/文件框或 CDP 失败时回落到页内脚本。
    if use_cdp {
        match agent_tools::call_tool_for(
            app,
            dock_tabs,
            params,
            "readInput",
            vec![loc.clone()],
            Duration::from_millis(8000),
        )
        .await
        {
            Ok((probe, _, _))
                if probe.get("ok").and_then(Value::as_bool) == Some(true)
                    && probe.get("editable").and_then(Value::as_bool) == Some(true)
                    && probe.get("checkable").and_then(Value::as_bool) != Some(true)
                    && probe.get("fileInput").and_then(Value::as_bool) != Some(true) =>
            {
                let prepared = agent_tools::call_tool_for(
                    app,
                    dock_tabs,
                    params,
                    "prepare",
                    vec![
                        loc.clone(),
                        json!({ "force": p_bool(params, "force", false) }),
                    ],
                    Duration::from_millis(8000),
                )
                .await;
                match prepared {
                    Ok((prep, target, wv))
                        if prep.get("ok").and_then(Value::as_bool) == Some(true) =>
                    {
                        let local_x = prep.get("x").and_then(Value::as_f64).unwrap_or(0.0);
                        let local_y = prep.get("y").and_then(Value::as_f64).unwrap_or(0.0);
                        let (ox, oy) = target.as_ref().map(|t| t.offset).unwrap_or((0.0, 0.0));
                        let x = local_x + ox;
                        let y = local_y + oy;
                        agent_tools::pulse_at(&wv, "type", x, y);
                        match agent_tools::cdp_type_text(&wv, x, y, &text, clear).await {
                            Ok(()) => {
                                if let Ok((mut out, target2, _)) = agent_tools::call_tool_for(
                                    app,
                                    dock_tabs,
                                    params,
                                    "readInput",
                                    vec![loc.clone()],
                                    Duration::from_millis(8000),
                                )
                                .await
                                {
                                    if out.get("ok").and_then(Value::as_bool) == Some(true) {
                                        out["action"] = json!("type");
                                        out["method"] = json!("cdp");
                                        out["clear"] = json!(clear);
                                        out["typedLength"] = json!(text.chars().count());
                                        if let Some(t) = target2.as_ref().or(target.as_ref()) {
                                            out["frameId"] = json!(t.frame_id);
                                            out["frameUrl"] =
                                                json!(agent_tools::sanitize_frame_url(&t.url));
                                        }
                                        return Ok(out);
                                    }
                                }
                                log::warn!(
                                    "[embedded-browser-agent] CDP 键入后回读失败，回落 JS 合成输入"
                                );
                            }
                            Err(e) => {
                                log::warn!(
                                    "[embedded-browser-agent] CDP 键入失败，回落 JS 合成输入: {e}"
                                );
                            }
                        }
                    }
                    Ok((prep, _, _)) => {
                        log::warn!(
                            "[embedded-browser-agent] 键入前定位未就绪，回落 JS 合成输入: {}",
                            prep.get("code").and_then(Value::as_str).unwrap_or("unknown")
                        );
                    }
                    Err(e) => {
                        log::warn!("[embedded-browser-agent] 键入前定位失败，回落 JS 合成输入: {e}");
                    }
                }
            }
            Ok((probe, _, _)) if probe.get("ok").and_then(Value::as_bool) == Some(false) => {
                // 找不到元素/句柄过期等错误直接返回，不用再跑一遍 JS 兜底。
                return Ok(probe);
            }
            Ok(_) => {}
            Err(e) => {
                log::warn!("[embedded-browser-agent] 读取输入框信息失败，回落 JS 合成输入: {e}");
            }
        }
    }

    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "type",
        vec![loc, json!({ "text": text, "clear": clear })],
        Duration::from_millis(8000),
    )
    .await?;
    out["action"] = json!("type");
    out["method"] = json!("js");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

async fn do_select_option(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let loc = require_locator(params, "select_option")?;
    let mut opts = serde_json::Map::new();
    for key in ["value", "text", "values", "index"] {
        if let Some(v) = params.get(key) {
            if !v.is_null() {
                opts.insert(key.to_string(), v.clone());
            }
        }
    }
    // label 既是定位条件(按表单 label 找 <select>)又是选项文字;为避免歧义,
    // optionLabel 永远表示选项文字;仅当定位不依赖 label 时,才把 label 当作选项文字兼容旧调用。
    let has_non_label_locator = loc
        .as_object()
        .map(|o| o.keys().any(|k| k != "label"))
        .unwrap_or(false);
    let option_label = params
        .get("optionLabel")
        .filter(|v| !v.is_null())
        .or_else(|| if has_non_label_locator { params.get("label") } else { None });
    if let Some(v) = option_label {
        opts.insert("label".to_string(), v.clone());
    }
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "selectOption",
        vec![loc, Value::Object(opts)],
        Duration::from_millis(8000),
    )
    .await?;
    out["action"] = json!("select_option");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

fn parse_extract_modes(params: &Value) -> Result<Vec<String>, String> {
    const ALL: [&str; 7] = [
        "tables", "links", "forms", "meta", "jsonld", "outline", "article",
    ];
    let mut raw: Vec<String> = Vec::new();
    match params.get("mode").or_else(|| params.get("modes")) {
        Some(Value::Array(arr)) => {
            for item in arr {
                if let Some(s) = item.as_str() {
                    raw.push(s.trim().to_ascii_lowercase());
                }
            }
        }
        Some(Value::String(s)) => {
            for part in s.split([',', ' ', ';', '+']) {
                let p = part.trim().to_ascii_lowercase();
                if !p.is_empty() {
                    raw.push(p);
                }
            }
        }
        Some(other) if !other.is_null() => {
            return Err("extract_data 的 mode 需要字符串或字符串数组".to_string());
        }
        _ => {}
    }
    if raw.is_empty() {
        return Ok(ALL.iter().map(|m| m.to_string()).collect());
    }
    let mut out: Vec<String> = Vec::new();
    for m in raw {
        if m == "all" {
            for item in ALL {
                let s = item.to_string();
                if !out.contains(&s) {
                    out.push(s);
                }
            }
        } else if ALL.contains(&m.as_str()) {
            if !out.contains(&m) {
                out.push(m);
            }
        } else {
            return Err(format!(
                "extract_data 不支持的模式: {m}（可选 tables/links/forms/meta/jsonld/outline/article/all）"
            ));
        }
    }
    if out.is_empty() {
        return Ok(ALL.iter().map(|m| m.to_string()).collect());
    }
    Ok(out)
}

async fn do_extract_data(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let modes = parse_extract_modes(params)?;
    let opts = json!({
        "modes": modes,
        "selector": p_str(params, "selector"),
        "maxItems": budget_field(params, &["maxItems"], 60, 200),
        "maxRows": budget_field(params, &["maxRows"], 100, 500),
        "maxChars": budget_field(params, &["maxChars"], 200, 1000),
        "maxTables": budget_field(params, &["maxTables"], 10, 30),
        "articleMaxChars": budget_field(params, &["articleMaxChars"], 12000, 50000),
    });
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "extractData",
        vec![opts],
        Duration::from_millis(12000),
    )
    .await?;
    out["action"] = json!("extract_data");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

async fn do_page_markdown(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let mode_raw = p_str(params, "mode").unwrap_or_else(|| "article".to_string());
    let mode = if mode_raw.eq_ignore_ascii_case("full") { "full" } else { "article" };
    let preview_max = p_u64(params, "maxChars").unwrap_or(50000).clamp(500, 200000) as usize;
    let opts = json!({
        "mode": mode,
        "selector": p_str(params, "selector"),
        "includeLinks": params.get("includeLinks").and_then(Value::as_bool).unwrap_or(true),
        "includeImages": params.get("includeImages").and_then(Value::as_bool).unwrap_or(true),
        "maxChars": 200000,
    });
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "pageMarkdown",
        vec![opts],
        Duration::from_millis(12000),
    )
    .await?;
    out["action"] = json!("page_markdown");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    if out.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(out);
    }
    let raw_md = out.get("markdown").and_then(Value::as_str).unwrap_or("").to_string();
    let title = out.get("title").and_then(Value::as_str).unwrap_or("").to_string();
    let url = out.get("url").and_then(Value::as_str).unwrap_or("").to_string();
    let front_matter = params.get("frontMatter").and_then(Value::as_bool).unwrap_or(true);
    let document = if front_matter {
        let t = serde_json::to_string(&title).unwrap_or_else(|_| "\"\"".to_string());
        let u = serde_json::to_string(&url).unwrap_or_else(|_| "\"\"".to_string());
        format!("---\ntitle: {t}\nsource: {u}\n---\n\n{raw_md}")
    } else {
        raw_md
    };
    let doc_chars = document.chars().count();
    let mut saved_to: Option<String> = None;
    if let Some(path) = p_str(params, "saveTo")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
    {
        let p = std::path::PathBuf::from(&path);
        if let Some(parent) = p.parent() {
            if !parent.as_os_str().is_empty() {
                let _ = std::fs::create_dir_all(parent);
            }
        }
        std::fs::write(&p, document.as_bytes()).map_err(|e| format!("写入 Markdown 失败: {e}"))?;
        saved_to = Some(p.to_string_lossy().to_string());
    }
    let truncated = doc_chars > preview_max;
    let preview: String = if truncated {
        let mut s: String = document.chars().take(preview_max.saturating_sub(1)).collect();
        s.push('…');
        s
    } else {
        document.clone()
    };
    out["markdown"] = json!(preview);
    out["chars"] = json!(doc_chars);
    out["truncated"] = json!(truncated);
    out["savedTo"] = json!(saved_to);
    out["frontMatter"] = json!(front_matter);
    Ok(out)
}

fn session_fail(code: &str, message: impl Into<String>) -> Value {
    json!({
        "ok": false,
        "action": "session",
        "code": code,
        "error": message.into(),
    })
}

fn normalize_session_op(raw: &str) -> Result<&'static str, String> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "" | "export" | "save" | "backup" => Ok("export"),
        "import" | "restore" | "load" => Ok("import"),
        other => Err(format!(
            "session 不支持的 operation: {other}（可选 export/import）"
        )),
    }
}

fn host_of_url(raw: &str) -> Option<String> {
    let lower = raw.trim().to_ascii_lowercase();
    let (_, rest) = lower.split_once("://")?;
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    if authority.is_empty() {
        return None;
    }
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let host_part = if host_port.starts_with('[') {
        match host_port.find(']') {
            Some(i) => &host_port[..=i],
            None => host_port,
        }
    } else {
        host_port.split(':').next().unwrap_or(host_port)
    };
    let host = host_part.trim().trim_end_matches('.').to_ascii_lowercase();
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

fn cookie_matches_host(cookie: &Value, host: &str) -> bool {
    let Some(domain) = cookie.get("domain").and_then(Value::as_str) else {
        return false;
    };
    let d = domain
        .trim()
        .trim_start_matches('.')
        .trim_end_matches('.')
        .to_ascii_lowercase();
    if d.is_empty() || host.is_empty() {
        return false;
    }
    host == d || host.ends_with(&format!(".{d}"))
}

fn sanitize_session_cookie(cookie: &Value) -> Option<Value> {
    let name = cookie.get("name").and_then(Value::as_str)?;
    if name.is_empty() {
        return None;
    }
    let mut out = serde_json::Map::new();
    out.insert("name".into(), json!(name));
    out.insert(
        "value".into(),
        json!(cookie.get("value").and_then(Value::as_str).unwrap_or("")),
    );
    for key in ["domain", "path"] {
        if let Some(s) = cookie.get(key).and_then(Value::as_str) {
            if !s.is_empty() {
                out.insert(key.into(), json!(s));
            }
        }
    }
    for key in ["secure", "httpOnly"] {
        if let Some(b) = cookie.get(key).and_then(Value::as_bool) {
            out.insert(key.into(), json!(b));
        }
    }
    if cookie.get("session").and_then(Value::as_bool) == Some(true) {
        out.insert("session".into(), json!(true));
    } else if let Some(n) = cookie.get("expires").and_then(Value::as_f64) {
        if n.is_finite() && n > 0.0 {
            out.insert("expires".into(), json!(n));
        }
    }
    if let Some(ss) = cookie.get("sameSite").and_then(Value::as_str) {
        if matches!(ss, "Strict" | "Lax" | "None") {
            out.insert("sameSite".into(), json!(ss));
        }
    }
    Some(Value::Object(out))
}

fn parse_session_snapshot(raw: &str) -> Result<Value, String> {
    let value: Value =
        serde_json::from_str(raw).map_err(|e| format!("登录态文件不是合法 JSON: {e}"))?;
    let obj = value
        .as_object()
        .ok_or_else(|| "登录态文件顶层必须是 JSON 对象".to_string())?;
    if obj.get("format").and_then(Value::as_str) != Some("ihui-session") {
        return Err("不是 IHUI 导出的登录态文件（缺少 format=ihui-session）".to_string());
    }
    if obj.get("version").and_then(Value::as_u64) != Some(1) {
        return Err("不支持的登录态文件 version（仅支持 version=1）".to_string());
    }
    if !obj.get("cookies").map(Value::is_array).unwrap_or(false) {
        return Err("登录态文件缺少 cookies 数组".to_string());
    }
    for key in ["localStorage", "sessionStorage"] {
        if let Some(v) = obj.get(key) {
            if !v.is_object() && !v.is_null() {
                return Err(format!("登录态文件的 {key} 必须是对象"));
            }
        }
    }
    Ok(value)
}

fn session_host(snapshot: &Value) -> Option<String> {
    snapshot
        .get("host")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .or_else(|| snapshot.get("url").and_then(Value::as_str).and_then(host_of_url))
}

fn session_storage_script() -> String {
    wrap_script(
        r#"
    var pack = function(store) {
      var out = {};
      try {
        for (var i = 0; i < store.length; i++) {
          var k = store.key(i);
          if (k != null) out[k] = store.getItem(k);
        }
      } catch (e) {}
      return out;
    };
    var local = {}, session = {};
    try { local = pack(window.localStorage); } catch (e1) {}
    try { session = pack(window.sessionStorage); } catch (e2) {}
    return {ok:true, localStorage:local, sessionStorage:session};
"#,
    )
}

fn session_import_storage_script(local: &Value, session: &Value, replace: bool) -> Result<String, String> {
    let local_json = serde_json::to_string(local).map_err(|e| format!("序列化本地存储失败: {e}"))?;
    let session_json = serde_json::to_string(session).map_err(|e| format!("序列化会话存储失败: {e}"))?;
    Ok(wrap_script(&format!(
        r#"
    var localData = {local_json};
    var sessionData = {session_json};
    var replace = {replace};
    function apply(store, data) {{
      var set = 0, failed = 0;
      if (replace) {{ try {{ store.clear(); }} catch (e0) {{}} }}
      var keys = Object.keys(data || {{}});
      for (var i = 0; i < keys.length; i++) {{
        var k = keys[i];
        try {{ store.setItem(k, String(data[k])); set++; }} catch (e1) {{ failed++; }}
      }}
      return {{set:set, failed:failed}};
    }}
    var lr, sr;
    try {{
      lr = apply(window.localStorage, localData);
      sr = apply(window.sessionStorage, sessionData);
    }} catch (e) {{
      return {{ok:false, code:'STORAGE_UNAVAILABLE', error:'无法访问页面存储: ' + ((e && e.message) || String(e))}};
    }}
    return {{ok:true, localStorage:lr, sessionStorage:sr}};
"#
    )))
}

async fn do_session(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let operation_raw = p_str(params, "operation").unwrap_or_default();
    let op = match normalize_session_op(&operation_raw) {
        Ok(v) => v,
        Err(e) => return Ok(session_fail("PARAM_INVALID", e)),
    };
    let scope_raw = p_str(params, "scope").unwrap_or_else(|| "site".to_string());
    let scope = match scope_raw.trim().to_ascii_lowercase().as_str() {
        "" | "site" | "origin" => "site",
        "all" | "profile" => "all",
        other => {
            return Ok(session_fail(
                "PARAM_INVALID",
                format!("session 的 scope 不支持: {other}（可选 site/all）"),
            ))
        }
    };
    let Some(path) = p_str(params, "path")
        .or_else(|| p_str(params, "saveTo"))
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
    else {
        return Ok(session_fail(
            "PARAM_INVALID",
            "session 需要 path（登录态快照文件路径，如 .ihui-session.json）",
        ));
    };
    let Some(wv) = agent_tools::active_agent_webview(app, dock_tabs) else {
        return Err("内置浏览器窗口未打开".into());
    };
    crate::embedded_browser::set_suspend(&wv, false);
    crate::embedded_browser::set_memory_low(&wv, false);
    let info = eval_json_on(
        &wv,
        &wrap_script(
            "return {ok:true,url:String(location.href||''),title:String(document.title||''),origin:String(location.origin||'')};",
        ),
        Duration::from_millis(4000),
    )
    .await?;
    let url = info.get("url").and_then(Value::as_str).unwrap_or("").to_string();
    let origin = info.get("origin").and_then(Value::as_str).unwrap_or("").to_string();
    let title = info.get("title").and_then(Value::as_str).unwrap_or("").to_string();
    let Some(host) = host_of_url(&url) else {
        return Ok(session_fail(
            "SESSION_UNAVAILABLE",
            "当前页面没有可用的站点地址（仅支持 http/https 网页）",
        ));
    };
    if op == "export" {
        let cdp = agent_tools::call_cdp_on(
            &wv,
            "Network.getAllCookies",
            json!({}),
            Duration::from_millis(6000),
        )
        .await?;
        let raw_cookies = cdp
            .get("cookies")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let cookies: Vec<Value> = raw_cookies
            .iter()
            .filter(|c| scope == "all" || cookie_matches_host(c, &host))
            .filter_map(sanitize_session_cookie)
            .collect();
        let storage = eval_json_on(&wv, &session_storage_script(), Duration::from_millis(5000))
            .await?;
        if storage.get("ok").and_then(Value::as_bool) != Some(true) {
            let msg = storage
                .get("error")
                .and_then(Value::as_str)
                .unwrap_or("读取页面存储失败");
            return Ok(session_fail("STORAGE_UNAVAILABLE", msg));
        }
        let local = storage
            .get("localStorage")
            .cloned()
            .filter(Value::is_object)
            .unwrap_or_else(|| json!({}));
        let session = storage
            .get("sessionStorage")
            .cloned()
            .filter(Value::is_object)
            .unwrap_or_else(|| json!({}));
        let cookie_count = cookies.len();
        let local_count = local.as_object().map(|m| m.len()).unwrap_or(0);
        let session_count = session.as_object().map(|m| m.len()).unwrap_or(0);
        let snapshot = json!({
            "format": "ihui-session",
            "version": 1,
            "exportedAtMs": now_ms() as u64,
            "scope": scope,
            "origin": origin,
            "host": host,
            "url": url,
            "title": title,
            "cookies": cookies,
            "localStorage": local,
            "sessionStorage": session,
        });
        let bytes = serde_json::to_vec_pretty(&snapshot)
            .map_err(|e| format!("序列化登录态失败: {e}"))?;
        let out_path = std::path::PathBuf::from(&path);
        if let Some(parent) = out_path.parent() {
            if !parent.as_os_str().is_empty() {
                if let Err(e) = std::fs::create_dir_all(parent) {
                    return Ok(session_fail(
                        "SESSION_FILE_ERROR",
                        format!("创建登录态文件目录失败: {e}"),
                    ));
                }
            }
        }
        if let Err(e) = std::fs::write(&out_path, bytes) {
            return Ok(session_fail(
                "SESSION_FILE_ERROR",
                format!("写入登录态文件失败: {e}"),
            ));
        }
        return Ok(json!({
            "ok": true,
            "action": "session",
            "operation": "export",
            "scope": scope,
            "origin": origin,
            "host": host,
            "url": url,
            "cookieCount": cookie_count,
            "localStorageCount": local_count,
            "sessionStorageCount": session_count,
            "chars": std::fs::metadata(&out_path).map(|m| m.len()).unwrap_or(0),
            "savedTo": out_path.to_string_lossy(),
        }));
    }
    let raw = match std::fs::read_to_string(&path) {
        Ok(s) => s,
        Err(e) => {
            return Ok(session_fail(
                "SESSION_FILE_ERROR",
                format!("读取登录态文件失败: {e}"),
            ))
        }
    };
    let snapshot = match parse_session_snapshot(&raw) {
        Ok(v) => v,
        Err(e) => return Ok(session_fail("SESSION_FILE_INVALID", e)),
    };
    let snap_host = session_host(&snapshot).unwrap_or_default();
    let allow_cross = p_bool(params, "allowCrossOrigin", false);
    if !allow_cross && !snap_host.is_empty() && snap_host != host {
        return Ok(session_fail(
            "ORIGIN_MISMATCH",
            format!(
                "登录态文件来自 {snap_host}，当前页面是 {host}；为防止把凭据写到错误站点已拒绝（确需跨站导入请传 allowCrossOrigin=true）"
            ),
        ));
    }
    let now_secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs_f64())
        .unwrap_or(0.0);
    let cookies = snapshot
        .get("cookies")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let mut cookies_set = 0usize;
    let mut cookies_expired = 0usize;
    for (i, c) in cookies.iter().enumerate() {
        let Some(name) = c.get("name").and_then(Value::as_str).filter(|s| !s.is_empty()) else {
            return Ok(session_fail(
                "SESSION_FILE_INVALID",
                format!("cookies[{i}] 缺少合法的 name"),
            ));
        };
        let Some(domain) = c.get("domain").and_then(Value::as_str).filter(|s| !s.is_empty()) else {
            return Ok(session_fail(
                "SESSION_FILE_INVALID",
                format!("cookies[{i}]（{name}）缺少合法的 domain"),
            ));
        };
        let mut p = serde_json::Map::new();
        p.insert("name".into(), json!(name));
        p.insert(
            "value".into(),
            json!(c.get("value").and_then(Value::as_str).unwrap_or("")),
        );
        p.insert("domain".into(), json!(domain));
        p.insert(
            "path".into(),
            json!(
                c.get("path")
                    .and_then(Value::as_str)
                    .filter(|s| !s.is_empty())
                    .unwrap_or("/")
            ),
        );
        for key in ["secure", "httpOnly"] {
            if let Some(b) = c.get(key).and_then(Value::as_bool) {
                p.insert(key.into(), json!(b));
            }
        }
        if let Some(exp) = c.get("expires").and_then(Value::as_f64) {
            if exp.is_finite() && exp > 0.0 {
                if exp <= now_secs {
                    cookies_expired += 1;
                    continue;
                }
                p.insert("expires".into(), json!(exp));
            }
        }
        if let Some(ss) = c.get("sameSite").and_then(Value::as_str) {
            if matches!(ss, "Strict" | "Lax" | "None") {
                p.insert("sameSite".into(), json!(ss));
            }
        }
        match agent_tools::call_cdp_on(
            &wv,
            "Network.setCookie",
            Value::Object(p),
            Duration::from_millis(5000),
        )
        .await
        {
            Ok(res) => {
                if res.get("success").and_then(Value::as_bool) == Some(false) {
                    return Ok(session_fail(
                        "SESSION_IMPORT_FAILED",
                        format!("恢复 Cookie 失败: {name}"),
                    ));
                }
                cookies_set += 1;
            }
            Err(e) => {
                return Ok(session_fail(
                    "SESSION_IMPORT_FAILED",
                    format!("恢复 Cookie 失败: {name}（{e}）"),
                ))
            }
        }
    }
    let local = snapshot
        .get("localStorage")
        .cloned()
        .filter(Value::is_object)
        .unwrap_or_else(|| json!({}));
    let session = snapshot
        .get("sessionStorage")
        .cloned()
        .filter(Value::is_object)
        .unwrap_or_else(|| json!({}));
    let replace = p_bool(params, "replace", false);
    let script = match session_import_storage_script(&local, &session, replace) {
        Ok(s) => s,
        Err(e) => return Ok(session_fail("SESSION_IMPORT_FAILED", e)),
    };
    let applied = eval_json_on(&wv, &script, Duration::from_millis(6000)).await?;
    if applied.get("ok").and_then(Value::as_bool) != Some(true) {
        let code = applied
            .get("code")
            .and_then(Value::as_str)
            .unwrap_or("STORAGE_UNAVAILABLE");
        let msg = applied
            .get("error")
            .and_then(Value::as_str)
            .unwrap_or("写入页面存储失败");
        return Ok(session_fail(code, msg));
    }
    let local_set = applied["localStorage"]["set"].as_u64().unwrap_or(0);
    let local_failed = applied["localStorage"]["failed"].as_u64().unwrap_or(0);
    let session_set = applied["sessionStorage"]["set"].as_u64().unwrap_or(0);
    let session_failed = applied["sessionStorage"]["failed"].as_u64().unwrap_or(0);
    Ok(json!({
        "ok": true,
        "action": "session",
        "operation": "import",
        "origin": origin,
        "host": host,
        "url": url,
        "cookieCount": cookies_set,
        "cookiesExpired": cookies_expired,
        "localStorageCount": local_set,
        "sessionStorageCount": session_set,
        "localStorageFailed": local_failed,
        "sessionStorageFailed": session_failed,
        "partial": local_failed > 0 || session_failed > 0,
        "reloadSuggested": true,
    }))
}

async fn do_storage(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let area = p_str(params, "area")
        .or_else(|| p_str(params, "scope"))
        .unwrap_or_else(|| "local".to_string());
    let operation = p_str(params, "operation").unwrap_or_else(|| "list".to_string());
    let opts = json!({
        "area": area,
        "operation": operation,
        "key": p_str(params, "key"),
        "value": params.get("value").cloned().unwrap_or(Value::Null),
        "prefix": p_str(params, "prefix"),
        "maxItems": budget_field(params, &["maxItems"], 100, 500),
        "maxChars": budget_field(params, &["maxChars"], 500, 5000),
        "cookiePath": p_str(params, "cookiePath").or_else(|| p_str(params, "path")),
        "domain": p_str(params, "domain"),
        "maxAge": params.get("maxAge").cloned().unwrap_or(Value::Null),
        "sameSite": p_str(params, "sameSite"),
        "secure": p_bool(params, "secure", false),
    });
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "storage",
        vec![opts],
        Duration::from_millis(8000),
    )
    .await?;
    out["action"] = json!("storage");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

fn normalize_selection_op(raw: &str) -> Result<String, String> {
    let op = raw.trim().to_ascii_lowercase();
    match op.as_str() {
        "" | "read" | "get" | "info" => Ok("read".to_string()),
        "select" | "range" => Ok("select".to_string()),
        "select_all" | "selectall" | "select-all" | "all" => Ok("select_all".to_string()),
        "clear" | "deselect" | "unselect" => Ok("clear".to_string()),
        "copy" => Ok("copy".to_string()),
        other => Err(format!(
            "selection 不支持的 operation: {other}（可选 read/select/select_all/clear/copy）"
        )),
    }
}

fn selection_range(params: &Value) -> Result<(Option<u64>, Option<u64>), String> {
    let read_bound = |key: &str| -> Result<Option<u64>, String> {
        match params.get(key) {
            None | Some(Value::Null) => Ok(None),
            Some(v) => {
                let n = v
                    .as_u64()
                    .or_else(|| v.as_i64().and_then(|n| u64::try_from(n).ok()))
                    .or_else(|| v.as_f64().map(|n| n.floor()).filter(|n| *n >= 0.0).map(|n| n as u64))
                    .or_else(|| v.as_str().and_then(|s| s.trim().parse::<u64>().ok()))
                    .ok_or_else(|| format!("selection 的 {key} 必须是非负整数"))?;
                if n > 10_000_000 {
                    return Err(format!("selection 的 {key} 超出允许范围"));
                }
                Ok(Some(n))
            }
        }
    };
    let start = read_bound("start")?;
    let end = read_bound("end")?;
    if let (Some(s), Some(e)) = (start, end) {
        if s > e {
            return Err("selection 的 start 不能大于 end".to_string());
        }
    }
    Ok((start, end))
}

async fn do_selection(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let raw_op = p_str(params, "operation").unwrap_or_else(|| "read".to_string());
    let op = match normalize_selection_op(&raw_op) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "selection",
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    let (start, end) = match selection_range(params) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "selection",
                "operation": op,
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    let mut opts = locator_from_params(params);
    let default_max = if op == "copy" {
        200_000u64
    } else if op == "read" {
        4_000u64
    } else {
        300u64
    };
    let max_chars = p_u64(params, "maxChars")
        .map(|n| n.clamp(20, 200_000))
        .unwrap_or(default_max);
    if let Some(obj) = opts.as_object_mut() {
        obj.insert("operation".to_string(), json!(op.as_str()));
        obj.insert("maxChars".to_string(), json!(max_chars));
        if let Some(s) = start {
            obj.insert("start".to_string(), json!(s));
        }
        if let Some(e) = end {
            obj.insert("end".to_string(), json!(e));
        }
    }
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "selection",
        vec![opts],
        Duration::from_millis(8000),
    )
    .await?;
    out["action"] = json!("selection");
    out["operation"] = json!(op.as_str());
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    if out.get("ok").and_then(Value::as_bool) != Some(true) || op != "copy" {
        return Ok(out);
    }
    if out.get("sensitive").and_then(Value::as_bool) == Some(true) {
        return Ok(json!({
            "ok": false,
            "action": "selection",
            "operation": "copy",
            "code": "PARAM_INVALID",
            "error": "选中区域位于密码或其他敏感输入框，AI 不复制敏感内容",
        }));
    }
    if out.get("truncated").and_then(Value::as_bool) == Some(true) {
        return Ok(json!({
            "ok": false,
            "action": "selection",
            "operation": "copy",
            "code": "PARAM_INVALID",
            "error": "选中的文字超过 200000 字符上限，未写入剪贴板",
        }));
    }
    let text = out
        .get("text")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    if text.is_empty() || out.get("collapsed").and_then(Value::as_bool) == Some(true) {
        return Ok(json!({
            "ok": false,
            "action": "selection",
            "operation": "copy",
            "code": "NOTHING_SELECTED",
            "error": "当前没有选中文字，无法复制",
        }));
    }
    if let Err(e) = crate::clipboard_set(text.clone(), Some("text".to_string())).await {
        return Ok(json!({
            "ok": false,
            "action": "selection",
            "operation": "copy",
            "code": "CLIPBOARD_UNAVAILABLE",
            "error": format!("写入系统剪贴板失败: {e}"),
        }));
    }
    let length = text.chars().count();
    if let Some(obj) = out.as_object_mut() {
        obj.remove("text");
        obj.remove("rects");
        obj.remove("anchor");
        obj.remove("target");
        obj.remove("selectedTarget");
        obj.insert("copied".to_string(), json!(true));
        obj.insert("length".to_string(), json!(length));
        obj.insert("operation".to_string(), json!("copy"));
    }
    Ok(out)
}

fn normalize_highlight_op(raw: &str) -> Result<String, String> {
    let op = raw.trim().to_ascii_lowercase();
    match op.as_str() {
        "" | "show" | "mark" | "add" | "draw" => Ok("show".to_string()),
        "list" | "marks" => Ok("list".to_string()),
        "clear" | "remove" | "hide" => Ok("clear".to_string()),
        other => Err(format!(
            "highlight 不支持的 operation: {other}（可选 show/list/clear）"
        )),
    }
}

fn parse_highlight_rect(params: &Value) -> Result<Option<Value>, String> {
    let raw = match params.get("rect") {
        None | Some(Value::Null) => return Ok(None),
        Some(v) => v,
    };
    let obj = raw
        .as_object()
        .ok_or_else(|| "highlight 的 rect 必须是 {x,y,w,h} 对象".to_string())?;
    let read_num = |keys: &[&str]| -> Option<f64> {
        keys.iter().find_map(|key| {
            obj.get(*key).and_then(|v| {
                v.as_f64()
                    .or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
            })
        })
    };
    let x = read_num(&["x"]).ok_or_else(|| "highlight 的 rect 缺少数字 x".to_string())?;
    let y = read_num(&["y"]).ok_or_else(|| "highlight 的 rect 缺少数字 y".to_string())?;
    let w = read_num(&["w", "width"]).ok_or_else(|| "highlight 的 rect 缺少数字 w".to_string())?;
    let h = read_num(&["h", "height"]).ok_or_else(|| "highlight 的 rect 缺少数字 h".to_string())?;
    if !x.is_finite() || !y.is_finite() || !w.is_finite() || !h.is_finite() || w <= 0.0 || h <= 0.0 {
        return Err("highlight 的 rect 需要合法的 x/y/w/h（w、h 必须大于 0）".to_string());
    }
    if x.abs() > 200_000.0 || y.abs() > 200_000.0 || w > 200_000.0 || h > 200_000.0 {
        return Err("highlight 的 rect 超出允许范围".to_string());
    }
    Ok(Some(json!({"x": x, "y": y, "w": w, "h": h})))
}

async fn do_highlight(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let raw_op = p_str(params, "operation").unwrap_or_else(|| "show".to_string());
    let op = match normalize_highlight_op(&raw_op) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "highlight",
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    let mut opts = locator_from_params(params);
    if op == "show" {
        let color = p_str(params, "color")
            .unwrap_or_else(|| "yellow".to_string())
            .trim()
            .to_ascii_lowercase();
        if !matches!(
            color.as_str(),
            "yellow" | "green" | "blue" | "red" | "purple" | "orange"
        ) {
            return Ok(json!({
                "ok": false,
                "action": "highlight",
                "operation": "show",
                "code": "PARAM_INVALID",
                "error": format!("highlight 的 color 不支持: {color}（可选 yellow/green/blue/red/purple/orange）"),
            }));
        }
        let rect = match parse_highlight_rect(params) {
            Ok(v) => v,
            Err(e) => {
                return Ok(json!({
                    "ok": false,
                    "action": "highlight",
                    "operation": "show",
                    "code": "PARAM_INVALID",
                    "error": e,
                }))
            }
        };
        let has_locator = locator_from_params(params)
            .as_object()
            .map(|o| !o.is_empty())
            .unwrap_or(false);
        if !has_locator && rect.is_none() {
            return Ok(json!({
                "ok": false,
                "action": "highlight",
                "operation": "show",
                "code": "PARAM_INVALID",
                "error": "highlight show 需要定位条件（ref/selector/xpath/textMatch/role/label 等）或 rect",
            }));
        }
        let padding = p_f64(params, "padding").unwrap_or(4.0).clamp(0.0, 40.0).floor() as u64;
        let mut duration = p_f64(params, "durationMs").unwrap_or(0.0);
        if !duration.is_finite() || duration < 0.0 {
            duration = 0.0;
        }
        let mut duration_ms = duration.min(60_000.0).floor() as u64;
        if duration_ms > 0 && duration_ms < 300 {
            duration_ms = 300;
        }
        let auto_scroll = p_bool(params, "autoScroll", !p_bool(params, "noScroll", false));
        let annotation = params
            .get("annotation")
            .and_then(Value::as_str)
            .unwrap_or("");
        if let Some(obj) = opts.as_object_mut() {
            obj.insert("operation".to_string(), json!("show"));
            obj.insert("color".to_string(), json!(color));
            obj.insert("annotation".to_string(), json!(annotation));
            obj.insert("padding".to_string(), json!(padding));
            obj.insert("durationMs".to_string(), json!(duration_ms));
            obj.insert("autoScroll".to_string(), json!(auto_scroll));
            if let Some(r) = rect {
                obj.insert("rect".to_string(), r);
            }
        }
    } else if let Some(obj) = opts.as_object_mut() {
        obj.insert("operation".to_string(), json!(op.as_str()));
        if let Some(id) = p_str(params, "id") {
            obj.insert("id".to_string(), json!(id));
        }
    }
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "highlight",
        vec![opts],
        Duration::from_millis(6000),
    )
    .await?;
    out["action"] = json!("highlight");
    out["operation"] = json!(op.as_str());
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

fn normalize_clipboard_op(raw: &str) -> Result<String, String> {
    let op = raw.trim().to_ascii_lowercase();
    match op.as_str() {
        "" | "read" | "get" | "paste" => Ok("read".to_string()),
        "write" | "set" | "copy" => Ok("write".to_string()),
        "clear" | "empty" | "reset" => Ok("clear".to_string()),
        other => Err(format!(
            "clipboard 不支持的 operation: {other}（可选 read/write/clear）"
        )),
    }
}

fn truncate_clipboard_text(raw: &str, max_chars: usize) -> (String, usize, bool) {
    let total = raw.chars().count();
    if total <= max_chars {
        return (raw.to_string(), total, false);
    }
    let mut out: String = raw.chars().take(max_chars.saturating_sub(1)).collect();
    out.push('…');
    (out, total, true)
}

async fn do_clipboard(params: &Value) -> Result<Value, String> {
    let default_op = if params.get("text").map(|v| !v.is_null()).unwrap_or(false) {
        "write"
    } else {
        "read"
    };
    let raw_op = p_str(params, "operation").unwrap_or_else(|| default_op.to_string());
    let op = match normalize_clipboard_op(&raw_op) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "clipboard",
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    if op == "write" {
        let raw = match params.get("text") {
            None | Some(Value::Null) => {
                return Ok(json!({
                    "ok": false,
                    "action": "clipboard",
                    "operation": "write",
                    "code": "PARAM_INVALID",
                    "error": "clipboard write 需要 text",
                }))
            }
            Some(v) => match v.as_str() {
                Some(s) => s,
                None => {
                    return Ok(json!({
                        "ok": false,
                        "action": "clipboard",
                        "operation": "write",
                        "code": "PARAM_INVALID",
                        "error": "clipboard write 的 text 必须是字符串",
                    }))
                }
            },
        };
        if raw.is_empty() {
            return Ok(json!({
                "ok": false,
                "action": "clipboard",
                "operation": "write",
                "code": "PARAM_INVALID",
                "error": "clipboard write 的 text 不能为空（清空剪贴板请用 operation=clear）",
            }));
        }
        if raw.contains('\0') {
            return Ok(json!({
                "ok": false,
                "action": "clipboard",
                "operation": "write",
                "code": "PARAM_INVALID",
                "error": "clipboard write 的 text 不能包含 NUL 字符",
            }));
        }
        let length = raw.chars().count();
        if length > 200_000 {
            return Ok(json!({
                "ok": false,
                "action": "clipboard",
                "operation": "write",
                "code": "PARAM_INVALID",
                "error": "clipboard write 的 text 超过 200000 字符上限",
            }));
        }
        if let Err(e) = crate::clipboard_set(raw.to_string(), Some("text".to_string())).await {
            return Ok(json!({
                "ok": false,
                "action": "clipboard",
                "operation": "write",
                "code": "CLIPBOARD_UNAVAILABLE",
                "error": format!("写入系统剪贴板失败: {e}"),
            }));
        }
        return Ok(json!({
            "ok": true,
            "action": "clipboard",
            "operation": "write",
            "written": true,
            "length": length,
        }));
    }
    if op == "clear" {
        if let Err(e) = crate::clipboard_set(String::new(), Some("text".to_string())).await {
            return Ok(json!({
                "ok": false,
                "action": "clipboard",
                "operation": "clear",
                "code": "CLIPBOARD_UNAVAILABLE",
                "error": format!("清空系统剪贴板失败: {e}"),
            }));
        }
        return Ok(json!({
            "ok": true,
            "action": "clipboard",
            "operation": "clear",
            "cleared": true,
        }));
    }
    if let Err(msg) = crate::require_computer_control() {
        return Ok(json!({
            "ok": false,
            "action": "clipboard",
            "operation": "read",
            "code": "COMPUTER_CONTROL_REQUIRED",
            "error": msg,
        }));
    }
    let max_chars = p_u64(params, "maxChars")
        .map(|n| n.clamp(100, 50_000) as usize)
        .unwrap_or(4000);
    match crate::read_clipboard(Some("text".to_string())).await {
        Ok(res) => {
            let (text, length, truncated) = truncate_clipboard_text(&res.clipboard, max_chars);
            Ok(json!({
                "ok": true,
                "action": "clipboard",
                "operation": "read",
                "text": text,
                "length": length,
                "truncated": truncated,
                "maxChars": max_chars,
            }))
        }
        Err(e) => Ok(json!({
            "ok": false,
            "action": "clipboard",
            "operation": "read",
            "code": "CLIPBOARD_UNAVAILABLE",
            "error": format!("读取系统剪贴板失败: {e}"),
        })),
    }
}

fn normalize_inspect_props(raw: Option<&Value>) -> Result<Vec<String>, String> {
    let Some(v) = raw else {
        return Ok(Vec::new());
    };
    if v.is_null() {
        return Ok(Vec::new());
    }
    let arr = v
        .as_array()
        .ok_or_else(|| "inspect 的 props 必须是 CSS 属性名数组（最多 40 个）".to_string())?;
    if arr.len() > 40 {
        return Err("inspect 的 props 最多 40 个属性".to_string());
    }
    let mut out: Vec<String> = Vec::new();
    for item in arr {
        let s = item
            .as_str()
            .ok_or_else(|| "inspect 的 props 只能包含字符串".to_string())?
            .trim();
        if s.is_empty() {
            continue;
        }
        if s.len() > 40 {
            return Err("inspect 的 CSS 属性名过长（最多 40 字符）".to_string());
        }
        let mut normalized = String::new();
        for (idx, ch) in s.chars().enumerate() {
            if ch.is_ascii_uppercase() {
                if idx > 0 && !normalized.ends_with('-') {
                    normalized.push('-');
                }
                normalized.push(ch.to_ascii_lowercase());
            } else if ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == '-' {
                normalized.push(ch);
            } else {
                return Err("inspect 的 props 含非法字符，只允许 CSS 属性名（如 color、font-size、background-color）".to_string());
            }
        }
        let valid = if let Some(rest) = normalized.strip_prefix("--") {
            !rest.is_empty() && rest.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        } else {
            normalized
                .chars()
                .next()
                .map(|c| c.is_ascii_lowercase())
                .unwrap_or(false)
                && !normalized.ends_with('-')
        };
        if !valid {
            return Err("inspect 的 props 含非法 CSS 属性名".to_string());
        }
        if !out.contains(&normalized) {
            out.push(normalized);
        }
    }
    Ok(out)
}

async fn do_inspect(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let mut opts = require_locator(params, "inspect")?;
    let props = match normalize_inspect_props(params.get("props")) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "inspect",
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    let ancestors = p_u64(params, "ancestors").unwrap_or(4).min(12);
    if let Some(obj) = opts.as_object_mut() {
        if !props.is_empty() {
            obj.insert("props".to_string(), json!(props));
        }
        obj.insert("ancestors".to_string(), json!(ancestors));
        obj.insert("autoScroll".to_string(), json!(p_bool(params, "autoScroll", true)));
        obj.insert(
            "includeHitTest".to_string(),
            json!(p_bool(params, "includeHitTest", true)),
        );
    }
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "inspectStyle",
        vec![opts],
        Duration::from_millis(8000),
    )
    .await?;
    out["action"] = json!("inspect");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

fn normalize_audit_categories(raw: Option<&Value>) -> Result<Vec<String>, String> {
    const KNOWN: [&str; 3] = ["a11y", "seo", "performance"];
    let default_list = || KNOWN.iter().map(|s| s.to_string()).collect::<Vec<String>>();
    let Some(v) = raw else {
        return Ok(default_list());
    };
    if v.is_null() {
        return Ok(default_list());
    }
    let raw_items: Vec<String> = match v {
        Value::Array(arr) => {
            let mut items = Vec::new();
            for item in arr {
                let s = item
                    .as_str()
                    .ok_or_else(|| "audit 的 categories 只能包含字符串".to_string())?;
                items.push(s.to_string());
            }
            items
        }
        Value::String(s) => s.split(',').map(|x| x.to_string()).collect(),
        _ => return Err("audit 的 categories 支持数组或逗号分隔字符串，可选 a11y / seo / performance".to_string()),
    };
    let mut out: Vec<String> = Vec::new();
    for raw in raw_items {
        let s = raw.trim().to_ascii_lowercase();
        if s.is_empty() {
            continue;
        }
        if !KNOWN.contains(&s.as_str()) {
            return Err(format!(
                "audit 的 categories 不支持 {}；可用 a11y / seo / performance",
                s
            ));
        }
        if !out.contains(&s) {
            out.push(s);
        }
    }
    if out.is_empty() {
        return Ok(default_list());
    }
    Ok(out)
}

async fn do_audit(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let categories = match normalize_audit_categories(params.get("categories")) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "audit",
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    let max_examples = p_u64(params, "maxExamples").unwrap_or(2).min(5);
    let args = json!({
        "categories": categories,
        "includePassed": p_bool(params, "includePassed", false),
        "maxExamples": max_examples,
    });
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "auditPage",
        vec![args],
        Duration::from_millis(12000),
    )
    .await?;
    out["action"] = json!("audit");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

fn normalize_download_wait_state(params: &Value) -> Result<String, String> {
    let raw = p_str(params, "state")
        .unwrap_or_else(|| "complete".to_string())
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "complete" | "completed" | "done" => Ok("completed".to_string()),
        "started" | "exists" | "any" => Ok("started".to_string()),
        "finished" | "end" | "ended" => Ok("finished".to_string()),
        other => Err(format!(
            "wait_for_download 的 state 不支持 {other}；可用 complete / started / finished"
        )),
    }
}

fn download_wait_matches(
    item: &Value,
    id: Option<&str>,
    file_name: Option<&str>,
    url: Option<&str>,
    path: Option<&str>,
) -> bool {
    if let Some(id) = id {
        if item.get("id").and_then(Value::as_str) != Some(id) {
            return false;
        }
    }
    if let Some(needle) = file_name {
        let value = item
            .get("fileName")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_lowercase();
        if !value.contains(&needle.to_lowercase()) {
            return false;
        }
    }
    if let Some(needle) = url {
        let value = item
            .get("url")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_lowercase();
        if !value.contains(&needle.to_lowercase()) {
            return false;
        }
    }
    if let Some(needle) = path {
        let value = item
            .get("path")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_lowercase();
        if !value.contains(&needle.to_lowercase()) {
            return false;
        }
    }
    true
}

/// 从下载任务 id（`{tab_id}-{毫秒时间戳}-{序号}`）解析创建时间。
fn download_created_ms(item: &Value) -> Option<u64> {
    item.get("id")
        .and_then(Value::as_str)
        .and_then(|id| id.split('-').nth(1))
        .and_then(|part| part.parse::<u64>().ok())
}

/// 无匹配条件等待时，只接受 recent_after_ms 之后创建的任务，过滤掉历史记录。
fn download_recent_enough(item: &Value, recent_after_ms: u64) -> bool {
    download_created_ms(item)
        .map(|ms| ms >= recent_after_ms)
        .unwrap_or(false)
}

/// 独立窗每个 webview 最近一次应用的页面环境模拟状态（仅内存，不持久化）。
/// 与停靠浏览器各自独立按 webview label 存放，避免两套 tab id 编号串号。
static STANDALONE_EMULATION: OnceLock<Mutex<HashMap<String, dock::DockEmulationState>>> =
    OnceLock::new();

fn standalone_emulation_store() -> &'static Mutex<HashMap<String, dock::DockEmulationState>> {
    STANDALONE_EMULATION.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 独立窗标签关闭/会话复位时清掉对应 webview 的页面环境模拟记录。
pub(crate) fn forget_standalone_emulation(label: &str) {
    if let Some(store) = STANDALONE_EMULATION.get() {
        store
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(label);
    }
}

/// 独立窗会话整体复位（关窗/降级关窗）时清空所有页面环境模拟记录。
pub(crate) fn clear_standalone_emulation() {
    if let Some(store) = STANDALONE_EMULATION.get() {
        store.lock().unwrap_or_else(|e| e.into_inner()).clear();
    }
}

/// 独立窗形态的 `emulate`：参数校验与 CDP 下发全部复用停靠浏览器的
/// `emulation_*` / `apply_emulation_fields`，只是把状态记在独立窗自己的表里，
/// 不依赖停靠容器基线（独立窗没有多身份容器配置）。
async fn do_emulate_standalone(app: &AppHandle, params: &Value) -> Result<Value, String> {
    #[cfg(target_os = "windows")]
    {
        let obj = params
            .as_object()
            .ok_or_else(|| "emulate 参数必须是对象".to_string())?;
        let wv = active_webview(app).ok_or_else(|| "内置浏览器没有活动标签".to_string())?;
        let key = wv.label().to_string();
        let tab_id = key
            .strip_prefix("browser-tab-")
            .and_then(|s| s.parse::<u64>().ok());
        let op_raw = obj
            .get("operation")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_ascii_lowercase())
            .unwrap_or_default();
        let reset_flag = obj.get("reset").and_then(Value::as_bool).unwrap_or(false);
        let has_fields = [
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
        .any(|k| obj.contains_key(*k));
        if reset_flag && has_fields {
            return Err(
                "emulate 的 reset=true 不能同时携带模拟参数；只清视口可用 viewport:null".to_string(),
            );
        }
        if reset_flag && matches!(op_raw.as_str(), "set" | "apply") {
            return Err("emulate 的 reset=true 不能与 operation=set 同时使用".to_string());
        }
        let operation = match op_raw.as_str() {
            "" => {
                if reset_flag {
                    "reset"
                } else if has_fields {
                    "set"
                } else {
                    "get"
                }
            }
            "reset" | "clear" => {
                if has_fields {
                    return Err("emulate reset 不能同时携带模拟参数".to_string());
                }
                "reset"
            }
            "get" | "status" | "state" => {
                if has_fields {
                    return Err("emulate get 不接收模拟参数".to_string());
                }
                "get"
            }
            "set" | "apply" => "set",
            other => {
                return Err(format!(
                    "emulate 不支持 operation={other}；可用 get / set / reset"
                ));
            }
        };
        let prev = standalone_emulation_store()
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .get(&key)
            .cloned()
            .unwrap_or_default();

        if operation == "get" {
            return Ok(json!({
                "ok": true,
                "action": "emulate",
                "operation": "get",
                "tabId": tab_id,
                "emulation": prev,
                "applied": [],
            }));
        }

        if operation == "reset" {
            let next = dock::DockEmulationState::default();
            dock::apply_emulation_fields(&wv, &next, true, true, true, true, true).await?;
            standalone_emulation_store()
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .remove(&key);
            log::info!("[embedded-browser-agent] 已重置独立窗页面环境模拟");
            return Ok(json!({
                "ok": true,
                "action": "emulate",
                "operation": "reset",
                "tabId": tab_id,
                "reset": true,
                "emulation": next,
                "applied": ["viewport", "colorScheme", "reducedMotion", "forcedColors", "prefersContrast", "timezone", "locale", "geolocation"],
            }));
        }

        let mut next = prev.clone();
        let mut applied: Vec<&'static str> = Vec::new();
        let viewport_given = obj.contains_key("viewport");
        if viewport_given {
            let raw = &obj["viewport"];
            if raw.is_null() {
                next.viewport = None;
            } else {
                next.viewport = Some(dock::emulation_viewport(raw)?);
            }
            applied.push("viewport");
        }
        let color_given = obj.contains_key("colorScheme");
        if color_given {
            next.color_scheme = dock::emulation_color_scheme(&obj["colorScheme"])?;
            applied.push("colorScheme");
        }
        let motion_given = obj.contains_key("reducedMotion");
        if motion_given {
            next.reduced_motion = dock::emulation_reduced_motion(&obj["reducedMotion"])?;
            applied.push("reducedMotion");
        }
        let forced_given = obj.contains_key("forcedColors");
        if forced_given {
            next.forced_colors = dock::emulation_forced_colors(&obj["forcedColors"])?;
            applied.push("forcedColors");
        }
        let contrast_given = obj.contains_key("prefersContrast");
        if contrast_given {
            next.prefers_contrast = dock::emulation_prefers_contrast(&obj["prefersContrast"])?;
            applied.push("prefersContrast");
        }
        let tz_given = obj.contains_key("timezone");
        if tz_given {
            next.timezone = dock::emulation_timezone(&obj["timezone"])?;
            applied.push("timezone");
        }
        let locale_given = obj.contains_key("locale");
        if locale_given {
            next.locale = dock::emulation_locale(&obj["locale"])?;
            applied.push("locale");
        }
        let geo_given = obj.contains_key("geolocation");
        if geo_given {
            next.geolocation = dock::emulation_geolocation(&obj["geolocation"])?;
            applied.push("geolocation");
        }
        if applied.is_empty() {
            return Err("emulate set 至少需要 viewport / colorScheme / reducedMotion / forcedColors / prefersContrast / timezone / locale / geolocation 之一".to_string());
        }
        let media_changed = color_given || motion_given || forced_given || contrast_given;
        if let Err(err) = dock::apply_emulation_fields(
            &wv,
            &next,
            viewport_given,
            media_changed,
            tz_given,
            locale_given,
            geo_given,
        )
        .await
        {
            let _ = dock::apply_emulation_fields(&wv, &prev, true, true, true, true, true).await;
            return Err(format!("页面环境模拟失败: {err}"));
        }
        {
            let mut store = standalone_emulation_store()
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            if next == dock::DockEmulationState::default() {
                store.remove(&key);
            } else {
                store.insert(key, next.clone());
            }
        }
        log::info!(
            "[embedded-browser-agent] 独立窗页面环境模拟 applied={:?}",
            applied
        );
        Ok(json!({
            "ok": true,
            "action": "emulate",
            "operation": "set",
            "tabId": tab_id,
            "emulation": next,
            "applied": applied,
        }))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, params);
        Err("设备与环境模拟仅支持 Windows（WebView2）".to_string())
    }
}

async fn do_wait_for_download(
    app: &AppHandle,
    dock_tabs: bool,
    params: &Value,
) -> Result<Value, String> {
    let _ = dock_tabs;
    let id = p_str(params, "id");
    let file_name = p_str(params, "fileNameContains")
        .or_else(|| p_str(params, "filenameContains"))
        .or_else(|| p_str(params, "fileContains"));
    let url = p_str(params, "urlContains");
    let path = p_str(params, "pathContains");
    // 没传任何匹配条件时，只匹配最近 2 分钟内创建的任务：
    // 下载记录跨重启保留，若不排除更早的历史任务，页面里旧的已完成项会让
    // wait_for_download 瞬间返回旧下载（例如刚点完下载却拿到昨天的文件）；
    // 同时保留 2 分钟窗口，兼容“点击下载后很快完成、调用等待时任务已落盘”的竞态。
    let match_any_new = id.is_none() && file_name.is_none() && url.is_none() && path.is_none();
    let recent_after_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
        .saturating_sub(120_000);
    let target_state = match normalize_download_wait_state(params) {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "action": "wait_for_download",
                "code": "PARAM_INVALID",
                "error": e,
            }))
        }
    };
    let timeout_ms = p_u64(params, "timeoutMs")
        .or_else(|| p_u64(params, "timeout"))
        .unwrap_or(15_000)
        .clamp(500, 120_000);
    let interval_ms = p_u64(params, "intervalMs").unwrap_or(120).clamp(60, 2_000);
    let started = std::time::Instant::now();
    loop {
        let snap = dock::embedded_browser_dock_downloads(app.clone()).await;
        let list = snap
            .get("downloads")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        // 下载列表按新→旧存放（新任务插在头部），因此用 find 取最新匹配项；
        // 无匹配条件时忽略 2 分钟前的历史记录。
        let found = list
            .iter()
            .find(|item| {
                if match_any_new && !download_recent_enough(item, recent_after_ms) {
                    return false;
                }
                download_wait_matches(
                    item,
                    id.as_deref(),
                    file_name.as_deref(),
                    url.as_deref(),
                    path.as_deref(),
                )
            })
            .cloned();
        if let Some(item) = found {
            let state = item.get("state").and_then(Value::as_str).unwrap_or("");
            let paused = item.get("paused").and_then(Value::as_bool).unwrap_or(false);
            let done = match target_state.as_str() {
                "started" => true,
                "finished" => state != "progress",
                _ => state == "completed",
            };
            if done {
                let mut download = item.clone();
                if let Some(obj) = download.as_object_mut() {
                    let file_path = obj.get("path").and_then(Value::as_str).unwrap_or("").to_string();
                    let meta = std::fs::metadata(&file_path).ok();
                    obj.insert(
                        "fileExists".to_string(),
                        json!(meta.as_ref().map(|m| m.is_file()).unwrap_or(false)),
                    );
                    if let Some(m) = &meta {
                        obj.insert("fileSize".to_string(), json!(m.len()));
                    }
                }
                return Ok(json!({
                    "ok": true,
                    "action": "wait_for_download",
                    "state": state,
                    "download": download,
                    "matchedBy": {
                        "id": id,
                        "fileNameContains": file_name,
                        "urlContains": url,
                        "pathContains": path,
                        "any": match_any_new,
                    },
                    "elapsedMs": started.elapsed().as_millis() as u64,
                }));
            }
            if state == "interrupted" && !paused {
                return Ok(json!({
                    "ok": false,
                    "action": "wait_for_download",
                    "code": "DOWNLOAD_INTERRUPTED",
                    "error": "下载中断，未能完成",
                    "state": state,
                    "download": item,
                    "elapsedMs": started.elapsed().as_millis() as u64,
                }));
            }
        }
        let elapsed = started.elapsed().as_millis() as u64;
        if elapsed >= timeout_ms {
            let what = match target_state.as_str() {
                "started" => "下载开始",
                "finished" => "下载结束",
                _ => "下载完成",
            };
            return Ok(json!({
                "ok": false,
                "action": "wait_for_download",
                "code": "WAIT_TIMEOUT",
                "error": format!("等待{what}超时（{timeout_ms} 毫秒）"),
                "timeoutMs": timeout_ms,
                "elapsedMs": elapsed,
            }));
        }
        let sleep_ms = interval_ms.min(timeout_ms.saturating_sub(elapsed).max(1));
        tauri::async_runtime::spawn_blocking(move || {
            std::thread::sleep(Duration::from_millis(sleep_ms))
        })
        .await
        .map_err(|e| format!("等待下载轮询失败: {e}"))?;
    }
}

fn library_matches_query(query: &str, title: &str, url: &str) -> bool {
    query.is_empty()
        || title.to_lowercase().contains(query)
        || url.to_lowercase().contains(query)
}

fn library_collection(params: &Value) -> Result<String, String> {
    let raw = p_str(params, "collection")
        .unwrap_or_else(|| "bookmarks".to_string())
        .trim()
        .to_ascii_lowercase();
    match raw.as_str() {
        "bookmark" | "bookmarks" | "favorite" | "favorites" => Ok("bookmarks".to_string()),
        "history" | "browsing_history" | "browsing-history" => Ok("history".to_string()),
        other => Err(format!(
            "library collection 不支持: {other}（可选 bookmarks/history）"
        )),
    }
}

async fn do_library(app: &AppHandle, _dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let collection = library_collection(params)?;
    let operation = p_str(params, "operation")
        .unwrap_or_else(|| "list".to_string())
        .trim()
        .to_ascii_lowercase();
    let query = p_str(params, "query")
        .or_else(|| p_str(params, "q"))
        .unwrap_or_default()
        .trim()
        .to_lowercase();
    let limit = p_u64(params, "limit").unwrap_or(100).clamp(1, 500) as usize;
    if collection == "bookmarks" {
        match operation.as_str() {
            "list" | "search" => {
                let data = browser_bookmarks::embedded_browser_data(app.clone())?;
                let filtered: Vec<&browser_bookmarks::Bookmark> = data
                    .bookmarks
                    .iter()
                    .filter(|b| library_matches_query(&query, &b.title, &b.url))
                    .collect();
                let total = filtered.len();
                let items: Vec<Value> = filtered
                    .into_iter()
                    .take(limit)
                    .map(|b| {
                        json!({
                            "id": b.id,
                            "url": b.url,
                            "title": b.title,
                            "createdAt": b.created_at,
                        })
                    })
                    .collect();
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "bookmarks",
                    "operation": "list",
                    "query": query,
                    "total": total,
                    "count": items.len(),
                    "truncated": total > items.len(),
                    "items": items,
                }))
            }
            "add" => {
                let url = p_str(params, "url").ok_or_else(|| "library add 需要 url".to_string())?;
                let title = p_str(params, "title");
                let bookmark = browser_bookmarks::embedded_browser_add_bookmark(app.clone(), url, title)?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "bookmarks",
                    "operation": "add",
                    "bookmark": bookmark,
                }))
            }
            "update" => {
                let id = p_str(params, "id").ok_or_else(|| "library update 需要 id".to_string())?;
                let title = p_str(params, "title").ok_or_else(|| "library update 需要 title".to_string())?;
                let url = p_str(params, "url");
                let bookmark = browser_bookmarks::embedded_browser_update_bookmark(app.clone(), id, title, url)?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "bookmarks",
                    "operation": "update",
                    "bookmark": bookmark,
                }))
            }
            "remove" | "delete" => {
                let id = p_str(params, "id").ok_or_else(|| "library remove 需要 id".to_string())?;
                browser_bookmarks::embedded_browser_delete_bookmark(app.clone(), id.clone())?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "bookmarks",
                    "operation": "remove",
                    "removed": true,
                    "id": id,
                }))
            }
            "import" => {
                let path = p_str(params, "path").ok_or_else(|| "library import 需要 path（书签 HTML 文件）".to_string())?;
                let summary = browser_bookmarks::embedded_browser_import_bookmarks_html(app.clone(), path.clone())?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "bookmarks",
                    "operation": "import",
                    "path": path,
                    "summary": serde_json::to_value(summary).unwrap_or(Value::Null),
                }))
            }
            "export" => {
                let path = p_str(params, "path").ok_or_else(|| "library export 需要 path（书签 HTML 导出路径）".to_string())?;
                let count = browser_bookmarks::embedded_browser_export_bookmarks_html(app.clone(), path.clone())?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "bookmarks",
                    "operation": "export",
                    "path": path,
                    "count": count,
                }))
            }
            other => Err(format!(
                "library bookmarks 不支持的 operation: {other}（可选 list/search/add/update/remove/import/export）"
            )),
        }
    } else {
        match operation.as_str() {
            "list" | "search" => {
                let data = browser_bookmarks::embedded_browser_data(app.clone())?;
                let filtered: Vec<&browser_bookmarks::HistoryEntry> = data
                    .history
                    .iter()
                    .filter(|h| library_matches_query(&query, &h.title, &h.url))
                    .collect();
                let total = filtered.len();
                let items: Vec<Value> = filtered
                    .into_iter()
                    .take(limit)
                    .map(|h| {
                        json!({
                            "url": h.url,
                            "title": h.title,
                            "visitedAt": h.visited_at,
                        })
                    })
                    .collect();
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "history",
                    "operation": "list",
                    "query": query,
                    "total": total,
                    "count": items.len(),
                    "truncated": total > items.len(),
                    "items": items,
                }))
            }
            "delete" | "remove" => {
                let url = p_str(params, "url").ok_or_else(|| "library history delete 需要 url".to_string())?;
                browser_bookmarks::embedded_browser_delete_history(app.clone(), url.clone())?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "history",
                    "operation": "delete",
                    "deleted": true,
                    "url": url,
                }))
            }
            "clear" => {
                browser_bookmarks::embedded_browser_clear_history(app.clone())?;
                Ok(json!({
                    "ok": true,
                    "action": "library",
                    "collection": "history",
                    "operation": "clear",
                    "cleared": true,
                }))
            }
            other => Err(format!(
                "library history 不支持的 operation: {other}（可选 list/search/delete/clear）"
            )),
        }
    }
}

fn request_rule_json(rule: &crate::browser_adblock::RequestRule, hits: u64) -> Value {
    let body_preview: String = rule.body.chars().take(160).collect();
    json!({
        "id": rule.id,
        "pattern": rule.pattern,
        "action": rule.action,
        "note": rule.note,
        "createdAt": rule.created_at,
        "hits": hits,
        "status": rule.status,
        "headers": rule.headers,
        "contentType": rule.content_type,
        "bodyPreview": body_preview,
        "bodyLength": rule.body.len(),
        "redirectTo": rule.redirect_to,
        "requestHeaders": rule.request_headers,
        "removeRequestHeaders": rule.remove_request_headers,
    })
}

fn request_rules_state(operation: &str) -> Value {
    let rules: Vec<Value> = crate::browser_adblock::rules_snapshot()
        .into_iter()
        .map(|r| {
            let hits = crate::browser_adblock::rule_hits(&r.id);
            request_rule_json(&r, hits)
        })
        .collect();
    json!({
        "ok": true,
        "action": "request_rules",
        "operation": operation,
        "count": rules.len(),
        "rules": rules,
        "stats": crate::browser_adblock::stats_snapshot(),
        "builtinBlockAds": crate::browser_settings::current().block_ads,
    })
}

fn param_string_map(params: &Value, keys: &[&str]) -> BTreeMap<String, String> {
    let mut out = BTreeMap::new();
    for key in keys {
        if let Some(Value::Object(map)) = params.get(*key) {
            for (k, v) in map {
                if let Some(s) = v.as_str() {
                    out.insert(k.clone(), s.to_string());
                } else if v.is_number() || v.is_boolean() {
                    out.insert(k.clone(), v.to_string());
                }
            }
            break;
        }
    }
    out
}

fn param_string_list(params: &Value, keys: &[&str]) -> Vec<String> {
    for key in keys {
        if let Some(Value::Array(arr)) = params.get(*key) {
            return arr
                .iter()
                .filter_map(Value::as_str)
                .map(str::to_string)
                .collect();
        }
        if let Some(s) = params.get(*key).and_then(Value::as_str) {
            if !s.trim().is_empty() {
                return s.split(',').map(|x| x.trim().to_string()).filter(|x| !x.is_empty()).collect();
            }
        }
    }
    Vec::new()
}

fn do_request_rules(params: &Value) -> Result<Value, String> {
    let operation = p_str(params, "operation")
        .unwrap_or_else(|| "list".to_string())
        .trim()
        .to_ascii_lowercase();
    match operation.as_str() {
        "list" => Ok(request_rules_state("list")),
        "add" => {
            let pattern = p_str(params, "pattern")
                .ok_or_else(|| "request_rules add 需要 pattern（URL 子串或含 * ? 的通配模式）".to_string())?;
            let rule_action = p_str(params, "ruleAction")
                .or_else(|| p_str(params, "rule_action"))
                .or_else(|| p_str(params, "effect"))
                .ok_or_else(|| {
                    "request_rules add 需要 ruleAction（allow=放行可改请求头 / block=拦截 / mock=本地模拟响应 / redirect=重定向）".to_string()
                })?;
            let note = p_str(params, "note").unwrap_or_default();
            let status = p_u64(params, "status").map(|n| n as u16);
            let body = p_str(params, "body").unwrap_or_default();
            let content_type = p_str(params, "contentType")
                .or_else(|| p_str(params, "content_type"))
                .unwrap_or_default();
            let redirect_to = p_str(params, "redirectTo")
                .or_else(|| p_str(params, "redirect_to"))
                .or_else(|| p_str(params, "location"))
                .unwrap_or_default();
            let opts = crate::browser_adblock::RuleOptions {
                status,
                headers: param_string_map(params, &["headers", "responseHeaders"]),
                body,
                content_type,
                redirect_to,
                request_headers: param_string_map(params, &["requestHeaders", "request_headers"]),
                remove_request_headers: param_string_list(
                    params,
                    &["removeRequestHeaders", "remove_request_headers"],
                ),
            };
            let rule = crate::browser_adblock::add_rule_with(&pattern, &rule_action, &note, opts)?;
            let mut out = request_rules_state("add");
            out["rule"] = request_rule_json(&rule, 0);
            Ok(out)
        }
        "remove" | "delete" => {
            let id = p_str(params, "id").ok_or_else(|| "request_rules remove 需要 id".to_string())?;
            let removed = crate::browser_adblock::remove_rule(&id)?
                .ok_or_else(|| format!("未找到请求规则: {id}"))?;
            let mut out = request_rules_state("remove");
            out["removed"] = request_rule_json(&removed, 0);
            Ok(out)
        }
        "clear" => {
            let cleared = crate::browser_adblock::clear_rules()?;
            let mut out = request_rules_state("clear");
            out["cleared"] = json!(cleared);
            Ok(out)
        }
        other => Err(format!(
            "request_rules 不支持的 operation: {other}（可选 list/add/remove/clear）"
        )),
    }
}

fn merged_field_params(base: &Value, field: &Value) -> Value {
    let mut out = serde_json::Map::new();
    if let Some(obj) = base.as_object() {
        for key in [
            "frameId",
            "force",
            "useCdp",
            "synthetic",
            "modifiers",
            "ctrl",
            "shift",
            "alt",
            "meta",
            "button",
            "clickCount",
        ] {
            if let Some(v) = obj.get(key) {
                if !v.is_null() {
                    out.insert(key.to_string(), v.clone());
                }
            }
        }
    }
    if let Some(obj) = field.as_object() {
        for (key, v) in obj {
            if !v.is_null() {
                out.insert(key.clone(), v.clone());
            }
        }
    }
    Value::Object(out)
}

fn resolve_fill_action(field: &Value) -> Result<String, String> {
    let explicit = field
        .get("action")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    if !explicit.is_empty() {
        return match explicit.as_str() {
            "type" | "input" | "fill" | "text" | "clear" => Ok(if explicit == "clear" {
                "clear".to_string()
            } else {
                "type".to_string()
            }),
            "select" | "select_option" => Ok("select".to_string()),
            "check" | "uncheck" | "click" => Ok(explicit),
            other => Err(format!(
                "fill_form 不支持字段动作: {other}（可选 type/clear/select/check/uncheck/click）"
            )),
        };
    }
    if let Some(flag) = field.get("checked").and_then(Value::as_bool) {
        return Ok(if flag { "check" } else { "uncheck" }.to_string());
    }
    if field.get("optionLabel").is_some()
        || field.get("values").is_some()
        || field.get("optionIndex").is_some()
    {
        return Ok("select".to_string());
    }
    Ok("type".to_string())
}

fn compact_fill_result(action: &str, mut value: Value) -> Value {
    let mut out = serde_json::Map::new();
    out.insert("action".to_string(), json!(action));
    let ok = value.get("ok").and_then(Value::as_bool).unwrap_or(false);
    out.insert("ok".to_string(), json!(ok));
    if let Some(obj) = value.as_object_mut() {
        for key in [
            "method",
            "code",
            "error",
            "value",
            "checked",
            "changed",
            "selected",
            "label",
            "ref",
            "selector",
            "x",
            "y",
            "frameId",
            "frameUrl",
            "sensitive",
            "meta",
        ] {
            if let Some(v) = obj.get(key) {
                if !v.is_null() {
                    out.insert(key.to_string(), v.clone());
                }
            }
        }
    }
    Value::Object(out)
}

fn fill_field_failure(action: &str, code: &str, error: impl Into<String>) -> Value {
    json!({
        "action": action,
        "ok": false,
        "code": code,
        "error": error.into(),
    })
}

async fn run_fill_field(
    app: &AppHandle,
    dock_tabs: bool,
    sub: &Value,
    action: &str,
) -> Result<Value, String> {
    match action {
        "type" | "clear" => {
            let obj = sub.as_object().cloned().unwrap_or_default();
            let mut next = obj;
            if action == "clear" {
                next.insert("text".to_string(), json!(""));
                next.insert("clear".to_string(), json!(true));
            } else if next.get("text").and_then(Value::as_str).is_none() {
                let val = next
                    .get("value")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_string();
                next.insert("text".to_string(), json!(val));
            }
            let params = Value::Object(next);
            let loc = require_locator(&params, "fill_form")?;
            let _ = loc;
            let out = do_type(app, dock_tabs, &params).await?;
            Ok(compact_fill_result("type", out))
        }
        "select" => {
            let mut next = sub.as_object().cloned().unwrap_or_default();
            if !next.contains_key("index") {
                if let Some(idx) = next.remove("optionIndex") {
                    next.insert("index".to_string(), idx);
                }
            }
            let params = Value::Object(next);
            let _ = require_locator(&params, "fill_form")?;
            let out = do_select_option(app, dock_tabs, &params).await?;
            Ok(compact_fill_result("select", out))
        }
        "click" => {
            let _ = require_locator(sub, "fill_form")?;
            let out = do_click(app, dock_tabs, sub).await?;
            Ok(compact_fill_result("click", out))
        }
        "check" | "uncheck" => {
            let loc = require_locator(sub, "fill_form")?;
            let (probe, _, _) = agent_tools::call_tool_for(
                app,
                dock_tabs,
                sub,
                "readInput",
                vec![loc],
                Duration::from_millis(8000),
            )
            .await?;
            if probe.get("ok").and_then(Value::as_bool) != Some(true) {
                let code = probe
                    .get("code")
                    .and_then(Value::as_str)
                    .unwrap_or("ELEMENT_NOT_FOUND");
                let err = probe
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("目标元素读取失败");
                return Ok(fill_field_failure(action, code, err));
            }
            if probe.get("checkable").and_then(Value::as_bool) != Some(true) {
                return Ok(fill_field_failure(
                    action,
                    "NOT_CHECKABLE",
                    "目标不是复选框或单选框，不能用 check/uncheck",
                ));
            }
            let desired = action == "check";
            let current = probe.get("checked").and_then(Value::as_bool).unwrap_or(false);
            let input_type = probe
                .get("inputType")
                .and_then(Value::as_str)
                .unwrap_or("checkbox");
            if current == desired {
                return Ok(json!({
                    "action": action,
                    "ok": true,
                    "method": "noop",
                    "changed": false,
                    "checked": current,
                    "value": probe.get("value").cloned().unwrap_or(Value::Null),
                    "meta": probe.get("meta").cloned().unwrap_or(Value::Null),
                }));
            }
            if input_type == "radio" && !desired {
                return Ok(fill_field_failure(
                    action,
                    "CANNOT_UNCHECK_RADIO",
                    "单选框不能直接取消勾选，请选中同组其他选项",
                ));
            }
            let mut click_out = do_click(app, dock_tabs, sub).await?;
            if let Some(obj) = click_out.as_object_mut() {
                obj.insert("action".to_string(), json!(action));
                obj.insert("changed".to_string(), json!(true));
                obj.insert("checked".to_string(), json!(desired));
            }
            Ok(compact_fill_result(action, click_out))
        }
        other => Ok(fill_field_failure(
            other,
            "PARAM_INVALID",
            format!("fill_form 不支持的字段动作: {other}"),
        )),
    }
}

async fn do_fill_form(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let fields = params
        .get("fields")
        .and_then(Value::as_array)
        .cloned()
        .ok_or_else(|| {
            "fill_form 需要 fields 数组（每项含定位条件及 value/text/action、checked 等）".to_string()
        })?;
    if fields.is_empty() {
        return Err("fill_form 的 fields 不能为空".to_string());
    }
    if fields.len() > 50 {
        return Err("fill_form 一次最多填写 50 个字段".to_string());
    }
    let dry_run = p_bool(params, "dryRun", false);
    let stop_on_error = p_bool(params, "stopOnError", true);
    let mut results: Vec<Value> = Vec::new();
    let mut succeeded = 0usize;
    let mut failed = 0usize;
    let mut stopped = false;
    let mut first_error: Option<String> = None;

    for (idx, field) in fields.iter().enumerate() {
        let sub = merged_field_params(params, field);
        let action = match resolve_fill_action(field) {
            Ok(a) => a,
            Err(e) => {
                failed += 1;
                if first_error.is_none() {
                    first_error = Some(format!("第 {} 个字段: {e}", idx + 1));
                }
                let mut entry = fill_field_failure("unknown", "PARAM_INVALID", e);
                if let Some(obj) = entry.as_object_mut() {
                    obj.insert("index".to_string(), json!(idx));
                }
                results.push(entry);
                if stop_on_error {
                    stopped = true;
                    break;
                }
                continue;
            }
        };
        let mut entry = if dry_run {
            let probe = match require_locator(&sub, "fill_form") {
                Ok(loc) => {
                    agent_tools::call_tool_for(
                        app,
                        dock_tabs,
                        &sub,
                        "readInput",
                        vec![loc],
                        Duration::from_millis(8000),
                    )
                    .await
                    .map(|(v, _, _)| v)
                }
                Err(e) => Err(e),
            };
            match probe {
                Ok(v) => {
                    let ok = v.get("ok").and_then(Value::as_bool).unwrap_or(false);
                    if ok {
                        let mut dry = serde_json::Map::new();
                        dry.insert("action".to_string(), json!(action));
                        dry.insert("ok".to_string(), json!(true));
                        dry.insert("dryRun".to_string(), json!(true));
                        for key in [
                            "editable",
                            "inputType",
                            "checkable",
                            "fileInput",
                            "checked",
                            "disabled",
                            "value",
                            "sensitive",
                            "meta",
                        ] {
                            if let Some(x) = v.get(key) {
                                if !x.is_null() {
                                    dry.insert(key.to_string(), x.clone());
                                }
                            }
                        }
                        Value::Object(dry)
                    } else {
                        let code = v.get("code").and_then(Value::as_str).unwrap_or("ELEMENT_NOT_FOUND");
                        let err = v.get("error").and_then(Value::as_str).unwrap_or("字段定位失败");
                        fill_field_failure(&action, code, err)
                    }
                }
                Err(e) => fill_field_failure(&action, "PARAM_INVALID", e),
            }
        } else {
            match run_fill_field(app, dock_tabs, &sub, &action).await {
                Ok(v) => v,
                Err(e) => fill_field_failure(&action, "EXECUTION_FAILED", e),
            }
        };
        let ok = entry.get("ok").and_then(Value::as_bool).unwrap_or(false);
        if ok {
            succeeded += 1;
        } else {
            failed += 1;
            if first_error.is_none() {
                let msg = entry
                    .get("error")
                    .and_then(Value::as_str)
                    .unwrap_or("字段填写失败");
                first_error = Some(format!("第 {} 个字段: {msg}", idx + 1));
            }
        }
        if let Some(obj) = entry.as_object_mut() {
            obj.insert("index".to_string(), json!(idx));
        }
        results.push(entry);
        if !ok && stop_on_error {
            stopped = true;
            break;
        }
    }

    let ok = failed == 0;
    let mut out = json!({
        "ok": ok,
        "action": "fill_form",
        "dryRun": dry_run,
        "total": fields.len(),
        "processed": results.len(),
        "succeeded": succeeded,
        "failed": failed,
        "stoppedOnError": stopped,
        "fields": results,
    });
    if !ok {
        out["code"] = json!("FILL_FORM_FAILED");
        out["error"] = json!(first_error.unwrap_or_else(|| "部分字段填写失败".to_string()));
    }
    Ok(out)
}

async fn do_get_attribute(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let loc = require_locator(params, "get_attribute")?;
    let attrs: Vec<String> = params
        .get("attributes")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .map(|s| s.to_string())
                .collect()
        })
        .filter(|v: &Vec<String>| !v.is_empty())
        .unwrap_or_else(|| {
            vec![
                "id".to_string(),
                "class".to_string(),
                "name".to_string(),
                "type".to_string(),
                "href".to_string(),
                "value".to_string(),
                "title".to_string(),
                "aria-label".to_string(),
                "role".to_string(),
                "placeholder".to_string(),
                "disabled".to_string(),
                "checked".to_string(),
            ]
        });
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "inspect",
        vec![loc, json!(attrs)],
        Duration::from_millis(8000),
    )
    .await?;
    out["action"] = json!("get_attribute");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

fn budget_field(params: &Value, keys: &[&str], default: u64, cap: u64) -> u64 {
    let nested = params.get("budget");
    for key in keys {
        let raw = nested.and_then(|b| b.get(*key)).or_else(|| params.get(*key));
        if let Some(v) = raw.and_then(Value::as_u64) {
            if v > 0 {
                return v.min(cap);
            }
        }
    }
    default
}

async fn do_snapshot(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let budget = json!({
        "maxRows": budget_field(params, &["maxRows", "maxNodes"], 80, 300),
        "maxRowChars": budget_field(params, &["maxRowChars"], 200, 600),
        "bodyChars": budget_field(params, &["bodyChars", "maxBodyChars"], 4000, 20000),
        "maxBodyBlocks": budget_field(params, &["maxBodyBlocks", "maxNodes"], 40, 200),
        "attrsChars": budget_field(params, &["attrsChars"], 90, 300),
        "labelChars": budget_field(params, &["labelChars"], 90, 300),
    });
    let (mut out, target, wv) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "snapshot",
        vec![budget],
        Duration::from_millis(10000),
    )
    .await?;
    out["action"] = json!("snapshot");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
        agent_tools::remember_frame_refs(&wv, &t.frame_id, &out);
    } else if out
        .pointer("/counts/crossOriginFrames")
        .and_then(Value::as_u64)
        .unwrap_or(0)
        > 0
    {
        out["crossOriginFramesHint"] = json!(
            "检测到跨域 iframe，其内部元素不在本表内；请调用 frames 动作获取 frameId，再在 snapshot/click/type 等动作里传 frameId 操作对应框架"
        );
    }
    Ok(out)
}

async fn do_wait_for_element(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let mut probe = serde_json::Map::new();
    if let Some(selector) = p_str(params, "selector") {
        probe.insert("selector".to_string(), json!(selector));
    }
    if let Some(handle) = p_str(params, "ref") {
        probe.insert("ref".to_string(), json!(handle));
    }
    if !probe.contains_key("selector") && !probe.contains_key("ref") {
        return Err("wait_for_element 缺少 selector 或 ref".to_string());
    }
    let state = p_str(params, "state").unwrap_or_else(|| "visible".to_string());
    probe.insert("state".to_string(), json!(state));
    let timeout = p_u64(params, "waitMs")
        .or_else(|| p_u64(params, "timeout"))
        .or_else(|| p_u64(params, "timeoutMs"))
        .unwrap_or(10000)
        .clamp(500, 60000);
    let interval = p_u64(params, "intervalMs").unwrap_or(220).clamp(80, 2000);
    let mut out = agent_tools::wait_until_target(
        app,
        dock_tabs,
        params,
        Value::Object(probe),
        timeout,
        interval,
    )
    .await?;
    out["action"] = json!("wait_for_element");
    if let Some(selector) = params.get("selector").cloned() {
        out["selector"] = selector;
    }
    if out.get("ok").and_then(Value::as_bool) == Some(true) {
        out["found"] = out.get("elementFound").cloned().unwrap_or(json!(true));
        out["visible"] = out.get("elementVisible").cloned().unwrap_or(json!(false));
    }
    Ok(out)
}

async fn do_wait_for(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let mut probe = serde_json::Map::new();
    for key in ["selector", "ref", "state", "urlContains", "urlRegex", "readyState"] {
        if let Some(v) = params.get(key) {
            if !v.is_null() {
                probe.insert(key.to_string(), v.clone());
            }
        }
    }
    if let Some(v) = params.get("text").filter(|v| !v.is_null()) {
        probe.insert("text".to_string(), v.clone());
    } else if let Some(v) = params.get("textContains").filter(|v| !v.is_null()) {
        probe.insert("text".to_string(), v.clone());
    }
    if let Some(v) = params.get("state").filter(|v| !v.is_null()) {
        if !probe.contains_key("selector") && !probe.contains_key("ref") {
            return Err(
                "wait_for 的 state 需要配合 selector 或 ref 使用（如等某元素 visible/hidden/detached）"
                    .to_string(),
            );
        }
        probe.insert("state".to_string(), v.clone());
    }
    if p_bool(params, "networkIdle", false) {
        probe.insert("networkIdle".to_string(), json!(true));
        for key in ["quietMs", "networkIdleQuietMs"] {
            if let Some(v) = params.get(key).filter(|v| v.is_u64()) {
                probe.insert("networkIdleQuietMs".to_string(), v.clone());
                break;
            }
        }
    }
    if probe.is_empty() {
        return Err(
            "wait_for 至少需要一个条件：selector/ref/state、text、urlContains、urlRegex、readyState 或 networkIdle"
                .to_string(),
        );
    }
    let timeout = p_u64(params, "waitMs")
        .or_else(|| p_u64(params, "timeout"))
        .or_else(|| p_u64(params, "timeoutMs"))
        .unwrap_or(10000)
        .clamp(500, 60000);
    let interval = p_u64(params, "intervalMs").unwrap_or(250).clamp(80, 2000);
    let mut out = agent_tools::wait_until_target(
        app,
        dock_tabs,
        params,
        Value::Object(probe),
        timeout,
        interval,
    )
    .await?;
    out["action"] = json!("wait_for");
    Ok(out)
}

/// 校验并构造 wait_for_response 的页内探测参数（纯函数，供单测直接覆盖）。
/// 响应体断言与正则编译放在页内脚本执行；这里负责参数类型、范围和互斥校验。
fn build_wait_response_probe(params: &Value) -> Result<Value, String> {
    let mut probe = serde_json::Map::new();
    probe.insert("waitResponse".to_string(), json!(true));
    let mut has_matcher = false;
    if let Some(v) = p_str(params, "urlContains") {
        let trimmed = v.trim();
        if trimmed.is_empty() {
            return Err("wait_for_response 的 urlContains 不能为空".to_string());
        }
        probe.insert("responseUrlContains".to_string(), json!(trimmed));
        has_matcher = true;
    }
    if let Some(v) = p_str(params, "urlRegex") {
        if v.trim().is_empty() {
            return Err("wait_for_response 的 urlRegex 不能为空".to_string());
        }
        probe.insert("responseUrlRegex".to_string(), json!(v));
        has_matcher = true;
    }
    if let Some(v) = p_str(params, "method") {
        let method = v.trim().to_ascii_uppercase();
        if method.is_empty()
            || method.len() > 20
            || !method.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        {
            return Err(format!("wait_for_response 的 method 不合法: {v}"));
        }
        probe.insert("responseMethod".to_string(), json!(method));
        has_matcher = true;
    }
    let parse_status = |key: &str| -> Result<Option<u64>, String> {
        if params.get(key).map(|v| v.is_null()).unwrap_or(true) {
            return Ok(None);
        }
        match p_u64(params, key) {
            Some(n) if (100..=599).contains(&n) => Ok(Some(n)),
            _ => Err(format!(
                "wait_for_response 的 {key} 必须是 100-599 的整数状态码"
            )),
        }
    };
    if let Some(n) = parse_status("status")? {
        probe.insert("responseStatus".to_string(), json!(n));
        has_matcher = true;
    }
    let status_min = parse_status("statusMin")?;
    let status_max = parse_status("statusMax")?;
    if let (Some(lo), Some(hi)) = (status_min, status_max) {
        if lo > hi {
            return Err(format!(
                "wait_for_response 的 statusMin({lo}) 不能大于 statusMax({hi})"
            ));
        }
    }
    if let Some(n) = status_min {
        probe.insert("responseStatusMin".to_string(), json!(n));
        has_matcher = true;
    }
    if let Some(n) = status_max {
        probe.insert("responseStatusMax".to_string(), json!(n));
        has_matcher = true;
    }
    let raw_kind = p_str(params, "kind")
        .map(|k| k.trim().to_ascii_lowercase())
        .unwrap_or_default();
    let kind = if raw_kind.is_empty() {
        "fetch,xhr".to_string()
    } else {
        let mut parts: Vec<&str> = Vec::new();
        for part in raw_kind.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            match part {
                "fetch" | "xhr" | "beacon" => parts.push(part),
                "any" | "all" => {
                    parts.clear();
                    parts.push("any");
                    break;
                }
                other => {
                    return Err(format!(
                        "wait_for_response 的 kind 不支持: {other}（可选 fetch/xhr/beacon/any）"
                    ))
                }
            }
        }
        if parts.is_empty() {
            return Err("wait_for_response 的 kind 不能为空（可选 fetch/xhr/beacon/any）".to_string());
        }
        parts.join(",")
    };
    probe.insert("responseKind".to_string(), json!(kind));
    if let Some(v) = p_str(params, "bodyContains") {
        if v.trim().is_empty() {
            return Err("wait_for_response 的 bodyContains 不能为空".to_string());
        }
        probe.insert("responseBodyContains".to_string(), json!(v));
        has_matcher = true;
    }
    if let Some(v) = p_str(params, "bodyRegex") {
        if v.trim().is_empty() {
            return Err("wait_for_response 的 bodyRegex 不能为空".to_string());
        }
        probe.insert("responseBodyRegex".to_string(), json!(v));
        has_matcher = true;
    }
    if !has_matcher {
        return Err(
            "wait_for_response 至少需要一个匹配条件：urlContains/urlRegex/method/status/statusMin/statusMax/bodyContains/bodyRegex"
                .to_string(),
        );
    }
    probe.insert(
        "responseIncludeExisting".to_string(),
        json!(p_bool(params, "includeExisting", true)),
    );
    Ok(Value::Object(probe))
}

async fn do_wait_for_response(
    app: &AppHandle,
    dock_tabs: bool,
    params: &Value,
) -> Result<Value, String> {
    let probe = build_wait_response_probe(params)?;
    let include_body = p_bool(params, "includeBody", true);
    let timeout = p_u64(params, "waitMs")
        .or_else(|| p_u64(params, "timeout"))
        .or_else(|| p_u64(params, "timeoutMs"))
        .unwrap_or(15000)
        .clamp(500, 60000);
    let interval = p_u64(params, "intervalMs").unwrap_or(120).clamp(80, 2000);
    let mut out = agent_tools::wait_until_target(
        app,
        dock_tabs,
        params,
        probe,
        timeout,
        interval,
    )
    .await?;
    out["action"] = json!("wait_for_response");
    let ok = out.get("ok").and_then(Value::as_bool).unwrap_or(false);
    if ok {
        if !include_body {
            if let Some(resp) = out.get_mut("response").and_then(Value::as_object_mut) {
                resp.remove("responseBody");
            }
        }
        out["includeBody"] = json!(include_body);
        return Ok(out);
    }
    if out.get("code").and_then(Value::as_str) == Some("PARAM_INVALID") {
        return Err(out
            .get("error")
            .and_then(Value::as_str)
            .unwrap_or("wait_for_response 参数无效")
            .to_string());
    }
    if out.get("code").and_then(Value::as_str) == Some("WAIT_TIMEOUT") {
        if let Some(mut candidate) = out
            .get("candidate")
            .cloned()
            .filter(|v| !v.is_null())
        {
            if !include_body {
                if let Some(obj) = candidate.as_object_mut() {
                    obj.remove("responseBody");
                }
            }
            let method = candidate
                .get("method")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let url = candidate
                .get("url")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            out["code"] = json!("RESPONSE_ASSERTION_FAILED");
            out["error"] = json!(format!(
                "已等到匹配请求（{method} {url}），但响应体断言未通过"
            ));
            out["lastResponse"] = candidate;
            if let Some(obj) = out.as_object_mut() {
                obj.remove("candidate");
            }
        }
    }
    Ok(out)
}

async fn do_console_messages(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let clear = p_bool(params, "clear", false);
    let level = p_str(params, "level");
    let include_bodies = p_bool(params, "includeBodies", false);
    let limit = p_u64(params, "limit").unwrap_or(100).clamp(1, 200) as usize;
    let raw = agent_tools::observe_read_aggregate(
        app,
        dock_tabs,
        params,
        "console",
        clear,
        include_bodies,
    )
    .await?;
    if raw.get("ok").and_then(Value::as_bool) == Some(false) {
        return Ok(raw);
    }
    let all = raw.get("console").and_then(Value::as_array).cloned().unwrap_or_default();
    let total = all.len();
    let filtered: Vec<Value> = all
        .into_iter()
        .filter(|item| {
            if let Some(wanted) = &level {
                let actual = item.get("level").and_then(Value::as_str).unwrap_or("log");
                if wanted.eq_ignore_ascii_case("warn") {
                    if actual != "warn" && actual != "warning" {
                        return false;
                    }
                } else if !actual.eq_ignore_ascii_case(wanted) {
                    return false;
                }
            }
            true
        })
        .collect();
    let count = filtered.len();
    let start = filtered.len().saturating_sub(limit);
    let messages: Vec<Value> = filtered[start..].to_vec();
    let mut out = json!({
        "ok": true,
        "action": "console_messages",
        "total": total,
        "count": count,
        "messages": messages,
        "pendingRequests": raw.get("pending").cloned().unwrap_or(json!(0)),
        "cleared": clear,
        "scope": raw.get("scope").cloned().unwrap_or(json!("top")),
    });
    if let Some(frames) = raw.get("frames") {
        out["frames"] = frames.clone();
    }
    Ok(out)
}

fn strip_network_payload(item: &mut Value) {
    let Some(obj) = item.as_object_mut() else {
        return;
    };
    obj.remove("responseBody");
    obj.remove("requestBody");
    if let Some(frames) = obj.get_mut("frames").and_then(Value::as_array_mut) {
        for frame in frames {
            if let Some(f) = frame.as_object_mut() {
                f.remove("data");
            }
        }
    }
}

fn network_item_matches(
    item: &Value,
    filter: &str,
    failed_only: bool,
    status: Option<u64>,
    kind_filter: &str,
) -> bool {
    if failed_only && item.get("failed").and_then(Value::as_bool) != Some(true) {
        return false;
    }
    if let Some(code) = status {
        if item.get("status").and_then(Value::as_u64) != Some(code) {
            return false;
        }
    }
    if !kind_filter.is_empty()
        && item.get("kind").and_then(Value::as_str).unwrap_or("").to_ascii_lowercase()
            != kind_filter
    {
        return false;
    }
    if !filter.is_empty() {
        let hay = format!(
            "{} {} {} {}",
            item.get("url").and_then(Value::as_str).unwrap_or(""),
            item.get("method").and_then(Value::as_str).unwrap_or(""),
            item.get("kind").and_then(Value::as_str).unwrap_or(""),
            item.get("status").and_then(Value::as_u64).unwrap_or(0)
        )
        .to_ascii_lowercase();
        if !hay.contains(filter) {
            return false;
        }
    }
    true
}

async fn do_network_requests(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let clear = p_bool(params, "clear", false);
    let filter = p_str(params, "filter").unwrap_or_default().to_ascii_lowercase();
    let failed_only = p_bool(params, "failedOnly", false);
    let status = p_u64(params, "status");
    let include_bodies = p_bool(params, "includeBodies", false);
    let kind_filter = p_str(params, "kind").unwrap_or_default().to_ascii_lowercase();
    let limit = p_u64(params, "limit").unwrap_or(100).clamp(1, 200) as usize;
    let raw = agent_tools::observe_read_aggregate(
        app,
        dock_tabs,
        params,
        "network",
        clear,
        include_bodies,
    )
    .await?;
    if raw.get("ok").and_then(Value::as_bool) == Some(false) {
        return Ok(raw);
    }
    let all = raw.get("network").and_then(Value::as_array).cloned().unwrap_or_default();
    let total = all.len();
    let mut filtered: Vec<Value> = all
        .into_iter()
        .filter(|item| network_item_matches(item, &filter, failed_only, status, &kind_filter))
        .collect();
    if !include_bodies {
        for item in &mut filtered {
            strip_network_payload(item);
        }
    }
    let count = filtered.len();
    let start = filtered.len().saturating_sub(limit);
    let requests: Vec<Value> = filtered[start..].to_vec();
    let mut out = json!({
        "ok": true,
        "action": "network_requests",
        "total": total,
        "count": count,
        "requests": requests,
        "pendingRequests": raw.get("pending").cloned().unwrap_or(json!(0)),
        "cleared": clear,
        "includeBodies": include_bodies,
        "scope": raw.get("scope").cloned().unwrap_or(json!("top")),
    });
    if let Some(frames) = raw.get("frames") {
        out["frames"] = frames.clone();
    }
    Ok(out)
}

fn iso8601_utc_from_ms(ms: i64) -> String {
    let ms = ms.max(0);
    let secs = ms / 1000;
    let millis = ms % 1000;
    let days = secs / 86400;
    let sod = secs % 86400;
    let z = days + 719468;
    let era = z.div_euclid(146097);
    let doe = z.rem_euclid(146097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let mut year = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let month = if mp < 10 { (mp + 3) as u32 } else { (mp - 9) as u32 };
    if month <= 2 {
        year += 1;
    }
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}.{millis:03}Z",
        sod / 3600,
        (sod % 3600) / 60,
        sod % 60
    )
}

fn har_header_is_sensitive(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "authorization"
            | "proxy-authorization"
            | "cookie"
            | "set-cookie"
            | "x-api-key"
            | "api-key"
            | "x-auth-token"
            | "x-access-token"
            | "x-csrf-token"
            | "x-xsrf-token"
    ) || lower.contains("secret")
        || lower.contains("password")
        || lower.contains("token")
}

fn har_query_key_is_sensitive(key: &str) -> bool {
    let lower = key.to_ascii_lowercase();
    let lower = lower.trim();
    lower == "code"
        || [
            "token",
            "key",
            "secret",
            "password",
            "passwd",
            "auth",
            "session",
            "sign",
            "signature",
            "sig",
            "credential",
            "cookie",
        ]
        .iter()
        .any(|needle| lower.contains(needle))
}

fn har_url_and_query(raw_url: &str, redact_query: bool) -> (String, Vec<Value>) {
    let Ok(mut parsed) = tauri::Url::parse(raw_url) else {
        return (raw_url.to_string(), Vec::new());
    };
    let pairs: Vec<(String, String)> = parsed.query_pairs().map(|(k, v)| (k.into_owned(), v.into_owned())).collect();
    let mut query_values = Vec::new();
    if !pairs.is_empty() {
        parsed.set_query(None);
        {
            let mut qp = parsed.query_pairs_mut();
            for (k, v) in &pairs {
                let hidden = redact_query && har_query_key_is_sensitive(k);
                let value = if hidden { "[REDACTED]".to_string() } else { v.clone() };
                query_values.push(json!({ "name": k, "value": value }));
                qp.append_pair(k, &value);
            }
        }
    }
    let url = if redact_query {
        parsed.to_string()
    } else {
        let mut restored = parsed;
        if !pairs.is_empty() {
            restored.set_query(None);
            {
                let mut qp = restored.query_pairs_mut();
                for (k, v) in &pairs {
                    qp.append_pair(k, v);
                }
            }
        }
        restored.to_string()
    };
    (url, query_values)
}

fn har_headers(value: Option<&Value>, redact: bool) -> Vec<Value> {
    let Some(Value::Object(map)) = value else {
        return Vec::new();
    };
    map.iter()
        .map(|(name, value)| {
            let text = value.as_str().map(str::to_string).unwrap_or_else(|| value.to_string());
            let shown = if redact && har_header_is_sensitive(name) {
                "[REDACTED]".to_string()
            } else {
                text
            };
            json!({ "name": name, "value": shown })
        })
        .collect()
}

fn har_header_lookup(headers: &[Value], name: &str) -> String {
    headers
        .iter()
        .find(|h| {
            h.get("name")
                .and_then(Value::as_str)
                .map(|n| n.eq_ignore_ascii_case(name))
                .unwrap_or(false)
        })
        .and_then(|h| h.get("value"))
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string()
}

fn har_entry_from_network(item: &Value, redact: bool, redact_query: bool, include_bodies: bool) -> Value {
    let ts_ms = item.get("ts").and_then(Value::as_f64).unwrap_or(0.0) as i64;
    let duration = item
        .get("durationMs")
        .and_then(Value::as_f64)
        .unwrap_or(0.0)
        .max(0.0);
    let method = item.get("method").and_then(Value::as_str).unwrap_or("GET");
    let raw_url = item.get("url").and_then(Value::as_str).unwrap_or("");
    let (url, query_string) = har_url_and_query(raw_url, redact_query);
    let status = item.get("status").and_then(Value::as_i64).unwrap_or(0);
    let req_headers = har_headers(item.get("requestHeaders"), redact);
    let resp_headers = har_headers(item.get("responseHeaders"), redact);
    let req_ct = har_header_lookup(&req_headers, "content-type");
    let mime = item
        .get("responseContentType")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| har_header_lookup(&resp_headers, "content-type"));
    let response_body = if include_bodies {
        item.get("responseBody").and_then(Value::as_str).unwrap_or("")
    } else {
        ""
    };
    let content_size = if !response_body.is_empty() {
        response_body.len()
    } else {
        item.get("encodedBodySize")
            .or_else(|| item.get("transferSize"))
            .and_then(Value::as_u64)
            .unwrap_or(0) as usize
    };
    let redirect_url = har_header_lookup(&resp_headers, "location");
    let mut request = json!({
        "method": method,
        "url": url,
        "httpVersion": "HTTP/1.1",
        "cookies": [],
        "headers": req_headers,
        "queryString": query_string,
        "headersSize": -1,
        "bodySize": item.get("requestBody").and_then(Value::as_str).map(|s| s.len()).unwrap_or(0),
    });
    if include_bodies {
        if let Some(body) = item.get("requestBody").and_then(Value::as_str) {
            if !body.is_empty() {
                request["postData"] = json!({ "mimeType": req_ct, "text": body });
            }
        }
    }
    let mut entry = json!({
        "startedDateTime": iso8601_utc_from_ms(ts_ms),
        "time": duration,
        "request": request,
        "response": {
            "status": status,
            "statusText": item.get("error").and_then(Value::as_str).unwrap_or(""),
            "httpVersion": "HTTP/1.1",
            "cookies": [],
            "headers": resp_headers,
            "content": {
                "size": content_size,
                "mimeType": mime,
                "text": response_body,
            },
            "redirectURL": redirect_url,
            "headersSize": -1,
            "bodySize": content_size,
        },
        "cache": {},
        "timings": {
            "blocked": -1,
            "dns": -1,
            "connect": -1,
            "send": 0,
            "wait": duration,
            "receive": 0,
            "ssl": -1,
        },
        "_resourceType": item.get("kind").and_then(Value::as_str).unwrap_or("other"),
    });
    if let Some(id) = item.get("id") {
        entry["_id"] = id.clone();
    }
    if let Some(frame) = item.get("frameId") {
        entry["_frameId"] = frame.clone();
    }
    if let Some(frame_url) = item.get("frameUrl") {
        entry["_frameUrl"] = frame_url.clone();
    }
    if item.get("failed").and_then(Value::as_bool) == Some(true) {
        entry["_failed"] = json!(true);
    }
    for (src, dst) in [
        ("error", "_error"),
        ("initiator", "_initiator"),
        ("navigationType", "_navigationType"),
        ("protocols", "_protocols"),
        ("connected", "_connected"),
        ("closed", "_closed"),
        ("closeCode", "_closeCode"),
        ("reconnecting", "_reconnecting"),
        ("lastEventId", "_lastEventId"),
        ("messagesSent", "_messagesSent"),
        ("messagesReceived", "_messagesReceived"),
        ("lastMessageBytes", "_lastMessageBytes"),
        ("framesDropped", "_framesDropped"),
    ] {
        if let Some(v) = item.get(src) {
            if !v.is_null() {
                entry[dst] = v.clone();
            }
        }
    }
    if let Some(frames) = item.get("frames").and_then(Value::as_array) {
        let mapped: Vec<Value> = frames
            .iter()
            .map(|f| {
                let mut o = f.clone();
                if !include_bodies {
                    if let Some(oo) = o.as_object_mut() {
                        oo.remove("data");
                    }
                }
                o
            })
            .collect();
        entry["_frames"] = json!(mapped);
    }
    entry
}

async fn do_network_har(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let clear = p_bool(params, "clear", false);
    let filter = p_str(params, "filter").unwrap_or_default().to_ascii_lowercase();
    let failed_only = p_bool(params, "failedOnly", false);
    let status = p_u64(params, "status");
    let kind_filter = p_str(params, "kind").unwrap_or_default().to_ascii_lowercase();
    let include_bodies = params
        .get("includeBodies")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let redact = params.get("redact").and_then(Value::as_bool).unwrap_or(true);
    let redact_query = params
        .get("redactQuery")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let limit = p_u64(params, "limit").unwrap_or(100).clamp(1, 200) as usize;
    let raw = agent_tools::observe_read_aggregate(
        app,
        dock_tabs,
        params,
        "network",
        clear,
        include_bodies,
    )
    .await?;
    if raw.get("ok").and_then(Value::as_bool) == Some(false) {
        return Ok(raw);
    }
    let all = raw.get("network").and_then(Value::as_array).cloned().unwrap_or_default();
    let total = all.len();
    let filtered: Vec<Value> = all
        .into_iter()
        .filter(|item| network_item_matches(item, &filter, failed_only, status, &kind_filter))
        .collect();
    let count = filtered.len();
    let start = filtered.len().saturating_sub(limit);
    let entries: Vec<Value> = filtered[start..]
        .iter()
        .map(|item| har_entry_from_network(item, redact, redact_query, include_bodies))
        .collect();
    let first_started = entries
        .first()
        .and_then(|e| e.get("startedDateTime"))
        .and_then(Value::as_str)
        .unwrap_or("1970-01-01T00:00:00.000Z")
        .to_string();
    let page_url = dock::current_url(app);
    let har = json!({
        "log": {
            "version": "1.2",
            "creator": { "name": "IHUI AI 内置浏览器", "version": "1.0" },
            "pages": [{
                "startedDateTime": first_started,
                "id": "page_1",
                "title": page_url.clone(),
                "pageTimings": { "onContentLoad": -1, "onLoad": -1 }
            }],
            "entries": entries,
        }
    });
    let mut out = json!({
        "ok": true,
        "action": "network_har",
        "total": total,
        "count": count,
        "redacted": redact,
        "redactedQuery": redact_query,
        "includeBodies": include_bodies,
        "scope": raw.get("scope").cloned().unwrap_or(json!("top")),
        "har": har,
    });
    if let Some(path) = p_str(params, "saveTo") {
        let trimmed = path.trim();
        if trimmed.is_empty() {
            return Err("network_har saveTo 路径不能为空".to_string());
        }
        let p = std::path::PathBuf::from(trimmed);
        if let Some(parent) = p.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let text = serde_json::to_string_pretty(&out["har"])
            .map_err(|e| format!("序列化 HAR 失败: {e}"))?;
        std::fs::write(&p, text.as_bytes()).map_err(|e| format!("写入 HAR 文件失败: {e}"))?;
        out["savedTo"] = json!(p.to_string_lossy().to_string());
        out["bytes"] = json!(text.len());
    }
    Ok(out)
}

async fn do_press_key(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let raw_key = p_str(params, "key")
        .or_else(|| p_str(params, "text"))
        .ok_or_else(|| "press_key 缺少 key".to_string())?;
    let parsed = agent_tools::parse_key_combo(&raw_key, agent_tools::modifiers_bits(params))?;
    let loc = locator_from_params(params);
    let has_loc = !loc.as_object().map(|o| o.is_empty()).unwrap_or(true);
    let mut frame_id: Option<String> = None;
    let mut wv = agent_tools::ensure_assets(app, dock_tabs).await?;
    let mut focused = Value::Null;
    if has_loc {
        let (focus, target, focused_wv) = agent_tools::call_tool_for(
            app,
            dock_tabs,
            params,
            "focus",
            vec![loc.clone(), json!({})],
            Duration::from_millis(5000),
        )
        .await?;
        if focus.get("ok").and_then(Value::as_bool) != Some(true) {
            return Ok(focus);
        }
        focused = focus.get("meta").cloned().unwrap_or(Value::Null);
        if let Some(t) = target {
            frame_id = Some(t.frame_id);
        }
        wv = focused_wv;
    }
    if !p_bool(params, "synthetic", false) {
        match agent_tools::cdp_press_key(&wv, &parsed).await {
            Ok(()) => {
                let mut out = json!({
                    "ok": true,
                    "action": "press_key",
                    "method": "cdp",
                    "key": parsed.key,
                    "code": parsed.code,
                    "modifiers": parsed.modifiers,
                    "focused": focused,
                });
                if let Some(id) = &frame_id {
                    out["frameId"] = json!(id);
                }
                return Ok(out);
            }
            Err(e) => {
                log::warn!("[embedded-browser-agent] CDP 按键失败，回落 JS 合成键盘事件: {e}");
            }
        }
    }
    let synth_opts = json!({
        "key": parsed.key,
        "code": parsed.code,
        "ctrl": parsed.modifiers & 2 != 0,
        "shift": parsed.modifiers & 8 != 0,
        "alt": parsed.modifiers & 1 != 0,
        "meta": parsed.modifiers & 4 != 0,
    });
    let spec = if has_loc { loc } else { Value::Null };
    let (mut out, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "key",
        vec![spec, synth_opts],
        Duration::from_millis(6000),
    )
    .await?;
    out["action"] = json!("press_key");
    if let Some(t) = &target {
        out["frameId"] = json!(t.frame_id);
    }
    if out.get("method").is_none() {
        out["method"] = json!("synthetic");
    }
    Ok(out)
}

async fn do_upload_file(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let loc = require_locator(params, "upload_file")?;
    let files = match agent_tools::validate_upload_files(params) {
        Ok(v) => v,
        Err((code, msg)) => {
            return Ok(json!({ "ok": false, "code": code, "error": msg, "action": "upload_file" }));
        }
    };
    let (check, target, wv) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "validateUpload",
        vec![loc.clone()],
        Duration::from_millis(6000),
    )
    .await?;
    if check.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(check);
    }
    let multiple = check.get("multiple").and_then(Value::as_bool).unwrap_or(false);
    if files.len() > 1 && !multiple {
        return Ok(json!({
            "ok": false,
            "code": "PARAM_INVALID",
            "error": "该文件选择框不支持多选，请只传一个文件",
            "action": "upload_file",
        }));
    }
    match agent_tools::set_file_input_files_for(&wv, target.as_ref(), &loc, &files).await {
        Ok(()) => {}
        Err(e) if e == "NOT_AN_INPUT" => {
            return Ok(json!({
                "ok": false,
                "code": "NOT_AN_INPUT",
                "error": "上传目标不是可用的文件选择框",
                "action": "upload_file",
            }));
        }
        Err(e) => return Err(format!("设置上传文件失败: {e}")),
    }
    let (done, target2, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "afterUpload",
        vec![loc],
        Duration::from_millis(6000),
    )
    .await?;
    if done.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(done);
    }
    let mut out = json!({
        "ok": true,
        "action": "upload_file",
        "uploaded": files.len(),
        "multiple": multiple,
        "accept": check.get("accept").cloned().unwrap_or(json!("")),
        "files": done.get("files").cloned().unwrap_or(json!([])),
        "meta": done.get("meta").cloned().unwrap_or(Value::Null),
    });
    if let Some(t) = target2.as_ref().or(target.as_ref()) {
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
    }
    Ok(out)
}

async fn do_drag(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let has_from_x = params.get("fromX").map(|v| !v.is_null()).unwrap_or(false);
    let has_from_y = params.get("fromY").map(|v| !v.is_null()).unwrap_or(false);
    let from_spec = if has_from_x || has_from_y {
        // 坐标起点优先于元素定位：任意视口坐标都可起拖（画布/地图/PDF/封闭 Shadow DOM）。
        let x = p_f64(params, "fromX");
        let y = p_f64(params, "fromY");
        match (x, y) {
            (Some(x), Some(y)) if x.is_finite() && y.is_finite() => json!({ "x": x, "y": y }),
            _ => return Err("drag 的 fromX 与 fromY 需同时提供且为数字（视口 CSS 像素）".to_string()),
        }
    } else if params.get("from").map(|v| v.is_object()).unwrap_or(false) {
        params["from"].clone()
    } else if let Some(sel) = p_str(params, "fromSelector") {
        json!({ "selector": sel })
    } else {
        locator_from_params(params)
    };
    if from_spec.as_object().map(|o| o.is_empty()).unwrap_or(true) {
        return Err("drag 缺少起点定位：可用 selector/ref、fromX/fromY 坐标或 from 对象".to_string());
    }
    let to_spec = if params.get("to").map(|v| v.is_object()).unwrap_or(false) {
        params["to"].clone()
    } else if let Some(sel) = p_str(params, "toSelector").or_else(|| p_str(params, "targetSelector")) {
        json!({ "selector": sel })
    } else if let Some(handle) = p_str(params, "toRef") {
        json!({ "ref": handle })
    } else {
        Value::Null
    };
    let prep_opts = json!({
        "toX": params.get("toX").cloned().unwrap_or(Value::Null),
        "toY": params.get("toY").cloned().unwrap_or(Value::Null),
        "force": p_bool(params, "force", false),
    });
    // 目标框架：顶层 frameId / from.frameId / from.ref 归属 / 顶层 ref 归属
    let mut hint = serde_json::Map::new();
    for key in ["frameId", "frame", "ref", "handle"] {
        if let Some(v) = params.get(key).filter(|v| !v.is_null()) {
            hint.insert(key.to_string(), v.clone());
        }
    }
    for key in ["frameId", "frame", "ref"] {
        if !hint.contains_key(key) {
            if let Some(v) = from_spec.get(key).filter(|v| !v.is_null()) {
                hint.insert(key.to_string(), v.clone());
            }
        }
    }
    // requested_frame_id 只认 frameId/ref：把别名 frame 归一到 frameId。
    if !hint.contains_key("frameId") {
        if let Some(f) = hint.get("frame").and_then(Value::as_str).map(str::to_string) {
            hint.insert("frameId".to_string(), json!(f));
        }
    }
    let hint = Value::Object(hint);

    // 跨框架拖拽(2026-12-27)：终点可显式指定另一个框架(toFrameId / toFrame /
    // to.frameId)；起点与终点不在同一框架时，分别在各自框架内取中心，叠加各自相对
    // 顶层视口的偏移后，再由顶层 CDP 真鼠键完成拖拽(无需第二套坐标体系)。
    let mut to_hint_map = serde_json::Map::new();
    let mut explicit_to_frame: Option<String> = None;
    for key in ["toFrameId", "toFrame"] {
        if let Some(s) = p_str(params, key) {
            let t = s.trim();
            if !t.is_empty() {
                explicit_to_frame = Some(t.to_string());
                break;
            }
        }
    }
    if explicit_to_frame.is_none() {
        for key in ["frameId", "frame"] {
            if let Some(s) = to_spec.get(key).and_then(Value::as_str) {
                let t = s.trim();
                if !t.is_empty() {
                    explicit_to_frame = Some(t.to_string());
                    break;
                }
            }
        }
    }
    if let Some(f) = explicit_to_frame {
        to_hint_map.insert("frameId".to_string(), json!(f));
    } else if let Some(r) = to_spec.get("ref").and_then(Value::as_str) {
        to_hint_map.insert("ref".to_string(), json!(r));
    } else if let Some(v) = hint.get("frameId") {
        to_hint_map.insert("frameId".to_string(), v.clone());
    } else if let Some(v) = hint.get("ref") {
        to_hint_map.insert("ref".to_string(), v.clone());
    }
    let to_hint = Value::Object(to_hint_map);

    let (wv0, from_target) = agent_tools::resolve_active_target(app, dock_tabs, &hint).await?;
    let (_, to_target) = agent_tools::resolve_active_target(app, dock_tabs, &to_hint).await?;
    let from_fid = from_target.as_ref().map(|t| t.frame_id.clone());
    let to_fid = to_target.as_ref().map(|t| t.frame_id.clone());
    if from_fid != to_fid {
        // 跨框架：终点必须是另一个框架内的元素定位(纯坐标只在同一框架视口内有意义)。
        let has_to_locator = to_spec
            .as_object()
            .map(|o| {
                o.keys().any(|k| {
                    !matches!(k.as_str(), "frameId" | "frame")
                        && !o.get(k).map(Value::is_null).unwrap_or(true)
                })
            })
            .unwrap_or(false);
        if !has_to_locator {
            return Ok(json!({
                "ok": false,
                "action": "drag",
                "code": "PARAM_INVALID",
                "error": "跨框架拖拽的终点需用 to / toSelector / toRef 指定目标框架内的元素",
            }));
        }
        let mut to_locator = to_spec.clone();
        if let Some(obj) = to_locator.as_object_mut() {
            obj.remove("frameId");
            obj.remove("frame");
        }
        let from_opts = json!({
            "onlyFrom": true,
            "force": p_bool(params, "force", false),
        });
        let (prep_from, _, _) = agent_tools::call_tool_for(
            app,
            dock_tabs,
            &hint,
            "prepareDrag",
            vec![from_spec.clone(), Value::Null, from_opts],
            Duration::from_millis(10000),
        )
        .await?;
        if prep_from.get("ok").and_then(Value::as_bool) != Some(true) {
            return Ok(prep_from);
        }
        let (prep_to, _, _) = agent_tools::call_tool_for(
            app,
            dock_tabs,
            &to_hint,
            "centerOf",
            vec![to_locator.clone()],
            Duration::from_millis(10000),
        )
        .await?;
        if prep_to.get("ok").and_then(Value::as_bool) != Some(true) {
            return Ok(prep_to);
        }
        // 原地重读起点坐标(不滚动)：上一步在目标框架里 scrollIntoView 可能连带把顶层
        // 页面滚了(Chrome 会滚动祖先浏览上下文)，此前的起点视口坐标会过期。
        let refresh_opts = json!({
            "onlyFrom": true,
            "noScroll": true,
            "force": p_bool(params, "force", false),
        });
        let (prep_from, _, _) = agent_tools::call_tool_for(
            app,
            dock_tabs,
            &hint,
            "prepareDrag",
            vec![from_spec.clone(), Value::Null, refresh_opts],
            Duration::from_millis(10000),
        )
        .await?;
        if prep_from.get("ok").and_then(Value::as_bool) != Some(true) {
            return Ok(prep_from);
        }
        // 两侧准备可能触发滚动(含顶层页面)：重新量一次各自的顶层偏移后再换算坐标。
        let from_target = agent_tools::resolve_active_target(app, dock_tabs, &hint).await?.1;
        let to_target = agent_tools::resolve_active_target(app, dock_tabs, &to_hint).await?.1;
        if from_target.as_ref().map(|t| t.frame_id.clone()) != from_fid
            || to_target.as_ref().map(|t| t.frame_id.clone()) != to_fid
        {
            return Ok(json!({
                "ok": false,
                "action": "drag",
                "code": "FRAME_CHANGED",
                "error": "拖拽准备期间目标框架发生变化，请重新获取 frames 后重试",
            }));
        }
        let (fox, foy) = from_target.as_ref().map(|t| t.offset).unwrap_or((0.0, 0.0));
        let (tox, toy) = to_target.as_ref().map(|t| t.offset).unwrap_or((0.0, 0.0));
        let fx = prep_from.pointer("/from/x").and_then(Value::as_f64).unwrap_or(0.0) + fox;
        let fy = prep_from.pointer("/from/y").and_then(Value::as_f64).unwrap_or(0.0) + foy;
        let tx = prep_to.get("x").and_then(Value::as_f64).unwrap_or(0.0) + tox;
        let ty = prep_to.get("y").and_then(Value::as_f64).unwrap_or(0.0) + toy;
        let steps = p_u64(params, "steps").unwrap_or(10).clamp(3, 24);
        agent_tools::pulse_at(&wv0, "drag", fx, fy);
        return match agent_tools::cdp_drag(&wv0, fx, fy, tx, ty, steps).await {
            Ok(()) => {
                // 跨域 iframe 的 CDP 鼠标拖拽可能到不了子框架的 drop 目标(真机自检实测)。
                // 先探测目标框架是否已收到真实 drop；没收到时用 CDP Input.dispatchDragEvent
                // 在顶层坐标补发 dragEnter/dragOver/drop(浏览器按坐标路由进子框架，事件
                // isTrusted=true)；仍收不到才回落下面的合成 drop 兜底。
                let pre_state = agent_tools::call_tool_for(
                    app,
                    dock_tabs,
                    &to_hint,
                    "dropState",
                    vec![],
                    Duration::from_millis(8000),
                )
                .await
                .map(|(v, _, _)| v)
                .unwrap_or(Value::Null);
                let pre_received =
                    pre_state.get("received").and_then(Value::as_bool) == Some(true);
                let mut trusted_drop =
                    pre_state.get("trusted").and_then(Value::as_bool) == Some(true);
                let mut trusted_method = if trusted_drop { "cdp-mouse-drag" } else { "" };
                if !pre_received {
                    let drag_text = prep_from
                        .get("dragText")
                        .and_then(Value::as_str)
                        .unwrap_or("");
                    if agent_tools::cdp_dispatch_drop_trusted(&wv0, tx, ty, drag_text)
                        .await
                        .is_ok()
                    {
                        tokio::time::sleep(Duration::from_millis(80)).await;
                        let post_state = agent_tools::call_tool_for(
                            app,
                            dock_tabs,
                            &to_hint,
                            "dropState",
                            vec![],
                            Duration::from_millis(8000),
                        )
                        .await
                        .map(|(v, _, _)| v)
                        .unwrap_or(Value::Null);
                        if post_state.get("trusted").and_then(Value::as_bool) == Some(true) {
                            trusted_drop = true;
                            trusted_method = "cdp-dispatchDragEvent";
                        }
                    }
                }
                let synthetic = agent_tools::call_tool_for(
                    app,
                    dock_tabs,
                    &to_hint,
                    "syntheticDrop",
                    vec![to_locator.clone(), json!("")],
                    Duration::from_millis(8000),
                )
                .await
                .map(|(v, _, _)| v)
                .unwrap_or(Value::Null);
                let mut out = json!({
                    "ok": true,
                    "action": "drag",
                    "method": "cdp",
                    "crossFrame": true,
                    "from": prep_from.get("from").cloned().unwrap_or(json!({"x": fx, "y": fy})),
                    "to": prep_to.clone(),
                    "steps": steps,
                    "trustedDrop": trusted_drop,
                    "trustedDropMethod": if trusted_drop {
                        trusted_method
                    } else if synthetic.get("accepted").and_then(Value::as_bool) == Some(true) {
                        "js-synthetic"
                    } else {
                        "none"
                    },
                    "syntheticDrop": synthetic,
                });
                if let Some(t) = &from_target {
                    out["fromFrameId"] = json!(t.frame_id);
                    out["fromFrameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
                    out["fromFrameOffset"] = json!({"x": fox, "y": foy});
                }
                if let Some(t) = &to_target {
                    out["toFrameId"] = json!(t.frame_id);
                    out["toFrameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
                    out["toFrameOffset"] = json!({"x": tox, "y": toy});
                }
                Ok(out)
            }
            Err(e) => Ok(json!({
                "ok": false,
                "action": "drag",
                "code": "CDP_ERROR",
                "error": format!("真实拖拽失败: {e}"),
            })),
        };
    }
    let (prep, target, wv) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        &hint,
        "prepareDrag",
        vec![from_spec.clone(), to_spec.clone(), prep_opts],
        Duration::from_millis(10000),
    )
    .await?;
    if prep.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(prep);
    }
    let (ox, oy) = target.as_ref().map(|t| t.offset).unwrap_or((0.0, 0.0));
    let fx = prep.pointer("/from/x").and_then(Value::as_f64).unwrap_or(0.0) + ox;
    let fy = prep.pointer("/from/y").and_then(Value::as_f64).unwrap_or(0.0) + oy;
    let tx = prep.pointer("/to/x").and_then(Value::as_f64).unwrap_or(0.0) + ox;
    let ty = prep.pointer("/to/y").and_then(Value::as_f64).unwrap_or(0.0) + oy;
    let steps = p_u64(params, "steps").unwrap_or(10).clamp(3, 24);
    agent_tools::pulse_at(&wv, "drag", fx, fy);
    match agent_tools::cdp_drag(&wv, fx, fy, tx, ty, steps).await {
        Ok(()) => {
            let mut out = json!({
                "ok": true,
                "action": "drag",
                "method": "cdp",
                "from": prep.get("from").cloned().unwrap_or(json!({"x": fx, "y": fy})),
                "to": prep.get("to").cloned().unwrap_or(json!({"x": tx, "y": ty})),
                "steps": steps,
            });
            if let Some(t) = &target {
                out["frameId"] = json!(t.frame_id);
                out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
                out["frameOffset"] = json!({"x": ox, "y": oy});
            }
            Ok(out)
        }
        Err(e) => Ok(json!({
            "ok": false,
            "action": "drag",
            "code": "CDP_ERROR",
            "error": format!("真实拖拽失败: {e}"),
        })),
    }
}

async fn do_screenshot(app: &AppHandle, dock_tabs: bool, params: &Value) -> Result<Value, String> {
    let wants_full = p_bool(params, "fullPage", false) || p_bool(params, "full", false);
    let loc = locator_from_params(params);
    let has_loc = !loc.as_object().map(|o| o.is_empty()).unwrap_or(true);
    let (wv, target) = agent_tools::resolve_active_target(app, dock_tabs, params).await?;
    if wants_full {
        if let Some(t) = &target {
            let mut out = agent_tools::capture_frame_fullpage(&wv, &t.frame_id, &t.url, t.offset)
                .await
                .map_err(|e| format!("框架整页截图失败: {e}"))?;
            out["action"] = json!("screenshot");
            out["fullPage"] = json!(true);
            return Ok(out);
        }
        let mut out = agent_tools::capture_cdp_region(&wv, None)
            .await
            .map_err(|e| format!("整页截图失败: {e}"))?;
        out["action"] = json!("screenshot");
        out["fullPage"] = json!(true);
        return Ok(out);
    }
    if !has_loc {
        if let Some(t) = &target {
            let (info, _, _) = agent_tools::call_tool_for(
                app,
                dock_tabs,
                params,
                "pageInfo",
                vec![],
                Duration::from_millis(5000),
            )
            .await?;
            let top_info = agent_tools::call_tool_on(
                &wv,
                "pageInfo",
                vec![],
                Duration::from_millis(5000),
            )
            .await
            .unwrap_or(Value::Null);
            let fw = info.pointer("/viewport/w").and_then(Value::as_f64).unwrap_or(0.0);
            let fh = info.pointer("/viewport/h").and_then(Value::as_f64).unwrap_or(0.0);
            if !(fw >= 1.0 && fh >= 1.0) {
                return Err("目标框架视口尺寸无效，无法截图".to_string());
            }
            let sx = top_info.get("scrollX").and_then(Value::as_f64).unwrap_or(0.0);
            let sy = top_info.get("scrollY").and_then(Value::as_f64).unwrap_or(0.0);
            let clip = (t.offset.0 + sx, t.offset.1 + sy, fw, fh);
            let mut out = agent_tools::capture_cdp_region(&wv, Some(clip))
                .await
                .map_err(|e| format!("框架截图失败: {e}"))?;
            out["action"] = json!("screenshot");
            out["frameId"] = json!(t.frame_id);
            out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
            out["frameOffset"] = json!({"x": t.offset.0, "y": t.offset.1});
            return Ok(out);
        }
        let mut out = capture_page(app, dock_tabs).await?;
        out["action"] = json!("screenshot");
        return Ok(out);
    }
    let (prep, target, _) = agent_tools::call_tool_for(
        app,
        dock_tabs,
        params,
        "prepare",
        vec![loc, json!({ "force": true })],
        Duration::from_millis(8000),
    )
    .await?;
    if prep.get("ok").and_then(Value::as_bool) != Some(true) {
        return Ok(prep);
    }
    let rect = prep
        .pointer("/meta/rect")
        .cloned()
        .unwrap_or(Value::Null);
    if let Some(t) = &target {
        let rx = rect.get("x").and_then(Value::as_f64).unwrap_or(0.0);
        let ry = rect.get("y").and_then(Value::as_f64).unwrap_or(0.0);
        let rw = rect.get("w").and_then(Value::as_f64).unwrap_or(0.0);
        let rh = rect.get("h").and_then(Value::as_f64).unwrap_or(0.0);
        if !(rw >= 1.0 && rh >= 1.0) {
            return Err("目标元素没有可截图矩形".to_string());
        }
        let top_info = agent_tools::call_tool_on(
            &wv,
            "pageInfo",
            vec![],
            Duration::from_millis(5000),
        )
        .await
        .unwrap_or(Value::Null);
        let sx = top_info.get("scrollX").and_then(Value::as_f64).unwrap_or(0.0);
        let sy = top_info.get("scrollY").and_then(Value::as_f64).unwrap_or(0.0);
        let clip = (
            rx + t.offset.0 + sx,
            ry + t.offset.1 + sy,
            rw,
            rh,
        );
        let mut out = agent_tools::capture_cdp_region(&wv, Some(clip))
            .await
            .map_err(|e| format!("元素截图失败: {e}"))?;
        out["action"] = json!("screenshot");
        out["selector"] = params.get("selector").cloned().unwrap_or(Value::Null);
        out["ref"] = params.get("ref").cloned().unwrap_or(Value::Null);
        out["rect"] = rect;
        out["frameId"] = json!(t.frame_id);
        out["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
        out["frameOffset"] = json!({"x": t.offset.0, "y": t.offset.1});
        return Ok(out);
    }
    let scroll = prep.get("scroll").and_then(|s| {
        Some((
            s.get("x").and_then(Value::as_f64)?,
            s.get("y").and_then(Value::as_f64)?,
        ))
    });
    let Some(clip) = agent_tools::parse_screenshot_clip(&rect, scroll) else {
        return Err("目标元素没有可截图矩形".to_string());
    };
    let mut out = agent_tools::capture_cdp_region(&wv, Some(clip))
        .await
        .map_err(|e| format!("元素截图失败: {e}"))?;
    out["action"] = json!("screenshot");
    out["selector"] = params.get("selector").cloned().unwrap_or(Value::Null);
    out["ref"] = params.get("ref").cloned().unwrap_or(Value::Null);
    out["rect"] = rect;
    Ok(out)
}

async fn page_info_best(app: &AppHandle, dock_tabs: bool) -> Value {
    match agent_tools::call_tool(
        app,
        dock_tabs,
        "pageInfo",
        vec![],
        Duration::from_millis(5000),
    )
    .await
    {
        Ok(v) if v.get("ok").and_then(Value::as_bool) == Some(true) => v,
        Ok(v) => v,
        Err(e) => match eval_json(app, &page_info_script(), Duration::from_millis(4000)).await {
            Ok(mut v) => {
                v["toolsError"] = json!(e);
                v
            }
            Err(e2) => json!({"ok": false, "error": format!("{e}; 旧探测也失败: {e2}")}),
        },
    }
}

/// 将旧参数 `params.text` 等转为定位条件里需要的兼容逻辑保留在工具层；
/// 这里直接分发新动作，旧动作走原实现或统一工具桥。
#[allow(dead_code)]
fn _locator_keys_doc() -> &'static [&'static str] {
    LOCATOR_KEYS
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
    let reset_app = app.clone();
    let started = Instant::now();
    let log_params = params.clone().unwrap_or_else(|| json!({}));
    // 工作流的只读查询(状态/列表/查看)不进时间线: 时间线弹层每 2 秒轮询一次 status,
    // 若照单全收会把 60 条上限全部刷成 operation=status, 把真正的操作挤掉。
    let log_action = if should_log_timeline_action(&action, &log_params) {
        action.clone()
    } else {
        String::new()
    };
    let result = embedded_browser_agent_inner(app, action, params).await;
    let duration_ms = started.elapsed().as_millis() as u64;
    if should_record_action(&log_action) {
        match &result {
            Ok(value) => {
                let ok = value.get("ok").and_then(Value::as_bool).unwrap_or(true);
                let code = value.get("code").and_then(Value::as_str);
                let error = value.get("error").and_then(Value::as_str);
                agent_tools::record_action(&log_action, &log_params, ok, duration_ms, code, error);
                // 工作流录制: 只收成功的页面操作, 失败/只读/控制类动作不进草稿。
                workflows::capture_if_recording(&log_action, &log_params, ok, false);
            }
            Err(err) => {
                agent_tools::record_action(
                    &log_action,
                    &log_params,
                    false,
                    duration_ms,
                    None,
                    Some(err),
                );
            }
        }
    }
    // 失败即收「AI 操作中」(2026-12-03):动作走 `?` 提前返回时,胶囊还亮着蓝紫
    // 「AI 操作中」而 AI 其实早停了 —— 假状态比没状态更糟。只复位 operating 一档,
    // waiting_user / user_taken 是"等人",失败不该把它们抹掉。
    let failed = result.is_err()
        || matches!(&result, Ok(v) if v.get("ok").and_then(Value::as_bool) == Some(false));
    if failed && reset_operating_to_idle() {
        push_badge(&reset_app);
    }
    result
}

struct WorkflowRunGuard;
impl Drop for WorkflowRunGuard {
    fn drop(&mut self) {
        workflows::end_run();
    }
}

fn clip_run_error(err: &str) -> String {
    err.chars().take(240).collect()
}

/// 回放保存的工作流: 逐步递归调用统一动作分发, 支持 `{{变量}}` 替换与步间延迟。
async fn do_workflow_run(app: &AppHandle, params: &Value) -> Result<Value, String> {
    let id = p_str(params, "id").unwrap_or_default();
    let name = p_str(params, "name");
    let workflow = match workflows::workflow_plan(&id, name.as_deref()) {
        Ok(wf) => wf,
        Err((code, msg)) => {
            return Ok(json!({
                "ok": false, "action": "workflow", "operation": "run",
                "code": code, "error": msg,
            }));
        }
    };
    if !workflows::begin_run() {
        return Ok(json!({
            "ok": false, "action": "workflow", "operation": "run",
            "code": "WORKFLOW_BUSY", "error": "已有工作流正在回放，请等它结束或稍后重试。",
        }));
    }
    let _guard = WorkflowRunGuard;
    let steps = workflow
        .get("steps")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if steps.is_empty() {
        return Ok(json!({
            "ok": false, "action": "workflow", "operation": "run",
            "code": "WORKFLOW_EMPTY", "error": "这个工作流没有任何步骤，无法回放。",
            "workflowId": workflow.get("id").cloned().unwrap_or(Value::Null),
            "name": workflow.get("name").cloned().unwrap_or(Value::Null),
        }));
    }
    let vars = params.get("vars").cloned().unwrap_or_else(|| json!({}));
    let override_delay = params
        .get("stepDelayMs")
        .and_then(Value::as_u64)
        .map(|v| v.min(5000));
    let default_delay = params
        .get("stepDelayMs")
        .and_then(Value::as_u64)
        .map(|v| v.min(5000))
        .unwrap_or(120);
    let stop_on_error = p_bool(params, "stopOnError", true);
    let started_all = Instant::now();
    let total = steps.len();
    let mut results: Vec<Value> = Vec::with_capacity(total);
    let mut succeeded = 0usize;
    let mut failed = 0usize;

    for (idx, step) in steps.iter().enumerate() {
        let step_action = step
            .get("action")
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim()
            .to_string();
        let raw_step_params = step.get("params").cloned().unwrap_or_else(|| json!({}));
        let step_params = workflows::substitute_vars(&raw_step_params, &vars);
        let step_params = if step_params.is_object() {
            step_params
        } else {
            json!({})
        };
        if idx > 0 {
            let delay = override_delay.unwrap_or_else(|| {
                step.get("delayMs")
                    .and_then(Value::as_u64)
                    .unwrap_or(default_delay)
                    .min(5000)
            });
            if delay > 0 {
                tokio::time::sleep(Duration::from_millis(delay)).await;
            }
        }
        if step_action.is_empty()
            || !AGENT_ACTIONS.contains(&step_action.as_str())
            || !workflows::is_recordable_action(&step_action)
        {
            failed += 1;
            results.push(json!({
                "index": idx + 1, "action": step_action, "ok": false, "durationMs": 0,
                "code": "PARAM_INVALID",
                "error": "工作流步骤包含不可回放的动作，已停止。",
            }));
            if stop_on_error {
                break;
            }
            continue;
        }
        let (max_retries, retry_delay_ms) = workflows::step_retry_policy(step, &workflow, params);
        let started = Instant::now();
        let mut attempts = 0u64;
        let mut ok;
        let mut code: Option<String>;
        let mut error: Option<String>;
        loop {
            attempts += 1;
            let outcome = Box::pin(embedded_browser_agent_inner(
                app.clone(),
                step_action.clone(),
                Some(step_params.clone()),
            ))
            .await;
            let attempt = match &outcome {
                Ok(value) => {
                    let ok = value.get("ok").and_then(Value::as_bool).unwrap_or(true);
                    let code = value.get("code").and_then(Value::as_str).map(|s| s.to_string());
                    let error = value.get("error").and_then(Value::as_str).map(|s| s.to_string());
                    (ok, code, error)
                }
                Err(err) => (false, None, Some(err.clone())),
            };
            ok = attempt.0;
            code = attempt.1;
            error = attempt.2;
            if ok || attempts > max_retries {
                break;
            }
            if retry_delay_ms > 0 {
                tokio::time::sleep(Duration::from_millis(retry_delay_ms)).await;
            }
        }
        let duration_ms = started.elapsed().as_millis() as u64;
        agent_tools::record_action(
            &step_action,
            &step_params,
            ok,
            duration_ms,
            code.as_deref(),
            error.as_deref(),
        );
        let mut item = json!({
            "index": idx + 1,
            "action": step_action,
            "ok": ok,
            "durationMs": duration_ms,
            "attempts": attempts,
        });
        if let Some(c) = &code {
            if !c.is_empty() {
                item["code"] = json!(c);
            }
        }
        if let Some(e) = &error {
            if !e.is_empty() {
                item["error"] = json!(clip_run_error(e));
            }
        }
        results.push(item);
        if ok {
            succeeded += 1;
        } else {
            failed += 1;
            if stop_on_error {
                break;
            }
        }
    }

    let executed = results.len();
    let passed = failed == 0 && executed == total;
    let mut out = json!({
        "ok": passed,
        "action": "workflow",
        "operation": "run",
        "workflowId": workflow.get("id").cloned().unwrap_or(Value::Null),
        "name": workflow.get("name").cloned().unwrap_or(Value::Null),
        "total": total,
        "executed": executed,
        "succeeded": succeeded,
        "failed": failed,
        "durationMs": started_all.elapsed().as_millis() as u64,
        "steps": results,
    });
    if !passed {
        out["code"] = json!("WORKFLOW_STEP_FAILED");
        out["failedStep"] = json!(executed);
        out["error"] = json!(format!(
            "工作流「{}」回放到第 {} 步失败，共 {} 步",
            workflow.get("name").and_then(Value::as_str).unwrap_or("未命名"),
            executed,
            total
        ));
    }
    Ok(out)
}

/// 真正的动作分发。错误一律上抛给包装层,由它把「AI 操作中」收回。
async fn embedded_browser_agent_inner(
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

    // 交收权(2026-12-03):先判"谁在控",再碰页面。
    // control 是只读探测,任何状态下都允许;handoff/resume 是显式的控制权变更;
    // 其余页面动作在用户接管/等待用户时必须停手 —— 否则用户一点鼠标,
    // AI 下一个动作就把它顶掉,等于"接管"是假的。
    if action == "control" {
        return Ok(json!({"ok": true, "action": "control", "control": control_snapshot()}));
    }
    if action == "handoff" {
        // 用户已接管时不许 AI 单方面"替他交权":那会把 user_taken 覆盖成 waiting_user,
        // 用户的接管状态凭空消失(2026-12-03)。
        if is_user_owned() {
            return Ok(json!({
                "ok": false,
                "code": "USER_TAKEOVER",
                "error": "用户已接管当前浏览器,不能由 AI 交权。等用户点「交还 AI」即可。",
                "control": control_snapshot(),
            }));
        }
        let message = p_str(&params, "message")
            .or_else(|| p_str(&params, "reason"))
            .unwrap_or_else(|| "AI 需要你完成当前页面上的这一步,完成后点「我已完成」。".to_string());
        // 交权必须有一个能挂提示条的活动页(2026-12-05):窗口没开/标签全关时
        // 先开兜底页,否则 push_badge 打空,AI 收到 ok 而用户屏幕上没有任何提示。
        let opened_page = !has_visible_page(&app);
        ensure_confirm_page(&app).await?;
        mark_waiting(Some(message));
        // 交权必须让用户看得见:窗口在后台时提示条等于没提示(2026-12-03)。
        bring_to_front(&app);
        push_badge(&app);
        return Ok(json!({
            "ok": true,
            "action": "handoff",
            "control": control_snapshot(),
            "awaitingUser": true,
            "openedPage": opened_page,
            "hint": "控制权已交给用户。等用户点「我已完成」,或调用 action='resume' 收回后再继续。",
        }));
    }
    if action == "resume" {
        // 用户主动接管期间,AI 不得用 resume 抢回控制权(2026-12-03):否则「接管」是假的,
        // 用户点一下、AI 下一条 resume 就把它顶掉。只有 AI 自己交出去的(waiting_user)
        // 才允许 AI 收回;user_taken 必须由用户点「交还 AI」。
        if is_user_owned() {
            return Ok(json!({
                "ok": false,
                "code": "USER_TAKEOVER",
                "error": "用户已接管,resume 不能单方面抢回控制权。等用户点「交还 AI」。",
                "control": control_snapshot(),
            }));
        }
        mark_operating("resume");
        push_badge(&app);
        return Ok(json!({"ok": true, "action": "resume", "control": control_snapshot()}));
    }
    if action == "confirm" {
        // 页内确认(2026-12-05):AI 在执行敏感动作前,请用户在页面顶部点一次
        // 「同意执行」。只接受具体的页面动作,不接受只读/交收权动作 —— 那些
        // 要么无需点头,要么本身就是"请用户接手"。
        if is_user_owned() {
            return Ok(json!({
                "ok": false,
                "code": "USER_TAKEOVER",
                "error": "用户已接管,不能再发页内确认。等用户点「交还 AI」。",
                "control": control_snapshot(),
            }));
        }
        if awaiting_user() {
            return Ok(json!({
                "ok": false,
                "code": "AWAITING_USER",
                "error": "AI 已在等用户完成当前步骤,不能再叠加一个确认。等用户点「我已完成」或 resume。",
                "control": control_snapshot(),
            }));
        }
        let target_action = p_str(&params, "targetAction")
            .ok_or_else(|| "confirm 缺少 targetAction(要确认的动作名)".to_string())?;
        if !is_confirmable_action(&target_action) {
            return Err(format!(
                "动作 {target_action} 不需要页内确认(只读、交收权或 confirm 自身)"
            ));
        }
        let target_params = params
            .get("targetParams")
            .cloned()
            .unwrap_or_else(|| json!({}));
        if !target_params.is_object() {
            return Err("confirm 的 targetParams 必须是对象".to_string());
        }
        let target = confirm_target(&target_action, &target_params);
        let message = p_str(&params, "message").unwrap_or_else(|| {
            format!("AI 想执行「{target_action}」这一步,请确认目标无误后允许。")
        });
        // 等待上限可由模型指定(钳位 5..180 秒):自检要用短上限才跑得动超时分支,
        // 真实场景也允许给"慢一点"的站点多留时间。
        let wait_secs = clamp_wait_secs(params.get("waitSecs").and_then(Value::as_u64));
        ensure_confirm_page(&app).await?;
        if !begin_confirm(&target_action, &target, &message, wait_secs) {
            // 已有一张条在等:覆盖会让前一个等待者永远等不到结果、只能干等超时。
            return Ok(json!({
                "ok": false,
                "action": "confirm",
                "approved": false,
                "code": "CONFIRM_BUSY",
                "error": "已有一张确认条在等用户点击。先让用户处理它(「同意执行」/「我自己来」)或等它超时,再发起新的确认。",
                "control": control_snapshot(),
            }));
        }
        // 确认期间按「等你操作」挡 AI 的其它页面动作;message 留空,
        // 让页面只显示确认条,不叠一条重复的提示条。
        mark_waiting(None);
        bring_to_front(&app);
        push_badge(&app);

        loop {
            if let Some(result) = confirm_decision() {
                match result {
                    Ok(true) => {
                        mark_operating("confirm");
                        push_badge(&app);
                        return Ok(json!({
                            "ok": true,
                            "action": "confirm",
                            "approved": true,
                            "control": control_snapshot(),
                            "hint": "用户已同意。现在带 preApproved=true 执行原动作(120 秒内、同一目标、只能用一次)。",
                        }));
                    }
                    Ok(false) => {
                        // 兜底:当前 confirm_decision 只在同意时返回 Ok(true),
                        // 未来若改成三态,这里按拒绝处理,不能让 match 漏项。
                        push_badge(&app);
                        return Ok(json!({
                            "ok": false,
                            "action": "confirm",
                            "approved": false,
                            "code": "CONFIRM_REJECTED",
                            "error": "用户没有同意这一步,AI 必须停手。",
                            "control": control_snapshot(),
                        }));
                    }
                    Err(code) => {
                        if code == "CONFIRM_TIMEOUT" {
                            // 超时不是"用户拒绝",把控制态收回待命,AI 可重试或 handoff。
                            apply_user_control(false, true);
                        }
                        push_badge(&app);
                        let msg = if code == "CONFIRM_TIMEOUT" {
                            format!(
                                "等用户确认超时({wait_secs} 秒),没有执行。可以重新 confirm 或 handoff。"
                            )
                        } else {
                            "用户选择了自己完成这一步,AI 必须停手,等用户点「我已完成」。"
                                .to_string()
                        };
                        return Ok(json!({
                            "ok": false,
                            "action": "confirm",
                            "approved": false,
                            "code": code,
                            "error": msg,
                            "control": control_snapshot(),
                        }));
                    }
                }
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }
    // 工作流元操作(录制开关/状态/列表/查看/删除)不碰页面,也不需要控制权;
    // 只有 operation=run 才走下面的控制权校验与页面执行链路。
    if action == "workflow" {
        let op = p_str(&params, "operation")
            .unwrap_or_else(|| "status".to_string())
            .trim()
            .to_ascii_lowercase();
        if op != "run" {
            return Ok(match op.as_str() {
                "status" | "list" => {
                    let mut out = workflows::workflow_status();
                    out["ok"] = json!(true);
                    out["action"] = json!("workflow");
                    out["operation"] = json!(op);
                    out
                }
                "get" => workflows::workflow_get(&p_str(&params, "id").or_else(|| p_str(&params, "name")).unwrap_or_default()),
                "delete" => workflows::workflow_delete(&p_str(&params, "id").unwrap_or_default()),
                "record_start" => workflows::workflow_start(&params),
                "record_stop" => workflows::workflow_stop(&params),
                "update" => workflows::workflow_update(&params),
                "schedule" => workflows::workflow_schedule(&params),
                other => json!({
                    "ok": false, "action": "workflow", "operation": other,
                    "code": "PARAM_INVALID",
                    "error": format!("workflow 不支持的操作: {other}(可用 status/list/get/record_start/record_stop/run/delete/update/schedule)"),
                }),
            });
        }
    }
    // 只读动作放行(2026-12-03):`state`/`control` 不改页面、不抢控制权,是 AI 判断
    // "现在到哪一步了"的唯一手段 —— 用户接管期间连这个都拦,AI 就彻底瞎了,
    // 也无法在用户交还后判断该不该继续。文档早已承诺"除 state/control 外一律拦",
    // 原来代码把这两枚一起拦掉了,与文档不符。
    // 只读观测动作在用户接管或等待用户时也放行(见 is_readonly_action):
    // 它们不改页面、不抢控制权,只会帮 AI 看清现状;放行不破坏「接管后 AI 停手」。
    let read_only = is_readonly_action(&action);
    if !read_only && is_user_owned() {
        return Ok(json!({
            "ok": false,
            "code": "USER_TAKEOVER",
            "error": "用户已接管内置浏览器,AI 动作已暂停。等用户点「交还 AI」后再继续。",
            "control": control_snapshot(),
        }));
    }
    if !read_only && awaiting_user() {
        return Ok(json!({
            "ok": false,
            "code": "AWAITING_USER",
            "error": "AI 已交权,正在等用户完成当前步骤。用户点「我已完成」或调用 action='resume' 后再继续。",
            "control": control_snapshot(),
        }));
    }
    // preApproved 不再等于"模型自批"(2026-12-05):必须先在页内点过「同意执行」。
    // 凭据绑定动作+目标、120 秒有效、一次性;没有凭据就引导模型先走 confirm。
    // 只读动作没有确认入口,也不消费凭据。
    let pre_approved = params
        .get("preApproved")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    if pre_approved && !read_only {
        let target = confirm_target(&action, &params);
        if let Err((code, msg)) = consume_grant(&action, &target) {
            return Ok(json!({
                "ok": false,
                "code": code,
                "error": msg,
                "control": control_snapshot(),
                "confirm": confirm_public(),
            }));
        }
    }
    if !read_only {
        mark_operating(&action);
        push_badge(&app);
    }

    // 停靠层优先:有 dock 标签时,所有页面级动作都落 main 窗右侧工作区的子 webview。
    let dock_tabs = dock::has_tabs(&app);
    let window_open = app.get_window(BROWSER_WINDOW_LABEL).is_some();
    let is_page_action = !matches!(
        action.as_str(),
        "state"
            | "navigate"
            | "new_tab"
            | "request_rules"
            | "clipboard"
            | "emulate"
            | "wait_for_download"
            | "workflow"
    );
    if !dock_tabs && !window_open && is_page_action {
        return Err("内置浏览器窗口未打开".to_string());
    }
    if dock_tabs || window_open {
        resume_active(&app);
        agent_tools::dialog_sync_to_page(&app, dock_tabs).await;
    }

    match action.as_str() {
        "state" => {
            let state = if dock_tabs {
                dock::state_json(&app)
            } else {
                serde_json::to_value(embedded_browser_state(app.clone())).unwrap_or(Value::Null)
            };
            let open = state.get("open").and_then(Value::as_bool).unwrap_or(false);
            // 2026-12-04 真机自检抓到的真缺陷:旧判据只看 `open`(独立浏览器窗口是否打开),
            // 而**停靠形态**下 `dock_tabs=true`、`open=false` —— 于是默认形态里 `state`
            // 永远返回 `page:null`,AI 看不到标题/URL/正文,后续 click 只能盲猜。
            // 判据改成"有没有可执行的活动页":停靠标签与独立窗口都算。
            let has_page = dock_tabs || open;
            let page = if has_page {
                page_info_best(&app, dock_tabs).await
            } else {
                Value::Null
            };
            Ok(json!({
                "ok": true,
                "window": state,
                "page": page,
                "control": control_snapshot(),
                "lastDialog": agent_tools::dialog_snapshot().get("last").cloned().unwrap_or(Value::Null),
                "timeline": agent_tools::timeline_recent(5),
            }))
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
        "click" => do_click(&app, dock_tabs, &params).await,
        "type" => do_type(&app, dock_tabs, &params).await,
        "hover" => do_hover(&app, dock_tabs, &params).await,
        "select_option" => do_select_option(&app, dock_tabs, &params).await,
        "fill_form" => do_fill_form(&app, dock_tabs, &params).await,
        "storage" => do_storage(&app, dock_tabs, &params).await,
        "library" => do_library(&app, dock_tabs, &params).await,
        "request_rules" => do_request_rules(&params),
        "selection" => do_selection(&app, dock_tabs, &params).await,
        "highlight" => do_highlight(&app, dock_tabs, &params).await,
        "clipboard" => do_clipboard(&params).await,
        "inspect" => do_inspect(&app, dock_tabs, &params).await,
        "audit" => do_audit(&app, dock_tabs, &params).await,
        "emulate" => {
            if !dock_tabs {
                do_emulate_standalone(&app, &params).await
            } else {
                dock::embedded_browser_dock_emulate(app.clone(), params.clone()).await
            }
        }
        "wait_for_download" => do_wait_for_download(&app, dock_tabs, &params).await,
        "workflow" => do_workflow_run(&app, &params).await,
        "press_key" => do_press_key(&app, dock_tabs, &params).await,
        "get_attribute" => do_get_attribute(&app, dock_tabs, &params).await,
        "snapshot" => do_snapshot(&app, dock_tabs, &params).await,
        "drag" => do_drag(&app, dock_tabs, &params).await,
        "upload_file" => do_upload_file(&app, dock_tabs, &params).await,
        "console_messages" => do_console_messages(&app, dock_tabs, &params).await,
        "network_requests" => do_network_requests(&app, dock_tabs, &params).await,
        "network_har" => do_network_har(&app, dock_tabs, &params).await,
        "dialog" => {
            let result = agent_tools::dialog_command(&params);
            // 弹窗策略是页内同步引擎裁决的：命令一改宿主状态就立刻重新下发到活动页，
            // 不等到下一个动作，避免页面里定时脚本先弹出时还拿旧规则。
            if dock_tabs || window_open {
                agent_tools::dialog_sync_to_page(&app, dock_tabs).await;
            }
            Ok(result)
        }
        "history" => {
            let limit = p_u64(&params, "limit").unwrap_or(20).clamp(1, 60) as usize;
            Ok(json!({
                "ok": true,
                "action": "history",
                "actions": agent_tools::timeline_recent(limit),
                "control": control_snapshot(),
            }))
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
            let (mut result, target, _) = agent_tools::eval_script_for(
                &app,
                dock_tabs,
                &params,
                &extract_dom_script(selector.as_deref(), &attrs, max_nodes),
                Duration::from_millis(10000),
            )
            .await?;
            if let Some(t) = &target {
                result["frameId"] = json!(t.frame_id);
                result["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
            }
            Ok(result)
        }
        "extract_data" => do_extract_data(&app, dock_tabs, &params).await,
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
            let (mut result, target, wv) = agent_tools::eval_script_for(
                &app,
                dock_tabs,
                &params,
                &scroll_script(&direction, amount, selector.as_deref()),
                Duration::from_millis(8000),
            )
            .await?;
            if result.get("ok").and_then(Value::as_bool) == Some(true) {
                if let Some(cur) = result.get("cursor") {
                    let x = cur.get("x").and_then(Value::as_f64).unwrap_or(0.0);
                    let y = cur.get("y").and_then(Value::as_f64).unwrap_or(0.0);
                    agent_tools::pulse_at(&wv, "scroll", x, y);
                }
            }
            if let Some(obj) = result.as_object_mut() {
                obj.remove("cursor");
            }
            if let Some(t) = &target {
                result["frameId"] = json!(t.frame_id);
                result["frameUrl"] = json!(agent_tools::sanitize_frame_url(&t.url));
            }
            Ok(result)
        }
        "frames" => agent_tools::frames_action(&app, dock_tabs).await,
        "wait_for_element" => do_wait_for_element(&app, dock_tabs, &params).await,
        "wait_for" => do_wait_for(&app, dock_tabs, &params).await,
        "wait_for_response" => do_wait_for_response(&app, dock_tabs, &params).await,
        "screenshot" => do_screenshot(&app, dock_tabs, &params).await,
        "new_tab" => {
            let url = p_str(&params, "url");
            if let Some(ref u) = url {
                if !is_browsable_url(u) {
                    return Err("内置浏览器只支持 http/https 地址".to_string());
                }
            }
            let state = dock::new_tab(&app, url)?;
            resume_active(&app);
            // 新标签是另一份 webview,胶囊是自己 JS 里的初始 idle —— 不推一次,
            // 切过去看就是"没有 AI"的空白态(2026-12-03)。
            push_badge(&app);
            Ok(json!({"ok": true, "action": "new_tab", "window": state}))
        }
        "switch_tab" => {
            let id = p_u64(&params, "tabId")
                .or_else(|| p_u64(&params, "index").and_then(|i| dock::tab_id_at(&app, i as usize)))
                .ok_or_else(|| "switch_tab 需要 tabId 或 index".to_string())?;
            if dock_tabs {
                dock::switch_tab(&app, id)?;
                resume_active(&app);
                // 每个 webview 的胶囊是各自 JS 里的状态:切过去必须推一次快照,
                // 否则新标签显示的是初始 idle,与真实控制态脱节(2026-12-03)。
                push_badge(&app);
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
            push_badge(&app);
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
        "tabs" => {
            let op = p_str(&params, "operation").unwrap_or_else(|| "list".to_string());
            let tab_id = p_u64(&params, "tabId")
                .or_else(|| p_u64(&params, "index").and_then(|i| dock::tab_id_at(&app, i as usize)))
                .or_else(|| dock::state_json(&app).get("active").and_then(Value::as_u64));
            match op.as_str() {
                "list" => Ok(json!({
                    "ok": true,
                    "action": "tabs",
                    "operation": "list",
                    "window": dock::state_json(&app),
                    "matches": dock::search_tabs(&app, ""),
                })),
                "search" => {
                    let q = p_str(&params, "query").unwrap_or_default();
                    let matches = dock::search_tabs(&app, &q);
                    Ok(json!({"ok": true, "action": "tabs", "operation": "search", "query": q, "matches": matches}))
                }
                "new" => {
                    let url = p_str(&params, "url");
                    let container = p_str(&params, "container");
                    let app2 = app.clone();
                    let value = tauri::async_runtime::spawn_blocking(move || {
                        dock::new_tab_in_container(&app2, url, container)
                    })
                    .await
                    .map_err(|e| format!("新建标签任务失败: {e}"))??;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "new", "window": value}))
                }
                "switch" => {
                    let id = tab_id.ok_or_else(|| "tabs switch 需要 tabId 或 index".to_string())?;
                    if dock_tabs {
                        dock::switch_tab(&app, id)?;
                    } else {
                        handle_sentinel(app.clone(), SentinelAction::Switch(id)).await;
                    }
                    Ok(json!({"ok": true, "action": "tabs", "operation": "switch", "tabId": id, "window": dock::state_json(&app)}))
                }
                "close" => {
                    let id = tab_id.ok_or_else(|| "tabs close 需要 tabId 或 index".to_string())?;
                    dock::close_tab(&app, id)?;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "close", "tabId": id, "window": dock::state_json(&app)}))
                }
                "reopen" => {
                    let app2 = app.clone();
                    let value = tauri::async_runtime::spawn_blocking(move || dock::reopen_closed_tab(&app2))
                        .await
                        .map_err(|e| format!("重新打开标签任务失败: {e}"))??;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "reopen", "window": value}))
                }
                "duplicate" => {
                    let app2 = app.clone();
                    let value = tauri::async_runtime::spawn_blocking(move || dock::duplicate_tab(&app2, tab_id))
                        .await
                        .map_err(|e| format!("复制标签任务失败: {e}"))??;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "duplicate", "window": value}))
                }
                "close_others" => {
                    let keep = p_u64(&params, "tabId");
                    let value = dock::close_other_tabs(&app, keep)?;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "close_others", "window": value}))
                }
                "close_right" => {
                    let from = p_u64(&params, "tabId");
                    let value = dock::close_tabs_to_right(&app, from)?;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "close_right", "window": value}))
                }
                "mute" | "unmute" | "toggle-mute" | "pin" | "unpin" | "toggle-pin" => {
                    let id = tab_id.ok_or_else(|| format!("tabs {op} 需要 tabId 或 index"))?;
                    dock::embedded_browser_dock_tab_action(app.clone(), id, op.clone())?;
                    Ok(json!({"ok": true, "action": "tabs", "operation": op, "tabId": id, "window": dock::state_json(&app)}))
                }
                "reorder" => {
                    let ids: Vec<u64> = params
                        .get("ids")
                        .and_then(Value::as_array)
                        .map(|arr| arr.iter().filter_map(Value::as_u64).collect())
                        .unwrap_or_default();
                    if ids.is_empty() {
                        return Err("tabs reorder 需要 ids 数组（目标顺序的 tabId 列表）".to_string());
                    }
                    dock::embedded_browser_dock_reorder_tabs(app.clone(), ids)?;
                    Ok(json!({"ok": true, "action": "tabs", "operation": "reorder", "window": dock::state_json(&app)}))
                }
                other => Err(format!("tabs 不支持的 operation: {other}")),
            }
        }
        "containers" => {
            let op = p_str(&params, "operation").unwrap_or_else(|| "list".to_string());
            match op.as_str() {
                "list" => Ok(json!({"ok": true, "action": "containers", "operation": "list", "data": dock::embedded_browser_dock_containers(app.clone())})),
                "create" => {
                    let name = p_str(&params, "name").ok_or_else(|| "containers create 需要 name".to_string())?;
                    let data = dock::embedded_browser_dock_container_create(app.clone(), name)?;
                    Ok(json!({"ok": true, "action": "containers", "operation": "create", "data": data}))
                }
                "rename" => {
                    let id = p_str(&params, "id").ok_or_else(|| "containers rename 需要 id".to_string())?;
                    let name = p_str(&params, "name").ok_or_else(|| "containers rename 需要 name".to_string())?;
                    let data = dock::embedded_browser_dock_container_rename(app.clone(), id, name)?;
                    Ok(json!({"ok": true, "action": "containers", "operation": "rename", "data": data}))
                }
                "update" => {
                    let id = p_str(&params, "id").ok_or_else(|| "containers update 需要 id".to_string())?;
                    let proxy_port = match params.get("proxyPort") {
                        Some(Value::Number(n)) => Some(
                            n.as_u64()
                                .filter(|v| (1..=65535).contains(v))
                                .ok_or_else(|| "containers update proxyPort 需在 1-65535 之间".to_string())?
                                as u16,
                        ),
                        Some(Value::String(raw)) => {
                            let trimmed = raw.trim();
                            if trimmed.is_empty() {
                                None
                            } else {
                                Some(
                                    trimmed
                                        .parse::<u16>()
                                        .ok()
                                        .filter(|v| *v > 0)
                                        .ok_or_else(|| "containers update proxyPort 需在 1-65535 之间".to_string())?,
                                )
                            }
                        }
                        _ => None,
                    };
                    let data = dock::embedded_browser_dock_container_update(
                        app.clone(),
                        id,
                        p_str(&params, "userAgent"),
                        p_str(&params, "timezone"),
                        p_str(&params, "locale"),
                        p_str(&params, "cpuCores"),
                        p_str(&params, "deviceMemory"),
                        p_str(&params, "storageQuotaMb"),
                        p_str(&params, "webglVendor"),
                        p_str(&params, "webglRenderer"),
                        p_str(&params, "screenWidth"),
                        p_str(&params, "screenHeight"),
                        p_str(&params, "devicePixelRatio"),
                        p_str(&params, "screenColorDepth"),
                        params.get("canvasNoise").and_then(Value::as_bool),
                        params.get("textMetricsNoise").and_then(Value::as_bool),
                        params.get("audioNoise").and_then(Value::as_bool),
                        p_str(&params, "audioSampleRate"),
                        p_str(&params, "mediaCodecProfile"),
                        params.get("webglNoise").and_then(Value::as_bool),
                        params.get("clientRectsNoise").and_then(Value::as_bool),
                        p_str(&params, "platform"),
                        params.get("disableWebRtc").and_then(Value::as_bool),
                        p_str(&params, "maxTouchPoints"),
                        p_str(&params, "doNotTrack"),
                        p_str(&params, "pluginsMode"),
                        p_str(&params, "cameraCount"),
                        p_str(&params, "microphoneCount"),
                        p_str(&params, "speakerCount"),
                        p_str(&params, "geoLatitude"),
                        p_str(&params, "geoLongitude"),
                        p_str(&params, "geoAccuracy"),
                        p_str(&params, "batteryLevel"),
                        params.get("batteryCharging").and_then(Value::as_bool),
                        params.get("disableSensors").and_then(Value::as_bool),
                        p_str(&params, "connectionType"),
                        params.get("disableGpu").and_then(Value::as_bool),
                        p_str(&params, "lanIp"),
                        p_str(&params, "webrtcPublicIp"),
                        p_str(&params, "fontProfile"),
                        p_str(&params, "speechVoices"),
                        p_str(&params, "webgpuProfile"),
                        p_str(&params, "keyboardLayout"),
                        p_str(&params, "colorScheme"),
                        p_str(&params, "reducedMotion"),
                        p_str(&params, "contrast"),
                        p_str(&params, "reducedTransparency"),
                        p_str(&params, "forcedColors"),
                        p_str(&params, "invertedColors"),
                p_str(&params, "colorGamut"),
                p_str(&params, "dynamicRange"),
                p_str(&params, "prefersReducedData"),
                        p_str(&params, "notificationPermission"),
                        p_str(&params, "cameraPermission"),
                        p_str(&params, "microphonePermission"),
                        p_str(&params, "clipboardPermission"),
                        Some(p_bool(&params, "clearEnvironment", false)),
                        p_str(&params, "proxyProtocol"),
                        p_str(&params, "proxyHost"),
                        proxy_port,
                        p_str(&params, "proxyUsername"),
                        p_str(&params, "proxyPassword"),
                        Some(p_bool(&params, "clearProxy", false)),
                    )?;
                    Ok(json!({"ok": true, "action": "containers", "operation": "update", "data": data}))
                }
                "check_proxy" => {
                    let id = p_str(&params, "id")
                        .unwrap_or_else(|| dock::active_container_id(&app));
                    let proxy_port = match params.get("proxyPort") {
                        None | Some(Value::Null) => None,
                        Some(Value::Number(n)) => Some(
                            n.as_u64()
                                .filter(|v| (1..=65535).contains(v))
                                .ok_or_else(|| "containers check_proxy proxyPort 需在 1-65535 之间".to_string())?
                                as u16,
                        ),
                        Some(Value::String(raw)) if raw.trim().is_empty() => None,
                        Some(Value::String(raw)) => Some(
                            raw.trim()
                                .parse::<u16>()
                                .ok()
                                .filter(|v| *v > 0)
                                .ok_or_else(|| "containers check_proxy proxyPort 需在 1-65535 之间".to_string())?,
                        ),
                        _ => return Err("containers check_proxy proxyPort 需在 1-65535 之间".to_string()),
                    };
                    let data = dock::embedded_browser_dock_proxy_check(
                        app.clone(),
                        Some(id.clone()),
                        p_str(&params, "proxyProtocol"),
                        p_str(&params, "proxyHost"),
                        proxy_port,
                        p_str(&params, "proxyUsername"),
                        p_str(&params, "proxyPassword"),
                        p_str(&params, "lang"),
                    )
                    .await?;
                    Ok(json!({"ok": true, "action": "containers", "operation": "check_proxy", "id": id, "result": data}))
                }
                "select" => {
                    let id = p_str(&params, "id").ok_or_else(|| "containers select 需要 id".to_string())?;
                    let data = dock::embedded_browser_dock_container_select(app.clone(), id)?;
                    Ok(json!({"ok": true, "action": "containers", "operation": "select", "data": data}))
                }
                "delete" => {
                    let id = p_str(&params, "id").ok_or_else(|| "containers delete 需要 id".to_string())?;
                    let data = dock::embedded_browser_dock_container_delete(app.clone(), id)?;
                    Ok(json!({"ok": true, "action": "containers", "operation": "delete", "data": data}))
                }
                other => Err(format!("containers 不支持的 operation: {other}")),
            }
        }
        "zoom" => {
            let action_name = p_str(&params, "action").unwrap_or_else(|| "get".to_string());
            let cmd = if action_name == "set" {
                let percent = params
                    .get("percent")
                    .and_then(Value::as_f64)
                    .ok_or_else(|| "zoom set 需要 percent（如 125）".to_string())?;
                format!("set:{percent}")
            } else {
                action_name.clone()
            };
            let factor = dock::embedded_browser_dock_zoom(app.clone(), cmd)?;
            Ok(json!({"ok": true, "action": "zoom", "operation": action_name, "zoom": factor, "percent": (factor * 100.0).round()}))
        }
        "find" => {
            let clear = p_bool(&params, "clear", false);
            let text = if clear {
                String::new()
            } else {
                p_str(&params, "text").ok_or_else(|| "find 需要 text（清空高亮传 clear=true）".to_string())?
            };
            let forward = p_bool(&params, "forward", true);
            let match_case = p_bool(&params, "matchCase", false);
            let mut out = dock::embedded_browser_dock_find(app.clone(), text, Some(forward), Some(match_case)).await?;
            if let Some(obj) = out.as_object_mut() {
                obj.insert("ok".to_string(), json!(true));
                obj.insert("action".to_string(), json!("find"));
            }
            Ok(out)
        }
        "reader" => {
            let want = params.get("enabled").and_then(Value::as_bool);
            let dark = params.get("dark").and_then(Value::as_bool);
            let enabled = dock::embedded_browser_dock_reader_set(app.clone(), want, dark).await?;
            Ok(json!({"ok": true, "action": "reader", "enabled": enabled}))
        }
        "translate" => {
            let target_lang = p_str(&params, "targetLang");
            let mut out = dock::embedded_browser_dock_translate_page(app.clone(), target_lang).await?;
            if let Some(obj) = out.as_object_mut() {
                obj.insert("ok".to_string(), json!(true));
                obj.insert("action".to_string(), json!("translate"));
            }
            Ok(out)
        }
        "print" => {
            dock::embedded_browser_dock_print(app.clone())?;
            Ok(json!({"ok": true, "action": "print"}))
        }
        "print_pdf" => {
            let path = p_str(&params, "path").ok_or_else(|| "print_pdf 需要 path".to_string())?;
            let landscape = params.get("landscape").and_then(Value::as_bool);
            let print_background = params.get("printBackground").and_then(Value::as_bool);
            let scale = params.get("scale").and_then(Value::as_f64);
            let overwrite = params.get("overwrite").and_then(Value::as_bool);
            let mut out = dock::embedded_browser_dock_print_pdf(
                app.clone(),
                path,
                landscape,
                print_background,
                scale,
                overwrite,
            )
            .await?;
            if let Some(obj) = out.as_object_mut() {
                obj.insert("action".to_string(), json!("print_pdf"));
            }
            Ok(out)
        }
        "page_source" => {
            let source = dock::embedded_browser_dock_page_source(app.clone()).await?;
            let max_chars = p_u64(&params, "maxChars").unwrap_or(20000).clamp(1, 200000) as usize;
            let total_chars = source.chars().count();
            let mut saved_to: Option<String> = None;
            if let Some(path) = p_str(&params, "saveTo") {
                let p = std::path::PathBuf::from(path.trim());
                if path.trim().is_empty() {
                    return Err("page_source saveTo 路径不能为空".to_string());
                }
                if let Some(parent) = p.parent() {
                    let _ = std::fs::create_dir_all(parent);
                }
                std::fs::write(&p, source.as_bytes())
                    .map_err(|e| format!("写入页面源码失败: {e}"))?;
                saved_to = Some(p.to_string_lossy().to_string());
            }
            let truncated = total_chars > max_chars;
            let content: String = if truncated {
                source.chars().take(max_chars).collect()
            } else {
                source.clone()
            };
            Ok(json!({
                "ok": true,
                "action": "page_source",
                "url": dock::current_url(&app),
                "bytes": source.len(),
                "chars": total_chars,
                "truncated": truncated,
                "savedTo": saved_to,
                "content": content,
            }))
        }
        "page_markdown" => do_page_markdown(&app, dock_tabs, &params).await,
        "session" => do_session(&app, dock_tabs, &params).await,
        "save_page" => {
            let path = p_str(&params, "path").ok_or_else(|| "save_page 需要 path（.mhtml/.mht 保存含资源归档，.html 保存渲染后 HTML）".to_string())?;
            let message = dock::embedded_browser_dock_save_page(app.clone(), path.clone()).await?;
            Ok(json!({"ok": true, "action": "save_page", "path": path, "message": message}))
        }
        "downloads" => {
            let op = p_str(&params, "operation").unwrap_or_else(|| "list".to_string());
            match op.as_str() {
                "list" => {
                    let data = dock::embedded_browser_dock_downloads(app.clone()).await;
                    Ok(json!({"ok": true, "action": "downloads", "operation": "list", "data": data}))
                }
                "clear" => {
                    let data = dock::embedded_browser_dock_downloads_clear(app.clone());
                    Ok(json!({"ok": true, "action": "downloads", "operation": "clear", "data": data}))
                }
                "pause" | "resume" | "cancel" => {
                    let id = p_str(&params, "id").ok_or_else(|| format!("downloads {op} 需要 id"))?;
                    let data = dock::embedded_browser_dock_download_action(app.clone(), id, op.clone()).await?;
                    Ok(json!({"ok": true, "action": "downloads", "operation": op, "data": data}))
                }
                "open" | "reveal" => {
                    let path = p_str(&params, "path").ok_or_else(|| format!("downloads {op} 需要 path"))?;
                    if op == "open" {
                        dock::embedded_browser_dock_open_download(path)?;
                    } else {
                        dock::embedded_browser_dock_reveal_download(path)?;
                    }
                    Ok(json!({"ok": true, "action": "downloads", "operation": op}))
                }
                other => Err(format!("downloads 不支持的 operation: {other}")),
            }
        }
        "permissions" => {
            let op = p_str(&params, "operation").unwrap_or_else(|| "list".to_string());
            match op.as_str() {
                "list" => {
                    let data = dock::embedded_browser_dock_permissions(app.clone());
                    Ok(json!({"ok": true, "action": "permissions", "operation": "list", "data": data}))
                }
                "set" => {
                    let origin = p_str(&params, "origin").filter(|s| !s.trim().is_empty()).unwrap_or_else(|| dock::current_origin(&app));
                    if origin.is_empty() {
                        return Err("permissions set 需要 origin（当前没有活动站点）".to_string());
                    }
                    let kind = p_str(&params, "kind").ok_or_else(|| "permissions set 需要 kind（camera/microphone/geolocation/notifications/clipboard/...）".to_string())?;
                    let allowed = params
                        .get("allowed")
                        .and_then(Value::as_bool)
                        .ok_or_else(|| "permissions set 需要 allowed（true/false）".to_string())?;
                    dock::embedded_browser_dock_permission_set(app.clone(), origin.clone(), kind.clone(), allowed)?;
                    Ok(json!({"ok": true, "action": "permissions", "operation": "set", "origin": origin, "kind": kind, "allowed": allowed}))
                }
                "clear" => {
                    let origin = p_str(&params, "origin").filter(|s| !s.trim().is_empty());
                    dock::embedded_browser_dock_permission_clear(app.clone(), origin.clone())?;
                    Ok(json!({"ok": true, "action": "permissions", "operation": "clear", "origin": origin}))
                }
                "decide" => {
                    let id = p_str(&params, "id").ok_or_else(|| "permissions decide 需要待处理的请求 id".to_string())?;
                    let decision = p_str(&params, "decision").ok_or_else(|| "permissions decide 需要 decision（allow-once/always/deny）".to_string())?;
                    dock::embedded_browser_dock_permission_decide(app.clone(), id.clone(), decision.clone())?;
                    Ok(json!({"ok": true, "action": "permissions", "operation": "decide", "id": id, "decision": decision}))
                }
                other => Err(format!("permissions 不支持的 operation: {other}")),
            }
        }
        "clear_data" => {
            let target = p_str(&params, "target").unwrap_or_else(|| "site".to_string());
            let data = match target.as_str() {
                "site" => dock::embedded_browser_dock_clear_site_data(app.clone()).await?,
                "origin" => {
                    let origin = p_str(&params, "origin").filter(|s| !s.trim().is_empty());
                    dock::embedded_browser_dock_clear_origin_data(app.clone(), origin).await?
                }
                "autofill" => dock::embedded_browser_dock_clear_autofill(app.clone()).await?,
                other => return Err(format!("clear_data 不支持 target: {other}（可选 site/origin/autofill）")),
            };
            Ok(json!({"ok": true, "action": "clear_data", "target": target, "data": data}))
        }
        "extensions" => {
            let op = p_str(&params, "operation").unwrap_or_else(|| "list".to_string());
            match op.as_str() {
                "list" => {
                    let list = dock::embedded_browser_dock_extensions_list(app.clone()).await?;
                    Ok(json!({"ok": true, "action": "extensions", "operation": "list", "extensions": serde_json::to_value(list).unwrap_or(Value::Null)}))
                }
                "add" | "install" => {
                    let path = p_str(&params, "path").ok_or_else(|| "extensions add 需要本地未打包扩展文件夹 path".to_string())?;
                    let info = dock::embedded_browser_dock_extension_add(app.clone(), path).await?;
                    Ok(json!({"ok": true, "action": "extensions", "operation": "add", "extension": serde_json::to_value(info).unwrap_or(Value::Null)}))
                }
                "enable" | "disable" => {
                    let id = p_str(&params, "id").ok_or_else(|| format!("extensions {op} 需要 id"))?;
                    let enabled = op == "enable";
                    dock::embedded_browser_dock_extension_set_enabled(app.clone(), id.clone(), enabled).await?;
                    Ok(json!({"ok": true, "action": "extensions", "operation": op, "id": id, "enabled": enabled}))
                }
                "remove" => {
                    let id = p_str(&params, "id").ok_or_else(|| "extensions remove 需要 id".to_string())?;
                    dock::embedded_browser_dock_extension_remove(app.clone(), id.clone()).await?;
                    Ok(json!({"ok": true, "action": "extensions", "operation": "remove", "id": id}))
                }
                "open" | "popup" | "options" => {
                    let id = p_str(&params, "id").ok_or_else(|| "extensions open 需要 id".to_string())?;
                    let kind = if op == "popup" {
                        "popup".to_string()
                    } else if op == "options" {
                        "options".to_string()
                    } else {
                        p_str(&params, "kind").unwrap_or_else(|| "popup".to_string())
                    };
                    let data = dock::embedded_browser_dock_extension_open_page(app.clone(), id.clone(), kind.clone()).await?;
                    Ok(json!({"ok": true, "action": "extensions", "operation": "open", "id": id, "kind": kind, "data": data}))
                }
                other => Err(format!("extensions 不支持的 operation: {other}")),
            }
        }
        "site_mode" => {
            let op = p_str(&params, "operation").unwrap_or_else(|| "get".to_string());
            match op.as_str() {
                "get" => {
                    let data = dock::embedded_browser_dock_get_site_mode(app.clone());
                    Ok(json!({"ok": true, "action": "site_mode", "operation": "get", "data": data}))
                }
                "set" => {
                    let mobile = params
                        .get("mobile")
                        .and_then(Value::as_bool)
                        .ok_or_else(|| "site_mode set 需要 mobile（true=移动版，false=桌面版）".to_string())?;
                    let data = dock::embedded_browser_dock_set_site_mode(app.clone(), mobile).await?;
                    Ok(json!({"ok": true, "action": "site_mode", "operation": "set", "data": data}))
                }
                other => Err(format!("site_mode 不支持的 operation: {other}")),
            }
        }
        "network" => {
            let num = |key: &str| -> Option<u64> {
                params.get(key).and_then(|v| {
                    v.as_u64().or_else(|| {
                        v.as_f64().filter(|n| *n >= 0.0).map(|n| n.round() as u64)
                    })
                })
            };
            let reset = params.get("reset").and_then(Value::as_bool).unwrap_or(false);
            let offline = params.get("offline").and_then(Value::as_bool);
            let data = dock::embedded_browser_dock_network_conditions(
                app.clone(),
                offline,
                num("latencyMs"),
                num("downloadKBps"),
                num("uploadKBps"),
                Some(reset),
            )
            .await?;
            Ok(json!({"ok": true, "action": "network", "data": data}))
        }
        _ => Err(format!("未实现的内置浏览器动作: {action}")),
    }
}

// ==================== 单测(纯判据) ====================

#[cfg(test)]
mod tests {
    use super::*;

    /// 控制态是进程级单例,而 Rust 测试默认多线程并行 —— 两个用例同时改它
    /// 会互相污染(实测 `control_state_machine...` 被另一个用例留成 operating)。
    /// 碰控制态的用例一律先拿这把锁。
    fn control_test_lock() -> std::sync::MutexGuard<'static, ()> {
        static LOCK: std::sync::OnceLock<std::sync::Mutex<()>> = std::sync::OnceLock::new();
        LOCK.get_or_init(|| std::sync::Mutex::new(()))
            .lock()
            .unwrap_or_else(|e| e.into_inner())
    }

    #[test]
    fn selection_highlight_clipboard_helpers_validate_inputs() {
        assert_eq!(normalize_inspect_props(Some(&json!(["color", "fontSize", "--brand-color"]))).unwrap(), vec!["color", "font-size", "--brand-color"]);
        assert!(normalize_inspect_props(Some(&json!(["bad;property"]))).is_err());
        assert!(normalize_inspect_props(Some(&json!("color"))).is_err());
        let too_many: Vec<String> = (0..41).map(|i| format!("p{i}")).collect();
        assert!(normalize_inspect_props(Some(&json!(too_many))).is_err());
        assert_eq!(normalize_download_wait_state(&json!({})).unwrap(), "completed");
        assert_eq!(normalize_download_wait_state(&json!({"state": "STARTED"})).unwrap(), "started");
        assert_eq!(normalize_download_wait_state(&json!({"state": "finished"})).unwrap(), "finished");
        assert!(normalize_download_wait_state(&json!({"state": "bogus"})).is_err());
        let item = json!({"id": "7-1-1", "fileName": "报表.csv", "url": "https://example.com/a/Report.CSV", "path": "C:\\\\Downloads\\\\报表.csv"});
        assert!(download_wait_matches(&item, Some("7-1-1"), Some("报表"), Some("report.csv"), Some("downloads")));
        assert!(!download_wait_matches(&item, Some("7-1-2"), None, None, None));
        assert!(!download_wait_matches(&item, None, Some("不存在"), None, None));
        assert_eq!(download_created_ms(&json!({"id": "7-1797871560297-3"})), Some(1_797_871_560_297));
        assert_eq!(download_created_ms(&json!({"id": "bad-id"})), None);
        assert!(!download_recent_enough(&json!({"id": "7-1-1"}), 120_000));
        assert!(download_recent_enough(&json!({"id": "7-200000-2"}), 120_000));
        assert!(!download_recent_enough(&json!({"id": 42}), 120_000));
        assert_eq!(normalize_selection_op("SELECT_ALL").unwrap(), "select_all");
        assert_eq!(normalize_selection_op("").unwrap(), "read");
        assert_eq!(normalize_selection_op("copy").unwrap(), "copy");
        assert!(normalize_selection_op("bogus").is_err());
        assert!(selection_range(&json!({"start": 5, "end": 2})).is_err());
        assert_eq!(
            selection_range(&json!({"start": "1", "end": 4})).unwrap(),
            (Some(1), Some(4))
        );
        assert_eq!(normalize_highlight_op("list").unwrap(), "list");
        assert_eq!(normalize_highlight_op("remove").unwrap(), "clear");
        assert!(normalize_highlight_op("bogus").is_err());
        assert_eq!(normalize_clipboard_op("set").unwrap(), "write");
        assert_eq!(normalize_clipboard_op("get").unwrap(), "read");
        assert!(normalize_clipboard_op("bogus").is_err());
        let rect = parse_highlight_rect(&json!({"rect": {"x": 1, "y": 2, "w": "30", "h": 40}}))
            .unwrap()
            .unwrap();
        assert_eq!(rect["w"].as_f64(), Some(30.0));
        assert!(parse_highlight_rect(&json!({"rect": {"x": 1, "y": 2, "w": 0, "h": 40}})).is_err());
        assert!(parse_highlight_rect(&json!({"rect": "bad"})).is_err());
        let (text, total, truncated) = truncate_clipboard_text("一二三四五", 4);
        assert_eq!(text, "一二三…");
        assert_eq!(total, 5);
        assert!(truncated);
        let (same, _, cut) = truncate_clipboard_text("一二三", 4);
        assert_eq!(same, "一二三");
        assert!(!cut);
        assert_eq!(normalize_audit_categories(None).unwrap(), vec!["a11y", "seo", "performance"]);
        assert_eq!(normalize_audit_categories(Some(&json!([]))).unwrap(), vec!["a11y", "seo", "performance"]);
        assert_eq!(normalize_audit_categories(Some(&json!(["seo", "SEO", " a11y "]))).unwrap(), vec!["seo", "a11y"]);
        assert_eq!(normalize_audit_categories(Some(&json!("performance,a11y"))).unwrap(), vec!["performance", "a11y"]);
        assert!(normalize_audit_categories(Some(&json!(["seo", "bogus"]))).is_err());
        assert!(normalize_audit_categories(Some(&json!([1]))).is_err());
        assert!(normalize_audit_categories(Some(&json!({"a": 1}))).is_err());
        let dom = extract_dom_script(None, &[], 10);
        assert!(dom.contains("el.closest('[id^=\"__ihui_\"]')"));
    }

    #[test]
    fn actions_are_whitelisted() {
        for a in AGENT_ACTIONS {
            assert!(!a.is_empty());
        }
        assert_eq!(AGENT_ACTIONS.len(), 65);
        for a in [
            "state", "navigate", "click", "type", "extract_dom", "scroll", "wait_for_element",
            "screenshot", "new_tab", "switch_tab", "close_tab", "back", "forward", "reload", "home",
            "control", "handoff", "resume", "confirm", "snapshot", "hover", "press_key",
            "select_option", "get_attribute", "wait_for", "wait_for_response", "console_messages", "network_requests", "network_har",
            "dialog", "upload_file", "drag", "history", "frames", "tabs", "containers", "zoom",
            "find", "reader", "translate", "print", "print_pdf", "page_source", "page_markdown", "session", "save_page",
            "downloads", "permissions", "clear_data", "extensions", "site_mode", "network",
            "extract_data", "fill_form", "storage", "library", "request_rules",
            "selection", "highlight", "clipboard",
            "inspect", "audit", "emulate", "wait_for_download", "workflow",
        ] {
            assert!(AGENT_ACTIONS.contains(&a), "缺动作 {a}");
        }
    }

    #[test]
    fn new_actions_follow_readonly_and_confirm_classification() {
        for a in [
            "snapshot",
            "extract_data",
            "get_attribute",
            "inspect",
            "audit",
            "wait_for",
            "wait_for_response",
            "wait_for_download",
            "emulate",
            "console_messages",
            "network_requests",
            "network_har",
            "page_markdown",
            "history",
            "dialog",
            "highlight",
        ] {
            assert!(!is_confirmable_action(a), "{a} 是只读观测/等待，不该弹确认条");
        }
        for a in [
            "hover",
            "press_key",
            "select_option",
            "drag",
            "upload_file",
            "type",
            "click",
            "fill_form",
            "storage",
            "library",
            "request_rules",
            "selection",
            "clipboard",
            "session",
        ] {
            assert!(is_confirmable_action(a), "{a} 会改页面/传数据，应当可确认");
        }
        for a in [
            "state",
            "control",
            "history",
            "snapshot",
            "extract_dom",
            "extract_data",
            "get_attribute",
            "inspect",
            "audit",
            "wait_for_response",
            "console_messages",
            "network_requests",
            "network_har",
            "page_markdown",
            "page_source",
        ] {
            assert!(is_readonly_action(a), "{a} 应可在用户接管期间只读观测");
        }
        for a in [
            "click",
            "type",
            "hover",
            "press_key",
            "drag",
            "upload_file",
            "dialog",
            "fill_form",
            "storage",
            "library",
            "request_rules",
            "selection",
            "highlight",
            "clipboard",
            "emulate",
            "wait_for_download",
            "session",
        ] {
            assert!(!is_readonly_action(a), "{a} 不是只读动作，接管期间必须停手");
        }
    }

    #[test]
    fn history_action_is_not_recorded_into_timeline() {
        for a in AGENT_ACTIONS {
            assert_eq!(
                should_record_action(a),
                *a != "history",
                "{a} 的时间线记录判定不符"
            );
        }
        assert!(!should_record_action(""), "被跳过的时间线动作不能写成空记录");
        for params in [json!({}), json!({"operation": "status"}), json!({"operation": "list"}), json!({"operation": "get"})] {
            assert!(!should_log_timeline_action("workflow", &params), "工作流只读查询不应写成时间线: {params}");
        }
        for params in [json!({"operation": "run"}), json!({"operation": "record_start"}), json!({"operation": "record_stop"}), json!({"operation": "delete"})] {
            assert!(should_log_timeline_action("workflow", &params), "工作流写入/回放应记录时间线: {params}");
        }
        assert!(should_log_timeline_action("click", &json!({"selector": "#go"})));
    }

    #[test]
    fn confirm_target_binds_new_locators_and_never_leaks_files() {
        let base = confirm_target("upload_file", &json!({ "ref": "el:abcd1234:1", "files": ["C:\\secret\\a.pdf"] }));
        assert!(base.contains("ref=el:abcd1234:1"));
        assert!(!base.contains("secret"), "文件路径原文泄漏: {base}");
        assert_ne!(
            base,
            confirm_target("upload_file", &json!({ "ref": "el:abcd1234:2", "files": ["C:\\secret\\a.pdf"] }))
        );
        let a = confirm_target("click", &json!({ "role": "button", "roleName": "立即支付" }));
        let b = confirm_target("click", &json!({ "role": "button", "roleName": "立即取消" }));
        assert!(a.contains("roleName=立即支付"));
        assert_ne!(a, b);
        let session_fp = confirm_target(
            "session",
            &json!({"operation": "export", "path": "C:\\Users\\secret\\session.json", "scope": "site"}),
        );
        assert!(session_fp.contains("operation=export"));
        assert!(!session_fp.contains("secret"), "登录态文件路径原文泄漏: {session_fp}");
    }

    #[test]
    fn session_helpers_parse_hosts_filter_cookies_and_validate_snapshot() {
        assert_eq!(
            host_of_url("https://App.Example.com:8443/a?b=1").as_deref(),
            Some("app.example.com")
        );
        assert_eq!(host_of_url("http://localhost:8799/flow16").as_deref(), Some("localhost"));
        assert_eq!(host_of_url("http://127.0.0.1:8799/").as_deref(), Some("127.0.0.1"));
        assert_eq!(host_of_url("https://[::1]:8443/").as_deref(), Some("[::1]"));
        assert_eq!(host_of_url("file:///tmp/x"), None);
        assert!(cookie_matches_host(&json!({"domain": ".example.com"}), "app.example.com"));
        assert!(cookie_matches_host(&json!({"domain": "localhost"}), "localhost"));
        assert!(!cookie_matches_host(&json!({"domain": "other.com"}), "app.example.com"));
        assert!(!cookie_matches_host(&json!({"domain": "example.com"}), "notexample.com"));
        let c = sanitize_session_cookie(&json!({
            "name": "sid",
            "value": "xyz",
            "domain": ".example.com",
            "path": "/",
            "httpOnly": true,
            "secure": true,
            "session": true,
            "sameSite": "Lax",
            "size": 42
        }))
        .unwrap();
        assert_eq!(c["name"], json!("sid"));
        assert_eq!(c["httpOnly"], json!(true));
        assert_eq!(c["session"], json!(true));
        assert_eq!(c["sameSite"], json!("Lax"));
        assert!(c.get("size").is_none(), "不应把 CDP 内部字段写进快照");
        let exp = sanitize_session_cookie(&json!({
            "name": "n",
            "value": "",
            "domain": "localhost",
            "path": "/",
            "session": false,
            "expires": 1800000000.0
        }))
        .unwrap();
        assert_eq!(exp["expires"], json!(1800000000.0));
        assert!(exp.get("session").is_none());
        assert_eq!(normalize_session_op("save").unwrap(), "export");
        assert_eq!(normalize_session_op("restore").unwrap(), "import");
        assert!(normalize_session_op("bogus").is_err());
        let ok = parse_session_snapshot(
            &json!({
                "format": "ihui-session",
                "version": 1,
                "host": "app.example.com",
                "cookies": [],
                "localStorage": {},
                "sessionStorage": {}
            })
            .to_string(),
        )
        .unwrap();
        assert_eq!(session_host(&ok).as_deref(), Some("app.example.com"));
        assert!(parse_session_snapshot("{}").is_err());
        assert!(parse_session_snapshot(
            &json!({"format": "ihui-session", "version": 2, "cookies": []}).to_string()
        )
        .is_err());
        assert!(parse_session_snapshot(
            &json!({"format": "ihui-session", "version": 1, "cookies": {}}).to_string()
        )
        .is_err());
        assert!(parse_session_snapshot(
            &json!({"format": "ihui-session", "version": 1, "cookies": [], "localStorage": []})
                .to_string()
        )
        .is_err());
    }

    #[cfg(windows)]
    #[test]
    fn dark_blank_frame_detector_does_not_reject_dark_theme_pages() {
        assert!(rgba_pixels_are_dark_blank(&[0, 0, 0, 255, 2, 2, 2, 255]));
        assert!(rgba_pixels_are_dark_blank(&[0, 0, 0, 0]));
        assert!(!rgba_pixels_are_dark_blank(&[11, 14, 20, 255, 11, 14, 20, 255]));
        assert!(!rgba_pixels_are_dark_blank(&[0, 0, 0, 255, 250, 250, 250, 255]));
        assert!(!rgba_pixels_are_dark_blank(&[255, 255, 255, 255]));
    }

    /// 审计目录名必须与打包标识符一致:用户/运维按"应用数据目录"去找才找得到。
    /// 硬编码 `ihui-desktop` 曾与 `com.ihui.desktop` 漂移过(2026-12-05 修)。
    #[test]
    fn audit_dir_matches_bundle_identifier() {
        let conf: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).expect("tauri.conf.json 可解析");
        assert_eq!(
            conf["identifier"].as_str().unwrap_or_default(),
            AUDIT_DIR_NAME
        );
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

    #[test]
    fn handoff_actions_are_whitelisted() {
        for a in ["control", "handoff", "resume", "confirm"] {
            assert!(AGENT_ACTIONS.contains(&a), "缺动作 {a}");
        }
    }

    #[test]
    fn confirmable_actions_exclude_readonly_and_control() {
        // 只读与交收权自身不该弹确认条:否则 AI 每看一眼页面都烦用户一次。
        for a in [
            "state",
            "extract_dom",
            "screenshot",
            "wait_for_element",
            "snapshot",
            "get_attribute",
            "wait_for",
            "console_messages",
            "network_requests",
            "network_har",
            "history",
            "dialog",
            "control",
            "handoff",
            "resume",
            "confirm",
        ] {
            assert!(!is_confirmable_action(a), "{a} 不该要确认");
        }
        for a in ["click", "type", "navigate"] {
            assert!(is_confirmable_action(a), "{a} 应当要确认");
        }
    }

    #[test]
    fn confirm_target_binds_action_and_hashes_secret_text() {
        let a = confirm_target("click", &json!({ "selector": "#pay", "text": "密码123" }));
        assert!(a.starts_with("click|selector="), "指纹缺动作/选择器: {a}");
        // 原文不能进指纹(指纹会随快照/回执进模型上下文)
        assert!(!a.contains("密码123"), "指纹泄漏了原文");
        // 同动作同目标稳定;换动作、换选择器、换文本都必须变
        assert_eq!(
            a,
            confirm_target("click", &json!({ "selector": "#pay", "text": "密码123" }))
        );
        assert_ne!(
            a,
            confirm_target("click", &json!({ "selector": "#pay", "text": "密码124" }))
        );
        assert_ne!(
            a,
            confirm_target("click", &json!({ "selector": "#other", "text": "密码123" }))
        );
        assert_ne!(
            a,
            confirm_target("type", &json!({ "selector": "#pay", "text": "密码123" }))
        );
    }

    #[test]
    fn confirm_grant_is_single_use_and_bound_to_target() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        let target = confirm_target("click", &json!({ "selector": "#pay" }));
        begin_confirm("click", &target, "将点击支付按钮", CONFIRM_WAIT_SECS);

        // 等待中的公开快照:页面只看到动作与文案,拿不到凭据
        let pubv = confirm_public();
        assert_eq!(pubv.get("pending").and_then(Value::as_bool), Some(true));
        assert_eq!(pubv.get("action").and_then(Value::as_str), Some("click"));
        assert!(pubv.get("grant").is_none(), "快照泄漏了凭据字段");

        // 用户点「同意执行」
        assert!(apply_user_confirm(true, false));
        assert_eq!(confirm_decision(), Some(Ok(true)));

        // 凭据绑定动作+目标,可用一次
        assert!(consume_grant("click", &target).is_ok());
        // 同一份同意执行第二次必须拒绝
        assert_eq!(
            consume_grant("click", &target).unwrap_err().0,
            "CONFIRM_REQUIRED"
        );
    }

    #[test]
    fn expire_pending_confirm_makes_waiting_timeout() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        let target = confirm_target("click", &json!({ "selector": "#expire" }));
        assert!(begin_confirm("click", &target, "关窗取消", CONFIRM_WAIT_SECS));
        assert!(expire_pending_confirm(), "有未决请求时应置到期");
        // 立即到期:下一次取结果必须是超时,不是"还在等"
        match confirm_decision() {
            Some(Err(code)) => assert_eq!(code, "CONFIRM_TIMEOUT"),
            other => panic!("关窗后应立刻回超时,实得 {other:?}"),
        }
        // 没有未决请求时再调返回 false(幂等)
        assert!(!expire_pending_confirm());
    }

    #[test]
    fn begin_confirm_rejects_second_request_while_pending() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        assert!(
            begin_confirm("click", "#a", "第一张条", CONFIRM_WAIT_SECS),
            "空状态下第一张条必须能起来"
        );
        assert!(
            !begin_confirm("type", "#b", "第二张条", CONFIRM_WAIT_SECS),
            "已有未决请求时第二张必须被拒(否则前一个等待者永远等不到结果)"
        );
        // 收尾:让它立刻过期并取走,别把状态漏给后续用例。
        confirm_lock().pending_expires_ms = now_ms() - 1;
        assert!(confirm_decision().is_some());
    }

    #[test]
    fn remembered_approval_covers_same_target_only() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        let target = confirm_target("click", &json!({ "selector": "#pay" }));
        assert!(begin_confirm("click", &target, "点支付", CONFIRM_WAIT_SECS));
        assert!(apply_user_confirm(true, true)); // 同意并记住 5 分钟
        let _ = confirm_decision();
        // 同一目标:窗口内两次都放行(第二次已经没有一次性凭据,靠的是记住)
        assert!(consume_grant("click", &target).is_ok());
        assert!(consume_grant("click", &target).is_ok());
        // 换目标不外溢:记住只认这一对指纹,别的一律回到凭据校验
        // (此时一次性凭据还在账上,所以是 MISMATCH 而不是 REQUIRED —— 一样是拒)。
        let other = confirm_target("click", &json!({ "selector": "#refund" }));
        assert_eq!(
            consume_grant("click", &other).unwrap_err().0,
            "CONFIRM_MISMATCH"
        );
        // 用户拒绝会立刻收回「记住」
        assert!(begin_confirm("click", &target, "再问一次", CONFIRM_WAIT_SECS));
        assert!(apply_user_confirm(false, false));
        let _ = confirm_decision();
        assert_eq!(
            consume_grant("click", &target).unwrap_err().0,
            "CONFIRM_REQUIRED",
            "拒绝后『记住』必须被收回"
        );
    }

    #[test]
    fn confirm_grant_rejects_mismatch_and_expiry() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        let target = confirm_target("click", &json!({ "selector": "#pay" }));
        begin_confirm("click", &target, "点支付", CONFIRM_WAIT_SECS);
        assert!(apply_user_confirm(true, false));
        let _ = confirm_decision();

        // 用户同意的是 #pay,改成 #refund 不认
        let other = confirm_target("click", &json!({ "selector": "#refund" }));
        assert_eq!(
            consume_grant("click", &other).unwrap_err().0,
            "CONFIRM_MISMATCH"
        );
        // 目标不符不消费凭据,按原目标仍可执行一次
        assert!(consume_grant("click", &target).is_ok());

        // 超过 120 秒的同意作废
        begin_confirm("click", &target, "点支付", CONFIRM_WAIT_SECS);
        assert!(apply_user_confirm(true, false));
        let _ = confirm_decision();
        confirm_lock().grant_expires_ms = now_ms() - 1;
        assert_eq!(
            consume_grant("click", &target).unwrap_err().0,
            "CONFIRM_EXPIRED"
        );
    }

    #[test]
    fn confirm_reject_hands_control_to_user_and_blocks_ai() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        let target = confirm_target("click", &json!({ "selector": "#pay" }));
        begin_confirm("click", &target, "点支付", CONFIRM_WAIT_SECS);
        assert!(apply_user_confirm(false, false));
        assert_eq!(
            confirm_decision(),
            Some(Err("CONFIRM_REJECTED".to_string()))
        );
        // 用户点「我自己来」= 接手;AI 不能靠一次拒绝后的空凭据执行
        assert_eq!(
            control_snapshot().get("phase").and_then(Value::as_str),
            Some("waiting_user")
        );
        assert!(consume_grant("click", &target).is_err());
    }

    #[test]
    fn confirm_wait_times_out_without_hanging() {
        let _guard = control_test_lock();
        *confirm_lock() = ConfirmState::default();
        let target = confirm_target("type", &json!({ "selector": "#q", "text": "hi" }));
        begin_confirm("type", &target, "填入", CONFIRM_WAIT_SECS);
        // 60 秒到期:不阻塞到工具超时,直接给模型可读的超时码
        confirm_lock().pending_expires_ms = now_ms() - 1;
        assert_eq!(
            confirm_decision(),
            Some(Err("CONFIRM_TIMEOUT".to_string()))
        );
        // 超时后迟到的点击不算数,也不能签发凭据
        assert!(!apply_user_confirm(true, false));
        assert!(consume_grant("type", &target).is_err());
    }

    #[test]
    fn control_state_machine_covers_handoff_and_takeover() {
        let _guard = control_test_lock();
        // 状态是进程级单例:全部断言收在一个用例,避免并行用例互相污染。
        mark_waiting(Some("请完成登录".into()));
        let s = control_snapshot();
        assert_eq!(s.get("phase").and_then(Value::as_str), Some("waiting_user"));
        assert_eq!(s.get("owner").and_then(Value::as_str), Some("agent"));
        assert_eq!(s.get("message").and_then(Value::as_str), Some("请完成登录"));

        // 用户点「我已完成」= 交还 AI 且回待命(idle):用户刚干完活、AI 还没动,
        // 显示 operating 就是假状态(2026-12-03 修:原来 done 被丢弃)。
        apply_user_control(false, true);
        let s = control_snapshot();
        assert_eq!(s.get("phase").and_then(Value::as_str), Some("idle"));
        assert_eq!(s.get("owner").and_then(Value::as_str), Some("agent"));
        assert_eq!(
            s.get("lastAction").and_then(Value::as_str),
            Some("user-done")
        );

        // 用户点「接管」= AI 必须停手
        apply_user_control(true, false);
        let s = control_snapshot();
        assert_eq!(s.get("owner").and_then(Value::as_str), Some("user"));
        assert_eq!(s.get("phase").and_then(Value::as_str), Some("user_taken"));

        // 用户点「交还 AI」= 恢复操作(非"完成"语义)
        apply_user_control(false, false);
        let s = control_snapshot();
        assert_eq!(s.get("owner").and_then(Value::as_str), Some("agent"));
        assert_eq!(s.get("phase").and_then(Value::as_str), Some("operating"));
        assert_eq!(
            s.get("lastAction").and_then(Value::as_str),
            Some("user-release")
        );
    }

    #[test]
    fn page_info_script_reports_login_wall() {
        let s = page_info_script();
        assert!(s.contains("loginWall"));
        assert!(s.contains("input[type=password]"));
    }

    #[test]
    fn click_and_type_scripts_report_sensitive_targets() {
        let click = click_script("#pay");
        assert!(click.contains("sensitive:sensitive"));
        assert!(click.contains("支付"));
        let typed = type_script("input[type=password]", "x", true);
        assert!(typed.contains("sensitive:sensitive"));
    }

    #[test]
    fn type_script_clears_react_value_tracker() {
        // React 受控组件:原型 setter 写值后 DOM 变了但 tracker 仍记旧值,
        // onChange 不触发 → 「填了,提交时是空的」。必须先把 tracker 记账清空。
        let script = type_script("#q", "x", true);
        assert!(script.contains("_valueTracker"), "缺 React tracker 处理");
        assert!(script.contains("setValue('')"), "tracker 记账未清");
    }

    #[test]
    fn sensitive_values_are_redacted_in_scripts() {
        // 2026-12-04:三条回执曾把值原样带回(点密码框的 text、写密码框的 value、
        // extract_dom 的 value),等于「AI 帮填密码」就把密码抄进模型上下文。
        // 三处必须共用同一份脱敏函数,且函数本身要认密码/支付卡/一次性验证码。
        for script in [
            click_script("#pw"),
            type_script("#pw", "secret", true),
            extract_dom_script(Some("#pw"), &["text".to_string(), "value".to_string()], 10),
        ] {
            assert!(script.contains("function ihuiRedactValue"), "脚本缺脱敏函数");
            assert!(script.contains("ihuiRedactValue(el"), "回执未过脱敏");
        }
        let guard = REDACT_VALUE_FN;
        assert!(guard.contains("'password'"), "漏 password 档");
        assert!(guard.contains("cc-number"), "漏支付卡档");
        assert!(guard.contains("one-time-code"), "漏验证码档");
    }

    #[test]
    fn operating_snapshot_goes_idle_after_stale_window() {
        let _guard = control_test_lock();
        mark_operating("click");
        assert_eq!(
            control_snapshot().get("phase").and_then(Value::as_str),
            Some("operating")
        );
        // AI 断线/崩溃/被顶停后没人再调 mark_*:状态不能永远 operating,
        // 否则 `state` 与工具条前端(120s 兜底)各说各话。
        control_lock().since_ms = now_ms().saturating_sub(OPERATING_STALE_MS + 5_000);
        assert_eq!(
            control_snapshot().get("phase").and_then(Value::as_str),
            Some("idle")
        );

        // waiting_user 是「等人」,超时不许自己收
        mark_waiting(Some("等你登录".into()));
        control_lock().since_ms = now_ms().saturating_sub(OPERATING_STALE_MS + 5_000);
        assert_eq!(
            control_snapshot().get("phase").and_then(Value::as_str),
            Some("waiting_user")
        );

        // 复位到干净态,不给并行用例留 operating/user_taken
        apply_user_control(false, true);
    }

    #[test]
    fn failed_action_resets_operating_but_keeps_handoff_states() {
        let _guard = control_test_lock();
        // 动作失败后 `?` 提前返回时胶囊还亮「AI 操作中」= 假状态(2026-12-03 修)。
        mark_operating("click");
        assert_eq!(control_snapshot().get("phase").and_then(Value::as_str), Some("operating"));
        assert!(reset_operating_to_idle(), "operating 必须能复位");
        assert_eq!(control_snapshot().get("phase").and_then(Value::as_str), Some("idle"));
        assert_eq!(
            control_snapshot().get("lastAction").and_then(Value::as_str),
            Some("failed")
        );

        // waiting_user 是「等人」,不是「AI 在动」,失败不许抹掉
        mark_waiting(Some("请完成登录".into()));
        assert!(!reset_operating_to_idle());
        assert_eq!(
            control_snapshot().get("phase").and_then(Value::as_str),
            Some("waiting_user")
        );

        // user_taken 是用户的接管状态,更不能抹
        apply_user_control(true, false);
        assert!(!reset_operating_to_idle());
        assert_eq!(
            control_snapshot().get("phase").and_then(Value::as_str),
            Some("user_taken")
        );
        // 用户接管期间 is_user_owned 为真 ⇒ 命令入口的 resume/handoff 分支会拒绝
        // (AI 不能单方面抢回控制权,也不能替用户交权),这里钉住判定依据。
        assert!(is_user_owned());

        // 收尾:交还 AI,别把状态留给后续用例
        apply_user_control(false, false);
        assert!(!is_user_owned());
    }

    #[test]
    fn extract_data_modes_parse_defaults_and_reject_unknown() {
        let default_modes = parse_extract_modes(&json!({})).expect("默认应支持 all");
        assert_eq!(default_modes.len(), 7);
        assert!(default_modes.contains(&"tables".to_string()));
        assert!(default_modes.contains(&"jsonld".to_string()));
        assert!(default_modes.contains(&"article".to_string()));

        let picked = parse_extract_modes(&json!({"mode": "tables, links, all"}))
            .expect("all 与具名模式应合并去重");
        assert_eq!(picked.len(), 7);

        let only = parse_extract_modes(&json!({"modes": ["tables", "links"]})).expect("数组模式");
        assert_eq!(only, vec!["tables".to_string(), "links".to_string()]);

        let err = parse_extract_modes(&json!({"mode": "tables,unknown"})).unwrap_err();
        assert!(err.contains("unknown"), "错误应点名非法模式: {err}");
        assert!(parse_extract_modes(&json!({"mode": 123})).is_err());
    }

    #[test]
    fn fill_form_action_inference_and_field_param_isolation() {
        assert_eq!(resolve_fill_action(&json!({"value": "abc"})).unwrap(), "type");
        assert_eq!(resolve_fill_action(&json!({"checked": true})).unwrap(), "check");
        assert_eq!(resolve_fill_action(&json!({"checked": false})).unwrap(), "uncheck");
        assert_eq!(
            resolve_fill_action(&json!({"optionLabel": "吉林"})).unwrap(),
            "select"
        );
        assert_eq!(
            resolve_fill_action(&json!({"action": "select_option"})).unwrap(),
            "select"
        );
        assert_eq!(resolve_fill_action(&json!({"action": "clear"})).unwrap(), "clear");
        assert!(resolve_fill_action(&json!({"action": "bogus"})).is_err());

        let base = json!({"frameId": "f1", "dryRun": false, "text": "顶层不应下沉"});
        let field = json!({"selector": "#name", "value": "李总", "action": "type"});
        let merged = merged_field_params(&base, &field);
        assert_eq!(merged.get("frameId").and_then(Value::as_str), Some("f1"));
        assert_eq!(merged.get("selector").and_then(Value::as_str), Some("#name"));
        assert_eq!(merged.get("value").and_then(Value::as_str), Some("李总"));
        assert!(merged.get("dryRun").is_none(), "顶层控制参数不应混入字段参数");
        assert!(merged.get("text").is_none(), "顶层文本不应混入字段参数");

        let compact = compact_fill_result(
            "type",
            json!({"ok": true, "method": "cdp", "value": "李总", "secret": "drop-me", "meta": {"tag": "input"}}),
        );
        assert_eq!(compact.get("value").and_then(Value::as_str), Some("李总"));
        assert!(compact.get("secret").is_none());
        assert!(compact.get("meta").is_some());
    }

    #[test]
    fn confirm_target_hashes_fill_form_fields_without_leaking_text() {
        let params = json!({
            "fields": [
                {"selector": "#password", "value": "top-secret-password", "action": "type"},
                {"selector": "#city", "value": "长春", "action": "type"}
            ]
        });
        let fp = confirm_target("fill_form", &params);
        assert!(fp.starts_with("fill_form|"), "必须以动作名起头: {fp}");
        assert!(fp.contains("fields#"), "fields 必须进入确认指纹: {fp}");
        assert!(!fp.contains("top-secret-password"), "确认指纹不得包含明文字段值");
        let changed = json!({
            "fields": [
                {"selector": "#password", "value": "different-password", "action": "type"},
                {"selector": "#city", "value": "长春", "action": "type"}
            ]
        });
        assert_ne!(fp, confirm_target("fill_form", &changed), "字段值变化必须改变指纹");
    }

    #[test]
    fn confirm_target_hashes_storage_value_and_library_fields() {
        let storage = json!({"area": "local", "operation": "set", "key": "token", "value": "secret-value"});
        let fp = confirm_target("storage", &storage);
        assert!(fp.contains("area=local") && fp.contains("operation=set") && fp.contains("key=token"));
        assert!(fp.contains("value#"));
        assert!(!fp.contains("secret-value"), "存储值原文不得进入确认指纹: {fp}");
        let changed = json!({"area": "local", "operation": "set", "key": "token", "value": "other-value"});
        assert_ne!(fp, confirm_target("storage", &changed));

        let lib = confirm_target("library", &json!({"collection": "bookmarks", "operation": "add", "url": "https://example.com/a"}));
        assert!(lib.contains("collection=bookmarks") && lib.contains("operation=add"));
        assert_ne!(lib, confirm_target("library", &json!({"collection": "history", "operation": "clear"})));
    }

    #[test]
    fn wait_for_response_probe_validates_matchers_and_ranges() {
        assert!(build_wait_response_probe(&json!({})).is_err());
        assert!(build_wait_response_probe(&json!({"kind": "fetch"})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "   "})).is_err());
        assert!(build_wait_response_probe(&json!({"urlRegex": ""})).is_err());
        assert!(build_wait_response_probe(&json!({"method": "GET /bad"})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "/api", "status": "abc"})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "/api", "status": 99})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "/api", "status": 600})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "/api", "statusMin": 500, "statusMax": 400})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "/api", "kind": "websocket"})).is_err());
        assert!(build_wait_response_probe(&json!({"urlContains": "/api", "bodyContains": "  "})).is_err());

        let probe = build_wait_response_probe(&json!({
            "urlContains": " /api/profile ",
            "urlRegex": "/api/(profile|jobs)",
            "method": "post",
            "statusMin": "200",
            "statusMax": 299,
            "kind": "XHR,fetch",
            "bodyContains": "李总",
            "bodyRegex": "\"ok\":true",
            "includeExisting": false
        }))
        .expect("合法参数应构造探测对象");
        assert_eq!(probe["waitResponse"], true);
        assert_eq!(probe["responseUrlContains"], "/api/profile");
        assert_eq!(probe["responseUrlRegex"], "/api/(profile|jobs)");
        assert_eq!(probe["responseMethod"], "POST");
        assert!(probe.get("responseStatus").is_none());
        assert_eq!(probe["responseStatusMin"], 200);
        assert_eq!(probe["responseStatusMax"], 299);
        assert_eq!(probe["responseKind"], "xhr,fetch");
        assert_eq!(probe["responseBodyContains"], "李总");
        assert_eq!(probe["responseBodyRegex"], "\"ok\":true");
        assert_eq!(probe["responseIncludeExisting"], false);

        let defaults = build_wait_response_probe(&json!({"status": 200, "kind": "any"}))
            .expect("状态码 + any 类型应合法");
        assert_eq!(defaults["responseStatus"], 200);
        assert_eq!(defaults["responseKind"], "any");
        assert_eq!(defaults["responseIncludeExisting"], true);
    }

    #[test]
    fn request_rules_action_manages_custom_rules_and_stats() {
        let _ = do_request_rules(&json!({"operation": "clear"})).expect("cleanup before test");
        let added = do_request_rules(&json!({
            "operation": "add",
            "pattern": "*/e2e-request-rule.js",
            "ruleAction": "block",
            "note": "验收规则",
        }))
        .expect("add rule");
        let id = added["rule"]["id"].as_str().expect("rule id").to_string();
        assert_eq!(added["action"], "request_rules");
        assert_eq!(added["rule"]["action"], "block");
        assert_eq!(added["rule"]["hits"], 0);
        assert_eq!(added["count"], 1);
        let listed = do_request_rules(&json!({"operation": "list"})).expect("list rules");
        assert!(listed["rules"]
            .as_array()
            .unwrap()
            .iter()
            .any(|r| r["id"] == id));
        assert!(listed["stats"]["blockedTotal"].is_u64());
        assert!(listed["stats"]["mockedTotal"].is_u64());
        assert!(listed["stats"]["redirectedTotal"].is_u64());
        assert!(listed["stats"]["allowedTotal"].is_u64());
        assert!(listed["stats"]["headerModifiedTotal"].is_u64());
        assert!(do_request_rules(&json!({"operation": "add", "pattern": "*", "ruleAction": "block"})).is_err());
        assert!(do_request_rules(&json!({"operation": "add", "pattern": "x.js", "ruleAction": "bogus"})).is_err());
        let mock = do_request_rules(&json!({
            "operation": "add",
            "pattern": "*/e2e-mock",
            "ruleAction": "mock",
            "status": 201,
            "contentType": "application/json",
            "headers": {"X-Mock": "yes"},
            "body": "{\"ok\":true}",
        }))
        .expect("add mock rule");
        assert_eq!(mock["rule"]["action"], "mock");
        assert_eq!(mock["rule"]["status"], 201);
        assert_eq!(mock["rule"]["headers"]["X-Mock"], "yes");
        assert!(mock["rule"]["bodyPreview"].as_str().unwrap().contains("ok"));
        let redirect = do_request_rules(&json!({
            "operation": "add",
            "pattern": "*/e2e-redirect",
            "ruleAction": "redirect",
            "redirectTo": "http://127.0.0.1:8798/landing",
        }))
        .expect("add redirect rule");
        assert_eq!(redirect["rule"]["status"], 302);
        let header_rule = do_request_rules(&json!({
            "operation": "add",
            "pattern": "*/e2e-header",
            "ruleAction": "allow",
            "requestHeaders": {"X-Debug": "1"},
            "removeRequestHeaders": ["User-Agent"],
        }))
        .expect("add header rule");
        assert_eq!(header_rule["rule"]["requestHeaders"]["X-Debug"], "1");
        assert_eq!(header_rule["rule"]["removeRequestHeaders"][0], "User-Agent");
        assert!(do_request_rules(&json!({
            "operation": "add",
            "pattern": "*/bad-mock",
            "ruleAction": "mock",
            "status": 99,
        }))
        .is_err());
        assert!(do_request_rules(&json!({
            "operation": "add",
            "pattern": "*/bad-redirect",
            "ruleAction": "redirect",
        }))
        .is_err());
        assert!(do_request_rules(&json!({"operation": "remove"})).is_err());
        assert!(do_request_rules(&json!({"operation": "bogus"})).is_err());
        let removed = do_request_rules(&json!({"operation": "remove", "id": id})).expect("remove rule");
        assert_eq!(removed["removed"]["id"], id);
        assert_eq!(removed["count"], 3);
        assert!(do_request_rules(&json!({"operation": "remove", "id": id})).is_err());
        let cleared = do_request_rules(&json!({"operation": "clear"})).expect("clear rules");
        assert!(cleared["cleared"].is_u64());
    }

    #[test]
    fn har_helpers_redact_sensitive_headers_and_query() {
        let (url, query) = har_url_and_query(
            "http://127.0.0.1:8798/api/echo?q=hello&access_token=abc&sign=xyz&sig=secret-sig",
            true,
        );
        assert!(url.contains("q=hello"));
        assert!(!url.contains("abc"));
        assert!(!url.contains("xyz"));
        assert!(!url.contains("secret-sig"));
        assert!(url.contains("REDACTED") || url.contains("%5BREDACTED%5D"));
        assert!(query.iter().any(|q| q["name"] == "q" && q["value"] == "hello"));
        assert!(query.iter().any(|q| q["name"] == "access_token" && q["value"] == "[REDACTED]"));
        assert!(query.iter().any(|q| q["name"] == "sig" && q["value"] == "[REDACTED]"));
        let kept = har_url_and_query("http://127.0.0.1:8798/?a=1", false);
        assert_eq!(kept.0, "http://127.0.0.1:8798/?a=1");
        let headers = har_headers(
            Some(&json!({
                "Authorization": "Bearer secret",
                "Cookie": "sid=1",
                "X-Trace": "keep-me",
            })),
            true,
        );
        assert_eq!(har_header_lookup(&headers, "authorization"), "[REDACTED]");
        assert_eq!(har_header_lookup(&headers, "cookie"), "[REDACTED]");
        assert_eq!(har_header_lookup(&headers, "x-trace"), "keep-me");
        let entry = har_entry_from_network(
            &json!({
                "id": 7,
                "ts": 0,
                "kind": "fetch",
                "method": "POST",
                "url": "http://127.0.0.1:8798/api/echo?token=t",
                "status": 200,
                "durationMs": 12,
                "requestHeaders": {"Content-Type": "application/json", "Authorization": "Bearer x"},
                "requestBody": "{\"a\":1}",
                "responseHeaders": {"Content-Type": "application/json", "Set-Cookie": "sid=1"},
                "responseBody": "{\"ok\":true}",
                "frames": [{"direction": "in", "data": "hello", "size": 5}],
            }),
            true,
            true,
            true,
        );
        assert_eq!(entry["startedDateTime"], "1970-01-01T00:00:00.000Z");
        assert_eq!(entry["request"]["method"], "POST");
        assert_eq!(entry["request"]["postData"]["text"], "{\"a\":1}");
        assert_eq!(har_header_lookup(entry["request"]["headers"].as_array().unwrap(), "authorization"), "[REDACTED]");
        assert_eq!(answer_har_body(&entry), "{\"ok\":true}");
        let stripped = har_entry_from_network(
            &json!({"kind": "eventsource", "url": "http://127.0.0.1:8798/sse", "frames": [{"event": "message", "data": "secret"}]}),
            true,
            true,
            false,
        );
        assert!(stripped["_frames"][0].get("data").is_none());
        assert!(stripped["request"].get("postData").is_none());
        let stripped_post = har_entry_from_network(
            &json!({"kind": "fetch", "method": "POST", "url": "http://127.0.0.1:8798/api/post", "status": 200, "requestBody": "{\"a\":1}", "responseBody": "ok"}),
            true,
            true,
            false,
        );
        assert!(stripped_post["request"].get("postData").is_none());
        assert_eq!(answer_har_body(&stripped_post), "");
        assert_eq!(iso8601_utc_from_ms(1_000), "1970-01-01T00:00:01.000Z");
    }

    fn answer_har_body(entry: &Value) -> String {
        entry["response"]["content"]["text"].as_str().unwrap_or("").to_string()
    }

    #[test]
    fn library_collection_and_query_filtering() {
        assert_eq!(library_collection(&json!({})).unwrap(), "bookmarks");
        assert_eq!(library_collection(&json!({"collection": "Favorites"})).unwrap(), "bookmarks");
        assert_eq!(library_collection(&json!({"collection": "browsing_history"})).unwrap(), "history");
        assert!(library_collection(&json!({"collection": "passwords"})).is_err());
        assert!(library_matches_query("", "任意", "https://a"));
        assert!(library_matches_query("ihui", "IHUI 官网", "https://a"));
        assert!(library_matches_query("example", "标题无关", "https://EXAMPLE.com/x"));
        assert!(!library_matches_query("不存在", "标题", "https://a"));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

