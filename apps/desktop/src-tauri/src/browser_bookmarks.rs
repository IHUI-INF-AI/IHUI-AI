// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 内嵌浏览器「书签 / 最近历史」持久化(2026-10-17 立)。
//!
//! 为什么单开一个文件:内嵌浏览器的标签会话在 `embedded_browser.rs` 里是**内存态**
//! (关窗即散),而书签/历史必须跨重启存活。这里把**纯函数**(Chrome/Edge 书签树展开、
//! URL 过滤、去重/截断)与**薄胶水**(6 个 `#[tauri::command]`)分开,纯函数可在没有
//! tauri 运行时的情况下真跑单测。
//!
//! 落点:`<app_data_dir>/browser-bookmarks.json`(与 `desktop_prefs` 的 app_config_dir
//! 分家:书签属于用户内容,不是行为偏好)。结构体统一 `rename_all = "camelCase"`,
//! 与前端消费的字段名按行为规格;时间戳为 Unix 毫秒。
//!
//! 安全边界:只接受 `http` / `https` 地址(复用 `embedded_browser::is_browsable_url`),
//! 系统书签导入只读 Chrome/Edge 的 Bookmarks JSON,不触碰其它文件。

use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager};

use crate::embedded_browser::is_browsable_url;

/// 持久化文件名(位于 app_data_dir 根下)。
const STORE_FILE_NAME: &str = "browser-bookmarks.json";

/// 书签条数上限(防御性:导入超大书签树时不无限膨胀)。
const MAX_BOOKMARKS: usize = 2_000;

/// 最近历史条数上限(超出丢最旧)。
const MAX_HISTORY: usize = 500;

/// 同进程内书签 id 的序号,避免同一毫秒内连续添加撞 id。
static ID_SEQ: AtomicU64 = AtomicU64::new(0);

/// 一条书签。字段名即前端消费名(`id` / `url` / `title` / `createdAt`)。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bookmark {
    pub id: String,
    pub url: String,
    pub title: String,
    /// Unix 毫秒。
    pub created_at: i64,
}

/// 一条最近访问记录。同一 URL 只保留最近一次。
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub url: String,
    pub title: String,
    /// Unix 毫秒。
    pub visited_at: i64,
}

/// 落盘结构:书签与历史同一个 JSON 文件(原子性一次写,读取一次到位)。
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct BrowserData {
    pub bookmarks: Vec<Bookmark>,
    pub history: Vec<HistoryEntry>,
}

/// 系统书签导入结果(前端据此提示「导入 N 条 / 跳过 M 条」)。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportSummary {
    /// 本次新增的书签数。
    pub imported: usize,
    /// 已存在(按 URL 去重)而跳过的条数。
    pub skipped: usize,
    /// 从系统浏览器读到的有效书签总数。
    pub total: usize,
    /// 实际读取到书签的浏览器名(如 `Chrome` / `Edge`)。
    pub sources: Vec<String>,
}

// ==================== 纯函数:归一化 / 时间 / 解析 ====================

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn new_bookmark_id(now_ms: i64) -> String {
    let seq = ID_SEQ.fetch_add(1, Ordering::Relaxed);
    format!("bm-{now_ms}-{seq}")
}

/// 就地归一:丢非法 URL、按 URL 去重(保留靠前/较新的那条)、按上限截断。
fn normalize(data: &mut BrowserData) {
    data.bookmarks
        .retain(|b| !b.id.trim().is_empty() && is_browsable_url(&b.url));
    let mut seen = HashSet::new();
    data.bookmarks.retain(|b| seen.insert(b.url.clone()));
    data.bookmarks.truncate(MAX_BOOKMARKS);

    data.history.retain(|h| is_browsable_url(&h.url));
    let mut seen = HashSet::new();
    data.history.retain(|h| seen.insert(h.url.clone()));
    data.history.truncate(MAX_HISTORY);
}

