// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 浏览器内存策略的持久化设置(2026-10-25 立)。
//!
//! 为什么单开一个文件:标签上限与空闲休眠阈值此前是**写死的常量 + 环境变量**,
//! 环境变量只在启动进程时能设,普通用户改不了 —— 等于"世界上只有验收脚本能调"。
//! 现在落成 `<app_config_dir>/browser-settings.json`,并且**读取发生在每次判定时**
//! (不是启动时抓一次),所以改完下一轮维护就会用新值,不必重启。
//!
//! 三层优先级(高 → 低):环境变量 `IHUI_TAB_IDLE_DISCARD_SECS` > 设置文件 > 内置默认。
//! 环境变量保留是为了验收脚本能给出确定的时间窗,不受用户设置干扰。
//!
//! 与 `desktop_prefs.rs` 同一套做法:纯函数(normalize / 读取 / 写入)与 AppHandle
//! 薄壳分开,测试只喂路径与结构体,不依赖运行中的 app。

use crate::IpcError;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::Manager;

/// 停靠浏览器(工作区面板)标签上限的允许区间。
pub const DOCK_TABS_RANGE: std::ops::RangeInclusive<u32> = 4..=20;
/// 独立窗口标签上限的允许区间。
pub const TABS_RANGE: std::ops::RangeInclusive<u32> = 4..=16;
/// 空闲休眠阈值的允许区间(秒);0 = 关闭空闲休眠(只冻结、不销毁)。
pub const IDLE_SECS_RANGE: std::ops::RangeInclusive<u32> = 60..=86_400;

/// 浏览器内存策略。每个字段都有默认值,默认值只由下面手写的 `impl Default` 决定
/// (字段级 `serde(default)` 会取类型自己的 Default,那是本仓记过的坑)。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct BrowserSettings {
    /// 停靠档同时存在的标签数上限(默认 10;不用/最久未用的标签会自动回收腾位)。
    pub max_dock_tabs: u32,
    /// 独立窗口同时存在的标签数上限(默认 12)。
    pub max_tabs: u32,
    /// 隐藏标签安静满这么多秒就休眠丢弃;`0` = 关闭空闲休眠(默认 900 = 15 分钟)。
    pub idle_discard_secs: u32,
    /// 主页按钮与新建标签页默认打开的地址。
    pub home_page: String,
    /// 地址栏搜索默认使用的搜索引擎 id(bing/baidu/google/sogou/duckduckgo)。
    pub search_engine: String,
    /// 停靠浏览器下载目录;空串 = 系统默认的 `Downloads/IHUI`。
    pub download_dir: String,
    /// 是否拦截广告与跟踪请求(默认开启;关掉后现有标签立即放行)。
    pub block_ads: bool,
    /// 是否启用 WebView2 原生常规表单自动填充(姓名、地址、邮箱等)。
    pub autofill_enabled: bool,
    /// 是否启用 WebView2 原生密码保存与自动填充。
    pub password_save_enabled: bool,
    /// 网站首选外观:system(跟随系统)/light(浅色)/dark(深色)。
    /// 通过 WebView2 Profile 的 PreferredColorScheme 告诉网站使用哪套配色。
    pub preferred_color_scheme: String,
}

/// 支持切换的搜索引擎 id 白名单。
pub const SEARCH_ENGINES: [&str; 5] = ["bing", "baidu", "google", "sogou", "duckduckgo"];
/// 支持的网站外观白名单。
pub const COLOR_SCHEMES: [&str; 3] = ["system", "light", "dark"];
/// 默认主页。
pub const DEFAULT_HOME_PAGE: &str = "https://aizhs.top/";
/// 默认搜索引擎。
pub const DEFAULT_SEARCH_ENGINE: &str = "bing";
/// 默认网站外观。
pub const DEFAULT_COLOR_SCHEME: &str = "system";

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            max_dock_tabs: 10,
            max_tabs: 12,
            idle_discard_secs: 900,
            home_page: DEFAULT_HOME_PAGE.to_string(),
            search_engine: DEFAULT_SEARCH_ENGINE.to_string(),
            download_dir: String::new(),
            block_ads: true,
            autofill_enabled: true,
            password_save_enabled: true,
            preferred_color_scheme: DEFAULT_COLOR_SCHEME.to_string(),
        }
    }
}

/// `set_browser_settings` 的入参:每档都是 `Option`,缺失 = 不改这一档。
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct BrowserSettingsPatch {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_dock_tabs: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_tabs: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub idle_discard_secs: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub home_page: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search_engine: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub download_dir: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub block_ads: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub autofill_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub password_save_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preferred_color_scheme: Option<String>,
}

