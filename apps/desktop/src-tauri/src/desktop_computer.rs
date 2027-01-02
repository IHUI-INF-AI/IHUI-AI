// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 桌面电脑控制内核(2026-12-23 立)。
//!
//! 定位:把 AI 的 `computer_*` 工具从“页面桥调用 enigo”升级为“原生桥 + 安全内核执行”:
//! - 动作清单单一真相源 `COMPUTER_ACTIONS`(与 Web `use-agent-control.ts`、
//!   ai-service `mcp_server.py` 三处对账,守门 `check-desktop-computer-actions-parity.mjs`);
//! - 输入走 Win32 `SendInput` 并带自有 `dwExtraInfo` 标记,与远程控制 `remote/input.rs`
//!   的人类 enigo 注入区分开;
//! - 屏幕取证复用 `remote/capture.rs` 的 WGC 采集,GPU 纹理经 staging texture 读回编码 PNG;
//! - 物理接管:`GetLastInputInfo` 检测到 AI 动作间隙有人动鼠标/键盘即转 `USER_TAKEOVER`,
//!   必须用户显式恢复,不自动抢方向盘;
//! - 连按两次 Esc 急停(`GetAsyncKeyState` 轮询,不占全局快捷键,不抢前台焦点);
//! - 四档模式 `guide / dry_run / step_confirm / standard`(环境变量
//!   `IHUI_DESKTOP_COMPUTER_MODE`,默认 `standard`);发送/删除/付款/密码/提交等敏感文本与
//!   危险组合键在 standard 下也强制弹本机原生确认框,拒绝合成输入/模型自批;
//! - 总开关由本机桌面端设置页「电脑控制」控制(2026-12-31 起默认开启,可关闭;
//!   关闭后不上报任何动作,避免 API 把指令投进黑洞)。
//!
//! 本模块不另起第二套浏览器动作:网页内仍走 `embedded_browser_agent.rs`。

use std::collections::HashMap;
use std::sync::{
    atomic::{AtomicBool, AtomicIsize, Ordering},
    Mutex, OnceLock,
};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use base64::Engine as _;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter};
use windows::core::{PCWSTR, BOOL};
use windows::Win32::Foundation::{HWND, LPARAM, RECT};
use windows::Win32::Graphics::Direct3D11::{
    ID3D11Texture2D, D3D11_CPU_ACCESS_READ, D3D11_MAP_READ, D3D11_TEXTURE2D_DESC,
    D3D11_USAGE_STAGING,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, GetLastInputInfo, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE,
    KEYBD_EVENT_FLAGS, KEYBDINPUT, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE,
    LASTINPUTINFO, MOUSEINPUT, MOUSE_EVENT_FLAGS, MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_HWHEEL,
    MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP,
    MOUSEEVENTF_MOVE, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_VIRTUALDESK,
    MOUSEEVENTF_WHEEL, VIRTUAL_KEY, VK_ESCAPE,
};
use windows::Win32::System::Threading::{AttachThreadInput, GetCurrentProcessId, GetCurrentThreadId};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::{
    BringWindowToTop, EnumThreadWindows, EnumWindows, GetForegroundWindow, GetSystemMetrics,
    GetWindowLongPtrW, GetWindowRect, GetWindowTextLengthW, GetWindowTextW,
    GetWindowThreadProcessId, HWND_NOTOPMOST, HWND_TOPMOST, GWL_EXSTYLE, IsIconic, IsWindowVisible,
    IsZoomed, MessageBoxW, PostMessageW, SetForegroundWindow, SetWindowPos, ShowWindow,
    SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOZORDER, SWP_NOSIZE, WS_EX_TOPMOST, IDNO, IDYES,
    MB_DEFBUTTON2, MB_ICONWARNING, MB_SETFOREGROUND, MB_TOPMOST, MB_YESNO, SM_CXVIRTUALSCREEN,
    SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SW_MAXIMIZE, SW_MINIMIZE,
    SW_RESTORE, SW_SHOWNORMAL, WM_CLOSE,
};
use windows::Win32::UI::Input::KeyboardAndMouse::SetFocus;

use crate::remote::capture::MonitorDescriptor;
use crate::remote::capture::ScreenCapture;

/// AI 注入输入的统一签名(`dwExtraInfo`),便于后续物理接管钩子识别“这是自己人”。
/// 十六进制 "IHUI"。
pub const AI_INPUT_MARKER: usize = 0x4948_5549;

/// 原生桥上报给 API 的动作清单(单一真相源)。
/// 与 `apps/web/src/hooks/use-agent-control.ts` 的 `COMPUTER_ACTIONS` 和
/// `apps/ai-service/app/services/mcp_server.py` 的 computer_* 工具逐字一致。
pub const COMPUTER_ACTIONS: &[&str] = &[
    "screenshot_screen",
    "mouse_move",
    "mouse_click",
    "keyboard_type",
    "mouse_scroll",
    "keyboard_press",
    "keyboard_hotkey",
    "active_window",
    "clipboard_get",
    "clipboard_set",
];

/// 原生侧专用会话动作(2026-12-23 立):不进 Web 端 10 动作清单,由原生桥与 MCP
/// `desktop_observe/desktop_act/overlay_annotate/session_*` 六个桌面工具调用。
/// 保持与 Web 页面桥兼容(旧壳收到未知动作会返回 UNSUPPORTED_ACTION,故不放进 COMPUTER_ACTIONS)。
pub const DESKTOP_SESSION_ACTIONS: &[&str] = &[
    "overlay_annotate",
    "overlay_clear",
    "session_status",
    "session_resume",
    "session_stop",
];

/// 本地快捷命令与桌面扩展原生动作(2026-12-23 立):不进 Web/MCP 的 10 动作清单,
/// 由本地快捷命令或 MCP `desktop_act` 直接调用,仍走同一套安全内核。
pub const DESKTOP_QUICK_ACTIONS: &[&str] = &[
    "launch_app",
    "activate_window",
    "click_index",
    "click_label",
    "hover_label",
    "hover_index",
    "close_window",
    "minimize_window",
    "maximize_window",
    "restore_window",
    "topmost_window",
    "move_window",
    "show_desktop",
    "mouse_drag",
    "drag_label",
];

const MAX_TEXT_CHARS: usize = 10_000;
const MAX_KEY_COUNT: usize = 10;
const CONFIRM_TIMEOUT: Duration = Duration::from_secs(20);
/// expectWindow 前置等待上限:只等窗口出现,不改变任何安全门。
const WINDOW_WAIT_MAX_MS: u64 = 5000;
const WINDOW_WAIT_POLL_MS: u64 = 120;
/// click_label/click_index 等控件出现上限:只延长定位等待,不改变任何安全门。
const CONTROL_WAIT_MAX_MS: u64 = 5000;
const CONTROL_WAIT_POLL_MS: u64 = 120;
/// 本地口令「打开应用」后等新前台窗口就绪的上限:只用于让后续口令落到新窗口。
const LAUNCH_WINDOW_WAIT_MAX_MS: u64 = 2500;
const LAUNCH_WINDOW_POLL_MS: u64 = 80;
const GUARD_TICK_MS: u64 = 40;
const DOUBLE_ESC_WINDOW: Duration = Duration::from_millis(1000);
const ACTIVITY_ARM_WINDOW: Duration = Duration::from_secs(30);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ControlMode {
    Guide,
    DryRun,
    StepConfirm,
    Standard,
}

impl ControlMode {
    pub(crate) fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().replace('-', "_").as_str() {
            "guide" | "guidance" => Some(Self::Guide),
            "dry_run" | "dryrun" => Some(Self::DryRun),
            "step_confirm" | "step" => Some(Self::StepConfirm),
            "standard" | "normal" => Some(Self::Standard),
            _ => None,
        }
    }

    fn from_env() -> Self {
        Self::parse(&std::env::var("IHUI_DESKTOP_COMPUTER_MODE").unwrap_or_default())
            .unwrap_or(Self::Standard)
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Guide => "guide",
            Self::DryRun => "dry_run",
            Self::StepConfirm => "step_confirm",
            Self::Standard => "standard",
        }
    }
}

#[derive(Debug, Clone)]
pub struct ComputerError {
    pub code: &'static str,
    pub message: String,
    /// 失败后已做的安全还原说明(如松开可能卡住的按键/鼠标),给 HUD 与回执用。
    recovery_hint: Option<&'static str>,
}

impl ComputerError {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            recovery_hint: None,
        }
    }

    fn execution(message: impl Into<String>) -> Self {
        Self::new("EXECUTION_FAILED", message)
    }

    fn invalid(message: impl Into<String>) -> Self {
        Self::new("PARAM_INVALID", message)
    }

    /// 标记失败后已完成安全释放:错误详情追加说明,并让 HUD 优先显示这句人话。
    fn with_recovery(mut self, hint: &'static str) -> Self {
        self.recovery_hint = Some(hint);
        if self.message.trim().is_empty() {
            self.message = hint.to_string();
        } else {
            self.message = format!("{}；{}", self.message, hint);
        }
        self
    }

    fn hud_failure_reason(&self) -> String {
        match self.recovery_hint {
            Some(hint) => hint.to_string(),
            None => failure_reason(self.code).to_string(),
        }
    }
}

const METRIC_SAMPLE_CAP: usize = 256;

/// 单个桌面动作的延迟与结果统计。进程运行期累计,样本只保留最近 256 条用于 P95。
#[derive(Debug, Clone, Default)]
struct ActionMetric {
    total: u32,
    ok: u32,
    blocked: u32,
    declined: u32,
    timed_out: u32,
    failed: u32,
    total_ms: u64,
    max_ms: u64,
    samples: Vec<u64>,
}

impl ActionMetric {
    fn record(&mut self, outcome: &str, elapsed_ms: u64) {
        self.total = self.total.saturating_add(1);
        match outcome {
            "ok" => self.ok = self.ok.saturating_add(1),
            "blocked" => self.blocked = self.blocked.saturating_add(1),
            "declined" => self.declined = self.declined.saturating_add(1),
            "timed_out" | "timedOut" => self.timed_out = self.timed_out.saturating_add(1),
            _ => self.failed = self.failed.saturating_add(1),
        }
        self.total_ms = self.total_ms.saturating_add(elapsed_ms);
        self.max_ms = self.max_ms.max(elapsed_ms);
        if self.samples.len() >= METRIC_SAMPLE_CAP {
            self.samples.remove(0);
        }
        self.samples.push(elapsed_ms);
    }

    fn merge(&mut self, other: &ActionMetric) {
        self.total = self.total.saturating_add(other.total);
        self.ok = self.ok.saturating_add(other.ok);
        self.blocked = self.blocked.saturating_add(other.blocked);
        self.declined = self.declined.saturating_add(other.declined);
        self.timed_out = self.timed_out.saturating_add(other.timed_out);
        self.failed = self.failed.saturating_add(other.failed);
        self.total_ms = self.total_ms.saturating_add(other.total_ms);
        self.max_ms = self.max_ms.max(other.max_ms);
        let take = METRIC_SAMPLE_CAP.saturating_sub(self.samples.len()).min(other.samples.len());
        self.samples.extend_from_slice(&other.samples[..take]);
    }

    fn avg_ms(&self) -> u64 {
        if self.total == 0 {
            0
        } else {
            ((self.total_ms as f64) / (self.total as f64)).round() as u64
        }
    }

    fn p95_ms(&self) -> u64 {
        percentile_ms(&self.samples, 95)
    }

    fn success_rate(&self) -> f64 {
        if self.total == 0 {
            0.0
        } else {
            ((self.ok as f64) * 1000.0 / (self.total as f64)).round() / 10.0
        }
    }

    fn to_json(&self, action: &str) -> Value {
        json!({
            "action": action,
            "label": action_label(action),
            "total": self.total,
            "ok": self.ok,
            "blocked": self.blocked,
            "declined": self.declined,
            "timedOut": self.timed_out,
            "failed": self.failed,
            "successRate": self.success_rate(),
            "avgMs": self.avg_ms(),
            "p95Ms": self.p95_ms(),
            "maxMs": self.max_ms,
        })
    }
}

fn percentile_ms(samples: &[u64], percent: u32) -> u64 {
    if samples.is_empty() {
        return 0;
    }
    let mut sorted = samples.to_vec();
    sorted.sort_unstable();
    let rank = ((sorted.len() as f64) * (percent.min(100) as f64) / 100.0).ceil() as usize;
    sorted[rank.saturating_sub(1).min(sorted.len() - 1)]
}

fn action_label(action: &str) -> &'static str {
    match action {
        "screenshot_screen" => "截屏",
        "mouse_move" => "移动鼠标",
        "mouse_click" => "点击鼠标",
        "keyboard_type" => "输入文字",
        "mouse_scroll" => "滚动滚轮",
        "keyboard_press" => "按键",
        "keyboard_hotkey" => "组合键",
        "active_window" => "读取前台窗口",
        "clipboard_get" => "读剪贴板",
        "clipboard_set" => "写剪贴板",
        "overlay_annotate" => "屏幕标注",
        "overlay_clear" => "清除屏幕标注",
        "launch_app" => "打开应用",
        "activate_window" => "切到窗口",
        "click_index" => "点第 N 个控件",
        "click_label" => "按标签点控件",
        "hover_label" => "按标签悬停控件",
        "hover_index" => "按序号悬停控件",
        "close_window" => "关闭窗口",
        "minimize_window" => "最小化窗口",
        "maximize_window" => "最大化窗口",
        "restore_window" => "还原窗口",
        "topmost_window" => "窗口置顶",
        "move_window" => "移动/调整窗口",
        "show_desktop" => "显示桌面",
        "mouse_drag" => "拖拽鼠标",
        "drag_label" => "按标签拖拽",
        _ => "其他桌面动作",
    }
}

fn metrics_json_from(metrics: &HashMap<String, ActionMetric>, started_ms: u64) -> Value {
    let mut overall = ActionMetric::default();
    let mut rows: Vec<Value> = Vec::with_capacity(metrics.len());
    let mut entries: Vec<(&String, &ActionMetric)> = metrics.iter().collect();
    entries.sort_by(|a, b| b.1.total.cmp(&a.1.total).then_with(|| a.0.cmp(b.0)));
    for (action, metric) in entries {
        overall.merge(metric);
        rows.push(metric.to_json(action));
    }
    json!({
        "sinceMs": started_ms,
        "total": overall.total,
        "ok": overall.ok,
        "blocked": overall.blocked,
        "declined": overall.declined,
        "timedOut": overall.timed_out,
        "failed": overall.failed,
        "successRate": overall.success_rate(),
        "avgMs": overall.avg_ms(),
        "p95Ms": overall.p95_ms(),
        "maxMs": overall.max_ms,
        "actions": rows,
    })
}

/// 真实模型调用用量(来自后端回复流收尾处上报的 usage,不估算、不补零)。
/// 只保留汇总与最近 256 条耗时样本,不落盘、不外传会话内容;成本缺报时保持 None。
#[derive(Debug, Clone)]
struct ModelUsageStats {
    calls: u64,
    prompt_tokens: u64,
    completion_tokens: u64,
    total_tokens: u64,
    reasoning_tokens: u64,
    reasoning_reported_calls: u64,
    duration_total_ms: u64,
    duration_samples: Vec<u64>,
    first_token_total_ms: u64,
    first_token_samples: Vec<u64>,
    cost_total_usd: f64,
    cost_reported_calls: u64,
    cost_missing_calls: u64,
    last_model: String,
    started_ms: u64,
}

impl Default for ModelUsageStats {
    fn default() -> Self {
        Self {
            calls: 0,
            prompt_tokens: 0,
            completion_tokens: 0,
            total_tokens: 0,
            reasoning_tokens: 0,
            reasoning_reported_calls: 0,
            duration_total_ms: 0,
            duration_samples: Vec::new(),
            first_token_total_ms: 0,
            first_token_samples: Vec::new(),
            cost_total_usd: 0.0,
            cost_reported_calls: 0,
            cost_missing_calls: 0,
            last_model: String::new(),
            started_ms: 0,
        }
    }
}

impl ModelUsageStats {
    fn push_sample(samples: &mut Vec<u64>, value: u64) {
        if samples.len() >= METRIC_SAMPLE_CAP {
            samples.remove(0);
        }
        samples.push(value);
    }

    fn record(
        &mut self,
        prompt_tokens: u64,
        completion_tokens: u64,
        total_tokens: Option<u64>,
        reasoning_tokens: Option<u64>,
        duration_ms: Option<u64>,
        first_token_ms: Option<u64>,
        cost_usd: Option<f64>,
        model: Option<&str>,
        now: u64,
    ) {
        if self.started_ms == 0 {
            self.started_ms = now;
        }
        self.calls = self.calls.saturating_add(1);
        self.prompt_tokens = self.prompt_tokens.saturating_add(prompt_tokens);
        self.completion_tokens = self.completion_tokens.saturating_add(completion_tokens);
        let total = total_tokens.unwrap_or_else(|| prompt_tokens.saturating_add(completion_tokens));
        self.total_tokens = self.total_tokens.saturating_add(total);
        if let Some(reasoning) = reasoning_tokens {
            self.reasoning_tokens = self.reasoning_tokens.saturating_add(reasoning);
            self.reasoning_reported_calls = self.reasoning_reported_calls.saturating_add(1);
        }
        if let Some(duration) = duration_ms {
            self.duration_total_ms = self.duration_total_ms.saturating_add(duration);
            Self::push_sample(&mut self.duration_samples, duration);
        }
        if let Some(first) = first_token_ms {
            self.first_token_total_ms = self.first_token_total_ms.saturating_add(first);
            Self::push_sample(&mut self.first_token_samples, first);
        }
        if let Some(cost) = cost_usd.filter(|c| c.is_finite() && *c >= 0.0) {
            self.cost_total_usd += cost;
            self.cost_reported_calls = self.cost_reported_calls.saturating_add(1);
        } else {
            self.cost_missing_calls = self.cost_missing_calls.saturating_add(1);
        }
        if let Some(name) = model.map(str::trim).filter(|name| !name.is_empty()) {
            self.last_model = name.chars().take(64).collect();
        }
    }

    fn avg(samples: &[u64]) -> u64 {
        if samples.is_empty() {
            0
        } else {
            ((samples.iter().sum::<u64>() as f64) / (samples.len() as f64)).round() as u64
        }
    }

    fn to_json(&self) -> Value {
        let cost_usd = if self.cost_reported_calls > 0 {
            json!((self.cost_total_usd * 1_000_000.0).round() / 1_000_000.0)
        } else {
            Value::Null
        };
        json!({
            "sinceMs": self.started_ms,
            "calls": self.calls,
            "promptTokens": self.prompt_tokens,
            "completionTokens": self.completion_tokens,
            "totalTokens": self.total_tokens,
            "reasoningTokens": self.reasoning_tokens,
            "reasoningReportedCalls": self.reasoning_reported_calls,
            "avgDurationMs": Self::avg(&self.duration_samples),
            "p95DurationMs": percentile_ms(&self.duration_samples, 95),
            "durationSamples": self.duration_samples.len(),
            "avgFirstTokenMs": Self::avg(&self.first_token_samples),
            "p95FirstTokenMs": percentile_ms(&self.first_token_samples, 95),
            "firstTokenSamples": self.first_token_samples.len(),
            "costUsd": cost_usd,
            "costReportedCalls": self.cost_reported_calls,
            "costMissingCalls": self.cost_missing_calls,
            "lastModel": self.last_model,
        })
    }
}

/// 本地快捷口令(零模型确定层)的命中与执行统计:只记固定动作类型和结果,不记用户口令原文。
#[derive(Default)]
struct QuickCommandUsage {
    total: u64,
    ok: u64,
    not_executed: u64,
    chains: u64,
    last_kind: String,
    last_outcome: String,
}

impl QuickCommandUsage {
    fn record(&mut self, kind: &str, outcome: &str, chain: bool) {
        self.total = self.total.saturating_add(1);
        if outcome == "ok" {
            self.ok = self.ok.saturating_add(1);
        } else {
            self.not_executed = self.not_executed.saturating_add(1);
        }
        if chain {
            self.chains = self.chains.saturating_add(1);
        }
        self.last_kind = kind.to_string();
        self.last_outcome = outcome.to_string();
    }

    fn to_json(&self) -> Value {
        json!({
            "total": self.total,
            "ok": self.ok,
            "notExecuted": self.not_executed,
            "chains": self.chains,
            "lastKind": self.last_kind,
            "lastOutcome": self.last_outcome,
        })
    }
}

/// 记录一次本地快捷口令执行结果(成功/未执行、是否多步链);只接收动作类型,不记录原文。
pub(crate) fn record_quick_command(kind: &str, outcome: &str, chain: bool) {
    if let Ok(mut st) = state().lock() {
        st.quick_usage.record(kind, outcome, chain);
    }
}

/// 记录一条真实模型用量(由 Web 对话层在收到后端 usage 帧时调用,仅接受数值与模型名)。
#[allow(clippy::too_many_arguments)]
pub fn record_model_usage(
    prompt_tokens: u64,
    completion_tokens: u64,
    total_tokens: Option<u64>,
    reasoning_tokens: Option<u64>,
    duration_ms: Option<u64>,
    first_token_ms: Option<u64>,
    cost_usd: Option<f64>,
    model: Option<&str>,
) -> Value {
    let mut st = match state().lock() {
        Ok(guard) => guard,
        Err(_) => return json!({ "ok": false, "error": "state lock poisoned" }),
    };
    let now = now_ms();
    st.model_usage.record(
        prompt_tokens,
        completion_tokens,
        total_tokens,
        reasoning_tokens,
        duration_ms,
        first_token_ms,
        cost_usd,
        model,
        now,
    );
    let snapshot = st.model_usage.to_json();
    json!({ "ok": true, "modelUsage": snapshot })
}

#[derive(Default)]
struct LoopGuardState {
    digest: String,
    count: u32,
    first_ms: u64,
}

impl LoopGuardState {
    fn clear(&mut self) {
        self.digest.clear();
        self.count = 0;
        self.first_ms = 0;
    }

    fn record(&mut self, action: &str, params: &Value, now: u64) {
        if !loop_guard_applies(action) {
            self.clear();
            return;
        }
        let digest = action_digest(action, params);
        if self.digest == digest && now.saturating_sub(self.first_ms) <= LOOP_GUARD_WINDOW_MS {
            self.count = self.count.saturating_add(1);
        } else {
            self.digest = digest;
            self.count = 1;
            self.first_ms = now;
        }
    }

    fn should_block(&self, action: &str, params: &Value, now: u64) -> bool {
        loop_guard_applies(action)
            && !self.digest.is_empty()
            && self.digest == action_digest(action, params)
            && self.count >= LOOP_GUARD_MAX_REPEAT
            && now.saturating_sub(self.first_ms) <= LOOP_GUARD_WINDOW_MS
    }
}

#[derive(Default)]
struct RuntimeState {
    stopped: bool,
    user_taken: bool,
    last_ai_input_tick: u32,
    last_activity_ms: u64,
    /// 最近一次动作摘要(给 HUD 显示“正在操作电脑”的具体一步,成功/未执行/失败都记)。
    last_action: String,
    /// 最近一次动作结果:`ok` 成功、`blocked` 模式挡下、`declined` 李总取消、`failed` 执行失败。
    last_outcome: String,
    /// 未成功时给 HUD 的人话原因(仅非 ok 结果有值,不暴露内部报错细节)。
    last_reason: String,
    /// 正在等待本机确认框批准的动作摘要;确认框关闭/超时后由守卫清空。
    pending_action: String,
    /// 本机确认框的截止时间(Unix 毫秒);用于给协作条显示还剩多少秒自动取消。
    pending_deadline_ms: u64,
    /// 当前动作是否仍在执行中;完成后转 false,让 HUD 分清“正在操作”与“刚做完”。
    in_flight: bool,
    /// 动作开始/被挡下时前台窗口的简短标签(应用名或窗口标题),让 HUD 显示“在哪里操作”。
    focus_window: String,
    /// 最近一次成功的变更动作摘要(动作名 + 参数),用于短时间重复动作守卫。
    last_success_digest: String,
    last_success_at_ms: u64,
    /// 连续相同变更动作的循环守卫状态(只记摘要与次数,不落盘、不外传参数)。
    loop_guard: LoopGuardState,
    /// 桌面动作延迟与结果统计(按动作名累计,给 HUD/本地统计窗口展示)。
    metrics: HashMap<String, ActionMetric>,
    metrics_started_ms: u64,
    /// 真实模型调用用量(输入/输出 token、首字与总耗时、可选成本),来自后端 usage 上报。
    model_usage: ModelUsageStats,
    /// 本地快捷口令(零模型确定层)的命中与执行统计,只记动作类型与结果,不落盘。
    quick_usage: QuickCommandUsage,
}

static STATE: OnceLock<Mutex<RuntimeState>> = OnceLock::new();
/// 桌面端 AppHandle,用于非语音入口触发电脑操作时弹出 HUD(仅 `spawn_guard` 初始化一次)。
static APP_HANDLE: OnceLock<AppHandle> = OnceLock::new();
static GUARD_STARTED: AtomicBool = AtomicBool::new(false);
/// 最近一个属于别的进程的前台窗口:用户点开 HUD 输入本地口令时,窗口控制/控件点击
/// 仍要落在刚才那个应用上,而不是落在协作条自己身上。
static LAST_EXTERNAL_FOREGROUND: AtomicIsize = AtomicIsize::new(0);
/// AI 正在注入事件时为 true:双击 Esc 守护忽略 AI 自己按下的 Esc,避免误急停。
static IN_ACTION: AtomicBool = AtomicBool::new(false);
/// 本机安全确认框正在等待用户点击时为 true;HUD 据此显示「等你确认」,
/// 与 `MessageBoxW` 的整个生命周期同进同出(Drop 守卫兜底,不担心提前返回泄漏)。
static AWAITING_CONFIRM: AtomicBool = AtomicBool::new(false);

struct AwaitingConfirmGuard;

impl Drop for AwaitingConfirmGuard {
    fn drop(&mut self) {
        AWAITING_CONFIRM.store(false, Ordering::Relaxed);
        if let Ok(mut st) = state().lock() {
            st.pending_action.clear();
            st.pending_deadline_ms = 0;
        }
    }
}

fn state() -> &'static Mutex<RuntimeState> {
    STATE.get_or_init(|| Mutex::new(RuntimeState::default()))
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn mode() -> ControlMode {
    if let Ok(guard) = MODE_OVERRIDE.lock() {
        if let Some(override_mode) = *guard {
            return override_mode;
        }
    }
    ControlMode::from_env()
}

/// 仅供本机 HUD 协作条点击模式徽章切换;模型/MCP 没有入口可改,防止 AI 自行放宽安全模式。
pub fn set_control_mode(raw: &str) -> Result<ControlMode, String> {
    let target = ControlMode::parse(raw)
        .ok_or_else(|| format!("未知的电脑控制模式: {}", raw.trim()))?;
    let mut guard = MODE_OVERRIDE
        .lock()
        .map_err(|_| "电脑控制模式状态锁异常".to_string())?;
    *guard = Some(target);
    Ok(target)
}

static MODE_OVERRIDE: Mutex<Option<ControlMode>> = Mutex::new(None);

/// 仅当总开关打开时上报动作;否则上报空数组,API 不会把 computer 指令投给本实例。
fn reported_actions_when(enabled: bool) -> Vec<&'static str> {
    if !enabled {
        return Vec::new();
    }
    let mut actions = COMPUTER_ACTIONS.to_vec();
    actions.extend_from_slice(DESKTOP_SESSION_ACTIONS);
    actions.extend_from_slice(DESKTOP_QUICK_ACTIONS);
    actions
}

pub fn reported_actions() -> Vec<&'static str> {
    reported_actions_when(crate::computer_control_enabled())
}

/// 原生桥回执允许透传的结构化错误码(与 Web 侧 computer 错误码语义对齐)。
pub fn is_known_error_code(code: &str) -> bool {
    matches!(
        code,
        "USER_TAKEOVER"
            | "AWAITING_USER"
            | "USER_DECLINED"
            | "CONFIRM_TIMEOUT"
            | "DUPLICATE_ACTION"
            | "LOOP_DETECTED"
            | "WINDOW_MISMATCH"
            | "WINDOW_NOT_FOUND"
            | "WINDOW_ACTIVATE_FAILED"
            | "COMPUTER_CONTROL_REQUIRED"
            | "GUIDE_ONLY"
            | "DRY_RUN"
            | "PARAM_INVALID"
            | "UNSUPPORTED_ACTION"
            | "ELEMENT_NOT_FOUND"
            | "APP_NOT_FOUND"
            | "NO_FOREGROUND_WINDOW"
            | "PRIVACY_SHIELDED"
            | "EXECUTION_FAILED"
    )
}

/// 启动双击 Esc 急停守护(幂等)。只在 `IHUI_DESKTOP_COMPUTER_CONTROL=1` 时工作。
fn is_own_process_window(hwnd: windows::Win32::Foundation::HWND) -> bool {
    if hwnd.0.is_null() {
        return true;
    }
    let mut pid: u32 = 0;
    unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
    }
    pid == unsafe { GetCurrentProcessId() }
}

fn remember_external_foreground() {
    let fg = unsafe { GetForegroundWindow() };
    if !is_own_process_window(fg) {
        LAST_EXTERNAL_FOREGROUND.store(fg.0 as isize, Ordering::Relaxed);
    }
}

pub(crate) fn external_foreground_hwnd() -> Option<isize> {
    let fg = unsafe { GetForegroundWindow() };
    if !is_own_process_window(fg) {
        LAST_EXTERNAL_FOREGROUND.store(fg.0 as isize, Ordering::Relaxed);
        return Some(fg.0 as isize);
    }
    let remembered = LAST_EXTERNAL_FOREGROUND.load(Ordering::Relaxed);
    if remembered != 0 {
        Some(remembered)
    } else {
        None
    }
}

/// 外部前台窗口在虚拟桌面上的矩形 (x, y, width, height)。
/// 自己(HUD/设置窗)在前台时沿用最近一次外部前台窗口；最小化、拿不到或宽高非正
/// 返回 None，由截屏选择逻辑回落主屏。
fn foreground_window_rect() -> Option<(i32, i32, i32, i32)> {
    let raw = external_foreground_hwnd()?;
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    if unsafe { IsIconic(hwnd).as_bool() } {
        return None;
    }
    let mut rect = RECT::default();
    unsafe { GetWindowRect(hwnd, &mut rect) }.ok()?;
    let width = rect.right - rect.left;
    let height = rect.bottom - rect.top;
    if width <= 0 || height <= 0 {
        return None;
    }
    Some((rect.left, rect.top, width, height))
}

/// 记录一次 Esc 按下并判断是否构成窗口内连按:过期后的按键会作为新的第一次重新计时,
/// 避免早先一次误按让双击急停长期失效。
fn note_double_escape_press(last_press: &mut Option<Instant>, now: Instant) -> bool {
    match *last_press {
        Some(prev) if now.saturating_duration_since(prev) <= DOUBLE_ESC_WINDOW => {
            *last_press = None;
            true
        }
        _ => {
            *last_press = Some(now);
            false
        }
    }
}

pub fn spawn_guard(app: AppHandle) {
    if GUARD_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let _ = APP_HANDLE.set(app.clone());
    std::thread::Builder::new()
        .name("ihui-computer-guard".to_string())
        .spawn(move || {
            let mut prev_down = false;
            let mut last_press: Option<Instant> = None;
            loop {
                std::thread::sleep(Duration::from_millis(GUARD_TICK_MS));
                remember_external_foreground();
                if !crate::computer_control_enabled() {
                    continue;
                }
                if IN_ACTION.load(Ordering::SeqCst) {
                    prev_down = false;
                    continue;
                }
                let down = unsafe { GetAsyncKeyState(VK_ESCAPE.0 as i32) & i16::MIN != 0 };
                if down && !prev_down {
                    let armed = {
                        let st = match state().lock() {
                            Ok(g) => g,
                            Err(_) => continue,
                        };
                        st.last_activity_ms > 0
                            && now_ms().saturating_sub(st.last_activity_ms)
                                <= ACTIVITY_ARM_WINDOW.as_millis() as u64
                    };
                    if armed {
                        if note_double_escape_press(&mut last_press, Instant::now()) {
                            if let Ok(mut st) = state().lock() {
                                st.stopped = true;
                            }
                            let _ = app.emit(
                                "desktop-computer-state",
                                json!({ "state": "stopped", "reason": "double_escape" }),
                            );
                        }
                    }
                } else if !down && prev_down {
                    // 仅记按下沿,不因长按重复触发。
                }
                prev_down = down;
            }
        })
        .ok();
}

/// 当前状态 JSON(设置页/HUD 轮询或事件恢复用)。
pub fn status_json() -> Value {
    let st = match state().lock() {
        Ok(g) => g,
        Err(_) => return json!({ "ok": false, "error": "state lock poisoned" }),
    };
    let now = now_ms();
    let active = st.last_activity_ms > 0
        && now.saturating_sub(st.last_activity_ms) <= ACTIVITY_ARM_WINDOW.as_millis() as u64;
    let awaiting = AWAITING_CONFIRM.load(Ordering::Relaxed);
    let last_action = if active { st.last_action.clone() } else { String::new() };
    let last_outcome = if active { st.last_outcome.clone() } else { String::new() };
    let last_reason = if active { st.last_reason.clone() } else { String::new() };
    let pending_action = if awaiting { st.pending_action.clone() } else { String::new() };
    let pending_seconds_left = if awaiting {
        pending_seconds_left(st.pending_deadline_ms, now)
    } else {
        0
    };
    json!({
        "ok": true,
        "enabled": crate::computer_control_enabled(),
        "mode": mode().as_str(),
        "stopped": st.stopped,
        "userTaken": st.user_taken,
        "awaiting": awaiting,
        "pendingAction": pending_action,
        "pendingSecondsLeft": pending_seconds_left,
        "active": active,
        "lastAction": last_action,
        "lastOutcome": last_outcome,
        "lastReason": last_reason,
        "inFlight": active && st.in_flight,
        "focusWindow": if active { st.focus_window.clone() } else { String::new() },
        "actions": COMPUTER_ACTIONS,
        "sessionActions": DESKTOP_SESSION_ACTIONS,
        "quickActions": DESKTOP_QUICK_ACTIONS,
        "loopGuard": {
            "limit": LOOP_GUARD_MAX_REPEAT,
            "windowMs": LOOP_GUARD_WINDOW_MS,
            "repeatCount": st.loop_guard.count,
        },
        "metrics": metrics_json_from(&st.metrics, st.metrics_started_ms),
        "modelUsage": st.model_usage.to_json(),
        "quickUsage": st.quick_usage.to_json(),
    })
}

fn pending_seconds_left(deadline_ms: u64, now: u64) -> u64 {
    if deadline_ms <= now {
        0
    } else {
        (deadline_ms - now + 999) / 1000
    }
}

/// 用户显式恢复:清除急停与接管态,下一次动作重新建立输入基线。
pub fn resume() -> Value {
    if let Ok(mut st) = state().lock() {
        st.stopped = false;
        st.user_taken = false;
        st.last_ai_input_tick = 0;
        st.last_activity_ms = 0;
        st.last_action.clear();
        st.last_outcome.clear();
        st.last_reason.clear();
        st.in_flight = false;
        st.focus_window.clear();
        st.last_success_digest.clear();
        st.last_success_at_ms = 0;
        st.loop_guard.clear();
    }
    let _ = status_json();
    status_json()
}

/// 用户显式急停。
pub fn stop() -> Value {
    if let Ok(mut st) = state().lock() {
        st.stopped = true;
    }
    status_json()
}


/// 原生侧专用会话动作入口(2026-12-23 立):屏幕标注与会话状态/急停/恢复。
/// 只由原生桥的 computer 分类在动作命中 `DESKTOP_SESSION_ACTIONS` 时调用;
/// 屏幕标注在 guide(只指不点)档也允许,因为它不注入任何键鼠输入。
pub async fn execute_session_action(action: &str, params: &Value) -> Result<Value, ComputerError> {
    if !crate::computer_control_enabled() {
        return Err(ComputerError::new(
            "COMPUTER_CONTROL_REQUIRED",
            "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」",
        ));
    }
    if !DESKTOP_SESSION_ACTIONS.contains(&action) {
        return Err(ComputerError::new(
            "UNSUPPORTED_ACTION",
            format!("Unsupported session action: {action}"),
        ));
    }
    match action {
        "session_status" => Ok(status_json()),
        "session_stop" => {
            let out = stop();
            if let Some(app) = APP_HANDLE.get() {
                crate::desktop_hud_window::notify_computer_activity(app);
            }
            Ok(out)
        }
        "session_resume" => {
            let (stopped, user_taken) = state()
                .lock()
                .map(|st| (st.stopped, st.user_taken))
                .unwrap_or((false, false));
            if stopped || user_taken {
                // 模型/远程入口恢复会话必须由本机用户点“是”,不能让模型自行清掉急停或接管态。
                let summary = "继续刚才暂停的电脑操作";
                match confirm_local(summary, false).await {
                    ConfirmAnswer::Approved => {}
                    ConfirmAnswer::Declined => {
                        return Err(ComputerError::new(
                            "USER_DECLINED",
                            confirm_cancel_reason(ConfirmAnswer::Declined),
                        ))
                    }
                    ConfirmAnswer::TimedOut => {
                        return Err(ComputerError::new(
                            "CONFIRM_TIMEOUT",
                            confirm_cancel_reason(ConfirmAnswer::TimedOut),
                        ))
                    }
                }
            }
            Ok(resume())
        }
        "overlay_annotate" => {
            let blocked = state()
                .lock()
                .map(|st| st.stopped || st.user_taken)
                .unwrap_or(false);
            if blocked {
                return Err(ComputerError::new(
                    "USER_TAKEOVER",
                    "你已接管或急停了电脑，我先停下",
                ));
            }
            let started = Instant::now();
            let summary = annotation_summary(params);
            mark_action_running(&summary);
            if let Some(app) = APP_HANDLE.get() {
                crate::desktop_hud_window::notify_computer_activity(app);
            }
            match crate::desktop_annotation_overlay::annotate(params) {
                Ok(data) => {
                    record_action_state(&summary, "ok", "");
                    record_timeline("overlay_annotate", params, started, "ok", None, None);
                    Ok(data)
                }
                Err(message) => {
                    record_action_state(&summary, "failed", "标注没画出来");
                    record_timeline(
                        "overlay_annotate",
                        params,
                        started,
                        "failed",
                        Some("EXECUTION_FAILED"),
                        Some("标注没画出来"),
                    );
                    Err(ComputerError::execution(message))
                }
            }
        }
        "overlay_clear" => {
            let started = Instant::now();
            let summary = "清除屏幕标注";
            match crate::desktop_annotation_overlay::clear() {
                Ok(data) => {
                    record_action_state(summary, "ok", "");
                    record_timeline("overlay_clear", params, started, "ok", None, None);
                    Ok(data)
                }
                Err(message) => {
                    record_action_state(summary, "failed", "标注没清掉");
                    record_timeline(
                        "overlay_clear",
                        params,
                        started,
                        "failed",
                        Some("EXECUTION_FAILED"),
                        Some("标注没清掉"),
                    );
                    Err(ComputerError::execution(message))
                }
            }
        }
        _ => Err(ComputerError::new(
            "UNSUPPORTED_ACTION",
            format!("Unsupported session action: {action}"),
        )),
    }
}

