// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远端配置归一(`git-guardian` 的 origin 自愈)镜像测试。
 *
 * 立因(2026-12-12 实测):机器断线后,`.git/config` 被备份仓库那份覆盖 ——
 * `core.bare=true` + `remote.origin.url=C:/IHUI-AI/.git`(指向 gitdir 自己)+ `mirror=true`
 * + `fetch=+refs/*:refs/*`。`healWorktreeBare` 只归一 `core.bare`,于是症状从
 * 「git 命令全失败」退化成「能读不能推」:HEAD/log 正常、push/fetch 全错乱,
 * 而守护账面一片绿。这一层把 origin 也钉住。
 *
 * 钉住四件事:
 *  ① 判据:自指/镜档/全量 refspec 三种现场读数各自命中,动作表精确;
 *  ② 反向:正常远端与**无远端**一律不动(无远端是合法形态,乱塞 URL = 篡改);
 *  ③ 端到端:故障 config 被归一为标准形,且第二次跑零写盘(幂等);
 *  ④ 装车:healWorktreeBare 与两条恢复分支都真调了执行器。
 * 全程只在临时仓库上跑,绝不碰活 gitdir。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { __test__ as G } from '../git-guardian.mjs'

const GIT = 'C:/Program Files/Git/cmd/git.exe'
const CANONICAL_URL = 'ssh://git@ssh.github.com:443/IHUI-INF-AI/IHUI-AI.git'
const CANONICAL_FETCH = '+refs/heads/*:refs/remotes/origin/*'

