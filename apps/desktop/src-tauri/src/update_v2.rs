// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 稳定 Launcher 的壳侧更新链（Windows 优先）。
//!
//! 原则：运行中的版本一个字节都不碰。
//! 1. 读 feed v2（兼容旧 Tauri feed）→ 灰度/撤版/回退/minSupported 判定
//! 2. 后台下载 zip 到 `updates/`，流式 sha256；minisign 验签（签名覆盖整包）
//!    解压校验后暂存到 `updates/staged/<ver>/`，不提前写进 `versions/`（单版本铁律：
//!    磁盘稳定态只保留当前已安装版本，重启交接瞬间才把暂存载荷搬进 `versions/<ver>`）
//! 3. 解压到 `updates/staged/<ver>.tmp-*`，逐文件比对 manifest sha256/大小 → 原子改名
//! 4. 只写 `state.pending` + `update-ready.json`，发 `update-v2` 事件，并把主窗口带到前台显示胶囊
//! 5. 全自动交棒：新前端提示 5 秒后自动保存草稿并调用 restart；壳侧同时武装 15 秒兜底自动重启，
//!    即使在线前端是旧版/未刷新也能自动广播 desktop-before-close 保存草稿、退出码 42 交 Launcher 切版本
//! 6. 壳侧每 15 分钟自检 feed 并在后台自动 stage，不依赖前端页面是否已加载新代码；
//!    用户点“一会再说”会把推迟版本持久化，前端与壳侧同时取消本轮自动重启
//!
//! 这里不弹进度窗、不调安装器；后台检查/下载/暂存绝不逼用户退出。

use base64::{engine::general_purpose::STANDARD, Engine as _};
use fs2::FileExt;
use ihui_launcher::feed::{self, Evaluation, Feed, Verdict};
use ihui_launcher::state::{
    app_exe, cleanup_versions, list_versions, now_secs, promote_staged_payload, staged_app_exe,
    staged_version_dir, State, STAGED_DIR, UPDATES_DIR,
};
use minisign_verify::{PublicKey, Signature};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

/// v2 更新包的信任锚（迁移期双钥匙）：
/// - A40E05DD769D7961：与 tauri.conf.json `plugins.updater.pubkey` 一致；0.1.98 起由它签 zip（届时 0.1.97 已双锚覆盖）；
/// - B5D7E67EA2B1DB08（08db）：2026-11-24 稳定 Launcher 至 0.1.96 的客户端钉死的旧锚。
/// 换锚顺序：0.1.97 的 zip 仍必须用 08db 签，否则只认旧锚的 0.1.96 客户端无法升级；等 0.1.97 覆盖后再把 0.1.98 起的 zip 切到 A40E。
const UPDATE_PUBKEYS_B64: [&str; 2] = [
    "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEE0MEUwNURENzY5RDc5NjEKUldSaGVaMTIzUVVPcE5aK29STWhYQ1ZzeGY1T00ycWhFbWpmSTl2OWN5ZjlkR2twMlBkakdJdlMK",
    "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEI1RDdFNjdFQTJCMURCMDgKUldRSTI3R2lmdWJYdFJuYXhoQ1pQekNOcUNKOUplWWQ1QVJPK25OakFrL2NmS0ZrREZDbThwbEUK",
];
const DEFAULT_FEED_URL: &str = "https://aizhs.top/desktop-feed.json";
/// 2027-01-02: 国内 fast 镜像的同路径更新源(与官方源逐字节一致，实测 ~70ms 稳定 200)。
/// 官方裸域走 Cloudflare 橙云隧道跨境回源，首跳 2~12s、偶发超时/502。
const FAST_FEED_MIRROR_URL: &str = "https://fast.aizhs.top:8443/desktop-feed.json";
const MAX_FEED_BYTES: u64 = 2 * 1024 * 1024;
// 2026-12-31:内置 Python 被控端运行时(remote-host)约 280MB/3892 文件随 v2 包分发,
// 加现有 node/cli/tool-host/wallboard 后总解压量可超过 500MB;上限放宽到能稳稳装下。
const MAX_ZIP_BYTES: u64 = 512 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED: u64 = 1536 * 1024 * 1024;
const MAX_FILE_BYTES: u64 = 512 * 1024 * 1024;
const MAX_ENTRIES: usize = 50_000;
const MIN_FREE_MARGIN: u64 = 120 * 1024 * 1024;
const RESTART_EXIT_CODE: i32 = 42;
const EVENT_NAME: &str = "update-v2";
const READY_FILE: &str = "update-ready.json";
/// 用户点“一会再说”的持久化记录：壳侧与前端都据此取消同一版本的本轮自动重启。
const AUTO_RESTART_DEFER_FILE: &str = "update-auto-restart-deferred.json";
/// 壳侧兜底自动重启等待：新前端 5 秒后会自己交棒；旧前端/页面卡住时由壳在 15 秒后接手。
const AUTO_RESTART_GRACE_SECS: u64 = 15;
/// 壳侧自动广播 desktop-before-close 后留给草稿落盘的窗口。
const AUTO_RESTART_SAVE_GRACE_MS: u64 = 800;
/// 壳侧自检更新：启动后稍等页面就绪再首查，此后每 15 分钟一轮（与前端检查互补）。
const AUTO_UPDATE_INITIAL_DELAY_SECS: u64 = 15;
const AUTO_UPDATE_INTERVAL_SECS: u64 = 15 * 60;
/// 更新漏斗的本地账本：不弹窗、不联网，供“更新没生效”时按事件链定位。
const TELEMETRY_FILE: &str = "update-telemetry.jsonl";

static STAGING: AtomicBool = AtomicBool::new(false);
/// 自动重启代际：新的一次武装/推迟/取消会让旧计时线程醒来后发现代际不匹配而退出。
static AUTO_RESTART_GEN: AtomicU64 = AtomicU64::new(0);
/// 单版本交接锁：GC 线程清理 versions/ 与 restart 交接 promote 互斥。
/// 否则 GC 重试循环恰好看到 pending 刚被搬进 versions/ 时，会在旧进程交棒前把它当旧目录删掉。
static SINGLE_VERSION_LOCK: Mutex<()> = Mutex::new(());

