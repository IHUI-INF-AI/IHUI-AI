// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌​‌‍‍​​‌‌‌​‌‍‍‌​‌​​​​​‌‍‍​‌​‌​​​‌​‍‌​‌‌​‌‌‌‍‌‌​‌​‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍​‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍​​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍‌​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌​​‌‌‍‍​​‌​‌‌‌​‍​​‌‌‌​​​‍‍​‌‌​‌​​​‍​‌‌​‌‌‌‌‍‍​‌​​​​​‍‌​‌‌​‌‌‌‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍‌​‌‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‌​​​‌‌‌​‍‍‌​​​​​‌‍‍​​‌​‌‌‌​‍‍‌​‌​​‌​​‍‍​​‌‌​‌‍‍‌​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 本地快捷命令解析器 —— 2026-12-23 立(Skydive 类「不调模型先动手」的确定层)。
//!
//! 目标:高频、低风险、语义完全可判定的桌面临时指令(截图、滚动、点第几个、输入、
//! 组合键、窗口控制、停止)在本地一次解析,零模型调用直接交给 `desktop_computer` 安全内核;
//! 解析不出来的、涉及删除/付款/凭据/关机的,一律返回 `None` 交回模型与确认流。
//!
//! 安全边界:
//!   · 只做**解析**,不执行任何副作用;执行必须走 `desktop_computer::execute_action`,
//!     继续受总开关/四档模式/急停/接管/危险确认约束。
//!   · 危险关键词(关机/删除/清空/付款/密码/验证码/发送…)在读入时直接拒绝,绝不因
//!     「句式很像快捷命令」而绕过确认。
//!   · 不拼接 shell 命令,不接受路径/URL 作为「打开应用」参数。

use serde_json::{json, Value};

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ScrollDirection {
    Up,
    Down,
    Left,
    Right,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum QuickCommand {
    LaunchApp { name: String },
    Screenshot { display: Option<u32> },
    Scroll { direction: ScrollDirection, notches: i32 },
    ClickIndex { index: u32, button: String, count: u32 },
    ClickLabel { label: String, button: String, count: u32 },
    HoverLabel { label: String },
    HoverIndex { index: u32 },
    TypeText { text: String },
    ClipboardSet { content: String },
    Hotkey { keys: Vec<String> },
    PressKey { key: String },
    CloseWindow,
    MinimizeWindow,
    MaximizeWindow,
    RestoreWindow,
    TopmostWindow { enabled: Option<bool> },
    MoveWindow {
        x: Option<i64>,
        y: Option<i64>,
        width: Option<i64>,
        height: Option<i64>,
        dx: Option<i64>,
        dy: Option<i64>,
        center: bool,
    },
    MoveWindowToMonitor { monitor: String },
    MoveWindowToDisplay { display: i64 },
    ResizeWindow { dw: Option<i64>, dh: Option<i64> },
    LayoutWindow {
        center: bool,
        monitor: Option<String>,
        display: Option<i64>,
        width: i64,
        height: i64,
        anchor: Option<String>,
    },
    AnchorWindow { anchor: String },
    ShowDesktop,
    ActivateWindow { window: String },
    MouseMove { x: i64, y: i64 },
    MouseMoveRelative { dx: i64, dy: i64 },
    ClickAt { x: i64, y: i64, button: String, count: u32 },
    Drag { from_x: i64, from_y: i64, to_x: i64, to_y: i64, button: String },
    DragRelative { dx: i64, dy: i64, button: String },
    DragLabel {
        from_label: String,
        to_label: Option<String>,
        to_x: Option<i64>,
        to_y: Option<i64>,
        button: String,
    },
    ClearOverlay,
    Stop,
}

impl QuickCommand {
    pub fn kind(&self) -> &'static str {
        match self {
            Self::LaunchApp { .. } => "launch_app",
            Self::Screenshot { .. } => "screenshot",
            Self::Scroll { .. } => "scroll",
            Self::ClickIndex { .. } => "click_index",
            Self::ClickLabel { .. } => "click_label",
            Self::HoverLabel { .. } => "hover_label",
            Self::HoverIndex { .. } => "hover_index",
            Self::TypeText { .. } => "type_text",
            Self::ClipboardSet { .. } => "clipboard_set",
            Self::Hotkey { .. } => "hotkey",
            Self::PressKey { .. } => "press_key",
            Self::CloseWindow => "close_window",
            Self::MinimizeWindow => "minimize_window",
            Self::MaximizeWindow => "maximize_window",
            Self::RestoreWindow => "restore_window",
            Self::TopmostWindow { .. } => "topmost_window",
            Self::MoveWindow { .. }
            | Self::MoveWindowToMonitor { .. }
            | Self::MoveWindowToDisplay { .. }
            | Self::ResizeWindow { .. }
            | Self::LayoutWindow { .. }
            | Self::AnchorWindow { .. } => "move_window",
            Self::ShowDesktop => "show_desktop",
            Self::ActivateWindow { .. } => "activate_window",
            Self::MouseMove { .. } => "mouse_move",
            Self::MouseMoveRelative { .. } => "mouse_move",
            Self::ClickAt { .. } => "click_at",
            Self::Drag { .. } => "drag",
            Self::DragRelative { .. } => "drag",
            Self::DragLabel { .. } => "drag_label",
            Self::ClearOverlay => "overlay_clear",
            Self::Stop => "stop",
        }
    }

    /// 对外 JSON 契约(HUD/本地桥/日志共用),字段名与 `desktop_computer` 动作参数对齐。
    pub fn to_json(&self) -> Value {
        match self {
            Self::LaunchApp { name } => json!({ "kind": "launch_app", "name": name }),
            Self::Screenshot { display } => {
                json!({ "kind": "screenshot", "displayIndex": display })
            }
            Self::Scroll {
                direction,
                notches,
            } => {
                // 与 desktop_computer::mouse_scroll / MCP schema 同单位:滚轮格,不是 120 倍原始值。
                let delta_y = match direction {
                    ScrollDirection::Up => *notches,
                    ScrollDirection::Down => -*notches,
                    _ => 0,
                };
                let delta_x = match direction {
                    ScrollDirection::Left => -*notches,
                    ScrollDirection::Right => *notches,
                    _ => 0,
                };
                json!({
                    "kind": "scroll",
                    "direction": match direction {
                        ScrollDirection::Up => "up",
                        ScrollDirection::Down => "down",
                        ScrollDirection::Left => "left",
                        ScrollDirection::Right => "right",
                    },
                    "notches": notches,
                    "deltaX": delta_x,
                    "deltaY": delta_y,
                })
            }
            Self::ClickIndex { index, button, count } => {
                json!({
                    "kind": "click_index",
                    "index": index,
                    "button": button,
                    "count": count,
                    "double": *count == 2,
                })
            }
            Self::ClickLabel { label, button, count } => json!({
                "kind": "click_label",
                "label": label,
                "button": button,
                "count": count,
                "double": *count == 2,
            }),
            Self::HoverLabel { label } => json!({ "kind": "hover_label", "label": label }),
            Self::HoverIndex { index } => json!({ "kind": "hover_index", "index": index }),
            Self::TypeText { text } => json!({ "kind": "type_text", "text": text }),
            Self::ClipboardSet { content } => {
                json!({ "kind": "clipboard_set", "content": content })
            }
            Self::Hotkey { keys } => json!({ "kind": "hotkey", "keys": keys }),
            Self::PressKey { key } => json!({ "kind": "press_key", "key": key }),
            Self::CloseWindow => json!({ "kind": "close_window" }),
            Self::MinimizeWindow => json!({ "kind": "minimize_window" }),
            Self::MaximizeWindow => json!({ "kind": "maximize_window" }),
            Self::RestoreWindow => json!({ "kind": "restore_window" }),
            Self::TopmostWindow { enabled } => {
                let mut map = serde_json::Map::new();
                map.insert("kind".to_string(), json!("topmost_window"));
                if let Some(value) = enabled {
                    map.insert("enabled".to_string(), json!(value));
                }
                Value::Object(map)
            }
            Self::MoveWindow {
                x,
                y,
                width,
                height,
                dx,
                dy,
                center,
            } => {
                let mut map = serde_json::Map::new();
                map.insert("kind".to_string(), json!("move_window"));
                for (key, value) in [
                    ("x", x),
                    ("y", y),
                    ("width", width),
                    ("height", height),
                    ("dx", dx),
                    ("dy", dy),
                ] {
                    if let Some(value) = value {
                        map.insert(key.to_string(), json!(value));
                    }
                }
                if *center {
                    map.insert("center".to_string(), json!(true));
                }
                Value::Object(map)
            }
            Self::MoveWindowToMonitor { monitor } => {
                json!({ "kind": "move_window", "monitor": monitor })
            }
            Self::MoveWindowToDisplay { display } => {
                json!({ "kind": "move_window", "displayIndex": display })
            }
            Self::ResizeWindow { dw, dh } => {
                let mut map = serde_json::Map::new();
                map.insert("kind".to_string(), json!("move_window"));
                if let Some(value) = dw {
                    map.insert("dw".to_string(), json!(value));
                }
                if let Some(value) = dh {
                    map.insert("dh".to_string(), json!(value));
                }
                Value::Object(map)
            }
            Self::LayoutWindow {
                center,
                monitor,
                display,
                width,
                height,
                anchor,
            } => {
                let mut map = serde_json::Map::new();
                map.insert("kind".to_string(), json!("move_window"));
                if let Some(anchor) = anchor {
                    map.insert("anchor".to_string(), json!(anchor));
                }
                if *center {
                    map.insert("center".to_string(), json!(true));
                }
                if let Some(monitor) = monitor {
                    map.insert("monitor".to_string(), json!(monitor));
                }
                if let Some(display) = display {
                    map.insert("displayIndex".to_string(), json!(display));
                }
                map.insert("width".to_string(), json!(width));
                map.insert("height".to_string(), json!(height));
                Value::Object(map)
            }
            Self::AnchorWindow { anchor } => {
                let mut map = serde_json::Map::new();
                map.insert("kind".to_string(), json!("move_window"));
                map.insert("anchor".to_string(), json!(anchor));
                Value::Object(map)
            }
            Self::ShowDesktop => json!({ "kind": "show_desktop" }),
            Self::ActivateWindow { window } => {
                json!({ "kind": "activate_window", "window": window })
            }
            Self::MouseMove { x, y } => {
                json!({ "kind": "mouse_move", "x": x, "y": y, "absolute": true })
            }
            Self::MouseMoveRelative { dx, dy } => {
                json!({ "kind": "mouse_move", "x": dx, "y": dy, "absolute": false })
            }
            Self::ClickAt {
                x,
                y,
                button,
                count,
            } => json!({
                "kind": "click_at",
                "x": x,
                "y": y,
                "button": button,
                "count": count,
            }),
            Self::Drag {
                from_x,
                from_y,
                to_x,
                to_y,
                button,
            } => json!({
                "kind": "drag",
                "fromX": from_x,
                "fromY": from_y,
                "toX": to_x,
                "toY": to_y,
                "button": button,
            }),
            Self::DragRelative { dx, dy, button } => json!({
                "kind": "drag",
                "dx": dx,
                "dy": dy,
                "relative": true,
                "button": button,
            }),
            Self::DragLabel {
                from_label,
                to_label,
                to_x,
                to_y,
                button,
            } => {
                let mut map = serde_json::Map::new();
                map.insert("kind".to_string(), json!("drag_label"));
                map.insert("fromLabel".to_string(), json!(from_label));
                if let Some(label) = to_label {
                    map.insert("toLabel".to_string(), json!(label));
                }
                if let (Some(x), Some(y)) = (to_x, to_y) {
                    map.insert("toX".to_string(), json!(x));
                    map.insert("toY".to_string(), json!(y));
                }
                map.insert("button".to_string(), json!(button));
                Value::Object(map)
            }
            Self::ClearOverlay => json!({ "kind": "overlay_clear" }),
            Self::Stop => json!({ "kind": "stop" }),
        }
    }

    /// 把已解析的本地口令翻成桌面电脑控制动作与标准参数;「停止」直接走急停、没有普通动作。
    pub fn to_desktop_action(&self) -> Option<(&'static str, Value)> {
        match self {
            Self::LaunchApp { name } => Some(("launch_app", json!({ "name": name }))),
            Self::Screenshot { display } => Some(("screenshot_screen", json!({ "displayIndex": display }))),
            Self::Scroll { .. } => {
                let value = self.to_json();
                Some((
                    "mouse_scroll",
                    json!({ "deltaX": value["deltaX"], "deltaY": value["deltaY"] }),
                ))
            }
            Self::ClickIndex { index, button, count } => Some((
                "click_index",
                json!({
                    "index": index,
                    "button": button,
                    "count": count,
                    "double": *count == 2,
                }),
            )),
            Self::ClickLabel { label, button, count } => Some((
                "click_label",
                json!({
                    "label": label,
                    "button": button,
                    "count": count,
                    "double": *count == 2,
                }),
            )),
            Self::HoverLabel { label } => Some(("hover_label", json!({ "label": label }))),
            Self::HoverIndex { index } => Some(("hover_index", json!({ "index": index }))),
            Self::TypeText { text } => Some(("keyboard_type", json!({ "text": text }))),
            Self::ClipboardSet { content } => {
                Some(("clipboard_set", json!({ "content": content })))
            }
            Self::Hotkey { keys } => Some(("keyboard_hotkey", json!({ "keys": keys }))),
            Self::PressKey { key } => Some(("keyboard_press", json!({ "key": key }))),
            Self::CloseWindow => Some(("close_window", json!({}))),
            Self::MinimizeWindow => Some(("minimize_window", json!({}))),
            Self::MaximizeWindow => Some(("maximize_window", json!({}))),
            Self::RestoreWindow => Some(("restore_window", json!({}))),
            Self::TopmostWindow { enabled } => {
                let mut params = serde_json::Map::new();
                if let Some(value) = enabled {
                    params.insert("enabled".to_string(), json!(value));
                }
                Some(("topmost_window", Value::Object(params)))
            }
            Self::MoveWindow {
                x,
                y,
                width,
                height,
                dx,
                dy,
                center,
            } => {
                let mut params = serde_json::Map::new();
                for (key, value) in [
                    ("x", x),
                    ("y", y),
                    ("width", width),
                    ("height", height),
                    ("dx", dx),
                    ("dy", dy),
                ] {
                    if let Some(value) = value {
                        params.insert(key.to_string(), json!(value));
                    }
                }
                if *center {
                    params.insert("center".to_string(), json!(true));
                }
                Some(("move_window", Value::Object(params)))
            }
            Self::MoveWindowToMonitor { monitor } => {
                Some(("move_window", json!({ "monitor": monitor })))
            }
            Self::MoveWindowToDisplay { display } => {
                Some(("move_window", json!({ "displayIndex": display })))
            }
            Self::ResizeWindow { dw, dh } => {
                let mut params = serde_json::Map::new();
                if let Some(value) = dw {
                    params.insert("dw".to_string(), json!(value));
                }
                if let Some(value) = dh {
                    params.insert("dh".to_string(), json!(value));
                }
                Some(("move_window", Value::Object(params)))
            }
            Self::LayoutWindow {
                center,
                monitor,
                display,
                width,
                height,
                anchor,
            } => {
                let mut params = serde_json::Map::new();
                if let Some(anchor) = anchor {
                    params.insert("anchor".to_string(), json!(anchor));
                }
                if *center {
                    params.insert("center".to_string(), json!(true));
                }
                if let Some(monitor) = monitor {
                    params.insert("monitor".to_string(), json!(monitor));
                }
                if let Some(display) = display {
                    params.insert("displayIndex".to_string(), json!(display));
                }
                params.insert("width".to_string(), json!(width));
                params.insert("height".to_string(), json!(height));
                Some(("move_window", Value::Object(params)))
            }
            Self::AnchorWindow { anchor } => {
                let mut params = serde_json::Map::new();
                params.insert("anchor".to_string(), json!(anchor));
                Some(("move_window", Value::Object(params)))
            }
            Self::ShowDesktop => Some(("show_desktop", json!({}))),
            Self::ActivateWindow { window } => {
                Some(("activate_window", json!({ "window": window })))
            }
            Self::MouseMove { x, y } => Some((
                "mouse_move",
                json!({ "x": x, "y": y, "absolute": true }),
            )),
            Self::MouseMoveRelative { dx, dy } => Some((
                "mouse_move",
                json!({ "x": dx, "y": dy, "absolute": false }),
            )),
            Self::ClickAt {
                x,
                y,
                button,
                count,
            } => Some((
                "mouse_click",
                json!({ "x": x, "y": y, "button": button, "count": count }),
            )),
            Self::Drag {
                from_x,
                from_y,
                to_x,
                to_y,
                button,
            } => Some((
                "mouse_drag",
                json!({
                    "x": from_x,
                    "y": from_y,
                    "toX": to_x,
                    "toY": to_y,
                    "button": button,
                }),
            )),
            Self::DragRelative { dx, dy, button } => Some((
                "mouse_drag",
                json!({ "dx": dx, "dy": dy, "relative": true, "button": button }),
            )),
            Self::DragLabel {
                from_label,
                to_label,
                to_x,
                to_y,
                button,
            } => {
                let mut params = serde_json::Map::new();
                params.insert("fromLabel".to_string(), json!(from_label));
                if let Some(label) = to_label {
                    params.insert("toLabel".to_string(), json!(label));
                }
                if let (Some(x), Some(y)) = (to_x, to_y) {
                    params.insert("toX".to_string(), json!(x));
                    params.insert("toY".to_string(), json!(y));
                }
                params.insert("button".to_string(), json!(button));
                Some(("drag_label", Value::Object(params)))
            }
            Self::ClearOverlay => None,
            Self::Stop => None,
        }
    }
}

const MAX_INPUT_CHARS: usize = 240;
const MAX_TYPE_CHARS: usize = 500;
const MAX_NOTCHES: i32 = 20;
const MAX_CHAIN_STEPS: usize = 5;
const CHAIN_DELIMS: &[&str] = &["然后", "接着", "并且", "再", "并", "；", ";", "，", ","];

/// 高风险/不可逆动作关键词:命中即交回模型,绝不在本地捷径里执行。
const DANGER_KEYWORDS: &[&str] = &[
    "关机", "重启", "注销", "睡眠", "休眠", "锁屏", "格式化", "删除", "删掉", "删了",
    "清空", "回收站", "卸载", "重置", "修改密码", "改密码", "密码", "验证码", "私钥",
    "助记词", "银行卡", "支付", "付款", "转账", "汇款", "下单", "购买", "发送", "提交",
    "发布", "退出所有", "关闭所有", "结束进程", "杀进程", "注册表", "系统设置", "防火墙", "终端", "命令行", "命令提示符", "控制面板",
    "shutdown", "restart", "reboot", "format", "delete", "erase", "uninstall", "payment", "powershell", "cmd", "regedit",
    "pay ", "transfer", "password", "passcode", "verification code", "private key",
    "seed phrase", "submit", "send ", "publish",
];

fn strip_wake_words(mut text: &str) -> &str {
    const PREFIXES: &[&str] = &[
        "小汇", "智汇", "ihui", "嘿", "请", "帮我", "麻烦你", "麻烦", "你能不能", "可以",
        "首先", "先", "再",
        "hey", "please", "can you",
    ];
    loop {
        let trimmed = text.trim_start_matches(|c: char| c.is_whitespace() || c == ',' || c == '，');
        let lower = trimmed.to_ascii_lowercase();
        let mut matched = false;
        for prefix in PREFIXES {
            if lower.starts_with(prefix) {
                let rest = &trimmed[prefix.len()..];
                // 英文唤醒词后必须有空白,避免把 "help" 当成 "hey" 前缀之类误伤。
                if prefix.is_ascii() && !rest.is_empty() && !rest.starts_with(|c: char| c.is_whitespace()) {
                    continue;
                }
                text = rest;
                matched = true;
                break;
            }
        }
        if !matched {
            return trimmed;
        }
    }
}

fn normalize_input(raw: &str) -> Option<String> {
    let text = raw.trim();
    if text.is_empty() || text.chars().count() > MAX_INPUT_CHARS {
        return None;
    }
    let text = strip_wake_words(text);
    let trimmed = text
        .trim()
        .trim_matches(|c: char| {
            matches!(
                c,
                '。' | '！' | '!' | '？' | '?' | '，' | ',' | '.' | '~' | '～' | '；' | ';'
            )
        })
        .trim();
    if trimmed.is_empty() {
        return None;
    }
    let lower = trimmed.to_ascii_lowercase();
    if DANGER_KEYWORDS.iter().any(|word| lower.contains(word) || trimmed.contains(word)) {
        return None;
    }
    Some(trimmed.to_string())
}

fn strip_wrapping_quotes(value: &str) -> &str {
    let s = value.trim();
    for (open, close) in [
        ('“', '”'),
        ('"', '"'),
        ('「', '」'),
        ('‘', '’'),
        ('\'', '\''),
        ('《', '》'),
    ] {
        if s.starts_with(open) && s.ends_with(close) && s.chars().count() >= 2 {
            let mut chars = s.chars();
            chars.next();
            chars.next_back();
            return chars.as_str();
        }
    }
    s
}

fn parse_cn_number(value: &str) -> Option<u32> {
    let s = value.trim();
    if s.is_empty() {
        return None;
    }
    if let Ok(n) = s.parse::<u32>() {
        return Some(n);
    }
    let mut total: u32 = 0;
    let mut current: u32 = 0;
    for ch in s.chars() {
        match ch {
            '零' => {}
            '一' => current = 1,
            '二' | '两' => current = 2,
            '三' => current = 3,
            '四' => current = 4,
            '五' => current = 5,
            '六' => current = 6,
            '七' => current = 7,
            '八' => current = 8,
            '九' => current = 9,
            '十' => {
                total += if current == 0 { 10 } else { current * 10 };
                current = 0;
            }
            '百' => {
                total += if current == 0 { 100 } else { current * 100 };
                current = 0;
            }
            _ => return None,
        }
    }
    let n = total + current;
    if n == 0 {
        None
    } else {
        Some(n)
    }
}

