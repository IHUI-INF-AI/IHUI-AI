// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 端口实际上游模型名判据单测(2027-01-01):
 * 转发主链路与号池 down 复测共用 resolveProviderWireModelName,别名/目录名/剥前缀/model-wire
 * 优先级必须稳定,否则复测会拿错模型名打上游导致好模型被长期误隐藏。
 */
import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveProviderWireModelName } from '../src/services/relay-account-forwarder.js'

let tempDir: string | null = null
const originalWireConfig = process.env.IHUI_RELAY_MODEL_WIRE_CONFIG

function useWireConfig(config: unknown): void {
  tempDir = mkdtempSync(join(tmpdir(), 'ihui-model-wire-'))
  const file = join(tempDir, 'model-wire.json')
  writeFileSync(file, JSON.stringify(config), 'utf8')
  process.env.IHUI_RELAY_MODEL_WIRE_CONFIG = file
}

afterEach(() => {
  if (originalWireConfig === undefined) delete process.env.IHUI_RELAY_MODEL_WIRE_CONFIG
  else process.env.IHUI_RELAY_MODEL_WIRE_CONFIG = originalWireConfig
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true })
    tempDir = null
  }
})

describe('resolveProviderWireModelName', () => {
  it('无 wire 规则时:别名 > 平台登记/目录名 > 剥平台前缀', () => {
    useWireConfig({ version: 1, providers: {}, models: {} })
    expect(
      resolveProviderWireModelName(
        'workbuddy',
        'workbuddy/deepseek-v4.1-flash',
        'deepseek-v4.1-flash-alias',
        'deepseek-v4.1-flash-catalog',
      ),
    ).toBe('deepseek-v4.1-flash-alias')
    expect(resolveProviderWireModelName('trae', 'glm-5.3-flash', null, 'GLM-5.3-Flash')).toBe(
      'GLM-5.3-Flash',
    )
    expect(resolveProviderWireModelName('trae', 'trae/DeepSeek-V4.1-Flash')).toBe(
      'DeepSeek-V4.1-Flash',
    )
  })

  it('模型单独 wire 规则优先于别名与目录名', () => {
    useWireConfig({
      version: 1,
      providers: { trae: 'vendor-*' },
      models: { 'workbuddy/deepseek-v4.1-flash': 'wb-wire-model' },
    })
    expect(
      resolveProviderWireModelName(
        'workbuddy',
        'workbuddy/deepseek-v4.1-flash',
        'alias-model',
        'catalog-model',
      ),
    ).toBe('wb-wire-model')
  })

  it('Provider 级 wire 规则按裸模型名套模板', () => {
    useWireConfig({
      version: 1,
      providers: { trae: 'vendor-*' },
      models: {},
    })
    expect(resolveProviderWireModelName('trae', 'trae/DeepSeek-V4.1-Flash', 'alias-model')).toBe(
      'vendor-DeepSeek-V4.1-Flash',
    )
  })
})
