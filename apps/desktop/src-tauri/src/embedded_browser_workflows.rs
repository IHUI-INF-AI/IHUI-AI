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
}