fn annotation_summary(params: &Value) -> String {
    let kind = params
        .get("kind")
        .and_then(Value::as_str)
        .unwrap_or("box")
        .trim()
        .to_ascii_lowercase();
    let verb = match kind.as_str() {
        "arrow" => "画箭头",
        "spotlight" => "高亮目标",
        "ellipse" => "画椭圆标出目标",
        "label" => "加文字标注",
        "freehand" | "pen" => "画自由曲线标记",
        _ => "画框标出目标",
    };
    let label = params.get("label").and_then(Value::as_str).map(str::trim).unwrap_or("");
    if label.is_empty() {
        format!("在屏幕上{verb}")
    } else {
        format!("在屏幕上{verb}：{}", clipped(label, 24))
    }
}


/// 本地快捷口令允许复用的既有电脑动作(与 `DESKTOP_QUICK_ACTIONS` 一起构成执行白名单)。
pub(crate) fn is_quick_action(action: &str) -> bool {
    DESKTOP_QUICK_ACTIONS.contains(&action)
        || matches!(
            action,
            "screenshot_screen" | "mouse_click" | "mouse_move" | "mouse_scroll" | "keyboard_type" | "keyboard_hotkey" | "keyboard_press" | "clipboard_set"
        )
}

/// 本地快捷命令入口:只接受本地口令可映射的动作,复用 `execute_action`
/// 完整安全门(总开关/四档模式/急停/接管/危险确认/物理接管/重复守卫/时间线)。
pub async fn execute_quick_action(action: &str, params: &Value) -> Result<Value, ComputerError> {
    if !is_quick_action(action) {
        return Err(ComputerError::new(
            "UNSUPPORTED_ACTION",
            format!("Unsupported quick action: {action}"),
        ));
    }
    execute_action(action, params).await
}

pub async fn execute_action(action: &str, params: &Value) -> Result<Value, ComputerError> {
    if !crate::computer_control_enabled() {
        return Err(ComputerError::new(
            "COMPUTER_CONTROL_REQUIRED",
            "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」",
        ));
    }
    if !COMPUTER_ACTIONS.contains(&action) && !DESKTOP_QUICK_ACTIONS.contains(&action) {
        return Err(ComputerError::new(
            "UNSUPPORTED_ACTION",
            format!("Unsupported action: {action}"),
        ));
    }

    let started = Instant::now();
    begin_action()?;
    if needs_input_privacy_guard(action) {
        if let Some(detail) = crate::desktop_privacy::active_input_shield_reason() {
            let summary = describe_action(action, params);
            record_action_state(&summary, "blocked", &detail);
            record_timeline(
                action,
                params,
                started,
                "blocked",
                Some("PRIVACY_SHIELDED"),
                Some(&detail),
            );
            return Err(ComputerError::new(
                "PRIVACY_SHIELDED",
                format!("隐私保护，已拦下这次操作:{detail}"),
            ));
        }
    }
    let expect_window = if is_read_only(action) {
        None
    } else {
        match expect_window_text(params) {
            Ok(value) => value,
            Err(err) => {
                let summary = describe_action(action, params);
                let reason = failure_reason(err.code);
                record_action_state(&summary, "blocked", reason);
                record_timeline(action, params, started, "blocked", Some(err.code), Some(reason));
                return Err(err);
            }
        }
    };
    let window_wait_ms = if is_read_only(action) {
        0
    } else {
        match wait_window_ms(params, expect_window.as_deref()) {
            Ok(value) => value,
            Err(err) => {
                let summary = describe_action(action, params);
                let reason = failure_reason(err.code);
                record_action_state(&summary, "blocked", reason);
                record_timeline(action, params, started, "blocked", Some(err.code), Some(reason));
                return Err(err);
            }
        }
    };
    let control_wait = if is_read_only(action) {
        0
    } else {
        match wait_control_ms(action, params) {
            Ok(value) => value,
            Err(err) => {
                let summary = describe_action(action, params);
                let reason = failure_reason(err.code);
                record_action_state(&summary, "blocked", reason);
                record_timeline(action, params, started, "blocked", Some(err.code), Some(reason));
                return Err(err);
            }
        }
    };
    if let Some(expected) = expect_window.as_deref() {
        let (mut title, mut app_name) = current_target_window();
        if !window_matches_expectation(&title, &app_name, expected) && window_wait_ms > 0 {
            if let Ok(mut st) = state().lock() {
                st.last_activity_ms = now_ms();
                st.last_action = format!("等“{}”窗口出现", clipped(expected, 12));
                st.last_outcome.clear();
                st.last_reason.clear();
                st.in_flight = true;
                st.focus_window = current_focus_label();
            }
            if let Some(app) = APP_HANDLE.get() {
                crate::desktop_hud_window::notify_computer_activity(app);
            }
            let deadline = Instant::now() + Duration::from_millis(window_wait_ms);
            loop {
                let interrupted = state()
                    .lock()
                    .map(|st| st.stopped || st.user_taken)
                    .unwrap_or(false);
                if interrupted {
                    let summary = describe_action(action, params);
                    let reason = "等待窗口时已停手";
                    record_action_state(&summary, "blocked", reason);
                    record_timeline(
                        action,
                        params,
                        started,
                        "blocked",
                        Some("USER_TAKEOVER"),
                        Some(reason),
                    );
                    return Err(ComputerError::new(
                        "USER_TAKEOVER",
                        "等待目标窗口时检测到急停或人工接管,已停止等待",
                    ));
                }
                let remaining = deadline.saturating_duration_since(Instant::now());
                if remaining.is_zero() {
                    break;
                }
                let step = remaining.min(Duration::from_millis(WINDOW_WAIT_POLL_MS));
                tokio::time::sleep(step).await;
                let (next_title, next_app) = current_target_window();
                title = next_title;
                app_name = next_app;
                if window_matches_expectation(&title, &app_name, expected) {
                    break;
                }
            }
        }
        if !window_matches_expectation(&title, &app_name, expected) {
            let summary = describe_action(action, params);
            let reason = failure_reason("WINDOW_MISMATCH");
            let current = focus_label_from(&title, &app_name);
            record_action_state(&summary, "blocked", reason);
            record_timeline(
                action,
                params,
                started,
                "blocked",
                Some("WINDOW_MISMATCH"),
                Some(reason),
            );
            let waited = if window_wait_ms > 0 {
                format!("等了 {window_wait_ms} 毫秒仍不匹配。")
            } else {
                String::new()
            };
            return Err(ComputerError::new(
                "WINDOW_MISMATCH",
                format!(
                    "动作已拦下:{reason}。{waited}期望窗口包含“{}”，当前窗口“{}”",
                    clipped(expected, 20),
                    if current.is_empty() { "未知" } else { &current }
                ),
            ));
        }
    }
    if !is_read_only(action) && is_duplicate_mutating(action, params, now_ms()) {
        let summary = describe_action(action, params);
        let reason = "同一个动作刚刚已经做过，已忽略这次重复调用";
        record_action_state(&summary, "blocked", reason);
        record_timeline(
            action,
            params,
            started,
            "blocked",
            Some("DUPLICATE_ACTION"),
            Some(reason),
        );
        return Err(ComputerError::new(
            "DUPLICATE_ACTION",
            format!("重复动作已拦截:{reason}"),
        ));
    }
    if !is_read_only(action) && loop_guard_blocking(action, params, now_ms()) {
        let summary = describe_action(action, params);
        let reason = failure_reason("LOOP_DETECTED");
        record_action_state(&summary, "blocked", reason);
        record_timeline(
            action,
            params,
            started,
            "blocked",
            Some("LOOP_DETECTED"),
            Some(reason),
        );
        return Err(ComputerError::new(
            "LOOP_DETECTED",
            format!("循环守卫已拦截:{reason}({LOOP_GUARD_MAX_REPEAT} 次/{LOOP_GUARD_WINDOW_MS}ms)"),
        ));
    }
    if let Some(app) = APP_HANDLE.get() {
        crate::desktop_hud_window::notify_computer_activity(app);
    }

    if is_read_only(action) {
        let summary = describe_action(action, params);
        mark_action_running(&summary);
        let result = execute_read_only(action, params).await;
        match &result {
            Ok(_) => {
                finish_read_only(action, params);
                record_timeline(action, params, started, "ok", None, None);
            }
            Err(err) => {
                let outcome = outcome_for_error(err.code);
                record_action_state(&summary, "failed", failure_reason(err.code));
                record_timeline(
                    action,
                    params,
                    started,
                    outcome,
                    Some(err.code),
                    Some(failure_reason(err.code)),
                );
            }
        }
        return result;
    }

    let summary = describe_action(action, params);
    let danger = is_dangerous(action, params);
    let current_mode = mode();
    match current_mode {
        ControlMode::Guide => {
            let reason = "当前是仅指引模式，不代操作";
            record_action_state(&summary, "blocked", reason);
            record_timeline(action, params, started, "blocked", Some("GUIDE_ONLY"), Some(reason));
            return Err(ComputerError::new(
                "GUIDE_ONLY",
                format!("当前是仅指引模式,不代操作。请李总自己执行:{summary}"),
            ));
        }
        ControlMode::DryRun => {
            let reason = "当前是预演模式，没有真正动手";
            record_action_state(&summary, "blocked", reason);
            record_timeline(action, params, started, "blocked", Some("DRY_RUN"), Some(reason));
            return Err(ComputerError::new(
                "DRY_RUN",
                format!("预演模式:未实际执行 {summary}"),
            ));
        }
        ControlMode::StepConfirm => {
            let answer = confirm_local(&summary, danger).await;
            if answer != ConfirmAnswer::Approved {
                let reason = confirm_cancel_reason(answer);
                record_action_state(&summary, confirm_outcome(answer), reason);
                record_timeline(action, params, started, confirm_outcome(answer), Some("USER_DECLINED"), Some(reason));
                return Err(ComputerError::new(
                    "USER_DECLINED",
                    "李总未确认该动作,已取消(模型不能代批)",
                ));
            }
        }
        ControlMode::Standard => {
            let answer = if danger {
                confirm_local(&summary, true).await
            } else {
                ConfirmAnswer::Approved
            };
            if answer != ConfirmAnswer::Approved {
                let reason = confirm_cancel_reason(answer);
                record_action_state(&summary, confirm_outcome(answer), reason);
                record_timeline(action, params, started, confirm_outcome(answer), Some("USER_DECLINED"), Some(reason));
                return Err(ComputerError::new(
                    "USER_DECLINED",
                    "该动作可能发送/删除/付款或修改凭据,李总未确认,已取消",
                ));
            }
        }
    }

    mark_action_running(&summary);
    IN_ACTION.store(true, Ordering::SeqCst);
    let result = execute_mutating(action, params).await;
    IN_ACTION.store(false, Ordering::SeqCst);
    let (outcome, reason) = match &result {
        Ok(_) => ("ok", String::new()),
        Err(err) => (outcome_for_error(err.code), err.hud_failure_reason()),
    };
    // 即使本次注入中途失败/被拒,也重记输入基线,避免把自己的事件误判成人类接管。
    finish_mutating(action, params, &summary, outcome, &reason);
    match &result {
        Ok(_) => record_timeline(action, params, started, outcome, None, None),
        Err(err) => record_timeline(
            action,
            params,
            started,
            outcome,
            Some(err.code),
            Some(&reason),
        ),
    }
    result
}

fn begin_action() -> Result<(), ComputerError> {
    let tick = last_input_tick();
    let mut st = state().lock().map_err(|_| ComputerError::execution("state lock poisoned"))?;
    st.last_activity_ms = now_ms();
    if st.stopped {
        return Err(ComputerError::new(
            "USER_TAKEOVER",
            "已急停(连按 Esc)。请李总明确说“继续”或点恢复后再操作",
        ));
    }
    if st.user_taken {
        return Err(ComputerError::new(
            "USER_TAKEOVER",
            "检测到李总接管了鼠标/键盘,AI 已暂停;请点恢复或明确说“继续”",
        ));
    }
    if st.last_ai_input_tick != 0 {
        let delta = tick.wrapping_sub(st.last_ai_input_tick);
        if delta > 60 && delta < 0x8000_0000 {
            st.user_taken = true;
            return Err(ComputerError::new(
                "USER_TAKEOVER",
                "检测到物理输入(鼠标/键盘)接管,AI 已暂停;请点恢复或明确说“继续”",
            ));
        }
    }
    Ok(())
}

fn finish_read_only(action: &str, params: &Value) {
    let summary = describe_action(action, params);
    if let Ok(mut st) = state().lock() {
        st.last_activity_ms = now_ms();
        st.last_action = summary;
        st.last_outcome = "ok".to_string();
        st.last_reason.clear();
        st.in_flight = false;
    }
}

fn outcome_for_error(code: &str) -> &'static str {
    match code {
        "USER_DECLINED" => "declined",
        "GUIDE_ONLY" | "DRY_RUN" | "DUPLICATE_ACTION" | "LOOP_DETECTED" | "WINDOW_MISMATCH" | "WINDOW_NOT_FOUND" | "WINDOW_ACTIVATE_FAILED" | "PRIVACY_SHIELDED" => {
            "blocked"
        }
        _ => "failed",
    }
}

/// 把内核错误码翻成给用户看的一句话,不把内部报错细节和参数原样甩到 HUD 上。
pub(crate) fn failure_reason(code: &str) -> &'static str {
    match code {
        "USER_TAKEOVER" => "你已接管或急停了电脑，我先停下",
        "COMPUTER_CONTROL_REQUIRED" => "电脑控制总开关没开",
        "PARAM_INVALID" => "这一步的参数不对，没法执行",
        "UNSUPPORTED_ACTION" => "这个动作暂不支持",
        "GUIDE_ONLY" => "当前是仅指引模式，不代操作",
        "DRY_RUN" => "当前是预演模式，没有真正动手",
        "USER_DECLINED" => "这一步没有获得确认，已取消",
        "DUPLICATE_ACTION" => "同一个动作刚做过，已忽略这次重复调用",
    "LOOP_DETECTED" => "动作重复太多次，已拦下",
    "WINDOW_MISMATCH" => "窗口跟预期不一致，已停手",
        "WINDOW_NOT_FOUND" => "没找到要切换的窗口",
        "WINDOW_ACTIVATE_FAILED" => "窗口没切到前台，已停手",
        "ELEMENT_NOT_FOUND" => "当前窗口里没找到这个可点控件",
        "APP_NOT_FOUND" => "没找到这个应用，换个准确的名字试试",
        "NO_FOREGROUND_WINDOW" => "当前没有可操作的前台窗口",
        "PRIVACY_SHIELDED" => "隐私保护，已停手",
        _ => "系统没执行成功，可以让我再试一次",
    }
}

fn clipped(text: &str, max_chars: usize) -> String {
    text.chars().take(max_chars).collect()
}

/// 给已有 AI 操作时间线生成安全的目标摘要:只留屏幕/坐标/滚轮方向/按键名,
/// 绝不记录 `keyboard_type` 的输入文本和 `clipboard_set` 的剪贴板内容。
fn timeline_target(action: &str, params: &Value) -> Option<String> {
    match action {
        "screenshot_screen" => Some(
            params
                .get("displayIndex")
                .and_then(Value::as_u64)
                .map(|index| format!("屏幕 {}", index + 1))
                .unwrap_or_else(|| "前台窗口屏幕".to_string()),
        ),
        "mouse_move" => {
            let x = params.get("x").and_then(Value::as_f64)?;
            let y = params.get("y").and_then(Value::as_f64)?;
            let absolute = params.get("absolute").and_then(Value::as_bool).unwrap_or(true);
            if absolute {
                Some(format!("坐标 ({:.0}, {:.0})", x, y))
            } else {
                Some(format!("相对移动 ({:.0}, {:.0})", x, y))
            }
        }
        "mouse_click" => {
            let x = params.get("x").and_then(Value::as_f64)?;
            let y = params.get("y").and_then(Value::as_f64)?;
            let button = match params.get("button").and_then(Value::as_str).unwrap_or("left") {
                "right" => "右键",
                "middle" => "中键",
                _ => "左键",
            };
            let count = params.get("count").and_then(Value::as_u64).unwrap_or(1);
            if count > 1 {
                Some(format!("坐标 ({:.0}, {:.0}) {} {} 次", x, y, button, count))
            } else {
                Some(format!("坐标 ({:.0}, {:.0}) {}", x, y, button))
            }
        }
        "mouse_scroll" => {
            let dx = params.get("deltaX").and_then(Value::as_i64).unwrap_or(0);
            let dy = params.get("deltaY").and_then(Value::as_i64).unwrap_or(0);
            if dx == 0 && dy == 0 {
                None
            } else if dx != 0 && dy != 0 {
                Some(format!("竖向 {} 格 横向 {} 格", dy, dx))
            } else if dx != 0 {
                Some(format!("横向 {} 格", dx))
            } else {
                Some(format!("竖向 {} 格", dy))
            }
        }
        "keyboard_press" => {
            let key = params.get("key").and_then(Value::as_str)?.trim();
            if key.is_empty() {
                None
            } else {
                Some(format!("键 {}", clipped(key, 40)))
            }
        }
        "keyboard_hotkey" => {
            let keys: Vec<&str> = params
                .get("keys")
                .and_then(Value::as_array)?
                .iter()
                .filter_map(Value::as_str)
                .map(str::trim)
                .filter(|key| !key.is_empty())
                .collect();
            if keys.is_empty() {
                None
            } else {
                Some(format!("组合键 {}", clipped(&keys.join("+"), 40)))
            }
        }
        "launch_app" => params
            .get("name")
            .and_then(Value::as_str)
            .map(|name| format!("应用 {}", clipped(name, 24))),
        "click_index" | "hover_index" => params
            .get("index")
            .and_then(Value::as_u64)
            .map(|index| format!("第 {} 个控件", index)),
        "click_label" | "hover_label" => params
            .get("label")
            .and_then(Value::as_str)
            .map(|label| format!("控件“{}”", clipped(label, 24))),
        "close_window" => Some("当前窗口".to_string()),
        "minimize_window" => Some("当前窗口".to_string()),
        "maximize_window" => Some("当前窗口".to_string()),
        "restore_window" => Some("当前窗口".to_string()),
        "topmost_window" | "move_window" => Some("当前窗口".to_string()),
        "drag_label" => {
            let from = params
                .get("fromLabel")
                .and_then(Value::as_str)
                .map(|label| clipped(label, 24))?;
            if let Some(to) = params
                .get("toLabel")
                .and_then(Value::as_str)
                .map(|label| clipped(label, 24))
            {
                Some(format!("控件“{from}” → 控件“{to}”"))
            } else {
                let x = params.get("toX").and_then(Value::as_f64)?;
                let y = params.get("toY").and_then(Value::as_f64)?;
                Some(format!("控件“{from}” → 坐标 ({x:.0}, {y:.0})"))
            }
        }
        "show_desktop" => Some("桌面".to_string()),
        _ => None,
    }
}

fn record_metric(action: &str, outcome: &str, elapsed_ms: u64) {
    if let Ok(mut st) = state().lock() {
        if st.metrics_started_ms == 0 {
            st.metrics_started_ms = now_ms().saturating_sub(elapsed_ms);
        }
        st.metrics
            .entry(action.to_string())
            .or_default()
            .record(outcome, elapsed_ms);
    }
}

/// 把桌面动作同步记进已有的 AI 操作时间线(与浏览器动作同一份 60 条上限与落盘文件),
/// 同时累计延迟/成功率统计,让 HUD 统计窗口和现有「AI 操作记录」共用同一笔事实。
fn record_timeline(
    action: &str,
    params: &Value,
    started: Instant,
    outcome: &str,
    code: Option<&str>,
    error: Option<&str>,
) {
    let elapsed_ms = started.elapsed().as_millis() as u64;
    record_metric(action, outcome, elapsed_ms);
    let name = format!("computer_{action}");
    crate::embedded_browser_agent_tools::record_action_with_target(
        &name,
        timeline_target(action, params),
        outcome == "ok",
        elapsed_ms,
        code,
        error,
    );
}

/// 动作真正开始前先写进状态:执行/截屏期间 HUD 就显示当前这一步,并清掉上一笔结果,
/// 避免长动作期间还挂着上一笔的“操作没成功/已取消”或旧动作名。
fn mark_action_running(summary: &str) {
    if let Ok(mut st) = state().lock() {
        st.last_activity_ms = now_ms();
        st.last_action = summary.to_string();
        st.last_outcome.clear();
        st.last_reason.clear();
        st.in_flight = true;
        st.focus_window = current_focus_label();
    }
}

/// 模式挡下、李总取消或执行失败时也记下动作与结果,让 HUD 明确显示「没有执行 / 已取消」,
/// 而不是停在上一笔成功动作上或让用户以为正在操作。
fn record_action_state(summary: &str, outcome: &str, reason: &str) {
    if let Ok(mut st) = state().lock() {
        st.last_activity_ms = now_ms();
        st.last_action = summary.to_string();
        st.last_outcome = outcome.to_string();
        st.last_reason = reason.to_string();
        st.in_flight = false;
        st.focus_window = current_focus_label();
    }
}

const DUPLICATE_ACTION_WINDOW: Duration = Duration::from_millis(600);
/// 循环守卫:同一保护动作连续做到第 5 次仍成功,第 6 次在 12 秒窗口内直接拦下。
/// 滚动和移动鼠标不进守卫(连续滚页/长距离移动是正常用法),只读动作也不计数。
const LOOP_GUARD_MAX_REPEAT: u32 = 5;
const LOOP_GUARD_WINDOW_MS: u64 = 12_000;

fn loop_guard_applies(action: &str) -> bool {
    !is_read_only(action) && !matches!(action, "mouse_move" | "mouse_scroll" | "hover_label" | "hover_index")
}

fn action_digest(action: &str, params: &Value) -> String {
    format!("{action}:{params}")
}

fn loop_guard_blocking(action: &str, params: &Value, now: u64) -> bool {
    let Ok(st) = state().lock() else {
        return false;
    };
    st.loop_guard.should_block(action, params, now)
}

fn is_duplicate_mutating(action: &str, params: &Value, now: u64) -> bool {
    let Ok(st) = state().lock() else {
        return false;
    };
    let digest = action_digest(action, params);
    !st.last_success_digest.is_empty()
        && st.last_success_digest == digest
        && now.saturating_sub(st.last_success_at_ms) <= DUPLICATE_ACTION_WINDOW.as_millis() as u64
}

fn finish_mutating(action: &str, params: &Value, summary: &str, outcome: &str, reason: &str) {
    // 等系统把本次 SendInput 计入 GetLastInputInfo 的 15.6ms tick,再记基线,
    // 避免把自己的注入误判成“人类接管”。
    std::thread::sleep(Duration::from_millis(55));
    let tick = last_input_tick();
    let finished_at = now_ms();
    if let Ok(mut st) = state().lock() {
        st.last_ai_input_tick = tick;
        st.last_activity_ms = finished_at;
        st.last_action = summary.to_string();
        st.last_outcome = outcome.to_string();
        st.last_reason = reason.to_string();
        st.in_flight = false;
        st.loop_guard.record(action, params, finished_at);
        if outcome == "ok" {
            st.last_success_digest = action_digest(action, params);
            st.last_success_at_ms = finished_at;
        }
    }
}

/// 把前台窗口的标题/应用名折成 HUD 能放下的一行短标签;标题优先,退而用应用名。
fn focus_label_from(title: &str, app_name: &str) -> String {
    let clean = |raw: &str| {
        raw.chars()
            .map(|c| if c.is_control() { ' ' } else { c })
            .collect::<String>()
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
    };
    let title = clean(title);
    let app = clean(app_name);
    let source = if title.is_empty() { app } else { title };
    if source.chars().count() <= 24 {
        source
    } else {
        let mut short: String = source.chars().take(24).collect();
        short.push('…');
        short
    }
}

pub(crate) fn window_title_text(hwnd: windows::Win32::Foundation::HWND) -> String {
    let len = unsafe { GetWindowTextLengthW(hwnd) };
    if len <= 0 {
        return String::new();
    }
    let mut buf = vec![0u16; len as usize + 1];
    let written = unsafe { GetWindowTextW(hwnd, &mut buf) };
    String::from_utf16_lossy(&buf[..written.max(0) as usize])
}

/// 当前真正要操作的外部窗口(标题, 应用名)。用户在 HUD 口令条里时前台是本进程,
/// 回落到刚才记住的外部前台窗口标题,避免把协作条自己当目标。
fn current_target_window() -> (String, String) {
    let fg = unsafe { GetForegroundWindow() };
    if is_own_process_window(fg) {
        let remembered = LAST_EXTERNAL_FOREGROUND.load(Ordering::Relaxed);
        if remembered != 0 {
            let title = window_title_text(windows::Win32::Foundation::HWND(
                remembered as *mut core::ffi::c_void,
            ));
            if !title.is_empty() {
                return (title, String::new());
            }
        }
    }
    match crate::active_window_impl::get() {
        Ok(info) => (info.title, info.app_name),
        Err(_) => (String::new(), String::new()),
    }
}

fn current_focus_label() -> String {
    let (title, app) = current_target_window();
    focus_label_from(&title, &app)
}

fn expect_window_text(params: &Value) -> Result<Option<String>, ComputerError> {
    match params.get("expectWindow") {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(raw)) => {
            let trimmed = raw.trim();
            if trimmed.is_empty() {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    "expectWindow 不能为空字符串",
                ));
            }
            if trimmed.chars().count() > 80 {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    "expectWindow 最长 80 个字符",
                ));
            }
            Ok(Some(trimmed.to_string()))
        }
        Some(_) => Err(ComputerError::new(
            "PARAM_INVALID",
            "expectWindow 必须是字符串",
        )),
    }
}

/// 期望窗口匹配:忽略大小写,只要窗口标题或应用名包含期望文本就算匹配。
fn window_matches_expectation(title: &str, app_name: &str, expected: &str) -> bool {
    let needle = expected.trim().to_lowercase();
    if needle.is_empty() {
        return false;
    }
    title.to_lowercase().contains(&needle) || app_name.to_lowercase().contains(&needle)
}

/// 把 UIA 可点控件折成模型可直接定位的 JSON:保留 1 起序号、标签、类型、包围盒与中心点。
fn controls_json(elements: &[crate::desktop_uia::UiElement]) -> Value {
    Value::Array(
        elements
            .iter()
            .map(|element| {
                json!({
                    "index": element.index,
                    "name": element.name,
                    "type": crate::desktop_uia::control_type_label(element.control_type),
                    "bounds": {
                        "x": element.x,
                        "y": element.y,
                        "width": element.width,
                        "height": element.height,
                    },
                    "center": {
                        "x": (element.x + element.width / 2.0).round(),
                        "y": (element.y + element.height / 2.0).round(),
                    },
                })
            })
            .collect(),
    )
}

/// 打开应用后判断前台是否已切到新的外部窗口。
fn foreground_switched_from(before_hwnd: isize, after_hwnd: isize, after_is_own: bool) -> bool {
    !after_is_own && after_hwnd != 0 && after_hwnd != before_hwnd
}

fn wait_window_ms(params: &Value, expected: Option<&str>) -> Result<u64, ComputerError> {
    match params.get("waitWindowMs") {
        None | Some(Value::Null) => Ok(0),
        Some(Value::Number(value)) => {
            let Some(ms) = value.as_u64() else {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    "waitWindowMs 必须是 0-5000 的整数毫秒",
                ));
            };
            if ms > WINDOW_WAIT_MAX_MS {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    format!("waitWindowMs 最长 {WINDOW_WAIT_MAX_MS} 毫秒"),
                ));
            }
            if ms > 0 && expected.is_none() {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    "waitWindowMs 需要同时提供 expectWindow",
                ));
            }
            Ok(ms)
        }
        Some(_) => Err(ComputerError::new(
            "PARAM_INVALID",
            "waitWindowMs 必须是 0-5000 的整数毫秒",
        )),
    }
}

fn wait_control_ms(action: &str, params: &Value) -> Result<u64, ComputerError> {
    match params.get("waitControlMs") {
        None | Some(Value::Null) => Ok(0),
        Some(Value::Number(value)) => {
            let Some(ms) = value.as_u64() else {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    "waitControlMs 必须是 0-5000 的整数毫秒",
                ));
            };
            if ms > CONTROL_WAIT_MAX_MS {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    format!("waitControlMs 最长 {CONTROL_WAIT_MAX_MS} 毫秒"),
                ));
            }
            if ms > 0 && !matches!(action, "click_label" | "click_index" | "hover_label" | "hover_index" | "drag_label") {
                return Err(ComputerError::new(
                    "PARAM_INVALID",
                    "waitControlMs 只能用于 click_label、click_index、hover_label、hover_index 或 drag_label",
                ));
            }
            Ok(ms)
        }
        Some(_) => Err(ComputerError::new(
            "PARAM_INVALID",
            "waitControlMs 必须是 0-5000 的整数毫秒",
        )),
    }
}

fn drag_duration_ms(params: &Value) -> Result<u64, ComputerError> {
    match params.get("durationMs") {
        // 独立鼠标速度档只缩放默认拖拽/滑动时长;模型显式传 durationMs 时尊重其指定值。
        None | Some(Value::Null) => Ok(crate::desktop_xiaofang_settings::pointer_speed()
            .scale_drag_ms(crate::desktop_xiaofang_settings::action_speed().default_drag_ms())),
        Some(value) => value
            .as_u64()
            .filter(|ms| (100..=3000).contains(ms))
            .ok_or_else(|| ComputerError::invalid("durationMs 必须是 100-3000 的整数毫秒")),
    }
}

fn is_read_only(action: &str) -> bool {
    matches!(action, "screenshot_screen" | "active_window" | "clipboard_get")
}

/// 这些动作会向当前前台窗口注入鼠标/键盘/文本或写系统剪贴板,隐私应用与密码框前必须先拦下。
fn needs_input_privacy_guard(action: &str) -> bool {
    matches!(
        action,
        "mouse_move"
            | "mouse_click"
            | "keyboard_type"
            | "mouse_scroll"
            | "keyboard_press"
            | "keyboard_hotkey"
            | "clipboard_set"
            | "click_index"
            | "click_label"
            | "hover_label"
            | "hover_index"
            | "mouse_drag"
            | "drag_label"
    )
}

async fn execute_read_only(action: &str, params: &Value) -> Result<Value, ComputerError> {
    match action {
        "screenshot_screen" => {
            // 桌面助手类隐私底线:敏感应用/隐私标题/密码输入框前不截屏,模型参数无法关闭。
            if let Some(reason) = crate::desktop_privacy::active_shield_reason() {
                return Err(ComputerError::new("PRIVACY_SHIELDED", reason));
            }
            let display_index = params
                .get("displayIndex")
                .and_then(Value::as_u64)
                .map(|v| v as usize);
            let region = params.get("region").and_then(Value::as_array).and_then(|arr| {
                if arr.len() < 4 {
                    return None;
                }
                Some((
                    arr[0].as_f64().unwrap_or(-1.0),
                    arr[1].as_f64().unwrap_or(-1.0),
                    arr[2].as_f64().unwrap_or(-1.0),
                    arr[3].as_f64().unwrap_or(-1.0),
                ))
            });
            let changed_only = params
                .get("changedOnly")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let max_width = params
                .get("maxWidth")
                .and_then(Value::as_u64)
                .filter(|w| *w >= 160)
                .map(|w| w.min(2560) as u32);
            tokio::task::spawn_blocking(move || {
                capture_screenshot_value(display_index, region, changed_only, max_width)
            })
            .await
            .map_err(|e| ComputerError::execution(format!("截屏任务失败: {e}")))?
        }
        "active_window" => {
            let value = crate::active_window()
                .map_err(ComputerError::execution)?;
            let mut value = serde_json::to_value(value)
                .map_err(|e| ComputerError::execution(format!("序列化活动窗口失败: {e}")))?;
            // 附带当前光标物理坐标(可选字段):实时语音意图先行在相对移动前记下起点,
            // 回滚时可绝对还原;旧调用方忽略新增字段即可。
            if let Some((cursor_x, cursor_y)) = crate::desktop_cursor_overlay::cursor_position() {
                if let Some(obj) = value.as_object_mut() {
                    obj.insert("cursorX".to_string(), Value::from(cursor_x.round() as i64));
                    obj.insert("cursorY".to_string(), Value::from(cursor_y.round() as i64));
                }
            }
            if params
                .get("includeWindows")
                .and_then(Value::as_bool)
                .unwrap_or(false)
            {
                let listing = open_windows_payload(&visible_top_level_windows());
                if let (Some(obj), Some(extra)) = (value.as_object_mut(), listing.as_object()) {
                    for (key, item) in extra {
                        obj.insert(key.clone(), item.clone());
                    }
                }
            }
            if params
                .get("includeControls")
                .and_then(Value::as_bool)
                .unwrap_or(false)
            {
                if let Some(detail) = crate::desktop_privacy::active_input_shield_reason() {
                    if let Some(obj) = value.as_object_mut() {
                        obj.insert("controlsError".to_string(), Value::String(detail));
                    }
                } else if let Some(raw) = external_foreground_hwnd() {
                    match tokio::task::spawn_blocking(move || {
                        crate::desktop_uia::elements_for_window(raw, 60)
                    })
                    .await
                    {
                        Ok(Ok(elements)) => {
                            if let Some(obj) = value.as_object_mut() {
                                obj.insert("controls".to_string(), controls_json(&elements));
                                obj.insert(
                                    "controlsCount".to_string(),
                                    Value::from(elements.len() as u64),
                                );
                            }
                        }
                        Ok(Err(message)) => {
                            if let Some(obj) = value.as_object_mut() {
                                obj.insert("controlsError".to_string(), Value::String(message));
                            }
                        }
                        Err(err) => {
                            if let Some(obj) = value.as_object_mut() {
                                obj.insert(
                                    "controlsError".to_string(),
                                    Value::String(format!("控件读取任务失败: {err}")),
                                );
                            }
                        }
                    }
                } else if let Some(obj) = value.as_object_mut() {
                    obj.insert(
                        "controlsError".to_string(),
                        Value::String("当前没有可操作的前台窗口".to_string()),
                    );
                }
            }
            Ok(value)
        }
        "clipboard_get" => {
            let format = params.get("format").and_then(Value::as_str).map(str::to_string);
            let result = crate::clipboard_get(format)
                .await
                .map_err(ComputerError::execution)?;
            serde_json::to_value(result)
                .map_err(|e| ComputerError::execution(format!("序列化剪贴板失败: {e}")))
        }
        _ => Err(ComputerError::new("UNSUPPORTED_ACTION", action)),
    }
}

