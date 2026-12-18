// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! IHUI 进程沙箱内核。
//!
//! 契约：给定一份 `SandboxSpec`，在操作系统级约束下执行一条命令，返回结构化结果。
//! 本层只做"内核强制"的三件事：资源上限（内存 / 进程数 / CPU 时间）、超时回收（连子树）、
//! 输出捕获（带字节上限）。策略编排、审批、审计仍留在 Python 侧，不在此处扩张。
//!
//! 依赖纪律：只依赖 serde_json（不启用 derive），避免 proc-macro 构建链——本机文件系统
//! 过滤驱动会锁住 proc-macro2 的 probe 目录，导致构建脚本自清失败。

use serde_json::{json, Map, Value};
use std::time::Instant;

/// 默认单流输出上限：256 KiB。
pub const DEFAULT_OUTPUT_LIMIT: usize = 256 * 1024;

fn default_output_limit() -> usize {
    DEFAULT_OUTPUT_LIMIT
}

/// 一次沙箱执行的输入契约。
#[derive(Debug, Clone)]
pub struct SandboxSpec {
    /// argv 形式；argv[0] 可为绝对路径或 PATH 中的名字。
    pub command: Vec<String>,
    /// 子进程工作目录；缺省继承调用方。
    pub cwd: Option<String>,
    /// 超时毫秒；0 表示不设超时。
    pub timeout_ms: u64,
    /// 单进程内存上限（字节）。
    pub memory_limit_bytes: Option<u64>,
    /// 整个 Job 内同时存活的进程数上限。
    pub active_process_limit: Option<u32>,
    /// 单进程用户态 CPU 时间上限（毫秒）。
    pub cpu_time_limit_ms: Option<u64>,
    /// 整个 Job 的内存上限（字节）。
    pub job_memory_limit_bytes: Option<u64>,
    /// stdout / stderr 各自最多保留的字节数；超出后继续排空但不再落盘。
    pub output_limit_bytes: usize,
    /// 是否用 CreateRestrictedToken 降权运行子进程（DISABLE_MAX_PRIVILEGE，
    /// 调用方已提升时追加 LUA_TOKEN）。默认 false，存量语义不变；启用后子进程
    /// 只剩 SeChangeNotifyPrivilege 等最小特权，且建进程失败绝不静默回退成全权。
    pub restrict_token: bool,
    /// 是否在受限令牌上再叠 LUA_TOKEN（降到标准用户）。默认 false：
    /// 本机实测 LUA 令牌会让子进程 0xC0000142 起不来，需调用方按宿主验证后显式开启。
    pub lua_token: bool,
    /// 是否把子进程令牌降到低完整性（Low IL）：未打 Low 标签的对象一律禁写。
    /// 需要 `restrict_token=true`，与 `lua_token` 互斥。
    pub low_integrity: bool,
    /// 允许写入的目录（绝对路径，必须存在）；仅 `low_integrity=true` 时生效。
    /// 运行期间给目录打 Low 强制标签，结束按原 SACL 还原。
    pub writable_paths: Vec<String>,
    /// 显式拒绝写入的目录（绝对路径，必须存在）。与可写根存在包含关系时
    /// 直接判非法（fail-closed），不做沉默取舍。
    pub denied_paths: Vec<String>,
    /// 子进程环境白名单（变量名）。非空时子进程不继承父环境，只注入名单内且
    /// 父进程确实持有的变量；空 = 保持继承语义。
    pub env_whitelist: Vec<String>,
}

impl Default for SandboxSpec {
    fn default() -> Self {
        Self {
            command: Vec::new(),
            cwd: None,
            timeout_ms: 0,
            memory_limit_bytes: None,
            active_process_limit: None,
            cpu_time_limit_ms: None,
            job_memory_limit_bytes: None,
            output_limit_bytes: default_output_limit(),
            restrict_token: false,
            lua_token: false,
            low_integrity: false,
            writable_paths: Vec::new(),
            denied_paths: Vec::new(),
            env_whitelist: Vec::new(),
        }
    }
}