/// 更新链专用 HTTP 客户端构造器。debug 下允许指向本地自签名 feed/包做端到端演练；
/// release 永远走系统默认 TLS 校验，不受该开关影响。
fn update_client_builder() -> reqwest::ClientBuilder {
    let mut builder = reqwest::Client::builder();
    if cfg!(debug_assertions)
        && std::env::var("IHUI_UPDATE_INSECURE_TLS").ok().as_deref() == Some("1")
    {
        builder = builder.danger_accept_invalid_certs(true);
    }
    builder
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateStatus {
    pub supported: bool,
    pub current: String,
    /// none / update / rollback
    pub kind: String,
    pub available: Option<String>,
    /// 已经解压完成、只等重启；不是“正在下载”。
    pub ready: bool,
    pub mandatory: bool,
    pub requires_bootstrap: bool,
    /// 用户已点“一会再说”推迟当前待装版本：前端与壳侧都不能再自动重启，只保留手动入口。
    #[serde(default)]
    pub auto_restart_deferred: bool,
    pub notes: Option<String>,
    /// 本次待下载/已下载的 zip 包体（字节）。legacy feed 可能为 0，前端据此不显示分母。
    #[serde(default)]
    pub size: u64,
    pub reason: String,
}

impl UpdateStatus {
    fn unsupported(current: String, reason: impl Into<String>) -> Self {
        Self {
            supported: false,
            current,
            kind: "none".into(),
            available: None,
            ready: false,
            mandatory: false,
            requires_bootstrap: false,
            auto_restart_deferred: false,
            notes: None,
            size: 0,
            reason: reason.into(),
        }
    }

    fn none(current: String, reason: impl Into<String>) -> Self {
        Self {
            supported: true,
            current,
            kind: "none".into(),
            available: None,
            ready: false,
            mandatory: false,
            requires_bootstrap: false,
            auto_restart_deferred: false,
            notes: None,
            size: 0,
            reason: reason.into(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct UpdateEvent {
    phase: String,
    version: Option<String>,
    percent: Option<u8>,
    /// 已下载字节；只在 download 阶段有值。
    download_bytes: Option<u64>,
    /// 总包体；legacy feed 无 size 时为 None。
    total_bytes: Option<u64>,
    /// 本次下载的平均速率（字节/秒）；首片到货前为 0/None。
    bytes_per_second: Option<u64>,
    message: Option<String>,
    code: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ReadyMark {
    version: String,
    /// update / rollback
    kind: String,
    #[serde(default)]
    notes: Option<String>,
    /// 本次更新的 zip 包体（字节）；旧 ready 文件没有该字段时按 0。
    #[serde(default)]
    size: u64,
    #[serde(default)]
    mandatory: bool,
    at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AutoRestartDeferMark {
    version: String,
    #[serde(default)]
    at: u64,
}

fn auto_restart_defer_path(root: &Path) -> PathBuf {
    root.join(AUTO_RESTART_DEFER_FILE)
}

fn normalize_version(raw: &str) -> String {
    raw.trim().trim_start_matches('v').to_string()
}

fn read_auto_restart_defer(root: &Path) -> Option<AutoRestartDeferMark> {
    let bytes = fs::read(auto_restart_defer_path(root)).ok()?;
    serde_json::from_slice::<AutoRestartDeferMark>(&bytes)
        .ok()
        .filter(|mark| !normalize_version(&mark.version).is_empty())
}

fn is_auto_restart_deferred(root: &Path, version: &str) -> bool {
    let target = normalize_version(version);
    if target.is_empty() {
        return false;
    }
    read_auto_restart_defer(root)
        .map(|mark| normalize_version(&mark.version) == target)
        .unwrap_or(false)
}

fn write_auto_restart_defer(root: &Path, version: &str) -> Result<(), String> {
    let target = normalize_version(version);
    if target.is_empty() {
        return Ok(());
    }
    fs::create_dir_all(root).map_err(|e| format!("defer dir: {e}"))?;
    let path = auto_restart_defer_path(root);
    let tmp = root.join(format!(
        "{AUTO_RESTART_DEFER_FILE}.tmp-{}",
        std::process::id()
    ));
    let body = serde_json::to_vec(&AutoRestartDeferMark {
        version: target,
        at: now_secs(),
    })
    .map_err(|e| format!("defer json: {e}"))?;
    fs::write(&tmp, body).map_err(|e| format!("defer write: {e}"))?;
    if path.exists() {
        let _ = fs::remove_file(&path);
    }
    fs::rename(&tmp, &path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("defer rename: {e}")
    })
}

fn clear_auto_restart_defer(root: &Path) {
    let _ = fs::remove_file(auto_restart_defer_path(root));
}

/// 新版本就绪时清掉旧版本的推迟记录；只有同一版本仍被推迟时才保留。
fn prune_stale_auto_restart_defer(root: &Path, version: &str) {
    if let Some(mark) = read_auto_restart_defer(root) {
        if normalize_version(&mark.version) != normalize_version(version) {
            clear_auto_restart_defer(root);
        }
    }
}

struct Context {
    root: PathBuf,
    current: String,
    machine_id: String,
    launcher_version: String,
    /// Launcher 自动回滚后留下的已知坏版本：同一版本号不再自动推给用户，
    /// 否则会形成“下载→崩溃→回滚→再下载”的死亡循环。发布方修复后必须发新版本号。
    bad: Option<String>,
}

struct StageFlag;

impl Drop for StageFlag {
    fn drop(&mut self) {
        STAGING.store(false, Ordering::SeqCst);
    }
}

/// 跨进程 stage 互斥：AtomicBool 只挡得住同一个 payload 进程里的两次点击，
/// 挡不住两个实例/壳与设置页并发下载同一个版本。锁文件随进程退出自动释放。
struct StageLock {
    file: File,
}

impl StageLock {
    fn acquire(root: &Path) -> std::io::Result<Self> {
        let dir = root.join("updates");
        fs::create_dir_all(&dir)?;
        let file = OpenOptions::new()
            .create(true)
            .read(true)
            .write(true)
            .open(dir.join(".stage.lock"))?;
        file.try_lock_exclusive()?;
        Ok(Self { file })
    }
}

impl Drop for StageLock {
    fn drop(&mut self) {
        let _ = self.file.unlock();
    }
}

struct TempTree {
    path: PathBuf,
    keep: bool,
}

impl TempTree {
    fn new(path: PathBuf) -> Self {
        Self { path, keep: false }
    }
    fn keep(&mut self) {
        self.keep = true;
    }
}

impl Drop for TempTree {
    fn drop(&mut self) {
        if !self.keep {
            let _ = fs::remove_dir_all(&self.path);
        }
    }
}

// ---------------------------------------------------------------------------
// Tauri commands
// ---------------------------------------------------------------------------

/// 检查更新(launcher 上下文不可用时返回 unsupported,不假装成功)
#[tauri::command]
pub async fn update_v2_check(app: AppHandle) -> Result<UpdateStatus, String> {
    let ctx = match context(&app) {
        Ok(ctx) => ctx,
        Err(err) => {
            return Ok(UpdateStatus::unsupported(
                app.package_info().version.to_string(),
                err,
            ))
        }
    };
    let local = local_status(&ctx);
    if local.ready {
        // 本地已经 stage 好一版：仍然要联网看服务端有没有把这版撤掉。
        // 旧实现直接 return local，会让已下载的坏版本永远弹胶囊、永远装不上/退不掉。
        let pending = local.available.clone().unwrap_or_default();
        if let Ok(feed) = fetch_feed().await {
            let eval = feed.evaluate(
                &ctx.current,
                &ctx.launcher_version,
                &ctx.machine_id,
                platform_tag(),
            );
            append_log(
                &ctx.root,
                &format!(
                    "recheck-staged: pending={pending} feed={} verdict={} target={}",
                    feed.version,
                    eval.verdict.as_str(),
                    eval.version
                ),
            );
            let still_offered = matches!(eval.verdict, Verdict::Offer | Verdict::Rollback)
                && eval.version.trim_start_matches('v') == pending.trim_start_matches('v');
            if !still_offered {
                cancel_staged(
                    &ctx,
                    &format!(
                        "staged {pending} no longer offered: verdict={} target={}",
                        eval.verdict.as_str(),
                        eval.version
                    ),
                );
                return Ok(status_from_eval(&ctx, &eval));
            }
        }
        return Ok(local);
    }

    let feed = match fetch_feed().await {
        Ok(feed) => feed,
        Err(err) => {
            append_log(&ctx.root, &format!("check failed: {err}"));
            return Ok(UpdateStatus::none(ctx.current, err));
        }
    };
    let eval = feed.evaluate(
        &ctx.current,
        &ctx.launcher_version,
        &ctx.machine_id,
        platform_tag(),
    );
    append_log(
        &ctx.root,
        &format!(
            "check: current={} feed={} verdict={} reason={}",
            ctx.current,
            feed.version,
            eval.verdict.as_str(),
            eval.reason
        ),
    );
    if matches!(eval.verdict, Verdict::Offer)
        && ctx.bad.as_deref() == Some(eval.version.trim_start_matches('v'))
    {
        append_log(
            &ctx.root,
            &format!(
                "check: {} is known-bad after rollback; suppressed",
                eval.version
            ),
        );
        telemetry(&ctx.root, "check", &eval.version, "known-bad");
        return Ok(UpdateStatus::none(
            ctx.current.clone(),
            "known-bad version suppressed after rollback".to_string(),
        ));
    }
    telemetry(&ctx.root, "check", &eval.version, eval.verdict.as_str());
    Ok(status_from_eval(&ctx, &eval))
}

/// 启动后台暂存任务（前端命令与壳侧自动检查共用同一入口，互斥由 STAGING/StageLock 保证）。
fn begin_stage(app: &AppHandle) -> Result<(), String> {
    if STAGING.swap(true, Ordering::SeqCst) {
        return Err("already-staging".into());
    }
    let ctx = match context(app) {
        Ok(ctx) => ctx,
        Err(err) => {
            STAGING.store(false, Ordering::SeqCst);
            return Err(format!("context: {err}"));
        }
    };
    let lock = match StageLock::acquire(&ctx.root) {
        Ok(lock) => lock,
        Err(err) if err.kind() == std::io::ErrorKind::WouldBlock => {
            STAGING.store(false, Ordering::SeqCst);
            return Err("already-staging".into());
        }
        Err(err) => {
            STAGING.store(false, Ordering::SeqCst);
            return Err(format!("stage lock: {err}"));
        }
    };
    let app_for_task = app.clone();
    tauri::async_runtime::spawn(async move {
        let _lock = lock;
        let _flag = StageFlag;
        if let Err(err) = stage_inner(&app_for_task).await {
            let code = err.0.clone();
            let message = err.1.clone();
            if let Ok(ctx) = context(&app_for_task) {
                append_log(&ctx.root, &format!("stage failed [{code}]: {message}"));
                telemetry(&ctx.root, "stage-fail", "", &code);
                cleanup_parts(&ctx.root);
            }
            emit(
                &app_for_task,
                UpdateEvent {
                    phase: "error".into(),
                    version: None,
                    percent: None,
                    message: Some(message),
                    code: Some(code),
                    ..UpdateEvent::default()
                },
            );
        }
    });
    Ok(())
}

/// 立即返回，真正的下载/验签/解压在后台跑；界面只会在 ready 时出胶囊。
#[tauri::command]
pub async fn update_v2_stage(app: AppHandle) -> Result<(), String> {
    begin_stage(&app)
}

async fn auto_update_tick(app: &AppHandle) {
    let Ok(ctx) = context(app) else {
        return;
    };
    if local_status(&ctx).ready {
        return;
    }
    let feed = match fetch_feed().await {
        Ok(feed) => feed,
        Err(_) => return,
    };
    let eval = feed.evaluate(
        &ctx.current,
        &ctx.launcher_version,
        &ctx.machine_id,
        platform_tag(),
    );
    if !matches!(eval.verdict, Verdict::Offer | Verdict::Rollback) {
        return;
    }
    if matches!(eval.verdict, Verdict::Offer)
        && ctx.bad.as_deref() == Some(eval.version.trim_start_matches('v'))
    {
        return;
    }
    append_log(
        &ctx.root,
        &format!(
            "auto-check: offer {} verdict={}",
            eval.version,
            eval.verdict.as_str()
        ),
    );
    telemetry(&ctx.root, "auto-check", &eval.version, eval.verdict.as_str());
    if let Err(err) = begin_stage(app) {
        if err != "already-staging" {
            append_log(&ctx.root, &format!("auto-check: stage launch failed: {err}"));
        }
    }
}

/// 壳侧自检更新：即使在线前端停留在旧版本/旧页面，也能自动发现、后台暂存并在就绪后自动重启。
pub fn spawn_auto_update_loop(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(AUTO_UPDATE_INITIAL_DELAY_SECS));
        loop {
            tauri::async_runtime::block_on(auto_update_tick(&app));
            std::thread::sleep(Duration::from_secs(AUTO_UPDATE_INTERVAL_SECS));
        }
    });
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RollbackNotice {
    pub from: String,
    pub to: String,
    #[serde(default)]
    pub at: u64,
    #[serde(default)]
    pub reason: String,
}

/// 读取并删除 Launcher 写的自动回滚通知（一次性展示，避免每轮启动重复弹）。
#[tauri::command]
pub fn update_v2_take_rollback_notice(app: AppHandle) -> Result<Option<RollbackNotice>, String> {
    let ctx = context(&app)?;
    let path = ctx.root.join("rollback-notice.json");
    if !path.is_file() {
        return Ok(None);
    }
    let text = fs::read(&path).map_err(|e| format!("rollback notice: {e}"))?;
    let notice: RollbackNotice =
        serde_json::from_slice(&text).map_err(|e| format!("rollback notice json: {e}"))?;
    let _ = fs::remove_file(path);
    telemetry(&ctx.root, "rollback", &notice.to, "starts");
    Ok(Some(notice))
}

/// 返回本地更新准备状态(前端 flush 草稿/窗口状态后可交棒重启)
#[tauri::command]
pub fn update_v2_ready(app: AppHandle) -> Result<UpdateStatus, String> {
    let ctx = context(&app)?;
    Ok(local_status(&ctx))
}

/// 用户点“一会再说”：持久化推迟当前待装版本，并让壳侧已武装的兜底自动重启立即失效。
/// 手动重启入口仍可用；新版本号就绪时会自动清掉旧版本的推迟记录。
#[tauri::command]
pub fn update_v2_defer_auto_restart(app: AppHandle) -> Result<(), String> {
    let ctx = context(&app)?;
    let pending = State::load(&ctx.root)
        .ok()
        .and_then(|state| state.pending)
        .filter(|pending| pending != &ctx.current);
    let Some(pending) = pending else {
        return Ok(());
    };
    write_auto_restart_defer(&ctx.root, &pending)?;
    AUTO_RESTART_GEN.fetch_add(1, Ordering::SeqCst);
    append_log(&ctx.root, &format!("auto-restart: deferred version={pending}"));
    telemetry(&ctx.root, "auto-restart", &pending, "deferred");
    Ok(())
}

/// 前端已 flush 草稿/窗口状态后调用。Launcher 是父进程时用 42 交棒；
/// 没有 Launcher（开发/直接跑 payload）才回落到 Tauri 自带 restart。
#[tauri::command]
pub fn update_v2_restart(app: AppHandle) -> Result<(), String> {
    AUTO_RESTART_GEN.fetch_add(1, Ordering::SeqCst);
    let _ = crate::save_window_state(Some("main".to_string()), app.clone());
    let _ = crate::save_window_state(Some("admin".to_string()), app.clone());
    let launcher_alive = launcher_parent_alive();
    // 从 promote 之前一直持锁到进程退出（exit 42 / restart），GC 线程不得在交接窗口删版本目录。
    let _single_version_guard = if launcher_alive {
        Some(
            SINGLE_VERSION_LOCK
                .lock()
                .unwrap_or_else(std::sync::PoisonError::into_inner),
        )
    } else {
        None
    };
    if launcher_alive {
        if let Some(root) = install_root() {
            // 单版本铁律：暂存载荷在 updates/staged/<ver>，交棒前才搬入 versions/<ver>，
            // 让仍在用的旧 Launcher（只认 versions/<pending>）也能直接切到新版本。
            if let Ok(state) = State::load(&root) {
                if let Some(pending) = state.pending.clone() {
                    if pending != state.current {
                        match promote_staged_payload(&root, &pending) {
                            Ok(true) => append_log(
                                &root,
                                &format!("restart: promoted staged payload {pending}"),
                            ),
                            Ok(false) => {}
                            Err(err) => {
                                append_log(
                                    &root,
                                    &format!("restart: promote staged {pending} failed: {err}"),
                                );
                                telemetry(&root, "restart-promote", &pending, "failed");
                                return Err(format!("pending payload missing: {err}"));
                            }
                        }
                        if !app_exe(&root, &pending)
                            .map(|p| p.is_file())
                            .unwrap_or(false)
                        {
                            append_log(
                                &root,
                                &format!("restart: pending payload {pending} missing; abort"),
                            );
                            telemetry(&root, "restart-promote", &pending, "missing");
                            return Err("pending payload missing".into());
                        }
                    }
                }
            }
            clear_auto_restart_defer(&root);
            // 2026-12-31(更新后首击仍秒开):交棒给 Launcher 前写一次性标记，新版本即使
            // 沿老 Run 项透传 `--minimized` 也直接进入隐藏 broker 形态(纯原生轻壳+预暖池)，
            // 不再落成普通可见启动导致第一次外链点击冷建 WebView2。
            let _ = fs::write(root.join(".update-restart-broker"), now_secs().to_string());
            append_log(&root, "restart: handoff exit=42");
            telemetry(&root, "restart", "", "handoff");
        }
    }
    // 只有父 Launcher 还活着，42 才有人接。父进程已退出（用户关掉启动器、
    // 任务管理器结束、首启失败）时再 exit(42) 就是静默关窗，没人会拉起新版本。
    if launcher_alive {
        // Tauri 的 app.exit(code) 只是向事件循环投递 ExitRequested，事件循环退出后
        // 进程以常规路径结束（Windows 实测退出码恒为 0）——Launcher 会把 0 当作用户关窗
        // 直接退出，导致点“立即重启”后窗口消失却没有切换版本。交棒必须直接给真实退出码 42。
        app.cleanup_before_exit();
        std::process::exit(RESTART_EXIT_CODE);
    } else {
        if let Some(root) = install_root() {
            clear_auto_restart_defer(&root);
            append_log(
                &root,
                "restart: launcher parent missing, fallback app.restart",
            );
            telemetry(&root, "restart", "", "launcher-missing");
        }
        app.restart();
    }
    Ok(())
}

fn auto_restart_grace() -> Duration {
    // debug 构建允许用环境变量缩短等待做隔离实例端到端演练；release 固定 15 秒。
    if cfg!(debug_assertions) {
        if let Ok(raw) = std::env::var("IHUI_UPDATE_AUTO_RESTART_MS") {
            if let Ok(ms) = raw.trim().parse::<u64>() {
                return Duration::from_millis(ms.max(50));
            }
        }
    }
    Duration::from_secs(AUTO_RESTART_GRACE_SECS)
}

fn pending_matches_version(root: &Path, version: &str) -> bool {
    let target = normalize_version(version);
    State::load(root)
        .ok()
        .and_then(|state| state.pending)
        .map(|pending| normalize_version(&pending) == target)
        .unwrap_or(false)
}

/// 壳侧自动重启兜底：只负责把“就绪后自动交棒”从在线前端手里接管过来，
/// 不依赖当前页面是否已加载新版 JS。新前端 5 秒会先手动触发；本线程 15 秒后
/// 发现进程仍在（旧前端/页面卡死/未刷新）时自动广播保存草稿并交棒。
fn schedule_auto_restart(app: &AppHandle, version: &str) {
    let Some(root) = install_root() else {
        return;
    };
    let version = normalize_version(version);
    if version.is_empty() {
        return;
    }
    prune_stale_auto_restart_defer(&root, &version);
    if is_auto_restart_deferred(&root, &version) {
        append_log(
            &root,
            &format!("auto-restart: deferred skip version={version}"),
        );
        return;
    }
    let generation = AUTO_RESTART_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let grace = auto_restart_grace();
    let app = app.clone();
    append_log(
        &root,
        &format!(
            "auto-restart: armed version={version} grace_ms={}",
            grace.as_millis()
        ),
    );
    telemetry(&root, "auto-restart", &version, "armed");
    std::thread::spawn(move || {
        std::thread::sleep(grace);
        if AUTO_RESTART_GEN.load(Ordering::SeqCst) != generation {
            append_log(
                &root,
                &format!("auto-restart: canceled before fire version={version}"),
            );
            telemetry(&root, "auto-restart", &version, "canceled");
            return;
        }
        if is_auto_restart_deferred(&root, &version) {
            append_log(
                &root,
                &format!("auto-restart: skip deferred version={version}"),
            );
            telemetry(&root, "auto-restart", &version, "deferred");
            return;
        }
        if !pending_matches_version(&root, &version) {
            append_log(
                &root,
                &format!("auto-restart: skip pending-changed version={version}"),
            );
            telemetry(&root, "auto-restart", &version, "canceled");
            return;
        }
        let has_payload = staged_app_exe(&root, &version)
            .map(|path| path.is_file())
            .unwrap_or(false)
            || app_exe(&root, &version)
                .map(|path| path.is_file())
                .unwrap_or(false);
        if !has_payload {
            append_log(
                &root,
                &format!("auto-restart: skip payload-missing version={version}"),
            );
            telemetry(&root, "auto-restart", &version, "failed");
            return;
        }
        append_log(&root, &format!("auto-restart: firing version={version}"));
        telemetry(&root, "auto-restart", &version, "fire");
        // 先按既有桌面关闭约定通知所有窗口保存草稿（旧版前端也监听同一事件）。
        let _ = app.emit("desktop-before-close", ());
        std::thread::sleep(Duration::from_millis(AUTO_RESTART_SAVE_GRACE_MS));
        if AUTO_RESTART_GEN.load(Ordering::SeqCst) != generation
            || is_auto_restart_deferred(&root, &version)
        {
            append_log(
                &root,
                &format!("auto-restart: canceled before handoff version={version}"),
            );
            telemetry(&root, "auto-restart", &version, "canceled");
            return;
        }
        if let Err(err) = update_v2_restart(app.clone()) {
            append_log(
                &root,
                &format!("auto-restart: handoff failed version={version}: {err}"),
            );
            telemetry(&root, "auto-restart", &version, "failed");
        }
    });
}

#[cfg(windows)]
fn launcher_parent_alive() -> bool {
    if let Ok(pid) = std::env::var("IHUI_LAUNCHER_PID") {
        if let Ok(pid) = pid.parse::<u32>() {
            if pid_is_alive(pid) {
                return true;
            }
        }
    }
    // 2027-01-01: 安装目录里的 智汇AI.exe 启动器可能是旧构建(1.45.0 未注入
    // IHUI_LAUNCHER_PID)。此时不能误判为「没有 Launcher」走 app.restart 静默失效，
    // 否则 1.49.6/1.49.7 自动更新到 1.50.x 会卡在 `launcher parent missing, fallback
    // app.restart`。旧 Launcher 的 watch 循环本来就会接退出码 42，这里直接沿真实父进程
    // 判定，兼容全部旧 Launcher。
    launcher_parent_pid()
        .filter(|pid| pid_is_alive(*pid))
        .is_some()
}

#[cfg(windows)]
fn launcher_parent_pid() -> Option<u32> {
    use winapi::shared::minwindef::DWORD;
    use winapi::um::handleapi::{CloseHandle, INVALID_HANDLE_VALUE};
    use winapi::um::processthreadsapi::GetCurrentProcessId;
    use winapi::um::tlhelp32::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };

    let own = unsafe { GetCurrentProcessId() };
    let snapshot = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) };
    if snapshot == INVALID_HANDLE_VALUE {
        return None;
    }
    let mut entry: PROCESSENTRY32W = unsafe { std::mem::zeroed() };
    entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as DWORD;
    let mut found: Option<u32> = None;
    unsafe {
        if Process32FirstW(snapshot, &mut entry) != 0 {
            loop {
                if entry.th32ProcessID == own {
                    let len = entry
                        .szExeFile
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(entry.szExeFile.len());
                    let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                    if name.eq_ignore_ascii_case("智汇AI.exe")
                        || name.eq_ignore_ascii_case("ihui-launcher.exe")
                    {
                        let parent = entry.th32ParentProcessID;
                        if parent != 0 && parent != own {
                            found = Some(parent);
                        }
                    }
                    break;
                }
                if Process32NextW(snapshot, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snapshot);
    }
    found
}

#[cfg(windows)]
fn pid_is_alive(pid: u32) -> bool {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        GetExitCodeProcess, OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION,
    };

    if pid == 0 {
        return false;
    }
    // SAFETY: 只查询退出码，不写进程；句柄在返回前关闭。
    unsafe {
        let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
            return false;
        };
        let mut code = 0u32;
        let alive = GetExitCodeProcess(handle, &mut code).is_ok() && code == 259; // STILL_ACTIVE
        let _ = CloseHandle(handle);
        alive
    }
}

#[cfg(not(windows))]
fn launcher_parent_alive() -> bool {
    // 非 Windows 没有 Launcher 交接协议；保持原来的环境变量判定。
    std::env::var("IHUI_LAUNCHER_PID").is_ok()
}

/// 设置页“退回上一版”：只写 pending，下次启动/点胶囊时由 Launcher 切。
#[tauri::command]
pub fn update_v2_rollback(app: AppHandle) -> Result<UpdateStatus, String> {
    let ctx = context(&app)?;
    let mut state = State::load(&ctx.root).map_err(|e| format!("state: {e}"))?;
    if !state.request_manual_rollback() {
        return Err("no-previous-version".into());
    }
    state.save(&ctx.root).map_err(|e| format!("state: {e}"))?;
    let target = state.pending.clone().unwrap_or_default();
    write_ready(
        &ctx.root,
        &ReadyMark {
            version: target.clone(),
            kind: "rollback".into(),
            notes: Some("已准备好退回上一版，重启后生效。".into()),
            size: 0,
            mandatory: false,
            at: now_secs(),
        },
    );
    append_log(&ctx.root, &format!("manual rollback pending={target}"));
    telemetry(&ctx.root, "rollback-prepare", &target, "manual");
    Ok(local_status(&ctx))
}

// ---------------------------------------------------------------------------
// Staging
// ---------------------------------------------------------------------------

async fn stage_inner(app: &AppHandle) -> Result<(), (String, String)> {
    let ctx = context(app).map_err(|e| ("not-installed".into(), e))?;
    let feed = fetch_feed().await.map_err(|e| ("feed".into(), e))?;
    let eval = feed.evaluate(
        &ctx.current,
        &ctx.launcher_version,
        &ctx.machine_id,
        platform_tag(),
    );
    append_log(
        &ctx.root,
        &format!(
            "stage: verdict={} version={}",
            eval.verdict.as_str(),
            eval.version
        ),
    );

    match eval.verdict {
        Verdict::Offer => stage_offer(app, &ctx, &eval).await,
        Verdict::Rollback => stage_rollback(app, &ctx, &eval),
        Verdict::Excluded => Err(("rollout".into(), "当前机器不在灰度范围".into())),
        Verdict::UpToDate => Err(("up-to-date".into(), "已经是最新版本".into())),
        Verdict::Revoked => Err(("revoked".into(), "该版本已被撤版".into())),
        Verdict::NoPayload => Err(("no-payload".into(), "feed 没有当前平台载荷".into())),
        Verdict::Invalid => Err(("invalid-feed".into(), eval.reason)),
    }
}

fn stage_rollback(
    app: &AppHandle,
    ctx: &Context,
    eval: &Evaluation,
) -> Result<(), (String, String)> {
    let target = eval.version.clone();
    let exists = app_exe(&ctx.root, &target)
        .map(|p| p.is_file())
        .unwrap_or(false);
    if !exists {
        return Err((
            "rollback-missing".into(),
            format!("本地没有 {target} 版本目录"),
        ));
    }
    let mut state = State::load(&ctx.root).map_err(|e| ("state".into(), e.to_string()))?;
    if state.current == target {
        return Err(("up-to-date".into(), "当前已经是该版本".into()));
    }
    state.pending = Some(target.clone());
    state
        .save(&ctx.root)
        .map_err(|e| ("state".into(), e.to_string()))?;
    write_ready(
        &ctx.root,
        &ReadyMark {
            version: target.clone(),
            kind: "rollback".into(),
            notes: eval.notes.clone(),
            size: 0,
            mandatory: false,
            at: now_secs(),
        },
    );
    emit(
        app,
        UpdateEvent {
            phase: "ready".into(),
            version: Some(target.clone()),
            percent: None,
            message: Some("rollback ready".into()),
            code: None,
            ..UpdateEvent::default()
        },
    );
    present_ready_window(app, &target);
    schedule_auto_restart(app, &target);
    Ok(())
}

async fn stage_offer(
    app: &AppHandle,
    ctx: &Context,
    eval: &Evaluation,
) -> Result<(), (String, String)> {
    let payload = eval
        .payload
        .as_ref()
        .ok_or_else(|| ("no-payload".to_string(), "feed 没有 payload".to_string()))?;
    let target = eval.version.clone();
    if eval.requires_bootstrap {
        return Err((
            "launcher-too-old".into(),
            "需要先升级启动器；zip 更新不能自举 Launcher".into(),
        ));
    }
    if ctx.current == target {
        return Err(("up-to-date".into(), "已经是最新版本".into()));
    }
    if ctx.bad.as_deref() == Some(target.trim_start_matches('v')) {
        return Err((
            "known-bad".into(),
            "该版本已被 Launcher 自动回滚过，禁止再次暂存".into(),
        ));
    }
    if payload.size > MAX_ZIP_BYTES {
        return Err((
            "too-large".into(),
            format!("zip 超过 {}MB", MAX_ZIP_BYTES / 1024 / 1024),
        ));
    }
    let free = fs2::available_space(&ctx.root).map_err(|e| ("disk".into(), e.to_string()))?;
    if free
        < payload
            .size
            .saturating_mul(2)
            .saturating_add(MIN_FREE_MARGIN)
    {
        return Err((
            "disk-space".into(),
            "磁盘剩余空间不足（需要约 2 倍包体 + 120MB）".into(),
        ));
    }

    let updates = ctx.root.join("updates");
    fs::create_dir_all(&updates).map_err(|e| ("disk".into(), e.to_string()))?;
    let part = updates.join(format!("{target}.zip.part"));

    emit(
        app,
        UpdateEvent {
            phase: "download".into(),
            version: Some(target.clone()),
            percent: Some(0),
            download_bytes: Some(0),
            total_bytes: (payload.size > 0).then_some(payload.size),
            bytes_per_second: Some(0),
            message: None,
            code: None,
        },
    );
    append_log(&ctx.root, &format!("download: {target} {}", payload.url));
    telemetry(&ctx.root, "download", &target, "start");

    let client = update_client_builder()
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(600))
        .user_agent("IHUI-AI-Updater/0.1")
        .build()
        .map_err(|e| ("network".into(), e.to_string()))?;
    let started_at = Instant::now();
    let mut last_pct = 0u8;
    // 2026-12-31: 弱网断流（实测 87MB 下载到 40MB 被断）后不再整包从头再来：
    // 保留 .part，按 Range 只有服务端真回 206 才续传；服务端忽略 Range(200) 时
    // 自动退回整包重下。最多 4 次尝试，每次先校验总大小与全量 sha256，坏包绝不暂存。
    let digest = async {
        let max_attempts = 4_usize;
        let mut attempt = 0_usize;
        loop {
            attempt += 1;
            let existing = fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
            let resume_from = if payload.size > 0 && existing > 0 && existing < payload.size {
                existing
            } else {
                0
            };
            let mut request = client.get(&payload.url);
            if resume_from > 0 {
                request = request.header(
                    reqwest::header::RANGE,
                    format!("bytes={resume_from}-"),
                );
            }
            let mut response = match request.send().await {
                Ok(response) => response,
                Err(err) => {
                    if attempt >= max_attempts {
                        return Err(("network".to_string(), err.to_string()));
                    }
                    append_log(
                        &ctx.root,
                        &format!("download: retry {attempt}/{max_attempts} after send error: {err}"),
                    );
                    tokio::time::sleep(Duration::from_millis(800)).await;
                    continue;
                }
            };
            let status = response.status();
            let resumed = resume_from > 0 && status == reqwest::StatusCode::PARTIAL_CONTENT;
            if !status.is_success() {
                if attempt >= max_attempts {
                    return Err(("network".to_string(), format!("HTTP {status}")));
                }
                append_log(
                    &ctx.root,
                    &format!("download: retry {attempt}/{max_attempts} after HTTP {status}"),
                );
                tokio::time::sleep(Duration::from_millis(800)).await;
                continue;
            }
            let start_from = if resumed { resume_from } else { 0 };
            if start_from == 0 && existing > 0 {
                let _ = fs::remove_file(&part);
            }
            if let Some(len) = response.content_length() {
                let expected = if payload.size > 0 {
                    payload.size.saturating_sub(start_from)
                } else {
                    len
                };
                if payload.size > 0 && len != expected {
                    if attempt >= max_attempts {
                        return Err((
                            "size".to_string(),
                            format!("Content-Length {len} != feed size {expected}"),
                        ));
                    }
                    let _ = fs::remove_file(&part);
                    append_log(
                        &ctx.root,
                        &format!(
                            "download: retry {attempt}/{max_attempts} after Content-Length {len} != {expected}"
                        ),
                    );
                    tokio::time::sleep(Duration::from_millis(800)).await;
                    continue;
                }
            }
            let mut hasher = Sha256::new();
            if start_from > 0 {
                let mut existing_file = match File::open(&part) {
                    Ok(file) => file,
                    Err(_) => {
                        let _ = fs::remove_file(&part);
                        continue;
                    }
                };
                let mut buf = [0_u8; 64 * 1024];
                let mut read_total = 0_u64;
                loop {
                    let n = match existing_file.read(&mut buf) {
                        Ok(n) => n,
                        Err(err) => {
                            return Err(("disk".to_string(), err.to_string()));
                        }
                    };
                    if n == 0 {
                        break;
                    }
                    read_total = read_total.saturating_add(n as u64);
                    if read_total > start_from {
                        break;
                    }
                    hasher.update(&buf[..n]);
                }
                if read_total != start_from {
                    let _ = fs::remove_file(&part);
                    continue;
                }
            }
            let mut file = match OpenOptions::new()
                .create(true)
                .write(true)
                .append(start_from > 0)
                .truncate(start_from == 0)
                .open(&part)
            {
                Ok(file) => file,
                Err(err) => return Err(("disk".to_string(), err.to_string())),
            };
            let mut total = start_from;
            let mut stream_error: Option<String> = None;
            loop {
                match response.chunk().await {
                    Ok(Some(chunk)) => {
                        total = total.saturating_add(chunk.len() as u64);
                        if (payload.size > 0 && total > payload.size) || total > MAX_ZIP_BYTES {
                            return Err(("size".to_string(), format!("下载超过预期大小 {total}")));
                        }
                        if let Err(err) = file.write_all(&chunk) {
                            return Err(("disk".to_string(), err.to_string()));
                        }
                        hasher.update(&chunk);
                        let pct: Option<u8> = if payload.size > 0 {
                            Some((((total.saturating_mul(100)) / payload.size).min(100)) as u8)
                        } else {
                            None
                        };
                        if let Some(pct) = pct {
                            if pct >= last_pct.saturating_add(5) || pct == 100 {
                                last_pct = pct;
                                let elapsed = started_at.elapsed().as_secs_f64();
                                let speed = if elapsed >= 0.25 {
                                    (total as f64 / elapsed).round() as u64
                                } else {
                                    0
                                };
                                emit(
                                    app,
                                    UpdateEvent {
                                        phase: "download".into(),
                                        version: Some(target.clone()),
                                        percent: Some(pct),
                                        download_bytes: Some(total),
                                        total_bytes: (payload.size > 0).then_some(payload.size),
                                        bytes_per_second: Some(speed),
                                        message: None,
                                        code: None,
                                    },
                                );
                            }
                        }
                    }
                    Ok(None) => break,
                    Err(err) => {
                        stream_error = Some(err.to_string());
                        break;
                    }
                }
            }
            if let Err(err) = file.sync_all() {
                return Err(("disk".to_string(), err.to_string()));
            }
            drop(file);
            if let Some(err) = stream_error {
                if attempt >= max_attempts {
                    return Err(("network".to_string(), err));
                }
                append_log(
                    &ctx.root,
                    &format!(
                        "download: retry {attempt}/{max_attempts} resume_at={total} after stream error: {err}"
                    ),
                );
                telemetry(&ctx.root, "download", &target, "retry");
                tokio::time::sleep(Duration::from_millis(800)).await;
                continue;
            }
            if payload.size > 0 && total != payload.size {
                if attempt >= max_attempts {
                    let _ = fs::remove_file(&part);
                    return Err((
                        "size".to_string(),
                        format!("下载大小 {total} != feed {}", payload.size),
                    ));
                }
                append_log(
                    &ctx.root,
                    &format!(
                        "download: retry {attempt}/{max_attempts} resume_at={total} size_mismatch feed={}",
                        payload.size
                    ),
                );
                tokio::time::sleep(Duration::from_millis(800)).await;
                continue;
            }
            let digest = hex_digest(&hasher.finalize());
            if !payload.sha256.is_empty() && digest != payload.sha256.to_lowercase() {
                let _ = fs::remove_file(&part);
                if attempt >= max_attempts {
                    return Err(("sha256".to_string(), "下载包 sha256 与 feed 不一致".to_string()));
                }
                append_log(
                    &ctx.root,
                    &format!("download: retry {attempt}/{max_attempts} after sha256 mismatch"),
                );
                tokio::time::sleep(Duration::from_millis(800)).await;
                continue;
            }
            break Ok(digest);
        }
    }
    .await?;
    append_log(&ctx.root, &format!("download: sha256 ok {digest}"));

    emit(
        app,
        UpdateEvent {
            phase: "verify".into(),
            version: Some(target.clone()),
            percent: Some(100),
            message: None,
            code: None,
            ..UpdateEvent::default()
        },
    );
    let zip_bytes = fs::read(&part).map_err(|e| ("disk".into(), e.to_string()))?;
    verify_signature(&zip_bytes, &payload.signature).map_err(|e| ("signature".into(), e))?;
    append_log(&ctx.root, &format!("verify: minisign ok {target}"));
    telemetry(&ctx.root, "verify", &target, "ok");

    emit(
        app,
        UpdateEvent {
            phase: "stage".into(),
            version: Some(target.clone()),
            percent: None,
            message: None,
            code: None,
            ..UpdateEvent::default()
        },
    );
    let tmp = updates.join(format!(
        "{target}.tmp-{}-{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0)
    ));
    let _ = fs::remove_dir_all(&tmp);
    fs::create_dir_all(&tmp).map_err(|e| ("disk".into(), e.to_string()))?;
    let mut tree = TempTree::new(tmp.clone());

    let extracted = extract_zip(&part, &tmp, &target, platform_tag())?;
    if !extracted.contains_key("ihui-app.exe") {
        return Err(("manifest".into(), "zip 缺少根目录 ihui-app.exe".into()));
    }

    // 单版本铁律：解压校验完成后放进 updates/staged/<ver>，不再提前塞进 versions/。
    // 否则用户点重启前 versions/ 里就已经同时挂着当前版与待装版，磁盘上等于装了两份。
    let final_dir = staged_version_dir(&ctx.root, &target)
        .ok_or_else(|| ("manifest".into(), "非法版本目录".to_string()))?;
    if let Some(parent) = final_dir.parent() {
        fs::create_dir_all(parent).map_err(|e| ("disk".into(), e.to_string()))?;
    }
    if final_dir.exists() {
        let manifest = final_dir.join("manifest.json");
        if !manifest.is_file()
            || !staged_app_exe(&ctx.root, &target)
                .map(|p| p.is_file())
                .unwrap_or(false)
        {
            return Err((
                "version-dir-exists".into(),
                format!("{} 已存在但不完整", final_dir.display()),
            ));
        }
        // 上一次已经完整暂存过同一个版本：复用前必须按磁盘内容重算清单，
        // 不能只看两个文件存在——半截目录/同号热修包会“更新了但没变化”。
        verify_manifest_dir(&final_dir, &target, platform_tag()).map_err(|(code, msg)| {
            (
                "version-dir-exists".into(),
                format!("{} 已存在但校验失败: {code}: {msg}", final_dir.display()),
            )
        })?;
        let _ = fs::remove_dir_all(&tmp);
        tree.keep();
    } else {
        fs::rename(&tmp, &final_dir).map_err(|e| ("disk".into(), e.to_string()))?;
        tree.keep();
    }
    cleanup_staged_dirs(&ctx.root, Some(&target));

    let mut state = State::load(&ctx.root).map_err(|e| ("state".into(), e.to_string()))?;
    if state.current == target {
        return Err(("up-to-date".into(), "当前已经是该版本".into()));
    }
    state.pending = Some(target.clone());
    state
        .save(&ctx.root)
        .map_err(|e| ("state".into(), e.to_string()))?;
    write_ready(
        &ctx.root,
        &ReadyMark {
            version: target.clone(),
            kind: "update".into(),
            notes: eval.notes.clone(),
            size: zip_bytes.len() as u64,
            mandatory: eval.mandatory,
            at: now_secs(),
        },
    );
    let _ = fs::remove_file(&part);
    append_log(
        &ctx.root,
        &format!("ready: {target} pending ({} bytes)", zip_bytes.len()),
    );
    telemetry(&ctx.root, "ready", &target, "staged");

    emit(
        app,
        UpdateEvent {
            phase: "ready".into(),
            version: Some(target.clone()),
            percent: Some(100),
            download_bytes: Some(zip_bytes.len() as u64),
            total_bytes: Some(zip_bytes.len() as u64),
            bytes_per_second: None,
            message: eval.notes.clone(),
            code: None,
        },
    );
    present_ready_window(app, &target);
    schedule_auto_restart(app, &target);
    Ok(())
}

