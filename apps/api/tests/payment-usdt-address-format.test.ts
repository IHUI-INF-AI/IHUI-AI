// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'a'.repeat(64)
  process.env.REDIS_URL ??= 'redis://localhost:6379'
})

// ---------- db mock:createUsdtPayment 只在「校验失败抛错」与「插入订单」两处碰 db ----------
const { mockInsertValues, mockConfigRows } = vi.hoisted(() => ({
  mockInsertValues: vi.fn().mockResolvedValue(undefined),
  mockConfigRows: [] as Array<{ key: string; value: string }>,
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    insert: () => ({ values: mockInsertValues }),
  },
  dbRead: {
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(mockConfigRows),
      }),
    }),
  },
}))

vi.mock('../src/config/index.js', () => ({
  config: {
    USDT_CONFIRM_TRC20_MIN: 1,
    USDT_CONFIRM_ERC20_MIN: 1,
  },
}))

const {
  isTronAddress,
  assertUsdtAddressFormat,
  createUsdtPayment,
  verifyUsdtOnChain,
  isUsdtTxHashFormat,
} = await import('../src/services/payment-usdt-service.js')

/** 已上线的真实 TRC20 收款地址(前端 sponsor 页在用)—— 必须通过校验 */
const REAL_TRON = 'TMtTpPEMduWurHLi6Fe8XjfcP5Y5AMMnbG'
/** ERC20 形态样本:0x + 40 hex ——绝不能被 TRC20 正则误伤 */
const ERC20_SAMPLE = '0xdAC17F958D2ee523a2206206994597C13D831ec7'

const origTron = process.env.USDT_TRC20_ADDRESS
const origErc = process.env.USDT_ERC20_ADDRESS
const origPoly = process.env.USDC_POLYGON_ADDRESS
const origXlUsdt = process.env.USDT_XLAYER_ADDRESS
const origXlUsdc = process.env.USDC_XLAYER_ADDRESS

afterEach(() => {
  if (origTron === undefined) delete process.env.USDT_TRC20_ADDRESS
  else process.env.USDT_TRC20_ADDRESS = origTron
  if (origErc === undefined) delete process.env.USDT_ERC20_ADDRESS
  else process.env.USDT_ERC20_ADDRESS = origErc
  if (origPoly === undefined) delete process.env.USDC_POLYGON_ADDRESS
  else process.env.USDC_POLYGON_ADDRESS = origPoly
  if (origXlUsdt === undefined) delete process.env.USDT_XLAYER_ADDRESS
  else process.env.USDT_XLAYER_ADDRESS = origXlUsdt
  if (origXlUsdc === undefined) delete process.env.USDC_XLAYER_ADDRESS
  else process.env.USDC_XLAYER_ADDRESS = origXlUsdc
  vi.clearAllMocks()
})

/** 捕获抛出的错误(含 statusCode 自定义属性) */
function catchErr(fn: () => unknown): Error & { statusCode?: number } {
  try {
    fn()
  } catch (e) {
    return e as Error & { statusCode?: number }
  }
  throw new Error('expected to throw, but did not')
}

describe('用户提交交易哈希形态校验(isUsdtTxHashFormat)', () => {
  const hex64 = 'a'.repeat(64)
  it('TRC20 只接受 64 位十六进制(无 0x)', () => {
    expect(isUsdtTxHashFormat('TRC20', hex64)).toBe(true)
    expect(isUsdtTxHashFormat('TRC20', '0x' + hex64)).toBe(false)
    expect(isUsdtTxHashFormat('TRC20', 'a'.repeat(63))).toBe(false)
  })

  it('EVM 网络只接受 0x + 64 位十六进制', () => {
    for (const network of [
      'ERC20',
      'ERC20_USDC',
      'POLYGON_USDC',
      'XLAYER_USDT',
      'XLAYER_USDC',
      'BSC_USDT',
      'BSC_USDC',
    ]) {
      expect(isUsdtTxHashFormat(network, '0x' + hex64), network).toBe(true)
      expect(isUsdtTxHashFormat(network, hex64), network).toBe(false)
      expect(isUsdtTxHashFormat(network, '0x1234'), network).toBe(false)
    }
  })
})

