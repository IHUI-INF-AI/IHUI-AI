// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// @vitest-environment node
//
// 教育首页公告栏装配纯函数回归锁：
// 教育公告优先、课程/直播/考试按时间取最新、跨来源同标题去重、条数上限与签名变化。
import { describe, expect, it } from 'vitest'
import {
  buildEducationAnnouncementItems,
  EDUCATION_ANNOUNCEMENT_LIMIT,
  educationAnnouncementSignature,
} from '../src/lib/education-announcements'

describe('buildEducationAnnouncementItems 教育公告栏装配', () => {
  it('空数据返回空数组（由公告栏回落欢迎文案）', () => {
    expect(buildEducationAnnouncementItems({})).toEqual([])
  })

  it('排序：教育公告 → 最新课程 → 直播（直播中优先）→ 最新考试', () => {
    const items = buildEducationAnnouncementItems({
      notices: [{ id: 'n1', title: '期末考试安排', content: '请于本周五前完成' }],
      courses: [
        { id: 'c-old', title: '旧课程', createdAt: '2026-12-01T00:00:00Z' },
        { id: 'c-new', title: '新课程', createdAt: '2026-12-21T08:00:00Z' },
        { id: 'c-mid', title: '中间课程', createdAt: '2026-12-10T00:00:00Z' },
      ],
      lives: [
        { id: 'l-off', title: '回放直播', isLive: false, startTime: '2026-12-20T00:00:00Z' },
        { id: 'l-on', title: '正在直播', isLive: true, startTime: '2026-12-19T00:00:00Z' },
      ],
      exams: [
        { id: 'e-old', title: '旧测验', createdAt: '2026-12-02T00:00:00Z' },
        { id: 'e-new', title: '新测验', createdAt: '2026-12-21T07:00:00Z' },
        { id: 'e-mid', title: '中间测验', createdAt: '2026-12-11T00:00:00Z' },
      ],
    })
    expect(items.map((i) => `${i.kind}:${i.text}`)).toEqual([
      'notice:期末考试安排',
      'course:新课程',
      'course:中间课程',
      'live:正在直播',
      'exam:新测验',
      'exam:中间测验',
    ])
    expect(items[0]).toMatchObject({ id: 'notice-n1', content: '请于本周五前完成' })
    expect(items.find((i) => i.kind === 'course')).toMatchObject({ href: '/learn/c-new' })
    expect(items.find((i) => i.kind === 'live')).toMatchObject({ href: '/live/l-on' })
    expect(items.find((i) => i.kind === 'exam')).toMatchObject({ href: '/exam/e-new' })
  })

  it('教育公告最多 3 条，同标题跨来源只保留第一条', () => {
    const items = buildEducationAnnouncementItems({
      notices: [
        { id: 'n1', title: '公告一' },
        { id: 'n2', title: '公告二' },
        { id: 'n3', title: '公告三' },
        { id: 'n4', title: '公告四' },
      ],
      courses: [
        { id: 'c1', title: '公告一', createdAt: '2026-12-21T08:00:00Z' },
        { id: 'c2', title: '新课程', createdAt: '2026-12-21T08:00:00Z' },
      ],
    })
    expect(items.filter((i) => i.kind === 'notice')).toHaveLength(3)
    expect(items.filter((i) => i.text === '公告一')).toHaveLength(1)
    expect(items.find((i) => i.text === '公告一')?.kind).toBe('notice')
    expect(items.length).toBeLessThanOrEqual(EDUCATION_ANNOUNCEMENT_LIMIT)
  })

  it('空白标题不上条', () => {
    const items = buildEducationAnnouncementItems({
      notices: [{ id: 'n1', title: '   ' }],
      courses: [{ id: 'c1', title: '', createdAt: '2026-12-21T08:00:00Z' }],
    })
    expect(items).toEqual([])
  })

  it('内容更新后签名变化，同内容签名稳定', () => {
    const a = buildEducationAnnouncementItems({
      courses: [{ id: 'c1', title: '课程一', createdAt: '2026-12-21T08:00:00Z' }],
    })
    const b = buildEducationAnnouncementItems({
      courses: [{ id: 'c1', title: '课程一', createdAt: '2026-12-21T08:00:00Z' }],
    })
    const c = buildEducationAnnouncementItems({
      courses: [{ id: 'c2', title: '课程二', createdAt: '2026-12-21T09:00:00Z' }],
    })
    expect(educationAnnouncementSignature(a)).toBe(educationAnnouncementSignature(b))
    expect(educationAnnouncementSignature(a)).not.toBe(educationAnnouncementSignature(c))
  })
})
