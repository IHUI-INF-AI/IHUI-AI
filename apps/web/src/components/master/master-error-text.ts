// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管域报错说人话（2026-12-15）。
 *
 * 独立成文件而不是塞在 master-api.ts 里：这里只有纯函数、不依赖请求库，
 * 任何组件（含不走 masterApi 的 fetch 链路）都能直接引。
 * 也别从 master-api 转出：测试常对整个 `./master-api` 做 vi.mock，
 * 合并引会把这条纯函数一起 mock 掉，catch 里一调就报「No export」。
 */

import {
  MASTER_ERROR_MESSAGES,
  type MasterErrorsLocale,
} from './master-error-messages'

/** 一个汉字都没有的报错，对用户等于没有信息量。 */
const HAS_HAN = /[\u4e00-\u9fa5]/
/** `AGENT_NOT_FOUND: 后面的中文` —— 内部码只是机器用的，不上屏。 */
const CODE_PREFIX = /^[A-Z][A-Z0-9_]{2,}:\s*/

function resolveLocale(locale?: string): MasterErrorsLocale {
  const raw =
    locale ||
    (typeof document !== 'undefined' ? document.documentElement.lang || '' : '') ||
    'zh-CN'
  if (raw === 'zh-TW' || raw === 'zh-HK' || raw.toLowerCase().startsWith('zh-hant')) return 'zh-TW'
  if (raw.toLowerCase().startsWith('zh')) return 'zh-CN'
  if (raw.toLowerCase().startsWith('ja')) return 'ja'
  if (raw.toLowerCase().startsWith('ko')) return 'ko'
  if (raw.toLowerCase().startsWith('en')) return 'en'
  return 'zh-CN'
}

/**
 * 已知错误码 → 人话键。没登记的不猜，落到调用方给的兜底话术。
 * 新增码先在这里登记，别在组件里另写一张表（否则同一件事会有两种说法）。
 */
const CODE_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(UNAUTHORIZED|AUTH_REQUIRED|TOKEN_EXPIRED|TOKEN_INVALID)$/, 'auth'],
  [/^(FORBIDDEN|NO_PERMISSION|PERMISSION_DENIED|FORBIDDEN_SCOPE)$/, 'forbidden'],
  [/^(RATE_LIMITED|TOO_MANY_REQUESTS)$/, 'rateLimited'],
  [/^APPROVAL_EXPIRED$/, 'approvalExpired'],
  [
    /^(NOT_FOUND|AGENT_NOT_FOUND|DEFINITION_NOT_FOUND|RUN_NOT_FOUND|SESSION_NOT_FOUND)$/,
    'notFound',
  ],
  [/^(VALIDATION_FAILED|INVALID_INPUT|BAD_REQUEST)$/, 'validation'],
  [/^(CONFLICT|ALREADY_EXISTS|DUPLICATE|VERSION_CONFLICT)$/, 'conflict'],
  [/^(INTERNAL_ERROR|INTERNAL_SERVER_ERROR|SERVICE_UNAVAILABLE)$/, 'server'],
]

/** 没中文、也没登记码时，从英文原文里还能认出的几类。 */
const TEXT_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /failed to fetch|network\s?error|network (?:down|unreachable|failure)|offline|load failed|fetch failed|err_network/i,
    'network',
  ],
  [/timeout|timed out|etimedout|deadline/i, 'timeout'],
  [/cannot read propert|undefined \(reading|is not a function|of null/i, 'badData'],
  [/rate.?limit|too many requests/i, 'rateLimited'],
  [/not found/i, 'notFound'],
  [/unauthor/i, 'auth'],
  [/forbidden|permission/i, 'forbidden'],
  [/approval.?expired/i, 'approvalExpired'],
]

/**
 * 总管域的错误统一说人话（全域唯一出口）。
 *
 * 口径（顺序固定）：
 *  1. 剥掉 `AGENT_NOT_FOUND: ` 这类内部码前缀，码本身不上屏；
 *  2. 后端给了中文原文就照用 —— 那本来就是写给人看的；
 *  3. 没中文的，先查错误码表，再查英文特征表（断网/超时/空壳响应）；
 *  4. 都认不出，才用调用方给的兜底话术（如「删除失败」）。
 *  5. 各语言词条取自紧凑五语言表，默认按 html lang 解析，测试环境回落到 zh-CN。
 */
export function describeMasterError(
  err: unknown,
  fallback?: string,
  locale?: string,
): string {
  const words = MASTER_ERROR_MESSAGES[resolveLocale(locale)]
  const e = err as (Error & { errorCode?: string }) | null | undefined
  const raw = String(e?.message ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  const body = raw.replace(CODE_PREFIX, '').trim()
  if (body && HAS_HAN.test(body)) return body
  const code =
    String(e?.errorCode ?? '')
      .toUpperCase() || (raw.match(CODE_PREFIX)?.[0] ?? '').replace(/:\s*$/, '')
  if (code) {
    for (const [pattern, key] of CODE_HINTS) if (pattern.test(code)) return words[key] ?? key
  }
  const probe = `${body} ${code}`.trim()
  if (probe) {
    for (const [pattern, key] of TEXT_HINTS) if (pattern.test(probe)) return words[key] ?? key
  }
  return fallback ?? words.generic ?? ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 从紧凑五语言表取一条总管域固定话术（按页面语言，缺键回落 generic）。 */
export function masterErrorText(
  key: string,
  locale?: string,
  values?: Record<string, string | number>,
): string {
  const table = MASTER_ERROR_MESSAGES[resolveLocale(locale)]
  let text = table[key] ?? table.generic ?? key
  if (values) {
    text = text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in values ? String(values[name]) : match,
    )
  }
  return text
}