fn extract_number_before_unit(s: &str, start: usize) -> Option<u32> {
    let rest = s.get(start..)?.trim_start();
    let end = rest
        .find(|c: char| !(c.is_ascii_digit() || matches!(c, '零' | '一' | '二' | '两' | '三' | '四' | '五' | '六' | '七' | '八' | '九' | '十' | '百')))
        .unwrap_or(rest.len());
    if end == 0 {
        return None;
    }
    parse_cn_number(&rest[..end])
}

fn parse_screenshot(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let is_shot = s.contains("截图")
        || s.contains("截屏")
        || s.contains("截个图")
        || s.contains("屏幕截图")
        || (s.contains("截") && (s.contains("图") || s.contains("屏")))
        || lower == "screenshot"
        || lower == "take screenshot"
        || lower == "capture screen";
    if !is_shot {
        return None;
    }
    let display = if s.contains("副屏") || s.contains("第二屏") || s.contains("第二个屏幕") {
        Some(1)
    } else if let Some(pos) = s.find("第") {
        extract_number_before_unit(s, pos + "第".len()).map(|n| n.saturating_sub(1))
    } else if let Some(pos) = s.find("屏幕") {
        // "屏幕2截图" / "2号屏截图"
        let before = s[..pos].trim_end_matches(|c: char| !c.is_ascii_digit());
        let digits: String = before.chars().rev().take_while(|c| c.is_ascii_digit()).collect();
        let restored: String = digits.chars().rev().collect();
        restored.parse::<u32>().ok().map(|n| n.saturating_sub(1))
    } else {
        None
    };
    Some(QuickCommand::Screenshot { display })
}

fn parse_scroll(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let direction = if s.contains("向上滚") || s.contains("往上滚") || s.contains("上滚")
        || lower.contains("scroll up") || lower == "滚上去" || lower == "滚上"
    {
        ScrollDirection::Up
    } else if s.contains("向下滚") || s.contains("往下滚") || s.contains("下滚")
        || lower.contains("scroll down") || lower == "滚下去" || lower == "滚下"
    {
        ScrollDirection::Down
    } else if s.contains("向左滚") || s.contains("往左滚") || lower.contains("scroll left") {
        ScrollDirection::Left
    } else if s.contains("向右滚") || s.contains("往右滚") || lower.contains("scroll right") {
        ScrollDirection::Right
    } else {
        return None;
    };
    let mut notches = 3;
    if s.contains("一屏") || s.contains("整屏") {
        notches = 6;
    } else if s.contains("半屏") {
        notches = 3;
    } else if let Some(pos) = s.find(|c: char| c.is_ascii_digit() || matches!(c, '一' | '二' | '两' | '三' | '四' | '五' | '六' | '七' | '八' | '九' | '十')) {
        if let Some(n) = extract_number_before_unit(s, pos) {
            if n > 0 {
                notches = n as i32;
            }
        }
    } else if s.contains("一下") || s.contains("一点") || lower.contains("one") {
        notches = 1;
    }
    Some(QuickCommand::Scroll {
        direction,
        notches: notches.clamp(1, MAX_NOTCHES),
    })
}

/// 提取句中全部坐标数字(支持负数,多显示器虚拟桌面);单个数绝对值上限 100000。
fn extract_signed_numbers(s: &str) -> Option<Vec<i64>> {
    let chars: Vec<char> = s.chars().collect();
    let mut nums = Vec::new();
    let mut i = 0usize;
    while i < chars.len() {
        if chars[i].is_ascii_digit() {
            let start = i;
            while i < chars.len() && chars[i].is_ascii_digit() {
                i += 1;
            }
            let token: String = chars[start..i].iter().collect();
            let mut n = token.parse::<i64>().ok()?;
            if n > 100_000 {
                return None;
            }
            let negative = start > 0
                && chars[start - 1] == '-'
                && (start < 2 || !chars[start - 2].is_ascii_alphanumeric());
            if negative {
                n = -n;
            }
            nums.push(n);
        } else {
            i += 1;
        }
    }
    Some(nums)
}

/// 从「从 100 200 拖到 300 400」提取四个坐标数字;多于或少于四个一律拒绝。
fn extract_coordinate_numbers(s: &str) -> Option<Vec<i64>> {
    let nums = extract_signed_numbers(s)?;
    if nums.len() == 4 {
        Some(nums)
    } else {
        None
    }
}

/// 「移动鼠标到 100 200」/「把鼠标移到 (100, 200)」/「move mouse to 100 200」:
/// 只解析恰好两个绝对坐标并交给既有 mouse_move 安全内核(仍受屏幕边界/隐私/模式/确认约束)。
fn parse_mouse_move(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mentions_pointer = s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor");
    if !mentions_pointer || !(s.contains("移") || lower.contains("move")) {
        return None;
    }
    // 拖拽/点击/滚动有自己的语义与解析器,不在这里吞掉。
    if s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
    {
        return None;
    }
    let nums = extract_signed_numbers(s)?;
    if nums.len() != 2 {
        return None;
    }
    Some(QuickCommand::MouseMove {
        x: nums[0],
        y: nums[1],
    })
}

/// 「鼠标向右移动 50」/「把指针往左移 30 像素」/「move mouse down 25」:
/// 单方向相对移动恰好一个像素距离(1..=10000),映射既有 mouse_move 的 absolute:false 模式。
/// 从「向右 50 / 往左 30 / up 15」这类单方向相对说法里算出位移;要求方向唯一、
/// 恰好一个 1..=10000 的正整数距离。鼠标移动与相对拖拽共用这一份解析,避免两套漂移。
fn relative_offset(s: &str, lower: &str) -> Option<(i64, i64)> {
    // 「左右 / 右左 / 上下」这类摇摆说法语义不唯一,直接交回模型。
    if s.contains("左右") || s.contains("右左") || s.contains("上下") || s.contains("下上") {
        return None;
    }
    let mut directions: Vec<char> = Vec::new();
    if s.contains("右移") || s.contains("向右") || s.contains("往右") || lower.contains("right") {
        directions.push('R');
    }
    if s.contains("左移") || s.contains("向左") || s.contains("往左") || lower.contains("left") {
        directions.push('L');
    }
    if s.contains("上移") || s.contains("向上") || s.contains("往上") || lower.contains("up") {
        directions.push('U');
    }
    if s.contains("下移") || s.contains("向下") || s.contains("往下") || lower.contains("down") {
        directions.push('D');
    }
    if directions.len() != 1 {
        return None;
    }
    let nums = extract_signed_numbers(s)?;
    if nums.len() != 1 {
        return None;
    }
    let magnitude = nums[0];
    if !(1..=10_000).contains(&magnitude) {
        return None;
    }
    match directions[0] {
        'R' => Some((magnitude, 0)),
        'L' => Some((-magnitude, 0)),
        'U' => Some((0, -magnitude)),
        'D' => Some((0, magnitude)),
        _ => None,
    }
}

fn parse_mouse_move_relative(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mentions_pointer = s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor");
    if !mentions_pointer || !(s.contains("移") || lower.contains("move")) {
        return None;
    }
    if s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
    {
        return None;
    }
    // 带「到 / to」的是绝对坐标移动,交给 parse_mouse_move。
    if s.contains('到') || lower.contains(" to ") {
        return None;
    }
    let (dx, dy) = relative_offset(s, &lower)?;
    Some(QuickCommand::MouseMoveRelative { dx, dy })
}

/// 点击类口令共用的按键与连击次数解析:坐标点击、序号点击、标签点击都从这里取,
/// 避免「右键/中键/双击/三击」在三套解析里各写一份而口径漂移。
fn click_button_and_count(s: &str, lower: &str) -> (&'static str, u32) {
    let button = if s.contains("右键")
        || s.contains("右击")
        || lower.contains("right click")
        || lower.contains("right-click")
    {
        "right"
    } else if s.contains("中键")
        || lower.contains("middle click")
        || lower.contains("middle-click")
    {
        "middle"
    } else {
        "left"
    };
    let count = if s.contains("三击") || lower.contains("triple click") || lower.contains("triple-click") {
        3
    } else if s.contains("双击") || lower.contains("double click") || lower.contains("double-click") {
        2
    } else {
        1
    };
    (button, count)
}

/// 「点击 100 200」/「双击 (100, 200)」/「右键点击 300 400」/「right click 100 200」:
/// 只接受恰好两个坐标数字,按键/连点次数从原句读取,交给已有 mouse_click 安全内核。
fn parse_click_at(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("点") || s.contains("击") || lower.contains("click")) {
        return None;
    }
    if s.contains("拖") || lower.contains("drag") {
        return None;
    }
    let nums = extract_signed_numbers(s)?;
    if nums.len() != 2 {
        return None;
    }
    let (button, count) = click_button_and_count(s, &lower);
    Some(QuickCommand::ClickAt {
        x: nums[0],
        y: nums[1],
        button: button.to_string(),
        count,
    })
}

/// 拖拽类口令共用的按键解析:默认左键,识别「右键拖/按住右键/用中键/right drag/middle button」等写法。
/// 只用于拖拽,不会把「向右拖」里的方向词误当成右键。
fn drag_button(s: &str, lower: &str) -> &'static str {
    if s.contains("右键拖")
        || s.contains("右击拖")
        || s.contains("按住右键")
        || s.contains("用右键")
        || lower.contains("right drag")
        || lower.contains("right-drag")
        || lower.contains("right button")
        || lower.contains("right-click drag")
    {
        "right"
    } else if s.contains("中键拖")
        || s.contains("按住中键")
        || s.contains("用中键")
        || lower.contains("middle drag")
        || lower.contains("middle-drag")
        || lower.contains("middle button")
        || lower.contains("middle-click drag")
    {
        "middle"
    } else {
        "left"
    }
}

/// 「从 100 200 拖到 300 400」/「右键从 100 200 拖到 300 400」/「right drag 100 200 to 300 400」:
/// 只解析四个坐标与拖拽按键并交给已有 mouse_drag 安全内核(仍受屏幕边界/隐私/模式/确认约束)。
fn parse_drag(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("拖") || lower.contains("drag")) {
        return None;
    }
    let nums = extract_coordinate_numbers(s)?;
    let (from_x, from_y, to_x, to_y) = (nums[0], nums[1], nums[2], nums[3]);
    if from_x == to_x && from_y == to_y {
        return None;
    }
    Some(QuickCommand::Drag {
        from_x,
        from_y,
        to_x,
        to_y,
        button: drag_button(s, &lower).to_string(),
    })
}

/// 「把鼠标向右拖 100 像素」/「按住右键把鼠标向右拖 50 像素」/「right drag mouse down 40」:
/// 相对当前位置拖拽,复用 mouse_drag 的 relative 模式;带「到/to」的仍走绝对坐标。
fn parse_drag_relative(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mentions_pointer = s.contains("鼠标")
        || s.contains("指针")
        || s.contains("光标")
        || lower.contains("mouse")
        || lower.contains("cursor");
    if !mentions_pointer || !(s.contains("拖") || lower.contains("drag")) {
        return None;
    }
    if s.contains('到') || lower.contains(" to ") {
        return None;
    }
    // 英文 right/middle drag 里的 right/middle 是拖拽按键,不能同时当成移动方向再判一次。
    let mut direction_lower = lower.clone();
    for phrase in [
        "right-click drag",
        "right drag",
        "right-drag",
        "right button",
        "middle-click drag",
        "middle drag",
        "middle-drag",
        "middle button",
    ] {
        direction_lower = direction_lower.replace(phrase, " ");
    }
    let (dx, dy) = relative_offset(s, &direction_lower)?;
    Some(QuickCommand::DragRelative {
        dx,
        dy,
        button: drag_button(s, &lower).to_string(),
    })
}

fn drag_label_open_quote(ch: char) -> Option<char> {
    match ch {
        '“' => Some('”'),
        '「' => Some('」'),
        '‘' => Some('’'),
        '《' => Some('》'),
        '"' => Some('"'),
        _ => None,
    }
}

/// 在引号外找拖拽连接词,返回(起点字节下标, 连接词字节长度);引号里的「拖到」是标签正文。
fn find_drag_separator(s: &str, lower: &str, needles: &[&str]) -> Option<(usize, usize)> {
    let mut quote: Option<char> = None;
    for (index, ch) in s.char_indices() {
        if let Some(close) = quote {
            if ch == close {
                quote = None;
            }
            continue;
        }
        if let Some(close) = drag_label_open_quote(ch) {
            quote = Some(close);
            continue;
        }
        for &needle in needles {
            if needle.is_ascii() {
                if lower[index..].starts_with(needle) {
                    return Some((index, needle.len()));
                }
            } else if s[index..].starts_with(needle) {
                return Some((index, needle.len()));
            }
        }
    }
    None
}

/// 清理拖拽两端的控件标签:去「把/从/拖动/右键拖/right drag」等引导词,
/// 引号内标签保持原样,非引号标签去掉「按钮/控件/图标/选项」等泛称后缀。
fn looks_like_number_text(text: &str) -> bool {
    text.chars().any(|c| c.is_ascii_digit())
        && text
            .chars()
            .all(|c| c.is_ascii_digit() || c.is_whitespace() || matches!(c, ',' | '-' | '.' | '(' | ')'))
}

fn clean_drag_label(raw: &str) -> Option<String> {
    let mut text = raw.trim_start_matches(|c: char| c.is_whitespace() || c == ':' || c == '：');
    const PREFIXES: &[&str] = &[
        "按住右键拖动", "按住右键拖", "用右键拖动", "用右键拖", "右键拖动", "右键拖",
        "按住右键", "按住中键拖动", "按住中键拖", "用中键拖动", "用中键拖", "中键拖动",
        "中键拖", "按住中键", "用左键拖动", "用左键拖", "左键拖动", "左键拖", "鼠标拖拽",
        "鼠标拖动", "拖动", "拖拽", "拖", "从", "把", "将",
        "right-click drag ", "right drag ", "middle drag ", "left drag ",
        "drag and drop ", "drag ",
    ];
    for _ in 0..4 {
        let before = text.to_string();
        let lower = text.to_ascii_lowercase();
        for &prefix in PREFIXES {
            if prefix.is_ascii() {
                if lower.starts_with(prefix) {
                    text = text[prefix.len()..]
                        .trim_start_matches(|c: char| c.is_whitespace() || c == ':' || c == '：');
                    break;
                }
            } else if let Some(rest) = text.strip_prefix(prefix) {
                text = rest.trim_start_matches(|c: char| c.is_whitespace() || c == ':' || c == '：');
                break;
            }
        }
        if text == before || text.is_empty() {
            break;
        }
    }
    if text.is_empty() {
        return None;
    }
    if let Some(quoted) = extract_quoted_label(text) {
        return normalize_control_label(&quoted);
    }
    let mut body = strip_wrapping_quotes(text.trim()).trim().to_string();
    for &suffix in &["按钮", "控件", "图标", "选项", "这里", "那里"] {
        if let Some(stripped) = body.strip_suffix(suffix) {
            let trimmed = stripped.trim();
            if !trimmed.is_empty() {
                body = trimmed.to_string();
            }
            break;
        }
    }
    normalize_control_label(&body)
}

/// 拖拽终点若只含两个数字(可带括号/逗号/负号)就按坐标处理,带引号的数字串仍当控件标签。
fn drag_label_coordinate_target(raw: &str) -> Option<(i64, i64)> {
    let trimmed = raw.trim();
    if trimmed
        .chars()
        .next()
        .is_some_and(|ch| drag_label_open_quote(ch).is_some())
    {
        return None;
    }
    let nums = extract_signed_numbers(trimmed)?;
    if nums.len() != 2 {
        return None;
    }
    let leftover: String = trimmed
        .chars()
        .filter(|ch| {
            !ch.is_ascii_digit()
                && !ch.is_whitespace()
                && !matches!(ch, ',' | '(' | ')' | '，' | '（' | '）' | '-' | '+')
        })
        .collect();
    if leftover.is_empty() {
        Some((nums[0], nums[1]))
    } else {
        None
    }
}

/// 「把“文件”拖到“归档”」/「右键拖动“文件”到“归档”」/「把“文件”拖到 300 400」/
/// 「drag "File" to "Archive"」:起点与终点都是控件标签(或终点坐标),复用 mouse_drag 的 UIA
/// 控件定位与拖拽注入;窗口拖动、坐标拖拽和滚动仍走各自既有解析器。
fn parse_drag_label(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("拖") || lower.contains("drag")) {
        return None;
    }
    if s.contains("窗口") || lower.contains("window") {
        return None;
    }
    let separators: &[&str] = &[
        "拖动到", "拖拽到", "拖到", "拖至", "拖往", "拖向", "拖进", "拖给", " onto ",
        " into ", " to ",
    ];
    let (start, len) = find_drag_separator(s, &lower, separators).or_else(|| {
        if s.contains("拖") {
            find_drag_separator(s, &lower, &["到", "至"])
        } else {
            None
        }
    })?;
    let source_raw = &s[..start];
    let dest_raw = &s[start + len..];
    if source_raw.trim().is_empty() || dest_raw.trim().is_empty() {
        return None;
    }
    let from_label = clean_drag_label(source_raw)?;
    if matches!(
        from_label.as_str(),
        "鼠标" | "指针" | "光标" | "mouse" | "cursor" | "pointer"
    ) {
        return None;
    }
    let (to_label, to_x, to_y) =
        if let Some((x, y)) = drag_label_coordinate_target(dest_raw) {
            (None, Some(x), Some(y))
        } else {
            (Some(clean_drag_label(dest_raw)?), None, None)
        };
    if looks_like_number_text(&from_label)
        || to_label.as_deref().is_some_and(looks_like_number_text)
    {
        return None;
    }
    if let Some(label) = &to_label {
        if *label == from_label {
            return None;
        }
    }
    Some(QuickCommand::DragLabel {
        from_label,
        to_label,
        to_x,
        to_y,
        button: drag_button(s, &lower).to_string(),
    })
}

fn parse_click_index(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("点") || s.contains("击") || lower.contains("click") || s.contains("选择") || s.contains("选")) {
        return None;
    }
    let (button, count) = click_button_and_count(s, &lower);
    if let Some(pos) = s.find("第") {
        let index = extract_number_before_unit(s, pos + "第".len())?;
        if index >= 1 && index <= 99 {
            return Some(QuickCommand::ClickIndex {
                index,
                button: button.to_string(),
                count,
            });
        }
        return None;
    }
    // 英文 "click 3" / "click item 2" / "right click item 2"
    let english_click = [
        "click",
        "double click",
        "double-click",
        "triple click",
        "triple-click",
        "right click",
        "right-click",
        "middle click",
        "middle-click",
    ]
    .iter()
    .any(|prefix| lower.starts_with(prefix));
    if english_click {
        for token in s.split_whitespace() {
            if let Ok(index) = token.trim_matches(|c: char| !c.is_ascii_digit()).parse::<u32>() {
                if (1..=99).contains(&index) {
                    return Some(QuickCommand::ClickIndex {
                        index,
                        button: button.to_string(),
                        count,
                    });
                }
            }
        }
    }
    None
}

fn extract_quoted_label(s: &str) -> Option<String> {
    let start = s.find(|c: char| matches!(c, '“' | '「' | '"' | '‘' | '《'))?;
    let rest = &s[start..];
    let first = rest.chars().next()?;
    let close = match first {
        '“' => '”',
        '「' => '」',
        '"' => '"',
        '‘' => '’',
        '《' => '》',
        _ => return None,
    };
    let after = &rest[first.len_utf8()..];
    let end = after.find(close)?;
    Some(after[..end].to_string())
}

/// 点击与悬停共用的控件标签清理:去包裹引号、限长 24 字、拒绝没有定位对象的泛称。
fn normalize_control_label(raw: &str) -> Option<String> {
    let label = strip_wrapping_quotes(raw.trim()).trim().to_string();
    if label.is_empty() || label.chars().count() > 24 {
        return None;
    }
    if matches!(
        label.as_str(),
        "按钮" | "这个" | "那个" | "一下" | "这里" | "那里" | "控件" | "上" | "这个按钮" | "这个控件"
    ) {
        return None;
    }
    Some(label)
}

fn parse_click_label(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("点") || s.contains("击") || s.contains("选择") || lower.contains("click")) {
        return None;
    }
    let (button, count) = click_button_and_count(s, &lower);
    let mut label = if let Some(quoted) = extract_quoted_label(s) {
        quoted
    } else {
        let mut body = s;
        for prefix in [
            "右键单击",
            "右键点击",
            "右键点",
            "右击",
            "中键单击",
            "中键点击",
            "中键点",
            "双击",
            "三击",
            "点一下",
            "点击",
            "点按",
            "选择",
            "点",
        ] {
            if let Some(rest) = body.strip_prefix(prefix) {
                body = rest.trim();
                break;
            }
        }
        if body == s {
            return None;
        }
        let mut body = body
            .trim_start_matches(|c: char| c.is_whitespace() || c == ':')
            .trim();
        if body.starts_with('第') || body.is_empty() {
            return None;
        }
        for suffix in ["这个按钮", "按钮", "这个选项", "选项", "这里", "那里"] {
            if let Some(stripped) = body.strip_suffix(suffix) {
                body = stripped.trim();
                break;
            }
        }
        body.to_string()
    };
    label = normalize_control_label(&label)?;
    Some(QuickCommand::ClickLabel {
        label,
        button: button.to_string(),
        count,
    })
}

