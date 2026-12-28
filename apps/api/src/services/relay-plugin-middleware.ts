// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关插件 JS 中间件（2026-12-20 立，对标 Magpie 网关中间件 onRequest / onProvider / onAccount / onEvent / onResponse）。
 *
 * 定位：本地目录里的 `.mjs` / `.js` 插件文件可以挂五个钩子：
 * - onRequest：拿到最终出站请求体（已含参数覆盖结果）与模型名，可改提示词/参数/模型映射；
 * - onProvider：每个 Provider 尝试前拿到本次 body 拷贝与 provider 信息，可做按上游适配；
 * - onAccount：每个账号/Key 尝试前可返回 `{skip:true}` 跳过该账号（只影响本次请求）；
 * - onResponse：拿到非流式回包 JSON，可改写字段后再返回给客户端；
 * - onEvent：拿到流式/观测事件对象，可改写或返回 null 丢弃该事件。
 * onRequest/onResponse 同时兼容 Magpie 双参数签名 `(body, ctx)` 与旧单参数 `ctx` 形态；
 * Magpie `ctx.state`/`ctx.options`/`ctx.reject(status, message)` 可用来做请求内状态与可控拒绝。
 *
 * 安全与稳定约定（宁可插件失效也不拖垮转发）：
 * - 总开关 `RELAY_PLUGIN_MIDDLEWARE=1|true|on|yes`，默认关；
 * - 插件目录 `RELAY_PLUGIN_DIR`，缺省 `~/.ihui-relay/plugins`；文件名以下划线开头视为停用；
 * - 单个插件抛错、返回非法结构只记错误并保留该插件执行前的快照，后续插件照常执行；
 * - 协议关键字段受保护：`stream` 不允许被插件改写，`messages` 一旦原本是数组就不允许被改成非数组。
 *
 * 结构（2026-12-20 拆分，原 857 行单文件收口为四个单一职责模块）：
 * - relay-plugin-types.ts：类型、可控拒绝异常、超时与 JSON 小工具；
 * - relay-plugin-state.ts：插件目录与 plugins.json 启停/options/source；
 * - relay-plugin-loader.ts：单文件/子目录包/node_modules 包扫描与加载缓存；
 * - 本文件：总开关与五类钩子执行链，并原样再导出旧公共 API（调用方零改动）。
 */

import { logger } from '../utils/logger.js'
import { getActiveMiddlewarePlugins } from './relay-plugin-loader.js'
import {
  MiddlewareRejectError,
  cloneJson,
  errorText,
  eventHookTimeoutMs,
  isPlainObject,
  magpieCtx,
  rejectWith,
  requestHookTimeoutMs,
  withHookTimeout,
  type MiddlewareRunResult,
  type RelayMiddlewareCaller,
  type RelayMiddlewareEventMeta,
  type RelayMiddlewarePlugin,
  type RelayMiddlewareProviderMeta,
  type RelayMiddlewareRequest,
  type RelayMiddlewareResponse,
  type RelayRequestHook,
  type RelayResponseHook,
} from './relay-plugin-types.js'

export { MiddlewareRejectError } from './relay-plugin-types.js'
export type {
  MiddlewareRunResult,
  RelayAccountHook,
  RelayEventHook,
  RelayMiddlewareCaller,
  RelayMiddlewareEventMeta,
  RelayMiddlewarePlugin,
  RelayMiddlewarePluginName,
  RelayMiddlewareProviderMeta,
  RelayMiddlewareRequest,
  RelayMiddlewareResponse,
  RelayProviderHook,
  RelayRequestHook,
  RelayResponseHook,
} from './relay-plugin-types.js'

export {
  readPluginState,
  removePluginState,
  resolvePluginDir,
  resolvePluginStatePath,
  updatePluginState,
  writePluginState,
} from './relay-plugin-state.js'
export type { PluginState, PluginStateEntry } from './relay-plugin-state.js'

export {
  importPluginRawModule,
  listInstalledPluginPackages,
  listPluginModuleEntries,
  loadMiddlewarePluginsFromDir,
  readPluginPackageDefaults,
  resetMiddlewarePluginCache,
  resolvePluginPackageEntry,
} from './relay-plugin-loader.js'
export type { PluginModuleEntry } from './relay-plugin-loader.js'
export { getActiveMiddlewarePlugins }

const FLAG_ON = new Set(['1', 'true', 'on', 'yes'])

/** 插件中间件总开关（默认关）。 */
export function isRelayPluginMiddlewareEnabled(): boolean {
  const raw = (process.env['RELAY_PLUGIN_MIDDLEWARE'] ?? '').trim().toLowerCase()
  return FLAG_ON.has(raw)
}

function pluginName(plugin: RelayMiddlewarePlugin, index: number): string {
  return plugin.name?.trim() || `plugin#${index + 1}`
}

