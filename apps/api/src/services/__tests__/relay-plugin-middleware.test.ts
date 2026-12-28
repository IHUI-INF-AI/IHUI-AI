// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关插件 JS 中间件单测（2026-12-20 立，对标 Magpie 网关中间件 onRequest / onEvent / onResponse）。
 *
 * 钉住：总开关解析、目录加载（排序/跳过非法/下划线停用）、三钩子执行链、
 * 协议字段保护（stream 不可改、messages 不可改坏、model 必须合法）、
 * 单插件失败保留快照不拖垮后续插件。
 */
import { afterAll, describe, it, expect, vi } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import {
  isRelayPluginMiddlewareEnabled,
  loadMiddlewarePluginsFromDir,
  MiddlewareRejectError,
  runAccountMiddleware,
  runEventMiddleware,
  runProviderMiddleware,
  runRequestMiddleware,
  runResponseMiddleware,
  updatePluginState,
  type RelayMiddlewarePlugin,
  type RelayMiddlewareRequest,
} from '../relay-plugin-middleware.js'

const tmpDirs: string[] = []
function makeTmpDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'ihui-relay-mw-'))
  tmpDirs.push(dir)
  return dir
}

afterAll(() => {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true })
})

function baseRequest(overrides: Partial<RelayMiddlewareRequest> = {}): RelayMiddlewareRequest {
  return {
    body: { model: 'deepseek-v3', messages: [{ role: 'user', content: '你好' }], stream: false },
    model: 'deepseek-v3',
    endpoint: 'chat',
    userId: 'u-1',
    stream: false,
    ...overrides,
  }
}

describe('isRelayPluginMiddlewareEnabled', () => {
  it('默认关闭，1/true/on/yes 打开', () => {
    const prev = process.env['RELAY_PLUGIN_MIDDLEWARE']
    try {
      delete process.env['RELAY_PLUGIN_MIDDLEWARE']
      expect(isRelayPluginMiddlewareEnabled()).toBe(false)
      process.env['RELAY_PLUGIN_MIDDLEWARE'] = 'off'
      expect(isRelayPluginMiddlewareEnabled()).toBe(false)
      for (const v of ['1', 'true', 'ON', 'yes']) {
        process.env['RELAY_PLUGIN_MIDDLEWARE'] = v
        expect(isRelayPluginMiddlewareEnabled()).toBe(true)
      }
    } finally {
      if (prev === undefined) delete process.env['RELAY_PLUGIN_MIDDLEWARE']
      else process.env['RELAY_PLUGIN_MIDDLEWARE'] = prev
    }
  })
})

