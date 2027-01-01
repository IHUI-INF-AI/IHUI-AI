// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// G-916430③:mail 欠投递读方 + :80 CDN 视野并入 API 进程内定时读方(机主拍板不新增服务拓扑)。
// 本测试钉四件事:①两族标记形态都能读出且三态不并桶;②去重(冷却内同指纹不重发、内容变立即重报、
// 消失清键);③CDN 探测"任何 HTTP 应答=活着";④push 失败不外抛、不写冷却(下一轮重试)。
import { describe, it, expect, beforeEach } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  scanUndeliveredDir,
  runOpsWatchTick,
  probeCdnLiveness,
  _resetDedupForTests,
  OpsWatchDedupStore,
  ALERT_COOLDOWN_MS,
  type OpsWatchDeps,
  type WatchFinding,
} from '../src/jobs/ops-watch-reader.js'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ops-watch-'))
  // 去重文件指到临时目录:旧默认落 <DevEnv>/state,测试的 clear() 会把生产去重态洗掉
  process.env.OPS_WATCH_DEDUP_FILE = join(dir, 'ops-watch-dedup.json')
  _resetDedupForTests()
  // 读方扫的是 <repoRoot>/.ihui-agent/state
  mkdirSync(join(dir, '.ihui-agent', 'state'), { recursive: true })
})

describe('scanUndeliveredDir — 标记扫描三态', () => {
  it('目录不存在 ⇒ 空(安静,不报错)', () => {
    expect(scanUndeliveredDir(join(dir, 'nope'))).toEqual([])
  })

  it('目录读不到不算没有未送达标记', () => {
    const blocked = join(dir, 'not-a-dir')
    writeFileSync(blocked, 'keep', 'utf8')
    const asFile = scanUndeliveredDir(blocked)
    expect(asFile).toHaveLength(1)
    expect(asFile[0]?.identity).toBe('undelivered-dir-unreadable')
    expect(readFileSync(blocked, 'utf8')).toBe('keep')
    const denied = new Error('denied') as NodeJS.ErrnoException
    denied.code = 'EACCES'
    const locked = scanUndeliveredDir(join(dir, 'locked'), () => {
      throw denied
    })
    expect(locked).toHaveLength(1)
    expect(locked[0]?.identity).toBe('undelivered-dir-unreadable')
  })

  it('pg-backup 族形态(producer/alertId/title/reason/at)逐字段读出', () => {
    writeFileSync(
      join(dir, 'pg-backup-alert-UNDELIVERED.json'),
      JSON.stringify({
        producer: 'ihui-pg-backup',
        alertId: 'backup-20261013',
        title: 'PG 备份失败',
        reason: 'smtp dual fail',
        at: '2026-10-13 03:00:00',
      }),
    )
    const r = scanUndeliveredDir(dir)
    expect(r).toHaveLength(1)
    expect(r[0]!.severity).toBe('critical')
    expect(r[0]!.detail).toContain('ihui-pg-backup')
    expect(r[0]!.detail).toContain('2026-10-13 03:00:00')
  })

  it('守护族形态(name/fp/why/ts)同样读出 —— 写死任一族键名会漏另一族', () => {
    writeFileSync(
      join(dir, 'git-guardian-notify-UNDELIVERED.json'),
      JSON.stringify({
        name: 'guardian-red',
        fp: 'abc123',
        why: 'mail dispatch throw',
        ts: 1791860000000,
      }),
    )
    const r = scanUndeliveredDir(dir)
    expect(r).toHaveLength(1)
    expect(r[0]!.detail).toContain('guardian-red')
    expect(r[0]!.detail).toContain('mail dispatch throw')
  })

  it('欠账清偿台账不是未送达标记 —— 常驻文件不得每轮重报', () => {
    writeFileSync(
      join(dir, 'undelivered-debt-settlements.json'),
      JSON.stringify({ entries: [{ alert: '历史欠账', settledAt: '2026-11-04T05:10:48.622Z' }] }),
    )
    const r = scanUndeliveredDir(dir)
    expect(r).toEqual([])
  })

  it('JSON 坏 ⇒ undetermined 口径 finding 且不静默不洗成通过', () => {
    writeFileSync(join(dir, 'broken-alert-UNDELIVERED.json'), '{broken')
    const r = scanUndeliveredDir(dir)
    expect(r).toHaveLength(1)
    expect(r[0]!.title).toContain('JSON 坏')
    expect(r[0]!.detail).toContain('未判定')
  })

  it('UTF-8 BOM 是编码签名不是坏 JSON —— 带 BOM 的标记照常读出(不得判成 JSON 坏)', () => {
    writeFileSync(
      join(dir, 'pg-backup-alert-UNDELIVERED.json'),
      '\uFEFF' +
        JSON.stringify({
          producer: 'deploy/win/ihui-pg-backup.ps1',
          alertId: 'pg-backup-failure',
          title: '数据库备份失败',
          reason: '双通道未送达',
          at: '2026-12-25 15:31:40 +08:00',
        }),
      'utf8',
    )
    const r = scanUndeliveredDir(dir)
    expect(r).toHaveLength(1)
    expect(r[0]!.title).not.toContain('JSON 坏')
    expect(r[0]!.title).toContain('有告警从未到人')
    expect(r[0]!.detail).toContain('数据库备份失败')
  })

  it('非 UNDELIVERED 文件不命中(正则与 check-ops-patrol P8 同一条)', () => {
    writeFileSync(join(dir, 'alert-bridge-state.json'), '{}')
    writeFileSync(join(dir, 'normal.json'), '{}')
    expect(scanUndeliveredDir(dir)).toEqual([])
  })
})

