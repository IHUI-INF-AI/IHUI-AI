// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 低风险自动补译的准入判据（单一真相源）。
 *
 * 原则：高危业务域（门禁/账号/资金/会员/隐私/权限/删除/法务）只生成建议，不自动写盘；
 * 结构化数组/对象与复杂花括号文案继续交给 agent/人工，不阻塞已就绪低风险项。
 */
import { placeholderSignature } from './i18n-reuse-index.mjs'

/**
 * 高危主题词（按 key 的 camelCase / 点号 / 下划线分词逐段匹配）。
 * 只做保守拦截：宁可多留给人工，也不自动改写涉钱、涉权限、涉删除的文案。
 */
export const HIGH_RISK_KEY_TERMS = Object.freeze([
  // 认证 / 账号 / 安全
  'auth',
  'login',
  'logout',
  'signin',
  'signup',
  'register',
  'password',
  'passcode',
  'otp',
  'captcha',
  'verify',
  'verification',
  'security',
  'permission',
  'permissions',
  'role',
  'roles',
  'rbac',
  'acl',
  'admin',
  'account',
  'accounts',
  'unsubscribe',
  // 资金 / 交易 / 会员
  'pay',
  'payment',
  'payments',
  'billing',
  'checkout',
  'order',
  'orders',
  'price',
  'pricing',
  'vip',
  'member',
  'members',
  'membership',
  'subscription',
  'subscriptions',
  'refund',
  'refunds',
  'withdraw',
  'withdrawal',
  'wallet',
  'balance',
  'recharge',
  'invoice',
  'commission',
  'reward',
  'rewards',
  'points',
  'credit',
  'credits',
  'coupon',
  'discount',
  'trial',
  'upgrade',
  'downgrade',
  'renew',
  'renewal',
  'purchase',
  'buy',
  'transaction',
  'transactions',
  // 隐私 / 法务 / 删除
  'privacy',
  'terms',
  'legal',
  'policy',
  'agreement',
  'consent',
  'compliance',
  'license',
  'delete',
  'deletion',
  'danger',
  'dangerous',
])

const HIGH_RISK_SET = new Set(HIGH_RISK_KEY_TERMS)

/** 把 key 拆成小写分词数组：deleteAccount → delete.account → ['delete','account']。 */
export function keyTokens(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1.$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1.$2')
    .replace(/[^A-Za-z0-9]+/g, '.')
    .toLowerCase()
    .split('.')
    .filter(Boolean)
}

/** 返回命中的高危词；低风险返回 null。 */
export function highRiskTokenOf(key) {
  for (const token of keyTokens(key)) {
    if (HIGH_RISK_SET.has(token)) return token
  }
  return null
}

/**
 * 拆分待译项：eligible 可进入自动补译；skipped 附 skipReason（high-risk / structured / complex-braces）。
 * 返回新数组，不修改输入。
 */
export function partitionAutoSafeItems(items) {
  const eligible = []
  const skipped = []
  for (const item of items) {
    const riskToken = highRiskTokenOf(item.key)
    if (riskToken) {
      skipped.push({ ...item, skipReason: 'high-risk', riskToken })
      continue
    }
    if (typeof item.source !== 'string') {
      skipped.push({ ...item, skipReason: 'structured' })
      continue
    }
    if (placeholderSignature(item.source) === null) {
      skipped.push({ ...item, skipReason: 'complex-braces' })
      continue
    }
    eligible.push(item)
  }
  return { eligible, skipped }
}

export function summarizeAutoSafeSkipped(skipped) {
  const byReason = {}
  for (const item of skipped) {
    const reason = item.skipReason || 'unknown'
    byReason[reason] = (byReason[reason] ?? 0) + 1
  }
  return { total: skipped.length, byReason }
}

export const __test__ = { keyTokens, highRiskTokenOf, partitionAutoSafeItems }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
