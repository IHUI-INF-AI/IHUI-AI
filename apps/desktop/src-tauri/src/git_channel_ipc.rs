// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 本地 git/diff 通道 —— **tauri 胶水层**（只做 DTO 映射与状态存取，判定全在别处）。
//!
//! 为什么单开一个文件：`git_status_core.rs` 与 `git_local_status.rs` 只依赖 std，
//! 因此可以被 `rustc --test` 单独编译并真跑单测；一旦把 `#[tauri::command]` 混进去，
//! 那两个文件就只能等整棵 tauri 依赖树编完才有测试可跑（本仓"造好没装车"那一族
//! 的常见成因之一就是"判据写完了但没人能跑它"）。
//!
//! 授权边界（运行时可读版本见 `boundary_note`）：
//! - **前端永远不能自报 root**。root 只能由 `git_authorize_workspace` 写入宿主状态，
//!   且写入前必须过两道独立证明：① 落在宿主登记的 permitted bases 之内；
//!   ② `git rev-parse --show-toplevel` 亲口确认它就是自己那个 worktree 的顶层。
//! - `git_workspace_status` 只接受**相对** `scope`；绝对路径 / `..` 逃逸 / verbatim / UNC
//!   由 `git_local_status::check_scope` 拒，拒因区分为 `out-of-bounds`（不该给）
//!   与 `suspicious-input`（看不清），两者都不是放行。

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use crate::git_local_diff::{local_diff, DiffOutcome};
use crate::git_local_status::{
    check_root_no_symlink_escape, git_binary_candidates, local_status, refused, resolve_git_binary,
    summarize, verify_root, Config, EngineOutcome, ProcessRunner, RequestSpec,
    DEFAULT_TIMEOUT_MS, ENV_GIT_BASES, MAX_TIMEOUT_MS,
};
use crate::workspace_index::{compute_delta, walk_index, IndexDelta, WalkOutcome};
use crate::git_status_core::{ChangeKind, StatusEntry};

/// 一条变更的上线形态。`kind` 是封闭集（`added|modified|deleted|renamed|copied|
/// untracked|ignored|conflicted|typechange`），前端不得按字符串猜。
#[derive(Debug, Clone, Serialize)]
pub struct EntryWire {
    pub kind: String,
    pub index_status: String,
    pub worktree_status: String,
    pub path: String,
    pub old_path: Option<String>,
}

/// 三态出口。**`state` 只有三个取值**，且 `entries` 只在 `facts` 时有意义 ——
/// `undetermined` 时它是空数组但 `state != "facts"`，消费方无法把"判不了"读成"没有改动"。
#[derive(Debug, Clone, Serialize)]
pub struct StatusReply {
    /// `facts` / `command_failed` / `undetermined`
    pub state: String,
    /// 三态内的小类：`facts` 时为 `clean|dirty`；`undetermined` 时为 Blindness 名；
    /// `command_failed` 时为 `exit=<code|none>`。
    pub verdict: String,
    pub reason: String,
    pub root: String,
    pub git_binary: String,
    pub scope: Option<String>,
    pub total: usize,
    pub by_kind: Vec<(String, usize)>,
    pub entries: Vec<EntryWire>,
}

fn map_entry(entry: &StatusEntry) -> EntryWire {
    EntryWire {
        kind: entry.kind.as_str().to_string(),
        index_status: entry.index_status.clone(),
        worktree_status: entry.worktree_status.clone(),
        path: entry.path.clone(),
        old_path: entry.old_path.clone(),
    }
}

fn undetermined(reason: String) -> StatusReply {
    StatusReply {
        state: "undetermined".into(),
        verdict: "other".into(),
        reason,
        root: String::new(),
        git_binary: String::new(),
        scope: None,
        total: 0,
        by_kind: Vec::new(),
        entries: Vec::new(),
    }
}

