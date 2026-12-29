// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! AI 浏览器工作流:把一段 AI 浏览器操作录成步骤并回放。
//!
//! 设计取舍:
//! - 只持久化到本机应用数据目录, 不随日志/时间线外发;
//! - 录制只收页面操作类动作(白名单), 读取/自省/控制权/工作流自身一律不录,
//!   避免把 `state` 轮询或 `handoff` 混进回放;
//! - 回放期间 [`RUNNING`] 为真, 录制钩子直接跳过, 不会把回放又录成新工作流。

use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock};

pub(crate) const MAX_WORKFLOWS: usize = 50;
pub(crate) const MAX_STEPS: usize = 200;
const MAX_NAME_CHARS: usize = 80;
const MAX_DESC_CHARS: usize = 400;
const MAX_STEP_DELAY_MS: u64 = 1200;
/// 单步失败后的最大重试次数与重试间隔上限(2026-12-27 补工作流重试能力)。
pub(crate) const MAX_STEP_RETRIES: u64 = 5;
const MAX_RETRY_DELAY_MS: u64 = 5000;
/// 定时工作流的最小/最大周期(秒)。
const MIN_SCHEDULE_SECS: u64 = 30;
const MAX_SCHEDULE_SECS: u64 = 7 * 24 * 3600;

/// 回放期间为真: 录制钩子跳过, 防止把回放步骤重复录进去。
static RUNNING: AtomicBool = AtomicBool::new(false);
static ID_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Default)]
struct Store {
    workflows: Vec<Value>,
    recording: bool,
    draft_name: String,
    draft_desc: String,
    draft: Vec<Value>,
    draft_last_ms: u64,
    draft_truncated: bool,
    draft_skipped_sensitive: usize,
}

static STORE: OnceLock<Mutex<Store>> = OnceLock::new();
static STORE_PATH: OnceLock<Option<PathBuf>> = OnceLock::new();

fn store_lock() -> MutexGuard<'static, Store> {
    let m = STORE.get_or_init(|| Mutex::new(Store::default()));
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn clip_chars(raw: &str, max: usize) -> String {
    let trimmed = raw.trim();
    if trimmed.chars().count() <= max {
        return trimmed.to_string();
    }
    trimmed.chars().take(max).collect()
}

/// 回放期间为真, 供录制钩子判断。
pub(crate) fn is_running() -> bool {
    RUNNING.load(Ordering::SeqCst)
}

/// 尝试占用回放锁; 已在回放时返回 false。
pub(crate) fn begin_run() -> bool {
    RUNNING
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_ok()
}

pub(crate) fn end_run() {
    RUNNING.store(false, Ordering::SeqCst);
}

/// 哪些动作可以被录进工作流(页面操作白名单)。
/// 读取/诊断/控制权/工作流自身不在内: 回放它们既无意义也可能改变控制态。
pub(crate) fn is_recordable_action(action: &str) -> bool {
    matches!(
        action,
        "navigate"
            | "click"
            | "type"
            | "hover"
            | "select_option"
            | "fill_form"
            | "scroll"
            | "press_key"
            | "drag"
            | "upload_file"
            | "wait_for_element"
            | "wait_for"
            | "wait_for_response"
            | "new_tab"
            | "switch_tab"
            | "close_tab"
            | "back"
            | "forward"
            | "reload"
            | "home"
            | "storage"
            | "library"
            | "request_rules"
            | "selection"
            | "highlight"
            | "clipboard"
            | "emulate"
            | "wait_for_download"
            | "dialog"
            | "tabs"
            | "zoom"
            | "print"
            | "print_pdf"
            | "save_page"
            | "downloads"
            | "permissions"
            | "site_mode"
            | "network"
    )
}

/// 落盘前清理参数: 去掉一次性的 `preApproved` 凭据/整单超时等运行期字段。
pub(crate) fn sanitize_step_params(params: &Value) -> Value {
    let mut obj = match params.as_object() {
        Some(map) => map.clone(),
        None => return json!({}),
    };
    for key in ["preApproved", "timeout", "workflow"] {
        obj.remove(key);
    }
    Value::Object(obj)
}

/// 启动时挂载持久化路径并载入工作流。
pub(crate) fn init_workflow_store(path: PathBuf) {
    let _ = STORE_PATH.set(Some(path.clone()));
    let Ok(text) = std::fs::read_to_string(&path) else {
        return;
    };
    let Ok(payload) = serde_json::from_str::<Value>(&text) else {
        return;
    };
    let loaded: Vec<Value> = payload
        .get("workflows")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter(|item| item.get("id").and_then(Value::as_str).is_some())
                .take(MAX_WORKFLOWS)
                .cloned()
                .collect()
        })
        .unwrap_or_default();
    let mut guard = store_lock();
    if guard.workflows.is_empty() {
        guard.workflows = loaded;
    }
}

fn persist_workflows(workflows: &[Value]) -> Result<(), String> {
    let Some(Some(path)) = STORE_PATH.get() else {
        return Ok(());
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let payload = json!({ "version": 1, "workflows": workflows });
    let bytes = serde_json::to_vec_pretty(&payload).map_err(|e| format!("序列化工作流失败: {e}"))?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, bytes).map_err(|e| format!("写入工作流临时文件失败: {e}"))?;
    if let Err(e) = std::fs::rename(&tmp, path) {
        let _ = std::fs::remove_file(&tmp);
        return Err(format!("保存工作流文件失败: {e}"));
    }
    Ok(())
}

