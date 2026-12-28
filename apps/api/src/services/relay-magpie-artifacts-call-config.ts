/**
 * Magpie Artifacts call 能力声明校验（2026-12-23 第 363 批，对齐上游 ParseCallConfig）。
 * 独立小模块避免 artifacts.ts 与 call 服务互相导入成环。
 */
export const CALL_VOICES = ['buttery', 'airy', 'glassy', 'rounded'] as const
export const CALL_LANG_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/

export function validateCallConfig(raw: unknown): Record<string, unknown> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    const e = new Error('call must be an object')
    e.name = 'ArtifactCallConfigError'
    throw e
  }
  const cfg = raw as Record<string, unknown>
  if (
    cfg.voice !== undefined &&
    (typeof cfg.voice !== 'string' || !(CALL_VOICES as readonly string[]).includes(cfg.voice))
  ) {
    const e = new Error(`call.voice must be one of ${CALL_VOICES.join(', ')}`)
    e.name = 'ArtifactCallConfigError'
    throw e
  }
  if (
    cfg.language !== undefined &&
    (typeof cfg.language !== 'string' || !CALL_LANG_RE.test(cfg.language))
  ) {
    const e = new Error('call.language must be a BCP 47 tag')
    e.name = 'ArtifactCallConfigError'
    throw e
  }
  if (cfg.model !== undefined && (typeof cfg.model !== 'string' || cfg.model.length > 200)) {
    const e = new Error('call.model must be a string up to 200 chars')
    e.name = 'ArtifactCallConfigError'
    throw e
  }
  if (cfg.canShare !== undefined && typeof cfg.canShare !== 'boolean') {
    const e = new Error('call.canShare must be a boolean')
    e.name = 'ArtifactCallConfigError'
    throw e
  }
  return cfg
}