impl From<&EngineOutcome> for StatusReply {
    fn from(outcome: &EngineOutcome) -> Self {
        let summary = summarize(outcome);
        let (state, reason, root, git_binary, scope, entries) = match outcome {
            EngineOutcome::Facts {
                root,
                git_binary,
                scope,
                entries,
            } => (
                "facts".to_string(),
                String::new(),
                root.clone(),
                git_binary.clone(),
                scope.clone(),
                entries.iter().map(map_entry).collect::<Vec<EntryWire>>(),
            ),
            EngineOutcome::CommandFailed {
                git_binary,
                stderr,
                exit_code,
                ..
            } => (
                "command_failed".to_string(),
                format!(
                    "git 退出码 {}；stderr 原文：{}",
                    exit_code.map(|c| c.to_string()).unwrap_or_else(|| "none".into()),
                    if stderr.trim().is_empty() { "(空)" } else { stderr }
                ),
                String::new(),
                git_binary.clone(),
                None,
                Vec::new(),
            ),
            EngineOutcome::Undetermined { kind, reason } => (
                "undetermined".to_string(),
                format!("[{}] {}", kind.as_str(), reason),
                String::new(),
                String::new(),
                None,
                Vec::new(),
            ),
        };
        StatusReply {
            state,
            verdict: summary.verdict,
            reason,
            root,
            git_binary,
            scope,
            total: summary.total,
            by_kind: summary.by_kind,
            entries,
        }
    }
}

/// 宿主状态：已授权的 root（最多一个，与"当前工程"语义一致）+ 环境派生的配置。
pub struct GitChannelState {
    authorized_root: Mutex<Option<String>>,
    bases: Vec<String>,
    git_candidates: Vec<PathBuf>,
    timeout: Duration,
    fold_case: bool,
}

/// 允许基目录：`IHUI_DESKTOP_GIT_BASES`（`;` 分隔绝对路径）∪ 用户主目录。
///
/// 为什么把主目录算进去：桌面端是用户自己的机器，工作区几乎必然在自己主目录之下；
/// 而**没有任何**允许基目录时判据是"一律拒"（见 `check_root_within_bases`），
/// 不会静默放开。需要更窄的边界就设那个环境变量。
pub fn bases_from_env() -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    if let Ok(raw) = std::env::var(ENV_GIT_BASES) {
        for part in raw.split(';') {
            let trimmed = part.trim();
            if !trimmed.is_empty() {
                out.push(trimmed.to_string());
            }
        }
    }
    for key in ["USERPROFILE", "HOME"] {
        if let Ok(value) = std::env::var(key) {
            let trimmed = value.trim();
            if !trimmed.is_empty() && !out.iter().any(|existing| existing == trimmed) {
                out.push(trimmed.to_string());
            }
        }
    }
    out
}

fn timeout_from_env() -> Duration {
    let ms = std::env::var("IHUI_DESKTOP_GIT_TIMEOUT_MS")
        .ok()
        .and_then(|raw| raw.trim().parse::<u64>().ok())
        .unwrap_or(DEFAULT_TIMEOUT_MS)
        .clamp(200, MAX_TIMEOUT_MS);
    Duration::from_millis(ms)
}

impl GitChannelState {
    pub fn from_env() -> Self {
        GitChannelState {
            authorized_root: Mutex::new(None),
            bases: bases_from_env(),
            git_candidates: git_binary_candidates(&|key| std::env::var(key).ok()),
            timeout: timeout_from_env(),
            fold_case: cfg!(windows),
        }
    }

    fn config(&self) -> Config {
        Config {
            bases: self.bases.clone(),
            git_candidates: self.git_candidates.clone(),
            timeout: self.timeout,
            fold_case: self.fold_case,
        }
    }

    pub(crate) fn stored_root(&self) -> Option<String> {
        self.authorized_root
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone()
    }

    /// 授权边界自述（前端/日志可读，便于事后核对"这一通道到底信了什么"）。
    pub fn boundary_note(&self) -> String {
        format!(
            "root 必须由 git_authorize_workspace 写入且经 bases({} 个) + rev-parse --show-toplevel 双证；scope 只接受仓库内相对路径；git 走绝对路径候选({} 个,不依赖 PATH)；超时 {}ms",
            self.bases.len(),
            self.git_candidates.len(),
            self.timeout.as_millis()
        )
    }
}

fn resolved_binary(state: &GitChannelState) -> Option<PathBuf> {
    resolve_git_binary(&state.git_candidates, &|p| p.is_file())
}