/// 悬停类口令共用的意图判断:要求明确说「悬停/hover」或「鼠标移到/移过去」,且不能夹带点击/拖拽/滚动动词。
fn is_hover_command_candidate(s: &str, lower: &str) -> bool {
    let mentions_pointer = s.contains("鼠标")
        || s.contains("指针")
        || s.contains("光标")
        || lower.contains("mouse")
        || lower.contains("cursor");
    let has_hover_word = s.contains("悬停") || lower.contains("hover");
    let pointer_move_prefix = mentions_pointer
        && (s.contains("移到") || s.contains("移动到") || s.contains("移过去") || lower.contains("move"));
    if !has_hover_word && !pointer_move_prefix {
        return false;
    }
    !(s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll"))
}

/// 「把鼠标移到第 2 个控件上」/「悬停第 3 个」/「hover over item 3」:
/// 按序号定位控件后只悬停不点击;控件序号口径与 click_index 一致(1-99)。
fn parse_hover_index(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !is_hover_command_candidate(s, &lower) {
        return None;
    }
    if let Some(pos) = s.find('第') {
        let index = extract_number_before_unit(s, pos + "第".len())?;
        if (1..=99).contains(&index) {
            return Some(QuickCommand::HoverIndex { index });
        }
        return None;
    }
    let mut numbers = Vec::new();
    for token in lower.split_whitespace() {
        if let Ok(number) = token
            .trim_matches(|c: char| !c.is_ascii_digit())
            .parse::<u32>()
        {
            numbers.push(number);
        }
    }
    if numbers.len() == 1 {
        let index = numbers[0];
        let english_hover = lower.starts_with("hover")
            || lower.contains(" item ")
            || lower.contains("control")
            || lower.contains("button");
        if english_hover && (1..=99).contains(&index) {
            return Some(QuickCommand::HoverIndex { index });
        }
    }
    None
}

/// 「把鼠标移到“保存”按钮上」/「悬停在“设置”上」/「hover over Save button」:
/// 按标签定位控件后只把指针移过去、不点击,用于触发悬停菜单或提示;复用 click_label 同一套 UIA 定位。
/// 带坐标数字的仍归 parse_mouse_move,不在这里抢。
fn parse_hover_label(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !is_hover_command_candidate(s, &lower) {
        return None;
    }
    let raw = if let Some(quoted) = extract_quoted_label(s) {
        quoted
    } else {
        let mut body = s.trim();
        let lower_body = body.to_ascii_lowercase();
        let prefixes = [
            "把鼠标悬停在",
            "将鼠标悬停在",
            "鼠标悬停在",
            "把鼠标悬停到",
            "鼠标悬停到",
            "悬停在",
            "悬停到",
            "把鼠标移动到",
            "将鼠标移动到",
            "把鼠标移到",
            "将鼠标移到",
            "移动鼠标到",
            "移动鼠标至",
            "鼠标移动到",
            "鼠标移到",
            "把光标移到",
            "把光标移动到",
            "光标移动到",
            "光标移到",
            "指针移到",
            "指针移动到",
            "move mouse over ",
            "move mouse onto ",
            "move mouse to ",
            "move cursor over ",
            "move cursor to ",
            "hover over ",
            "hover on ",
            "hover ",
            "悬停",
        ];
        let mut matched = false;
        for prefix in prefixes {
            if prefix.is_ascii() {
                if lower_body.starts_with(prefix) {
                    body = &body[prefix.len()..];
                    matched = true;
                    break;
                }
            } else if let Some(rest) = body.strip_prefix(prefix) {
                body = rest;
                matched = true;
                break;
            }
        }
        if !matched {
            return None;
        }
        let mut body = body
            .trim_start_matches(|c: char| c.is_whitespace() || c == ':' || c == '：')
            .trim();
        for suffix in [
            "这个按钮",
            "按钮上",
            "按钮",
            "这个控件",
            "控件上",
            "控件",
            "这个选项",
            "选项上",
            "选项",
            "这里",
            "那里",
            "上",
        ] {
            if let Some(stripped) = body.strip_suffix(suffix) {
                body = stripped.trim();
                break;
            }
        }
        let lower_body = body.to_ascii_lowercase();
        if lower_body.ends_with(" button") {
            body = body[..body.len() - " button".len()].trim();
        }
        if body.starts_with('第') {
            return None;
        }
        body.to_string()
    };
    let label = normalize_control_label(&raw)?;
    Some(QuickCommand::HoverLabel { label })
}

fn parse_type_text(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mut body = None;
    for prefix in [
        "在输入框里输入",
        "在输入框输入",
        "输入文本",
        "输入文字",
        "输入内容",
        "帮我输入",
        "输入",
        "键入",
        "打字",
    ] {
        if let Some(rest) = s.strip_prefix(prefix) {
            body = Some(rest);
            break;
        }
    }
    if body.is_none() && lower.starts_with("type ") {
        body = Some(&s[5..]);
    }
    let body = body?.trim_start_matches(|c: char| c.is_whitespace() || c == ':' || c == '：');
    let body = strip_wrapping_quotes(body).trim();
    if body.is_empty() || body == "框" || body.chars().count() > MAX_TYPE_CHARS {
        return None;
    }
    Some(QuickCommand::TypeText {
        text: body.to_string(),
    })
}

/// 剪贴板正文清洗:去前后空白/冒号,剥离成对引号;空文本或超长拒绝。
fn clipboard_body(raw: &str) -> Option<String> {
    let trimmed = raw
        .trim()
        .trim_start_matches(|c: char| c.is_whitespace() || matches!(c, ':' | '：' | ',' | '，'))
        .trim();
    let text = strip_wrapping_quotes(trimmed).trim();
    if text.is_empty() || text.chars().count() > MAX_TYPE_CHARS {
        return None;
    }
    Some(text.to_string())
}

/// 把一段文字写进系统剪贴板(交给既有 clipboard_set 动作;不记录原文到时间线)。
/// 只认明确的「复制到剪贴板」语义,单独的「复制」走 Ctrl+C 快捷键别名。
fn parse_clipboard_set(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let build = |raw: &str| {
        clipboard_body(raw).map(|content| QuickCommand::ClipboardSet { content })
    };
    for lead in ["把", "将"] {
        if let Some(rest) = s.strip_prefix(lead) {
            for suffix in ["复制到剪贴板", "拷贝到剪贴板", "放到剪贴板", "放进剪贴板"] {
                if let Some(body) = rest.strip_suffix(suffix) {
                    return build(body);
                }
            }
        }
    }
    for prefix in ["复制到剪贴板", "拷贝到剪贴板", "放到剪贴板", "放进剪贴板"] {
        if let Some(rest) = s.strip_prefix(prefix) {
            return build(rest);
        }
    }
    if let Some(rest) = s.strip_prefix("复制") {
        for suffix in ["到系统剪贴板", "到剪贴板里", "到剪贴板"] {
            if let Some(body) = rest.strip_suffix(suffix) {
                return build(body);
            }
        }
    }
    if lower.starts_with("copy to clipboard") {
        return build(&s["copy to clipboard".len()..]);
    }
    if lower.starts_with("copy ") {
        for suffix in [" to the clipboard", " to clipboard"] {
            if lower.ends_with(suffix) {
                return build(&s["copy ".len()..s.len() - suffix.len()]);
            }
        }
    }
    None
}

fn hotkey_command(keys: &[&str]) -> QuickCommand {
    QuickCommand::Hotkey {
        keys: keys.iter().map(|key| (*key).to_string()).collect(),
    }
}

/// 按序号切换到第 N 个标签页(浏览器/编辑器通用 Ctrl+1..9,第 9 个也是「最后一个标签页」)。
/// 只做整句别名匹配,不接管「关闭标签页」等破坏性操作;先去掉可选的「切换到/转到/switch to」前缀与空白。
fn parse_tab_index_alias(lower: &str) -> Option<&'static str> {
    const ALIASES: &[(&[&str], &str)] = &[
        (&["第一个标签页", "第一个标签", "第1个标签页", "第1个标签", "标签页1", "标签1", "第一个tab", "第一个页签", "firsttab", "tab1"], "1"),
        (&["第二个标签页", "第二个标签", "第2个标签页", "第2个标签", "标签页2", "标签2", "第二个tab", "第二个页签", "secondtab", "tab2"], "2"),
        (&["第三个标签页", "第三个标签", "第3个标签页", "第3个标签", "标签页3", "标签3", "第三个tab", "第三个页签", "thirdtab", "tab3"], "3"),
        (&["第四个标签页", "第四个标签", "第4个标签页", "第4个标签", "标签页4", "标签4", "第四个tab", "第四个页签", "fourthtab", "tab4"], "4"),
        (&["第五个标签页", "第五个标签", "第5个标签页", "第5个标签", "标签页5", "标签5", "第五个tab", "第五个页签", "fifthtab", "tab5"], "5"),
        (&["第六个标签页", "第六个标签", "第6个标签页", "第6个标签", "标签页6", "标签6", "第六个tab", "第六个页签", "sixthtab", "tab6"], "6"),
        (&["第七个标签页", "第七个标签", "第7个标签页", "第7个标签", "标签页7", "标签7", "第七个tab", "第七个页签", "seventhtab", "tab7"], "7"),
        (&["第八个标签页", "第八个标签", "第8个标签页", "第8个标签", "标签页8", "标签8", "第八个tab", "第八个页签", "eighthtab", "tab8"], "8"),
        (&["第九个标签页", "第九个标签", "第9个标签页", "第9个标签", "标签页9", "标签9", "第九个tab", "第九个页签", "最后一个标签页", "最后一个标签", "最后一个tab", "lasttab", "tab9"], "9"),
    ];
    let trimmed = lower.trim();
    let mut core = trimmed;
    for prefix in ["切换到", "切到", "转到", "switch to ", "go to "] {
        if let Some(rest) = trimmed.strip_prefix(prefix) {
            core = rest.trim();
            break;
        }
    }
    let compact: String = core.chars().filter(|c| !c.is_whitespace()).collect();
    ALIASES
        .iter()
        .find(|(aliases, _)| aliases.contains(&compact.as_str()))
        .map(|(_, key)| *key)
}

/// 常用编辑快捷键的自然说法别名:复用既有 Hotkey/PressKey 与安全内核,
/// 只做整句精确匹配(如「复制」「粘贴」「保存」「回车」),不新增底层动作。
fn parse_shortcut_alias(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    match lower.as_str() {
        "复制" | "拷贝" | "copy" => return Some(hotkey_command(&["Ctrl", "C"])),
        "粘贴" | "贴上" | "paste" => return Some(hotkey_command(&["Ctrl", "V"])),
        "剪切" | "剪下" | "cut" => return Some(hotkey_command(&["Ctrl", "X"])),
        "全选" | "select all" => return Some(hotkey_command(&["Ctrl", "A"])),
        "撤销" | "撤回" | "undo" => return Some(hotkey_command(&["Ctrl", "Z"])),
        "重做" | "恢复" | "redo" => return Some(hotkey_command(&["Ctrl", "Y"])),
        "保存" | "save" => return Some(hotkey_command(&["Ctrl", "S"])),
        "新建" | "new" => return Some(hotkey_command(&["Ctrl", "N"])),
        "查找" | "find" => return Some(hotkey_command(&["Ctrl", "F"])),
        "打印" | "print" => return Some(hotkey_command(&["Ctrl", "P"])),
        "另存为" | "保存为" | "save as" => return Some(hotkey_command(&["Ctrl", "Shift", "S"])),
        "打开文件" | "open file" => return Some(hotkey_command(&["Ctrl", "O"])),
        "新建窗口" | "新窗口" | "open new window" | "new window" => {
            return Some(hotkey_command(&["Ctrl", "N"]))
        }
        "地址栏" | "聚焦地址栏" | "打开地址栏" | "focus address bar" | "address bar" => {
            return Some(hotkey_command(&["Ctrl", "L"]))
        }
        "下载内容" | "打开下载" | "查看下载" | "downloads" => {
            return Some(hotkey_command(&["Ctrl", "J"]))
        }
        "添加书签" | "收藏当前页" | "收藏这个页面" | "bookmark this page" => {
            return Some(hotkey_command(&["Ctrl", "D"]))
        }
        "开发者工具" | "打开开发者工具" | "devtools" | "developer tools" => {
            return Some(QuickCommand::PressKey {
                key: "F12".to_string(),
            })
        }
        "粘贴纯文本" | "粘贴为纯文本" | "纯文本粘贴" | "paste as plain text" | "paste plain text" => {
            return Some(hotkey_command(&["Ctrl", "Shift", "V"]))
        }
        "新标签页" | "新建标签页" | "打开新标签页" | "new tab" => {
            return Some(hotkey_command(&["Ctrl", "T"]))
        }
        "重新打开标签页" | "重新打开关闭的标签页" | "恢复关闭的标签页" | "reopen tab"
        | "reopen closed tab" => {
            return Some(hotkey_command(&["Ctrl", "Shift", "T"]))
        }
        "历史记录" | "浏览历史" | "history" => {
            return Some(hotkey_command(&["Ctrl", "H"]))
        }
        "强制刷新" | "硬刷新" | "hard refresh" | "force reload" => {
            return Some(hotkey_command(&["Ctrl", "Shift", "R"]))
        }
        "刷新" | "刷新页面" | "重新加载" | "refresh" | "reload" => {
            return Some(QuickCommand::PressKey {
                key: "F5".to_string(),
            })
        }
        "全屏" | "退出全屏" | "切换全屏" | "fullscreen" => {
            return Some(QuickCommand::PressKey {
                key: "F11".to_string(),
            })
        }
        "放大" | "放大页面" | "zoom in" => return Some(hotkey_command(&["Ctrl", "="])),
        "缩小" | "缩小页面" | "zoom out" => return Some(hotkey_command(&["Ctrl", "-"])),
        "默认大小" | "恢复默认大小" | "原始大小" | "实际大小" | "zoom reset" => {
            return Some(hotkey_command(&["Ctrl", "0"]))
        }
        "后退" | "返回上一页" | "go back" => return Some(hotkey_command(&["Alt", "Left"])),
        "前进" | "前进一页" | "go forward" => return Some(hotkey_command(&["Alt", "Right"])),
        "下一个标签页" | "下一个标签" | "下一标签页" | "next tab" => {
            return Some(hotkey_command(&["Ctrl", "Tab"]))
        }
        "上一个标签页" | "上一个标签" | "上一标签页" | "previous tab" => {
            return Some(hotkey_command(&["Ctrl", "Shift", "Tab"]))
        }
        "左半屏" | "放到左半屏" | "贴到左边" | "贴靠左边" | "窗口放左边" | "向左分屏" => {
            return Some(hotkey_command(&["Win", "Left"]))
        }
        "右半屏" | "放到右半屏" | "贴到右边" | "贴靠右边" | "窗口放右边" | "向右分屏" => {
            return Some(hotkey_command(&["Win", "Right"]))
        }
        "切换窗口" | "下一个窗口" | "下一个应用" | "switch window" | "next window" | "next app" => {
            return Some(hotkey_command(&["Alt", "Tab"]))
        }
        "上一个窗口" | "上一个应用" | "previous window" | "prev window" | "previous app" => {
            return Some(hotkey_command(&["Alt", "Shift", "Tab"]))
        }
        "任务视图" | "所有窗口" | "task view" => return Some(hotkey_command(&["Win", "Tab"])),
        "播放" | "暂停播放" | "暂停播放键" | "播放暂停" | "播放/暂停" | "暂停/播放" | "play" | "pause playback" | "play pause"
        | "play/pause" => {
            return Some(QuickCommand::PressKey {
                key: "MediaPlayPause".to_string(),
            })
        }
        "下一首" | "下一曲" | "下一首歌" | "next track" | "next song" => {
            return Some(QuickCommand::PressKey {
                key: "MediaNextTrack".to_string(),
            })
        }
        "上一首" | "上一曲" | "上一首歌" | "previous track" | "prev track"
        | "previous song" => {
            return Some(QuickCommand::PressKey {
                key: "MediaPrevTrack".to_string(),
            })
        }
        "静音" | "取消静音" | "切换静音" | "mute" | "unmute" | "toggle mute" => {
            return Some(QuickCommand::PressKey {
                key: "VolumeMute".to_string(),
            })
        }
        "音量加" | "音量增大" | "增大音量" | "调大音量" | "大点声" | "volume up" => {
            return Some(QuickCommand::PressKey {
                key: "VolumeUp".to_string(),
            })
        }
        "音量减" | "音量减小" | "减小音量" | "调小音量" | "小点声" | "volume down" => {
            return Some(QuickCommand::PressKey {
                key: "VolumeDown".to_string(),
            })
        }
        _ => {}
    }
    if let Some(index) = parse_tab_index_alias(&lower) {
        return Some(hotkey_command(&["Ctrl", index]));
    }
    let key = match lower.as_str() {
        "回车" | "换行" | "enter" | "return" => "Enter",
        "取消" | "取消键" | "esc" | "escape" => "Esc",
        "空格" | "空格键" | "space" => "Space",
        "退格" | "退格键" | "backspace" => "Backspace",
        "制表符" | "tab" => "Tab",
        "上一页" | "向上翻页" | "往上翻一页" | "往前翻一页" | "page up" | "pgup" => "PageUp",
        "下一页" | "向下翻页" | "往下翻一页" | "往后翻一页" | "page down" | "pgdn" => "PageDown",
        "上箭头" | "向上箭头" | "上方向键" | "向上方向键" | "up arrow" | "arrow up" => "Up",
        "下箭头" | "向下箭头" | "下方向键" | "向下方向键" | "down arrow" | "arrow down" => "Down",
        "左箭头" | "向左箭头" | "左方向键" | "向左方向键" | "left arrow" | "arrow left" => "Left",
        "右箭头" | "向右箭头" | "右方向键" | "向右方向键" | "right arrow" | "arrow right" => "Right",
        "回到顶部" | "到顶部" | "滚到顶部" | "去顶部" | "顶部" | "top" => "Home",
        "回到底部" | "到底部" | "滚到底部" | "去底部" | "底部" | "bottom" => "End",
        _ => return None,
    };
    Some(QuickCommand::PressKey {
        key: key.to_string(),
    })
}

fn normalize_key_name(raw: &str) -> Option<String> {
    let key = raw.trim();
    if key.is_empty() {
        return None;
    }
    let lower = key.to_ascii_lowercase();
    let canonical = match lower.as_str() {
        "ctrl" | "control" | "控制" => "Ctrl".to_string(),
        "shift" | "上档" => "Shift".to_string(),
        "alt" | "option" | "opt" => "Alt".to_string(),
        "win" | "windows" | "meta" | "super" | "cmd" | "command" | "徽标" => "Win".to_string(),
        "esc" | "escape" | "退出键" => "Esc".to_string(),
        "enter" | "return" | "回车" | "回车键" => "Enter".to_string(),
        "tab" | "制表符" => "Tab".to_string(),
        "space" | "spacebar" | "空格" => "Space".to_string(),
        "backspace" | "退格" | "退格键" => "Backspace".to_string(),
        "delete" | "del" | "删除键" => "Delete".to_string(),
        "up" | "arrowup" | "上" | "上方向键" => "Up".to_string(),
        "down" | "arrowdown" | "下" | "下方向键" => "Down".to_string(),
        "left" | "arrowleft" | "左" | "左方向键" => "Left".to_string(),
        "right" | "arrowright" | "右" | "右方向键" => "Right".to_string(),
        "home" => "Home".to_string(),
        "end" => "End".to_string(),
        "pageup" | "pgup" => "PageUp".to_string(),
        "pagedown" | "pgdn" => "PageDown".to_string(),
        "capslock" => "CapsLock".to_string(),
        "printscreen" | "prtsc" => "PrintScreen".to_string(),
        _ => {
            if lower.len() == 1 && lower.chars().all(|c| c.is_ascii_alphanumeric()) {
                lower.to_ascii_uppercase()
            } else if lower.starts_with('f')
                && lower[1..].chars().all(|c| c.is_ascii_digit())
                && (1..=24).contains(&lower[1..].parse::<u32>().unwrap_or(0))
            {
                lower.to_ascii_uppercase()
            } else {
                return None;
            }
        }
    };
    Some(canonical)
}

fn is_modifier(key: &str) -> bool {
    matches!(key, "Ctrl" | "Shift" | "Alt" | "Win")
}

fn parse_keys(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mut body = None;
    for prefix in [
        "按下快捷键",
        "按快捷键",
        "快捷键",
        "按一下",
        "按下",
        "按住",
        "按",
        "press",
        "hotkey",
        "shortcut",
    ] {
        if let Some(rest) = s.strip_prefix(prefix) {
            body = Some(rest.trim());
            break;
        }
        if let Some(rest) = lower.strip_prefix(prefix) {
            // 用原始字符串按相同字符数切片,保留用户键名大小写。
            let start = s.len() - rest.len();
            body = Some(s[start..].trim());
            break;
        }
    }
    let body = body?;
    if body.is_empty() {
        return None;
    }
    let parts: Vec<&str> = if body.contains('+') {
        body.split('+').map(str::trim).filter(|p| !p.is_empty()).collect()
    } else {
        body.split_whitespace().collect()
    };
    if parts.is_empty() || parts.len() > 4 {
        return None;
    }
    let mut keys = Vec::new();
    for part in parts {
        keys.push(normalize_key_name(part)?);
    }
    if keys.len() == 1 {
        if is_modifier(&keys[0]) {
            return None;
        }
        return Some(QuickCommand::PressKey {
            key: keys.remove(0),
        });
    }
    // 主键必须恰有一个,修饰键不能重复。
    let mut modifiers: Vec<String> = Vec::new();
    let mut main_key: Option<String> = None;
    for key in keys {
        if is_modifier(&key) {
            if modifiers.contains(&key) {
                return None;
            }
            modifiers.push(key);
        } else if main_key.is_none() {
            main_key = Some(key);
        } else {
            return None;
        }
    }
    let main_key = main_key?;
    let mut ordered = Vec::new();
    for modifier in ["Ctrl", "Alt", "Shift", "Win"] {
        if modifiers.iter().any(|m| m == modifier) {
            ordered.push(modifier.to_string());
        }
    }
    ordered.push(main_key);
    Some(QuickCommand::Hotkey { keys: ordered })
}

