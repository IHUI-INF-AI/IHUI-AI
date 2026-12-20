// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 隐私脱敏占位符单测(2026-12-20 立)。
 * 钉住:规则命中(6 类敏感信息)、占位符复用与还原、消息结构(文本数组/工具参数)、
 * 流式跨帧占位符拼接与收尾 flush。
 */
import { describe, it, expect, afterEach } from 'vitest'
import { createServer } from 'node:http'
import { SECRET_RULES } from '@ihui/shared/utils/redact'
import {
  createPrivacyMaskSession,
  createPrivacyStreamUnmasker,
  isPrivacyMaskEnabled,
  PRIVACY_MASK_RULES,
  previewPrivacyMask,
  privacyMaskAdminStatus,
  privacyMaskSummary,
  PrivacyMaskSession,
} from '../relay-privacy-mask.js'

afterEach(() => {
  delete process.env.RELAY_PRIVACY_MASK
  delete process.env.RELAY_PRIVACY_MASK_CUSTOM
  delete process.env.RELAY_PRIVACY_MASK_ACTIONS
  delete process.env.RELAY_PRIVACY_MASK_ACTION
  delete process.env.RELAY_PRIVACY_MASK_NEVER
})

describe('maskText / unmaskText', () => {
  it('邮箱替换为占位符、重复出现复用同一编号、还原回原文', () => {
    const s = createPrivacyMaskSession()
    const masked = s.maskText('抄送 foo@example.com 与 foo@example.com，另发 bar@test.cn')
    expect(masked).toBe('抄送 {{EMAIL_1}} 与 {{EMAIL_1}}，另发 {{EMAIL_2}}')
    expect(s.unmaskText(masked)).toBe('抄送 foo@example.com 与 foo@example.com，另发 bar@test.cn')
    expect(s.hits).toBe(3)
    expect(s.placeholderCount).toBe(2)
    expect(s.kinds()).toEqual(['email'])
  })

  it('六类敏感信息都能命中', () => {
    const s = createPrivacyMaskSession()
    const text = [
      '手机 13800138000',
      '身份证 110101199003078515',
      '银行卡 6222020200112233445',
      'key sk-abcdefghijklmnopqrstuvwxyz123456',
      '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END RSA PRIVATE KEY-----',
      '邮箱 zhang.san@corp.com.cn',
    ].join('\n')
    const masked = s.maskText(text)
    expect(masked).toContain('{{PHONE_1}}')
    expect(masked).toContain('{{ID_CARD_1}}')
    expect(masked).toContain('{{BANK_CARD_1}}')
    expect(masked).toContain('{{API_KEY_1}}')
    expect(masked).toContain('{{PRIVATE_KEY_1}}')
    expect(masked).toContain('{{EMAIL_1}}')
    expect(masked).not.toContain('13800138000')
    expect(masked).not.toContain('sk-abcdefghijklmnopqrstuvwxyz123456')
    expect(s.unmaskText(masked)).toBe(text)
    expect(new Set(s.kinds())).toEqual(
      new Set(['phone', 'id_card', 'bank_card', 'api_key', 'private_key', 'email']),
    )
  })

  it('普通文本原样不动:短数字/无 @ 的文本/模型名', () => {
    const s = createPrivacyMaskSession()
    const text = '请用 gpt-4o 总结第 12 条，共 138 个字，时间 2026-12-20 10:00'
    expect(s.maskText(text)).toBe(text)
    expect(s.active).toBe(false)
    expect(s.hits).toBe(0)
    expect(privacyMaskSummary(s)).toBeNull()
  })

  it('还原后占位符不会误伤', () => {
    const s = createPrivacyMaskSession()
    expect(s.unmaskText('这里本来就是 {{EMAIL_9}} 占位符')).toBe('这里本来就是 {{EMAIL_9}} 占位符')
  })
})

