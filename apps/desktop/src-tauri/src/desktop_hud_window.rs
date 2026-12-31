// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


//! 桌面协作条 HUD —— 2026-12-23 立(桌面助手类实时电脑操作的产品界面层)。
//!
//! 定位:AI 在操作电脑或和用户语音对话时,屏幕顶部居中出现一条液态玻璃胶囊。
//! 它只负责「让用户随时知道 AI 在干什么、随时一步停下」,不承载业务逻辑:
//!   · 状态来源:Rust 侧 `HudState`(语音态/音量,由 Web 实时语音 hook 经 IPC 同步)+
//!     `desktop_computer::status_json()`(急停/接管/操作中/模式)。
//!   · 页面是本地静态资源 `shell/desktop-hud.html + desktop-hud.js`,不经过线上 Web 页面路由,
//!     因此不增加「一个 Web 页面对应一张 RN 原生屏」的跨端页面债务;属于平台独占:Windows 桌面端。
//!   · 窗口复用 `browser_pip_window` 的「置顶、不进任务栏、不抢焦点」窗口样式助手,
//!     不另写一套 Win32 扩展样式。
//!   · Windows 下用 `WDA_EXCLUDEFROMCAPTURE` 把 HUD 从截屏/录屏里排除,避免 WGC 截图把
//!     模型自己的协作条截进画面里,造成「AI 看见自己」的递归噪声。

