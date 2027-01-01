// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 永久保活档(keepAliveForever)判据锁(2026-10-31 立)。
 *
 * 钉的是「掉线就登不回来」这一枚号不会静默死掉的四条边界:
 *  1. 登记判据只认布尔 true(jsonb 里的 "true" 字符串/缺失/坏形态一律不算);
 *  2. 让位/接管的三态(2026-11-10 C 档改造):接管必须「探测明确没在跑 ∧ 心跳已过 TTL(或没有)」
 *     两条证据同向;在跑/未判定一律让位 —— 这一枚的失效方向 = 多让(顶掉机主客户端不可逆);
 *  3. 空闲保活候选面在给了 foreverCutoff 时确实把 jsonb 判据带进 SQL,不给时形状与历史逐字一致
 *     (普通号窗口不能被我这次改动悄悄挪走);
 *  4. 解摘档只吃「已摘除 ∧ 永久保活 ∧ 退避达标」这一交集,且解摘写回把摘除态打回 false。
 *
 * 判据全部 import 生产端(scheduler 的导出与运行时 toQuery()),测试内不复制第二份规则(§0.6);
 * 零真实 DB/Redis,也不打上游 —— 真刷 Trae 会把机主正在用的客户端顶下线(2026-10-24 实测),
 * 那一条不在这里验,由 --explain 的闸位读数 + 承载腿实测负责。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.NODE_ENV = 'test'
})

const updates = vi.hoisted(() => [] as Record<string, unknown>[])

vi.mock('../src/db/index.js', () => {
  const withSettlers = (step: Record<string, unknown>, resolver: () => unknown[]) => {
    step.then = (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
      Promise.resolve(resolver()).then(resolve, reject)
    step.catch = (reject?: (e: unknown) => void) => Promise.resolve(resolver()).catch(reject)
    step.finally = (fn?: () => void) => Promise.resolve(resolver()).finally(fn)
    return step
  }
  const chainSelect = () => {
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'limit', 'offset', 'orderBy', 'groupBy']) {
      step[m] = vi.fn(() => step)
    }
    return withSettlers(step, () => [])
  }
  const chainWrite = () => {
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'returning', 'values']) {
      step[m] = vi.fn(() => step)
    }
    step.set = vi.fn((payload: Record<string, unknown>) => {
      updates.push(payload)
      return step
    })
    return withSettlers(step, () => [])
  }
  return {
    db: { select: chainSelect, execute: vi.fn(async () => []), update: chainWrite },
    dbRead: { select: chainSelect },
  }
})

const S = await import('../src/services/relay-account-pool-scheduler.js')
const { PgDialect } = await import('drizzle-orm/pg-core')

const NOW = new Date('2026-11-01T12:00:00.000Z')
const FUTURE = new Date('2026-11-14T08:57:25.000Z')
const iso = (d: Date) => d.toISOString()

/**
 * 把 drizzle 片段渲染成 SQL 文本 + 参数(与 relay-account-pool-scheduler.test.ts 同一把
 * render 技术):裸 SQL 片段没有 dialect 上下文,`frag.toQuery()` 会死在 inlineParams 上,
 * 而 PgDialect().sqlToQuery 是仓里已经验证可用的那条渲染路。
 */
const q = (frag: unknown) => {
  const built = new PgDialect().sqlToQuery(frag as never)
  return { sql: built.sql, params: built.params as unknown[] }
}

/** 薄壳是仓根的 .mjs,vitest 的 root/alias 会把 `../../scripts` 折成 `/scripts` ⇒ 走 file URL */
const keepaliveShell = async () =>
  (
    await import(
      /* @vite-ignore */ new URL('../../../scripts/relay-account-keepalive.mjs', import.meta.url)
        .href
    )
  ).__test__

describe('永久保活登记判据 keepAliveForeverOf', () => {
  it('① 布尔 true 才算登记', () => {
    expect(S.keepAliveForeverOf({ extraMetadata: { keepAliveForever: true } })).toBe(true)
  })
  it('② 字符串 "true"/数字 1/缺失/坏形态一律不算(不靠宽松转换把未登记的号当成已登记)', () => {
    for (const meta of [
      { keepAliveForever: 'true' },
      { keepAliveForever: 1 },
      { keepAliveForever: false },
      {},
      null,
      undefined,
      'not-an-object',
    ]) {
      expect(S.keepAliveForeverOf({ extraMetadata: meta as unknown })).toBe(false)
    }
  })
  it('③ 登记键名单源 = 导出的常量(键名一旦改名,测试与判据一起挪,不会各留一份)', () => {
    expect(S.KEEPALIVE_FOREVER_KEY).toBe('keepAliveForever')
    expect(S.CLIENT_ACTIVE_AT_KEY).toBe('clientActiveAt')
    expect(S.keepAliveForeverOf({ extraMetadata: { [S.KEEPALIVE_FOREVER_KEY]: true } })).toBe(true)
  })
})