impl SandboxSpec {
    /// 从 JSON 文本解析；字段名与结构见仓库 `rust/README`（内部契约）。
    pub fn from_json_str(raw: &str) -> Result<Self, String> {
        let value: Value = serde_json::from_str(raw).map_err(|e| format!("JSON 解析失败: {e}"))?;
        Self::from_value(&value)
    }

    pub fn from_value(value: &Value) -> Result<Self, String> {
        let obj = value
            .as_object()
            .ok_or_else(|| "spec 必须是 JSON 对象".to_string())?;

        let command = match obj.get("command") {
            Some(Value::Array(items)) => {
                let mut argv = Vec::with_capacity(items.len());
                for item in items {
                    argv.push(
                        item.as_str()
                            .ok_or_else(|| "command 每个元素必须是字符串".to_string())?
                            .to_string(),
                    );
                }
                argv
            }
            _ => return Err("command 必填且必须是字符串数组".to_string()),
        };

        let mut spec = SandboxSpec {
            command,
            ..Default::default()
        };
        spec.cwd = opt_string(obj, "cwd")?;
        spec.timeout_ms = opt_u64(obj, "timeout_ms")?.unwrap_or(0);
        spec.memory_limit_bytes = opt_u64(obj, "memory_limit_bytes")?;
        spec.active_process_limit = opt_u64(obj, "active_process_limit")?.map(|v| v as u32);
        spec.cpu_time_limit_ms = opt_u64(obj, "cpu_time_limit_ms")?;
        spec.job_memory_limit_bytes = opt_u64(obj, "job_memory_limit_bytes")?;
        spec.output_limit_bytes =
            opt_u64(obj, "output_limit_bytes")?.unwrap_or(DEFAULT_OUTPUT_LIMIT as u64) as usize;
        spec.restrict_token = opt_bool(obj, "restrict_token")?.unwrap_or(false);
        spec.lua_token = opt_bool(obj, "lua_token")?.unwrap_or(false);
        spec.low_integrity = opt_bool(obj, "low_integrity")?.unwrap_or(false);
        spec.writable_paths = opt_string_list(obj, "writable_paths")?.unwrap_or_default();
        spec.denied_paths = opt_string_list(obj, "denied_paths")?.unwrap_or_default();
        spec.env_whitelist = opt_string_list(obj, "env_whitelist")?.unwrap_or_default();
        Ok(spec)
    }
}

fn opt_string(obj: &Map<String, Value>, key: &str) -> Result<Option<String>, String> {
    match obj.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(s)) => Ok(Some(s.clone())),
        Some(_) => Err(format!("{key} 必须是字符串")),
    }
}

fn opt_bool(obj: &Map<String, Value>, key: &str) -> Result<Option<bool>, String> {
    match obj.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(Value::Bool(b)) => Ok(Some(*b)),
        Some(_) => Err(format!("{key} 必须是布尔值")),
    }
}

fn opt_string_list(obj: &Map<String, Value>, key: &str) -> Result<Option<Vec<String>>, String> {
    match obj.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(Value::Array(items)) => {
            let mut out = Vec::with_capacity(items.len());
            for item in items {
                out.push(
                    item.as_str()
                        .ok_or_else(|| format!("{key} 每个元素必须是字符串"))?
                        .to_string(),
                );
            }
            Ok(Some(out))
        }
        Some(_) => Err(format!("{key} 必须是字符串数组")),
    }
}

fn opt_u64(obj: &Map<String, Value>, key: &str) -> Result<Option<u64>, String> {    match obj.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(Value::Number(n)) => n
            .as_u64()
            .ok_or_else(|| format!("{key} 必须是非负整数"))
            .map(Some),
        Some(_) => Err(format!("{key} 必须是非负整数")),
    }
}

