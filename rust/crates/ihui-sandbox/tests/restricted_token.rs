#![cfg(windows)]
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 受限令牌（A1）集成用例：降权后特权收敛、普通命令仍可执行、lua 开关约束。

use ihui_sandbox::{run, SandboxError, SandboxSpec};
use std::sync::{Mutex, MutexGuard, OnceLock};

fn serial() -> MutexGuard<'static, ()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn spec(argv: &[&str]) -> SandboxSpec {
    SandboxSpec {
        command: argv.iter().map(|s| s.to_string()).collect(),
        timeout_ms: 30_000,
        ..Default::default()
    }
}

fn count_privileges(stdout: &str) -> usize {
    stdout
        .lines()
        .filter(|line| line.contains("Privilege"))
        .count()
}

const WHOAMI: &str = r"C:\Windows\System32\whoami.exe";

#[test]
fn restricted_token_run_normal_command() {
    let _g = serial();
    let mut s = spec(&["cmd.exe", "/c", "echo TOKEN-OK"]);
    s.restrict_token = true;
    let out = run(&s).expect("受限令牌执行");
    assert_eq!(out.exit_code, Some(0), "stderr={}", out.stderr);
    assert!(out.stdout.contains("TOKEN-OK"), "stdout={}", out.stdout);
    assert!(
        out.backend.contains("restricted_token"),
        "backend={}",
        out.backend
    );
}

#[test]
fn restricted_token_collapses_privileges() {
    let _g = serial();

    let plain = spec(&[WHOAMI, "/priv"]);
    let full = run(&plain).expect("全权执行");
    assert_eq!(full.exit_code, Some(0), "stderr={}", full.stderr);
    let full_count = count_privileges(&full.stdout);

    let mut restricted = spec(&[WHOAMI, "/priv"]);
    restricted.restrict_token = true;
    let out = run(&restricted).expect("受限令牌执行");
    assert_eq!(out.exit_code, Some(0), "stderr={}", out.stderr);
    let restricted_count = count_privileges(&out.stdout);

    assert!(full_count >= 10, "基线特权数异常: {full_count}");
    assert!(
        restricted_count < full_count,
        "受限后特权未收敛: {restricted_count} vs {full_count}"
    );
    assert!(
        restricted_count <= 2,
        "DISABLE_MAX_PRIVILEGE 后应只剩 SeChangeNotify 一类，实得 {restricted_count}"
    );
    assert!(
        out.stdout.contains("SeChangeNotifyPrivilege"),
        "必备的遍历特权不应被剥离"
    );
    assert!(
        !out.stdout.contains("SeDebugPrivilege"),
        "高危 SeDebugPrivilege 必须消失"
    );
}

#[test]
fn lua_token_requires_restrict_token() {
    let _g = serial();
    let mut s = spec(&["cmd.exe", "/c", "echo never"]);
    s.lua_token = true;
    match run(&s) {
        Err(SandboxError::InvalidSpec(msg)) => assert!(msg.contains("lua_token"), "{msg}"),
        other => panic!("期望 InvalidSpec，得到 {other:?}"),
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
