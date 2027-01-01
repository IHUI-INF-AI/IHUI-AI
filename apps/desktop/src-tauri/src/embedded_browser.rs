// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 项目内嵌浏览器(2026-10-16 升级为 Trae 形态)。
//!
//! ## 形态演进
//!
//! - 2026-10-12:内嵌 WebView2 小弹窗(只读工具条)。
//! - 2026-10-15:用户拍板改外部真 Chrome + CDP。
//! - 2026-10-16(前版):内嵌回归,单窗 + 自绘只读工具条。
//! - **2026-10-16(本版,用户拍板「要跟 Trae 一致」)**:升级为
//!   **单窗多 webview 的 Chrome 式浏览器** —— 真·多标签、可编辑地址栏、
//!   前进/后退/刷新/停止/主页、DevTools、元素点选(自有 + 第三方站点)。
//!
//! ## 架构(为什么这么做)
//!
//! 1. **单窗多 webview**:窗口 `embedded-browser` 由 [`tauri::window::WindowBuilder`]
//!    建成(不带 webview),再用 `Window::add_child` 挂 N 个内容 webview
//!    (`browser-tab-<id>`),每个 webview = 一个标签页。切换标签 = `hide()`/`show()`,
//!    **页面状态不丢**(遵循统一工程规范)。`add_child` 挂在 tauri 的 `unstable`
//!    feature 下,用户 2026-10-16 拍板启用(见 Cargo.toml 注释)。
//!
//! 2. **工具条为什么注入,而不是另开一个工具条 webview**:Tauri 2 里"窗口内第二个
//!    常驻 webview 做工具条"要额外维护布局/层叠/焦点三套状态,而工具条注入到内容页
//!    只需一份 CSSOM 样式,且天然随窗口缩放。**代价**:注入脚本必须用
//!    `element.style.setProperty`(CSSOM)而非 `<style>` 元素 —— 第三方站点 CSP 的
//!    `style-src` 会拦 `<style>`/`style=` 属性,但不拦 CSSOM。
//!
//! 3. **工具条怎么和 Rust 通信**:内容 webview 加载的是第三方站点,没有 IPC
//!    (CSP 不放行 `ipc.localhost`,且 capability 也不给它们放行 origin)。故工具条的
//!    所有动作都走 **哨兵导航**:`location.href = 'https://browser.ihui.invalid/<动作>?<参数>'`,
//!    由每个 webview 的 [`tauri::webview::WebviewBuilder::on_navigation`] 拦截
//!    (返回 `false` 取消真实导航)并转交 Rust 处理。这条通道**与站点 CSP 无关**,
//!    是跨站点唯一可靠的"页面 → 宿主"回路。
//!
//! 4. **元素点选回传**同上:点选脚本采集到元素信息后,同样走哨兵导航
//!    (`/picked?d=<percent(json)>&t=<per-webview token>`),Rust 校验令牌属于本
//!    webview 且是当前活跃标签后才 `emit_to("main", ...)` 给宿主应用(F-107:
//!    否则任意被加载页面直接 `location.href` 到 `/picked?d=<伪造 JSON>` 即可伪造)。
//!
//! ## 安全边界
//!
//! - 内容 webview 加载第三方站点,**不授予任何 IPC**;capability `browser-chrome`
//!   只对本地 origin 生效(无 `remote` 字段)⇒ 第三方页即便猜到命令名也调不动。
//! - `is_browsable_url` 只放行 http/https,杜绝 `file:`/`tauri:`/`javascript:` 注入。
//! - 哨兵导航只认 `browser.ihui.invalid` 这一个 host,其它一律放行给真实导航。
//!
//! ## 建窗时序铁律(沿用)
//!
//! Windows 上 WebView2 建窗在**同步命令 / 事件处理器**里会死锁(官方 known issue)。
//! 故:①open 命令必须 `async`;②哨兵处理器在 `on_navigation`(主线程)里**只做派发**,
//! 真正的建窗/关窗在 `async_runtime::spawn` 出来的工作线程上跑 —— 因为
//! `Window::add_child` 内部是 `run_on_main_thread` + 阻塞等待,主线程直接调必自锁。
//!
//! ## 独立窗口入口已删除(2026-12-22)
//!
//! 2026-12-20 铁律起禁止任何独立浏览器窗口。本模块的 popout 入口
//! `open_popout_window` 只返回明确拒绝，原裸窗/降级单窗创建代码已整体删除；
//! 所有浏览器页面统一由右侧工作区 dock 标签承载。
//!
//! ## WebView2 运行时
//!
//! `tauri.conf.json` 设 `bundle.windows.webviewInstallMode = offlineInstaller`
//! (内嵌完整 WebView2 运行时,离线可装;安装包 +~127MB)。想瘦身可改
//! `embedBootstrapper`(+1.8MB,装时联网下运行时)或 `downloadBootstrapper`(默认,最小)。

use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::webview::Color;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, Url, WebviewBuilder, WebviewUrl};

use crate::checkin_web_login::{WbWebImportResult, WB_WEB_LOGIN_URL, checkin_workbuddy_web_import};
use crate::IpcError;

/// 浏览器窗口 label(全仓唯一)。
pub const BROWSER_WINDOW_LABEL: &str = "embedded-browser";

/// 主页(点「主页」按钮去这里)。
pub const HOME_URL: &str = "https://aizhs.top/";

/// 画中画小窗尺寸与下限(2026-11-25)。420×280 足够看清网页主内容,
/// 又不会盖掉主工作区;低于 320×200 时连地址栏都挤没了,不再允许缩。
const PIP_WIDTH: u32 = 420;
const PIP_HEIGHT: u32 = 280;
const PIP_MIN_WIDTH: u32 = 320;
const PIP_MIN_HEIGHT: u32 = 200;
/// 普通内嵌浏览器窗的最小尺寸(与建窗时的 `.min_inner_size` 保持一致)。
const BROWSER_MIN_WIDTH: u32 = 900;
const BROWSER_MIN_HEIGHT: u32 = 640;

/// 内容 webview label 前缀;完整 label = `browser-tab-<id>`。
pub(crate) const TAB_LABEL_PREFIX: &str = "browser-tab-";

/// SSO 兜底登录在右侧工作区开的标签 id,登录成功后只关这一枚,不误伤其他标签。
/// 2026-12-17:浏览器已全面停靠,不再有独立窗可关。
static SSO_DOCK_TAB: Mutex<Option<u64>> = Mutex::new(None);

/// 内置浏览器的独立 profile 目录名(位于 `app_local_data_dir()` 下)。
///
/// **必须与主窗分开**:wry 给**每一个** webview 都新建一次
/// `CreateCoreWebView2EnvironmentWithOptions`,而 WebView2 对「同一 user-data-folder
/// + options 不一致」直接返回 `HRESULT(0x8007139F)` `ERROR_INVALID_STATE`。主窗由
/// `tauri.conf.json` 创建(不传 `additional_browser_args`),浏览器标签传了
/// [`WEBVIEW2_BROWSER_ARGS`] —— 同一 folder 下必然拒建。更糟的是
/// `tauri-runtime-wry` 在 `Message::CreateWebview` 里 **只 `log::error!` 不回传**,
/// 于是 `Window::add_child` 返回 `Ok`,上层误判成功:窗口亮着、标签栏在,里面全空。
/// 实测 2026-11-15 build21:7 个标签 7 次 `0x8007139F`,而旧「独立窗」路径因为调了
/// `.data_directory(..)` 从未踩到 —— 差别就在这里。
const BROWSER_PROFILE_DIR: &str = "builtin-browser-profile";

/// 内置浏览器专属 profile 目录(窗内所有标签共用一套,登录态按域名隔离)。
fn browser_data_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?.join(BROWSER_PROFILE_DIR);
    match std::fs::create_dir_all(&dir) {
        Ok(()) => Some(dir),
        Err(e) => {
            log::warn!(
                "[embedded-browser] 创建浏览器 profile 目录失败,回退默认目录(可能与主窗冲突): {} {}",
                dir.display(),
                e
            );
            None
        }
    }
}

/// 已收到过 `on_page_load` 的标签 id(诊断用)。
///
/// 因为 `add_child` 的失败被 runtime 吞掉,唯一可靠的「webview 真建出来了」判据就是
/// page load 事件真的来了。建标签后起一个定时器核对:没来的打 ERROR,一眼区分
/// 「没建成」与「建成了没加载」。
static PAGE_LOADED_TABS: Mutex<Vec<u64>> = Mutex::new(Vec::new());

fn mark_page_loaded(tab_id: u64) {
    let mut guard = PAGE_LOADED_TABS
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    if !guard.contains(&tab_id) {
        guard.push(tab_id);
    }
}

fn page_load_seen(tab_id: u64) -> bool {
    let guard = PAGE_LOADED_TABS
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    guard.contains(&tab_id)
}

/// 建标签后 6 秒核对:该标签是否真的加载过页面。
fn spawn_page_load_watchdog(app: AppHandle, id: u64, url: String) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(6));
        if page_load_seen(id) {
            return;
        }
        let still_registered = app.get_webview(&tab_label(id)).is_some();
        log::error!(
            "[embedded-browser] 标签 {} 建后 6s 未收到任何 page load(webview 可能没真正建出来): {} | webview_registered={} | 若是 0x8007139F,检查 user-data-folder/options 一致性",
            id,
            url,
            still_registered
        );
    });
}

/// 哨兵导航 host(RFC 2606 保留 `.invalid`,永不解析;仅作页面→宿主的信号)。
const SENTINEL_HOST: &str = "browser.ihui.invalid";

/// F-100 / F-107:哨兵令牌查询参数名。per-webview 随机串,只随注入脚本与
/// `on_navigation` 闭包流转,不落日志/不写会话状态。
const SENTINEL_TOKEN_PARAM: &str = "t";

/// F-100:注入脚本里 per-webview 令牌的占位符(建窗时替换成随机串)。
const SENTINEL_TOKEN_PLACEHOLDER: &str = "__IHUI_SENTINEL_TOKEN__";

/// F-100:签到页登录回跳的兜底地址。发起页不在域名白名单内时一律用它,
/// 绝不用发起页自身 URL。
const WB_CHECKIN_RETURN_FALLBACK: &str = "https://aizhs.top/checkin";

/// 工具条总高(标签栏 34 + 工具栏 38);注入脚本内 `${BAR_H}` 语义同值。
/// 保留为设计常量:工具条高度由注入脚本的 TAB_H+TOOL_H 决定,此处仅作文档锚点。
#[allow(dead_code)]
const BAR_HEIGHT: u32 = 72;

/// 单窗最多标签数(防御性上限,避免无限建 webview)。
/// F-123:改读 browser_settings 的进程内真值(默认 12),越界已在那边归一。
fn max_tabs() -> usize {
    crate::browser_settings::current().max_tabs as usize
}

/// `wb-checkin-login` 看护轮询的防重入闸(2026-10-17):进行中再触发直接忽略,
/// 用户在签到页狂点按钮不叠加看护任务。所有退出路径(ok/超时/关窗)都复位。
static WB_LOGIN_POLLING: AtomicBool = AtomicBool::new(false);

/// Chrome UA。WebView2 默认 UA 带 `Edg/` 标识,登录类站点可能据 UA 走不同分支
/// (也会把"内嵌"这件事暴露给站点);显式伪装成 Chrome,与内核事实自洽。
pub const CHROME_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/// WebView2(Chromium 内核)启动参数 —— 以「启动/交互速度优先、内存有界」为准。
///
/// 2026-10-16 立(用户反馈「子进程太多、内存太大」)。实测我们 App 单开 = 7 进程 /
/// ~776 MB,是 Chromium 多进程模型的正常基线;本串把可调的几项压下去:
///
/// - `--renderer-process-limit=8`:渲染进程上限。**不能设 2** —— 第 3 个 webview
///   （多标签 / 停靠页第 2 个标签）会抢不到渲染进程，`add_child` 卡死主线程，
///   用户侧就是“程序半天不启动、窗口未响应”。
/// - `--js-flags=--max-old-space-size=1024 --scavenger_max_new_space_capacity_mb=32`:
///   2026-12-13 起动对标 Chrome 时上调。原先 256 MB 老生代 / 8 MB 新生代对本项目
///   这种大 React 树过小，会持续触发 GC，表现就是“打开后一顿一顿”。1024/32 仍远小于
///   Chrome 默认，但把频繁回收压下去；内存目标档位仍由失焦 Low / 前台 Normal 控制。
/// - `--disk-cache-size=268435456`:磁盘缓存上限 256 MB，暖启动时 CSS/JS 直接命中。
/// - `--disable-features=...`: **必须原样保留** wry 的默认三项
///   (`msWebOOUI,msPdfOOUI,msSmartScreenProtection`) —— 只要显式传
///   `additionalBrowserArgs` 就会**整体覆盖**默认(官方文档原话)，漏掉等于把默认行为改坏。
/// - `--disable-background-networking / --disable-component-update / --disable-sync /
///   --no-first-run / --no-default-browser-check / --disable-domain-reliability /
///   --disable-extensions / --disable-default-apps`: Chrome 自身冷启动也会跳过的一次性
///   后台任务；WebView2 没有扩展/账号同步需求，关掉可少一串启动期网络与磁盘争用。
///
/// ⚠️ **反面清单(实测/官方明说会变差,禁止加)**:
/// - `--disable-background-timer-throttling` —— 会增加后台 CPU 与内存
/// - `--disable-gpu` —— 丢掉 GPU 合成,渲染变差且省不了多少
/// - `--enable-features=msWebView2MemoryUsageTargetLevel:low` —— **这个开关不存在**,
///   官方机制是 API `SetMemoryUsageTargetLevel`,见 [`set_memory_low`]。
///
/// ⚠️ **必须全 App 一致**:WebView2 同一 user-data-folder 下,各 webview 的 options
/// 一旦不一致就 `0x8007139F` 拒建(2026-10-13 白屏事故根因)。所以主窗(配置)、
/// admin(lib.rs)、内嵌浏览器(本文件两处)**同用这一份常量**,一处漏传就开窗炸。
/// 2026-12-15(李总实报·冷启动落站点 global-error,CDP 实证):
/// 主窗加载的是 `https://www.aizhs.top`,而 Tauri 2 的 IPC 自定义协议在 Windows 上是
/// `http://ipc.localhost` —— https 页面请求 http 源属**混合内容**,浏览器在 CSP 之前
/// 就拦掉,`sendIpcMessage` 的 fetch 直接 reject;站点侧 `__ihuiDockMeasure`
/// (桌面端注入的停靠测量)虽然自身 try/catch 了,但首帧一次 rejection 仍会把
/// 站点 global-error 分支点着,表现为「应用发生严重错误」,而同进程第二次加载
/// (Tauri 已降级到 postMessage)就恢复 —— 这就是"每次冷启动必崩一次"的全部成因。
/// 只把 `http://ipc.localhost` 这一个**本地假源**按安全源对待,不放开其他混合内容。
pub const WEBVIEW2_BROWSER_ARGS: &str = "--renderer-process-limit=32 \
--unsafely-treat-insecure-origin-as-secure=http://ipc.localhost \
--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,Translate,MediaRouter \
--js-flags=--max-old-space-size=1024 --scavenger_max_new_space_capacity_mb=32 \
--disk-cache-size=268435456 \
--disable-background-networking \
--disable-component-update \
--disable-sync \
--no-first-run \
--no-default-browser-check \
--disable-domain-reliability \
--disable-extensions \
--disable-default-apps";

/// 本机调试口(默认关闭):设 `IHUI_WEBVIEW_DEBUG_PORT=9224`,或放一个
/// `%LOCALAPPDATA%\com.ihui.desktop\webview-debug-port.txt`(内容=端口号)时,
/// 给所有内置浏览器子 webview 追加 `--remote-debugging-port=<port>`,供本机诊断
/// 与自动化(取 Cookie / 驱动税局页面)使用。端口绑在 127.0.0.1,不对外网暴露。
///
/// 为什么需要它:Tauri 一旦显式传 `additional_browser_args`,环境变量
/// `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` 就会被忽略;要在不改默认行为的前提下
/// 开一次口子,只能在这里按需拼接。文件兜底的原因见 [`webview_debug_port`]。
///
/// 默认不设 ⇒ 返回值与 [`WEBVIEW2_BROWSER_ARGS`] 逐字相同(零行为变化)。
pub fn browser_args() -> String {
    // 2026-12-13(F-052):公网直连国际链路在部分网络下 8~14s 才吐几十 KB,
    // WebView2 首屏 CSS 走直连就会被拖成「裸 HTML / 未登录」假象。这里把
    // Windows 系统代理(Clash 等写入 WinINET 的那一份)显式带给**内置浏览器
    // 子 webview**;主窗由 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` 走同一条路
    // (见 lib.rs run() 顶部)。只在系统代理启用时追加,未启用保持原参数不变;
    // 子 webview 共用独立 profile,参数一致,不会触发 0x8007139F。
    //
    // 2026-12-14(G-118):系统代理端口可能已死(软件换端口/退出但 WinINET 残留),
    // 由 `system_proxy_url` 探活后给结论;国内政务域一律进绕过表直连,见
    // [`PROXY_BYPASS_LIST`]。
    let mut args = WEBVIEW2_BROWSER_ARGS.to_string();
    if !args.contains("--proxy-server") {
        if let Some(proxy) = crate::auto_refresh::system_proxy_url() {
            args.push_str(" --proxy-server=");
            args.push_str(&proxy);
            args.push_str(" --proxy-bypass-list=");
            args.push_str(PROXY_BYPASS_LIST);
        }
    }
    match webview_debug_port() {
        Some(port) => format!("{args} --remote-debugging-port={port}"),
        None => args,
    }
}

/// 停靠浏览器专用命令行参数：与 [`browser_args`] 完全一致，但去掉 `--disable-extensions`。
///
/// WebView2 启用浏览器扩展（`AreBrowserExtensionsEnabled=true`）时若仍带
/// `--disable-extensions`，创建子 WebView 会直接失败并返回 `0x8007139F`
/// （组或资源的状态不是执行请求操作的正确状态），表现为整个停靠页面区全黑。
/// 仅停靠浏览器开放本地扩展管理，独立内置浏览器窗口继续保留禁用扩展参数。
pub fn browser_args_with_extensions() -> String {
    browser_args().replace("--disable-extensions ", "")
}

/// 隐藏保活 WebView 专用参数：独立 profile 运行，不占用停靠浏览器的本机调试口。
///
/// 保活页不是用户界面，不能被本机 CDP 发现或驱动（`Page.bringToFront` 等命令
/// 会让隐藏宿主窗意外露脸成为独立窗口），因此去掉 `--remote-debugging-port`。
pub fn browser_args_for_keepalive() -> String {
    browser_args_with_extensions()
        .split_whitespace()
        .filter(|arg| !arg.starts_with("--remote-debugging-port="))
        .collect::<Vec<_>>()
        .join(" ")
}