/// 更新包就绪后自动把主窗口带到前台，让常驻更新胶囊第一时间可见。
/// 自动交棒由壳侧 schedule_auto_restart 兜底，新前端 5 秒会先完成保存与重启。
fn present_ready_window(app: &AppHandle, version: &str) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
    if let Some(root) = install_root() {
        append_log(&root, &format!("present: main window focused for ready {version}"));
    }
}

// ---------------------------------------------------------------------------
// Local state / feed / status
// ---------------------------------------------------------------------------

/// 更新比较基准 = Launcher 安装指针（`state.json.current`），**不是** exe 的 Windows 资源版本。
///
/// 立因（2026-12-08 实机取证）：`app.package_info().version` 是构建资源版本（1.28.5），
/// feed 发的是桌面应用版本（0.1.98），两套号段不可比。把 1.28.5 拿去和 0.1.98 做 semver
/// 比较恒为“已是最新” ⇒ 用户机器上的壳永远停在旧版；web 侧新增桥命令后旧壳握手失败，
/// 全量桌面入口被禁用。更新链的“当前版本”必须与 feed 同源，唯一权威就是安装指针。
fn installed_version(root: &Path) -> Option<String> {
    State::load(root)
        .ok()
        .map(|state| state.current)
        .map(|v| v.trim().trim_start_matches('v').to_string())
        .filter(|v| !v.is_empty() && v.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-'))
}

fn context(app: &AppHandle) -> Result<Context, String> {
    let root = install_root().ok_or_else(|| "not-installed".to_string())?;
    let package_version = app.package_info().version.to_string();
    let installed = installed_version(&root);
    if let Some(pointer) = installed.as_deref() {
        // 两套号段混用是可观测的发布链故障：保留一行 warn 供“升不上去”时定位。
        let same_major = pointer.split('.').next() == package_version.split('.').next();
        if !same_major {
            append_log(
                &root,
                &format!(
                    "version-source: 安装指针 {pointer} 与资源版本 {package_version} 号段不一致，更新基准取安装指针"
                ),
            );
        }
    }
    let current = if cfg!(debug_assertions) {
        std::env::var("IHUI_UPDATE_CURRENT_OVERRIDE")
            .ok()
            .map(|v| v.trim().trim_start_matches('v').to_string())
            .filter(|v| !v.is_empty())
            .unwrap_or_else(|| installed.clone().unwrap_or_else(|| package_version.clone()))
    } else {
        installed.clone().unwrap_or_else(|| package_version.clone())
    };
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app data: {e}"))?;
    let _ = fs::create_dir_all(&app_data);
    let machine_id = install_id(&root, &app_data);
    let launcher_version = fs::read_to_string(root.join("launcher-version.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "0.1.0".into());
    let bad = State::load(&root)
        .ok()
        .and_then(|state| state.bad)
        .map(|value| value.trim_start_matches('v').to_string());
    Ok(Context {
        root,
        current,
        machine_id,
        launcher_version,
        bad,
    })
}

pub(crate) fn install_root() -> Option<PathBuf> {
    if let Ok(raw) = std::env::var("IHUI_INSTALL_ROOT") {
        let path = PathBuf::from(raw);
        if path.join("versions").is_dir() {
            return Some(path);
        }
    }
    let exe = std::env::current_exe().ok()?;
    let parent = exe.parent()?;
    if parent.join("versions").is_dir() {
        return Some(parent.to_path_buf());
    }
    let grand = parent.parent()?;
    if grand.join("versions").is_dir() {
        return Some(grand.to_path_buf());
    }
    // 直接双击 / 旧自启绕过 Launcher 时，exe 在 root/versions/<ver>/ihui-app.exe：
    // parent=v，grand=versions，great=root；必须再上溯一层才能找到安装根。
    let great = grand.parent()?;
    if great.join("versions").is_dir() {
        return Some(great.to_path_buf());
    }
    None
}

/// 旧 Launcher（升级前 1.45.x）启动时只认 `versions/<pending>`，会在开机自启时把
/// 暂存在 `updates/staged/<ver>` 的 pending 当成缺失而丢掉；新载荷启动后这里按
/// `update-ready.json` 重新挂回 pending，并重新武装自动重启兜底（已点“一会再说”的版本除外）。
pub fn resume_staged_on_startup(app: &AppHandle) {
    let Some(root) = install_root() else {
        return;
    };
    let Some(mark) = read_ready(&root) else {
        return;
    };
    let target = normalize_version(&mark.version);
    if target.is_empty() {
        return;
    }
    if !staged_app_exe(&root, &target)
        .map(|p| p.is_file())
        .unwrap_or(false)
    {
        return;
    }
    let Ok(mut state) = State::load(&root) else {
        return;
    };
    if state.current == target {
        clear_auto_restart_defer(&root);
        return;
    }
    if state.pending.as_deref() != Some(target.as_str()) {
        state.pending = Some(target.clone());
        if let Err(err) = state.save(&root) {
            append_log(&root, &format!("resume-staged: save failed: {err}"));
            return;
        }
        append_log(&root, &format!("resume-staged: pending={target}"));
    }
    telemetry(&root, "resume-staged", &target, "staged");
    schedule_auto_restart(app, &target);
}

/// 单版本铁律的启动后兜底清理：旧 Launcher（1.45.x）健康确认后不会清 previous，
/// 会在 versions/ 永久留两代。新载荷跑过 10s 健康观察窗后由这里清空 previous、
/// 删除旧版本目录并清掉非 pending 的暂存；若旧目录被杀软/残留进程占用导致删不掉，
/// 每 30 秒重试直到 versions/ 只剩当前版本，绝不把两份目录留在盘上过夜。
pub fn spawn_single_version_gc(app: &AppHandle) {
    let Some(root) = install_root() else {
        return;
    };
    let _ = app;
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(12));
        loop {
            // 与 update_v2_restart 的 promote 交接互斥；交接持锁退出后本线程被阻塞也无害。
            let cleaned = {
                let _guard = SINGLE_VERSION_LOCK
                    .lock()
                    .unwrap_or_else(std::sync::PoisonError::into_inner);
                run_single_version_gc(&root)
            };
            if cleaned {
                break;
            }
            append_log(
                &root,
                "single-version-gc: versions/ 仍不止当前版本，30s 后重试",
            );
            std::thread::sleep(std::time::Duration::from_secs(30));
        }
    });
}

