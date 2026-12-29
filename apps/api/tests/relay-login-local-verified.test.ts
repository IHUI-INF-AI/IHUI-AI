// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * relay-login-local-verified 镜像测试(§22c:判据 import 源 __test__,不复制)。
 * 全注入:loadRow/writeBack/snapshot/compare 四腿全假件 —— 零真库、零真写本机客户端。
 */
import { describe, expect, it, vi } from 'vitest'

// 静态 import 链上 db/index.ts 顶层做 env schema 校验 ⇒ 先注入 fake env(与
// relay-account-pool-login-local.test.ts 同款;注入面保证测试永不连真库)
vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'test-credentials-encryption-key-32-bytes!'
})

import { __test__ } from '../scripts/relay-login-local-verified.js'
import type { VerifiedSwitchResult } from '../scripts/relay-login-local-verified.js'
import { encryptField } from '../src/utils/crypto.js'

const {
  CONTINUITY_FACE,
  TEMPLATE_FALLBACK_PROVIDERS,
  hasSessionTemplate,
  templateMissingNote,
  exitWith,
  runVerifiedSwitch,
  main,
} = __test__

const FAKE_ROW = { id: 'pool-x', uid: 'auto:testuid', providerCode: 'minimax' } as never

/** 真库票形(secretsEnc 用真加密器造):证明默认判据走「解密 secrets」这一面,不是猜形状 */
const rowWithSecrets = (providerCode: string, secrets: Record<string, unknown>) =>
  ({
    id: 'pool-x',
    uid: 'auto:testuid',
    providerCode,
    tokenEnc: encryptField('tok'),
    secretsEnc: encryptField(JSON.stringify(secrets)),
  }) as never

/** 等 main() 里那条 promise 链落地(它本身同步返回 0) */
const tick = () => new Promise((r) => setImmediate(r))

const snapOk = (n: number) => ({
  app: 'minimax',
  label: 'MiniMax Code',
  state: 'ok' as const,
  dbFile: 'X:\\fake.sqlite',
  walMerged: true,
  takenAt: new Date().toISOString(),
  sessions: { count: n, digest: 'd'.repeat(16) },
  messageRows: { count: n * 10, digest: 'e'.repeat(16) },
  sessionsWithMessages: n,
  accountDigests: [],
  sessionIds: Array.from({ length: n }, (_, i) => `fp${i}`),
})

const fakeCompare =
  (lost: number) => (before: { sessionIds: string[] }, after: { sessionIds: string[] }) => ({
    verdict: lost > 0 ? 'continuity-broken' : 'continuity-ok',
    beforeSessions: before.sessionIds.length,
    afterSessions: after.sessionIds.length,
    lostFp: before.sessionIds.slice(0, lost),
    gainedFp: [],
    messageRowsBefore: 100,
    messageRowsAfter: 100,
    note: 'fake',
  })

