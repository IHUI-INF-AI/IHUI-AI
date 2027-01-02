// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「机主导入的号默认跟他账号走」接线锁(2026-11-06 立)。
 *
 * 立因(2026-11-06 亲踩事故):`node scripts/relay-account-pool.mjs --from trae` 不带 `--owner`
 * ⇒ ownerUserId=null ⇒ 落运营池 ⇒ 对同 uid 的个人池行查不到 existing ⇒ 凭空多出一枚运营池
 * 重复行,直接违反机主 2026-10-31 永久指令「我自己填入号池的账号只能跟着我的账号走,
 * 别的用户不得看见、不得使用」。出路写在帮助文字里 = 把永久指令压在"人记得带旗标"上
 * (§0.8/§12f 禁止的形状);本票把它做成工具保证。
 *
 * 判据 import 自生产模块的 `__test__`(§22c),本文件不重写判定。
 * 测试隔离(§5):不连生产库(PG 8810/Redis 8811)、不写库、不起导入子进程 ——
 * 下游 `runImporter` 一律注入替身;`pool-owner` 文件走 scratch 夹具目录,绝不读真实家目录。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { __test__ as PoolOwner } from '../lib/pool-owner.mjs'
import { __test__ as Cli } from '../relay-account-pool.mjs'

const OWNER_UUID = '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35'

/**
 * 造夹具:`home/.wb-switch/pool-owner` 写入 content(undefined = 不建文件),
 * 并在同目录放一枚账号 JSON 载荷(只给 --file 出口读字节,不校验 ⇒ 零凭据)。
 */
function mkHome(content) {
  const home = mkScratch('pool-owner-')
  if (content !== undefined) {
    // 目录只到 .wb-switch;文件名由单源出口给出(§0.6,测试不另拼一份路径)
    mkdirSync(dirname(PoolOwner.poolOwnerFilePath(home)), { recursive: true })
    writeFileSync(PoolOwner.poolOwnerFilePath(home), content, 'utf8')
  }
  const file = join(home, 'accounts.json')
  writeFileSync(file, JSON.stringify({ accounts: [] }), 'utf8')
  return { home, file }
}

/** 归属读取替身:仍走真判据(§0.6 不复制),只把解析基准换成夹具目录 */
const ownerResolverFor = (home) => () => PoolOwner.resolveDefaultPoolOwner({ home })

/**
 * 生产推送替身(2026-11-12 立,治本文件真实事故)。
 *
 * 立因:`relay-account-pool.mjs` 自 2026-11-07 起 `prodPush` **默认 true**(本机入池后自动
 * 推一份到生产)。本文件写于 11-06,只注入了 `runImporter`,于是每条用例都真的经 SSH 打生产、
 * 等远端导入器返回 —— 用例 ① 因此判红(远端对空账号载荷退出 1),而且每条白等 12 秒。
 * 这直接违反本文件头声明的隔离契约(§5:不连生产库、不起导入子进程)。
 *
 * 修法不是"给 argv 补个 --no-sync-prod"那种靠旗标的形状(下次默认值再翻一次又静默破),
 * 而是**两道锁**:① argv 带 --no-sync-prod(正常路径根本不进推送分支);
 * ② pushProd 注入成抛错替身(万一哪天有人删了旗标,立刻响亮失败而不是偷偷连生产)。
 */
const FORBID_PROD_PUSH = async () => {
  throw new Error('本用例禁止生产推送(§5 隔离):归属裁决与生产 SSH 无关,不该走到这里')
}
const NO_PROD_PUSH_ARG = '--no-sync-prod'

/** 跑一次编排器 main(下游导入与生产推送都注入替身,绝不真起子进程/真写库/真连生产) */
async function runMain(argv, home) {
  const calls = []
  const lines = []
  const orig = process.stdout.write.bind(process.stdout)
  process.stdout.write = (chunk, enc, cb) => {
    lines.push(String(chunk))
    if (typeof enc === 'function') enc()
    else if (typeof cb === 'function') cb()
    return true
  }
  let exit = -1
  try {
    exit = await Cli.main([...argv, NO_PROD_PUSH_ARG], {
      runImporter: async (payloadText, providerCode, options, decision) => {
        calls.push({ payloadText, providerCode, options, decision })
        return { code: 0, error: null }
      },
      pushProd: FORBID_PROD_PUSH,
      resolveDefaultOwner: ownerResolverFor(home),
    })
  } finally {
    process.stdout.write = orig
  }
  return { exit, calls, stdout: lines.join('') }
}

