// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { FastifyPluginAsync } from 'fastify'
import { createWechatMiniUrlLink, isWechatMiniConfigured } from '../services/oauth-providers.js'

const FALLBACK_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>暂时无法打开小程序</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;padding:32px;line-height:1.7;color:#111">
<h2 style="margin:0 0 12px;font-size:18px">暂时无法直接打开小程序</h2>
<p style="margin:0;color:#666">请返回设置页，使用微信扫描小程序码进入。</p>
</body>
</html>`

/**
 * 设置页「小程序」卡片点击入口。
 *
 * 浏览器打开 `/api/public/miniapp/open` → 302 到微信 URL Link（每点现生成一条）。
 * 页面直接放同源链接，点击即开新标签，不依赖前端异步弹窗，避免被浏览器拦截。
 */
export const miniappOpenRoutes: FastifyPluginAsync = async (server) => {
  server.get(
    '/open',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      reply.header('Cache-Control', 'no-store')
      if (!isWechatMiniConfigured()) {
        return reply.code(503).type('text/html; charset=utf-8').send(FALLBACK_HTML)
      }
      try {
        const url = await createWechatMiniUrlLink()
        return reply.code(302).header('Location', url).send()
      } catch (err) {
        request.log.warn({ err }, '[miniapp-open] generate url link failed')
        return reply.code(503).type('text/html; charset=utf-8').send(FALLBACK_HTML)
      }
    },
  )
}
