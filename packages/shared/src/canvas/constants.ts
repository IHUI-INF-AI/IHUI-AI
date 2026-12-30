// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export const CANVAS_SCHEMA_VERSION = 1 as const

/** 全域能力节点类型:功能界面 / 画布样式 / 功能调用 / 全站能力(AI 与人工共用,放进同一张无限画布) */
export const CANVAS_SURFACE_NODE_TYPE = 'surface:screen'
export const CANVAS_STYLE_NODE_TYPE = 'style:theme'
export const CANVAS_ACTION_NODE_TYPE = 'action:invoke'
export const CANVAS_SITE_CAPABILITY_NODE_TYPE = 'site:capability'
export const CANVAS_FILE_NODE_TYPE = 'file:asset'

/**
 * 最低缩放:允许「适配全部节点」在小窗画布里也完整装下纵向长画布,
 * 不再被 15% 下限截掉上下两排;新画布默认视野仍是舒适倍率,不靠这个下限兜底。
 */
export const CANVAS_MIN_ZOOM = 0.05
export const CANVAS_MAX_ZOOM = 2.5

export const CANVAS_MAX_NODES = 600
export const CANVAS_MAX_EDGES = 1200
export const CANVAS_MAX_TITLE_LENGTH = 160
export const CANVAS_HISTORY_LIMIT = 60

export const CANVAS_NODE_MIN_WIDTH = 160
export const CANVAS_NODE_MIN_HEIGHT = 100
export const CANVAS_NODE_MAX_WIDTH = 1600
export const CANVAS_NODE_MAX_HEIGHT = 1600

/** 画布自动排版间距(AI 面板全量节点/新增加节点错位用) */
export const CANVAS_GRID_GAP = 48
/** AI 面板窄栏默认宽高比:仅用于没有容器尺寸时估算初始网格,不是列数限制 */
export const CANVAS_AI_PANEL_DEFAULT_ASPECT = 0.62

/** 云同步防抖时长(多端保存共用) */
export const CANVAS_SAVE_DEBOUNCE_MS = 1200
export const CANVAS_POLL_INTERVAL_MS = 15000
/** AI 自动操作画布后的即时刷新事件(画布对话节点完成一轮时派发,宿主监听并立刻对齐活跃画布) */
export const CANVAS_AI_REFRESH_EVENT = 'ihui:canvas-refresh'
/** AI 画布操作活动事件:工具开始/结束时派发,画布宿主据此进入约 0.4 秒级实时同步并展示 AI 正在做什么 */
export const CANVAS_AI_ACTIVITY_EVENT = 'ihui:canvas-ai-activity'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