/// 授权一个工作区根。**幂等**：重复授权同一根不报错；换根需显式再调一次。
///
/// 会派生 `git rev-parse`（同步阻塞至多 `timeout`），故落 blocking 线程池：同步命令
/// 会在主线程上跑完整个派生 + 轮询，网络盘上直接冻结全部窗口（F-106）。
#[tauri::command(async)]
pub async fn git_authorize_workspace(
    state: tauri::State<'_, GitChannelState>,
    root: String,
) -> Result<StatusReply, String> {
    let candidate = root.trim().to_string();
    if candidate.is_empty() {
        return Ok(undetermined("root 为空，未授权".into()));
    }
    let cfg = state.config();
    // 先读完宿主状态再进闭包：闭包不碰 State，run 完也不跨 await 持有借用。
    // 授权写入必须在 await 之后做（闭包里拿不到 State 的可变位）。
    let (authorized, reply) = tauri::async_runtime::spawn_blocking(move || {
        let binary = match resolve_git_binary(&cfg.git_candidates, &|p| p.is_file()) {
            Some(b) => b,
            None => {
                return (
                    None,
                    undetermined(crate::git_local_status::missing_binary_reason(&cfg.git_candidates)),
                )
            }
        };
        // 票72③(2026-10-07)：授权只跑 root 证明（verify_root：bases 边界 + rev-parse
        // --show-toplevel 双证），不再顺带执行完整 status。旧实现走 local_status，
        // >MAX_REPORTED_ENTRIES(5000) 条变更的仓库被判 Budget ⇒ state 永远到不了
        // facts ⇒ 大仓永远无法授权 —— 授权不该取决于仓库有多大（verify_root 立口的
        // 同一句话）。失败路径（拒/判不了/命令失败）经 StatusReply::from 原样上线，
        // state 均非 "facts"，不会写入 authorized_root。
        // 票72④(2026-10-18)：双证之前先过符号逃逸门 —— 字面落在 base 内、实际经
        // 符号链接/junction 指向 base 外的 root 能骗过字面包含性比对；canonical
        // 解析后逃出全部 base ⇒ 拒，解析不了 ⇒ 判不了，两者都不写 authorized_root。
        let escape = check_root_no_symlink_escape(
            &candidate,
            &cfg.bases,
            cfg.fold_case,
            &|p: &str| std::fs::canonicalize(p).map(|pb| pb.display().to_string()),
        );
        if !escape.is_pass() {
            return (None, StatusReply::from(&refused(escape)));
        }
        match verify_root(&cfg, &candidate, Some(&binary), &ProcessRunner) {
            Ok(binary_used) => (
                Some(candidate.clone()),
                StatusReply {
                    state: "facts".into(),
                    verdict: "clean".into(),
                    reason: "root 授权证明成立；本命令不执行 status、不产出变更清单，工作区状态请调 git_workspace_status".into(),
                    root: candidate,
                    git_binary: binary_used,
                    scope: None,
                    total: 0,
                    by_kind: Vec::new(),
                    entries: Vec::new(),
                },
            ),
            Err(outcome) => (None, StatusReply::from(&outcome)),
        }
    })
    .await
    .map_err(|e| format!("git 授权任务异常退出: {e}"))?;
    if let Some(proved_root) = authorized {
        let mut slot = state
            .authorized_root
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *slot = Some(proved_root);
    }
    Ok(reply)
}

/// 取本地仓库状态。只作用于**已授权**的根，前端无从指定别的目录。
///
/// 内部派生 git + 有界轮询（`try_wait` 至多 `timeout`），必须落 blocking 线程池，
/// 否则大仓/网络盘会把主线程连同全部窗口一起挂住（F-106）。
#[tauri::command(async)]
pub async fn git_workspace_status(
    state: tauri::State<'_, GitChannelState>,
    scope: Option<String>,
) -> Result<StatusReply, String> {
    let root = state.stored_root();
    let cfg = state.config();
    let boundary = state.boundary_note();
    tauri::async_runtime::spawn_blocking(move || -> StatusReply {
        let root = match root {
            Some(root) => root,
            None => {
                return undetermined(format!(
                    "尚未授权工作区根（先调 git_authorize_workspace）；边界：{boundary}"
                ))
            }
        };
        let binary = match resolve_git_binary(&cfg.git_candidates, &|p| p.is_file()) {
            Some(b) => b,
            None => {
                return undetermined(crate::git_local_status::missing_binary_reason(
                    &cfg.git_candidates,
                ))
            }
        };
        let req = RequestSpec {
            root,
            scope: scope.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
        };
        StatusReply::from(&local_status(&cfg, &req, Some(&binary), &ProcessRunner))
    })
    .await
    .map_err(|e| format!("git 状态任务异常退出: {e}"))
}

