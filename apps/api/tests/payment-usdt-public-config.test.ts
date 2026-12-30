// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * G-944 USDT_TRC20_ADDRESS 空值 fail-closed —— 公开可用性端点两臂钉桩。
 *
 * 判的是什么:GET /api/payment/usdt/public-config 的 available 判定与
 * createUsdtPayment 的拒单口径一致 —— env 未配置 ⇒ available=false(前端据此
 * 隐藏该收款方式);配了但形态非法 ⇒ 同样 false;合法值 ⇒ true。
 * 且响应只回布尔,不回显地址原文(与「坏值不回显」同一取向)。
 */
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  vi,
} from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'a'.repeat(64)
  process.env.REDIS_URL ??= 'redis://localhost:6379'
})

// db mock:public-config 只经 getUsdtPaymentConfig 读 system_configs(空行 ⇒ rate/networks 走默认)
const { mockConfigRows } = vi.hoisted(() => ({
  mockConfigRows: [] as Array<{ key: string; value: string }>,
}))
vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { insert: () => ({ values: vi.fn().mockResolvedValue(undefined) }) },
  dbRead: {
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(mockConfigRows),
      }),
    }),
  },
}))

vi.mock('../src/config/index.js', () => ({
  config: { USDT_CONFIRM_TRC20_MIN: 1, USDT_CONFIRM_ERC20_MIN: 1 },
}))

// 路由文件顶层 import 的鉴权插件:本端点无 preHandler,mock 掉避免牵进 auth 依赖树
vi.mock('../src/plugins/require-permission.js', () => ({
  requireAuth: vi.fn(),
  requireAdmin: vi.fn(),
}))

const paymentUsdtRoutes = (await import('../src/routes/payment-usdt.js')).default

const REAL_TRON = 'TMtTpPEMduWurHLi6Fe8XjfcP5Y5AMMnbG'
const ERC20_SAMPLE = '0xdAC17F958D2ee523a2206206994597C13D831ec7'

const origTron = process.env.USDT_TRC20_ADDRESS
const origErc = process.env.USDT_ERC20_ADDRESS
const origPoly = process.env.USDC_POLYGON_ADDRESS
const origErcUsdc = process.env.USDC_ERC20_ADDRESS
const origErcRpc = process.env.ERC20_RPC_URL
const origXlUsdt = process.env.USDT_XLAYER_ADDRESS
const origXlUsdc = process.env.USDC_XLAYER_ADDRESS
const origPolyRpc = process.env.POLYGON_RPC_URL
const origXlRpc = process.env.XLAYER_RPC_URL
const origBscUsdt = process.env.USDT_BSC_ADDRESS
const origBscUsdc = process.env.USDC_BSC_ADDRESS
const origBscRpc = process.env.BSC_RPC_URL
const origBaseUsdc = process.env.USDC_BASE_ADDRESS
const origBaseRpc = process.env.BASE_RPC_URL
const origArbUsdc = process.env.USDC_ARBITRUM_ADDRESS
const origArbRpc = process.env.ARBITRUM_RPC_URL
const origOpUsdc = process.env.USDC_OPTIMISM_ADDRESS
const origOpRpc = process.env.OPTIMISM_RPC_URL
const origAvaxUsdc = process.env.USDC_AVALANCHE_ADDRESS
const origAvaxRpc = process.env.AVALANCHE_RPC_URL

beforeEach(() => {
  mockConfigRows.length = 0
})

