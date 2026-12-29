import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PriceTradeChart } from '@/features/assets/views/paper-trading/charts'

describe('tooltip svg markers', () => {
  it('renders chart markers through unified Tooltip without svg title', () => {
    const points = [
      {
        t: '2026-12-25T01:00:00.000Z',
        equityCents: 100000,
        priceCents: 9000000,
        benchmarkCents: 0,
        returnPct: 0,
        benchmarkReturnPct: 0,
        drawdownPct: 0,
      },
      {
        t: '2026-12-25T02:00:00.000Z',
        equityCents: 101000,
        priceCents: 9100000,
        benchmarkCents: 0,
        returnPct: 1,
        benchmarkReturnPct: 0,
        drawdownPct: 0,
      },
    ]
    const orders = [
      {
        id: 'o1',
        side: 'buy',
        qtySats: 1000,
        priceCents: 9050000,
        amountCents: 90500,
        feeCents: 0,
        pnlCents: 0,
        reason: null,
        createdAt: '2026-12-25T01:30:00.000Z',
      },
    ]
    const html = renderToStaticMarkup(<PriceTradeChart points={points} orders={orders} />)
    expect(html).not.toContain('<title')
    expect(html).toContain('data-unified-tooltip="true"')
  })
})
