// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildRepairPrompt,
  buildSpecPrompt,
  extractSpecJson,
  generateSpecWithRetry,
  parseSpecText,
  pickParsedSpec,
} from '../ai-contract'
import { validateSpec } from '../../spec/validate'

/** 一份最小但完整的合法 spec（能力全部命中内置注册表） */
const validSpec = {
  version: '1.0',
  id: 'ai.demo',
  title: { key: 'admin.aiDemo.title', fallback: 'AI 演示' },
  primaryKey: 'config_id',
  list: { capability: 'admin.configs.list' },
  columns: [
    {
      key: 'config_key',
      label: { key: 'admin.configs.colKey', fallback: '键' },
      format: 'code',
      align: 'left',
      sortable: true,
    },
  ],
  filters: [],
  form: {
    fields: [
      {
        key: 'config_key',
        label: { key: 'admin.configs.fieldKey', fallback: '键' },
        kind: 'text',
        required: true,
        mono: true,
        colSpan: 1,
      },
    ],
    createTitle: { key: 'admin.configs.createTitle', fallback: '新建' },
    editTitle: { key: 'admin.configs.editTitle', fallback: '编辑' },
    submit: { key: 'admin.configs.save', fallback: '保存' },
  },
  actions: [
    {
      id: 'create',
      label: { key: 'admin.configs.create', fallback: '新建' },
      capability: 'admin.configs.create',
    },
  ],
  texts: {
    loading: { key: 'admin.configs.loading', fallback: '加载中' },
    empty: { key: 'admin.configs.noData', fallback: '暂无数据' },
    error: { key: 'admin.configs.error', fallback: '加载失败' },
  },
  pagination: { mode: 'client', pageSize: 10 },
}

describe('extractSpecJson', () => {
  it('解析裸 JSON', () => {
    expect(extractSpecJson('{"id":"ai.demo"}')).toEqual({ id: 'ai.demo' })
  })

  it('解析 ```json 代码块', () => {
    const text = '好的，下面是结果：\n```json\n{"id":"ai.demo","version":"1.0"}\n```'
    expect(extractSpecJson(text)).toEqual({ id: 'ai.demo', version: '1.0' })
  })

  it('解析前后夹解释的 JSON', () => {
    const text = '我认为这样比较合适：{"id":"x"}，以上。'
    expect(extractSpecJson(text)).toEqual({ id: 'x' })
  })

  it('没有 JSON 时给出明确错误', () => {
    expect(() => extractSpecJson('抱歉，我无法完成这个需求')).toThrow('没有找到 JSON 对象')
  })

  it('空输出直接拒绝', () => {
    expect(() => extractSpecJson('   ')).toThrow('模型输出为空')
  })
})

