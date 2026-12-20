// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · 设备健康数据同步编排（与原生解耦、可单测）：
// 状态探测 → 权限申请 → 原生读取 → 清洗去重 → /api/health/records/batch 分批幂等上传。

import {
  batchHealthRecords,
  type HealthRecordInput,
  type HealthRecordSource,
} from '@ihui/api-client'

// 复用共享 API 客户端既有端点；保留本模块内部函数名，上传注入与单测契约不变。
function syncHealthRecordsBatch(source: HealthRecordSource, records: HealthRecordInput[]) {
  return batchHealthRecords({ source, records })
}
import { isHealthMetricKey } from '@ihui/shared/health'

export type DeviceHealthStatusValue =
  | 'available'
  | 'update_required'
  | 'unavailable'
  | 'unsupported_android'
  | 'unsupported_platform'
  | 'module_unavailable'
  | 'error'

export interface DeviceHealthStatus {
  status: DeviceHealthStatusValue
  available: boolean
  hasPermissions: boolean
  grantedCount?: number
  requiredCount?: number
}

export interface DeviceHealthPermissionResult {
  granted: boolean
  grantedCount?: number
  requiredCount?: number
  grantedPermissions?: string[]
}

export interface DeviceHealthRecord {
  metric: string
  value: number
  measuredAt: string
  externalId: string
  note?: string | null
}

export interface DeviceHealthRawData {
  records: DeviceHealthRecord[]
  windowDays?: number
  warnings?: string[]
}

export interface DeviceHealthNative {
  getStatus: () => Promise<DeviceHealthStatus>
  requestPermissions: () => Promise<DeviceHealthPermissionResult>
  readHealthData: (days: number) => Promise<DeviceHealthRawData>
}

export type DeviceSyncFailureReason =
  | 'module_unavailable'
  | 'unsupported_android'
  | 'unsupported_platform'
  | 'update_required'
  | 'unavailable'
  | 'permission_required'
  | 'permission_denied'
  | 'read_failed'
  | 'upload_failed'
  | 'error'

export type DeviceSyncResult =
  | {
      ok: true
      kind: 'synced'
      synced: number
      received: number
      rejected: number
      windowDays: number
      warnings: string[]
    }
  | {
      ok: true
      kind: 'no_data'
      synced: 0
      received: 0
      rejected: 0
      windowDays: number
      warnings: string[]
    }
  | {
      ok: false
      reason: DeviceSyncFailureReason
      message?: string
      synced?: number
      windowDays?: number
    }

export interface SyncDeviceHealthOptions {
  /** 读取最近多少天，默认 14，范围 1–90 */
  days?: number
  /** 没有权限时是否主动拉起授权弹窗；自动同步传 false */
  requestPermissions?: boolean
  /** 测试注入上传函数 */
  upload?: typeof syncHealthRecordsBatch
}

const BATCH_LIMIT = 500

type UploadFn = (
  source: HealthRecordSource,
  records: HealthRecordInput[],
) => Promise<Awaited<ReturnType<typeof syncHealthRecordsBatch>>>

function errorCodeOf(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code
    if (typeof code === 'string') return code
  }
  return ''
}

function errorMessageOf(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  return ''
}

export function normalizeDeviceRecords(input: unknown): {
  records: HealthRecordInput[]
  dropped: number
} {
  if (!Array.isArray(input)) return { records: [], dropped: 0 }
  let dropped = 0
  const byExternalId = new Map<string, HealthRecordInput>()
  for (const item of input) {
    if (!item || typeof item !== 'object') {
      dropped += 1
      continue
    }
    const raw = item as Record<string, unknown>
    const metric = typeof raw.metric === 'string' ? raw.metric : ''
    const value = typeof raw.value === 'number' && Number.isFinite(raw.value) ? raw.value : null
    const measuredAt = typeof raw.measuredAt === 'string' ? raw.measuredAt : ''
    const externalId = typeof raw.externalId === 'string' ? raw.externalId.trim() : ''
    const note =
      typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim().slice(0, 1000) : null
    if (!isHealthMetricKey(metric) || value === null || !measuredAt || !externalId) {
      dropped += 1
      continue
    }
    if (Number.isNaN(new Date(measuredAt).getTime())) {
      dropped += 1
      continue
    }
    byExternalId.set(externalId, {
      metric,
      value,
      valueText: null,
      measuredAt,
      source: 'health_connect',
      externalId,
      note,
    })
  }
  return { records: Array.from(byExternalId.values()), dropped }
}