fn schedule_summary(workflow: &Value) -> Value {
    match workflow.get("schedule") {
        Some(s) if s.is_object() => json!({
            "enabled": s.get("enabled").and_then(Value::as_bool).unwrap_or(false),
            "everySecs": s.get("everySecs").cloned().unwrap_or(Value::Null),
            "nextRunAt": s.get("nextRunAt").cloned().unwrap_or(Value::Null),
            "lastRunAt": s.get("lastRunAt").cloned().unwrap_or(Value::Null),
            "lastOk": s.get("lastOk").cloned().unwrap_or(Value::Null),
            "lastError": s.get("lastError").cloned().unwrap_or(Value::Null),
        }),
        _ => Value::Null,
    }
}

fn summary_of(workflow: &Value) -> Value {
    let steps = workflow
        .get("steps")
        .and_then(Value::as_array)
        .map(|s| s.len())
        .unwrap_or(0);
    json!({
        "id": workflow.get("id").cloned().unwrap_or(Value::Null),
        "name": workflow.get("name").cloned().unwrap_or(Value::Null),
        "description": workflow.get("description").cloned().unwrap_or(Value::Null),
        "createdAt": workflow.get("createdAt").cloned().unwrap_or(Value::Null),
        "updatedAt": workflow.get("updatedAt").cloned().unwrap_or(Value::Null),
        "stepCount": steps,
        "retry": workflow.get("retry").cloned().unwrap_or(Value::Null),
        "schedule": schedule_summary(workflow),
    })
}

/// 捕获一次成功的页面操作; 不在录制中或非白名单动作直接忽略。
/// `sensitive` 为真(密码/验证码等敏感输入目标)时不把参数写进草稿,只递增跳过计数,
/// 避免密码/验证码明文落进本机工作流 JSON。
pub(crate) fn capture_if_recording(action: &str, params: &Value, ok: bool, sensitive: bool) {
    if !ok || is_running() || !is_recordable_action(action) {
        return;
    }
    let mut guard = store_lock();
    if !guard.recording {
        return;
    }
    if sensitive {
        guard.draft_skipped_sensitive = guard.draft_skipped_sensitive.saturating_add(1);
        return;
    }
    if guard.draft.len() >= MAX_STEPS {
        guard.draft_truncated = true;
        return;
    }
    let now = now_ms();
    let delay = if guard.draft_last_ms == 0 {
        0
    } else {
        now.saturating_sub(guard.draft_last_ms).min(MAX_STEP_DELAY_MS)
    };
    guard.draft.push(json!({
        "action": action,
        "params": sanitize_step_params(params),
        "delayMs": delay,
    }));
    guard.draft_last_ms = now;
}

fn status_value(guard: &Store) -> Value {
    let workflows: Vec<Value> = guard.workflows.iter().map(summary_of).collect();
    json!({
        "recording": guard.recording,
        "draftSteps": guard.draft.len(),
        "draftName": if guard.draft_name.is_empty() { Value::Null } else { json!(guard.draft_name) },
        "draftTruncated": guard.draft_truncated,
        "draftSkippedSensitive": guard.draft_skipped_sensitive,
        "running": is_running(),
        "workflows": workflows,
    })
}

pub(crate) fn workflow_status() -> Value {
    let guard = store_lock();
    status_value(&guard)
}

pub(crate) fn workflow_start(params: &Value) -> Value {
    if is_running() {
        return json!({
            "ok": false, "action": "workflow", "operation": "record_start",
            "code": "WORKFLOW_BUSY", "error": "工作流正在回放，等回放结束后再开始录制。",
        });
    }
    let mut guard = store_lock();
    if guard.recording {
        return json!({
            "ok": false, "action": "workflow", "operation": "record_start",
            "code": "WORKFLOW_ALREADY_RECORDING", "error": "已经在录制中，先停止录制再重新开始。",
            "recording": true, "draftSteps": guard.draft.len(),
        });
    }
    guard.recording = true;
    guard.draft.clear();
    guard.draft_last_ms = 0;
    guard.draft_truncated = false;
    guard.draft_skipped_sensitive = 0;
    guard.draft_name = params
        .get("name")
        .and_then(Value::as_str)
        .map(|s| clip_chars(s, MAX_NAME_CHARS))
        .unwrap_or_default();
    guard.draft_desc = params
        .get("description")
        .and_then(Value::as_str)
        .map(|s| clip_chars(s, MAX_DESC_CHARS))
        .unwrap_or_default();
    json!({
        "ok": true, "action": "workflow", "operation": "record_start",
        "recording": true, "draftSteps": 0,
        "hint": "录制已开始：接下来成功的页面操作会按顺序记入草稿，完成后调用 workflow operation=record_stop 保存。",
    })
}

