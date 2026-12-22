import { describe, expect, it } from 'vitest'

import {
  buildMasterChatBody,
  buildMasterChatPayload,
  buildMasterPageContextLine,
  createSseFrameParser,
  INITIAL_MASTER_TURN_STATE,
  masterTurnFinished,
  masterTurnText,
  parseMasterSseEvent,
  parseSseFrame,
  projectMasterHistory,
  reduceMasterTurn,
  toMasterToolCalls,
  type MasterSseEvent,
} from '../chat'

describe('总管请求体跨端同源', () => {
  it('只带非空字段，auto 模型不落请求体', () => {
    expect(
      buildMasterChatPayload({
        message: '帮我查一下',
        sessionId: 's-1',
        masterName: '总管',
        model: 'auto',
        pageContext: { pageName: '资讯台', pathname: '/news', heading: '今日头条' },
      }),
    ).toEqual({
      message: '帮我查一下',
      session_id: 's-1',
      master_name: '总管',
      page_context: '当前页面：资讯台（/news）\n页面标题：今日头条',
    })
  })

  it('显式模型与附件正文原样带上；空会话/空上下文不出现', () => {
    const text = buildMasterChatBody({
      message: '读这份 PDF',
      sessionId: null,
      masterName: 'Supervisor',
      attachmentContext: '【附件:report.pdf】\n正文',
      model: 'strong',
    })
    expect(JSON.parse(text)).toEqual({
      message: '读这份 PDF',
      master_name: 'Supervisor',
      attachment_context: '【附件:report.pdf】\n正文',
      model: 'strong',
    })
  })

  it('页面坐标省略空标题与空提示行', () => {
    expect(
      buildMasterPageContextLine({ pageName: '首页', pathname: '/', heading: '', alert: null }),
    ).toBe('当前页面：首页（/）')
    expect(
      buildMasterPageContextLine({
        pageName: '首页',
        pathname: '/',
        heading: '工作台',
        alert: '待审批 1',
      }),
    ).toBe('当前页面：首页（/）\n页面标题：工作台\n页面提示：待审批 1')
  })
})

describe('工具卡与历史回放同源', () => {
  it('工具记录折成 Web/RN 共用工具卡形状', () => {
    expect(
      toMasterToolCalls([
        {
          tool: 'agent_ops',
          arguments: { task: '写日报' },
          result: 'ok',
          ok: true,
          duration_ms: 1200,
        },
        { tool: 'master_memory', ok: false },
      ]),
    ).toEqual([
      {
        id: 'master-tool-0-agent_ops',
        toolName: 'agent_ops',
        args: { task: '写日报' },
        result: 'ok',
        status: 'success',
        isError: false,
        iteration: 1,
        durationMs: 1200,
        serverSource: 'builtin',
      },
      {
        id: 'master-tool-1-master_memory',
        toolName: 'master_memory',
        args: {},
        result: undefined,
        status: 'error',
        isError: true,
        iteration: 2,
        durationMs: undefined,
        serverSource: 'builtin',
      },
    ])
  })

  it('历史回放只认 user/assistant，时间非法时为 null', () => {
    expect(
      projectMasterHistory([
        { role: 'system', content: '忽略' },
        { role: 'user', content: '你好', created_at: '2026-12-22T01:00:00.000Z' },
        {
          role: 'assistant',
          content: '在的',
          created_at: 'not-a-date',
          tool_calls: [{ tool: 'agent_ops', ok: true }],
        },
      ]),
    ).toEqual([
      {
        role: 'user',
        content: '你好',
        createdAt: Date.parse('2026-12-22T01:00:00.000Z'),
        toolCalls: [],
      },
      {
        role: 'assistant',
        content: '在的',
        createdAt: null,
        toolCalls: [
          {
            id: 'master-tool-0-agent_ops',
            toolName: 'agent_ops',
            args: {},
            result: undefined,
            status: 'success',
            isError: false,
            iteration: 1,
            durationMs: undefined,
            serverSource: 'builtin',
          },
        ],
      },
    ])
  })
})

