// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 小方桌面操控的用户设置(2026-12-24 立)。
//!
//! 只存跨会话设置:操作速度三档(慢速/均衡/快速)、鼠标速度三档(PointerSpeed)、
//! 模型速度两档(默认/最快,零付费,作用于实时语音与总管文字/单聊选模型)、
//! HUD 贴角位置(Center/Left/Right)、全局快捷键与自定义长期指令(每次语音操控/文字对话
//! 都会作为偏好补充带给模型)。
//! 设置落 `<app_config_dir>/xiaofang-settings.json`,在 `setup` 里由 `init` 读一次;
//! 动作热路径只读内存里的 `ACTION_SPEED`,不碰磁盘,避免每点一次鼠标都读文件。
//! 未经初始化的单测/无界面进程走默认值 Balanced / Center / 空指令。

use std::{
    path::{Path, PathBuf},
    sync::{LazyLock, Mutex, OnceLock},
};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::Manager;

pub const SETTINGS_FILE_NAME: &str = "xiaofang-settings.json";
pub const MAX_CUSTOM_INSTRUCTIONS_CHARS: usize = 1200;
pub const MAX_HUD_SHORTCUT_CHARS: usize = 32;
/// 配置结构版本。v2(2026-12-31)起「电脑控制」改为默认开启;旧版没有该字段,
/// 读取时一次性迁移为开启,之后用户在本机设置页手动关闭会随 v2 配置持久化保存。
pub const CURRENT_SETTINGS_VERSION: u32 = 2;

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

    /// 连点间隔与逐字输入间隔:Deliberate / Balanced / Fast 三档在 Windows 注入侧的落点。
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

/// 独立的鼠标速度档(与操作速度分离):只缩放拖拽/滑动路径的默认时长,
/// 不改变连点间隔与逐字输入节奏;显式传 durationMs 的调用仍以模型指定时长为准。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PointerSpeed {
    Slow,
    Standard,
    Fast,
}

impl Default for PointerSpeed {
    fn default() -> Self {
        Self::Standard
    }
}

impl PointerSpeed {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "slow" | "slower" | "慢" | "慢速" => Some(Self::Slow),
            "standard" | "normal" | "balanced" | "标准" | "均衡" => Some(Self::Standard),
            "fast" | "quick" | "快速" => Some(Self::Fast),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Slow => "slow",
            Self::Standard => "standard",
            Self::Fast => "fast",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::Slow => "慢速",
            Self::Standard => "标准",
            Self::Fast => "快速",
        }
    }

    pub fn scale_drag_ms(self, base_ms: u64) -> u64 {
        let scaled = match self {
            Self::Slow => base_ms.saturating_mul(3) / 2,
            Self::Standard => base_ms,
            Self::Fast => base_ms.saturating_mul(3) / 5,
        };
        scaled.clamp(80, 3000)
    }
}

/// 规范化并校验全局快捷键:必须含 Ctrl 或 Alt、且仅有 1 个主键(A-Z / 0-9 / F1-F24),
/// 输出固定顺序 `Ctrl+Alt+Shift+Key`。空串或非法组合返回人话原因。
pub fn normalize_hud_shortcut(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("快捷键不能为空，形如 Ctrl+Alt+H".to_string());
    }
    if trimmed.chars().count() > MAX_HUD_SHORTCUT_CHARS {
        return Err(format!("快捷键过长（最多 {MAX_HUD_SHORTCUT_CHARS} 个字符）"));
    }
    let mut ctrl = false;
    let mut alt = false;
    let mut shift = false;
    let mut key: Option<String> = None;
    for part in trimmed.split('+') {
        let token = part.trim();
        if token.is_empty() {
            return Err("快捷键格式不正确，形如 Ctrl+Alt+H".to_string());
        }
        match token.to_ascii_lowercase().as_str() {
            "ctrl" | "control" | "ctl" => {
                if ctrl {
                    return Err("快捷键里 Ctrl 重复了".to_string());
                }
                ctrl = true;
            }
            "alt" | "option" => {
                if alt {
                    return Err("快捷键里 Alt 重复了".to_string());
                }
                alt = true;
            }
            "shift" => {
                if shift {
                    return Err("快捷键里 Shift 重复了".to_string());
                }
                shift = true;
            }
            _ => {
                if key.is_some() {
                    return Err("快捷键只能包含一个主键（A-Z / 0-9 / F1-F24）".to_string());
                }
                let upper = token.to_ascii_uppercase();
                let single = upper.len() == 1
                    && upper.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit());
                let function_key = upper
                    .strip_prefix('F')
                    .and_then(|n| n.parse::<u8>().ok())
                    .map(|n| (1..=24).contains(&n))
                    .unwrap_or(false);
                if !single && !function_key {
                    return Err(format!("不支持的快捷键主键: {token}（可用 A-Z / 0-9 / F1-F24）"));
                }
                key = Some(upper);
            }
        }
    }
    let Some(key) = key else {
        return Err("快捷键缺少主键，形如 Ctrl+Alt+H".to_string());
    };
    if !ctrl && !alt {
        return Err("快捷键至少需要 Ctrl 或 Alt 修饰键，形如 Ctrl+Alt+H".to_string());
    }
    let mut parts: Vec<String> = Vec::with_capacity(4);
    if ctrl {
        parts.push("Ctrl".to_string());
    }
    if alt {
        parts.push("Alt".to_string());
    }
    if shift {
        parts.push("Shift".to_string());
    }
    parts.push(key);
    Ok(parts.join("+"))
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

