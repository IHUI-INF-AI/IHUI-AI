// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! 号池账号写入本机客户端（桌面端本地执行面）。
//!
//! 为什么必须由桌面壳执行：线上页面跑在服务器上，账号池里的凭据/切号脚本都在本机，
//! 只有本机桌面端能调用 `scripts/switch-client-account.mjs` 把号池账号写进本机客户端。
//!
//! 安全边界（对应 2026-11-06 BUG-17 的远程授权面约束）：
//! 1. 只接受固定的 5 个平台代码，不接受任意命令/路径/参数；
//! 2. uid 只做严格字符与长度校验，作为独立 argv 传给 node，不经 shell；
//! 3. 每次执行前必须在 Rust 侧弹原生确认窗，远程页/XSS 无法代替用户点击；
//! 4. WorkBuddy 不在白名单：2026-12-29 起号池与服务端独立续期，禁止写回本机客户端。

use crate::{require_native_confirm, resolve_relay_repo, IpcError};
use serde::Serialize;
use std::io::Read;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const LOGIN_TIMEOUT: Duration = Duration::from_secs(180);
const MAX_UID_CHARS: usize = 200;
const MAX_LABEL_CHARS: usize = 80;
const MAX_STDOUT_CHARS: usize = 16_000;
const MAX_STDERR_CHARS: usize = 8_000;

#[derive(Debug, Serialize)]
pub struct RelayPoolLoginResult {
    pub ok: bool,
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
}

/// 平台白名单（单一来源）：与 Web 侧 prompt-preset-pool-login.ts 的可写回集合对齐。
fn validate_provider(input: &str) -> Result<(&'static str, &'static str), IpcError> {
    match input.trim().to_ascii_lowercase().as_str() {
        "qoder" => Ok(("qoder", "Qoder")),
        "minimax" => Ok(("minimax", "MiniMax Code")),
        "codex" => Ok(("codex", "Codex")),
        "opencode" => Ok(("opencode", "OpenCode")),
        "zcode" => Ok(("zcode", "ZCode")),
        "workbuddy" => Err(IpcError::permission(
            "WorkBuddy 号池账号在服务端独立续期，不能写回本机客户端；请在 WorkBuddy 里单独登录。",
        )),
        _ => Err(IpcError::permission(
            "不支持的号池平台。当前支持 Qoder / MiniMax Code / Codex / OpenCode / ZCode。",
        )),
    }
}

fn validate_uid(uid: &str) -> Result<(), IpcError> {
    let trimmed = uid.trim();
    if trimmed.is_empty()
        || trimmed.chars().count() > MAX_UID_CHARS
        || trimmed.starts_with('-')
        || trimmed.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        return Err(IpcError::permission("账号标识不合法，已拒绝写入本机"));
    }
    Ok(())
}

fn normalize_label(label: Option<&str>, uid: &str) -> String {
    let cleaned: String = label
        .unwrap_or("")
        .trim()
        .chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .take(MAX_LABEL_CHARS)
        .collect();
    if cleaned.trim().is_empty() {
        uid.trim().chars().take(MAX_LABEL_CHARS).collect()
    } else {
        cleaned.trim().to_string()
    }
}

fn build_confirm_body(provider_label: &str, account_label: &str) -> String {
    format!(
        "将把号池账号「{account_label}」写入本机 {provider_label} 客户端登录态。\n\n\
         写入前会自动备份当前登录态，必要时会关闭并重新打开客户端。\n\n\
         确认继续吗？"
    )
}

fn build_script_args(provider: &str, uid: &str) -> Vec<String> {
    vec![
        "--to".to_string(),
        uid.to_string(),
        "--provider".to_string(),
        provider.to_string(),
        "--json".to_string(),
    ]
}

fn node_binary() -> std::ffi::OsString {
    match std::env::var_os("IHUI_NODE_BIN") {
        Some(value) if !value.is_empty() => value,
        _ => std::ffi::OsString::from("node"),
    }
}

fn truncate_chars(text: &str, max_chars: usize) -> String {
    if text.chars().count() <= max_chars {
        text.to_string()
    } else {
        let mut out: String = text.chars().take(max_chars).collect();
        out.push_str("…");
        out
    }
}

