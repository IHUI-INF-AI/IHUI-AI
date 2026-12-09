#![cfg(target_os = "linux")]
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

use ihui_sandbox_linux::{run, SandboxError, SandboxSpec};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

static SEQ: AtomicU64 = AtomicU64::new(0);

fn tmpdir(tag: &str) -> PathBuf {
    let n = SEQ.fetch_add(1, Ordering::SeqCst);
    let p = std::env::temp_dir().join(format!(
        "ihui-ll-{}-{}-{}",
        std::process::id(),
        tag,
        n
    ));
    std::fs::create_dir_all(&p).unwrap();
    p
}

fn sys_reads() -> Vec<String> {
    ["/usr", "/etc", "/lib", "/lib64", "/bin"]
        .iter()
        .filter(|p| Path::new(p).exists())
        .map(|p| p.to_string())
        .collect()
}

fn spec(cmd: &[&str]) -> SandboxSpec {
    SandboxSpec {
        command: cmd.iter().map(|s| s.to_string()).collect(),
        ..Default::default()
    }
}

fn with_reads(mut s: SandboxSpec, extra: &[&Path]) -> SandboxSpec {
    let mut r = sys_reads();
    for p in extra {
        r.push(p.to_string_lossy().to_string());
    }
    s.readable_paths = r;
    s
}

#[test]
fn write_denied_without_writable() {
    let dir = tmpdir("deny-write");
    let target = dir.join("x.txt");
    let s = with_reads(
        spec(&["/bin/sh", "-c", &format!("touch {}", target.display())]),
        &[&dir],
    );
    let out = run(&s).expect("run");
    assert!(!target.exists(), "writable 为空时必须禁止写入");
    assert_ne!(out.exit_code, 0);
}

#[test]
fn write_allowed_inside_writable() {
    let dir = tmpdir("allow-write");
    let target = dir.join("ok.txt");
    let mut s = with_reads(
        spec(&[
            "/bin/sh",
            "-c",
            &format!("touch {} && echo WROTE", target.display()),
        ]),
        &[&dir],
    );
    s.writable_paths = vec![dir.to_string_lossy().to_string()];
    let out = run(&s).expect("run");
    assert_eq!(out.exit_code, 0, "stderr={}", out.stderr);
    assert!(target.exists());
    assert!(out.stdout.contains("WROTE"));
    assert!(out.backend.contains("landlock"), "backend={}", out.backend);
}

#[test]
fn read_outside_allowed_is_denied() {
    let dir = tmpdir("deny-read");
    let secret = dir.join("secret.txt");
    std::fs::write(&secret, "TOP-SECRET").unwrap();
    let mut s = with_reads(
        spec(&["/bin/sh", "-c", &format!("cat {}", secret.display())]),
        &[],
    );
    s.readable_paths = sys_reads(); // 故意不含 dir
    let out = run(&s).expect("run");
    assert_ne!(out.exit_code, 0, "越界读取必须失败");
    assert!(
        !out.stdout.contains("TOP-SECRET"),
        "越界内容泄露: {}",
        out.stdout
    );
    assert!(
        out.stderr.to_lowercase().contains("permission denied"),
        "stderr={}",
        out.stderr
    );
}

#[test]
fn readable_empty_means_unrestricted_read() {
    let mut s = spec(&["/bin/sh", "-c", "cat /etc/hostname"]);
    s.readable_paths = Vec::new();
    s.writable_paths = Vec::new();
    let out = run(&s).expect("run");
    assert_eq!(out.exit_code, 0, "stderr={}", out.stderr);
}

#[test]
fn denied_conflict_rejected_before_exec() {
    let dir = tmpdir("deny-conflict");
    let mut s = spec(&["/bin/true"]);
    s.readable_paths = vec![dir.to_string_lossy().to_string()];
    s.denied_paths = vec![dir.join("secret").to_string_lossy().to_string()];
    let err = s.validate().expect_err("必须拒绝不可表达的策略");
    match err {
        SandboxError::InvalidSpec(msg) => assert!(msg.contains("包含关系"), "{msg}"),
        other => panic!("期望 InvalidSpec，得到 {other:?}"),
    }
}

#[test]
fn timeout_kills_process_group() {
    let mut s = with_reads(spec(&["/bin/sh", "-c", "sleep 5"]), &[]);
    s.timeout_ms = 300;
    let out = run(&s).expect("run");
    assert!(out.timed_out);
    assert_eq!(out.exit_code, 124);
    assert!(out.elapsed_ms < 3000, "elapsed={}ms", out.elapsed_ms);
}

#[test]
fn output_is_truncated_at_limit() {
    let mut s = with_reads(spec(&["/bin/sh", "-c", "head -c 200000 /dev/zero"]), &[Path::new("/dev")]);
    s.output_limit_bytes = 4096;
    let out = run(&s).expect("run");
    assert_eq!(out.exit_code, 0, "stderr={}", out.stderr);
    assert!(out.stdout_truncated, "未标记截断");
    assert!(out.stdout.len() <= 4096, "len={}", out.stdout.len());
}

#[test]
fn env_whitelist_blocks_secret() {
    std::env::set_var("IHUI_SECRET_TOKEN", "leaked");
    let mut s = with_reads(
        spec(&["/bin/sh", "-c", "echo ${IHUI_SECRET_TOKEN:-missing}"]),
        &[],
    );
    s.env_whitelist = vec!["PATH".to_string()];
    let out = run(&s).expect("run");
    assert_eq!(out.stdout.trim(), "missing", "环境变量未隔离");
}

#[test]
fn memory_limit_blocks_allocation() {
    let bomb = PathBuf::from(env!("CARGO_BIN_EXE_alloc_bomb_linux"));
    let bomb_dir = bomb.parent().unwrap().to_path_buf();
    let mut s = with_reads(spec(&[bomb.to_str().unwrap()]), &[&bomb_dir]);
    s.memory_limit_bytes = Some(128 * 1024 * 1024);
    let out = run(&s).expect("run");
    assert_ne!(out.exit_code, 0, "超限分配必须失败");
    assert!(!out.stdout.contains("ALLOC_OK"));
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
