// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 本文件是采样参数面板五语言收敛前的唯一中文文案表(Web 与小程序共用同一份标签/说明/占位),文案集中在此正是为了不再散落两端;词包归口待 packages/i18n/messages 持有人统一收编,届时本表改为 key 表即可。

/**
 * 采样参数面板 · 唯一真相源(2026-12-07 立)
 *
 * 承载:字段顺序 / 分组 / 标签 / 说明 / 占位 / 取值范围 / 步长 / 长度上限 /
 *      平台可用性 / 弹窗文案(标题、副标题、生效范围、按钮)。
 *
 * 消费方(同一份数值/顺序,不再各写一套):
 * - Web:`apps/web/src/stores/sampling-params.ts` 消费 `SAMPLING_LIMITS`;
 *   `apps/web/src/components/chat/sampling-params-panel.tsx` 消费数字框 112×32;
 *   Web 文案仍走 `chat.sampling` 词包,待五语言收编后切本表。
 * - 小程序:`apps/miniapp-taro/src/components/ModelConfigDialog.tsx` 的 default variant
 *   完整消费字段表 / 文案 / 默认值 / 数字框高度;数字框宽度走行内 42% 以复用既有几何档,
 *   不新增单边宽度读数。
 *
 * 口径:
 * - 文案一律业务中文,界面不得出现 `temperature` / `top_p` / `top_k` / `token` 等英文参数名;
 *   参数名只活在类型与 API 字段里(keys),不上屏。
 * - 范围/步长与后端 zod(`chatStreamSchema`)及 Pydantic 校验同值,前端先拦一层;
 *   改这里必须同步后端校验,否则会出现"前端放行、后端 400"。
 * - `platforms` 表达**能力差异**,不是取值分叉:小程序本轮已补齐 top_k 请求键与知识库开关,
 *   故 topK / knowledgeContext 同时挂 web + miniapp;RN 仍按自身通路单独决定。
 * - 分组(sampling / context / prompt)只表达顺序与间距归属,UI 上不出现分组标题
 *   (Web 端本来就没有分组标题,加标题属于改版,不在"统一"Range 内)。
 */

/** 端标识:决定一张表里哪些字段在该端渲染 */
type SamplingPlatform = 'web' | 'miniapp' | 'rn'

/** 字段分组:数值采样区 / 上下文开关 / 系统提示词区 */
type SamplingFieldGroup = 'sampling' | 'context' | 'prompt'

interface SamplingFieldBase {
  /** 分组归属(只影响顺序与间距,不上屏) */
  group: SamplingFieldGroup
  /** 标签(上屏)**/
  label: string
  /** 标签下的一行说明(上屏) */
  hint: string
  /** 渲染该字段的端 */
  platforms: readonly SamplingPlatform[]
}

/** 数字输入字段:受控草稿 + 失焦/回车夹紧到 [min,max] */
export interface SamplingNumberField extends SamplingFieldBase {
  key: 'temperature' | 'topP' | 'topK' | 'maxTokens'
  control: 'number'
  min: number
  max: number
  step: number
}

/** 开关字段:checked = 走默认(不落盘),仅显式关闭才存 false */
interface SamplingSwitchField extends SamplingFieldBase {
  key: 'knowledgeContext'
  control: 'switch'
}

/** 多行文本字段:带长度计数与上限 */
interface SamplingTextareaField extends SamplingFieldBase {
  key: 'systemPrompt'
  control: 'textarea'
  maxLength: number
  placeholder: string
}

type SamplingField = SamplingNumberField | SamplingSwitchField | SamplingTextareaField

/** 数值范围:与后端校验同值 */
export const SAMPLING_LIMITS = {
  temperature: { min: 0, max: 2, step: 0.1 },
  topP: { min: 0, max: 1, step: 0.05 },
  topK: { min: 1, max: 1000, step: 1 },
  maxTokens: { min: 1, max: 200000, step: 1 },
  /** 与后端 `z.string().max(8000)` 对齐 */
  systemPromptMax: 8000,
} as const

/** 数字框宽 112(Web `w-28`);小程序宽度走行内 42%,避免新增单边宽度几何档。 */
export const SAMPLING_NUMBER_INPUT_WIDTH_PX = 112

/** 数字框高 32(Web `h-8`):Web 与小程序同一档。 */
export const SAMPLING_NUMBER_INPUT_HEIGHT_PX = 32