describe('maskMessages', () => {
  it('字符串正文、多模态文本块被脱敏;image_url 原样不动', () => {
    const s = createPrivacyMaskSession()
    const msgs = [
      { role: 'system', content: '联系 admin@ihui.ai' },
      {
        role: 'user',
        content: [
          { type: 'text', text: '我手机 13912345678' },
          { type: 'image_url', image_url: { url: 'https://img.test/a.png?id=113800138000' } },
        ],
      },
    ]
    const masked = s.maskMessages(msgs)
    expect((masked[0] as { content: string }).content).toBe('联系 {{EMAIL_1}}')
    const parts = (masked[1] as { content: Array<{ type: string; text?: string; image_url?: { url: string } }> })
      .content
    expect(parts[0]?.text).toBe('我手机 {{PHONE_1}}')
    expect(parts[1]?.image_url?.url).toBe('https://img.test/a.png?id=113800138000')
    // 原消息对象未被修改
    expect((msgs[0] as { content: string }).content).toBe('联系 admin@ihui.ai')
  })

  it('assistant.tool_calls 的 arguments 也脱敏', () => {
    const s = createPrivacyMaskSession()
    const msgs = [
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          { id: 'call_1', type: 'function', function: { name: 'send', arguments: '{"to":"a@b.com"}' } },
        ],
      },
    ]
    const masked = s.maskMessages(msgs)
    const fn = (masked[0] as { tool_calls?: Array<{ function: { arguments: string } }> }).tool_calls?.[0]
      ?.function
    expect(fn?.arguments).toBe('{"to":"{{EMAIL_1}}"}')
  })
})

describe('PrivacyMaskSession.maskValue / unmaskValue', () => {
  it('深度遍历字符串并还原', () => {
    const s = createPrivacyMaskSession()
    const input = { a: 'mail: x@y.com', list: ['13800138000', 42, null] }
    const masked = s.maskValue(input)
    expect(masked).toEqual({ a: 'mail: {{EMAIL_1}}', list: ['{{PHONE_1}}', 42, null] })
    expect(s.unmaskValue(masked)).toEqual(input)
  })
})

describe('流式还原 unmaskLine', () => {
  const mkChunk = (delta: Record<string, unknown>, choiceIndex = 0): string =>
    `data: ${JSON.stringify({ id: 'c1', choices: [{ index: choiceIndex, delta }] })}\n\n`

  it('整段占位符一帧内还原', () => {
    const s = createPrivacyMaskSession()
    s.maskText('fixture a@b.com')
    const u = createPrivacyStreamUnmasker(s)
    const out = u.unmaskLine(mkChunk({ content: '请回 {{EMAIL_1}} 谢谢' }))
    expect(out).toContain('请回 a@b.com 谢谢')
    expect(out.endsWith('\n\n')).toBe(true)
    expect(u.flush()).toEqual([])
  })

  it('占位符被拆到相邻两帧时跨帧拼好再还原', () => {
    const s = createPrivacyMaskSession()
    s.maskText('fixture a@b.com')
    const u = createPrivacyStreamUnmasker(s)
    const first = u.unmaskLine(mkChunk({ content: '联系 {{EM' }))
    expect(first).not.toContain('{{EM')
    const parsedFirst = JSON.parse(first.trim().slice(5)) as {
      choices: Array<{ delta: { content: string } }>
    }
    expect(parsedFirst.choices[0]?.delta.content).toBe('联系 ')
    const second = u.unmaskLine(mkChunk({ content: 'AIL_1}} 即可' }))
    const parsedSecond = JSON.parse(second.trim().slice(5)) as {
      choices: Array<{ delta: { content: string } }>
    }
    expect(parsedSecond.choices[0]?.delta.content).toBe('a@b.com 即可')
    expect(u.flush()).toEqual([])
  })

  it('单花括号尾巴先扣留、下一帧不是占位符则原样吐出', () => {
    const s = createPrivacyMaskSession()
    s.maskText('fixture a@b.com')
    const u = createPrivacyStreamUnmasker(s)
    const first = u.unmaskLine(mkChunk({ content: 'JSON 开头 {' }))
    expect(JSON.parse(first.trim().slice(5)).choices[0].delta.content).toBe('JSON 开头 ')
    const second = u.unmaskLine(mkChunk({ content: '"k":1}' }))
    expect(JSON.parse(second.trim().slice(5)).choices[0].delta.content).toBe('{"k":1}')
  })

  it('流收尾 flush 吐出未闭合的残余;正常结束不吐', () => {
    const s = createPrivacyMaskSession()
    s.maskText('fixture a@b.com')
    const u = createPrivacyStreamUnmasker(s)
    const first = u.unmaskLine(mkChunk({ content: '尾巴 {{EM' }))
    // 已确定不是占位符的部分当帧就发走,只扣留候选占位符尾巴
    expect(JSON.parse(first.trim().slice(5)).choices[0].delta.content).toBe('尾巴 ')
    const flushed = u.flush()
    expect(flushed).toEqual([{ content: '{{EM' }])
  })

  it('tool_calls.arguments 与 reasoning_content 也走流式还原', () => {
    const s = createPrivacyMaskSession()
    s.maskText('x@y.com')
    const u = createPrivacyStreamUnmasker(s)
    const r = u.unmaskLine(mkChunk({ reasoning_content: '思考 {{EMAIL_1}}' }))
    expect(r).toContain('思考 x@y.com')
    const a1 = u.unmaskLine(
      mkChunk({ tool_calls: [{ index: 0, function: { arguments: '{"to":"{{EM' } }] }),
    )
    expect(a1).not.toContain('{{EM')
    const a2 = u.unmaskLine(
      mkChunk({ tool_calls: [{ index: 0, function: { arguments: 'AIL_1}}"}' } }] }),
    )
    const argOf = (line: string): string =>
      JSON.parse(line.trim().slice(5)).choices[0].delta.tool_calls[0].function.arguments
    expect(argOf(a1) + argOf(a2)).toBe('{"to":"x@y.com"}')
  })

  it('[DONE] 与非 data 行原样返回', () => {
    const s = createPrivacyMaskSession()
    const u = createPrivacyStreamUnmasker(s)
    expect(u.unmaskLine('data: [DONE]\n\n')).toBe('data: [DONE]\n\n')
    expect(u.unmaskLine(': ping\n\n')).toBe(': ping\n\n')
  })
})