function gitAt(args, cwd) {
  return execFileSync(GIT, ['-c', 'safe.directory=*', ...(cwd ? ['-C', cwd] : []), ...args], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

/** 与活仓库同构:工作树 + 外置 gitdir(指针文件) */
function fixture() {
  const dir = mkScratch('guard-remote-')
  const work = join(dir, 'work')
  const gitdir = join(dir, 'gitdir')
  const backup = join(dir, 'backup')
  mkdirSync(work, { recursive: true })
  mkdirSync(backup, { recursive: true })
  gitAt(['init', '-q', '-b', 'main', '--separate-git-dir', gitdir, work])
  gitAt(['config', 'user.email', 't@t'], work)
  gitAt(['config', 'user.name', 't'], work)
  writeFileSync(join(work, 'a.txt'), 'a\n', 'utf8')
  gitAt(['add', '-A'], work)
  gitAt(['commit', '-qm', 'init'], work)
  cpSync(gitdir, backup, { recursive: true })
  return { dir, work, gitdir, backup }
}

function configGet(gitdir, key) {
  try {
    return gitAt(['--git-dir', gitdir, 'config', '--get', key])
  } catch {
    return null
  }
}

test('① 判据:自指/镜档/全量 refspec 各自命中,动作表精确', () => {
  const gitdir = 'C:\\IHUI-AI\\.git'
  // 故障现场(2026-12-12 实拍那份 config 的逐项读数)
  const bad = G.remoteConfigPlan({
    originUrl: 'C:/IHUI-AI/.git',
    originFetch: '+refs/*:refs/*',
    originMirror: 'true',
    gitdir,
  })
  assert.equal(bad.healthy, false, '故障现场必须判不健康')
  assert.equal(bad.selfRef, true, 'origin 指向 gitdir 自己 ⇒ 自指')
  assert.equal(bad.mirror, true)
  assert.deepEqual(bad.actions, ['origin-url', 'origin-fetch', 'origin-unmirror'])

  // 只自指:只改 url
  assert.deepEqual(
    G.remoteConfigPlan({ originUrl: 'C:/IHUI-AI/.git', gitdir }).actions,
    ['origin-url'],
    '自指但无镜档 ⇒ 只归一 url(不要顺手改 refspec)',
  )
  // 只 mirror:三件一起归
  assert.deepEqual(
    G.remoteConfigPlan({ originUrl: 'https://example.com/x.git', originMirror: 'true', gitdir })
      .actions,
    ['origin-url', 'origin-fetch', 'origin-unmirror'],
    '镜档必须三件齐归,只改一件仍推不出去',
  )
  // 只全量 refspec(无 mirror 标记):改 refspec
  assert.deepEqual(
    G.remoteConfigPlan({
      originUrl: 'https://example.com/x.git',
      originFetch: '+refs/*:refs/*',
      gitdir,
    }).actions,
    ['origin-fetch'],
  )
})

test('② 反向:正常远端与无远端一律不动', () => {
  const gitdir = 'C:\\IHUI-AI\\.git'
  const ok = G.remoteConfigPlan({
    originUrl: CANONICAL_URL,
    originFetch: CANONICAL_FETCH,
    gitdir,
  })
  assert.equal(ok.healthy, true)
  assert.deepEqual(ok.actions, [])

  // 非本仓标准地址也照样不动 —— 判据只认"自指/镜档"两型故障,不认地址白名单
  assert.equal(
    G.remoteConfigPlan({
      originUrl: 'https://example.com/foo/bar.git',
      originFetch: CANONICAL_FETCH,
      gitdir,
    }).healthy,
    true,
    '别人的正常远端不得被改写',
  )

  // 无远端:合法形态,绝不乱塞 URL
  const none = G.remoteConfigPlan({ gitdir })
  assert.equal(none.healthy, true)
  assert.deepEqual(none.actions, [], '无 origin 时不得补地址')
})

test('③ 端到端:故障 config 归一为标准形,第二次跑零写盘', () => {
  const f = fixture()
  try {
    const selfUrl = f.gitdir.replace(/\\/g, '/')
    gitAt(['--git-dir', f.gitdir, 'config', 'remote.origin.url', selfUrl])
    gitAt(['--git-dir', f.gitdir, 'config', 'remote.origin.fetch', '+refs/*:refs/*'])
    gitAt(['--git-dir', f.gitdir, 'config', 'remote.origin.mirror', 'true'])
    assert.equal(configGet(f.gitdir, 'remote.origin.url'), selfUrl, '夹具自证:动手前确实是自指')

    assert.equal(G.healRemoteConfig({ gitdir: f.gitdir }), true, '执行器必须报成功')
    assert.equal(configGet(f.gitdir, 'remote.origin.url'), CANONICAL_URL, 'url 必须归一为权威源')
    assert.equal(
      configGet(f.gitdir, 'remote.origin.fetch'),
      CANONICAL_FETCH,
      'refspec 必须归一为标准形',
    )
    assert.equal(configGet(f.gitdir, 'remote.origin.mirror'), null, 'mirror 键必须被摘掉')
    // 归一后 git 自己认得这个远端(不是只写了文本)
    assert.equal(gitAt(['--git-dir', f.gitdir, 'remote', 'get-url', 'origin']), CANONICAL_URL)

    const before = readFileSync(join(f.gitdir, 'config'), 'utf8')
    assert.equal(G.healRemoteConfig({ gitdir: f.gitdir }), true)
    assert.equal(readFileSync(join(f.gitdir, 'config'), 'utf8'), before, '健康时不得写盘(幂等)')
  } finally {
    rmScratch(f.dir)
  }
})

test('④ 装车:healWorktreeBare 与两条恢复分支都真调执行器', () => {
  const src = readFileSync(join(import.meta.dirname, '..', 'git-guardian.mjs'), 'utf8')
  const at = src.indexOf('function healWorktreeBare(')
  assert.ok(at >= 0, '门体里必须真有 healWorktreeBare()')
  const body = src.slice(at, src.indexOf('\nfunction ', at + 1))
  assert.match(
    body,
    /healRemoteConfig\(\{ gitdir \}\)/,
    'healWorktreeBare 体内必须真调(两处:早退与修复支)',
  )
  assert.equal(
    (src.match(/if \(ok\) healRemoteConfig\(\)/g) || []).length,
    2,
    '两条恢复分支各须补一次 —— 只补一条,另一条恢复路径仍会留下自指 origin',
  )
  assert.match(src, /else healRemoteConfig\(\)/, '主链 bare 正常时也要巡检 origin')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