/// 通道自述：当前授权根、git 解析结果、边界说明。用于"这条通道到底在用什么"的回读。
#[tauri::command]
pub fn git_channel_info(state: tauri::State<'_, GitChannelState>) -> Result<serde_json::Value, String> {
    let resolved = resolved_binary(&state);
    Ok(serde_json::json!({
        "authorizedRoot": state.stored_root(),
        "gitBinary": resolved.map(|p: PathBuf| p.display().to_string()),
        "candidates": state.git_candidates.iter().map(|p| p.display().to_string()).collect::<Vec<String>>(),
        "bases": state.bases,
        "timeoutMs": state.timeout.as_millis(),
        "boundary": state.boundary_note(),
    }))
}

/// diff 通道上线形态。`state` 三态与 StatusReply 同名同义；`dirty` 只在
/// `facts` 时有意义，"空 diff"与"有 diff"结构上分家。
#[derive(Debug, Clone, Serialize)]
pub struct DiffReply {
    pub state: String,
    /// `facts` 时为 `clean|dirty`；其余为空串。
    pub verdict: String,
    pub reason: String,
    pub scope: String,
    pub staged: bool,
    pub text: String,
    pub total_bytes: usize,
}

impl From<&DiffOutcome> for DiffReply {
    fn from(outcome: &DiffOutcome) -> Self {
        match outcome {
            DiffOutcome::Facts { scope, staged, dirty, text } => DiffReply {
                state: "facts".into(),
                verdict: if *dirty { "dirty" } else { "clean" }.into(),
                reason: String::new(),
                scope: scope.clone(),
                staged: *staged,
                text: text.clone(),
                total_bytes: text.len(),
            },
            DiffOutcome::CommandFailed { exit_code, stderr } => DiffReply {
                state: "command_failed".into(),
                verdict: String::new(),
                reason: format!(
                    "git 退出码 {}；stderr 原文：{}",
                    exit_code.map(|c| c.to_string()).unwrap_or_else(|| "none".into()),
                    if stderr.trim().is_empty() { "(空)" } else { stderr }
                ),
                scope: String::new(),
                staged: false,
                text: String::new(),
                total_bytes: 0,
            },
            DiffOutcome::Undetermined { kind, reason } => DiffReply {
                state: "undetermined".into(),
                verdict: String::new(),
                reason: format!("[{}] {}", kind.as_str(), reason),
                scope: String::new(),
                staged: false,
                text: String::new(),
                total_bytes: 0,
            },
        }
    }
}

fn diff_undetermined(reason: String) -> DiffReply {
    DiffReply {
        state: "undetermined".into(),
        verdict: String::new(),
        reason,
        scope: String::new(),
        staged: false,
        text: String::new(),
        total_bytes: 0,
    }
}

/// 取本地 diff 文本。只作用于**已授权**的根；scope 必须是仓库内相对路径
/// （判据与 status 通道同一份 `check_scope`，不另立一份）。
///
/// 与 status 同理：同步派生 + 有界轮询必须落 blocking 线程池（F-106）。
#[tauri::command(async)]
pub async fn git_workspace_diff(
    state: tauri::State<'_, GitChannelState>,
    scope: Option<String>,
    staged: Option<bool>,
) -> Result<DiffReply, String> {
    let root = state.stored_root();
    let cfg = state.config();
    let boundary = state.boundary_note();
    tauri::async_runtime::spawn_blocking(move || -> DiffReply {
        let root = match root {
            Some(root) => root,
            None => {
                return diff_undetermined(format!(
                    "尚未授权工作区根（先调 git_authorize_workspace）；边界：{boundary}"
                ))
            }
        };
        let binary = match resolve_git_binary(&cfg.git_candidates, &|p| p.is_file()) {
            Some(b) => b,
            None => {
                return diff_undetermined(crate::git_local_status::missing_binary_reason(
                    &cfg.git_candidates,
                ))
            }
        };
        let scope = scope
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| ".".to_string());
        let staged = staged.unwrap_or(false);
        DiffReply::from(&local_diff(
            &cfg,
            &root,
            &scope,
            staged,
            Some(&binary),
            &ProcessRunner,
        ))
    })
    .await
    .map_err(|e| format!("git diff 任务异常退出: {e}"))
}

/// 一条索引记录的上线形态（rel 恒 `/` 分隔；增量基准 `size+mtime_ms`，内容级近似）。
#[derive(Debug, Clone, Serialize, serde::Deserialize)]
pub struct IndexEntryWire {
    pub rel: String,
    pub size: u64,
    pub mtime_ms: u128,
}

