// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! Windows「默认浏览器」注册与 URL 入参。
//!
//! Windows 10/11 不允许程序静默改默认浏览器：能做的只有
//! 1) 把本应用注册进「设置 → 默认应用」候选（HKCU，无需管理员）；
//! 2) 打开系统默认应用设置页，由用户点一次「设为默认」。
//!
//! 注册的命令行统一为 `ihui-desktop.exe --ihui-url "%1"`：
//! 冷启动由 setup 解析，运行中由 single-instance 转发（收件箱路径兜底），
//! 最终都进 `embedded_browser_dock::open_link`，在右侧工作区的浏览器标签栏
//! 新开标签显示 —— 2026-12-01 产品拍板：不再弹独立浏览器窗口。

use std::collections::HashSet;
use std::path::PathBuf;

pub const APP_NAME: &str = "IHUI AI 浏览器";
pub const PROG_ID: &str = "IHUI.AI.Browser";

#[cfg(windows)]
const CLIENT_KEY: &str = r"Software\Clients\StartMenuInternet\IHUI";

fn exe_path() -> Result<PathBuf, String> {
    std::env::current_exe().map_err(|e| format!("取当前程序路径失败: {e}"))
}

/// 幂等注册：每次启动都写一遍，升级换路径后自动修正。
#[cfg(windows)]
pub fn register() -> Result<(), String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let exe = exe_path()?;
    let exe_s = exe.to_string_lossy().to_string();
    let open_cmd = format!("\"{}\" --ihui-url \"%1\"", exe_s);
    let icon = format!("{},0", exe_s);
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);

    let (client, _) = hkcu
        .create_subkey(CLIENT_KEY)
        .map_err(|e| format!("写默认浏览器客户端键失败: {e}"))?;
    client
        .set_value("", &APP_NAME)
        .map_err(|e| format!("写客户端名称失败: {e}"))?;

    let (default_icon, _) = hkcu
        .create_subkey(format!(r"{}\DefaultIcon", CLIENT_KEY))
        .map_err(|e| format!("写默认图标键失败: {e}"))?;
    default_icon
        .set_value("", &icon)
        .map_err(|e| format!("写默认图标失败: {e}"))?;

    let (command, _) = hkcu
        .create_subkey(format!(r"{}\shell\open\command", CLIENT_KEY))
        .map_err(|e| format!("写打开命令键失败: {e}"))?;
    command
        .set_value("", &open_cmd)
        .map_err(|e| format!("写打开命令失败: {e}"))?;

    let caps_path = format!(r"{}\Capabilities", CLIENT_KEY);
    let (caps, _) = hkcu
        .create_subkey(&caps_path)
        .map_err(|e| format!("写能力键失败: {e}"))?;
    caps.set_value("ApplicationName", &APP_NAME)
        .map_err(|e| format!("写 ApplicationName 失败: {e}"))?;
    caps.set_value(
        "ApplicationDescription",
        &"智汇AI 内置浏览器：轻量、安全，支持 AI 协作与自动化",
    )
    .map_err(|e| format!("写 ApplicationDescription 失败: {e}"))?;
    caps.set_value("ApplicationIcon", &icon)
        .map_err(|e| format!("写 ApplicationIcon 失败: {e}"))?;

    let (urls, _) = hkcu
        .create_subkey(format!(r"{}\URLAssociations", caps_path))
        .map_err(|e| format!("写 URL 关联键失败: {e}"))?;
    urls.set_value("http", &PROG_ID)
        .map_err(|e| format!("写 http 关联失败: {e}"))?;
    urls.set_value("https", &PROG_ID)
        .map_err(|e| format!("写 https 关联失败: {e}"))?;

    let (files, _) = hkcu
        .create_subkey(format!(r"{}\FileAssociations", caps_path))
        .map_err(|e| format!("写文件关联键失败: {e}"))?;
    for ext in [".htm", ".html"] {
        files
            .set_value(ext, &PROG_ID)
            .map_err(|e| format!("写 {ext} 关联失败: {e}"))?;
    }

    let prog_path = format!(r"Software\Classes\{}", PROG_ID);
    let (prog, _) = hkcu
        .create_subkey(&prog_path)
        .map_err(|e| format!("写 ProgID 失败: {e}"))?;
    prog.set_value("", &"IHUI AI 浏览器文档")
        .map_err(|e| format!("写 ProgID 名称失败: {e}"))?;
    prog.set_value("FriendlyTypeName", &"IHUI AI 浏览器文档")
        .map_err(|e| format!("写 ProgID 友好名失败: {e}"))?;

    let (picon, _) = hkcu
        .create_subkey(format!(r"{}\DefaultIcon", prog_path))
        .map_err(|e| format!("写 ProgID 图标键失败: {e}"))?;
    picon
        .set_value("", &icon)
        .map_err(|e| format!("写 ProgID 图标失败: {e}"))?;

    let (pcmd, _) = hkcu
        .create_subkey(format!(r"{}\shell\open\command", prog_path))
        .map_err(|e| format!("写 ProgID 命令键失败: {e}"))?;
    pcmd
        .set_value("", &open_cmd)
        .map_err(|e| format!("写 ProgID 命令失败: {e}"))?;

    let (registered, _) = hkcu
        .create_subkey(r"Software\RegisteredApplications")
        .map_err(|e| format!("写 RegisteredApplications 失败: {e}"))?;
    registered
        .set_value(APP_NAME, &caps_path)
        .map_err(|e| format!("登记默认应用失败: {e}"))?;

    Ok(())
}