afterEach(() => {
  if (origTron === undefined) delete process.env.USDT_TRC20_ADDRESS
  else process.env.USDT_TRC20_ADDRESS = origTron
  if (origErc === undefined) delete process.env.USDT_ERC20_ADDRESS
  else process.env.USDT_ERC20_ADDRESS = origErc
  if (origPoly === undefined) delete process.env.USDC_POLYGON_ADDRESS
  else process.env.USDC_POLYGON_ADDRESS = origPoly
  if (origErcUsdc === undefined) delete process.env.USDC_ERC20_ADDRESS
  else process.env.USDC_ERC20_ADDRESS = origErcUsdc
  if (origErcRpc === undefined) delete process.env.ERC20_RPC_URL
  else process.env.ERC20_RPC_URL = origErcRpc
  if (origXlUsdt === undefined) delete process.env.USDT_XLAYER_ADDRESS
  else process.env.USDT_XLAYER_ADDRESS = origXlUsdt
  if (origXlUsdc === undefined) delete process.env.USDC_XLAYER_ADDRESS
  else process.env.USDC_XLAYER_ADDRESS = origXlUsdc
  if (origPolyRpc === undefined) delete process.env.POLYGON_RPC_URL
  else process.env.POLYGON_RPC_URL = origPolyRpc
  if (origXlRpc === undefined) delete process.env.XLAYER_RPC_URL
  else process.env.XLAYER_RPC_URL = origXlRpc
  if (origBscUsdt === undefined) delete process.env.USDT_BSC_ADDRESS
  else process.env.USDT_BSC_ADDRESS = origBscUsdt
  if (origBscUsdc === undefined) delete process.env.USDC_BSC_ADDRESS
  else process.env.USDC_BSC_ADDRESS = origBscUsdc
  if (origBscRpc === undefined) delete process.env.BSC_RPC_URL
  else process.env.BSC_RPC_URL = origBscRpc
  if (origBaseUsdc === undefined) delete process.env.USDC_BASE_ADDRESS
  else process.env.USDC_BASE_ADDRESS = origBaseUsdc
  if (origBaseRpc === undefined) delete process.env.BASE_RPC_URL
  else process.env.BASE_RPC_URL = origBaseRpc
  if (origArbUsdc === undefined) delete process.env.USDC_ARBITRUM_ADDRESS
  else process.env.USDC_ARBITRUM_ADDRESS = origArbUsdc
  if (origArbRpc === undefined) delete process.env.ARBITRUM_RPC_URL
  else process.env.ARBITRUM_RPC_URL = origArbRpc
  if (origOpUsdc === undefined) delete process.env.USDC_OPTIMISM_ADDRESS
  else process.env.USDC_OPTIMISM_ADDRESS = origOpUsdc
  if (origOpRpc === undefined) delete process.env.OPTIMISM_RPC_URL
  else process.env.OPTIMISM_RPC_URL = origOpRpc
  if (origAvaxUsdc === undefined) delete process.env.USDC_AVALANCHE_ADDRESS
  else process.env.USDC_AVALANCHE_ADDRESS = origAvaxUsdc
  if (origAvaxRpc === undefined) delete process.env.AVALANCHE_RPC_URL
  else process.env.AVALANCHE_RPC_URL = origAvaxRpc
})

let server: FastifyInstance
beforeAll(async () => {
  server = Fastify({ logger: false })
  server.register(paymentUsdtRoutes, { prefix: '/api' })
  await server.ready()
})
afterAll(async () => {
  await server.close()
})

async function getPublicConfig() {
  const res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-config' })
  expect(res.statusCode).toBe(200)
  return res.json() as {
    code: number
    data: {
      networks: Record<
        | 'TRC20'
        | 'ERC20'
        | 'ERC20_USDC'
        | 'POLYGON_USDC'
        | 'XLAYER_USDT'
        | 'XLAYER_USDC'
        | 'BSC_USDT'
        | 'BSC_USDC'
        | 'BASE_USDC'
        | 'ARBITRUM_USDC'
        | 'OPTIMISM_USDC'
        | 'AVALANCHE_USDC',
        { available: boolean }
      >
    }
  }
}