pub(crate) fn workflow_stop(params: &Value) -> Value {
    let (steps, draft_name, draft_desc, truncated, skipped_sensitive) = {
        let mut guard = store_lock();
        if !guard.recording {
            return json!({
                "ok": false, "action": "workflow", "operation": "record_stop",
                "code": "WORKFLOW_NOT_RECORDING", "error": "当前没有在录制工作流，先调用 operation=record_start。",
            });
        }
        guard.recording = false;
        guard.draft_last_ms = 0;
        let steps = std::mem::take(&mut guard.draft);
        let name = std::mem::take(&mut guard.draft_name);
        let desc = std::mem::take(&mut guard.draft_desc);
        let truncated = std::mem::replace(&mut guard.draft_truncated, false);
        let skipped_sensitive = std::mem::take(&mut guard.draft_skipped_sensitive);
        (steps, name, desc, truncated, skipped_sensitive)
    };
    let save = params.get("save").and_then(Value::as_bool).unwrap_or(true);
    if !save {
        return json!({
            "ok": true, "action": "workflow", "operation": "record_stop",
            "saved": false, "discardedSteps": steps.len(),
            "skippedSensitive": skipped_sensitive,
        });
    }
    if steps.is_empty() {
        return json!({
            "ok": true, "action": "workflow", "operation": "record_stop",
            "saved": false, "steps": 0, "code": "WORKFLOW_EMPTY",
            "skippedSensitive": skipped_sensitive,
            "hint": if skipped_sensitive > 0 {
                "只录到敏感输入步骤(密码/验证码等),已全部跳过不落盘;没有可保存的页面操作。"
            } else {
                "没有录到可保存的页面操作。"
            },
        });
    }
    let requested_id = params.get("id").and_then(Value::as_str).map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let requested_name = params.get("name").and_then(Value::as_str).map(|s| clip_chars(s, MAX_NAME_CHARS)).filter(|s| !s.is_empty());
    let requested_desc = params.get("description").and_then(Value::as_str).map(|s| clip_chars(s, MAX_DESC_CHARS));
    let mut guard = store_lock();
    let now = now_ms();
    let mut workflows = guard.workflows.clone();
    let existing_idx = requested_id
        .as_ref()
        .and_then(|id| workflows.iter().position(|w| w.get("id").and_then(Value::as_str) == Some(id.as_str())));
    let name = if let Some(n) = requested_name {
        n
    } else if !draft_name.is_empty() {
        draft_name
    } else if let Some(idx) = existing_idx {
        workflows[idx]
            .get("name")
            .and_then(Value::as_str)
            .unwrap_or("工作流")
            .to_string()
    } else {
        let mut n = workflows.len() + 1;
        loop {
            let candidate = format!("工作流 {n}");
            if !workflows.iter().any(|w| w.get("name").and_then(Value::as_str) == Some(candidate.as_str())) {
                break candidate;
            }
            n += 1;
        }
    };
    let description = requested_desc.unwrap_or(draft_desc);
    let workflow = if let Some(idx) = existing_idx {
        let created = workflows[idx].get("createdAt").cloned().unwrap_or(json!(now));
        let id = workflows[idx]["id"].clone();
        let wf = json!({
            "id": id, "name": name, "description": description,
            "createdAt": created, "updatedAt": now, "steps": steps,
        });
        workflows[idx] = wf.clone();
        wf
    } else {
        if workflows.len() >= MAX_WORKFLOWS {
            return json!({
                "ok": false, "action": "workflow", "operation": "record_stop",
                "code": "WORKFLOW_LIMIT",
                "error": format!("工作流数量已达上限 {MAX_WORKFLOWS} 个，请先删除不用的工作流。"),
                "steps": steps.len(),
            });
        }
        let id = format!("wf-{now}-{}", ID_SEQ.fetch_add(1, Ordering::Relaxed));
        let wf = json!({
            "id": id, "name": name, "description": description,
            "createdAt": now, "updatedAt": now, "steps": steps,
        });
        workflows.push(wf.clone());
        wf
    };
    if let Err(err) = persist_workflows(&workflows) {
        return json!({
            "ok": false, "action": "workflow", "operation": "record_stop",
            "code": "WORKFLOW_SAVE_FAILED", "error": err, "steps": steps.len(),
        });
    }
    guard.workflows = workflows;
    let step_count = workflow["steps"].as_array().map(|s| s.len()).unwrap_or(0);
    json!({
        "ok": true, "action": "workflow", "operation": "record_stop",
        "saved": true, "steps": step_count, "truncated": truncated,
        "skippedSensitive": skipped_sensitive,
        "workflow": workflow,
        "summary": summary_of(&workflow),
    })
}

pub(crate) fn workflow_get(id: &str) -> Value {
    let id = id.trim();
    if id.is_empty() {
        return json!({
            "ok": false, "action": "workflow", "operation": "get",
            "code": "WORKFLOW_NOT_FOUND", "error": "workflow get 需要 id。",
        });
    }
    let guard = store_lock();
    for wf in &guard.workflows {
        if wf.get("id").and_then(Value::as_str) == Some(id)
            || wf.get("name").and_then(Value::as_str) == Some(id)
        {
            return json!({
                "ok": true, "action": "workflow", "operation": "get",
                "workflow": wf,
            });
        }
    }
    json!({
        "ok": false, "action": "workflow", "operation": "get",
        "code": "WORKFLOW_NOT_FOUND", "error": format!("未找到工作流: {id}"),
    })
}

