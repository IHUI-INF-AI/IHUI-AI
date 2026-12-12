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
//! 冷启动由 setup 解析，运行中由 single-instance 转发，最终都进
//! `embedded_browser::open_or_navigate`，开的是 1280 宽的独立浏览器窗口，
//! 不是右侧窄停靠页 —— 税局这类 1280 定宽站点才能按原生 100% 渲染。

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

#[tauri::command]
pub fn default_browser_status() -> serde_json::Value {
    serde_json::json!({
        "registered": true,
        "isDefault": is_default(),
        "appName": APP_NAME,
    })
}

#[tauri::command]
pub fn default_browser_register() -> Result<(), String> {
    register()
}

#[tauri::command]
pub fn default_browser_open_settings() -> Result<(), String> {
    register()?;
    open_default_apps_settings()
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
