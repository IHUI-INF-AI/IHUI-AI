// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

// Ensure required env vars exist before route module imports are evaluated.
vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

import { aiImageEditRoutes } from '../ai-image-edit.js'
import {
  POLLINATIONS_IMAGE_BASE,
  buildPollinationsImageUrl,
  parsePollinationsSize,
  buildHordeLadder,
  suggestHordeModels,
  AGNES_IMAGE_MODELS,
  AGNES_IMAGE_DEFAULT_MODEL,
  persistAgnesBase64,
} from '../ai-image-edit.js'

describe('AI Image Edit API', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(aiImageEditRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  describe('Route registration', () => {
    it('should register the route plugin without throwing', () => {
      expect(app).toBeDefined()
    })
  })

  describe('Endpoints (401 without auth)', () => {
    it('POST /api/ai-image/doubao/edit', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/ai-image/doubao/edit' })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/doubao/inpaint', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/ai-image/doubao/inpaint' })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/tongyi/edit', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/ai-image/tongyi/edit' })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/tongyi/text-to-image', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai-image/tongyi/text-to-image',
      })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/tongyi/image-to-image', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai-image/tongyi/image-to-image',
      })
      expect(res.statusCode).toBe(401)
    })

    it('GET /api/ai-image/history', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/ai-image/history' })
      expect(res.statusCode).toBe(401)
    })

    it('GET /api/ai-image/history/:id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/ai-image/history/test-id',
      })
      expect(res.statusCode).toBe(401)
    })

    it('DELETE /api/ai-image/history/:id', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/api/ai-image/history/test-id',
      })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/pollinations/text-to-image', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai-image/pollinations/text-to-image',
      })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/horde/text-to-image', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai-image/horde/text-to-image',
        payload: { prompt: '一只苹果' },
      })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/ai-image/agnes/text-to-image', async () => {
      // 第六十九轮新增的真端点：未登录必须 401，不能匿名打穿到上游计费。
      const res = await app.inject({
        method: 'POST',
        url: '/api/ai-image/agnes/text-to-image',
        payload: { prompt: '一只红苹果' },
      })
      expect(res.statusCode).toBe(401)
    })
  })
})

describe('Pollinations 免费通道（第六十四轮）', () => {
  it('parsePollinationsSize 认 x 与 * 两种分隔，单边夹到 2048', () => {
    expect(parsePollinationsSize('1024x1024')).toEqual({ width: 1024, height: 1024 })
    expect(parsePollinationsSize('1024*1024')).toEqual({ width: 1024, height: 1024 })
    expect(parsePollinationsSize('3000x1500')).toEqual({ width: 2048, height: 1500 })
    expect(parsePollinationsSize(' 512 × 768 ')).toEqual({ width: 512, height: 768 })
    expect(parsePollinationsSize('乱写')).toEqual({ width: 1024, height: 1024 })
    expect(parsePollinationsSize(undefined)).toEqual({ width: 1024, height: 1024 })
  })

  it('buildPollinationsImageUrl 把 prompt 整段编码，并带上尺寸与 seed', () => {
    const url = buildPollinationsImageUrl('苹果 在桌上', { size: '512x768', seed: 42 })
    expect(url.startsWith(`${POLLINATIONS_IMAGE_BASE}/`)).toBe(true)
    expect(url).toContain(encodeURIComponent('苹果 在桌上'))
    expect(url).not.toContain('苹果')
    expect(url).toContain('width=512')
    expect(url).toContain('height=768')
    expect(url).toContain('seed=42')
    expect(url).toContain('nologo=true')
  })

  it('seed 缺省时两次拼出的 URL 不同，不会永远回同一张', () => {
    const a = buildPollinationsImageUrl('x', {})
    const b = buildPollinationsImageUrl('x', {})
    const seedOf = (u: string) => new URL(u).searchParams.get('seed')
    expect(seedOf(a)).not.toBe(seedOf(b))
  })

  it('model 传了才进 query，不传就整条不出现', () => {
    expect(buildPollinationsImageUrl('x', { model: 'flux' })).toContain('model=flux')
    expect(buildPollinationsImageUrl('x', {})).not.toContain('model=')
  })
})