#[derive(Debug, Clone, Serialize)]
pub struct DeltaWire {
    pub basis: String,
    pub added: Vec<String>,
    pub removed: Vec<String>,
    pub changed: Vec<String>,
    pub unchanged: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct IndexReply {
    pub state: String,
    pub reason: String,
    pub root: String,
    pub total: usize,
    pub entries: Vec<IndexEntryWire>,
    pub symlink_dirs_skipped: u32,
    pub non_utf8_skipped: u32,
    /// 只在传了 previous 时出现；`basis` 显式声明"没变"的判定基准，前端不得暗示内容级。
    pub delta: Option<DeltaWire>,
}

fn index_undetermined(reason: String) -> IndexReply {
    IndexReply {
        state: "undetermined".into(),
        reason,
        root: String::new(),
        total: 0,
        entries: Vec::new(),
        symlink_dirs_skipped: 0,
        non_utf8_skipped: 0,
        delta: None,
    }
}

/// 工作区文件索引快照（增量）。previous 由前端持回上一次快照 —— 宿主不存会话态，
/// 重启即失效的索引没有资格叫"增量索引"。目录不下降符号链接/junction（票72④）。
///
/// 遍历是 5 万条上限的 `read_dir`+`metadata` 全同步 I/O，必须先落到 blocking 线程池：
/// 同步命令会在主线程上跑完整趟，大仓就冻结全部窗口且不可取消（F-055）。
#[tauri::command(async)]
pub async fn workspace_index_scan(
    state: tauri::State<'_, GitChannelState>,
    previous: Option<Vec<IndexEntryWire>>,
) -> Result<IndexReply, String> {
    // 先把宿主状态读完再进闭包：闭包不碰 State，run 完也不跨 await 持有借用。
    let stored = state.stored_root();
    let boundary = state.boundary_note();
    tauri::async_runtime::spawn_blocking(move || {
        let root = match stored {
            Some(root) => root,
            None => {
                return index_undetermined(format!(
                    "尚未授权工作区根（先调 git_authorize_workspace）；边界：{boundary}"
                ))
            }
        };
        let walk = walk_index(Path::new(&root));
        let (entries, symlink_dirs_skipped, non_utf8_skipped) = match walk {
            WalkOutcome::Facts { entries, symlink_dirs_skipped, non_utf8_skipped } => {
                (entries, symlink_dirs_skipped, non_utf8_skipped)
            }
            WalkOutcome::Undetermined { kind, reason } => {
                return index_undetermined(format!("[{}] {}", kind.as_str(), reason))
            }
        };
        let delta = previous.map(|prev| {
            let mut map = std::collections::BTreeMap::new();
            for e in prev {
                map.insert(e.rel, (e.size, e.mtime_ms));
            }
            let d: IndexDelta = compute_delta(&map, &entries);
            DeltaWire {
                basis: "size+mtime".into(),
                added: d.added,
                removed: d.removed,
                changed: d.changed,
                unchanged: d.unchanged,
            }
        });
        let total = entries.len();
        IndexReply {
            state: "facts".into(),
            reason: String::new(),
            root,
            total,
            entries: entries
                .into_iter()
                .map(|e| IndexEntryWire { rel: e.rel, size: e.size, mtime_ms: e.mtime_ms })
                .collect(),
            symlink_dirs_skipped,
            non_utf8_skipped,
            delta,
        }
    })
    .await
    .map_err(|e| format!("索引任务异常退出: {e}"))
}

/// 工作区全文索引（P1-B）的建库出口。
/// `state` 仍是三态纪律：`facts` / `command_failed` / `undetermined`，`outcome` 只在 facts 有值。
#[derive(Debug, Clone, Serialize)]
pub struct FullTextBuildReply {
    pub state: String,
    pub reason: String,
    pub root: String,
    pub index_dir: String,
    pub outcome: Option<ihui_index::IndexOutcome>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FullTextSearchReply {
    pub state: String,
    pub reason: String,
    pub root: String,
    pub query: String,
    pub limit: usize,
    pub total_docs: u64,
    pub hits: Vec<ihui_index::SearchHit>,
}

fn fulltext_build_undetermined(reason: String) -> FullTextBuildReply {
    FullTextBuildReply {
        state: "undetermined".into(),
        reason,
        root: String::new(),
        index_dir: String::new(),
        outcome: None,
    }
}

fn fulltext_search_undetermined(reason: String, query: String, limit: usize) -> FullTextSearchReply {
    FullTextSearchReply {
        state: "undetermined".into(),
        reason,
        root: String::new(),
        query,
        limit,
        total_docs: 0,
        hits: Vec::new(),
    }
}

/// 每个工作区根一把独立索引目录（根路径哈希前 16 位），互不覆盖。
/// 索引是派生数据：放 `%LOCALAPPDATA%\\IHUI-AI\\workspace-index`，不往仓库里写。
fn fulltext_index_dir(root: &str) -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("XDG_DATA_HOME").map(PathBuf::from))
        .unwrap_or_else(std::env::temp_dir);
    let mut hasher = Sha256::new();
    hasher.update(root.as_bytes());
    let digest = format!("{:x}", hasher.finalize());
    let short = digest.get(..16).unwrap_or(digest.as_str());
    base.join("IHUI-AI").join("workspace-index").join(short)
}