describe('总管 SSE 帧切分与事件解码同源', () => {
  it('逐块喂入可以跨 chunk 还原因 \\r\\n 分帧的 token', () => {
    const events: MasterSseEvent[] = []
    const feed = createSseFrameParser((frame) => {
      const parsed = parseMasterSseEvent(frame.name, frame.data)
      if (parsed) events.push(parsed)
    })
    feed('event: token\r\ndata: {"te')
    feed('xt":"中"}\r\n\r\nevent: stage\ndata: {"stage":"tool_call","tools":["agent_ops"]}\n\n')
    expect(events).toEqual([
      { type: 'token', text: '中' },
      { type: 'stage', stage: 'tool_call', tools: ['agent_ops'] },
    ])
  })

  it('坏 JSON 与未知事件都返回 null，不抛错', () => {
    expect(parseMasterSseEvent('token', '{"text":坏掉的}')).toBeNull()
    expect(parseMasterSseEvent('token', '')).toBeNull()
    expect(parseMasterSseEvent('heartbeat', '{"ok":true}')).toBeNull()
  })

  it('error 帧缺 message 时用调用方给的中文兜底', () => {
    expect(parseMasterSseEvent('error', '{}', '流式失败')).toEqual({
      type: 'error',
      message: '流式失败',
    })
    expect(parseMasterSseEvent('error', '{"message":"额度不足"}', '流式失败')).toEqual({
      type: 'error',
      message: '额度不足',
    })
  })

  it('parseSseFrame 不认注释帧与无 data 帧', () => {
    expect(parseSseFrame(': ping')).toBeNull()
    expect(parseSseFrame('event: token\ndata: {"text":"ok"}')).toEqual({
      name: 'token',
      data: '{"text":"ok"}',
    })
  })
})

describe('一轮对话的状态推进同源', () => {
  it('过渡语 → 工具阶段 → 答案累积；final 以权威正文覆盖', () => {
    let state = reduceMasterTurn(INITIAL_MASTER_TURN_STATE, { type: 'token', text: '我看看' })
    expect(masterTurnText(state, '无内容')).toBe('我看看')
    state = reduceMasterTurn(state, { type: 'stage', stage: 'tool_call', tools: ['agent_ops'] })
    expect(state.phase).toBe('tool')
    state = reduceMasterTurn(state, { type: 'token', text: '答案一' })
    expect(state.phase).toBe('answer')
    state = reduceMasterTurn(state, { type: 'token', text: '答案二' })
    expect(masterTurnText(state, '无内容')).toBe('答案一答案二')
    expect(masterTurnFinished(state)).toBe(false)
    state = reduceMasterTurn(state, {
      type: 'final',
      reply: { final_response: '权威答案', session_id: 's-new', memory_distilled: null },
    })
    expect(masterTurnFinished(state)).toBe(true)
    expect(masterTurnText(state, '无内容')).toBe('权威答案')
    expect(state.sessionId).toBe('s-new')
    expect(state.hasMemory).toBe(true)
    expect(state.memory).toBeNull()
  })

  it('final 无正文时退回调用方兜底文案', () => {
    const state = reduceMasterTurn(INITIAL_MASTER_TURN_STATE, {
      type: 'final',
      reply: { final_response: '' },
    })
    expect(masterTurnText(state, '（总管没有返回文本）')).toBe('（总管没有返回文本）')
    expect(state.hasMemory).toBe(false)
  })

  it('error 帧记录错误正文，不污染答案', () => {
    const state = reduceMasterTurn(INITIAL_MASTER_TURN_STATE, {
      type: 'error',
      message: '额度不足',
    })
    expect(state.error).toBe('额度不足')
    expect(masterTurnText(state, '无内容')).toBe('')
  })
})