test('① 无 --owner ∧ 取得到 pool-owner ⇒ 下游 owner = 文件里的 uuid(默认跟人走)', async () => {
  const { home, file } = mkHome(`${OWNER_UUID}\n`)
  try {
    const r = await runMain(['--file', file, '--provider', 'trae'], home)
    assert.equal(r.exit, 0)
    assert.equal(r.calls.length, 1, '必须走到下游导入出口(替身)')
    const d = r.calls[0].decision
    assert.equal(d.owner, OWNER_UUID, '默认归属必须等于 pool-owner 文件里的 users.id')
    assert.equal(d.source, 'default-owner-file')
    assert.match(r.stdout, /归属=个人池 30763d9f\*\*\*\(默认:取自 pool-owner\)/)
  } finally {
    rmScratch(home)
  }
})

test('② 显式 --owner 永远优先 ⇒ 用显式值,忽略文件', async () => {
  const { home, file } = mkHome(`${OWNER_UUID}\n`)
  const other = '11112222-3333-4444-5555-666677778888'
  try {
    const r = await runMain(['--file', file, '--provider', 'trae', '--owner', other], home)
    assert.equal(r.calls[0].decision.owner, other)
    assert.equal(r.calls[0].decision.source, 'explicit-flag')
    assert.match(r.stdout, /--owner 显式指定/)
  } finally {
    rmScratch(home)
  }
})

test('③ --ops-pool ⇒ 传 null 并忽略文件(确需运营池的显式出口)', async () => {
  const { home, file } = mkHome(`${OWNER_UUID}\n`)
  try {
    const r = await runMain(['--file', file, '--provider', 'trae', '--ops-pool'], home)
    assert.equal(r.calls[0].decision.owner, null)
    assert.equal(r.calls[0].decision.source, 'none')
    assert.match(r.stdout, /归属=运营池\(--ops-pool 显式指定\)/)
    const args = Cli.buildImporterArgs('trae', r.calls[0].options, r.calls[0].decision)
    assert.ok(!args.includes('--owner'), '--ops-pool 不得把默认归属偷偷带给下游')
  } finally {
    rmScratch(home)
  }
})

test('④ 文件不存在 ⇒ 拒绝导入(exit 2,首次强制落个人池,不再静默落运营池)', async () => {
  const { home, file } = mkHome(undefined)
  try {
    const r = await runMain(['--file', file, '--provider', 'trae'], home)
    assert.equal(r.exit, 2, '取不到个人池归属 ⇒ 拒绝导入(exit 2)')
    assert.equal(r.calls.length, 0, '不得静默落运营池')
    assert.match(r.stdout, /未取到个人池归属文件/, '必须有具名警告行')
    assert.match(r.stdout, /文件不存在/)
    assert.match(r.stdout, /首次导入强制落个人池/)
    assert.match(r.stdout, /--owner <users\.id>/, '必须写明怎么显式指定')
  } finally {
    rmScratch(home)
  }
})

test('⑤ 文件为空 ⇒ 同 ④(具名原因=空),拒绝导入不冒充个人池', async () => {
  const { home, file } = mkHome('   \n')
  try {
    const r = await runMain(['--file', file, '--provider', 'trae'], home)
    assert.equal(r.exit, 2, '空文件 ⇒ 拒绝导入(exit 2)')
    assert.equal(r.calls.length, 0)
    assert.match(r.stdout, /未取到个人池归属文件/)
    assert.match(r.stdout, /文件为空/)
  } finally {
    rmScratch(home)
  }
})