pub(crate) fn workflow_delete(id: &str) -> Value {
    let id = id.trim();
    if id.is_empty() {
        return json!({
            "ok": false, "action": "workflow", "operation": "delete",
            "code": "WORKFLOW_NOT_FOUND", "error": "workflow delete 需要 id。",
        });
    }
    let mut guard = store_lock();
    let Some(idx) = guard.workflows.iter().position(|w| w.get("id").and_then(Value::as_str) == Some(id)) else {
        return json!({
            "ok": false, "action": "workflow", "operation": "delete",
            "code": "WORKFLOW_NOT_FOUND", "error": format!("未找到工作流: {id}"),
        });
    };
    let mut next = guard.workflows.clone();
    let removed = next.remove(idx);
    if let Err(err) = persist_workflows(&next) {
        return json!({
            "ok": false, "action": "workflow", "operation": "delete",
            "code": "WORKFLOW_SAVE_FAILED", "error": err,
        });
    }
    guard.workflows = next;
    json!({
        "ok": true, "action": "workflow", "operation": "delete",
        "deletedId": removed.get("id").cloned().unwrap_or(Value::Null),
        "deletedName": removed.get("name").cloned().unwrap_or(Value::Null),
        "workflows": guard.workflows.iter().map(summary_of).collect::<Vec<_>>(),
    })
}

/// 工作流级重试配置校验: `retry = { maxRetries: 0-5, retryDelayMs: 0-5000 }`。
fn normalize_retry_config(raw: &Value) -> Result<Value, String> {
    let obj = raw
        .as_object()
        .ok_or_else(|| "retry 必须是对象 {maxRetries, retryDelayMs}".to_string())?;
    let max_retries = match obj.get("maxRetries") {
        None | Some(Value::Null) => 0,
        Some(v) => v
            .as_u64()
            .ok_or_else(|| "retry.maxRetries 必须是 0-5 的整数".to_string())?,
    };
    if max_retries > MAX_STEP_RETRIES {
        return Err(format!(
            "retry.maxRetries 必须在 0-{MAX_STEP_RETRIES} 之间"
        ));
    }
    let retry_delay_ms = match obj.get("retryDelayMs") {
        None | Some(Value::Null) => 300,
        Some(v) => v
            .as_u64()
            .ok_or_else(|| "retry.retryDelayMs 必须是 0-5000 的整数".to_string())?
            .min(MAX_RETRY_DELAY_MS),
    };
    Ok(json!({ "maxRetries": max_retries, "retryDelayMs": retry_delay_ms }))
}

/// 定时配置校验: `schedule = { everySecs: 30-604800, enabled, vars, runNow }`。
/// 保留原 nextRunAt(仍在未来且不超过一个周期时), 避免每次 update 都重置倒计时。
fn normalize_schedule_config(raw: &Value, now: u64, prev: Option<&Value>) -> Result<Value, String> {
    let obj = raw
        .as_object()
        .ok_or_else(|| "schedule 必须是对象 {everySecs, enabled, vars}".to_string())?;
    let every_secs = obj.get("everySecs").and_then(Value::as_u64).ok_or_else(|| {
        format!("schedule.everySecs 必须是 {MIN_SCHEDULE_SECS}-{MAX_SCHEDULE_SECS} 的整数(秒)")
    })?;
    if !(MIN_SCHEDULE_SECS..=MAX_SCHEDULE_SECS).contains(&every_secs) {
        return Err(format!(
            "schedule.everySecs 必须在 {MIN_SCHEDULE_SECS}-{MAX_SCHEDULE_SECS} 秒之间"
        ));
    }
    let enabled = obj.get("enabled").and_then(Value::as_bool).unwrap_or(true);
    let vars = obj
        .get("vars")
        .filter(|v| v.is_object())
        .cloned()
        .unwrap_or_else(|| json!({}));
    let run_now = obj.get("runNow").and_then(Value::as_bool).unwrap_or(false);
    let keep_next = prev
        .and_then(|p| p.get("nextRunAt"))
        .and_then(Value::as_u64)
        .filter(|n| *n > now && *n <= now + every_secs * 1000);
    let next_run_at = if !enabled {
        0
    } else if run_now {
        now
    } else {
        keep_next.unwrap_or(now + every_secs * 1000)
    };
    Ok(json!({
        "enabled": enabled,
        "everySecs": every_secs,
        "vars": vars,
        "nextRunAt": next_run_at,
        "lastRunAt": prev.and_then(|p| p.get("lastRunAt")).cloned().unwrap_or(Value::Null),
        "lastOk": prev.and_then(|p| p.get("lastOk")).cloned().unwrap_or(Value::Null),
        "lastError": prev.and_then(|p| p.get("lastError")).cloned().unwrap_or(Value::Null),
    }))
}

