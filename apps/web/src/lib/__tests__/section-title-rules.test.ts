import { describe, expect, it } from 'vitest'
import {
  LEARN_SECTION_TITLE_RULES,
  STUDENT_SECTION_TITLE_RULES,
  matchSectionTitleKey,
} from '../section-title-rules'

describe('学习与学员页标题规则', () => {
  it('学习中心与课程详情', () => {
    expect(matchSectionTitleKey('/learn', LEARN_SECTION_TITLE_RULES)).toBe('learn.title')
    expect(matchSectionTitleKey('/learn/course-1/', LEARN_SECTION_TITLE_RULES)).toBe('learn.title')
  })

  it('学习专题含专题详情', () => {
    expect(matchSectionTitleKey('/learn/topic', LEARN_SECTION_TITLE_RULES)).toBe('nav.learnTopic')
    expect(matchSectionTitleKey('/learn/topic/t-1', LEARN_SECTION_TITLE_RULES)).toBe(
      'nav.learnTopic',
    )
  })

  it('今日复习、购买确认、支付确认', () => {
    expect(matchSectionTitleKey('/learn/review', LEARN_SECTION_TITLE_RULES)).toBe(
      'nav.learnDailyReview',
    )
    expect(matchSectionTitleKey('/learn/buyconfirm', LEARN_SECTION_TITLE_RULES)).toBe(
      'learn.buyConfirm',
    )
    expect(matchSectionTitleKey('/learn/payment/confirm', LEARN_SECTION_TITLE_RULES)).toBe(
      'learn.paymentConfirm',
    )
  })

  it('课程作业与课程评价', () => {
    expect(matchSectionTitleKey('/learn/c1/homework', LEARN_SECTION_TITLE_RULES)).toBe(
      'learnHomeworkPage.title',
    )
    expect(matchSectionTitleKey('/learn/c1/rate', LEARN_SECTION_TITLE_RULES)).toBe('learn.review')
  })

  it('学员中心总览', () => {
    expect(matchSectionTitleKey('/learn/me', STUDENT_SECTION_TITLE_RULES)).toBe('nav.studentCenter')
  })

  it('学员各子页', () => {
    expect(matchSectionTitleKey('/learn/me/notes/', STUDENT_SECTION_TITLE_RULES)).toBe(
      'nav.studyNotes',
    )
    expect(matchSectionTitleKey('/learn/me/my-lessons', STUDENT_SECTION_TITLE_RULES)).toBe(
      'nav.myLessons',
    )
    expect(matchSectionTitleKey('/learn/me/certificates', STUDENT_SECTION_TITLE_RULES)).toBe(
      'nav.certificates',
    )
    expect(matchSectionTitleKey('/learn/me/offline-records', STUDENT_SECTION_TITLE_RULES)).toBe(
      'nav.offlineRecords',
    )
  })

  it('非本模块路径不接管，父级学习规则不抢占我的学习', () => {
    expect(matchSectionTitleKey('/other', STUDENT_SECTION_TITLE_RULES)).toBeNull()
    expect(matchSectionTitleKey('/learn/mex', STUDENT_SECTION_TITLE_RULES)).toBeNull()
    expect(matchSectionTitleKey('/learn/me', LEARN_SECTION_TITLE_RULES)).toBeNull()
    expect(matchSectionTitleKey('/learn/me/notes', LEARN_SECTION_TITLE_RULES)).toBeNull()
  })
})
