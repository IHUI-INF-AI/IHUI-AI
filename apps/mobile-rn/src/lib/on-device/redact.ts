// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 发送前脱敏(2026-11-28 立,纯函数、零平台依赖)。
 *
 * 只在**出站文本**上动手,不改用户输入框与本地历史:调用方拿返回值去发,
 * 原始输入仍留在屏幕上,用户看得见自己写了什么。
 *
 * 默认策略(刻意保守):
 *   - 身份证、银行卡:默认掩码。这两种字段一旦发到云端就是不可逆的隐私暴露,
 *     而且绝大多数场景(问“这个号能不能用”)并不需要完整号码。
 *   - 手机号、邮箱:只统计、默认不掩码。它们常常是业务参数(查订单、找回账号),
 *     掩掉会让服务端拿不到真实值,功能直接坏掉。要掩由调用方显式开。
 *
 * 银行卡用 Luhn 校验降低误伤:16~19 位连续数字里,订单号/流水号通常不满足校验位。
 */

import type { RedactionHit, RedactionKind, RedactionResult } from './types'

export interface RedactOptions {
  maskPhone?: boolean
  maskEmail?: boolean
}

function luhnValid(digits: string): boolean {
  if (digits.length < 12 || digits.length > 19) return false
  let sum = 0
  let double = false
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    const code = digits.charCodeAt(i) - 48
    if (code < 0 || code > 9) return false
    let value = code
    if (double) {
      value *= 2
      if (value > 9) value -= 9
    }
    sum += value
    double = !double
  }
  return sum % 10 === 0
}

function maskMiddle(value: string, head: number, tail: number): string {
  const keep = head + tail
  if (value.length <= keep) return value
  return `${value.slice(0, head)}${'*'.repeat(value.length - keep)}${value.slice(-tail)}`
}

interface MaskOutcome {
  text: string
  /** 是否算一次命中。正则匹配但业务判据不成立(如 Luhn 不通过)时为 false。 */
  hit: boolean
}

interface Rule {
  kind: RedactionKind
  pattern: RegExp
  mask: (match: string) => MaskOutcome
}

const ID_CARD_RE = /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![0-9A-Za-z])/g
const BANK_CARD_RE = /(?<![0-9])\d{16,19}(?![0-9])/g
const PHONE_RE = /(?<![0-9])1[3-9]\d{9}(?![0-9])/g
const EMAIL_RE = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![A-Za-z0-9])/g

export function redactText(input: string, options: RedactOptions = {}): RedactionResult {
  if (!input) return { text: input, hits: [], changed: false }

  const hits = new Map<RedactionKind, number>()
  let output = input

  const apply = (rule: Rule): void => {
    output = output.replace(rule.pattern, (match: string) => {
      const outcome = rule.mask(match)
      if (outcome.hit) hits.set(rule.kind, (hits.get(rule.kind) ?? 0) + 1)
      return outcome.text
    })
  }

  // 顺序:身份证 → 银行卡 → 手机号 → 邮箱。身份证先吃掉 18 位数字串,
  // 否则同一串会被银行卡规则二次匹配。
  apply({
    kind: 'id_card',
    pattern: ID_CARD_RE,
    mask: (match) => ({ text: maskMiddle(match, 3, 4), hit: true }),
  })
  apply({
    kind: 'bank_card',
    pattern: BANK_CARD_RE,
    mask: (match) =>
      luhnValid(match)
        ? { text: `${match.slice(0, 4)}${'*'.repeat(match.length - 8)}${match.slice(-4)}`, hit: true }
        : { text: match, hit: false },
  })
  apply({
    kind: 'phone',
    pattern: PHONE_RE,
    mask: (match) => ({
      text: options.maskPhone ? `${match.slice(0, 3)}****${match.slice(-4)}` : match,
      hit: true,
    }),
  })
  apply({
    kind: 'email',
    pattern: EMAIL_RE,
    mask: (match) => {
      if (!options.maskEmail) return { text: match, hit: true }
      const at = match.indexOf('@')
      if (at <= 0) return { text: match, hit: true }
      return { text: `${match.slice(0, 1)}***${match.slice(at)}`, hit: true }
    },
  })

  const hitList: RedactionHit[] = [...hits.entries()].map(([kind, count]) => ({ kind, count }))
  return { text: output, hits: hitList, changed: output !== input }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
