// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十轮：工具结果时效契约。
 *
 * 要锁的是三件事：① "一定变了"和"可能变了"不能混（size 变是前者，只有 mtime 变是后者）；
 * ② 没变就一个字都不许刷；③ 复用的旧快照必须自己承认"我不是现在的读数"。
 */

import { describe, it, expect } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

import {
  classifyObservation,
  createFreshnessLedger,
  formatFreshnessNotice,
  freshnessEnabled,
  freshnessStats,
  nodeFreshnessProbe,
  observePath,
  recordToolObservation,
  recheckLedger,
  type FreshnessProbe,
  type StatLike,
} from '../src/tools/result-freshness'
import type { ParsedToolCall } from '../src/tools/index'

/** 一个可控的假世界：改 size / 改 mtime 是两件不同的事，测试里必须能分开做 */
class FakeWorld implements FreshnessProbe {
  files = new Map<string, StatLike>()
  dirs = new Map<string, string[]>()

  /** 路径按平台归一（模块里走 path.resolve，Windows 下 `/work/a.ts` 会带上盘符） */
  private static norm(p: string): string {
    return path.resolve(p)
  }

  putFile(p: string, size: number, at = 1000): void {
    this.files.set(FakeWorld.norm(p), { size, mtimeMs: at, ctimeMs: at, ino: 7 })
  }

  putDir(p: string, names: string[]): void {
    this.dirs.set(FakeWorld.norm(p), names)
  }

  /** 只动修改时间（touch / git checkout 的形状）：size 不变 */
  touch(p: string, at: number): void {
    const f = this.files.get(FakeWorld.norm(p))
    if (f) f.mtimeMs = at
  }

  /** tmp+rename 替换：新 inode + 新 ctime（真替换两把证据同向） */
  replace(p: string, size: number, at = 1000): void {
    this.files.set(FakeWorld.norm(p), { size, mtimeMs: at, ctimeMs: at + 1, ino: 99 })
  }

  remove(p: string): void {
    this.files.delete(FakeWorld.norm(p))
  }

  stat(p: string): StatLike | null {
    return this.files.get(FakeWorld.norm(p)) ?? null
  }

  readdirNames(p: string): string[] | null {
    return this.dirs.get(FakeWorld.norm(p)) ?? null
  }
}

function toolCall(name: string, args: Record<string, unknown>): ParsedToolCall {
  return { id: 'c1', name, arguments: args } as unknown as ParsedToolCall
}

const ROOT = '/work'

function observeFile(
  world: FakeWorld,
  rel: string,
  extra: { offset?: number; limit?: number; replayed?: { at: number; by: 'id' | 'args' } } = {},
) {
  const ledger = createFreshnessLedger()
  recordToolObservation(ledger, {
    call: toolCall('read_file', { path: rel, ...extra }),
    result: {
      success: true,
      output: 'x',
      ...(extra.replayed
        ? { replayed: { key: 'k', tool: 'read_file', by: extra.replayed.by, at: extra.replayed.at, truncated: false } }
        : {}),
    },
    workspacePath: ROOT,
    turn: 2,
    probe: world,
    now: 5000,
  })
  return ledger
}

describe('判据：一定变了 vs 可能变了', () => {
  it('size 变了 = 一定变了（stale，不给辩解空间）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts')
    world.putFile('/work/a.ts', 1180)

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings).toHaveLength(1)
    expect(findings[0]!.verdict).toBe('stale')
    expect(findings[0]!.reasons).toContain('size-changed')
    expect(findings[0]!.detail).toContain('1024 → 1180')
  })

  it('只有 mtime 变、size 没变 = 可能变了（suspect，措辞不许说死）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts')
    world.touch('/work/a.ts', 2000)

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings).toHaveLength(1)
    expect(findings[0]!.verdict).toBe('suspect')
    expect(findings[0]!.reasons).toContain('mtime-only')
    expect(findings[0]!.detail).toContain('不能排除')
  })

  it('inode 换了 = 不是同一份文件（同 size 同 mtime 也判 stale）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024, 1000)
    const ledger = observeFile(world, 'a.ts')
    world.replace('/work/a.ts', 1024, 1000)

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings[0]!.verdict).toBe('stale')
    expect(findings[0]!.reasons).toContain('inode-replaced')
  })

  it('只有 ino 抖、ctime 没变：不报 stale（拿平台噪声当证据就是误报）', () => {
    // Windows/NTFS 的文件 ID 会被复用：同一次 rename 在不同机器上可能变可能不变。
    // 单凭 ino 说"一定变了"，会让模型白读一遍——所以要求 ctime 同时变才算数。
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024, 1000)
    const ledger = observeFile(world, 'a.ts')
    const entry = world.files.get(path.resolve('/work/a.ts'))!
    entry.ino = 99 // ctime 保持 1000

    expect(recheckLedger(ledger, { probe: world, now: 6000 })).toHaveLength(0)
  })

  it('指纹全等 = fresh，一个字都不刷', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts')

    expect(recheckLedger(ledger, { probe: world, now: 6000 })).toHaveLength(0)
    expect(formatFreshnessNotice([], 3)).toBeNull()
  })

  it('对象没了 = missing（"文件不存在"这类断言必须被拦下）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts')
    world.remove('/work/a.ts')

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings[0]!.verdict).toBe('missing')
    expect(findings[0]!.detail).toContain('不存在')
  })
})

