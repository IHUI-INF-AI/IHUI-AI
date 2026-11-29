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

describe('EduGradeTrend 筛选 chip', () => {
  it('有成绩数据时「全部科目」chip 的 minHeight 为 36dp', () => {
    render(
      <EduGradeTrendScreen
        t={t}
        studentId="student-12345678"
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
    expect(chip?.style.minHeight).toBe('36px')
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
