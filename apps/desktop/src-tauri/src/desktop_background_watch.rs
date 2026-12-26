// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! 官方 Skydive 对齐第七十六批:原生后台看屏引擎(平台独占:Windows 桌面端)。
//!
//! 第六十九批的显式后台看屏由网页定时器调用桌面桥逐屏取帧;网页重载、WebView
//! 销毁或主窗口隐藏到托盘时采集会跟着停。本模块把后台看屏的节拍、显示器轮询与
//! 变化帧缓存下沉到 Rust 原生线程:
//! - 网页只通过既有 `desktop_hud_action` 窄桥提交显式开启/关闭意图,待命时从原生
//!   最新帧缓存取帧并经既有 VoiceStream 上送;
//! - 原生线程独立于 WebView 持续按 1.2 秒(有变化)/2.5 秒(静态)节拍采前 4 块屏;
//! - 每块屏只保留最新一帧变化画面(有界队列,Web 重载后直接取到最新画面,不补放旧帧);
//! - 截屏复用 `desktop_computer::capture_watch_frame_sync`(同一 WGC 采集、隐私屏蔽、
//!   控制总开关与变化帧签名缓存),不另建第二套截屏实现;
//! - 隐私窗口出现时立即清空缓存并暂停,权限/显示器全部沿用现有桌面安全内核。
//!
//! 边界:这是原生后台轮询采集与最新帧队列,不是逐帧 30fps 视频流,也不在应用进程
//! 退出后继续采集;后台主动动作调度仍未在本模块实现。

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{LazyLock, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};

/// 后台轮询最多前 4 块屏,与网页看屏上限保持一致。
const MAX_ENGINE_DISPLAYS: usize = 4;
/// 本拍有变化:下一拍 1.2 秒后续采;静态画面回落 2.5 秒低开销节拍。
const ACTIVE_INTERVAL_MS: u64 = 1200;
const IDLE_INTERVAL_MS: u64 = 2500;
/// 空闲等待粒度:不忙等,关闭后最多 120ms 内退出当前等待。
const LOOP_SLEEP_MS: u64 = 120;
const MAX_SESSION_ID_CHARS: usize = 128;

#[derive(Clone, Debug)]
struct QueuedFrame {
    value: Value,
    seq: u64,
}

#[derive(Debug, Default)]
struct EngineState {
    active: bool,
    session: String,
    generation: u64,
    queued: BTreeMap<usize, QueuedFrame>,
    display_count: usize,
    privacy_paused: bool,
    last_error: Option<String>,
    captures: u64,
    changed_frames: u64,
    last_capture_ms: u64,
    last_change_ms: u64,
    seq: u64,
}

impl EngineState {
    /// 开启引擎;同一会话重复开启(网页刷新/重连)只确认原状态,不清已缓存的最新帧。
    fn start(&mut self, session: &str) {
        if self.active && self.session == session {
            return;
        }
        self.active = true;
        self.session = session.to_string();
        self.generation = self.generation.saturating_add(1);
        self.queued.clear();
        self.privacy_paused = false;
        self.last_error = None;
        self.captures = 0;
        self.changed_frames = 0;
        self.last_capture_ms = 0;
        self.last_change_ms = 0;
        self.seq = 0;
    }

    fn stop(&mut self) {
        self.active = false;
        self.generation = self.generation.saturating_add(1);
        self.session.clear();
        self.queued.clear();
        self.privacy_paused = false;
        self.last_error = None;
    }

    fn enqueue(&mut self, display_index: usize, mut value: Value) -> u64 {
        if self.seq == 0 {
            self.seq = 1;
        }
        let seq = self.seq;
        self.seq = self.seq.saturating_add(1);
        self.changed_frames = self.changed_frames.saturating_add(1);
        if let Some(obj) = value.as_object_mut() {
            obj.insert("engine".to_string(), Value::Bool(true));
            obj.insert("engineSeq".to_string(), json!(seq));
            obj.insert("engineCapturedAtMs".to_string(), json!(now_ms()));
        }
        self.queued
            .insert(display_index, QueuedFrame { value, seq });
        seq
    }

