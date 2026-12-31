// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 桌面端内置 Python 被控端引擎。
//!
//! 普通用户打开桌面端并登录后，自动待命不再只走实验性的 Rust 基础链路，而是直接
//! 拉起安装包内置的 `resource_dir/remote-host/python.exe host.py` —— 与高负载
//! 压测验证过的独立 Python 被控端同一份源码（单一实现），具备 60fps、P2P、
//! 真实系统光标、文件/剪贴板等完整能力。
//!
//! 凭据只经标准输入交给子进程（不落盘、不进命令行）；子进程继承桌面端已有的
//! kill-on-close 作业对象，桌面端退出即自动清理，不留孤儿。心跳/协助码写入
//! 应用自己的数据目录，绝不覆盖独立安装版被控端的文件。
//! 运行时经 app_local_data_dir/remote-host/runtime 的稳定目录联接启动，
//! 自动更新换版本后 Python 进程路径不变；全程零点击，普通权限不弹 UAC，
//! P2P 走 ICE 出站预热争取直连、打不通自动回落中继。

use std::collections::hash_map::DefaultHasher;
use std::fs::{self, OpenOptions};
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Manager};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const ENGINE_DIR_ENV: &str = "IHUI_REMOTE_HOST_ENGINE_DIR";

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatus {
    /// 安装包内是否带了可运行的内置被控端。
    pub available: bool,
    /// 子进程当前是否存活。
    pub running: bool,
    pub pid: Option<u32>,
    /// 子进程启动时刻（Unix 毫秒），供界面按票据有效期决定何时提前续期。
    pub started_at: Option<u64>,
    pub last_error: Option<String>,
}

struct EngineChild {
    child: Child,
    pid: u32,
    token_hash: u64,
    started_at: u64,
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[derive(Default)]
struct EngineState {
    child: Option<EngineChild>,
    last_error: Option<String>,
}

static ENGINE: OnceLock<Mutex<EngineState>> = OnceLock::new();

fn state() -> &'static Mutex<EngineState> {
    ENGINE.get_or_init(|| Mutex::new(EngineState::default()))
}

fn clean_path(path: PathBuf) -> PathBuf {
    let text = path.to_string_lossy();
    match text.strip_prefix(r"\\?\") {
        Some(rest) => PathBuf::from(rest),
        None => path,
    }
}

fn engine_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(dir) = std::env::var(ENGINE_DIR_ENV) {
        let p = PathBuf::from(dir.trim());
        if !dir.trim().is_empty() {
            return Some(clean_path(p));
        }
    }
    let packaged = app
        .path()
        .resource_dir()
        .ok()
        .map(|dir| clean_path(dir.join("remote-host")));
    if packaged.as_deref().map(engine_available).unwrap_or(false) {
        return packaged;
    }
    // tauri dev 不把 bundle.resources 复制进 target/debug：开发态直接指向仓库里构建好的产物。
    #[cfg(debug_assertions)]
    {
        let dev = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("bundle-remote-host");
        if engine_available(&dev) {
            return Some(clean_path(dev));
        }
    }
    packaged
}

fn engine_available(dir: &Path) -> bool {
    dir.join("python.exe").is_file() && dir.join("host.py").is_file()
}

fn ensure_state_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("取应用数据目录失败：{e}"))?
        .join("remote-host");
    fs::create_dir_all(&dir).map_err(|e| format!("创建被控端状态目录失败：{e}"))?;
    Ok(clean_path(dir))
}

#[cfg(windows)]
fn same_runtime_target(link: &Path, target: &Path) -> bool {
    let Ok(a) = fs::canonicalize(link) else {
        return false;
    };
    let Ok(b) = fs::canonicalize(target) else {
        return false;
    };
    let a = clean_path(a)
        .to_string_lossy()
        .trim_end_matches(|c| c == '\\' || c == '/')
        .to_ascii_lowercase();
    let b = clean_path(b)
        .to_string_lossy()
        .trim_end_matches(|c| c == '\\' || c == '/')
        .to_ascii_lowercase();
    a == b
}