use std::{
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        LazyLock, Mutex,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// HUD 窗口 label(能力文件 `capabilities/desktop-hud.json` 按此授权)。
pub const HUD_WINDOW_LABEL: &str = "desktop-hud";
/// 胶囊外框尺寸(逻辑像素);内容区与胶囊一致,透明圆角由页面自己裁。
const HUD_WIDTH: f64 = 580.0;
const HUD_HEIGHT: f64 = 72.0;
/// 距离显示器顶部的呼吸距离(逻辑像素)。
const HUD_TOP_MARGIN: f64 = 14.0;
/// 允许的语音状态,与 `apps/web/src/hooks/use-realtime-voice.ts` 的 RealtimeVoiceState 逐字一致。
pub const VOICE_STATES: &[&str] = &[
    "idle",
    "connecting",
    "listening",
    "thinking",
    "speaking",
    "error",
];

#[derive(Clone)]
struct HudState {
    voice_state: String,
    volume: f32,
    /// 当前一句实时字幕:听时是用户刚说的,想/说时是用户这句或 AI 正在答的,最多 120 字。
    caption: String,
    /// 最近一轮用户语音转写(仅 thinking 阶段写入):HUD 本地口令要在状态已切走时也能追上执行。
    voice_transcript: String,
    /// 用户语音转写序号:每进入一轮新的 thinking 或转写变化时递增,供 HUD 去重避免同一句被反复执行。
    voice_command_seq: u64,
    /// 用户点过关闭:本段语音会话不再自动弹出,直到下一次从空闲进入活跃态。
    dismissed: bool,
    /// 语音已结束、但电脑控制还在活跃窗口内:等活跃窗口结束且仍空闲时由后台定时自动收起 HUD。
    auto_hide_when_idle: bool,
    /// 麦克风静音态(随时静音/恢复,不断开语音会话)。
    muted: bool,
    /// Ctrl+Alt+D 打字模式切换:true 表示打字模式(HUD 文字框打开、麦克风静音、回车走 VoiceStream 文字回合)。
    typing_mode: bool,
    /// 进入打字模式前用户正在用的前台窗口句柄(仅 Windows),切回语音时把焦点还回去。
    typing_prev_foreground: isize,
    /// 实时语音里用户说“开始看屏”后的持续看屏态(由服务端 screen_watch 帧经 Web 同步)。
    screen_watching: bool,
    /// 当前正在看的前台窗口标题(最多 80 字,给 HUD “正在看屏”副标题用)。
    screen_focus_window: String,
    /// 显式开启的后台看屏(待命且未开麦):HUD 常驻显示“后台看屏中”,用户可明确知道仍在看屏。
    background_watching: bool,
    /// 用户主动关闭后台看屏时电脑动作正执行中:动作一结束立即收起 HUD,不再等 30 秒活性窗口。
    hide_on_action_end: bool,
}

impl Default for HudState {
    fn default() -> Self {
        Self {
            voice_state: "idle".to_string(),
            volume: 0.0,
            caption: String::new(),
            voice_transcript: String::new(),
            voice_command_seq: 0,
            dismissed: false,
            auto_hide_when_idle: false,
            muted: false,
            typing_mode: false,
            typing_prev_foreground: 0,
            screen_watching: false,
            screen_focus_window: String::new(),
            background_watching: false,
            hide_on_action_end: false,
        }
    }
}

static HUD_STATE: LazyLock<Mutex<HudState>> = LazyLock::new(|| Mutex::new(HudState::default()));
static HUD_IDLE_REAPER_STARTED: AtomicBool = AtomicBool::new(false);
/// HUD 建窗进行中标志:WebView2 建窗时的嵌套消息泵会再次泵到语音状态更新,若不拦住会
/// 在窗口尚未注册前递归进入 `builder.build()` 并卡死主线程(语音面板一直停在"正在接通")。
static HUD_CREATING: AtomicBool = AtomicBool::new(false);
/// 建窗进行中又收到正常唤起(而非悬停预览):建窗完成后即便最初是悬停触发也必须显示出来。
static HUD_SHOW_AFTER_BUILD: AtomicBool = AtomicBool::new(false);
/// 拖动 HUD 时的 Moved 序号:单后台观察线程等停稳约 180ms 后吸附到最近的顶部锚点,
/// 不每个 Windows 移动事件都新建线程,也不在拖动过程中跟系统抢位置。
static HUD_MOVE_SEQ: AtomicU64 = AtomicU64::new(0);
static HUD_SNAP_WORKER_STARTED: AtomicBool = AtomicBool::new(false);
/// 当前真正注册在系统里的协作条全局快捷键(用于改键时安全注销旧键)。
static HUD_SHORTCUT: LazyLock<Mutex<Option<String>>> = LazyLock::new(|| Mutex::new(None));
/// Ctrl+Alt+D:语音会话进行中随时在语音/打字之间切换(固定键,不走改键存储)。
pub const DEFAULT_HUD_MODE_SHORTCUT: &str = "Ctrl+Alt+D";

/// 顶栏小方入口悬停唤出真实协作条时的窗口形变状态(第一百二十六批):
/// 悬停不是网页仿制卡片,而是同一个 HUD 窗口从方块位置/尺寸自然展开到正常目标位置。
static HUD_PEEK_ACTIVE: AtomicBool = AtomicBool::new(false);
static HUD_PEEK_ANIMATING: AtomicBool = AtomicBool::new(false);
static HUD_PEEK_HOVER_LEFT: AtomicBool = AtomicBool::new(false);
static HUD_PEEK_INSTANT: AtomicBool = AtomicBool::new(false);
/// 悬停预览来自深色主题:过渡表层起点取深色方块底色,避免深色顶栏上先闪一下浅紫方块。
static HUD_PEEK_DARK: AtomicBool = AtomicBool::new(false);
static HUD_PEEK_SEQ: AtomicU64 = AtomicU64::new(0);
static HUD_PEEK_ORIGIN: LazyLock<Mutex<Option<HudRect>>> = LazyLock::new(|| Mutex::new(None));
static HUD_PEEK_TARGET: LazyLock<Mutex<Option<HudRect>>> = LazyLock::new(|| Mutex::new(None));

const HUD_PEEK_EXPAND_MS: u64 = 360;
const HUD_PEEK_COLLAPSE_MS: u64 = 220;
const HUD_PEEK_FRAME_MS: u64 = 16;
const HUD_PEEK_OUTSIDE_GRACE_MS: u64 = 140;

/// 协作条窗口矩形(物理像素)。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct HudRect {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}

impl HudRect {
    fn center(self) -> (f64, f64) {
        (
            self.x as f64 + self.w as f64 / 2.0,
            self.y as f64 + self.h as f64 / 2.0,
        )
    }

    fn from_center(cx: f64, cy: f64, w: f64, h: f64) -> Self {
        let width = w.round().max(1.0);
        let height = h.round().max(1.0);
        Self {
            x: (cx - width / 2.0).round() as i32,
            y: (cy - height / 2.0).round() as i32,
            w: width as i32,
            h: height as i32,
        }
    }
}

/// 解析网页小方入口发来的 `peek-start:<x>,<y>,<w>,<h>[,dark|light]` / `peek-start-instant:...`:
/// 四个数字是入口在主窗内容区里的 CSS 像素矩形(不是屏幕坐标),可选主题决定过渡表层起点配色;
/// 返回该本地矩形、是否跳过窗口动画、是否深色方块起点。
fn parse_peek_start(raw: &str) -> Option<(HudRect, bool, bool)> {
    let trimmed = raw.trim();
    let (body, instant) = if let Some(rest) = trimmed.strip_prefix("peek-start-instant:") {
        (rest, true)
    } else if let Some(rest) = trimmed.strip_prefix("peek-start:") {
        (rest, false)
    } else {
        return None;
    };
    let parts: Vec<&str> = body.split(',').map(str::trim).collect();
    if parts.len() != 4 && parts.len() != 5 {
        return None;
    }
    let x: i32 = parts[0].parse().ok()?;
    let y: i32 = parts[1].parse().ok()?;
    let w: i32 = parts[2].parse().ok()?;
    let h: i32 = parts[3].parse().ok()?;
    if !(-200_000..=200_000).contains(&x) || !(-200_000..=200_000).contains(&y) {
        return None;
    }
    if !(16..=240).contains(&w) || !(16..=240).contains(&h) {
        return None;
    }
    let dark = match parts.get(4).map(|theme| theme.to_ascii_lowercase()) {
        None => false,
        Some(theme) if theme == "dark" => true,
        Some(theme) if theme == "light" => false,
        Some(_) => return None,
    };
    Some((HudRect { x, y, w, h }, instant, dark))
}

/// 把入口在主窗内容区里的 CSS 像素矩形换算为主显示器坐标系里的物理像素起点。
/// 主窗左上角取主窗自己的内区物理位置,缩放取主窗当前显示器缩放,不依赖网页的
/// `window.screenX`/`devicePixelRatio`——混合缩放多屏下这两个值不是同一套坐标系。
fn peek_origin_rect_in_window(
    origin: PhysicalPosition<i32>,
    scale_factor: f64,
    local: HudRect,
) -> HudRect {
    let scale = if scale_factor.is_finite() && scale_factor > 0.0 {
        scale_factor
    } else {
        1.0
    };
    let x = origin.x + (local.x as f64 * scale).round() as i32;
    let y = origin.y + (local.y as f64 * scale).round() as i32;
    let w = ((local.w as f64 * scale).round() as i32).clamp(16, 240);
    let h = ((local.h as f64 * scale).round() as i32).clamp(16, 240);
    HudRect { x, y, w, h }
}

fn peek_local_origin_rect(app: &AppHandle, local: HudRect) -> Option<HudRect> {
    let main = app.get_webview_window("main")?;
    let origin = main
        .inner_position()
        .or_else(|_| main.outer_position())
        .ok()?;
    let scale = main.scale_factor().unwrap_or(1.0);
    Some(peek_origin_rect_in_window(origin, scale, local))
}

fn ease_out_cubic(t: f64) -> f64 {
    let x = 1.0 - t.clamp(0.0, 1.0);
    1.0 - x * x * x
}

fn ease_in_out_cubic(t: f64) -> f64 {
    let t = t.clamp(0.0, 1.0);
    if t < 0.5 {
        4.0 * t * t * t
    } else {
        let x = -2.0 * t + 2.0;
        1.0 - x * x * x / 2.0
    }
}

/// 以「中心点 + 宽高」做线性插值,保证从任意起点矩形到真实协作条目标矩形都连续、不跳角。
fn interpolate_hud_rect(from: HudRect, to: HudRect, progress: f64) -> HudRect {
    let t = progress.clamp(0.0, 1.0);
    let (from_cx, from_cy) = from.center();
    let (to_cx, to_cy) = to.center();
    let cx = from_cx + (to_cx - from_cx) * t;
    let cy = from_cy + (to_cy - from_cy) * t;
    let w = from.w as f64 + (to.w as f64 - from.w as f64) * t;
    let h = from.h as f64 + (to.h as f64 - from.h as f64) * t;
    HudRect::from_center(cx, cy, w, h)
}

/// 语音已结束且之前因电脑仍在操作而保留 HUD,等操作活跃窗口结束且没有急停/接管/等待确认时再自动收起。
fn should_auto_hide_hud(voice_state: &str, auto_hide_when_idle: bool, busy_or_paused: bool) -> bool {
    voice_state == "idle" && auto_hide_when_idle && !busy_or_paused
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn normalize_voice_state(raw: &str) -> Option<&'static str> {
    let trimmed = raw.trim().to_ascii_lowercase();
    VOICE_STATES
        .iter()
        .copied()
        .find(|candidate| *candidate == trimmed)
}

fn can_switch_input_mode(voice_state: &str) -> bool {
    matches!(voice_state, "listening" | "thinking" | "speaking")
}

/// 待命时也能先用打字开场,连接中/出错时不抢焦点。
fn can_open_typing_mode(voice_state: &str) -> bool {
    voice_state == "idle" || can_switch_input_mode(voice_state)
}

/// 在已有状态上翻转语音/打字模式:待命或语音会话能收发文字回合时允许;
/// 语音会话内进入打字模式一并静音麦克风,待命打字开场不动麦克风(本就没有语音会话)。
fn toggle_typing_mode_in_state(st: &mut HudState) -> Option<bool> {
    if !can_open_typing_mode(&st.voice_state) {
        return None;
    }
    let next = !st.typing_mode;
    st.typing_mode = next;
    st.muted = next && can_switch_input_mode(&st.voice_state);
    if next {
        st.auto_hide_when_idle = false;
    }
    Some(next)
}

const MAX_SCREEN_FOCUS_CHARS: usize = 80;

fn normalize_screen_focus(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.chars().count() <= MAX_SCREEN_FOCUS_CHARS {
        trimmed.to_string()
    } else {
        trimmed.chars().take(MAX_SCREEN_FOCUS_CHARS).collect()
    }
}

/// 持续看屏只允许挂在可收发语音回合的状态上(连接中/出错/空闲一律收起);
/// 例外:用户显式开启的后台看屏(background_watching)允许在 idle 待命态常驻显示,未开麦也要让用户看得见。
/// 开启时记住当前前台窗口标题,关闭或语音结束时清空,避免 HUD 显示过期窗口。
fn apply_screen_watch_state(
    st: &mut HudState,
    voice_state: &str,
    screen_watching: Option<bool>,
    screen_focus_window: Option<&str>,
    background_watching: Option<bool>,
) {
    let background = voice_state == "idle" && background_watching.unwrap_or(false);
    // 后台模式下按服务端真实回执展示是否正在看屏:隐私界面/读不到屏幕时服务端会回 enabled=false,
    // 此时保留 background_watching(常驻提示不消失),但 screen_watching=false(绝不谎称正在看屏)。
    let next = if background {
        screen_watching.unwrap_or(false)
    } else {
        can_switch_input_mode(voice_state) && screen_watching.unwrap_or(false)
    };
    st.screen_watching = next;
    st.background_watching = background;
    if !next {
        st.screen_focus_window.clear();
    } else if let Some(focus) = screen_focus_window {
        st.screen_focus_window = normalize_screen_focus(focus);
    }
}

/// HUD 页面继续读既有 `computer.watching`/`computer.focusWindow` 字段:
/// 真正由语音看屏驱动时把状态叠到现有 computer 快照上,前端不用另写一套显示分支。
fn attach_screen_watch_to_computer(st: &HudState, computer: &mut Value) {
    if !st.screen_watching {
        return;
    }
    if let Some(obj) = computer.as_object_mut() {
        obj.insert("watching".to_string(), json!(true));
        if !st.screen_focus_window.is_empty() {
            obj.insert("focusWindow".to_string(), json!(st.screen_focus_window.clone()));
        }
    }
}

fn clamp_volume(raw: f32) -> f32 {
    if raw.is_finite() {
        raw.clamp(0.0, 1.0)
    } else {
        0.0
    }
}

/// 字幕归一:折叠换行/连续空白,按字符截断到 120 字,避免长回复把 448px 胶囊撑爆或拖慢 IPC。
fn normalize_caption(raw: &str) -> String {
    let collapsed = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed.chars().take(120).collect()
}

/// 记录一轮用户语音转写供 HUD 本地口令拦截:
/// 只在 thinking 阶段写;同一轮重复同步(音量 10Hz)不重复递增,新一轮同句仍会递增;
/// idle 清空转写但保留序号,避免重新进入会话时从 0 开始与 HUD 的 lastSeq 撞车。
fn record_voice_transcript(st: &mut HudState, prev_state: &str, next_state: &str, caption: &str) {
    if next_state == "idle" {
        st.voice_transcript.clear();
        return;
    }
    if next_state != "thinking" || caption.is_empty() {
        return;
    }
    if prev_state != "thinking" || st.voice_transcript != caption {
        st.voice_transcript = caption.to_string();
        st.voice_command_seq = st.voice_command_seq.wrapping_add(1);
    }
}

/// 计算 HUD 的物理坐标/逻辑坐标:按记忆的角落贴顶部居中/左上/右上。
/// 抽成纯函数便于单测负坐标副屏、缩放与过窄显示器边界。
fn hud_position_for_corner(
    mon_x: i32,
    mon_y: i32,
    mon_w: u32,
    mon_h: u32,
    scale: f64,
    win_w: f64,
    win_h: f64,
    top_margin: f64,
    corner: crate::desktop_xiaofang_settings::HudCorner,
) -> (i32, i32, f64, f64) {
    use crate::desktop_xiaofang_settings::HudCorner;
    let scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    let win_w_phys = (win_w * scale).round() as i32;
    let win_h_phys = (win_h * scale).round() as i32;
    let margin_phys = (top_margin * scale).round() as i32;
    let max_gap_x = (mon_w as i32).saturating_sub(win_w_phys).max(0);
    let gap_x = match corner {
        HudCorner::Center => max_gap_x / 2,
        HudCorner::Left => margin_phys.min(max_gap_x),
        HudCorner::Right => (max_gap_x - margin_phys).max(0),
    };
    let gap_y = ((mon_h as i32).saturating_sub(win_h_phys) / 2)
        .max(0)
        .min(margin_phys);
    let px = mon_x.saturating_add(gap_x);
    let py = mon_y.saturating_add(gap_y);
    (px, py, px as f64 / scale, py as f64 / scale)
}

/// 把窗口中心相对显示器中心的位置归类为居中/左角/右角;10% 容差避免居中附近小抖动粘角。
fn classify_hud_corner(win_center_x: i32, mon_center_x: i32, mon_w: i32) -> crate::desktop_xiaofang_settings::HudCorner {
    use crate::desktop_xiaofang_settings::HudCorner;
    let dead_zone = (mon_w / 10).max(24);
    if win_center_x < mon_center_x - dead_zone {
        HudCorner::Left
    } else if win_center_x > mon_center_x + dead_zone {
        HudCorner::Right
    } else {
        HudCorner::Center
    }
}

/// 拖动停稳后的落点:按窗口中心归类到左/中/右锚点,并返回该锚点的顶部留边坐标。
fn hud_snap_target(
    mon_x: i32,
    mon_y: i32,
    mon_w: i32,
    mon_h: i32,
    scale: f64,
    win_x: i32,
    win_w_phys: i32,
) -> (i32, i32, crate::desktop_xiaofang_settings::HudCorner) {
    let mon_center_x = mon_x.saturating_add(mon_w / 2);
    let win_center_x = win_x.saturating_add(win_w_phys / 2);
    let corner = classify_hud_corner(win_center_x, mon_center_x, mon_w);
    let (px, py, _, _) = hud_position_for_corner(
        mon_x,
        mon_y,
        mon_w.max(0) as u32,
        mon_h.max(0) as u32,
        scale,
        HUD_WIDTH,
        HUD_HEIGHT,
        HUD_TOP_MARGIN,
        corner,
    );
    (px, py, corner)
}

fn hud_position_for(
    mon_x: i32,
    mon_y: i32,
    mon_w: u32,
    mon_h: u32,
    scale: f64,
    win_w: f64,
    win_h: f64,
    top_margin: f64,
) -> (i32, i32, f64, f64) {
    hud_position_for_corner(
        mon_x,
        mon_y,
        mon_w,
        mon_h,
        scale,
        win_w,
        win_h,
        top_margin,
        crate::desktop_xiaofang_settings::HudCorner::Center,
    )
}

fn current_snapshot() -> Value {
    let st = match HUD_STATE.lock() {
        Ok(guard) => guard.clone(),
        Err(_) => HudState::default(),
    };
    let speed = crate::desktop_xiaofang_settings::action_speed();
    let settings = crate::desktop_xiaofang_settings::current();
    let shortcut = crate::desktop_xiaofang_settings::effective_hud_shortcut();
    let mut computer = crate::desktop_computer::status_json();
    attach_screen_watch_to_computer(&st, &mut computer);
    json!({
        "ok": true,
        "voiceState": st.voice_state,
        "volume": st.volume,
        "caption": st.caption,
        "muted": st.muted,
        "typingMode": st.typing_mode,
        "backgroundWatching": st.background_watching,
        "voiceTranscript": st.voice_transcript,
        "voiceCommandSeq": st.voice_command_seq,
        "dismissed": st.dismissed,
        "peek": HUD_PEEK_ACTIVE.load(Ordering::SeqCst),
        "actionSpeed": speed.as_str(),
        "actionSpeedLabel": speed.label(),
        "pointerSpeed": settings.pointer_speed.as_str(),
        "pointerSpeedLabel": settings.pointer_speed.label(),
        "hudShortcut": shortcut.clone(),
        "hudModeShortcut": DEFAULT_HUD_MODE_SHORTCUT,
        "settings": {
            "actionSpeed": settings.action_speed.as_str(),
            "actionSpeedLabel": settings.action_speed.label(),
            "pointerSpeed": settings.pointer_speed.as_str(),
            "pointerSpeedLabel": settings.pointer_speed.label(),
            "hudCorner": settings.hud_corner.as_str(),
            "hudShortcut": shortcut,
            "hudModeShortcut": DEFAULT_HUD_MODE_SHORTCUT,
            "customInstructions": settings.custom_instructions,
        },
        "computer": computer,
        "updatedAtMs": now_ms(),
    })
}

fn xiaofang_working() -> bool {
    let status = crate::desktop_computer::status_json();
    status.get("inFlight").and_then(Value::as_bool).unwrap_or(false)
        || status.get("awaiting").and_then(Value::as_bool).unwrap_or(false)
}

/// 顶部标签栏 Xiaofang 启动钮状态快照(visible/working 决定提示与动作)。
fn launcher_snapshot(app: &AppHandle) -> Value {
    let mut snapshot = current_snapshot();
    let peek_active = HUD_PEEK_ACTIVE.load(Ordering::SeqCst);
    // 悬停预览不算"协作条已打开":入口仍按收起态显示,点击继续走 wake 升格为正常协作条并开麦。
    snapshot["visible"] = json!(hud_window_visible(app) && !peek_active);
    snapshot["peeking"] = json!(peek_active);
    snapshot["working"] = json!(xiaofang_working());
    snapshot
}

fn computer_busy_or_paused() -> bool {
    let status = crate::desktop_computer::status_json();
    status.get("active").and_then(Value::as_bool).unwrap_or(false)
        || status.get("stopped").and_then(Value::as_bool).unwrap_or(false)
        || status.get("userTaken").and_then(Value::as_bool).unwrap_or(false)
        || status.get("awaiting").and_then(Value::as_bool).unwrap_or(false)
}

/// 电脑控制是否真的正在执行或处于急停/接管/等待确认。不含动作完成后的 30 秒
/// “已完成”活性窗口(active),用于后台看屏关闭后不等 30 秒、动作一结束就收起 HUD。
fn computer_in_progress_or_paused() -> bool {
    let status = crate::desktop_computer::status_json();
    status.get("inFlight").and_then(Value::as_bool).unwrap_or(false)
        || status.get("stopped").and_then(Value::as_bool).unwrap_or(false)
        || status.get("userTaken").and_then(Value::as_bool).unwrap_or(false)
        || status.get("awaiting").and_then(Value::as_bool).unwrap_or(false)
}

/// HUD 专用 WebView2 profile。
///
/// 立因(真机实测):同一进程里 wry 每次建窗都会调用 CreateCoreWebView2EnvironmentWithOptions,
/// 默认用户数据目录已被主窗占用时,新窗直接失败 0x8007139F("组或资源的状态不是执行请求操作的正确状态")。
/// 主窗与画中画各有独立 profile,这里沿用同一策略给 HUD 单独一份,所有 HUD 窗口共用
/// 同一套 options,不与主窗/画中画抢目录。
const HUD_PROFILE_DIR: &str = "desktop-hud-profile";
pub const STATS_WINDOW_LABEL: &str = "desktop-stats";
const STATS_PROFILE_DIR: &str = "desktop-stats-profile";
/// 桌面操控设置窗口 label(能力文件 `capabilities/desktop-settings.json` 按此授权)。
pub const SETTINGS_WINDOW_LABEL: &str = "desktop-xiaofang-settings";
const SETTINGS_PROFILE_DIR: &str = "desktop-xiaofang-settings-profile";

fn hud_profile_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?.join(HUD_PROFILE_DIR);
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

fn stats_profile_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?.join(STATS_PROFILE_DIR);
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

fn settings_profile_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app
        .path()
        .app_local_data_dir()
        .ok()?
        .join(SETTINGS_PROFILE_DIR);
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

/// 打开(或激活)本地桌面操作统计窗口:只读 `desktop_hud_status().computer.metrics` 与
/// `computer.modelUsage`,不暴露新的远程 IPC 面,平台独占 Windows 桌面端。
fn open_stats_window(app: &AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(STATS_WINDOW_LABEL) {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(());
    }
    let mut builder = WebviewWindowBuilder::new(
        app,
        STATS_WINDOW_LABEL,
        WebviewUrl::App("desktop-stats.html".into()),
    )
    .title("IHUI 桌面操作统计")
    .inner_size(780.0, 760.0)
    .min_inner_size(660.0, 560.0)
    .resizable(true)
    .focused(true)
    .center();
    if let Some(dir) = stats_profile_dir(app) {
        builder = builder.data_directory(dir);
    }
    let win = builder
        .build()
        .map_err(|e| format!("打开桌面操作统计窗口失败: {e}"))?;
    let _ = win.show();
    let _ = win.set_focus();
    Ok(())
}

/// 打开(或激活)本地桌面操控设置窗口:读写速度、HUD 贴角与自定义长期指令。
/// 窗口只走本机能力 `desktop-settings.json`,不开放远程 origin。
fn open_settings_window(app: &AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(SETTINGS_WINDOW_LABEL) {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(());
    }
    let mut builder = WebviewWindowBuilder::new(
        app,
        SETTINGS_WINDOW_LABEL,
        WebviewUrl::App("desktop-settings.html".into()),
    )
    .title("IHUI 桌面操控设置")
    .inner_size(560.0, 720.0)
    .min_inner_size(500.0, 620.0)
    .resizable(true)
    .focused(true)
    .center();
    if let Some(dir) = settings_profile_dir(app) {
        builder = builder.data_directory(dir);
    }
    let win = builder
        .build()
        .map_err(|e| format!("打开桌面操控设置窗口失败: {e}"))?;
    let _ = win.show();
    let _ = win.set_focus();
    Ok(())
}

/// 把 HUD 从截屏/录屏里排除(WDA_EXCLUDEFROMCAPTURE,Win10 2004+)。
#[cfg(target_os = "windows")]
pub(crate) fn exclude_from_capture(win: &tauri::WebviewWindow) -> Result<(), String> {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE,
    };
    let hwnd = win
        .hwnd()
        .map_err(|e| format!("读取 HUD 窗口句柄失败: {e}"))?;
    unsafe { SetWindowDisplayAffinity(HWND(hwnd.0), WDA_EXCLUDEFROMCAPTURE) }
        .map_err(|e| format!("设置 HUD 防截屏属性失败: {e}"))
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn exclude_from_capture(_win: &tauri::WebviewWindow) -> Result<(), String> {
    Ok(())
}

/// 计算协作条正常显示时的完整物理像素矩形(含显示器缩放与用户记忆的左/中/右贴角)。
fn hud_full_bounds(app: &AppHandle) -> Option<HudRect> {
    let monitor = app
        .get_webview_window("main")
        .and_then(|main| main.current_monitor().ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten());
    match monitor {
        Some(monitor) => {
            let raw_scale = monitor.scale_factor();
            let scale = if raw_scale.is_finite() && raw_scale > 0.0 {
                raw_scale
            } else {
                1.0
            };
            let pos = *monitor.position();
            let size = *monitor.size();
            let corner = crate::desktop_xiaofang_settings::hud_corner();
            let (px, py, _, _) = hud_position_for_corner(
                pos.x,
                pos.y,
                size.width,
                size.height,
                scale,
                HUD_WIDTH,
                HUD_HEIGHT,
                HUD_TOP_MARGIN,
                corner,
            );
            Some(HudRect {
                x: px,
                y: py,
                w: (HUD_WIDTH * scale).round() as i32,
                h: (HUD_HEIGHT * scale).round() as i32,
            })
        }
        None => Some(HudRect {
            x: 80,
            y: 24,
            w: HUD_WIDTH.round() as i32,
            h: HUD_HEIGHT.round() as i32,
        }),
    }
}

/// 统一设置协作条窗口位置与尺寸(物理像素):正常唤起恢复完整 580×72,悬停形变时逐帧调用。
#[cfg(target_os = "windows")]
fn set_hud_window_rect(win: &tauri::WebviewWindow, rect: HudRect) -> Result<(), String> {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};
    let hwnd = win
        .hwnd()
        .map_err(|e| format!("读取 HUD 窗口句柄失败: {e}"))?;
    // SAFETY: 句柄来自当前 HUD 窗口,只调整位置和尺寸,不改 Z 序也不激活窗口。
    unsafe {
        let _ = SetWindowPos(
            HWND(hwnd.0),
            None,
            rect.x,
            rect.y,
            rect.w.max(1),
            rect.h.max(1),
            SWP_NOZORDER | SWP_NOACTIVATE,
        );
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn set_hud_window_rect(win: &tauri::WebviewWindow, rect: HudRect) -> Result<(), String> {
    win.set_size(tauri::PhysicalSize::new(
        rect.w.max(1) as u32,
        rect.h.max(1) as u32,
    ))
    .map_err(|e| format!("调整 HUD 窗口尺寸失败: {e}"))?;
    win.set_position(PhysicalPosition::new(rect.x, rect.y))
        .map_err(|e| format!("调整 HUD 窗口位置失败: {e}"))
}

fn place_window_on_monitor(app: &AppHandle, win: &tauri::WebviewWindow) {
    if let Some(rect) = hud_full_bounds(app) {
        // 悬停预览会把窗口缩成 36×36,正常唤起必须同时恢复 580×72 尺寸而不只是挪位置。
        let _ = set_hud_window_rect(win, rect);
    }
}

fn peek_origin_rect() -> Option<HudRect> {
    HUD_PEEK_ORIGIN.lock().ok().and_then(|guard| *guard)
}

fn peek_target_rect() -> Option<HudRect> {
    HUD_PEEK_TARGET.lock().ok().and_then(|guard| *guard)
}

fn set_peek_rects(origin: Option<HudRect>, target: Option<HudRect>) {
    if let Ok(mut guard) = HUD_PEEK_ORIGIN.lock() {
        *guard = origin;
    }
    if let Ok(mut guard) = HUD_PEEK_TARGET.lock() {
        *guard = target;
    }
}

fn next_peek_seq() -> u64 {
    HUD_PEEK_SEQ.fetch_add(1, Ordering::SeqCst) + 1
}

/// 清空悬停预览状态;bump_seq 为真时让正在跑的形变/指针观察线程立即退出。
fn clear_hud_peek_state(bump_seq: bool) {
    HUD_PEEK_ACTIVE.store(false, Ordering::SeqCst);
    HUD_PEEK_ANIMATING.store(false, Ordering::SeqCst);
    HUD_PEEK_HOVER_LEFT.store(false, Ordering::SeqCst);
    HUD_PEEK_INSTANT.store(false, Ordering::SeqCst);
    if bump_seq {
        HUD_PEEK_SEQ.fetch_add(1, Ordering::SeqCst);
    }
    set_peek_rects(None, None);
}

/// 开始悬停预览:只在协作条隐藏、语音空闲、电脑控制未忙/未暂停时进入,避免打断正在进行的对话或自动化。
fn start_hud_peek_preview(app: &AppHandle, origin: HudRect, instant: bool, dark: bool) {
    if HUD_PEEK_ACTIVE.load(Ordering::SeqCst) || hud_window_visible(app) {
        return;
    }
    let state_ready = HUD_STATE
        .lock()
        .map(|st| st.voice_state == "idle" && !st.typing_mode && !st.background_watching)
        .unwrap_or(false);
    if !state_ready || computer_busy_or_paused() {
        return;
    }
    let Some(target) = hud_full_bounds(app) else {
        return;
    };
    let origin = HudRect {
        x: origin.x,
        y: origin.y,
        w: origin.w.clamp(16, 240),
        h: origin.h.clamp(16, 240),
    };
    let seq = next_peek_seq();
    set_peek_rects(Some(origin), Some(target));
    HUD_PEEK_HOVER_LEFT.store(false, Ordering::SeqCst);
    HUD_PEEK_INSTANT.store(instant, Ordering::SeqCst);
    HUD_PEEK_DARK.store(dark, Ordering::SeqCst);
    HUD_PEEK_ANIMATING.store(!instant, Ordering::SeqCst);
    HUD_PEEK_ACTIVE.store(true, Ordering::SeqCst);
    spawn_hud_peek_watcher(app.clone(), seq);
    ensure_hud_window_for_peek(app);
}

/// 网页鼠标离开小方入口:不在强行收起,只标记"已离开";真正是否收起由指针是否已移进 HUD 决定。
fn cancel_hud_peek_from_web(app: &AppHandle) {
    if !HUD_PEEK_ACTIVE.load(Ordering::SeqCst) {
        return;
    }
    HUD_PEEK_HOVER_LEFT.store(true, Ordering::SeqCst);
    let visible = app
        .get_webview_window(HUD_WINDOW_LABEL)
        .and_then(|win| win.is_visible().ok())
        .unwrap_or(false);
    // 窗口还没显示(首次建窗未完成或已隐藏):鼠标已移走就直接取消,别让懒建窗完再突然冒出协作条。
    if !visible && !HUD_PEEK_ANIMATING.load(Ordering::SeqCst) {
        let target = peek_target_rect();
        clear_hud_peek_state(true);
        if let (Some(win), Some(rect)) = (app.get_webview_window(HUD_WINDOW_LABEL), target) {
            let _ = set_hud_window_rect(&win, rect);
            let _ = win.eval("window.__ihuiPeekMorph&&window.__ihuiPeekMorph(false)");
        }
    }
}

/// 悬停预览被点中/被正常唤起:升格为正常协作条,保留窗口在完整目标矩形并清掉过渡表层。
fn settle_hud_peek(app: &AppHandle) -> bool {
    if !HUD_PEEK_ACTIVE.load(Ordering::SeqCst) {
        return false;
    }
    let target = peek_target_rect();
    clear_hud_peek_state(true);
    if let Ok(mut st) = HUD_STATE.lock() {
        st.dismissed = false;
        st.auto_hide_when_idle = false;
        st.hide_on_action_end = false;
    }
    if let Some(win) = app.get_webview_window(HUD_WINDOW_LABEL) {
        if let Some(rect) = target {
            let _ = set_hud_window_rect(&win, rect);
        }
        let _ = win.eval("window.__ihuiPeekMorph&&window.__ihuiPeekMorph(false)");
    }
    true
}

/// 把已存在的协作条窗口放到悬停起点,先显示再逐帧展开到真实目标矩形;instant 时直接落到目标。
fn begin_hud_peek_on_window(app: &AppHandle, win: &tauri::WebviewWindow) {
    let Some(origin) = peek_origin_rect() else {
        clear_hud_peek_state(true);
        return;
    };
    let Some(target) = peek_target_rect() else {
        clear_hud_peek_state(true);
        return;
    };
    let seq = HUD_PEEK_SEQ.load(Ordering::SeqCst);
    let instant = HUD_PEEK_INSTANT.load(Ordering::SeqCst);
    // 鼠标在懒建窗期间已离开入口、也不在目标区域:直接放弃显示,别把过期的悬停补出来。
    if HUD_PEEK_HOVER_LEFT.load(Ordering::SeqCst)
        && !cursor_inside_rect(origin)
        && !cursor_inside_rect(target)
    {
        clear_hud_peek_state(true);
        return;
    }
    // 隐藏态先缩到方块起点,再显示;避免先以 580×72 闪一帧再缩回去。
    let _ = set_hud_window_rect(win, origin);
    let peek_theme = if HUD_PEEK_DARK.load(Ordering::SeqCst) {
        "dark"
    } else {
        "light"
    };
    // 动画路径:窗口尺寸事件可能晚于 eval 到达,先强制按起点(进度 0)画过渡表层;
    // instant 也先按起点上色,避免深色主题展开前闪一下页面默认的浅色表层。
    let morph_script = format!(
        "window.__ihuiPeekMorph&&window.__ihuiPeekMorph(true,true,'{peek_theme}')"
    );
    let _ = win.eval(morph_script);
    let _ = crate::browser_pip_window::apply_pip_window_styles(win);
    let _ = crate::browser_pip_window::show_pip_window_without_activating(win);
    if instant {
        let _ = set_hud_window_rect(win, target);
        let _ = win.eval("window.__ihuiPeekMorph&&window.__ihuiPeekMorph(true)");
        HUD_PEEK_ANIMATING.store(false, Ordering::SeqCst);
        return;
    }
    HUD_PEEK_ANIMATING.store(true, Ordering::SeqCst);
    spawn_hud_peek_motion(app.clone(), origin, target, None, seq, true);
}

fn hide_hud_window_native(win: &tauri::WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_HIDE};
        if let Ok(hwnd) = win.hwnd() {
            // SAFETY: 句柄来自当前 HUD 窗口,只在自身句柄上隐藏窗口。
            unsafe {
                let _ = ShowWindow(HWND(hwnd.0), SW_HIDE);
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = win.hide();
    }
}

/// 协作条窗口形变线程:约 60fps 改窗口位置和尺寸,由 HUD 页面 resize 事件同步驱动过渡表层。
/// expand=false 时到终点后隐藏窗口、还原完整目标 bounds、清掉过渡表层并退出预览态。
fn spawn_hud_peek_motion(
    app: AppHandle,
    from: HudRect,
    to: HudRect,
    hidden_restore: Option<HudRect>,
    seq: u64,
    expanding: bool,
) {
    let spawned = std::thread::Builder::new()
        .name("ihui-hud-peek-motion".into())
        .spawn(move || {
            let duration_ms = if expanding {
                HUD_PEEK_EXPAND_MS
            } else {
                HUD_PEEK_COLLAPSE_MS
            };
            let started = Instant::now();
            loop {
                if seq != HUD_PEEK_SEQ.load(Ordering::SeqCst)
                    || !HUD_PEEK_ACTIVE.load(Ordering::SeqCst)
                {
                    return;
                }
                let Some(win) = app.get_webview_window(HUD_WINDOW_LABEL) else {
                    if expanding {
                        clear_hud_peek_state(true);
                    }
                    return;
                };
                let elapsed_ms = started.elapsed().as_millis() as u64;
                let progress = (elapsed_ms as f64 / duration_ms as f64).clamp(0.0, 1.0);
                let eased = if expanding {
                    ease_out_cubic(progress)
                } else {
                    ease_in_out_cubic(progress)
                };
                let rect = if progress >= 1.0 {
                    to
                } else {
                    interpolate_hud_rect(from, to, eased)
                };
                let _ = set_hud_window_rect(&win, rect);
                if progress >= 1.0 {
                    if expanding {
                        if HUD_PEEK_ACTIVE.load(Ordering::SeqCst)
                            && seq == HUD_PEEK_SEQ.load(Ordering::SeqCst)
                        {
                            // 展开到底再按真实窗口尺寸校准一次终态,不依赖最后一次 resize 事件是否送达。
                            let _ = win.eval("window.__ihuiPeekMorph&&window.__ihuiPeekMorph(true)");
                            HUD_PEEK_ANIMATING.store(false, Ordering::SeqCst);
                        }
                    } else {
                        hide_hud_window_native(&win);
                        if let Some(restore) = hidden_restore {
                            let _ = set_hud_window_rect(&win, restore);
                        }
                        let _ = win.eval("window.__ihuiPeekMorph&&window.__ihuiPeekMorph(false)");
                        clear_hud_peek_state(true);
                    }
                    return;
                }
                std::thread::sleep(Duration::from_millis(HUD_PEEK_FRAME_MS));
            }
        });
    if spawned.is_err() {
        log::warn!("[desktop-hud] 启动悬停形变线程失败");
        if expanding {
            HUD_PEEK_ANIMATING.store(false, Ordering::SeqCst);
        } else {
            clear_hud_peek_state(true);
        }
    }
}

/// 鼠标已离开且不在 HUD 上:从完整目标矩形收回到小方入口方块位置,结束后隐藏。
fn start_hud_peek_collapse(app: &AppHandle, seq: u64) -> bool {
    if seq != HUD_PEEK_SEQ.load(Ordering::SeqCst) || !HUD_PEEK_ACTIVE.load(Ordering::SeqCst) {
        return true;
    }
    if HUD_PEEK_ANIMATING.swap(true, Ordering::SeqCst) {
        return false;
    }
    let Some(target) = peek_target_rect() else {
        clear_hud_peek_state(true);
        return true;
    };
    let origin = peek_origin_rect().unwrap_or(target);
    let collapse_seq = next_peek_seq();
    HUD_PEEK_ANIMATING.store(true, Ordering::SeqCst);
    spawn_hud_peek_motion(
        app.clone(),
        target,
        origin,
        Some(target),
        collapse_seq,
        false,
    );
    true
}

#[cfg(target_os = "windows")]
fn cursor_inside_rect(rect: HudRect) -> bool {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
    let mut point = POINT::default();
    // SAFETY: GetCursorPos 只写调用方提供的栈上 POINT。
    if unsafe { GetCursorPos(&mut point) }.is_err() {
        return false;
    }
    point.x >= rect.x
        && point.x < rect.x.saturating_add(rect.w)
        && point.y >= rect.y
        && point.y < rect.y.saturating_add(rect.h)
}

#[cfg(not(target_os = "windows"))]
fn cursor_inside_rect(_rect: HudRect) -> bool {
    false
}

/// 悬停预览指针观察线程:展开/收起动画期间不插手;稳定后光标移进 HUD 就一直保留,
/// 光标在 HUD 外且网页确认已离开入口超过 140ms 就自动收回到小方入口。
fn spawn_hud_peek_watcher(app: AppHandle, seq: u64) {
    let spawned = std::thread::Builder::new()
        .name("ihui-hud-peek-watch".into())
        .spawn(move || {
            let mut outside_since: Option<Instant> = None;
            loop {
                std::thread::sleep(Duration::from_millis(70));
                if seq != HUD_PEEK_SEQ.load(Ordering::SeqCst)
                    || !HUD_PEEK_ACTIVE.load(Ordering::SeqCst)
                {
                    return;
                }
                if HUD_PEEK_ANIMATING.load(Ordering::SeqCst) {
                    outside_since = None;
                    continue;
                }
                let Some(target) = peek_target_rect() else {
                    continue;
                };
                // 光标还停在顶栏小方入口上、或已经移进展开后的协作条区域,都算仍在悬停;
                // 悬停窗口刚出现在按钮位置时会接管命中测试,网页 pointerleave 先到,
                // 所以不能只看网页标记,必须用真实指针位置兜住"还没离开入口"的情况。
                let origin = peek_origin_rect().unwrap_or(target);
                let visible = app
                    .get_webview_window(HUD_WINDOW_LABEL)
                    .and_then(|win| win.is_visible().ok())
                    .unwrap_or(false);
                if !visible {
                    outside_since = None;
                    continue;
                }
                // 以真实指针几何为准:还在入口方块或协作条区域内就保持;两者都离开才计时收起。
                // 这样即使网页 pointerleave 与预览启动 IPC 竞态、标记没来得及置上,也不会把预览永久卡在桌面。
                if cursor_inside_rect(target) || cursor_inside_rect(origin) {
                    outside_since = None;
                    continue;
                }
                let since = *outside_since.get_or_insert_with(Instant::now);
                if since.elapsed() >= Duration::from_millis(HUD_PEEK_OUTSIDE_GRACE_MS) {
                    if start_hud_peek_collapse(&app, seq) {
                        return;
                    }
                }
            }
        });
    if spawned.is_err() {
        log::warn!("[desktop-hud] 启动悬停指针观察线程失败");
    }
}

fn show_existing_hud(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(HUD_WINDOW_LABEL) {
        // 先摆好完整 580×72 再做显示样式,避免上一轮悬停收起的 36×36 尺寸残留。
        place_window_on_monitor(app, &win);
        let _ = crate::browser_pip_window::apply_pip_window_styles(&win);
        let _ = crate::browser_pip_window::show_pip_window_without_activating(&win);
    }
}

/// 后台半秒巡检:处理「语音结束了但当时电脑还在操作,后来操作活跃窗口也结束了」的 HUD 收尾。
/// 只走线程一次、不加独立 Tauri 命令/定时器服务;不满足条件时静默空转。
fn ensure_hud_idle_reaper(app: &AppHandle) {
    if HUD_IDLE_REAPER_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    let spawned = std::thread::Builder::new()
        .name("ihui-hud-idle-hide".to_string())
        .spawn(move || loop {
            std::thread::sleep(Duration::from_millis(500));
            let pending = match HUD_STATE.lock() {
                Ok(st) => {
                    st.voice_state == "idle"
                        && st.auto_hide_when_idle
                        && !st.typing_mode
                        && !st.background_watching
                }
                Err(_) => false,
            };
            if !pending {
                continue;
            }
            // 关闭后台看屏时动作仍在执行:动作一结束就收起,不等 30 秒活性窗口。
            let hide_on_action_end = match HUD_STATE.lock() {
                Ok(st) => st.hide_on_action_end,
                Err(_) => false,
            };
            let really_busy = computer_in_progress_or_paused();
            if really_busy || (!hide_on_action_end && computer_busy_or_paused()) {
                continue;
            }
            let should_hide = match HUD_STATE.lock() {
                Ok(mut st) => {
                    let hide = !st.typing_mode
                        && !st.background_watching
                        && should_auto_hide_hud(&st.voice_state, st.auto_hide_when_idle, false);
                    if hide {
                        st.auto_hide_when_idle = false;
                        st.hide_on_action_end = false;
                    }
                    hide
                }
                Err(_) => false,
            };
            if should_hide {
                hide_hud_window(&app);
            }
        });
    if spawned.is_err() {
        HUD_IDLE_REAPER_STARTED.store(false, Ordering::SeqCst);
    }
}

/// 确保 HUD 窗口存在并显示(不抢焦点)。每次语音活跃态进入时调用。
/// 若当前还处于悬停预览态,先把它升格成正常协作条,不让两种显示态互相打架。
fn ensure_hud_window(app: &AppHandle) {
    let _ = settle_hud_peek(app);
    ensure_hud_window_inner(app, false);
}

/// 确保原生协作条窗口存在并把它按悬停起点展开(网页悬停唤出真实 HUD 的入口)。
fn ensure_hud_window_for_peek(app: &AppHandle) {
    ensure_hud_window_inner(app, true);
}

fn ensure_hud_window_inner(app: &AppHandle, for_peek: bool) {
    ensure_hud_idle_reaper(app);
    if let Some(existing) = app.get_webview_window(HUD_WINDOW_LABEL) {
        if for_peek {
            let peek_wanted = HUD_PEEK_ACTIVE.load(Ordering::SeqCst)
                && peek_origin_rect().is_some()
                && peek_target_rect().is_some();
            if peek_wanted {
                begin_hud_peek_on_window(app, &existing);
            }
            return;
        }
        show_existing_hud(app);
        return;
    }
    if HUD_CREATING.swap(true, Ordering::SeqCst) {
        if !for_peek {
            HUD_SHOW_AFTER_BUILD.store(true, Ordering::SeqCst);
        }
        return;
    }
    HUD_SHOW_AFTER_BUILD.store(false, Ordering::SeqCst);
    let build_app = app.clone();
    // WebView2 必须在 UI 线程建窗。关键：本函数会被同步命令 `desktop_hud_voice_update`
    // 在 UI 线程上直接调用，此时 `run_on_main_thread` 会内联执行闭包，`builder.build()` 的
    // WebView2 初始化等不到主事件循环（日志停在建窗前、HUD 停在 about:blank、页面 IPC
    // 永久 await，麦克风与 WebSocket 都没发起）。先切到后台线程再投递主线程，与已验证
    // 可用的 HUD 演示线程路径一致，让当前命令立刻返回、主事件循环继续转。
    let spawned = std::thread::Builder::new()
        .name("ihui-hud-create".into())
        .spawn(move || {
            let main_app = build_app.clone();
            let queued = build_app.run_on_main_thread(move || {
        let build_app = main_app;
        if let Some(existing) = build_app.get_webview_window(HUD_WINDOW_LABEL) {
            HUD_CREATING.store(false, Ordering::SeqCst);
            if for_peek {
                let peek_wanted = HUD_PEEK_ACTIVE.load(Ordering::SeqCst)
                    && peek_origin_rect().is_some()
                    && peek_target_rect().is_some();
                if peek_wanted {
                    begin_hud_peek_on_window(&build_app, &existing);
                }
            } else {
                show_existing_hud(&build_app);
            }
            return;
        }
        #[cfg(target_os = "windows")]
        let previous_foreground =
            unsafe { windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow() };

        let mut builder = WebviewWindowBuilder::new(
            &build_app,
            HUD_WINDOW_LABEL,
            WebviewUrl::App("desktop-hud.html".into()),
        )
        .title("IHUI 协作条")
        .inner_size(HUD_WIDTH, HUD_HEIGHT)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .visible(false);

        if let Some(dir) = hud_profile_dir(&build_app) {
            builder = builder.data_directory(dir);
        } else {
            log::warn!("[desktop-hud] 取 HUD profile 目录失败,回退默认目录");
        }

        // 仅测试/取证:设置 IHUI_HUD_DEBUG_PORT 时给 HUD 单独开 CDP 口,生产不设即无行为。
        if let Ok(port) = std::env::var("IHUI_HUD_DEBUG_PORT") {
            if !port.is_empty() && port.chars().all(|c| c.is_ascii_digit()) {
                builder = builder.additional_browser_args(&format!(
                    "--remote-debugging-port={port}"
                ));
            }
        }

        match builder.build() {
            Ok(win) => {
                let peek_wanted = HUD_PEEK_ACTIVE.load(Ordering::SeqCst)
                    && peek_origin_rect().is_some()
                    && peek_target_rect().is_some();
                let show_after_build = HUD_SHOW_AFTER_BUILD.swap(false, Ordering::SeqCst);
                install_hud_snap_on_move(&build_app, &win);
                if let Err(error) = exclude_from_capture(&win) {
                    log::warn!("[desktop-hud] {error}");
                }
                if peek_wanted {
                    begin_hud_peek_on_window(&build_app, &win);
                } else if !for_peek || show_after_build {
                    // 隐藏态先摆到目标位置再显示,避免建窗后先在默认位置闪一帧再跳过去。
                    place_window_on_monitor(&build_app, &win);
                    let _ = crate::browser_pip_window::apply_pip_window_styles(&win);
                    let _ = crate::browser_pip_window::show_pip_window_without_activating(&win);
                }
                // for_peek 且悬停已取消、也没有正常唤起请求:保持隐藏窗口,等下一次唤起再显示。
                #[cfg(target_os = "windows")]
                if !previous_foreground.0.is_null() {
                    // SAFETY: 句柄来自建窗前的前台窗口,只做一次前台还原。
                    unsafe {
                        let _ = windows::Win32::UI::WindowsAndMessaging::SetForegroundWindow(
                            previous_foreground,
                        );
                    }
                }
                log::info!("[desktop-hud] 协作条窗口已创建");
                HUD_CREATING.store(false, Ordering::SeqCst);
            }
            Err(error) => {
                log::error!("[desktop-hud] 创建协作条窗口失败: {error}");
                HUD_CREATING.store(false, Ordering::SeqCst);
                HUD_SHOW_AFTER_BUILD.store(false, Ordering::SeqCst);
                if HUD_PEEK_ACTIVE.load(Ordering::SeqCst) {
                    clear_hud_peek_state(true);
                }
            }
        }
            });
            if queued.is_err() {
                HUD_CREATING.store(false, Ordering::SeqCst);
                HUD_SHOW_AFTER_BUILD.store(false, Ordering::SeqCst);
                if HUD_PEEK_ACTIVE.load(Ordering::SeqCst) {
                    clear_hud_peek_state(true);
                }
            }
        });
    if spawned.is_err() {
        HUD_CREATING.store(false, Ordering::SeqCst);
        HUD_SHOW_AFTER_BUILD.store(false, Ordering::SeqCst);
        if HUD_PEEK_ACTIVE.load(Ordering::SeqCst) {
            clear_hud_peek_state(true);
        }
    }
}

/// 收起前记住 HUD 所在角落:拖到左半边记左、右半边记右、居中附近记居中;
/// 下次唤起按记忆贴到该角,避免每次语音活跃都被重置回顶部正中。
#[cfg(target_os = "windows")]
fn remember_hud_corner(app: &AppHandle, win: &tauri::WebviewWindow) {
    if !win.is_visible().unwrap_or(false) {
        return;
    }
    let Ok(pos) = win.outer_position() else {
        return;
    };
    let Ok(win_size) = win.outer_size() else {
        return;
    };
    let monitor = win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| app.primary_monitor().ok().flatten());
    let Some(monitor) = monitor else {
        return;
    };
    let mon_pos = *monitor.position();
    let mon_size = *monitor.size();
    let mon_w = mon_size.width as i32;
    if mon_w <= 0 {
        return;
    }
    let win_center_x = pos.x.saturating_add((win_size.width as i32) / 2);
    let mon_center_x = mon_pos.x.saturating_add(mon_w / 2);
    let corner = classify_hud_corner(win_center_x, mon_center_x, mon_w);
    if crate::desktop_xiaofang_settings::hud_corner() == corner {
        return;
    }
    if let Err(error) = crate::desktop_xiaofang_settings::set_hud_corner(corner.as_str()) {
        log::warn!("[desktop-hud] 保存贴角位置失败: {error}");
    }
}

#[cfg(not(target_os = "windows"))]
fn remember_hud_corner(_app: &AppHandle, _win: &tauri::WebviewWindow) {}

/// 拖动停稳后把 HUD 吸附到最近的顶部锚点(左/中/右),同时记住新角落。
/// 已在目标位置 ±1px 内时不重复 `set_position`,避免程序性移动再触发 Moved 造成循环。
fn snap_hud_to_nearest_corner(
    app: &AppHandle,
    win: &tauri::WebviewWindow,
) -> Result<(), String> {
    // 悬停形变期间窗口位置/尺寸本来就该在变,吸附逻辑必须让路,否则会抢位置。
    if HUD_PEEK_ACTIVE.load(Ordering::SeqCst) || HUD_PEEK_ANIMATING.load(Ordering::SeqCst) {
        return Ok(());
    }
    if !win.is_visible().unwrap_or(false) {
        return Ok(());
    }
    let pos = win.outer_position().map_err(|e| format!("读取 HUD 位置失败: {e}"))?;
    let size = win.outer_size().map_err(|e| format!("读取 HUD 尺寸失败: {e}"))?;
    let monitor = win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| app.primary_monitor().ok().flatten())
        .ok_or_else(|| "读取 HUD 所在显示器失败".to_string())?;
    let mon_pos = *monitor.position();
    let mon_size = *monitor.size();
    if mon_size.width == 0 || mon_size.height == 0 {
        return Ok(());
    }
    let (px, py, corner) = hud_snap_target(
        mon_pos.x,
        mon_pos.y,
        mon_size.width as i32,
        mon_size.height as i32,
        monitor.scale_factor(),
        pos.x,
        size.width as i32,
    );
    if crate::desktop_xiaofang_settings::hud_corner() != corner {
        crate::desktop_xiaofang_settings::set_hud_corner(corner.as_str())?;
    }
    if (pos.x - px).abs() > 1 || (pos.y - py).abs() > 1 {
        win.set_position(PhysicalPosition::new(px, py))
            .map_err(|e| format!("吸附 HUD 到顶部角落失败: {e}"))?;
    }
    Ok(())
}