async fn execute_mutating(action: &str, params: &Value) -> Result<Value, ComputerError> {
    let control_wait = wait_control_ms(action, params)?;
    match action {
        "mouse_move" => {
            let absolute = params.get("absolute").and_then(Value::as_bool).unwrap_or(true);
            if absolute {
                let monitors = crate::remote::capture::list_monitors();
                let (x, y) = resolve_point(params, &monitors)?;
                move_pointer(x, y)?;
                crate::desktop_cursor_overlay::pulse("move", x, y);
            } else {
                let dx = number(params, "x")?;
                let dy = number(params, "y")?;
                // 用当前指针位置加位移后再绝对定位,避免 Windows 指针加速把相对位移放大。
                let cursor = crate::desktop_cursor_overlay::cursor_position().ok_or_else(|| {
                    ComputerError::new("NO_CURSOR_POSITION", "读取当前鼠标位置失败")
                })?;
                let (target_x, target_y) = relative_move_target(cursor, dx, dy, virtual_screen());
                move_pointer(target_x, target_y)?;
                crate::desktop_cursor_overlay::pulse("move", target_x, target_y);
            }
        }
        "mouse_click" => {
            let monitors = crate::remote::capture::list_monitors();
            let (x, y) = resolve_point(params, &monitors)?;
            let button = params.get("button").and_then(Value::as_str).unwrap_or("left");
            let count = params
                .get("count")
                .and_then(Value::as_u64)
                .unwrap_or(1)
                .clamp(1, 10) as u32;
            click_pointer(x, y, button, count)?;
            crate::desktop_cursor_overlay::pulse("click", x, y);
        }
        "mouse_drag" => {
            let monitors = crate::remote::capture::list_monitors();
            let (from, to) = if params
                .get("relative")
                .and_then(Value::as_bool)
                .unwrap_or(false)
            {
                let dx = number(params, "dx")?;
                let dy = number(params, "dy")?;
                if dx == 0.0 && dy == 0.0 {
                    return Err(ComputerError::invalid("dx/dy 不能同时为 0"));
                }
                if dx.abs() > 10_000.0 || dy.abs() > 10_000.0 {
                    return Err(ComputerError::invalid("相对拖拽距离不能超过 10000 像素"));
                }
                let cursor = crate::desktop_cursor_overlay::cursor_position().ok_or_else(|| {
                    ComputerError::new("NO_CURSOR_POSITION", "读取当前鼠标位置失败")
                })?;
                let to = relative_drag_target(cursor, dx, dy, &monitors)?;
                (cursor, to)
            } else {
                (
                    resolve_point(params, &monitors)?,
                    resolve_named_point(params, &monitors, "toX", "toY")?,
                )
            };
            let button = params.get("button").and_then(Value::as_str).unwrap_or("left");
            let duration_ms = drag_duration_ms(params)?;
            drag_pointer(from, to, button, duration_ms)?;
            crate::desktop_cursor_overlay::pulse("move", to.0, to.1);
        }
        "mouse_scroll" => {
            // 单位是滚轮格(与 MCP schema / 页面桥 enigo 一致),原生侧再换算成 SendInput 的 120 倍。
            let delta_y = params.get("deltaY").and_then(Value::as_i64).unwrap_or(0);
            let delta_x = params.get("deltaX").and_then(Value::as_i64).unwrap_or(0);
            if delta_y == 0 && delta_x == 0 {
                return Err(ComputerError::invalid("deltaY/deltaX 不能同时为 0"));
            }
            let mut anchor = (None, None);
            if let (Some(_), Some(_)) = (
                params.get("x").and_then(Value::as_f64),
                params.get("y").and_then(Value::as_f64),
            ) {
                let monitors = crate::remote::capture::list_monitors();
                let (x, y) = resolve_point(params, &monitors)?;
                move_pointer(x, y)?;
                anchor = (Some(x), Some(y));
            }
            if delta_y != 0 {
                scroll_pointer(delta_y.clamp(-10_000, 10_000) as i32, false)?;
            }
            if delta_x != 0 {
                scroll_pointer(delta_x.clamp(-10_000, 10_000) as i32, true)?;
            }
            let point = match anchor {
                (Some(x), Some(y)) => Some((x, y)),
                _ => crate::desktop_cursor_overlay::cursor_position(),
            };
            if let Some((x, y)) = point {
                crate::desktop_cursor_overlay::pulse("scroll", x, y);
            }
        }
        "keyboard_type" => {
            let text = params
                .get("text")
                .and_then(Value::as_str)
                .ok_or_else(|| ComputerError::invalid("text 必填"))?;
            if text.chars().count() > MAX_TEXT_CHARS {
                return Err(ComputerError::invalid(format!(
                    "text too long: max {MAX_TEXT_CHARS} chars"
                )));
            }
            let delay = match params.get("delay").and_then(Value::as_u64) {
                Some(delay) => delay.min(100),
                None => crate::desktop_xiaofang_settings::action_speed()
                    .type_delay_ms()
                    .min(100),
            };
            type_text(text, delay)?;
        }
        "keyboard_press" => {
            let key = params
                .get("key")
                .and_then(Value::as_str)
                .ok_or_else(|| ComputerError::invalid("key 必填"))?;
            let trimmed = key.trim();
            if trimmed.is_empty() {
                return Err(ComputerError::invalid("key 不能为空"));
            }
            if trimmed.contains('+') {
                let parts = normalize_keys(trimmed.split('+').map(str::to_string).collect());
                press_combo(&parts)?;
            } else {
                let (vk, extended) = parse_vk(trimmed)?;
                if let Err(err) = send_key_events(&[KeyEvent::Tap(vk, extended)]) {
                    let _ = send_key_events(&[KeyEvent::Up(vk, extended)]);
                    return Err(err.with_recovery("操作没成功，已松开按键"));
                }
            }
        }
        "keyboard_hotkey" => {
            let raw: Vec<String> = params
                .get("keys")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(Value::as_str)
                        .map(str::to_string)
                        .collect()
                })
                .unwrap_or_default();
            let keys = normalize_keys(raw);
            if keys.is_empty() {
                return Err(ComputerError::invalid("keys 不能为空"));
            }
            if keys.len() > MAX_KEY_COUNT {
                return Err(ComputerError::invalid(format!(
                    "too many keys: max {MAX_KEY_COUNT}"
                )));
            }
            press_combo(&keys)?;
        }
        "clipboard_set" => {
            let content = params
                .get("content")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let format = params.get("format").and_then(Value::as_str).map(str::to_string);
            let value = crate::clipboard_set(content, format)
                .await
                .map_err(ComputerError::execution)?;
            return serde_json::to_value(value)
                .map_err(|e| ComputerError::execution(format!("序列化剪贴板失败: {e}")));
        }
        "launch_app" => {
            let raw = params
                .get("name")
                .and_then(Value::as_str)
                .ok_or_else(|| ComputerError::invalid("name 必填"))?;
            let name = crate::desktop_quick_commands::safe_app_name(raw)
                .ok_or_else(|| ComputerError::invalid("应用名不合法或包含危险指令"))?;
            let before_hwnd = unsafe { GetForegroundWindow() }.0 as isize;
            let strict = params
                .get("strictApp")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let target = launch_app_by_name(&name, strict)?;
            let mut window_ready = false;
            if let Ok(mut st) = state().lock() {
                    st.last_activity_ms = now_ms();
                    st.last_action = format!("等“{}”窗口打开", clipped(&name, 12));
                    st.last_outcome.clear();
                    st.last_reason.clear();
                    st.in_flight = true;
                    st.focus_window = current_focus_label();
                }
                if let Some(app) = APP_HANDLE.get() {
                    crate::desktop_hud_window::notify_computer_activity(app);
                }
                let deadline = Instant::now() + Duration::from_millis(LAUNCH_WINDOW_WAIT_MAX_MS);
                loop {
                    let interrupted = state()
                        .lock()
                        .map(|st| st.stopped || st.user_taken)
                        .unwrap_or(false);
                    if interrupted {
                        return Err(ComputerError::new(
                            "USER_TAKEOVER",
                            "等待应用窗口时检测到急停或人工接管,已停止等待",
                        ));
                    }
                    let fg = unsafe { GetForegroundWindow() };
                    if foreground_switched_from(
                        before_hwnd,
                        fg.0 as isize,
                        is_own_process_window(fg),
                    ) {
                        window_ready = true;
                        break;
                    }
                    let remaining = deadline.saturating_duration_since(Instant::now());
                    if remaining.is_zero() {
                        break;
                    }
                    let step = remaining.min(Duration::from_millis(LAUNCH_WINDOW_POLL_MS));
                    tokio::time::sleep(step).await;
                }
            return Ok(json!({ "launched": name, "target": target, "windowReady": window_ready }));
        }
        "activate_window" => {
            let needle = params
                .get("window")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty() && value.chars().count() <= 60)
                .ok_or_else(|| ComputerError::invalid("window 必填且不超过 60 字"))?
                .to_string();
            let windows = visible_top_level_windows();
            let target = best_window_match(&windows, &needle)
                .cloned()
                .ok_or_else(|| {
                    ComputerError::new(
                        "WINDOW_NOT_FOUND",
                        format!("没找到标题或应用名包含“{needle}”的可见窗口"),
                    )
                })?;
            let _ = bring_window_to_front(target.hwnd);
            let deadline = Instant::now() + Duration::from_millis(800);
            loop {
                if unsafe { GetForegroundWindow() }.0 as isize == target.hwnd {
                    break;
                }
                if Instant::now() >= deadline {
                    return Err(ComputerError::new(
                        "WINDOW_ACTIVATE_FAILED",
                        format!(
                            "没能把“{}”切到前台，可能被系统前台锁拦住",
                            clipped(&target.title, 24)
                        ),
                    ));
                }
                tokio::time::sleep(Duration::from_millis(40)).await;
            }
            remember_external_foreground();
            return Ok(json!({
                "activated": target.title,
                "appName": target.app_name,
                "windowId": target.hwnd.to_string(),
                "foreground": true,
            }));
        }
        "click_index" => {
            let index = params
                .get("index")
                .and_then(Value::as_u64)
                .filter(|n| (1..=99).contains(n))
                .ok_or_else(|| ComputerError::invalid("index 必须是 1-99 的整数"))?;
            let (button, count) = parse_click_params(params)?;
            let target = wait_for_click_control(ClickControl::Index(index), control_wait).await?;
            let (x, y) = target.center();
            validate_point(x, y)?;
            click_pointer(x, y, button, count)?;
            crate::desktop_cursor_overlay::pulse("click", x, y);
            return Ok(json!({
                "clicked": target.name,
                "controlType": crate::desktop_uia::control_type_label(target.control_type),
                "x": x,
                "y": y,
                "button": button,
                "count": count,
                "double": count == 2,
            }));
        }
        "click_label" => {
            let label = params
                .get("label")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty() && value.chars().count() <= 24)
                .ok_or_else(|| ComputerError::invalid("label 必填且不超过 24 字"))?
                .to_string();
            let (button, count) = parse_click_params(params)?;
            let target = wait_for_click_control(ClickControl::Label(label), control_wait).await?;
            let (x, y) = target.center();
            validate_point(x, y)?;
            click_pointer(x, y, button, count)?;
            crate::desktop_cursor_overlay::pulse("click", x, y);
            return Ok(json!({
                "clicked": target.name,
                "controlType": crate::desktop_uia::control_type_label(target.control_type),
                "x": x,
                "y": y,
                "button": button,
                "count": count,
                "double": count == 2,
            }));
        }
        "hover_label" => {
            let label = params
                .get("label")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty() && value.chars().count() <= 24)
                .ok_or_else(|| ComputerError::invalid("label 必填且不超过 24 字"))?
                .to_string();
            let (target, x, y) =
                hover_control_center(ClickControl::Label(label), control_wait).await?;
            return Ok(json!({
                "hovered": target.name,
                "controlType": crate::desktop_uia::control_type_label(target.control_type),
                "x": x,
                "y": y,
            }));
        }
        "hover_index" => {
            let index = params
                .get("index")
                .and_then(Value::as_u64)
                .filter(|n| (1..=99).contains(n))
                .ok_or_else(|| ComputerError::invalid("index 必须是 1-99 的整数"))?;
            let (target, x, y) =
                hover_control_center(ClickControl::Index(index), control_wait).await?;
            return Ok(json!({
                "hovered": target.name,
                "controlType": crate::desktop_uia::control_type_label(target.control_type),
                "index": index,
                "x": x,
                "y": y,
            }));
        }
        "close_window" | "minimize_window" | "maximize_window" | "restore_window" => {
            window_control(action)?;
            return Ok(json!({ "windowAction": action }));
        }
        "topmost_window" => return topmost_window(params),
        "move_window" => return move_window(params),
        "drag_label" => return drag_label(params, control_wait).await,
        "show_desktop" => {
            press_combo(&["Win".to_string(), "D".to_string()])?;
            return Ok(json!({ "windowAction": "show_desktop" }));
        }
        _ => return Err(ComputerError::new("UNSUPPORTED_ACTION", action)),
    }
    Ok(json!({ "ok": true }))
}

enum ClickControl {
    Label(String),
    Index(u64),
}

/// 悬停类动作共用:按标签/序号等待控件出现,校验坐标后只把指针移到控件中心。
async fn hover_control_center(
    spec: ClickControl,
    wait_ms: u64,
) -> Result<(crate::desktop_uia::UiElement, f64, f64), ComputerError> {
    let target = wait_for_click_control(spec, wait_ms).await?;
    let (x, y) = target.center();
    validate_point(x, y)?;
    move_pointer(x, y)?;
    crate::desktop_cursor_overlay::pulse("move", x, y);
    Ok((target, x, y))
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum DragLabelDestination {
    Label(String),
    Point,
}

fn parse_drag_label_target(params: &Value) -> Result<DragLabelDestination, ComputerError> {
    let raw_label = params.get("toLabel");
    let has_label = !matches!(raw_label, None | Some(Value::Null));
    let has_coords = ["toX", "toY"]
        .iter()
        .any(|key| !matches!(params.get(*key), None | Some(Value::Null)));
    if has_label && has_coords {
        return Err(ComputerError::invalid(
            "drag_label 的 toLabel 与 toX/toY 只能给一种",
        ));
    }
    if has_label {
        let label = raw_label
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|value| !value.is_empty() && value.chars().count() <= 24)
            .ok_or_else(|| ComputerError::invalid("toLabel 必须是非空字符串且不超过 24 字"))?;
        return Ok(DragLabelDestination::Label(label.to_string()));
    }
    if has_coords {
        return Ok(DragLabelDestination::Point);
    }
    Err(ComputerError::invalid(
        "drag_label 需要 toLabel 或 toX/toY",
    ))
}

fn required_control_label(params: &Value, key: &str) -> Result<String, ComputerError> {
    params
        .get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty() && value.chars().count() <= 24)
        .map(str::to_string)
        .ok_or_else(|| ComputerError::invalid(format!("{key} 必填且不超过 24 字")))
}

/// 按标签拖拽:起点是前台窗口里的控件,终点可以是另一个控件标签或屏幕坐标。
/// 复用 click_label 的 UIA 控件定位与 mouse_drag 的 drag_pointer;终点控件只用同一个
/// 前台窗口控件树解析,跨应用/跨窗口目标应改用坐标(并配合窗口守卫)。
async fn drag_label(params: &Value, wait_ms: u64) -> Result<Value, ComputerError> {
    let from_label = required_control_label(params, "fromLabel")?;
    let destination = parse_drag_label_target(params)?;
    let monitors = crate::remote::capture::list_monitors();
    let (to_point, dest_label, dest_kind) = match destination {
        DragLabelDestination::Label(label) => {
            if label == from_label {
                return Err(ComputerError::invalid("拖拽起点和终点不能是同一个控件"));
            }
            let target = wait_for_click_control(ClickControl::Label(label), wait_ms).await?;
            let (x, y) = target.center();
            validate_point(x, y)?;
            (
                (x, y),
                Some(target.name),
                Some(crate::desktop_uia::control_type_label(target.control_type)),
            )
        }
        DragLabelDestination::Point => {
            let point = resolve_named_point(params, &monitors, "toX", "toY")?;
            (point, None, None)
        }
    };
    let source = wait_for_click_control(ClickControl::Label(from_label), wait_ms).await?;
    let (from_x, from_y) = source.center();
    validate_point(from_x, from_y)?;
    let (to_x, to_y) = to_point;
    if (from_x - to_x).abs() < 1.0 && (from_y - to_y).abs() < 1.0 {
        return Err(ComputerError::invalid("拖拽起点和终点不能相同"));
    }
    let button = params.get("button").and_then(Value::as_str).unwrap_or("left");
    let duration_ms = drag_duration_ms(params)?;
    drag_pointer((from_x, from_y), (to_x, to_y), button, duration_ms)?;
    crate::desktop_cursor_overlay::pulse("move", to_x, to_y);
    let mut receipt = json!({
        "dragged": source.name,
        "fromControlType": crate::desktop_uia::control_type_label(source.control_type),
        "x": from_x,
        "y": from_y,
        "toX": to_x,
        "toY": to_y,
        "button": button,
        "durationMs": duration_ms,
    });
    if let Some(label) = dest_label {
        receipt["toLabel"] = json!(label);
    }
    if let Some(kind) = dest_kind {
        receipt["toControlType"] = json!(kind);
    }
    Ok(receipt)
}

/// 定位点击目标;给了 waitControlMs 时每 120ms 复查一次,等控件出现再点。
/// 等待期间急停/人工接管立即中止;超时仍返回 ELEMENT_NOT_FOUND 并带等待毫秒。
async fn wait_for_click_control(
    spec: ClickControl,
    wait_ms: u64,
) -> Result<crate::desktop_uia::UiElement, ComputerError> {
    let deadline = Instant::now() + Duration::from_millis(wait_ms);
    let waiting_label = match &spec {
        ClickControl::Label(label) => Some(format!("等“{}”控件出现", clipped(label, 12))),
        ClickControl::Index(index) => Some(format!("等第 {index} 个控件出现")),
    };
    let mut announced = false;
    loop {
        let elements = match resolve_uia_elements().await {
            Ok(elements) => elements,
            Err(err) => {
                if wait_ms == 0 {
                    return Err(err);
                }
                if Instant::now() >= deadline {
                    return Err(err);
                }
                announce_control_wait(&waiting_label, &mut announced);
                if control_wait_interrupted() {
                    return Err(ComputerError::new(
                        "USER_TAKEOVER",
                        "等待控件出现时检测到急停或人工接管,已停止等待",
                    ));
                }
                let remaining = deadline.saturating_duration_since(Instant::now());
                tokio::time::sleep(remaining.min(Duration::from_millis(CONTROL_WAIT_POLL_MS)))
                    .await;
                continue;
            }
        };
        let total = elements.len();
        let target = match &spec {
            ClickControl::Label(label) => crate::desktop_uia::match_label(&elements, label).cloned(),
            ClickControl::Index(index) => elements
                .iter()
                .find(|element| element.index == *index as usize)
                .cloned(),
        };
        if let Some(target) = target {
            return Ok(target);
        }
        if Instant::now() >= deadline {
            let suffix = if wait_ms > 0 {
                format!("，已等 {wait_ms} 毫秒")
            } else {
                String::new()
            };
            let message = match &spec {
                ClickControl::Label(label) => {
                    format!("当前窗口里没找到“{label}”这个可点控件{suffix}")
                }
                ClickControl::Index(index) => {
                    format!("当前窗口只有 {total} 个可点控件，找不到第 {index} 个{suffix}")
                }
            };
            return Err(ComputerError::new("ELEMENT_NOT_FOUND", message));
        }
        announce_control_wait(&waiting_label, &mut announced);
        if control_wait_interrupted() {
            return Err(ComputerError::new(
                "USER_TAKEOVER",
                "等待控件出现时检测到急停或人工接管,已停止等待",
            ));
        }
        let remaining = deadline.saturating_duration_since(Instant::now());
        tokio::time::sleep(remaining.min(Duration::from_millis(CONTROL_WAIT_POLL_MS))).await;
    }
}

fn announce_control_wait(waiting_label: &Option<String>, announced: &mut bool) {
    if *announced {
        return;
    }
    *announced = true;
    let action = waiting_label.clone().unwrap_or_else(|| "等控件出现".to_string());
    if let Ok(mut st) = state().lock() {
        st.last_activity_ms = now_ms();
        st.last_action = action;
        st.last_outcome.clear();
        st.last_reason.clear();
        st.in_flight = true;
        st.focus_window = current_focus_label();
    }
    if let Some(app) = APP_HANDLE.get() {
        crate::desktop_hud_window::notify_computer_activity(app);
    }
}

fn control_wait_interrupted() -> bool {
    state()
        .lock()
        .map(|st| st.stopped || st.user_taken)
        .unwrap_or(false)
}

async fn resolve_uia_elements() -> Result<Vec<crate::desktop_uia::UiElement>, ComputerError> {
    let Some(hwnd) = external_foreground_hwnd() else {
        return Err(ComputerError::new(
            "NO_FOREGROUND_WINDOW",
            "当前没有可操作的前台窗口",
        ));
    };
    tokio::task::spawn_blocking(move || crate::desktop_uia::elements_for_window(hwnd, 60))
        .await
        .map_err(|e| ComputerError::execution(format!("控件定位任务失败: {e}")))?
        .map_err(|message| ComputerError::new("ELEMENT_NOT_FOUND", message))
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct WindowCandidate {
    hwnd: isize,
    title: String,
    app_name: String,
}

fn normalized_window_query(raw: &str) -> String {
    raw.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// 选最匹配的可见顶层窗口:标题完全匹配 > 应用名完全匹配 > 标题包含 > 应用名包含;
/// 同档优先标题更短、再按枚举顺序稳定取第一个。
fn best_window_match<'a>(windows: &'a [WindowCandidate], needle: &str) -> Option<&'a WindowCandidate> {
    let needle = normalized_window_query(needle);
    if needle.is_empty() {
        return None;
    }
    let mut best: Option<(&WindowCandidate, u8, usize)> = None;
    for window in windows {
        let title = normalized_window_query(&window.title);
        let app_name = normalized_window_query(&window.app_name);
        let rank = if title == needle {
            Some(0u8)
        } else if app_name == needle {
            Some(1u8)
        } else if title.contains(&needle) {
            Some(2u8)
        } else if !app_name.is_empty() && app_name.contains(&needle) {
            Some(3u8)
        } else {
            None
        };
        let Some(rank) = rank else { continue };
        let title_len = window.title.chars().count();
        let better = match best {
            None => true,
            Some((_, best_rank, best_len)) => rank < best_rank || (rank == best_rank && title_len < best_len),
        };
        if better {
            best = Some((window, rank, title_len));
        }
    }
    best.map(|(window, _, _)| window)
}

unsafe extern "system" fn collect_visible_window(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let out = &mut *(lparam.0 as *mut Vec<WindowCandidate>);
    if hwnd.0.is_null() || is_own_process_window(hwnd) || !IsWindowVisible(hwnd).as_bool() {
        return BOOL(1);
    }
    let title = window_title_text(hwnd);
    let title = title.trim();
    if title.is_empty() {
        return BOOL(1);
    }
    let mut pid: u32 = 0;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    let app_name = if pid != 0 {
        crate::process_name_for_pid(pid)
    } else {
        String::new()
    };
    out.push(WindowCandidate {
        hwnd: hwnd.0 as isize,
        title: title.to_string(),
        app_name,
    });
    BOOL(1)
}

fn visible_top_level_windows() -> Vec<WindowCandidate> {
    let mut out: Vec<WindowCandidate> = Vec::new();
    unsafe {
        let _ = EnumWindows(
            Some(collect_visible_window),
            LPARAM(&mut out as *mut Vec<WindowCandidate> as isize),
        );
    }
    out
}

const OPEN_WINDOWS_LIMIT: usize = 40;

/// 把可见顶层窗口列表整理成模型可读的回执:最多 40 个,并给出总数与是否截断。
fn open_windows_payload(windows: &[WindowCandidate]) -> Value {
    let count = windows.len();
    let items: Vec<Value> = windows
        .iter()
        .take(OPEN_WINDOWS_LIMIT)
        .map(|window| {
            json!({
                "title": clipped(&window.title, 80),
                "appName": window.app_name,
                "windowId": window.hwnd.to_string(),
            })
        })
        .collect();
    json!({
        "openWindows": items,
        "openWindowsCount": count,
        "openWindowsTruncated": count > OPEN_WINDOWS_LIMIT,
    })
}

/// 把目标窗口带到前台;最小化先还原,SetForegroundWindow 被系统前台锁拦住时
/// 用 AttachThreadInput 临时挂到当前前台/目标窗口线程再试一次。
pub(crate) fn bring_window_to_front(raw: isize) -> bool {
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    unsafe {
        if IsIconic(hwnd).as_bool() {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        }
        let _ = SetForegroundWindow(hwnd);
        if GetForegroundWindow().0 as isize == raw {
            return true;
        }
        let fg = GetForegroundWindow();
        let mut fg_pid: u32 = 0;
        let mut target_pid: u32 = 0;
        let fg_thread = GetWindowThreadProcessId(fg, Some(&mut fg_pid));
        let target_thread = GetWindowThreadProcessId(hwnd, Some(&mut target_pid));
        let current_thread = GetCurrentThreadId();
        let attached_fg = fg_thread != 0
            && fg_thread != current_thread
            && AttachThreadInput(current_thread, fg_thread, true).as_bool();
        let attached_target = target_thread != 0
            && target_thread != current_thread
            && AttachThreadInput(current_thread, target_thread, true).as_bool();
        let _ = ShowWindow(hwnd, SW_RESTORE);
        let _ = BringWindowToTop(hwnd);
        let _ = SetForegroundWindow(hwnd);
        let _ = SetFocus(Some(hwnd));
        if attached_target {
            let _ = AttachThreadInput(current_thread, target_thread, false);
        }
        if attached_fg {
            let _ = AttachThreadInput(current_thread, fg_thread, false);
        }
        GetForegroundWindow().0 as isize == raw
    }
}

/// 本地口令「打开应用」的白名单映射;`strict` 为真时只允许内置 5 个安全应用(MCP 入口用)。
fn launch_target_for(name: &str, strict: bool) -> Result<String, ComputerError> {
    let lower = name.to_lowercase();
    let mapped = match lower.as_str() {
        "记事本" | "notepad" => Some("notepad.exe"),
        "计算器" | "计算器应用" | "calc" | "calculator" => Some("calc.exe"),
        "画图" | "paint" | "mspaint" => Some("mspaint.exe"),
        "资源管理器" | "文件资源管理器" | "此电脑" | "我的电脑" | "explorer" | "文件管理器" => {
            Some("explorer.exe")
        }
        "浏览器" | "edge" | "microsoft edge" => Some("msedge.exe"),
        _ => None,
    };
    match mapped {
        Some(target) => Ok(target.to_string()),
        None if strict => Err(ComputerError::invalid(format!(
            "只允许打开内置安全应用(记事本/计算器/画图/资源管理器/浏览器)，不支持“{name}”"
        ))),
        None => Ok(name.to_string()),
    }
}

/// 本地口令「打开应用」的映射 + ShellExecute 打开;只接受经 `safe_app_name` 校验的短名称。
fn launch_app_by_name(name: &str, strict: bool) -> Result<String, ComputerError> {
    let target = launch_target_for(name, strict)?;
    let op: Vec<u16> = "open\0".encode_utf16().collect();
    let file: Vec<u16> = target.encode_utf16().chain(std::iter::once(0)).collect();
    let result = unsafe {
        ShellExecuteW(
            None,
            PCWSTR(op.as_ptr()),
            PCWSTR(file.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };
    if (result.0 as isize) <= 32 {
        return Err(ComputerError::new(
            "APP_NOT_FOUND",
            format!("没找到应用“{name}”"),
        ));
    }
    Ok(target.to_string())
}

fn window_control(action: &str) -> Result<(), ComputerError> {
    let Some(raw) = external_foreground_hwnd() else {
        return Err(ComputerError::new(
            "NO_FOREGROUND_WINDOW",
            "当前没有可操作的前台窗口",
        ));
    };
    let hwnd = windows::Win32::Foundation::HWND(raw as *mut core::ffi::c_void);
    match action {
        "close_window" => unsafe {
            PostMessageW(
                Some(hwnd),
                WM_CLOSE,
                windows::Win32::Foundation::WPARAM(0),
                windows::Win32::Foundation::LPARAM(0),
            )
        }
        .map_err(|e| ComputerError::execution(format!("关闭窗口失败: {e}")))?,
        "minimize_window" => {
            unsafe {
                let _ = ShowWindow(hwnd, SW_MINIMIZE);
            }
        }
        "maximize_window" => {
            unsafe {
                let _ = ShowWindow(hwnd, SW_MAXIMIZE);
            }
        }
        "restore_window" => {
            unsafe {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
        }
        _ => return Err(ComputerError::new("UNSUPPORTED_ACTION", action)),
    }
    Ok(())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum MonitorMoveTarget {
    Next,
    Prev,
    Primary,
    Left,
    Right,
}

impl MonitorMoveTarget {
    fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "next" => Some(Self::Next),
            "prev" | "previous" => Some(Self::Prev),
            "primary" | "main" => Some(Self::Primary),
            "left" => Some(Self::Left),
            "right" => Some(Self::Right),
            _ => None,
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Next => "next",
            Self::Prev => "prev",
            Self::Primary => "primary",
            Self::Left => "left",
            Self::Right => "right",
        }
    }

    fn label(self) -> &'static str {
        match self {
            Self::Next => "下一块屏幕",
            Self::Prev => "上一块屏幕",
            Self::Primary => "主屏",
            Self::Left => "左边的屏幕",
            Self::Right => "右边的屏幕",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum WindowAnchor {
    Left,
    Right,
    Top,
    Bottom,
    TopLeft,
    TopRight,
    BottomLeft,
    BottomRight,
}

impl WindowAnchor {
    fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().replace('_', "-").as_str() {
            "left" => Some(Self::Left),
            "right" => Some(Self::Right),
            "top" => Some(Self::Top),
            "bottom" => Some(Self::Bottom),
            "top-left" | "left-top" => Some(Self::TopLeft),
            "top-right" | "right-top" => Some(Self::TopRight),
            "bottom-left" | "left-bottom" => Some(Self::BottomLeft),
            "bottom-right" | "right-bottom" => Some(Self::BottomRight),
            _ => None,
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Left => "left",
            Self::Right => "right",
            Self::Top => "top",
            Self::Bottom => "bottom",
            Self::TopLeft => "top-left",
            Self::TopRight => "top-right",
            Self::BottomLeft => "bottom-left",
            Self::BottomRight => "bottom-right",
        }
    }

    fn label(self) -> &'static str {
        match self {
            Self::Left => "屏幕左边",
            Self::Right => "屏幕右边",
            Self::Top => "屏幕顶部",
            Self::Bottom => "屏幕底部",
            Self::TopLeft => "屏幕左上角",
            Self::TopRight => "屏幕右上角",
            Self::BottomLeft => "屏幕左下角",
            Self::BottomRight => "屏幕右下角",
        }
    }
}

fn parse_window_anchor_param(params: &Value) -> Result<Option<WindowAnchor>, ComputerError> {
    match params.get("anchor") {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(raw)) => WindowAnchor::parse(raw).map(Some).ok_or_else(|| {
            ComputerError::invalid(
                "anchor 只能是 left/right/top/bottom/top-left/top-right/bottom-left/bottom-right",
            )
        }),
        Some(_) => Err(ComputerError::invalid("anchor 必须是字符串")),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct WindowMoveSpec {
    x: Option<i32>,
    y: Option<i32>,
    width: Option<i32>,
    height: Option<i32>,
    dx: Option<i32>,
    dy: Option<i32>,
    dw: Option<i32>,
    dh: Option<i32>,
    center: bool,
    monitor: Option<MonitorMoveTarget>,
    display_index: Option<usize>,
    anchor: Option<WindowAnchor>,
}

fn parse_monitor_move_target(
    params: &Value,
) -> Result<Option<MonitorMoveTarget>, ComputerError> {
    match params.get("monitor") {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(raw)) => MonitorMoveTarget::parse(raw)
            .map(Some)
            .ok_or_else(|| ComputerError::invalid("monitor 只能是 next/prev/primary/left/right")),
        Some(_) => Err(ComputerError::invalid("monitor 必须是字符串")),
    }
}

fn optional_display_index(params: &Value) -> Result<Option<usize>, ComputerError> {
    let Some(value) = optional_window_number(params, "displayIndex")? else {
        return Ok(None);
    };
    if !(0..=15).contains(&value) {
        return Err(ComputerError::invalid("displayIndex 必须在 0-15 之间"));
    }
    Ok(Some(value as usize))
}

fn parse_window_center_flag(params: &Value) -> Result<bool, ComputerError> {
    match params.get("center") {
        None | Some(Value::Null) => Ok(false),
        Some(Value::Bool(value)) => Ok(*value),
        Some(_) => Err(ComputerError::invalid("center 必须是布尔值")),
    }
}

fn optional_relative_window_offset(
    params: &Value,
    key: &str,
) -> Result<Option<i32>, ComputerError> {
    let Some(value) = optional_window_number(params, key)? else {
        return Ok(None);
    };
    if value == 0 {
        return Err(ComputerError::invalid(format!("{key} 不能为 0")));
    }
    if value.abs() > 10_000 {
        return Err(ComputerError::invalid(format!(
            "{key} 必须在 -10000-10000 之间"
        )));
    }
    Ok(Some(value))
}

fn parse_topmost_enabled(params: &Value) -> Result<Option<bool>, ComputerError> {
    match params.get("enabled") {
        None | Some(Value::Null) => Ok(None),
        Some(Value::Bool(value)) => Ok(Some(*value)),
        Some(_) => Err(ComputerError::invalid("enabled 必须是布尔值")),
    }
}

fn optional_window_number(params: &Value, key: &str) -> Result<Option<i32>, ComputerError> {
    let raw = match params.get(key) {
        None | Some(Value::Null) => return Ok(None),
        Some(value) => value
            .as_f64()
            .ok_or_else(|| ComputerError::invalid(format!("{key} 必须是数字")))?,
    };
    if !raw.is_finite() {
        return Err(ComputerError::invalid(format!("{key} 必须是有限数字")));
    }
    if raw.fract().abs() > 1e-6 {
        return Err(ComputerError::invalid(format!("{key} 必须是整数")));
    }
    let rounded = raw.round();
    let (min, max, message) = if matches!(key, "width" | "height") {
        (
            100.0,
            10_000.0,
            format!("{key} 必须在 100-10000 之间"),
        )
    } else {
        (
            -100_000.0,
            100_000.0,
            format!("{key} 必须在 -100000-100000 之间"),
        )
    };
    if rounded < min || rounded > max {
        return Err(ComputerError::invalid(message));
    }
    Ok(Some(rounded as i32))
}

fn parse_window_move_spec(params: &Value) -> Result<WindowMoveSpec, ComputerError> {
    let spec = WindowMoveSpec {
        x: optional_window_number(params, "x")?,
        y: optional_window_number(params, "y")?,
        width: optional_window_number(params, "width")?,
        height: optional_window_number(params, "height")?,
        dx: optional_relative_window_offset(params, "dx")?,
        dy: optional_relative_window_offset(params, "dy")?,
        dw: optional_relative_window_offset(params, "dw")?,
        dh: optional_relative_window_offset(params, "dh")?,
        center: parse_window_center_flag(params)?,
        monitor: parse_monitor_move_target(params)?,
        display_index: optional_display_index(params)?,
        anchor: parse_window_anchor_param(params)?,
    };
    let has_size = spec.width.is_some() || spec.height.is_some();
    let has_relative_size = spec.dw.is_some() || spec.dh.is_some();
    let has_absolute = spec.x.is_some() || spec.y.is_some();
    let has_relative = spec.dx.is_some() || spec.dy.is_some();
    let has_monitor = spec.monitor.is_some() || spec.display_index.is_some();
    if spec.monitor.is_some() && spec.display_index.is_some() {
        return Err(ComputerError::invalid(
            "monitor 与 displayIndex 只能给一个",
        ));
    }
    if has_relative_size && has_size {
        return Err(ComputerError::invalid(
            "width/height 与 dw/dh 只能给一种",
        ));
    }
    if spec.anchor.is_some() && (spec.center || has_monitor || has_absolute || has_relative) {
        return Err(ComputerError::invalid(
            "anchor 贴边对齐不能与 center、monitor、displayIndex、x、y、dx、dy 同时使用",
        ));
    }
    if spec.center && has_monitor {
        return Err(ComputerError::invalid(
            "center 不能与 monitor、displayIndex 同时使用",
        ));
    }
    if has_monitor && (has_absolute || has_relative) {
        return Err(ComputerError::invalid(
            "目标显示器居中不能与 x、y、dx、dy 同时使用",
        ));
    }
    if spec.anchor.is_some() {
        return Ok(spec);
    }
    if spec.center {
        if has_absolute || has_relative {
            return Err(ComputerError::invalid(
                "center 居中不能与 x、y、dx、dy 同时使用",
            ));
        }
        return Ok(spec);
    }
    if has_monitor {
        return Ok(spec);
    }
    if has_absolute && has_relative {
        return Err(ComputerError::invalid(
            "绝对位置 x/y 与相对位移 dx/dy 只能给一种",
        ));
    }
    if !has_size && !has_relative_size && !has_absolute && !has_relative {
        return Err(ComputerError::invalid(
            "x、y、width、height、dx、dy、dw、dh、center、monitor、displayIndex、anchor 至少提供一个",
        ));
    }
    Ok(spec)
}

/// 把相对尺寸变化量 dw/dh 换算成最终 width/height(在现有窗口尺寸上加减并把结果夹在 100-10000),
/// 后续沿用同一套居中/跨屏/可见范围收敛逻辑;dw/dh 原值保留在 spec 里供回执与描述使用。
fn apply_relative_window_size(
    spec: WindowMoveSpec,
    current: (i32, i32, i32, i32),
) -> WindowMoveSpec {
    if spec.dw.is_none() && spec.dh.is_none() {
        return spec;
    }
    let width = spec.dw.map(|dw| {
        current
            .2
            .saturating_add(dw)
            .clamp(100, 10_000)
    });
    let height = spec.dh.map(|dh| {
        current
            .3
            .saturating_add(dh)
            .clamp(100, 10_000)
    });
    WindowMoveSpec {
        width,
        height,
        ..spec
    }
}

/// 单台显示器的工作区矩形(优先取 work_* 避开任务栏,缺失时退回整块显示器矩形)。
fn monitor_work_area(monitor: &MonitorDescriptor) -> (i32, i32, i32, i32) {
    let work = if monitor.work_width > 0 && monitor.work_height > 0 {
        (
            monitor.work_x,
            monitor.work_y,
            monitor.work_width,
            monitor.work_height,
        )
    } else {
        (monitor.x, monitor.y, monitor.width, monitor.height)
    };
    (work.0, work.1, work.2.max(1), work.3.max(1))
}

/// 找到窗口中心点所在显示器在枚举列表里的位置;中心没落在任何显示器时返回 None。
fn monitor_index_containing_window(
    monitors: &[MonitorDescriptor],
    current: (i32, i32, i32, i32),
) -> Option<usize> {
    let cx = current.0.saturating_add(current.2 / 2);
    let cy = current.1.saturating_add(current.3 / 2);
    monitors.iter().position(|m| {
        cx >= m.x && cx < m.x + m.width && cy >= m.y && cy < m.y + m.height
    })
}

/// 找到窗口中心点所在显示器在枚举列表里的位置;跨屏或离屏时回落主屏,再退回第一台。
fn monitor_index_for_window(
    monitors: &[MonitorDescriptor],
    current: (i32, i32, i32, i32),
) -> Option<usize> {
    monitor_index_containing_window(monitors, current)
        .or_else(|| monitors.iter().position(|m| m.primary))
        .or_else(|| (!monitors.is_empty()).then_some(0))
}

/// 30fps 连续视频流选屏:沿用按需截屏的默认口径,跟随前台窗口所在显示器,
/// 拿不到前台窗口时回落主屏/第一块,避免多屏串行采集把单屏帧率拖到十几帧。
pub(crate) fn foreground_display_index(monitors: &[MonitorDescriptor]) -> Option<usize> {
    let rect = foreground_window_rect().unwrap_or((0, 0, 1, 1));
    monitor_index_for_window(monitors, rect)
}

fn monitor_work_area_for_window(
    monitors: &[MonitorDescriptor],
    current: (i32, i32, i32, i32),
) -> Option<(i32, i32, i32, i32)> {
    let index = monitor_index_for_window(monitors, current)?;
    monitors.get(index).map(monitor_work_area)
}

/// 解析 move_window 的目标显示器:displayIndex 直接选序号(0 起),monitor 支持相邻/主屏/左右方向。
/// 左右方向按显示器中心水平距离找最近的一块,只选严格在目标一侧的屏幕;单屏时相邻切换明确报错。
fn resolve_move_target_monitor(
    monitors: &[MonitorDescriptor],
    current: (i32, i32, i32, i32),
    spec: WindowMoveSpec,
) -> Result<Option<(usize, (i32, i32, i32, i32))>, ComputerError> {
    if spec.monitor.is_none() && spec.display_index.is_none() {
        return Ok(None);
    }
    if monitors.is_empty() {
        return Err(ComputerError::execution("没有枚举到可用显示器"));
    }
    if let Some(index) = spec.display_index {
        let target = select_display(monitors, Some(index))?;
        return Ok(Some((target.index, monitor_work_area(&target))));
    }
    let direction = spec.monitor.expect("已检查 monitor");
    let target = match direction {
        MonitorMoveTarget::Primary => select_display(monitors, None)?,
        MonitorMoveTarget::Next | MonitorMoveTarget::Prev => {
            if monitors.len() < 2 {
                return Err(ComputerError::execution(if direction == MonitorMoveTarget::Next {
                    "当前只有一台显示器，没有下一块屏幕可移"
                } else {
                    "当前只有一台显示器，没有上一块屏幕可移"
                }));
            }
            let current_index = monitor_index_for_window(monitors, current).unwrap_or(0);
            let index = if direction == MonitorMoveTarget::Next {
                (current_index + 1) % monitors.len()
            } else {
                (current_index + monitors.len() - 1) % monitors.len()
            };
            monitors[index].clone()
        }
        MonitorMoveTarget::Left | MonitorMoveTarget::Right => {
            let current_index = monitor_index_for_window(monitors, current).unwrap_or(0);
            let current_monitor = &monitors[current_index];
            let cur_x = current_monitor.x as i64 + current_monitor.width as i64 / 2;
            let cur_y = current_monitor.y as i64 + current_monitor.height as i64 / 2;
            let mut best: Option<(i64, i64, &MonitorDescriptor)> = None;
            for (index, monitor) in monitors.iter().enumerate() {
                if index == current_index {
                    continue;
                }
                let other_x = monitor.x as i64 + monitor.width as i64 / 2;
                let other_y = monitor.y as i64 + monitor.height as i64 / 2;
                let horizontal = match direction {
                    MonitorMoveTarget::Left => cur_x - other_x,
                    MonitorMoveTarget::Right => other_x - cur_x,
                    _ => 0,
                };
                if horizontal <= 0 {
                    continue;
                }
                let vertical = (other_y - cur_y).abs();
                let better = match best {
                    None => true,
                    Some((best_h, best_v, _)) => {
                        horizontal < best_h || (horizontal == best_h && vertical < best_v)
                    }
                };
                if better {
                    best = Some((horizontal, vertical, monitor));
                }
            }
            match best {
                Some((_, _, monitor)) => monitor.clone(),
                None => {
                    return Err(ComputerError::execution(if direction == MonitorMoveTarget::Left {
                        "窗口左边没有其他显示器"
                    } else {
                        "窗口右边没有其他显示器"
                    }))
                }
            }
        }
    };
    Ok(Some((target.index, monitor_work_area(&target))))
}

/// 计算窗口新矩形:未提供的字段沿用当前值;`center` 在当前显示器工作区(避开任务栏)
/// 内居中,`dx/dy` 相对当前位置平移;最终位置收敛到虚拟桌面内,保证至少 120×60
/// 留在屏幕可见区域,避免口令把窗口移到完全够不着的地方。
fn window_move_bounds(
    current: (i32, i32, i32, i32),
    spec: WindowMoveSpec,
    screen: (i32, i32, i32, i32),
    work: (i32, i32, i32, i32),
) -> (i32, i32, i32, i32) {
    let (cx, cy, cw, ch) = current;
    let (sx, sy, sw, sh) = screen;
    let (wx, wy, ww, wh) = work;
    let width = spec.width.unwrap_or(cw).max(100);
    let height = spec.height.unwrap_or(ch).max(100);
    let (desired_x, desired_y) = if let Some(anchor) = spec.anchor {
        let max_x = wx + (ww - width).max(0);
        let max_y = wy + (wh - height).max(0);
        let keep_x = cx.clamp(wx, max_x.max(wx));
        let keep_y = cy.clamp(wy, max_y.max(wy));
        match anchor {
            WindowAnchor::Left => (wx, keep_y),
            WindowAnchor::Right => (max_x, keep_y),
            WindowAnchor::Top => (keep_x, wy),
            WindowAnchor::Bottom => (keep_x, max_y),
            WindowAnchor::TopLeft => (wx, wy),
            WindowAnchor::TopRight => (max_x, wy),
            WindowAnchor::BottomLeft => (wx, max_y),
            WindowAnchor::BottomRight => (max_x, max_y),
        }
    } else if spec.center {
        (
            wx + (ww - width).max(0) / 2,
            wy + (wh - height).max(0) / 2,
        )
    } else {
        (
            spec.x
                .unwrap_or_else(|| cx.saturating_add(spec.dx.unwrap_or(0))),
            spec.y
                .unwrap_or_else(|| cy.saturating_add(spec.dy.unwrap_or(0))),
        )
    };
    let min_x = sx - width + 120;
    let max_x = sx + sw - 120;
    let x = if min_x > max_x {
        sx
    } else {
        desired_x.clamp(min_x, max_x)
    };
    let min_y = sy;
    let max_y = (sy + sh - 60).max(min_y);
    let y = desired_y.clamp(min_y, max_y);
    (x, y, width, height)
}

fn topmost_window(params: &Value) -> Result<Value, ComputerError> {
    let requested = parse_topmost_enabled(params)?;
    let Some(raw) = external_foreground_hwnd() else {
        return Err(ComputerError::new(
            "NO_FOREGROUND_WINDOW",
            "当前没有可操作的前台窗口",
        ));
    };
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    let was_enabled = (ex_style as u32 & WS_EX_TOPMOST.0) != 0;
    let enabled = requested.unwrap_or(!was_enabled);
    let insert_after = if enabled {
        HWND_TOPMOST
    } else {
        HWND_NOTOPMOST
    };
    unsafe {
        SetWindowPos(
            hwnd,
            Some(insert_after),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        )
    }
    .map_err(|e| ComputerError::execution(format!("设置窗口置顶失败: {e}")))?;
    Ok(json!({
        "windowAction": "topmost_window",
        "enabled": enabled,
        "wasEnabled": was_enabled,
    }))
}

fn move_window(params: &Value) -> Result<Value, ComputerError> {
    let requested = parse_window_move_spec(params)?;
    let Some(raw) = external_foreground_hwnd() else {
        return Err(ComputerError::new(
            "NO_FOREGROUND_WINDOW",
            "当前没有可操作的前台窗口",
        ));
    };
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    if unsafe { IsZoomed(hwnd).as_bool() || IsIconic(hwnd).as_bool() } {
        unsafe {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        }
    }
    let mut rect = RECT::default();
    unsafe { GetWindowRect(hwnd, &mut rect) }
        .map_err(|e| ComputerError::execution(format!("读取窗口位置失败: {e}")))?;
    let current = (
        rect.left,
        rect.top,
        (rect.right - rect.left).max(100),
        (rect.bottom - rect.top).max(100),
    );
    let spec = apply_relative_window_size(requested, current);
    let monitors = crate::remote::capture::list_monitors();
    let screen = virtual_screen_from_monitors(&monitors)
        .map(|vs| (vs.x, vs.y, vs.w, vs.h))
        .unwrap_or_else(|| {
            let vs = virtual_screen();
            (vs.x, vs.y, vs.w, vs.h)
        });
    let target_monitor = resolve_move_target_monitor(&monitors, current, spec)?;
    let work = match &target_monitor {
        Some((_, work)) => *work,
        None => monitor_work_area_for_window(&monitors, current).unwrap_or(screen),
    };
    let placement = if target_monitor.is_some() {
        WindowMoveSpec {
            x: None,
            y: None,
            dx: None,
            dy: None,
            center: true,
            monitor: None,
            display_index: None,
            anchor: None,
            ..spec
        }
    } else {
        spec
    };
    let (x, y, width, height) = window_move_bounds(current, placement, screen, work);
    unsafe {
        SetWindowPos(
            hwnd,
            None,
            x,
            y,
            width,
            height,
            SWP_NOZORDER | SWP_NOACTIVATE,
        )
    }
    .map_err(|e| ComputerError::execution(format!("调整窗口位置/大小失败: {e}")))?;
    let mut receipt = json!({
        "windowAction": "move_window",
        "x": x,
        "y": y,
        "width": width,
        "height": height,
    });
    if spec.center {
        receipt["center"] = json!(true);
    }
    if let Some(monitor) = spec.monitor {
        receipt["monitor"] = json!(monitor.as_str());
    }
    if let Some(display_index) = spec.display_index {
        receipt["displayIndex"] = json!(display_index as i64);
    }
    if let Some(anchor) = spec.anchor {
        receipt["anchor"] = json!(anchor.as_str());
    }
    if let Some((target_index, _)) = target_monitor {
        receipt["targetDisplayIndex"] = json!(target_index as i64);
    }
    if let Some(dx) = spec.dx {
        receipt["dx"] = json!(dx);
    }
    if let Some(dy) = spec.dy {
        receipt["dy"] = json!(dy);
    }
    if let Some(dw) = spec.dw {
        receipt["dw"] = json!(dw);
    }
    if let Some(dh) = spec.dh {
        receipt["dh"] = json!(dh);
    }
    Ok(receipt)
}

fn number(params: &Value, key: &str) -> Result<f64, ComputerError> {
    let v = params
        .get(key)
        .and_then(Value::as_f64)
        .ok_or_else(|| ComputerError::invalid(format!("{key} 必须是数字")))?;
    if !v.is_finite() {
        return Err(ComputerError::invalid(format!("{key} 必须是有限数字")));
    }
    Ok(v)
}

#[derive(Clone, Copy, Debug)]
enum KeyEvent {
    Tap(u16, bool),
    Down(u16, bool),
    Up(u16, bool),
}

#[derive(Clone, Copy)]
struct VirtualScreen {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}

fn virtual_screen() -> VirtualScreen {
    let monitors = crate::remote::capture::list_monitors();
    if let Some(vs) = virtual_screen_from_monitors(&monitors) {
        return vs;
    }
    let x = unsafe { GetSystemMetrics(SM_XVIRTUALSCREEN) };
    let y = unsafe { GetSystemMetrics(SM_YVIRTUALSCREEN) };
    let w = unsafe { GetSystemMetrics(SM_CXVIRTUALSCREEN) };
    let h = unsafe { GetSystemMetrics(SM_CYVIRTUALSCREEN) };
    VirtualScreen {
        x,
        y,
        w: w.max(1),
        h: h.max(1),
    }
}

/// 虚拟桌面范围由所有激活显示器的物理像素矩形并集推导,与截屏/WGC/DPI 元数据同源。
fn virtual_screen_from_monitors(monitors: &[MonitorDescriptor]) -> Option<VirtualScreen> {
    if monitors.is_empty() {
        return None;
    }
    let min_x = monitors.iter().map(|m| m.x).min()?;
    let min_y = monitors.iter().map(|m| m.y).min()?;
    let max_x = monitors.iter().map(|m| m.x + m.width).max()?;
    let max_y = monitors.iter().map(|m| m.y + m.height).max()?;
    Some(VirtualScreen {
        x: min_x,
        y: min_y,
        w: (max_x - min_x).max(1),
        h: (max_y - min_y).max(1),
    })
}

/// 选择显示器:不填或填 None 时取主屏;序号越界返回参数错误而不是笼统执行失败。
fn select_display(
    monitors: &[MonitorDescriptor],
    display_index: Option<usize>,
) -> Result<MonitorDescriptor, ComputerError> {
    if monitors.is_empty() {
        return Err(ComputerError::execution("没有枚举到可用显示器"));
    }
    let index = match display_index {
        Some(index) => index,
        None => monitors
            .iter()
            .position(|m| m.primary)
            .unwrap_or(0),
    };
    monitors.get(index).cloned().ok_or_else(|| {
        ComputerError::invalid(format!(
            "显示器序号 {index} 超出范围，当前只有 {} 台",
            monitors.len()
        ))
    })
}

/// 截屏实际选屏来源：显式指定 / 跟随前台窗口 / 回落主屏。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum ScreenshotDisplaySource {
    Explicit,
    Foreground,
    Primary,
}

impl ScreenshotDisplaySource {
    fn as_str(self) -> &'static str {
        match self {
            Self::Explicit => "explicit",
            Self::Foreground => "foreground",
            Self::Primary => "primary",
        }
    }
}