#[cfg(windows)]
fn ensure_runtime_junction(link: &Path, target: &Path) -> bool {
    if engine_available(link) && same_runtime_target(link, target) {
        return true;
    }
    if fs::symlink_metadata(link).is_ok() {
        // 只移除旧目录联接本身（RemoveDirectory 不跟到目标），绝不能递归删目标运行时。
        let _ = fs::remove_dir(link);
        if fs::symlink_metadata(link).is_ok() {
            return false;
        }
    }
    let link_s = link.to_string_lossy();
    let target_s = target.to_string_lossy();
    if link_s.contains('"') || target_s.contains('"') {
        return false;
    }
    let comspec = std::env::var_os("ComSpec").unwrap_or_else(|| "cmd.exe".into());
    let mut cmd = Command::new(comspec);
    cmd.raw_arg(format!("/C mklink /J \"{link_s}\" \"{target_s}\""));
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW);
    let created = cmd.status().map(|s| s.success()).unwrap_or(false);
    created && engine_available(link) && same_runtime_target(link, target)
}

#[cfg(not(windows))]
fn ensure_runtime_junction(_link: &Path, _target: &Path) -> bool {
    false
}

fn stable_runtime_dir(state_dir: &Path, runtime_dir: &Path) -> PathBuf {
    let link = state_dir.join("runtime");
    if ensure_runtime_junction(&link, runtime_dir) {
        link
    } else {
        runtime_dir.to_path_buf()
    }
}

fn heartbeat_map_name(state_dir: &Path) -> String {
    let mut h = DefaultHasher::new();
    state_dir.to_string_lossy().to_lowercase().hash(&mut h);
    format!("Local\\IHUI-RemoteHost-Heartbeat-Desktop-{:016x}", h.finish())
}

fn token_fingerprint(token: &str) -> u64 {
    let mut h = DefaultHasher::new();
    token.hash(&mut h);
    h.finish()
}

fn validate_endpoint(label: &str, value: &str, schemes: &[&str]) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed.len() > 1024 {
        return Err(format!("{label} 地址无效"));
    }
    if trimmed.chars().any(|c| c.is_control() || c == ' ') {
        return Err(format!("{label} 地址包含非法字符"));
    }
    if !schemes.iter().any(|scheme| trimmed.starts_with(scheme)) {
        return Err(format!("{label} 地址协议不受支持"));
    }
    Ok(trimmed.to_string())
}

