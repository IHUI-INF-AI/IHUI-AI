// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import {
  CUSTOMER_SERVICE_PRIORITIES,
  FEEDBACK_TICKET_PRIORITIES,
  FEEDBACK_TICKET_STATUSES,
  FEEDBACK_TICKET_TYPES,
  INQUIRY_BUDGET_RANGES,
  INQUIRY_SERVICE_TYPES,
  INQUIRY_STATUSES,
  INQUIRY_TIMELINES,
  POINTS_TASK_TYPES,
  RESOURCE_TYPE_OPTIONS,
  RESOURCE_TYPES,
} from '../src/index'

describe('反馈 / 询价 / 资源 / 积分 / 客服跨端词表', () => {
  it('反馈类型、状态与优先级顺序稳定', () => {
    expect(FEEDBACK_TICKET_TYPES).toEqual(['bug', 'feature', 'improvement', 'other'])
    expect(FEEDBACK_TICKET_STATUSES).toEqual(['pending', 'reviewing', 'resolved', 'closed'])
    expect(FEEDBACK_TICKET_PRIORITIES).toEqual(['low', 'medium', 'high'])
  })

  it('商业化询价字段与状态下拉取值不变', () => {
    expect(INQUIRY_SERVICE_TYPES).toEqual([
      'deployment',
      'training',
      'custom',
      'consulting',
      'other',
    ])
    expect(INQUIRY_BUDGET_RANGES).toEqual(['under5k', '5kTo20k', '20kTo50k', 'over50k'])
    expect(INQUIRY_TIMELINES).toEqual(['urgent', 'month', 'flexible'])
    expect(INQUIRY_STATUSES).toEqual(['pending', 'contacted', 'quoted', 'won', 'lost'])
  })

  it('资源类型选项与取值逐项一致且中文名不变', () => {
    expect(RESOURCE_TYPES).toEqual(['other', 'word', 'excel', 'ppt', 'pdf', 'image', 'txt', 'file'])
    expect(RESOURCE_TYPE_OPTIONS.map((item) => item.value)).toEqual([...RESOURCE_TYPES])
    expect(RESOURCE_TYPE_OPTIONS.find((item) => item.value === 'image')?.label).toBe('图片')
  })

  it('积分任务周期与客服优先级顺序稳定', () => {
    expect(POINTS_TASK_TYPES).toEqual(['daily', 'weekly', 'newbie'])
    expect(CUSTOMER_SERVICE_PRIORITIES).toEqual(['low', 'medium', 'high', 'urgent'])
  })
})
