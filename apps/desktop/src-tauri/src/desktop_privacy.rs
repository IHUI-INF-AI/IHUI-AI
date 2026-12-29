// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌​‌‍‍​​‌‌‌​‌‍‍‌​‌​​​​​‌‍‍​‌​‌​​​‌​‍‌​‌‌​‌‌‌‍‌‌​‌​‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍​‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍​​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍‌​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌​​‌‌‍‍​​‌​‌‌‌​‍​​‌‌‌​​​‍‍​‌‌​‌​​​‍​‌‌​‌‌‌‌‍‍​‌​​​​​‍‌​‌‌​‌‌‌‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍‌​‌‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‌​​​‌‌‌​‍‍‌​​​​​‌‍‍​​‌​‌‌‌​‍‍‌​‌​​‌​​‍‍​​‌‌​‌‍‍‌​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 截屏隐私屏蔽(平台独占:Windows 桌面端,2026-12-23 立)。
//!
//! Skydive 类桌面操控必须默认保护隐私:当前台是密码管理器/凭据管理器等敏感应用,
//! 或键盘焦点落在任何应用的密码输入框时,拒绝截屏并把原因交回模型与 HUD,
//! 不把可能含密码的画面送进模型。屏蔽逻辑在端侧安全内核里硬执行,模型参数无法关闭。

use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use windows::Win32::Foundation::{CloseHandle, HWND};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_FORMAT, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::WindowsAndMessaging::GetWindowThreadProcessId;

/// 默认受保护的隐私应用(进程名,统一小写、去 .exe)。
const BUILTIN_PRIVACY_APPS: &[&str] = &[
    "1password",
    "bitwarden",
    "keepass",
    "keepassxc",
    "lastpass",
    "dashlane",
    "nordpass",
    "keeper",
    "enpass",
    "roboform",
    "protonpass",
    "authenticator",
    "securityhealthhost",
    "credentialuibroker",
    "logonui",
];

/// 默认受保护的窗口标题关键词(小写子串)。
const BUILTIN_PRIVACY_TITLES: &[&str] = &[
    "密码管理器",
    "密码库",
    "凭据管理器",
    "credential manager",
    "password manager",
    "1password",
    "bitwarden",
    "keepass",
    "lastpass",
    "dashlane",
    "nordpass",
    "enpass",
    "roboform",
    "proton pass",
    "authenticator",
    "身份验证器",
    "两步验证",
    "双重验证",
    "恢复代码",
    "recovery codes",
];

/// 把进程名/用户名归一成小写基名(去路径与 .exe 后缀)。
pub fn normalize_process_name(raw: &str) -> String {
    let base = raw.trim().rsplit(|c| c == '\\' || c == '/').next().unwrap_or(raw);
    let lower = base.to_lowercase();
    lower.strip_suffix(".exe").unwrap_or(&lower).trim().to_string()
}

/// 解析逗号/中文逗号/分号/换行分隔的名单;去空、去重、统一小写并去 .exe。
pub fn parse_name_list(raw: &str) -> Vec<String> {
    let mut out = Vec::new();
    for part in raw.split(|c: char| matches!(c, ',' | '，' | ';' | '；' | '\n' | '\r')) {
        let normalized = normalize_process_name(part);
        if !normalized.is_empty() && !out.contains(&normalized) {
            out.push(normalized);
        }
    }
    out
}

fn env_list(key: &str) -> Vec<String> {
    std::env::var(key).map(|value| parse_name_list(&value)).unwrap_or_default()
}

fn matched_app(process: &str, extra_apps: &[String]) -> Option<String> {
    let normalized = normalize_process_name(process);
    if normalized.is_empty() {
        return None;
    }
    if BUILTIN_PRIVACY_APPS.iter().any(|name| *name == normalized)
        || extra_apps.iter().any(|name| normalize_process_name(name) == normalized)
    {
        return Some(normalized);
    }
    None
}

fn matched_title(title: &str, extra_titles: &[String]) -> bool {
    let lower = title.to_lowercase();
    if lower.trim().is_empty() {
        return false;
    }
    BUILTIN_PRIVACY_TITLES.iter().any(|word| lower.contains(word))
        || extra_titles.iter().any(|word| {
            let needle = word.to_lowercase();
            !needle.is_empty() && lower.contains(&needle)
        })
}

