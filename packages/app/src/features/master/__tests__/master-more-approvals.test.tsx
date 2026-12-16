// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { MasterScreen } from '../MasterScreen'

afterEach(cleanup)

describe('MasterScreen 更多菜单待确认角标', () => {
  it('宿主只传 pulse 时，待确认条数自动显示在「更多」菜单里', () => {
    render(
      <MasterScreen
        colorScheme="light"
        messages={[]}
        sending={false}
        onSend={() => {}}
        onNewSession={() => {}}
        onOpenApprovals={() => {}}
        pulse={{ active: 1, pending: 2, failed: 0 }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '更多' }))
    expect(screen.getByText('待确认 2')).toBeTruthy()
  })

  it('更多菜单按执行 / 审批与体检 / 观察与设置分组，并显示真实的今日定时与体检红灯数', () => {
    render(
      <MasterScreen
        colorScheme="light"
        messages={[]}
        sending={false}
        onSend={() => {}}
        onNewSession={() => {}}
        onRefreshAgents={() => {}}
        onOpenTasks={() => {}}
        onOpenSchedule={() => {}}
        onOpenApprovals={() => {}}
        onOpenHealth={() => {}}
        onOpenOrg={() => {}}
        todaySchedule={3}
        healthCriticalCount={2}
        pulse={{ active: 1, pending: 4, failed: 0 }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '更多' }))
    expect(screen.getByText('执行')).toBeTruthy()
    expect(screen.getByText('审批与体检')).toBeTruthy()
    expect(screen.getByText('观察与设置')).toBeTruthy()
    expect(screen.getByText('定时任务 · 今日 3')).toBeTruthy()
    expect(screen.getByText('待确认 4')).toBeTruthy()
    expect(screen.getByText('体检 2')).toBeTruthy()
    expect(screen.getByText('组织')).toBeTruthy()
  })

  it('体检红灯为 0 或读不到时不画数字冒充健康', () => {
    render(
      <MasterScreen
        colorScheme="light"
        messages={[]}
        sending={false}
        onSend={() => {}}
        onNewSession={() => {}}
        onOpenHealth={() => {}}
        healthCriticalCount={0}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '更多' }))
    expect(screen.getByText('体检')).toBeTruthy()
    expect(screen.queryByText('体检 0')).toBeNull()
  })
})
