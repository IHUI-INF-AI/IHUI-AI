// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代领执行器的「页面动作层」（2026-12-01 从执行器里拆出来）。
 *
 * 拆出来的唯一目的：让这几个函数能被单独验证。
 * 执行器是独立进程，顶层就会跑 main()，import 它必然因为没有 payload 而崩，
 * 所以「登录墙判定 / 成功判据 / 单步执行 / 官方域名校验」这几条最关键的逻辑
 * 只能永远靠人工扫码来间接验证——这正是上一版最大的验证缺口。
 *
 * 拆出来后：
 * - 执行器照旧 import 这几个函数，行为一字未改；
 * - `free-token-claim-selftest.mjs` 可以在本地假页面上把它们真跑一遍，
 *   不需要真厂商账号、不需要人扫码。
 *
 * 注意：官方域名白名单是 rules.ts 里 OFFICIAL_VENDOR_HOSTS 的镜像，
 * 单测会逐项比对两边一致，改一边必须同步改另一边。
 */

/** 官方域名白名单：与 services/free-tokens/rules.ts 的 OFFICIAL_VENDOR_HOSTS 同源。 */
export const OFFICIAL_HOSTS = [
  'siliconflow.cn',
  'siliconflow.com',
  'cloud.tencent.com',
  'hunyuan.tencent.com',
  'tencent.com',
  'moonshot.cn',
  'moonshot.ai',
  'kimi.com',
  'minimaxi.com',
  'minimax.io',
  'minimax.cn',
  'bigmodel.cn',
  'zhipuai.cn',
  'z.ai',
  'volcengine.com',
  'volces.com',
  'aliyun.com',
  'alibabacloud.com',
  'dashscope.aliyuncs.com',
  'baidubce.com',
  'qianfan.baidubce.com',
  'xfyun.cn',
  'iflytek.com',
  'modelscope.cn',
  'deepseek.com',
  'openai.com',
  'anthropic.com',
  'claude.ai',
  'openrouter.ai',
  'mistral.ai',
  'groq.com',
  'together.ai',
  'fireworks.ai',
  'perplexity.ai',
  'x.ai',
  'google.com',
]

/** 地址是否落在官方域名内（含子域）。解析失败一律判否。 */
export function isOfficial(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    return OFFICIAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  } catch {
    return false
  }
}

/**
 * 等页面稳定（2026-12-01 立）。
 *
 * 起因是 MiniMax：入口 `platform.minimax.cn/console/home` 不是服务端 302，
 * 而是整套前端加载完后由 JS 自己跳 `account.minimax.cn/unified-login`。
 * 原来执行器打开入口后固定等 2.5 秒就判「撞没撞登录墙」，跳转慢一点就会被
 * 判成「已经登录了」——接着去控制台点「接口密钥」，当然一个都找不到。
 *
 * 两步判据：
 * 1. 先等网络空闲（最多 12 秒），单页应用要把 bundle 和首屏接口都拉完才动；
 * 2. 再看 URL 连续 quietMs 不变，最多等到 maxMs。
 * 只要其中一步等到，就不会把「还在加载」误读成「不会跳」。
 */
export async function waitForPageSettled(
  page,
  { maxMs = 20_000, quietMs = 1500, stepMs = 500, networkIdleMs = 12_000 } = {},
) {
  try {
    await page.waitForLoadState('networkidle', { timeout: networkIdleMs })
  } catch {
    /* 一直有轮询请求的站点永远等不到 networkidle，不算错，往下走 URL 判据 */
  }

  const deadline = Date.now() + maxMs
  let lastUrl = page.url()
  let lastChange = Date.now()

  while (Date.now() < deadline) {
    await page.waitForTimeout(stepMs)
    const url = page.url()
    if (url !== lastUrl) {
      lastUrl = url
      lastChange = Date.now()
    } else if (Date.now() - lastChange >= quietMs) {
      return url
    }
  }
  return page.url()
}

/** 页面正文命中人工墙关键词即返回命中的那个词。 */
export async function detectHumanWall(page, words) {
  try {
    const text = await page.evaluate(() => (document.body ? document.body.innerText.slice(0, 4000) : ''))
    for (const w of words) {
      if (text.includes(w)) return w
    }
  } catch {
    /* 页面还在导航中，取不到正文就当没命中 */
  }
  return null
}