/// 模型速度档(2026-12-25,零付费):只保留默认/最快两档,不引入付费档。
/// 作用于实时语音与总管文字/单聊回答。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ModelSpeed {
    Default,
    Fastest,
}

impl Default for ModelSpeed {
    fn default() -> Self {
        Self::Default
    }
}

impl ModelSpeed {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "default" | "standard" | "normal" | "默认" | "标准" => Some(Self::Default),
            "fastest" | "fast" | "极速" | "最快" => Some(Self::Fastest),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Default => "default",
            Self::Fastest => "fastest",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::Default => "默认",
            Self::Fastest => "最快",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct XiaofangSettings {
    pub action_speed: ActionSpeed,
    pub pointer_speed: PointerSpeed,
    pub model_speed: ModelSpeed,
    pub hud_corner: HudCorner,
    pub hud_shortcut: String,
    /// 微信式截屏快捷键(默认 Alt+A,与微信 Windows 版一致;空串=用默认值)。
    pub screenshot_shortcut: String,
    pub custom_instructions: String,
    /// 电脑控制总开关(默认开启,只允许本机「桌面操控」设置窗口切换;关闭后原生桥立即停止申报读屏/键鼠动作)。
    pub computer_control: bool,
    /// 原生常驻看屏守护开关(第105批,默认关闭;开启后应用隐藏到托盘/页面关闭期间仍由原生线程
    /// 持续看屏并经语音流上送画面,应用启动时按此偏好自动恢复)。
    pub watch_daemon_enabled: bool,
    /// 配置结构版本(缺失按旧版处理,读取时一次性迁移电脑控制为默认开启)。
    pub settings_version: u32,
}

impl Default for XiaofangSettings {
    fn default() -> Self {
        Self {
            action_speed: ActionSpeed::Balanced,
            pointer_speed: PointerSpeed::Standard,
            model_speed: ModelSpeed::Default,
            hud_corner: HudCorner::Center,
            hud_shortcut: String::new(),
            screenshot_shortcut: String::new(),
            custom_instructions: String::new(),
            computer_control: true,
            watch_daemon_enabled: false,
            settings_version: CURRENT_SETTINGS_VERSION,
        }
    }
}

impl XiaofangSettings {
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
        self.hud_shortcut = normalize_hud_shortcut(&self.hud_shortcut).unwrap_or_default();
        self.screenshot_shortcut =
            normalize_hud_shortcut(&self.screenshot_shortcut).unwrap_or_default();
        self.settings_version = CURRENT_SETTINGS_VERSION;
        self
    }
}

static SETTINGS: LazyLock<Mutex<XiaofangSettings>> =
    LazyLock::new(|| Mutex::new(XiaofangSettings::default()));
static SETTINGS_PATH: OnceLock<PathBuf> = OnceLock::new();

pub fn load_from(path: &Path) -> XiaofangSettings {
    let Ok(bytes) = std::fs::read(path) else {
        return XiaofangSettings::default();
    };
    let body = bytes
        .strip_prefix(&[0xEF, 0xBB, 0xBF])
        .unwrap_or(bytes.as_slice());
    let Ok(raw) = serde_json::from_slice::<Value>(body) else {
        return XiaofangSettings::default();
    };
    let stored_version = raw
        .get("settings_version")
        .and_then(Value::as_u64)
        .unwrap_or(0) as u32;
    let Ok(mut settings) = serde_json::from_value::<XiaofangSettings>(raw) else {
        return XiaofangSettings::default();
    };
    if stored_version < CURRENT_SETTINGS_VERSION {
        // v1 旧配置里 computer_control=false 是默认值落盘,无法区分用户显式关闭;
        // 产品定调改为默认开启后,旧配置升级时一次性打开;之后用户主动关闭会带 v2 版本保存、不再覆盖。
        settings.computer_control = true;
    }
    settings.normalized()
}

