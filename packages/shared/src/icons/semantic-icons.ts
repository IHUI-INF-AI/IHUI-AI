// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 语义图标单一真相源 —— 全端「语义 → 图标」映射的唯一决策处。
 *
 * 立因(2026-12-05 用户口径「全项目所有端统一,不允许乱七八糟 / 不留历史技术债」):
 *   此前图标选择在三个层面各自散落,同一语义在不同端/不同文件挑了不同字形:
 *     ① web 消息流有 STREAM_KIND_ICONS 唯一表,但只在 web 端,别的端另写一份;
 *     ② 「技能」语义散在 27 个文件,Sparkles / Wand2 / wand-sparkles 混用;
 *     ③ miniapp LineIcon 是 kebab 字符串键、RN 是 lucide-react-native 组件、
 *        web/extension 是 lucide-react 组件 —— 载体不同导致「同一件事三层维护」。
 *
 * 本文件只放**平台无关**的部分:语义 key → lucide 官方 kebab-case 字形名。
 * 各端的组件句柄(React/RN)、字符串键(miniapp)一律由 scripts/gen-semantic-icons.mjs
 * 从本表生成,任何人不得手改生成物;check-semantic-icons.mjs 守门判漂移。
 *
 * 字形名之所以选 lucide kebab-case:它是 lucide 官方规范名,同时是 miniapp 端
 * LineIcon 注册表键,web/RN 端按 `kebab → PascalCase` 规则取同名组件 —— 一份表派生三端。
 * (该转换规则已对当前 37 个语义 key / 35 个唯一字形逐字节验证;miniapp 缺的字形由
 *  gen-line-icons.mjs --add 补齐。改语义 key 后须重跑 gen-semantic-icons.mjs --write。)
 *
 * 约束:纯数据,零平台依赖,不得 import 任何 lucide / react / taro 包。
 */

/** 有语义映射的图标 key(消息流档 + 状态档 + 业务语义)。 */
export type SemanticIconKey =
  // ── 消息流语义档(与 @ihui/types/ai 的 StreamKind 逐字对应) ──
  | 'thinking'
  | 'narration'
  | 'steps'
  | 'plan'
  | 'tool'
  | 'fileRead'
  | 'fileWrite'
  | 'fileDelete'
  | 'search'
  | 'web'
  | 'terminal'
  | 'preview'
  | 'mcp'
  | 'skill'
  | 'image'
  | 'video'
  | 'question'
  | 'env'
  | 'end'
  | 'subagent'
  | 'diff'
  | 'replay'
  | 'code'
  // ── 业务语义(被多端/多文件复用的固定语义) ──
  | 'aiMagic'
  | 'aiAccent'
  | 'loading'
  | 'success'
  | 'error'
  | 'warning'
  | 'pending'
  | 'canceled'
  | 'paused'
  | 'retry'
  | 'rollback'
  | 'approved'
  | 'needApproval'
  | 'denied'

/**
 * 语义 → lucide 规范 kebab 名。这是全端唯一的「选哪个图标」决策表。
 * 值必须是 lucide@1.37.0 的真实规范名(生成脚本会逐字节校验),不得写旧别名
 * (loader-2/x-circle/alert-triangle 等)——规范名才能让三端派生一致。
 */
export const SEMANTIC_ICONS: Readonly<Record<SemanticIconKey, string>> = Object.freeze({
  // 消息流语义档
  thinking: 'brain',
  narration: 'message-square-text',
  steps: 'workflow',
  plan: 'list-todo',
  tool: 'wrench',
  fileRead: 'file-text',
  fileWrite: 'file-pen',
  fileDelete: 'file-x',
  search: 'file-search',
  web: 'globe',
  terminal: 'terminal',
  preview: 'monitor',
  mcp: 'plug',
  skill: 'wand-sparkles',
  image: 'image',
  video: 'video',
  question: 'message-circle-question',
  env: 'server',
  end: 'flag',
  subagent: 'bot',
  diff: 'file-diff',
  replay: 'rotate-ccw',
  code: 'file-code',
  // 业务语义
  // AI「施法」动作(润色/生成/修订/诊断/组卷等)。字形与 skill 同源(魔杖),
  // 但语义不同 —— 单列 key 让"改魔杖字形"只需改真相源一处,且调用点语义自解释。
  aiMagic: 'wand-sparkles',
  aiAccent: 'sparkles',
  loading: 'loader-circle',
  success: 'check',
  error: 'circle-x',
  warning: 'triangle-alert',
  pending: 'circle',
  canceled: 'ban',
  paused: 'pause',
  retry: 'rotate-cw',
  rollback: 'rotate-ccw',
  approved: 'shield-check',
  needApproval: 'shield-alert',
  denied: 'shield-x',
})

/** 取语义对应的 lucide kebab 字形名(平台无关,三端生成器的唯一输入)。 */
export function semanticIconName(key: SemanticIconKey): string {
  return SEMANTIC_ICONS[key]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
