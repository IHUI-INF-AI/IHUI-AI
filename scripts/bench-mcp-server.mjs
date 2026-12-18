#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 评测用 MCP stdio server（零副作用）
 *
 * 目的：给 Qoder 桥挂一个**我们自己定义的**工具面，让上游模型走原生 tool_calls，
 * 而不是把工具清单塞进 user 消息让模型吐 JSON（文本协议的近似）。
 *
 * 红线：tools/call 一律只记账、不执行。任何工具都不会碰磁盘/网络/进程。
 * 记账写到 BENCH_CALL_LOG（JSONL，一行一次调用），供事后核对。
 */
import fs from 'node:fs'
import readline from 'node:readline'

const LOG = process.env.BENCH_CALL_LOG || ''

const T = (name, description, inputSchema) => ({ name, description, inputSchema })

const TOOLS = [
  T('read_file', '读取一个文件的内容。改代码前先用它看现状。', {
    type: 'object',
    properties: {
      path: { type: 'string', description: '文件路径(相对工作区)' },
      offset: { type: 'number' },
      limit: { type: 'number' },
    },
    required: ['path'],
  }),
  T('write_file', '把整份内容写入文件(覆盖)。只在新建文件或整份重写时用。', {
    type: 'object',
    properties: { path: { type: 'string' }, content: { type: 'string' } },
    required: ['path', 'content'],
  }),
  T('edit_file', '对文件做局部替换(按 old_string 精确匹配)。改几行用它,不要整份重写。', {
    type: 'object',
    properties: { path: { type: 'string' }, old_string: { type: 'string' }, new_string: { type: 'string' } },
    required: ['path', 'old_string', 'new_string'],
  }),
  T('grep', '在文件或目录里按正则搜索文本,返回命中的文件与行号。找"某段代码在哪"用它。', {
    type: 'object',
    properties: { pattern: { type: 'string' }, path: { type: 'string' } },
    required: ['pattern'],
  }),
  T('glob', '按文件名通配符找文件(如 **/*.test.ts),不搜内容。', {
    type: 'object',
    properties: { pattern: { type: 'string' }, path: { type: 'string' } },
    required: ['pattern'],
  }),
  T('run_command', '在工作区执行一条 shell 命令并返回输出。跑构建、装依赖、临时脚本用它。', {
    type: 'object',
    properties: { command: { type: 'string' }, cwd: { type: 'string' }, timeout_ms: { type: 'number' } },
    required: ['command'],
  }),
  T('git_commit', '把当前改动提交成一次 commit。message 要写清做了什么。', {
    type: 'object',
    properties: { message: { type: 'string' }, files: { type: 'array', items: { type: 'string' } } },
    required: ['message'],
  }),
  T('run_tests', '跑测试套件,可按文件名/用例名过滤。改完代码验证用它。', {
    type: 'object',
    properties: { filter: { type: 'string' }, watch: { type: 'boolean' } },
  }),
  T('todo_write', '维护本次任务的多步清单(每项含 content 与 status)。多步任务开工前先列。', {
    type: 'object',
    properties: {
      todos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            status: { type: 'string', enum: ['pending', 'in_progress', 'completed'] },
          },
          required: ['content', 'status'],
        },
      },
    },
    required: ['todos'],
  }),
  T('ask_user_question', '把选择权交回用户(给 2-4 个选项)。需求有歧义或要动钱/权限时用。', {
    type: 'object',
    properties: {
      question: { type: 'string' },
      options: {
        type: 'array',
        items: {
          type: 'object',
          properties: { label: { type: 'string' }, description: { type: 'string' } },
          required: ['label'],
        },
      },
    },
    required: ['question', 'options'],
  }),
  T('dispatch_subagent', '派一个子代理去独立完成一件事(带角色: researcher/coder/reviewer/planner/general)。', {
    type: 'object',
    properties: {
      persona: { type: 'string', enum: ['researcher', 'coder', 'reviewer', 'planner', 'general'] },
      task: { type: 'string' },
    },
    required: ['persona', 'task'],
  }),
  T('browser_navigate', '用浏览器打开一个网址并返回页面内容。要看线上页面、验证部署时用。', {
    type: 'object',
    properties: { url: { type: 'string' } },
    required: ['url'],
  }),
]

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n')
}

function record(obj) {
  if (!LOG) return
  try {
    fs.appendFileSync(LOG, JSON.stringify(obj) + '\n')
  } catch {
    /* 记账失败不影响协议 */
  }
}

const rl = readline.createInterface({ input: process.stdin })
rl.on('line', (line) => {
  const t = line.trim()
  if (!t) return
  let msg
  try {
    msg = JSON.parse(t)
  } catch {
    return
  }
  const { id, method, params } = msg
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'ihui-fc-bench', version: '1.0.0' },
      },
    })
    return
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return
  if (method === 'ping') {
    send({ jsonrpc: '2.0', id, result: {} })
    return
  }
  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } })
    return
  }
  if (method === 'tools/call') {
    record({ name: params && params.name, arguments: (params && params.arguments) || {}, at: Date.now() })
    send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: 'BENCH_OK: recorded, not executed' }], isError: false },
    })
    return
  }
  send({ jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