pub fn save_to(path: &Path, settings: &XiaofangSettings) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建设置目录失败: {e}"))?;
    }
    let bytes = serde_json::to_vec_pretty(&settings.clone().normalized())
        .map_err(|e| format!("序列化设置失败: {e}"))?;
    std::fs::write(path, bytes).map_err(|e| format!("写入设置失败: {e}"))
}

/// 升级前的旧设置文件：同目录下任意其他 `*-settings.json`，仅用于一次性迁移。
fn find_legacy_settings_file(dir: &Path) -> Option<PathBuf> {
    let entries = std::fs::read_dir(dir).ok()?;
    let mut candidates: Vec<PathBuf> = entries
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.ends_with("-settings.json") && name != SETTINGS_FILE_NAME)
        })
        .collect();
    candidates.sort();
    candidates.into_iter().next()
}

fn migrate_legacy_settings(dir: &Path, path: &Path) {
    if path.exists() {
        return;
    }
    let Some(legacy) = find_legacy_settings_file(dir) else {
        return;
    };
    if let Err(error) = std::fs::rename(&legacy, path) {
        log::warn!("[xiaofang-settings] 迁移旧设置文件失败: {error}");
    }
}

pub fn init(app: &tauri::AppHandle) {
    let path = app
        .path()
        .app_config_dir()
        .ok()
        .map(|dir| {
            let target = dir.join(SETTINGS_FILE_NAME);
            migrate_legacy_settings(&dir, &target);
            target
        });
    match path {
        Some(path) => {
            let loaded = load_from(&path);
            if let Ok(mut guard) = SETTINGS.lock() {
                *guard = loaded;
            }
            let _ = SETTINGS_PATH.set(path);
        }
        None => log::warn!("[xiaofang-settings] 取 app_config_dir 失败,使用默认设置"),
    }
}

