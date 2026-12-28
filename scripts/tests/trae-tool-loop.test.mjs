// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Trae 工具回环协议回归测试(2026-12-09 立)
// 钉住 5 条行为:system 在工具模式下保留为任务背景、Your 第二人称标签、
// 工具成功结果追加 [已生效]、失败结果不追加、assistant tool_calls 序列化。
// 运行:node --import tsx --test scripts/tests/trae-tool-loop.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flattenQuery, sanitizeToolModeSystem } from '../../apps/api/src/services/upstream-adapters/trae-protocol.ts'

const base = [
  { role: 'system', content: '你是办公助手。同一件事不要重复创建两次;创建前先核对是否已存在。' },
  { role: 'user', content: '把《销售表》更新一下' },
]

test('工具模式下 system 以 [Task Background] 保留(行为约束不丢)', () => {
  const out = flattenQuery(base, { maxChars: 32000, systemLabel: '[Task Background]' })
  assert.ok(out.includes('[Task Background]'), 'system 段必须保留并带任务背景标签')
  assert.ok(out.includes('同一件事不要重复创建两次'), '行为约束原文必须在')
})

test('assistant/tool 用第二人称标签,让模型认出自己的上一步', () => {
  const out = flattenQuery(
    [
      ...base,
      { role: 'assistant', content: '我这就更新', tool_calls: [] },
      { role: 'tool', name: 'read_document', content: '{"ok":true,"document":{"version":1}}' },
    ],
    { maxChars: 32000, systemLabel: '[Task Background]' },
  )
  assert.ok(out.includes('[Your Earlier Response]'), 'assistant 必须是 [Your Earlier Response]')
  assert.ok(out.includes('[Your Tool Result]'), 'tool 必须是 [Your Tool Result]')
  assert.ok(!out.includes('[Previous Assistant Response]'), '旧标签不得回潮')
})

test('工具成功结果(ok:true)追加 [已生效] 提示', () => {
  const out = flattenQuery(
    [
      ...base,
      {
        role: 'assistant',
        content: '',
        tool_calls: [{ function: { name: 'update_document', arguments: '{"document_id":"DOC-1"}' } }],
      },
      { role: 'tool', name: 'update_document', content: '{"ok":true,"document":{"version":2}}' },
    ],
    { maxChars: 32000, systemLabel: '[Task Background]' },
  )
  assert.ok(out.includes('[已生效]'), '成功结果必须带已生效标记')
  assert.equal((out.match(/\[已生效\]/g) || []).length, 1, '每次成功结果只标一次')
})

test('工具失败结果(ok:false)不追加剧生效)提示', () => {
  const out = flattenQuery(
    [
      ...base,
      { role: 'tool', name: 'update_document', content: '{"ok":false,"error":"not_found"}' },
    ],
    { maxChars: 32000, systemLabel: '[Task Background]' },
  )
  assert.ok(!out.includes('[已生效]'), '失败结果不得带已生效标记')
})

test('读类工具结果标 [已获取],写类标 [已生效]', () => {
  const out = flattenQuery(
    [
      ...base,
      { role: 'tool', name: 'read_document', content: '{"ok":true,"document":{"version":1}}' },
      { role: 'tool', name: 'update_document', content: '{"ok":true,"document":{"version":2}}' },
    ],
    { maxChars: 32000, systemLabel: '[Task Background]' },
  )
  assert.ok(out.includes('[已获取]'), 'read_ 类结果应标已获取')
  assert.ok(out.includes('[已生效]'), '写类结果应标已生效')
})

test('success:true 变体同样识别', () => {
  const out = flattenQuery(
    [...base, { role: 'tool', name: 'do_thing', content: '{"success":true,"id":"X"}' }],
    { maxChars: 32000, systemLabel: '[Task Background]' },
  )
  assert.ok(out.includes('[已生效]'))
})

