// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-10-10 根治:「远程页所有自定义命令 Plugin not found」。
// 病根(实锤于 tauri-build-2.6.3/src/acl.rs + tauri-2.11.5/src/ipc/authority.rs):
//   `tauri_build::build()` 默认 AppManifest::commands=&[] ⇒ 不生成 __app__ ACL 清单 ⇒
//   远程页(https://aizhs.top,薄壳化后主窗口加载它)调任何应用命令都解析不到授权条目,
//   报 "not allowed. Plugin not found"。本地 origin(应用内占位页)不受此限,故 dev 期
//   看不出问题;线上所有页面侧自定义命令(含 2026-10-09 签到捕获 WP-C 的 7 条)全灭。
// 修法:try_build + AppManifest::commands(全量命令表)⇒ 自动生成 allow-<命令>/deny-<命令>
//   权限;再在 capabilities/default.json 里对这些 allow-* 放行(远程 origin 生效)。
// 维护约定:在 lib.rs 的 invoke_handler 增删命令时,必须同步维护下面这张表与
//   capabilities/default.json 的 allow-* 清单(两处缺一即远程页该命令失效)。

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&[
            "get_app_info",
            "git_authorize_workspace",
            "git_workspace_status",
            "git_workspace_diff",
            "workspace_index_scan",
            "workspace_fulltext_index",
            "workspace_fulltext_search",
            // 2026-11-19 本机工作区文件通道(工作区=本机目录,与 Qoder/Trae 同构)。
            // 维护约定同上:本表 ∧ lib.rs 的 invoke_handler ∧ capabilities/default.json 的 allow-* 三处缺一即远程页失效。
            "workspace_pick_root",
            "workspace_authorize_root",
            "workspace_fs_info",
            "workspace_fs_list",
            "workspace_fs_read",
            "workspace_fs_stat",
            "workspace_fs_write",
            "workspace_fs_remove",
            "git_channel_info",
            "embedded_browser_open",
            "embedded_browser_close",
            "embedded_browser_state",
            "embedded_browser_new_tab",
            "embedded_browser_devtools",
            // 2026-11-30:AI 自主操控内置浏览器(页面级动作执行面)。
            // 只登记命令名不够 —— capabilities/default.json 必须同时放行
            // allow-embedded-browser-agent,否则线上页(https://aizhs.top)调不到。
            "embedded_browser_agent",
            "embedded_browser_dock_open",
            "embedded_browser_dock_bounds",
            "embedded_browser_dock_measured",
            "embedded_browser_dock_close",
            "embedded_browser_dock_destroy",
            "embedded_browser_dock_navigate",
            "embedded_browser_dock_back",
            "embedded_browser_dock_forward",
            "embedded_browser_dock_reload",
            "embedded_browser_dock_hard_reload",
            // 2026-12-10:白屏自愈的确定出口 —— 只清磁盘缓存(不动 Cookie)后重载。
            "embedded_browser_dock_repair",
            "embedded_browser_dock_stop",
            "embedded_browser_dock_home",
            "embedded_browser_dock_pick",
            "embedded_browser_dock_url",
            "embedded_browser_dock_get_site_mode",
            "embedded_browser_dock_set_site_mode",
            "embedded_browser_dock_new_tab",
            "embedded_browser_dock_containers",
            "embedded_browser_dock_container_create",
            "embedded_browser_dock_container_rename",
            "embedded_browser_dock_container_update",
            "embedded_browser_dock_proxy_check",
            "embedded_browser_dock_container_select",
            "embedded_browser_dock_container_delete",
            "embedded_browser_dock_switch_tab",
            "embedded_browser_dock_close_tab",
            "embedded_browser_dock_reopen_closed_tab",
            "embedded_browser_dock_duplicate_tab",
            "embedded_browser_dock_close_other_tabs",
            "embedded_browser_dock_close_tabs_to_right",
            "embedded_browser_dock_search_tabs",
            "embedded_browser_dock_reorder_tabs",
            "embedded_browser_dock_tabs",
            "embedded_browser_dock_downloads",
            "embedded_browser_dock_downloads_clear",
            "embedded_browser_dock_download_action",
            "embedded_browser_dock_open_download",
            "embedded_browser_dock_reveal_download",
            "embedded_browser_dock_save_file_as",
            "embedded_browser_dock_save_base64",
            "embedded_browser_dock_page_source",
            "embedded_browser_dock_save_page",
            "embedded_browser_dock_reader_mode",
            "embedded_browser_dock_translate_page",
            "embedded_browser_dock_page_context",
            "embedded_browser_dock_screenshot",
            "embedded_browser_dock_full_screenshot",
            "embedded_browser_dock_select_all",
            "embedded_browser_dock_tab_action",
            "embedded_browser_dock_permissions",
            "embedded_browser_dock_permission_set",
            "embedded_browser_dock_permission_decide",
            "embedded_browser_dock_permission_clear",
            "embedded_browser_dock_clear_site_data",
            "embedded_browser_dock_clear_origin_data",
            "embedded_browser_dock_network_conditions",
            "embedded_browser_dock_emulate",
            "embedded_browser_dock_clear_autofill",
            "embedded_browser_dock_saved_data_list",
            "embedded_browser_dock_saved_password_reveal",
            "embedded_browser_dock_saved_password_delete",
            "embedded_browser_dock_saved_autofill_delete",
            "embedded_browser_dock_extensions_list",
            "embedded_browser_dock_extension_add",
            "embedded_browser_dock_extension_set_enabled",
            "embedded_browser_dock_extension_remove",
            "embedded_browser_dock_extension_open_page",
            "embedded_browser_dock_print",
            "embedded_browser_dock_print_pdf",
            "embedded_browser_dock_page_visible",
            "embedded_browser_dock_store",
            "embedded_browser_dock_favorite_toggle",
            "embedded_browser_dock_favorite_remove",
            "embedded_browser_dock_history_clear",
            "embedded_browser_dock_popout",
            "embedded_browser_dock_devtools",
            "embedded_browser_dock_zoom",
            "embedded_browser_dock_find",
            "embedded_browser_data",
            "embedded_browser_replace_data",
            "embedded_browser_add_bookmark",
            "embedded_browser_update_bookmark",
            "embedded_browser_delete_bookmark",
            "embedded_browser_clear_history",
            "embedded_browser_delete_history",
            "embedded_browser_import_system_bookmarks",
            "embedded_browser_import_bookmarks_html",
            "embedded_browser_export_bookmarks_html",
            "embedded_browser_record_history",
    // 2026-11-25:画中画小窗(缩窗 + 置顶)
    "embedded_browser_pip",
    // 2026-11-25:AI 画中画监看窗(独立窗口加载 Web /browser-pip)
    "open_browser_pip_window",
    "close_browser_pip_window",
    "set_browser_pip_collapsed",
    "toggle_browser_pip_collapsed",
    "handover_browser_pip_window",
            // 2026-11-14 应用上架平台:每账号独立 WebView2 profile 的登录窗
            "store_account_open",
            "store_account_url",
            "store_account_session",
            "store_account_keepalive_target",
            "store_account_probe",
            "get_admin_window_info",
            "get_native_bridge_manifest",
            "toggle_devtools",
            "quit_app",
            "set_caption_button_theme",
            "set_caption_buttons_suppressed",
            "restart_app",
            "open_admin_window",
            "start_resize",
            "resize_window_by",
            "window_display_state",
            "main_window_action",
            "toggle_fullscreen",
            "toggle_always_on_top",
            "ack_close_ask",
            "screenshot_screen",
            "mouse_move",
            "mouse_click",
            "keyboard_type",
            "mouse_scroll",
            "keyboard_press",
            "keyboard_hotkey",
            "active_window",
            "clipboard_get",
            "clipboard_set",
            "computer_control_status",
            "computer_control_resume",
            "computer_control_stop",
            "desktop_hud_voice_update",
            "desktop_hud_voice_quick_match",
            "desktop_hud_model_usage_update",
            "desktop_hud_ask",
            "desktop_hud_voice_close",
            "desktop_hud_status",
            "desktop_hud_action",
            "desktop_xiaofang_settings_get",
            "desktop_xiaofang_settings_set_computer_control",
            // 2026-12-26:「网络加速 · 8K」开关与状态（设置页客户端卡片 → 本机托管）
            "net_accel_status",
            "net_accel_enable",
            "net_accel_disable",
            "desktop_quick_command_parse",
            "desktop_quick_command_execute",
            "read_text_file",
            "read_binary_file",
            "write_text_file",
            "list_dir",
            "stat_file",
            "save_window_state",
            "restore_window_state",
            "reset_window_state",
            "clear_webview_cache",
            "set_tray_status",
            "get_tray_always_visible",
            "set_tray_always_visible",
            "get_desktop_prefs",
            "set_desktop_prefs",
            "get_browser_settings",
            "set_browser_settings",
            "resolve_close_choice",
            "set_desktop_badge",
            "take_pending_deep_links",
            "take_pending_tray_actions",
            // 2026-12-27:系统文件关联双击 → 主窗统一办公系统打开;仅允许读取本次
            // 桌面壳登记白名单内的文件(与 capabilities/default.json 的
            // allow-read-opened-local-file 同批登记;2026-12-24 与 2026-12-26 两次
            // 重排该表时被整行删掉过,回归钉 capabilities-remote-invoke-registry 已接入 CHECK_ALL)。
            "read_opened_local_file",
            // 2026-12-30:号池账号写入本机客户端(桌面端本地执行,壳侧原生确认闸)。
            "relay_pool_login_local",
            // 2026-12-31:远控页(https://www.aizhs.top/remote)经 Tauri IPC 调用;
            // 与 capabilities/default.json 的 allow-* 同批登记,缺一远程页全部调用失败。
            "remote_transport_connect",
            "remote_transport_disconnect",
            "remote_transport_status",
            "remote_host_engine_status",
            "remote_host_engine_ensure",
            "remote_host_engine_stop",
            // 2026-12-31:补齐 web 注册表存量缺失的 7 条命令,避免远程页调用被 ACL 拒。
            "net_accel_watch_8k",
            "set_home_wallpaper_mode",
            "update_v2_disable_broker_autostart",
            "update_v2_defer_auto_restart",
            "default_browser_status",
            "default_browser_register",
            "default_browser_open_settings",
            "checkin_detect_trae_dir",
            "checkin_capture_jwts",
            "checkin_capture_qoder",
            "checkin_capture_workbuddy",
            // 2026-10-16 内嵌浏览器改版:外部 Chrome 的 open_in_chrome/close_in_chrome 已删除
            // (三处调用点全部改走内嵌浏览器),登录窗开/关统一用 embedded_browser_*。
            "checkin_workbuddy_web_login_probe",
            // F-060:粘贴 Cookie 探测命令此前从未进过本表(远程页解析不到授权条目,
            // 与 probe 同批补齐;F-047 教训:本表与 default.json 的 allow-* 两处缺一即失效)
            "checkin_workbuddy_web_login_probe_cookie",
            // F-060:jar 探测路径的入库命令(与 capabilities/default.json 的
            // allow-checkin-workbuddy-web-import 同批登记,F-047 教训:两处缺一即失效)
            "checkin_workbuddy_web_import",
            "checkin_reset_device_ids",
            "checkin_get_public_ip",
            "checkin_one_click_reset",
            "checkin_audit_trae_residual",
            "checkin_audit_qoder_residual",
            "checkin_snapshot_backup",
            "checkin_snapshot_restore",
            "checkin_snapshot_list",
            "checkin_snapshot_delete",
            "qoder_reset_probe",
            "qoder_reset_plan",
            "qoder_reset_maintenance",
            "qoder_reset_logout",
            "qoder_reset_factory",
            "qoder_quarantine_list",
            "qoder_quarantine_restore",
            "qoder_quarantine_delete",
            "qoder_reset_history",
            "workbuddy_reset_probe",
            "workbuddy_reset_maintenance",
            "workbuddy_reset_logout",
            "workbuddy_reset_plan",
            "workbuddy_quarantine_list",
            "workbuddy_quarantine_restore",
            "workbuddy_quarantine_delete",
            "workbuddy_reset_history",
            "workbuddy_reset_factory",
            // 2026-11-05(桌面 store 越权 P0):替代 store:default 的两条白名单命令。
            "store_read_entry",
            "store_write_entry",
            // 2026-12-29 立:跨重装恢复登录(DPAPI 加密的 refresh 凭据持久层,见 auth_recovery_store.rs)。
            "auth_recovery_read",
            "auth_recovery_write",
            "auth_recovery_clear",
            // 2026-11-26 L07 桥握手(0.1.96 P0):BRIDGE_COMMANDS(native_bridge.rs)里有
            // 五条命令只在 invoke_handler 注册、从未进过本命令表 ⇒ tauri-build 不生成
            // allow-<命令> 权限条目 ⇒ 远程页(https://aizhs.top / www.aizhs.top)一调就
            // 被 ACL 拒(Command xxx not allowed by ACL),表现为按钮点了没反应。
            // (get_native_bridge_manifest 已在 get_admin_window_info 之后登记,不重复。)
            "query_notification_permission",
            "set_sleep_prevention",
            "update_v2_sync_autostart",
            "update_v2_stage",
            "update_v2_restart",
            // 2026-11-29(更新链 P0 回归):上面五条补的是桥握手族,但 v2 更新链自己的
            // check/ready/take_rollback_notice/rollback 四条同样只进了 invoke_handler、
            // 没进本命令表 ⇒ 远程页调 update_v2_check 直接被 ACL 拒。前端 useUpdateReady
            // 的启动探活第一步就是 check,被拒后整条链哑掉:不自动下载、没有下载进度、
            // 下载完了也不出「重启生效」胶囊,只剩 web 的「应用更新/立即更新」手动卡片。
            "update_v2_check",
            "update_v2_ready",
            "update_v2_take_rollback_notice",
            "update_v2_rollback",
            // 2026-12-31:微信式快捷键截屏覆盖层(只在本机 capabilities/desktop-screenshot.json
            // 对 desktop-screenshot-* 窗口放行;远程页面不直达,经 desktop_hud_action("screenshot-open") 唤起)。
            "screenshot_overlay_open",
            "screenshot_overlay_init",
            "screenshot_overlay_ready",
            "screenshot_overlay_done",
            "screenshot_overlay_save",
            "screenshot_overlay_cancel",
            "screenshot_overlay_selection_changed",
            "screenshot_overlay_focus",
            "screenshot_overlay_window_at",
            "screenshot_overlay_ocr",
            "screenshot_overlay_pin",
            "screenshot_pin_init",
            "screenshot_pin_ready",
            "screenshot_pin_close",
            "screenshot_pin_drag",
        ]))
        // 2026-12-09 根治「应用程序的并行配置不正确」(SideBySide / RT_MANIFEST 畸形):
        // registry 里 tauri-build 自带的 windows-app-manifest.xml 被水印工具注入了
        // 注释横幅,winres 0.1.12 把 manifest 逐行内联进 .rc 后,字符串里的零宽字符
        // 使 rc.exe 产出的 RT_MANIFEST 资源含 0xFFFF/0xFFFE 非法字节 —— mt.exe 提取直接失败,
        // Windows 加载器判 manifest 非法 ⇒ exe 无法启动。
        // 2026-12-26 第八十三批起改由本脚本统一用 embed_resource 写纯净清单(主程序与测试
        // 共用同一份 Common-Controls v6 清单),这里关闭 tauri-build 自带 manifest 以免重复资源。
        .windows_attributes(tauri_build::WindowsAttributes::new_without_app_manifest()),
    )
    .expect("failed to run tauri-build");
    #[cfg(target_os = "windows")]
    {
        // 2026-12-26: Rust 测试 harness 没有 Tauri 主程序清单,而 tray-icon 的
        // common-controls-v6 特性引用 comctl32!TaskDialogIndirect;缺 v6 清单时
        // 系统加载 comctl32 v5.82,测试 exe 启动即报 0xc0000139。仅为测试目标
        // 补嵌同一份 Common-Controls v6 清单,主程序清单仍由上面的 app_manifest 负责。
        // 用资源脚本(embed-resource)统一嵌入,主程序与全部测试目标共用同一份清单,
// 不再依赖 link.exe 的 /MANIFESTINPUT(rustc 会传 /MANIFEST:NO,且
// rustc-link-arg-tests 只覆盖集成测试目标、不覆盖库单元测试目标)。
        let out_dir = std::path::PathBuf::from(std::env::var("OUT_DIR").expect("OUT_DIR 缺失"));
        let manifest_path = out_dir.join("ihui-common-controls-test.manifest");
        std::fs::write(
            &manifest_path,
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <dependency>
    <dependentAssembly>
      <assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls" version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*" />
    </dependentAssembly>
  </dependency>
</assembly>"#,
        )
        .expect("写入测试清单失败");
        let rc_path = out_dir.join("ihui-common-controls-test.rc");
        let rc_body = format!(
            "1 24 \"{}\"\n",
            manifest_path.display().to_string().replace('\\', "\\\\")
        );
        std::fs::write(&rc_path, rc_body).expect("写入测试清单资源脚本失败");
        embed_resource::compile_for_everything(&rc_path, embed_resource::NONE)
            .manifest_required()
            .expect("嵌入测试清单失败");
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
