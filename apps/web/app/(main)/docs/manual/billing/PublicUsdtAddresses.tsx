// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'

interface PublicUsdtAddressesData {
  networks: {
    TRC20: { address: string | null; contract: string; explorer: string }
    ERC20: { address: string | null; contract: string; explorer: string }
    ERC20_USDC?: { address: string | null; contract: string; explorer: string }
    POLYGON_USDC?: { address: string | null; contract: string; explorer: string }
    XLAYER_USDT?: { address: string | null; contract: string; explorer: string }
    XLAYER_USDC?: { address: string | null; contract: string; explorer: string }
    BSC_USDT?: { address: string | null; contract: string; explorer: string }
    BSC_USDC?: { address: string | null; contract: string; explorer: string }
    BASE_USDC?: { address: string | null; contract: string; explorer: string }
    ARBITRUM_USDC?: { address: string | null; contract: string; explorer: string }
    OPTIMISM_USDC?: { address: string | null; contract: string; explorer: string }
    AVALANCHE_USDC?: { address: string | null; contract: string; explorer: string }
  }
}

/**
 * 平台公开收款地址（USDT TRC20 / ERC20）展示区：
 * 数据来自公开端点 /api/payment/usdt/public-addresses，只回合法地址；
 * 用户可复制地址或跳转区块链浏览器自行核验，地址本身是公开信息。
 */
export function PublicUsdtAddresses() {
  const [data, setData] = React.useState<PublicUsdtAddressesData | null>(null)
  const [copied, setCopied] = React.useState('')

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await fetchApi<PublicUsdtAddressesData>('/api/payment/usdt/public-addresses')
      if (!cancelled && res.success) setData(res.data)
    })().catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (!data) return null
  const rows = [
    { label: 'USDT（TRC20）', info: data.networks.TRC20 },
    { label: 'USDT（ERC20）', info: data.networks.ERC20 },
    ...(data.networks.ERC20_USDC
      ? [{ label: 'USDC（ERC20）', info: data.networks.ERC20_USDC }]
      : []),
    ...(data.networks.POLYGON_USDC
      ? [{ label: 'USDC（Polygon）', info: data.networks.POLYGON_USDC }]
      : []),
    ...(data.networks.XLAYER_USDT
      ? [{ label: 'USDT（X Layer）', info: data.networks.XLAYER_USDT }]
      : []),
    ...(data.networks.XLAYER_USDC
      ? [{ label: 'USDC（X Layer）', info: data.networks.XLAYER_USDC }]
      : []),
    ...(data.networks.BSC_USDT
      ? [{ label: 'USDT（BNB Chain）', info: data.networks.BSC_USDT }]
      : []),
    ...(data.networks.BSC_USDC
      ? [{ label: 'USDC（BNB Chain）', info: data.networks.BSC_USDC }]
      : []),
    ...(data.networks.BASE_USDC
      ? [{ label: 'USDC（Base）', info: data.networks.BASE_USDC }]
      : []),
    ...(data.networks.ARBITRUM_USDC
      ? [{ label: 'USDC（Arbitrum）', info: data.networks.ARBITRUM_USDC }]
      : []),
    ...(data.networks.OPTIMISM_USDC
      ? [{ label: 'USDC（Optimism）', info: data.networks.OPTIMISM_USDC }]
      : []),
    ...(data.networks.AVALANCHE_USDC
      ? [{ label: 'USDC（Avalanche）', info: data.networks.AVALANCHE_USDC }]
      : []),
  ].filter((row) => Boolean(row.info.address))
  if (rows.length === 0) return null

  return (
    <div className="space-y-2 rounded bg-muted-soft p-3 text-label">
      <div className="font-semibold">平台公开收款地址（可在区块链浏览器自行核验）</div>
      {rows.map((row) => (
        <div key={row.label} className="space-y-1">
          <div className="text-muted-foreground">{row.label}</div>
          <div className="flex flex-wrap items-start gap-2">
            <code className="min-w-0 flex-1 break-all">{row.info.address}</code>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={async () => {
                if (await copyTextToClipboard(row.info.address ?? '')) setCopied(row.label)
              }}
            >
              复制
            </Button>
            <a
              className="text-primary underline-offset-2 hover:underline"
              href={`${row.info.explorer}${row.info.address}`}
              target="_blank"
              rel="noreferrer"
            >
              浏览器查看
            </a>
          </div>
          {copied === row.label ? <div className="text-muted-foreground">已复制</div> : null}
        </div>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
