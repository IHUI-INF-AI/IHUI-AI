// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! Skydive 类桌面操控的用户设置(2026-12-24 立,官方 Skydive 对齐第一批)。
//!
//! 只存跨会话设置:操作速度三档(Deliberate/Balanced/Fast)、HUD 贴角位置(Center/Left/Right)
//! 与自定义长期指令(每次语音操控都会作为偏好补充带给模型)。
//! 设置落 `<app_config_dir>/skydive-settings.json`,在 `setup` 里由 `init` 读一次;
//! 动作热路径只读内存里的 `ACTION_SPEED`,不碰磁盘,避免每点一次鼠标都读文件。
//! 未经初始化的单测/无界面进程走默认值 Balanced / Center / 空指令。

use std::{
    path::{Path, PathBuf},
    sync::{LazyLock, Mutex, OnceLock},
};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::Manager;

pub const SETTINGS_FILE_NAME: &str = "skydive-settings.json";
pub const MAX_CUSTOM_INSTRUCTIONS_CHARS: usize = 1200;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ActionSpeed {
    Deliberate,
    Balanced,
    Fast,
}

impl Default for ActionSpeed {
    fn default() -> Self {
        Self::Balanced
    }
}

impl ActionSpeed {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "deliberate" | "slow" | "careful" | "慢速" | "谨慎" => Some(Self::Deliberate),
            "balanced" | "normal" | "standard" | "标准" => Some(Self::Balanced),
            "fast" | "quick" | "快速" => Some(Self::Fast),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Deliberate => "deliberate",
            Self::Balanced => "balanced",
            Self::Fast => "fast",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::Deliberate => "慢速",
            Self::Balanced => "均衡",
            Self::Fast => "快速",
        }
    }

    /// 连点间隔与逐字输入间隔:官方 Deliberate / Balanced / Fast 三档在 Windows 注入侧的落点。
    pub fn click_gap_ms(self) -> u64 {
        match self {
            Self::Deliberate => 40,
            Self::Balanced => 18,
            Self::Fast => 8,
        }
    }

    pub fn type_delay_ms(self) -> u64 {
        match self {
            Self::Deliberate => 18,
            Self::Balanced => 4,
            Self::Fast => 0,
        }
    }

    pub fn chunk_pause_ms(self) -> u64 {
        match self {
            Self::Deliberate => 12,
            Self::Balanced => 4,
            Self::Fast => 0,
        }
    }

    pub fn default_drag_ms(self) -> u64 {
        match self {
            Self::Deliberate => 600,
            Self::Balanced => 350,
            Self::Fast => 200,
        }
    }
}

/// HUD 贴角记忆:默认顶部居中;用户把协作条拖到左侧或右侧后,下次唤起仍贴该角。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum HudCorner {
    Center,
    Left,
    Right,
}

impl Default for HudCorner {
    fn default() -> Self {
        Self::Center
    }
}

impl HudCorner {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "center" | "middle" | "居中" | "顶部居中" => Some(Self::Center),
            "left" | "top-left" | "左上" | "左上角" => Some(Self::Left),
            "right" | "top-right" | "右上" | "右上角" => Some(Self::Right),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Center => "center",
            Self::Left => "left",
            Self::Right => "right",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct SkydiveSettings {
    pub action_speed: ActionSpeed,
    pub hud_corner: HudCorner,
    pub custom_instructions: String,
}

impl Default for SkydiveSettings {
    fn default() -> Self {
        Self {
            action_speed: ActionSpeed::Balanced,
            hud_corner: HudCorner::Center,
            custom_instructions: String::new(),
        }
    }
}

impl SkydiveSettings {
    pub fn normalized(mut self) -> Self {
        let cleaned = self
            .custom_instructions
            .replace("\r\n", "\n")
            .replace('\r', "\n");
        let trimmed = cleaned.trim();
        self.custom_instructions = trimmed
            .chars()
            .take(MAX_CUSTOM_INSTRUCTIONS_CHARS)
            .collect::<String>()
            .trim_end()
            .to_string();
        self
    }
}

static SETTINGS: LazyLock<Mutex<SkydiveSettings>> =
    LazyLock::new(|| Mutex::new(SkydiveSettings::default()));
static SETTINGS_PATH: OnceLock<PathBuf> = OnceLock::new();

pub fn load_from(path: &Path) -> SkydiveSettings {
    let Ok(bytes) = std::fs::read(path) else {
        return SkydiveSettings::default();
    };
    let body = bytes
        .strip_prefix(&[0xEF, 0xBB, 0xBF])
        .unwrap_or(bytes.as_slice());
    serde_json::from_slice::<SkydiveSettings>(body)
        .map(SkydiveSettings::normalized)
        .unwrap_or_default()
}

pub fn save_to(path: &Path, settings: &SkydiveSettings) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建设置目录失败: {e}"))?;
    }
    let bytes = serde_json::to_vec_pretty(&settings.clone().normalized())
        .map_err(|e| format!("序列化设置失败: {e}"))?;
    std::fs::write(path, bytes).map_err(|e| format!("写入设置失败: {e}"))
}

pub fn init(app: &tauri::AppHandle) {
    let path = app
        .path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join(SETTINGS_FILE_NAME));
    match path {
        Some(path) => {
            let loaded = load_from(&path);
            if let Ok(mut guard) = SETTINGS.lock() {
                *guard = loaded;
            }
            let _ = SETTINGS_PATH.set(path);
        }
        None => log::warn!("[skydive-settings] 取 app_config_dir 失败,使用默认设置"),
    }
}

