// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  AGENT_PACK_KIND,
  AGENT_PACK_VERSION,
  AgentPackError,
  agentPackFilename,
  buildAgentPack,
  importAgentPack,
  parseAgentPack,
  pickPortableAgent,
  serializeAgentPack,
} from '../agent-pack'

const detail = {
  id: 'def-1',
  name: 'writer',
  displayName: '文案助手',
  description: '写文案',
  role: 'custom',
  systemPrompt: '你是文案助手',
  model: 'glm-4',
  temperature: 0.7,
  maxTokens: 2048,
  tools: ['web_search', 'web_search'],
  skills: [],
  concurrencyLimit: 2,
  isDispatchable: true,
  version: 3,
  isBuiltin: false,
  stats: { runs7d: 1 },
}

describe('agent-pack 智能体导出/导入', () => {
  it('只摘可携带字段，不带 id/version/stats（白名单）', () => {
    const picked = pickPortableAgent(detail)
    expect(picked).toEqual({
      name: 'writer',
      displayName: '文案助手',
      description: '写文案',
      role: 'custom',
      systemPrompt: '你是文案助手',
      model: 'glm-4',
      temperature: 0.7,
      maxTokens: 2048,
      tools: ['web_search'],
      concurrencyLimit: 2,
      isDispatchable: true,
    })
    expect(picked && 'id' in picked).toBe(false)
    expect(picked && 'version' in picked).toBe(false)
    expect(picked && 'stats' in picked).toBe(false)
  })

  it('缺名字和显示名返回 null', () => {
    expect(pickPortableAgent({ id: 'x' })).toBeNull()
  })

  it('打包 → 序列化 → 解析 往返一致', () => {
    const pack = buildAgentPack([pickPortableAgent(detail)!])
    expect(pack.kind).toBe(AGENT_PACK_KIND)
    expect(pack.version).toBe(AGENT_PACK_VERSION)
    const parsed = parseAgentPack(serializeAgentPack(pack))
    expect(parsed.agents).toEqual(pack.agents)
  })

  it('解析对坏输入逐类点名', () => {
    const codeOf = (text: string) => {
      try {
        parseAgentPack(text)
        return 'ok'
      } catch (e) {
        return e instanceof AgentPackError ? e.code : 'other'
      }
    }
    expect(codeOf('not json')).toBe('format')
    expect(codeOf('{"kind":"other","version":1,"agents":[]}')).toBe('format')
    expect(codeOf(JSON.stringify({ kind: AGENT_PACK_KIND, version: 99, agents: [] }))).toBe(
      'version',
    )
    expect(codeOf(JSON.stringify({ kind: AGENT_PACK_KIND, version: 1, agents: [] }))).toBe('empty')
    expect(
      codeOf(JSON.stringify({ kind: AGENT_PACK_KIND, version: 1, agents: [{ id: 'x' }] })),
    ).toBe('agent')
  })

  it('导入逐条新建：scope 固定 personal，单条失败不拖累整批', async () => {
    const pack = buildAgentPack([
      pickPortableAgent(detail)!,
      { name: 'fail_one', displayName: '会失败的' },
      { name: 'ok_two', displayName: '第二个成功的' },
    ])
    const bodies: Record<string, unknown>[] = []
    const receipt = await importAgentPack(pack, async (body) => {
      bodies.push(body)
      if (body.name === 'fail_one') throw new Error('重名')
      return { id: 'new' }
    })
    expect(receipt.total).toBe(3)
    expect(receipt.succeeded).toBe(2)
    expect(receipt.failed).toBe(1)
    expect(receipt.items[1]).toMatchObject({ name: '会失败的', ok: false, reason: '重名' })
    expect(bodies[0]).toMatchObject({
      scope: 'personal',
      name: 'writer',
      displayName: '文案助手',
      model: 'glm-4',
    })
    expect(bodies[0]?.id).toBeUndefined()
  })

  it('导出文件名带日期时间且是 .json', () => {
    const name = agentPackFilename(new Date(2026, 11, 19, 8, 5))
    expect(name).toBe('ihui-agents-20261219-0805.json')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