/// 单后台线程等待拖动停稳:每次 Moved 只递增序号,连续 180ms 无新位置才吸附一次。
fn ensure_hud_snap_worker(app: &AppHandle) {
    if HUD_SNAP_WORKER_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    let spawned = std::thread::Builder::new()
        .name("ihui-hud-snap".into())
        .spawn(move || {
            let mut last_seq = 0u64;
            let mut snapped_seq = 0u64;
            let mut stable_since = Instant::now();
            loop {
                std::thread::sleep(Duration::from_millis(40));
                let seq = HUD_MOVE_SEQ.load(Ordering::SeqCst);
                if seq == 0 || seq == snapped_seq {
                    continue;
                }
                if seq != last_seq {
                    last_seq = seq;
                    stable_since = Instant::now();
                    continue;
                }
                if stable_since.elapsed() < Duration::from_millis(180) {
                    continue;
                }
                snapped_seq = seq;
                let app_on_main = app.clone();
                let _ = app.run_on_main_thread(move || {
                    if let Some(win) = app_on_main.get_webview_window(HUD_WINDOW_LABEL) {
                        if let Err(error) = snap_hud_to_nearest_corner(&app_on_main, &win) {
                            log::warn!("[desktop-hud] {error}");
                        }
                    }
                });
            }
        });
    if spawned.is_err() {
        HUD_SNAP_WORKER_STARTED.store(false, Ordering::SeqCst);
        log::warn!("[desktop-hud] 启动拖动吸附观察线程失败");
    }
}