/// 账号同步落地前的兜底清洗:裁空白、补空 id/标题、丢弃非法 URL、去重并截断。
fn sanitize_sync_data(mut data: BrowserData) -> BrowserData {
    let now = now_ms();
    for b in &mut data.bookmarks {
        b.id = b.id.trim().to_string();
        b.url = b.url.trim().to_string();
        b.title = b.title.trim().to_string();
        if b.id.is_empty() {
            b.id = new_bookmark_id(now);
        }
        if b.title.is_empty() {
            b.title = b.url.clone();
        }
        if b.created_at <= 0 {
            b.created_at = now;
        }
    }
    for h in &mut data.history {
        h.url = h.url.trim().to_string();
        h.title = h.title.trim().to_string();
        if h.title.is_empty() {
            h.title = h.url.clone();
        }
        if h.visited_at <= 0 {
            h.visited_at = now;
        }
    }
    normalize(&mut data);
    data
}

/// 从 Chrome/Edge 的 Bookmarks JSON 里递归收集 `(url, title)`。
///
/// 结构固定为 `roots.{bookmark_bar,other,synced}.children[]`,文件夹再嵌套
/// `children`;只认 `type == "url"` 且地址可浏览的节点。
fn collect_bookmarks(node: &Value, out: &mut Vec<(String, String)>) {
    if let Some(children) = node.get("children").and_then(Value::as_array) {
        for child in children {
            collect_bookmarks(child, out);
        }
    }
    if node.get("type").and_then(Value::as_str) != Some("url") {
        return;
    }
    let Some(url) = node.get("url").and_then(Value::as_str) else {
        return;
    };
    if !is_browsable_url(url) {
        return;
    }
    let title = node
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|t| !t.is_empty())
        .unwrap_or(url);
    out.push((url.trim().to_string(), title.to_string()));
}

/// 展开整份 Bookmarks JSON:优先走 `roots`,缺失时退化为整棵树扫描。
fn parse_bookmarks_json(json: &Value) -> Vec<(String, String)> {
    let mut out = Vec::new();
    match json.get("roots") {
        Some(roots) if roots.is_object() => {
            if let Some(map) = roots.as_object() {
                for root in map.values() {
                    collect_bookmarks(root, &mut out);
                }
            }
        }
        _ => collect_bookmarks(json, &mut out),
    }
    out
}

/// 系统浏览器书签文件清单:`(Bookmarks 文件路径, 浏览器名)`。
///
/// 覆盖 Chrome / Edge 的 `Default` 与 `Profile *` 配置目录(多用户配置常见形态)。
fn system_bookmark_files() -> Result<Vec<(PathBuf, &'static str)>, String> {
    let local = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .ok_or_else(|| "无法读取 LOCALAPPDATA 环境变量,无法定位系统浏览器书签".to_string())?;
    let browsers = [
        (local.join("Google").join("Chrome").join("User Data"), "Chrome"),
        (local.join("Microsoft").join("Edge").join("User Data"), "Edge"),
    ];
    let mut files = Vec::new();
    for (user_data, browser) in browsers {
        if !user_data.is_dir() {
            continue;
        }
        let default = user_data.join("Default").join("Bookmarks");
        if default.is_file() {
            files.push((default, browser));
        }
        let mut profiles: Vec<PathBuf> = std::fs::read_dir(&user_data)
            .map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path()).collect())
            .unwrap_or_default();
        profiles.sort();
        for profile in profiles {
            let name = profile.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if name.starts_with("Profile ") {
                let file = profile.join("Bookmarks");
                if file.is_file() {
                    files.push((file, browser));
                }
            }
        }
    }
    Ok(files)
}

// ==================== 持久化 I/O ====================

fn store_path_in(data_dir: &Path) -> PathBuf {
    data_dir.join(STORE_FILE_NAME)
}

/// 同目录兄弟路径:在主文件名后直接追加后缀(`.tmp` / `.bak`)。
///
/// 为什么不用 `with_extension`:它会把 `.json` 吃掉,产出 `browser-bookmarks.tmp`,
/// 与既有 `browser-store.json.tmp` 先例不一致,也更容易和别家文件撞名。
fn sibling_path(path: &Path, suffix: &str) -> PathBuf {
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(STORE_FILE_NAME);
    path.with_file_name(format!("{name}{suffix}"))
}