impl BrowserSettingsPatch {
    pub fn merge_into(self, base: BrowserSettings) -> BrowserSettings {
        BrowserSettings {
            max_dock_tabs: self.max_dock_tabs.unwrap_or(base.max_dock_tabs),
            max_tabs: self.max_tabs.unwrap_or(base.max_tabs),
            idle_discard_secs: self.idle_discard_secs.unwrap_or(base.idle_discard_secs),
            home_page: self.home_page.unwrap_or(base.home_page),
            search_engine: self.search_engine.unwrap_or(base.search_engine),
            download_dir: self.download_dir.unwrap_or(base.download_dir),
            block_ads: self.block_ads.unwrap_or(base.block_ads),
            autofill_enabled: self.autofill_enabled.unwrap_or(base.autofill_enabled),
            password_save_enabled: self.password_save_enabled.unwrap_or(base.password_save_enabled),
            preferred_color_scheme: self
                .preferred_color_scheme
                .unwrap_or(base.preferred_color_scheme),
        }
    }
}

/// 把越界值夹回允许区间(不报错:设置项这类"填错了也要能用"的字段,夹住比拒绝好,
/// 但必须喊一声,否则用户看到的是"我填了 100 却只开 16 个标签"的无声落差)。
pub fn normalize_settings(s: BrowserSettings) -> BrowserSettings {
    let mut out = s;
    if !DOCK_TABS_RANGE.contains(&out.max_dock_tabs) {
        let clamped = out.max_dock_tabs.clamp(*DOCK_TABS_RANGE.start(), *DOCK_TABS_RANGE.end());
        log::warn!(
            "[browser-settings] max_dock_tabs={} 越界,夹到 {clamped}(允许 {:?})",
            out.max_dock_tabs,
            DOCK_TABS_RANGE
        );
        out.max_dock_tabs = clamped;
    }
    if !TABS_RANGE.contains(&out.max_tabs) {
        let clamped = out.max_tabs.clamp(*TABS_RANGE.start(), *TABS_RANGE.end());
        log::warn!(
            "[browser-settings] max_tabs={} 越界,夹到 {clamped}(允许 {:?})",
            out.max_tabs,
            TABS_RANGE
        );
        out.max_tabs = clamped;
    }
    if out.idle_discard_secs != 0 && !IDLE_SECS_RANGE.contains(&out.idle_discard_secs) {
        let clamped = out.idle_discard_secs.clamp(*IDLE_SECS_RANGE.start(), *IDLE_SECS_RANGE.end());
        log::warn!(
            "[browser-settings] idle_discard_secs={} 越界,夹到 {clamped}(允许 0 或 {:?})",
            out.idle_discard_secs,
            IDLE_SECS_RANGE
        );
        out.idle_discard_secs = clamped;
    }
    let home = out.home_page.trim().to_string();
    let lower = home.to_ascii_lowercase();
    let rest = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"));
    let valid_home = rest
        .map(|r| {
            let host = r.split(['/', '?', '#']).next().unwrap_or("");
            !host.is_empty() && !host.starts_with(':') && !host.contains(char::is_whitespace)
        })
        .unwrap_or(false);
    out.home_page = if valid_home { home } else { DEFAULT_HOME_PAGE.to_string() };
    let engine = out.search_engine.trim().to_ascii_lowercase();
    out.search_engine = if SEARCH_ENGINES.contains(&engine.as_str()) {
        engine
    } else {
        DEFAULT_SEARCH_ENGINE.to_string()
    };
    let scheme = out.preferred_color_scheme.trim().to_ascii_lowercase();
    out.preferred_color_scheme = if COLOR_SCHEMES.contains(&scheme.as_str()) {
        scheme
    } else {
        DEFAULT_COLOR_SCHEME.to_string()
    };
    out.download_dir = out.download_dir.trim().trim_end_matches(['/', '\\']).to_string();
    out
}

pub const SETTINGS_FILE_NAME: &str = "browser-settings.json";

pub fn settings_path_in(config_dir: &Path) -> PathBuf {
    config_dir.join(SETTINGS_FILE_NAME)
}