fn run_switch_command(provider: &str, uid: &str) -> Result<RelayPoolLoginResult, IpcError> {
    let repo = resolve_relay_repo().ok_or_else(|| {
        IpcError::not_found(
            "未找到 IHUI-AI 仓库（需要 scripts/switch-client-account.mjs）；本机登录只支持已安装本机仓库的操作员机。",
        )
    })?;
    let script = repo.join("scripts").join("switch-client-account.mjs");
    if !script.is_file() {
        return Err(IpcError::not_found(format!(
            "切号脚本不存在：{}",
            script.display()
        )));
    }

    let mut cmd = Command::new(node_binary());
    cmd.arg(&script)
        .args(build_script_args(provider, uid))
        .current_dir(&repo)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| IpcError::internal(format!("启动本机切号脚本失败：{e}")))?;
    let stdout_pipe = child
        .stdout
        .take()
        .ok_or_else(|| IpcError::internal("未能接上切号脚本输出管道"))?;
    let stderr_pipe = child
        .stderr
        .take()
        .ok_or_else(|| IpcError::internal("未能接上切号脚本错误管道"))?;
    let stdout_handle = std::thread::spawn(move || {
        let mut buf = Vec::new();
        let mut pipe = stdout_pipe;
        let _ = pipe.read_to_end(&mut buf);
        buf
    });
    let stderr_handle = std::thread::spawn(move || {
        let mut buf = Vec::new();
        let mut pipe = stderr_pipe;
        let _ = pipe.read_to_end(&mut buf);
        buf
    });

    let started = Instant::now();
    let mut timed_out = false;
    let exit_code = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.code().unwrap_or(-1),
            Ok(None) => {
                if started.elapsed() >= LOGIN_TIMEOUT {
                    let _ = child.kill();
                    let _ = child.wait();
                    timed_out = true;
                    break -1;
                }
                std::thread::sleep(Duration::from_millis(120));
            }
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(IpcError::internal(format!("等待切号结果失败：{e}")));
            }
        }
    };

    let stdout_bytes = stdout_handle.join().unwrap_or_default();
    let stderr_bytes = stderr_handle.join().unwrap_or_default();
    if timed_out {
        return Err(IpcError::internal(
            "写入本机客户端超时（180 秒），请稍后查看目标客户端登录状态。",
        ));
    }

    let stdout = truncate_chars(&String::from_utf8_lossy(&stdout_bytes), MAX_STDOUT_CHARS);
    let stderr = truncate_chars(&String::from_utf8_lossy(&stderr_bytes), MAX_STDERR_CHARS);
    Ok(RelayPoolLoginResult {
        ok: exit_code == 0,
        exit_code,
        stdout,
        stderr,
    })
}

#[tauri::command]
pub async fn relay_pool_login_local(
    app: tauri::AppHandle,
    provider: String,
    uid: String,
    account_label: Option<String>,
) -> Result<RelayPoolLoginResult, IpcError> {
    let (provider_code, provider_label) = validate_provider(&provider)?;
    validate_uid(&uid)?;
    let label = normalize_label(account_label.as_deref(), &uid);
    let confirm_body = build_confirm_body(provider_label, &label);
    let app_for_dialog = app.clone();
    let provider_owned = provider_code.to_string();
    let uid_owned = uid.trim().to_string();

    tauri::async_runtime::spawn_blocking(move || {
        require_native_confirm(&app_for_dialog, "号池账号登录本机", &confirm_body)?;
        run_switch_command(&provider_owned, &uid_owned)
    })
    .await
    .map_err(|e| IpcError::internal(format!("本机登录任务异常：{e}")))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn provider_allowlist_rejects_workbuddy_and_unknown() {
        for name in ["qoder", "minimax", "codex", "opencode", "zcode"] {
            assert!(validate_provider(name).is_ok(), "{name} 应被接受");
        }
        assert!(validate_provider("workbuddy").is_err());
        assert!(validate_provider("cmd").is_err());
        assert!(validate_provider("qoder; whoami").is_err());
    }

    #[test]
    fn uid_rejects_empty_whitespace_and_flag_like_values() {
        assert!(validate_uid("user-123@example.com").is_ok());
        assert!(validate_uid("13800138000").is_ok());
        assert!(validate_uid("").is_err());
        assert!(validate_uid("   ").is_err());
        assert!(validate_uid("--help").is_err());
        assert!(validate_uid("a b").is_err());
        assert!(validate_uid(&"x".repeat(MAX_UID_CHARS + 1)).is_err());
    }

    #[test]
    fn script_args_are_fixed_and_never_shell_joined() {
        assert_eq!(
            build_script_args("qoder", "uid-123"),
            vec!["--to", "uid-123", "--provider", "qoder", "--json"]
        );
    }

    #[test]
    fn label_is_trimmed_and_control_chars_removed() {
        assert_eq!(normalize_label(Some(" 测试号\n"), "uid"), "测试号");
        assert_eq!(normalize_label(Some("   "), "uid-fallback"), "uid-fallback");
        assert_eq!(normalize_label(None, "uid-fallback"), "uid-fallback");
    }
}