/// 返回 true 仅当 state 已规范且 `versions/` 下只剩 `current` 一个版本目录。
fn run_single_version_gc(root: &Path) -> bool {
    let Ok(mut state) = State::load(root) else {
        return false;
    };
    let mut changed = false;
    if state.previous.is_some() {
        state.previous = None;
        changed = true;
    }
    // pending 仍有效（已装进 versions 或仍暂存在 updates/staged）就保留，
    // 不能把刚下载好、等用户点重启的更新清掉。
    if let Some(pending) = state.pending.clone() {
        let installed = app_exe(root, &pending)
            .map(|p| p.is_file())
            .unwrap_or(false);
        let staged = staged_app_exe(root, &pending)
            .map(|p| p.is_file())
            .unwrap_or(false);
        if pending == state.current || (!installed && !staged) {
            state.pending = None;
            changed = true;
        }
    }
    if changed {
        match state.save(root) {
            Ok(()) => append_log(
                root,
                &format!(
                    "single-version-gc: normalized state current={} previous=- pending={}",
                    state.current,
                    state.pending.as_deref().unwrap_or("-")
                ),
            ),
            Err(err) => {
                append_log(root, &format!("single-version-gc: state save failed: {err}"));
                return false;
            }
        }
    }
    match cleanup_versions(root, &state) {
        Ok(removed) if !removed.is_empty() => append_log(
            root,
            &format!("single-version-gc: removed {}", removed.join(",")),
        ),
        Ok(_) => {}
        Err(err) => {
            append_log(root, &format!("single-version-gc: cleanup failed: {err}"));
            return false;
        }
    }
    cleanup_staged_dirs(root, state.pending.as_deref());
    cleanup_parts(root);
    match list_versions(root) {
        Ok(left) if left.len() == 1 && left[0] == state.current => true,
        Ok(left) => {
            append_log(
                root,
                &format!(
                    "single-version-gc: leftover versions=[{}] current={}",
                    left.join(","),
                    state.current
                ),
            );
            false
        }
        Err(err) => {
            append_log(root, &format!("single-version-gc: list versions failed: {err}"));
            false
        }
    }
}