/// 一次沙箱执行的结果。
#[derive(Debug, Clone)]
pub struct SandboxOutcome {
    /// 进程退出码；超时统一为 124，拿不到退出码时为 None。
    pub exit_code: Option<i32>,
    /// 是否因超时被内核回收。
    pub timed_out: bool,
    pub stdout: String,
    pub stderr: String,
    pub stdout_truncated: bool,
    pub stderr_truncated: bool,
    /// 墙钟耗时（毫秒）。
    pub elapsed_ms: u64,
    /// Job 记录的进程内存峰值（字节，平台支持时给出）。
    pub peak_process_memory_bytes: Option<u64>,
    /// Job 当前/峰值进程数（平台支持时给出）。
    pub active_process_limit: Option<u32>,
    /// 实际生效的后端标识，便于审计与降级归因。
    pub backend: String,
}

impl SandboxOutcome {
    pub fn ok(&self) -> bool {
        !self.timed_out && self.exit_code == Some(0)
    }

    pub fn to_json(&self) -> Value {
        json!({
            "exit_code": self.exit_code,
            "timed_out": self.timed_out,
            "stdout": self.stdout,
            "stderr": self.stderr,
            "stdout_truncated": self.stdout_truncated,
            "stderr_truncated": self.stderr_truncated,
            "elapsed_ms": self.elapsed_ms,
            "peak_process_memory_bytes": self.peak_process_memory_bytes,
            "active_process_limit": self.active_process_limit,
            "backend": self.backend,
        })
    }
}

#[derive(Debug)]
pub enum SandboxError {
    /// 输入契约不合法。
    InvalidSpec(String),
    /// 平台层调用失败。
    Platform(String),
    /// 当前平台没有内核级后端。
    Unsupported(&'static str),
}

impl std::fmt::Display for SandboxError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SandboxError::InvalidSpec(m) => write!(f, "invalid spec: {m}"),
            SandboxError::Platform(m) => write!(f, "platform error: {m}"),
            SandboxError::Unsupported(m) => write!(f, "unsupported: {m}"),
        }
    }
}

impl std::error::Error for SandboxError {}

fn validate(spec: &SandboxSpec) -> Result<(), SandboxError> {
    if spec.command.is_empty() {
        return Err(SandboxError::InvalidSpec("command 不能为空".into()));
    }
    if let Some(0) = spec.active_process_limit {
        return Err(SandboxError::InvalidSpec(
            "active_process_limit 必须大于 0".into(),
        ));
    }
    if let Some(0) = spec.memory_limit_bytes {
        return Err(SandboxError::InvalidSpec(
            "memory_limit_bytes 必须大于 0".into(),
        ));
    }
    if let Some(0) = spec.job_memory_limit_bytes {
        return Err(SandboxError::InvalidSpec(
            "job_memory_limit_bytes 必须大于 0".into(),
        ));
    }
    if spec.output_limit_bytes == 0 {
        return Err(SandboxError::InvalidSpec(
            "output_limit_bytes 必须大于 0".into(),
        ));
    }
    if spec.lua_token && !spec.restrict_token {
        return Err(SandboxError::InvalidSpec(
            "lua_token 只能在 restrict_token=true 时使用".into(),
        ));
    }
    if spec.low_integrity && !spec.restrict_token {
        return Err(SandboxError::InvalidSpec(
            "low_integrity 需要 restrict_token=true（先降权再降完整性）".into(),
        ));
    }
    if spec.low_integrity && spec.lua_token {
        return Err(SandboxError::InvalidSpec(
            "low_integrity 与 lua_token 互斥".into(),
        ));
    }
    if !spec.writable_paths.is_empty() && !spec.low_integrity {
        return Err(SandboxError::InvalidSpec(
            "writable_paths 只在 low_integrity=true 时生效".into(),
        ));
    }
    if !spec.denied_paths.is_empty() && !spec.low_integrity {
        return Err(SandboxError::InvalidSpec(
            "denied_paths 只在 low_integrity=true 时生效".into(),
        ));
    }
    for path in spec.writable_paths.iter().chain(spec.denied_paths.iter()) {
        if !is_windows_absolute(path) {
            return Err(SandboxError::InvalidSpec(format!(
                "路径必须是绝对路径: {path}"
            )));
        }
        #[cfg(windows)]
        if !std::path::Path::new(path).exists() {
            return Err(SandboxError::InvalidSpec(format!("路径不存在: {path}")));
        }
    }
    for w in &spec.writable_paths {
        for d in &spec.denied_paths {
            if path_contains(d, w) {
                return Err(SandboxError::InvalidSpec(format!(
                    "拒绝路径包含可写根，语义冲突: {d} 覆盖 {w}"
                )));
            }
        }
    }
    for key in &spec.env_whitelist {
        if key.is_empty() || key.contains('=') || key.contains('\0') {
            return Err(SandboxError::InvalidSpec(format!(
                "env_whitelist 变量名非法: {key:?}"
            )));
        }
    }
    Ok(())
}