/// 代理绕过表:loopback 之外,把**国内政务/税务/社保/银行**整域直连。
///
/// 这些站点全在国内,走代理只会把链路拉长;更关键的是税局 SSO 的授权码
/// 回调(`/mhzx/api/mh/tpass/code`)与验证码接口对链路抖动零容忍,代理一抖
/// 就表现为"验证码请求失败 / 登录后会话失效"。`*.gov.cn` 已覆盖
/// `etax.jilin.chinatax.gov.cn`、`tpass.jilin.chinatax.gov.cn` 等全部税局域。
pub const PROXY_BYPASS_LIST: &str = "localhost;127.0.0.1;::1;*.gov.cn;*.chinatax.gov.cn;*.gov;*.edu.cn;*.12333.gov.cn;*.chinatax.com.cn";

/// 调试口取值:环境变量优先,其次 `%LOCALAPPDATA%\com.ihui.desktop\webview-debug-port.txt`。
///
/// 为什么还要文件兜底:Windows 进程环境从**父进程**继承,`setx` 只改注册表,
/// 已在运行的 explorer.exe 拿不到新变量 —— 从桌面/开始菜单点开的应用照样没有。
/// 文件放在应用数据目录里,任何启动方式都生效;删掉文件即关闭(默认无文件 = 关)。
fn webview_debug_port() -> Option<String> {
    let valid = |p: &str| {
        let p = p.trim();
        !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()) && p.parse::<u16>().is_ok()
    };
    if let Ok(p) = std::env::var("IHUI_WEBVIEW_DEBUG_PORT") {
        if valid(&p) {
            return Some(p.trim().to_string());
        }
    }
    let base = std::env::var("LOCALAPPDATA").ok()?;
    let file = std::path::Path::new(&base)
        .join(crate::app_identity::get())
        .join("webview-debug-port.txt");
    let p = std::fs::read_to_string(file).ok()?;
    if valid(&p) {
        Some(p.trim().to_string())
    } else {
        None
    }
}

// ==================== 工具条注入脚本(纯 CSSOM,零 IPC) ====================

/// 工具条注入脚本。定义 `__ihuiNav(action, params)`(哨兵导航出口)与
/// `__ihuiBarRender(state)`(Rust 通过 `eval` 推状态)。
///
/// **只允许 CSSOM**(`style.setProperty`),不得出现 `<style>`/`style="..."`,
/// 否则被第三方站点 CSP `style-src` 拦掉(见模块头 §2)。
/// 独立静态页统一提示气泡运行时(由 packages/shared/src/design/static-html-tooltip.ts 生成),
/// 给内置浏览器注入的工具栏/阅读模式按钮提供与站内同一规格的悬停提示。
pub(crate) const STATIC_TOOLTIP_JS: &str = include_str!("../resources/ihui-static-tooltip.js");

