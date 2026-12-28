/**
 * Magpie Artifacts server 能力声明（第 358 批）。
 * 无依赖小模块，发布校验与同步服务共用一份判据，避免 artifacts.ts 循环引用。
 */
import { isValidRelativeHandlerPath } from './relay-magpie-artifacts-endpoints-config.js'

export class ServerConfigError extends Error {
  readonly code = 'bad_capabilities'
}

export interface ServerConfig {
  scope: string
  entry?: string
}

export function validateServerCapability(raw: Record<string, unknown>): void {
  if (raw.scope !== undefined) {
    if (typeof raw.scope !== 'string' || !raw.scope.trim() || raw.scope.length > 200) {
      throw new ServerConfigError('server.scope must be a non-empty string up to 200 chars')
    }
  }
  if (raw.entry !== undefined && !isValidRelativeHandlerPath(raw.entry)) {
    throw new ServerConfigError(
      'server.entry must be a relative supporting file path without .. or _api/',
    )
  }
}

export function parseServerConfig(raw: unknown): ServerConfig {
  const cfg =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const scope =
    typeof cfg.scope === 'string' && cfg.scope.trim() ? cfg.scope.trim().slice(0, 200) : 'artifact'
  const entry = typeof cfg.entry === 'string' && cfg.entry.trim() ? cfg.entry.trim() : ''
  return { scope, ...(entry ? { entry } : {}) }
}
