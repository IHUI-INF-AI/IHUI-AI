// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 落账腿的**端到端**装载证明(2026-11-05 立)。
//
// 为什么必须有这一格:台账里 `artifact-committed` 至今为 0 —— 9 次派发全部死在
// `artifact-manifest-missing`(会话压根没写清单)。于是"清单之后那一腿(真提交进 HEAD +
// 落地五问自证 + 正证留痕)"在真实运行里从来没有被走过一次,而既有镜像测试喂的都是
// 假 commitFn ⇒ 那条腿只有编排层的绿,没有装车的绿。§0.9:造好没装车 = 没有。
//
// 被测对象必须是**被判的那一份**:整棵 scripts/ 由 `git archive HEAD scripts` 导出 ——
// 多会话共树时盘上那份是别席从旧基线长出来的改写(今天实测缺 7/7 条判据锚点),
// 拿它跑出来的"腿能落地"是给不相干的代码背书。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const KEY = 'e2e-ticket-1'
const TICKET = '- [ ] T-9991 端到端落账腿夹具票(不派单,只验腿)'

const git = (cwd, args) =>
  spawnSync('git', args, {
    cwd,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })

/** 临时 git 仓 + 从 HEAD 面导出的整棵 scripts/(被测的就是被判的那一份)。 */
function makeRepo(dir) {
  const tar = join(dir, 'scripts-head.tar')
  const arc = git(ROOT, ['archive', '--format=tar', '-o', tar, 'HEAD', 'scripts'])
  assert.equal(
    arc.status,
    0,
    'git archive HEAD scripts 失败:' + String(arc.stderr ?? arc.error ?? '').slice(0, 200),
  )
  // Git Bash 的 GNU tar 会把 "C:" 当成远程主机语法 ⇒ 必须 --force-local + 正斜杠路径
  const fsPath = (p) => String(p).replace(/\\/g, '/')
  const untar = spawnSync('tar', ['--force-local', '-xf', fsPath(tar), '-C', fsPath(dir)], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  })
  assert.equal(untar.status, 0, '解包失败:' + String(untar.stderr ?? '').slice(0, 200))
  rmSync(tar, { force: true })
  git(dir, ['init', '-q'])
  git(dir, ['config', 'user.email', 'fixture@example.invalid'])
  git(dir, ['config', 'user.name', 'fixture'])
  writeFileSync(join(dir, 'a.txt'), 'v1\n')
  git(dir, ['add', '-A'])
  git(dir, ['commit', '-q', '-m', 'fixture 基线'])
}

const loadScheduler = (dir) => import(pathToFileURL(join(dir, 'scripts', 'auto-evolve.mjs')).href)

test('E2E① 清单 + 真提交通道 ⇒ 产物字节进 HEAD、票键进提交信息', async () => {
  const dir = mkScratch('ae-land-')
  try {
    makeRepo(dir)
    const before = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    writeFileSync(join(dir, 'a.txt'), 'v2\n')
    const mfDir = join(dir, '.ihui-agent', 'state', 'ticket-artifacts')
    mkdirSync(mfDir, { recursive: true })
    const manifestPath = join(mfDir, KEY + '.json')
    writeFileSync(manifestPath, JSON.stringify({ ticketKey: KEY, files: ['a.txt'] }), 'utf8')

    const ae = await loadScheduler(dir)
    const r = ae.landTicketArtifacts({
      ticketKey: KEY,
      ticketText: TICKET,
      manifestText: readFileSync(manifestPath, 'utf8'),
      statusFn: (f) => String(git(dir, ['status', '--porcelain', '--', f]).stdout),
      commitFn: (args) => ae.runLandCommit(args),
      dryRun: false,
    })
    assert.equal(
      r.action,
      'artifact-committed',
      '落账腿没能产出提交 ⇒ action=' +
        r.action +
        ' why=' +
        r.why +
        ' 细节=' +
        String(r.detail ?? '').slice(0, 600),
    )
    const after = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    assert.notEqual(after, before, 'HEAD 必须真前进(不是只写盘)')
    assert.equal(
      String(git(dir, ['show', after + ':a.txt']).stdout),
      'v2\n',
      '产物字节必须真在树里',
    )
    const body = String(git(dir, ['log', '-1', '--format=%B', after]).stdout)
    assert.match(body, /T-9991|端到端落账腿/, '提交信息要能归因到票:' + body.slice(0, 200))
  } finally {
    rmScratch(dir, { bestEffort: true })
  }
})

