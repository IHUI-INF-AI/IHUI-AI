// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** D158 第四档上送的固定口径:按 argv 前 2 个 token 落前缀规则(与后端预填一致)。 */
export const GRANT_RULE_TOKENS = 2

/** D158:高危命令片段最小表(命令全文命中任一片段即要求二次确认)。 */
export const DANGEROUS_COMMAND_PATTERNS: readonly string[] = [
  'rm -rf',
  'rm -fr',
  'mkfs',
  'dd if=',
  'shutdown',
  'reboot',
  'halt',
  'del /f',
  'rd /s',
  ':(){',
]

/** 从 argsPreview(JSON,可能被 200 字符截断)尽力还原 run_command 的 argv。 */
export function extractRunCommandArgv(argsPreview: string): string[] {
  try {
    const parsed: unknown = JSON.parse(argsPreview)
    if (parsed && typeof parsed === 'object') {
      const argv = (parsed as { argv?: unknown }).argv
      if (Array.isArray(argv)) {
        const tokens = argv.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
        if (tokens.length > 0) return tokens
      }
      const command = (parsed as { command?: unknown }).command
      if (typeof command === 'string' && command.trim() !== '') {
        return command.trim().split(/\s+/)
      }
    }
  } catch {
    // 截断的 JSON 落到这里,退回原文按空白切词兜底
  }
  const text = argsPreview.trim()
  return text === '' ? [] : text.split(/\s+/)
}

/** 命令全文(小写)是否命中高危片段表。 */
export function isDangerousCommand(argv: readonly string[]): boolean {
  const cmdline = argv.join(' ').toLowerCase()
  return DANGEROUS_COMMAND_PATTERNS.some((p) => cmdline.includes(p))
}