/// 更新工作流元配置(2026-12-27): 支持改名/描述、失败重试配置、定时调度配置。
/// 步骤内容不改(由录制/重录产生), 避免绕过录制白名单与敏感输入过滤。
pub(crate) fn workflow_update(params: &Value) -> Value {
    let key = params
        .get("id")
        .and_then(Value::as_str)
        .or_else(|| params.get("name").and_then(Value::as_str))
        .map(str::trim)
        .unwrap_or("");
    if key.is_empty() {
        return json!({
            "ok": false, "action": "workflow", "operation": "update",
            "code": "WORKFLOW_NOT_FOUND", "error": "workflow update 需要 id 或 name。",
        });
    }
    let Some(obj) = params.as_object() else {
        return json!({
            "ok": false, "action": "workflow", "operation": "update",
            "code": "PARAM_INVALID", "error": "workflow update 参数必须是对象。",
        });
    };
    if obj.contains_key("steps") {
        return json!({
            "ok": false, "action": "workflow", "operation": "update",
            "code": "PARAM_INVALID",
            "error": "workflow update 不支持直接改 steps；步骤内容由录制/重录产生，可用 retry / schedule 调整行为。",
        });
    }
    let mut guard = store_lock();
    let Some(idx) = guard.workflows.iter().position(|w| {
        w.get("id").and_then(Value::as_str) == Some(key)
            || w.get("name").and_then(Value::as_str) == Some(key)
    }) else {
        return json!({
            "ok": false, "action": "workflow", "operation": "update",
            "code": "WORKFLOW_NOT_FOUND", "error": format!("未找到工作流: {key}"),
        });
    };
    let now = now_ms();
    let mut wf = guard.workflows[idx].clone();
    if let Some(new_name) = obj.get("newName").and_then(Value::as_str) {
        let clipped = clip_chars(new_name, MAX_NAME_CHARS);
        if !clipped.is_empty() {
            wf["name"] = json!(clipped);
        }
    }
    if let Some(desc) = obj.get("description").and_then(Value::as_str) {
        wf["description"] = json!(clip_chars(desc, MAX_DESC_CHARS));
    }
    if obj.contains_key("retry") {
        if obj["retry"].is_null() {
            if let Some(map) = wf.as_object_mut() {
                map.remove("retry");
            }
        } else {
            match normalize_retry_config(&obj["retry"]) {
                Ok(r) => wf["retry"] = r,
                Err(err) => {
                    return json!({
                        "ok": false, "action": "workflow", "operation": "update",
                        "code": "PARAM_INVALID", "error": err,
                    });
                }
            }
        }
    }
    if obj.contains_key("schedule") {
        if obj["schedule"].is_null() {
            if let Some(map) = wf.as_object_mut() {
                map.remove("schedule");
            }
        } else {
            match normalize_schedule_config(&obj["schedule"], now, wf.get("schedule")) {
                Ok(s) => wf["schedule"] = s,
                Err(err) => {
                    return json!({
                        "ok": false, "action": "workflow", "operation": "update",
                        "code": "PARAM_INVALID", "error": err,
                    });
                }
            }
        }
    }
    wf["updatedAt"] = json!(now);
    let mut next = guard.workflows.clone();
    next[idx] = wf.clone();
    if let Err(err) = persist_workflows(&next) {
        return json!({
            "ok": false, "action": "workflow", "operation": "update",
            "code": "WORKFLOW_SAVE_FAILED", "error": err,
        });
    }
    guard.workflows = next;
    json!({
        "ok": true, "action": "workflow", "operation": "update",
        "workflow": wf,
        "summary": summary_of(&wf),
    })
}

/// `workflow operation=schedule` 入口: 接受 `schedule` 对象或平铺的
/// `everySecs / enabled / vars / runNow`, 统一转给 workflow_update。
pub(crate) fn workflow_schedule(params: &Value) -> Value {
    let Some(obj) = params.as_object() else {
        return json!({
            "ok": false, "action": "workflow", "operation": "schedule",
            "code": "PARAM_INVALID", "error": "workflow schedule 参数必须是对象。",
        });
    };
    let mut next = serde_json::Map::new();
    if let Some(id) = obj.get("id") {
        next.insert("id".to_string(), id.clone());
    }
    if let Some(name) = obj.get("name") {
        next.insert("name".to_string(), name.clone());
    }
    if obj.contains_key("schedule") {
        next.insert("schedule".to_string(), obj["schedule"].clone());
    } else if obj.contains_key("everySecs") || obj.contains_key("enabled") {
        let mut sched = serde_json::Map::new();
        for k in ["everySecs", "enabled", "vars", "runNow"] {
            if let Some(v) = obj.get(k) {
                sched.insert(k.to_string(), v.clone());
            }
        }
        next.insert("schedule".to_string(), Value::Object(sched));
    } else {
        return json!({
            "ok": false, "action": "workflow", "operation": "schedule",
            "code": "PARAM_INVALID",
            "error": "workflow schedule 需要 schedule 对象或 everySecs(30-604800)/enabled/vars；schedule=null 关闭定时。",
        });
    }
    workflow_update(&Value::Object(next))
}

/// 单步重试策略: 步骤级 > 工作流级 > 本次 run 参数; 次数上限 5、间隔上限 5000ms。
pub(crate) fn step_retry_policy(step: &Value, workflow: &Value, run_params: &Value) -> (u64, u64) {
    let step_retries = step.get("retries").and_then(Value::as_u64);
    let wf_retries = workflow
        .get("retry")
        .and_then(|r| r.get("maxRetries"))
        .and_then(Value::as_u64);
    let run_retries = run_params
        .get("maxRetries")
        .and_then(Value::as_u64)
        .or_else(|| run_params.get("retries").and_then(Value::as_u64));
    let retries = step_retries
        .or(wf_retries)
        .or(run_retries)
        .unwrap_or(0)
        .min(MAX_STEP_RETRIES);
    let step_delay = step.get("retryDelayMs").and_then(Value::as_u64);
    let wf_delay = workflow
        .get("retry")
        .and_then(|r| r.get("retryDelayMs"))
        .and_then(Value::as_u64);
    let run_delay = run_params.get("retryDelayMs").and_then(Value::as_u64);
    let delay = step_delay
        .or(wf_delay)
        .or(run_delay)
        .unwrap_or(300)
        .min(MAX_RETRY_DELAY_MS);
    (retries, delay)
}