describe('runOpsWatchTick — 去重/冷却(机主明令:重复告警是缺陷)', () => {
  const undel = (extra: Record<string, unknown>) =>
    JSON.stringify({ producer: 'p', title: 'T', reason: 'R', at: '2026-10-13', ...extra })

  it('同一标记冷却内只发一次;仅正文变不重报;消失清键后再现立即重报', async () => {
    writeFileSync(join(dir, '.ihui-agent', 'state', 'a-alert-UNDELIVERED.json'), undel({}))
    const pushed: WatchFinding[] = []
    let t = 1_000_000
    const deps = {
      repoRoot: dir,
      stateDirs: [],
      cdnUrl: 'http://x/',
      probe: async () => true,
      push: (f: WatchFinding) => {
        pushed.push(f)
      },
      now: () => t,
    }
    await runOpsWatchTick(deps)
    expect(pushed).toHaveLength(1)

    t += 60_000 // 冷却内,内容未变
    await runOpsWatchTick(deps)
    expect(pushed).toHaveLength(1)

    t += 60_000
    // 2026-10-20 改判:b623501816 把未送达标记的**身份**收成 `undelivered:<文件名>`
    // (ops-watch-reader.ts:222),生产者每轮重写的 reason/at 只进正文 ⇒ 指纹不变。
    // 这是守门 224 V1b 点名要的形态(把实时读数并进去重身份 = 每轮一个新身份 = 冷却永不命中 = 发信风暴),
    // 所以旧那格"内容变 = 新故障立即重报"的前提已失效,**不得**靠把 reason 塞回身份去买绿。
    writeFileSync(
      join(dir, '.ihui-agent', 'state', 'a-alert-UNDELIVERED.json'),
      undel({ reason: '第二起' }),
    ) // 仅正文变
    await runOpsWatchTick(deps)
    expect(pushed, '仅正文变 ⇒ 同一身份,冷却内不得重报').toHaveLength(1)

    rmSync(join(dir, '.ihui-agent', 'state', 'a-alert-UNDELIVERED.json')) // 消失 ⇒ 清键
    await runOpsWatchTick(deps)
    writeFileSync(join(dir, '.ihui-agent', 'state', 'a-alert-UNDELIVERED.json'), undel({})) // 再现 = 真新故障
    t += 60_000
    await runOpsWatchTick(deps)
    expect(pushed).toHaveLength(2)
  })

  it('同一未送达标记在清除前只发一次(跨过 1h 冷却边界也不重发)', async () => {
    writeFileSync(join(dir, '.ihui-agent', 'state', 'b-alert-UNDELIVERED.json'), undel({}))
    let t = 2_000_000
    let count = 0
    const deps = {
      repoRoot: dir,
      stateDirs: [],
      cdnUrl: 'http://x/',
      probe: async () => true,
      push: () => {
        count++
      },
      now: () => t,
    }
    await runOpsWatchTick(deps)
    t += ALERT_COOLDOWN_MS - 1
    await runOpsWatchTick(deps)
    expect(count).toBe(1)
    t += 1
    await runOpsWatchTick(deps)
    expect(count, '同一笔债未清除前不得复读(2026-11-30 收口)').toBe(1)
  })

  it('坏 JSON 标记在清除前也只发一次(跨过 1h 冷却不复读,不得整夜重复报警)', async () => {
    writeFileSync(join(dir, '.ihui-agent', 'state', 'bad-alert-UNDELIVERED.json'), '{broken')
    let t = 2_500_000
    let count = 0
    const deps = {
      repoRoot: dir,
      stateDirs: [],
      cdnUrl: 'http://x/',
      probe: async () => true,
      push: () => {
        count++
      },
      now: () => t,
    }
    await runOpsWatchTick(deps)
    expect(count).toBe(1)
    t += ALERT_COOLDOWN_MS + 1
    await runOpsWatchTick(deps)
    await runOpsWatchTick(deps)
    expect(count, '坏标记也是同一笔未送达欠账,清除前不得按 1h 冷却复读').toBe(1)
  })

  it('push 失败不外抛且不写冷却(下一轮重试)', async () => {
    writeFileSync(join(dir, '.ihui-agent', 'state', 'c-alert-UNDELIVERED.json'), undel({}))
    let t = 3_000_000
    let calls = 0
    const deps = {
      repoRoot: dir,
      stateDirs: [],
      cdnUrl: 'http://x/',
      probe: async () => true,
      push: () => {
        calls++
        throw new Error('mail channel down')
      },
      now: () => t,
    }
    await expect(runOpsWatchTick(deps)).resolves.toBeDefined() // 不外抛
    t += 60_000
    await runOpsWatchTick(deps)
    expect(calls).toBe(2) // 第一次失败 ⇒ 冷却未写 ⇒ 第二轮重试
  })

  it('findings 里同时含标记与 CDN 两类;全净时为空', async () => {
    const base = { stateDirs: [], cdnUrl: 'http://cdn/', push: () => {}, now: () => 4_000_000 }
    writeFileSync(join(dir, '.ihui-agent', 'state', 'd-alert-UNDELIVERED.json'), undel({}))
    const withDown = await runOpsWatchTick({
      ...base,
      repoRoot: dir,
      probe: async () => false,
    })
    expect(withDown.some((f) => f.key.startsWith('undelivered:'))).toBe(true)
    expect(withDown.some((f) => f.key.startsWith('cdn:'))).toBe(true)

    _resetDedupForTests()
    rmSync(join(dir, '.ihui-agent', 'state', 'd-alert-UNDELIVERED.json'))
    const clean = await runOpsWatchTick({ ...base, repoRoot: dir, probe: async () => true })
    expect(clean).toEqual([])
  })
})

