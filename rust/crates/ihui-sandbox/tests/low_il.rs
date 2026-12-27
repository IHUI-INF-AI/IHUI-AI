// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! Low IL 写面收敛的集成用例。
//!
//! 前提：宿主进程持有 SeSecurityPrivilege（可启用），且可创建受限令牌。
//! 本机提升态服务账号满足；普通用户会明确报错而不是静默降级。

use ihui_sandbox::{run, SandboxSpec};

fn unique_dir(tag: &str) -> std::path::PathBuf {
    let base = std::env::temp_dir().join(format!(
        "ihui-lowil-{tag}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis()
    ));
    std::fs::create_dir_all(&base).expect("mkdir");
    base
}

fn write_spec(root: &std::path::Path, target: &std::path::Path) -> SandboxSpec {
    SandboxSpec {
        command: vec![
            "cmd.exe".to_string(),
            "/c".to_string(),
            // 临时目录路径不含空格，直接拼重定向，避免 cmd 的双层引号解析歧义。
            format!("echo OK> {}", target.display()),
        ],
        timeout_ms: 5_000,
        low_integrity: true,
        restrict_token: true,
        writable_paths: vec![root.to_string_lossy().to_string()],
        ..Default::default()
    }
}

#[test]
fn low_il_allows_write_inside_labeled_root() {
    let root = unique_dir("allow-root");
    let target = root.join("ok.txt");
    let spec = write_spec(&root, &target);
    let out = run(&spec).expect("run");
    assert_eq!(out.exit_code, Some(0), "stderr={}", out.stderr);
    assert!(target.exists(), "标注目录内应可写");
    assert!(out.backend.contains("low_il"), "backend={}", out.backend);
}

#[test]
fn low_il_blocks_write_outside_labeled_root() {
    let root = unique_dir("deny-root");
    let outside = unique_dir("deny-outside");
    let target = outside.join("bad.txt");
    let spec = write_spec(&root, &target);
    let out = run(&spec).expect("run");
    assert_ne!(out.exit_code, Some(0), "越界写必须失败");
    assert!(!target.exists(), "越界文件不应产生");
}

#[test]
fn low_il_blocks_write_inside_denied_subdir() {
    let root = unique_dir("deny-sub-root");
    let denied = root.join("locked");
    std::fs::create_dir_all(&denied).expect("mkdir locked");
    let target = denied.join("bad.txt");
    let mut spec = write_spec(&root, &target);
    spec.denied_paths = vec![denied.to_string_lossy().to_string()];
    let out = run(&spec).expect("run");
    assert_ne!(out.exit_code, Some(0), "根内禁写子目录必须失败");
    assert!(!target.exists(), "禁写子目录内不应产生文件");
    assert!(out.backend.contains("deny_label"), "backend={}", out.backend);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
