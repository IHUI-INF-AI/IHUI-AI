// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  readRoutingDefaults,
  updateRoutingDefaults,
} from '../src/services/relay-magpie-routing-defaults.js'

let dir = ''
const prev = process.env.IHUI_MAGPIE_ADMIN_DIR
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'magpie-routing-defaults-'))
  process.env.IHUI_MAGPIE_ADMIN_DIR = dir
})
afterEach(() => {
  if (prev === undefined) delete process.env.IHUI_MAGPIE_ADMIN_DIR
  else process.env.IHUI_MAGPIE_ADMIN_DIR = prev
  rmSync(dir, { recursive: true, force: true })
})

describe('routing groups defaults', () => {
  it('缺省返回 sink=false / firstToken=0 / patience=0', async () => {
    expect(await readRoutingDefaults()).toEqual({ sink: false, firstToken: 0, patience: 0 })
  })

  it('部分更新保留其余字段并落盘', async () => {
    await updateRoutingDefaults({ sink: true, patience: 12.9 })
    const next = await updateRoutingDefaults({ firstToken: 600 })
    expect(next).toEqual({ sink: true, firstToken: 600, patience: 12 })
    expect(await readRoutingDefaults()).toEqual(next)
    expect(JSON.parse(readFileSync(join(dir, 'routing-defaults.json'), 'utf8'))).toEqual(next)
  })

  it('非法数值与损坏文件明确报错', async () => {
    await expect(updateRoutingDefaults({ patience: -1 })).rejects.toMatchObject({
      code: 'invalid_routing_defaults',
    })
    await expect(updateRoutingDefaults({ firstToken: 'abc' })).rejects.toMatchObject({
      code: 'invalid_routing_defaults',
    })
    writeFileSync(join(dir, 'routing-defaults.json'), '{bad json')
    await expect(readRoutingDefaults()).rejects.toMatchObject({
      code: 'routing_defaults_store_corrupt',
    })
  })
})
