/**
 * ERC20 公共 JSON-RPC 节点回归锁(2026-12-19)。
 * 未配置 Etherscan 密钥时,通过免费的 ERC20_RPC_URL 完成:
 * 1) eth_getLogs 到账检测(分片扫描、精确金额、跳过下单前旧交易、跳过已占用 txHash);
 * 2) eth_getTransactionReceipt 链上取证(金额/收款地址/确认数);
 * 3) 主节点失败自动切换备选节点。
 * 全程 mock fetch 与数据库,不连真实节点。
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'a'.repeat(64)
  process.env.REDIS_URL ??= 'redis://localhost:6379'
})

const ERC_ADDR = '0x1111111111111111111111111111111111111111'
const USDT_CONTRACT = '0xdAC17F958D2ee523a2206206994597C13D831ec7'
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const TX_HASH = '0x' + 'a'.repeat(64)
const OLD_TX_HASH = '0x' + 'b'.repeat(64)
const AMOUNT = 10.00025

const h = vi.hoisted(() => {
  const selectQueue: unknown[] = []
  const selectChain = (value: unknown) => {
    const p: any = Promise.resolve(value)
    p.from = vi.fn(() => p)
    p.where = vi.fn(() => p)
    p.limit = vi.fn(() => p)
    p.orderBy = vi.fn(() => p)
    p.offset = vi.fn(() => p)
    return p
  }
  const dbReadSelect = vi.fn(() => selectChain(selectQueue.length > 0 ? selectQueue.shift() : []))
  return { selectQueue, dbReadSelect }
})

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    insert: () => ({ values: vi.fn().mockResolvedValue(undefined) }),
    update: () => ({ set: () => ({ where: () => Promise.resolve(undefined) }) }),
  },
  dbRead: { select: h.dbReadSelect },
}))

vi.mock('../src/config/index.js', () => ({
  config: { USDT_CONFIRM_TRC20_MIN: 1, USDT_CONFIRM_ERC20_MIN: 1 },
}))

const { checkUsdtPaymentStatus, verifyUsdtOnChain, isErc20ChainQueryConfigured } =
  await import('../src/services/payment-usdt-service.js')

const mockFetch = vi.fn()
const RPC_URL = 'https://ethereum-rpc.publicnode.com'
const RPC_BACKUP = 'https://cloudflare-eth.com'

function jsonResponse(body: unknown) {
  return { ok: true, json: async () => body }
}

function paddedAddrTopic(address: string) {
  return `0x${address.slice(2).toLowerCase().padStart(64, '0')}`
}

function amountHex(amount: number) {
  return `0x${BigInt(Math.round(amount * 1e6))
    .toString(16)
    .padStart(64, '0')}`
}

function transferLog(txHash: string, amount: number, blockNumber: number, to = ERC_ADDR) {
  return {
    address: USDT_CONTRACT,
    topics: [
      TRANSFER_TOPIC,
      paddedAddrTopic('0x2222222222222222222222222222222222222222'),
      paddedAddrTopic(to),
    ],
    data: amountHex(amount),
    transactionHash: txHash,
    blockNumber: `0x${blockNumber.toString(16)}`,
  }
}

function rpcResult(method: string): unknown {
  if (method === 'eth_blockNumber') return { result: '0x6a' }
  if (method === 'eth_getTransactionReceipt') {
    return {
      result: {
        status: '0x1',
        blockNumber: '0x64',
        logs: [transferLog(TX_HASH, AMOUNT, 100)],
      },
    }
  }
  return { result: null }
}

beforeEach(() => {
  h.selectQueue.length = 0
  vi.clearAllMocks()
  process.env.ERC20_RPC_URL = RPC_URL
  delete process.env.ETHERSCAN_API_KEY
  vi.stubGlobal('fetch', mockFetch)
  mockFetch.mockImplementation(async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { method?: string }
    return jsonResponse(rpcResult(body.method ?? ''))
  })
})

afterEach(() => {
  delete process.env.ERC20_RPC_URL
  vi.unstubAllGlobals()
})

describe('ERC20 公共 JSON-RPC 链上取证', () => {
  it('配了 ERC20_RPC_URL 即视为链上确认可用', () => {
    expect(isErc20ChainQueryConfigured()).toBe(true)
    delete process.env.ERC20_RPC_URL
    expect(isErc20ChainQueryConfigured()).toBe(false)
  })

  it('回执中 USDT 转入金额与收款地址一致 ⇒ 取证通过并算出确认数', async () => {
    const r = await verifyUsdtOnChain('ERC20', TX_HASH, AMOUNT, ERC_ADDR)

    expect(r.verified).toBe(true)
    expect(r.amountOnChain).toBeCloseTo(AMOUNT, 6)
    expect(r.to?.toLowerCase()).toBe(ERC_ADDR)
    expect(r.confirmations).toBe(7)
    const methods = mockFetch.mock.calls.map((call) => {
      const body = JSON.parse(String((call[1] as RequestInit).body)) as { method: string }
      return body.method
    })
    expect(methods).toEqual(['eth_getTransactionReceipt', 'eth_blockNumber'])
  })

  it('交易回滚(status=0x0)⇒ 拒绝入账', async () => {
    mockFetch.mockImplementation(async () =>
      jsonResponse({ result: { status: '0x0', blockNumber: '0x64', logs: [] } }),
    )
    const r = await verifyUsdtOnChain('ERC20', TX_HASH, AMOUNT, ERC_ADDR)
    expect(r.verified).toBe(false)
    expect(r.reason).toContain('已回滚')
  })

  it('回执中没有转入平台的 USDT 日志 ⇒ 未找到,不算接口故障', async () => {
    mockFetch.mockImplementation(async () =>
      jsonResponse({ result: { status: '0x1', blockNumber: '0x64', logs: [] } }),
    )
    const r = await verifyUsdtOnChain('ERC20', TX_HASH, AMOUNT, ERC_ADDR)
    expect(r.verified).toBe(false)
    expect(r.reason).toContain('未在平台地址转入记录中找到该交易')
    expect(r.reason).not.toContain('链上取证失败')
  })

  it('主节点 HTTP 失败自动切到备选节点', async () => {
    process.env.ERC20_RPC_URL = `${RPC_URL},${RPC_BACKUP}`
    mockFetch.mockImplementation(async (url: unknown, init?: RequestInit) => {
      if (String(url) === RPC_URL) return { ok: false, status: 503, json: async () => ({}) }
      const body = JSON.parse(String(init?.body ?? '{}')) as { method?: string }
      return jsonResponse(rpcResult(body.method ?? ''))
    })
    const r = await verifyUsdtOnChain('ERC20', TX_HASH, AMOUNT, ERC_ADDR)
    expect(r.verified).toBe(true)
  })
})

describe('ERC20 公共 JSON-RPC 到账检测', () => {
  function pendingOrder(sinceMs: number) {
    return {
      orderId: 'USDT-RPC-1',
      userId: 'user-1',
      address: ERC_ADDR,
      network: 'ERC20',
      amount: AMOUNT.toFixed(8),
      amountPaid: '0',
      txHash: null,
      status: 'pending',
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      createdAt: new Date(sinceMs),
      confirmedAt: null,
    }
  }

  it('命中下单后的精确金额转入,并跳过同一分片里下单前的旧交易', async () => {
    const since = Date.now() - 60_000
    const order = pendingOrder(since)
    h.selectQueue.push([order]) // 读订单
    h.selectQueue.push([]) // 未绑定的 txHash 集合

    mockFetch.mockImplementation(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        method?: string
        params?: unknown[]
      }
      if (body.method === 'eth_blockNumber') return jsonResponse({ result: '0x3e8' }) // 1000
      if (body.method === 'eth_getLogs') {
        return jsonResponse({
          result: [
            // 新交易(区块 900)
            transferLog(TX_HASH, AMOUNT, 900),
            // 下单前的旧交易(区块 50),金额恰好相同也必须排除
            transferLog(OLD_TX_HASH, AMOUNT, 50),
          ],
        })
      }
      if (body.method === 'eth_getBlockByNumber') {
        const bn = Number.parseInt(String(body.params?.[0]), 16)
        // 区块 1 远早于下单时间 ⇒ 扫描覆盖完成;区块 50 早于下单;区块 900 晚于下单
        if (bn === 1) return jsonResponse({ result: { timestamp: '0x1' } })
        if (bn === 50)
          return jsonResponse({
            result: { timestamp: `0x${Math.floor((since - 600_000) / 1000).toString(16)}` },
          })
        return jsonResponse({
          result: { timestamp: `0x${Math.floor((since + 30_000) / 1000).toString(16)}` },
        })
      }
      return jsonResponse({ result: null })
    })

    const r = await checkUsdtPaymentStatus(order.orderId)
    expect(r.detected).toBe(true)
    expect(r.txHash).toBe(TX_HASH)
  })

  it('链上无匹配金额 ⇒ 业务 pending,不带链上查询故障', async () => {
    const order = pendingOrder(Date.now() - 60_000)
    h.selectQueue.push([order])
    h.selectQueue.push([])
    mockFetch.mockImplementation(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { method?: string }
      if (body.method === 'eth_blockNumber') return jsonResponse({ result: '0x3e8' })
      if (body.method === 'eth_getLogs') return jsonResponse({ result: [] })
      if (body.method === 'eth_getBlockByNumber')
        return jsonResponse({ result: { timestamp: '0x1' } })
      return jsonResponse({ result: null })
    })

    const r = await checkUsdtPaymentStatus(order.orderId)
    expect(r.detected).toBe(false)
    expect(r.error).toBeUndefined()
  })
})