const BAR_JS: &str = r#"(function () {
  if (__ihuiBarInstalled) return;
  __ihuiBarInstalled = true;
  var TAB_H = 34, TOOL_H = 38, TOTAL = TAB_H + TOOL_H;
  // 停靠形态(2026-12-05):主窗右侧工作区由 React 画标签栏/地址栏,页面里不能再画
  // 一条工具条 —— 但交收权胶囊/提示条/确认条必须还在,否则 dock 模式交权时用户
  // 屏幕上一片空白。AGENT_ONLY 下只挂这三块,且贴页面顶端(没有 68px 工具条)。
  var AGENT_ONLY = '__IHUI_AGENT_ONLY__' === '1';
  var TOP0 = AGENT_ONLY ? 0 : TOTAL;
  var shield = null;
  var pipKeyGuard = null;
  var SENTINEL = 'https://browser.ihui.invalid/';
  var SENTINEL_TOKEN = '__IHUI_SENTINEL_TOKEN__';

  function el(tag, props, text) {
    var e = document.createElement(tag);
    if (props) for (var k in props) e.style.setProperty(k, props[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  __ihuiNav = function (action, params) {
    var query = params || '';
    // F-100:登录动作必须带本 webview 的随机令牌,宿主据此拒绝伪造哨兵导航。
    // 2026-12-03:agent-control 同带 —— 否则任意页面一条 location.href 就能
    // 伪造"用户已接管"把 AI 顶停(DoS),令牌让它至少进不了这道门。
    // 2026-12-05:agent-confirm 同档 —— 伪造"用户已同意"比顶停更危险。
    if (action === 'wb-checkin-login' || action === 'agent-control' || action === 'agent-confirm') {
      query = query ? (query + '&t=' + SENTINEL_TOKEN) : ('t=' + SENTINEL_TOKEN);
    }
    location.href = SENTINEL + action + (query ? ('?' + query) : '');
  };
  function btn(label, title, action, params) {
    var b = el('button', {
      width: '28px', height: '28px', 'line-height': '26px', flex: '0 0 auto',
      background: 'transparent', color: '#cfcfcf', padding: '0',
      border: '1px solid #333333', 'border-radius': '6px',
      cursor: 'pointer', 'font-size': '14px'
    }, label);
    b.type = 'button';
    b.setAttribute('data-tooltip', title); b.setAttribute('aria-label', title);
    b.addEventListener('mouseenter', function () { b.style.setProperty('background', '#2f2f2f'); });
    b.addEventListener('mouseleave', function () { b.style.setProperty('background', 'transparent'); });
    b.addEventListener('click', function (e) { e.preventDefault(); __ihuiNav(action, params); });
    return b;
  }

  var bar = el('div', {
    position: 'fixed', top: '0', left: '0', right: '0', height: TOTAL + 'px',
    'z-index': '2147483647', background: '#1c1c1c', color: '#e8e8e8',
    'font-family': '"HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    'font-size': '13px', 'user-select': 'none', '-webkit-user-select': 'none',
    'box-sizing': 'border-box', 'border-bottom': '1px solid #2f2f2f',
    display: 'flex', 'flex-direction': 'column'
  });
  bar.id = '__ihui_browser_bar';
  bar.setAttribute('data-tauri-drag-region', '');

  var tabStrip = el('div', {
    display: 'flex', 'align-items': 'center', gap: '4px', height: TAB_H + 'px',
    padding: '0 8px', 'box-sizing': 'border-box', overflow: 'hidden',
    'border-bottom': '1px solid #262626'
  });
  var toolbar = el('div', {
    display: 'flex', 'align-items': 'center', gap: '6px', height: TOOL_H + 'px',
    padding: '0 8px', 'box-sizing': 'border-box'
  });

  var urlInput = el('input', {
    flex: '1 1 auto', height: '26px', 'line-height': '26px', background: '#111111',
    color: '#e0e0e0', 'border-radius': '6px', padding: '0 10px', 'font-size': '12px',
    border: '1px solid #333333', outline: 'none', 'box-sizing': 'border-box'
  });
  urlInput.type = 'text';
  urlInput.spellcheck = false;
  urlInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); __ihuiNav('navigate', 'u=' + encodeURIComponent(urlInput.value)); urlInput.blur(); }
  });

  toolbar.appendChild(btn('\u2190', '后退', 'back'));
  toolbar.appendChild(btn('\u2192', '前进', 'forward'));
  toolbar.appendChild(btn('\u21bb', '刷新', 'reload'));
  toolbar.appendChild(btn('\u2715', '停止', 'stop'));
  toolbar.appendChild(btn('\u2302', '主页', 'home'));
  // 2026-11-25:画中画按钮/关闭提前到地址栏左侧 —— 小窗只有 420 宽,
  // 放最右边会被地址栏挤到可视区外,用户就没有退出入口了。
  var pipBtn = btn('\u29c9', '画中画小窗', 'pip');
  var roBadge = el('span', {
    display: 'none', 'align-items': 'center', 'flex': '0 0 auto',
    height: '18px', padding: '0 5px', 'border-radius': '4px',
    background: '#2f5d50', color: '#d1fae5', 'font-size': '10px',
    'box-sizing': 'border-box'
  }, '只读');
  var closeBtn = btn('\u2715', '关闭窗口', 'close-window');

  // AI 控制态胶囊(2026-12-03):AI 操作中 / 等你操作 / 你已接管,点一下即接管或交还。
  // 与 Rust 状态机双向同步:宿主推 __ihuiAgentBadge,点击走 agent-control 哨兵。
  //
  // 脉冲动画走 Web Animations API(element.animate),不注入 <style> 元素:
  // ① 本脚本的硬约束是"只用 CSSOM、零 IPC"——第三方站点的内容安全策略不放行桌面
  //    IPC 端点,也可能不带 style-src 的内联放行 ⇒ 注入 <style> 会被直接拦掉,
  //    动画静默失效;② 该约束由单元测试 bar_js_is_cssom_only_and_zero_ipc 钉住
  //    (它对整段脚本做字面量包含判定,连注释里出现禁用词都算违规),
  //    2026-12-03 加胶囊时曾注入 style 元素破过它,2026-12-04 改用 WAAPI 归位。
  var pulseAnim = null;
  var agentBadge = el('div', {
    display: 'none', 'align-items': 'center', gap: '5px', flex: '0 0 auto',
    height: '20px', padding: '0 8px', 'border-radius': '999px', 'font-size': '11px',
    'line-height': '20px', 'box-sizing': 'border-box', cursor: 'pointer',
    border: '1px solid transparent', 'user-select': 'none', 'white-space': 'nowrap',
    transition: 'background 160ms ease, border-color 160ms ease, color 160ms ease'
  });
  agentBadge.id = '__ihui_agent_badge';
  if (AGENT_ONLY) {
    // 停靠形态没有页面工具条可挂,胶囊固定到右下角:不与顶部提示条/确认条抢位置。
    agentBadge.style.setProperty('position', 'fixed');
    agentBadge.style.setProperty('bottom', '14px');
    agentBadge.style.setProperty('right', '12px');
    agentBadge.style.setProperty('z-index', '2147483647');
  }
  var agentDot = el('span', {
    width: '6px', height: '6px', 'border-radius': '999px', flex: '0 0 auto', background: '#818cf8'
  });
  var agentText = el('span', {}, '');
  agentBadge.appendChild(agentDot);
  agentBadge.appendChild(agentText);

  // 交收权提示条:AI 主动交权时出现,非阻断浮层(只压顶部一条,不改页面布局)。
  var agentHint = el('div', {
    position: 'fixed', left: '0', right: '0', top: TOP0 + 'px', height: '32px',
    display: 'none', 'align-items': 'center', gap: '8px', padding: '0 10px',
    background: '#3a2f14', color: '#fcd34d', 'font-size': '12px',
    'z-index': '2147483646', 'box-sizing': 'border-box',
    'border-bottom': '1px solid #57451c'
  });
  agentHint.id = '__ihui_agent_hint';
  var hintText = el('span', {
    flex: '1 1 auto', overflow: 'hidden', 'white-space': 'nowrap', 'text-overflow': 'ellipsis'
  }, '');
  var hintDone = el('button', {
    height: '22px', padding: '0 10px', 'border-radius': '6px', background: '#f59e0b',
    color: '#1c1c1c', border: '0', cursor: 'pointer', 'font-size': '11px',
    'font-weight': '600', flex: '0 0 auto', 'box-sizing': 'border-box'
  }, '我已完成');
  hintDone.type = 'button';
  hintDone.addEventListener('click', function (e) {
    e.preventDefault();
    __ihuiNav('agent-control', 'to=agent&done=1');
  });
  agentHint.appendChild(hintText);
  agentHint.appendChild(hintDone);

  // 页内确认条(2026-12-05):AI 要执行敏感动作时,页面顶部再压一条。
  // 两个按钮「同意执行 / 我自己来」;非模态、不改页面布局,不挡用户看页面。
  // 点击走带 per-webview 令牌的哨兵 `agent-confirm`,第三方页伪造不了"已同意"。
  var agentConfirm = el('div', {
    position: 'fixed', left: '0', right: '0', top: (TOP0 + 32) + 'px', height: '40px',
    display: 'none', 'align-items': 'center', gap: '8px', padding: '0 10px',
    background: '#3f1d1d', color: '#fecaca', 'font-size': '12px',
    'z-index': '2147483646', 'box-sizing': 'border-box',
    'border-bottom': '1px solid #6b2a2a'
  });
  agentConfirm.id = '__ihui_agent_confirm';
  var confirmText = el('span', {
    flex: '1 1 auto', overflow: 'hidden', 'white-space': 'nowrap', 'text-overflow': 'ellipsis'
  }, '');
  var confirmOk = el('button', {
    height: '24px', padding: '0 10px', 'border-radius': '6px', background: '#f59e0b',
    color: '#1c1c1c', border: '0', cursor: 'pointer', 'font-size': '11px',
    'font-weight': '600', flex: '0 0 auto', 'box-sizing': 'border-box'
  }, '同意执行');
  var confirmNo = el('button', {
    height: '24px', padding: '0 10px', 'border-radius': '6px', background: 'transparent',
    color: '#fecaca', border: '1px solid #6b2a2a', cursor: 'pointer', 'font-size': '11px',
    flex: '0 0 auto', 'box-sizing': 'border-box'
  }, '我自己来');
  // 「同意并记住 5 分钟」(2026-12-05):只对这一张条绑定的动作+目标生效,
  // 不是整站通行证 —— 换选择器/换地址/换动作仍会重新弹条。用户拒绝会立刻收回。
  var confirmRemember = el('button', {
    height: '24px', padding: '0 8px', 'border-radius': '6px', background: 'transparent',
    color: '#fbbf24', border: '1px solid #6b2a2a', cursor: 'pointer', 'font-size': '11px',
    flex: '0 0 auto', 'box-sizing': 'border-box'
  }, '记住 5 分钟');
  confirmOk.type = 'button';
  confirmNo.type = 'button';
  confirmRemember.type = 'button';
  confirmOk.addEventListener('click', function (e) {
    e.preventDefault();
    __ihuiNav('agent-confirm', 'ok=1');
  });
  confirmNo.addEventListener('click', function (e) {
    e.preventDefault();
    __ihuiNav('agent-confirm', 'ok=0');
  });
  confirmRemember.addEventListener('click', function (e) {
    e.preventDefault();
    __ihuiNav('agent-confirm', 'ok=1&remember=1');
  });
  agentConfirm.appendChild(confirmText);
  agentConfirm.appendChild(confirmOk);
  agentConfirm.appendChild(confirmRemember);
  agentConfirm.appendChild(confirmNo);

  function layoutConfirm() {
    var hintOn = agentHint.style.display === 'flex';
    agentConfirm.style.setProperty('top', (TOP0 + (hintOn ? 32 : 0)) + 'px');
  }

  // AI 操作光标与页面锁(2026-12-24):此前内置浏览器只有状态胶囊,没有任何页面内
  // 视觉落点;AI 用 CDP 真实鼠键操作时用户只看到页面自己动。这里补一套纯 CSSOM
  // 注入(不建 style 标签、不走 IPC,遵守 BAR_JS 的安全约束):
  // ① 蓝白 AI 光标 + 动作标签,跟随 AI 的 hover/click/type 目标移动,点击有回弹;
  // ② 全页透明锁罩:AI 操作中拦截真实鼠标/触摸/悬停,首次点击只触发接管、不落到页面;
  // ③ 键盘/滚轮在捕获阶段拦截,同样只接管 AI 或静默拦住,不把输入交给页面;
  // ④ AI 自己的 CDP 真鼠键通过 __ihuiAgentBusy 短暂放行锁罩,JS 合成事件(isTrusted=false)天然放行。
  var agentCursor = el('div', {
    position: 'fixed', left: '0', top: '0', width: '44px', height: '44px',
    display: 'none', 'pointer-events': 'none', 'z-index': '2147483647',
    'will-change': 'transform'
  });
  agentCursor.id = '__ihui_agent_cursor';
  var agentCursorInner = el('div', {
    position: 'absolute', left: '0', top: '0', width: '44px', height: '44px',
    'transform-origin': '4px 4px'
  });
  agentCursorInner.innerHTML = [
    "<svg width='44' height='44' viewBox='0 0 64 64' aria-hidden='true'>",
    "<defs>",
    "<linearGradient id='__ihuiAiBody' x1='0' y1='0' x2='0.9' y2='1'>",
    "<stop offset='0' stop-color='#f0f9ff'/>",
    "<stop offset='0.3' stop-color='#bae6fd'/>",
    "<stop offset='0.58' stop-color='#38bdf8'/>",
    "<stop offset='0.82' stop-color='#3b82f6'/>",
    "<stop offset='1' stop-color='#1d4ed8'/>",
    "</linearGradient>",
    "<filter id='__ihuiAiGlow' x='-60%' y='-60%' width='220%' height='220%'>",
    "<feGaussianBlur stdDeviation='2.6'/>",
    "</filter>",
    "</defs>",
    "<path d='M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z' fill='#38bdf8' opacity='0.62' filter='url(#__ihuiAiGlow)'/>",
    "<path d='M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z' fill='url(#__ihuiAiBody)' stroke='#ffffff' stroke-width='2.5' stroke-linejoin='round'/>",
    "<path d='M 3 3 L 16 41 L 21 31 Z' fill='#ffffff' opacity='0.36'/>",
    "<text x='41' y='55' text-anchor='middle' font-size='21' font-weight='900' font-family='"HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif' fill='#ffffff' stroke='#0c4a6e' stroke-width='1.6' paint-order='stroke'>AI</text>",
    "</svg>"
  ].join('');
  var agentCursorPulse = el('span', {
    position: 'absolute', left: '3px', top: '3px', width: '26px', height: '26px',
    'border-radius': '999px', border: '1.5px solid rgba(125,211,252,0.75)',
    'box-sizing': 'border-box', display: 'none', 'pointer-events': 'none'
  });
  agentCursorInner.insertBefore(agentCursorPulse, agentCursorInner.firstChild);
  var agentCursorLabel = el('div', {
    position: 'absolute', left: '34px', top: '28px',
    display: 'inline-flex', 'align-items': 'center', gap: '4px',
    height: '22px', padding: '0 8px', 'border-radius': '999px',
    background: '#0f172a', color: '#e0f2fe',
    border: '1px solid rgba(125,211,252,0.48)',
    'font-family': '"HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    'font-size': '11px', 'line-height': '20px', 'white-space': 'nowrap',
    'box-shadow': '0 4px 14px rgba(2,6,23,0.35)', 'box-sizing': 'border-box'
  }, 'AI 正在操作');
  agentCursorInner.appendChild(agentCursorLabel);
  agentCursor.appendChild(agentCursorInner);

  var agentLockShield = el('div', {
    position: 'fixed', left: '0', right: '0', top: TOP0 + 'px', bottom: '0',
    display: 'none', 'pointer-events': 'none', 'z-index': '2147483645',
    background: 'transparent',
    'box-shadow': 'inset 0 0 0 2px rgba(99,102,241,0.42)',
    'box-sizing': 'border-box', cursor: 'default'
  });
  agentLockShield.id = '__ihui_agent_shield';
  var agentCursorPos = { x: 0, y: 0 };
  var agentCursorPulseAnim = null;
  var agentCursorShown = false;
  var agentLockBusy = false;
  var lastAgentAction = '';

  function agentActionLabel(action) {
    var map = {
      navigate: '正在打开页面', back: '正在返回', forward: '正在前进', reload: '正在刷新',
      home: '正在打开主页', new_tab: '正在打开标签页', switch_tab: '正在切换标签页',
      click: '正在点击', type: '正在输入', hover: '正在定位元素', scroll: '正在滚动',
      press_key: '正在按键', select_option: '正在选择', drag: '正在拖动',
      upload_file: '正在上传文件', fill_form: '正在填写表单', wait_for_element: '正在等待元素',
      wait_for: '正在等待页面', screenshot: '正在查看页面', extract_dom: '正在读取页面',
      handoff: '等待你接手', confirm: '等待你确认', resume: '正在收回控制',
      session: '正在处理登录态'
    };
    return map[String(action || '')] || '正在操作';
  }

  function isAgentUiTarget(t) {
    try {
      return !!(t && ((bar && bar.contains(t)) || (agentBadge && agentBadge.contains(t))
        || (agentHint && agentHint.contains(t)) || (agentConfirm && agentConfirm.contains(t))));
    } catch (_) { return false; }
  }

  function syncAgentCursorLock() {
    var active = agentPhase === 'operating';
    var busy = agentLockBusy === true || __ihuiAgentBusy === true;
    if (agentLockShield) {
      agentLockShield.style.setProperty('display', active ? 'block' : 'none');
      agentLockShield.style.setProperty('pointer-events', active && !busy ? 'auto' : 'none');
    }
    if (!agentCursor) return;
    agentCursor.style.setProperty('display', active ? 'block' : 'none');
    if (active) {
      agentCursorLabel.textContent = 'AI ' + agentActionLabel(lastAgentAction);
      if (!agentCursorShown) {
        agentCursorShown = true;
        if (!agentCursorPos.x && !agentCursorPos.y) {
          var w = window.innerWidth || 1280, h = window.innerHeight || 800;
          agentCursorPos = { x: Math.round(w * 0.5), y: Math.round(h * 0.42) };
        }
        agentCursor.style.setProperty('transform', 'translate(' + Math.round(agentCursorPos.x) + 'px,' + Math.round(agentCursorPos.y) + 'px)');
        try {
          agentCursorInner.animate([
            { transform: 'scale(0.72)', opacity: 0 },
            { transform: 'scale(1.06)', opacity: 1 },
            { transform: 'scale(1)', opacity: 1 }
          ], { duration: 230, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        } catch (_) {}
        try {
          agentCursorPulse.style.setProperty('display', 'block');
          if (!agentCursorPulseAnim && agentCursorPulse.animate) {
            agentCursorPulseAnim = agentCursorPulse.animate([
              { transform: 'scale(0.55)', opacity: 0.72 },
              { transform: 'scale(1.55)', opacity: 0 }
            ], { duration: 1600, iterations: Infinity, easing: 'ease-out' });
          }
        } catch (_) {}
      }
    } else if (agentCursorShown) {
      agentCursorShown = false;
      try { if (agentCursorPulseAnim) { agentCursorPulseAnim.cancel(); agentCursorPulseAnim = null; } } catch (_) {}
      try { agentCursorPulse.style.setProperty('display', 'none'); } catch (_) {}
    }
  }

  __ihuiAgentLockSync = function (busy) {
    agentLockBusy = busy === true;
    try { syncAgentCursorLock(); } catch (_) {}
  };

  function moveAgentCursor(x, y, click) {
    if (agentPhase !== 'operating' || !agentCursor) return;
    x = Number(x); y = Number(y);
    if (!isFinite(x) || !isFinite(y)) return;
    var w = window.innerWidth || 1280, h = window.innerHeight || 800;
    x = Math.max(2, Math.min(w - 4, x));
    y = Math.max(2, Math.min(h - 4, y));
    agentCursorPos = { x: x, y: y };
    agentCursor.style.setProperty('transform', 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)');
    if (click) {
      try {
        agentCursorInner.animate([
          { transform: 'scale(1)' }, { transform: 'scale(0.84)' },
          { transform: 'scale(1.07)' }, { transform: 'scale(1)' }
        ], { duration: 260, easing: 'ease-out' });
      } catch (_) {}
    }
  }

  function centerOfElement(t) {
    try {
      if (!t || t === document || t === document.documentElement || t === document.body) return null;
      if (isAgentUiTarget(t) || (t.closest && t.closest('#__ihui_agent_shield,#__ihui_agent_cursor'))) return null;
      var r = t.getBoundingClientRect ? t.getBoundingClientRect() : null;
      if (!r || !(r.width > 0 && r.height > 0)) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    } catch (_) { return null; }
  }

  toolbar.appendChild(pipBtn);
  toolbar.appendChild(roBadge);
  // 停靠形态没有工具条 toolbar 在文档里:胶囊必须直接挂 body,否则 fixed 也不渲染。
  if (!AGENT_ONLY) toolbar.appendChild(agentBadge);
  toolbar.appendChild(closeBtn);
  toolbar.appendChild(urlInput);
  toolbar.appendChild(btn('\u2699', '开发者工具', 'devtools'));
  var pickBtn = btn('\u25ce', '元素点选', 'pick', 'on=1');
  toolbar.appendChild(pickBtn);

  var newTabBtn = btn('+', '新建标签页', 'new-tab', 'u=' + encodeURIComponent('about:blank'));
  bar.appendChild(tabStrip);
  bar.appendChild(toolbar);

  function mount() {
    if (!document.body) return;
    if (!AGENT_ONLY && !document.getElementById('__ihui_browser_bar')) {
      document.body.appendChild(bar);
      document.documentElement.style.setProperty('padding-top', TOTAL + 'px');
      document.documentElement.style.setProperty('box-sizing', 'border-box');
      // 真实浏览器的 chrome 在视口之外；本工具条是 fixed 覆盖层，
      // 站点自己的 fixed 页头（top:0）会被压在工具条下面（税局「登录」就在这层）。
      // 把视口顶部预留同步到这些页头：只垫高度 ≤180 的页头/工具条，全屏遮罩不动。
      var liftTimer = null;
      var liftFixedHeaders = function () {
        if (AGENT_ONLY || !document.body) return;
        var nodes = document.body.getElementsByTagName('*');
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el.id === '__ihui_browser_bar') continue;
          if (el.closest && el.closest('#__ihui_browser_bar')) continue;
          if (el.hasAttribute('data-ihui-lift')) continue;
          var cs;
          try { cs = getComputedStyle(el); } catch (e) { continue; }
          if (cs.position !== 'fixed') continue;
          var top = parseFloat(cs.top);
          if (!(top >= 0 && top < TOTAL)) continue;
          var rect = el.getBoundingClientRect();
          if (!(rect.height > 0 && rect.height <= 180)) continue;
          el.setAttribute('data-ihui-lift', '1');
          el.style.setProperty('top', (top + TOTAL) + 'px', 'important');
          // 站点的 fixed 页头常是透明层，只有垫高还不够：后渲染的 banner 会盖住它。
          // 抬到工具条之下的最高层，登录/导航才真正可点。
          el.style.setProperty('z-index', '2147483000', 'important');
        }
      };
      var scheduleLift = function () {
        clearTimeout(liftTimer);
        liftTimer = setTimeout(liftFixedHeaders, 250);
      };
      setTimeout(liftFixedHeaders, 0);
      setTimeout(liftFixedHeaders, 800);
      setTimeout(liftFixedHeaders, 2500);
      window.addEventListener('load', scheduleLift);
      if (window.MutationObserver) {
        var liftObserver = new MutationObserver(scheduleLift);
        liftObserver.observe(document.body, { childList: true, subtree: true });
        setTimeout(function () { liftObserver.disconnect(); }, 8000);
      }
    }
    if (AGENT_ONLY && !document.getElementById('__ihui_agent_badge')) {
      document.body.appendChild(agentBadge);
    }
    // 提示条独立挂载:不随工具条存在性判断,否则 bar 已在而提示条永远不上屏
    if (!document.getElementById('__ihui_agent_hint')) document.body.appendChild(agentHint);
    if (!document.getElementById('__ihui_agent_confirm')) document.body.appendChild(agentConfirm);
    if (!document.getElementById('__ihui_agent_shield')) document.body.appendChild(agentLockShield);
    if (!document.getElementById('__ihui_agent_cursor')) document.body.appendChild(agentCursor);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  // SPA 导航同步地址栏
  try {
    var _push = history.pushState;
    history.pushState = function () { _push.apply(history, arguments); syncUrl(); };
    var _replace = history.replaceState;
    history.replaceState = function () { _replace.apply(history, arguments); syncUrl(); };
    window.addEventListener('popstate', syncUrl);
    window.addEventListener('hashchange', syncUrl);
  } catch (e) {}
  function syncUrl() { if (document.activeElement !== urlInput) urlInput.value = location.href; }

  // 画中画只读盾:盖住工具条以下的整块页面,吃掉鼠标/滚轮/触摸,并拦掉
  // 页面方向的键盘输入。工具条本身不盖,所以「退出画中画/接管」永远可点。
  function syncShield(on, multi) {
    if (!on) {
      if (shield && shield.parentNode) shield.parentNode.removeChild(shield);
      shield = null;
      if (pipKeyGuard) {
        window.removeEventListener('keydown', pipKeyGuard, true);
        window.removeEventListener('keyup', pipKeyGuard, true);
        pipKeyGuard = null;
      }
      return;
    }
    if (!document.body) return;
    if (!shield) {
      shield = el('div', {
        position: 'fixed', left: '0', right: '0', bottom: '0',
        top: (multi ? TOTAL : TOOL_H) + 'px',
        'z-index': '2147483646', background: 'transparent',
        'pointer-events': 'auto', cursor: 'default', 'box-sizing': 'border-box'
      });
      shield.id = '__ihui_pip_shield';
      var swallow = function (e) { e.preventDefault(); e.stopPropagation(); };
      ['wheel', 'mousewheel', 'touchstart', 'touchmove', 'mousedown', 'mouseup',
       'click', 'dblclick', 'contextmenu', 'dragstart'].forEach(function (t) {
        shield.addEventListener(t, swallow, { passive: false });
      });
      document.body.appendChild(shield);
      var active = document.activeElement;
      if (active && active !== urlInput && active.blur) active.blur();
      if (!pipKeyGuard) {
        pipKeyGuard = function (e) {
          if (bar.contains(e.target)) return;
          e.preventDefault();
          e.stopPropagation();
        };
        window.addEventListener('keydown', pipKeyGuard, true);
        window.addEventListener('keyup', pipKeyGuard, true);
      }
    } else {
      shield.style.setProperty('top', (multi ? TOTAL : TOOL_H) + 'px');
    }
  }

  var agentPhase = 'idle';
  var badgeSeq = 0;
  var badgeTimer = null;
  function applyAgentBadge(p) {
    p = p || {};
    agentPhase = p.phase || 'idle';
    lastAgentAction = p.lastAction || '';
    var msg = p.message || '';
    var cfg = {
      idle:         { show: false, bg: 'transparent', bd: 'transparent', fg: '#9ca3af', dot: '#6b7280', text: '' },
      operating:    { show: true, bg: 'rgba(99,102,241,0.16)', bd: 'rgba(129,140,248,0.45)', fg: '#c7d2fe', dot: '#818cf8', text: 'AI 操作中 · 已锁定' },
      waiting_user: { show: true, bg: 'rgba(245,158,11,0.16)', bd: 'rgba(245,158,11,0.45)', fg: '#fcd34d', dot: '#f59e0b', text: '等你操作' },
      user_taken:   { show: true, bg: 'rgba(156,163,175,0.14)', bd: 'rgba(156,163,175,0.38)', fg: '#d1d5db', dot: '#9ca3af', text: '你已接管' }
    };
    var c = cfg[agentPhase] || cfg.idle;
    agentBadge.style.setProperty('display', c.show ? 'inline-flex' : 'none');
    agentBadge.style.setProperty('background', c.bg);
    agentBadge.style.setProperty('border-color', c.bd);
    agentBadge.style.setProperty('color', c.fg);
    agentDot.style.setProperty('background', c.dot);
    // 脉冲:WAAPI 起停(不依赖样式表,不受 CSP style-src 影响)
    try {
      if (agentPhase === 'operating') {
        if (!pulseAnim && agentDot.animate) {
          pulseAnim = agentDot.animate(
            [
              { opacity: 0.35, transform: 'scale(0.8)' },
              { opacity: 1, transform: 'scale(1.18)' },
              { opacity: 0.35, transform: 'scale(0.8)' }
            ],
            { duration: 1600, iterations: Infinity, easing: 'ease-in-out' }
          );
        }
      } else if (pulseAnim) {
        pulseAnim.cancel();
        pulseAnim = null;
      }
    } catch (e) { pulseAnim = null; }
    agentText.textContent = c.text;
    var agentTip = agentPhase === 'operating' ? 'AI 正在操作当前页面，页面已锁定；点一下接管'
      : agentPhase === 'user_taken' ? '你已接管,点一下交还 AI'
      : agentPhase === 'waiting_user' ? 'AI 在等你完成当前步骤' : '';
    if (agentTip) {
      agentBadge.setAttribute('data-tooltip', agentTip);
      agentBadge.setAttribute('aria-label', agentTip);
    } else {
      agentBadge.removeAttribute('data-tooltip');
      agentBadge.removeAttribute('aria-label');
    }
    // 交权提示条只在等待态且有话要说时出现;其余状态一律收起
    var showHint = agentPhase === 'waiting_user' && !!msg;
    hintText.textContent = msg;
    agentHint.style.setProperty('display', showHint ? 'flex' : 'none');
    layoutConfirm();
    // 2026-12-24:AI 光标与页面锁跟控制态同帧切换,不依赖宿主额外指令。
    try { syncAgentCursorLock(); } catch (_) {}
    // 兜底(2026-12-03):AI 断线/崩溃/超时后不会再推快照,胶囊不能永远亮「AI 操作中」。
    // operating 档 120s 没新推送就自动回 idle;waiting_user/user_taken 是「等人」,
    // 那是真实状态,不自动收。
    try { if (badgeTimer) { clearTimeout(badgeTimer); badgeTimer = null; } } catch (e) {}
    if (agentPhase === 'operating') {
      var mySeq = badgeSeq;
      badgeTimer = setTimeout(function () {
        if (mySeq === badgeSeq) {
          try { applyAgentBadge({ phase: 'idle' }); } catch (e) {}
        }
      }, 120000);
    }
  }
  __ihuiAgentBadge = function (p) {
    badgeSeq++;
    try { applyAgentBadge(p); } catch (e) {}
  };
  // 页内确认条(2026-12-05):宿主推 {pending,action,message,expiresInMs},页面只负责画与点击。
  // 同意/拒绝都走哨兵,不在页面里保存任何凭据。
  var confirmTimer = null;
  var confirmBase = '';
  function applyAgentConfirm(p) {
    p = p || {};
    var pending = p.pending === true;
    if (confirmTimer) { clearInterval(confirmTimer); confirmTimer = null; }
    if (pending) {
      confirmBase = p.message || ('AI 想执行「' + (p.action || '') + '」,请确认目标无误');
      confirmText.textContent = confirmBase;
      // 倒计时(2026-12-05):条子有寿命,用户得知道还剩多少秒,否则点下去没反应
      // 会以为是坏了。剩余毫秒由宿主给(expiresInMs),页面不自己算总时长。
      var deadline = Date.now() + (Number(p.expiresInMs) || 0);
      var tick = function () {
        var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        confirmText.textContent = confirmBase + (left > 0 ? '（剩余 ' + left + ' 秒）' : '');
        if (left <= 0 && confirmTimer) { clearInterval(confirmTimer); confirmTimer = null; }
      };
      tick();
      confirmTimer = setInterval(tick, 500);
    }
    agentConfirm.style.setProperty('display', pending ? 'flex' : 'none');
    layoutConfirm();
  }
  __ihuiAgentConfirm = function (p) {
    try { applyAgentConfirm(p); } catch (e) {}
  };
  agentBadge.addEventListener('click', function (e) {
    e.preventDefault();
    if (agentPhase === 'operating') __ihuiNav('agent-control', 'to=user');
    else if (agentPhase === 'user_taken') __ihuiNav('agent-control', 'to=agent');
    else if (agentPhase === 'waiting_user') __ihuiNav('agent-control', 'to=agent&done=1');
  });
  // 用户真实碰页面 = 立即接管(2026-12-03):AI 在页面上点点点时,人去点一下想拦住它,
  // 旧模型只有点胶囊才生效 —— 等于"人抢不过 AI"。这里把"碰页面"本身当作接管意图。
  // 判据必须是 isTrusted:AI 的 click_script 会 dispatchEvent 合成 pointerdown
  // (isTrusted=false),用普通监听会让 AI 每点一次就把控制权"交给"用户,自己把自己停掉。
  // 2026-12-21 CDP 真鼠键(isTrusted=true)由宿主前后短暂置 __ihuiAgentBusy,同样跳过。
  document.addEventListener('pointerdown', function (e) {
    try {
      var trusted = e.isTrusted === true;
      var busy = (__ihuiAgentBusy === true) || (agentLockBusy === true);
      if (agentPhase === 'operating' && (!trusted || busy)) {
        moveAgentCursor(e.clientX, e.clientY, true);
      }
      if (!trusted) return;
      if (busy) return;
      if (agentPhase !== 'operating') return;
      if (isAgentUiTarget(e.target)) return;
      // 2026-12-24 页面锁:AI 操作中真实点页面 = 只表达接管,不把这一下点进页面。
      // 锁罩通常已经挡住并让 target 落在锁罩上;这里兜底处理锁罩 pointer-events=none
      // 的瞬间(和画中画/旧页面缓存),保证不会穿透成一次误点。
      e.preventDefault();
      e.stopImmediatePropagation();
      __ihuiNav('agent-control', 'to=user');
    } catch (_) {}
  }, true);

  // 2026-12-24:AI 操作中跟踪 AI 真实鼠键与输入焦点,让光标落在动作目标上。
  window.addEventListener('mousemove', function (e) {
    try {
      if (agentPhase !== 'operating' || e.isTrusted !== true) return;
      if ((__ihuiAgentBusy === true) || (agentLockBusy === true)) {
        moveAgentCursor(e.clientX, e.clientY, false);
      }
    } catch (_) {}
  }, true);
  document.addEventListener('mousedown', function (e) {
    try {
      if (agentPhase !== 'operating') return;
      if ((!e.isTrusted) || (__ihuiAgentBusy === true) || (agentLockBusy === true)) {
        moveAgentCursor(e.clientX, e.clientY, false);
      }
    } catch (_) {}
  }, true);
  document.addEventListener('focusin', function (e) {
    try {
      if (agentPhase !== 'operating') return;
      var pt = centerOfElement(e.target);
      if (pt) moveAgentCursor(pt.x, pt.y, false);
    } catch (_) {}
  }, true);

  // 2026-12-24 锁键盘/滚轮/触摸:真实用户的输入在捕获阶段就拦住,不给页面触发任何
  // 点击、滚动、快捷键;键盘第一次按下只用于接管 AI,不会误触页面控件。
  // AI 自己的 CDP 鼠键在 __ihuiAgentBusy 窗口内放行;合成事件 isTrusted=false 天然放行。
  window.addEventListener('keydown', function (e) {
    try {
      if (agentPhase !== 'operating' || e.isTrusted !== true) return;
      if ((__ihuiAgentBusy === true) || (agentLockBusy === true)) return;
      if (isAgentUiTarget(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      __ihuiNav('agent-control', 'to=user');
    } catch (_) {}
  }, true);
  ['keyup', 'keypress', 'wheel', 'touchstart', 'touchmove', 'pointermove', 'mousemove',
    'pointerover', 'mouseover', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu',
    'dragstart'].forEach(function (name) {
    window.addEventListener(name, function (e) {
      try {
        if (agentPhase !== 'operating' || e.isTrusted !== true) return;
        if ((__ihuiAgentBusy === true) || (agentLockBusy === true)) return;
        if (isAgentUiTarget(e.target)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      } catch (_) {}
    }, { capture: true, passive: false });
  });

  var lastState = { tabs: [], picking: false };
  __ihuiBarRender = function (s) {
    lastState = s || lastState;
    // 标签栏(降级单 webview 模式整条隐藏 —— 没有多标签可言)
    var multi = (s.multiTab !== false);
    tabStrip.style.setProperty('display', multi ? 'flex' : 'none');
    while (tabStrip.firstChild) tabStrip.removeChild(tabStrip.firstChild);
    if (multi) {
      (s.tabs || []).forEach(function (t) {
        var tab = el('div', {
          display: 'flex', 'align-items': 'center', gap: '6px', flex: '0 0 auto',
          'max-width': '200px', height: '24px', padding: '0 8px', 'border-radius': '6px',
          background: t.active ? '#2f2f2f' : 'transparent', color: t.active ? '#ffffff' : '#b0b0b0',
          cursor: 'pointer', 'font-size': '12px', 'box-sizing': 'border-box'
        });
        var titleText = (t.active && document.title) ? document.title : (t.title || t.url || '新标签页');
        var title = el('span', { overflow: 'hidden', 'white-space': 'nowrap', 'text-overflow': 'ellipsis', 'max-width': '160px' }, titleText);
        var x = el('span', { 'flex': '0 0 auto', color: '#888888', cursor: 'pointer', 'font-size': '13px' }, '\u2715');
        x.addEventListener('click', function (e) { e.stopPropagation(); __ihuiNav('close-tab', 'i=' + t.id); });
        tab.appendChild(title);
        tab.appendChild(x);
        tab.addEventListener('click', function () { __ihuiNav('switch', 'i=' + t.id); });
        tabStrip.appendChild(tab);
      });
      tabStrip.appendChild(newTabBtn);
    }
    // 地址栏
    if (document.activeElement !== urlInput) urlInput.value = s.url || location.href;
    // 画中画:窗口只有 420 宽,地址栏让位给右侧按钮,否则「退出画中画」被挤出可视区。
    urlInput.style.setProperty('flex', s.pip ? '0 1 90px' : '1 1 auto');
    urlInput.style.setProperty('min-width', s.pip ? '0px' : '60px');
    // 点选态
    pickBtn.style.setProperty('background', s.picking ? '#3b3b7a' : 'transparent');
    var pickTip = s.picking ? '退出点选' : '元素点选';
    pickBtn.setAttribute('data-tooltip', pickTip);
    pickBtn.setAttribute('aria-label', pickTip);
    // 画中画态
    pipBtn.style.setProperty('background', s.pip ? '#2f5d50' : 'transparent');
    var pipTip = s.pip ? '退出画中画并接管' : '画中画小窗';
    pipBtn.setAttribute('data-tooltip', pipTip);
    pipBtn.setAttribute('aria-label', pipTip);
    roBadge.style.setProperty('display', s.pip ? 'inline-flex' : 'none');
    syncShield(!!s.pip, multi);
  };
  __ihuiBarRender(lastState);
})();"#;

// ==================== 元素点选脚本 ====================

/// 元素点选安装/卸载脚本。`__ihuiPick(on)` 开关;点选命中后走哨兵
/// `/picked?d=<encodeURIComponent(json)>&t=<token>` 回传(见模块头 §4)。同样只用 CSSOM。
///
/// F-107:令牌声明在外层 IIFE 闭包内(非 `window` 属性),页面脚本读不到;
/// 且只接受 `e.isTrusted` 的真实用户点击,页面合成的 click 事件一律忽略。
const PICK_JS: &str = r#"(function () {
  var SENTINEL = 'https://browser.ihui.invalid/';
  var TOKEN = '__IHUI_SENTINEL_TOKEN__';
  __ihuiPick = function (on) {
    if (!on) { if (__ihuiPickOff) { __ihuiPickOff(); } return; }
    if (__ihuiPickActive) return;
    __ihuiPickActive = true;
    var hl = document.createElement('div');
    /* 豁免类别：元素拾取高亮框叠层(非结构底色) */
    /* 豁免类别：元素拾取高亮框叠层(非结构底色) */
    var hlProps = {
      position: 'fixed', 'pointer-events': 'none', 'z-index': '2147483646',
      border: '2px solid #6366f1', background: 'rgba(99,102,241,0.12)',
      'border-radius': '2px', display: 'none', 'box-sizing': 'border-box'
    };
    for (var k in hlProps) hl.style.setProperty(k, hlProps[k]);
    document.documentElement.appendChild(hl);
    var prevCursor = document.documentElement.style.cursor;
    document.documentElement.style.setProperty('cursor', 'crosshair');
    function collect(t) {
      function sel(node) {
        if (!node || node.nodeType !== 1) return '';
        if (node.id) return '#' + node.id;
        var path = [];
        while (node && node.nodeType === 1 && path.length < 6) {
          var tag = node.tagName.toLowerCase(), idx = 1, sib = node;
          while ((sib = sib.previousElementSibling)) { if (sib.tagName === node.tagName) idx++; }
          path.unshift(tag + ':nth-of-type(' + idx + ')');
          node = node.parentElement;
        }
        return path.join(' > ');
      }
      var r = t.getBoundingClientRect();
      return {
        selector: sel(t), tag: t.tagName.toLowerCase(), id: t.id || '',
        cls: (t.className && typeof t.className === 'string') ? t.className : '',
        text: (t.textContent || '').trim().slice(0, 200),
        rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        url: location.href, title: document.title
      };
    }
    function onMove(e) {
      var t = e.target;
      if (!t || t === hl) return;
      var r = t.getBoundingClientRect();
      hl.style.setProperty('display', 'block');
      hl.style.setProperty('left', r.left + 'px');
      hl.style.setProperty('top', r.top + 'px');
      hl.style.setProperty('width', r.width + 'px');
      hl.style.setProperty('height', r.height + 'px');
    }
    function onClick(e) {
      // F-107:只认用户真实点击;页面脚本 dispatchEvent 出来的合成事件不算点选。
      if (!e.isTrusted) return;
      e.preventDefault(); e.stopPropagation();
      var info = collect(e.target);
      location.href = SENTINEL + 'picked?d=' + encodeURIComponent(JSON.stringify(info)) + '&t=' + TOKEN;
      off();
    }
    function off() {
      document.removeEventListener('mouseover', onMove, true);
      document.removeEventListener('click', onClick, true);
      if (hl.parentNode) hl.parentNode.removeChild(hl);
      document.documentElement.style.setProperty('cursor', prevCursor || '');
      __ihuiPickActive = false;
    }
    __ihuiPickOff = off;
    document.addEventListener('mouseover', onMove, true);
    document.addEventListener('click', onClick, true);
  };
})();"#;