/// Windows 绝对路径判定（不依赖宿主平台，便于跨平台校验同一份 spec）。
fn is_windows_absolute(path: &str) -> bool {
    let bytes = path.as_bytes();
    (bytes.len() >= 3
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && (bytes[2] == b'\\' || bytes[2] == b'/'))
        || path.starts_with("\\\\")
}

fn normalize_path(path: &str) -> String {
    path.replace('/', "\\")
        .trim_end_matches('\\')
        .to_ascii_lowercase()
}

/// `outer` 是否包含 `inner`（含相等）。
fn path_contains(outer: &str, inner: &str) -> bool {
    let o = normalize_path(outer);
    let i = normalize_path(inner);
    i == o || i.starts_with(&format!("{o}\\"))
}

/// 在平台后端上执行一次沙箱命令。
pub fn run(spec: &SandboxSpec) -> Result<SandboxOutcome, SandboxError> {
    validate(spec)?;
    let started = Instant::now();
    let mut outcome = run_platform(spec)?;
    outcome.elapsed_ms = started.elapsed().as_millis() as u64;
    Ok(outcome)
}

#[cfg(windows)]
fn run_platform(spec: &SandboxSpec) -> Result<SandboxOutcome, SandboxError> {
    win::run(spec)
}

#[cfg(not(windows))]
fn run_platform(_spec: &SandboxSpec) -> Result<SandboxOutcome, SandboxError> {
    Err(SandboxError::Unsupported(
        "本版本只提供 Windows Job Object 后端；Linux/macOS 后端在后续里程碑接入",
    ))
}

#[cfg(windows)]
mod win;

#[cfg(windows)]
mod low_il;

/// Windows 命令行参数转义（按 MSVC 运行时解析规则）。
pub fn quote_arg(arg: &str) -> String {
    if !arg.is_empty() && !arg.contains([' ', '\t', '"']) {
        return arg.to_string();
    }
    let mut out = String::with_capacity(arg.len() + 2);
    out.push('"');
    let mut backslashes = 0usize;
    for ch in arg.chars() {
        match ch {
            '\\' => backslashes += 1,
            '"' => {
                out.push_str(&"\\".repeat(backslashes * 2 + 1));
                out.push('"');
                backslashes = 0;
            }
            _ => {
                if backslashes > 0 {
                    out.push_str(&"\\".repeat(backslashes));
                    backslashes = 0;
                }
                out.push(ch);
            }
        }
    }
    if backslashes > 0 {
        out.push_str(&"\\".repeat(backslashes * 2));
    }
    out.push('"');
    out
}