/// 截屏选屏:显式 displayIndex 按序号;不填时跟随前台窗口中心所在屏幕,
/// 没有外部前台窗口或窗口离屏时回落主屏。move_window 等仍走 select_display(None) 的主屏语义。
fn select_screenshot_display(
    monitors: &[MonitorDescriptor],
    display_index: Option<usize>,
    foreground: Option<(i32, i32, i32, i32)>,
) -> Result<(MonitorDescriptor, ScreenshotDisplaySource), ComputerError> {
    if let Some(index) = display_index {
        let display = select_display(monitors, Some(index))?;
        return Ok((display, ScreenshotDisplaySource::Explicit));
    }
    if let Some(display) = foreground
        .and_then(|rect| monitor_index_containing_window(monitors, rect))
        .and_then(|index| monitors.get(index).cloned())
    {
        return Ok((display, ScreenshotDisplaySource::Foreground));
    }
    let display = select_display(monitors, None)?;
    Ok((display, ScreenshotDisplaySource::Primary))
}

/// 变化帧缓存键必须带实际选中的显示器序号，否则多屏自动跟随时不同屏会误用同一帧签名。
fn screenshot_frame_key(
    display_index: usize,
    region: Option<(f64, f64, f64, f64)>,
    max_width: Option<u32>,
) -> String {
    format!("{display_index}:{region:?}:{max_width:?}")
}

/// 把「某台显示器内的局部像素坐标」换算成虚拟桌面物理像素坐标;越界直接拒绝。
fn display_to_virtual_point(
    display: &MonitorDescriptor,
    x: f64,
    y: f64,
) -> Result<(f64, f64), ComputerError> {
    let xi = x.round() as i64;
    let yi = y.round() as i64;
    if xi < 0 || xi >= display.width as i64 || yi < 0 || yi >= display.height as i64 {
        return Err(ComputerError::invalid(format!(
            "坐标 ({xi},{yi}) 超出显示器 {} 范围 [0..{}, 0..{}]",
            display.index + 1,
            display.width.saturating_sub(1),
            display.height.saturating_sub(1)
        )));
    }
    Ok((display.x as f64 + x, display.y as f64 + y))
}

fn validate_point_in(vs: VirtualScreen, x: f64, y: f64) -> Result<(), ComputerError> {
    let xi = x.round() as i64;
    let yi = y.round() as i64;
    let min_x = vs.x as i64;
    let min_y = vs.y as i64;
    let max_x = vs.x as i64 + vs.w as i64 - 1;
    let max_y = vs.y as i64 + vs.h as i64 - 1;
    if xi < min_x || xi > max_x || yi < min_y || yi > max_y {
        return Err(ComputerError::invalid(format!(
            "坐标 ({xi},{yi}) 超出当前桌面范围 [{min_x}..{max_x}, {min_y}..{max_y}]"
        )));
    }
    Ok(())
}

fn validate_point(x: f64, y: f64) -> Result<(), ComputerError> {
    validate_point_in(virtual_screen(), x, y)
}

/// 鼠标动作坐标解析:带 `displayIndex` 时 x/y 按该显示器局部坐标解释并换算,
/// 否则按整个虚拟桌面的物理像素坐标解释。
fn resolve_point(
    params: &Value,
    monitors: &[MonitorDescriptor],
) -> Result<(f64, f64), ComputerError> {
    resolve_named_point(params, monitors, "x", "y")
}

/// 相对移动鼠标的终点:在物理像素坐标上精确加上 (dx, dy),并夹紧在当前虚拟桌面范围内。
fn relative_move_target(from: (f64, f64), dx: f64, dy: f64, vs: VirtualScreen) -> (f64, f64) {
    let min_x = vs.x as f64;
    let min_y = vs.y as f64;
    let max_x = (min_x + (vs.w.max(1) - 1) as f64).max(min_x);
    let max_y = (min_y + (vs.h.max(1) - 1) as f64).max(min_y);
    (
        (from.0 + dx).round().clamp(min_x, max_x),
        (from.1 + dy).round().clamp(min_y, max_y),
    )
}

/// 相对拖拽的终点:从当前鼠标位置加上 (dx, dy),并沿用与绝对坐标相同的屏幕边界校验。
fn relative_drag_target(
    from: (f64, f64),
    dx: f64,
    dy: f64,
    monitors: &[MonitorDescriptor],
) -> Result<(f64, f64), ComputerError> {
    let to = (from.0 + dx, from.1 + dy);
    if !to.0.is_finite() || !to.1.is_finite() {
        return Err(ComputerError::invalid("相对拖拽终点必须是有限坐标"));
    }
    if let Some(vs) = virtual_screen_from_monitors(monitors) {
        validate_point_in(vs, to.0, to.1)?;
    } else {
        validate_point(to.0, to.1)?;
    }
    Ok(to)
}

fn resolve_named_point(
    params: &Value,
    monitors: &[MonitorDescriptor],
    x_key: &str,
    y_key: &str,
) -> Result<(f64, f64), ComputerError> {
    let x = number(params, x_key)?;
    let y = number(params, y_key)?;
    let display_index = params
        .get("displayIndex")
        .and_then(Value::as_u64)
        .map(|value| value as usize);
    let (vx, vy) = match display_index {
        Some(index) => {
            let display = select_display(monitors, Some(index))?;
            display_to_virtual_point(&display, x, y)?
        }
        None => (x, y),
    };
    if let Some(vs) = virtual_screen_from_monitors(monitors) {
        validate_point_in(vs, vx, vy)?;
    } else {
        validate_point(vx, vy)?;
    }
    Ok((vx, vy))
}

fn mouse_input(flags: MOUSE_EVENT_FLAGS, dx: i32, dy: i32, mouse_data: u32) -> INPUT {
    INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx,
                dy,
                mouseData: mouse_data,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: AI_INPUT_MARKER,
            },
        },
    }
}

fn key_input(vk: u16, extended: bool, up: bool) -> INPUT {
    let mut flags = KEYBD_EVENT_FLAGS(0);
    if extended {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    if up {
        flags |= KEYEVENTF_KEYUP;
    }
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(vk),
                wScan: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: AI_INPUT_MARKER,
            },
        },
    }
}

fn unicode_input(code_unit: u16, up: bool) -> INPUT {
    let mut flags = KEYEVENTF_UNICODE;
    if up {
        flags |= KEYEVENTF_KEYUP;
    }
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(0),
                wScan: code_unit,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: AI_INPUT_MARKER,
            },
        },
    }
}

fn send_batch_with_count(inputs: &[INPUT]) -> Result<usize, (usize, ComputerError)> {
    if inputs.is_empty() {
        return Ok(0);
    }
    let sent = unsafe { SendInput(inputs, std::mem::size_of::<INPUT>() as i32) } as usize;
    if sent != inputs.len() {
        return Err((
            sent,
            ComputerError::execution(format!(
                "SendInput 被系统拒绝(仅接受 {sent}/{} 个事件;可能处于锁屏/安全桌面或权限不足)",
                inputs.len()
            )),
        ));
    }
    Ok(sent)
}

fn send_batch(inputs: &[INPUT]) -> Result<(), ComputerError> {
    send_batch_with_count(inputs)
        .map(|_| ())
        .map_err(|(_, err)| err)
}

/// 组合键发送失败时逆序抬起全部已解析按键,并兜底抬起四个修饰键,避免 Ctrl/Alt/Shift/Win 卡住。
fn release_combo_after_failure(parsed: &[(u16, bool)]) {
    let mut releases: Vec<INPUT> = parsed
        .iter()
        .rev()
        .map(|(vk, ext)| key_input(*vk, *ext, true))
        .collect();
    for (vk, ext) in [(0x11u16, false), (0x10, false), (0x12, false), (0x5B, true)] {
        if !parsed.iter().any(|(k, _)| *k == vk) {
            releases.push(key_input(vk, ext, true));
        }
    }
    let _ = send_batch(&releases);
}

fn normalized_abs(x: f64, y: f64) -> (i32, i32) {
    let vs = virtual_screen();
    let nx = ((x - vs.x as f64) * 65535.0 / (vs.w as f64 - 1.0).max(1.0)).round() as i32;
    let ny = ((y - vs.y as f64) * 65535.0 / (vs.h as f64 - 1.0).max(1.0)).round() as i32;
    (nx.clamp(0, 65535), ny.clamp(0, 65535))
}

fn move_pointer(x: f64, y: f64) -> Result<(), ComputerError> {
    let (nx, ny) = normalized_abs(x, y);
    let flags = MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK;
    send_batch(&[mouse_input(flags, nx, ny, 0)])
}

fn mouse_button_flags(button: &str) -> Result<(MOUSE_EVENT_FLAGS, MOUSE_EVENT_FLAGS), ComputerError> {
    match button {
        "left" => Ok((MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP)),
        "right" => Ok((MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP)),
        "middle" => Ok((MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP)),
        other => Err(ComputerError::invalid(format!("Unknown button: {other}"))),
    }
}

/// 按标签/序号点击控件共用的按键与连击次数校验:
/// 支持 left/right/middle 与 1-3 次点击;兼容旧调用只传 `double` 的形态,新字段 `count` 优先。
fn parse_click_params(params: &Value) -> Result<(&'static str, u32), ComputerError> {
    let button = match params.get("button").and_then(Value::as_str).unwrap_or("left") {
        "left" => "left",
        "right" => "right",
        "middle" => "middle",
        other => {
            return Err(ComputerError::invalid(format!(
                "button 只支持 left/right/middle,got {other}"
            )))
        }
    };
    let count = match params.get("count") {
        None | Some(Value::Null) => {
            if params.get("double").and_then(Value::as_bool).unwrap_or(false) {
                2
            } else {
                1
            }
        }
        Some(value) => value
            .as_u64()
            .filter(|n| (1..=3).contains(n))
            .ok_or_else(|| ComputerError::invalid("count 必须是 1-3 的整数"))?
            as u32,
    };
    Ok((button, count))
}

/// 把点击按键与连击次数说成人话,描述与 HUD 文案共用,默认左键单击保持旧文案不变。
fn click_verb(button: &str, count: u32) -> String {
    match (button, count) {
        ("right", 1) => "右键点击".to_string(),
        ("middle", 1) => "中键点击".to_string(),
        ("left", 2) => "双击".to_string(),
        ("left", 3) => "三击".to_string(),
        ("right", 2) => "右键双击".to_string(),
        ("right", 3) => "右键三击".to_string(),
        ("middle", 2) => "中键双击".to_string(),
        ("middle", 3) => "中键三击".to_string(),
        ("right", n) => format!("右键点击 {n} 次"),
        ("middle", n) => format!("中键点击 {n} 次"),
        (_, 1) => "点击".to_string(),
        (_, n) => format!("点击 {n} 次"),
    }
}

fn click_pointer(x: f64, y: f64, button: &str, count: u32) -> Result<(), ComputerError> {
    let (low, up) = mouse_button_flags(button)?;
    let (nx, ny) = normalized_abs(x, y);
    let move_flags = MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK;
    let mut events = Vec::with_capacity(1 + count as usize * 2);
    events.push(mouse_input(move_flags, nx, ny, 0));
    for _ in 0..count {
        events.push(mouse_input(low, 0, 0, 0));
        events.push(mouse_input(up, 0, 0, 0));
        std::thread::sleep(Duration::from_millis(
            crate::desktop_xiaofang_settings::action_speed().click_gap_ms(),
        ));
    }
    if let Err(err) = send_batch(&events) {
        // 批次中途被系统截断时可能只按下未抬起,补发一次抬起防止鼠标键粘住。
        let _ = send_batch(&[mouse_input(up, 0, 0, 0)]);
        return Err(err.with_recovery("操作没成功，已松开鼠标"));
    }
    Ok(())
}

/// 真实鼠标拖拽:移到起点 → 按下指定键 → 按 16ms 步进平滑移动到终点 → 松开。
/// 任一步失败都会补发一次抬起,避免鼠标键粘住。
fn drag_pointer(
    from: (f64, f64),
    to: (f64, f64),
    button: &str,
    duration_ms: u64,
) -> Result<(), ComputerError> {
    let (down, up) = mouse_button_flags(button)?;
    let (sx, sy) = normalized_abs(from.0, from.1);
    let move_flags = MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK;
    send_batch(&[mouse_input(move_flags, sx, sy, 0)])?;
    std::thread::sleep(Duration::from_millis(20));
    if let Err(err) = send_batch(&[mouse_input(down, 0, 0, 0)]) {
        let _ = send_batch(&[mouse_input(up, 0, 0, 0)]);
        return Err(err.with_recovery("操作没成功，已松开鼠标"));
    }
    let steps = ((duration_ms + 15) / 16).clamp(2, 188);
    let result = (|| -> Result<(), ComputerError> {
        for step in 1..=steps {
            let t = step as f64 / steps as f64;
            let x = from.0 + (to.0 - from.0) * t;
            let y = from.1 + (to.1 - from.1) * t;
            let (nx, ny) = normalized_abs(x, y);
            send_batch(&[mouse_input(move_flags, nx, ny, 0)])?;
            std::thread::sleep(Duration::from_millis(16));
        }
        Ok(())
    })();
    let release = send_batch(&[mouse_input(up, 0, 0, 0)]);
    match (result, release) {
        (Ok(()), Ok(())) => Ok(()),
        (Err(err), _) | (Ok(()), Err(err)) => Err(err.with_recovery("操作没成功，已松开鼠标")),
    }
}

/// 滚轮一格对应 SendInput 的 120;竖向正数向上、负数向下,横向正数向右、负数向左。
fn wheel_delta(clicks: i32) -> u32 {
    clicks.saturating_mul(120) as u32
}

fn scroll_pointer(delta: i32, horizontal: bool) -> Result<(), ComputerError> {
    let flags = if horizontal {
        MOUSEEVENTF_HWHEEL
    } else {
        MOUSEEVENTF_WHEEL
    };
    send_batch(&[mouse_input(flags, 0, 0, wheel_delta(delta))])
}

fn send_key_events(events: &[KeyEvent]) -> Result<(), ComputerError> {
    let mut inputs = Vec::with_capacity(events.len() * 2);
    for ev in events {
        match *ev {
            KeyEvent::Tap(vk, ext) => {
                inputs.push(key_input(vk, ext, false));
                inputs.push(key_input(vk, ext, true));
            }
            KeyEvent::Down(vk, ext) => inputs.push(key_input(vk, ext, false)),
            KeyEvent::Up(vk, ext) => inputs.push(key_input(vk, ext, true)),
        }
    }
    send_batch(&inputs)
}

fn normalize_keys(raw: Vec<String>) -> Vec<String> {
    let mut keys = Vec::new();
    for item in raw {
        let trimmed = item.trim();
        if trimmed.is_empty() {
            continue;
        }
        if trimmed.contains('+') {
            for part in trimmed.split('+') {
                let p = part.trim();
                if !p.is_empty() {
                    keys.push(p.to_string());
                }
            }
        } else {
            keys.push(trimmed.to_string());
        }
    }
    keys
}

fn press_combo(keys: &[String]) -> Result<(), ComputerError> {
    let mut parsed: Vec<(u16, bool)> = Vec::with_capacity(keys.len());
    for key in keys {
        parsed.push(parse_vk(key)?);
    }
    let mut events = Vec::with_capacity(parsed.len() * 2);
    for (vk, ext) in &parsed {
        events.push(KeyEvent::Down(*vk, *ext));
    }
    for (vk, ext) in parsed.iter().rev() {
        events.push(KeyEvent::Up(*vk, *ext));
    }
    if let Err(err) = send_key_events(&events) {
        release_combo_after_failure(&parsed);
        return Err(err.with_recovery("操作没成功，已松开按键"));
    }
    Ok(())
}

fn is_stopped() -> bool {
    state()
        .lock()
        .map(|st| st.stopped || st.user_taken)
        .unwrap_or(true)
}

fn type_text(text: &str, delay_ms: u64) -> Result<(), ComputerError> {
    let units: Vec<u16> = text.encode_utf16().collect();
    if delay_ms > 0 {
        for unit in units {
            if is_stopped() {
                return Err(ComputerError::new(
                    "USER_TAKEOVER",
                    "输入过程中收到急停/接管信号,已中止剩余字符",
                ));
            }
            if let Err((sent, err)) = send_batch_with_count(&[
                unicode_input(unit, false),
                unicode_input(unit, true),
            ]) {
                if sent % 2 == 1 {
                    let _ = send_batch(&[unicode_input(unit, true)]);
                }
                return Err(err.with_recovery("操作没成功，已松开按键"));
            }
            std::thread::sleep(Duration::from_millis(delay_ms));
        }
        return Ok(());
    }
    for chunk in units.chunks(256) {
        if is_stopped() {
            return Err(ComputerError::new(
                "USER_TAKEOVER",
                "输入过程中收到急停/接管信号,已中止剩余字符",
            ));
        }
        let mut events = Vec::with_capacity(chunk.len() * 2);
        for &unit in chunk {
            events.push(unicode_input(unit, false));
            events.push(unicode_input(unit, true));
        }
        if let Err((sent, err)) = send_batch_with_count(&events) {
            // 事件按「按下/抬起」成对排列;只接受了奇数个说明最后一个字符停在按下态。
            if sent % 2 == 1 {
                if let Some(unit) = chunk.get(sent / 2) {
                    let _ = send_batch(&[unicode_input(*unit, true)]);
                }
            }
            return Err(err.with_recovery("操作没成功，已松开按键"));
        }
        let pause = crate::desktop_xiaofang_settings::action_speed().chunk_pause_ms();
        if pause > 0 {
            std::thread::sleep(Duration::from_millis(pause));
        }
    }
    Ok(())
}

/// 键名解析为虚拟键码 + 是否扩展键。大小写不敏感,兼容常见别名与符号。
fn parse_vk(key: &str) -> Result<(u16, bool), ComputerError> {
    let k = key.trim().to_ascii_lowercase();
    let simple = |vk: u16| Ok((vk, false));
    let ext = |vk: u16| Ok((vk, true));
    match k.as_str() {
        "enter" | "return" => simple(0x0D),
        "tab" => simple(0x09),
        "escape" | "esc" => simple(0x1B),
        "space" | "spacebar" => simple(0x20),
        "backspace" | "back" => simple(0x08),
        "delete" | "del" => ext(0x2E),
        "insert" | "ins" => ext(0x2D),
        "control" | "ctrl" => simple(0x11),
        "shift" => simple(0x10),
        "alt" | "option" => simple(0x12),
        "meta" | "super" | "win" | "windows" | "command" | "cmd" => ext(0x5B),
        "home" => ext(0x24),
        "end" => ext(0x23),
        "pageup" | "prior" => ext(0x21),
        "pagedown" | "next" => ext(0x22),
        "arrowup" | "up" => ext(0x26),
        "arrowdown" | "down" => ext(0x28),
        "arrowleft" | "left" => ext(0x25),
        "arrowright" | "right" => ext(0x27),
        "capslock" => simple(0x14),
        "contextmenu" => ext(0x5D),
        "printscreen" | "print" => ext(0x2C),
        "pause" => simple(0x13),
        "numlock" => ext(0x90),
        "mediaplaypause" | "playpause" | "media_play_pause" => ext(0xB3),
        "medianexttrack" | "medianext" | "nexttrack" => ext(0xB0),
        "mediaprevtrack" | "mediaprev" | "prevtrack" => ext(0xB1),
        "volumemute" | "mute" => ext(0xAD),
        "volumeup" => ext(0xAF),
        "volumedown" => ext(0xAE),
        _ => {
            if let Some(rest) = k.strip_prefix('f') {
                if let Ok(n) = rest.parse::<u16>() {
                    if (1..=24).contains(&n) {
                        return simple(0x70 + n - 1);
                    }
                }
            }
            let chars: Vec<char> = key.trim().chars().collect();
            if chars.len() == 1 {
                let c = chars[0];
                if c.is_ascii_alphanumeric() {
                    return simple(c.to_ascii_uppercase() as u16);
                }
                let vk = match c {
                    ' ' => 0x20,
                    '-' => 0xBD,
                    '=' => 0xBB,
                    '[' => 0xDB,
                    ']' => 0xDD,
                    '\\' => 0xDC,
                    ';' => 0xBA,
                    '\'' => 0xDE,
                    ',' => 0xBC,
                    '.' => 0xBE,
                    '/' => 0xBF,
                    '`' => 0xC0,
                    _ => return Err(ComputerError::invalid(format!("Unknown key: {key}"))),
                };
                return simple(vk);
            }
            Err(ComputerError::invalid(format!("Unknown key: {key}")))
        }
    }
}

fn last_input_tick() -> u32 {
    let mut info = LASTINPUTINFO {
        cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
        dwTime: 0,
    };
    let ok = unsafe { GetLastInputInfo(&mut info) };
    if ok.as_bool() {
        info.dwTime
    } else {
        0
    }
}

fn is_dangerous(action: &str, params: &Value) -> bool {
    match action {
        "keyboard_type" => params
            .get("text")
            .and_then(Value::as_str)
            .map(is_sensitive_text)
            .unwrap_or(false),
        "keyboard_press" => params
            .get("key")
            .and_then(Value::as_str)
            .map(|k| {
                let parts = normalize_keys(k.split('+').map(str::to_string).collect());
                is_dangerous_combo(&parts)
            })
            .unwrap_or(false),
        "keyboard_hotkey" => {
            let parts: Vec<String> = params
                .get("keys")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(Value::as_str)
                        .map(str::to_string)
                        .collect()
                })
                .unwrap_or_default();
            is_dangerous_combo(&normalize_keys(parts))
        }
        "clipboard_set" => params
            .get("format")
            .and_then(Value::as_str)
            .map(|f| f == "image")
            .unwrap_or(false),
        "close_window" => true,
        _ => false,
    }
}

/// 敏感文本检测(发送/删除/付款/改配置/凭据类)。命中后 standard 模式也必须人工确认。
pub fn is_sensitive_text(text: &str) -> bool {
    let lower = text.to_lowercase();
    const EN: &[&str] = &[
        "delete",
        "remove file",
        "rm -rf",
        "format ",
        "shutdown",
        "restart",
        "uninstall",
        "pay now",
        "payment",
        "purchase",
        "buy now",
        "transfer",
        "wire ",
        "send",
        "submit",
        "confirm payment",
        "password",
        "passwd",
        "private key",
        "seed phrase",
        "recovery code",
        "logout",
        "sign out",
    ];
    const ZH: &[&str] = &[
        "删除", "删掉", "清空", "格式化", "卸载", "关机", "重启", "注销", "退出登录",
        "付款", "支付", "转账", "汇款", "购买", "下单", "发送", "提交", "确认支付",
        "密码", "验证码", "私钥", "助记词", "恢复码", "银行卡", "身份证号",
    ];
    EN.iter().any(|w| lower.contains(w)) || ZH.iter().any(|w| text.contains(w))
}

/// 危险组合键:Win+L/R/D/E、Alt+F4、Ctrl+Shift+Esc、单按 Delete/Backspace? 
/// Backspace 只删字符不列危险;Delete 在文件管理器可能删文件,也要求确认。
pub fn is_dangerous_combo(keys: &[String]) -> bool {
    if keys.is_empty() {
        return false;
    }
    let norm: Vec<String> = keys.iter().map(|k| k.trim().to_ascii_lowercase()).collect();
    let has = |name: &str| norm.iter().any(|k| k == name);
    let meta = has("meta") || has("super") || has("win") || has("windows") || has("command") || has("cmd");
    let alt = has("alt") || has("option");
    let ctrl = has("control") || has("ctrl");
    let shift = has("shift");
    if meta && (has("l") || has("r") || has("d") || has("e") || has("x")) {
        return true;
    }
    if alt && has("f4") {
        return true;
    }
    if ctrl && shift && (has("escape") || has("esc")) {
        return true;
    }
    if norm.len() == 1 && (has("delete") || has("del")) {
        return true;
    }
    false
}

fn describe_action(action: &str, params: &Value) -> String {
    match action {
        "screenshot_screen" => "截取屏幕".to_string(),
        "active_window" => "查看当前活动窗口".to_string(),
        "clipboard_get" => "读取剪贴板".to_string(),
        "mouse_move" => {
            let x = params.get("x").and_then(Value::as_f64).unwrap_or(0.0);
            let y = params.get("y").and_then(Value::as_f64).unwrap_or(0.0);
            if params.get("absolute").and_then(Value::as_bool).unwrap_or(true) {
                format!("移动鼠标到 ({}, {})", x, y)
            } else {
                format!("相对移动鼠标 ({}, {})", x, y)
            }
        }
        "mouse_click" => {
            let button = match params.get("button").and_then(Value::as_str).unwrap_or("left") {
                "left" => "左键",
                "right" => "右键",
                "middle" => "中键",
                other => other,
            };
            let count = params.get("count").and_then(Value::as_u64).unwrap_or(1);
            if count == 1 {
                format!(
                    "在 ({}, {}) {} 点击",
                    params.get("x").and_then(Value::as_f64).unwrap_or(0.0),
                    params.get("y").and_then(Value::as_f64).unwrap_or(0.0),
                    button
                )
            } else {
                format!(
                    "在 ({}, {}) {} 点击 {} 次",
                    params.get("x").and_then(Value::as_f64).unwrap_or(0.0),
                    params.get("y").and_then(Value::as_f64).unwrap_or(0.0),
                    button,
                    count
                )
            }
        }
        "keyboard_type" => {
            let text = params.get("text").and_then(Value::as_str).unwrap_or("");
            let preview: String = text.chars().take(80).collect();
            let more = if text.chars().count() > 80 { "…" } else { "" };
            format!("输入文本“{preview}{more}”")
        }
        "keyboard_press" => {
            let key = params.get("key").and_then(Value::as_str).unwrap_or("");
            match key.trim().to_ascii_lowercase().as_str() {
                "mediaplaypause" | "playpause" | "media_play_pause" => "播放/暂停".to_string(),
                "medianexttrack" | "medianext" | "nexttrack" => "下一首".to_string(),
                "mediaprevtrack" | "mediaprev" | "prevtrack" => "上一首".to_string(),
                "volumemute" | "mute" => "静音".to_string(),
                "volumeup" => "音量加".to_string(),
                "volumedown" => "音量减".to_string(),
                _ => format!("按键 {key}"),
            }
        }
        "keyboard_hotkey" => format!(
            "按组合键 {}",
            params
                .get("keys")
                .and_then(Value::as_array)
                .map(|a| a
                    .iter()
                    .filter_map(Value::as_str)
                    .collect::<Vec<_>>()
                    .join("+"))
                .unwrap_or_default()
        ),
        "mouse_drag" => {
            let verb = match params.get("button").and_then(Value::as_str).unwrap_or("left") {
                "right" => "右键拖拽鼠标",
                "middle" => "中键拖拽鼠标",
                _ => "拖拽鼠标",
            };
            if params
                .get("relative")
                .and_then(Value::as_bool)
                .unwrap_or(false)
            {
                format!(
                    "{verb} 相对位移 横向 {} 像素 / 纵向 {} 像素",
                    params.get("dx").and_then(Value::as_f64).unwrap_or(0.0),
                    params.get("dy").and_then(Value::as_f64).unwrap_or(0.0),
                )
            } else {
                format!(
                    "{verb} 从 ({},{}) 到 ({},{})",
                    params.get("x").and_then(Value::as_f64).unwrap_or(0.0),
                    params.get("y").and_then(Value::as_f64).unwrap_or(0.0),
                    params.get("toX").and_then(Value::as_f64).unwrap_or(0.0),
                    params.get("toY").and_then(Value::as_f64).unwrap_or(0.0),
                )
            }
        }
        "drag_label" => {
            let from = params
                .get("fromLabel")
                .and_then(Value::as_str)
                .unwrap_or("");
            let verb = match params.get("button").and_then(Value::as_str).unwrap_or("left") {
                "right" => "右键拖拽",
                "middle" => "中键拖拽",
                _ => "拖拽",
            };
            let destination = if let Some(to) = params.get("toLabel").and_then(Value::as_str) {
                format!("“{to}”")
            } else {
                let x = params.get("toX").and_then(Value::as_f64).unwrap_or(0.0);
                let y = params.get("toY").and_then(Value::as_f64).unwrap_or(0.0);
                format!("({x:.0}, {y:.0})")
            };
            format!("{verb}“{from}”到{destination}")
        }
        "mouse_scroll" => {
            let dy = params.get("deltaY").and_then(Value::as_i64).unwrap_or(0);
            let dx = params.get("deltaX").and_then(Value::as_i64).unwrap_or(0);
            if dx != 0 {
                format!("滚动鼠标 竖向 {dy} 格 / 横向 {dx} 格")
            } else {
                format!("滚动鼠标 竖向 {dy} 格")
            }
        }
        "clipboard_set" => "写入系统剪贴板".to_string(),
        "launch_app" => format!(
            "打开应用 {}",
            params.get("name").and_then(Value::as_str).unwrap_or("")
        ),
        "activate_window" => format!(
            "切到窗口“{}”",
            params
                .get("window")
                .and_then(Value::as_str)
                .unwrap_or("")
        ),
        "click_index" => {
            let index = params.get("index").and_then(Value::as_u64).unwrap_or(0);
            let (button, count) = parse_click_params(params).unwrap_or(("left", 1));
            format!("{}第 {index} 个可点控件", click_verb(button, count))
        }
        "click_label" => {
            let label = params.get("label").and_then(Value::as_str).unwrap_or("");
            let (button, count) = parse_click_params(params).unwrap_or(("left", 1));
            format!("{}“{label}”", click_verb(button, count))
        }
        "hover_label" => {
            let label = params.get("label").and_then(Value::as_str).unwrap_or("");
            format!("悬停到“{label}”")
        }
        "hover_index" => {
            let index = params.get("index").and_then(Value::as_u64).unwrap_or(0);
            format!("悬停到第 {index} 个控件")
        }
        "close_window" => "关闭当前窗口".to_string(),
        "minimize_window" => "最小化当前窗口".to_string(),
        "maximize_window" => "最大化当前窗口".to_string(),
        "restore_window" => "还原当前窗口".to_string(),
        "topmost_window" => match params.get("enabled").and_then(Value::as_bool) {
            Some(true) => "把当前窗口置顶".to_string(),
            Some(false) => "取消当前窗口置顶".to_string(),
            None => "切换当前窗口置顶".to_string(),
        },
        "move_window" => {
            let x = params.get("x").and_then(Value::as_f64);
            let y = params.get("y").and_then(Value::as_f64);
            let width = params.get("width").and_then(Value::as_f64);
            let height = params.get("height").and_then(Value::as_f64);
            let dx = params.get("dx").and_then(Value::as_f64);
            let dy = params.get("dy").and_then(Value::as_f64);
            let dw = params.get("dw").and_then(Value::as_f64);
            let dh = params.get("dh").and_then(Value::as_f64);
            let center = params.get("center").and_then(Value::as_bool).unwrap_or(false);
            let mut parts = Vec::new();
            if let Some(anchor) = params
                .get("anchor")
                .and_then(Value::as_str)
                .and_then(WindowAnchor::parse)
            {
                parts.push(format!("对齐到{}", anchor.label()));
            }
            if let Some(monitor) = params.get("monitor").and_then(Value::as_str) {
                let label = MonitorMoveTarget::parse(monitor)
                    .map(MonitorMoveTarget::label)
                    .unwrap_or("目标显示器");
                parts.push(format!("移到{label}"));
            } else if let Some(display_index) = params.get("displayIndex").and_then(Value::as_i64) {
                if display_index >= 0 {
                    parts.push(format!("移到第 {} 块屏幕", display_index + 1));
                }
            }
            if center {
                parts.push("居中".to_string());
            }
            if x.is_some() || y.is_some() {
                match (x, y) {
                    (Some(x), Some(y)) => parts.push(format!("移到 ({x:.0}, {y:.0})")),
                    _ => parts.push("移动位置".to_string()),
                }
            }
            if let Some(dx) = dx {
                if dx != 0.0 {
                    let side = if dx > 0.0 { "右" } else { "左" };
                    parts.push(format!("向{side}移 {:.0} 像素", dx.abs()));
                }
            }
            if let Some(dy) = dy {
                if dy != 0.0 {
                    let side = if dy > 0.0 { "下" } else { "上" };
                    parts.push(format!("向{side}移 {:.0} 像素", dy.abs()));
                }
            }
            if let Some(dw) = dw {
                if dw != 0.0 {
                    if dw > 0.0 {
                        parts.push(format!("加宽 {dw:.0} 像素"));
                    } else {
                        parts.push(format!("变窄 {:.0} 像素", dw.abs()));
                    }
                }
            }
            if let Some(dh) = dh {
                if dh != 0.0 {
                    if dh > 0.0 {
                        parts.push(format!("加高 {dh:.0} 像素"));
                    } else {
                        parts.push(format!("变矮 {:.0} 像素", dh.abs()));
                    }
                }
            }
            if width.is_some() || height.is_some() {
                match (width, height) {
                    (Some(width), Some(height)) => {
                        parts.push(format!("大小 {width:.0}×{height:.0}"))
                    }
                    _ => parts.push("调整大小".to_string()),
                }
            }
            if parts.is_empty() {
                "调整当前窗口".to_string()
            } else {
                format!("把当前窗口{}", parts.join("，"))
            }
        }
        "show_desktop" => "显示桌面".to_string(),
        other => other.to_string(),
    }
}

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