fn shield_kind(process: &str, title: &str, extra_apps: &[String], extra_titles: &[String]) -> Option<&'static str> {
    if matched_app(process, extra_apps).is_some() {
        return Some("app");
    }
    if matched_title(title, extra_titles) {
        return Some("title");
    }
    None
}

/// 纯判定:给定前台进程名与窗口标题,返回需要屏蔽的原因(不屏蔽返回 None)。
pub fn shield_reason_for(
    process: &str,
    title: &str,
    extra_apps: &[String],
    extra_titles: &[String],
) -> Option<String> {
    shield_kind(process, title, extra_apps, extra_titles).map(|kind| match kind {
        "app" => "隐私应用已拦截截屏".to_string(),
        _ => "隐私界面已拦截截屏".to_string(),
    })
}

/// 纯判定:键盘/鼠标/剪贴板注入前,给定前台进程名与窗口标题的拦截原因。
pub fn input_shield_reason_for(
    process: &str,
    title: &str,
    extra_apps: &[String],
    extra_titles: &[String],
) -> Option<String> {
    shield_kind(process, title, extra_apps, extra_titles).map(|kind| match kind {
        "app" => "隐私应用已拦截操作".to_string(),
        _ => "隐私界面已拦截操作".to_string(),
    })
}

fn process_name_for_pid(pid: u32) -> String {
    if pid == 0 {
        return String::new();
    }
    unsafe {
        let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
            return String::new();
        };
        let mut buf = vec![0u16; 1024];
        let mut size = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_FORMAT(0),
            windows::core::PWSTR(buf.as_mut_ptr()),
            &mut size,
        )
        .is_ok();
        let _ = CloseHandle(handle);
        if !ok || size == 0 {
            return String::new();
        }
        String::from_utf16_lossy(&buf[..size as usize])
    }
}

fn foreground_window_info() -> (String, String) {
    let Some(raw) = crate::desktop_computer::external_foreground_hwnd() else {
        return (String::new(), String::new());
    };
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    let title = crate::desktop_computer::window_title_text(hwnd);
    let mut pid = 0u32;
    unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
    }
    let process = process_name_for_pid(pid);
    (process, title)
}

/// 截屏前实时检查:命中指定隐私应用/隐私标题,或焦点在密码输入框时返回人话原因。
pub fn active_shield_reason() -> Option<String> {
    if let Some(reason) = active_window_shield_reason() {
        return Some(reason);
    }
    if crate::desktop_uia::focused_is_password() {
        return Some("密码输入框已拦截截屏".to_string());
    }
    None
}

/// 只检查前台应用名/窗口标题(毫秒级、不阻塞);密码框焦点由调用方按需单独判定。
pub fn active_window_shield_reason() -> Option<String> {
    let extra_apps = env_list("IHUI_DESKTOP_PRIVACY_APPS");
    let extra_titles = env_list("IHUI_DESKTOP_PRIVACY_TITLES");
    let (process, title) = foreground_window_info();
    shield_reason_for(&process, &title, &extra_apps, &extra_titles)
}

/// 视频看屏模式的密码框焦点后台巡查结果。`focused_is_password()` 每次都会新建线程并初始化
/// UI Automation 跨进程查询,放在 30fps 采集路径里会偶发阻塞十几毫秒;视频路径改为读原子缓存,
/// 由独立线程每 150ms 更新一次(密码框聚焦后最多一个周期内拦截)。
static PASSWORD_SHIELDED: AtomicBool = AtomicBool::new(false);
static PASSWORD_WATCH_ACTIVE: AtomicBool = AtomicBool::new(false);
static PASSWORD_WATCH_STARTED: AtomicBool = AtomicBool::new(false);