// ==================== 哨兵动作解析(纯函数,单测覆盖) ====================

/// 工具条通过哨兵导航发来的动作。
#[derive(Debug, Clone, PartialEq)]
pub enum SentinelAction {
    NewTab(Option<String>),
    CloseTab(u64),
    Switch(u64),
    Navigate(String),
    Back,
    Forward,
    Reload,
    Stop,
    Home,
    Devtools,
    Pick(bool),
    Picked(String),
    CloseWindow,
    /// 画中画小窗:None = 切换,Some(true/false) = 明确进入/退出(IPC 命令用)。
    Pip(Option<bool>),
    /// 签到页(内嵌 tab 里的 aizhs.top/checkin)请求「浏览器登录 WorkBuddy」:
    /// 内容页无 IPC,只能借哨兵导航把意图带出来(2026-10-17 立)。
    /// `group` = 签到页当前选中的账号分组(2026-12-22 第 241 批:入库改 Rust 直投后
    /// 分组必须随意图带来,否则嵌入模式导入丢分组;空/缺省 = 不分组)。
    WbCheckinLogin { group: Option<String> },
    /// AI 交收权(2026-12-03):工具条胶囊/提示条点击。`to_user=true` = 用户接管,
    /// `false` = 用户交还(含「我已完成」)。带令牌校验,防第三方页伪造"已接管"把 AI 顶停。
    AgentControl { to_user: bool, done: bool },
    /// 页内确认(2026-12-05):确认条上的「同意执行 / 我自己来 / 同意并记住 5 分钟」。
    /// 与 `AgentControl` 同档,必须带 per-webview 令牌 —— 否则任意页面一条
    /// `location.href` 就能伪造"用户已同意",把支付/密码动作放出去。
    AgentConfirm { ok: bool, remember: bool },
}

/// 生成一个 per-webview 的随机哨兵令牌(F-100)。
///
/// 不引入新依赖:用 `RandomState`(std 内部由 OS 熵播种的 SipHash 密钥)+ 进程内
/// 自增序号 + 系统时间混合出 128 bit,足以让第三方页无法猜到别的 webview 的令牌。
fn new_sentinel_token() -> String {
    static SEQ: AtomicU64 = AtomicU64::new(0);
    let seq = SEQ.fetch_add(1, Ordering::Relaxed);
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let mut a = RandomState::new().build_hasher();
    a.write_u64(seq);
    a.write_u128(now);
    let mut b = RandomState::new().build_hasher();
    b.write_u64(seq ^ 0x9e37_79b9_7f4a_7c15);
    b.write_u32(std::process::id());
    b.write_u128(now.rotate_left(17));
    format!("{:016x}{:016x}", a.finish(), b.finish())
}

/// 注入第三方网页的工具条/AI 光标宿在外部文档里，拿不到站内 @font-face；这里用
/// 仓库自带的完整 GB2312 HarmonyOS Sans SC 常规字库（与桌面壳 desktop-fonts.css 同一份
/// woff2）以 FontFace 二进制源注入文档，不新建 <style>、不走 URL 请求，第三方站点的
/// style-src / font-src CSP 都不会拦。工具条会显示标签页标题等动态中文文案，不能只带
/// 覆盖固定文案的小子集，否则动态标题会逐字回退到系统字体。
const BAR_OVERLAY_FONT_WOFF2: &[u8] =
    include_bytes!("../shell/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2");

fn bar_overlay_font_js() -> String {
    use base64::Engine as _;
    let b64 = base64::engine::general_purpose::STANDARD.encode(BAR_OVERLAY_FONT_WOFF2);
    let mut js = String::with_capacity(b64.len() + 512);
    js.push_str(
        "(function(){try{if(window.__ihuiBarFontInstalled)return;window.__ihuiBarFontInstalled=true;if(typeof FontFace==='undefined'||!document.fonts||typeof atob!=='function')return;var b=atob('",
    );
    js.push_str(&b64);
    js.push_str(
        "');var a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);var f=new FontFace('HarmonyOS Sans SC UI',a.buffer,{style:'normal',display:'swap'});document.fonts.add(f);try{f.load().catch(function(){});}catch(_){}}catch(_){}})();\n",
    );
    js
}

/// 把 per-webview 令牌写进工具条注入脚本(替换占位符)。
fn bar_js_with_token(token: &str) -> String {
    let mut js = bar_overlay_font_js();
    js.push_str(BAR_JS);
    js.replace(SENTINEL_TOKEN_PLACEHOLDER, token)
        .replace("__IHUI_AGENT_ONLY__", "0")
}

/// 停靠形态注入:同一份 BAR_JS,只挂交收权三块 UI,不画页面工具条
/// (标签栏/地址栏由主窗 React 负责,页面里再画一条就是双工具条)。
pub(crate) fn bar_js_agent_only(token: &str) -> String {
    let mut js = bar_overlay_font_js();
    js.push_str(BAR_JS);
    js.replace(SENTINEL_TOKEN_PLACEHOLDER, token)
        .replace("__IHUI_AGENT_ONLY__", "1")
}

/// 把 per-webview 令牌写进点选注入脚本(替换占位符)。F-107。
fn pick_js_with_token(token: &str) -> String {
    PICK_JS.replace(SENTINEL_TOKEN_PLACEHOLDER, token)
}

/// F-100 / F-107:哨兵是否允许派发。
/// - `wb-checkin-login` 必须带上**本 webview** 的令牌,否则伪造导航(任意第三方页
///   直接 `location.href=...`)在 `on_navigation` 即被拒。
/// - `picked` 同理必须带令牌:否则任意被加载页面发 `/picked?d=<伪造 JSON>` 就能
///   把伪造文本注入主窗输入框(F-107)。
/// 其余哨兵是工具条自用动作,伪造至多触发一次导航,拿不到任何凭据。
pub(crate) fn sentinel_dispatch_allowed(url: &Url, action: &SentinelAction, token: &str) -> bool {
    match action {
        SentinelAction::WbCheckinLogin { .. }
        | SentinelAction::Picked(_)
        | SentinelAction::AgentControl { .. }
        | SentinelAction::AgentConfirm { .. } => sentinel_token_matches(url, token),
        _ => true,
    }
}

/// F-107:请求是否携带**本 webview** 的令牌(空令牌一律视为不匹配)。
fn sentinel_token_matches(url: &Url, token: &str) -> bool {
    !token.is_empty()
        && url
            .query_pairs()
            .any(|(k, v)| k == SENTINEL_TOKEN_PARAM && v.as_ref() == token)
}

/// 只有真正的线上签到页(https://aizhs.top/checkin*)才允许驱动 WorkBuddy 浏览器登录。
/// F-100:哨兵导航只校验 host,任意第三方页都能 `location.href='https://browser.ihui.invalid/wb-checkin-login'`
/// 触发登录并指定回跳地址 —— 登录看护把导入摘要拼进 `#wb_import=` 导航回
/// 发起页,登录结果被送到攻击者页面。这里把"发起页 origin"纳入裁决:
/// 非签到页一律忽略;回跳址也只取可信发起页(否则退回固定线上地址)。
fn is_trusted_checkin_origin(url: &Url) -> bool {
    // 线上主站 308 跳到 www.aizhs.top,IPv6 直连入口是 fast.aizhs.top:8443;
    // 与下方 `is_trusted_return_host` 同口径(https + aizhs.top 或其子域),否则
    // 真实登录页发起签到登录会被误拒(F-100 拒绝伪造页的同时不得误伤自有域名)。
    if url.scheme() != "https" {
        return false;
    }
    let trusted_host = matches!(url.host_str(), Some(h) if h == "aizhs.top" || h.ends_with(".aizhs.top"));
    if !trusted_host {
        return false;
    }
    // 只认 /checkin 与 /checkin/<子路径>;先前后缀匹配会把 /checkin-evil 也放进来。
    let path = url.path();
    path == "/checkin" || path.starts_with("/checkin/")
}

/// F-100:回跳域名白名单 —— 只放行 https 且 host 为 `aizhs.top` 或其子域。
fn is_trusted_return_host(url: &Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    match url.host_str() {
        Some(h) => h == "aizhs.top" || h.ends_with(".aizhs.top"),
        None => false,
    }
}

/// F-100:由发起页推导回跳基址(去 fragment)。发起页不在域名白名单内 ⇒ 常量兜底,
/// 绝不把登录结果(Cookie)导航回第三方站点。
fn sanitize_return_base(url: Option<&Url>) -> String {
    let Some(u) = url.filter(|u| is_trusted_return_host(u)) else {
        return WB_CHECKIN_RETURN_FALLBACK.to_string();
    };
    let mut u = u.clone();
    u.set_fragment(None);
    let base = u.to_string();
    if base.is_empty() {
        WB_CHECKIN_RETURN_FALLBACK.to_string()
    } else {
        base
    }
}

/// 把哨兵 URL 解析成动作;非哨兵(host 不符)返回 `None`。
pub fn parse_sentinel(url: &Url) -> Option<SentinelAction> {
    if url.host_str() != Some(SENTINEL_HOST) {
        return None;
    }
    let action = url.path().trim_start_matches('/');
    let q = |key: &str| -> Option<String> {
        url.query_pairs()
            .find(|(k, _)| k == key)
            .map(|(_, v)| v.into_owned())
    };
    let num = |key: &str| -> u64 { q(key).and_then(|v| v.parse::<u64>().ok()).unwrap_or(0) };
    Some(match action {
        "new-tab" => {
            let u = q("u").filter(|s| !s.is_empty() && s != "about:blank");
            SentinelAction::NewTab(u)
        }
        "close-tab" => SentinelAction::CloseTab(num("i")),
        "switch" => SentinelAction::Switch(num("i")),
        "navigate" => SentinelAction::Navigate(q("u").unwrap_or_default()),
        "back" => SentinelAction::Back,
        "forward" => SentinelAction::Forward,
        "reload" => SentinelAction::Reload,
        "stop" => SentinelAction::Stop,
        "home" => SentinelAction::Home,
        "devtools" => SentinelAction::Devtools,
        "pick" => SentinelAction::Pick(q("on").as_deref() == Some("1")),
        "picked" => SentinelAction::Picked(q("d").unwrap_or_default()),
        "close-window" => SentinelAction::CloseWindow,
        "pip" => SentinelAction::Pip(q("on").map(|v| v == "1" || v == "true")),
        "wb-checkin-login" => SentinelAction::WbCheckinLogin {
            group: q("group").map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
        },
        "agent-control" => SentinelAction::AgentControl {
            to_user: q("to").as_deref() == Some("user"),
            done: q("done").as_deref() == Some("1"),
        },
        "agent-confirm" => SentinelAction::AgentConfirm {
            ok: q("ok").as_deref() == Some("1"),
            // 「同意并记住 5 分钟」:仍然只对这一张条绑定的动作+目标生效,
            // 不是给整站发通行证(见 apply_user_confirm 的 remembered 写入)。
            remember: q("remember").as_deref() == Some("1"),
        },
        _ => return None,
    })
}

/// 地址是否允许在内嵌浏览器里打开(纯函数,单测覆盖)。
///
/// 只放行 http/https:前端不可借本命令把 `file:`/`tauri:` 之类的内部协议带进窗口,
/// 也不接受空白或畸形串。
pub fn is_browsable_url(url: &str) -> bool {
    let t = url.trim();
    t.starts_with("http://") || t.starts_with("https://")
}