describe('runVerifiedSwitch(全注入,零真库零真写)', () => {
  it('dry-run:拍 before、不写回、verdict=not-run', async () => {
    const written: unknown[] = []
    const r = await runVerifiedSwitch({
      provider: 'minimax',
      dryRun: true,
      loadRow: async () => FAKE_ROW,
      writeBack: async (row) => {
        written.push(row)
        throw new Error('dry-run 不得写回')
      },
      snapshot: () => snapOk(3),
      compare: fakeCompare(0),
    })
    expect(written).toHaveLength(0)
    expect(r.verdict).toBe('not-run')
    expect(r.dryRun).toBe(true)
    expect(r.before?.sessions.count).toBe(3)
    expect(r.after).toBeNull()
  })

  it('有对账面且 compare ok ⇒ continuity-ok 且真调写回腿', async () => {
    let called = 0
    const r: VerifiedSwitchResult = await runVerifiedSwitch({
      provider: 'minimax',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => {
        called++
        return {
          ok: true,
          notes: [],
          targetFile: 'X:\\auth.json',
          backupFile: 'X:\\auth.bak',
        } as never
      },
      snapshot: () => snapOk(61),
      compare: fakeCompare(0),
    })
    expect(called).toBe(1)
    expect(r.verdict).toBe('continuity-ok')
    expect(r.wroteBack).toBe(true)
    expect(r.ok).toBe(true)
  })

  it('写回腿回报 ok:false / 无落点 ⇒ r.ok=false(2026-11-10 回归锁:命令跑完≠账号已换)', async () => {
    const r = await runVerifiedSwitch({
      provider: 'minimax',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => ({ ok: false, notes: [], targetFile: '', backupFile: '' }) as never,
      snapshot: () => snapOk(3),
      compare: fakeCompare(0),
    })
    // 会话连续性没丢,这一格本来就绿;但写回没成 ⇒ 整体不许冒成功
    expect(r.verdict).toBe('continuity-ok')
    expect(r.ok).toBe(false)
  })

  it('compare broken ⇒ verdict=continuity-broken、ok=false(切号真丢会话必须显性失败)', async () => {
    const r = await runVerifiedSwitch({
      provider: 'qoder',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => ({ ok: true, notes: [], targetFile: 'X', backupFile: 'X' }) as never,
      snapshot: () => snapOk(5),
      compare: fakeCompare(1),
    })
    expect(r.verdict).toBe('continuity-broken')
    expect(r.ok).toBe(false)
  })

  it('豆包现已有对账面 ⇒ 前后各拍一次、continuityFace=true、写回照常(2026-11-06 改判:原登记为「无对账面」)', async () => {
    // 改判留痕:本例原断言 snapped=0 / no-continuity-face —— 那是 CONTINUITY_FACE 未登记 doubao
    // 落点时的真实行为。doubao 的会话族落点是标准 SQLite3 网络库、值指纹跨读稳定(一手取证见
    // scripts/lib/doubao-continuity-face.mjs 头注),对账面成立后这条断言必须翻,否则它守的是缺陷。
    let snapped = 0
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => ({ ok: true, notes: [], targetFile: 'X', backupFile: 'X' }) as never,
      // doubao 走的是 snapshotDoubao 这条腿 —— 不注入它就会真去解本机 Cookies 库(实测 14.6s),
      // 那既是测试隔离违规,也让本例不可重复。snapshot 对这档不生效,两条腿都要桩。
      snapshotDoubao: () => {
        snapped++
        return snapOk(12)
      },
      compare: fakeCompare(0),
    })
    // before + after 各拍一次 ⇒ 2;0 次才是"没对账面",1 次说明写回后没复拍(闭环断了)
    expect(snapped).toBe(2)
    expect(r.continuityFace).toBe(true)
    expect(r.verdict).toBe('continuity-ok')
    expect(r.wroteBack).toBe(true)
    expect(r.ok).toBe(true)
  })

  it('某 provider 真无对账面 ⇒ no-continuity-face、不采集、不冒 continuity', async () => {
    // 样例选 trae:它是 9 家受支持平台里唯一不进 CONTINUITY_FACE 的(走 relay-trae-chat-switch 专属腿)。
    let snapped = 0
    const r = await runVerifiedSwitch({
      provider: 'trae',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => ({ ok: true, notes: [], targetFile: 'X', backupFile: 'X' }) as never,
      snapshot: () => {
        snapped++
        return snapOk(0)
      },
      compare: fakeCompare(0),
    })
    expect(snapped).toBe(0)
    expect(r.continuityFace).toBe(false)
    expect(r.verdict).toBe('no-continuity-face')
    expect(r.wroteBack).toBe(true)
    expect(r.ok).toBe(true)
  })

  it('多票不点名 ⇒ loadRow 抛 AMBIGUOUS_UID(绝不猜票)', async () => {
    await expect(
      runVerifiedSwitch({
        provider: 'minimax',
        loadRow: async () => {
          throw Object.assign(new Error('池内有 2 枚 minimax 票且未点名 --uid(未判定,绝不猜)'), {
            code: 'AMBIGUOUS_UID',
          })
        },
      }),
    ).rejects.toMatchObject({ code: 'AMBIGUOUS_UID' })
  })
})