describe('loadMiddlewarePluginsFromDir', () => {
  it('按文件名升序加载、忽略下划线与非法导出、加载失败只跳过', async () => {
    const dir = makeTmpDir()
    writeFileSync(
      path.join(dir, '20-b.mjs'),
      'export default { name: "b", onRequest(ctx: any) { ctx.body.injected = "b" } }\n',
    )
    writeFileSync(
      path.join(dir, '10-a.mjs'),
      'export default { onRequest(ctx: any) { ctx.body.injected = "a" } }\n',
    )
    writeFileSync(
      path.join(dir, '_disabled.mjs'),
      'export default { onRequest() { throw new Error("x") } }\n',
    )
    writeFileSync(path.join(dir, '30-bad.mjs'), 'export default 42\n')
    writeFileSync(path.join(dir, '40-broken.mjs'), 'export default {{{ syntax error\n')
    writeFileSync(path.join(dir, 'notes.txt'), 'ignored\n')

    const plugins = await loadMiddlewarePluginsFromDir(dir)
    expect(plugins.map((p) => p.name)).toEqual(['10-a', 'b'])

    const out = await runRequestMiddleware(baseRequest(), plugins)
    expect(out.value.body['injected']).toBe('b')
    expect(out.applied).toEqual(['10-a', 'b'])
  })

  it('目录不存在返回空数组', async () => {
    expect(await loadMiddlewarePluginsFromDir(path.join(tmpdir(), 'ihui-no-such-dir-xyz'))).toEqual(
      [],
    )
  })

  it('支持 npm/Bun 插件包：子目录 package.json 入口、工厂函数与 node_modules 声明包', async () => {
    const dir = makeTmpDir()
    // 1) 直接子目录插件包：magpie.entry 指向工厂函数模块
    const pkgDir = path.join(dir, 'dir-pkg')
    mkdirSync(path.join(pkgDir, 'dist'), { recursive: true })
    writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({
        name: 'dir-pkg',
        magpie: { entry: './dist/plugin.mjs' },
        main: './ignored.mjs',
      }),
    )
    writeFileSync(
      path.join(pkgDir, 'dist', 'plugin.mjs'),
      'export default async () => ({ name: "pkg-factory", onRequest(ctx: any) { ctx.body.fromPkg = true } })\n',
    )
    // 2) node_modules 内声明 magpie 的包
    const nmPkg = path.join(dir, 'node_modules', 'magpie-plugin-demo')
    mkdirSync(path.join(nmPkg, 'lib'), { recursive: true })
    writeFileSync(
      path.join(nmPkg, 'package.json'),
      JSON.stringify({
        name: 'magpie-plugin-demo',
        main: 'lib/index.js',
        magpie: { name: 'nm-plugin' },
      }),
    )
    writeFileSync(
      path.join(nmPkg, 'lib', 'index.js'),
      'export default { onRequest(ctx: any) { ctx.body.fromNm = true } }\n',
    )
    // 3) node_modules 内未声明的普通依赖不应被加载
    const normalPkg = path.join(dir, 'node_modules', 'some-lib')
    mkdirSync(normalPkg, { recursive: true })
    writeFileSync(
      path.join(normalPkg, 'package.json'),
      JSON.stringify({ name: 'some-lib', main: 'index.js' }),
    )
    writeFileSync(
      path.join(normalPkg, 'index.js'),
      'export default { name: "normal", onRequest(ctx: any) { ctx.body.bad = true } }\n',
    )

    const plugins = await loadMiddlewarePluginsFromDir(dir)
    expect(plugins.map((p) => p.name)).toEqual(['pkg-factory', 'nm-plugin'])
    const out = await runRequestMiddleware(baseRequest(), plugins)
    expect(out.value.body['fromPkg']).toBe(true)
    expect(out.value.body['fromNm']).toBe(true)
    expect(out.value.body['bad']).toBeUndefined()
  })
})