unsafe extern "system" fn close_dialog_proc(
    hwnd: windows::Win32::Foundation::HWND,
    lparam: windows::Win32::Foundation::LPARAM,
) -> windows::core::BOOL {
    let _ = PostMessageW(
        Some(hwnd),
        WM_CLOSE,
        windows::Win32::Foundation::WPARAM(0),
        lparam,
    );
    true.into()
}

/// 本机原生确认框的三种结局:允许、点了“否”、20 秒无人操作超时。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ConfirmAnswer {
    Approved,
    Declined,
    TimedOut,
}

fn confirm_cancel_reason(answer: ConfirmAnswer) -> &'static str {
    match answer {
        ConfirmAnswer::Declined => "你在本机确认框点了“否”",
        ConfirmAnswer::TimedOut => "确认框 20 秒没人操作，已自动取消",
        ConfirmAnswer::Approved => "",
    }
}

fn confirm_outcome(answer: ConfirmAnswer) -> &'static str {
    match answer {
        ConfirmAnswer::TimedOut => "timed_out",
        ConfirmAnswer::Declined | ConfirmAnswer::Approved => "declined",
    }
}

/// 本机原生确认框(20 秒超时自动关窗)。只能由真实桌面用户用鼠标/键盘确认,
/// MCP/模型/合成输入无法直接批准。
async fn confirm_local(summary: &str, dangerous: bool) -> ConfirmAnswer {
    // 覆盖本机确认框从弹出到关闭(含 20 秒超时)的全程:函数离开时由 Drop 自动清回 false。
    if let Ok(mut st) = state().lock() {
        st.pending_action = summary.to_string();
        st.pending_deadline_ms = now_ms() + CONFIRM_TIMEOUT.as_millis() as u64;
    }
    AWAITING_CONFIRM.store(true, Ordering::Relaxed);
    let _awaiting_guard = AwaitingConfirmGuard;
    let title = if dangerous {
        "IHUI AI 安全确认(高风险动作)"
    } else {
        "IHUI AI 确认"
    };
    let body = format!(
        "AI 请求在您的电脑上执行:\n\n{summary}\n\n{}\n\n点“是”允许本次操作,点“否”取消(20 秒内未确认自动取消)。",
        if dangerous {
            "该动作可能发送内容、删除数据、付款或修改凭据,请务必核对。"
        } else {
            "请确认是否允许本次操作。"
        }
    );
    let title_w = wide(title);
    let body_w = wide(&body);
    let (tx, rx) = tokio::sync::oneshot::channel::<u32>();
    let (done_tx, done_rx) = tokio::sync::oneshot::channel::<ConfirmAnswer>();
    std::thread::Builder::new()
        .name("ihui-confirm-dialog".to_string())
        .spawn(move || {
            let thread_id = unsafe { windows::Win32::System::Threading::GetCurrentThreadId() };
            let _ = tx.send(thread_id);
            let result = unsafe {
                MessageBoxW(
                    None,
                    PCWSTR(body_w.as_ptr()),
                    PCWSTR(title_w.as_ptr()),
                    MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2 | MB_TOPMOST | MB_SETFOREGROUND,
                )
            };
            let answer = if result == IDYES {
                ConfirmAnswer::Approved
            } else {
                ConfirmAnswer::Declined
            };
            let _ = done_tx.send(answer);
        })
        .ok();

    let Ok(thread_id) = rx.await else {
        return ConfirmAnswer::Declined;
    };
    match tokio::time::timeout(CONFIRM_TIMEOUT, done_rx).await {
        Ok(Ok(answer)) => answer,
        _ => {
            // 超时:向确认框线程的窗口发 WM_CLOSE,避免对话框长期悬挂;结果一律拒绝。
            unsafe {
                let _ = EnumThreadWindows(
                    thread_id,
                    Some(close_dialog_proc),
                    windows::Win32::Foundation::LPARAM(0),
                );
            }
            ConfirmAnswer::TimedOut
        }
    }
}

/// WGC 抓屏 → staging texture 读回 → 按需裁剪 → PNG base64。
struct CapturedFrame {
    width: u32,
    height: u32,
    rgba: Vec<u8>,
    /// 截图左上角在源显示器内的局部像素坐标(区域裁剪时有值,整屏为 0)。
    source_x: u32,
    source_y: u32,
}

/// 读回暂存:同一路持续采集流复用 staging 纹理与 RGBA 缓冲,不逐帧重建 D3D 纹理。
#[derive(Default)]
struct ReadbackScratch {
    staging: Option<ID3D11Texture2D>,
    width: u32,
    height: u32,
    rgba: Vec<u8>,
    /// 30fps 视频流专用的预降采样 RGB 缓冲(800 宽量级,不保留整屏 RGBA)。
    video_rgb: Vec<u8>,
}

/// 把 WGC 纹理读回为 RGBA 像素;纹理尺寸变化时重建 staging 纹理与读回缓冲。
fn read_texture_rgba(
    capture: &ScreenCapture,
    texture: &ID3D11Texture2D,
    scratch: &mut ReadbackScratch,
) -> Result<(u32, u32), ComputerError> {
    let mut desc = D3D11_TEXTURE2D_DESC::default();
    unsafe { texture.GetDesc(&mut desc) };
    if desc.Width == 0 || desc.Height == 0 {
        return Err(ComputerError::execution("采集纹理尺寸为 0"));
    }
    if scratch.staging.is_none() || scratch.width != desc.Width || scratch.height != desc.Height {
        let mut staging_desc = desc;
        staging_desc.Usage = D3D11_USAGE_STAGING;
        staging_desc.BindFlags = 0;
        staging_desc.CPUAccessFlags = D3D11_CPU_ACCESS_READ.0 as u32;
        staging_desc.MiscFlags = 0;
        let mut staging: Option<ID3D11Texture2D> = None;
        unsafe {
            capture
                .device()
                .CreateTexture2D(&staging_desc, None, Some(&mut staging))
                .map_err(|e| ComputerError::execution(format!("创建读回纹理失败: {e}")))?;
        }
        scratch.staging = Some(staging.ok_or_else(|| ComputerError::execution("读回纹理为空"))?);
        scratch.width = desc.Width;
        scratch.height = desc.Height;
    }
    let rgba_len = (desc.Width as usize) * (desc.Height as usize) * 4;
    if scratch.rgba.len() != rgba_len {
        scratch.rgba = vec![0u8; rgba_len];
    }
    let staging = scratch
        .staging
        .as_ref()
        .ok_or_else(|| ComputerError::execution("读回纹理为空"))?;
    unsafe {
        capture.context().CopyResource(staging, texture);
    }
    let mut mapped = windows::Win32::Graphics::Direct3D11::D3D11_MAPPED_SUBRESOURCE::default();
    unsafe {
        capture
            .context()
            .Map(staging, 0, D3D11_MAP_READ, 0, Some(&mut mapped))
            .map_err(|e| ComputerError::execution(format!("映射读回纹理失败: {e}")))?;
    }
    let width = desc.Width as usize;
    let height = desc.Height as usize;
    let rgba = &mut scratch.rgba;
    unsafe {
        let src = mapped.pData as *const u8;
        copy_bgra_to_rgba(src, mapped.RowPitch as usize, rgba, width, height);
        capture.context().Unmap(staging, 0);
    }
    Ok((desc.Width, desc.Height))
}

/// 30fps 视频流读回快路径:Map 后在 BGRA 映射内存上直接做两件事——
/// ① 256×160 变化签名 ② 最近邻预降采样成 out_w×out_h 的 RGB 写入 `scratch.video_rgb`。
/// 不再把整屏 20MB 转成 RGBA 再二次采样,省掉一次全屏写内存和一遍读取。
fn read_video_frame_sampled(
    capture: &ScreenCapture,
    texture: &ID3D11Texture2D,
    scratch: &mut ReadbackScratch,
    max_width: u32,
) -> Result<(u32, u32, u32, u32, Vec<u8>), ComputerError> {
    let mut desc = D3D11_TEXTURE2D_DESC::default();
    unsafe { texture.GetDesc(&mut desc) };
    if desc.Width == 0 || desc.Height == 0 {
        return Err(ComputerError::execution("采集纹理尺寸为 0"));
    }
    if scratch.staging.is_none() || scratch.width != desc.Width || scratch.height != desc.Height {
        let mut staging_desc = desc;
        staging_desc.Usage = D3D11_USAGE_STAGING;
        staging_desc.BindFlags = 0;
        staging_desc.CPUAccessFlags = D3D11_CPU_ACCESS_READ.0 as u32;
        staging_desc.MiscFlags = 0;
        let mut staging: Option<ID3D11Texture2D> = None;
        unsafe {
            capture
                .device()
                .CreateTexture2D(&staging_desc, None, Some(&mut staging))
                .map_err(|e| ComputerError::execution(format!("创建读回纹理失败: {e}")))?;
        }
        scratch.staging = Some(staging.ok_or_else(|| ComputerError::execution("读回纹理为空"))?);
        scratch.width = desc.Width;
        scratch.height = desc.Height;
    }
    let staging = scratch
        .staging
        .as_ref()
        .ok_or_else(|| ComputerError::execution("读回纹理为空"))?;
    unsafe {
        capture.context().CopyResource(staging, texture);
    }
    let mut mapped = windows::Win32::Graphics::Direct3D11::D3D11_MAPPED_SUBRESOURCE::default();
    unsafe {
        capture
            .context()
            .Map(staging, 0, D3D11_MAP_READ, 0, Some(&mut mapped))
            .map_err(|e| ComputerError::execution(format!("映射读回纹理失败: {e}")))?;
    }
    let src_w = desc.Width as usize;
    let src_h = desc.Height as usize;
    let (out_w, out_h) = if desc.Width > max_width {
        let new_h = ((desc.Height as f64) * (max_width as f64) / (desc.Width as f64))
            .round()
            .max(1.0) as u32;
        (max_width, new_h)
    } else {
        (desc.Width, desc.Height)
    };
    let dst_w = out_w as usize;
    let dst_h = out_h as usize;
    let rgb_len = dst_w * dst_h * 3;
    if scratch.video_rgb.len() != rgb_len {
        scratch.video_rgb.resize(rgb_len, 0);
    }
    let mut signature = vec![0u8; FRAME_SIG_W * FRAME_SIG_H];
    let video_rgb = &mut scratch.video_rgb;
    unsafe {
        let src = mapped.pData as *const u8;
        let pitch = mapped.RowPitch as usize;
        // 降采样到 RGB(最近邻):RGB 顺序为 R=BGRA 第 3 字节、G 第 2 字节、B 第 1 字节。
        let x_offsets: Vec<usize> = (0..dst_w)
            .map(|ox| (ox * src_w / dst_w).min(src_w - 1) * 4)
            .collect();
        for oy in 0..dst_h {
            let sy = (oy * src_h / dst_h).min(src_h - 1);
            let src_row = std::slice::from_raw_parts(src.add(sy * pitch), src_w * 4);
            let dst_row = &mut video_rgb[oy * dst_w * 3..(oy + 1) * dst_w * 3];
            for (ox, &p) in x_offsets.iter().enumerate() {
                let di = ox * 3;
                dst_row[di] = src_row[p + 2];
                dst_row[di + 1] = src_row[p + 1];
                dst_row[di + 2] = src_row[p];
            }
        }
        // 变化签名与旧路径同一采样坐标/灰度公式,直接读映射内存。
        let sig_x_offsets: Vec<usize> = (0..FRAME_SIG_W)
            .map(|tx| ((tx as u64 * desc.Width as u64) / FRAME_SIG_W as u64) as usize * 4)
            .collect();
        for ty in 0..FRAME_SIG_H {
            let sy = ((ty as u64 * desc.Height as u64) / FRAME_SIG_H as u64) as usize;
            let row = src.add(sy * pitch);
            let sig_row = ty * FRAME_SIG_W;
            for (tx, &x_off) in sig_x_offsets.iter().enumerate() {
                let p = row.add(x_off);
                let r = *p.add(2) as u32;
                let g = *p.add(1) as u32;
                let b = *p as u32;
                signature[sig_row + tx] = ((r * 77 + g * 150 + b * 29) >> 8) as u8;
            }
        }
        capture.context().Unmap(staging, 0);
    }
    Ok((desc.Width, desc.Height, out_w, out_h, signature))
}

/// 把 WGC 读回的 BGRA 行数据转为 RGBA(alpha 固定 255)。
/// 30fps 视频流每帧要处理 2560×1440≈370 万像素,逐像素标量写法在 opt-level=1 下
/// 单帧就要几十毫秒;这里走 SSSE3 `pshufb` 一次换 4 个像素,其余平台退回逐像素。
fn copy_bgra_to_rgba(
    src: *const u8,
    row_pitch: usize,
    dst: &mut [u8],
    width: usize,
    height: usize,
) {
    let row_bytes = width * 4;
    #[cfg(target_arch = "x86_64")]
    {
        if std::is_x86_feature_detected!("ssse3") {
            unsafe { copy_bgra_to_rgba_ssse3(src, row_pitch, dst, width, height) };
            return;
        }
    }
    unsafe {
        for y in 0..height {
            let src_row = std::slice::from_raw_parts(src.add(y * row_pitch), row_bytes);
            let dst_row = &mut dst[y * row_bytes..(y + 1) * row_bytes];
            for (s, d) in src_row.chunks_exact(4).zip(dst_row.chunks_exact_mut(4)) {
                d[0] = s[2];
                d[1] = s[1];
                d[2] = s[0];
                d[3] = 255;
            }
        }
    }
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "ssse3")]
unsafe fn copy_bgra_to_rgba_ssse3(
    src: *const u8,
    row_pitch: usize,
    dst: &mut [u8],
    width: usize,
    height: usize,
) {
    use std::arch::x86_64::*;
    let row_bytes = width * 4;
    let mask = _mm_setr_epi8(
        2, 1, 0, 3, 6, 5, 4, 7, 10, 9, 8, 11, 14, 13, 12, 15,
    );
    let alpha = _mm_set1_epi32(0xFF00_0000u32 as i32);
    for y in 0..height {
        let src_row = src.add(y * row_pitch);
        let dst_row = dst.as_mut_ptr().add(y * row_bytes);
        let mut x = 0usize;
        while x + 16 <= row_bytes {
            let v = _mm_loadu_si128(src_row.add(x) as *const __m128i);
            let shuffled = _mm_shuffle_epi8(v, mask);
            let out = _mm_or_si128(shuffled, alpha);
            _mm_storeu_si128(dst_row.add(x) as *mut __m128i, out);
            x += 16;
        }
        while x + 4 <= row_bytes {
            *dst_row.add(x) = *src_row.add(x + 2);
            *dst_row.add(x + 1) = *src_row.add(x + 1);
            *dst_row.add(x + 2) = *src_row.add(x);
            *dst_row.add(x + 3) = 255;
            x += 4;
        }
    }
}

fn capture_frame(
    display_index: Option<usize>,
    region: Option<(f64, f64, f64, f64)>,
) -> Result<CapturedFrame, ComputerError> {
    let capture = ScreenCapture::new(display_index).map_err(ComputerError::execution)?;
    let deadline = Instant::now() + Duration::from_millis(1800);
    let mut frame = None;
    let mut first_seen = false;
    while Instant::now() < deadline {
        if let Some(f) = capture.try_next_frame() {
            if first_seen {
                frame = Some(f);
                break;
            }
            // 第一帧偶发全黑/未就绪,丢掉等下一帧。
            first_seen = true;
            drop(f);
        }
        std::thread::sleep(Duration::from_millis(16));
    }
    let frame = frame.ok_or_else(|| ComputerError::execution("WGC 在 1.8 秒内没有采到可用画面"))?;
    let mut scratch = ReadbackScratch::default();
    let (width, height) = read_texture_rgba(&capture, frame.texture(), &mut scratch)?;
    drop(frame);

    let (cx, cy, cw, ch) = match region {
        Some((rx, ry, rw, rh)) => {
            if rx < 0.0 || ry < 0.0 || rw <= 0.0 || rh <= 0.0 {
                return Err(ComputerError::invalid(format!(
                    "region 必须为屏幕内非负坐标且宽高为正,got [{rx}, {ry}, {rw}, {rh}]"
                )));
            }
            let x0 = rx.floor() as u32;
            let y0 = ry.floor() as u32;
            let x1 = (rx + rw).ceil() as u32;
            let y1 = (ry + rh).ceil() as u32;
            if x1 > width || y1 > height {
                return Err(ComputerError::invalid(format!(
                    "region [{rx}, {ry}, {rw}, {rh}] 超出当前屏幕 {width}x{height}"
                )));
            }
            (x0, y0, (x1 - x0).max(1), (y1 - y0).max(1))
        }
        None => (0, 0, width, height),
    };
    let rgba = if cx == 0 && cy == 0 && cw == width && ch == height {
        scratch.rgba
    } else {
        let mut cropped = vec![0u8; (cw as usize) * (ch as usize) * 4];
        for y in 0..ch as usize {
            let src_start = ((cy as usize + y) * width as usize + cx as usize) * 4;
            let dst_start = y * cw as usize * 4;
            cropped[dst_start..dst_start + cw as usize * 4]
                .copy_from_slice(&scratch.rgba[src_start..src_start + cw as usize * 4]);
        }
        cropped
    };
    Ok(CapturedFrame {
        width: cw,
        height: ch,
        rgba,
        source_x: cx,
        source_y: cy,
    })
}

const FRAME_SIG_W: usize = 256;
const FRAME_SIG_H: usize = 160;
const FRAME_TILE: usize = 16;
const FRAME_DIFF_THRESHOLD: u8 = 14;
const FRAME_TILE_CHANGED_PIXELS: u32 = 6;
const FRAME_CACHE_MAX_KEYS: usize = 32;

#[derive(Debug, Clone, PartialEq)]
struct FrameDiff {
    changed: bool,
    changed_ratio: f64,
    dirty: Option<[u32; 4]>,
}

static FRAME_CACHE: OnceLock<Mutex<HashMap<String, Vec<u8>>>> = OnceLock::new();

fn frame_cache() -> &'static Mutex<HashMap<String, Vec<u8>>> {
    FRAME_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 把任意分辨率截图按点采样成 256×160 灰度签名(纯 CPU,无额外分配纹理),
/// 用于变化门控:只有画面变了才把截图交给模型。
fn frame_signature_from_rgba(rgba: &[u8], width: u32, height: u32) -> Vec<u8> {
    if width == 0 || height == 0 || rgba.len() < (width as usize) * (height as usize) * 4 {
        return vec![0u8; FRAME_SIG_W * FRAME_SIG_H];
    }
    let mut sig = vec![0u8; FRAME_SIG_W * FRAME_SIG_H];
    let x_offsets: Vec<usize> = (0..FRAME_SIG_W)
        .map(|tx| ((tx as u64 * width as u64) / FRAME_SIG_W as u64) as usize * 4)
        .collect();
    let row_bytes = width as usize * 4;
    for ty in 0..FRAME_SIG_H {
        let sy = ((ty as u64 * height as u64) / FRAME_SIG_H as u64) as usize;
        let row_base = sy * row_bytes;
        let sig_row = ty * FRAME_SIG_W;
        for (tx, &x_off) in x_offsets.iter().enumerate() {
            let si = row_base + x_off;
            let (r, g, b) = (rgba[si] as u32, rgba[si + 1] as u32, rgba[si + 2] as u32);
            sig[sig_row + tx] = ((r * 77 + g * 150 + b * 29) >> 8) as u8;
        }
    }
    sig
}

/// 比对前后两帧签名:算出变化比例与脏矩形(源图像素坐标),供模型只看变化区域。
fn compare_frame_signatures(
    previous: &[u8],
    current: &[u8],
    source_width: u32,
    source_height: u32,
) -> FrameDiff {
    if previous.len() != FRAME_SIG_W * FRAME_SIG_H || current.len() != FRAME_SIG_W * FRAME_SIG_H {
        return FrameDiff {
            changed: true,
            changed_ratio: 1.0,
            dirty: Some([0, 0, source_width.max(1), source_height.max(1)]),
        };
    }
    let tiles_x = FRAME_SIG_W / FRAME_TILE;
    let tiles_y = FRAME_SIG_H / FRAME_TILE;
    let mut changed_pixels: u64 = 0;
    let mut min_tx = usize::MAX;
    let mut min_ty = usize::MAX;
    let mut max_tx = 0usize;
    let mut max_ty = 0usize;
    for ty in 0..tiles_y {
        for tx in 0..tiles_x {
            let mut tile_changed = 0u32;
            for y in 0..FRAME_TILE {
                for x in 0..FRAME_TILE {
                    let idx = (ty * FRAME_TILE + y) * FRAME_SIG_W + (tx * FRAME_TILE + x);
                    if previous[idx].abs_diff(current[idx]) > FRAME_DIFF_THRESHOLD {
                        tile_changed += 1;
                    }
                }
            }
            if tile_changed >= FRAME_TILE_CHANGED_PIXELS {
                changed_pixels += tile_changed as u64;
                min_tx = min_tx.min(tx);
                min_ty = min_ty.min(ty);
                max_tx = max_tx.max(tx);
                max_ty = max_ty.max(ty);
            }
        }
    }
    if changed_pixels == 0 {
        return FrameDiff {
            changed: false,
            changed_ratio: 0.0,
            dirty: None,
        };
    }
    let to_source_x = |sig_x: usize, round_up: bool| -> u32 {
        let scaled = (sig_x as u64 * source_width as u64) / FRAME_SIG_W as u64;
        if round_up {
            (scaled.max(1) as u32).min(source_width.max(1))
        } else {
            scaled as u32
        }
    };
    let to_source_y = |sig_y: usize, round_up: bool| -> u32 {
        let scaled = (sig_y as u64 * source_height as u64) / FRAME_SIG_H as u64;
        if round_up {
            (scaled.max(1) as u32).min(source_height.max(1))
        } else {
            scaled as u32
        }
    };
    let x0 = to_source_x(min_tx * FRAME_TILE, false);
    let y0 = to_source_y(min_ty * FRAME_TILE, false);
    let x1 = to_source_x((max_tx + 1) * FRAME_TILE, true).max(x0 + 1).min(source_width.max(1));
    let y1 = to_source_y((max_ty + 1) * FRAME_TILE, true).max(y0 + 1).min(source_height.max(1));
    FrameDiff {
        changed: true,
        changed_ratio: changed_pixels as f64 / (FRAME_SIG_W * FRAME_SIG_H) as f64,
        dirty: Some([x0, y0, x1.saturating_sub(x0), y1.saturating_sub(y0)]),
    }
}

fn encode_rgba_png(
    rgba: &[u8],
    width: u32,
    height: u32,
    max_width: Option<u32>,
) -> Result<(String, u32, u32), ComputerError> {
    let img = image::RgbaImage::from_raw(width, height, rgba.to_vec())
        .ok_or_else(|| ComputerError::execution("构造截图图像失败"))?;
    let (out_img, out_w, out_h) = match max_width {
        Some(limit) if width > limit => {
            let new_h = ((height as f64) * (limit as f64) / (width as f64))
                .round()
                .max(1.0) as u32;
            (
                image::imageops::thumbnail(&img, limit, new_h),
                limit,
                new_h,
            )
        }
        _ => (img, width, height),
    };
    let mut buf = std::io::Cursor::new(Vec::new());
    image::DynamicImage::ImageRgba8(out_img)
        .write_to(&mut buf, image::ImageFormat::Png)
        .map_err(|e| ComputerError::execution(format!("编码 PNG 失败: {e}")))?;
    Ok((
        base64::engine::general_purpose::STANDARD.encode(buf.into_inner()),
        out_w,
        out_h,
    ))
}

/// 用户主动截屏(微信式快捷键截屏)的常驻采集池(2027-01-01)。
///
/// 每次截屏临时 `ScreenCapture::new_shared` → `CreateForMonitor` 实测要 0.8~1.9 秒;
/// 这里给每块屏保留一条常驻 WGC 会话与最新一帧纹理,按热键只做读回,不再重建采集项。
struct SnapshotWorker {
    tx: std::sync::mpsc::Sender<SnapshotRequest>,
}

struct SnapshotRequest {
    monitor_name: String,
    width: u32,
    height: u32,
    reply: std::sync::mpsc::SyncSender<Result<(u32, u32, Vec<u8>), String>>,
}

static SNAPSHOT_WORKERS: OnceLock<Mutex<HashMap<usize, SnapshotWorker>>> = OnceLock::new();

fn snapshot_worker_map() -> &'static Mutex<HashMap<usize, SnapshotWorker>> {
    SNAPSHOT_WORKERS.get_or_init(|| Mutex::new(HashMap::new()))
}

struct SnapshotWorkerState {
    capture: Option<ScreenCapture>,
    latest: Option<crate::remote::capture::CapturedFrame>,
    scratch: ReadbackScratch,
}

impl SnapshotWorkerState {
    /// 有就取、只保留最新一帧:常驻会话期间持续排空帧池,避免帧池塞满旧帧导致截到过时画面。
    fn poll_frames(&mut self) {
        let Some(capture) = self.capture.as_ref() else {
            return;
        };
        while let Some(frame) = capture.try_next_frame() {
            self.latest = Some(frame);
        }
    }
}

fn spawn_snapshot_worker(display_index: usize) -> Result<std::sync::mpsc::Sender<SnapshotRequest>, String> {
    let (tx, rx) = std::sync::mpsc::channel::<SnapshotRequest>();
    std::thread::Builder::new()
        .name(format!("shot-snap-{display_index}"))
        .spawn(move || snapshot_worker_loop(display_index, rx))
        .map_err(|error| format!("启动截屏常驻采集线程失败: {error}"))?;
    Ok(tx)
}

fn ensure_snapshot_worker(display_index: usize) -> Result<std::sync::mpsc::Sender<SnapshotRequest>, String> {
    let mut guard = snapshot_worker_map()
        .lock()
        .map_err(|_| "截屏常驻采集池锁异常".to_string())?;
    if let Some(worker) = guard.get(&display_index) {
        return Ok(worker.tx.clone());
    }
    let tx = spawn_snapshot_worker(display_index)?;
    guard.insert(display_index, SnapshotWorker { tx: tx.clone() });
    Ok(tx)
}

/// 应用启动后在后台为每块屏建好常驻采集会话(只建一次,不阻塞主线程)。
pub(crate) fn prewarm_screenshot_capture_async() {
    let _ = std::thread::Builder::new()
        .name("shot-snap-prewarm".to_string())
        .spawn(|| {
            let t = Instant::now();
            let monitors = crate::remote::capture::list_monitors();
            for monitor in &monitors {
                if let Err(error) = ensure_snapshot_worker(monitor.index) {
                    log::warn!(
                        "[screenshot] 截屏常驻采集预热失败(屏 {}): {error}",
                        monitor.index
                    );
                }
            }
            log::info!(
                "[screenshot] 截屏常驻采集预热已派发: {} 块屏, 用时 {}ms",
                monitors.len(),
                t.elapsed().as_millis()
            );
        });
}

fn snapshot_worker_loop(
    display_index: usize,
    rx: std::sync::mpsc::Receiver<SnapshotRequest>,
) {
    let mut state = SnapshotWorkerState {
        capture: None,
        latest: None,
        scratch: ReadbackScratch::default(),
    };
    let t_init = Instant::now();
    match ScreenCapture::new_shared(Some(display_index)) {
        Ok(capture) => {
            // 冻结画面不带系统鼠标指针(与微信截屏一致);旧系统不支持该属性时忽略,不回退失败。
            let _ = capture.set_cursor_capture(false);
            log::info!(
                "[screenshot] 常驻采集会话预热完成: 屏 {display_index}, 用时 {}ms",
                t_init.elapsed().as_millis()
            );
            state.capture = Some(capture);
        }
        Err(error) => {
            log::warn!(
                "[screenshot] 常驻采集会话预热失败: 屏 {display_index}, 用时 {}ms, {error}",
                t_init.elapsed().as_millis()
            );
        }
    }
    loop {
        match rx.recv_timeout(Duration::from_millis(12)) {
            Ok(request) => {
                let SnapshotRequest {
                    monitor_name,
                    width,
                    height,
                    reply,
                } = request;
                let result = serve_snapshot_request(
                    display_index,
                    &mut state,
                    &monitor_name,
                    width,
                    height,
                );
                let _ = reply.send(result);
            }
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {}
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
        }
        state.poll_frames();
    }
}

fn serve_snapshot_request(
    display_index: usize,
    state: &mut SnapshotWorkerState,
    monitor_name: &str,
    expected_width: u32,
    expected_height: u32,
) -> Result<(u32, u32, Vec<u8>), String> {
    let t_start = Instant::now();
    let stale = match state.capture.as_ref() {
        Some(capture) => {
            capture.monitor_name() != monitor_name
                || capture.width() != expected_width
                || capture.height() != expected_height
        }
        None => true,
    };
    let mut rebuilt_ms = 0u128;
    if stale {
        let t_rebuild = Instant::now();
        state.capture = None;
        state.latest = None;
        state.scratch = ReadbackScratch::default();
        let capture = ScreenCapture::new_shared(Some(display_index))?;
        let _ = capture.set_cursor_capture(false);
        state.capture = Some(capture);
        rebuilt_ms = t_rebuild.elapsed().as_millis();
    }
    let deadline = t_start + Duration::from_millis(600);
    let mut fallback: Option<(u32, u32)> = None;
    let mut blank_rounds = 0u32;
    let mut readback_ms = 0u128;
    loop {
        state.poll_frames();
        if let Some(frame) = state.latest.as_ref() {
            let capture = state
                .capture
                .as_ref()
                .ok_or_else(|| "截屏采集会话为空".to_string())?;
            let t_read = Instant::now();
            let dims = read_texture_rgba(capture, frame.texture(), &mut state.scratch)
                .map_err(|error| error.message)?;
            readback_ms += t_read.elapsed().as_millis();
            if !frame_is_blank(&state.scratch.rgba) {
                log::info!(
                    "[screenshot] 采集明细: 常驻会话{}, 读回 {readback_ms}ms, 空帧 {blank_rounds}, 总 {}ms",
                    if rebuilt_ms > 0 {
                        format!("重建 {rebuilt_ms}ms")
                    } else {
                        "复用".to_string()
                    },
                    t_start.elapsed().as_millis()
                );
                return Ok((
                    dims.0,
                    dims.1,
                    std::mem::take(&mut state.scratch.rgba),
                ));
            }
            blank_rounds += 1;
            fallback = Some(dims);
            // 丢弃空白帧,等下一张非空画面(真的黑屏则走兜底返回最后读到的空白帧)。
            state.latest = None;
        }
        if Instant::now() >= deadline {
            break;
        }
        std::thread::sleep(Duration::from_millis(4));
    }
    log::info!(
        "[screenshot] 采集明细(兜底): 常驻会话{}, 读回 {readback_ms}ms, 空帧 {blank_rounds}, 总 {}ms",
        if rebuilt_ms > 0 {
            format!("重建 {rebuilt_ms}ms")
        } else {
            "复用".to_string()
        },
        t_start.elapsed().as_millis()
    );
    match fallback {
        Some((width, height)) => Ok((width, height, std::mem::take(&mut state.scratch.rgba))),
        None => Err("WGC 在 0.6 秒内没有采到可用画面".to_string()),
    }
}

pub(crate) fn capture_monitor_rgba(display_index: usize) -> Result<(u32, u32, Vec<u8>), String> {
    let monitors = crate::remote::capture::list_monitors();
    let monitor = monitors.get(display_index).ok_or_else(|| {
        format!(
            "显示器序号 {display_index} 超出范围，当前只有 {} 台",
            monitors.len()
        )
    })?;
    let monitor_name = monitor.name.clone();
    let width = monitor.width as u32;
    let height = monitor.height as u32;
    let mut tx = ensure_snapshot_worker(display_index)?;
    let (reply_tx, reply_rx) = std::sync::mpsc::sync_channel(1);
    let request = || SnapshotRequest {
        monitor_name: monitor_name.clone(),
        width,
        height,
        reply: reply_tx.clone(),
    };
    if tx.send(request()).is_err() {
        if let Ok(mut guard) = snapshot_worker_map().lock() {
            guard.remove(&display_index);
        }
        tx = ensure_snapshot_worker(display_index)?;
        tx.send(request())
            .map_err(|_| "截屏常驻采集线程不可用".to_string())?;
    }
    match reply_rx.recv_timeout(Duration::from_millis(5000)) {
        Ok(result) => result,
        Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
            if let Ok(mut guard) = snapshot_worker_map().lock() {
                guard.remove(&display_index);
            }
            Err("截屏常驻采集线程响应超时".to_string())
        }
        Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
            if let Ok(mut guard) = snapshot_worker_map().lock() {
                guard.remove(&display_index);
            }
            Err("截屏常驻采集线程已断开".to_string())
        }
    }
}

/// 抽样判断一整帧是否全黑/全透明(未就绪帧的典型特征)。
fn frame_is_blank(rgba: &[u8]) -> bool {
    if rgba.is_empty() {
        return true;
    }
    let total = rgba.len() / 4;
    let step = (total / 4096).max(1);
    for i in (0..total).step_by(step) {
        let px = &rgba[i * 4..i * 4 + 4];
        if px[3] != 0 && (px[0] > 8 || px[1] > 8 || px[2] > 8) {
            return false;
        }
    }
    true
}

/// 把整屏 RGBA 冻结帧编码为裸 base64 PNG(供截屏覆盖层页面首帧显示)。
///
/// 冻结帧只在按热键那一刻编码一次、且只在本机回传给覆盖层页面吃一次,优先速度而不是体积:
/// 用快速压缩 + 固定 Sub 滤波(默认 Adaptive 要逐行试多种滤波器挑最优,整屏要慢好几倍)。
/// 体积大一些没关系,只是本机进程间传一次。
pub(crate) fn encode_monitor_png_base64(
    rgba: &[u8],
    width: u32,
    height: u32,
) -> Result<String, String> {
    let mut buf = Vec::new();
    let encoder = image::codecs::png::PngEncoder::new_with_quality(
        &mut buf,
        image::codecs::png::CompressionType::Fast,
        image::codecs::png::FilterType::Sub,
    );
    image::ImageEncoder::write_image(encoder, rgba, width, height, image::ColorType::Rgba8)
        .map_err(|error| format!("编码 PNG 失败: {error}"))?;
    Ok(base64::engine::general_purpose::STANDARD.encode(&buf))
}