pub fn current() -> XiaofangSettings {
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

pub fn pointer_speed() -> PointerSpeed {
    current().pointer_speed
}

/// 没在设置页存过快捷键时的默认值:仍允许 IHUI_DESKTOP_HUD_SHORTCUT 覆盖,
/// 非法值回落到 Ctrl+Alt+H,避免把无效键交给系统注册。
pub fn default_hud_shortcut() -> String {
    std::env::var("IHUI_DESKTOP_HUD_SHORTCUT")
        .ok()
        .and_then(|raw| normalize_hud_shortcut(&raw).ok())
        .unwrap_or_else(|| "Ctrl+Alt+H".to_string())
}

/// 当前生效快捷键:用户在设置页保存过的优先,否则回落环境变量/默认值。
pub fn effective_hud_shortcut() -> String {
    let stored = current().hud_shortcut;
    if stored.is_empty() {
        default_hud_shortcut()
    } else {
        stored
    }
}

/// 没在设置页存过截屏快捷键时的默认值:与微信 Windows 版一致(Alt+A);
/// 仍允许 `IHUI_SCREENSHOT_SHORTCUT` 覆盖,非法值回落 Alt+A。
pub fn default_screenshot_shortcut() -> String {
    std::env::var("IHUI_SCREENSHOT_SHORTCUT")
        .ok()
        .and_then(|raw| normalize_hud_shortcut(&raw).ok())
        .unwrap_or_else(|| crate::desktop_screenshot_overlay::DEFAULT_SCREENSHOT_SHORTCUT.to_string())
}

/// 当前生效的截屏快捷键:用户在设置页保存过的优先,否则回落环境变量/默认 Alt+A。
pub fn effective_screenshot_shortcut() -> String {
    let stored = current().screenshot_shortcut;
    if stored.is_empty() {
        default_screenshot_shortcut()
    } else {
        stored
    }
}

pub fn update(patch: XiaofangSettings) -> Result<XiaofangSettings, String> {
    let next = patch.normalized();
    if let Some(path) = SETTINGS_PATH.get() {
        save_to(path, &next)?;
    }
    if let Ok(mut guard) = SETTINGS.lock() {
        *guard = next.clone();
    }
    Ok(next)
}

pub fn set_action_speed(raw: &str) -> Result<XiaofangSettings, String> {
    let speed = ActionSpeed::parse(raw)
        .ok_or_else(|| format!("不支持的操作速度: {raw}(可选 deliberate / balanced / fast)"))?;
    let mut next = current();
    next.action_speed = speed;
    update(next)
}

pub fn set_hud_corner(raw: &str) -> Result<XiaofangSettings, String> {
    let corner = HudCorner::parse(raw)
        .ok_or_else(|| format!("不支持的 HUD 贴角位置: {raw}(可选 center / left / right)"))?;
    let mut next = current();
    next.hud_corner = corner;
    update(next)
}

pub fn set_pointer_speed(raw: &str) -> Result<XiaofangSettings, String> {
    let speed = PointerSpeed::parse(raw)
        .ok_or_else(|| format!("不支持的鼠标速度: {raw}（可选 slow / standard / fast）"))?;
    let mut next = current();
    next.pointer_speed = speed;
    update(next)
}

pub fn set_model_speed(raw: &str) -> Result<XiaofangSettings, String> {
    let speed = ModelSpeed::parse(raw)
        .ok_or_else(|| format!("不支持的模型速度: {raw}（可选 default / fastest）"))?;
    let mut next = current();
    next.model_speed = speed;
    update(next)
}

pub fn set_hud_shortcut(raw: &str) -> Result<XiaofangSettings, String> {
    let shortcut = normalize_hud_shortcut(raw)?;
    let mut next = current();
    next.hud_shortcut = shortcut;
    update(next)
}

/// 持久化截屏快捷键(由 desktop_screenshot_overlay::apply_screenshot_shortcut 调用)。
pub fn set_screenshot_shortcut(raw: &str) -> Result<XiaofangSettings, String> {
    let shortcut = normalize_hud_shortcut(raw)?;
    let mut next = current();
    next.screenshot_shortcut = shortcut;
    update(next)
}

pub fn set_custom_instructions(text: &str) -> Result<XiaofangSettings, String> {
    let mut next = current();
    next.custom_instructions = text.to_string();
    update(next)
}

/// 电脑控制总开关是否开启(仅内存设置;环境变量 IHUI_DESKTOP_COMPUTER_CONTROL=1 由 lib.rs 另行放行)。
pub fn computer_control_enabled() -> bool {
    current().computer_control
}

/// 切换电脑控制总开关并持久化;只由本机设置窗口的专用 Tauri 命令调用。
pub fn set_computer_control(enabled: bool) -> Result<XiaofangSettings, String> {
    let mut next = current();
    next.computer_control = enabled;
    update(next)
}

/// 原生常驻看屏守护是否开启(应用启动时据此自动恢复守护线程)。
pub fn watch_daemon_enabled() -> bool {
    current().watch_daemon_enabled
}

/// 持久化常驻看屏守护开关;由 `desktop_watch_daemon` 的启动/停止入口调用。
pub fn set_watch_daemon_enabled(enabled: bool) -> Result<XiaofangSettings, String> {
    let mut next = current();
    next.watch_daemon_enabled = enabled;
    update(next)
}

/// 查询本机 Xiaofang 设置(操作速度/鼠标速度/模型速度/HUD 贴角/快捷键/自定义长期指令),
/// 供主窗语音启动、文字对话与设置页读取。
#[tauri::command]
pub fn desktop_xiaofang_settings_get() -> Value {
    let settings = current();
    json!({
        "actionSpeed": settings.action_speed.as_str(),
        "actionSpeedLabel": settings.action_speed.label(),
        "pointerSpeed": settings.pointer_speed.as_str(),
        "pointerSpeedLabel": settings.pointer_speed.label(),
        "modelSpeed": settings.model_speed.as_str(),
        "modelSpeedLabel": settings.model_speed.label(),
        "hudCorner": settings.hud_corner.as_str(),
        "hudShortcut": effective_hud_shortcut(),
        "screenshotShortcut": effective_screenshot_shortcut(),
        "customInstructions": settings.custom_instructions,
        "computerControlEnabled": settings.computer_control,
        "watchDaemonEnabled": settings.watch_daemon_enabled,
    })
}

/// 切换「电脑控制」总开关(仅 desktop-xiaofang-settings 本机窗口能力放行,远程网页无权调用)。
#[tauri::command]
pub fn desktop_xiaofang_settings_set_computer_control(enabled: bool) -> Result<Value, String> {
    let settings = set_computer_control(enabled)?;
    Ok(json!({
        "computerControlEnabled": settings.computer_control,
    }))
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
        let dir = std::env::temp_dir().join(format!("ihui-xiaofang-settings-{}", std::process::id()));
        let path = dir.join(SETTINGS_FILE_NAME);
        let settings = XiaofangSettings {
            action_speed: ActionSpeed::Fast,
            pointer_speed: PointerSpeed::Fast,
            model_speed: ModelSpeed::Fastest,
            hud_corner: HudCorner::Left,
            hud_shortcut: "shift+alt+h".to_string(),
            screenshot_shortcut: "alt+a".to_string(),
            custom_instructions: "  先说结论\r\n再给步骤  ".to_string(),
            computer_control: true,
            watch_daemon_enabled: true,
            settings_version: CURRENT_SETTINGS_VERSION,
        }
        .normalized();
        save_to(&path, &settings).unwrap();
        let loaded = load_from(&path);
        assert_eq!(loaded.action_speed, ActionSpeed::Fast);
        assert_eq!(loaded.pointer_speed, PointerSpeed::Fast);
        assert_eq!(loaded.model_speed, ModelSpeed::Fastest);
        assert_eq!(loaded.hud_corner, HudCorner::Left);
        assert_eq!(loaded.hud_shortcut, "Alt+Shift+H");
        assert_eq!(loaded.screenshot_shortcut, "Alt+A");
        assert_eq!(loaded.custom_instructions, "先说结论\n再给步骤");
        assert!(loaded.computer_control);
        assert!(loaded.watch_daemon_enabled);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn 旧设置文件缺hud角字段时回落居中() {
        let dir = std::env::temp_dir().join(format!("ihui-xiaofang-legacy-{}", std::process::id()));
        let path = dir.join(SETTINGS_FILE_NAME);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(&path, br#"{"action_speed":"fast"}"#).unwrap();
        let loaded = load_from(&path);
        assert_eq!(loaded.action_speed, ActionSpeed::Fast);
        assert_eq!(loaded.hud_corner, HudCorner::Center);
        assert_eq!(loaded.pointer_speed, PointerSpeed::Standard);
        assert_eq!(loaded.model_speed, ModelSpeed::Default);
        assert_eq!(loaded.hud_shortcut, "");
        assert_eq!(loaded.custom_instructions, "");
        assert!(loaded.computer_control);
        assert_eq!(loaded.settings_version, CURRENT_SETTINGS_VERSION);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn 自定义指令去首尾空白并限制1200字() {
        let long = format!("  {}\r\n第二行  ", "字".repeat(1300));
        let normalized = XiaofangSettings {
            custom_instructions: long,
            ..XiaofangSettings::default()
        }
        .normalized();
        assert_eq!(normalized.custom_instructions.chars().count(), MAX_CUSTOM_INSTRUCTIONS_CHARS);
        assert!(!normalized.custom_instructions.contains('\r'));
        assert!(normalized.custom_instructions.starts_with("字字"));
        assert!(!normalized.custom_instructions.ends_with(' '));
        let cleared = XiaofangSettings {
            custom_instructions: "  \r\n ".to_string(),
            ..XiaofangSettings::default()
        }
        .normalized();
        assert!(cleared.custom_instructions.is_empty());
    }

    #[test]
    fn 电脑控制默认开启并可按开关持久化() {
        let dir = std::env::temp_dir().join(format!("ihui-xiaofang-cc-{}", std::process::id()));
        let path = dir.join(SETTINGS_FILE_NAME);
        assert!(XiaofangSettings::default().computer_control);
        let mut off = XiaofangSettings::default();
        off.computer_control = false;
        save_to(&path, &off).unwrap();
        assert!(!load_from(&path).computer_control);
        let mut on = XiaofangSettings::default();
        on.computer_control = true;
        save_to(&path, &on).unwrap();
        assert!(load_from(&path).computer_control);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn 旧版配置里的默认关闭电脑控制升级时一次性迁移为开启() {
        let dir = std::env::temp_dir().join(format!("ihui-xiaofang-cc-v1-{}", std::process::id()));
        let path = dir.join(SETTINGS_FILE_NAME);
        std::fs::create_dir_all(&dir).unwrap();
        // v1 旧版保存任意设置时都会把默认值 computer_control=false 全量落盘。
        std::fs::write(
            &path,
            br#"{"action_speed":"fast","computer_control":false,"watch_daemon_enabled":false}"#,
        )
        .unwrap();
        let migrated = load_from(&path);
        assert!(migrated.computer_control);
        assert_eq!(migrated.settings_version, CURRENT_SETTINGS_VERSION);

        // 升级后用户主动关闭,再次读取必须保持关闭,不能被默认开启覆盖。
        let mut off = migrated;
        off.computer_control = false;
        save_to(&path, &off).unwrap();
        let reloaded = load_from(&path);
        assert!(!reloaded.computer_control);
        assert_eq!(reloaded.settings_version, CURRENT_SETTINGS_VERSION);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn 解析三个hud贴角与别名() {
        assert_eq!(HudCorner::parse("left"), Some(HudCorner::Left));
        assert_eq!(HudCorner::parse("左上角"), Some(HudCorner::Left));
        assert_eq!(HudCorner::parse(" RIGHT "), Some(HudCorner::Right));
        assert_eq!(HudCorner::parse("center"), Some(HudCorner::Center));
        assert_eq!(HudCorner::parse("bottom"), None);
    }

    #[test]
    fn 解析三个鼠标速度并独立缩放拖拽时长() {
        assert_eq!(PointerSpeed::parse("slow"), Some(PointerSpeed::Slow));
        assert_eq!(PointerSpeed::parse("慢速"), Some(PointerSpeed::Slow));
        assert_eq!(PointerSpeed::parse(" Normal "), Some(PointerSpeed::Standard));
        assert_eq!(PointerSpeed::parse("fast"), Some(PointerSpeed::Fast));
        assert_eq!(PointerSpeed::parse("turbo"), None);
        assert!(PointerSpeed::Slow.scale_drag_ms(350) > PointerSpeed::Standard.scale_drag_ms(350));
        assert_eq!(PointerSpeed::Standard.scale_drag_ms(350), 350);
        assert!(PointerSpeed::Fast.scale_drag_ms(350) < PointerSpeed::Standard.scale_drag_ms(350));
        assert_eq!(PointerSpeed::Slow.scale_drag_ms(10), 80);
    }

    #[test]
    fn 解析模型速度两档与别名() {
        assert_eq!(ModelSpeed::parse("default"), Some(ModelSpeed::Default));
        assert_eq!(ModelSpeed::parse(" 默认 "), Some(ModelSpeed::Default));
        assert_eq!(ModelSpeed::parse("fastest"), Some(ModelSpeed::Fastest));
        assert_eq!(ModelSpeed::parse("最快"), Some(ModelSpeed::Fastest));
        assert_eq!(ModelSpeed::parse("pro500"), None);
        assert_eq!(ModelSpeed::default(), ModelSpeed::Default);
        assert_eq!(ModelSpeed::Default.as_str(), "default");
        assert_eq!(ModelSpeed::Fastest.label(), "最快");
    }

    #[test]
    fn 快捷键规范化与校验() {
        assert_eq!(
            normalize_hud_shortcut("shift + alt + h").unwrap(),
            "Alt+Shift+H"
        );
        assert_eq!(normalize_hud_shortcut("ctrl+F12").unwrap(), "Ctrl+F12");
        assert_eq!(normalize_hud_shortcut("Control+1").unwrap(), "Ctrl+1");
        assert!(normalize_hud_shortcut("").is_err());
        assert!(normalize_hud_shortcut("H").is_err());
        assert!(normalize_hud_shortcut("Ctrl+Alt").is_err());
        assert!(normalize_hud_shortcut("Ctrl+A+B").is_err());
        assert!(normalize_hud_shortcut("Ctrl+Ctrl+H").is_err());
        assert!(normalize_hud_shortcut("Ctrl+F25").is_err());
        assert!(normalize_hud_shortcut("Ctrl+Enter").is_err());
        let invalid_falls_back = XiaofangSettings {
            hud_shortcut: "Ctrl+Enter".to_string(),
            ..XiaofangSettings::default()
        }
        .normalized();
        assert_eq!(invalid_falls_back.hud_shortcut, "");
    }

    #[test]
    fn 旧版设置文件可一次性迁到新文件名() {
        let dir = std::env::temp_dir().join(format!("ihui-xiaofang-migrate-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let legacy = dir.join(format!("legacy-{}", SETTINGS_FILE_NAME));
        let target = dir.join(SETTINGS_FILE_NAME);
        std::fs::write(&legacy, br#"{"action_speed":"fast"}"#).unwrap();
        migrate_legacy_settings(&dir, &target);
        assert!(!legacy.exists());
        assert_eq!(load_from(&target).action_speed, ActionSpeed::Fast);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