describe('目录与窄窗', () => {
  it('目录条目集合变了 = stale（别拿旧清单判断"文件不存在"）', () => {
    const world = new FakeWorld()
    world.putDir('/work/docs', ['a.md', 'b.md'])
    const ledger = createFreshnessLedger()
    recordToolObservation(ledger, {
      call: toolCall('list_dir', { path: 'docs' }),
      result: { success: true, output: 'a.md\nb.md' },
      workspacePath: ROOT,
      turn: 1,
      probe: world,
      now: 5000,
    })
    world.putDir('/work/docs', ['a.md', 'b.md', 'c.md'])

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings[0]!.verdict).toBe('stale')
    expect(findings[0]!.reasons).toContain('entries-changed')
    expect(findings[0]!.detail).toContain('3 项')
  })

  it('目录没变 = 不提醒', () => {
    const world = new FakeWorld()
    world.putDir('/work/docs', ['a.md'])
    const ledger = createFreshnessLedger()
    recordToolObservation(ledger, {
      call: toolCall('list_dir', { path: 'docs' }),
      result: { success: true, output: 'a.md' },
      workspacePath: ROOT,
      turn: 1,
      probe: world,
      now: 5000,
    })
    expect(recheckLedger(ledger, { probe: world, now: 6000 })).toHaveLength(0)
  })

  it('窄窗读到的内容又变了：要说清"你当时只看了其中一窗"', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 4096)
    const ledger = observeFile(world, 'a.ts', { offset: 100, limit: 50 })
    world.putFile('/work/a.ts', 5000)

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings[0]!.reasons).toContain('narrow-view')
    expect(findings[0]!.detail).toContain('只看了其中一窗')
  })

  it('只是窄窗、内容没变：不刷（读 100-150 行是正常操作，不是异常）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 4096)
    const ledger = observeFile(world, 'a.ts', { offset: 100, limit: 50 })
    expect(recheckLedger(ledger, { probe: world, now: 6000 })).toHaveLength(0)
  })
})

describe('复用快照与账本纪律', () => {
  it('幂等复用的旧快照：提醒里自己承认"不是本次执行的产出"', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts', { replayed: { at: 2000, by: 'args' } })

    const findings = recheckLedger(ledger, { probe: world, now: 6000 })
    expect(findings).toHaveLength(1)
    expect(findings[0]!.reasons).toContain('reused')
    expect(findings[0]!.detail).toContain('复用的旧快照')
    // 观察时刻取快照时刻，不是 now
    expect(findings[0]!.observation.observedAt).toBe(2000)
  })

  it('很久没核对：指纹没变也要说一句（不代表变了）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts')

    const findings = recheckLedger(ledger, { probe: world, now: 5000 + 31 * 60 * 1000 })
    expect(findings[0]!.verdict).toBe('fresh')
    expect(findings[0]!.reasons).toContain('aged')
    expect(findings[0]!.detail).toContain('不代表变了')
  })

  it('同一对象反复读只留一条，复查只 stat 一次', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = createFreshnessLedger()
    for (let i = 0; i < 3; i++) {
      recordToolObservation(ledger, {
        call: toolCall('read_file', { path: 'a.ts' }),
        result: { success: true, output: 'x' },
        workspacePath: ROOT,
        turn: i + 1,
        probe: world,
        now: 5000 + i,
      })
    }
    expect(ledger.observations).toHaveLength(1)

    let statCalls = 0
    const counting: FreshnessProbe = {
      stat: (p) => {
        statCalls += 1
        return world.stat(p)
      },
      readdirNames: (p) => world.readdirNames(p),
    }
    recheckLedger(ledger, { probe: counting, now: 6000 })
    expect(statCalls).toBe(1)
  })

  it('窗口容量：只留最近 N 条，旧的被 FIFO 淘汰', () => {
    const world = new FakeWorld()
    const ledger = createFreshnessLedger(3)
    for (let i = 0; i < 6; i++) {
      world.putFile(`/work/f${i}.ts`, 100)
      recordToolObservation(ledger, {
        call: toolCall('read_file', { path: `f${i}.ts` }),
        result: { success: true, output: 'x' },
        workspacePath: ROOT,
        turn: 1,
        probe: world,
        now: 5000,
      })
    }
    expect(ledger.observations).toHaveLength(3)
    expect(ledger.observations.map((o) => o.displayPath)).toEqual(['f3.ts', 'f4.ts', 'f5.ts'])
  })

  it('没对象 / 失败的结果不登记（run_command 不该进时效账）', () => {
    const world = new FakeWorld()
    const ledger = createFreshnessLedger()
    recordToolObservation(ledger, {
      call: toolCall('run_command', { command: 'npm test' }),
      result: { success: true, output: 'ok' },
      workspacePath: ROOT,
      turn: 1,
      probe: world,
    })
    recordToolObservation(ledger, {
      call: toolCall('read_file', { path: 'a.ts' }),
      result: { success: false, output: '', error: 'ENOENT' },
      workspacePath: ROOT,
      turn: 1,
      probe: world,
    })
    expect(ledger.observations).toHaveLength(0)
  })

  it('开关：IHUI_RESULT_FRESHNESS=0 时整条路径关闭', () => {
    expect(freshnessEnabled({} as NodeJS.ProcessEnv)).toBe(true)
    expect(freshnessEnabled({ IHUI_RESULT_FRESHNESS: '0' } as NodeJS.ProcessEnv)).toBe(false)
    expect(freshnessEnabled({ IHUI_RESULT_FRESHNESS: 'false' } as NodeJS.ProcessEnv)).toBe(false)
  })
})