describe('豆包票有效性核验(2026-11-26 假绿回归锁:写回成功≠服务端认这枚票)', () => {
  /** 只喂快照腿,绝不读本机 Cookies 库 */
  const ticketSnap = () =>
    ({
      app: 'doubao',
      state: 'ok',
      sessions: { count: 12, digest: 'a'.repeat(16) },
      sessionIds: ['d0', 'd1'],
      accountDigests: ['f'.repeat(12)],
    }) as never

  const ticket = (
    verdict: 'accepted' | 'rejected' | 'undetermined',
    reason = '',
    mobile: string | null = null,
  ) => ({ verdict, reason, mobile })

  it('rejected 死票 ⇒ fail-closed:写回腿零调用、ok=false、notes 点名重采', async () => {
    const writeBack = vi.fn(async () => ({
      ok: true,
      notes: [],
      targetFile: 'X:\\Cookies',
      backupFile: 'X:\\Cookies.bak',
    })) as never
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack,
      snapshotDoubao: () => ticketSnap(),
      compare: fakeCompare(0),
      verifyDoubaoTicket: async () => ticket('rejected', '服务端未返回账号信息'),
    })
    expect(writeBack).not.toHaveBeenCalled()
    expect(r.ok).toBe(false)
    expect(r.wroteBack).toBe(false)
    expect(r.writeBack).toBeNull()
    expect(r.ticketVerification?.verdict).toBe('rejected')
    expect(r.notes.some((n) => n.includes('豆包票已失效'))).toBe(true)
    expect(r.notes.some((n) => n.includes('--from doubao'))).toBe(true)
  })

  it('accepted 有效票 ⇒ 照常写回、ok=true、核验结论落到结果面', async () => {
    const writeBack = vi.fn(async () => ({
      ok: true,
      notes: [],
      targetFile: 'X:\\Cookies',
      backupFile: 'X:\\Cookies.bak',
    })) as never
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack,
      snapshotDoubao: () => ticketSnap(),
      compare: fakeCompare(0),
      verifyDoubaoTicket: async () => ticket('accepted', '', '+86 157******40'),
    })
    expect(writeBack).toHaveBeenCalledTimes(1)
    expect(r.ok).toBe(true)
    expect(r.wroteBack).toBe(true)
    expect(r.ticketVerification?.verdict).toBe('accepted')
    expect(r.ticketVerification?.mobile).toBe('+86 157******40')
  })

  it('undetermined ⇒ 只告警不阻断,仍写回且 ok=true(接口漂移不冒充票死)', async () => {
    const writeBack = vi.fn(async () => ({
      ok: true,
      notes: [],
      targetFile: 'X:\\Cookies',
      backupFile: 'X:\\Cookies.bak',
    })) as never
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack,
      snapshotDoubao: () => ticketSnap(),
      compare: fakeCompare(0),
      verifyDoubaoTicket: async () => ticket('undetermined', '网络超时'),
    })
    expect(writeBack).toHaveBeenCalledTimes(1)
    expect(r.ok).toBe(true)
    expect(r.ticketVerification?.verdict).toBe('undetermined')
    expect(r.notes.some((n) => n.includes('豆包票有效性未判定'))).toBe(true)
  })

  it('测试进程未注入核验腿 ⇒ ticketVerification=null、零真网络', async () => {
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: async () =>
        ({
          ok: true,
          notes: [],
          targetFile: 'X:\\Cookies',
          backupFile: 'X:\\Cookies.bak',
        }) as never,
      snapshotDoubao: () => ticketSnap(),
      compare: fakeCompare(0),
    })
    expect(r.ticketVerification).toBeNull()
    expect(r.ok).toBe(true)
    expect(r.notes.some((n) => n.includes('豆包票有效性'))).toBe(false)
  })
})

describe('CONTINUITY_FACE 映射(与 switch-continuity-check APPS 同源口径)', () => {
  it('本地正库八平台齐:qoder/minimax/codex/zcode/opencode + workbuddy/codearts/loomy(2026-10-31 取证推翻旧口径)', () => {
    for (const k of [
      'qoder',
      'minimax',
      'codex',
      'zcode',
      'opencode',
      'workbuddy',
      'codearts',
      'loomy',
    ]) {
      expect(CONTINUITY_FACE[k]).toBe(k)
    }
  })
  it('云端缓存/携对话自证/未装平台一律不映射(接了会冒充可对账)', () => {
    for (const k of ['doubao', 'trae', 'lingma', 'grokbot']) {
      expect(CONTINUITY_FACE[k]).toBeUndefined()
    }
  })
})