// 根因修复(2026-10-15):「图片 CDN 无应答」历史噪声 —— 单次瞬断 / API 被部署环重启即发一封
// critical,且原去重是模块级 Map(随进程死亡清零 ⇒ 同一次瞬断又被当成"新故障"重报)。
// 本组钉死三件事:①未达阈值不发信;②一次宕机 episode 只发一封;③状态跨重启存活。
// 2027-01-01 加钉:CDN 探测按 10 分钟窗口单飞 —— 蓝绿两个 API 实例共享去重文件时,
// 同一窗口只许一个实例探测并计数,否则「连续 3 次=30 分钟」会被双色各 +1 压成 10~20 分钟。
describe('runOpsWatchTick — CDN 连续失败门控 + 持久化(根因修复)', () => {
  const WINDOW = 10 * 60 * 1000
  const makeClock = (start = 5_000_000) => {
    let t = start
    return {
      now: () => t,
      next: () => {
        t += WINDOW
      },
    }
  }
  const base = (store: OpsWatchDedupStore, probe: () => Promise<boolean>, pushed: WatchFinding[]) =>
    ({
      repoRoot: dir,
      stateDirs: [],
      cdnUrl: 'http://cdn-test/',
      probe, // 必须注入:不注入则走默认真实网络探测(DNS/连接超时 ~5s/次且恒失败)
      dedupStore: store,
      cdnFailThreshold: 3,
      push: (f: WatchFinding) => {
        pushed.push(f)
      },
      now: () => 5_000_000,
    }) satisfies OpsWatchDeps

  it('单次探测失败 ⇒ 不告警(历史噪声根因:瞬断/重启即发一封 critical)', async () => {
    const store = new OpsWatchDedupStore(join(dir, 'dedup1.json'))
    const pushed: WatchFinding[] = []
    const found = await runOpsWatchTick(base(store, async () => false, pushed))
    expect(found.some((f) => f.key.startsWith('cdn:'))).toBe(true) // finding 仍可见(可观测)
    expect(pushed).toHaveLength(0) // 但未达阈值 ⇒ 绝不发信
  })

  it('连续 3 个窗口失败 ⇒ 恰好发一封;之后持续失败不再重复(闩锁)', async () => {
    const store = new OpsWatchDedupStore(join(dir, 'dedup2.json'))
    const pushed: WatchFinding[] = []
    const clock = makeClock()
    const deps = { ...base(store, async () => false, pushed), now: clock.now }
    await runOpsWatchTick(deps)
    clock.next()
    await runOpsWatchTick(deps)
    expect(pushed).toHaveLength(0)
    clock.next()
    await runOpsWatchTick(deps) // 第 3 个窗口 ⇒ 达阈值
    expect(pushed).toHaveLength(1)
    clock.next()
    await runOpsWatchTick(deps) // 第 4、5 个窗口 ⇒ 宕机期间静默
    clock.next()
    await runOpsWatchTick(deps)
    expect(pushed).toHaveLength(1)
  })

  it('恢复后重置闩锁:再次真实宕机可重新告警(不会永久静默)', async () => {
    const store = new OpsWatchDedupStore(join(dir, 'dedup3.json'))
    const pushed: WatchFinding[] = []
    let up = false
    const clock = makeClock()
    const deps = { ...base(store, async () => up, pushed), now: clock.now }
    for (let i = 0; i < 3; i++) {
      await runOpsWatchTick(deps)
      clock.next()
    }
    expect(pushed).toHaveLength(1)
    up = true
    await runOpsWatchTick(deps) // 恢复 ⇒ 计数清零 + 闩锁重置
    clock.next()
    up = false
    for (let i = 0; i < 3; i++) {
      await runOpsWatchTick(deps) // 新 episode 重新计次
      clock.next()
    }
    expect(pushed).toHaveLength(2)
  })

  it('去重状态跨进程重启存活(原内存 Map 随进程死亡清零即噪声放大器)', async () => {
    const file = join(dir, 'dedup4.json')
    const pushed: WatchFinding[] = []
    const down = async () => false
    const clock = makeClock()
    const tick = (store: OpsWatchDedupStore) =>
      runOpsWatchTick({ ...base(store, down, pushed), now: clock.now })
    await tick(new OpsWatchDedupStore(file))
    clock.next()
    await tick(new OpsWatchDedupStore(file))
    expect(pushed).toHaveLength(0)

    // 模拟 API 进程重启:丢掉内存态,仅靠落盘文件重建 —— 计数必须是 3(而非回到 1)
    clock.next()
    await tick(new OpsWatchDedupStore(file))
    expect(pushed).toHaveLength(1)
  })

  it('同一窗口里蓝绿两个实例只计一次失败(共享去重文件不再被 +2 提前触发告警)', async () => {
    const file = join(dir, 'dedup-shared.json')
    const pushed: WatchFinding[] = []
    const clock = makeClock()
    const tick = (store: OpsWatchDedupStore) =>
      runOpsWatchTick({ ...base(store, async () => false, pushed), now: clock.now })
    await tick(new OpsWatchDedupStore(file)) // 实例 A 抢到窗口票据
    await tick(new OpsWatchDedupStore(file)) // 实例 B 同窗口:跳过 CDN 维
    expect(new OpsWatchDedupStore(file).get('cdn:http://cdn-test/')?.failures).toBe(1)
    expect(pushed).toHaveLength(0)

    clock.next()
    await tick(new OpsWatchDedupStore(file))
    clock.next()
    await tick(new OpsWatchDedupStore(file))
    expect(pushed).toHaveLength(1)
  })
})

