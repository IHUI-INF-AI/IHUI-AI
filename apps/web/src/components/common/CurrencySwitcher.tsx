// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 并发会话新建界面尚未定稿，中文单语先行；待功能收口统一抽取 next-intl 五语词条

'use client'

import * as React from 'react'
import { useExchangeRates } from '@/hooks/use-exchange-rates'
import {
  formatFxStatusLine,
  formatRateLine,
  getActiveCurrency,
  getSelectedCurrency,
  setSelectedCurrency,
  type CurrencyCode,
} from '@/lib/display-currency'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

/**
 * 展示货币一键切换(2026-11-14 立)。
 *
 * USD / CNY / USDT 三段切换;偏好写入 localStorage + cookie(见 @/lib/display-currency)。
 * 切换后由 CurrencyRuntime 就地重挂载内容树,全站金额立即按参考汇率重算;
 * 不整页 reload —— CDN 对 HTML 有 300s 缓存,reload 反而会拿到旧币种的页面。
 *
 * 计费不受影响:平台仍以 CNY 为扣费基准,这里只换展示币种。
 * 2026-12-12:文案从“实时汇率”改为“参考汇率”,并显示周末休市/源降级,避免误导。
 */
const OPTIONS: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'USD', label: '美元' },
  { code: 'CNY', label: '人民币' },
  { code: 'USDT', label: 'USDT' },
]

export function CurrencySwitcher({ className }: { className?: string }) {
  // 订阅汇率查询:数据到达后触发重渲染,标题里的参考汇率与生效币种随之更新。
  // 首帧口径由根布局写入的 cookie(data-currency / data-currency-effective)播种,
  // 服务端与客户端首帧一致,不会水合错位。
  const { data } = useExchangeRates()
  const selected = getSelectedCurrency()
  const active = getActiveCurrency()
  const rateLine = formatRateLine()
  const statusLine = formatFxStatusLine(data)
  const title = `展示货币(实际扣费以人民币结算) · ${
    selected === 'auto' ? '当前跟随浏览器语言 · ' : ''
  }${rateLine || '参考汇率加载中'} · ${statusLine}`

  const pick = React.useCallback((currency: CurrencyCode) => {
    if (getSelectedCurrency() === currency) return
    // 写偏好(cookie 供 SSR 下次直出);CurrencyRuntime 会立即重挂载内容树做换算
    setSelectedCurrency(currency)
  }, [])

  return (
    <div
      role="group"
      aria-label="展示货币"
      title={title}
      className={cn(
        'flex h-8 shrink-0 items-center gap-0.5 rounded-md bg-muted/40 p-0.5',
        className,
      )}
    >
      {OPTIONS.map(({ code, label }) => {
        const isActive = selected === 'auto' ? active === code : selected === code
        return (
          <Button
            variant="bare"
            size="xs"
            key={code}
            type="button"
            onClick={() => pick(code)}
            aria-pressed={isActive}
            aria-label={label}
            className={cn(
              '',
              ' rounded-md px-1.5 text-size-badge font-medium tabular-nums transition-colors',
              isActive
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </Button>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