fn install_hud_snap_on_move(app: &AppHandle, win: &tauri::WebviewWindow) {
    let app = app.clone();
    win.on_window_event(move |event| {
        if matches!(event, tauri::WindowEvent::Moved(_)) {
            if HUD_PEEK_ACTIVE.load(Ordering::SeqCst) || HUD_PEEK_ANIMATING.load(Ordering::SeqCst) {
                return;
            }
            HUD_MOVE_SEQ.fetch_add(1, Ordering::SeqCst);
            ensure_hud_snap_worker(&app);
        }
    });
}

fn hide_hud_window(app: &AppHandle) {
    if let Ok(mut st) = HUD_STATE.lock() {
        st.hide_on_action_end = false;
    }
    let was_peek = HUD_PEEK_ACTIVE.load(Ordering::SeqCst);
    let peek_restore = if was_peek { peek_target_rect() } else { None };
    if was_peek {
        clear_hud_peek_state(true);
    }
    let app = app.clone();
    // 同步命令在 UI 线程执行,直接在这里调 `win.hide()` / 读显示器会阻塞主事件循环
    // (实测点“结束对话”触发 desktop_hud_voice_close 后主进程 Responding=false、全部 IPC 卡死)。
    // 与建窗一致:切到后台线程执行,绕开主线程阻塞;Windows 直接对 HUD 句柄调 Win32
    // ShowWindow(SW_HIDE)(跨线程已实测生效,不依赖 Tauri 主线程事件队列)。
    let spawned = std::thread::Builder::new()
        .name("ihui-hud-hide".into())
        .spawn(move || {
            if let Some(win) = app.get_webview_window(HUD_WINDOW_LABEL) {
                // 悬停预览不是用户拖到角落的协作条,别把临时起点位置记成贴角偏好。
                if !was_peek {
                    remember_hud_corner(&app, &win);
                }
                hide_hud_window_native(&win);
                if let Some(rect) = peek_restore {
                    // 隐藏态还原完整目标尺寸,下一次正常唤起不会卡在悬停时的 36×36。
                    let _ = set_hud_window_rect(&win, rect);
                }
                if was_peek {
                    let _ = win.eval("window.__ihuiPeekMorph&&window.__ihuiPeekMorph(false)");
                }
            }
        });
    if let Err(error) = spawned {
        log::warn!("[desktop-hud] 派发隐藏线程失败: {error}");
    }
}