// ==================== 会话状态 ====================

/// 一个标签页的元数据。
#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabInfo {
    pub id: u64,
    pub url: String,
    pub title: String,
}

#[derive(Default, Clone)]
struct Session {
    next_id: u64,
    tabs: Vec<TabInfo>,
    active: Option<u64>,
    /// true = `Window::add_child`(unstable 多 webview)建窗失败,已降级为
    /// **单 webview 窗**(窗口 label 即 webview label,无多标签)。仅 popout 降级时使用。
    degraded: bool,
    /// 2026-11-25:窗口是否处于「画中画小窗」模式(缩到 420×280、置顶、不抢焦点)。
    pip: bool,
    /// 进入画中画前的窗口几何/置顶态,退出时原样恢复。只在 `pip=true` 时存在。
    pip_restore: Option<PipRestore>,
    /// 上一次画中画小窗的物理几何:用户放大/挪动过小窗后,下次再进沿用,
    /// 不用每次回到 420×280。只在本次会话内记忆。
    pip_last: Option<PipFrame>,
}

/// 画中画小窗上一次的物理几何。
#[derive(Clone, Copy, Debug)]
struct PipFrame {
    width: u32,
    height: u32,
    x: i32,
    y: i32,
}

/// 画中画进入前的窗口快照。
#[derive(Clone, Copy, Debug)]
struct PipRestore {
    width: u32,
    height: u32,
    x: i32,
    y: i32,
    always_on_top: bool,
}

/// 浏览器会话状态(窗口在不在、标签列表、当前标签)。
#[derive(Default)]
pub struct BrowserManager {
    inner: Mutex<Session>,
}

impl BrowserManager {
    fn with<R>(&self, f: impl FnOnce(&mut Session) -> R) -> R {
        let mut g = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        f(&mut g)
    }

    /// 复位会话(窗口被系统关闭时清账,见 lib.rs `WindowEvent::Destroyed`)。
    pub fn reset(&self) {
        self.with(|s| *s = Session::default());
        crate::embedded_browser_agent::clear_standalone_emulation();
    }

    /// 按 0-based 序号取标签 id(AI 执行面用:模型只看到 state 里的顺序)。
    pub fn tab_id_at(&self, index: usize) -> Option<u64> {
        self.with(|s| s.tabs.get(index).map(|t| t.id))
    }

    /// 标签是否仍在账上(建 webview 失败被 release 的幽灵标签不算)。
    pub fn has_tab(&self, id: u64) -> bool {
        self.with(|s| s.tabs.iter().any(|t| t.id == id))
    }
}

impl Session {
    /// 预留一个标签位(F-124)。
    ///
    /// **判上限 + 取号 + 入列必须在同一个临界区内完成**:此前调用方先
    /// `with(|s| s.tabs.len())` 判限,再分别 `with(|s| s.next_id += 1)` 与
    /// `with(|s| s.tabs.push(..))` —— 三次独立加锁。而每个工具条哨兵动作都跑在
    /// 各自的 `spawn` 任务里,两个并发 `new-tab` 能同时读到 11 后各加一,`max_tabs()`
    /// 形同虚设(超出上限的 webview 照样被建出来)。
    ///
    /// 返回 `None` = 已达 [`max_tabs`],此时**没有**任何条目被插入、`next_id` 也不推进。
    fn reserve_tab(&mut self, url: String, title: String) -> Option<u64> {
        if self.tabs.len() >= max_tabs() {
            return None;
        }
        self.next_id += 1;
        let id = self.next_id;
        self.tabs.push(TabInfo { id, url, title });
        Some(id)
    }

    /// 撤销预留:webview 没建起来时不能把条目留在账上,否则幽灵标签永久占一个额度。
    fn release_tab(&mut self, id: u64) {
        self.tabs.retain(|t| t.id != id);
        if self.active == Some(id) {
            self.active = self.tabs.last().map(|t| t.id);
        }
    }

    /// 把已预留的标签设为活动页,返回原活动标签(供调用方隐藏旧 webview)。
    fn activate_tab(&mut self, id: u64) -> Option<u64> {
        let prev = self.active;
        self.active = Some(id);
        prev
    }
}

/// 前端契约(与旧 `embedded_browser_state` 向后兼容:`open` / `url` 保留)。
#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserStateDto {
    pub open: bool,
    pub url: Option<String>,
    pub tabs: Vec<TabInfo>,
    pub active: Option<u64>,
    /// true = 走了单 webview 降级路径(多标签不可用)。
    pub degraded: bool,
    /// true = 当前处于画中画小窗模式(缩窗 + 置顶)。
    pub pip: bool,
}

fn tab_label(id: u64) -> String {
    format!("{TAB_LABEL_PREFIX}{id}")
}

/// 标签 id → 内容 webview label(供商店账号等其他模块定位某个标签的 Cookie 罐)。
pub(crate) fn tab_webview_label(id: u64) -> String {
    // 2026-12-17:浏览器统一在右侧工作区，webview 由 dock 持有，label 前缀不同。
    crate::embedded_browser_dock::webview_label(id)
}

/// 取当前活动标签页的 webview(供签到探针读 cookie / url 用)。
/// 2026-12-22 第 241 批:浏览器已全面停靠到右侧工作区,先取 dock 活动页;
/// 旧独立窗/降级模式仍回落 `BrowserManager`(否则探针在停靠形态下恒返回 NoWindow,
/// 内置浏览器登录→直投整条链断掉)。
pub fn active_webview(app: &AppHandle) -> Option<tauri::webview::Webview> {
    if crate::embedded_browser_dock::has_tabs(app) {
        if let Some(wv) = crate::embedded_browser_dock::active_webview(app) {
            return Some(wv);
        }
    }
    let (id, degraded) = app.state::<BrowserManager>().with(|s| (s.active, s.degraded));
    if degraded {
        return app.get_webview(BROWSER_WINDOW_LABEL);
    }
    let id = id?;
    app.get_webview(&tab_label(id))
}

/// 把某个 webview 的内存目标档位切到 Low / Normal(Windows / WebView2)。
///
/// 官方机制(不是命令行开关):`CoreWebView2.MemoryUsageTargetLevel`,
/// 需要 Runtime ≥ 114.0.1823.32;更旧的运行时调用是 no-op(不报错)。
/// wry 有 `WebViewExtWindows::set_memory_usage_level` 但 Tauri 没转出来,
/// 而 `PlatformWebview::controller()` 直接给 `ICoreWebView2Controller`,
/// 所以这里自己调 COM。用法:**窗口失焦 ⇒ Low,回到前台 ⇒ Normal**。
pub fn set_memory_low(webview: &tauri::webview::Webview, low: bool) {
    #[cfg(windows)]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
        };
        use windows_core::Interface;
        let _ = webview.with_webview(move |pw| {
            // COM 链:controller → CoreWebView2 → cast 到版本化接口 _19
            // (SetMemoryUsageTargetLevel 只在 ICoreWebView2_19 上;Runtime < 114 时
            //  cast 失败 ⇒ 直接跳过,不强求)。
            let controller = pw.controller();
            let core = match unsafe { controller.CoreWebView2() } {
                Ok(c) => c,
                Err(_) => return,
            };
            let v19: ICoreWebView2_19 = match core.cast() {
                Ok(v) => v,
                Err(_) => return,
            };
            let level = if low {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
            } else {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
            };
            unsafe {
                let _ = v19.SetMemoryUsageTargetLevel(level);
            }
        });
    }
    #[cfg(not(windows))]
    {
        let _ = (webview, low);
    }
}

/// 把某个 webview 真正挂起 / 恢复(Windows / WebView2)。
///
/// 与 [`set_memory_low`] 互补:`set_memory_low` 只是把内存**目标档位**调低(告诉
/// 运行时"优先省内存",webview 仍活着);本函数用 WebView2 官方挂起 API
/// `CoreWebView2.TrySuspend` / `Resume` 把 webview **真正冻结** —— 释放渲染进程
/// 占用、暂停 JS/定时器,保留页面状态,回前台 `Resume` 无重载闪烁。
///
/// 失焦 ⇒ suspend=true,回到前台 ⇒ false。用法同 `set_memory_low`:**窗口失焦 ⇒ 挂起,
/// 回前台 ⇒ 恢复**。
///
/// 安全要点(2026-10-16 立):本 binding(webview2-com 0.38)里没有 `TrySuspendAsync`,
/// 而是 handler 形态的 `TrySuspend(handler)` —— 立即返回,结果经 completion handler
/// 回投到 WebView2 UI 线程。绝不能用 `wait_for_async_operation`(内部 wait_with_pump
/// 会在 `with_webview` 闭包内重入 UI 线程消息循环 → 死锁);只用
/// `TrySuspendCompletedHandler::create(closure)`(fire-and-forget,闭包只记日志)。
/// `Resume()` 无 handler,直接调即可。Runtime < ~88 时 `cast::<ICoreWebView2_3>()`
/// 失败 ⇒ 直接跳过(no-op),与 `set_memory_low` 一致。TrySuspend 是 best-effort:页面
/// 正在导航/播放媒体等会返回 did_suspend=false,属正常,不强制。
pub fn set_suspend(webview: &tauri::webview::Webview, suspend: bool) {
    #[cfg(windows)]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_3;
        use webview2_com::TrySuspendCompletedHandler;
        use windows_core::Interface;
        let _ = webview.with_webview(move |pw| {
            // 与 set_memory_low 完全一致的 COM 链:controller → CoreWebView2 →
            // cast 到版本化接口 _3(TrySuspend/Resume 只在 ICoreWebView2_3 上;
            // Runtime < ~88 时 cast 失败 ⇒ 直接跳过)。
            let controller = pw.controller();
            let core = match unsafe { controller.CoreWebView2() } {
                Ok(c) => c,
                Err(_) => return,
            };
            let v3: ICoreWebView2_3 = match core.cast() {
                Ok(v) => v,
                Err(_) => return,
            };
            if suspend {
                let handler = TrySuspendCompletedHandler::create(Box::new(|hr, did_suspend: bool| {
                    if let Err(e) = hr {
                        log::debug!("[embedded-browser] TrySuspend 报错: {e}");
                    } else if !did_suspend {
                        log::debug!("[embedded-browser] TrySuspend 未实际挂起(页面导航/媒体等,best-effort)");
                    }
                    Ok(())
                }));
                // TrySuspend 要的是 &handler(借引用);直接传 handler 不满足 Param bound。
                unsafe {
                    let _ = v3.TrySuspend(&handler);
                }
            } else {
                unsafe {
                    let _ = v3.Resume();
                }
            }
        });
    }
    #[cfg(not(windows))]
    {
        let _ = (webview, suspend);
    }
}

/// 只清**磁盘缓存**(不动 Cookie / localStorage / 登录态),Windows / WebView2。
///
/// 为什么需要(2026-12-10 真机事故):停靠页某个标签的 HTTP 缓存一旦损坏
/// (典型诱因:进程外直接删改该 profile 下的 sqlite 文件、磁盘写入被打断),
/// 解析器会永远卡在 `<script src>` 上 —— `document.readyState` 一直是 `loading`、
/// 页面全白、刷新按钮也没用,而网络本身是通的。此时唯一有效的是清缓存后重载。
///
/// 走官方 `ICoreWebView2Profile2::ClearBrowsingData(DISK_CACHE)`:
/// - 不动 Cookie ⇒ 不会把用户从税局/商店等站点登出;
/// - 完成回调是异步的,这里用 `recv_timeout` 等最多 3 秒,**不在 UI 线程上等**
///   (调用方在后台线程;import 处已注明 with_webview 不能重入消息循环)。
/// 返回 true = 已发出清理且回调成功;false = 运行时太旧/调用失败(调用方仍可重载)。
pub fn clear_disk_cache(webview: &tauri::webview::Webview) -> bool {
    #[cfg(windows)]
    {
        use std::sync::{mpsc, Arc, Mutex};
        use std::time::Duration;
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2Profile2, ICoreWebView2_13,
            COREWEBVIEW2_BROWSING_DATA_KINDS_DISK_CACHE,
        };
        use webview2_com::ClearBrowsingDataCompletedHandler;
        use windows_core::Interface;

        let (tx, rx) = mpsc::channel::<bool>();
        let tx = Arc::new(Mutex::new(Some(tx)));
        let tx_fail = tx.clone();
        let tx_done = tx.clone();
        let delivered = webview.with_webview(move |pw| {
            let controller = pw.controller();
            let core = match unsafe { controller.CoreWebView2() } {
                Ok(c) => c,
                Err(e) => {
                    log::warn!("[embedded-browser] 清缓存失败(取 CoreWebView2): {e}");
                    if let Some(t) = tx_fail.lock().ok().and_then(|mut g| g.take()) {
                        let _ = t.send(false);
                    }
                    return;
                }
            };
            // Profile 只在 ICoreWebView2_13 上（基接口/_2 都没有）⇒ 先 cast 再取。
            let core13: ICoreWebView2_13 = match core.cast() {
                Ok(x) => x,
                Err(e) => {
                    log::warn!("[embedded-browser] 清缓存失败(CoreWebView2_13 不可用): {e}");
                    if let Some(t) = tx_fail.lock().ok().and_then(|mut g| g.take()) {
                        let _ = t.send(false);
                    }
                    return;
                }
            };
            let profile = match unsafe { core13.Profile() } {
                Ok(p) => p,
                Err(e) => {
                    log::warn!("[embedded-browser] 清缓存失败(取 Profile): {e}");
                    if let Some(t) = tx_fail.lock().ok().and_then(|mut g| g.take()) {
                        let _ = t.send(false);
                    }
                    return;
                }
            };
            // ClearBrowsingData 只在 Profile2 上;Runtime < 88 时 cast 失败 ⇒ 放弃。
            let p2: ICoreWebView2Profile2 = match profile.cast() {
                Ok(x) => x,
                Err(e) => {
                    log::warn!("[embedded-browser] 清缓存失败(Profile2 不可用): {e}");
                    if let Some(t) = tx_fail.lock().ok().and_then(|mut g| g.take()) {
                        let _ = t.send(false);
                    }
                    return;
                }
            };
            let handler = ClearBrowsingDataCompletedHandler::create(Box::new(move |hr| {
                let ok = hr.is_ok();
                if let Err(e) = hr {
                    log::warn!("[embedded-browser] 清缓存回调失败: {e}");
                }
                if let Some(t) = tx_done.lock().ok().and_then(|mut g| g.take()) {
                    let _ = t.send(ok);
                }
                Ok(())
            }));
            unsafe {
                if let Err(e) = p2.ClearBrowsingData(COREWEBVIEW2_BROWSING_DATA_KINDS_DISK_CACHE, &handler)
                {
                    log::warn!("[embedded-browser] 清缓存调用失败: {e}");
                    if let Some(t) = tx_fail.lock().ok().and_then(|mut g| g.take()) {
                        let _ = t.send(false);
                    }
                }
            }
        });
        if delivered.is_err() {
            return false;
        }
        rx.recv_timeout(Duration::from_secs(3)).unwrap_or(false)
    }
    #[cfg(not(windows))]
    {
        let _ = webview;
        false
    }
}

/// 对整个内嵌浏览器(当前活动标签页)设置内存档位。
#[allow(dead_code)]
pub fn set_active_memory_low(app: &AppHandle, low: bool) {
    if let Some(wv) = active_webview(app) {
        set_memory_low(&wv, low);
    }
}

/// 生成推给页面工具条的状态 JSON。
fn bar_state_json(s: &Session) -> serde_json::Value {
    let tabs: Vec<serde_json::Value> = s
        .tabs
        .iter()
        .map(|t| {
            serde_json::json!({
                "id": t.id,
                "title": t.title,
                "url": t.url,
                "active": Some(t.id) == s.active,
            })
        })
        .collect();
    let url = s
        .active
        .and_then(|id| s.tabs.iter().find(|t| t.id == id))
        .map(|t| t.url.clone())
        .unwrap_or_default();
    serde_json::json!({
        "tabs": tabs,
        "url": url,
        "picking": false,
        "multiTab": !s.degraded,
        "pip": s.pip,
    })
}

/// 把状态渲染进某个 webview 的工具条。
fn push_bar_state(app: &AppHandle, webview_label: &str, s: &Session) {
    if let Some(wv) = app.get_webview(webview_label) {
        // badge 与工具条同一批推(2026-12-04):`__ihuiAgentBadge` 是页面级函数,
        // 导航到新文档后它的内部 `agentPhase` 归 idle —— 只推 bar 不推 badge,
        // AI 明明还在 operating,新页面上的胶囊却永远不出现(用户以为 AI 收工了)。
        // on_page_load → refresh_active_bar 走的正是这里,于是"AI 操作中翻到下一页,
        // 胶囊仍在"。
        let js = format!(
            "if(__ihuiBarRender){{__ihuiBarRender({});}} if(__ihuiAgentBadge){{__ihuiAgentBadge({});}} if(__ihuiAgentConfirm){{__ihuiAgentConfirm({});}}",
            bar_state_json(s),
            crate::embedded_browser_agent::control_snapshot(),
            crate::embedded_browser_agent::confirm_public()
        );
        let _ = wv.eval(js);
    }
}

/// 把状态推给当前活动标签页(不持锁调用,避免在锁内做 eval)。
fn refresh_active_bar(app: &AppHandle) {
    let snapshot = app.state::<BrowserManager>().with(|s| s.clone());
    if snapshot.degraded {
        // 降级:窗口 label == webview label
        push_bar_state(app, BROWSER_WINDOW_LABEL, &snapshot);
        return;
    }
    if let Some(id) = snapshot.active {
        push_bar_state(app, &tab_label(id), &snapshot);
    }
}

