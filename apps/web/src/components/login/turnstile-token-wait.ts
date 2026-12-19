// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 提交前等一等 Turnstile 票据（2026-12-20 立）。
 *
 * 根因背景：Turnstile 从渲染到给出 token 要数秒（实测生产 ~8 秒）。此前密码登录一点
 * 「登录」就立刻发请求，此时票据还没到 → 请求体没有 turnstileToken → 服务端 preHandler
 * 直接 403「人机验证失败,请重试」—— 用户看到的还是那句原始故障文案，且失败分支还会把
 * 验证控件重置、再等一轮。机主 2026-12-04 定案「密码登录不由前端拦提交」保持不变：
 * 这里只做**有限等待** —— 控件在场时最多等 timeoutMs 把票据等到再发；等不到照旧无票
 * 放行，是否放行仍由服务端裁决。
 */
export async function waitForTurnstileToken(opts: {
  /** 读取当前最新票据（null = 尚未通过验证） */
  read: () => string | null
  /** 控件是否真实可用（未配置 siteKey / 没套 provider 时为 false，直接放行不等） */
  enabled: boolean
  /** 最长等待毫秒 */
  timeoutMs: number
  /** 轮询间隔毫秒（默认 150） */
  pollMs?: number
}): Promise<string | null> {
  const immediate = opts.read()
  if (immediate) return immediate
  if (!opts.enabled || opts.timeoutMs <= 0) return null
  const pollMs = opts.pollMs ?? 150
  const deadline = Date.now() + opts.timeoutMs
  while (Date.now() < deadline) {
    await new Promise<void>((resolve) => setTimeout(resolve, pollMs))
    const tk = opts.read()
    if (tk) return tk
  }
  return null
}
