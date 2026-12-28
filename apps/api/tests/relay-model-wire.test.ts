// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => undefined,
}))

import relayModelWireRoutes from '../src/routes/admin/relay-model-wire.js'
import {
  ModelWireError,
  applyWireTemplate,
  describeModelWires,
  readModelWireConfig,
  resolveWireFromConfig,
  resolveWireModel,
  setModelWire,
  setProviderWire,
  type ModelWireConfig,
} from '../src/services/relay-model-wire.js'

let dir = ''
let previous: string | undefined

beforeEach(() => {
  previous = process.env.IHUI_RELAY_MODEL_WIRE_CONFIG
  dir = mkdtempSync(join(tmpdir(), 'ihui-model-wire-'))
  process.env.IHUI_RELAY_MODEL_WIRE_CONFIG = join(dir, 'model-wire.json')
})

afterEach(() => {
  if (previous === undefined) delete process.env.IHUI_RELAY_MODEL_WIRE_CONFIG
  else process.env.IHUI_RELAY_MODEL_WIRE_CONFIG = previous
  rmSync(dir, { recursive: true, force: true })
})

describe('relay-model-wire 解析', () => {
  const config: ModelWireConfig = {
    version: 1,
    providers: { 'relay-b': 'vendor-c/*' },
    models: { 'relay-b/model-2': 'vendor-c/model-2-preview' },
  }

  it('模型单独规则优先于 Provider 规则，未配置时保持原名', () => {
    expect(resolveWireFromConfig(config, 'relay-b', 'relay-b/model-2')).toEqual({
      model: 'vendor-c/model-2-preview',
      source: 'model',
    })
    expect(resolveWireFromConfig(config, 'relay-b', 'relay-b/model-3')).toEqual({
      model: 'vendor-c/model-3',
      source: 'provider',
      providerRule: 'vendor-c/*',
    })
    expect(resolveWireFromConfig(config, 'relay-a', 'relay-a/model-2')).toEqual({
      model: 'relay-a/model-2',
      source: 'default',
    })
  })

  it('规则大小写不敏感，模板占位替换裸模型名', () => {
    expect(resolveWireFromConfig(config, 'RELAY-B', 'model-3')).toEqual({
      model: 'vendor-c/model-3',
      source: 'provider',
      providerRule: 'vendor-c/*',
    })
    expect(applyWireTemplate('fixed-model', 'whatever')).toBe('fixed-model')
    expect(applyWireTemplate('vendor/*-preview', 'glm-4')).toBe('vendor/glm-4-preview')
  })

  it('写入、重置与校验走配置文件并可即时读到', () => {
    expect(resolveWireModel('relay-b', 'relay-b/model-2').source).toBe('default')
    setProviderWire('relay-b', 'vendor-c/*')
    setModelWire('relay-b/model-2', 'vendor-c/model-2-preview')
    expect(resolveWireModel('relay-b', 'relay-b/model-2').model).toBe('vendor-c/model-2-preview')
    expect(readModelWireConfig().providers['relay-b']).toBe('vendor-c/*')

    const described = describeModelWires('relay-b', 'relay-b/model-2')
    expect(described.resolution?.model).toBe('vendor-c/model-2-preview')
    expect(described.config.models['relay-b/model-2']).toBe('vendor-c/model-2-preview')

    setModelWire('relay-b/model-2', null)
    expect(resolveWireModel('relay-b', 'relay-b/model-2')).toMatchObject({
      model: 'vendor-c/model-2',
      source: 'provider',
    })
    setProviderWire('relay-b', null)
    expect(resolveWireModel('relay-b', 'relay-b/model-2').source).toBe('default')

    const raw = JSON.parse(readFileSync(process.env.IHUI_RELAY_MODEL_WIRE_CONFIG as string, 'utf8'))
    expect(raw).toEqual({ version: 1, providers: {}, models: {} })
    expect(() => setProviderWire('bad/provider', 'x')).toThrow(ModelWireError)
    expect(() => setModelWire('relay-b/model-2', '')).not.toThrow()
  })
})

describe('relay-model-wire 管理接口', () => {
  it('GET 读取、PUT 设置与重置 provider/model', async () => {
    const app = Fastify()
    await app.register(relayModelWireRoutes, { prefix: '/api/admin' })
    await app.ready()

    const putProvider = await app.inject({
      method: 'PUT',
      url: '/api/admin/relay/model-wire/provider',
      payload: { provider: 'relay-b', target: 'vendor-c/*' },
    })
    expect(putProvider.statusCode).toBe(200)
    expect(putProvider.headers['cache-control']).toBe('no-store')

    const putModel = await app.inject({
      method: 'PUT',
      url: '/api/admin/relay/model-wire/model',
      payload: { model: 'relay-b/model-2', target: 'vendor-c/model-2-preview' },
    })
    expect(putModel.statusCode).toBe(200)

    const got = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/model-wire?provider=relay-b&model=relay-b%2Fmodel-2',
    })
    const body = got.json()
    expect(got.statusCode).toBe(200)
    expect(body.code).toBe(0)
    expect(body.data.resolution).toEqual({ model: 'vendor-c/model-2-preview', source: 'model' })

    const reset = await app.inject({
      method: 'PUT',
      url: '/api/admin/relay/model-wire/provider',
      payload: { provider: 'relay-b', target: null },
    })
    expect(reset.statusCode).toBe(200)
    expect(reset.json().data.config.providers).toEqual({})

    const bad = await app.inject({
      method: 'PUT',
      url: '/api/admin/relay/model-wire/provider',
      payload: { provider: 'bad provider', target: 'x' },
    })
    expect(bad.statusCode).toBe(400)
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
