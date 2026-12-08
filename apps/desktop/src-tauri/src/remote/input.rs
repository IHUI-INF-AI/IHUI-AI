// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 远程输入注入：把控制端的鼠标键盘事件翻译成本机动作。
//!
//! 与 operator 的分工：operator 是"AI 决策后执行一次动作、要过审批门"，这里是
//! "人在实时操作、高频连续、不等审批"。两者最终都落到 enigo，但语义不同，
//! 不共用同一个入口，免得把审批纪律带到实时操作里卡住每一次鼠标移动。

use std::sync::{Mutex, OnceLock};

use enigo::{Axis, Button, Coordinate, Direction, Enigo, Keyboard, Mouse, Settings};

/// 控制端发来的一条输入。坐标是相对画面的归一化值（0..1），
/// 这样控制端窗口大小、被控端分辨率都不影响落点。
#[derive(Clone, Debug, serde::Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum InputEvent {
    MouseMove { x: f64, y: f64 },
    MouseButton { button: String, down: bool },
    /// 正值向上滚，负值向下滚，一格为 1。
    MouseWheel { delta: i32 },
    /// `code` 用浏览器 KeyboardEvent.code（物理键位），与键盘布局无关。
    Key { code: String, down: bool },
    /// 直接输入一段文字，用于输入法场景与粘贴式输入。
    Text { text: String },
}

pub struct InputInjector {
    enigo: Enigo,
    screen_w: i32,
    screen_h: i32,
}

impl InputInjector {
    pub fn new() -> Result<Self, String> {
        let enigo = Enigo::new(&Settings::default())
            .map_err(|e| format!("初始化输入设备失败：{e}"))?;
        let (screen_w, screen_h) = primary_screen_size();
        Ok(Self {
            enigo,
            screen_w,
            screen_h,
        })
    }

    pub fn apply(&mut self, event: &InputEvent) -> Result<(), String> {
        match event {
            InputEvent::MouseMove { x, y } => {
                let px = (x.clamp(0.0, 1.0) * (self.screen_w - 1).max(1) as f64).round() as i32;
                let py = (y.clamp(0.0, 1.0) * (self.screen_h - 1).max(1) as f64).round() as i32;
                self.enigo
                    .move_mouse(px, py, Coordinate::Abs)
                    .map_err(|e| format!("鼠标移动失败：{e}"))
            }
            InputEvent::MouseButton { button, down } => {
                let btn = mouse_button(button)
                    .ok_or_else(|| format!("未知鼠标键 {button}"))?;
                let direction = if *down {
                    Direction::Press
                } else {
                    Direction::Release
                };
                self.enigo
                    .button(btn, direction)
                    .map_err(|e| format!("鼠标按键失败：{e}"))
            }
            InputEvent::MouseWheel { delta } => self
                .enigo
                .scroll(*delta, Axis::Vertical)
                .map_err(|e| format!("滚轮失败：{e}")),
            InputEvent::Key { code, down } => {
                let key = key_from_code(code).ok_or_else(|| format!("未映射的键 {code}"))?;
                let direction = if *down {
                    Direction::Press
                } else {
                    Direction::Release
                };
                self.enigo
                    .key(key, direction)
                    .map_err(|e| format!("键盘注入失败：{e}"))
            }
            InputEvent::Text { text } => self
                .enigo
                .text(text)
                .map_err(|e| format!("文字输入失败：{e}")),
        }
    }
}

fn primary_screen_size() -> (i32, i32) {
    use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    unsafe {
        (
            GetSystemMetrics(SM_CXSCREEN).max(1),
            GetSystemMetrics(SM_CYSCREEN).max(1),
        )
    }
}

fn mouse_button(name: &str) -> Option<Button> {
    match name {
        "left" => Some(Button::Left),
        "right" => Some(Button::Right),
        "middle" => Some(Button::Middle),
        "back" => Some(Button::Back),
        "forward" => Some(Button::Forward),
        _ => None,
    }
}

