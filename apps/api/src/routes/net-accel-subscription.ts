// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import type { FastifyPluginAsync } from 'fastify'
import { checkAuth } from '../plugins/auth.js'
import { error, success } from '../utils/response.js'
import {
  buildNetAccelSubUrl,
  deriveNetAccelSubToken,
  ensureNetAccelSubLink,
  NET_ACCEL_SUB_UPDATE_HOURS,
  resolveNetAccelSubConfig,
} from '../lib/net-accel-subscription.js'

export const netAccelSubscriptionRoutes: FastifyPluginAsync = async (server) => {
  // 登录用户专属：返回固定不变的手机订阅地址，并幂等落该 token 的静态订阅入口。
  server.get('/subscription', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId?.trim()
    if (!userId) {
      return reply.status(401).send(error(401, '请先登录'))
    }
    try {
      const cfg = resolveNetAccelSubConfig()
      const token = deriveNetAccelSubToken(userId, cfg.secret)
      ensureNetAccelSubLink(cfg.dir, token)
      return reply.header('Cache-Control', 'private, no-store').send(
        success({
          url: buildNetAccelSubUrl(userId, cfg),
          autoUpdateHours: NET_ACCEL_SUB_UPDATE_HOURS,
          permanent: true,
        }),
      )
    } catch (e) {
      request.log.error({ err: e }, '[net-accel-subscription] 生成个人订阅地址失败')
      return reply.status(503).send(error(503, '个人订阅地址暂时无法生成，请稍后重试'))
    }
  })
}