describe('会话模板缺失告警(切号产出面必须可见;写回腿 2026-11-10 起拒绝沿用旧号)', () => {
  const fakeWrite = async () =>
    ({ ok: true, notes: [], targetFile: 'X:\\auth.v1.dat', backupFile: 'X:\\auth.bak' }) as never

  it('默认判据读 secretsEnc 解密后的 sessionTemplate(形状猜不出模板)', () => {
    expect(hasSessionTemplate(rowWithSecrets('qoder', { sessionTemplate: { userId: 'u1' } }))).toBe(
      true,
    )
    expect(hasSessionTemplate(rowWithSecrets('qoder', { sessionTemplate: {} }))).toBe(false)
    expect(hasSessionTemplate(rowWithSecrets('qoder', { recordKey: 'k' }))).toBe(false)
    // 无 secretsEnc / 加密面坏 ⇒ 按缺失(失效方向 = 多提示一次,不是漏提示)
    expect(hasSessionTemplate(FAKE_ROW)).toBe(false)
  })

  it('兜底平台清单 = local-login.mjs 里 `template ?? current/prev/row.session` 那四家', () => {
    for (const k of ['qoder', 'codearts', 'minimax', 'opencode']) {
      expect(TEMPLATE_FALLBACK_PROVIDERS.has(k)).toBe(true)
    }
    // workbuddy 无模板且跨号时显式 409;codex 无账号资料面;doubao 认 cookies、loomy 只建值
    for (const k of ['workbuddy', 'codex', 'doubao', 'loomy', 'zcode']) {
      expect(TEMPLATE_FALLBACK_PROVIDERS.has(k)).toBe(false)
    }
  })

  it('qoder 票无模板 ⇒ notes 带模板缺失告警(且文案点名重新导入出口)', async () => {
    const r = await runVerifiedSwitch({
      provider: 'qoder',
      loadRow: async () => rowWithSecrets('qoder', { recordKey: 'k' }),
      writeBack: fakeWrite,
      snapshot: () => snapOk(3),
      compare: fakeCompare(0),
    })
    const note = r.notes.find((n) => n.includes('模板缺失'))
    expect(note).toBeDefined()
    // 2026-11-10:文案必须说清「写回腿会拒绝」,并给两条当下真出路(合成补模板 / 实采重导)
    expect(note).toContain('直接拒绝')
    expect(note).toContain('relay-backfill-session-template.ts --apply --provider qoder')
    expect(note).toContain('relay-account-pool.mjs --from qoder')
    // 本层仍只告警(不在此拦派发);真正拒绝发生在 scripts/local-login.mjs 的 requireTemplate
    expect(r.wroteBack).toBe(true)
    expect(r.verdict).toBe('continuity-ok')
  })

  it('模板在场 ⇒ 无该告警', async () => {
    const r = await runVerifiedSwitch({
      provider: 'qoder',
      loadRow: async () => rowWithSecrets('qoder', { sessionTemplate: { userId: 'auto:testuid' } }),
      writeBack: fakeWrite,
      snapshot: () => snapOk(3),
      compare: fakeCompare(0),
    })
    expect(r.notes.some((n) => n.includes('模板缺失'))).toBe(false)
  })

  it('注入 hasTemplate=false 同样告警(测试免真库的唯一入口)', async () => {
    const r = await runVerifiedSwitch({
      provider: 'minimax',
      loadRow: async () => FAKE_ROW,
      hasTemplate: () => false,
      writeBack: fakeWrite,
      snapshot: () => snapOk(1),
      compare: fakeCompare(0),
    })
    expect(r.notes.some((n) => n.includes('模板缺失'))).toBe(true)
  })

  it('非兜底平台(workbuddy)无模板不告警:那家在跨号时显式 409,不会静默沿用旧号', async () => {
    const r = await runVerifiedSwitch({
      provider: 'workbuddy',
      loadRow: async () => rowWithSecrets('workbuddy', {}),
      writeBack: fakeWrite,
      snapshot: () => snapOk(0),
      compare: fakeCompare(0),
    })
    expect(r.notes.some((n) => n.includes('模板缺失'))).toBe(false)
  })

  it('dry-run 也带告警(切之前就该知道,而不是切完才发现)', async () => {
    const r = await runVerifiedSwitch({
      provider: 'qoder',
      dryRun: true,
      loadRow: async () => rowWithSecrets('qoder', {}),
      snapshot: () => snapOk(3),
    })
    expect(r.dryRun).toBe(true)
    expect(r.notes.some((n) => n.includes('模板缺失'))).toBe(true)
  })

  it('告警文案点名当前平台(不串号)', () => {
    expect(templateMissingNote('codearts')).toContain('--from codearts')
    expect(templateMissingNote('codearts')).not.toContain('--from qoder')
  })
})

