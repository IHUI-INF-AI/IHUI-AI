// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildStartExecution,
  detectStartPlatforms,
  extractStartBrief,
  extractStartDays,
  extractStartQueueStatus,
} from '../start-execution'

describe('detectStartPlatforms', () => {
  it('按出现顺序识别并去重', () => {
    expect(detectStartPlatforms('发到小红书、公众号和小红书')).toEqual(['xiaohongshu', 'wechat'])
  })

  it('识别英文平台且不误伤普通单词', () => {
    expect(detectStartPlatforms('同步到 WordPress 和 B站')).toEqual(['wordpress', 'bilibili'])
    expect(detectStartPlatforms('medium 风格')).toEqual(['medium'])
  })
})

describe('extractStartBrief', () => {
  it('去掉动词、平台与体裁词，留下主题', () => {
    expect(extractStartBrief('帮我写一篇关于AI超级App的公众号文章')).toContain('AI超级App')
    expect(extractStartBrief('写一篇公众号文章')).toBe('')
  })
})

describe('窗口与队列筛选', () => {
  it('上周按 7 天，昨天按 1 天，默认 30 天', () => {
    expect(extractStartDays('看看上周发布数据')).toBe(7)
    expect(extractStartDays('昨天的发布怎么样')).toBe(1)
    expect(extractStartDays('看看发布数据')).toBe(30)
  })

  it('识别草稿/定时/失败/运行', () => {
    expect(extractStartQueueStatus('有哪些待确认的草稿')).toBe('draft')
    expect(extractStartQueueStatus('定时任务排到哪了')).toBe('scheduled')
    expect(extractStartQueueStatus('发布失败的有几条')).toBe('failed')
    expect(extractStartQueueStatus('发布队列')).toBeUndefined()
  })
})

describe('buildStartExecution', () => {
  it('带主题与平台 → 当场出稿落草稿', () => {
    const plan = buildStartExecution({
      text: '写一篇关于AI超级App的公众号文章',
      capabilityId: 'content.generate',
    })
    expect(plan).toMatchObject({ kind: 'draft', platforms: ['wechat'] })
    expect(plan?.brief).toContain('AI超级App')
  })

  it('指代已有内容 → 不执行，给出原因', () => {
    const plan = buildStartExecution({
      text: '把这篇文章发到小红书和公众号',
      capabilityId: 'publish.dispatch',
    })
    expect(plan).toBeNull()
  })

  it('能力是 content.pipeline 但指向已有内容 → 不硬执行', () => {
    const plan = buildStartExecution({
      text: '把这篇发到小红书',
      capabilityId: 'content.pipeline',
    })
    expect(plan?.blockedReason).toContain('已有内容')
    expect(plan?.platforms).toBeUndefined()
  })

  it('只有体裁没有主题 → 不生成空稿', () => {
    const plan = buildStartExecution({ text: '写一篇公众号文章', capabilityId: 'content.pipeline' })
    expect(plan?.blockedReason).toContain('还没说要讲什么')
  })

  it('没提平台 → 让 UI 从账号池补选', () => {
    const plan = buildStartExecution({
      text: '写一篇讲清楚一人公司怎么起步的文章',
      capabilityId: 'content.generate',
    })
    expect(plan).toMatchObject({ kind: 'draft', needsPlatforms: true })
  })

  it('补选平台后即成为可执行计划', () => {
    const plan = buildStartExecution({
      text: '写一篇讲清楚一人公司怎么起步的文章',
      capabilityId: 'content.generate',
      platformIds: ['zhihu'],
    })
    expect(plan).toMatchObject({ kind: 'draft', platforms: ['zhihu'] })
  })

  it('数据/队列/账号三类只读能力可直接执行', () => {
    expect(
      buildStartExecution({ text: '看看上周发布数据', capabilityId: 'publish.analytics' }),
    ).toMatchObject({ kind: 'stats', days: 7 })
    expect(
      buildStartExecution({ text: '有哪些待确认的草稿', capabilityId: 'publish.queue' }),
    ).toMatchObject({ kind: 'queue', status: 'draft' })
    expect(
      buildStartExecution({ text: '我有哪些发布账号', capabilityId: 'account.list' }),
    ).toMatchObject({ kind: 'accounts' })
  })

  it('不在白名单的能力不假装可执行', () => {
    expect(buildStartExecution({ text: '生成一张封面图', capabilityId: 'media.image' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