fn mark_dismissed() {
    if let Ok(mut st) = HUD_STATE.lock() {
        st.dismissed = true;
        st.auto_hide_when_idle = false;
        st.hide_on_action_end = false;
    }
}

fn emit_hud_mute_state(app: &AppHandle, muted: bool) {
    let _ = app.emit_to(
        "main",
        "desktop-hud-toggle-mute",
        json!({ "muted": muted }),
    );
}

#[cfg(target_os = "windows")]
fn capture_foreign_foreground(app: &AppHandle) -> isize {
    use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    let foreground = unsafe { GetForegroundWindow() };
    if foreground.0.is_null() {
        return 0;
    }
    if let Some(win) = app.get_webview_window(HUD_WINDOW_LABEL) {
        if let Ok(hwnd) = win.hwnd() {
            if hwnd.0 == foreground.0 {
                return 0;
            }
        }
    }
    foreground.0 as isize
}

#[cfg(not(target_os = "windows"))]
fn capture_foreign_foreground(_app: &AppHandle) -> isize {
    0
}

#[cfg(target_os = "windows")]
fn restore_foreground(raw: isize) {
    if raw == 0 {
        return;
    }
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::SetForegroundWindow;
    unsafe {
        let _ = SetForegroundWindow(HWND(raw as *mut core::ffi::c_void));
    }
}

#[cfg(not(target_os = "windows"))]
fn restore_foreground(_raw: isize) {}

fn focus_hud_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(HUD_WINDOW_LABEL) {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

/// 切换语音/打字模式(待命打字开场或语音会话内切换都允许)。
/// 进入打字模式:记住当前前台窗口、语音活跃时静音麦克风、把焦点交给 HUD 文字框;
/// 切回语音或收起:取消静音、把焦点还给进入前的前台窗口,草稿保留在 HUD 输入框里不丢。
fn set_hud_typing_mode(app: &AppHandle, on: bool) {
    if on {
        let foreground = capture_foreign_foreground(app);
        let (changed, voice_active) = match HUD_STATE.lock() {
            Ok(mut st) => {
                if !can_open_typing_mode(&st.voice_state) || st.typing_mode {
                    (false, false)
                } else {
                    let voice_active = can_switch_input_mode(&st.voice_state);
                    st.typing_mode = true;
                    st.muted = voice_active;
                    st.typing_prev_foreground = foreground;
                    st.auto_hide_when_idle = false;
                    (true, voice_active)
                }
            }
            Err(_) => (false, false),
        };
        if !changed {
            return;
        }
        if voice_active {
            emit_hud_mute_state(app, true);
        }
        focus_hud_window(app);
        return;
    }
    let (previous_foreground, was_muted) = match HUD_STATE.lock() {
        Ok(mut st) => {
            let was_muted = st.muted;
            let previous = st.typing_prev_foreground;
            st.typing_mode = false;
            st.muted = false;
            st.typing_prev_foreground = 0;
            (previous, was_muted)
        }
        Err(_) => return,
    };
    if previous_foreground != 0 {
        restore_foreground(previous_foreground);
    }
    if was_muted {
        emit_hud_mute_state(app, false);
    }
}

fn exit_hud_typing_mode_if_active(app: &AppHandle) {
    let active = HUD_STATE
        .lock()
        .map(|st| st.typing_mode)
        .unwrap_or(false);
    if active {
        set_hud_typing_mode(app, false);
    }
}

/// 全局快捷键切换语音/打字模式(Windows 等价 Mac 的 Cmd+D):
/// HUD 可见且待命或语音会话可收发文字回合时生效;待命时直接打开打字开场,不抢隐藏窗口的焦点。
pub fn toggle_hud_input_mode_from_shortcut(app: &AppHandle) {
    let visible = app
        .get_webview_window(HUD_WINDOW_LABEL)
        .map(|win| win.is_visible().unwrap_or(false))
        .unwrap_or(false);
    if !visible {
        return;
    }
    let next = match HUD_STATE.lock() {
        Ok(st) => {
            if !can_open_typing_mode(&st.voice_state) {
                return;
            }
            !st.typing_mode
        }
        Err(_) => return,
    };
    set_hud_typing_mode(app, next);
}

fn hud_window_visible(app: &AppHandle) -> bool {
    app.get_webview_window(HUD_WINDOW_LABEL)
        .and_then(|win| win.is_visible().ok())
        .unwrap_or(false)
}

/// 只弹出/唤起协作条输入器,不自动开麦。侧栏启动钮与全局快捷键都走这里,
/// 真正开始语音由协作条里的麦克风按钮触发 `show_hud_and_wake_voice`。
fn show_hud_composer(app: &AppHandle) {
    if let Ok(mut st) = HUD_STATE.lock() {
        st.dismissed = false;
        st.auto_hide_when_idle = false;
    }
    ensure_hud_window(app);
}

/// 弹出协作条并通知主窗口唤醒实时语音(不抢焦点)。
/// HUD 是独立窗口,不直接连语音服务;主窗口收到 `desktop-hud-voice-wake` 后打开
/// 既有实时语音胶囊并自动开始,语音协议与状态机仍只有主窗口那一份。
fn show_hud_and_wake_voice(app: &AppHandle) -> Result<(), String> {
    show_hud_composer(app);
    let Some(main) = app.get_webview_window("main") else {
        return Err("主窗口不可用".to_string());
    };
    main.emit("desktop-hud-voice-wake", json!({}))
        .map_err(|err| format!("没送到主窗口: {err}"))
}

/// 全局快捷键切换协作条:可见就收起,不可见就只打开协作条输入器。
/// 收起走 dismissed 语义,避免后台巡检在语音仍活跃时把窗口立刻弹回来。
pub fn toggle_hud_from_shortcut(app: &AppHandle) {
    if hud_window_visible(app) {
        exit_hud_typing_mode_if_active(app);
        mark_dismissed();
        hide_hud_window(app);
        return;
    }
    show_hud_composer(app);
}

fn ensure_not_reserved_mode_shortcut(normalized: &str) -> Result<(), String> {
    if normalized.eq_ignore_ascii_case(DEFAULT_HUD_MODE_SHORTCUT) {
        return Err(format!(
            "快捷键 {normalized} 已用于切换语音/打字，请换一个"
        ));
    }
    Ok(())
}

fn register_hud_shortcut_binding(app: &AppHandle, shortcut: &str) -> Result<(), String> {
    app.global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                toggle_hud_from_shortcut(app);
            }
        })
        .map_err(|error| format!("快捷键 {shortcut} 注册失败（可能已被系统或其它应用占用）: {error}"))
}

/// 启动时注册语音/打字切换快捷键(Windows 等价 Mac 的 Cmd+D);固定组合键,不占改键存储。
pub fn install_hud_mode_shortcut(app: &AppHandle, shortcut: &str) -> Result<String, String> {
    let normalized = crate::desktop_xiaofang_settings::normalize_hud_shortcut(shortcut)?;
    app.global_shortcut()
        .on_shortcut(normalized.as_str(), |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                toggle_hud_input_mode_from_shortcut(app);
            }
        })
        .map_err(|error| {
            format!("切换语音/打字快捷键 {normalized} 注册失败（可能已被系统或其它应用占用）: {error}")
        })?;
    Ok(normalized)
}

/// 启动时注册已配置/默认的协作条快捷键,并记住当前注册值供后续改键注销。
pub fn install_initial_hud_shortcut(app: &AppHandle, shortcut: &str) -> Result<String, String> {
    let normalized = crate::desktop_xiaofang_settings::normalize_hud_shortcut(shortcut)?;
    ensure_not_reserved_mode_shortcut(&normalized)?;
    register_hud_shortcut_binding(app, &normalized)?;
    if let Ok(mut guard) = HUD_SHORTCUT.lock() {
        *guard = Some(normalized.clone());
    }
    Ok(normalized)
}

/// 设置页改键:先注册新键成功再注销旧键,失败保留旧键;持久化失败则撤回新键并尝试恢复旧键。
pub fn apply_hud_shortcut(app: &AppHandle, raw: &str) -> Result<String, String> {
    let normalized = crate::desktop_xiaofang_settings::normalize_hud_shortcut(raw)?;
    ensure_not_reserved_mode_shortcut(&normalized)?;
    let previous = HUD_SHORTCUT.lock().ok().and_then(|guard| guard.clone());
    if previous.as_deref() == Some(normalized.as_str()) {
        crate::desktop_xiaofang_settings::set_hud_shortcut(&normalized)?;
        return Ok(normalized);
    }
    register_hud_shortcut_binding(app, &normalized)?;
    if let Err(error) = crate::desktop_xiaofang_settings::set_hud_shortcut(&normalized) {
        let _ = app.global_shortcut().unregister(normalized.as_str());
        if let Some(prev) = previous.as_deref() {
            let _ = register_hud_shortcut_binding(app, prev);
        }
        return Err(error);
    }
    if let Some(prev) = previous.as_deref() {
        let _ = app.global_shortcut().unregister(prev);
    }
    if let Ok(mut guard) = HUD_SHORTCUT.lock() {
        *guard = Some(normalized.clone());
    }
    Ok(normalized)
}

/// 电脑操作从文本对话等非语音入口触发时,也把协作条弹出来(不抢焦点)。
/// 语音空闲时挂上自动收起标记,操作活跃窗口结束后由统一巡检隐藏。
fn mark_computer_activity(st: &mut HudState) -> bool {
    if st.voice_state == "idle" {
        st.dismissed = false;
        // 待命打字开场时别挂自动收起标记,否则电脑操作刚结束就会把用户正在打字的输入框藏掉;
        // 显式后台看屏是常驻提示,桌面动作完成后也必须继续显示,不能排自动收起。
        st.auto_hide_when_idle = !st.typing_mode && !st.background_watching;
        if st.background_watching {
            st.hide_on_action_end = false;
        }
    }
    !st.dismissed
}

pub(crate) fn notify_computer_activity(app: &AppHandle) {
    let should_show = match HUD_STATE.lock() {
        Ok(mut st) => mark_computer_activity(&mut st),
        Err(_) => true,
    };
    if should_show {
        ensure_hud_window(app);
    }
}

