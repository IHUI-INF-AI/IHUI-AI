// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! IHUI 进程沙箱 · Linux 后端
//!
//! 与 Windows 版 `ihui-sandbox` 共用同一份 JSON 契约（command/cwd/timeout_ms/...），
//! 额外接受 `readable_paths` / `writable_paths` / `denied_paths` / `env_whitelist`。
//!
//! 语义（与 Python 侧 `SandboxPolicy` 对齐）：
//! - `denied_paths` 优先级最高，命中即拒绝；
//! - `readable_paths` 为空 = 不限制读取（此时 `denied_paths` 无法用内核表达，直接判非法）；
//! - `writable_paths` 为空 = 禁止一切写入；
//! - write ⊆ read 不变式：每条 writable 必须被某条 readable 覆盖。
//!
//! 安全原则：所有冲突一律 fail-closed（返回 InvalidSpec），绝不静默放行。

use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::time::Instant;

#[cfg(target_os = "linux")]
pub mod linux;

pub const DEFAULT_OUTPUT_LIMIT: usize = 256 * 1024;
pub const DEFAULT_TIMEOUT_MS: u64 = 30_000;

#[derive(Debug, Clone)]
pub struct SandboxSpec {
    pub command: Vec<String>,
    pub cwd: Option<String>,
    pub timeout_ms: u64,
    pub memory_limit_bytes: Option<u64>,
    pub active_process_limit: Option<u32>,
    pub cpu_time_limit_ms: Option<u64>,
    pub output_limit_bytes: usize,
    pub readable_paths: Vec<String>,
    pub writable_paths: Vec<String>,
    pub denied_paths: Vec<String>,
    pub env_whitelist: Vec<String>,
}

impl Default for SandboxSpec {
    fn default() -> Self {
        Self {
            command: Vec::new(),
            cwd: None,
            timeout_ms: DEFAULT_TIMEOUT_MS,
            memory_limit_bytes: None,
            active_process_limit: None,
            cpu_time_limit_ms: None,
            output_limit_bytes: DEFAULT_OUTPUT_LIMIT,
            readable_paths: Vec::new(),
            writable_paths: Vec::new(),
            denied_paths: Vec::new(),
            env_whitelist: Vec::new(),
        }
    }
}

#[derive(Debug, Clone)]
pub struct SandboxOutcome {
    pub exit_code: i32,
    pub timed_out: bool,
    pub stdout: String,
    pub stderr: String,
    pub stdout_truncated: bool,
    pub stderr_truncated: bool,
    pub elapsed_ms: u64,
    pub peak_process_memory_bytes: Option<u64>,
    pub active_process_limit: Option<u32>,
    pub backend: String,
}

impl SandboxOutcome {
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
    InvalidSpec(String),
    Platform(String),
    Unsupported(String),
}

impl std::fmt::Display for SandboxError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SandboxError::InvalidSpec(m) => write!(f, "规格非法: {m}"),
            SandboxError::Platform(m) => write!(f, "平台错误: {m}"),
            SandboxError::Unsupported(m) => write!(f, "当前平台不支持: {m}"),
        }
    }
}

impl std::error::Error for SandboxError {}

impl SandboxSpec {
    pub fn from_json_str(raw: &str) -> Result<Self, SandboxError> {
        let value: Value = serde_json::from_str(raw)
            .map_err(|e| SandboxError::InvalidSpec(format!("JSON 解析失败: {e}")))?;
        Self::from_value(&value)
    }

    pub fn from_value(value: &Value) -> Result<Self, SandboxError> {
        let obj = value
            .as_object()
            .ok_or_else(|| SandboxError::InvalidSpec("spec 必须是 JSON 对象".into()))?;

        let command = match obj.get("command") {
            Some(Value::Array(items)) => {
                let mut out = Vec::with_capacity(items.len());
                for item in items {
                    match item.as_str() {
                        Some(s) if !s.is_empty() => out.push(s.to_string()),
                        _ => {
                            return Err(SandboxError::InvalidSpec(
                                "command 只能由非空字符串组成".into(),
                            ))
                        }
                    }
                }
                if out.is_empty() {
                    return Err(SandboxError::InvalidSpec("command 不能为空".into()));
                }
                out
            }
            _ => {
                return Err(SandboxError::InvalidSpec(
                    "command 必须是字符串数组".into(),
                ))
            }
        };

        Ok(SandboxSpec {
            command,
            cwd: opt_str(obj.get("cwd"))?,
            timeout_ms: opt_u64(obj.get("timeout_ms"))?.unwrap_or(DEFAULT_TIMEOUT_MS),
            memory_limit_bytes: opt_u64(obj.get("memory_limit_bytes"))?,
            active_process_limit: opt_u64(obj.get("active_process_limit"))?
                .map(|v| v.min(u32::MAX as u64) as u32),
            cpu_time_limit_ms: opt_u64(obj.get("cpu_time_limit_ms"))?,
            output_limit_bytes: opt_u64(obj.get("output_limit_bytes"))?
                .unwrap_or(DEFAULT_OUTPUT_LIMIT as u64) as usize,
            readable_paths: opt_str_list(obj.get("readable_paths"))?,
            writable_paths: opt_str_list(obj.get("writable_paths"))?,
            denied_paths: opt_str_list(obj.get("denied_paths"))?,
            env_whitelist: opt_str_list(obj.get("env_whitelist"))?,
        })
    }

