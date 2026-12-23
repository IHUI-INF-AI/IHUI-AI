// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 会话备注的唯一读取口径：存于 chat_conversations.metadata.remark（仅本人可见）。
 * 非字符串、空串与纯空白统一归一化为空字符串，调用方据此决定是否渲染或提交 null。
 */
export function resolveConversationRemark(metadata: unknown): string {
  if (!metadata || typeof metadata !== 'object') return ''
  const raw = (metadata as Record<string, unknown>).remark
  return typeof raw === 'string' ? raw.trim() : ''
}
