// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教育两屏「有数据但真机账号无数据」的渲染锁。
 *
 * 2026-11-29 真机验收时审核账号没有成绩/课程，页面只走空态，无法目视到
 * 成绩趋势筛选 chip 与课程卡。这里用共享屏的真实 props 渲染最小数据，
 * 把「chip 实高 >= 36dp」与「课程卡有 surface.card 底色」钉成回归断言。
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TFunction } from '@ihui/types'
import { getTokens } from '../../../theme/tokens'
import { EduDashboardScreen, type EduDashboardData } from '../../edu-dashboard/EduDashboardScreen'
import { EduGradeTrendScreen } from '../EduGradeTrendScreen'

const t = ((key: string) => key) as unknown as TFunction
const testColorScheme: 'light' | 'dark' = 'light'

/** 浏览器把 style 里的 #RRGGBB 归一成 rgb(r, g, b)，断言前同口径换算。 */
function hexToRgb(hex: string): string {
  const value = hex.replace('#', '')
  return `rgb(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)})`
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('EduGradeTrend 科目筛选(统一分类条)', () => {
  it('有成绩数据时「全部科目」走共享 CategoryMenu:视觉层高 32,hitSlop 外扩可点区', () => {
    render(
      <EduGradeTrendScreen
        t={t}
        entries={[
          {
            id: 'exam-1',
            examName: '期中考试',
            subject: '数学',
            score: 82,
            totalScore: 100,
            examDate: '2026-11-01',
          },
        ]}
        weaknesses={[]}
        selectedSubject=""
        loading={false}
        error=""
        onBack={vi.fn()}
        onRetry={vi.fn()}
        onSelectSubject={vi.fn()}
        colorScheme={testColorScheme}
      />,
    )

    const chip = screen.getByText('eduGradeTrend.allSubjects').closest('button')
    expect(chip).not.toBeNull()
    // 统一后几何由共享 CategoryInlineBar 锁定(与 web/小程序同源,守门 128):视觉层定高 32,
    // 可点区经 hitSlop=4 外扩到 40dp;不再各屏自写 minHeight 36 的本地档。
    const visual = Array.from(chip?.querySelectorAll<HTMLElement>('[style]') ?? []).find(
      (el) => el.style.height === '32px',
    )
    expect(visual).toBeTruthy()
  })

  it('无弱点数据时科目分布仍按成绩现算,副标题不暴露学生 UUID,同名考试按日期拆段', () => {
    render(
      <EduGradeTrendScreen
        t={t}
        entries={[
          {
            id: 'exam-1',
            examName: '单元测',
            subject: '数学',
            score: 90,
            totalScore: 100,
            examDate: '2026-09-20',
          },
          {
            id: 'exam-2',
            examName: '单元测',
            subject: '数学',
            score: 95,
            totalScore: 100,
            examDate: '2026-11-29',
          },
          {
            id: 'exam-3',
            examName: '单元测',
            subject: '语文',
            score: 88,
            totalScore: 100,
            examDate: '2026-09-20',
          },
        ]}
        weaknesses={[]}
        selectedSubject=""
        loading={false}
        error=""
        onBack={vi.fn()}
        onRetry={vi.fn()}
        onSelectSubject={vi.fn()}
        colorScheme={testColorScheme}
      />,
    )

    expect(screen.getByText('eduGradeTrend.subtitleAnon')).toBeTruthy()
    expect(screen.queryByText(/student-12345678/)).toBeNull()
    // weaknesses=[] 不再让「各科成绩分布」假空:数学 (90+95)/200=93%,语文 88%
    expect(screen.getByText('93%')).toBeTruthy()
    expect(screen.getByText('88%')).toBeTruthy()
    // 同名考试不同日期必须拆成两段,不能把 11-29 的 95 并到 09-20 那一段
    expect(screen.getAllByText('2026-09-20')).toHaveLength(1)
    expect(screen.getAllByText('2026-11-29')).toHaveLength(1)
  })
})

describe('EduDashboard 课程卡', () => {
  it('有最近课程时课程行带 surface.card 底色', () => {
    const data: EduDashboardData = {
      studyHours: 1,
      totalCourses: 1,
      completedCourses: 0,
      inProgressCourses: 1,
      avgProgress: 35,
      totalExams: 0,
      passedExams: 0,
      totalCerts: 0,
      recentCourses: [
        { id: 'course-1', title: '数学思维课', progress: 35, lastLearnAt: '2026-11-20' },
      ],
    }
    render(
      <EduDashboardScreen
        t={t}
        data={data}
        loading={false}
        error=""
        onRetry={vi.fn()}
        onBack={vi.fn()}
        colorScheme={testColorScheme}
      />,
    )

    const row = screen.getByText('数学思维课').closest('div')
    expect(row).not.toBeNull()
    expect(row?.style.backgroundColor).toBe(hexToRgb(getTokens(testColorScheme).surface.card))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