#[cfg(not(windows))]
pub fn register() -> Result<(), String> {
    Ok(())
}

/// 当前 https 默认程序是不是本应用。Windows 的 UserChoice 带哈希，只读不写。
#[cfg(windows)]
pub fn is_default() -> bool {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(key) = hkcu.open_subkey(
        r"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice",
    ) else {
        return false;
    };
    let Ok(prog) = key.get_value::<String, _>("ProgId") else {
        return false;
    };
    prog == PROG_ID
}

#[cfg(not(windows))]
pub fn is_default() -> bool {
    false
}

#[cfg(windows)]
pub fn open_default_apps_settings() -> Result<(), String> {
    // 深链直接落到本应用的默认应用页；系统仍要求用户点一次「设为默认」。
    let target = format!("ms-settings:defaultapps?registeredAppUser={}", APP_NAME);
    std::process::Command::new("cmd")
        .args(["/C", "start", "", &target])
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("打开系统默认应用设置失败: {e}"))
}

#[cfg(not(windows))]
pub fn open_default_apps_settings() -> Result<(), String> {
    Err("仅 Windows 支持设置默认浏览器".to_string())
}

/// 从任意 argv 中取第一个浏览器 URL：支持 `--ihui-url <url>`、
/// `--ihui-url=<url>`，以及系统直接透传的 http/https。
pub fn url_from_args(args: &[String]) -> Option<String> {
    for (i, arg) in args.iter().enumerate() {
        if let Some(rest) = arg.strip_prefix("--ihui-url=") {
            let v = rest.trim();
            if !v.is_empty() {
                return Some(v.to_string());
            }
        }
        if arg == "--ihui-url" {
            if let Some(v) = args.get(i + 1).map(|s| s.trim()).filter(|s| !s.is_empty()) {
                return Some(v.to_string());
            }
        }
        if arg.starts_with("http://") || arg.starts_with("https://") {
            return Some(arg.clone());
        }
    }
    None
}

/// 是否已有一个**健康的**主窗在运行。
///
/// 只看 `Tauri Window` / `智汇AI` 这一枚窗口，并用 `IsHungAppWindow` 排掉假死：
/// 健康 ⇒ 第二实例可以立刻投递 URL/唤醒并退出，不再走 2s 预检 + Tauri 初始化；
/// 假死/缺失 ⇒ 返回 false，交给 `startup_guard` 按原逻辑清理或继续启动。
#[cfg(windows)]
pub fn healthy_main_window_present() -> bool {
    use std::os::windows::ffi::OsStrExt;
    use winapi::um::winuser::{FindWindowW, IsHungAppWindow};

    let class: Vec<u16> = std::ffi::OsStr::new("Tauri Window")
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let title: Vec<u16> = std::ffi::OsStr::new("智汇AI")
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    unsafe {
        let hwnd = FindWindowW(class.as_ptr(), title.as_ptr());
        !hwnd.is_null() && IsHungAppWindow(hwnd) == 0
    }
}