describe('TRC20 充值地址格式校验(isTronAddress)', () => {
  it('正例:已上线的真实波场地址必须通过', () => {
    expect(REAL_TRON.length).toBe(34)
    expect(isTronAddress(REAL_TRON)).toBe(true)
  })

  it('反例:长度不对(32/ 35 字符)', () => {
    expect(isTronAddress('T' + 'a'.repeat(31))).toBe(false) // 32
    expect(isTronAddress('T' + 'a'.repeat(34))).toBe(false) // 35
  })

  it('反例:非 T 开头', () => {
    expect(isTronAddress('M' + 'a'.repeat(33))).toBe(false)
    expect(isTronAddress('t' + 'a'.repeat(33))).toBe(false)
  })

  it('反例:含 Base58 排除字符 0 / O / I / l', () => {
    expect(isTronAddress('T0' + 'a'.repeat(32))).toBe(false)
    expect(isTronAddress('TO' + 'a'.repeat(32))).toBe(false)
    expect(isTronAddress('TI' + 'a'.repeat(32))).toBe(false)
    expect(isTronAddress('Tl' + 'a'.repeat(32))).toBe(false)
  })

  it('反例:空串 / 纯空白 / 复制带上的换行', () => {
    expect(isTronAddress('')).toBe(false)
    expect(isTronAddress('   ')).toBe(false)
    expect(isTronAddress(`\n${REAL_TRON}\n`)).toBe(false)
  })

  it('反例:ERC20 地址不通过 TRC20 正则(证明两条链路规则确实不同)', () => {
    expect(isTronAddress(ERC20_SAMPLE)).toBe(false)
  })
})

describe('assertUsdtAddressFormat — 400 语义与ERC20 放行', () => {
  it('TRC20 + 合法地址 ⇒ 不抛', () => {
    expect(() => assertUsdtAddressFormat('TRC20', REAL_TRON)).not.toThrow()
    expect(() => assertUsdtAddressFormat('trc20', REAL_TRON)).not.toThrow() // 大小写不敏感
  })

  it('TRC20 + 非法地址 ⇒ 抛 400 且不回显地址原文', () => {
    const bad = 'T0' + 'a'.repeat(32)
    const err = catchErr(() => assertUsdtAddressFormat('TRC20', bad))
    expect(err.statusCode).toBe(400)
    expect(err.message).not.toContain(bad)
    expect(err.message).not.toContain('T0aaaaaaaa')
  })

  it('ERC20 走自己的正则:真地址放行,非法值按 400 拒(不再"不归它管")', () => {
    // 2026-10-20 G-317-②(1d733b0fc4)给 ERC20 补了 0x+40hex 校验,本用例原前提
    // 「非 TRC20 不归它管」随之失效;姊妹用例 src/services/__tests__/usdt-address-format.test.ts:52
    // 同笔已改判,这一枚是漏改的那一份。原意仍保住:真 ERC20 地址不得被 TRC20 正则误拒。
    expect(() => assertUsdtAddressFormat('ERC20', ERC20_SAMPLE)).not.toThrow()
    const err = catchErr(() => assertUsdtAddressFormat('ERC20', 'not-an-address'))
    expect(err.statusCode).toBe(400)
    // 拒因必须点 ERC20 自己的规则,不是拿 TRC20 的正则去拒它
    expect(err.message).toContain('ERC20')
    expect(err.message).not.toContain('波场')
  })

  it('POLYGON_USDC 复用 EVM 地址正则:合法放行,非法 400 并指向 USDC_POLYGON_ADDRESS', () => {
    const sample = '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'
    expect(() => assertUsdtAddressFormat('POLYGON_USDC', sample)).not.toThrow()
    expect(() => assertUsdtAddressFormat('polygon_usdc', sample)).not.toThrow()
    const err = catchErr(() => assertUsdtAddressFormat('POLYGON_USDC', 'T' + 'a'.repeat(33)))
    expect(err.statusCode).toBe(400)
    expect(err.message).toContain('USDC_POLYGON_ADDRESS')
    expect(err.message).not.toContain('USDT_ERC20_ADDRESS')
  })

  it('XLAYER_USDT / XLAYER_USDC 复用 EVM 地址正则并各自指向自己的环境变量', () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    expect(() => assertUsdtAddressFormat('XLAYER_USDT', sample)).not.toThrow()
    expect(() => assertUsdtAddressFormat('XLAYER_USDC', sample)).not.toThrow()
    const err1 = catchErr(() => assertUsdtAddressFormat('XLAYER_USDT', '0x123'))
    expect(err1.statusCode).toBe(400)
    expect(err1.message).toContain('USDT_XLAYER_ADDRESS')
    const err2 = catchErr(() => assertUsdtAddressFormat('XLAYER_USDC', 'bad'))
    expect(err2.message).toContain('USDC_XLAYER_ADDRESS')
  })
})

