// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * lucide 桶优化失配名字的判据 —— 单一真相源（file: src/config/lucide-barrel-guard.ts，2026-12-16 立）
 *
 * ## 为什么需要这份判据
 * Next 16 把 `lucide-react` 硬并入 `optimizePackageImports`：任何具名导入都会被改写成
 * `__barrel_optimize__?names=X!=!lucide-react`。个别名字在该桶的导出表里解析失败时，
 * webpack 打一条告警（原始 message 是 `export 'X' (imported as 'X') was not found in
 * '__barrel_optimize__…'`；Next 的 format-webpack-messages 在打印构建日志时再改写成
 * `Attempted import error: 'X' is not exported from '__barrel_optimize__…'`）
 * —— 而 next.config.ts 的 `ignoreWarnings` 把它降成了 warning（构建仍绿），
 * 运行时那个名字是 undefined，SSR 抛 `Element type is invalid`（HTTP 依然 200）。
 * 事故证据与已知 13 个黑洞名字见 `src/components/icons/lucide-safe.tsx` 头部。
 *
 * ## 两种文本都要认（2026-12-16 t18 构建实证）
 * - next.config.ts 的 LucideBarrelGuard 读 `compilation.warnings[i].message` —— webpack 原始句式（WEBPACK_RAW_*）。
 * - check-next-build-integrity.mjs 的 R5 读构建日志 —— Next 改写后的句式（NEXT_FORMATTED）。
 *
 * ## 谁消费这份判据（改这里，两边同动）
 * 1. next.config.ts 的 `LucideBarrelGuard` 插件 —— 构建期硬闸：`compilation.warnings`
 *    里出现「不在 scripts/data/lucide-safe-icons-baseline.json → dangerousIcons 名单内」
 *    的名字，直接抛错让这次构建失败（开发/CI 当场可见）。
 * 2. scripts/check-next-build-integrity.mjs 的 R5 —— 拿构建日志做同口径人工验收。
 */

/** Next 打印格式（构建日志里）：`Attempted import error: 'X' is not exported from '__barrel_optimize__…'`。 */
const NEXT_FORMATTED_RE = /Attempted import error: '([^']+)' is not exported from '__barrel_optimize__/

/** webpack 原始 message（compilation.warnings 里）：`export 'X' (imported as '…') was not found in '__barrel_optimize__…'`。 */
const WEBPACK_RAW_AS_RE =
  /export '([^']+)' \(imported as '[^']+'\) was not found in '__barrel_optimize__/

/** 同上，无 `(imported as …)` 的变体。 */
const WEBPACK_RAW_PLAIN_RE = /export '([^']+)' was not found in '__barrel_optimize__/

/** 从一条 webpack warning 的 message 里取出桶优化失败的图标名；不是这类消息返回 null。 */
export function lucideBarrelLostNameOf(message: string): string | null {
  const formatted = NEXT_FORMATTED_RE.exec(message)
  if (formatted) return formatted[1] ?? null
  const rawWithAs = WEBPACK_RAW_AS_RE.exec(message)
  if (rawWithAs) return rawWithAs[1] ?? null
  const rawPlain = WEBPACK_RAW_PLAIN_RE.exec(message)
  if (rawPlain) return rawPlain[1] ?? null
  return null
}

/** 从一批 warning message 里取出全部桶优化失败的图标名（去重、按首次出现顺序）。 */
export function extractLucideBarrelLostNames(messages: Iterable<string>): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  for (const message of messages) {
    const name = lucideBarrelLostNameOf(String(message ?? ''))
    if (name && !seen.has(name)) {
      seen.add(name)
      names.push(name)
    }
  }
  return names
}

/** 差值棘轮：从桶优化失配名字里挑出「不在已知名单内」的（非空 ⇒ 必须判红）。 */
export function unknownLucideBarrelLostNames(lost: Iterable<string>, known: ReadonlySet<string>): string[] {
  const unknown: string[] = []
  const seen = new Set<string>()
  for (const name of lost) {
    if (!known.has(name) && !seen.has(name)) {
      unknown.push(name)
      seen.add(name)
    }
  }
  return unknown
}

/** 构建期硬闸的报错文案（纯函数，便于单测钉住「点名到具体图标」）。 */
export function lucideBarrelGuardErrorMessage(unknownNames: ReadonlyArray<string>): string {
  return (
    `[LucideBarrelGuard] 发现名单之外的 lucide 桶优化失败图标：${unknownNames.join('、')}。` +
    '它们在生产构建里会解析成 undefined，SSR 抛 Element type is invalid。' +
    '请把它们补进 apps/web/src/components/icons/lucide-safe.tsx 并从那里导入' +
    '（同时更新 scripts/data/lucide-safe-icons-baseline.json）。'
  )
}