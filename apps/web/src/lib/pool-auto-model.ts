// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { PoolChatModel } from '@ihui/api-client'

import { fetchApi } from '@/lib/api'

/**
 * 八卡自动执行时的号池兜底选型。
 *
 * 背景(2026-12-01):平台 `auto` 路由在带工具时可能落到免费额度已耗尽的渠道(429),
 * 而用户号池里已有可用账号。点在 /start 八卡时,若当前模型仍是 `auto`,
 * 优先选一个已验证、有可调度账号、且用途是对话的号池模型,避免八卡默认链路空转。
 *
 * 只做确定性排序,不猜测未验证能力;没有可用号池模型时返回 null,继续走平台 auto。
 */
const PREFERRED_POOL_AUTO_IDS = ['DeepSeek-V4.1-Flash', 'hy4flash', 'sn-glm-5-3']

/**
 * 首屏号池清单接口在真实数据量下可能耗时数十秒。八卡点击不能被它拖住，
 * 否则用户看到的是"点了没反应"。登录态下先乐观落到首选模型，清单回来后
 * 由调用方用真实结果覆盖（仅当用户还没显式改过模型）。
 * 该 id 在管理员号池里已验证可用；服务端仍会按账号池实际能力路由。
 */
export const OPTIMISTIC_POOL_MODEL_ID = PREFERRED_POOL_AUTO_IDS[0]

function isChatCategory(category: string | undefined): boolean {
  if (!category) return true
  return category === 'chat' || category === '对话'
}

export function pickPoolAutoModel(models: PoolChatModel[]): PoolChatModel | null {
  const usable = models.filter(
    (m) => m.accountCount > 0 && m.verified !== false && isChatCategory(m.category),
  )
  for (const id of PREFERRED_POOL_AUTO_IDS) {
    const hit = usable.find((m) => m.id === id)
    if (hit) return hit
  }
  return (
    usable.find((m) => /deepseek|glm|kimi|qwen|doubao/i.test(`${m.id} ${m.name}`)) ??
    usable[0] ??
    null
  )
}

/**
 * 预取与点击共用同一份号池清单。
 *
 * 页面挂载时先预取;点击卡片若清单还没回来,直接 await 同一条 in-flight,
 * 不依赖 React state 是否已经落定。命中后进程内缓存,后续卡片点击零等待。
 * 没有可用模型时返回 null,不缓存 null(用户登录/号池补号后下一次点击可重新拿到)。
 */
let cachedPoolAutoModel: PoolChatModel | null = null
let poolAutoModelInFlight: Promise<PoolChatModel | null> | null = null

async function fetchPoolAutoModels(): Promise<PoolChatModel[]> {
  const res = await fetchApi<{ list?: PoolChatModel[] }>('/api/account-pool/models', {
    timeoutMs: 90_000,
  })
  if (!res.success) return []
  const list = res.data?.list
  return Array.isArray(list) ? list : []
}

export function getLoadedPoolAutoModel(): PoolChatModel | null {
  return cachedPoolAutoModel
}

export async function loadPoolAutoModel(): Promise<PoolChatModel | null> {
  if (cachedPoolAutoModel) return cachedPoolAutoModel
  if (poolAutoModelInFlight) return poolAutoModelInFlight
  poolAutoModelInFlight = fetchPoolAutoModels()
    .then((models) => {
      cachedPoolAutoModel = pickPoolAutoModel(models)
      return cachedPoolAutoModel
    })
    .catch(() => null)
    .finally(() => {
      poolAutoModelInFlight = null
    })
  return poolAutoModelInFlight
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