describe('开关与审计摘要', () => {
  it('isPrivacyMaskEnabled 默认关、环境变量开启', () => {
    expect(isPrivacyMaskEnabled()).toBe(false)
    process.env.RELAY_PRIVACY_MASK = '1'
    expect(isPrivacyMaskEnabled()).toBe(true)
    process.env.RELAY_PRIVACY_MASK = 'off'
    expect(isPrivacyMaskEnabled()).toBe(false)
  })

  it('summary 带命中次数/去重数/类型', () => {
    const s = new PrivacyMaskSession()
    s.maskText('a@b.com 13800138000 a@b.com')
    expect(privacyMaskSummary(s)).toEqual({
      enabled: true,
      hits: 3,
      distinct: 2,
      kinds: ['email', 'phone'],
    })
  })
})

describe('凭据族规则单一真相源：派生自共享层 SECRET_RULES，不再本地自持', () => {
  it('共享层 SECRET_RULES 的凭据形态都能被脱敏并原样还原', () => {
    const s = createPrivacyMaskSession()
    const samples = [
      'sk_abcdefghijklmnop1234',
      'ihui_abcdefghijklmnop',
      'glpat-abcdef123456',
      'AIzaSyA1234567890abcdefghijklmnopqrstu',
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnop',
      'password=supersecret123',
      'scheme://user:pass123456@example.com',
      'Bearer abcdefghijklmnopqrstuvwxyz123456',
    ]
    for (const sample of samples) {
      const masked = s.maskText(sample)
      expect(masked).toMatch(/\{\{API_KEY_\d+\}\}/)
      expect(masked).not.toContain(sample)
      expect(s.unmaskText(masked)).toBe(sample)
    }
  })

  it('脱敏规则表里的凭据规则数与共享层 SECRET_RULES 一一对应（共享层增删自动同步）', () => {
    const derived = PRIVACY_MASK_RULES.filter(
      (r) => r.kind === 'private_key' || r.kind === 'api_key',
    )
    expect(derived).toHaveLength(SECRET_RULES.length)
    // 私钥块排最前（先整块盖私钥，再盖其余凭据）
    expect(derived[0]?.kind).toBe('private_key')
    // 共享层新增一条规则时，脱敏侧无需改代码即自动生效（按派生数组断言首条/末条均来自共享层）
    expect(derived.map((r) => r.pattern.source)).toEqual(
      expect.arrayContaining(SECRET_RULES.map((r) => r.pattern.source)),
    )
  })
})