/// 供 Web 实时语音 hook 同步状态与音量(10Hz)。
/// 首次进入活跃态会自动显示 HUD;idle 且电脑控制也不活跃时自动收起。
#[tauri::command]
pub fn desktop_hud_voice_update(
    app: AppHandle,
    state: String,
    volume: f32,
    caption: Option<String>,
    screen_watching: Option<bool>,
    screen_focus_window: Option<String>,
    background_watching: Option<bool>,
) -> Result<Value, String> {
    let normalized = normalize_voice_state(&state)
        .ok_or_else(|| format!("不支持的语音状态: {state}"))?;
    let volume = clamp_volume(volume);
    let caption = caption.map(|c| normalize_caption(&c)).unwrap_or_default();
    let background = normalized == "idle" && background_watching.unwrap_or(false);
    let (should_show, should_hide, should_unmute) = {
        let mut st = HUD_STATE
            .lock()
            .map_err(|_| "HUD 状态锁异常".to_string())?;
        let prev_state = st.voice_state.clone();
        let was_inactive = prev_state == "idle";
        let was_background = st.background_watching;
        let becoming_active = normalized != "idle";
        if becoming_active && was_inactive {
            st.dismissed = false;
            st.muted = false;
            st.typing_mode = false;
            st.typing_prev_foreground = 0;
            st.screen_watching = false;
            st.screen_focus_window.clear();
            st.background_watching = false;
            st.hide_on_action_end = false;
        }
        // 语音离开可收发文字回合的状态(连接中/出错)时退出打字模式,避免麦克风被锁在静音;
        // 待命打字开场期间重复上报 idle 时保留打字框,不把用户刚打开的开场输入关掉。
        let keep_idle_typing = was_inactive && !becoming_active && st.typing_mode;
        let mut auto_unmute = false;
        if st.typing_mode && !can_switch_input_mode(normalized) && !keep_idle_typing {
            auto_unmute = st.muted;
            st.typing_mode = false;
            st.muted = false;
            st.typing_prev_foreground = 0;
        }
        st.voice_state = normalized.to_string();
        st.volume = volume;
        st.caption = if normalized == "idle" { String::new() } else { caption.clone() };
        record_voice_transcript(&mut st, &prev_state, normalized, &caption);
        apply_screen_watch_state(
            &mut st,
            normalized,
            screen_watching,
            screen_focus_window.as_deref(),
            Some(background),
        );
        if normalized == "idle" {
            st.dismissed = false;
            st.muted = false;
            if !keep_idle_typing {
                st.typing_mode = false;
                st.typing_prev_foreground = 0;
            }
            if background {
                // 显式后台看屏:即使没有语音会话也保持 HUD 常驻显示,不自动收起。
                st.auto_hide_when_idle = false;
                st.hide_on_action_end = false;
                (true, false, auto_unmute)
            } else if was_background && !keep_idle_typing {
                // 用户刚从后台看屏切回普通待命:动作已完成时立刻收起 HUD(不等 30 秒活性窗口);
                // 动作真的还在执行/急停/接管/等确认时保留,等动作一结束就由巡检收起。
                let in_progress = computer_in_progress_or_paused();
                st.auto_hide_when_idle = in_progress;
                st.hide_on_action_end = in_progress;
                (false, !in_progress, auto_unmute)
            } else {
                let busy = computer_busy_or_paused();
                st.auto_hide_when_idle = busy && !keep_idle_typing;
                st.hide_on_action_end = false;
                (false, !busy && !keep_idle_typing, auto_unmute)
            }
        } else {
            st.auto_hide_when_idle = false;
            st.hide_on_action_end = false;
            (!st.dismissed, false, auto_unmute)
        }
    };
    if should_unmute {
        emit_hud_mute_state(&app, false);
    }
    if should_show {
        ensure_hud_window(&app);
    }
    if should_hide {
        hide_hud_window(&app);
    }
    Ok(current_snapshot())
}

/// 仅 HUD 本地窗口可调:语音口令已被 HUD 本地解析命中并开始执行,通知主窗口打断本轮模型语音。
/// 只发一个空信号,不携带口令原文,也不执行任何动作(动作由 HUD 走现有 `desktop_quick_command_execute`)。
#[tauri::command]
pub fn desktop_hud_voice_quick_match(app: AppHandle) -> Result<Value, String> {
    let _ = app.emit_to("main", "desktop-hud-voice-quick-match", json!({}));
    Ok(json!({ "ok": true }))
}

/// 供 Web 对话层在收到后端真实 usage 帧时上报模型用量(只收数值与模型名,不落盘)。
/// 统计窗口只读 `desktop_hud_status().computer.modelUsage`;这里不改变 HUD 显隐。
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn desktop_hud_model_usage_update(
    prompt: f64,
    completion: f64,
    total: Option<f64>,
    reasoning: Option<f64>,
    duration: Option<f64>,
    first: Option<f64>,
    cost: Option<f64>,
    model: Option<String>,
) -> Result<Value, String> {
    fn tokens(raw: f64) -> u64 {
        if raw.is_finite() && raw > 0.0 {
            raw.round().min(1_000_000_000_000.0) as u64
        } else {
            0
        }
    }
    fn millis(raw: Option<f64>) -> Option<u64> {
        raw.filter(|v| v.is_finite() && *v >= 0.0)
            .map(|v| v.round().min(86_400_000.0) as u64)
    }
    let total_tokens = total.filter(|v| v.is_finite() && *v > 0.0).map(tokens);
    let reasoning_tokens = reasoning.filter(|v| v.is_finite() && *v >= 0.0).map(tokens);
    let cost_usd = cost
        .filter(|v| v.is_finite() && *v >= 0.0)
        .map(|v| v.min(1_000_000.0));
    Ok(crate::desktop_computer::record_model_usage(
        tokens(prompt),
        tokens(completion),
        total_tokens,
        reasoning_tokens,
        millis(duration),
        millis(first),
        cost_usd,
        model.as_deref(),
    ))
}

/// 本地口令没听懂时转交主窗口对话输入框:只做文本校验与事件投递,不自动发送/执行。
pub(crate) fn normalize_hud_ask(text: &str) -> Result<String, String> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Err("要交给 AI 的内容不能为空".to_string());
    }
    if trimmed.chars().count() > 2000 {
        return Err("要交给 AI 的内容不能超过 2000 字".to_string());
    }
    Ok(trimmed.to_string())
}

const MAX_HUD_VOICE_TEXT_CHARS: usize = 4000;

/// 语音会话内的文字回合与说话共用上下文;上限与 ai-service `_MAX_TEXT_TURN_CHARS` 对齐。
pub(crate) fn normalize_hud_voice_text(text: &str) -> Result<String, String> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Err("要发给语音助手的内容不能为空".to_string());
    }
    if trimmed.chars().count() > MAX_HUD_VOICE_TEXT_CHARS {
        return Err(format!("要发给语音助手的内容不能超过 {MAX_HUD_VOICE_TEXT_CHARS} 字"));
    }
    Ok(trimmed.to_string())
}

/// HUD 本地口令未命中时,把原话投递给主窗口对话输入框(默认仍需用户自行确认发送);
/// 待命打字开场传 autoSend=true 时,主窗沿用既有 draftInput+draftAutoSend 通道直接发起任务。
#[tauri::command]
pub fn desktop_hud_ask(
    app: AppHandle,
    text: String,
    auto_send: Option<bool>,
) -> Result<Value, String> {
    let text = normalize_hud_ask(&text)?;
    let auto_send = auto_send.unwrap_or(false);
    let Some(main) = app.get_webview_window("main") else {
        return Err("主窗口不可用".to_string());
    };
    if auto_send {
        if let Ok(mut st) = HUD_STATE.lock() {
            st.typing_mode = false;
            st.muted = false;
            st.typing_prev_foreground = 0;
            st.auto_hide_when_idle = false;
        }
    }
    let _ = main.unminimize();
    let _ = main.show();
    let _ = main.set_focus();
    main.emit(
        "desktop-hud-ask",
        json!({ "text": text, "autoSend": auto_send }),
    )
    .map_err(|err| format!("没送到主窗口: {err}"))?;
    if auto_send {
        hide_hud_window(&app);
    }
    Ok(json!({ "ok": true, "text": text, "autoSend": auto_send }))
}

/// 实时语音会话关闭(用户点关闭浮层/组件卸载/停止)。电脑控制仍在进行或处于接管/急停时保留 HUD。
#[tauri::command]
pub fn desktop_hud_voice_close(app: AppHandle) -> Result<Value, String> {
    let should_hide = {
        let mut st = HUD_STATE
            .lock()
            .map_err(|_| "HUD 状态锁异常".to_string())?;
        let was_background = st.background_watching;
        st.voice_state = "idle".to_string();
        st.volume = 0.0;
        st.caption.clear();
        st.muted = false;
        st.typing_mode = false;
        st.typing_prev_foreground = 0;
        st.screen_watching = false;
        st.screen_focus_window.clear();
        st.background_watching = false;
        st.dismissed = false;
        st.hide_on_action_end = false;
        if was_background {
            // 关闭后台看屏:动作已完成就立刻收起 HUD,不等 30 秒活性窗口;动作真在执行则等它结束。
            let in_progress = computer_in_progress_or_paused();
            st.auto_hide_when_idle = in_progress;
            st.hide_on_action_end = in_progress;
            !in_progress
        } else {
            let busy = computer_busy_or_paused();
            st.auto_hide_when_idle = busy;
            !busy
        }
    };
    if should_hide {
        hide_hud_window(&app);
    }
    Ok(current_snapshot())
}

/// HUD 页面轮询(约 10Hz):语音态/音量 + 电脑控制安全态。
#[tauri::command]
pub fn desktop_hud_status() -> Value {
    current_snapshot()
}

/// HUD/设置/标注窗口动作:stop(急停)/ resume(恢复)/ hide(收起不退出语音)/ show(重新显示)/
/// wake(显示协作条并让主窗口打开实时语音且自动开始)/
/// timeline(打开已有 AI 操作记录)/ stats(打开桌面操作统计)/ settings(打开桌面操控设置)/
/// speed(:值) / pointer(:值) / model-speed(:值) / corner(:值) / shortcut(:值) / instructions(:文本) / mode(:值) /
/// typing:on|off(语音会话内切换打字/语音模式,Windows 等价 Cmd+D)/
/// voice-text(:文本,仅语音会话活跃时投给主窗口文字回合)/
/// annotation-remove(:id)(点标注右上角小 × 单独删除一条常驻标注)。
/// 连续看屏帧参数:复用既有 screenshot_screen 动作的安全门/隐私屏蔽/变化帧门控,
/// 限制宽度 960 只为实时看屏省带宽;`watch-frame` 跟随前台屏幕,`watch-frame:<n>` 指定显示器。
/// 第七十六批新增 `watch-engine:start[:会话标识] / stop / status / next[:显示器序号]`,
/// 由原生后台看屏引擎处理(与看屏同属既有 `desktop_hud_action` 窄桥,不新增桌面命令)。
/// 第一百零五批新增 `watch-daemon:start[:会话标识] / stop / status`:原生常驻看屏守护,
/// 不依赖 Web 页面轮询,同样复用本窄桥。
fn watch_frame_params(raw: &str) -> Option<Value> {
    let lower = raw.trim().to_ascii_lowercase();
    let suffix = if lower == "watch-frame" {
        ""
    } else if let Some(rest) = lower.strip_prefix("watch-frame:") {
        rest.trim()
    } else {
        return None;
    };
    let mut params = json!({ "changedOnly": true, "maxWidth": 960 });
    if !suffix.is_empty() {
        let index = suffix
            .parse::<usize>()
            .map_err(|_| "看屏显示器编号无效".to_string())
            .ok()?;
        params["displayIndex"] = json!(index);
    }
    Some(params)
}

