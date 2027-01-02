// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 「Smooth 桌面任务栏」内置桌面工具（Windows 11 开源外壳，设置页客户端卡片 → 一键启用/停用）。
//!
//! 上游：https://github.com/fursonek/smooth（GPL-3.0-only；源码原件在 tools/smooth/，
//! 发布件由 scripts/desktop-smooth-bundle.mjs 备到 resources/smooth/ 随包分发，本模块只调
//! 上游 exe 的命令行接口，不改上游一行代码）：
//!   - smooth_tool_status   读注册表（DisplayVersion / Run 自启）+ Toolhelp 进程枚举 + 随包资源是否就位
//!   - smooth_tool_enable   先查 GitHub 最新 release：比随包版本新就下载 + SHA-256 校验后安装最新版
//!                          （离线/失败回落随包 exe）；跑 `--install`（复制到 %LOCALAPPDATA%\Programs\Smooth、
//!                          开始菜单快捷方式、已安装应用登记、开机自启、启动），轮询确认进程真的在跑
//!   - smooth_tool_disable  以已安装 smooth.exe 跑 `--quit`，等守护进程把 Windows 原生任务栏放回来
//!
//! 所有子进程 CREATE_NO_WINDOW（仓库 §0a 16 铁律）；网络请求只读 GitHub API 公开 release，不执行外部脚本。
//! 随包版本 / 摘要单一真相源 = 随包 resources/smooth/manifest.json（源自 tools/smooth/manifest.json），
//! 仓库侧由 scripts/smooth-upstream-sync.mjs 自动跟随上游最新版。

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

    // ---------- 上游最新版（GitHub 公开 release；离线/超时返回 None，回落随包版本） ----------

    const LATEST_API: &str = "https://api.github.com/repos/fursonek/smooth/releases/latest";
    const MIRRORS: [&str; 3] = ["https://ghfast.top/", "https://gh-proxy.com/", "https://ghproxy.net/"];

    struct LatestRelease {
        version: String,
        url: String,
        size: u64,
        sha256: String,
    }

    /// 按点分段数值比较：a 比 b 新返回 true（"v0.8.0" 与 "0.8.0" 等价）。
    fn version_gt(a: &str, b: &str) -> bool {
        let parse = |s: &str| -> Vec<u64> {
            s.trim()
                .trim_start_matches(['v', 'V'])
                .split('.')
                .map(|x| x.parse::<u64>().unwrap_or(0))
                .collect()
        };
        let (pa, pb) = (parse(a), parse(b));
        let n = pa.len().max(pb.len());
        for i in 0..n {
            let x = pa.get(i).copied().unwrap_or(0);
            let y = pb.get(i).copied().unwrap_or(0);
            if x != y {
                return x > y;
            }
        }
        false
    }

    fn sha256_hex(bytes: &[u8]) -> String {
        use sha2::{Digest, Sha256};
        Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
    }

    async fn fetch_latest(arch: &str) -> Option<LatestRelease> {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(8))
            .user_agent("ihui-smooth-tool")
            .build()
            .ok()?;
        let res = client
            .get(LATEST_API)
            .header("Accept", "application/vnd.github+json")
            .send()
            .await
            .ok()?;
        if !res.status().is_success() {
            return None;
        }
        // 注：Cargo 里 reqwest 未开 `json` feature（只有 rustls-tls），这里按文本取回再 serde_json 解析。
        let body = res.text().await.ok()?;
        let v: serde_json::Value = serde_json::from_str(&body).ok()?;
        let tag = v.get("tag_name")?.as_str()?.trim().to_string();
        let version = tag.trim_start_matches(['v', 'V']).to_string();
        if version.is_empty() {
            return None;
        }
        let want = if arch == "arm64" { "smooth-arm64.exe" } else { "smooth.exe" };
        let asset = v
            .get("assets")?
            .as_array()?
            .iter()
            .find(|a| a.get("name").and_then(|x| x.as_str()) == Some(want))?;
        let url = asset.get("browser_download_url")?.as_str()?.to_string();
        let size = asset.get("size")?.as_u64().unwrap_or(0);
        let digest = asset.get("digest")?.as_str()?.to_string();
        let sha256 = digest.trim_start_matches("sha256:").to_ascii_lowercase();
        if sha256.len() != 64 || size == 0 {
            return None;
        }
        Some(LatestRelease { version, url, size, sha256 })
    }

    /// 下最新版 exe 到 `%LOCALAPPDATA%\Smooth\cache` 并校验大小 + SHA-256（镜像优先，官方兜底）。
    async fn download_latest(rel: &LatestRelease, arch: &str) -> Option<PathBuf> {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(90))
            .user_agent("ihui-smooth-tool")
            .build()
            .ok()?;
        let dir = local_app_data().join("Smooth").join("cache");
        let _ = std::fs::create_dir_all(&dir);
        let dst = dir.join(format!("smooth-{}-{}.exe", rel.version, arch));
        if let Ok(meta) = std::fs::metadata(&dst) {
            if meta.len() == rel.size {
                if let Ok(buf) = std::fs::read(&dst) {
                    if sha256_hex(&buf) == rel.sha256 {
                        return Some(dst);
                    }
                }
            }
        }
        let mut urls: Vec<String> = MIRRORS.iter().map(|m| format!("{m}{}", rel.url)).collect();
        urls.push(rel.url.clone());
        for u in urls {
            let Ok(resp) = client.get(&u).send().await else { continue };
            if !resp.status().is_success() {
                continue;
            }
            let Ok(bytes) = resp.bytes().await else { continue };
            if bytes.len() as u64 != rel.size || sha256_hex(&bytes) != rel.sha256 {
                continue;
            }
            let tmp = dst.with_extension("part");
            if std::fs::write(&tmp, &bytes).is_ok() && std::fs::rename(&tmp, &dst).is_ok() {
                return Some(dst);
            }
            let _ = std::fs::remove_file(&tmp);
        }
        None
    }

    pub async fn enable(app: &AppHandle) -> Result<SmoothToolStatus, String> {
        let st = compute_status(app);
        if !st.supported {
            return Err(if st.reason.is_empty() {
                "当前系统不支持 Smooth 桌面任务栏".into()
            } else {
                st.reason.clone()
            });
        }
        let arch = if cfg!(target_arch = "aarch64") { "arm64" } else { "x64" };

        // 目标版本：默认先查 GitHub 最新 release。比随包版本新、且下载+SHA-256 校验通过 ⇒ 装最新版；
        // 离线/限流/校验失败 ⇒ 回落随包 exe（不阻塞一键启用）。
        let mut target_version = if st.expected_version.is_empty() {
            st.installed_version.clone()
        } else {
            st.expected_version.clone()
        };
        let mut latest_exe: Option<PathBuf> = None;
        let mut latest_note = String::new();
        if let Some(latest) = fetch_latest(arch).await {
            if target_version.is_empty() || version_gt(&latest.version, &target_version) {
                if let Some(p) = download_latest(&latest, arch).await {
                    latest_note = format!("已升级到上游最新 v{}", latest.version);
                    target_version = latest.version.clone();
                    latest_exe = Some(p);
                }
            }
        }

        // 已在跑且版本对得上：幂等返回，不重复安装。
        if st.running
            && st.installed
            && (target_version.is_empty() || st.installed_version == target_version)
        {
            let mut ok = st;
            ok.message = "Smooth 已是最新且在运行".into();
            return Ok(ok);
        }
        let source = match latest_exe {
            Some(p) => p,
            None => bundled_exe(app).ok_or_else(|| {
                "安装包缺少内置 Smooth 资源（resources/smooth/smooth.exe），请先运行 node scripts/desktop-smooth-bundle.mjs"
                    .to_string()
            })?,
        };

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
                ok.message = if latest_note.is_empty() {
                    "已启用 Smooth 桌面任务栏".into()
                } else {
                    format!("{latest_note}，已启用 Smooth 桌面任务栏")
                };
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

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn version_compare_works() {
            assert!(version_gt("0.8.0", "0.7.2"));
            assert!(!version_gt("0.7.2", "0.7.2"));
            assert!(version_gt("v0.10.0", "0.9.9"));
            assert!(!version_gt("0.7.2", "v0.7.2"));
            assert!(version_gt("1.0.0", "0.99.99"));
            assert!(version_gt("0.7.10", "0.7.9"));
        }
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
pub async fn smooth_tool_enable(app: AppHandle) -> Result<SmoothToolStatus, String> {
    #[cfg(windows)]
    {
        win::enable(&app).await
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
