// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 充值(购买页充值 Tab / 统一充值页)跨端纯逻辑唯一出口。
 *
 * Web 端 `apps/web/app/(main)/purchase/TopupTab.tsx` 与 RN 端统一购买屏共用：
 * 金额输入净化、金额校验、下单地址拼装、支付凭据可用性判定。
 * 两端各写一份必然漂移(金额单位「分」与「元」错档 = 真实资损),故只留这一份。
 */
import { TOPUP_MAX_YUAN, TOPUP_MIN_YUAN } from '../constants/topup'

export type TopupPayMethod = 'wechat' | 'alipay'

export interface TopupOrderLike {
  codeUrl?: string | null
  payUrl?: string | null
  mock?: boolean
}

/** 金额输入框净化：只保留整数元数字（Web / RN 共用，粘贴带符号或小数点同一处理） */
export function sanitizeTopupAmountInput(raw: string): string {
  return String(raw ?? '').replace(/[^\d]/g, '')
}

/** 解析充值金额（元）；空串 / 非数字返回 0 */
export function parseTopupAmount(raw: string): number {
  const digits = sanitizeTopupAmountInput(raw)
  return digits ? Number.parseInt(digits, 10) : 0
}

/** 金额是否落在允许区间（闭区间，单位元） */
export function isValidTopupAmount(amountYuan: number): boolean {
  return Number.isFinite(amountYuan) && amountYuan >= TOPUP_MIN_YUAN && amountYuan <= TOPUP_MAX_YUAN
}

/**
 * 按统一口径拼装创建充值订单的接口路径。
 * 微信 Native 下单金额单位是「分」，支付宝下单金额单位是「元」—— 转换只在本函数做。
 */
export function buildTopupOrderPath(
  method: TopupPayMethod,
  amountYuan: number,
  description: string,
): string {
  const text = encodeURIComponent(description)
  return method === 'wechat'
    ? `/api/payments/wechat/native?amount=${amountYuan * 100}&orderType=2&description=${text}`
    : `/api/payments/alipay/create?amount=${amountYuan}&orderType=2&subject=${text}`
}

/** 下单响应是否带有真实可用的扫码/跳转凭据（mock 或空凭据一律视为不可支付） */
export function isTopupPaymentReady(data: TopupOrderLike | null | undefined): boolean {
  if (!data || data.mock) return false
  const hasText = (value: string | null | undefined): boolean =>
    typeof value === 'string' && value.trim().length > 0
  return hasText(data.codeUrl) || hasText(data.payUrl)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
