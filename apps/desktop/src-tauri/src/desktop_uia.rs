// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! Windows UI Automation 控件定位(平台独占:Windows 桌面端,2026-12-23 立)。
//!
//! 作用:给「点标签」「点第 N 个控件」这类本地快捷命令提供系统级可访问性定位,
//! 优先读真实控件名与屏幕坐标,读不到才由模型走视觉兜底。只读控件树,不直接执行点击;
//! 所有点击仍回到 `desktop_computer` 的 SendInput 标记与安全门。

use windows::Win32::Foundation::HWND;
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
};
use windows::Win32::UI::Accessibility::{
    CUIAutomation, IUIAutomation, IUIAutomationElement, IUIAutomationTreeWalker,
};

/// 一个可点击的界面控件(按控件树前序顺序编号,从 1 开始)。
#[derive(Debug, Clone, PartialEq)]
pub struct UiElement {
    pub index: usize,
    pub name: String,
    pub control_type: i32,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl UiElement {
    pub fn center(&self) -> (f64, f64) {
        (self.x + self.width / 2.0, self.y + self.height / 2.0)
    }

    pub fn to_json(&self) -> serde_json::Value {
        serde_json::json!({
            "index": self.index,
            "name": self.name,
            "controlType": control_type_label(self.control_type),
            "x": self.x,
            "y": self.y,
            "width": self.width,
            "height": self.height,
        })
    }
}

/// 参与「第 N 个 / 点标签」的可操作控件类型(Button/CheckBox/ComboBox/Edit/Hyperlink/ListItem/MenuItem/RadioButton/TabItem/TreeItem/SplitButton)。
pub fn is_actionable_type(code: i32) -> bool {
    matches!(
        code,
        50000 | 50002 | 50003 | 50004 | 50005 | 50007 | 50011 | 50013 | 50019 | 50024 | 50031
    )
}

pub fn control_type_label(code: i32) -> &'static str {
    match code {
        50000 => "按钮",
        50002 => "复选框",
        50003 => "下拉框",
        50004 => "输入框",
        50005 => "链接",
        50007 => "列表项",
        50011 => "菜单项",
        50013 => "单选框",
        50019 => "标签页",
        50024 => "树节点",
        50031 => "拆分按钮",
        _ => "控件",
    }
}

fn clean_name(raw: &str) -> String {
    let joined: String = raw
        .chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if joined.chars().count() <= 80 {
        joined
    } else {
        let mut short: String = joined.chars().take(80).collect();
        short.push('…');
        short
    }
}

fn collect(
    walker: &IUIAutomationTreeWalker,
    parent: &IUIAutomationElement,
    depth: u32,
    visited: &mut u32,
    out: &mut Vec<UiElement>,
    limit: usize,
) {
    if depth > 12 || *visited >= 1500 || out.len() >= limit {
        return;
    }
    let Ok(first) = (unsafe { walker.GetFirstChildElement(parent) }) else {
        return;
    };
    let mut current = first;
    loop {
        *visited += 1;
        if *visited >= 1500 || out.len() >= limit {
            break;
        }
        let control_type = unsafe { current.CurrentControlType() }
            .map(|id| id.0)
            .unwrap_or(0);
        if is_actionable_type(control_type) {
            let offscreen = unsafe { current.CurrentIsOffscreen() }
                .map(|flag| flag.as_bool())
                .unwrap_or(true);
            let enabled = unsafe { current.CurrentIsEnabled() }
                .map(|flag| flag.as_bool())
                .unwrap_or(false);
            if !offscreen && enabled {
                let name = unsafe { current.CurrentName() }
                    .map(|value| clean_name(&value.to_string()))
                    .unwrap_or_default();
                let rect = unsafe { current.CurrentBoundingRectangle() }.ok();
                if let Some(rect) = rect {
                    let width = (rect.right - rect.left) as f64;
                    let height = (rect.bottom - rect.top) as f64;
                    if !name.is_empty() && width > 2.0 && height > 2.0 {
                        out.push(UiElement {
                            index: out.len() + 1,
                            name,
                            control_type,
                            x: rect.left as f64,
                            y: rect.top as f64,
                            width,
                            height,
                        });
                    }
                }
            }
        }
        collect(walker, &current, depth + 1, visited, out, limit);
        if out.len() >= limit {
            break;
        }
        match unsafe { walker.GetNextSiblingElement(&current) } {
            Ok(next) => current = next,
            Err(_) => break,
        }
    }
}

/// 读取指定窗口的可点击控件列表(按控件树前序顺序,最多 `limit` 个)。
/// 在独立 MTA 线程中初始化 COM,不依赖调用线程的 COM 单元状态。
pub fn elements_for_window(hwnd: isize, limit: usize) -> Result<Vec<UiElement>, String> {
    if hwnd == 0 {
        return Err("没有可操作的前台窗口".to_string());
    }
    let limit = limit.clamp(1, 80);
    let join = std::thread::Builder::new()
        .name("ihui-uia-read".to_string())
        .spawn(move || -> Result<Vec<UiElement>, String> {
            unsafe {
                let init = CoInitializeEx(None, COINIT_MULTITHREADED);
                let initialized = init.is_ok();
                let result = (|| {
                    let automation: IUIAutomation =
                        CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER)
                            .map_err(|e| format!("Windows UI Automation 初始化失败: {e}"))?;
                    let target = HWND(hwnd as *mut core::ffi::c_void);
                    let root = automation
                        .ElementFromHandle(target)
                        .map_err(|e| format!("读取窗口控件树失败: {e}"))?;
                    let walker = automation
                        .ControlViewWalker()
                        .map_err(|e| format!("读取控件遍历器失败: {e}"))?;
                    let mut out = Vec::new();
                    let mut visited = 0u32;
                    collect(&walker, &root, 0, &mut visited, &mut out, limit);
                    Ok(out)
                })();
                if initialized {
                    CoUninitialize();
                }
                result
            }
        })
        .map_err(|e| format!("启动控件树读取线程失败: {e}"))?;
    join.join()
        .map_err(|_| "控件树读取线程异常退出".to_string())?
}

