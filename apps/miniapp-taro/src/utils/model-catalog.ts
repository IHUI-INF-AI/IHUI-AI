// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型分类辅助(小程序端,2026-08-29 立)
 *
 * 分类判定一律由后端 `ai-service/app/services/model_catalog.py` 完成,本文件只做
 * **消费侧分组**:把 /llm/models 返回的模型拆成"默认列表"和"历史模型折叠区",
 * 折叠区再按用途分类分组。判定逻辑放在 packages/shared,此处只做与 UI 相关的装配。
 *
 * 与 packages/shared 的 MODEL_CATEGORY_META 配套使用:i18n key 取 meta.labelKey。
 */

import {
  isSelectableChatModel,
  normalizeCategory,
  normalizeTier,
  type ModelTier,
  type ModelUsageCategory,
} from '@ihui/shared/constants/model-catalog'
import type { Locale } from '@ihui/i18n/types'
import type { LlmModel } from '@/api'

/**
 * 用途分类文案(与 Web / mobile-rn 的 chat.modelCategory* 逐条对齐)
 *
 * 走本地词典而非 i18n 文件:本端消息文件在 packages/i18n/messages/miniapp-taro/ 下,
 * 按分工不在本次改动范围内。后续若把 key 补进消息文件,改这里的取值来源即可。
 */
const CATEGORY_LABELS: Record<Locale, Record<ModelUsageCategory, string>> = {
  'zh-CN': {
    chat: '对话推理',
    vision: '视觉理解',
    embedding: '向量嵌入',
    rerank: '重排序',
    tts: '语音合成',
    asr: '语音识别',
    image: '图像生成',
    video: '视频生成',
    guard: '安全审核',
    ocr: '文字识别',
    other: '其他',
  },
  'zh-TW': {
    chat: '對話推理',
    vision: '視覺理解',
    embedding: '向量嵌入',
    rerank: '重排序',
    tts: '語音合成',
    asr: '語音辨識',
    image: '圖像生成',
    video: '影片生成',
    guard: '安全審核',
    ocr: '文字辨識',
    other: '其他',
  },
  en: {
    chat: 'Chat',
    vision: 'Vision',
    embedding: 'Embedding',
    rerank: 'Rerank',
    tts: 'Text to speech',
    asr: 'Speech to text',
    image: 'Image generation',
    video: 'Video generation',
    guard: 'Safety guard',
    ocr: 'OCR',
    other: 'Other',
  },
  ja: {
    chat: '対話・推論',
    vision: '画像理解',
    embedding: '埋め込み',
    rerank: 'リランク',
    tts: '音声合成',
    asr: '音声認識',
    image: '画像生成',
    video: '動画生成',
    guard: '安全性審査',
    ocr: '文字認識',
    other: 'その他',
  },
  ko: {
    chat: '대화·추론',
    vision: '비전 이해',
    embedding: '임베딩',
    rerank: '리랭크',
    tts: '음성 합성',
    asr: '음성 인식',
    image: '이미지 생성',
    video: '비디오 생성',
    guard: '안전 필터',
    ocr: '문자 인식',
    other: '기타',
  },
}

/** "历史模型"折叠区标题(与 Web / mobile-rn 的 chat.modelHistoryToggle 对齐) */
const HISTORY_LABELS: Record<Locale, string> = {
  'zh-CN': '历史模型',
  'zh-TW': '歷史模型',
  en: 'Legacy models',
  ja: '過去のモデル',
  ko: '이전 모델',
}

/** 聊天页选中非对话模型(2026-12-21 机主定档保留在目录里)后的明确说明 */
const NON_CHAT_MODEL_NOTICE: Record<Locale, string> = {
  'zh-CN': '「{model}」属于{category}模型，不能在对话里直接聊天；请使用对应的功能页。本轮没有发送请求，也不会计费。',
  'zh-TW': '「{model}」屬於{category}模型，不能在對話裡直接聊天；請使用對應的功能頁。本輪沒有發送請求，也不會計費。',
  en: '"{model}" is a {category} model and cannot chat in the conversation. Please use the matching feature page. Nothing was sent and no charge was incurred.',
  ja: '「{model}」は{category}モデルのため、会話では直接チャットできません。対応する機能ページをご利用ください。今回はリクエストを送信しておらず、課金も発生しません。',
  ko: '"{model}"은(는) {category} 모델이라 대화에서 직접 채팅할 수 없습니다. 해당 기능 페이지를 이용해 주세요. 이번 요청은 전송되지 않았으며 요금도 청구되지 않았습니다.',
}