/** 弹窗文案(标题层级 / 生效范围 / 底部按钮区) */
export const SAMPLING_DIALOG_COPY = {
  title: '采样参数',
  desc: '调整温度、候选词范围等推理参数，仅对当前对话生效。',
  scopeSession: '当前会话生效',
  scopeDefault: '全局默认',
  promoteToDefaults: '保存为全局默认',
  resetAll: '全部重置',
  done: '完成',
  /** 数字框为空时的占位:空 = 不下发该键,由模型自己定 */
  useModelDefault: '使用模型默认值',
  trigger: '采样参数',
  triggerAria: '打开采样参数设置',
  /** 触发器角标:{count} 项已覆盖 */
  triggerActive: (count: number) => `采样参数 · ${count} 项已覆盖`,
  /** 单字段清除按钮的无障碍名 */
  clearParam: (name: string) => `重置参数 ${name}`,
  personalitySelectLabel: '个性预设',
  personalityCustom: '自定义',
} as const

/**
 * 小程序侧的展示默认值:小程序弹窗始终显示具体数字(未改过的键不写入覆盖、不下发),
 * 与 Web 的"未设置 = 空框 + 使用模型默认值"是端内输入语义差异,不是文案分叉;
 * 数值集中在此,避免小程序自己再写一套 0.7 / 2048 / 0.9 / 40。
 */
export const SAMPLING_FALLBACK_VALUES = {
  temperature: 0.7,
  topP: 0.9,
  topK: 40,
  maxTokens: 2048,
  knowledgeContext: true,
} as const

/**
 * 字段表:顺序即上屏顺序。
 * Web / 小程序本轮统一为:温度 → 候选词范围 → 候选词数量 → 最大输出长度 →
 * 知识库增强 → 系统提示词。
 */
const SAMPLING_FIELDS: readonly SamplingField[] = [
  {
    key: 'temperature',
    control: 'number',
    group: 'sampling',
    label: '温度',
    hint: '越高越有创造性，越低越确定。',
    platforms: ['web', 'miniapp', 'rn'],
    ...SAMPLING_LIMITS.temperature,
  },
  {
    key: 'topP',
    control: 'number',
    group: 'sampling',
    label: '候选词范围',
    hint: '只从累计概率最高的候选词里取样。',
    platforms: ['web', 'miniapp', 'rn'],
    ...SAMPLING_LIMITS.topP,
  },
  {
    key: 'topK',
    control: 'number',
    group: 'sampling',
    label: '候选词数量',
    hint: '每步只从概率最高的若干个候选词里取样。',
    platforms: ['web', 'miniapp'],
    ...SAMPLING_LIMITS.topK,
  },
  {
    key: 'maxTokens',
    control: 'number',
    group: 'sampling',
    label: '最大输出长度',
    hint: '限制单次回复的最大长度。',
    platforms: ['web', 'miniapp', 'rn'],
    ...SAMPLING_LIMITS.maxTokens,
  },
  {
    key: 'knowledgeContext',
    control: 'switch',
    group: 'context',
    label: '知识库增强',
    hint: '发送时自动检索你的知识库，把相关内容注入回答。',
    platforms: ['web', 'miniapp'],
  },
  {
    key: 'systemPrompt',
    control: 'textarea',
    group: 'prompt',
    label: '系统提示词',
    hint: '仅对本轮对话生效，不会保存为默认。',
    platforms: ['web', 'miniapp', 'rn'],
    maxLength: SAMPLING_LIMITS.systemPromptMax,
    placeholder: '例如：你是一位耐心的数学老师',
  },
] as const

/** 某端要渲染的字段(保序) */
export function samplingFieldsFor(platform: SamplingPlatform): SamplingField[] {
  return SAMPLING_FIELDS.filter((field) => field.platforms.includes(platform))
}

/**
 * 仅管理员/开发者可调的四个数值采样参数(2026-12-22 李总拍板)。
 *
 * 普通用户界面完全不出现这四个键：他们只需要「回答风格 / 补充要求 / 知识库增强」；
 * 温度、候选词范围、候选词数量、最大输出长度留给懂模型行为的开发者。
 * Web 聊天弹窗、Web 设置卡片与 RN 模型配置弹窗共用这一份判据,不得各写一份名单。
 */
export const SAMPLING_DEVELOPER_KEYS = ['temperature', 'topP', 'topK', 'maxTokens'] as const

/** 该键是否属于「仅管理员/开发者可见」的数值采样参数 */
export function isSamplingDeveloperKey(key: string): boolean {
  return (SAMPLING_DEVELOPER_KEYS as readonly string[]).includes(key)
}

/** 按观看者角色裁剪字段(普通用户剔除开发者数值参数,管理员全量) */
export function samplingFieldsForAudience(
  platform: SamplingPlatform,
  isAdmin: boolean,
): SamplingField[] {
  const fields = samplingFieldsFor(platform)
  return isAdmin ? fields : fields.filter((field) => !isSamplingDeveloperKey(field.key))
}

/** 按 key 取字段(找不到即抛:字段表与调用方漂开时当场炸,不静默) */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
