// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 右侧工作区停靠浏览器（2026-12-01）。
//
// 产品要求：内置浏览器不再默认弹独立窗口，而是作为主窗右侧工作区的一块子
// WebView2 显示；工作区顶部是页面/浏览器标签栏，浏览器内部再有自己的标签栏。
// 本模块用 Tauri unstable 多 webview 的 `Window::add_child`，把每个浏览器标签
// 挂到 **main** 窗口，按前端量出的宿位矩形摆放；不再创建第二個顶层窗口。
//
// 注意：`add_child` 内部会 `run_on_main_thread` 阻塞等待，命令必须 async；
// 本模块的写命令都是 async（或只在非主线程调用），避免死锁。

use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Url, Webview, WebviewBuilder,
    WebviewUrl,
};

const DOCK_TAB_PREFIX: &str = "ihui-dock-tab-";
const DOCK_HOME: &str = "https://aizhs.top/";
const SENTINEL_HOST: &str = "browser.ihui.invalid";
const BROWSER_PROFILE_DIR: &str = "builtin-browser-profile";

static DOCK_SEQ: AtomicU64 = AtomicU64::new(0);
static TITLE_REFRESH_SEQ: AtomicU64 = AtomicU64::new(0);

/// 恢复/建窗时的默认宿位；前端挂载后会立刻用真实 `getBoundingClientRect` 覆盖。
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DockTab {
    id: u64,
    url: String,
    title: String,
    active: bool,
}

#[derive(Default)]
struct DockState {
    next_id: u64,
    open: bool,
    picked: bool,
    rect: Option<DockRect>,
    tabs: Vec<DockTab>,
    active: Option<u64>,
}

/// 停靠浏览器会话。所有标签都是 main 窗口的子 webview；`open=false` 只表示
/// 当前被工作区切走（webview 隐藏、页面状态保留），不是销毁。
pub struct DockManager {
    state: Mutex<DockState>,
    /// 建窗串行化：前端轮询/布局变化可能并发调 open，不能同时 add_child 同一标签。
    opening: Mutex<()>,
}

impl Default for DockManager {
    fn default() -> Self {
        Self {
            state: Mutex::new(DockState::default()),
            opening: Mutex::new(()),
        }
    }
}

fn state(app: &AppHandle) -> std::sync::MutexGuard<'_, DockState> {
    app.state::<DockManager>()
        .inner()
        .state
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn opening(app: &AppHandle) -> std::sync::MutexGuard<'_, ()> {
    app.state::<DockManager>()
        .inner()
        .opening
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn tab_label(id: u64) -> String {
    format!("{DOCK_TAB_PREFIX}{id}")
}

fn new_token() -> String {
    let n = DOCK_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
    let t = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("dock-{n:x}-{t:x}")
}

fn browser_data_dir(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?.join(BROWSER_PROFILE_DIR);
    match std::fs::create_dir_all(&dir) {
        Ok(()) => Some(dir),
        Err(e) => {
            log::warn!("[embedded-browser-dock] 创建 profile 目录失败: {e}");
            None
        }
    }
}

fn in_window(app: &AppHandle) -> Result<tauri::Window, String> {
    app.get_window("main")
        .ok_or_else(|| "主窗口未就绪".to_string())
}

fn default_rect(app: &AppHandle) -> DockRect {
    let win = in_window(app).ok();
    let (mut w, mut h) = (1320.0_f64, 820.0_f64);
    if let Some(win) = win {
        if let (Ok(size), Ok(scale)) = (win.inner_size(), win.scale_factor()) {
            if scale > 0.0 {
                w = size.width as f64 / scale;
                h = size.height as f64 / scale;
            }
        }
    }
    let width = (w * 0.44).clamp(520.0, 980.0);
    let x = (w - width - 18.0).max(12.0);
    let y = 76.0_f64.min((h * 0.12).max(56.0));
    let height = (h - y - 18.0).max(320.0);
    DockRect { x, y, width, height }
}

fn rect_of(app: &AppHandle) -> DockRect {
    let s = state(app);
    s.rect.unwrap_or_else(|| default_rect(app))
}

fn clamp_rect(mut rect: DockRect, app: &AppHandle) -> DockRect {
    if let Ok(win) = in_window(app) {
        if let (Ok(size), Ok(scale)) = (win.inner_size(), win.scale_factor()) {
            if scale > 0.0 {
                let max_w = size.width as f64 / scale;
                let max_h = size.height as f64 / scale;
                rect.x = rect.x.max(0.0);
                rect.y = rect.y.max(0.0);
                rect.width = rect.width.clamp(80.0, (max_w - rect.x).max(80.0));
                rect.height = rect.height.clamp(80.0, (max_h - rect.y).max(80.0));
            }
        }
    }
    rect
}