describe('GET /payment/usdt/public-config — 两臂钉桩(有值可用 / 空值拒)', () => {
  it('TRC20 空值 ⇒ available=false;ERC20 有合法值 ⇒ true(同族对照臂)', async () => {
    delete process.env.USDT_TRC20_ADDRESS
    process.env.USDT_ERC20_ADDRESS = ERC20_SAMPLE
    const body = await getPublicConfig()
    expect(body.code).toBe(0)
    expect(body.data.networks.TRC20.available).toBe(false)
    expect(body.data.networks.ERC20.available).toBe(true)
  })

  it('TRC20 有合法值 ⇒ available=true', async () => {
    process.env.USDT_TRC20_ADDRESS = REAL_TRON
    process.env.USDT_ERC20_ADDRESS = ERC20_SAMPLE
    const body = await getPublicConfig()
    expect(body.data.networks.TRC20.available).toBe(true)
    expect(body.data.networks.ERC20.available).toBe(true)
  })

  it('TRC20 配了但形态非法 ⇒ 同样 available=false(拒单口径一致)', async () => {
    process.env.USDT_TRC20_ADDRESS = 'T0' + 'a'.repeat(32)
    const body = await getPublicConfig()
    expect(body.data.networks.TRC20.available).toBe(false)
  })

  it('响应不回显地址原文(公开端点只回布尔)', async () => {
    process.env.USDT_TRC20_ADDRESS = REAL_TRON
    process.env.USDT_ERC20_ADDRESS = ERC20_SAMPLE
    const res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-config' })
    expect(res.body).not.toContain(REAL_TRON)
    expect(res.body).not.toContain(ERC20_SAMPLE)
    expect(res.body).not.toContain('TMtT')
    expect(res.body).not.toContain('0xdAC1')
  })

  it('端点公开可达(无鉴权 preHandler)', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-config' })
    expect(res.statusCode).toBe(200)
  })

  it('POLYGON_USDC:空值/非法 ⇒ false;合法 EVM 地址 ⇒ true(多币种扩展)', async () => {
    delete process.env.USDC_POLYGON_ADDRESS
    let body = await getPublicConfig()
    expect(body.data.networks.POLYGON_USDC.available).toBe(false)

    process.env.USDC_POLYGON_ADDRESS = 'not-an-address'
    body = await getPublicConfig()
    expect(body.data.networks.POLYGON_USDC.available).toBe(false)

    const polygonSample = '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'
    process.env.USDC_POLYGON_ADDRESS = polygonSample
    delete process.env.POLYGON_RPC_URL
    body = await getPublicConfig()
    expect(body.data.networks.POLYGON_USDC.available).toBe(false)
    process.env.POLYGON_RPC_URL = 'https://polygon-rpc.example'
    body = await getPublicConfig()
    expect(body.data.networks.POLYGON_USDC.available).toBe(true)
    const res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-config' })
    expect(res.body).not.toContain(polygonSample)
  })

  it('XLAYER_USDT / XLAYER_USDC:空值/非法 ⇒ false;合法 EVM 地址 ⇒ true', async () => {
    delete process.env.USDT_XLAYER_ADDRESS
    delete process.env.USDC_XLAYER_ADDRESS
    let body = await getPublicConfig()
    expect(body.data.networks.XLAYER_USDT.available).toBe(false)
    expect(body.data.networks.XLAYER_USDC.available).toBe(false)

    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    process.env.USDT_XLAYER_ADDRESS = sample
    process.env.USDC_XLAYER_ADDRESS = '0xbad'
    delete process.env.XLAYER_RPC_URL
    body = await getPublicConfig()
    expect(body.data.networks.XLAYER_USDT.available).toBe(false)

    process.env.XLAYER_RPC_URL = 'https://rpc.xlayer.tech'
    body = await getPublicConfig()
    expect(body.data.networks.XLAYER_USDT.available).toBe(true)
    expect(body.data.networks.XLAYER_USDC.available).toBe(false)

    process.env.USDC_XLAYER_ADDRESS = sample
    body = await getPublicConfig()
    expect(body.data.networks.XLAYER_USDC.available).toBe(true)
  })

  it('BSC_USDT / BSC_USDC:地址合法且节点就绪才 true;缺节点/坏地址均 false', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDT_BSC_ADDRESS
    delete process.env.USDC_BSC_ADDRESS
    process.env.BSC_RPC_URL = 'https://bsc-rpc.example'
    let body = await getPublicConfig()
    expect(body.data.networks.BSC_USDT.available).toBe(false)
    expect(body.data.networks.BSC_USDC.available).toBe(false)

    process.env.USDT_BSC_ADDRESS = sample
    process.env.USDC_BSC_ADDRESS = '0xbad'
    delete process.env.BSC_RPC_URL
    body = await getPublicConfig()
    expect(body.data.networks.BSC_USDT.available).toBe(false)

    process.env.BSC_RPC_URL = 'https://bsc-rpc.example'
    body = await getPublicConfig()
    expect(body.data.networks.BSC_USDT.available).toBe(true)
    expect(body.data.networks.BSC_USDC.available).toBe(false)

    process.env.USDC_BSC_ADDRESS = sample
    body = await getPublicConfig()
    expect(body.data.networks.BSC_USDC.available).toBe(true)
  })

  it('ERC20_USDC:复用 ERC20_RPC_URL，仅地址+节点均就绪才 true', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDC_ERC20_ADDRESS
    process.env.ERC20_RPC_URL = 'https://eth-rpc.example'
    let body = await getPublicConfig()
    expect(body.data.networks.ERC20_USDC.available).toBe(false)

    process.env.USDC_ERC20_ADDRESS = sample
    delete process.env.ERC20_RPC_URL
    body = await getPublicConfig()
    expect(body.data.networks.ERC20_USDC.available).toBe(false)

    process.env.ERC20_RPC_URL = 'https://eth-rpc.example'
    body = await getPublicConfig()
    expect(body.data.networks.ERC20_USDC.available).toBe(true)
  })

  it('BASE_USDC / ARBITRUM_USDC:地址合法且公共节点就绪才 true;缺节点/坏地址均 false', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDC_BASE_ADDRESS
    delete process.env.USDC_ARBITRUM_ADDRESS
    process.env.BASE_RPC_URL = 'https://base-rpc.example'
    process.env.ARBITRUM_RPC_URL = 'https://arb-rpc.example'
    let body = await getPublicConfig()
    expect(body.data.networks.BASE_USDC.available).toBe(false)
    expect(body.data.networks.ARBITRUM_USDC.available).toBe(false)

    process.env.USDC_BASE_ADDRESS = '0xbad'
    process.env.USDC_ARBITRUM_ADDRESS = sample
    delete process.env.ARBITRUM_RPC_URL
    body = await getPublicConfig()
    expect(body.data.networks.BASE_USDC.available).toBe(false)
    expect(body.data.networks.ARBITRUM_USDC.available).toBe(false)

    process.env.USDC_BASE_ADDRESS = sample
    process.env.ARBITRUM_RPC_URL = 'https://arb-rpc.example'
    body = await getPublicConfig()
    expect(body.data.networks.BASE_USDC.available).toBe(true)
    expect(body.data.networks.ARBITRUM_USDC.available).toBe(true)
  })

  it('OPTIMISM_USDC / AVALANCHE_USDC:地址合法且公共节点就绪才 true;缺节点或坏地址均 false', async () => {
    const sample = '0x26e359a5c69cf903d8709a286f5fd2d7554579dd'
    delete process.env.USDC_OPTIMISM_ADDRESS
    delete process.env.USDC_AVALANCHE_ADDRESS
    process.env.OPTIMISM_RPC_URL = 'https://op-rpc.example'
    process.env.AVALANCHE_RPC_URL = 'https://avax-rpc.example'
    let body = await getPublicConfig()
    expect(body.data.networks.OPTIMISM_USDC.available).toBe(false)
    expect(body.data.networks.AVALANCHE_USDC.available).toBe(false)

    process.env.USDC_OPTIMISM_ADDRESS = sample
    process.env.USDC_AVALANCHE_ADDRESS = '0xbad'
    delete process.env.OPTIMISM_RPC_URL
    body = await getPublicConfig()
    expect(body.data.networks.OPTIMISM_USDC.available).toBe(false)
    expect(body.data.networks.AVALANCHE_USDC.available).toBe(false)

    process.env.OPTIMISM_RPC_URL = 'https://op-rpc.example'
    process.env.USDC_AVALANCHE_ADDRESS = sample
    body = await getPublicConfig()
    expect(body.data.networks.OPTIMISM_USDC.available).toBe(true)
    expect(body.data.networks.AVALANCHE_USDC.available).toBe(true)
  })

  it('后台关闭某渠道（supported_networks 移除）后，公开可用性端点同步 available=false', async () => {
    process.env.USDT_TRC20_ADDRESS = REAL_TRON
    process.env.USDT_ERC20_ADDRESS = ERC20_SAMPLE
    mockConfigRows.push({ key: 'usdt_payment.supported_networks', value: 'ERC20' })
    const body = await getPublicConfig()
    expect(body.data.networks.TRC20.available).toBe(false)
    expect(body.data.networks.ERC20.available).toBe(true)
  })
})

describe('GET /payment/usdt/public-addresses — 公开收款地址(只回合法值)', () => {
  it('POLYGON_USDC 未配置/非法 ⇒ address=null;合法 ⇒ 返回地址且带 USDC 合约', async () => {
    delete process.env.USDC_POLYGON_ADDRESS
    let res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-addresses' })
    expect(res.statusCode).toBe(200)
    let body = res.json() as {
      data: { networks: { POLYGON_USDC: { address: string | null; contract: string } } }
    }
    expect(body.data.networks.POLYGON_USDC.address).toBeNull()

    const bad = '0x123'
    process.env.USDC_POLYGON_ADDRESS = bad
    res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-addresses' })
    body = res.json()
    expect(body.data.networks.POLYGON_USDC.address).toBeNull()
    expect(res.body).not.toContain(bad)

    const polygonSample = '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'
    process.env.USDC_POLYGON_ADDRESS = polygonSample
    res = await server.inject({ method: 'GET', url: '/api/payment/usdt/public-addresses' })
    body = res.json()
    expect(body.data.networks.POLYGON_USDC.address).toBe(polygonSample)
    expect(body.data.networks.POLYGON_USDC.contract.toLowerCase()).toBe(polygonSample.toLowerCase())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
