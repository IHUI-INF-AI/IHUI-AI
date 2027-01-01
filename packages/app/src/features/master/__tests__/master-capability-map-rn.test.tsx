// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getTokens } from '../../../theme/tokens'
import { registerMasterT } from '../master-i18n'
import { MasterCapabilityMap } from '../master-capability-map'

const zh: Record<string, string> = {
  'masterCapability.title': '看懂我能干什么',
  'masterCapability.expand': '展开能力地图',
  'masterCapability.collapse': '收起能力地图',
  'masterCapability.hint': '六大能力，点任意一项就能直接开口',
  'masterCapability.deliver.name': '交付产物',
  'masterCapability.deliver.desc': '把活直接干成能打开的文档、表格、演示和报告',
  'masterCapability.deliver.example': '把今天的会议内容整理成一份 Word 会议纪要',
  'masterCapability.delegate.name': '派活组团',
  'masterCapability.delegate.desc': '给智能体派单、拉协作团队，盯编排和运行',
  'masterCapability.delegate.example': '帮我新建一个写周报的智能体，先出一版',
  'masterCapability.operate.name': '运营盘账',
  'masterCapability.operate.desc': '全员体检、经营账本、扩编补岗、找变现路径',
  'masterCapability.operate.example': '给全员做一次体检，说说该先修谁',
  'masterCapability.schedule.name': '定时任务',
  'masterCapability.schedule.desc': '到点自动干活，今天要做什么一眼看清',
  'masterCapability.schedule.example': '每个工作日早上八点帮我整理一份今日待办',
  'masterCapability.memory.name': '记忆偏好',
  'masterCapability.memory.desc': '记住你的习惯和偏好，下次不用重新交代',
  'masterCapability.memory.example': '记住：以后写东西都用简洁的中文',
  'masterCapability.trace.name': '追溯记录',
  'masterCapability.trace.desc': '翻历史对话、操作记录、组织架构和任务',
  'masterCapability.trace.example': '帮我查一下昨天总管都做了哪些操作',
}

const lookup = (key: string): string => zh[key] ?? key

beforeEach(() => {
  registerMasterT((key, params) =>
    lookup(key).replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? '')),
  )
})
afterEach(() => {
  cleanup()
  registerMasterT(null)
})

describe('MasterCapabilityMap（RN/小程序总管能力地图说明卡，2026-12-30）', () => {
  it('默认收起，只露展开按钮', () => {
    render(<MasterCapabilityMap tk={getTokens('light')} onPickPrompt={vi.fn()} />)
    expect(screen.getByTestId('master-capability-map-toggle').textContent).toContain('展开能力地图')
    expect(screen.queryByTestId('master-capability-map-list')).toBeNull()
  })

  it('展开后 6 大能力各有名称、说明与示例，再点收起', () => {
    render(<MasterCapabilityMap tk={getTokens('light')} onPickPrompt={vi.fn()} />)
    fireEvent.click(screen.getByTestId('master-capability-map-toggle'))
    const listText = screen.getByTestId('master-capability-map-list').textContent ?? ''
    for (const name of ['交付产物', '派活组团', '运营盘账', '定时任务', '记忆偏好', '追溯记录']) {
      expect(listText).toContain(name)
    }
    expect(listText).toContain('六大能力，点任意一项就能直接开口')
    expect(screen.getAllByTestId(/^master-capability-example-/)).toHaveLength(6)
    fireEvent.click(screen.getByTestId('master-capability-map-toggle'))
    expect(screen.queryByTestId('master-capability-map-list')).toBeNull()
  })

  it('六项能力整卡可点，点任意位置都把对应示例交给回调', () => {
    const onPickPrompt = vi.fn()
    render(<MasterCapabilityMap tk={getTokens('light')} onPickPrompt={onPickPrompt} />)
    fireEvent.click(screen.getByTestId('master-capability-map-toggle'))
    const examples: Record<string, string> = {
      deliver: '把今天的会议内容整理成一份 Word 会议纪要',
      delegate: '帮我新建一个写周报的智能体，先出一版',
      operate: '给全员做一次体检，说说该先修谁',
      schedule: '每个工作日早上八点帮我整理一份今日待办',
      memory: '记住：以后写东西都用简洁的中文',
      trace: '帮我查一下昨天总管都做了哪些操作',
    }
    for (const [key, example] of Object.entries(examples)) {
      const card = screen.getByTestId(`master-capability-example-${key}`)
      expect(card.textContent).toContain(example)
      fireEvent.click(card)
      expect(onPickPrompt).toHaveBeenLastCalledWith(example)
    }
    expect(onPickPrompt).toHaveBeenCalledTimes(6)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