describe('AI Horde 降档阶梯（第六十七轮）', () => {
  it('1024 起步给三档：1024 → 512 → 256，步数同步减半', () => {
    const l = buildHordeLadder(1024, 1024, 20)
    expect(l.length).toBe(3)
    expect(l[0]).toEqual({ width: 1024, height: 1024, steps: 20 })
    expect(l[1]).toEqual({ width: 512, height: 512, steps: 10 })
    expect(l[2]).toEqual({ width: 256, height: 256, steps: 6 })
  })

  it('已经是 256 就不再往下生档，避免出现无意义的 128', () => {
    expect(buildHordeLadder(256, 256, 6)).toEqual([{ width: 256, height: 256, steps: 6 }])
  })

  it('512 起步给两档就停', () => {
    const l = buildHordeLadder(512, 512, 12)
    expect(l.length).toBe(2)
    expect(l[1]).toEqual({ width: 256, height: 256, steps: 6 })
  })

  it('非方形：宽高各自减半，不被压成正方形', () => {
    const l = buildHordeLadder(1024, 512, 20)
    expect(l[1]).toEqual({ width: 512, height: 256, steps: 10 })
  })
})

describe('AI Horde 模型校验（第六十八轮）', () => {
  // 背景：Horde 收到不存在的模型名不回错，而是静默退回默认模型 —— 调用方排队
  // 几分钟后拿到的不是自己点名的那个，且全无提示。所以提交前必须能给出候选。
  it('名字只写了前缀时能对上全名', () => {
    const names = ['Juggernaut XL', 'Dreamshaper', 'stable_diffusion', 'Flux.1-Schnell fp8']
    expect(suggestHordeModels('juggernaut', names)[0]).toBe('Juggernaut XL')
    expect(suggestHordeModels('dream', names)[0]).toBe('Dreamshaper')
  })

  it('大小写与符号都不敏感', () => {
    const names = ['Juggernaut XL', 'stable_diffusion']
    expect(suggestHordeModels('STABLE-DIFFUSION', names)[0]).toBe('stable_diffusion')
  })

  it('完全对不上时退回清单前几个，而不是给空', () => {
    expect(suggestHordeModels('zzzzzzzz', ['A', 'B', 'C'])).toEqual(['A', 'B', 'C'])
  })

  it('清单为空时不崩', () => {
    expect(suggestHordeModels('anything', [])).toEqual([])
  })
})

describe('Agnes 商用图像通道（第六十九轮）', () => {
  // 背景：`resolveImageVendorRoute('agnes')` 自 2026-10-30 起指向 `/api/ai/agnes/image`，
  // 注释称「内部端点已存在（proxy-llm.ts）」—— 该文件与端点全仓皆无，vendor=agnes
  // 的每一次调用都是 404。本轮补上真端点，上游 apihub.agnes-ai.com 实测
  // 16s 返回 910KB 的 1024×1024 PNG。这里钉住白名单与转存的边界。
  it('模型白名单只有三个 agnes-image 系列，别家模型进不来', () => {
    expect([...AGNES_IMAGE_MODELS].sort()).toEqual([
      'agnes-image-2.0-flash',
      'agnes-image-2.1-flash',
      'agnes-image-2.5-flash',
    ])
    expect(AGNES_IMAGE_DEFAULT_MODEL).toBe('agnes-image-2.5-flash')
  })

  it('persistAgnesBase64 认 PNG 魔数并把字节落成站内 .png', () => {
    const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(2048, 7)])
    const r = persistAgnesBase64(png.toString('base64'))
    expect(r).not.toBeNull()
    expect(r!.url.startsWith('/uploads/ai-images/')).toBe(true)
    expect(r!.url.endsWith('.png')).toBe(true)
    expect(r!.bytes).toBe(png.length)
  })

  it('同内容第二次落盘复用同一文件，不重复写盘', () => {
    const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(1024, 3)])
    const a = persistAgnesBase64(png.toString('base64'))
    const b = persistAgnesBase64(png.toString('base64'))
    expect(a!.url).toBe(b!.url)
  })

  it('非图片字节（纯文本）不会被当成图落盘', () => {
    const txt = Buffer.from('this is definitely not an image payload '.repeat(80))
    expect(persistAgnesBase64(txt.toString('base64'))).toBeNull()
  })

  it('载荷太短直接拒绝，不写一个打不开的碎文件', () => {
    expect(persistAgnesBase64('AAAA')).toBeNull()
  })

  it('JPEG 与 WebP 魔数同样能识别，后缀不靠猜', () => {
    const jpg = Buffer.concat([Buffer.from('ffd8ff', 'hex'), Buffer.alloc(1024, 1)])
    expect(persistAgnesBase64(jpg.toString('base64'))!.url.endsWith('.jpg')).toBe(true)
    const webp = Buffer.concat([
      Buffer.from('52494646', 'hex'),
      Buffer.alloc(4, 0),
      Buffer.from('WEBP', 'ascii'),
      Buffer.alloc(1024, 2),
    ])
    expect(persistAgnesBase64(webp.toString('base64'))!.url.endsWith('.webp')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