test('⑥ 内容不是合法 uuid ⇒ 同 ④(具名原因=形状不合法),拒绝导入', async () => {
  const { home, file } = mkHome('不是-uuid-30763d9f\n')
  try {
    const r = await runMain(['--file', file, '--provider', 'trae'], home)
    assert.equal(r.exit, 2, '非法 uuid ⇒ 拒绝导入(exit 2)')
    assert.equal(r.calls.length, 0)
    assert.match(r.stdout, /未取到个人池归属文件/)
    assert.match(r.stdout, /不是合法 uuid/)
  } finally {
    rmScratch(home)
  }
})

test('⑬ 需要本机提取的来源:缺归属必须在提取/授权登录之前就拒绝,不白耗一次短信授权(2027-01-02)', async () => {
  const { home } = mkHome(undefined)
  const errLines = []
  const origErr = process.stderr.write.bind(process.stderr)
  process.stderr.write = (chunk, enc, cb) => {
    errLines.push(String(chunk))
    if (typeof enc === 'function') enc()
    else if (typeof cb === 'function') cb()
    return true
  }
  const t0 = Date.now()
  try {
    const r = await runMain(['--from', 'workbuddy', '--plugin-login', '--no-health'], home)
    assert.equal(r.exit, 2, '缺归属 ⇒ 提取前就拒绝(exit 2)')
    assert.equal(r.calls.length, 0)
    assert.ok(Date.now() - t0 < 10_000, '不得进入插件授权轮询(未发起任何交互/短信授权)')
    assert.match(errLines.join(''), /未取到个人池归属/)
  } finally {
    process.stderr.write = origErr
    rmScratch(home)
  }
})

test('⑭ ownerRejectionNotice 判据:仅 source=none 且非 --ops-pool/--prod-only 才拒', () => {
  const none = { owner: null, source: 'none', reason: 'missing', file: 'X' }
  assert.match(Cli.ownerRejectionNotice(none, {}) ?? '', /未取到个人池归属/)
  assert.equal(Cli.ownerRejectionNotice(none, { opsPool: true }), null)
  assert.equal(Cli.ownerRejectionNotice(none, { prodOnly: true }), null)
  assert.equal(Cli.ownerRejectionNotice({ owner: 'u', source: 'explicit-flag' }, {}), null)
})

test('⑦ --json 机器面透传:归属值脱敏,来源如实(explicit-flag|default-owner-file|none)', () => {
  const base = { dryRun: false, health: true, json: true }
  const fileArgs = Cli.buildImporterArgs('trae', base, {
    owner: OWNER_UUID,
    source: 'default-owner-file',
    reason: 'ok',
    file: '',
  })
  assert.deepEqual(fileArgs.slice(0, 2), ['--stdin', '--provider'])
  assert.ok(fileArgs.includes('--json'))
  assert.equal(fileArgs[fileArgs.indexOf('--owner') + 1], OWNER_UUID)
  assert.equal(fileArgs[fileArgs.indexOf('--owner-source') + 1], 'default-owner-file')
  const noneArgs = Cli.buildImporterArgs('trae', base, {
    owner: null,
    source: 'none',
    reason: 'missing',
    file: 'X',
  })
  assert.equal(noneArgs.includes('--owner'), false)
  assert.equal(noneArgs[noneArgs.indexOf('--owner-source') + 1], 'none')
})

test('⑧ 参数面:--owner 与 --ops-pool 互斥;--owner 不给值即未判定', () => {
  assert.match(
    Cli.parseArgs(['--file', 'a.json', '--owner', OWNER_UUID, '--ops-pool']).error ?? '',
    /只能二选一/,
  )
  assert.match(Cli.parseArgs(['--file', 'a.json', '--owner']).error ?? '', /需要 users\.id/)
  assert.equal(Cli.parseArgs(['--file', 'a.json', '--ops-pool']).error, null)
  assert.equal(Cli.parseArgs(['--file', 'a.json']).options.opsPool, false)
})