/// 已 stage 的版本被服务端撤版/被更强的回退目标取代：清 pending + ready，
/// 让胶囊消失；下一次 check 会按 feed 重新决定。
fn cancel_staged(ctx: &Context, reason: &str) {
    AUTO_RESTART_GEN.fetch_add(1, Ordering::SeqCst);
    if let Ok(mut state) = State::load(&ctx.root) {
        state.pending = None;
        let _ = state.save(&ctx.root);
    }
    let _ = fs::remove_file(ctx.root.join(READY_FILE));
    clear_auto_restart_defer(&ctx.root);
    cleanup_parts(&ctx.root);
    cleanup_staged_dirs(&ctx.root, None);
    append_log(&ctx.root, &format!("cancel-staged: {reason}"));
}

fn local_status(ctx: &Context) -> UpdateStatus {
    let mut state = match State::load(&ctx.root) {
        Ok(state) => state,
        Err(_) => return UpdateStatus::none(ctx.current.clone(), "state-unreadable"),
    };
    let ready = read_ready(&ctx.root);

    // 已经切到 ready 里的版本 = 胶囊使命结束，清掉陈旧 ready，避免新版界面误报。
    if let Some(mark) = ready.as_ref() {
        if mark.version == ctx.current {
            let _ = fs::remove_file(ctx.root.join(READY_FILE));
            clear_auto_restart_defer(&ctx.root);
            let pending_is_current = state.pending.as_deref() == Some(ctx.current.as_str());
            if state.pending.is_none() || pending_is_current {
                state.pending = None;
                let _ = state.save(&ctx.root);
                return UpdateStatus::none(ctx.current.clone(), "current");
            }
        }
    }

    let Some(pending) = state.pending.clone() else {
        return UpdateStatus::none(ctx.current.clone(), "current");
    };
    if pending == ctx.current {
        state.pending = None;
        let _ = state.save(&ctx.root);
        clear_auto_restart_defer(&ctx.root);
        return UpdateStatus::none(ctx.current.clone(), "current");
    }
    let pending_installed = app_exe(&ctx.root, &pending)
        .map(|p| p.is_file())
        .unwrap_or(false);
    let pending_staged = staged_app_exe(&ctx.root, &pending)
        .map(|p| p.is_file())
        .unwrap_or(false);
    if !pending_installed && !pending_staged {
        return UpdateStatus::none(ctx.current.clone(), "pending-missing");
    }
    // ready 文件与 pending 不一致（旧版残留/手动改指针）时不拿旧 kind/notes 误导用户。
    let ready = ready.filter(|mark| mark.version == pending);
    let kind = ready
        .as_ref()
        .map(|r| r.kind.clone())
        .unwrap_or_else(|| "update".into());
    let auto_restart_deferred = is_auto_restart_deferred(&ctx.root, &pending);
    UpdateStatus {
        supported: true,
        current: ctx.current.clone(),
        kind,
        available: Some(pending),
        ready: true,
        mandatory: ready.as_ref().map(|r| r.mandatory).unwrap_or(false),
        requires_bootstrap: false,
        auto_restart_deferred,
        size: ready.as_ref().map(|r| r.size).unwrap_or(0),
        notes: ready.and_then(|r| r.notes),
        reason: "staged".into(),
    }
}

fn status_from_eval(ctx: &Context, eval: &Evaluation) -> UpdateStatus {
    match eval.verdict {
        Verdict::Offer => UpdateStatus {
            supported: true,
            current: ctx.current.clone(),
            kind: "update".into(),
            available: Some(eval.version.clone()),
            ready: false,
            mandatory: eval.mandatory,
            requires_bootstrap: eval.requires_bootstrap,
            auto_restart_deferred: false,
            size: eval.payload.as_ref().map(|payload| payload.size).unwrap_or(0),
            notes: eval.notes.clone(),
            reason: eval.reason.clone(),
        },
        Verdict::Rollback => UpdateStatus {
            supported: true,
            current: ctx.current.clone(),
            kind: "rollback".into(),
            available: Some(eval.version.clone()),
            ready: false,
            mandatory: false,
            requires_bootstrap: false,
            auto_restart_deferred: false,
            size: 0,
            notes: eval.notes.clone(),
            reason: eval.reason.clone(),
        },
        _ => UpdateStatus::none(ctx.current.clone(), eval.reason.clone()),
    }
}

/// 灰度通道:stable 用默认 feed;beta/canary 在 URL 上带 `channel=`。
/// 未知值一律回 stable,不因拼错就拿到一个不存在的 feed。
fn normalize_update_channel(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "beta" => "beta",
        "canary" => "canary",
        _ => "stable",
    }
}

fn append_update_channel(url: &str, channel: &str) -> String {
    if channel == "stable" {
        return url.to_string();
    }
    let sep = if url.contains('?') { '&' } else { '?' };
    format!("{url}{sep}channel={channel}")
}

/// 候选顺序:本地代理(若有)在前,官方源兜底。纯函数,便于测试。
fn build_feed_candidates(official: &str, proxy: Option<&str>, channel: &str) -> Vec<String> {
    let official_url = append_update_channel(official, channel);
    match proxy.map(str::trim).filter(|p| !p.is_empty()) {
        Some(proxy_url) => {
            let proxy_url = append_update_channel(proxy_url, channel);
            if proxy_url == official_url {
                vec![official_url]
            } else {
                vec![proxy_url, official_url]
            }
        }
        None => vec![official_url],
    }
}

fn feed_candidates() -> Vec<String> {
    let official_override = std::env::var("IHUI_FEED_URL").ok();
    let official = official_override
        .clone()
        .unwrap_or_else(|| DEFAULT_FEED_URL.to_string());
    let channel = normalize_update_channel(
        &std::env::var("IHUI_UPDATE_CHANNEL").unwrap_or_else(|_| "stable".to_string()),
    );
    let proxy = std::env::var("IHUI_UPDATE_PROXY").ok();
    let list = build_feed_candidates(&official, proxy.as_deref(), channel);
    if official_override.is_some() {
        return list;
    }
    prefer_fast_mirror(list, channel)
}

/// 2027-01-02(更新源根治): 默认官方源 `https://aizhs.top/desktop-feed.json` 走 Cloudflare
/// 橙云隧道跨境回源——实测首跳 2~12s、偶发 12~30s 超时或 502(客户端 update.log 曾连续
/// 58 次 `feed HTTP 502 Bad Gateway`，卡在 1.47.1 拿不到 1.50.9 的卡死修复)；而同源国内
/// fast 镜像 `https://fast.aizhs.top:8443/desktop-feed.json` 与官方逐字节一致、~70ms。
/// 默认(未被 IHUI_FEED_URL 覆盖)时把镜像提到最前、官方源留作兜底；已含 fast 的
/// 候选表原样返回(不重复追加)。纯函数便于单测。
fn prefer_fast_mirror(candidates: Vec<String>, channel: &str) -> Vec<String> {
    if candidates.iter().any(|u| u.contains("fast.aizhs.top")) {
        return candidates;
    }
    let mirror = append_update_channel(FAST_FEED_MIRROR_URL, channel);
    let mut out = Vec::with_capacity(candidates.len() + 1);
    out.push(mirror);
    out.extend(candidates);
    out
}

async fn fetch_feed_once(url: &str) -> Result<Feed, String> {
    let client = update_client_builder()
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(30))
        .user_agent("IHUI-AI-Updater/0.1")
        .build()
        .map_err(|e| format!("http: {e}"))?;
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("feed: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("feed HTTP {}", response.status()));
    }
    if let Some(len) = response.content_length() {
        if len > MAX_FEED_BYTES {
            return Err(format!("feed too large: {len}"));
        }
    }
    let bytes = response.bytes().await.map_err(|e| format!("feed: {e}"))?;
    if bytes.len() as u64 > MAX_FEED_BYTES {
        return Err("feed too large".into());
    }
    Feed::from_json(&String::from_utf8_lossy(&bytes))
}

async fn fetch_feed() -> Result<Feed, String> {
    let candidates = feed_candidates();
    let mut last_error = String::from("feed: no candidate");
    for (index, url) in candidates.iter().enumerate() {
        match fetch_feed_once(url).await {
            Ok(feed) => return Ok(feed),
            Err(error) => {
                let has_fallback = index + 1 < candidates.len();
                if has_fallback {
                    eprintln!("[update_v2] 本地更新代理不可用,回退官方源: {error} ({url})");
                }
                last_error = error;
            }
        }
    }
    Err(last_error)
}