describe('客户端心跳判据 clientActiveAtOf', () => {
  it('④ 合法 ISO 解得开;坏串/缺失/非字符串 ⇒ null(= 静默,由池接管)', () => {
    expect(S.clientActiveAtOf({ extraMetadata: { clientActiveAt: iso(NOW) } })).toEqual(NOW)
    for (const raw of [undefined, null, '', 'not-a-date', 12, {}, { x: 1 }]) {
      expect(S.clientActiveAtOf({ extraMetadata: { clientActiveAt: raw } })).toBeNull()
    }
    expect(S.clientActiveAtOf({})).toBeNull()
  })
})

describe('让位/接管 shouldDeferRefresh(C 档 2026-11-10:接管前当场再探测)', () => {
  const staleHeartbeat = new Date(NOW.getTime() - (S.CLIENT_ACTIVE_TTL_MS + 60_000))
  const freshHeartbeat = new Date(NOW.getTime() - 5 * 60 * 1000)
  const foreverRow = (clientActiveAt: Date | null) => ({
    providerCode: 'trae',
    tokenExpiresAt: FUTURE,
    extraMetadata: {
      [S.KEEPALIVE_FOREVER_KEY]: true,
      ...(clientActiveAt ? { [S.CLIENT_ACTIVE_AT_KEY]: iso(clientActiveAt) } : {}),
    },
  })
  it('⑤ 永久保活 + 心跳新鲜 ⇒ 让位(绝不顶掉正在续期的客户端)', () => {
    expect(S.shouldDeferRefresh(foreverRow(freshHeartbeat), NOW)).toBe(true)
  })
  it('⑥ 永久保活 + 心跳陈旧 + 探测「在跑」⇒ 仍让位(心跳陈旧只是第二道缓冲,C 档核心格)', () => {
    expect(S.shouldDeferRefresh(foreverRow(staleHeartbeat), NOW, process.env, true)).toBe(true)
  })
  it('⑥b 永久保活 + 心跳陈旧 + 探测未判定/缺省 ⇒ 让位(默认方向=多让;量不到绝不接管)', () => {
    for (const probe of [undefined, null]) {
      expect(S.shouldDeferRefresh(foreverRow(staleHeartbeat), NOW, process.env, probe)).toBe(true)
    }
  })
  it('⑥c 永久保活 + 心跳陈旧 + 探测明确「没在跑」⇒ 接管(两条证据同向才授权)', () => {
    expect(S.shouldDeferRefresh(foreverRow(staleHeartbeat), NOW, process.env, false)).toBe(false)
  })
  it('⑦ 永久保活 + 从来没有心跳:未判定 ⇒ 让位;明确没在跑 ⇒ 接管', () => {
    const row = foreverRow(null)
    expect(S.shouldDeferRefresh(row, NOW)).toBe(true)
    expect(S.shouldDeferRefresh(row, NOW, process.env, null)).toBe(true)
    expect(S.shouldDeferRefresh(row, NOW, process.env, false)).toBe(false)
  })
  it('⑦b 探测「没在跑」但心跳仍新鲜 ⇒ 让位(客户端刚停,票可能还在它手里)', () => {
    expect(S.shouldDeferRefresh(foreverRow(freshHeartbeat), NOW, process.env, false)).toBe(true)
  })
  it('⑧ 永久保活不看 client-first 开关:退回 server 也让位(机主的号优先不被顶)', () => {
    const row = foreverRow(freshHeartbeat)
    expect(S.shouldDeferRefresh(row, NOW, { RELAY_TRAE_CLIENT_FIRST_REFRESH: '0' })).toBe(true)
    expect(
      S.shouldDeferRefresh(foreverRow(staleHeartbeat), NOW, {
        RELAY_TRAE_CLIENT_FIRST_REFRESH: '0',
      }),
    ).toBe(true)
  })
  it('⑧b verdict 具名结论:让位不许静默,每一枚都要答出为什么(§0.10)', () => {
    expect(S.keepAliveForeverVerdictOf(foreverRow(staleHeartbeat), NOW, true)).toEqual({
      defer: true,
      reason: 'client-running-or-unjudged',
    })
    expect(S.keepAliveForeverVerdictOf(foreverRow(staleHeartbeat), NOW, undefined)).toEqual({
      defer: true,
      reason: 'client-running-or-unjudged',
    })
    expect(S.keepAliveForeverVerdictOf(foreverRow(freshHeartbeat), NOW, false)).toEqual({
      defer: true,
      reason: 'heartbeat-fresh',
    })
    expect(S.keepAliveForeverVerdictOf(foreverRow(staleHeartbeat), NOW, false)).toEqual({
      defer: false,
      reason: 'client-stopped-and-heartbeat-stale',
    })
  })
  it('⑨ 未登记的号保持原语义:client-first + 票未过期 ⇒ 让位;票已过期 ⇒ 兜底放行', () => {
    const base = { providerCode: 'trae', tokenExpiresAt: FUTURE, extraMetadata: {} }
    expect(S.shouldDeferRefresh(base, NOW)).toBe(true)
    expect(
      S.shouldDeferRefresh({ ...base, tokenExpiresAt: new Date(NOW.getTime() - 1000) }, NOW),
    ).toBe(false)
    expect(S.shouldDeferRefresh({ ...base, tokenExpiresAt: null }, NOW)).toBe(false)
    expect(S.shouldDeferRefresh({ ...base, providerCode: 'codearts' }, NOW)).toBe(false)
    // 第四参对普通 client-first 号不生效(不让「在跑」把兜底刷新也一起让掉)
    expect(
      S.shouldDeferRefresh(
        { ...base, tokenExpiresAt: new Date(NOW.getTime() - 1000) },
        NOW,
        process.env,
        true,
      ),
    ).toBe(false)
  })
  it('⑨b server 续期档永久保活号:探测缺席不得冻结续期(否则 = 永不续期)', () => {
    // 现读反例(2026-11-10):workbuddy 三枚 forever 号 lastRefreshAt 停在 11-03/11-04,
    // 而探针表只有 trae/qoder/minimax ⇒ 恒 null ⇒ 恒让位 ⇒ token 12-03~12-09 到期后静默死亡。
    // 2026-12-30 workbuddy 已恢复 client-first(见 CLIENT_FIRST_FLAGS),这里改用不在开关表的
    // 真 server 档平台 codearts 做「非轮换型平台」对照,口径仍由 renewalPolicyOf/hasLocalRenewingClient 现读。
    const wb = foreverRow(null)
    const serverRow = { ...wb, providerCode: 'codearts' }
    expect(S.keepAliveForeverVerdictOf(serverRow, NOW, null)).toEqual({
      defer: false,
      reason: 'client-stopped-and-heartbeat-stale',
    })
    expect(S.shouldDeferRefresh(serverRow, NOW, process.env, undefined)).toBe(false)
    // ⑨b 与 2026-11-14 根治对齐:非轮换型平台(codearts)客户端在跑也**不再让位** ——
    // 「顶号」损伤只存在于客户端同样握着轮换型 rt 的平台;让位只会让续期全押在「客户端每
    // 10 分钟回灌」这条脆弱腿上(11-13 实测两枚 401)。
    expect(S.shouldDeferRefresh(serverRow, NOW, process.env, true)).toBe(false)
    // client-first 档不受这条放宽影响:未判定照样让位
    const miniRow = { ...wb, providerCode: 'minimax' }
    expect(S.shouldDeferRefresh(miniRow, NOW, process.env, undefined)).toBe(true)
    expect(S.shouldDeferRefresh(miniRow, NOW, process.env, null)).toBe(true)
    // 退回 server 开关后 minimax 仍按「客户端握票」让位 —— 开关答的是谁负责续期,
    // 不改变「mcode 客户端手上也有票」这个事实(与 ⑧ 同一口径)。
    expect(
      S.shouldDeferRefresh(miniRow, NOW, { RELAY_MINIMAX_CLIENT_FIRST_REFRESH: '0' }, undefined),
    ).toBe(true)
    // 没有客户端握票的平台,开关值不改变结论
    expect(
      S.shouldDeferRefresh(serverRow, NOW, { RELAY_TRAE_CLIENT_FIRST_REFRESH: '0' }, null),
    ).toBe(false)
  })
})