fn validate_token(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed.len() > 4096 {
        return Err("主机票据无效".to_string());
    }
    if trimmed.chars().any(|c| c.is_control() || c == ' ') {
        return Err("主机票据格式无效".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_device_id(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed.len() > 128 || trimmed.chars().any(|c| c.is_control()) {
        return Err("设备标识无效".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_name(value: &str) -> String {
    let trimmed = value.trim().replace(['\r', '\n', '\0'], " ");
    let trimmed = trimmed.trim();
    if trimmed.is_empty() {
        return "Windows 桌面".to_string();
    }
    trimmed.chars().take(64).collect()
}

/// 构造子进程参数。票据只走标准输入，绝不放进命令行（防止进程列表泄露）。
fn build_args(
    host_script: &Path,
    api_base: &str,
    ws_base: &str,
    device_id: &str,
    name: &str,
) -> Vec<String> {
    vec![
        host_script.to_string_lossy().into_owned(),
        "--host-token-stdin".to_string(),
        "--api".to_string(),
        api_base.to_string(),
        "--ws".to_string(),
        ws_base.to_string(),
        "--fps".to_string(),
        "60".to_string(),
        "--bitrate".to_string(),
        "8".to_string(),
        "--lanes".to_string(),
        "3".to_string(),
        "--name".to_string(),
        name.to_string(),
        "--device-id".to_string(),
        device_id.to_string(),
    ]
}

fn reap_locked(engine_state: &mut EngineState) {
    let exited = match engine_state.child.as_mut() {
        Some(active) => match active.child.try_wait() {
            Ok(Some(status)) => Some((status.to_string(), active.pid)),
            Ok(None) => None,
            Err(_) => Some(("状态未知".to_string(), active.pid)),
        },
        None => return,
    };
    if let Some((detail, pid)) = exited {
        engine_state.child = None;
        engine_state.last_error = Some(format!("内置被控端已退出（进程 {pid}，{detail}）"));
    }
}

fn snapshot_locked(engine_state: &mut EngineState, available: bool) -> EngineStatus {
    reap_locked(engine_state);
    let active = engine_state.child.as_ref();
    let pid = active.map(|c| c.pid);
    EngineStatus {
        available,
        running: pid.is_some(),
        pid,
        started_at: active.map(|c| c.started_at),
        last_error: engine_state.last_error.clone(),
    }
}

fn stop_locked(engine_state: &mut EngineState) {
    if let Some(mut active) = engine_state.child.take() {
        let _ = active.child.kill();
        let _ = active.child.wait();
    }
}

pub fn status(app: &AppHandle) -> EngineStatus {
    let available = engine_dir(app).as_deref().map(engine_available).unwrap_or(false);
    let mut guard = match state().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };
    snapshot_locked(&mut guard, available)
}

pub fn stop() -> Result<(), String> {
    let mut guard = match state().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };
    stop_locked(&mut guard);
    guard.last_error = None;
    Ok(())
}

pub fn ensure(
    app: &AppHandle,
    host_token: &str,
    device_id: &str,
    name: &str,
    api_base: &str,
    ws_base: &str,
) -> Result<EngineStatus, String> {
    let token = validate_token(host_token)?;
    let device_id = validate_device_id(device_id)?;
    let name = validate_name(name);
    let api_base = validate_endpoint("接口", api_base, &["https://", "http://"])?;
    let ws_base = validate_endpoint("通道", ws_base, &["wss://", "ws://"])?;
    let hash = token_fingerprint(&token);

    let dir = engine_dir(app);
    let available = dir.as_deref().map(engine_available).unwrap_or(false);
    if !available {
        let mut guard = match state().lock() {
            Ok(g) => g,
            Err(poisoned) => poisoned.into_inner(),
        };
        return Ok(snapshot_locked(&mut guard, false));
    }
    let dir = dir.expect("available engine dir");

    let state_dir = ensure_state_dir(app)?;
    // 自动更新会把内置运行时换到新的 versions/<ver>/remote-host；通过状态目录里的
    // 稳定目录联接启动，让 Python 进程路径在升级后保持不变，已存在的 P2P 防火墙
    // 规则持续绑定这条稳定解释器路径，全程零点击、运行期不弹 UAC。
    let runtime_dir = stable_runtime_dir(&state_dir, &dir);

    // 启动前先做完整校验，避免半途失败留下状态不一致。
    let host_script = runtime_dir.join("host.py");
    let python_exe = runtime_dir.join("python.exe");
    let log_path = state_dir.join("engine.log");
    let log_out = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .map_err(|e| format!("打开内置被控端日志失败：{e}"))?;
    let log_err = log_out
        .try_clone()
        .map_err(|e| format!("复制内置被控端日志句柄失败：{e}"))?;

    let mut guard = match state().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    };
    reap_locked(&mut guard);
    if let Some(active) = guard.child.as_ref() {
        if active.token_hash == hash {
            return Ok(snapshot_locked(&mut guard, true));
        }
        // 续期后的新票与运行中的旧票不同：平滑重启到新票，避免 30 天票据过期掉线。
        stop_locked(&mut guard);
    }

    let pair_file = state_dir.join("pair-code.txt");
    let heartbeat_file = state_dir.join("heartbeat");
    let args = build_args(&host_script, &api_base, &ws_base, &device_id, &name);
    let mut cmd = Command::new(&python_exe);
    cmd.args(&args)
        .current_dir(&runtime_dir)
        .env("IHUI_REMOTE_PAIR_FILE", &pair_file)
        .env("IHUI_REMOTE_HEARTBEAT_FILE", &heartbeat_file)
        .env("IHUI_REMOTE_HEARTBEAT_MAP", heartbeat_map_name(&state_dir))
        .env("PYTHONUTF8", "1")
        .env("PYTHONIOENCODING", "utf-8")
        .env("PYTHONUNBUFFERED", "1")
        .stdin(Stdio::piped())
        .stdout(Stdio::from(log_out))
        .stderr(Stdio::from(log_err));

    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("启动内置被控端失败：{e}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        use std::io::Write;
        if stdin
            .write_all(format!("{token}\n").as_bytes())
            .and_then(|_| stdin.flush())
            .is_err()
        {
            let _ = child.kill();
            let _ = child.wait();
            return Err("向内置被控端传递票据失败".to_string());
        }
    }
    let pid = child.id();
    guard.child = Some(EngineChild {
        child,
        pid,
        token_hash: hash,
        started_at: now_millis(),
    });
    guard.last_error = None;
    Ok(snapshot_locked(&mut guard, true))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn args_never_include_host_token() {
        let args = build_args(
            Path::new(r"C:\x\host.py"),
            "https://www.aizhs.top",
            "wss://www.aizhs.top",
            "dev-1",
            "我的电脑",
        );
        let joined = args.join(" ");
        assert!(joined.contains("--host-token-stdin"));
        assert!(!joined.contains("HOST-TICKET"));
        assert!(joined.contains("--fps 60"));
        assert!(joined.contains("--lanes 3"));
    }

    #[test]
    fn endpoint_and_token_validation_rejects_injection_shapes() {
        assert!(validate_token("  ").is_err());
        assert!(validate_token("abc\nnext").is_err());
        assert!(validate_endpoint("接口", "file:///etc/passwd", &["https://", "http://"]).is_err());
        assert!(validate_endpoint("通道", "wss://ok.example/path", &["wss://", "ws://"]).is_ok());
        assert_eq!(validate_name("  a\nb  "), "a b");
        assert_eq!(validate_name(""), "Windows 桌面");
    }

    #[cfg(windows)]
    #[test]
    fn stable_runtime_junction_repoints_without_touching_old_target() {
        let root = std::env::temp_dir().join(format!("ihui-engine-junction-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let state_dir = root.join("state");
        let old_dir = root.join("version-a");
        let new_dir = root.join("version-b");
        fs::create_dir_all(&state_dir).unwrap();
        for (dir, mark) in [(&old_dir, "old"), (&new_dir, "new")] {
            fs::create_dir_all(dir).unwrap();
            fs::write(dir.join("python.exe"), b"exe").unwrap();
            fs::write(dir.join("host.py"), mark.as_bytes()).unwrap();
        }
        let first = stable_runtime_dir(&state_dir, &old_dir);
        assert_eq!(first, state_dir.join("runtime"));
        assert!(engine_available(&first));
        let second = stable_runtime_dir(&state_dir, &new_dir);
        assert_eq!(second, first);
        assert_eq!(fs::read(first.join("host.py")).unwrap(), b"new");
        assert!(old_dir.join("python.exe").is_file());
        let _ = fs::remove_dir(&first);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn heartbeat_map_is_stable_and_isolated_by_state_dir() {
        let a = heartbeat_map_name(Path::new(r"C:\Users\A\AppData\Local\com.ihui.desktop\remote-host"));
        let b = heartbeat_map_name(Path::new(r"C:\Users\A\AppData\Local\com.ihui.desktop\remote-host"));
        let c = heartbeat_map_name(Path::new(r"C:\Users\A\AppData\Local\com.ihui.desktop.dev\remote-host"));
        assert_eq!(a, b);
        assert_ne!(a, c);
        assert!(a.starts_with("Local\\IHUI-RemoteHost-Heartbeat-Desktop-"));
    }
}
