// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端 AI 回复风格接入(2026-12-05 立)。
 *
 * 与 mobile-rn 的 `src/lib/ai-style.ts` 同构(单一真相源见 @ihui/shared/chat 的编译器):
 * 云端外观快照 → 只取风格相关的十几个字段 → 编译成系统指令。
 *
 * 为什么要做:这套偏好(语言/语气/篇幅/格式/解释深度/术语表/禁用词)此前只在 Web
 * 的发送链上编译。同一个账号换到小程序,对话风格立刻回到默认 —— 而 Web 侧
 * 早已把这份配置随 `GET/PUT /api/settings/appearance` 云同步。
 *
 * 三条防线与 RN 端逐条对齐:
 *  - 未登录 / 请求失败 / 快照不存在 ⇒ 空串,请求体与接入前逐字节一致;
 *  - 拉取失败保留上一次成功值,不清空用户偏好;
 *  - 编译在读取时做,用户改完 Web 设置回小程序,下一次发送就用新指令。
 */
import Taro from '@tarojs/taro'
import { buildAiStyleDirective, type AiStyleConfig } from '@ihui/shared/chat'

const CACHE_KEY = 'ihui_ai_style_config_v1'

/** 云端快照里与风格指令相关的字段(其余 40 多项是纯视觉/DOM 专属) */
const STYLE_KEYS: readonly (keyof AiStyleConfig)[] = [
  'tone',
  'aiLanguage',
  'aiLength',
  'aiFormat',
  'explainDepth',
  'emojiPolicy',
  'followQuestionLanguage',
  'chineseSpacing',
  'fullWidthPunctuation',
  'glossary',
  'bannedWords',
  'customStyle',
]

let cachedConfig: Partial<AiStyleConfig> | null = null
let warmed = false

function pickStyleConfig(raw: unknown): Partial<AiStyleConfig> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const source = raw as Record<string, unknown>
  const out: Record<string, unknown> = {}
  let hit = 0
  for (const key of STYLE_KEYS) {
    if (key in source) {
      out[key] = source[key]
      hit += 1
    }
  }
  return hit > 0 ? (out as Partial<AiStyleConfig>) : null
}

function loadCached(): Partial<AiStyleConfig> | null {
  try {
    const raw = Taro.getStorageSync(CACHE_KEY)
    if (!raw) return null
    return pickStyleConfig(typeof raw === 'string' ? JSON.parse(raw) : raw)
  } catch {
    return null
  }
}

/**
 * 写入云端拉到的快照。由 api 层在拉到 `/settings/appearance` 后调用,
 * 这样本模块不自己发请求(`@/api` 里已有一份鉴权与 baseURL 处理,不重复造)。
 */
export function applyRemoteAppearance(config: unknown): void {
  const picked = pickStyleConfig(config)
  if (!picked) return
  cachedConfig = picked
  try {
    Taro.setStorageSync(CACHE_KEY, JSON.stringify(picked))
  } catch {
    // 存储配额满 / 隐私模式:内存值仍生效,不影响本轮
  }
}

/**
 * 预热:只读本地缓存(不发请求)。真正的云端拉取由 `@/api` 的启动链负责,
 * 拉到后调 `applyRemoteAppearance`,避免两处各发一次请求。
 */
export function warmAiStyleConfig(): void {
  if (warmed) return
  warmed = true
  if (!cachedConfig) cachedConfig = loadCached()
}

/**
 * 取本轮发送要带的风格指令;全默认/未预热 ⇒ 空串,不写该键。
 *
 * `fallbackLocale` = 当前界面语言(2026-12-05):用户把界面切成英文却没设过回答语言时,
 * 模型应当也说英文。显式语言与"跟随提问"永远压过它。
 */
export function getAiStyleDirective(
  fallbackLocale?: 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko',
): string {
  if (!cachedConfig) return ''
  const merged: AiStyleConfig = {
    tone: 'default',
    aiLanguage: 'auto',
    aiLength: 'medium',
    aiFormat: 'auto',
    explainDepth: 'standard',
    emojiPolicy: 'auto',
    followQuestionLanguage: false,
    chineseSpacing: false,
    fullWidthPunctuation: false,
    glossary: '',
    bannedWords: '',
    customStyle: '',
    ...cachedConfig,
  }
  return buildAiStyleDirective(merged, fallbackLocale)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
