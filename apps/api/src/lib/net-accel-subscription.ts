// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 手机 Clash Meta「网络加速 · 8K」个人专属订阅地址。
 *
 * 为什么每个账号一条独立地址：
 *   - 旧实现全站共用一个写死地址，谁拿到都能订阅，也无法区分用户；
 *   - 现在按 userId 做 HMAC-SHA256 派生固定 token，同一账号永远得到同一地址，换账号必不同；
 *   - 每个有效 token 在订阅目录 users/ 下有一条符号链接指向 current.yaml，
 *     current.yaml 每 4 小时原子替换后，所有用户的地址自动拿到最新节点；
 *   - 只有登录用户调用 /api/net-accel/subscription 才会落这条符号链接，伪造 token 一律 404。
 *
 * 注意：NET_ACCEL_SUB_SECRET 决定 token 派生结果，生产必须长期固定；未配置时回落到 JWT_SECRET。
 */
import { createHmac } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const NET_ACCEL_SUB_DEFAULT_DIR = 'C:/ProgramData/ihui-net-accel/mobile-sub'
export const NET_ACCEL_SUB_DEFAULT_BASE_URL = 'https://fast.aizhs.top:8444'
export const NET_ACCEL_SUB_UPDATE_HOURS = 4

export interface NetAccelSubConfig {
  dir: string
  baseUrl: string
  secret: string
}

export function resolveNetAccelSubConfig(
  env: NodeJS.ProcessEnv = process.env,
): NetAccelSubConfig {
  return {
    dir: env.IHUI_NET_ACCEL_SUB_DIR?.trim() || NET_ACCEL_SUB_DEFAULT_DIR,
    baseUrl: (env.IHUI_NET_ACCEL_SUB_BASE_URL?.trim() || NET_ACCEL_SUB_DEFAULT_BASE_URL).replace(
      /\/+$/,
      '',
    ),
    secret:
      env.NET_ACCEL_SUB_SECRET?.trim() ||
      env.JWT_SECRET?.trim() ||
      'ihui-net-accel-dev-sub-secret',
  }
}

/** 同一 userId 恒定同一个 32 位十六进制 token；不同 userId 必不同。 */
export function deriveNetAccelSubToken(userId: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`ihui-net-accel-sub:v1:${userId}`)
    .digest('hex')
    .slice(0, 32)
}

export function buildNetAccelSubUrl(
  userId: string,
  cfg: NetAccelSubConfig = resolveNetAccelSubConfig(),
): string {
  const token = deriveNetAccelSubToken(userId, cfg.secret)
  return `${cfg.baseUrl}/8k-${token}.yaml`
}

/**
 * 幂等确保该 token 的订阅符号链接存在（指向 current.yaml）。
 * 已存在时直接返回，不重复写盘；并发请求同时创建时由 EEXIST 收敛。
 */
export function ensureNetAccelSubLink(
  dir: string,
  token: string,
  createLink: (target: string, linkPath: string) => void = (target, linkPath) => {
    fs.symlinkSync(target, linkPath, 'file')
  },
): string {
  const usersDir = path.join(dir, 'users')
  fs.mkdirSync(usersDir, { recursive: true })
  const linkPath = path.join(usersDir, `8k-${token}.yaml`)
  try {
    fs.lstatSync(linkPath)
    return linkPath
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
  }
  const target = path.join(dir, 'current.yaml')
  try {
    createLink(target, linkPath)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
  }
  return linkPath
}
