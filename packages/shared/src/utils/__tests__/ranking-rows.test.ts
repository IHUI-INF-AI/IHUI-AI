// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { rankBadgeText, readListEnvelope, toRankingRows } from '../ranking-rows'

/**
 * 回归锁:排行榜页永久骨架屏(2026-12-16 真机实测)。
 * 病灶 = 接口回信封 `{ list }`,客户端当数组 `.map` ⇒ RN 抛错后 loading 不落地。
 * 下面第 1/2 例就是线上两个接口的原文形状,字节级取材,不许再漂。
 */
describe('toRankingRows', () => {
  it('线上 /api/ranking/users 原文形状(信封 + userId,无昵称)也能出可读行', () => {
    // 原文取自 https://api.aizhs.top/api/ranking/users?period=week 的 data 层(2026-12-16 16:5x)
    const payload = {
      list: [
        { userId: '1e24b6cb-3ace-40a6-81df-9a6c28c914d4', points: 11310, level: 5, experience: 5214 },
        { userId: 'c6fbd054-31dd-445f-b661-90e219117b81', points: 519, level: 3, experience: 519 },
      ],
      period: 'week',
    }
    const rows = toRankingRows(payload)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ id: '1e24b6cb-3ace-40a6-81df-9a6c28c914d4', rank: 1, points: 11310, level: 5 })
    // 缺昵称时兜底「用户+末四位」,绝不留空字符串
    expect(rows[0]?.nickname).toBe('用户14d4')
    expect(rows[1]?.rank).toBe(2)
  })

  it('线上旧 /api/ranking 原文形状(信封 + nickname/avatar/无积分)不丢身份字段', () => {
    const payload = {
      list: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          nickname: 'ops-recovery',
          avatar: 'https://www.aizhs.top/images/default-avatar.jpg',
          level: 1,
          isVip: 0,
          createdAt: '2026-11-29T12:11:40.463Z',
        },
        { id: 'cd20e4b8-058a-4f3d-9a56-d6e38719e3e5', nickname: '智汇AI丨5081', avatar: null, level: 0 },
      ],
      total: 2,
    }
    const rows = toRankingRows(payload)
    expect(rows.map((r) => r.nickname)).toEqual(['ops-recovery', '智汇AI丨5081'])
    expect(rows[0]?.avatar).toBe('https://www.aizhs.top/images/default-avatar.jpg')
    expect(rows[1]?.avatar).toBeNull()
    expect(rows[0]?.points).toBe(0)
  })

  it('裸数组、items、rows、data 四种载体一视同仁', () => {
    expect(toRankingRows([{ id: 'a', nickname: 'A', points: 3 }])).toHaveLength(1)
    expect(toRankingRows({ items: [{ id: 'b', nickname: 'B' }] })[0]?.nickname).toBe('B')
    expect(toRankingRows({ rows: [{ id: 'c', nickname: 'C' }] })[0]?.nickname).toBe('C')
    expect(toRankingRows({ data: { list: [{ id: 'd', nickname: 'D' }] } })[0]?.nickname).toBe('D')
  })

  it('异常载荷一律返回空数组,绝不抛错(RN 侧靠这一点才不会把 loading 卡死)', () => {
    for (const bad of [null, undefined, 0, 'x', {}, { list: null }, { list: 'x' }]) {
      expect(() => toRankingRows(bad)).not.toThrow()
      expect(toRankingRows(bad)).toEqual([])
    }
  })

  it('名次与积分做数值归一:字符串数字可读,负数归零,rank 缺失按顺序补', () => {
    const rows = toRankingRows([
      { id: 'x1', nickname: 'X', rank: '2', points: '88' },
      { id: 'x2', nickname: 'Y', points: -5 },
    ])
    expect(rows[0]).toMatchObject({ rank: 2, points: 88 })
    expect(rows[1]).toMatchObject({ rank: 2, points: 0 })
  })

  it('readListEnvelope 只认对象元素,混入的 null/字符串被过滤', () => {
    expect(readListEnvelope([{ id: 'a' }, null, 'x', 3])).toEqual([{ id: 'a' }])
  })
})

describe('rankBadgeText', () => {
  it('名次给纯数字,不带井号(2026-12-16 李总真机验收「怎么还能有井号」)', () => {
    expect(rankBadgeText(1)).toBe('1')
    expect(rankBadgeText(4)).toBe('4')
    expect(rankBadgeText(100)).toBe('100')
    for (const rank of [1, 4, 100]) expect(rankBadgeText(rank)).not.toContain('#')
  })

  it('非法名次返回空串,徽章不显示脏值', () => {
    expect(rankBadgeText(0)).toBe('')
    expect(rankBadgeText(-2)).toBe('')
    expect(rankBadgeText(Number.NaN)).toBe('')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