describe('runRequestMiddleware', () => {
  it('无插件时原样返回同一个对象（零开销）', async () => {
    const input = baseRequest()
    const out = await runRequestMiddleware(input, [])
    expect(out.value).toBe(input)
    expect(out.applied).toEqual([])
    expect(out.errors).toEqual([])
  })

  it('插件可就地修改 body 并改写模型，也可通过返回值生效', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'system-prompt',
        onRequest(ctx: any) {
          const messages = ctx.body['messages'] as Array<Record<string, unknown>>
          messages.unshift({ role: 'system', content: '你是 IHUI 助手' })
        },
      },
      {
        name: 'param-override',
        onRequest() {
          return { body: { ...baseRequest().body, temperature: 0.2 }, model: 'cheap-model' }
        },
      },
    ]
    const out = await runRequestMiddleware(baseRequest(), plugins)
    expect(out.applied).toEqual(['system-prompt', 'param-override'])
    expect(out.errors).toEqual([])
    expect(out.value.body['temperature']).toBe(0.2)
    expect(out.value.model).toBe('cheap-model')
    expect(out.value.body['model']).toBe('cheap-model')
  })

  it('插件抛错保留该插件执行前快照，后续插件继续执行', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'broken',
        onRequest(ctx: any) {
          ctx.body['dirty'] = true
          throw new Error('boom')
        },
      },
      {
        name: 'ok',
        onRequest(ctx: any) {
          ctx.body['ok'] = true
        },
      },
    ]
    const out = await runRequestMiddleware(baseRequest(), plugins)
    expect(out.value.body['dirty']).toBeUndefined()
    expect(out.value.body['ok']).toBe(true)
    expect(out.applied).toEqual(['ok'])
    expect(out.errors).toHaveLength(1)
    expect(out.errors[0]).toContain('broken: boom')
  })

  it('body 被改成非对象 / messages 被改坏 / model 非法都拒绝并回滚', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'bad-body',
        onRequest: () => ({ body: 'oops' as unknown as Record<string, unknown> }),
      },
      {
        name: 'bad-messages',
        onRequest(ctx: any) {
          ctx.body['messages'] = 'not-array'
        },
      },
      { name: 'bad-model', onRequest: () => ({ model: '   ' }) },
    ]
    const out = await runRequestMiddleware(baseRequest(), plugins)
    expect(out.applied).toEqual([])
    expect(out.errors).toHaveLength(3)
    expect(out.value.body['messages']).toEqual([{ role: 'user', content: '你好' }])
    expect(out.value.model).toBe('deepseek-v3')
    expect(out.value.body['model']).toBe('deepseek-v3')
  })

  it('stream 字段受保护：插件改不动，保持调用方原语义', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'stream-flip',
        onRequest(ctx: any) {
          ctx.body['stream'] = !ctx.body['stream']
        },
      },
    ]
    const out = await runRequestMiddleware(baseRequest({ stream: false }), plugins)
    expect(out.value.body['stream']).toBe(false)
    const out2 = await runRequestMiddleware(
      baseRequest({ stream: true, body: { model: 'm', messages: [], stream: true } }),
      plugins,
    )
    expect(out2.value.body['stream']).toBe(true)
  })

  it('不污染调用方传入的原始 body', async () => {
    const input = baseRequest()
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'mut',
        onRequest(ctx: any) {
          ctx.body['extra'] = 1
        },
      },
    ]
    const out = await runRequestMiddleware(input, plugins)
    expect(out.value.body['extra']).toBe(1)
    expect(input.body['extra']).toBeUndefined()
  })
})

describe('runResponseMiddleware', () => {
  it('改写回包 JSON 生效，抛错保留原回包', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'footer',
        onResponse(ctx: any) {
          const json = ctx.json as Record<string, unknown>
          const choices = json['choices'] as Array<Record<string, unknown>>
          const first = choices[0]
          if (first) first['finish_reason'] = 'stop'
          json['pluginNote'] = 'ok'
        },
      },
      {
        name: 'thrower',
        onResponse() {
          throw new Error('nope')
        },
      },
    ]
    const input = {
      json: { id: 'c1', choices: [{ finish_reason: 'length' }], model: 'x' },
      model: 'x',
      endpoint: 'chat',
    }
    const out = await runResponseMiddleware(input, plugins)
    const json = out.value.json as Record<string, unknown>
    expect(json['pluginNote']).toBe('ok')
    expect((json['choices'] as Array<Record<string, unknown>>)[0]?.['finish_reason']).toBe('stop')
    expect(out.applied).toEqual(['footer'])
    expect(out.errors[0]).toContain('thrower: nope')
    expect((input.json.choices[0] as Record<string, unknown>)['finish_reason']).toBe('length')
  })
})

