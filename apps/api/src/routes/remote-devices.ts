// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 远程控制在线设备列表与远程电源 HTTP 接口（RP-60/RP-65）。
 * 服务端电源开关默认关闭：IHUI_REMOTE_POWER_SERVER=1 才开放电源指令与唤醒；
 * 关闭时列表与主机票仍可用，电源接口统一返回 409 power_disabled。
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { generateHostToken, HOST_TOKEN_TTL_SECONDS } from '@ihui/auth'
import { authenticate } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { listOnlineDevices, getLatestActivePairCode } from '../plugins/ws-remote.js'
import {
  remotePowerManager,
  errorBodyOf,
  RemotePowerError,
} from '../services/remote-power.js'

function powerServerEnabled(): boolean {
  return process.env.IHUI_REMOTE_POWER_SERVER === '1'
}

function sendPowerError(reply: FastifyReply, err: unknown): FastifyReply {
  const body = errorBodyOf(err)
  return reply.code(body.status).send(error(body.status, body.message, body.code))
}

const WAKE_STATUS_BY_REASON: Record<string, number> = {
  device_not_found: 404,
  rate_limited: 429,
  no_mac: 409,
  wol_not_supported: 409,
  no_relay: 409,
  relay_offline: 409,
  relay_failed: 409,
  target_timeout: 409,
}

export const remoteDevicesRoutes: FastifyPluginAsync = async (server) => {
  server.get('/remote/devices', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const query = (request.query ?? {}) as { includeOffline?: unknown }
    const includeOffline = query.includeOffline === '1' || query.includeOffline === 'true' || query.includeOffline === true
    await remotePowerManager.hydrate(userId)
    return reply.send(success(listOnlineDevices(userId, { includeOffline })))
  })

  // 当前登录账号最新有效的协助连接码（只回本人，5 分钟内有效；用于被控电脑端展示给用户）。
  server.get('/remote/pair-code/active', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const latest = getLatestActivePairCode(userId)
    if (!latest) return reply.send(success(null))
    const devices = listOnlineDevices(userId, { includeOffline: true })
    const device = devices.find((item) => item.deviceId === latest.deviceId)
    return reply.send(
      success({
        code: latest.code,
        expiresAt: latest.expiresAt,
        deviceId: latest.deviceId,
        deviceName: device?.name ?? '',
      }),
    )
  })

  // 管理员只读审计查询（RP-65）：只返回业务码与设备/动作/状态，不返回任何凭据、IP 或堆栈。
  server.get('/admin/remote-power/audit', { preHandler: requireAdmin }, async (request, reply) => {
    if (!powerServerEnabled()) {
      return reply.code(409).send(error(409, '远程电源能力未开启（默认关闭）', 'power_disabled'))
    }
    const query = (request.query ?? {}) as Record<string, unknown>
    const pick = (key: string): string | undefined => {
      const value = query[key]
      return typeof value === 'string' && value.trim() ? value.trim() : undefined
    }
    const limitRaw = Number(query.limit)
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : undefined
    const items = await remotePowerManager.listAuditLogs({
      userId: pick('userId'),
      deviceId: pick('deviceId'),
      action: pick('action'),
      status: pick('status'),
      limit,
    })
    return reply.send(success({ items, total: items.length }))
  })

  // 被控端（Python 独立被控端）专用长效连接票：type='host'，30 天有效，只允许 role=host。
  server.post('/remote/host-ticket', async (request, reply) => {
    await authenticate(request)
    const token = await generateHostToken(request.userId!)
    // response-sanitizer 会把字段名含 token 的值遮蔽成 "***"，端点级跳过脱敏。
    request.skipResponseSanitization = true
    return reply.send(success({ wsToken: token, expiresIn: HOST_TOKEN_TTL_SECONDS }))
  })

  // 远程开机（WOL）：同账号下同局域网在线中继代发魔术包；要求目标已上报能力与网卡信息。
  server.post('/remote/wake', async (request, reply) => {
    await authenticate(request)
    if (!powerServerEnabled()) {
      return reply.code(409).send(error(409, '远程电源能力未开启（默认关闭）', 'power_disabled'))
    }
    const body = (request.body ?? {}) as { deviceId?: unknown }
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : ''
    if (!deviceId) return reply.code(400).send(error(400, '缺少设备编号', 'invalid_request'))
    await remotePowerManager.hydrate(request.userId!)
    const result = remotePowerManager.requestWake(request.userId!, deviceId)
    if (result.ok) {
      return reply.send(
        success({
          requestId: result.requestId,
          deviceId: result.deviceId,
          via: result.via,
          mac: result.mac,
          online: result.online,
          status: result.status,
          expiresAt: result.expiresAt,
          relayDeviceId: result.relayDeviceId ?? null,
          attempts: result.attempts ?? 0,
        }),
      )
    }
    const reason = (result as { reason?: string }).reason || 'relay_failed'
    const status = WAKE_STATUS_BY_REASON[reason] ?? 409
    const code = reason === 'device_not_found' ? 'device_not_found' : reason
    return reply.code(status).send(error(status, errorBodyOf(new RemotePowerError(status, code)).message, code))
  })

  server.post('/remote/devices/:deviceId/power-intents', async (request, reply) => {
    await authenticate(request)
    if (!powerServerEnabled()) {
      return reply.code(409).send(error(409, '远程电源能力未开启（默认关闭）', 'power_disabled'))
    }
    const params = request.params as { deviceId?: string }
    const deviceId = String(params.deviceId || '').trim()
    if (!deviceId) return reply.code(400).send(error(400, '缺少设备编号', 'invalid_request'))
    const body = (request.body ?? {}) as { action?: unknown }
    try {
      await remotePowerManager.hydrate(request.userId!)
      const result = remotePowerManager.createIntent(request.userId!, deviceId, body.action)
      return reply.send(success(result))
    } catch (err) {
      return sendPowerError(reply, err)
    }
  })

  server.post('/remote/devices/:deviceId/power', async (request, reply) => {
    await authenticate(request)
    if (!powerServerEnabled()) {
      return reply.code(409).send(error(409, '远程电源能力未开启（默认关闭）', 'power_disabled'))
    }
    const params = request.params as { deviceId?: string }
    const deviceId = String(params.deviceId || '').trim()
    if (!deviceId) return reply.code(400).send(error(400, '缺少设备编号', 'invalid_request'))
    const body = (request.body ?? {}) as { intentId?: unknown; action?: unknown; delaySec?: unknown }
    try {
      await remotePowerManager.hydrate(request.userId!)
      const result = remotePowerManager.executePower(
        request.userId!,
        deviceId,
        body.intentId,
        body.action,
        body.delaySec,
      )
      return reply.code(202).send(success(result))
    } catch (err) {
      return sendPowerError(reply, err)
    }
  })

  server.post('/remote/devices/:deviceId/power/cancel', async (request, reply) => {
    await authenticate(request)
    if (!powerServerEnabled()) {
      return reply.code(409).send(error(409, '远程电源能力未开启（默认关闭）', 'power_disabled'))
    }
    const params = request.params as { deviceId?: string }
    const deviceId = String(params.deviceId || '').trim()
    if (!deviceId) return reply.code(400).send(error(400, '缺少设备编号', 'invalid_request'))
    const body = (request.body ?? {}) as { requestId?: unknown }
    try {
      await remotePowerManager.hydrate(request.userId!)
      const result = remotePowerManager.cancelPower(request.userId!, deviceId, body.requestId)
      return reply.code(202).send(success(result))
    } catch (err) {
      return sendPowerError(reply, err)
    }
  })
}