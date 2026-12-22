// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 支付相关 API
 * 合并迁移自旧架构：ali-pay, payment, refund, top-up, withdrawal, invoice
 */
import type { ApiResult } from '@ihui/types';


import { fetchApi } from '../client.js';

import { buildQs, type PageData, type PageQuery } from '../utils.js';


// ===================== 类型定义 =====================

/** 支付订单状*/
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'

/** 支付方式 */
export type PaymentMethod = 'wechat' | 'alipay'

/** 支付订单 */
export interface PaymentOrder {
  orderNo: string
  amount: number
  subject?: string
  body?: string
  status: PaymentStatus
  paymentMethod?: PaymentMethod
  qrCode?: string
  paymentUrl?: string
  paidAt?: string
  createdAt: string
  [key: string]: unknown
}

/** 支付宝创建参*/


/** 支付宝支付响*/


/** 支付宝通知参数 */


/** 退款申请请*/
interface RefundRequest {
  orderNo: string
  reason: string
  amount?: number
  description?: string
}

/** 退款状*/
export type RefundStatus =
  'pending' | 'processing' | 'approved' | 'rejected' | 'completed' | 'failed'

/** 退款记*/
export interface RefundRecord {
  id: string
  orderNo: string
  refundNo: string
  amount: number
  reason: string
  description?: string
  status: RefundStatus
  statusText?: string
  rejectReason?: string
  approvedAt?: string
  completedAt?: string
  createTime: string
  updatedAt: string
  orderInfo?: {
    productName?: string
    totalAmount?: number
    paymentMethod?: string
  }
}

/** 退款申请响*/
interface RefundResponse {
  refundNo: string
  orderNo: string
  amount: number
  status: RefundStatus
  message?: string
}

/** 退款审核请*/


/** 充值订*/


/** 充值状*/


/** 提现记录 */
interface WithdrawalRecord {
  id: string
  amount: number
  status: string
  createTime?: string
  updateTime?: string
  nickname?: string
  openId?: string
  reason?: string
  [key: string]: unknown
}

/** 发票信息 */


/** 发票请求参数 */


// ===================== payment（支付订单统一入口=====================

/** 查询支付订单状*/
export async function checkPaymentStatus(
  orderNo: string,
): Promise<ApiResult<{ status?: string; paid?: boolean }>> {
  return fetchApi<{ status?: string; paid?: boolean }>(`/api/payments/wechat/status/${orderNo}`)
}

/** 关闭/取消支付订单 */
export async function cancelPaymentOrder(
  orderNo: string,
): Promise<ApiResult<{ success: boolean }>> {
  // 2026-08-01 P0 契约修复:原 /api/payment/order/${orderNo}/close 后端不存在,
  // 对齐后端 /api/payments/wechat/close(POST,query 传 outTradeNo)。
  return fetchApi<{ success: boolean }>(
    `/api/payments/wechat/close?outTradeNo=${encodeURIComponent(orderNo)}`,
    { method: 'POST' },
  )
}

/** 同步支付状态（主动校验回调结果*/
export async function syncPaymentStatus(
  orderNo: string,
): Promise<ApiResult<{ verified?: boolean }>> {
  // 2026-08-01 P0 契约修复:原 /api/payment/order/${orderNo}/sync 后端不存在,
  // 对齐后端 /api/payments/wechat/status/:outTradeNo(GET)。
  return fetchApi<{ verified?: boolean }>(
    `/api/payments/wechat/status/${encodeURIComponent(orderNo)}`,
  )
}

/** 验证支付回调签名 */


/** 获取支付订单列表 */
export async function getPaymentOrders(
  query: PageQuery = {},
): Promise<ApiResult<PageData<PaymentOrder>>> {
  return fetchApi<PageData<PaymentOrder>>(`/api/payments/me${buildQs(query)}`)
}

/** 获取支付订单详情 — 后端响应 `{ order }`,此处解包返回订单本体 */
export async function getPaymentOrderDetail(orderNo: string): Promise<ApiResult<PaymentOrder>> {
  const res = await fetchApi<{ order: PaymentOrder }>(
    `/api/payment/orders/${encodeURIComponent(orderNo)}`,
  )
  if (!res.success) return res
  return { ...res, data: res.data.order }
}

