// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatRating } from '../../../packages/app/src/features/cards/card-rating'
import { statusText } from '../../../packages/app/src/features/distribution-order-list/distribution-order-status'
import { TYPE_OPTIONS } from '../../../packages/app/src/features/patrol/patrol-types'
import { formatDetailValue, mapMyCreationItem, strField } from '../src/lib/creation-item'
import { formatPercent } from '../src/lib/percent'
import { readNumber } from '../src/lib/read-number'

/** 仓根:apps/mobile-rn/tests → 上三层 */
const ROOT = path.resolve(__dirname, '../../..')
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8')

describe('formatPercent 单一实现', () => {
  it('整数不带小数位', () => {
    expect(formatPercent(50)).toBe('50%')
    expect(formatPercent(0)).toBe('0%')
    expect(formatPercent(100)).toBe('100%')
  })

  it('非整数保留一位', () => {
    expect(formatPercent(50.5)).toBe('50.5%')
    expect(formatPercent(0.04)).toBe('0.0%')
  })

  it('两个消费方不得再各自定义', () => {
    for (const f of [
      'apps/mobile-rn/src/components/chat/BudgetStopNotice.tsx',
      'apps/mobile-rn/src/components/chat/ContextLedgerPanel.tsx',
    ]) {
      const src = read(f)
      expect(src, `${f} 又抄了一份 formatPercent`).not.toContain('function formatPercent(')
      expect(src, `${f} 没接上共用实现`).toContain("from '../../lib/percent'")
    }
  })
})

describe('readNumber 单一实现', () => {
  it('只认真正的数字', () => {
    expect(readNumber(3)).toBe(3)
    expect(readNumber(0)).toBe(0)
    expect(readNumber(-1.5)).toBe(-1.5)
  })

  it('其余一律 null', () => {
    expect(readNumber('3')).toBeNull()
    expect(readNumber(null)).toBeNull()
    expect(readNumber(undefined)).toBeNull()
    expect(readNumber(Number.NaN)).toBeNull()
    expect(readNumber({})).toBeNull()
  })

  it('两个消费方不得再各自定义', () => {
    for (const f of ['apps/mobile-rn/src/screens/AgentScreen.tsx', 'apps/mobile-rn/src/screens/ModelPlazaScreen.tsx']) {
      const src = read(f)
      expect(src, `${f} 又抄了一份 readNumber`).not.toContain('function readNumber(')
      expect(src, `${f} 没接上共用实现`).toContain("from '../lib/read-number'")
    }
  })
})

describe('sleep 复用共享实现(不自造 delay)', () => {
  it('两个下载器都改用共享 sleep', () => {
    for (const f of ['apps/mobile-rn/src/lib/multipart-download.ts', 'apps/mobile-rn/src/lib/ranged-download.ts']) {
      const src = read(f)
      expect(src, `${f} 又抄了一份 delay`).not.toContain('function delay(')
      expect(src, `${f} 没接上共享 sleep`).toContain("from '@ihui/shared/utils/async'")
      expect(src, `${f} 还在调本地 delay`).not.toContain('await delay(')
      expect(src, `${f} 没用 sleep`).toContain('await sleep(')
    }
  })
})

describe('formatRating 单一实现', () => {
  it('正常值一位小数', () => {
    expect(formatRating(4.25)).toBe('★4.3')
    expect(formatRating(0)).toBe('★0.0')
  })

  it('负数与非有限值归零', () => {
    expect(formatRating(-1)).toBe('★0')
    expect(formatRating(Number.NaN)).toBe('★0')
    expect(formatRating(Number.POSITIVE_INFINITY)).toBe('★0')
  })

  it('两张卡片不得再各自定义', () => {
    for (const f of ['packages/app/src/features/cards/AgentCard.tsx', 'packages/app/src/features/cards/CourseCard.tsx']) {
      const src = read(f)
      expect(src, `${f} 又抄了一份 formatRating`).not.toContain('function formatRating(')
      expect(src, `${f} 没接上共用实现`).toContain("from './card-rating'")
    }
  })
})