fn set_bounds(wv: &Webview, rect: DockRect) {
    let _ = wv.set_position(LogicalPosition::new(rect.x, rect.y));
    let _ = wv.set_size(LogicalSize::new(rect.width, rect.height));
}

fn apply_rect_to_all(app: &AppHandle, rect: DockRect) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        if let Some(wv) = app.get_webview(&tab_label(id)) {
            set_bounds(&wv, rect);
        }
    }
}

fn views(app: &AppHandle) -> Vec<DockTab> {
    let s = state(app);
    s.tabs
        .iter()
        .map(|t| DockTab {
            id: t.id,
            url: t.url.clone(),
            title: t.title.clone(),
            active: s.active == Some(t.id),
        })
        .collect()
}

fn emit_tabs(app: &AppHandle) {
    let tabs = views(app);
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-tabs",
        json!({ "tabs": tabs }),
    );
}

fn emit_open_request(app: &AppHandle, url: &str) {
    let _ = app.emit_to(
        "main",
        "embedded-browser://dock-open-request",
        json!({ "url": url }),
    );
}

fn update_tab(app: &AppHandle, id: u64, url: Option<String>, title: Option<String>) {
    let changed = {
        let mut s = state(app);
        if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
            let mut changed = false;
            if let Some(url) = url {
                if t.url != url {
                    t.url = url;
                    changed = true;
                }
            }
            if let Some(title) = title {
                if !title.is_empty() && t.title != title {
                    t.title = title;
                    changed = true;
                }
            }
            changed
        } else {
            false
        }
    };
    if changed {
        emit_tabs(app);
    }
}

fn refresh_title(app: &AppHandle, id: u64) {
    let Some(wv) = app.get_webview(&tab_label(id)) else {
        return;
    };
    let app = app.clone();
    let seq = TITLE_REFRESH_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
    let _ = wv.eval_with_callback("document.title", move |raw| {
        // 只让最新一次标题刷新落地，旧页面/旧重定向的回调不能覆盖新标题。
        if TITLE_REFRESH_SEQ.load(Ordering::Acquire) != seq {
            return;
        }
        let title = serde_json::from_str::<String>(&raw).unwrap_or_else(|_| {
            raw.trim_matches('"').trim().to_string()
        });
        if title.is_empty() {
            return;
        }
        update_tab(&app, id, None, Some(title.clone()));
        let url = {
            let s = state(&app);
            s.tabs
                .iter()
                .find(|t| t.id == id)
                .map(|t| t.url.clone())
                .unwrap_or_default()
        };
        crate::browser_store::record_visit(&app, &url, &title);
    });
}

fn pick_script(token: &str) -> String {
    let token = serde_json::to_string(token).unwrap_or_else(|_| "\"\"".to_string());
    format!(
        r#"(() => {{
  if (window.__IHUI_DOCK_PICK_READY) return;
  window.__IHUI_DOCK_PICK_READY = true;
  var token = {token};
  var started = false;
  function payload(el) {{
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : {{left:0,top:0,width:0,height:0}};
    return {{
      tag: String(el.tagName || '').toLowerCase(),
      id: String(el.id || ''),
      cls: String((el.className && typeof el.className === 'string') ? el.className.slice(0, 160) : ''),
      text: String((el.innerText || el.textContent || '').trim().slice(0, 180)),
      x: Math.round(r.left), y: Math.round(r.top),
      w: Math.round(r.width), h: Math.round(r.height),
      url: location.href
    }};
  }}
  function onClick(ev) {{
    if (!started) return;
    var el = ev.target;
    if (!el || !el.tagName) return;
    ev.preventDefault();
    ev.stopPropagation();
    var data = payload(el);
    location.href = 'https://{SENTINEL_HOST}/picked?d=' + encodeURIComponent(JSON.stringify(data)) + '&t=' + encodeURIComponent(token);
  }}
  window.__ihuiDockPickStart = function() {{
    if (started) return;
    started = true;
    document.addEventListener('click', onClick, true);
  }};
  window.__ihuiDockPickStop = function() {{
    started = false;
    document.removeEventListener('click', onClick, true);
  }};
}})();"#
    )
}