#[cfg(not(windows))]
pub fn healthy_main_window_present() -> bool {
    false
}

/// 查询本应用当前是否已注册为系统默认浏览器。
#[tauri::command]
pub fn default_browser_status() -> serde_json::Value {
    serde_json::json!({
        "registered": true,
        "isDefault": is_default(),
        "appName": APP_NAME,
    })
}

/// 把本应用注册为系统默认浏览器（写用户级注册表）。
#[tauri::command]
pub fn default_browser_register() -> Result<(), String> {
    register()
}

/// 打开系统「默认应用」设置页，由用户手动确认默认浏览器。
#[tauri::command]
pub fn default_browser_open_settings() -> Result<(), String> {
    register()?;
    open_default_apps_settings()
}

// ==================== 第二实例投递收件箱 ====================
//
// 为什么需要它：startup_guard 在「已有实例的隐藏消息窗 2s 不应答」时会直接结束
// 第二实例（这是为了根治"双击打不开"）。但默认浏览器拉起链接时，第二实例的 argv
// 里带着 URL —— 若跟着一起静默退出，用户看到的就是"点了链接，IHUI 毫无反应"。
// 这里把 URL / 唤醒意图落成文件，由已在运行的实例轮询取出，绕开不可靠的 WM_COPYDATA。

fn inbox_dir() -> Option<PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    Some(
        PathBuf::from(base)
            .join("com.ihui.desktop")
            .join("url-inbox"),
    )
}

fn enqueue(kind: &str, payload: &str) -> std::io::Result<()> {
    use std::io::Write;
    use std::time::{SystemTime, UNIX_EPOCH};

    let dir = inbox_dir().ok_or_else(|| {
        std::io::Error::new(std::io::ErrorKind::NotFound, "LOCALAPPDATA 不存在")
    })?;
    std::fs::create_dir_all(&dir)?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let name = format!("{stamp:013}-{}-{kind}", std::process::id());
    let tmp = dir.join(format!("{name}.tmp"));
    let dst = dir.join(format!("{name}.ihui-{kind}"));
    let mut file = std::fs::File::create(&tmp)?;
    file.write_all(payload.as_bytes())?;
    let _ = file.sync_all();
    std::fs::rename(tmp, dst)
}

/// 第二实例把默认浏览器传来的 URL 交给已运行实例。
pub fn enqueue_url(url: &str) -> std::io::Result<()> {
    enqueue("url", url)
}

/// 第二实例把文件关联传来的本地文件路径交给已运行实例。
pub fn enqueue_file(file: &str) -> std::io::Result<()> {
    enqueue("file", file)
}

/// 第二实例没有 URL（普通双击）时，至少把已运行实例唤到前台。
pub fn enqueue_wake() -> std::io::Result<()> {
    enqueue("wake", "")
}

/// 消费完的收件箱文件必须“消失”：优先删除；若被安全软件/句柄锁住删不掉，
/// 就改名成 watcher 不认识的扩展名。只靠删除会得到一个永远删不掉、每次启动
/// 都被当新链接重放的文件——实测 3 个历史标签让冷启动多花 4 秒。
fn retire_inbox_file(path: &std::path::Path) {
    if std::fs::remove_file(path).is_ok() {
        return;
    }
    let retired = path.with_extension("ihui-consumed");
    if let Err(e) = std::fs::rename(path, &retired) {
        log::warn!(
            "[default-browser] 收件箱文件删除/改名均失败 {}: {e}",
            path.display()
        );
    }
}

