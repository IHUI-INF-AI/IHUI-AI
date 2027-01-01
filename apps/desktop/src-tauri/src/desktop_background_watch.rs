// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 小方能力对齐第七十七批:原生持续帧流引擎(平台独占:Windows 桌面端)。
//!
//! 第七十六批把显式后台看屏下沉为 Rust 原生线程,但每个节拍仍重新创建 WGC 会话并等待
//! 新帧。本模块在第七十六批窄桥动作串不变的前提下,把采集升级为每块屏一条持久 WGC 会话:
//! - 原生线程常驻逐帧排空 WGC 帧池,按最高 10 帧/秒做 256×160 灰度签名采样与变化检测;
//! - 变化画面最多 5 帧/秒编码成 960 宽 PNG 写入每屏最新帧槽,高速画面只保留最新一帧;
//! - 所有采集继续复用 `desktop_computer::WatchCaptureStream` 同一控制总开关、隐私屏蔽、
//!   变化签名门控与 PNG 编码;隐私屏蔽立即关闭采集会话、清空队列并暂停,恢复后重建;
//! - 显示器布局每秒核对,拔插/分辨率变化只重建采集会话并裁掉越界屏帧。
//!
//! 边界:默认仍是变化帧采样流(最高 10fps 签名采样、5fps 变化帧发布);显式
//! `watch-engine:video-start` 开启 30fps 连续视频流模式(30ms 采样节拍、只采前台窗口所在单屏、
//! JPEG 800 宽质量 60)。两种模式都复用同一隐私屏蔽/租约/布局重建边界;消费者租约 15 秒无人取帧
//! 时自动停采并释放 WGC 会话;应用退出后由独立用户态侧车进程(desktop_watch_daemon.rs)继续驱动同一引擎。

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, LazyLock, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};

/// 后台看屏最多前 16 块屏,与网页看屏上限保持一致。
const MAX_ENGINE_DISPLAYS: usize = 16;
/// 持续帧流签名采样上限:每块屏最高 10 帧/秒(100ms 一拍)。
const STREAM_SAMPLE_INTERVAL_MS: u64 = 100;
/// 30fps 连续视频流模式:采样节拍取 26ms(约 38.5 帧/秒),比 30 帧目标多留约 28% 余量,
/// 吸收 WGC 轮询、系统调度与跨进程取帧抖动;端侧限速与模型消费仍按 30fps 档口径。
const VIDEO_SAMPLE_INTERVAL_MS: u64 = 26;
/// 显示器布局核对周期:布局变化或拔插后清空并重建 WGC 采集会话。
const STREAM_LAYOUT_CHECK_MS: u64 = 1000;
/// 单屏采集会话打开失败后的重试冷却,避免坏屏每 40ms 重建一次。
const STREAM_OPEN_RETRY_MS: u64 = 2000;
/// 空闲等待粒度:不忙等,关闭后最多 40ms 内退出本轮并释放 WGC 会话。
const LOOP_SLEEP_MS: u64 = 40;
/// 消费者租约:网页每拍 `watch-engine:next` 取帧都会续约;15 秒没有任何取帧即自动停采,
/// 防止 WebView 卸载、退出登录或崩溃后原生线程仍持续截屏。
const STREAM_CONSUMER_LEASE_MS: u64 = 15_000;
const MAX_SESSION_ID_CHARS: usize = 128;



#[derive(Clone, Debug)]
struct QueuedFrame {
    value: Value,
    seq: u64,
}

#[derive(Debug, Default)]
struct EngineState {
    active: bool,
    stream_mode: bool,
    /// 30fps 连续视频流模式(`watch-engine:video-start` 开启):33ms 采样/发布 + JPEG 编码;
    /// 默认仍是变化帧流(10fps 采样、5fps 变化帧发布),旧调用方行为不变。
    video_mode: bool,
    session: String,
    generation: u64,
    queued: BTreeMap<usize, QueuedFrame>,
    display_count: usize,
    active_captures: usize,
    stream_rebuilds: u64,
    privacy_paused: bool,
    last_error: Option<String>,
    captures: u64,
    changed_frames: u64,
    drained_frames: u64,
    last_capture_ms: u64,
    last_change_ms: u64,
    window_started_ms: u64,
    window_samples: u64,
    sample_fps: f64,
    /// 最近一次消费者取帧时间(毫秒时间戳);无人取帧超过租约即自动停采。
    last_consumer_ms: u64,
    /// 视频模式逐屏诊断:每屏采样次数、产出帧数与 poll_latest 墙钟耗时累计/峰值(毫秒)。
    display_samples: BTreeMap<usize, u64>,
    display_changed: BTreeMap<usize, u64>,
    display_poll_ms_sum: BTreeMap<usize, u64>,
    display_poll_ms_max: BTreeMap<usize, u64>,
    display_empty: BTreeMap<usize, u64>,
    seq: u64,
}

impl EngineState {
    /// 开启引擎;同一会话重复开启(网页刷新/重连)只确认原状态,不清已缓存的最新帧。
    fn start(&mut self, session: &str) {
        self.start_with_mode(session, false);
    }

    /// 开启 30fps 连续视频流模式;同一会话重复开启只确认原状态。
    fn start_video(&mut self, session: &str) {
        self.start_with_mode(session, true);
    }

    fn start_with_mode(&mut self, session: &str, video: bool) {
        if self.active && self.session == session && self.video_mode == video {
            return;
        }
        self.active = true;
        self.stream_mode = true;
        self.video_mode = video;
        self.session = session.to_string();
        self.generation = self.generation.saturating_add(1);
        self.queued.clear();
        self.privacy_paused = false;
        self.last_error = None;
        self.active_captures = 0;
        self.stream_rebuilds = 0;
        self.captures = 0;
        self.changed_frames = 0;
        self.drained_frames = 0;
        self.last_capture_ms = 0;
        self.last_change_ms = 0;
        self.window_started_ms = 0;
        self.window_samples = 0;
        self.sample_fps = 0.0;
        self.last_consumer_ms = now_ms();
        self.display_samples.clear();
        self.display_changed.clear();
        self.display_poll_ms_sum.clear();
        self.display_poll_ms_max.clear();
        self.display_empty.clear();
        self.seq = 0;
    }