test('E2E② 成对反向:清单写了但盘上没有真改动 ⇒ 不落任何提交(不许空提交冒充产出)', async () => {
  const dir = mkScratch('ae-land-')
  try {
    makeRepo(dir)
    const before = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    const mfDir = join(dir, '.ihui-agent', 'state', 'ticket-artifacts')
    mkdirSync(mfDir, { recursive: true })
    const manifestPath = join(mfDir, KEY + '.json')
    writeFileSync(manifestPath, JSON.stringify({ ticketKey: KEY, files: ['a.txt'] }), 'utf8')
    const ae = await loadScheduler(dir)
    const r = ae.landTicketArtifacts({
      ticketKey: KEY,
      ticketText: TICKET,
      manifestText: readFileSync(manifestPath, 'utf8'),
      statusFn: () => '',
      commitFn: (args) => ae.runLandCommit(args),
      dryRun: false,
    })
    assert.notEqual(r.action, 'artifact-committed', '无改动却报落地 = 假产出')
    assert.equal(String(git(dir, ['rev-parse', 'HEAD']).stdout).trim(), before, '不许产生空提交')
  } finally {
    rmScratch(dir, { bestEffort: true })
  }
})

test('E2E④ 新增(未跟踪)文件形态必须真能落地 —— 本轮派发票面的真实形状', async () => {
  // 立因:E2E① 覆盖的是"已跟踪文件被改"(a.txt v1→v2),而 2026-11-05 登记的考勤票
  // 出路一律是**新增一枚 tests 文件**。收集腿那侧 `git status --porcelain` 对未跟踪件出
  // `?? path`(非空 ⇒ 判 dirty,已实读 selectDirtyPaths 的判据);落地腿那侧此前**无任何锁**
  // 证明私有索引通道收得下从未进过树的路径。缺这一枚 ⇒ 会话就算真写了新文件,A13 仍会是 0,
  // 而账面读起来像"会话不肯写"(今晚我已经在这格上误判过一次方向)。
  const dir = mkScratch('ae-land-')
  try {
    makeRepo(dir)
    const before = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    mkdirSync(join(dir, 'tests'), { recursive: true })
    const NEW = 'tests/edu-attendance-export-zero-behavior.test.ts'
    const BODY = 'export const fixture = 1\n'
    writeFileSync(join(dir, ...NEW.split('/')), BODY)
    const st = String(git(dir, ['status', '--porcelain', '--', NEW]).stdout)
    assert.match(
      st,
      /^\?\?/,
      `前置未成立:新文件在 git status 里不是 ?? 形态 ⇒ ${JSON.stringify(st)}`,
    )
    const ae = await loadScheduler(dir)
    const r = ae.landTicketArtifacts({
      ticketKey: KEY,
      ticketText: TICKET,
      manifestText: JSON.stringify({ ticketKey: KEY, files: [NEW] }),
      statusFn: (f) => String(git(dir, ['status', '--porcelain', '--', f]).stdout),
      commitFn: (args) => ae.runLandCommit(args),
      dryRun: false,
    })
    assert.equal(
      r.action,
      'artifact-committed',
      '新增件落不了地 ⇒ action=' +
        r.action +
        ' why=' +
        r.why +
        ' 细节=' +
        String(r.detail ?? '').slice(0, 600),
    )
    const after = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    assert.notEqual(after, before, 'HEAD 必须真前进')
    assert.equal(
      String(git(dir, ['show', `${after}:${NEW}`]).stdout),
      BODY,
      '新文件字节必须真在树里',
    )
    assert.ok(
      String(git(dir, ['ls-tree', '-r', '--name-only', after]).stdout)
        .split(/\r?\n/)
        .includes('a.txt'),
      '基线里已有的文件不得因为这笔提交被带丢',
    )
  } finally {
    rmScratch(dir, { bestEffort: true })
  }
})