describe('临期窗口覆盖出口 refreshAheadMs', () => {
  it('⑲ 未设 ⇒ 默认 15 分钟;给值 ⇒ 用它(承载腿 1 小时节拍调 90 分钟)', () => {
    expect(S.refreshAheadMs({})).toBe(15 * 60 * 1000)
    expect(S.refreshAheadMs({ RELAY_ACCOUNT_REFRESH_AHEAD_MS: ' 5400000 ' })).toBe(5400000)
  })
  it('⑳ 非法/非正数 ⇒ 回落默认(失效方向是照默认保活,不是静默关掉)', () => {
    for (const raw of ['', 'abc', '0', '-1', 'NaN']) {
      expect(S.refreshAheadMs({ RELAY_ACCOUNT_REFRESH_AHEAD_MS: raw })).toBe(15 * 60 * 1000)
    }
  })
})

describe('空闲保活候选面 keepaliveIdleWhere', () => {
  it('⑩ 不给 foreverCutoff ⇒ 候选面完全不碰 jsonb(普通号窗口没被这次改动挪走)', () => {
    const one = q(S.keepaliveIdleWhere(NOW))
    expect(one.sql).not.toMatch(/extra_metadata/)
    expect(one.sql).not.toMatch(/->>/)
    expect(one.sql).toContain('greatest')
    expect(one.params.some((p) => String(p) === NOW.toISOString())).toBe(true)
  })
  it('⑪ 给了 foreverCutoff ⇒ jsonb 登记判据进候选面,且两把窗口边界各自独立绑定', () => {
    const dayAgo = new Date(NOW.getTime() - 24 * 3600_000)
    const one = q(S.keepaliveIdleWhere(NOW))
    const two = q(S.keepaliveIdleWhere(NOW, dayAgo))
    // 差值恰为 2:第二把窗口边界 + jsonb 键名各一枚 ⇒ 比绝对参数数更能锁住「没顺手改别的」
    expect(two.params.length - one.params.length).toBe(2)
    expect(two.params).toContain(S.KEEPALIVE_FOREVER_KEY)
    expect(two.sql).toMatch(/->>/)
    expect(two.sql).toMatch(/ or /i)
    for (const d of [NOW, dayAgo]) {
      expect(two.params.some((p) => String(p) === d.toISOString())).toBe(true)
    }
  })
  it('⑫ 阳性对照:SQL 谓词与 JS 判据读同一枚键(键名一旦漂移,两边对不上当场红)', () => {
    expect(S.keepAliveForeverOf({ extraMetadata: { [S.KEEPALIVE_FOREVER_KEY]: true } })).toBe(true)
    const w = q(S.keepAliveForeverCondition())
    expect(w.params).toContain(S.KEEPALIVE_FOREVER_KEY)
    expect(w.sql).toMatch(/extra_metadata/)
    expect(w.sql).toContain("'true'")
  })
  it('⑯ 永久保活档只认「上次刷新」:忙碌号也照续,不被 lastUsedAt 挡在门外(2026-11-21 根治)', () => {
    // 反例(修复前的真实死法):号天天被转发 ⇒ lastUsedAt 极新 ⇒ 与 lastRefreshAt 取 greatest 后
    // 空闲时钟永远新 ⇒ 24h 空闲永不成立 ⇒ 保活永不触发 ⇒ rt 闲置到上游回收。
    const refreshClock = q(S.accountRefreshClock())
    expect(refreshClock.sql).toMatch(/last_refresh_at/)
    expect(refreshClock.sql).not.toMatch(/last_used_at/)

    // 普通 7 天档的语义一字未改(那一档本来就该「闲置才管」)
    expect(q(S.accountIdleClock()).sql).toMatch(/last_used_at/)
    expect(q(S.accountIdleClock()).sql).toMatch(/greatest/)

    // 候选面里 last_used_at 只允许出现一次(standardIdle),last_refresh_at 必须出现两次
    // (idle 时钟 + refresh 时钟)—— 回潮时这里当场红。
    const w = q(S.keepaliveIdleWhere(NOW, new Date(NOW.getTime() - 24 * 3600_000)))
    expect((w.sql.match(/last_used_at/g) ?? []).length).toBe(1)
    expect((w.sql.match(/last_refresh_at/g) ?? []).length).toBe(2)
  })
})