/// 读 + 归一。缺失/损坏一律回默认(不做半份抢救)。
pub fn load_settings_from(path: &Path) -> BrowserSettings {
    let raw = match std::fs::read(path) {
        Ok(bytes) => bytes,
        Err(_) => return normalize_settings(BrowserSettings::default()),
    };
    // BOM 剥离:与 desktop_prefs 同一处教训(非 Rust 写手会留 U+FEFF,serde_json 见 BOM 即失败)
    let body = raw.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(&raw);
    match serde_json::from_slice::<BrowserSettings>(body) {
        Ok(parsed) => normalize_settings(parsed),
        Err(e) => {
            log::warn!(
                "[browser-settings] {} 解析失败({e}),整份回退默认值",
                path.display()
            );
            normalize_settings(BrowserSettings::default())
        }
    }
}

pub fn save_settings_to(path: &Path, s: &BrowserSettings) -> Result<(), IpcError> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| IpcError::from_io("create_dir_all", dir, e))?;
    }
    let bytes =
        serde_json::to_vec_pretty(s).map_err(|e| IpcError::internal(format!("serialize: {e}")))?;
    std::fs::write(path, bytes).map_err(|e| IpcError::from_io("write", path, e))
}

// ================== 进程内唯一真值 ==================

/// 生效中的设置。`init` 之前是默认值 —— 早于 setup 的调用不会 panic,只会拿到默认档。
static CURRENT: std::sync::OnceLock<std::sync::RwLock<BrowserSettings>> =
    std::sync::OnceLock::new();

fn cell() -> &'static std::sync::RwLock<BrowserSettings> {
    CURRENT.get_or_init(|| std::sync::RwLock::new(BrowserSettings::default()))
}

/// 启动时调用一次:把设置文件读进进程。
pub fn init(app: &tauri::AppHandle) {
    let loaded = match app.path().app_config_dir() {
        Ok(dir) => load_settings_from(&settings_path_in(dir.as_path())),
        Err(e) => {
            log::warn!("[browser-settings] app_config_dir 取不到({e}),本次用默认设置");
            normalize_settings(BrowserSettings::default())
        }
    };
    *cell().write().unwrap_or_else(|e| e.into_inner()) = loaded;
}

/// 当前生效值(每次判定都读,改完立即生效)。
pub fn current() -> BrowserSettings {
    cell().read().unwrap_or_else(|e| e.into_inner()).clone()
}