describe('runEventMiddleware', () => {
  it('返回 null 丢弃事件；返回对象替换事件；无返回值保持原事件', async () => {
    const drop: RelayMiddlewarePlugin[] = [{ name: 'drop', onEvent: () => null }]
    const dropped = await runEventMiddleware({ delta: 'hi' }, { model: 'm' }, drop)
    expect(dropped.dropped).toBe(true)
    expect(dropped.event).toBeNull()

    const rewrite: RelayMiddlewarePlugin[] = [
      { name: 'tag', onEvent: (evt) => ({ ...evt, tagged: true }) },
      { name: 'noop', onEvent: () => undefined },
    ]
    const kept = await runEventMiddleware({ delta: 'hi' }, { model: 'm' }, rewrite)
    expect(kept.dropped).toBe(false)
    expect(kept.event).toEqual({ delta: 'hi', tagged: true })
    expect(kept.applied).toEqual(['tag', 'noop'])
  })

  it('钩子抛错或返回非对象时保留原事件并记录错误', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      { name: 'bad', onEvent: () => ({ bad: true }) },
      {
        name: 'throw',
        onEvent() {
          throw new Error('x')
        },
      },
    ]
    const out = await runEventMiddleware({ delta: 1 }, {}, plugins)
    expect(out.event).toEqual({ bad: true })
    expect(out.errors[0]).toContain('throw: x')

    const invalid: RelayMiddlewarePlugin[] = [
      { name: 'str', onEvent: () => 'oops' as unknown as Record<string, unknown> },
    ]
    const out2 = await runEventMiddleware({ delta: 1 }, {}, invalid)
    expect(out2.event).toEqual({ delta: 1 })
    expect(out2.errors[0]).toContain('str:')
  })
})

describe('Magpie 兼容签名与 onProvider / onAccount 钩子', () => {
  it('onRequest(body, ctx) / onResponse(body, ctx) 双参数签名可用且保留协议保护', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'magpie-req',
        onRequest(body, ctx) {
          expect(ctx['endpoint']).toBe('chat')
          body['model'] = 'deepseek-v4'
          body['messages'] = [{ role: 'user', content: 'rewritten' }]
          body['stream'] = true
          return body
        },
        onResponse(body, ctx) {
          expect(ctx['model']).toBe('deepseek-v4')
          return { ...(body as Record<string, unknown>), patched: true }
        },
      },
    ]
    const req = await runRequestMiddleware(baseRequest(), plugins)
    expect(req.errors).toEqual([])
    expect(req.value.model).toBe('deepseek-v4')
    expect(req.value.body['stream']).toBe(false)
    expect(req.value.body['messages']).toEqual([{ role: 'user', content: 'rewritten' }])
    const res = await runResponseMiddleware(
      { json: { id: 'c1', model: 'deepseek-v4' }, model: 'deepseek-v4', endpoint: 'chat' },
      plugins,
    )
    expect(res.errors).toEqual([])
    expect((res.value.json as Record<string, unknown>)['patched']).toBe(true)
  })

  it('onProvider 逐候选拿到 body 与 provider 信息；非法改写回滚原快照', async () => {
    const plugins: RelayMiddlewarePlugin[] = [
      {
        name: 'provider-tag',
        onProvider(body, ctx: any) {
          const provider = ctx['provider'] as Record<string, unknown>
          expect(provider['id']).toBe('openai')
          expect(provider['origin']).toBe('https://api.openai.test')
          body['model'] = 'gpt-provider-model'
          body['injected'] = ctx['state'] ?? null
          return body
        },
      },
      {
        name: 'bad-provider',
        onProvider(body) {
          body['messages'] = 'not-array'
          return body
        },
      },
    ]
    const out = await runProviderMiddleware(
      { model: 'gpt-x', messages: [{ role: 'user', content: 'hi' }] },
      {
        provider: { id: 'openai', model: 'gpt-x', origin: 'https://api.openai.test' },
        model: 'gpt-x',
        endpoint: 'chat',
        state: { asked: 'gpt-x' },
      },
      plugins,
    )
    expect(out.value['model']).toBe('gpt-provider-model')
    expect(out.value['messages']).toEqual([{ role: 'user', content: 'hi' }])
    expect(out.value['injected']).toEqual({ asked: 'gpt-x' })
    expect(out.applied).toEqual(['provider-tag'])
    expect(out.errors[0]).toContain('bad-provider')
  })

  it('onAccount 可跳过指定账号；ctx.reject 抛出可控拒绝', async () => {
    const skipPlugins: RelayMiddlewarePlugin[] = [
      {
        name: 'skip-ref',
        onAccount(account) {
          return account['ref'] === 'bad-key' ? { ...account, skip: true } : account
        },
      },
    ]
    const skipped = await runAccountMiddleware({ ref: 'bad-key' }, { model: 'm' }, skipPlugins)
    expect(skipped.skip).toBe(true)
    const kept = await runAccountMiddleware({ ref: 'good-key' }, { model: 'm' }, skipPlugins)
    expect(kept.skip).toBe(false)

    const rejectPlugins: RelayMiddlewarePlugin[] = [
      {
        name: 'reject-account',
        onAccount(account, ctx) {
          if (account['ref'] === 'blocked') {
            const reject = ctx['reject'] as (status: number, message: string) => never
            reject(403, 'blocked by test')
          }
        },
      },
    ]
    await expect(
      runAccountMiddleware({ ref: 'blocked' }, { model: 'm' }, rejectPlugins),
    ).rejects.toMatchObject({
      name: 'MiddlewareRejectError',
      status: 403,
      message: 'blocked by test',
    })
    await expect(
      runProviderMiddleware(
        { model: 'm', messages: [] },
        { provider: { id: 'p' }, endpoint: 'chat' },
        [
          {
            name: 'reject-provider',
            onProvider(_body, ctx: any) {
              const reject = ctx['reject'] as (status: number, message: string) => never
              reject(429, 'slow down')
            },
          },
        ],
      ),
    ).rejects.toBeInstanceOf(MiddlewareRejectError)
  })
})