    fn stop(&mut self) {
        self.active = false;
        self.stream_mode = false;
        self.video_mode = false;
        self.generation = self.generation.saturating_add(1);
        self.session.clear();
        self.queued.clear();
        self.privacy_paused = false;
        self.active_captures = 0;
        self.last_error = None;
        self.window_started_ms = 0;
        self.window_samples = 0;
        self.sample_fps = 0.0;
        self.last_consumer_ms = 0;
    }

    /// 消费者取帧续约:只有仍在活跃采集且有人取帧时才刷新租约。
    fn touch_consumer_at(&mut self, now_ms: u64) {
        if self.active {
            self.last_consumer_ms = now_ms;
        }
    }

    /// 距最近一次取帧超过租约即判定消费者已消失(页面卸载/退出登录/崩溃)。
    fn consumer_lease_expired_at(&self, now_ms: u64) -> bool {
        self.active
            && self.last_consumer_ms > 0
            && now_ms.saturating_sub(self.last_consumer_ms) > STREAM_CONSUMER_LEASE_MS
    }

    /// 租约过期时停表、清队列并留下诊断原因;返回是否本次发生了自动停采。
    fn stop_expired_consumer(&mut self, now_ms: u64) -> bool {
        if !self.consumer_lease_expired_at(now_ms) {
            return false;
        }
        self.stop();
        self.last_error = Some("后台看屏页面已停止取帧，原生引擎已自动停采".to_string());
        true
    }

    fn enqueue(&mut self, display_index: usize, mut value: Value) -> u64 {
        if self.seq == 0 {
            self.seq = 1;
        }
        let seq = self.seq;
        self.seq = self.seq.saturating_add(1);
        self.changed_frames = self.changed_frames.saturating_add(1);
        self.last_change_ms = now_ms();
        if let Some(obj) = value.as_object_mut() {
            obj.insert("engine".to_string(), Value::Bool(true));
            obj.insert("engineSeq".to_string(), json!(seq));
            obj.insert("engineCapturedAtMs".to_string(), json!(now_ms()));
            obj.insert("engineStream".to_string(), Value::Bool(true));
        }
        self.queued
            .insert(display_index, QueuedFrame { value, seq });
        seq
    }

    /// 记录一次签名采样与排空帧数,并按约 1 秒窗口滚动计算实际采样帧率。
    fn record_sample(&mut self, now_ms: u64, drained: u32) {
        self.captures = self.captures.saturating_add(1);
        self.drained_frames = self.drained_frames.saturating_add(drained as u64);
        self.last_capture_ms = now_ms;
        if self.window_started_ms == 0 {
            self.window_started_ms = now_ms;
        }
        self.window_samples = self.window_samples.saturating_add(1);
        let elapsed = now_ms.saturating_sub(self.window_started_ms);
        if elapsed >= 1000 {
            self.sample_fps = (self.window_samples as f64 * 1000.0) / elapsed as f64;
            self.window_started_ms = now_ms;
            self.window_samples = 0;
        }
    }

    /// 记录一次视频模式采集结果:用于定位多屏掉帧出在采集/编码耗时还是无新帧/无变化。
    fn record_video_sample(
        &mut self,
        display_index: usize,
        now_ms: u64,
        drained: u32,
        poll_ms: u64,
        emitted: bool,
        empty: bool,
    ) {
        self.record_sample(now_ms, drained);
        *self.display_samples.entry(display_index).or_insert(0) += 1;
        if emitted {
            *self.display_changed.entry(display_index).or_insert(0) += 1;
        }
        if empty {
            *self.display_empty.entry(display_index).or_insert(0) += 1;
        }
        *self.display_poll_ms_sum.entry(display_index).or_insert(0) += poll_ms;
        let peak = self.display_poll_ms_max.entry(display_index).or_insert(0);
        *peak = (*peak).max(poll_ms);
    }

    /// 显示器布局变化或屏数减少时更新屏数,顺手裁掉越界屏的最新帧。
    fn set_display_count(&mut self, count: usize) {
        self.display_count = count;
        self.queued.retain(|index, _| *index < count);
    }

    /// 取走某块屏的最新变化帧;每次取帧同时为消费者租约续期。
    fn take(&mut self, display_index: Option<usize>, fallback_display_count: usize) -> Value {
        self.take_at(display_index, fallback_display_count, now_ms())
    }