test('⑨ 单源不漂移:归属文件路径的读法只许 scripts/lib/pool-owner.mjs 一份(§0.6)', async () => {
  const fs = await import('node:fs')
  const cliText = fs.readFileSync(new URL('../relay-account-pool.mjs', import.meta.url), 'utf8')
  const syncText = fs.readFileSync(
    new URL('../../apps/api/scripts/relay-pool-snapshot-sync.ts', import.meta.url),
    'utf8',
  )
  // 入池方向必须从单源取默认归属,而不是自己再拼一次 .wb-switch/pool-owner
  assert.match(cliText, /from '\.\/lib\/pool-owner\.mjs'/)
  assert.doesNotMatch(cliText, /'\.wb-switch'/, 'CLI 不得自带第二份归属路径拼法')
  // 读取方向(号池 → 本机快照)必须委托同一枚单源
  assert.match(syncText, /pool-owner\.mjs/, '读侧必须委托单源,不得留在原地再写一份')
  assert.doesNotMatch(syncText, /join\(home, '\.wb-switch', 'pool-owner'\)/)
  // 词汇表也只有一份
  assert.deepEqual([...PoolOwner.OWNER_SOURCES].sort(), [
    'default-owner-file',
    'explicit-flag',
    'none',
  ])
})

test('⑩ 默认归属取到时必须回显来源;取不到时不得冒充个人池', () => {
  const got = Cli.ownerNoticeLine({
    owner: OWNER_UUID,
    source: 'default-owner-file',
    reason: 'ok',
    file: 'X',
  })
  assert.match(got, /归属=个人池 30763d9f\*\*\*/)
  assert.match(got, /默认:取自 pool-owner/)
  assert.ok(!got.includes(OWNER_UUID), '回显必须脱敏,不得整串 users.id 外显')
  const missed = Cli.ownerNoticeLine({
    owner: null,
    source: 'none',
    reason: 'unreadable',
    file: 'C:\\somewhere\\.wb-switch\\pool-owner',
  })
  assert.match(missed, /文件读不出来/)
  assert.ok(!missed.includes('归属=个人池'), '取不到 ⇒ 不得把结论说成个人池')
})

/**
 * 推送腿归属翻译(2026-11-12 根因锁):本机 users.id 与生产 users.id 各自库生成,
 * 原样透传 = 生产悬空行(codearts 亲踩)。这里必须证明"送给生产 --owner 的是生产 id"。
 */
const LOCAL_ADMIN = 'd83b566e-00e3-46c8-8057-4ff285e825a5'
const PROD_ADMIN = OWNER_UUID
const ADMIN_EMAIL = '502319984@qq.com'

/** 跑一次带推送的 main:导入/推送/归属对照全部注入替身,绝不真连库、真起 SSH。 */
async function runMainPush(argv, home, { localMap, prodMap } = {}) {
  const calls = []
  const pushes = []
  const out = []
  const err = []
  const counts = { localMapCalls: 0, prodMapCalls: 0 }
  const origOut = process.stdout.write.bind(process.stdout)
  const origErr = process.stderr.write.bind(process.stderr)
  const sink = (lines) => (chunk, enc, cb) => {
    lines.push(String(chunk))
    if (typeof enc === 'function') enc()
    else if (typeof cb === 'function') cb()
    return true
  }
  process.stdout.write = sink(out)
  process.stderr.write = sink(err)
  let exit = -1
  try {
    exit = await Cli.main(argv, {
      runImporter: async (payloadText, providerCode, options, decision) => {
        calls.push({ payloadText, providerCode, options, decision })
        return { code: 0, error: null }
      },
      pushProd: async (payloadText, providerCode, options) => {
        pushes.push({ payloadText, providerCode, options })
        return { code: 0, error: null }
      },
      resolveDefaultOwner: ownerResolverFor(home),
      resolveLocalOwnerIdMap: async () => {
        counts.localMapCalls++
        return { map: localMap ?? null, error: localMap ? null : 'stub 无表' }
      },
      resolveProdOwnerEmailMap: async () => {
        counts.prodMapCalls++
        return { map: prodMap ?? null, error: prodMap ? null : 'stub 无表' }
      },
    })
  } finally {
    process.stdout.write = origOut
    process.stderr.write = origErr
  }
  return { exit, calls, pushes, counts, stdout: out.join(''), stderr: err.join('') }
}