fn is_pick_navigation(url: &Url, token: &str) -> Option<String> {
    if url.host_str() != Some(SENTINEL_HOST) || url.path() != "/picked" {
        return None;
    }
    let mut data = None;
    let mut got_token = None;
    for (k, v) in url.query_pairs() {
        if k == "d" {
            data = Some(v.to_string());
        } else if k == "t" {
            got_token = Some(v.to_string());
        }
    }
    if got_token.as_deref() != Some(token) {
        return None;
    }
    data
}

/// 建一个主窗口子 webview，返回标签 id。
fn create_tab(app: &AppHandle, url: Url, rect: DockRect) -> Result<u64, String> {
    let parent = in_window(app)?;
    let id = {
        let mut s = state(app);
        s.next_id += 1;
        s.next_id
    };
    let label = tab_label(id);
    if let Some(old) = app.get_webview(&label) {
        let _ = old.close();
    }
    let token = new_token();
    let app_nav = app.clone();
    let app_load = app.clone();
    let token_nav = token.clone();
    let mut builder = WebviewBuilder::new(label.clone(), WebviewUrl::External(url.clone()))
        .user_agent(crate::embedded_browser::CHROME_UA)
        .additional_browser_args(crate::embedded_browser::WEBVIEW2_BROWSER_ARGS)
        .initialization_script(pick_script(&token))
        .on_navigation(move |u| {
            if let Some(data) = is_pick_navigation(u, &token_nav) {
                let _ = app_nav.emit_to(
                    "main",
                    "embedded-browser://element-picked",
                    data,
                );
                return false;
            }
            true
        })
        .on_page_load(move |wv, payload| {
            let url = payload.url().to_string();
            let app = app_load.clone();
            update_tab(&app, id, Some(url.clone()), None);
            if matches!(payload.event(), PageLoadEvent::Finished) {
                crate::browser_store::record_visit(&app, &url, &url);
                refresh_title(&app, id);
            }
            // 首次 add_child 后页面的 CoreWebView2 才真正就绪；这里不重复建 webview。
            let _ = wv;
        });
    if let Some(dir) = browser_data_dir(app) {
        builder = builder.data_directory(dir);
    }
    // 先把标签行放进去，再 add_child：page_load 回调可能在 add_child 返回前就来，
    // 那时如果会话里还没有这一行，URL/标题更新会被丢掉，标签栏只能停在初始 URL。
    {
        let mut s = state(app);
        s.tabs.retain(|t| t.id != id);
        s.tabs.push(DockTab {
            id,
            url: url.to_string(),
            title: url.to_string(),
            active: false,
        });
        s.active = Some(id);
    }
    if let Err(e) = parent.add_child(
        builder,
        LogicalPosition::new(rect.x, rect.y),
        LogicalSize::new(rect.width, rect.height),
    ) {
        let mut s = state(app);
        s.tabs.retain(|t| t.id != id);
        if s.active == Some(id) {
            s.active = s.tabs.last().map(|t| t.id);
        }
        return Err(format!("创建右侧浏览器标签失败: {e}"));
    }

    // add_child 不会自动加载 Builder 里的 URL，显式导航一次（与独立窗同一条实测结论）。
    if let Some(wv) = app.get_webview(&label) {
        if let Err(e) = wv.navigate(url.clone()) {
            log::warn!("[embedded-browser-dock] 标签 {id} 首次导航失败: {e}");
        }
    }
    Ok(id)
}

fn show_only(app: &AppHandle, id: u64) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for tab_id in ids {
        if let Some(wv) = app.get_webview(&tab_label(tab_id)) {
            if tab_id == id {
                let _ = wv.show();
            } else {
                let _ = wv.hide();
            }
        }
    }
}

