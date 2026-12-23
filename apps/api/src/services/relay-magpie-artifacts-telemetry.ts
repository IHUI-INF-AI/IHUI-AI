/**
 * Magpie Artifacts 页面运行时遥测缓冲区（2026-12-23 第 373 批）。
 *
 * 对标上游 internal/gateway/artifacts_telemetry.go：
 * - POST /a/<ref>/_api/telemetry 接收页面未捕获异常/未处理 Promise/能力错误；
 * - 进程内环形缓冲：单制品最多 50 条、最多 500 个制品，每分钟每制品最多 60 次；
 * - 供 artifact_check(verify) 的 runtime_telemetry 字段读取。
 */
export interface ArtifactTelemetryEvent {
  kind: 'error' | 'unhandledrejection' | 'capability'
  message: string
  source?: string
  line?: number
  col?: number
  version?: number
  at: string
}

export const ARTIFACT_TELEMETRY_BODY_MAX = 8 << 10
export const ARTIFACT_TELEMETRY_PER_ART = 50
export const ARTIFACT_TELEMETRY_MAX_ARTS = 500
export const ARTIFACT_TELEMETRY_RATE_PER_MIN = 60

const telemetryBuf = new Map<string, ArtifactTelemetryEvent[]>()
const telemetryRate = new Map<string, number[]>()

export function recordArtifactTelemetry(id: string, ev: ArtifactTelemetryEvent): void {
  if (!telemetryBuf.has(id) && telemetryBuf.size >= ARTIFACT_TELEMETRY_MAX_ARTS) {
    const first = telemetryBuf.keys().next()
    if (!first.done) telemetryBuf.delete(first.value)
  }
  const list = [...(telemetryBuf.get(id) ?? []), ev]
  telemetryBuf.set(
    id,
    list.length > ARTIFACT_TELEMETRY_PER_ART
      ? list.slice(list.length - ARTIFACT_TELEMETRY_PER_ART)
      : list,
  )
}

export function recentArtifactTelemetry(id: string, version: number): ArtifactTelemetryEvent[] {
  const all = telemetryBuf.get(id)
  if (!all || all.length === 0) return []
  return all.filter(
    (ev) => !(version > 0 && ev.version !== undefined && ev.version > 0 && ev.version !== version),
  )
}

export function artifactTelemetryRateAllow(id: string, now = Date.now()): boolean {
  const cutoff = now - 60_000
  const recent = (telemetryRate.get(id) ?? []).filter((t) => t > cutoff)
  if (recent.length >= ARTIFACT_TELEMETRY_RATE_PER_MIN) {
    telemetryRate.set(id, recent)
    return false
  }
  recent.push(now)
  telemetryRate.set(id, recent)
  return true
}

/** 测试隔离：清空内存缓冲与限流计数。 */
export function resetArtifactTelemetryForTests(): void {
  telemetryBuf.clear()
  telemetryRate.clear()
}