export function chunkRecords<T>(records: T[], size = BATCH_LIMIT): T[][] {
  if (size <= 0) return [records]
  const chunks: T[][] = []
  for (let i = 0; i < records.length; i += size) {
    chunks.push(records.slice(i, i + size))
  }
  return chunks
}

function statusFailure(status: DeviceHealthStatus): DeviceSyncFailureReason {
  switch (status.status) {
    case 'module_unavailable':
      return 'module_unavailable'
    case 'unsupported_android':
      return 'unsupported_android'
    case 'unsupported_platform':
      return 'unsupported_platform'
    case 'update_required':
      return 'update_required'
    case 'unavailable':
      return 'unavailable'
    default:
      return 'unavailable'
  }
}

/**
 * 拉取手机健康数据并上传到服务端。
 * 任意步骤失败返回结构化原因，UI 按 reason 显示可读提示；不会抛出异常。
 */
export async function syncDeviceHealth(
  native: DeviceHealthNative | null,
  options: SyncDeviceHealthOptions = {},
): Promise<DeviceSyncResult> {
  const days = Math.min(90, Math.max(1, Math.floor(options.days ?? 14)))
  const upload: UploadFn = options.upload ?? syncHealthRecordsBatch

  if (!native) {
    return { ok: false, reason: 'module_unavailable', windowDays: days }
  }

  let status: DeviceHealthStatus
  try {
    status = await native.getStatus()
  } catch (err) {
    return { ok: false, reason: 'error', message: errorMessageOf(err), windowDays: days }
  }
  if (!status.available) {
    return { ok: false, reason: statusFailure(status), windowDays: days }
  }

  if (!status.hasPermissions) {
    if (!options.requestPermissions) {
      return { ok: false, reason: 'permission_required', windowDays: days }
    }
    try {
      const perm = await native.requestPermissions()
      const grantedCount = perm.grantedCount ?? (perm.granted ? (status.requiredCount ?? 1) : 0)
      if (!perm.granted && grantedCount <= 0) {
        return { ok: false, reason: 'permission_denied', windowDays: days }
      }
    } catch (err) {
      const message = errorMessageOf(err)
      const code = errorCodeOf(err)
      const reason: DeviceSyncFailureReason =
        code.includes('UNAVAILABLE') || message.includes('E_HEALTH_CONNECT_UNAVAILABLE')
          ? 'unavailable'
          : 'permission_denied'
      return { ok: false, reason, message, windowDays: days }
    }
  }

  let raw: DeviceHealthRawData
  try {
    raw = await native.readHealthData(days)
  } catch (err) {
    const message = errorMessageOf(err)
    const code = errorCodeOf(err)
    if (message.includes('E_PERMISSION_REQUIRED') || message.includes('E_PERMISSION_DENIED')) {
      return { ok: false, reason: 'permission_denied', message, windowDays: days }
    }
    if (message.includes('E_HEALTH_CONNECT_UNAVAILABLE') || code.includes('UNAVAILABLE')) {
      return { ok: false, reason: 'unavailable', message, windowDays: days }
    }
    return { ok: false, reason: 'read_failed', message, windowDays: days }
  }

  const warnings = Array.isArray(raw?.warnings)
    ? raw.warnings.filter((w): w is string => typeof w === 'string')
    : []
  const { records } = normalizeDeviceRecords(raw?.records)
  if (!records.length) {
    return {
      ok: true,
      kind: 'no_data',
      synced: 0,
      received: 0,
      rejected: 0,
      windowDays: days,
      warnings,
    }
  }

  let synced = 0
  let rejected = 0
  const chunks = chunkRecords(records, BATCH_LIMIT)
  for (const chunk of chunks) {
    try {
      const res = await upload('health_connect', chunk)
      if (!res.success) {
        return {
          ok: false,
          reason: 'upload_failed',
          message: res.error,
          synced,
          windowDays: days,
        }
      }
      synced += res.data.synced
      rejected += res.data.rejected?.length ?? 0
    } catch (err) {
      return {
        ok: false,
        reason: 'upload_failed',
        message: errorMessageOf(err),
        synced,
        windowDays: days,
      }
    }
  }

  return {
    ok: true,
    kind: 'synced',
    synced,
    received: records.length,
    rejected,
    windowDays: days,
    warnings,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
