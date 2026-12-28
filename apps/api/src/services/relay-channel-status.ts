/**
 * 中转渠道健康聚合（单一真相源）。
 *
 * 公开监控页与首页稳定性状态必须用同一口径，避免两个页面各自解释
 * ai_relay_key_pool 的启用/健康字段后给出互相矛盾的状态。
 */

export type RelayChannelStatus = 'operational' | 'degraded' | 'down' | 'maintenance'

export interface RelayChannelKeyState {
  isEnabled: boolean
  healthStatus: string | null
}

/** 由某 provider 的 key 池健康聚合出整体状态（熔断态不计入，仅用持久化 health_status）。 */
export function aggregateRelayChannelStatus(keys: RelayChannelKeyState[]): RelayChannelStatus {
  const enabled = keys.filter((k) => k.isEnabled)
  if (enabled.length === 0) return 'maintenance'

  let healthy = 0
  let degraded = 0
  let down = 0
  for (const k of enabled) {
    const s = k.healthStatus ?? 'unknown'
    if (s === 'healthy') healthy++
    else if (s === 'degraded') degraded++
    else if (s === 'down') down++
  }

  if (healthy > 0 && down === 0 && degraded === 0) return 'operational'
  // 全部 unknown（尚未巡检/无结论）：按"暂不可服务"处理，公开标为维护中
  if (healthy === 0 && down === 0 && degraded === 0) return 'maintenance'
  // 无健康 key 但存在 down：渠道不可用
  if (down > 0 && healthy === 0) return 'down'
  // 其余（有健康但伴随降级/熔断，或仅 degraded）：部分可用 → 降级
  return 'degraded'
}