fn ensure_open(app: &AppHandle, url: Url, rect: Option<DockRect>, announce: bool) -> Result<(), String> {
    let _guard = opening(app);
    let rect = clamp_rect(rect.unwrap_or_else(|| rect_of(app)), app);
    let already_active = {
        let mut s = state(app);
        s.rect = Some(rect);
        if s.open {
            if let Some(active) = s.active {
                if let Some(t) = s.tabs.iter_mut().find(|t| t.id == active) {
                    if t.url != url.as_str() {
                        if let Some(wv) = app.get_webview(&tab_label(active)) {
                            let _ = wv.navigate(url.clone());
                            t.url = url.to_string();
                        }
                    }
                }
                Some(active)
            } else {
                None
            }
        } else {
            None
        }
    };
    if let Some(active) = already_active {
        show_only(app, active);
        return Ok(());
    }

    let existing = {
        let s = state(app);
        s.active.filter(|id| s.tabs.iter().any(|t| t.id == *id))
    };
    if let Some(id) = existing {
        {
            let mut s = state(app);
            s.open = true;
            s.rect = Some(rect);
            s.active = Some(id);
            if let Some(t) = s.tabs.iter_mut().find(|t| t.id == id) {
                if t.url != url.as_str() {
                    if let Some(wv) = app.get_webview(&tab_label(id)) {
                        let _ = wv.navigate(url.clone());
                        t.url = url.to_string();
                    }
                }
            }
        }
        apply_rect_to_all(app, rect);
        show_only(app, id);
        emit_tabs(app);
        if announce {
            emit_open_request(app, url.as_str());
        }
        return Ok(());
    }

    let id = create_tab(app, url.clone(), rect)?;
    {
        let mut s = state(app);
        s.open = true;
        s.rect = Some(rect);
        s.active = Some(id);
    }
    apply_rect_to_all(app, rect);
    show_only(app, id);
    emit_tabs(app);
    if announce {
        emit_open_request(app, url.as_str());
    }
    Ok(())
}

/// AI 侧入口：默认打开/复用到右侧停靠层。`announce=true` 时发事件让前端把
/// 工作区「浏览器」Tab 自动展开；如果面板已开，前端会复用同一个 docked Tab。
pub async fn open_default(app: AppHandle, url: String) -> Result<Value, String> {
    if !crate::embedded_browser::is_browsable_url(&url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    ensure_open(&app, parsed, None, true)?;
    Ok(state_json(&app))
}

pub fn is_open(app: &AppHandle) -> bool {
    let s = state(app);
    s.open
}

pub fn has_tabs(app: &AppHandle) -> bool {
    let s = state(app);
    !s.tabs.is_empty()
}

pub fn tab_id_at(app: &AppHandle, index: usize) -> Option<u64> {
    let s = state(app);
    s.tabs.get(index).map(|t| t.id)
}

pub fn tab_ids(app: &AppHandle) -> Vec<u64> {
    let s = state(app);
    s.tabs.iter().map(|t| t.id).collect()
}

pub fn active_webview(app: &AppHandle) -> Option<Webview> {
    let id = {
        let s = state(app);
        s.active?
    };
    app.get_webview(&tab_label(id))
}

pub fn current_url(app: &AppHandle) -> Option<String> {
    let s = state(app);
    s.active
        .and_then(|id| s.tabs.iter().find(|t| t.id == id))
        .map(|t| t.url.clone())
}

pub fn state_json(app: &AppHandle) -> Value {
    let s = state(app);
    let tabs = s
        .tabs
        .iter()
        .map(|t| {
            json!({
                "id": t.id,
                "url": t.url,
                "title": t.title,
                "active": s.active == Some(t.id),
            })
        })
        .collect::<Vec<_>>();
    let url = s
        .active
        .and_then(|id| s.tabs.iter().find(|t| t.id == id))
        .map(|t| t.url.clone());
    json!({
        "open": s.open,
        "url": url,
        "tabs": tabs,
        "active": s.active,
        "degraded": false,
        "docked": true,
    })
}

pub fn navigate_active(app: &AppHandle, url: &str) -> Result<(), String> {
    if !crate::embedded_browser::is_browsable_url(url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let id = {
        let s = state(app);
        s.active
            .ok_or_else(|| "右侧浏览器没有活动标签".to_string())?
    };
    let wv = app
        .get_webview(&tab_label(id))
        .ok_or_else(|| "右侧浏览器标签 webview 不存在".to_string())?;
    wv.navigate(parsed.clone())
        .map_err(|e| format!("导航失败: {e}"))?;
    update_tab(app, id, Some(parsed.to_string()), None);
    Ok(())
}

pub fn eval_active(app: &AppHandle, js: &str) -> Result<(), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    wv.eval(js).map_err(|e| format!("执行脚本失败: {e}"))
}

pub fn eval_active_stop(app: &AppHandle) -> Result<(), String> {
    eval_active(app, "window.stop();")
}

pub fn back_active(app: &AppHandle) -> Result<(), String> {
    eval_active(app, "history.back();")
}

pub fn forward_active(app: &AppHandle) -> Result<(), String> {
    eval_active(app, "history.forward();")
}

pub fn reload_active(app: &AppHandle) -> Result<(), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    wv.reload().map_err(|e| format!("刷新失败: {e}"))
}