describe('parseSpecText', () => {
  it('合法 JSON → 通过并带出 spec', () => {
    const parsed = parseSpecText(JSON.stringify(validSpec))
    expect(parsed.ok).toBe(true)
    expect(parsed.spec?.id).toBe('ai.demo')
    expect(parsed.errors).toEqual([])
    expect(pickParsedSpec(parsed)?.primaryKey).toBe('config_id')
  })

  it('能力 ID 不在注册表 → 校验失败', () => {
    const parsed = parseSpecText(
      JSON.stringify({ ...validSpec, list: { capability: 'evil.table.list' } }),
    )
    expect(parsed.ok).toBe(false)
    expect(parsed.errors.some((error) => error.includes('不在能力注册表内'))).toBe(true)
    expect(pickParsedSpec(parsed)).toBeNull()
  })

  it('协议版本不对 → zod 直接拦下', () => {
    const parsed = parseSpecText(JSON.stringify({ ...validSpec, version: '2.0' }))
    expect(parsed.ok).toBe(false)
    expect(parsed.errors.some((error) => error.includes('version'))).toBe(true)
  })

  it('模型输出不是 JSON → 返回错误而不是抛异常', () => {
    const parsed = parseSpecText('我不会')
    expect(parsed.ok).toBe(false)
    expect(parsed.errors[0]).toContain('没有找到 JSON 对象')
  })

  it('带 catalog 时缺 key 且无 fallback → 错误（与 validateSpec 同一口径）', () => {
    const draft = structuredClone(validSpec)
    delete (draft.title as { fallback?: string }).fallback
    const parsed = parseSpecText(JSON.stringify(draft), { catalog: {} })
    expect(parsed.ok).toBe(false)
    expect(validateSpec(draft, { catalog: {} }).ok).toBe(false)
  })

  it('transformRaw 能在校验前补字典 options，避免合法 spec 被误杀', () => {
    const draft = structuredClone(validSpec) as typeof validSpec & {
      columns: Array<Record<string, unknown>>
      form: { fields: Array<Record<string, unknown>> }
    }
    draft.columns.push({
      key: 'status',
      label: { key: 'admin.aiDemo.colStatus', fallback: '状态' },
      format: 'badge',
      align: 'left',
      sortable: false,
    })
    draft.form.fields.push({
      key: 'status',
      label: { key: 'admin.aiDemo.fieldStatus', fallback: '状态' },
      kind: 'select',
      required: false,
      colSpan: 1,
    })

    const before = parseSpecText(JSON.stringify(draft))
    expect(before.ok).toBe(false)
    expect(before.errors.join('；')).toContain('必须提供 options')

    const after = parseSpecText(JSON.stringify(draft), {}, (raw) => {
      const copy = structuredClone(raw) as typeof draft
      copy.form.fields[1]!.options = [
        {
          value: 'active',
          label: { key: 'admin.aiDemo.status.active', fallback: '启用' },
        },
      ]
      return copy
    })
    expect(after.ok).toBe(true)
    expect(after.spec?.form.fields[1]?.options?.[0]?.value).toBe('active')
  })
})

describe('prompt 构造', () => {
  it('提示词包含能力白名单、表提示与需求', () => {
    const prompt = buildSpecPrompt({
      requirement: '做一个配置管理页，按分类筛选',
      capabilities: ['admin.configs.list', 'admin.configs.create'],
      tableHint: 'sys_config(config_id, config_key, config_value)',
      extraRules: ['不要删除动作'],
    })
    expect(prompt).toContain('admin.configs.list')
    expect(prompt).toContain('sys_config(config_id')
    expect(prompt).toContain('按分类筛选')
    expect(prompt).toContain('不要删除动作')
    expect(prompt).toContain('只输出 JSON')
  })

  it('修订提示词带当前 spec 基线，并要求输出完整 JSON', () => {
    const spec = parseSpecText(JSON.stringify(validSpec)).spec
    expect(spec).not.toBeNull()
    const prompt = buildSpecPrompt({
      requirement: '只把标题 fallback 改成「修订版」，其他不动',
      currentSpec: spec!,
    })
    expect(prompt).toContain('修订基线')
    expect(prompt).toContain('"id":"ai.demo"')
    expect(prompt).toContain('修改要求')
    expect(prompt).toContain('只把标题 fallback')
    expect(prompt).toContain('完整 CrudSpec JSON')
  })

  it('修复提示词逐条编号，超限时说明省略条数', () => {
    const repair = buildRepairPrompt(
      '原始提示',
      ['字段 config_key 重复', '缺少 options', '能力不存在'],
      2,
    )
    expect(repair).toContain('1) 字段 config_key 重复')
    expect(repair).toContain('2) 缺少 options')
    expect(repair).toContain('另有 1 条')
    expect(repair).toContain('重新输出**完整** JSON')
  })
})