/// 浏览器物理键位 → enigo 键。覆盖字母、数字、符号、功能键、方向键与修饰键。
fn key_from_code(code: &str) -> Option<enigo::Key> {
    use enigo::Key;
    if let Some(rest) = code.strip_prefix("Key") {
        let mut chars = rest.chars();
        if let (Some(c), None) = (chars.next(), chars.next()) {
            return Some(Key::Unicode(c.to_ascii_lowercase()));
        }
    }
    if let Some(rest) = code.strip_prefix("Digit") {
        let mut chars = rest.chars();
        if let (Some(c), None) = (chars.next(), chars.next()) {
            return Some(Key::Unicode(c));
        }
    }
    let key = match code {
        "Space" => Key::Space,
        "Enter" | "NumpadEnter" => Key::Return,
        "Tab" => Key::Tab,
        "Escape" => Key::Escape,
        "Backspace" => Key::Backspace,
        "Delete" => Key::Delete,
        "Insert" => Key::Insert,
        "Home" => Key::Home,
        "End" => Key::End,
        "PageUp" => Key::PageUp,
        "PageDown" => Key::PageDown,
        "CapsLock" => Key::CapsLock,
        "ArrowUp" => Key::UpArrow,
        "ArrowDown" => Key::DownArrow,
        "ArrowLeft" => Key::LeftArrow,
        "ArrowRight" => Key::RightArrow,
        "ShiftLeft" | "ShiftRight" => Key::Shift,
        "ControlLeft" | "ControlRight" => Key::Control,
        "AltLeft" | "AltRight" => Key::Alt,
        "MetaLeft" | "MetaRight" => Key::Meta,
        "F1" => Key::F1,
        "F2" => Key::F2,
        "F3" => Key::F3,
        "F4" => Key::F4,
        "F5" => Key::F5,
        "F6" => Key::F6,
        "F7" => Key::F7,
        "F8" => Key::F8,
        "F9" => Key::F9,
        "F10" => Key::F10,
        "F11" => Key::F11,
        "F12" => Key::F12,
        "Minus" => Key::Unicode('-'),
        "Equal" => Key::Unicode('='),
        "BracketLeft" => Key::Unicode('['),
        "BracketRight" => Key::Unicode(']'),
        "Backslash" => Key::Unicode('\\'),
        "Semicolon" => Key::Unicode(';'),
        "Quote" => Key::Unicode('\''),
        "Comma" => Key::Unicode(','),
        "Period" => Key::Unicode('.'),
        "Slash" => Key::Unicode('/'),
        "Backquote" => Key::Unicode('`'),
        _ => return None,
    };
    Some(key)
}

static INJECTOR: OnceLock<Mutex<Option<InputInjector>>> = OnceLock::new();

/// 用全局唯一的输入器注入一条事件。首次调用时惰性初始化。
pub fn inject(event: &InputEvent) -> Result<(), String> {
    let cell = INJECTOR.get_or_init(|| Mutex::new(None));
    let mut guard = cell.lock().map_err(|_| "输入设备锁已损坏".to_string())?;
    if guard.is_none() {
        *guard = Some(InputInjector::new()?);
    }
    guard
        .as_mut()
        .expect("上面刚保证已初始化")
        .apply(event)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn key_code_mapping_covers_common_keys() {
        assert!(key_from_code("KeyA").is_some());
        assert!(key_from_code("Digit1").is_some());
        assert!(key_from_code("Space").is_some());
        assert!(key_from_code("ArrowUp").is_some());
        assert!(key_from_code("ShiftLeft").is_some());
        assert!(key_from_code("F12").is_some());
        assert!(key_from_code("Minus").is_some());
        assert!(key_from_code("UnknownKey").is_none());
    }

    #[test]
    fn mouse_buttons_map_by_name() {
        assert!(mouse_button("left").is_some());
        assert!(mouse_button("right").is_some());
        assert!(mouse_button("middle").is_some());
        assert!(mouse_button("wheel").is_none());
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