#[tauri::command]
pub async fn desktop_hud_action(app: AppHandle, action: String) -> Result<Value, String> {
    let raw = action.trim();
    let lower = raw.to_ascii_lowercase();
    if let Some(result) = crate::desktop_background_watch::handle_action(raw) {
        return result;
    }
    // 第105批:原生常驻看屏守护(`watch-daemon:start[:会话] / stop / status`),不依赖 Web 页面。
    if let Some(result) = crate::desktop_watch_daemon::handle_action(&app, raw) {
        return result;
    }
    if lower == "watch-frame" || lower.starts_with("watch-frame:") {
        let params = watch_frame_params(raw).ok_or_else(|| "看屏显示器编号无效".to_string())?;
        return match crate::desktop_computer::execute_action("screenshot_screen", &params).await {
            Ok(frame) => Ok(frame),
            // 静态副屏不会有新帧送达 WGC：对连续看屏等价于“这一拍没变化”，不要按错误刷屏
            Err(err) if err.code == "EXECUTION_FAILED" && err.message.contains("WGC 在") => {
                Ok(json!({ "changed": false }))
            }
            Err(err) => Err(format!("看屏截帧失败[{}]: {}", err.code, err.message)),
        };
    }
    // 第一百二十六批:顶栏小方入口悬停唤出真实协作条(同一原生 HUD 窗口形变展开/收起/晋升)。
    if lower == "peek-cancel" {
        cancel_hud_peek_from_web(&app);
        return Ok(current_snapshot());
    }
    if lower == "peek-hold" {
        let _ = settle_hud_peek(&app);
        return Ok(current_snapshot());
    }
    if lower.starts_with("peek-start:") || lower.starts_with("peek-start-instant:") {
        let (local, instant, dark) =
            parse_peek_start(raw).ok_or_else(|| "协作条悬停起点无效".to_string())?;
        let origin =
            peek_local_origin_rect(&app, local).ok_or_else(|| "协作条悬停起点无效".to_string())?;
        start_hud_peek_preview(&app, origin, instant, dark);
        return Ok(current_snapshot());
    }
    match lower.as_str() {
        "stop" => {
            crate::desktop_computer::stop();
        }
        "resume" => {
            crate::desktop_computer::resume();
            let voice_idle = match HUD_STATE.lock() {
                Ok(mut st) => {
                    st.dismissed = false;
                    st.auto_hide_when_idle = false;
                    st.voice_state == "idle"
                }
                Err(_) => false,
            };
            // 语音已结束、电脑也没有在操作时,恢复后不应把一条静止的条子留在桌面上。
            if voice_idle && !computer_busy_or_paused() {
                hide_hud_window(&app);
            }
        }
        "launcher-status" => {
            return Ok(launcher_snapshot(&app));
        }
        "toggle" => {
            if hud_window_visible(&app) {
                exit_hud_typing_mode_if_active(&app);
                mark_dismissed();
                hide_hud_window(&app);
                let mut snapshot = launcher_snapshot(&app);
                snapshot["visible"] = json!(false);
                return Ok(snapshot);
            }
            show_hud_composer(&app);
            let mut snapshot = launcher_snapshot(&app);
            snapshot["visible"] = json!(true);
            return Ok(snapshot);
        }
        "hide" => {
            exit_hud_typing_mode_if_active(&app);
            mark_dismissed();
            hide_hud_window(&app);
        }
        "show" => {
            show_hud_composer(&app);
        }
        "wake" => {
            show_hud_and_wake_voice(&app)?;
        }
        "timeline" => {
            let Some(main) = app.get_webview_window("main") else {
                return Err("主窗口不可用".to_string());
            };
            let _ = main.unminimize();
            let _ = main.show();
            let _ = main.set_focus();
            let _ = main.emit("desktop-ai-timeline-open", ());
        }
        "stats" => {
            open_stats_window(&app)?;
        }
        "settings" => {
            open_settings_window(&app)?;
        }
        // 2026-12-31:主窗 Ctrl+Shift+M(及网页触发)走既有 HUD 动作窄桥唤起原生截屏覆盖层,
        // 不新开命令面、也不要求远程页拿到覆盖层窗口的本地能力。
        "screenshot-open" => {
            crate::desktop_screenshot_overlay::open(&app)?;
        }
        "mute" => {
            let muted = match HUD_STATE.lock() {
                Ok(mut st) => {
                    if st.voice_state == "idle" {
                        false
                    } else {
                        st.muted = !st.muted;
                        // 打字模式下点麦克风取消静音 = 切回语音,一起退出打字模式。
                        if !st.muted {
                            st.typing_mode = false;
                            st.typing_prev_foreground = 0;
                        }
                        st.muted
                    }
                }
                Err(_) => false,
            };
            emit_hud_mute_state(&app, muted);
        }
        "typing:on" => {
            let voice_state = HUD_STATE
                .lock()
                .map(|st| st.voice_state.clone())
                .unwrap_or_default();
            if !can_open_typing_mode(&voice_state) {
                return Err("待命或语音会话进行时才能切到打字模式".to_string());
            }
            set_hud_typing_mode(&app, true);
        }
        "typing:off" => {
            set_hud_typing_mode(&app, false);
        }
        "speed" => {
            let current = crate::desktop_xiaofang_settings::action_speed();
            let next = match current {
                crate::desktop_xiaofang_settings::ActionSpeed::Deliberate => "balanced",
                crate::desktop_xiaofang_settings::ActionSpeed::Balanced => "fast",
                crate::desktop_xiaofang_settings::ActionSpeed::Fast => "deliberate",
            };
            crate::desktop_xiaofang_settings::set_action_speed(next)?;
        }
        other if other.starts_with("speed:") => {
            let target = other.strip_prefix("speed:").unwrap_or("").trim();
            crate::desktop_xiaofang_settings::set_action_speed(target)?;
        }
        other if other.starts_with("pointer:") => {
            let target = other.strip_prefix("pointer:").unwrap_or("").trim();
            crate::desktop_xiaofang_settings::set_pointer_speed(target)?;
        }
        other if other.starts_with("model-speed:") => {
            let target = other.strip_prefix("model-speed:").unwrap_or("").trim();
            crate::desktop_xiaofang_settings::set_model_speed(target)?;
        }
        other if other.starts_with("shortcut:") => {
            // 快捷键保留原始大小写(如 Ctrl+Alt+K),不能从 lower 里取正文。
            let text = raw.get("shortcut:".len()..).unwrap_or("").trim();
            apply_hud_shortcut(&app, text)?;
        }
        other if other.starts_with("screenshot-shortcut:") => {
            // 截屏快捷键(默认 Alt+A)改键,同样保留原始大小写。
            let text = raw
                .get("screenshot-shortcut:".len()..)
                .unwrap_or("")
                .trim();
            crate::desktop_screenshot_overlay::apply_screenshot_shortcut(&app, text)?;
        }
        other if other.starts_with("corner:") => {
            let target = other.strip_prefix("corner:").unwrap_or("").trim();
            crate::desktop_xiaofang_settings::set_hud_corner(target)?;
        }
        other if other.starts_with("instructions:") => {
            // 自定义指令保留原始大小写与换行,不能从 lower 里取正文。
            let text = raw
                .get("instructions:".len()..)
                .unwrap_or("");
            crate::desktop_xiaofang_settings::set_custom_instructions(text)?;
        }
        other if other.starts_with("voice-text:") => {
            // 语音会话活跃时把 HUD 本地文字框的话投给主窗口 VoiceStream 文字回合;
            // 与说话共用同一上下文,不自动切焦点、不重复实现语音协议。
            let text = raw.get("voice-text:".len()..).unwrap_or("");
            let text = normalize_hud_voice_text(text)?;
            let voice_state = HUD_STATE
                .lock()
                .map_err(|_| "HUD 状态锁异常".to_string())?
                .voice_state
                .clone();
            match voice_state.as_str() {
                "idle" => return Err("语音会话未开始".to_string()),
                "connecting" => return Err("语音还在连接，稍后再发".to_string()),
                "error" => return Err("语音出了点问题，先重试连接".to_string()),
                _ => {}
            }
            let Some(main) = app.get_webview_window("main") else {
                return Err("主窗口不可用".to_string());
            };
            main.emit("desktop-hud-voice-text", json!({ "text": text }))
                .map_err(|err| format!("没送到主窗口: {err}"))?;
            return Ok(current_snapshot());
        }
        other if other.starts_with("mode:") => {
            let target = other.strip_prefix("mode:").unwrap_or("").trim();
            crate::desktop_computer::set_control_mode(target)?;
        }
        other if other.starts_with("annotation-remove:") => {
            let id = other
                .strip_prefix("annotation-remove:")
                .unwrap_or("")
                .trim()
                .parse::<u64>()
                .map_err(|_| "标注编号无效".to_string())?;
            return crate::desktop_annotation_overlay::remove(id);
        }
        other => return Err(format!("不支持的 HUD 动作: {other}")),
    }
    Ok(current_snapshot())
}

