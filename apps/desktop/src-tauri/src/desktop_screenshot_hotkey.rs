// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


//! 截屏快捷键「我方优先」的全局低级键盘钩子(平台独占:Windows 桌面端,2026-12-31 李总定规)。
//!
//! 立因:Windows 的 `RegisterHotKey`(tauri-plugin-global-shortcut 走的那条路)先到先得——
//! 微信等应用若先把 Alt+A 注册成系统热键,智汇AI 后启动时系统热键注册会失败,按 Alt+A 只会
//! 唤起对方。李总定规「快捷键必须以我们的优先」:这里用 `WH_KEYBOARD_LL` 低级键盘钩子,
//! 在按键进入系统输入队列时、先于系统热键分发看到每一次按键;命中截屏快捷键就吞掉该按键
//! (其它应用和系统热键都收不到)并触发截屏——无论该键是否已被别的应用占为系统热键。
//!
//! 边界:钩子回调只做微秒级的匹配与发信号(系统对低级钩子回调有超时上限,超时会被摘钩,
//! 所以重活绝不放在回调里);真正的打开截屏交给触发线程去跑
//! `desktop_screenshot_overlay::screenshot_hotkey_pressed`,与系统热键回调共用同一个出口。
//! 下面的 `parse_shortcut` / `is_match` 是纯函数,便于单测。

/// 截屏快捷键匹配规格:对应 `normalize_hud_shortcut` 产出的固定顺序 `Ctrl+Alt+Shift+Key`
/// (主键只允许 A-Z / 0-9 / F1-F24)。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct HotkeySpec {
    pub ctrl: bool,
    pub alt: bool,
    pub shift: bool,
    /// Win32 虚拟键码(VK):A-Z = 0x41-0x5A,0-9 = 0x30-0x39,F1-F24 = 0x70-0x87。
    pub vk: u32,
}

/// 把规范化快捷键串解析成匹配规格;非法返回 None(调用方拿到的都是 normalize 过的串)。
pub fn parse_shortcut(normalized: &str) -> Option<HotkeySpec> {
    let mut ctrl = false;
    let mut alt = false;
    let mut shift = false;
    let mut vk: Option<u32> = None;
    for part in normalized.split('+') {
        let token = part.trim().to_ascii_uppercase();
        match token.as_str() {
            "" => return None,
            "CTRL" | "CONTROL" | "CTL" => ctrl = true,
            "ALT" | "OPTION" => alt = true,
            "SHIFT" => shift = true,
            _ => {
                if vk.is_some() {
                    return None;
                }
                vk = Some(key_to_vk(&token)?);
            }
        }
    }
    Some(HotkeySpec {
        ctrl,
        alt,
        shift,
        vk: vk?,
    })
}

/// 主键 token(A-Z / 0-9 / F1-F24)→ Win32 虚拟键码。
fn key_to_vk(token: &str) -> Option<u32> {
    let bytes = token.as_bytes();
    if bytes.len() == 1 {
        let ch = bytes[0];
        return match ch {
            b'A'..=b'Z' => Some(ch as u32),
            b'0'..=b'9' => Some(ch as u32),
            _ => None,
        };
    }
    let n: u32 = token.strip_prefix('F')?.parse().ok()?;
    (1..=24).contains(&n).then(|| 0x70 + n - 1)
}

/// 钩子纯判定:按下的是不是目标主键、且此刻修饰键状态与规格完全一致。
pub fn is_match(spec: &HotkeySpec, vk: u32, ctrl: bool, alt: bool, shift: bool) -> bool {
    vk == spec.vk && ctrl == spec.ctrl && alt == spec.alt && shift == spec.shift
}

#[cfg(target_os = "windows")]
pub use win::install;

#[cfg(target_os = "windows")]
mod win {
    use super::{is_match, parse_shortcut, HotkeySpec};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::{channel, Sender};
    use std::sync::{LazyLock, Mutex};
    use std::time::Duration;