/**
 * URL 探针匹配（2026-12-01 立，替掉原来的裸子串判断）。
 *
 * 起因是一个真实的误判：硅基流动配方的登录墙写的是裸词 `login`，
 * 而控制台里存在 `/console/login-history` 这类页面——URL 里带 login、
 * 但人早就登录完了。裸子串会把它判成「还在登录墙」，流程就永远不往下走。
 *
 * 两种写法分开处理：
 * - 带点的（`account.siliconflow`、`console.cloud.tencent.com`）当域名看待，
 *   按主机名匹配，允许前缀子域；
 * - 不带的（`login`、`/login`、`zh/login`）当路径看待，按**路径段**匹配，
 *   `login` 只认 `/login` 或 `/zh/login` 这种整段，不认 `login-history`。
 */
export function urlProbeHit(url, keys) {
  if (!Array.isArray(keys) || keys.length === 0) return false
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase()
  const segs = parsed.pathname.toLowerCase().split('/').filter(Boolean)

  return keys.some((raw) => {
    const key = String(raw ?? '').trim().toLowerCase()
    if (!key) return false

    if (key.includes('.')) {
      // 域名写法：允许 key 作为主机名的一段出现（account.siliconflow ⊂ account.siliconflow.cn）
      return host === key || host.endsWith(`.${key}`) || host.includes(key)
    }

    const keySegs = key.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)
    if (!keySegs.length) return false
    for (let i = 0; i + keySegs.length <= segs.length; i++) {
      let all = true
      for (let j = 0; j < keySegs.length; j++) {
        if (segs[i + j] !== keySegs[j]) {
          all = false
          break
        }
      }
      if (all) return true
    }
    return false
  })
}

/**
 * 页面是不是「打不开」的错误页。
 *
 * 2026-12-01 真机踩到：MiniMax 的登录页在 Edge 里自己跳成了
 * `chrome-error://chromewebdata/`（本地代理/证书/网络栈任一环节抽风都会这样），
 * 而当时的成功判据只认域名 `platform.minimax.cn`，错误页上 URL 一瞬命中
 * 就报了 succeeded——用户实际什么都没拿到，日志里却写着成功。
 * 错误页必须单独认出来，既不能算成功，也不能当成"登录完了"。
 */
export async function isBrokenPage(page) {
  try {
    const url = page.url()
    if (url.startsWith('chrome-error://') || url.startsWith('edge-error://')) return true
    const text = await page.evaluate(() => (document.body ? document.body.innerText.slice(0, 800) : ''))
    return /无法访问此页面|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_TIMED_OUT|ERR_CERT|ERR_FAILED|ERR_TUNNEL|ERR_INTERNET_DISCONNECTED|此网站无法提供安全连接/.test(
      text,
    )
  } catch {
    /* 页面正在切换时可能取不到，当作没坏 */
    return false
  }
}

/**
 * 成功判据：先排除登录墙，再看 URL 片段或页面元素。
 *
 * 与上一版的两处差别：
 * 1. URL 判断改走 urlProbeHit，不再用裸 `url.includes('login')` 兜底
 *    （那个兜底会误伤 `/console/login-history` 这类正常成功页）；
 * 2. 不再是「一瞥即判」：点完创建按钮后真实页面要一两秒才把密钥渲染出来，
 *    现在给它一个等待窗口（默认 10 秒），每 1 秒复查一次 URL 与元素。
 *    窗口内没等到才算失败——这比"没看到就判失败"少一类假阴性。
 * 3. 错误页一律不算成功：URL 命中域名只说明"跳转发生过"，不代表页面活了。
 */
export async function detectSuccess(page, recipe, loginBlocked) {
  const waitMs = recipe.success.waitMs ?? 10_000
  const deadline = Date.now() + waitMs

  do {
    if (await isBrokenPage(page)) return false
    if (!(await loginBlocked())) {
      if (urlProbeHit(page.url(), recipe.success.urlIncludes)) return true
      for (const sel of recipe.success.candidates ?? []) {
        try {
          if (await page.locator(sel).first().isVisible({ timeout: 1500 })) return true
        } catch {
          /* 不匹配继续试下一个 */
        }
      }
    }
    if (Date.now() >= deadline) break
    await page.waitForTimeout(1000)
  } while (true)

  return false
}