describe('generateSpecWithRetry', () => {
  const invalidSpec = { ...validSpec, list: { capability: 'evil.table.list' } }

  it('首次就合规 → 只调用一次', async () => {
    const complete = async () => ({
      text: JSON.stringify(validSpec),
      model: 'fake-model',
      stub: false,
    })
    const result = await generateSpecWithRetry({ requirement: '做一个配置页', complete })

    expect(result.ok).toBe(true)
    expect(result.attempts).toHaveLength(1)
    expect(result.attempts[0]!.model).toBe('fake-model')
    expect(result.model).toBe('fake-model')
    expect(result.text).toContain('"ai.demo"')
    expect(result.spec?.id).toBe('ai.demo')
  })

  it('修订调用把当前 spec 作为基线送进模型，并保留修订后的完整 spec', async () => {
    const spec = parseSpecText(JSON.stringify(validSpec)).spec!
    const revised = {
      ...validSpec,
      title: { ...validSpec.title, fallback: '修订版' },
    }
    let receivedPrompt = ''
    const complete = async (prompt: string) => {
      receivedPrompt = prompt
      return { text: JSON.stringify(revised), model: 'fake-model', stub: false }
    }
    const result = await generateSpecWithRetry({
      requirement: '只把标题 fallback 改成「修订版」',
      currentSpec: spec,
      complete,
    })

    expect(result.ok).toBe(true)
    expect(receivedPrompt).toContain('修订基线')
    expect(receivedPrompt).toContain('"id":"ai.demo"')
    expect(result.spec?.id).toBe('ai.demo')
    expect(result.spec?.title.fallback).toBe('修订版')
  })

  it('修订不能换掉 spec id / primaryKey，否则当轮判失败', async () => {
    const spec = parseSpecText(JSON.stringify(validSpec)).spec!
    const hijacked = {
      ...validSpec,
      id: 'ai.hijacked',
      primaryKey: 'other_id',
    }
    const result = await generateSpecWithRetry({
      requirement: '改个文案',
      currentSpec: spec,
      maxRepairs: 0,
      complete: async () => ({ text: JSON.stringify(hijacked), model: 'fake-model' }),
    })

    expect(result.ok).toBe(false)
    expect(result.parsed.errors.some((error) => error.includes('必须保留 id'))).toBe(true)
    expect(result.parsed.errors.some((error) => error.includes('必须保留 primaryKey'))).toBe(true)
  })

  it('首次不合规 → 第二轮带修复提示并通过', async () => {
    const prompts: string[] = []
    const replies = [JSON.stringify(invalidSpec), JSON.stringify(validSpec)]
    const complete = async (prompt: string) => {
      prompts.push(prompt)
      return { text: replies[prompts.length - 1]!, model: 'fake-model', stub: false }
    }

    const result = await generateSpecWithRetry({ requirement: '做一个配置页', complete })

    expect(result.ok).toBe(true)
    expect(result.attempts).toHaveLength(2)
    expect(result.attempts[0]!.ok).toBe(false)
    expect(result.attempts[1]!.ok).toBe(true)
    // 第二轮必须是原始提示 + 错误清单，而不是滚雪球后的长串
    expect(prompts[1]).toContain('未通过校验')
    expect(prompts[1]).toContain('不在能力注册表内')
    expect(prompts[1]!.startsWith(prompts[0]!.slice(0, 80))).toBe(true)
  })

  it('两轮修复都失败 → 共 3 次尝试后返回失败', async () => {
    let calls = 0
    const complete = async () => {
      calls += 1
      return { text: JSON.stringify(invalidSpec), model: 'fake-model', stub: false }
    }
    const result = await generateSpecWithRetry({ requirement: '做一个配置页', complete })

    expect(calls).toBe(3)
    expect(result.ok).toBe(false)
    expect(result.spec).toBeNull()
    expect(result.attempts).toHaveLength(3)
    expect(result.attempts.every((attempt) => !attempt.ok)).toBe(true)
  })

  it('maxRepairs=0 → 只调用一次，不自动修复', async () => {
    let calls = 0
    const complete = async () => {
      calls += 1
      return { text: JSON.stringify(invalidSpec), model: 'fake-model', stub: false }
    }
    const result = await generateSpecWithRetry({
      requirement: '做一个配置页',
      complete,
      maxRepairs: 0,
    })

    expect(calls).toBe(1)
    expect(result.ok).toBe(false)
  })

  it('补全本身抛错 → 原样上抛（由页面决定提示）', async () => {
    const complete = async () => {
      throw new Error('401 未登录')
    }
    await expect(generateSpecWithRetry({ requirement: '做一个配置页', complete })).rejects.toThrow(
      '401',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
