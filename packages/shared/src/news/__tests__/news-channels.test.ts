// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  NEWS_CHANNELS,
  NEWS_CHANNEL_I18N_KEYS,
  NEWS_DEFAULT_CHANNEL_ID,
  buildNewsChannelArticlesQuery,
  buildNewsChannelHref,
  getNewsChannel,
  normalizeNewsChannelId,
} from '../channels'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')

describe('资讯频道目录 × 跨端唯一真相源', () => {
  it('固定 9 个频道,默认「精选」,未识别输入回落默认', () => {
    expect(NEWS_CHANNELS.map((item) => item.id)).toEqual([
      'selected',
      'all',
      'first-party',
      'model-release',
      'product',
      'industry',
      'paper',
      'tutorial',
      'opinion',
    ])
    expect(NEWS_DEFAULT_CHANNEL_ID).toBe('selected')
    expect(normalizeNewsChannelId(undefined)).toBe('selected')
    expect(normalizeNewsChannelId('')).toBe('selected')
    expect(normalizeNewsChannelId(' paper ')).toBe('paper')
    expect(normalizeNewsChannelId('not-a-channel')).toBe('selected')
    expect(buildNewsChannelHref('selected')).toBe('/news')
    expect(buildNewsChannelHref('first-party')).toBe('/news?channel=first-party')
  })

  it('频道→查询参数:精选 selected / 全部无筛选 / 一手 firstParty / 主题频道 topic / 行业动态分类', () => {
    expect(buildNewsChannelArticlesQuery({ page: 1, pageSize: 20 })).toEqual({
      page: 1,
      pageSize: 20,
      selected: '1',
    })
    expect(buildNewsChannelArticlesQuery({ channel: 'all', page: 2 })).toEqual({
      page: 2,
      pageSize: 20,
    })
    expect(buildNewsChannelArticlesQuery({ channel: 'first-party' })).toEqual({
      page: 1,
      pageSize: 20,
      firstParty: '1',
    })
    for (const [channelId, topic] of [
      ['model-release', 'model-release'],
      ['product', 'product'],
      ['paper', 'paper'],
      ['tutorial', 'tutorial'],
      ['opinion', 'opinion'],
    ] as const) {
      expect(buildNewsChannelArticlesQuery({ channel: channelId }).topic).toBe(topic)
    }
    const categories = [
      { id: ' c-1 ', name: 'AI 产业动态' },
      { id: 'c-2', name: '其他' },
    ]
    expect(buildNewsChannelArticlesQuery({ channel: 'industry', categories })).toEqual({
      page: 1,
      pageSize: 20,
      categoryId: 'c-1',
    })
    // 分类表里没有对应分类名时回落为不筛分类
    expect(buildNewsChannelArticlesQuery({ channel: 'industry', categories: [] })).toEqual({
      page: 1,
      pageSize: 20,
    })
  })

  it('页内筛选与频道叠加:手选分类/主题优先,搜索/排序原样透传', () => {
    expect(
      buildNewsChannelArticlesQuery({
        channel: 'selected',
        page: 3,
        pageSize: 30,
        categoryId: 'CAT9',
        search: '  具身AI  ',
        sort: 'score',
        topic: 'deploy',
      }),
    ).toEqual({
      page: 3,
      pageSize: 30,
      categoryId: 'CAT9',
      search: '具身AI',
      selected: '1',
      sort: 'score',
      topic: 'deploy',
    })
    // 切到「论文」时保留搜索,分类「全部」不下传,主题回落频道内建主题
    expect(
      buildNewsChannelArticlesQuery({
        channel: 'paper',
        categoryId: 'all',
        search: 'agent',
      }),
    ).toEqual({ page: 1, pageSize: 20, search: 'agent', topic: 'paper' })
  })

  it('文案键唯一映射:9 个频道齐备,Web 与移动端 5 语言词包全部有对应文案', () => {
    const locales = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
    for (const channel of NEWS_CHANNELS) {
      const keys = NEWS_CHANNEL_I18N_KEYS[channel.id]
      expect(keys?.label, `${channel.id} 缺 label 键`).toBeTruthy()
      expect(keys?.caption, `${channel.id} 缺 caption 键`).toBeTruthy()
      expect(getNewsChannel(channel.id).id).toBe(channel.id)
    }
    for (const locale of locales) {
      for (const side of ['web', 'mobile-rn']) {
        const messages = JSON.parse(
          readFileSync(join(REPO_ROOT, 'packages/i18n/messages', side, `${locale}.json`), 'utf8'),
        ) as { newsChannels?: Record<string, string> }
        const namespace = messages.newsChannels
        expect(namespace, `${side}/${locale} 缺 newsChannels 命名空间`).toBeTruthy()
        for (const channel of NEWS_CHANNELS) {
          const keys = NEWS_CHANNEL_I18N_KEYS[channel.id]
          expect(
            namespace?.[keys.label],
            `${side}/${locale} 缺 newsChannels.${keys.label}`,
          ).toBeTruthy()
          expect(
            namespace?.[keys.caption],
            `${side}/${locale} 缺 newsChannels.${keys.caption}`,
          ).toBeTruthy()
        }
      }
    }
    const zhWeb = JSON.parse(
      readFileSync(join(REPO_ROOT, 'packages/i18n/messages/web/zh-CN.json'), 'utf8'),
    ) as { newsChannels: Record<string, string> }
    const zhMobile = JSON.parse(
      readFileSync(join(REPO_ROOT, 'packages/i18n/messages/mobile-rn/zh-CN.json'), 'utf8'),
    ) as { newsChannels: Record<string, string> }
    for (const channel of NEWS_CHANNELS) {
      const keys = NEWS_CHANNEL_I18N_KEYS[channel.id]
      expect(zhWeb.newsChannels[keys.label], `${channel.id} 中文 label 应与频道目录一致`).toBe(
        channel.label,
      )
      // 两端同一份中文文案,避免频道条在 Web 与 RN 出现两种说法
      expect(zhMobile.newsChannels[keys.label]).toBe(zhWeb.newsChannels[keys.label])
      expect(zhMobile.newsChannels[keys.caption]).toBe(zhWeb.newsChannels[keys.caption])
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
