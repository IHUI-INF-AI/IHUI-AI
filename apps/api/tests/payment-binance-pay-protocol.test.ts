// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  BINANCE_PAY_ORDER_PATH,
  BINANCE_PAY_QUERY_ORDER_PATH,
  buildBinancePayCreateOrderBody,
  buildBinancePayHeaders,
  buildBinancePayQueryOrderBody,
  createBinancePayNonce,
  parseBinancePayCreateOrderResponse,
  signBinancePayRequest,
} from '../src/services/payment-binance-pay-protocol.js'

describe('币安支付协议签名（HMAC-SHA512 大写十六进制）', () => {
  it('签名基于 timestamp+换行+nonce+换行+body+换行，结果为大写 128 位十六进制', () => {
    const input = {
      timestamp: '1700000000000',
      nonce: 'abc123',
      body: '{"merchantTradeNo":"A1"}',
      apiSecret: 'test-secret',
    }
    const expected = createHmac('sha512', input.apiSecret)
      .update(`${input.timestamp}\n${input.nonce}\n${input.body}\n`, 'utf8')
      .digest('hex')
      .toUpperCase()
    const signature = signBinancePayRequest(input)
    expect(signature).toBe(expected)
    expect(signature).toMatch(/^[0-9A-F]{128}$/)
  })

  it('请求头齐全且签名与 body 绑定（换 body 签名必变）', () => {
    const base = {
      body: '{"a":1}',
      certificateSn: 'CERT-SN',
      apiSecret: 'secret',
      timestamp: '1700000000000',
      nonce: 'N1',
    }
    const headers = buildBinancePayHeaders(base)
    expect(headers).toMatchObject({
      'Content-Type': 'application/json',
      'BinancePay-Timestamp': '1700000000000',
      'BinancePay-Nonce': 'N1',
      'BinancePay-Certificate-SN': 'CERT-SN',
    })
    expect(headers['BinancePay-Signature']).toHaveLength(128)
    const other = buildBinancePayHeaders({ ...base, body: '{"a":2}' })
    expect(other['BinancePay-Signature']).not.toBe(headers['BinancePay-Signature'])
  })

  it('自动生成随机串：默认 32 位、仅字母数字、两次不同', () => {
    const a = createBinancePayNonce()
    const b = createBinancePayNonce()
    expect(a).toHaveLength(32)
    expect(a).toMatch(/^[A-Za-z0-9]+$/)
    expect(a).not.toBe(b)
    expect(createBinancePayNonce(16)).toHaveLength(16)
  })
})

describe('币安支付请求体构造与响应解析', () => {
  it('下单请求体含 env/merchantTradeNo/orderAmount/currency/goods，默认值可覆盖', () => {
    const body = JSON.parse(
      buildBinancePayCreateOrderBody({
        merchantTradeNo: 'USDT-001',
        amount: '12.34',
        currency: 'USDT',
        goodsName: '智汇AI 真钱账户充值',
        goodsDetail: '真钱账户本金充值',
      }),
    )
    expect(body).toMatchObject({
      env: { terminalType: 'WEB' },
      merchantTradeNo: 'USDT-001',
      orderAmount: 12.34,
      currency: 'USDT',
      goods: {
        goodsType: '01',
        goodsCategory: 'D000',
        referenceGoodsId: 'USDT-001',
        goodsName: '智汇AI 真钱账户充值',
        goodsDetail: '真钱账户本金充值',
      },
    })
    const app = JSON.parse(
      buildBinancePayCreateOrderBody({
        merchantTradeNo: 'USDT-002',
        amount: '1',
        currency: 'USDC',
        goodsName: 'g',
        goodsDetail: 'd',
        terminalType: 'APP',
      }),
    )
    expect(app.env.terminalType).toBe('APP')
  })

  it('查单请求体只带传入的商户单号/预支付号', () => {
    expect(JSON.parse(buildBinancePayQueryOrderBody({ merchantTradeNo: 'A1' }))).toEqual({
      merchantTradeNo: 'A1',
    })
    expect(JSON.parse(buildBinancePayQueryOrderBody({ prepayId: 'P1' }))).toEqual({
      prepayId: 'P1',
    })
  })

  it('下单响应解析：status=SUCCESS 且 code=000000 才算成功，失败带错误消息', () => {
    expect(
      parseBinancePayCreateOrderResponse({
        status: 'SUCCESS',
        code: '000000',
        data: { prepayId: 'P1', checkoutURL: 'https://pay.example/x' },
      }),
    ).toEqual({ ok: true, prepayId: 'P1', checkoutUrl: 'https://pay.example/x', errorMessage: null })
    expect(
      parseBinancePayCreateOrderResponse({
        status: 'FAIL',
        code: '400002',
        errorMessage: 'Signature is not valid',
      }),
    ).toEqual({ ok: false, prepayId: null, checkoutUrl: null, errorMessage: 'Signature is not valid' })
    expect(parseBinancePayCreateOrderResponse(null)).toMatchObject({ ok: false })
  })

  it('协议路径常量与官方文档一致', () => {
    expect(BINANCE_PAY_ORDER_PATH).toBe('/binancepay/openapi/v2/order')
    expect(BINANCE_PAY_QUERY_ORDER_PATH).toBe('/binancepay/openapi/v2/order/query')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