/// 当前键盘焦点是否在密码输入框(任意应用都适用)。只用于截屏隐私屏蔽,读不到按 false 处理。
pub fn focused_is_password() -> bool {
    focused_is_password_within(std::time::Duration::from_millis(400))
}

/// 同 `focused_is_password`,可指定等待上限(到点没答就当「读不到」返回 false)。
///
/// UI Automation 是跨进程查询:实测对 WebView2/Chromium 页面上的焦点元素能卡 15 秒,
/// 还有一直不回把调用线程拖死的情况。它只是截屏/注入前的一道隐私旁路检查,
/// 「读不到按 false」是既有契约,不能反过来拿整个应用的响应性去等它。
pub fn focused_is_password_within(timeout: std::time::Duration) -> bool {
    let (tx, rx) = std::sync::mpsc::channel();
    let spawned = std::thread::Builder::new()
        .name("ihui-uia-password".to_string())
        .spawn(move || {
            let result = unsafe {
                let init = CoInitializeEx(None, COINIT_MULTITHREADED);
                let initialized = init.is_ok();
                let result = (|| {
                    let automation: IUIAutomation =
                        CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER).ok()?;
                    let focused = automation.GetFocusedElement().ok()?;
                    let flag = focused.CurrentIsPassword().ok()?;
                    Some(flag.as_bool())
                })()
                .unwrap_or(false);
                if initialized {
                    CoUninitialize();
                }
                result
            };
            let _ = tx.send(result);
        });
    if spawned.is_err() {
        return false;
    }
    rx.recv_timeout(timeout).unwrap_or(false)
}

fn normalized_label(raw: &str) -> String {
    raw.chars()
        .filter(|c| !c.is_whitespace() && !matches!(c, '（' | '）' | '(' | ')' | '：' | ':' | '，' | ',' | '。' | '.'))
        .flat_map(|c| c.to_lowercase())
        .collect()
}

/// 按标签挑控件:完全匹配优先,其次前缀匹配,再其次包含匹配;同类取名字最短、序号最小。
pub fn match_label<'a>(elements: &'a [UiElement], label: &str) -> Option<&'a UiElement> {
    let needle = normalized_label(label);
    if needle.is_empty() {
        return None;
    }
    let mut best: Option<(&UiElement, u8, usize)> = None;
    for element in elements {
        let name = normalized_label(&element.name);
        if name.is_empty() {
            continue;
        }
        let rank = if name == needle {
            0u8
        } else if name.starts_with(&needle) {
            1u8
        } else if name.contains(&needle) {
            3u8
        } else {
            continue;
        };
        let len = name.chars().count();
        let better = match best {
            None => true,
            Some((_, best_rank, best_len)) => rank < best_rank || (rank == best_rank && len < best_len),
        };
        if better {
            best = Some((element, rank, len));
        }
    }
    best.map(|(element, _, _)| element)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(index: usize, name: &str, x: f64, y: f64) -> UiElement {
        UiElement {
            index,
            name: name.to_string(),
            control_type: 50000,
            x,
            y,
            width: 100.0,
            height: 30.0,
        }
    }

    #[test]
    fn 标签匹配_完全匹配优先并忽略空格标点大小写() {
        let elements = vec![
            sample(1, "保存并关闭", 0.0, 0.0),
            sample(2, " 保 存 ", 100.0, 0.0),
            sample(3, "保存草稿", 200.0, 0.0),
        ];
        let picked = match_label(&elements, "保存").unwrap();
        assert_eq!(picked.index, 2);
    }

    #[test]
    fn 标签匹配_前缀优于包含且取最短() {
        let elements = vec![
            sample(1, "打开最近的文件", 0.0, 0.0),
            sample(2, "打开文件夹", 10.0, 0.0),
            sample(3, "打开", 20.0, 0.0),
        ];
        let picked = match_label(&elements, "打开").unwrap();
        assert_eq!(picked.index, 3);
        let picked = match_label(&elements, "文件夹").unwrap();
        assert_eq!(picked.index, 2);
    }

    #[test]
    fn 标签匹配_找不到返回空且空标签不误点() {
        let elements = vec![sample(1, "确定", 0.0, 0.0)];
        assert!(match_label(&elements, "取消").is_none());
        assert!(match_label(&elements, "   ").is_none());
        assert_eq!(elements[0].center(), (50.0, 15.0));
    }

    #[test]
    fn 控件类型覆盖按钮输入框与列表项() {
        assert!(is_actionable_type(50000));
        assert!(is_actionable_type(50004));
        assert!(is_actionable_type(50007));
        assert!(!is_actionable_type(50033));
        assert_eq!(control_type_label(50000), "按钮");
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
