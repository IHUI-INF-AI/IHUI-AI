// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Trae 工具协议桥纯函数单测(2026-12-01 立) */
import { describe, it, expect } from 'vitest'
import {
  buildTraeToolProtocolHint,
  extractTraeFinalSummary,
  parseTraeToolCalls,
} from '../src/services/upstream-adapters/trae-tool-protocol.js'
import { flattenQuery } from '../src/services/upstream-adapters/trae-protocol.js'

const WEATHER_TOOL = {
  type: 'function',
  function: {
    name: 'get_weather',
    description: '查询指定城市天气',
    parameters: {
      type: 'object',
      properties: { city: { type: 'string' } },
      required: ['city'],
    },
  },
}

const ALLOWED = new Set(['get_weather'])

describe('Trae 工具协议桥', () => {
  it('标准双引号 JSON → tool_calls', () => {
    const calls = parseTraeToolCalls(
      '{"tool_calls":[{"name":"get_weather","arguments":{"city":"北京"}}]}',
      ALLOWED,
    )
    expect(calls).toHaveLength(1)
    expect(calls![0]!.function.name).toBe('get_weather')
    expect(JSON.parse(calls![0]!.function.arguments)).toEqual({ city: '北京' })
    expect(calls![0]!.id).toMatch(/^call_/)
  })

  it('模型常见的单引号 + 前后 prose + 代码块 → 仍能解析', () => {
    const calls = parseTraeToolCalls(
      "好的，我按协议输出：\n```json\n{'tool_calls': [{'name': 'get_weather', 'arguments': {'city': '北京'}}]}\n```",
      ALLOWED,
    )
    expect(calls).toHaveLength(1)
    expect(JSON.parse(calls![0]!.function.arguments)).toEqual({ city: '北京' })
  })

  it('无 tool_calls 包裹的裸单调用 → 解析为一条调用', () => {
    const calls = parseTraeToolCalls(
      "{'name':'get_weather','arguments':'{\"city\":\"上海\"}'}",
      ALLOWED,
    )
    expect(calls).toHaveLength(1)
    expect(JSON.parse(calls![0]!.function.arguments)).toEqual({ city: '上海' })
  })

  it('未声明的工具名 → null(不把幻觉变成真实执行)', () => {
    expect(
      parseTraeToolCalls('{"tool_calls":[{"name":"rm_rf","arguments":{}}]}', ALLOWED),
    ).toBeNull()
  })

  it('普通文本 → null', () => {
    expect(parseTraeToolCalls('北京今天晴，气温 3 到 12 度。', ALLOWED)).toBeNull()
  })

  it('提示包含函数清单、JSON 格式与"不判断函数是否存在"约束', () => {
    const hint = buildTraeToolProtocolHint([WEATHER_TOOL], undefined, false)
    expect(hint).toBeTruthy()
    expect(hint).toContain('get_weather')
    expect(hint).toContain('查询指定城市天气')
    expect(hint).toContain('{"tool_calls":[{"name":"函数名","arguments":{...}}]}')
    expect(hint).toContain('一次最多只能生成一个函数调用')
    expect(hint).toContain('不要判断函数是否已注册')
    expect(hint).toContain('禁止改用 Trae 自带的内置工具')
  })

  it('tool_choice=none → 不注入协议', () => {
    expect(buildTraeToolProtocolHint([WEATHER_TOOL], 'none', undefined)).toBeNull()
  })

  it('tool_choice=required → 强制至少一个函数调用', () => {
    const hint = buildTraeToolProtocolHint([WEATHER_TOOL], 'required', undefined)
    expect(hint).toContain('本次必须至少生成一个函数调用')
  })

  it('工具模式下客户端 system 降为任务背景，避免出现两段 System Instructions', () => {
    const text = flattenQuery(
      [
        { role: 'system', content: '必须真实调用工具' },
        { role: 'user', content: '生成清单' },
      ],
      { systemLabel: '[Task Background]' },
    )
    expect(text).toContain('[Task Background]\n必须真实调用工具')
    expect(text).not.toContain('[System Instructions]')
  })

  it('多轮回环:assistant.tool_calls 与 tool 结果进入扁平化文本', () => {
    const text = flattenQuery([
      { role: 'user', content: '查北京天气' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'call_1',
            type: 'function',
            function: { name: 'get_weather', arguments: '{"city":"北京"}' },
          },
        ],
      },
      { role: 'tool', content: '晴，3~12 度', name: 'get_weather', tool_call_id: 'call_1' },
    ])
    expect(text).toContain('[Tool Calls] get_weather({"city":"北京"})')
    expect(text).toContain('[Your Tool Result]\n(get_weather) 晴，3~12 度')
  })

  it('长任务历史超预算 → 压缩旧回环并保留首条任务锚点', () => {
    const messages: Array<Record<string, unknown>> = [
      { role: 'system', content: '系统提示' },
      { role: 'user', content: '原始任务' },
    ]
    for (let i = 0; i < 12; i++) {
      messages.push({ role: 'assistant', content: `第 ${i} 轮` })
      messages.push({
        role: 'tool',
        content: 'x'.repeat(5000),
        name: 'read_file',
        tool_call_id: `c${i}`,
      })
    }
    const text = flattenQuery(messages as never, { maxChars: 12000, toolResultMaxChars: 5000 })
    expect(text.length).toBeLessThanOrEqual(12400)
    expect(text).toContain('原始任务')
  })

  it('工具清单按参数签名压缩，不再把整段 JSON Schema 塞进 query', () => {
    const bigTool = {
      type: 'function',
      function: {
        name: 'excel_aggregate',
        description: '汇总表格',
        parameters: {
          type: 'object',
          properties: {
            file_path: { type: 'string', description: '很长的描述'.repeat(50) },
            sheet_name: { type: 'string', description: '很长的描述'.repeat(50) },
          },
          required: ['file_path'],
        },
      },
    }
    const hint = buildTraeToolProtocolHint([bigTool], undefined, false)!
    expect(hint).toContain('excel_aggregate')
    expect(hint).toContain('file_path:string*')
    expect(hint).not.toContain('很长的描述很长的描述')
  })

  it('函数调用式自然语言(kwargs) → 解析为 tool_calls', () => {
    const calls = parseTraeToolCalls(
      'grep(file_name="final_report.pdf", pattern="budget analysis")',
      new Set(['grep']),
    )
    expect(calls).toHaveLength(1)
    expect(calls![0]!.function.name).toBe('grep')
    expect(JSON.parse(calls![0]!.function.arguments)).toEqual({
      file_name: 'final_report.pdf',
      pattern: 'budget analysis',
    })
  })

  it('函数调用式单引号 + 前后说明文字 → 仍只提取显式调用', () => {
    const calls = parseTraeToolCalls(
      "好的，先查一下：grep(file_name='a.txt', pattern='hello', case_sensitive=true)",
      new Set(['grep', 'read_file']),
    )
    expect(calls).toHaveLength(1)
    expect(JSON.parse(calls![0]!.function.arguments)).toEqual({
      file_name: 'a.txt',
      pattern: 'hello',
      case_sensitive: true,
    })
  })

  it('同一 JSON 响应里的完全同参重复调用 → 只保留一条', () => {
    const calls = parseTraeToolCalls(
      '{"tool_calls":[{"name":"grep","arguments":{"file_name":"a.pdf","pattern":"x"}},{"name":"grep","arguments":{"pattern":"x","file_name":"a.pdf"}}]}',
      new Set(['grep']),
    )
    expect(calls).toHaveLength(1)
    expect(JSON.parse(calls![0]!.function.arguments)).toEqual({
      file_name: 'a.pdf',
      pattern: 'x',
    })
  })

  it('普通文本里提到函数名或参数不是合法字面量 → 不误判', () => {
    expect(
      parseTraeToolCalls('你可以调用 grep(file_name) 查看文件里的内容。', new Set(['grep'])),
    ).toBeNull()
    expect(
      parseTraeToolCalls('说明：grep(file_name=某个变量) 不是一次调用', new Set(['grep'])),
    ).toBeNull()
  })

  it('工具回执后的 {"summary","next_action"} 收尾对象 → 提取 summary 并提前收口', () => {
    const text = '{"summary":"北京今天晴，气温 3 到 12 度。","next_action":"无需继续查询"}'
    expect(extractTraeFinalSummary(text)).toBe('北京今天晴，气温 3 到 12 度。')
    // 半截 JSON（流式输出中途）必须返回 null，不能过早截断。
    expect(extractTraeFinalSummary('{"summary":"北京今天晴')).toBeNull()
  })

  it('工具调用形状不会被误认成收尾总结', () => {
    expect(
      extractTraeFinalSummary(
        '{"tool_calls":[{"name":"get_weather","arguments":{"city":"北京"}}]}',
      ),
    ).toBeNull()
    expect(extractTraeFinalSummary('{"name":"get_weather","arguments":{"city":"北京"}}')).toBeNull()
  })

  it('summary 字符串内含未转义双引号或裸换行（整段 JSON 不合法）→ 宽松提取正文', () => {
    const text = '{"summary":"他说"这是答案"，\n第二行","next_action":"结束"}'
    expect(extractTraeFinalSummary(text)).toBe('他说"这是答案"，\n第二行')
  })

  it('summary 为空但带 next_action 的收尾对象 → 保留原文，不吞输出', () => {
    const text = '{"summary":"","next_action":"请确认是否继续"}'
    expect(extractTraeFinalSummary(text)).toBe(text)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