pub fn home_active(app: &AppHandle) -> Result<(), String> {
    navigate_active(app, DOCK_HOME)
}

pub fn new_tab(app: &AppHandle, url: Option<String>) -> Result<Value, String> {
    let target = url.clone().unwrap_or_else(|| DOCK_HOME.to_string());
    if !crate::embedded_browser::is_browsable_url(&target) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = target
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let was_open = is_open(app);
    let _guard = opening(app);
    let rect = clamp_rect(rect_of(app), app);
    let id = create_tab(app, parsed, rect)?;
    {
        let mut s = state(app);
        s.open = true;
        s.rect = Some(rect);
        s.active = Some(id);
    }
    show_only(app, id);
    emit_tabs(app);
    if !was_open {
        emit_open_request(app, &target);
    }
    Ok(state_json(app))
}

pub fn switch_tab(app: &AppHandle, id: u64) -> Result<(), String> {
    {
        let mut s = state(app);
        if !s.tabs.iter().any(|t| t.id == id) {
            return Err(format!("标签 {id} 不存在"));
        }
        s.active = Some(id);
        s.open = true;
    }
    apply_rect_to_all(app, rect_of(app));
    show_only(app, id);
    emit_tabs(app);
    Ok(())
}

pub fn close_tab(app: &AppHandle, id: u64) -> Result<(), String> {
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        let _ = wv.close();
    }
    let next = {
        let mut s = state(app);
        s.tabs.retain(|t| t.id != id);
        if s.active == Some(id) {
            s.active = s.tabs.last().map(|t| t.id);
        }
        if s.tabs.is_empty() {
            s.open = false;
        }
        s.active
    };
    if let Some(next) = next {
        show_only(app, next);
    }
    emit_tabs(app);
    Ok(())
}

pub fn destroy(app: &AppHandle) {
    let ids = {
        let s = state(app);
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        if let Some(wv) = app.get_webview(&tab_label(id)) {
            let _ = wv.close();
        }
    }
    {
        let mut s = state(app);
        s.tabs.clear();
        s.active = None;
        s.open = false;
    }
    emit_tabs(app);
}