test('E2E③ 成对反向:清单混进逃逸路径/活文档 ⇒ 整批不提交(不做部分提交)', async () => {
  const dir = mkScratch('ae-land-')
  try {
    makeRepo(dir)
    writeFileSync(join(dir, 'a.txt'), 'v2\n')
    const ae = await loadScheduler(dir)
    const r = ae.landTicketArtifacts({
      ticketKey: KEY,
      ticketText: TICKET,
      manifestText: JSON.stringify({
        ticketKey: KEY,
        files: ['a.txt', '../outside.txt', 'PROJECT_PLAN.md'],
      }),
      statusFn: (f) => String(git(dir, ['status', '--porcelain', '--', f]).stdout),
      commitFn: (args) => ae.runLandCommit(args),
      dryRun: false,
    })
    assert.equal(
      r.action,
      'artifact-manifest-invalid',
      '路径不安全必须整批拒:' + r.action + '/' + r.why,
    )
    const st = String(git(dir, ['status', '--porcelain']).stdout)
    assert.match(st, /a\.txt/, '被拒批次不得顺手把 a.txt 也提交掉')
  } finally {
    rmScratch(dir, { bestEffort: true })
  }
})

test('E2E⑥ 声明面部分无差异 ⇒ 重取仍脏的子集再落一次,不许整批判失败(2026-12-06 立)', async () => {
  // 立因:共享工作树里,检查与落地之间别席可能把其中一枚改回基线 ⇒ 落地器按"部分无差异"
  // 整批拒绝(rc=1)。那不是票的失败,也不是差错:重取一次改动面、用真还脏的几枚再落即可。
  // 存量证据:近 7 天 artifact-commit-failed 11 笔,其中有整批只因一枚无差异被拒。
  const dir = mkScratch('ae-land-')
  try {
    makeRepo(dir)
    // 基线里再放一枚 b.txt
    writeFileSync(join(dir, 'b.txt'), 'same\n')
    git(dir, ['add', 'b.txt'])
    git(dir, ['commit', '-q', '-m', 'fixture b'])
    const before = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    // 只有 a.txt 真改
    writeFileSync(join(dir, 'a.txt'), 'v3\n')
    const ae = await loadScheduler(dir)
    let scanRound = 0
    let commitCalls = 0
    const r = ae.landTicketArtifacts({
      ticketKey: KEY,
      ticketText: TICKET,
      manifestText: JSON.stringify({ ticketKey: KEY, files: ['a.txt', 'b.txt'] }),
      statusFn: (f) => {
        if (f === 'a.txt') return ' M a.txt\n'
        // 首轮 b.txt 报脏(竞态),重取时已与基线相同
        return scanRound === 0 ? ' M b.txt\n' : ''
      },
      commitFn: (args) => {
        commitCalls++
        if (commitCalls === 1) {
          scanRound = 1
          return { ok: false, status: 1, stderr: '声明路径部分无差异 ⇒ 整批不落' }
        }
        return ae.runLandCommit(args)
      },
      dryRun: false,
    })
    assert.equal(
      r.action,
      'artifact-committed',
      '部分无差异必须能靠重取子集落地,实得:' + r.action + '/' + r.why,
    )
    assert.deepEqual(r.files, ['a.txt'], '重落只能带真还脏的那几枚')
    const after = String(git(dir, ['rev-parse', 'HEAD']).stdout).trim()
    assert.notEqual(after, before, 'HEAD 必须真前进')
    assert.equal(String(git(dir, ['show', `${after}:a.txt`]).stdout), 'v3\n', '真改动必须进树')
  } finally {
    rmScratch(dir, { bestEffort: true })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
