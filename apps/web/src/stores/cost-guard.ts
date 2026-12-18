// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { create } from 'zustand'

/**
 * 成本预检/对比状态(P3 #43 成本协商代理 v1,2026-09-16 立)。
 *
 * v1 = 知情闭环:发送前预检(估算 tokens + 费用)展示,流结束后展示实际 tokens
 * 对比。阻塞式协商(超预算弹「继续/精简」)为阶段2。
 * 独立 store(不进 chat store):chat store 是并发改动热点,成本护栏解耦在外。
 */

export interface CostEstimate {
  /** 估算输入 tokens(字符数/3 中文近似) */
  estimatedTokensIn: number
  /** 估算输出 tokens(P75 保守上界,兼容旧字段) */
  estimatedTokensOut: number
  /** 估算输出 tokens 的 P50 下界;缺省表示后端未返回区间 */
  estimatedTokensOutLow?: number
  /** USD(round 6 位);priced=false 表示仅兜底价,数字仅供参考 */
  estimatedCostUsd: number
  /** USD 的 P50 下界;缺省表示后端未返回区间 */
  estimatedCostUsdLow?: number
  priced: boolean
}

interface CostGuardState {
  /** 最近一次发送的预检结果(null = 尚无/已过期) */
  estimate: CostEstimate | null
  /** 流结束后的实际 tokens(done/usage 事件) */
  actualTokens: number | null
  /** P3 #43 阶段2(2026-09-16 立):阻塞协商——非 null 时输入区上方渲染确认条,
   *  resolve(true)=继续发送 / resolve(false)=取消发送。 */
  pendingConfirm: ((ok: boolean) => void) | null
  setEstimate: (e: CostEstimate | null) => void
  setActualTokens: (n: number | null) => void
  setPendingConfirm: (p: ((ok: boolean) => void) | null) => void
}

/** 阻塞协商阈值(USD):估算超过此值且开关开启时弹确认条。 */
export const COST_NEGOTIATION_THRESHOLD_USD = 0.5

/** 用户偏好开关(localStorage 键):阻塞协商默认关闭(v1 知情为主,阶段2 显式开启)。 */
export function isCostNegotiationEnabled(): boolean {
  try {
    return localStorage.getItem('ihui_cost_negotiation') === 'on'
  } catch {
    return false
  }
}

export const useCostGuardStore = create<CostGuardState>((set) => ({
  estimate: null,
  actualTokens: null,
  pendingConfirm: null,
  setEstimate: (estimate) => set({ estimate, actualTokens: null }),
  setActualTokens: (actualTokens) => set({ actualTokens }),
  setPendingConfirm: (pendingConfirm) => set({ pendingConfirm }),
}))