describe('CLI 退出路径(失败必须显式 exit,只设 exitCode 会被 pg 句柄挂住)', () => {
  const fakeResult = (verdict: VerifiedSwitchResult['verdict']): VerifiedSwitchResult => ({
    ok: verdict !== 'continuity-broken',
    provider: 'minimax',
    uid: 'auto:testuid',
    dryRun: false,
    wroteBack: true,
    continuityFace: true,
    before: null,
    after: null,
    verdict,
    compare: null,
    writeBack: null,
    resumeCarry: null,
    doubaoCarry: null,
    ticketVerification: null,
    notes: [],
  })

  it('exitWith:先写 stderr(补换行)再按码退出', () => {
    const exit = vi.fn()
    const write: string[] = []
    exitWith(2, 'boom', { exit, write: (t) => write.push(t) })
    expect(exit).toHaveBeenCalledTimes(1)
    expect(exit).toHaveBeenCalledWith(2)
    expect(write.join('')).toBe('boom\n')
  })

  it('缺 --provider ⇒ 显式 exit(2) 并打用法', () => {
    const exit = vi.fn()
    const write: string[] = []
    expect(main([], { exit, write: (t) => write.push(t) })).toBe(2)
    expect(exit).toHaveBeenCalledWith(2)
    expect(write.join('')).toContain('用法')
  })

  it('切号失败 ⇒ exit(2) 且 NODE 错误码先落 stderr(缺陷 1 回归锁:不许只设 exitCode)', async () => {
    const exit = vi.fn()
    const write: string[] = []
    main(['--provider', 'minimax', '--uid', '__no_such_uid__'], {
      exit,
      write: (t) => write.push(t),
      log: () => {},
      run: () =>
        Promise.reject(
          Object.assign(new Error('池内无 uid=__no_such_uid__ 的 minimax 票(未判定)'), {
            code: 'NO_SUCH_UID',
          }),
        ),
    })
    await tick()
    expect(exit).toHaveBeenCalledTimes(1)
    expect(exit).toHaveBeenCalledWith(2)
    expect(write.join('')).toContain('未判定')
    expect(write.join('')).toContain('NO_SUCH_UID')
  })

  it('成功面:no-continuity-face ⇒ exit(0)、continuity-broken ⇒ exit(1)', async () => {
    const okExit = vi.fn()
    main(['--provider', 'minimax'], {
      exit: okExit,
      log: () => {},
      run: async () => fakeResult('no-continuity-face'),
    })
    await tick()
    expect(okExit).toHaveBeenCalledWith(0)

    const brokenExit = vi.fn()
    main(['--provider', 'minimax'], {
      exit: brokenExit,
      log: () => {},
      run: async () => fakeResult('continuity-broken'),
    })
    await tick()
    expect(brokenExit).toHaveBeenCalledWith(1)
  })

  it('写回腿未成功 ⇒ 即便 verdict=continuity-ok 也必须 exit(1)', async () => {
    const exit = vi.fn()
    main(['--provider', 'minimax'], {
      exit,
      log: () => {},
      run: async () => ({ ...fakeResult('continuity-ok'), ok: false }),
    })
    await tick()
    expect(exit).toHaveBeenCalledWith(1)
  })
})