fn platform_tag() -> &'static str {
    if cfg!(all(target_os = "windows", target_arch = "x86_64")) {
        "windows-x86_64"
    } else if cfg!(all(target_os = "windows", target_arch = "aarch64")) {
        "windows-aarch64"
    } else if cfg!(all(target_os = "macos", target_arch = "aarch64")) {
        "darwin-aarch64"
    } else if cfg!(target_os = "macos") {
        "darwin-x86_64"
    } else {
        "linux-x86_64"
    }
}

// ---------------------------------------------------------------------------
// minisign / zip
// ---------------------------------------------------------------------------

fn public_key_from_baked(raw: &str) -> Result<PublicKey, String> {
    // 信任锚常量与 Tauri pubkey 都是 base64 编码后的完整 minisign 公钥文本
    // （untrusted comment + base64 密钥行）；from_base64 只吃密钥行那一行。
    // 2026-12-16 修(真机 update.log 实锤「signature was created with a different key」):
    // 密钥行不能按 starts_with("RWQ") 找 —— base64 前三位编码的是「2 字节算法 + key id 最高 2 位」,
    // 第三位随 key id 变化(A40E 新锚解出来是 "RWRh…" 而不是 "RWQ…"),按 RWQ 找会永远丢掉新锚,
    // 只剩旧锚报「钥匙不同」把真因盖住。改为「第一条非空、非注释行」。
    let text = if raw.trim_start().starts_with("untrusted comment:") {
        raw.to_string()
    } else {
        let bytes = STANDARD
            .decode(raw.trim())
            .map_err(|e| format!("minisign public key base64: {e}"))?;
        String::from_utf8(bytes).map_err(|e| format!("minisign public key utf8: {e}"))?
    };
    let key_line = text
        .lines()
        .map(str::trim)
        .find(|line| {
            !line.is_empty()
                && !line.starts_with("untrusted comment:")
                && !line.starts_with("trusted comment:")
        })
        .ok_or_else(|| "minisign public key: base64 key line missing".to_string())?;
    PublicKey::from_base64(key_line).map_err(|e| format!("minisign public key: {e}"))
}

fn verify_signature(zip: &[u8], signature: &str) -> Result<(), String> {
    if cfg!(debug_assertions)
        && std::env::var("IHUI_UPDATE_ALLOW_UNSIGNED").ok().as_deref() == Some("1")
    {
        return Ok(());
    }
    // 线上 feed 的 signature 是 base64 编码后的完整 minisign .sig 文本（Tauri 约定）；
    // Signature::decode 要的是明文 .sig，所以先判断是否已是明文，否则解一层 base64。
    let normalized = if signature.trim_start().starts_with("untrusted comment:") {
        signature.to_string()
    } else {
        let bytes = STANDARD
            .decode(signature.trim())
            .map_err(|e| format!("minisign signature base64: {e}"))?;
        String::from_utf8(bytes).map_err(|e| format!("minisign signature utf8: {e}"))?
    };
    let signature =
        Signature::decode(&normalized).map_err(|e| format!("minisign signature: {e}"))?;
    let mut last_error = String::new();
    for key_b64 in UPDATE_PUBKEYS_B64 {
        let public_key = match public_key_from_baked(key_b64) {
            Ok(key) => key,
            Err(e) => {
                last_error = format!("minisign public key: {e}");
                continue;
            }
        };
        match public_key.verify(zip, &signature, false) {
            Ok(()) => return Ok(()),
            Err(e) => last_error = format!("minisign verify: {e}"),
        }
    }
    Err(last_error)
}

#[derive(Debug, Deserialize)]
struct Manifest {
    schema: u32,
    version: String,
    platform: String,
    files: Vec<ManifestFile>,
}

#[derive(Debug, Deserialize)]
struct ManifestFile {
    path: String,
    sha256: String,
    size: u64,
}

/// 并发把解压后的文件刷到磁盘。
///
/// Windows 的 `File::sync_all` 对应 `FlushFileBuffers`，机械盘上单文件约 100~230ms；
/// 更新包约 5000 个文件，逐文件串行刷盘会拖到 6~8 分钟。解压阶段只写文件，
/// 全部写完并通过清单校验后再并发刷盘，每个文件仍各自 `sync_all`，不放弃落盘保证。
fn sync_extracted_files(paths: &[PathBuf]) -> Result<(), (String, String)> {
    const MAX_SYNC_THREADS: usize = 16;
    if paths.is_empty() {
        return Ok(());
    }
    let next = AtomicUsize::new(0);
    let first_error: Mutex<Option<(String, String)>> = Mutex::new(None);
    std::thread::scope(|scope| {
        for _ in 0..MAX_SYNC_THREADS.min(paths.len()) {
            scope.spawn(|| loop {
                if first_error
                    .lock()
                    .map(|guard| guard.is_some())
                    .unwrap_or(true)
                {
                    break;
                }
                let index = next.fetch_add(1, Ordering::Relaxed);
                if index >= paths.len() {
                    break;
                }
                let path = &paths[index];
                let result = OpenOptions::new()
                    .write(true)
                    .open(path)
                    .and_then(|file| file.sync_all());
                if let Err(error) = result {
                    let mut guard = first_error
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    if guard.is_none() {
                        *guard = Some((
                            "disk".into(),
                            format!("刷盘失败 {}: {error}", path.display()),
                        ));
                    }
                    break;
                }
            });
        }
    });
    match first_error
        .into_inner()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
    {
        Some(error) => Err(error),
        None => Ok(()),
    }
}

/// 返回 `相对路径 -> (sha256, size)`，包含 manifest 以外的所有文件。
fn extract_zip(
    zip_path: &Path,
    tmp: &Path,
    target: &str,
    platform: &str,
) -> Result<HashMap<String, (String, u64)>, (String, String)> {
    let file = File::open(zip_path).map_err(|e| ("zip".into(), e.to_string()))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| ("zip".into(), e.to_string()))?;
    if archive.len() > MAX_ENTRIES {
        return Err(("zip".into(), format!("条目数 {} 超过上限", archive.len())));
    }
    let mut manifest_text: Option<String> = None;
    let mut extracted: HashMap<String, (String, u64)> = HashMap::new();
    let mut sync_paths: Vec<PathBuf> = Vec::new();
    let mut seen = HashSet::new();
    let mut total = 0u64;

    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|e| ("zip".into(), e.to_string()))?;
        let raw_name = entry.name().to_string();
        if raw_name.contains('\\') || raw_name.contains(':') || raw_name.starts_with('/') {
            return Err(("zip".into(), format!("非法路径: {raw_name}")));
        }
        let Some(relative) = entry.enclosed_name() else {
            return Err(("zip".into(), format!("路径穿越: {raw_name}")));
        };
        let relative_text = relative.to_string_lossy().replace('\\', "/");
        if entry.is_dir() {
            continue;
        }
        if let Some(mode) = entry.unix_mode() {
            if mode & 0o170000 == 0o120000 {
                return Err(("zip".into(), format!("拒绝符号链接: {relative_text}")));
            }
        }
        if !seen.insert(relative_text.clone()) {
            return Err(("zip".into(), format!("重复条目: {relative_text}")));
        }
        if entry.size() > MAX_FILE_BYTES {
            return Err(("zip".into(), format!("单文件过大: {relative_text}")));
        }
        total = total.saturating_add(entry.size());
        if total > MAX_TOTAL_UNCOMPRESSED {
            return Err(("zip".into(), "解压总量超过上限".into()));
        }

        if relative_text == "manifest.json" {
            if entry.size() > 1024 * 1024 {
                return Err(("manifest".into(), "manifest 超过 1MB".into()));
            }
            let mut text = String::new();
            entry
                .read_to_string(&mut text)
                .map_err(|e| ("manifest".into(), e.to_string()))?;
            let manifest_path = tmp.join("manifest.json");
            fs::write(&manifest_path, &text)
                .map_err(|e| ("disk".into(), e.to_string()))?;
            sync_paths.push(manifest_path);
            manifest_text = Some(text);
            continue;
        }

        let dest = tmp.join(&relative);
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).map_err(|e| ("disk".into(), e.to_string()))?;
        }
        let mut out = File::create(&dest).map_err(|e| ("disk".into(), e.to_string()))?;
        let mut hasher = Sha256::new();
        // 注意：不能用 `Vec::with_capacity(64k)` 再 `clear()` 后传给 `read` ——
        // Vec 的 len 是 0，`&mut Vec<u8>` 会退化成零长度切片，read 恒返回 0，
        // 解压出来的每个文件都是 0 字节（manifest 哈希必挂）。用固定数组。
        let mut buffer = [0u8; 64 * 1024];
        let mut written = 0u64;
        loop {
            let read = entry
                .read(&mut buffer)
                .map_err(|e| ("zip".into(), e.to_string()))?;
            if read == 0 {
                break;
            }
            out.write_all(&buffer[..read])
                .map_err(|e| ("disk".into(), e.to_string()))?;
            hasher.update(&buffer[..read]);
            written = written.saturating_add(read as u64);
            if written > entry.size() {
                return Err((
                    "zip".into(),
                    format!("文件解压超过声明大小: {relative_text}"),
                ));
            }
        }
        // 逐文件 sync_all 在机械盘上要 100~230ms/个，5000 个文件会拖到 6~8 分钟；
        // 这里先关闭文件，待全部解压并通过清单校验后统一并发刷盘（见 sync_extracted_files）。
        drop(out);
        sync_paths.push(dest);
        extracted.insert(relative_text, (hex_digest(&hasher.finalize()), written));
    }

    let text = manifest_text
        .ok_or_else(|| ("manifest".to_string(), "zip 缺少 manifest.json".to_string()))?;
    let manifest: Manifest =
        serde_json::from_str(&text).map_err(|e| ("manifest".into(), e.to_string()))?;
    if manifest.schema != 2 {
        return Err((
            "manifest".into(),
            format!("manifest schema={}", manifest.schema),
        ));
    }
    if manifest.version != target {
        return Err((
            "manifest".into(),
            format!("manifest version={} target={target}", manifest.version),
        ));
    }
    if manifest.platform != platform {
        return Err((
            "manifest".into(),
            format!("manifest platform={} target={platform}", manifest.platform),
        ));
    }
    verify_manifest_files(&manifest, &extracted)?;
    sync_extracted_files(&sync_paths)?;
    Ok(extracted)
}

fn verify_manifest_files(
    manifest: &Manifest,
    actual: &HashMap<String, (String, u64)>,
) -> Result<(), (String, String)> {
    if manifest.files.len() != actual.len() {
        return Err(("manifest".into(), "manifest 文件数与实际目录不一致".into()));
    }

    let mut declared = HashSet::new();
    for entry in &manifest.files {
        let path = normalize_manifest_path(&entry.path).ok_or_else(|| {
            (
                "manifest".into(),
                format!("非法 manifest path: {}", entry.path),
            )
        })?;
        if path == "manifest.json" {
            return Err(("manifest".into(), "manifest 不得把自身列入 files".into()));
        }
        if !declared.insert(path.clone()) {
            return Err(("manifest".into(), format!("manifest 重复路径: {path}")));
        }
        if !feed::is_sha256(&entry.sha256) {
            return Err(("manifest".into(), format!("sha256 非法: {path}")));
        }
        let Some((actual_hash, actual_size)) = actual.get(&path) else {
            return Err(("manifest".into(), format!("缺少文件: {path}")));
        };
        if actual_hash != &entry.sha256.to_lowercase() {
            return Err(("manifest".into(), format!("sha256 不匹配: {path}")));
        }
        if actual_size != &entry.size {
            return Err(("manifest".into(), format!("大小不匹配: {path}")));
        }
    }
    for path in actual.keys() {
        if !declared.contains(path) {
            return Err(("manifest".into(), format!("多出未声明文件: {path}")));
        }
    }
    Ok(())
}

/// 复用已存在的 `versions/<ver>` 前，必须用磁盘内容重算一遍清单。
/// `extract_zip` 只保证本次 zip 的字节；上次 stage 在 rename 后、写 pending 前
/// 被杀会留下半截目录，若只看 manifest.json + ihui-app.exe 存在就复用，坏目录
/// 会被切上去。这里逐文件重算 sha256/大小，并检查未声明文件。
fn verify_manifest_dir(dir: &Path, target: &str, platform: &str) -> Result<(), (String, String)> {
    let text = fs::read_to_string(dir.join("manifest.json"))
        .map_err(|e| ("manifest".into(), format!("读取 manifest 失败: {e}")))?;
    let manifest: Manifest =
        serde_json::from_str(&text).map_err(|e| ("manifest".into(), e.to_string()))?;
    if manifest.schema != 2 {
        return Err((
            "manifest".into(),
            format!("manifest schema={}", manifest.schema),
        ));
    }
    if manifest.version != target {
        return Err((
            "manifest".into(),
            format!("manifest version={} target={target}", manifest.version),
        ));
    }
    if manifest.platform != platform {
        return Err((
            "manifest".into(),
            format!("manifest platform={} target={platform}", manifest.platform),
        ));
    }

    let mut actual: HashMap<String, (String, u64)> = HashMap::new();
    collect_dir_files(dir, "", &mut actual)?;
    verify_manifest_files(&manifest, &actual)
}