describe('提醒文本', () => {
  it('有 stale 才发，且带路径/工具/轮次/原因与处理方式', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 1024)
    const ledger = observeFile(world, 'a.ts')
    world.putFile('/work/a.ts', 1180)

    const notice = formatFreshnessNotice(recheckLedger(ledger, { probe: world, now: 6000 }), 5)
    expect(notice).toBeTruthy()
    expect(notice).toContain('<system-reminder>')
    expect(notice).toContain('a.ts')
    expect(notice).toContain('read_file')
    expect(notice).toContain('第 2 轮')
    expect(notice).toContain('重新读一次再改')
  })

  it('超过上限时只列前 N 条并说明还有多少', () => {
    const findings = Array.from({ length: 9 }, (_, i) => ({
      observation: {
        id: i,
        toolName: 'read_file',
        kind: 'file' as const,
        displayPath: `f${i}.ts`,
        absolutePath: `/work/f${i}.ts`,
        turn: 1,
        observedAt: 1000 + i,
        fingerprint: {},
      },
      verdict: 'stale' as const,
      reasons: ['size-changed' as const],
      detail: '内容已变',
    }))
    const notice = formatFreshnessNotice(findings, 3)!
    expect(notice.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(6)
    expect(notice).toContain('另有 3 项')
  })

  it('统计口径：stale / suspect / missing 分开计数', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 100)
    world.putFile('/work/b.ts', 100)
    const ledger = createFreshnessLedger()
    for (const rel of ['a.ts', 'b.ts']) {
      recordToolObservation(ledger, {
        call: toolCall('read_file', { path: rel }),
        result: { success: true, output: 'x' },
        workspacePath: ROOT,
        turn: 1,
        probe: world,
        now: 5000,
      })
    }
    world.putFile('/work/a.ts', 200)
    world.touch('/work/b.ts', 9000)

    const stats = freshnessStats(recheckLedger(ledger, { probe: world, now: 6000 }))
    expect(stats.stale).toBe(1)
    expect(stats.suspect).toBe(1)
    expect(stats.total).toBe(2)
  })
})

describe('真实磁盘端到端', () => {
  it('改内容判 stale；只 touch 判 suspect 且不误报 fresh', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-fresh-'))
    try {
      const target = path.join(dir, 'a.ts')
      fs.writeFileSync(target, 'const a = 1\n')
      const probe = nodeFreshnessProbe()
      const ledger = createFreshnessLedger()
      observePath(ledger, {
        kind: 'file',
        displayPath: 'a.ts',
        absolutePath: target,
        turn: 1,
        probe,
        now: Date.now(),
      })

      // 只 touch：size 不变 → suspect（不撒谎说"一定变了"，也不赌"没变"）
      const future = new Date(Date.now() + 5000)
      fs.utimesSync(target, future, future)
      let findings = recheckLedger(ledger, { probe, now: Date.now() })
      expect(findings[0]!.verdict).toBe('suspect')

      // 真改内容：size 变 → stale
      fs.writeFileSync(target, 'const a = 1\nconst b = 2\n')
      findings = recheckLedger(ledger, { probe, now: Date.now() })
      expect(findings[0]!.verdict).toBe('stale')

      // 指纹全等那一支要真的能判 fresh（不能一律 suspect）
      const quiet = createFreshnessLedger()
      const target2 = path.join(dir, 'b.ts')
      fs.writeFileSync(target2, 'ok\n')
      observePath(quiet, { kind: 'file', displayPath: 'b.ts', absolutePath: target2, turn: 1, probe })
      expect(recheckLedger(quiet, { probe, now: Date.now() })).toHaveLength(0)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('classifyObservation 对未知现状一律 missing（宁说没了，不说还在）', () => {
    const world = new FakeWorld()
    world.putFile('/work/a.ts', 10)
    const ledger = observeFile(world, 'a.ts')
    const result = classifyObservation(ledger.observations[0]!, null)
    expect(result.verdict).toBe('missing')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