describe('豆包登录态对账面(2026-11-06 接线,判据在 scripts/lib/doubao-continuity-face.mjs)', () => {
  const doubaoSnap = (state: 'ok' | 'undetermined') =>
    ({
      app: 'doubao',
      label: '豆包(登录态 cookie 族面)',
      state,
      faceKind: 'login-cookies',
      dbFile: 'X:\\Cookies',
      walMerged: null,
      takenAt: new Date().toISOString(),
      sessions: state === 'ok' ? { count: 12, digest: 'a'.repeat(16) } : undefined,
      messageRows: null,
      sessionsWithMessages: null,
      accountDigests: state === 'ok' ? ['f'.repeat(12)] : [],
      sessionIds: state === 'ok' ? ['d0', 'd1'] : [],
      ...(state === 'ok' ? {} : { why: '夹具:族 0 命中(未判定)' }),
    }) as never

  it('doubao dry-run:走登录态腿拍 before(qoder 快照腿零调用)、continuityFace=true、not-run', async () => {
    let qoderSnapped = 0
    let doubaoSnapped = 0
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      dryRun: true,
      loadRow: async () => FAKE_ROW,
      snapshot: () => {
        qoderSnapped++
        return snapOk(1)
      },
      snapshotDoubao: () => {
        doubaoSnapped++
        return doubaoSnap('ok')
      },
    })
    expect(doubaoSnapped).toBe(1)
    expect(qoderSnapped).toBe(0)
    expect(r.continuityFace).toBe(true)
    expect(r.before?.state).toBe('ok')
    expect(r.verdict).toBe('not-run')
    expect(r.dryRun).toBe(true)
  })

  it('doubao 真跑:族集合跨号齐(compare lost=0)⇒ continuity-ok,写回腿照常', async () => {
    let called = 0
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => {
        called++
        return {
          ok: true,
          notes: [],
          targetFile: 'X:\\Cookies',
          backupFile: 'X:\\Cookies.bak',
        } as never
      },
      snapshotDoubao: () => doubaoSnap('ok'),
      compare: fakeCompare(0),
    })
    expect(called).toBe(1)
    expect(r.verdict).toBe('continuity-ok')
    expect(r.ok).toBe(true)
    expect(r.after?.state).toBe('ok')
  })

  it('doubao 快照未判定 ⇒ notes 点名「切号前快照未判定」、不冒 continuity-ok', async () => {
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => ({ ok: true, notes: [], targetFile: 'X', backupFile: 'X' }) as never,
      snapshotDoubao: () => doubaoSnap('undetermined'),
      compare: fakeCompare(0),
    })
    expect(r.notes.some((n) => n.includes('切号前快照未判定'))).toBe(true)
    expect(r.verdict).toBe('no-continuity-face')
    expect(r.ok).toBe(true)
  })

  it('CONTINUITY_FACE 不为豆包登记 APPS 键(登录态面走自家腿,正库映射表口径不变)', () => {
    expect(CONTINUITY_FACE['doubao']).toBeUndefined()
  })
})

