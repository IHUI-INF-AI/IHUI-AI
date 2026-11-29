// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
/**
 * 生成式 UI 审计 key 的保留规则。
 *
 * 事件 key 由 gen-ui-spec-events 路由直接写数据库，目的是不让任何拥有
 * /api/admin/configs 写权限的客户端顺手改/删审计。所有 configs 写入口都必须
 * 先过这里，避免「新加一个入口又漏掉」。
 */
export const SPEC_EVENT_KEY_PREFIX = 'admin_page_spec_events.'
/** 审计锚：记录最新事件的哈希与签名，防止“删光签名后重算链”降级 */
export const SPEC_AUDIT_ANCHOR_KEY_PREFIX = 'admin_page_spec_audit_anchor.'

export function isSpecEventConfigKey(key: string): boolean {
  return key.startsWith(SPEC_EVENT_KEY_PREFIX) || key.startsWith(SPEC_AUDIT_ANCHOR_KEY_PREFIX)
}