    /// 取走某块屏的最新变化帧;未指定显示器时取全局最新的一帧(自动跟随首拍)。
    fn take(&mut self, display_index: Option<usize>, fallback_display_count: usize) -> Value {
        let picked = match display_index {
            Some(index) => self.queued.remove(&index),
            None => {
                let key = self
                    .queued
                    .iter()
                    .max_by_key(|(_, frame)| frame.seq)
                    .map(|(index, _)| *index);
                key.and_then(|index| self.queued.remove(&index))
            }
        };
        let display_count = if self.display_count > 0 {
            self.display_count
        } else {
            fallback_display_count
        };
        if let Some(frame) = picked {
            let mut value = frame.value;
            if let Some(obj) = value.as_object_mut() {
                obj.insert("engineActive".to_string(), Value::Bool(self.active));
                obj.insert("displayCount".to_string(), json!(display_count));
            }
            return value;
        }
        let mut value = json!({
            "screenshot": Value::Null,
            "changed": false,
            "changedRatio": 0.0,
            "engine": true,
            "engineActive": self.active,
            "displayCount": display_count,
        });
        if let Some(index) = display_index {
            value["displayIndex"] = json!(index);
        }
        value
    }

    fn status_value(&self) -> Value {
        json!({
            "active": self.active,
            "sessionPresent": !self.session.is_empty(),
            "generation": self.generation,
            "queuedFrames": self.queued.len(),
            "queuedDisplays": self.queued.keys().copied().collect::<Vec<_>>(),
            "displayCount": self.display_count,
            "privacyPaused": self.privacy_paused,
            "lastError": self.last_error,
            "captures": self.captures,
            "changedFrames": self.changed_frames,
            "lastCaptureMs": self.last_capture_ms,
            "lastChangeMs": self.last_change_ms,
        })
    }
}

static ENGINE: LazyLock<Mutex<EngineState>> = LazyLock::new(|| Mutex::new(EngineState::default()));
static ENGINE_THREAD_STARTED: AtomicBool = AtomicBool::new(false);

fn lock_engine() -> MutexGuard<'static, EngineState> {
    ENGINE.lock().unwrap_or_else(|error| error.into_inner())
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn valid_session_id(raw: &str) -> bool {
    let trimmed = raw.trim();
    !trimmed.is_empty()
        && trimmed.chars().count() <= MAX_SESSION_ID_CHARS
        && trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
}

/// 解析 `desktop_hud_action` 里的原生后台看屏动作;非本模块动作返回 None。
pub fn handle_action(raw: &str) -> Option<Result<Value, String>> {
    let trimmed = raw.trim();
    let lower = trimmed.to_ascii_lowercase();
    if !lower.starts_with("watch-engine:") {
        return None;
    }
    if lower == "watch-engine:stop" {
        return Some(stop());
    }
    if lower == "watch-engine:status" {
        return Some(Ok(status()));
    }
    if lower == "watch-engine:start" {
        return Some(start(None));
    }
    if lower.starts_with("watch-engine:start:") {
        let session = trimmed
            .get("watch-engine:start:".len()..)
            .unwrap_or("")
            .trim();
        if !valid_session_id(session) {
            return Some(Err("后台看屏会话标识无效".to_string()));
        }
        return Some(start(Some(session)));
    }
    if lower == "watch-engine:next" {
        return Some(take_next(None));
    }
    if let Some(rest) = lower.strip_prefix("watch-engine:next:") {
        let index = rest.trim().parse::<usize>().ok();
        return Some(match index {
            Some(index) => take_next(Some(index)),
            None => Err("后台看屏显示器编号无效".to_string()),
        });
    }
    Some(Err(format!("不支持的后台看屏动作: {trimmed}")))
}

fn start(session: Option<&str>) -> Result<Value, String> {
    let session = session.unwrap_or("default");
    {
        let mut state = lock_engine();
        state.start(session);
    }
    ensure_engine_thread()?;
    Ok(status())
}

fn stop() -> Result<Value, String> {
    {
        let mut state = lock_engine();
        state.stop();
    }
    Ok(status())
}

fn status() -> Value {
    lock_engine().status_value()
}

fn take_next(display_index: Option<usize>) -> Result<Value, String> {
    let fallback_count = crate::remote::capture::list_monitors()
        .len()
        .min(MAX_ENGINE_DISPLAYS);
    let mut state = lock_engine();
    Ok(state.take(display_index, fallback_count))
}

