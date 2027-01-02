// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! L07 桥版本握手(壳侧真源),2026-11-26。
//!
//! web 侧启动时调 `get_native_bridge_manifest`,拿协议版本、包版本、支持的命令清单
//! 与清单摘要,与自己的注册表比对。缺命令/摘要不符就整体禁用桌面入口。
//!
//! 摘要算法必须与 `apps/web/src/lib/native-bridge-handshake.ts` 一致:
//! FNV-1a 32-bit,输入排序后的命令名,名字之间一个 `\n`。
//! 清单这里手工维护一份 —— CI 的 `check-desktop-invoke-registry.mjs` 会拿它和
//! web 注册表逐名比对,任何一侧漏更新都会红。

use serde::Serialize;

/// 协议版本:web 与壳必须同时改、同时发;单边改即视为不兼容。
pub const NATIVE_BRIDGE_PROTOCOL_VERSION: u32 = 1;

/// web → Rust 的全部命令(与 `apps/web/src/lib/desktop-commands.ts` 一一对应)。
pub const BRIDGE_COMMANDS: &[&str] = &[
    "resolve_close_choice",
    "set_desktop_badge",
    "desktop_hud_voice_update",
    "desktop_hud_model_usage_update",
    "desktop_hud_voice_close",
    // 2026-12-24:读取本机 Xiaofang 设置(主窗实时语音启动前取自定义长期指令,只读)。
    "desktop_xiaofang_settings_get",
    // 2026-12-24:侧栏桌面操控菜单/设置页经 desktop_hud_action 打开协作条/设置/急停/恢复/改键。
    "desktop_hud_action",
    // 2026-12-26:「网络加速 · 8K」本机托管开关与状态（设置页客户端卡片）。
    "net_accel_status",
    "net_accel_enable",
    "net_accel_disable",
    "net_accel_watch_8k",
    // 2027-01-02:「Smooth 桌面任务栏」内置桌面工具(状态/一键启用/一键停用;上游 GPL-3.0 源码在 tools/smooth/)。
    "smooth_tool_status",
    "smooth_tool_enable",
    "smooth_tool_disable",
    "open_browser_pip_window",
    "close_browser_pip_window",
    "handover_browser_pip_window",
    "embedded_browser_dock_tabs",
    "remote_transport_connect",
    "remote_transport_disconnect",
    "remote_transport_status",
    // 2027-01-02:补齐清单漂移——web 注册表与壳侧 generate_handler 都已有、桥清单漏登的 4 条
    // （remote_host_engine_status/ensure/stop 内置 Python 被控端 + update_v2_disable_broker_autostart）。
    "remote_host_engine_status",
    "remote_host_engine_ensure",
    "remote_host_engine_stop",
    "update_v2_disable_broker_autostart",
    "set_tray_always_visible",
    "set_caption_button_theme",
    "set_caption_buttons_suppressed",
    "open_admin_window",
    "toggle_devtools",
    "quit_app",
    "query_notification_permission",
    "save_window_state",
    "restore_window_state",
    "reset_window_state",
    "resize_window_by",
    "window_display_state",
    // 2026-12-30:主窗三键/双击走原生 Win32 入口(绕开 tao apply_diff 把主窗藏掉)。
    "main_window_action",
    // 2026-12-30:关窗询问前端已挂载确认(解除 30s 看门狗兜底隐藏)。
    "ack_close_ask",
    "set_tray_status",
    "set_sleep_prevention",
    "update_v2_sync_autostart",
    "update_v2_stage",
    // 2026-12-31:用户点“一会再说”推迟自动重启(取消壳侧兜底自动重启)。
    "update_v2_defer_auto_restart",
    "update_v2_restart",
    "get_native_bridge_manifest",
    // 2026-12-13:内嵌浏览器停靠页修复(他人已入 web 注册表,本轮补齐壳侧清单)
    "embedded_browser_dock_repair",
    // 2026-12-13:首页常驻桌面一键设置(普通用户自助;admin 大屏仍走系统服务装配)
    "set_home_wallpaper_mode",
    // 2026-12-15:「设为默认浏览器」从托盘菜单迁到 设置 → 客户端卡(托盘不再有固定项)。
    // 三条命令原本只由托盘 match 分支调用,现改由 web 设置卡经 IPC 调用。
    "default_browser_status",
    "default_browser_register",
    "default_browser_open_settings",
    // 2026-12-26:通过系统「打开方式」交来的本地文件读取(路径白名单校验在壳侧命令内)。
    "read_opened_local_file",
    // 2026-12-30:号池账号写入本机客户端(桌面壳本地执行并弹原生确认,Web 只在桌面端使用)。
    "relay_pool_login_local",
];