/**
 * 执行 onRequest 链。无插件时原样返回（不克隆，零开销）。
 * 每个插件拿到的是出站 body 的深拷贝；插件可通过返回值或就地修改 ctx 生效。
 */
export async function runRequestMiddleware(
  input: RelayMiddlewareRequest,
  plugins?: RelayMiddlewarePlugin[],
): Promise<MiddlewareRunResult<RelayMiddlewareRequest>> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { value: input, applied, errors }

  const originalStream = input.stream
  let current: RelayMiddlewareRequest = { ...input, body: cloneJson(input.body) }
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onRequest) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    try {
      const hook = plugin.onRequest
      let nextBody: unknown
      let nextModel: unknown = current.model
      if (hook.length >= 2) {
        // Magpie 兼容签名：onRequest(body, ctx)，返回改写后的 body 或就地改写
        const bodyClone = cloneJson(current.body)
        const meta = magpieCtx({
          model: current.model,
          endpoint: current.endpoint,
          protocol: current.endpoint,
          userId: current.userId,
          stream: current.stream,
          state: input.state,
          options: plugin.options,
          caller: current.caller,
        })
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
          (hook as (body: Record<string, unknown>, ctx: Record<string, unknown>) => unknown)(
            bodyClone,
            meta,
          ),
        )
        nextBody = isPlainObject(ret) ? ret : bodyClone
        if (isPlainObject(nextBody) && typeof nextBody['model'] === 'string')
          nextModel = nextBody['model']
      } else {
        const ctx: RelayMiddlewareRequest = {
          ...current,
          body: cloneJson(current.body),
          options: plugin.options,
        }
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
          (hook as RelayRequestHook)(ctx),
        )
        nextBody = ctx.body
        nextModel = ctx.model
        if (isPlainObject(ret)) {
          if ('body' in ret) nextBody = ret.body
          if ('model' in ret) nextModel = ret.model
        }
      }
      if (!isPlainObject(nextBody)) throw new Error('onRequest 改写的 body 不是对象')
      if (snapshot.body.messages !== undefined && !Array.isArray(nextBody['messages'])) {
        throw new Error('onRequest 不允许把 messages 改成非数组')
      }
      if (typeof nextModel !== 'string' || nextModel.trim() === '' || nextModel.length > 200) {
        throw new Error('onRequest 改写的 model 必须是非空字符串且不超过 200 字')
      }
      const body: Record<string, unknown> = { ...nextBody }
      // 协议保护：stream 永远以调用方原始语义为准，插件改不动
      if (snapshot.body['stream'] !== undefined || body['stream'] !== undefined) {
        body['stream'] = originalStream
      }
      if (isPlainObject(snapshot.body) && 'model' in snapshot.body) body['model'] = nextModel
      current = { ...current, body, model: nextModel }
      applied.push(name)
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onRequest 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { value: current, applied, errors }
}

/** 执行 onResponse 链（非流式 JSON 回包）。无插件原样返回。 */
export async function runResponseMiddleware(
  input: RelayMiddlewareResponse,
  plugins?: RelayMiddlewarePlugin[],
): Promise<MiddlewareRunResult<RelayMiddlewareResponse>> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { value: input, applied, errors }

  let current: RelayMiddlewareResponse = { ...input, json: cloneJson(input.json) }
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onResponse) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    try {
      const hook = plugin.onResponse
      let nextJson: unknown
      let nextModel: unknown = current.model
      if (hook.length >= 2) {
        // Magpie 兼容签名：onResponse(body, ctx)
        const jsonClone = cloneJson(current.json)
        const meta = magpieCtx({
          model: current.model,
          endpoint: current.endpoint,
          protocol: current.endpoint,
          userId: current.userId,
          state: current.state,
          options: plugin.options,
          caller: current.caller,
        })
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
          (hook as (body: unknown, ctx: Record<string, unknown>) => unknown)(jsonClone, meta),
        )
        nextJson = ret === undefined ? jsonClone : ret
        if (isPlainObject(nextJson) && typeof nextJson['model'] === 'string')
          nextModel = nextJson['model']
      } else {
        const ctx: RelayMiddlewareResponse = {
          ...current,
          json: cloneJson(current.json),
          options: plugin.options,
        }
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
          (hook as RelayResponseHook)(ctx),
        )
        nextJson = ctx.json
        nextModel = ctx.model
        if (isPlainObject(ret)) {
          if ('json' in ret) nextJson = ret.json
          if ('model' in ret) nextModel = ret.model
        }
      }
      if (typeof nextModel !== 'string' || nextModel.trim() === '') {
        throw new Error('onResponse 改写的 model 必须是非空字符串')
      }
      current = { ...current, json: nextJson, model: nextModel }
      applied.push(name)
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onResponse 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { value: current, applied, errors }
}