/// 取出到期的定时工作流并把 nextRunAt 推进一个周期(防止重入/重复触发)。
/// 返回 (workflow id, vars) 列表; 执行结果由 [`workflow_schedule_finish`] 回写。
pub(crate) fn workflow_take_due(now: u64) -> Vec<(String, Value)> {
    let mut guard = store_lock();
    let mut next = guard.workflows.clone();
    let mut due: Vec<(String, Value)> = Vec::new();
    let mut changed = false;
    for wf in next.iter_mut() {
        let id = wf.get("id").and_then(Value::as_str).unwrap_or("").to_string();
        let Some(sched) = wf.get_mut("schedule").and_then(Value::as_object_mut) else {
            continue;
        };
        let enabled = sched.get("enabled").and_then(Value::as_bool).unwrap_or(false);
        let every = sched.get("everySecs").and_then(Value::as_u64).unwrap_or(0);
        let next_run = sched.get("nextRunAt").and_then(Value::as_u64).unwrap_or(0);
        if !enabled || every == 0 || next_run == 0 || next_run > now {
            continue;
        }
        let vars = sched.get("vars").cloned().unwrap_or_else(|| json!({}));
        sched.insert("nextRunAt".to_string(), json!(now + every * 1000));
        sched.insert("lastRunAt".to_string(), json!(now));
        changed = true;
        if !id.is_empty() {
            due.push((id, vars));
        }
    }
    if changed {
        let _ = persist_workflows(&next);
        guard.workflows = next;
    }
    due
}

/// 回写定时运行结果(lastOk/lastError), 供 workflow status 查看。
pub(crate) fn workflow_schedule_finish(id: &str, ok: bool, error: Option<String>) {
    let mut guard = store_lock();
    let mut next = guard.workflows.clone();
    let Some(wf) = next
        .iter_mut()
        .find(|w| w.get("id").and_then(Value::as_str) == Some(id))
    else {
        return;
    };
    let Some(sched) = wf.get_mut("schedule").and_then(Value::as_object_mut) else {
        return;
    };
    sched.insert("lastOk".to_string(), json!(ok));
    match (ok, error) {
        (false, Some(err)) => {
            sched.insert("lastError".to_string(), json!(clip_chars(&err, 300)));
        }
        _ => {
            sched.insert("lastError".to_string(), Value::Null);
        }
    }
    let _ = persist_workflows(&next);
    guard.workflows = next;
}

/// 桌面端进程存活期间的定时工作流调度器: 每 20 秒查一次到期项并顺序回放。
/// 应用退出后不触发(不装系统计划任务); 用户接管/等待用户时由执行面返回
/// USER_TAKEOVER/AWAITING_USER 并记为 lastError, 不会偷偷操作页面。
pub(crate) fn spawn_scheduler(app: tauri::AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(20)).await;
            let due = workflow_take_due(now_ms());
            for (id, vars) in due {
                let result = crate::embedded_browser_agent::embedded_browser_agent(
                    app.clone(),
                    "workflow".to_string(),
                    Some(json!({ "operation": "run", "id": id, "vars": vars })),
                )
                .await;
                let (ok, err) = match &result {
                    Ok(v) => (
                        v.get("ok").and_then(Value::as_bool).unwrap_or(false),
                        v.get("error").and_then(Value::as_str).map(|s| s.to_string()),
                    ),
                    Err(e) => (false, Some(e.clone())),
                };
                workflow_schedule_finish(&id, ok, err);
            }
        }
    });
}

/// 按 id 或名称取完整工作流; 找不到返回 (错误码, 人话)。
pub(crate) fn workflow_plan(id: &str, name: Option<&str>) -> Result<Value, (String, String)> {
    let id = id.trim();
    let name = name.map(|s| s.trim()).filter(|s| !s.is_empty());
    if id.is_empty() && name.is_none() {
        return Err((
            "WORKFLOW_NOT_FOUND".to_string(),
            "workflow run 需要 id 或 name。".to_string(),
        ));
    }
    let guard = store_lock();
    let found = guard.workflows.iter().find(|wf| {
        wf.get("id").and_then(Value::as_str) == Some(id)
            || name.is_some_and(|n| {
                wf.get("name").and_then(Value::as_str) == Some(n)
                    || wf.get("id").and_then(Value::as_str) == Some(n)
            })
    });
    match found {
        Some(wf) => Ok(wf.clone()),
        None => Err((
            "WORKFLOW_NOT_FOUND".to_string(),
            format!("未找到工作流: {}", if id.is_empty() { name.unwrap_or("") } else { id }),
        )),
    }
}

/// 把参数里的 `{{变量名}}` 替换为 vars 中同名值; 未知占位符原样保留。
pub(crate) fn substitute_vars(value: &Value, vars: &Value) -> Value {
    let Some(map) = vars.as_object() else {
        return value.clone();
    };
    if map.is_empty() {
        return value.clone();
    }
    match value {
        Value::String(s) => {
            if !s.contains("{{") {
                return Value::String(s.clone());
            }
            let mut out = String::with_capacity(s.len());
            let mut rest = s.as_str();
            while let Some(start) = rest.find("{{") {
                out.push_str(&rest[..start]);
                let after = &rest[start + 2..];
                if let Some(end) = after.find("}}") {
                    let key = after[..end].trim();
                    if let Some(replacement) = map.get(key).and_then(Value::as_str) {
                        out.push_str(replacement);
                    } else {
                        out.push_str(&rest[start..start + 2 + end + 2]);
                    }
                    rest = &after[end + 2..];
                } else {
                    out.push_str(&rest[start..]);
                    rest = "";
                    break;
                }
            }
            out.push_str(rest);
            Value::String(out)
        }
        Value::Array(items) => Value::Array(items.iter().map(|item| substitute_vars(item, vars)).collect()),
        Value::Object(obj) => Value::Object(
            obj.iter()
                .map(|(k, v)| (k.clone(), substitute_vars(v, vars)))
                .collect(),
        ),
        other => other.clone(),
    }
}