describe('解摘档 keepAliveReviveWhere / reviveKeepAliveForeverAccounts', () => {
  it('⑬ 候选面 = 永久保活 ∧ 已摘除 ∧ 退避达标 三者交集(不看没摘的行)', () => {
    const w = q(S.keepAliveReviveWhere(NOW))
    expect(w.sql).toMatch(/temp_unschedulable/i)
    expect(w.sql).toMatch(/updated_at/i)
    expect(w.sql).toMatch(/->>/)
    expect(w.params).toContain(S.KEEPALIVE_FOREVER_KEY)
    expect(w.params.some((p) => String(p) === NOW.toISOString())).toBe(true)
    // 摘除态走等值 true(drizzle 把它参数化成 $n,不是 SQL 字面量);
    // 反向锁:不得退化成 is not null —— 那会把「没被摘除」的行也捞进解摘射程。
    expect(w.params.some((p) => p === true)).toBe(true)
    expect(w.sql).not.toMatch(/temp_unschedulable\s+is\s+(not\s+)?null/i)
  })
  it('⑬b 解摘候选必须带「还能再取凭据」这一格(无 refresh 且无 cookie 的号解摘只会空转)', () => {
    const w = q(S.keepAliveReviveWhere(NOW))
    // 正向:两列都要出现在解摘谓词里
    expect(w.sql).toMatch(/refresh_token_enc/i)
    expect(w.sql).toMatch(/cookies_enc/i)
    expect(w.sql).toMatch(/is not null/i)
    expect(w.sql).toMatch(/\bor\b/i)
    // 反向牙:不得退化成「只看两列存在性」而丢掉 OR 语义(AND 两列会把 cookie 型号全排除,
    // 那正好是 2026-10-23 trae-web 事故的翻版)
    expect(w.sql).not.toMatch(/refresh_token_enc[^)]*and[^)]*cookies_enc/i)
    // 原有三格仍在(不能为了加凭据格把摘除态或退避时钟挤掉)
    expect(w.sql).toMatch(/temp_unschedulable/i)
    expect(w.sql).toMatch(/updated_at/i)
    expect(w.params).toContain(S.KEEPALIVE_FOREVER_KEY)
    expect(w.params.some((p) => String(p) === NOW.toISOString())).toBe(true)
  })
  it('⑬c JS 镜像 hasRenewableCredentialOf 与 SQL 谓词读同一组列(两侧漂移当场红)', () => {
    // 行级判据(SQL 取不到行时用)与 SQL 谓词(候选面筛选用)是同一口径的两个面
    expect(S.hasRenewableCredentialOf({ refreshTokenEnc: 'rt', cookiesEnc: null })).toBe(true)
    expect(S.hasRenewableCredentialOf({ refreshTokenEnc: null, cookiesEnc: 'ck' })).toBe(true)
    expect(S.hasRenewableCredentialOf({ refreshTokenEnc: null, cookiesEnc: null })).toBe(false)
    expect(S.hasRenewableCredentialOf({})).toBe(false)
    // 现场形态:workbuddy 三枚无凭据号必须是 false,否则它们又会被判成可自救
    expect(S.hasRenewableCredentialOf({ refreshTokenEnc: null, cookiesEnc: null })).toBe(false)
    // SQL 侧读的必须是同一组列名
    const rec = q(S.recredentialableCondition())
    expect(rec.sql).toMatch(/refresh_token_enc/i)
    expect(rec.sql).toMatch(/cookies_enc/i)
  })
  it('⑭ 无候选 ⇒ 零写入(空集不冒充「解摘过了」,也不产生副作用)', async () => {
    updates.length = 0
    const revived = await S.reviveKeepAliveForeverAccounts(NOW)
    expect(revived).toHaveLength(0)
    expect(updates).toHaveLength(0)
  })
  it('⑮ 窗口默认值现读:永久保活远窄于普通号窗口,退避不是零(零 = 每轮死撞上游)', () => {
    expect(S.keepaliveIdleDays()).toBe(S.KEEPALIVE_DEFAULT_DAYS)
    expect(S.keepaliveForeverIdleHours()).toBe(S.KEEPALIVE_FOREVER_DEFAULT_HOURS)
    expect(S.keepaliveForeverIdleHours({})).toBe(S.KEEPALIVE_FOREVER_DEFAULT_HOURS)
    expect(S.keepaliveForeverIdleHours({ RELAY_ACCOUNT_KEEPALIVE_FOREVER_HOURS: 'off' })).toBeNull()
    expect(S.keepaliveForeverIdleHours({ RELAY_ACCOUNT_KEEPALIVE_FOREVER_HOURS: '6' })).toBe(6)
    expect(S.keepaliveForeverIdleHours({ RELAY_ACCOUNT_KEEPALIVE_FOREVER_HOURS: 'abc' })).toBe(
      S.KEEPALIVE_FOREVER_DEFAULT_HOURS,
    )
    expect(S.KEEPALIVE_FOREVER_REVIVE_BACKOFF_HOURS).toBeGreaterThan(0)
    expect(S.CLIENT_ACTIVE_TTL_MS).toBeGreaterThanOrEqual(10 * 60 * 1000)
  })
})