/// 30fps 视频流帧编码:与 PNG 同一缩图逻辑,改用 JPEG(指定质量,默认 60)压到同尺寸
/// PNG 的约 1/5~1/10,让连续视频流按 30 帧/秒上送时带宽不成为瓶颈。返回裸 base64
/// (不带 data URL 前缀),由消费方按 `mime` 字段拼前缀。
fn encode_rgba_jpeg(
    rgba: &[u8],
    width: u32,
    height: u32,
    max_width: Option<u32>,
    quality: u8,
) -> Result<(String, u32, u32), ComputerError> {
    let (out_w, out_h) = match max_width {
        Some(limit) if width > limit => {
            let new_h = ((height as f64) * (limit as f64) / (width as f64))
                .round()
                .max(1.0) as u32;
            (limit, new_h)
        }
        _ => (width, height),
    };
    let expected = width as usize * height as usize * 4;
    if rgba.len() < expected || out_w == 0 || out_h == 0 {
        return Err(ComputerError::execution("构造截图图像失败"));
    }
    let mut rgb = vec![0u8; out_w as usize * out_h as usize * 3];
    if out_w == width && out_h == height {
        for (s, d) in rgba[..expected].chunks_exact(4).zip(rgb.chunks_exact_mut(3)) {
            d[0] = s[0];
            d[1] = s[1];
            d[2] = s[2];
        }
    } else {
        // 直接在 RGBA 读回缓冲上点采样写进 RGB(最近邻):源屏 2560 宽缩到 800 宽时
        // 已经过 4 倍抽点,再叠 2×2 平均在 opt-level=1 的本包下实测每帧要十几毫秒;
        // 采样坐标表提到循环外,内层只做一次查表 + 3 字节拷贝,30fps 才跑得动。
        let src_w = width as usize;
        let src_h = height as usize;
        let dst_w = out_w as usize;
        let dst_h = out_h as usize;
        let row_bytes = src_w * 4;
        let x_offsets: Vec<usize> = (0..dst_w)
            .map(|ox| (ox * src_w / dst_w).min(src_w - 1) * 4)
            .collect();
        for oy in 0..dst_h {
            let sy = (oy * src_h / dst_h).min(src_h - 1);
            let src_row = &rgba[sy * row_bytes..(sy + 1) * row_bytes];
            let dst_row = &mut rgb[oy * dst_w * 3..(oy + 1) * dst_w * 3];
            for (ox, &p) in x_offsets.iter().enumerate() {
                let di = ox * 3;
                dst_row[di] = src_row[p];
                dst_row[di + 1] = src_row[p + 1];
                dst_row[di + 2] = src_row[p + 2];
            }
        }
    }
    let img = image::RgbImage::from_raw(out_w, out_h, rgb)
        .ok_or_else(|| ComputerError::execution("构造截图图像失败"))?;
    let mut buf = Vec::new();
    let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, quality);
    encoder
        .encode_image(&img)
        .map_err(|e| ComputerError::execution(format!("编码 JPEG 失败: {e}")))?;
    Ok((
        base64::engine::general_purpose::STANDARD.encode(buf),
        out_w,
        out_h,
    ))
}

/// 30fps 视频流:对已预降采样的 RGB 缓冲直接 JPEG 编码,不再二次缩放。
fn encode_rgb_jpeg(
    rgb: &[u8],
    width: u32,
    height: u32,
    quality: u8,
) -> Result<(String, u32, u32), ComputerError> {
    let expected = width as usize * height as usize * 3;
    if rgb.len() < expected || width == 0 || height == 0 {
        return Err(ComputerError::execution("构造截图图像失败"));
    }
    let img = image::RgbImage::from_raw(width, height, rgb[..expected].to_vec())
        .ok_or_else(|| ComputerError::execution("构造截图图像失败"))?;
    let mut buf = Vec::new();
    let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, quality);
    encoder
        .encode_image(&img)
        .map_err(|e| ComputerError::execution(format!("编码 JPEG 失败: {e}")))?;
    Ok((
        base64::engine::general_purpose::STANDARD.encode(buf),
        width,
        height,
    ))
}

fn encode_frame_png(
    frame: &CapturedFrame,
    max_width: Option<u32>,
) -> Result<(String, u32, u32), ComputerError> {
    encode_rgba_png(&frame.rgba, frame.width, frame.height, max_width)
}

/// 把截屏结果所需的显示器布局/DPI/坐标原点元数据放进回执,让模型能把截图内像素
/// 准确映射到虚拟桌面点击坐标,或在混合 DPI 多屏间选择正确显示器。
fn screenshot_meta(
    display: &MonitorDescriptor,
    monitors: &[MonitorDescriptor],
    frame: &CapturedFrame,
) -> Value {
    json!({
        "display": display,
        "displayIndex": display.index,
        "origin": {
            "x": display.x + frame.source_x as i32,
            "y": display.y + frame.source_y as i32,
        },
        "coordinateSpace": "virtual-desktop-physical-pixels",
        "displays": monitors,
    })
}

fn attach_meta(mut value: Value, meta: &Value) -> Value {
    if let (Some(obj), Some(meta_obj)) = (value.as_object_mut(), meta.as_object()) {
        for (key, item) in meta_obj {
            obj.insert(key.clone(), item.clone());
        }
    }
    value
}

fn capture_screenshot_value(
    display_index: Option<usize>,
    region: Option<(f64, f64, f64, f64)>,
    changed_only: bool,
    max_width: Option<u32>,
) -> Result<Value, ComputerError> {
    let monitors = crate::remote::capture::list_monitors();
    let foreground = display_index.is_none().then(foreground_window_rect).flatten();
    let (display, source) = select_screenshot_display(&monitors, display_index, foreground)?;
    // 显式传实际选中的显示器序号,确保截屏与回执里的 display 元数据是同一台显示器。
    let frame = capture_frame(Some(display.index), region)?;
    let mut meta = screenshot_meta(&display, &monitors, &frame);
    if let Some(obj) = meta.as_object_mut() {
        obj.insert(
            "displaySelection".to_string(),
            Value::String(source.as_str().to_string()),
        );
    }
    if !changed_only {
        let (png, w, h) = encode_frame_png(&frame, max_width)?;
        let value = if max_width.is_some() {
            json!({ "screenshot": png, "width": w, "height": h })
        } else {
            json!({ "screenshot": png })
        };
        return Ok(attach_meta(value, &meta));
    }
    let signature = frame_signature_from_rgba(&frame.rgba, frame.width, frame.height);
    let frame_key = screenshot_frame_key(display.index, region, max_width);
    let diff = {
        let mut cache = frame_cache().lock().unwrap_or_else(|e| e.into_inner());
        let diff = match cache.get(&frame_key) {
            Some(prev) => {
                compare_frame_signatures(prev, &signature, frame.width, frame.height)
            }
            None => FrameDiff {
                changed: true,
                changed_ratio: 1.0,
                dirty: Some([0, 0, frame.width, frame.height]),
            },
        };
        if cache.len() >= FRAME_CACHE_MAX_KEYS && !cache.contains_key(&frame_key) {
            cache.clear();
        }
        cache.insert(frame_key.clone(), signature);
        diff
    };
    if !diff.changed {
        let value = json!({
            "screenshot": Value::Null,
            "changed": false,
            "changedRatio": 0.0,
            "width": frame.width,
            "height": frame.height,
            "frameKey": frame_key,
            "note": "画面没有变化，无需重复查看",
        });
        return Ok(attach_meta(value, &meta));
    }
    let (png, w, h) = encode_frame_png(&frame, max_width)?;
    let value = json!({
        "screenshot": png,
        "changed": true,
        "changedRatio": diff.changed_ratio,
        "dirtyRegion": diff.dirty,
        "width": w,
        "height": h,
        "frameKey": frame_key,
    });
    Ok(attach_meta(value, &meta))
}

const WATCH_STREAM_MAX_WIDTH: u32 = 960;
/// 变化画面发布上限:单屏最高 5 帧/秒;签名采样仍按原生线程 10 帧/秒运行。
const WATCH_STREAM_PUBLISH_INTERVAL_MS: u64 = 200;
/// 30fps 连续视频流模式:签名采样与变化画面发布都按 30 帧/秒(33ms 一拍)。
const WATCH_VIDEO_INTERVAL_MS: u64 = 30;
/// 视频流帧宽度上限 800 像素(2560 宽源屏 3.2 倍抽点),比 960 宽 JPEG 再省约 4ms/帧,
/// 给 30fps 节拍留出调度余量,又足够模型看清界面文字与控件。
const WATCH_VIDEO_MAX_WIDTH: u32 = 800;
/// 视频流 JPEG 质量:画面理解用途 60 已足够清晰,体积约为 PNG 的十分之一。
const WATCH_VIDEO_JPEG_QUALITY: u8 = 60;
/// 看屏 H.264 硬件编码每屏码率(800 宽 30 帧/秒,屏幕文字清晰且远省于逐帧 JPEG)。
const WATCH_VIDEO_H264_BITRATE_BPS: u32 = 2_000_000;
/// 每 30 帧(约 1 秒)强制一个带 SPS/PPS 的 IDR 关键帧,接收端中途接入可立即可解码。
const WATCH_VIDEO_H264_KEYFRAME_INTERVAL: u64 = 30;
/// 单次采样最多排空的 WGC 帧数,避免高刷新画面下无限追旧帧。
const WATCH_STREAM_MAX_DRAIN_FRAMES: u32 = 8;

/// 原生持续帧流单次采样结果:未变化/被发布节流时 `value` 为 Null,不编码 PNG。
pub(crate) struct WatchStreamFrame {
    pub(crate) value: Value,
    pub(crate) changed: bool,
    pub(crate) has_image: bool,
    pub(crate) drained_frames: u32,
}

/// 单块屏的持久 WGC 采集流:一条 WGC 会话贯穿整个显式后台看屏周期,逐帧排空帧池、
/// 复用同一读回缓冲、256×160 签名变化检测与 960 宽 PNG 编码;高速画面最多每 200ms
/// 发布一帧变化图,避免逐帧编码放大 CPU/带宽。
pub(crate) struct WatchCaptureStream {
    capture: ScreenCapture,
    display_index: usize,
    scratch: ReadbackScratch,
    previous_signature: Option<Vec<u8>>,
    frame_key: String,
    last_publish: Option<Instant>,
    /// 变化帧发布最小间隔;变化帧流 200ms,30fps 视频流 30ms。
    publish_interval_ms: u64,
    /// 是否为 30fps 连续视频流模式(帧用 JPEG 编码并带 `mime` 字段)。
    video: bool,
    /// 视频流硬件 H.264 编码器(复用远程控制同一套 NVENC + D3D11 管线)。
    /// 初始化失败时为 None,自动回落原有逐帧 JPEG 路径,保证无 NVIDIA 显卡也能看屏。
    video_encoder: Option<crate::remote::encoder::H264TextureEncoder>,
    video_frame_index: u64,
}

impl WatchCaptureStream {
    pub(crate) fn open(display_index: usize) -> Result<Self, ComputerError> {
        if !crate::computer_control_enabled() {
            return Err(ComputerError::new(
                "COMPUTER_CONTROL_REQUIRED",
                "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」",
            ));
        }
        if let Some(reason) = crate::desktop_privacy::active_shield_reason() {
            return Err(ComputerError::new("PRIVACY_SHIELDED", reason));
        }
        let capture = ScreenCapture::new(Some(display_index)).map_err(ComputerError::execution)?;
        Ok(Self {
            capture,
            display_index,
            scratch: ReadbackScratch::default(),
            previous_signature: None,
            frame_key: screenshot_frame_key(display_index, None, Some(WATCH_STREAM_MAX_WIDTH)),
            last_publish: None,
            publish_interval_ms: WATCH_STREAM_PUBLISH_INTERVAL_MS,
            video: false,
            video_encoder: None,
            video_frame_index: 0,
        })
    }

    /// 30fps 连续视频流模式:复用同一条持久 WGC 会话、隐私屏蔽与变化检测,
    /// 优先走 NVENC 硬件 H.264 编码(WGC 纹理直接进 GPU 缩放/转 NV12/编码,零 CPU 回读),
    /// 硬件编码不可用时自动回落逐帧 JPEG,行为与旧版一致。
    pub(crate) fn open_video(display_index: usize) -> Result<Self, ComputerError> {
        let mut stream = Self::open(display_index)?;
        stream.video = true;
        stream.publish_interval_ms = WATCH_VIDEO_INTERVAL_MS;
        let src_w = stream.capture.width();
        let src_h = stream.capture.height();
        let out_w = src_w.min(WATCH_VIDEO_MAX_WIDTH) & !1;
        let out_h = (((src_h as f64) * (out_w as f64) / (src_w as f64)).round() as u32)
            .max(2)
            & !1;
        match crate::remote::encoder::H264TextureEncoder::new(
            stream.capture.device(),
            stream.capture.context(),
            src_w,
            src_h,
            out_w.max(2),
            out_h.max(2),
            WATCH_VIDEO_H264_BITRATE_BPS,
            30,
        ) {
            Ok(encoder) => stream.video_encoder = Some(encoder),
            Err(error) => {
                log::warn!("[watch-video] NVENC 硬件编码初始化失败,回落逐帧 JPEG: {error}");
            }
        }
        Ok(stream)
    }