/// 把 argv 拼成单条 Windows 命令行。
pub fn build_command_line(command: &[String]) -> String {
    command
        .iter()
        .map(|a| quote_arg(a))
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quote_plain_arg() {
        assert_eq!(quote_arg("cmd.exe"), "cmd.exe");
    }

    #[test]
    fn quote_space_arg() {
        assert_eq!(quote_arg("a b"), "\"a b\"");
    }

    #[test]
    fn quote_trailing_backslash() {
        // 无空格/引号时不必加引号，反斜杠保持原样。
        assert_eq!(quote_arg("dir\\"), "dir\\");
        // 一旦需要引号，尾部反斜杠必须成对加倍。
        assert_eq!(quote_arg("a dir\\"), "\"a dir\\\\\"");
    }

    #[test]
    fn quote_embedded_quote() {
        assert_eq!(quote_arg("a\"b"), "\"a\\\"b\"");
    }

    #[test]
    fn rejects_empty_command() {
        let spec = SandboxSpec::default();
        assert!(matches!(validate(&spec), Err(SandboxError::InvalidSpec(_))));
    }

    #[test]
    fn builds_command_line() {
        let argv = vec!["cmd.exe".to_string(), "/c".to_string(), "echo hi".to_string()];
        assert_eq!(build_command_line(&argv), "cmd.exe /c \"echo hi\"");
    }

    #[test]
    fn parses_minimal_spec() {
        let spec = SandboxSpec::from_json_str(r#"{"command":["cmd.exe","/c","echo hi"]}"#)
            .expect("spec");
        assert_eq!(spec.command.len(), 3);
        assert_eq!(spec.timeout_ms, 0);
        assert_eq!(spec.output_limit_bytes, DEFAULT_OUTPUT_LIMIT);
    }

    #[test]
    fn parses_full_spec() {
        let raw = r#"{
            "command":["cmd.exe","/c","exit 0"],
            "timeout_ms":1000,
            "memory_limit_bytes":67108864,
            "active_process_limit":4,
            "cpu_time_limit_ms":5000,
            "output_limit_bytes":4096
        }"#;
        let spec = SandboxSpec::from_json_str(raw).expect("spec");
        assert_eq!(spec.timeout_ms, 1000);
        assert_eq!(spec.memory_limit_bytes, Some(64 * 1024 * 1024));
        assert_eq!(spec.active_process_limit, Some(4));
        assert_eq!(spec.output_limit_bytes, 4096);
    }

    #[test]
    fn rejects_bad_command_shape() {
        let err = SandboxSpec::from_json_str(r#"{"command":"cmd.exe"}"#).unwrap_err();
        assert!(err.contains("command"), "err={err}");
    }

    #[test]
    fn rejects_writable_paths_without_low_integrity() {
        let spec = SandboxSpec::from_json_str(
            r#"{"command":["cmd.exe"],"writable_paths":["C:\\Temp\\a"]}"#,
        )
        .expect("spec");
        let err = validate(&spec).unwrap_err();
        assert!(err.to_string().contains("low_integrity"), "err={err}");
    }

    #[test]
    fn allows_denied_inside_writable() {
        let base = std::env::temp_dir().join("ihui-lowil-unit");
        std::fs::create_dir_all(base.join("sub")).ok();
        let root = base.to_string_lossy().to_string();
        let spec = SandboxSpec {
            command: vec!["cmd.exe".into()],
            low_integrity: true,
            restrict_token: true,
            writable_paths: vec![root.clone()],
            denied_paths: vec![base.join("sub").to_string_lossy().to_string()],
            ..Default::default()
        };
        assert!(path_contains(&root, &format!("{root}\\sub")));
        assert!(!path_contains(&root, "C:\\Windows"));
        validate(&spec).expect("根内局部禁写应被接受");
    }

    #[test]
    fn rejects_denied_containing_writable_root() {
        let base = std::env::temp_dir().join("ihui-lowil-unit2");
        std::fs::create_dir_all(base.join("sub")).ok();
        let spec = SandboxSpec {
            command: vec!["cmd.exe".into()],
            low_integrity: true,
            restrict_token: true,
            writable_paths: vec![base.join("sub").to_string_lossy().to_string()],
            denied_paths: vec![base.to_string_lossy().to_string()],
            ..Default::default()
        };
        let err = validate(&spec).unwrap_err();
        assert!(err.to_string().contains("覆盖"), "err={err}");
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
