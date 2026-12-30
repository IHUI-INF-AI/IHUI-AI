// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 管理端节点连通性探针：按 RPC 环境变量去重探测、缺失节点 fail-closed、节点失败自动换下一个地址。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { probeUsdtChainHealth } from '../src/services/payment-usdt-service.js'

const ENV_KEYS = [
  'ERC20_RPC_URL',
  'POLYGON_RPC_URL',
  'XLAYER_RPC_URL',
  'BSC_RPC_URL',
  'BASE_RPC_URL',
  'ARBITRUM_RPC_URL',
  'OPTIMISM_RPC_URL',
  'AVALANCHE_RPC_URL',
] as const

const originals = new Map<string, string | undefined>()

beforeEach(() => {
  for (const k of ENV_KEYS) {
    originals.set(k, process.env[k])
    delete process.env[k]
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  for (const k of ENV_KEYS) {
    const v = originals.get(k)
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
})

describe('probeUsdtChainHealth', () => {
  it('同一 RPC 环境变量只探测一次，缺失节点标为未配置，其余返回区块高度与耗时', async () => {
    process.env.ERC20_RPC_URL = 'https://eth-rpc.example'
    process.env.POLYGON_RPC_URL = 'https://polygon-rpc.example'
    process.env.XLAYER_RPC_URL = 'https://xlayer-rpc.example'
    process.env.BSC_RPC_URL = 'https://bsc-rpc.example'
    process.env.BASE_RPC_URL = 'https://base-rpc.example'
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1, result: '0x1234' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const chains = await probeUsdtChainHealth()
    expect(fetchMock).toHaveBeenCalledTimes(5)

    const byNetwork = Object.fromEntries(chains.map((c) => [c.network, c]))
    expect(byNetwork.ERC20).toMatchObject({
      configured: true,
      reachable: true,
      blockNumber: 0x1234,
      rpcEnv: 'ERC20_RPC_URL',
    })
    expect(byNetwork.ERC20_USDC).toMatchObject({ reachable: true, blockNumber: 0x1234 })
    expect(byNetwork.BASE_USDC).toMatchObject({
      configured: true,
      reachable: true,
      rpcEnv: 'BASE_RPC_URL',
    })
    expect(byNetwork.ARBITRUM_USDC).toMatchObject({
      configured: false,
      reachable: false,
      blockNumber: null,
    })
    expect(chains.every((c) => typeof c.latencyMs === 'number' || c.latencyMs === null)).toBe(true)
  })

  it('多个 RPC 地址时前一个失败自动换下一个，全部失败才判不可达', async () => {
    process.env.BASE_RPC_URL = 'https://bad-rpc.example,https://good-rpc.example'
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 1, result: '0x2a' }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const chains = await probeUsdtChainHealth()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const base = chains.find((c) => c.network === 'BASE_USDC')
    expect(base).toMatchObject({ configured: true, reachable: true, blockNumber: 42 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