describe('可配置策略：自定义规则 / Mask·Warn·Block / Never mask', () => {
  it('自定义规则命中生成专属占位符并可还原（tag 小写自动归一为大写）', () => {
    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([
      { tag: 'employee_id', label: '工号', pattern: 'EMP-\\d{6}' },
    ])
    const s = createPrivacyMaskSession()
    const masked = s.maskText('联系人 工号 EMP-000123，重复 EMP-000123，另一个 EMP-999999')
    expect(masked).toBe('联系人 工号 {{EMPLOYEE_ID_1}}，重复 {{EMPLOYEE_ID_1}}，另一个 {{EMPLOYEE_ID_2}}')
    expect(s.unmaskText(masked)).toContain('EMP-000123')
    expect(s.unmaskText(masked)).toContain('EMP-999999')
    expect(s.hits).toBe(3)
    expect(s.placeholderCount).toBe(2)
    expect(s.blocked).toBe(false)
  })

  it('自定义规则支持正则字面量形态 /.../ 与 flags', () => {
    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([
      { tag: 'PROJECT_CODE', label: '项目代号', pattern: '/proj-[a-z]{4}/i' },
    ])
    const s = createPrivacyMaskSession()
    expect(s.maskText('看 PROJ-ABCD 和 proj-xyzw')).toBe('看 {{PROJECT_CODE_1}} 和 {{PROJECT_CODE_2}}')
  })

  it('warn 动作：原文照发、不脱敏，只累计告警并在摘要里给出 warned', () => {
    process.env.RELAY_PRIVACY_MASK_ACTIONS = 'email:warn'
    const s = createPrivacyMaskSession()
    const text = '发到 a@b.com 和 c@d.com，手机 13800138000'
    const out = s.maskText(text)
    expect(out).toBe('发到 a@b.com 和 c@d.com，手机 {{PHONE_1}}')
    expect(s.active).toBe(true)
    expect(s.hits).toBe(1)
    expect(s.warnHits).toBe(2)
    expect(s.warnedLabels()).toEqual(['邮箱'])
    expect(s.blocked).toBe(false)
    expect(privacyMaskSummary(s)).toEqual({
      enabled: true,
      hits: 1,
      distinct: 1,
      kinds: ['phone'],
      warned: 2,
    })
  })

  it('block 动作：命中即标记 blocked，原文不被替成占位符，摘要给出 blocked', () => {
    process.env.RELAY_PRIVACY_MASK_ACTIONS = 'email:block'
    const s = createPrivacyMaskSession()
    const out = s.maskText('联系 a@b.com，手机 13800138000')
    expect(out).toContain('a@b.com')
    expect(out).toContain('{{PHONE_1}}')
    expect(s.blocked).toBe(true)
    expect(s.blockHits).toBe(1)
    expect(s.blockedLabels()).toEqual(['邮箱'])
    expect(privacyMaskSummary(s)).toEqual({
      enabled: true,
      hits: 1,
      distinct: 1,
      kinds: ['phone'],
      blocked: 1,
    })
  })

  it('全局默认动作 RELAY_PRIVACY_MASK_ACTION 对未单独配置的规则生效，自定义规则可自带动作', () => {
    process.env.RELAY_PRIVACY_MASK_ACTION = 'warn'
    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([
      { tag: 'SECRET_NOTE', label: '密级标记', pattern: '绝密', action: 'block' },
      { tag: 'EMPLOYEE_ID', pattern: 'EMP-\\d{6}', action: 'mask' },
    ])
    const s = createPrivacyMaskSession()
    const out = s.maskText('绝密 材料 EMP-000123，邮箱 a@b.com')
    expect(out).toContain('绝密')
    expect(out).toContain('{{EMPLOYEE_ID_1}}')
    expect(out).toContain('a@b.com')
    expect(s.blocked).toBe(true)
    expect(s.blockedLabels()).toEqual(['密级标记'])
    expect(s.warnHits).toBe(1)
    expect(s.warnedLabels()).toEqual(['邮箱'])
    expect(s.hits).toBe(1)
  })

  it('自定义规则的 tag 可在 RELAY_PRIVACY_MASK_ACTIONS 里被覆盖动作', () => {
    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([
      { tag: 'EMPLOYEE_ID', pattern: 'EMP-\\d{6}' },
    ])
    process.env.RELAY_PRIVACY_MASK_ACTIONS = 'EMPLOYEE_ID:block'
    const s = createPrivacyMaskSession()
    s.maskText('工号 EMP-000123')
    expect(s.blocked).toBe(true)
    expect(s.blockedLabels()).toEqual(['EMPLOYEE_ID'])
    expect(s.hits).toBe(0)
  })

  it('Never mask：命中的敏感串包含豁免字面量时不脱敏；正则豁免同样生效', () => {
    process.env.RELAY_PRIVACY_MASK_NEVER = 'aizhs.top,/@corp\\.com$/'
    const s = createPrivacyMaskSession()
    const out = s.maskText('联系 support@aizhs.top 或 li@corp.com，外部用户 foo@example.com')
    expect(out).toBe('联系 support@aizhs.top 或 li@corp.com，外部用户 {{EMAIL_1}}')
    expect(s.placeholderCount).toBe(1)
    expect(s.hits).toBe(1)
  })

  it('Never mask 字面量可让全局默认 block 放过豁免值', () => {
    process.env.RELAY_PRIVACY_MASK_ACTION = 'block'
    process.env.RELAY_PRIVACY_MASK_NEVER = '502319984@qq.com'
    const s = createPrivacyMaskSession()
    s.maskText('我的邮箱 502319984@qq.com')
    expect(s.blocked).toBe(false)
    s.maskText('别人的邮箱 other@example.com')
    expect(s.blocked).toBe(true)
  })

  it('配置非法一律抛错（fail-closed）：坏 JSON / 未知规则键 / 坏正则 / tag 与内置冲突', () => {
    process.env.RELAY_PRIVACY_MASK_CUSTOM = '{not json'
    expect(() => createPrivacyMaskSession()).toThrow()
    delete process.env.RELAY_PRIVACY_MASK_CUSTOM

    process.env.RELAY_PRIVACY_MASK_ACTIONS = 'no_such_kind:block'
    expect(() => createPrivacyMaskSession()).toThrow()
    delete process.env.RELAY_PRIVACY_MASK_ACTIONS

    process.env.RELAY_PRIVACY_MASK_ACTIONS = 'email:explode'
    expect(() => createPrivacyMaskSession()).toThrow()
    delete process.env.RELAY_PRIVACY_MASK_ACTIONS

    process.env.RELAY_PRIVACY_MASK_ACTION = 'delete'
    expect(() => createPrivacyMaskSession()).toThrow()
    delete process.env.RELAY_PRIVACY_MASK_ACTION

    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([{ tag: 'EMAIL', pattern: 'x' }])
    expect(() => createPrivacyMaskSession()).toThrow()
    delete process.env.RELAY_PRIVACY_MASK_CUSTOM

    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([{ tag: 'BAD', pattern: '(' }])
    expect(() => createPrivacyMaskSession()).toThrow()
  })

  it('自定义规则同样作用于 maskMessages 的正文与工具参数', () => {
    process.env.RELAY_PRIVACY_MASK_CUSTOM = JSON.stringify([
      { tag: 'EMPLOYEE_ID', pattern: 'EMP-\\d{6}' },
    ])
    const s = createPrivacyMaskSession()
    const masked = s.maskMessages([
      { role: 'user', content: '我的工号 EMP-000123' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [{ id: 't1', type: 'function', function: { name: 'lookup', arguments: '{"id":"EMP-000123"}' } }],
      },
    ])
    expect(masked[0]?.['content']).toBe('我的工号 {{EMPLOYEE_ID_1}}')
    const tc = (masked[1]?.['tool_calls'] as Array<Record<string, unknown>>)[0]
    const fn = tc?.['function'] as Record<string, unknown> | undefined
    expect(fn?.['arguments']).toBe('{"id":"{{EMPLOYEE_ID_1}}"}')
  })
})
async function withLocalModelServer(
  handler: (body: Record<string, unknown>) => { status?: number; body: unknown },
  fn: (url: string) => Promise<void>,
): Promise<void> {
  const server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(Buffer.from(c)))
    req.on('end', () => {
      let parsed: Record<string, unknown> = {}
      try {
        parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
      } catch {
        /* 非法体按空对象处理 */
      }
      const out = handler(parsed)
      res.statusCode = out.status ?? 200
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(out.body))
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address()
  const port = typeof addr === 'object' && addr ? addr.port : 0
  try {
    await fn(`http://127.0.0.1:${port}/v1`)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

function openAiChatResponse(content: string): { body: unknown } {
  return { body: { choices: [{ message: { role: 'assistant', content } }] } }
}

describe('本地隐私模型挖掘（规则 + 本机模型）', () => {
  it('规则先脱敏结构化信息，本地模型补充人名/地址/密码并还原；模型编造的片段不脱敏', async () => {
    let captured: Record<string, unknown> | null = null
    await withLocalModelServer(
      (body) => {
        captured = body
        return openAiChatResponse(
          '```json\n' +
            JSON.stringify({
              entities: [
                { kind: 'person', text: '张三' },
                { kind: 'address', text: '长春市朝阳区红旗街1号' },
                { kind: 'password', text: 'hunter2' },
                { kind: 'person', text: '根本不存在的人' },
              ],
            }) +
            '\n```',
        )
      },
      async (url) => {
        const env = {
          RELAY_PRIVACY_LOCAL_MODEL_URL: url,
          RELAY_PRIVACY_LOCAL_MODEL_NAME: 'qwen-local-privacy',
          RELAY_PRIVACY_LOCAL_MODEL_TIMEOUT_MS: '3000',
        }
        const s = createPrivacyMaskSession()
        const text = '请把张三的住址长春市朝阳区红旗街1号发给 foo@example.com，密码 hunter2'
        const masked = await s.maskTextAsync(text, env)
        expect(masked).toContain('{{EMAIL_1}}')
        expect(masked).toContain('{{PERSON_1}}')
        expect(masked).toContain('{{ADDRESS_1}}')
        expect(masked).toContain('{{PASSWORD_1}}')
        expect(masked).not.toContain('张三')
        expect(masked).not.toContain('hunter2')
        expect(masked).not.toContain('长春市朝阳区红旗街1号')
        expect(s.unmaskText(masked)).toBe(text)
        expect(new Set(s.kinds())).toEqual(new Set(['email', 'person', 'address', 'password']))
        expect(captured?.['model']).toBe('qwen-local-privacy')
        const streamed = captured?.['stream']
        expect(streamed).toBe(false)
      },
    )
  })

  it('maskMessagesAsync 覆盖正文数组与工具参数；本地模型返回非法 JSON 时抛错（调用方 503 fail-closed）', async () => {
    await withLocalModelServer(
      () => openAiChatResponse('{"entities":[{"kind":"person","text":"李四"}]}'),
      async (url) => {
        const env = { RELAY_PRIVACY_LOCAL_MODEL_URL: url }
        const s = createPrivacyMaskSession()
        const masked = await s.maskMessagesAsync(
          [
            { role: 'user', content: [{ type: 'text', text: '联系李四' }] },
            {
              role: 'assistant',
              content: null,
              tool_calls: [{ id: 't1', type: 'function', function: { name: 'lookup', arguments: '{"who":"李四"}' } }],
            },
          ],
          env,
        )
        expect((masked[0]?.['content'] as Array<Record<string, unknown>>)[0]?.['text']).toBe('联系{{PERSON_1}}')
        const tc = (masked[1]?.['tool_calls'] as Array<Record<string, unknown>>)[0]
        expect((tc?.['function'] as Record<string, unknown>)?.['arguments']).toBe('{"who":"{{PERSON_1}}"}')
      },
    )
    await withLocalModelServer(
      () => openAiChatResponse('这不是 JSON'),
      async (url) => {
        const s = createPrivacyMaskSession()
        await expect(
          s.maskTextAsync('联系王五', { RELAY_PRIVACY_LOCAL_MODEL_URL: url }),
        ).rejects.toThrow(/不是合法 JSON/)
        expect(s.active).toBe(false)
      },
    )
  })

  it('本地模型实体支持动作覆盖：person:block 命中后 blocked=true；未配置 URL 时完全走规则版', async () => {
    await withLocalModelServer(
      () => openAiChatResponse('{"entities":[{"kind":"person","text":"赵六"}]}'),
      async (url) => {
        const policy = {
          defaultAction: 'mask' as const,
          actions: { person: 'block' as const },
          neverLiterals: [],
          neverRegexes: [],
          customRules: [],
        }
        const s = createPrivacyMaskSession(policy)
        const out = await s.maskTextAsync('赵六的邮箱 a@b.com', { RELAY_PRIVACY_LOCAL_MODEL_URL: url })
        expect(out).toBe('赵六的邮箱 {{EMAIL_1}}')
        expect(s.blocked).toBe(true)
        expect(s.blockedLabels()).toContain('姓名')
      },
    )
    const s = createPrivacyMaskSession()
    const text = '张三发到 a@b.com'
    expect(await s.maskTextAsync(text, {})).toBe('张三发到 {{EMAIL_1}}')
  })

  it('内置上下文模型权重内嵌：默认识别条文里的人名/住址/密码/工号并可还原', async () => {
    const s = createPrivacyMaskSession()
    const text = '我叫张三，家住长春市朝阳区红旗街1号，密码是hunter2，工号EMP-9527'
    const masked = await s.maskTextAsync(text, {})
    expect(masked).toContain('{{PERSON_1}}')
    expect(masked).toContain('{{ADDRESS_1}}')
    expect(masked).toContain('{{PASSWORD_1}}')
    expect(masked).toContain('{{SENSITIVE_ENTITY_1}}')
    expect(masked).not.toContain('张三')
    expect(masked).not.toContain('hunter2')
    expect(masked).not.toContain('EMP-9527')
    expect(s.unmaskText(masked)).toBe(text)
    expect(new Set(s.kinds())).toEqual(new Set(['person', 'address', 'password', 'other']))
  })

  it('内置模型可关闭；关闭后回到纯规则版；常见疑问句不误伤', async () => {
    const s = createPrivacyMaskSession()
    expect(await s.maskTextAsync('我叫张三', { RELAY_PRIVACY_BUILTIN_MODEL: 'off' })).toBe('我叫张三')

    const q = createPrivacyMaskSession()
    const text = '地址是什么，密码是多少，联系我'
    expect(await q.maskTextAsync(text, {})).toBe(text)
  })

  it('内置模型在 maskMessagesAsync 正文数组与工具参数里同样生效', async () => {
    const s = createPrivacyMaskSession()
    const masked = await s.maskMessagesAsync(
      [
        { role: 'user', content: [{ type: 'text', text: '请把李四的住址发给收件人' }] },
        {
          role: 'assistant',
          content: null,
          tool_calls: [{ id: 't1', type: 'function', function: { name: 'lookup', arguments: '{"password":"secret99"}' } }],
        },
      ],
      {},
    )
    expect((masked[0]?.['content'] as Array<Record<string, unknown>>)[0]?.['text']).toContain('{{PERSON_1}}')
    const tc = (masked[1]?.['tool_calls'] as Array<Record<string, unknown>>)[0]
    const args = (tc?.['function'] as Record<string, unknown>)?.['arguments'] as string
    expect(args).toContain('"password":"{{PASSWORD_1}}"')
  })
})

describe('Insights › Masking 状态与 Try it', () => {
  it('状态报告内置模型/外部本机模型/策略，不泄漏 API Key 与 Never 白名单原文', () => {
    const s = privacyMaskAdminStatus({
      RELAY_PRIVACY_MASK: 'on',
      RELAY_PRIVACY_MASK_NEVER: '502319984@qq.com',
      RELAY_PRIVACY_LOCAL_MODEL_URL: 'http://127.0.0.1:9999/v1',
      RELAY_PRIVACY_LOCAL_MODEL_API_KEY: 'secret-key-xyz',
    })
    expect(s.enabled).toBe(true)
    expect(s.builtinModel.enabled).toBe(true)
    expect(s.builtinModel.version).toBeTruthy()
    expect(s.externalLocalModel).toMatchObject({ configured: true, model: 'privacy-filter', urlHost: '127.0.0.1:9999' })
    expect(s.policy?.neverLiteralCount).toBe(1)
    const json = JSON.stringify(s)
    expect(json).not.toContain('secret-key-xyz')
    expect(json).not.toContain('502319984@qq.com')
  })

  it('Try it 预览与真实请求同一套脱敏并可还原', async () => {
    const res = await previewPrivacyMask('联系 foo@example.com，我叫张三', { RELAY_PRIVACY_MASK: 'on' })
    expect(res.masked).toContain('{{EMAIL_1}}')
    expect(res.masked).toContain('{{PERSON_1}}')
    expect(res.hits).toBeGreaterThanOrEqual(2)
    expect(res.roundTripOk).toBe(true)
    expect(res.blocked).toBe(false)
  })

  it('策略非法时状态带 policyError，预览明确抛错（不静默放行）', async () => {
    const env = { RELAY_PRIVACY_MASK: 'on', RELAY_PRIVACY_MASK_CUSTOM: '{not json' }
    const s = privacyMaskAdminStatus(env)
    expect(s.policy).toBeNull()
    expect(s.policyError).toBeTruthy()
    await expect(previewPrivacyMask('任意文本', env)).rejects.toThrow()
  })
})
