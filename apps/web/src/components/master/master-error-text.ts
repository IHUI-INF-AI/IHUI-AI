// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 主控台（master）错误文案统一出口。
 *
 * 背景：主控台各面板（创建智能体、角色清单、任务流、会话产物等）17 处调用点
 * 统一 `describeMasterError(err, 'xx失败')`；此前该模块漏入库，19 个文件引用
 * `./master-error-text` 导致整包构建 24 处报错、生产无法构建。
 *
 * 语义与仓库既有口径一致（`err instanceof Error ? err.message : '操作失败'`）：
 * 有可读讯息就用讯息，没有就退回调用方给的兜底业务文案；不再拼接前缀，
 * 避免界面出现「单聊失败：单聊失败」这类重复。
 */
export function describeMasterError(error: unknown, fallback: string): string {
  const fallbackText = typeof fallback === 'string' && fallback.trim() ? fallback.trim() : '操作失败'
  if (typeof error === 'string') {
    const text = error.trim()
    return text && text !== '[object Object]' ? text : fallbackText
  }
  if (error instanceof Error) {
    const text = error.message?.trim()
    return text && text !== '[object Object]' ? text : fallbackText
  }
  if (error && typeof error === 'object') {
    const raw = (error as { message?: unknown }).message
    if (typeof raw === 'string') {
      const text = raw.trim()
      if (text && text !== '[object Object]') return text
    }
  }
  return fallbackText
}