/// 合并 patch → 归一 → 落盘 → 更新进程内真值。落盘失败也要更新内存值?
/// **不**:写不进盘的值重启就消失,界面会显示"改过了",那是最糟的形态 —— 直接报错,
/// 让调用方看到失败。
pub fn apply(
    app: &tauri::AppHandle,
    patch: BrowserSettingsPatch,
) -> Result<BrowserSettings, IpcError> {
    let next = normalize_settings(patch.merge_into(current()));
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| IpcError::internal(format!("app_config_dir: {e}")))?;
    save_settings_to(&settings_path_in(dir.as_path()), &next)?;
    *cell().write().unwrap_or_else(|e| e.into_inner()) = next.clone();
    Ok(next)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir()
            .join(format!("ihui-browser-settings-{}-{}", std::process::id(), tag));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("create scratch dir");
        dir
    }

    #[test]
    fn defaults_are_the_documented_values() {
        let d = BrowserSettings::default();
        assert_eq!(d.max_dock_tabs, 10);
        assert_eq!(d.max_tabs, 12);
        assert_eq!(d.idle_discard_secs, 900);
        assert_eq!(d.home_page, DEFAULT_HOME_PAGE);
        assert_eq!(d.search_engine, DEFAULT_SEARCH_ENGINE);
        assert!(d.download_dir.is_empty());
        assert!(d.block_ads);
        assert!(d.autofill_enabled);
        assert!(d.password_save_enabled);
        assert_eq!(d.preferred_color_scheme, DEFAULT_COLOR_SCHEME);
        assert_eq!(normalize_settings(d.clone()), d, "默认值必须已经是归一后的形态");
    }

    #[test]
    fn out_of_range_is_clamped_not_rejected() {
        let got = normalize_settings(BrowserSettings {
            max_dock_tabs: 1,
            max_tabs: 99,
            idle_discard_secs: 5,
            ..Default::default()
        });
        assert_eq!(got.max_dock_tabs, 4);
        assert_eq!(got.max_tabs, 16);
        assert_eq!(got.idle_discard_secs, 60);
    }

    #[test]
    fn zero_idle_secs_means_disabled_and_is_legal() {
        // 0 是"关闭空闲休眠"的合法档,不得被夹成 60 —— 夹了就等于用户关不掉。
        let got = normalize_settings(BrowserSettings { idle_discard_secs: 0, ..Default::default() });
        assert_eq!(got.idle_discard_secs, 0);
    }

    #[test]
    fn missing_file_uses_defaults_and_partial_json_keeps_other_defaults() {
        let dir = scratch_dir("partial");
        let path = settings_path_in(&dir);
        assert_eq!(load_settings_from(&path), BrowserSettings::default());

        std::fs::write(&path, br#"{"max_dock_tabs":8}"#).expect("write partial");
        let loaded = load_settings_from(&path);
        assert_eq!(loaded.max_dock_tabs, 8);
        // 未填的档取默认,不是 u32::default()=0(否则 max_tabs 会变成 4)
        assert_eq!(loaded.max_tabs, 12);
        assert_eq!(loaded.idle_discard_secs, 900);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn round_trip_and_bom_tolerance() {
        let dir = scratch_dir("roundtrip");
        let path = settings_path_in(&dir);
        let wanted = BrowserSettings {
            max_dock_tabs: 5,
            max_tabs: 8,
            idle_discard_secs: 120,
            home_page: "https://example.com/".to_string(),
            search_engine: "baidu".to_string(),
            download_dir: "D:\\Downloads".to_string(),
            block_ads: false,
            autofill_enabled: false,
            password_save_enabled: false,
            preferred_color_scheme: "dark".to_string(),
        };
        save_settings_to(&path, &wanted).expect("save");
        assert_eq!(load_settings_from(&path), wanted);

        let mut bytes = vec![0xEFu8, 0xBB, 0xBF];
        bytes.extend_from_slice(std::fs::read(&path).expect("re-read").as_slice());
        std::fs::write(&path, &bytes).expect("write bom");
        assert_eq!(load_settings_from(&path), wanted);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn patch_none_leaves_field_alone() {
        let merged = BrowserSettingsPatch { max_tabs: Some(10), ..Default::default() }
            .merge_into(BrowserSettings::default());
        assert_eq!(merged.max_tabs, 10);
        assert_eq!(merged.max_dock_tabs, 10);
        assert_eq!(merged.idle_discard_secs, 900);
        assert_eq!(merged.home_page, DEFAULT_HOME_PAGE);
        assert_eq!(merged.search_engine, DEFAULT_SEARCH_ENGINE);
        assert!(merged.autofill_enabled);
        assert!(merged.password_save_enabled);
        assert_eq!(serde_json::to_string(&BrowserSettingsPatch::default()).unwrap(), "{}");
    }

    #[test]
    fn autofill_and_password_flags_merge_independently() {
        let merged = BrowserSettingsPatch {
            password_save_enabled: Some(false),
            ..Default::default()
        }
        .merge_into(BrowserSettings::default());
        assert!(merged.autofill_enabled);
        assert!(!merged.password_save_enabled);

        let merged = BrowserSettingsPatch {
            autofill_enabled: Some(false),
            ..Default::default()
        }
        .merge_into(BrowserSettings::default());
        assert!(!merged.autofill_enabled);
        assert!(merged.password_save_enabled);
    }

    #[test]
    fn web_preferences_are_normalized() {
        let got = normalize_settings(BrowserSettings {
            home_page: " javascript:alert(1) ".to_string(),
            search_engine: "UNKNOWN".to_string(),
            download_dir: "  D:\\IHUI\\Downloads\\  ".to_string(),
            ..Default::default()
        });
        assert_eq!(got.home_page, DEFAULT_HOME_PAGE);
        assert_eq!(got.search_engine, DEFAULT_SEARCH_ENGINE);
        assert_eq!(got.download_dir, "D:\\IHUI\\Downloads");

        let ok = normalize_settings(BrowserSettings {
            home_page: " https://example.com/start ".to_string(),
            search_engine: " Baidu ".to_string(),
            ..Default::default()
        });
        assert_eq!(ok.home_page, "https://example.com/start");
        assert_eq!(ok.search_engine, "baidu");
    }

    #[test]
    fn color_scheme_is_normalized_and_merged_independently() {
        let got = normalize_settings(BrowserSettings {
            preferred_color_scheme: " DARK ".to_string(),
            ..Default::default()
        });
        assert_eq!(got.preferred_color_scheme, "dark");

        let invalid = normalize_settings(BrowserSettings {
            preferred_color_scheme: "sepia".to_string(),
            ..Default::default()
        });
        assert_eq!(invalid.preferred_color_scheme, DEFAULT_COLOR_SCHEME);

        let merged = BrowserSettingsPatch {
            preferred_color_scheme: Some("light".to_string()),
            ..Default::default()
        }
        .merge_into(BrowserSettings::default());
        assert_eq!(merged.preferred_color_scheme, "light");
        assert!(merged.autofill_enabled);
    }
}
