// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/tools/route-tools.js', () => ({
  invokeApi: vi.fn(),
}))

import { invokeApi } from '../src/tools/route-tools.js'
import { BUILTIN_TOOLS } from '../src/tools/builtins.js'
import {
  MAX_IMAGES_PER_CALL,
  MAX_INLINE_B64_BYTES,
  image_generate,
  parseImageResponse,
} from '../src/tools/image-tools.js'

const tmpDirs: string[] = []
function makeCtx(): { workspacePath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-image-tools-'))
  tmpDirs.push(dir)
  return { workspacePath: dir }
}

afterAll(() => {
  for (const d of tmpDirs) {
    try { fs.rmSync(d, { recursive: true, force: true }) } catch { /* 清理失败不影响断言 */ }
  }
})

beforeEach(() => {
  vi.mocked(invokeApi).mockReset()
})

describe('image-tools / 注册', () => {
  it('真的进了内置工具列表，且带完整 contract', () => {
    const hit = BUILTIN_TOOLS.filter((t) => t.name === 'image_generate')
    expect(hit).toHaveLength(1)
    expect(hit[0].dangerLevel).toBe('write')
    expect(hit[0].contract?.permission?.permissionKey).toBe('ai.imageGenerate')
    expect(hit[0].required).toContain('prompt')
  })

  it('没有与既有工具重名', () => {
    const names = BUILTIN_TOOLS.map((t) => t.name)
    expect(names.filter((n) => n === 'image_generate')).toHaveLength(1)
  })
})

describe('image-tools / 响应解析', () => {
  it('url 条目被收下', () => {
    const r = parseImageResponse({ created: 1, data: [{ url: 'https://x/y.png' }] })
    expect(r.data).toHaveLength(1)
    expect(r.data[0].url).toBe('https://x/y.png')
  })

  it('b64_json 条目被收下', () => {
    const r = parseImageResponse({ data: [{ b64_json: 'AAAA' }] })
    expect(r.data).toHaveLength(1)
    expect(r.data[0].b64).toBe('AAAA')
  })

  it('既无 url 也无 b64 的条目被跳过（不假装有图）', () => {
    const r = parseImageResponse({ data: [{ revised_prompt: 'only text' }] })
    expect(r.data).toHaveLength(0)
  })

  it('没有 data 数组判错', () => {
    expect(parseImageResponse({ created: 1 }).error).toContain('没有 data')
  })

  it('非对象响应判错', () => {
    expect(parseImageResponse('nope').error).toContain('不是对象')
  })
})

describe('image-tools / 执行', () => {
  it('prompt 为空直接拒，不发请求', async () => {
    const r = await image_generate.execute({ prompt: '   ' }, makeCtx() as never)
    expect(r.success).toBe(false)
    expect(r.error).toContain('prompt 不能为空')
    expect(vi.mocked(invokeApi)).not.toHaveBeenCalled()
  })

  it('返回 url 时不落盘，直接给地址', async () => {
    vi.mocked(invokeApi).mockResolvedValue({ data: [{ url: 'https://x/a.png' }] })
    const ctx = makeCtx()
    const r = await image_generate.execute({ prompt: '猫' }, ctx as never)
    expect(r.success).toBe(true)
    expect(r.output).toContain('https://x/a.png')
    expect(fs.existsSync(path.join(ctx.workspacePath, '.ihui-images'))).toBe(false)
  })

  it('返回 b64 时落盘并给文件路径', async () => {
    const bytes = Buffer.from('fake-png')
    vi.mocked(invokeApi).mockResolvedValue({ data: [{ b64_json: bytes.toString('base64') }] })
    const ctx = makeCtx()
    const r = await image_generate.execute({ prompt: '猫' }, ctx as never)
    expect(r.success).toBe(true)
    const hit = r.output.match(/file: (.+)$/m)
    expect(hit).toBeTruthy()
    const p = hit![1].trim()
    expect(fs.existsSync(p)).toBe(true)
    expect(fs.readFileSync(p).toString()).toBe('fake-png')
  })

  it('data 为空判失败，不说生成好了', async () => {
    vi.mocked(invokeApi).mockResolvedValue({ data: [] })
    const r = await image_generate.execute({ prompt: '猫' }, makeCtx() as never)
    expect(r.success).toBe(false)
    expect(r.error).toContain('没有任何可用的图')
  })

  it('请求抛错时把原因带出来', async () => {
    vi.mocked(invokeApi).mockRejectedValue(new Error('401 unauthorized'))
    const r = await image_generate.execute({ prompt: '猫' }, makeCtx() as never)
    expect(r.success).toBe(false)
    expect(r.error).toContain('401 unauthorized')
  })

  it('n 超过上限被截断，body 里不会出现超大 n', async () => {
    vi.mocked(invokeApi).mockResolvedValue({ data: [{ url: 'https://x/a.png' }] })
    await image_generate.execute({ prompt: '猫', n: 999 }, makeCtx() as never)
    const body = vi.mocked(invokeApi).mock.calls[0][2]?.body as Record<string, unknown>
    expect(body.n).toBe(MAX_IMAGES_PER_CALL)
  })

  it('可选参数只在有值时透传', async () => {
    vi.mocked(invokeApi).mockResolvedValue({ data: [{ url: 'https://x/a.png' }] })
    await image_generate.execute({ prompt: '猫', size: '1024x1024', model: '', style: '油画' }, makeCtx() as never)
    const body = vi.mocked(invokeApi).mock.calls[0][2]?.body as Record<string, unknown>
    expect(body.size).toBe('1024x1024')
    expect(body.style).toBe('油画')
    expect('model' in body).toBe(false)
  })

  it('b64 超过上限拒绝落盘并写明原因', async () => {
    const big = Buffer.alloc(MAX_INLINE_B64_BYTES + 1, 0)
    vi.mocked(invokeApi).mockResolvedValue({ data: [{ b64_json: big.toString('base64') }] })
    const r = await image_generate.execute({ prompt: '猫' }, makeCtx() as never)
    expect(r.success).toBe(false)
    expect(r.error).toContain('超过上限')
  })
})
