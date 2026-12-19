// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

import { describe, expect, it } from 'vitest'

import { triageOfficialFailure } from '../src/services/official-channel/failure-triage.js'
import { runSteps, type OfficialStep } from '../src/services/official-channel/step-runner.js'

describe('官方代办失败自动分类', () => {
  it('登录失效归为需人工登录，不自动重试', () => {
    const result = triageOfficialFailure('内置浏览器里没有已登录的官方网厅页面')
    expect(result.kind).toBe('session')
    expect(result.autoRetry).toBe(false)
    expect(result.label).toBe('官方网厅登录失效')
    expect(result.displayMessage).toContain('重新登录')
  })

  it('提交前的临时网络/页面波动允许自动重试一次', () => {
    const result = triageOfficialFailure('WebSocket is not open', { committed: false })
    expect(result.kind).toBe('transient')
    expect(result.autoRetry).toBe(true)
    expect(result.displayMessage).toContain('系统会自动重试一次')
  })

  it('自动重试后仍失败时明确告知不会重复提交', () => {
    const result = triageOfficialFailure('Target closed', {
      committed: false,
      autoRetried: true,
    })
    expect(result.autoRetry).toBe(false)
    expect(result.displayMessage).toContain('已自动重试一次仍未成功')
    expect(result.displayMessage).toContain('不会重复提交')
  })

  it('已进入提交步骤后绝不自动重试，提示先核实官方结果', () => {
    const result = triageOfficialFailure('WebSocket is not open', { committed: true })
    expect(result.kind).toBe('committed')
    expect(result.autoRetry).toBe(false)
    expect(result.label).toBe('提交结果待核实')
    expect(result.displayMessage).toContain('避免重复申报')
  })

  it('官方业务限制和页面改版分别给出对应处理建议', () => {
    const business = triageOfficialFailure('存在欠费记录，请先补缴后再办理')
    expect(business.kind).toBe('business')
    expect(business.autoRetry).toBe(false)
    expect(business.displayMessage).toContain('按官方提示处理')

    const calibration = triageOfficialFailure('页面上找不到要点击的元素')
    expect(calibration.kind).toBe('calibration')
    expect(calibration.autoRetry).toBe(false)
    expect(calibration.displayMessage).toContain('预检并校准')
  })
})

function throwingSession(message: string) {
  return {
    async send() {
      return {}
    },
    async evaluate(): Promise<never> {
      throw new Error(message)
    },
  }
}

describe('步骤执行器区分提交前与提交后失败', () => {
  it('提交步骤之前的失败标记 committed=false', async () => {
    const steps: OfficialStep[] = [{ type: 'clickText', text: '选择停保原因' }]
    await expect(
      runSteps(throwingSession('WebSocket is not open') as never, steps, {}),
    ).rejects.toMatchObject({ message: 'WebSocket is not open', committed: false, stepIndex: 0 })
  })

  it('提交按钮文字或显式 commit 步骤一旦开始就标记 committed=true', async () => {
    const steps: OfficialStep[] = [{ type: 'clickText', text: '提交停保申请' }]
    await expect(
      runSteps(throwingSession('Target closed') as never, steps, {}),
    ).rejects.toMatchObject({ message: 'Target closed', committed: true, stepIndex: 0 })
  })
})