fn ensure_engine_thread() -> Result<(), String> {
    if ENGINE_THREAD_STARTED
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Ok(());
    }
    let spawned = thread::Builder::new()
        .name("ihui-background-watch".to_string())
        .spawn(engine_loop);
    if let Err(error) = spawned {
        ENGINE_THREAD_STARTED.store(false, Ordering::SeqCst);
        return Err(format!("启动原生后台看屏线程失败: {error}"));
    }
    Ok(())
}

fn engine_is_current(generation: u64) -> bool {
    let state = lock_engine();
    state.active && state.generation == generation
}

fn engine_loop() {
    loop {
        thread::sleep(Duration::from_millis(LOOP_SLEEP_MS));
        let (active, generation) = {
            let state = lock_engine();
            (state.active, state.generation)
        };
        if !active {
            continue;
        }
        let tick_started = Instant::now();
        let display_count = crate::remote::capture::list_monitors()
            .len()
            .min(MAX_ENGINE_DISPLAYS);
        let mut any_changed = false;
        let mut capture_attempted = false;
        let mut privacy_reason: Option<String> = None;
        let mut last_error: Option<String> = None;

        if display_count == 0 {
            last_error = Some("没有可用显示器".to_string());
        }
        for index in 0..display_count {
            if !engine_is_current(generation) {
                break;
            }
            match crate::desktop_computer::capture_watch_frame_sync(Some(index)) {
                Ok(value) => {
                    capture_attempted = true;
                    let changed = value
                        .get("changed")
                        .and_then(Value::as_bool)
                        .unwrap_or(true);
                    let has_image = value
                        .get("screenshot")
                        .and_then(Value::as_str)
                        .map(|image| !image.is_empty())
                        .unwrap_or(false);
                    if changed && has_image {
                        let mut state = lock_engine();
                        if state.active && state.generation == generation {
                            state.enqueue(index, value);
                            state.last_change_ms = now_ms();
                            any_changed = true;
                        }
                    }
                }
                Err(error) if error.code == "PRIVACY_SHIELDED" => {
                    privacy_reason = Some(error.message);
                    break;
                }
                Err(error) if error.code == "COMPUTER_CONTROL_REQUIRED" => {
                    last_error = Some(error.message);
                    break;
                }
                // 静态副屏 WGC 不会持续送新帧:这一拍按“没变化”处理,与网页取帧路径一致。
                Err(error)
                    if error.code == "EXECUTION_FAILED" && error.message.contains("WGC 在") =>
                {
                    capture_attempted = true;
                }
                Err(error) => {
                    last_error = Some(error.message);
                }
            }
        }

        {
            let mut state = lock_engine();
            if state.active && state.generation == generation {
                state.display_count = display_count;
                state.queued.retain(|index, _| *index < display_count);
                if let Some(reason) = privacy_reason {
                    state.privacy_paused = true;
                    state.queued.clear();
                    state.last_error = Some(reason);
                } else {
                    state.privacy_paused = false;
                    state.last_error = last_error;
                }
                if capture_attempted {
                    state.captures = state.captures.saturating_add(1);
                }
                state.last_capture_ms = now_ms();
            }
        }

        // 单屏静态保持 2.5 秒一拍;多屏串行取帧时按屏数折算整轮周期,避免静态屏的
        // 1.8 秒 WGC 等待首尾相接把空闲轮询变成连续占满 CPU/GPU 的后台空转。
        let target = if any_changed {
            ACTIVE_INTERVAL_MS
        } else {
            IDLE_INTERVAL_MS.saturating_mul(display_count.max(1) as u64)
        };
        let remaining = Duration::from_millis(target).saturating_sub(tick_started.elapsed());
        if !remaining.is_zero() {
            thread::sleep(remaining);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn changed_frame(image: &str, display_index: usize) -> Value {
        json!({
            "screenshot": image,
            "changed": true,
            "changedRatio": 0.25,
            "displayIndex": display_index,
            "displays": [{ "index": 0 }, { "index": 1 }],
        })
    }

    #[test]
    fn action_parser_accepts_session_and_display_and_rejects_bad_input() {
        assert!(handle_action("watch-engine:status")
            .expect("status action")
            .is_ok());
        let started = handle_action("watch-engine:start:wc_test-session").expect("start action");
        // 单测环境默认未开桌面控制总开关,后台线程只会安全地返回待命错误,不会抓屏。
        assert!(started.is_ok());
        let status_value = status();
        assert_eq!(status_value["active"], Value::Bool(true));
        assert_eq!(status_value["sessionPresent"], Value::Bool(true));
        assert!(handle_action("watch-engine:start:bad session")
            .expect("start")
            .is_err());
        assert!(handle_action("watch-engine:next:bad")
            .expect("next")
            .is_err());
        assert!(handle_action("watch-engine:unknown")
            .expect("unknown")
            .is_err());
        assert!(handle_action("show").is_none());
        let stopped = handle_action("watch-engine:stop").expect("stop action");
        assert!(stopped.is_ok());
        assert_eq!(status()["active"], Value::Bool(false));
    }

    #[test]
    fn queue_keeps_only_latest_frame_per_display_and_takes_latest_first() {
        let mut state = EngineState::default();
        state.start("wc_queue");
        state.enqueue(0, changed_frame("first", 0));
        state.enqueue(1, changed_frame("second", 1));
        state.enqueue(0, changed_frame("latest-zero", 0));
        assert_eq!(state.queued.len(), 2);

        let auto = state.take(None, 2);
        assert_eq!(auto["screenshot"], json!("latest-zero"));
        assert_eq!(auto["engine"], Value::Bool(true));
        assert_eq!(auto["engineActive"], Value::Bool(true));
        assert_eq!(auto["displayCount"], json!(2));
        assert_eq!(state.queued.len(), 1);

        let explicit = state.take(Some(1), 2);
        assert_eq!(explicit["screenshot"], json!("second"));
        let empty = state.take(Some(1), 2);
        assert_eq!(empty["changed"], Value::Bool(false));
        assert_eq!(empty["displayIndex"], json!(1));
        assert_eq!(empty["engineActive"], Value::Bool(true));
    }

    #[test]
    fn same_session_start_keeps_latest_frame_new_session_and_stop_clear_it() {
        let mut state = EngineState::default();
        state.start("wc_one");
        state.enqueue(0, changed_frame("keep-me", 0));
        state.start("wc_one");
        assert_eq!(state.queued.len(), 1);
        assert_eq!(state.take(Some(0), 1)["screenshot"], json!("keep-me"));

        state.enqueue(0, changed_frame("old-session", 0));
        state.start("wc_two");
        assert_eq!(state.queued.len(), 0);
        assert_eq!(state.take(Some(0), 1)["changed"], Value::Bool(false));

        state.enqueue(0, changed_frame("before-stop", 0));
        state.stop();
        assert!(!state.active);
        assert_eq!(state.queued.len(), 0);
        assert_eq!(state.take(Some(0), 1)["engineActive"], Value::Bool(false));
    }

    /// 真实 WGC 取帧验收:仅在显式给出 E2E 环境变量时运行,不进入常规单测。
    #[test]
    #[ignore = "需要真实桌面会话与 IHUI_DESKTOP_COMPUTER_CONTROL=1 / IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E=1"]
    fn real_engine_captures_and_serves_latest_frame() {
        if std::env::var("IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E").as_deref() != Ok("1") {
            return;
        }
        assert!(
            crate::computer_control_enabled(),
            "真实引擎验收需要 IHUI_DESKTOP_COMPUTER_CONTROL=1"
        );
        let started = start(Some("wc_real_e2e")).expect("start real engine");
        assert_eq!(started["active"], Value::Bool(true));
        let deadline = Instant::now() + Duration::from_secs(20);
        let mut saw_frame = false;
        while Instant::now() < deadline {
            let frame = take_next(None).expect("take frame");
            let has_image = frame["screenshot"]
                .as_str()
                .map(|image| !image.is_empty())
                .unwrap_or(false);
            if frame["changed"].as_bool() == Some(true) && has_image {
                saw_frame = true;
                break;
            }
            thread::sleep(Duration::from_millis(400));
        }
        let snapshot = status();
        let stopped = stop().expect("stop real engine");
        assert_eq!(stopped["active"], Value::Bool(false));
        assert!(
            saw_frame,
            "原生后台看屏引擎未在 20 秒内产出真实变化帧: {snapshot}"
        );
    }
}
