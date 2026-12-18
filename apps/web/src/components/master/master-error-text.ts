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

/** 一个汉字都没有的报错，对用户等于没有信息量。 */
const HAS_HAN = /[\u4e00-\u9fa5]/
/** `AGENT_NOT_FOUND: 后面的中文` —— 内部码只是机器用的，不上屏。 */
const CODE_PREFIX = /^[A-Z][A-Z0-9_]{2,}:\s*/

/**
 * 已知错误码 → 人话。没登记的不猜，落到调用方给的兜底话术。
 * 新增码先在这里登记，别在组件里另写一张表（否则同一件事会有两种说法）。
 */
const CODE_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(UNAUTHORIZED|AUTH_REQUIRED|TOKEN_EXPIRED|TOKEN_INVALID)$/, '登录状态过期了，刷新页面重新登录一下'],
  [/^(FORBIDDEN|NO_PERMISSION|PERMISSION_DENIED|FORBIDDEN_SCOPE)$/, '这个操作你没有权限'],
  [/^(RATE_LIMITED|TOO_MANY_REQUESTS)$/, '请求太频繁了，等几秒再试'],
  [/^APPROVAL_EXPIRED$/, '审批已过期，刷新待确认列表后再操作'],
  [
    /^(NOT_FOUND|AGENT_NOT_FOUND|DEFINITION_NOT_FOUND|RUN_NOT_FOUND|SESSION_NOT_FOUND)$/,
    '这条记录已经不在了，刷新看看',
  ],
  [/^(VALIDATION_FAILED|INVALID_INPUT|BAD_REQUEST)$/, '有一项内容没填对，检查一下再提交'],
  [/^(CONFLICT|ALREADY_EXISTS|DUPLICATE|VERSION_CONFLICT)$/, '这笔东西刚被改过或已经存在，刷新后再试'],
  [
    /^(INTERNAL_ERROR|INTERNAL_SERVER_ERROR|SERVICE_UNAVAILABLE)$/,
    '服务端出了点问题，稍后再试',
  ],
]

/** 没中文、也没登记码时，从英文原文里还能认出的几类。 */
const TEXT_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /failed to fetch|network\s?error|network (?:down|unreachable|failure)|offline|load failed|fetch failed|err_network/i,
    '连不上服务，检查一下网络再试',
  ],
  [/timeout|timed out|etimedout|deadline/i, '服务响应用时太久，稍后再试'],
  [
    /cannot read propert|undefined \(reading|is not a function|of null/i,
    '服务返回的数据不太对，刷新后再试',
  ],
  [/rate.?limit|too many requests/i, '请求太频繁了，等几秒再试'],
  [/not found/i, '这条记录已经不在了，刷新看看'],
  [/unauthor/i, '登录状态过期了，刷新页面重新登录一下'],
  [/forbidden|permission/i, '这个操作你没有权限'],
  [/approval.?expired/i, '审批已过期，刷新待确认列表后再操作'],
]

/**
 * 总管域的错误统一说人话（全域唯一出口）。
 *
 * 病灶：清单接口抖一下，`err.message` 原样进了界面 —— 用户读到「Cannot read
 * properties of null (reading 'items')」「Failed to fetch」这种 JS 原生异常，
 * 既看不懂，也不知道要不要再试；同一类失败在不同组件里还有好几种兜底说法。
 *
 * 口径（顺序固定）：
 *  1. 剥掉 `AGENT_NOT_FOUND: ` 这类内部码前缀，码本身不上屏；
 *  2. 后端给了中文原文就照用 —— 那本来就是写给人看的；
 *  3. 没中文的，先查错误码表，再查英文特征表（断网/超时/空壳响应）；
 *  4. 都认不出，才用调用方给的兜底话术（如「删除失败」）。
 *
 * 注意：`masterApi` 抛出的 message 仍保留码前缀（有调用方按 `APPROVAL_EXPIRED`
 * 做分支判断），本函数只服务展示，不改变机器可读面。
 */
export function describeMasterError(err: unknown, fallback = '操作没成功，稍后再试'): string {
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
    for (const [pattern, words] of CODE_HINTS) if (pattern.test(code)) return words
  }
  const probe = `${body} ${code}`.trim()
  if (probe) {
    for (const [pattern, words] of TEXT_HINTS) if (pattern.test(probe)) return words
  }
  return fallback
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