// ===================== wechat-app（移动端 RN APP 支付） =====================

/** 微信 APP 支付签名参数（后端 appPrepay 返回，直接传给 react-native-wechat-lib） */
export interface WechatAppPaySignData {
  appid: string
  partnerid: string
  prepayid: string
  package: string
  noncestr: string
  timestamp: string
  sign: string
}

/** 微信 APP 支付下单响应 */
interface WechatAppPayResponse {
  outTradeNo: string
  amount?: number
  /** 未配置微信支付时为 true（DEV 环境 mock） */
  mock?: boolean
  /** 签名参数（mock 模式下为空） */
  prepayData?: WechatAppPaySignData
}

/**
 * 创建微信 APP 支付订单（mobile-rn 端调用）。
 * amount 单位：分（整数）。返回 prepayData 直接传给 react-native-wechat-lib 调起支付。
 */
export async function createWechatAppPayment(params: {
  amount: number
  orderType?: number
  description?: string
}): Promise<ApiResult<WechatAppPayResponse>> {
  return fetchApi<WechatAppPayResponse>(
    `/api/payments/wechat/android/create${buildQs({
      amount: params.amount,
      orderType: params.orderType,
      description: params.description,
    })}`,
    { method: 'POST' },
  )
}

// ===================== alipay-app（支付宝 APP 支付，mobile-rn 端） =====================

/** 支付宝 APP 支付下单响应 */


/**
 * 创建支付宝 APP 支付订单（mobile-rn 端调用）。
 * amount 单位：元（浮点）。返回 orderStr 传给支付宝原生 SDK 调起支付。
 */


/** 支付宝网页支付下单响应（PC/H5，mobile-rn 端用 expo-web-browser 打开 payUrl） */
interface AlipayPagePayResponse {
  outTradeNo: string
  /** 未配置支付宝时为 true（DEV 环境 mock） */
  mock?: boolean
  /** 支付宝收银台 URL（用 expo-web-browser 打开） */
  payUrl?: string
}

/**
 * 创建支付宝网页支付订单（mobile-rn 端 H5 方案调用）。
 * amount 单位：元（浮点）。返回 payUrl 用 expo-web-browser 打开调起支付宝。
 */
export async function createAlipayPagePayment(params: {
  amount: number
  orderType?: number
  subject?: string
  productId?: string
}): Promise<ApiResult<AlipayPagePayResponse>> {
  return fetchApi<AlipayPagePayResponse>(
    `/api/payments/alipay/create${buildQs({
      amount: params.amount,
      orderType: params.orderType,
      subject: params.subject,
      productId: params.productId,
    })}`,
    { method: 'POST' },
  )
}

// ===================== alipay-miniapp（支付宝小程序支付，miniapp-taro 端） =====================

/** 支付宝小程序支付下单响应 */
export interface AlipayMiniappPayResponse {
  outTradeNo: string
  /** 未配置支付宝时为 true（DEV 环境 mock） */
  mock?: boolean
  /** 支付宝交易号（传给 Taro.requestPayment 的 orderInfo 调起支付） */
  tradeNo?: string
}

/**
 * 小程序授权码兑换买家 user_id(从 my.getAuthCode 拿 authCode 调后端换 user_id)。
 * 返回 2088 开头的 user_id 或 open_id,用于 alipay.trade.create 的 buyer_id 必传参数。
 */




/**
 * 创建支付宝小程序支付订单（miniapp-taro 端调用）。
 * amount 单位：元（浮点）。返回 tradeNo 传给 Taro.requestPayment({ provider: 'alipay', orderInfo: tradeNo })。
 *
 * 必传 buyerId：从小程序端 my.getAuthCode + alipay.system.oauth.token 兑换的 2088 开头的 user_id。
 * 缺失 buyerId 时后端降级返回 mock=true（不调支付宝,仅落订单）。
 */
export async function createAlipayMiniappPayment(params: {
  amount: number
  orderType?: number
  subject?: string
  productId?: string
  /** 小程序支付必传:买家支付宝 user_id(2088开头16位纯数字)或 buyer_open_id */
  buyerId?: string
}): Promise<ApiResult<AlipayMiniappPayResponse>> {
  return fetchApi<AlipayMiniappPayResponse>(
    `/api/payments/alipay/miniapp/create${buildQs({
      amount: params.amount,
      orderType: params.orderType,
      subject: params.subject,
      productId: params.productId,
      buyerId: params.buyerId,
    })}`,
    { method: 'POST' },
  )
}