fn collect_dir_files(
    dir: &Path,
    prefix: &str,
    out: &mut HashMap<String, (String, u64)>,
) -> Result<(), (String, String)> {
    let entries = fs::read_dir(dir).map_err(|e| ("disk".into(), e.to_string()))?;
    for entry in entries {
        let entry = entry.map_err(|e| ("disk".into(), e.to_string()))?;
        let name = entry.file_name().to_string_lossy().to_string();
        let rel = if prefix.is_empty() {
            name
        } else {
            format!("{prefix}/{name}")
        };
        let file_type = entry
            .file_type()
            .map_err(|e| ("disk".into(), e.to_string()))?;
        if file_type.is_symlink() {
            return Err(("manifest".into(), format!("拒绝符号链接: {rel}")));
        }
        if file_type.is_dir() {
            collect_dir_files(&entry.path(), &rel, out)?;
            continue;
        }
        if !file_type.is_file() {
            return Err(("manifest".into(), format!("不支持的目录项: {rel}")));
        }
        if rel == "manifest.json" {
            continue;
        }
        let bytes = fs::read(entry.path()).map_err(|e| ("disk".into(), e.to_string()))?;
        out.insert(
            rel,
            (hex_digest(&Sha256::digest(&bytes)), bytes.len() as u64),
        );
    }
    Ok(())
}

fn normalize_manifest_path(value: &str) -> Option<String> {
    if value.is_empty() || value.contains('\\') || value.contains(':') {
        return None;
    }
    let path = Path::new(value);
    if path.is_absolute() {
        return None;
    }
    for component in path.components() {
        match component {
            Component::Normal(_) => {}
            _ => return None,
        }
    }
    Some(value.replace('\\', "/"))
}

// ---------------------------------------------------------------------------
// Ready marker / log / ids
// ---------------------------------------------------------------------------

fn write_ready(root: &Path, mark: &ReadyMark) {
    let path = root.join(READY_FILE);
    let text = match serde_json::to_vec_pretty(mark) {
        Ok(text) => text,
        Err(_) => return,
    };
    let tmp = root.join(format!("{READY_FILE}.tmp"));
    if fs::write(&tmp, text).is_ok() {
        let _ = fs::remove_file(&path);
        let _ = fs::rename(&tmp, &path);
    }
}

fn read_ready(root: &Path) -> Option<ReadyMark> {
    let text = fs::read(root.join(READY_FILE)).ok()?;
    serde_json::from_slice(&text).ok()
}

fn cleanup_parts(root: &Path) {
    let updates = root.join("updates");
    let Ok(entries) = fs::read_dir(&updates) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("part") {
            let _ = fs::remove_file(path);
        }
    }
}

/// 只清理 `updates/staged/` 下的旧暂存版本，保留 `keep` 指定版本（当前待交接的）。
fn cleanup_staged_dirs(root: &Path, keep: Option<&str>) {
    let base = root.join(UPDATES_DIR).join(STAGED_DIR);
    let Ok(entries) = fs::read_dir(&base) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if keep == Some(name.as_str()) {
            continue;
        }
        if entry
            .file_type()
            .map(|t| t.is_dir())
            .unwrap_or(false)
        {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

fn telemetry(root: &Path, event: &str, version: &str, code: &str) {
    let line = serde_json::json!({
        "schema": 1,
        "at": now_secs(),
        "event": event,
        "version": version,
        "code": code,
    });
    let path = root.join(TELEMETRY_FILE);
    if let Ok(meta) = fs::metadata(&path) {
        if meta.len() > 1024 * 1024 {
            let old = root.join(format!("{TELEMETRY_FILE}.1"));
            let _ = fs::remove_file(&old);
            let _ = fs::rename(&path, old);
        }
    }
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(file, "{}", line);
    }
    // 远端漏斗是可选能力：只有部署环境显式配置 IHUI_UPDATE_TELEMETRY_URL 才发，
    // 不默认联网、不带任何用户内容；失败完全静默，绝不影响更新主流程。
    if let Ok(url) = std::env::var("IHUI_UPDATE_TELEMETRY_URL") {
        if url.starts_with("https://") {
            let body = line.to_string();
            tauri::async_runtime::spawn(async move {
                let client = match reqwest::Client::builder()
                    .timeout(Duration::from_secs(5))
                    .build()
                {
                    Ok(client) => client,
                    Err(_) => return,
                };
                let _ = client
                    .post(url)
                    .header(reqwest::header::CONTENT_TYPE, "application/json")
                    .body(body)
                    .send()
                    .await;
            });
        }
    }
}

fn append_log(root: &Path, message: &str) {
    let path = root.join("update.log");
    if let Ok(meta) = fs::metadata(&path) {
        if meta.len() > 1_000_000 {
            let old = root.join("update.log.1");
            let _ = fs::remove_file(&old);
            let _ = fs::rename(&path, old);
        }
    }
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(file, "[{}] {message}", now_secs());
    }
}

/// 隐藏 broker 自启停用标记（用户在前端关闭「开机自启」时写入）：标记在则本机
/// 不再自动补建/改写 `--broker` 开机项，直到用户重新打开自启再清掉标记。
const BROKER_AUTOSTART_DISABLED_MARKER: &str = "external-link-broker-disabled";

#[cfg(windows)]
fn broker_autostart_disabled_marker(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join(BROKER_AUTOSTART_DISABLED_MARKER))
}

/// 用户是否已在前端关闭「开机自启/后台常驻」（退出补起 broker 也必须尊重同一判据）。
#[cfg(windows)]
pub(crate) fn broker_autostart_disabled(app: &AppHandle) -> bool {
    broker_autostart_disabled_marker(app)
        .map(|p| p.exists())
        .unwrap_or(false)
}

/// 登录自启的注册表值必须指向稳定 Launcher，而不是 versions/<ver>/ihui-app.exe。
///
/// 2026-12-30(外链常驻秒开代理):开机自启不再只服务「显示主窗」，而是默认拉起
/// 隐藏待命 broker：`--broker` 由壳层隐藏纯原生主窗+停靠预暖池，用户首次点击
/// http/https 外链时直接热接管预暖页面并显形，避开 WebView2 控制器 300~600ms
/// 冷创建。仍沿用 HKCU Run 单入口管理：枚举属于本安装目录的 Run 项（历史上可能
/// 同时存在 `ihui-desktop` / `智汇AI` / `IHUI-AI-Desktop` 多枚重复项）统一收敛为
/// 唯一规范值名 `package_info().name`（与 tauri-plugin-autostart 同一值名，前端
/// `plugin:autostart|is_enabled` 才认得到），其余重复项删除，内容写为
/// `"<安装根>/智汇AI.exe" --broker`；规范值不存在时补建（用户在前端主动关闭自启
/// 会写停用标记并清值，下次启动尊重标记不再补建）。
#[cfg(windows)]
pub fn sync_autostart(app: &AppHandle) {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};
    use winreg::RegKey;

    // 隔离 bench / dev 标识共用同一台机器，不得把测试用 Launcher 写进用户开机项。
    if app.config().identifier != "com.ihui.desktop" {
        return;
    }
    if broker_autostart_disabled(app) {
        return;
    }
    let Some(root) = install_root() else {
        return;
    };
    let Some(launcher) = launcher_exe_for(&root, &app.package_info().name) else {
        return;
    };
    let root_lower = root.to_string_lossy().to_lowercase();
    let canonical = app.package_info().name.clone();
    let desired = format!("\"{}\" --broker", launcher.display());
    let Ok(run) = RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags(
        r"Software\Microsoft\Windows\CurrentVersion\Run",
        KEY_READ | KEY_WRITE,
    ) else {
        return;
    };
    // 枚举而不是硬编码值名：插件过去可能用产品名/包名两种写法，避免漏改。
    let names: Vec<String> = run.enum_values().flatten().map(|(name, _)| name).collect();
    for name in names {
        if name == canonical {
            continue;
        }
        let Ok(current) = run.get_value::<String, _>(&name) else {
            continue;
        };
        let normalized = current.replace('/', "\\").to_lowercase();
        if normalized.contains(&root_lower) {
            let _ = run.delete_value(&name);
        }
    }
    if run.get_value::<String, _>(&canonical).ok().as_deref() != Some(desired.as_str()) {
        let _ = run.set_value(&canonical, &desired);
    }
}
#[cfg(not(windows))]
pub fn sync_autostart(_app: &AppHandle) {}

/// 用户在前端打开「开机自启」时调用（紧跟 plugin:autostart|enable）：清掉停用
/// 标记并把插件刚写的 payload 路径立刻收敛成稳定 Launcher + `--broker`。
#[tauri::command]
pub fn update_v2_sync_autostart(app: AppHandle) {
    #[cfg(windows)]
    if let Some(marker) = broker_autostart_disabled_marker(&app) {
        let _ = fs::remove_file(marker);
    }
    sync_autostart(&app);
}

/// 用户在前端关闭「开机自启」时调用（紧跟 plugin:autostart|disable）：清掉所有
/// 指向本安装目录的 Run 值（含历史重复值/旧值名）并落停用标记，避免下次启动又被
/// sync_autostart 默默补建回来。
#[tauri::command]
pub fn update_v2_disable_broker_autostart(app: AppHandle) {
    #[cfg(windows)]
    {
        if let Some(marker) = broker_autostart_disabled_marker(&app) {
            if let Some(parent) = marker.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let _ = fs::write(&marker, b"disabled");
        }
        if app.config().identifier != "com.ihui.desktop" {
            return;
        }
        let Some(root) = install_root() else {
            return;
        };
        let root_lower = root.to_string_lossy().to_lowercase();
        use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};
        use winreg::RegKey;
        let Ok(run) = RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags(
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            KEY_READ | KEY_WRITE,
        ) else {
            return;
        };
        let names: Vec<String> = run.enum_values().flatten().map(|(name, _)| name).collect();
        for name in names {
            let Ok(current) = run.get_value::<String, _>(&name) else {
                continue;
            };
            let normalized = current.replace('/', "\\").to_lowercase();
            if name == app.package_info().name || normalized.contains(&root_lower) {
                let _ = run.delete_value(&name);
            }
        }
    }
    #[cfg(not(windows))]
    let _ = app;
}

/// 根目录 Launcher 的实际文件名。安装器固定写 `${PRODUCTNAME}.exe`；不能只信
/// `package_info().name`（不同打包配置下它可能是包名 `ihui-desktop`，会指到不存在的
/// 旧主程序）。优先稳定产品名，再回退打包名。
fn launcher_exe_for(root: &Path, package_name: &str) -> Option<std::path::PathBuf> {
    let preferred = root.join("智汇AI.exe");
    if preferred.is_file() {
        return Some(preferred);
    }
    let packaged = root.join(format!("{package_name}.exe"));
    if packaged != preferred && packaged.is_file() {
        return Some(packaged);
    }
    None
}

fn install_id(root: &Path, app_data: &Path) -> String {
    let path = app_data.join("update-install-id");
    if let Ok(text) = fs::read_to_string(&path) {
        let id = text.trim().to_lowercase();
        if id.len() == 32 && id.chars().all(|c| c.is_ascii_hexdigit()) {
            return id;
        }
    }
    let _ = fs::create_dir_all(app_data);
    let seed = format!(
        "{}:{}:{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0),
        std::process::id(),
        root.display()
    );
    let digest = Sha256::digest(seed.as_bytes());
    let id = hex_digest(&digest)[..32].to_string();
    if fs::write(&path, &id).is_ok() {
        return id;
    }
    // app_data 不可写（只读安装/权限异常）时，灰度桶仍必须稳定：
    // 用安装根目录的哈希兜底，绝不让同一台机器每次启动换一个 rollout 桶。
    let fallback = Sha256::digest(root.to_string_lossy().as_bytes());
    hex_digest(&fallback)[..32].to_string()
}

fn emit(app: &AppHandle, event: UpdateEvent) {
    let _ = app.emit(EVENT_NAME, event);
}

fn hex_digest(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        out.push_str(&format!("{byte:02x}"));
    }
    out
}

// ---------------------------------------------------------------------------
// 版本三处一致：安装器 DisplayVersion / state.json / 载荷 package_info
// ---------------------------------------------------------------------------

/// zip 更新不会经过安装器，注册表 DisplayVersion 会停留在首装版本。
/// 新版本第一次启动时把当前用户/机器卸载项的 DisplayVersion 对齐到载荷版本；
/// 没有权限（perMachine 且非管理员）时静默跳过，不阻塞启动。
#[cfg(windows)]
pub fn sync_display_version(app: &AppHandle) {
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_SET_VALUE};
    use winreg::RegKey;

    let version = app.package_info().version.to_string();
    let subkey = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\智汇AI";
    for hive in [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE] {
        if let Ok(key) = RegKey::predef(hive).open_subkey_with_flags(subkey, KEY_SET_VALUE) {
            let _ = key.set_value("DisplayVersion", &version);
        }
    }
}

#[cfg(not(windows))]
pub fn sync_display_version(_app: &AppHandle) {}

#[cfg(test)]
mod tests {
    use super::*;

