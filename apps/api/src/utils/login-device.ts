// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

import type { FastifyRequest } from 'fastify'
import { db } from '../db/index.js'
import { userDevices } from '@ihui/database'

/**
 * G-642(2026-09-29):设备指纹落库前归一 —— trim 首尾空白；归一后为空（如 " "）视为
 * 无指纹 ⇒ 不落库（不得把空白当有效身份）；超长（>64，即 user_devices.fingerprint_hash
 * varchar(64) 硬上限）视为非法输入拒收 —— 截断会把不同设备折到同一键上，制造假“同设备”。
 */
export function normalizeDeviceFingerprint(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (trimmed === '' || trimmed.length > 64) return undefined
  return trimmed
}

/**
 * 登录成功后登记/刷新登录设备。
 * 所有登录入口（密码/验证码/扫码/SSO/通行密钥/2FA）共用这一份实现，
 * 这样「安全中心 → 登录设备」不会因为走 SSO 登录而永远是空列表。
 */
export async function recordLoginDevice(request: FastifyRequest, userId: string): Promise<void> {
  const fingerprint = normalizeDeviceFingerprint(request.headers['x-device-fingerprint'])
  if (!fingerprint) return
  try {
    const userAgent =
      typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null
    await db
      .insert(userDevices)
      .values({
        userId,
        fingerprintHash: fingerprint,
        userAgent,
        ip: request.ip,
      })
      .onConflictDoUpdate({
        target: [userDevices.userId, userDevices.fingerprintHash],
        set: {
          lastSeenAt: new Date(),
          userAgent,
          ip: request.ip,
        },
      })
  } catch (devErr) {
    request.log.warn({ err: String(devErr), userId }, 'login device upsert failed (non-fatal)')
  }
}