/// 进入/退出画中画小窗(2026-11-25)。
///
/// 进入:保存当前几何与置顶态 → 放开最小尺寸 → 沿用上次小窗几何(没有则
/// 420×280)→ 挪进当前显示器可视区 → 置顶。**不调用 show()/set_focus()**:
/// 画中画的意义是"看得见但不抢当前输入",抢焦点会把用户正在主窗打的字打断。
/// 退出:恢复最小尺寸、原尺寸、原位置、原置顶态 → 聚焦浏览器窗(一键接管)。
fn set_browser_pip(app: &AppHandle, window: &tauri::Window, enable: Option<bool>) {
    let current = app.state::<BrowserManager>().with(|s| s.pip);
    let target = enable.unwrap_or(!current);
    if target == current {
        refresh_active_bar(app);
        return;
    }
    if target {
        // set_size 设的是内容区尺寸,这里必须存 inner_size;存 outer_size 会在
        // 恢复时把边框再叠一次,窗口越长越大(2026-11-25 真机实测)。
        let size = window
            .inner_size()
            .unwrap_or(PhysicalSize::new(1280u32, 860u32));
        let position = window
            .outer_position()
            .unwrap_or(PhysicalPosition::new(0i32, 0i32));
        let always_on_top = window.is_always_on_top().unwrap_or(false);
        let scale = window.scale_factor().unwrap_or(1.0);
        let last = app.state::<BrowserManager>().with(|s| s.pip_last);
        let min_w = (PIP_MIN_WIDTH as f64 * scale).round() as u32;
        let min_h = (PIP_MIN_HEIGHT as f64 * scale).round() as u32;
        let (pw, ph) = match last {
            Some(g) => (g.width.max(min_w), g.height.max(min_h)),
            None => (
                (PIP_WIDTH as f64 * scale).round() as u32,
                (PIP_HEIGHT as f64 * scale).round() as u32,
            ),
        };
        let (px, py) = last
            .map(|g| (g.x, g.y))
            .unwrap_or((position.x, position.y));
        app.state::<BrowserManager>().with(|s| {
            s.pip = true;
            s.pip_restore = Some(PipRestore {
                width: size.width,
                height: size.height,
                x: position.x,
                y: position.y,
                always_on_top,
            });
        });
        // 普通窗最小 900×640,不先放开就缩不到 420×280。
        let _ = window.set_min_size(Some(tauri::Size::Logical(LogicalSize::new(
            PIP_MIN_WIDTH as f64,
            PIP_MIN_HEIGHT as f64,
        ))));
        let _ = window.set_size(PhysicalSize::new(pw, ph));
        // 原地缩小可能越出屏幕右下角:夹进当前显示器可视区。
        if let Ok(Some(monitor)) = window.current_monitor() {
            let mx = monitor.position().x;
            let my = monitor.position().y;
            let mw = monitor.size().width as i32;
            let mh = monitor.size().height as i32;
            let nx = px.min(mx + mw - pw as i32).max(mx);
            let ny = py.min(my + mh - ph as i32).max(my);
            let _ = window.set_position(PhysicalPosition::new(nx, ny));
        }
        let _ = window.set_always_on_top(true);
    } else {
        // 退出前把当前小窗几何记下来;下次再进沿用,不每次重置 420×280。
        let frame = window.inner_size().ok().and_then(|size| {
            window.outer_position().ok().map(|position| PipFrame {
                width: size.width,
                height: size.height,
                x: position.x,
                y: position.y,
            })
        });
        let restore = app.state::<BrowserManager>().with(|s| {
            s.pip = false;
            if let Some(f) = frame {
                s.pip_last = Some(f);
            }
            s.pip_restore.take()
        });
        let _ = window.set_min_size(Some(tauri::Size::Logical(LogicalSize::new(
            BROWSER_MIN_WIDTH as f64,
            BROWSER_MIN_HEIGHT as f64,
        ))));
        if let Some(r) = restore {
            let _ = window.set_size(PhysicalSize::new(r.width, r.height));
            let _ = window.set_position(PhysicalPosition::new(r.x, r.y));
            let _ = window.set_always_on_top(r.always_on_top);
        }
        // 退出画中画 = 接管:把内置浏览器窗恢复原尺寸并聚焦,用户下一次点击
        // 就落在浏览器本体上,不用再自己找窗口。进入时不 focus,避免打断主窗输入。
        let _ = window.set_focus();
    }
    // 不 show、不 set_focus:只把工具条按钮态刷新成当前模式。
    refresh_active_bar(app);
}

/// 构建一个内容 webview builder(多标签与降级两条路共用)。
///
/// - `label` = 该 webview 的 label(多标签下是 `browser-tab-<id>`;降级下是窗口 label)
/// - `tab_id` = 用于 `on_page_load` 时定位会话里的标签行
fn build_tab_builder(
    app: &AppHandle,
    label: String,
    tab_id: u64,
    url: Url,
) -> WebviewBuilder<tauri::Wry> {
    let app_for_nav = app.clone();
    let app_for_load = app.clone();
    // F-100:令牌在建窗时生成,只进入注入脚本与本 webview 的导航拦截闭包。
    let sentinel_token = new_sentinel_token();
    let browser_args_str = browser_args();
    let mut builder = WebviewBuilder::new(label, WebviewUrl::External(url))
        // 2026-12-12：不再覆写 UA。自定义 Chrome/131 与 WebView2 真实 UA-CH
        // （Microsoft Edge 158 / Microsoft Edge WebView2）不一致，税局瑞数风控
        // 会判环境异常；保留 WebView2 原生 UA 让两者一致。
        .additional_browser_args(&browser_args_str)
        .devtools(true)
        // 2026-12-22 铁律：这里也禁止弹独立浏览器窗口；登录弹窗由停靠层的
        // NewWindowRequested 事件接管成右侧工作区标签，不再交给 WebView2 原生开窗。
        .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny);
    // 独立 profile:见 [`BROWSER_PROFILE_DIR`] 注释 —— 与主窗共用默认 folder 时,
    // options 不一致会被 WebView2 以 `0x8007139F` 拒建,而错误又被 runtime 吞掉。
    if let Some(dir) = browser_data_dir(app) {
        builder = builder.data_directory(dir);
    }
    builder
        .background_color(Color(0x24, 0x24, 0x24, 0xff))
        .initialization_script(crate::embedded_browser_agent_tools::HELPER_HIDE_JS)
        .initialization_script(STATIC_TOOLTIP_JS)
        .initialization_script(bar_js_with_token(&sentinel_token))
        .initialization_script(pick_js_with_token(&sentinel_token))
        .initialization_script(crate::embedded_browser_agent_tools::PAGE_API_JS)
        .initialization_script(crate::embedded_browser_agent_tools::OBSERVE_JS)
        .initialization_script(crate::embedded_browser_agent_tools::TOOLS_JS)
        .initialization_script(crate::embedded_browser_agent_tools::DIALOG_SHIM_JS)
        .on_navigation(move |url| {
            // 2026-12-27(同停靠标签):独立内置浏览器里的网页回跳 ihui:// 也不会自动交给系统
            // 协议处理程序,必须在这里截住并走统一深链闸门,否则 SSO 授权同样"不过去"。
            if url.scheme().eq_ignore_ascii_case("ihui") {
                let url_s = url.to_string();
                log::info!(
                    "[deep-link] 独立内置浏览器捕获自定义协议回跳: {}",
                    crate::deep_link_log_form(&url_s)
                );
                let a_dl = app_for_nav.clone();
                tauri::async_runtime::spawn(async move {
                    crate::dispatch_deep_links(&a_dl, &[url_s]);
                });
                return false;
            }
            if let Some(action) = parse_sentinel(url) {
                if !sentinel_dispatch_allowed(url, &action, &sentinel_token) {
                    log::warn!("[embedded-browser] 拒绝伪造/缺少令牌的哨兵导航");
                    return false;
                }
                // F-107:点选上报只接受当前活跃标签(令牌已确保来自本 webview)。
                if matches!(action, SentinelAction::Picked(_)) {
                    let active = app_for_nav.state::<BrowserManager>().with(|s| s.active);
                    if active != Some(tab_id) {
                        log::warn!("[embedded-browser] 拒绝非活跃标签的点选上报");
                        return false;
                    }
                }
                let a = app_for_nav.clone();
                tauri::async_runtime::spawn(async move {
                    handle_sentinel(a, action).await;
                });
                false // 取消真实导航
            } else {
                true
            }
        })
        .on_page_load(move |wv, payload| {
            crate::embedded_browser_agent_tools::install_dialog_handler(&wv);
            crate::embedded_browser_agent_tools::install_standalone_downloads(
                &app_for_load, &wv, tab_id,
            );
            crate::embedded_browser_agent_tools::install_frame_hooks(&wv);
            // 导航完成/开始时同步标签 URL 并刷新工具条(标题由注入脚本对活动标签
            // 直接用 document.title 呈现,见 BAR_JS),否则标签栏/地址栏停在建窗初值。
            let app = app_for_load.clone();
            let url = payload.url().to_string();
            mark_page_loaded(tab_id);
            // 加载可观测性:商店后台这类外部站点,「窗口开着但页面没出来」只能靠这行定位
            log::info!(
                "[embedded-browser] 标签 {} 页面事件 {:?}: {}",
                tab_id,
                payload.event(),
                url
            );
            tauri::async_runtime::spawn(async move {
                app.state::<BrowserManager>().with(|s| {
                    if let Some(tab) = s.tabs.iter_mut().find(|t| t.id == tab_id) {
                        tab.url = url.clone();
                        if tab.title.is_empty() {
                            tab.title = url.clone();
                        }
                    }
                });
                // 商店后台标签:此时 CoreWebView2 才真正就绪 —— 种子注入必须放在这一刻
                // (child webview 刚 add_child 时 set_cookie 返回 Ok 但被静默丢弃,
                // 实测 127 枚种子一枚都没落库);加载完成后顺带回写种子。
                crate::store_browser::on_browser_page_loaded(&app, tab_id, &wv);
                refresh_active_bar(&app);
                // 独立内置浏览器标签（不是右侧停靠工作区）同样要接税局会话保活/快照回写：
                // 否则在独立浏览器窗口登录税局时，隐藏的统一认证主票与 HttpOnly Cookie
                // 永远不会落盘到 etax-session.json，服务端号池只能拿到半套票。
                if url.contains("chinatax.gov.cn") {
                    tokio::time::sleep(std::time::Duration::from_millis(300)).await;
                    crate::tax_session_keepalive::handle_tax_page_loaded(&app, &wv, &url).await;
                }
            });
        })
}

/// 一个标签页的内容 webview,建好并按父窗口尺寸铺满。
fn spawn_tab_webview(
    window: &tauri::Window,
    builder: WebviewBuilder<tauri::Wry>,
    size: PhysicalSize<u32>,
) -> Result<(), IpcError> {
    window
        .add_child(
            builder,
            PhysicalPosition::new(0i32, 0i32),
            PhysicalSize::new(size.width, size.height),
        )
        .map(|_| ())
        .map_err(|e| IpcError::internal(format!("创建标签页失败: {e}")))
}


/// 浏览器窗的初始内容尺寸：默认 1280×860，但必须收进当前屏幕工作区。
///
/// 旧实现固定 1280×860 逻辑像素，在 1536×864（工作区 1536×816）这类屏幕上
/// 加标题栏后外框约 1294×891，底部直接超出屏幕 75px；同时 `add_child` 先按
/// 未收敛的 1600×1055 建子 webview，再靠 700ms 后校正，首帧既裁切又浪费一次
/// 大尺寸光栅化。这里在建窗前先按工作区把高度压到 768（外框约 799，完整可见），
/// 子 webview 一次就按最终尺寸创建，不再“先超大再缩回”。
#[cfg(windows)]
pub(crate) fn capped_browser_inner_size(app: &AppHandle) -> (f64, f64) {
    use winapi::shared::windef::RECT;
    use winapi::um::winuser::{SystemParametersInfoW, SPI_GETWORKAREA};

    let scale = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| m.scale_factor())
        .unwrap_or(1.0);
    let mut rect: RECT = unsafe { std::mem::zeroed() };
    let ok = unsafe {
        SystemParametersInfoW(SPI_GETWORKAREA, 0, &mut rect as *mut _ as *mut _, 0)
    };
    if ok == 0 || scale <= 0.0 {
        return (1280.0, 860.0);
    }
    let avail_w = (rect.right - rect.left) as f64 / scale;
    let avail_h = (rect.bottom - rect.top) as f64 / scale;
    (
        1280.0_f64.min((avail_w - 8.0).max(900.0)),
        // 48 = 标题栏 + 窗口边框 + 底部留白；保证外框完整落在工作区内。
        860.0_f64.min((avail_h - 56.0).max(640.0)),
    )
}

#[cfg(not(windows))]
pub(crate) fn capped_browser_inner_size(_app: &AppHandle) -> (f64, f64) {
    (1280.0, 860.0)
}


/// 为一个 URL 建内容 webview 并挂到窗口上。返回 webview label。
///
/// 注意:必须在**非主线程**调用(`add_child` 内部 `run_on_main_thread` 阻塞等待,
/// 主线程直接调会自锁,见模块头「建窗时序铁律」)。
fn add_tab_webview(
    window: &tauri::Window,
    app: &AppHandle,
    id: u64,
    url: &Url,
) -> Result<(), IpcError> {
    let size = window
        .inner_size()
        .map_err(|e| IpcError::internal(format!("取窗口尺寸失败: {e}")))?;
    // 尺寸必须可观测:add_child 用显式尺寸建子 webview,若窗口尚未完成布局拿到 0×0,
    // 页面会「加载成功但看不见」—— 这是最容易被误判成"渲染不出来"的成因。
    log::info!(
        "[embedded-browser] 建标签 {} 尺寸 {}x{}",
        id,
        size.width,
        size.height
    );
    // 内容 webview 随窗口缩放(auto_resize);降级路不需要(webview 即窗口)。
    let builder = build_tab_builder(app, tab_label(id), id, url.clone()).auto_resize();
    spawn_tab_webview(window, builder, size)?;
    // `add_child` 建出来的子 webview **不会**自动加载 Builder 里给的 URL —— 实测
    // `on_page_load` 一次都不触发、页面全灰(窗口开着但什么都没有)。这里显式导航一次;
    // 它同时也是种子注入的触发点(注入要等 CoreWebView2 就绪,即首次 page load)。
    if let Some(wv) = app.get_webview(&tab_label(id)) {
        if let Err(e) = wv.navigate(url.clone()) {
            log::warn!("[embedded-browser] 标签 {} 首次导航失败: {}", id, e);
        }
    }
    // 建窗那一刻 `inner_size()` 是**请求值**,系统随后可能按屏幕/DPI 收窄窗口,
    // 子 webview 就比窗口大出一圈(实测 1600x1055 vs 窗口 1294x882),内容被裁且
    // `auto_resize` 未收到 Resized 事件时不会自愈。延迟一拍按实际尺寸再校正。
    {
        let app_late = app.clone();
        let win_late = window.clone();
        let label_late = tab_label(id);
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(700));
            if let (Ok(sz), Some(wv)) = (win_late.inner_size(), app_late.get_webview(&label_late)) {
                let _ = wv.set_size(sz);
            }
        });
    }
    // `add_child` 的失败会被 runtime 吞掉(见 [`BROWSER_PROFILE_DIR`] 注释),只能靠
    // page load 是否真来判定「webview 建出来了」。
    spawn_page_load_watchdog(app.clone(), id, url.to_string());
    Ok(())
}