/// 启动时调用方是否已有持久化路径(测试辅助用)。
#[allow(dead_code)]
pub(crate) fn store_path() -> Option<&'static PathBuf> {
    STORE_PATH.get().and_then(|p| p.as_ref())
}

/// 给路径上的 JSON 文本做一次可读校验(测试辅助用)。
#[allow(dead_code)]
pub(crate) fn load_from_path(path: &Path) -> Vec<Value> {
    let Ok(text) = std::fs::read_to_string(path) else {
        return Vec::new();
    };
    let Ok(payload) = serde_json::from_str::<Value>(&text) else {
        return Vec::new();
    };
    payload
        .get("workflows")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn reset_store() {
        let mut guard = store_lock();
        guard.workflows.clear();
        guard.recording = false;
        guard.draft.clear();
        guard.draft_last_ms = 0;
        guard.draft_truncated = false;
        guard.draft_skipped_sensitive = 0;
        guard.draft_name.clear();
        guard.draft_desc.clear();
        RUNNING.store(false, Ordering::SeqCst);
    }

    fn test_lock() -> MutexGuard<'static, ()> {
        static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
        LOCK.get_or_init(|| Mutex::new(()))
            .lock()
            .unwrap_or_else(|p| p.into_inner())
    }

    #[test]
    fn recordable_action_allowlist_excludes_readonly_and_control() {
        for a in ["navigate", "click", "type", "fill_form", "wait_for", "drag", "upload_file", "tabs"] {
            assert!(is_recordable_action(a), "{a} 应当可录制");
        }
        for a in ["state", "history", "workflow", "control", "handoff", "resume", "confirm", "snapshot", "extract_dom", "audit", "inspect"] {
            assert!(!is_recordable_action(a), "{a} 不该被录进工作流");
        }
    }

    #[test]
    fn sanitize_step_params_strips_runtime_credentials() {
        let cleaned = sanitize_step_params(&json!({
            "selector": "#q", "text": "你好", "preApproved": true, "timeout": 30000
        }));
        assert_eq!(cleaned, json!({"selector": "#q", "text": "你好"}));
        assert_eq!(sanitize_step_params(&json!("not-an-object")), json!({}));
    }

    #[test]
    fn substitute_vars_handles_nested_and_unknown_placeholders() {
        let vars = json!({"q": "笔记本", "n": 3});
        let out = substitute_vars(
            &json!({ "text": "搜索 {{q}}", "list": ["{{q}}/{{missing}}", 5], "nested": {"k": "{{ n }}" } }),
            &vars,
        );
        assert_eq!(out["text"], "搜索 笔记本");
        assert_eq!(out["list"][0], "笔记本/{{missing}}");
        assert_eq!(out["list"][1], 5);
        assert_eq!(out["nested"]["k"], "{{ n }}");
    }

    #[test]
    fn record_capture_and_stop_persists_workflow() {
        let _lock = test_lock();
        reset_store();
        let started = workflow_start(&json!({"name": "测试流程"}));
        assert_eq!(started["ok"], true);
        assert_eq!(started["recording"], true);
        capture_if_recording("state", &json!({}), true, false);
        capture_if_recording("click", &json!({"selector": "#go", "preApproved": true}), true, false);
        capture_if_recording("type", &json!({"selector": "#q", "text": "你好"}), false, false);
        capture_if_recording("type", &json!({"selector": "#q", "text": "你好"}), true, false);
        capture_if_recording(
            "type",
            &json!({"selector": "#password", "text": "secret-password-123"}),
            true,
            true,
        );
        {
            let guard = store_lock();
            assert_eq!(guard.draft.len(), 2, "应只记录两个成功的页面操作");
            assert_eq!(guard.draft_skipped_sensitive, 1, "敏感输入必须被跳过而计数");
        }
        let stopped = workflow_stop(&json!({}));
        assert_eq!(stopped["ok"], true);
        assert_eq!(stopped["saved"], true);
        assert_eq!(stopped["steps"], 2);
        assert_eq!(stopped["skippedSensitive"], 1);
        let serialized = serde_json::to_string(&stopped).unwrap();
        assert!(
            !serialized.contains("secret-password-123"),
            "敏感输入值不得出现在保存回执：{serialized}"
        );
        let wf = &stopped["workflow"];
        assert_eq!(wf["name"], "测试流程");
        assert_eq!(wf["steps"][0]["action"], "click");
        assert!(wf["steps"][0]["params"].get("preApproved").is_none());
        assert_eq!(wf["steps"][1]["params"]["text"], "你好");
        let id = wf["id"].as_str().unwrap().to_string();
        let got = workflow_get(&id);
        assert_eq!(got["ok"], true);
        assert_eq!(got["workflow"]["steps"].as_array().unwrap().len(), 2);
        let deleted = workflow_delete(&id);
        assert_eq!(deleted["ok"], true);
        assert_eq!(deleted["deletedId"], id);
        assert_eq!(workflow_get(&id)["ok"], false);
        reset_store();
    }

    #[test]
    fn capture_skips_while_replaying_and_empty_stop_reports_empty() {
        let _lock = test_lock();
        reset_store();
        workflow_start(&json!({}));
        assert!(begin_run());
        capture_if_recording("click", &json!({"selector": "#x"}), true, false);
        end_run();
        {
            let guard = store_lock();
            assert!(guard.draft.is_empty(), "回放期间不能重复录制");
        }
        let stopped = workflow_stop(&json!({}));
        assert_eq!(stopped["ok"], true);
        assert_eq!(stopped["saved"], false);
        assert_eq!(stopped["code"], "WORKFLOW_EMPTY");
        assert_eq!(workflow_stop(&json!({}))["code"], "WORKFLOW_NOT_RECORDING");
        reset_store();
    }

    #[test]
    fn running_lock_is_single_holder() {
        let _lock = test_lock();
        reset_store();
        assert!(begin_run());
        assert!(!begin_run());
        assert!(is_running());
        end_run();
        assert!(!is_running());
        reset_store();
    }

    #[test]
    fn workflow_update_sets_retry_and_schedule_and_clears() {
        let _lock = test_lock();
        reset_store();
        workflow_start(&json!({"name": "定时流程"}));
        capture_if_recording("click", &json!({"selector": "#go"}), true, false);
        let saved = workflow_stop(&json!({}));
        assert_eq!(saved["ok"], true);
        let id = saved["workflow"]["id"].as_str().unwrap().to_string();

        let upd = workflow_update(&json!({"id": id, "retry": {"maxRetries": 2, "retryDelayMs": 120}}));
        assert_eq!(upd["ok"], true);
        assert_eq!(upd["workflow"]["retry"]["maxRetries"], 2);
        assert_eq!(upd["workflow"]["retry"]["retryDelayMs"], 120);

        let bad = workflow_update(&json!({"id": id, "retry": {"maxRetries": 99}}));
        assert_eq!(bad["ok"], false);
        assert_eq!(bad["code"], "PARAM_INVALID");

        let bad_steps = workflow_update(&json!({"id": id, "steps": []}));
        assert_eq!(bad_steps["code"], "PARAM_INVALID");

        let sched = workflow_schedule(&json!({"id": id, "everySecs": 60, "vars": {"q": "x"}}));
        assert_eq!(sched["ok"], true);
        assert_eq!(sched["workflow"]["schedule"]["enabled"], true);
        assert_eq!(sched["workflow"]["schedule"]["everySecs"], 60);
        assert!(sched["workflow"]["schedule"]["nextRunAt"].as_u64().unwrap() > now_ms());
        assert_eq!(workflow_status()["workflows"][0]["schedule"]["everySecs"], 60);
        assert_eq!(workflow_status()["workflows"][0]["retry"]["maxRetries"], 2);

        let too_fast = workflow_schedule(&json!({"id": id, "everySecs": 5}));
        assert_eq!(too_fast["ok"], false);

        let got = workflow_get(&id);
        assert_eq!(got["workflow"]["schedule"]["everySecs"], 60);

        let cleared = workflow_update(&json!({"id": id, "schedule": null, "retry": null}));
        assert_eq!(cleared["ok"], true);
        assert!(cleared["workflow"].get("schedule").is_none());
        assert!(cleared["workflow"].get("retry").is_none());
        reset_store();
    }

    #[test]
    fn due_schedule_fires_once_and_advances() {
        let _lock = test_lock();
        reset_store();
        workflow_start(&json!({}));
        capture_if_recording("click", &json!({"selector": "#go"}), true, false);
        let saved = workflow_stop(&json!({}));
        let id = saved["workflow"]["id"].as_str().unwrap().to_string();
        let sched = workflow_schedule(&json!({"id": id, "everySecs": 30, "runNow": true}));
        assert_eq!(sched["ok"], true);
        let now = now_ms();
        let due = workflow_take_due(now);
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].0, id);
        let again = workflow_take_due(now + 1000);
        assert!(again.is_empty(), "下一周期未到前不得重复触发");
        let after = workflow_take_due(now + 31_000);
        assert_eq!(after.len(), 1);
        workflow_schedule_finish(&id, false, Some("USER_TAKEOVER: 用户已接管".to_string()));
        let status = workflow_status();
        let s = &status["workflows"][0]["schedule"];
        assert_eq!(s["lastOk"], false);
        assert!(s["lastError"].as_str().unwrap().contains("USER_TAKEOVER"));
        workflow_schedule_finish(&id, true, None);
        assert_eq!(workflow_status()["workflows"][0]["schedule"]["lastOk"], true);
        reset_store();
    }

    #[test]
    fn step_retry_policy_prefers_step_then_workflow_then_run() {
        let step = json!({"retries": 2, "retryDelayMs": 50});
        let wf = json!({"retry": {"maxRetries": 3, "retryDelayMs": 400}});
        let run = json!({"maxRetries": 4, "retryDelayMs": 900});
        assert_eq!(step_retry_policy(&step, &wf, &run), (2, 50));
        assert_eq!(step_retry_policy(&json!({}), &wf, &run), (3, 400));
        assert_eq!(step_retry_policy(&json!({}), &json!({}), &run), (4, 900));
        assert_eq!(step_retry_policy(&json!({}), &json!({}), &json!({})), (0, 300));
        assert_eq!(
            step_retry_policy(
                &json!({"retries": 99, "retryDelayMs": 99999}),
                &json!({}),
                &json!({})
            ),
            (5, 5000)
        );
    }
}