/// 应用名安全校验(解析与原生执行两端共用):只允许短名称,拒绝路径/URL/命令分隔符/
/// 后续动作链与危险关键词,防止「打开应用」被当成任意命令执行入口。
pub(crate) fn safe_app_name(raw: &str) -> Option<String> {
    let name = strip_wrapping_quotes(raw.trim()).trim();
    if name.is_empty() || name.chars().count() > 30 {
        return None;
    }
    let lower = name.to_lowercase();
    if DANGER_KEYWORDS
        .iter()
        .any(|word| lower.contains(word) || name.contains(word))
    {
        return None;
    }
    if name.contains(['/', '\\', ':', ';', '|', '&', '<', '>', '$', '`', '\n', '\r'])
        || lower.contains("http")
        || lower.contains("www.")
        || name.contains("然后")
        || name.contains("并且")
        || name.contains("并")
        || name.contains("再")
        || name.contains("搜索")
    {
        return None;
    }
    Some(name.to_string())
}

fn parse_launch_app(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let body = if let Some(rest) = s.strip_prefix("打开") {
        rest
    } else if let Some(rest) = s.strip_prefix("启动") {
        rest
    } else if let Some(rest) = s.strip_prefix("运行") {
        rest
    } else if let Some(rest) = lower.strip_prefix("open ") {
        &s[s.len() - rest.len()..]
    } else if let Some(rest) = lower.strip_prefix("launch ") {
        &s[s.len() - rest.len()..]
    } else {
        return None;
    };
    let name = safe_app_name(body)?;
    Some(QuickCommand::LaunchApp { name })
}

/// 「切到窗口 记事本」/「切换到“记事本”」/「switch to notepad」:复用窗口切换动作与
/// `safe_app_name` 的名称校验(拒绝路径/命令分隔符/危险词),不新增第二套输入通道。
fn parse_activate_window(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mut body: Option<&str> = None;
    for prefix in [
        "切换到窗口",
        "切到窗口",
        "切换到",
        "切换至",
        "切到",
        "切回",
        "激活窗口",
        "激活",
    ] {
        if let Some(rest) = s.strip_prefix(prefix) {
            body = Some(rest);
            break;
        }
    }
    if body.is_none() {
        for prefix in ["switch to ", "activate "] {
            if lower.starts_with(prefix) {
                body = Some(&s[prefix.len()..]);
                break;
            }
        }
    }
    let body = body?.trim_start_matches(|c: char| c.is_whitespace() || c == ':' || c == '：');
    let mut name = strip_wrapping_quotes(body.trim()).trim();
    if let Some(stripped) = name.strip_suffix("窗口") {
        name = stripped.trim();
    }
    if name.is_empty()
        || matches!(
            name,
            "上一个" | "下一个" | "上一个窗口" | "下一个窗口" | "上一窗口" | "下一窗口"
        )
    {
        return None;
    }
    let window = safe_app_name(name)?;
    Some(QuickCommand::ActivateWindow { window })
}

/// 「把窗口置顶」/「取消窗口置顶」/「切换窗口置顶」/「always on top」/「pin window」:
/// 不传 enabled 时切换当前置顶状态;要求出现“窗口/window”或整句就是置顶口令,避免误吞聊天置顶。
fn parse_topmost_window(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    let mentions_window = s.contains("窗口") || lower.contains("window");
    if !mentions_window
        && !matches!(
            lower.as_str(),
            "置顶" | "取消置顶" | "切换置顶" | "always on top" | "topmost"
        )
    {
        return None;
    }
    let mentions_top = s.contains("置顶")
        || lower.contains("topmost")
        || lower.contains("always on top")
        || lower.contains("pin");
    let toggle = mentions_top
        && (s.contains("切换") || lower.contains("toggle") || lower.contains("switch"));
    if toggle {
        return Some(QuickCommand::TopmostWindow { enabled: None });
    }
    let off = s.contains("取消置顶")
        || s.contains("取消窗口置顶")
        || s.contains("解除置顶")
        || s.contains("不置顶")
        || lower.contains("unpin")
        || lower.contains("not always on top")
        || lower.contains("disable topmost")
        || lower.contains("remove topmost");
    if off {
        return Some(QuickCommand::TopmostWindow {
            enabled: Some(false),
        });
    }
    let on = s.contains("置顶")
        || lower.contains("always on top")
        || lower.contains("on top")
        || lower.contains("topmost")
        || lower.contains("pin window")
        || lower.contains("pin this window");
    if on {
        return Some(QuickCommand::TopmostWindow {
            enabled: Some(true),
        });
    }
    None
}

/// 从口令里取目标显示器序号(0 起):支持「第 2 块屏幕」「第二台显示器」「2 号屏」
/// 「屏幕 2 / 显示器 3 / display 2 / monitor 2 / second monitor」,复用既有中文数字解析。
fn numbered_display_index(s: &str, lower: &str) -> Option<i64> {
    let checked = |n: u32| -> Option<i64> {
        (1..=16).contains(&n).then_some((n as i64) - 1)
    };
    if let Some(pos) = s.find("第") {
        if let Some(n) = extract_number_before_unit(s, pos + "第".len()) {
            return checked(n);
        }
    }
    if let Some(pos) = s.find('号') {
        let before = s[..pos].trim_end();
        let digits: String = before
            .chars()
            .rev()
            .take_while(|c| c.is_ascii_digit())
            .collect::<String>()
            .chars()
            .rev()
            .collect();
        if let Ok(n) = digits.parse::<u32>() {
            return checked(n);
        }
    }
    for keyword in ["显示屏", "显示器", "屏幕", "display", "monitor", "screen"] {
        let source = if keyword.is_ascii() { lower } else { s };
        if let Some(pos) = source.find(keyword) {
            if let Some(n) = extract_number_before_unit(s, pos + keyword.len()) {
                return checked(n);
            }
        }
    }
    if lower.contains("monitor") || lower.contains("screen") || lower.contains("display") {
        for (word, n) in [
            ("first", 1),
            ("1st", 1),
            ("second", 2),
            ("2nd", 2),
            ("third", 3),
            ("3rd", 3),
            ("fourth", 4),
            ("4th", 4),
            ("fifth", 5),
            ("5th", 5),
            ("sixth", 6),
            ("6th", 6),
            ("seventh", 7),
            ("7th", 7),
            ("eighth", 8),
            ("8th", 8),
        ] {
            if lower.contains(word) {
                return checked(n);
            }
        }
    }
    None
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum WindowMonitorChoice {
    Monitor(String),
    Display(i64),
}

/// 从「下一块屏幕 / 主屏 / 左边显示器 / 第 2 块屏幕 / display 2」识别目标显示器,不做语义拦截;
/// 调用方按各自场景决定是否允许与居中/大小组合。
fn detect_window_monitor_target(s: &str, lower: &str) -> Option<WindowMonitorChoice> {
    if let Some(display) = numbered_display_index(s, lower) {
        return Some(WindowMonitorChoice::Display(display));
    }
    let next = s.contains("下一")
        || s.contains("下个")
        || s.contains("下块")
        || s.contains("另一")
        || lower.contains("next")
        || lower.contains("another");
    let prev = s.contains("上一")
        || s.contains("上个")
        || s.contains("前一块")
        || s.contains("前一个")
        || s.contains("前一屏")
        || lower.contains("previous")
        || lower.contains("prev ")
        || lower.ends_with("prev");
    let primary = s.contains("主屏")
        || s.contains("主显示器")
        || s.contains("主屏幕")
        || lower.contains("primary")
        || lower.contains("main monitor")
        || lower.contains("main display")
        || lower.contains("main screen");
    let left = lower.contains("left")
        || s.contains("左边")
        || s.contains("左侧")
        || s.contains("左屏")
        || s.contains("左显示器")
        || s.contains("左显示屏");
    let right = lower.contains("right")
        || s.contains("右边")
        || s.contains("右侧")
        || s.contains("右屏")
        || s.contains("右显示器")
        || s.contains("右显示屏");
    let targets = [
        ("next", next),
        ("prev", prev),
        ("primary", primary),
        ("left", left),
        ("right", right),
    ];
    let matched: Vec<&str> = targets
        .iter()
        .filter(|(_, hit)| *hit)
        .map(|(name, _)| *name)
        .collect();
    if matched.len() != 1 {
        return None;
    }
    Some(WindowMonitorChoice::Monitor(matched[0].to_string()))
}

/// 数字之间带 x / × / * / 乘 的尺寸写法(如 800×600、800x600),用于识别窗口大小组合口令。
fn has_dimension_pair_marker(s: &str) -> bool {
    let chars: Vec<char> = s.chars().collect();
    for i in 0..chars.len() {
        if !chars[i].is_ascii_digit() {
            continue;
        }
        let mut j = i + 1;
        while j < chars.len() && chars[j].is_whitespace() {
            j += 1;
        }
        if j >= chars.len() || !matches!(chars[j], 'x' | 'X' | '×' | '*' | '乘') {
            continue;
        }
        let mut k = j + 1;
        while k < chars.len() && chars[k].is_whitespace() {
            k += 1;
        }
        if k < chars.len() && chars[k].is_ascii_digit() {
            return true;
        }
    }
    false
}

fn has_window_anchor_wording(s: &str, lower: &str) -> bool {
    s.contains("对齐")
        || s.contains("贴齐")
        || s.contains("靠齐")
        || s.contains("贴边")
        || s.contains("贴")
        || s.contains("靠")
        || lower.contains("align")
        || lower.contains("snap")
        || lower.contains("dock")
}

fn mentions_direction_monitor(s: &str, lower: &str) -> bool {
    s.contains("左边屏幕")
        || s.contains("左侧屏幕")
        || s.contains("右边屏幕")
        || s.contains("右侧屏幕")
        || s.contains("左边显示器")
        || s.contains("左侧显示器")
        || s.contains("右边显示器")
        || s.contains("右侧显示器")
        || s.contains("左显示器")
        || s.contains("右显示器")
        || lower.contains("left monitor")
        || lower.contains("right monitor")
        || lower.contains("left display")
        || lower.contains("right display")
}

/// 识别贴边/贴角方向并返回规范值;同轴同时出现相反方向、或没有方向时返回 None。
fn detect_window_anchor_target(s: &str, lower: &str) -> Option<&'static str> {
    let left = s.contains("左边")
        || s.contains("左侧")
        || s.contains("左沿")
        || s.contains("左边缘")
        || s.contains("左缘")
        || s.contains("左上")
        || s.contains("左下")
        || contains_en_token(lower, "left");
    let right = s.contains("右边")
        || s.contains("右侧")
        || s.contains("右沿")
        || s.contains("右边缘")
        || s.contains("右缘")
        || s.contains("右上")
        || s.contains("右下")
        || contains_en_token(lower, "right");
    let top = s.contains("顶部")
        || s.contains("上边")
        || s.contains("上沿")
        || s.contains("顶边")
        || s.contains("上方")
        || s.contains("左上")
        || s.contains("右上")
        || contains_en_token(lower, "top");
    let bottom = s.contains("底部")
        || s.contains("下边")
        || s.contains("下沿")
        || s.contains("底边")
        || s.contains("下方")
        || s.contains("左下")
        || s.contains("右下")
        || contains_en_token(lower, "bottom");
    if (left && right) || (top && bottom) {
        return None;
    }
    match (left, right, top, bottom) {
        (true, false, true, false) => Some("top-left"),
        (false, true, true, false) => Some("top-right"),
        (true, false, false, true) => Some("bottom-left"),
        (false, true, false, true) => Some("bottom-right"),
        (true, false, false, false) => Some("left"),
        (false, true, false, false) => Some("right"),
        (false, false, true, false) => Some("top"),
        (false, false, false, true) => Some("bottom"),
        _ => None,
    }
}

/// 「把窗口对齐到屏幕左边」/「窗口对齐屏幕右下角」/「把窗口靠到屏幕右边并保持大小」/
/// 「align window to left edge」/「snap window to top-left corner without resizing」:
/// 只接管明确用「对齐/贴齐/靠齐/贴边/align」或「保持大小 + 贴/靠/snap/dock」表达贴边且不夹带数字尺寸的句子;
/// 仍保留「贴到左边/左半屏」等既有分屏快捷键语义,不被本解析劫持。
fn parse_window_anchor(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor")
        || s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
        || s.contains("居中")
        || lower.contains("center")
        || s.contains("最小化")
        || s.contains("最大化")
        || s.contains("关闭")
        || s.contains("置顶")
        || s.contains("还原")
        || s.contains("切换窗口")
        || s.contains("截屏")
        || s.contains("截图")
        || s.contains("输入")
        || s.contains("打开")
        || s.contains("半屏")
        || s.contains("分屏")
        || mentions_direction_monitor(s, &lower)
        || extract_signed_numbers(s).is_some_and(|nums| !nums.is_empty())
    {
        return None;
    }
    let keep_size = s.contains("保持大小")
        || s.contains("保持原大小")
        || s.contains("保持窗口大小")
        || s.contains("不改变大小")
        || s.contains("不改变窗口大小")
        || s.contains("大小不变")
        || s.contains("窗口大小不变")
        || lower.contains("keep size")
        || lower.contains("keep window size")
        || lower.contains("same size")
        || lower.contains("without resizing")
        || lower.contains("without resize")
        || lower.contains("no resize");
    let explicit = s.contains("对齐")
        || s.contains("贴齐")
        || s.contains("靠齐")
        || s.contains("贴边")
        || lower.contains("align")
        || (keep_size
            && (s.contains("贴")
                || s.contains("靠")
                || lower.contains("snap")
                || lower.contains("dock")));
    if !explicit {
        return None;
    }
    let cleaned = s
        .replace("保持原大小", "")
        .replace("保持窗口大小", "")
        .replace("保持大小", "")
        .replace("不改变窗口大小", "")
        .replace("不改变大小", "")
        .replace("窗口大小不变", "")
        .replace("大小不变", "");
    let cleaned_lower = cleaned
        .to_ascii_lowercase()
        .replace("keep window size", "")
        .replace("keep size", "")
        .replace("same size", "")
        .replace("without resizing", "")
        .replace("without resize", "")
        .replace("no resize", "");
    if cleaned.contains("大小")
        || cleaned.contains("尺寸")
        || cleaned.contains("宽")
        || cleaned.contains("高")
        || cleaned.contains("设为")
        || cleaned.contains("设置")
        || cleaned.contains("调整")
        || cleaned_lower.contains("size")
        || cleaned_lower.contains("resize")
        || cleaned_lower.contains("width")
        || cleaned_lower.contains("height")
        || cleaned_lower.contains("adjust")
    {
        return None;
    }
    let anchor = detect_window_anchor_target(s, &lower)?;
    Some(QuickCommand::AnchorWindow {
        anchor: anchor.to_string(),
    })
}

/// 「把窗口移到下一块屏幕」/「移到主屏」/「移到左边显示器」/「移到第 2 块屏幕」:
/// 只接管明确提到窗口与屏幕/显示器的句子;多个方向词、无方向词或夹带大小设置的不猜,交给组合口令/居中解析。
fn parse_window_monitor(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor")
    {
        return None;
    }
    if s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
        || s.contains("居中")
        || lower.contains("center")
        || s.contains("大小")
        || s.contains("尺寸")
        || s.contains("宽")
        || s.contains("高")
        || lower.contains("width")
        || lower.contains("height")
        || lower.contains("resize")
        || lower.contains("size")
        || s.contains("设为")
        || s.contains("设置为")
        || s.contains("设成")
        || s.contains("改成")
        || s.contains("调整为")
        || has_dimension_pair_marker(s)
        || s.contains("同时")
        || s.contains('并')
        || s.contains("然后")
    {
        return None;
    }
    let mentions_screen = s.contains("屏幕")
        || s.contains("显示器")
        || s.contains("显示屏")
        || s.contains("主屏")
        || s.contains("副屏")
        || s.contains("左屏")
        || s.contains("右屏")
        || s.contains("下一屏")
        || s.contains("上一屏")
        || s.contains("下个屏")
        || s.contains("上个屏")
        || s.contains("下一块屏")
        || s.contains("上一块屏")
        || s.contains("号屏")
        || lower.contains("monitor")
        || lower.contains("display")
        || lower.contains("screen");
    if !mentions_screen {
        return None;
    }
    match detect_window_monitor_target(s, &lower)? {
        WindowMonitorChoice::Display(display) => Some(QuickCommand::MoveWindowToDisplay { display }),
        WindowMonitorChoice::Monitor(monitor) => {
            // 方向目标后还跟着数字说明夹带了额外尺寸/坐标信息,不猜,交回模型或组合口令。
            let has_extra_numbers = extract_signed_numbers(s)
                .map(|nums| !nums.is_empty())
                .unwrap_or(false);
            if has_extra_numbers {
                return None;
            }
            Some(QuickCommand::MoveWindowToMonitor { monitor })
        }
    }
}

/// 「把窗口居中」/「窗口居中」/「center window」:只认明确提到窗口的固定说法,
/// 避免和正文输入、标注文字等指令抢语义;居中基准与任务栏避让由桌面动作 native 侧计算。
fn parse_window_center(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
    {
        return None;
    }
    let normalized = lower.trim();
    let matched = matches!(
        normalized,
        "把窗口居中"
            | "窗口居中"
            | "居中窗口"
            | "居中当前窗口"
            | "把当前窗口居中"
            | "窗口放中间"
            | "把窗口放中间"
            | "把窗口放到屏幕中间"
            | "把窗口移到屏幕中间"
            | "把窗口放到屏幕中央"
            | "把窗口移到屏幕中央"
            | "把窗口放到屏幕正中间"
            | "把窗口移到屏幕正中间"
            | "窗口放到屏幕中央"
            | "窗口移到屏幕中央"
            | "窗口放到正中间"
            | "center window"
            | "center the window"
            | "center current window"
            | "center the current window"
    );
    if !matched {
        return None;
    }
    Some(QuickCommand::MoveWindow {
        x: None,
        y: None,
        width: None,
        height: None,
        dx: None,
        dy: None,
        center: true,
    })
}

/// 「把窗口向右移 100」/「窗口往下挪 50 像素」/「move window right 100」:
/// 复用鼠标相对移动的 `relative_offset` 方向与幅度口径,输出 dx/dy 交给原生窗口动作;
/// 带「到/to」的绝对定位、含鼠标指针的指令与多方向摇摆说法都不接管。
fn parse_window_relative_move(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor")
    {
        return None;
    }
    if !(s.contains("移") || s.contains("挪") || lower.contains("move")) {
        return None;
    }
    if s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
        || s.contains('到')
        || lower.contains(" to ")
        // 同时要求居中/多步的说法语义不单一,不能把后半句吞成单独的相对移动。
        || s.contains("居中")
        || lower.contains("center")
        || s.contains("同时")
        || s.contains('并')
        || s.contains("然后")
    {
        return None;
    }
    let (dx, dy) = relative_offset(s, &lower)?;
    Some(QuickCommand::MoveWindow {
        x: None,
        y: None,
        width: None,
        height: None,
        dx: (dx != 0).then_some(dx),
        dy: (dy != 0).then_some(dy),
        center: false,
    })
}

const WIDTH_GROW_WORDS: &[&str] = &[
    "加宽", "变宽", "增宽", "拉宽", "调宽", "拓宽", "放宽",
    "宽度增加", "宽度增大", "宽度调大", "宽度变大", "宽度加", "宽度增",
    "宽增加", "宽增大", "宽加",
];
const WIDTH_SHRINK_WORDS: &[&str] = &[
    "变窄", "收窄", "缩窄", "减窄", "调窄",
    "宽度减少", "宽度减小", "宽度缩小", "宽度调小", "宽度变小", "宽度减",
    "宽减少", "宽减小", "宽缩小", "宽减",
];
const HEIGHT_GROW_WORDS: &[&str] = &[
    "加高", "变高", "增高", "拉高", "调高",
    "高度增加", "高度增大", "高度调大", "高度变大", "高度加", "高度增",
    "高增加", "高增大", "高加",
];
const HEIGHT_SHRINK_WORDS: &[&str] = &[
    "变矮", "变低", "减矮", "缩矮", "调矮", "拉低",
    "降低高度", "降低窗口高度", "高度减少", "高度减小", "高度缩小", "高度调小",
    "高度变小", "高度降低", "高度减", "高减少", "高减小", "高缩小", "高减",
];

fn first_resize_hit(s: &str, words: &[&str]) -> Option<(usize, usize)> {
    let mut best: Option<(usize, usize)> = None;
    for word in words {
        if let Some(pos) = s.find(word) {
            if best.is_none_or(|(best_pos, best_len)| {
                pos < best_pos || (pos == best_pos && word.len() > best_len)
            }) {
                best = Some((pos, word.len()));
            }
        }
    }
    best
}

fn resize_amount_after(s: &str, pos: usize, len: usize) -> Option<i64> {
    let rest = s
        .get(pos + len..)?
        .trim_start_matches(|c: char| c.is_whitespace() || c == '了' || c == ':' || c == '：' || c == '+');
    if rest.starts_with('-') {
        return None;
    }
    let amount = extract_number_before_unit(rest, 0)? as i64;
    (1..=10_000).contains(&amount).then_some(amount)
}