/// 给已授权工作区建/更新全文索引。阻塞 I/O 全在 blocking 线程池，主线程不冻结。
#[tauri::command(async)]
pub async fn workspace_fulltext_index(
    state: tauri::State<'_, GitChannelState>,
) -> Result<FullTextBuildReply, String> {
    let stored = state.stored_root();
    let boundary = state.boundary_note();
    tauri::async_runtime::spawn_blocking(move || {
        let Some(root) = stored else {
            return fulltext_build_undetermined(format!(
                "尚未授权工作区根（先调 git_authorize_workspace）；边界：{boundary}"
            ));
        };
        let index_dir = fulltext_index_dir(&root);
        let options = ihui_index::IndexOptions::default();
        match ihui_index::index_directory(Path::new(&root), &index_dir, &options) {
            Ok(outcome) => FullTextBuildReply {
                state: "facts".into(),
                reason: String::new(),
                root,
                index_dir: index_dir.display().to_string(),
                outcome: Some(outcome),
            },
            Err(error) => FullTextBuildReply {
                state: "command_failed".into(),
                reason: format!("全文索引失败: {error}"),
                root,
                index_dir: index_dir.display().to_string(),
                outcome: None,
            },
        }
    })
    .await
    .map_err(|e| format!("全文索引任务异常退出: {e}"))
}

/// 检索已授权工作区的全文索引。索引未建时必须显式 `undetermined`，不得返回空命中冒充"无结果"。
#[tauri::command(async)]
pub async fn workspace_fulltext_search(
    state: tauri::State<'_, GitChannelState>,
    query: String,
    limit: Option<usize>,
) -> Result<FullTextSearchReply, String> {
    let stored = state.stored_root();
    let limit = limit.unwrap_or(20).clamp(1, 100);
    tauri::async_runtime::spawn_blocking(move || {
        let Some(root) = stored else {
            return fulltext_search_undetermined(
                "尚未授权工作区根（先调 git_authorize_workspace）".into(),
                query,
                limit,
            );
        };
        let index_dir = fulltext_index_dir(&root);
        if !index_dir.join("meta.json").is_file() {
            return fulltext_search_undetermined(
                "该工作区尚未建立全文索引（先点「建全文索引」）".into(),
                query,
                limit,
            );
        }
        match ihui_index::search(&index_dir, &query, limit) {
            Ok(reply) => FullTextSearchReply {
                state: "facts".into(),
                reason: String::new(),
                root,
                query: reply.query,
                limit: reply.limit,
                total_docs: reply.total_docs,
                hits: reply.hits,
            },
            Err(error) => FullTextSearchReply {
                state: "command_failed".into(),
                reason: format!("全文检索失败: {error}"),
                root,
                query,
                limit,
                total_docs: 0,
                hits: Vec::new(),
            },
        }
    })
    .await
    .map_err(|e| format!("全文检索任务异常退出: {e}"))
}

/// 供测试与后续对账使用：把 kind 的封闭集固定在一处，前端拼错即编译不到。
#[allow(dead_code)]
fn kind_names() -> Vec<&'static str> {
    [
        ChangeKind::Added,
        ChangeKind::Modified,
        ChangeKind::Deleted,
        ChangeKind::Renamed,
        ChangeKind::Copied,
        ChangeKind::Untracked,
        ChangeKind::Ignored,
        ChangeKind::Conflicted,
        ChangeKind::TypeChange,
    ]
    .iter()
    .map(|k| k.as_str())
    .collect()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
