// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 首页常驻桌面(普通用户一键设置,2026-12-13 立)。
//!
//! 用户不再需要"打开一个独立桌面端窗口":勾选后,桌面端开屏首页
//! (`https://www.aizhs.top/`)由壁纸宿主 `WallWebViewer.exe --user` 直接钉在
//! 桌面上(铺满工作区、避让任务栏、可点击交互),不再注入任何令牌 ——
//! 用户在页面里登录自己的账号。与 admin 专属的监控大屏壁纸(系统服务自动装配、
//! 注入 10 年 admin 令牌)完全隔离:数据目录 `wv2-user` / `wv2` 分开,互不串号。
//!
//! 宿主定位顺序:
//! 1. 打包资源 `<resource_dir>/wallboard/WallWebViewer.exe`(安装版)
//! 2. `<resource_dir>/WallWebViewer.exe`(资源被平铺到根时)
//! 3. 开发环境:从当前 exe 向上最多 6 层找 `scripts/desktop/wallboard-wallpaper`
//! 4. 环境变量 `IHUI_WALLBOARD_DIR`(联调/排障用)

use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};

const EXE_NAME: &str = "WallWebViewer.exe";

fn has_host(dir: &PathBuf) -> bool {
    dir.join(EXE_NAME).exists()
}

/// 定位壁纸宿主目录(含 WallWebViewer.exe 与三个 WebView2 DLL)。
pub fn host_dir(app: &AppHandle) -> Option<PathBuf> {
    // 1) 打包资源目录
    if let Ok(res) = app.path().resource_dir() {
        let nested = res.join("wallboard");
        if has_host(&nested) {
            return Some(nested);
        }
        if res.join(EXE_NAME).exists() {
            return Some(res);
        }
    }
    // 2) 开发环境:从当前 exe 向上找仓库脚本目录
    if let Ok(exe) = std::env::current_exe() {
        let mut cur = exe.parent().map(|p| p.to_path_buf());
        for _ in 0..6 {
            let dir = match cur {
                Some(d) => d,
                None => break,
            };
            let candidate = dir.join("scripts").join("desktop").join("wallboard-wallpaper");
            if has_host(&candidate) {
                return Some(candidate);
            }
            let candidate2 = dir.join("wallboard");
            if has_host(&candidate2) {
                return Some(candidate2);
            }
            cur = dir.parent().map(|p| p.to_path_buf());
        }
    }
    // 3) 环境变量覆盖
    if let Ok(v) = std::env::var("IHUI_WALLBOARD_DIR") {
        let p = PathBuf::from(v);
        if has_host(&p) {
            return Some(p);
        }
    }
    None
}

fn run_host(dir: &PathBuf, args: &[&str]) -> Result<(), String> {
    Command::new(dir.join(EXE_NAME))
        .args(args)
        .current_dir(dir)
        .spawn()
        .map_err(|e| format!("启动壁纸宿主失败: {e}"))?;
    Ok(())
}

fn mode_file() -> Option<PathBuf> {
    std::env::var("LOCALAPPDATA")
        .ok()
        .map(PathBuf::from)
        .map(|p| p.join("IHUIWallpaper").join("mode.txt"))
}

/// 当前是否有壁纸宿主在跑(admin 大屏或用户首页)。宿主正常退出时会删除 mode.txt;
/// 残留文件最多造成一次误判,下一次宿主正常退出即自愈。
pub fn running_mode() -> Option<String> {
    let f = mode_file()?;
    std::fs::read_to_string(f).ok().map(|s| s.trim().to_string())
}

/// 一键设置/取消"首页常驻桌面"。
///
/// - enable=true : 写用户模式自启 → 启动 `--user` 宿主 → 隐藏桌面端主窗
/// - enable=false: 删用户模式自启 → 停宿主 → 恢复主窗
///
/// admin 监控大屏壁纸正在运行时拒绝 enable(同一桌面只能有一张壁纸),
/// 返回可读错误给前端展示,而不是静默失败。
pub fn set_mode(app: &AppHandle, enable: bool) -> Result<serde_json::Value, String> {
    let dir = host_dir(app).ok_or_else(|| {
        "本机缺少壁纸宿主组件（安装包不完整或开发目录未就绪），请更新桌面端后重试".to_string()
    })?;

    if enable {
        if let Some(mode) = running_mode() {
            if mode == "admin" {
                return Err("本机已运行监控大屏壁纸，无需重复设置首页壁纸".to_string());
            }
        }
        run_host(&dir, &["--user", "--install-autostart"])?;
        // 给自启 lnk 写入留一点时间,再拉起宿主(两次调用同一 exe,互不阻塞)
        std::thread::sleep(std::time::Duration::from_millis(600));
        run_host(&dir, &["--user"])?;
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.hide();
        }
        log::info!("[home-wallpaper] 已开启:host={}", dir.display());
        Ok(serde_json::json!({ "enabled": true, "hostDir": dir.to_string_lossy() }))
    } else {
        run_host(&dir, &["--user", "--remove-autostart"])?;
        // 停止当前宿主(admin/用户共用同一个 stop 事件)
        let _ = run_host(&dir, &["--stop"]);
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.show();
            let _ = w.set_focus();
        }
        log::info!("[home-wallpaper] 已关闭并恢复主窗");
        Ok(serde_json::json!({ "enabled": false, "hostDir": dir.to_string_lossy() }))
    }
}

/// 启动时应用:偏好开着就拉起用户模式宿主(不重开第二个实例)。
pub fn ensure_user_host(app: &AppHandle) {
    if running_mode().is_some() {
        log::info!("[home-wallpaper] 启动应用:已有宿主在跑,跳过");
        return;
    }
    match host_dir(app) {
        Some(dir) => {
            if let Err(e) = run_host(&dir, &["--user"]) {
                log::warn!("[home-wallpaper] 启动应用失败: {e}");
            } else {
                log::info!("[home-wallpaper] 启动应用:已拉起用户模式宿主 host={}", dir.display());
            }
        }
        None => log::warn!("[home-wallpaper] 启动应用:未找到壁纸宿主目录"),
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
