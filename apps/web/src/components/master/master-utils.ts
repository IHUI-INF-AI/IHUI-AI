// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/**
 * 总管前端共用的人类可读规则。
 *
 * 内部标识（e2e-xxx、ui-delete-check-xxx、UUID）只用于机器和日志，
 * 不应直接出现在用户的任务、审批或智能体列表里。
 */

/** 自动化/验收专用定义名，不能进入用户列表。 */
export function isTestDefinition(name?: string | null): boolean {
  return Boolean(
    name &&
      /^(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_]/i.test(name.trim()),
  )
}

/** 名称里是否有中文；没有中文的内部 slug 不直接展示。 */
export function hasHan(value?: string | null): boolean {
  return Boolean(value && /[\u3400-\u9fff]/u.test(value))
}

/** 去掉 goal/名称里的 e2e 测试标识和裸 UUID，避免用户看到乱码。 */
export function stripInternalIds(value: string): string {
  return value
    .replace(
      /\b(?:e2e|ui[-_]delete(?:[-_]?check)?|test[-_]definition)[-_][\w-]*/gi,
      '测试任务',
    )
    .replace(/\b[0-9a-f]{8,}(?:-[0-9a-f]{4,}){1,4}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 智能体展示名：优先中文展示名，其次中文原名的回退，不显示英文 slug。 */
export function readableAgentName(
  displayName?: string | null,
  fallback = '一个已停用或已删除的智能体',
): string {
  const display = String(displayName ?? '').trim()
  if (hasHan(display)) return display
  return fallback
}
