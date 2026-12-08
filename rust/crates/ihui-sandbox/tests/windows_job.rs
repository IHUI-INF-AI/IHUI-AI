#![cfg(windows)]
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

use ihui_sandbox::{run, SandboxOutcome, SandboxSpec};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Instant;

/// 本机文件系统过滤驱动在并发建进程时抖动极大，五个用例统一串行，避免环境噪声被当成内核缺陷。
fn serial() -> MutexGuard<'static, ()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn spec(argv: &[&str]) -> SandboxSpec {
    SandboxSpec {
        command: argv.iter().map(|s| s.to_string()).collect(),
        cwd: None,
        timeout_ms: 30_000,
        memory_limit_bytes: None,
        active_process_limit: None,
        cpu_time_limit_ms: None,
        job_memory_limit_bytes: None,
        output_limit_bytes: 256 * 1024,
        restrict_token: false,
        lua_token: false,
    }
}

fn bin(name: &str) -> String {
    match name {
        "sleeper" => env!("CARGO_BIN_EXE_sleeper").to_string(),
        "spawn_bomb" => env!("CARGO_BIN_EXE_spawn_bomb").to_string(),
        "alloc_bomb" => env!("CARGO_BIN_EXE_alloc_bomb").to_string(),
        "echoer" => env!("CARGO_BIN_EXE_echoer").to_string(),
        _ => panic!("unknown bin {name}"),
    }
}

fn execute(argv: &[&str]) -> SandboxOutcome {
    run(&spec(argv)).expect("sandbox run")
}

#[test]
fn captures_both_streams() {
    let _guard = serial();
    let out = execute(&[&bin("echoer")]);
    assert_eq!(out.backend, "windows_job");
    assert_eq!(out.exit_code, Some(0));
    assert!(out.stdout.contains("hello-out"), "stdout={}", out.stdout);
    assert!(out.stderr.contains("hello-err"), "stderr={}", out.stderr);
    assert!(!out.stdout_truncated);
}

#[test]
fn truncates_output_at_limit() {
    let _guard = serial();
    let mut s = spec(&[&bin("echoer"), "big"]);
    s.output_limit_bytes = 4096;
    let out = run(&s).expect("sandbox run");
    assert!(out.stdout_truncated, "大输出必须标记截断");
    assert!(out.stdout.len() <= 4096, "stdout={} 字节", out.stdout.len());
}

#[test]
fn timeout_kills_process() {
    let _guard = serial();
    let mut s = spec(&[&bin("sleeper"), "5000"]);
    s.timeout_ms = 700;
    let started = Instant::now();
    let out = run(&s).expect("sandbox run");
    assert!(out.timed_out, "应当命中超时");
    assert_eq!(out.exit_code, Some(124)); // 超时统一以 124 收尾
    assert!(
        started.elapsed().as_secs() < 3,
        "超时回收耗时过长：{:?}",
        started.elapsed()
    );
}

#[test]
fn process_limit_blocks_descendants() {
    let _guard = serial();
    let mut s = spec(&[&bin("spawn_bomb"), "6"]);
    s.active_process_limit = Some(4);
    let out = run(&s).expect("sandbox run");
    assert_ne!(out.exit_code, Some(0), "子进程创建应当被 Job 限制拦下");
    assert!(
        out.stderr.contains("spawn failed"),
        "stderr 应记录创建失败：{}",
        out.stderr
    );
}

#[test]
fn memory_limit_blocks_commit() {
    let _guard = serial();
    let mut s = spec(&[&bin("alloc_bomb"), "256"]);
    s.memory_limit_bytes = Some(64 * 1024 * 1024);
    let out = run(&s).expect("sandbox run");
    assert!(!out.timed_out, "不应是超时路径");
    assert_ne!(out.exit_code, Some(0), "超过内存上限必须异常退出");
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