    fn defer_test_root(label: &str) -> PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let root = std::env::temp_dir().join(format!(
            "ihui-{label}-{}-{stamp}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        root
    }

    #[test]
    fn auto_restart_defer_roundtrip_and_version_normalization() {
        let root = defer_test_root("defer-roundtrip");
        assert!(!is_auto_restart_deferred(&root, "1.45.9"));
        write_auto_restart_defer(&root, "v1.45.9").unwrap();
        assert!(is_auto_restart_deferred(&root, "1.45.9"));
        assert!(is_auto_restart_deferred(&root, "v1.45.9"));
        assert!(!is_auto_restart_deferred(&root, "1.46.0"));
        prune_stale_auto_restart_defer(&root, "1.46.0");
        assert!(!is_auto_restart_deferred(&root, "1.45.9"));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn auto_restart_defer_survives_same_version_and_clears_when_requested() {
        let root = defer_test_root("defer-prune");
        write_auto_restart_defer(&root, "1.45.9").unwrap();
        prune_stale_auto_restart_defer(&root, "v1.45.9");
        assert!(is_auto_restart_deferred(&root, "1.45.9"));
        clear_auto_restart_defer(&root);
        assert!(!is_auto_restart_deferred(&root, "1.45.9"));
        assert!(read_auto_restart_defer(&root).is_none());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn install_id_is_stable_when_app_data_is_writable() {
        let root = std::env::temp_dir().join(format!(
            "ihui-install-id-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let app_data = root.join("app-data");
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let first = install_id(&root, &app_data);
        let second = install_id(&root, &app_data);
        assert_eq!(first, second);
        assert_eq!(first.len(), 32);
        assert!(first.chars().all(|c| c.is_ascii_hexdigit()));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn install_id_falls_back_stably_when_app_data_is_not_writable() {
        let root = std::env::temp_dir().join(format!(
            "ihui-install-id-fallback-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        // 把 app_data 做成文件，create_dir_all / write 都会失败，模拟只读/异常安装根。
        let app_data = root.join("app-data-as-file");
        fs::write(&app_data, b"not-a-directory").unwrap();
        let first = install_id(&root, &app_data);
        let second = install_id(&root, &app_data);
        assert_eq!(first, second);
        assert_eq!(first.len(), 32);
        assert!(first.chars().all(|c| c.is_ascii_hexdigit()));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn launcher_exe_prefers_product_name() {
        let root = std::env::temp_dir().join(format!(
            "ihui-launcher-path-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("智汇AI.exe"), b"launcher").unwrap();
        fs::write(root.join("ihui-desktop.exe"), b"legacy").unwrap();
        let found = launcher_exe_for(&root, "ihui-desktop").unwrap();
        assert_eq!(found.file_name().unwrap(), "智汇AI.exe");
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn launcher_exe_falls_back_to_package_name() {
        let root = std::env::temp_dir().join(format!(
            "ihui-launcher-fallback-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("custom-app.exe"), b"launcher").unwrap();
        let found = launcher_exe_for(&root, "custom-app").unwrap();
        assert_eq!(found.file_name().unwrap(), "custom-app.exe");
        let _ = fs::remove_dir_all(&root);
    }
    #[test]
    fn stage_lock_is_exclusive() {
        let root = std::env::temp_dir().join(format!(
            "ihui-stage-lock-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let first = StageLock::acquire(&root).unwrap();
        assert!(StageLock::acquire(&root).is_err());
        drop(first);
        assert!(StageLock::acquire(&root).is_ok());
        let _ = fs::remove_dir_all(&root);
    }

    #[cfg(windows)]
    #[test]
    fn pid_liveness_detects_dead_parent() {
        assert!(pid_is_alive(std::process::id()));
        assert!(!pid_is_alive(u32::MAX));
        assert!(!pid_is_alive(0));
    }

    #[test]
    fn existing_version_dir_must_match_manifest() {
        let dir = std::env::temp_dir().join(format!(
            "ihui-stage-reuse-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let bytes = b"payload-v1";
        let hash = hex_digest(&Sha256::digest(bytes));
        fs::write(dir.join("ihui-app.exe"), bytes).unwrap();
        fs::write(
            dir.join("manifest.json"),
            format!(
                r#"{{"schema":2,"version":"0.1.94","platform":"windows-x86_64","files":[{{"path":"ihui-app.exe","sha256":"{}","size":{}}}]}}"#,
                hash,
                bytes.len()
            ),
        )
        .unwrap();
        assert!(verify_manifest_dir(&dir, "0.1.94", "windows-x86_64").is_ok());

        fs::write(dir.join("ihui-app.exe"), b"tampered").unwrap();
        assert!(verify_manifest_dir(&dir, "0.1.94", "windows-x86_64").is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn manifest_path_rejects_traversal() {
        assert!(normalize_manifest_path("ihui-app.exe").is_some());
        assert!(normalize_manifest_path("resources/a.dll").is_some());
        assert!(normalize_manifest_path("../evil.exe").is_none());
        assert!(normalize_manifest_path("/abs.exe").is_none());
        assert!(normalize_manifest_path("C:/abs.exe").is_none());
        assert!(normalize_manifest_path("a\\b.exe").is_none());
    }

    #[test]
    fn hex_digest_is_lowercase() {
        assert_eq!(hex_digest(&[0xab, 0x01]), "ab01");
    }

    #[test]
    fn extract_accepts_release_zip_layout() {
        use std::io::Write as _;
        use zip::write::SimpleFileOptions;

        let root = std::env::temp_dir().join(format!(
            "ihui-zip-test-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let zip_path = root.join("payload.zip");

        let exe_bytes = b"fake-app-payload";
        let exe_digest = Sha256::digest(exe_bytes);
        let manifest = serde_json::json!({
            "schema": 2,
            "version": "0.1.99",
            "platform": "windows-x86_64",
            "files": [{
                "path": "ihui-app.exe",
                "sha256": hex_digest(exe_digest.as_slice()),
                "size": exe_bytes.len() as u64
            }]
        });
        {
            let file = File::create(&zip_path).unwrap();
            let mut writer = zip::ZipWriter::new(file);
            let options =
                SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
            writer.start_file("ihui-app.exe", options).unwrap();
            writer.write_all(exe_bytes).unwrap();
            writer.start_file("manifest.json", options).unwrap();
            writer
                .write_all(serde_json::to_string(&manifest).unwrap().as_bytes())
                .unwrap();
            writer.finish().unwrap();
        }

        let out = root.join("out");
        let extracted = extract_zip(&zip_path, &out, "0.1.99", "windows-x86_64").unwrap();
        assert_eq!(
            extracted.get("ihui-app.exe").map(|v| v.1),
            Some(exe_bytes.len() as u64)
        );
        assert!(out.join("ihui-app.exe").is_file());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn sync_extracted_files_flushes_many_files_and_reports_missing() {
        let root = std::env::temp_dir().join(format!(
            "ihui-sync-test-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let mut paths = Vec::new();
        for index in 0..64 {
            let path = root.join(format!("file-{index}.bin"));
            fs::write(&path, format!("payload-{index}")).unwrap();
            paths.push(path);
        }
        sync_extracted_files(&paths).unwrap();
        for (index, path) in paths.iter().enumerate() {
            assert_eq!(
                fs::read(path).unwrap(),
                format!("payload-{index}").into_bytes()
            );
        }
        assert!(sync_extracted_files(&[root.join("missing.bin")]).is_err());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn update_channel_normalizes_unknown_to_stable() {
        assert_eq!(normalize_update_channel("BETA"), "beta");
        assert_eq!(normalize_update_channel("canary"), "canary");
        assert_eq!(normalize_update_channel("nightly"), "stable");
    }

    #[test]
    fn update_channel_appends_query_with_correct_separator() {
        assert_eq!(append_update_channel("https://aizhs.top/feed.json", "stable"), "https://aizhs.top/feed.json");
        assert_eq!(
            append_update_channel("https://aizhs.top/feed.json", "beta"),
            "https://aizhs.top/feed.json?channel=beta"
        );
        assert_eq!(
            append_update_channel("https://aizhs.top/feed.json?os=win", "canary"),
            "https://aizhs.top/feed.json?os=win&channel=canary"
        );
    }

    #[test]
    fn proxy_candidates_prefer_proxy_then_fall_back_to_official() {
        let candidates = build_feed_candidates(
            "https://aizhs.top/desktop-feed.json",
            Some("http://127.0.0.1:8081/feed.json"),
            "beta",
        );
        assert_eq!(candidates.len(), 2);
        assert_eq!(candidates[0], "http://127.0.0.1:8081/feed.json?channel=beta");
        assert_eq!(candidates[1], "https://aizhs.top/desktop-feed.json?channel=beta");
    }

    #[test]
    fn empty_proxy_uses_official_only() {
        let candidates =
            build_feed_candidates("https://aizhs.top/desktop-feed.json", Some("   "), "stable");
        assert_eq!(candidates, vec!["https://aizhs.top/desktop-feed.json".to_string()]);
    }

    #[test]
    fn 默认候选把fast镜像提到最前_官方源留兜底() {
        // 2027-01-02: 官方裸域走 CF 橙云跨境 2~12s 且偶发 502/超时; fast 镜像同内容 ~70ms。
        let out = prefer_fast_mirror(vec![DEFAULT_FEED_URL.to_string()], "stable");
        assert_eq!(
            out,
            vec![FAST_FEED_MIRROR_URL.to_string(), DEFAULT_FEED_URL.to_string()]
        );
        // 灰度通道:镜像同样要带 channel 参数,且不能丢官方源。
        let beta = prefer_fast_mirror(
            vec![format!("{DEFAULT_FEED_URL}?channel=beta")],
            "beta",
        );
        assert_eq!(
            beta,
            vec![
                format!("{FAST_FEED_MIRROR_URL}?channel=beta"),
                format!("{DEFAULT_FEED_URL}?channel=beta"),
            ]
        );
        // 已含 fast 的候选表(例如本地代理已经是 fast)不重复追加。
        let already = vec![FAST_FEED_MIRROR_URL.to_string(), DEFAULT_FEED_URL.to_string()];
        assert_eq!(prefer_fast_mirror(already.clone(), "stable"), already);
    }

    #[test]
    fn bad_signature_is_rejected() {
        assert!(verify_signature(b"payload", "not-a-valid-signature").is_err());
    }

    #[test]
    fn baked_update_pubkeys_all_parse() {
        // 2026-12-16 立:两把信任锚都必须能从内嵌常量解出 PublicKey。
        // 旧实现按 starts_with("RWQ") 找密钥行,A40E 新锚的行是 "RWRh…" ⇒ 恒失败(真机更新卡 signature 阶段)。
        for (i, k) in UPDATE_PUBKEYS_B64.iter().enumerate() {
            assert!(
                public_key_from_baked(k).is_ok(),
                "UPDATE_PUBKEYS_B64[{i}] 必须可解析"
            );
        }
    }

    #[test]
    fn single_version_gc_clears_previous_and_removes_old_dir() {
        let root = std::env::temp_dir().join(format!(
            "ihui-single-version-gc-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        for v in ["1.0.0", "1.0.1"] {
            let dir = root.join("versions").join(v);
            fs::create_dir_all(&dir).unwrap();
            fs::write(dir.join("ihui-app.exe"), b"fake").unwrap();
        }
        let mut state = State::new("1.0.1");
        state.previous = Some("1.0.0".into());
        state.save(&root).unwrap();

        assert!(run_single_version_gc(&root));

        let after = State::load(&root).unwrap();
        assert!(after.previous.is_none());
        assert_eq!(after.current, "1.0.1");
        assert!(!root.join("versions").join("1.0.0").exists());
        assert!(root.join("versions").join("1.0.1").join("ihui-app.exe").is_file());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn single_version_gc_keeps_staged_pending_without_touching_versions() {
        let root = std::env::temp_dir().join(format!(
            "ihui-single-version-staged-{}-{}",
            std::process::id(),
            now_secs()
        ));
        let _ = fs::remove_dir_all(&root);
        let cur = root.join("versions").join("1.0.1");
        fs::create_dir_all(&cur).unwrap();
        fs::write(cur.join("ihui-app.exe"), b"fake").unwrap();
        // 历史脏数据：pending 版本错误地提前留在 versions/ 下（旧实现会保留它）。
        let stale_pending_dir = root.join("versions").join("1.0.2");
        fs::create_dir_all(&stale_pending_dir).unwrap();
        fs::write(stale_pending_dir.join("ihui-app.exe"), b"fake").unwrap();
        let staged = staged_version_dir(&root, "1.0.2").unwrap();
        fs::create_dir_all(&staged).unwrap();
        fs::write(staged.join("ihui-app.exe"), b"fake").unwrap();
        let mut state = State::new("1.0.1");
        state.pending = Some("1.0.2".into());
        state.save(&root).unwrap();

        assert!(run_single_version_gc(&root));

        let after = State::load(&root).unwrap();
        assert_eq!(after.pending.as_deref(), Some("1.0.2"));
        assert!(staged.join("ihui-app.exe").is_file());
        assert!(!stale_pending_dir.exists());
        let entries: Vec<String> = fs::read_dir(root.join("versions"))
            .unwrap()
            .flatten()
            .map(|e| e.file_name().to_string_lossy().to_string())
            .collect();
        assert_eq!(entries, vec!["1.0.1".to_string()]);
        let _ = fs::remove_dir_all(&root);
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