/**
 * 执行 onProvider 链（2026-12-20，对标 Magpie 网关中间件 `onProvider`）：
 * 每次尝试某个 Provider 前拿到本次要发出的 body 拷贝与 provider 信息，可改写参数/模型；
 * 失败只告警并保留该插件执行前快照；ctx.reject 抛出可控拒绝交上层转状态码。
 */
export async function runProviderMiddleware(
  body: Record<string, unknown>,
  meta: RelayMiddlewareProviderMeta,
  plugins?: RelayMiddlewarePlugin[],
): Promise<MiddlewareRunResult<Record<string, unknown>>> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { value: body, applied, errors }
  let current = cloneJson(body)
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onProvider) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    try {
      const bodyClone = cloneJson(current)
      const ctx = magpieCtx(
        {
          model: meta.model ?? bodyClone['model'],
          endpoint: meta.endpoint,
          protocol: meta.endpoint,
          userId: meta.userId,
          state: meta.state,
          options: plugin.options ?? meta.options,
          caller: meta.caller,
        },
        meta.provider,
      )
      const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
        plugin.onProvider!(bodyClone, ctx),
      )
      const next = ret === undefined ? bodyClone : ret
      if (!isPlainObject(next)) throw new Error('onProvider 改写的 body 不是对象')
      if (snapshot['messages'] !== undefined && !Array.isArray(next['messages'])) {
        throw new Error('onProvider 不允许把 messages 改成非数组')
      }
      current = cloneJson(next)
      applied.push(name)
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onProvider 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { value: current, applied, errors }
}

/**
 * 执行 onAccount 链（2026-12-20，对标 Magpie `onAccount(account, ctx)`）：
 * 每个账号/Key 尝试前调用，返回或就地设置 `{skip: true}` 可跳过该账号（只影响本次请求）。
 */
export async function runAccountMiddleware(
  account: Record<string, unknown>,
  meta: {
    model?: string
    endpoint?: string
    userId?: string
    state?: Record<string, unknown>
    caller?: RelayMiddlewareCaller
  },
  plugins?: RelayMiddlewarePlugin[],
): Promise<{ skip: boolean; value: Record<string, unknown>; applied: string[]; errors: string[] }> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { skip: false, value: account, applied, errors }
  let current = cloneJson(account)
  let skip = false
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onAccount) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    const wasSkip: boolean = skip
    try {
      const accountClone = cloneJson(current)
      const ctx = magpieCtx({
        model: meta.model,
        endpoint: meta.endpoint,
        protocol: meta.endpoint,
        userId: meta.userId,
        state: meta.state,
        options: plugin.options,
        caller: meta.caller,
      })
      const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
        plugin.onAccount!(accountClone, ctx),
      )
      const next = ret === undefined ? accountClone : ret
      if (!isPlainObject(next)) throw new Error('onAccount 返回值不是对象')
      current = cloneJson(next)
      if (next['skip'] === true) skip = true
      applied.push(name)
      if (skip) break
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      skip = wasSkip
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onAccount 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { skip, value: current, applied, errors }
}

/** 执行 onEvent 链（流式/观测事件）。插件返回 null 表示丢弃该事件。无插件原样返回。 */
export async function runEventMiddleware(
  event: Record<string, unknown>,
  meta: RelayMiddlewareEventMeta = {},
  plugins?: RelayMiddlewarePlugin[],
): Promise<{
  event: Record<string, unknown> | null
  dropped: boolean
  applied: string[]
  errors: string[]
}> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { event, dropped: false, applied, errors }

  let current: Record<string, unknown> | null = cloneJson(event)
  let dropped = false
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onEvent) continue
    const name = pluginName(plugin, i)
    const snapshot: Record<string, unknown> | null = current === null ? null : cloneJson(current)
    try {
      if (current === null) break
      if (plugin.events && plugin.events.length > 0) {
        const evType =
          typeof current['type'] === 'string'
            ? current['type']
            : typeof current['event'] === 'string'
              ? current['event']
              : ''
        if (!plugin.events.includes(evType)) continue
      }
      const eventCtx: RelayMiddlewareEventMeta = {
        ...meta,
        state: meta.state ?? {},
        options: plugin.options ?? meta.options ?? {},
        reject: rejectWith,
      }
      const ret = await withHookTimeout(name, eventHookTimeoutMs(), () =>
        plugin.onEvent!(cloneJson(current!), eventCtx),
      )
      if (ret === null) {
        current = null
        dropped = true
        applied.push(name)
        break
      }
      if (ret !== undefined) {
        if (!isPlainObject(ret)) throw new Error('onEvent 返回了非对象事件')
        current = cloneJson(ret)
      }
      applied.push(name)
    } catch (err) {
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onEvent 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { event: current, dropped, applied, errors }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