pub fn current() -> SkydiveSettings {
    SETTINGS
        .lock()
        .map(|guard| guard.clone())
        .unwrap_or_default()
}

pub fn action_speed() -> ActionSpeed {
    current().action_speed
}

pub fn hud_corner() -> HudCorner {
    current().hud_corner
}

pub fn update(patch: SkydiveSettings) -> Result<SkydiveSettings, String> {
    let next = patch.normalized();
    if let Some(path) = SETTINGS_PATH.get() {
        save_to(path, &next)?;
    }
    if let Ok(mut guard) = SETTINGS.lock() {
        *guard = next.clone();
    }
    Ok(next)
}

pub fn set_action_speed(raw: &str) -> Result<SkydiveSettings, String> {
    let speed = ActionSpeed::parse(raw)
        .ok_or_else(|| format!("不支持的操作速度: {raw}(可选 deliberate / balanced / fast)"))?;
    let mut next = current();
    next.action_speed = speed;
    update(next)
}

pub fn set_hud_corner(raw: &str) -> Result<SkydiveSettings, String> {
    let corner = HudCorner::parse(raw)
        .ok_or_else(|| format!("不支持的 HUD 贴角位置: {raw}(可选 center / left / right)"))?;
    let mut next = current();
    next.hud_corner = corner;
    update(next)
}

pub fn set_custom_instructions(text: &str) -> Result<SkydiveSettings, String> {
    let mut next = current();
    next.custom_instructions = text.to_string();
    update(next)
}

/// 查询本机 Skydive 设置(速度/HUD 贴角/自定义长期指令),供主窗语音启动时读取。
#[tauri::command]
pub fn desktop_skydive_settings_get() -> Value {
    let settings = current();
    json!({
        "actionSpeed": settings.action_speed.as_str(),
        "actionSpeedLabel": settings.action_speed.label(),
        "hudCorner": settings.hud_corner.as_str(),
        "customInstructions": settings.custom_instructions,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_three_action_speeds_and_aliases() {
        assert_eq!(ActionSpeed::parse("deliberate"), Some(ActionSpeed::Deliberate));
        assert_eq!(ActionSpeed::parse("慢速"), Some(ActionSpeed::Deliberate));
        assert_eq!(ActionSpeed::parse(" BAlanced "), Some(ActionSpeed::Balanced));
        assert_eq!(ActionSpeed::parse("fast"), Some(ActionSpeed::Fast));
        assert_eq!(ActionSpeed::parse("turbo"), None);
        assert!(ActionSpeed::Deliberate.click_gap_ms() > ActionSpeed::Balanced.click_gap_ms());
        assert!(ActionSpeed::Balanced.click_gap_ms() > ActionSpeed::Fast.click_gap_ms());
        assert!(ActionSpeed::Deliberate.default_drag_ms() > ActionSpeed::Fast.default_drag_ms());
    }

    #[test]
    fn 默认设置为标准速且可覆盖持久化() {
        let dir = std::env::temp_dir().join(format!("ihui-skydive-settings-{}", std::process::id()));
        let path = dir.join(SETTINGS_FILE_NAME);
        let settings = SkydiveSettings {
            action_speed: ActionSpeed::Fast,
            hud_corner: HudCorner::Left,
            custom_instructions: "  先说结论\r\n再给步骤  ".to_string(),
        }
        .normalized();
        save_to(&path, &settings).unwrap();
        let loaded = load_from(&path);
        assert_eq!(loaded.action_speed, ActionSpeed::Fast);
        assert_eq!(loaded.hud_corner, HudCorner::Left);
        assert_eq!(loaded.custom_instructions, "先说结论\n再给步骤");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn 旧设置文件缺hud角字段时回落居中() {
        let dir = std::env::temp_dir().join(format!("ihui-skydive-legacy-{}", std::process::id()));
        let path = dir.join(SETTINGS_FILE_NAME);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(&path, br#"{"action_speed":"fast"}"#).unwrap();
        let loaded = load_from(&path);
        assert_eq!(loaded.action_speed, ActionSpeed::Fast);
        assert_eq!(loaded.hud_corner, HudCorner::Center);
        assert_eq!(loaded.custom_instructions, "");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn 自定义指令去首尾空白并限制1200字() {
        let long = format!("  {}\r\n第二行  ", "字".repeat(1300));
        let normalized = SkydiveSettings {
            custom_instructions: long,
            ..SkydiveSettings::default()
        }
        .normalized();
        assert_eq!(normalized.custom_instructions.chars().count(), MAX_CUSTOM_INSTRUCTIONS_CHARS);
        assert!(!normalized.custom_instructions.contains('\r'));
        assert!(normalized.custom_instructions.starts_with("字字"));
        assert!(!normalized.custom_instructions.ends_with(' '));
        let cleared = SkydiveSettings {
            custom_instructions: "  \r\n ".to_string(),
            ..SkydiveSettings::default()
        }
        .normalized();
        assert!(cleared.custom_instructions.is_empty());
    }

    #[test]
    fn 解析三个hud贴角与别名() {
        assert_eq!(HudCorner::parse("left"), Some(HudCorner::Left));
        assert_eq!(HudCorner::parse("左上角"), Some(HudCorner::Left));
        assert_eq!(HudCorner::parse(" RIGHT "), Some(HudCorner::Right));
        assert_eq!(HudCorner::parse("center"), Some(HudCorner::Center));
        assert_eq!(HudCorner::parse("bottom"), None);
    }
}