    use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_MENU, VK_SHIFT,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetMessageW, SetWindowsHookExW, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL,
        HC_ACTION, WM_KEYDOWN, WM_KEYUP, WM_SYSKEYDOWN, WM_SYSKEYUP,
    };

    static SPEC: LazyLock<Mutex<Option<HotkeySpec>>> = LazyLock::new(|| Mutex::new(None));
    static TRIGGER_TX: LazyLock<Mutex<Option<Sender<()>>>> = LazyLock::new(|| Mutex::new(None));
    static HOOK_INSTALLED: AtomicBool = AtomicBool::new(false);
    /// 目标主键是否处于按住状态(区分「首次按下」与按住不放的自动重复)。
    static KEY_HELD: AtomicBool = AtomicBool::new(false);
    /// 上一次主键按下是否被我们吞掉(是则连抬起一起吞,避免目标窗口收到孤立的按键抬起)。
    static SWALLOWED: AtomicBool = AtomicBool::new(false);

    fn async_down(vk: u16) -> bool {
        // SAFETY: GetAsyncKeyState 只读查询当前按键状态,可在任意线程调用。
        unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 }
    }

    unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code == HC_ACTION as i32 && lparam.0 != 0 {
            // SAFETY: code == HC_ACTION 时 lparam 指向 KBDLLHOOKSTRUCT(系统保证)。
            let kb = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
            let spec = SPEC.lock().ok().and_then(|guard| *guard);
            if let Some(spec) = spec {
                if kb.vkCode == spec.vk {
                    let msg = wparam.0 as u32;
                    if msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN {
                        let repeat = KEY_HELD.swap(true, Ordering::SeqCst);
                        if repeat {
                            // 按住不放的自动重复:首次按下已被我们吞掉时,重复事件也一并吞掉。
                            if SWALLOWED.load(Ordering::SeqCst) {
                                return LRESULT(1);
                            }
                        } else if is_match(
                            &spec,
                            kb.vkCode,
                            async_down(VK_CONTROL.0),
                            async_down(VK_MENU.0),
                            async_down(VK_SHIFT.0),
                        ) {
                            // 静默启动(自动化/开发)沿用既有语义:忽略截屏快捷键,也不抢别人的按键。
                            if !crate::desktop_prefs::silent_launch_requested() {
                                SWALLOWED.store(true, Ordering::SeqCst);
                                if let Ok(guard) = TRIGGER_TX.lock() {
                                    if let Some(tx) = guard.as_ref() {
                                        let _ = tx.send(());
                                    }
                                }
                                return LRESULT(1);
                            }
                        }
                    } else if msg == WM_KEYUP || msg == WM_SYSKEYUP {
                        KEY_HELD.store(false, Ordering::SeqCst);
                        if SWALLOWED.swap(false, Ordering::SeqCst) {
                            return LRESULT(1);
                        }
                    }
                }
            }
        }
        // SAFETY: 未命中时原样把事件交回钩子链(不改变任何输入)。
        unsafe { CallNextHookEx(None, code, wparam, lparam) }
    }

    /// 安装(或复用已安装的)低级键盘钩子,并把匹配目标切到 `normalized`。失败返回人话原因。
    pub fn install(app: &tauri::AppHandle, normalized: &str) -> Result<(), String> {
        let spec = parse_shortcut(normalized)
            .ok_or_else(|| format!("无法解析截屏快捷键: {normalized}"))?;
        if let Ok(mut guard) = SPEC.lock() {
            *guard = Some(spec);
        }
        if HOOK_INSTALLED.load(Ordering::SeqCst) {
            return Ok(());
        }
        let (tx, rx) = channel::<()>();
        if let Ok(mut guard) = TRIGGER_TX.lock() {
            *guard = Some(tx);
        }
        let (ready_tx, ready_rx) = channel::<Result<(), String>>();
        let worker_app = app.clone();
        std::thread::Builder::new()
            .name("ihui-screenshot-hotkey-hook".to_string())
            .spawn(move || {
                // 触发线程:钩子回调只发信号,真正打开截屏(隐私检查/采集/建窗)在这里做。
                std::thread::Builder::new()
                    .name("ihui-screenshot-hotkey-fire".to_string())
                    .spawn(move || {
                        while rx.recv().is_ok() {
                            crate::desktop_screenshot_overlay::screenshot_hotkey_pressed(
                                &worker_app,
                            );
                        }
                    })
                    .ok();
                // SAFETY: 在带消息循环的专用线程上装全局低级键盘钩子(回调由本线程消息循环分发)。
                match unsafe { SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), None, 0) } {
                    Ok(_hook) => {
                        let _ = ready_tx.send(Ok(()));
                        let mut msg = MSG::default();
                        loop {
                            // SAFETY: GetMessageW 阻塞读取本线程消息;返回 0 = WM_QUIT,-1 = 出错。
                            let ret = unsafe { GetMessageW(&mut msg, None, 0, 0) };
                            if ret.0 <= 0 {
                                break;
                            }
                        }
                    }
                    Err(err) => {
                        let _ = ready_tx.send(Err(format!("安装键盘钩子失败: {err}")));
                    }
                }
            })
            .map_err(|err| format!("启动快捷键钩子线程失败: {err}"))?;
        match ready_rx.recv_timeout(Duration::from_secs(3)) {
            Ok(Ok(())) => {
                HOOK_INSTALLED.store(true, Ordering::SeqCst);
                Ok(())
            }
            Ok(Err(err)) => Err(err),
            Err(_) => Err("等待快捷键钩子就绪超时".to_string()),
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn install(_app: &tauri::AppHandle, _normalized: &str) -> Result<(), String> {
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_default_alt_a() {
        assert_eq!(
            parse_shortcut("Alt+A").unwrap(),
            HotkeySpec {
                ctrl: false,
                alt: true,
                shift: false,
                vk: 0x41,
            }
        );
    }

    #[test]
    fn parse_ctrl_alt_shift_and_function_keys() {
        assert_eq!(
            parse_shortcut("Ctrl+Alt+Shift+F12").unwrap(),
            HotkeySpec {
                ctrl: true,
                alt: true,
                shift: true,
                vk: 0x70 + 11,
            }
        );
        assert_eq!(parse_shortcut("Ctrl+1").unwrap().vk, 0x31);
        assert_eq!(parse_shortcut("Alt+F24").unwrap().vk, 0x87);
        assert!(parse_shortcut("Alt+F25").is_none());
        assert!(parse_shortcut("Alt+").is_none());
        assert!(parse_shortcut("Ctrl+A+B").is_none());
        assert!(parse_shortcut("Alt+中").is_none());
    }

    #[test]
    fn match_requires_exact_modifiers() {
        let spec = parse_shortcut("Alt+A").unwrap();
        assert!(is_match(&spec, 0x41, false, true, false));
        assert!(!is_match(&spec, 0x41, false, false, false));
        assert!(!is_match(&spec, 0x41, true, true, false));
        assert!(!is_match(&spec, 0x42, false, true, false));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