/// 用户主动「弹出窗口」入口：2026-12-20 铁律起永久禁用。
/// 独立浏览器窗口会绕开右侧工作区停靠标签栏，任何情况下都不得再创建；
/// 旧前端调用只返回明确拒绝，网页一律留在右侧工作区标签内。
pub async fn open_popout_window(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Result<(), IpcError> {
    let _ = (&app, &url, &title);
    Err(IpcError::permission(
        "独立浏览器窗口已永久禁用，请在右侧工作区继续使用".to_string(),
    ))
}

/// 把地址作为**新标签**打开(商店账号等其他模块复用这条建标签路径)。
///
/// 返回 `(标签 id, 该标签内容 webview 的 label)`:标签一律建在右侧工作区 dock。
/// 2026-12-17 起不再建独立窗;label 为 dock 标签的 webview label。
///
/// **必须在工作线程(async task)上调用** —— `add_child` 会阻塞等待主线程执行,
/// 主线程直接调会自锁(见模块头「建窗时序铁律」)。
pub(crate) async fn open_tab_for_url(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Option<(u64, String)> {
    if !is_browsable_url(&url) {
        return None;
    }
    // 2026-12-17 产品规则:一律在右侧工作区开标签,不再建独立窗。
    // 店铺账号/签到等调用方只要 (id, label),由 dock 提供同一契约。
    crate::embedded_browser_dock::new_tab_labelled(&app, url, title)
}

/// 后台保活用:新建不激活、不占标签位的后台标签(店铺账号自动登录/续期)。
pub(crate) async fn open_background_tab_for_url(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Option<(u64, String)> {
    if !is_browsable_url(&url) {
        return None;
    }
    crate::embedded_browser_dock::new_background_tab_labelled_async(app, url, title).await
}

/// 把某个已存在的标签切到前台(批量开完标签后回到第一个)。
pub(crate) async fn activate_tab(app: AppHandle, id: u64) {
    // 浏览器统一在右侧工作区，标签切换走 dock。
    if let Err(e) = crate::embedded_browser_dock::switch_tab(&app, id) {
        log::warn!("[embedded-browser] 切换停靠标签 {id} 失败: {e}");
    }
}

// ==================== 哨兵动作处理 ====================

/// 处理工具条动作。跑在工作线程上(可安全调用 `add_child`/`hide`/`show`)。
///
/// 2026-11-30:`pub(crate)` 开放给 `embedded_browser_agent`(AI 执行面的标签动作
/// 复用同一条状态机,不另写一份 hide/show/reserve 逻辑)。
pub(crate) async fn handle_sentinel(app: AppHandle, action: SentinelAction) {
    let Some(window) = app.get_window(BROWSER_WINDOW_LABEL) else {
        // 停靠形态(2026-12-05):浏览器是 main 窗右侧的子 webview,没有独立窗。
        // 旧实现在这里直接 return —— dock 用户点胶囊/「我已完成」/「同意执行」
        // 全部石沉大海,而 AI 侧一直等状态变。交收权/确认只改 Rust 状态、
        // 再用 push_badge 推回同一活动页,与独立窗完全同一套语义。
        if crate::embedded_browser_dock::has_tabs(&app) {
            match action {
                SentinelAction::AgentControl { to_user, done } => {
                    crate::embedded_browser_agent::apply_user_control(to_user, done);
                    crate::embedded_browser_agent::push_badge(&app);
                }
                SentinelAction::AgentConfirm { ok, remember } => {
                    if crate::embedded_browser_agent::apply_user_confirm(ok, remember) {
                        crate::embedded_browser_agent::push_badge(&app);
                    }
                }
                // 2026-12-22 第 241 批:停靠形态签到页发起网页登录。旧实现在此
                // 被 `_ => {}` 吞掉 ⇒ 停靠后嵌入模式登录入口失效;现改走 dock 标签
                // 并在 Rust 侧直投,回跳摘要不含凭据。
                SentinelAction::WbCheckinLogin { group } => {
                    let trusted_origin = crate::embedded_browser_dock::active_webview(&app)
                        .and_then(|wv| wv.url().ok())
                        .filter(is_trusted_checkin_origin);
                    let Some(origin) = trusted_origin else {
                        log::warn!(
                            "[embedded-browser] 拒绝非签到页发起的 wb-checkin-login(停靠形态)"
                        );
                        return;
                    };
                    if WB_LOGIN_POLLING.swap(true, Ordering::SeqCst) {
                        return;
                    }
                    let return_base = sanitize_return_base(Some(&origin));
                    let Some((login_tab, _)) = crate::embedded_browser_dock::new_tab_labelled(
                        &app,
                        WB_WEB_LOGIN_URL.to_string(),
                        Some("WorkBuddy 网页登录".to_string()),
                    ) else {
                        WB_LOGIN_POLLING.store(false, Ordering::SeqCst);
                        return;
                    };
                    // 新标签已激活,直接进看护;成功/部分成功均带摘要回跳签到页。
                    // 看护内部 await 整个登录过程,放独立任务避免阻塞当前哨兵派发。
                    let app_watch = app.clone();
                    tauri::async_runtime::spawn(async move {
                        run_wb_checkin_login_watch(
                            app_watch,
                            Some(login_tab),
                            return_base,
                            group,
                        )
                        .await;
                    });
                }
                _ => {}
            }
        }
        return;
    };
    let active_wv = || -> Option<tauri::webview::Webview> {
        let (id, degraded) = app.state::<BrowserManager>().with(|s| (s.active, s.degraded));
        if degraded {
            // 降级:窗口 label == webview label
            return app.get_webview(BROWSER_WINDOW_LABEL);
        }
        let id = id?;
        app.get_webview(&tab_label(id))
    };

    match action {
        SentinelAction::Navigate(u) => {
            if is_browsable_url(&u) {
                if let Some(wv) = active_wv() {
                    if let Ok(parsed) = u.parse::<Url>() {
                        let _ = wv.navigate(parsed.clone());
                        let active = app.state::<BrowserManager>().with(|s| s.active);
                        app.state::<BrowserManager>().with(|s| {
                            if let Some(t) = active.and_then(|id| s.tabs.iter_mut().find(|t| t.id == id)) {
                                t.url = parsed.to_string();
                            }
                        });
                    }
                }
            }
        }
        SentinelAction::Back => {
            if let Some(wv) = active_wv() {
                let _ = wv.eval("history.back();");
            }
        }
        SentinelAction::Forward => {
            if let Some(wv) = active_wv() {
                let _ = wv.eval("history.forward();");
            }
        }
        SentinelAction::Reload => {
            if let Some(wv) = active_wv() {
                let _ = wv.reload();
            }
        }
        SentinelAction::Stop => {
            if let Some(wv) = active_wv() {
                let _ = wv.eval("window.stop();");
            }
        }
        SentinelAction::Home => {
            if let Some(wv) = active_wv() {
                if let Ok(parsed) = HOME_URL.parse::<Url>() {
                    let _ = wv.navigate(parsed);
                }
            }
        }
        SentinelAction::Devtools => {
            #[cfg(feature = "devtools")]
            if let Some(wv) = active_wv() {
                wv.open_devtools();
            }
        }
        SentinelAction::Pick(on) => {
            if let Some(wv) = active_wv() {
                let js = format!("if(__ihuiPick){{__ihuiPick({});}}", on);
                let _ = wv.eval(js);
            }
        }
        SentinelAction::Picked(payload) => {
            // 点选结果:转发给宿主应用(main 窗口,有 IPC)
            let decoded = percent_decode(&payload);
            let _ = app.emit_to("main", "embedded-browser://element-picked", decoded);
        }
        SentinelAction::AgentControl { to_user, done } => {
            // 交收权(2026-12-03):胶囊/提示条点击 → 改归属,并把新状态推回工具条。
            // `done` 必须传下去:用户点「我已完成」要回 idle(待命),不是 operating ——
            // 用户刚干完、AI 还没动,显示"AI 操作中"是假状态。
            crate::embedded_browser_agent::apply_user_control(to_user, done);
            crate::embedded_browser_agent::push_badge(&app);
        }
        SentinelAction::AgentConfirm { ok, remember } => {
            // 页内确认(2026-12-05):只改"这一次同意/拒绝",不碰操作权;
            // 同意后的凭据由 agent 模块按动作+目标+120 秒消费。
            if crate::embedded_browser_agent::apply_user_confirm(ok, remember) {
                crate::embedded_browser_agent::push_badge(&app);
            }
        }
        SentinelAction::WbCheckinLogin { group } => {
            // 签到页(内容页无 IPC)请求「浏览器登录 WorkBuddy」(2026-10-17 立):
            // 建登录页标签 + 起看护轮询,结果经 #wb_import= 导航回签到页
            // (见 run_wb_checkin_login_watch)。防重入:进行中再触发直接忽略。
            // F-100:发起页必须是可信签到页;否则整条动作直接丢弃(不建窗、不轮询)。
            let trusted_origin = active_wv()
                .and_then(|wv| wv.url().ok())
                .filter(is_trusted_checkin_origin);
            if trusted_origin.is_none() {
                log::warn!(
                    "[embedded-browser] 拒绝非签到页发起的 wb-checkin-login(防 Cookie 外泄)"
                );
                return;
            }
            if WB_LOGIN_POLLING.swap(true, Ordering::SeqCst) {
                return;
            }
            let Ok(login_url) = WB_WEB_LOGIN_URL.parse::<Url>() else {
                WB_LOGIN_POLLING.store(false, Ordering::SeqCst);
                return;
            };
            // 回跳地址 = 可信签到页当前 URL 去 fragment;F-100 再经域名白名单
            // (https + aizhs.top 及其子域)裁决,不在白名单一律退常量 —— 不用
            // 发起页原始串兜底,否则一个被劫持/伪造的页面能把 Cookie 带回任意站点。
            let return_base = sanitize_return_base(trusted_origin.as_ref());
            // 降级窗(单 webview)没有"新标签"可开:当前页直接导航去登录页 ——
            // 签到页会被顶掉,但登录完成后看护会把这一页导航回带 #wb_import=
            // 的签到页自然恢复。标签满时同走此退化路。
            let login_tab: Option<u64> = if app.state::<BrowserManager>().with(|s| s.degraded) {
                if let Some(wv) = active_wv() {
                    let _ = wv.navigate(login_url.clone());
                }
                None
            } else {
                // F-124:判限 + 取号 + 入列在同一次加锁里完成(见 `Session::reserve_tab`),
                // 并发 `new-tab` / `wb-checkin-login` 不会各自读到 11 而超限。
                match app
                    .state::<BrowserManager>()
                    .with(|s| s.reserve_tab(login_url.to_string(), login_url.to_string()))
                {
                    // 标签满:退化为当前页导航(与降级路同一语义)。
                    None => {
                        if let Some(wv) = active_wv() {
                            let _ = wv.navigate(login_url.clone());
                        }
                        None
                    }
                    Some(id) => {
                        if let Err(e) = add_tab_webview(&window, &app, id, &login_url) {
                            log::warn!("[embedded-browser] wb-checkin-login 建登录标签失败: {e}");
                            app.state::<BrowserManager>().with(|s| s.release_tab(id));
                            WB_LOGIN_POLLING.store(false, Ordering::SeqCst);
                            return;
                        }
                        let prev = app.state::<BrowserManager>().with(|s| s.activate_tab(id));
                        if let Some(prev_id) = prev {
                            if let Some(wv) = app.get_webview(&tab_label(prev_id)) {
                                let _ = wv.hide();
                            }
                        }
                        refresh_active_bar(&app);
                        Some(id)
                    }
                }
            };
            run_wb_checkin_login_watch(app, login_tab, return_base, group).await;
        }
        SentinelAction::NewTab(u) => {
            // 降级模式(单 webview 窗)无多标签可言:把"新建标签"退化为"当前页导航"。
            let degraded = app.state::<BrowserManager>().with(|s| s.degraded);
            if degraded {
                let target = match u {
                    Some(u) if is_browsable_url(&u) => u,
                    _ => HOME_URL.to_string(),
                };
                if let Some(wv) = active_wv() {
                    if let Ok(parsed) = target.parse::<Url>() {
                        let _ = wv.navigate(parsed);
                    }
                }
                return;
            }
            let target = match u {
                Some(u) if is_browsable_url(&u) => u,
                _ => HOME_URL.to_string(),
            };
            let Ok(parsed) = target.parse::<Url>() else {
                return;
            };
            // F-124:判限 + 取号 + 入列一次做完,不再"先读 len 再加一"。
            let Some(id) = app
                .state::<BrowserManager>()
                .with(|s| s.reserve_tab(parsed.to_string(), parsed.to_string()))
            else {
                return;
            };
            if add_tab_webview(&window, &app, id, &parsed).is_err() {
                app.state::<BrowserManager>().with(|s| s.release_tab(id));
                return;
            }
            // 隐藏当前,激活新标签
            let prev = app.state::<BrowserManager>().with(|s| s.activate_tab(id));
            if let Some(prev_id) = prev {
                if let Some(wv) = app.get_webview(&tab_label(prev_id)) {
                    let _ = wv.hide();
                }
            }
            refresh_active_bar(&app);
        }
        SentinelAction::CloseTab(i) => {
            // 商店后台标签:销毁 webview 之前先续期 + 回写种子(否则那一次登录票来不及转持久)
            crate::store_browser::flush_store_tab_before_close(&app, i);
            // 降级模式:没有真标签可关,当"关窗"处理。
            let degraded = app.state::<BrowserManager>().with(|s| s.degraded);
            if degraded {
                let _ = window.close();
                app.state::<BrowserManager>().with(|s| {
                    *s = Session::default();
                });
                crate::embedded_browser_agent::clear_standalone_emulation();
                return;
            }
            let (remaining, new_active) = app.state::<BrowserManager>().with(|s| {
                s.tabs.retain(|t| t.id != i);
                if s.active == Some(i) {
                    s.active = s.tabs.last().map(|t| t.id);
                }
                (s.tabs.len(), s.active)
            });
            if let Some(wv) = app.get_webview(&tab_label(i)) {
                let _ = wv.close();
            }
            crate::embedded_browser_agent::forget_standalone_emulation(&tab_label(i));
            if remaining == 0 {
                let _ = window.close();
                app.state::<BrowserManager>().with(|s| {
                    *s = Session::default();
                });
                crate::embedded_browser_agent::clear_standalone_emulation();
                return;
            }
            if let Some(id) = new_active {
                if let Some(wv) = app.get_webview(&tab_label(id)) {
                    let _ = wv.show();
                    let _ = wv.set_focus();
                }
                refresh_active_bar(&app);
            }
        }
        SentinelAction::Switch(i) => {
            // 降级模式:只有一个 webview,切换无意义(工具条也已不显示标签栏)。
            let degraded = app.state::<BrowserManager>().with(|s| s.degraded);
            if degraded {
                return;
            }
            let prev = app.state::<BrowserManager>().with(|s| {
                if !s.tabs.iter().any(|t| t.id == i) {
                    return None;
                }
                let prev = s.active;
                s.active = Some(i);
                Some(prev)
            });
            let Some(prev) = prev else { return };
            if let Some(pid) = prev {
                if pid != i {
                    if let Some(wv) = app.get_webview(&tab_label(pid)) {
                        let _ = wv.hide();
                    }
                }
            }
            if let Some(wv) = app.get_webview(&tab_label(i)) {
                let _ = wv.show();
                let _ = wv.set_focus();
            }
            refresh_active_bar(&app);
        }
        SentinelAction::Pip(on) => {
            set_browser_pip(&app, &window, on);
        }
        SentinelAction::CloseWindow => {
            let _ = window.close();
            app.state::<BrowserManager>().with(|s| {
                *s = Session::default();
            });
            crate::embedded_browser_agent::clear_standalone_emulation();
        }
    }
}

/// `wb-checkin-login` 哨兵的登录看护(2026-10-17)。
///
/// 为什么轮询在 Rust 而不是前端:签到页跑在内嵌浏览器内容 webview 里,
/// **没有 IPC**(见模块头「安全边界」)—— 既调不了 probe 命令,也收不到事件。
/// 「浏览器登录 WorkBuddy」这条流程只能在 Rust 侧闭环:轮询共享 cookie jar 的
/// 登录态;ok 后把**登录标签**导航回签到页,URL fragment 充当结果通道
/// (`#wb_import=<percent-encoded JSON>`;fragment 不发往服务端,纯页面内消费),
/// 页面解析后入库并清 hash。超时静默放弃:不打断可能正在登录的用户,签到页
/// 自己的时钟(6.5 分钟)负责复位按钮态。
///
/// `return_base` = 发起页地址(登录前活动 webview 的当前 URL 去 fragment)。
/// **为什么不能硬编码 `https://aizhs.top/checkin`**(2026-10-18 修):内嵌浏览器
/// 里打开的不一定是线上签到页 —— 桌面端本地打包页(`tauri://localhost/...`)、
/// 测试环境地址都在同一窗口里跑;硬编码会把本地会话的登录结果导航去线上,
/// 用户看到的是「登录成功却跳到了另一个站点」= 没跳回我们程序。回跳地址
/// 一律跟随发起页,拿不到才退常量兜底。
///
/// 2026-12-22 第 241 批(F-060 收口):改为在 Rust 侧直接调
/// `checkin_workbuddy_web_import` 入库(签名同 `group`),回跳 fragment 只带
/// 导入摘要 `{imported,failed,cookie_checkin_ok}`,**整串 Cookie 不再进 URL**。
async fn run_wb_checkin_login_watch(
    app: AppHandle,
    login_tab: Option<u64>,
    return_base: String,
    group: Option<String>,
) {
    /// 轮询节奏(与主窗口流程的 2.5s 前端轮询同拍)。
    const INTERVAL: Duration = Duration::from_millis(2500);
    /// 总超时:登录超过 6 分钟按放弃处理(登录页留在原地,用户可继续用浏览器)。
    const TIMEOUT: Duration = Duration::from_secs(360);
    let started = Instant::now();
    loop {
        tokio::time::sleep(INTERVAL).await;
        if started.elapsed() >= TIMEOUT {
            WB_LOGIN_POLLING.store(false, Ordering::SeqCst);
            return;
        }
        let result = match checkin_workbuddy_web_import(app.clone(), group.clone()).await {
            Ok(r) => r,
            Err(_) => continue, // IPC 层错误视为瞬态,下一轮再试
        };
        match result {
            WbWebImportResult::Ok {
                imported,
                failed,
                cookie_checkin_ok,
                ..
            } => {
                WB_LOGIN_POLLING.store(false, Ordering::SeqCst);
                // 只回导入摘要(无 cookie/jwt);签到页两条路共用同一套结果展示。
                let payload = serde_json::json!({
                    "imported": imported,
                    "failed": failed,
                    "cookie_checkin_ok": cookie_checkin_ok,
                });
                let Ok(parsed) = Url::parse(&format!(
                    "{}#wb_import={}",
                    return_base,
                    percent_encode(&payload.to_string())
                )) else {
                    return;
                };
                // 登录标签没了(用户关了它):退回活动标签;降级窗登录页就占着
                // 窗体 webview,`get_webview(BROWSER_WINDOW_LABEL)` 直接命中。
                // 2026-12-22 第 241 批:停靠标的 label 前缀与旧独立窗不同,先查 dock label;
                // 命中后切回该标签再导航,用户直接看到回跳后的签到页结果。
                let wv = match login_tab {
                    Some(id) => {
                        let dock_label = crate::embedded_browser_dock::webview_label(id);
                        app.get_webview(&dock_label)
                            .or_else(|| app.get_webview(&tab_label(id)))
                            .or_else(|| active_webview(&app))
                    }
                    None => app
                        .get_webview(BROWSER_WINDOW_LABEL)
                        .or_else(|| active_webview(&app)),
                };
                if let Some(wv) = wv {
                    if let Some(id) = login_tab {
                        let _ = crate::embedded_browser_dock::switch_tab(&app, id);
                    }
                    let _ = wv.navigate(parsed);
                }
                return;
            }
            // 窗口被整个关掉:签到页同样没了,本轮流程结束
            WbWebImportResult::NoWindow => {
                WB_LOGIN_POLLING.store(false, Ordering::SeqCst);
                return;
            }
            // 未登录/暂态错误:继续等
            _ => {}
        }
    }
}

/// 最小 percent-decode(`%XX` + `+`),用于解点选负载。
fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'%' if i + 2 < bytes.len() => {
                let h = (bytes[i + 1] as char).to_digit(16);
                let l = (bytes[i + 2] as char).to_digit(16);
                if let (Some(h), Some(l)) = (h, l) {
                    out.push((h * 16 + l) as u8);
                    i += 3;
                } else {
                    out.push(bytes[i]);
                    i += 1;
                }
            }
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            b => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// 最小 percent-encode(非 unreserved 字节全编码),用于 `#wb_import=` 负载
/// (2026-10-17)。为什么从紧编码:负载是 JSON(cookie 串含 `;`/空格,昵称可含
/// CJK/引号),fragment 里 `#` 会提前截断、`%` 会被误当转义,全量编码最不易
/// 踩坑;接收端(签到页)用 `decodeURIComponent` 一把解回。
fn percent_encode(s: &str) -> String {
    const HEX: &[u8; 16] = b"0123456789ABCDEF";
    let mut out = String::with_capacity(s.len() * 3);
    for &b in s.as_bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'.' | b'_' | b'~') {
            out.push(b as char);
        } else {
            out.push('%');
            out.push(HEX[(b >> 4) as usize] as char);
            out.push(HEX[(b & 0x0F) as usize] as char);
        }
    }
    out
}

// ==================== Tauri 命令 ====================

/// 打开(或复用)内嵌浏览器窗口。
#[tauri::command]
pub async fn embedded_browser_open(
    app: AppHandle,
    url: String,
    title: Option<String>,
) -> Result<(), IpcError> {
    if !is_browsable_url(&url) {
        return Err(IpcError::permission(
            "内嵌浏览器只支持 http/https 地址".to_string(),
        ));
    }
    // 一律在右侧工作区开标签，绝不创建独立窗口。
    let tab = crate::embedded_browser_dock::new_tab_labelled(&app, url, title)
        .ok_or_else(|| IpcError::internal("在右侧工作区开浏览器标签失败".to_string()))?;
    if let Ok(mut g) = SSO_DOCK_TAB.lock() {
        *g = Some(tab.0);
    }
    Ok(())
}

/// 关闭(并销毁)内嵌浏览器窗口及其全部标签页。
#[tauri::command]
pub async fn embedded_browser_close(app: AppHandle) -> Result<(), IpcError> {
    // SSO 场景：只关 SSO 登录标签，不误伤工作区里用户自己的其它标签。
    let sso_id = SSO_DOCK_TAB.lock().ok().and_then(|g| *g);
    if let Some(id) = sso_id {
        let _ = crate::embedded_browser_dock::close_tab(&app, id);
        if let Ok(mut g) = SSO_DOCK_TAB.lock() {
            *g = None;
        }
    }
    Ok(())
}

/// 查询内嵌浏览器窗口状态(窗口在不在、当前地址、标签列表)。
#[tauri::command]
pub fn embedded_browser_state(app: AppHandle) -> BrowserStateDto {
    // 2026-12-17:浏览器状态以右侧工作区 dock 为准（旧独立窗不再存在）。
    let v = crate::embedded_browser_dock::state_json(&app);
    let open = v.get("open").and_then(|x| x.as_bool()).unwrap_or(false);
    let url = v.get("url").and_then(|x| x.as_str()).map(|s| s.to_string());
    let active = v.get("active").and_then(|x| x.as_u64());
    let tabs = v
        .get("tabs")
        .and_then(|x| x.as_array())
        .map(|arr| {
            arr.iter()
                .map(|t| TabInfo {
                    id: t.get("id").and_then(|x| x.as_u64()).unwrap_or(0),
                    url: t.get("url").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                    title: t.get("title").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                })
                .collect()
        })
        .unwrap_or_default();
    BrowserStateDto {
        open,
        url,
        tabs,
        active,
        degraded: false,
        pip: false,
    }
}

/// 进入/退出内嵌浏览器画中画小窗(enable 缺省 = 切换)。
#[tauri::command]
pub fn embedded_browser_pip(
    app: AppHandle,
    _enable: Option<bool>,
) -> Result<BrowserStateDto, IpcError> {
    // 浏览器统一在右侧工作区，独立窗画中画能力已不适用；保留命令仅为前端调用兼容。
    Ok(embedded_browser_state(app))
}

/// 新建标签页(可指定 URL;不合法则去主页)。
#[tauri::command]
pub async fn embedded_browser_new_tab(app: AppHandle, url: Option<String>) -> Result<(), IpcError> {
    // 浏览器统一在右侧工作区，新建标签直接用 dock 的新标签能力。
    crate::embedded_browser_dock::new_tab(&app, url.filter(|u| is_browsable_url(u)))
        .map(|_| ())
        .map_err(IpcError::internal)
}

/// 打开当前标签页的开发者工具。
#[tauri::command]
pub async fn embedded_browser_devtools(app: AppHandle) -> Result<(), IpcError> {
    handle_sentinel(app, SentinelAction::Devtools).await;
    Ok(())
}

// ==================== 单测(纯判据区) ====================

#[cfg(test)]
mod tests {
    use super::*;

    fn u(s: &str) -> Url {
        Url::parse(s).unwrap()
    }

    #[test]
    fn extension_profile_args_drop_disable_extensions_only() {
        let base = browser_args();
        assert!(base.contains("--disable-extensions"));
        let ext = browser_args_with_extensions();
        assert!(!ext.contains("--disable-extensions"));
        assert!(ext.contains("--disable-domain-reliability"));
        assert!(ext.contains("--disable-default-apps"));
    }

    #[test]
    fn browsable_url_allowlist() {
        assert!(is_browsable_url("https://www.workbuddy.cn/login/"));
        assert!(is_browsable_url("http://example.com"));
        assert!(is_browsable_url("  https://a.b  "));
    }

    #[test]
    fn browsable_url_denies_internal_schemes() {
        for bad in [
            "file:///C:/secret.txt",
            "tauri://localhost",
            "javascript:alert(1)",
            "data:text/html,<h1>x</h1>",
            "",
            "   ",
            "ftp://a.b",
            "www.workbuddy.cn",
        ] {
            assert!(!is_browsable_url(bad), "不该放行: {bad}");
        }
    }

    #[test]
    fn sentinel_parses_actions() {
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/back")),
            Some(SentinelAction::Back)
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/forward")),
            Some(SentinelAction::Forward)
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/switch?i=7")),
            Some(SentinelAction::Switch(7))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/close-tab?i=3")),
            Some(SentinelAction::CloseTab(3))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/pick?on=1")),
            Some(SentinelAction::Pick(true))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/pick?on=0")),
            Some(SentinelAction::Pick(false))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/navigate?u=https%3A%2F%2Fa.b%2F")),
            Some(SentinelAction::Navigate("https://a.b/".to_string()))
        );
        // new-tab 无 url / about:blank ⇒ None
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/new-tab")),
            Some(SentinelAction::NewTab(None))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/new-tab?u=about%3Ablank")),
            Some(SentinelAction::NewTab(None))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/new-tab?u=https%3A%2F%2Fx.y")),
            Some(SentinelAction::NewTab(Some("https://x.y".to_string())))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/close-window")),
            Some(SentinelAction::CloseWindow)
        );
        // 2026-10-17:签到页借哨兵发起「浏览器登录 WorkBuddy」
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/wb-checkin-login")),
            Some(SentinelAction::WbCheckinLogin { group: None })
        );
        // 2026-12-22 第 241 批:分组随哨兵带入 Rust 直投
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/wb-checkin-login?group=team-a")),
            Some(SentinelAction::WbCheckinLogin {
                group: Some("team-a".to_string())
            })
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/wb-checkin-login?group=%20%20")),
            Some(SentinelAction::WbCheckinLogin { group: None })
        );
        // 2026-11-25:画中画小窗(无 on = 切换)
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/pip")),
            Some(SentinelAction::Pip(None))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/pip?on=1")),
            Some(SentinelAction::Pip(Some(true)))
        );
        assert_eq!(
            parse_sentinel(&u("https://browser.ihui.invalid/pip?on=0")),
            Some(SentinelAction::Pip(Some(false)))
        );
    }

    #[test]
    fn sentinel_ignores_other_hosts_and_unknown() {
        assert_eq!(parse_sentinel(&u("https://aizhs.top/back")), None);
        assert_eq!(parse_sentinel(&u("https://browser.ihui.invalid/nope")), None);
        assert_eq!(parse_sentinel(&u("https://example.com/")), None);
    }

    #[test]
    fn wb_checkin_login_only_from_trusted_checkin_origin() {
        // 正证:线上签到页(含 www / fast 子域与子路径)允许发起
        assert!(is_trusted_checkin_origin(&u("https://aizhs.top/checkin")));
        assert!(is_trusted_checkin_origin(&u("https://aizhs.top/checkin/step2")));
        assert!(is_trusted_checkin_origin(&u("https://www.aizhs.top/checkin")));
        assert!(is_trusted_checkin_origin(&u("https://fast.aizhs.top:8443/checkin")));
        // 反证:任意第三方页/伪造 host/http/相邻路径都不得成为回跳目标(F-100)
        assert!(!is_trusted_checkin_origin(&u("https://evil.example/checkin")));
        assert!(!is_trusted_checkin_origin(&u("https://aizhs.top.evil.example/checkin")));
        assert!(!is_trusted_checkin_origin(&u("http://aizhs.top/checkin")));
        assert!(!is_trusted_checkin_origin(&u("https://aizhs.top/checkin-evil")));
        assert!(!is_trusted_checkin_origin(&u("https://aizhs.top/")));
    }

    #[test]
    fn sentinel_token_rejects_forged_wb_checkin_login() {
        // F-100:没有令牌 / 令牌不符的 wb-checkin-login 一律不派发。
        let token = "0123456789abcdef0123456789abcdef";
        assert!(!sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/wb-checkin-login"),
            &SentinelAction::WbCheckinLogin { group: None },
            token
        ));
        assert!(!sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/wb-checkin-login?t=deadbeef"),
            &SentinelAction::WbCheckinLogin { group: None },
            token
        ));
        // 正证:带上本 webview 令牌的合法哨兵
        assert!(sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/wb-checkin-login?t=0123456789abcdef0123456789abcdef"),
            &SentinelAction::WbCheckinLogin { group: None },
            token
        ));
        // 其它哨兵不需要令牌(伪造至多触发导航,拿不到凭据)
        assert!(sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/back"),
            &SentinelAction::Back,
            token
        ));
    }

    #[test]
    fn f107_picked_requires_webview_token() {
        // F-107:只有携带「本 webview」令牌的点选上报才允许派发。
        let token = "0123456789abcdef0123456789abcdef";
        let picked = || SentinelAction::Picked("{}".to_string());
        // 正证:有效令牌
        assert!(sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/picked?d=%7B%7D&t=0123456789abcdef0123456789abcdef"),
            &picked(),
            token
        ));
        // 反证:缺失令牌(任意页面直接 location.href 伪造)
        assert!(!sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/picked?d=%7B%7D"),
            &picked(),
            token
        ));
        // 反证:错误令牌
        assert!(!sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/picked?d=%7B%7D&t=deadbeef"),
            &picked(),
            token
        ));
        // 反证:空令牌
        assert!(!sentinel_dispatch_allowed(
            &u("https://browser.ihui.invalid/picked?d=%7B%7D&t="),
            &picked(),
            ""
        ));
    }

    #[test]
    fn f107_pick_js_embeds_token_and_requires_trusted_click() {
        let token = "0123456789abcdef0123456789abcdef";
        let js = pick_js_with_token(&token);
        assert!(js.contains(token));
        assert!(!js.contains(SENTINEL_TOKEN_PLACEHOLDER));
        // 合成事件不算点选(否则页面脚本可自行触发"上报")
        assert!(js.contains("isTrusted"));
    }

    #[test]
    fn return_base_falls_back_for_untrusted_hosts() {
        // F-100:非白名单(第三方/http/相似后缀)一律常量兜底
        assert_eq!(sanitize_return_base(None), WB_CHECKIN_RETURN_FALLBACK);
        for bad in [
            "https://evil.example/checkin",
            "http://aizhs.top/checkin",
            "https://aizhs.top.evil.example/checkin",
            "https://evil-aizhs.top/checkin",
        ] {
            assert_eq!(
                sanitize_return_base(Some(&u(bad))),
                WB_CHECKIN_RETURN_FALLBACK,
                "不该放行: {bad}"
            );
        }
        // 正证:线上签到页(含子域)通过,并去掉 fragment
        assert_eq!(
            sanitize_return_base(Some(&u("https://aizhs.top/checkin#wb_import=x"))),
            "https://aizhs.top/checkin"
        );
        assert_eq!(
            sanitize_return_base(Some(&u("https://www.aizhs.top/checkin?b=1"))),
            "https://www.aizhs.top/checkin?b=1"
        );
    }

    #[test]
    fn sentinel_token_is_random_and_injected_into_bar_js() {
        let a = new_sentinel_token();
        let b = new_sentinel_token();
        assert_eq!(a.len(), 32);
        assert!(a.chars().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(a, b);
        let js = bar_js_with_token(&a);
        assert!(js.contains(&a));
        assert!(!js.contains(SENTINEL_TOKEN_PLACEHOLDER));
    }

    #[test]
    fn percent_decode_handles_utf8() {
        // "元素" 的 UTF-8 percent 编码
        assert_eq!(percent_decode("%E5%85%83%E7%B4%A0"), "元素");
        assert_eq!(percent_decode("a+b"), "a b");
        assert_eq!(percent_decode("plain"), "plain");
        assert_eq!(percent_decode("%ZZ"), "%ZZ");
    }

    #[test]
    fn percent_encode_roundtrip_with_decode() {
        // #wb_import= 负载往返:JSON 里的关键字符(`#` 截断 / `%` 转义歧义 /
        // `+` 被解码成空格的歧义 / CJK)全部编码,且能被 percent_decode 解回。
        // 编码器把 `+` 也编码 ⇒ 解码端"裸 + → 空格"的规则不会误伤负载。
        let raw = r#"{"cookie":"a=b; c+d","accounts":[{"uid":"u1","nickname":"李总#1%"}]}"#;
        let enc = percent_encode(raw);
        assert!(!enc.contains('#'));
        assert!(!enc.contains('+'));
        assert_eq!(percent_decode(&enc), raw);
    }

    #[test]
    fn bar_js_is_cssom_only_and_zero_ipc() {
        // 零 IPC:不得出现任何 Tauri invoke 面(第三方站点 CSP 不放行 ipc.localhost)
        for forbidden in ["__TAURI", "invoke(", "ipc.localhost", "__TAURI_INTERNALS__"] {
            assert!(!BAR_JS.contains(forbidden), "注入脚本不该依赖 IPC: {forbidden}");
            assert!(!PICK_JS.contains(forbidden), "点选脚本不该依赖 IPC: {forbidden}");
        }
        // 只用 CSSOM:不得出现 <style> 元素或 style="..." 属性写法
        assert!(!BAR_JS.contains("createElement('style')"));
        assert!(!BAR_JS.contains("style=\""));
        assert!(BAR_JS.contains("setProperty"));
        // 关键控件与动作在册(动作全部经 __ihuiNav 哨兵导航发出;真正的
        // history.back/forward、window.stop 在 Rust 侧对活动 webview eval,不在本脚本)
        for needle in [
            "__ihui_browser_bar",
            "__ihuiBarRender",
            "__ihuiNav",
            "data-tauri-drag-region",
            "'back'",
            "'forward'",
            "'reload'",
            "'stop'",
            "'home'",
            "'navigate'",
            "'close-tab'",
            "'switch'",
            "'new-tab'",
            "'devtools'",
            "'pick'",
            "'close-window'",
        ] {
            assert!(BAR_JS.contains(needle), "工具条脚本缺: {needle}");
        }
        assert!(PICK_JS.contains("__ihuiPick"));
        assert!(PICK_JS.contains("picked"));
        assert!(PICK_JS.contains("crosshair"));
    }

    #[test]
    fn bar_js_injects_overlay_harmony_font_face() {
        assert!(BAR_OVERLAY_FONT_WOFF2.starts_with(b"wOF2"));
        assert!(
            BAR_OVERLAY_FONT_WOFF2.len() > 900_000,
            "工具条注入字体须为完整 GB2312 字库，动态标签页标题不能回退系统字体"
        );
        for js in [bar_js_with_token("a"), bar_js_agent_only("a")] {
            assert!(js.contains("new FontFace('HarmonyOS Sans SC UI',a.buffer"));
            assert!(js.contains("document.fonts.add(f)"));
            assert!(js.contains("window.__ihuiBarFontInstalled"));
            // 仍不新建 style 标签、不写 style 属性,避免被第三方站点 CSP 拦截。
            assert!(!js.contains("createElement('style')"));
            assert!(!js.contains("style=\""));
        }
    }

    #[test]
    fn bar_state_json_reflects_degraded_flag() {
        // 正常多标签:multiTab = true
        let s = Session::default();
        assert_eq!(bar_state_json(&s)["multiTab"], serde_json::json!(true));
        // 降级单 webview:multiTab = false(工具条据此隐藏标签栏)
        let mut d = Session::default();
        d.degraded = true;
        assert_eq!(bar_state_json(&d)["multiTab"], serde_json::json!(false));
        // 工具条脚本里确实有这条分支
        assert!(BAR_JS.contains("multiTab"));
        assert!(BAR_JS.contains("'display', multi ? 'flex' : 'none'"));
        // 2026-11-25:画中画按钮与状态同源
        assert_eq!(bar_state_json(&s)["pip"], serde_json::json!(false));
        let mut p = Session::default();
        p.pip = true;
        assert_eq!(bar_state_json(&p)["pip"], serde_json::json!(true));
        assert!(BAR_JS.contains("'pip'"));
        assert!(BAR_JS.contains("画中画小窗"));
        // 2026-11-25:画中画只读盾与接管文案必须真在注入脚本里,不能只写在文档
        assert!(BAR_JS.contains("__ihui_pip_shield"));
        assert!(BAR_JS.contains("syncShield"));
        assert!(BAR_JS.contains("只读"));
        assert!(BAR_JS.contains("退出画中画并接管"));
    }

    #[test]
    fn ai_cursor_and_page_lock_contract() {
        // 2026-12-24:AI 操作必须让用户看得见光标、摸不动页面,且不允许新增 style 标签绕过 CSP。
        for needle in [
            "__ihui_agent_cursor",
            "__ihui_agent_shield",
            "AI 操作中 · 已锁定",
            "__ihuiAgentLockSync",
            "syncAgentCursorLock",
            "moveAgentCursor",
            "agentActionLabel",
            "正在点击",
            "正在输入",
            "isTrusted",
            "__ihuiAgentBusy",
            "stopImmediatePropagation",
            "to=user",
        ] {
            assert!(BAR_JS.contains(needle), "AI 光标/页面锁契约缺少: {needle}");
        }
        // 光标与锁罩必须真挂载到文档里,不能只定义不上屏。
        assert!(BAR_JS.contains("document.body.appendChild(agentLockShield)"));
        assert!(BAR_JS.contains("document.body.appendChild(agentCursor)"));
        // 页面锁不能靠盖住工具栏挡住接管按钮:锁罩从 TOP0 以下开始,胶囊在它之上。
        assert!(BAR_JS.contains("top: TOP0 + 'px', bottom: '0'"));
        assert!(BAR_JS.contains("'z-index': '2147483645'"));
        assert!(BAR_JS.contains("pointer-events', active && !busy ? 'auto' : 'none'"));
        // 仍遵守 BAR_JS 不建 style 标签、不写 style 属性的约束。
        assert!(!BAR_JS.contains("createElement('style')"));
        assert!(!BAR_JS.contains("style=\""));
    }

    #[test]
    fn chrome_ua_has_no_edge_marker() {
        assert!(CHROME_UA.contains("Chrome/"));
        assert!(!CHROME_UA.contains("Edg/"));
        assert!(CHROME_UA.contains("AppleWebKit/537.36"));
    }

    #[test]
    fn f124_reserve_tab_is_single_critical_section() {
        // F-124:判限、取号、入列在同一方法(同一把锁)里完成。
        let max_tabs = max_tabs();
        let mut s = Session::default();
        for i in 1..=max_tabs {
            assert_eq!(
                s.reserve_tab(format!("https://a.b/{i}"), format!("t{i}")),
                Some(i as u64),
                "第 {i} 个标签应入列"
            );
        }
        // 第 max_tabs+1 次:被拒绝,且不推进编号、不插入任何条目。
        assert_eq!(s.reserve_tab("https://a.b/13".into(), "t13".into()), None);
        assert_eq!(s.tabs.len(), max_tabs);
        assert_eq!(s.next_id, max_tabs as u64);
        // 撤掉一个额度后可再入列(拿到的是新号,不是复用被拒的那次)。
        s.release_tab(3);
        assert_eq!(s.tabs.len(), max_tabs - 1);
        assert_eq!(
            s.reserve_tab("https://a.b/retry".into(), "retry".into()),
            Some(max_tabs as u64 + 1)
        );
        assert_eq!(
            crate::browser_settings::BrowserSettings::default().max_tabs,
            12,
            "默认上限变更需同步复核本钉与产品口径"
        );
    }

    #[test]
    fn f124_concurrent_reserve_never_exceeds_max_tabs() {
        // 缺陷本体:`tabs.len()` 与后续 `push` 分两次加锁,每个哨兵跑在独立 spawn 任务里,
        // 并发 `new-tab` 能同时读到 11 后各加一。这里用真实 BrowserManager(Mutex) 多线程
        // 撞同一个额度,断言恰好只有 max_tabs 次预留成功。
        let max_tabs = max_tabs();
        let mgr = std::sync::Arc::new(BrowserManager::default());
        let mut handles = Vec::new();
        for i in 0..max_tabs * 4 {
            let m = std::sync::Arc::clone(&mgr);
            handles.push(std::thread::spawn(move || {
                m.with(|s| s.reserve_tab(format!("https://a.b/{i}"), String::new()))
            }));
        }
        let admitted: Vec<u64> = handles
            .into_iter()
            .filter_map(|h| h.join().expect("预留线程不应 panic"))
            .collect();
        assert_eq!(admitted.len(), max_tabs, "并发预留必须严格守住 max_tabs");
        let mut ids = admitted;
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), max_tabs, "并发预留不得发出重复标签号");
        assert_eq!(mgr.with(|s| s.tabs.len()), max_tabs);
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