/// 中文相对改大小:同一维度只允许一个方向词且紧跟 1..=10000 的数量(支持「一百」这类中文数字),
/// 宽高可以在同一句里各给一次(如「把窗口加宽 120，加高 80」),含糊说法返回 None 交回模型。
fn chinese_resize_delta(
    s: &str,
    grow_words: &[&str],
    shrink_words: &[&str],
) -> Result<Option<i64>, ()> {
    let grow = first_resize_hit(s, grow_words);
    let shrink = first_resize_hit(s, shrink_words);
    if grow.is_some() && shrink.is_some() {
        return Err(());
    }
    if let Some((pos, len)) = grow {
        return resize_amount_after(s, pos, len).map(Some).ok_or(());
    }
    if let Some((pos, len)) = shrink {
        return resize_amount_after(s, pos, len).map(|n| Some(-n)).ok_or(());
    }
    Ok(None)
}

fn contains_en_token(lower: &str, token: &str) -> bool {
    let bytes = lower.as_bytes();
    let mut start = 0usize;
    while start < lower.len() {
        let Some(offset) = lower[start..].find(token) else {
            break;
        };
        let abs = start + offset;
        let before_ok = abs == 0 || !bytes[abs - 1].is_ascii_alphanumeric();
        let after = abs + token.len();
        let after_ok = after >= bytes.len() || !bytes[after].is_ascii_alphanumeric();
        if before_ok && after_ok {
            return true;
        }
        start = abs + 1;
    }
    false
}

fn has_relative_resize_words(s: &str, lower: &str) -> bool {
    [WIDTH_GROW_WORDS, WIDTH_SHRINK_WORDS, HEIGHT_GROW_WORDS, HEIGHT_SHRINK_WORDS]
        .iter()
        .any(|words| words.iter().any(|word| s.contains(word)))
        || [
            "widen", "wider", "narrow", "narrower", "taller", "shorter", "shorten",
            "shrink", "increase", "decrease", "reduce", "grow", "expand", "enlarge",
            "smaller", "bigger",
        ]
        .iter()
        .any(|token| contains_en_token(lower, token))
}

fn english_resize_delta(s: &str, lower: &str) -> Option<QuickCommand> {
    let width = lower.contains("width")
        || ["widen", "widens", "widened", "wider", "narrow", "narrows", "narrowed", "narrower"]
            .iter()
            .any(|token| contains_en_token(lower, token));
    let height = lower.contains("height")
        || ["taller", "shorter", "shorten", "shortest"]
            .iter()
            .any(|token| contains_en_token(lower, token));
    let grow = [
        "widen", "widens", "widened", "wider", "increase", "grow", "expand",
        "taller", "enlarge", "bigger",
    ]
    .iter()
    .any(|token| contains_en_token(lower, token));
    let shrink = [
        "narrow", "narrows", "narrowed", "narrower", "decrease", "reduce",
        "shrink", "shorter", "shorten", "shrinks", "smaller",
    ]
    .iter()
    .any(|token| contains_en_token(lower, token));
    if width == height || grow == shrink {
        return None;
    }
    let nums = extract_signed_numbers(s)?;
    if nums.len() != 1 {
        return None;
    }
    let amount = nums[0];
    if !(1..=10_000).contains(&amount) {
        return None;
    }
    let signed = if grow { amount } else { -amount };
    Some(QuickCommand::ResizeWindow {
        dw: width.then_some(signed),
        dh: height.then_some(signed),
    })
}

/// 「把窗口加宽 120」/「窗口变窄 80 像素」/「把窗口高度增加 100」/「widen window by 120」:
/// 只做单维或同句宽高各一次的相对改大小;绝对大小、带「到/设为」、含移动/居中/屏幕/复合动作的句子不接管。
fn parse_window_resize(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor")
        || s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
        || s.contains('到')
        || s.contains('至')
        || lower.contains(" to ")
        || s.contains("设为")
        || s.contains("设置为")
        || lower.contains("set ")
        || s.contains("居中")
        || lower.contains("center")
        || s.contains("屏幕")
        || s.contains("显示器")
        || lower.contains("monitor")
        || lower.contains("display")
        || lower.contains("screen")
        || s.contains("移")
        || s.contains("挪")
        || s.contains("位置")
        || lower.contains("move")
        || lower.contains("position")
        || s.contains("然后")
        || s.contains('并')
        || s.contains("同时")
        || s.contains("接着")
        || s.contains("最小化")
        || s.contains("最大化")
        || s.contains("关闭")
        || s.contains("置顶")
        || s.contains("还原")
    {
        return None;
    }
    let dw = match chinese_resize_delta(s, WIDTH_GROW_WORDS, WIDTH_SHRINK_WORDS) {
        Ok(value) => value,
        Err(()) => return None,
    };
    let dh = match chinese_resize_delta(s, HEIGHT_GROW_WORDS, HEIGHT_SHRINK_WORDS) {
        Ok(value) => value,
        Err(()) => return None,
    };
    if dw.is_none() && dh.is_none() {
        return english_resize_delta(s, &lower);
    }
    Some(QuickCommand::ResizeWindow { dw, dh })
}

/// 「把窗口居中并设为 800×600」/「窗口居中，大小 800 600」/「把窗口移到主屏，大小设为 800 600」/
/// 「center window and resize to 800 600」/「move window to primary monitor and resize to 800 600」:
/// 把居中或目标显示器与绝对宽高组合成同一条 move_window,复用原生已有的 center/monitor + width/height 能力;
/// 必须恰好给一对 100-10000 的宽高,夹带相对位移/相对改大小/其他动作词的句子不接管。
fn parse_window_layout(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("鼠标")
        || s.contains("指针")
        || lower.contains("mouse")
        || lower.contains("cursor")
        || s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
        || s.contains("最小化")
        || s.contains("最大化")
        || s.contains("关闭")
        || s.contains("置顶")
        || s.contains("还原")
        || s.contains("切换窗口")
        || s.contains("截屏")
        || s.contains("截图")
        || s.contains("输入")
        || s.contains("打开")
        || s.contains("向右")
        || s.contains("向左")
        || s.contains("向上")
        || s.contains("向下")
        || s.contains("往右")
        || s.contains("往左")
        || s.contains("往上")
        || s.contains("往下")
        || s.contains("右移")
        || s.contains("左移")
        || s.contains("上移")
        || s.contains("下移")
        || has_relative_resize_words(s, &lower)
    {
        return None;
    }
    let center = s.contains("居中")
        || s.contains("屏幕中央")
        || s.contains("屏幕中间")
        || s.contains("正中间")
        || lower.contains("center");
    let anchor = if has_window_anchor_wording(s, &lower)
        && !mentions_direction_monitor(s, &lower)
    {
        detect_window_anchor_target(s, &lower)
    } else {
        None
    };
    let choice = if anchor.is_some() {
        None
    } else {
        detect_window_monitor_target(s, &lower)
    };
    if !center && anchor.is_none() && choice.is_none() {
        return None;
    }
    let size_marker = has_dimension_pair_marker(s)
        || s.contains("大小")
        || s.contains("尺寸")
        || s.contains("宽")
        || s.contains("高")
        || s.contains("设为")
        || s.contains("设置为")
        || s.contains("设成")
        || s.contains("改成")
        || s.contains("调整为")
        || s.contains("调整到")
        || lower.contains("size")
        || lower.contains("resize")
        || lower.contains("width")
        || lower.contains("height");
    if !size_marker {
        return None;
    }
    let nums = extract_signed_numbers(s)?;
    let size_nums: &[i64] = match (&choice, nums.len()) {
        (Some(WindowMonitorChoice::Display(_)), 3) => &nums[1..],
        (_, 2) => &nums[..],
        _ => return None,
    };
    let (width, height) = (size_nums[0], size_nums[1]);
    if !(100..=10_000).contains(&width) || !(100..=10_000).contains(&height) {
        return None;
    }
    match choice {
        _ if anchor.is_some() => Some(QuickCommand::LayoutWindow {
            center: false,
            monitor: None,
            display: None,
            width,
            height,
            anchor: anchor.map(str::to_string),
        }),
        Some(WindowMonitorChoice::Monitor(monitor)) => Some(QuickCommand::LayoutWindow {
            center: false,
            monitor: Some(monitor),
            display: None,
            width,
            height,
            anchor: None,
        }),
        Some(WindowMonitorChoice::Display(display)) => Some(QuickCommand::LayoutWindow {
            center: false,
            monitor: None,
            display: Some(display),
            width,
            height,
            anchor: None,
        }),
        None if center => Some(QuickCommand::LayoutWindow {
            center: true,
            monitor: None,
            display: None,
            width,
            height,
            anchor: None,
        }),
        None => None,
    }
}

/// 「把窗口移到 100 200」/「窗口大小设为 800 600」/「把窗口移到 100 200 大小 800 600」/
/// 「move window to 100 200」/「resize window to 800 600」:只解析 2 个或 4 个整数,
/// 仍交给桌面动作的窗口坐标校验与屏幕可见范围约束。
fn parse_window_bounds(s: &str) -> Option<QuickCommand> {
    let lower = s.to_ascii_lowercase();
    if !(s.contains("窗口") || lower.contains("window")) {
        return None;
    }
    if s.contains("拖")
        || lower.contains("drag")
        || s.contains("点")
        || s.contains("击")
        || lower.contains("click")
        || s.contains("滚")
        || lower.contains("scroll")
        // 带方向词的整句不按绝对坐标解析:方向只有一个时已由相对移动接管,多个方向必须交回模型。
        || s.contains("向右")
        || s.contains("向左")
        || s.contains("向上")
        || s.contains("向下")
        || s.contains("往右")
        || s.contains("往左")
        || s.contains("往上")
        || s.contains("往下")
        || s.contains("右移")
        || s.contains("左移")
        || s.contains("上移")
        || s.contains("下移")
        || lower.contains("right")
        || lower.contains("left")
        || lower.contains("up ")
        || lower.contains("down")
        || has_relative_resize_words(s, &lower)
        // 居中/目标显示器与大小组合已由 parse_window_layout 接管;不完整的组合整句交回模型,不能只取其中大小丢掉居中/屏幕。
        || s.contains("居中")
        || lower.contains("center")
        || s.contains("屏幕")
        || s.contains("显示器")
        || s.contains("主屏")
        || lower.contains("monitor")
        || lower.contains("display")
        || lower.contains("screen")
    {
        return None;
    }
    let is_size = s.contains("大小")
        || s.contains("尺寸")
        || s.contains("宽")
        || s.contains("高")
        || lower.contains("size")
        || lower.contains("resize")
        || lower.contains("width")
        || lower.contains("height");
    let is_move = s.contains("移")
        || s.contains("挪")
        || s.contains("位置")
        || s.contains("放到")
        || lower.contains("move")
        || lower.contains("position");
    let nums = extract_signed_numbers(s)?;
    match nums.len() {
        2 if is_size && !is_move => Some(QuickCommand::MoveWindow {
            x: None,
            y: None,
            width: Some(nums[0]),
            height: Some(nums[1]),
            dx: None,
            dy: None,
            center: false,
        }),
        2 if is_move && !is_size => Some(QuickCommand::MoveWindow {
            x: Some(nums[0]),
            y: Some(nums[1]),
            width: None,
            height: None,
            dx: None,
            dy: None,
            center: false,
        }),
        4 if is_move && is_size => Some(QuickCommand::MoveWindow {
            x: Some(nums[0]),
            y: Some(nums[1]),
            width: Some(nums[2]),
            height: Some(nums[3]),
            dx: None,
            dy: None,
            center: false,
        }),
        _ => None,
    }
}

/// 主入口:解析一句用户口令。返回 `None` 表示不走本地捷径(交回模型/确认流)。
pub fn parse(raw: &str) -> Option<QuickCommand> {
    let input = normalize_input(raw)?;
    parse_single_normalized(&input)
}

