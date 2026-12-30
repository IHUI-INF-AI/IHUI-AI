// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 币安支付（Binance Pay Merchant API）协议签名与请求体构造（单一真相源）。
 *
 * 依据官方商户接口文档与官方 Postman/Connector 示例：
 * - 商户接口基地址：https://bpay.binanceapi.com
 * - 下单：POST /binancepay/openapi/v2/order
 * - 查单：POST /binancepay/openapi/v2/order/query
 * - 签名串：`${timestamp}\n${nonce}\n${body}\n`，
 *   使用 API Secret 做 HMAC-SHA512 后转大写十六进制；
 * - 请求头：Content-Type / BinancePay-Timestamp / BinancePay-Nonce /
 *   BinancePay-Certificate-SN / BinancePay-Signature。
 *
 * 边界（写死，不许绕）：
 * - 本文件只做「签名 + 请求体构造」，不发网络请求、不持有凭据；
 * - 渠道是否可用仍由 payment-exchange-adapters.ts 按「凭据齐全 + 协议开关就绪」判定，
 *   当前协议开关未打开（需企业 KYB 商户号与官方凭据到位后再启用），渠道保持自动隐藏；
 * - 绝不向用户索要币安账号、密码或 API Key，也不做代提币自动化。
 */
import { createHmac, randomBytes } from 'node:crypto'

export const BINANCE_PAY_BASE_URL = 'https://bpay.binanceapi.com'
export const BINANCE_PAY_ORDER_PATH = '/binancepay/openapi/v2/order'
export const BINANCE_PAY_QUERY_ORDER_PATH = '/binancepay/openapi/v2/order/query'

/** 生成请求签名用的随机串（默认 32 位字母数字）。 */
export function createBinancePayNonce(length = 32): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i]! % charset.length]!
  }
  return out
}

/** 计算 BinancePay-Signature：对 `${timestamp}\n${nonce}\n${body}\n` 做 HMAC-SHA512 并转大写十六进制。 */
export function signBinancePayRequest(input: {
  timestamp: string
  nonce: string
  body: string
  apiSecret: string
}): string {
  const payload = `${input.timestamp}\n${input.nonce}\n${input.body}\n`
  return createHmac('sha512', input.apiSecret).update(payload, 'utf8').digest('hex').toUpperCase()
}

/** 构造币安支付商户接口请求头（timestamp / nonce 可注入，便于测试与重放）。 */
export function buildBinancePayHeaders(input: {
  body: string
  certificateSn: string
  apiSecret: string
  timestamp?: string
  nonce?: string
}): Record<string, string> {
  const timestamp = input.timestamp ?? String(Date.now())
  const nonce = input.nonce ?? createBinancePayNonce()
  const signature = signBinancePayRequest({
    timestamp,
    nonce,
    body: input.body,
    apiSecret: input.apiSecret,
  })
  return {
    'Content-Type': 'application/json',
    'BinancePay-Timestamp': timestamp,
    'BinancePay-Nonce': nonce,
    'BinancePay-Certificate-SN': input.certificateSn,
    'BinancePay-Signature': signature,
  }
}

export interface BinancePayCreateOrderInput {
  /** 商户订单号（全局唯一） */
  merchantTradeNo: string
  /** 订单金额（字符串，最多两位小数；转数字前由调用方保证格式合法） */
  amount: string
  /** 结算币种，如 USDT */
  currency: string
  /** 商品名称 */
  goodsName: string
  /** 商品说明 */
  goodsDetail: string
  /** 商品编号，默认取商户订单号 */
  referenceGoodsId?: string
  /** 终端类型，默认 WEB（官方枚举 APP / WEB / WAP / MINI_PROGRAM / PAYMENT_QR） */
  terminalType?: string
  /** 商品类型，默认 01（官方示例值，以商户后台开通的类目为准） */
  goodsType?: string
  /** 商品类目，默认 D000（官方示例值，以商户后台开通的类目为准） */
  goodsCategory?: string
}

/** 构造币安支付下单请求体（JSON 字符串，签名必须基于最终发送的原始字符串）。 */
export function buildBinancePayCreateOrderBody(input: BinancePayCreateOrderInput): string {
  const body = {
    env: { terminalType: input.terminalType ?? 'WEB' },
    merchantTradeNo: input.merchantTradeNo,
    orderAmount: Number(input.amount),
    currency: input.currency,
    goods: {
      goodsType: input.goodsType ?? '01',
      goodsCategory: input.goodsCategory ?? 'D000',
      referenceGoodsId: input.referenceGoodsId ?? input.merchantTradeNo,
      goodsName: input.goodsName,
      goodsDetail: input.goodsDetail,
    },
  }
  return JSON.stringify(body)
}

/** 构造币安支付查单请求体（JSON 字符串）。 */
export function buildBinancePayQueryOrderBody(input: {
  merchantTradeNo?: string
  prepayId?: string
}): string {
  const body: Record<string, string> = {}
  if (input.merchantTradeNo) body.merchantTradeNo = input.merchantTradeNo
  if (input.prepayId) body.prepayId = input.prepayId
  return JSON.stringify(body)
}

/** 币安支付下单响应（仅保留平台需要的字段，status=SUCCESS 且 code=000000 才算成功）。 */
export interface BinancePayCreateOrderResponse {
  status?: string
  code?: string
  errorMessage?: string
  data?: {
    prepayId?: string
    terminalType?: string
    expireTime?: number
    checkoutURL?: string
    deeplink?: string
  }
}

/** 判断币安支付下单响应是否成功并取出支付跳转所需字段。 */
export function parseBinancePayCreateOrderResponse(raw: unknown): {
  ok: boolean
  prepayId: string | null
  checkoutUrl: string | null
  errorMessage: string | null
} {
  const res = (raw ?? {}) as BinancePayCreateOrderResponse
  const ok = res.status === 'SUCCESS' && res.code === '000000'
  return {
    ok,
    prepayId: ok && res.data?.prepayId ? res.data.prepayId : null,
    checkoutUrl: ok && res.data?.checkoutURL ? res.data.checkoutURL : null,
    errorMessage: ok ? null : (res.errorMessage ?? res.code ?? '币安支付返回异常'),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
