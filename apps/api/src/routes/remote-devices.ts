// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程控制在线设备列表：控制端在点"连接"之前先问一下"我账号下现在有哪些电脑在待命"。
 * 数据源是 ws-remote 插件里的内存房间表，进程重启即空 —— 这个接口只表达"此刻能连谁"，
 * 不是设备台账（台账在 /api/devices，按 last_seen_at 判在线）。
 */
import type { FastifyPluginAsync } from 'fastify'
import { generateHostToken, HOST_TOKEN_TTL_SECONDS } from '@ihui/auth'
import { authenticate } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { listOnlineDevices, requestWake } from '../plugins/ws-remote.js'

export const remoteDevicesRoutes: FastifyPluginAsync = async (server) => {
  server.get('/remote/devices', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    return reply.send(success(listOnlineDevices(userId)))
  })

  // 被控端（手机后台常驻/桌面独立进程）专用长效连接票：type='host'，30 天有效，
  // 只允许 /ws/remote?role=host 使用，断网后原生层可用同一张票自动重连。
  server.post('/remote/host-ticket', async (request, reply) => {
    await authenticate(request)
    const token = await generateHostToken(request.userId!)
    // response-sanitizer 会把字段名含 token 的值遮蔽成 "***"，被控端拿到会连 WS 必 4003；
    // 本端点已要求 Bearer 认证，与 POST /ws/ticket 同口径：端点级跳过脱敏。
    request.skipResponseSanitization = true
    return reply.send(success({ wsToken: token, expiresIn: HOST_TOKEN_TTL_SECONDS }))
  })

  // 远程开机（WOL）：关机的电脑只有同网段的网卡听得见，所以由同账号另一台在线设备代发魔术包。
  server.post('/remote/wake', async (request, reply) => {
    await authenticate(request)
    const body = (request.body ?? {}) as { deviceId?: unknown }
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : ''
    if (!deviceId) return reply.code(400).send(error(400, '缺少设备编号'))
    const result = requestWake(request.userId!, deviceId)
    if (result.ok)
      return reply.send(
        success({ via: result.via, mac: result.mac, online: result.online === true }),
      )
    if (result.reason === 'no_mac') {
      return reply
        .code(409)
        .send(
          error(
            409,
            '这台设备还没上报过网卡地址：先让它上线一次（登录被控端），之后关机也能在这里唤醒',
            'remote.wake.no_mac',
          ),
        )
    }
    return reply
      .code(409)
      .send(
        error(
          409,
          '远程开机要借一台同网段的在线设备代发唤醒包：先开另一台电脑并登录被控端',
          'remote.wake.no_proxy',
        ),
      )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