describe('我的创作三件套单一实现', () => {
  it('strField 只取字符串', () => {
    const item = { agentId: 'a1', id: 'x', name: 'n' } as unknown as Parameters<typeof strField>[0]
    expect(strField(item, 'agentId')).toBe('a1')
    expect(strField(item, 'missing')).toBe('')
  })

  it('mapMyCreationItem 三类型字段映射', () => {
    const t = (k: string): string => k
    const base = { agentId: 'a1', id: 'f1', name: '', createdAt: '2026-01-01T00:00:00Z' } as unknown as Parameters<
      typeof mapMyCreationItem
    >[0]
    const img = mapMyCreationItem({ ...base, agentUrl: 'u1' } as never, 'image', t)
    expect(img.type).toBe('image')
    expect(img.id).toBe('a1')
    expect(img.title).toBe('home.contentImage')
    expect(img.url).toBe('u1')

    const vid = mapMyCreationItem({ ...base, posterUrl: 'p1' } as never, 'video', t)
    expect(vid.type).toBe('video')
    expect(vid.url).toBe('p1')

    const txt = mapMyCreationItem({ ...base, description: 'd' } as never, 'text', t)
    expect(txt.type).toBe('text')
    expect(txt.text).toBe('d')
  })

  it('agentId 缺失时回退 id', () => {
    const t = (k: string): string => k
    const item = { id: 'f9', name: 'n', createdAt: 'c' } as unknown as Parameters<typeof mapMyCreationItem>[0]
    expect(mapMyCreationItem(item, 'text', t).id).toBe('f9')
  })

  it('formatDetailValue 隐藏空值并本地化布尔', () => {
    expect(formatDetailValue(null, '是', '否')).toBe('')
    expect(formatDetailValue(undefined, '是', '否')).toBe('')
    expect(formatDetailValue('', '是', '否')).toBe('')
    expect(formatDetailValue(true, '是', '否')).toBe('是')
    expect(formatDetailValue(false, '是', '否')).toBe('否')
    expect(formatDetailValue(3, '是', '否')).toBe('3')
    expect(formatDetailValue({ a: 1 }, '是', '否')).toBe('{"a":1}')
  })

  it('两个消费屏不得再各自定义', () => {
    for (const f of ['apps/mobile-rn/src/screens/ChatScreen.tsx', 'apps/mobile-rn/src/screens/HomeScreen.tsx']) {
      const src = read(f)
      expect(src, `${f} 又抄了 strField`).not.toContain('const strField = (')
      expect(src, `${f} 又抄了 mapMyCreationItem`).not.toContain('const mapMyCreationItem = (')
      expect(src, `${f} 又抄了 formatDetailValue`).not.toContain('const formatDetailValue = (')
      expect(src, `${f} 没接上共用实现`).toContain("from '../lib/creation-item'")
    }
  })
})

describe('巡逻类型全集单一实现', () => {
  it('六种类型、顺序与表单一致', () => {
    expect(TYPE_OPTIONS).toEqual(['ci', 'dependency', 'log', 'deadlink', 'workspace', 'custom'])
  })

  it('共享屏与端内屏都不得再各自定义', () => {
    const pairs = [
      ['packages/app/src/features/patrol/PatrolScreen.tsx', "from './patrol-types'"],
      // 2026-12-13 端内巡逻屏已收成宿主壳,巡逻类型/表单枚举经共享屏 re-export 进来
      // (壳里只剩数据编排与 NavBar),所以"接上共用实现"的落点从 patrol-types 上移到共享屏模块。
      [
        'apps/mobile-rn/src/screens/PatrolScreen.tsx',
        "from '@ihui/rn-app/features/patrol/PatrolScreen'",
      ],
    ] as const
    for (const [f, imp] of pairs) {
      const src = read(f)
      expect(src, `${f} 又抄了一份 TYPE_OPTIONS`).not.toContain('const TYPE_OPTIONS')
      expect(src, `${f} 没接上共用实现`).toContain(imp)
    }
  })
})

describe('分佣订单状态文案单一实现', () => {
  it('数字码与英文枚举都认', () => {
    expect(statusText('0')).toBe('待结算')
    expect(statusText('pending')).toBe('待结算')
    expect(statusText('1')).toBe('退单')
    expect(statusText('refunded')).toBe('退单')
    expect(statusText('2')).toBe('已完成')
    expect(statusText('settled')).toBe('已完成')
    expect(statusText('finished')).toBe('已完成')
  })

  it('认不出的原样回显、空值给未知', () => {
    expect(statusText('weird')).toBe('weird')
    expect(statusText('')).toBe('未知')
  })

  it('共享屏与端内屏都不得再各自定义', () => {
    const pairs = [
      [
        'packages/app/src/features/distribution-order-list/DistributionOrderListScreen.tsx',
        "from './distribution-order-status'",
      ],
      [
        'apps/mobile-rn/src/screens/DistributionOrderListScreen.tsx',
        'from \'@ihui/rn-app/features/distribution-order-list/distribution-order-status\'',
      ],
    ] as const
    for (const [f, imp] of pairs) {
      const src = read(f)
      expect(src, `${f} 又抄了一份 statusText`).not.toContain('function statusText(')
      expect(src, `${f} 没接上共用实现`).toContain(imp)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
