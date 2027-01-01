// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { FastifyPluginAsync } from 'fastify'
import {
  buildAlipayMiniappWebUrl,
  findMiniappPlatform,
  type MiniappPlatform,
} from '@ihui/shared/constants/miniapp-platforms'
import { createWechatMiniUrlLink, isWechatMiniConfigured } from '../services/oauth-providers.js'
import { IHUI_STATIC_FONT_STACK, ihuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'

const FALLBACK_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>暂时无法打开小程序</title>
${ihuiStaticFontsStyleTag()}
</head>
<body style="font-family:${IHUI_STATIC_FONT_STACK};padding:32px;line-height:1.7;color:#111">
<h2 style="margin:0 0 12px;font-size:18px">暂时无法直接打开小程序</h2>
<p style="margin:0;color:#666">请返回设置页，扫描对应平台的小程序码进入。</p>
</body>
</html>`

function fallbackHtml(platform: MiniappPlatform | undefined): string {
  if (!platform) return FALLBACK_HTML
  const label = platform.id === 'wechat' ? '微信' : platform.id === 'alipay' ? '支付宝' : '抖音'
  return FALLBACK_HTML.replace('扫描对应平台的小程序码进入', `使用${label}扫描小程序码进入`)
}

/**
 * 设置页「小程序」卡片点击入口。
 *
 * 微信：浏览器打开 `/api/public/miniapp/open?platform=wechat` → 302 到现生成的 URL Link（每点现生成一条）。
 * 支付宝：302 到支付宝官方 HTTPS 跳转页，由官方页面唤起支付宝小程序。
 * 抖音：前端直接使用端内 scheme（`getMiniappOpenHref`），不经过 HTTP 302，避免自定义协议跳转被浏览器拦截。
 */
export const miniappOpenRoutes: FastifyPluginAsync = async (server) => {
  server.get(
    '/open',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      reply.header('Cache-Control', 'no-store')
      const query = request.query as { platform?: string } | undefined
      const platform = findMiniappPlatform(query?.platform?.trim() || 'wechat')
      if (!platform) {
        return reply.code(400).type('text/html; charset=utf-8').send(FALLBACK_HTML)
      }

      if (platform.id === 'alipay') {
        return reply.code(302).header('Location', buildAlipayMiniappWebUrl(platform.appId)).send()
      }

      if (platform.id !== 'wechat') {
        return reply.code(400).type('text/html; charset=utf-8').send(fallbackHtml(platform))
      }

      if (!isWechatMiniConfigured()) {
        return reply.code(503).type('text/html; charset=utf-8').send(fallbackHtml(platform))
      }
      try {
        const url = await createWechatMiniUrlLink()
        return reply.code(302).header('Location', url).send()
      } catch (err) {
        request.log.warn({ err }, '[miniapp-open] generate url link failed')
        return reply.code(503).type('text/html; charset=utf-8').send(fallbackHtml(platform))
      }
    },
  )
}