// ===================== ali-pay（支付宝=====================

/** 创建支付宝支*/


/** 创建支付宝支付（v2*/


/** 支付宝异步通知 */


/** 查询支付宝支付成功状*/


/** 查询支付宝支付失败状*/


/** 支付宝同步返*/


// ===================== refund（退款） =====================

/** 申请退*/
export async function applyRefund(data: RefundRequest): Promise<ApiResult<RefundResponse>> {
  // 2026-08-01 P0 契约修复:原 /api/refunds/apply 后端不存在,
  // 对齐后端 /api/orders/:id/refund(POST,body 含 reason/refundAmount/refundType)。
  // 注意:后端 :id 期望 UUID,若 orderNo 是订单号字符串(WX...)需后端额外支持,留 。
  return fetchApi<RefundResponse>(`/api/orders/${data.orderNo}/refund`, {
    method: 'POST',
    body: JSON.stringify({
      reason: data.reason,
      refundAmount: data.amount?.toString() ?? '0',
      refundType: 'user_request',
    }),
  })
}

/** 获取退款记录列*/
export async function getRefundList(
  query: PageQuery & {
    orderNo?: string
    refundNo?: string
    status?: RefundStatus
    startDate?: string
    endDate?: string
  } = {},
): Promise<ApiResult<PageData<RefundRecord>>> {
  return fetchApi<PageData<RefundRecord>>(`/api/refunds/me${buildQs(query)}`)
}

/** 获取退款记录详*/


/** 取消退款申*/


/** 查询退款状*/


/** 审核退款申请（管理员） */


/** 处理退款（管理员） */
export async function processRefund(refundNo: string): Promise<ApiResult<RefundRecord>> {
  // 2026-08-01 P0 契约修复:原 /api/payment/refund/${refundNo}/process 后端不存在,
  // 对齐后端 /api/admin/refunds/:id/process(PUT,admin 鉴权)。
  return fetchApi<RefundRecord>(`/api/admin/refunds/${refundNo}/process`, { method: 'PUT' })
}

// ===================== top-up（充值） =====================

/** 创建充值订*/


/** 查询充值状*/


/** 获取充值记录列*/


// ===================== withdrawal（提现） =====================

/** 申请提现 */


/** 获取当前登录用户的提现汇总与可提额度。
 * 门 8 死调用清账(2026-09-28):上一版 POST /api/finance/withdrawal/getWithdrawal 带
 * {nickname, openId} —— 该路由**从未注册 POST**,后端真实现是 GET 且按会话身份取数
 * (withdrawal-routes.ts:94 用 request.userId,两参从未被读),所以死参数一并摘掉,
 * 不留"能按昵称查别人提现"的假象。返回体 = { withdrawal: { totalWithdrawn, pendingAmount, available } }。 */
export async function getWithdrawalStatus(): Promise<
  ApiResult<{ withdrawal: { totalWithdrawn: number; pendingAmount: number; available: number } }>
> {
  return fetchApi<{
    withdrawal: { totalWithdrawn: number; pendingAmount: number; available: number }
  }>('/api/finance/withdrawal/getWithdrawal')
}

/** 获取当前用户自己的提现记*/


/** 获取提现列表（管理员*/


/** 获取提现详情（管理员*/


/** 审批提现（管理员*/
export async function approveWithdrawal(
  id: string,
  params?: Record<string, unknown>,
): Promise<ApiResult<WithdrawalRecord>> {
  return fetchApi<WithdrawalRecord>(`/api/finance/withdrawal/flows/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify(params || {}),
  })
}

/** 拒绝提现（管理员*/
export async function rejectWithdrawal(
  id: string,
  reason?: string,
): Promise<ApiResult<WithdrawalRecord>> {
  return fetchApi<WithdrawalRecord>(`/api/finance/withdrawal/flows/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason || '审核未通过' }),
  })
}

// ===================== invoice（发票） =====================

/** 生成订单发票 */


/** 获取发票信息 */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