    /// 策略不变式校验。任何一条不满足都判非法（fail-closed）。
    pub fn validate(&self) -> Result<(), SandboxError> {
        if self.command.is_empty() {
            return Err(SandboxError::InvalidSpec("command 不能为空".into()));
        }
        if self.timeout_ms == 0 {
            return Err(SandboxError::InvalidSpec("timeout_ms 必须大于 0".into()));
        }
        if self.output_limit_bytes == 0 {
            return Err(SandboxError::InvalidSpec(
                "output_limit_bytes 必须大于 0".into(),
            ));
        }
        if self.memory_limit_bytes == Some(0) {
            return Err(SandboxError::InvalidSpec(
                "memory_limit_bytes 必须大于 0".into(),
            ));
        }

        let read = normalize_all(&self.readable_paths, "readable_paths", true)?;
        let write = normalize_all(&self.writable_paths, "writable_paths", true)?;
        let deny = normalize_all(&self.denied_paths, "denied_paths", false)?;

        // denied 与 readable 互斥：readable 为空意味着读取不受限，内核无法再“挖洞”拒绝。
        if !deny.is_empty() && read.is_empty() {
            return Err(SandboxError::InvalidSpec(
                "readable_paths 为空时无法再限制 denied_paths（请显式列出允许读取的根）".into(),
            ));
        }

        // deny 优先：命中即不可表达，直接拒绝。
        for d in &deny {
            for allowed in read.iter().chain(write.iter()) {
                if allowed.starts_with(d) || d.starts_with(allowed) {
                    return Err(SandboxError::InvalidSpec(format!(
                        "denied 路径 {d:?} 与允许路径 {allowed:?} 存在包含关系，Landlock 无法表达“允许父目录、拒绝子路径”"
                    )));
                }
            }
        }

        // write ⊆ read 不变式（readable 为空时不限制读，恒成立）。
        if !read.is_empty() {
            for w in &write {
                if !read.iter().any(|r| w.starts_with(r)) {
                    return Err(SandboxError::InvalidSpec(format!(
                        "writable 路径 {w:?} 未被任何 readable 路径覆盖（违反 write ⊆ read）"
                    )));
                }
            }
        }

        for p in read.iter().chain(write.iter()) {
            if !p.exists() {
                return Err(SandboxError::InvalidSpec(format!(
                    "允许路径 {p:?} 不存在"
                )));
            }
        }
        Ok(())
    }
}

fn opt_str(v: Option<&Value>) -> Result<Option<String>, SandboxError> {
    match v {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(s)) if !s.is_empty() => Ok(Some(s.clone())),
        _ => Err(SandboxError::InvalidSpec("字段必须是字符串".into())),
    }
}

fn opt_u64(v: Option<&Value>) -> Result<Option<u64>, SandboxError> {
    match v {
        None | Some(Value::Null) => Ok(None),
        Some(Value::Number(n)) => n
            .as_u64()
            .map(Some)
            .ok_or_else(|| SandboxError::InvalidSpec("数值字段必须是非负整数".into())),
        _ => Err(SandboxError::InvalidSpec("数值字段必须是整数".into())),
    }
}

fn opt_str_list(v: Option<&Value>) -> Result<Vec<String>, SandboxError> {
    match v {
        None | Some(Value::Null) => Ok(Vec::new()),
        Some(Value::Array(items)) => {
            let mut out = Vec::with_capacity(items.len());
            for item in items {
                match item.as_str() {
                    Some(s) if !s.is_empty() => out.push(s.to_string()),
                    _ => {
                        return Err(SandboxError::InvalidSpec(
                            "路径/环境变量列表只能由非空字符串组成".into(),
                        ))
                    }
                }
            }
            Ok(out)
        }
        _ => Err(SandboxError::InvalidSpec("字段必须是字符串数组".into())),
    }
}

fn normalize_all(list: &[String], field: &str, must_exist: bool) -> Result<Vec<PathBuf>, SandboxError> {
    let mut out = Vec::with_capacity(list.len());
    for raw in list {
        let p = Path::new(raw);
        if !p.is_absolute() {
            return Err(SandboxError::InvalidSpec(format!(
                "{field} 中的路径必须是绝对路径: {raw:?}"
            )));
        }
        // denied_paths 允许指向当前不存在的路径（未来才出现的敏感位置也要挡住），
        // 此时保留字面绝对路径用于前缀比较。
        let canonical = match std::fs::canonicalize(p) {
            Ok(c) => c,
            Err(e) => {
                if must_exist {
                    return Err(SandboxError::InvalidSpec(format!(
                        "{field} 路径无法解析 {raw:?}: {e}"
                    )));
                }
                p.to_path_buf()
            }
        };
        if !out.contains(&canonical) {
            out.push(canonical);
        }
    }
    Ok(out)
}

/// 入口：校验 → 组装内核策略 → 执行。
pub fn run(spec: &SandboxSpec) -> Result<SandboxOutcome, SandboxError> {
    spec.validate()?;
    #[cfg(target_os = "linux")]
    {
        linux::run(spec)
    }
    #[cfg(not(target_os = "linux"))]
    {
        Err(SandboxError::Unsupported(
            "Linux 后端只能在 Linux 上运行（Windows 请用 ihui-sandbox）".into(),
        ))
    }
}

pub fn now_ms(start: Instant) -> u64 {
    start.elapsed().as_millis() as u64
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
