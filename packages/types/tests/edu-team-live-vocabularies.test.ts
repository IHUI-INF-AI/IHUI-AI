// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import {
  EDU_ATTENDANCE_STATUS_CODES,
  EDU_BUSINESS_LINES,
  EDU_VIDEO_COMPOSE_STEPS,
  LIVE_LIST_PUBLISHED_TABS,
  LIVE_LIST_STATUS_TABS,
  TEAM_KNOWLEDGE_KINDS,
  TEAM_MEMORY_KINDS,
  TEAM_TABS,
} from '../src/edu-team-live'

describe('教学 / 直播 / 团队跨端词表', () => {
  it('考勤状态、业务线、成片步骤顺序稳定', () => {
    expect(EDU_ATTENDANCE_STATUS_CODES).toEqual(['present', 'late', 'early', 'absent', 'leave'])
    expect(EDU_BUSINESS_LINES).toEqual([
      'after_school_care',
      'kindergarten',
      'academic',
      'ai_course',
      'other',
    ])
    expect(EDU_VIDEO_COMPOSE_STEPS).toEqual(['script', 'material', 'compose', 'subtitle'])
  })

  it('直播全量页签包含已发布三档且保持先后关系', () => {
    expect(LIVE_LIST_STATUS_TABS).toEqual(['all', 'upcoming', 'ongoing', 'ended'])
    expect(LIVE_LIST_PUBLISHED_TABS).toEqual(['all', 'ongoing', 'ended'])
    for (const tab of LIVE_LIST_PUBLISHED_TABS) {
      expect(LIVE_LIST_STATUS_TABS).toContain(tab)
    }
  })

  it('团队页签、团队记忆与团队知识类型顺序稳定', () => {
    expect(TEAM_TABS).toEqual(['all', 'direct', 'indirect'])
    expect(TEAM_MEMORY_KINDS).toEqual(['decision', 'convention', 'pitfall', 'fingerprint'])
    expect(TEAM_KNOWLEDGE_KINDS).toEqual(['memory', 'wiki', 'card'])
  })
})