    /// 排空 WGC 帧池只处理最新一帧;返回 None 表示这一拍 WGC 尚未送出帧。
    pub(crate) fn poll_latest(&mut self) -> Result<Option<WatchStreamFrame>, ComputerError> {
        let poll_started = Instant::now();
        if !crate::computer_control_enabled() {
            return Err(ComputerError::new(
                "COMPUTER_CONTROL_REQUIRED",
                "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」",
            ));
        }
        // 视频模式每帧都走非阻塞隐私判定(前台应用/标题立即判定 + 密码框焦点读后台巡查缓存),
        // 避免每帧初始化 UI Automation 跨进程查询拖慢或偶发卡住 30fps 采集;变化帧/按需路径仍实时全量判定。
        let privacy_reason = if self.video {
            crate::desktop_privacy::video_shield_reason()
        } else {
            crate::desktop_privacy::active_shield_reason()
        };
        if let Some(reason) = privacy_reason {
            return Err(ComputerError::new("PRIVACY_SHIELDED", reason));
        }
        let mut latest = None;
        let mut drained = 0u32;
        while drained < WATCH_STREAM_MAX_DRAIN_FRAMES {
            match self.capture.try_next_frame() {
                Some(frame) => {
                    latest = Some(frame);
                    drained += 1;
                }
                None => break,
            }
        }
        let Some(frame) = latest else {
            return Ok(None);
        };
        if self.video {
            if let Some(encoder) = self.video_encoder.as_mut() {
                let force_keyframe = self.video_frame_index > 0
                    && self.video_frame_index % WATCH_VIDEO_H264_KEYFRAME_INTERVAL == 0;
                let encoded = encoder.encode_texture(frame.texture(), force_keyframe);
                let dims = encoder.dimensions();
                match encoded {
                    Ok(Some((packet, keyframe))) => {
                        drop(frame);
                        let (out_w, out_h) = dims;
                        self.video_frame_index += 1;
                        let payload =
                            base64::engine::general_purpose::STANDARD.encode(packet);
                        let value = json!({
                            "screenshot": payload,
                            "mime": "video/h264",
                            "codec": "h264",
                            "keyframe": keyframe,
                            "changed": true,
                            "changedRatio": 1.0,
                            "dirtyRegion": [0, 0, out_w, out_h],
                            "width": out_w,
                            "height": out_h,
                            "displayIndex": self.display_index,
                            "frameKey": self.frame_key,
                        });
                        self.last_publish = Some(poll_started);
                        return Ok(Some(WatchStreamFrame {
                            value,
                            changed: true,
                            has_image: true,
                            drained_frames: drained,
                        }));
                    }
                    Ok(None) => {
                        return Ok(Some(WatchStreamFrame {
                            value: Value::Null,
                            changed: false,
                            has_image: false,
                            drained_frames: drained,
                        }));
                    }
                    Err(error) => {
                        log::warn!(
                            "[watch-video] NVENC 硬件编码帧失败,回落逐帧 JPEG: {error}"
                        );
                        self.video_encoder = None;
                        // 当前帧保留下来,继续走本函数下半段的 CPU JPEG 编码路径。
                    }
                }
            }
        }
        let (width, height, signature, video_dims) = if self.video {
            let (src_w, src_h, out_w, out_h, signature) = read_video_frame_sampled(
                &self.capture,
                frame.texture(),
                &mut self.scratch,
                WATCH_VIDEO_MAX_WIDTH,
            )?;
            drop(frame);
            (src_w, src_h, signature, Some((out_w, out_h)))
        } else {
            let (src_w, src_h) =
                read_texture_rgba(&self.capture, frame.texture(), &mut self.scratch)?;
            drop(frame);
            let signature = frame_signature_from_rgba(&self.scratch.rgba, src_w, src_h);
            (src_w, src_h, signature, None)
        };
        // 持久会话首帧偶发全黑/未就绪:不发布也不写入变化基线,等下一帧有效画面。
        if self.previous_signature.is_none() && signature.iter().all(|byte| *byte <= 2) {
            return Ok(Some(WatchStreamFrame {
                value: Value::Null,
                changed: false,
                has_image: false,
                drained_frames: drained,
            }));
        }
        let diff = match &self.previous_signature {
            Some(previous) => compare_frame_signatures(previous, &signature, width, height),
            None => FrameDiff {
                changed: true,
                changed_ratio: 1.0,
                dirty: Some([0, 0, width, height]),
            },
        };
        // 30fps 视频流不按签名去重/节流:WGC 只在桌面内容变化时送出帧(静态屏实测每拍都
        // 拿不到新帧),能排到帧就代表是新画面;逐屏采集线程已按 30ms 节拍驱动,再按 256×160
        // 粗签名去重会把局部小窗变化(高 DPI 下约 3% 屏面积)或临界采样误判为"没变"而丢帧。
        // 变化帧流(非 video)保持原有去重与 200ms 节流行为不变。
        if !self.video && !diff.changed {
            return Ok(Some(WatchStreamFrame {
                value: Value::Null,
                changed: false,
                has_image: false,
                drained_frames: drained,
            }));
        }
        let publish_due = self.video
            || self
                .last_publish
                .map(|last| {
                    // 留 2ms 边界容差:采样起点比 poll_latest 略早,严格 >=33ms 会把下一拍
                    // 刚好 32.99ms 的合法采样误判为节流未到,帧率直接腰斩。
                    last.elapsed()
                        >= Duration::from_millis(self.publish_interval_ms.saturating_sub(2))
                })
                .unwrap_or(true);
        if !publish_due {
            // 节流期间保留旧签名基线,下一拍仍会与旧基线比较,避免漏掉尚未发布的新画面。
            return Ok(Some(WatchStreamFrame {
                value: Value::Null,
                changed: false,
                has_image: false,
                drained_frames: drained,
            }));
        }
        let (payload, out_w, out_h, mime) = if self.video {
            let (out_w, out_h) = video_dims.unwrap_or((width, height));
            let (jpeg, w, h) = encode_rgb_jpeg(
                &self.scratch.video_rgb,
                out_w,
                out_h,
                WATCH_VIDEO_JPEG_QUALITY,
            )?;
            (jpeg, w, h, "image/jpeg")
        } else {
            let (png, w, h) =
                encode_rgba_png(&self.scratch.rgba, width, height, Some(WATCH_STREAM_MAX_WIDTH))?;
            (png, w, h, "image/png")
        };
        let value = json!({
            "screenshot": payload,
            "mime": mime,
            "changed": true,
            "changedRatio": diff.changed_ratio,
            "dirtyRegion": diff.dirty,
            "width": out_w,
            "height": out_h,
            "displayIndex": self.display_index,
            "frameKey": self.frame_key,
        });
        self.previous_signature = Some(signature);
        // 以本次采样起点作为发布节拍基准:编码本身有耗时,若用编码结束时刻,
        // 下一拍会因"距上次发布不足 33ms"被误判跳过,30fps 会掉成约 10fps。
        self.last_publish = Some(poll_started);
        Ok(Some(WatchStreamFrame {
            value,
            changed: true,
            has_image: true,
            drained_frames: drained,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 动作清单与页面桥一致() {
        assert_eq!(COMPUTER_ACTIONS.len(), 10);
        for name in [
            "screenshot_screen",
            "mouse_move",
            "mouse_click",
            "keyboard_type",
            "mouse_scroll",
            "keyboard_press",
            "keyboard_hotkey",
            "active_window",
            "clipboard_get",
            "clipboard_set",
        ] {
            assert!(COMPUTER_ACTIONS.contains(&name), "缺动作 {name}");
        }
    }

    #[test]
    fn 上报动作清单覆盖桌面快捷动作() {
        let actions = reported_actions_when(true);
        for name in [
            "launch_app",
            "activate_window",
            "click_index",
            "click_label",
            "hover_label",
            "move_window",
        ] {
            assert!(actions.contains(&name), "上报清单缺快捷动作 {name}");
        }
        assert!(reported_actions_when(false).is_empty());
    }

    #[test]
    fn 敏感文本识别_中英文都拦() {
        assert!(is_sensitive_text("请帮我删除这个文件"));
        assert!(is_sensitive_text("confirm payment now"));
        assert!(is_sensitive_text("输入密码: abc123"));
        assert!(is_sensitive_text("send it to bob"));
        assert!(!is_sensitive_text("你好,帮我看看今天天气"));
        assert!(!is_sensitive_text("hello world, summarize this page"));
    }

    #[test]
    fn 危险组合键识别() {
        let k = |arr: &[&str]| normalize_keys(arr.iter().map(|s| s.to_string()).collect());
        assert!(is_dangerous_combo(&k(&["Win", "L"])));
        assert!(is_dangerous_combo(&k(&["Alt", "F4"])));
        assert!(is_dangerous_combo(&k(&["Ctrl", "Shift", "Esc"])));
        assert!(is_dangerous_combo(&k(&["Delete"])));
        assert!(!is_dangerous_combo(&k(&["Ctrl", "C"])));
        assert!(!is_dangerous_combo(&k(&["Enter"])));
    }

    #[test]
    fn 键名解析覆盖常用键与符号() {
        assert_eq!(parse_vk("Enter").unwrap(), (0x0D, false));
        assert_eq!(parse_vk("esc").unwrap(), (0x1B, false));
        assert_eq!(parse_vk("a").unwrap(), (0x41, false));
        assert_eq!(parse_vk("F12").unwrap(), (0x7B, false));
        assert_eq!(parse_vk("Delete").unwrap(), (0x2E, true));
        assert_eq!(parse_vk("PageUp").unwrap(), (0x21, true));
        assert_eq!(parse_vk("PageDown").unwrap(), (0x22, true));
        assert_eq!(parse_vk("Home").unwrap(), (0x24, true));
        assert_eq!(parse_vk("End").unwrap(), (0x23, true));
        assert_eq!(parse_vk("F5").unwrap(), (0x74, false));
        assert_eq!(parse_vk("F11").unwrap(), (0x7A, false));
        assert_eq!(parse_vk("=").unwrap(), (0xBB, false));
        assert_eq!(parse_vk("-").unwrap(), (0xBD, false));
        assert_eq!(parse_vk("0").unwrap(), (0x30, false));
        assert_eq!(parse_vk("MediaPlayPause").unwrap(), (0xB3, true));
        assert_eq!(parse_vk("MediaNextTrack").unwrap(), (0xB0, true));
        assert_eq!(parse_vk("MediaPrevTrack").unwrap(), (0xB1, true));
        assert_eq!(parse_vk("VolumeMute").unwrap(), (0xAD, true));
        assert_eq!(parse_vk("VolumeUp").unwrap(), (0xAF, true));
        assert_eq!(parse_vk("VolumeDown").unwrap(), (0xAE, true));
        assert_eq!(parse_vk("Up").unwrap(), (0x26, true));
        assert_eq!(parse_vk("Down").unwrap(), (0x28, true));
        assert_eq!(parse_vk("Left").unwrap(), (0x25, true));
        assert_eq!(parse_vk("Right").unwrap(), (0x27, true));
        assert!(parse_vk("NotAKey").is_err());
    }

    #[test]
    fn 组合键拆分兼容单字符串() {
        let keys = normalize_keys(vec!["Ctrl+Shift+A".to_string()]);
        assert_eq!(keys, vec!["Ctrl", "Shift", "A"]);
    }

    #[test]
    fn 滚轮一格换算为一百二十并支持横向() {
        assert_eq!(wheel_delta(1), 120);
        assert_eq!(wheel_delta(-3), (-360i32) as u32);
        let desc = describe_action("mouse_scroll", &json!({ "deltaY": 3, "deltaX": -2 }));
        assert!(desc.contains("竖向 3 格"));
        assert!(desc.contains("横向 -2 格"));
    }

    #[test]
    fn 动作描述不泄露超长文本() {
        let params = json!({ "text": "a".repeat(200) });
        let desc = describe_action("keyboard_type", &params);
        assert!(desc.chars().count() < 110);
        assert!(desc.contains('…'));
    }

    #[test]
    fn 动作描述给协作条显示人话() {
        assert_eq!(describe_action("screenshot_screen", &json!({})), "截取屏幕");
        assert_eq!(
            describe_action("mouse_click", &json!({ "x": 935, "y": 479 })),
            "在 (935, 479) 左键 点击"
        );
        assert!(describe_action(
            "mouse_click",
            &json!({ "x": 10, "y": 20, "button": "right", "count": 2 })
        )
        .contains("右键 点击 2 次"));
        assert_eq!(
            describe_action("mouse_move", &json!({ "x": 12, "y": -8, "absolute": false })),
            "相对移动鼠标 (12, -8)"
        );
        assert_eq!(
            timeline_target("mouse_move", &json!({ "x": 12, "y": -8, "absolute": false })).as_deref(),
            Some("相对移动 (12, -8)")
        );
        assert_eq!(
            describe_action("mouse_move", &json!({ "x": 12, "y": 8 })),
            "移动鼠标到 (12, 8)"
        );
    }

    #[test]
    fn 状态包含最近动作与待确认字段() {
        let st = status_json();
        assert!(st.get("lastAction").and_then(Value::as_str).is_some());
        assert!(st.get("pendingAction").and_then(Value::as_str).is_some());
        assert!(st.get("lastOutcome").and_then(Value::as_str).is_some());
        assert!(st.get("lastReason").and_then(Value::as_str).is_some());
        assert_eq!(st["pendingAction"], "");
    }

    #[test]
    fn 拒绝与失败分类给协作条显示() {
        assert_eq!(outcome_for_error("USER_DECLINED"), "declined");
        assert_eq!(outcome_for_error("GUIDE_ONLY"), "blocked");
        assert_eq!(outcome_for_error("DRY_RUN"), "blocked");
        assert_eq!(outcome_for_error("EXECUTION_FAILED"), "failed");
        assert_eq!(outcome_for_error("USER_TAKEOVER"), "failed");
    }

    #[test]
    fn 失败原因说人话不泄露内部细节() {
        assert_eq!(failure_reason("USER_TAKEOVER"), "你已接管或急停了电脑，我先停下");
        assert!(failure_reason("EXECUTION_FAILED").contains("可以让我再试一次"));
        assert!(failure_reason("SOME_INTERNAL_PANIC").contains("系统没执行成功"));
    }

    #[test]
    fn 时间线目标摘要不记录输入与剪贴板原文() {
        assert_eq!(timeline_target("keyboard_type", &json!({"text": "超级机密"})), None);
        assert_eq!(timeline_target("clipboard_set", &json!({"text": "超级机密"})), None);
        assert_eq!(
            timeline_target("mouse_click", &json!({"x": 935.2, "y": 479.6, "button": "right", "count": 2})).as_deref(),
            Some("坐标 (935, 480) 右键 2 次")
        );
        assert_eq!(
            timeline_target("mouse_scroll", &json!({"deltaY": -3, "deltaX": 0})).as_deref(),
            Some("竖向 -3 格")
        );
        assert_eq!(
            timeline_target("mouse_scroll", &json!({"deltaY": 1, "deltaX": 2})).as_deref(),
            Some("竖向 1 格 横向 2 格")
        );
        assert_eq!(
            timeline_target("screenshot_screen", &json!({})).as_deref(),
            Some("前台窗口屏幕")
        );
        assert_eq!(timeline_target("screenshot_screen", &json!({"displayIndex": 1})).as_deref(), Some("屏幕 2"));
        assert_eq!(
            timeline_target("keyboard_hotkey", &json!({"keys": ["Ctrl", "Shift", "A"]})).as_deref(),
            Some("组合键 Ctrl+Shift+A")
        );
    }

    #[test]
    fn 确认框取消原因区分点否与超时() {
        assert_eq!(
            confirm_cancel_reason(ConfirmAnswer::Declined),
            "你在本机确认框点了“否”"
        );
        assert_eq!(
            confirm_cancel_reason(ConfirmAnswer::TimedOut),
            "确认框 20 秒没人操作，已自动取消"
        );
        assert_eq!(confirm_cancel_reason(ConfirmAnswer::Approved), "");
        assert_eq!(confirm_outcome(ConfirmAnswer::Declined), "declined");
        assert_eq!(confirm_outcome(ConfirmAnswer::TimedOut), "timed_out");
    }

    #[test]
    fn 待确认倒计时按剩余毫秒向上取整() {
        assert_eq!(pending_seconds_left(20_000, 0), 20);
        assert_eq!(pending_seconds_left(20_000, 1_000), 19);
        assert_eq!(pending_seconds_left(20_000, 19_001), 1);
        assert_eq!(pending_seconds_left(20_000, 20_000), 0);
        assert_eq!(pending_seconds_left(20_000, 21_000), 0);
    }

    #[test]
    fn 窗口标签优先标题并按二十四字截断() {
        assert_eq!(focus_label_from("记事本", "notepad"), "记事本");
        assert_eq!(focus_label_from("  ", "notepad"), "notepad");
        assert_eq!(focus_label_from("a\n b\tc", "x"), "a b c");
        let long = "一二三四五六七八九十一二三四五六七八九十一二三四五六";
        let short = focus_label_from(long, "");
        assert_eq!(short.chars().count(), 25);
        assert!(short.ends_with('…'));
    }

    #[test]
    fn 动作开始前先显示当前动作并清掉上一笔结果() {
        if let Ok(mut st) = state().lock() {
            st.last_action = "旧动作".to_string();
            st.last_outcome = "failed".to_string();
            st.last_reason = "旧原因".to_string();
            st.last_activity_ms = 0;
        }
        mark_action_running("在 (12, 34) 左键 点击");
        let st = status_json();
        assert_eq!(st["lastAction"], "在 (12, 34) 左键 点击");
        assert_eq!(st["lastOutcome"], "");
        assert_eq!(st["lastReason"], "");
        assert!(st.get("pendingSecondsLeft").and_then(Value::as_u64).is_some());
        assert_eq!(st["pendingSecondsLeft"], 0);
        assert_eq!(st["active"], true);
        assert_eq!(st["inFlight"], true);
        record_action_state("在 (12, 34) 左键 点击", "ok", "");
        let done = status_json();
        assert_eq!(done["lastOutcome"], "ok");
        assert_eq!(done["inFlight"], false);
        if let Ok(mut st) = state().lock() {
            st.last_action.clear();
            st.last_outcome.clear();
            st.last_reason.clear();
            st.last_activity_ms = 0;
            st.in_flight = false;
            st.focus_window.clear();
        }
    }

    #[test]
    fn 只读动作判定() {
        assert!(is_read_only("screenshot_screen"));
        assert!(is_read_only("active_window"));
        assert!(is_read_only("clipboard_get"));
        assert!(!is_read_only("mouse_click"));
        assert!(!is_read_only("clipboard_set"));
    }

    #[test]
    fn 会话动作清单独立于网页十动作且摘要准确() {
        assert_eq!(DESKTOP_SESSION_ACTIONS.len(), 5);
        for action in DESKTOP_SESSION_ACTIONS {
            assert!(!COMPUTER_ACTIONS.contains(action));
            assert!(!is_read_only(action));
        }
        let st = status_json();
        assert_eq!(st["actions"].as_array().map(Vec::len), Some(10));
        assert_eq!(st["sessionActions"].as_array().map(Vec::len), Some(5));
        assert_eq!(
            annotation_summary(&json!({"kind":"arrow","label":"下一步点这里"})),
            "在屏幕上画箭头：下一步点这里"
        );
        assert_eq!(
            annotation_summary(&json!({"kind":"box"})),
            "在屏幕上画框标出目标"
        );
        assert_eq!(
            annotation_summary(&json!({"kind":"freehand","label":"沿这里"})),
            "在屏幕上画自由曲线标记：沿这里"
        );
    }

    #[test]
    fn 帧门控_画面不变判绿_局部变动算出脏矩形() {
        let mut black = vec![0u8; 256 * 160 * 4];
        for px in black.chunks_exact_mut(4) {
            px[3] = 255;
        }
        let sig_a = frame_signature_from_rgba(&black, 256, 160);
        let sig_b = frame_signature_from_rgba(&black, 256, 160);
        let same = compare_frame_signatures(&sig_a, &sig_b, 256, 160);
        assert!(!same.changed);
        assert_eq!(same.changed_ratio, 0.0);
        assert!(same.dirty.is_none());

        let mut white = black.clone();
        for y in 16..48 {
            for x in 32..64 {
                let i = (y * 256 + x) * 4;
                white[i] = 255;
                white[i + 1] = 255;
                white[i + 2] = 255;
            }
        }
        let sig_c = frame_signature_from_rgba(&white, 256, 160);
        let diff = compare_frame_signatures(&sig_a, &sig_c, 256, 160);
        assert!(diff.changed);
        assert!((diff.changed_ratio - 0.025).abs() < 0.001, "ratio={}", diff.changed_ratio);
        assert_eq!(diff.dirty, Some([32, 16, 32, 32]));
    }

    #[test]
    fn 帧门控_降采样输出按最大宽度等比缩小() {
        let mut rgba = vec![0u8; 400 * 200 * 4];
        for px in rgba.chunks_exact_mut(4) {
            px[3] = 255;
        }
        let frame = CapturedFrame {
            width: 400,
            height: 200,
            rgba,
            source_x: 0,
            source_y: 0,
        };
        let (b64, w, h) = encode_frame_png(&frame, Some(200)).unwrap();
        assert_eq!((w, h), (200, 100));
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(b64)
            .unwrap();
        let decoded = image::load_from_memory(&bytes).unwrap();
        assert_eq!((decoded.width(), decoded.height()), (200, 100));
    }

    #[test]
    fn 视频流帧编码_按最大宽度缩图并输出jpeg() {
        let mut rgba = vec![0u8; 400 * 200 * 4];
        for (i, px) in rgba.chunks_exact_mut(4).enumerate() {
            px[0] = (i % 256) as u8;
            px[1] = 80;
            px[2] = 160;
            px[3] = 255;
        }
        let (b64, w, h) = encode_rgba_jpeg(&rgba, 400, 200, Some(200), 60).unwrap();
        assert_eq!((w, h), (200, 100));
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(b64)
            .unwrap();
        assert_eq!(&bytes[..2], &[0xFF, 0xD8], "JPEG 文件应以 SOI 标记开头");
        let decoded = image::load_from_memory(&bytes).unwrap();
        assert_eq!((decoded.width(), decoded.height()), (200, 100));
    }

    #[test]
    fn 重复动作守卫_同动作短时间内拦截_超时或不同参数放行() {
        let action = "mouse_click";
        let params = json!({"x": 12, "y": 34});
        let t = 1_000_000u64;
        if let Ok(mut st) = state().lock() {
            st.last_success_digest = action_digest(action, &params);
            st.last_success_at_ms = t;
        }
        assert!(is_duplicate_mutating(action, &params, t + 100));
        assert!(is_duplicate_mutating(action, &params, t + 600));
        assert!(!is_duplicate_mutating(action, &params, t + 601));
        assert!(!is_duplicate_mutating(action, &json!({"x": 13, "y": 34}), t + 100));
        assert!(!is_duplicate_mutating("mouse_scroll", &params, t + 100));
        if let Ok(mut st) = state().lock() {
            st.last_success_digest.clear();
            st.last_success_at_ms = 0;
        }
    }

    #[test]
    fn 循环守卫_连续相同保护动作到上限后拦截_换动作或超时放行() {
        let mut guard = LoopGuardState::default();
        let click = json!({"x": 10, "y": 20});
        let t = 1_000_000u64;
        assert!(!guard.should_block("mouse_click", &click, t));
        for offset in 0..LOOP_GUARD_MAX_REPEAT as u64 {
            guard.record("mouse_click", &click, t + offset * 100);
        }
        assert_eq!(guard.count, LOOP_GUARD_MAX_REPEAT);
        assert!(guard.should_block("mouse_click", &click, t + 600));
        assert!(!guard.should_block("mouse_click", &json!({"x": 11, "y": 20}), t + 600));
        assert!(!guard.should_block("mouse_click", &click, t + LOOP_GUARD_WINDOW_MS + 1));

        // 换一个保护动作会从头计数。
        guard.record("keyboard_type", &json!({"text": "你好"}), t + 700);
        assert!(!guard.should_block("mouse_click", &click, t + 800));
        assert_eq!(guard.count, 1);
        // 滚动和移动鼠标不进守卫,并会清空上一笔重复计数。
        for offset in 0..10u64 {
            guard.record("mouse_scroll", &json!({"deltaY": -3}), t + 900 + offset);
        }
        assert_eq!(guard.count, 0);
        assert!(!guard.should_block("mouse_scroll", &json!({"deltaY": -3}), t + 950));
        // 超过窗口后重新从 1 计数。
        guard.record("mouse_click", &click, t + 20_000);
        guard.record("mouse_click", &click, t + 20_100);
        assert_eq!(guard.count, 2);
        assert!(!guard.should_block("mouse_click", &click, t + 20_200));
        assert!(is_known_error_code("LOOP_DETECTED"));
        assert_eq!(outcome_for_error("LOOP_DETECTED"), "blocked");
        assert_eq!(failure_reason("LOOP_DETECTED"), "动作重复太多次，已拦下");
    }

    #[test]
    fn 控件列表输出序号标签类型包围盒与中心点() {
        let elements = vec![crate::desktop_uia::UiElement {
            index: 1,
            name: "确定".to_string(),
            control_type: 50000,
            x: 10.0,
            y: 20.0,
            width: 60.0,
            height: 30.0,
        }];
        let value = controls_json(&elements);
        assert_eq!(value[0]["index"], 1);
        assert_eq!(value[0]["name"], "确定");
        assert_eq!(value[0]["type"], "按钮");
        assert_eq!(value[0]["bounds"]["x"], 10.0);
        assert_eq!(value[0]["center"]["x"], 40.0);
        assert_eq!(value[0]["center"]["y"], 35.0);
        assert!(controls_json(&[]).as_array().unwrap().is_empty());
    }

    #[test]
    fn 控件等待参数只允许点击动作且最长五秒() {
        assert_eq!(wait_control_ms("click_label", &json!({})).unwrap(), 0);
        assert_eq!(
            wait_control_ms("click_label", &json!({"waitControlMs": 1500})).unwrap(),
            1500
        );
        assert_eq!(
            wait_control_ms("click_index", &json!({"waitControlMs": 0})).unwrap(),
            0
        );
        assert!(wait_control_ms("keyboard_type", &json!({"waitControlMs": 500})).is_err());
        assert!(wait_control_ms("click_label", &json!({"waitControlMs": 5001})).is_err());
        assert!(wait_control_ms("click_label", &json!({"waitControlMs": 100.5})).is_err());
        assert!(wait_control_ms("click_label", &json!({"waitControlMs": "500"})).is_err());
    }

    #[test]
    fn 控件点击参数支持左右中键与连击次数() {
        assert_eq!(parse_click_params(&json!({})).unwrap(), ("left", 1));
        assert_eq!(
            parse_click_params(&json!({"button": "right"})).unwrap(),
            ("right", 1)
        );
        assert_eq!(
            parse_click_params(&json!({"button": "middle", "count": 2})).unwrap(),
            ("middle", 2)
        );
        assert_eq!(
            parse_click_params(&json!({"double": true})).unwrap(),
            ("left", 2)
        );
        assert_eq!(
            parse_click_params(&json!({"count": 3, "double": true})).unwrap(),
            ("left", 3)
        );
        assert!(parse_click_params(&json!({"button": "side"})).is_err());
        assert!(parse_click_params(&json!({"count": 0})).is_err());
        assert!(parse_click_params(&json!({"count": 4})).is_err());
        assert_eq!(
            describe_action("click_label", &json!({"label": "保存"})),
            "点击“保存”"
        );
        assert_eq!(
            describe_action("click_label", &json!({"label": "保存", "button": "right"})),
            "右键点击“保存”"
        );
        assert_eq!(
            describe_action("click_label", &json!({"label": "文件", "count": 2})),
            "双击“文件”"
        );
        assert_eq!(
            describe_action("click_index", &json!({"index": 2})),
            "点击第 2 个可点控件"
        );
        assert_eq!(
            describe_action("click_index", &json!({"index": 2, "double": true})),
            "双击第 2 个可点控件"
        );
        assert_eq!(
            describe_action("click_index", &json!({"index": 3, "button": "middle"})),
            "中键点击第 3 个可点控件"
        );
    }

    #[test]
    fn 悬停控件动作复用控件定位与安全归类() {
        assert!(is_quick_action("hover_label"));
        assert!(DESKTOP_QUICK_ACTIONS.contains(&"hover_label"));
        assert!(needs_input_privacy_guard("hover_label"));
        assert!(!loop_guard_applies("hover_label"));
        assert_eq!(action_label("hover_label"), "按标签悬停控件");
        assert_eq!(
            timeline_target("hover_label", &json!({"label": "保存"})).as_deref(),
            Some("控件“保存”")
        );
        assert_eq!(
            describe_action("hover_label", &json!({"label": "保存"})),
            "悬停到“保存”"
        );
        assert_eq!(
            wait_control_ms("hover_label", &json!({"waitControlMs": 1500})).unwrap(),
            1500
        );
        assert!(is_quick_action("hover_index"));
        assert!(DESKTOP_QUICK_ACTIONS.contains(&"hover_index"));
        assert!(needs_input_privacy_guard("hover_index"));
        assert!(!loop_guard_applies("hover_index"));
        assert_eq!(action_label("hover_index"), "按序号悬停控件");
        assert_eq!(
            timeline_target("hover_index", &json!({"index": 2})).as_deref(),
            Some("第 2 个控件")
        );
        assert_eq!(
            describe_action("hover_index", &json!({"index": 2})),
            "悬停到第 2 个控件"
        );
        assert_eq!(
            wait_control_ms("hover_index", &json!({"waitControlMs": 1200})).unwrap(),
            1200
        );
    }

    #[test]
    fn 拖拽参数时长范围按钮映射与安全归类() {
        assert_eq!(drag_duration_ms(&json!({})).unwrap(), 350);
        assert_eq!(drag_duration_ms(&json!({"durationMs": 100})).unwrap(), 100);
        assert_eq!(drag_duration_ms(&json!({"durationMs": 3000})).unwrap(), 3000);
        assert!(drag_duration_ms(&json!({"durationMs": 99})).is_err());
        assert!(drag_duration_ms(&json!({"durationMs": 3001})).is_err());
        assert!(drag_duration_ms(&json!({"durationMs": "500"})).is_err());
        assert!(mouse_button_flags("left").is_ok());
        assert!(mouse_button_flags("right").is_ok());
        assert!(mouse_button_flags("middle").is_ok());
        assert!(mouse_button_flags("side").is_err());
        assert!(is_quick_action("mouse_drag"));
        assert!(is_quick_action("mouse_move"));
        assert!(needs_input_privacy_guard("mouse_drag"));
        assert_eq!(action_label("mouse_drag"), "拖拽鼠标");
        assert_eq!(action_label("restore_window"), "还原窗口");
        assert!(is_quick_action("restore_window"));
        assert_eq!(describe_action("restore_window", &json!({})), "还原当前窗口");
        let summary = describe_action("mouse_drag", &json!({"x": 10, "y": 20, "toX": 30, "toY": 40}));
        assert!(summary.contains("拖拽鼠标") && summary.contains("30,40"));
        assert_eq!(
            describe_action("mouse_drag", &json!({"dx": 100, "dy": 0, "relative": true})),
            "拖拽鼠标 相对位移 横向 100 像素 / 纵向 0 像素"
        );
        assert_eq!(
            describe_action(
                "mouse_drag",
                &json!({"x": 10, "y": 20, "toX": 30, "toY": 40, "button": "right"})
            ),
            "右键拖拽鼠标 从 (10,20) 到 (30,40)"
        );
        assert_eq!(
            describe_action(
                "mouse_drag",
                &json!({"dx": 10, "dy": 0, "relative": true, "button": "middle"})
            ),
            "中键拖拽鼠标 相对位移 横向 10 像素 / 纵向 0 像素"
        );
        let vs = virtual_screen();
        let from = (vs.x as f64 + 10.0, vs.y as f64 + 10.0);
        assert_eq!(
            relative_drag_target(from, 25.0, -5.0, &[]).unwrap(),
            (from.0 + 25.0, from.1 - 5.0)
        );
        assert!(relative_drag_target(from, 1_000_000.0, 0.0, &[]).is_err());
        assert!(relative_drag_target(from, f64::NAN, 0.0, &[]).is_err());
        assert_eq!(describe_action("keyboard_press", &json!({"key": "MediaPlayPause"})), "播放/暂停");
        assert_eq!(describe_action("keyboard_press", &json!({"key": "VolumeUp"})), "音量加");
        assert_eq!(describe_action("keyboard_press", &json!({"key": "Enter"})), "按键 Enter");
    }

    #[test]
    fn 窗口置顶与位置尺寸动作参数校验和描述() {
        assert!(is_quick_action("topmost_window"));
        assert!(DESKTOP_QUICK_ACTIONS.contains(&"topmost_window"));
        assert!(!needs_input_privacy_guard("topmost_window"));
        assert!(loop_guard_applies("topmost_window"));
        assert_eq!(action_label("topmost_window"), "窗口置顶");
        assert_eq!(parse_topmost_enabled(&json!({})).unwrap(), None);
        assert_eq!(parse_topmost_enabled(&json!({"enabled": true})).unwrap(), Some(true));
        assert_eq!(
            parse_topmost_enabled(&json!({"enabled": false})).unwrap(),
            Some(false)
        );
        assert!(parse_topmost_enabled(&json!({"enabled": "yes"})).is_err());
        assert_eq!(describe_action("topmost_window", &json!({})), "切换当前窗口置顶");
        assert_eq!(
            describe_action("topmost_window", &json!({"enabled": true})),
            "把当前窗口置顶"
        );
        assert_eq!(
            describe_action("topmost_window", &json!({"enabled": false})),
            "取消当前窗口置顶"
        );
        assert_eq!(
            timeline_target("topmost_window", &json!({"enabled": true})).as_deref(),
            Some("当前窗口")
        );

        assert!(is_quick_action("move_window"));
        assert!(DESKTOP_QUICK_ACTIONS.contains(&"move_window"));
        assert!(!needs_input_privacy_guard("move_window"));
        assert!(loop_guard_applies("move_window"));
        assert_eq!(action_label("move_window"), "移动/调整窗口");
        let spec = parse_window_move_spec(
            &json!({"x": 100, "y": 200, "width": 800, "height": 600}),
        )
        .unwrap();
        assert_eq!(
            spec,
            WindowMoveSpec {
                x: Some(100),
                y: Some(200),
                width: Some(800),
                height: Some(600),
                dx: None,
                dy: None,
                dw: None,
                dh: None,
                center: false,
                monitor: None,
                display_index: None,
                anchor: None,
            }
        );
        assert!(parse_window_move_spec(&json!({})).is_err());
        assert!(parse_window_move_spec(&json!({"width": 99})).is_err());
        assert!(parse_window_move_spec(&json!({"height": 10001})).is_err());
        assert!(parse_window_move_spec(&json!({"x": 1.5})).is_err());
        assert!(parse_window_move_spec(&json!({"x": "100"})).is_err());
        assert_eq!(
            window_move_bounds((10, 20, 640, 480), spec, (0, 0, 1920, 1080), (0, 0, 1920, 1040)),
            (100, 200, 800, 600)
        );
        let huge = parse_window_move_spec(&json!({"x": 5000, "y": 5000})).unwrap();
        assert_eq!(
            window_move_bounds((0, 0, 640, 480), huge, (0, 0, 1920, 1080), (0, 0, 1920, 1040)),
            (1800, 1020, 640, 480)
        );
        let partial = parse_window_move_spec(&json!({"width": 800})).unwrap();
        assert_eq!(
            window_move_bounds((10, 20, 640, 480), partial, (0, 0, 1920, 1080), (0, 0, 1920, 1040)),
            (10, 20, 800, 480)
        );
        assert_eq!(
            timeline_target("move_window", &json!({"x": 100, "y": 200})).as_deref(),
            Some("当前窗口")
        );
        assert_eq!(
            describe_action("move_window", &json!({"x": 100, "y": 200})),
            "把当前窗口移到 (100, 200)"
        );
        assert_eq!(
            describe_action("move_window", &json!({"width": 800, "height": 600})),
            "把当前窗口大小 800×600"
        );
        assert_eq!(
            describe_action(
                "move_window",
                &json!({"x": 100, "y": 200, "width": 800, "height": 600})
            ),
            "把当前窗口移到 (100, 200)，大小 800×600"
        );
        assert_eq!(
            describe_action("move_window", &json!({"center": true, "width": 800, "height": 600})),
            "把当前窗口居中，大小 800×600"
        );
        assert_eq!(
            describe_action("move_window", &json!({"dx": 100})),
            "把当前窗口向右移 100 像素"
        );
        assert_eq!(
            describe_action("move_window", &json!({"dx": -30, "dy": 50})),
            "把当前窗口向左移 30 像素，向下移 50 像素"
        );
    }

    #[test]
    fn 相对鼠标移动按物理像素精确累加并夹紧边界() {
        let vs = VirtualScreen { x: -1920, y: 0, w: 4480, h: 1440 };
        assert_eq!(
            relative_move_target((200.0, 300.0), 50.0, -25.0, vs),
            (250.0, 275.0)
        );
        assert_eq!(
            relative_move_target((-1890.0, 1430.0), -100.0, 100.0, vs),
            (-1920.0, 1439.0)
        );
        assert_eq!(
            relative_move_target((2559.0, 100.0), 100.0, 0.0, vs),
            (2559.0, 100.0)
        );
    }

    #[test]
    fn 窗口居中与相对移动参数校验和几何计算() {
        let center = parse_window_move_spec(&json!({"center": true})).unwrap();
        assert!(center.center && center.x.is_none() && center.width.is_none());
        let center_sized = parse_window_move_spec(
            &json!({"center": true, "width": 800, "height": 600}),
        )
        .unwrap();
        assert!(center_sized.width == Some(800) && center_sized.height == Some(600));
        assert!(parse_window_move_spec(&json!({"center": true, "x": 10})).is_err());
        assert!(parse_window_move_spec(&json!({"center": true, "dx": 10})).is_err());
        assert!(parse_window_move_spec(&json!({"center": false})).is_err());
        assert!(parse_window_move_spec(&json!({"center": "yes"})).is_err());
        assert!(parse_window_move_spec(&json!({"dx": 0})).is_err());
        assert!(parse_window_move_spec(&json!({"dy": 10001})).is_err());
        assert!(parse_window_move_spec(&json!({"dy": 10000})).is_ok());
        assert!(parse_window_move_spec(&json!({"x": 10, "dx": 10})).is_err());
        assert!(parse_window_move_spec(&json!({"dx": "10"})).is_err());
        let relative = parse_window_move_spec(&json!({"dx": 100, "dy": -50})).unwrap();
        let screen = (0, 0, 1920, 1080);
        let work = (0, 0, 1920, 1040);
        assert_eq!(
            window_move_bounds((100, 200, 640, 480), relative, screen, work),
            (200, 150, 640, 480)
        );
        let clamp_relative = parse_window_move_spec(&json!({"dx": 500, "dy": 500})).unwrap();
        assert_eq!(
            window_move_bounds((1800, 600, 640, 480), clamp_relative, screen, work),
            (1800, 1020, 640, 480)
        );
        assert_eq!(
            window_move_bounds((10, 20, 640, 480), center, screen, work),
            (640, 280, 640, 480)
        );
        assert_eq!(
            window_move_bounds((10, 20, 640, 480), center_sized, screen, work),
            (560, 220, 800, 600)
        );
        let oversized = parse_window_move_spec(
            &json!({"center": true, "width": 2600, "height": 600}),
        )
        .unwrap();
        assert_eq!(
            window_move_bounds((10, 20, 640, 480), oversized, screen, work),
            (0, 220, 2600, 600)
        );

        let monitor = |index: usize, x: i32, y: i32, w: i32, h: i32, primary: bool| {
            MonitorDescriptor {
                index,
                name: format!("DISPLAY{index}"),
                x,
                y,
                width: w,
                height: h,
                work_x: x,
                work_y: y,
                work_width: w,
                work_height: h - 40,
                dpi_x: 96,
                dpi_y: 96,
                scale_percent: 100,
                primary,
            }
        };
        let monitors = vec![
            monitor(0, 0, 0, 1920, 1080, true),
            monitor(1, 1920, 0, 2560, 1440, false),
        ];
        assert_eq!(
            monitor_work_area_for_window(&monitors, (2200, 100, 640, 480)),
            Some((1920, 0, 2560, 1400))
        );
        assert_eq!(
            monitor_work_area_for_window(&monitors, (500, 100, 640, 480)),
            Some((0, 0, 1920, 1040))
        );
        assert_eq!(
            monitor_work_area_for_window(&monitors, (-5000, -5000, 640, 480)),
            Some((0, 0, 1920, 1040))
        );
        let center_second = parse_window_move_spec(
            &json!({"center": true, "width": 800, "height": 600}),
        )
        .unwrap();
        assert_eq!(
            window_move_bounds(
                (2200, 100, 640, 480),
                center_second,
                (0, 0, 4480, 1440),
                monitor_work_area_for_window(&monitors, (2200, 100, 640, 480)).unwrap(),
            ),
            (2800, 400, 800, 600)
        );
    }

    #[test]
    fn 窗口跨显示器移动参数校验与目标选择() {
        assert_eq!(
            parse_window_move_spec(&json!({"monitor": "next"})).unwrap().monitor,
            Some(MonitorMoveTarget::Next)
        );
        assert_eq!(
            parse_window_move_spec(&json!({"monitor": "previous"})).unwrap().monitor,
            Some(MonitorMoveTarget::Prev)
        );
        assert_eq!(
            parse_window_move_spec(&json!({"monitor": "primary"})).unwrap().monitor,
            Some(MonitorMoveTarget::Primary)
        );
        assert_eq!(
            parse_window_move_spec(&json!({"monitor": "left"})).unwrap().monitor,
            Some(MonitorMoveTarget::Left)
        );
        assert_eq!(
            parse_window_move_spec(&json!({"monitor": "right"})).unwrap().monitor,
            Some(MonitorMoveTarget::Right)
        );
        assert_eq!(
            parse_window_move_spec(&json!({"displayIndex": 1})).unwrap().display_index,
            Some(1)
        );
        assert!(parse_window_move_spec(&json!({"displayIndex": 0, "width": 800})).is_ok());
        assert!(parse_window_move_spec(&json!({"monitor": "diagonal"})).is_err());
        assert!(parse_window_move_spec(&json!({"monitor": 1})).is_err());
        assert!(parse_window_move_spec(&json!({"displayIndex": -1})).is_err());
        assert!(parse_window_move_spec(&json!({"displayIndex": 16})).is_err());
        assert!(parse_window_move_spec(&json!({"displayIndex": 1.5})).is_err());
        assert!(parse_window_move_spec(&json!({"monitor": "next", "displayIndex": 1})).is_err());
        assert!(parse_window_move_spec(&json!({"monitor": "next", "x": 10})).is_err());
        assert!(parse_window_move_spec(&json!({"monitor": "next", "dx": 10})).is_err());
        assert!(parse_window_move_spec(&json!({"monitor": "next", "center": true})).is_err());
        assert!(parse_window_move_spec(&json!({"monitor": "primary", "width": 800, "height": 600})).is_ok());

        assert_eq!(describe_action("move_window", &json!({"monitor": "next"})), "把当前窗口移到下一块屏幕");
        assert_eq!(describe_action("move_window", &json!({"monitor": "prev"})), "把当前窗口移到上一块屏幕");
        assert_eq!(describe_action("move_window", &json!({"monitor": "primary"})), "把当前窗口移到主屏");
        assert_eq!(describe_action("move_window", &json!({"monitor": "left"})), "把当前窗口移到左边的屏幕");
        assert_eq!(describe_action("move_window", &json!({"monitor": "right"})), "把当前窗口移到右边的屏幕");
        assert_eq!(
            describe_action("move_window", &json!({"displayIndex": 1})),
            "把当前窗口移到第 2 块屏幕"
        );
        assert_eq!(
            describe_action("move_window", &json!({"monitor": "next", "width": 800, "height": 600})),
            "把当前窗口移到下一块屏幕，大小 800×600"
        );

        let monitor = |index: usize, x: i32, y: i32, w: i32, h: i32, primary: bool| {
            MonitorDescriptor {
                index,
                name: format!("DISPLAY{index}"),
                x,
                y,
                width: w,
                height: h,
                work_x: x,
                work_y: y,
                work_width: w,
                work_height: h - 40,
                dpi_x: 96,
                dpi_y: 96,
                scale_percent: 100,
                primary,
            }
        };
        let monitors = vec![
            monitor(0, 0, 0, 1920, 1080, true),
            monitor(1, 1920, 0, 2560, 1440, false),
        ];
        let on_zero = (500, 100, 640, 480);
        let on_one = (2200, 100, 640, 480);
        let work0 = (0, 0, 1920, 1040);
        let work1 = (1920, 0, 2560, 1400);
        let resolve = |current, params: Value| {
            let spec = parse_window_move_spec(&params).unwrap();
            resolve_move_target_monitor(&monitors, current, spec)
        };
        assert_eq!(resolve(on_zero, json!({"monitor": "next"})).unwrap(), Some((1, work1)));
        assert_eq!(resolve(on_one, json!({"monitor": "next"})).unwrap(), Some((0, work0)));
        assert_eq!(resolve(on_zero, json!({"monitor": "prev"})).unwrap(), Some((1, work1)));
        assert_eq!(resolve(on_one, json!({"monitor": "prev"})).unwrap(), Some((0, work0)));
        assert_eq!(resolve(on_one, json!({"monitor": "primary"})).unwrap(), Some((0, work0)));
        assert_eq!(resolve(on_zero, json!({"monitor": "right"})).unwrap(), Some((1, work1)));
        assert!(resolve(on_zero, json!({"monitor": "left"})).is_err());
        assert_eq!(resolve(on_one, json!({"monitor": "left"})).unwrap(), Some((0, work0)));
        assert!(resolve(on_one, json!({"monitor": "right"})).is_err());
        assert_eq!(resolve(on_zero, json!({"displayIndex": 1})).unwrap(), Some((1, work1)));
        assert!(resolve(on_zero, json!({"displayIndex": 2})).is_err());

        let three = vec![
            monitor(0, 0, 0, 1920, 1080, true),
            monitor(1, 1920, 0, 1920, 1080, false),
            monitor(2, 3840, 0, 1920, 1080, false),
        ];
        let spec_left = parse_window_move_spec(&json!({"monitor": "left"})).unwrap();
        assert_eq!(
            resolve_move_target_monitor(&three, on_one, spec_left).unwrap(),
            Some((0, (0, 0, 1920, 1040)))
        );
        let single = vec![monitor(0, 0, 0, 1920, 1080, true)];
        let spec_next = parse_window_move_spec(&json!({"monitor": "next"})).unwrap();
        assert!(resolve_move_target_monitor(&single, on_zero, spec_next).is_err());
        let spec_primary = parse_window_move_spec(&json!({"monitor": "primary"})).unwrap();
        assert_eq!(
            resolve_move_target_monitor(&single, on_zero, spec_primary).unwrap(),
            Some((0, work0))
        );
        assert_eq!(
            monitor_index_for_window(&monitors, on_one),
            Some(1)
        );
        assert_eq!(monitor_index_for_window(&monitors, (-5000, -5000, 640, 480)), Some(0));
        assert_eq!(monitor_index_for_window(&[], on_zero), None);
    }

    #[test]
    fn 窗口相对尺寸调整参数校验与几何计算() {
        let grow = parse_window_move_spec(&json!({"dw": 100})).unwrap();
        assert_eq!(grow.dw, Some(100));
        assert_eq!(grow.width, None);
        assert_eq!(grow.dh, None);
        let shrink = parse_window_move_spec(&json!({"dh": -50})).unwrap();
        assert_eq!(shrink.dh, Some(-50));
        assert!(parse_window_move_spec(&json!({"dw": 0})).is_err());
        assert!(parse_window_move_spec(&json!({"dh": 0})).is_err());
        assert!(parse_window_move_spec(&json!({"dw": 10001})).is_err());
        assert!(parse_window_move_spec(&json!({"dh": -10001})).is_err());
        assert!(parse_window_move_spec(&json!({"dw": 1.5})).is_err());
        assert!(parse_window_move_spec(&json!({"dw": "100"})).is_err());
        assert!(parse_window_move_spec(&json!({"dw": 100, "width": 800})).is_err());
        assert!(parse_window_move_spec(&json!({"dh": 100, "height": 600})).is_err());
        assert!(parse_window_move_spec(&json!({"center": true, "dw": 100, "dh": -50})).is_ok());
        assert!(parse_window_move_spec(&json!({"monitor": "primary", "dw": 100})).is_ok());

        let current = (100, 100, 640, 480);
        let grow_eff = apply_relative_window_size(grow, current);
        assert_eq!((grow_eff.width, grow_eff.height), (Some(740), None));
        assert_eq!(grow_eff.dw, Some(100));
        assert_eq!(
            window_move_bounds(current, grow_eff, (0, 0, 1920, 1080), (0, 0, 1920, 1040)),
            (100, 100, 740, 480)
        );
        let both = parse_window_move_spec(&json!({"dw": -1000, "dh": 500})).unwrap();
        let both_eff = apply_relative_window_size(both, current);
        assert_eq!((both_eff.width, both_eff.height), (Some(100), Some(980)));
        assert_eq!(
            window_move_bounds(current, both_eff, (0, 0, 1920, 1080), (0, 0, 1920, 1040)),
            (100, 100, 100, 980)
        );
        let capped = parse_window_move_spec(&json!({"dw": 10000, "dh": -1000})).unwrap();
        let capped_eff = apply_relative_window_size(capped, current);
        assert_eq!((capped_eff.width, capped_eff.height), (Some(10000), Some(100)));
        let centered = parse_window_move_spec(&json!({"center": true, "dw": 100})).unwrap();
        let centered_eff = apply_relative_window_size(centered, current);
        assert_eq!(
            window_move_bounds(
                current,
                centered_eff,
                (0, 0, 1920, 1080),
                (0, 0, 1920, 1040)
            ),
            (590, 280, 740, 480)
        );

        assert_eq!(
            describe_action("move_window", &json!({"dw": 120})),
            "把当前窗口加宽 120 像素"
        );
        assert_eq!(
            describe_action("move_window", &json!({"dw": -80})),
            "把当前窗口变窄 80 像素"
        );
        assert_eq!(
            describe_action("move_window", &json!({"dh": 50})),
            "把当前窗口加高 50 像素"
        );
        assert_eq!(
            describe_action("move_window", &json!({"dh": -40})),
            "把当前窗口变矮 40 像素"
        );
        assert_eq!(
            describe_action("move_window", &json!({"dw": 120, "dh": 80})),
            "把当前窗口加宽 120 像素，加高 80 像素"
        );
    }

    #[test]
    fn 窗口贴边对齐参数校验与几何计算() {
        let left = parse_window_move_spec(&json!({"anchor": "left"})).unwrap();
        assert_eq!(left.anchor, Some(WindowAnchor::Left));
        assert_eq!(left.width, None);
        assert_eq!(
            parse_window_move_spec(&json!({"anchor": "top_left"}))
                .unwrap()
                .anchor,
            Some(WindowAnchor::TopLeft)
        );
        assert_eq!(
            parse_window_move_spec(&json!({"anchor": "BOTTOM-RIGHT"}))
                .unwrap()
                .anchor,
            Some(WindowAnchor::BottomRight)
        );
        assert!(parse_window_move_spec(&json!({"anchor": "middle"})).is_err());
        assert!(parse_window_move_spec(&json!({"anchor": ""})).is_err());
        assert!(parse_window_move_spec(&json!({"anchor": 123})).is_err());
        for bad in [
            json!({"anchor": "left", "center": true}),
            json!({"anchor": "left", "x": 10}),
            json!({"anchor": "left", "y": 10}),
            json!({"anchor": "left", "dx": 10}),
            json!({"anchor": "left", "dy": 10}),
            json!({"anchor": "left", "monitor": "primary"}),
            json!({"anchor": "left", "displayIndex": 0}),
        ] {
            assert!(parse_window_move_spec(&bad).is_err(), "{bad}");
        }
        let current = (100, 100, 640, 480);
        let screen = (0, 0, 1920, 1080);
        let work = (0, 0, 1920, 1040);
        for (anchor, expected) in [
            ("left", (0, 100, 640, 480)),
            ("right", (1280, 100, 640, 480)),
            ("top", (100, 0, 640, 480)),
            ("bottom", (100, 560, 640, 480)),
            ("top-left", (0, 0, 640, 480)),
            ("top-right", (1280, 0, 640, 480)),
            ("bottom-left", (0, 560, 640, 480)),
            ("bottom-right", (1280, 560, 640, 480)),
        ] {
            let spec = parse_window_move_spec(&json!({"anchor": anchor})).unwrap();
            assert_eq!(window_move_bounds(current, spec, screen, work), expected, "{anchor}");
        }
        // 只固定一条边,另一轴保留当前位置并收敛进工作区。
        let offscreen_y = parse_window_move_spec(&json!({"anchor": "left"})).unwrap();
        assert_eq!(
            window_move_bounds((5000, 5000, 640, 480), offscreen_y, screen, work),
            (0, 560, 640, 480)
        );
        let offscreen_x = parse_window_move_spec(&json!({"anchor": "top"})).unwrap();
        assert_eq!(
            window_move_bounds((5000, 5000, 640, 480), offscreen_x, screen, work),
            (1280, 0, 640, 480)
        );
        let sized = parse_window_move_spec(
            &json!({"anchor": "right", "width": 800, "height": 600}),
        )
        .unwrap();
        assert_eq!(
            window_move_bounds(current, sized, screen, work),
            (1120, 100, 800, 600)
        );
        let relative = parse_window_move_spec(&json!({"anchor": "right", "dw": 100})).unwrap();
        let relative_eff = apply_relative_window_size(relative, current);
        assert_eq!(
            window_move_bounds(current, relative_eff, screen, work),
            (1180, 100, 740, 480)
        );
        assert_eq!(
            describe_action("move_window", &json!({"anchor": "left"})),
            "把当前窗口对齐到屏幕左边"
        );
        assert_eq!(
            describe_action("move_window", &json!({"anchor": "top-left"})),
            "把当前窗口对齐到屏幕左上角"
        );
        assert_eq!(
            describe_action(
                "move_window",
                &json!({"anchor": "right", "width": 800, "height": 600})
            ),
            "把当前窗口对齐到屏幕右边，大小 800×600"
        );
    }

    #[test]
    fn 按标签拖拽参数校验与安全归类() {
        assert!(is_quick_action("drag_label"));
        assert!(DESKTOP_QUICK_ACTIONS.contains(&"drag_label"));
        assert!(needs_input_privacy_guard("drag_label"));
        assert!(loop_guard_applies("drag_label"));
        assert_eq!(action_label("drag_label"), "按标签拖拽");
        assert_eq!(
            timeline_target(
                "drag_label",
                &json!({"fromLabel": "文件", "toLabel": "归档"})
            )
            .as_deref(),
            Some("控件“文件” → 控件“归档”")
        );
        assert_eq!(
            timeline_target(
                "drag_label",
                &json!({"fromLabel": "文件", "toX": 300, "toY": 400})
            )
            .as_deref(),
            Some("控件“文件” → 坐标 (300, 400)")
        );
        assert_eq!(
            parse_drag_label_target(&json!({"toLabel": " 归档 "})).unwrap(),
            DragLabelDestination::Label("归档".to_string())
        );
        assert_eq!(
            parse_drag_label_target(&json!({"toX": 300, "toY": 400})).unwrap(),
            DragLabelDestination::Point
        );
        assert!(parse_drag_label_target(&json!({})).is_err());
        assert!(parse_drag_label_target(&json!({"toLabel": "归档", "toX": 300, "toY": 400})).is_err());
        assert!(parse_drag_label_target(&json!({"toLabel": ""})).is_err());
        assert!(parse_drag_label_target(&json!({"toLabel": "1234567890123456789012345"})).is_err());
        assert_eq!(
            required_control_label(&json!({"fromLabel": " 文件 "}), "fromLabel").unwrap(),
            "文件"
        );
        assert!(required_control_label(&json!({"fromLabel": ""}), "fromLabel").is_err());
        assert_eq!(
            wait_control_ms("drag_label", &json!({"waitControlMs": 1500})).unwrap(),
            1500
        );
        assert_eq!(
            describe_action(
                "drag_label",
                &json!({"fromLabel": "文件", "toLabel": "归档"})
            ),
            "拖拽“文件”到“归档”"
        );
        assert_eq!(
            describe_action(
                "drag_label",
                &json!({"fromLabel": "文件", "toX": 300, "toY": 400, "button": "right"})
            ),
            "右键拖拽“文件”到(300, 400)"
        );
    }

    #[test]
    fn 观察窗口列表最多四十个并带总数() {
        let windows: Vec<WindowCandidate> = (0..45)
            .map(|i| WindowCandidate {
                hwnd: i + 1,
                title: format!("窗口{i}"),
                app_name: "notepad".into(),
            })
            .collect();
        let listing = open_windows_payload(&windows);
        assert_eq!(listing["openWindows"].as_array().unwrap().len(), OPEN_WINDOWS_LIMIT);
        assert_eq!(listing["openWindowsCount"], 45);
        assert_eq!(listing["openWindowsTruncated"], true);
        assert_eq!(listing["openWindows"][0]["title"], "窗口0");
        assert_eq!(listing["openWindows"][0]["appName"], "notepad");
        assert_eq!(listing["openWindows"][0]["windowId"], "1");
        let small = open_windows_payload(&windows[..2]);
        assert_eq!(small["openWindows"].as_array().unwrap().len(), 2);
        assert_eq!(small["openWindowsCount"], 2);
        assert_eq!(small["openWindowsTruncated"], false);
    }

    #[test]
    fn 切换窗口匹配标题完全优先并支持应用名() {
        let windows = vec![
            WindowCandidate { hwnd: 1, title: "草稿 - 记事本".into(), app_name: "notepad".into() },
            WindowCandidate { hwnd: 2, title: "记事本".into(), app_name: "notepad".into() },
            WindowCandidate { hwnd: 3, title: "页面 - Microsoft Edge".into(), app_name: "msedge".into() },
            WindowCandidate { hwnd: 4, title: "计算器".into(), app_name: "calc".into() },
        ];
        assert_eq!(best_window_match(&windows, "记事本").unwrap().hwnd, 2);
        assert_eq!(best_window_match(&windows, "notepad").unwrap().hwnd, 2);
        assert_eq!(best_window_match(&windows, "note").unwrap().hwnd, 2);
        assert_eq!(best_window_match(&windows, "EDGE").unwrap().hwnd, 3);
        assert_eq!(best_window_match(&windows, "算器").unwrap().hwnd, 4);
        assert!(best_window_match(&windows, "不存在的窗口").is_none());
        assert!(best_window_match(&windows, "   ").is_none());
    }

    #[test]
    fn 打开应用严格模式只放行五个内置安全应用() {
        assert_eq!(launch_target_for("记事本", true).unwrap(), "notepad.exe");
        assert_eq!(launch_target_for("Edge", true).unwrap(), "msedge.exe");
        assert_eq!(launch_target_for("画图", false).unwrap(), "mspaint.exe");
        assert!(launch_target_for("cmd.exe", true).is_err());
        assert!(launch_target_for("powershell", true).is_err());
        assert_eq!(launch_target_for("微信", false).unwrap(), "微信");
    }

    #[test]
    fn 电脑控制模式解析支持别名且未知值明确拒绝() {
        assert_eq!(ControlMode::parse("standard"), Some(ControlMode::Standard));
        assert_eq!(ControlMode::parse(" NORMAL "), Some(ControlMode::Standard));
        assert_eq!(ControlMode::parse("step-confirm"), Some(ControlMode::StepConfirm));
        assert_eq!(ControlMode::parse("step"), Some(ControlMode::StepConfirm));
        assert_eq!(ControlMode::parse("dry_run"), Some(ControlMode::DryRun));
        assert_eq!(ControlMode::parse("dryrun"), Some(ControlMode::DryRun));
        assert_eq!(ControlMode::parse("guide"), Some(ControlMode::Guide));
        assert_eq!(ControlMode::parse("Guidance"), Some(ControlMode::Guide));
        assert_eq!(ControlMode::parse("anything"), None);
        assert_eq!(ControlMode::parse(""), None);
    }

    #[test]
    fn 窗口前置守卫_标题或应用名忽略大小写包含_参数非法明确拒绝() {
        assert!(window_matches_expectation("无标题 - 记事本", "notepad", "记事本"));
        assert!(window_matches_expectation("无标题 - Notepad", "notepad", "NOTEPAD"));
        assert!(window_matches_expectation("报告.docx - Word", "WINWORD", "word"));
        assert!(!window_matches_expectation("无标题 - 记事本", "notepad", "excel"));
        assert!(!window_matches_expectation("", "", ""));
        assert!(!window_matches_expectation("任意窗口", "app", "   "));

        assert_eq!(expect_window_text(&json!({})).unwrap(), None);
        assert_eq!(expect_window_text(&json!({"expectWindow": null})).unwrap(), None);
        assert_eq!(
            expect_window_text(&json!({"expectWindow": "  记事本  "})).unwrap().as_deref(),
            Some("记事本")
        );
        let empty = expect_window_text(&json!({"expectWindow": "  "})).unwrap_err();
        assert_eq!(empty.code, "PARAM_INVALID");
        let wrong_type = expect_window_text(&json!({"expectWindow": 123})).unwrap_err();
        assert_eq!(wrong_type.code, "PARAM_INVALID");
        let too_long = expect_window_text(&json!({"expectWindow": "窗".repeat(81)})).unwrap_err();
        assert_eq!(too_long.code, "PARAM_INVALID");
        assert!(foreground_switched_from(100, 200, false));
        assert!(!foreground_switched_from(100, 100, false));
        assert!(!foreground_switched_from(100, 200, true));
        assert!(!foreground_switched_from(100, 0, false));
        assert!(needs_input_privacy_guard("keyboard_type"));
        assert!(needs_input_privacy_guard("keyboard_hotkey"));
        assert!(needs_input_privacy_guard("mouse_click"));
        assert!(needs_input_privacy_guard("clipboard_set"));
        assert!(needs_input_privacy_guard("click_label"));
        assert!(!needs_input_privacy_guard("launch_app"));
        assert!(!needs_input_privacy_guard("close_window"));
        assert!(!needs_input_privacy_guard("screenshot_screen"));
        assert!(!needs_input_privacy_guard("active_window"));
        assert!(!needs_input_privacy_guard("overlay_annotate"));
        assert!(!needs_input_privacy_guard("session_stop"));
        assert_eq!(
            wait_window_ms(&json!({"waitWindowMs": 1500}), Some("记事本")).unwrap(),
            1500
        );
        assert_eq!(wait_window_ms(&json!({}), None).unwrap(), 0);
        assert_eq!(wait_window_ms(&json!({"waitWindowMs": 0}), None).unwrap(), 0);
        let wait_without_expect = wait_window_ms(&json!({"waitWindowMs": 500}), None).unwrap_err();
        assert_eq!(wait_without_expect.code, "PARAM_INVALID");
        let wait_too_long =
            wait_window_ms(&json!({"waitWindowMs": 5001}), Some("记事本")).unwrap_err();
        assert_eq!(wait_too_long.code, "PARAM_INVALID");
        let wait_float =
            wait_window_ms(&json!({"waitWindowMs": 100.5}), Some("记事本")).unwrap_err();
        assert_eq!(wait_float.code, "PARAM_INVALID");
        let wait_string =
            wait_window_ms(&json!({"waitWindowMs": "500"}), Some("记事本")).unwrap_err();
        assert_eq!(wait_string.code, "PARAM_INVALID");
        assert!(is_known_error_code("WINDOW_MISMATCH"));
        assert_eq!(outcome_for_error("WINDOW_MISMATCH"), "blocked");
        assert_eq!(failure_reason("WINDOW_MISMATCH"), "窗口跟预期不一致，已停手");
    }

    #[test]
    fn 输入失败还原会追加说明并优先显示给_hud() {
        let err = ComputerError::execution("SendInput 被系统拒绝")
            .with_recovery("操作没成功，已松开按键");
        assert_eq!(err.code, "EXECUTION_FAILED");
        assert!(err.message.contains("SendInput 被系统拒绝"));
        assert!(err.message.contains("已松开按键"));
        assert_eq!(err.hud_failure_reason(), "操作没成功，已松开按键");
        let plain = ComputerError::new("EXECUTION_FAILED", "x");
        assert_eq!(plain.hud_failure_reason(), failure_reason("EXECUTION_FAILED"));
        assert!(plain.recovery_hint.is_none());
    }

    #[test]
    fn 空输入批次直接成功不调系统注入() {
        assert_eq!(send_batch_with_count(&[]).unwrap(), 0);
        assert!(send_batch(&[]).is_ok());
    }

    fn test_monitor(
        index: usize,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
        primary: bool,
        dpi: u32,
    ) -> MonitorDescriptor {
        MonitorDescriptor {
            index,
            name: format!("\\\\.\\DISPLAY{}", index + 1),
            x,
            y,
            width,
            height,
            work_x: x,
            work_y: y,
            work_width: width,
            work_height: height,
            dpi_x: dpi,
            dpi_y: dpi,
            scale_percent: crate::remote::capture::dpi_scale_percent(dpi, dpi),
            primary,
        }
    }

    #[test]
    fn 选择显示器_默认主屏且越界明确报参数错误() {
        let monitors = vec![
            test_monitor(0, -1920, 0, 1920, 1080, false, 96),
            test_monitor(1, 0, 0, 2560, 1440, true, 144),
        ];
        let primary = select_display(&monitors, None).unwrap();
        assert_eq!(primary.index, 1);
        assert_eq!(primary.scale_percent, 150);
        let second = select_display(&monitors, Some(0)).unwrap();
        assert_eq!(second.index, 0);
        let err = select_display(&monitors, Some(5)).unwrap_err();
        assert_eq!(err.code, "PARAM_INVALID");
        assert!(err.message.contains("只有 2 台"));
        assert!(select_display(&[], None).is_err());
    }

    #[test]
    fn 截屏默认跟随前台窗口所在显示器_显式序号与离屏回落主屏() {
        let monitors = vec![
            test_monitor(0, -1920, 0, 1920, 1080, false, 96),
            test_monitor(1, 0, 0, 2560, 1440, true, 144),
        ];
        let (left, source) =
            select_screenshot_display(&monitors, None, Some((-1000, 200, 800, 600))).unwrap();
        assert_eq!(left.index, 0);
        assert_eq!(source, ScreenshotDisplaySource::Foreground);

        let (primary, source) = select_screenshot_display(&monitors, None, None).unwrap();
        assert_eq!(primary.index, 1);
        assert_eq!(source, ScreenshotDisplaySource::Primary);

        let (offscreen, source) =
            select_screenshot_display(&monitors, None, Some((5000, 5000, 800, 600))).unwrap();
        assert_eq!(offscreen.index, 1);
        assert_eq!(source, ScreenshotDisplaySource::Primary);

        let (explicit, source) =
            select_screenshot_display(&monitors, Some(1), Some((-1000, 200, 800, 600))).unwrap();
        assert_eq!(explicit.index, 1);
        assert_eq!(source, ScreenshotDisplaySource::Explicit);

        assert!(select_screenshot_display(&[], None, Some((0, 0, 100, 100))).is_err());
        assert_ne!(
            screenshot_frame_key(0, None, None),
            screenshot_frame_key(1, None, None)
        );
    }

    #[test]
    fn 按显示器局部坐标换算虚拟桌面坐标并拒绝越界() {
        let left = test_monitor(0, -1920, 100, 1920, 1080, false, 120);
        let (vx, vy) = display_to_virtual_point(&left, 100.0, 50.0).unwrap();
        assert_eq!((vx, vy), (-1820.0, 150.0));
        assert_eq!(display_to_virtual_point(&left, 0.0, 0.0).unwrap(), (-1920.0, 100.0));
        assert!(display_to_virtual_point(&left, -1.0, 10.0).is_err());
        assert!(display_to_virtual_point(&left, 1920.0, 10.0).is_err());
        assert!(display_to_virtual_point(&left, 10.0, 1080.0).is_err());

        let monitors = vec![left];
        let resolved = resolve_point(
            &json!({"x": 100, "y": 50, "displayIndex": 0}),
            &monitors,
        )
        .unwrap();
        assert_eq!(resolved, (-1820.0, 150.0));
        let absolute = resolve_point(&json!({"x": -1800, "y": 200}), &monitors).unwrap();
        assert_eq!(absolute, (-1800.0, 200.0));
        let err = resolve_point(&json!({"x": 5000, "y": 10, "displayIndex": 0}), &monitors)
            .unwrap_err();
        assert_eq!(err.code, "PARAM_INVALID");
    }

    #[test]
    fn 虚拟桌面范围由显示器布局并集推导() {
        let monitors = vec![
            test_monitor(0, 0, 0, 2560, 1440, true, 144),
            test_monitor(1, -1920, 120, 1920, 1080, false, 96),
        ];
        let vs = virtual_screen_from_monitors(&monitors).unwrap();
        assert_eq!((vs.x, vs.y, vs.w, vs.h), (-1920, 0, 4480, 1440));
        assert!(virtual_screen_from_monitors(&[]).is_none());
    }

    #[test]
    fn 截屏回执带显示器布局_dpi_与裁剪后原点() {
        let monitors = vec![
            test_monitor(0, 0, 0, 2560, 1440, true, 144),
            test_monitor(1, -1920, 0, 1920, 1080, false, 96),
        ];
        let frame = CapturedFrame {
            width: 800,
            height: 600,
            rgba: Vec::new(),
            source_x: 120,
            source_y: 80,
        };
        let meta = screenshot_meta(&monitors[1], &monitors, &frame);
        assert_eq!(meta["displayIndex"], 1);
        assert_eq!(meta["origin"]["x"], -1800);
        assert_eq!(meta["origin"]["y"], 80);
        assert_eq!(meta["coordinateSpace"], "virtual-desktop-physical-pixels");
        assert_eq!(meta["displays"].as_array().map(Vec::len), Some(2));
        assert_eq!(meta["display"]["scalePercent"], 100);
        assert_eq!(meta["displays"][0]["workWidth"], 2560);
        let merged = attach_meta(json!({"screenshot": "abc", "width": 800}), &meta);
        assert_eq!(merged["screenshot"], "abc");
        assert_eq!(merged["displayIndex"], 1);
    }

    #[test]
    fn 动作统计累计结果_均值_p95_成功率与排序() {
        let mut screenshot = ActionMetric::default();
        for ms in [10u64, 20, 30, 40, 1000] {
            screenshot.record("ok", ms);
        }
        screenshot.record("failed", 100);
        let mut click = ActionMetric::default();
        click.record("blocked", 5);
        click.record("declined", 6);
        click.record("timed_out", 7);
        let mut metrics = HashMap::new();
        metrics.insert("screenshot_screen".to_string(), screenshot);
        metrics.insert("mouse_click".to_string(), click);

        let value = metrics_json_from(&metrics, 1234);
        assert_eq!(value["sinceMs"], 1234);
        assert_eq!(value["total"], 9);
        assert_eq!(value["ok"], 5);
        assert_eq!(value["blocked"], 1);
        assert_eq!(value["declined"], 1);
        assert_eq!(value["timedOut"], 1);
        assert_eq!(value["failed"], 1);
        assert_eq!(value["avgMs"], 135);
        assert_eq!(value["p95Ms"], 1000);
        assert_eq!(value["maxMs"], 1000);
        assert_eq!(value["successRate"], 55.6);
        let rows = value["actions"].as_array().unwrap();
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0]["action"], "screenshot_screen");
        assert_eq!(rows[0]["label"], "截屏");
        assert_eq!(rows[0]["avgMs"], 200);
        assert_eq!(rows[0]["p95Ms"], 1000);
        assert_eq!(rows[0]["successRate"], 83.3);
        assert_eq!(rows[1]["action"], "mouse_click");
        assert_eq!(rows[1]["label"], "点击鼠标");
        assert_eq!(rows[1]["blocked"], 1);
        assert_eq!(rows[1]["timedOut"], 1);
        assert_eq!(rows[1]["successRate"], 0.0);
        assert_eq!(metrics_json_from(&HashMap::new(), 0)["total"], 0);
    }

    #[test]
    fn 动作统计样本只保留最近二百五十六条且空样本为零() {
        let mut metric = ActionMetric::default();
        for ms in 1..=300u64 {
            metric.record("ok", ms);
        }
        assert_eq!(metric.total, 300);
        assert_eq!(metric.samples.len(), METRIC_SAMPLE_CAP);
        assert_eq!(metric.samples.first().copied(), Some(45));
        assert_eq!(metric.samples.last().copied(), Some(300));
        assert_eq!(percentile_ms(&[], 95), 0);
        assert_eq!(percentile_ms(&[42], 95), 42);
        assert_eq!(percentile_ms(&[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95), 10);
    }

    #[test]
    fn 模型用量汇总真实字段且缺报成本保持空() {
        let mut stats = ModelUsageStats::default();
        let empty = stats.to_json();
        assert_eq!(empty["calls"], 0);
        assert_eq!(empty["totalTokens"], 0);
        assert_eq!(empty["avgDurationMs"], 0);
        assert!(empty["costUsd"].is_null());
        assert_eq!(empty["lastModel"], "");

        stats.record(
            120,
            30,
            None,
            Some(12),
            Some(800),
            Some(200),
            None,
            Some(" deepseek-v4-flash "),
            10_000,
        );
        stats.record(
            200,
            50,
            Some(260),
            None,
            Some(1200),
            None,
            Some(0.0012),
            Some("qwen3.5:4b"),
            11_000,
        );
        let value = stats.to_json();
        assert_eq!(value["sinceMs"], 10_000);
        assert_eq!(value["calls"], 2);
        assert_eq!(value["promptTokens"], 320);
        assert_eq!(value["completionTokens"], 80);
        assert_eq!(value["totalTokens"], 150 + 260);
        assert_eq!(value["reasoningTokens"], 12);
        assert_eq!(value["reasoningReportedCalls"], 1);
        assert_eq!(value["avgDurationMs"], 1000);
        assert_eq!(value["p95DurationMs"], 1200);
        assert_eq!(value["durationSamples"], 2);
        assert_eq!(value["avgFirstTokenMs"], 200);
        assert_eq!(value["firstTokenSamples"], 1);
        assert_eq!(value["costReportedCalls"], 1);
        assert_eq!(value["costMissingCalls"], 1);
        assert_eq!(value["costUsd"], 0.0012);
        assert_eq!(value["lastModel"], "qwen3.5:4b");

        let mut only_missing = ModelUsageStats::default();
        only_missing.record(1, 1, Some(2), None, None, None, Some(f64::NAN), None, 1);
        assert!(only_missing.to_json()["costUsd"].is_null());
        assert_eq!(only_missing.to_json()["costMissingCalls"], 1);
    }

    #[test]
    fn 本地快捷口令统计记录命中成功未执行与多步链() {
        let mut usage = QuickCommandUsage::default();
        let empty = usage.to_json();
        assert_eq!(empty["total"], 0);
        assert_eq!(empty["ok"], 0);
        assert_eq!(empty["notExecuted"], 0);
        assert_eq!(empty["chains"], 0);
        assert_eq!(empty["lastKind"], "");
        assert_eq!(empty["lastOutcome"], "");

        usage.record("launch_app", "ok", false);
        usage.record("scroll", "not_executed", false);
        usage.record("chain", "partial", true);
        let value = usage.to_json();
        assert_eq!(value["total"], 3);
        assert_eq!(value["ok"], 1);
        assert_eq!(value["notExecuted"], 2);
        assert_eq!(value["chains"], 1);
        assert_eq!(value["lastKind"], "chain");
        assert_eq!(value["lastOutcome"], "partial");
    }

    #[test]
    fn 双击Esc在一秒窗内触发且过期后重新计时() {
        let start = Instant::now();
        let mut last = None;
        assert!(!note_double_escape_press(&mut last, start));
        assert!(!note_double_escape_press(
            &mut last,
            start + Duration::from_millis(1001)
        ));
        assert!(note_double_escape_press(
            &mut last,
            start + Duration::from_millis(2001)
        ));
        assert!(last.is_none());
        assert!(!note_double_escape_press(
            &mut last,
            start + Duration::from_millis(2002)
        ));
        assert!(note_double_escape_press(
            &mut last,
            start + Duration::from_millis(3002)
        ));
    }

    /// 真实桌面端到端验收(默认忽略,需交互桌面与真实鼠标):起一个独立进程的
    /// WinForms 两按钮窗口「文件」「归档」,由 `drag_label` 经 UIAutomation 找控件并通过
    /// SendInput 真拖一次,确认目标按钮收到 OLE 拖放数据。
    #[test]
    #[ignore = "真实桌面端到端验收:需要交互桌面与真实鼠标,按需手动运行"]
    fn 按标签拖拽真实窗口端到端验收() {
        use std::os::windows::process::CommandExt;
        use std::process::{Command, Stdio};
        use std::time::{Duration, Instant};

        let stamp = now_ms();
        let log_path = std::env::temp_dir().join(format!("ihui-drag-label-e2e-{stamp}.log"));
        let err_path = std::env::temp_dir().join(format!("ihui-drag-label-e2e-{stamp}.err"));
        let script_path = std::env::temp_dir().join(format!("ihui-drag-label-e2e-{stamp}.ps1"));
        let script = r#"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class IhuiDragFixture {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr hWnd, bool altTab);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmdShow);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint attach, uint attachTo, bool on);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    public static void Activate(IntPtr hwnd) {
        IntPtr fg = GetForegroundWindow();
        if (fg == hwnd) return;
        uint pid;
        uint fgThread = GetWindowThreadProcessId(fg, out pid);
        uint cur = GetCurrentThreadId();
        AttachThreadInput(cur, fgThread, true);
        ShowWindow(hwnd, 5);
        BringWindowToTop(hwnd);
        SetForegroundWindow(hwnd);
        AttachThreadInput(cur, fgThread, false);
        if (GetForegroundWindow() != hwnd) {
            keybd_event(0x12, 0, 0, UIntPtr.Zero);
            SetForegroundWindow(hwnd);
            keybd_event(0x12, 0, 2, UIntPtr.Zero);
        }
        if (GetForegroundWindow() != hwnd) SwitchToThisWindow(hwnd, true);
    }
}
"@
$script:logFile = '__LOG__'
$script:focus = { [IhuiDragFixture]::Activate($script:form.Handle) }
$script:form = New-Object System.Windows.Forms.Form
$script:form.Text = 'IHUI拖拽验收'
$script:form.StartPosition = 'Manual'
$script:form.Location = New-Object System.Drawing.Point(260, 180)
$script:form.ClientSize = New-Object System.Drawing.Size(640, 320)
$script:form.TopMost = $true
$script:from = New-Object System.Windows.Forms.Button
$script:from.Text = '文件'
$script:from.Location = New-Object System.Drawing.Point(80, 110)
$script:from.Size = New-Object System.Drawing.Size(170, 76)
$script:to = New-Object System.Windows.Forms.Button
$script:to.Text = '归档'
$script:to.Location = New-Object System.Drawing.Point(390, 110)
$script:to.Size = New-Object System.Drawing.Size(170, 76)
$script:to.AllowDrop = $true
$script:form.Controls.Add($script:from)
$script:form.Controls.Add($script:to)
$script:from.Add_MouseDown({
    param($sender, $e)
    Add-Content -Encoding UTF8 -LiteralPath $script:logFile "DOWN:$($e.Button)"
    try { [void]$sender.DoDragDrop('文件', [System.Windows.Forms.DragDropEffects]::Move) }
    catch { Add-Content -Encoding UTF8 -LiteralPath $script:logFile "ERR:$_"; $script:form.Close() }
})
$script:to.Add_DragEnter({
    param($sender, $e)
    if ($e.Data.GetDataPresent([System.Windows.Forms.DataFormats]::UnicodeText)) {
        $e.Effect = [System.Windows.Forms.DragDropEffects]::Move
    }
})
$script:to.Add_DragDrop({
    param($sender, $e)
    try {
        $value = $e.Data.GetData([System.Windows.Forms.DataFormats]::UnicodeText)
        Add-Content -Encoding UTF8 -LiteralPath $script:logFile "DROP:$value"
    } catch { Add-Content -Encoding UTF8 -LiteralPath $script:logFile "DROP_ERR:$_" }
    $script:form.Close()
})
$script:form.Add_Shown({
    $script:form.Activate()
    & $script:focus
    Add-Content -Encoding UTF8 -LiteralPath $script:logFile 'READY'
})
$script:focusTimer = New-Object System.Windows.Forms.Timer
$script:focusTimer.Interval = 250
$script:focusTimer.Add_Tick({ & $script:focus })
$script:focusTimer.Start()
$script:watch = New-Object System.Windows.Forms.Timer
$script:watch.Interval = 12000
$script:watch.Add_Tick({
    Add-Content -Encoding UTF8 -LiteralPath $script:logFile 'TIMEOUT'
    $script:watch.Stop()
    $script:form.Close()
})
$script:watch.Start()
[System.Windows.Forms.Application]::Run($script:form)
"#.replace("__LOG__", &log_path.to_string_lossy().replace('\\', "/"));
        let mut script_bytes = vec![0xEF, 0xBB, 0xBF];
        script_bytes.extend_from_slice(script.as_bytes());
        std::fs::write(&script_path, script_bytes).expect("写入拖拽验收夹具脚本");
        let stderr_file = std::fs::File::create(&err_path).expect("创建夹具错误日志");
        let mut child = Command::new("C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe")
            .args([
                "-NoProfile",
                "-STA",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
            ])
            .arg(&script_path)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::from(stderr_file))
            .creation_flags(0x0800_0000)
            .spawn()
            .expect("启动拖拽验收夹具");
        let read_log = || std::fs::read_to_string(&log_path).unwrap_or_default();
        let deadline = Instant::now() + Duration::from_secs(8);
        while !read_log().contains("READY") && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(100));
        }
        let ready_log = read_log();
        assert!(
            ready_log.contains("READY"),
            "夹具窗口未就绪:log={ready_log} err={}",
            std::fs::read_to_string(&err_path).unwrap_or_default()
        );
        // 等夹具成为外部前台窗口并被 UIA 识别出两个按钮。
        let mut located = false;
        let mut last_probe = String::new();
        let locate_deadline = Instant::now() + Duration::from_secs(5);
        while Instant::now() < locate_deadline {
            match tauri::async_runtime::block_on(resolve_uia_elements()) {
                Ok(elements) => {
                    last_probe = format!(
                        "elements={:?}",
                        elements.iter().map(|e| e.name.as_str()).collect::<Vec<_>>()
                    );
                    if elements.iter().any(|e| e.name == "文件") && elements.iter().any(|e| e.name == "归档") {
                        located = true;
                        break;
                    }
                }
                Err(err) => last_probe = format!("{} {}", err.code, err.message),
            }
            std::thread::sleep(Duration::from_millis(150));
        }
        if !located {
            let _ = child.kill();
            let _ = child.wait();
            let fg = unsafe { GetForegroundWindow() };
            let (title, app) = current_target_window();
            panic!("未在前台窗口找到「文件」「归档」控件:fg={fg:?} title={title} app={app} probe={last_probe} log={} err={}", read_log(), std::fs::read_to_string(&err_path).unwrap_or_default());
        }
        let result = tauri::async_runtime::block_on(drag_label(
            &json!({"fromLabel": "文件", "toLabel": "归档", "durationMs": 450}),
            0,
        ));
        let receipt = match result {
            Ok(value) => value,
            Err(err) => {
                let _ = child.kill();
                let _ = child.wait();
                panic!("drag_label 失败:{} {}", err.code, err.message);
            }
        };
        let drop_deadline = Instant::now() + Duration::from_secs(4);
        while !read_log().contains("DROP:文件") && Instant::now() < drop_deadline {
            std::thread::sleep(Duration::from_millis(100));
        }
        let final_log = read_log();
        let exit_deadline = Instant::now() + Duration::from_secs(3);
        while Instant::now() < exit_deadline && matches!(child.try_wait(), Ok(None)) {
            std::thread::sleep(Duration::from_millis(50));
        }
        let _ = child.kill();
        let _ = child.wait();
        let _ = std::fs::remove_file(&log_path);
        let _ = std::fs::remove_file(&err_path);
        let _ = std::fs::remove_file(&script_path);
        eprintln!("drag_label e2e receipt={receipt} log={final_log}");
        assert_eq!(receipt["dragged"], "文件");
        assert_eq!(receipt["toLabel"], "归档");
        assert_eq!(receipt["fromControlType"], "按钮");
        assert_eq!(receipt["toControlType"], "按钮");
        assert_eq!(receipt["button"], "left");
        assert!(final_log.contains("DOWN:Left"), "源按钮未收到真实按下: {final_log}");
        assert!(final_log.contains("DROP:文件"), "目标按钮未收到拖放数据: {final_log}");
    }

    /// 真实桌面端到端验收(默认忽略,需交互桌面):起一个独立进程的 WinForms 窗口,
    /// 先走本地口令「把窗口居中」验证居中到当前显示器工作区,再走「把窗口向右移 120」
    /// 与「窗口向上移 40」验证相对移动,并回读真实窗口矩形确认系统位置确实变了。
    #[test]
    #[ignore = "真实桌面端到端验收:需要交互桌面,按需手动运行"]
    fn 窗口居中与相对移动真实窗口端到端验收() {
        use std::os::windows::process::CommandExt;
        use std::process::{Command, Stdio};
        use std::time::{Duration, Instant};

        let stamp = now_ms();
        let log_path = std::env::temp_dir().join(format!("ihui-window-center-e2e-{stamp}.log"));
        let err_path = std::env::temp_dir().join(format!("ihui-window-center-e2e-{stamp}.err"));
        let script_path = std::env::temp_dir().join(format!("ihui-window-center-e2e-{stamp}.ps1"));
        let script = r#"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class IhuiWindowFixture {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr hWnd, bool altTab);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmdShow);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint attach, uint attachTo, bool on);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    public static void Activate(IntPtr hwnd) {
        IntPtr fg = GetForegroundWindow();
        if (fg == hwnd) return;
        uint pid;
        uint fgThread = GetWindowThreadProcessId(fg, out pid);
        uint cur = GetCurrentThreadId();
        AttachThreadInput(cur, fgThread, true);
        ShowWindow(hwnd, 5);
        BringWindowToTop(hwnd);
        SetForegroundWindow(hwnd);
        AttachThreadInput(cur, fgThread, false);
        if (GetForegroundWindow() != hwnd) {
            keybd_event(0x12, 0, 0, UIntPtr.Zero);
            SetForegroundWindow(hwnd);
            keybd_event(0x12, 0, 2, UIntPtr.Zero);
        }
        if (GetForegroundWindow() != hwnd) SwitchToThisWindow(hwnd, true);
    }
    public static string RectOf(IntPtr hwnd) {
        RECT r;
        if (!GetWindowRect(hwnd, out r)) return "ERR";
        return r.Left + "," + r.Top + "," + (r.Right - r.Left) + "," + (r.Bottom - r.Top);
    }
}
"@
$script:logFile = '__LOG__'
$script:focus = { [IhuiWindowFixture]::Activate($script:form.Handle) }
$script:form = New-Object System.Windows.Forms.Form
$script:form.Text = 'IHUI窗口布局验收'
$script:form.StartPosition = 'Manual'
$script:form.Location = New-Object System.Drawing.Point(120, 120)
$script:form.ClientSize = New-Object System.Drawing.Size(520, 360)
$script:form.TopMost = $true
$script:form.Add_Shown({
    $script:form.Activate()
    & $script:focus
    Add-Content -Encoding UTF8 -LiteralPath $script:logFile 'READY'
})
$script:focusTimer = New-Object System.Windows.Forms.Timer
$script:focusTimer.Interval = 250
$script:focusTimer.Add_Tick({
    & $script:focus
    Add-Content -Encoding UTF8 -LiteralPath $script:logFile ("RECT:" + [IhuiWindowFixture]::RectOf($script:form.Handle))
})
$script:focusTimer.Start()
$script:watch = New-Object System.Windows.Forms.Timer
$script:watch.Interval = 18000
$script:watch.Add_Tick({ $script:watch.Stop(); $script:form.Close() })
$script:watch.Start()
[System.Windows.Forms.Application]::Run($script:form)
"#.replace("__LOG__", &log_path.to_string_lossy().replace('\\', "/"));
        let mut script_bytes = vec![0xEF, 0xBB, 0xBF];
        script_bytes.extend_from_slice(script.as_bytes());
        std::fs::write(&script_path, script_bytes).expect("写入窗口布局验收夹具脚本");
        let stderr_file = std::fs::File::create(&err_path).expect("创建夹具错误日志");
        let mut child = Command::new("C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe")
            .args([
                "-NoProfile",
                "-STA",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
            ])
            .arg(&script_path)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::from(stderr_file))
            .creation_flags(0x0800_0000)
            .spawn()
            .expect("启动窗口布局验收夹具");
        let read_log = || std::fs::read_to_string(&log_path).unwrap_or_default();
        let deadline = Instant::now() + Duration::from_secs(8);
        while !read_log().contains("READY") && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(100));
        }
        let ready_log = read_log();
        let mut fg_ready = false;
        let fg_deadline = Instant::now() + Duration::from_secs(6);
        let mut last_title = String::new();
        while Instant::now() < fg_deadline {
            let fg = unsafe { GetForegroundWindow() };
            last_title = window_title_text(fg);
            if last_title == "IHUI窗口布局验收" {
                fg_ready = true;
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        if !ready_log.contains("READY") || !fg_ready {
            let _ = child.kill();
            let _ = child.wait();
            let _ = std::fs::remove_file(&script_path);
            panic!(
                "夹具窗口未就绪:ready={ready_log} fg_title={last_title} err={}",
                std::fs::read_to_string(&err_path).unwrap_or_default()
            );
        }
        let active = || {
            crate::desktop_quick_commands::parse_chain("把窗口居中")
                .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()))
                .expect("本地口令应解析为桌面动作")
        };
        let (center_action, center_params) = active();
        let center_result = move_window(&center_params);
        let relative_result = crate::desktop_quick_commands::parse_chain("把窗口向右移 120")
            .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()))
            .ok_or_else(|| (String::new(), Value::Null));
        let (relative_action, relative_params) = match relative_result {
            Ok(pair) => pair,
            Err(_) => {
                let _ = child.kill();
                let _ = child.wait();
                panic!("「把窗口向右移 120」未解析成桌面动作");
            }
        };
        let relative_move_result = move_window(&relative_params);
        let up_result = crate::desktop_quick_commands::parse_chain("窗口向上移 40")
            .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let up_exec = match up_result {
            Some((_, params)) => {
                Some(move_window(&params))
            }
            None => None,
        };
        let primary_exec = crate::desktop_quick_commands::parse_chain("把窗口移到主屏")
            .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let primary_exec = match primary_exec {
            Some((action, params)) => Some((action, move_window(&params))),
            None => None,
        };
        let resize_exec = crate::desktop_quick_commands::parse_chain("把窗口加宽 120，加高 80")
            .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let resize_exec = match resize_exec {
            Some((action, params)) => Some((action, move_window(&params))),
            None => None,
        };
        let layout_center_exec = crate::desktop_quick_commands::parse_chain("把窗口居中并设为 700 500")
            .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let layout_center_exec = match layout_center_exec {
            Some((action, params)) => Some((action, move_window(&params))),
            None => None,
        };
        let layout_monitor_exec =
            crate::desktop_quick_commands::parse_chain("把窗口移到主屏，大小设为 760 520")
                .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let layout_monitor_exec = match layout_monitor_exec {
            Some((action, params)) => Some((action, move_window(&params))),
            None => None,
        };
        let anchor_edge_exec =
            crate::desktop_quick_commands::parse_chain("把窗口对齐到屏幕右边")
                .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let anchor_edge_exec = match anchor_edge_exec {
            Some((action, params)) => Some((action, move_window(&params))),
            None => None,
        };
        let anchor_corner_exec =
            crate::desktop_quick_commands::parse_chain("把窗口对齐到屏幕右下角")
                .and_then(|commands| commands.first().and_then(|cmd| cmd.to_desktop_action()));
        let anchor_corner_exec = match anchor_corner_exec {
            Some((action, params)) => Some((action, move_window(&params))),
            None => None,
        };
        let monitors = crate::remote::capture::list_monitors();
        let centered = match &center_result {
            Ok(value) => value.clone(),
            Err(_) => Value::Null,
        };
        let width = centered["width"].as_i64().unwrap_or(0) as i32;
        let height = centered["height"].as_i64().unwrap_or(0) as i32;
        let initial_x = centered["x"].as_i64().unwrap_or(0) as i32;
        let initial_y = centered["y"].as_i64().unwrap_or(0) as i32;
        let work = monitor_work_area_for_window(&monitors, (initial_x, initial_y, width.max(100), height.max(100)));
        let after_rect = unsafe {
            let fg = GetForegroundWindow();
            let mut rect = RECT::default();
            let _ = GetWindowRect(fg, &mut rect);
            (rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top)
        };
        let _ = child.kill();
        let _ = child.wait();
        let _ = std::fs::remove_file(&log_path);
        let _ = std::fs::remove_file(&err_path);
        let _ = std::fs::remove_file(&script_path);
        assert_eq!(center_action, "move_window");
        let centered_receipt = match center_result {
            Ok(value) => value,
            Err(err) => panic!("居中执行失败:{} {}", err.code, err.message),
        };
        let relative_receipt = match relative_move_result {
            Ok(value) => value,
            Err(err) => panic!("相对移动执行失败:{} {}", err.code, err.message),
        };
        let up_receipt = match up_exec {
            Some(Ok(value)) => value,
            Some(Err(err)) => panic!("向上移动执行失败:{} {}", err.code, err.message),
            None => panic!("「窗口向上移 40」未解析成桌面动作"),
        };
        let (primary_action, primary_receipt) = match primary_exec {
            Some((action, Ok(value))) => (action, value),
            Some((_, Err(err))) => panic!("移到主屏执行失败:{} {}", err.code, err.message),
            None => panic!("「把窗口移到主屏」未解析成桌面动作"),
        };
        let (resize_action, resize_receipt) = match resize_exec {
            Some((action, Ok(value))) => (action, value),
            Some((_, Err(err))) => panic!("相对改大小执行失败:{} {}", err.code, err.message),
            None => panic!("「把窗口加宽 120，加高 80」未解析成桌面动作"),
        };
        let (layout_center_action, layout_center_receipt) = match layout_center_exec {
            Some((action, Ok(value))) => (action, value),
            Some((_, Err(err))) => panic!("居中并设大小执行失败:{} {}", err.code, err.message),
            None => panic!("「把窗口居中并设为 700 500」未解析成桌面动作"),
        };
        let (layout_monitor_action, layout_monitor_receipt) = match layout_monitor_exec {
            Some((action, Ok(value))) => (action, value),
            Some((_, Err(err))) => panic!("移到主屏并设大小执行失败:{} {}", err.code, err.message),
            None => panic!("「把窗口移到主屏，大小设为 760 520」未解析成桌面动作"),
        };
        let (anchor_edge_action, anchor_edge_receipt) = match anchor_edge_exec {
            Some((action, Ok(value))) => (action, value),
            Some((_, Err(err))) => panic!("贴边对齐执行失败:{} {}", err.code, err.message),
            None => panic!("「把窗口对齐到屏幕右边」未解析成桌面动作"),
        };
        let (anchor_corner_action, anchor_corner_receipt) = match anchor_corner_exec {
            Some((action, Ok(value))) => (action, value),
            Some((_, Err(err))) => panic!("四角对齐执行失败:{} {}", err.code, err.message),
            None => panic!("「把窗口对齐到屏幕右下角」未解析成桌面动作"),
        };
        let work = work.expect("应能取到窗口所在显示器工作区");
        let expected_x = work.0 + (work.2 - width).max(0) / 2;
        let expected_y = work.1 + (work.3 - height).max(0) / 2;
        let primary_monitor = select_display(&monitors, None).expect("应有主显示器");
        let primary_work = monitor_work_area(&primary_monitor);
        let expected_primary_x = primary_work.0 + (primary_work.2 - width).max(0) / 2;
        let expected_primary_y = primary_work.1 + (primary_work.3 - height).max(0) / 2;
        let expected_center_layout_x = primary_work.0 + (primary_work.2 - 700).max(0) / 2;
        let expected_center_layout_y = primary_work.1 + (primary_work.3 - 500).max(0) / 2;
        let expected_monitor_layout_x = primary_work.0 + (primary_work.2 - 760).max(0) / 2;
        let expected_monitor_layout_y = primary_work.1 + (primary_work.3 - 520).max(0) / 2;
        let expected_anchor_right_x = primary_work.0 + (primary_work.2 - 760).max(0);
        let expected_anchor_bottom_y = primary_work.1 + (primary_work.3 - 520).max(0);
        eprintln!(
            "window layout e2e center={centered_receipt} relative={relative_receipt} up={up_receipt} primary={primary_receipt} resize={resize_receipt} layoutCenter={layout_center_receipt} layoutMonitor={layout_monitor_receipt} anchorEdge={anchor_edge_receipt} anchorCorner={anchor_corner_receipt} rect={after_rect:?}"
        );
        assert_eq!(centered_receipt["center"], true);
        assert_eq!(centered_receipt["x"].as_i64(), Some(expected_x as i64));
        assert_eq!(centered_receipt["y"].as_i64(), Some(expected_y as i64));
        assert_eq!(relative_action, "move_window");
        assert_eq!(relative_receipt["dx"], 120);
        assert_eq!(
            relative_receipt["x"].as_i64(),
            Some(expected_x as i64 + 120)
        );
        assert_eq!(relative_receipt["y"].as_i64(), Some(expected_y as i64));
        assert_eq!(up_receipt["dy"], -40);
        assert_eq!(up_receipt["y"].as_i64(), Some(expected_y as i64 - 40));
        assert_eq!(up_receipt["width"], centered_receipt["width"]);
        assert_eq!(up_receipt["height"], centered_receipt["height"]);
        assert_eq!(primary_action, "move_window");
        assert_eq!(primary_receipt["monitor"], "primary");
        assert_eq!(
            primary_receipt["targetDisplayIndex"].as_u64(),
            Some(primary_monitor.index as u64)
        );
        assert_eq!(primary_receipt["x"].as_i64(), Some(expected_primary_x as i64));
        assert_eq!(primary_receipt["y"].as_i64(), Some(expected_primary_y as i64));
        assert_eq!(resize_action, "move_window");
        assert_eq!(resize_receipt["dw"], 120);
        assert_eq!(resize_receipt["dh"], 80);
        assert_eq!(resize_receipt["x"], primary_receipt["x"]);
        assert_eq!(resize_receipt["y"], primary_receipt["y"]);
        assert_eq!(
            resize_receipt["width"].as_i64(),
            Some(centered_receipt["width"].as_i64().unwrap() + 120)
        );
        assert_eq!(
            resize_receipt["height"].as_i64(),
            Some(centered_receipt["height"].as_i64().unwrap() + 80)
        );
        assert_eq!(layout_center_action, "move_window");
        assert_eq!(layout_center_receipt["center"], true);
        assert_eq!(layout_center_receipt["width"], 700);
        assert_eq!(layout_center_receipt["height"], 500);
        assert_eq!(
            layout_center_receipt["x"].as_i64(),
            Some(expected_center_layout_x as i64)
        );
        assert_eq!(
            layout_center_receipt["y"].as_i64(),
            Some(expected_center_layout_y as i64)
        );
        assert_eq!(layout_monitor_action, "move_window");
        assert_eq!(layout_monitor_receipt["monitor"], "primary");
        assert_eq!(layout_monitor_receipt["width"], 760);
        assert_eq!(layout_monitor_receipt["height"], 520);
        assert_eq!(
            layout_monitor_receipt["x"].as_i64(),
            Some(expected_monitor_layout_x as i64)
        );
        assert_eq!(
            layout_monitor_receipt["y"].as_i64(),
            Some(expected_monitor_layout_y as i64)
        );
        assert_eq!(anchor_edge_action, "move_window");
        assert_eq!(anchor_edge_receipt["anchor"], "right");
        assert_eq!(anchor_edge_receipt["width"], 760);
        assert_eq!(anchor_edge_receipt["height"], 520);
        assert_eq!(
            anchor_edge_receipt["x"].as_i64(),
            Some(expected_anchor_right_x as i64)
        );
        assert_eq!(
            anchor_edge_receipt["y"].as_i64(),
            Some(expected_monitor_layout_y as i64)
        );
        assert_eq!(anchor_corner_action, "move_window");
        assert_eq!(anchor_corner_receipt["anchor"], "bottom-right");
        assert_eq!(anchor_corner_receipt["width"], 760);
        assert_eq!(anchor_corner_receipt["height"], 520);
        assert_eq!(
            anchor_corner_receipt["x"].as_i64(),
            Some(expected_anchor_right_x as i64)
        );
        assert_eq!(
            anchor_corner_receipt["y"].as_i64(),
            Some(expected_anchor_bottom_y as i64)
        );
        // 回读真实窗口矩形,确认 SetWindowPos 确实把窗口改到了目标尺寸与位置(允许 2px 边框误差)。
        assert!((after_rect.0 - anchor_corner_receipt["x"].as_i64().unwrap() as i32).abs() <= 2);
        assert!((after_rect.1 - anchor_corner_receipt["y"].as_i64().unwrap() as i32).abs() <= 2);
        assert!((after_rect.2 - anchor_corner_receipt["width"].as_i64().unwrap() as i32).abs() <= 2);
        assert!((after_rect.3 - anchor_corner_receipt["height"].as_i64().unwrap() as i32).abs() <= 2);
    }

    /// 真实 WGC 看屏验收(默认忽略):确认真实屏幕纹理能直接进 D3D11 VideoProcessor + NVENC,
    /// 产出带关键帧标记的 H.264 码流,而不是悄悄回落到逐帧 JPEG。
    #[test]
    #[ignore = "真实看屏硬件编码验收:需要交互桌面、NVIDIA NVENC 与 IHUI_DESKTOP_COMPUTER_CONTROL=1 / IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E=1"]
    fn real_watch_video_uses_nvenc_h264_keyframe() {
        if std::env::var("IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E").as_deref() != Ok("1") {
            return;
        }
        assert!(
            crate::computer_control_enabled(),
            "真实看屏验收需要 IHUI_DESKTOP_COMPUTER_CONTROL=1"
        );
        let mut stream = WatchCaptureStream::open_video(0).expect("打开真实视频看屏流");
        let deadline = Instant::now() + Duration::from_secs(15);
        let mut first_payload: Option<String> = None;
        while Instant::now() < deadline {
            match stream.poll_latest().expect("轮询真实看屏帧") {
                Some(frame) if frame.has_image => {
                    assert_eq!(frame.value["mime"], "video/h264");
                    assert_eq!(frame.value["codec"], "h264");
                    assert_eq!(frame.value["keyframe"].as_bool(), Some(true));
                    assert_eq!(frame.value["displayIndex"], 0);
                    let screenshot = frame.value["screenshot"]
                        .as_str()
                        .expect("H264 码流 base64");
                    assert!(!screenshot.is_empty());
                    first_payload = Some(frame.value.to_string());
                    break;
                }
                _ => std::thread::sleep(Duration::from_millis(10)),
            }
        }
        let payload = first_payload.expect("15 秒内未产出真实 WGC H.264 关键帧");
        if let Ok(path) = std::env::var("IHUI_WATCH_H264_DUMP_PATH") {
            if !path.trim().is_empty() {
                std::fs::write(path, payload).expect("写出真实看屏 H264 帧样本");
            }
        }
    }
}
