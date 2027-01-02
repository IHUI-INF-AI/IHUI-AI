// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 「Smooth 桌面任务栏」内置桌面工具（Windows 11 开源外壳，设置页客户端卡片 → 一键启用/停用）。
//!
//! 上游：https://github.com/fursonek/smooth（GPL-3.0-only；源码原件在 tools/smooth/，
//! 发布件由 scripts/desktop-smooth-bundle.mjs 备到 resources/smooth/ 随包分发，本模块只调
//! 上游 exe 的命令行接口，不改上游一行代码）：
//!   - smooth_tool_status   读注册表（DisplayVersion / Run 自启）+ Toolhelp 进程枚举 + 随包资源是否就位
//!   - smooth_tool_enable   以随包 smooth.exe 跑 `--install`（复制到 %LOCALAPPDATA%\Programs\Smooth、
//!                          开始菜单快捷方式、已安装应用登记、开机自启、启动），轮询确认进程真的在跑
//!   - smooth_tool_disable  以已安装 smooth.exe 跑 `--quit`，等守护进程把 Windows 原生任务栏放回来
//!
//! 所有子进程 CREATE_NO_WINDOW（仓库 §0a 16 铁律）；不下载、不执行任何外部脚本。
//! 版本 / 摘要单一真相源 = 随包 resources/smooth/manifest.json（源自 tools/smooth/manifest.json）。

use serde::Serialize;
use tauri::AppHandle;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmoothToolStatus {
    /// Windows 11 且 x64/arm64 才支持
    pub supported: bool,
    pub reason: String,
    /// 随包 manifest.json 里的目标版本（缺失时为空串）
    pub expected_version: String,
    pub installed: bool,
    /// 已安装应用注册表 DisplayVersion
    pub installed_version: String,
    pub running: bool,
    pub process_count: u32,
    pub autostart: bool,
    /// 已安装且在运行（= 一键启用状态）
    pub enabled: bool,
    /// 随包 resources/smooth/smooth.exe 是否就位
    pub bundled: bool,
    pub message: String,
}

impl SmoothToolStatus {
    fn unsupported(reason: &str) -> Self {
        Self {
            supported: false,
            reason: reason.to_string(),
            expected_version: String::new(),
            installed: false,
            installed_version: String::new(),
            running: false,
            process_count: 0,
            autostart: false,
            enabled: false,
            bundled: false,
            message: String::new(),
        }
    }
}

#[cfg(windows)]
mod win {
    use super::SmoothToolStatus;
    use crate::checkin_capture::regutil;
    use crate::device_executor::{hidden_command, simplify_path};
    use std::path::{Path, PathBuf};
    use std::process::Stdio;
    use std::time::{Duration, Instant};
    use tauri::{AppHandle, Manager};
    use windows::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

    const UNINSTALL_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Smooth";
    const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const WIN_VERSION_KEY: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion";

    fn local_app_data() -> PathBuf {
        std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(std::env::temp_dir)
    }

    fn installed_exe() -> PathBuf {
        local_app_data()
            .join("Programs")
            .join("Smooth")
            .join("smooth.exe")
    }

    fn resource_candidates(app: &AppHandle, file: &str) -> Vec<PathBuf> {
        let mut out: Vec<PathBuf> = Vec::new();
        if let Ok(dir) = app.path().resource_dir() {
            out.push(simplify_path(dir).join("smooth").join(file));
        }
        out.push(
            Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("resources")
                .join("smooth")
                .join(file),
        );
        out
    }

    /// 随包 smooth.exe（安装包 `resource_dir()/smooth`；开发态回落源码树 `resources/smooth`）。
    fn bundled_exe(app: &AppHandle) -> Option<PathBuf> {
        resource_candidates(app, "smooth.exe")
            .into_iter()
            .find(|p| p.is_file())
    }