describe('发信面判据(薄壳侧)', () => {
  it('⑯ 报警身份不含计数/时刻/异常原文(守门 224:抖动进身份 = 每轮一封信)', async () => {
    const { alertIdOf } = await keepaliveShell()
    const base = { providerCode: 'trae', uid: '2574430691145387' }
    // 用「同 uid、不同计数与时刻 ⇒ 身份必须逐字相同」来锁,而不是「id 里不含数字 3」:
    // uid 本身就是一串数字,子串断言会被巧合命中成假红(2026-11-01 实测踩过)。
    const ids = [0, 3, 27].map((n) =>
      alertIdOf({
        ...base,
        refreshFailureCount: n,
        lastErrorMessage: `第 ${n} 次失败 @${new Date(1730000000000 + n).toISOString()}`,
      } as never),
    )
    expect(new Set(ids).size).toBe(1)
    expect(ids[0]).toBe('relay-keepalive-trae-25744306')
  })
  it('⑰ 只喊「已摘除」或「判死」的号;healthy 与 unknown 不进射程', async () => {
    const { alertTargetsOf } = await keepaliveShell()
    const rows = [
      { providerCode: 'trae', uid: 'a', tempUnschedulable: true, healthStatus: 'down' },
      { providerCode: 'trae', uid: 'b', tempUnschedulable: false, healthStatus: 'down' },
      { providerCode: 'trae', uid: 'c', tempUnschedulable: false, healthStatus: 'healthy' },
      { providerCode: 'trae', uid: 'd', tempUnschedulable: false, healthStatus: 'unknown' },
    ]
    const hit = alertTargetsOf(rows as never)
    expect(hit.map((r: { uid: string }) => r.uid).sort()).toEqual(['a', 'b'])
    expect(alertTargetsOf([])).toEqual([])
    expect(alertTargetsOf(undefined)).toEqual([])
  })
})