#[derive(Debug, Serialize)]
pub struct NativeBridgeManifest {
    pub protocol_version: u32,
    pub version: String,
    pub methods: Vec<&'static str>,
    pub method_digest: String,
}

/// FNV-1a 32-bit,输出 8 位小写十六进制。与 web 侧逐字节同构。
pub fn bridge_method_digest(methods: &[&str]) -> String {
    let mut sorted: Vec<&str> = methods.to_vec();
    sorted.sort_unstable();
    let mut hash: u32 = 0x811c_9dc5;
    for (i, name) in sorted.iter().enumerate() {
        if i > 0 {
            hash ^= 0x0a;
            hash = hash.wrapping_mul(0x0100_0193);
        }
        for byte in name.as_bytes() {
            hash ^= *byte as u32;
            hash = hash.wrapping_mul(0x0100_0193);
        }
    }
    format!("{hash:08x}")
}

/// 返回壳侧桥清单（协议版本、方法名与摘要），供 web 启动握手。
#[tauri::command]
pub fn get_native_bridge_manifest(app: tauri::AppHandle) -> NativeBridgeManifest {
    NativeBridgeManifest {
        protocol_version: NATIVE_BRIDGE_PROTOCOL_VERSION,
        version: app.package_info().version.to_string(),
        methods: BRIDGE_COMMANDS.to_vec(),
        method_digest: bridge_method_digest(BRIDGE_COMMANDS),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn digest_matches_web_contract() {
        // 这个常量由 web 侧同名算法算出;两边任何一侧改算法/改清单都会在这里红。
        // 2026-12-13:清单并集到 28 项(补 embedded_browser_dock_repair 与 set_home_wallpaper_mode)。
        // 2026-12-15:并到 31 项(补 default_browser_status/register/open_settings ——
        // 「设为默认浏览器」从托盘菜单迁到设置页,需要 web 侧能直接调这三条)。
        // 2026-12-24:并到 36 项(补 dock_repair / wallpaper_mode / 模型用量上报 / Xiaofang 设置读取 / 桌面操控动作)。
        // 2026-12-26:并到 39 项(补 net_accel_status/enable/disable 三条网络加速开关)。
        // 2026-12-26:并到 40 项(补 read_opened_local_file,与 web 注册表 DESKTOP_COMMAND_VALUES 逐名一致)。
        // 2026-12-27:并到 41 项(补 net_accel_watch_8k 一键看 8K 在线视频)。
        // 2026-12-30:并到 42 项(补 relay_pool_login_local 号池账号写入本机客户端)。
        // 2026-12-31:并到 45 项(补 update_v2_defer_auto_restart；之前清单已扩到 44 项但摘要常量未同步，本轮按真实清单校准)。
        // 2027-01-02:并到 53 项(补 smooth_tool_status/enable/disable 三条「Smooth 桌面任务栏」内置工具命令)。
        assert_eq!(bridge_method_digest(BRIDGE_COMMANDS), "8ea66206");
    }

    #[test]
    fn manifest_lists_every_command_once() {
        let mut seen = std::collections::HashSet::new();
        for name in BRIDGE_COMMANDS {
            assert!(seen.insert(*name), "重复命令: {name}");
        }
        assert_eq!(seen.len(), BRIDGE_COMMANDS.len());
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