/// 本地取证/开发演示:设置 `IHUI_DESKTOP_HUD_DEMO=1` 时自动显示 HUD 并循环
/// 聆听→思考→说话,用于在真机上截取 HUD 的真实画面。生产不设该变量即完全不启动。
pub fn spawn_demo_if_requested(app: AppHandle) {
    if std::env::var("IHUI_DESKTOP_HUD_DEMO").as_deref() != Ok("1") {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("ihui-hud-demo".to_string())
        .spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(1200));
            let mut tick: u32 = 0;
            loop {
                let phase = (tick / 30) % 4;
                let (state, volume, caption) = match phase {
                    0 => (
                        "listening",
                        0.32 + 0.28 * ((tick as f32) * 0.35).sin().abs(),
                        "帮我把这个页面的摘要整理一下",
                    ),
                    1 => ("thinking", 0.12, "帮我把这个页面的摘要整理一下"),
                    2 => (
                        "speaking",
                        0.38 + 0.42 * ((tick as f32) * 0.42).sin().abs(),
                        "好的，我先看页面正文，再给你三条要点",
                    ),
                    _ => (
                        "listening",
                        0.24 + 0.2 * ((tick as f32) * 0.25).sin().abs(),
                        "继续",
                    ),
                };
                let _ = desktop_hud_voice_update(
                    app.clone(),
                    state.to_string(),
                    volume,
                    Some(caption.to_string()),
                    None,
                    None,
                    None,
                );
                tick = tick.wrapping_add(1);
                std::thread::sleep(std::time::Duration::from_millis(80));
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_exact_voice_states_and_rejects_unknown() {
        for state in VOICE_STATES {
            assert_eq!(normalize_voice_state(state), Some(*state));
        }
        assert_eq!(normalize_voice_state(" Listening "), Some("listening"));
        assert_eq!(normalize_voice_state("busy"), None);
        assert_eq!(normalize_voice_state(""), None);
    }

    #[test]
    fn screen_watch_state_requires_active_voice_and_clips_focus() {
        let mut st = HudState::default();
        apply_screen_watch_state(&mut st, "listening", Some(true), Some(" 记事本 "), None);
        assert!(st.screen_watching);
        assert!(!st.background_watching);
        assert_eq!(st.screen_focus_window, "记事本");

        let mut computer = json!({"watching": false, "focusWindow": ""});
        attach_screen_watch_to_computer(&st, &mut computer);
        assert_eq!(computer["watching"], json!(true));
        assert_eq!(computer["focusWindow"], json!("记事本"));

        apply_screen_watch_state(&mut st, "speaking", Some(true), None, None);
        assert_eq!(st.screen_focus_window, "记事本");

        let long_title = "很".repeat(MAX_SCREEN_FOCUS_CHARS + 5);
        apply_screen_watch_state(&mut st, "thinking", Some(true), Some(&long_title), None);
        assert_eq!(st.screen_focus_window.chars().count(), MAX_SCREEN_FOCUS_CHARS);

        apply_screen_watch_state(&mut st, "listening", Some(false), Some("别的窗口"), None);
        assert!(!st.screen_watching);
        assert_eq!(st.screen_focus_window, "");
        let mut computer_after = json!({"watching": false, "focusWindow": "原值"});
        attach_screen_watch_to_computer(&st, &mut computer_after);
        assert_eq!(computer_after["watching"], json!(false));
        assert_eq!(computer_after["focusWindow"], json!("原值"));

        apply_screen_watch_state(&mut st, "idle", Some(true), Some("记事本"), None);
        assert!(!st.screen_watching);
        assert!(!st.background_watching);
        assert_eq!(st.screen_focus_window, "");

        // 显式后台看屏:待命未开麦也允许常驻显示,关掉后台开关立即收起并清前台窗口。
        apply_screen_watch_state(&mut st, "idle", Some(true), Some("记事本"), Some(true));
        assert!(st.screen_watching);
        assert!(st.background_watching);
        assert_eq!(st.screen_focus_window, "记事本");
        // 服务端因隐私界面/读不到屏幕回 enabled=false:保留后台常驻标记,但绝不把未看屏显示成正在看屏。
        apply_screen_watch_state(&mut st, "idle", Some(false), Some("旧窗口"), Some(true));
        assert!(!st.screen_watching);
        assert!(st.background_watching);
        assert_eq!(st.screen_focus_window, "");
        let mut paused_computer = json!({"watching": false, "focusWindow": ""});
        attach_screen_watch_to_computer(&st, &mut paused_computer);
        assert_eq!(paused_computer["watching"], json!(false));
        apply_screen_watch_state(&mut st, "idle", Some(true), Some("记事本"), Some(false));
        assert!(!st.screen_watching);
        assert!(!st.background_watching);
        assert_eq!(st.screen_focus_window, "");
    }

    #[test]
    fn clamps_volume_into_unit_range() {
        assert_eq!(clamp_volume(-1.0), 0.0);
        assert_eq!(clamp_volume(2.5), 1.0);
        assert_eq!(clamp_volume(f32::NAN), 0.0);
        assert!((clamp_volume(0.42) - 0.42).abs() < f32::EPSILON);
    }

    #[test]
    fn normalizes_hud_caption_whitespace_and_length() {
        assert_eq!(normalize_caption("  你说\n  我听着  "), "你说 我听着");
        let long = "字".repeat(200);
        assert_eq!(normalize_caption(&long).chars().count(), 120);
        assert_eq!(normalize_caption("   "), "");
    }

    #[test]
    fn records_voice_transcript_once_per_thinking_turn() {
        let mut st = HudState::default();
        record_voice_transcript(&mut st, "listening", "thinking", "打开记事本");
        assert_eq!(st.voice_transcript, "打开记事本");
        assert_eq!(st.voice_command_seq, 1);
        // 同一轮音量 10Hz 重复同步不重复递增
        record_voice_transcript(&mut st, "thinking", "thinking", "打开记事本");
        assert_eq!(st.voice_command_seq, 1);
        // 同一轮用户补了一句(转写变化)按新一轮递增
        record_voice_transcript(&mut st, "thinking", "thinking", "打开记事本 然后输入 你好");
        assert_eq!(st.voice_command_seq, 2);
        // 下一轮说了同一句也要递增,否则 HUD 会把它当旧序号跳过
        record_voice_transcript(&mut st, "thinking", "speaking", "打开记事本");
        record_voice_transcript(&mut st, "speaking", "listening", "");
        record_voice_transcript(&mut st, "listening", "thinking", "打开记事本");
        assert_eq!(st.voice_transcript, "打开记事本");
        assert_eq!(st.voice_command_seq, 3);
        // 尚未转写完成时不触发
        record_voice_transcript(&mut st, "listening", "thinking", "");
        assert_eq!(st.voice_command_seq, 3);
        // idle 清空转写但保留序号
        record_voice_transcript(&mut st, "listening", "idle", "");
        assert!(st.voice_transcript.is_empty());
        assert_eq!(st.voice_command_seq, 3);
    }

    #[test]
    fn normalizes_hud_ask_and_rejects_empty_or_overlong() {
        assert_eq!(normalize_hud_ask("  帮我把页面摘要整理一下 \n"), Ok("帮我把页面摘要整理一下".to_string()));
        assert!(normalize_hud_ask("  ").is_err());
        assert!(normalize_hud_ask(&"字".repeat(2001)).is_err());
    }

    #[test]
    fn normalizes_hud_voice_text_and_rejects_empty_or_overlong() {
        assert_eq!(
            normalize_hud_voice_text("  把三条要点整理成待办 \n"),
            Ok("把三条要点整理成待办".to_string())
        );
        assert!(normalize_hud_voice_text("  ").is_err());
        assert!(normalize_hud_voice_text(&"字".repeat(4000)).is_ok());
        assert!(normalize_hud_voice_text(&"字".repeat(4001)).is_err());
    }

    #[test]
    fn centers_hud_on_top_of_primary_monitor_at_1x() {
        let (px, py, lx, ly) = hud_position_for(0, 0, 1920, 1080, 1.0, 540.0, 72.0, 14.0);
        assert_eq!(px, (1920 - 540) / 2);
        assert_eq!(py, 14);
        assert_eq!(lx, px as f64);
        assert_eq!(ly, 14.0);
    }

    #[test]
    fn centers_hud_on_scaled_negative_offset_monitor() {
        // 左侧副屏:原点 -1920,125% 缩放;448*1.25=560 物理像素,居中后物理 x=-1240。
        let (px, py, lx, ly) = hud_position_for(-1920, 0, 1920, 1080, 1.25, 448.0, 72.0, 14.0);
        assert_eq!(px, -1920 + (1920 - 560) / 2);
        assert_eq!(py, 18);
        assert!((lx - (px as f64 / 1.25)).abs() < 0.001);
        assert!((ly - 14.4).abs() < 0.001);
    }

    #[test]
    fn auto_hides_after_voice_ended_and_computer_idle() {
        assert!(should_auto_hide_hud("idle", true, false));
        assert!(!should_auto_hide_hud("idle", true, true));
        assert!(!should_auto_hide_hud("idle", false, false));
        assert!(!should_auto_hide_hud("listening", true, false));
    }

    #[test]
    fn computer_activity_shows_hud_and_schedules_auto_hide_when_voice_idle() {
        let mut idle = HudState::default();
        idle.dismissed = true;
        assert!(mark_computer_activity(&mut idle));
        assert!(!idle.dismissed);
        assert!(idle.auto_hide_when_idle);

        // 待命打字开场中输入框不能被电脑活动收尾逻辑挂上自动收起。
        let mut idle_typing = HudState {
            typing_mode: true,
            ..HudState::default()
        };
        assert!(mark_computer_activity(&mut idle_typing));
        assert!(!idle_typing.auto_hide_when_idle);

        let mut listening = HudState {
            voice_state: "listening".to_string(),
            dismissed: true,
            ..HudState::default()
        };
        assert!(!mark_computer_activity(&mut listening));
        assert!(listening.dismissed);
        assert!(!listening.auto_hide_when_idle);
    }

    #[test]
    fn computer_activity_keeps_background_watch_hud_persistent() {
        // 显式后台看屏是常驻提示:桌面动作到来时绝不能挂上自动收起,也不等 30 秒活性窗口。
        let mut background = HudState {
            background_watching: true,
            voice_state: "idle".to_string(),
            ..HudState::default()
        };
        assert!(mark_computer_activity(&mut background));
        assert!(!background.auto_hide_when_idle);
        assert!(!background.hide_on_action_end);
        assert!(background.background_watching);
    }

    #[test]
    fn stays_on_screen_when_monitor_narrower_than_hud() {
        let (px, py, _, _) = hud_position_for(100, 50, 320, 200, 1.0, 540.0, 72.0, 14.0);
        assert_eq!(px, 100);
        assert_eq!(py, 64);
    }

    #[test]
    fn hud_corner_position_left_and_right_keep_top_margin() {
        use crate::desktop_xiaofang_settings::HudCorner;
        let (lx, ly, _, _) =
            hud_position_for_corner(0, 0, 1920, 1080, 1.0, 540.0, 72.0, 14.0, HudCorner::Left);
        assert_eq!((lx, ly), (14, 14));
        let (rx, ry, _, _) =
            hud_position_for_corner(0, 0, 1920, 1080, 1.0, 540.0, 72.0, 14.0, HudCorner::Right);
        assert_eq!((rx, ry), (1920 - 540 - 14, 14));
        // 负坐标副屏 + 125% 缩放:左/右上角仍落在屏内并留边距。
        let (slx, sly, _, _) =
            hud_position_for_corner(-1920, 0, 1920, 1080, 1.25, 540.0, 72.0, 14.0, HudCorner::Left);
        assert_eq!((slx, sly), (-1920 + 18, 18));
    }

    #[test]
    fn hud_corner_position_clamps_on_narrow_monitor() {
        use crate::desktop_xiaofang_settings::HudCorner;
        let (lx, _, _, _) =
            hud_position_for_corner(100, 50, 320, 200, 1.0, 540.0, 72.0, 14.0, HudCorner::Left);
        let (rx, _, _, _) =
            hud_position_for_corner(100, 50, 320, 200, 1.0, 540.0, 72.0, 14.0, HudCorner::Right);
        assert_eq!(lx, 100);
        assert_eq!(rx, 100);
    }

    #[test]
    fn typing_mode_switch_allows_idle_opening_and_active_voice_without_idle_mute() {
        for state in ["connecting", "error"] {
            let mut st = HudState {
                voice_state: state.to_string(),
                ..HudState::default()
            };
            assert_eq!(toggle_typing_mode_in_state(&mut st), None);
            assert!(!st.typing_mode);
            assert!(!st.muted);
        }
        // 待命时按 Ctrl+Alt+D 可直接打字开场:不静音(本就没有语音会话),也不让自动收起把输入框藏掉。
        let mut idle = HudState {
            voice_state: "idle".to_string(),
            auto_hide_when_idle: true,
            ..HudState::default()
        };
        assert_eq!(toggle_typing_mode_in_state(&mut idle), Some(true));
        assert!(idle.typing_mode);
        assert!(!idle.muted);
        assert!(!idle.auto_hide_when_idle);
        assert_eq!(toggle_typing_mode_in_state(&mut idle), Some(false));
        assert!(!idle.typing_mode);
        assert!(!idle.muted);
        for state in ["listening", "thinking", "speaking"] {
            let mut st = HudState {
                voice_state: state.to_string(),
                ..HudState::default()
            };
            assert_eq!(toggle_typing_mode_in_state(&mut st), Some(true));
            assert!(st.typing_mode);
            assert!(st.muted);
            // 再按一次切回语音:解除静音,不把麦克风锁死在打字模式。
            assert_eq!(toggle_typing_mode_in_state(&mut st), Some(false));
            assert!(!st.typing_mode);
            assert!(!st.muted);
        }
    }

    #[test]
    fn mode_shortcut_cannot_be_reused_as_hud_toggle_shortcut() {
        assert!(ensure_not_reserved_mode_shortcut("Ctrl+Alt+D").is_err());
        assert!(ensure_not_reserved_mode_shortcut("ctrl+alt+d").is_err());
        assert!(ensure_not_reserved_mode_shortcut("Ctrl+Alt+H").is_ok());
        assert_eq!(DEFAULT_HUD_MODE_SHORTCUT, "Ctrl+Alt+D");
    }

    #[test]
    fn hud_corner_classifies_window_position_with_center_dead_zone() {
        use crate::desktop_xiaofang_settings::HudCorner;
        // 1920 屏:中心 960,死区 192;拖到左半区记 Left,右半区记 Right,居中附近记 Center。
        assert_eq!(classify_hud_corner(200, 960, 1920), HudCorner::Left);
        assert_eq!(classify_hud_corner(1700, 960, 1920), HudCorner::Right);
        assert_eq!(classify_hud_corner(960, 960, 1920), HudCorner::Center);
        assert_eq!(classify_hud_corner(800, 960, 1920), HudCorner::Center);
        // 负坐标副屏同样按各自显示器中心比较。
        assert_eq!(classify_hud_corner(-1500, -960, 1920), HudCorner::Left);
        assert_eq!(classify_hud_corner(-400, -960, 1920), HudCorner::Right);
    }

    #[test]
    fn hud_snap_target_snaps_dragged_window_to_nearest_top_anchor() {
        use crate::desktop_xiaofang_settings::HudCorner;
        // 1920 屏拖到左侧 → 左上角 14px 留边;拖到右侧 → 右上角;居中附近 → 顶部居中。
        let (lx, ly, lc) = hud_snap_target(0, 0, 1920, 1080, 1.0, -150, 580);
        assert_eq!((lx, ly, lc), (14, 14, HudCorner::Left));
        let (rx, ry, rc) = hud_snap_target(0, 0, 1920, 1080, 1.0, 1200, 580);
        assert_eq!((rx, ry, rc), (1920 - 580 - 14, 14, HudCorner::Right));
        let (cx, cy, cc) = hud_snap_target(0, 0, 1920, 1080, 1.0, 700, 580);
        assert_eq!((cx, cy, cc), ((1920 - 580) / 2, 14, HudCorner::Center));
        // 负坐标副屏:拖到左侧仍落在该屏左上角并保持留边。
        let (sx, sy, sc) = hud_snap_target(-1920, 0, 1920, 1080, 1.0, -1850, 580);
        assert_eq!((sx, sy, sc), (-1920 + 14, 14, HudCorner::Left));
    }

    #[test]
    fn watch_frame_action_parses_auto_and_explicit_display() {
        let auto = watch_frame_params("watch-frame").expect("auto params");
        assert_eq!(auto["changedOnly"], true);
        assert_eq!(auto["maxWidth"], 960);
        assert!(auto.get("displayIndex").is_none());
        let explicit = watch_frame_params("watch-frame:1").expect("display params");
        assert_eq!(explicit["displayIndex"], 1);
        assert_eq!(explicit["changedOnly"], true);
        assert!(watch_frame_params("watch-frame:bad").is_none());
        assert!(watch_frame_params("show").is_none());
    }

    #[test]
    fn parse_peek_start_reads_local_css_rect_and_instant_flag() {
        let (rect, instant, dark) =
            parse_peek_start("peek-start:466,8,36,36").expect("normal peek");
        assert_eq!(rect, HudRect { x: 466, y: 8, w: 36, h: 36 });
        assert!(!instant);
        assert!(!dark);
        let (rect, instant, dark) =
            parse_peek_start("peek-start-instant:-120,24,36,36").expect("instant peek");
        assert_eq!(rect, HudRect { x: -120, y: 24, w: 36, h: 36 });
        assert!(instant);
        assert!(!dark);
        let (rect, instant, dark) =
            parse_peek_start("peek-start:466,8,36,36,dark").expect("dark peek");
        assert_eq!(rect, HudRect { x: 466, y: 8, w: 36, h: 36 });
        assert!(!instant);
        assert!(dark);
        let (_, instant, dark) =
            parse_peek_start("peek-start-instant:466,8,36,36,light").expect("light instant peek");
        assert!(instant);
        assert!(!dark);
        assert!(parse_peek_start("peek-start:1,2,3").is_none());
        assert!(parse_peek_start("peek-start:1,2,999,36").is_none());
        assert!(parse_peek_start("peek-start:bad,2,36,36").is_none());
        assert!(parse_peek_start("peek-start:466,8,36,36,neon").is_none());
        assert!(parse_peek_start("peek-cancel").is_none());
    }

    #[test]
    fn peek_origin_rect_uses_main_window_physical_position_and_scale() {
        // 主窗在第二块屏:物理左边界 3440、该屏 200% 缩放,入口在内容区 CSS (466,8) 36×36。
        // 网页的 window.screenX 在混合缩放时会是 1966(按主屏 175% 折算),不能拿它乘 dpr;
        // 由主窗内区物理位置 3440 + 466*2 = 4372 才是真实起点。
        let origin = peek_origin_rect_in_window(
            PhysicalPosition::new(3440, 0),
            2.0,
            HudRect { x: 466, y: 8, w: 36, h: 36 },
        );
        assert_eq!(origin, HudRect { x: 4372, y: 16, w: 72, h: 72 });
        // 负坐标副屏 + 125% 缩放仍落在该屏真实物理位置。
        let left_screen = peek_origin_rect_in_window(
            PhysicalPosition::new(-3072, 0),
            1.25,
            HudRect { x: 40, y: 10, w: 36, h: 36 },
        );
        assert_eq!(left_screen, HudRect { x: -3022, y: 13, w: 45, h: 45 });
        // 异常缩放回落到 1,起点宽高仍按协作条窗口上限夹取。
        let fallback = peek_origin_rect_in_window(
            PhysicalPosition::new(100, 200),
            0.0,
            HudRect { x: 10, y: 20, w: 500, h: 1 },
        );
        assert_eq!(fallback, HudRect { x: 110, y: 220, w: 240, h: 16 });
    }

    #[test]
    fn peek_interpolation_moves_center_and_size_continuously() {
        let origin = HudRect { x: 566, y: 10, w: 36, h: 36 };
        let target = HudRect { x: 670, y: 14, w: 580, h: 72 };
        assert_eq!(interpolate_hud_rect(origin, target, 0.0), origin);
        assert_eq!(interpolate_hud_rect(origin, target, 1.0), target);
        let mid = interpolate_hud_rect(origin, target, 0.5);
        assert_eq!(mid.w, 308);
        assert_eq!(mid.h, 54);
        // 中心从入口方块中心线性移到协作条中心,不会先跳到屏幕角落再展开。
        let (origin_cx, origin_cy) = origin.center();
        let (target_cx, target_cy) = target.center();
        let (mid_cx, mid_cy) = mid.center();
        assert!((mid_cx - (origin_cx + target_cx) / 2.0).abs() <= 0.5);
        assert!((mid_cy - (origin_cy + target_cy) / 2.0).abs() <= 0.5);
        let early = interpolate_hud_rect(origin, target, ease_out_cubic(0.1));
        assert!(early.w > origin.w && early.w < mid.w);
        assert!((ease_out_cubic(0.0) - 0.0).abs() < 1e-9);
        assert!((ease_out_cubic(1.0) - 1.0).abs() < 1e-9);
        assert!((ease_in_out_cubic(0.5) - 0.5).abs() < 1e-9);
    }

    #[test]
    fn clear_peek_state_resets_flags_and_invalidates_running_threads() {
        set_peek_rects(
            Some(HudRect { x: 1, y: 2, w: 36, h: 36 }),
            Some(HudRect { x: 3, y: 4, w: 580, h: 72 }),
        );
        HUD_PEEK_ACTIVE.store(true, Ordering::SeqCst);
        HUD_PEEK_ANIMATING.store(true, Ordering::SeqCst);
        HUD_PEEK_HOVER_LEFT.store(true, Ordering::SeqCst);
        HUD_PEEK_INSTANT.store(true, Ordering::SeqCst);
        let before = HUD_PEEK_SEQ.load(Ordering::SeqCst);
        clear_hud_peek_state(true);
        assert!(!HUD_PEEK_ACTIVE.load(Ordering::SeqCst));
        assert!(!HUD_PEEK_ANIMATING.load(Ordering::SeqCst));
        assert!(!HUD_PEEK_HOVER_LEFT.load(Ordering::SeqCst));
        assert!(!HUD_PEEK_INSTANT.load(Ordering::SeqCst));
        assert!(peek_origin_rect().is_none());
        assert!(peek_target_rect().is_none());
        assert_eq!(HUD_PEEK_SEQ.load(Ordering::SeqCst), before + 1);
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