/** 非对话模型在聊天页被选中后的本地说明(不发起上游请求、不计费) */
export function nonChatModelNotice(
  locale: Locale,
  model: string,
  category: ModelUsageCategory,
): string {
  const categoryLabel = CATEGORY_LABELS[locale]?.[category] ?? CATEGORY_LABELS['zh-CN'][category]
  const template = NON_CHAT_MODEL_NOTICE[locale] ?? NON_CHAT_MODEL_NOTICE['zh-CN']
  return template.replace('{model}', model).replace('{category}', categoryLabel)
}

/**
 * 折叠区开合状态文案。
 * 项目守门(11h)禁止在 UI 图标位使用 emoji / 符号字符,小程序端也没有
 * lucide 图标库可用,故用中文状态词代替箭头指示。
 */
const EXPAND_LABELS: Record<Locale, string> = {
  'zh-CN': '展开',
  'zh-TW': '展開',
  en: 'Expand',
  ja: '展開',
  ko: '펼치기',
}

const COLLAPSE_LABELS: Record<Locale, string> = {
  'zh-CN': '收起',
  'zh-TW': '收起',
  en: 'Collapse',
  ja: '折りたたむ',
  ko: '접기',
}

/** 分组后的模型集合 */
interface ModelCategoryGroup<M> {
  category: ModelUsageCategory
  items: M[]
}

/** 拆分结果:默认展示的 latest/standard 对话模型 + 折叠区按用途分组的历史模型 */
interface ModelCatalogSplit<M> {
  /** 默认展示(tier=latest/standard 且用途为对话类;2026-10-21 起 standard 不再折叠) */
  primary: M[]
  /** 折叠区:按用途分类排序,组内 standard 在前 legacy 在后 */
  archived: ModelCategoryGroup<M>[]
  /** 折叠区模型总数 */
  archivedCount: number
}

/** 是否实测健康:与 Web 选择器同口径,只有 health_status 明确为 healthy 才放行;缺失/unknown/pending/down 一律不展示 */
export function isHealthyCatalogModel(model: { health_status?: string }): boolean {
  return model.health_status === 'healthy'
}

/** 用途分类文案 */
export function categoryLabel(category: ModelUsageCategory, locale: Locale): string {
  return CATEGORY_LABELS[locale][category]
}

/** "历史模型"折叠区标题 */
export function historyLabel(locale: Locale): string {
  return HISTORY_LABELS[locale]
}

/** 折叠区"展开"状态文案 */
export function expandLabel(locale: Locale): string {
  return EXPAND_LABELS[locale]
}

/** 折叠区"收起"状态文案 */
export function collapseLabel(locale: Locale): string {
  return COLLAPSE_LABELS[locale]
}

/** 读取模型用途分类(后端字段缺失时按"对话"兜底,宁可多显示也不误藏) */
export function categoryOf<M extends Pick<LlmModel, 'category'>>(model: M): ModelUsageCategory {
  return normalizeCategory(model.category)
}

/** 读取模型代次档位(后端字段缺失时按"最新"兜底) */
function tierOf<M extends Pick<LlmModel, 'model_tier'>>(model: M): ModelTier {
  return normalizeTier(model.model_tier)
}

/**
 * 模型选择器的可选项(2026-11-20 机主定档:取消「历史模型」折叠区;
 * 同日追加:图像/视频/语音等分类模型要能选)。
 *
 * 只保留 `isSelectableChatModel` 为真的模型:legacy 与检索/审核类中间件
 * (embedding / rerank / guard)直接不展示;图像/视频/语音/OCR 照常出现。
 * `archived` 恒为空,仅为兼容既有调用方结构保留。
 */
export function splitModelCatalog<M extends LlmModel>(models: M[]): ModelCatalogSplit<M> {
  const primary: M[] = []

  for (const model of models) {
    // 只认实测 healthy:旧缓存/旧包/缺字段一律不展示,与 Web 选择器同一口径。
    if (!isHealthyCatalogModel(model as { health_status?: string })) continue
    const category = categoryOf(model)
    // 2026-11-21 追加第三判据:图像/视频里没有接通生成通道的(非 agnes 前缀)不展示
    if (isSelectableChatModel(category, tierOf(model), model.id)) primary.push(model)
  }

  return {
    primary,
    archived: [],
    archivedCount: 0,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