describe('豆包一键切号自动对话回放(2026-11-24 立,全注入零真 cookie 零真网络)', () => {
  /** 豆包登录态快照假件(与上方对账面测试同形,零真 cookie) */
  const snapOkFace = () =>
    ({
      app: 'doubao',
      state: 'ok',
      sessions: { count: 12, digest: 'a'.repeat(16) },
      sessionIds: ['d0', 'd1'],
      accountDigests: ['f'.repeat(12)],
    }) as never

  /** 写回腿假件:回报落点,让 carry 分派进门 */
  const doubaoWrite = async () =>
    ({ ok: true, notes: [], targetFile: 'X:\\Cookies', backupFile: 'X:\\Cookies.bak' }) as never

  /** 两阶段假件:记录调用时序,返回结构化结果 */
  const makeCarry = () => {
    const calls: string[] = []
    return {
      calls,
      impl: {
        exportBeforeSwitch: async () => {
          calls.push('export')
          return {
            ok: true,
            code: 'ok',
            archiveDir: '/fake/archive',
            exported: 5,
            totalMessages: 50,
            importFile: '/fake/archive/conversations.json',
            importConversations: 5,
            note: '导出 ✓',
          }
        },
        replayAfterSwitch: async ({ archiveDir }: { archiveDir?: string }) => {
          calls.push(`replay:${archiveDir ?? 'none'}`)
          return { ok: true, code: 'ok', replayed: 4, skipped: 1, failed: 0, note: '回放 ✓' }
        },
        prepareImport: ({ exportResult }: { exportResult?: { importFile?: string | null } }) => {
          calls.push(`prepare:${exportResult?.importFile ?? 'none'}`)
          return {
            ok: true,
            code: 'ok',
            importFile: exportResult?.importFile ?? null,
            conversations: 5,
            importMode: 'scan-apps',
            steps: ['扫描式入口 ⇒ 用 handoff.md 粘贴续聊'],
            note: '归档 + 交接单 ✓ 5 个会话',
          }
        },
      },
    }
  }

  it('写回前 export → 写回后 prepareImport 收口(导入/交接单分流),归档跨阶段传递', async () => {
    const { impl, calls } = makeCarry()
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: doubaoWrite,
      snapshotDoubao: () => snapOkFace(),
      compare: fakeCompare(0),
      doubaoCarryImpl: impl as never,
    })
    expect(calls).toEqual(['export', 'prepare:/fake/archive/conversations.json'])
    expect(r.doubaoCarry).not.toBeNull()
    expect((r.doubaoCarry?.replay as { conversations: number }).conversations).toBe(5)
    expect(r.notes.some((n) => n.includes('归档 + 交接单'))).toBe(true)
    expect(r.ok).toBe(true)
  })

  it('导出失败 ⇒ 回放收到无归档目录(undefined),不抛异常、切号仍成功', async () => {
    const calls: string[] = []
    const impl = {
      exportBeforeSwitch: async () => {
        calls.push('export')
        return {
          ok: false,
          code: 'cookie-missing',
          archiveDir: null,
          exported: 0,
          totalMessages: 0,
          note: '导出跳过',
        }
      },
      replayAfterSwitch: async ({ archiveDir }: { archiveDir?: string }) => {
        calls.push(`replay:${archiveDir ?? 'none'}`)
        return {
          ok: false,
          code: 'no-archive',
          replayed: 0,
          skipped: 0,
          failed: 0,
          note: '回放未执行:无归档',
        }
      },
    }
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: doubaoWrite,
      snapshotDoubao: () => snapOkFace(),
      compare: fakeCompare(0),
      doubaoCarryImpl: impl as never,
    })
    expect(calls).toEqual(['export', 'replay:none'])
    // 回放失败只记 note,不翻转切号成败
    expect(r.ok).toBe(true)
    expect(r.notes.some((n) => n.includes('无归档'))).toBe(true)
  })

  it('回放腿抛异常 ⇒ 被 catch 降级为 note,不让整个切号崩掉', async () => {
    const impl = {
      exportBeforeSwitch: async () => ({
        ok: true,
        code: 'ok',
        archiveDir: '/fake/a',
        exported: 1,
        totalMessages: 1,
        note: 'ok',
      }),
      replayAfterSwitch: async () => {
        throw new Error('网络炸了')
      },
    }
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      loadRow: async () => FAKE_ROW,
      writeBack: doubaoWrite,
      snapshotDoubao: () => snapOkFace(),
      compare: fakeCompare(0),
      doubaoCarryImpl: impl as never,
    })
    expect(r.ok).toBe(true)
    expect(r.notes.some((n) => n.includes('豆包对话迁移异常'))).toBe(true)
  })

  it('dry-run 不碰回放腿(两阶段均不执行),doubaoCarry=null', async () => {
    const { impl, calls } = makeCarry()
    const r = await runVerifiedSwitch({
      provider: 'doubao',
      dryRun: true,
      loadRow: async () => FAKE_ROW,
      snapshotDoubao: () => snapOkFace(),
      doubaoCarryImpl: impl as never,
    })
    expect(calls).toEqual([])
    expect(r.doubaoCarry).toBeNull()
    expect(r.verdict).toBe('not-run')
  })

  it('非豆包平台即使注入回放腿也不执行 export/replay', async () => {
    const { impl, calls } = makeCarry()
    const r = await runVerifiedSwitch({
      provider: 'minimax',
      loadRow: async () => FAKE_ROW,
      writeBack: async () => ({ ok: true, notes: [], targetFile: 'X', backupFile: 'X' }) as never,
      snapshot: () => snapOk(3),
      compare: fakeCompare(0),
      doubaoCarryImpl: impl as never,
    })
    expect(calls).toEqual([])
    expect(r.doubaoCarry).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