describe('心跳写入口:按主键 id 落库,不是 uid', () => {
  const AT = '2026-11-06T02:40:00.000Z'
  const ROW_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const ROW_B = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'

  // 2026-11-05 拆分:writeKeepAliveHeartbeats(table, at, touch) 已删除,
  // 取主键的活归 heartbeatRowIdsOf(本文件下方已覆盖),落库只留 touchClientHeartbeat(ids, at, dryRun)。
  // 旧三例钉的是已不存在的函数签名;这里改钉新写入口的守卫、dryRun 与落库载荷。

  it('⑱ 空 rowIds / 非法时刻 ⇒ 0 且完全不碰写库', async () => {
    const { touchClientHeartbeat } = await import('../scripts/relay-trae-session-sync.js')
    await expect(touchClientHeartbeat([], AT, false)).resolves.toBe(0)
    await expect(touchClientHeartbeat([ROW_A], null, false)).resolves.toBe(0)
    await expect(touchClientHeartbeat([ROW_A], '不是时刻', false)).resolves.toBe(0)
    expect(updates).toHaveLength(0)
  })

  it('⑲ dryRun 只计数、不写库', async () => {
    const { touchClientHeartbeat } = await import('../scripts/relay-trae-session-sync.js')
    await expect(touchClientHeartbeat([ROW_A, ROW_B], AT, true)).resolves.toBe(2)
    expect(updates).toHaveLength(0)
  })

  it('⑳ 非 dryRun:按传入的主键集合写 clientActiveAt(不把 uid 当主键)', async () => {
    const { touchClientHeartbeat } = await import('../scripts/relay-trae-session-sync.js')
    // 链桩的 update().set().where() 固定返回空数组 ⇒ 返回 0;这里验的是写入载荷本身:
    // 心跳时刻写进 extraMetadata 的 jsonb 增量,不做整枚覆盖。
    await expect(touchClientHeartbeat([ROW_A], AT, false)).resolves.toBe(0)
    expect(updates).toHaveLength(1)
    // 只写 jsonb 增量列,不做整枚覆盖 —— 载荷键集就是新契约的一部分。
    expect(Object.keys(updates[0] ?? {})).toEqual(['extraMetadata'])
  })
})

beforeEach(() => {
  updates.length = 0
})

describe('永久保活腿的心跳取数(2026-11-05 扩容 trae+qoder;取数键必须是主键)', () => {
  const load = async () =>
    (await import('../scripts/relay-account-keepalive.js')) as unknown as {
      __test__: {
        parseArgs: (argv: string[]) => {
          clientActive?: { provider: string; at: string }[]
          error: null | string
        }
        parseClientActive: (raw: string) => { provider: string; at: string } | null
        heartbeatRowIdsOf: (rows: never[], provider: string, nowIso: string, foreverHours: number) => string[]
      }
    }

  it('⑱ 心跳旗标带平台前缀且可重复;缺等号/缺任一侧 ⇒ 未判定,绝不默认成某个平台', async () => {
    const { __test__: K } = await load()
    expect(K.parseClientActive('qoder=2026-11-05T10:00:00.000Z')).toEqual({
      provider: 'qoder',
      at: '2026-11-05T10:00:00.000Z',
    })
    expect(K.parseClientActive('2026-11-05T10:00:00.000Z')).toBeNull()
    expect(K.parseClientActive('trae=')).toBeNull()
    expect(K.parseClientActive('=x')).toBeNull()
    const args = K.parseArgs([
      '--once',
      '--client-active',
      'trae=2026-11-05T10:00:00.000Z',
      '--client-active',
      'qoder=2026-11-05T10:00:00.000Z',
    ])
    expect(args.error).toBeNull()
    expect(args.clientActive).toEqual([
      { provider: 'trae', at: '2026-11-05T10:00:00.000Z' },
      { provider: 'qoder', at: '2026-11-05T10:00:00.000Z' },
    ])
    // 裸 ISO(旧形态)不再被接受:静默回落成某个平台 = 把另一族的号留成陈旧心跳
    expect(K.parseArgs(['--once', '--client-active', '2026-11-05T10:00:00.000Z']).error).toContain(
      '--client-active',
    )
  })

  it('⑲ 心跳落库取主键 id;B 档(2026-11-10)摘掉「已有心跳且未超窗」前置 ⇒ 断供后 --once 仍拨得回', async () => {
    const { __test__: K } = await load()
    const now = '2026-11-05T10:00:00.000Z'
    const rows = [
      {
        id: 'uuid-1',
        providerCode: 'trae',
        uid: '23457307',
        clientActiveAt: '2026-11-05T09:00:00.000Z',
      },
      {
        id: 'uuid-2',
        providerCode: 'qoder',
        uid: '01a1aafa',
        clientActiveAt: '2026-11-05T09:34:00.000Z',
      },
      { id: 'uuid-3', providerCode: 'qoder', uid: '019f4a1e', clientActiveAt: null },
      {
        id: 'uuid-4',
        providerCode: 'qoder',
        uid: '019f1c4d',
        clientActiveAt: '2026-10-01T00:00:00.000Z',
      },
      {
        id: 'uuid-5',
        providerCode: 'qoder',
        uid: '019f402d',
        clientActiveAt: '2026-11-06T00:00:00.000Z',
      },
      { id: 'uuid-6', providerCode: 'qoder', uid: '019f47e7', clientActiveAt: '不是时刻' },
    ] as never[]
    // 取主键:原形态传 uid ⇒ uuid 列比对报类型错、被 `.catch(()=>[])` 吞成 0 命中(静默失效)
    expect(K.heartbeatRowIdsOf(rows, 'qoder', now, 24)).toEqual([
      'uuid-2',
      'uuid-3',
      'uuid-4',
      'uuid-5',
      'uuid-6',
    ])
    expect(K.heartbeatRowIdsOf(rows, 'trae', now, 24)).toEqual(['uuid-1'])
    // B 档立因:原「已有心跳且 ≤24h」前置把补心跳的腿自己堵死 —— 断供超 24h 的行
    // (uuid-4)与从未有心跳的行(uuid-3)都拨不回去 = 永久死锁。C 档改造后接管第一道闸
    // 是当场探测三态(keepAliveForeverVerdictOf),心跳只是第二道缓冲,拨错一枚的最坏
    // 代价 = 一个 TTL 的让位延迟;饿死型(整族拨出)在接管判据里已结构性不可能。
    expect(K.heartbeatRowIdsOf(rows, 'qoder', now, 24)).toContain('uuid-3')
    expect(K.heartbeatRowIdsOf(rows, 'qoder', now, 24)).toContain('uuid-4')
    expect(K.heartbeatRowIdsOf(rows, 'qoder', now, 24)).toContain('uuid-5')
    expect(K.heartbeatRowIdsOf(rows, 'qoder', now, 24)).toContain('uuid-6')
    // 强保档整体关掉(foreverHours≤0)⇒ 零候选:没人读心跳时拨它 = 留假证据
    expect(K.heartbeatRowIdsOf(rows, 'qoder', now, 0)).toEqual([])
    // nowIso 解不开 ⇒ 零候选(与 touchClientHeartbeat「时刻解不开不写」边界同口径)
    expect(K.heartbeatRowIdsOf(rows, 'qoder', '不是时刻', 24)).toEqual([])
  })
})