/** 执行一步。click/fill 都按候选顺序试第一个可见的。 */
export async function runStep(page, step) {
  const timeout = step.timeoutMs ?? 15_000
  try {
    if (step.action === 'navigate') {
      if (!isOfficial(step.url)) return { ok: false, detail: `拒绝进入非官方地址 ${step.url}` }
      await page.goto(step.url, { waitUntil: 'domcontentloaded', timeout })
      await page.waitForTimeout(1500)
      return { ok: true, detail: page.url() }
    }

    if (step.action === 'wait') {
      for (const sel of step.candidates ?? []) {
        try {
          await page.waitForSelector(sel, { timeout: Math.min(timeout, 10_000), state: 'visible' })
          return { ok: true, detail: `出现：${sel}` }
        } catch {
          /* 换下一个候选 */
        }
      }
      return { ok: false, detail: '候选元素都没出现' }
    }

    // click / fill：先按候选找元素
    let target = null
    let usedSelector = ''
    const deadline = Date.now() + timeout
    while (!target && Date.now() < deadline) {
      for (const sel of step.candidates ?? []) {
        try {
          const loc = page.locator(sel).first()
          if ((await loc.count()) > 0 && (await loc.isVisible())) {
            target = loc
            usedSelector = sel
            break
          }
        } catch {
          /* 选择器语法或元素暂不可用，继续下一个 */
        }
      }
      if (!target) await page.waitForTimeout(600)
    }
    if (!target) return { ok: false, detail: '候选元素都没找到' }

    if (step.action === 'click') {
      await target.click({ timeout: 8_000 }).catch(async () => {
        // 被浮层挡住时退回 DOM 点击，不用真实鼠标轨迹
        await target.evaluate((el) => el.click())
      })
      await page.waitForTimeout(1400)
      return { ok: true, detail: `点击 ${usedSelector}` }
    }

    if (step.action === 'fill') {
      await target.fill(step.value ?? '', { timeout: 8_000 })
      await page.waitForTimeout(600)
      return { ok: true, detail: `填入 ${usedSelector}` }
    }

    return { ok: false, detail: `不支持的动作 ${step.action}` }
  } catch (e) {
    return { ok: false, detail: `${step.action} 异常：${String(e.message).slice(0, 200)}` }
  }
}

/**
 * 单步执行 + 一次页面重载重试。
 *
 * 真实控制台的失败大多不是选择器写错，而是第一次进去时页面还没渲染完、或者被新手
 * 引导浮层压着，元素在但点不到。这种失败 reload 一次往往就好了；直接判死只会让用户
 * 白等一场。只在非 navigate 步骤上重试——navigate 本身就是在换页，重载没有意义。
 *
 * 重载可能把登录态弄丢（会话过期、站点自己清了 cookie），所以调用方可以传
 * loginWallCheck：命中就如实回 hitLoginWall，别让后续步骤在登录页上瞎点。
 */
export async function runStepWithRecovery(
  page,
  step,
  { reloadTimeoutMs = 20_000, settleMaxMs = 15_000, loginWallCheck } = {},
) {
  const first = await runStep(page, step)
  if (first.ok || step.action === 'navigate') return { ...first, recovered: false }

  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: reloadTimeoutMs })
  } catch {
    return { ...first, recovered: false }
  }

  try {
    await waitForPageSettled(page, { maxMs: settleMaxMs })
  } catch {
    /* 等不稳也照样再试一次：下一步本来就是找元素 */
  }

  if (typeof loginWallCheck === 'function') {
    try {
      if (await loginWallCheck()) {
        return {
          ok: false,
          recovered: true,
          hitLoginWall: true,
          detail: '重载后回到了登录页，登录态可能已失效',
          firstDetail: first.detail,
        }
      }
    } catch {
      /* 判不了就当没撞墙，让下一步自己暴露问题 */
    }
  }

  const second = await runStep(page, step)
  return { ...second, recovered: true, firstDetail: first.detail }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
