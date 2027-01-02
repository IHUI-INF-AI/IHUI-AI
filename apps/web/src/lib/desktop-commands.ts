// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * L05/RP-8 桌面通道注册表(web 侧唯一取名字面量处),2026-11-26。
 *
 * 现状:16 处 `invoke('snake_case')` 把命令名写死在调用点。改一个 Rust 侧命令名,
 * 只能靠全局搜索,漏一处就是"点了没反应且不报错"(Tauri 对未知命令 reject 的是字符串,
 * 很容易被 `catch(() => {})` 吞掉)。
 *
 * 判据:`apps/web/src` 里除本文件外**不许**出现 `invoke('<字面量>'`;
 * 新命令必须先在这里登记(带 owner 与用途),再由 `scripts/check-desktop-invoke-registry.mjs` 守住。
 *
 * 说明:这里只登记 web → Rust 的**调用名**;参数与返回值类型仍由各调用点自己收敛
 * (Tauri 的 payload 是弱类型,强塞泛型会造出"看起来类型安全其实没校验"的假象)。
 */

export const DESKTOP_COMMANDS = {
  /** 关闭确认弹窗的选择回填(owner: desktop-prefs-bridge) */
  resolveCloseChoice: 'resolve_close_choice',
  /** 设置任务栏/托盘未读徽标(owner: desktop-prefs-bridge) */
  setDesktopBadge: 'set_desktop_badge',
  /** 同步实时语音状态/音量到桌面协作条 HUD(owner: desktop-hud-voice) */
  desktopHudVoiceUpdate: 'desktop_hud_voice_update',
  /** 上报一条真实模型用量到桌面统计看板(owner: desktop-hud-usage) */
  desktopHudModelUsageUpdate: 'desktop_hud_model_usage_update',
  /** 通知桌面协作条 HUD 语音会话结束(owner: desktop-hud-voice) */
  desktopHudVoiceClose: 'desktop_hud_voice_close',
  /** 读取本机 Xiaofang 设置:速度/HUD贴角/自定义长期指令(owner: desktop-xiaofang-settings) */
  desktopXiaofangSettingsGet: 'desktop_xiaofang_settings_get',
  /** 桌面操控动作:开协作条/设置/急停/恢复/保存速度与快捷键(owner: desktop-hud-action) */
  desktopHudAction: 'desktop_hud_action',
  /** 读取「网络加速 · 8K」本机状态(owner: desktop-net-accel) */
  netAccelStatus: 'net_accel_status',
  /** 一键开启「网络加速 · 8K」(owner: desktop-net-accel) */
  netAccelEnable: 'net_accel_enable',
  /** 一键关闭「网络加速 · 8K」并还原系统代理(owner: desktop-net-accel) */
  netAccelDisable: 'net_accel_disable',
  /** 一键看 8K 在线视频：自动选干净节点并打开内置 8K 影院播放器(owner: desktop-net-accel) */
  netAccelWatch8k: 'net_accel_watch_8k',
  /** 读取「Smooth 桌面任务栏」内置工具状态(owner: desktop-smooth-tool) */
  smoothToolStatus: 'smooth_tool_status',
  /** 一键启用「Smooth 桌面任务栏」(owner: desktop-smooth-tool) */
  smoothToolEnable: 'smooth_tool_enable',
  /** 一键停用「Smooth 桌面任务栏」并还原 Windows 原生任务栏(owner: desktop-smooth-tool) */
  smoothToolDisable: 'smooth_tool_disable',
  /** 打开浏览器画中画窗口(owner: tauri-bridge) */
  openBrowserPipWindow: 'open_browser_pip_window',
  /** 关闭浏览器画中画窗口(owner: tauri-bridge) */
  closeBrowserPipWindow: 'close_browser_pip_window',
  /** 把画中画窗口交还给系统浏览器(owner: tauri-bridge) */
  handoverBrowserPipWindow: 'handover_browser_pip_window',
  /** 读取内置浏览器 dock 页签(owner: embedded-browser-dock) */
  embeddedBrowserDockTabs: 'embedded_browser_dock_tabs',
  /** 修复停靠浏览器页面:清磁盘缓存(不动 Cookie)后重载(owner: embedded-browser-dock) */
  embeddedBrowserDockRepair: 'embedded_browser_dock_repair',
  /** 建立远程传输连接(owner: remote-transport) */
  remoteTransportConnect: 'remote_transport_connect',
  /** 断开远程传输连接(owner: remote-transport) */
  remoteTransportDisconnect: 'remote_transport_disconnect',
  /** 查询远程传输状态(owner: remote-transport) */
  remoteTransportStatus: 'remote_transport_status',
  /** 查询内置 Python 被控端状态(owner: remote-engine) */
  remoteHostEngineStatus: 'remote_host_engine_status',
  /** 确保内置 Python 被控端在跑(owner: remote-engine) */
  remoteHostEngineEnsure: 'remote_host_engine_ensure',
  /** 停止内置 Python 被控端(owner: remote-engine) */
  remoteHostEngineStop: 'remote_host_engine_stop',
  /** 托盘图标常驻开关(owner: tauri-bridge) */
  setTrayAlwaysVisible: 'set_tray_always_visible',
  /** 一键设置/取消「首页常驻桌面」(owner: tauri-bridge) */
  setHomeWallpaperMode: 'set_home_wallpaper_mode',
  /** 标题栏按钮明暗主题(owner: tauri-bridge) */
  setCaptionButtonTheme: 'set_caption_button_theme',
  /** 模态/全屏遮罩打开时收起原生窗口三键,关闭后恢复(owner: tauri-bridge) */
  setCaptionButtonsSuppressed: 'set_caption_buttons_suppressed',
  /** 打开管理后台窗口(owner: tauri-bridge) */
  openAdminWindow: 'open_admin_window',
  /** 开/关开发者工具(owner: tauri-bridge) */
  toggleDevtools: 'toggle_devtools',
  /** 退出应用(owner: tauri-bridge) */
  quitApp: 'quit_app',
  /** 查询系统通知权限(owner: tauri-bridge) */
  queryNotificationPermission: 'query_notification_permission',
  /** 保存窗口位置/尺寸(owner: tauri-bridge) */
  saveWindowState: 'save_window_state',
  /** 恢复窗口位置/尺寸(owner: tauri-bridge) */
  restoreWindowState: 'restore_window_state',
  /** 重置窗口位置/尺寸(owner: tauri-bridge) */
  resetWindowState: 'reset_window_state',
  /** 按增量缩放主窗(网页驱动的 8 方向缩放;owner: tauri-bridge) */
  resizeWindowBy: 'resize_window_by',
  /** 查询主窗显示态 normal/maximized/fullscreen(顶层窗口按钮图标;owner: tauri-bridge) */
  windowDisplayState: 'window_display_state',
  /** 主窗三键/双击顶层原生 Win32 动作 toggle_maximize/minimize/close(owner: tauri-bridge) */
  mainWindowAction: 'main_window_action',
  /** 关窗询问弹窗已被前端接住(解除 Rust 30s 兜底隐藏看门狗;owner: tauri-bridge) */
  ackCloseAsk: 'ack_close_ask',
  /** 托盘状态与未读数(owner: tauri-bridge) */
  setTrayStatus: 'set_tray_status',
  /** 阻止系统休眠开关(owner: wake-lock) */
  setSleepPrevention: 'set_sleep_prevention',
  /** 同步"开机自启"开关到更新器(owner: tauri-bridge) */
  updateV2SyncAutostart: 'update_v2_sync_autostart',
  /** 关闭外链常驻 broker 自启并清掉安装目录 Run 值(owner: tauri-bridge) */
  updateV2DisableBrokerAutostart: 'update_v2_disable_broker_autostart',
  /** 把已下载更新包置为待安装(owner: tauri-bridge) */
  updateV2Stage: 'update_v2_stage',
  /** 用户点“一会再说”,取消壳侧兜底自动重启(owner: tauri-bridge) */
  updateV2DeferAutoRestart: 'update_v2_defer_auto_restart',
  /** 重启并安装更新(owner: tauri-bridge) */
  updateV2Restart: 'update_v2_restart',
  /** 启动握手:取 nativeBridge 版本 + 方法清单/摘要(owner: native-bridge-handshake) */
  getNativeBridgeManifest: 'get_native_bridge_manifest',
  /** 查询本应用是否已是系统默认浏览器(owner: tauri-bridge) */
  defaultBrowserStatus: 'default_browser_status',
  /** 把本应用注册为系统默认浏览器(owner: tauri-bridge) */
  defaultBrowserRegister: 'default_browser_register',
  /** 打开系统「默认应用」设置页让用户手动确认(owner: tauri-bridge) */
  defaultBrowserOpenSettings: 'default_browser_open_settings',
  /** 读取用户通过「打开方式」交来的本地文件(owner: tauri-bridge) */
  readOpenedLocalFile: 'read_opened_local_file',
  /** 把号池账号写入本机安装的客户端登录态(owner: desktop-relay-pool-login;壳侧强制原生确认) */
  relayPoolLoginLocal: 'relay_pool_login_local',
} as const

export type DesktopCommand = (typeof DESKTOP_COMMANDS)[keyof typeof DESKTOP_COMMANDS]
/** 通道名必须是注册表里的值,调用点写变量时用这个类型收口。 */
export type DesktopCommandName = keyof typeof DESKTOP_COMMANDS
/** 注册表里的全部 snake_case 命令值(握手比对与 CI 双向校验都读它,别再另抄一份)。 */
export const DESKTOP_COMMAND_VALUES = Object.values(DESKTOP_COMMANDS) as DesktopCommand[]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