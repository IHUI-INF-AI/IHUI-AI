// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#![recursion_limit = "256"]

// 2026-11-05 立(goal-b49 Z17):桌面端 Rust 侧出站网络出口门 —— 与 CLI 的
// `apps/cli/src/sandbox/egress/policy.ts`+`env-inject.ts` **同源**(同一份 env 声明面 +
// 同一判序 + 同一 ASCII 原因码 + 同样的「拒时具名出声」)。内置网段/域名族表刻意不复制,
// 详见模块头注与 `apps/desktop/tests/egress-env-keys-parity.test.mjs`。
mod egress_gate;
// 2026-11-26 立:受限令牌 guarded spawn —— 低完整性 + 受限令牌 + 作业限额的真实进程隔离。
// 补 `sandbox_sdk` 只探测不执行的缺口；失败一律 Err，不回落裸跑。
#[cfg(windows)]
mod sandbox_spawn;
// 2026-11-27 立(W4-06 第一步):tool-host 子进程 + 命名管道 JSON-RPC。
// 执行从 UI 进程切出去;turnId/toolCallId 双键幂等;MCP 迁移留位但如实报未实现。
#[cfg(windows)]
pub mod tool_host;
mod native_bridge;
// 2026-09-17 薄壳化配套:线上前端自动刷新 + 断网兜底守卫(详见模块文档)
mod auto_refresh;
// 2026-11-24 立:稳定 Launcher 的壳侧更新链——feed v2 灰度/签名 zip 暂存/pending 指针/重启胶囊。
mod update_v2;
#[cfg(target_os = "windows")]
mod webview2_runtime;
// 2026-10-09 立(WP-C 第一步):签到账号本地捕获——TRAE 目录探测/JWT 提取/设备标识重置/9 类快照。
// 分层同 desktop_prefs.rs:判据纯函数 + 执行层 + 薄胶水,测试在模块内真跑。
mod checkin_capture;
// 2026-10-12 立:WorkBuddy「网页登录自动添加账号」——内嵌 WebView 登录 + cookie jar
// 读取(含 HttpOnly)+ /console/accounts 登录态验证,普通用户零 token 体验。
mod checkin_web_login;
// 2026-11-17 立(号池「豆包网页加号」):内嵌浏览器登录豆包 + cookie jar 收会话(含
// HttpOnly)+ 上游账号信息核验/掩码一致性校验。手机号由产品页收集,不再要人单独提供。
mod doubao_web_login;
// 2026-10-16 立:项目内嵌浏览器(自绘工具条 + 地址栏 + Chrome UA 的 WebView2 窗口)。
// 签到网页登录、SSO 兜底窗等"需要在浏览器里走一趟"的场景统一用它,不再外部拉 Chrome。
mod embedded_browser;
// 2026-11-30 立:内置浏览器的 AI 自主操控执行面(点击/输入/读 DOM/截图/标签)。
// 走 WebView2 ExecuteScript 取回结构化结果;与 Browser Hub 的服务端 CDP 分属两条线。
mod embedded_browser_agent;
mod embedded_browser_agent_tools;
mod embedded_browser_workflows;
mod embedded_browser_dock;
mod embedded_browser_dock_saved_data;
mod cold_prefetch;
mod cold_preview;
mod borderless_main;
mod browser_store;
// 2026-12-01 立:正式发布壳的“桌面工作台”页面不挂 useAgentControl,能力上报/WS 消费
// 改由主进程原生完成;执行仍落 embedded_browser_agent 的同一套 WebView2 动作。
mod desktop_agent_bridge;
// 2026-12-28:电脑控制内核依赖 Win32/WGC/D3D11,只在 Windows 编译;macOS 用同接口的能力桩(明确报不支持)。
#[cfg(windows)]
mod desktop_computer;
#[cfg(not(windows))]
#[path = "desktop_computer_stub.rs"]
mod desktop_computer;
// 2026-12-23 立:桌面协作条 HUD(顶部置顶不抢焦点胶囊,展示语音/操作/接管/急停态)。
mod desktop_hud_window;
mod desktop_cursor_overlay;
// 2026-12-23 立:AI 屏幕标注层(overlay_annotate 画框/箭头/高亮/文字,鼠标穿透且不进截屏)。
mod desktop_annotation_overlay;
// 2026-12-31 立:微信式快捷键截屏(Alt+A 冻结全屏 → 框选 → 标注 → 复制到剪贴板/另存,Windows 桌面端独占)。
mod desktop_screenshot_overlay;
// 2026-12-31 立:截屏快捷键「我方优先」低级键盘钩子(WH_KEYBOARD_LL,抢在系统热键分发前吞键触发截屏)。
mod desktop_screenshot_hotkey;
// 2026-12-23 立:本地快捷命令解析器(零模型调用的确定层,危险指令回退模型)。
mod desktop_quick_commands;
// 2026-12-23 立:Windows UI Automation 控件定位(给「点标签/点第 N 个控件」读真实控件树)。
#[cfg(windows)]
mod desktop_uia;
// 2026-12-23 立:截屏隐私屏蔽(密码管理器/指定应用/密码输入框)。
#[cfg(windows)]
mod desktop_privacy;
// 2026-12-24 立:桌面助手类桌面设置(操作速度三档,落 xiaofang-settings.json)。
mod desktop_xiaofang_settings;
// 2026-12-28:后台看屏引擎复用 Win32 采集流(remote::capture + desktop_computer),仅 Windows 编译。
#[cfg(windows)]
mod desktop_background_watch;
mod desktop_watch_daemon;
// 2026-12-26 立:「网络加速 · 8K」本机托管（免费 WARP 身份 + 免费节点 + 本地加速器，
// 随桌面端分发，用户点一次开关即可；关/退出自动还原系统代理）。
mod net_accel;
mod smooth_tool;
// 2026-11-25 立:AI 画中画监看窗(独立 Tauri 窗加载 Web /browser-pip,接 Browser Hub
// 的帧/任务条/检查点/phase;与 embedded_browser 的本地浏览器小窗分属两条产品线)。
mod browser_pip_window;
mod default_browser;
mod store_browser;
// 2026-12-17 立:税局会话保活(停靠内置浏览器里的税局标签每 8 分钟同源续期 + 会话票转持久 + 快照回写)。
mod tax_session_keepalive;
// 2026-10-17 立:内嵌浏览器「完整浏览器」能力——书签管理/最近历史/从 Chrome/Edge 导入书签。
// 数据落 app_data_dir(持久化,区别于内存标签会话);纯函数(Chrome 书签解析/去重/历史)
// 判据可单测,I/O 走薄 Tauri 命令胶水。
mod browser_bookmarks;
// F-123:浏览器内存策略(标签上限/空闲休眠)的落盘设置与进程内真值。此前文件存在但
// 未挂载 ⇒ 用户改不了标签上限;现在接上 setup 初始化 + 两条 IPC 命令。
mod browser_settings;
// 2026-12-20 立:停靠浏览器广告/跟踪请求拦截规则(WebView2 请求事件挂载见 embedded_browser_dock)。
mod browser_adblock;
// 2026-12-20 立:停靠浏览器整页翻译(免费接口解析/分段/缓存;注入脚本见 embedded_browser_dock)。
mod browser_translate;
// 2026-09-28 立:托盘/关窗/启动/角标的「行为偏好」——判定与持久化都在模块内,本文件只做接线。
mod desktop_prefs;
// 2026-12-13 立:首页常驻桌面(普通用户一键设置)——拉起 WallWebViewer --user,
// 不注入任何令牌,与 admin 监控大屏壁纸(系统服务自动装配)完全隔离。
mod home_wallpaper;
// 本地 git/diff 通道（2026-09-27）：纯判据 / 执行层 / tauri 胶水三件套。
// 前两个文件只依赖 std，可用 `rustc --test` 单独跑单测；胶水层只映射 DTO。
mod git_channel_ipc;
mod git_local_status;
mod git_status_core;
// 2026-10-18 立(票72②):本地 diff 文本通道执行层(只用 std,三态同 git_local_status 纪律)。
mod git_local_diff;
// 2026-10-18 立(票72②):工作区增量索引执行层(只用 std;目录不下降符号链接/junction=票72④的索引侧收口)。
mod workspace_index;
mod task_workspace;
// 2026-11-19 立:本机工作区文件通道(判据层纯 std 可单跑 / 胶水层只映射 DTO)。
// 与 Qoder/Trae/WorkBuddy 同构的那一半:工作区=本机目录,列/读/写在本机进程里完成,
// 不再经过服务端 IHUI_WORKSPACE_ROOTS 白名单。
mod workspace_fs_core;
mod workspace_fs_ipc;
// G-379/G-407/G-774,2026-10-07:桌面日志保留期——政策常量唯一出处 + setup 期裁剪历史档案。
mod log_retention;
mod startup_guard;
// 2026-10-10 立:WorkBuddy 程序一键重置——维护清理/登出重置/出厂重置(隔离区搬移可逆)。
// 分层同 checkin_capture.rs:判据纯函数 + 执行层 + 薄胶水,测试用临时夹具(绝不触碰真实 ~/.workbuddy)。
mod qoder_reset;
mod workbuddy_reset;
// 2026-10-16 立:MiniMax 程序一键重置——补齐第四平台风控面(此前 MiniMax 只有捕获、零重置零审计)。
// 双根 ~/.minimax + %APPDATA%/MiniMax;架构与 qoder_reset 同构(维护/登出/出厂 + 隔离区可逆 + 残留审计)。
mod minimax_reset;
// 2026-10-17 立:Windows DWM sheet-of-glass 原生窗控按钮——让右上角最小化/最大化/
// 关闭随窗口壳即时出现(OS 绘制),不再等网页 React 渲染。配套注入 CSS 隐藏 HTML 窗控。
mod window_chrome;
// 2026-10-26 立:屏幕即手(Hands)operator——截屏 → 界面状态 → 纯决策 → 键鼠执行的最小可用回路。
// 判据纯函数(decide_actions)可独立单测,执行层才碰 enigo/screenshots;Tauri 胶水只注册两条命令。
mod operator;
// 2026-12-04 立:远程控制被控端——WGC 采集 + NVENC 硬编码的会话编排。
// 与 operator 的分工:operator 管"单帧截图 + 单次动作",这里管"连续画面流";
// 两者共用同一套键鼠注入与审批纪律,后续由 session/host 仲裁人类与 AI 的输入权。
// 2026-12-28:被控端采集/编码依赖 WGC + NVENC + D3D11,仅 Windows 编译;macOS 用同签名能力桩。
#[cfg(windows)]
pub mod remote;
#[cfg(not(windows))]
#[path = "remote_stub.rs"]
pub mod remote;
// plugin-store 路径越权修复:远程面只保留 store_read_entry/store_write_entry,
// 路径经 resolve_store_path 拒绝对路径/`..` 并 canonicalize 断言落在 app_data_dir(见模块文档)。
mod store_path;
// 2026-12-29 立:跨重装自动登录凭据持久层(DPAPI 加密,落 %APPDATA%\IHUI-AI,不随卸载删)。
mod app_identity;
mod auth_recovery_store;
// 2026-12-30 立:号池账号写入本机客户端(桌面端本地执行,壳侧原生确认闸)。
mod relay_pool_login;

// G4(2026-11-26):跨设备执行器的本机托管 —— 桌面端一键开关本机常驻执行器。
// 执行逻辑仍在 CLI(`ihui device start`),这里只读状态/拉起/停止。
mod device_executor;
// 2026-11-15 立(四程序独立分析 T3§A/T4§A):终端执行会话执行层——跨平台 PTY(std)+
// 环形缓冲封顶 + 进程树清理(Windows Job Object / POSIX 进程组)。执行层只用 std,
// 可 `rustc --test` 单独跑单测;胶水在 terminal_ipc.rs,本文件只接线。
mod terminal_session;
// 终端会话 IPC 胶水:只放 #[tauri::command] + serde DTO,不碰终端状态判定。
mod terminal_ipc;
// 2026-11-15 立(四程序独立分析 T3§H/T4§H):防孤儿守护——主进程挂 kill-on-close 作业
// (退出即自动清整棵进程树)+ 原生件 sha256 白名单验签。与 startup_guard(启动相位)
// 正交:那条管"启动别互杀",这条管"退出别留孤儿"。判据纯函数 verify_artifact 可单测。
mod orphan_guard;
// 2026-11-23 立(五程序原生取证 B2-01):沙箱能力探测平行面——支持/不支持/未判定三态,
// 不支持即拒(gate 是唯一执行入口,被拒时执行闭包一次都不调,实测计数可断言)。
// 作业级复用 terminal_session 的 Job Object(单一真相源);微虚拟机级只留探测桩与原因码,
// 不冒充能力。判据纯逻辑,可 `cargo test --lib sandbox_sdk` 单独跑。
mod sandbox_sdk;
// 沙箱能力探测的命令胶水(只放 #[tauri::command] + DTO);判定全在 sandbox_sdk。
mod sandbox_ipc;
// 2026-11-23 立(B3-05):通知权限三态查询(只读注册表,不写不改)。
mod notification_permission;
// 2026-11-24 立(craft deep 榨取竞品 powerSaveBlocker):长任务防休眠能力面。
// owner 引用计数在前端 wake-lock.ts;本模块只做幂等平台开关 + 三态报告。
mod wake_lock;
// 2026-11-23 立(B2-10):出站拦截四桶只增计数(纯观测,判定仍归 egress_gate)。
mod sandbox_metrics;
// 2026-11-23 立(B3-06):剪贴板一次性读取票据(30s / 最多 8 张 / 二次消费即拒)。
mod clipboard_grant;
// 2026-11-23 立(B3-04):提交内存余量预判(只读;取不到落未判定,不冒充有余量)。
mod system_memory;
// 2026-11-23 立(B2-02):IPC 命名管道安全描述符边界(当前用户 + SYSTEM 两条 ACE;
// 创建失败即拒,绝不回落无 DACL 裸管道)。非 Windows 显式返回 Unsupported。
mod ipc_channel_acl;
#[cfg(windows)]
mod approval_pipe;
#[cfg(feature = "r8-selftest")]
mod r8_selftest;
// 2026-11-30 立:内置浏览器 AI 执行面真机自检(只在显式 feature 时编译)。
#[cfg(feature = "desktop-browser-selftest")]
mod desktop_browser_selftest;
// 2026-11-24 立(P3-01):ALPC 通道抽象层(open/close/挂接外部 SD 三面 + fail-closed
// 错误码族 + RAII 句柄槽)。ALPC 后端未取证落 Unjudged;兜底复用 ipc_channel_acl 受限管道。
mod ipc_channel;
// 2026-11-24 立(P3-03):令牌降权与 DACL 装配的判据层(受限令牌方案 + 配置结构尺寸档 +
// 探测三态)。三处刻意不照抄对照方 tsbx_sdk.dll:恒真桩一律落未判定、未初始化从类型上
// 拿不到创建入口、尺寸不足单列一档不混进参数无效。纯判定,不接真实 Win32 构造,可跨平台单测。
mod sandbox_token;
// 2026-11-23 立(B2-07):BP_* 原生模块统一 ABI 加载面(GetInterface/Initialize/Shutdown;
// 头校验不过即拒,非 Windows 显式 Unsupported)。
mod native_module_abi;

use serde::{Deserialize, Serialize};
use tauri::menu::{CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, TrayIconBuilder, TrayIconEvent, TrayIconId};
use tauri::{Emitter, Manager};
// 行为偏好的判定与持久化住在 desktop_prefs.rs,这里只引它已有的出口(不开第二份判据)。
use desktop_prefs::{
    decide_close_action, desktop_prefs_path, load_desktop_prefs, normalize_prefs,
    persist_if_changed, save_desktop_prefs, should_migrate_launch_minimized,
    should_start_hidden_for_launch, silent_launch_requested,
    tray_menu_item, CloseBehavior, CloseDecision, DesktopPrefs, DesktopPrefsPatch, TraySingleClick,
};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use std::io::Cursor;
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};
use base64::Engine;
use enigo::{Axis, Button, Coordinate, Direction, Enigo, Key, Keyboard, Mouse, Settings};
use screenshots::Screen;

// ================== 桌面 IPC 错误契约(G-715,2026-09-30 立)==================

/// 跨进程错误体的**身份档**。渲染层按这一档分派处置。
///
/// 为什么要它:此前命令一律 `map_err(|e| format!("…: {e}"))` 把失败压成纯字符串,渲染层
/// 只能拿文案猜;而本仓的错误判序是 `errorCode → HTTP status → 文案正则`,桌面端第一档
/// 永远为空 ⇒ 判序整条退化成文案正则。四档由**发送方显式给出**,不得由文案反推。
///
/// 词汇与 `packages/types/src/api.ts` 的 `ApiFailure.errorCode` 同族但**刻意不合并**:
/// HTTP 面还带 `status/retryAfter`,IPC 面没有传输层状态码可言,两面含义不同形。
/// 档名的对端契约在 `apps/web/src/lib/tauri-bridge.ts` 的 `IPC_ERROR_CODES`,
/// 由 `apps/web/tests/g-715-ipc-error-contract.test.ts` 逐档对账(两侧任一处漂了就红)。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum IpcErrorCode {
    /// 目标不存在:文件/窗口/可执行程序。
    NotFound,
    /// 宿主按策略拒绝:路径越出应用数据目录、窗口状态不允许(最大化/全屏)、配额超限。
    Permission,
    /// 网络栈失败:端口分配、连接。
    Network,
    /// 其余一律 internal。这一档的含义是"宿主没能给出身份",不是"没事"——不许拿来兜好消息。
    Internal,
}

/// 高危命令的原生确认闸(2026-10-27)。
///
/// 威胁模型:default capability 的 remote 授权让 aizhs.top 页面(即线上前端)能调用
/// 全部命令 —— 一次 XSS 即可无交互执行破坏性命令。前端传的 confirm 参数由调用方
/// 自报,XSS 直接传 true 绕过(minimax_quarantine_delete 旧形态),不构成闸。
/// 本闸在 Rust 侧弹**原生对话框**:人不在场就点不了「确认」,脚本物理上无法通过。
/// 适用 = 低频、破坏性/持久性命令(出厂重置/登出重置/隔离区删除/维护清理);
/// 高频自动化命令(打卡截图/键鼠)刻意不加 —— 每次都弹窗等于毁掉产品。
pub fn require_native_confirm(
    app: &tauri::AppHandle,
    title: &str,
    body: &str,
) -> Result<(), IpcError> {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    let confirmed = app
        .dialog()
        .message(body)
        .title(title)
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "确认执行".to_string(),
            "取消".to_string(),
        ))
        .blocking_show();
    if confirmed {
        Ok(())
    } else {
        Err(IpcError::permission("用户在原生确认窗中取消(或无人应答)"))
    }
}

impl IpcErrorCode {
    /// wire 上的字面量(与 serde 的 `rename_all = "snake_case"` 逐字同形,由契约测试钉住)。
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NotFound => "not_found",
            Self::Permission => "permission",
            Self::Network => "network",
            Self::Internal => "internal",
        }
    }
}

/// 桌面 IPC 命令的失败分支。序列化后的 wire 形状是 `{ "code": "<档>", "message": "<原因>" }`。
#[derive(Debug, Clone, Serialize)]
pub struct IpcError {
    pub code: IpcErrorCode,
    pub message: String,
}

impl IpcError {
    pub fn new(code: IpcErrorCode, message: impl Into<String>) -> Self {
        Self { code, message: message.into() }
    }

    pub fn not_found(message: impl Into<String>) -> Self {
        Self::new(IpcErrorCode::NotFound, message)
    }

    pub fn permission(message: impl Into<String>) -> Self {
        Self::new(IpcErrorCode::Permission, message)
    }

    pub fn network(message: impl Into<String>) -> Self {
        Self::new(IpcErrorCode::Network, message)
    }

    pub fn internal(message: impl Into<String>) -> Self {
        Self::new(IpcErrorCode::Internal, message)
    }

    /// io 失败 → IpcError,并把"是哪个动作/哪条路径"补进 message。
    /// 归类只看 `ErrorKind`(`From<io::Error>` 那一条),**不碰 `to_string()` 的文案** ——
    /// 按文案猜档正是本票要消灭的形态。
    pub fn from_io(action: &str, target: &std::path::Path, e: std::io::Error) -> Self {
        let mut err = Self::from(e);
        err.message = format!("{} {}: {}", action, target.display(), err.message);
        err
    }
}

impl std::fmt::Display for IpcError {
    /// 日志面保留档位名:落盘失败只写"permission: …"才答得出是谁拒的、为什么拒的。
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code.as_str(), self.message)
    }
}

impl std::error::Error for IpcError {}

impl From<std::io::Error> for IpcError {
    fn from(e: std::io::Error) -> Self {
        let code = match e.kind() {
            std::io::ErrorKind::NotFound => IpcErrorCode::NotFound,
            std::io::ErrorKind::PermissionDenied => IpcErrorCode::Permission,
            std::io::ErrorKind::ConnectionRefused
            | std::io::ErrorKind::ConnectionReset
            | std::io::ErrorKind::ConnectionAborted
            | std::io::ErrorKind::AddrInUse
            | std::io::ErrorKind::AddrNotAvailable
            | std::io::ErrorKind::TimedOut
            | std::io::ErrorKind::UnexpectedEof => IpcErrorCode::Network,
            // 判不出来就明说判不出来:这一档是"未归类",不是"没问题"。
            _ => IpcErrorCode::Internal,
        };
        Self::new(code, e.to_string())
    }
}

#[cfg(test)]
mod ipc_error_contract_tests {
    use super::*;

    /// 1. wire 形状必须是 `{ "code": "<档>", "message": "<原因>" }` —— 渲染层就是按这个字段取档的。
    ///    这条断言是"身份到端"的正证:若 Serialize 漂移(比如退化成 Display 的字符串),
    ///    前端拿到的就只有文案,本票的病灶原样复活。
    #[test]
    fn serializes_as_object_with_code_and_message() {
        let err = IpcError::permission("路径不在应用数据目录内(拒绝): C:\\Windows\\x");
        let json = serde_json::to_value(&err).expect("serialize IpcError");
        assert_eq!(json["code"].as_str(), Some("permission"));
        assert!(json["message"].as_str().unwrap().contains("拒绝"));
        // 反向对照:序列化结果不得是字符串(那正是改之前的形态)。
        assert!(json.is_object(), "wire 必须是对象,实际是 {:?}", json);
    }

    /// 2. `as_str()` 与 serde 的 snake_case 必须同形 —— 前端 IPC_ERROR_CODES 拿字面量比对,
    ///    两处任改其一就会对不上(档名漂了而两侧各自都自洽)。
    #[test]
    fn code_literals_match_serde_output() {
        for (code, wire) in [
            (IpcErrorCode::NotFound, "not_found"),
            (IpcErrorCode::Permission, "permission"),
            (IpcErrorCode::Network, "network"),
            (IpcErrorCode::Internal, "internal"),
        ] {
            assert_eq!(code.as_str(), wire);
            assert_eq!(
                serde_json::to_value(code).unwrap().as_str(),
                Some(wire),
                "档名与 serde 输出分叉:{}",
                wire
            );
        }
    }

    /// 3. io 失败按 **ErrorKind** 归类,不按 to_string() 的文案。
    ///    (Windows/中文系统的 io 文案措辞不稳,按文案猜档就是本票要消灭的形态。)
    #[test]
    fn io_error_is_classified_by_kind_not_by_text() {
        // 同一句话、不同 kind ⇒ 档必须不同 ⇒ 证明归类看的不是文案。
        let denied = std::io::Error::new(std::io::ErrorKind::PermissionDenied, "boom");
        let missing = std::io::Error::new(std::io::ErrorKind::NotFound, "boom");
        let other = std::io::Error::new(std::io::ErrorKind::Other, "boom");
        assert_eq!(IpcError::from(denied).code, IpcErrorCode::Permission);
        assert_eq!(IpcError::from(missing).code, IpcErrorCode::NotFound);
        assert_eq!(IpcError::from(other).code, IpcErrorCode::Internal);
        let refused = std::io::Error::new(std::io::ErrorKind::ConnectionRefused, "boom");
        assert_eq!(IpcError::from(refused).code, IpcErrorCode::Network);
    }

    /// 4. from_io 保留"是哪个动作/哪条路径"的量级信息,同时不改变档位。
    #[test]
    fn from_io_keeps_context_and_code() {
        let e = std::io::Error::new(std::io::ErrorKind::PermissionDenied, "拒绝访问。");
        let err = IpcError::from_io("write", std::path::Path::new("C:\\Users\\x\\a.json"), e);
        assert_eq!(err.code, IpcErrorCode::Permission);
        assert!(err.message.starts_with("write C:\\Users\\x\\a.json: "));
        // 日志面(Display)必须带档名,否则"落盘失败(拒绝访问。)"这种行答不出是谁拒的。
        assert_eq!(
            format!("{}", err),
            format!("permission: {}", err.message)
        );
    }
}

#[derive(Debug, Serialize, Deserialize)]
struct AppInfo {
    name: String,
    version: String,
    platform: String,
}

/// admin 窗口元数据,前端用于决定窗口尺寸/标题。
#[derive(Debug, Serialize, Deserialize)]
struct AdminWindowInfo {
    label: String,
    title: String,
    width: f64,
    height: f64,
    min_width: f64,
    min_height: f64,
}

// ================== Computer Control 返回类型 ==================

#[derive(Serialize)]
struct ScreenshotResult {
    screenshot: String,
}

#[derive(Serialize)]
struct OkResult {
    ok: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WindowInfo {
    title: String,
    app_name: String,
    window_id: String,
    /// 窗口在屏幕上的 [x, y, width, height](物理像素),2026-08-16 立。
    /// 此前前端收到占位 [0,0,0,0],LLM 无法据此判断窗口位置/大小。
    bounds: [i32; 4],
    /// 是否处于最大化状态(IsZoomed):最大化窗口相对移动会先还原再移动,
    /// 意图先行运行时据此拒绝投机,避免回滚无法恢复最大化态。
    maximized: bool,
    /// 是否始终置顶(WS_EX_TOPMOST):语音“窗口置顶/取消置顶”先行时记录原状态,
    /// 最终不一致时按原状态切回。
    topmost: bool,
}

#[derive(Serialize)]
struct ActiveWindowResult {
    window: WindowInfo,
}

#[derive(Serialize)]
struct ClipboardResult {
    clipboard: String,
}

/// 检测系统 UI 语言是否为中文(Windows: GetUserDefaultUILanguage)。
/// 支持的语言代码(与 web 端 i18n 5 语言对齐:zh-CN/zh-TW/ko/ja/en)。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum AppLocale {
    ZhCn,
    ZhTw,
    Ko,
    Ja,
    En,
}

#[cfg(windows)]
fn get_system_locale() -> AppLocale {
    use winapi::um::winnls::GetUserDefaultLocaleName;
    let mut buf = [0u16; 85]; // LOCALE_NAME_MAX_LENGTH
    let len = unsafe { GetUserDefaultLocaleName(buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return AppLocale::En;
    }
    let locale: String = String::from_utf16_lossy(&buf[..len as usize - 1])
        .to_lowercase()
        .replace('-', "-");
    // 精确匹配 5 语言,其他降级为 En
    if locale.starts_with("zh-cn") || locale.starts_with("zh-sg") || locale.starts_with("zh-hans") {
        AppLocale::ZhCn
    } else if locale.starts_with("zh-tw") || locale.starts_with("zh-hk") || locale.starts_with("zh-mo") || locale.starts_with("zh-hant") {
        AppLocale::ZhTw
    } else if locale.starts_with("ko") {
        AppLocale::Ko
    } else if locale.starts_with("ja") {
        AppLocale::Ja
    } else {
        AppLocale::En
    }
}

/// 检测系统 UI 语言(非 Windows: LANG 环境变量)。
#[cfg(not(windows))]
fn get_system_locale() -> AppLocale {
    let locale = std::env::var("LANG")
        .unwrap_or_default()
        .to_lowercase()
        .replace('_', "-");
    if locale.starts_with("zh-cn") || locale.starts_with("zh-sg") || locale.starts_with("zh-hans") {
        AppLocale::ZhCn
    } else if locale.starts_with("zh-tw") || locale.starts_with("zh-hk") || locale.starts_with("zh-hant") {
        AppLocale::ZhTw
    } else if locale.starts_with("ko") {
        AppLocale::Ko
    } else if locale.starts_with("ja") {
        AppLocale::Ja
    } else {
        AppLocale::En
    }
}

/// 根据系统 UI 语言返回本地化应用名称:中文(简/繁)→ 智汇AI,其他 → IHUI AI。
fn localized_app_name() -> &'static str {
    match get_system_locale() {
        AppLocale::ZhCn | AppLocale::ZhTw => "智汇AI",
        AppLocale::Ko => "IHUI AI",
        AppLocale::Ja => "IHUI AI",
        AppLocale::En => "IHUI AI",
    }
}

/// 返回应用名/版本/平台等运行信息(版本取 tauri.conf.json 的运行时值)
#[tauri::command]
fn get_app_info(app: tauri::AppHandle) -> AppInfo {
    AppInfo {
        name: localized_app_name().to_string(),
        // 版本以 tauri.conf.json 的 version 为准(运行时动态读取,勿在此硬编码版本号),
        // 不再用 Cargo.toml 的 CARGO_PKG_VERSION(0.1.0,二者会漂移)。
        version: app.package_info().version.to_string(),
        platform: std::env::consts::OS.to_string(),
    }
}

// 2026-10-16:`pick_free_port` 随外部 Chrome 方案(CDP 端口分配)一并删除 ——
// 内嵌浏览器不需要调试端口,登录态直读窗口自己的 cookie jar。

/// 按方向启动窗口拖拽调整(label 指定目标窗口,缺省当前窗口)
#[tauri::command]
fn start_resize(
    direction: String,
    label: Option<String>,
    app: tauri::AppHandle,
) -> Result<(), IpcError> {
    let dir_name = match direction.as_str() {
        "n" => "North",
        "s" => "South",
        "e" => "East",
        "w" => "West",
        "ne" => "NorthEast",
        "nw" => "NorthWest",
        "se" => "SouthEast",
        "sw" => "SouthWest",
        // 调用方给的档位不在登记表里 = 前端与宿主的契约漂了,属内部缺陷而非策略拒绝。
        _ => return Err(IpcError::internal(format!("unknown direction: {}", direction))),
    };
    let label = label.as_deref().unwrap_or("main");
    let webview = app
        .get_webview_window(label)
        .ok_or_else(|| IpcError::not_found(format!("window {} not found", label)))?;
    let win = webview.as_ref().window();
    // 2026-07-28 立:最大化/全屏状态下拒绝 resize(Windows 原生行为)
    // G-715:这一拒绝此前只能靠前端"整块静默吞掉",现在有档 ⇒ 前端按 permission 分派。
    #[cfg(target_os = "windows")]
    let maxed = win
        .hwnd()
        .map(hwnd_is_root_maximized)
        .unwrap_or(false);
    #[cfg(not(target_os = "windows"))]
    let maxed = win.is_maximized().unwrap_or(false);
    if maxed {
        return Err(IpcError::permission("window is maximized"));
    }
    if win.is_fullscreen().unwrap_or(false) {
        return Err(IpcError::permission("window is fullscreen"));
    }
    let dir = serde_json::from_value(serde_json::Value::String(dir_name.to_string()))
        .map_err(|e| IpcError::internal(format!("resize direction: {e}")))?;
    win.start_resize_dragging(dir)
        .map_err(|e| IpcError::internal(format!("start_resize_dragging: {e}")))
}

/// 按**增量**缩放主窗外框(2026-12-10 立,李总实报"想把上下高度缩窄、往下拉缩小不好使")。
///
/// 为什么由壳自己读外框、网页只报增量:网页要算绝对矩形就得先拿基准,而
/// `outer_position/outer_size` 在远程 origin 上实测调不通(热区按下后 JS 在第一个 await
/// 就被拒,命令体一次都没进)—— 于是改成"网页只报这一次移动了多少,壳自己 GetWindowRect
/// 取当前外框再叠加"。网页不必知道任何绝对坐标,也不受 DPR/边框反推影响。
///
/// 为什么原生量尺循环指望不上:这扇无边框主窗的四条可缩放边全都够不着 —— 顶边框整条落在
/// 屏幕第 -1 行,左右 8px 透明边框与整片客户区被 WebView 盖住,底边框压在工作区下面 8px。
/// 实测同一扇窗拖顶栏能起移动循环,而 WM_NCLBUTTONDOWN/HTTOP 与 WM_SYSCOMMAND/SC_SIZE
/// 都起不来缩放循环(拿普通 Chrome 窗做对照同样起不来),所以网页热区再宽也没用。
///
/// 四条边都按 Windows 标准窗口行为缩放:**被拖的边跟光标走,对边钉死不动**
/// (顶边往下拉时顶边下移、底边保持原位;左边界右拉时右边保持原位),四角锚定对角;
/// 最小尺寸/工作区边界也按当前显示器缩放倍数换算,拖到下限或屏幕边界即停不挤动对边。
#[tauri::command]
fn resize_window_by(
    direction: String,
    dx: i32,
    dy: i32,
    label: Option<String>,
    app: tauri::AppHandle,
) -> Result<(), IpcError> {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::RECT;
        use windows::Win32::UI::WindowsAndMessaging::{
            GetAncestor, GetWindowRect, IsZoomed, SetWindowPos, GA_ROOT, SWP_NOACTIVATE,
            SWP_NOZORDER,
        };
        let label = label.as_deref().unwrap_or("main");
        let webview = app
            .get_webview_window(label)
            .ok_or_else(|| IpcError::not_found(format!("window {} not found", label)))?;
        let win = webview.as_ref().window();
        let Ok(raw) = win.hwnd() else {
            return Err(IpcError::internal("resize_window_by: hwnd unavailable"));
        };
        let root = unsafe { GetAncestor(raw, GA_ROOT) };
        if root.0.is_null() {
            return Err(IpcError::internal("resize_window_by: root hwnd null"));
        }
        // 2026-12-10 真机复测:原来用 `win.is_maximized()`(Tauri 缓存的窗口标志)判,
        // 这扇窗由启动铺满/最大化来回切之后该标志会与真实 Win32 状态脱节 —— 实测网页热区
        // 明明压中、命令却在第一行就被拒,前端只能静默回落到原生 start_resize,日志里
        // 一条 `[resize]` 都看不到(看起来像"命令没生效")。改成直接问 Win32 IsZoomed,
        // 并且拒绝也记档,让"到底有没有进来"永远可查。
        let zoomed = unsafe { IsZoomed(root) }.as_bool();
        let fullscreen = win.is_fullscreen().unwrap_or(false);
        if zoomed || fullscreen {
            log::info!("[resize] dir={direction} dx={dx} dy={dy} -> 拒绝(最大化={zoomed} 全屏={fullscreen})");
            return Err(IpcError::permission("window is maximized or fullscreen"));
        }
        let mut rc: RECT = unsafe { std::mem::zeroed() };
        unsafe { GetWindowRect(root, &mut rc) }
            .map_err(|e| IpcError::internal(format!("resize_window_by: {e}")))?;
        if rc.right <= rc.left || rc.bottom <= rc.top {
            return Err(IpcError::internal("resize_window_by: bad rect"));
        }
        // 单次增量收敛在 ±4000:一条坏消息也不该把窗口甩出屏幕。
        let dx = dx.clamp(-4000, 4000);
        let dy = dy.clamp(-4000, 4000);
        let scale = webview.scale_factor().unwrap_or(1.0);
        // 最小尺寸真源在 tauri.conf.json(逻辑像素):物理像素要乘当前缩放倍数,
        // 150% 下 1024 逻辑像素对应 1536 物理像素,写死物理常量会让窗口缩得过小。
        let (min_w_logical, min_h_logical) = app
            .config()
            .app
            .windows
            .iter()
            .find(|c| c.label == label)
            .map(|c| {
                (
                    c.min_width.unwrap_or(1024.0),
                    c.min_height.unwrap_or(560.0),
                )
            })
            .unwrap_or((1024.0, 560.0));
        let min_w = ((min_w_logical * scale).round() as i32).max(1);
        let min_h = ((min_h_logical * scale).round() as i32).max(1);
        // 2026-12-30 修复「顶边往下拉却从底边往上缩」:统一交给
        // borderless_main::compute_resize_rect —— 被拖的边跟光标走、对边钉死;
        // 同时把当前显示器工作区由逻辑坐标换算成物理坐标作为收口边界。
        let work = current_work_area(&webview).map(|(wx, wy, ww, wh)| RECT {
            left: (wx * scale).round() as i32,
            top: (wy * scale).round() as i32,
            right: ((wx + ww) * scale).round() as i32,
            bottom: ((wy + wh) * scale).round() as i32,
        });
        let next =
            crate::borderless_main::compute_resize_rect(rc, &direction, dx, dy, min_w, min_h, work);
        unsafe {
            SetWindowPos(
                root,
                None,
                next.left,
                next.top,
                next.right - next.left,
                next.bottom - next.top,
                SWP_NOZORDER | SWP_NOACTIVATE,
            )
        }
        .map_err(|e| IpcError::internal(format!("resize_window_by: {e}")))?;
        log::info!(
            "[resize] dir={direction} dx={dx} dy={dy} -> ({}, {}) {}x{}",
            next.left,
            next.top,
            next.right - next.left,
            next.bottom - next.top
        );
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (direction, dx, dy, label, app);
        Err(IpcError::internal("resize_window_by: windows only"))
    }
}

/// 查询主窗"显示态":`normal` / `maximized` / `fullscreen`。
///
/// 2026-12-10 立(李总实报"窗口全屏/不全屏时图标不切换"):顶栏那枚窗口按钮原来问的是
/// `plugin:window|is_maximized`,而 Tauri 在这个无边框主窗上实测恒返回 false(见本文件
/// clip 段注释),于是图标永远停在"最大化"那一枚、全屏退出也不回头。改由 Win32 IsZoomed
/// 回答最大化,并把 Tauri 的真全屏一并算作"已展开",网页据此切"还原"图标与 8 向热区。
#[tauri::command]
fn window_display_state(label: Option<String>, app: tauri::AppHandle) -> Result<String, String> {
    let label = label.as_deref().unwrap_or("main");
    let webview = app
        .get_webview_window(label)
        .ok_or_else(|| format!("window {label} not found"))?;
    let win = webview.as_ref().window();
    if win.is_fullscreen().unwrap_or(false) {
        return Ok("fullscreen".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, IsZoomed, GA_ROOT};
        if let Ok(raw) = win.hwnd() {
            let root = unsafe { GetAncestor(raw, GA_ROOT) };
            if !root.0.is_null() && unsafe { IsZoomed(root) }.as_bool() {
                return Ok("maximized".to_string());
            }
        }
    }
    Ok("normal".to_string())
}

/// 切换窗口全屏状态(P2:桌面端标配,2026-07-27 立)。
/// 返回切换后的全屏状态(true=全屏,false=窗口模式)。
#[tauri::command]
fn toggle_fullscreen(window: tauri::WebviewWindow) -> Result<bool, IpcError> {
    let fs = window.is_fullscreen().unwrap_or(false);
    window
        .set_fullscreen(!fs)
        .map_err(|e| IpcError::internal(format!("set_fullscreen: {e}")))?;
    Ok(!fs)
}

/// 主窗窗口控制(最小化/最大化·还原/关闭)的**原生 Win32 单一入口**。
///
/// 2026-12-30 立(李总实报"双击顶部直接缩回桌面任务栏,置顶/最小化最大化/关闭按钮
/// 也有相关问题"):根因是启动时主窗由 Win32 原生点亮,tao 进程内 VISIBLE 标志一直是
/// false;网页/命令一调 `plugin:window|toggle_maximize` / `minimize` / `set_always_on_top`
/// 就走 tao `apply_diff` —— 先按标志 `ShowWindow(SW_HIDE)` 把可见窗口藏掉,再重写
/// GWL_STYLE 把 WS_THICKFRAME 加回来。现象就是点一下窗口消失、随后最小化按钮/置顶
/// 也各坏一半。窗口三键统一改走这里(与原生自绘窗控 `window_chrome::invoke_button`
/// 同一个实现),绕开 tao 标志账;并顺手把去掉的缩放边框样式归一。
#[tauri::command]
fn main_window_action(action: String, app: tauri::AppHandle) -> Result<bool, String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, IsZoomed, GA_ROOT};
        let raw = window.hwnd().map_err(|e| format!("main hwnd: {e}"))?;
        let root = unsafe { GetAncestor(windows::Win32::Foundation::HWND(raw.0), GA_ROOT) };
        if root.0.is_null() {
            return Err("main root hwnd not found".to_string());
        }
        match action.as_str() {
            "toggle_maximize" => {
                unsafe { window_chrome::invoke_button(root, 1) };
                Ok(unsafe { IsZoomed(root) }.as_bool())
            }
            "minimize" => {
                unsafe { window_chrome::invoke_button(root, 0) };
                Ok(false)
            }
            "close" => {
                unsafe { window_chrome::invoke_button(root, 2) };
                Ok(false)
            }
            other => Err(format!("未知窗口动作: {other}")),
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        match action.as_str() {
            "toggle_maximize" => {
                if window.is_maximized().unwrap_or(false) {
                    let _ = window.unmaximize();
                } else {
                    let _ = window.maximize();
                }
                Ok(window.is_maximized().unwrap_or(false))
            }
            "minimize" => {
                let _ = window.minimize();
                Ok(false)
            }
            "close" => {
                let _ = window.close();
                Ok(false)
            }
            other => Err(format!("未知窗口动作: {other}")),
        }
    }
}

/// 切换窗口置顶状态(P2:AI 对话悬浮场景,2026-07-27 立)。
/// 返回切换后的置顶状态(true=置顶,false=普通)。
///
/// 2026-11-18 修订:切换结果必须**同时落成用户偏好**(`always_on_top`)。此前只改运行期状态、
/// 不写盘,于是"关掉置顶"这件事在重启后没有任何交代 —— 用户实报"默认就置顶"时,
/// 既查不到是偏好还是残留,也没有可回退的开关。
/// 2026-12-30 再修:以**真实 WS_EX_TOPMOST 位**为当前态(不读 tao 进程内标志),再经
/// `write_desktop_prefs` 统一落窗+落盘+广播(不在这里另调 set_always_on_top,否则会触发
/// tao 的 apply_diff 把主窗隐藏)。
#[tauri::command]
fn toggle_always_on_top(
    window: tauri::WebviewWindow,
    app: tauri::AppHandle,
) -> Result<bool, IpcError> {
    let current = window_chrome::real_topmost(&window).unwrap_or(false);
    let next = !current;
    // 落盘失败不挡本次切换(运行期已生效),由 write_desktop_prefs 打错误日志;
    // 下一次点这枚按钮仍能改回来 —— 不容许"一次 IO 失败把开关焊死"。
    let _ = write_desktop_prefs(
        &app,
        DesktopPrefsPatch {
            always_on_top: Some(next),
            ..Default::default()
        },
    );
    Ok(next)
}

/// 返回管理后台窗口的固定尺寸/标题/最小尺寸(供前端布局)
#[tauri::command]
fn get_admin_window_info() -> AdminWindowInfo {
    AdminWindowInfo {
        label: "admin".to_string(),
        title: "IHUI AI 管理后台".to_string(),
        width: 1280.0,
        height: 820.0,
        min_width: 1200.0,
        min_height: 720.0,
    }
}

/// 2026-07-25 修订:**已删除原 build_app_menu 函数 + 移除 app.set_menu() 调用**。
///
/// 原因:HTML 顶栏(NativeTopBar.tsx)已自绘菜单 UI,再显示系统原生菜单
/// 会出现"两层菜单栏",体验割裂。原菜单的快捷键(Ctrl+R/F12/Ctrl+Shift+A/Ctrl+Q)
/// 移到 web 端 keydown 监听(见 use-native-shortcuts.ts useNativeShortcuts),
/// 真正需要 Rust 的能力(F12 devtools / Ctrl+Shift+A 唤起 admin / Ctrl+Q 退出)
/// 通过 invoke 命令调用,逻辑保持不变。
///
/// 此位置预留,如未来需恢复原生菜单可参照之前版本。

/// 切换 webview 开发者工具(前端 menu dispatcher 调用,2026-07-25 立)。
/// Tauri 2 没有 JS 端 toggle API,必须在 Rust 端做。
#[tauri::command]
fn toggle_devtools(window: tauri::WebviewWindow) -> Result<(), String> {
    // 生产默认特性集不含 devtools（L13）。方法只在 feature 打开时存在。
    #[cfg(feature = "devtools")]
    {
        if window.is_devtools_open() {
            window.close_devtools();
        } else {
            window.open_devtools();
        }
        return Ok(());
    }
    #[cfg(not(feature = "devtools"))]
    {
        let _ = window;
        Err("devtools 未编入此构建".to_string())
    }
}

/// 真正退出应用(供前端 menu dispatcher 调用,2026-07-25 立)。
/// 绕过 closeWindow 的"隐藏到托盘"语义,直接走 `app.exit(0)`。
/// 2026-07-27 立:退出时持久化所有窗口状态(main + admin)。
/// 2026-09-27 立:补"到点必然终止"兜底。`app.exit(0)` 只是向事件循环投递
/// `Message::RequestExit`,runtime 侧处理它时仅把控制流设成 `ControlFlow::Exit`
/// (实测 tauri-runtime-wry 2.11.4 `Message::RequestExit` 分支)——事件循环一旦被
/// 任何主线程工作占住,这条退出请求就永不消费;而当时前端 quit 链与退出遮罩都没有出口
/// (QuitUpdateOverlay 四态无按钮/无取消/无超时,该遮罩已于 2026-09-27 随整条链移除),
/// 用户侧表现就是"正在退出..."永久转圈、进程不终止。宽限期在独立线程计时,不与事件循环争资源。
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    // 2026-09-28:退出序列抽成 exit_application(),与托盘「退出」、「关闭窗口→退出」
    // (close_behavior=quit)、resolve_close_choice 共用同一份实现 —— 四处算同一件事,
    // 各写一遍必然漂移(兜底武装顺序就是其中最容易漂的一步)。
    // 2027-01-02:先立即隐藏主窗,背景落盘/事件循环再忙也不让用户对着"点了没反应"的窗口等。
    let _ = hide_main_window_for_close(&app);
    startup_trace("close-hide-done");
    exit_application(&app);
}

/// 前端显式设置原生窗控按钮深浅主题(2026-10-18):
/// dark_bg=true=网页顶栏深底(白字),false=浅顶栏(深字)。
/// 多数情况由 Rust 按加载 URL 自动判定;前端切换暗色模式时可主动调用。
#[tauri::command]
fn set_caption_button_theme(label: String, dark_bg: bool) {
    window_chrome::set_caption_theme(&label, dark_bg);
}

/// 网页模态/全屏遮罩打开时收起原生窗控三键(2026-12-31 立)。
/// 单一判据来自网页侧 `modal-overlay-watcher`(与 HTML 兜底按钮的等效压暗同源):
/// 遮罩铺满全视口时它本应盖住三键,但原生三键是独立分层顶层窗,只能经此命令整窗隐藏,
/// 遮罩关闭再恢复 —— 让三键真正跟随界面层级,不再"任何界面都高亮最前"。
#[tauri::command]
fn set_caption_buttons_suppressed(label: String, suppressed: bool) {
    window_chrome::set_caption_buttons_suppressed(&label, suppressed);
}

/// 退出后补起隐藏待命 broker：生产根目录的 Launcher 仍是旧版（1.45.0）不会在
/// 干净退出后补起 broker，若不补，用户「退出客户端 → 点外链」每次都落回冷建
/// WebView2 控制器（高负载下可达数秒）。这里由应用退出前拉起一个同 exe 的
/// 极小中转模式（`--ihui-broker-after <pid>`），等本进程彻底退出、单实例锁释放后，
/// 再以脱离 Job 的隐藏独立进程启动 `--broker`。尊重前端关闭自启的停用标记。
#[cfg(target_os = "windows")]
fn spawn_standby_broker_after_exit(app: &tauri::AppHandle) {
    if crate::update_v2::broker_autostart_disabled(app) {
        return;
    }
    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    const DETACHED_PROCESS: u32 = 0x0000_0008;
    const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
    let pid = std::process::id();
    let spawn_helper = |breakaway: bool| {
        let mut cmd = std::process::Command::new(&exe);
        cmd.arg("--ihui-broker-after")
            .arg(pid.to_string())
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .creation_flags(if breakaway {
                CREATE_NO_WINDOW | DETACHED_PROCESS | CREATE_BREAKAWAY_FROM_JOB
            } else {
                CREATE_NO_WINDOW | DETACHED_PROCESS
            });
        cmd.spawn()
    };
    match spawn_helper(true).or_else(|_| spawn_helper(false)) {
        Ok(_) => log::info!("[hidden-broker] 已安排退出后补起隐藏待命 broker pid={pid}"),
        Err(e) => log::warn!("[hidden-broker] 安排退出后补起 broker 失败: {e}"),
    }
}

/// 同 exe 的隐藏中转模式：等待父进程退出后独立拉起 `--broker`（不进 Tauri 初始化）。
#[cfg(target_os = "windows")]
fn maybe_run_broker_successor_helper() -> bool {
    let args: Vec<String> = std::env::args().collect();
    let Some(pos) = args.iter().position(|a| a == "--ihui-broker-after") else {
        return false;
    };
    if let Some(pid) = args.get(pos + 1).and_then(|s| s.parse::<u32>().ok()) {
        use winapi::um::handleapi::CloseHandle;
        use winapi::um::processthreadsapi::OpenProcess;
        use winapi::um::synchapi::WaitForSingleObject;
        use winapi::um::winnt::SYNCHRONIZE;
        unsafe {
            let h = OpenProcess(SYNCHRONIZE, 0, pid);
            if !h.is_null() {
                WaitForSingleObject(h, 15_000);
                CloseHandle(h);
            }
        }
    }
    // 留一点余量让单实例互斥量/隐藏窗随父进程彻底销毁，避免新 broker 把自己当第二实例退出。
    std::thread::sleep(std::time::Duration::from_millis(120));
    if let Ok(exe) = std::env::current_exe() {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        const DETACHED_PROCESS: u32 = 0x0000_0008;
        // 本中转进程是从父进程 Job 脱离(breakaway)出来的、自身不在任何 kill-on-close
        // Job 里；这里直接起 broker 即不会随中转进程退出被杀（再带 BREAKAWAY 标志在
        // 非 Job 进程上反而会被 CreateProcess 拒绝 ERROR_ACCESS_DENIED，实测起不来）。
        let _ = std::process::Command::new(exe)
            .arg("--broker")
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
            .spawn();
    }
    true
}

/// 真正终止进程的**唯一**序列,由 quit_app / tray.quit / 关窗决策 / resolve_close_choice 共用。
///
/// 兜底必须**先武装、后干活**。2026-09-27 真机复现:遮罩停在「正在退出...」而本函数新增的
/// 那条 ERROR 计数为 0 ⇒ 执行流从未走到 arm_forced_exit 那一行,即它被上面某个
/// save_window_state 卡住了(store 访问 / 窗口几何取值 / 落盘都可能阻塞)。兜底写在会被卡住
/// 的代码之后,等于没有兜底。
fn exit_application(app: &tauri::AppHandle) {
    startup_trace("close-exit-enter");
    #[cfg(target_os = "windows")]
    uncloak_cold_close_if_needed(false);
    arm_forced_exit(app, QUIT_FORCED_EXIT_GRACE_SECS);
    #[cfg(target_os = "windows")]
    spawn_standby_broker_after_exit(app);
    // 2027-01-02 李总实报关闭按钮仍会卡顿/没反应：退出序列（终端清理、两次
    // save_window_state 同步落盘、app.exit 请求）整体挪到后台线程，主线程从
    // CloseRequested/托盘回调里立即返回，窗口先隐藏、事件循环始终能响应输入，
    // 不再出现"点了关闭整个窗口像死了一样"。3 秒兜底仍在前面武装，主线程若迟迟
    // 不消费退出请求也会强杀，不会留下退不掉的进程。
    let app_bg = app.clone();
    std::thread::spawn(move || {
        startup_trace("close-exit-bg-start");
        // 2026-11-15 立(终端执行层 防孤儿):退出时清空全部终端会话,Windows 走 Job Object
        // TerminateJobObject 清整树,POSIX 走进程组 SIGTERM——不留无主子进程。
        app_bg
            .try_state::<terminal_session::TerminalManager>()
            .inspect(|mgr| mgr.kill_all());
        startup_trace("close-exit-after-terminal");
        let _ = save_window_state(Some("main".to_string()), app_bg.clone());
        startup_trace("close-exit-saved-main");
        let _ = save_window_state(Some("admin".to_string()), app_bg.clone());
        startup_trace("close-exit-saved-admin");
        let app_main = app_bg.clone();
        let _ = app_bg.run_on_main_thread(move || {
            startup_trace("close-exit-app-exit-call");
            app_main.exit(0);
        });
        startup_trace("close-exit-posted-main");
    });
}

/// 2027-01-02：把关闭链里发往前端的事件彻底移出主线程。
/// WebView 正在加载/忙时 `window.emit` 会同步等前端事件处理，主线程被卡住
/// 就会出现二次点关闭/托盘唤回都没反应；改为独立线程按顺序发，主线程只做
/// 原生隐藏与退出请求。事件名保持原样，前端监听逻辑零改动。
fn spawn_close_events(app: &tauri::AppHandle, events: Vec<&'static str>) {
    let app = app.clone();
    std::thread::spawn(move || {
        for event in events {
            if let Err(e) = app.emit(event, ()) {
                log::warn!("[desktop-event] emit {} failed: {}", event, e);
            }
        }
    });
}

/// 退出的强制终止宽限期(秒):留给正常事件循环走完的时间,到点即强杀。
/// 托盘「退出」与 `quit_app` 共用这一把表。
const QUIT_FORCED_EXIT_GRACE_SECS: u64 = 3;

/// 装上"到点必然终止进程"的兜底,**只在用户已明确要求退出**时调用。
///
/// 2026-09-27 简化:此前是一块**可续期租约**(`renew_quit_lease` + 前端续租),用来给
/// "托盘退出 → 交给前端查更新/装更新"那条链留时间。那条链同日整条撤掉(见 tray.quit
/// 分支注释)—— 更新能力并没有丢:启动有静默检查,托盘另有独立「检查更新」项且会报结果。
/// 留着租约等于给一条不存在的通路留出口,故退回一把固定计时器。
fn arm_forced_exit(app: &tauri::AppHandle, grace_secs: u64) {
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(grace_secs));
        log::error!(
            "[desktop] app.exit(0) 未在 {}s 内终止进程(事件循环未消费退出请求),强制退出",
            grace_secs
        );
        handle.cleanup_before_exit();
        std::process::exit(0);
    });
}

/// 启动健康门的等待档(毫秒)与轮询步长。
///
/// 60s 不是"随手比 15s 大一点":这一档的动作是**不可逆的退出**,而旧那 15s 档的动作
/// 只是一次多余的 `show()` —— 判错的代价不同量级,阈值就不能沿用。取 60s 的依据是
/// 本机现读的现场:并发构建把机器压满时首屏可慢到十几秒,而离线冷启动那一支在
/// ≈24–30s(`auto_refresh` 启动探活最多 2 次 × 12s)就已经把窗口导航到离线兜底页,
/// 那次导航同样会置位 `MAIN_PAGE_READY` ⇒ 正常慢启动不会被误杀。
const STARTUP_HEALTH_GATE_TIMEOUT_MS: u64 = 60_000;
const STARTUP_HEALTH_GATE_POLL_MS: u64 = 200;
/// F-136:到点后的宽限窗。60s 是"等得够久"的判据,不是"页面绝不会再活过来"的断言 ——
/// 并发构建/冷启动下首屏可能恰好晚到几秒,到点即杀会把正常启动误判成僵尸。
const STARTUP_HEALTH_GATE_GRACE_MS: u64 = 3_000;

/// 宽限窗内二次采样:期间就绪 ⇒ true(不通知、不退出)。
/// 时间推进用注入的 `sleep` 累计,不读墙钟 —— 单测用空 sleep 即可跑完,且不受机器负载影响。
fn grace_window_until_ready(
    grace_ms: u64,
    poll_ms: u64,
    mut ready: impl FnMut() -> bool,
    mut sleep: impl FnMut(u64),
) -> bool {
    let mut waited_ms = 0u64;
    loop {
        if ready() {
            return true;
        }
        if waited_ms >= grace_ms {
            return false;
        }
        sleep(poll_ms);
        waited_ms = waited_ms.saturating_add(poll_ms);
    }
}

/// 置顶巡检线程的采样间隔(毫秒)。
const TOPMOST_WATCHDOG_INTERVAL_MS: u64 = 10_000;

/// 2026-11-18 立(第三道清零点):运行期置顶巡检。
///
/// 前两道分别是「启动时按偏好落地」(`apply_always_on_top`,清掉上个进程/外部残留)
/// 与「回前台时校正」(WindowEvent::Focused 分支)。后者依赖 winit 的焦点事件:外部
/// 工具(DeskPins / PowerToys Always-on-Top / 脚本 `SetWindowPos(HWND_TOPMOST)`)能在
/// 用户**不回前台**的情况下把 `WS_EX_TOPMOST` 打上去,而 tao 那边的 always_on_top
/// 标志账上看不见这一步 —— `set_always_on_top(false)` 的 diff 为空 ⇒ 清不掉,这正是
/// 「默认就在置顶、切其他程序根本看不到」的成因本身。
///
/// 本线程绕开标志账,直接读**真实扩展样式位**(`window_chrome::real_topmost`):
/// 偏好为 false 且实测带 TOPMOST ⇒ 清;取不到句柄 ⇒ `None` = 未判定,一个字不动
/// (不猜,§0.3);偏好为 true ⇒ 同样一个字不动(用户开关是唯一真相源)。
/// 只盯 main:admin 是工具窗,没有这枚开关。
#[cfg(target_os = "windows")]
fn spawn_topmost_watchdog(app: tauri::AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_millis(TOPMOST_WATCHDOG_INTERVAL_MS));
        if load_desktop_prefs(&app).always_on_top {
            continue;
        }
        let Some(window) = app.get_webview_window("main") else {
            continue;
        };
        if window_chrome::real_topmost(&window) == Some(true) {
            log::warn!("[desktop-prefs] 巡检发现外部置顶残留 ⇒ 按用户偏好(不置顶)清除");
            apply_always_on_top(&app, false);
        }
    });
}

/// 票 L7220 P3(2026-10-21 立):把"webview 到底建出来没有"这条判据**后置到事件循环
/// 之后**的执行体 —— 它就是旧 15s 兜底线程的替身。
///
/// 为什么要替身(取证摘要,细节见 `MAIN_PAGE_READY` 头注与 `startup_guard.rs` 模块头注):
/// 旧守卫写成 `app.get_webview_window("main").is_none()` ⇒ 判,而 tauri 2.11 的
/// `CreateWebview` 是异步投递、立即返回 Ok,真失败只在事件循环里写一行 `log::error!`,
/// 窗口仍以 `webviews: []` 注册 ⇒ 这条判据在**目标失效型**下结构上打不中(实测 40 次
/// 启动开火 0 次);而旧兜底线程用 `is_visible()` 问"亮没亮",同一个失效型下那个阻塞
/// getter 永不返回 ⇒ 也静默。两处都判不到的那一段,就是"静默半启动"。
///
/// 现在判据换成唯一还活着的那一头:**主文档加载完成过没有**(`on_page_load` 的 Finished
/// 回调置位)。超时仍为 false ⇒ 这一轮界面永远不会有任何东西可看,按"僵尸实例"处理:
/// 报名 ERROR → 经同一枚通知出口喊到人 → 停掉常驻循环 → 走全仓唯一退出序列。
///
/// ⚠️ 本函数体内**只允许读原子标志**:不得出现任何阻塞式窗口 getter(取 URL 那个
/// `url()` 与取可见性那个 `is_visible()`)。理由不是洁癖:本门要抓的正是"事件循环/
/// 渲染端已经不在"那一型,而在同一型下这两个 getter 永不返回 —— 一个"检测卡死"的探测器
/// 自己卡在卡本身上,等于没有检测。这条由 lib.rs 测试
/// `兜底线程体内不得出现阻塞式窗口getter` 按"从函数签名起做括号配平取体、在体内搜
/// 带前导点的两者"钉住(反向对照:在体内加一处取 URL 的调用即红)。
///
/// 如实登记取舍:摘掉 `show()` 那一腿之后,"页面卡住但窗口在位"那一型不再得到一个
/// 黑窗可看,而是在 60s 后得到一条系统通知 + 进程退出。判据换成不可逆动作,代价就必须
/// 换方向 —— 旧那一腿的语义(绝不黑窗)由 `on_page_load` 点亮那一支单独保住。
fn startup_health_gate(app: tauri::AppHandle) {
    // 隐藏 broker 常驻模式刻意不创建主界面 WebView2（外链点击走停靠预暖池热接管，
    // 用户显式打开主界面时才挂主 webview），因此永远不会有主文档加载事件；
    // 不能按普通启动的 60s 健康门当僵尸杀掉，否则常驻代理一分钟后自杀。
    if hidden_broker_boot_active() {
        log::info!("[desktop] 启动健康门:隐藏 broker 常驻模式跳过主文档健康判定");
        return;
    }
    let start = std::time::Instant::now();
    loop {
        if main_page_ready() {
            return;
        }
        if start.elapsed().as_millis() as u64 >= STARTUP_HEALTH_GATE_TIMEOUT_MS {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(
            STARTUP_HEALTH_GATE_POLL_MS,
        ));
    }
    // F-136:到点先给 3s 宽限,晚到的页面照样按正常启动收口;
    // 宽限窗内仍不亮才判定为僵尸实例。
    if grace_window_until_ready(
        STARTUP_HEALTH_GATE_GRACE_MS,
        STARTUP_HEALTH_GATE_POLL_MS,
        main_page_ready,
        |ms| std::thread::sleep(std::time::Duration::from_millis(ms)),
    ) {
        log::info!(
            "[desktop] 启动健康门:到点后 {STARTUP_HEALTH_GATE_GRACE_MS}ms 宽限窗内主文档加载完成,\
             按正常启动继续(不通知、不退出)"
        );
        return;
    }
    log::error!(
        "[desktop] 启动健康门:{}s 内主文档从未加载完成(webview 未建成 / 事件循环未消费建窗消息);\
         本进程既不显示也没有可投递的对象,按僵尸实例收口:通知 + 停常驻循环 + 退出。\
         同型判据的历史见 MAIN_PAGE_READY 头注与 startup_guard.rs 模块头注第 1/6 条",
        STARTUP_HEALTH_GATE_TIMEOUT_MS / 1000
    );
    auto_refresh::notify(
        &app,
        "智汇AI",
        "本次启动未能加载界面,已自动退出 —— 请再双击一次图标",
    );
    auto_refresh::request_shutdown();
    exit_application(&app);
}

#[cfg(test)]
mod orphan_guard_scope_tests {
    //! 形状锁(2026-11-18 立,真实事故:装上即静默 exit 0、无窗口无日志)。
    //!
    //! `orphan_guard::install()` 返回的 `OrphanGuard` 持有 kill-on-close 作业句柄,
    //! 该句柄一 CloseHandle 内核就 TerminateJobObject 掉组内全部进程 —— 组里只有本进程。
    //! 原写法把它绑在 `#[cfg(windows)] { … }` 的块作用域里,于是那个右大括号一到就自杀,
    //! 表现为"双击毫无反应、日志一行不写"。本条钉住两件事:绑定行必须是 `run()` 内
    //! 4 空格缩进(函数作用域),且它的上一个非空行不得是块开始 `{`。
    const SRC: &str = include_str!("lib.rs");

    #[test]
    fn install_binding_stays_in_run_function_scope() {
        // 取**最后一处**出现:本条测试自己体内就写着同一段字面量(位置靠前),
        // 真绑定在 `run()` 里(位置靠后);用 `find` 会命中测试源码本身(实测踩过,
        // 报出来的缩进是 `.find("` 那一行)。
        let idx = SRC
            .rfind("let _orphan_guard = orphan_guard::install();")
            .expect("orphan_guard 绑定不见了 —— 若已重构,本条判据必须同笔改写而不是删掉");
        let line_start = SRC[..idx].rfind('\n').map(|p| p + 1).unwrap_or(0);
        assert_eq!(
            &SRC[line_start..idx],
            "    ",
            "绑定必须留在 run() 的函数作用域(4 空格缩进);缩进变化说明它又被挪进了别的块"
        );
        let prev_line = SRC[..line_start.saturating_sub(1)]
            .lines()
            .rev()
            .find(|l| !l.trim().is_empty())
            .unwrap_or("");
        assert_ne!(
            prev_line.trim(),
            "{",
            "绑定不得被包进任何块 —— 块结束即 CloseHandle ⇒ kill-on-close 自杀,进程无日志退出"
        );
    }
}

#[cfg(test)]
mod grace_window_tests {
    use super::grace_window_until_ready;
    #[test]
    fn grace_window_second_sample_ready_returns_true() {
        let mut samples = 0;
        let got = grace_window_until_ready(3_000, 200, || {
            samples += 1;
            samples >= 2
        }, |_| {});
        assert!(got, "宽限窗内第二次采样就绪 ⇒ true(不通知不退出)");
    }

    #[test]
    fn grace_window_never_ready_returns_false() {
        let mut sleeps = 0;
        let got = grace_window_until_ready(3_000, 200, || false, |_| sleeps += 1);
        assert!(!got, "整个宽限窗内始终不就绪 ⇒ false(走僵尸实例收口)");
        assert_eq!(sleeps, 15, "3s / 200ms = 15 步");
    }

    #[test]
    fn grace_window_immediately_ready_returns_true() {
        let mut slept = false;
        let got = grace_window_until_ready(3_000, 200, || true, |_| slept = true);
        assert!(got);
        assert!(!slept, "首次采样就绪不得再空等");
    }
}

#[cfg(test)]
mod master_float_base_tests {
    use super::web_base_from;
    use tauri::Url;

    fn u(s: &str) -> Url {
        s.parse().expect("测试用 URL 必须合法")
    }

    #[test]
    fn env_override_wins_and_trims_slash() {
        let got = web_base_from(Some(" https://preview.example.com/ "), None, None);
        assert_eq!(got, "https://preview.example.com");
    }

    #[test]
    fn live_origin_beats_localhost_fallback() {
        // 生产薄壳:主窗在 https://aizhs.top/portal ⇒ 悬浮窗必须同源,
        // 而不是旧实现里写死的 127.0.0.1:8801(真实用户机上没人监听)。
        let got = web_base_from(None, Some(u("https://aizhs.top/portal?x=1")), None);
        assert_eq!(got, "https://aizhs.top");
    }

    #[test]
    fn placeholder_pages_fall_through_to_configured_then_localhost() {
        let got = web_base_from(None, Some(u("http://offline.localhost/index.html")), None);
        assert_eq!(got, "http://127.0.0.1:8801");
        let got = web_base_from(
            None,
            Some(u("http://tauri.localhost/")),
            Some(u("https://aizhs.top/")),
        );
        assert_eq!(got, "https://aizhs.top", "占位页不得冒充站点,要退到配置初始 URL");
    }

    #[test]
    fn non_http_scheme_is_ignored() {
        let got = web_base_from(None, Some(u("about:blank")), None);
        assert_eq!(got, "http://127.0.0.1:8801");
    }
}

/// 重启应用(2026-07-31 立,updater 安装完成后调用)。
/// Tauri 2 标准 API `app.restart()`:终止当前进程并以新进程拉起同路径可执行文件。
/// 用于 updater 下载安装完毕后让新版本立即生效,无需用户手动关闭再打开。
#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
    // 持久化窗口状态后再重启,避免重启后窗口位置丢失
    let _ = save_window_state(Some("main".to_string()), app.clone());
    let _ = save_window_state(Some("admin".to_string()), app.clone());
    app.restart();
}

/// 唤起 / 创建 admin 窗口(2026-07-25 立,供前端 menu dispatcher 调用)。
/// admin 已存在则 show + focus;否则按 tauri.conf.json admin 配置新建。
/// 2026-07-27 立:新建后恢复 admin 窗口上次位置/尺寸(若有保存)+ 添加窗口阴影。
#[tauri::command]
async fn open_admin_window(app: tauri::AppHandle) -> Result<(), String> {
    if silent_launch_requested() {
        log::info!("[window-show] site=admin_existing silent_launch=1 ⇒ 拒绝显示管理后台窗口");
        return Ok(());
    }
    if let Some(window) = app.get_webview_window("admin") {
        log::info!("[window-show] site=admin_existing trigger=前端 menu dispatcher 调 open_admin_window(admin 已存在分支,label=admin)");
        let _ = window.show();
        let _ = window.set_focus();
        return Ok(());
    }
    use tauri::{WebviewUrl, WebviewWindowBuilder};
    let app_name = localized_app_name();
    // 2026-09-17 薄壳化配套修复:admin 窗口原用 WebviewUrl::App("admin"),
    // 薄壳后 frontendDist 改为 src-tauri/shell(仅占位页),App 路径会解析为不存在的
    // shell/admin → 空白窗口。改为加载线上管理后台同源页面。
    let admin_url = std::env::var("IHUI_ADMIN_URL")
        .unwrap_or_else(|_| "https://aizhs.top/admin".to_string());
    let _admin_window = WebviewWindowBuilder::new(&app, "admin", WebviewUrl::External(
        admin_url.parse().map_err(|e| format!("admin url: {e}"))?,
    ))
    .title(&format!("{} 管理后台", app_name))
    .inner_size(1280.0, 820.0)
    .min_inner_size(1200.0, 720.0)
    .resizable(true)
    .center()
    .decorations(false)
    .shadow(true)
    // HTML 窗控按钮的隐藏 CSS 改由 app 级 on_page_load 动态注入:只有 Rust 侧确认
    // DWM 原生按钮启用成功后才隐藏,避免 DWM 失败时网页按钮也被无条件藏掉(2026-10-18)。
    .build()
    .map_err(|e| e.to_string())?;
    // 先恢复 admin 窗口上次位置/尺寸(若有保存),几何稳定后再启用原生窗控 ——
    // 顺序反了 DWM 会把按钮几何绑在初始 1280x820 上,restore 后按钮错位不绘制
    // (2026-10-18 真机实测,见 window_chrome 模块头)。
    let _ = restore_window_state(Some("admin".to_string()), app.clone());
    // 2026-10-17:admin 窗同样启用 DWM 原生窗控按钮(与 main 窗一致)。
    window_chrome::enable_native_caption_buttons(&_admin_window);
    Ok(())
}

/// 唤起 / 切换 AI 总管悬浮窗(2026-12-04 立)。
///
/// 为什么是独立窗口而不是「主窗口 + 展开侧边栏」:用户要的是「随时能问一句、不打断
/// 手上这件事」。主窗口 1520×940 一弹出来就盖满屏,问完还得自己收回去;悬浮窗
/// 420×640 常驻置顶,问完再点一下就收起,工作流不断。
///
/// 语义与托盘/热键一致:已存在且可见 ⇒ 收起(切换);已存在但不可见 ⇒ 显示;
/// 不存在 ⇒ 按配置新建。窗口关闭走 hide 而不是销毁,下次唤起是秒开。
fn toggle_master_float(app: &tauri::AppHandle) -> Result<(), String> {
    if silent_launch_requested() {
        log::info!("[window-show] site=master_float silent_launch=1 ⇒ 拒绝显示 AI 总管悬浮窗");
        return Ok(());
    }
    if let Some(window) = app.get_webview_window("master-float") {
        let visible = window.is_visible().unwrap_or(false);
        if visible {
            let _ = window.hide();
            log::info!("[window-show] site=master_float_hide trigger=用户再次唤起 AI 总管悬浮窗(已可见 ⇒ 收起)");
        } else {
            let _ = window.show();
            let _ = window.set_focus();
            log::info!("[window-show] site=master_float_show trigger=用户唤起 AI 总管悬浮窗(已存在 ⇒ 显示)");
        }
        return Ok(());
    }
    use tauri::{WebviewUrl, WebviewWindowBuilder};
    // 与主窗口同源:桌面端加载的是本机 web 服务,悬浮窗只是同一份前端的另一个入口。
    //
    // 判定序(2026-12-04 收口,与 `desktop_agent_bridge::api_base` 同一条教训):
    // 旧实现只有 `IHUI_WEB_URL` 与硬编码 `127.0.0.1:8801` 两档,而生产启动链路
    // 从不设该环境变量 ⇒ 真实用户机上悬浮窗一直打本机 8801(没人监听)= 白窗。
    // 1. `IHUI_WEB_URL` 显式覆盖(本地联调);
    // 2. 主窗**当前**站点 origin(生产薄壳 = https://aizhs.top,dev = localhost:8801);
    // 3. 配置初始 URL(启动早期活 URL 还是 about:blank 时的真源);
    // 4. 本机 dev 兜底。
    let base = master_float_base(app);
    let url = format!("{}/master-float", base.trim_end_matches('/'));
    let window = WebviewWindowBuilder::new(
        app,
        "master-float",
        WebviewUrl::External(url.parse().map_err(|e| format!("master float url: {e}"))?),
    )
    .title("AI 总管")
    .inner_size(420.0, 640.0)
    .min_inner_size(360.0, 480.0)
    .resizable(true)
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .shadow(true)
    .build()
    .map_err(|e| e.to_string())?;
    let _ = window.show();
    let _ = window.set_focus();
    log::info!("[window-show] site=master_float_create trigger=用户唤起 AI 总管悬浮窗(新建 url={url})");
    Ok(())
}

/// 悬浮窗该打哪个站点 —— 与主窗同源的唯一判定点(见 [`toggle_master_float`] 头注)。
///
/// 生产薄壳下主窗是 `https://aizhs.top/`,悬浮窗必须同源,否则会打成
/// `127.0.0.1:8801` 这种只在本机开发机才存在的地址(真实用户机上 = 白窗)。
fn master_float_base(app: &tauri::AppHandle) -> String {
    let live = app.get_webview_window("main").and_then(|w| w.url().ok());
    web_base_from(
        std::env::var("IHUI_WEB_URL").ok().as_deref(),
        live,
        crate::auto_refresh::configured_main_window_url(app.config()),
    )
}

/// [`master_float_base`] 的纯函数内核(便于单测钉住判定序)。
fn web_base_from(
    env_base: Option<&str>,
    live: Option<tauri::Url>,
    configured: Option<tauri::Url>,
) -> String {
    if let Some(v) = env_base {
        let v = v.trim().trim_end_matches('/');
        if !v.is_empty() {
            return v.to_string();
        }
    }
    for url in [live, configured].into_iter().flatten() {
        if matches!(url.scheme(), "http" | "https")
            && !crate::auto_refresh::is_placeholder_page(&url)
        {
            return url.origin().ascii_serialization();
        }
    }
    if cfg!(debug_assertions) {
        // 开发态(tauri dev / 本地联调)兜底仍指本机后端。
        "http://127.0.0.1:8801".to_string()
    } else {
        // 2026-12-09 立:发布态绝不再回落 127.0.0.1 ——
        // 真实用户机没有本机后端;且 .aizhs.top 的 httpOnly 登录 cookie 与本机域不匹配
        // (实测表现就是"界面永远请先登录 + native 拿不到票")。
        "https://www.aizhs.top".to_string()
    }
}

/// 返回托盘菜单 8 项的本地化文案(5 语言全配,与 web 端 i18n 对齐)。
/// 2026-07-29 扩充:新增对话/切换主题/打开设置/检查更新,emit 事件给前端处理。
/// 2026-11-11 新增第 8 项「AI 客户端一键切号」:操作员专属,默认不在菜单里
/// (见 desktop_prefs::default_tray_menu_items),下标 7 必须与登记表的 label_index 对齐。
/// 2026-11-18 新增「窗口置顶(切换)」(下标 6,排在「检查更新」之后、「退出」之前):
/// 托盘是**不依赖远程前端**的入口 —— 桌面端加载的是线上页,图钉按钮要等前端发版才可见,
/// 而"用户自己能决定置不置顶"这件事必须当场可用,所以两条入口并行(同一枚偏好、
/// 同一枚 apply_always_on_top,不是两套实现)。i18n:五语言各一条中性文案(切换语义),
/// 状态由窗口行为即时体现(点一下立刻置顶/取消),不在文案里嵌"当前:开/关"。
/// 2026-11-26 新增第 10 项「本机执行器」(下标 9):勾选态 = 本机常驻执行器在跑,
/// 点击 = 起/停。托盘是不开窗也能看到"手机派单有没有人接"的唯一入口。
/// 2026-12-04 新增第 11 项「AI 总管」(下标 10):托盘既然是不依赖远程前端的入口,
/// 总管这个"应用总入口"就该在最前 —— 与桌面全局热键 Ctrl+Shift+U 投同一个动作。
fn tray_menu_labels() -> [&'static str; 11] {
    match get_system_locale() {
        AppLocale::ZhCn => [
            "新建对话", "显示主窗口", "隐藏主窗口", "切换主题", "打开设置", "检查更新",
            "窗口置顶(切换)", "退出", "AI 客户端一键切号", "本机执行器", "AI 总管",
        ],
        AppLocale::ZhTw => [
            "新建對話", "顯示主視窗", "隱藏主視窗", "切換主題", "開啟設定", "檢查更新",
            "視窗置頂(切換)", "結束", "AI 客戶端一鍵切號", "本機執行器", "AI 總管",
        ],
        AppLocale::Ko => [
            "새 대화", "메인 창 표시", "메인 창 숨기기", "테마 전환", "설정 열기", "업데이트 확인",
            "항상 위에 표시(전환)", "종료", "AI 클라이언트 원클릭 계정 전환", "로컬 실행기", "AI 총괄",
        ],
        AppLocale::Ja => [
            "新規会話", "メインウィンドウを表示", "メインウィンドウを隠す", "テーマ切替", "設定を開く", "更新確認",
            "常に最前面(切替)", "終了", "AIクライアント ワンクリック切替", "ローカル実行機", "AI 総管",
        ],
        AppLocale::En => [
            "New Chat", "Show Main Window", "Hide Main Window", "Toggle Theme", "Open Settings", "Check for Updates",
            "Always on Top (toggle)", "Quit", "AI Client: One-Click Account Switch", "Device Executor", "AI Master",
        ],
    }
}

/// 构建系统托盘(菜单项与分隔线由 `desktop-behavior.json` 的 `tray_menu_items` 决定;
/// 2026-12-15 起默认只有「退出」一项 —— 其余十项在 设置 → 偏好设置 →「桌面行为」里勾选)。
/// 2026-07-29 扩充:emit 事件给前端处理业务逻辑(新建对话/主题/设置),检查更新调 updater。
/// 2026-09-28 改版:菜单按偏好顺序从登记表 `TRAY_MENU_ITEMS` 构建,不再手列 7 个 builder;
/// 左键语义按 `tray_single_click`。判据(哪些 id 合法、quit 必须在)只有一份,在 desktop_prefs。
fn build_tray(app: &tauri::AppHandle) -> Result<(), String> {
    let labels = tray_menu_labels();
    let prefs = load_desktop_prefs(app);
    let mut menu_builder = MenuBuilder::new(app);
    let mut previous_group: Option<u8> = None;
    // G4(2026-11-26):「本机执行器」是勾选态菜单项(勾 = 常驻执行器在跑)。
    // 句柄要交给 device_executor 保存,点击/15s 对齐都靠它改 checked。
    let mut executor_item: Option<tauri::menu::CheckMenuItem<tauri::Wry>> = None;
    // 2026-12-15:原先此处硬插入一项「设为默认浏览器」(不受 tray_menu_items 控制),
    // 已按李总定档迁到 设置 → 偏好设置 →「桌面行为」卡(Rust 侧命令不变:
    // default_browser_register / default_browser_open_settings / default_browser_status)。
    // 托盘从此只呈现偏好里勾选的项,没有"改不掉的固定项"。
    for id in &prefs.tray_menu_items {
        let Some(item) = tray_menu_item(id) else {
            // normalize 已把未知 id 丢掉,走到这里说明登记表与判据漂了 —— 喊出来,
            // 而不是静默少一项(菜单少一项在托盘上是看不出来的)。
            log::error!("[desktop] 托盘菜单项 {id} 查不到登记项,已跳过(不应发生)");
            continue;
        };
        // 分隔线只插在分组变化处:默认档下产出的正是历史那三条(0|1|2|3 组之间)。
        if matches!(previous_group, Some(group) if group != item.group) {
            menu_builder = menu_builder.separator();
        }
        previous_group = Some(item.group);
        if item.id == desktop_prefs::TRAY_MENU_DEVICE_EXECUTOR_ID {
            let running = device_executor::read_status().running;
            let check_item =
                CheckMenuItemBuilder::with_id(format!("tray.{}", item.id), labels[item.label_index])
                    .checked(running)
                    .build(app)
                    .map_err(|e| e.to_string())?;
            menu_builder = menu_builder.item(&check_item);
            executor_item = Some(check_item);
            continue;
        }
        let menu_item =
            MenuItemBuilder::with_id(format!("tray.{}", item.id), labels[item.label_index])
                .build(app)
                .map_err(|e| e.to_string())?;
        menu_builder = menu_builder.item(&menu_item);
    }
    if let Some(check_item) = executor_item {
        device_executor::store_tray_item(app, check_item);
        device_executor::spawn_tray_watch(app);
    }
    let menu = menu_builder.build().map_err(|e| e.to_string())?;

    // 2026-12-15:托盘图标单独烘焙,不再用窗口默认图标。
    // 根因:应用图标是近黑方块(不透明区均值 RGB≈34,33,38),Windows 11 深色任务栏
    // 黑底上等于隐形 —— 用户报「启动后右下角没有托盘图标」,实测图标建了、
    // NotifyIconSettings 里 IsPromoted=1,只是黑图标融进黑底。
    // tray-32.png 由 scripts/make-tray-icon.mjs 生成(浅底 + 深描边,深浅任务栏都可见);
    // 解析失败才回退窗口默认图标,不让图标问题阻断整个托盘。
    let icon = match image::load_from_memory(include_bytes!("../icons/tray-32.png")) {
        Ok(img) => {
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            tauri::image::Image::new_owned(rgba.into_raw(), w, h)
        }
        Err(e) => {
            log::warn!("[desktop] 内嵌托盘图标解码失败({e}),回退窗口默认图标(深色任务栏可能看不见)");
            app.default_window_icon()
                .cloned()
                .ok_or_else(|| "no default window icon".to_string())?
        }
    };
    TrayIconBuilder::with_id(TrayIconId::new("main"))
        .icon(icon)
        .tooltip(localized_app_name())
        .menu(&menu)
        // 左键语义:Menu(默认档)让托盘层自己弹菜单(tauri 侧默认就是 true,这里显式写出来
        // 是为了让这个字段真的被消费到,而不是靠"不调用 setter"来表达);
        // ToggleWindow 关掉左键弹菜单,改由下面的 Click 处理器切窗口显隐。
        .show_menu_on_left_click(matches!(prefs.tray_single_click, TraySingleClick::Menu))
        .on_menu_event(|app, event| {
            if silent_launch_requested() {
                log::info!("[window-show] tray_menu_event silent_launch=1 ⇒ 忽略托盘菜单事件(静默不亮窗)");
                return;
            }
            match event.id().as_ref() {
            // 2026-12-15:「设为默认浏览器」托盘项已迁到设置页(见 desktop-behavior-card),
            // 这条 id 不再进入菜单。Rust 侧能力仍在(command 注册表里三条 default_browser_*),
            // 因此这里不留空分支 —— 菜单里不存在的事件不该被处理。
            "tray.master" => {
                // 2026-12-04:托盘入口直接唤起悬浮窗 —— 用户要的是「随手问一句」,
                // 不该被拽进 1520×940 的主窗口。切换语义(可见即收起)由 toggle 负责。
                if let Err(e) = toggle_master_float(app) {
                    log::warn!("[window-show] toggle master float failed: {e}");
                    // 悬浮窗起不来(比如端口没起)时回落主窗口,不让这一下点了等于没点
                    deliver_tray_action(app, "master");
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
            "tray.new_chat" => {
                // 动作统一走闸门投递(渲染端未就绪则入队,就绪后补投);窗口显隐与投递解耦
                deliver_tray_action(app, "new_chat");
                tray_reveal_main_window(
                    app,
                    "tray_menu_new_chat",
                    "用户点托盘菜单「新建对话」",
                );
            }
            "tray.show" => {
                tray_reveal_main_window(app, "tray_menu_show", "用户点托盘菜单「显示主窗口」");
            }
            "tray.hide" => {
                let _ = hide_main_window(app);
            }
            "tray.theme" => {
                deliver_tray_action(app, "toggle_theme");
                tray_reveal_main_window(app, "tray_menu_theme", "用户点托盘菜单「切换主题」");
            }
            "tray.settings" => {
                deliver_tray_action(app, "open_settings");
                tray_reveal_main_window(app, "tray_menu_settings", "用户点托盘菜单「设置」");
            }
            "tray.update" => {
                // G-698:托盘→前端检查链发起前推进更新检查世代 —— 静默链
                // (auto_refresh::check_app_update)若有在飞的下载/结果回调,
                // 按 checkId 作废;新检查一旦开始,旧回调没有消费价值。
                auto_refresh::invalidate_inflight_update_checks();
                // 动作走闸门投递:检查更新是"点了就该有反馈"的动作,冷启动期丢失尤其明显
                deliver_tray_action(app, "check_update");
                tray_reveal_main_window(
                    app,
                    "tray_menu_update",
                    "用户点托盘菜单「检查更新」",
                );
            }
            "tray.always_on_top" => {
                // 2026-11-18 立:托盘入口的窗口置顶开关(用户诉求"能自己决定置不置顶")。
                // 与前端图钉按钮共用同一枚偏好、同一个 `apply_always_on_top` ——
                // `write_desktop_prefs` 内部已在值变化时落地并落盘(见该函数注释),
                // 这里不重复调用,避免两处各自 set_always_on_top 叠时序。
                let next_enabled = !load_desktop_prefs(app).always_on_top;
                let _ = write_desktop_prefs(
                    app,
                    DesktopPrefsPatch { always_on_top: Some(next_enabled), ..Default::default() },
                );
                log::info!(
                    "[desktop-prefs] site=tray_menu_always_on_top \
                     trigger=用户点托盘菜单「窗口置顶(切换)」 ⇒ always_on_top={next_enabled}"
                );
            }
            // G4:托盘开关本机常驻执行器(勾选态由 device_executor 的 15s 对齐循环维持)
            "tray.device_executor" => {
                log::info!(
                    "[device-executor] site=tray_menu_device_executor trigger=用户点托盘菜单「本机执行器」"
                );
                device_executor::toggle_from_tray(app);
            }
            "tray.quit" => {
                // 2026-09-27 改:托盘「退出」= **立即退出**,不再把决定权交给前端。
                //
                // 原设计(2026-07-31)是"emit 给前端 → 前端查更新/装更新 → 回头调 quit_app"。
                // 它的代价被真机量出来两次:① 前端那条链可以完全不被接住(监听注册竞态),
                // 而 Rust 单方面在等 —— 先是无上限地等(用户报「永远退不掉」),改成 120s
                // 又被驳回「点了退出还得等 128 秒?那这按钮的意义是什么」;② 遮罩写着
                // 「检查更新」却从不报有没有更新,是一个不给答案的中间步骤。
                //
                // 撤掉这条链**不丢更新能力**:启动有静默检查(use-updater 的 silent check),
                // 托盘另有独立「检查更新」项,那条会明确报 已是最新 / 失败 / 可安装。
                //
                // 兜底仍然"先武装、后干活":save_window_state 会访问 store 与窗口几何,
                // 任一卡住都不该把"退出"这件事一起带走 —— 这条顺序由 exit_application 保证。
                exit_application(app);
            }
            "tray.relay_switch" => {
                // 操作员专属入口:默认不在菜单里(desktop_prefs::default_tray_menu_items),
                // 操作员在自己机器的 desktop-behavior.json 里加 "relay_switch" 才出现。
                //
                // 去向是 **Rust 主进程直接拉起控制台**跑仓内切号器 —— 不经 webview、
                // 不经 IPC、不给线上页任何新权限。这正是 2026-11-06 BUG-17 加固的同一个
                // 方向:高危动作只允许由本机用户直接触发,不允许远程页(含任意 XSS)直调。
                log::info!(
                    "[relay] site=tray_menu_relay_switch trigger=用户点托盘菜单「AI 客户端一键切号」"
                );
                spawn_relay_switch(app);
            }
            _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if silent_launch_requested() {
                log::info!("[window-show] tray_icon_event silent_launch=1 ⇒ 忽略托盘点击(静默不亮窗)");
                return;
            }
            let app = tray.app_handle();
            match event {
                TrayIconEvent::DoubleClick {
                    button: MouseButton::Left,
                    ..
                } => {
                    // 双击:切换显示/隐藏(仅非 Windows 平台)
                    // 2026-08-16 修复:Windows 双击会先派发 Click(已显示窗口),再派发
                    // DoubleClick,若在此 hide 会把"单击唤起"的窗口隐藏 → 双击永远=隐藏,
                    // 与预期相反。Windows 上保留单击显示行为,双击不额外处理。
                    #[cfg(not(target_os = "windows"))]
                    {
                        if let Some(window) = app.get_webview_window("main") {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                log::info!("[window-show] site=tray_double_click trigger=用户双击托盘图标(非 Windows 平台分支)");
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                    }
                }
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    ..
                } => {
                    // 现读偏好而不是缓存一份:托盘只在建/拆时重建,而偏好可能已被另一个窗口改掉;
                    // 为省一次 <1KB 的 JSON 读引入第二份真相不值得(点一次托盘才读一次)。
                    match load_desktop_prefs(app).tray_single_click {
                        TraySingleClick::Menu => {
                            // 默认档 = 历史行为逐字不动:菜单由托盘层左键弹出;
                            // Windows 习惯再补一步"显示主窗口并聚焦"
                            // macOS 已通过 menu 显示菜单,不重复处理
                            #[cfg(target_os = "windows")]
                            {
                                if let Some(window) = app.get_webview_window("main") {
                                    if window.is_visible().unwrap_or(false) {
                                        let _ = window.set_focus();
                                    } else {
                                        log::info!("[window-show] site=tray_single_click_menu trigger=用户左键单击托盘(左键=弹菜单档,Windows 补一步显示主窗口)");
                                        let _ = window.show();
                                        let _ = window.set_focus();
                                    }
                                } else if cold_shell_plain_main_active() {
                                    reveal_main_window(
                                        app,
                                        "tray_single_click_menu",
                                        "用户左键单击托盘(左键=弹菜单档,Windows 补一步显示主窗口)",
                                    );
                                }
                            }
                        }
                        TraySingleClick::ToggleWindow => {
                            // 用户显式选了"左键当窗口开关"⇒ 全平台生效(这一档的语义就是
                            // 不弹菜单、只切显隐),不再按平台分叉。
                            if let Some(window) = app.get_webview_window("main") {
                                if window.is_visible().unwrap_or(false) {
                                    let _ = hide_main_window(app);
                                } else {
                                    log::info!("[window-show] site=tray_single_click_toggle trigger=用户左键单击托盘(左键=窗口开关档)");
                                    let _ = window.show();
                                    let _ = window.set_focus();
                                }
                            } else if cold_shell_plain_main_active() {
                                reveal_main_window(
                                    app,
                                    "tray_single_click_toggle",
                                    "用户左键单击托盘(左键=窗口开关档)",
                                );
                            }
                        }
                    }
                }
                _ => {}
            }
        })
        .build(app)
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// 托盘「AI 客户端一键切号」的原生去向:拉起一个**独立控制台窗口**跑仓内切号器。
///
/// 为什么是"拉控制台"而不是"Rust 里跑完再弹结果":切号器本身是交互式的
/// (`scripts/client-oneclick-switch.mjs` 会列出号池让人选号),它需要一张能看见、
/// 能输入的控制台。用 `CREATE_NO_WINDOW`(本仓 checkin_capture 那一路的写法)会把
/// 交互脸一起藏掉,用户只会看到"点了没反应"。
///
/// 为什么落在这里而不是设置页按钮:主窗口/admin 窗口都加载远程 `https://aizhs.top`,
/// `capabilities/default.json` 的 BUG-17 加固(2026-11-06)已把 "spawn 子进程" 一族
/// 移出 remote 授权面 —— 理由写明是"线上页(含任意 XSS)可直调"。在 Rust 里 spawn
/// 一个能跑仓内脚本的进程属 RCE 级能力,挂到远程页按钮上等于把那轮 P0 加固反向推翻。
/// 托盘点击是**本机用户的直接操作**,由 Rust 主进程自己处理,不经过 webview,
/// 因此不构成新的远程攻击面。
#[cfg(target_os = "windows")]
fn spawn_relay_switch(app: &tauri::AppHandle) {
    use std::os::windows::process::CommandExt;

    // CREATE_NEW_CONSOLE:切号器要一张自己的控制台(交互式选号),不能复用/隐藏。
    const CREATE_NEW_CONSOLE: u32 = 0x0000_0010;

    let Some(repo) = resolve_relay_repo() else {
        notify_relay_unavailable(
            app,
            "未找到 IHUI-AI 仓库。\n\n\
             这个入口只对操作员机有效:需要本机存在 IHUI-AI 仓库\
             (含 scripts/client-oneclick-switch.cmd),并已 pnpm install。\n\n\
             可用环境变量 IHUI_AI_REPO 显式指定仓库根目录。",
        );
        return;
    };
    let script = repo.join("scripts").join("client-oneclick-switch.cmd");
    // 定位时已校验过存在性;这里再判一次是防"两次判断之间被删"(TOCTOU)。
    // 失败要说得出是哪条路径,而不是让 cmd 自己弹"系统找不到指定的路径"。
    if !script.is_file() {
        notify_relay_unavailable(app, &format!("切号器入口不存在:\n{}", script.display()));
        return;
    }

    let mut cmd = std::process::Command::new("cmd");
    cmd
        // `/d` 关掉 AutoRun:`HKCU\Software\Microsoft\Command Processor\AutoRun`(以及
        // HKLM 同名项)里的命令会在 `/c` 之前先执行 —— 企业登录脚本/环境改造常这么做。
        // 托盘这一下是本机特权动作(拉起一个能改客户端登录态的脚本),不能让一段与本动作
        // 无关的注册表钩子先跑。缺了 `/d` 在干净机器上也能用,但那是"恰好没人配 AutoRun"。
        .arg("/d")
        .arg("/c")
        .arg(&script)
        // 工作目录必须是仓库根:切号器内部按相对路径找 .mjs 与 apps/api 的脚本。
        .current_dir(&repo)
        .creation_flags(CREATE_NEW_CONSOLE);
    match cmd.spawn() {
        Ok(child) => log::info!(
            "[relay] 已拉起切号器 pid={} repo={} script={}",
            child.id(),
            repo.display(),
            script.display()
        ),
        Err(e) => notify_relay_unavailable(
            app,
            &format!(
                "拉起切号器失败:{e}\n\n仓库:{}\n入口:{}",
                repo.display(),
                script.display()
            ),
        ),
    }
}

/// 非 Windows 平台:本仓桌面端只发 Windows 包,但 lib 是全平台编译单元 ——
/// 这里给显式"未支持",而不是让调用点落进 cfg 空洞(那会变成编译错误)。
#[cfg(not(target_os = "windows"))]
fn spawn_relay_switch(app: &tauri::AppHandle) {
    notify_relay_unavailable(app, "「AI 客户端一键切号」目前只支持 Windows。");
}

/// 定位 IHUI-AI 仓库根:只返回**确实含切号器入口**的目录,判不出返回 None。
///
/// 顺序(与 CLI 的 `ihui relay --repo` 同一套优先级,便于两边互证):
/// 1. 环境变量 `IHUI_AI_REPO`(操作员显式指定)
/// 2. 从当前 exe 逐级上溯 —— 覆盖开发/构建布局(target/debug → src-tauri → desktop → repo)
/// 3. 机器上的常见位置(`%USERPROFILE%\IHUI-AI`、exe 所在盘根下的 `IHUI-AI`)
///
/// 每一档都**必须**验到 `scripts/client-oneclick-switch.cmd` 真的在,不靠"目录名像"猜 ——
/// 猜错的代价是把用户丢进一个空控制台,比不响应更难查。
fn resolve_relay_repo() -> Option<std::path::PathBuf> {
    let is_repo = |dir: &std::path::Path| -> bool {
        dir.join("scripts")
            .join("client-oneclick-switch.cmd")
            .is_file()
    };

    if let Ok(raw) = std::env::var("IHUI_AI_REPO") {
        let p = std::path::PathBuf::from(raw);
        if is_repo(&p) {
            return Some(p);
        }
        log::warn!(
            "[relay] IHUI_AI_REPO 指向的目录没有切号器入口:{}",
            p.display()
        );
    }

    if let Ok(exe) = std::env::current_exe() {
        let mut cursor = exe.parent().map(|p| p.to_path_buf());
        // 6 层足够覆盖 target/debug|release → src-tauri → apps/desktop → apps → repo;
        // 不设无上限循环 —— 上溯到盘根再找只是在做无用 stat。
        for _ in 0..6 {
            let Some(dir) = cursor else { break };
            if is_repo(&dir) {
                return Some(dir);
            }
            cursor = dir.parent().map(|p| p.to_path_buf());
        }
    }

    let mut candidates: Vec<std::path::PathBuf> = Vec::new();
    // 2026-12-30:生产客户端常装在 D:\software\...，exe 所在盘根找不到仓库时，
    // 再试系统盘根（系统盘由 SystemDrive 现读，不写死盘符；操作员仓库在当前机 C:\IHUI-AI）。
    if let Ok(system_drive) = std::env::var("SystemDrive") {
        let candidate = std::path::PathBuf::from(format!(
            "{}\\",
            system_drive.trim_end_matches('\\')
        ))
        .join("IHUI-AI");
        if !candidates.contains(&candidate) {
            candidates.push(candidate);
        }
    }
    if let Ok(home) = std::env::var("USERPROFILE") {
        candidates.push(std::path::PathBuf::from(home).join("IHUI-AI"));
    }
    // 兜底:exe 所在驱动器的根目录下 IHUI-AI(如 <盘符>:\IHUI-AI)。
    // 不写死盘符 —— 项目搬到哪个盘的盘根都能命中;上面两层已覆盖深层布局。
    if let Ok(exe) = std::env::current_exe() {
        // ancestors() 的最后一项才是真正的盘根(C:\ 或 UNC \\server\share)。
        // 不能用 components().next() 的盘符前缀("C:")—— Path::new("C:").join("IHUI-AI")
        // 在 Windows 上是 drive-relative 的 "C:IHUI-AI",相对于 C 盘当前目录,永远不命中盘根。
        if let Some(drive_root) = exe.ancestors().last() {
            let candidate = drive_root.join("IHUI-AI");
            if !candidates.contains(&candidate) {
                candidates.push(candidate);
            }
        }
    }
    candidates.into_iter().find(|p| is_repo(p))
}

/// 把"为什么没反应"说清楚:托盘上的静默失败等于"点了没用",用户无从下手。
///
/// 用非阻塞 `show` 而不是 `blocking_show`:本函数从托盘菜单事件回调里跑,
/// 那条链在主线程上;`blocking_show` 要等主线程把对话框跑起来,从主线程调用就是自锁。
fn notify_relay_unavailable(app: &tauri::AppHandle, detail: &str) {
    use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
    log::warn!("[relay] {detail}");
    app.dialog()
        .message(detail)
        .title("AI 客户端一键切号")
        .kind(MessageDialogKind::Warning)
        .show(|_| {});
}

/// 托盘常驻本地配置(2026-09-02 #2 立,存于 <app_config_dir>/tray-settings.json)。
/// - always_visible:用户开关,"托盘图标常驻任务栏"(默认开)。
/// - promoted_keys:已处理过的 NotifyIconSettings 注册表键名(hash,纯数字字符串)。
///   每个键只在首次出现时自动写一次 IsPromoted=1;之后用户在任务栏设置里
///   手动隐藏该图标的选择会被永久尊重(不再每次启动强制拉回)。
///   键级粒度优于 exe 级:同一 exe 可能同时存在多条历史/当前身份键,
///   exe 级记录会把"另一条新键"误判为已处理而永远跳过(2026-09-02 修复)。
///   旧版 exe 尾段记录(promoted_identities)反序列化时被 serde 忽略作废,自动迁移。
#[cfg(target_os = "windows")]
#[derive(serde::Deserialize, serde::Serialize, Clone)]
#[serde(default)]
struct TraySettings {
    always_visible: bool,
    #[serde(default)]
    promoted_keys: Vec<String>,
}

// 手写 Default:bool 的派生 Default 是 false,会导致默认开关被静默关闭(2026-09-02 修复)
#[cfg(target_os = "windows")]
impl Default for TraySettings {
    fn default() -> Self {
        Self { always_visible: true, promoted_keys: Vec::new() }
    }
}

#[cfg(target_os = "windows")]
fn tray_config_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("tray-settings.json"))
}

/// 读取托盘常驻配置,缺失/损坏时回退默认值(always_visible=true)。
#[cfg(target_os = "windows")]
fn load_tray_settings(app: &tauri::AppHandle) -> TraySettings {
    let Some(path) = tray_config_path(app) else { return TraySettings::default() };
    std::fs::read(&path)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}

/// 写回托盘常驻配置(目录不存在则创建)。
/// F-085:本函数没有 IPC 调用方(唯一出口是设置落盘),失败无法回给前端 ——
/// 因此必须按 error 级别喊出来,不能静默当成成功。
#[cfg(target_os = "windows")]
fn save_tray_settings(app: &tauri::AppHandle, settings: &TraySettings) {
    let Some(path) = tray_config_path(app) else { return };
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    match serde_json::to_vec_pretty(settings) {
        Ok(bytes) => {
            if let Err(e) = std::fs::write(&path, bytes) {
                log::error!("[desktop] save tray settings failed(无 IPC 出口): {}", e);
            }
        }
        Err(e) => log::error!("[desktop] serialize tray settings failed(无 IPC 出口): {}", e),
    }
}

/// 扫描 Win11 注册表 NotifyIconSettings,按 ExecutablePath 尾段匹配本应用托盘身份
/// (dev 的 ihui-desktop.exe 与安装版 IHUI AI.exe 都算),把 IsPromoted 写为 target
/// (1=任务栏常驻 / 0=收入右下角隐藏溢出区)。
///
/// 机制(2026-09-02 #2 立):Win11 22H2+ 把"新出现的托盘图标"默认塞进隐藏溢出区,
/// 用户"拖拽出来常驻"的记忆按图标身份存于 `HKCU\Control Panel\NotifyIconSettings\
/// <hash>\IsPromoted`。AUMID + NIF_GUID 已稳定图标身份,但身份首次出现(dev↔安装版、
/// 首次安装、系统清理)时默认仍是隐藏,用户被迫反复手动拖拽——本函数自动补写。
///
/// force=false(启动自动路径):仅处理 promoted_keys 里未记录的新键,
///   每个键只写一次,此后尊重用户手动调整(含手动隐藏)。
/// force=true(设置开关显式操作):忽略记录,全部匹配键强制写 target。
///
/// 返回是否有注册表写盘 —— 有则在主线程移除并重建托盘图标(NIM_DELETE+NIM_ADD),
/// Explorer 在 NIM_ADD 时读取 IsPromoted,立即生效,无需重启 Explorer。
/// Windows 10 / Win11 22H2 之前无此键,静默跳过(仅靠 GUID 身份记忆,拖拽一次即持久)。
#[cfg(target_os = "windows")]
fn apply_tray_promotion(app: &tauri::AppHandle, target: u32, force: bool) -> bool {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE};
    use winreg::RegKey;

    // 0) 开关关闭且非显式强制 → 不做任何事
    let mut settings = load_tray_settings(app);
    if !force && !settings.always_visible {
        return false;
    }

    // 1) 候选身份 = dev/安装版二进制名 ∪ 当前进程 exe 名(仅尾段精确匹配,防误伤同名前缀应用)
    let exe = match std::env::current_exe() {
        Ok(p) => p,
        Err(_) => return false,
    };
    let mut candidates: Vec<String> = vec!["ihui-desktop.exe".into(), "ihui ai.exe".into()];
    if let Some(name) = exe.file_name() {
        let n = name.to_string_lossy().to_lowercase();
        if !candidates.contains(&n) {
            candidates.push(n);
        }
    }

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(root) =
        hkcu.open_subkey_with_flags("Control Panel\\NotifyIconSettings", KEY_READ | KEY_SET_VALUE)
    else {
        log::info!("[desktop] NotifyIconSettings not present, skip tray promote (pre-Win11 22H2)");
        return false;
    };

    let mut changed = false;
    for sub in root.enum_keys().flatten() {
        let Ok(entry) = root.open_subkey_with_flags(&sub, KEY_READ | KEY_SET_VALUE) else {
            continue;
        };
        let path = entry
            .get_value::<String, _>("ExecutablePath")
            .map(|p| p.replace('/', "\\").to_lowercase())
            .unwrap_or_default();
        let last_segment = path.rsplit('\\').next().unwrap_or("");
        if !candidates.iter().any(|c| c == last_segment) {
            continue;
        }
        // 尊重用户选择:该注册表键已处理过且非显式强制 → 跳过
        if !force && settings.promoted_keys.iter().any(|k| k == &sub) {
            continue;
        }
        if entry.get_value::<u32, _>("IsPromoted").unwrap_or(0) != target
            && entry.set_value("IsPromoted", &target).is_ok()
        {
            changed = true;
            log::info!("[desktop] tray icon IsPromoted={} written: {} ({})", target, sub, path);
        }
        // 记录已处理键名(幂等去重)
        if !settings.promoted_keys.iter().any(|k| k == &sub) {
            settings.promoted_keys.push(sub.clone());
        }
    }

    if !settings.promoted_keys.is_empty() {
        save_tray_settings(app, &settings);
    }
    changed
}

/// 让「托盘图标存在与否」与 `show_tray_icon` 对齐的唯一出口(2026-09-28 立)。
///
/// 拆掉/重建都必须走主线程:托盘是宿主 UI 对象(Windows 上要建在有消息循环的线程上)。
/// `run_on_main_thread` 是**投递**不是阻塞等待,所以从同步命令(它们自己就跑在主线程)里调用
/// 不会自锁 —— 与 `rebuild_tray_on_main_thread` 历史上同一条路径。
/// show=false 时只移除不重建;菜单变化(show=true)也走这里,因为重建会重新读偏好。
fn apply_tray_visibility(app: &tauri::AppHandle, show: bool) {
    let app = app.clone();
    let result = app.clone().run_on_main_thread(move || {
        let _ = app.remove_tray_by_id("main");
        if !show {
            log::warn!("[desktop-prefs] show_tray_icon=false:已移除托盘图标(关窗语义按 quit)");
            return;
        }
        if let Err(e) = build_tray(&app) {
            log::error!("[desktop] tray rebuild failed: {}", e);
        }
    });
    if let Err(e) = result {
        log::error!("[desktop] 无法在主线程上应用托盘显隐(show={show}): {e}");
    }
}

/// 在主线程移除并重建托盘图标,使注册表 IsPromoted 变更即时生效(2026-09-02 #2 立)。
/// 菜单/事件处理器由 build_tray 全量重建,与启动时行为一致。
/// 2026-09-28:实现并入 apply_tray_visibility(同一件事只留一份)。
#[cfg(target_os = "windows")]
fn rebuild_tray_on_main_thread(app: &tauri::AppHandle) {
    apply_tray_visibility(app, true);
}

/// 后台延迟触发托盘常驻写入(2026-09-02 #2 立,target=1,尊重身份记录与开关)。
/// Explorer 在托盘图标注册后才创建 NotifyIconSettings 条目,首次安装时启动瞬间
/// 条目尚不存在,故延迟扫描两次(1.5s / 6s)覆盖;后续启动条目已存在,首次扫描即命中。
#[cfg(target_os = "windows")]
fn schedule_tray_promote(app: &tauri::AppHandle) {
    let handle = app.clone();
    std::thread::spawn(move || {
        for delay in [Duration::from_millis(1500), Duration::from_millis(6000)] {
            std::thread::sleep(delay);
            if apply_tray_promotion(&handle, 1, false) {
                rebuild_tray_on_main_thread(&handle);
            }
        }
    });
}

// ================== Computer Control 命令(10 个)==================

/// 将字符串键名解析为 enigo Key 枚举。
fn parse_key(key: &str) -> Result<Key, String> {
    match key {
        "Enter" | "Return" => Ok(Key::Return),
        "Tab" => Ok(Key::Tab),
        "Escape" | "Esc" => Ok(Key::Escape),
        "Space" => Ok(Key::Space),
        "Backspace" | "BackSpace" => Ok(Key::Backspace),
        "Delete" | "Del" => Ok(Key::Delete),
        "Control" | "Ctrl" => Ok(Key::Control),
        "Shift" => Ok(Key::Shift),
        "Alt" | "Option" => Ok(Key::Alt),
        "Meta" | "Super" | "Win" | "Command" | "Cmd" => Ok(Key::Meta),
        "Home" => Ok(Key::Home),
        "End" => Ok(Key::End),
        "PageUp" => Ok(Key::PageUp),
        "PageDown" => Ok(Key::PageDown),
        "ArrowUp" | "Up" => Ok(Key::UpArrow),
        "ArrowDown" | "Down" => Ok(Key::DownArrow),
        "ArrowLeft" | "Left" => Ok(Key::LeftArrow),
        "ArrowRight" | "Right" => Ok(Key::RightArrow),
        "F1" => Ok(Key::F1),
        "F2" => Ok(Key::F2),
        "F3" => Ok(Key::F3),
        "F4" => Ok(Key::F4),
        "F5" => Ok(Key::F5),
        "F6" => Ok(Key::F6),
        "F7" => Ok(Key::F7),
        "F8" => Ok(Key::F8),
        "F9" => Ok(Key::F9),
        "F10" => Ok(Key::F10),
        "F11" => Ok(Key::F11),
        "F12" => Ok(Key::F12),
        _ if key.chars().count() == 1 => {
            // 2026-07-22 P0 Round 5:显式 match 防 panic(虽有 count==1 守护,但 unwrap 写法不安全)
            match key.chars().next() {
                Some(ch) => Ok(Key::Unicode(ch)),
                None => Err(format!("Empty key: {}", key)),
            }
        }
        _ => Err(format!("Unknown key: {}", key)),
    }
}

/// 2026-10-31 安全强化第 10 批 R7:电脑控制命令统一闸(2026-12-31 起默认开启,
/// 仅本机桌面端设置页可关闭;高危命令已移出线上页面 IPC 授权面,只走原生桥/本机通道)。
/// 用户在本机设置关闭电脑控制后,原生桥立即停止申报读屏/键鼠动作。
fn computer_control_enabled() -> bool {
    matches!(std::env::var("IHUI_DESKTOP_COMPUTER_CONTROL").as_deref(), Ok("1"))
        || desktop_xiaofang_settings::computer_control_enabled()
}

fn require_computer_control() -> Result<(), String> {
    if computer_control_enabled() {
        Ok(())
    } else {
        Err(
            "电脑控制未启用:请在本机桌面端设置页开启「电脑控制」,或配置 IHUI_DESKTOP_COMPUTER_CONTROL=1 并重启(agent-control 功能需要)"
                .into(),
        )
    }
}

/// 截取指定显示器(可选区域)画面(高敏;需电脑控制总开关开启)
#[tauri::command]
async fn screenshot_screen(
    display_index: Option<usize>,
    region: Option<Vec<f64>>,
) -> Result<ScreenshotResult, String> {
    require_computer_control()?;
    let screens = Screen::all().map_err(|e| e.to_string())?;
    let idx = display_index.unwrap_or(0);
    let screen = screens
        .get(idx)
        .ok_or(format!("Display index {} not found", idx))?;
    let img = if let Some(r) = region {
        if r.len() < 4 {
            return Err("region must be [x, y, w, h]".to_string());
        }
        // 2026-08-16 防御:负值/零尺寸会被截断成 u32 导致回绕成巨大区域,加显式校验
        if r[2] <= 0.0 || r[3] <= 0.0 || r[0] < 0.0 || r[1] < 0.0 {
            return Err(format!(
                "region 必须为屏幕内非负坐标且宽高为正,got [{}, {}, {}, {}]",
                r[0], r[1], r[2], r[3]
            ));
        }
        screen
            .capture_area(r[0] as i32, r[1] as i32, r[2] as u32, r[3] as u32)
            .map_err(|e| e.to_string())?
    } else {
        screen.capture().map_err(|e| e.to_string())?
    };
    let dyn_img = image::DynamicImage::ImageRgba8(img);
    let mut buf = Cursor::new(Vec::new());
    dyn_img
        .write_to(&mut buf, image::ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    let screenshot = base64::engine::general_purpose::STANDARD.encode(buf.into_inner());
    Ok(ScreenshotResult { screenshot })
}

/// 移动鼠标到坐标(absolute=false 时按相对位移)
#[tauri::command]
async fn mouse_move(x: f64, y: f64, absolute: Option<bool>) -> Result<OkResult, String> {
    require_computer_control()?;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let coord = if absolute.unwrap_or(true) {
        Coordinate::Abs
    } else {
        Coordinate::Rel
    };
    enigo
        .move_mouse(x as i32, y as i32, coord)
        .map_err(|e| e.to_string())?;
    Ok(OkResult { ok: true })
}

/// 在坐标处点击鼠标(可指定按键与点击次数)
#[tauri::command]
async fn mouse_click(
    x: f64,
    y: f64,
    button: Option<String>,
    count: Option<u32>,
) -> Result<OkResult, String> {
    require_computer_control()?;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    enigo
        .move_mouse(x as i32, y as i32, Coordinate::Abs)
        .map_err(|e| e.to_string())?;
    let btn = match button.as_deref().unwrap_or("left") {
        "left" => Button::Left,
        "right" => Button::Right,
        "middle" => Button::Middle,
        other => return Err(format!("Unknown button: {}", other)),
    };
    // 2026-07-22 P1 鲁棒性加固:count 上限 10,防止恶意调用方传 1000000 长时间点击
    let n = count.unwrap_or(1).min(10);
    for _ in 0..n {
        enigo
            .button(btn, Direction::Click)
            .map_err(|e| e.to_string())?;
    }
    Ok(OkResult { ok: true })
}

/// 输入文本(单次上限 10000 字符,超限拒收)
#[tauri::command]
async fn keyboard_type(text: String, delay: Option<u64>) -> Result<OkResult, String> {
    require_computer_control()?;
    // 2026-07-22 P1 鲁棒性加固:防止超长 text 卡死 UI
    const MAX_TEXT_LEN: usize = 10000;
    if text.chars().count() > MAX_TEXT_LEN {
        return Err(format!("text too long: max {} chars", MAX_TEXT_LEN));
    }
    // 2026-08-16 加固:delay 无上限 + 同步命令在主线程执行,大 delay(如 5000ms)
    // 可让 UI 假死数小时。单字符间隔上限 100ms,总耗时上限 10s,超出后停止输入
    // (返回成功,避免调用方收到 Err 后重试造成重复输入)。
    const MAX_DELAY_MS: u64 = 100;
    const MAX_TOTAL_MS: u64 = 10_000;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    if let Some(ms) = delay {
        let ms = ms.min(MAX_DELAY_MS);
        if ms > 0 {
            let mut elapsed = 0u64;
            for ch in text.chars() {
                enigo
                    .text(&ch.to_string())
                    .map_err(|e| e.to_string())?;
                if elapsed + ms > MAX_TOTAL_MS {
                    break;
                }
                std::thread::sleep(std::time::Duration::from_millis(ms));
                elapsed += ms;
            }
            return Ok(OkResult { ok: true });
        }
    }
    enigo.text(&text).map_err(|e| e.to_string())?;
    Ok(OkResult { ok: true })
}

/// 滚动滚轮(可先移动到指定坐标再滚)
#[tauri::command]
async fn mouse_scroll(
    delta_y: f64,
    x: Option<f64>,
    y: Option<f64>,
) -> Result<OkResult, String> {
    require_computer_control()?;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    if let (Some(x), Some(y)) = (x, y) {
        enigo
            .move_mouse(x as i32, y as i32, Coordinate::Abs)
            .map_err(|e| e.to_string())?;
    }
    enigo
        .scroll(delta_y as i32, Axis::Vertical)
        .map_err(|e| e.to_string())?;
    Ok(OkResult { ok: true })
}

/// 按下并释放单个按键(键名解析失败即拒)
#[tauri::command]
async fn keyboard_press(key: String) -> Result<OkResult, String> {
    require_computer_control()?;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let k = parse_key(&key)?;
    enigo.key(k, Direction::Click).map_err(|e| e.to_string())?;
    Ok(OkResult { ok: true })
}

/// 按组合键(最多 10 个键,超限拒收)
#[tauri::command]
async fn keyboard_hotkey(keys: Vec<String>) -> Result<OkResult, String> {
    require_computer_control()?;
    // 2026-07-22 P1 鲁棒性加固:防止超多 keys 长时间占用
    if keys.len() > 10 {
        return Err("too many keys: max 10".to_string());
    }
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let parsed: Vec<Key> = keys
        .iter()
        .map(|k| parse_key(k))
        .collect::<Result<_, _>>()?;
    for k in &parsed {
        enigo
            .key(k.clone(), Direction::Press)
            .map_err(|e| e.to_string())?;
    }
    for k in parsed.iter().rev() {
        enigo
            .key(k.clone(), Direction::Release)
            .map_err(|e| e.to_string())?;
    }
    Ok(OkResult { ok: true })
}

/// Windows: winapi(GetForegroundWindow + GetWindowTextW + GetWindowRect + 进程映像名);其他平台未实现。
#[cfg(windows)]
mod active_window_impl {
    use winapi::shared::windef::RECT;
    use winapi::um::handleapi::CloseHandle;
    use winapi::um::processthreadsapi::OpenProcess;
    use winapi::um::winbase::QueryFullProcessImageNameW;
    use winapi::um::winuser::{
        GetForegroundWindow, GetWindowLongW, GetWindowRect, GetWindowTextLengthW,
        GetWindowTextW, GetWindowThreadProcessId, IsZoomed, GWL_EXSTYLE, WS_EX_TOPMOST,
    };

    const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;

    pub fn get() -> Result<super::WindowInfo, String> {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.is_null() {
                return Err("No foreground window".to_string());
            }
            let len = GetWindowTextLengthW(hwnd);
            let mut title_buf: Vec<u16> = vec![0u16; len as usize + 1];
            let written = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
            let title = String::from_utf16_lossy(&title_buf[..written.max(0) as usize]);

            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, &mut pid);
            let app_name = if pid != 0 {
                process_name(pid).unwrap_or_default()
            } else {
                String::new()
            };

            // 2026-08-16:获取前台窗口在屏幕上的矩形 [x, y, width, height]。
            // GetWindowRect 返回屏幕坐标(left/top/right/bottom);最小化窗口的坐标是 -32000,
            // 且 width/height 非正,此时返回占位 [0,0,0,0],避免前端拿到异常坐标。
            let mut rect: RECT = std::mem::zeroed();
            let bounds = if GetWindowRect(hwnd, &mut rect) != 0 {
                let w = rect.right - rect.left;
                let h = rect.bottom - rect.top;
                if w > 0 && h > 0 {
                    [rect.left, rect.top, w, h]
                } else {
                    [0, 0, 0, 0]
                }
            } else {
                [0, 0, 0, 0]
            };

            Ok(super::WindowInfo {
                title,
                app_name,
                window_id: format!("{}", hwnd as usize),
                bounds,
                maximized: IsZoomed(hwnd) != 0,
                topmost: (GetWindowLongW(hwnd, GWL_EXSTYLE) & WS_EX_TOPMOST) != 0,
            })
        }
    }

    /// 给桌面电脑控制按窗口 PID 复用同一套进程映像名提取。
    pub fn process_name_of(pid: u32) -> String {
        process_name(pid).unwrap_or_default()
    }

    /// 通过进程映像路径提取可执行文件名(去 .exe 后缀)。
    fn process_name(pid: u32) -> Result<String, String> {
        unsafe {
            let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if h.is_null() {
                return Err("OpenProcess failed".to_string());
            }
            let mut size: u32 = 1024;
            let mut buf: Vec<u16> = vec![0u16; 1024];
            let ok = QueryFullProcessImageNameW(h, 0, buf.as_mut_ptr(), &mut size);
            CloseHandle(h);
            if ok == 0 {
                return Err("QueryFullProcessImageNameW failed".to_string());
            }
            let path = String::from_utf16_lossy(&buf[..size as usize]);
            let base = path.rsplit(|c| c == '\\' || c == '/').next().unwrap_or(&path);
            if base.len() > 4 && base[base.len() - 4..].eq_ignore_ascii_case(".exe") {
                Ok(base[..base.len() - 4].to_string())
            } else {
                Ok(base.to_string())
            }
        }
    }
}

#[cfg(not(windows))]
mod active_window_impl {
    pub fn get() -> Result<super::WindowInfo, String> {
        Err("active_window only implemented on Windows".to_string())
    }
}

#[cfg(windows)]
pub(crate) fn process_name_for_pid(pid: u32) -> String {
    active_window_impl::process_name_of(pid)
}

#[cfg(not(windows))]
pub(crate) fn process_name_for_pid(_pid: u32) -> String {
    String::new()
}

/// 返回当前前台窗口(标题/进程/句柄)
#[tauri::command]
fn active_window() -> Result<ActiveWindowResult, String> {
    Ok(ActiveWindowResult {
        window: active_window_impl::get()?,
    })
}

/// 桌面电脑控制安全态(模式/急停/接管/可用动作)。
#[tauri::command]
fn computer_control_status() -> serde_json::Value {
    desktop_computer::status_json()
}

/// 用户显式恢复被接管/急停的电脑控制。
#[tauri::command]
fn computer_control_resume() -> serde_json::Value {
    desktop_computer::resume()
}

/// 用户显式急停电脑控制。
#[tauri::command]
fn computer_control_stop() -> serde_json::Value {
    desktop_computer::stop()
}

// ================== 本地文件访问 ==================

#[derive(Serialize)]
struct FileInfo {
    path: String,
    name: String,
    size: u64,
    is_dir: bool,
    extension: String,
}

#[derive(Serialize)]
struct ReadTextResult {
    content: String,
    size: u64,
}

#[derive(Serialize)]
struct ReadBinaryResult {
    base64: String,
    size: u64,
    mime: String,
}

#[derive(Serialize)]
struct DirListResult {
    entries: Vec<FileInfo>,
}

/// 词法规范化路径:解析 `.` / `..`,不做 IO(不存在的路径也能规范化)。
fn normalize_path(p: &std::path::Path) -> std::path::PathBuf {
    use std::path::Component;
    let mut out = std::path::PathBuf::new();
    for comp in p.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other.as_os_str()),
        }
    }
    out
}

/// 路径末段是否为链接(不跟随解析)。
/// `Path::exists()` / `metadata()` 都会跟随链接,悬空链接因此"看起来不存在";
/// 判越界必须改用 `symlink_metadata`(不跟随)。
/// Windows 上 junction / mount point 的 `file_type().is_symlink()` 语义随 std 版本变化,
/// 真判据是 `FILE_ATTRIBUTE_REPARSE_POINT`(0x400):symlink、junction、mount point、
/// 云占位符都带这枚位。宁可多拒(fail closed),不放行"解析不明"的末段。
fn final_component_is_link(p: &std::path::Path) -> std::io::Result<bool> {
    let meta = match std::fs::symlink_metadata(p) {
        Ok(m) => m,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(false),
        Err(e) => return Err(e),
    };
    if meta.file_type().is_symlink() {
        return Ok(true);
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
        if meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
            return Ok(true);
        }
        // 兜底:悬空/不可解析链接的 `metadata()` 会失败而 `symlink_metadata()` 成功,
        // 这一分裂本身就是"末段是链接"的证据(普通文件不会出现这种分裂)。
        if std::fs::metadata(p).is_err() {
            return Ok(true);
        }
    }
    Ok(false)
}

/// 2026-08-16 安全加固:自定义文件命令不受 capabilities 约束(仅约束插件命令),
/// 此前 read/write/list/stat 接受任意路径,webview 被 XSS(应用渲染 LLM 内容)
/// 后可读写/外带用户任意文件。统一限制在 app_data_dir 内。
fn ensure_in_app_data(
    app: &tauri::AppHandle,
    path: &str,
) -> Result<std::path::PathBuf, IpcError> {
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|e| IpcError::internal(format!("app_data_dir 解析失败: {}", e)))?;
    let p = std::path::Path::new(path);
    if !p.is_absolute() {
        // 这两支都是宿主的策略拒绝(安全边界),归 permission 而不是 internal:
        // 前端据此才能区分"这条路径被沙箱挡了"与"宿主坏了"。
        return Err(IpcError::permission(format!("路径必须是绝对路径(拒绝): {}", path)));
    }
    let p_norm = normalize_path(p);
    let app_data_norm = normalize_path(&app_data);
    if !p_norm.starts_with(&app_data_norm) {
        return Err(IpcError::permission(format!(
            "路径不在应用数据目录内(拒绝): {}",
            path
        )));
    }
    // 2026-10-31 安全强化第 14 批(F4 纵深):词法校验不解析 symlink —— app_data
    // 内若出现指向外部的符号链接(需另一攻击链先落 symlink),读写可越界。对已
    // 存在的路径补 canonicalize(解析全部 symlink 分量)后再比前缀;路径不存在
    // (创建场景)上溯最近已存在祖先解析。Windows canonicalize 产出 \\?\ 扩展前缀,两侧同
    // 剥后再比,避免前缀形态失配误拒。
    // 2026-11-12(F-081)加固:
    //   ① 末段必须用 symlink_metadata(不跟随)单独判 —— `exists()` 跟随链接,悬空
    //      链接会被判"不存在"而落进下面的创建分支,而父目录 canonicalize 完全看不出
    //      末段是链接,写入就会在链接目标处新建文件;
    //   ② canonicalize 一律 fail closed:旧实现失败即退回词法比较,等于把"解析不了"
    //      当成"没越界"。
    fn strip_extended_prefix(pb: std::path::PathBuf) -> std::path::PathBuf {
        let s = pb.as_os_str().to_string_lossy().into_owned();
        if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
            return std::path::PathBuf::from(format!(r"\\{}", rest));
        }
        if let Some(rest) = s.strip_prefix(r"\\?\") {
            return std::path::PathBuf::from(rest);
        }
        pb
    }
    if final_component_is_link(&p_norm)
        .map_err(|e| IpcError::from_io("symlink_metadata", &p_norm, e))?
    {
        return Err(IpcError::permission(format!(
            "路径末段是符号链接/junction(拒绝): {}",
            path
        )));
    }
    // app_data 目录首次启动可能尚未创建;建不出来就 fail closed,不退回词法比较。
    std::fs::create_dir_all(&app_data)
        .map_err(|e| IpcError::from_io("create_dir_all(app_data)", &app_data, e))?;
    let base = strip_extended_prefix(
        std::fs::canonicalize(&app_data_norm)
            .map_err(|e| IpcError::from_io("canonicalize(app_data)", &app_data_norm, e))?,
    );
    if p_norm.exists() {
        let real = strip_extended_prefix(
            std::fs::canonicalize(&p_norm)
                .map_err(|e| IpcError::from_io("canonicalize", &p_norm, e))?,
        );
        if !real.starts_with(&base) {
            return Err(IpcError::permission(format!(
                "路径(经符号链接解析)不在应用数据目录内(拒绝): {}",
                path
            )));
        }
    } else {
        // 目标不存在(创建场景):词法前缀挡不住"父目录是符号链接/junction 指向
        // app_data 之外" —— write_text_file 正走这一支。上溯到最近的已存在祖先,
        // canonicalize 解析其真实位置后拼回剩余分量,再比同一份 base 前缀。
        // canonicalize 失败不再放行:解析不了就当作越界拒绝。
        let mut ancestor = p_norm.as_path();
        let mut suffix: Vec<std::ffi::OsString> = Vec::new();
        loop {
            if ancestor.exists() {
                break;
            }
            match ancestor.file_name() {
                Some(name) => suffix.push(name.to_os_string()),
                None => break,
            }
            match ancestor.parent() {
                Some(parent) => ancestor = parent,
                None => break,
            }
        }
        let mut real = strip_extended_prefix(
            std::fs::canonicalize(ancestor)
                .map_err(|e| IpcError::from_io("canonicalize(祖先)", ancestor, e))?,
        );
        for part in suffix.iter().rev() {
            real.push(part);
        }
        if !real.starts_with(&base) {
            return Err(IpcError::permission(format!(
                "路径(父目录经符号链接解析)不在应用数据目录内(拒绝): {}",
                path
            )));
        }
    }
    Ok(p_norm)
}

/// 读取文本文件(UTF-8)。路径仅允许 app_data_dir 内。
/// 2026-11-06 加固:与 read_binary_file 对齐补大小上限,防无界 read_to_string 打爆内存。
const MAX_TEXT_FILE_SIZE: u64 = 50 * 1024 * 1024;

/// 读取应用数据目录内的文本文件(路径 canonicalize 后必须仍在 app data 内)
#[tauri::command]
async fn read_text_file(app: tauri::AppHandle, path: String) -> Result<ReadTextResult, IpcError> {
    // F-084:async 命令里跑同步大 IO 会占满 async worker,其他 IPC 只能排队。
    // 整段(含 ensure_in_app_data 的 canonicalize)挪进阻塞线程池。
    tauri::async_runtime::spawn_blocking(move || {
        let path = ensure_in_app_data(&app, &path)?;
        let metadata =
            std::fs::metadata(&path).map_err(|e| IpcError::from_io("metadata", &path, e))?;
        let size = metadata.len();
        if size > MAX_TEXT_FILE_SIZE {
            return Err(IpcError::permission(format!(
                "file too large: max {}MB ({} bytes), got {} bytes",
                MAX_TEXT_FILE_SIZE / 1024 / 1024,
                MAX_TEXT_FILE_SIZE,
                size
            )));
        }
        let content = std::fs::read_to_string(&path)
            .map_err(|e| IpcError::from_io("read_to_string", &path, e))?;
        Ok(ReadTextResult { content, size })
    })
    .await
    .map_err(|e| IpcError::internal(format!("read_text_file 阻塞任务失败: {}", e)))?
}

/// 读取二进制文件,返回 base64 + MIME(用于图片/附件预览)。路径仅允许 app_data_dir 内。
/// 2026-08-16 加固:限制文件大小上限 50MB,防止大文件 OOM
/// (base64 编码会膨胀约 4/3,GB 级文件会把内存直接打爆)。
const MAX_BINARY_FILE_SIZE: u64 = 50 * 1024 * 1024;

/// 读取应用数据目录内的二进制文件(超大小上限按权限拒绝)
#[tauri::command]
async fn read_binary_file(app: tauri::AppHandle, path: String) -> Result<ReadBinaryResult, IpcError> {
    let path = ensure_in_app_data(&app, &path)?;
    let metadata = std::fs::metadata(&path).map_err(|e| IpcError::from_io("metadata", &path, e))?;
    let size = metadata.len();
    if size > MAX_BINARY_FILE_SIZE {
        // 配额拒绝也是宿主拒的,不是宿主坏 ⇒ permission。
        return Err(IpcError::permission(format!(
            "file too large: max 50MB ({} bytes), got {} bytes",
            MAX_BINARY_FILE_SIZE, size
        )));
    }
    let bytes = std::fs::read(&path).map_err(|e| IpcError::from_io("read", &path, e))?;
    let base64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    let mime = mime_from_extension(&path.to_string_lossy());
    Ok(ReadBinaryResult { base64, size, mime })
}

/// 写入文本文件(覆盖)。父目录不存在时自动创建。路径仅允许 app_data_dir 内。
/// 2026-11-08 加固(F-080):补 50MB 上限 + 同目录 tmp/rename 原子替换。
/// 旧实现 `fs::write` 无上限、且直接截断目标 —— 一次超大写入或中途崩溃会把
/// 现有配置文件留成半截/空文件(对 settings.json 这类文件等于数据损坏)。
fn write_text_atomic(path: &std::path::Path, content: &str) -> std::io::Result<()> {
    // 同进程并发写入同一目标时,pid 不足以保证 tmp 唯一(两次 invoke 可同时发生)。
    static TMP_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let seq = TMP_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let tmp = path.with_file_name(format!(
        "{}.{}.{}.tmp",
        path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default(),
        std::process::id(),
        seq
    ));
    let write_result = (|| -> std::io::Result<()> {
        let mut file = std::fs::File::create(&tmp)?;
        std::io::Write::write_all(&mut file, content.as_bytes())?;
        file.sync_all()?;
        drop(file);
        // Windows 的 std::fs::rename 走 MOVEFILE_REPLACE_EXISTING,可直接替换已存在目标;
        // rename 失败时保留原文件(不先删目标 —— 那会把"失败"变成"目标没了")。
        std::fs::rename(&tmp, path)
    })();
    if write_result.is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
    write_result
}

#[cfg(test)]
mod write_text_atomic_tests {
    use super::write_text_atomic;

    #[test]
    fn replaces_existing_content_without_leaving_tmp() {
        let dir = std::env::temp_dir().join(format!(
            "ihui-write-text-atomic-{}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).expect("mkdir");
        let f = dir.join("settings.json");
        std::fs::write(&f, "old").expect("seed");
        write_text_atomic(&f, "new").expect("atomic replace");
        assert_eq!(std::fs::read_to_string(&f).expect("read"), "new");
        let leftovers: Vec<_> = std::fs::read_dir(&dir)
            .expect("read_dir")
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftovers.is_empty(), "tmp 残留: {leftovers:?}");
        std::fs::remove_dir_all(&dir).expect("cleanup");
    }

    #[test]
    fn write_size_limit_is_50mb() {
        assert_eq!(super::MAX_TEXT_FILE_SIZE, 50 * 1024 * 1024);
    }
}

/// F-081 / F-082 的纯函数判据(`ensure_in_app_data` 的链接判定、剪贴板图片上限)。
#[cfg(test)]
mod security_limits_tests {
    use super::{
        check_clipboard_image_base64_len, check_clipboard_image_dimensions,
        final_component_is_link, MAX_CLIPBOARD_IMAGE_BASE64_BYTES, MAX_CLIPBOARD_IMAGE_PIXELS,
    };

    #[test]
    fn 剪贴板图片_base64_长度上限() {
        assert!(check_clipboard_image_base64_len(MAX_CLIPBOARD_IMAGE_BASE64_BYTES).is_ok());
        assert!(
            check_clipboard_image_base64_len(MAX_CLIPBOARD_IMAGE_BASE64_BYTES + 1).is_err(),
            "超过上限必须拒绝"
        );
    }

    #[test]
    fn 剪贴板图片_像素上限() {
        assert_eq!(MAX_CLIPBOARD_IMAGE_PIXELS, 64 * 1024 * 1024);
        assert!(
            check_clipboard_image_dimensions(8192, 8192).is_ok(),
            "8192x8192 = 64MP 边界应放行"
        );
        assert!(
            check_clipboard_image_dimensions(8192, 8193).is_err(),
            "超一像素也要拒"
        );
        assert!(
            check_clipboard_image_dimensions(30000, 30000).is_err(),
            "PNG 炸弹尺寸必须被拒"
        );
    }

    #[test]
    fn 普通文件与不存在的路径都不算链接() {
        let dir = std::env::temp_dir().join(format!(
            "ihui-linkcheck-plain-{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("mkdir");
        let f = dir.join("plain.txt");
        std::fs::write(&f, b"x").expect("write");
        assert!(!final_component_is_link(&f).expect("symlink_metadata"));
        assert!(!final_component_is_link(&dir.join("missing.txt")).expect("not found"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    #[test]
    fn junction_必须被判为链接() {
        // mklink /J 不需要管理员权限;环境不支持时跳过,不把"造不出夹具"误报成回归。
        let base = std::env::temp_dir().join(format!("ihui-linkcheck-junction-{}", std::process::id()));
        let target = base.join("target");
        let link = base.join("link");
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(&target).expect("mkdir target");
        let created = std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(&link)
            .arg(&target)
            .status()
            .map(|s| s.success())
            .unwrap_or(false);
        if !created {
            let _ = std::fs::remove_dir_all(&base);
            return;
        }
        assert!(
            final_component_is_link(&link).expect("symlink_metadata"),
            "junction 必须被拒(否则 write_text_file 可写到链接目标处)"
        );
        // 先摘链接再删根,避免清理动作顺着链接动到目标。
        let _ = std::fs::remove_dir(&link);
        let _ = std::fs::remove_dir_all(&base);
    }
}

/// 写入应用数据目录内的文本文件(超大小上限拒收)
#[tauri::command]
async fn write_text_file(
    app: tauri::AppHandle,
    path: String,
    content: String,
) -> Result<OkResult, IpcError> {
    let path = ensure_in_app_data(&app, &path)?;
    if content.len() as u64 > MAX_TEXT_FILE_SIZE {
        return Err(IpcError::permission(format!(
            "file too large: max {}MB, got {} bytes",
            MAX_TEXT_FILE_SIZE / 1024 / 1024,
            content.len()
        )));
    }
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| IpcError::from_io("create_dir_all", parent, e))?;
    }
    write_text_atomic(&path, &content).map_err(|e| IpcError::from_io("write", &path, e))?;
    Ok(OkResult { ok: true })
}

/// 列出目录下的文件/子目录(非递归)。路径仅允许 app_data_dir 内。
/// F-084:条数上限 —— 无界收集会在超大目录上把内存/延迟一起放大,超限直接报错。
const MAX_DIR_ENTRIES: usize = 10_000;

/// 列出应用数据目录内某目录的条目(有条数上限)
#[tauri::command]
async fn list_dir(app: tauri::AppHandle, path: String) -> Result<DirListResult, IpcError> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = ensure_in_app_data(&app, &path)?;
        let mut entries = Vec::new();
        let dir = std::fs::read_dir(&path).map_err(|e| IpcError::from_io("read_dir", &path, e))?;
        for entry in dir {
            if entries.len() >= MAX_DIR_ENTRIES {
                return Err(IpcError::permission(format!(
                    "目录条目超过上限 {} 条(拒绝继续列出): {}",
                    MAX_DIR_ENTRIES,
                    path.display()
                )));
            }
            let entry = entry.map_err(|e| IpcError::from_io("read_dir entry", &path, e))?;
            let metadata = entry
                .metadata()
                .map_err(|e| IpcError::from_io("entry metadata", &entry.path(), e))?;
            let path_str = entry.path().to_string_lossy().to_string();
            let name = entry.file_name().to_string_lossy().to_string();
            let extension = entry
                .path()
                .extension()
                .map(|e| e.to_string_lossy().to_string())
                .unwrap_or_default();
            entries.push(FileInfo {
                path: path_str,
                name,
                size: metadata.len(),
                is_dir: metadata.is_dir(),
                extension,
            });
        }
        // 文件在前,目录在后,各自按名称排序
        entries.sort_by(|a, b| {
            b.is_dir
                .cmp(&a.is_dir)
                .reverse()
                .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
        });
        Ok(DirListResult { entries })
    })
    .await
    .map_err(|e| IpcError::internal(format!("list_dir 阻塞任务失败: {}", e)))?
}

/// 获取单个文件/目录的元信息。路径仅允许 app_data_dir 内。
#[tauri::command]
async fn stat_file(app: tauri::AppHandle, path: String) -> Result<FileInfo, IpcError> {
    let path = ensure_in_app_data(&app, &path)?;
    let metadata = std::fs::metadata(&path).map_err(|e| IpcError::from_io("metadata", &path, e))?;
    let path_obj = std::path::Path::new(&path);
    let name = path_obj
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let extension = path_obj
        .extension()
        .map(|e| e.to_string_lossy().to_string())
        .unwrap_or_default();
    Ok(FileInfo {
        path: path.to_string_lossy().to_string(),
        name,
        size: metadata.len(),
        is_dir: metadata.is_dir(),
        extension,
    })
}

/// 从文件扩展名推断 MIME 类型(常用类型)。
fn mime_from_extension(path: &str) -> String {
    let ext = std::path::Path::new(path)
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    match ext.as_str() {
        "png" => "image/png".to_string(),
        "jpg" | "jpeg" | "jfif" | "pjpeg" | "pjp" => "image/jpeg".to_string(),
        "gif" => "image/gif".to_string(),
        "webp" => "image/webp".to_string(),
        "png" => "image/png".to_string(),
        "apng" => "image/apng".to_string(),
        "svg" | "svgz" => "image/svg+xml".to_string(),
        "bmp" => "image/bmp".to_string(),
        "ico" | "cur" => "image/x-icon".to_string(),
        "tif" | "tiff" => "image/tiff".to_string(),
        "psd" | "psb" => "image/vnd.adobe.photoshop".to_string(),
        "avif" => "image/avif".to_string(),
        "heic" => "image/heic".to_string(),
        "heif" => "image/heif".to_string(),
        "tga" => "image/x-tga".to_string(),
        "dds" => "image/vnd-ms.dds".to_string(),
        "hdr" => "image/vnd.radiance".to_string(),
        "pcx" => "image/x-pcx".to_string(),
        "pbm" => "image/x-portable-bitmap".to_string(),
        "pgm" => "image/x-portable-graymap".to_string(),
        "pnm" | "pam" => "image/x-portable-anymap".to_string(),
        "ppm" => "image/x-portable-pixmap".to_string(),
        "qoi" => "image/qoi".to_string(),
        "dib" => "image/bmp".to_string(),
        "sgi" | "rgb" => "image/x-rgb".to_string(),
        "ras" => "image/x-cmu-raster".to_string(),
        "fits" | "fit" | "fts" => "image/fits".to_string(),
        "wbmp" => "image/vnd.wap.wbmp".to_string(),
        "3fr" | "arw" | "cap" | "cr2" | "cr3" | "crw" | "dcr" | "dcs" | "dng" | "drf" | "eip" | "erf" | "fff" | "gpr" | "iiq" | "k25" | "kdc" | "mdc" | "mef" | "mfw" | "mos" | "mrw" | "nef" | "nrw" | "orf" | "pef" | "pxn" | "raf" | "raw" | "rdc" | "rwl" | "rw2" | "sr2" | "srf" | "srw" | "x3f" => "image/x-dcraw".to_string(),
        "pdf" | "ai" => "application/pdf".to_string(),
        "epub" => "application/epub+zip".to_string(),
        "fb2" => "application/x-fictionbook+xml".to_string(),
        "mobi" => "application/x-mobipocket-ebook".to_string(),
        "azw" | "azw3" => "application/vnd.amazon.ebook".to_string(),
        "eml" => "message/rfc822".to_string(),
        "msg" => "application/vnd.ms-outlook".to_string(),
        "ttf" => "font/ttf".to_string(),
        "otf" => "font/otf".to_string(),
        "woff" => "font/woff".to_string(),
        "woff2" => "font/woff2".to_string(),
        "mp3" => "audio/mpeg".to_string(),
        "wav" => "audio/wav".to_string(),
        "ogg" => "audio/ogg".to_string(),
        "m4a" | "m4b" | "aac" => "audio/mp4".to_string(),
        "flac" => "audio/flac".to_string(),
        "opus" => "audio/opus".to_string(),
        "oga" => "audio/ogg".to_string(),
        "weba" => "audio/webm".to_string(),
        "aif" | "aiff" | "aifc" => "audio/aiff".to_string(),
        "au" | "snd" => "audio/basic".to_string(),
        "caf" => "audio/x-caf".to_string(),
        "mp4" | "m4v" => "video/mp4".to_string(),
        "webm" => "video/webm".to_string(),
        "mov" => "video/quicktime".to_string(),
        "avi" => "video/x-msvideo".to_string(),
        "mkv" => "video/x-matroska".to_string(),
        "zip" => "application/zip".to_string(),
        "kmz" => "application/vnd.google-earth.kmz".to_string(),
        "tar" => "application/x-tar".to_string(),
        "gz" | "tgz" => "application/gzip".to_string(),
        "rar" => "application/vnd.rar".to_string(),
        "apk" => "application/vnd.android.package-archive".to_string(),
        "jar" | "war" | "ear" => "application/java-archive".to_string(),
        "cbz" => "application/vnd.comicbook+zip".to_string(),
        "cbr" => "application/vnd.comicbook-rar".to_string(),
        "usdz" => "model/vnd.usdz+zip".to_string(),
        "xps" => "application/vnd.ms-xpsdocument".to_string(),
        "oxps" => "application/oxps".to_string(),
        "pages" => "application/vnd.apple.pages".to_string(),
        "numbers" => "application/vnd.apple.numbers".to_string(),
        "key" => "application/vnd.apple.keynote".to_string(),
        "ora" => "image/openraster".to_string(),
        "kra" => "application/x-krita".to_string(),
        "sketch" | "hwpx" => "application/zip".to_string(),
        "xlsb" => "application/vnd.ms-excel.sheet.binary.macroEnabled.12".to_string(),
        "iso" => "application/x-iso9660-image".to_string(),
        "cab" => "application/vnd.ms-cab-compressed".to_string(),
        "cpio" => "application/x-cpio".to_string(),
        "ar" => "application/x-archive".to_string(),
        "deb" => "application/vnd.debian.binary-package".to_string(),
        "vsdx" | "vssx" | "vstx" | "vsdm" | "vssm" | "vstm" => "application/vnd.ms-visio".to_string(),
        "odg" => "application/vnd.oasis.opendocument.graphics".to_string(),
        "odf" => "application/vnd.oasis.opendocument.formula".to_string(),
        "ofd" => "application/ofd".to_string(),
        "sxw" => "application/vnd.sun.xml.writer".to_string(),
        "sxc" => "application/vnd.sun.xml.calc".to_string(),
        "sxi" => "application/vnd.sun.xml.impress".to_string(),
        "mht" | "mhtml" => "multipart/related".to_string(),
        "xhtml" | "xht" | "shtml" => "application/xhtml+xml".to_string(),
        "emlx" => "message/rfc822".to_string(),
        "vcs" => "text/calendar".to_string(),
        "ical" => "text/calendar".to_string(),
        "warc" => "application/warc".to_string(),
        "bdf" => "application/x-font-bdf".to_string(),
        "afm" => "application/x-font-afm".to_string(),
        "pfa" => "application/x-font-type1".to_string(),
        "glb" | "vrm" => "model/gltf-binary".to_string(),
        "gltf" => "model/gltf+json".to_string(),
        "apks" | "xapk" | "aab" | "ipa" | "aar" | "whl" | "egg" | "vsix" | "nupkg" | "crx" | "xpi" | "fbz" => "application/zip".to_string(),
        "7z" => "application/x-7z-compressed".to_string(),
        "torrent" => "application/x-bittorrent".to_string(),
        "xz" => "application/x-xz".to_string(),
        "txz" => "application/x-xz".to_string(),
        "bz2" => "application/x-bzip2".to_string(),
        "tbz" => "application/x-bzip2".to_string(),
        "tbz2" => "application/x-bzip2".to_string(),
        "zst" => "application/zstd".to_string(),
        "tzst" => "application/zstd".to_string(),
        "rpm" => "application/x-rpm".to_string(),
        "exr" => "image/x-exr".to_string(),
        "jp2" => "image/jp2".to_string(),
        "j2k" => "image/x-jp2-codestream".to_string(),
        "jpf" => "image/jpx".to_string(),
        "jpx" => "image/jpx".to_string(),
        "jpm" => "image/jpm".to_string(),
        "jxl" => "image/jxl".to_string(),
        "chm" => "application/vnd.ms-htmlhelp".to_string(),
        "djvu" => "image/vnd.djvu".to_string(),
        "djv" => "image/vnd.djvu".to_string(),
        "wpd" => "application/vnd.wordperfect".to_string(),
        "hwp" => "application/x-hwp".to_string(),
        "hwt" => "application/x-hwt".to_string(),
        "wma" => "audio/x-ms-wma".to_string(),
        "ape" => "audio/x-ape".to_string(),
        "amr" => "audio/amr".to_string(),
        "wv" => "audio/wavpack".to_string(),
        "mpc" => "audio/x-musepack".to_string(),
        "tta" => "audio/x-tta".to_string(),
        "qoa" => "audio/qoa".to_string(),
        "dsf" => "audio/x-dsf".to_string(),
        "dff" => "audio/x-dff".to_string(),
        "gsm" => "audio/x-gsm".to_string(),
        "mka" => "audio/x-matroska".to_string(),
        "mid" => "audio/midi".to_string(),
        "midi" => "audio/midi".to_string(),
        "rmi" => "audio/mid".to_string(),
        "kar" => "audio/midi".to_string(),
        "sqlite" => "application/vnd.sqlite3".to_string(),
        "sqlite3" => "application/vnd.sqlite3".to_string(),
        "db" => "application/vnd.sqlite3".to_string(),
        "parquet" => "application/vnd.apache.parquet".to_string(),
        "avro" => "application/avro".to_string(),
        "orc" => "application/vnd.apache.orc".to_string(),
        "ttc" => "font/collection".to_string(),
        "otc" => "font/collection".to_string(),
        "eot" => "application/vnd.ms-fontobject".to_string(),
        "dmg" => "application/x-apple-diskimage".to_string(),
        "adoc" | "asciidoc" | "asm" | "ass" | "astro" | "authors" | "avsc" | "awk" | "babelrc" |
        "bash" | "bat" | "bib" | "browserslistrc" | "c" | "cfg" | "changelog" | "cjs" | "clj" |
        "cljs" | "cls" | "cmake" | "cmd" | "conf" | "cpp" | "cs" | "csh" | "csproj" | "css" |
        "csv" | "cu" | "cuh" | "dart" | "diff" | "dockerfile" | "dockerignore" | "dtd" |
        "editorconfig" | "elm" | "env" | "envrc" | "erl" | "eslintrc" | "ex" | "exs" | "fish" |
        "frag" | "fs" | "fsproj" | "fsx" | "gemfile" | "gitattributes" | "gitignore" |
        "gitmodules" | "glsl" | "go" | "gql" | "gradle" | "graphql" | "groovy" | "h" | "hcl" |
        "hlsl" | "hpp" | "hrl" | "hs" | "htm" | "html" | "http" | "inf" | "ini" | "ipynb" |
        "java" | "jenkinsfile" | "jl" | "js" | "json" | "json5" | "jsonc" | "jsonl" | "jsx" |
        "ksh" | "kt" | "kts" | "less" | "licence" | "license" | "lock" | "log" | "lrc" | "lua" |
        "m" | "makefile" | "map" | "markdown" | "md" | "mdown" | "mdx" | "mjs" | "mk" | "mkd" |
        "mm" | "nfo" | "nim" | "nix" | "notice" | "npmrc" | "nvmrc" | "org" | "pas" | "patch" |
        "php" | "pl" | "plist" | "pm" | "prettierrc" | "procfile" | "properties" | "props" |
        "proto" | "ps1" | "psd1" | "psm1" | "py" | "r" | "rakefile" | "rb" | "readme" | "reg" |
        "rest" | "rmd" | "rs" | "rst" | "s" | "sbt" | "scala" | "scss" | "sed" | "sh" | "sln" |
        "sol" | "sql" | "srt" | "ssa" | "sty" | "stylelintrc" | "sv" | "svelte" | "svh" | "swift" |
        "targets" | "tcl" | "tex" | "text" | "tf" | "tfvars" | "thrift" | "toml" | "ts" |
        "tsbuildinfo" | "tsv" | "tsx" | "txt" | "v" | "vagrantfile" | "vb" | "vbe" | "vbs" |
        "vcxproj" | "vert" | "vhd" | "vhdl" | "vtt" | "vue" | "wgsl" | "wsf" | "xml" | "xsd" |
        "xsl" | "xslt" | "yaml" | "ps" | "eps" | "ics" | "vcf" | "m3u" | "m3u8" | "cue" | "kml" |
        "gpx" | "geojson" | "topojson" | "har" | "wkt" | "webmanifest" | "mts" | "cts" | "coffee" |
        "hbs" | "handlebars" | "ejs" | "pug" | "jade" | "slim" | "haml" | "styl" | "sass" |
        "jinja" | "jinja2" | "j2" | "twig" | "liquid" | "njk" | "mustache" | "jsonnet" |
        "libsonnet" | "rego" | "url" | "webloc" | "desktop" | "service" | "socket" | "timer" |
        "mount" | "rules" | "prisma" | "pem" | "crt" | "csr" | "xbm" | "xpm" | "sbv" | "smi" |
        "yarnrc" | "yml" | "zig" | "zsh" | "ahk" | "au3" | "applescript" | "avdl" | "bicep" |
        "bzl" | "bazel" | "buck" | "cabal" | "capnp" | "cbl" | "cob" | "cobol" | "cfc" | "cfm" |
        "cshtml" | "csx" | "asp" | "aspx" | "ascx" | "ashx" | "asmx" | "jsp" | "jspx" | "tag" |
        "tld" | "gsp" | "phtml" | "php3" | "php4" | "php5" | "php7" | "php8" | "inc" | "razor" |
        "vbhtml" | "heex" | "leex" | "eex" | "erb" | "templ" | "gohtml" | "gotmpl" | "volt" |
        "soy" | "ftl" | "latte" | "neon" | "qml" | "qss" | "qrc" | "ui" | "pro" | "pri" | "prj" |
        "qpj" | "d" | "di" | "cr" | "fsi" | "mli" | "mll" | "mly" | "lhs" | "purs" | "agda" |
        "idr" | "lean" | "thy" | "smt2" | "tla" | "als" | "oct" | "sce" | "sci" | "wl" | "wls" |
        "nb" | "typ" | "qmd" | "pod" | "pod6" | "rdoc" | "textile" | "wiki" | "mediawiki" |
        "djot" | "man" | "roff" | "troff" | "bst" | "bbx" | "cbx" | "lbx" | "dtx" | "ins" | "ltx" |
        "clo" | "ml" | "f" | "for" | "f77" | "f90" | "f95" | "f03" | "f08" | "adb" | "ads" |
        "dfm" | "dpr" | "lpr" | "lpi" | "lpk" | "lps" | "lfm" | "fpc" | "clw" | "prg" | "ch" |
        "chs" | "vala" | "vapi" | "genie" | "gs" | "gjs" | "bqn" | "apl" | "dyalog" | "sml" |
        "sig" | "fun" | "rkt" | "scm" | "ss" | "lisp" | "lsp" | "cl" | "asd" | "el" | "vim" |
        "psql" | "plsql" | "pks" | "pkb" | "ddl" | "dml" | "cql" | "cypher" | "graphqls" | "gqls" |
        "fbs" | "g4" | "y" | "yacc" | "lex" | "cup" | "jflex" | "jj" | "bnf" | "ebnf" | "abnf" |
        "peg" | "pegjs" | "wat" | "wast" | "wit" | "ll" | "mlir" | "td" | "circom" | "vy" |
        "move" | "cairo" | "mmd" | "mermaid" | "puml" | "plantuml" | "pu" | "gv" | "drawio" |
        "dio" | "excalidraw" | "nomnoml" | "bpmn" | "d2" | "pikchr" | "uml" | "wsd" | "sub" |
        "ttml" | "dfxp" | "scc" | "sami" | "idx" | "pls" | "xspf" | "wpl" | "asx" | "smil" |
        "ram" | "rss" | "atom" | "opml" | "ldif" | "mbox" | "ofx" | "qfx" | "qif" | "ndjson" |
        "jsonld" | "geojsonseq" | "rdf" | "owl" | "ttl" | "nq" | "n3" | "trig" | "sparql" | "rq" |
        "xq" | "xquery" | "wsdl" | "xaml" | "axaml" | "fxml" | "storyboard" | "xib" | "pbxproj" |
        "xcconfig" | "entitlements" | "podspec" | "gemspec" | "nuspec" | "vbproj" | "pyproj" |
        "slnx" | "il" | "resx" | "rc" | "wxs" | "nsi" | "nsh" | "iss" | "spec" | "ebuild" |
        "pkgbuild" | "apkbuild" | "just" | "ninja" | "gn" | "gni" | "bazelrc" | "bazelversion" |
        "npmignore" | "eslintignore" | "prettierignore" | "stylelintignore" | "helmignore" |
        "vscodeignore" | "cfignore" | "gcloudignore" | "vercelignore" | "slugignore" | "gitkeep" |
        "keep" | "commitlintrc" | "lintstagedrc" | "huskyrc" | "tool-versions" | "node-version" |
        "python-version" | "ruby-version" | "am" | "ac" | "m4" | "pc" | "mak" | "metal" | "usf" |
        "ush" | "cginc" | "fx" | "fxh" | "gcode" | "gco" | "ngc" | "tap" | "cnc" | "ino" | "pde" |
        "pwn" | "clc" | "hip" | "ispc" | "fsscript" | "mht" | "mhtml" | "emlx" | "vcs" | "warc" |
        "bdf" | "afm" | "pfa" | "htaccess" | "htpasswd" | "gitconfig" | "bashrc" | "bash_profile" |
        "zshrc" | "zprofile" | "vimrc" | "curlrc" | "wgetrc" | "inputrc" | "screenrc"
        => "text/plain; charset=utf-8".to_string(),
        _ => "application/octet-stream".to_string(),
    }
}

// ================== 窗口状态持久化 ==================

use tauri_plugin_store::StoreExt;

const WINDOW_STORE_FILE: &str = "window-state.json";

/// 窗口状态写盘节流:Resized/Moved 事件每帧触发,记录 label → 上次写盘时刻,
/// 同一窗口 300ms 内最多合并写一次盘(注释与实现一致:避免拖动过程中高频写盘)。
static WINDOW_STATE_LAST_SAVE: LazyLock<Mutex<HashMap<String, Instant>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

/// 节流保存窗口状态:300ms 内同一窗口的 Resized/Moved 重复事件直接忽略。
fn debounce_save_window_state(label: String, app: tauri::AppHandle) {
    const DEBOUNCE: Duration = Duration::from_millis(300);
    let now = Instant::now();
    {
        // F-086:锁中毒不得把窗口事件回调带崩(旧实现 .unwrap() 会直接 panic)。
        let mut last = WINDOW_STATE_LAST_SAVE
            .lock()
            .unwrap_or_else(|p| p.into_inner());
        if let Some(prev) = last.get(&label) {
            if now.duration_since(*prev) < DEBOUNCE {
                return;
            }
        }
        last.insert(label.clone(), now);
    }
    // F-086:几何读取 + store.save() 同步写盘不再跑在窗口事件线程上。
    // 退出路径(apply_close_hide / exit_application 等)仍走同步 save_window_state,
    // 保证进程结束前那次写盘一定落完 —— 命令签名保持不变(内部调用点与前端契约都不动)。
    let app_handle = app.clone();
    let label_for_save = label.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(e) = save_window_state(Some(label_for_save), app_handle) {
            log::warn!("[desktop] 窗口状态后台落盘失败: {}", e);
        }
    });
}

/// 生成窗口状态 store key(格式: window.<label>.<field>),区分 main/admin 窗口。
/// 2026-07-27 立:支持多窗口独立持久化位置/尺寸/最大化状态。
fn win_key(label: &str, field: &str) -> String {
    format!("window.{}.{}", label, field)
}

/// 用系统接口把 `\\.\DISPLAY5` 这类**会随会话变化**的显示名,换成显示器的硬件设备 ID。
///
/// 立因(真机实证):同一台机器同一个面板,物理会话里是 `\\.\DISPLAY1`,远程桌面会话里
/// 变成 `\\.\DISPLAY5`;按显示名记尺寸,换个会话就认不出"还是这块屏",记忆等于失效。
/// 硬件 ID(形如 `MONITOR\GSM5B7B\{4d36e96e-…}\0001`)由 EDID/设备实例决定,会话变了也不变。
/// 拿不到就返回 None,调用方退回显示名,不影响任何既有行为。
#[cfg(target_os = "windows")]
fn windows_monitor_device_id(display_name: &str) -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::Graphics::Gdi::{EnumDisplayDevicesW, DISPLAY_DEVICEW};

    fn wide_of(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }
    fn device_id_of(dd: &DISPLAY_DEVICEW) -> String {
        dd.DeviceID
            .iter()
            .take_while(|c| **c != 0)
            .map(|c| char::from_u32(*c as u32).unwrap_or('_'))
            .collect::<String>()
            .trim()
            .to_string()
    }
    unsafe {
        // 第一次:按显示名枚举。真机实测(Windows 11 + 远程桌面):传 `\\.\DISPLAY5` 时
        // 返回的已经是挂在该适配器下的显示器条目(DeviceName 形如 `\\.\DISPLAY5\Monitor0`),
        // DeviceID 直接就是硬件 ID;只有某些驱动才返回适配器本身、需要再枚举一层。
        let name = wide_of(display_name);
        let mut adapter: DISPLAY_DEVICEW = std::mem::zeroed();
        adapter.cb = std::mem::size_of::<DISPLAY_DEVICEW>() as u32;
        if !EnumDisplayDevicesW(PCWSTR(name.as_ptr()), 0, &mut adapter, 0).as_bool() {
            return None;
        }
        let first = device_id_of(&adapter);
        if !first.is_empty() {
            return Some(first);
        }
        // 第二次:第一次只给了适配器时,按它的 DeviceName 再取一层显示器,DeviceID 才是硬件 ID
        let adapter_name: Vec<u16> = adapter
            .DeviceName
            .iter()
            .take_while(|c| **c != 0)
            .copied()
            .collect();
        let mut monitor: DISPLAY_DEVICEW = std::mem::zeroed();
        monitor.cb = std::mem::size_of::<DISPLAY_DEVICEW>() as u32;
        if !EnumDisplayDevicesW(PCWSTR(adapter_name.as_ptr()), 0, &mut monitor, 0).as_bool() {
            return None;
        }
        let id = device_id_of(&monitor);
        if id.is_empty() {
            None
        } else {
            Some(id)
        }
    }
}

/// 显示器身份键:优先用**硬件设备 ID**(会话/显示名变化不影响),拿不到才退回系统显示名,
/// 再拿不到就退化成"分辨率+左上角"。同一台机器上不同显示器不会撞键。
fn monitor_key_for(m: &tauri::Monitor) -> String {
    let name = m
        .name()
        .map(|s| s.to_string())
        .filter(|s| !s.trim().is_empty());
    #[cfg(target_os = "windows")]
    if let Some(n) = name.as_deref() {
        if let Some(id) = windows_monitor_device_id(n) {
            return sanitize_store_key(&id);
        }
    }
    let raw = name.unwrap_or_else(|| {
        format!(
            "{}x{}+{}+{}",
            m.size().width,
            m.size().height,
            m.position().x,
            m.position().y
        )
    });
    sanitize_store_key(&raw)
}

fn monitor_identity(window: &tauri::WebviewWindow) -> Option<String> {
    monitor_of(window).map(|m| monitor_key_for(&m))
}

/// 把显示器名里的 `\`、`.`、`:` 等换成下划线:store 的键是扁平字符串,
/// 带路径分隔符容易在 JSON 里难读、也容易被别的工具误判。
fn sanitize_store_key(raw: &str) -> String {
    raw.chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
        .collect::<String>()
        .trim_matches('_')
        .to_string()
}

fn monitor_size_key(label: &str, mon: &str, field: &str) -> String {
    format!("window.{}.mon.{}.{}", label, mon, field)
}

fn write_monitor_size(
    store: &tauri_plugin_store::Store<tauri::Wry>,
    label: &str,
    mon: &str,
    window: &tauri::WebviewWindow,
    record_pos: bool,
) {
    if is_window_really_maximized(window) {
        // 最大化时记尺寸没有意义(最大化尺寸由屏幕决定),跳过,避免污染记忆值
        return;
    }
    // 启动结算前不写(见 STARTUP_SETTLED 注释):这段时间的几何还没套上每屏记忆。
    if !STARTUP_SETTLED.load(std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    // 隐藏态/最小化态下 current_monitor 可能还是错的(窗口还没落到目标屏上),
    // 此刻记下来的尺寸会被记到别的显示器名下 —— 直接跳过,等用户真正摆好再记。
    if !window.is_visible().unwrap_or(false) || window.is_minimized().unwrap_or(false) {
        return;
    }
    let scale = window.scale_factor().unwrap_or(1.0);
    // 记**客户区**(inner)尺寸,不记外框:恢复时用的是 `set_size`(Tauri 语义就是客户区),
    // 拿外框值回填会让窗口每重启一次就胖出一圈边框(实测约 11 物理像素/圈)。
    let Ok(size) = window.inner_size() else {
        return;
    };
    let lw = (size.width as f64 / scale as f64).round();
    let lh = (size.height as f64 / scale as f64).round();
    if std::env::var("IHUI_DESKTOP_GEOM_LOG").is_ok() {
        log::info!(
            "[geom] persist mon={} scale={} inner={}x{} outer={:?} pos={:?} → 记录 {}x{} @{}",
            mon,
            scale,
            size.width,
            size.height,
            window.outer_size().ok(),
            window.outer_position().ok(),
            lw,
            lh,
            window.outer_position().map(|p| (p.x, p.y)).unwrap_or_default().0
        );
    }
    store.set(monitor_size_key(label, mon, "w"), lw);
    store.set(monitor_size_key(label, mon, "h"), lh);
    // 连同"当时这块屏的可用区"一起记:分辨率/缩放变了以后,旧记忆就不再是"这块屏的
    // 合理尺寸"(比如从 1280 宽的屏换到 2293 宽的屏,记忆还是 1920,窗口会一直偏小),
    // 恢复时据此判断记忆该不该用。
    if let Some((_, _, ww, wh)) = current_work_area(window) {
        store.set(monitor_size_key(label, mon, "ww"), ww.round());
        store.set(monitor_size_key(label, mon, "wh"), wh.round());
    }
    // 位置也按屏记一份:两块屏各自把窗口摆在自己习惯的位置(比如都在右下角),
    // 换回来时不该回到"另一块屏的坐标"再被居中。
    // `record_pos=false` 用于"窗口正跨屏离开旧屏"那一刻:那时窗口坐标已经是新屏的,
    // 记到旧屏名下会把旧屏的位置写成新屏的位置,下次回旧屏就跳过去了。
    if record_pos {
        if let Ok(pos) = window.outer_position() {
            let px = (pos.x as f64 / scale as f64).round();
            let py = (pos.y as f64 / scale as f64).round();
            store.set(monitor_size_key(label, mon, "x"), px);
            store.set(monitor_size_key(label, mon, "y"), py);
            // 2026-11-30 追加:同时记"相对这块屏可用区左上角的偏移"。
            // 用户调整显示器排列(把副屏挪到左边/上边)后,绝对坐标会整体失真,
            // 相对偏移能让窗口还回到这块屏上原来的相对位置(比如始终靠右下角)。
            if let Some((wx, wy, _, _)) = current_work_area(window) {
                store.set(monitor_size_key(label, mon, "dx"), (px - wx.round()).round());
                store.set(monitor_size_key(label, mon, "dy"), (py - wy.round()).round());
            }
        }
    }
}

/// 把"这台显示器上的窗口尺寸"(逻辑像素)存进 store,不落盘(由调用方统一 save)。
fn save_monitor_size(
    store: &tauri_plugin_store::Store<tauri::Wry>,
    label: &str,
    window: &tauri::WebviewWindow,
) {
    let Some(mon) = monitor_identity(window) else {
        return;
    };
    write_monitor_size(store, label, &mon, window, true);
}

/// 立刻把当前尺寸记到指定显示器键下并落盘(用于"窗口正离开某块屏"那一刻)。
fn remember_size_for_monitor(window: &tauri::WebviewWindow, label: &str, mon: &str) {
    let Ok(store) = window.app_handle().store(WINDOW_STORE_FILE) else {
        return;
    };
    // 只补尺寸:这一刻窗口的坐标已经落在新屏上了,位置留给上一次正常落盘记下的值。
    write_monitor_size(&store, label, mon, window, false);
    let _ = store.save();
}

/// 读"这台显示器上的窗口尺寸"(逻辑像素)。
fn load_monitor_size(
    store: &tauri_plugin_store::Store<tauri::Wry>,
    label: &str,
    window: &tauri::WebviewWindow,
) -> Option<(f64, f64)> {
    let mon = monitor_identity(window)?;
    let w = store
        .get(monitor_size_key(label, &mon, "w"))
        .and_then(|v| v.as_f64())?;
    let h = store
        .get(monitor_size_key(label, &mon, "h"))
        .and_then(|v| v.as_f64())?;
    // 明显不合理的记忆值直接丢弃(0 / 负数 / 太大),下一次会按自适应重算
    if w < 200.0 || h < 200.0 || w > 10000.0 || h > 10000.0 {
        return None;
    }
    // 记忆时那台屏的可用区和现在差太多(分辨率或缩放变过) ⇒ 这条记忆已经不代表
    // "这块屏上用户想要的尺寸",按自适应重算;旧格式(没有 ww/wh)按兼容处理,保留。
    if let (Some(ww), Some(wh)) = (
        store.get(monitor_size_key(label, &mon, "ww")).and_then(|v| v.as_f64()),
        store.get(monitor_size_key(label, &mon, "wh")).and_then(|v| v.as_f64()),
    ) {
        if let Some((_, _, cur_w, cur_h)) = current_work_area(window) {
            if !monitor_memory_matches(Some((ww, wh)), (cur_w, cur_h)) {
                return None;
            }
            if size_fills_work_area(w, h, cur_w, cur_h) {
                log::info!(
                    "[desktop] 丢弃疑似旧版铺满遗留的每屏记忆:{}x{}(可用区 {}x{}),改按自适应默认尺寸",
                    w, h, cur_w, cur_h
                );
                return None;
            }
        }
    }
    Some((w, h))
}

/// 记忆里窗口在这块屏上的位置(逻辑像素);没有或明显不合理返回 None。
fn load_monitor_pos(
    store: &tauri_plugin_store::Store<tauri::Wry>,
    label: &str,
    window: &tauri::WebviewWindow,
) -> Option<(f64, f64)> {
    let mon = monitor_identity(window)?;
    // 优先用"相对可用区偏移":显示器排列变了以后,绝对坐标会失真,偏移不会。
    if let (Some(dx), Some(dy)) = (
        store
            .get(monitor_size_key(label, &mon, "dx"))
            .and_then(|v| v.as_f64()),
        store
            .get(monitor_size_key(label, &mon, "dy"))
            .and_then(|v| v.as_f64()),
    ) {
        if dx.abs() <= 100_000.0 && dy.abs() <= 100_000.0 {
            if let Some((wx, wy, _, _)) = current_work_area(window) {
                return Some((wx.round() + dx, wy.round() + dy));
            }
        }
    }
    let x = store
        .get(monitor_size_key(label, &mon, "x"))
        .and_then(|v| v.as_f64())?;
    let y = store
        .get(monitor_size_key(label, &mon, "y"))
        .and_then(|v| v.as_f64())?;
    if x.abs() > 100_000.0 || y.abs() > 100_000.0 {
        return None;
    }
    Some((x, y))
}

/// 把记忆位置夹进可用区:窗口必须完整落在可用区内(可用区已扣任务栏)。
/// 纯函数,便于单测。
fn clamp_pos_into_work(
    pos: (f64, f64),
    win_logical: (f64, f64),
    work: (f64, f64, f64, f64),
) -> (f64, f64) {
    let (wx, wy, ww, wh) = work;
    let x = pos
        .0
        .clamp(wx, (wx + ww - win_logical.0).max(wx));
    let y = pos
        .1
        .clamp(wy, (wy + wh - win_logical.1).max(wy));
    (x.round(), y.round())
}

/// 这台显示器有没有留下过尺寸记忆的痕迹(哪怕值已经过期)。
/// 用途:区分"从没来过这块屏"与"来过但屏幕配置变了" —— 后者应当按当前屏重算默认尺寸,
/// 而不是沿用"上一块屏的尺寸被夹到当前可用区边"的临时结果。
fn has_monitor_memory(
    store: &tauri_plugin_store::Store<tauri::Wry>,
    label: &str,
    window: &tauri::WebviewWindow,
) -> bool {
    monitor_identity(window)
        .map(|mon| store.get(monitor_size_key(label, &mon, "w")).is_some())
        .unwrap_or(false)
}

/// 这台显示器有历史尺寸就套用它(逻辑像素 → 当前缩放的物理像素,再过一遍夹取)。
/// 返回值:None = 这块屏没有可用记忆;Some(true) = 尺寸和位置都恢复了;
/// Some(false) = 只恢复了尺寸(位置记忆缺失,调用方可以自行居中)。
fn apply_monitor_memory(window: &tauri::WebviewWindow, label: &str) -> Option<bool> {
    let store = window.app_handle().store(WINDOW_STORE_FILE).ok()?;
    let (lw, lh) = load_monitor_size(&store, label, window)?;
    let scale = window.scale_factor().unwrap_or(1.0);
    let pw = ((lw * scale as f64) as u32).max(1);
    let ph = ((lh * scale as f64) as u32).max(1);
    // 2026-12-14 同源根治:显示器记忆恢复也不能走 96% 自适应上限
    // (1536 逻辑 × 1.25 = 1920，再乘 0.96 就是 1843，首帧右侧必缺 77px)。
    let (cw, ch) = clamp_to_work_area(window, pw, ph);
    log::info!(
        "[desktop] 按显示器记忆恢复尺寸:逻辑 {}x{} → 物理 {}x{}",
        lw,
        lh,
        cw,
        ch
    );
    let _ = window.set_size(tauri::PhysicalSize::new(cw, ch));
    // 2026-11-30 立:位置也按这块屏的记忆恢复(夹进可用区,不允许把窗口留一截在屏外)。
    // 夹取要用**外框**逻辑尺寸(位置说的是外框左上角),客户区比外框小一圈边框。
    let (ow, oh) = window
        .outer_size()
        .map(|s| (s.width, s.height))
        .unwrap_or((cw, ch));
    let pos = load_monitor_pos(&store, label, window);
    if let Some(pos) = pos {
        if let Some(work) = current_work_area(window) {
            let (x, y) = clamp_pos_into_work(
                pos,
                (ow as f64 / scale as f64, oh as f64 / scale as f64),
                work,
            );
            let _ = window.set_position(tauri::LogicalPosition::new(x, y));
        }
    }
    Some(pos.is_some())
}

/// 在窗口**显示之前**把"这台显示器的记忆尺寸/位置"套上去(2026-11-30 立)。
///
/// 立因:此前的顺序是"先按全局几何 show → 再 settle 套每屏记忆",首帧会先以旧位置/旧
/// 尺寸亮一下再跳到记忆值(慢机器上肉眼可见)。窗口在 show 前就可以拿到 current_monitor
/// 时才敢提前做 —— 拿不到(None)就返回,交给显示后的 settle 线程,绝不用 primary 猜。
fn settle_before_show(window: &tauri::WebviewWindow) {
    use std::sync::atomic::Ordering;
    if STARTUP_SETTLED.load(Ordering::SeqCst) {
        return;
    }
    let Some(_) = window.current_monitor().ok().flatten() else {
        return; // 显示器还没就绪,交给显示后的 settle
    };
    if window.is_minimized().unwrap_or(false) || is_window_really_maximized(window) {
        STARTUP_SETTLED.store(true, Ordering::SeqCst);
        return;
    }
    let _ = reclamp_to_current_monitor(window, true);
    STARTUP_SETTLED.store(true, Ordering::SeqCst);
    log::info!(
        "[desktop] 显示前已按当前显示器记忆落定:outer={:?}",
        window.outer_size().ok()
    );
}

/// 2026-12-23:把窗口显示并真正带到操作系统前台(外部唤起统一入口)。
///
/// 立因:仅靠 Tauri 的 show()+set_focus() 在 Windows 前台锁下会只闪任务栏不置前;
/// 托盘隐藏 / 最小化态也常残留不可见或未还原。这里统一做齐:settle(仅 main 首显)、
/// unminimize、show、set_focus,并在 Windows 侧再做一次原生前景兜底。
pub(crate) fn reveal_main_window(app: &tauri::AppHandle, site: &str, trigger: &str) {
    if silent_launch_requested() {
        log::info!("[window-show] site={site} trigger={trigger} silent_launch=1 ⇒ 拒绝亮主窗");
        return;
    }
    // 隐藏常驻纯原生壳在用户从托盘/AI 入口等非外链路径唤起时,顺手把主界面子 webview 排上
    // 挂载(外链路径由目标页首绘后的 Finished 事件排挂,不在这里抢目标首帧)。
    #[cfg(target_os = "windows")]
    if cold_shell_plain_main_active()
        && !cold_shell_main_webview_attached()
        && !site.starts_with("default_browser")
    {
        // 隐藏 broker 点击外链时保持轻壳：目标页先以整窗显形；只有用户显式打开
        // 主界面（托盘/桌面图标/普通唤起）才把停靠页从整窗切回右侧工作区并挂主界面。
        if hidden_broker_boot_active() {
            crate::embedded_browser_dock::prepare_hidden_broker_app_boot(app);
        }
        let _ = schedule_cold_shell_main_attach_deferred(app, 0);
    }
    if let Some(window) = app.get_webview_window("main") {
        reveal_window_to_front(&window, site, trigger);
    } else {
        // 两段式主窗第一段(纯原生 Window,main webview 尚未挂上)没有 WebviewWindow 包装,
        // 但主窗 HWND 已登记:直接走同一份原生前景兜底线程,不让冷启动外链失去置前。
        #[cfg(target_os = "windows")]
        if cold_shell_plain_main_active() {
            if let Some(hwnd) = main_window_hwnd() {
                log::info!(
                    "[window-show] site={site} trigger={trigger} plain_shell_fg_worker"
                );
                spawn_reveal_window_worker(hwnd.0 as isize, site.to_string());
                return;
            }
        }
        log::warn!("[window-show] site={site} trigger={trigger} 主窗尚未创建,无法唤起");
    }
}

/// 托盘菜单/单击托盘显示主窗统一出口:隐藏常驻 broker 尚未挂主界面子 webview 时,
/// `get_webview_window("main")` 为空,旧写法会直接跳过导致托盘点了没反应;这里回落
/// 到纯原生壳亮窗并同时排主界面挂载(见 reveal_main_window 的挂载排程)。
fn tray_reveal_main_window(app: &tauri::AppHandle, site: &str, trigger: &str) {
    if silent_launch_requested() {
        log::info!("[window-show] site={site} trigger={trigger} silent_launch=1 ⇒ 拒绝托盘亮窗");
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        log::info!("[window-show] site={site} trigger={trigger}");
        let _ = window.show();
        let _ = window.set_focus();
    } else if cold_shell_plain_main_active() {
        reveal_main_window(app, site, trigger);
    }
}

pub(crate) fn reveal_window_to_front(window: &tauri::WebviewWindow, site: &str, trigger: &str) {
    if silent_launch_requested() {
        log::info!(
            "[window-show] site={site} trigger={trigger} label={} silent_launch=1 ⇒ 拒绝亮窗",
            window.label()
        );
        return;
    }
    if crate::startup_trace_enabled() {
        log::info!(
            "[window-show] site={site} trigger={trigger} label={}",
            window.label()
        );
    }
    #[cfg(target_os = "windows")]
    {
        // 2026-12-28(外链秒开对标 Chrome·去主线程阻塞):
        // 真机分段实测,主窗隐藏/刚启动时在**主线程**同步做 ShowWindow(约 520ms)+
        // AttachThreadInput/SetForegroundWindow(约 565ms)合计约 1.1s,把主线程消息队列
        // 后面的建停靠宿位窗/HWND 轮询(1.3~1.9s)和 add_child(0.43~5.4s)整段堵死;
        // 上一版把置前投到主线程是为了躲工作线程调 Tauri `window.hwnd()`/跨线程
        // SetWindowPos 的 12s 阻塞,但原生前景本身仍占住主线程。现在:①主窗 HWND 直接
        // 读 setup 缓存的 MAIN_HWND,工作线程完全不碰 Tauri getter;②ShowWindow/
        // 前台兜底整段丢给独立后台线程,主线程只负责建标签/加载,毫秒级返回。
        let site_owned = site.to_string();
        let trigger_owned = trigger.to_string();
        let cached = if window.label() == "main" {
            crate::main_window_hwnd()
        } else {
            None
        };
        if let Some(hwnd) = cached {
            if crate::startup_trace_enabled() {
                log::info!(
                    "[window-show] site={site} trigger={trigger} native_fg=async_worker"
                );
            }
            spawn_reveal_window_worker(hwnd.0 as isize, site_owned);
        } else {
            // 极罕见(缓存尚未写入):回主线程只做一次轻量 HWND 取值,原生前景仍在后台线程。
            let app = window.app_handle().clone();
            let win = window.clone();
            let site_for_err = site_owned.clone();
            let _ = app.run_on_main_thread(move || match win.hwnd() {
                Ok(raw) => spawn_reveal_window_worker(raw.0 as isize, site_owned),
                Err(e) => log::warn!(
                    "[window-show] site={} trigger={} 取 HWND 失败:{e}",
                    site_for_err,
                    trigger_owned
                ),
            });
        }
        return;
    }
    #[cfg(not(target_os = "windows"))]
    {
        reveal_window_to_front_sync(window, site, trigger);
    }
}

/// 2026-12-28:冷启动 setup 期(主线程)也走后台线程亮窗,避免同步 ShowWindow 把 setup
/// 拖慢 1.1s;保留函数名给既有调用点,语义改为「立刻安排原生亮窗」。
#[cfg(target_os = "windows")]
pub(crate) fn reveal_window_to_front_now(
    window: &tauri::WebviewWindow,
    site: &str,
    trigger: &str,
) {
    log::info!(
        "[window-show] site={site} trigger={trigger} label={} async_worker=true",
        window.label()
    );
    reveal_window_to_front(window, site, trigger);
}

/// 2026-12-28(外链秒开):同一时刻只允许一个原生亮窗工作线程。
/// 真机实测冷启动外链时 setup 早期亮窗与 open_link 的亮窗几乎同时发起，两枚线程
/// 并发对同一主窗做 ShowWindow，各阻塞约 1s 合计 2.1s 把主线程消息泵堵死，建宿位/
/// 建标签整段后移；后到的那次直接跳过（前一枚线程会把窗口显示并置前）。
///
/// 2027-01-02 加固(生产实况: 1.47.1 的亮窗线程 2027-01-01 04:33Z 起再没归还槽位):
/// 旧实现是一枚 AtomicBool，只靠工作线程自己收尾清 false。工作线程只要卡死在某个
/// 跨线程 Win32 调用里(或异常展开)，槽位就永远为 true ⇒ 之后所有托盘/图标/深链
/// 唤起都只打一行「原生前景线程仍在执行，跳过重复亮窗」就丢弃，窗口再也唤不起来。
/// 改成带时间戳、可被超时抢占的槽位 + RAII 守卫：占用超过 REVEAL_WORKER_STALE_MS
/// 未归还即视为失联，新来的唤起重新接管；旧线程万一醒来只清自己那枚时间戳。
#[cfg(target_os = "windows")]
static REVEAL_WORKER_STARTED_MS: std::sync::atomic::AtomicU64 =
    std::sync::atomic::AtomicU64::new(0);
#[cfg(target_os = "windows")]
const REVEAL_WORKER_STALE_MS: u64 = 3_000;
/// 亮窗线程最近一次推进到的阶段(0=未开始,1=解除cloak,2=显示,3=SetForegroundWindow,
/// 4=SwitchToThisWindow,5=鼠标注入,6=Alt键注入,7=AttachThreadInput,8=兜底置前,9=完成)。
/// 只用于槽位失联/跳过时把「卡在哪一步」写进日志，便于下一次直接定位。
#[cfg(target_os = "windows")]
static REVEAL_WORKER_STAGE: std::sync::atomic::AtomicU8 =
    std::sync::atomic::AtomicU8::new(0);

#[cfg(target_os = "windows")]
fn reveal_worker_stage_name(stage: u8) -> &'static str {
    match stage {
        0 => "未开始",
        1 => "解除cloak",
        2 => "显示窗口",
        3 => "SetForegroundWindow",
        4 => "SwitchToThisWindow",
        5 => "鼠标输入解锁",
        6 => "Alt键解锁",
        7 => "AttachThreadInput",
        8 => "兜底置前",
        9 => "完成",
        _ => "未知",
    }
}

/// 亮窗槽位能否由本次唤起占用(纯函数,便于单测):空槽(0) ⇒ 可占;
/// 已占用且未超 REVEAL_WORKER_STALE_MS ⇒ 不许抢(前一枚还在跑);
/// 超时 ⇒ 视为上一枚已失联,允许抢占接管。
#[cfg(target_os = "windows")]
fn can_claim_reveal_slot(started_ms: u64, now_ms: u64) -> bool {
    started_ms == 0 || now_ms.saturating_sub(started_ms) >= REVEAL_WORKER_STALE_MS
}

/// 槽位单调毫秒读数:从首次使用起算,+1 保证 0 永远只表示「空槽」。
#[cfg(target_os = "windows")]
fn reveal_worker_now_ms() -> u64 {
    static BASE: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
    BASE.get_or_init(std::time::Instant::now).elapsed().as_millis() as u64 + 1
}

/// 归还亮窗槽位(RAII):只清「槽里仍是自己这枚时间戳」的情况——被超时抢占后旧线程
/// 退出或 panic 展开都不得清掉新线程的占用;正常返回、提前 return、异常展开都会清。
#[cfg(target_os = "windows")]
struct RevealWorkerSlot(u64);
#[cfg(target_os = "windows")]
impl Drop for RevealWorkerSlot {
    fn drop(&mut self) {
        let _ = REVEAL_WORKER_STARTED_MS.compare_exchange(
            self.0,
            0,
            std::sync::atomic::Ordering::SeqCst,
            std::sync::atomic::Ordering::SeqCst,
        );
        REVEAL_WORKER_STAGE.store(9, std::sync::atomic::Ordering::SeqCst);
    }
}

/// 用户隐藏纪元（每次通过统一隐藏出口收起主窗就 +1）。
/// 隐藏前已排队或正在跑的原生亮窗线程、cloak 不可见显形线程在每次动手前核对它，
/// 发现已变化就立刻放弃——否则用户刚点关闭，几百毫秒前排队的那次亮窗把窗口又亮回来。
#[cfg(target_os = "windows")]
static USER_HIDE_EPOCH: std::sync::atomic::AtomicU64 =
    std::sync::atomic::AtomicU64::new(0);


/// 2027-01-01(隐藏待命·DWM cloak 不可见显形):
/// 隐藏 broker 常驻时先把主窗以 DWM cloak 形态显形（Win32 可见、DWM 不合成），
/// 让点击时不再同步 ShowWindow 阻塞主线程 ~0.5-0.8s；点击瞬间只需清 cloak + 置前。
#[cfg(target_os = "windows")]
static BROKER_CLOAK_ACTIVE: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);
#[cfg(target_os = "windows")]
static BROKER_CLOAK_SAVED_EXSTYLE: std::sync::atomic::AtomicIsize =
    std::sync::atomic::AtomicIsize::new(0);

#[cfg(target_os = "windows")]
unsafe fn set_dwm_cloak_raw(hwnd: windows::Win32::Foundation::HWND, on: bool) -> bool {
    use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CLOAK};
    let value: i32 = if on { 1 } else { 0 };
    DwmSetWindowAttribute(
        hwnd,
        DWMWA_CLOAK,
        &value as *const i32 as *const core::ffi::c_void,
        std::mem::size_of::<i32>() as u32,
    )
    .is_ok()
}

/// 待命窗不可见显形时同步 cloak 同进程的原生窗控覆盖层（`IhuiCaptionOverlay`），
/// 防止主窗被 cloak 后它自己以独立顶层窗露在桌面；显形时再一并解除。
#[cfg(target_os = "windows")]
fn cloak_own_caption_overlays(on: bool) -> usize {
    use windows::core::BOOL;
    use windows::Win32::Foundation::{HWND, LPARAM};
    use windows::Win32::System::Threading::GetCurrentProcessId;
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetClassNameW, GetWindowThreadProcessId, IsWindowVisible,
    };
    struct Ctx {
        pid: u32,
        on: bool,
        count: usize,
    }
    unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let ctx = &mut *(lparam.0 as *mut Ctx);
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == ctx.pid {
            let mut buf = [0u16; 32];
            let len = GetClassNameW(hwnd, &mut buf);
            if len > 0 {
                let cls = String::from_utf16_lossy(&buf[..len as usize]);
                if cls == "IhuiCaptionOverlay" && IsWindowVisible(hwnd).as_bool() {
                    if set_dwm_cloak_raw(hwnd, ctx.on) {
                        ctx.count += 1;
                    }
                }
            }
        }
        BOOL(1)
    }
    let mut ctx = Ctx {
        pid: unsafe { GetCurrentProcessId() },
        on,
        count: 0,
    };
    unsafe {
        let _ = EnumWindows(Some(cb), LPARAM(&mut ctx as *mut Ctx as isize));
    }
    ctx.count
}

/// 1.52.9(常驻热壳):低内存保护。开机常驻预挂主界面/预暖池会多占一份 WebView2
/// 渲染器内存，可用物理内存过低时宁可少预暖、点击后走按需加载，也不把机器拖垮。
#[cfg(target_os = "windows")]
const BROKER_PREWARM_MIN_AVAIL_MB: u64 = 900;

#[cfg(target_os = "windows")]
fn broker_prewarm_memory_ok() -> bool {
    match crate::system_memory::read_memory() {
        Some(reading) => {
            let avail_mb = reading.avail_physical_bytes / (1024 * 1024);
            if avail_mb < BROKER_PREWARM_MIN_AVAIL_MB {
                log::info!(
                    "[hidden-broker] 可用物理内存 {}MB < {}MB，跳过重预暖(保内存优先)",
                    avail_mb,
                    BROKER_PREWARM_MIN_AVAIL_MB
                );
                false
            } else {
                true
            }
        }
        // 读不到内存读数时不拿猜测阻断预暖(正常路径照常工作)。
        None => true,
    }
}

/// 1.52.9(常驻热壳):主界面控制器预启动。必须在主线程调用(wry 预启动缓存是线程本地的，
/// 与随后 add_child 同一 UI 线程)；容器/环境与普通两段式共用同一套 wry 预启动实现。
#[cfg(target_os = "windows")]
fn broker_prestart_main_controller() -> bool {
    let Some(hwnd) = crate::main_window_hwnd() else {
        return false;
    };
    let dir = std::env::var_os("LOCALAPPDATA")
        .map(|local| std::path::PathBuf::from(local).join(crate::app_identity::get()));
    let args = MAIN_PREWARM_ARGS.get().cloned();
    let ok = wry::prewarm_controller_for_child_window(hwnd.0 as isize, dir, args);
    crate::startup_trace(if ok {
        "hidden-broker-controller-prestart-ok"
    } else {
        "hidden-broker-controller-prestart-fail"
    });
    ok
}

/// 1.52.9(常驻热壳):停靠外链预暖池改到主界面就绪之后再建。旧顺序先建两枚外链
/// WebView2 再 cloak+预挂主界面，高负载下建池会占满主线程几十秒，常驻壳长时间没热好；
/// 现在先把主界面预热好(日常打开 5.5ms 的关键)，外链池随后在后台补齐且不抢主界面首屏。
#[cfg(target_os = "windows")]
fn schedule_broker_dock_prewarm_after_main(app: tauri::AppHandle) {
    let _ = std::thread::Builder::new()
        .name("ihui-broker-dockwarm".into())
        .spawn(move || {
            let deadline = std::time::Instant::now() + std::time::Duration::from_secs(15);
            while std::time::Instant::now() < deadline {
                if crate::embedded_browser_dock::external_click_recent(8000) {
                    log::info!("[hidden-broker] 已有外链点击，放弃本轮外链池预暖");
                    return;
                }
                if cold_shell_main_webview_attached() && crate::main_page_ready() {
                    break;
                }
                std::thread::sleep(std::time::Duration::from_millis(100));
            }
            if crate::embedded_browser_dock::external_click_recent(2000) {
                return;
            }
            if !broker_prewarm_memory_ok() {
                return;
            }
            // 留一点主页面首帧落定时间，再开始后台建外链预暖位。
            std::thread::sleep(std::time::Duration::from_millis(350));
            crate::embedded_browser_dock::spawn_dock_environment_prewarm(&app);
            crate::embedded_browser_dock::schedule_idle_external_prewarm(app.clone());
            // 池满且补位线程退出后，再预加载官网常用页(原来在 cloak 线程里紧贴池满做)。
            let warm_deadline = std::time::Instant::now() + std::time::Duration::from_secs(20);
            while std::time::Instant::now() < warm_deadline {
                if crate::embedded_browser_dock::external_click_recent(2000) {
                    return;
                }
                if crate::embedded_browser_dock::prewarm_pool_full(&app) {
                    crate::embedded_browser_dock::preload_external_warm_tab(&app);
                    return;
                }
                std::thread::sleep(std::time::Duration::from_millis(100));
            }
        });
}

/// 2027-01-01: 隐藏 broker 启动收尾后，在后台把主窗做「DWM cloak 不可见显形」。
/// 不抢焦点、不占任务栏：先临时置 WS_EX_TOOLWINDOW 再 cloak + ShowWindowNoActivate；
/// 点击外链时由 force_windows_foreground 清 cloak 并恢复原 exstyle 后置前。
#[cfg(target_os = "windows")]
pub(crate) fn schedule_hidden_broker_cloak_show(app: tauri::AppHandle) {
    if BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    let hide_epoch = USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst);
    let _ = std::thread::Builder::new()
        .name("ihui-broker-cloak".into())
        .spawn(move || {
            // 1.52.9(常驻热壳就绪优先):停靠预暖池已改为在主界面就绪后再建，这里不再等
            // 池满——高负载下池建满可拖到 30s 甚至直接跳过 cloak/premain，导致登录后的
            // 常驻壳长时间没热好、第一次点击仍走冷加载。只做一次极短静默确认无外链点击，
            // 就立刻 cloak 显形并预挂主界面；外链池在主界面加载完成后再后台补齐。
            std::thread::sleep(std::time::Duration::from_millis(80));
            if crate::embedded_browser_dock::external_click_recent(600_000) {
                log::info!("[hidden-broker] 已有外链点击，跳过 cloak 不可见显形");
                return;
            }
            // 留一点主线程队列落定时间，再做隐藏态对屏。
            std::thread::sleep(std::time::Duration::from_millis(120));
            if crate::embedded_browser_dock::external_click_recent(600_000) {
                log::info!("[hidden-broker] 已有外链点击，跳过 cloak 不可见显形");
                return;
            }
            if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
                log::info!("[hidden-broker] 用户已隐藏主窗，跳过 cloak 不可见显形");
                return;
            }
            let Some(hwnd) = crate::main_window_hwnd() else {
                return;
            };
            // 待命窗还隐藏着时先对到当前光标/前台窗口所在屏：隐藏窗口挪屏几乎零成本，
            // 避免点击后跨屏挪一扇已显形窗触发 WebView2 重排阻塞 1s+。
            let moved = adopt_main_window_to_cursor_monitor_now();
            log::info!("[hidden-broker] cloak 前待命窗对屏 moved={moved}");
            if moved {
                // 给主线程处理 WM_DPICHANGED 留时间，再把可能被等比放大的窗口夹回工作区。
                std::thread::sleep(std::time::Duration::from_millis(180));
                let _ = clamp_main_window_to_monitor_now();
            }
            use windows::Win32::UI::WindowsAndMessaging::{
                GetWindowLongPtrW, IsWindowVisible, SetWindowLongPtrW, ShowWindow, GWL_EXSTYLE,
                SW_SHOWNOACTIVATE, WS_EX_TOOLWINDOW,
            };
            if unsafe { IsWindowVisible(hwnd).as_bool() } {
                return;
            }
            if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
                log::info!("[hidden-broker] 用户已隐藏主窗，放弃 cloak 不可见显形");
                return;
            }
            if !unsafe { set_dwm_cloak_raw(hwnd, true) } {
                log::warn!("[hidden-broker] DWM cloak 不可用，保持原隐藏待命");
                return;
            }
            let saved_ex = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
            BROKER_CLOAK_SAVED_EXSTYLE.store(saved_ex, std::sync::atomic::Ordering::SeqCst);
            unsafe {
                let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, saved_ex | WS_EX_TOOLWINDOW.0 as isize);
            }
            BROKER_CLOAK_ACTIVE.store(true, std::sync::atomic::Ordering::SeqCst);
            let t = std::time::Instant::now();
            crate::startup_trace("broker-cloak-show-start");
            unsafe {
                let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
            }
            crate::startup_trace("broker-cloak-show-done");
            log::info!(
                "[hidden-broker] DWM cloak 不可见显形完成 耗时={}ms",
                t.elapsed().as_millis()
            );
            cloak_own_caption_overlays(true);
            let _ = std::thread::Builder::new()
                .name("ihui-broker-cloak-watch".into())
                .spawn(|| {
                    while BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst) {
                        cloak_own_caption_overlays(true);
                        std::thread::sleep(std::time::Duration::from_millis(120));
                    }
                });
            // 1.52.9(常驻热壳极致化):cloak 就绪后立刻在主线程预启动主界面 WebView2
            // 控制器(可见 8x8 预热容器，与普通两段式共用 wry 预启动)，再留 700ms 静默窗口；
            // 控制器约 430~530ms 的初始化与这段静默重叠，随后 add_child 直接认领已就绪控制器。
            // 用户从桌面图标/托盘唤起时 main 已挂载、页面已就绪，只做解除 cloak+置前。
            let premain_app = app.clone();
            let _ = app.run_on_main_thread(move || {
                startup_trace("hidden-broker-prestart-main");
                if !BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst)
                    || crate::embedded_browser_dock::external_click_recent(8000)
                    || cold_shell_main_webview_attached()
                {
                    return;
                }
                if !broker_prewarm_memory_ok() {
                    return;
                }
                let _ = broker_prestart_main_controller();
                let premain_app2 = premain_app.clone();
                let _ = std::thread::Builder::new()
                    .name("ihui-broker-premain".into())
                    .spawn(move || {
                        // 给预启动控制器留足完成窗口(430~530ms)；随后挂主界面时直接复用。
                        std::thread::sleep(std::time::Duration::from_millis(700));
                        startup_trace(&format!(
                            "hidden-broker-premain-wake cloak={} ext={} attached={}",
                            BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst),
                            crate::embedded_browser_dock::external_click_recent(8000),
                            cold_shell_main_webview_attached()
                        ));
                        if !BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst)
                            || crate::embedded_browser_dock::external_click_recent(8000)
                            || cold_shell_main_webview_attached()
                        {
                            return;
                        }
                        let handle = premain_app2.clone();
                        if let Err(e) = premain_app2.run_on_main_thread(move || {
                            startup_trace("hidden-broker-premain-main");
                            if !BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst)
                                || crate::embedded_browser_dock::external_click_recent(8000)
                                || cold_shell_main_webview_attached()
                            {
                                return;
                            }
                            startup_trace("hidden-broker-premain-start");
                            crate::embedded_browser_dock::prepare_hidden_broker_app_boot(&handle);
                            let _ = schedule_cold_shell_main_attach_deferred(&handle, 0);
                        }) {
                            startup_trace(&format!("hidden-broker-premain-post-err {e}"));
                        }
                        // 自愈：首次挂载失败/被打断时，cloak 仍在且无外链点击就再补两次。
                        for attempt in 0..2 {
                            std::thread::sleep(std::time::Duration::from_millis(2500));
                            if cold_shell_main_webview_attached()
                                || !BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst)
                                || crate::embedded_browser_dock::external_click_recent(8000)
                            {
                                break;
                            }
                            let retry_app = premain_app2.clone();
                            let _ = premain_app2.run_on_main_thread(move || {
                                if cold_shell_main_webview_attached()
                                    || !BROKER_CLOAK_ACTIVE.load(std::sync::atomic::Ordering::SeqCst)
                                    || crate::embedded_browser_dock::external_click_recent(8000)
                                {
                                    return;
                                }
                                startup_trace(&format!("hidden-broker-premain-retry{}", attempt + 1));
                                let _ = schedule_cold_shell_main_attach_deferred(&retry_app, 0);
                            });
                        }
                    });
            });
        });
}

#[cfg(target_os = "windows")]
fn spawn_reveal_window_worker(raw: isize, site: String) {
    use std::sync::atomic::Ordering;
    use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, GA_ROOT};
    let now = reveal_worker_now_ms();
    loop {
        let cur = REVEAL_WORKER_STARTED_MS.load(Ordering::SeqCst);
        if !can_claim_reveal_slot(cur, now) {
            log::info!(
                "[window-show] site={site} 原生前景线程仍在执行(阶段={})，跳过重复亮窗",
                reveal_worker_stage_name(REVEAL_WORKER_STAGE.load(Ordering::SeqCst))
            );
            return;
        }
        if cur != 0 {
            // 上一枚线程超过 REVEAL_WORKER_STALE_MS 没归还 ⇒ 已失联；抢占槽位重新亮窗，
            // 不再让它把窗口唤起永久焊死。旧线程的 RAII 守卫只认自己的时间戳，不会误清。
            log::warn!(
                "[window-show] site={site} 上一枚原生前景线程失联 {}ms(卡在 {} 阶段)，超时接管本次亮窗",
                now.saturating_sub(cur),
                reveal_worker_stage_name(REVEAL_WORKER_STAGE.load(Ordering::SeqCst))
            );
        }
        if REVEAL_WORKER_STARTED_MS
            .compare_exchange(cur, now, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
        {
            break;
        }
    }
    REVEAL_WORKER_STAGE.store(0, Ordering::SeqCst);
    let hide_epoch = USER_HIDE_EPOCH.load(Ordering::SeqCst);
    let spawned = std::thread::Builder::new()
        .name("ihui-reveal-fg".into())
        .spawn(move || {
            let _slot = RevealWorkerSlot(now);
            let raw = windows::Win32::Foundation::HWND(raw as *mut core::ffi::c_void);
            let hwnd = unsafe {
                let root = GetAncestor(raw, GA_ROOT);
                if root.0.is_null() { raw } else { root }
            };
            if USER_HIDE_EPOCH.load(Ordering::SeqCst) != hide_epoch {
                log::info!("[window-show] site={site} 排队期间用户已隐藏主窗 ⇒ 放弃本次亮窗");
                return;
            }
            force_windows_foreground(hwnd, &site, hide_epoch);
        });
    if spawned.is_err() {
        let _ = REVEAL_WORKER_STARTED_MS.compare_exchange(now, 0, Ordering::SeqCst, Ordering::SeqCst);
        REVEAL_WORKER_STAGE.store(0, Ordering::SeqCst);
    }
}

/// 2026-12-31 外链跨屏修复:外部程序(默认浏览器协议)唤起登录页时,若主窗上次停在
/// 另一块屏(例如虚拟副屏 / 不在跟前的显示器),页面其实已经打开、窗口也被置前,但用户
/// 在当前屏上什么都看不到。目标屏优先取前台窗口(用户刚点“登录”的那个程序)所在显示器,
/// 取不到才回落鼠标所在屏;只有主窗中心不在目标屏、且鼠标也不在主窗内时才移动;
/// 保持尺寸并水平居中到该屏工作区、夹进可用尺寸。纯函数便于单测;坐标为 Win32 物理像素。
#[cfg(target_os = "windows")]
fn cursor_monitor_target_rect(
    win: windows::Win32::Foundation::RECT,
    cursor: windows::Win32::Foundation::POINT,
    monitor: windows::Win32::Foundation::RECT,
    work: windows::Win32::Foundation::RECT,
) -> Option<windows::Win32::Foundation::RECT> {
    let center_x = win.left + (win.right - win.left) / 2;
    let center_y = win.top + (win.bottom - win.top) / 2;
    let center_on_monitor = center_x >= monitor.left
        && center_x < monitor.right
        && center_y >= monitor.top
        && center_y < monitor.bottom;
    let cursor_in_window = cursor.x >= win.left
        && cursor.x < win.right
        && cursor.y >= win.top
        && cursor.y < win.bottom;
    if center_on_monitor || cursor_in_window {
        return None;
    }
    let work_w = (work.right - work.left).max(1);
    let work_h = (work.bottom - work.top).max(1);
    let w = (win.right - win.left).max(320).min(work_w);
    let h = (win.bottom - win.top).max(240).min(work_h);
    let x = work.left + (work_w - w) / 2;
    let y = work.top + (work_h - h) / 2;
    Some(windows::Win32::Foundation::RECT {
        left: x,
        top: y,
        right: x + w,
        bottom: y + h,
    })
}

/// 在调用线程(必须 UI 主线程)上把主窗搬到“触发外链的那块屏”;返回是否真的移动了窗口。
///
/// 目标屏优先取当前前台窗口(就是用户刚点“登录”的那个程序)所在的显示器,拿不到才回落
/// 鼠标所在屏——鼠标可能停在别的屏上,前台窗口才是用户视线真正所在的位置。
#[cfg(target_os = "windows")]
fn adopt_main_window_to_cursor_monitor_now() -> bool {
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::System::Threading::GetCurrentProcessId;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, GetWindowPlacement, GetWindowRect,
        GetWindowThreadProcessId, IsIconic, IsZoomed, SetWindowPos, ShowWindow, SW_MAXIMIZE,
        SW_RESTORE, SWP_NOACTIVATE, SWP_NOZORDER, WINDOWPLACEMENT,
    };
    let Some(hwnd) = crate::main_window_hwnd() else {
        return false;
    };
    unsafe {
        let mut cursor = POINT::default();
        if GetCursorPos(&mut cursor).is_err() {
            return false;
        }
        // 前台窗口属于别的进程(触发外链的程序)时,用它中心点所在的屏做目标;前台是我们
        // 自己或取不到时,退回鼠标位置。
        let mut anchor = cursor;
        let foreground = GetForegroundWindow();
        if !foreground.0.is_null() && foreground != hwnd {
            let mut fg_pid = 0u32;
            GetWindowThreadProcessId(foreground, Some(&mut fg_pid));
            if fg_pid != GetCurrentProcessId() {
                let mut fg_rect = RECT::default();
                if GetWindowRect(foreground, &mut fg_rect).is_ok()
                    && fg_rect.right > fg_rect.left
                    && fg_rect.bottom > fg_rect.top
                {
                    anchor = POINT {
                        x: fg_rect.left + (fg_rect.right - fg_rect.left) / 2,
                        y: fg_rect.top + (fg_rect.bottom - fg_rect.top) / 2,
                    };
                }
            }
        }
        let monitor = MonitorFromPoint(anchor, MONITOR_DEFAULTTONEAREST);
        if monitor.0.is_null() {
            return false;
        }
        let mut info = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        if !GetMonitorInfoW(monitor, &mut info).as_bool() {
            return false;
        }
        let was_iconic = IsIconic(hwnd).as_bool();
        let was_zoomed = IsZoomed(hwnd).as_bool();
        let mut rect = RECT::default();
        let read_ok = if was_iconic {
            let mut placement = WINDOWPLACEMENT {
                length: std::mem::size_of::<WINDOWPLACEMENT>() as u32,
                ..Default::default()
            };
            if GetWindowPlacement(hwnd, &mut placement).is_ok() {
                rect = placement.rcNormalPosition;
                true
            } else {
                false
            }
        } else {
            GetWindowRect(hwnd, &mut rect).is_ok()
        };
        if !read_ok {
            return false;
        }
        let Some(target) = cursor_monitor_target_rect(rect, cursor, info.rcMonitor, info.rcWork)
        else {
            return false;
        };
        // 若待命窗当前是「cloak 不可见显形」态，跨屏挪动前先退回普通隐藏态：
        // 可见窗跨屏会触发 WebView2 重排阻塞 1s+；隐藏窗挪屏零成本，随后由 reveal
        // worker 走正常 ShowWindow 在新屏显形（仅跨屏回退路径，同屏仍走 cloak 快路）。
        if BROKER_CLOAK_ACTIVE.swap(false, std::sync::atomic::Ordering::SeqCst) {
            unsafe {
                let _ = set_dwm_cloak_raw(hwnd, false);
                let saved_ex = BROKER_CLOAK_SAVED_EXSTYLE.load(std::sync::atomic::Ordering::SeqCst);
                if saved_ex != 0 {
                    use windows::Win32::UI::WindowsAndMessaging::{
                        SetWindowLongPtrW, GWL_EXSTYLE,
                    };
                    let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, saved_ex);
                }
                let _ = ShowWindow(hwnd, windows::Win32::UI::WindowsAndMessaging::SW_HIDE);
            }
            cloak_own_caption_overlays(false);
            log::info!("[window-show] cloak 待命窗跨屏：先退回隐藏态再挪窗");
        }
        // 最大化窗先还原成普通窗再挪,挪完按目标屏重新最大化;否则直接设新外框。
        if was_zoomed {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        }
        let w = target.right - target.left;
        let h = target.bottom - target.top;
        let moved = SetWindowPos(
            hwnd,
            None,
            target.left,
            target.top,
            w,
            h,
            SWP_NOZORDER | SWP_NOACTIVATE,
        )
        .is_ok();
        if moved {
            log::info!(
                "[window-show] 外链主窗跨屏校正: old=({},{},{}x{}) -> new=({},{} {}x{}) cursor=({},{}) work=({},{},{}x{})",
                rect.left,
                rect.top,
                rect.right - rect.left,
                rect.bottom - rect.top,
                target.left,
                target.top,
                w,
                h,
                cursor.x,
                cursor.y,
                info.rcWork.left,
                info.rcWork.top,
                info.rcWork.right - info.rcWork.left,
                info.rcWork.bottom - info.rcWork.top
            );
        }
        if was_zoomed {
            let _ = ShowWindow(hwnd, SW_MAXIMIZE);
        }
        moved
    }
}

/// 跨屏 DPI 变化后把主窗收进当前屏可用区：Tauri/tao 在 WM_DPICHANGED 里按旧逻辑
/// 尺寸等比放大物理尺寸(左屏 1.75x 搬到右屏 2.0x 实测被拉成 2926x1550 超出 2560x1440)，
/// 这里在 DPI 落定后按实际工作区再夹一次尺寸并居中，避免窗口右侧/底部被屏幕切掉。
#[cfg(target_os = "windows")]
fn clamp_main_window_to_monitor_now() -> bool {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::UI::WindowsAndMessaging::{GetWindowRect, SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};
    let Some(hwnd) = crate::main_window_hwnd() else { return false };
    unsafe {
        let mut rect = RECT::default();
        if GetWindowRect(hwnd, &mut rect).is_err() {
            return false;
        }
        let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        if monitor.0.is_null() {
            return false;
        }
        let mut info = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        if !GetMonitorInfoW(monitor, &mut info).as_bool() {
            return false;
        }
        let work = info.rcWork;
        let work_w = (work.right - work.left).max(1);
        let work_h = (work.bottom - work.top).max(1);
        let w0 = rect.right - rect.left;
        let h0 = rect.bottom - rect.top;
        let w = w0.max(320).min(work_w);
        let h = h0.max(240).min(work_h);
        let overflow = rect.left < work.left
            || rect.top < work.top
            || rect.right > work.right
            || rect.bottom > work.bottom
            || w != w0
            || h != h0;
        if !overflow {
            return false;
        }
        let x = work.left + (work_w - w) / 2;
        let y = work.top + (work_h - h) / 2;
        let ok = SetWindowPos(
            hwnd,
            None,
            x,
            y,
            w,
            h,
            SWP_NOZORDER | SWP_NOACTIVATE,
        )
        .is_ok();
        if ok {
            log::info!(
                "[window-show] 跨屏 DPI 后窗口收进工作区: old=({},{},{}x{}) -> new=({},{} {}x{}) work=({},{},{}x{})",
                rect.left,
                rect.top,
                w0,
                h0,
                x,
                y,
                w,
                h,
                work.left,
                work.top,
                work_w,
                work_h
            );
        }
        ok
    }
}

/// 主线程执行“跨屏校正 + 立即把新几何落盘”。立即落盘是根治的一部分:只挪窗口不写
/// window-state,下次启动或下次还原仍会按旧副屏坐标恢复,问题会隔天复发。
#[cfg(target_os = "windows")]
fn adopt_main_window_and_persist(app: &tauri::AppHandle) -> bool {
    let moved = adopt_main_window_to_cursor_monitor_now();
    if moved {
        if let Err(e) = save_window_state(Some("main".to_string()), app.clone()) {
            log::warn!("[window-show] 外链跨屏校正后落盘失败: {e}");
        }
        let app_clamp = app.clone();
        let _ = std::thread::Builder::new()
            .name("ihui-cross-dpi-clamp".into())
            .spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(320));
                let _ = app_clamp.run_on_main_thread(|| {
                    let _ = clamp_main_window_to_monitor_now();
                });
            });
    }
    moved
}

/// 外链打开前调用:把主窗(必要时)移到用户当前视线所在的屏幕,避免窗口留在副屏/虚拟屏
/// 导致「点了登录什么都没弹出来」。非主线程调用时投回主线程并短暂等待(最多 250ms),
/// 确保随后的停靠宿位几何快照读到的就是移动后的主窗位置,并把新位置写入 window-state。
pub(crate) fn adopt_main_window_to_cursor_monitor_blocking(
    app: &tauri::AppHandle,
    already_on_main_thread: bool,
) {
    #[cfg(target_os = "windows")]
    {
        if already_on_main_thread {
            let _ = adopt_main_window_and_persist(app);
            return;
        }
        let (tx, rx) = std::sync::mpsc::channel::<bool>();
        let app_on_main = app.clone();
        match app.run_on_main_thread(move || {
            let _ = tx.send(adopt_main_window_and_persist(&app_on_main));
        }) {
            Ok(()) => match rx.recv_timeout(std::time::Duration::from_millis(250)) {
                Ok(moved) => {
                    if moved {
                        log::info!("[window-show] 外链进入前已把主窗搬到触发程序所在屏并落盘新位置");
                    }
                }
                Err(_) => log::warn!("[window-show] 外链跨屏校正等待主线程超时,继续按原位置亮窗"),
            },
            Err(e) => log::warn!("[window-show] 外链跨屏校正投递主线程失败: {e}"),
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, already_on_main_thread);
    }
}

#[cfg(all(test, target_os = "windows"))]
mod cursor_monitor_target_tests {
    use super::cursor_monitor_target_rect;
    use windows::Win32::Foundation::{POINT, RECT};

    fn rect(l: i32, t: i32, r: i32, b: i32) -> RECT {
        RECT {
            left: l,
            top: t,
            right: r,
            bottom: b,
        }
    }

    #[test]
    fn moves_window_from_secondary_display_to_cursor_primary_monitor() {
        // 真机实测:主屏 1966x823(0,0),副屏 1280x720(1966,0),主窗铺满副屏,鼠标在主屏。
        let win = rect(1966, 0, 3246, 720);
        let cursor = POINT { x: 500, y: 400 };
        let primary = rect(0, 0, 1966, 823);
        let work = rect(0, 0, 1966, 783);
        let target = cursor_monitor_target_rect(win, cursor, primary, work).expect("应搬家");
        assert_eq!(target.right - target.left, 1280);
        assert_eq!(target.bottom - target.top, 720);
        assert_eq!(target.left, (1966 - 1280) / 2);
        assert_eq!(target.top, (783 - 720) / 2);
    }

    #[test]
    fn keeps_window_when_already_on_cursor_monitor_or_cursor_inside() {
        let win = rect(300, 100, 1500, 800);
        let primary = rect(0, 0, 1966, 823);
        let work = rect(0, 0, 1966, 783);
        assert!(cursor_monitor_target_rect(win, POINT { x: 500, y: 400 }, primary, work).is_none());
        // 窗口中心在副屏但鼠标就在窗口里(用户正在用副屏的窗口) -> 不搬。
        let secondary_win = rect(1966, 0, 3246, 720);
        let all = rect(0, 0, 3246, 823);
        assert!(cursor_monitor_target_rect(
            secondary_win,
            POINT { x: 2400, y: 300 },
            all,
            all
        )
        .is_none());
    }

    #[test]
    fn clamps_oversized_window_into_target_work_area() {
        let win = rect(0, 0, 3000, 1000);
        let work = rect(0, 1040, 1920, 2080);
        // 鼠标在窗口内 -> 不搬(用户就在这块超大窗上操作)。
        assert!(cursor_monitor_target_rect(
            win,
            POINT { x: 100, y: 100 },
            rect(0, 0, 1920, 1040),
            work
        )
        .is_none());
        // 鼠标在另一块屏 -> 搬到该屏并夹进工作区尺寸。
        let target = cursor_monitor_target_rect(
            win,
            POINT { x: 100, y: 1100 },
            rect(0, 1040, 1920, 2080),
            work,
        )
        .expect("超大窗应夹进工作区");
        assert_eq!(target.left, 0);
        assert_eq!(target.right, 1920);
        assert_eq!(target.top, 1040 + (1040 - 1000) / 2);
        assert_eq!(target.bottom, target.top + 1000);
    }
}

#[cfg(all(test, target_os = "windows"))]
mod reveal_worker_slot_tests {
    use super::{can_claim_reveal_slot, reveal_worker_stage_name, REVEAL_WORKER_STALE_MS};

    #[test]
    fn 空槽可以占用() {
        assert!(can_claim_reveal_slot(0, 1));
        assert!(can_claim_reveal_slot(0, 123456));
    }

    #[test]
    fn 未超时的在跑线程不许抢占() {
        assert!(!can_claim_reveal_slot(1000, 1001));
        assert!(!can_claim_reveal_slot(1000, 1000 + REVEAL_WORKER_STALE_MS - 1));
    }

    #[test]
    fn 超时失联的线程槽位可被重新接管() {
        // 生产实况:亮窗线程 2027-01-01 04:33Z 起未归还槽位，之后 10 小时所有唤起全被跳过。
        assert!(can_claim_reveal_slot(1000, 1000 + REVEAL_WORKER_STALE_MS));
        assert!(can_claim_reveal_slot(1000, 1000 + 10 * 3600 * 1000));
        // 时间戳回绕/异常(now 比 started 小)绝不能判成「可抢占」去和活线程打架。
        assert!(!can_claim_reveal_slot(5000, 100));
    }

    #[test]
    fn 阶段名覆盖每个已知编码() {
        for code in 0u8..=9 {
            assert_ne!(reveal_worker_stage_name(code), "未知", "阶段 {code} 缺名字");
        }
        assert_eq!(reveal_worker_stage_name(250), "未知");
    }
}

#[cfg(not(target_os = "windows"))]
fn reveal_window_to_front_sync(window: &tauri::WebviewWindow, _site: &str, _trigger: &str) {
    let _ = window.show();
    let _ = window.set_focus();
}

#[cfg(target_os = "windows")]
fn force_windows_foreground(hwnd: windows::Win32::Foundation::HWND, site: &str, hide_epoch: u64) {
    if silent_launch_requested() {
        log::info!("[window-show] site={site} silent_launch=1 ⇒ 拒绝原生强制亮窗");
        return;
    }
    use windows::Win32::System::Threading::{AttachThreadInput, GetCurrentThreadId};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowThreadProcessId, IsIconic, IsWindowVisible,
        SetForegroundWindow, SetWindowPos, ShowWindowAsync, SwitchToThisWindow, GWL_EXSTYLE,
        HWND_TOP, SWP_ASYNCWINDOWPOS, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_RESTORE, SW_SHOW,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        keybd_event, mouse_event, KEYEVENTF_KEYUP, MOUSEEVENTF_MOVE, VK_MENU,
    };
    use windows::Win32::UI::WindowsAndMessaging::SetWindowLongPtrW;
    let t_native = std::time::Instant::now();
    if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
        log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生亮窗");
        return;
    }
    REVEAL_WORKER_STAGE.store(1, std::sync::atomic::Ordering::SeqCst);
    if BROKER_CLOAK_ACTIVE.swap(false, std::sync::atomic::Ordering::SeqCst) {
        let t_uncloak = std::time::Instant::now();
        let ok = unsafe { set_dwm_cloak_raw(hwnd, false) };
        cloak_own_caption_overlays(false);
        let saved_ex = BROKER_CLOAK_SAVED_EXSTYLE.load(std::sync::atomic::Ordering::SeqCst);
        if saved_ex != 0 {
            unsafe {
                let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, saved_ex);
            }
        }
        crate::startup_trace("reveal-worker-uncloaked");
        log::info!(
            "[window-show] site={site} 解除 DWM cloak 耗时={}ms ok={ok}",
            t_uncloak.elapsed().as_millis()
        );
    }
    crate::startup_trace("reveal-worker-start");
    unsafe {
        // 2026-12-28:后台工作线程执行前景兜底前先建消息队列——AttachThreadInput 要求
        // 调用的两个线程都有消息队列,否则挂接会静默失败。只做一次 PeekMessage,不 spin。
        let mut msg: windows::Win32::UI::WindowsAndMessaging::MSG = std::mem::zeroed();
        let _ = windows::Win32::UI::WindowsAndMessaging::PeekMessageW(
            &mut msg,
            None,
            0,
            0,
            windows::Win32::UI::WindowsAndMessaging::PM_NOREMOVE,
        );
        let mut t_show = 0u128;
        let mut t_bring = 0u128;
        let mut t_setfg = 0u128;
        let mut t_switch = 0u128;
        let mut t_mouse = 0u128;
        let mut t_alt = 0u128;
        let mut t_attach = 0u128;
        let mut t_fallback = 0u128;
        let iconic = IsIconic(hwnd).as_bool();
        if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
            log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生亮窗(show 前)");
            return;
        }
        if !IsWindowVisible(hwnd).as_bool() || iconic {
            REVEAL_WORKER_STAGE.store(2, std::sync::atomic::Ordering::SeqCst);
            let t = std::time::Instant::now();
            // 跨线程 ShowWindow 是同步 SendMessage，目标线程不泵消息时会一直等；后台亮窗
            // 线程改用投递式的 ShowWindowAsync（不等待目标线程），不把亮窗线程卡死。
            if iconic {
                let _ = ShowWindowAsync(hwnd, SW_RESTORE);
            } else {
                let _ = ShowWindowAsync(hwnd, SW_SHOW);
            }
            t_show = t.elapsed().as_millis();
            crate::startup_trace("reveal-worker-shown");
        }
        if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
            log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(show 后)");
            return;
        }
        // 先走直接置前：外部唤起方已 AllowSetForegroundWindow(ASFW_ANY)，SetForegroundWindow
        // 本身就会把窗口提到前台。实测旧的 BringWindowToTop 先手要阻塞 12~14ms 且仍未真正
        // 拿到前台，接着才挂接输入队列；改为直接 SetForegroundWindow，成功就零挂接。
        if GetForegroundWindow() != hwnd {
            REVEAL_WORKER_STAGE.store(3, std::sync::atomic::Ordering::SeqCst);
            let t = std::time::Instant::now();
            let _ = SetForegroundWindow(hwnd);
            t_setfg = t.elapsed().as_millis();
        }
        if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
            log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(setfg 后)");
            return;
        }
        if GetForegroundWindow() != hwnd {
            REVEAL_WORKER_STAGE.store(4, std::sync::atomic::Ordering::SeqCst);
            let t = std::time::Instant::now();
            unsafe {
                SwitchToThisWindow(hwnd, true);
            }
            t_switch = t.elapsed().as_millis();
            if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
                log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(switch 后)");
                return;
            }
            if GetForegroundWindow() != hwnd {
                // 零位移鼠标输入事件：让系统把“最后输入”记到本进程，解锁前台限制；
                // 不移动光标、不点击任何东西。随后给系统 2ms 落定再置前。
                REVEAL_WORKER_STAGE.store(5, std::sync::atomic::Ordering::SeqCst);
                let t = std::time::Instant::now();
                unsafe {
                    mouse_event(MOUSEEVENTF_MOVE, 0, 0, 0, 0);
                    std::thread::sleep(std::time::Duration::from_millis(2));
                    let _ = SetForegroundWindow(hwnd);
                }
                t_mouse = t.elapsed().as_millis();
                if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
                    log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(mouse 后)");
                    return;
                }
            }
            if GetForegroundWindow() != hwnd {
                REVEAL_WORKER_STAGE.store(6, std::sync::atomic::Ordering::SeqCst);
                let t = std::time::Instant::now();
                unsafe {
                    keybd_event(VK_MENU.0 as u8, 0, Default::default(), 0);
                    std::thread::sleep(std::time::Duration::from_millis(4));
                    keybd_event(VK_MENU.0 as u8, 0, KEYEVENTF_KEYUP, 0);
                    std::thread::sleep(std::time::Duration::from_millis(4));
                    let _ = SetForegroundWindow(hwnd);
                }
                t_alt = t.elapsed().as_millis();
                if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
                    log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(alt 后)");
                    return;
                }
            }
        }
        if GetForegroundWindow() != hwnd {
            let foreground = GetForegroundWindow();
            let fg_tid = if !foreground.0.is_null() {
                GetWindowThreadProcessId(foreground, None)
            } else {
                0
            };
            let cur_tid = GetCurrentThreadId();
            REVEAL_WORKER_STAGE.store(7, std::sync::atomic::Ordering::SeqCst);
            let t = std::time::Instant::now();
            let attached =
                fg_tid != 0 && fg_tid != cur_tid && AttachThreadInput(cur_tid, fg_tid, true).as_bool();
            if attached && USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
                let _ = AttachThreadInput(cur_tid, fg_tid, false);
                log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(attach 后)");
                return;
            }
            if attached {
                let _ = SetForegroundWindow(hwnd);
                if GetForegroundWindow() != hwnd {
                    // 不用 BringWindowToTop（同步 SendMessage，目标线程不泵消息就永久卡住
                    // 本工作线程）；改用投递式 SetWindowPos 抬 Z 序，不等待目标线程。
                    let _ = SetWindowPos(
                        hwnd,
                        Some(HWND_TOP),
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS,
                    );
                    let _ = SetForegroundWindow(hwnd);
                }
                let _ = AttachThreadInput(cur_tid, fg_tid, false);
            }
            t_attach = t.elapsed().as_millis();
        }
        if USER_HIDE_EPOCH.load(std::sync::atomic::Ordering::SeqCst) != hide_epoch {
            log::info!("[window-show] site={site} 用户已隐藏主窗 ⇒ 取消原生置前(fallback 前)");
            return;
        }
        if GetForegroundWindow() != hwnd {
            REVEAL_WORKER_STAGE.store(8, std::sync::atomic::Ordering::SeqCst);
            // 2026-12-28 实测:曾用「短暂 TOPMOST 再恢复」兜底，主线程里两次 SetWindowPos
            // 合计 531ms 且最终仍未抢到前台(foreground=false)，把后面的建宿位/建标签
            // 全排在主线程消息队列后。这里只在直路/挂接都失败后补一次抬 Z 序。
            let t = std::time::Instant::now();
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_TOP),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS,
            );
            let _ = SetForegroundWindow(hwnd);
            t_fallback = t.elapsed().as_millis();
        }
        if crate::startup_trace_enabled() {
            log::info!(
                "[window-show] site={site} 原生前景结果 foreground={}",
                GetForegroundWindow() == hwnd
            );
            log::info!(
                "[window-show] site={site} 原生前景分段(ms): show={t_show} bring={t_bring} setfg={t_setfg} switch={t_switch} mouse={t_mouse} alt={t_alt} attach={t_attach} fallback={t_fallback} total={}",
                t_native.elapsed().as_millis()
            );
        }
    }
    crate::startup_trace("reveal-worker-done");
}

/// 记忆里"当时这块屏的可用区"与当前可用区是否还算同一套配置(差 ≤2%)。
/// 分辨率或缩放变过(比如 1280 逻辑宽改成 2293)时,旧记忆就不再代表"用户在这块屏上
/// 想要的尺寸",应当按当前屏重算,而不是把窗口一直卡在旧的小尺寸上。
fn monitor_memory_matches(saved: Option<(f64, f64)>, current: (f64, f64)) -> bool {
    let Some((sw, sh)) = saved else {
        return true; // 旧格式没有记录可用区 ⇒ 按兼容处理,保留记忆
    };
    let dw = (sw - current.0).abs() / current.0.max(1.0);
    let dh = (sh - current.1).abs() / current.1.max(1.0);
    dw <= 0.02 && dh <= 0.02
}

/// 是否为「几乎铺满整个可用区」的普通窗尺寸。
///
/// 2026-12-31 立:旧版启动链路的 `fit_main_to_work_area` 会把非最大化主窗强制铺满
/// 可用区,并把外框/客户区尺寸写进 window-state.json(全局几何与每屏记忆都会中招)。
/// 去掉铺满逻辑后,如果仍把这份「假全屏」记录当用户上次的正常尺寸恢复,升级后的
/// 前几次启动看起来还是满屏。这里用宽≥97%、高≥93% 双条件识别旧版铺满遗留值:
/// 正常自适应默认是宽 90%/高 92%,不会误伤;真正的最大化有独立的 maximized 标志,
/// 不走本分支。命中后丢弃这份几何,重新按当前屏记忆或自适应默认尺寸恢复。
fn size_fills_work_area(w: f64, h: f64, ww: f64, wh: f64) -> bool {
    ww > 0.0 && wh > 0.0 && w >= ww * 0.97 && h >= wh * 0.93
}

/// 选尺寸的纯函数(便于单测):有该显示器的记忆值就夹进区间用记忆值,
/// 没有就退回自适应默认值;两种来源都要过同一套 [min, cap] 夹取。
fn choose_size_for_monitor(
    memory: Option<(f64, f64)>,
    adaptive: (f64, f64),
    min: (f64, f64),
    max: (f64, f64),
) -> (f64, f64) {
    let (w, h) = memory.unwrap_or(adaptive);
    let clamp_axis = |v: f64, lo: f64, hi: f64| v.clamp(lo, hi.max(lo));
    (
        clamp_axis(w, min.0, max.0),
        clamp_axis(h, min.1, max.1),
    )
}

/// 保存指定窗口当前位置 / 尺寸 / 最大化状态到 store。
/// label: 窗口标签(main/admin),默认 "main"。2026-07-27 立:支持多窗口独立持久化。
#[tauri::command]
fn save_window_state(label: Option<String>, app: tauri::AppHandle) -> Result<OkResult, String> {
    let label = label.as_deref().unwrap_or("main");
    let window = app
        .get_webview_window(label)
        .ok_or_else(|| format!("window {} not found", label))?;
    let store = app.store(WINDOW_STORE_FILE).map_err(|e| e.to_string())?;
    // 最小化态不能落盘(2026-11-30 立):最小化时 Windows 把窗口挪到 -32000、
    // 尺寸缩成 160×39,写下去就把"用户上次真正摆放的几何"顶成垃圾值。
    // 真机踩过:盘上留下 window.main.x=-32000 / width=160,下次启动要重整一轮才能用。
    // 这里直接跳过 —— 上一次正常几何继续有效。
    if window.is_minimized().unwrap_or(false) {
        log::info!(
            "[desktop] 窗口处于最小化,跳过几何落盘(保留上一次有效几何),label={}",
            label
        );
        return Ok(OkResult { ok: true });
    }
    let maximized = is_window_really_maximized(&window);
    if maximized {
        // 2026-12-31:最大化外框是 Windows 往屏幕外扩一圈的尺寸,不是用户想要的
        // 普通窗几何。只记"最大化"标志,保留上一次普通几何/每屏记忆,下次启动或
        // 还原都还有正确的小窗尺寸可回。
        store.set(win_key(label, "maximized"), true);
        store.save().map_err(|e| e.to_string())?;
        return Ok(OkResult { ok: true });
    }
    let pos = window.outer_position().map_err(|e| e.to_string())?;
    let size = window.outer_size().map_err(|e| e.to_string())?;
    store.set(win_key(label, "x"), pos.x);
    store.set(win_key(label, "y"), pos.y);
    store.set(win_key(label, "width"), size.width);
    store.set(win_key(label, "height"), size.height);
    store.set(win_key(label, "maximized"), false);
    // 2026-11-30 立:同一次保存里再记一份"这台显示器上的尺寸"(逻辑像素),
    // 换屏回来时按显示器各自恢复,而不是全部共用一个值。
    save_monitor_size(&store, label, &window);
    store.save().map_err(|e| e.to_string())?;
    Ok(OkResult { ok: true })
}

/// 从 store 恢复指定窗口位置 / 尺寸 / 最大化状态(应用启动时调用)。
/// label: 窗口标签(main/admin),默认 "main"。
/// 多显示器校验:若窗口中心点不在任何显示器内(外接显示器已断开),fallback 到 center()。
#[tauri::command]
fn restore_window_state(label: Option<String>, app: tauri::AppHandle) -> Result<OkResult, String> {
    let label = label.as_deref().unwrap_or("main");
    let window = app
        .get_webview_window(label)
        .ok_or_else(|| format!("window {} not found", label))?;
    let store = app.store(WINDOW_STORE_FILE).map_err(|e| e.to_string())?;
    // 2026-11-30 立:先把"已经不在场的显示器"留下的尺寸记忆清掉,再做恢复决策。
    // 远程桌面会话、拔掉的外接屏都会留下孤儿键;清掉后本轮恢复只面对真实存在的屏。
    prune_monitor_memory(&store, label, &window);
    if let Some(true) = store
        .get(win_key(label, "maximized"))
        .and_then(|v| v.as_bool())
    {
        // 观测点(G-1038429 采样归因用,非 show 调用):持久化的"上次是最大化"会在启动恢复时
        // 被重放,而 tao 的 set_maximized 在 Windows 上是带显示语义的窗口操作 —— 它属于
        // "谁把窗口弄可见了"的候选,必须能在日志里被看见或被排除。
        log::info!("[window-show] site=restore_state_maximize trigger=非 show 调用——恢复持久化最大化(set_maximized 在 Windows 有显示语义),label={}", label);
        let _ = window.maximize();
        STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
        return Ok(OkResult { ok: true });
    }
    let x = store.get(win_key(label, "x")).and_then(|v| v.as_i64());
    let y = store.get(win_key(label, "y")).and_then(|v| v.as_i64());
    let w = store.get(win_key(label, "width")).and_then(|v| v.as_u64());
    let h = store
        .get(win_key(label, "height"))
        .and_then(|v| v.as_u64());
    if let (Some(x), Some(y), Some(w), Some(h)) = (x, y, w, h) {
        use tauri::PhysicalPosition;
        use tauri::PhysicalSize;
        let mut geometry_corrected = false;
        // 2026-12-31:先识别旧版启动强制铺满写下的「假全屏」全局几何(非最大化但几乎
        // 占满整个可用区)。命中时不要按它恢复,直接走当前屏记忆/自适应默认尺寸,
        // 否则升级后前几次启动仍会看起来满屏。
        let saved_fills_work_area = current_work_area(&window)
            .map(|(_, _, ww, wh)| {
                let scale = window.scale_factor().unwrap_or(1.0).max(0.01);
                size_fills_work_area(w as f64, h as f64, ww * scale, wh * scale)
            })
            .unwrap_or(false);
        if saved_fills_work_area {
            log::info!(
                "[desktop] 检测到旧版启动铺满遗留的满幅普通窗几何 {}x{},改按当前屏记忆/自适应恢复",
                w,
                h
            );
            let _ = adapt_window_to_screen(&window);
            geometry_corrected = true;
        } else {
            // 2026-09-01 修复"窗口过窄":旧版本遗留的 window-state.json 可能保存过
            // 比当前 minWidth 还小的尺寸,直接恢复会让窗口异常窄;同时屏幕分辨率变化
            // 后旧尺寸可能超屏。统一 clamp 到 [min_inner_size, 屏幕可用区 92%]。
            // 2026-12-14 根治启动“右侧先缺 77px 再补满”:restore 不能用自适应
            // clamp_dynamic 的 96% 上限(1920×0.96=1843),否则每次启动都会先恢复成
            // 1843 宽、再由 2s 后的铺满线程补到 1920。恢复只允许按真实可用区夹取。
            let (cw, ch) = clamp_to_work_area(&window, w as u32, h as u32);
            if cw != w as u32 || ch != h as u32 {
                log::info!(
                    "[desktop] restore window state clamped: {}x{} -> {}x{}",
                    w, h, cw, ch
                );
                geometry_corrected = true;
            }
            // 先设置 size,再设置 position,避免最大化状态下 set_position 失效
            let _ = window.set_size(PhysicalSize::new(cw, ch));
            let _ = window.set_position(PhysicalPosition::new(x as i32, y as i32));
        }
        // 多显示器校验:窗口中心点不在任何显示器内时 fallback 到 center()
        // 场景:上次关闭时窗口在外接显示器,本次启动未接外接显示器
        if !is_window_visible_on_any_monitor(&window) {
            center_in_work_area(&window);
            geometry_corrected = true;
        }
        // 2026-11-30 立:这块屏留下过记忆、但值已过期(分辨率/缩放变过)⇒ 直接按当前屏
        // 重算默认尺寸。否则会停在一个"上一套屏幕配置下的尺寸被夹到当前可用区边"的
        // 中间态:实测会在 1848×805 的可用区上开出满屏窗口,而不是 90% 的默认尺寸。
        if has_monitor_memory(&store, label, &window)
            && load_monitor_size(&store, label, &window).is_none()
        {
            let _ = adapt_window_to_screen(&window);
            geometry_corrected = true;
        }
        // 2026-11-30 立:这里**不再**立刻套用"这台显示器"的历史尺寸。
        // 真机复现:窗口还是隐藏态、尚未真正落到某块屏上时,current_monitor 可能还指向
        // 主屏或鼠标所在屏;此刻套记忆会拿错屏的尺寸(实测把 DISPLAY1 的 1920 套到了
        // DISPLAY5 的 2772 宽屏上,窗口反而超出屏幕,随后又被判为"越界"夹回来)。
        // 改为等窗口显示落定后(2s 兜底)再做一次 settle:那时 current_monitor 才是真的,
        // 由 reclamp_to_current_monitor 统一处理"有记忆就恢复、没记忆就只夹越界"。
        // 2026-12-29(外链秒开·首显去阻塞):持久化几何已在上面套用到窗口,Windows 主窗
        // 首次亮窗无需再在 Focused/ShowWindow 回调里同步 reclamp(会走 Tauri monitor/size/
        // position 同步调用,实测把首次 ShowWindow 拖约 0.9s);直接标记已落定,保留下面的
        // 可见后兜底线程按需校正。
        if cfg!(target_os = "windows") && label == "main" {
            STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
        }
        let win = window.clone();
        std::thread::spawn(move || {
            // 等窗口真正显示出来再结算。真机实测:restore 在页面加载前就被调用,而窗口是
            // page_load_finished 才 show 的,固定 2s 常常还没显示 —— 那一次 settle 会直接
            // 空过(以前就因为这条,记忆值根本没被套上)。网络慢时首屏可能十几秒才加载完,
            // 所以这里最多等 5 分钟,每 0.5s 探一次(只在后台线程等,不挡任何界面操作)。
            for _ in 0..600 {
                std::thread::sleep(std::time::Duration::from_millis(500));
                if win.is_visible().unwrap_or(false) {
                    break;
                }
            }
            let win2 = win.clone();
            let _ = win.run_on_main_thread(move || {
                if !win2.is_visible().unwrap_or(false) {
                    log::info!("[desktop] 窗口 5 分钟内仍未显示,跳过启动结算");
                    STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
                    return;
                }
                let _ = reclamp_to_current_monitor(&win2, true);
                STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
                log::info!(
                    "[desktop] 启动后按当前显示器落定尺寸:after={:?}",
                    win2.outer_size().ok()
                );
            });
        });
        // 2026-11-19 立:盘面几何被修正过(clamp / 居中兜底)时把**最终实际几何**写回一次。
        // 立因:旧版本可能留下 -32000/75x28 这类垃圾几何(最小化残留),此前只在内存里兜底,
        // 盘面永不改 ⇒ ① 每次启动都重走一遍兜底;② "盘上记的几何"与用户真实看到的窗口长期
        // 不一致,下一次 Resized/Moved 之前都没人纠正它。回写后即幂等:下次读到干净几何不再修正。
        //
        // 2026-11-30 修(别再覆盖显示器记忆):这块屏**有记忆**的时刻不能回写 —— 此刻的尺寸
        // 只是"全局几何被夹到当前可用区"的中间态,回写会把用户在这块屏上的真实尺寸
        // (比如 1600×900)直接顶成 1848×805,随后 settle 反而按被顶掉的值恢复,记忆就废了。
        // 有记忆时一律交给 2s 的 settle(按记忆恢复/按当前屏重算),再让它自己的 Resized 落盘。
        if geometry_corrected && !has_monitor_memory(&store, label, &window) {
            match save_window_state(Some(label.to_string()), app.clone()) {
                Ok(_) => log::info!(
                    "[desktop] 窗口几何已被修正,已写回干净几何(盘面与内存对齐),label={label}"
                ),
                Err(e) => {
                    log::warn!("[desktop] 修正后几何回写失败(下次启动会再兜底一次): {e}")
                }
            }
        } else if geometry_corrected {
            log::info!(
                "[desktop] 本屏已有尺寸记忆,跳过启动期的几何回写(避免把记忆顶成中间态),label={label}"
            );
        }
    } else {
        // 2026-12-31(启动恢复尺寸根治):只有「盘面无持久化记录」时才推导默认尺寸;
        // 有记录时上面已经按上次关闭时的窗口几何(或最大化标志)恢复,绝不能再用
        // 「可用区铺满」覆盖。Windows 主窗曾为「外链秒开」在无记录分支跳过自适应、
        // 改由 setup 的 fit_main_to_work_area 无条件铺满,结果每次普通启动都变成
        // 满屏(用户反馈「默认打开尺寸还是全屏」)。现统一走自适应尺寸:无记录时
        // 按可用区推导,有记录时走上面的持久化恢复;冷启动外链引导阶段仍按原样
        // 跳过(由纯原生两段式窗口自己铺满)。
        let is_windows_main = cfg!(target_os = "windows") && label == "main";
        let cold_boot_layout = crate::cold_external_boot_active();
        if !cold_boot_layout {
            let _ = adapt_window_to_screen(&window);
            if is_windows_main {
                // 2026-12-29(外链秒开·首显去阻塞):几何已在此落定,立刻标记启动结算,
                // 避免首次 ShowWindow 触发 Focused 事件时同步 reclamp 拖慢首显。
                STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
                log::info!(
                    "[desktop] Windows 主窗首次启动按可用区自适应尺寸落定（不再无条件铺满）"
                );
            }
        } else {
            log::info!(
                "[desktop] 冷启动外链引导阶段：跳过自适应尺寸推导，主窗保持工作区满幅落定"
            );
        }
        // 2026-11-30 真机复现:启动早期 window.current_monitor() 可能还取不到显示器
        // (WebView/窗口刚创建,monitor 枚举未就绪),此时 adaptive_default_size 会退回
        // conf 最小尺寸(=1280x720),开出来的窗口偏窄。这里在 1.5s 后再补一次:
        // 只在"盘面无持久化记录"的这次启动补,用户自己拖过的尺寸不会被动。
        if !cold_boot_layout {
            let win = window.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(1500));
                let win2 = win.clone();
                let _ = win.run_on_main_thread(move || {
                    let before = win2.outer_size().ok();
                    let _ = adapt_window_to_screen(&win2);
                    STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
                    log::info!(
                        "[desktop] 延时二次自适应(monitor 就绪后):before={:?} after={:?}",
                        before,
                        win2.outer_size().ok()
                    );
                });
            });
        }
    }
    Ok(OkResult { ok: true })
}

/// 校验窗口中心点是否在任意一个显示器可见区域内。
/// 用于 restore_window_state 时防止窗口恢复到已断开的外接显示器坐标。
fn is_window_visible_on_any_monitor(window: &tauri::WebviewWindow) -> bool {
    // Manager trait 提供 available_monitors()(已 use tauri::Manager)
    let monitors = match window.available_monitors() {
        Ok(m) => m,
        Err(_) => return true, // 无法获取显示器列表时不拦截,保持原行为
    };
    if monitors.is_empty() {
        return true;
    }
    let win_pos = match window.outer_position() {
        Ok(p) => p,
        Err(_) => return true,
    };
    let win_size = match window.outer_size() {
        Ok(s) => s,
        Err(_) => return true,
    };
    // 窗口中心点
    let center_x = win_pos.x + (win_size.width as i32) / 2;
    let center_y = win_pos.y + (win_size.height as i32) / 2;
    // 中心点在任意显示器范围内即视为可见
    for monitor in monitors {
        let mon_pos = monitor.position();
        let mon_size = monitor.size();
        if center_x >= mon_pos.x
            && center_x <= mon_pos.x + mon_size.width as i32
            && center_y >= mon_pos.y
            && center_y <= mon_pos.y + mon_size.height as i32
        {
            return true;
        }
    }
    false
}

/// 重置指定窗口状态(清除 store 中的窗口记录,下次启动用默认尺寸)。
/// label: 窗口标签(main/admin),默认 "main"。2026-07-27 立:支持多窗口独立重置。
#[tauri::command]
fn reset_window_state(label: Option<String>, app: tauri::AppHandle) -> Result<OkResult, String> {
    let label = label.as_deref().unwrap_or("main");
    let store = app.store(WINDOW_STORE_FILE).map_err(|e| e.to_string())?;
    store.delete(win_key(label, "x"));
    store.delete(win_key(label, "y"));
    store.delete(win_key(label, "width"));
    store.delete(win_key(label, "height"));
    store.delete(win_key(label, "maximized"));
    // 2026-11-30:连"每台显示器的尺寸记忆"一起清 —— 重置的语义是"回到自适应默认",
    // 只清全局几何却留着显示器记忆,下次启动仍会被记忆值顶回来。
    let prefix = format!("window.{}.mon.", label);
    let keys: Vec<String> = store
        .keys()
        .into_iter()
        .filter(|k| k.starts_with(&prefix))
        .collect();
    for k in keys {
        store.delete(&k);
    }
    store.save().map_err(|e| e.to_string())?;
    Ok(OkResult { ok: true })
}

/// 显示器可用区(逻辑像素)= (x, y, w, h)。
///
/// 为什么不再用"屏高减 48"的经验值:任务栏高度随系统缩放变化(150% 下是 72 物理 = 48 逻辑,
/// 100% 下是 40),还能停靠在左/上/右;多屏时每块屏各自不同;自动隐藏时可用区就是整屏。
/// 一个常数盖不住这些情况。Tauri 2.11 的 `Monitor::work_area()` 给的是系统算好的可用区,
/// 是唯一可靠来源;只有它返回不合理值(0 或过小)时才退回经验值兜底。
fn monitor_work_logical(m: &tauri::Monitor, scale: f64) -> (f64, f64, f64, f64) {
    let wa = m.work_area();
    let w = wa.size.width as f64 / scale;
    let h = wa.size.height as f64 / scale;
    if w >= 320.0 && h >= 240.0 {
        return (
            wa.position.x as f64 / scale,
            wa.position.y as f64 / scale,
            w,
            h,
        );
    }
    let s = m.size();
    (
        0.0,
        0.0,
        (s.width as f64 / scale).max(320.0),
        (s.height as f64 / scale - 48.0).max(240.0),
    )
}

/// 取窗口当前所在显示器的可用区(逻辑像素);取不到显示器返回 None。
fn current_work_area(window: &tauri::WebviewWindow) -> Option<(f64, f64, f64, f64)> {
    let scale = window.scale_factor().unwrap_or(1.0);
    monitor_of(window).map(|m| monitor_work_logical(&m, scale))
}

/// 把窗口摆到当前显示器**可用区**正中(不是整屏正中:任务栏在左/上时整屏居中会压住
/// 任务栏,或者被系统挤回去,露出一截在屏外)。
fn center_in_work_area(window: &tauri::WebviewWindow) {
    let Some((wx, wy, ww, wh)) = current_work_area(window) else {
        let _ = window.center();
        return;
    };
    let Ok(size) = window.outer_size() else {
        let _ = window.center();
        return;
    };
    let scale = window.scale_factor().unwrap_or(1.0);
    let wl = size.width as f64 / scale;
    let hl = size.height as f64 / scale;
    let x = wx + (ww - wl) / 2.0;
    let y = wy + (wh - hl) / 2.0;
    let _ = window.set_position(tauri::LogicalPosition::new(x.max(wx).round(), y.max(wy).round()));
}

/// 按当前显示器算一个"自适应默认尺寸"(2026-11-30 立,取代写死默认尺寸)。
///
/// 立因:`tauri.conf.json` 里写死的默认尺寸只能适配一类屏幕 —— 在 3048x2032/150%
/// 的机器上开出来是 1884x917 逻辑,放到 1920x1080/150%(逻辑 1280x720)会高出屏幕
/// 197,底部输入区被任务栏吃掉;放到 1366x768/100% 则宽高双溢出。所以默认值改为
/// 由**当前显示器逻辑尺寸**推导,而不是常量。
///
/// 取值口径(按项目区域尺寸校核,详见 adaptive_logical_from_work):
/// - 宽 = 可用区宽 * 0.90,夹在 [min(1280,可用宽), 1920];1280 是停靠档硬门槛
///   (AI_PANEL_BREAKPOINTS.floatMax=1279,低于它面板只能浮窗,用户会觉"固定不住");
///   1920 以上再宽对 160 侧栏 + 480 面板布局没有增量。
/// - 高 = 可用区高 * 0.92,夹在 [min(720,可用高), 1100]。
/// 返回物理像素(与 set_size 的口径一致);取不到显示器时退回 conf 的最小尺寸。
fn adaptive_default_size(window: &tauri::WebviewWindow) -> tauri::PhysicalSize<u32> {
    let scale = window.scale_factor().unwrap_or(1.0);
    // conf 的最小尺寸(逻辑像素),换算成物理
    let (min_w_phys, min_h_phys) = window
        .app_handle()
        .config()
        .app
        .windows
        .iter()
        .find(|c| c.label == window.label())
        .and_then(|c| match (c.min_width, c.min_height) {
            (Some(mw), Some(mh)) => Some(((mw * scale) as u32, (mh * scale) as u32)),
            _ => None,
        })
        .unwrap_or(((1280.0 * scale) as u32, (720.0 * scale) as u32));
    let Some((_, _, work_w, work_h)) = current_work_area(window) else {
        // 取不到显示器:退回 conf 最小尺寸,不猜屏幕
        return tauri::PhysicalSize::new(min_w_phys, min_h_phys);
    };
    let (want_w, want_h) = adaptive_logical_from_work(work_w, work_h);
    let phys_w = ((want_w * scale as f64) as u32).max(min_w_phys.min((work_w * scale) as u32));
    let phys_h = ((want_h * scale as f64) as u32).max(min_h_phys.min((work_h * scale) as u32));
    tauri::PhysicalSize::new(phys_w, phys_h)
}

/// 自适应默认尺寸的纯函数部分(逻辑像素,便于单测):
/// 输入显示器**可用区**逻辑尺寸(已扣任务栏),输出窗口该开的逻辑宽高。
///
/// 为什么不是简单乘个比例:
/// - 小屏(≤1280 宽 / 或可用高 ≤800)不留 4% 边距,直接取满 —— 1280 是停靠档硬门槛,
///   按 96% 会算出 1229,面板掉回浮窗档,用户感知就是"面板又固定不住了"。
/// - 下限(停靠宽 1280 / 面板最小高 720)本身也可能比可用区大,所以下限取
///   min(1280, 可用宽) 与 min(720, 可用高):宁可窗口贴满屏,也不开出一个比屏幕还大的窗。
fn adaptive_logical_from_work(work_w: f64, work_h: f64) -> (f64, f64) {
    let usable_w = work_w.max(320.0);
    let usable_h = work_h.max(240.0);
    let floor_w = 1280.0_f64.min(usable_w);
    let floor_h = 720.0_f64.min(usable_h);
    let cap_w = if usable_w <= 1280.0 { usable_w } else { usable_w * 0.96 };
    let cap_h = if usable_h <= 800.0 { usable_h } else { usable_h * 0.96 };
    let want_w = (usable_w * 0.90).clamp(floor_w, 1920.0).min(cap_w.max(floor_w));
    let want_h = (usable_h * 0.92).clamp(floor_h, 1100.0).min(cap_h.max(floor_h));
    (want_w.round(), want_h.round())
}

/// 跨屏 / 改缩放 / 分辨率变化后的重夹兜底(2026-11-30 立)。
///
/// 场景:窗口从 4K(150%) 拖到 1080p(100%)、系统设置里把缩放从 125% 改到 150%、
/// 外接屏拔掉、远程桌面会话把分辨率改小。此时**物理尺寸没变但逻辑尺寸/可用区变了** ——
/// 150% 下 1920 逻辑宽,到 200% 只剩 960 逻辑宽,AI 面板直接掉出停靠档;反过来说
/// 100% 的窗口拖到 200% 屏上又可能超出可用区。这里重夹一次:只"夹"不"扩"到默认值,
/// 用户自己调的尺寸只在越界时才被修正。
///
/// `use_memory=false` 用于看门狗:只做越界夹取,不套历史尺寸(避免把用户刚拖好的尺寸
/// 又按 600ms 前的盘面记录顶回去)。
fn reclamp_to_current_monitor(window: &tauri::WebviewWindow, use_memory: bool) -> Result<(), String> {
    // 最大化态不套记忆/不夹取:系统最大化本身就是按工作区排的,任何"恢复小窗"的
    // 动作都会把最大化顶掉(2026-12-31 还原弹回的同类入口统一挡在这里)。
    if is_window_really_maximized(window) || window.is_minimized().unwrap_or(false) {
        return Ok(());
    }
    let Some((_, _, work_w, work_h)) = current_work_area(window) else {
        return Ok(());
    };
    sync_min_size(window, work_w, work_h);
    if use_memory {
        // 有记忆就按记忆:连位置一起恢复;只有"位置记忆缺失"时才居中兜底。
        if let Some(has_pos) = apply_monitor_memory(window, window.label()) {
            if !has_pos {
                center_in_work_area(window);
            }
            return Ok(());
        }
    }
    let cur = window.inner_size().map_err(|e| e.to_string())?;
    let (cw, ch) = clamp_to_work_area(window, cur.width, cur.height);
    // 跨两块屏的窗口不夹(用户故意的宽窗),只保留"整体跑到屏外"的兜底
    if monitors_touched(window) < 2 && (cw != cur.width || ch != cur.height) {
        window
            .set_size(tauri::PhysicalSize::new(cw, ch))
            .map_err(|e| e.to_string())?;
        center_in_work_area(window);
        log::info!(
            "[desktop] 跨屏重夹:{}x{} -> {}x{}(可用区逻辑 {}x{})",
            cur.width,
            cur.height,
            cw,
            ch,
            work_w,
            work_h
        );
    }
    Ok(())
}

/// 去抖用的代数计数:连续 Moved 只让最后一次真正执行。
static RECLAMP_GEN: std::sync::LazyLock<std::sync::atomic::AtomicU64> =
    std::sync::LazyLock::new(|| std::sync::atomic::AtomicU64::new(0));
/// 落盘用的独立代数计数。与 RECLAMP_GEN 分开:一次 Resized 不该把还没执行的重夹作废
/// (合用一个计数时,用户拖到小屏后紧接着的尺寸事件会把"按新屏夹取"顶掉)。
static PERSIST_GEN: std::sync::LazyLock<std::sync::atomic::AtomicU64> =
    std::sync::LazyLock::new(|| std::sync::atomic::AtomicU64::new(0));
/// 上一次看到的显示器身份键,用于判断"是不是真的换了屏"。
static LAST_MONITOR_KEY: std::sync::LazyLock<std::sync::Mutex<Option<String>>> =
    std::sync::LazyLock::new(|| std::sync::Mutex::new(None));
/// 上一次看到的"最大化"状态:用于识别"最大化 → 还原"翻转。
/// 还原出来的尺寸是最大化之前记的,可能来自另一块屏/另一套缩放,必须按当前屏再夹一次。
static LAST_MAXIMIZED: std::sync::LazyLock<std::sync::Mutex<Option<bool>>> =
    std::sync::LazyLock::new(|| std::sync::Mutex::new(None));
/// 启动结算(按当前显示器恢复尺寸/位置)是否已完成。
/// 为什么需要:启动瞬间窗口会先按 conf 的默认值/全局几何显示出来,这次显示会触发
/// Resized → 600ms 去抖落盘。如果这次落盘跑在结算之前,它会把"还没套上记忆"的中间态
/// (居中后的尺寸和位置)写进这块屏的记忆键,**把用户真实的每屏记忆顶掉**,随后结算
/// 反而按被顶掉的值执行 —— 真机实测记忆 1500×900@(300,120) 最后变成居中 (259,199)。
/// 结算完成前一律不写显示器记忆。
static STARTUP_SETTLED: std::sync::LazyLock<std::sync::atomic::AtomicBool> =
    std::sync::LazyLock::new(|| std::sync::atomic::AtomicBool::new(false));

/// 2026-12-28:主窗原生 HWND 缓存(只在 setup 主线程写入一次)。
/// 停靠浏览器几何计算与主线程置前都直接读这枚句柄,避免在工作线程里调
/// Tauri 窗口 getter(`outer_size`/`scale_factor`/`hwnd`)被主线程忙时阻塞数秒。
#[cfg(target_os = "windows")]
static MAIN_HWND: std::sync::atomic::AtomicIsize = std::sync::atomic::AtomicIsize::new(0);

#[cfg(target_os = "windows")]
fn record_main_hwnd(hwnd: windows::Win32::Foundation::HWND) {
    MAIN_HWND.store(
        hwnd.0 as isize,
        std::sync::atomic::Ordering::Relaxed,
    );
}

#[cfg(target_os = "windows")]
pub(crate) fn main_window_hwnd() -> Option<windows::Win32::Foundation::HWND> {
    let raw = MAIN_HWND.load(std::sync::atomic::Ordering::Relaxed);
    if raw == 0 {
        None
    } else {
        Some(windows::Win32::Foundation::HWND(
            raw as *mut core::ffi::c_void,
        ))
    }
}

/// Win32 真实最大化判据(单一真相源):对顶层根窗问 `IsZoomed`。
/// tao 的无边框主窗 `window.is_maximized()` 在原生最大化/还原时可能滞后或恒 false,
/// 窗口几何记忆、最大化落盘、看门狗与还原兜底一律走这一条,不再各问各的。
#[cfg(target_os = "windows")]
fn hwnd_is_root_maximized(raw: windows::Win32::Foundation::HWND) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, IsZoomed, GA_ROOT};
    if raw.0.is_null() {
        return false;
    }
    let root = unsafe { GetAncestor(raw, GA_ROOT) };
    !root.0.is_null() && unsafe { IsZoomed(root) }.as_bool()
}

#[cfg(target_os = "windows")]
fn is_window_really_maximized(window: &tauri::WebviewWindow) -> bool {
    window.hwnd().map(hwnd_is_root_maximized).unwrap_or(false)
}

#[cfg(not(target_os = "windows"))]
fn is_window_really_maximized(window: &tauri::WebviewWindow) -> bool {
    window.is_maximized().unwrap_or(false)
}

/// 300ms 去抖地重夹一次窗口(不扩到默认值,只修正越界)。
/// `use_memory=false` 用于「最大化 → 还原」:Windows 还原出的普通窗几何必须原样保留,
/// 只在越界时收缩;套每屏记忆会把它改成旧值/满屏(2026-12-31 李总实报的还原弹回)。
fn schedule_reclamp(window: &tauri::WebviewWindow, use_memory: bool) {
    use std::sync::atomic::Ordering;
    let gen = RECLAMP_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let win = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(300));
        if RECLAMP_GEN.load(Ordering::SeqCst) != gen {
            return; // 有更新的一次排进来了,本次作废
        }
        let win2 = win.clone();
        let _ = win.run_on_main_thread(move || {
            if RECLAMP_GEN.load(Ordering::SeqCst) != gen {
                return;
            }
            // 300ms 内用户又点回最大化:绝不能在最大化态套普通窗记忆。
            if is_window_really_maximized(&win2) || win2.is_minimized().unwrap_or(false) {
                return;
            }
            let _ = reclamp_to_current_monitor(&win2, use_memory);
        });
    });
}

/// 窗口尺寸落定后 600ms 去抖地把几何写到盘上(全局一份 + 当前显示器一份)。
/// 为什么不让前端独占这件事:前端那条是 IPC 调用,web 层被节流/卡住/页面重载时
/// 就漏存;而"每台显示器各记一份尺寸"必须保证用户拖完就有记录,否则换屏回来还是错的。
fn schedule_persist_geometry(window: &tauri::WebviewWindow) {
    use std::sync::atomic::Ordering;
    // 启动结算完成前不动盘:这段时间的几何是"还没套上每屏记忆"的中间态,
    // 写下去会把真实记忆顶掉(见 STARTUP_SETTLED 的注释)。
    if !STARTUP_SETTLED.load(Ordering::SeqCst) {
        return;
    }
    let gen = PERSIST_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let win = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(600));
        if PERSIST_GEN.load(Ordering::SeqCst) != gen {
            return;
        }
        let win2 = win.clone();
        let _ = win.run_on_main_thread(move || {
            if PERSIST_GEN.load(Ordering::SeqCst) != gen {
                return;
            }
            let label = win2.label().to_string();
            if let Err(e) = save_window_state(Some(label), win2.app_handle().clone()) {
                log::warn!("[desktop] 尺寸落盘失败(下次 Resized 会再试): {e}");
            }
        });
    });
}

/// 几何看门狗(2026-11-30 立)。
///
/// 远程桌面把分辨率改小、外接屏拔掉、任务栏换到左/上、系统把任务栏加高 —— 这些
/// 都不会触发 Moved / Resized / ScaleFactorChanged,窗口会一直有一截留在可用区外,
/// 用户只能每次手动拖回来。每 30 秒对一次账:可见、非最大化/最小化时,越界才夹回
/// 可用区并重新居中;不越界就一个字不动(不会跟用户正在拖动打架)。
fn spawn_geometry_watchdog(app: tauri::AppHandle) {
    static ONCE: std::sync::Once = std::sync::Once::new();
    ONCE.call_once(|| {
        std::thread::spawn(move || loop {
            // 默认 30s 一次;`IHUI_GEOM_WATCH_SECS` 只给真机验证用(改成 3 秒便于观察),
            // 生产不设这个变量就还是 30s。
            let secs = std::env::var("IHUI_GEOM_WATCH_SECS")
                .ok()
                .and_then(|v| v.trim().parse::<u64>().ok())
                .filter(|v| *v >= 1)
                .unwrap_or(30);
            std::thread::sleep(std::time::Duration::from_secs(secs));
            let Some(win) = app.get_webview_window("main") else {
                continue;
            };
            let real_maximized = is_window_really_maximized(&win);
            if !win.is_visible().unwrap_or(false)
                || win.is_minimized().unwrap_or(false)
                || real_maximized
            {
                if std::env::var("IHUI_GEOM_WATCH_SECS").is_ok() {
                    log::info!(
                        "[geom] 看门狗跳过:visible={:?} minimized={:?} maximized={}",
                        win.is_visible().ok(),
                        win.is_minimized().ok(),
                        real_maximized
                    );
                }
                continue;
            }
            let win2 = win.clone();
            let _ = win.run_on_main_thread(move || {
                let _ = enforce_work_area(&win2);
            });
        });
    });
}

/// 纯几何:矩形与多少块显示器有交集(物理像素)。
/// 用途:用户故意把窗口拉成"横跨两块屏"(宽时间线/对照阅读)是合法用法,
/// 这时"超出单块屏可用区"不该被当成越界夹回去。
fn rect_overlap_count(
    rect: (i32, i32, u32, u32),
    monitors: &[(i32, i32, u32, u32)],
) -> usize {
    let (x, y, w, h) = rect;
    let (rx1, ry1) = (x as i64 + w as i64, y as i64 + h as i64);
    monitors
        .iter()
        .filter(|&&(mx, my, mw, mh)| {
            let (mx1, my1) = (mx as i64 + mw as i64, my as i64 + mh as i64);
            (x as i64) < mx1 && (mx as i64) < rx1 && (y as i64) < my1 && (my as i64) < ry1
        })
        .count()
}

/// 窗口外框当前压着几块显示器(整屏坐标,物理像素)。
fn monitors_touched(window: &tauri::WebviewWindow) -> usize {
    let Ok(pos) = window.outer_position() else {
        return 1;
    };
    let Ok(size) = window.outer_size() else {
        return 1;
    };
    let monitors: Vec<(i32, i32, u32, u32)> = window
        .available_monitors()
        .map(|ms| {
            ms.iter()
                .map(|m| {
                    let p = m.position();
                    let s = m.size();
                    (p.x, p.y, s.width, s.height)
                })
                .collect()
        })
        .unwrap_or_default();
    if monitors.is_empty() {
        return 1;
    }
    rect_overlap_count((pos.x, pos.y, size.width, size.height), &monitors)
}

/// 主窗最大化时，WebView2 的 DirectComposition 合成面会画到主窗客户区之外，
/// 把任务栏盖住（实测主窗 0..816，页面视觉仍到 864）。Win32 的 SetWindowRgn
/// 能真正裁掉窗口外那圈合成面；还原时清零，恢复普通窗口阴影/圆角。
#[cfg(target_os = "windows")]
fn maximize_main_window(win: &tauri::WebviewWindow) {
    use windows::Win32::UI::WindowsAndMessaging::{
        GetAncestor, IsZoomed, ShowWindow, GA_ROOT, SW_MAXIMIZE,
    };
    let Ok(raw) = win.hwnd() else { return };
    let hwnd = unsafe { GetAncestor(raw, GA_ROOT) };
    if hwnd.0.is_null() {
        return;
    }
    if unsafe { IsZoomed(hwnd).as_bool() } {
        return;
    }
    // Tauri 的 maximize() 对自定义无边框窗只是 SetWindowPos 到工作区大小，
    // 窗口并没有真正的 zoom 状态（IsZoomed=false，页面 DirectComposition
    // 依旧画到 864 盖住任务栏）。这里补一次 Win32 SW_MAXIMIZE，让它进入
    // 真正的最大化（outer -7..1543 / 823），后面的区域裁剪才有意义。
    unsafe {
        let _ = ShowWindow(hwnd, SW_MAXIMIZE);
    }
    log::info!("[clip] 补 Win32 SW_MAXIMIZE root={hwnd:?}");
}

/// 冷启动外链两段式主窗第一段(纯原生 Window,尚无 webview)也走这一份可用区铺满实现:
/// 调用方只补 HWND/DPI,不再复制第二套边框反推与 SetWindowPos 公式。
#[cfg(target_os = "windows")]
fn fit_native_window_to_work_area(win: &tauri::Window) {
    let Ok(raw) = win.hwnd() else { return };
    let hwnd = unsafe {
        windows::Win32::UI::WindowsAndMessaging::GetAncestor(
            raw,
            windows::Win32::UI::WindowsAndMessaging::GA_ROOT,
        )
    };
    if hwnd.0.is_null() {
        return;
    }
    let scale = win.scale_factor().unwrap_or(1.0).max(0.01);
    fit_root_hwnd_to_work_area(hwnd, scale, None);
}

#[cfg(target_os = "windows")]
fn fit_root_hwnd_to_work_area(
    hwnd: windows::Win32::Foundation::HWND,
    scale: f64,
    fallback_work: Option<(f64, f64, f64, f64)>,
) {
    // 不再用原生 maximize/set_size：自定义无边框窗在 125% 缩放下 set_size
    // 设的是客户区，外框会多出 14x8（实测 1536x816 变成 1550x824），仍会
    // 啃掉 8px 任务栏；DirectComposition 最大化后还会画到 864。这里直接用
    // SetWindowPos 把**外框**精确摆在系统可用区（已扣任务栏），非最大化，
    // 任务栏天然可见，右侧工作区随 Resized 事件实时 reflow。
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};
    // 可用区优先取 Win32 物理真值(见 physical_work_area 立因),再折回逻辑口径,
    // 沿用下面 ×scale 的外框反推;取不到显示器才退回 Tauri 逻辑可用区。
    let (wx, wy, ww, wh) = if let Some((rx, ry, rw, rh)) = physical_work_area(hwnd) {
        (rx as f64 / scale, ry as f64 / scale, rw as f64 / scale, rh as f64 / scale)
    } else {
        let Some((wx, wy, ww, wh)) = fallback_work else {
            return;
        };
        (wx, wy, ww, wh)
    };
    // 无边框主窗自带一圈透明缩放边框（实测左8/上1/右8/下8，客户区比外框小一圈）。
    // 旧实现把**外框**摆到可用区 (0,0,1640,672)，客户区只剩 8..1632 × 1..664：
    // 右侧和底部各露出 8px 透明边框，透出桌面/任务栏 —— 这就是“右侧、底部漏边”；
    // 页面本身其实已经铺到客户区边缘。现在按实测边框反推，让**客户区**正好等于
    // 可用区，透明边框全部落到屏幕外（与系统最大化的摆法一致），任务栏完整可见。
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::Graphics::Gdi::ClientToScreen;
    use windows::Win32::UI::WindowsAndMessaging::{GetClientRect, GetWindowRect};
    let (fl, ft, fr, fb) = unsafe {
        let mut wr: RECT = std::mem::zeroed();
        let mut cr: RECT = std::mem::zeroed();
        let mut origin = POINT { x: 0, y: 0 };
        let _ = GetWindowRect(hwnd, &mut wr);
        let _ = GetClientRect(hwnd, &mut cr);
        let _ = ClientToScreen(hwnd, &mut origin);
        let fl = origin.x - wr.left;
        let ft = origin.y - wr.top;
        (
            fl,
            ft,
            (wr.right - wr.left) - cr.right - fl,
            (wr.bottom - wr.top) - cr.bottom - ft,
        )
    };
    let x = (wx * scale).round() as i32 - fl;
    let y = (wy * scale).round() as i32 - ft;
    let w = (ww * scale).round() as i32 + fl + fr;
    let h = (wh * scale).round() as i32 + ft + fb;
    // 2026-12-29(外链秒开·幂等):几何已经贴合可用区时直接返回，不再重复
    // SetWindowPos。旧实现每次兜底线程都重放一次，触发 Resized→reflow→clip→整窗重绘，
    // 启动后 2s/6s/9s/10s 反复抢主线程，既拖慢首条外链也让后续外链尾延迟抖动。
    let mut current = RECT::default();
    let already = unsafe { GetWindowRect(hwnd, &mut current).is_ok() }
        && current.left == x
        && current.top == y
        && current.right - current.left == w
        && current.bottom - current.top == h;
    if already {
        return;
    }
    // 启动/换显示器后一律按系统可用区把外框铺满:历史 window-state 里存的小尺寸
    // 可能是上一次漂移/拖出来的残留,不能让它把窗口留在右侧/底部留缝。会话内用户
    // 手动缩放由 Resized/记忆链路另管,这里不做"记住小尺寸跳过铺满"。
    let ok = unsafe {
        SetWindowPos(
            hwnd,
            None,
            x,
            y,
            w,
            h,
            SWP_NOZORDER | SWP_NOACTIVATE,
        )
    };
    log::info!(
        "[layout] 主窗客户区按可用区精确铺满: 外框 {w}x{h} at ({x},{y}), 边框 {fl}/{ft}/{fr}/{fb}, scale={scale}, ok={ok:?}"
    );
}

#[cfg(target_os = "windows")]
fn clip_main_to_client(win: &tauri::WebviewWindow) {
    use windows::Win32::Graphics::Gdi::{
        CreateRectRgn, DeleteObject, GetWindowRgn, HGDIOBJ, RedrawWindow, SetWindowRgn, HRGN,
        RGN_ERROR, RDW_ALLCHILDREN, RDW_FRAME, RDW_INVALIDATE, RDW_UPDATENOW,
    };
    use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, GetClientRect, IsZoomed, GA_ROOT};
    let Ok(raw) = win.hwnd() else { return };
    // Tauri 多 webview 下 WebviewWindow::hwnd() 可能是 Tauri App 子窗；
    // SetWindowRgn 必须落到顶层主窗，才能真正裁掉 DirectComposition 合成面。
    let hwnd = unsafe { GetAncestor(raw, GA_ROOT) };
    if hwnd.0.is_null() {
        return;
    }
    // Tauri 的 is_maximized 在自定义无边框窗上实测会一直报 false（Win32 IsZoomed
    // 才是真的），不能用它判定；否则裁剪区每 5 秒就被清掉，页面继续盖任务栏。
    if !unsafe { IsZoomed(hwnd).as_bool() } {
        // 2026-12-29(外链秒开·幂等):非最大化态若本就没有窗口区域，直接返回。
        // 旧实现每次兜底线程都 SetWindowRgn(None)+RedrawWindow(UPDATENOW|ALLCHILDREN)
        // 强制整窗同步重绘，启动后 2s/6s/9s/10s 反复把主线程拖住；裁剪区本来就为空时
        // 这次重绘纯属自伤。
        let probe = unsafe { CreateRectRgn(0, 0, 0, 0) };
        let had_region = if probe.is_invalid() {
            true // 判定不了就按原路径清一次，绝不因探针失败漏掉清裁剪
        } else {
            let rc = unsafe { GetWindowRgn(hwnd, probe) };
            let _ = unsafe { DeleteObject(HGDIOBJ::from(probe)) };
            rc != RGN_ERROR // RGN_ERROR：窗口当前没有任何区域
        };
        if !had_region {
            return;
        }
        log::info!("[clip] raw={raw:?} root={hwnd:?} 非最大化，清零裁剪区");
        unsafe {
            let _ = SetWindowRgn(hwnd, None, true);
            let _ = RedrawWindow(
                Some(hwnd),
                None,
                None,
                RDW_FRAME | RDW_INVALIDATE | RDW_UPDATENOW | RDW_ALLCHILDREN,
            );
        }
        return;
    }
    let mut client = Default::default();
    if unsafe { GetClientRect(hwnd, &mut client) }.is_err() {
        return;
    }
    if client.right <= 0 || client.bottom <= 0 {
        return;
    }
    // 2026-12-30:最大化时 NCCALCSIZE 已把客户区钉回工作区,客户区原点可能不再等于
    // 窗口矩形原点(Windows 保留一圈屏幕外的不可见缩放边框,窗口矩形 -12..+12)。
    // SetWindowRgn 用的是**窗口坐标**,必须把客户区原点相对窗口左上角的偏移加进去,
    // 否则区域会错位(旧实现直接 0..client 宽高,贴着窗口左上角把真正的右边/底边裁掉)。
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::Graphics::Gdi::ClientToScreen;
    use windows::Win32::UI::WindowsAndMessaging::GetWindowRect;
    let mut wr = RECT::default();
    let mut origin = POINT { x: 0, y: 0 };
    let _ = unsafe { GetWindowRect(hwnd, &mut wr) };
    let _ = unsafe { ClientToScreen(hwnd, &mut origin) };
    let ox = origin.x - wr.left;
    let oy = origin.y - wr.top;
    let rgn = unsafe { CreateRectRgn(ox, oy, ox + client.right, oy + client.bottom) };
    if rgn.is_invalid() {
        return;
    }
    unsafe {
        let result = SetWindowRgn(hwnd, Some(rgn), true);
        // 只 SetWindowRgn 不够：WebView2 的 DirectComposition 合成面不会立刻
        // 按新区域重画，任务栏那条要等到下一次强制重绘才消失（实测必须
        // RedrawWindow 带 FRAME/ALLCHILDREN/UPDATENOW 才会真正切掉）。
        let _ = RedrawWindow(
            Some(hwnd),
            None,
            None,
            RDW_FRAME | RDW_INVALIDATE | RDW_UPDATENOW | RDW_ALLCHILDREN,
        );
        log::info!(
            "[clip] raw={raw:?} root={hwnd:?} client={}x{} origin=({ox},{oy}) result={result}",
            client.right,
            client.bottom
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn clip_main_to_client(_win: &tauri::WebviewWindow) {}


fn enforce_work_area(window: &tauri::WebviewWindow) -> Result<(), String> {
    let Some((_, _, work_w, work_h)) = current_work_area(window) else {
        return Ok(());
    };
    sync_min_size(window, work_w, work_h);
    // 横跨两块屏的窗口是用户故意的用法(宽时间线/对照阅读),不要按"单屏可用区"夹回
    let spans_multiple = monitors_touched(window) >= 2;
    // 客户区口径(理由同 reclamp:外框永远比可用区上限大一圈边框,会每轮都判越界)
    let cur = window.inner_size().map_err(|e| e.to_string())?;
    let (cw, ch) = clamp_to_work_area(window, cur.width, cur.height);
    if !spans_multiple && (cw != cur.width || ch != cur.height) {
        window
            .set_size(tauri::PhysicalSize::new(cw, ch))
            .map_err(|e| e.to_string())?;
        center_in_work_area(window);
        log::info!(
            "[desktop] 可用区变化后自动校正:{}x{} -> {}x{}(可用区逻辑 {}x{},scale={})",
            cur.width,
            cur.height,
            cw,
            ch,
            work_w,
            work_h,
            window.scale_factor().unwrap_or(1.0)
        );
    } else if !is_window_visible_on_any_monitor(window) {
        center_in_work_area(window);
        log::info!("[desktop] 窗口落在所有显示器之外 ⇒ 收回可用区中心");
    }
    Ok(())
}

/// 清理显示器记忆里的**会话残留键**(2026-11-30 改进)。
///
/// 旧行为:启动时把"不在场的显示器"的键全删掉。问题是硬件 ID 键代表**真实用过的显示器**,
/// 临时拔掉外接屏/远程桌面断开再插回来,记忆就被删了 —— 这正是"每台显示器各记一份"的
/// 意义所在(回到家插上外接屏应该回到原来的尺寸位置)。
/// 现在改成:硬件 ID 键(MONITOR_ 开头)一律保留;只删"显示名/分辨率+坐标"这类会随会话
/// 变化的键(如 DISPLAY5),它们留着只会随会话改名不断长出新键。
fn prune_monitor_memory(
    store: &tauri_plugin_store::Store<tauri::Wry>,
    label: &str,
    window: &tauri::WebviewWindow,
) {
    let prefix = format!("window.{}.mon.", label);
    let valid: std::collections::HashSet<String> = window
        .available_monitors()
        .map(|ms| ms.iter().map(monitor_key_for).collect())
        .unwrap_or_default();
    if valid.is_empty() {
        return;
    }
    let keys: Vec<String> = store
        .keys()
        .into_iter()
        .filter(|k| k.starts_with(&prefix))
        .collect();
    let mut changed = false;
    for k in keys {
        let Some((ident, _)) = k[prefix.len()..].rsplit_once('.') else {
            store.delete(&k);
            changed = true;
            continue;
        };
        if ident.is_empty() {
            store.delete(&k);
            changed = true;
            continue;
        }
        // 硬件 ID 键 = 真实用过的显示器,拔掉也留着(插回来还能回到原尺寸/位置)
        if ident.starts_with("MONITOR_") {
            continue;
        }
        if !valid.contains(ident) {
            store.delete(&k);
            changed = true;
        }
    }
    if changed {
        let _ = store.save();
        log::info!("[desktop] 已清理会话残留的显示器尺寸记忆(硬件ID记忆保留),label={label}");
    }
}

/// 窗口 Moved 时:只有真的换了显示器才触发。
/// 离开旧屏的那一刻先把旧屏的尺寸记下来(此时窗口还是旧尺寸,记的才是对的),
/// 再到新屏上按它自己的记忆恢复;新屏没记忆就只做越界夹取。
fn on_moved_check_monitor(window: &tauri::WebviewWindow) {
    let Some(new_key) = monitor_identity(window) else {
        return;
    };
    let label = window.label().to_string();
    let previous = {
        let mut last = LAST_MONITOR_KEY.lock().unwrap_or_else(|e| e.into_inner());
        let previous = last.clone();
        if previous.as_deref() != Some(new_key.as_str()) {
            *last = Some(new_key.clone());
            previous
        } else {
            None
        }
    };
    let Some(previous) = previous else {
        return; // 同一块屏内拖动,不动尺寸
    };
    if !previous.is_empty() {
        remember_size_for_monitor(window, &label, &previous);
    }
    schedule_reclamp(window, true);
}

/// 该屏幕下窗口允许的最小逻辑尺寸:
/// 与 tauri.conf.json 的 minWidth/minHeight(1024×560) 及自定义拖拽 `resize_window_by`
/// 的收口下限同源,只按当前可用区收紧(小屏不溢出)。
///
/// 2026-12-31 根治「最大化还原先变小、约 300ms 后弹回满屏」:
/// 过去把 1280×720 停靠档偏好当成硬最小,在 1280×720 逻辑屏(2560×1440@200%)上
/// min 等于整块工作区,`clamp_to_work_area` 会把系统刚还原出的 1024×560 普通窗
/// 直接顶回 2560×1440 满屏并回写污染记忆。1280 只用于默认尺寸偏好(见
/// adaptive_logical_from_work),不能再充当最小尺寸。
fn adaptive_min_logical(work_w: f64, work_h: f64) -> (f64, f64) {
    (
        1024.0_f64.min(work_w.max(320.0)),
        560.0_f64.min(work_h.max(240.0)),
    )
}

#[cfg(test)]
mod adaptive_size_tests {
    use super::{adaptive_logical_from_work, adaptive_min_logical};

    const TASKBAR: f64 = 48.0;

    /// 屏幕矩阵:物理分辨率 ÷ 缩放 = 逻辑尺寸。三条硬约束逐台校核:
    /// ① 不超屏;② 不压任务栏(高度 ≤ 逻辑高-48);③ 宽够就不得掉到停靠断点以下。
    #[test]
    fn 各种屏幕的默认尺寸都能装下() {
        let screens = [
            (1366.0, 768.0, "1366x768@100%"),
            (1280.0, 720.0, "1920x1080@150%"),
            (1536.0, 864.0, "1920x1080@125%"),
            (1280.0, 800.0, "2560x1600@200%"),
            (1707.0, 960.0, "2560x1440@150%"),
            (2032.0, 1355.0, "3048x2032@150%(本机)"),
            (1920.0, 1080.0, "3840x2160@200%"),
            (1080.0, 1920.0, "竖屏 1080x1920"),
            (3440.0, 1440.0, "带鱼屏 3440x1440"),
        ];
        for (w, h, name) in screens {
            let (win_w, win_h) = adaptive_logical_from_work(w, h - TASKBAR);
            assert!(win_w <= w, "{name}: 窗口宽 {win_w} 超出屏幕 {w}");
            assert!(
                win_h <= (h - TASKBAR) + 0.5,
                "{name}: 窗口高 {win_h} 会压到任务栏(可用高 {})",
                h - TASKBAR
            );
            assert!(
                win_w >= 1280.0 || w < 1280.0,
                "{name}: 屏幕够宽但窗口掉到停靠断点以下({win_w})"
            );
            assert!(win_w > 0.0 && win_h > 0.0, "{name}: 尺寸非正");
            // 最小尺寸必须≤默认尺寸,否则 OS 会把窗口顶到最小值
            let (min_w, min_h) = adaptive_min_logical(w, h - TASKBAR);
            assert!(min_w <= win_w + 0.5, "{name}: 最小宽 {min_w} > 默认宽 {win_w}");
            assert!(min_h <= win_h + 0.5, "{name}: 最小高 {min_h} > 默认高 {win_h}");
        }
    }

    #[test]
    fn 大屏不无限拉宽() {
        let (w, h) = adaptive_logical_from_work(3840.0, 2160.0 - TASKBAR);
        assert_eq!(w, 1920.0);
        assert_eq!(h, 1100.0);
    }

    #[test]
    fn 一零八零p_150_正好卡在停靠断点() {
        // 1920x1080 @150% → 逻辑 1280x720:窗口宽必须 ≥1280,否则面板回落到浮窗档
        let (w, h) = adaptive_logical_from_work(1280.0, 720.0 - TASKBAR);
        assert_eq!(w, 1280.0, "宽度 {w} 会让面板掉出停靠档");
        assert!(h <= 720.0 - TASKBAR + 0.5);
    }

    #[test]
    fn 本机_3048x2032_150_的推导值() {
        let (w, h) = adaptive_logical_from_work(2032.0, 1355.0 - TASKBAR);
        assert_eq!(w, 1829.0); // 2032 * 0.9 = 1828.8
        assert_eq!(h, 1100.0); // 可用高 1307 * 0.92 = 1202,被 1100 上限截住
    }

    #[test]
    fn 竖屏不会开出一个比屏幕还宽的窗() {
        let (w, _) = adaptive_logical_from_work(1080.0, 1920.0 - TASKBAR);
        assert!(w <= 1080.0);
        let (min_w, min_h) = adaptive_min_logical(1080.0, 1920.0 - TASKBAR);
        assert_eq!(min_w, 1024.0, "竖屏最小宽应贴屏宽或 1024 下限");
        assert_eq!(min_h, 560.0);
    }

    /// 2026-12-31 李总实报(副屏 AOC 2560×1440 @200%,逻辑可用区 1280×720):
    /// 把窗口拖成 1024×560 再双击最大化、再双击还原,旧的下限 1280×720 会在
    /// 还原后被夹成整块工作区(弹回满屏)。下限必须与用户可拖到的最小尺寸一致,
    /// 且 1024×560 逻辑(2048×1120 物理)在 2560×1440 物理可用区里原样保留。
    #[test]
    fn 二倍缩放副屏还原小窗不会被顶回满屏() {
        use super::{adaptive_min_logical, clamp_physical_size_with_min};
        let (ml, mh) = adaptive_min_logical(1280.0, 720.0);
        assert_eq!((ml, mh), (1024.0, 560.0), "下限必须与 tauri.conf 的 1024×560 同口径");
        let scale = 2.0_f64;
        let min_w = (ml * scale).round() as u32;
        let min_h = (mh * scale).round() as u32;
        let (w, h) = clamp_physical_size_with_min(2048, 1228, 2560, 1440, min_w, min_h);
        assert_eq!((w, h), (2048, 1228), "1024×614 的小窗还原后应保持原尺寸");
        let (w, h) = clamp_physical_size_with_min(2048, 1120, 2560, 1440, min_w, min_h);
        assert_eq!((w, h), (2048, 1120), "1024×560 的边界小窗还原后应保持原尺寸");
        // 真正超宽的窗口才收缩到工作区上限
        let (w, h) = clamp_physical_size_with_min(3000, 1800, 2560, 1440, min_w, min_h);
        assert_eq!((w, h), (2560, 1440));
    }

    /// 多屏记忆:有记忆就用记忆,没有就用自适应;两者都得夹进 [min, cap]。
    #[test]
    fn 多屏尺寸选择() {
        use super::choose_size_for_monitor;
        let min = (1280.0, 720.0);
        let max = (1950.0, 1300.0);
        // 有记忆:原样(在区间内)
        assert_eq!(
            choose_size_for_monitor(Some((1600.0, 900.0)), (1829.0, 1100.0), min, max),
            (1600.0, 900.0)
        );
        // 无记忆:退回自适应值
        assert_eq!(
            choose_size_for_monitor(None, (1829.0, 1100.0), min, max),
            (1829.0, 1100.0)
        );
        // 记忆值超上限(比如从大屏带过来的):夹到上限
        assert_eq!(
            choose_size_for_monitor(Some((3000.0, 2000.0)), (1829.0, 1100.0), min, max),
            (1950.0, 1300.0)
        );
        // 记忆值低于下限(比如从 720p 带过来的):抬到下限
        assert_eq!(
            choose_size_for_monitor(Some((800.0, 500.0)), (1829.0, 1100.0), min, max),
            (1280.0, 720.0)
        );
    }

    /// 显示器尺寸记忆只在"同一套屏幕配置"下有效:分辨率/缩放变了(可用区差 >2%)
    /// 就该按新屏重算,否则窗口会被旧的小尺寸一直卡住。
    #[test]
    fn 分辨率和缩放变了就丢弃旧记忆() {
        use super::monitor_memory_matches;
        let cur = (2293.0, 912.0);
        assert!(monitor_memory_matches(None, cur), "旧格式记忆应兼容保留");
        assert!(monitor_memory_matches(Some((2293.0, 912.0)), cur));
        assert!(monitor_memory_matches(Some((2270.0, 905.0)), cur), "差 1% 视为同一配置");
        assert!(!monitor_memory_matches(Some((1848.0, 805.0)), cur), "差 20% 必须丢弃");
        assert!(!monitor_memory_matches(Some((2293.0, 1080.0)), cur), "高度差 18% 必须丢弃");
    }

    /// 2026-12-31:旧版启动链路强制把非最大化主窗铺满可用区并把满幅尺寸写进
    /// 持久化几何。升级后必须识别这种「假全屏」记录并丢弃,否则普通启动仍满屏。
    #[test]
    fn 旧版铺满遗留的假全屏尺寸必须被识别() {
        use super::size_fills_work_area;
        // 李总当前主屏:3440×1440 @175%(逻辑可用区 1966×775);旧版铺满写下的外框
        // 物理尺寸 3440×1324、客户区记忆约 1957×731(逻辑)。
        assert!(size_fills_work_area(3440.0, 1324.0, 3440.0, 1356.0));
        assert!(size_fills_work_area(1957.0, 731.0, 1966.0, 775.0));
        // 正常恢复的小窗(逻辑 1137×560)与自适应默认(90%/92%)不得误伤
        assert!(!size_fills_work_area(1989.0, 980.0, 3440.0, 1356.0));
        assert!(!size_fills_work_area(1769.0, 713.0, 1966.0, 775.0));
        // 仅宽度满、高度不满不能算旧版铺满(可能是用户手动拉宽)
        assert!(!size_fills_work_area(3440.0, 900.0, 3440.0, 1356.0));
    }

    /// 每屏位置记忆要夹进可用区:既不能留一截在屏外,也不能把另一块屏的坐标照搬过来。
    #[test]
    fn 记忆位置夹进可用区() {
        use super::clamp_pos_into_work;
        let work = (0.0, 0.0, 1848.0, 805.0);
        let win = (1663.0, 741.0);
        assert_eq!(clamp_pos_into_work((100.0, 30.0), win, work), (100.0, 30.0));
        assert_eq!(clamp_pos_into_work((-500.0, -500.0), win, work), (0.0, 0.0));
        // 右下越界 ⇒ 贴到可用区右/下边(1848-1663=185,805-741=64)
        assert_eq!(clamp_pos_into_work((1800.0, 780.0), win, work), (185.0, 64.0));
        // 第二块屏(可用区原点在 1848、宽 1600)上的位置:窗口比这块屏窄,原样保留
        let work2 = (1848.0, 0.0, 1600.0, 900.0);
        assert_eq!(
            clamp_pos_into_work((1900.0, 40.0), (1400.0, 741.0), work2),
            (1900.0, 40.0)
        );
        // 窗口本身比这块屏还宽(极端小屏 / 记忆尺寸过大)⇒ 贴住可用区左上角,绝不能被算成负数
        assert_eq!(
            clamp_pos_into_work((1900.0, 40.0), win, work2),
            (1848.0, 40.0)
        );
    }

    /// 副屏在主屏左边/上边时坐标是负的:相对偏移恢复必须原样落在这块屏上,
    /// 老格式的绝对坐标(来自旧排列)则被夹进这块屏的范围,不能跑到屏外。
    #[test]
    fn 负坐标显示器上的位置也夹得住() {
        use super::clamp_pos_into_work;
        let win = (1600.0, 900.0);
        // 副屏在左侧:可用区 x = -1920
        let left = (-1920.0, 0.0, 1920.0, 1040.0);
        // 相对偏移 dx=120,dy=40 ⇒ 绝对 (-1800, 40),完整落在屏内
        assert_eq!(clamp_pos_into_work((-1800.0, 40.0), win, left), (-1800.0, 40.0));
        // 旧排列下记的绝对 x=-100,现在这块屏只到 -1920..-1600 ⇒ 夹到右边界 -1600
        assert_eq!(clamp_pos_into_work((-100.0, 40.0), win, left), (-1600.0, 40.0));
        // 副屏在上方:可用区 y = -1080,窗口 y 合法范围 -1080..-940
        let up = (0.0, -1080.0, 1920.0, 1040.0);
        assert_eq!(clamp_pos_into_work((100.0, -1000.0), win, up), (100.0, -1000.0));
        assert_eq!(clamp_pos_into_work((100.0, -100.0), win, up), (100.0, -940.0));
    }

    /// 横跨两块屏的宽窗是合法用法,不能被"单屏可用区"判定成越界;
    /// 完全在屏外的窗口才应该被收回。
    #[test]
    fn 跨屏窗口不算越界() {
        use super::rect_overlap_count;
        let side_by_side = [(0, 0, 1920, 1080), (1920, 0, 1920, 1080)];
        assert_eq!(rect_overlap_count((100, 100, 1200, 800), &side_by_side), 1);
        assert_eq!(rect_overlap_count((1500, 100, 1200, 800), &side_by_side), 2);
        assert_eq!(rect_overlap_count((-600, 100, 300, 300), &side_by_side), 0);
        let stacked = [(0, 0, 1920, 1080), (0, 1080, 1920, 1080)];
        assert_eq!(rect_overlap_count((100, 900, 1200, 600), &stacked), 2);
        // 只差 1 像素压到邻屏也算 2 —— 判定口径是"有交集",不要求整块进入
        assert_eq!(rect_overlap_count((1900, 100, 1200, 800), &side_by_side), 2);
    }

    /// 任务栏高度不是常数(100% 约 40、150% 约 48、200% 约 72),还能停靠左/上/右;
    /// 这里把"屏幕 - 任务栏"当成可用区,校核任何组合下窗口都不溢出、最小尺寸都不超过默认。
    #[test]
    fn 任务栏高度与可用区变化都不溢出() {
        let cases = [
            (1920.0, 1080.0, 40.0),
            (1920.0, 1200.0, 48.0),
            (1280.0, 720.0, 32.0),
            (2560.0, 1440.0, 72.0),
            (1024.0, 600.0, 48.0),
            (800.0, 600.0, 48.0),
        ];
        for (sw, sh, taskbar) in cases {
            let work = (sw, sh - taskbar);
            let (w, h) = adaptive_logical_from_work(work.0, work.1);
            assert!(
                w <= work.0 + 0.5 && h <= work.1 + 0.5,
                "可用区 {}x{} 装不下窗口 {}x{}",
                work.0,
                work.1,
                w,
                h
            );
            let (min_w, min_h) = adaptive_min_logical(work.0, work.1);
            assert!(
                min_w <= w + 0.5 && min_h <= h + 0.5,
                "最小 {}x{} 比默认 {}x{} 还大",
                min_w,
                min_h,
                w,
                h
            );
        }
    }

    #[test]
    fn 显示器名转键不会留下非法字符() {
        use super::sanitize_store_key;
        assert_eq!(sanitize_store_key("\\\\.\\DISPLAY1"), "DISPLAY1");
        assert_eq!(sanitize_store_key("DELL U2720Q"), "DELL_U2720Q");
        assert_eq!(sanitize_store_key("2560x1440+0+0"), "2560x1440_0_0");
    }
}

/// 启动时把窗口尺寸适配到屏幕(2026-09-01 立;2026-11-30 改为自适应默认尺寸)。
/// 无持久化窗口状态(首次安装/重置后)时不再沿用 conf 的写死默认值,改为按当前
/// 显示器推导(见 adaptive_default_size),再夹进 [min, 可用区] 区间并居中。
/// 同时把**最小尺寸**也按屏幕收紧:conf 的 minWidth=1280 在 1280x720 这种屏上
/// 等于满屏,OS 会允许窗口超出可用区;这里改成 min(1280, 可用宽) 后重新 set_min_size。
fn adapt_window_to_screen(window: &tauri::WebviewWindow) -> Result<(), String> {
    // 客户区口径:与 set_size / clamp_dynamic 一致(外框比客户区大一圈边框)
    let current = window.inner_size().map_err(|e| e.to_string())?;
    let Some((_, _, work_w, work_h)) = current_work_area(window) else {
        return Ok(());
    };
    // 先按可用区收紧最小尺寸(小屏上 1280 的静态最小值本身就是溢出来源)
    sync_min_size(window, work_w, work_h);
    // 这台显示器有历史尺寸就优先用它(换屏回来要回到"上次在这块屏上的大小和位置")
    if let Some(has_pos) = apply_monitor_memory(window, window.label()) {
        if !has_pos {
            center_in_work_area(window);
        }
        return Ok(());
    }
    let target = adaptive_default_size(window);
    let (cw, ch) = clamp_dynamic(window, target.width, target.height);
    if cw != current.width || ch != current.height {
        window.set_size(tauri::PhysicalSize::new(cw, ch)).map_err(|e| e.to_string())?;
        center_in_work_area(window);
        log::info!(
            "[desktop] window adapted: {}x{} -> {}x{} (可用区 {}x{})",
            current.width,
            current.height,
            cw,
            ch,
            work_w,
            work_h
        );
    }
    Ok(())
}

/// 取窗口当前所在显示器(按 current → primary 顺序,都没有返回 None)。
fn monitor_of(window: &tauri::WebviewWindow) -> Option<tauri::Monitor> {
    window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten())
}

/// 按屏幕把窗口最小尺寸收紧到 min(1280, 可用宽) × min(720, 可用高)。
fn sync_min_size(window: &tauri::WebviewWindow, work_w: f64, work_h: f64) {
    let (min_w, min_h) = adaptive_min_logical(work_w, work_h);
    let _ = window.set_min_size(Some(tauri::Size::Logical(tauri::LogicalSize::new(
        min_w, min_h,
    ))));
}

/// 用**按屏幕推导的下限**做 clamp(与 sync_min_size 同一口径)。
/// 与 clamp_window_size 的区别:后者读 conf 里静态的 minWidth/minHeight,
/// 那个 1280 在 1280×720 的屏上等于满屏宽 —— 会让窗口被顶到屏外。
fn clamp_dynamic(window: &tauri::WebviewWindow, w: u32, h: u32) -> (u32, u32) {
    let scale = window.scale_factor().unwrap_or(1.0);
    let Some(m) = monitor_of(window) else {
        return (w, h);
    };
    let mw = m.size().width as f64;
    let mh = m.size().height as f64;
    let screen_w = mw / scale as f64;
    let screen_h = mh / scale as f64;
    let (min_w_l, min_h_l) = adaptive_min_logical(screen_w, screen_h);
    let min_w = ((min_w_l * scale) as u32).max(1);
    let min_h = ((min_h_l * scale) as u32).max(1);
    let cap_w = (mw * 0.96) as u32;
    let cap_h = (mh * 0.96) as u32;
    (
        w.clamp(min_w, cap_w.max(min_w)),
        h.clamp(min_h, cap_h.max(min_h)),
    )
}

/// 窗口所在显示器的可用区，**纯物理像素**(Win32 直取，不经 Tauri 的
/// work_area()/scale_factor() 换算)。
///
/// 2026-12-10 立:启动早期 `window.scale_factor()` 可能失真、`monitor.work_area()`
/// 会给出幻影值，两者相乘/相除后窗口尺寸在两个值之间跳。可用区只认系统真值。
#[cfg(target_os = "windows")]
fn physical_work_area(hwnd: windows::Win32::Foundation::HWND) -> Option<(i32, i32, i32, i32)> {
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    if hwnd.0.is_null() {
        return None;
    }
    unsafe {
        let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        if hmon.0.is_null() {
            return None;
        }
        let mut mi: MONITORINFO = std::mem::zeroed();
        mi.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if !GetMonitorInfoW(hmon, &mut mi).as_bool() {
            return None;
        }
        let r = mi.rcWork;
        let w = r.right - r.left;
        let h = r.bottom - r.top;
        if w < 320 || h < 240 {
            return None;
        }
        Some((r.left, r.top, w, h))
    }
}

/// 防御性重夹用的边界:只把窗口收进当前显示器**可用区**,**不套自适应默认值的
/// 0.96 上限**。
///
/// 2026-12-10 立(用户实报"铺满的窗口右侧留一条缝、又漂移"):`fit_main_to_work_area`
/// 会把窗口外框铺满物理可用区;旧的看门狗/重夹路径复用 `clamp_dynamic` 的 0.96 自适应
/// 上限,每 30s 把铺满的窗口按 96% 宽裁回去 —— 1920 宽被砍成 1843(右留 77px 缝)。
/// 防御夹取只负责"越界收边",不许主动把铺满的窗口缩小。
#[cfg(target_os = "windows")]
fn clamp_to_work_area(window: &tauri::WebviewWindow, w: u32, h: u32) -> (u32, u32) {
    use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, GA_ROOT};
    let scale = window.scale_factor().unwrap_or(1.0).max(0.01);
    let Some((_, _, work_w, work_h)) = current_work_area(window) else {
        return (w, h);
    };
    let (ml, mh) = adaptive_min_logical(work_w, work_h);
    let min_w = ((ml * scale) as u32).max(1);
    let min_h = ((mh * scale) as u32).max(1);
    let Ok(raw) = window.hwnd() else {
        return (w, h);
    };
    let hwnd = unsafe { GetAncestor(raw, GA_ROOT) };
    let Some((_, _, ww, wh)) = physical_work_area(hwnd) else {
        return (w, h);
    };
    let cap_w = ww.max(min_w as i32) as u32;
    let cap_h = wh.max(min_h as i32) as u32;
    clamp_physical_size_with_min(w, h, cap_w, cap_h, min_w, min_h)
}

/// 纯函数夹取(可单测):物理像素尺寸夹进 [min, cap],min 取不到时至少 1。
fn clamp_physical_size_with_min(
    w: u32,
    h: u32,
    cap_w: u32,
    cap_h: u32,
    min_w: u32,
    min_h: u32,
) -> (u32, u32) {
    let min_w = min_w.max(1);
    let min_h = min_h.max(1);
    (
        w.clamp(min_w, cap_w.max(min_w)),
        h.clamp(min_h, cap_h.max(min_h)),
    )
}

#[cfg(not(target_os = "windows"))]
fn clamp_to_work_area(window: &tauri::WebviewWindow, w: u32, h: u32) -> (u32, u32) {
    clamp_dynamic(window, w, h)
}

/// 物理屏幕尺寸(Win32,不经过 Tauri monitor 的逻辑/物理换算)。
#[cfg(target_os = "windows")]
fn physical_screen_size() -> Option<(u32, u32)> {
    use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    let w = unsafe { GetSystemMetrics(SM_CXSCREEN) };
    let h = unsafe { GetSystemMetrics(SM_CYSCREEN) };
    if w > 0 && h > 0 {
        Some((w as u32, h as u32))
    } else {
        None
    }
}

/// WebView2 数据目录里**删了就丢用户数据**的名字(2026-09-25 立)。
/// 起因:旧实现把整棵 `EBWebView` 目录 `remove_dir_all` 当作"清理缓存"——用户在设置页点一次
/// "清理缓存",或谁跑一次 `tauri dev`(下面的 dev 分支同样曾经整树删),登录态、本地会话、
/// 已加密的 `ihui-chat` 信封就一起没了。清理缓存不该等于注销并清空本机数据。
const WEBVIEW_DATA_NAMES: [&str; 6] = [
    "Local Storage",
    "Session Storage",
    "IndexedDB",
    "Network",
    "Local State",
    "leveldb",
];

/// 可安全删除的缓存目录(相对 `EBWebView`;`Default/` 下的与根级的都列出)。
/// 只列**重新访问站点就会自动重建**的东西;拿不准的不列(宁可少清,不可误删)。
const WEBVIEW_CACHE_NAMES: [&str; 8] = [
    "Default/Cache",
    "Default/Code Cache",
    "Default/GPUCache",
    "Default/blob_storage",
    "Default/Service Worker/CacheStorage",
    "Default/Service Worker/ScriptCache",
    "GrShaderCache",
    "ShaderCache",
];

/// 白名单与数据名单有任何一段重名 ⇒ 该条整条剔除(配置错误的默认结论是"不删")。
fn webview_cache_paths(root: &std::path::Path) -> Vec<std::path::PathBuf> {
    WEBVIEW_CACHE_NAMES
        .iter()
        .filter(|rel| {
            !rel.split('/')
                .any(|seg| WEBVIEW_DATA_NAMES.contains(&seg))
        })
        .map(|rel| root.join(rel.replace('/', std::path::MAIN_SEPARATOR_STR)))
        .filter(|p| p.is_dir())
        .collect()
}

/// 只删缓存类目录,数据类目录一律保留;返回 (删除数, 在场且被保留的数据目录名)。
fn clear_webview_caches(root: &std::path::Path) -> Result<(usize, Vec<&'static str>), String> {
    // 根目录名不是 EBWebView 就拒删:拼错路径的后果应该是"什么也没清",不是"抹掉一棵树"
    let is_ebwebview = root
        .file_name()
        .map(|n| n.to_string_lossy().eq_ignore_ascii_case("EBWebView"))
        .unwrap_or(false);
    if !is_ebwebview {
        return Err(format!(
            "拒绝清理:目标末段不是 EBWebView({})",
            root.display()
        ));
    }
    let mut cleared = 0usize;
    for p in webview_cache_paths(root) {
        std::fs::remove_dir_all(&p).map_err(|e| format!("{}: {}", p.display(), e))?;
        cleared += 1;
    }
    let skipped = WEBVIEW_DATA_NAMES
        .iter()
        .filter(|n| root.join("Default").join(n).is_dir() || root.join(n).is_dir())
        .copied()
        .collect();
    Ok((cleared, skipped))
}

/// 清理结果:真实删除数如实上报(F-083 起不再"没删也报成功")。
#[derive(Serialize)]
struct ClearCacheResult {
    ok: bool,
    cleared: usize,
    skipped: Vec<&'static str>,
}

/// 清理 WebView2 缓存(Windows)。
/// 2026-07-29 #6:prod 模式缓存子目录会无限增长(几个月可达数百 MB),供前端设置项"清理缓存"调用。
/// 2026-09-25:由"整树删"改为"只删缓存白名单"——清理动作不再可能带走登录态与本地会话。
/// 2026-11-12(F-083):改 async + spawn_blocking(递归删不再占主线程);返回真实删除数;
/// LOCALAPPDATA 缺失 / 目标目录不存在明确返回 Err(文案带 not_found),不再假装成功。
#[cfg(target_os = "windows")]
#[tauri::command]
async fn clear_webview_cache(app: tauri::AppHandle) -> Result<ClearCacheResult, String> {
    // identifier 取运行期配置(与 single-instance 锁名、预检等的取源同一枚),
    // 清理动作因此永远只作用于本实例自己的数据目录,不会跨配置误清。
    let identifier = app.config().identifier.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let local_app_data = std::env::var_os("LOCALAPPDATA").ok_or_else(|| {
            "not_found: LOCALAPPDATA 未设置,无法定位 WebView2 数据目录".to_string()
        })?;
        let webview_root = std::path::Path::new(&local_app_data)
            .join(&identifier)
            .join("EBWebView");
        if !webview_root.is_dir() {
            return Err(format!(
                "not_found: WebView2 数据目录不存在({})",
                webview_root.display()
            ));
        }
        let (cleared, skipped) = clear_webview_caches(&webview_root)?;
        log::info!(
            "[desktop] WebView2 缓存已由用户清理:删除 {} 个缓存目录,保留 {} 个数据目录({})",
            cleared,
            skipped.len(),
            skipped.join(", ")
        );
        Ok(ClearCacheResult { ok: true, cleared, skipped })
    })
    .await
    .map_err(|e| format!("清理任务执行失败: {}", e))?
}

/// 清理本实例的 WebView2 缓存目录(只删缓存类,数据目录保留;非 Windows 恒为空操作)
#[cfg(not(target_os = "windows"))]
#[tauri::command]
async fn clear_webview_cache(_app: tauri::AppHandle) -> Result<ClearCacheResult, String> {
    Ok(ClearCacheResult {
        ok: true,
        cleared: 0,
        skipped: Vec::new(),
    })
}

#[cfg(test)]
mod webview_cache_tests {
    use super::{clear_webview_caches, webview_cache_paths, WEBVIEW_CACHE_NAMES, WEBVIEW_DATA_NAMES};
    use std::fs;
    use std::path::{Path, PathBuf};

    /// 造一棵最小 WebView2 树:每个名字一个目录,里面各放一个文件,便于事后判"还在不在"。
    fn fixture(tag: &str, dirs: &[&str]) -> PathBuf {
        let root = std::env::temp_dir()
            .join(format!("ihui-wvcache-{}", tag))
            .join("EBWebView");
        let _ = fs::remove_dir_all(root.parent().unwrap());
        for d in dirs {
            let p = root.join(d.replace('/', std::path::MAIN_SEPARATOR_STR));
            fs::create_dir_all(&p).expect("建夹具目录失败");
            fs::write(p.join("payload.bin"), b"must-survive-or-be-deleted-as-a-whole")
                .expect("写夹具文件失败");
        }
        root
    }

    fn exists(root: &Path, rel: &str) -> bool {
        root.join(rel.replace('/', std::path::MAIN_SEPARATOR_STR)).exists()
    }

    fn child_names(dir: &Path) -> Vec<String> {
        let mut v: Vec<String> = fs::read_dir(dir)
            .expect("夹具目录应可读")
            .filter_map(|e| e.ok())
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
        v.sort();
        v
    }

    #[test]
    fn 配置不变量_缓存白名单里不得有任何数据段() {
        for rel in WEBVIEW_CACHE_NAMES.iter() {
            for seg in rel.split('/') {
                assert!(
                    !WEBVIEW_DATA_NAMES.contains(&seg),
                    "缓存白名单 {} 里出现了数据目录段 {},清理会连带删掉用户数据",
                    rel,
                    seg
                );
            }
        }
    }

    #[test]
    fn 清缓存必须保住登录态与本地会话() {
        let root = fixture(
            "keep-data",
            &[
                "Default/Cache",
                "Default/Code Cache",
                "Default/GPUCache",
                "Default/Local Storage",
                "Default/IndexedDB",
                "Default/Network",
                "GrShaderCache",
            ],
        );
        let (cleared, skipped) = clear_webview_caches(&root).expect("清理应成功");
        assert_eq!(cleared, 4, "应删掉 4 个缓存目录");
        assert!(exists(&root, "Default/Local Storage"), "登录态被删了");
        assert!(exists(&root, "Default/IndexedDB"), "本地会话被删了");
        assert!(exists(&root, "Default/Network"), "Cookie 被删了");
        assert!(!exists(&root, "Default/Cache"), "缓存没被删掉");
        assert_eq!(skipped.len(), 3, "保留清单应如实报出在场的 3 个数据目录");
        let _ = fs::remove_dir_all(root.parent().unwrap());
    }

    #[test]
    fn 目标根目录名不对就整条拒删() {
        let misplaced = std::env::temp_dir().join("ihui-wvcache-wrong-root").join("Default");
        let _ = fs::remove_dir_all(misplaced.parent().unwrap());
        fs::create_dir_all(misplaced.join("Local Storage")).expect("建夹具失败");
        let before = child_names(&misplaced);
        let err = clear_webview_caches(&misplaced).expect_err("末段不是 EBWebView 必须被拒");
        assert!(err.contains("拒绝清理"), "报错文案要能看出是被拒,不是被删:{}", err);
        let after = child_names(&misplaced);
        assert_eq!(before, after, "被拒的同时一个子项都不许少");
        let _ = fs::remove_dir_all(misplaced.parent().unwrap());
    }

    #[test]
    fn 白名单筛出的路径只含在场的目录() {
        let root = fixture("paths", &["Default/Cache", "Default/Session Storage"]);
        let picked = webview_cache_paths(&root);
        assert_eq!(picked.len(), 1, "只应挑中在场的缓存目录: {:?}", picked);
        assert!(picked[0].ends_with("Cache"));
        let _ = fs::remove_dir_all(root.parent().unwrap());
    }
}

/// 未读条数的 tooltip 文案(2026-11-18 随徽标重做一并接上:徽标画了数字,
/// 悬停的 tooltip 也该报同一个数,否则两处口径对不上)。
fn unread_phrase(locale: AppLocale, unread: u32) -> String {
    match locale {
        AppLocale::ZhCn => format!("{} 条未读", unread),
        AppLocale::ZhTw => format!("{} 則未讀", unread),
        AppLocale::Ko => format!("안 읽음 {}개", unread),
        AppLocale::Ja => format!("未読 {} 件", unread),
        AppLocale::En => format!("{} unread", unread),
    }
}

/// 根据状态返回本地化托盘 tooltip(2026-07-29 #10 立;2026-11-18 补未读条数)。
/// status: "idle" | "new_message" | "thinking";unread>0 时把条数拼进去。
fn tray_status_tooltip(status: &str, unread: u32) -> String {
    let base = localized_app_name();
    let locale = get_system_locale();
    let unread_part = if unread > 0 {
        Some(unread_phrase(locale, unread))
    } else {
        None
    };
    let thinking = match locale {
        AppLocale::ZhCn | AppLocale::ZhTw => "AI 思考中…",
        AppLocale::Ko => "AI 생각 중…",
        AppLocale::Ja => "AI 思考中…",
        AppLocale::En => "AI thinking…",
    };
    let new_message = match locale {
        AppLocale::ZhCn => "有新消息",
        AppLocale::ZhTw => "有新訊息",
        AppLocale::Ko => "새 메시지",
        AppLocale::Ja => "新着メッセージ",
        AppLocale::En => "New message",
    };
    match status {
        // 有未读时报条数:徽标已经写了数字,再写"有新消息"是同一件事的两种模糊说法
        "new_message" if unread_part.is_some() => {
            format!("{} · {}", base, unread_part.unwrap_or_default())
        }
        "new_message" => format!("{} · {}", base, new_message),
        // 思考中是主态,未读只是附加信息 —— 顺序不能反过来
        "thinking" if unread_part.is_some() => {
            format!("{} · {} · {}", base, thinking, unread_part.unwrap_or_default())
        }
        "thinking" => format!("{} · {}", base, thinking),
        _ if unread_part.is_some() => format!("{} · {}", base, unread_part.unwrap_or_default()),
        _ => base.to_string(),
    }
}

/// 设置托盘状态(2026-07-29 #10):切换 tooltip 表示新消息/AI 思考中/未读条数。
/// status: "idle" | "new_message" | "thinking";`unread` 缺省按 0(老调用方不受影响)。
#[tauri::command]
fn set_tray_status(app: tauri::AppHandle, status: String, unread: Option<u32>) -> Result<(), String> {
    let tray = app
        .tray_by_id("main")
        .ok_or_else(|| "tray icon not found".to_string())?;
    let tooltip = tray_status_tooltip(&status, unread.unwrap_or(0));
    tray.set_tooltip(Some(&tooltip))
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// 查询"托盘图标常驻任务栏"开关状态(2026-09-02 #2 立)。
/// 非 Windows 平台无 NotifyIconSettings 概念,恒返回 true(开关显示为开、操作为 no-op)。
#[tauri::command]
fn get_tray_always_visible(app: tauri::AppHandle) -> bool {
    #[cfg(target_os = "windows")]
    {
        load_tray_settings(&app).always_visible
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = &app;
        true
    }
}

/// 设置"托盘图标常驻任务栏"开关(2026-09-02 #2 立)。
/// enabled=true:立即把本应用全部托盘身份 IsPromoted 置 1 并重建托盘(即时常驻),
///   同时记录身份,后续启动不再重复打扰;
/// enabled=false:置 0 并重建托盘(收入溢出区),且后续启动不再强制常驻。
#[tauri::command]
fn set_tray_always_visible(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let mut settings = load_tray_settings(&app);
        settings.always_visible = enabled;
        save_tray_settings(&app, &settings);
        if apply_tray_promotion(&app, if enabled { 1 } else { 0 }, true) {
            rebuild_tray_on_main_thread(&app);
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, enabled);
    }
    Ok(())
}

// ================== 行为偏好命令 + 关窗决策(2026-09-28 立)==================

/// 关窗「询问我」这一档的等待闸门(managed state)。
///
/// 为什么要有 `generation`:用户连点两次关闭(或前端慢到上一次还没答完又来了第二次),
/// 若只看 `pending`,旧看门狗会在新询问还没答完时就冲进来落兜底动作。每次询问递增代数,
/// 看门狗只对自己那一代生效。
#[derive(Default)]
struct CloseGate {
    state: Mutex<CloseGateState>,
    answered: std::sync::Condvar,
}

#[derive(Default)]
struct CloseGateState {
    /// 有一次询问挂着;看门狗与 `resolve_close_choice` **各自把它置 false 来认领**,
    /// 保证一次询问只落一个终态(不会出现"兜底 hide 完又跟着答一次 quit")。
    pending: bool,
    /// 前端已确认收到询问(监听回调里 ack)。2026-12-30 立:旧逻辑只看 pending,
    /// 用户只是看弹窗/页面中途自动更新重载导致弹窗卸载,30s 到点看门狗照样把窗口
    /// 兜底隐藏(李总实报"弹窗还在/点了关闭窗口自己缩回任务栏")。acked=true 表示
    /// 前端确实接住了这条事件,决策时间交还给人:看门狗只在"无人 ack"的机器故障
    /// (监听没注册/webview 卡死)时兜底,不再替用户做决定。
    acked: bool,
    /// 前端给的选择原文("hide"/"quit"/"cancel"),仅用于把状态交代清楚,判定不读它。
    answer: Option<String>,
    generation: u64,
}

/// 等前端确认接住询问的上限:超过就按「有托盘→hide / 无托盘→quit」原生兜底。
///
/// 这里只等「ack」而不是等用户作答:一旦前端 ack,看门狗立刻退出,弹窗开多久都由人决定。
/// 1200ms 足够正常页面的同步事件往返;真正要消灭的是**前端没接住**的场景 ——
/// 冷启动页面还没挂监听、重载窗口期、或 webview 卡死。旧口径 30s 会让用户点了关闭后
/// 盯着毫无变化的窗口干等半分钟(李总实报"关闭都关不了"),现改为 1.2s 内直接原生兜底。
const CLOSE_ASK_ACK_TIMEOUT_MS: u64 = 1_200;

/// Ask 档前端没接住时的原生兜底:有托盘→立刻原生隐藏(可从托盘唤回),无托盘→退出。
/// 与冷启动未就绪分支、看门狗超时分支共用,保证一次关闭只落一个终态。
fn close_ask_native_fallback(app: &tauri::AppHandle, tray_present: bool) {
    if tray_present {
        apply_close_hide(app);
        log::warn!("[desktop-prefs] 关窗询问未送达前端 ⇒ 原生兜底 hide");
    } else {
        let _ = hide_main_window_for_close(app);
        startup_trace("close-hide-done");
        spawn_close_events(app, vec!["desktop-before-close"]);
        log::warn!("[desktop-prefs] 关窗询问未送达前端且托盘不在 ⇒ 原生兜底 quit");
        exit_application(app);
    }
}

fn lock_close_gate(gate: &CloseGate) -> std::sync::MutexGuard<'_, CloseGateState> {
    // 事件循环里绝不因为别人 panic 过就再 panic 一次(锁中毒取内值继续)。
    gate.state
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// 开一次询问,返回它的代数。
fn begin_close_ask(app: &tauri::AppHandle) -> u64 {
    let gate = app.state::<CloseGate>();
    let mut st = lock_close_gate(&gate);
    st.generation += 1;
    st.answer = None;
    st.acked = false;
    st.pending = true;
    st.generation
}

/// 前端确认已收到本次关窗询问。每次 begin_close_ask 都会重置 acked=false,
/// 所以前端每收到一次 `desktop-close-requested` 都必须 ack(重复事件也 ack)。
fn mark_close_ask_acked(app: &tauri::AppHandle) -> bool {
    let gate = app.state::<CloseGate>();
    let mut st = lock_close_gate(&gate);
    if !st.pending || st.acked {
        return false;
    }
    st.acked = true;
    let generation = st.generation;
    drop(st);
    gate.answered.notify_all();
    log::info!("[desktop-prefs] 关窗询问已被前端接住(acked, generation={generation}),看门狗解除");
    true
}

/// 命令:前端关窗询问监听回调内调用,确认已接住事件。
#[tauri::command]
fn ack_close_ask(app: tauri::AppHandle) -> bool {
    mark_close_ask_acked(&app)
}

/// 命令侧认领这次询问并记下答案。返回 None = 已经没有挂账(超时兜底先认领走了)。
fn submit_close_answer(app: &tauri::AppHandle, choice: &str) -> Option<u64> {
    let gate = app.state::<CloseGate>();
    let mut st = lock_close_gate(&gate);
    if !st.pending {
        log::warn!(
            "[desktop-prefs] 收到关窗答复 {choice},但已无挂起的询问(多半是 {}ms 超时兜底先落了);\
             仍按用户的选择执行,不再另判一次",
            CLOSE_ASK_ACK_TIMEOUT_MS
        );
        return None;
    }
    st.pending = false;
    st.answer = Some(choice.to_string());
    let generation = st.generation;
    drop(st);
    gate.answered.notify_all();
    Some(generation)
}

/// 起一个看门狗线程等前端回答,超时才落兜底终态。
///
/// **为什么不能原地等**:`on_window_event` 与同步 `#[tauri::command]` 跑在同一条主线程上,
/// 主线程一停,前端的 `resolve_close_choice` 连进 Rust 的机会都没有 ⇒ 每次必然走超时,
/// 「询问」这一档就成了死代码。等这件事必须离开主线程(与 `arm_forced_exit` 同一条理由)。
/// 用 condvar 等,不忙等、不自旋。
fn spawn_close_ask_watchdog(app: tauri::AppHandle, generation: u64) {
    std::thread::spawn(move || {
        let gate = app.state::<CloseGate>();
        let deadline = Instant::now() + Duration::from_millis(CLOSE_ASK_ACK_TIMEOUT_MS);
        // Rust 1.97 起 wait_timeout_while 返回 Result(锁中毒在这一层给出);
        // 中毒时取内值继续判定 —— 事件循环里绝不因为别人 panic 过就把自己也 panic 掉。
        let waited = gate.answered.wait_timeout_while(
            lock_close_gate(&gate),
            deadline.saturating_duration_since(Instant::now()),
            |s| s.generation == generation && s.pending && s.answer.is_none() && !s.acked,
        );
        let mut st = match waited {
            Ok((guard, _timed_out)) => guard,
            Err(poisoned) => poisoned.into_inner().0,
        };
        if st.generation != generation {
            return; // 已被更新的一次询问顶替
        }
        if !st.pending {
            return; // 前端已答复,动作由 resolve_close_choice 落,这里不重复
        }
        if st.acked {
            return; // 前端已接住询问:决策时间交还给人,看门狗不再兜底
        }
        st.pending = false; // 认领掉这次决策,此后迟到的答复只会被记一笔
        st.acked = false;
        drop(st);
        // 与本仓「不得有静默无终态路径」同一条禁令:兜底要落,而且要说清为什么落。
        let tray_present = app.tray_by_id("main").is_some();
        log::warn!(
            "[desktop-prefs] 关窗询问 {}ms 内前端未接住 ⇒ 原生兜底 {}(web 层没接住这条事件?)",
            CLOSE_ASK_ACK_TIMEOUT_MS,
            if tray_present { "hide" } else { "quit" }
        );
        close_ask_native_fallback(&app, tray_present);
    });
}

/// 隐藏主窗的**唯一实现**（关闭到托盘 / 托盘隐藏 / 托盘开关 / 全局快捷键 / 壁纸模式共用）。
///
/// 立因（2027-01-01 李总实报"关闭按钮总卡、点了没反应、有时关得特别慢"）：
/// 主窗是 `visible:false` 建出来、再由后台亮窗线程原生 `ShowWindow` 点亮的，tao 只认自己的
/// 进程内 flags 账 —— 隐藏后它的 VISIBLE 标志可能一直是 false，之后 `window.hide()` 的 diff
/// 为空会直接跳过 ShowWindow（返回 Ok 但窗口纹丝不动，实测日志 hide 返回 Ok 后 native_visible=true）。
/// 所以统一走这里：① 先调 tao hide 把内部标志落成隐藏；② 按真实 Win32 `IsWindowVisible` 复核，
/// 还可见就补一刀原生 `SW_HIDE`；③ 推进隐藏纪元，让隐藏前已排队/在跑的原生亮窗线程作废。
pub(crate) fn hide_main_window(app: &tauri::AppHandle) -> bool {
    #[cfg(target_os = "windows")]
    USER_HIDE_EPOCH.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    // 先把真实 Win32 窗口藏掉：视觉上立刻消失，不依赖后面 tao 内部状态同步或页面 IPC。
    #[cfg(target_os = "windows")]
    {
        if let Some(hwnd) = main_window_hwnd() {
            unsafe {
                use windows::Win32::UI::WindowsAndMessaging::{IsWindowVisible, ShowWindow, SW_HIDE};
                if IsWindowVisible(hwnd).as_bool() {
                    let _ = ShowWindow(hwnd, SW_HIDE);
                }
            }
        }
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    } else if let Some(window) = app.get_window("main") {
        let _ = window.hide();
    }
    #[cfg(target_os = "windows")]
    {
        let Some(hwnd) = main_window_hwnd() else {
            log::warn!("[window-show] hide_main_window: 主窗 HWND 尚未登记，无法复核隐藏结果");
            return false;
        };
        unsafe {
            use windows::Win32::UI::WindowsAndMessaging::{IsWindowVisible, ShowWindow, SW_HIDE};
            // 隐藏 broker 的 DWM cloak 待命窗在 Win32 眼里是"可见"的：先解除 cloak 并还原扩展样式。
            if BROKER_CLOAK_ACTIVE.swap(false, std::sync::atomic::Ordering::SeqCst) {
                let _ = set_dwm_cloak_raw(hwnd, false);
                let saved_ex = BROKER_CLOAK_SAVED_EXSTYLE.load(std::sync::atomic::Ordering::SeqCst);
                if saved_ex != 0 {
                    use windows::Win32::UI::WindowsAndMessaging::{SetWindowLongPtrW, GWL_EXSTYLE};
                    let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, saved_ex);
                }
                cloak_own_caption_overlays(false);
            }
            if IsWindowVisible(hwnd).as_bool() {
                // tao 的可见标志与真实窗口脱节时 hide() 不会发 ShowWindow，这里按真实状态补刀；
                // 主窗 owner subclass 收到 WM_SHOWWINDOW 会同步收起原生窗控覆盖层。
                let _ = ShowWindow(hwnd, SW_HIDE);
                let still = IsWindowVisible(hwnd).as_bool();
                log::info!(
                    "[window-show] 主窗隐藏补刀: tao 标志未同步, 原生 SW_HIDE 生效={}",
                    !still
                );
                return !still;
            }
            true
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        true
    }
}

/// 2027-01-02(1.51.9 冷启动关闭即时响应):冷启动两段式路径里停靠/主界面两个 WebView2
/// 控制器都在主线程同步创建，各堵 0.5~1.3s；这段时间原生关闭按钮的窗口过程也排在主线程
/// 消息队列里，用户点了关闭要等整段创建结束才处理，实测点下到窗口消失 1.1s 左右，
/// 体感就是「关闭按钮卡、点了没反应」。这里起一个独立监视线程（不依赖主线程消息泵）：
/// 鼠标在原生关闭按钮上完成一次按下+抬起 → 立刻 DWM cloak 主窗/三键层/缓存预览
/// （DWM 直接合成，窗口瞬间从屏幕消失），再 PostMessage(WM_CLOSE) 交给主线程走正常
/// 关闭去向；主线程处理时解除 cloak（隐藏状态下解除不会闪回，托盘唤回也正常）。
#[cfg(target_os = "windows")]
static COLD_CLOSE_WATCH_ARMED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);
#[cfg(target_os = "windows")]
static COLD_CLOSE_CLOAKED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 解除冷启动紧急关闭的 DWM cloak；`uncloak_preview=true` 时连缓存预览一起恢复
/// （托盘路径里预览随后由 hide_now 销毁，不能提前解除否则会闪回；仅兜底/弹窗路径才恢复预览）。
#[cfg(target_os = "windows")]
fn uncloak_cold_close_if_needed(uncloak_preview: bool) {
    use std::sync::atomic::Ordering;
    if !COLD_CLOSE_CLOAKED.swap(false, Ordering::SeqCst) {
        return;
    }
    if let Some(main) = main_window_hwnd() {
        let _ = unsafe { set_dwm_cloak_raw(main, false) };
    }
    crate::window_chrome::set_caption_overlay_cloak("main", false);
    if uncloak_preview {
        crate::cold_preview::set_current_preview_cloak(false);
    }
    startup_trace("cold-close-uncloak");
}

/// 紧急关闭线程命中后执行：cloak 三个可见窗 → 投递 WM_CLOSE → 最多等 5s 让主线程处理；
/// 超时仍未处理则撤销 cloak 恢复窗口（绝不把窗口永久留在不可见状态）。
#[cfg(target_os = "windows")]
fn cold_close_emergency_fire(main_raw: isize) {
    use std::sync::atomic::Ordering;
    let main = windows::Win32::Foundation::HWND(main_raw as *mut core::ffi::c_void);
    if !unsafe { windows::Win32::UI::WindowsAndMessaging::IsWindowVisible(main).as_bool() } {
        return;
    }
    if COLD_CLOSE_CLOAKED.swap(true, Ordering::SeqCst) {
        return;
    }
    let main_ok = unsafe { set_dwm_cloak_raw(main, true) };
    crate::window_chrome::set_caption_overlay_cloak("main", true);
    crate::cold_preview::set_current_preview_cloak(true);
    startup_trace(if main_ok {
        "cold-close-emergency-cloak"
    } else {
        "cold-close-emergency-cloak-unavailable"
    });
    unsafe {
        let _ = windows::Win32::UI::WindowsAndMessaging::PostMessageW(
            Some(main),
            windows::Win32::UI::WindowsAndMessaging::WM_CLOSE,
            windows::Win32::Foundation::WPARAM(0),
            windows::Win32::Foundation::LPARAM(0),
        );
    }
    for _ in 0..500 {
        if !COLD_CLOSE_CLOAKED.load(Ordering::SeqCst) {
            return;
        }
        std::thread::sleep(std::time::Duration::from_millis(10));
    }
    if COLD_CLOSE_CLOAKED.swap(false, Ordering::SeqCst) {
        let _ = unsafe { set_dwm_cloak_raw(main, false) };
        crate::window_chrome::set_caption_overlay_cloak("main", false);
        crate::cold_preview::set_current_preview_cloak(false);
        startup_trace("cold-close-emergency-cloak-timeout-restore");
    }
}

/// 启动冷启动关闭监视线程（全进程只起一次；主界面就绪或窗口已隐藏后自行退出）。
#[cfg(target_os = "windows")]
fn spawn_cold_close_emergency_watch() {
    use std::sync::atomic::Ordering;
    if COLD_CLOSE_WATCH_ARMED.swap(true, Ordering::SeqCst) {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("ihui-cold-close-watch".into())
        .spawn(|| {
            use windows::Win32::Foundation::{HWND, POINT, RECT};
            use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
            use windows::Win32::UI::WindowsAndMessaging::{
                GetAncestor, GetCursorPos, GetWindowRect, IsWindowVisible, WindowFromPoint, GA_ROOT,
            };
            let mut down_inside = false;
            while !MAIN_PAGE_READY.load(Ordering::SeqCst) {
                if COLD_CLOSE_CLOAKED.load(Ordering::SeqCst) {
                    break;
                }
                let Some(main) = main_window_hwnd() else {
                    std::thread::sleep(std::time::Duration::from_millis(10));
                    continue;
                };
                if !unsafe { IsWindowVisible(main).as_bool() } {
                    break;
                }
                let ov_raw = crate::window_chrome::caption_overlay_hwnd("main");
                if ov_raw == 0 {
                    std::thread::sleep(std::time::Duration::from_millis(10));
                    continue;
                }
                let ov = HWND(ov_raw as *mut core::ffi::c_void);
                if !unsafe { IsWindowVisible(ov).as_bool() } {
                    std::thread::sleep(std::time::Duration::from_millis(10));
                    continue;
                }
                let mut rc = RECT::default();
                let mut pt = POINT::default();
                let ok = unsafe {
                    GetWindowRect(ov, &mut rc).is_ok() && GetCursorPos(&mut pt).is_ok()
                };
                if !ok {
                    std::thread::sleep(std::time::Duration::from_millis(10));
                    continue;
                }
                let w = (rc.right - rc.left).max(1);
                let in_close = pt.x >= rc.right - w / 3 + 2
                    && pt.x <= rc.right - 2
                    && pt.y >= rc.top + 2
                    && pt.y <= rc.bottom - 2;
                let hit_ov = if in_close {
                    let hit = unsafe { WindowFromPoint(pt) };
                    let root = unsafe { GetAncestor(hit, GA_ROOT) };
                    !hit.0.is_null() && (hit == ov || root == ov)
                } else {
                    false
                };
                let ks = unsafe { GetAsyncKeyState(VK_LBUTTON.0 as i32) } as u16;
                let is_down = (ks & 0x8000) != 0;
                let pressed_since = (ks & 0x0001) != 0;
                let mut fire = false;
                if is_down {
                    if !down_inside && hit_ov {
                        down_inside = true;
                    }
                } else {
                    if hit_ov && (down_inside || pressed_since) {
                        fire = true;
                    }
                    down_inside = false;
                }
                if fire {
                    startup_trace("cold-close-emergency-hit");
                    cold_close_emergency_fire(main.0 as isize);
                    break;
                }
                std::thread::sleep(std::time::Duration::from_millis(10));
            }
        });
}

/// 关闭/隐藏路径专用:先隐藏主窗，再把冷启动预览浮窗也收起销毁。
/// 预览窗是主窗 owner 的顶层 WS_POPUP，主窗隐藏时它可能仍留在屏幕上；
/// 而且 DestroyWindow 必须回到创建它的主线程执行（看门狗兜底在后台线程），
/// 所以统一经 run_on_main_thread 投递 hide_now。
fn hide_main_window_for_close(app: &tauri::AppHandle) -> bool {
    let hidden = hide_main_window(app);
    #[cfg(target_os = "windows")]
    uncloak_cold_close_if_needed(false);
    let app_preview = app.clone();
    let _ = app.run_on_main_thread(move || crate::cold_preview::hide_now());
    hidden
}

/// 隐藏主窗口 + 持久化状态 —— 关闭按钮的关键路径只负责立刻隐藏；
/// 窗口几何落盘(store.save 可能阻塞近 1 秒)挪到隐藏完成后的后台线程，
/// 避免「点关闭先卡一秒才消失」。隐藏不改变窗口几何，后台读取到的仍是当前摆放。
fn apply_close_hide(app: &tauri::AppHandle) {
    let _ = hide_main_window_for_close(app);
    startup_trace("close-hide-done");
    let app_handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(e) = save_window_state(Some("main".to_string()), app_handle) {
            log::warn!("[desktop] 关闭隐藏后窗口状态后台落盘失败: {}", e);
        }
    });
}

/// `set_desktop_prefs` 的回包:`DesktopPrefs` 的全部顶层字段原样摊平(F-085:不对前端做
/// 破坏性契约变更),额外加一格 `persisted` 让落盘失败不再是"只记日志的成功"。
#[derive(Debug, Serialize)]
struct SetDesktopPrefsResponse {
    #[serde(flatten)]
    prefs: DesktopPrefs,
    persisted: bool,
}

/// 纯函数:回包唯一构造点,便于不依赖 AppHandle 单测两个分支。
fn build_prefs_response(
    prefs: DesktopPrefs,
    save_result: Result<(), IpcError>,
) -> SetDesktopPrefsResponse {
    SetDesktopPrefsResponse { prefs, persisted: save_result.is_ok() }
}

/// 落盘 + 托盘副作用 + 广播,`set_desktop_prefs` 与 `resolve_close_choice(remember)` 共用。
/// 顺序固定:合并 → **归一** → 落盘 → 托盘对齐 → 广播 → 回 effective 值 + persisted。
fn write_desktop_prefs(
    app: &tauri::AppHandle,
    patch: DesktopPrefsPatch,
) -> SetDesktopPrefsResponse {
    let current = load_desktop_prefs(app);
    let next = normalize_prefs(patch.merge_into(current.clone()));

    let save_result = save_desktop_prefs(app, &next);
    if let Err(e) = &save_result {
        // 回包里的 persisted=false 是命令面上的失败出口;这条日志留给事后取证。
        log::error!("[desktop-prefs] 落盘失败({e}):本次改动只对本次会话生效,重启会回到盘上那份");
    }

    // 保持唤醒(对标 Magpie Keep awake):与前端长任务锁合成后落到系统;
    // 每次写偏好都重算一次,持久开关关掉时若没有长任务在跑就释放系统锁。
    let wake_report = wake_lock::set_keep_awake(next.keep_awake);
    if next.keep_awake {
        log::info!(
            "[keep-awake] 持久保持唤醒 keep_awake=true state={} active={}",
            wake_report.state,
            wake_report.active
        );
        if !wake_report.active {
            log::warn!("[keep-awake] 持久保持唤醒未生效:{}", wake_report.reason);
        }
    }

    // 置顶档是「窗口行为」而非托盘行为:改动必须立刻落到窗口上。
    // 2026-12-30:除了偏好值翻转,真实 WS_EX_TOPMOST 位与目标值不一致时也要落一次
    // (外部工具/历史残留把真实置顶位改了而偏好没变,只比偏好就会漏修)。
    // 关掉这一支同时清真实 WS_EX_TOPMOST(见 apply_always_on_top 的注释)。
    let real_topmost = app
        .get_webview_window("main")
        .and_then(|w| window_chrome::real_topmost(&w));
    if current.always_on_top != next.always_on_top || real_topmost != Some(next.always_on_top) {
        apply_always_on_top(app, next.always_on_top);
    }

    // 托盘只在"形状变了"或"实际存在性与期望不一致"时重建 —— 否则改个角标开关不该让图标闪一下。
    // 顺带自愈:启动时 build_tray 失败(托盘没建出来)也会在这一格被补回来。
    let tray_present = app.tray_by_id("main").is_some();
    let tray_shape_changed = current.tray_menu_items != next.tray_menu_items
        || current.tray_single_click != next.tray_single_click;
    if tray_shape_changed || tray_present != next.show_tray_icon {
        apply_tray_visibility(app, next.show_tray_icon);
    }

    if let Err(e) = app.emit("desktop-prefs-changed", &next) {
        log::warn!("[desktop-event] emit desktop-prefs-changed failed: {}", e);
    }
    build_prefs_response(next, save_result)
}

/// 把置顶偏好落到主窗口上。**唯一实现**:启动路径与偏好写入路径共用。
///
/// 2026-12-30 根治:无论开还是关都只走原生 Win32 Z 序(`force_topmost` /
/// `force_not_topmost`),不再调 `WebviewWindow::set_always_on_top` —— 后者经 tao
/// 进程内标志账,主窗 VISIBLE 标志与真实窗口脱节时会先把窗口 ShowWindow(SW_HIDE)
/// 再重写样式(李总实报"点置顶窗口缩回任务栏"的根因之一)。开/关两个方向都用真实
/// WS_EX_TOPMOST 位配对的同一套原生实现,不再有"关时清残留、开时只改标志"的不对称。
fn apply_always_on_top(app: &tauri::AppHandle, enabled: bool) {
    let Some(window) = app.get_webview_window("main") else {
        log::warn!(
            "[desktop-prefs] apply_always_on_top({enabled}): main 窗口不在,跳过(下次启动按偏好落地)"
        );
        return;
    };
    if enabled {
        window_chrome::force_topmost(&window);
    } else {
        window_chrome::force_not_topmost(&window);
    }
    log::info!(
        "[desktop-prefs] always_on_top={enabled}(按用户显式偏好落地), 真实位={:?}",
        window_chrome::real_topmost(&window)
    );
}

#[cfg(test)]
mod prefs_response_tests {
    use super::*;

    fn sample() -> DesktopPrefs {
        DesktopPrefs {
            show_tray_icon: false,
            close_behavior: CloseBehavior::Quit,
            launch_minimized: true,
            tray_single_click: TraySingleClick::ToggleWindow,
            unread_badge: false,
            tray_menu_items: vec!["show".into(), "quit".into()],
            always_on_top: true,
            home_wallpaper_mode: false,
            keep_awake: true,
        }
    }

    fn assert_all_top_level_keys(value: &serde_json::Value) {
        for key in [
            "show_tray_icon",
            "close_behavior",
            "launch_minimized",
            "tray_single_click",
            "unread_badge",
            "tray_menu_items",
            "always_on_top",
            "home_wallpaper_mode",
            "keep_awake",
            "persisted",
        ] {
            assert!(value.get(key).is_some(), "回包缺少顶层字段 {key}");
        }
        assert_eq!(value["show_tray_icon"], serde_json::json!(false));
        assert_eq!(value["close_behavior"], serde_json::json!("quit"));
        assert_eq!(value["launch_minimized"], serde_json::json!(true));
        assert_eq!(value["unread_badge"], serde_json::json!(false));
        assert_eq!(value["tray_menu_items"], serde_json::json!(["show", "quit"]));
        assert_eq!(value["always_on_top"], serde_json::json!(true));
        assert_eq!(value["keep_awake"], serde_json::json!(true));
    }

    #[test]
    fn prefs_response_persisted_true_keeps_all_prefs_fields() {
        let value = serde_json::to_value(build_prefs_response(sample(), Ok(()))).unwrap();
        assert_all_top_level_keys(&value);
        assert_eq!(value["persisted"], serde_json::json!(true));
    }

    #[test]
    fn prefs_response_persisted_false_keeps_all_prefs_fields() {
        let value = serde_json::to_value(build_prefs_response(
            sample(),
            Err(IpcError::permission("目录不可写")),
        ))
        .unwrap();
        assert_all_top_level_keys(&value);
        assert_eq!(value["persisted"], serde_json::json!(false));
    }
}

/// 读桌面端行为偏好。返回的一直是**归一后**的 effective 值,前端不需要重算不变量。
#[tauri::command]
fn get_desktop_prefs(app: tauri::AppHandle) -> DesktopPrefs {
    load_desktop_prefs(&app)
}

/// 写桌面端行为偏好(patch 语义:只覆盖带过来的那几档)。
#[tauri::command]
fn set_desktop_prefs(app: tauri::AppHandle, patch: DesktopPrefsPatch) -> SetDesktopPrefsResponse {
    write_desktop_prefs(&app, patch)
}

/// 一键设置/取消「首页常驻桌面」(2026-12-13 立,普通用户自助功能)。
///
/// enable=true : 写用户模式开机自启 → 启动 `WallWebViewer.exe --user`(加载
///               https://www.aizhs.top/ ,不注入任何令牌,用户在页面里登录自己的账号)
///               → 隐藏桌面端主窗;此后开机/登录自动以壁纸形式常驻桌面。
/// enable=false: 删除自启 → 停止宿主 → 恢复主窗。
/// admin 监控大屏壁纸正在运行时会拒绝(同一桌面只能有一张壁纸),错误信息可直接展示。
#[tauri::command]
fn set_home_wallpaper_mode(
    app: tauri::AppHandle,
    enable: bool,
) -> Result<serde_json::Value, String> {
    home_wallpaper::set_mode(&app, enable)
}

/// 读浏览器内存策略(每次判定都读进程内真值,改完立即生效)。
#[tauri::command]
fn get_browser_settings() -> browser_settings::BrowserSettings {
    browser_settings::current()
}

/// 写浏览器内存策略(patch 语义);落盘失败直接报错,不留下"界面显示改过、重启消失"的落差。
#[tauri::command]
fn set_browser_settings(
    app: tauri::AppHandle,
    patch: browser_settings::BrowserSettingsPatch,
) -> Result<browser_settings::BrowserSettings, IpcError> {
    let next = browser_settings::apply(&app, patch)?;
    embedded_browser_dock::apply_browser_profile_settings(&app);
    Ok(next)
}

/// 前端对 `desktop-close-requested` 的答复。choice ∈ {"hide","quit","cancel"}。
/// `remember=true` 时先把这一档选择落成 `close_behavior`(下次不再问),再执行本次动作。
#[tauri::command]
fn resolve_close_choice(
    app: tauri::AppHandle,
    choice: String,
    remember: bool,
) -> Result<(), String> {
    let normalized = choice.trim().to_lowercase();
    // "记住"必须落在执行**之前**:quit 这一支会把进程带走,顺序反了就永远记不上。
    if remember {
        let behavior = match normalized.as_str() {
            "hide" => Some(CloseBehavior::Hide),
            "quit" => Some(CloseBehavior::Quit),
            // cancel 不是一种"以后都这样"的偏好;非法 choice 交给下面统一报错。
            _ => None,
        };
        if let Some(behavior) = behavior {
            write_desktop_prefs(&app, DesktopPrefsPatch { close_behavior: Some(behavior), ..DesktopPrefsPatch::default() });
        }
    }
    // 先认领挂账(让看门狗退出),再执行 —— 两条都幂等,但顺序反了会短暂出现两个决定者。
    match normalized.as_str() {
        "hide" => {
            submit_close_answer(&app, "hide");
            apply_close_hide(&app);
            Ok(())
        }
        "quit" => {
            submit_close_answer(&app, "quit");
            // 点下弹窗里的退出后,先原生隐藏再走后台退出序列:落盘/事件循环再忙,
            // 用户也不会看到"弹窗关了但主界面还僵在屏幕上不动"。
            let _ = hide_main_window_for_close(&app);
            startup_trace("close-hide-done");
            exit_application(&app);
            Ok(())
        }
        "cancel" => {
            submit_close_answer(&app, "cancel");
            Ok(())
        }
        other => Err(format!("choice 只能是 hide/quit/cancel,收到: {other}")),
    }
}

// ================== 任务栏未读徽标(2026-12-22 与侧边栏头像统一)==================
//
// 沿革:
//   · 2026-11-18 旧实现:16×16 画布上画直径 15px 的实心圆、零留白 ⇒ 任务栏变成"红球盖图标";
//   · 2026-11-19 起收成"74% 高 + 深色描边 + 5×7 点阵":数字口径对了,但 100% DPI 下红底
//     实际只有约 11.8px 且带黑边;而侧边栏头像角标是 16px 红色圆角方块(6px 圆角、无描边、
//     10px Segoe UI Semibold 白字)。2026-12-22 李总实拍指出"任务栏角标太小、跟侧边栏头像
//     角标不一致",这一版按侧边栏同一套几何重做:
//
//   · 画布边长 = 16 × scale_factor(96dpi=16 / 120=20 / 144=24 / 192=32),
//     跨屏后由 ScaleFactorChanged 钩子按新 DPI 重建;
//   · 红色圆角方块铺满整张画布,圆角半径 = 6/16 画布 —— 与侧边栏 `UnreadCountBadge` 的
//     `h-4 rounded-md bg-red-500`(16px 高、6px 圆角、#EF4444)在任意 DPI 下同比例;
//     不再画深色描边(侧边栏也没有),红底面积不再被描边吃掉;
//   · 数字用 Windows 系统字体 Segoe UI Semibold、字号 10/16 画布,由 GDI+ 抗锯齿绘制
//     (与侧边栏 `text-badge` 10px/600 同观感);位数多到超宽时等比缩小字号;
//     GDI+ 初始化失败或非 Windows 平台回退 5×7 点阵,保证任何环境都有数字;
//   · 条数 1–999 原样画真实数字,>999 折成「999+」—— 与 Web 头像右上角未读角标
//     `@ihui/shared/ui/unread-badge-spec` 同一数字、同一封顶(2026-12-22 李总定档);
//   · 2026-12-25 李总实拍指出「任务栏角标数字太细、缺描边,跟头像角标不一致」:
//     侧栏头像角标 `UnreadCountBadge` 是 `font-semibold`(600) + 外圈 `ring-2 ring-background`,
//     而 GDI+ 的 "Segoe UI Semibold" 纯 fill 画出来只有 1px 细线、也没有那圈浅色描边。
//     这一版把样式规格收敛到 `@ihui/shared/ui/unread-badge-spec` 的 `UNREAD_BADGE_STYLE`
//     (`BADGE_RADIUS_RATIO/BADGE_RING_RATIO/BADGE_FONT_RATIO/BADGE_STROKE_RATIO/BADGE_RED_RGB/
//     BADGE_RING_RGB` 逐项对齐):
//     · 先铺外圈 `ring-background`(#F5F5F5)圆角方块,再在内部画 `red-500`(#EF4444)红底
//       ⇒ 任务栏槽位里也能看到头像角标那圈 `ring-2` 描边(侧栏总视觉 20px 收进 16px 槽位 ×0.8 = 1.6/16);
//     · 字形改为 GDI+ 路径(`GdipAddPathString`)填充 + 同色 0.4/24 画布宽圆角描边,
//       把 `font-semibold` 的粗度补回来(纯 fill 的 Segoe UI Semibold 比 WebView 的 600 细);
//     · 保留 1–999 真实逐位 / >999 显示 999+ 的口径;超宽时仍按红底内宽等比缩字号。

/// 最近一次推送的未读数(DPI 变化时要用它按新画布重建:命令本身不会再被调一次)。
static LAST_BADGE_UNREAD: AtomicU32 = AtomicU32::new(0);

/// 每像素的采样倍数(4×4 = 16 点)。16px 画布下也够把点阵边缘磨平。
const BADGE_SUPERSAMPLE: u32 = 4;

/// 任务栏角标封顶，必须与 `packages/shared/src/ui/unread-badge-spec.ts` 的
/// `UNREAD_BADGE_MAX_COUNT = 999` 逐字对齐（头像角标与任务栏角标同数字同封顶）。
const BADGE_MAX_UNREAD: u32 = 999;

/// 角标视觉规格 —— 与 `packages/shared/src/ui/unread-badge-spec.ts` 的
/// `UNREAD_BADGE_STYLE` 逐项对齐（跨端单一真相源,改这里必须同步改那边）:
/// - 圆角 6/16 画布 ↔ 侧栏 `UnreadCountBadge` 的 `rounded-md`(6px @16px 高);
/// - 外圈描边 1.6/16 画布 ↔ 头像处 `ring-2 ring-background`(红块 16 + 两侧 2 = 20px 总视觉,
///   任务栏固定 16px 槽位等比收进:2 × 16/20 = 1.6px);
/// - 字号 10/16 画布 ↔ `text-badge`(10px);字重描边 0.4/24 画布 ↔ `font-semibold`(600);
/// - 红底 `red-500` #EF4444,外圈 `ring-background` #F5F5F5,字白 #FFFFFF。
const BADGE_RADIUS_RATIO: f32 = 6.0 / 16.0;
const BADGE_RING_RATIO: f32 = 1.6 / 16.0;
const BADGE_FONT_RATIO: f32 = 10.0 / 16.0;
const BADGE_STROKE_RATIO: f32 = 0.4 / 24.0;
const BADGE_RED_RGB: [u8; 3] = [239, 68, 68];
const BADGE_RING_RGB: [u8; 3] = [245, 245, 245];

/// 任务栏 overlay 的目标边长(物理像素)。Windows 用 SM_CXSMICON 画 overlay:
/// 96dpi=16 / 120=20 / 144=24 / 168=28 / 192=32 —— 正是 16 × scale_factor。
/// 纯函数(不碰窗口),因此可被单测钉死;scale 异常/取不到一律按 1.0 兜底。
fn badge_canvas_px(scale: f32) -> u32 {
    let scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    ((16.0 * scale).round() as u32).clamp(16, 48)
}

/// 5×7 点阵:数字 0-9 与加号(+)。每行一个 5 位掩码,bit4 = 最左列。
/// 光栅化在 `in_badge_glyph` 里按单元矩形做,所以这串表本身就是"字形"的唯一真相源。
const BADGE_GLYPHS: [[u8; 7]; 11] = [
    [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110], // 0
    [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110], // 1
    [0b01110, 0b10001, 0b00001, 0b00010, 0b00100, 0b01000, 0b11111], // 2
    [0b01110, 0b10001, 0b00001, 0b00110, 0b00001, 0b10001, 0b01110], // 3
    [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010], // 4
    [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110], // 5
    [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110], // 6
    [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000], // 7
    [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110], // 8
    [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100], // 9
    [0b00000, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0b00000], // + (索引 10)
];

/// 角标里画哪几个字形(左→右)。`unread == 0` ⇒ 空(调用方应清 overlay)。
///
/// 2026-12-22 李总定档 — 与 Web 头像右上角未读角标同为真实读数:
/// 1–999 原样逐位画(1 位/2 位/3 位),超过 999 才折成「999+」。
/// 旧档 ≥100 一律压成「9+」,与头像上的真实数字对不上,正是用户实报「任务栏不是真实读数」的根因。
fn badge_glyphs(unread: u32) -> Vec<usize> {
    if unread == 0 {
        return Vec::new();
    }
    if unread > BADGE_MAX_UNREAD {
        return vec![9, 9, 9, 10];
    }
    let mut digits = Vec::with_capacity(3);
    let mut n = unread;
    while n > 0 {
        digits.push((n % 10) as usize);
        n /= 10;
    }
    digits.reverse();
    digits
}

/// 把字形索引转成显示文本(单测与 GDI+ 绘制共用同一份字符口径)。
fn badge_text(glyphs: &[usize]) -> String {
    glyphs
        .iter()
        .map(|&g| if g == 10 { '+' } else { (b'0' + g as u8) as char })
        .collect()
}

/// 点 (x, y) 是否落在圆角矩形内(用"内缩矩形 + 半径"判距离,标准 SDF 写法)。
fn in_round_rect(x: f32, y: f32, x0: f32, y0: f32, x1: f32, y1: f32, radius: f32) -> bool {
    if x1 <= x0 || y1 <= y0 {
        return false;
    }
    // 半径先夹到短边一半:浮点误差会让 f32::clamp 的 min 比 max 大 5e-7 而直接 panic(2026-11-18 实测到)。
    let max_r = (x1 - x0).min(y1 - y0) * 0.5;
    let r = radius.clamp(0.0, max_r);
    // 2026-11-23 第二面:即使 r == max_r 合法,内缩后的区间在 f32 上仍会倒挂,
    // 倒挂只可能出现在"半径已吃到短边一半",此时圆心在几何上只能居中;
    // 取盒心比再削半径更贴近预期形状,也不会把圆角画小。
    let (ix0, ix1) = (x0 + r, x1 - r);
    let (iy0, iy1) = (y0 + r, y1 - r);
    let cx = if ix0 <= ix1 { x.clamp(ix0, ix1) } else { (x0 + x1) * 0.5 };
    let cy = if iy0 <= iy1 { y.clamp(iy0, iy1) } else { (y0 + y1) * 0.5 };
    let dx = x - cx;
    let dy = y - cy;
    dx * dx + dy * dy <= r * r
}

/// RGBA ↔ BGRA 原地换序(GDI+ 的 32bppARGB 内存序是 BGRA,Tauri 的 `Image` 要 RGBA)。
fn swap_rb(buf: &mut [u8]) {
    for px in buf.chunks_exact_mut(4) {
        px.swap(0, 2);
    }
}

/// 点 (x, y) 是否落在某个字形的一次点亮单元内(仅 GDI+ 不可用时的兜底点阵使用)。
///
/// 刻意**不做单元内缩**:16px 画布上单元边长只有 1.x 像素,再削 10% 边就等于
/// 把笔画削成散点(实测预览里数字会碎成噪点);相邻格直接连成实心笔画更认得出。
fn in_badge_glyph(x: f32, y: f32, gx: f32, gy: f32, cell: f32, glyphs: &[usize]) -> bool {
    for (gi, &glyph) in glyphs.iter().enumerate() {
        let ox = gx + gi as f32 * 6.0 * cell; // 每个字形占 6 格(5 宽 + 1 字间距)
        let lx = x - ox;
        let ly = y - gy;
        if lx < 0.0 || ly < 0.0 || lx >= 5.0 * cell || ly >= 7.0 * cell {
            continue;
        }
        let col = (lx / cell) as usize;
        let row = (ly / cell) as usize;
        if BADGE_GLYPHS[glyph][row] & (1 << (4 - col)) != 0 {
            return true;
        }
    }
    false
}

/// 兜底点阵数字:铺在红底上(GDI+ 失败或非 Windows 时走这里)。
/// 字高 7/16 画布(对应 10px 字号在 16px 角标里的字面大小),逐位居中;超宽时等比缩小。
/// 宽度以红底内宽为准(扣掉外圈描边),避免字形压到浅色描边上。
fn draw_badge_text_bitmap(buf: &mut [u8], canvas: u32, glyphs: &[usize]) {
    let canvas_f = canvas as f32;
    let n = glyphs.len().max(1) as f32;
    let cells_w = n * 5.0 + (n - 1.0);
    let cells_h = 7.0;
    let pad = (canvas_f / 16.0).max(1.0);
    let max_h = canvas_f * 7.0 / 16.0;
    let max_w = canvas_f * (1.0 - BADGE_RING_RATIO * 2.0) - pad * 2.0;
    let cell = (max_h / cells_h).min(max_w / cells_w);
    let gx = (canvas_f - cells_w * cell) / 2.0;
    let gy = (canvas_f - cells_h * cell) / 2.0;
    let step = 1.0 / BADGE_SUPERSAMPLE as f32;
    let samples = (BADGE_SUPERSAMPLE * BADGE_SUPERSAMPLE) as f32;
    for py in 0..canvas {
        for px in 0..canvas {
            let mut cov = 0.0f32;
            for sy in 0..BADGE_SUPERSAMPLE {
                for sx in 0..BADGE_SUPERSAMPLE {
                    let x = px as f32 + (sx as f32 + 0.5) * step;
                    let y = py as f32 + (sy as f32 + 0.5) * step;
                    if in_badge_glyph(x, y, gx, gy, cell, glyphs) {
                        cov += 1.0;
                    }
                }
            }
            if cov <= 0.0 {
                continue;
            }
            let a = cov / samples;
            let idx = ((py * canvas + px) * 4) as usize;
            for c in 0..3 {
                let dst = buf[idx + c] as f32;
                buf[idx + c] = (255.0 * a + dst * (1.0 - a)).round() as u8;
            }
            buf[idx + 3] = 255;
        }
    }
}

/// 任务栏角标数字用 HarmonyOS Sans SC Bold 子集(0-9/+ 共 12 字形,~1.9KB),
/// 由项目字体 fontTools.subset 生成,随二进制内嵌,不依赖系统安装字体。
#[cfg(target_os = "windows")]
const BADGE_FONT_BYTES: &[u8] = include_bytes!("badge_digits.ttf");

/// Windows 上调用 GDI+ 在已画好的红底上叠白字(返回 false ⇒ 调用方回退点阵)。
#[cfg(target_os = "windows")]
fn draw_badge_text_with_gdiplus(buf: &mut [u8], canvas: u32, text: &str) -> bool {
    if crate::window_chrome::ensure_gdiplus().is_err() {
        return false;
    }
    swap_rb(buf); // GDI+ 32bppARGB 内存序是 BGRA
    let ok = unsafe { draw_badge_text_gdiplus_bgra(buf, canvas, text) };
    swap_rb(buf);
    ok
}

/// GDI+ 路径白字:HarmonyOS Sans SC Bold 子集 + 同色圆角描边,对齐侧栏 `font-semibold`(600);
/// 内嵌字体加载失败时返回 false 交给内部点阵兜底,绝不回退系统字体。
/// 绘制范围收在红底内侧(扣掉外圈描边),多位数/999+ 超宽时按红底内宽等比缩小字号。
#[cfg(target_os = "windows")]
unsafe fn draw_badge_text_gdiplus_bgra(buf: &mut [u8], canvas: u32, text: &str) -> bool {
    use windows::core::{w, PCWSTR};
    use windows::Win32::Graphics::GdiPlus::{
        FillModeAlternate, FontStyleBold, GdipAddPathString,
        GdipCreateBitmapFromScan0, GdipCreateFontFamilyFromName, GdipCreatePath, GdipCreatePen1,
        GdipCreateSolidFill, GdipCreateStringFormat, GdipDeleteBrush, GdipDeleteFontFamily,
        GdipDeleteGraphics, GdipDeletePath, GdipDeletePen, GdipDeletePrivateFontCollection,
        GdipDeleteStringFormat, GdipDrawPath, GdipDisposeImage, GdipFillPath,
        GdipGetImageGraphicsContext, GdipGetPathWorldBounds, GdipNewPrivateFontCollection,
        GdipPrivateAddMemoryFont, GdipSetPenLineJoin, GdipSetPixelOffsetMode,
        GdipSetSmoothingMode, GdipSetStringFormatAlign, GdipSetStringFormatFlags,
        GdipSetStringFormatLineAlign, GdipSetTextRenderingHint, GpBitmap, GpBrush, GpFontCollection,
        GpFontFamily, GpGraphics, GpImage, GpPath, GpPen, GpSolidFill, GpStringFormat, LineJoinRound,
        PixelOffsetModeHighQuality, RectF, SmoothingModeAntiAlias, Status, StringAlignmentCenter,
        StringFormatFlagsNoWrap, TextRenderingHintAntiAliasGridFit, UnitPixel,
    };

    let size = canvas as i32;
    let canvas_f = canvas as f32;
    let mut bitmap: *mut GpBitmap = std::ptr::null_mut();
    let mut graphics: *mut GpGraphics = std::ptr::null_mut();
    let mut family: *mut GpFontFamily = std::ptr::null_mut();
    let mut format: *mut GpStringFormat = std::ptr::null_mut();
    let mut brush: *mut GpSolidFill = std::ptr::null_mut();
    let mut private_fonts: *mut GpFontCollection = std::ptr::null_mut();
    let mut ok = false;

    // PixelFormat32bppARGB = 0x0026200A(非预乘,边缘像素可直接给 Tauri 用)
    if GdipCreateBitmapFromScan0(
        size,
        size,
        size * 4,
        0x0026_200A,
        Some(buf.as_ptr()),
        &mut bitmap,
    ) != Status(0)
    {
        return false;
    }

    if GdipGetImageGraphicsContext(bitmap as *mut GpImage, &mut graphics) == Status(0) {
        let _ = GdipSetTextRenderingHint(graphics, TextRenderingHintAntiAliasGridFit);
        let _ = GdipSetPixelOffsetMode(graphics, PixelOffsetModeHighQuality);
        // 字形走矢量路径(GdipFillPath/GdipDrawPath),抗锯齿由 SmoothingMode 决定
        let _ = GdipSetSmoothingMode(graphics, SmoothingModeAntiAlias);

        // 侧栏头像角标是 font-semibold(600):只使用内嵌 HarmonyOS Sans SC Bold 子集
        // (与侧栏 600 字重一致,仍保留同色描边);加载失败返回 false 走内部点阵,绝不落系统字体。
        let family_ok = GdipNewPrivateFontCollection(&mut private_fonts) == Status(0)
            && GdipPrivateAddMemoryFont(
                private_fonts,
                BADGE_FONT_BYTES.as_ptr() as *const std::ffi::c_void,
                BADGE_FONT_BYTES.len() as i32,
            ) == Status(0)
            && GdipCreateFontFamilyFromName(w!("HarmonyOS Sans SC"), private_fonts, &mut family)
                == Status(0);
        if !family_ok {
            family = std::ptr::null_mut();
        }
        let style = FontStyleBold;

        if family_ok && GdipCreateStringFormat(0, 0, &mut format) == Status(0) {
            let _ = GdipSetStringFormatAlign(format, StringAlignmentCenter);
            let _ = GdipSetStringFormatLineAlign(format, StringAlignmentCenter);
            let _ = GdipSetStringFormatFlags(format, StringFormatFlagsNoWrap.0);

            let text_w: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
            let pcw = PCWSTR(text_w.as_ptr());
            // 必须显式给字符数:实测 GdipAddPathString 传 -1 时多位数只画出首位字符
            let text_len = (text_w.len() - 1) as i32;

            let ring = canvas_f * BADGE_RING_RATIO;
            let inner = canvas_f - ring * 2.0;
            let pad = (canvas_f / 16.0).max(1.0);
            let max_w = inner - pad * 2.0;
            let mut font_px = canvas_f * BADGE_FONT_RATIO;

            let mut path: *mut GpPath = std::ptr::null_mut();
            // 先按默认位置建路径;超宽按红底内宽等比缩字号,再按字形包围盒平移到
            // 画布正中心(数字上下留白才均匀,不依赖字体基线)。最多重排 5 次。
            let mut off_x = 0.0f32;
            let mut off_y = 0.0f32;
            for _ in 0..5 {
                if GdipCreatePath(FillModeAlternate, &mut path) != Status(0) {
                    path = std::ptr::null_mut();
                    break;
                }
                // 排版框给足 3 倍画布宽:实测 GdipAddPathString 的排版框窄于整串时
                // 只会把首位字符加进路径;居中和收窄改由后面的字形包围盒平移完成。
                let layout = RectF {
                    X: -canvas_f + off_x,
                    Y: ring + off_y,
                    Width: canvas_f * 3.0,
                    Height: inner,
                };
                if GdipAddPathString(path, pcw, text_len, family, style.0, font_px, &layout, format)
                    != Status(0)
                {
                    let _ = GdipDeletePath(path);
                    path = std::ptr::null_mut();
                    break;
                }
                let mut bounds = RectF::default();
                if GdipGetPathWorldBounds(path, &mut bounds, std::ptr::null(), std::ptr::null())
                    != Status(0)
                {
                    break;
                }
                if bounds.Width > max_w && bounds.Width > 0.0 {
                    let _ = GdipDeletePath(path);
                    path = std::ptr::null_mut();
                    font_px = (font_px * max_w / bounds.Width).max(1.0);
                    off_x = 0.0;
                    off_y = 0.0;
                    continue;
                }
                let cx = bounds.X + bounds.Width * 0.5;
                let cy = bounds.Y + bounds.Height * 0.5;
                let dx = canvas_f * 0.5 - cx;
                let dy = canvas_f * 0.5 - cy;
                if dx.abs() > 0.05 || dy.abs() > 0.05 {
                    let _ = GdipDeletePath(path);
                    path = std::ptr::null_mut();
                    off_x += dx;
                    off_y += dy;
                    continue;
                }
                break;
            }

            if !path.is_null() {
                if GdipCreateSolidFill(0xFFFF_FFFF, &mut brush) == Status(0)
                    && GdipFillPath(graphics, brush as *mut GpBrush, path) == Status(0)
                {
                    // 同色描边加粗(0.4/24 画布宽):纯 fill 的 HarmonyOS Bold 仍比 WebView 600 略细
                    let mut pen: *mut GpPen = std::ptr::null_mut();
                    if GdipCreatePen1(
                        0xFFFF_FFFF,
                        canvas_f * BADGE_STROKE_RATIO,
                        UnitPixel,
                        &mut pen,
                    ) == Status(0)
                    {
                        let _ = GdipSetPenLineJoin(pen, LineJoinRound);
                        ok = GdipDrawPath(graphics, pen, path) == Status(0);
                        let _ = GdipDeletePen(pen);
                    }
                }
                let _ = GdipDeletePath(path);
            }
        }
    }

    if !brush.is_null() {
        let _ = GdipDeleteBrush(brush as *mut GpBrush);
    }
    if !format.is_null() {
        let _ = GdipDeleteStringFormat(format);
    }
    if !family.is_null() {
        let _ = GdipDeleteFontFamily(family);
    }
    if !private_fonts.is_null() {
        let _ = GdipDeletePrivateFontCollection(&mut private_fonts);
    }
    if !graphics.is_null() {
        let _ = GdipDeleteGraphics(graphics);
    }
    if !bitmap.is_null() {
        let _ = GdipDisposeImage(bitmap as *mut GpImage);
    }
    ok
}

/// 在 RGBA 画布上按 4×4 超采样画一个圆角矩形(source-over 混合,保留底层描边)。
fn fill_round_rect(
    buf: &mut [u8],
    canvas: u32,
    x0: f32,
    y0: f32,
    w: f32,
    h: f32,
    radius: f32,
    rgb: [u8; 3],
) {
    let step = 1.0 / BADGE_SUPERSAMPLE as f32;
    let samples = (BADGE_SUPERSAMPLE * BADGE_SUPERSAMPLE) as f32;
    let (x1, y1) = (x0 + w, y0 + h);
    for py in 0..canvas {
        for px in 0..canvas {
            let mut cov = 0.0f32;
            for sy in 0..BADGE_SUPERSAMPLE {
                for sx in 0..BADGE_SUPERSAMPLE {
                    let x = px as f32 + (sx as f32 + 0.5) * step;
                    let y = py as f32 + (sy as f32 + 0.5) * step;
                    if in_round_rect(x, y, x0, y0, x1, y1, radius) {
                        cov += 1.0;
                    }
                }
            }
            if cov <= 0.0 {
                continue;
            }
            let a = cov / samples;
            let idx = ((py * canvas + px) * 4) as usize;
            let dst_a = buf[idx + 3] as f32 / 255.0;
            let out_a = a + dst_a * (1.0 - a);
            if out_a <= 0.0 {
                continue;
            }
            for c in 0..3 {
                let dst = buf[idx + c] as f32;
                buf[idx + c] =
                    ((rgb[c] as f32 * a + dst * dst_a * (1.0 - a)) / out_a).round() as u8;
            }
            buf[idx + 3] = (out_a * 255.0).round() as u8;
        }
    }
}

/// 画一枚未读徽标 RGBA(纯像素运算 + Windows 下叠系统字体,不依赖窗口/宿主,因此可单测)。
/// 返回 `(像素, 宽, 高)`;`unread == 0` 时返回全透明画布(调用方应直接清 overlay)。
fn build_badge_rgba(unread: u32, canvas: u32) -> (Vec<u8>, u32, u32) {
    let canvas = canvas.clamp(16, 48);
    let mut buf = vec![0u8; (canvas * canvas * 4) as usize];
    let glyphs = badge_glyphs(unread);
    if glyphs.is_empty() {
        return (buf, canvas, canvas);
    }

    // 2026-12-25 与侧栏头像 `UnreadCountBadge + ring-2 ring-background` 对齐:
    // 先铺外圈浅色描边圆角方块(#F5F5F5,6/16 圆角),再在内部画 red-500 红底圆角方块。
    let canvas_f = canvas as f32;
    let radius = canvas_f * BADGE_RADIUS_RATIO;
    let ring = canvas_f * BADGE_RING_RATIO;
    fill_round_rect(
        &mut buf,
        canvas,
        0.0,
        0.0,
        canvas_f,
        canvas_f,
        radius,
        BADGE_RING_RGB,
    );
    let inner = canvas_f - ring * 2.0;
    fill_round_rect(
        &mut buf,
        canvas,
        ring,
        ring,
        inner,
        inner,
        radius - ring,
        BADGE_RED_RGB,
    );

    #[cfg(target_os = "windows")]
    {
        let text = badge_text(&glyphs);
        if draw_badge_text_with_gdiplus(&mut buf, canvas, &text) {
            return (buf, canvas, canvas);
        }
    }
    draw_badge_text_bitmap(&mut buf, canvas, &glyphs);
    (buf, canvas, canvas)
}

/// 真正把徽标贴到任务栏(main 窗口)。unread=0 ⇒ 清 overlay。
/// Windows 专属:overlay icon 是 ITaskbarList3 的能力,其他平台这段不编译。
#[cfg(target_os = "windows")]
fn apply_desktop_badge(window: &tauri::WebviewWindow, unread: u32) -> Result<(), String> {
    if unread == 0 {
        return window.set_overlay_icon(None).map_err(|e| e.to_string());
    }
    let scale = window.scale_factor().map(|s| s as f32).unwrap_or(1.0);
    let (rgba, width, height) = build_badge_rgba(unread, badge_canvas_px(scale));
    window
        .set_overlay_icon(Some(tauri::image::Image::new_owned(rgba, width, height)))
        .map_err(|e| e.to_string())
}

/// 未读徽标(Windows 任务栏 overlay icon)。
/// `unread_badge=false` 或 `unread == 0` ⇒ 清掉 overlay;否则按当前 DPI 画数字徽标。
/// 与 `set_tray_status` **刻意不耦合**:角标关掉时 tooltip 仍要照常工作。
#[tauri::command]
fn set_desktop_badge(app: tauri::AppHandle, unread: u32) -> Result<(), String> {
    // 先记账:DPI 变化时钩子要用它重建,不能因为这次命令没被再调一次就丢掉条数
    LAST_BADGE_UNREAD.store(unread, Ordering::Relaxed);
    #[cfg(target_os = "windows")]
    {
        let prefs = load_desktop_prefs(&app);
        let window = app.get_webview_window("main").ok_or("main window not found")?;
        if !prefs.unread_badge {
            return window.set_overlay_icon(None).map_err(|e| e.to_string());
        }
        apply_desktop_badge(&window, unread)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (&app, unread);
        log::info!(
            "[desktop-prefs] set_overlay_icon 是 Windows 专属 API,本平台按 no-op 处理(unread={unread})"
        );
        Ok(())
    }
}

#[cfg(test)]
mod desktop_badge_tests {
    use super::*;

    /// 不透明像素的包围盒 (x0, y0, x1, y1);全透明返回 None。
    fn alpha_bounds(rgba: &[u8], canvas: u32) -> Option<(u32, u32, u32, u32)> {
        let (mut x0, mut y0, mut x1, mut y1) = (u32::MAX, u32::MAX, 0u32, 0u32);
        let mut any = false;
        for y in 0..canvas {
            for x in 0..canvas {
                let a = rgba[((y * canvas + x) * 4 + 3) as usize];
                if a == 0 {
                    continue;
                }
                any = true;
                x0 = x0.min(x);
                y0 = y0.min(y);
                x1 = x1.max(x);
                y1 = y1.max(y);
            }
        }
        any.then_some((x0, y0, x1, y1))
    }

    #[test]
    fn 画布边长按_dpi_放大且夹在_16_48() {
        assert_eq!(badge_canvas_px(1.0), 16);
        assert_eq!(badge_canvas_px(1.25), 20);
        assert_eq!(badge_canvas_px(1.5), 24);
        assert_eq!(badge_canvas_px(1.75), 28);
        assert_eq!(badge_canvas_px(2.0), 32);
        // 退化输入按 100% 兜底,取值上限 48(overlay 再大也只是浪费)
        assert_eq!(badge_canvas_px(0.5), 16);
        assert_eq!(badge_canvas_px(f32::NAN), 16);
        assert_eq!(badge_canvas_px(-2.0), 16);
        assert_eq!(badge_canvas_px(9.0), 48);
    }

    #[test]
    fn 半径吃到半宽时浮点倒挂不_panic_且盒心命中() {
        // 2026-11-23 实测:bh=28、r=14 ⇒ x0+r=14.0 与 x1-r=13.999999 倒挂,
        // 裸 clamp 直接 panic,dev 窗口启动即崩(0xC0000409)。这里钉三件事:
        // 不 panic、盒心在圆内、四角在圆外(兜底不能把圆角矩形悄悄撑成方块)。
        for (w, h) in [(28.0f32, 28.0f32), (24.0, 24.0), (20.0, 28.0), (16.0, 16.0)] {
            let (x0, y0) = (0.0f32, 0.0f32);
            let (x1, y1) = (x0 + w, y0 + h);
            let r = h * 0.5;
            let (mx, my) = ((x0 + x1) * 0.5, (y0 + y1) * 0.5);
            assert!(in_round_rect(mx, my, x0, y0, x1, y1, r), "{w}x{h}: 盒心必须在圆内");
            assert!(!in_round_rect(x0, y0, x0, y0, x1, y1, r), "{w}x{h}: 左上角必须在圆外");
            assert!(!in_round_rect(x1, y1, x0, y0, x1, y1, r), "{w}x{h}: 右下角必须在圆外");
        }
    }

    #[test]
    fn 角标字形与头像角标同口径_1到999真实逐位_超过999才显示999加() {
        assert!(badge_glyphs(0).is_empty());
        assert_eq!(badge_glyphs(1), vec![1]);
        assert_eq!(badge_glyphs(9), vec![9]);
        // 十位数必须真画出来(2026-11-19 机主点名),不是折成「9+」
        assert_eq!(badge_glyphs(10), vec![1, 0]);
        assert_eq!(badge_glyphs(23), vec![2, 3]);
        assert_eq!(badge_glyphs(99), vec![9, 9]);
        // 2026-12-22 李总定档:三位数照真实数字画,与头像角标 1–999 原样一致
        assert_eq!(badge_glyphs(100), vec![1, 0, 0]);
        assert_eq!(badge_glyphs(123), vec![1, 2, 3]);
        assert_eq!(badge_glyphs(999), vec![9, 9, 9]);
        // 超过 999 统一封顶「999+」(与 @ihui/shared/ui/unread-badge-spec 同口径)
        assert_eq!(badge_glyphs(1000), vec![9, 9, 9, 10]);
        assert_eq!(badge_glyphs(123456), vec![9, 9, 9, 10]);
        // 字形索引 → 显示文本同口径
        assert_eq!(badge_text(&badge_glyphs(1)), "1");
        assert_eq!(badge_text(&badge_glyphs(23)), "23");
        assert_eq!(badge_text(&badge_glyphs(999)), "999");
        assert_eq!(badge_text(&badge_glyphs(1000)), "999+");
    }

    #[test]
    fn 零未读不画任何像素() {
        for canvas in [16u32, 24, 32] {
            let (rgba, w, _) = build_badge_rgba(0, canvas);
            assert!(alpha_bounds(&rgba, w).is_none(), "画布 {canvas}: 0 未读不该留下像素");
        }
    }

    #[test]
    fn 徽标是带浅色描边的红底圆角方块_四角透明且没有深色描边() {
        // 2026-12-25 与侧栏头像角标统一:外圈 ring-background(#F5F5F5)描边 + 内圈 red-500
        // (#EF4444)圆角方块(半径 6/16 画布),绝不出现旧的 #121212 深色描边;整枚角标仍铺满画布。
        for canvas in [16u32, 20, 24, 32, 48] {
            let (rgba, w, h) = build_badge_rgba(3, canvas);
            let (x0, y0, x1, y1) = alpha_bounds(&rgba, w).expect("单字符必须画得出像素");
            assert_eq!(
                (x0, y0, x1, y1),
                (0, 0, canvas - 1, canvas - 1),
                "画布 {canvas}: 角标应铺满整张画布"
            );
            assert_eq!(rgba[3], 0, "画布 {canvas}: 左上角圆角外必须透明");
            let top_mid = ((canvas / 2) * 4) as usize; // (x=canvas/2, y=0) 顶边中点
            assert_eq!(rgba[top_mid + 3], 255, "画布 {canvas}: 顶边中点必须不透明");
            assert_eq!(
                (rgba[top_mid], rgba[top_mid + 1], rgba[top_mid + 2]),
                (245, 245, 245),
                "画布 {canvas}: 顶边中点应是 ring-background #F5F5F5 外圈描边"
            );
            let left_mid = ((canvas / 2) * canvas * 4) as usize; // (x=0, y=canvas/2)
            assert_eq!(rgba[left_mid + 3], 255, "画布 {canvas}: 左边中点必须不透明");
            assert_eq!(
                (rgba[left_mid], rgba[left_mid + 1], rgba[left_mid + 2]),
                (245, 245, 245),
                "画布 {canvas}: 左边中点应是 ring-background #F5F5F5 外圈描边"
            );

            let mut dark = 0u32;
            let mut red = 0u32;
            for px in rgba.chunks_exact(4) {
                if px[3] == 0 {
                    continue;
                }
                // 旧描边 #121212:不透明且三通道都很暗;白字抗锯齿/红底都不会落到这个区间
                if px[3] > 240 && px[0] < 60 && px[1] < 60 && px[2] < 60 {
                    dark += 1;
                }
                // 红底主色 #EF4444 = (239,68,68),允许抗锯齿混入少量白/描边
                if px[0] > 180 && px[1] < 120 && px[2] < 120 {
                    red += 1;
                }
            }
            assert_eq!(dark, 0, "画布 {canvas}: 不应再出现深色描边像素");
            assert!(
                red * 100 >= canvas * h * 35,
                "画布 {canvas}: 红色底面积过小({red}/{})",
                canvas * h
            );
        }
    }

    #[test]
    fn 单字符红底与侧边栏同尺寸_圆角半径是六比十六_外圈有描边() {
        // 侧边栏头像角标:h-4 = 16px、rounded-md = 6px、bg-red-500 + ring-2 ring-background。
        // 任务栏 16px 画布与它同形同色:20px 总视觉等比收进 16px 槽位,外圈 #F5F5F5 描边 1.6/16,内圈 #EF4444 红底。
        let (rgba, w, _) = build_badge_rgba(1, 16);
        assert_eq!(w, 16);
        let a = |x: usize, y: usize| rgba[(y * 16 + x) * 4 + 3];
        let rgb = |x: usize, y: usize| {
            let i = (y * 16 + x) * 4;
            (rgba[i], rgba[i + 1], rgba[i + 2])
        };
        assert_eq!(a(0, 0), 0, "左上角应透明");
        assert_eq!(a(2, 0), 0, "顶边靠近圆角处应透明(半径 6)");
        assert_eq!(a(8, 0), 255, "顶边中点不透明");
        assert_eq!(rgb(8, 0), (245, 245, 245), "顶边外圈应是 ring-background #F5F5F5");
        assert_eq!(a(0, 8), 255, "左边中点不透明");
        assert_eq!(rgb(0, 8), (245, 245, 245), "左边外圈应是 ring-background #F5F5F5");
        assert_eq!(a(15, 15), 0, "右下角应透明");
        // 取红底直边内的整像素 (2,8)(避开白字):内圈应是 red-500 #EF4444
        assert_eq!(rgb(2, 8), (239, 68, 68), "内圈应是 red-500 #EF4444");
        assert_eq!(a(2, 8), 255);
    }

    #[test]
    fn 条数真的画进了像素_而不是永远一枚红点() {
        // 1..9 两两不同(数字被真画出来);10/23/42 两两不同(十位数逐位进像素);
        // 100/123/999 两两不同(三位真实数字进像素);999 与 1000 不同(1000 起才折「999+」),
        // 1000 与 123456 相同(超过 999 统一封顶,与头像角标 999+ 同口径)
        let renders: Vec<Vec<u8>> = (1..=9u32).map(|n| build_badge_rgba(n, 24).0).collect();
        for i in 0..renders.len() {
            for j in (i + 1)..renders.len() {
                assert_ne!(
                    renders[i],
                    renders[j],
                    "{} 与 {} 画出来一模一样 —— 数字没进像素",
                    i + 1,
                    j + 1
                );
            }
        }
        assert_ne!(build_badge_rgba(10, 24).0, build_badge_rgba(23, 24).0);
        assert_ne!(build_badge_rgba(23, 24).0, build_badge_rgba(42, 24).0);
        assert_ne!(build_badge_rgba(9, 24).0, build_badge_rgba(10, 24).0);
        assert_ne!(build_badge_rgba(99, 24).0, build_badge_rgba(100, 24).0);
        assert_ne!(build_badge_rgba(100, 24).0, build_badge_rgba(123, 24).0);
        assert_ne!(build_badge_rgba(123, 24).0, build_badge_rgba(999, 24).0);
        assert_ne!(build_badge_rgba(999, 24).0, build_badge_rgba(1000, 24).0);
        assert_eq!(build_badge_rgba(1000, 24).0, build_badge_rgba(123456, 24).0);
    }

    #[test]
    fn 每种画布尺寸下都有红色底和白色字() {
        for canvas in [16u32, 20, 24, 32] {
            let (rgba, w, _) = build_badge_rgba(5, canvas);
            let mut red = false;
            let mut white = false;
            for px in rgba.chunks_exact(4) {
                if px[3] == 0 {
                    continue;
                }
                if px[0] > 180 && px[1] < 120 && px[2] < 120 {
                    red = true;
                }
                if px[0] > 200 && px[1] > 200 && px[2] > 200 {
                    white = true;
                }
            }
            assert!(red, "画布 {canvas}: 缺红色底");
            assert!(white, "画布 {canvas}: 缺白色字形");
            assert_eq!(rgba.len(), (w * w * 4) as usize);
        }
    }

    #[test]
    fn 十六像素画布也画数字_两位数不再退成圆点() {
        // 100% DPI(16px)档必须能显示十位数 —— 同尺寸下 1 条与 23 条必须不同形。
        assert_ne!(build_badge_rgba(1, 16).0, build_badge_rgba(23, 16).0);
        assert_ne!(build_badge_rgba(12, 16).0, build_badge_rgba(21, 16).0);
        // 16px 角标同样铺满画布(与侧边栏 16px 头像角标同尺寸),不再缩成 74% 小圆
        let (rgba, w, h) = build_badge_rgba(23, 16);
        let (x0, y0, x1, y1) = alpha_bounds(&rgba, w).expect("两位数必须有像素");
        assert_eq!((x0, y0, x1, y1), (0, 0, 15, 15), "16px 角标应铺满画布");
        assert_eq!((w, h), (16, 16));
        assert_eq!(rgba.len(), 16 * 16 * 4);
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn windows_上_gdiplus_内嵌项目字体渲染可用() {
        // 红底上叠白字:必须真正走 GDI+ 成功(返回 true)且留下亮白像素,
        // 否则会静默回退点阵,侧边栏同款字体就没了。
        let mut buf = vec![0u8; 24 * 24 * 4];
        for px in buf.chunks_exact_mut(4) {
            px.copy_from_slice(&[239, 68, 68, 255]);
        }
        assert!(draw_badge_text_with_gdiplus(&mut buf, 24, "23"), "GDI+ 字体渲染失败");
        let white = buf
            .chunks_exact(4)
            .filter(|px| px[0] > 200 && px[1] > 200 && px[2] > 200)
            .count();
        assert!(white > 0, "GDI+ 返回成功但没有画出白色字形");
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn 字重与头像角标_font_semibold_一致_笔画不再细成一条线() {
        // 2026-12-25 李总实拍:旧版 GDI+ 纯 fill "Segoe UI Semibold" 在 24px 画布上
        // 数字"6"只有 ~29 个亮白像素(细成一条线),侧边栏 600 字重实测 ~62 个。
        // 现在 Bold + 同色圆角描边,按红底内区统计必须明显变粗(>=45)。
        let (rgba, w, _) = build_badge_rgba(6, 24);
        assert_eq!(w, 24);
        let mut white = 0u32;
        // 取内区 5..19,避开 2.25/24 的外圈描边
        for y in 5..19u32 {
            for x in 5..19u32 {
                let i = ((y * 24 + x) * 4) as usize;
                let is_white = rgba[i + 3] > 200
                    && rgba[i] > 200
                    && rgba[i + 1] > 160
                    && rgba[i + 2] > 160;
                if is_white {
                    white += 1;
                }
            }
        }
        assert!(white >= 45, "数字 6 白字像素只有 {white} 个,笔画仍太细(旧版约 29)");
    }
}

/// 读剪贴板(凭据窃取面;需电脑控制总开关开启)
#[tauri::command]
async fn clipboard_get(format: Option<String>) -> Result<ClipboardResult, String> {
    // R8 复评:读剪贴板是凭据窃取面(用户复制密码/token 后被 XSS 静默读走),
    // 与键鼠/截屏同闸 —— 需电脑控制总开关开启(默认开启,本机设置页可关闭);
    // clipboard_set 只写不读,保留直接可用(正常粘贴链路不受影响)。
    require_computer_control()?;
    read_clipboard(format).await
}

/// 读剪贴板的唯一实现(两个命令共用一份;format 语义:`text` 缺省 / `image` 转 PNG base64)。
async fn read_clipboard(format: Option<String>) -> Result<ClipboardResult, String> {
    let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
    let fmt = format.as_deref().unwrap_or("text");
    let result = match fmt {
        "text" => clipboard.get_text().map_err(|e| e.to_string())?,
        "image" => {
            let img = clipboard.get_image().map_err(|e| e.to_string())?;
            let rgba_img = image::RgbaImage::from_raw(
                img.width as u32,
                img.height as u32,
                img.bytes.to_vec(),
            )
            .ok_or("Failed to convert clipboard image")?;
            let dyn_img = image::DynamicImage::ImageRgba8(rgba_img);
            let mut buf = Cursor::new(Vec::new());
            dyn_img
                .write_to(&mut buf, image::ImageFormat::Png)
                .map_err(|e| e.to_string())?;
            base64::engine::general_purpose::STANDARD.encode(buf.into_inner())
        }
        other => return Err(format!("Unknown format: {}", other)),
    };
    Ok(ClipboardResult { clipboard: result })
}

/// B3-06:发一张一次性读取票据(30 秒、最多 8 张未消费)。
#[tauri::command]
fn clipboard_issue_grant() -> clipboard_grant::GrantIssue {
    clipboard_grant::store().issue(now_ms_u64())
}

/// B3-06:凭票读一次剪贴板。票据被消费即作废(二次调用拒);未知/过期/已用分码。
#[tauri::command]
async fn clipboard_read_with_grant(
    token: String,
    format: Option<String>,
) -> Result<ClipboardResult, String> {
    require_computer_control()?;
    let verdict = clipboard_grant::store().consume(&token, now_ms_u64());
    if verdict != clipboard_grant::GrantVerdict::Ok {
        return Err(format!("clipboard grant rejected: {}", verdict.code()));
    }
    read_clipboard(format).await
}

/// 单调递增的毫秒时刻(票据过期只比较大小,不依赖真实时间基准)。
fn now_ms_u64() -> u64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// clipboard_set 图片入参上限(F-082):
/// - base64 字符串 ≤ 32MB(解码后约 24MB,先挡住超大入参本身);
/// - 像素总数 ≤ 64MP —— 几十 KB 的 PNG 炸弹(如 30000²)解码要分配数 GB,
///   尺寸检查必须发生在按尺寸分配内存之前。
const MAX_CLIPBOARD_IMAGE_BASE64_BYTES: usize = 32 * 1024 * 1024;
const MAX_CLIPBOARD_IMAGE_PIXELS: u64 = 64 * 1024 * 1024;

fn check_clipboard_image_base64_len(len: usize) -> Result<(), String> {
    if len > MAX_CLIPBOARD_IMAGE_BASE64_BYTES {
        return Err(format!(
            "image too large: base64 长度 {} 字节超过上限 {} 字节",
            len, MAX_CLIPBOARD_IMAGE_BASE64_BYTES
        ));
    }
    Ok(())
}

fn check_clipboard_image_dimensions(width: u32, height: u32) -> Result<(), String> {
    let pixels = width as u64 * height as u64;
    if pixels > MAX_CLIPBOARD_IMAGE_PIXELS {
        return Err(format!(
            "image too large: {}x{} = {} 像素,超过上限 {} 像素",
            width, height, pixels, MAX_CLIPBOARD_IMAGE_PIXELS
        ));
    }
    Ok(())
}

/// 写剪贴板(只写不读,正常粘贴链路不受闸门影响)
#[tauri::command]
async fn clipboard_set(
    content: String,
    format: Option<String>,
) -> Result<OkResult, String> {
    let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
    let fmt = format.as_deref().unwrap_or("text");
    match fmt {
        "text" => {
            clipboard
                .set_text(&content)
                .map_err(|e| e.to_string())?;
        }
        "image" => {
            check_clipboard_image_base64_len(content.len())?;
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(&content)
                .map_err(|e| e.to_string())?;
            // 先只读 PNG 头部尺寸并判上限,再真正解码。
            let mut probe = image::io::Reader::new(Cursor::new(&bytes));
            probe.set_format(image::ImageFormat::Png);
            let (width, height) = probe.into_dimensions().map_err(|e| e.to_string())?;
            check_clipboard_image_dimensions(width, height)?;
            let mut reader = image::io::Reader::new(Cursor::new(&bytes));
            reader.set_format(image::ImageFormat::Png);
            let mut limits = image::io::Limits::no_limits();
            limits.max_image_width = Some(width);
            limits.max_image_height = Some(height);
            limits.max_alloc = Some(MAX_CLIPBOARD_IMAGE_PIXELS * 4);
            reader.limits(limits);
            let rgba_img = reader
                .decode()
                .map_err(|e| e.to_string())?
                .to_rgba8();
            let (w, h) = (rgba_img.width() as usize, rgba_img.height() as usize);
            let img_data = arboard::ImageData {
                width: w,
                height: h,
                bytes: std::borrow::Cow::Owned(rgba_img.into_raw()),
            };
            clipboard
                .set_image(img_data)
                .map_err(|e| e.to_string())?;
        }
        other => return Err(format!("Unknown format: {}", other)),
    };
    Ok(OkResult { ok: true })
}

// ================== 深链就绪闸门(2026-09-26 立 · A10C-1「未就绪不丢,就绪后补投」)==================
//
// 立因(冷启动必丢登录码,用户表现"从浏览器/IM 点链接回 App,登录转圈或无反应"):
// 外部协议 `ihui://sso?sso_code=…` 抵达 Rust 的时刻,早于 webview 里
// `listen('desktop-deep-link')` 注册的时刻 —— Tauri 先按 tauri.conf.json 建好 main 窗口,
// 再派发 on_open_url,而前端要等页面加载 + hydration + 动态 chunk 才订阅。
// 旧实现是 `if let Some(window) = … { emit(…) }`(无 else)且只取 `urls().first()`,于是:
//   ① 窗口不存在 ⇒ 整条回调静默蒸发,连一行日志都没有(违 §5e「失败必须响」同一条禁令);
//   ② 窗口在但渲染端还没订阅 ⇒ emit 返回 Ok 而无人接收,同样蒸发(emit 成功不等于送达);
//   ③ 一批多条 URL ⇒ 第 2 条起无人认领,既不投递也不计数。
// 机制(三条硬要求对应下面三处):未投递出去的 URL 一律进**有上限、按 URL 去重**的 pending
// 队列并打日志;渲染端注册完监听后调 `take_pending_deep_links` 一次性取回(取即清 ⇒ 同一个
// code 不会被换两次 token),这次调用同时把闸门标成"已就绪",此后抵达才走直投;
// 溢出丢弃必须 warn + 计数,目标窗口销毁必须清账(不得留跨会话残留把旧码投给下一次冷启动)。
// 与 `chain: continuous` 的分界:队列住在 Rust 侧且**上限/去重/丢弃/清账四处都喊**,
// 不是往实时链里塞"看不见补发"—— 那正是 scripts/check-desktop-event-wiring.mjs 规则 E1 拦的形态。

/// 深链的唯一投递目标窗口 label。take 命令按它绑定,别的窗口取不走(防串号)。
const DEEP_LINK_TARGET_LABEL: &str = "main";
/// 事件名 —— 与 use-desktop.ts 的 `listen('desktop-deep-link')` 逐字同名,守门 G 组按字面量对账。
const DEEP_LINK_EVENT: &str = "desktop-deep-link";
/// 前端取回积压的命令名 —— 与 `invoke_handler!` 注册项、use-desktop.ts 的 `invoke(...)` 逐字同名。
const DEEP_LINK_TAKE_COMMAND: &str = "take_pending_deep_links";
/// pending 队列上限。溢出丢最旧并计数:SSO code 是一次性凭据,留着的最有用的是最新那条。
const DEEP_LINK_PENDING_CAP: usize = 8;
/// 进日志前必须掩掉取值的查询键 —— 深链本体就是一次性登录凭据,不得原样落进日志(§5e 同族要求)。
const DEEP_LINK_SENSITIVE_KEYS: [&str; 4] = ["sso_code", "auth_code", "code", "token"];

/// 日志形态的 URL:结构保留、敏感参数的**取值**换成 `***`。
/// 只掩值不掩键,是因为排查时"带没带 code、还带了哪些参数"正是需要的信息。
pub(crate) fn deep_link_log_form(url: &str) -> String {
    let (head, query) = match url.split_once('?') {
        Some((h, q)) => (h, Some(q)),
        None => (url, None),
    };
    let Some(query) = query else {
        return head.to_string();
    };
    let masked: Vec<String> = query
        .split('&')
        .map(|pair| {
            let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
            if value.is_empty() || !DEEP_LINK_SENSITIVE_KEYS.contains(&key.to_ascii_lowercase().as_str())
            {
                pair.to_string()
            } else {
                format!("{}=***", key)
            }
        })
        .collect();
    format!("{}?{}", head, masked.join("&"))
}

/// 一条 URL 抵达时的去向 —— 刻意只有两个出口,"什么都不做"不是一种出口。
#[derive(Debug, PartialEq, Eq)]
enum DeepLinkDelivery {
    /// 渲染端已就绪:直接 emit
    Emit(String),
    /// 窗口不在 / 渲染端未就绪 / 直投失败回填:暂存等前端取回
    Queue(String),
}

/// 纯函数:由闸门状态决定去向。契约是**输入 N 条 ⇒ 输出必 N 条**(既不丢也不复制)。
/// 变异对照:把"未就绪 ⇒ Queue"改回"未就绪 ⇒ 丢弃",`未就绪时每条都必须入队` 那条用例即红 ——
/// 判据有牙的证明落在这里,而不是"运行时恰好没丢"。
fn decide_deep_link_deliveries(target_ready: bool, urls: &[String]) -> Vec<DeepLinkDelivery> {
    urls
        .iter()
        .map(|url| {
            if target_ready {
                DeepLinkDelivery::Emit(url.clone())
            } else {
                DeepLinkDelivery::Queue(url.clone())
            }
        })
        .collect()
}

/// 有上限、按 URL 去重的待补投队列。两个计数器都存在的意义:丢弃与去重都是"少做了事",
/// 不数出来的话,下游读到的队列长度就无法区分"没有新链接"与"链接被扔了"。
#[derive(Default)]
struct DeepLinkPending {
    urls: VecDeque<String>,
    /// 因重复(已在队里)被跳过的条数
    deduped: usize,
    /// 因溢出被丢弃的条数 —— 静默变短等于伪造完整性
    dropped: usize,
}

impl DeepLinkPending {
    /// 入队:同 URL 去重、超上限丢最旧。返回 true 表示这次真的收下了。
    fn push(&mut self, url: &str) -> bool {
        if self.urls.iter().any(|existing| existing == url) {
            self.deduped += 1;
            log::info!("[deep-link] 同一 URL 已在 pending 队列中,跳过重复入队(累计去重 {} 次)", self.deduped);
            return false;
        }
        self.urls.push_back(url.to_string());
        while self.urls.len() > DEEP_LINK_PENDING_CAP {
            // 只可能弹出刚入队之外的那一条(队首 = 最旧),不存在"把刚收到的丢掉"
            let lost = self.urls.pop_front().unwrap_or_default();
            self.dropped += 1;
            log::warn!(
                "[deep-link] pending 超上限 {} ⇒ 丢弃最旧一条(累计丢弃 {} 条): {}",
                DEEP_LINK_PENDING_CAP,
                self.dropped,
                deep_link_log_form(&lost)
            );
        }
        true
    }

    /// 取回并清空。取即清是幂等的来源:同一条 URL 结构上不可能被补投两次。
    fn take_all(&mut self) -> Vec<String> {
        std::mem::take(&mut self.urls).into_iter().collect()
    }

    /// 清账(目标窗口销毁时调用),返回清掉的条数。
    fn clear(&mut self) -> usize {
        let n = self.urls.len();
        self.urls.clear();
        n
    }
}

#[derive(Default)]
struct DeepLinkGateState {
    /// 渲染端是否已注册监听 —— 由 take_pending_deep_links 置真;目标窗口销毁**或导航发起**时复位。
    /// 未就绪期间(冷启动窗口期 / location.href·reload 造成的渲染端暂存期)抵达的 URL 只进队列,
    /// 不做"发了就当作收到了"的假设。
    target_ready: bool,
    pending: DeepLinkPending,
}

/// 主窗点亮是否被用户"先进托盘/--minimized"压住(setup 写入,on_page_load 回调读取)。
static STARTUP_START_HIDDEN: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 票 L7220 P3(2026-10-21 立):main 窗的**主文档加载完成**标记,由 `on_page_load`
/// 的 `PageLoadEvent::Finished` 回调置位,由启动健康门(`startup_health_gate`)读。
///
/// 为什么必须另立这一枚,而不是沿用"窗口在不在/看得见看不见":
/// tauri 2.11 把 `CreateWebview` 作为 `send_user_message` **异步投递**并立即返回 `Ok`,
/// 真正的失败只在事件循环里 `log::error!("failed to create webview: …")` —— 窗口仍以
/// `webviews: []` 注册,setup 照跑、`auto_refresh` 常驻循环照起。于是"窗口没建出来"
/// 这件事从外面**读不出来**:`get_webview_window("main")` 回 Some、`is_visible()` 这类
/// 阻塞 getter 在没有渲染端时干脆永不返回。取证实测 40 次启动 / `failed to create
/// webview` 2 次 / 旧守卫"main 窗口未创建"开火 **0 次** —— 判据结构上打不中。
/// 唯一活着的那一头是"页面到底加载完过没有",所以健康门判的就是这一枚原子标志。
static MAIN_PAGE_READY: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 读主文档加载完成标记(启动健康门与 `auto_refresh` 常驻循环准入共用的唯一输入)。
///
/// 2026-10-22(票 P1 僵尸实例):`auto_refresh::start` 的常驻循环准入也读这一枚 ——
/// 它是全仓唯一能区分"窗口注册了"与"渲染端真的活了"的判据(见 `MAIN_PAGE_READY` 头注),
/// 常驻循环若另立一份判据,两者必然在"创建失败"这一型上给出相反结论。
pub(crate) fn main_page_ready() -> bool {
    MAIN_PAGE_READY.load(std::sync::atomic::Ordering::SeqCst)
}

/// 应用日志主文件名(**不含扩展名**)—— 唯一出处。
///
/// 它同时喂两个地方:①日志插件 `TargetKind::LogDir { file_name }`;②`startup_guard::preflight`
/// 的落账那一行(预检阶段没有 AppHandle,拿不到 `app.path().app_log_dir()`,只能按同一个根
/// 自己拼路径)。写成第二份字面量就等于允许两处各写各的(AGENTS §0.6),所以从这里注入。
const APP_LOG_FILE_STEM: &str = "ihui-desktop";
static DEEP_LINK_GATE: LazyLock<Mutex<DeepLinkGateState>> =
    LazyLock::new(|| Mutex::new(DeepLinkGateState::default()));

/// 2026-12-28(李总实报:点链接没反应/授权回跳慢):
/// 看门狗先以 `--minimized` 拉起壳时，用户紧接着点的外链会由 Launcher 快投给
/// single-instance 隐藏窗，此时 setup 尚未结束（主窗/停靠宿位还没建好）；旧实现
/// 立刻 spawn `open_link`，与主窗初始化抢主线程，实测卡死 10s+ 或 8.2s。
/// 这里在 setup 末尾之前先把 URL 入队，setup 完成后按到达顺序排出，彻底避开启动相位。
static EXTERNAL_URL_READY: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);
static PENDING_EXTERNAL_URLS: LazyLock<Mutex<Vec<String>>> =
    LazyLock::new(|| Mutex::new(Vec::new()));

/// 2026-12-28(冷启动外链对标 Chrome):带 http/https 外链参数的冷启动是否仍处于
/// 「本地轻量引导页 cold-boot.html」阶段。进入 Builder 前在 `run()` 置位；停靠外链页
/// 开始加载(或兜底超时)时由 `finish_cold_external_boot` 一次性原子清位并导航线上首页。
static COLD_EXTERNAL_BOOT_ACTIVE: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 极早期解析出的外链是否命中桌面直连（www -> fast）。主界面若在 open_link 之前先行挂载，
/// 不能等停靠侧写 COLD_EXTERNAL_FAST_DIRECT_USED，这里提前登记同一判据结果。
static COLD_EXTERNAL_FAST_DIRECT_HINT: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 2027-01-02(1.52.5 普通启动/隐藏 broker 共用):preflight 之后一次性探测
/// fast.aizhs.top:8443 直连入口是否可达；可达时普通启动主窗、隐藏 broker 预挂的主界面
/// 都直接走直连，避免再先拉慢 www。重复实例在 preflight 即移交退出，不会白吃这 250ms 预算。
static FAST_DIRECT_HOME_READY: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

pub(crate) fn fast_direct_home_ready() -> bool {
    FAST_DIRECT_HOME_READY.load(std::sync::atomic::Ordering::SeqCst)
}

pub(crate) fn cold_external_fast_direct_hint() -> bool {
    COLD_EXTERNAL_FAST_DIRECT_HINT.load(std::sync::atomic::Ordering::SeqCst)
}

/// 2026-12-30(隐藏常驻两位数量级优化):本次 `--minimized` 启动走「纯原生主窗 + 停靠预暖」
/// 隐藏 broker 形态。与冷启动外链的两段式共用主窗重建/挂载机制,区别在窗口先不显示、
/// 主界面空闲静默后再后台挂回;停靠预暖位在无主 WebView2 争抢时数百毫秒即可就绪。
static HIDDEN_BROKER_BOOT: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

pub(crate) fn hidden_broker_boot_active() -> bool {
    HIDDEN_BROKER_BOOT.load(std::sync::atomic::Ordering::SeqCst)
}

/// 2027-01-02(1.52.6 普通冷启动两段式):普通双击启动也先用纯原生主窗秒亮，再异步挂
/// 主界面子 WebView2 并加载首页；窗口与原生三键无需等待 WebView2 冷建（实测 Tauri 在
/// setup 前同步建主 WebView2 占 530~1000ms）。与隐藏 broker/外链两段式共用同一套
/// 纯原生主窗、挂载与窗口事件同步实现。
static NORMAL_FAST_PLAIN_BOOT: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

#[cfg(target_os = "windows")]
static MAIN_PREWARM_ARGS: std::sync::OnceLock<String> = std::sync::OnceLock::new();

pub(crate) fn normal_fast_plain_boot_active() -> bool {
    NORMAL_FAST_PLAIN_BOOT.load(std::sync::atomic::Ordering::SeqCst)
}

/// 在 Tauri AppHandle 可用之前预判「这次 `--minimized` 是否真的按隐藏启动」:
/// 判据与 setup 的 `should_start_hidden` + 首次迁移完全同源(prefs 缺失且带 `--minimized`
/// 会在 setup 迁移成 launch_minimized=true)。不能在 setup 顶部直接读 AppHandle 偏好:
/// 那一步迁移发生在 setup 中段,读早了会把首次迁移的隐藏启动误判成可见启动。
#[cfg(target_os = "windows")]
fn hidden_startup_requested_before_app(identifier: &str, args: &[String]) -> bool {
    let argv_has_minimized = args.iter().any(|a| a == "--minimized");
    if !argv_has_minimized {
        return false;
    }
    let Some(appdata) = std::env::var_os("APPDATA") else {
        return false;
    };
    let path = std::path::PathBuf::from(appdata)
        .join(identifier)
        .join(crate::desktop_prefs::PREFS_FILE_NAME);
    let prefs = crate::desktop_prefs::load_prefs_from(&path);
    if prefs.launch_minimized {
        return true;
    }
    should_migrate_launch_minimized(!path.exists(), prefs.launch_minimized, argv_has_minimized)
}

#[cfg(not(target_os = "windows"))]
fn hidden_startup_requested_before_app(_identifier: &str, _args: &[String]) -> bool {
    false
}

/// 2026-12-28(结构性冷启动·两段式主窗):冷启动外链时主窗先以「纯原生 Tauri Window
/// (无 WebView2)」出现,把停靠外链页先挂上并显形,随后再把 label=main 的子 webview
/// 挂进同一窗口(继续加载线上首页)。本标志在纯原生窗建成后置位、终身不清:
/// ① 健康门据此放行「暂无 main webview」的两段式过渡;② 主窗 Resized 事件据此
/// 手动同步子 webview 物理边界(普通 WebviewWindow 由运行时自动跟窗,不需要这一步)。
static COLD_SHELL_PLAIN_MAIN: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 两段式主窗第二段由 setup 同步外链分支「独占挂载」：`open_link` 会先触发停靠页
/// `on_page_load(Started)`，旧逻辑在那里经 `finish_cold_external_boot` 提前补挂主窗
/// 子 webview，和 setup 返回后的正式挂载并发重入（实测报 `a webview with label main
/// already exists`）。这里在进入同步外链分支前置位、正式挂载尝试结束即清位；期间
/// `finish_cold_external_boot` 只清引导标志不抢挂。之后若挂载失败，12s 兜底仍可补挂。
static COLD_SHELL_ATTACH_OWNED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 冷启动外链首屏优先（三十五压·按页就绪再挂）：停靠页首屏 Finished 后立即把主窗
/// label=main 子 webview 的挂载排到 80ms 后，先让外链首帧真正画完；主窗子 webview 建
/// 控制器会同步占用主线程约 300~500ms，旧版固定「setup 收尾 + 350ms」在慢机上会抢在
/// 页面请求/首帧之前开建，反过来拖慢目标页。多次预约只保留最早的截止时间（原子 CAS 取
/// 较小值）；挂载仍由主进程主线程执行，完成或失败都释放 `COLD_SHELL_ATTACH_OWNED`。
#[cfg(target_os = "windows")]
static COLD_SHELL_ATTACH_DUE_MS: std::sync::atomic::AtomicU64 =
    std::sync::atomic::AtomicU64::new(0);

#[cfg(target_os = "windows")]
fn cold_shell_now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(target_os = "windows")]
pub(crate) fn schedule_cold_shell_main_attach_deferred(
    app: &tauri::AppHandle,
    delay_ms: u64,
) -> Result<(), String> {
    use std::sync::atomic::Ordering;
    let target = cold_shell_now_ms().saturating_add(delay_ms);
    let mut cur = COLD_SHELL_ATTACH_DUE_MS.load(Ordering::SeqCst);
    loop {
        if cur != 0 && cur <= target {
            return Ok(());
        }
        match COLD_SHELL_ATTACH_DUE_MS.compare_exchange(cur, target, Ordering::SeqCst, Ordering::SeqCst)
        {
            Ok(_) => break,
            Err(v) => cur = v,
        }
    }
    let handle = app.clone();
    std::thread::Builder::new()
        .name("ihui-cold-main-attach".into())
        .spawn(move || loop {
            let due = COLD_SHELL_ATTACH_DUE_MS.load(Ordering::SeqCst);
            if due == 0 {
                break;
            }
            let now = cold_shell_now_ms();
            if now >= due {
                if COLD_SHELL_ATTACH_DUE_MS
                    .compare_exchange(due, 0, Ordering::SeqCst, Ordering::SeqCst)
                    .is_err()
                {
                    continue;
                }
                let handle_main = handle.clone();
                let _ = handle.run_on_main_thread(move || {
                    if COLD_SHELL_MAIN_ATTACHED.load(Ordering::SeqCst) {
                        COLD_SHELL_ATTACH_OWNED.store(false, Ordering::SeqCst);
                        return;
                    }
                    startup_trace("cold-shell-main-webview-attach-deferred-start");
                    match attach_cold_shell_main_webview(&handle_main) {
                        Ok(()) => {
                            startup_trace("cold-shell-main-webview-attach-deferred-done");
                            log::info!(
                                "[cold-boot] 两段式主窗第二段延后挂载完成(停靠页优先)"
                            );
                            complete_cold_shell_boot("open-link-ready-deferred");
                        }
                        Err(e) => {
                            log::warn!("[cold-boot] 两段式主窗延后挂载失败: {e}");
                        }
                    }
                    COLD_SHELL_ATTACH_OWNED.store(false, Ordering::SeqCst);
                });
                break;
            }
            let wait = (due - now).min(20).max(1) as u64;
            std::thread::sleep(std::time::Duration::from_millis(wait));
        })
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// 两段式主窗的 label=main 子 webview 已挂载（幂等门，防任何路径重复 add_child）。
static COLD_SHELL_MAIN_ATTACHED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 配置里主窗原本要加载的线上首页地址(从 `context.config_mut()` 取，避免另写字面量)。
static COLD_BOOT_HOME_URL: std::sync::OnceLock<String> = std::sync::OnceLock::new();

/// 当前是否处于「两段式主窗」冷启动外链路径。
pub(crate) fn cold_shell_plain_main_active() -> bool {
    COLD_SHELL_PLAIN_MAIN.load(std::sync::atomic::Ordering::SeqCst)
}

/// 冷启动两段式主窗的子 webview 是否已挂载（停靠首个外链据此决定预暖补位要等首屏稳定）。
pub(crate) fn cold_shell_main_webview_attached() -> bool {
    COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
}

/// 冷启动本地引导页是否仍在场（停靠页 page_load 回调据此决定何时让主窗转入线上首页）。
pub(crate) fn cold_external_boot_active() -> bool {
    COLD_EXTERNAL_BOOT_ACTIVE.load(std::sync::atomic::Ordering::SeqCst)
}

/// 配置里主窗原本要加载的线上首页地址（引导页阶段配置已被替换成 cold-boot.html，
/// 探活/指纹/离线恢复/悬浮窗取基址时用它还原真实首页，不能把本地引导页当后端）。
pub(crate) fn cold_boot_original_home_url() -> Option<tauri::Url> {
    COLD_BOOT_HOME_URL
        .get()
        .and_then(|raw| tauri::Url::parse(raw).ok())
}

/// 结束冷启动引导页阶段并把主窗导航到配置里的线上首页。`swap` 保证只触发一次：
/// 停靠页 Started 与兜底定时器谁先到谁生效，后到者静默返回。
pub(crate) fn finish_cold_external_boot(app: &tauri::AppHandle, reason: &str) {
    if hidden_broker_boot_active() {
        // 隐藏 broker 收到首个外链：无论 Started 事件还是 open_link 返回，都保持纯原生壳，
        // 不挂主界面子 webview。实测一挂主界面就会拉起线上首页 + 会话恢复多标签,后续每次
        // 点击都被后台 add_child 抢占主线程造成 100~500ms 长尾。主界面由空闲静默线程或
        // 用户点托盘/主界面动作时再挂回。
        startup_trace("hidden-broker-keep-light");
        return;
    }
    if !COLD_EXTERNAL_BOOT_ACTIVE.load(std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    // 2027-01-02(1.51.5 停靠页优先):停靠页先建、主界面由 schedule_cold_shell_main_attach_deferred
    // 排程挂载期间，绝不能在这里提前清引导标志并打「转首页」日志——那会留下误报的
    // cold-boot-home-navigate，且让随后真正挂载时缺 cold-shell-home-loading 记录。
    // 独占挂载权仍在时安静等待，由延后挂载成功分支调用 complete_cold_shell_boot 收尾。
    if cold_shell_plain_main_active()
        && !COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
        && COLD_SHELL_ATTACH_OWNED.load(std::sync::atomic::Ordering::SeqCst)
    {
        startup_trace("cold-boot-finish-deferred-attach-pending");
        return;
    }
    // 两段式主窗子 webview 已挂载时，它创建时就是把线上首页作为初始 URL 直接加载的；
    // 这里只清引导标志，绝不再 navigate 一次把已加载好的首页整页重载成空白。
    if cold_shell_plain_main_active()
        && COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
    {
        complete_cold_shell_boot(&format!("skip-renavigate-{reason}"));
        startup_trace("cold-boot-finish-skip-renavigate-main-attached");
        return;
    }
    if !COLD_EXTERNAL_BOOT_ACTIVE.swap(false, std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    let Some(home) = COLD_BOOT_HOME_URL.get().cloned() else {
        return;
    };
    let Ok(home_url) = tauri::Url::parse(&home) else {
        return;
    };
    startup_trace("cold-boot-home-navigate");
    log::info!("[cold-boot] 停靠页已开始加载({reason}) ⇒ 主窗从本地引导页转入线上首页 {home}");
    if let Some(win) = app.get_webview_window("main") {
        // 换页期间渲染端会短暂不存在：与其它主窗整页导航同一条闸门复位，避免这段窗口期
        // 抵达的深链/托盘动作直投到没有监听者的页面而蒸发。
        reset_deep_link_gate_for_navigation("main");
        reset_tray_gate_for_navigation("main");
        let _ = win.navigate(home_url);
    } else if cold_shell_plain_main_active() {
        // 两段式兜底:setup 正式挂载窗口期内不抢挂(否则与 setup 并发重复 add_child);
        // 正式挂载失败后由 12s 兜底定时器走到这里补挂。
        if COLD_SHELL_ATTACH_OWNED.load(std::sync::atomic::Ordering::SeqCst)
            || COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
        {
            startup_trace("cold-boot-finish-skip-main-attach");
        } else {
            match attach_cold_shell_main_webview(app) {
                Ok(()) => {
                    complete_cold_shell_boot(&format!("two-phase-fallback-{reason}"));
                    log::info!("[cold-boot] 两段式兜底补挂主窗子 webview 成功({reason})");
                }
                Err(e) => log::warn!("[cold-boot] 两段式兜底补挂主窗子 webview 失败: {e}"),
            }
        }
    }
}

/// 冷启动外链「两段式主窗」第一段:创建纯原生 Tauri Window(label=main,无 WebView2),
/// 同配置(无边框/透明系/背景色/尺寸)先归一窗口样式与可用区几何并亮窗,不等任何浏览器进程。
#[cfg(target_os = "windows")]
fn init_cold_shell_main_window(
    app: &mut tauri::App,
) -> Result<(), Box<dyn std::error::Error>> {
    if !cold_external_boot_active() && !normal_fast_plain_boot_active() {
        return Ok(());
    }
    let args: Vec<String> = std::env::args().collect();
    let prefs = load_desktop_prefs(app.handle());
    let argv_has_minimized = args.iter().any(|a| a == "--minimized");
    let hidden = should_start_hidden_for_launch(
        prefs.launch_minimized,
        argv_has_minimized,
        silent_launch_requested(),
    ) || prefs.home_wallpaper_mode;
    let Some(cfg) = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == "main")
        .cloned()
    else {
        return Ok(());
    };
    if hidden_broker_boot_active() {
        // 2026-12-30(隐藏常驻两位数量级优化):先只建一个隐藏的纯原生主窗(不创建主
        // WebView2、不拉线上首页),让停靠预暖位独占 WebView2 启动资源;外链点击到来时
        // 直接把预暖页摆进这张原生窗显形,主界面随后再挂。托盘/壁纸等其它隐藏启动不动。
        startup_trace("hidden-broker-plain-window-create-start");
        let mut plain_cfg = cfg.clone();
        plain_cfg.visible = false;
        let window =
            tauri::window::WindowBuilder::from_config(app.handle(), &plain_cfg)?.build()?;
        if let Ok(hwnd) = window.hwnd() {
            record_main_hwnd(hwnd);
        }
        borderless_main::strip_resize_frame_window(&window);
        fit_native_window_to_work_area(&window);
        STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
        COLD_SHELL_PLAIN_MAIN.store(true, std::sync::atomic::Ordering::SeqCst);
        // 纯原生轻壳没有网页绘制的窗控，外链页整窗显形时必须带原生最小化/关闭按钮，
        // 否则用户只能靠 Alt+F4 关窗。复用既有原生窗控单源（window_chrome）。
        window_chrome::enable_native_caption_buttons(&window);
        startup_trace("hidden-broker-plain-window-ready");
        log::info!(
            "[hidden-broker] 隐藏常驻两段式第一段就绪:纯原生 Window(无主 WebView2，保持隐藏)"
        );
        return Ok(());
    }
    if hidden {
        // 托盘/桌面壁纸冷启动本来就不显示窗口:不适用两段式,按原配置直接建标准
        // WebviewWindow,后续走 cold-boot.html 引导 + 异步 open_link,行为零变化。
        let w = tauri::WebviewWindowBuilder::from_config(app.handle(), &cfg)?.build()?;
        if let Ok(hwnd) = w.hwnd() {
            record_main_hwnd(hwnd);
        }
        startup_trace("cold-shell-fallback-normal-webview");
        return Ok(());
    }
    startup_trace("cold-shell-plain-window-create-start");
    let mut plain_cfg = cfg.clone();
    // 先隐藏建原生窗 → 去缩放边框 → 精确铺满可用区 → 再亮窗,首帧不出现尺寸/位置跳动。
    plain_cfg.visible = false;
    let window = tauri::window::WindowBuilder::from_config(app.handle(), &plain_cfg)?.build()?;
    if let Ok(hwnd) = window.hwnd() {
        record_main_hwnd(hwnd);
    }
    borderless_main::strip_resize_frame_window(&window);
    fit_native_window_to_work_area(&window);
    STARTUP_SETTLED.store(true, std::sync::atomic::Ordering::SeqCst);
    COLD_SHELL_PLAIN_MAIN.store(true, std::sync::atomic::Ordering::SeqCst);
    // 2027-01-02(1.51.9 关闭按钮冷启动即时可点):纯原生壳亮窗后立刻建原生三键，
    // 不能等 1~2 秒后主 WebView2 挂载完才建。旧路径在 setup 里用 get_webview_window("main")
    // 找 main，而两段式冷启动此时只有纯 Window，找不到就跳过；这段时间全窗被缓存预览
    // Static 盖住，用户点右上角关闭其实点在静态预览上 ⇒ 毫无反应。
    // 注意必须先 show 再 enable：建 overlay 时 owner 已可见就直接 ShowWindow(overlay)，
    // 若在 show 前 enable 会走 WM_SHOWWINDOW 里同步建+绘 overlay，实测把亮窗拖慢约 0.5s。
    let _ = window.show();
    let _ = window.set_focus();
    startup_trace("cold-shell-plain-window-shown");
    // 1.52.8(极致冷启动): 普通两段式主窗亮窗后立刻异步发起主界面子 WebView2 控制器创建，
    // 让 ~400~550ms 的浏览器/渲染器初始化与原生三键、首屏预览绘制重叠；后续 add_child
    // 认领同一 parent 下预启动的容器/环境/回调，直接等结果接管。
    if normal_fast_plain_boot_active() {
        #[cfg(target_os = "windows")]
        if let Some(hwnd) = main_window_hwnd() {
            let dir = std::env::var_os("LOCALAPPDATA").map(|local| {
                std::path::PathBuf::from(local).join(crate::app_identity::get())
            });
            let args = MAIN_PREWARM_ARGS.get().cloned();
            let ok = wry::prewarm_controller_for_child_window(hwnd.0 as isize, dir, args);
            startup_trace(if ok {
                "normal-fast-controller-prestart-ok"
            } else {
                "normal-fast-controller-prestart-fail"
            });
        }
    }
    startup_trace("cold-shell-caption-early-start");
    window_chrome::enable_native_caption_buttons(&window);
    startup_trace("cold-shell-caption-early-done");
    spawn_cold_close_emergency_watch();
    log::info!("[cold-boot] 两段式主窗第一段就绪:纯原生 Window 已亮窗(尚无 WebView2)，原生窗控已先行就绪");
    if normal_fast_plain_boot_active() {
        if let Some(home) = COLD_BOOT_HOME_URL.get() {
            if let Ok(home_url) = tauri::Url::parse(home) {
                if let Ok(sz) = window.inner_size() {
                    let scale = window.scale_factor().unwrap_or(1.0).max(0.5);
                    let rect = crate::embedded_browser_dock::DockRect {
                        x: 0.0,
                        y: 0.0,
                        width: sz.width as f64 / scale,
                        height: sz.height as f64 / scale,
                    };
                    crate::cold_preview::show_for_cold_tab(app.handle(), rect, &home_url);
                    startup_trace(if crate::cold_preview::show_overlay_active() {
                        "normal-fast-preview-shown"
                    } else {
                        "normal-fast-preview-absent"
                    });
                }
            }
        }
        match schedule_cold_shell_main_attach_deferred(app.handle(), 0) {
            Ok(()) => startup_trace("normal-fast-main-attach-scheduled"),
            Err(e) => log::warn!("[normal-fast] 主界面挂载排程失败: {e}"),
        }
    }
    Ok(())
}

/// 停靠页已显示冷启动整窗缓存预览之后、创建停靠宿位之前调用：把主界面子 WebView
/// 先行挂到纯原生主窗上并开始拉线上首页，让首页加载与停靠页创建重叠；预览已先出场，
/// 不再把首帧感知拖到主界面控制器建完。需在 COLD_SHELL_ATTACH_OWNED 置位期间调用。
#[cfg(target_os = "windows")]
pub(crate) fn cold_main_preattach_for_dock(app: &tauri::AppHandle) {
    if !cold_external_boot_active() || !cold_shell_plain_main_active() {
        return;
    }
    if COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst)
        || !COLD_SHELL_ATTACH_OWNED.load(std::sync::atomic::Ordering::SeqCst)
    {
        return;
    }
    // 2027-01-02(1.51.5 外链冷启动再压·停靠页优先):1.51.4 默认在这里先挂主界面，
    // 两套 WebView2 控制器（各约 400ms 主线程同步创建）串行排队，停靠外链页要等
    // 主界面挂完+宿位建完才真正开始导航，实测真实页面交接 4.5s。改为默认先建停靠页，
    // open_link 返回后立刻（0ms 延迟）再挂主界面：停靠页导航提前约 0.7s 起跑，同机
    // 对比真实页面交接从 ~4.5s 压到 ~2.4s；主界面仍以线上首页为初始 URL，只加载一次。
    // 需要回退旧顺序时显式设 IHUI_COLD_MAIN_FIRST=1。
    let main_first = std::env::var("IHUI_COLD_MAIN_FIRST")
        .map(|v| v == "1")
        .unwrap_or(false);
    if !main_first {
        return;
    }
    match attach_cold_shell_main_webview(app) {
        Ok(()) => {
            startup_trace("cold-shell-main-pre-attached");
            // 主界面已直接以线上首页为初始 URL 挂载，必须立刻结束引导页阶段；
            // 否则停靠页 Started 触发的 finish_cold_external_boot 会把同一首页再
            // navigate 一次（实测 1.51.3 首次加载 1.19s 完成后于 1.76s 二次整页重载，
            // 预览在 2.17s 撤走时主界面恰好又变空白，真实首页拖到 4.3~4.9s 才落屏）。
            complete_cold_shell_boot("main-pre-attach");
        }
        Err(e) => log::warn!("[cold-boot] 主界面先行挂载失败，回落停靠页后挂: {e}"),
    }
}

/// 冷启动外链「两段式主窗」第二段:把 label 同为 main 的子 webview 挂到已亮的主窗里。
/// 挂上后 `app.get_webview_window("main")` 与标准配置创建的主窗语义一致(同 label、同
/// Tauri 事件/IPC 路由),现有全仓主窗 API 零改动;初始 URL 直接取配置里的线上首页。
#[cfg(target_os = "windows")]
fn attach_cold_shell_main_webview(
    app: &tauri::AppHandle,
) -> Result<(), String> {
    if COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst) {
        startup_trace("cold-shell-main-webview-already-attached");
        return Ok(());
    }
    let Some(home) = COLD_BOOT_HOME_URL.get().cloned() else {
        return Err("冷启动首页地址缺失".into());
    };
    let mut home_url = tauri::Url::parse(&home).map_err(|e| format!("首页地址解析失败: {e}"))?;
    let mut fast_home_direct = false;
    if crate::embedded_browser_dock::cold_external_fast_direct_used()
        || cold_external_fast_direct_hint()
        || fast_direct_home_ready()
    {
        if let Some(fast) = crate::embedded_browser_dock::fast_direct_rewrite_candidate(&home_url) {
            log::info!("[cold-boot] 直连入口可达 ⇒ 主界面首页同走直连: {fast}");
            home_url = fast;
            fast_home_direct = true;
        }
    }
    // 冷启动延后挂载路径同样要在首页开始加载前复位深链/托盘闸门（与 finish 路径一致），
    // 否则引导阶段的「渲染端未就绪」窗口期会把真实 deep-link/托盘动作误当无人接收。
    reset_deep_link_gate_for_navigation("main");
    reset_tray_gate_for_navigation("main");
    let home_url_for_prefetch = home_url.as_str().to_string();
    let mut cfg = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == "main")
        .cloned()
        .ok_or_else(|| "main 窗口配置缺失".to_string())?;
    cfg.url = tauri::WebviewUrl::External(home_url);
    if fast_home_direct {
        // 新版桌面壳直连标记：与 web 根布局的 direct-route-boot 脚本同一判据，缺此标记
        // 新壳会把 fast 页面当成旧壳强制跳回慢 www，直连首页就白改了。
        let base_ua = cfg.user_agent.clone().unwrap_or_else(|| {
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string()
        });
        if !base_ua.contains("IHUI-DESKTOP-DIRECT") {
            cfg.user_agent = Some(format!("{base_ua} IHUI-DESKTOP-DIRECT"));
        }
    }
    let window = app
        .get_window("main")
        .ok_or_else(|| "纯原生主窗不存在".to_string())?;
    let size = window
        .inner_size()
        .map_err(|e| format!("取主窗客户区失败: {e}"))?;
    startup_trace("cold-shell-main-webview-attach-start");
    #[cfg(target_os = "windows")]
    crate::embedded_browser_dock::start_host_zorder_guard(app);
    // 2027-01-01(冷启动挂载提速):主窗子 webview 挂载时若带焦点创建，wry 会在 add_child
    // 同步链路里调用 MoveFocus，高负载实测阻塞 ~520ms(占主界面挂载总时长近一半)。
    // 先不带焦点挂载，挂载完成并抬起停靠宿位后，再把聚焦投递到主线程事件队列异步执行，
    // 键盘焦点仍会很快落到主界面，但不再拖住首屏交接。
    let builder = tauri::webview::WebviewBuilder::from_config(&cfg).focused(false);
    // 主界面首页同样走 wry 首文档/关键子资源内存预取：必须在 wry init 前把提示登记到主线程。
    #[cfg(target_os = "windows")]
    if let Some(wait) = crate::cold_prefetch::take_home_wry_hint(&home_url_for_prefetch) {
        wry::set_resource_prefetch_hint(home_url_for_prefetch.clone(), wait);
        startup_trace("home-prefetch-hint-attached");
    }
    let webview = match window.add_child(
        builder,
        tauri::LogicalPosition::<f64>::new(0.0, 0.0),
        size,
    ) {
        Ok(wv) => wv,
        Err(e) => {
            #[cfg(target_os = "windows")]
            crate::embedded_browser_dock::stop_host_zorder_guard();
            return Err(format!("挂载主窗子 webview 失败: {e}"));
        }
    };
    COLD_SHELL_MAIN_ATTACHED.store(true, std::sync::atomic::Ordering::SeqCst);
    startup_trace("main-attach-addchild-returned");
    // 聚焦异步排队到主线程事件循环：不阻塞本次挂载返回与随后的预览撤收/宿位抬升。
    let _ = webview.set_focus();
    startup_trace("main-attach-focus-done");
    let _ = webview.set_position(tauri::PhysicalPosition::new(0i32, 0i32));
    let _ = webview.set_size(tauri::PhysicalSize::new(size.width, size.height));
    startup_trace("main-attach-bounds-done");
    startup_trace("cold-shell-main-webview-attach-done");
    // 停靠宿位先建、主窗子 webview 后挂：新挂的 main 子 webview 会按默认 Z 序压在
    // 停靠宿位之上（实测 2s 截图整窗只剩首页深色底，探针页被盖住），这里立刻把所有
    // 已信任落位的停靠宿位重新抬到最上层，保证外链页在首页水合前也持续可见。
    #[cfg(target_os = "windows")]
    crate::embedded_browser_dock::raise_hosts_after_main_attach(app);
    #[cfg(target_os = "windows")]
    crate::embedded_browser_dock::stop_host_zorder_guard();
    startup_trace("cold-shell-raise-dock-hosts");
    // 2027-01-01(外链冷启动并行接管):主界面子 webview 已提前/并行挂载完成且目标页也
    // Finished 时，宿位已抬回最上层，立刻撤掉缓存预览让真实页面接棒；若目标页尚在加载，
    // 则留给 dock 的 Finished 回调收预览（双方都就绪才撤，绝不在加载中露白）。
    // 撤预览改为三方就绪：主界面已挂载(本处) ∧ 外链 Finished ∧ 主界面首页 Finished；
    // 不再在主界面首页还没落屏时就掀开预览露出空白左栏。
    crate::cold_preview::on_main_attached();
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_title(localized_app_name());
        // 1.51.6：冷启动外链两段式路径已在停靠页建控制器等待期内顺带把原生窗控装好
        // （见 embedded_browser_dock.rs 的 cold-caption-overlap-schedule）；这里已激活就
        // 不再重复建第二层 overlay，也不再把 90ms 压在首页导航的关键路径上。
        if window_chrome::native_controls_active("main") {
            startup_trace("cold-shell-caption-already-active");
        } else {
            startup_trace("cold-shell-caption-start");
            window_chrome::enable_native_caption_buttons(&w);
            startup_trace("cold-shell-caption-done");
        }
    }
    // 缓存首屏预览的撤收已在上方抬回停靠宿位后按双方就绪状态排程，这里不再重复计时。
    log::info!(
        "[cold-boot] 两段式主窗第二段就绪:子 webview main 已挂载并直接加载线上首页,客户区 {}x{}",
        size.width,
        size.height
    );
    Ok(())
}

/// 两段式主窗的子 webview 不会像 WebviewWindow 那样由运行时自动跟窗缩放;主窗 Resized/
/// 跨 DPI 时在窗口事件里同步一次物理边界(0,0,inner_size),始终铺满主窗客户区。
#[cfg(target_os = "windows")]
fn sync_cold_shell_main_child_bounds(window: &tauri::Window) {
    if !cold_shell_plain_main_active() {
        return;
    }
    let Ok(size) = window.inner_size() else {
        return;
    };
    if let Some(wv) = window.app_handle().get_webview("main") {
        let _ = wv.set_position(tauri::PhysicalPosition::new(0i32, 0i32));
        let _ = wv.set_size(tauri::PhysicalSize::new(size.width, size.height));
    }
}

/// 两段式主窗的子 webview 已把线上首页作为初始 URL 直接加载:只清引导阶段标志,
/// 不再二次 navigate(避免首页多刷一次)。
pub(crate) fn complete_cold_shell_boot(reason: &str) {
    if COLD_EXTERNAL_BOOT_ACTIVE.swap(false, std::sync::atomic::Ordering::SeqCst) {
        startup_trace("cold-shell-home-loading");
        log::info!("[cold-boot] 两段式主窗子 webview 已直接加载线上首页({reason})");
    }
}

/// 冷启动引导页兜底：外链迟迟没有进入 Started（创建失败/异常 URL）时也要把主窗交还
/// 线上首页，绝不让应用停在引导页。12000ms 覆盖冷启主线程繁忙时 add_child/place_host
/// 被拖到 6~8s 的情况（旧 4500ms 实测早于停靠页 Started 就抢跑）。
pub(crate) fn arm_cold_external_boot_fallback(app: &tauri::AppHandle) {
    if !cold_external_boot_active() {
        return;
    }
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(12000));
        finish_cold_external_boot(&handle, "fallback-timeout");
    });
}

/// 统一外链投递入口：启动就绪前只入队，就绪后再真正打开标签。
pub(crate) fn open_external_url_when_ready(app: &tauri::AppHandle, url: String) {
    startup_trace("external-url-enter");
    if !EXTERNAL_URL_READY.load(std::sync::atomic::Ordering::SeqCst) {
        match PENDING_EXTERNAL_URLS.lock() {
            Ok(mut queue) => queue.push(url),
            Err(poisoned) => poisoned.into_inner().push(url),
        }
        log::info!("[default-browser] 启动尚未完成，外链先入队等待 setup 完成");
        return;
    }
    let handle = app.clone();
    // 三十压：open_link 主体是同步阻塞实现（可能等待建标签闸门/WebView2 建控制器），
    // 旧实现用 tauri::async_runtime::spawn 直接跑在 tokio 工作线程上。连续外链时多个
    // 等待任务占死 tokio 工作线程，会把后台预暖补位也饿死几十秒（实测第 9 条外链起
    // 连续 10 秒超时）。改到独立 OS 线程，tokio 运行时始终留给预暖/回调等异步任务。
    let spawn_res = std::thread::Builder::new()
        .name("ihui-open-link-ext".to_string())
        .spawn(move || {
            // 先挂引导页兜底：即便外链解析/创建失败，也保证主窗最终回到线上首页。
            // 隐藏 broker 常态保持轻壳,不排 12s 兜底(否则会把主界面挂载拖进点击长尾)。
            if !hidden_broker_boot_active() {
                arm_cold_external_boot_fallback(&handle);
            }
            if let Err(e) =
                crate::embedded_browser_dock::open_link_blocking(&handle, url)
            {
                log::warn!("[default-browser] 打开链接失败: {e}");
                finish_cold_external_boot(&handle, "open-link-failed");
            } else {
                // 停靠标签与宿位已建好并已提交导航：主窗从本地引导页切回线上首页。
                // 不依赖 on_page_load Started 回调的到达时机（实测冷启主线程繁忙时它会晚到）。
                finish_cold_external_boot(&handle, "open-link-ready");
            }
        });
    if let Err(e) = spawn_res {
        log::warn!("[default-browser] 外链线程启动失败: {e}");
        finish_cold_external_boot(app, "open-link-thread-failed");
    }
}

/// setup 收尾：放开外链入口并排出启动期间收到的 URL。
fn mark_external_urls_ready_and_drain(app: &tauri::AppHandle) {
    crate::embedded_browser_dock::warm_external_url_intake(app);
    EXTERNAL_URL_READY.store(true, std::sync::atomic::Ordering::SeqCst);
    let pending = match PENDING_EXTERNAL_URLS.lock() {
        Ok(mut queue) => std::mem::take(&mut *queue),
        Err(poisoned) => std::mem::take(&mut *poisoned.into_inner()),
    };
    for url in pending {
        open_external_url_when_ready(app, url);
    }
}

/// 取闸门。投递路径上不得因锁中毒而 panic —— 那会把"这一次抵达"变成真的丢掉,
/// 正是本机制要修的那一型;中毒后继续用同一份内容,并把中毒本身喊出来。
fn deep_link_gate() -> std::sync::MutexGuard<'static, DeepLinkGateState> {
    match DEEP_LINK_GATE.lock() {
        Ok(guard) => guard,
        Err(poisoned) => {
            log::warn!("[deep-link] 闸门锁中毒(前一持有者 panic),仍取回其内容继续投递");
            poisoned.into_inner()
        }
    }
}

/// 2026-12-15:从 argv 里识别「资源管理器双击 / 打开方式」传进来的文件路径。
///
/// Launcher 会把非调试参数原样透传给 ihui-app,所以这里拿到的是裸路径。
/// 只认**真实存在的文件**:URL 与 `ihui://` 深链各有自己的分支,不能被这里吞掉,
/// 旗标(`-` 开头)也不是文件。识别不到就返回 None,让调用方走原逻辑。
pub(crate) fn file_open_arg(args: &[String]) -> Option<String> {
    // argv[0] 是程序自身路径(冷启动 std::env::args() 与 single-instance 透传都带),
    // 它 is_file() 同样为真 —— 不排除就会把 exe 自己当文件去"预览"(实测踩过)。
    // 2026-12-29(外链秒开二十八压):current_exe() 是系统调用，旧实现每次回调一开始就调，
    // 纯网址唤起也白付一次；改成只有真遇到磁盘上存在的候选文件时才懒查。
    let mut self_exe: Option<std::path::PathBuf> = None;
    args.iter().find_map(|raw| {
        let t = raw.trim();
        if t.is_empty()
            || t.starts_with('-')
            || t.starts_with("ihui://")
            || t.starts_with("http://")
            || t.starts_with("https://")
        {
            return None;
        }
        let p = std::path::Path::new(t);
        if !p.is_file() {
            return None;
        }
        let exe = self_exe.get_or_insert_with(|| std::env::current_exe().unwrap_or_default());
        if p == exe.as_path() {
            return None;
        }
        // 文件关联只送内容文件;可执行体不接,免得被当成"打开方式"的跳板。
        if t.to_ascii_lowercase().ends_with(".exe") {
            return None;
        }
        Some(t.to_string())
    })
}

/// query 里的路径编码:只留 alnum 与 `-_.~`,其余(空格/中文/冒号/反斜杠)一律百分号编码。
/// 保留反斜杠会在 `?path=C:\a\b.md` 里和转义符打架,一律编码更稳。
fn percent_encode_component(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.as_bytes() {
        let b = *byte;
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

/// 2026-12-23:系统文件关联唤起时登记的「本次被用户打开」白名单。
///
/// 主窗口是远程站点(https://www.aizhs.top),远程页面不能直接读任意本地路径。
/// 只有用户从资源管理器双击 / 打开方式交给桌面壳的真实文件才登记进来,前端只拿到
/// 这份白名单内路径的读取能力(命令 `read_opened_local_file` canonicalize 后逐项比对),
/// 绝不把任意绝对路径读取面暴露给远程页。
static OPENED_LOCAL_FILES: std::sync::OnceLock<std::sync::Mutex<Vec<std::path::PathBuf>>> =
    std::sync::OnceLock::new();

fn opened_local_files() -> &'static std::sync::Mutex<Vec<std::path::PathBuf>> {
    OPENED_LOCAL_FILES.get_or_init(|| std::sync::Mutex::new(Vec::new()))
}

fn allow_opened_local_file(file: &str) {
    let Ok(path) = std::fs::canonicalize(file) else {
        return;
    };
    let mut guard = opened_local_files()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    guard.retain(|existing| existing != &path);
    guard.push(path);
    if guard.len() > 8 {
        let drop_count = guard.len() - 8;
        guard.drain(0..drop_count);
    }
}

fn is_opened_local_file_allowed(path: &std::path::Path) -> bool {
    let guard = opened_local_files()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    guard.iter().any(|existing| existing == path)
}

/// 读取本次由系统文件关联唤起、且已被桌面壳登记白名单的本地文件。
///
/// 返回结构与 `read_binary_file` 相同(base64 + MIME + size),供前端统一办公系统
/// 的 `FileViewerDialog` 以 Blob 打开;不是任意路径读取通道。
#[tauri::command]
async fn read_opened_local_file(path: String) -> Result<ReadBinaryResult, IpcError> {
    tauri::async_runtime::spawn_blocking(move || {
        let requested = std::fs::canonicalize(&path)
            .map_err(|e| IpcError::from_io("canonicalize", std::path::Path::new(&path), e))?;
        if !is_opened_local_file_allowed(&requested) {
            return Err(IpcError::permission("未授权的本地文件路径".to_string()));
        }
        let metadata = std::fs::metadata(&requested)
            .map_err(|e| IpcError::from_io("metadata", &requested, e))?;
        let size = metadata.len();
        if size > MAX_BINARY_FILE_SIZE {
            return Err(IpcError::permission(format!(
                "文件超过本地预览上限（{}MB）",
                MAX_BINARY_FILE_SIZE / 1024 / 1024
            )));
        }
        let bytes =
            std::fs::read(&requested).map_err(|e| IpcError::from_io("read", &requested, e))?;
        let base64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
        let mime = mime_from_extension(&requested.to_string_lossy());
        Ok(ReadBinaryResult { base64, size, mime })
    })
    .await
    .map_err(|e| IpcError::internal(format!("read_opened_local_file 阻塞任务失败: {}", e)))?
}

/// 回收老版本误注册的不可预览文件关联(与 windows/hooks.nsi 的 PURGE 宏同责)。
///
/// 为什么程序里也要做一遍:安装脚本只增不删,老机器上的残留会一直留着;
/// 而且应用内自动更新只替换程序文件、不重跑安装向导,必须由新版本启动时主动回收。
/// - 1.33.1 首版误注册的压缩包(7z/rar 仍无解压能力;zip/tar/gz/tgz 现已支持,回收旧 ProgId 后由下方重新登记)。
/// - 1.38.6 及之前误注册的 AVI/MKV:浏览器内核无法解码这两种容器。
/// 每次启动幂等清一次:值不在就立刻返回,零开销;装新包时 Explorer 若仍缓存旧候选,
/// 一次重启进程即自愈。
#[cfg(windows)]
fn purge_legacy_file_associations() {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE};
    use winreg::RegKey;
    const ARCHIVE_EXTS: [&str; 6] = [".zip", ".7z", ".rar", ".tar", ".gz", ".tgz"];
    const UNSUPPORTED_VIDEO_EXTS: [&str; 2] = [".avi", ".mkv"];
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let flags = KEY_SET_VALUE | KEY_READ;
    let mut cleared: Vec<&str> = Vec::new();
    for ext in ARCHIVE_EXTS {
        if let Ok(k) = hkcu.open_subkey_with_flags(format!("Software\\Classes\\{ext}\\OpenWithProgids"), flags) {
            if k.delete_value("IHUI.Archive").is_ok() {
                cleared.push(ext);
            }
        }
        // 只清旧 IHUI.Archive 候选值;zip/tar/gz/tgz 已由 DOCUMENT_EXTS 重新登记为 IHUI.Document,
        // 不再删除 SupportedTypes / Capabilities,否则启动中途崩溃会把这 4 项新关联一起带丢。
    }
    // 压缩包 ProgId 本体一并收掉(扩展名都不注册了,留着这条只是死候选)。
    let _ = hkcu.delete_subkey_all("Software\\Classes\\IHUI.Archive");
    for ext in UNSUPPORTED_VIDEO_EXTS {
        if let Ok(k) = hkcu.open_subkey_with_flags(format!("Software\\Classes\\{ext}\\OpenWithProgids"), flags) {
            if k.delete_value("IHUI.Media").is_ok() {
                cleared.push(ext);
            }
        }
        if let Ok(k) = hkcu.open_subkey_with_flags("Software\\Classes\\Applications\\智汇AI.exe\\SupportedTypes", flags) {
            let _ = k.delete_value(ext);
        }
    }
    if !cleared.is_empty() {
        log::info!("[assoc] 已回收不可预览文件关联残留: {cleared:?}");
    }
}

/// 桌面端启动时幂等补写「打开方式」候选(运行时自愈,与 windows/hooks.nsi 同责)。
///
/// 为什么运行时也要写:
///  - 应用内更新只换 versions\<ver>\ihui-app.exe,不重跑安装向导 ⇒ 安装器后来新增/修正的
///    扩展名到不了老机器(用户右键「打开方式」里看不到智汇AI、代码/文本文件没有候选);
///  - 安装器此前只登记 30 个文档/媒体扩展名,缺 .js/.css/.ts/.tsx/... 等前端可预览的
///    代码文本档,也没写 RegisteredApplications/Capabilities(设置 → 默认应用里看不到);
///  - 只写 HKCU、只指向根目录 Launcher(versions\<ver>\ihui-app.exe 随升级消失)、
///    只进候选不改默认值(不写 .<ext> 的 (default),不碰 UserChoice)。
/// 拿不到安装根(开发态 target\debug 等)时直接跳过,不写坏注册表。
#[cfg(windows)]
fn ensure_file_associations_registered() {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    // 与 apps/web/src/lib/file-preview-kind.ts(TEXT/OFFICE/3D/FONT/ARCHIVE/EPUB/EMAIL/表格/pdf/AI)同集,共 700 项:
    const DOCUMENT_EXTS: &[&str] = &[
        ".3ds", ".3mf", ".aab", ".aar", ".abnf", ".ac", ".adb", ".adoc", ".ads", ".afm", ".agda",
        ".ahk", ".ai", ".als", ".am", ".amf", ".apk", ".apkbuild", ".apks", ".apl", ".applescript",
        ".ar", ".asciidoc", ".ascx", ".asd", ".ashx", ".asm", ".asmx", ".asp", ".aspx", ".ass",
        ".astro", ".asx", ".atom", ".au3", ".authors", ".avdl", ".avsc", ".awk", ".axaml", ".azw",
        ".azw3", ".babelrc", ".bash", ".bash_profile", ".bashrc", ".bat", ".bazel", ".bazelrc",
        ".bazelversion", ".bbx", ".bdf", ".bib", ".bicep", ".bnf", ".bpmn", ".bqn",
        ".browserslistrc", ".bst", ".buck", ".bzl", ".c", ".cab", ".cabal", ".cairo", ".capnp",
        ".cbl", ".cbr", ".cbx", ".cbz", ".cfc", ".cfg", ".cfignore", ".cfm", ".cginc", ".ch",
        ".changelog", ".chs", ".circom", ".cjs", ".cl", ".clc", ".clj", ".cljs", ".clo", ".cls",
        ".clw", ".cmake", ".cmd", ".cnc", ".cob", ".cobol", ".coffee", ".commitlintrc", ".conf",
        ".cpio", ".cpp", ".cql", ".cr", ".crt", ".crx", ".cs", ".csh", ".cshtml", ".csproj",
        ".csr", ".css", ".csv", ".csx", ".cts", ".cu", ".cue", ".cuh", ".cup", ".curlrc",
        ".cypher", ".d", ".d2", ".dae", ".dart", ".ddl", ".deb", ".desktop", ".dfm", ".dfxp",
        ".di", ".diff", ".dio", ".djot", ".dml", ".doc", ".dockerfile", ".dockerignore", ".docm",
        ".docx", ".dot", ".dotm", ".dotx", ".dpr", ".drawio", ".dtd", ".dtx", ".dyalog", ".ear",
        ".ebnf", ".ebuild", ".editorconfig", ".eex", ".egg", ".ejs", ".el", ".elm", ".eml",
        ".emlx", ".entitlements", ".env", ".envrc", ".eps", ".epub", ".erb", ".erl",
        ".eslintignore", ".eslintrc", ".ex", ".excalidraw", ".exs", ".f", ".f03", ".f08", ".f77",
        ".f90", ".f95", ".fb2", ".fbs", ".fbx", ".fbz", ".fish", ".for", ".fpc", ".frag", ".fs",
        ".fsi", ".fsproj", ".fsscript", ".fsx", ".ftl", ".fun", ".fx", ".fxh", ".fxml", ".g4",
        ".gcloudignore", ".gco", ".gcode", ".gemfile", ".gemspec", ".genie", ".geojson",
        ".geojsonseq", ".gitattributes", ".gitconfig", ".gitignore", ".gitkeep", ".gitmodules",
        ".gjs", ".glb", ".glsl", ".gltf", ".gn", ".gni", ".go", ".gohtml", ".gotmpl", ".gpx",
        ".gql", ".gqls", ".gradle", ".graphql", ".graphqls", ".groovy", ".gs", ".gsp", ".gv",
        ".gz", ".h", ".haml", ".handlebars", ".har", ".hbs", ".hcl", ".heex", ".helmignore",
        ".hip", ".hlsl", ".hpp", ".hrl", ".hs", ".htaccess", ".htm", ".html", ".htpasswd", ".http",
        ".huskyrc", ".hwpx", ".ibase", ".ical", ".ics", ".idr", ".idx", ".il", ".inc", ".inf", ".ini",
        ".ino", ".inputrc", ".ins", ".ipa", ".ipynb", ".iso", ".ispc", ".iss", ".j2", ".jade",
        ".jar", ".java", ".jenkinsfile", ".jflex", ".jinja", ".jinja2", ".jj", ".jl", ".js",
        ".json", ".json5", ".jsonc", ".jsonl", ".jsonld", ".jsonnet", ".jsp", ".jspx", ".jsx",
        ".just", ".keep", ".key", ".kml", ".kmz", ".kra", ".ksh", ".kt", ".kts", ".latte", ".lbx",
        ".ldif", ".lean", ".leex", ".less", ".lex", ".lfm", ".lhs", ".libsonnet", ".licence",
        ".license", ".lintstagedrc", ".liquid", ".lisp", ".ll", ".lock", ".log", ".lpi", ".lpk",
        ".lpr", ".lps", ".lrc", ".lsp", ".ltx", ".lua", ".m", ".m3u", ".m3u8", ".m4", ".mak",
        ".makefile", ".man", ".map", ".markdown", ".mbox", ".md", ".mdown", ".mdx", ".mediawiki",
        ".mermaid", ".metal", ".mht", ".mhtml", ".mjs", ".mk", ".mkd", ".ml", ".mli", ".mlir",
        ".mll", ".mly", ".mm", ".mmd", ".mobi", ".mount", ".move", ".msg", ".mts", ".mustache",
        ".n3", ".nb", ".ndjson", ".neon", ".nfo", ".ngc", ".nim", ".ninja", ".nix", ".njk",
        ".node-version", ".nomnoml", ".notice", ".npmignore", ".npmrc", ".nq", ".nsh", ".nsi",
        ".numbers", ".nupkg", ".nuspec", ".nvmrc", ".obj", ".oct", ".odf", ".odg", ".odp", ".ods",
        ".odt", ".ofd", ".ofx", ".opml", ".ora", ".org", ".otf", ".owl", ".oxps", ".pages", ".pas",
        ".patch", ".pbxproj", ".pc", ".pde", ".pdf", ".peg", ".pegjs", ".pem", ".pfa", ".php",
        ".php3", ".php4", ".php5", ".php7", ".php8", ".phtml", ".pikchr", ".pkb", ".pkgbuild",
        ".pks", ".pl", ".plantuml", ".plist", ".pls", ".plsql", ".ply", ".pm", ".pod", ".pod6",
        ".podspec", ".pot", ".potm", ".potx", ".pps", ".ppsm", ".ppsx", ".ppt", ".pptm", ".pptx",
        ".prettierignore", ".prettierrc", ".prg", ".pri", ".prisma", ".prj", ".pro", ".procfile",
        ".properties", ".props", ".proto", ".ps", ".ps1", ".psd1", ".psm1", ".psql", ".pu", ".pug",
        ".puml", ".purs", ".pwn", ".py", ".pyproj", ".python-version", ".qfx", ".qif", ".qmd",
        ".qml", ".qpj", ".qrc", ".qss", ".r", ".rakefile", ".ram", ".rar", ".razor", ".rb", ".rc",
        ".rdf", ".rdoc", ".readme", ".reg", ".rego", ".rest", ".resx", ".rkt", ".rmd", ".roff",
        ".rq", ".rs", ".rss", ".rst", ".rtf", ".ruby-version", ".rules", ".s", ".sami", ".sass",
        ".sbt", ".sbv", ".scala", ".scc", ".sce", ".sci", ".scm", ".screenrc", ".scss", ".sed",
        ".service", ".sh", ".shtml", ".sig", ".sketch", ".slim", ".sln", ".slnx", ".slugignore", ".smi",
        ".smil", ".sml", ".smt2", ".socket", ".sol", ".soy", ".sparql", ".spec", ".sql", ".srt",
        ".ss", ".ssa", ".stl", ".storyboard", ".sty", ".styl", ".stylelintignore", ".stylelintrc",
        ".sub", ".sv", ".svelte", ".svh", ".swift", ".sxc", ".sxi", ".sxw", ".tag", ".tap", ".tar",
        ".targets", ".tcl", ".td", ".templ", ".tex", ".text", ".textile", ".tf", ".tfvars", ".tgz",
        ".thrift", ".thy", ".timer", ".tla", ".tld", ".toml", ".tool-versions", ".topojson", ".torrent",
        ".trig", ".troff", ".ts", ".tsbuildinfo", ".tsv", ".tsx", ".ttf", ".ttl", ".ttml", ".twig",
        ".txt", ".typ", ".ui", ".uml", ".url", ".usdz", ".usf", ".ush", ".v", ".vagrantfile",
        ".vala", ".vapi", ".vb", ".vbe", ".vbhtml", ".vbproj", ".vbs", ".vcf", ".vcs", ".vcxproj",
        ".vercelignore", ".vert", ".vhd", ".vhdl", ".vim", ".vimrc", ".volt", ".vrm", ".vrml",
        ".vscodeignore", ".vsdm", ".vsdx", ".vsix", ".vssm", ".vssx", ".vstm", ".vstx", ".vtt",
        ".vue", ".vy", ".war", ".warc", ".wast", ".wat", ".webloc", ".webmanifest", ".wgetrc",
        ".wgsl", ".whl", ".wiki", ".wit", ".wkt", ".wl", ".wls", ".woff", ".woff2", ".wpl", ".wrl",
        ".wsd", ".wsdl", ".wsf", ".wxs", ".xaml", ".xapk", ".xbm", ".xcconfig", ".xht", ".xhtml", ".xib", ".xls", ".xlsb",
        ".xlsm", ".xlsx", ".xlt", ".xltm", ".xltx", ".xml", ".xpi", ".xpm", ".xps", ".xq",
        ".xquery", ".xsd", ".xsl", ".xslt", ".xspf", ".y", ".yacc", ".yaml", ".yarnrc", ".yml",
        ".zig", ".zip", ".zprofile", ".zsh", ".zshrc",
        ".7z", ".amr", ".ape", ".avro", ".bz2", ".chm", ".db", ".dff", ".dsf", ".djv", ".djvu", ".dmg", ".eot", ".exr", ".gsm", ".hwp", ".hwt", ".j2k", ".jp2", ".jpf", ".jpm", ".jpx", ".jxl", ".kar", ".mid", ".midi", ".mka", ".mpc", ".orc", ".otc", ".parquet", ".qoa", ".rmi", ".rpm", ".sqlite", ".sqlite3", ".tbz", ".tbz2", ".tta", ".ttc", ".txz", ".tzst", ".wma", ".wpd", ".wv", ".xz", ".zst",
    ];
    // 与 file-preview-kind.ts 的 IMAGE_EXTS / VIDEO_EXTS / AUDIO_EXTS 同集,共 95 项:
    const MEDIA_EXTS: &[&str] = &[
        ".3fr", ".aac", ".aif", ".aifc", ".aiff", ".apng", ".arw", ".au", ".avif", ".bmp", ".caf",
        ".cap", ".cr2", ".cr3", ".crw", ".cur", ".dcr", ".dcs", ".dds", ".dib", ".dng", ".drf",
        ".eip", ".erf", ".fff", ".fit", ".fits", ".flac", ".fts", ".gif", ".gpr", ".hdr", ".heic",
        ".heif", ".ico", ".iiq", ".jfif", ".jpeg", ".jpg", ".k25", ".kdc", ".m4a", ".m4b", ".m4v",
        ".mdc", ".mef", ".mfw", ".mos", ".mov", ".mp3", ".mp4", ".mrw", ".nef", ".nrw", ".oga",
        ".ogg", ".opus", ".orf", ".pam", ".pbm", ".pcx", ".pef", ".pgm", ".pjp", ".pjpeg", ".png",
        ".pnm", ".ppm", ".psb", ".psd", ".pxn", ".qoi", ".raf", ".ras", ".raw", ".rdc", ".rgb",
        ".rw2", ".rwl", ".sgi", ".snd", ".sr2", ".srf", ".srw", ".svg", ".svgz", ".tga", ".tif",
        ".tiff", ".wav", ".wbmp", ".weba", ".webm", ".webp", ".x3f",
    ];

    let Some(root) = crate::update_v2::install_root() else {
        return;
    };
    let launcher = root.join("智汇AI.exe");
    if !launcher.is_file() {
        return;
    }
    // 临时目录/开发壳可能只有 智汇AI.exe 而没有逐格式图标资源；此时绝不能把全量
    // IHUI.File.<ext> 的 DefaultIcon 覆盖成通用 exe 图标、也不该把用户「打开方式」
    // 指向临时目录。正式安装包会在安装根放好 file-icons（hooks.nsi POSTINSTALL 复制）。
    let file_icons = root.join("file-icons");
    if !file_icons.join(".docx.ico").is_file() {
        log::info!("[assoc] 安装根缺少逐格式图标资源，跳过打开方式登记: {}", root.display());
        return;
    }
    let launcher_s = launcher.to_string_lossy().to_string();
    let command = format!("\"{launcher_s}\" \"%1\"");
    let icon = format!("{launcher_s},0");

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);

    // 兼容旧版「打开方式」把 UserChoice 写成共享 Applications\智汇AI.exe 的机器：
    // 该 ProgID 所有格式共用一个 DefaultIcon。若当前只剩一个受支持扩展名还停在它上面，
    // 就借用该扩展名的逐格式图标；多个扩展名无法共用不同图标，保留 exe 图标并留日志。
    let legacy_app_prog = "Applications\\智汇AI.exe";
    let mut legacy_app_exts: Vec<&str> = Vec::new();
    for exts in [DOCUMENT_EXTS, MEDIA_EXTS] {
        for ext in exts.iter().copied() {
            let legacy = hkcu
                .open_subkey(format!(
                    "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\{ext}\\UserChoice"
                ))
                .and_then(|k| k.get_value::<String, _>("ProgId"))
                .map(|prog| prog.eq_ignore_ascii_case(legacy_app_prog))
                .unwrap_or(false);
            if legacy {
                legacy_app_exts.push(ext);
            }
        }
    }
    let app_default_icon = match legacy_app_exts.as_slice() {
        [ext] => {
            let ext_icon = file_icons.join(format!("{ext}.ico"));
            if ext_icon.is_file() {
                format!("{},0", ext_icon.to_string_lossy())
            } else {
                icon.clone()
            }
        }
        _ => {
            if legacy_app_exts.len() > 1 {
                log::warn!(
                    "[assoc] {} 个格式仍停在共享 Applications\\智汇AI.exe，无法逐格式区分图标: {:?}",
                    legacy_app_exts.len(),
                    legacy_app_exts
                );
            }
            icon.clone()
        }
    };

    // 平面清单:顺序写、逐条幂等,写失败不 panic(下次启动重试)。
    let mut writes: Vec<(String, String, String)> = Vec::new();
    let app_key = "Software\\Classes\\Applications\\智汇AI.exe";
    writes.push((app_key.to_string(), "".to_string(), "智汇AI".to_string()));
    writes.push((app_key.to_string(), "FriendlyAppName".to_string(), "智汇AI".to_string()));
    writes.push((format!("{app_key}\\DefaultIcon"), "".to_string(), app_default_icon));
    writes.push((format!("{app_key}\\shell\\open\\command"), "".to_string(), command.clone()));
    // 逐扩展名独立 ProgID + 右下角扩展名角标图标：Windows「打开方式」与默认应用列表按 ProgID 的
    // DefaultIcon 显示格式图标；之前 700+ 扩展名共用两个 ProgID 和 exe 图标，选完默认应用后全是同一个图标。
    for exts in [DOCUMENT_EXTS, MEDIA_EXTS] {
        for ext in exts.iter().copied() {
            let prog = format!("IHUI.File{ext}");
            let label = format!("智汇AI {ext} 文件");
            let ext_icon = file_icons.join(format!("{ext}.ico"));
            let has_ext_icon = ext_icon.is_file();
            let format_icon = if has_ext_icon {
                format!("{},0", ext_icon.to_string_lossy())
            } else {
                icon.clone()
            };
            writes.push((format!("Software\\Classes\\{prog}"), "".to_string(), label.clone()));
            writes.push((format!("Software\\Classes\\{prog}"), "FriendlyTypeName".to_string(), label));
            writes.push((format!("Software\\Classes\\{prog}\\DefaultIcon"), "".to_string(), format_icon.clone()));
            if has_ext_icon {
                // 扩展名自身的 DefaultIcon 兜底：未指定默认应用的格式在资源管理器里也不会退回
                // 通用空白图标；不改扩展名默认值，因此不会抢走用户已有的默认打开程序。
                writes.push((format!("Software\\Classes\\{ext}\\DefaultIcon"), "".to_string(), format_icon));
            }
            writes.push((format!("Software\\Classes\\{prog}\\shell\\open"), "".to_string(), "用智汇AI 打开".to_string()));
            writes.push((format!("Software\\Classes\\{prog}\\shell\\open\\command"), "".to_string(), command.clone()));
            writes.push((format!("Software\\Classes\\{ext}\\OpenWithProgids"), prog.clone(), String::new()));
            writes.push((format!("{app_key}\\SupportedTypes"), ext.to_string(), String::new()));
            writes.push(("Software\\IHUI\\Capabilities\\FileAssociations".to_string(), ext.to_string(), prog));
        }
    }
    writes.push(("Software\\IHUI\\Capabilities".to_string(), "ApplicationName".to_string(), "智汇AI".to_string()));
    writes.push(("Software\\IHUI\\Capabilities".to_string(), "ApplicationDescription".to_string(), "智汇AI — 统一办公文件查看".to_string()));
    writes.push(("Software\\IHUI\\Capabilities".to_string(), "ApplicationIcon".to_string(), icon));
    writes.push(("Software\\RegisteredApplications".to_string(), "智汇AI".to_string(), "Software\\IHUI\\Capabilities".to_string()));

    // 旧版把全部扩展名挂在共用 IHUI.Document / IHUI.Media 上，DefaultIcon 是 exe 通用图标；
    // 升级后旧 ProgID 若继续留在 OpenWithProgids，打开方式里仍会选中它而看不到逐格式角标。
    // 幂等清理旧候选、把曾经选过旧 ProgID 的默认项迁到逐格式 ProgID，并删除旧键。
    let legacy_progids = ["IHUI.Document", "IHUI.Media"];
    let legacy_flags = winreg::enums::KEY_SET_VALUE | winreg::enums::KEY_READ;
    let mut legacy_changed = 0usize;
    for exts in [DOCUMENT_EXTS, MEDIA_EXTS] {
        for ext in exts.iter().copied() {
            if let Ok(key) = hkcu.open_subkey_with_flags(
                format!("Software\\Classes\\{ext}\\OpenWithProgids"),
                legacy_flags,
            ) {
                for legacy in legacy_progids {
                    if key.delete_value(legacy).is_ok() {
                        legacy_changed += 1;
                    }
                }
            }
            if let Ok(uc) = hkcu.open_subkey_with_flags(
                format!(
                    "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\{ext}\\UserChoice"
                ),
                winreg::enums::KEY_READ,
            ) {
                if let Ok(prog) = uc.get_value::<String, _>("ProgId") {
                    if legacy_progids.contains(&prog.as_str()) {
                        if let Ok((class_key, _)) =
                            hkcu.create_subkey(format!("Software\\Classes\\{ext}"))
                        {
                            if class_key.set_value("", &format!("IHUI.File{ext}")).is_ok() {
                                legacy_changed += 1;
                            }
                        }
                    }
                }
            }
        }
    }
    for legacy in legacy_progids {
        let _ = hkcu.delete_subkey_all(format!("Software\\Classes\\{legacy}"));
    }

    let mut changed = legacy_changed;
    for (path, name, value) in &writes {
        let Ok((key, _)) = hkcu.create_subkey(path) else {
            continue;
        };
        let same = key
            .get_value::<String, _>(name.as_str())
            .map(|cur| cur == *value)
            .unwrap_or(false);
        if same {
            continue;
        }
        if key.set_value(name.as_str(), value).is_ok() {
            changed += 1;
        }
    }
    if changed > 0 {
        log::info!("[assoc] 运行时补写文件关联 {changed} 项(仅进打开方式候选,不改默认程序)");
        // 让 Explorer 重新读关联表,否则右键菜单要等下次登录才刷新。
        unsafe {
            windows_sys::Win32::UI::Shell::SHChangeNotify(
                0x08000000,
                0,
                std::ptr::null(),
                std::ptr::null(),
            );
        }
    }
}

/// 把文件路径投成 `ihui://open-file?path=...`,复用深链闸门/队列/唤起,
/// 由主窗口统一办公系统(FileViewerDialog → UniversalFilePreview)打开并前置主窗。
pub(crate) fn dispatch_file_open(app: &tauri::AppHandle, file: &str) {
    log::info!("[file-open] 收到文件参数: {file}");
    allow_opened_local_file(file);
    let url = format!("ihui://open-file?path={}", percent_encode_component(file));
    dispatch_deep_links(app, &[url]);
}

/// on_open_url 的唯一投递入口:逐条按闸门状态决定去向。绝不只取 first,绝不静默返回。
pub(crate) fn dispatch_deep_links(app: &tauri::AppHandle, urls: &[String]) {
    if urls.is_empty() {
        log::warn!("[deep-link] on_open_url 抵达但 URL 列表为空 —— 无内容可投递,留这一行而不是静默返回");
        return;
    }
    if urls.len() > 1 {
        log::info!(
            "[deep-link] 一次抵达 {} 条 URL,逐条走闸门(旧实现只取 first,其余静默丢弃)",
            urls.len()
        );
    }

    let window = app.get_webview_window(DEEP_LINK_TARGET_LABEL);
    // 先只读判据、马上放锁:emit 会同步派发 IPC,若在前端回调里再 invoke take,
    // 持锁跨 emit 就是一次自死锁(std Mutex 不可重入)。
    let target_ready = { deep_link_gate().target_ready && window.is_some() };
    let block_reason = match (window.is_some(), target_ready) {
        (false, _) => Some("main 窗口尚未创建"),
        (true, false) => Some("渲染端尚未注册监听(冷启动窗口期)"),
        (true, true) => None,
    };

    let mut emitted = 0usize;
    let mut queued = 0usize;
    let mut deduped = 0usize;
    for delivery in decide_deep_link_deliveries(target_ready, urls) {
        match delivery {
            DeepLinkDelivery::Emit(url) => {
                let Some(w) = window.as_ref() else {
                    // 结构上不可达(target_ready 已含 window.is_some()),仍转入队而不是 panic
                    let mut gate = deep_link_gate();
                    if gate.pending.push(&url) {
                        queued += 1;
                    }
                    continue;
                };
                match w.emit(DEEP_LINK_EVENT, &url) {
                    Ok(_) => emitted += 1,
                    Err(e) => {
                        log::warn!(
                            "[deep-link] emit 失败 ⇒ 回填 pending 等前端取回(不丢弃): {} —— {}",
                            deep_link_log_form(&url),
                            e
                        );
                        let mut gate = deep_link_gate();
                        if gate.pending.push(&url) {
                            queued += 1;
                        } else {
                            deduped += 1;
                        }
                    }
                }
            }
            DeepLinkDelivery::Queue(url) => {
                log::warn!(
                    "[deep-link] {} ⇒ 暂存待补投(未就绪不丢,前端就绪后经 {} 取回): {}",
                    block_reason.unwrap_or("投递条件不成立"),
                    DEEP_LINK_TAKE_COMMAND,
                    deep_link_log_form(&url)
                );
                let mut gate = deep_link_gate();
                if gate.pending.push(&url) {
                    queued += 1;
                } else {
                    deduped += 1;
                }
            }
        }
    }

    let pending_now = deep_link_gate().pending.urls.len();
    log::info!(
        "[deep-link] 本次 {} 条:直投 {} / 入队 {} / 重复跳过 {} / 队列现有 {}",
        urls.len(),
        emitted,
        queued,
        deduped,
        pending_now
    );

    // 唤起动作与投递解耦:即便全部进了 pending,窗口该露脸还是要露脸(用户点了链接就该看到 App)
    if let Some(w) = window {
        reveal_window_to_front(
            &w,
            "deep_link_dispatch",
            "ihui:// 深链抵达 on_open_url(外部浏览器/其他应用唤起,非用户在本机点托盘)",
        );
    }
}

/// 前端在 `listen('desktop-deep-link')` 注册成功之后立刻调用:一次性取回积压并清账,
/// 同时把闸门标为"已就绪"(此后抵达才允许直投)。
/// 语义:①**取即清** ⇒ 同一 URL 结构上不会被补投两次(第二次取回为空);
/// ②按 label 绑定 ⇒ 非目标窗口(admin)一律空手而归,不会把别人的登录码取走。
#[tauri::command]
fn take_pending_deep_links(window: tauri::WebviewWindow) -> Vec<String> {
    let mut gate = deep_link_gate();
    if window.label() != DEEP_LINK_TARGET_LABEL {
        log::warn!(
            "[deep-link] 窗口 {} 试图取回目标窗口 {} 的深链积压 —— 已拒绝(防投错窗口)",
            window.label(),
            DEEP_LINK_TARGET_LABEL
        );
        return Vec::new();
    }
    let (first_take, backlog) = apply_take_ready(&mut gate);
    log::info!(
        "[deep-link] 渲染端就绪(本次取回点亮就绪标记: {}) —— 补投 {} 条,队列已清空",
        first_take,
        backlog.len()
    );
    backlog
}

/// 目标窗口销毁 ⇒ 闸门清账并复位就绪标记。
/// 不清的后果就是本机制立项时的那一型:残留的 sso_code 活到下一次冷启动,
/// 被投给"另一次会话的渲染端"(凭据串到别人的会话里)。
fn reset_deep_link_gate_on_destroy(label: &str) {
    if label != DEEP_LINK_TARGET_LABEL {
        return;
    }
    let mut gate = deep_link_gate();
    let cleared = gate.pending.clear();
    gate.target_ready = false;
    if cleared > 0 {
        log::warn!(
            "[deep-link] {} 窗口销毁:清掉 {} 条未消费的深链积压(不留跨会话残留),就绪标记已复位",
            DEEP_LINK_TARGET_LABEL,
            cleared
        );
    }
}

/// 导航发起时的状态迁移(纯函数,供单测直接断言):
/// 就绪标记拉回 false,**pending 队列原样保留**。
/// 与 destroy 路径(reset_deep_link_gate_on_destroy)的差别是两条,且都是刻意的:
///  - destroy = 会话终结 ⇒ 清账,旧 code 不得活到下一次冷启动;
///  - 导航 = 同一会话里渲染端短暂不在 ⇒ 已入队的条目是**未兑现的补投债务**,
///    由新页面注册监听后的 take_pending_deep_links 一次取走;导航时清账反而把
///    "未就绪不丢"这条立命之本弄丢。
fn apply_navigation_reset(gate: &mut DeepLinkGateState) -> (bool, usize) {
    let was_ready = gate.target_ready;
    gate.target_ready = false;
    (was_ready, gate.pending.urls.len())
}

/// 渲染端取回时的状态迁移(纯函数):点亮就绪 + 一次性取回积压(取即清)。
/// "就绪"只由这一处置真 —— take 被调用结构上意味着 listen 已注册成功,
/// 这比任何页面加载事件(如 Tauri 的 on_page_load Finished)都强:
/// Finished 只保证文档加载完,不保证监听已挂上,拿它点亮就复刻本机制立项的那一型。
fn apply_take_ready(gate: &mut DeepLinkGateState) -> (bool, Vec<String>) {
    let first_take = !gate.target_ready;
    gate.target_ready = true;
    (first_take, gate.pending.take_all())
}

/// **导航发起处(auto_refresh.rs 的 `location.href` / `location.reload` 各站点)必须先调用本函数**。
/// 页面重载期间渲染端不存在,此时抵达的深链若按"曾经就绪过"直投,emit 会打在一个没有监听者的
/// webview 上静默消失(既不入队也没人消费)—— 与冷启动丢码同型,只是换了触发面。
/// 复位后新 URL 一律走"未就绪 ⇒ 入队";就绪由新页面的 take_pending_deep_links 重新点亮。
/// 若新页面始终没能加载(断网/崩溃),闸门保持"未就绪"——这是正确的保守态:
/// 链接继续留在队列(上限 8 + 丢弃计数),而不是点亮一个不存在监听者的"就绪"。
pub(crate) fn reset_deep_link_gate_for_navigation(label: &str) {
    if label != DEEP_LINK_TARGET_LABEL {
        return;
    }
    let (was_ready, kept_pending) = apply_navigation_reset(&mut deep_link_gate());
    log::info!(
        "[deep-link] 导航发起:就绪标记已复位(原值 {}) —— 导航期间抵达的链接转入队,既有 {} 条补投债务保留待新页取回",
        was_ready,
        kept_pending
    );
}

// ================== 托盘动作就绪闸门(2026-10-30 立 · 「未就绪不丢,就绪后补投」)==================
//
// 立因(冷启动点托盘「新建对话/切换主题/设置/检查更新」,用户表现"点了没反应,再点一次又好了"):
// 托盘菜单点击抵达 Rust 的时刻,早于 webview 里 `listen('desktop-tray-action')` 注册的时刻。
// 旧实现是 4 处各自 `if let Some(window) = … { window.emit(…) }`:
//   ① 窗口在、渲染端还没订阅 ⇒ emit 返回 Ok 而无人接收,动作静默蒸发(emit 成功 ≠ 送达);
//   ② 窗口不在 ⇒ 整条回调什么都不做,连一行日志都没有;
//   ③ 四份重复的 emit+log 各自漂移,改一处忘三处(本仓 §0.6 同一条禁令)。
// 机制与深链闸门同构:未投递的动作进**有上限**的 pending 队列并打日志;渲染端注册完监听后调
// `take_pending_tray_actions` 一次性取回(取即清)并把闸门标成就绪,此后抵达才走直投。
//
// 与深链闸门唯一的刻意差别:动作**不按内容去重**。用户连点两次「切换主题」就是要切两次,
// 按动作串去重会把第二次吃掉;深链按 URL 去重是因为同一个 sso_code 只能换一次 token。

/// 托盘动作的唯一投递目标窗口 label。take 命令按它绑定,别的窗口取不走。
const TRAY_TARGET_LABEL: &str = "main";
/// 事件名 —— 与 `use-desktop.ts` 的 `listen('desktop-tray-action')` 逐字同名。
const TRAY_EVENT: &str = "desktop-tray-action";
/// 前端取回积压的命令名 —— 与 `invoke_handler!` 注册项、`use-desktop.ts` 的 `invoke(...)` 逐字同名。
const TRAY_TAKE_COMMAND: &str = "take_pending_tray_actions";
/// pending 队列上限。动作不去重 ⇒ 只靠上限兜底;溢出丢最旧的并计数(静默变短等于伪造完整性)。
const TRAY_PENDING_CAP: usize = 16;

/// 有上限的待补投动作队列。丢弃必须计数 + warn。
#[derive(Default)]
struct TrayActionPending {
    actions: VecDeque<String>,
    /// 因溢出被丢弃的条数
    dropped: usize,
}

impl TrayActionPending {
    fn push(&mut self, action: &str) -> bool {
        self.actions.push_back(action.to_string());
        while self.actions.len() > TRAY_PENDING_CAP {
            let lost = self.actions.pop_front().unwrap_or_default();
            self.dropped += 1;
            log::warn!(
                "[tray-action] pending 超上限 {} ⇒ 丢弃最旧一条(累计丢弃 {} 条): {}",
                TRAY_PENDING_CAP,
                self.dropped,
                lost
            );
        }
        true
    }

    /// 取回并清空(取即清 ⇒ 同一个动作不会被补投两次)。
    fn take_all(&mut self) -> Vec<String> {
        std::mem::take(&mut self.actions).into_iter().collect()
    }

    fn clear(&mut self) -> usize {
        let n = self.actions.len();
        self.actions.clear();
        n
    }
}

#[derive(Default)]
struct TrayGateState {
    /// 渲染端是否已注册监听 —— 由 take_pending_tray_actions 置真;目标窗口销毁**或导航发起**时复位。
    target_ready: bool,
    pending: TrayActionPending,
}

static TRAY_GATE: LazyLock<Mutex<TrayGateState>> =
    LazyLock::new(|| Mutex::new(TrayGateState::default()));

/// 取闸门。投递路径上不得因锁中毒而 panic —— 那会把"这一次点击"变成真的丢掉。
fn tray_gate() -> std::sync::MutexGuard<'static, TrayGateState> {
    match TRAY_GATE.lock() {
        Ok(guard) => guard,
        Err(poisoned) => {
            log::warn!("[tray-action] 闸门锁中毒(前一持有者 panic),仍取回其内容继续投递");
            poisoned.into_inner()
        }
    }
}

/// 托盘动作的唯一投递入口:就绪且窗口在 ⇒ 直投;否则(或直投失败)入队等前端取回。
/// 绝不静默返回 —— 每个出口都有日志。
fn deliver_tray_action(app: &tauri::AppHandle, action: &str) {
    let window = app.get_webview_window(TRAY_TARGET_LABEL);
    // 先只读判据、马上放锁:emit 会同步派发 IPC,若在前端回调里再 invoke take,
    // 持锁跨 emit 就是一次自死锁(std Mutex 不可重入)。
    let target_ready = { tray_gate().target_ready && window.is_some() };

    if target_ready {
        if let Some(w) = window.as_ref() {
            match w.emit(TRAY_EVENT, action) {
                Ok(_) => {
                    log::info!("[tray-action] 直投 {} (渲染端已就绪)", action);
                    return;
                }
                Err(e) => {
                    log::warn!("[tray-action] {} emit 失败 ⇒ 回填 pending 等前端取回: {}", action, e);
                }
            }
        }
    } else {
        let block_reason = if window.is_none() {
            "main 窗口尚未创建"
        } else {
            "渲染端尚未注册监听(冷启动窗口期)"
        };
        log::warn!(
            "[tray-action] {} 无法直投({}) ⇒ 暂存待补投(前端就绪后经 {} 取回)",
            action,
            block_reason,
            TRAY_TAKE_COMMAND
        );
    }

    let mut gate = tray_gate();
    gate.pending.push(action);
    let pending_now = gate.pending.actions.len();
    drop(gate);
    log::info!("[tray-action] 队列现有 {} 条待补投", pending_now);
}

/// 前端在 `listen('desktop-tray-action')` 注册成功之后立刻调用:一次性取回积压并清账,
/// 同时把闸门标为"已就绪"(此后抵达才允许直投)。
/// 语义:①**取即清** ⇒ 同一动作不会被补投两次;②按 label 绑定 ⇒ 非目标窗口一律空手而归。
#[tauri::command]
fn take_pending_tray_actions(window: tauri::WebviewWindow) -> Vec<String> {
    if window.label() != TRAY_TARGET_LABEL {
        log::warn!(
            "[tray-action] 窗口 {} 试图取回目标窗口 {} 的托盘积压 —— 已拒绝(防串窗)",
            window.label(),
            TRAY_TARGET_LABEL
        );
        return Vec::new();
    }
    let mut gate = tray_gate();
    let first_take = !gate.target_ready;
    gate.target_ready = true;
    let backlog = gate.pending.take_all();
    drop(gate);
    log::info!(
        "[tray-action] 渲染端就绪(本次点亮就绪标记: {}) —— 补投 {} 条,队列已清空",
        first_take,
        backlog.len()
    );
    backlog
}

/// 目标窗口销毁 ⇒ 闸门清账并复位就绪标记(不留跨会话残留)。
fn reset_tray_gate_on_destroy(label: &str) {
    if label != TRAY_TARGET_LABEL {
        return;
    }
    let mut gate = tray_gate();
    let cleared = gate.pending.clear();
    gate.target_ready = false;
    drop(gate);
    if cleared > 0 {
        log::warn!(
            "[tray-action] {} 窗口销毁:清掉 {} 条未消费的托盘动作,就绪标记已复位",
            TRAY_TARGET_LABEL,
            cleared
        );
    }
}

/// 导航发起处(auto_refresh.rs 的 location.href / reload 各站点)必须先调用本函数:
/// 页面重载期间渲染端不存在,此时若按"曾经就绪过"直投,动作会打在没有监听者的 webview 上
/// 静默消失 —— 与冷启动丢动作同型,只是换了触发面。队列保留(那是未兑现的补投债务)。
pub(crate) fn reset_tray_gate_for_navigation(label: &str) {
    if label != TRAY_TARGET_LABEL {
        return;
    }
    let mut gate = tray_gate();
    let was_ready = gate.target_ready;
    gate.target_ready = false;
    let kept = gate.pending.actions.len();
    drop(gate);
    log::info!(
        "[tray-action] 导航发起:就绪标记已复位(原值 {}) —— 导航期间的动作转入队,既有 {} 条补投债务保留",
        was_ready,
        kept
    );
}

#[cfg(test)]
mod tray_gate_tests {
    use super::{TrayActionPending, TRAY_PENDING_CAP};

    fn actions(n: usize) -> Vec<String> {
        (0..n).map(|i| format!("a{}", i)).collect()
    }

    /// 与深链闸门的**刻意差别**:动作按内容不去重。
    /// 用户连点两次「切换主题」就是要切两次;照抄深链的 URL 去重会把第二次吃掉。
    /// 变异对照:给 push 加一句"已在队里则跳过",本用例立刻红。
    #[test]
    fn 同一动作连点两次必须排队两条() {
        let mut pending = TrayActionPending::default();
        pending.push("toggle_theme");
        pending.push("toggle_theme");
        assert_eq!(
            pending.take_all(),
            vec!["toggle_theme".to_string(), "toggle_theme".to_string()],
            "动作不去重:两次点击必须补投两次,否则用户觉得托盘时灵时不灵"
        );
    }

    /// 取即清 ⇒ 同一个动作结构上不可能被补投两次。
    #[test]
    fn 取即清_第二次取回为空() {
        let mut pending = TrayActionPending::default();
        for a in actions(3) {
            pending.push(&a);
        }
        assert_eq!(pending.take_all().len(), 3);
        assert!(pending.take_all().is_empty(), "取即清:同一动作不得被补投两次");
    }

    /// 溢出必须丢最旧并计数 —— 静默变短等于伪造完整性。
    #[test]
    fn 超上限丢最旧并计数() {
        let mut pending = TrayActionPending::default();
        for a in actions(TRAY_PENDING_CAP + 2) {
            pending.push(&a);
        }
        let got = pending.take_all();
        assert_eq!(got.len(), TRAY_PENDING_CAP, "队列长度必须被硬限住");
        assert_eq!(pending.dropped, 2, "丢弃必须计数");
        assert_eq!(got.first().map(String::as_str), Some("a2"), "丢的是最旧两条");
        let last_expected = format!("a{}", TRAY_PENDING_CAP + 1);
        assert_eq!(got.last().map(String::as_str), Some(last_expected.as_str()));
    }

    /// 窗口销毁清账:返回清掉的条数,且清完队列为空(不留跨会话残留)。
    #[test]
    fn 清账返回清理条数() {
        let mut pending = TrayActionPending::default();
        for a in actions(4) {
            pending.push(&a);
        }
        assert_eq!(pending.clear(), 4);
        assert!(pending.take_all().is_empty());
    }
}

#[cfg(test)]
mod deep_link_gate_tests {
    use super::{
        apply_navigation_reset, apply_take_ready, decide_deep_link_deliveries, deep_link_log_form,
        DeepLinkDelivery, DeepLinkGateState, DeepLinkPending, DEEP_LINK_PENDING_CAP,
    };

    fn urls(n: usize) -> Vec<String> {
        (0..n).map(|i| format!("ihui://sso?sso_code=c{}", i)).collect()
    }

    /// 核心不变量:决策函数不得让任何一条 URL 蒸发 —— 输入 N 条 ⇒ 输出 N 条去向。
    /// 变异对照:把"未就绪 ⇒ Queue"改回"未就绪 ⇒ 丢弃",下面三条用例立刻红(0 条去向)。
    #[test]
    fn 未就绪时每条都必须有去向且一律入队() {
        for n in 1..=4usize {
            let got = decide_deep_link_deliveries(false, &urls(n));
            assert_eq!(got.len(), n, "{} 条输入必须产出 {} 条去向,少一条就是静默丢弃", n, n);
            assert!(
                got.iter().all(|d| matches!(d, DeepLinkDelivery::Queue(_))),
                "未就绪时不允许出现直投: {:?}",
                got
            );
        }
    }

    #[test]
    fn 就绪时每条都走直投且条数守恒() {
        let got = decide_deep_link_deliveries(true, &urls(3));
        assert_eq!(got.len(), 3);
        assert!(got
            .iter()
            .all(|d| matches!(d, DeepLinkDelivery::Emit(_))));
    }

    #[test]
    fn 空批次不伪造去向() {
        assert!(decide_deep_link_deliveries(false, &[]).is_empty());
    }

    #[test]
    fn 入队顺序保持原始到达顺序() {
        let mut q = DeepLinkPending::default();
        for u in urls(3) {
            assert!(q.push(&u));
        }
        assert_eq!(q.take_all(), urls(3));
    }

    /// 取即清 = 补投幂等的来源:同一批积压不可能被前端取到第二次
    /// (否则同一个一次性 sso_code 会被拿去换两次 token)。
    #[test]
    fn 取回即清空_第二次取回必须为空() {
        let mut q = DeepLinkPending::default();
        q.push("ihui://sso?sso_code=only");
        assert_eq!(q.take_all(), vec!["ihui://sso?sso_code=only".to_string()]);
        assert!(q.take_all().is_empty(), "取回后仍留条目 ⇒ 补投会重复消费同一个 code");
    }

    #[test]
    fn 同一链接重复入队只留一份并计数() {
        let mut q = DeepLinkPending::default();
        assert!(q.push("ihui://sso?sso_code=dup"));
        assert!(!q.push("ihui://sso?sso_code=dup"), "重复入队必须返回 false");
        assert_eq!(q.urls.len(), 1);
        assert_eq!(q.deduped, 1, "去重必须计数,否则队列长度读不出'少了'");
    }

    /// 溢出必须"丢最旧 + 计数 + 不静默":丢弃计数是这条路径唯一的可见出口。
    #[test]
    fn 超上限丢最旧并计数_保留的是最新几条() {
        let mut q = DeepLinkPending::default();
        for u in urls(DEEP_LINK_PENDING_CAP + 2) {
            q.push(&u);
        }
        assert_eq!(q.urls.len(), DEEP_LINK_PENDING_CAP);
        assert_eq!(q.dropped, 2, "溢出丢弃必须计数(累计 2 条)");
        // 丢的是最旧两条(c0、c1),队首应为 c2
        let kept = q.take_all();
        assert_eq!(kept.first().map(|s| s.as_str()), Some("ihui://sso?sso_code=c2"));
        assert_eq!(kept.last().map(|s| s.as_str()), Some("ihui://sso?sso_code=c9"));
    }

    #[test]
    fn 清账返回被清条数且不留残留() {
        let mut q = DeepLinkPending::default();
        q.push("ihui://sso?sso_code=a");
        q.push("ihui://sso?sso_code=b");
        assert_eq!(q.clear(), 2);
        assert_eq!(q.clear(), 0, "已空的队列再清不得报数,否则'清账'读起来像一直在丢");
        assert!(q.take_all().is_empty());
    }

    /// 深链本体就是一次性登录凭据:日志只留结构,掩掉敏感参数的取值(键名保留以便排查)。
    #[test]
    fn 日志形态掩掉凭据取值但保留结构与键名() {
        assert_eq!(
            deep_link_log_form("ihui://sso?sso_code=secret123&from=im"),
            "ihui://sso?sso_code=***&from=im"
        );
        assert_eq!(deep_link_log_form("ihui://sso/callback"), "ihui://sso/callback");
        assert_eq!(
            deep_link_log_form("ihui://oauth?AUTH_CODE=abc"),
            "ihui://oauth?AUTH_CODE=***",
            "大小写不同的敏感键同样要掩"
        );
        assert!(
            !deep_link_log_form("ihui://sso?sso_code=secret123").contains("secret123"),
            "掩完不得残留原取值"
        );
    }

    /// 本票(2026-09-26 补"导航期间直投丢失"窗口)的核心正例,走完整状态序列:
    /// 冷启动入队 → take 点亮 → 就绪期入队一条债务 → **导航复位** →
    /// 新 URL 必须入队而不是直投(复位缺失时这里是 Emit,即原缺陷形态)→
    /// 再 take 点亮且把债务与新链一并交回 → 此后恢复直投。
    /// 变异对照:把 apply_navigation_reset 里 `target_ready = false` 删掉(模拟"导航处不复位"),
    /// ③ 之后的 Queue 断言与 `kept==1` 之外还会让"新链入队"变"新链直投"立刻红。
    #[test]
    fn 就绪后导航复位_新链接必入队_重新点亮后恢复直投() {
        let mut gate = DeepLinkGateState::default();

        // ① 冷启动未就绪:两条全进队列,一条都不许直投
        let cold = urls(2);
        for d in decide_deep_link_deliveries(gate.target_ready, &cold) {
            match d {
                DeepLinkDelivery::Queue(u) => {
                    gate.pending.push(&u);
                }
                DeepLinkDelivery::Emit(_) => panic!("冷启动未就绪时不得出现直投分支"),
            }
        }
        assert_eq!(gate.pending.urls.len(), 2);

        // ② 渲染端注册完成,第一次 take:点亮就绪并一次取回(取即清)
        let (first_take, backlog) = apply_take_ready(&mut gate);
        assert!(first_take, "第一次 take 必须报告'首次点亮'");
        assert_eq!(backlog, cold);
        assert!(gate.target_ready);
        assert!(gate.pending.urls.is_empty(), "取即清:取回后队列必须为空");

        // 就绪期有一条 emit 失败回填(模拟 dispatch 的失败回填入队路径),导航前它是欠账
        gate.pending.push("ihui://sso?sso_code=debt");

        // ③ 导航发起:就绪拉回 false,**债务保留**(这是与 destroy 清账的刻意分野)
        let (was_ready, kept) = apply_navigation_reset(&mut gate);
        assert!(was_ready, "复位前是就绪态");
        assert_eq!(kept, 1, "导航复位不得清账 —— 队列里的补投债务归新页取");
        assert!(!gate.target_ready);

        // ④ 导航期间新 URL 抵达:必须走"未就绪 ⇒ 入队",绝不能直投给已不存在的渲染端
        let arrived: Vec<String> = vec!["ihui://sso?sso_code=nav".to_string()];
        let got = decide_deep_link_deliveries(gate.target_ready, &arrived);
        assert!(
            matches!(got[0], DeepLinkDelivery::Queue(_)),
            "导航复位后仍直投 = 本票要修的缺陷: {:?}",
            got
        );
        gate.pending.push(&arrived[0]);
        assert_eq!(gate.pending.urls.len(), 2, "债务 + 新链都必须在队");

        // ⑤ 新页面注册完监听、再次 take:重新点亮,债务与新链一并交回
        let (relit_first, backlog2) = apply_take_ready(&mut gate);
        assert!(
            relit_first,
            "导航复位后就绪标记已是 false,这次的 take 就是重新点亮那一次(first_take 必为 true)"
        );
        assert_eq!(
            backlog2,
            vec!["ihui://sso?sso_code=debt".to_string(), "ihui://sso?sso_code=nav".to_string()],
            "积压按到达顺序全量交回"
        );
        assert!(gate.target_ready, "take 之后恢复就绪");

        // ⑥ 此后抵达恢复直投(对照:若不点亮则永远是队列,把 take 变成唯一通路)
        let after = decide_deep_link_deliveries(gate.target_ready, &arrived);
        assert!(matches!(after[0], DeepLinkDelivery::Emit(_)));
    }

    /// 复位对"本来就未就绪"的状态是幂等的(启动早期/连续两次导航都不该报错或清账)。
    #[test]
    fn 未就绪时导航复位幂等且不动队列() {
        let mut gate = DeepLinkGateState::default();
        gate.pending.push("ihui://sso?sso_code=keep");
        let (was_ready, kept) = apply_navigation_reset(&mut gate);
        assert!(!was_ready);
        assert_eq!(kept, 1);
        let (was_ready2, kept2) = apply_navigation_reset(&mut gate);
        assert!(!was_ready2);
        assert_eq!(kept2, 1, "二次复位不得吞队列");
        assert_eq!(gate.pending.take_all(), vec!["ihui://sso?sso_code=keep".to_string()]);
    }

    /// "导航发起处必须调用复位函数"的源码级棘轮 —— 单元测试只能证明纯函数分支正确,
    /// 真正会让运行时丢链接的是**调用点被摘掉**(本仓最高频的"修好但没人看守"一型)。
    /// 判据:auto_refresh.rs 里每一处发起整页导航的 eval(`location.href=` / `location.reload()`)
    /// 之前 ≤8 行内必须出现 reset_deep_link_gate_for_navigation。
    /// 变异对照:删掉 auto_refresh.rs 任一处的复位调用 ⇒ 本用例红;新增导航站点不复位 ⇒ 同样红。
    /// (守门 scripts/check-desktop-event-wiring.mjs 的 G 组按同一判据在提交链上再看一遍。)
    #[test]
    fn 导航发起处无一例外必须先复位闸门() {
        let src = include_str!("auto_refresh.rs");
        let lines: Vec<&str> = src.lines().collect();
        let mut nav_sites = 0usize;
        for (i, line) in lines.iter().enumerate() {
            let is_nav = line.contains(".eval(")
                && (line.contains("location.href=") || line.contains("location.reload()"));
            if !is_nav {
                continue;
            }
            nav_sites += 1;
            let start = i.saturating_sub(8);
            let window = &lines[start..=i];
            assert!(
                window.iter().any(|l| l.contains("reset_deep_link_gate_for_navigation")),
                "auto_refresh.rs 第 {} 行发起整页导航却没有先复位深链闸门(导航期间抵达的链接会被直投丢失): {}",
                i + 1,
                line.trim()
            );
        }
        assert_eq!(
            nav_sites, 6,
            "导航发起处数量与登记的 6 处不符(启动离线/切离线/恢复/挂起热刷/热刷新/\
             chrome-error 落点自愈)—— 若确属新增或删除导航站点,先在本断言处同步数字并在提交信息说明依据。\
             计数 5→6:0.1.58(commit 01b3cd5cfb)新增的 webview 落点自愈导航点当时漏登记,本次同步"
        );
    }
}

/// 票 L7220 P3 的形状锁(2026-10-21 立)。
///
/// 判的是**源码形状**,不是运行时行为:单元测试只能证明纯函数分支对,而本票真正的失效型
/// 是"判据写对了却没接在该接的位置"(旧守卫 `get_webview_window().is_none()` 就是这一型 ——
/// 它在,却结构上打不中)。三格各自一条用例,每格都有对应的**反证**(改坏必红):
/// ① 摘掉 `on_page_load` 里的置位 ⇒ `置位点必须落在…` 红 + 运行时那条红;
/// ② 把 `auto_refresh::start` 挪回健康门之前 ⇒ `健康门排在…` 红;
/// ③ 在兜底门体内加一处取 URL 的调用 ⇒ `兜底线程体内不得出现阻塞式窗口getter` 红;
/// ④ 删掉 `startup_guard::decide` 的启动相位那一臂 ⇒ 该文件内 `启动相位档永不清理旧实例` 红
///    (不在本模块,列在这里是为了四条反证同批可查)。
#[cfg(test)]
mod startup_health_gate_tests {
    use super::main_page_ready;
    use super::MAIN_PAGE_READY;

    /// 取材面 = 本文件自身的源码(与 `导航发起处无一例外必须先复位闸门` 同一种器物:
    /// 判调用点的锁只能读源码,读不到就别装锁)。
    const SRC: &str = include_str!("lib.rs");

    // ⚠️ 标记一律用 `concat!` 拼出来,不写成一整串字面量。理由是本模块被 `include_str!`
    // 一起读了进来:写成整串 ⇒ 每个标记在 SRC 里至少出现两次(被测处 + 本测试里那一串),
    // 而下面那条"标记必须唯一命中"的自检会当场红 —— 实测第一次就是这么红的。
    // 拆开写之后,源码文本里再没有出现连续的标记,唯一性判据才只判被测代码本身。
    const M_ON_PAGE_LOAD: &str = concat!(".on_page_", "load(");
    const M_GATE_FN: &str = concat!("fn startup_", "health_gate(");
    const M_GATE_SPAWN: &str = concat!("|| startup_", "health_gate(");
    const M_SETUP: &str = concat!(".setup(|a", "pp| {");
    const M_LOOP_START: &str = concat!("auto_refresh:", ":start(");
    const M_SET_FLAG: &str = concat!("MAIN_PAGE_READY.", "store(true");
    /// 取"可见性早退"那一处的**代码**位置:带上取引用的 `&`,这样注释里提到常量名
    /// 不会被算成早退点(实测踩过:注释写了裸常量名 ⇒ 顺序锁读到的"早退"其实是注释)。
    const M_HIDDEN_REF: &str = concat!("&STARTUP_START_", "HIDDEN");
    const M_EXIT: &str = concat!("std::process:", ":exit(0)");
    const M_READINESS_FN: &str = concat!("main_page_", "ready()");
    const M_FORBIDDEN_URL: &str = concat!(".", "url()");
    const M_FORBIDDEN_VIS: &str = concat!(".", "is_visible()");
    const M_OLD_REVEAL: &str = concat!("site=startup_", "timeout_reveal");

    /// 从 `marker` 之后第一个 `{` 起做**括号配平**,返回该块(含首尾括号)的字节区间。
    ///
    /// ⚠️ 刻意不做注释/字符串遮蔽:被测这几处代码里字符串内的花括号都成对。这条前提
    /// 不是"应该没事",由 `取材面形状自检` 量出来 —— 一旦有人在门体内写进不配平的括号,
    /// 配平会一路跑到文件尾并返回 None,那条用例立刻红,不会静默放过。
    fn block_after(marker: &str) -> Option<(usize, usize)> {
        let occurrences = SRC.matches(marker).count();
        if occurrences != 1 {
            return None;
        }
        let at = SRC.find(marker)?;
        let open = at + SRC[at..].find('{')?;
        let bytes = SRC.as_bytes();
        let mut depth: i64 = 0;
        let mut i = open;
        while i < bytes.len() {
            match bytes[i] {
                b'{' => depth += 1,
                b'}' => {
                    depth -= 1;
                    if depth == 0 {
                        return Some((open, i + 1));
                    }
                }
                _ => {}
            }
            i += 1;
        }
        None
    }

    #[test]
    fn 取材面形状自检() {
        // 空枚举判死不记绿(§0.3):五个标记都必须**唯一命中**,否则下面三条锁全在判空气。
        for marker in [
            M_ON_PAGE_LOAD,
            M_GATE_FN,
            M_SETUP,
            M_GATE_SPAWN,
            M_LOOP_START,
        ] {
            let hits = SRC.matches(marker).count();
            assert_eq!(
                hits, 1,
                "标记 {marker:?} 命中 {hits} 处(应为 1)⇒ 形状锁失去唯一锚点,下面的区间判定不可信"
            );
        }
        // 括号配平必须真收得回来(前提被破坏时这里红,而不是悄悄判绿)。
        for marker in [M_ON_PAGE_LOAD, M_GATE_FN, M_SETUP] {
            assert!(block_after(marker).is_some(), "{marker:?} 的块配平不收口");
        }
    }

    #[test]
    fn 置位点必须落在on_page_load的finished分支内() {
        let (s, e) = block_after(M_ON_PAGE_LOAD).expect("on_page_load 块取不到");
        let body = &SRC[s..e];
        assert!(
            body.contains(M_SET_FLAG),
            "置位被摘掉或改写 ⇒ 健康门永远读不到就绪 ⇒ 判据形同虚设(反证①)"
        );
        assert!(
            body.contains("PageLoadEvent::Finished"),
            "置位必须挂在主文档加载完成那一支,不是任意一次回调"
        );
        // 反证①之外的另一半:置位必须**早于**可见性早退,
        // 否则"启动后进托盘"的用户整批落在门的外面(同一条失效型换个人群重演)。
        let store = body.find(M_SET_FLAG).unwrap();
        let hidden = body
            .find(M_HIDDEN_REF)
            .expect("on_page_load 内不再取用 STARTUP_START_HIDDEN ⇒ 早退那一条被挪走了,本锁射程需重裁");
        assert!(
            store < hidden,
            "置位排在可见性早退之后 ⇒ 先进托盘的启动永远不会置位(健康门会被误判成半启动)"
        );
        assert!(
            body.contains("if label == \"main\""),
            "置位必须只认 main 窗:admin/其它窗与主窗就绪与否不是同一件事"
        );
    }

    #[test]
    fn 健康门排在常驻循环与退出兜底之前() {
        let spawn_at = SRC.find(M_GATE_SPAWN).expect("健康门的派生点不见了");
        let start_at = SRC.find(M_LOOP_START).expect("auto_refresh::start 调用点不见了");
        assert!(
            spawn_at < start_at,
            "健康门排在 auto_refresh::start 之后 ⇒ 判出半启动时循环已经起来,正是要防的那一型(反证②)"
        );
        // 同一轮 setup 里那条 (a) 出口的 process::exit 也必须排在门之后:门先武装,
        // 才有资格说"这一轮不会再有界面"。(取 setup 块内的第一处 process::exit。)
        let (s, e) = block_after(M_SETUP).expect("setup 块取不到");
        let setup_body = &SRC[s..e];
        let exit_rel = setup_body
            .find(M_EXIT)
            .expect("setup 内的 (a) 出口不见了");
        let gate_rel = setup_body
            .find(M_GATE_SPAWN)
            .expect("setup 内的健康门派生点不见了");
        assert!(
            gate_rel < exit_rel,
            "健康门必须早于 setup 内第一处 process::exit —— 兜底顺序写反就又是「先退再说没建好」"
        );
        assert!(e > s, "setup 块区间为空 ⇒ 取材面判定失效");
    }

    /// 票 L7220 方向 (a) 的三格 = ERROR + **提示** + process::exit(ERROR 与 exit 由上面那条
    /// 顺序锁兼看)。本锁补第三格的前半:退出之前必须先经 `auto_refresh::notify` 喊到人 ——
    /// 进程自己知道自己退了,用户只会看到图标点了一下没反应。反证:摘掉 (a) 出口里的通知调用
    /// ⇒ 本条红(计数 0);在 (a) 出口之前再加第二处通知 ⇒ 同样红(计数 2),射程需重裁。
    #[test]
    fn a出口在退出之前必须先提示用户() {
        let (s, e) = block_after(M_SETUP).expect("setup 块取不到");
        let setup_body = &SRC[s..e];
        let exit_rel = setup_body.find(M_EXIT).expect("setup 内的 (a) 出口不见了");
        let hits = setup_body[..exit_rel]
            .matches(concat!("auto_refresh:", ":notify("))
            .count();
        assert_eq!(
            hits, 1,
            "(a) 出口之前应恰有一处通知提示(现命中 {hits} 处)—— 0 = 票面 (a) 的「提示」格被摘,>1 = 本锁射程需重裁"
        );
    }

    #[test]
    fn 兜底线程体内不得出现阻塞式窗口getter() {
        let (s, e) = block_after(M_GATE_FN).expect("健康门函数体取不到");
        let body = &SRC[s..e];
        // 旧兜底线程的整条形状也必须已经不在(加回来即红):它当年就是用第二个被禁
        // 字符串点名的那个 getter 问"亮没亮",在同一失效型下永不返回。
        for forbidden in [M_FORBIDDEN_URL, M_FORBIDDEN_VIS, M_OLD_REVEAL] {
            assert!(
                !body.contains(forbidden),
                "健康门体内出现 {forbidden} ⇒ 探测器会卡在被探测的失效型本身上,等于没有检测(反证③)"
            );
        }
        assert!(
            body.contains(M_READINESS_FN),
            "健康门不再读原子标志 ⇒ 上面两条禁令失去意义,本锁必须跟着重裁"
        );
    }

    /// 运行时那一半(与形状锁分两条用例的理由:形状对但标志读不到,也是没有门)。
    #[test]
    fn 健康门读的原子标志初始为未就绪置位后必须读得回() {
        assert!(
            !main_page_ready(),
            "初值必须为 false:否则本用例与真实启动路径都读不到「从未就绪」这一态"
        );
        MAIN_PAGE_READY.store(true, std::sync::atomic::Ordering::SeqCst);
        assert!(main_page_ready(), "置位后读不回 ⇒ 判据与置位点不是同一枚标志");
        // 本用例是这一枚标志在测试进程内唯一的置位者(取走/复位都不做:标志语义是
        // 单向闩锁)。若将来有第二处置位或第二处断言初值,这条初值断言会先红。
    }
}

/// `sanitize_blank_proxy_env` 清掉的枚数(日志插件在 setup 才初始化,run() 顶部拿不到
/// `log!`;这里落一枚原子交给 setup 补记,否则"静默修好"与"从未出问题"事后不可区分)。
static BLANK_PROXY_ENV_REMOVED: std::sync::atomic::AtomicUsize =
    std::sync::atomic::AtomicUsize::new(0);

/// 空值代理环境变量清理(2026-11-20 立,自动更新根治)。
///
/// reqwest 的默认 `ClientBuilder` 会读进程环境变量里的代理(HTTP_PROXY/HTTPS_PROXY/
/// ALL_PROXY/NO_PROXY,大小写都认)。变量「存在但值为空串」时,`reqwest::Proxy::all("")`
/// 解析失败 ⇒ `build()` 返回 `Err` —— 而 `tauri-plugin-updater` 的 `check()` 用的正是
/// 默认 builder,请求因此在 DNS 之前就失败:网络层零解析零连接,前端只能把错误归到
/// 泛化的 "update failed",拿不到可解释原因。
///
/// 本机 2026-11-20 实测:注册表 Machine 级 `HTTP_PROXY/HTTPS_PROXY/NO_PROXY` 三枚
/// 全部是「存在且空串」,自动更新自安装以来从未成功发出过一次请求(ETW 实测
/// Kernel-Network 零 DNS、零非本地 TCP,日志里也一条 `[updater]` 都没有)。
/// 手动删掉环境变量后,同一进程的 5 分钟首检立即发出解析请求并成功。
///
/// 这里在进程最早处移除空值代理(只清空值,绝不碰真实代理配置),让默认 Client
/// 退回直连/系统代理判定;返回值 = 被移除的枚数,由 setup 内的日志留痕,
/// 避免「静默修好又静默复发」。幂等:重复调用第二次移除 0 枚。
fn sanitize_blank_proxy_env() -> usize {
    const NAMES: [&str; 8] = [
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "ALL_PROXY",
        "NO_PROXY",
        "http_proxy",
        "https_proxy",
        "all_proxy",
        "no_proxy",
    ];
    let mut removed = 0usize;
    for name in NAMES {
        if let Ok(v) = std::env::var(name) {
            if v.trim().is_empty() {
                std::env::remove_var(name);
                removed += 1;
            }
        }
    }
    BLANK_PROXY_ENV_REMOVED.store(removed, std::sync::atomic::Ordering::SeqCst);
    removed
}

/// `sync_system_proxy_env` 注入的环境变量值(日志插件 setup 才就绪,同 BLANK_PROXY_ENV_REMOVED 的落子交 setup 补记)。
static SYNCED_PROXY_ENV: std::sync::OnceLock<String> = std::sync::OnceLock::new();

/// 把 WinINET 系统代理同步进进程环境变量(2026-11-21 立,前端更新链根治)。
///
/// 立因:桌面端有两条更新链 —— 本进程 `auto_refresh::check_app_update`(显式三路兜底:
/// 默认 / 系统代理 / 强制直连)与远程页 `useUpdater` 经 `tauri-plugin-updater` 的 JS
/// `check()/downloadAndInstall()`。后者用**插件默认 reqwest Client**,它只读进程环境变量,
/// **不读 WinINET**;本机系统代理(127.0.0.1:7900)对它不可见 ⇒ 直连:feed 5.3s、10MB 包
/// 更慢,前端链 15s 超时后落 `check_timeout`/`update failed`,而同一时刻 Rust 链已走代理把
/// 新版装好并重启 —— 用户看到的是红字「更新失败」,版本却真的升了。
/// 本机 2026-11-21 实证:0.1.92 由 Rust 链装成,前端 localStorage 里留着 11-20 的
/// `check_timeout`。根治方向不是再补一条兜底,而是让两条链共享同一个代理事实。
///
/// 三道安全闸:① 进程内已有非空代理配置 ⇒ 一律不覆盖(尊重现成);② 只在本机代理端口
/// TCP 可连(1s)时才写 —— 避免把「代理没开、直连能通」改成「必然失败」;③ 只动
/// HTTP_PROXY/HTTPS_PROXY 两枚,NO_PROXY 原值不碰。非 Windows 平台恒不执行。
#[cfg(windows)]
fn sync_system_proxy_env() -> Option<String> {
    const NAMES: [&str; 6] = [
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "ALL_PROXY",
        "http_proxy",
        "https_proxy",
        "all_proxy",
    ];
    for name in NAMES {
        if std::env::var(name)
            .map(|v| !v.trim().is_empty())
            .unwrap_or(false)
        {
            return None;
        }
    }
    let raw = auto_refresh::system_proxy_url()?;
    let url = tauri::Url::parse(&raw).ok()?;
    let host = url.host_str()?;
    let port = url.port_or_known_default()?;
    use std::net::ToSocketAddrs;
    let addr = format!("{host}:{port}").to_socket_addrs().ok()?.next()?;
    if std::net::TcpStream::connect_timeout(&addr, std::time::Duration::from_secs(1)).is_err() {
        return None;
    }
    std::env::set_var("HTTP_PROXY", &raw);
    std::env::set_var("HTTPS_PROXY", &raw);
    Some(raw)
}

/// B3-05:通知权限三态查询(只读)。前端在"通知没弹出来"时调这条,
/// 用来区分"用户关了通知"(denied)与"链路故障"(allowed/unjudged)。
#[tauri::command]
fn query_notification_permission() -> notification_permission::PermissionReport {
    notification_permission::read_notification_permission()
}

/// B2-11:沙箱能力自检(只读)。返回本机真实探测结果:低完整性进程能否启动、
/// stdout 管道能否读到。探测失败如实带回原因,前端不得把 unsupported 当 supported 展示。
#[tauri::command]
fn sandbox_self_test() -> serde_json::Value {
    #[cfg(windows)]
    {
        let report = sandbox_spawn::probe();
        // W4-06 桌面侧消费点：自检命令真拉起 tool-host 并执行一次 echo。
        // 找不到 sidecar 时只把可用性写进报告，不让整个沙箱自检失败。
        let tool_host = match tool_host::ToolHostManager::new(None).execute(
            "desktop-self-test",
            "call-1",
            "cmd.exe",
            &["/d", "/s", "/c", "echo toolhost-ok"],
            None,
            Some(5_000),
        ) {
            Ok(result) => serde_json::json!({ "available": true, "result": result }),
            Err(error) => serde_json::json!({ "available": false, "error": error }),
        };
        return serde_json::json!({
            "supported": report.supported,
            "tier": report.tier,
            "detail": report.detail,
            "preferred_tier": if report.supported { report.tier } else { sandbox_sdk::TIER_JOB_OBJECT },
            "tool_host": tool_host,
        });
    }
    #[cfg(not(windows))]
    {
        serde_json::json!({
            "supported": false,
            "tier": "unsupported",
            "detail": "非 Windows 平台未接低完整性沙箱（不拿作业级实现冒充）",
            "preferred_tier": sandbox_sdk::TIER_JOB_OBJECT,
        })
    }
}

#[cfg(test)]
mod desktop_self_test_probe_tests {
    use super::sandbox_self_test;

    /// W4-06 桌面消费点：自检报告必须带 tool_host 字段，且宿主可用时真的执行返回
    /// success。没有 sidecar 的干净 CI 只断言字段存在，不把“没装宿主”伪装成失败。
    #[test]
    fn reports_tool_host_probe() {
        let report = sandbox_self_test();
        let probe = report.get("tool_host").expect("tool_host 字段缺失");
        assert!(probe.get("available").is_some(), "tool_host.available 缺失: {probe}");
        #[cfg(windows)]
        if probe.get("available").and_then(|v| v.as_bool()) == Some(true) {
            assert_eq!(
                probe
                    .get("result")
                    .and_then(|v| v.get("exitCode"))
                    .and_then(|v| v.as_i64()),
                Some(0),
                "tool-host 执行 echo 应退出 0: {probe}"
            );
        }
    }
}

/// 长任务防休眠开关(幂等):前端 owner 引用计数归零时才调 active=false。
#[tauri::command]
fn set_sleep_prevention(active: bool) -> wake_lock::SleepPreventionReport {
    wake_lock::set_sleep_prevention(active)
}

/// B2-10:出站拦截计数读数(只读;放行/真拒绝/只出声/未判定四桶 + 恒等式一致性)。
#[tauri::command]
fn sandbox_egress_metrics() -> sandbox_metrics::EgressMetricReport {
    sandbox_metrics::report()
}

/// B3-04:提交内存余量预判(只读)。起大任务/编译/批量写之前调这条,
/// 用 `requested_bytes` 说明本次要申请多少;`unjudged` 表示本机读不到,不是"有余量"。
#[tauri::command]
fn system_memory_pressure(requested_bytes: Option<u64>) -> system_memory::MemoryReport {
    system_memory::probe_pressure(requested_bytes.unwrap_or(0))
}

/// 首帧全局容错（2026-12-15 立，首屏 global-error 的最后一层兜底）。
///
/// 站点在 hydration 阶段会调用一批**可选**的桌面能力（停靠测量、窗控主题上报…），
/// 其中 IPC 通道在 Windows 上是 `http://ipc.localhost`。主窗是 https 页面，这一次
/// 请求一旦被浏览器拦掉，异常会一路冒到站点根部错误边界，把整个主界面替换成
/// 「应用发生严重错误」—— 为一条可选能力的探测失败赔掉整页。
/// 只吞 fetch/IPC 失败，其他错误照常冒泡，不掩盖真实缺陷。
const FIRST_PAINT_GUARD_JS: &str = r#"
(function () {
  if (window.__ihuiFirstPaintGuard) return;
  window.__ihuiFirstPaintGuard = 1;
  var isIpcish = function (s) {
    s = String(s || '');
    return s.indexOf('ipc.localhost') >= 0
      || s.indexOf('sendIpcMessage') >= 0
      || s.indexOf('IPC custom protocol') >= 0
      || (s.indexOf('Failed to fetch') >= 0 && s.indexOf('ihui') >= 0);
  };
  window.addEventListener('unhandledrejection', function (e) {
    try {
      var r = e && e.reason;
      var s = r && (r.stack || r.message || r);
      if (isIpcish(s)) {
        e.preventDefault();
        console.log('[ihui] 已吞掉 IPC 探测失败(不影响界面)');
      }
    } catch (_) {}
  }, true);
  window.addEventListener('error', function (e) {
    try {
      if (isIpcish(e && e.message)) {
        e.preventDefault();
        console.log('[ihui] 已吞掉 IPC 资源错误(不影响界面)');
      }
    } catch (_) {}
  }, true);
})();
"#;

/// 首页营销区装饰动画停表（2026-12-13 静置降耗）。
/// 由桌面端在主文档加载完成后注入：同一份 CSS 在 Web 仓也提交，但生产 CDN 对同名
/// CSS chunk 使用 `immutable` 一年缓存，单靠重新构建无法让老客户端换到新样式；
/// 桌面端注入是绕开缓存、立即生效的兜底路径。只停装饰动画，状态语义与打字机不动。
const CALM_MARKETING_CSS_JS: &str = r#"
(function () {
  if (document.getElementById('ihui-calm-marketing-css')) return;
  var style = document.createElement('style');
  style.id = 'ihui-calm-marketing-css';
  style.textContent = '.font-scope-marketing .animate-pulse,.font-scope-marketing .animate-marquee,.font-scope-marketing .animate-pulse-glow-light,.font-scope-marketing .animate-mag-section-breathe{animation:none!important}';
  (document.head || document.documentElement).appendChild(style);
})();
"#;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
/// 冷启动分阶段微秒级打点（仅 `IHUI_STARTUP_TRACE=1` 时落盘，默认零开销）；
/// 用于定位「点击外链到窗口响应」链路中 preflight / 插件 / WebView2 / 首窗展示各段耗时。
/// 分段追踪总开关：一旦读定就缓存，热路径上十几次 startup_trace 调用不再反复
/// 扫描环境块/分配 OsString（即使未开启追踪也省掉这份固定开销）。
#[cfg(target_os = "windows")]
pub(crate) fn startup_trace_enabled() -> bool {
    static ENABLED: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ENABLED.get_or_init(|| std::env::var_os("IHUI_STARTUP_TRACE").is_some())
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn startup_trace_enabled() -> bool {
    false
}

#[cfg(target_os = "windows")]
pub(crate) fn startup_trace(stage: &str) {
    if !startup_trace_enabled() {
        return;
    }
    use std::io::Write;
    let dir = match std::env::var_os("IHUI_TRACE_DIR") {
        Some(custom) if !custom.is_empty() => std::path::PathBuf::from(custom),
        _ => {
            let Some(dir) = crate::app_identity::local_app_data_dir() else {
                return;
            };
            dir.join("logs")
        }
    };
    let _ = std::fs::create_dir_all(&dir);
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(dir.join("startup-timing.log"))
    {
        let ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        // 内核态 + 用户态 CPU 毫秒数：负载高的机器上墙钟会被调度放大，CPU 读数才能分清
        // 是「我们自己算得久」还是「被别的进程挤占」。
        let (cpu_user_ms, cpu_kernel_ms) = unsafe {
            use windows::Win32::Foundation::FILETIME;
            use windows::Win32::System::Threading::{GetCurrentProcess, GetProcessTimes};
            let mut creation = FILETIME::default();
            let mut exit = FILETIME::default();
            let mut kernel = FILETIME::default();
            let mut user = FILETIME::default();
            if GetProcessTimes(
                GetCurrentProcess(),
                &mut creation,
                &mut exit,
                &mut kernel,
                &mut user,
            )
            .is_ok()
            {
                let to_ms = |t: FILETIME| {
                    (((t.dwHighDateTime as u64) << 32) | t.dwLowDateTime as u64) / 10_000
                };
                (to_ms(user), to_ms(kernel))
            } else {
                (0, 0)
            }
        };
        let _ = writeln!(
            file,
            "{ms} {stage} [cpu={}ms]",
            cpu_user_ms + cpu_kernel_ms
        );
    }
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn startup_trace(_stage: &str) {}

/// 2026-12-31(纯冷启动极速):用户点击外链/开机拉起 broker 后的头几秒给本进程
/// 提升到「高于正常」优先级。依据：真实高负载下 add_child 建 WebView2 控制器
/// 墙钟 2.7~4.7s、进程 CPU 仅 ~0.27s，绝大部分时间耗在系统调度排队；子进程
/// msedgewebview2 默认继承父进程优先级类，一起脱离普通后台进程队列。8 秒或
/// 首屏完成后恢复本进程为普通优先级，不影响日常使用。
#[cfg(target_os = "windows")]
static COLD_START_PRIORITY_BOOSTED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

/// 冷启动外链首个目标页 `Finished` 信号（由 embedded_browser_dock 的 page_load 回调写入）。
/// 冷启动优先级观察线程一旦看到它，再保留 1.2s 让主界面第二套 WebView2 也享受高优先级，
/// 然后统一还原本进程及全部 msedgewebview2 子进程，绝不长期抢占系统调度。
static COLD_EXTERNAL_FIRST_PAGE_FINISHED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

pub(crate) fn mark_cold_external_first_page_finished() {
    COLD_EXTERNAL_FIRST_PAGE_FINISHED.store(true, std::sync::atomic::Ordering::SeqCst);
    crate::cold_preview::on_dock_first_finished();
}

/// 冷启动首条目标页是否已经 Finished（预览撤收与预暖补位共用这一份事实）。
pub(crate) fn cold_external_first_page_finished() -> bool {
    COLD_EXTERNAL_FIRST_PAGE_FINISHED.load(std::sync::atomic::Ordering::SeqCst)
}

/// 列出当前进程的后代里全部 msedgewebview2 进程 PID（按父 PID 建树，包含多级后代）。
#[cfg(target_os = "windows")]
fn cold_descendant_webview2_pids(root_pid: u32) -> Vec<u32> {
    use std::collections::{HashMap, HashSet};
    use winapi::um::handleapi::CloseHandle;
    use winapi::um::tlhelp32::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };

    let mut children: HashMap<u32, Vec<(u32, String)>> = HashMap::new();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap.is_null() || snap == winapi::um::handleapi::INVALID_HANDLE_VALUE {
            return Vec::new();
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        if Process32FirstW(snap, &mut entry) != 0 {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = String::from_utf16_lossy(&entry.szExeFile[..len]).to_ascii_lowercase();
                children
                    .entry(entry.th32ParentProcessID)
                    .or_default()
                    .push((entry.th32ProcessID, name));
                if Process32NextW(snap, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snap);
    }
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    let mut stack = vec![root_pid];
    while let Some(pid) = stack.pop() {
        if let Some(kids) = children.get(&pid) {
            for (kpid, name) in kids {
                if seen.insert(*kpid) {
                    if name.contains("msedgewebview2") {
                        out.push(*kpid);
                    }
                    stack.push(*kpid);
                }
            }
        }
    }
    out
}

/// 读取挂到当前进程的辅助作业对象里的全部进程 PID。
/// 子进程创建时自动加入该作业，不再每轮全量枚举系统进程表（Toolhelp 快照在启动
/// 高峰要遍历数百个无关进程并建哈希表，是启动期自身 CPU 的主要来源）。
#[cfg(target_os = "windows")]
fn cold_job_process_ids(job: windows::Win32::Foundation::HANDLE) -> Vec<u32> {
    use windows::Win32::System::JobObjects::{JobObjectBasicProcessIdList, QueryInformationJobObject};
    #[repr(C)]
    struct JobPidList {
        assigned: u32,
        listed: u32,
        pids: [usize; 1024],
    }
    let mut buf = JobPidList { assigned: 0, listed: 0, pids: [0; 1024] };
    let mut ret: u32 = 0;
    let ok = unsafe {
        QueryInformationJobObject(
            Some(job),
            JobObjectBasicProcessIdList,
            &mut buf as *mut _ as *mut std::ffi::c_void,
            std::mem::size_of::<JobPidList>() as u32,
            Some(&mut ret),
        )
        .is_ok()
    };
    if !ok {
        return Vec::new();
    }
    let n = (buf.listed as usize).min(1024);
    let mut out = Vec::with_capacity(n);
    for &p in &buf.pids[..n] {
        out.push(p as u32);
    }
    out
}

/// 2026-12-31(纯冷启动极速·第二轮):高负载下 `add_child` 建 WebView2 控制器墙钟
/// 2.7~4.7s、进程 CPU 仅 ~0.27s，瓶颈是普通优先级队列排队。改为：
/// 1) 主进程提升到 HIGH（而非 ABOVE_NORMAL）；
/// 2) 后台观察线程把当前进程挂进一个**无限制辅助作业对象**，子进程创建时自动入组，
///    每轮只查作业 PID 列表（O(1) 内核调用）把新出现的后代提到 HIGH，不再每 30ms
///    全量枚举系统进程表；已持有句柄每轮仍复核，Chromium 自行降回 NORMAL 时立刻压回；
/// 3) 看到目标页 Finished 后再保留 1.2s（让主界面第二套 WebView2 也高优先级挂载）即还原，
///    兜底上限 15s；还原时把全部后代中仍为 HIGH/ABOVE_NORMAL 的一并降回 NORMAL。
#[cfg(target_os = "windows")]
fn boost_cold_external_startup_priority() {
    use windows::Win32::System::Threading::{
        GetCurrentProcess, SetPriorityClass, HIGH_PRIORITY_CLASS,
    };
    if COLD_START_PRIORITY_BOOSTED
        .compare_exchange(
            false,
            true,
            std::sync::atomic::Ordering::SeqCst,
            std::sync::atomic::Ordering::SeqCst,
        )
        .is_err()
    {
        return;
    }
    let ok = unsafe { SetPriorityClass(GetCurrentProcess(), HIGH_PRIORITY_CLASS).is_ok() };
    if !ok {
        COLD_START_PRIORITY_BOOSTED.store(false, std::sync::atomic::Ordering::SeqCst);
        return;
    }
    let _ = std::thread::Builder::new()
        .name("ihui-cold-prio-watch".to_string())
        .spawn(|| {
            use winapi::um::handleapi::CloseHandle;
            use winapi::um::processthreadsapi::{GetPriorityClass, OpenProcess, SetPriorityClass};
            use winapi::um::winbase::{
                ABOVE_NORMAL_PRIORITY_CLASS, HIGH_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS,
            };
            use winapi::um::winnt::{
                PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SET_INFORMATION,
            };
            use winapi::shared::ntdef::HANDLE;
            use windows::Win32::System::JobObjects::{AssignProcessToJobObject, CreateJobObjectW};

            let self_pid = std::process::id();
            let start = std::time::Instant::now();
            // 无限制辅助作业：只用于 O(1) 读取本进程及全部后代 PID。子进程自动入组；
            // 还原时关闭句柄不影响进程，孤儿清理仍由 kill-on-close 主作业负责。
            let mut job = unsafe {
                match CreateJobObjectW(None, windows::core::PCWSTR::null()) {
                    Ok(j) => {
                        if AssignProcessToJobObject(j, windows::Win32::System::Threading::GetCurrentProcess()).is_ok() {
                            Some(j)
                        } else {
                            let _ = windows::Win32::Foundation::CloseHandle(j);
                            None
                        }
                    }
                    Err(_) => None,
                }
            };
            let mut used_job_scan = job.is_some();
            let mut boosted: Vec<(u32, HANDLE)> = Vec::new();
            let mut finished_since: Option<std::time::Instant> = None;
            let mut last_scan: Option<std::time::Instant> = None;
            let mut scans: u32 = 0;
            loop {
                let now = std::time::Instant::now();
                let finished = COLD_EXTERNAL_FIRST_PAGE_FINISHED
                    .load(std::sync::atomic::Ordering::Relaxed);
                // 前 600ms 每 50ms 抓一次新生的浏览器/渲染进程，之后降到 180ms；
                // 已持有句柄每个周期仍复核，Chromium 自行降回普通优先级时立刻压回 HIGH。
                let scan_interval_ms: u64 = if !finished && start.elapsed() < std::time::Duration::from_millis(600) {
                    50
                } else {
                    180
                };
                let scan_due = last_scan
                    .map(|t| now.duration_since(t) >= std::time::Duration::from_millis(scan_interval_ms))
                    .unwrap_or(true);
                let pids = if scan_due {
                    last_scan = Some(now);
                    scans += 1;
                    let mut list: Vec<u32> = if let Some(j) = job {
                        cold_job_process_ids(j)
                            .into_iter()
                            .filter(|p| *p != self_pid)
                            .collect()
                    } else {
                        cold_descendant_webview2_pids(self_pid)
                    };
                    // 兜底：若辅助作业拿不到任何后代（例如被宿主外层作业策略限制），
                    // 400ms 后自动退回 Toolhelp 进程树扫描，保证提速不牺牲正确性。
                    if list.is_empty() && start.elapsed() >= std::time::Duration::from_millis(400) {
                        if let Some(j) = job.take() {
                            unsafe { let _ = windows::Win32::Foundation::CloseHandle(j); }
                        }
                        used_job_scan = false;
                        list = cold_descendant_webview2_pids(self_pid);
                    }
                    list
                } else {
                    Vec::new()
                };
                // 已记录的子进程每个周期复核：Chromium 会在启动后把自己的浏览器/渲染/网络进程
                // 重新设回 NORMAL/ABOVE_NORMAL，只提一次会被它改回去，必须持续压回 HIGH。
                boosted.retain(|(pid, h)| unsafe {
                    let cur = GetPriorityClass(*h);
                    if cur == 0 {
                        let _ = CloseHandle(*h);
                        return false;
                    }
                    if cur != HIGH_PRIORITY_CLASS {
                        let _ = SetPriorityClass(*h, HIGH_PRIORITY_CLASS);
                    }
                    let _ = pid;
                    true
                });
                for pid in pids {
                    if boosted.iter().any(|(p, _)| *p == pid) {
                        continue;
                    }
                    unsafe {
                        let h = OpenProcess(
                            PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION,
                            0,
                            pid,
                        );
                        if !h.is_null() {
                            if SetPriorityClass(h, HIGH_PRIORITY_CLASS) != 0 {
                                boosted.push((pid, h));
                            } else {
                                CloseHandle(h);
                            }
                        }
                    }
                }
                if finished {
                    let since = *finished_since.get_or_insert_with(std::time::Instant::now);
                    if since.elapsed() >= std::time::Duration::from_millis(1200) {
                        break;
                    }
                }
                if start.elapsed() >= std::time::Duration::from_millis(15000) {
                    break;
                }
                let sleep_ms: u64 = if !finished && start.elapsed() < std::time::Duration::from_millis(600) {
                    25
                } else {
                    90
                };
                std::thread::sleep(std::time::Duration::from_millis(sleep_ms));
            }
            startup_trace(&format!(
                "cold-prio-watch-done scans={scans} boosted={} job={}",
                boosted.len(),
                if used_job_scan { 1 } else { 0 }
            ));
            // 先还原主进程，再做一次后代收尾扫描（覆盖扫描间隙里新生的子进程）。
            startup_trace("cold-priority-restore-start");
            restore_cold_external_process_priority();
            unsafe {
                for (_, h) in &boosted {
                    let cur = GetPriorityClass(*h);
                    if cur == HIGH_PRIORITY_CLASS || cur == ABOVE_NORMAL_PRIORITY_CLASS {
                        let _ = SetPriorityClass(*h, NORMAL_PRIORITY_CLASS);
                    }
                    let _ = CloseHandle(*h);
                }
                let tail_pids: Vec<u32> = match job {
                    Some(j) => cold_job_process_ids(j)
                        .into_iter()
                        .filter(|p| *p != self_pid)
                        .collect(),
                    None => cold_descendant_webview2_pids(self_pid),
                };
                for pid in tail_pids {
                    let h = OpenProcess(
                        PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION,
                        0,
                        pid,
                    );
                    if !h.is_null() {
                        let cur = GetPriorityClass(h);
                        if cur == HIGH_PRIORITY_CLASS || cur == ABOVE_NORMAL_PRIORITY_CLASS {
                            let _ = SetPriorityClass(h, NORMAL_PRIORITY_CLASS);
                        }
                        let _ = CloseHandle(h);
                    }
                }
            }
            if let Some(j) = job {
                unsafe { let _ = windows::Win32::Foundation::CloseHandle(j); }
            }
            startup_trace("cold-priority-restored");
        });
}

#[cfg(target_os = "windows")]
fn restore_cold_external_process_priority() {
    use windows::Win32::System::Threading::{
        GetCurrentProcess, SetPriorityClass, NORMAL_PRIORITY_CLASS,
    };
    if !COLD_START_PRIORITY_BOOSTED.swap(false, std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    unsafe {
        let _ = SetPriorityClass(GetCurrentProcess(), NORMAL_PRIORITY_CLASS);
    }
}

#[cfg(not(target_os = "windows"))]
fn restore_cold_external_process_priority() {}

#[cfg(target_os = "windows")]
struct ColdThreadPriorityGuard {
    previous: i32,
}

#[cfg(target_os = "windows")]
impl ColdThreadPriorityGuard {
    fn new() -> Self {
        use windows::Win32::System::Threading::{
            GetCurrentThread, GetThreadPriority, SetThreadPriority, THREAD_PRIORITY_HIGHEST,
        };
        unsafe {
            let previous = GetThreadPriority(GetCurrentThread());
            let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
            Self { previous }
        }
    }
}

#[cfg(target_os = "windows")]
impl Drop for ColdThreadPriorityGuard {
    fn drop(&mut self) {
        use windows::Win32::System::Threading::{
            GetCurrentThread, SetThreadPriority, THREAD_PRIORITY, THREAD_PRIORITY_NORMAL,
        };
        unsafe {
            // 恢复为进入前的线程优先级；保存值异常时回落到普通优先级，绝不让主线程长期抢占。
            let restore = if self.previous == 0 {
                THREAD_PRIORITY_NORMAL
            } else {
                THREAD_PRIORITY(self.previous)
            };
            let _ = SetThreadPriority(GetCurrentThread(), restore);
        }
    }
}

#[cfg(target_os = "windows")]
fn launcher_install_root_from_current_exe() -> Option<std::path::PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let version_dir = exe.parent()?;
    let versions_dir = version_dir.parent()?;
    if !versions_dir
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| n.eq_ignore_ascii_case("versions"))
    {
        return None;
    }
    Some(versions_dir.parent()?.to_path_buf())
}

/// 自动更新交棒(Launcher 退出码 42)后下一次启动必须回到隐藏 broker：
/// ① 新版本在交棒前写 `.update-restart-broker` 标记(最可靠)；
/// ② 兼容旧版本(≤1.46.0)未写标记，读安装根 update.log 里 60 秒内的
///    `restart: handoff exit=42` 作为兜底。旧版本更新重启沿用的是老 Run 项
///    透传的 `--minimized`，launch_minimized=false 时会变成普通可见启动、没有
///    broker 预暖池，用户第一次点外链只能冷建 WebView2(实测 4.7~8.2s)。
#[cfg(target_os = "windows")]
fn update_restart_broker_requested() -> bool {
    let Some(root) = launcher_install_root_from_current_exe() else {
        return false;
    };
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    if let Ok(meta) = std::fs::metadata(root.join(".update-restart-broker")) {
        let fresh = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| now.saturating_sub(d.as_secs()) <= 300)
            .unwrap_or(true);
        if fresh {
            return true;
        }
    }
    let log = root.join("update.log");
    let Ok(meta) = std::fs::metadata(&log) else {
        return false;
    };
    if meta.len() > 4_000_000 {
        return false;
    }
    let Ok(text) = std::fs::read_to_string(&log) else {
        return false;
    };
    if let Some(line) = text
        .lines()
        .rev()
        .find(|l| l.contains("restart: handoff exit=42"))
    {
        if let Some(secs) = line
            .trim_start()
            .strip_prefix('[')
            .and_then(|rest| rest.split(']').next())
            .and_then(|s| s.trim().parse::<u64>().ok())
        {
            if now.saturating_sub(secs) <= 60 {
                return true;
            }
        }
    }
    false
}

#[cfg(target_os = "windows")]
fn consume_update_restart_broker_marker() {
    if let Some(root) = launcher_install_root_from_current_exe() {
        let _ = std::fs::remove_file(root.join(".update-restart-broker"));
    }
}

pub fn run() {
    // 退出后补起隐藏待命 broker 的极小中转模式：必须在单实例/Tauri 初始化之前分流。
    #[cfg(target_os = "windows")]
    if maybe_run_broker_successor_helper() {
        return;
    }
    // 第106批:独立看屏侧车走同一可执行文件的隐藏子模式(必须在 Tauri 单实例/窗口构建之前分流)。
    if desktop_watch_daemon::maybe_run_sidecar() {
        return;
    }
    // 2026-12-31(纯冷启动极速):外链冷启动 / 开机 broker 首建期间把本进程提到高于
    // 正常优先级，让 WebView2 冷建脱离高负载下几百个普通进程的排队；8 秒后自动还原。
    #[cfg(target_os = "windows")]
    {
        let boost_args: Vec<String> = std::env::args().collect();
        let is_url_launch = crate::default_browser::url_from_args(&boost_args).is_some();
        let is_minimized_launch = boost_args.iter().any(|a| a == "--minimized");
        let is_broker_launch = boost_args.iter().any(|a| a == "--broker")
            || (is_minimized_launch && update_restart_broker_requested());
        // 2027-01-02(1.52.3 普通启动加载提速):原先只给带 URL 的外链冷启动和 broker 提优先级,
        // 机器高负载时普通双击启动(用户最常用入口)仍按普通优先级排队,主窗 WebView2 冷建被
        // 后台编译/模拟器进程挤到 8~10 秒。普通可见启动同样复用同一提优先级+8 秒自动还原链路。
        let is_interactive_launch = !is_minimized_launch && !is_broker_launch;
        if is_url_launch || is_broker_launch || is_interactive_launch {
            boost_cold_external_startup_priority();
        }
    }
    #[cfg(target_os = "windows")]
    startup_trace("run-start");
    // 2026-11-30 立:显式声明 Per-Monitor V2 DPI 感知,且必须早于任何窗口/WebView 创建。
    //
    // 立因(真机实测):安装版由 installer.nsi 的 `ManifestDPIAwareness PerMonitorV2` 声明,
    // 但 cargo 直接产出的 dev/debug 二进制没有应用清单 → Windows 判定"DPI 不感知",
    // 把 3048×2032/150% 这块屏虚拟化成 2772×1280(逻辑 1848×853),自适应据此推导出
    // 2494×1111 的窗口(比真实可用区小一圈),而 PowerShell 侧 DPI 感知进程量到的是
    // 2516×1124 —— 两边读数对不上,排查时极易误判成"代码算错"。
    // 清单已声明时该调用返回 FALSE(ERROR_ACCESS_DENIED),属预期,不影响启动。
    #[cfg(target_os = "windows")]
    unsafe {
        use windows::Win32::UI::HiDpi::{
            SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2,
        };
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }
    // 2026-12-23:外部唤起(双击关联文件 / 浏览器或别的程序拉起 URL / ihui:// 回跳 / Launcher
    // 透传唤起)时,本进程是被前台程序启动的,先允许已有实例把主窗置前,避免 Windows 前台锁
    // 把 ShowWindow/SetForegroundWindow 降级成只闪任务栏。
    #[cfg(target_os = "windows")]
    {
        let args: Vec<String> = std::env::args().collect();
        let focus_request = std::env::var("IHUI_FOCUS_REQUEST")
            .map(|v| v == "1")
            .unwrap_or(false);
        let external_activation = focus_request
            || file_open_arg(&args).is_some()
            || crate::default_browser::url_from_args(&args).is_some()
            || args.iter().any(|a| a.to_ascii_lowercase().starts_with("ihui://"));
        if external_activation {
            unsafe {
                // 先投一个零位移鼠标事件，让本进程拿到“最后输入”资格，
                // AllowSetForegroundWindow 才真正生效（从脚本/后台拉起时也稳）。
                windows::Win32::UI::Input::KeyboardAndMouse::mouse_event(
                    windows::Win32::UI::Input::KeyboardAndMouse::MOUSEEVENTF_MOVE,
                    0,
                    0,
                    0,
                    0,
                );
                std::thread::sleep(std::time::Duration::from_millis(1));
                let _ = windows::Win32::UI::WindowsAndMessaging::AllowSetForegroundWindow(u32::MAX);
            }
        }
    }
    // G-921(2026-10-19 立):identifier 一律取运行期配置,不得再写死任何一份。
    // `generate_context!()` 携带的就是 tauri-build 编译期合并好的那一份配置
    // (base `tauri.conf.json` ⊕ CLI 经 `TAURI_CONFIG` 传来的 `--config` 覆盖,见
    // tauri-build 2.6.3 `try_build` 里的 `json_patch::merge`),与 single-instance 插件
    // setup 里 `app.config().identifier` 是同一枚值 ⇒ 预检锁名 `{id}-sim`、AppUserModelID、
    // WebView2 目录三者与插件同锁;写死一份的话,给 dev 配独立 identifier 会让预检与插件
    // 劈叉成两把锁(模块头注警告的"守护整体失效")。
    startup_trace("before-generate-context");
    let mut context = tauri::generate_context!();
    startup_trace("after-generate-context");
    // 2026-12-31(生产客户端隔离根治):debug 构建无论由哪个入口编译/启动(包括绕过
    // `tauri.dev.json` 的 `cargo build`、`tauri build --debug`、手工运行验证 exe),运行期
    // 应用标识一律强制改成 dev 标识。必须早于下面的 hidden_startup 判定、日志插件、
    // AppUserModelID、startup_guard::preflight 和 single-instance 插件——否则同锁会向正在
    // 使用的生产客户端发送唤起消息，甚至把它当成残留实例清理。release 构建保持原配置。
    {
        let configured_identifier = context.config().identifier.clone();
        let mut effective_identifier =
            crate::app_identity::effective_identifier(&configured_identifier, cfg!(debug_assertions));
        if crate::app_identity::test_isolation_active() {
            effective_identifier = crate::app_identity::test_isolation_identifier();
        }
        if effective_identifier != configured_identifier {
            context.config_mut().identifier = effective_identifier;
            if crate::app_identity::test_isolation_active() {
                startup_trace("test-identifier-isolated");
            } else {
                startup_trace("debug-identifier-isolated");
            }
        }
    }
    // 2026-12-28(冷启动外链对标 Chrome·硬边界攻坚):应用未运行、直接点网址时,
    // 主窗原来会和停靠浏览器一起冷启并同步拉线上首页(重 JS/资源),把停靠页首脚本
    // 拖到 5.6~10.9s。这里在窗口创建前把主窗初始地址换成随包分发的本地轻量引导页
    // cold-boot.html(只画深色占位并立即上报右侧停靠几何);停靠外链页一开始加载就由
    // finish_cold_external_boot 把主窗切回配置里的线上首页。首页地址取自原配置,
    // 不另写一份字面量。仅带 http/https 外链参数的冷启动生效,普通启动与热唤起零变化。
    {
        let args: Vec<String> = std::env::args().collect();
        let restart_broker_after_update = {
            #[cfg(target_os = "windows")]
            {
                args.iter().any(|a| a == "--minimized") && update_restart_broker_requested()
            }
            #[cfg(not(target_os = "windows"))]
            {
                false
            }
        };
        if crate::default_browser::url_from_args(&args).is_some() {
            if let Some(win) = context
                .config_mut()
                .app
                .windows
                .iter_mut()
                .find(|w| w.label == "main")
            {
                let configured_home = win.url.to_string();
                let _ = COLD_BOOT_HOME_URL.set(configured_home.clone());
                win.url = tauri::WebviewUrl::App("cold-boot.html".into());
                // 2026-12-28(结构性冷启动):冷启动外链创建期即亮主窗，省掉隐藏窗创建后再
                // ShowWindow 的长阻塞；冷启动以外仍保持 visible:false，行为零变化。
                // 2026-12-31(静默根治):调试/测试静默请求优先，绝不允许冷启动外链绕过总闸亮窗。
                win.visible = !silent_launch_requested();
                // 2026-12-28(两段式主窗·结构性攻坚):配置阶段不自动创建标准 WebviewWindow,
                // 改由 setup 最顶部先建纯原生 Window(无 WebView2)并亮窗,再优先把停靠外链页
                // 挂上,最后才把主窗子 webview 挂回同一窗口加载线上首页;托盘/壁纸启动在
                // init_cold_shell_main_window 里回落标准 WebviewWindow。
                win.create = false;
                COLD_EXTERNAL_BOOT_ACTIVE.store(true, std::sync::atomic::Ordering::SeqCst);
                startup_trace("cold-boot-url-switched");
                log::info!("[cold-boot] 冷启动外链：主窗先用本地引导页，待停靠页开始加载再转入 {configured_home}");
            }
        } else if args.iter().any(|a| a == "--broker")
            || restart_broker_after_update
            || hidden_startup_requested_before_app(&context.config().identifier, &args)
        {
            #[cfg(target_os = "windows")]
            if restart_broker_after_update {
                consume_update_restart_broker_marker();
                log::info!(
                    "[hidden-broker] 检测到自动更新交棒重启：本次按隐藏 broker 启动并预暖外链池"
                );
            }
            // 2026-12-30(外链常驻秒开代理):开机自启以 `--broker` 拉起后台待命进程
            // （不再依赖 launch_minimized 偏好），用同一套隐藏 broker 形态：
            // 隐藏纯原生主窗 + 停靠预暖池常驻；用户从浏览器点外链时 Launcher 直接
            // WM_COPYDATA 交给这个已热进程，立即接管预暖页并显形，秒过冷建 WebView2。
            // `--minimized` 仍保留原迁移语义，避免破坏旧 Run 项。隐藏常驻
            // 启动改为两段式纯原生主窗(无主 WebView2):先只把停靠预暖位建成(数百毫秒),
            // 主界面等空闲静默后再后台挂回;这段窗口期点击外链直接接管预暖页并显形。
            if let Some(win) = context
                .config_mut()
                .app
                .windows
                .iter_mut()
                .find(|w| w.label == "main")
            {
                let configured_home = win.url.to_string();
                if let Ok(home_u) = tauri::Url::parse(&configured_home) {
                    crate::cold_preview::preload_for_url_async(&home_u);
                    let prefetch_u = crate::embedded_browser_dock::fast_direct_rewrite_candidate(&home_u)
                        .unwrap_or(home_u);
                    crate::cold_prefetch::start_home_for_url(&prefetch_u);
                }
                let _ = COLD_BOOT_HOME_URL.set(configured_home);
                win.visible = false;
                win.create = false;
                HIDDEN_BROKER_BOOT.store(true, std::sync::atomic::Ordering::SeqCst);
                COLD_EXTERNAL_BOOT_ACTIVE.store(true, std::sync::atomic::Ordering::SeqCst);
                startup_trace("hidden-broker-config-switched");
                log::info!("[hidden-broker] 隐藏常驻启动:改为纯原生主窗 + 停靠预暖优先，主界面空闲后再挂");
            }
        } else if !silent_launch_requested()
            && !args.iter().any(|a| a == "--minimized" || a == "--broker")
            && crate::default_browser::url_from_args(&args).is_none()
            && file_open_arg(&args).is_none()
            && !args
                .iter()
                .any(|a| a.to_ascii_lowercase().starts_with("ihui://"))
        {
            // 2027-01-02(1.52.6 普通冷启动两段式):普通双击不再让 Tauri 在 setup 前同步
            // 建完整 WebView2 主窗（实测占 530~1000ms 才轮到原生窗口/界面）。改为先建
            // 纯原生主窗并立刻亮窗 + 原生三键，再把主界面子 webview 挂上并直连首页。
            if let Some(win) = context
                .config_mut()
                .app
                .windows
                .iter_mut()
                .find(|w| w.label == "main")
            {
                let configured_home = win.url.to_string();
                if let Ok(home_u) = tauri::Url::parse(&configured_home) {
                    crate::cold_preview::preload_for_url_async(&home_u);
                    // 1.52.7: 普通冷启动也极早期并行预取首页关键子资源（HTML/JS/CSS/字体/首屏图），
                    // 与原生窗创建、WebView2 控制器冷建重叠；主界面挂载时 wry 直接内存回包。
                    let prefetch_u = crate::embedded_browser_dock::fast_direct_rewrite_candidate(&home_u)
                        .unwrap_or(home_u);
                    crate::cold_prefetch::start_home_for_url(&prefetch_u);
                }
                let _ = COLD_BOOT_HOME_URL.set(configured_home);
                win.visible = false;
                win.create = false;
                NORMAL_FAST_PLAIN_BOOT.store(true, std::sync::atomic::Ordering::SeqCst);
                startup_trace("normal-fast-plain-switched");
            }
        }
    }
    // 2026-12-31(静默根治·根因):Tauri 的 setup 回调之前就会按配置遍历 app.windows 创建窗口
    // (tauri-2.11.5 app.rs 的 setup 先 `WebviewWindowBuilder::from_config(...).build()?` 再调
    // 用户 setup)。因此只在 setup 里隐藏已经太晚——任何 `--config` 显式写 `visible:true` /
    // `focus:true` / `skipTaskbar:false` 或冷启动外链改写配置,都会先闪出真窗口。
    // 静默总闸必须在 generate_context 之后、Builder 之前把**所有**窗口配置最终压回不可见。
    if silent_launch_requested() {
        let mut forced = 0usize;
        for win in context.config_mut().app.windows.iter_mut() {
            if win.visible || win.focus || !win.skip_taskbar {
                forced += 1;
            }
            win.visible = false;
            win.focus = false;
            win.skip_taskbar = true;
        }
        if forced > 0 {
            log::info!(
                "[silent-launch] 已在窗口创建前强制隐藏 {forced} 个窗口配置(visible=false/focus=false/skipTaskbar=true)"
            );
        }
    }
    let app_identifier = context.config().identifier.clone();
    crate::app_identity::set(&app_identifier);
    if !crate::app_identity::debug_identity_is_safe(&app_identifier, cfg!(debug_assertions)) {
        // debug 构建仍带生产标识：宁可静默拒绝启动，也绝不允许碰生产客户端的单实例锁/数据目录。
        startup_trace("debug-identifier-refused");
        return;
    }
    // 纯冷启动外链：在创建任何窗口/WebView2 之前就并行预解码首屏缓存图并预取首文档 HTML，
    // 让网络/解码等待与窗口、控制器创建重叠（只对自有公开页面生效，失败静默回落）。
    {
        let early_args: Vec<String> = std::env::args().collect();
        if let Some(raw_url) = crate::default_browser::url_from_args(&early_args) {
            if let Ok(parsed) = raw_url.parse::<tauri::Url>() {
                let external_fast_direct =
                    crate::embedded_browser_dock::fast_direct_rewrite_candidate(&parsed).is_some();
                if external_fast_direct {
                    COLD_EXTERNAL_FAST_DIRECT_HINT.store(true, std::sync::atomic::Ordering::SeqCst);
                }
                let target = crate::embedded_browser_dock::fast_direct_rewrite_candidate(&parsed)
                    .unwrap_or(parsed);
                crate::cold_preview::preload_for_url_async(&target);
                crate::cold_prefetch::start_for_url(&target);
                // 并行预取主界面线上首页（与首条外链同一轮极早期起跑）：主界面第二套
                // WebView2 挂载时直接内存回包，省掉 DNS/TLS/首字节的串行等待。
                if let Some(home_raw) = COLD_BOOT_HOME_URL.get() {
                    if let Ok(home_parsed) = home_raw.parse::<tauri::Url>() {
                        let home_final = if external_fast_direct {
                            crate::embedded_browser_dock::fast_direct_rewrite_candidate(&home_parsed)
                                .unwrap_or(home_parsed)
                        } else {
                            home_parsed
                        };
                        crate::cold_prefetch::start_home_for_url(&home_final);
                    }
                }
            }
        }
    }
    // 2026-12-30(三十五压·定位到冷启动最长尾)：外链冷启动**不再**在后台线程做“只建环境
    // 句柄再 drop”的预热。实测这条预热与主线程真实的 add_child 建控制器使用同一 dock-profile，
    // 后台线程 drop 环境后 WebView2 浏览器进程进入退出/重启窗口，主线程恰好在这时创建真实
    // 控制器会同步干等 5~11s（trace 实测 dock-add-child-call→returned 10.7s，而预检快速
    // 结束时高发；预检白等 3s 时反而“碰巧”快）。冷启动外链改为只让主线程保留唯一一份真实
    // 控制器（0.4s 级，见 coldpaint 实测），把后台环境预热留给普通启动路径。
    // 2026-12-13(F-052):主窗由 `tauri.conf.json` 创建、不带 additionalBrowserArgs,
    // 只能靠进程环境把系统代理交给 WebView2。这里在 Builder 之前写入**本进程环境**
    // (不写用户级注册表,避免影响本机其他 WebView2 应用);内置浏览器子 webview 由
    // `embedded_browser::browser_args()` 追加同一代理。未启用系统代理时保持原样。
    //
    // 2026-12-13(起动对标 Chrome):主窗此前只带代理，漏了 `WEBVIEW2_BROWSER_ARGS`
    // 的 V8/缓存/后台任务参数，导致主窗仍在用 256 MB 小堆与 50 MB 缓存。这里统一
    // 以同一份常量起底，再按系统代理追加；子 webview 共用同一份，避免同 profile
    // 参数不一致触发 0x8007139F。
    #[cfg(target_os = "windows")]
    let mut main_env_prewarm_args: Option<String> = None;
    #[cfg(target_os = "windows")]
    if std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none() {
        let mut args = embedded_browser::WEBVIEW2_BROWSER_ARGS.to_string();
        if let Some(proxy) = auto_refresh::system_proxy_url() {
            args.push_str(" --proxy-server=");
            args.push_str(&proxy);
            args.push_str(" --proxy-bypass-list=");
            args.push_str(embedded_browser::PROXY_BYPASS_LIST);
        }
        // 1.52.7: 同时写进 WindowConfig.additional_browser_args，保证 wry 主界面真正拿到
        // 同一份 V8/缓存/后台参数（而非只依赖可能被 wry 默认参数覆盖的环境变量），并与
        // 主环境预热线程的 options 逐字一致（同目录不同参数会 0x8007139F）。
        if let Some(win) = context
            .config_mut()
            .app
            .windows
            .iter_mut()
            .find(|w| w.label == "main")
        {
            win.additional_browser_args = Some(args.clone());
        }
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", &args);
        let _ = MAIN_PREWARM_ARGS.set(args.clone());
        main_env_prewarm_args = Some(args);
    }
    // 2026-11-20 立(自动更新根治):必须先于任何 reqwest Client 构造清掉空值代理环境变量,
    // 否则 tauri-plugin-updater 的默认 Client 会在 build() 阶段被 `Proxy::all("")` 毒死,
    // 更新请求零发出且只报一句不可解释的 "update failed"。详见函数头注。
    let _ = sanitize_blank_proxy_env();
    // 2026-11-21 立(前端更新链根治):清掉空值代理后,若进程环境里仍无代理而系统开了 WinINET
    // 代理,则把系统代理写进 HTTP_PROXY/HTTPS_PROXY —— tauri-plugin-updater 的默认 Client
    // (远程页 useUpdater 走的正是它)只认环境变量,不认 WinINET,不写就会直连超时、把
    // 「Rust 链已装好」说成「更新失败」。详见函数头注。
    #[cfg(windows)]
    if let Some(p) = sync_system_proxy_env() {
        let _ = SYNCED_PROXY_ENV.set(p);
    }
    // 2026-09-02 修复:显式固定进程级 AppUserModelID,使 Windows 通知区(系统托盘)
    // 图标的"显示/隐藏"记忆在 dev 重编译 / 发布更新 / 安装版之间保持一致。
    // 根因:Tauri 2.11 不会为进程设置 AppUserModelID,Windows 改用 exe 路径自动派生,
    // dev(target/debug/ihui-desktop.exe) 与安装版/更新版路径不同 → 被当成不同应用
    // → 托盘显隐记忆每次重置、图标被丢进隐藏溢出区。
    // 2026-09-02 修订:从 setup 前移到 run() 顶部——MS 要求该调用早于进程内任何窗口
    // 创建,而 Tauri 在 setup 之前就已按 tauri.conf.json 创建 main 窗口。
    // 注:winapi 0.3.9 与 Tauri 2.11 均未导出该 API,改用已在依赖树中的 windows-sys 调用。
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID;

        let wide: Vec<u16> = std::ffi::OsStr::new(&app_identifier)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        unsafe {
            let _ = SetCurrentProcessExplicitAppUserModelID(wide.as_ptr());
        }
    }
    // 2026-09-27 立:启动守护——在 Builder 之前探测/清理挂死或僵尸的旧实例,
    // 根治"双击打不开"(tauri-plugin-single-instance 2.4.3 无超时 SendMessage +
    // 隐藏窗口缺失时放行两个缺陷的组合,详见 startup_guard.rs 模块头注)。
    // 必须早于 tauri::Builder:此刻本进程还没建任何窗口,清理旧实例不会误伤自己。
    // 2026-10-21(票 L7220 P1)补第二枚入参:落账那一行要写进**插件那本日志**,而预检
    // 阶段没有 AppHandle、拿不到 `app.path().app_log_dir()`,只能由这里把同一枚文件名
    // 常量注入下去 —— 在 startup_guard 里再写一遍字面量就是第二个真相源。
    startup_trace("before-preflight");
    startup_guard::preflight(&app_identifier, APP_LOG_FILE_STEM);
    startup_trace("after-preflight");
    // 2027-01-02(1.52.5 普通启动/隐藏 broker 共用直连入口探测):放在 preflight 之后 ——
    // 重复点击图标若直接拉起 ihui-app,preflight 会先移交已有实例并退出,不再白吃 250ms 探测；
    // 冷启动正常路径与隐藏 broker 启动路径则一次性探测 fast.aizhs.top:8443 可达性:
    //  · 普通可见启动(非外链)命中即把主窗初始 URL/UA 改写为 fast 直连（1.52.4 行为）;
    //  · 隐藏 broker 命中则只记 FAST_DIRECT_HOME_READY,供空闲预挂主界面时同走直连。
    #[cfg(target_os = "windows")]
    {
        let probe_args: Vec<String> = std::env::args().collect();
        let is_url_launch = crate::default_browser::url_from_args(&probe_args).is_some();
        let is_hidden_broker = crate::hidden_broker_boot_active();
        if !is_url_launch
            && !silent_launch_requested()
            && (is_hidden_broker || !crate::cold_external_boot_active())
        {
            let fast_ready = crate::embedded_browser_dock::fast_direct_reachable(250);
            FAST_DIRECT_HOME_READY.store(fast_ready, std::sync::atomic::Ordering::SeqCst);
            if fast_ready && !crate::cold_external_boot_active() {
                if let Some(win) = context
                    .config_mut()
                    .app
                    .windows
                    .iter_mut()
                    .find(|w| w.label == "main")
                {
                    let target = match &win.url {
                        tauri::WebviewUrl::External(u) => {
                            crate::embedded_browser_dock::fast_direct_rewrite_candidate(u)
                        }
                        _ => None,
                    };
                    if let Some(fast) = target {
                        win.url = tauri::WebviewUrl::External(fast);
                        let base_ua = win.user_agent.clone().unwrap_or_else(|| {
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string()
                        });
                        if !base_ua.contains("IHUI-DESKTOP-DIRECT") {
                            win.user_agent = Some(format!("{base_ua} IHUI-DESKTOP-DIRECT"));
                        }
                        startup_trace("run-home-fast-direct");
                    }
                }
            }
        }
    }
    // 2026-12-30(三十五压·消除自撞锁长尾)：停靠环境保活预热必须在 preflight **之后** 才起。
    // 此前放在 `before-preflight` 之前：后台 WebView2 浏览器进程 100ms 内就会握住
    // dock-profile/EBWebView/lockfile，紧接着 preflight 把它当成「上次强杀留下的孤儿」清掉，
    // 再白等 1s 锁释放，既把启动拖慢约 1.9s，又让主线程随后 add_child 失去热环境、高负载下
    // 冷建控制器长达数秒（broker 首次预暖就绪窗口被拉长到十几秒，用户这期间点外链必慢）。
    // 先让 preflight 在无锁的干净态瞬间完成，再起保活环境预热，与 Builder/主窗创建并行。
    #[cfg(target_os = "windows")]
    if crate::cold_external_boot_active() {
        let early_args: Vec<String> = std::env::args().collect();
        let hidden_broker = crate::hidden_broker_boot_active();
        let visible_url_launch = !hidden_broker
            && crate::default_browser::url_from_args(&early_args).is_some()
            && !early_args.iter().any(|a| a == "--minimized");
        // 1.52.9: 隐藏 broker 的停靠外链池已改为主界面就绪后再建，登录自启阶段不再
        // 同时拉起主界面和停靠两套 WebView2 环境互抢 CPU；停靠环境预热随池子延后启动。
        if visible_url_launch {
            let _ = crate::embedded_browser_dock::spawn_dock_environment_prewarm_early(
                &app_identifier,
            );
        }
    }
    // 2026-11-15 立(H 类 防孤儿+验签):主进程挂 kill-on-close 作业,此后所有后代
    // 默认继承,主进程退出关闭作业句柄时内核 TerminateJobObject 清整棵进程树。
    // 降级:建作业失败只记日志,不阻断启动(失去自动清树保险但不拒启)。
    //
    // ⚠️ 2026-11-18 修(BUG:装上即静默 exit 0、连日志插件的 setup 都活不到):
    // 原写法把绑定塞进 `#[cfg(windows)] { let _orphan_guard = …; }` 这个**块**作用域,
    // 注释却写着"故意不 move:让 OrphanGuard 在整个 run() 函数生命周期内存活" ——
    // 实现只活到那个右大括号。`OrphanGuard` 的字段是 `JobObject`,其 `Drop` 会
    // `CloseHandle`(见 terminal_session.rs),而本作业带
    // `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` ⇒ **关句柄 = 内核立刻终止组内全部进程**
    // (组里只有自己,即自杀),终态 exit 0、无窗口、无日志,与"双击毫无反应"同形。
    // 正解:绑定必须落在 `run()` 的**函数作用域**(下面的 `let` 语句,不再包块),
    // 这样它活到函数返回;退出时才由 Drop 触发整树清理 —— 那正是本机制要的时机。
    // 形状由 lib.rs 的 `orphan_guard_scope_tests` 钉住(不许再包进任何 `{}`)。
    #[cfg(target_os = "windows")]
    let _orphan_guard = orphan_guard::install();
    startup_trace("after-orphan-guard");
    // 1.52.7/1.52.9(极致冷启动/常驻热壳):普通两段式与隐藏 broker 都在纯原生主窗
    // 创建前并行预热主界面 WebView2 环境（同 user-data 目录、同参数），隐藏 broker
    // 的预挂主界面从此也直接复用热环境，砍掉环境冷启那一段。
    #[cfg(target_os = "windows")]
    if normal_fast_plain_boot_active() || hidden_broker_boot_active() {
        if let Some(args) = main_env_prewarm_args.clone() {
            if crate::embedded_browser_dock::spawn_main_environment_prewarm_early(
                &app_identifier,
                args,
            ) {
                startup_trace("main-env-prewarm-start");
            }
        }
    }
    // 2026-07-26 立:启动时清理 WebView2 缓存(Windows),彻底杜绝桌面端样式不同步问题
    // - 用户反馈"样式没同步":web dev 已更新,但 Tauri WebView2 缓存了旧 CSS chunk
    // - 2026-09-25 收窄:旧写法是 `remove_dir_all(EBWebView)`,而 `cfg(dev)` **确实会被编译**
    //   (`tauri-build` 输出 `cargo:rustc-cfg=dev`,已在构建日志里回读到),所以每次 `tauri dev`
    //   启动都在删用户的 WebView2 数据树(登录态 / 本地会话 / 已加密的 ihui-chat 信封一并没了)。
    //   现在只删缓存白名单,样式同步所需的"重新取 chunk"照样成立,数据目录一律保留。
    // - 仅 dev 模式生效(release 模式加载 frontendDist 静态产物,不需要清缓存)
    #[cfg(all(dev, target_os = "windows"))]
    {
        if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
            let webview_root = std::path::Path::new(&local_app_data)
                .join(&app_identifier)
                .join("EBWebView");
            if webview_root.is_dir() {
                match clear_webview_caches(&webview_root) {
                    Ok((cleared, skipped)) => log::info!(
                        "[desktop] dev 启动清理 WebView2 缓存:删除 {} 个缓存目录,保留 {} 个数据目录",
                        cleared,
                        skipped.len()
                    ),
                    Err(e) => log::warn!("[desktop] dev 启动清理缓存被拒:{}", e),
                }
            }
        }
    }
/// 1.51.6：主界面 Finished 的两段非首帧必需页内脚本（营销页静置降耗 CSS + 首屏错误边界自愈）
/// 抽成单函数：普通启动同步执行；冷启动撤预览窗口期由后台线程延后投递，避免同步 eval 堵住主线程。
fn inject_main_post_load_scripts<R: tauri::Runtime>(wv: &tauri::Webview<R>) {
                    // 2026-12-13 静置降耗：首页营销装饰动画（状态点/跑马灯/章节呼吸）
                    // 逐帧唤醒合成器，实测单核 20%+。样式由桌面端兜底注入，绕开 CDN
                    // 对同名 CSS chunk 的一年 immutable 缓存，页面更新后立即生效。
                    let _ = wv.eval(CALM_MARKETING_CSS_JS);
                    // 2026-12-15(李总实报·崩溃页,CDP 实证):
                    // 站点 Service Worker 把 12-13 那版核心/静态资源(ihui-core-c34-20261213-1655)
                    // 一直端给 WebView,而线上 HTML 已经换成新 chunk 名 ⇒ 新旧错配 ⇒
                    // 客户端在 hydration 抛错被站点 global-error 接住("应用发生严重错误")。
                    // 实测:只 reload 无效(SW 仍吐旧缓存);注销 SW + 清 caches + 硬刷新即恢复。
                    // 自愈一次:渲染完成 6s 仍在错误边界 ⇒ 注销 SW/清 caches 后无 hash 重载。
                    // sessionStorage 打标防循环;正常页面零副作用。
                    // 2026-12-17 对标 Chrome(运行时流畅度):探测从 innerText 换成 textContent ——
                    // innerText 每次都强制一次布局(大 React 树下 10ms 级),20 拍等于白白顿 20 次;
                    // textContent 只读文本树、不碰布局,判「错误边界文案在不在」完全够用。
                    log::info!("[selfheal] 注入首屏自愈脚本 label=main");
                    let _ = wv.eval(
                        r#"(function(){try{var K='ihui-selfheal-sw-2';var n=0;console.log('[ihui] selfheal armed '+Date.now());var iv=setInterval(function(){try{n++;var t=(document.body&&document.body.textContent)||'';if(t.indexOf('\u5e94\u7528\u53d1\u751f\u4e25\u91cd\u9519\u8bef')<0){if(n>=20){clearInterval(iv);console.log('[ihui] selfheal idle, no error boundary')}return}clearInterval(iv);var c=parseInt(sessionStorage.getItem(K)||'0',10);if(c>=2)return;sessionStorage.setItem(K,String(c+1));console.warn('[ihui] 首帧落进错误边界,遮罩后带缓存绕过参数重载 count='+(c+1));try{var ov=document.createElement('div');ov.setAttribute('data-ihui-selfheal','1');ov.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#0b0b0f;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;color:#8b8b93;font:14px/1.6 "HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:.02em';ov.innerHTML='<div style=\"width:22px;height:22px;border:2px solid #2a2a33;border-top-color:#5ac8fa;border-radius:50%;animation:ihs .8s linear infinite\"></div><div>\u6b63\u5728\u6062\u590d\u754c\u9762\u2026</div>';var st=document.createElement('style');st.textContent='@keyframes ihs{to{transform:rotate(360deg)}}';document.head.appendChild(st);document.body.appendChild(ov)}catch(e){}var go=function(){location.replace(location.origin+'/?_ihui_r='+Date.now())};try{var p=(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations)?navigator.serviceWorker.getRegistrations():Promise.resolve([]);p.then(function(rs){return Promise.all((rs||[]).map(function(r){return r.unregister()}))}).then(function(){return (window.caches&&caches.keys)?caches.keys():[]}).then(function(ks){return Promise.all((ks||[]).map(function(k){return caches.delete(k)}))}).then(go).catch(go)}catch(e){go()}}catch(e){}},1200)}catch(e){}})();"#,
                    );
}

/// 2027-01-02(1.52.6 普通启动首屏预览缓存):正常启动首页加载完成后延迟抓一张主界面
/// 截图写入 cold_preview 缓存（index.jpg），下一次普通冷启动在纯原生主窗亮起时即可先
/// 显示这张上一屏真实界面，真实 WebView2 加载完成后无缝撤掉预览，不再经历数百毫秒空窗。
#[cfg(target_os = "windows")]
static NORMAL_PREVIEW_CAPTURE_SCHEDULED: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

fn schedule_normal_main_preview_capture(app: &tauri::AppHandle, page_url: &str) {
    #[cfg(target_os = "windows")]
    {
        if !normal_fast_plain_boot_active() {
            return;
        }
        let Ok(url) = tauri::Url::parse(page_url) else { return };
        if crate::cold_preview::preview_key(&url).is_none() {
            return;
        }
        if NORMAL_PREVIEW_CAPTURE_SCHEDULED.swap(true, std::sync::atomic::Ordering::SeqCst) {
            return;
        }
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(2600)).await;
            let Some(wv) = app.get_webview("main") else { return };
            match crate::embedded_browser_dock::capture_webview_jpeg(&wv).await {
                Ok(shot) => {
                    let Some(b64) = shot.get("data").and_then(|v| v.as_str()) else { return };
                    use base64::Engine as _;
                    let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64) else { return };
                    if crate::cold_preview::save_screenshot(&url, &bytes) {
                        startup_trace("normal-preview-cached");
                    }
                }
                Err(e) => log::debug!("[normal-fast] 预览截图跳过: {e}"),
            }
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, page_url);
    }
}

    tauri::Builder::default()
        // ⚠️ 2026-10-16 修「启动后左上 logo / 右上窗控隔好久才出来」(用户报):
        // 主窗 visible:false 创建,点亮原先挂在 auto_refresh 探活落定 —— 探活只证后端
        // 活,此刻远程首页往往才开始加载,窗口亮起后网页 chrome(logo/窗控,
        // decorations:false 下全部由网页绘制)还要等页面 JS/渲染,慢则数秒。
        // 改为「主文档加载完成(PageLoadEvent::Finished)即亮」—— DOM 就绪,chrome
        // 第一帧可见。配套:①auto_refresh 在线分支的 show 已摘除(探活只落在线态);
        // ②setup 15s 硬超时兜底,页面卡死/探活挂起也绝不黑窗;③离线分支切本地兜底页
        // 后照旧 show,双保险。三路都尊重 STARTUP_START_HIDDEN(先进托盘/--minimized)。
        // on_page_load 是 app 级 Builder API(2.11 实例侧无此方法),须按 label 过滤主窗。
        .on_page_load(|wv, payload| {
            let label = wv.label().to_string();
            // 2026-12-15(首屏 global-error 根治·最后一层):在文档**开始**解析时就装全局容错。
            // 桌面壳的 IPC 通道在 Windows 上是 `http://ipc.localhost`,主窗是 https 页面,
            // 首帧那一次 fetch 即便被混合内容拦掉,也不该让整页掉进站点错误边界 ——
            // 这类"可选能力失败"必须被吞掉,而不是把主界面一起带走。
            // 只过滤 fetch/ipc 失败,其他错误照常冒泡(不掩盖真实 bug)。
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Started) {
                if label == "main" {
                    startup_trace("page-load-started");
                    let _ = wv.eval(FIRST_PAINT_GUARD_JS);
                    // 2027-01-01(卡死根治):隐藏停靠预暖池不再在主文档 Started 时抢建。
                    // 以前这里一进 Started 就让后台线程连续建 8 个隐藏 WebView2，生产日志实测
                    // add_child 单枚堵主线程 13~54s，叠加截屏覆盖层预热(24.6s)，首屏期窗口
                    // 模板/H TML 关闭按钮的 IPC 全排不上主线程，表现为「程序卡死关不了」。
                    // 现在改到主页面 Finished 之后静默 3s 再建，且池深降为 2（见 Finished 分支）。
                }
                // 2026-12-28(启动响应对标 Chrome):这里不能再 `return` —— 下面就是
                // 「Started|Finished 都点亮主窗」分支(注释写明导航开始即点亮,冷启动从 5s
                // 收到 1s 级)。历史早退让主窗只剩 Finished 一条路,真机实测线上首页资源
                // 在忙时 50s 才 Finished,窗口整段不出现;让 Started 继续落到点亮分支,
                // 主文档一开始导航就按记忆几何亮窗(先出界面,资源继续加载)。
            }
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                if label == "main" {
                    startup_trace("page-load-finished");
                }
                // 2026-10-21 立(票 L7220 P3):主文档加载完成 ⇒ 置位"这一轮界面真的渲染过"。
                // 置位点必须在下面那条 `STARTUP_START_HIDDEN` 早退**之前**:先进托盘的启动
                // 一样会加载页面,而健康门判的是"webview 活着没有",与可见性无关 —— 放在
                // 早退之后,等于让所有"启动后进托盘"的用户永远处在无门状态(那正是本票要
                // 消灭的静默半启动人群)。第二次及以后的导航(离线兜底页/热刷新/错误页自愈)
                // 同样置位:判据是"加载完成过",不是"首次加载成功",后者在断网冷启动下会
                // 把健康应用误杀(实测离线那一支约 24–30s 导航到 offline 页,同样落这里)。
                if label == "main" {
                    MAIN_PAGE_READY.store(true, std::sync::atomic::Ordering::SeqCst);
                    crate::cold_preview::on_main_page_finished();
                    if normal_fast_plain_boot_active() {
                        crate::cold_preview::on_dock_first_finished();
                        schedule_normal_main_preview_capture(wv.app_handle(), payload.url().as_str());
                    }
                    let cold_handoff_pending = crate::cold_preview::show_overlay_active();
                    if cold_handoff_pending {
                        // 1.51.6(撤预览再压·空出主线程):1.51.5 实测 both-ready→hidden 间隔 108ms，
                        // 其中约 70ms 不是撤预览本身，而是这里的两个同步 eval 把主线程堵到撤预览消息
                        // 排不上队。冷启动预览尚在时把这两段延后 160ms 由后台线程投递，主线程先撤预览，
                        // 用户看到并点到真实界面时脚本随后静默装入，不影响首帧。
                        let app_post = wv.app_handle().clone();
                        let _ = std::thread::Builder::new()
                            .name("ihui-cold-postload-inject".into())
                            .spawn(move || {
                                std::thread::sleep(std::time::Duration::from_millis(160));
                                if let Some(main_wv) = app_post.get_webview("main") {
                                    startup_trace("main-postload-scripts-deferred-start");
                                    inject_main_post_load_scripts(&main_wv);
                                    startup_trace("main-postload-scripts-deferred-done");
                                }
                            });
                        startup_trace("main-postload-scripts-deferred-schedule");
                    } else {
                        inject_main_post_load_scripts(&wv);
                    }
                }
                // 2027-01-01(卡死根治):普通可见启动的外链预暖池改到主页面 Finished 之后
                // 静默 3s 再建(池深 2)。带外链/深链/本地文件参数的启动不预暖，它们走自己的
                // 打开链路；隐藏常驻(--minimized)由 setup 末尾单独调度，不受这里影响。
                // 每次 Finished 都会到这里，schedule 内部已有「池满/正在建就早退」幂等保护。
                if !STARTUP_START_HIDDEN.load(std::sync::atomic::Ordering::SeqCst) {
                    let launch_args: Vec<String> = std::env::args().collect();
                    let has_external = crate::default_browser::url_from_args(&launch_args).is_some()
                        || crate::file_open_arg(&launch_args).is_some()
                        || launch_args
                            .iter()
                            .any(|a| a.to_ascii_lowercase().starts_with("ihui://"));
                    if !has_external {
                        crate::embedded_browser_dock::schedule_idle_external_prewarm_later(
                            wv.app_handle().clone(),
                            3000,
                        );
                    }
                }
                if label == "main" || label == "admin" {
                    // 2026-10-18 立 / 2026-10-26 改判序:深浅以**网页上报**为准(前端切主题会
                    // invoke set_caption_button_theme),没上报过才按 URL 粗判(离线兜底页 /
                    // 壳占位页深底白字、线上首帧浅顶栏深字),在窗口点亮前完成首帧即正确。
                    // 改判序的因:此前每次 page_load 都无条件按 URL 粗判覆盖,而线上
                    // https://aizhs.top 恒被判成浅顶栏 ⇒ 用户切暗色后原生侧仍把深字画在深底上
                    // (实拍"暗色模式下这几个按钮根本看不清"),且刷新会把自己上报过的值冲掉。
                    if label == "main" { startup_trace("finished-theme-start"); }
                    window_chrome::apply_theme_on_page_load(&label, payload.url().as_str());
                    if label == "main" { startup_trace("finished-theme-done"); }
                    // 仅在 Rust 侧确认原生窗控(自绘 overlay)已启用时隐藏
                    // HTML 按钮(创建失败则保留网页按钮兜底,不能两边都没有)。
                    if window_chrome::native_controls_active(&label) {
                        if label == "main" { startup_trace("finished-hide-html-start"); }
                        let _ = wv.eval(window_chrome::HIDE_HTML_WINDOW_CONTROLS_JS);
                        if label == "main" { startup_trace("finished-hide-html-done"); }
                    }
                }
            }
            if std::sync::atomic::AtomicBool::load(
                &STARTUP_START_HIDDEN,
                std::sync::atomic::Ordering::SeqCst,
            ) {
                return;
            }
            if label != "main" {
                return;
            }
            if matches!(
                payload.event(),
                tauri::webview::PageLoadEvent::Started | tauri::webview::PageLoadEvent::Finished
            ) {
                if let Some(win) = wv.app_handle().get_webview_window("main") {
                    log::info!("[window-show] site=page_load_started_or_finished trigger=导航开始即点亮(不再等整页 Finished,冷启动从 5s 收到 1s 级)");
                    // 2026-12-28(外链冷启动)：本地引导页阶段已由 setup 早期亮窗工作线程负责
                    // 显示主窗，这里再调一次 win.show() 会在主线程上叠一次 ShowWindow，实测与
                    // 早期亮窗并发争抢把建停靠宿位/建标签堵住；引导阶段跳过，窗口已可见后也跳过。
                    if !crate::cold_external_boot_active()
                        && !win.is_visible().unwrap_or(false)
                    {
                        // 先套好这台显示器的记忆再点亮,避免首帧闪一下再跳尺寸/位置。
                        settle_before_show(&win);
                        let _ = win.show();
                    }
                }
            }
        })
        // 结构化日志(写文件 %LOCALAPPDATA%\com.ihui.desktop\logs\ + 控制台)
        // 2026-07-29: 替代裸 println!/eprintln!,线上问题可追溯 + 设置项可一键导出
        // 12546(2026-09-28):上一版只有 .level(Info) 而**没声明任何 target** —— 本行注释
        // 说的"写文件"从未成立(实测本机无任何 desktop 日志文件),"卡死但不退出"这类事后
        // 只能靠读 runtime 源码定性(台账 12546 的立因)。现把注释兑现:显式两 target,
        // Webview(开发控制台)+ LogDir(插件原生写文件 target,append 打开);GUI 进程禁止 Stdout/Stderr。
        // 落点与依据:LogDir = tauri app_log_dir ⇒ Windows 解析为
        // %LOCALAPPDATA%\com.ihui.desktop\logs\ihui-desktop.log(identifier 见
        // tauri.conf.json)。§15b 复核(2026-10-25/票 L7645):该目录在本机是 junction,
        // 实落 G:\IHUI-AI\.DevEnv\cache\userhome\appdata-local-com.ihui.desktop\logs,
        // 即 §15b 批准的 DevEnv 缓存根(2026-09-30 由 G:\DevEnv 同卷搬入仓内 .DevEnv,
        // G-50/G-158;.gitignore:593 已整根忽略),不新增项目外落点。
        // 插件 2.9.0 源码考据详见 log_retention.rs 头注。2026-10-07 勘误:旧注
        // "与崩溃现场 crash-*.log 同根(com.ihui.ai/logs)"是误读 —— crash handler 落
        // %APPDATA%\com.ihui.ai\logs,与本日志根分属两个 hive + 两个 identifier,不同根。
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .targets([
                    // debug 构建也改成 windows GUI 子系统后没有控制台可写；
                    // 日志统一走 Webview 与 LogDir，避免向不存在的 Stdout 句柄写入。
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Webview),
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir {
                        // 2026-10-21(票 L7220 P1):文件名取 `APP_LOG_FILE_STEM` 单源 ——
                        // 预检那一行落账写的是同一本册子,两处各写一遍字面量必然漂移。
                        file_name: Some(APP_LOG_FILE_STEM.into()),
                    }),
                ])
                // G-379/G-407/G-774,2026-10-07:默认 KeepOne 在文件超限时直接
                // remove_file 主日志(插件源码 :237-239),历史=0、无保留期。改
                // KeepSome:超限走 fs::rename 把整卷改名 ihui-desktop_<时间戳>.log
                // (rename 保留 mtime,避开上游 copyFileSync 改 mtime 的陷阱);
                // 保留份数唯一出处是 log_retention::KEEP_ARCHIVES,年龄/总量裁剪
                // 在 log_retention 模块(setup 期跑一次)。
                .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepSome(
                    log_retention::KEEP_ARCHIVES,
                ))
                .build(),
        )
        // 2026-09-17 薄壳化配套:离线兜底页协议。断网时 auto_refresh 模块将 main 窗口
        // 导航到 http://offline.localhost/index.html(此 handler 返回内嵌 HTML),
        // 恢复后自动切回线上前端。Windows 自定义协议 URL 形如 http://<scheme>.localhost/。
        // 2026-11-12 分级:默认分支由 render_offline_page() 按进程内探针结果替换占位符
        // 渲染,首页文案随 Unreachable / ServerError / GateDenied 分级;/retry 分支置位
        // "立即探活"后 302 回离线页(不直接跳线上前端,避免网络未恢复落 chrome-error://
        // 白页)。导航 URL 主体仍是 http://offline.localhost/index.html,以守住形状锁;
        // 明暗主题只追加 ?theme=light|dark,并由 /retry 原样带回。
        .register_uri_scheme_protocol("offline", |_ctx, request| {
            let path = request.uri().path();
            let theme = crate::auto_refresh::resolved_offline_theme(request.uri().query());
            if path == "/retry" {
                // 立即重新检测:置位标志让常驻循环跳过 30s 等待,再 302 回离线页。
                // 不直接 302 到线上前端 —— 网络未恢复时会落 chrome-error:// 且离线态不会
                // 重新切回兜底页,用户会卡在白页。恢复仍由 auto_refresh 的恢复分支导航。
                // 主题必须随重试请求保留,否则重试一次会回到另一档配色。
                crate::auto_refresh::request_immediate_probe();
                return tauri::http::Response::builder()
                    .status(tauri::http::StatusCode::FOUND)
                    .header(
                        tauri::http::header::LOCATION,
                        crate::auto_refresh::offline_retry_url(theme),
                    )
                    .header("Cache-Control", "no-store")
                    .body(Vec::<u8>::new())
                    .expect("offline protocol: 302");
            }
            if let Some(font_name) = path.strip_prefix("/fonts/") {
                return match crate::embedded_browser_dock::offline_font_bytes(font_name) {
                    Some(bytes) => tauri::http::Response::builder()
                        .status(200)
                        .header("Content-Type", "font/woff2")
                        .header("Cache-Control", "no-store")
                        .header("Access-Control-Allow-Origin", "*")
                        .body(bytes.to_vec())
                        .expect("offline protocol: font"),
                    None => tauri::http::Response::builder()
                        .status(tauri::http::StatusCode::NOT_FOUND)
                        .header("Content-Type", "text/plain; charset=utf-8")
                        .header("Cache-Control", "no-store")
                        .body(b"not found".to_vec())
                        .expect("offline protocol: font 404"),
                };
            }
            tauri::http::Response::builder()
                .status(200)
                .header("Content-Type", "text/html; charset=utf-8")
                .header("Cache-Control", "no-store")
                .body(crate::auto_refresh::render_offline_page(theme).into_bytes())
                .expect("offline protocol: static html")
        })
        // single-instance 必须在 plugin chain 最前,防止多开 + 唤起已有窗口
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            crate::startup_trace("single-instance-callback");
            // 2026-10-13 立(用户实测:浏览器授权完,桌面端永远"没反应"):壳在运行时,浏览器的
            // ihui:// 回跳由 OS 拉起第二实例转发 argv —— deep-link 插件 2.4.9 的 on_open_url
            // 只覆盖冷启动/自身注册路径,**不会**消费第二实例的 argv;旧实现把 _argv 原样丢弃,
            // 运行中收到的所有深链全被吞(日志只见 single_instance 唤起,无一条 deep-link 抵达)。
            // 现把 ihui:// 条目喂给与 on_open_url 同一个 dispatch_deep_links(闸门/去重/pending
            // 队列/唤起全复用);非深链参数维持只唤起。
            // 默认浏览器拉起：`--ihui-url <url>` 或系统透传的 http/https。
            // 走右侧工作区浏览器标签（不弹独立浏览器窗口）。
            // 2026-12-15:文件关联。双击文件 → Launcher 原样透传路径 → 这里单独接住,
            // 转 ihui://open-file 交给前端。**不能**落进下面的 url_from_args ——
            // 那条分支是「用内置浏览器开标签」,拿本地路径去开必然失败。
            if let Some(file) = file_open_arg(&argv) {
                dispatch_file_open(app, &file);
                return;
            }
            if let Some(url) = crate::default_browser::url_from_args(&argv) {
                // 2026-12-29(外链秒开二十八压·主线程同步快路径):单实例回调本身就在
                // 主线程(WndProc 内同步执行)。热态(预暖就绪+几何已量过)时直接在这里
                // 完成接管/摆位/导航入队/亮窗线程拉起，再把收尾丢回异步线程，省掉
                // “spawn 异步任务 → 跨线程唤醒 → wv.navigate 再排队”的层层调度；
                // 任一前提不满足或快路径失败都原样落回既有异步路径，行为不变。
                // 隐藏 broker 没有主前端可等：即使 cold_external_boot_active 常真，也必须
                // 走常驻外链接收线程的热路径，不能落到 Normal 异步路径去等建标签闸门
                //（预暖池补位正占着闸门时会被拖慢数秒）。
                if EXTERNAL_URL_READY.load(std::sync::atomic::Ordering::SeqCst)
                    && (!cold_external_boot_active() || hidden_broker_boot_active())
                {
                    // 2026-12-29(外链秒开三十二压·WndProc 零业务逻辑):单实例回调运行在
                    // 主线程窗口过程内，任何状态锁/解析/落位/线程拉起都会直接扣住消息泵。
                    // 这里只把 URL 塞进常驻接收线程的无界队列就立刻返回，launcher 的同步
                    // WM_COPYDATA 也随之中断；解析→接管预暖→落位→导航→亮窗→收尾全在
                    // 常驻 OS 线程完成。仅当队列不可用时才退回旧内联快路径。
                    if crate::embedded_browser_dock::submit_external_url_to_intake(
                        app,
                        url.clone(),
                    ) {
                        return;
                    }
                    if let Some(result) =
                        crate::embedded_browser_dock::try_open_link_inline_fast(app, url.clone())
                    {
                        match result {
                            Ok(_) => return,
                            Err(e) => {
                                log::warn!(
                                    "[default-browser] 主线程快路径打开链接失败，落回异步路径: {e}"
                                );
                            }
                        }
                    }
                }
                // 2026-12-28: 唤起主窗统一交给 open_link 开头做一次即可，单实例回调里
                // 不再重复 reveal（真机实测重复 show/focus 各阻塞一段，合计约 1s）。
                // 启动未完成时先入队，setup 收尾后再建标签，避免和主窗初始化抢主线程。
                open_external_url_when_ready(app, url);
                return;
            }
            let deep_links: Vec<String> = argv
                .iter()
                .filter(|a| a.to_ascii_lowercase().starts_with("ihui://"))
                .cloned()
                .collect();
            if !deep_links.is_empty() {
                log::info!(
                    "[deep-link] 单实例转发:第二实例 argv 携带 {} 条深链,走 dispatch_deep_links",
                    deep_links.len()
                );
                dispatch_deep_links(app, &deep_links);
                return;
            }
            reveal_main_window(
                app,
                "single_instance",
                "第二个实例被拉起 ⇒ 插件把已有主窗口唤起(可由双击图标/文件关联/自启重复触发)",
            );
        }))
        // 外链冷启动预热：单实例判定之后、主窗创建之前先起后台 WebView2 环境预热，
        // 让停靠浏览器进程与主窗 WebView2 并行初始化（只对带 http/https URL 的唤起生效）。
        .plugin(
            tauri::plugin::Builder::<tauri::Wry>::new("dock-env-prewarm")
                .setup(|app, _api| {
                    #[cfg(target_os = "windows")]
                    {
                        // 2027-01-02(1.52.2 普通启动卡顿根治):普通启动这里不再抢在主窗创建前
                        // 同步起停靠 WebView2 环境预热。实测普通启动时这条预热与主窗 WebView2
                        // 控制器/脚本注入并发争抢运行时，wry-ipc-done 一次阻塞 6.7s、窗口 8.2s
                        // 才出来；改为 setup 结束主窗已建后静默 2.5s 再后台预热（见 setup 末尾），
                        // 既不抢首屏主线程，也保留 External 外链的停靠环境预热。
                    }
                    Ok(())
                })
                .build(),
        )
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_deep_link::init())
        // 开机自启(macOS 用 LaunchAgent,其他平台原生,启动参数 --minimized)
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        // 全局快捷键 plugin(handler 在 setup 中通过 on_shortcut 注册)
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|window, event| {
            let label = window.label().to_string();
            // main 窗口关闭的去向由 desktop-behavior.json 的 close_behavior 决定
            // (hide=隐藏到托盘 / quit=退出进程 / ask=问前端);admin 只持久化状态后直接关。
            // 2026-09-28 之前这里是硬编码的"一律隐藏到托盘"。
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if label == "main" {
                    // 1.51.9:冷启动紧急关闭线程 cloak+投递 WM_CLOSE 后，排队中的真实鼠标
                    // 抬起还会让原生窗控再投递一次 WM_CLOSE;第一次已把窗口隐藏时第二次直接忽略，
                    // 避免重复 hide/重复事件，防止隐藏后再次触发询问弹窗。
                    #[cfg(target_os = "windows")]
                    if let Ok(hwnd) = window.hwnd() {
                        if !unsafe {
                            windows::Win32::UI::WindowsAndMessaging::IsWindowVisible(hwnd).as_bool()
                        } {
                            api.prevent_close();
                            startup_trace("close-requested-ignore-hidden");
                            return;
                        }
                    }
                    startup_trace("close-requested-enter");
                    // 先无条件 prevent_close:前端慢/没接住时,窗口也绝不能在这次决策期间消失
                    // (2026-09-28 立;此前 hide 是硬编码的,新加"询问"这一档后这条顺序更要紧)。
                    api.prevent_close();
                    // 紧急关闭线程若已 cloak 主窗，这里同步解除（同一条消息处理中随后隐藏，
                    // 不产生可见闪回；同时保证托盘唤回时窗口不带残留 cloak）。
                    #[cfg(target_os = "windows")]
                    uncloak_cold_close_if_needed(false);
                    // 关闭这一刻的窗口几何由各去向落盘：隐藏走 apply_close_hide（隐藏后后台落盘），
                    // 退出走 exit_application（已自带同步落盘），询问则在用户选定去向后由对应路径落盘。
                    // 这里不再同步写盘，避免 store.save 阻塞导致关闭按钮点下去近一秒才隐藏。
                    let app = window.app_handle().clone();
                    // 托盘在不在取**运行时事实**:偏好里 show_tray_icon 可能仍是 true,
                    // 而 build_tray 当时失败了 —— 那时"隐藏"同样无处可去。
                    let tray_present = app.tray_by_id("main").is_some();
                    let prefs = load_desktop_prefs(&app);
                    match decide_close_action(&prefs, tray_present) {
                        // 隐藏是默认高频路径：先立刻隐藏窗口，再广播 desktop-before-close 保存草稿。
                        // 2027-01-01 李总实报关闭卡顿：emit 进入 WebView 的事件处理，页面加载中/
                        // WebView 忙时会阻塞主线程数百毫秒到数秒；先隐藏让关闭反馈即时，草稿在后台继续保存。
                        CloseDecision::Hide => {
                            apply_close_hide(&app);
                            spawn_close_events(&app, vec!["desktop-before-close"]);
                        }
                        CloseDecision::Quit => {
                            // 退出也先隐藏，视觉反馈即时；草稿保存与窗口状态落盘都在后台线程。
                            let _ = hide_main_window_for_close(&app);
                            startup_trace("close-hide-done");
                            spawn_close_events(&app, vec!["desktop-before-close"]);
                            exit_application(&app);
                        }
                        CloseDecision::Ask => {
                            if !MAIN_PAGE_READY.load(std::sync::atomic::Ordering::SeqCst) {
                                // 2027-01-02(关窗卡死根治):冷启动期主文档还没加载完成,
                                // 前端关闭询问监听根本还没挂上;旧逻辑照样 emit 一个没人接的事件
                                // 再等 30s 看门狗,用户看到的是"点了关闭毫无反应、程序关不掉"。
                                // 主文档未就绪时直接原生兜底隐藏;即使已就绪但监听未接住,
                                // 看门狗也改成 1.2s 内原生兜底。
                                log::warn!(
                                    "[desktop-prefs] 关窗询问:主文档尚未加载完成(冷启动期) ⇒ 跳过询问直接原生兜底"
                                );
                                startup_trace("close-ask-skip-not-ready");
                                close_ask_native_fallback(&app, tray_present);
                            } else {
                                // 极端竞态：紧急关闭线程刚 cloak、主线程处理时主文档恰好就绪走询问。
                                // 询问弹窗需要主窗可见，把缓存预览的 cloak 一并解除。
                                #[cfg(target_os = "windows")]
                                crate::cold_preview::set_current_preview_cloak(false);
                                // 顺序要紧:先挂账,**再** emit。反过来的话前端若在两者之间答完,
                                // 挂账还没建立 ⇒ 答复被当成"无挂起",而随后建好的账会在 3s 后
                                // 落一次兜底动作 —— 用户刚点的「取消」会被一次凭空 hide 顶掉。
                                let generation = begin_close_ask(&app);
                                spawn_close_events(
                                    &app,
                                    vec!["desktop-before-close", "desktop-close-requested"],
                                );
                                spawn_close_ask_watchdog(app.clone(), generation);
                            }
                        }
                    }
                } else if label == "admin" {
                    // 2026-08-16 修复:admin 在 CloseRequested 时就持久化窗口状态。
                    // 此前依赖 Destroyed 事件,但销毁后 get_webview_window 可能返回 None,
                    // 且 debounce 300ms 窗口内最后一次 Moved 位置可能被跳过 → 落点漏存。
                    let app = window.app_handle().clone();
                    let _ = save_window_state(Some(label.clone()), app);
                }
            }
            // 跨屏 / 改缩放后重夹(2026-11-30 立):物理尺寸不变但逻辑尺寸会变,
            // 150%→200% 时同样的物理宽只剩六成多的逻辑宽,AI 面板会掉出停靠档;
            // 反向则可能超出可用区。只在 main 上做,admin 是工具窗不参与。
            if label == "main" {
                // 两段式主窗的子 webview 由本层手动跟窗缩放(普通 WebviewWindow 由运行时
                // 自动跟窗);Resized 与跨 DPI 都在这里同步物理边界,避免页面不跟窗。
                #[cfg(target_os = "windows")]
                if cold_shell_plain_main_active() {
                    match event {
                        tauri::WindowEvent::Resized(_)
                        | tauri::WindowEvent::ScaleFactorChanged { .. } => {
                            sync_cold_shell_main_child_bounds(window);
                        }
                        _ => {}
                    }
                }
                // on_window_event 给的是 tauri::Window,重夹逻辑吃 WebviewWindow,这里换一次句柄。
                if let Some(win) = window.app_handle().get_webview_window("main") {
                    match event {
                        tauri::WindowEvent::ScaleFactorChanged { .. } => {
                            schedule_reclamp(&win, true);
                            #[cfg(target_os = "windows")]
                            embedded_browser_dock::reflow_for_main_resize(window.app_handle());
                        }
                        tauri::WindowEvent::Moved(_) => on_moved_check_monitor(&win),
                        tauri::WindowEvent::Resized(_) => {
                            // 主窗尺寸一变就先让右侧停靠页贴住新的客户区右/下缘，
                            // 不等前端 ResizeObserver / 2s 兜底轮询（拖拽窗口时否则慢半拍）。
                            #[cfg(target_os = "windows")]
                            embedded_browser_dock::reflow_for_main_resize(window.app_handle());
                            clip_main_to_client(&win);
                            // 最大化 → 还原:Windows 还原的是"最大化之前的尺寸",那可能是
                            // 在另一块屏/另一套缩放下的值。翻转这一刻按当前屏重夹一次。
                            // 2026-12-31:判据统一用 Win32 IsZoomed(TAO 的 is_maximized 读
                            // 进程内标志账,原生 WM_SYSCOMMAND/任务栏最大化都不经过它)。
                            let maxed = is_window_really_maximized(&win);
                            let was = {
                                let mut last = LAST_MAXIMIZED
                                    .lock()
                                    .unwrap_or_else(|e| e.into_inner());
                                let was = *last;
                                *last = Some(maxed);
                                was
                            };
                            if was == Some(true) && !maxed {
                                // 还原必须保留系统交还的普通窗尺寸/位置:只做越界收缩,
                                // 不套每屏记忆(记忆可能刚好被旧值污染,一夹就弹回满屏)。
                                log::info!(
                                    "[desktop] 最大化→还原:保留系统还原几何,仅做越界兜底(不套显示器记忆)"
                                );
                                schedule_reclamp(&win, false);
                            }
                            schedule_persist_geometry(&win);
                        }
                        _ => {}
                    }
                }
            }
            // 窗口焦点变化推给前端(2026-09-22 立):窗口 decorations:false,标题栏与
            // Min/Max/Close 三按钮全由前端自绘,DWM 不会替我们画"非活动窗口"的灰态。
            // 内核自带的 tauri://focus|blur 在远程 URL 页面实测收不到(真机聚焦/失焦两态
            // 像素逐字相同),所以走与 desktop-tray-action 同一条已被生产验证可用的应用层通道。
            if let tauri::WindowEvent::Focused(focused) = event {
                // 2026-11-18 立(第二道清零点,「杜绝」的收口):启动那次清零只管"进程
                // 起来时的残留",窗口活着的期间仍可能被外部工具(PowerToys / DeskPins /
                // 脚本)再打上 WS_EX_TOPMOST —— 它同样不在 tao 的标志账上,
                // `set_always_on_top(false)` 的 diff 依旧为空。回前台这一刻正是"用户马上
                // 要切走它"的时刻,也是清残留最该发生的时刻。
                // 语义以本应用偏好为唯一真相源:偏好 false ⇒ 清;偏好 true ⇒ 一个字不动。
                // 只动 main:admin 是工具窗,没有这枚开关,不该被强制改 Z 序。
                // 先读真实样式位再决定(真带 TOPMOST 才动手),避免每次切窗口都发
                // SetWindowPos / 写一行日志;取不到句柄 ⇒ 未判定,什么都不做(不猜)。
                if *focused && label == "main" {
                    let app = window.app_handle().clone();
                    if !load_desktop_prefs(&app).always_on_top
                        && window_chrome::real_topmost(window) == Some(true)
                    {
                        log::warn!(
                            "[desktop-prefs] 回前台时发现外部置顶残留 ⇒ 按用户偏好(不置顶)清除"
                        );
                        apply_always_on_top(&app, false);
                    }
                    // 2026-11-30 追加:托盘启动/开机自启常是"窗口先隐藏、页面早加载完、
                    // 用户从托盘点开才可见"—— 那条路径不经过 page_load 的点亮钩子,
                    // 启动结算会一直等不到可见。这里在第一次拿到前台焦点时补做一次
                    // (此时显示器一定就绪,套的是当前这块屏的记忆,不会套错屏)。
                    if let Some(wv) = window.app_handle().get_webview_window("main") {
                        settle_before_show(&wv);
                    }
                }
                if label == "main" || label == "admin" {
                    if let Err(e) = window.emit("desktop-window-focus", focused) {
                        log::warn!("[desktop-event] emit desktop-window-focus failed: {}", e);
                    }
                }
                // 2026-10-16 省内存(两层):① 内存目标档位切 Low/Normal(官方机制,
                // 非活动态可降 ~95%);② WebView2 官方挂起/恢复 TrySuspend/Resume(真正
                // 冻结 webview、释放渲染进程,保留页面状态无重载)。两层都在「窗口失焦 ⇒
                // 挂起+Low;回前台 ⇒ 恢复+Normal」。
                // main/admin 各自只有一个 webview(main 是薄壳主窗,内存最大头);
                // 内嵌浏览器窗要遍历它的全部标签 webview。
                if label == "main" || label == "admin" || label == embedded_browser::BROWSER_WINDOW_LABEL {
                    let app = window.app_handle().clone();
                    for (wl, wv) in app.webviews() {
                        if wl == label
                            || wl.starts_with(embedded_browser::TAB_LABEL_PREFIX)
                            || wl == embedded_browser::BROWSER_WINDOW_LABEL
                        {
                            // 2026-12-12:只降内存档位，不再 TrySuspend。
                            // 真机反馈“切出去再切回来卡得要死”：失焦即挂起 webview，
                            // 回前台再 Resume，远程桌面/高负载下恢复要几秒，表现为黑屏/假死。
                            // 机器内存充足时挂起省不了多少，反而把交互打断。
                            embedded_browser::set_memory_low(&wv, !focused);
                        }
                    }
                }
            }
            // 窗口移动 / 缩放过程中防抖持久化(300ms 内合并,避免每次拖动都写盘)
            // 2026-07-27 立:扩展 admin 窗口也持久化位置/尺寸
            if let tauri::WindowEvent::Resized(_) = event {
                if label == "main" || label == "admin" {
                    let app = window.app_handle().clone();
                    debounce_save_window_state(label.clone(), app);
                    // 原生窗控:最大化/还原翻转后 DWM 按钮几何需重算,否则按钮位置
                    // 停留在旧状态(2026-10-18 实测)。内部只在翻转时真正重应用。
                    window_chrome::refresh_on_maximize_toggle(window);
                }
            }
            // 跨 DPI 显示器移动:帧扩展的顶部条带按物理像素给,必须按新 DPI 重应用。
            if let tauri::WindowEvent::ScaleFactorChanged { .. } = event {
                if label == "main" || label == "admin" {
                    window_chrome::refresh_native_caption_buttons(window);
                }
                // 任务栏徽标同理:画布边长 = 16 × DPI,跨屏后必须按新尺寸重建,
                // 否则 100% 屏上画的 16px 位图会被拖到 200% 屏上放大成一坨。
                // 走 `set_desktop_badge` 这条单一入口(它自己读偏好),不在这里抄第二份判定。
                if label == "main" {
                    #[cfg(target_os = "windows")]
                    {
                        let app = window.app_handle().clone();
                        let unread = LAST_BADGE_UNREAD.load(Ordering::Relaxed);
                        if let Err(e) = set_desktop_badge(app, unread) {
                            // 徽标是提示性能力,重建失败只记日志,不拖红窗口事件链
                            log::warn!("[desktop-badge] DPI 变化后重建徽标失败: {}", e);
                        }
                    }
                }
            }
            if let tauri::WindowEvent::Moved(_) = event {
                if label == "main" || label == "admin" {
                    let app = window.app_handle().clone();
                    debounce_save_window_state(label.clone(), app);
                }
            }
            if let tauri::WindowEvent::Destroyed = event {
                if label == "main" || label == "admin" {
                    let app = window.app_handle().clone();
                    let _ = save_window_state(Some(label.clone()), app);
                }
                // 2026-10-16 内嵌浏览器多标签:窗口被系统关闭(Alt+F4 / 任务栏)时,
                // 子 webview 已随窗销毁,但会话状态还留着标签表 ⇒ 复位,免得下次
                // open 时 active 指向已不存在的 webview。
                if label == embedded_browser::BROWSER_WINDOW_LABEL {
                    let app = window.app_handle().clone();
                    use tauri::Manager;
                    app.state::<embedded_browser::BrowserManager>()
                        .reset();
                    // 窗口没了、条子也没了:让等着的确认立刻作废(CONFIRM_TIMEOUT)。
                    embedded_browser_agent::expire_pending_confirm();
                }
                // 2026-09-26 A10C-1:深链闸门的目标窗口销毁 ⇒ 清账 + 复位就绪标记,
                // 否则积压的 sso_code 会活到下一次冷启动、被投给另一次会话的渲染端。
                reset_deep_link_gate_on_destroy(&label);
                // 2026-10-30:托盘动作闸门同源清账 —— 会话终结后残留的动作不得被下一次冷启动消费
                reset_tray_gate_on_destroy(&label);
            }
        })
        // 本地 git/diff 通道：授权根/允许基目录/git 候选都存在这份宿主状态里，
        // 前端永远不能自报 root（见 git_channel_ipc.rs 头注）。
        .manage(git_channel_ipc::GitChannelState::from_env())
        // 本机工作区文件通道：已授权 root + 允许基目录（与 git 通道同源 bases_from_env）。
        .manage(workspace_fs_ipc::WorkspaceFsState::from_env())
        // 2026-10-16 内嵌浏览器升级:多标签会话状态(窗口/标签/当前标签),命令与
        // 工具条哨兵处理器共用这一份。
        .manage(embedded_browser::BrowserManager::default())
        .manage(embedded_browser_dock::DockManager::default())
        // 关窗「询问我」的等待闸门(2026-09-28 立):窗口事件与命令共用这一份挂账状态。
        .manage(CloseGate::default())
        // 2026-11-15 立(终端执行层):全部终端会话住这一份宿主状态,命令与退出清理共用。
        // 退出时由 exit_application 触发 kill_all(),防孤儿(对齐 Trae orphan_protection)。
        .manage(terminal_session::TerminalManager::new())
        .setup(|app| {
            startup_trace("setup-start");
            // 2026-12-28(两段式主窗):冷启动外链必须最先建纯原生主窗并亮窗,不能等
            // 配置阶段标准 WebviewWindow 的 WebView2 控制器;后面各步按原顺序执行。
            #[cfg(target_os = "windows")]
            init_cold_shell_main_window(app)?;
            #[cfg(target_os = "windows")]
            webview2_runtime::check_and_report(app.handle());
            startup_trace("setup-after-webview2-check");
            #[cfg(target_os = "windows")]
            if let Some(w) = app.get_webview_window("main") {
                if let Ok(hwnd) = w.hwnd() {
                    record_main_hwnd(hwnd);
                }
            }
            startup_trace("setup-main-hwnd");
            // 2026-12-10 立(底部/右侧黑边根治):decorations=false 的窗口仍保留
            // WS_THICKFRAME,那圈 8px 的 DWM 缩放边框在客户区之外,WebView2 画不到,
            // 窗口化时永远露一圈深色带。去掉它让客户区=外框,再用子类化补回边缘拖拽。
            #[cfg(target_os = "windows")]
            if let Some(w) = app.get_webview_window("main") {
                borderless_main::strip_resize_frame(&w);
            }
            // 2026-12-13 立(真机黑屏收口):配置里的首跳在少数启动序列下没有发出,
            // WebView2 停在 about:blank,窗口已是黑底、CDP 也只看得到空文档 —— 用户
            // 看到的就是"打开黑屏"。这里在窗口建好 1.5s 后复核一次:只要主文档仍是
            // about:blank/空 URL,就按配置 URL 补一次导航。正常启动首跳已完成,本支
            // 不动作,不会造成二次刷新。
            #[cfg(target_os = "windows")]
            {
                let nav_app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(1500));
                    // 两段式主窗:子 webview 初始 URL 已配置为线上首页，attach 后这几百毫秒内
                    // 读到的仍是 about:blank；旧复核会误判未首跳再 navigate 一次，造成首页
                    // 二次加载、page-load-finished 拖到 47s。此路径直接跳过，12s 兜底再查。
                    if crate::cold_shell_plain_main_active() {
                        return;
                    }
                    let Some(w) = nav_app.get_webview_window("main") else {
                        return;
                    };
                    let is_blank = w
                        .url()
                        .map(|u| u.as_str().is_empty() || u.as_str() == "about:blank")
                        .unwrap_or(true);
                    if !is_blank {
                        return;
                    }
                    if let Some(url) = crate::auto_refresh::configured_main_window_url(nav_app.config())
                    {
                        log::warn!(
                            "[desktop] 主窗首跳未发出(about:blank),补导航到 {}",
                            url
                        );
                        let _ = w.navigate(url);
                    }
                });
            }
            // 再补一次:窗口 show、window-state 恢复、越界夹取都会重设样式与尺寸。
            // 2.6s 后按真实屏幕再归一一次,确保最终落定"客户区=外框=屏幕"。
            #[cfg(target_os = "windows")]
            {
                let norm_app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(2600));
                    // 两段式主窗在 init_cold_shell_main_window 里已按原生 HWND 完成去缩放
                    // 边框与边缘拖拽子类；这里再走 WebviewWindow 包装层会对同一根窗重复归一
                    // 并误报 subclass ok=false，故直接跳过。
                    if crate::cold_shell_plain_main_active() {
                        return;
                    }
                    if let Some(w) = norm_app.get_webview_window("main") {
                        borderless_main::strip_resize_frame(&w);
                    }
                });
            }
            // 停靠宿位实测看门狗:前端探针每 1.5s 回填权威宿位,前端旧上报只做校准。
            embedded_browser_dock::spawn_dock_layout_watchdog(app.handle().clone());
            if let Ok(dir) = app.path().app_data_dir() {
                embedded_browser_agent_tools::init_timeline_store(dir.join("ai-browser-timeline.json"));
                embedded_browser_workflows::init_workflow_store(dir.join("ai-browser-workflows.json"));
                embedded_browser_workflows::spawn_scheduler(app.handle().clone());
                browser_adblock::init_rules_store(
                    dir.join(browser_adblock::REQUEST_RULES_FILE_NAME),
                );
            }
            // 2026-12-09 立(窗口越界防线):历史 window-state 会把主窗恢复成
            // 1942×1093 / 2794×1230,而本机真实工作区只有 1920×1020 —— 右侧和底部
            // 直接压到任务栏外。这里在窗口恢复后做一次“只收缩不放大”的夹取:
            // 用户自己拉小的窗口保持原样;超出工作区的才贴回工作区。
            #[cfg(target_os = "windows")]
            {
                let fit_app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(1500));
                    let Some(w) = fit_app.get_webview_window("main") else {
                        return;
                    };
                    let Ok(Some(mon)) = w.current_monitor() else {
                        return;
                    };
                    // 最大化是 Windows 自己按工作区排的，已经是正确几何；这里只要
                    // 不碰它，任务栏就不会被压住。旧实现无条件 set_position/set_size
                    // 会把最大化状态撤销，并把“内尺寸”当成“外尺寸”又放大一圈。
                    if is_window_really_maximized(&w) {
                        return;
                    }
                    let wa = mon.work_area();
                    let Ok(size) = w.outer_size() else { return };
                    let Ok(inner) = w.inner_size() else { return };
                    let Ok(pos) = w.outer_position() else { return };
                    let right = pos.x + size.width as i32;
                    let bottom = pos.y + size.height as i32;
                    if right <= wa.position.x + wa.size.width as i32
                        && bottom <= wa.position.y + wa.size.height as i32
                        && pos.x >= wa.position.x
                        && pos.y >= wa.position.y
                    {
                        return;
                    }
                    // Tauri 的 set_size 是**内尺寸**，Windows 外框还会再加一圈不可见
                    // DWM 边框（透明，会露出桌面）。按实测边框把外框整体负偏移一圈，
                    // 让**客户区**正好等于工作区：透明边框全部落到屏幕外，
                    // 右/下不再露边，也不压任务栏（与 fit_main_to_work_area 同口径）。
                    let frame_w = size.width.saturating_sub(inner.width) as i32;
                    let frame_h = size.height.saturating_sub(inner.height) as i32;
                    // 左/右边框对称（各 frame_w/2）；上下不对称（上 1px、下其余）。
                    let _ = w.set_position(tauri::PhysicalPosition::new(
                        wa.position.x - frame_w / 2,
                        wa.position.y - 1,
                    ));
                    let _ = w.set_size(tauri::PhysicalSize::new(
                        wa.size.width,
                        wa.size.height,
                    ));
                    log::warn!(
                        "[desktop] 主窗越界已夹回工作区: outer={}x{} inner={}x{} at ({},{}), frame={}x{}, work={}x{} at ({},{})",
                        size.width,
                        size.height,
                        inner.width,
                        inner.height,
                        pos.x,
                        pos.y,
                        frame_w,
                        frame_h,
                        wa.size.width,
                        wa.size.height,
                        wa.position.x,
                        wa.position.y
                    );
                });
            }
            let blank_proxy_env_removed =
                BLANK_PROXY_ENV_REMOVED.load(std::sync::atomic::Ordering::SeqCst);
            if blank_proxy_env_removed > 0 {
                log::warn!(
                    "[desktop] 启动时清除了 {blank_proxy_env_removed} 枚空值代理环境变量\
                     (HTTP(S)_PROXY/ALL_PROXY/NO_PROXY);空串会使 reqwest 默认 Client build() 失败\
                     ⇒ 自动更新请求零发出"
                );
            }
            // 2026-11-21 立(自更新可解释):核对上次安装回执,把"安装器静默失败"
            // 变成一条可检索的 WARN;并延迟清理历史更新目录(每版约 10MB)。
            if let Some(p) = SYNCED_PROXY_ENV.get() {
                log::info!(
                    "[desktop] 系统代理已注入进程环境变量(前端 updater 链与 Rust 链同路): {p}"
                );
            }
            // 2026-12-09 立(事故根因防线·发布态):壳窗口必须落在线上主域。
            // 若内嵌 tauri.conf.json 的窗口地址被打成 127.0.0.1/localhost(本机联调档
            // 误打进安装包 —— 实测就是"顶不出来 + 恒请先登录"的源头),第一帧后立刻纠正:
            // .aizhs.top 的 httpOnly 登录 cookie 只有同域页面才带得上,域不对则登录态全丢。
            // 幂等:线上地址不动;仅纠正本机/回环地址。
            #[cfg(not(debug_assertions))]
            {
                let fix_app = app.handle().clone();
                std::thread::spawn(move || {
                    for _ in 0..40 {
                        std::thread::sleep(std::time::Duration::from_millis(200));
                        let Some(w) = fix_app.get_webview_window("main") else {
                            continue;
                        };
                        let Ok(u) = w.url() else { continue };
                        let raw = u.as_str().to_ascii_lowercase();
                        if !raw.starts_with("http") {
                            continue;
                        }
                        // 2026-12-28(冷启动外链对标 Chrome):带外链参数冷启动时主窗先落在
                        // 本地轻量引导页 cold-boot.html,这是有意行为,不是"配置误打本机地址"。
                        // 本纠正线程若此时把引导页顶成线上首页,首页 React 会与停靠页抢主线程,
                        // 引导页脚本也被打断(实测反复重导航);引导阶段与引导页本身一律跳过。
                        if crate::cold_external_boot_active() || raw.contains("cold-boot.html") {
                            continue;
                        }
                        if raw.contains("127.0.0.1")
                            || raw.contains("localhost")
                            || raw.contains("[::1]")
                        {
                            if let Ok(t) = tauri::Url::parse("https://www.aizhs.top/") {
                                log::warn!(
                                    "[desktop] 壳窗口落在本机地址({u})——发布态纠正为线上主域\
                                     (登录 cookie 与 native 通道同域的前提)"
                                );
                                let _ = w.navigate(t);
                            }
                            // 纠正后继续轮询,直到真的落在主域才收工 ——
                            // 首次 navigate 可能被页面自身的重定向/加载竞态盖回本机地址。
                            continue;
                        }
                        break;
                    }
                });
            }
            // 2026-12-09 立(李总要求:每回打开桌面端直接进入税局生产登录页,
            // 不再让右侧工作区停在被裁切的营销首页):启动 6 秒后如果没有已开的
            // 停靠会话,就按停靠形态打开吉林省电子税务局,并广播给前端激活
            // 「浏览器」页签。已经恢复浏览器会话时不重复开,保留用户原页面。
            {
                let auto_app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(6));
                    // 2026-12-31:启动几何只由 restore_window_state(有记录)或自适应
                    // (无记录)决定;这里不再调用 fit_main_to_work_area(会 unmaximize
                    // 并按物理可用区铺满,覆盖用户上次的正常窗口尺寸/最大化状态)。
                    // 只保留对「真正最大化」窗口的客户区裁剪,确保不盖住任务栏。
                    if let Some(main) = auto_app.get_webview_window("main") {
                        clip_main_to_client(&main);
                    }
                    // Tauri 的 maximize() 返回时 is_maximized 可能还没翻转，第一次
                    // clip 会被当成“非最大化”清掉。等窗口真的进入最大化再裁一次。
                    std::thread::sleep(std::time::Duration::from_secs(3));
                    if let Some(main) = auto_app.get_webview_window("main") {
                        clip_main_to_client(&main);
                    }
                    // 2026-12-09:已改为可用区精确铺满（非最大化），不再需要
                    // 每 5 秒 SetWindowRgn 对账；此处常驻线程已撤，避免日志刷屏
                    // 和重复 RedrawWindow 导致的闪屏。
                    if embedded_browser_dock::has_tabs(&auto_app) {
                        return;
                    }
                    // 2026-12-12:税局页不再默认自动打开。税局首页加载时会立刻
                    // window.open 出 SSO 登录页，停靠面板再建第二个宿主窗；实测
                    // 第二个宿主窗的 add_child 会卡住（用户侧:窗口出来但一直未响应）。
                    // 改为显式设置 IHUI_AUTO_OPEN_ETAX_URL 才自动打开，默认启动只
                    // 加载主界面，保证“点开就能用”。税局页仍可从浏览器面板手动打开。
                    if let Ok(url) = std::env::var("IHUI_AUTO_OPEN_ETAX_URL") {
                        match tauri::async_runtime::block_on(
                            embedded_browser_dock::open_default(auto_app.clone(), url),
                        ) {
                            Ok(_) => log::info!(
                                "[desktop] 已按 IHUI_AUTO_OPEN_ETAX_URL 打开税局页(停靠右侧工作区)"
                            ),
                            Err(error) => {
                                log::warn!("[desktop] 启动自动打开税局页失败: {error}")
                            }
                        }
                        std::thread::sleep(std::time::Duration::from_secs(2));
                        if let Some(main) = auto_app.get_webview_window("main") {
                            clip_main_to_client(&main);
                        }
                    }
                });
            }
            // 旧安装器链已从 Windows 下线；它的 pending-update.json 回执不再有意义，
            // 不再走 reconcile（否则会误报“自更新未生效”）。
            #[cfg(not(target_os = "windows"))]
            auto_refresh::reconcile_pending_update(app.handle());
            auto_refresh::spawn_stale_update_dir_cleanup();
            // 2026-11-24:zip 更新不经过安装器，启动时把卸载项 DisplayVersion
            // 对齐到当前载荷版本（三处版本漂移的收口之一；无权限则静默）。
            update_v2::sync_display_version(app.handle());
            // 单版本铁律：旧 Launcher 可能把 versions/staged 的 pending 丢掉，
            // 启动时按 ready 标记恢复 pending；健康观察窗后清空 previous 并删除旧版本目录。
            update_v2::resume_staged_on_startup(app.handle());
            // 壳侧自检更新：不依赖在线前端是否加载新版 JS，自动检查/暂存/兜底重启。
            update_v2::spawn_auto_update_loop(app.handle());
            update_v2::spawn_single_version_gc(app.handle());
            // 2026-11-24:自启注册项必须指向 Launcher；旧插件写的是当前 payload 绝对路径。
            update_v2::sync_autostart(app.handle());
            // F-123:标签上限等设置必须在任何建标签路径之前进内存(默认 12/6 不变)。
            browser_settings::init(app.handle());
            // 2026-12-10 立：原先这里每 1.5s 从主 WebView2 注入 JS 量宿位。
            // 那条注入链在非主线程上跨线程调 WebView2（阻塞等主线程），与主线程
            // 持锁路径互等，会把整个进程卡死；而且页面尺寸更新一旦依赖它，链断了
            // 就表现为"网页不跟着变"。现在改由前端 ResizeObserver 直接量内容区、
            // 走 embedded_browser_dock_bounds 落位，不再需要原生侧轮询。
            // AUMID 已前移到 run() 顶部(2026-09-02,须早于任何窗口创建)
            // 启动守护在 Builder 之前跑,那时日志插件还没初始化,计数在这里补记。
            let killed_stale = startup_guard::take_killed_stale_count();
            if killed_stale > 0 {
                log::warn!(
                    "[desktop] 启动守护:终止了 {} 个挂死/僵尸的旧实例(隐藏消息窗口缺失或 2s 不应答);\
                     根因与判据见 startup_guard.rs",
                    killed_stale
                );
            }
            let preflight_reading = startup_guard::take_last_reading();
            // 2026-10-21 立(票 L7220 P1/P3):预检读数**逐条**报名,一条一行。
            // 不拼成一行是刻意的:半启动那一型下,事后能拿到的往往只有其中几行,
            // 拼成一行就只剩"有一行 WARN"这一条信息,量不出判据当时看到了什么。
            match preflight_reading {
                None => log::warn!(
                    "[desktop] 启动守护读数:本次预检**未落账**(非 Windows 平台没有这套预检,\
                     或 `preflight()` 未执行)⇒ 未判定,不猜"
                ),
                Some(r) => {
                    log::warn!("[desktop] 启动守护读数 1/6 mutex_exists={:?}", r.mutex_exists);
                    log::warn!("[desktop] 启动守护读数 2/6 siw_found={}", r.siw_found);
                    log::warn!("[desktop] 启动守护读数 3/6 siw_responsive={}", r.responsive);
                    log::warn!("[desktop] 启动守护读数 4/6 other_instances={:?}", r.other);
                    log::warn!(
                        "[desktop] 启动守护读数 5/6 other_has_visible={}",
                        r.other_has_visible
                    );
                    log::warn!("[desktop] 启动守护读数 6/6 waited_lock_ms={}", r.waited_lock_ms);
                    if r.waited_lock_ms > 0 {
                        log::warn!(
                            "[desktop] 启动守护:等旧实例遗留的孤儿 WebView2 释放 EBWebView 数据目录用了 {}ms(这段时间未建窗口属预期等待)",
                            r.waited_lock_ms
                        );
                    }
                }
            }
            // 2026-10-21 立(票 L7220 P3):启动健康门。必须排在 `auto_refresh::start`
            // **与下面那条 (a) 出口的 `process::exit` 之前**(顺序由 lib.rs 测试
            // 「健康门排在常驻循环与退出兜底之前」钉住):门判的是"这一轮界面到底会不会
            // 出现东西",而一旦常驻循环起来了,半启动的进程就会一边探活一边占着数据目录,
            // 下一次启动跟着撞锁 —— 越晚收口,污染面越大。
            {
                let gate_app = app.handle().clone();
                std::thread::spawn(move || startup_health_gate(gate_app));
            }
            // 第三道清零点(2026-11-18):运行期置顶巡检。启动清零 + 回前台校正之后
            // 仍可能被外部工具再钉上去,这一层按真实 WS_EX 位独立兜底(见函数头注)。
            #[cfg(target_os = "windows")]
            spawn_topmost_watchdog(app.handle().clone());

            // G-379/G-407/G-774,2026-10-07:日志保留期。此刻日志插件自己的 setup 已跑完
            // (活跃文件句柄在插件手里、超限历史已按 KeepSome rename 成档案),这里只裁
            // 历史档案(mtime 年龄/份数/总量),活跃主文件结构性不碰 —— 详见模块头注。
            log_retention::enforce_on_startup(app);

            // 2026-09-27 立:main 窗口没建出来,进程就不该继续活着。
            // 实测形态(09-27 桌面端日志):两实例并存时,第二个实例的 WebView2 因用户数据
            // 目录被第一个占住而创建失败 —— `tauri_runtime_wry][ERROR] failed to create
            // webview: ... 0x800700AA 请求的资源在使用中`,**但进程不退出**:它只剩
            // single-instance 的隐藏消息窗口(标题 `com.ihui.desktop-siw`),却照常往下启动
            // auto_refresh 常驻循环(同一份日志紧接着就是「启动探活成功 → 显示前端页」)。
            // 后果是任务栏/托盘多出一个既看不见界面、又没人会去关的进程,并且它会继续占住
            // 数据目录,使下一次启动同样失败 —— 用户侧表现为"杀一个还剩一个、永远退不干净"。
            // 必须挡在 auto_refresh::start 之前(它在本闭包更下方),否则循环已经起来了。
            // ⚠️ 2026-10-21(票 L7220)如实登记这一格的射程:它判的是**窗口注册表**,而
            // tauri 2.11 把建 webview 作为异步消息投递、立即返回 Ok,真失败只在事件循环里
            // 写一行 ERROR,窗口仍以 `webviews: []` 注册 ⇒ 目标失效型下这条判据打不中
            // (本机 40 次启动实测开火 0 次)。它留着是因为还能抓住"配置里就没建出 main 窗"
            // 那一型;而异步失败那一型由上面那枚 `startup_health_gate` 后置判定(判据 =
            // 主文档加载完成过没有),两者不互相替代。
            // 2026-12-28(两段式主窗):冷启动外链的纯原生主窗此刻还没有 main webview
            // (它要等停靠外链页先挂上、setup 冷启动分支再补挂),这是有意过渡态;
            // 只要原生主窗在位就放行,不能把两段式误判成「main 窗口未创建」直接退出。
            #[cfg(target_os = "windows")]
            let cold_shell_main_pending = cold_shell_plain_main_active();
            #[cfg(not(target_os = "windows"))]
            let cold_shell_main_pending = false;
            if app.get_webview_window("main").is_none() && !cold_shell_main_pending {
                log::error!(
                    "[desktop] main 窗口未创建成功(最常见原因:另一实例正占住 WebView2 用户数据目录);\
                     不启动后台常驻循环,直接退出本进程。已有实例的窗口不受影响。"
                );
                // 票 L7220 方向 (a) 的「提示」格(2026-10-21 补):进程知道自己退了,
                // 用户只会看到图标点了一下没反应 —— 与启动健康门同一枚通知出口喊一声再走。
                // 必须排在 cleanup_before_exit 之前:插件清理跑完之后,通知未必还发得出去。
                auto_refresh::notify(
                    app.handle(),
                    "智汇AI",
                    "本次启动未能创建界面,已自动退出 —— 请再双击一次图标",
                );
                app.cleanup_before_exit();
                std::process::exit(0);
            }

            // 2026-12-01 立:主窗已确认存在后再启动原生 agent-control 桥。
            // 放在窗口判定之后而不是之前:没有界面的进程不应注册 desktop 端点,
            // 否则 api 会把指令推给一个永远不会执行 WebView2 动作的幽灵实例。
            // 2026-12-28 macOS:必须在主线程先留持久 Cookie 仓库指针;桥在后台线程
            // 直接异步读它,绕开 Tauri/wry `win.cookies()` 在主线程自锁的启动卡死。
            #[cfg(target_os = "macos")]
            desktop_agent_bridge::init_macos_cookie_store();
            desktop_agent_bridge::spawn(app.handle().clone());
            desktop_xiaofang_settings::init(app.handle());
            // 第105批:原生常驻看屏守护默认关闭;用户显式开启过(偏好持久化)则启动即恢复,
            // 不依赖 Web 页面加载或主窗可见 —— 托盘常驻期间持续看屏。
            if desktop_xiaofang_settings::watch_daemon_enabled() {
                let daemon_handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(error) = desktop_watch_daemon::start(daemon_handle, None) {
                        log::warn!("[watch-daemon] 启动时恢复常驻看屏守护失败: {error}");
                    }
                });
            }
            net_accel::init(app.handle());
            desktop_computer::spawn_guard(app.handle().clone());
            desktop_cursor_overlay::init(app.handle().clone());
            desktop_annotation_overlay::init(app.handle().clone());
            desktop_hud_window::spawn_demo_if_requested(app.handle().clone());

            #[cfg(debug_assertions)]
            {
                if let Some(window) = app.get_webview_window("main") {
                    // 观测点(G-1038429 采样归因用,非 show 调用):debug 构建独有路径,
                    // release 编译期即消失。WebView2 的 OpenDevToolsWindow 是异步挂到
                    // webview 就绪之后的,若它把宿主窗口一起带可见,时间戳会落在启动后数秒——
                    // 与票面「11 秒后自行转可见」同形,所以必须能一眼排除。
                    //
                    // 2026-10-14 加开关:dev 构建**无条件**弹 DevTools 会盖住主窗口并抢走输入
                    // (实测「啥也点击不了」——用户点到的其实是 DevTools 而不是应用本体)。
                    // 设 IHUI_DESKTOP_OPEN_DEVTOOLS=0 即不弹;未设或设为其他值时保持原行为,
                    // G-1038429 的观测点语义不变。联调脚本 desktop-dev-saas.mjs 默认置 0。
                    let open_devtools = std::env::var("IHUI_DESKTOP_OPEN_DEVTOOLS")
                        .map(|v| v != "0")
                        .unwrap_or(true);
                    if open_devtools {
                        log::info!("[window-show] site=debug_open_devtools trigger=非 show 调用——debug 构建 setup 期 open_devtools(cfg(debug_assertions),release 无此路径)");
                        window.open_devtools();
                    } else {
                        log::info!("[window-show] site=debug_open_devtools trigger=IHUI_DESKTOP_OPEN_DEVTOOLS=0 ⇒ 本次不自动弹 DevTools(避免遮挡主窗口/抢走输入)");
                    }
                }
            }
            // 2026-08-01 立:注册 deep-link scheme + 监听 ihui:// 回调
            // - on_open_url 监听外部浏览器 / 其他应用打开的 ihui://sso?sso_code=xxx
            // - emit "desktop-deep-link" 事件给前端 webview,前端 useDesktopDeepLink 完成 SSO 闭环
            // 2026-08-16 修复:此前 cfg 排除 Windows release(仅 debug 注册),
            // 生产版 Windows 不写注册表 → ihui:// SSO 扫码登录闭环失效。
            #[cfg(any(target_os = "linux", windows))]
            {
                if crate::default_browser::should_register_system_links() {
                    if let Err(e) = app.deep_link().register_all() {
                        log::warn!("[deep-link] 注册 ihui 协议失败(不拦启动): {e}");
                    }
                } else {
                    log::info!(
                        "[deep-link] 当前为自检/开发运行路径，跳过写系统 ihui:// 关联（保留安装版注册）"
                    );
                }
                // F-046:冷启动深链补投。Windows/Linux 上插件在 setup 阶段就已 emit
                // `deep-link://new-url`,而此刻前端必然还没订阅 —— 旧实现只挂了
                // on_open_url,于是"点链接拉起未运行 App"这一整条冷启动路径被静默丢掉。
                // 插件的 current 槽保留本次启动 URL,这里主动取一次交给同一道投递闸门
                // (未就绪仍入 pending,由前端 take 取回;不会与后续 on_open_url 双投)。
                match app.deep_link().get_current() {
                    Ok(Some(urls)) => {
                        let urls: Vec<String> =
                            urls.iter().map(|url| url.as_str().to_string()).collect();
                        if !urls.is_empty() {
                            log::info!("[deep-link] 冷启动补投 {} 条(get_current)", urls.len());
                            dispatch_deep_links(app.handle(), &urls);
                        }
                    }
                    Ok(None) => {}
                    Err(e) => log::warn!("[deep-link] 读取冷启动 URL 失败(不拦启动): {e}"),
                }
            }
            app.deep_link().on_open_url({
                let app = app.handle().clone();
                move |event| {
                    // 2026-09-26 A10C-1:整批 URL 交给闸门逐条决定去向(旧实现在这里
                    // `if let Some(window)` + 只取 first,窗口未就绪/不存在时静默吞掉整条回调)。
                    let urls: Vec<String> = event
                        .urls()
                        .iter()
                        .map(|url| url.as_str().to_string())
                        .collect();
                    dispatch_deep_links(&app, &urls);
                }
            });
            // 2026-07-25 修订:不再调用 build_app_menu(已删除),菜单全部走 web 端 HTML 顶栏
            // let _ = build_app_menu(app.handle().clone());
            // 2026-09-28:托盘是否创建由 `show_tray_icon` 决定。false ⇒ 全程没有托盘,
            // 而"关窗=隐藏"这条语义已被 normalize 归一成 quit,不会出现"窗口藏进一个
            // 不存在的地方、再也唤不出来"这种死态。
            // 2026-09-28 老用户迁移:此前"开机自启即最小化"是唯一表现,而 `--minimized` 是
            // autostart 插件注册启动项时**写死**的参数(见 tauri_plugin_autostart::init),
            // 开过自启的机器每次开机都带着它。新开关默认 false ⇒ 不迁移的话,装过自启的老用户
            // 升级后开机突然弹一个窗口 —— 那是会被当故障报回来的行为回归,不是"新默认值"能盖过去的。
            // 判据三条同时成立才迁:偏好文件此前不存在(= 该功能上线后的首次启动)∧ 带 --minimized
            // ∧ 迁前值为 false。手动双击启动不带该参数 ⇒ 不迁(默认仍弹窗)。迁移结果落盘,
            // 因此在设置界面里看得见、可改 —— 不藏成只有代码知道的隐式状态。
            let mut startup_prefs = load_desktop_prefs(app.handle());
            let prefs_absent_before = desktop_prefs_path(app.handle()).map(|p| !p.exists()).unwrap_or(false);
            let argv_has_minimized = std::env::args().any(|a| a == "--minimized");
            if should_migrate_launch_minimized(
                prefs_absent_before,
                startup_prefs.launch_minimized,
                argv_has_minimized,
            ) {
                startup_prefs.launch_minimized = true;
                log::info!(
                    "[desktop-prefs] 迁移:首次启动即带 --minimized(开机自启旧表现)⇒ launch_minimized=true\
                     (旧行为原样保留,可在设置里关掉)"
                );
                if let Err(e) = save_desktop_prefs(app.handle(), &startup_prefs) {
                    log::warn!("[desktop-prefs] 迁移写盘失败({e})⇒ 本次仍按迁移后的值执行,但下次启动会重判");
                }
            }
            // 2026-11-19 立(补齐"归一只在内存生效"的缺口):盘面 tray_menu_items 里没有本版
            // 新登记的项时,把归一后的形态**写回盘一次**。此前只补内存 ⇒ ① 盘上事实与界面
            // 长期不一致(json 8 项、菜单 9 项);② 用户手工从 json 删掉某项也删不掉,每次启动
            // 归一又补回、而盘面从不记"已迁移";③ 每次启动都重走迁移判据。回写后幂等。
            if let Some(path) = desktop_prefs_path(app.handle()) {
                match persist_if_changed(&path, &startup_prefs) {
                    Ok(true) => log::info!(
                        "[desktop-prefs] 盘面已按归一形态回写一次(托盘项 {} 项,含本版新项)",
                        startup_prefs.tray_menu_items.len()
                    ),
                    Ok(false) => {}
                    Err(e) => log::warn!(
                        "[desktop-prefs] 归一形态回写失败(本次仍按内存态运行,下次启动重试): {e}"
                    ),
                }
            }
            if silent_launch_requested() {
                log::info!(
                    "[window-show] silent_launch=1 ⇒ 本次启动不创建托盘图标(自动化测试全静默,杜绝误点亮窗)"
                );
            } else if startup_prefs.show_tray_icon {
                // 建不出来必须喊:托盘不在 ⇒ `close_behavior=hide` 会被归一成 quit、`ask` 直接 quit,
                // 用户勾的是"收进托盘",实际得到"退出"。旧写法 `let _ =` 把这个分歧整条吞掉。
                if let Err(e) = build_tray(app.handle()) {
                    log::warn!(
                        "[desktop-prefs] show_tray_icon=true 但托盘创建失败({e})\
                         ⇒ 本次「隐藏到托盘/每次询问」都会退化成直接退出"
                    );
                }
                // 2026-09-02 #2:托盘图标写入 Win11 任务栏常驻(IsPromoted=1),
                // 解决"新身份图标默认被丢进右下角隐藏溢出区、需反复手动拖拽"的问题。
                // 2026-09-28:挪进本分支 —— 它在命中变更时会**重建**托盘,用户明确不要托盘时
                // 不能由它把图标拉回来(那就等于这个开关不生效)。
                #[cfg(target_os = "windows")]
                schedule_tray_promote(app.handle());
            } else {
                log::warn!("[desktop-prefs] show_tray_icon=false:本次启动不创建托盘图标");
            }
            // 启动时设置本地化窗口标题(中文系统 → 智汇AI,其他 → IHUI AI)
            // admin 窗口已改为 lazy create(2026-07-29),启动时不存在,
            // 标题在 open_admin_window 中通过 WebviewWindowBuilder::title 设置
            let app_name = localized_app_name();
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title(app_name);
            }
            // 应用启动时恢复上次窗口状态(位置/尺寸/最大化)
            // 2026-07-27 立:仅恢复 main 窗口,admin 窗口在 open_admin_window 时恢复
            startup_trace("setup-before-restore");
            let _ = restore_window_state(Some("main".to_string()), app.handle().clone());
            startup_trace("setup-after-restore");
            // 2026-12-17 税局会话常驻保活 + 2026-12-23 程序发布账号保活：启动后延迟拉起隐藏后台窗，
            // 不再和主窗/内置浏览器首屏抢 WebView2 启动资源；定时保活语义不变。
            if std::env::var("IHUI_DISABLE_TAX_KEEPALIVE").is_err() && app.get_webview_window("main").is_some() {
                let bg_app = app.handle().clone();
                std::thread::spawn(move || {
                    // 等主窗和内置浏览器完成首绘，再启动隐藏保活环境，避免冷启动多套 WebView2 并发抢 CPU。
                    std::thread::sleep(std::time::Duration::from_secs(5));
                    // 税局会话保活已由服务端独立进程托管；桌面端默认不再常驻隐藏税局页，
                    // 只有显式开启本地兜底开关才启动本地保活环（手动打开税局标签仍照常续期回写）。
                    if std::env::var("IHUI_ENABLE_LOCAL_TAX_KEEPER").is_ok() {
                        crate::tax_session_keepalive::ensure_started(&bg_app);
                    }
                    let _ = crate::store_browser::auto_open_store_accounts(&bg_app);
                });
            }
            // 2026-12-31(启动恢复尺寸根治):不再在首次 show 前铺满工作区。
            // restore_window_state 已按持久化几何/最大化标志或首次自适应尺寸落定;
            // 这里仅对真正最大化的窗口做客户区裁剪,防止盖住任务栏。
            #[cfg(target_os = "windows")]
            if let Some(main) = app.get_webview_window("main") {
                startup_trace("setup-before-clip");
                clip_main_to_client(&main);
                startup_trace("setup-after-clip");
            }
            // 2026-12-09 立(任务栏被盖死的根因):启动后等系统完成显示/最大化状态
            // 切换,再对真正最大化的主窗补一次客户区裁剪;普通窗口由 clip 函数直接
            // 跳过,不会改变用户上次关闭时保存的尺寸。
            {
                let fix_app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(2));
                    if let Some(main) = fix_app.get_webview_window("main") {
                        clip_main_to_client(&main);
                    }
                    std::thread::sleep(std::time::Duration::from_secs(8));
                    if let Some(main) = fix_app.get_webview_window("main") {
                        clip_main_to_client(&main);
                    }
                });
            }
            // 2026-11-18 立(用户实报「桌面端默认就在电脑上置顶,切其他程序根本看不到」):
            // tauri.conf.json 是 alwaysOnTop=false,代码里也只有 toggle 一条入口,但窗口的
            // WS_EX_TOPMOST 可能由旧进程/外部工具留下 —— 它不在 tao 的标志账上,只看标志
            // 会漏。所以启动时先无条件按真实句柄清零一次,再只按用户显式保存的偏好打开。
            // 默认(盘上没有这条键)= false ⇒ 启动即普通窗口,这就是"杜绝"的落点。
            apply_always_on_top(app.handle(), startup_prefs.always_on_top);
            // 保持唤醒(对标 Magpie Keep awake):按启动偏好先释放残留的长任务锁,
            // 再把持久开关套到系统电源状态上;非 Windows 平台报告 unsupported 不算失败。
            let startup_wake = wake_lock::set_keep_awake(startup_prefs.keep_awake);
            if startup_prefs.keep_awake {
                log::info!(
                    "[keep-awake] 启动恢复保持唤醒 keep_awake=true state={} active={}",
                    startup_wake.state,
                    startup_wake.active
                );
                if !startup_wake.active {
                    log::warn!("[keep-awake] 启动恢复保持唤醒未生效:{}", startup_wake.reason);
                }
            }
            // 2026-10-18 立:Windows 原生窗控按钮(分层透明窗自绘 Segoe Fluent Icons,
            // 见 window_chrome.rs)。必须在 restore_window_state **之后**(几何稳定)、
            // 首次 show() 之前调 —— 窗口一亮右上角三按钮就在(OS 壳直接绘制),
            // 不等网页 React 渲染 / __TAURI_INTERNALS__ 门控。
            // 2026-12-28(外链秒开):外部链接/深链冷启动时,几何已恢复且 fit 完成就先用
            // 纯 Win32 亮窗(毫秒级),不等原生窗控的 1.2s GDI+ 初始化,更不等主页面加载。
            // 自动化/调试测试静默启动：环境变量一旦置真，所有启动亮窗分支都必须让路，
            // 窗口从创建到退出全程不可见（不抢焦点、不进任务栏、不闪一下）。
            let silent_launch = silent_launch_requested();
            #[cfg(target_os = "windows")]
            {
                let cold_args: Vec<String> = std::env::args().collect();
                let cold_external = crate::default_browser::url_from_args(&cold_args).is_some()
                    || file_open_arg(&cold_args).is_some()
                    || cold_args
                        .iter()
                        .any(|a| a.to_ascii_lowercase().starts_with("ihui://"));
                let cold_hidden = should_start_hidden_for_launch(
                    startup_prefs.launch_minimized,
                    argv_has_minimized,
                    silent_launch,
                );
                if cold_external && !cold_hidden && !startup_prefs.home_wallpaper_mode {
                    if let Some(window) = app.get_webview_window("main") {
                        startup_trace("setup-early-reveal");
                        crate::reveal_window_to_front_now(
                            &window,
                            "cold_external_early",
                            "外部链接/深链冷启动：几何就绪即用原生 Win32 亮主窗，不等窗控/主页面",
                        );
                        startup_trace("setup-early-reveal-done");
                    }
                }
            }
            if let Some(window) = app.get_webview_window("main") {
                startup_trace("setup-before-caption");
                window_chrome::enable_native_caption_buttons(&window);
                startup_trace("setup-after-caption");
            }
            // 2026-09-17 薄壳化配套:启动线上前端自动刷新(3min 构建指纹轮询)+ 断网兜底守卫(30s 健康检查)
            // ⚠️ 2026-09-28:守卫在启动探活落定时会 `w.show()`(窗口以 visible:false 创建,历史上
            // 靠这一次点亮)。用户勾了「启动后先进托盘」就必须把它按住,否则 8~11 秒后窗口自己冒出来
            // (真机实测过一遍)。判据只留这一份,不许 auto_refresh 自己再读一遍偏好。
            // ⚠️ 2026-10-13 修订:判据从「只看 launch_minimized」改为 `should_start_hidden`
            //   (开关 ∧ 带 --minimized)。用户实报「双击桌面快捷方式只有托盘图标、界面不弹」——
            //   双击不带参数,是明确的"打开界面"意图,不能再被开关按住;开关只管开机自启。
            let start_hidden = should_start_hidden_for_launch(
                startup_prefs.launch_minimized,
                argv_has_minimized,
                silent_launch,
            ) || hidden_broker_boot_active();
            STARTUP_START_HIDDEN.store(start_hidden, std::sync::atomic::Ordering::SeqCst);
            startup_trace("setup-before-autorefresh");
            // 2026-12-13 立:首页常驻桌面(普通用户一键设置)——偏好开着就以壁纸形式显示首页,
            // 主窗不弹(托盘 / 热键可唤出);探活守卫同样不得把窗口点亮。
            let home_wallpaper_on = startup_prefs.home_wallpaper_mode;
            auto_refresh::start(app.handle().clone(), !start_hidden && !home_wallpaper_on);
            if home_wallpaper_on {
                home_wallpaper::ensure_user_host(app.handle());
                let _ = hide_main_window(app.handle());
                log::info!("[home-wallpaper] 启动即常驻桌面:已拉起用户模式壁纸并保持主窗隐藏");
            }
            // 2026-10-21 撤(票 L7220 P3):这里原来是一枚"15s 硬超时仍不可见 ⇒ 盲调
            // show()"的兜底线程。它用取可见性那个 getter(is_visible)问"亮没亮",而本票要抓的那个
            // 失效型下 webview 列表是空的、阻塞 getter 永不返回 ⇒ 线程自己也静默(取证:
            // 40 次启动里守卫开火 0 次,兜底也没留下任何一行)。判据已被上面那枚
            // `startup_health_gate` 取代(排在 `auto_refresh::start` 之前),它只读原子标志;
            // "绝不黑窗"那一语义由 `on_page_load` 的点亮支单独保住(同一次置位)。
            // 2026-08-16 修复:autostart 插件透传 --minimized(开机自启最小化到托盘),
            // 此前无任何 args 解析,开机自启会直接弹出主窗口。须在恢复窗口状态后执行。
            // 2026-09-28 立:**用户开关压过命令行参数** —— 这条反直觉,所以把理由写全:
            // - 契约的字面写法是「带 `--minimized` 或 launch_minimized=true ⇒ 隐藏」;
            // - 同一份契约又规定「带 `--minimized` 而 launch_minimized=false ⇒ 显示窗口」。
            //   两条同时成立的唯一自洽解就是"只看 launch_minimized",参数不再改变结果。
            // - 为什么必须这样:`--minimized` 是 autostart 插件注册启动项时**写死**的
            //   (见上面 tauri_plugin_autostart::init 的 Some(vec!["--minimized"])),用户只要
            //   开过一次自启,每次开机就都带着它。让参数说了算,等于"启动后进后台"这个开关
            //   一旦关掉就再也打不开 —— 持久化的用户选择被一条他改不动的命令行参数覆盖。
            // ⚠️ 如实登记行为变更:此前"开机自启即最小化"是默认表现,现在默认档
            //   launch_minimized=false ⇒ 自启也会弹窗口;要老表现请把该开关打开。
            // ⚠️ 2026-10-13 再修订(判据全文见 should_start_hidden):开关不再压制手动启动 ——
            //   launch_minimized=true 但**不带** --minimized(双击桌面快捷方式)⇒ 照常显示窗口。
            // 观测点(G-1038429 采样归因用,非 show 调用):把"本次到底是哪一档配置"落进日志,
            // 否则 5 趟采样只有外部读数、没有同一趟的配置自证。
            log::info!(
                "[window-show] site=startup_tray_gate trigger=非 show 调用——本次启动可见性闸门读数:\
                 launch_minimized={} ∧ argv_has_minimized={} ⇒ start_hidden={} ⇒ reveal_on_probe={}",
                startup_prefs.launch_minimized,
                argv_has_minimized,
                start_hidden,
                !start_hidden
            );
            if start_hidden {
                let _ = hide_main_window(app.handle());
            } else if argv_has_minimized {
                // 参数被盖掉这件事必须看得见,不能静默(否则下次没人知道为什么"自启不最小化了")。
                log::info!(
                    "[desktop-prefs] 带了 --minimized 但 launch_minimized=false ⇒ 按用户开关显示窗口\
                     (开关优先于参数,理由见上)"
                );
            } else if startup_prefs.launch_minimized {
                // 反向也一样要留痕:否则下次排查"明明勾着开关怎么还弹窗"会以为开关失效。
                log::info!(
                    "[desktop-prefs] 手动启动(无 --minimized)但 launch_minimized=true ⇒ 照常显示窗口\
                     (双击是明确的打开界面意图,开关只管开机自启)"
                );
            }
            // 注册全局快捷键(2026-07-29 扩充:3 个系统级快捷键)
            // 系统级 = 窗口失焦也能触发(与浏览器内 keydown 互补)
            // Ctrl+K 不注册(浏览器内 use-global-shortcuts.ts 已处理,窗口聚焦时用)
            // Ctrl+Shift+I:唤起/隐藏主窗口(原有,浏览器内无法监听)
            let _ = app.global_shortcut().on_shortcut("Ctrl+Shift+I", |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    if silent_launch_requested() {
                        return;
                    }
                    if let Some(window) = app.get_webview_window("main") {
                        if window.is_visible().unwrap_or(false) {
                            let _ = hide_main_window(app);
                        } else {
                            log::info!("[window-show] site=shortcut_ctrl_shift_i trigger=用户按全局快捷键 Ctrl+Shift+I");
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                }
            });
            // Ctrl+Shift+N:新建对话(系统级,窗口失焦也能触发;窗口聚焦时浏览器内也会触发,前端去重)
            let _ = app.global_shortcut().on_shortcut("Ctrl+Shift+N", |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    if silent_launch_requested() {
                        return;
                    }
                    if let Some(window) = app.get_webview_window("main") {
                        if let Err(e) = window.emit("desktop-shortcut", "new_chat") {
                            log::warn!("[desktop-event] emit desktop-shortcut failed: {}", e);
                        }
                        log::info!("[window-show] site=shortcut_ctrl_shift_n trigger=用户按全局快捷键 Ctrl+Shift+N(新建对话)");
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            });
            // Ctrl+Shift+S:截屏(与 Alt+A 同一个动作:呼出微信式截屏覆盖层)。
            // 2026-12-31 前这里只 emit 给前端弹「选文件」框;现改走原生截屏覆盖层,
            // 不再需要主窗显示/聚焦,也不受主窗是否在运行影响。
            let _ = app.global_shortcut().on_shortcut("Ctrl+Shift+S", |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    if silent_launch_requested() {
                        return;
                    }
                    if let Err(err) = desktop_screenshot_overlay::open(app) {
                        log::warn!("[screenshot] Ctrl+Shift+S 触发截屏失败: {err}");
                        auto_refresh::notify(app, "截屏未能打开", &err);
                    }
                }
            });
            // Ctrl+Shift+U:唤起 AI 总管(2026-12-04 立)。
            // 为什么不是 Ctrl+U:系统级热键在整个操作系统范围内生效,Ctrl+U 在编辑器里是
            // "下划线"、在浏览器里是"查看源码",抢走这两个语义的代价远大于收益;
            // Ctrl+Shift+U 在主流应用里基本无主,且与 web 端**应用内** Ctrl+U 形成互补:
            // 窗口内轻量随手按,任何应用前台时用系统级这枚。
            let _ = app.global_shortcut().on_shortcut("Ctrl+Shift+U", |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    if silent_launch_requested() {
                        return;
                    }
                    if let Err(e) = toggle_master_float(app) {
                        log::warn!("[desktop-event] toggle master float failed: {e}");
                        // 与托盘同一条回落:悬浮窗起不来就去主窗口展开侧边栏
                        deliver_tray_action(app, "master");
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                }
            });
            // Ctrl+Alt+H:唤起/收起 桌面助手类桌面协作条 HUD(系统级,任何应用前台都可按)。
            // 用户在设置页保存过则优先用自定义键,否则回落 IHUI_DESKTOP_HUD_SHORTCUT / 默认值;
            // 非法或注册失败只记日志,不影响其它快捷键。
            let hud_shortcut = desktop_xiaofang_settings::effective_hud_shortcut();
            if let Err(error) =
                desktop_hud_window::install_initial_hud_shortcut(app.handle(), &hud_shortcut)
            {
                log::warn!("[desktop-hud] 注册全局快捷键 {hud_shortcut} 失败: {error}");
            }
            // Ctrl+Alt+D:语音会话进行中随时在语音/打字之间切换。
            // 固定键,不走设置存储;与上方打开/收起快捷键冲突或系统占用时只记日志,不影响启动。
            if let Err(error) = desktop_hud_window::install_hud_mode_shortcut(
                app.handle(),
                desktop_hud_window::DEFAULT_HUD_MODE_SHORTCUT,
            ) {
                log::warn!("[desktop-hud] 注册切换语音/打字快捷键失败: {error}");
            }
            // Alt+A:截屏(默认键与微信 Windows 版一致;可在「桌面操控设置 → 快捷键」改键)。
            // 放在协作条快捷键(Ctrl+Alt+H / Ctrl+Alt+D)之后注册,冲突时让既有键优先;
            // 被系统或微信占用时注册失败只提示、不影响其它快捷键。
            match desktop_screenshot_overlay::install_initial_screenshot_shortcut(app.handle()) {
                Ok(shortcut) => log::info!("[screenshot] 截屏快捷键已注册: {shortcut}"),
                Err(err) => {
                    log::warn!("[screenshot] 注册截屏快捷键失败: {err}");
                    auto_refresh::notify(
                        app.handle(),
                        "截屏快捷键不可用",
                        "Alt+A 可能已被其它应用（如微信）占用，可在「桌面操控设置 → 快捷键」里更换。",
                    );
                }
            }
            // 启动后在后台预热隐藏覆盖层窗口,首次按截屏快捷键直接复用(不再临时冷建 WebView2)。
            // 2027-01-01(卡死根治):普通启动的截屏覆盖层预热也从 2.5s 推迟到 12s 以后，
            // 不和主页面首屏/停靠预暖(Finished+3s)抢主线程。生产日志实测这枚隐藏覆盖层
            // 新建 WebView2 build 用时 24.6s，正好叠在启动窗口期；冷启动外链路径维持 8s。
            // 期间若真按 Alt+A 仍走原有按需冷建兜底，功能不受影响。
            let shot_prewarm_delay_ms = if crate::cold_external_boot_active() { 8000 } else { 12000 };
            desktop_screenshot_overlay::schedule_prewarm(app.handle(), shot_prewarm_delay_ms);
            #[cfg(feature = "r8-selftest")]
            if std::env::var("IHUI_R8_SELFTEST").as_deref() == Ok("1") {
                let handle = app.handle().clone();
                let out_path = std::env::var("IHUI_R8_SELFTEST_OUT").unwrap_or_else(|_| {
                    "C:\\IHUI-Build\\r8-selftest-result.json".to_string()
                });
                tauri::async_runtime::spawn(async move {
                    let result = r8_selftest::run(handle.clone()).await;
                    let payload = match &result {
                        Ok(value) => value.clone(),
                        Err(error) => serde_json::json!({ "ok": false, "error": error }),
                    };
                    let _ = std::fs::write(
                        &out_path,
                        serde_json::to_string_pretty(&payload).unwrap_or_else(|_| payload.to_string()),
                    );
                    handle.exit(if result.is_ok() { 0 } else { 1 });
                });
            }
            #[cfg(feature = "desktop-browser-selftest")]
            if std::env::var("IHUI_DESKTOP_BROWSER_SELFTEST").as_deref() == Ok("1") {
                let handle = app.handle().clone();
                let out_path =
                    std::env::var("IHUI_DESKTOP_BROWSER_SELFTEST_OUT").unwrap_or_else(|_| {
                        "D:\\IHUI-Build\\desktop-browser-selftest.json".to_string()
                    });
                tauri::async_runtime::spawn(async move {
                    let result = desktop_browser_selftest::run(handle.clone()).await;
                    let payload = match &result {
                        Ok(value) => value.clone(),
                        Err(error) => serde_json::json!({ "ok": false, "error": error }),
                    };
                    let _ = std::fs::write(
                        &out_path,
                        serde_json::to_string_pretty(&payload)
                            .unwrap_or_else(|_| payload.to_string()),
                    );
                    handle.exit(if result.is_ok() { 0 } else { 1 });
                });
            }
            // 每次启动幂等注册默认浏览器候选；升级换 exe 路径后自动修正。
            // 失败不阻断启动（只影响「设为默认」入口，不影响 App 本体）。
            startup_trace("setup-before-default-browser-register");
            if let Err(e) = crate::default_browser::register() {
                log::warn!("[default-browser] 注册默认浏览器失败: {e}");
            }
            startup_trace("setup-after-default-browser-register");
            // 第二实例在「隐藏消息窗不应答」时会把 URL/唤醒意图落到收件箱；
            // 这里起轮询，保证默认浏览器链接与普通双击都不会静默丢失。
            crate::default_browser::start_inbox_watcher(app.handle().clone());
            // 冷启动由默认浏览器拉起：`--ihui-url <url>` 或系统透传的 http/https。
            let launch_args: Vec<String> = std::env::args().collect();
            if let Some(url) = crate::default_browser::url_from_args(&launch_args) {
                startup_trace("setup-cold-open-link-schedule");
                // 2026-12-28(结构性冷启动):普通冷启动外链在 setup 主线程内直接完成建宿位
                // 与 WebView2 控制器，不再投递异步任务后排队等主线程首帧/建窗消息；主窗已由
                // 配置创建为可见，这里只负责尽快把目标页面挂上并转入首页。
                let cold_sync_open = crate::cold_external_boot_active()
                    && !should_start_hidden_for_launch(
                        startup_prefs.launch_minimized,
                        argv_has_minimized,
                        silent_launch,
                    )
                    && !home_wallpaper_on;
                if cold_sync_open {
                    arm_cold_external_boot_fallback(app.handle());
                    // 两段式主窗:打开外链前先用与 cold-boot.js 同一份引导几何(26% 左栏、
                    // 右侧全高)信任停靠宿位,让外链页在主页尚未挂载时就能显形,不再等首页量边。
                    #[cfg(target_os = "windows")]
                    let mut cold_main_pre_attached = false;
                    #[cfg(target_os = "windows")]
                    if cold_shell_plain_main_active() {
                        crate::embedded_browser_dock::prepare_cold_shell_boot(app.handle());
                        // 从 open_link 起直到本分支完成正式挂载前，主窗子 webview 由这里独占，
                        // 停靠页 on_page_load 里触发的 finish 不得提前补挂（防重复 add_child）。
                        COLD_SHELL_ATTACH_OWNED.store(true, std::sync::atomic::Ordering::SeqCst);
                        // 2027-01-02(极速冷启动·主界面先行):不再在本处抢先挂主界面——那会把
                        // open_link 里的缓存预览拖到控制器建完才显示(实测 155ms -> 960ms)。改为
                        // 由停靠页 create_tab_locked 显示完整窗缓存预览之后、建停靠宿位之前调用
                        // cold_main_preattach_for_dock() 先挂主界面，预览照样 150ms 出场，首页
                        // 又与停靠页创建重叠。可用 IHUI_COLD_MAIN_FIRST=0 回退。
                        let _ = &mut cold_main_pre_attached;
                    }
                    startup_trace("setup-cold-open-link-sync-enter");
                    #[cfg(target_os = "windows")]
                    let cold_thread_priority = ColdThreadPriorityGuard::new();
                    let result = tauri::async_runtime::block_on(
                        crate::embedded_browser_dock::open_link(app.handle().clone(), url.clone()),
                    );
                    #[cfg(target_os = "windows")]
                    drop(cold_thread_priority);
                    startup_trace("setup-cold-open-link-sync-done");
                    // 两段式主窗:停靠外链页已挂上后,立刻把 label=main 的子 webview 挂回
                    // 同一主窗并直接加载线上首页;成功即清引导标志,不再二次 navigate。
                    #[cfg(target_os = "windows")]
                    let cold_shell_attached = COLD_SHELL_MAIN_ATTACHED.load(std::sync::atomic::Ordering::SeqCst);
                    #[cfg(target_os = "windows")]
                    if cold_shell_plain_main_active() && cold_shell_attached {
                        COLD_SHELL_ATTACH_OWNED.store(false, std::sync::atomic::Ordering::SeqCst);
                        startup_trace("cold-shell-main-first-dock-done");
                    }
                    #[cfg(target_os = "windows")]
                    if cold_shell_plain_main_active() && !cold_shell_attached {
                        if result.is_ok() {
                            // 2026-12-31 首屏优先：原固定 2000ms 会在目标页尚未 Finished 时
                            // 抢先建主界面第二套 WebView2 控制器，与仍在加载的目标页并发争抢
                            // 进程启动/主线程，实测把首屏从 ~4s 放大到 20s+。改为 12s 兜底：
                            // 目标页 Finished 后 on_page_load 排的 +500ms 挂载会先覆盖本截止
                            // 时间；只有页面迟迟不 Finished 才由这里兜底，绝不再抢目标页首帧。
                            //
                            // 2027-01-01(并行接管再压·缓存预览兜底)：外链导航在 open_link 返回前
                            // 已提交(wry-navigate-after 早于这里)，旧路径要干等网络回包触发的
                            // PageLoadEvent::Started(实测 400~1500ms)才开始建主界面控制器(同步占
                            // 主线程 300~1000ms)，两段串行把真实页面接管拖到 2~3s。有整窗缓存预览
                            // 兜底时，给目标页请求 120ms 起跑时间后即预约挂主界面：控制器创建与
                            // 目标页网络加载/首帧渲染重叠，预览仍盖到「主界面挂载完成 ∧ 目标页
                            // Finished」才撤，不会露白；无预览兜底时不抢跑，仍用 12s 等页面就绪。
                            let cold_attach_delay_ms: u64 =
                                if crate::cold_preview::show_overlay_active() {
                                    startup_trace("cold-shell-main-attach-early-schedule");
                                    std::env::var("IHUI_COLD_ATTACH_DELAY_MS")
                                        .ok()
                                        .and_then(|v| v.parse::<u64>().ok())
                                        .unwrap_or(0)
                                } else {
                                    12000
                                };
                            match schedule_cold_shell_main_attach_deferred(
                                app.handle(),
                                cold_attach_delay_ms,
                            ) {
                                Ok(()) => {}
                                Err(e) => {
                                    log::warn!(
                                        "[cold-boot] 两段式主窗延后挂载排程失败,立即挂载: {e}"
                                    );
                                    match attach_cold_shell_main_webview(app.handle()) {
                                        Ok(()) => {
                                            complete_cold_shell_boot("open-link-ready-two-phase");
                                        }
                                        Err(e) => {
                                            log::warn!(
                                                "[cold-boot] 两段式主窗第二段挂载失败(等兜底重试): {e}"
                                            );
                                        }
                                    }
                                    COLD_SHELL_ATTACH_OWNED
                                        .store(false, std::sync::atomic::Ordering::SeqCst);
                                }
                            }
                        } else {
                            COLD_SHELL_ATTACH_OWNED
                                .store(false, std::sync::atomic::Ordering::SeqCst);
                        }
                    }
                    #[cfg(not(target_os = "windows"))]
                    let cold_shell_attached = false;
                    match result {
                        Ok(_) => {
                            if !cold_shell_attached {
                                finish_cold_external_boot(app.handle(), "open-link-ready-sync");
                            }
                        }
                        Err(e) => {
                            log::warn!("[default-browser] 同步打开冷启动链接失败: {e}");
                            if !cold_shell_attached {
                                finish_cold_external_boot(app.handle(), "open-link-failed-sync");
                            }
                        }
                    }
                } else {
                    open_external_url_when_ready(app.handle(), url);
                }
            }
            // 2026-12-15:冷启动由文件关联拉起(双击 .md 等) —— 路径经 Launcher 透传到这里。
            // 深链闸门在窗口未就绪时转队列,页面起来后会取回,不会静默吞掉。
            if let Some(file) = file_open_arg(&launch_args) {
                dispatch_file_open(app.handle(), &file);
            }
            // 2026-12-28(实测长尾根因):普通/--minimized 启动后的隐藏 WebView2 空闲预热
            // 会与用户此刻点外链新建标签抢同一 dock profile，把一次外链拖到 3.5~8.2s。
            // 已移除该空闲预热；外链冷启动仍由 dock-env-prewarm 插件预热浏览器进程。
            #[cfg(windows)]
            {
                // 老版本误注册的压缩包/AVI/MKV 关联自愈(见函数注释);幂等,值不在即返回。
                // 2026-12-28(外链秒开):两千多条 HKCU 文件关联读写不能占主线程 —— 实测它
                // 在 setup 末尾同步跑会卡住 add_child 的主线程派发 1~2s,让停靠标签白等;
                // 改到后台线程静默自愈,不阻塞窗口首帧与 WebView2 创建。
                std::thread::spawn(|| {
                    purge_legacy_file_associations();
                    // 2026-12-27:打开方式候选运行时自愈(含 .js/.css 等代码文本档与 Capabilities 注册)。
                    ensure_file_associations_registered();
                });
            }
            // 2026-12-15(李总实报):冷启动主窗偶发落站点 global-error(CDP 实证:首帧
            // 远程页 IPC fetch 被站点 CSP 拦 → hydration 抛错 → 错误边界)。页面内自愈
            // eval 依赖 on_page_load 时序,兜底再加一层**原生侧**判据:窗口标题(原生
            // 属性,不经页面 JS)连续 6 次(每 3s)都拿不到站点名 ⇒ 判定首帧没起来,
            // 带缓存绕过参数重载一次。标题正常则全程零副作用。
            if let Some(w) = app.get_webview_window("main") {
                let probe = w.clone();
                tauri::async_runtime::spawn(async move {
                    for i in 0..4 {
                        tokio::time::sleep(std::time::Duration::from_secs(3)).await;
                        let title = probe.title().unwrap_or_default();
                        if title.contains("智汇") || title.contains("IHUI") {
                            log::info!("[selfheal] 原生兜底:标题正常(title={title} 第{}轮)⇒ 不重载", i + 1);
                            return;
                        }
                    }
                    let cur = probe.url().ok();
                    let target = match cur {
                        Some(u) => {
                            let base = format!("{}://{}{}", u.scheme(), u.host_str().unwrap_or("www.aizhs.top"), u.path());
                            format!("{base}?_ihui_r={}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0))
                        }
                        None => String::new(),
                    };
                    if target.is_empty() {
                        log::warn!("[selfheal] 原生兜底:拿不到主窗 URL,放弃重载");
                        return;
                    }
                    log::warn!("[selfheal] 原生兜底:12s 内标题始终异常 ⇒ 带缓存绕过参数重载 {target}");
                    if let Ok(url) = tauri::Url::parse(&target) {
                        let _ = probe.navigate(url);
                    }
                });
            }
            let _ = app;
            // 2026-12-28(外链秒开续):隐藏常驻启动时把预暖标签排在队列放行之前启动
            // (CREATING 从调用当下就置位，早到的外链会等待并接管，不再落回 2.7s 的冷建路径)。
            if start_hidden
                && !home_wallpaper_on
                && crate::default_browser::url_from_args(&launch_args).is_none()
            {
                if hidden_broker_boot_active() && cold_shell_plain_main_active() {
                    // 隐藏 broker 没有主 WebView2 来上报停靠几何:先绑定宿位几何。
                    // 1.52.9(常驻热壳就绪优先):停靠外链预暖池改到主界面就绪后再后台建，
                    // 不再和主界面预挂抢主线程；主界面先热好，日常点击 5.5ms 直接可用。
                    #[cfg(target_os = "windows")]
                    crate::embedded_browser_dock::prepare_cold_shell_boot(app.handle());
                    #[cfg(target_os = "windows")]
                    crate::schedule_broker_dock_prewarm_after_main(app.handle().clone());
                } else {
                    crate::embedded_browser_dock::schedule_idle_external_prewarm(
                        app.handle().clone(),
                    );
                }
            }
            #[cfg(target_os = "windows")]
            if hidden_broker_boot_active() && cold_shell_plain_main_active() {
                crate::schedule_hidden_broker_cloak_show(app.handle().clone());
            }
            #[cfg(target_os = "windows")]
            if !crate::cold_external_boot_active() && !hidden_broker_boot_active() {
                let prewarm_app = app.handle().clone();
                let _ = std::thread::Builder::new()
                    .name("ihui-dock-env-warm-defer".into())
                    .spawn(move || {
                        std::thread::sleep(std::time::Duration::from_millis(2500));
                        crate::embedded_browser_dock::spawn_dock_environment_prewarm(&prewarm_app);
                    });
            }
            startup_trace("setup-end");
            mark_external_urls_ready_and_drain(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            read_opened_local_file,
            relay_pool_login::relay_pool_login_local,
            set_home_wallpaper_mode,
            default_browser::default_browser_status,
            default_browser::default_browser_register,
            default_browser::default_browser_open_settings,
            native_bridge::get_native_bridge_manifest,
            git_channel_ipc::git_authorize_workspace,
            git_channel_ipc::git_workspace_status,
            git_channel_ipc::git_workspace_diff,
            git_channel_ipc::workspace_index_scan,
            git_channel_ipc::workspace_fulltext_index,
            git_channel_ipc::workspace_fulltext_search,
            workspace_fs_ipc::workspace_pick_root,
            workspace_fs_ipc::workspace_authorize_root,
            workspace_fs_ipc::workspace_fs_info,
            workspace_fs_ipc::workspace_fs_list,
            workspace_fs_ipc::workspace_fs_read,
            workspace_fs_ipc::workspace_fs_stat,
            workspace_fs_ipc::workspace_fs_write,
            workspace_fs_ipc::workspace_fs_remove,
            git_channel_ipc::git_channel_info,
            embedded_browser::embedded_browser_open,
            embedded_browser::embedded_browser_close,
            embedded_browser::embedded_browser_state,
            embedded_browser::embedded_browser_new_tab,
            embedded_browser::embedded_browser_devtools,
            embedded_browser::embedded_browser_pip,
            embedded_browser_agent::embedded_browser_agent,
            embedded_browser_dock::embedded_browser_dock_open,
            embedded_browser_dock::embedded_browser_dock_bounds,
            embedded_browser_dock::embedded_browser_dock_measured,
            embedded_browser_dock::embedded_browser_dock_close,
            embedded_browser_dock::embedded_browser_dock_destroy,
            embedded_browser_dock::embedded_browser_dock_navigate,
            embedded_browser_dock::embedded_browser_dock_back,
            embedded_browser_dock::embedded_browser_dock_forward,
            embedded_browser_dock::embedded_browser_dock_reload,
            embedded_browser_dock::embedded_browser_dock_hard_reload,
            embedded_browser_dock::embedded_browser_dock_repair,
            embedded_browser_dock::embedded_browser_dock_stop,
            embedded_browser_dock::embedded_browser_dock_home,
            embedded_browser_dock::embedded_browser_dock_pick,
            embedded_browser_dock::embedded_browser_dock_url,
            embedded_browser_dock::embedded_browser_dock_get_site_mode,
            embedded_browser_dock::embedded_browser_dock_set_site_mode,
            embedded_browser_dock::embedded_browser_dock_new_tab,
            embedded_browser_dock::embedded_browser_dock_containers,
            embedded_browser_dock::embedded_browser_dock_container_create,
            embedded_browser_dock::embedded_browser_dock_container_rename,
            embedded_browser_dock::embedded_browser_dock_container_update,
            embedded_browser_dock::embedded_browser_dock_proxy_check,
            embedded_browser_dock::embedded_browser_dock_container_select,
            embedded_browser_dock::embedded_browser_dock_container_delete,
            embedded_browser_dock::embedded_browser_dock_switch_tab,
            embedded_browser_dock::embedded_browser_dock_close_tab,
            embedded_browser_dock::embedded_browser_dock_reopen_closed_tab,
            embedded_browser_dock::embedded_browser_dock_duplicate_tab,
            embedded_browser_dock::embedded_browser_dock_close_other_tabs,
            embedded_browser_dock::embedded_browser_dock_close_tabs_to_right,
            embedded_browser_dock::embedded_browser_dock_search_tabs,
            embedded_browser_dock::embedded_browser_dock_reorder_tabs,
            embedded_browser_dock::embedded_browser_dock_tabs,
            embedded_browser_dock::embedded_browser_dock_downloads,
            embedded_browser_dock::embedded_browser_dock_downloads_clear,
            embedded_browser_dock::embedded_browser_dock_download_action,
            embedded_browser_dock::embedded_browser_dock_open_download,
            embedded_browser_dock::embedded_browser_dock_reveal_download,
            embedded_browser_dock::embedded_browser_dock_save_file_as,
            embedded_browser_dock::embedded_browser_dock_save_base64,
            embedded_browser_dock::embedded_browser_dock_page_source,
            embedded_browser_dock::embedded_browser_dock_save_page,
            embedded_browser_dock::embedded_browser_dock_reader_mode,
            embedded_browser_dock::embedded_browser_dock_translate_page,
            embedded_browser_dock::embedded_browser_dock_page_context,
            embedded_browser_dock::embedded_browser_dock_screenshot,
            embedded_browser_dock::embedded_browser_dock_full_screenshot,
            embedded_browser_dock::embedded_browser_dock_select_all,
            embedded_browser_dock::embedded_browser_dock_tab_action,
            embedded_browser_dock::embedded_browser_dock_permissions,
            embedded_browser_dock::embedded_browser_dock_permission_set,
            embedded_browser_dock::embedded_browser_dock_permission_decide,
            embedded_browser_dock::embedded_browser_dock_permission_clear,
            embedded_browser_dock::embedded_browser_dock_clear_site_data,
            embedded_browser_dock::embedded_browser_dock_clear_origin_data,
            embedded_browser_dock::embedded_browser_dock_network_conditions,
            // 设备与环境模拟：build.rs 与 capabilities/default.json 已登记，补进 invoke_handler 让远程页可直接调用。
            embedded_browser_dock::embedded_browser_dock_emulate,
            embedded_browser_dock::embedded_browser_dock_clear_autofill,
            embedded_browser_dock_saved_data::embedded_browser_dock_saved_data_list,
            embedded_browser_dock_saved_data::embedded_browser_dock_saved_password_reveal,
            embedded_browser_dock_saved_data::embedded_browser_dock_saved_password_delete,
            embedded_browser_dock_saved_data::embedded_browser_dock_saved_autofill_delete,
            embedded_browser_dock::embedded_browser_dock_extensions_list,
            embedded_browser_dock::embedded_browser_dock_extension_add,
            embedded_browser_dock::embedded_browser_dock_extension_set_enabled,
            embedded_browser_dock::embedded_browser_dock_extension_remove,
            embedded_browser_dock::embedded_browser_dock_extension_open_page,
            embedded_browser_dock::embedded_browser_dock_print,
            embedded_browser_dock::embedded_browser_dock_print_pdf,
            embedded_browser_dock::embedded_browser_dock_page_visible,
            embedded_browser_dock::embedded_browser_dock_store,
            embedded_browser_dock::embedded_browser_dock_favorite_toggle,
            embedded_browser_dock::embedded_browser_dock_favorite_remove,
            embedded_browser_dock::embedded_browser_dock_history_clear,
            embedded_browser_dock::embedded_browser_dock_popout,
            embedded_browser_dock::embedded_browser_dock_devtools,
            embedded_browser_dock::embedded_browser_dock_zoom,
            embedded_browser_dock::embedded_browser_dock_find,
            browser_pip_window::open_browser_pip_window,
            browser_pip_window::close_browser_pip_window,
            browser_pip_window::set_browser_pip_collapsed,
            browser_pip_window::toggle_browser_pip_collapsed,
            browser_pip_window::handover_browser_pip_window,
            store_browser::store_account_open,
            store_browser::store_account_url,
            store_browser::store_account_session,
            store_browser::store_account_keepalive_target,
            store_browser::store_account_probe,
            browser_bookmarks::embedded_browser_data,
            browser_bookmarks::embedded_browser_replace_data,
            browser_bookmarks::embedded_browser_add_bookmark,
            browser_bookmarks::embedded_browser_update_bookmark,
            browser_bookmarks::embedded_browser_delete_bookmark,
            browser_bookmarks::embedded_browser_clear_history,
            browser_bookmarks::embedded_browser_delete_history,
            browser_bookmarks::embedded_browser_import_system_bookmarks,
            browser_bookmarks::embedded_browser_import_bookmarks_html,
            browser_bookmarks::embedded_browser_export_bookmarks_html,
            browser_bookmarks::embedded_browser_record_history,
            // G4:跨设备执行器状态/开关(渲染端只拿状态,不传命令与路径)
            device_executor::device_executor_status,
            device_executor::device_executor_start,
            device_executor::device_executor_stop,
            device_executor::device_executor_adopt,
            device_executor::device_executor_host_name,
            get_admin_window_info,
            toggle_devtools,
            quit_app,
            set_caption_button_theme,
            set_caption_buttons_suppressed,
            restart_app,
            open_admin_window,
            start_resize,
            resize_window_by,
            window_display_state,
            main_window_action,
            ack_close_ask,
            toggle_fullscreen,
            toggle_always_on_top,
            screenshot_screen,
            // 2026-12-04:远程控制被控端(采集/编码会话),判据在 remote 模块,这里只注册。
            remote::remote_probe,
            remote::remote_session_start,
            remote::remote_session_stop,
            remote::remote_session_stats,
            remote::remote_input_inject,
            remote::remote_transport_connect,
            remote::remote_transport_disconnect,
            remote::remote_transport_status,
            remote::remote_host_engine_status,
            remote::remote_host_engine_ensure,
            remote::remote_host_engine_stop,
            mouse_move,
            mouse_click,
            keyboard_type,
            mouse_scroll,
            keyboard_press,
            keyboard_hotkey,
            active_window,
            computer_control_status,
            computer_control_resume,
            computer_control_stop,
            desktop_hud_window::desktop_hud_voice_update,
            desktop_hud_window::desktop_hud_voice_quick_match,
            desktop_hud_window::desktop_hud_model_usage_update,
            desktop_hud_window::desktop_hud_ask,
            desktop_hud_window::desktop_hud_voice_close,
            desktop_hud_window::desktop_hud_status,
            desktop_hud_window::desktop_hud_action,
            desktop_xiaofang_settings::desktop_xiaofang_settings_get,
            desktop_xiaofang_settings::desktop_xiaofang_settings_set_computer_control,
            desktop_quick_commands::desktop_quick_command_parse,
            desktop_quick_commands::desktop_quick_command_execute,
            clipboard_get,
            clipboard_set,
            read_text_file,
            read_binary_file,
            write_text_file,
            list_dir,
            stat_file,
            save_window_state,
            restore_window_state,
            reset_window_state,
            clear_webview_cache,
            set_tray_status,
            get_tray_always_visible,
            set_tray_always_visible,
            get_desktop_prefs,
            set_desktop_prefs,
            get_browser_settings,
            set_browser_settings,
            resolve_close_choice,
            set_desktop_badge,
            take_pending_deep_links,
            take_pending_tray_actions,
            // 2026-10-09 签到捕获(WP-C):7 条命令,判据与执行都在 checkin_capture.rs,这里只注册。
            checkin_capture::checkin_detect_trae_dir,
            checkin_capture::checkin_capture_jwts,
            checkin_capture::checkin_capture_qoder,
            checkin_capture::checkin_capture_workbuddy,
            checkin_capture::checkin_capture_minimax,
            // 2026-10-16 内嵌浏览器版:窗口开/关统一走 embedded_browser(注册在上方),
            // 这里只留 probe(读内嵌窗 cookie jar + 服务端验证,见 checkin_web_login.rs)。
            checkin_web_login::checkin_workbuddy_web_login_probe,
            checkin_web_login::checkin_workbuddy_web_login_probe_cookie,
            // 2026-12-22 第 240 批:Trae 网页登录探针(读内嵌窗 api.trae.cn cookie jar
            // → GetUserToken 换 JWT),供 checkinTraeWebLoginProbe / Magpie signin 使用。
            checkin_web_login::checkin_trae_web_login_probe,
            // 2026-12-22 第 241 批(F-060 收口):凭据不出 Rust,读 jar 后直接入库/入池。
            checkin_web_login::checkin_workbuddy_web_import,
            checkin_web_login::magpie_browser_login_import,
            // 2026-11-17 号池「豆包网页加号」:开窗统一走 embedded_browser(注册在上方),
            // 这里只留 autofill(把用户填的手机号填进登录页)与 probe(收 cookie + 上游核验)。
            doubao_web_login::doubao_web_login_autofill,
            doubao_web_login::doubao_web_login_probe,
            checkin_capture::checkin_reset_device_ids,
            checkin_capture::checkin_get_public_ip,
            checkin_capture::checkin_one_click_reset,
            checkin_capture::checkin_audit_trae_residual,
            checkin_capture::checkin_snapshot_backup,
            checkin_capture::checkin_snapshot_restore,
    checkin_capture::checkin_snapshot_list,
    checkin_capture::checkin_snapshot_delete,
    workbuddy_reset::workbuddy_reset_probe,
    workbuddy_reset::workbuddy_reset_maintenance,
    workbuddy_reset::workbuddy_reset_logout,
    workbuddy_reset::workbuddy_reset_plan,
    workbuddy_reset::workbuddy_quarantine_list,
    workbuddy_reset::workbuddy_quarantine_restore,
    workbuddy_reset::workbuddy_quarantine_delete,
    workbuddy_reset::workbuddy_reset_history,
    qoder_reset::qoder_reset_probe,
    qoder_reset::qoder_reset_plan,
    qoder_reset::qoder_reset_maintenance,
    qoder_reset::qoder_reset_logout,
    qoder_reset::qoder_reset_factory,
    qoder_reset::qoder_quarantine_list,
    qoder_reset::qoder_quarantine_restore,
    qoder_reset::qoder_quarantine_delete,
    qoder_reset::qoder_reset_history,
    qoder_reset::checkin_audit_qoder_residual,
    workbuddy_reset::checkin_audit_workbuddy_residual,
    minimax_reset::minimax_reset_probe,
    minimax_reset::minimax_reset_plan,
    minimax_reset::minimax_reset_maintenance,
    minimax_reset::minimax_reset_logout,
    minimax_reset::minimax_reset_factory,
    minimax_reset::minimax_quarantine_list,
    minimax_reset::minimax_quarantine_restore,
    minimax_reset::minimax_quarantine_delete,
    minimax_reset::minimax_reset_history,
    minimax_reset::checkin_audit_minimax_residual,
    checkin_capture::checkin_one_click_reset_all,
    workbuddy_reset::workbuddy_reset_factory,
    // 2026-10-26 立:屏幕即手 operator。operator_decide=纯决策预览(不碰屏幕);
    // operator_execute=真实截屏→决策→键鼠执行。判据纯函数见 operator.rs。
    operator::operator_decide,
    operator::operator_execute,
    // 2026-11-05 立(桌面 store 越权 P0):远程面唯一的两条 store 通道,
    // 文件/key 白名单 + 路径守卫,替代此前的 store:default 全局授权。
    store_path::store_read_entry,
    store_path::store_write_entry,
    // 2026-12-29 立:跨重装恢复登录的窄口(只读写/清一份 DPAPI 加密的 refresh 凭据,不暴露任意文件)。
    auth_recovery_store::auth_recovery_read,
    auth_recovery_store::auth_recovery_write,
    auth_recovery_store::auth_recovery_clear,
    // 2026-11-15 立(终端执行层,T3§A/T4§A):跨平台 PTY 会话 + 环形缓冲 + 进程树清理。
    // 执行层 terminal_session.rs(纯 std 可单测),命令胶水 terminal_ipc.rs。
    terminal_ipc::terminal_start,
    terminal_ipc::terminal_poll,
    terminal_ipc::terminal_read,
    terminal_ipc::terminal_write,
    terminal_ipc::terminal_kill,
    terminal_ipc::terminal_list,
    terminal_ipc::terminal_remove,
    // 2026-11-23 立(五程序原生取证 B2-01):沙箱能力三态探测。只读、不起进程;
    // 前端在起终端/执行前调这条,拿到 supported / 原因码 / 未判定原因再决定。
    sandbox_ipc::sandbox_capability,
    sandbox_ipc::sandbox_tiers,
    sandbox_ipc::ipc_channel_selftest,
    sandbox_ipc::native_module_probe,
    // 2026-11-23 立(B3-05):通知权限三态查询(只读;区分"用户关了"与"链路故障")。
    query_notification_permission,
    set_sleep_prevention,
    // 2026-11-23 立(B2-10):出站拦截四桶计数(只读;埋点挂在 guard_egress_target)。
    sandbox_egress_metrics,
    sandbox_self_test,
    // 2026-11-23 立(B3-06):剪贴板一次性读取票据(发票 + 凭票读一次)。
    clipboard_issue_grant,
    clipboard_read_with_grant,
    // 2026-11-23 立(B3-04):提交内存余量预判(只读;unjudged 不等于有余量)。
    system_memory_pressure,
    // 2026-11-24 立:稳定 Launcher 更新链(Windows)。check 只读 feed;stage 后台
    // 下载/验签/解压;restart 用 42 交棒给父 Launcher;rollback 只写 pending。
    update_v2::update_v2_check,
    update_v2::update_v2_stage,
    update_v2::update_v2_ready,
    update_v2::update_v2_take_rollback_notice,
    update_v2::update_v2_defer_auto_restart,
    update_v2::update_v2_restart,
    update_v2::update_v2_rollback,
    update_v2::update_v2_sync_autostart,
    update_v2::update_v2_disable_broker_autostart,
    // 2026-12-26 立:「网络加速 · 8K」开关与状态（设置页客户端卡片 → 本机托管）。
    net_accel::net_accel_status,
    net_accel::net_accel_enable,
    net_accel::net_accel_disable,
    net_accel::net_accel_watch_8k,
    // 2027-01-02 立:「Smooth 桌面任务栏」内置桌面工具（设置页客户端卡片 → 状态 / 一键启用 / 一键停用）。
    smooth_tool::smooth_tool_status,
    smooth_tool::smooth_tool_enable,
    smooth_tool::smooth_tool_disable,
    // 2026-12-31 立:微信式快捷键截屏覆盖层(只授权本机 desktop-screenshot-* 窗口,远程页不直达)。
    desktop_screenshot_overlay::screenshot_overlay_open,
    desktop_screenshot_overlay::screenshot_overlay_init,
    desktop_screenshot_overlay::screenshot_overlay_ready,
    desktop_screenshot_overlay::screenshot_overlay_done,
    desktop_screenshot_overlay::screenshot_overlay_save,
    desktop_screenshot_overlay::screenshot_overlay_cancel,
    desktop_screenshot_overlay::screenshot_overlay_selection_changed,
    desktop_screenshot_overlay::screenshot_overlay_focus,
    desktop_screenshot_overlay::screenshot_overlay_window_at,
    desktop_screenshot_overlay::screenshot_overlay_ocr,
    desktop_screenshot_overlay::screenshot_overlay_pin,
    desktop_screenshot_overlay::screenshot_pin_init,
    desktop_screenshot_overlay::screenshot_pin_ready,
    desktop_screenshot_overlay::screenshot_pin_close,
    desktop_screenshot_overlay::screenshot_pin_drag
        ])
        .build(context)
        .map(|app| {
            // 退出清理：停掉加速子进程并把系统代理还原（保留开启标记，下次启动自动恢复）。
            app.run(|_handle, event| {
                if let tauri::RunEvent::Exit = event {
                    net_accel::on_app_exit();
                }
            });
        })
        .unwrap_or_else(|e| {
            // 2026-07-22 P0 Round 5 鲁棒性加固:主入口 panic → 写 crash log + exit(1)
            // 原:.expect() 会 panic 导致"应用已停止运行"弹窗,无 crash log 落盘
            // 新:尝试写 crash log 到 APPDATA/LOCALAPPDATA(不依赖额外 crate),失败也 exit(1)
            let ts = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let log_content = format!(
                "IHUI Desktop crash report\nTimestamp: {}\nError: {}\n\n{:?}",
                ts, e, e
            );
            // 尝试写 crash log(Windows: %APPDATA%,macOS/Linux: $HOME)
            let written = (|| {
                let base = std::env::var_os("APPDATA")
                    .or_else(|| std::env::var_os("XDG_DATA_HOME"))
                    .or_else(|| std::env::var_os("HOME"))?;
                let log_dir = std::path::Path::new(&base).join("com.ihui.ai").join("logs");
                std::fs::create_dir_all(&log_dir).ok()?;
                let log_path = log_dir.join(format!("crash-{}.log", ts));
                std::fs::write(&log_path, &log_content).ok()?;
                Some(log_path)
            })();
            match &written {
                // crash handler 在 tauri_plugin_log 初始化之前触发,log::error! 会丢失,
                // 用 eprintln! 保证 stderr 至少有输出(父进程可捕获),crash log 文件已落盘
                Some(p) => eprintln!("[crash] IHUI Desktop error log written to: {:?}", p),
                None => eprintln!("[crash] IHUI Desktop error (log write failed): {}", log_content),
            }
            std::process::exit(1);
        });
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