    /// 带显式时间戳的取帧实现,供租约逻辑做确定性单测。
    fn take_at(
        &mut self,
        display_index: Option<usize>,
        fallback_display_count: usize,
        now_ms: u64,
    ) -> Value {
        self.touch_consumer_at(now_ms);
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
            "streamMode": self.stream_mode,
            "videoMode": self.video_mode,
            "generation": self.generation,
            "queuedFrames": self.queued.len(),
            "queuedDisplays": self.queued.keys().copied().collect::<Vec<_>>(),
            "displayCount": self.display_count,
            "activeCaptures": self.active_captures,
            "streamRebuilds": self.stream_rebuilds,
            "privacyPaused": self.privacy_paused,
            "lastError": self.last_error,
            "captures": self.captures,
            "changedFrames": self.changed_frames,
            "drainedFrames": self.drained_frames,
            "sampleFps": self.sample_fps,
            "lastCaptureMs": self.last_capture_ms,
            "lastChangeMs": self.last_change_ms,
            "consumerLeaseMs": STREAM_CONSUMER_LEASE_MS,
            "lastConsumerMs": self.last_consumer_ms,
            "displayStats": self.display_samples.iter().map(|(index, samples)| {
                let changed = self.display_changed.get(index).copied().unwrap_or(0);
                let sum_ms = self.display_poll_ms_sum.get(index).copied().unwrap_or(0);
                let max_ms = self.display_poll_ms_max.get(index).copied().unwrap_or(0);
                let empty = self.display_empty.get(index).copied().unwrap_or(0);
                json!({
                    "index": index,
                    "samples": samples,
                    "emitted": changed,
                    "empty": empty,
                    "avgPollMs": if *samples > 0 { (sum_ms as f64) / (*samples as f64) } else { 0.0 },
                    "maxPollMs": max_ms,
                })
            }).collect::<Vec<_>>(),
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
    // 跨网络重连租约心跳:网页断网期间只续约、不取走最新帧,原生引擎持续采集且断线前
    // 最后一帧留在帧槽里;页面卸载/崩溃不再续约时仍由 15 秒租约自动停采。
    if lower == "watch-engine:touch" {
        return Some(touch());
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
    // 30fps 连续视频流模式:视频帧由原生引擎按 33ms 采样/发布,JPEG 编码,其余隐私/租约/
    // 布局重建边界与变化帧流完全一致;同一会话内重复开启只确认状态。
    if lower == "watch-engine:video-start" {
        return Some(start_video(None));
    }
    if lower.starts_with("watch-engine:video-start:") {
        let session = trimmed
            .get("watch-engine:video-start:".len()..)
            .unwrap_or("")
            .trim();
        if !valid_session_id(session) {
            return Some(Err("后台看屏会话标识无效".to_string()));
        }
        return Some(start_video(Some(session)));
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
    start_with_mode(session, false)
}

fn start_video(session: Option<&str>) -> Result<Value, String> {
    start_with_mode(session, true)
}

fn start_with_mode(session: Option<&str>, video: bool) -> Result<Value, String> {
    let session = session.unwrap_or("default");
    {
        let mut state = lock_engine();
        if video {
            state.start_video(session);
        } else {
            state.start(session);
        }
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

fn touch() -> Result<Value, String> {
    let mut state = lock_engine();
    state.touch_consumer_at(now_ms());
    Ok(state.status_value())
}

fn take_next(display_index: Option<usize>) -> Result<Value, String> {
    let mut state = lock_engine();
    // 引擎已经拿到显示器数量时不再枚举显示器:多屏 30fps 取帧每拍都会调用两次本函数,
    // 每次走 EnumDisplayMonitors 会把 8ms 取帧节拍拖慢一倍,造成两屏交替串行取帧时掉帧。
    // 只有引擎还没测出显示器数量时才需要回落到系统枚举结果。
    if state.display_count > 0 {
        return Ok(state.take(display_index, 0));
    }
    let fallback_count = crate::remote::capture::list_monitors()
        .len()
        .min(MAX_ENGINE_DISPLAYS);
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

fn layout_signature(monitors: &[crate::remote::capture::MonitorDescriptor]) -> Vec<(usize, String, i32, i32)> {
    monitors
        .iter()
        .take(MAX_ENGINE_DISPLAYS)
        .map(|monitor| (monitor.index, monitor.name.clone(), monitor.width, monitor.height))
        .collect()
}

#[cfg(target_os = "windows")]
#[link(name = "winmm")]
extern "system" {
    fn timeBeginPeriod(u_period: u32) -> u32;
    fn timeEndPeriod(u_period: u32) -> u32;
}



struct VideoWorker {
    stop: Arc<AtomicBool>,
    ok: Arc<AtomicBool>,
    error: Arc<Mutex<Option<String>>>,
    handle: Option<thread::JoinHandle<()>>,
}

impl VideoWorker {
    fn stop_now(&mut self) {
        self.stop.store(true, Ordering::Release);
        if let Some(handle) = self.handle.take() {
            let _ = handle.join();
        }
    }

    fn is_finished(&self) -> bool {
        self.handle
            .as_ref()
            .map(|handle| handle.is_finished())
            .unwrap_or(true)
    }
}

struct VideoWorkerPool {
    workers: BTreeMap<usize, VideoWorker>,
}

impl VideoWorkerPool {
    fn new() -> Self {
        Self {
            workers: BTreeMap::new(),
        }
    }

    fn stop_index(&mut self, index: usize) {
        if let Some(mut worker) = self.workers.remove(&index) {
            worker.stop_now();
        }
    }

    fn stop_all(&mut self) {
        let workers = std::mem::take(&mut self.workers);
        for (_, mut worker) in workers {
            worker.stop_now();
        }
    }

    fn prune_finished(&mut self) {
        let finished: Vec<usize> = self
            .workers
            .iter()
            .filter(|(_, worker)| worker.is_finished())
            .map(|(index, _)| *index)
            .collect();
        for index in finished {
            self.stop_index(index);
        }
    }

    fn active_count(&self) -> usize {
        self.workers
            .values()
            .filter(|worker| worker.ok.load(Ordering::Acquire))
            .count()
    }

    fn first_error(&self) -> Option<String> {
        self.workers
            .values()
            .filter_map(|worker| worker.error.lock().ok().and_then(|guard| guard.clone()))
            .next()
    }
}

/// 单屏 30fps 采集线程:每块屏一条独立 WGC 会话与编码线程,多屏可以同时各跑 30fps
/// (单线程串行采样两屏时每屏约 14ms,两屏 28ms 已经吃掉全部 30ms 预算,系统稍有抖动就掉帧)。
fn video_capture_worker_loop(
    display_index: usize,
    generation: u64,
    stop: Arc<AtomicBool>,
    ok: Arc<AtomicBool>,
    error: Arc<Mutex<Option<String>>>,
) {
    #[cfg(target_os = "windows")]
    unsafe {
        use windows::Win32::System::Threading::{
            GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_HIGHEST,
        };
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    }
    let mut stream: Option<crate::desktop_computer::WatchCaptureStream> = None;
    let mut next_due = Instant::now();
    let mut retry_after: Option<Instant> = None;
    let mut last_error: Option<String> = None;
    loop {
        if stop.load(Ordering::Acquire) {
            break;
        }
        let still_active = {
            let state = lock_engine();
            state.active && state.video_mode && state.generation == generation
        };
        if !still_active {
            break;
        }
        if !crate::computer_control_enabled() {
            ok.store(false, Ordering::Release);
            stream = None;
            thread::sleep(Duration::from_millis(30));
            next_due = Instant::now();
            continue;
        }
        if let Some(reason) = crate::desktop_privacy::video_shield_reason() {
            if last_error.as_deref() != Some(reason.as_str()) {
                last_error = Some(reason.clone());
                if let Ok(mut guard) = error.lock() {
                    *guard = Some(reason);
                }
            }
            ok.store(false, Ordering::Release);
            stream = None;
            thread::sleep(Duration::from_millis(20));
            next_due = Instant::now();
            continue;
        }
        let now = Instant::now();
        if now < next_due {
            let wait = (next_due - now).min(Duration::from_millis(20));
            thread::sleep(wait);
            continue;
        }
        if stream.is_none() {
            if let Some(until) = retry_after {
                if Instant::now() < until {
                    thread::sleep(Duration::from_millis(30));
                    continue;
                }
            }
            match crate::desktop_computer::WatchCaptureStream::open_video(display_index) {
                Ok(opened) => {
                    stream = Some(opened);
                    retry_after = None;
                    last_error = None;
                    if let Ok(mut guard) = error.lock() {
                        *guard = None;
                    }
                }
                Err(failure) => {
                    ok.store(false, Ordering::Release);
                    last_error = Some(failure.message.clone());
                    if let Ok(mut guard) = error.lock() {
                        *guard = Some(failure.message);
                    }
                    retry_after = Some(Instant::now() + Duration::from_millis(STREAM_OPEN_RETRY_MS));
                    thread::sleep(Duration::from_millis(40));
                    next_due = Instant::now();
                    continue;
                }
            }
        }
        let sample_start = Instant::now();
        // 固定节拍:在上一拍到点时刻上加采样间隔,而不是在“本轮真正开始采样”的时刻上加。
        // 每拍前的隐私判定/唤醒约花 3-5ms,若每次跟着实际开始时刻重排,采样周期会被拖长约 4ms,
        // 两屏容易掉到 30 帧/秒边缘;按原到点时刻推进可把平均周期稳定拉回设定值。
        let interval = Duration::from_millis(VIDEO_SAMPLE_INTERVAL_MS);
        let scheduled_next = next_due + interval;
        next_due = if scheduled_next > sample_start {
            scheduled_next
        } else {
            sample_start + interval
        };
        let poll_started = Instant::now();
        let polled = match stream.as_mut() {
            Some(capture) => capture.poll_latest(),
            None => Ok(None),
        };
        let poll_ms = poll_started.elapsed().as_millis() as u64;
        match polled {
            Ok(Some(sample)) => {
                ok.store(true, Ordering::Release);
                let emitted = sample.changed && sample.has_image;
                let mut state = lock_engine();
                if state.active && state.video_mode && state.generation == generation {
                    if emitted {
                        state.enqueue(display_index, sample.value);
                    }
                    state.record_video_sample(
                        display_index,
                        now_ms(),
                        sample.drained_frames,
                        poll_ms,
                        emitted,
                        false,
                    );
                }
            }
            Ok(None) => {
                ok.store(true, Ordering::Release);
                let mut state = lock_engine();
                if state.active && state.video_mode && state.generation == generation {
                    state.record_video_sample(display_index, now_ms(), 0, poll_ms, false, true);
                }
            }
            Err(failure) => {
                ok.store(false, Ordering::Release);
                stream = None;
                last_error = Some(failure.message.clone());
                if let Ok(mut guard) = error.lock() {
                    *guard = Some(failure.message);
                }
                retry_after = Some(Instant::now() + Duration::from_millis(STREAM_OPEN_RETRY_MS));
                thread::sleep(Duration::from_millis(20));
                next_due = Instant::now();
            }
        }
    }
    ok.store(false, Ordering::Release);
}

/// 30fps 连续视频流模式:所有显示器(最多前 16 块)各一条采集线程并发 30fps,主线程只做租约、
/// 隐私、布局核对与线程池重建,不再在单线程里串行采样多屏。
fn run_video_engine(generation: u64) {
    let mut high_res = false;
    #[cfg(target_os = "windows")]
    {
        unsafe { timeBeginPeriod(1) };
        high_res = true;
    }
    crate::desktop_privacy::set_password_watch_active(true);
    let mut pool = VideoWorkerPool::new();
    let mut layout: Option<Vec<(usize, String, i32, i32)>> = None;
    let mut last_layout_check: Option<Instant> = None;
    loop {
        let (active, video_mode, current_generation) = {
            let mut state = lock_engine();
            let _ = state.stop_expired_consumer(now_ms());
            (state.active, state.video_mode, state.generation)
        };
        if !active || !video_mode || current_generation != generation {
            break;
        }
        if !crate::computer_control_enabled() {
            pool.stop_all();
            layout = None;
            last_layout_check = None;
            let mut state = lock_engine();
            if state.active && state.video_mode && state.generation == generation {
                state.active_captures = 0;
                state.set_display_count(0);
                state.queued.clear();
                state.privacy_paused = false;
                state.last_error = Some(
                    "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」"
                        .to_string(),
                );
            }
            thread::sleep(Duration::from_millis(40));
            continue;
        }
        if let Some(reason) = crate::desktop_privacy::video_shield_reason() {
            pool.stop_all();
            layout = None;
            last_layout_check = None;
            let mut state = lock_engine();
            if state.active && state.video_mode && state.generation == generation {
                state.active_captures = 0;
                state.privacy_paused = true;
                state.queued.clear();
                state.last_error = Some(reason);
            }
            thread::sleep(Duration::from_millis(40));
            continue;
        }
        let now = Instant::now();
        let layout_due = layout.is_none()
            || last_layout_check
                .map(|checked| {
                    now.duration_since(checked) >= Duration::from_millis(STREAM_LAYOUT_CHECK_MS)
                })
                .unwrap_or(true);
        if layout_due {
            last_layout_check = Some(now);
            let monitors = crate::remote::capture::list_monitors();
            let current = layout_signature(&monitors);
            if layout.as_ref() != Some(&current) {
                pool.stop_all();
                let mut state = lock_engine();
                if state.active && state.video_mode && state.generation == generation {
                    state.stream_rebuilds = state.stream_rebuilds.saturating_add(1);
                    state.set_display_count(current.len());
                    state.queued.clear();
                }
                layout = Some(current);
            }
        }
        let display_count = layout.as_ref().map(Vec::len).unwrap_or(0);
        if display_count == 0 {
            pool.stop_all();
            let mut state = lock_engine();
            if state.active && state.video_mode && state.generation == generation {
                state.active_captures = 0;
                state.privacy_paused = false;
                state.last_error = Some("没有可用显示器".to_string());
            }
            thread::sleep(Duration::from_millis(40));
            continue;
        }
        let stale: Vec<usize> = pool
            .workers
            .keys()
            .copied()
            .filter(|index| *index >= display_count)
            .collect();
        for index in stale {
            pool.stop_index(index);
        }
        pool.prune_finished();
        for index in 0..display_count {
            if !pool.workers.contains_key(&index) {
                let stop = Arc::new(AtomicBool::new(false));
                let ok = Arc::new(AtomicBool::new(false));
                let error = Arc::new(Mutex::new(None::<String>));
                let spawned = thread::Builder::new()
                    .name(format!("ihui-video-display-{index}"))
                    .spawn({
                        let stop = Arc::clone(&stop);
                        let ok = Arc::clone(&ok);
                        let error = Arc::clone(&error);
                        move || video_capture_worker_loop(index, generation, stop, ok, error)
                    });
                match spawned {
                    Ok(handle) => {
                        pool.workers.insert(
                            index,
                            VideoWorker {
                                stop,
                                ok,
                                error,
                                handle: Some(handle),
                            },
                        );
                    }
                    Err(failure) => {
                        log::warn!("[watch-engine] 启动显示器 {index} 的 30fps 采集线程失败: {failure}");
                    }
                }
            }
        }
        let active_captures = pool.active_count();
        let first_error = pool.first_error();
        let mut state = lock_engine();
        if state.active && state.video_mode && state.generation == generation {
            state.active_captures = active_captures;
            state.privacy_paused = false;
            state.last_error = first_error;
            state.set_display_count(display_count);
        }
        thread::sleep(Duration::from_millis(15));
    }
    pool.stop_all();
    crate::desktop_privacy::set_password_watch_active(false);
    #[cfg(target_os = "windows")]
    if high_res {
        unsafe { timeEndPeriod(1) };
    }
}
fn engine_loop() {
    crate::desktop_privacy::ensure_video_password_watch();
    // 30fps 视频流是近实时采集:普通线程优先级下系统繁忙时容易错过 30ms 采样窗口(实测会掉到 24-27fps);
    // 提到 HIGHEST 只影响这一条采集线程的调度优先级,不改变其他线程/进程行为。
    #[cfg(target_os = "windows")]
    unsafe {
        use windows::Win32::System::Threading::{
            GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_HIGHEST,
        };
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    }
    let mut streams: BTreeMap<usize, crate::desktop_computer::WatchCaptureStream> = BTreeMap::new();
    let mut last_samples: BTreeMap<usize, Instant> = BTreeMap::new();
    let mut retry_after: BTreeMap<usize, Instant> = BTreeMap::new();
    let mut stream_errors: BTreeMap<usize, String> = BTreeMap::new();
    let mut layout: Option<Vec<(usize, String, i32, i32)>> = None;
    let mut last_layout_check: Option<Instant> = None;
    let mut streamed_generation: u64 = 0;
    let mut video_display_index: Option<usize> = None;
    let mut streamed_video_mode = false;
    let mut high_res_timer = false;
    loop {
        let (video_mode_active, video_generation) = {
            let mut state = lock_engine();
            let _ = state.stop_expired_consumer(now_ms());
            (state.active && state.video_mode, state.generation)
        };
        crate::desktop_privacy::set_password_watch_active(video_mode_active);
        if video_mode_active {
            // 视频模式交给独立采集线程池:每块屏一条线程并发 30fps,这里负责清掉变化帧流状态并守到模式结束。
            if !streams.is_empty() || layout.is_some() {
                streams.clear();
                last_samples.clear();
                retry_after.clear();
                stream_errors.clear();
                layout = None;
                last_layout_check = None;
            }
            streamed_generation = video_generation;
            run_video_engine(video_generation);
            crate::desktop_privacy::set_password_watch_active(false);
            continue;
        }
        // 视频流模式改为直接睡到下一拍到期时刻:原来固定睡 1ms 再回来轮询,
        // Windows 下每轮睡眠+加锁实际约 1.9ms,8 轮就把 30ms 节拍拖成 36ms(掉到 27fps)。
        let wait = if video_mode_active {
            let interval = Duration::from_millis(VIDEO_SAMPLE_INTERVAL_MS);
            last_samples
                .values()
                .filter_map(|sample| interval.checked_sub(sample.elapsed()))
                .min()
                .map(|remaining| remaining.max(Duration::from_millis(1)))
                .unwrap_or(Duration::from_millis(4))
        } else {
            Duration::from_millis(LOOP_SLEEP_MS)
        };
        thread::sleep(wait);
        let (active, generation, video_mode) = {
            let mut state = lock_engine();
            // 页面卸载/退出登录/崩溃后不再有 `watch-engine:next`:租约过期立即停采,
            // 下面统一走 !active 分支释放持久 WGC 会话与队列,避免后台持续截屏。
            let _ = state.stop_expired_consumer(now_ms());
            (state.active, state.generation, state.video_mode)
        };
        // 30fps 视频流用 1ms 细粒度睡眠对齐 33ms 采样节拍;Windows 默认 15.6ms
        // 定时器粒度在无浏览器进程拉高精度时会把 1ms 睡眠放大成 15ms。
        #[cfg(target_os = "windows")]
        {
            let wants_high_res = active && video_mode;
            if wants_high_res && !high_res_timer {
                unsafe { timeBeginPeriod(1) };
                high_res_timer = true;
            } else if !wants_high_res && high_res_timer {
                unsafe { timeEndPeriod(1) };
                high_res_timer = false;
            }
        }
        let sample_interval_ms = if video_mode {
            VIDEO_SAMPLE_INTERVAL_MS
        } else {
            STREAM_SAMPLE_INTERVAL_MS
        };
        if !active {
            if !streams.is_empty() || layout.is_some() {
                streams.clear();
                last_samples.clear();
                retry_after.clear();
                stream_errors.clear();
                layout = None;
                last_layout_check = None;
            }
            streamed_generation = generation;
            let mut state = lock_engine();
            if !state.active {
                state.active_captures = 0;
            }
            continue;
        }
        if streamed_generation != generation {
            streams.clear();
            last_samples.clear();
            retry_after.clear();
            stream_errors.clear();
            layout = None;
            last_layout_check = None;
            streamed_generation = generation;
        }
        if !crate::computer_control_enabled() {
            streams.clear();
            last_samples.clear();
            retry_after.clear();
            stream_errors.clear();
            let mut state = lock_engine();
            if state.active && state.generation == generation {
                state.active_captures = 0;
                state.set_display_count(0);
                state.queued.clear();
                state.privacy_paused = false;
                state.last_error = Some(
                    "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」"
                        .to_string(),
                );
            }
            continue;
        }
        // 视频模式下前台应用/标题仍每帧立即判定(毫秒级);密码框焦点由独立巡查线程每 150ms 更新原子结果,
        // 采集线程不再被 UI Automation 跨进程查询阻塞,避免偶发十几毫秒停顿把 30fps 节拍吃掉。
        let privacy_reason = if video_mode {
            crate::desktop_privacy::video_shield_reason()
        } else {
            crate::desktop_privacy::active_shield_reason()
        };
        if let Some(reason) = privacy_reason {
            streams.clear();
            last_samples.clear();
            retry_after.clear();
            stream_errors.clear();
            layout = None;
            last_layout_check = None;
            let mut state = lock_engine();
            if state.active && state.generation == generation {
                state.active_captures = 0;
                state.privacy_paused = true;
                state.queued.clear();
                state.last_error = Some(reason);
            }
            continue;
        }
        let now = Instant::now();
        let layout_due = layout.is_none()
            || last_layout_check
                .map(|checked| {
                    now.duration_since(checked) >= Duration::from_millis(STREAM_LAYOUT_CHECK_MS)
                })
                .unwrap_or(true);
        if layout_due {
            last_layout_check = Some(now);
        let monitors = crate::remote::capture::list_monitors();
        let video_target = if video_mode {
            Some(
                crate::desktop_computer::foreground_display_index(&monitors)
                    .unwrap_or(0),
            )
        } else {
            None
        };
        let current = layout_signature(&monitors);
            let layout_changed = layout.as_ref() != Some(&current);
            let target_changed = video_mode && video_display_index != video_target;
            let mode_changed = streamed_video_mode != video_mode;
            if layout_changed || target_changed || mode_changed {
                streams.clear();
                last_samples.clear();
                retry_after.clear();
                stream_errors.clear();
                video_display_index = video_target;
                streamed_video_mode = video_mode;
                let mut state = lock_engine();
                if state.active && state.generation == generation {
                    state.stream_rebuilds = state.stream_rebuilds.saturating_add(1);
                    // 30fps 视频模式按前台窗口所在单屏输出(队列键 0),其余屏仍走变化帧模式。
                    let effective = if video_mode { 1 } else { current.len() };
                    state.set_display_count(effective);
                    state.queued.clear();
                }
                layout = Some(current);
            }
        }
        let display_count = if video_mode {
            1
        } else {
            layout.as_ref().map(Vec::len).unwrap_or(0)
        };
        if display_count == 0 {
            let mut state = lock_engine();
            if state.active && state.generation == generation {
                state.active_captures = 0;
                state.privacy_paused = false;
                state.last_error = Some("没有可用显示器".to_string());
            }
            continue;
        }
        let mut privacy_reason: Option<String> = None;
        let mut control_required: Option<String> = None;
        for index in 0..display_count {
            if !engine_is_current(generation) {
                break;
            }
            if !streams.contains_key(&index) {
                if let Some(until) = retry_after.get(&index) {
                    if Instant::now() < *until {
                        continue;
                    }
                }
                let opened = if video_mode {
                    crate::desktop_computer::WatchCaptureStream::open_video(
                        video_display_index.unwrap_or(0),
                    )
                } else {
                    crate::desktop_computer::WatchCaptureStream::open(index)
                };
                match opened {
                    Ok(stream) => {
                        streams.insert(index, stream);
                        retry_after.remove(&index);
                        stream_errors.remove(&index);
                        last_samples.insert(
                            index,
                            Instant::now() - Duration::from_millis(sample_interval_ms),
                        );
                    }
                    Err(error) if error.code == "PRIVACY_SHIELDED" => {
                        privacy_reason = Some(error.message);
                        break;
                    }
                    Err(error) if error.code == "COMPUTER_CONTROL_REQUIRED" => {
                        control_required = Some(error.message);
                        break;
                    }
                    Err(error) => {
                        retry_after.insert(
                            index,
                            Instant::now() + Duration::from_millis(STREAM_OPEN_RETRY_MS),
                        );
                        stream_errors.insert(index, error.message);
                        continue;
                    }
                }
            }
            let due = last_samples
                .get(&index)
                .map(|sampled| {
                    sampled.elapsed() >= Duration::from_millis(sample_interval_ms)
                })
                .unwrap_or(true);
            if !due {
                continue;
            }
            last_samples.insert(index, Instant::now());
            let polled = match streams.get_mut(&index) {
                Some(stream) => stream.poll_latest(),
                None => continue,
            };
            match polled {
                Ok(Some(sample)) => {
                    let mut state = lock_engine();
                    if state.active && state.generation == generation {
                        if sample.changed && sample.has_image {
                            state.enqueue(index, sample.value);
                        }
                        state.record_sample(now_ms(), sample.drained_frames);
                        stream_errors.remove(&index);
                    }
                }
                Ok(None) => {}
                Err(error) if error.code == "PRIVACY_SHIELDED" => {
                    privacy_reason = Some(error.message);
                    break;
                }
                Err(error) if error.code == "COMPUTER_CONTROL_REQUIRED" => {
                    control_required = Some(error.message);
                    break;
                }
                Err(error) => {
                    streams.remove(&index);
                    last_samples.remove(&index);
                    retry_after.insert(
                        index,
                        Instant::now() + Duration::from_millis(STREAM_OPEN_RETRY_MS),
                    );
                    stream_errors.insert(index, error.message);
                }
            }
        }
        if let Some(reason) = privacy_reason {
            streams.clear();
            last_samples.clear();
            retry_after.clear();
            stream_errors.clear();
            layout = None;
            last_layout_check = None;
            let mut state = lock_engine();
            if state.active && state.generation == generation {
                state.active_captures = 0;
                state.privacy_paused = true;
                state.queued.clear();
                state.last_error = Some(reason);
            }
            continue;
        }
        if let Some(message) = control_required {
            streams.clear();
            last_samples.clear();
            retry_after.clear();
            stream_errors.clear();
            let mut state = lock_engine();
            if state.active && state.generation == generation {
                state.active_captures = 0;
                state.set_display_count(0);
                state.queued.clear();
                state.privacy_paused = false;
                state.last_error = Some(message);
            }
            continue;
        }
        let mut state = lock_engine();
        if state.active && state.generation == generation {
            state.active_captures = streams.len();
            state.privacy_paused = false;
            state.last_error = stream_errors.values().next().cloned();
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
        assert_eq!(status_value["streamMode"], Value::Bool(true));
        let touched = handle_action("watch-engine:touch").expect("touch action");
        assert_eq!(
            touched.expect("touch ok")["active"],
            Value::Bool(true)
        );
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
    fn video_start_action_rejects_bad_session_and_state_reports_video_mode() {
        // 全局 ENGINE 状态由 action_parser_accepts_* 独占,这里只验参数校验与状态机本身,
        // 避免两个用例并发操作全局引擎互相干扰。
        assert!(handle_action("watch-engine:video-start:bad session")
            .expect("video start action")
            .is_err());
        let mut state = EngineState::default();
        state.start("wc_video");
        assert_eq!(state.status_value()["videoMode"], Value::Bool(false));
        state.start_video("wc_video");
        let started = state.status_value();
        assert_eq!(started["active"], Value::Bool(true));
        assert_eq!(started["streamMode"], Value::Bool(true));
        assert_eq!(started["videoMode"], Value::Bool(true));
        state.stop();
        assert_eq!(state.status_value()["videoMode"], Value::Bool(false));
    }

    #[test]
    fn video_mode_and_change_stream_switch_restarts_generation_and_clears_queue() {
        let mut state = EngineState::default();
        state.start("wc_mode");
        assert!(!state.video_mode);
        let first_generation = state.generation;
        state.enqueue(0, changed_frame("change-frame", 0));

        state.start_video("wc_mode");
        assert!(state.video_mode);
        assert_eq!(state.generation, first_generation + 1);
        assert!(state.queued.is_empty());
        assert_eq!(state.status_value()["videoMode"], Value::Bool(true));

        // 同一会话同一模式重复开启只确认状态,不重建也不清队列。
        state.enqueue(0, changed_frame("video-frame", 0));
        state.start_video("wc_mode");
        assert_eq!(state.generation, first_generation + 1);
        assert_eq!(state.queued.len(), 1);

        // 切回普通变化帧流仍按新模式重建。
        state.start("wc_mode");
        assert!(!state.video_mode);
        assert_eq!(state.generation, first_generation + 2);
        assert!(state.queued.is_empty());
        state.stop();
        assert!(!state.video_mode);
        assert_eq!(state.status_value()["videoMode"], Value::Bool(false));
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
    fn layout_and_queue_cover_sixteen_displays_and_cap_at_sixteen() {
        let monitors: Vec<crate::remote::capture::MonitorDescriptor> = (0..17)
            .map(|index| crate::remote::capture::MonitorDescriptor {
                index,
                name: format!("DISPLAY{index}"),
                x: index as i32 * 1920,
                y: 0,
                width: 1920,
                height: 1080,
                work_x: 0,
                work_y: 0,
                work_width: 1920,
                work_height: 1040,
                dpi_x: 96,
                dpi_y: 96,
                scale_percent: 100,
                primary: index == 0,
            })
            .collect();
        let signature = layout_signature(&monitors);
        assert_eq!(signature.len(), MAX_ENGINE_DISPLAYS);
        assert_eq!(signature[3].0, 3);
        assert_eq!(signature[MAX_ENGINE_DISPLAYS - 1].0, MAX_ENGINE_DISPLAYS - 1);

        let mut state = EngineState::default();
        state.start("wc_sixteen");
        for index in 0..MAX_ENGINE_DISPLAYS {
            state.enqueue(index, changed_frame(&format!("display-{index}"), index));
        }
        assert_eq!(state.queued.len(), MAX_ENGINE_DISPLAYS);
        state.set_display_count(MAX_ENGINE_DISPLAYS);
        for index in 0..MAX_ENGINE_DISPLAYS {
            let frame = state.take(Some(index), MAX_ENGINE_DISPLAYS);
            assert_eq!(frame["screenshot"], json!(format!("display-{index}")));
            assert_eq!(frame["displayIndex"], json!(index));
            assert_eq!(frame["displayCount"], json!(MAX_ENGINE_DISPLAYS));
        }
        assert!(state.queued.is_empty());
    }

    #[test]
    fn consumer_lease_renews_on_take_and_expires_when_consumer_disappears() {
        let mut state = EngineState::default();
        state.start("wc_lease");
        let started = state.last_consumer_ms;
        assert_eq!(
            state.status_value()["consumerLeaseMs"],
            json!(STREAM_CONSUMER_LEASE_MS)
        );
        assert!(!state.consumer_lease_expired_at(started + STREAM_CONSUMER_LEASE_MS));
        assert!(state.consumer_lease_expired_at(started + STREAM_CONSUMER_LEASE_MS + 1));
        let renewed = started.saturating_add(10_000);
        state.take_at(None, 1, renewed);
        assert_eq!(state.last_consumer_ms, renewed);
        assert!(!state.consumer_lease_expired_at(renewed + STREAM_CONSUMER_LEASE_MS));
        assert!(state.stop_expired_consumer(renewed + STREAM_CONSUMER_LEASE_MS + 1));
        assert!(!state.active);
        assert_eq!(
            state.last_error.as_deref(),
            Some("后台看屏页面已停止取帧，原生引擎已自动停采")
        );
        assert!(!state.consumer_lease_expired_at(u64::MAX));
        assert!(state.queued.is_empty());
        let after = state.take_at(Some(0), 1, u64::MAX);
        assert_eq!(after["engineActive"], Value::Bool(false));
        assert_eq!(after["changed"], Value::Bool(false));
    }

    #[test]
    fn lease_touch_renews_without_consuming_queued_frame_across_reconnect() {
        let mut state = EngineState::default();
        state.start("wc_touch");
        let started = state.last_consumer_ms;
        state.enqueue(0, changed_frame("latest-before-outage", 0));
        let during_outage = started.saturating_add(12_000);
        state.touch_consumer_at(during_outage);
        assert_eq!(state.last_consumer_ms, during_outage);
        assert!(!state.stop_expired_consumer(during_outage + STREAM_CONSUMER_LEASE_MS));
        assert!(state.active);
        assert_eq!(state.queued.len(), 1);
        // 网页断网期间只续约不取帧,最新变化帧必须留到重连后的第一次取帧。
        let after_outage = during_outage + STREAM_CONSUMER_LEASE_MS;
        state.touch_consumer_at(after_outage);
        assert!(!state.stop_expired_consumer(after_outage + STREAM_CONSUMER_LEASE_MS - 1));
        let frame = state.take_at(None, 1, after_outage + 1_000);
        assert_eq!(frame["screenshot"], json!("latest-before-outage"));
        assert_eq!(frame["engineActive"], Value::Bool(true));
        assert!(state.queued.is_empty());
        // 页面卸载/崩溃后不再续约,租约仍按原时限自动停采。
        let last_touch = after_outage + 1_000;
        assert!(state.stop_expired_consumer(last_touch + STREAM_CONSUMER_LEASE_MS + 1));
        assert!(!state.active);
    }

    #[test]
    fn stream_status_tracks_samples_fps_and_prunes_removed_display() {
        let mut state = EngineState::default();
        state.start("wc_stream");
        let started = state.status_value();
        assert_eq!(started["streamMode"], Value::Bool(true));
        assert_eq!(started["sampleFps"], json!(0.0));
        state.enqueue(0, changed_frame("zero", 0));
        state.enqueue(1, changed_frame("one", 1));
        state.set_display_count(1);
        assert_eq!(state.queued.len(), 1);
        assert!(state.queued.contains_key(&0));
        state.record_sample(1000, 3);
        state.record_sample(1500, 1);
        state.record_sample(2100, 2);
        assert_eq!(state.captures, 3);
        assert_eq!(state.drained_frames, 6);
        assert!(state.sample_fps > 2.0 && state.sample_fps < 3.0);
        assert_eq!(state.status_value()["drainedFrames"], json!(6));
        state.stop();
        let stopped = state.status_value();
        assert_eq!(stopped["streamMode"], Value::Bool(false));
        assert_eq!(stopped["activeCaptures"], json!(0));
        assert_eq!(stopped["sampleFps"], json!(0.0));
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

    /// 真实 WGC 租约失活验收:取帧后不再消费,原生引擎应在租约到期后自动停采并释放全部会话。
    #[test]
    #[ignore = "需要真实桌面会话与 IHUI_DESKTOP_COMPUTER_CONTROL=1 / IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E=1"]
    fn real_engine_auto_stops_after_consumer_lease_expires() {
        if std::env::var("IHUI_DESKTOP_BACKGROUND_WATCH_REAL_E2E").as_deref() != Ok("1") {
            return;
        }
        assert!(
            crate::computer_control_enabled(),
            "真实引擎验收需要 IHUI_DESKTOP_COMPUTER_CONTROL=1"
        );
        start(Some("wc_real_lease_e2e")).expect("start real lease engine");
        let frame_deadline = Instant::now() + Duration::from_secs(20);
        let mut saw_frame = false;
        while Instant::now() < frame_deadline {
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
        assert!(
            saw_frame,
            "原生后台看屏引擎未在 20 秒内产出真实变化帧: {}",
            status()
        );

        // 最后一次 take_next 已续约;此后停止取帧,等待主循环按租约自动停采。
        let lease_deadline = Instant::now() + Duration::from_secs(25);
        let mut snapshot = status();
        while Instant::now() < lease_deadline {
            snapshot = status();
            if snapshot["active"].as_bool() == Some(false)
                && snapshot["activeCaptures"].as_u64() == Some(0)
            {
                break;
            }
            thread::sleep(Duration::from_millis(500));
        }
        if snapshot["active"].as_bool() == Some(true) {
            let _ = stop();
        }
        assert_eq!(
            snapshot["active"],
            Value::Bool(false),
            "租约到期后引擎仍在运行: {snapshot}"
        );
        assert_eq!(
            snapshot["activeCaptures"],
            json!(0),
            "租约到期后仍持有采集会话: {snapshot}"
        );
        assert_eq!(snapshot["streamMode"], Value::Bool(false));
        assert_eq!(
            snapshot["lastError"].as_str(),
            Some("后台看屏页面已停止取帧，原生引擎已自动停采")
        );
        let after = take_next(None).expect("take after lease stop");
        assert_eq!(after["engineActive"], Value::Bool(false));
        assert_eq!(after["changed"], Value::Bool(false));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