fn parse_single_normalized(input: &str) -> Option<QuickCommand> {
    let lower = input.to_ascii_lowercase();

    if matches!(
        lower.as_str(),
        "清除标注"
            | "清除屏幕标注"
            | "清掉标注"
            | "清空标注"
            | "清除所有标注"
            | "擦掉标注"
            | "把标注清掉"
            | "把屏幕上的标注清掉"
            | "clear annotations"
            | "clear overlay"
            | "clear annotations on screen"
    ) {
        return Some(QuickCommand::ClearOverlay);
    }
    if matches!(
        lower.as_str(),
        "停" | "停下" | "停一下" | "停止" | "别动" | "暂停" | "stop" | "pause" | "停下别动"
    ) {
        return Some(QuickCommand::Stop);
    }
    if let Some(cmd) = parse_clipboard_set(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_shortcut_alias(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_screenshot(&input) {
        return Some(cmd);
    }
    if matches!(
        lower.as_str(),
        "关闭窗口" | "关闭当前窗口" | "关掉窗口" | "关掉这个窗口" | "关掉当前窗口" | "close window" | "close this window"
    ) {
        return Some(QuickCommand::CloseWindow);
    }
    if matches!(
        lower.as_str(),
        "最小化窗口" | "最小化当前窗口" | "最小化" | "minimize" | "minimize window"
    ) {
        return Some(QuickCommand::MinimizeWindow);
    }
    if matches!(
        lower.as_str(),
        "最大化窗口" | "最大化当前窗口" | "最大化" | "maximize" | "maximize window"
    ) {
        return Some(QuickCommand::MaximizeWindow);
    }
    if matches!(
        lower.as_str(),
        "还原" | "还原窗口" | "还原当前窗口" | "恢复窗口" | "复原窗口" | "取消最大化" | "退出最大化" | "restore" | "restore window" | "unmaximize"
    ) {
        return Some(QuickCommand::RestoreWindow);
    }
    if matches!(
        lower.as_str(),
        "显示桌面" | "回到桌面" | "返回桌面" | "show desktop"
    ) {
        return Some(QuickCommand::ShowDesktop);
    }
    if let Some(cmd) = parse_topmost_window(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_anchor(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_monitor(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_center(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_relative_move(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_resize(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_layout(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_window_bounds(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_scroll(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_mouse_move(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_mouse_move_relative(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_drag(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_drag_relative(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_drag_label(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_hover_index(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_hover_label(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_click_at(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_click_index(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_type_text(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_keys(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_activate_window(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_launch_app(&input) {
        return Some(cmd);
    }
    if let Some(cmd) = parse_click_label(&input) {
        return Some(cmd);
    }
    None
}

fn split_chain_segments(text: &str) -> Vec<String> {
    let mut segments: Vec<String> = Vec::new();
    let mut start = 0usize;
    let mut cursor = 0usize;
    let mut paren_depth = 0usize;
    let mut quote: Option<char> = None;
    while cursor < text.len() {
        let rest = &text[cursor..];
        let Some(ch) = rest.chars().next() else {
            break;
        };
        // 引号/括号里的逗号、分号、连接词都是正文,不能当多步分隔符
        // (如「点击 (100, 200)，然后最小化窗口」「点击“保存，然后退出”」)。
        if let Some(close) = quote {
            cursor += ch.len_utf8();
            if ch == close {
                quote = None;
            }
            continue;
        }
        if matches!(ch, '“' | '「' | '‘' | '《' | '"') {
            quote = Some(match ch {
                '“' => '”',
                '「' => '」',
                '‘' => '’',
                '《' => '》',
                _ => '"',
            });
            cursor += ch.len_utf8();
            continue;
        }
        if ch == '(' || ch == '（' {
            paren_depth += 1;
            cursor += ch.len_utf8();
            continue;
        }
        if ch == ')' || ch == '）' {
            paren_depth = paren_depth.saturating_sub(1);
            cursor += ch.len_utf8();
            continue;
        }
        if paren_depth == 0 {
            if let Some(delim) = CHAIN_DELIMS.iter().find(|d| rest.starts_with(**d)) {
                let segment = text[start..cursor].trim();
                if !segment.is_empty() {
                    segments.push(segment.to_string());
                }
                cursor += delim.len();
                start = cursor;
                continue;
            }
        }
        cursor += ch.len_utf8();
    }
    let tail = text[start..].trim();
    if !tail.is_empty() {
        segments.push(tail.to_string());
    }
    segments
}

/// 「窗口放左上角」/「右下分屏」/「snap top-left」这类整句四角贴靠:
/// 展开成 Windows 原生两步组合键(先左/右靠边,再上/下靠角),复用 keyboard_hotkey 两步安全门。
fn parse_snap_corner_chain(s: &str) -> Option<Vec<QuickCommand>> {
    let lower = s.to_ascii_lowercase();
    let (horizontal, vertical) = match lower.as_str() {
        "左上角" | "左上分屏" | "左上角分屏" | "左上四分屏" | "窗口左上角" | "窗口放左上角"
        | "窗口放到左上角" | "把窗口放到左上角" | "top left" | "top-left" | "snap top left"
        | "snap top-left" => ("Left", "Up"),
        "右上角" | "右上分屏" | "右上角分屏" | "右上四分屏" | "窗口右上角" | "窗口放右上角"
        | "窗口放到右上角" | "把窗口放到右上角" | "top right" | "top-right"
        | "snap top right" | "snap top-right" => ("Right", "Up"),
        "左下角" | "左下分屏" | "左下角分屏" | "左下四分屏" | "窗口左下角" | "窗口放左下角"
        | "窗口放到左下角" | "把窗口放到左下角" | "bottom left" | "bottom-left"
        | "snap bottom left" | "snap bottom-left" => ("Left", "Down"),
        "右下角" | "右下分屏" | "右下角分屏" | "右下四分屏" | "窗口右下角" | "窗口放右下角"
        | "窗口放到右下角" | "把窗口放到右下角" | "bottom right" | "bottom-right"
        | "snap bottom right" | "snap bottom-right" => ("Right", "Down"),
        _ => return None,
    };
    Some(vec![
        hotkey_command(&["Win", horizontal]),
        hotkey_command(&["Win", vertical]),
    ])
}

/// 解析多步本地口令链(Freefall 式「一行一动作、每步过安全门」的本地确定层)。
/// 只有全部分段都能解析成同一个安全捷径时才返回链;任一步不合法、含停止或超过 5 步
/// 一律退回单句解析/交回模型,绝不半截执行。危险关键词在读入时已整句拒绝。
pub fn parse_chain(raw: &str) -> Option<Vec<QuickCommand>> {
    let normalized = normalize_input(raw)?;
    if let Some(commands) = parse_snap_corner_chain(&normalized) {
        return Some(commands);
    }
    let segments = split_chain_segments(&normalized);
    if segments.len() >= 2 {
        if segments.len() > MAX_CHAIN_STEPS {
            return None;
        }
        let mut commands = Vec::with_capacity(segments.len());
        let mut all_valid = true;
        for segment in &segments {
            match parse(segment) {
                Some(QuickCommand::Stop) => {
                    all_valid = false;
                    break;
                }
                Some(cmd) => commands.push(cmd),
                None => {
                    all_valid = false;
                    break;
                }
            }
        }
        if all_valid {
            return Some(commands);
        }
        // 只有「输入/点击标签/拖拽」的正文本身可能含逗号或连接词;整句能解析成这几类时按单句处理,
        // 其余分段失败一律拒绝,避免「截图，然后截图…」被宽松单句解析误吞成一次截图。
        return match parse(raw) {
            Some(
                cmd @ (QuickCommand::TypeText { .. }
                | QuickCommand::ClipboardSet { .. }
                | QuickCommand::ClickLabel { .. }
                | QuickCommand::HoverLabel { .. }
                | QuickCommand::HoverIndex { .. }
                | QuickCommand::ClickAt { .. }
                | QuickCommand::MouseMove { .. }
                | QuickCommand::MouseMoveRelative { .. }
                | QuickCommand::Drag { .. }
                | QuickCommand::DragRelative { .. }
                | QuickCommand::DragLabel { .. }
                | QuickCommand::MoveWindow { .. }
                | QuickCommand::MoveWindowToMonitor { .. }
                | QuickCommand::MoveWindowToDisplay { .. }
                | QuickCommand::ResizeWindow { .. }
                | QuickCommand::LayoutWindow { .. }
                | QuickCommand::AnchorWindow { .. }),
            ) => Some(vec![cmd]),
            _ => None,
        };
    }
    parse(raw).map(|cmd| vec![cmd])
}

/// Tauri 命令:本地解析一句口令(HUD/语音桥可在调模型前先问它)。无副作用。
#[tauri::command]
pub fn desktop_quick_command_parse(text: String) -> Value {
    match parse_chain(&text) {
        Some(commands) if commands.len() > 1 => json!({
            "matched": true,
            "kind": "chain",
            "command": Value::Null,
            "commands": commands.iter().map(QuickCommand::to_json).collect::<Vec<_>>(),
        }),
        Some(commands) => json!({
            "matched": true,
            "command": commands.first().map(QuickCommand::to_json).unwrap_or(Value::Null),
        }),
        None => json!({ "matched": false, "command": Value::Null }),
    }
}

/// Tauri 命令:本地解析并执行一句口令(仅桌面 HUD 本地窗口可调,remote 页面不授权)。
/// 零模型调用;所有副作用统一走 `desktop_computer::execute_quick_action`,
/// 继续受总开关/四档模式/急停/接管/危险确认/物理接管约束。
#[tauri::command]
pub async fn desktop_quick_command_execute(text: String) -> Value {
    let Some(commands) = parse_chain(&text) else {
        return json!({ "matched": false, "executed": false });
    };
    if commands.len() == 1 {
        return execute_single_command(&commands[0]).await;
    }
    execute_quick_chain(&commands).await
}

async fn execute_single_command(cmd: &QuickCommand) -> Value {
    let kind = cmd.kind();
    if matches!(cmd, QuickCommand::ClearOverlay) {
        return match crate::desktop_computer::execute_session_action(
            "overlay_clear",
            &json!({}),
        )
        .await
        {
            Ok(result) => {
                crate::desktop_computer::record_quick_command(kind, "ok", false);
                json!({
                    "matched": true,
                    "executed": true,
                    "kind": kind,
                    "action": "overlay_clear",
                    "result": result,
                })
            }
            Err(err) => {
                crate::desktop_computer::record_quick_command(kind, "not_executed", false);
                json!({
                    "matched": true,
                    "executed": false,
                    "kind": kind,
                    "action": "overlay_clear",
                    "errorCode": err.code,
                    "message": crate::desktop_computer::failure_reason(err.code),
                })
            }
        };
    }
    if matches!(cmd, QuickCommand::Stop) {
        let status = crate::desktop_computer::stop();
        crate::desktop_computer::record_quick_command(kind, "ok", false);
        return json!({
            "matched": true,
            "executed": true,
            "kind": kind,
            "result": status,
        });
    }
    let Some((action, params)) = cmd.to_desktop_action() else {
        return json!({ "matched": false, "executed": false });
    };
    match crate::desktop_computer::execute_quick_action(&action, &params).await {
        Ok(result) => {
            crate::desktop_computer::record_quick_command(kind, "ok", false);
            json!({
                "matched": true,
                "executed": true,
                "kind": kind,
                "action": action,
                "result": result,
            })
        }
        Err(err) => {
            crate::desktop_computer::record_quick_command(kind, "not_executed", false);
            json!({
                "matched": true,
                "executed": false,
                "kind": kind,
                "action": action,
                "errorCode": err.code,
                "message": crate::desktop_computer::failure_reason(err.code),
            })
        }
    }
}

/// 顺序执行多步口令:每一步都重新过完整安全内核,任何一步失败/被拦立即停下,
/// 已执行的步骤保留回执,未执行的步骤不补跑,由调用方决定是否交回模型。
async fn execute_quick_chain(commands: &[QuickCommand]) -> Value {
    let total = commands.len();
    let mut steps: Vec<Value> = Vec::with_capacity(total);
    let mut completed = 0usize;
    let mut failure: Option<(usize, &'static str, String)> = None;
    for (index, cmd) in commands.iter().enumerate() {
        let kind = cmd.kind();
        let Some((action, params)) = cmd.to_desktop_action() else {
            let message = "多步口令里不支持停止或清除标注，请单独说".to_string();
            steps.push(json!({
                "index": index + 1,
                "kind": kind,
                "action": Value::Null,
                "ok": false,
                "errorCode": "UNSUPPORTED_ACTION",
                "message": message,
            }));
            failure = Some((index + 1, "chain", message));
            break;
        };
        match crate::desktop_computer::execute_quick_action(action, &params).await {
            Ok(result) => {
                completed += 1;
                steps.push(json!({
                    "index": index + 1,
                    "kind": kind,
                    "action": action,
                    "ok": true,
                    "result": result,
                }));
            }
            Err(err) => {
                let message = crate::desktop_computer::failure_reason(err.code);
                steps.push(json!({
                    "index": index + 1,
                    "kind": kind,
                    "action": action,
                    "ok": false,
                    "errorCode": err.code,
                    "message": message,
                }));
                failure = Some((index + 1, action, message.to_string()));
                break;
            }
        }
    }
    let all_ok = failure.is_none();
    let mut out = json!({
        "matched": true,
        "executed": all_ok,
        "kind": "chain",
        "totalSteps": total,
        "completedSteps": completed,
        "partial": completed > 0 && !all_ok,
        "steps": steps,
    });
    if let Some((failed_index, action, message)) = failure {
        out["failedStep"] = json!(failed_index);
        out["action"] = json!(action);
        out["errorCode"] = json!(out["steps"]
            .as_array()
            .and_then(|steps| steps.get(failed_index - 1))
            .and_then(|step| step.get("errorCode"))
            .cloned()
            .unwrap_or_else(|| json!("EXECUTION_FAILED")));
        out["message"] = json!(message);
    }
    let outcome = if all_ok {
        "ok"
    } else if completed > 0 {
        "partial"
    } else {
        "not_executed"
    };
    crate::desktop_computer::record_quick_command("chain", outcome, true);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_wake_words_and_punctuation() {
        let cmd = parse("小汇，帮我截图！").unwrap();
        assert_eq!(cmd, QuickCommand::Screenshot { display: None });
    }

    #[test]
    fn parses_screenshot_with_display_index() {
        assert_eq!(
            parse("截第2个屏幕的图").unwrap(),
            QuickCommand::Screenshot { display: Some(1) }
        );
        assert_eq!(
            parse("副屏截图").unwrap(),
            QuickCommand::Screenshot { display: Some(1) }
        );
        assert_eq!(
            parse("take screenshot").unwrap(),
            QuickCommand::Screenshot { display: None }
        );
    }

    #[test]
    fn parses_scroll_direction_and_notches() {
        assert_eq!(
            parse("向下滚动3行").unwrap(),
            QuickCommand::Scroll {
                direction: ScrollDirection::Down,
                notches: 3,
            }
        );
        assert_eq!(
            parse("帮我往下滚一屏").unwrap(),
            QuickCommand::Scroll {
                direction: ScrollDirection::Down,
                notches: 6,
            }
        );
        let json = parse("向上滚两下").unwrap().to_json();
        assert_eq!(json["kind"], "scroll");
        assert_eq!(json["deltaY"], 2);
        assert_eq!(json["deltaX"], 0);
        assert_eq!(json["direction"], "up");
        let left = parse("向左滚动3行").unwrap().to_json();
        assert_eq!(left["deltaX"], -3);
        assert_eq!(left["deltaY"], 0);
    }

    #[test]
    fn parses_click_index_in_chinese_and_digits() {
        assert_eq!(
            parse("点第三个").unwrap(),
            QuickCommand::ClickIndex {
                index: 3,
                button: "left".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("双击第12个").unwrap(),
            QuickCommand::ClickIndex {
                index: 12,
                button: "left".to_string(),
                count: 2,
            }
        );
        assert_eq!(
            parse("click item 2").unwrap(),
            QuickCommand::ClickIndex {
                index: 2,
                button: "left".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("右键点击第 2 个").unwrap(),
            QuickCommand::ClickIndex {
                index: 2,
                button: "right".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("right click item 3").unwrap(),
            QuickCommand::ClickIndex {
                index: 3,
                button: "right".to_string(),
                count: 1,
            }
        );
    }

    #[test]
    fn parses_click_label_from_quotes_and_button_suffix() {
        assert_eq!(
            parse("点击“保存”按钮").unwrap(),
            QuickCommand::ClickLabel {
                label: "保存".to_string(),
                button: "left".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("点一下确定").unwrap(),
            QuickCommand::ClickLabel {
                label: "确定".to_string(),
                button: "left".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("右键点击“保存”按钮").unwrap(),
            QuickCommand::ClickLabel {
                label: "保存".to_string(),
                button: "right".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("右键点击确定").unwrap(),
            QuickCommand::ClickLabel {
                label: "确定".to_string(),
                button: "right".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("双击“文件”").unwrap(),
            QuickCommand::ClickLabel {
                label: "文件".to_string(),
                button: "left".to_string(),
                count: 2,
            }
        );
        assert_eq!(
            parse("中键点击新建标签页按钮").unwrap(),
            QuickCommand::ClickLabel {
                label: "新建标签页".to_string(),
                button: "middle".to_string(),
                count: 1,
            }
        );
        assert_eq!(parse("点击按钮"), None);
    }

    #[test]
    fn parses_hover_label_without_clicking() {
        assert_eq!(
            parse("把鼠标移到“保存”按钮上").unwrap(),
            QuickCommand::HoverLabel {
                label: "保存".to_string()
            }
        );
        assert_eq!(
            parse("把鼠标移到保存按钮上").unwrap(),
            QuickCommand::HoverLabel {
                label: "保存".to_string()
            }
        );
        assert_eq!(
            parse("鼠标悬停在“设置”上").unwrap(),
            QuickCommand::HoverLabel {
                label: "设置".to_string()
            }
        );
        assert_eq!(
            parse("悬停到新建标签页按钮").unwrap(),
            QuickCommand::HoverLabel {
                label: "新建标签页".to_string()
            }
        );
        assert_eq!(
            parse("hover over “Save” button").unwrap(),
            QuickCommand::HoverLabel {
                label: "Save".to_string()
            }
        );
        assert_eq!(
            parse("move mouse over Save button").unwrap(),
            QuickCommand::HoverLabel {
                label: "Save".to_string()
            }
        );
        let json = parse("把鼠标移到“保存”按钮上").unwrap().to_json();
        assert_eq!(json["kind"], "hover_label");
        assert_eq!(json["label"], "保存");
        assert_eq!(parse("悬停"), None);
        assert_eq!(parse("悬停在上"), None);
        // 带坐标的移动仍走 mouse_move,悬停不会抢占。
        assert_eq!(
            parse("移动鼠标到 100 200").unwrap(),
            QuickCommand::MouseMove { x: 100, y: 200 }
        );
        // 没有点击动词的普通引号句子不再被 click_label 误吞。
        assert_eq!(parse("“保存”"), None);
    }

    #[test]
    fn parses_hover_index_without_clicking() {
        assert_eq!(
            parse("把鼠标移到第 2 个控件上").unwrap(),
            QuickCommand::HoverIndex { index: 2 }
        );
        assert_eq!(
            parse("悬停第 3 个").unwrap(),
            QuickCommand::HoverIndex { index: 3 }
        );
        assert_eq!(
            parse("悬停到第 12 个按钮上").unwrap(),
            QuickCommand::HoverIndex { index: 12 }
        );
        assert_eq!(
            parse("hover over item 3").unwrap(),
            QuickCommand::HoverIndex { index: 3 }
        );
        assert_eq!(
            parse("move mouse over control 4").unwrap(),
            QuickCommand::HoverIndex { index: 4 }
        );
        assert_eq!(
            parse("hover index 5").unwrap(),
            QuickCommand::HoverIndex { index: 5 }
        );
        let json = parse("悬停第 3 个").unwrap().to_json();
        assert_eq!(json["kind"], "hover_index");
        assert_eq!(json["index"], 3);
        assert_eq!(parse("悬停第 100 个"), None);
        assert_eq!(
            parse("移动鼠标到 100 200").unwrap(),
            QuickCommand::MouseMove { x: 100, y: 200 }
        );
    }

    #[test]
    fn parses_type_text_without_quotes() {
        assert_eq!(
            parse("输入：项目周报 2026").unwrap(),
            QuickCommand::TypeText {
                text: "项目周报 2026".to_string()
            }
        );
        assert_eq!(
            parse("type hello world").unwrap(),
            QuickCommand::TypeText {
                text: "hello world".to_string()
            }
        );
    }

    #[test]
    fn parses_hotkeys_and_single_keys() {
        assert_eq!(
            parse("按一下 ctrl+c").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "C".to_string()]
            }
        );
        assert_eq!(
            parse("快捷键 Shift+Ctrl+S").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "Shift".to_string(), "S".to_string()]
            }
        );
        assert_eq!(
            parse("按回车").unwrap(),
            QuickCommand::PressKey {
                key: "Enter".to_string()
            }
        );
    }

    #[test]
    fn parses_shortcut_aliases_and_clipboard_set() {
        assert_eq!(
            parse("复制").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "C".to_string()]
            }
        );
        assert_eq!(
            parse("粘贴").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "V".to_string()]
            }
        );
        assert_eq!(
            parse("保存").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "S".to_string()]
            }
        );
        assert_eq!(
            parse("回车").unwrap(),
            QuickCommand::PressKey {
                key: "Enter".to_string()
            }
        );
        assert_eq!(
            parse("取消").unwrap(),
            QuickCommand::PressKey {
                key: "Esc".to_string()
            }
        );
        assert_eq!(
            parse("把“会议时间 10 点”复制到剪贴板").unwrap(),
            QuickCommand::ClipboardSet {
                content: "会议时间 10 点".to_string()
            }
        );
        assert_eq!(
            parse("复制到剪贴板：项目周报 2026").unwrap(),
            QuickCommand::ClipboardSet {
                content: "项目周报 2026".to_string()
            }
        );
        assert_eq!(
            parse("copy hello world to clipboard").unwrap(),
            QuickCommand::ClipboardSet {
                content: "hello world".to_string()
            }
        );
        assert_eq!(
            parse("copy to clipboard: hello").unwrap(),
            QuickCommand::ClipboardSet {
                content: "hello".to_string()
            }
        );
        assert_eq!(parse("复制到剪贴板："), None);
        // 正文含逗号/连接词时按单句兜底,不拆成多步;危险/敏感正文仍在读入时拒绝。
        assert_eq!(
            parse_chain("把“A，B 然后 C”复制到剪贴板").unwrap(),
            vec![QuickCommand::ClipboardSet {
                content: "A，B 然后 C".to_string()
            }]
        );
        assert_eq!(
            parse_chain("复制，然后粘贴").unwrap(),
            vec![
                QuickCommand::Hotkey {
                    keys: vec!["Ctrl".to_string(), "C".to_string()]
                },
                QuickCommand::Hotkey {
                    keys: vec!["Ctrl".to_string(), "V".to_string()]
                }
            ]
        );
        assert_eq!(parse("把密码复制到剪贴板"), None);
        assert_eq!(parse("把发送给张三复制到剪贴板"), None);
    }

    #[test]
    fn parses_media_and_volume_aliases() {
        let press = |key: &str| QuickCommand::PressKey {
            key: key.to_string(),
        };
        assert_eq!(parse("播放").unwrap(), press("MediaPlayPause"));
        assert_eq!(parse("暂停播放").unwrap(), press("MediaPlayPause"));
        assert_eq!(parse("播放/暂停").unwrap(), press("MediaPlayPause"));
        // 「暂停」仍是安全急停,不能被媒体键抢走。
        assert_eq!(parse("暂停").unwrap(), QuickCommand::Stop);
        assert_eq!(parse("下一首").unwrap(), press("MediaNextTrack"));
        assert_eq!(parse("上一曲").unwrap(), press("MediaPrevTrack"));
        assert_eq!(parse("静音").unwrap(), press("VolumeMute"));
        assert_eq!(parse("大点声").unwrap(), press("VolumeUp"));
        assert_eq!(parse("调小音量").unwrap(), press("VolumeDown"));
        assert_eq!(parse("volume up").unwrap(), press("VolumeUp"));
        // 带否定/危险语义或过长的句子不能被当成媒体键。
        assert_eq!(parse("别静音"), None);
        assert_eq!(parse("音量加到最大"), None);
        assert_eq!(
            parse_chain("下一首，然后静音").unwrap(),
            vec![press("MediaNextTrack"), press("VolumeMute")]
        );
        // 安全优先:「暂停」永远走急停,不会被媒体键别名或带对象的句子抢走。
        assert_eq!(parse("暂停播放").unwrap().to_desktop_action().unwrap().0, "keyboard_press");
    }

    #[test]
    fn parses_navigation_zoom_and_tab_aliases() {
        assert_eq!(
            parse("上一页").unwrap(),
            QuickCommand::PressKey {
                key: "PageUp".to_string()
            }
        );
        assert_eq!(
            parse("向下翻页").unwrap(),
            QuickCommand::PressKey {
                key: "PageDown".to_string()
            }
        );
        assert_eq!(
            parse("回到顶部").unwrap(),
            QuickCommand::PressKey {
                key: "Home".to_string()
            }
        );
        assert_eq!(
            parse("到底部").unwrap(),
            QuickCommand::PressKey {
                key: "End".to_string()
            }
        );
        assert_eq!(
            parse("刷新").unwrap(),
            QuickCommand::PressKey {
                key: "F5".to_string()
            }
        );
        assert_eq!(
            parse("退出全屏").unwrap(),
            QuickCommand::PressKey {
                key: "F11".to_string()
            }
        );
        assert_eq!(
            parse("放大页面").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "=".to_string()]
            }
        );
        assert_eq!(
            parse("缩小").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "-".to_string()]
            }
        );
        assert_eq!(
            parse("恢复默认大小").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "0".to_string()]
            }
        );
        assert_eq!(
            parse("返回上一页").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Alt".to_string(), "Left".to_string()]
            }
        );
        assert_eq!(
            parse("上一个标签页").unwrap(),
            QuickCommand::Hotkey {
                keys: vec![
                    "Ctrl".to_string(),
                    "Shift".to_string(),
                    "Tab".to_string()
                ]
            }
        );
        // 交给 desktop_computer 的键名都能被真实按键解析器识别。
        for cmd in [
            parse("上一页").unwrap(),
            parse("向下翻页").unwrap(),
            parse("回到顶部").unwrap(),
            parse("到底部").unwrap(),
            parse("刷新").unwrap(),
            parse("全屏").unwrap(),
            parse("放大").unwrap(),
            parse("缩小").unwrap(),
            parse("恢复默认大小").unwrap(),
            parse("后退").unwrap(),
            parse("前进").unwrap(),
            parse("下一个标签页").unwrap(),
            parse("上一个标签页").unwrap(),
        ] {
            assert!(cmd.to_desktop_action().is_some(), "{cmd:?} 应映射到既有桌面动作");
        }
        assert!(parse_chain("回到顶部，然后向下翻页").is_some());
        assert_eq!(parse("恢复所有设置"), None);
    }

    #[test]
    fn parses_arrow_keys_and_browser_shortcuts() {
        let press = |key: &str| QuickCommand::PressKey {
            key: key.to_string(),
        };
        assert_eq!(parse("上箭头").unwrap(), press("Up"));
        assert_eq!(parse("下方向键").unwrap(), press("Down"));
        assert_eq!(parse("向左箭头").unwrap(), press("Left"));
        assert_eq!(parse("right arrow").unwrap(), press("Right"));
        assert_eq!(
            parse("新标签页").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "T".to_string()]
            }
        );
        assert_eq!(
            parse("粘贴纯文本").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "Shift".to_string(), "V".to_string()]
            }
        );
        assert_eq!(
            parse("另存为").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "Shift".to_string(), "S".to_string()]
            }
        );
        assert_eq!(
            parse("强制刷新").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "Shift".to_string(), "R".to_string()]
            }
        );
        // 普通「刷新」仍是 F5,不被强制刷新抢走。
        assert_eq!(parse("刷新").unwrap(), press("F5"));
        assert_eq!(
            parse_chain("新标签页，然后粘贴纯文本").unwrap(),
            vec![
                QuickCommand::Hotkey {
                    keys: vec!["Ctrl".to_string(), "T".to_string()]
                },
                QuickCommand::Hotkey {
                    keys: vec!["Ctrl".to_string(), "Shift".to_string(), "V".to_string()]
                },
            ]
        );
    }

    #[test]
    fn parses_browser_tab_and_file_shortcut_aliases() {
        let hotkey = |keys: &[&str]| QuickCommand::Hotkey {
            keys: keys.iter().map(|key| key.to_string()).collect(),
        };
        assert_eq!(parse("打开文件").unwrap(), hotkey(&["Ctrl", "O"]));
        assert_eq!(parse("新建窗口").unwrap(), hotkey(&["Ctrl", "N"]));
        assert_eq!(parse("聚焦地址栏").unwrap(), hotkey(&["Ctrl", "L"]));
        assert_eq!(parse("下载内容").unwrap(), hotkey(&["Ctrl", "J"]));
        assert_eq!(parse("添加书签").unwrap(), hotkey(&["Ctrl", "D"]));
        assert_eq!(
            parse("开发者工具").unwrap(),
            QuickCommand::PressKey {
                key: "F12".to_string()
            }
        );
        assert_eq!(parse("第一个标签页").unwrap(), hotkey(&["Ctrl", "1"]));
        assert_eq!(parse("切换到第 3 个标签页").unwrap(), hotkey(&["Ctrl", "3"]));
        assert_eq!(parse("第二个标签").unwrap(), hotkey(&["Ctrl", "2"]));
        assert_eq!(parse("go to tab 4").unwrap(), hotkey(&["Ctrl", "4"]));
        assert_eq!(parse("最后一个标签页").unwrap(), hotkey(&["Ctrl", "9"]));
        assert_eq!(parse("last tab").unwrap(), hotkey(&["Ctrl", "9"]));
        // 破坏性标签操作与「关闭所有」仍不进入本地捷径,交回模型与确认流。
        assert!(parse("关闭标签页").is_none());
        assert!(parse("关闭当前标签页").is_none());
        assert!(parse("关闭所有标签页").is_none());
        assert!(parse("第十个标签页").is_none());
    }

    #[test]
    fn parses_snap_corner_chain() {
        let snap = |horizontal: &str, vertical: &str| {
            vec![
                QuickCommand::Hotkey {
                    keys: vec!["Win".to_string(), horizontal.to_string()],
                },
                QuickCommand::Hotkey {
                    keys: vec!["Win".to_string(), vertical.to_string()],
                },
            ]
        };
        assert_eq!(parse_chain("窗口放左上角").unwrap(), snap("Left", "Up"));
        assert_eq!(parse_chain("右下分屏").unwrap(), snap("Right", "Down"));
        assert_eq!(parse_chain("把窗口放到左下角").unwrap(), snap("Left", "Down"));
        assert_eq!(parse_chain("snap top-right").unwrap(), snap("Right", "Up"));
        // 带「点击」的仍按按标签点击处理,不会被四角贴靠整句吞掉。
        assert_eq!(
            parse_chain("点击左上角").unwrap(),
            vec![QuickCommand::ClickLabel {
                label: "左上角".to_string(),
                button: "left".to_string(),
                count: 1,
            }]
        );
        assert!(parse_chain("左上角，然后最小化窗口").is_none());
    }

    #[test]
    fn parses_mouse_move_and_window_snap_aliases() {
        assert_eq!(
            parse("移动鼠标到 100 200").unwrap(),
            QuickCommand::MouseMove { x: 100, y: 200 }
        );
        assert_eq!(
            parse("把鼠标移到 (100, -200)").unwrap(),
            QuickCommand::MouseMove {
                x: 100,
                y: -200
            }
        );
        assert_eq!(
            parse("move mouse to 300 400").unwrap(),
            QuickCommand::MouseMove { x: 300, y: 400 }
        );
        assert_eq!(
            parse("把指针移动到 (0, 0)").unwrap(),
            QuickCommand::MouseMove { x: 0, y: 0 }
        );
        assert_eq!(
            parse("左半屏").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Win".to_string(), "Left".to_string()]
            }
        );
        assert_eq!(
            parse("贴靠右边").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Win".to_string(), "Right".to_string()]
            }
        );
        assert_eq!(
            parse("向左分屏").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Win".to_string(), "Left".to_string()]
            }
        );
        // 点击/拖拽/滚动仍由各自解析器处理,不被鼠标移动吞掉。
        assert!(matches!(
            parse("右键点击 100 200"),
            Some(QuickCommand::ClickAt { .. })
        ));
        assert!(matches!(
            parse("拖拽鼠标从 100 200 到 300 400"),
            Some(QuickCommand::Drag { .. })
        ));
        assert_eq!(
            parse_chain("移动鼠标到 100 200，然后点击 100 200").unwrap(),
            vec![
                QuickCommand::MouseMove { x: 100, y: 200 },
                QuickCommand::ClickAt {
                    x: 100,
                    y: 200,
                    button: "left".to_string(),
                    count: 1,
                },
            ]
        );
        assert_eq!(parse("鼠标移动"), None);
        assert_eq!(parse("移动鼠标到 100"), None);
    }

    #[test]
    fn parses_relative_mouse_move_and_window_switch_aliases() {
        assert_eq!(
            parse("鼠标向右移动 50").unwrap(),
            QuickCommand::MouseMoveRelative { dx: 50, dy: 0 }
        );
        assert_eq!(
            parse("把指针往左移 30 像素").unwrap(),
            QuickCommand::MouseMoveRelative { dx: -30, dy: 0 }
        );
        assert_eq!(
            parse("鼠标向下移动 20").unwrap(),
            QuickCommand::MouseMoveRelative { dx: 0, dy: 20 }
        );
        assert_eq!(
            parse("move mouse up 15").unwrap(),
            QuickCommand::MouseMoveRelative { dx: 0, dy: -15 }
        );
        // 带「到」的仍走绝对坐标,不被相对移动吞掉。
        assert_eq!(
            parse("鼠标向右移到 100 200").unwrap(),
            QuickCommand::MouseMove { x: 100, y: 200 }
        );
        assert_eq!(parse("鼠标向右移动"), None);
        assert_eq!(parse("鼠标向右移动 0"), None);
        assert_eq!(parse("鼠标向右移动 10001"), None);
        assert_eq!(parse("鼠标向右左移动 50"), None);
        assert_eq!(
            parse_chain("鼠标向右移动 50，然后点击 100 200").unwrap(),
            vec![
                QuickCommand::MouseMoveRelative { dx: 50, dy: 0 },
                QuickCommand::ClickAt {
                    x: 100,
                    y: 200,
                    button: "left".to_string(),
                    count: 1,
                },
            ]
        );
        assert_eq!(
            parse("切换窗口").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Alt".to_string(), "Tab".to_string()]
            }
        );
        assert_eq!(
            parse("任务视图").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Win".to_string(), "Tab".to_string()]
            }
        );
        assert_eq!(
            parse("下一个窗口").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Alt".to_string(), "Tab".to_string()]
            }
        );
        // 「上一个窗口」反向切换必须是 Alt+Shift+Tab,不能和下一个窗口同键。
        assert_eq!(
            parse("上一个窗口").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Alt".to_string(), "Shift".to_string(), "Tab".to_string()]
            }
        );
        assert_eq!(
            parse("重新打开关闭的标签页").unwrap(),
            QuickCommand::Hotkey {
                keys: vec!["Ctrl".to_string(), "Shift".to_string(), "T".to_string()]
            }
        );
    }

    #[test]
    fn parses_relative_mouse_drag() {
        assert_eq!(
            parse("把鼠标向右拖 100 像素").unwrap(),
            QuickCommand::DragRelative {
                dx: 100,
                dy: 0,
                button: "left".to_string()
            }
        );
        assert_eq!(
            parse("按住鼠标往左拖动 30 像素").unwrap(),
            QuickCommand::DragRelative {
                dx: -30,
                dy: 0,
                button: "left".to_string()
            }
        );
        assert_eq!(
            parse("鼠标向上拖 25").unwrap(),
            QuickCommand::DragRelative {
                dx: 0,
                dy: -25,
                button: "left".to_string()
            }
        );
        assert_eq!(
            parse("drag mouse down 40").unwrap(),
            QuickCommand::DragRelative {
                dx: 0,
                dy: 40,
                button: "left".to_string()
            }
        );
        // 带「到」的仍是绝对拖拽,不被相对拖拽吞掉。
        assert_eq!(
            parse("从 100 200 拖到 300 400").unwrap(),
            QuickCommand::Drag {
                from_x: 100,
                from_y: 200,
                to_x: 300,
                to_y: 400,
                button: "left".to_string()
            }
        );
        assert_eq!(
            parse("鼠标向右拖 100").unwrap().to_desktop_action().unwrap(),
            (
                "mouse_drag",
                json!({ "dx": 100, "dy": 0, "relative": true, "button": "left" })
            )
        );
        assert_eq!(parse("向右拖 100 像素"), None);
        assert_eq!(parse("鼠标向右拖"), None);
        assert_eq!(parse("鼠标向右拖 0"), None);
        assert_eq!(parse("鼠标向右拖 10001"), None);
        assert_eq!(parse("鼠标向右左拖 50"), None);
        assert_eq!(
            parse_chain("鼠标向右拖动 100 像素，然后点击 100 200").unwrap(),
            vec![
                QuickCommand::DragRelative {
                    dx: 100,
                    dy: 0,
                    button: "left".to_string()
                },
                QuickCommand::ClickAt {
                    x: 100,
                    y: 200,
                    button: "left".to_string(),
                    count: 1,
                },
            ]
        );
    }

    #[test]
    fn parses_right_and_middle_button_drag() {
        assert_eq!(
            parse("按住右键把鼠标向右拖 50 像素").unwrap(),
            QuickCommand::DragRelative {
                dx: 50,
                dy: 0,
                button: "right".to_string()
            }
        );
        assert_eq!(
            parse("用中键从 100 200 拖到 300 400").unwrap(),
            QuickCommand::Drag {
                from_x: 100,
                from_y: 200,
                to_x: 300,
                to_y: 400,
                button: "middle".to_string()
            }
        );
        assert_eq!(
            parse("right drag 100 200 to 300 400").unwrap(),
            QuickCommand::Drag {
                from_x: 100,
                from_y: 200,
                to_x: 300,
                to_y: 400,
                button: "right".to_string()
            }
        );
        assert_eq!(
            parse("right drag mouse down 40").unwrap(),
            QuickCommand::DragRelative {
                dx: 0,
                dy: 40,
                button: "right".to_string()
            }
        );
        let json = parse("按住右键把鼠标向右拖 50 像素").unwrap().to_json();
        assert_eq!(json["kind"], "drag");
        assert_eq!(json["button"], "right");
        assert_eq!(
            parse("右键拖 100 200 到 300 400")
                .unwrap()
                .to_desktop_action()
                .unwrap(),
            (
                "mouse_drag",
                json!({
                    "x": 100, "y": 200, "toX": 300, "toY": 400, "button": "right"
                })
            )
        );
        // 「向右拖」是方向,不能误判成右键拖拽。
        assert_eq!(
            parse("把鼠标向右拖 100 像素").unwrap(),
            QuickCommand::DragRelative {
                dx: 100,
                dy: 0,
                button: "left".to_string()
            }
        );
    }

    #[test]
    fn parses_drag_label_to_label_and_coordinates() {
        assert_eq!(
            parse("把“文件”拖到“归档”").unwrap(),
            QuickCommand::DragLabel {
                from_label: "文件".to_string(),
                to_label: Some("归档".to_string()),
                to_x: None,
                to_y: None,
                button: "left".to_string(),
            }
        );
        assert_eq!(
            parse("从“草稿”拖到“归档”").unwrap(),
            QuickCommand::DragLabel {
                from_label: "草稿".to_string(),
                to_label: Some("归档".to_string()),
                to_x: None,
                to_y: None,
                button: "left".to_string(),
            }
        );
        assert_eq!(
            parse("右键拖动“文件”到“归档”").unwrap(),
            QuickCommand::DragLabel {
                from_label: "文件".to_string(),
                to_label: Some("归档".to_string()),
                to_x: None,
                to_y: None,
                button: "right".to_string(),
            }
        );
        assert_eq!(
            parse("把“文件”拖到 300 400").unwrap(),
            QuickCommand::DragLabel {
                from_label: "文件".to_string(),
                to_label: None,
                to_x: Some(300),
                to_y: Some(400),
                button: "left".to_string(),
            }
        );
        assert_eq!(
            parse("drag \"File\" to \"Archive\"").unwrap(),
            QuickCommand::DragLabel {
                from_label: "File".to_string(),
                to_label: Some("Archive".to_string()),
                to_x: None,
                to_y: None,
                button: "left".to_string(),
            }
        );
        assert_eq!(
            parse("drag \"File\" to 300 400").unwrap(),
            QuickCommand::DragLabel {
                from_label: "File".to_string(),
                to_label: None,
                to_x: Some(300),
                to_y: Some(400),
                button: "left".to_string(),
            }
        );
        let command = parse("右键拖动“文件”到“归档”").unwrap();
        assert_eq!(command.to_json()["kind"], "drag_label");
        assert_eq!(
            command.to_desktop_action().unwrap(),
            (
                "drag_label",
                json!({"fromLabel": "文件", "toLabel": "归档", "button": "right"})
            )
        );
        assert_eq!(parse("把“文件”拖到“文件”"), None);
        assert_eq!(parse("拖动窗口到右边"), None);
        assert_eq!(parse("把鼠标拖到“保存”按钮上"), None);
        assert_eq!(parse("把“文件”拖到“回收站”"), None);
    }

    #[test]
    fn parses_window_controls_and_stop() {
        assert_eq!(parse("关掉当前窗口").unwrap(), QuickCommand::CloseWindow);
        assert_eq!(parse("最小化").unwrap(), QuickCommand::MinimizeWindow);
        assert_eq!(parse("最大化窗口").unwrap(), QuickCommand::MaximizeWindow);
        assert_eq!(parse("还原窗口").unwrap(), QuickCommand::RestoreWindow);
        assert_eq!(parse("取消最大化").unwrap(), QuickCommand::RestoreWindow);
        assert_eq!(parse("restore window").unwrap(), QuickCommand::RestoreWindow);
        assert_eq!(
            parse("把窗口置顶").unwrap(),
            QuickCommand::TopmostWindow {
                enabled: Some(true)
            }
        );
        assert_eq!(
            parse("取消窗口置顶").unwrap(),
            QuickCommand::TopmostWindow {
                enabled: Some(false)
            }
        );
        assert_eq!(
            parse("切换窗口置顶").unwrap(),
            QuickCommand::TopmostWindow { enabled: None }
        );
        assert_eq!(
            parse("always on top").unwrap(),
            QuickCommand::TopmostWindow {
                enabled: Some(true)
            }
        );
        assert_eq!(
            parse("unpin window").unwrap(),
            QuickCommand::TopmostWindow {
                enabled: Some(false)
            }
        );
        assert_eq!(parse("把消息置顶"), None);
        assert_eq!(
            parse("把窗口移到 100 200").unwrap(),
            QuickCommand::MoveWindow {
                x: Some(100),
                y: Some(200),
                width: None,
                height: None,
                dx: None,
                dy: None,
                center: false
            }
        );
        assert_eq!(
            parse("窗口大小设为 800 600").unwrap(),
            QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: Some(800),
                height: Some(600),
                dx: None,
                dy: None,
                center: false
            }
        );
        assert_eq!(
            parse("把窗口移到 100 200 大小 800 600").unwrap(),
            QuickCommand::MoveWindow {
                x: Some(100),
                y: Some(200),
                width: Some(800),
                height: Some(600),
                dx: None,
                dy: None,
                center: false
            }
        );
        assert_eq!(
            parse("move window to 100 200").unwrap(),
            QuickCommand::MoveWindow {
                x: Some(100),
                y: Some(200),
                width: None,
                height: None,
                dx: None,
                dy: None,
                center: false
            }
        );
        assert_eq!(
            parse("resize window to 800 600").unwrap(),
            QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: Some(800),
                height: Some(600),
                dx: None,
                dy: None,
                center: false
            }
        );
        assert_eq!(parse("把鼠标移到 100 200"), Some(QuickCommand::MouseMove { x: 100, y: 200 }));
        assert_eq!(parse("回到桌面").unwrap(), QuickCommand::ShowDesktop);
        assert_eq!(parse("停下").unwrap(), QuickCommand::Stop);
        assert_eq!(parse("清除标注").unwrap(), QuickCommand::ClearOverlay);
        assert_eq!(parse("把屏幕上的标注清掉").unwrap(), QuickCommand::ClearOverlay);
        assert_eq!(parse("clear annotations").unwrap(), QuickCommand::ClearOverlay);
        assert_eq!(parse("清除标注").unwrap().kind(), "overlay_clear");
        assert_eq!(parse("清除标注").unwrap().to_json()["kind"], "overlay_clear");
        assert!(parse("清除标注").unwrap().to_desktop_action().is_none());
    }

    #[test]
    fn parses_window_center_and_relative_move() {
        for text in [
            "把窗口居中",
            "窗口居中",
            "居中当前窗口",
            "把窗口移到屏幕中央",
            "把窗口放到屏幕正中间",
            "center window",
            "center the current window",
        ] {
            assert_eq!(
                parse(text),
                Some(QuickCommand::MoveWindow {
                    x: None,
                    y: None,
                    width: None,
                    height: None,
                    dx: None,
                    dy: None,
                    center: true,
                }),
                "{text}"
            );
        }
        assert_eq!(
            parse("把窗口向右移 100"),
            Some(QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: None,
                height: None,
                dx: Some(100),
                dy: None,
                center: false,
            })
        );
        assert_eq!(
            parse("窗口往下挪 50 像素"),
            Some(QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: None,
                height: None,
                dx: None,
                dy: Some(50),
                center: false,
            })
        );
        assert_eq!(
            parse("把窗口向左移动 80"),
            Some(QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: None,
                height: None,
                dx: Some(-80),
                dy: None,
                center: false,
            })
        );
        assert_eq!(
            parse("move window right 120"),
            Some(QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: None,
                height: None,
                dx: Some(120),
                dy: None,
                center: false,
            })
        );
        // 带「到」的是绝对定位,仍由原坐标解析接管;鼠标相对移动不受影响。
        assert!(matches!(
            parse("把窗口移到 100 200"),
            Some(QuickCommand::MoveWindow { x: Some(100), y: Some(200), center: false, .. })
        ));
        assert_eq!(
            parse("鼠标向右移 100"),
            Some(QuickCommand::MouseMoveRelative { dx: 100, dy: 0 })
        );
        assert_eq!(parse("把窗口向右移到 100"), None);
        assert_eq!(parse("把窗口向右移 100 往左移 50"), None);
        assert_eq!(parse("把窗口居中并向右移 100"), None);
        assert_eq!(parse("窗口左右移动 100"), None);
        let center = QuickCommand::MoveWindow {
            x: None,
            y: None,
            width: None,
            height: None,
            dx: None,
            dy: None,
            center: true,
        };
        let center_json = center.to_json();
        assert_eq!(center_json["center"], true);
        assert!(center_json.get("dx").is_none() && center_json.get("x").is_none());
        let (action, params) = center.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["center"], true);
        let relative = QuickCommand::MoveWindow {
            x: None,
            y: None,
            width: None,
            height: None,
            dx: Some(100),
            dy: None,
            center: false,
        };
        assert_eq!(relative.to_json()["dx"], 100);
        assert!(relative.to_json().get("center").is_none());
        let (_, rel_params) = relative.to_desktop_action().unwrap();
        assert_eq!(rel_params["dx"], 100);
        assert!(rel_params.get("center").is_none());
    }

    #[test]
    fn parses_window_monitor_move_aliases() {
        for (text, monitor) in [
            ("把窗口移到下一块屏幕", "next"),
            ("把窗口移到下一个显示器", "next"),
            ("把窗口移到另一块屏幕", "next"),
            ("move window to next monitor", "next"),
            ("把窗口移到上一块屏幕", "prev"),
            ("把窗口移到上一台显示器", "prev"),
            ("move window to previous monitor", "prev"),
            ("把窗口移到主屏", "primary"),
            ("把窗口移回主显示器", "primary"),
            ("move window to primary monitor", "primary"),
            ("把窗口移到左边的显示器", "left"),
            ("窗口移到左侧屏幕", "left"),
            ("move window to left monitor", "left"),
            ("把窗口移到右边的显示器", "right"),
            ("窗口移到右侧屏幕", "right"),
            ("move window to right monitor", "right"),
        ] {
            assert_eq!(
                parse(text),
                Some(QuickCommand::MoveWindowToMonitor {
                    monitor: monitor.to_string()
                }),
                "{text}"
            );
        }
        for (text, display) in [
            ("把窗口移到第 2 块屏幕", 1),
            ("把窗口移到第二台显示器", 1),
            ("把窗口移到2号屏", 1),
            ("把窗口移到显示器 3", 2),
            ("把窗口移到屏幕2", 1),
            ("move window to display 2", 1),
            ("move window to second monitor", 1),
            ("move window to 3rd screen", 2),
        ] {
            assert_eq!(
                parse(text),
                Some(QuickCommand::MoveWindowToDisplay { display }),
                "{text}"
            );
        }
        assert_eq!(
            parse("把窗口移到屏幕中央"),
            Some(QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: None,
                height: None,
                dx: None,
                dy: None,
                center: true,
            })
        );
        assert_eq!(parse("把窗口移到下一块屏幕并最大化"), None);
        assert_eq!(parse("把窗口移到左边的主屏"), None);
        assert_eq!(parse("把窗口移到下一块"), None);
        assert_eq!(parse("把窗口移到第 17 块屏幕"), None);
        assert_eq!(parse("把窗口移到第 0 块屏幕"), None);
        assert!(matches!(
            parse("把鼠标移到下一块屏幕"),
            Some(QuickCommand::HoverLabel { .. })
        ));
        let next = QuickCommand::MoveWindowToMonitor {
            monitor: "next".to_string(),
        };
        assert_eq!(next.kind(), "move_window");
        assert_eq!(next.to_json()["kind"], "move_window");
        assert_eq!(next.to_json()["monitor"], "next");
        let (action, params) = next.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["monitor"], "next");
        let display = QuickCommand::MoveWindowToDisplay { display: 1 };
        assert_eq!(display.kind(), "move_window");
        assert_eq!(display.to_json()["displayIndex"], 1);
        let (_, params) = display.to_desktop_action().unwrap();
        assert_eq!(params["displayIndex"], 1);
        assert!(parse_chain("把窗口移到下一块屏幕").is_some());
    }

    #[test]
    fn parses_window_relative_resize_aliases() {
        for (text, dw, dh) in [
            ("把窗口加宽 120", Some(120), None),
            ("窗口加宽 120 像素", Some(120), None),
            ("窗口变窄 80", Some(-80), None),
            ("把窗口宽度增加 100", Some(100), None),
            ("把窗口宽度减少 50 像素", Some(-50), None),
            ("把窗口变宽一百", Some(100), None),
            ("把窗口加高 100", None, Some(100)),
            ("窗口高度增加 80", None, Some(80)),
            ("窗口变矮 50", None, Some(-50)),
            ("把窗口高度减少 60", None, Some(-60)),
            ("把窗口加宽 120，加高 80", Some(120), Some(80)),
            ("把窗口宽度加 100，高度加 50", Some(100), Some(50)),
            ("widen window by 120", Some(120), None),
            ("narrow window by 80", Some(-80), None),
            ("increase window height by 100", None, Some(100)),
            ("shrink window height by 40", None, Some(-40)),
        ] {
            assert_eq!(
                parse(text),
                Some(QuickCommand::ResizeWindow { dw, dh }),
                "{text}"
            );
        }
        for text in [
            "把窗口加宽到 800",
            "把窗口宽度设为 800",
            "把窗口移到 100 200 加宽 100",
            "窗口居中并加宽 100",
            "窗口变宽 100 然后最小化窗口",
            "窗口变宽 0",
            "窗口变宽 10001",
            "把窗口放大 100",
            "窗口变宽 100 变窄 50",
            "把窗口加宽一点",
            "increase window width and height by 100",
            "用鼠标把窗口加宽 100",
        ] {
            assert_eq!(parse(text), None, "{text}");
        }
        let combined = QuickCommand::ResizeWindow {
            dw: Some(120),
            dh: Some(80),
        };
        assert_eq!(combined.kind(), "move_window");
        let json = combined.to_json();
        assert_eq!(json["kind"], "move_window");
        assert_eq!(json["dw"], 120);
        assert_eq!(json["dh"], 80);
        let (action, params) = combined.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["dw"], 120);
        assert_eq!(params["dh"], 80);
        assert!(parse_chain("把窗口加宽 120，加高 80").is_some());
        assert_eq!(parse_chain("窗口变宽 100 然后最小化窗口").unwrap().len(), 2);
    }

    #[test]
    fn parses_window_center_or_monitor_with_size_aliases() {
        let centered = QuickCommand::LayoutWindow {
            center: true,
            monitor: None,
            display: None,
            width: 800,
            height: 600,
            anchor: None,
        };
        for (text, width, height) in [
            ("把窗口居中并设为 800×600", 800, 600),
            ("窗口居中，大小 800 600", 800, 600),
            ("居中当前窗口并调整大小为 800x600", 800, 600),
            ("把窗口居中并调整到 1024 768", 1024, 768),
            ("窗口在屏幕中央并设置大小 700 500", 700, 500),
            ("center window and resize to 800 600", 800, 600),
        ] {
            let expected = QuickCommand::LayoutWindow {
                center: true,
                monitor: None,
                display: None,
                width,
                height,
                anchor: None,
            };
            assert_eq!(parse(text), Some(expected), "{text}");
        }
        for (text, anchor, width, height) in [
            ("把窗口对齐到屏幕左边并设为 800 600", "left", 800, 600),
            ("把窗口对齐到屏幕右下角并调整为 640 480", "bottom-right", 640, 480),
            ("把窗口对齐到屏幕左边并调整大小为 800 600", "left", 800, 600),
            ("align window to right edge and resize to 800 600", "right", 800, 600),
        ] {
            let expected = QuickCommand::LayoutWindow {
                center: false,
                monitor: None,
                display: None,
                width,
                height,
                anchor: Some(anchor.to_string()),
            };
            assert_eq!(parse(text), Some(expected), "{text}");
        }
        for (text, monitor, display, width, height) in [
            ("把窗口移到主屏，大小设为 800 600", Some("primary"), None, 800, 600),
            ("把窗口移到主屏并设为 1200×800", Some("primary"), None, 1200, 800),
            ("把窗口移到下一块屏幕，大小 800 600", Some("next"), None, 800, 600),
            ("move window to primary monitor and resize to 800 600", Some("primary"), None, 800, 600),
            ("move window to next monitor and set size 1024x768", Some("next"), None, 1024, 768),
            ("把窗口移到第 2 块屏幕，大小设为 800 600", None, Some(1), 800, 600),
            ("把窗口移到显示器 3，大小设为 900 600", None, Some(2), 900, 600),
            ("把窗口移到2号屏，大小 800x600", None, Some(1), 800, 600),
        ] {
            let expected = QuickCommand::LayoutWindow {
                center: false,
                monitor: monitor.map(str::to_string),
                display,
                width,
                height,
                anchor: None,
            };
            assert_eq!(parse(text), Some(expected), "{text}");
        }
        for text in [
            "把窗口居中，大小设为 800",
            "把窗口居中，大小设为 50 600",
            "把窗口居中，大小设为 800 10001",
            "把窗口移到主屏，大小设为 800 600 然后最小化窗口",
            "把窗口向右移动并居中大小 800 600",
            "把窗口还原来居中大小 800 600",
            "把窗口居中并加宽 100",
            "用鼠标把窗口居中并设为 800 600",
            "把窗口移到主屏，大小设为 800 600，加宽 100",
            "把窗口移到主屏 800 600",
            "把窗口居中 800 600",
        ] {
            assert_eq!(parse(text), None, "{text}");
        }
        // 既有纯跨屏与纯居中口令仍按原结果生效,不因组合解析被吞。
        assert_eq!(
            parse("把窗口移到主屏"),
            Some(QuickCommand::MoveWindowToMonitor {
                monitor: "primary".to_string()
            })
        );
        assert_eq!(
            parse("把窗口移到第 2 块屏幕"),
            Some(QuickCommand::MoveWindowToDisplay { display: 1 })
        );
        assert_eq!(
            parse("把窗口居中"),
            Some(QuickCommand::MoveWindow {
                x: None,
                y: None,
                width: None,
                height: None,
                dx: None,
                dy: None,
                center: true,
            })
        );
        let json = centered.to_json();
        assert_eq!(centered.kind(), "move_window");
        assert_eq!(json["kind"], "move_window");
        assert_eq!(json["center"], true);
        assert_eq!(json["width"], 800);
        assert_eq!(json["height"], 600);
        let (action, params) = centered.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["center"], true);
        assert_eq!(params["width"], 800);
        assert_eq!(params["height"], 600);
        let monitor_layout = QuickCommand::LayoutWindow {
            center: false,
            monitor: Some("primary".to_string()),
            display: None,
            width: 900,
            height: 600,
            anchor: None,
        };
        let (action, params) = monitor_layout.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["monitor"], "primary");
        assert_eq!(params["width"], 900);
        assert_eq!(params["height"], 600);
        assert!(params.get("center").is_none());
        let display_layout = QuickCommand::LayoutWindow {
            center: false,
            monitor: None,
            display: Some(1),
            width: 800,
            height: 600,
            anchor: None,
        };
        assert_eq!(display_layout.to_json()["displayIndex"], 1);
        let anchor_layout = parse("把窗口对齐到屏幕左边并设为 800 600").unwrap();
        let (action, params) = anchor_layout.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["anchor"], "left");
        assert_eq!(params["width"], 800);
        assert_eq!(params["height"], 600);
        assert!(params.get("monitor").is_none());
        assert!(params.get("center").is_none());
        assert!(parse_chain("窗口居中，大小 800 600").is_some());
    }

    #[test]
    fn parses_window_edge_anchor_aliases() {
        for (text, anchor) in [
            ("把窗口对齐到屏幕左边", "left"),
            ("窗口对齐到屏幕左侧", "left"),
            ("把当前窗口贴齐屏幕左边缘", "left"),
            ("把窗口对齐到屏幕右边", "right"),
            ("窗口对齐到屏幕右侧", "right"),
            ("把窗口贴齐屏幕右边缘", "right"),
            ("把窗口对齐到屏幕顶部", "top"),
            ("窗口对齐屏幕上方", "top"),
            ("把窗口对齐到屏幕底部", "bottom"),
            ("窗口靠齐屏幕下边缘", "bottom"),
            ("把窗口对齐到屏幕左上角", "top-left"),
            ("把窗口对齐到屏幕右上角", "top-right"),
            ("把窗口对齐到屏幕左下角", "bottom-left"),
            ("把窗口对齐到屏幕右下角", "bottom-right"),
            ("把窗口靠到屏幕右边并保持大小", "right"),
            ("把窗口贴到屏幕左边，保持大小不变", "left"),
            ("窗口对齐屏幕左边并保持大小", "left"),
            ("把窗口贴齐屏幕顶部，保持窗口大小", "top"),
            ("align window to left edge", "left"),
            ("align window to the right edge of the screen", "right"),
            ("align window to top edge", "top"),
            ("align window to bottom edge", "bottom"),
            ("align window to top left corner", "top-left"),
            ("align window to bottom-right corner", "bottom-right"),
            ("snap window to left edge without resizing", "left"),
            ("dock window to right edge and keep size", "right"),
            ("align window to the left edge and keep window size", "left"),
        ] {
            assert_eq!(
                parse(text),
                Some(QuickCommand::AnchorWindow {
                    anchor: anchor.to_string()
                }),
                "{text}"
            );
        }
        for text in [
            "把窗口对齐到屏幕左边 100 200",
            "把窗口对齐到屏幕左边和右边",
            "把窗口对齐到屏幕顶部和底部",
            "把窗口对齐到屏幕左边并居中",
            "把窗口居中对齐",
            "把窗口对齐屏幕",
            "用鼠标把窗口对齐到屏幕左边",
            "把窗口对齐到屏幕左边然后最小化窗口",
            "把窗口对齐到左半屏",
            "window align to nowhere",
        ] {
            assert_eq!(parse(text), None, "{text}");
        }
        // 明确说「左边屏幕 / left monitor」时仍按跨显示器移动处理,不被贴边对齐劫持。
        assert_eq!(
            parse("把窗口对齐到左边屏幕"),
            Some(QuickCommand::MoveWindowToMonitor {
                monitor: "left".to_string()
            })
        );
        assert_eq!(
            parse("align window to left monitor"),
            Some(QuickCommand::MoveWindowToMonitor {
                monitor: "left".to_string()
            })
        );
        // 既有分屏快捷键仍是键盘动作,没有被贴边对齐劫持。
        assert_eq!(parse("贴到左边").unwrap().kind(), "hotkey");
        assert_eq!(parse("左半屏").unwrap().kind(), "hotkey");
        let anchor = QuickCommand::AnchorWindow {
            anchor: "top-left".to_string(),
        };
        assert_eq!(anchor.kind(), "move_window");
        let json = anchor.to_json();
        assert_eq!(json["kind"], "move_window");
        assert_eq!(json["anchor"], "top-left");
        let (action, params) = anchor.to_desktop_action().unwrap();
        assert_eq!(action, "move_window");
        assert_eq!(params["anchor"], "top-left");
        assert!(params.get("width").is_none());
        assert!(parse_chain("把窗口对齐到屏幕左边").is_some());
    }

    #[test]
    fn parses_launch_app_but_rejects_paths_and_chains() {
        assert_eq!(
            parse("打开记事本").unwrap(),
            QuickCommand::LaunchApp {
                name: "记事本".to_string()
            }
        );
        assert_eq!(parse("open notepad").unwrap(), QuickCommand::LaunchApp {
            name: "notepad".to_string()
        });
        assert_eq!(parse("打开C:\\Windows\\system32"), None);
        assert_eq!(parse("打开微信然后发消息"), None);
    }

    #[test]
    fn refuses_dangerous_or_unknown_utterances() {
        for text in [
            "帮我关机",
            "删除桌面所有文件",
            "关闭所有窗口",
            "转账给张三100元",
            "输入密码abc",
            "format c drive",
            "随便聊两句",
            "",
        ] {
            assert_eq!(parse(text), None, "应拒绝交回模型: {text}");
        }
    }

    #[test]
    fn maps_local_commands_to_whitelisted_desktop_actions() {
        let cases = [
            ("打开记事本", "launch_app"),
            ("截图", "screenshot_screen"),
            ("向下滚动 3 格", "mouse_scroll"),
            ("点击第 2 个", "click_index"),
            ("点击“保存”", "click_label"),
            ("把鼠标移到“保存”按钮上", "hover_label"),
            ("悬停第 2 个控件", "hover_index"),
            ("点击 100 200", "mouse_click"),
            ("双击 (100, 200)", "mouse_click"),
            ("输入 hello", "keyboard_type"),
            ("复制到剪贴板：周报", "clipboard_set"),
            ("复制", "keyboard_hotkey"),
            ("粘贴", "keyboard_hotkey"),
            ("按 Ctrl+A", "keyboard_hotkey"),
            ("按回车", "keyboard_press"),
            ("回车", "keyboard_press"),
            ("上一页", "keyboard_press"),
            ("上箭头", "keyboard_press"),
            ("新标签页", "keyboard_hotkey"),
            ("粘贴纯文本", "keyboard_hotkey"),
            ("向下翻页", "keyboard_press"),
            ("回到顶部", "keyboard_press"),
            ("到底部", "keyboard_press"),
            ("刷新", "keyboard_press"),
            ("全屏", "keyboard_press"),
            ("放大", "keyboard_hotkey"),
            ("缩小", "keyboard_hotkey"),
            ("恢复默认大小", "keyboard_hotkey"),
            ("后退", "keyboard_hotkey"),
            ("前进", "keyboard_hotkey"),
            ("下一个标签页", "keyboard_hotkey"),
            ("上一个标签页", "keyboard_hotkey"),
            ("移动鼠标到 100 200", "mouse_move"),
            ("鼠标向右移动 50", "mouse_move"),
            ("还原窗口", "restore_window"),
            ("把窗口置顶", "topmost_window"),
            ("取消窗口置顶", "topmost_window"),
            ("把窗口移到 100 200", "move_window"),
            ("窗口大小设为 800 600", "move_window"),
            ("把“文件”拖到“归档”", "drag_label"),
            ("左半屏", "keyboard_hotkey"),
            ("贴靠右边", "keyboard_hotkey"),
            ("切换窗口", "keyboard_hotkey"),
            ("上一个窗口", "keyboard_hotkey"),
            ("重新打开关闭的标签页", "keyboard_hotkey"),
            ("任务视图", "keyboard_hotkey"),
            ("播放/暂停", "keyboard_press"),
            ("下一首", "keyboard_press"),
            ("静音", "keyboard_press"),
            ("音量加", "keyboard_press"),
            ("音量减", "keyboard_press"),
            ("关闭窗口", "close_window"),
            ("最小化", "minimize_window"),
            ("最大化", "maximize_window"),
            ("还原窗口", "restore_window"),
            ("回到桌面", "show_desktop"),
            ("切到窗口 记事本", "activate_window"),
            ("从 100 200 拖到 300 400", "mouse_drag"),
            ("鼠标向右拖 100 像素", "mouse_drag"),
        ];
        for (text, expected) in cases {
            let (action, params) = parse(text)
                .and_then(|cmd| cmd.to_desktop_action())
                .unwrap_or_else(|| panic!("应能映射为桌面动作: {text}"));
            assert_eq!(action, expected, "口令 {text}");
            assert!(
                crate::desktop_computer::is_quick_action(action),
                "动作 {action} 必须被本地快捷执行白名单放行"
            );
            assert!(params.is_object());
        }
        assert_eq!(parse("停").unwrap().to_desktop_action(), None);
    }

    #[test]
    fn parses_coordinate_click_with_button_and_count() {
        assert_eq!(
            parse("点击 100 200").unwrap(),
            QuickCommand::ClickAt {
                x: 100,
                y: 200,
                button: "left".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("双击 (100, 200)").unwrap(),
            QuickCommand::ClickAt {
                x: 100,
                y: 200,
                button: "left".to_string(),
                count: 2,
            }
        );
        assert_eq!(
            parse("右键点击 300 400").unwrap(),
            QuickCommand::ClickAt {
                x: 300,
                y: 400,
                button: "right".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("right click -100 200").unwrap(),
            QuickCommand::ClickAt {
                x: -100,
                y: 200,
                button: "right".to_string(),
                count: 1,
            }
        );
        assert_eq!(
            parse("三击 10 20").unwrap(),
            QuickCommand::ClickAt {
                x: 10,
                y: 20,
                button: "left".to_string(),
                count: 3,
            }
        );
        assert_eq!(
            parse_chain("点击 (100, 200)，然后最小化窗口").unwrap(),
            vec![
                QuickCommand::ClickAt {
                    x: 100,
                    y: 200,
                    button: "left".to_string(),
                    count: 1,
                },
                QuickCommand::MinimizeWindow
            ]
        );
        assert_eq!(
            parse_chain("双击 100 200，然后输入 你好").unwrap(),
            vec![
                QuickCommand::ClickAt {
                    x: 100,
                    y: 200,
                    button: "left".to_string(),
                    count: 2,
                },
                QuickCommand::TypeText {
                    text: "你好".to_string()
                }
            ]
        );
        // 一个数字仍按控件序号/标签处理,不会被坐标点击抢走。
        assert_eq!(
            parse("点击第 2 个").unwrap(),
            QuickCommand::ClickIndex {
                index: 2,
                button: "left".to_string(),
                count: 1,
            }
        );
        assert_eq!(parse_click_at("右键点击 100 200").unwrap().kind(), "click_at");
        assert_eq!(parse_click_at("点击 100"), None);
        assert_eq!(parse_click_at("点击按钮"), None);
        assert_eq!(parse_click_at("从 100 200 拖到 300 400"), None);
    }

    #[test]
    fn parses_drag_coordinates_and_rejects_incomplete_points() {
        assert_eq!(
            parse("从 100 200 拖到 300 400").unwrap(),
            QuickCommand::Drag {
                from_x: 100,
                from_y: 200,
                to_x: 300,
                to_y: 400,
                button: "left".to_string()
            }
        );
        assert_eq!(
            parse("drag 100 200 to 300 400").unwrap(),
            QuickCommand::Drag {
                from_x: 100,
                from_y: 200,
                to_x: 300,
                to_y: 400,
                button: "left".to_string()
            }
        );
        assert_eq!(
            parse("从 -100 -200 拖到 300 400").unwrap(),
            QuickCommand::Drag {
                from_x: -100,
                from_y: -200,
                to_x: 300,
                to_y: 400,
                button: "left".to_string()
            }
        );
        // 带逗号的坐标会被口令链拆分,但整句应回落为一条拖拽,不误当成多步。
        assert_eq!(
            parse_chain("拖拽 (100, 200) 到 (300, 400)").unwrap(),
            vec![QuickCommand::Drag {
                from_x: 100,
                from_y: 200,
                to_x: 300,
                to_y: 400,
                button: "left".to_string()
            }]
        );
        assert_eq!(
            parse_chain("点击“保存”，然后从 100 200 拖到 300 400").unwrap(),
            vec![
                QuickCommand::ClickLabel {
                    label: "保存".to_string(),
                    button: "left".to_string(),
                    count: 1,
                },
                QuickCommand::Drag {
                    from_x: 100,
                    from_y: 200,
                    to_x: 300,
                    to_y: 400,
                    button: "left".to_string()
                }
            ]
        );
        assert_eq!(parse("拖 100 200 到 300"), None);
        assert_eq!(parse("从 100 200 拖到 100 200"), None);
        assert_eq!(parse("拖动窗口到右边"), None);
    }

    #[test]
    fn parses_activate_window_and_rejects_bad_targets() {
        assert_eq!(
            parse("切到窗口 记事本").unwrap(),
            QuickCommand::ActivateWindow {
                window: "记事本".to_string()
            }
        );
        assert_eq!(
            parse("切换到“记事本”窗口").unwrap(),
            QuickCommand::ActivateWindow {
                window: "记事本".to_string()
            }
        );
        assert_eq!(
            parse("switch to notepad").unwrap(),
            QuickCommand::ActivateWindow {
                window: "notepad".to_string()
            }
        );
        assert_eq!(parse("切到上一个窗口"), None);
        assert_eq!(parse("切到 C:\\Windows\\notepad.exe"), None);
        assert_eq!(
            parse_chain("打开记事本，然后切到窗口 记事本").unwrap(),
            vec![
                QuickCommand::LaunchApp {
                    name: "记事本".to_string()
                },
                QuickCommand::ActivateWindow {
                    window: "记事本".to_string()
                }
            ]
        );
    }

    #[test]
    fn safe_app_name_rejects_dangerous_or_path_like_names() {
        assert_eq!(safe_app_name("记事本").as_deref(), Some("记事本"));
        for bad in ["", "C:\\Windows\\notepad.exe", "cmd", "powershell", "终端", "控制面板", "微信然后发消息", "http://x"] {
            assert_eq!(safe_app_name(bad), None, "应拒绝应用名: {bad}");
        }
    }

    #[test]
    fn parses_multi_step_chain_in_order() {
        let chain = parse_chain("打开记事本，然后输入 你好").unwrap();
        assert_eq!(
            chain,
            vec![
                QuickCommand::LaunchApp {
                    name: "记事本".to_string()
                },
                QuickCommand::TypeText {
                    text: "你好".to_string()
                }
            ]
        );
        assert_eq!(
            parse_chain("向下滚动 3 格然后截图").unwrap(),
            vec![
                QuickCommand::Scroll {
                    direction: ScrollDirection::Down,
                    notches: 3
                },
                QuickCommand::Screenshot { display: None }
            ]
        );
        assert_eq!(
            parse_chain("点击“保存”，然后最小化窗口").unwrap(),
            vec![
                QuickCommand::ClickLabel {
                    label: "保存".to_string(),
                    button: "left".to_string(),
                    count: 1,
                },
                QuickCommand::MinimizeWindow
            ]
        );
    }

    #[test]
    fn parses_natural_chain_with_leading_connectors() {
        let chain = parse_chain("先打开记事本，再输入 你好").unwrap();
        assert_eq!(chain.len(), 2);
        assert!(matches!(chain[0], QuickCommand::LaunchApp { .. }));
        assert_eq!(
            chain[1],
            QuickCommand::TypeText {
                text: "你好".to_string()
            }
        );
        let chain = parse_chain("首先截图然后最小化窗口").unwrap();
        assert_eq!(
            chain,
            vec![
                QuickCommand::Screenshot { display: None },
                QuickCommand::MinimizeWindow
            ]
        );
        // 命令正文里的「先/再」不受影响,仍按原样输入。
        assert_eq!(
            parse_chain("输入 先再看看").unwrap(),
            vec![QuickCommand::TypeText {
                text: "先再看看".to_string()
            }]
        );
        assert_eq!(parse("先"), None);
        assert_eq!(parse("再"), None);
    }

    #[test]
    fn chain_is_all_or_nothing_and_rejects_stop_or_danger() {
        assert_eq!(parse_chain("打开记事本，然后唱首歌"), None);
        assert_eq!(parse_chain("打开记事本，然后停止"), None);
        assert_eq!(parse_chain("打开记事本，然后输入密码"), None);
        let too_many = "截图，然后截图，然后截图，然后截图，然后截图，然后截图";
        assert_eq!(parse_chain(too_many), None);
        assert_eq!(parse_chain("随便聊两句"), None);
    }

    #[test]
    fn chain_falls_back_to_single_text_with_comma() {
        assert_eq!(
            parse_chain("输入你好，世界").unwrap(),
            vec![QuickCommand::TypeText {
                text: "你好，世界".to_string()
            }]
        );
        assert_eq!(
            parse_chain("点击“保存，然后退出”").unwrap(),
            vec![QuickCommand::ClickLabel {
                label: "保存，然后退出".to_string(),
                button: "left".to_string(),
                count: 1,
            }]
        );
        assert_eq!(
            parse_chain("截图").unwrap(),
            vec![QuickCommand::Screenshot { display: None }]
        );
    }
}