describe('plugins.json 启停与 options', () => {
  it('停用插件不加载，启用插件在各钩子 ctx.options 收到配置', async () => {
    const dir = makeTmpDir()
    const stateDir = makeTmpDir()
    const stateFile = path.join(stateDir, 'plugins.json')
    const prevDir = process.env['RELAY_PLUGIN_DIR']
    const prevState = process.env['RELAY_PLUGIN_STATE_CONFIG']
    try {
      process.env['RELAY_PLUGIN_DIR'] = dir
      process.env['RELAY_PLUGIN_STATE_CONFIG'] = stateFile
      writeFileSync(
        path.join(dir, 'off.mjs'),
        'export default { name: "off", onRequest(ctx: any) { ctx.body.off = true } }\n',
      )
      writeFileSync(
        path.join(dir, 'on.mjs'),
        [
          'export default {',
          '  name: "on",',
          '  onRequest(body, ctx) { if (ctx.options.tag) body.tag = ctx.options.tag },',
          '  onProvider(_body, ctx: any) { body.providerTag = ctx.options.tag },',
          '  onEvent(ev, ctx) { ev.eventTag = ctx.options.tag; return ev },',
          '}',
        ].join('\n'),
      )
      writeFileSync(
        stateFile,
        JSON.stringify({
          plugins: { off: { enabled: false }, on: { enabled: true, options: { tag: 'vip' } } },
        }),
      )

      const plugins = await loadMiddlewarePluginsFromDir(dir)
      expect(plugins.map((p) => p.name)).toEqual(['on'])
      expect(plugins[0]?.options).toEqual({ tag: 'vip' })

      const req = await runRequestMiddleware(baseRequest(), plugins)
      expect(req.value.body['tag']).toBe('vip')
      expect(req.value.body['off']).toBeUndefined()

      const prov = await runProviderMiddleware(
        { model: 'm', messages: [] },
        { provider: { id: 'p' }, endpoint: 'chat' },
        plugins,
      )
      expect(prov.value['providerTag']).toBe('vip')

      const ev = await runEventMiddleware({ delta: 'x' }, {}, plugins)
      expect(ev.event?.['eventTag']).toBe('vip')
    } finally {
      if (prevDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
      else process.env['RELAY_PLUGIN_DIR'] = prevDir
      if (prevState === undefined) delete process.env['RELAY_PLUGIN_STATE_CONFIG']
      else process.env['RELAY_PLUGIN_STATE_CONFIG'] = prevState
    }
  })
})

describe('事件过滤与钩子超时', () => {
  it('events 只处理声明类型；事件/请求钩子超时按故障回滚', async () => {
    const dir = makeTmpDir()
    const prevDir = process.env['RELAY_PLUGIN_DIR']
    const prevState = process.env['RELAY_PLUGIN_STATE_CONFIG']
    const prevEventMs = process.env['RELAY_PLUGIN_EVENT_TIMEOUT_MS']
    const prevHookMs = process.env['RELAY_PLUGIN_HOOK_TIMEOUT_MS']
    try {
      process.env['RELAY_PLUGIN_DIR'] = dir
      process.env['RELAY_PLUGIN_STATE_CONFIG'] = path.join(makeTmpDir(), 'plugins.json')
      writeFileSync(
        path.join(dir, 'filter.mjs'),
        [
          'export const events = ["message_start"]',
          'export default { name: "evt-filter", onEvent(ev) { ev.touched = true; return ev } }',
        ].join('\n'),
      )
      const plugins = await loadMiddlewarePluginsFromDir(dir)
      expect(plugins[0]?.events).toEqual(['message_start'])

      const skipped = await runEventMiddleware({ type: 'message_delta', delta: 'a' }, {}, plugins)
      expect(skipped.event).toEqual({ type: 'message_delta', delta: 'a' })
      expect(skipped.event?.['touched']).toBeUndefined()

      const ran = await runEventMiddleware({ type: 'message_start' }, {}, plugins)
      expect(ran.event?.['touched']).toBe(true)

      process.env['RELAY_PLUGIN_EVENT_TIMEOUT_MS'] = '20'
      const slowEventPlugins: RelayMiddlewarePlugin[] = [
        {
          name: 'slow-event',
          onEvent() {
            return new Promise(() => {})
          },
        },
      ]
      const evTimedOut = await runEventMiddleware({ type: 'delta', x: 1 }, {}, slowEventPlugins)
      expect(evTimedOut.event).toEqual({ type: 'delta', x: 1 })
      expect(evTimedOut.errors.join(' ')).toContain('执行超时')

      process.env['RELAY_PLUGIN_HOOK_TIMEOUT_MS'] = '20'
      const slowReqPlugins: RelayMiddlewarePlugin[] = [
        {
          name: 'slow-request',
          onRequest() {
            return new Promise(() => {})
          },
        },
      ]
      const reqTimedOut = await runRequestMiddleware(baseRequest(), slowReqPlugins)
      expect(reqTimedOut.value.body).toEqual(baseRequest().body)
      expect(reqTimedOut.errors.join(' ')).toContain('执行超时')
    } finally {
      if (prevDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
      else process.env['RELAY_PLUGIN_DIR'] = prevDir
      if (prevState === undefined) delete process.env['RELAY_PLUGIN_STATE_CONFIG']
      else process.env['RELAY_PLUGIN_STATE_CONFIG'] = prevState
      if (prevEventMs === undefined) delete process.env['RELAY_PLUGIN_EVENT_TIMEOUT_MS']
      else process.env['RELAY_PLUGIN_EVENT_TIMEOUT_MS'] = prevEventMs
      if (prevHookMs === undefined) delete process.env['RELAY_PLUGIN_HOOK_TIMEOUT_MS']
      else process.env['RELAY_PLUGIN_HOOK_TIMEOUT_MS'] = prevHookMs
    }
  })
})

describe('插件示例 options 自动读取', () => {
  it('未配置时以 exampleOptions 作为 ctx.options 初值，plugins.json 保存的 options 覆盖同名键', async () => {
    const dir = makeTmpDir()
    const prevDir = process.env['RELAY_PLUGIN_DIR']
    const prevState = process.env['RELAY_PLUGIN_STATE_CONFIG']
    try {
      process.env['RELAY_PLUGIN_DIR'] = dir
      process.env['RELAY_PLUGIN_STATE_CONFIG'] = path.join(makeTmpDir(), 'plugins.json')
      writeFileSync(
        path.join(dir, 'example.mjs'),
        [
          'export const exampleOptions = { prefix: "AI", retries: 2 }',
          'export default { name: "example-plugin", onRequest(body, ctx) { body.model = `${ctx.options.prefix}-${body.model}-${ctx.options.retries}`; return body } }',
        ].join('\n'),
      )
      const plugins = await loadMiddlewarePluginsFromDir(dir)
      expect(plugins[0]?.options).toEqual({ prefix: 'AI', retries: 2 })
      const first = await runRequestMiddleware(baseRequest(), plugins)
      expect((first.value.body as Record<string, unknown>)['model']).toBe('AI-deepseek-v3-2')

      updatePluginState('example-plugin', { options: { prefix: '自定义' } })
      const reloaded = await loadMiddlewarePluginsFromDir(dir)
      expect(reloaded[0]?.options).toEqual({ prefix: '自定义', retries: 2 })
    } finally {
      if (prevDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
      else process.env['RELAY_PLUGIN_DIR'] = prevDir
      if (prevState === undefined) delete process.env['RELAY_PLUGIN_STATE_CONFIG']
      else process.env['RELAY_PLUGIN_STATE_CONFIG'] = prevState
    }
  })
})

describe('Magpie 原生插件包兼容（具名钩子 / magpie.middleware / magpie.options / ctx.protocol）', () => {
  it('具名导出 onRequest + magpie.middleware 入口 + magpie.options 默认值，plugins.json 覆盖默认值', async () => {
    const dir = makeTmpDir()
    const prevDir = process.env['RELAY_PLUGIN_DIR']
    const prevState = process.env['RELAY_PLUGIN_STATE_CONFIG']
    try {
      process.env['RELAY_PLUGIN_DIR'] = dir
      process.env['RELAY_PLUGIN_STATE_CONFIG'] = path.join(makeTmpDir(), 'plugins.json')
      const pkgDir = path.join(dir, 'prompt-override')
      mkdirSync(pkgDir, { recursive: true })
      writeFileSync(
        path.join(pkgDir, 'package.json'),
        JSON.stringify({
          name: 'magpie-middleware-prompt-override',
          exports: { '.': './middleware.js' },
          magpie: {
            middleware: './middleware.js',
            options: { enabled: false, system_prompt: '', mode: 'replace' },
          },
        }),
      )
      writeFileSync(
        path.join(pkgDir, 'middleware.js'),
        [
          'export function onRequest(body, ctx) {',
          '  if (ctx.options.enabled !== true) return',
          '  body.messages = [{ role: "system", content: ctx.options.system_prompt }]',
          '  body.sawProtocol = ctx.protocol',
          '  body.sawAgent = ctx.agent',
          '  return body',
          '}',
        ].join('\n'),
      )

      const plugins = await loadMiddlewarePluginsFromDir(dir)
      expect(plugins.map((p) => p.name)).toEqual(['magpie-middleware-prompt-override'])
      expect(plugins[0]?.options).toEqual({ enabled: false, system_prompt: '', mode: 'replace' })
      const noop = await runRequestMiddleware(baseRequest(), plugins)
      expect(noop.value.body['sawProtocol']).toBeUndefined()

      updatePluginState('magpie-middleware-prompt-override', {
        options: { enabled: true, system_prompt: '你是受控助手' },
      })
      const reloaded = await loadMiddlewarePluginsFromDir(dir)
      expect(reloaded[0]?.options).toEqual({
        enabled: true,
        system_prompt: '你是受控助手',
        mode: 'replace',
      })
      const out = await runRequestMiddleware(
        baseRequest({ caller: { agent: 'workbuddy' } }),
        reloaded,
      )
      expect((out.value.body['messages'] as unknown[])[0]).toEqual({
        role: 'system',
        content: '你是受控助手',
      })
      expect(out.value.body['sawProtocol']).toBe('chat')
      expect(out.value.body['sawAgent']).toBe('workbuddy')
    } finally {
      if (prevDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
      else process.env['RELAY_PLUGIN_DIR'] = prevDir
      if (prevState === undefined) delete process.env['RELAY_PLUGIN_STATE_CONFIG']
      else process.env['RELAY_PLUGIN_STATE_CONFIG'] = prevState
    }
  })
})