/// 已运行实例的收件箱轮询：每 400ms 取一次，URL 走新增标签，wake 走主窗前置。
pub fn start_inbox_watcher(app: tauri::AppHandle) {
    use std::time::{Duration, SystemTime};

    let Some(dir) = inbox_dir() else {
        return;
    };
    let _ = std::fs::create_dir_all(&dir);
    // 清理残留：旧版 `.url/.wake` 不再被新 watcher 识别，直接删除；
    // 其他文件只删 2 分钟前的，保留「本进程启动瞬间第二实例刚投进来」的那一批。
    if let Ok(entries) = std::fs::read_dir(&dir) {
        let now = SystemTime::now();
        for path in entries.flatten().map(|e| e.path()) {
            let legacy = matches!(
                path.extension().and_then(|x| x.to_str()),
                Some("url") | Some("wake") | Some("file")
            );
            let expired = path
                .metadata()
                .and_then(|m| m.modified())
                .map(|t| now.duration_since(t).unwrap_or_default() > Duration::from_secs(120))
                .unwrap_or(false);
            if legacy || expired {
                retire_inbox_file(&path);
            }
        }
    }

    std::thread::spawn(move || {
        // 已消费过的文件：即使 remove_file 被安全软件/句柄短暂占用而失败，
        // 也不会在下一轮被重复打开（否则会一次点击连开十几个标签）。
        let mut seen: HashSet<PathBuf> = HashSet::new();
        // 启动前就躺在收件箱里的旧文件一律视为“已消费”：安全软件可能长期锁住
        // 这些文件导致 remove_file 永远失败，若按内容重放，每次启动都会把历史
        // 链接重新开成标签（实测 3 个 example.com 标签让冷启动多花 4 秒）。
        // 只有 10 秒内新投递的文件才可能是“本次启动瞬间第二实例送来的链接”。
        if let Ok(entries) = std::fs::read_dir(&dir) {
            let cutoff = SystemTime::now() - Duration::from_secs(10);
            for path in entries.flatten().map(|e| e.path()) {
                let is_target = matches!(
                    path.extension().and_then(|x| x.to_str()),
                    Some("ihui-url") | Some("ihui-wake") | Some("ihui-file")
                );
                if !is_target {
                    continue;
                }
                let old = path
                    .metadata()
                    .and_then(|m| m.modified())
                    .map(|t| t < cutoff)
                    .unwrap_or(true);
                if old {
                    seen.insert(path);
                }
            }
            if !seen.is_empty() {
                log::info!(
                    "[default-browser] 收件箱启动忽略 {} 个历史文件（删除被占用时也不会重复打开）",
                    seen.len()
                );
            }
        }
        loop {
            std::thread::sleep(Duration::from_millis(400));
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        let mut files: Vec<PathBuf> = entries
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                matches!(
                    p.extension().and_then(|x| x.to_str()),
                    Some("ihui-url") | Some("ihui-wake") | Some("ihui-file")
                )
            })
            .collect();
        files.sort();
        for path in files {
            if seen.contains(&path) {
                // 上一轮打开过、但删除被短暂占用：这里只重试删除，绝不重复开标签。
                retire_inbox_file(&path);
                continue;
            }
            let ext = path
                .extension()
                .and_then(|x| x.to_str())
                .unwrap_or_default();
            let kind = ext.strip_prefix("ihui-").unwrap_or(ext).to_string();
            let payload = std::fs::read_to_string(&path).unwrap_or_default();
            seen.insert(path.clone());
            retire_inbox_file(&path);
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                if kind == "url" {
                    let url = payload.trim().to_string();
                    if !url.is_empty() {
                        if let Err(e) =
                            crate::embedded_browser_dock::open_link(app, url).await
                        {
                            log::warn!("[default-browser] 收件箱打开链接失败: {e}");
                        }
                    }
                } else if kind == "file" {
                    let file = payload.trim_end_matches(['\r', '\n']).to_string();
                    if !file.is_empty() {
                        crate::dispatch_file_open(&app, &file);
                    }
                } else {
                    crate::reveal_main_window(
                        &app,
                        "inbox_wake",
                        "第二实例收件箱唤醒主窗",
                    );
                }
            });
        }
        }
    });
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_url_flag_and_bare_url() {
        let args = vec![
            "ihui-desktop.exe".to_string(),
            "--ihui-url".to_string(),
            "https://etax.jilin.chinatax.gov.cn:8443/".to_string(),
        ];
        assert_eq!(
            url_from_args(&args).as_deref(),
            Some("https://etax.jilin.chinatax.gov.cn:8443/")
        );
        let args = vec![
            "ihui-desktop.exe".to_string(),
            "--ihui-url=https://aizhs.top/".to_string(),
        ];
        assert_eq!(url_from_args(&args).as_deref(), Some("https://aizhs.top/"));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
