// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端 AI 回复风格接入(2026-12-05 立)。
 *
 * 背景:AI 回复风格偏好(语言/语气/篇幅/格式/解释深度/术语表/禁用词/额外要求)
 * 此前只在 Web 的发送链上编译并下发。同一个账号换到手机,对话风格立刻回到默认 ——
 * 而这套偏好本来就是账号级的(Web 侧早已随 `GET/PUT /api/settings/appearance` 云同步)。
 *
 * 做法:启动预热一次云端外观快照,只取编译指令需要的十几个字段,
 * 用 `@ihui/shared/chat` 的同一个编译器生成系统指令;发送时同步取内存值(不阻塞流式首字)。
 *
 * 三条防线:
 *  - 未登录 / 请求失败 / 快照不存在 ⇒ 返回空串,请求体与接入前逐字节一致,不引入行为漂移;
 *  - 拉取失败保留上一次成功值,不把用户的风格偏好清空;
 *  - 编译放在读取时而不是拉取时 —— 用户改完 Web 设置回手机,下一次发送就能拿到新指令。
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fetchApi } from '@ihui/api-client'
import { buildAiStyleDirective, type AiStyleConfig } from '@ihui/shared/chat'

const CACHE_KEY = 'ihui.aiStyle.config.v1'

/** 云端快照里与风格指令相关的字段(其余 40 多项是纯视觉/DOM 专属,移动端用不上) */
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

/** 读本地缓存(冷启动第一轮先用它,不等网络) */
async function loadCached(): Promise<Partial<AiStyleConfig> | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY)
    if (!raw) return null
    return pickStyleConfig(JSON.parse(raw))
  } catch {
    return null
  }
}

/**
 * 预热:App 启动或回到前台时调一次。
 * 只覆盖内存与本地缓存,不改任何 UI 状态;失败静默(风格偏好属于锦上添花,不该打断冷启动)。
 */
export async function warmAiStyleConfig(): Promise<void> {
  if (warmed) return
  warmed = true
  if (!cachedConfig) cachedConfig = await loadCached()
  try {
    const res = await fetchApi<{ config?: unknown }>('/settings/appearance')
    if (!res.success) return
    const picked = pickStyleConfig(res.data?.config)
    if (!picked) return
    cachedConfig = picked
    void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(picked)).catch(() => {})
  } catch {
    // 网络不可达 / 未登录:保留缓存值
  }
}

/**
 * 取本轮发送要带的风格指令。
 * 同步返回(缓存未就绪时返回空串),调用方直接塞 extraBody,不用 await 拖慢首字。
 *
 * `fallbackLocale` 由调用方传当前界面语言(2026-12-05):用户把界面切成英文却没设过
 * 回答语言时,模型应当也说英文。显式语言与"跟随提问"永远压过它。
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

/** 退出登录时清掉内存值(本地缓存保留,下次同账号登录直接可用) */
export function resetAiStyleConfig(): void {
  cachedConfig = null
  warmed = false
}

/** 读当前 AI 回答语言(设置页回显用);未预热 ⇒ undefined,由调用方显示"自动" */
export function getCachedAiLanguage(): string | undefined {
  return cachedConfig?.aiLanguage
}

/**
 * 在手机上改 AI 回答语言(2026-12-05)。
 *
 * 为什么是"读-改-写"而不是直传一个 pi 字段:`PUT /api/settings/appearance` 收的是
 * 整份 `{version, updatedAt, config, scope, presets}`,只传语言会把另外十几项风格配置
 * (语气/篇幅/术语表…)和 Web 侧的视觉配置一起冲掉。所以先取云端现值、只覆盖 aiLanguage
 * 这一个键、其余原样回写。
 *
 * 失败语义:云端写失败则整体失败(返回 false),并**不**改本地缓存 —— 否则手机上显示
 * "已切英文"、实际服务端还是中文,下一条回答仍然中文,等于给用户一个假成功。
 */
export async function saveAiLanguage(value: string): Promise<boolean> {
  try {
    const current = await fetchApi<{ config?: Record<string, unknown>; version?: number }>(
      '/settings/appearance',
    )
    const base = current.success && current.data?.config ? current.data.config : {}
    const nextConfig = { ...base, aiLanguage: value }
    const put = await fetchApi<unknown>('/settings/appearance', {
      method: 'PUT',
      body: JSON.stringify({ config: nextConfig }),
    })
    if (!put.success) return false
    const merged: Partial<AiStyleConfig> = {
      ...(cachedConfig ?? {}),
      aiLanguage: value as AiStyleConfig['aiLanguage'],
    }
    cachedConfig = merged
    void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(merged)).catch(() => {})
    return true
  } catch {
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
