// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 真钱账户业务中文标签单一来源（用户端与后台运营台共用，界面不暴露英文状态值）。 */
import { PAYMENT_METHOD_LABELS } from '@ihui/shared/constants/payment'

const FIAT_TX_SOURCE_LABELS: Record<string, string> = {
  recharge: '充值本金到账',
  exchange_zhihui: '兑换智汇值',
  withdrawal_principal: '本金原路退回申请',
  withdrawal_profit: '收益提现申请',
  withdrawal_refund: '提现驳回退回',
  withdrawal_complete: '提现完成',
  recharge_reversal: '充值撤销',
  commission: '收益入账',
  gift: '赠金入账',
  admin_adjust: '后台调整',
}

const FIAT_TX_TYPE_LABELS: Record<string, string> = {
  recharge: '充值到账',
  exchange: '兑换智汇值',
  withdrawal: '提现申请',
  withdrawal_complete: '提现完成',
  reversal: '充值撤销',
  refund: '提现退回',
  commission: '收益入账',
  income: '收益入账',
  gift: '赠金入账',
  admin_adjust: '后台调整',
  earn: '入账',
}

const FIAT_WITHDRAW_STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '审核通过，待打款',
  rejected: '已驳回',
  completed: '已完成',
  failed: '失败',
}

const FIAT_RECHARGE_STATUS_LABELS: Record<string, string> = {
  pending: '待支付',
  paid: '已支付',
  success: '已支付',
  failed: '支付失败',
  refunded: '已退款',
  cancelled: '已取消',
  closed: '已关闭',
  expired: '已过期',
}

const USDT_PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: '待支付',
  confirmed: '已到账',
  expired: '已过期',
}

export function fiatTxSourceLabel(source: string | null | undefined): string {
  const key = source ?? ''
  return FIAT_TX_SOURCE_LABELS[key] ?? FIAT_TX_TYPE_LABELS[key] ?? '账户变动'
}

export function fiatTxTypeLabel(type: string | null | undefined): string {
  return FIAT_TX_TYPE_LABELS[type ?? ''] ?? '账户变动'
}

export function fiatWithdrawStatusLabel(status: string | null | undefined): string {
  return FIAT_WITHDRAW_STATUS_LABELS[status ?? ''] ?? '状态处理中'
}

export function fiatRechargeStatusLabel(status: string | null | undefined): string {
  return FIAT_RECHARGE_STATUS_LABELS[status ?? ''] ?? '处理中'
}

/** USDT 链上充值订单状态（与 payment-usdt-service 的 pending/confirmed/expired 对齐）。 */
export function usdtPaymentStatusLabel(status: string | null | undefined): string {
  return USDT_PAYMENT_STATUS_LABELS[status ?? ''] ?? '处理中'
}

const USDT_PAYMENT_STATUS_HINTS: Record<string, string> = {
  pending: '等待链上到账：请在有效期内按应付金额精确转账，系统自动匹配订单',
  confirmed: '链上已确认，已记入真钱账户本金',
  expired: '订单已过期：如已转账，请保留交易哈希联系客服人工核对',
}

/** 订单状态白话解释（给用户看的人话，界面不暴露英文状态值）。 */
export function usdtPaymentStatusHint(status: string | null | undefined): string {
  return USDT_PAYMENT_STATUS_HINTS[status ?? ''] ?? '状态确认中，稍后刷新查看'
}

export function fiatPaymentMethodLabel(method: string | null | undefined): string {
  return PAYMENT_METHOD_LABELS[method ?? ''] ?? '原支付渠道'
}

export function fiatWithdrawChannelLabel(channel: string | null | undefined): string {
  if (channel === 'original') return '原路退回'
  if (channel === 'bank_card') return '银行卡'
  return '收款渠道'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