describe('createUsdtPayment — 「未配置」500与「格式非法」400 是两条路径', () => {
  beforeEach(() => {
    mockConfigRows.length = 0
  })

  it('TRC20 未配置 env ⇒ 500,且不写库', async () => {
    delete process.env.USDT_TRC20_ADDRESS
    const err = await createUsdtPayment('u1', 1000, 'TRC20').catch(
      (e) =>
        e as Error & {
          statusCode?: number
        },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(500)
    expect(err.message).toContain('未配置')
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it('TRC20 配了但形态非法 ⇒ 400(区别于 500),不写库', async () => {
    process.env.USDT_TRC20_ADDRESS = 'T0' + 'a'.repeat(32)
    const err = await createUsdtPayment('u1', 1000, 'TRC20').catch(
      (e) =>
        e as Error & {
          statusCode?: number
        },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(400)
    expect(err.message).not.toContain('T0aaaaaaaa')
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it('TRC20 配了合法地址 ⇒ 放行并落库该地址', async () => {
    process.env.USDT_TRC20_ADDRESS = REAL_TRON
    const r = await createUsdtPayment('u1', 1000, 'TRC20')
    expect(r.address).toBe(REAL_TRON)
    expect(r.network).toBe('TRC20')
    expect(mockInsertValues).toHaveBeenCalledTimes(1)
    expect(mockInsertValues.mock.calls[0]![0]).toMatchObject({
      address: REAL_TRON,
      network: 'TRC20',
      status: 'pending',
    })
  })

  it('ERC20 走同一创建路径但不被 TRC20 校验误拒', async () => {
    delete process.env.USDT_TRC20_ADDRESS
    process.env.USDT_ERC20_ADDRESS = ERC20_SAMPLE
    const r = await createUsdtPayment('u1', 1000, 'ERC20')
    expect(r.address).toBe(ERC20_SAMPLE)
    expect(r.network).toBe('ERC20')
    expect(mockInsertValues).toHaveBeenCalledTimes(1)
  })

  it('ERC20 未配置 ⇒ 仍是 500(两条网络路径对称)', async () => {
    delete process.env.USDT_ERC20_ADDRESS
    const err = await createUsdtPayment('u1', 1000, 'ERC20').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(err).toBeInstanceOf(Error)
    expect((err as { statusCode?: number }).statusCode).toBe(500)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it('后台把某网络移出 supported_networks ⇒ 下单侧同样 400,不只靠前端藏按钮', async () => {
    process.env.USDT_TRC20_ADDRESS = REAL_TRON
    mockConfigRows.push({ key: 'usdt_payment.supported_networks', value: 'ERC20' })
    const err = await createUsdtPayment('u1', 1000, 'TRC20').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(400)
    expect(err.message).toContain('暂未开放')
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it('POLYGON_USDC 未配置 ⇒ 500;配置合法 ⇒ 放行并落库该网络', async () => {
    const sample = '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'
    delete process.env.USDC_POLYGON_ADDRESS
    const err = await createUsdtPayment('u1', 1000, 'POLYGON_USDC').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(500)
    expect(err.message).toContain('USDC_POLYGON_ADDRESS')
    expect(mockInsertValues).not.toHaveBeenCalled()

    process.env.USDC_POLYGON_ADDRESS = sample
    const r = await createUsdtPayment('u1', 1000, 'POLYGON_USDC')
    expect(r.address).toBe(sample)
    expect(r.network).toBe('POLYGON_USDC')
    expect(mockInsertValues).toHaveBeenCalledTimes(1)
    expect(mockInsertValues.mock.calls[0]![0]).toMatchObject({
      address: sample,
      network: 'POLYGON_USDC',
      status: 'pending',
    })
  })

  it('XLAYER_USDT 未配置 ⇒ 500 指向 USDT_XLAYER_ADDRESS;配置合法 ⇒ 放行落库', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDT_XLAYER_ADDRESS
    const err = await createUsdtPayment('u1', 1000, 'XLAYER_USDT').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(500)
    expect(err.message).toContain('USDT_XLAYER_ADDRESS')
    expect(mockInsertValues).not.toHaveBeenCalled()

    process.env.USDT_XLAYER_ADDRESS = sample
    delete process.env.USDC_XLAYER_ADDRESS
    const r = await createUsdtPayment('u1', 1000, 'XLAYER_USDT')
    expect(r.address).toBe(sample)
    expect(r.network).toBe('XLAYER_USDT')
    expect(mockInsertValues).toHaveBeenCalledTimes(1)
  })

  it('XLAYER_USDC 未配置 ⇒ 500 指向 USDC_XLAYER_ADDRESS', async () => {
    delete process.env.USDC_XLAYER_ADDRESS
    const err = await createUsdtPayment('u1', 1000, 'XLAYER_USDC').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(500)
    expect(err.message).toContain('USDC_XLAYER_ADDRESS')
  })

  it('BSC_USDT / BSC_USDC 未配置 ⇒ 500 指向各自 env;配置合法 ⇒ 放行落库', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDT_BSC_ADDRESS
    delete process.env.USDC_BSC_ADDRESS
    const errUsdt = await createUsdtPayment('u1', 1000, 'BSC_USDT').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(errUsdt).toBeInstanceOf(Error)
    if (!(errUsdt instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((errUsdt as { statusCode?: number }).statusCode).toBe(500)
    expect(errUsdt.message).toContain('USDT_BSC_ADDRESS')
    const errUsdc = await createUsdtPayment('u1', 1000, 'BSC_USDC').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(errUsdc).toBeInstanceOf(Error)
    if (!(errUsdc instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((errUsdc as { statusCode?: number }).statusCode).toBe(500)
    expect(errUsdc.message).toContain('USDC_BSC_ADDRESS')
    expect(mockInsertValues).not.toHaveBeenCalled()

    process.env.USDT_BSC_ADDRESS = sample
    process.env.USDC_BSC_ADDRESS = sample
    const r = await createUsdtPayment('u1', 1000, 'BSC_USDT')
    expect(r.address).toBe(sample)
    expect(r.network).toBe('BSC_USDT')
    expect(mockInsertValues).toHaveBeenCalledTimes(1)
    delete process.env.USDT_BSC_ADDRESS
    delete process.env.USDC_BSC_ADDRESS
  })

  it('ERC20_USDC 未配置 ⇒ 500 指向 USDC_ERC20_ADDRESS;配置合法 ⇒ 放行落库', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDC_ERC20_ADDRESS
    const err = await createUsdtPayment('u1', 1000, 'ERC20_USDC').catch(
      (e) => e as Error & { statusCode?: number },
    )
    expect(err).toBeInstanceOf(Error)
    if (!(err instanceof Error)) throw new Error('createUsdtPayment 未按预期抛错')
    expect((err as { statusCode?: number }).statusCode).toBe(500)
    expect(err.message).toContain('USDC_ERC20_ADDRESS')

    process.env.USDC_ERC20_ADDRESS = sample
    const r = await createUsdtPayment('u1', 1000, 'ERC20_USDC')
    expect(r.address).toBe(sample)
    expect(r.network).toBe('ERC20_USDC')
    expect(mockInsertValues).toHaveBeenCalledTimes(1)
    delete process.env.USDC_ERC20_ADDRESS
  })
})

describe('取证侧第二调用点 — verifyErc20OnChain 与 verifyTrc20OnChain 同配方 fail-closed', () => {
  // 取证侧的 address 来自 usdt_payments.address(订单行),不是 env:创建侧校验
  // 覆盖不到校验上线前已落库的存量脏行。这里钉住「脏行在取证处被拒、
  // 畸形值不拼进链上查询、拒因不回显原文、合法值不误拦」四条。
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ERC20 脏地址(截断 hex)⇒ verified=false,不发链上查询,不回显原文', async () => {
    const bad = '0x' + 'a'.repeat(39)
    const r = await verifyUsdtOnChain('ERC20', 'tx-erc-1', 1, bad)
    expect(r.verified).toBe(false)
    expect(r.reason).toContain('格式非法')
    expect(r.reason).toContain('ERC20')
    expect(r.reason).not.toContain(bad)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('ERC20 行贴了波场地址(跨链错贴)⇒ 同样拒,不拼进 Etherscan URL', async () => {
    const r = await verifyUsdtOnChain('ERC20', 'tx-erc-2', 1, REAL_TRON)
    expect(r.verified).toBe(false)
    expect(r.reason).toContain('格式非法')
    expect(r.reason).toContain('ERC20')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('ERC20 合法地址 ⇒ 守卫放行到取证查询(URL 带该地址,业务未命中≠格式拦截)', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ status: '1', result: [] }) })
    const r = await verifyUsdtOnChain('ERC20', 'tx-erc-3', 1, ERC20_SAMPLE)
    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(String(mockFetch.mock.calls[0]![0])).toContain(ERC20_SAMPLE)
    expect(r.verified).toBe(false)
    expect(r.reason).toContain('未在平台地址转入记录中找到')
    expect(r.reason).not.toContain('格式非法')
  })

  it('TRC20 取证侧同配方回归:脏地址⇒拒且不查 TronGrid', async () => {
    const bad = 'T0' + 'a'.repeat(32)
    const r = await verifyUsdtOnChain('TRC20', 'tx-tron-1', 1, bad)
    expect(r.verified).toBe(false)
    expect(r.reason).toContain('格式非法')
    expect(r.reason).not.toContain(bad)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('BSC_USDC 按 18 位小数解析链上金额并通过取证(防 6 位精度误判金额不一致)', async () => {
    const to = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    const amountRaw = (BigInt(1234) * 10n ** 16n).toString(16).padStart(64, '0')
    const toTopic = '0x' + '0'.repeat(24) + to.slice(2).toLowerCase()
    const fromTopic = '0x' + '0'.repeat(24) + '1'.repeat(40)
    mockFetch.mockImplementation(async (_url: string, init?: { body?: string }) => {
      const req = JSON.parse(init?.body ?? '{}') as { method?: string }
      if (req.method === 'eth_getTransactionReceipt') {
        return {
          ok: true,
          json: async () => ({
            result: {
              status: '0x1',
              blockNumber: '0x100',
              logs: [
                {
                  address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
                  topics: [
                    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
                    fromTopic,
                    toTopic,
                  ],
                  data: '0x' + amountRaw,
                },
              ],
            },
          }),
        }
      }
      if (req.method === 'eth_blockNumber') {
        return { ok: true, json: async () => ({ result: '0x200' }) }
      }
      return { ok: true, json: async () => ({ result: null }) }
    })
    process.env.BSC_RPC_URL = 'https://bsc-rpc.example'
    try {
      const r = await verifyUsdtOnChain('BSC_USDC', '0xbsctx', 12.34, to)
      expect(r.verified).toBe(true)
      expect(r.amountOnChain).toBeCloseTo(12.34, 6)
      expect(r.confirmations).toBe(257)
    } finally {
      delete process.env.BSC_RPC_URL
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