/// 原子落盘:同目录写临时文件 → fsync → rename 覆盖目标。
///
/// 先例见 `browser_store.rs::write_now`;这里额外 `sync_all`,避免断电后
/// rename 生效但内容仍在页缓存里(旧实现 `fs::write` 同样是"半截 JSON"的来源)。
/// Windows 上目标被占用时 `rename` 会失败,退一步摘掉旧档再重试——最坏只是短暂缺档,
/// 不会留下写了一半的文件。
fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    use std::io::Write;

    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)
            .map_err(|e| format!("创建书签目录失败({}): {e}", dir.display()))?;
    }
    let tmp = sibling_path(path, ".tmp");
    {
        let mut file = std::fs::File::create(&tmp)
            .map_err(|e| format!("创建临时书签文件失败({}): {e}", tmp.display()))?;
        file.write_all(bytes)
            .map_err(|e| format!("写入临时书签文件失败({}): {e}", tmp.display()))?;
        file.sync_all()
            .map_err(|e| format!("刷盘书签文件失败({}): {e}", tmp.display()))?;
    }
    match std::fs::rename(&tmp, path) {
        Ok(()) => Ok(()),
        Err(err) => {
            if !path.exists() {
                let _ = std::fs::remove_file(&tmp);
                return Err(format!("替换书签文件失败({}): {err}", path.display()));
            }
            let _ = std::fs::remove_file(path);
            // 重试仍失败时**保留** tmp(里面是完整 JSON),避免这一次改动连内容都丢掉。
            std::fs::rename(&tmp, path).map_err(|e| {
                format!(
                    "替换书签文件失败({}),新数据暂存于 {}: {e}",
                    path.display(),
                    tmp.display()
                )
            })
        }
    }
}

/// 解析失败时把坏档挪到 `<name>.bak`,避免下一次写把它静默覆盖。
///
/// 先试 `rename`(原子挪走);目标被占用时退化为复制(原件仍在,但内容已备份)。
/// 备份本身失败只记日志,不阻断读取——宁可继续跑空数据,也不能让命令报错。
fn backup_corrupt_file(path: &Path) -> Option<PathBuf> {
    let bak = sibling_path(path, ".bak");
    if std::fs::rename(path, &bak).is_ok() {
        return Some(bak);
    }
    std::fs::copy(path, &bak).ok().map(|_| bak)
}

fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("解析应用数据目录失败: {e}"))?;
    Ok(store_path_in(&data_dir))
}

/// 读 + 归一。文件缺失回退空数据(首次运行属正常形态,不冒泡成错误);
/// 损坏则先把坏档另存 `.bak` 再回退空数据,保证数据可人工找回而非静默丢弃。
fn load_data_from(path: &Path) -> BrowserData {
    let raw = match std::fs::read(path) {
        Ok(bytes) => bytes,
        Err(_) => return BrowserData::default(),
    };
    // 与 desktop_prefs 同一先例:Windows 侧非 Rust 写手会留 UTF-8 BOM。
    let body = raw.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(&raw);
    match serde_json::from_slice::<BrowserData>(body) {
        Ok(mut data) => {
            normalize(&mut data);
            data
        }
        Err(e) => {
            match backup_corrupt_file(path) {
                Some(bak) => log::warn!(
                    "[browser-bookmarks] {} 解析失败({e}),坏档已另存 {},回退空数据",
                    path.display(),
                    bak.display()
                ),
                None => log::warn!(
                    "[browser-bookmarks] {} 解析失败({e}),坏档另存 .bak 失败,回退空数据",
                    path.display()
                ),
            }
            BrowserData::default()
        }
    }
}

fn save_data_to(path: &Path, data: &BrowserData) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(data)
        .map_err(|e| format!("序列化书签数据失败: {e}"))?;
    write_atomic(path, &bytes)
}

// ==================== Tauri 命令(薄胶水)====================

/// 读取全部书签与最近历史。
#[tauri::command]
pub fn embedded_browser_data(app: AppHandle) -> Result<BrowserData, String> {
    Ok(load_data_from(&store_path(&app)?))
}

/// 账号同步落地:整包替换书签与历史(先清洗、去重、截断,再原子写盘)。
#[tauri::command]
pub fn embedded_browser_replace_data(
    app: AppHandle,
    bookmarks: Vec<Bookmark>,
    history: Vec<HistoryEntry>,
) -> Result<BrowserData, String> {
    let data = sanitize_sync_data(BrowserData { bookmarks, history });
    save_data_to(&store_path(&app)?, &data)?;
    Ok(data)
}

