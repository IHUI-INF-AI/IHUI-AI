// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抖音 CLI 服务层纯函数回归 — 不打网络、不起子进程。
 * 重点守住两个真实踩过的坑:19 位 ID 精度、写动词必须被拒。
 */
import { describe, expect, it } from 'vitest'

import {
  DouyinCliError,
  assertReadOnlyCommand,
  clampCount,
  consumeReadQuota,
  extractEnvelope,
  normalizeItem,
} from '../douyin-cli.js'

describe('extractEnvelope', () => {
  it('保留 19 位作品 ID 的原始文本,不让 JSON.parse 截断', () => {
    const stdout = '{"ok":true,"data":{"ItemId":7712679091123621146}}'
    const envelope = extractEnvelope(stdout)
    const data = envelope.data as Record<string, unknown>
    expect(data.ItemId).toBe('7712679091123621146')
  })

  it('小数保持 number，不被大整数策略改成字符串', () => {
    const stdout = '{"ok":true,"data":{"score":3.14,"ratio":0.5,"id":7712679091123621146}}'
    const envelope = extractEnvelope(stdout)
    const data = envelope.data as Record<string, unknown>
    expect(data.score).toBe(3.14)
    expect(data.ratio).toBe(0.5)
    expect(data.id).toBe('7712679091123621146')
  })

  it('字符串里的长数字不被改写', () => {
    const envelope = extractEnvelope('{"ok":true,"data":{"text":"7712679091123621146"}}')
    expect((envelope.data as Record<string, unknown>).text).toBe('7712679091123621146')
  })

  it('stdout 混入二维码/提示行时按行取 JSON', () => {
    const stdout = ['提示:请扫码', '{"ok":true,"data":{"status":"pending"}}', '▀▀▀▀'].join('\n')
    const envelope = extractEnvelope(stdout)
    expect((envelope.data as Record<string, unknown>).status).toBe('pending')
  })

  it('没有 JSON 时抛可识别错误', () => {
    expect(() => extractEnvelope('纯文本')).toThrow(DouyinCliError)
  })
})

describe('assertReadOnlyCommand', () => {
  it('放行三个只读命令', () => {
    expect(() => assertReadOnlyCommand('video.list')).not.toThrow()
    expect(() => assertReadOnlyCommand('video.text')).not.toThrow()
    expect(() => assertReadOnlyCommand('user.favorites')).not.toThrow()
  })

  it('拒绝写动词', () => {
    expect(() => assertReadOnlyCommand('video.publish')).toThrow(/写操作/)
    expect(() => assertReadOnlyCommand('comment.create')).toThrow(/写操作/)
  })

  it('拒绝不在白名单的命令', () => {
    expect(() => assertReadOnlyCommand('search.video')).toThrow(/白名单/)
  })
})

describe('consumeReadQuota', () => {
  it('20 次突发后拒绝，并给出重试秒数', () => {
    const userId = 'quota-burst-user'
    for (let i = 0; i < 20; i += 1) consumeReadQuota(userId, 1_000)
    expect(() => consumeReadQuota(userId, 1_000)).toThrow(DouyinCliError)
    try {
      consumeReadQuota(userId, 1_000)
    } catch (err) {
      const quotaErr = err as DouyinCliError
      expect(quotaErr.code).toBe('RATE_LIMITED')
      expect(quotaErr.details.retryAfterSeconds).toBe(2)
    }
  })

  it('按 0.5 次/秒补充，2 秒后可再读一次', () => {
    const userId = 'quota-refill-user'
    for (let i = 0; i < 20; i += 1) consumeReadQuota(userId, 2_000)
    expect(() => consumeReadQuota(userId, 2_000)).toThrow(DouyinCliError)
    expect(() => consumeReadQuota(userId, 4_000)).not.toThrow()
  })
})

describe('clampCount', () => {
  it('缺省回退 10', () => {
    expect(clampCount(undefined)).toBe(10)
    expect(clampCount('abc')).toBe(10)
  })

  it('限制在 1-30', () => {
    expect(clampCount('0')).toBe(10)
    expect(clampCount('999')).toBe(30)
    expect(clampCount('5')).toBe(5)
  })
})

describe('normalizeItem', () => {
  it('从 ItemInfo 结构取标题、互动数与毫秒时间', () => {
    const video = normalizeItem({
      ItemInfo: {
        BaseInfo: { Id: '7712679091123621146', Desc: '第一行\n第二行', CreateTime: 1764699577 },
        StatisticsInfo: { DiggCountI64: 12, CommentCount: 3, ShareCount: 1, CollectCount: 4 },
        VideoInfo: { Cover: { UrlList: ['https://cdn.example/cover.jpg'] } },
        ShareInfo: { Url: 'https://www.douyin.com/video/1' },
      },
    })
    expect(video.itemId).toBe('7712679091123621146')
    expect(video.title).toBe('第一行')
    expect(video.createTimeMs).toBe(1764699577000)
    expect(video.digg).toBe(12)
    expect(video.collect).toBe(4)
    expect(video.coverUrl).toBe('https://cdn.example/cover.jpg')
  })

  it('字段缺失不抛错,回退空值', () => {
    const video = normalizeItem({})
    expect(video.itemId).toBe('')
    expect(video.createTimeMs).toBeNull()
    expect(video.digg).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