pub fn ensure_video_password_watch() {
    if PASSWORD_WATCH_STARTED
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }
    let spawned = thread::Builder::new()
        .name("ihui-password-watch".to_string())
        .spawn(|| loop {
            if PASSWORD_WATCH_ACTIVE.load(Ordering::Relaxed) {
                let shielded = crate::desktop_uia::focused_is_password();
                PASSWORD_SHIELDED.store(shielded, Ordering::Release);
                thread::sleep(Duration::from_millis(150));
            } else {
                PASSWORD_SHIELDED.store(false, Ordering::Release);
                thread::sleep(Duration::from_millis(100));
            }
        });
    if spawned.is_err() {
        PASSWORD_WATCH_STARTED.store(false, Ordering::SeqCst);
    }
}

pub fn set_password_watch_active(active: bool) {
    PASSWORD_WATCH_ACTIVE.store(active, Ordering::Relaxed);
    if !active {
        PASSWORD_SHIELDED.store(false, Ordering::Release);
    }
}

/// 视频流路径专用的非阻塞隐私判定:前台应用/标题立即判定 + 密码框焦点读后台缓存。
pub fn video_shield_reason() -> Option<String> {
    active_window_shield_reason().or_else(|| {
        if PASSWORD_SHIELDED.load(Ordering::Acquire) {
            Some("密码输入框已拦截截屏".to_string())
        } else {
            None
        }
    })
}

/// 键鼠/文本/剪贴板注入前实时检查:命中隐私应用/隐私标题或焦点在密码框时返回人话原因。
pub fn active_input_shield_reason() -> Option<String> {
    let extra_apps = env_list("IHUI_DESKTOP_PRIVACY_APPS");
    let extra_titles = env_list("IHUI_DESKTOP_PRIVACY_TITLES");
    let (process, title) = foreground_window_info();
    if let Some(reason) = input_shield_reason_for(&process, &title, &extra_apps, &extra_titles) {
        return Some(reason);
    }
    if crate::desktop_uia::focused_is_password() {
        return Some("密码输入框已拦截操作".to_string());
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 内置隐私应用与标题命中即屏蔽() {
        assert!(shield_reason_for("1Password.exe", "项目", &[], &[]).is_some());
        assert!(shield_reason_for("C:\\Program Files\\Bitwarden\\Bitwarden.exe", "", &[], &[]).is_some());
        assert!(shield_reason_for("chrome", "修改密码 - 密码库", &[], &[]).is_some());
        assert!(shield_reason_for("CredentialUIBroker", "", &[], &[]).is_some());
        assert!(shield_reason_for("notepad", "无标题 - 记事本", &[], &[]).is_none());
    }

    #[test]
    fn 自定义名单支持中文逗号大小写与去后缀() {
        let apps = parse_name_list("MyBank.exe， 财富管家 ;mybank");
        assert_eq!(apps, vec!["mybank".to_string(), "财富管家".to_string()]);
        let reason = shield_reason_for("MYBANK", "首页", &apps, &[]);
        assert_eq!(reason.as_deref(), Some("隐私应用已拦截截屏"));
        let titles = parse_name_list("工资条，税务申报");
        assert!(shield_reason_for("chrome", "2026 工资条查询", &[], &titles).is_some());
        assert!(shield_reason_for("chrome", "普通网页", &[], &titles).is_none());
    }

    #[test]
    fn 空进程与空标题不误伤() {
        assert!(shield_reason_for("", "", &[], &[]).is_none());
        assert!(shield_reason_for("  ", "  ", &[], &[]).is_none());
        assert_eq!(normalize_process_name("C:\\Windows\\Notepad.EXE"), "notepad");
    }

    #[test]
    fn 输入注入复用的隐私判定文案区分动作与截屏() {
        assert_eq!(
            input_shield_reason_for("1Password.exe", "项目", &[], &[]).as_deref(),
            Some("隐私应用已拦截操作")
        );
        assert_eq!(
            input_shield_reason_for("notepad", "修改密码 - 密码库", &[], &[]).as_deref(),
            Some("隐私界面已拦截操作")
        );
        assert_eq!(
            input_shield_reason_for("notepad", "无标题 - 记事本", &[], &[]),
            None
        );
        assert_eq!(
            shield_reason_for("1Password.exe", "项目", &[], &[]).as_deref(),
            Some("隐私应用已拦截截屏")
        );
    }
}