/// 添加书签(按 URL 去重:已存在则只刷新标题,返回既有条目)。
#[tauri::command]
pub fn embedded_browser_add_bookmark(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Result<Bookmark, String> {
    let url = url.trim().to_string();
    if !is_browsable_url(&url) {
        return Err(format!("只能收藏 http/https 地址: {url}"));
    }
    let path = store_path(&app)?;
    let mut data = load_data_from(&path);
    let title = title
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .unwrap_or_else(|| url.clone());

    if let Some(idx) = data.bookmarks.iter().position(|b| b.url == url) {
        if data.bookmarks[idx].title != title {
            data.bookmarks[idx].title = title;
            save_data_to(&path, &data)?;
        }
        return Ok(data.bookmarks[idx].clone());
    }

    let bookmark = Bookmark {
        id: new_bookmark_id(now_ms()),
        url,
        title,
        created_at: now_ms(),
    };
    data.bookmarks.insert(0, bookmark.clone());
    normalize(&mut data);
    save_data_to(&path, &data)?;
    Ok(bookmark)
}

/// 按 id 删除书签(id 不存在视为已删除,幂等成功)。
#[tauri::command]
pub fn embedded_browser_delete_bookmark(app: AppHandle, id: String) -> Result<(), String> {
    let path = store_path(&app)?;
    let mut data = load_data_from(&path);
    let before = data.bookmarks.len();
    data.bookmarks.retain(|b| b.id != id);
    if data.bookmarks.len() != before {
        save_data_to(&path, &data)?;
    }
    Ok(())
}

/// 清空最近历史(书签不动)。
#[tauri::command]
pub fn embedded_browser_clear_history(app: AppHandle) -> Result<(), String> {
    let path = store_path(&app)?;
    let mut data = load_data_from(&path);
    if data.history.is_empty() {
        return Ok(());
    }
    data.history.clear();
    save_data_to(&path, &data)
}

/// 记录一条访问:同 URL 只保留最近一次,插到最前,超过上限丢最旧。
#[tauri::command]
pub fn embedded_browser_record_history(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Result<(), String> {
    record_visit(&app, &url, title.as_deref().unwrap_or(""))
}

/// 供停靠浏览器等内部模块直接写历史(与命令共用同一条去重/上限逻辑)。
pub(crate) fn record_visit(app: &AppHandle, url: &str, title: &str) -> Result<(), String> {
    let url = url.trim().to_string();
    if !is_browsable_url(&url) {
        return Ok(());
    }
    let path = store_path(app)?;
    let mut data = load_data_from(&path);
    let title = title.trim();
    let title = if title.is_empty() { url.clone() } else { title.to_string() };

    data.history.retain(|h| h.url != url);
    data.history.insert(
        0,
        HistoryEntry {
            url,
            title,
            visited_at: now_ms(),
        },
    );
    normalize(&mut data);
    save_data_to(&path, &data)
}

/// 更新一条书签的标题与地址(改地址时仍按 http/https 校验并去重)。
#[tauri::command]
pub fn embedded_browser_update_bookmark(
    app: AppHandle,
    id: String,
    title: String,
    url: Option<String>,
) -> Result<Bookmark, String> {
    let path = store_path(&app)?;
    let mut data = load_data_from(&path);
    let idx = data
        .bookmarks
        .iter()
        .position(|b| b.id == id)
        .ok_or_else(|| "书签不存在或已被删除".to_string())?;
    let next_title = title.trim().to_string();
    if next_title.is_empty() {
        return Err("书签标题不能为空".to_string());
    }
    let next_url = match url {
        Some(raw) if !raw.trim().is_empty() => {
            let candidate = raw.trim().to_string();
            if !is_browsable_url(&candidate) {
                return Err(format!("只能收藏 http/https 地址: {candidate}"));
            }
            if data.bookmarks.iter().any(|b| b.id != id && b.url == candidate) {
                return Err("已存在相同地址的书签".to_string());
            }
            candidate
        }
        _ => data.bookmarks[idx].url.clone(),
    };
    data.bookmarks[idx].title = next_title;
    data.bookmarks[idx].url = next_url;
    let updated = data.bookmarks[idx].clone();
    normalize(&mut data);
    save_data_to(&path, &data)?;
    Ok(updated)
}

/// 删除单条历史记录(按 URL,幂等)。
#[tauri::command]
pub fn embedded_browser_delete_history(app: AppHandle, url: String) -> Result<(), String> {
    let path = store_path(&app)?;
    let mut data = load_data_from(&path);
    let before = data.history.len();
    data.history.retain(|h| h.url != url);
    if data.history.len() != before {
        save_data_to(&path, &data)?;
    }
    Ok(())
}

/// 从本机 Chrome / Edge 的 Bookmarks JSON 导入书签。
///
/// 只读、不修改系统文件;按 URL 与既有书签去重。找不到任何书签文件时返回可读错误,
/// 而不是静默成功。
#[tauri::command]
pub fn embedded_browser_import_system_bookmarks(
    app: AppHandle,
) -> Result<ImportSummary, String> {
    let path = store_path(&app)?;
    let mut data = load_data_from(&path);

    let files = system_bookmark_files()?;
    if files.is_empty() {
        return Err(
            "未找到 Chrome / Edge 的书签文件,请先启动对应浏览器并至少添加一个书签".to_string(),
        );
    }

    let mut parsed: Vec<(String, String)> = Vec::new();
    let mut sources: Vec<String> = Vec::new();
    let mut read_errors: Vec<String> = Vec::new();
    for (file, browser) in &files {
        match std::fs::read_to_string(file) {
            Ok(text) => {
                let body = text.strip_prefix('\u{feff}').unwrap_or(&text);
                match serde_json::from_str::<Value>(body) {
                    Ok(json) => {
                        let before = parsed.len();
                        parsed.extend(parse_bookmarks_json(&json));
                        if parsed.len() > before && !sources.iter().any(|s| s == browser) {
                            sources.push((*browser).to_string());
                        }
                    }
                    Err(e) => read_errors.push(format!("{}: {e}", file.display())),
                }
            }
            Err(e) => read_errors.push(format!("{}: {e}", file.display())),
        }
    }

    if parsed.is_empty() {
        let detail = if read_errors.is_empty() {
            String::new()
        } else {
            format!("(读取失败: {})", read_errors.join("; "))
        };
        return Err(format!("系统浏览器中没有可导入的 http/https 书签{detail}"));
    }

    let total = parsed.len();
    let mut existing: HashSet<String> = data.bookmarks.iter().map(|b| b.url.clone()).collect();
    let now = now_ms();
    let mut imported_entries: Vec<Bookmark> = Vec::new();
    for (url, title) in parsed {
        if !existing.insert(url.clone()) {
            continue;
        }
        imported_entries.push(Bookmark {
            id: new_bookmark_id(now),
            url,
            title,
            created_at: now,
        });
    }
    let imported = imported_entries.len();
    imported_entries.append(&mut data.bookmarks);
    data.bookmarks = imported_entries;
    normalize(&mut data);
    save_data_to(&path, &data)?;

    Ok(ImportSummary {
        imported,
        skipped: total.saturating_sub(imported),
        total,
        sources,
    })
}

// ==================== 书签 HTML（Netscape 格式）导入 / 导出 ====================

fn html_escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

fn html_unescape(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(pos) = rest.find('&') {
        out.push_str(&rest[..pos]);
        let tail = &rest[pos..];
        let Some(semi) = tail[..tail.len().min(12)].find(';') else {
            out.push('&');
            rest = &rest[pos + 1..];
            continue;
        };
        let entity = &tail[1..semi];
        let decoded = match entity {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" | "#39" => Some('\''),
            "nbsp" => Some(' '),
            _ if entity.starts_with("#x") || entity.starts_with("#X") => {
                u32::from_str_radix(&entity[2..], 16).ok().and_then(char::from_u32)
            }
            _ if entity.starts_with('#') => {
                entity[1..].parse::<u32>().ok().and_then(char::from_u32)
            }
            _ => None,
        };
        match decoded {
            Some(ch) => {
                out.push(ch);
                rest = &tail[semi + 1..];
            }
            None => {
                out.push('&');
                rest = &rest[pos + 1..];
            }
        }
    }
    out.push_str(rest);
    out
}

fn strip_html_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out
}

fn extract_html_attr(attrs: &str, name: &str) -> Option<String> {
    let lower = attrs.to_ascii_lowercase();
    let mut from = 0usize;
    while let Some(rel) = lower[from..].find(name) {
        let idx = from + rel;
        let before_ok = idx == 0
            || lower
                .as_bytes()
                .get(idx - 1)
                .map(|b| b.is_ascii_whitespace())
                .unwrap_or(false);
        if before_ok {
            let mut j = idx + name.len();
            let bytes = lower.as_bytes();
            while j < bytes.len() && bytes[j].is_ascii_whitespace() {
                j += 1;
            }
            if j < bytes.len() && bytes[j] == b'=' {
                j += 1;
                while j < bytes.len() && bytes[j].is_ascii_whitespace() {
                    j += 1;
                }
                if j < bytes.len() {
                    let quote = bytes[j];
                    if quote == b'"' || quote == b'\'' {
                        let start = j + 1;
                        if let Some(end_rel) = attrs[start..].find(quote as char) {
                            return Some(attrs[start..start + end_rel].to_string());
                        }
                        return None;
                    }
                    let start = j;
                    while j < bytes.len()
                        && !bytes[j].is_ascii_whitespace()
                        && bytes[j] != b'>'
                    {
                        j += 1;
                    }
                    return Some(attrs[start..j].to_string());
                }
            }
        }
        from = idx + name.len().max(1);
    }
    None
}

/// 解析 Netscape 书签 HTML（Chrome / Edge / Firefox 导出的书签文件通用格式）。
/// 只保留 http/https 地址，文件夹层级不落库（按出现顺序扁平导入）。
pub fn parse_bookmarks_html(text: &str) -> Vec<(String, String)> {
    let body = text.strip_prefix('\u{feff}').unwrap_or(text);
    let lower = body.to_ascii_lowercase();
    let mut out = Vec::new();
    let mut cursor = 0usize;
    while let Some(rel) = lower[cursor..].find("<a") {
        let start = cursor + rel;
        let next = lower.as_bytes().get(start + 2).copied();
        if let Some(b) = next {
            if !b.is_ascii_whitespace() && b != b'>' {
                cursor = start + 2;
                continue;
            }
        }
        let Some(tag_rel) = lower[start..].find('>') else {
            break;
        };
        let tag_end = start + tag_rel;
        let attrs = &body[start + 2..tag_end];
        let after_tag = tag_end + 1;
        let Some(close_rel) = lower[after_tag..].find("</a>") else {
            break;
        };
        let close_start = after_tag + close_rel;
        if let Some(raw_href) = extract_html_attr(attrs, "href") {
            let url = html_unescape(raw_href.trim());
            if is_browsable_url(&url) {
                let raw_title = &body[after_tag..close_start];
                let title = html_unescape(&strip_html_tags(raw_title));
                let title = title.trim().to_string();
                let title = if title.is_empty() { url.clone() } else { title };
                out.push((url, title));
            }
        }
        cursor = close_start + 4;
    }
    out
}

/// 从用户选择的 HTML 书签文件导入（Netscape 格式），按 URL 去重。
#[tauri::command]
pub fn embedded_browser_import_bookmarks_html(
    app: AppHandle,
    path: String,
) -> Result<ImportSummary, String> {
    let target = PathBuf::from(path.trim());
    if path.trim().is_empty() {
        return Err("书签文件路径不能为空".to_string());
    }
    let raw = std::fs::read_to_string(&target)
        .map_err(|e| format!("读取书签文件失败: {e}"))?;
    let parsed = parse_bookmarks_html(&raw);
    if parsed.is_empty() {
        return Err("文件中没有可导入的 http/https 书签".to_string());
    }
    let path_store = store_path(&app)?;
    let mut data = load_data_from(&path_store);
    let total = parsed.len();
    let mut existing: HashSet<String> = data.bookmarks.iter().map(|b| b.url.clone()).collect();
    let now = now_ms();
    let mut imported_entries: Vec<Bookmark> = Vec::new();
    for (url, title) in parsed {
        if !existing.insert(url.clone()) {
            continue;
        }
        imported_entries.push(Bookmark {
            id: new_bookmark_id(now),
            url,
            title,
            created_at: now,
        });
    }
    let imported = imported_entries.len();
    imported_entries.append(&mut data.bookmarks);
    data.bookmarks = imported_entries;
    normalize(&mut data);
    save_data_to(&path_store, &data)?;
    Ok(ImportSummary {
        imported,
        skipped: total.saturating_sub(imported),
        total,
        sources: vec!["HTML 书签文件".to_string()],
    })
}

/// 把当前书签导出为标准 Netscape 书签 HTML，返回导出的条数。
#[tauri::command]
pub fn embedded_browser_export_bookmarks_html(app: AppHandle, path: String) -> Result<usize, String> {
    let target = PathBuf::from(path.trim());
    if path.trim().is_empty() {
        return Err("导出路径不能为空".to_string());
    }
    let data = load_data_from(&store_path(&app)?);
    let mut out = String::from(
        "<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT! -->\n<META HTTP-EQUIV=\"Content-Type\" CONTENT=\"text/html; charset=UTF-8\">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n",
    );
    for b in &data.bookmarks {
        out.push_str(&format!(
            "    <DT><A HREF=\"{}\" ADD_DATE=\"{}\">{}</A>\n",
            html_escape(&b.url),
            b.created_at / 1000,
            html_escape(&b.title)
        ));
    }
    out.push_str("</DL><p>\n");
    if let Some(parent) = target.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(&target, out.as_bytes()).map_err(|e| format!("导出书签失败: {e}"))?;
    Ok(data.bookmarks.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn chrome_json() -> Value {
        serde_json::from_str(
            r#"{
                "roots": {
                    "bookmark_bar": {
                        "children": [
                            { "type": "url", "name": "智汇AI", "url": "https://aizhs.top/" },
                            { "type": "folder", "name": "子文件夹", "children": [
                                { "type": "url", "name": "示例", "url": "http://example.com/" }
                            ]},
                            { "type": "url", "name": "脚本", "url": "javascript:alert(1)" }
                        ]
                    },
                    "other": { "children": [] }
                }
            }"#,
        )
        .expect("fixture json")
    }

    #[test]
    fn parses_nested_bookmark_tree_and_skips_non_http() {
        let out = parse_bookmarks_json(&chrome_json());
        assert_eq!(out.len(), 2);
        assert_eq!(out[0], ("https://aizhs.top/".to_string(), "智汇AI".to_string()));
        assert_eq!(out[1].0, "http://example.com/");
    }

    #[test]
    fn normalize_dedupes_by_url_and_drops_invalid() {
        let mut data = BrowserData {
            bookmarks: vec![
                Bookmark {
                    id: "a".into(),
                    url: "https://aizhs.top/".into(),
                    title: "A".into(),
                    created_at: 2,
                },
                Bookmark {
                    id: "b".into(),
                    url: "https://aizhs.top/".into(),
                    title: "B".into(),
                    created_at: 1,
                },
                Bookmark {
                    id: "c".into(),
                    url: "file:///etc/passwd".into(),
                    title: "C".into(),
                    created_at: 3,
                },
            ],
            history: vec![
                HistoryEntry {
                    url: "https://aizhs.top/".into(),
                    title: "A".into(),
                    visited_at: 2,
                },
                HistoryEntry {
                    url: "https://aizhs.top/".into(),
                    title: "A2".into(),
                    visited_at: 1,
                },
            ],
        };
        normalize(&mut data);
        assert_eq!(data.bookmarks.len(), 1);
        assert_eq!(data.bookmarks[0].id, "a");
        assert_eq!(data.history.len(), 1);
        assert_eq!(data.history[0].visited_at, 2);
    }

    #[test]
    fn store_path_is_inside_app_data_dir() {
        let dir = std::path::Path::new("C:/app-data");
        assert_eq!(
            store_path_in(dir),
            std::path::Path::new("C:/app-data").join(STORE_FILE_NAME)
        );
    }

    /// 每个用例独占一个临时子目录,退出时清理。
    fn temp_dir(tag: &str) -> PathBuf {
        static SEQ: AtomicU64 = AtomicU64::new(0);
        let dir = std::env::temp_dir().join(format!(
            "ihui-bookmarks-{tag}-{}-{}",
            std::process::id(),
            SEQ.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("创建临时目录");
        dir
    }

    fn sample_data(url: &str) -> BrowserData {
        BrowserData {
            bookmarks: vec![Bookmark {
                id: "bm-1".into(),
                url: url.into(),
                title: "书签".into(),
                created_at: 1,
            }],
            history: vec![HistoryEntry {
                url: url.into(),
                title: "历史".into(),
                visited_at: 2,
            }],
        }
    }

    #[test]
    fn save_is_atomic_and_leaves_no_tmp_file() {
        let dir = temp_dir("atomic");
        let path = store_path_in(&dir);

        save_data_to(&path, &sample_data("https://aizhs.top/")).expect("首次落盘");
        assert!(path.is_file());
        assert!(!sibling_path(&path, ".tmp").exists(), "临时文件应已被 rename 掉");
        assert_eq!(load_data_from(&path).bookmarks.len(), 1);

        // 覆盖已存在文件:内容换掉且同样不留 tmp。
        save_data_to(&path, &sample_data("http://example.com/")).expect("覆盖落盘");
        assert!(!sibling_path(&path, ".tmp").exists());
        let loaded = load_data_from(&path);
        assert_eq!(loaded.bookmarks.len(), 1);
        assert_eq!(loaded.bookmarks[0].url, "http://example.com/");

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn corrupt_store_is_backed_up_instead_of_silently_dropped() {
        let dir = temp_dir("corrupt");
        let path = store_path_in(&dir);
        let garbage = b"{ this is not json";
        std::fs::write(&path, garbage).expect("写入坏档");

        let loaded = load_data_from(&path);
        assert!(loaded.bookmarks.is_empty());
        assert!(loaded.history.is_empty());

        let bak = sibling_path(&path, ".bak");
        assert!(bak.is_file(), "坏档应另存为 {}", bak.display());
        assert_eq!(std::fs::read(&bak).expect("读备份"), garbage);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn parses_netscape_bookmark_html_with_entities_and_filters_unsafe() {
        let html = r#"<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
    <DT><A HREF="https://aizhs.top/?a=1&amp;b=2" ADD_DATE="1700000000">智汇 &amp; AI</A>
    <DT><A HREF='http://example.com/a?x=1&y=2'>Example &lt;Docs&gt;</A>
    <DT><A HREF="javascript:alert(1)">bad</A>
    <DT><A HREF="https://empty-title.example/">   </A>
</DL><p>"#;
        let parsed = parse_bookmarks_html(html);
        assert_eq!(
            parsed,
            vec![
                (
                    "https://aizhs.top/?a=1&b=2".to_string(),
                    "智汇 & AI".to_string()
                ),
                (
                    "http://example.com/a?x=1&y=2".to_string(),
                    "Example <Docs>".to_string()
                ),
                (
                    "https://empty-title.example/".to_string(),
                    "https://empty-title.example/".to_string()
                ),
            ]
        );
    }

    #[test]
    fn html_escape_round_trips_through_unescape() {
        let raw = "A & B <tag> \"quote\" 'x'";
        let escaped = html_escape(raw);
        assert!(!escaped.contains('<'));
        assert_eq!(html_unescape(&escaped), raw);
        assert_eq!(html_unescape("&#x4e2d;&#25991; &#39;"), "中文 '");
    }

    #[test]
    fn sync_replace_sanitizes_ids_titles_urls_and_duplicates() {
        let data = sanitize_sync_data(BrowserData {
            bookmarks: vec![
                Bookmark {
                    id: "  ".into(),
                    url: " https://aizhs.top/ ".into(),
                    title: "  ".into(),
                    created_at: 0,
                },
                Bookmark {
                    id: "dup".into(),
                    url: "https://aizhs.top/".into(),
                    title: "重复".into(),
                    created_at: 10,
                },
                Bookmark {
                    id: "bad".into(),
                    url: "javascript:alert(1)".into(),
                    title: "bad".into(),
                    created_at: 11,
                },
            ],
            history: vec![
                HistoryEntry {
                    url: " https://example.com/a ".into(),
                    title: " ".into(),
                    visited_at: 0,
                },
                HistoryEntry {
                    url: "javascript:void(0)".into(),
                    title: "bad".into(),
                    visited_at: 1,
                },
            ],
        });
        assert_eq!(data.bookmarks.len(), 1);
        assert_eq!(data.bookmarks[0].url, "https://aizhs.top/");
        assert_eq!(data.bookmarks[0].title, "https://aizhs.top/");
        assert!(!data.bookmarks[0].id.trim().is_empty());
        assert!(data.bookmarks[0].created_at > 0);
        assert_eq!(data.history.len(), 1);
        assert_eq!(data.history[0].url, "https://example.com/a");
        assert_eq!(data.history[0].title, "https://example.com/a");
        assert!(data.history[0].visited_at > 0);
    }
}