    /// 随包 manifest.json（版本 / minWindowsBuild 的唯一真相源）。
    fn bundled_manifest(app: &AppHandle) -> Option<serde_json::Value> {
        for p in resource_candidates(app, "manifest.json") {
            if let Ok(raw) = std::fs::read_to_string(&p) {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) {
                    return Some(v);
                }
            }
        }
        None
    }

    /// 进程名恰为 smooth.exe 的进程数（主进程 + 守护进程 = 2）。
    fn smooth_process_count() -> u32 {
        use winapi::shared::minwindef::{DWORD, TRUE};
        use winapi::um::handleapi::{CloseHandle, INVALID_HANDLE_VALUE};
        use winapi::um::tlhelp32::{
            CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
            TH32CS_SNAPPROCESS,
        };
        let mut count: u32 = 0;
        unsafe {
            let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if snap == INVALID_HANDLE_VALUE || snap.is_null() {
                return 0;
            }
            let mut entry: PROCESSENTRY32W = std::mem::zeroed();
            entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as DWORD;
            if Process32FirstW(snap, &mut entry) == TRUE {
                loop {
                    let len = entry
                        .szExeFile
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(entry.szExeFile.len());
                    let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                    if name.eq_ignore_ascii_case("smooth.exe") {
                        count += 1;
                    }
                    if Process32NextW(snap, &mut entry) != TRUE {
                        break;
                    }
                }
            }
            CloseHandle(snap);
        }
        count
    }

    pub fn compute_status(app: &AppHandle) -> SmoothToolStatus {
        let manifest = bundled_manifest(app);
        let expected_version = manifest
            .as_ref()
            .and_then(|v| v.get("version"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let min_build = manifest
            .as_ref()
            .and_then(|v| v.get("minWindowsBuild"))
            .and_then(|v| v.as_u64())
            .unwrap_or(22000) as u32;

        let build = regutil::read_string(HKEY_LOCAL_MACHINE, WIN_VERSION_KEY, "CurrentBuildNumber")
            .and_then(|s| s.trim().parse::<u32>().ok())
            .unwrap_or(0);
        let arch_ok = cfg!(target_arch = "x86_64") || cfg!(target_arch = "aarch64");
        let supported = arch_ok && build >= min_build;
        let reason = if supported {
            String::new()
        } else if !arch_ok {
            "Smooth 仅支持 x64 / arm64 桌面端".to_string()
        } else {
            format!("需要 Windows 11（内部版本 >= {min_build}），当前 {build}")
        };

        let exe = installed_exe();
        let installed = exe.is_file();
        let installed_version = if installed {
            regutil::read_string(HKEY_CURRENT_USER, UNINSTALL_KEY, "DisplayVersion").unwrap_or_default()
        } else {
            String::new()
        };
        let process_count = smooth_process_count();
        let running = process_count > 0;
        let autostart = regutil::read_string(HKEY_CURRENT_USER, RUN_KEY, "Smooth").is_some();
        let bundled = bundled_exe(app).is_some();

        SmoothToolStatus {
            supported,
            reason,
            expected_version,
            installed,
            installed_version,
            running,
            process_count,
            autostart,
            enabled: installed && running,
            bundled,
            message: String::new(),
        }
    }

    fn run_hidden(exe: &Path, arg: &str) -> std::io::Result<std::process::ExitStatus> {
        hidden_command(&exe.to_string_lossy())
            .arg(arg)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
    }

    pub fn enable(app: &AppHandle) -> Result<SmoothToolStatus, String> {
        let st = compute_status(app);
        if !st.supported {
            return Err(if st.reason.is_empty() {
                "当前系统不支持 Smooth 桌面任务栏".into()
            } else {
                st.reason.clone()
            });
        }
        // 已在跑且版本对得上：幂等返回，不重复安装。
        if st.running
            && st.installed
            && (st.expected_version.is_empty() || st.installed_version == st.expected_version)
        {
            let mut ok = st;
            ok.message = "Smooth 已在运行".into();
            return Ok(ok);
        }
        let source = bundled_exe(app).ok_or_else(|| {
            "安装包缺少内置 Smooth 资源（resources/smooth/smooth.exe），请先运行 node scripts/desktop-smooth-bundle.mjs"
                .to_string()
        })?;

        // 上游 --install 会复制到用户目录、写快捷方式与已安装应用登记、拉起已安装副本后自行退出；
        // stdio 全部 null，避免已安装副本继承管道把等待拖到超时。
        let mut child = hidden_command(&source.to_string_lossy())
            .arg("--install")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| format!("启动 Smooth 安装程序失败：{e}"))?;
        let started = Instant::now();
        loop {
            match child.try_wait() {
                Ok(Some(status)) => {
                    if !status.success() {
                        return Err(format!("smooth --install 退出码异常：{status}"));
                    }
                    break;
                }
                Ok(None) => {
                    if started.elapsed() > Duration::from_secs(60) {
                        let _ = child.kill();
                        return Err("smooth --install 超过 60 秒未结束".into());
                    }
                    std::thread::sleep(Duration::from_millis(150));
                }
                Err(e) => return Err(format!("等待 Smooth 安装程序失败：{e}")),
            }
        }

        let deadline = Instant::now() + Duration::from_secs(20);
        loop {
            let cur = compute_status(app);
            if cur.installed && cur.running {
                let mut ok = cur;
                ok.message = "已启用 Smooth 桌面任务栏".into();
                return Ok(ok);
            }
            if Instant::now() >= deadline {
                return Err(format!(
                    "安装命令已执行，但 20 秒内未确认 Smooth 启动（installed={} running={}）",
                    cur.installed, cur.running
                ));
            }
            std::thread::sleep(Duration::from_millis(400));
        }
    }

    pub fn disable(app: &AppHandle) -> Result<SmoothToolStatus, String> {
        let st = compute_status(app);
        if !st.running {
            let mut ok = st;
            ok.message = "Smooth 未在运行，Windows 原生任务栏已就位".into();
            return Ok(ok);
        }
        let exe = installed_exe();
        if !exe.is_file() {
            return Err(format!("Smooth 在运行但找不到安装文件：{}", exe.display()));
        }
        let _ = run_hidden(&exe, "--quit");
        let deadline = Instant::now() + Duration::from_secs(15);
        loop {
            if smooth_process_count() == 0 {
                break;
            }
            if Instant::now() >= deadline {
                // 兜底：强制还原 Windows 原生任务栏。
                let _ = run_hidden(&exe, "--restore");
                std::thread::sleep(Duration::from_millis(800));
                if smooth_process_count() == 0 {
                    break;
                }
                return Err("Smooth 仍在运行，可稍后重试或手动执行 smooth --restore".into());
            }
            std::thread::sleep(Duration::from_millis(300));
        }
        let mut ok = compute_status(app);
        ok.message = "已停用 Smooth，Windows 原生任务栏已恢复".into();
        Ok(ok)
    }
}

#[tauri::command]
pub fn smooth_tool_status(app: AppHandle) -> SmoothToolStatus {
    #[cfg(windows)]
    {
        win::compute_status(&app)
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        SmoothToolStatus::unsupported("Smooth 桌面任务栏只在 Windows 11 桌面端提供")
    }
}

#[tauri::command]
pub fn smooth_tool_enable(app: AppHandle) -> Result<SmoothToolStatus, String> {
    #[cfg(windows)]
    {
        win::enable(&app)
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err("Smooth 桌面任务栏只在 Windows 11 桌面端提供".into())
    }
}

#[tauri::command]
pub fn smooth_tool_disable(app: AppHandle) -> Result<SmoothToolStatus, String> {
    #[cfg(windows)]
    {
        win::disable(&app)
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err("Smooth 桌面任务栏只在 Windows 11 桌面端提供".into())
    }
}