test('⑪ 归属翻译纯函数:按 email 把本机 id 翻成对端 id;每一环缺失具名', () => {
  const idToEmail = { [LOCAL_ADMIN]: ' 502319984@QQ.com ' }
  const targetEmailToId = { [ADMIN_EMAIL]: PROD_ADMIN }
  assert.deepEqual(
    PoolOwner.translatePoolOwnerToTargetId({ ownerId: LOCAL_ADMIN, idToEmail, targetEmailToId }),
    { owner: PROD_ADMIN, email: ADMIN_EMAIL, reason: 'ok' },
    'email 大小写/空白必须归一后再查对端',
  )
  const reasonOf = (input) => PoolOwner.translatePoolOwnerToTargetId(input).reason
  assert.equal(reasonOf({ ownerId: '', idToEmail, targetEmailToId }), 'missing-owner')
  assert.equal(
    reasonOf({ ownerId: 'ffffffff-0000-0000-0000-000000000000', idToEmail, targetEmailToId }),
    'no-email',
  )
  assert.equal(reasonOf({ ownerId: LOCAL_ADMIN, idToEmail, targetEmailToId: {} }), 'no-target')
})

test('⑫ 推送腿:本机 id 必须翻成生产 id 再交给生产 --owner(不再透传)', async () => {
  const { home, file } = mkHome(`${LOCAL_ADMIN}\n`)
  try {
    const r = await runMainPush(['--file', file, '--provider', 'trae', '--no-health'], home, {
      localMap: { [LOCAL_ADMIN]: ADMIN_EMAIL },
      prodMap: { [ADMIN_EMAIL]: PROD_ADMIN },
    })
    assert.equal(r.exit, 0)
    assert.equal(r.calls.length, 1, '本机仍须落库')
    assert.equal(r.calls[0].decision.owner, LOCAL_ADMIN, '本机落库用本机 users.id')
    assert.equal(r.pushes.length, 1, '本机成功后才推生产')
    assert.equal(r.pushes[0].options.prodOwner, PROD_ADMIN, '生产 --owner 必须是生产 users.id')
    assert.notEqual(r.pushes[0].options.prodOwner, LOCAL_ADMIN, '透传本机 id 就是悬空行根因')
    assert.match(r.stderr, /生产归属已按 email 翻译/)
  } finally {
    rmScratch(home)
  }
})

test('⑬ 翻译不出 ⇒ fail-closed:不推生产、exit 1、点名跳过(绝不造悬空行)', async () => {
  const { home, file } = mkHome(`${LOCAL_ADMIN}\n`)
  try {
    const r = await runMainPush(['--file', file, '--provider', 'trae', '--no-health'], home, {
      localMap: { [LOCAL_ADMIN]: ADMIN_EMAIL },
      prodMap: {},
    })
    assert.equal(r.exit, 1, '生产腿失败必须以非 0 收口,不得静默当成功')
    assert.equal(r.calls.length, 1, '本机入池不受影响')
    assert.equal(r.pushes.length, 0, '翻译不出时禁止推送(透传即造悬空行)')
    assert.match(r.stderr, /生产推送跳过:owner 无法翻译/)
    assert.match(r.stderr, /目标 users 表里没有该 email 对应的用户/)
  } finally {
    rmScratch(home)
  }
})

test('⑭ 显式 --prod-owner 优先:不取任何对照表,原样作为生产归属', async () => {
  const { home, file } = mkHome(`${LOCAL_ADMIN}\n`)
  try {
    const r = await runMainPush(
      ['--file', file, '--provider', 'trae', '--no-health', '--prod-owner', PROD_ADMIN],
      home,
      {},
    )
    assert.equal(r.exit, 0)
    assert.equal(r.pushes[0].options.prodOwner, PROD_ADMIN)
    assert.deepEqual(r.counts, { localMapCalls: 0, prodMapCalls: 0 }, '显式归属不该再查表/连 SSH')
  } finally {
    rmScratch(home)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