describe('probeCdnLiveness — 必须拿到 2xx 且响应体 ≥512B 真图才算活着(2027-01-01 升级)', () => {
  it('200 且 Content-Type image/* 且响应体 >512B ⇒ true', async () => {
    const ok = await probeCdnLiveness(
      'http://127.0.0.1/remote-images/model.png',
      100,
      (async () => new Response('x'.repeat(1024), { status: 200, headers: { 'content-type': 'image/png' } })) as unknown as typeof fetch,
    )
    expect(ok).toBe(true)
  })
  it('200 但 Content-Type 是 HTML/文本(错误页冒充图片)⇒ false', async () => {
    const ok = await probeCdnLiveness(
      'http://127.0.0.1/remote-images/model.png',
      100,
      (async () => new Response('x'.repeat(1024), { status: 200, headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch,
    )
    expect(ok).toBe(false)
  })
  it('404 ⇒ false(源站静态载荷缺失不再被误判健康)', async () => {
    const ok = await probeCdnLiveness(
      'http://127.0.0.1/remote-images/model.png',
      100,
      (async () => new Response('{"missing":"model.png"}', { status: 404 })) as unknown as typeof fetch,
    )
    expect(ok).toBe(false)
  })
  it('200 但响应体过小(空图/占位图)⇒ false', async () => {
    const ok = await probeCdnLiveness(
      'http://127.0.0.1/remote-images/model.png',
      100,
      (async () => new Response('tiny', { status: 200, headers: { 'content-type': 'image/png' } })) as unknown as typeof fetch,
    )
    expect(ok).toBe(false)
  })
  it('200 真图流式读取达到阈值即停并取消,不把大响应整包读进内存', async () => {
    let pulls = 0
    let cancelled = false
    let buffered = false
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1
        if (pulls === 1) controller.enqueue(new Uint8Array(600))
        else return new Promise<void>(() => {})
      },
      cancel() {
        cancelled = true
      },
    })
    const fake = {
      ok: true,
      headers: new Headers({ 'content-type': 'image/png' }),
      body: stream,
      arrayBuffer: async () => {
        buffered = true
        throw new Error('must not buffer whole body')
      },
    }
    const ok = await probeCdnLiveness(
      'http://127.0.0.1/remote-images/model.png',
      300,
      (async () => fake) as unknown as typeof fetch,
    )
    expect(ok).toBe(true)
    expect(cancelled).toBe(true)
    expect(buffered).toBe(false)
  })
  it('fetch 抛(连接拒绝/超时)⇒ false', async () => {
    const ok = await probeCdnLiveness('http://127.0.0.1/remote-images/model.png', 100, (async () => {
      throw new Error('ECONNREFUSED')
    }) as unknown as typeof fetch)
    expect(ok).toBe(false)
  })
})

describe('去重记录读不到不覆盖', () => {
  it('去重路径是目录时不把记录写成空文件', () => {
    const blocked = join(dir, 'dedup-dir')
    mkdirSync(blocked)
    const store = new OpsWatchDedupStore(blocked)
    expect(() => store.set('cdn:1', { at: 1, fp: 'a', failures: 1, alerted: false })).toThrow(
      /读不到/,
    )
    expect(statSync(blocked).isDirectory()).toBe(true)
  })

  it('去重内容坏掉时不覆盖原字节', () => {
    const file = join(dir, 'dedup-bad.json')
    writeFileSync(file, '{', 'utf8')
    const store = new OpsWatchDedupStore(file)
    expect(() => store.set('cdn:1', { at: 1, fp: 'a', failures: 1, alerted: false })).toThrow(
      /读不到/,
    )
    expect(readFileSync(file, 'utf8')).toBe('{')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