test('assistant tool_calls 序列化为 [Tool Calls] name(args)', () => {
  const out = flattenQuery(
    [
      ...base,
      {
        role: 'assistant',
        content: '',
        tool_calls: [{ function: { name: 'create_document', arguments: '{"title":"销售表"}' } }],
      },
    ],
    { maxChars: 32000, systemLabel: '[Task Background]' },
  )
  assert.ok(out.includes('[Tool Calls] create_document('), '工具名与参数必须可见')
})

test('sanitizeToolModeSystem 过滤 native 工具指令但保留业务规则', () => {
  const raw = [
    '你是办公助手。',
    '必须真实调用工具,不能编造文件。',
    '同一件事不要重复创建两次。',
    '如果需要,可以用 Shell 或 Python 脚本。',
    '请先核对是否已存在。',
  ].join('\n')
  const out = sanitizeToolModeSystem(raw)
  assert.ok(out.includes('同一件事不要重复创建两次'), '业务规则必须保留')
  assert.ok(out.includes('请先核对是否已存在'), '业务规则必须保留')
  assert.ok(!out.includes('必须真实调用工具'), 'native 工具触发句必须过滤')
  assert.ok(!out.includes('Shell'), 'native 工具名必须过滤')
})

test('无 systemLabel 时 system 仍按 ROLE_LABELS 处理', () => {
  const out = flattenQuery([{ role: 'system', content: '规则A' }, { role: 'user', content: '任务B' }], {})
  assert.ok(out.includes('规则A'))
  assert.ok(out.includes('任务B'))
})

test('SSE 空闲看门狗:上游不发事件时抛 TraeSseIdleTimeoutError', async () => {
  const { iterateSseEvents, TraeSseIdleTimeoutError } = await import(
    '../../apps/api/src/services/upstream-adapters/trae-protocol.ts'
  )
  // 构造永不发数据的流:不 enqueue、不 close
  const body = new ReadableStream({ start() {} })
  let caught = null
  try {
    for await (const _ev of iterateSseEvents(body, { idleTimeoutMs: 300 })) {
      // 不应有任何事件
    }
  } catch (e) {
    caught = e
  }
  assert.ok(caught instanceof TraeSseIdleTimeoutError, '必须抛空闲超时错误')
  assert.ok(String(caught.message).includes('300'), '错误必须带超时毫秒数')
})

test('SSE 正常流不受看门狗误杀', async () => {
  const { iterateSseEvents } = await import(
    '../../apps/api/src/services/upstream-adapters/trae-protocol.ts'
  )
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"delta":"hi"}\n\n'))
      controller.close()
    },
  })
  const seen = []
  for await (const ev of iterateSseEvents(body, { idleTimeoutMs: 300 })) seen.push(ev)
  assert.ok(seen.length >= 1, '正常流必须产出事件')
})

test('SSE 看门狗网络级证据:真实 HTTP 长连接首块之后不再发数据,300ms 断流', async () => {
  const http = await import('node:http')
  const { iterateSseEvents, TraeSseIdleTimeoutError } = await import(
    '../../apps/api/src/services/upstream-adapters/trae-protocol.ts'
  )
  // 假上游：回响应头 + 第一块 SSE 数据，之后保持连接不发也不关（模拟上游 hang）
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
    res.write('data: {"hello":1}\n\n')
    // 之后既不 write 也不 end，连接挂着
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  const seen = []
  let caught = null
  const t0 = Date.now()
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/sse`)
    // 不 break：第一条事件消费后进入“等第二条”的空闲态，看门狗必须按 300ms 断流
    for await (const ev of iterateSseEvents(resp.body, { idleTimeoutMs: 300 })) {
      seen.push(ev)
    }
  } catch (e) {
    caught = e
  } finally {
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))
  }
  const elapsed = Date.now() - t0
  assert.ok(seen.length >= 1, '首块真实网络数据必须被解析出来')
  assert.ok(caught instanceof TraeSseIdleTimeoutError, '挂住的真实 HTTP 流必须抛空闲超时错误')
  assert.ok(String(caught.message).includes('300'), '错误必须带超时毫秒数')
  assert.ok(elapsed >= 300, `断流时间必须不早于阈值（实测 ${elapsed}ms）`)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
