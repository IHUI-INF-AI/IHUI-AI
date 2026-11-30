// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top


/**
 * 写令牌缓存的“会话结束”清收口登记表（叶子模块）。
 *
 * 为什么不直接在 `session-private-reset.ts` 里 import `spec-token.ts`：
 * auth → session-private-reset → spec-token → `@/lib/api` → auth 会形成环。
 * 本模块不 import 任何 store / api，只存一个回调集合：
 *  - `spec-token.ts` 在模块加载时登记自己的 `clearSpecTokens`；
 *  - 登出清收口只调 `resetAllSpecTokens()`，不需要认识 GenUI。
 *
 * 若页面从未加载过 GenUI，登记表为空，调用是 no-op —— 此时也确实没有令牌可清。
 */

const resetters = new Set<() => void>()

/** 由令牌模块在加载时登记；重复调用同一函数不会重复登记。 */
export function registerSpecTokenReset(resetter: () => void): void {
  resetters.add(resetter)
}

/** 登出 / 会话被动失效时调用：清缓存、定时器与 STALE 锁，失败不打断登出主流程。 */
export function resetAllSpecTokens(): void {
  for (const resetter of resetters) {
    try {
      resetter()
    } catch {
      // 单个清理器失败不阻塞其余清理，也不打断登出
    }
  }
}
