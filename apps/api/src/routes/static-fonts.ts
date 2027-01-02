// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { FastifyPluginAsync } from 'fastify'
import { readFile } from 'node:fs/promises'

/** 与 apps/web/public/fonts 同一批完整官方字库（Light/Regular/Medium/Bold 四档），供 API 直出页 / 制品外壳 / 分享页同源加载。 */
const FONT_FILES = new Map<string, string>([
  ['HarmonyOS_SansSC_Light.woff2', 'HarmonyOS_SansSC_Light.woff2'],
  ['HarmonyOS_SansSC_Regular.gb2312-l12.woff2', 'HarmonyOS_SansSC_Regular.gb2312-l12.woff2'],
  ['HarmonyOS_SansSC_Medium.gb2312-l1.woff2', 'HarmonyOS_SansSC_Medium.gb2312-l1.woff2'],
  ['HarmonyOS_SansSC_Bold.gb2312-l1.woff2', 'HarmonyOS_SansSC_Bold.gb2312-l1.woff2'],
])

const fontCache = new Map<string, Promise<Buffer>>()

function loadFont(file: string): Promise<Buffer> {
  let cached = fontCache.get(file)
  if (!cached) {
    cached = readFile(new URL(`../assets/fonts/${file}`, import.meta.url))
    fontCache.set(file, cached)
  }
  return cached
}

export const staticFontRoutes: FastifyPluginAsync = async (server) => {
  server.get<{ Params: { name: string } }>('/fonts/:name', async (request, reply) => {
    const name = String(request.params.name || '')
    const file = FONT_FILES.get(name)
    if (!file) {
      return reply.code(404).type('text/plain; charset=utf-8').send('not found')
    }
    try {
      const data = await loadFont(file)
      return reply
        .code(200)
        .header('Content-Type', 'font/woff2')
        .header('Content-Length', String(data.length))
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .header('Access-Control-Allow-Origin', '*')
        .header('Cross-Origin-Resource-Policy', 'cross-origin')
        .header('X-Content-Type-Options', 'nosniff')
        .send(data)
    } catch {
      fontCache.delete(file)
      return reply.code(404).type('text/plain; charset=utf-8').send('not found')
    }
  })
}