pub fn active_region(app: &AppHandle) -> Result<(tauri::PhysicalPosition<i32>, tauri::PhysicalSize<u32>), String> {
    let wv = active_webview(app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    let win = in_window(app)?;
    let wv_pos = wv.position().map_err(|e| format!("取浏览器位置失败: {e}"))?;
    let wv_size = wv.size().map_err(|e| format!("取浏览器尺寸失败: {e}"))?;
    let win_pos = win.outer_position().map_err(|e| format!("取主窗位置失败: {e}"))?;
    Ok((
        tauri::PhysicalPosition::new(win_pos.x + wv_pos.x, win_pos.y + wv_pos.y),
        tauri::PhysicalSize::new(wv_size.width, wv_size.height),
    ))
}

// ==================== 前端命令 ====================

#[tauri::command]
pub async fn embedded_browser_dock_open(
    app: AppHandle,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    navigate: Option<bool>,
) -> Result<(), String> {
    if !crate::embedded_browser::is_browsable_url(&url) {
        return Err("内置浏览器只支持 http/https 地址".to_string());
    }
    let parsed: Url = url
        .trim()
        .parse()
        .map_err(|e| format!("地址解析失败: {e}"))?;
    let rect = clamp_rect(DockRect { x, y, width, height }, &app);
    let should_navigate = navigate.unwrap_or(true);
    {
        let mut s = state(&app);
        s.rect = Some(rect);
    }
    if !should_navigate {
        // 切回「浏览器」页面标签：恢复已有会话，不把页面导回 Tab 记的初始 URL。
        let existing = {
            let s = state(&app);
            s.active.filter(|id| s.tabs.iter().any(|t| t.id == *id))
        };
        if let Some(id) = existing {
            {
                let mut s = state(&app);
                s.open = true;
            }
            apply_rect_to_all(&app, rect);
            show_only(&app, id);
            emit_tabs(&app);
            return Ok(());
        }
    }
    ensure_open(&app, parsed, Some(rect), false)
}

#[tauri::command]
pub fn embedded_browser_dock_bounds(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    let rect = clamp_rect(DockRect { x, y, width, height }, &app);
    {
        let mut s = state(&app);
        s.rect = Some(rect);
    }
    apply_rect_to_all(&app, rect);
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_close(app: AppHandle) -> Result<(), String> {
    let ids = {
        let mut s = state(&app);
        s.open = false;
        s.tabs.iter().map(|t| t.id).collect::<Vec<_>>()
    };
    for id in ids {
        if let Some(wv) = app.get_webview(&tab_label(id)) {
            let _ = wv.hide();
        }
    }
    emit_tabs(&app);
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_destroy(app: AppHandle) -> Result<(), String> {
    destroy(&app);
    Ok(())
}

#[tauri::command]
pub async fn embedded_browser_dock_navigate(app: AppHandle, url: String) -> Result<(), String> {
    navigate_active(&app, &url)
}

#[tauri::command]
pub fn embedded_browser_dock_back(app: AppHandle) -> Result<(), String> {
    back_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_forward(app: AppHandle) -> Result<(), String> {
    forward_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_reload(app: AppHandle) -> Result<(), String> {
    reload_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_stop(app: AppHandle) -> Result<(), String> {
    eval_active_stop(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_home(app: AppHandle) -> Result<(), String> {
    home_active(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_pick(app: AppHandle, enabled: bool) -> Result<(), String> {
    let script = if enabled {
        "window.__ihuiDockPickStart && window.__ihuiDockPickStart();"
    } else {
        "window.__ihuiDockPickStop && window.__ihuiDockPickStop();"
    };
    eval_active(&app, script)?;
    let mut s = state(&app);
    s.picked = enabled;
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_url(app: AppHandle) -> Result<String, String> {
    current_url(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())
}

#[tauri::command]
pub fn embedded_browser_dock_new_tab(app: AppHandle, url: Option<String>) -> Result<Value, String> {
    new_tab(&app, url)
}

#[tauri::command]
pub fn embedded_browser_dock_switch_tab(app: AppHandle, id: u64) -> Result<(), String> {
    switch_tab(&app, id)
}

#[tauri::command]
pub fn embedded_browser_dock_close_tab(app: AppHandle, id: u64) -> Result<(), String> {
    close_tab(&app, id)
}

#[tauri::command]
pub fn embedded_browser_dock_tabs(app: AppHandle) -> Value {
    json!({ "tabs": views(&app) })
}

#[tauri::command]
pub fn embedded_browser_dock_store(app: AppHandle) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::snapshot(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_favorite_toggle(app: AppHandle) -> Result<crate::browser_store::BrowserStoreData, String> {
    let (url, title) = {
        let s = state(&app);
        s.active
            .and_then(|id| s.tabs.iter().find(|t| t.id == id))
            .map(|t| (t.url.clone(), t.title.clone()))
            .ok_or_else(|| "右侧浏览器没有活动标签".to_string())?
    };
    if crate::browser_store::is_favorite(&app, &url) {
        crate::browser_store::remove_favorite(&app, &url);
    } else {
        crate::browser_store::add_favorite(&app, &url, &title);
    }
    Ok(crate::browser_store::snapshot(&app))
}

#[tauri::command]
pub fn embedded_browser_dock_favorite_remove(app: AppHandle, url: String) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::remove_favorite(&app, &url);
    crate::browser_store::snapshot(&app)
}

#[tauri::command]
pub fn embedded_browser_dock_history_clear(app: AppHandle) -> crate::browser_store::BrowserStoreData {
    crate::browser_store::clear_history(&app);
    crate::browser_store::snapshot(&app)
}

#[tauri::command]
pub async fn embedded_browser_dock_popout(app: AppHandle) -> Result<(), String> {
    let url = current_url(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    crate::embedded_browser::open_or_navigate(app.clone(), url, None)
        .await
        .map_err(|e| e.to_string())?;
    destroy(&app);
    let _ = app.emit_to("main", "embedded-browser://dock-popped-out", json!({}));
    Ok(())
}

#[tauri::command]
pub fn embedded_browser_dock_devtools(app: AppHandle) -> Result<(), String> {
    let wv = active_webview(&app).ok_or_else(|| "右侧浏览器没有活动标签".to_string())?;
    #[cfg(any(debug_assertions, feature = "devtools"))]
    {
        wv.open_devtools();
        Ok(())
    }
    #[cfg(not(any(debug_assertions, feature = "devtools")))]
    {
        let _ = wv;
        Err("当前构建未启用 DevTools".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pick_navigation_requires_token() {
        let u: Url = "https://browser.ihui.invalid/picked?d=%7B%7D&t=abc"
            .parse()
            .unwrap();
        assert!(is_pick_navigation(&u, "wrong").is_none());
        assert_eq!(is_pick_navigation(&u, "abc").as_deref(), Some("{}"));
    }
}