describe('按账号让位 + 让位硬上限 + 死号不恢复(2026-12-23 根治)', () => {
  const HOUR = 3600_000
  const fresh = new Date(NOW.getTime() - 5 * 60 * 1000)
  const traeRow = (uid: string, extra: Record<string, unknown> = {}) => ({
    providerCode: 'trae',
    uid,
    tokenExpiresAt: null,
    lastRefreshAt: new Date(NOW.getTime() - 10 * HOUR),
    extraMetadata: {
      [S.KEEPALIVE_FOREVER_KEY]: true,
      [S.CLIENT_ACTIVE_AT_KEY]: iso(fresh),
      ...extra,
    },
  })
  it('㉑ 客户端登录的是别的号 ⇒ 本号不让位(哪怕客户端在跑 + 心跳新鲜)', () => {
    const v = S.keepAliveForeverVerdictOf(traeRow('4263285163041256'), NOW, {
      running: true,
      activeUid: '4135677762212986',
    })
    expect(v).toEqual({ defer: false, reason: 'client-holds-other-account' })
    expect(S.shouldDeferRefresh(traeRow('4263285163041256'), NOW, process.env, {
      running: true,
      activeUid: '4135677762212986',
    })).toBe(false)
  })
  it('㉒ 客户端登录的就是本号 ⇒ 仍然让位(绝不顶掉机主正在用的号)', () => {
    const v = S.keepAliveForeverVerdictOf(traeRow('4135677762212986'), NOW, {
      running: true,
      activeUid: '4135677762212986',
    })
    expect(v).toEqual({ defer: true, reason: 'client-running-or-unjudged' })
  })
  it('㉓ 探测没给出 activeUid(旧形态/未判定)⇒ 退回按平台让位,方向仍是多让', () => {
    expect(S.keepAliveForeverVerdictOf(traeRow('4263285163041256'), NOW, true).defer).toBe(true)
    expect(
      S.keepAliveForeverVerdictOf(traeRow('4263285163041256'), NOW, { running: true }).defer,
    ).toBe(true)
  })
  it('㉔ 让位硬上限:超过 36h 没成功续期 ⇒ 无视让位理由强制接管并具名 defer-cap-exceeded', () => {
    const stale = { ...traeRow('4135677762212986'), lastRefreshAt: new Date(NOW.getTime() - 37 * HOUR) }
    expect(
      S.keepAliveForeverVerdictOf(stale, NOW, { running: true, activeUid: '4135677762212986' }),
    ).toEqual({ defer: false, reason: 'defer-cap-exceeded' })
    // 未到上限(35h)仍让位
    const within = { ...traeRow('4135677762212986'), lastRefreshAt: new Date(NOW.getTime() - 35 * HOUR) }
    expect(S.keepAliveForeverVerdictOf(within, NOW, true).defer).toBe(true)
    // 显式关闭兜底 ⇒ 回到纯让位
    expect(
      S.keepAliveForeverVerdictOf(stale, NOW, true, {
        RELAY_ACCOUNT_KEEPALIVE_DEFER_CAP_HOURS: 'off',
      }).defer,
    ).toBe(true)
    // 没有 lastRefreshAt/createdAt 的行不凭空启用兜底(既有测试 ⑤~⑦ 语义不变)
    expect(S.keepAliveForeverVerdictOf(foreverRowForCap(), NOW, true).defer).toBe(true)
  })
  it('㉕ 上限配置:默认 36h,非法回落默认,0/off 关闭', () => {
    expect(S.KEEPALIVE_FOREVER_DEFER_CAP_HOURS).toBe(36)
    expect(S.keepaliveForeverDeferCapHours({})).toBe(36)
    expect(S.keepaliveForeverDeferCapHours({ RELAY_ACCOUNT_KEEPALIVE_DEFER_CAP_HOURS: 'abc' })).toBe(36)
    expect(S.keepaliveForeverDeferCapHours({ RELAY_ACCOUNT_KEEPALIVE_DEFER_CAP_HOURS: '0' })).toBeNull()
    expect(S.keepaliveForeverDeferCapHours({ RELAY_ACCOUNT_KEEPALIVE_DEFER_CAP_HOURS: '12' })).toBe(12)
  })
  it('㉖ 死号不恢复:token_expires_at 已被拒收收敛到当下/过去 ⇒ 挡住恢复;未来/null ⇒ 放行', () => {
    expect(S.restoreAccessTokenAliveBlockedByRejection({ tokenExpiresAt: new Date(NOW.getTime() - 1) }, NOW)).toBe(true)
    expect(S.restoreAccessTokenAliveBlockedByRejection({ tokenExpiresAt: NOW }, NOW)).toBe(true)
    expect(S.restoreAccessTokenAliveBlockedByRejection({ tokenExpiresAt: FUTURE }, NOW)).toBe(false)
    expect(S.restoreAccessTokenAliveBlockedByRejection({ tokenExpiresAt: null }, NOW)).toBe(false)
  })
  it('㉗ 薄壳 --client-uid 解析:provider=uid,畸形 ⇒ 未判定', async () => {
    const { __test__: K } = await import('../scripts/relay-account-keepalive.js')
    expect(K.parseClientUid('trae=4135677762212986')).toEqual({
      provider: 'trae',
      uid: '4135677762212986',
    })
    expect(K.parseClientUid('trae=')).toBeNull()
    expect(K.parseClientUid('4135677762212986')).toBeNull()
    const args = K.parseArgs(['--once', '--client-uid', 'trae=4135677762212986'])
    expect(args.error).toBeNull()
    expect(args.clientUid).toEqual([{ provider: 'trae', uid: '4135677762212986' }])
  })
  it('㉘ RT 判死标记按凭据版本生效:同版本/无版本 ⇒ 仍死;credVersion 前进 ⇒ 自动失效', () => {
    const meta = (ver?: number) => ({
      keepalive: { rtDeadAt: '2026-12-22T09:40:00.000Z', rtError: 'x', ...(ver === undefined ? {} : { rtDeadCredVersion: ver }) },
    })
    expect(S.rtDeadAtCurrentCredential({ extraMetadata: meta(5), credVersion: 5 })).toBe(true)
    expect(S.rtDeadAtCurrentCredential({ extraMetadata: meta(5), credVersion: 4 })).toBe(true)
    expect(S.rtDeadAtCurrentCredential({ extraMetadata: meta(), credVersion: 99 })).toBe(true) // 历史行无版本 ⇒ 保守按仍死
    expect(S.rtDeadAtCurrentCredential({ extraMetadata: meta(5), credVersion: 6 })).toBe(false) // 新凭据进池
    expect(S.rtDeadAtCurrentCredential({ extraMetadata: {}, credVersion: 1 })).toBe(false)
    expect(S.rtDeadAtCurrentCredential({ extraMetadata: { keepalive: {} }, credVersion: 1 })).toBe(false)
    expect(S.keepAliveRtDeadMarkOf({ extraMetadata: meta(5) })?.credVersion).toBe(5)
  })
  it('㉙ 解摘候选排除「当前版本 RT 判死」的号——即便还留着 cookie(不再每 0.5h 拿死票撞上游)', () => {
    const deadWithCookie = {
      id: 'dead-cookie',
      lastErrorMessage: '鉴权失败且刷新未成功: HTTP 401',
      cookiesEnc: 'enc:ck',
      credVersion: 10,
      extraMetadata: {
        keepalive: { rtDeadAt: '2026-12-22T09:40:00.000Z', rtDeadCredVersion: 10 },
      },
    }
    const alive = {
      id: 'alive',
      lastErrorMessage: 'HTTP 500 网关错误',
      cookiesEnc: null,
      credVersion: 1,
      extraMetadata: {},
    }
    // 新凭据进池(版本前进)后同一枚号解封
    const freshCred = {
      ...deadWithCookie,
      id: 'fresh-cred',
      credVersion: 11,
    }
    const got = S.revivableCandidatesOf([deadWithCookie, alive, freshCred] as never[])
    expect(got.map((r) => (r as { id: string }).id)).toEqual(['alive', 'fresh-cred'])
  })
})

function foreverRowForCap() {
  return {
    providerCode: 'trae',
    extraMetadata: { [S.KEEPALIVE_FOREVER_KEY]: true },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
