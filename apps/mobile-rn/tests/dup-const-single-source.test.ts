// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '..')
const APP = path.resolve(ROOT, '../../packages/app/src/features')

const read = (p: string) => fs.readFileSync(p, 'utf8')

describe('工作流触发口径', () => {
  const src = read(path.join(APP, 'workflows/workflow-triggers.ts'))

  it('单一来源里类型 / 词条 / 选项齐备(四值真源已上收到 @ihui/types)', () => {
    expect(src).toContain(
      "import { WORKFLOW_TRIGGER_TYPES, type WorkflowTriggerType } from '@ihui/types'",
    )
    expect(src).toContain('export type WfTriggerType = WorkflowTriggerType')
    expect(src).toContain('workflowsPage.triggerManual')
    expect(src).toContain('workflowsPage.triggerWebhook')
    expect(src).toContain('export const TRIGGER_OPTIONS: WfTriggerType[] = [...WORKFLOW_TRIGGER_TYPES]')
  })

  it.each(['WorkflowListScreen.tsx', 'WorkflowDetailScreen.tsx'])(
    '%s 不再自带第二份词条/选项',
    (name) => {
      const s = read(path.join(APP, 'workflows', name))
      expect(s).not.toContain('workflowsPage.triggerManual')
      expect(s).not.toMatch(/const TRIGGER_OPTIONS/)
      expect(s).toContain("from './workflow-triggers'")
    },
  )
})

describe('素材详情字段表', () => {
  it('单一来源 10 项,顺序固定', () => {
    const s = read(path.resolve(ROOT, 'src/lib/material-detail-fields.ts'))
    const keys = [...s.matchAll(/\{ key: '(\w+)'/g)].map((m) => m[1])
    expect(keys).toEqual([
      'name',
      'displayName',
      'description',
      'status',
      'author',
      'version',
      'category',
      'createdBy',
      'createdAt',
      'updatedAt',
    ])
  })

  it.each(['ChatScreen.tsx', 'HomeScreen.tsx'])('%s 消费共享表,不再自带一份', (name) => {
    const s = read(path.resolve(ROOT, 'src/screens', name))
    expect(s).not.toMatch(/const MATERIAL_DETAIL_FIELDS/)
    expect(s).toContain("from '../lib/material-detail-fields'")
  })
})

describe('模型默认参数', () => {
  it('HomeScreen 不再自带第二份 DEFAULT_MODEL_CONFIG', () => {
    const s = read(path.resolve(ROOT, 'src/screens/HomeScreen.tsx'))
    expect(s).not.toMatch(/const DEFAULT_MODEL_CONFIG/)
    expect(s).toContain("from '../lib/model-config'")
  })

  it('lib 仍是唯一出口', () => {
    const s = read(path.resolve(ROOT, 'src/lib/model-config.ts'))
    expect(s).toContain('export const DEFAULT_MODEL_CONFIG')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
