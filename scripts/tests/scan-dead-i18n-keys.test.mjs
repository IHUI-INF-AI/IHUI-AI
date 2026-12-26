// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * @file scan-dead-i18n-keys.mjs CLI 入口测试
 * @description 端到端覆盖 scripts/scan-dead-i18n-keys.mjs 的 CLI 行为:
 *   --target 切换 / --help / --dry-run / --exit / --out / 退出码 / 输出路径模式。
 *
 *   本脚本与 4 端独立脚本(scan-extension/miniapp-taro/mobile-rn-dead-i18n-keys.mjs)
 *   的区别:本脚本是 web 兼容入口,通过 --target 切换 4 端配置,默认 target=web。
 *   _i18n-scan-helpers.mjs 的 main() 端到端逻辑已由 scan-{web,extension,miniapp-taro,mobile-rn}-dead-i18n-keys.test.mjs
 *   覆盖,本测试聚焦 CLI 入口特有行为(arg 解析 / target 路由 / 输出路径模式 / --help)。
 *
 *   测试方式:用 child_process.spawnSync 把脚本作为子进程跑,cwd=tmpDir,
 *   在 tmpDir 内创建 fixture(packages/i18n/messages/<target>/ + apps/<end>/src/),
 *   不依赖项目真实 i18n 文件,符合 AGENTS.md §23(目录用 tests/)。
 *   路径推导用 import.meta.url(任务约束)。
 *
 *   覆盖场景:
 *   ① --help → exit 0,stdout 含帮助文本
 *   ② 默认(无参)target=web → exit 0(所有 key 引用)
 *   ③ --target web 显式 → 与默认等价
 *   ④ --target miniapp-taro → 使用 miniapp-taro 配置扫描
 *   ⑤ --target mobile-rn → 使用 mobile-rn 配置扫描
 *   ⑥ --target extension → 使用 extension 配置扫描(3 个 scanTargets)
 *   ⑦ --target unknown → exit 1,stderr 含错误
 *   ⑧ --dry-run → 不写报告文件
 *   ⑨ --exit 1 + 有死 key → exit 1
 *   ⑩ 无 --exit(默认)+ 有死 key → exit 0
 *   ⑪ --out <path> → 报告写入自定义路径
 *   ⑫ web 默认输出路径模式 i18n-dead-keys-{date}.md(无 target 后缀)
 *   ⑬ 非 web 输出路径模式 i18n-dead-keys-{date}-{target}.md
 *   ⑭ web target 扫描多目录(web/src + web/app + miniapp-taro/src + cli/src + mobile-rn/src)
 *   ⑮ --target extension 路由到 extension messages(非 web messages)
 *
 *   用 Node.js 内置 test runner,无第三方依赖。
 */
import { test, describe, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { builtinModules } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
// §22c:判据实现只此一份,测试直接 import,不复制
import {
  contractEntriesFor,
  verifyContractEntries,
  unknownContractTargets,
  loadContractFile,
  isScannableRel,
} from '../_i18n-scan-helpers.mjs'
import { resolveGitBin } from '../lib/gitdir.mjs'
// 端面的单一出处与壳引用判据:测试从它们派生期望,不手抄清单、不复制正则(§0.6 / §22c)
import { TARGETS } from '../lib/i18n-scan-targets.mjs'
import { RN_SCREENS_DIR, shellRefsOf, shellTargetRel } from '../lib/rn-shell-refs.mjs'
import { carriedKeysFromRepo } from '../lib/rn-carried-keys.mjs'
// §26:临时夹具唯一出口(禁止 os.tmpdir() —— 活进程 TEMP 可能仍钉在 C 盘)
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'

const ORIGINAL_CWD = process.cwd()

// 路径推导用 import.meta.url(任务约束)
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const SCRIPT_PATH = path.resolve(__dirname, '../scan-dead-i18n-keys.mjs')
// 端配置(消息包目录 + 代码取材面)的唯一出处,2026-10-05 从上面那个 CLI 脚本抽成 lib。
const TARGETS_PATH = path.resolve(__dirname, '../lib/i18n-scan-targets.mjs')
const HELPERS_PATH = path.resolve(__dirname, '../_i18n-scan-helpers.mjs')
const HOOK_PATH = path.resolve(__dirname, '../lib/pre-commit-hook.js')
const REPO_ROOT = path.resolve(__dirname, '../..')

/** 枚举真仓工作树里的 `.tsx/.ts`(只为派生期望面;判据与取值仍由源脚本提供)。 */
function walkRepoFiles(dir, out = []) {
  let entries
  try {
    entries = fs.readdirSync(path.join(REPO_ROOT, dir), { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (['node_modules', '__tests__', 'tests', 'dist', '.next', '.swc'].includes(entry.name))
      continue
    const rel = `${dir}/${entry.name}`
    if (entry.isDirectory()) walkRepoFiles(rel, out)
    else if (/\.(tsx|ts)$/.test(entry.name)) out.push(rel)
  }
  return out
}

let tmpDir

before(() => {
  tmpDir = mkScratch('i18n-cli-scan-')
})

after(() => {
  process.chdir(ORIGINAL_CWD)
  try {
    rmScratch(tmpDir)
  } catch {
    /* 清理失败不影响结果 */
  }
})

// 每个测试前清空临时目录内容(保留目录本身),保证隔离
beforeEach(() => {
  for (const entry of fs.readdirSync(tmpDir, { withFileTypes: true })) {
    fs.rmSync(path.join(tmpDir, entry.name), { recursive: true, force: true })
  }
})

/**
 * 运行 scan-dead-i18n-keys.mjs CLI(子进程,cwd=tmpDir)。
 * 2026-09-28:统一入口的默认根改由脚本自身位置推导(不再 process.cwd()),
 * 故夹具必须经显式 `--root <tmpDir>` 进入 —— 这也是守门 70 的 `--root` 测试通道同形。
 * @param {string[]} args - CLI 参数
 * @param {{env?: Record<string,string>}} [opts] - 附加环境变量(私有索引注入用)
 * @returns {{ status: number|null, stdout: string, stderr: string }}
 */
function runCli(args = [], opts = {}) {
  const result = spawnSync(process.execPath, [SCRIPT_PATH, '--root', tmpDir, ...args], {
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: tmpDir,
    encoding: 'utf8',
    timeout: 60000,
    windowsHide: true,
    ...(opts.env ? { env: { ...process.env, ...opts.env } } : {}),
  })
  return {
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  }
}

/**
 * 在 tmpDir 创建 fixture(对应 scan-dead-i18n-keys.mjs TARGETS 配置)
 * @param {Object} opts
 * @param {string} opts.target - 'web' | 'miniapp-taro' | 'mobile-rn' | 'extension'
 * @param {Object} opts.zhCN - zh-CN.json 内容
 * @param {Object} [opts.otherLocales] - { en: {...}, ja: {...}, ... }
 * @param {Object<string, string>} [opts.codeFiles] - { 'apps/web/src/page.tsx': '...' }
 */
function setupFixture({ target, zhCN, otherLocales = {}, codeFiles = {} }) {
  const localeDir = path.join(tmpDir, 'packages/i18n/messages', target)
  fs.mkdirSync(localeDir, { recursive: true })
  fs.writeFileSync(path.join(localeDir, 'zh-CN.json'), JSON.stringify(zhCN, null, 2), 'utf8')
  for (const [lang, content] of Object.entries(otherLocales)) {
    fs.writeFileSync(path.join(localeDir, `${lang}.json`), JSON.stringify(content, null, 2), 'utf8')
  }
  for (const [filePath, content] of Object.entries(codeFiles)) {
    const full = path.join(tmpDir, filePath)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content, 'utf8')
  }
  // 2026-10-16:缺省全量档判 HEAD blob,所以夹具必须自带提交面(纯目录树喂不了被审面 ⇒ exit 2 未判定)
  commitTmpDir()
}

/**
 * 在 mkScratch 夹具仓里跑 git —— 本文件所有"造提交面"的动作共用这一份(§0.6 单一真相源:
 * 两处各写一份 spawn 参数,漂移的那一处会把夹具静默留在"磁盘有、面上没有"的形态)。
 * 不吃的子进程必须显式给 stdio,否则本机报 spawnSync EBUSY(§12g 2026-10-03 实测)。
 */
const GIT_IN_TESTS = process.env.IHUI_GIT_BIN || resolveGitBin() || 'git'

function gitInScratch(args, env = {}) {
  return spawnSync(GIT_IN_TESTS, ['-c', 'safe.directory=*', '-C', tmpDir, ...args], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', ...env },
  })
}

/**
 * 把 tmpDir 变成真 git 仓并提交当前内容 —— 缺省全量档判 HEAD blob,夹具必须自带提交面。
 * tmpDir 由 mkScratch 落在仓库外,beforeEach 会连 .git 一起清空,不会留嵌套仓(§15c)。
 */
function commitTmpDir(message = 'fixture') {
  const init = gitInScratch(['init', '-q'])
  assert.equal(init.status, 0, `git init 失败:${init.stderr}`)
  assert.equal(gitInScratch(['add', '-A']).status, 0, 'git add 失败')
  const commit = gitInScratch([
    '-c',
    'user.name=fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-q',
    '-m',
    message,
  ])
  assert.equal(commit.status, 0, `git commit 失败:${commit.stderr}${commit.stdout}`)
}

describe('scan-dead-i18n-keys.mjs CLI 入口测试', () => {
  test('场景 1:--help → exit 0,stdout 含帮助文本', () => {
    const { status, stdout } = runCli(['--help'])
    assert.equal(status, 0, '--help 应 exit 0')
    assert.match(stdout, /scan-dead-i18n-keys/, '帮助文本应含脚本名')
    assert.match(stdout, /--target/, '帮助文本应含 --target 选项')
    assert.match(stdout, /用法/, '帮助文本应含"用法"段')
  })

  test('场景 2:默认(无 --target)target=web → exit 0(所有 key 引用)', () => {
    setupFixture({
      target: 'web',
      zhCN: { about: { title: '关于' } },
      codeFiles: {
        'apps/web/src/page.tsx': "t('about.title')",
      },
    })
    const { status } = runCli(['--dry-run', '--exit', '1'])
    assert.equal(status, 0, '默认 target=web,所有 key 引用,--exit 1 应仍 exit 0')
  })

  test('场景 3:--target web 显式 → 与默认等价', () => {
    setupFixture({
      target: 'web',
      zhCN: { home: { cta: '点击' } },
      codeFiles: {
        'apps/web/src/page.tsx': "t('home.cta')",
      },
    })
    const { status } = runCli(['--target', 'web', '--dry-run', '--exit', '1'])
    assert.equal(status, 0, '显式 --target web 与默认等价,所有 key 引用 → exit 0')
  })

  test('场景 4:--target miniapp-taro → 使用 miniapp-taro 配置扫描', () => {
    setupFixture({
      target: 'miniapp-taro',
      zhCN: { about: { title: '关于' } },
      codeFiles: {
        'apps/miniapp-taro/src/page.tsx': "t('about.title')",
      },
    })
    const { status } = runCli(['--target', 'miniapp-taro', '--dry-run', '--exit', '1'])
    assert.equal(
      status,
      0,
      'miniapp-taro target 应扫描 apps/miniapp-taro/src,所有 key 引用 → exit 0',
    )
  })

  test('场景 5:--target mobile-rn → 使用 mobile-rn 配置扫描', () => {
    setupFixture({
      target: 'mobile-rn',
      zhCN: { about: { title: '关于' } },
      codeFiles: {
        'apps/mobile-rn/src/page.tsx': "t('about.title')",
      },
    })
    const { status } = runCli(['--target', 'mobile-rn', '--dry-run', '--exit', '1'])
    assert.equal(status, 0, 'mobile-rn target 应扫描 apps/mobile-rn/src,所有 key 引用 → exit 0')
  })

  test('场景 6:--target extension → 使用 extension 配置扫描(3 个 scanTargets)', () => {
    setupFixture({
      target: 'extension',
      zhCN: {
        entry: { key: '入口' },
        src: { key: '源码' },
        lib: { key: '库' },
      },
      codeFiles: {
        'apps/extension/entrypoints/background.ts': "t('entry.key')",
        'apps/extension/src/popup.tsx': "t('src.key')",
        'apps/extension/lib/util.ts': "t('lib.key')",
      },
    })
    const { status } = runCli(['--target', 'extension', '--dry-run', '--exit', '1'])
    assert.equal(
      status,
      0,
      'extension target 3 个目录(entrypoints/src/lib)都被扫描,所有 key 引用 → exit 0',
    )
  })

  test('场景 7:--target unknown → exit 1,stderr 含错误', () => {
    const { status, stderr } = runCli(['--target', 'unknown-target'])
    assert.equal(status, 1, '未知 target 应 exit 1')
    assert.match(stderr, /未知 target/, 'stderr 应含"未知 target"错误')
    assert.match(stderr, /unknown-target/, 'stderr 应含无效 target 名')
  })

  test('场景 8:--dry-run → 不写报告文件', () => {
    setupFixture({
      target: 'web',
      zhCN: { about: { title: '关于' } },
      codeFiles: {
        'apps/web/src/page.tsx': "t('about.title')",
      },
    })
    runCli(['--dry-run'])
    const today = new Date().toISOString().slice(0, 10)
    const expectedReport = path.join(tmpDir, `.ihui-agent/tmp/i18n-dead-keys-${today}.md`)
    assert.equal(fs.existsSync(expectedReport), false, '--dry-run 不应写报告文件')
  })

  test('场景 9:--exit 1 + 有死 key → exit 1', () => {
    setupFixture({
      target: 'web',
      zhCN: {
        used: { key: '已用' },
        dead: { key: '死 key' },
      },
      codeFiles: {
        'apps/web/src/page.tsx': "t('used.key')",
      },
    })
    const { status } = runCli(['--dry-run', '--exit', '1'])
    assert.equal(status, 1, '有死 key + --exit 1 应 exit 1')
  })

  test('场景 10:无 --exit(默认)+ 有死 key → exit 0', () => {
    setupFixture({
      target: 'web',
      zhCN: {
        used: { key: '已用' },
        dead: { key: '死 key' },
      },
      codeFiles: {
        'apps/web/src/page.tsx': "t('used.key')",
      },
    })
    const { status } = runCli(['--dry-run'])
    assert.equal(status, 0, '默认 exitOnDead=false,有死 key 也 exit 0')
  })

  test('场景 11:--out <path> → 报告写入自定义路径,内容含死 key 列表', () => {
    setupFixture({
      target: 'web',
      zhCN: {
        used: { key: '已用' },
        dead: { key: '死 key' },
      },
      otherLocales: {
        en: { used: { key: 'used' }, dead: { key: 'dead' } },
        ja: { used: { key: '使用済み' }, dead: { key: 'デッド' } },
        ko: { used: { key: '사용됨' }, dead: { key: '데드' } },
        'zh-TW': { used: { key: '已用' }, dead: { key: '死 key' } },
      },
      codeFiles: {
        'apps/web/src/page.tsx': "t('used.key')",
      },
    })
    const customOut = path.join(tmpDir, 'custom-report.md')
    const { status } = runCli(['--out', customOut])
    assert.equal(status, 0, '默认 exitOnDead=false,有死 key 也 exit 0')
    assert.equal(fs.existsSync(customOut), true, '报告应写入 --out 指定路径')
    const report = fs.readFileSync(customOut, 'utf8')
    assert.match(report, /死 key 列表/, '报告应含"死 key 列表"章节')
    assert.match(report, /dead\.key/, '报告应列出 dead.key')
    assert.doesNotMatch(report, /- `used\.key`/, 'used.key 被引用,不应以死 key 列表项格式出现')
  })

  test('场景 12:web 默认输出路径模式 i18n-dead-keys-{date}.md(无 target 后缀)', () => {
    setupFixture({
      target: 'web',
      zhCN: { about: { title: '关于' } },
      codeFiles: {
        'apps/web/src/page.tsx': "t('about.title')",
      },
    })
    runCli([]) // 无 --dry-run,无 --out,使用默认 outputPattern
    const today = new Date().toISOString().slice(0, 10)
    const expectedReport = path.join(tmpDir, `.ihui-agent/tmp/i18n-dead-keys-${today}.md`)
    assert.equal(
      fs.existsSync(expectedReport),
      true,
      'web 默认输出路径应为 i18n-dead-keys-{date}.md(无 target 后缀)',
    )
  })

  test('场景 13:非 web 输出路径模式 i18n-dead-keys-{date}-{target}.md', () => {
    setupFixture({
      target: 'extension',
      zhCN: { about: { title: '关于' } },
      codeFiles: {
        'apps/extension/src/popup.tsx': "t('about.title')",
      },
    })
    runCli(['--target', 'extension'])
    const today = new Date().toISOString().slice(0, 10)
    const expectedReport = path.join(tmpDir, `.ihui-agent/tmp/i18n-dead-keys-${today}-extension.md`)
    assert.equal(
      fs.existsSync(expectedReport),
      true,
      '非 web 输出路径应为 i18n-dead-keys-{date}-{target}.md',
    )
  })

  test('场景 14:web target 扫描多目录(web/src + web/app + miniapp-taro/src + mobile-rn/src + packages/app/src)', () => {
    // web target 的 scanTargets 含 5 个目录,验证跨目录 key 引用都被识别
    // 2026-09-12 修复:commit a80496f6f8d 把 web scanTargets 的 apps/cli/src 换成 packages/app/src
    // (消除 865 个跨端共享 key 假阳性),但本场景未同步更新 → cli.src 引用不在扫描范围 → 存量失败
    setupFixture({
      target: 'web',
      zhCN: {
        web: { src: 'web/src', app: 'web/app' },
        miniapp: { src: 'miniapp/src' },
        appPkg: { src: 'packages/app/src' },
        mobile: { src: 'mobile/src' },
      },
      codeFiles: {
        'apps/web/src/web-src.ts': "t('web.src')",
        'apps/web/app/web-app.ts': "t('web.app')",
        'apps/miniapp-taro/src/miniapp.ts': "t('miniapp.src')",
        'packages/app/src/rn-app.ts': "t('appPkg.src')",
        'apps/mobile-rn/src/mobile.ts': "t('mobile.src')",
      },
    })
    const { status } = runCli(['--dry-run', '--exit', '1'])
    assert.equal(status, 0, 'web target 5 个 scanTargets 都被扫描,所有 key 引用 → exit 0')
  })

  test('场景 15:--target extension 路由到 extension messages(非 web messages)', () => {
    // 验证 --target extension 读 packages/i18n/messages/extension/zh-CN.json(非 web 的)
    // 在 web messages 放死 key,验证 extension target 不读 web messages
    setupFixture({
      target: 'extension',
      zhCN: { ext: { key: '扩展专属' } },
      codeFiles: {
        'apps/extension/src/popup.tsx': "t('ext.key')",
      },
    })
    // 同时创建 web messages(含死 key),验证 extension target 不读它
    const webLocaleDir = path.join(tmpDir, 'packages/i18n/messages/web')
    fs.mkdirSync(webLocaleDir, { recursive: true })
    fs.writeFileSync(
      path.join(webLocaleDir, 'zh-CN.json'),
      JSON.stringify({ web: { dead: 'web 死 key' } }),
      'utf8',
    )
    const { status } = runCli(['--target', 'extension', '--dry-run', '--exit', '1'])
    assert.equal(
      status,
      0,
      'extension target 读 extension messages(非 web),所有 ext.* 引用 → exit 0',
    )
  })

  // ── 场景 16-19:--target all 与"跨包消费方必须进 scanTargets"的装车证明 ──
  // 起因(2026-09-24 实测):CI 的 dead-key 步骤与根 check:all 都只跑 web 一端,
  // 于是 cli 端 76 枚 waiting.* 恒红数日无人执行它;而 waiting 键是 cli 把取词函数 t
  // 注入 shared 的 resolveWaitingText() 后,在 packages/shared/src/chat 里运行期拼出来的,
  // 端 scanTargets 不含该目录 ⇒ 幻影死键。两头(覆盖面 / 入口)各修一次。

  test('场景 16:--target all 逐端出结论,desktop 无 JS 面必须"如实报未计入"', () => {
    setupFixture({
      target: 'cli',
      zhCN: { waiting: { agent: { first: { 0: '正在准备' } } } },
      codeFiles: { 'apps/cli/src/waiting-text.ts': "t('waiting.agent.first.0')" },
    })
    setupFixture({
      target: 'extension',
      zhCN: { ext: { key: '扩展' } },
      codeFiles: { 'apps/extension/src/popup.tsx': "t('ext.key')" },
    })
    const { status, stdout } = runCli(['--target', 'all', '--dry-run', '--exit', '1'])
    assert.equal(status, 0, `两端均无死键应 exit 0,实际:\n${stdout}`)
    assert.match(
      stdout,
      /all →.*cli=ok/,
      '结论行必须逐端列出(只报总 exit 会让"某端没被扫"看着像全绿)',
    )
    assert.match(stdout, /extension=ok/, 'extension 必须真被扫到并计入结论')
    assert.match(stdout, /未计入:desktop/, '无 JS 扫描面的端必须写明"未计入",不得静默')
  })

  test('场景 17:靠后的一端全绿不得吞掉前端的红(聚合取最大值)', () => {
    // cli 放一枚无人引用的死键,extension 干净;TARGETS 顺序里 cli 在 extension 之前,
    // 正是"最后一端覆盖前面结果"那种写法的反例(实测旧写法 worst 会被 extension 的 0 冲掉)。
    setupFixture({
      target: 'cli',
      zhCN: { waiting: { agent: { first: { 0: '正在准备' } } }, nobody: { reads: '没人取' } },
      codeFiles: { 'apps/cli/src/waiting-text.ts': "t('waiting.agent.first.0')" },
    })
    setupFixture({
      target: 'extension',
      zhCN: { ext: { key: '扩展' } },
      codeFiles: { 'apps/extension/src/popup.tsx': "t('ext.key')" },
    })
    const { status, stdout } = runCli(['--target', 'all', '--dry-run', '--exit', '1'])
    assert.match(stdout, /cli=exit 1/, '红端必须被点名')
    assert.equal(status, 1, `前端红不能被后端绿吞掉,实际 exit ${status}\n${stdout}`)
  })

  test('场景 18:--target all 与 --out 同时给出时必须声明忽略(防五端报告互相覆盖)', () => {
    setupFixture({
      target: 'cli',
      zhCN: { a: { b: 'x' } },
      codeFiles: { 'apps/cli/src/x.ts': "t('a.b')" },
    })
    const { stdout } = runCli(['--target', 'all', '--dry-run', '--out', 'merged.md'])
    assert.match(stdout, /忽略 --out|--out.*忽略/, '必须显式说明 --out 在 all 模式下不生效')
  })

  test('场景 19:装车证明 —— cli 的 scanTargets 必须含真正拼键的跨包消费方', () => {
    // 键在 packages/shared/src/chat 里运行期拼出,端内代码只有注入 t 的那一层;
    // 少了这个目录,76 枚 waiting.* 会被整族误判成死键(2026-09-24 实测)。
    //
    // 2026-10-05:端配置从本脚本抽到 scripts/lib/i18n-scan-targets.mjs(删除器要在删键之前
    // 复用同一份取材面,而 import 本 CLI 会连带执行全量审计)。**断言的内容与强度一字未改**,
    // 只把取样源从"本脚本正文"改成"配置的唯一出处";下面那半段真跑夹具的证明也原样保留 ——
    // 它才是这条锁真正要护的行为(少了目录 ⇒ 76 枚 waiting.* 误判死键)。
    const src = fs.readFileSync(TARGETS_PATH, 'utf8')
    const cliBlock = src.slice(src.indexOf('  cli: {'), src.indexOf('  extension: {'))
    assert.match(
      cliBlock,
      /packages\/shared\/src\/chat/,
      'cli.scanTargets 必须含 packages/shared/src/chat',
    )
    setupFixture({
      target: 'cli',
      zhCN: { waiting: { agent: { first: { 0: '正在准备' } } } },
      codeFiles: {
        // 照真实形态:命名空间写在常量里,键由模板拼出(scanCode 的声明式命名空间规则据此判活)
        'packages/shared/src/chat/waiting-pool.ts':
          "const WAITING_I18N_NAMESPACE = 'waiting'\nconst key = `${WAITING_I18N_NAMESPACE}.${q}.${p}.${i}`",
      },
    })
    const { status, stdout } = runCli(['--target', 'cli', '--dry-run', '--exit', '1'])
    assert.equal(status, 0, `跨包动态拼键应判活,实际:\n${stdout}`)
  })

  test('场景 20:miniapp-taro 面必须含壳承载的宿主面,且不得整目录倒灌 RN 专属屏', () => {
    // 立因(2026-10-30 现读,CI run 41059553644):小程序页已壳化 —— `@rn-shells/*` 落
    // apps/mobile-rn/src/screens/*,壳再经 `@ihui/rn-app` 渲染 packages/app 的共享屏;运行时
    // rn-shell-replace-plugin 把 RN 侧 `../i18n` 换成本端 `@/i18n`,所以这两处的 t() 取的是
    // **本端词包**。旧面只有 apps/miniapp-taro/src + packages/shared/src ⇒ 2505 枚报名里
    // 2100 枚有活消费者(83.8%)被误判成死键。
    // 反向约束同批钉住:整目录收 apps/mobile-rn/src/screens 会把 RN 专属屏的真死键(实测 197 枚,
    // 如 login.platformWechat)算成本端存活 —— 那是削判据换绿,不是补面。
    const face = new Set(TARGETS['miniapp-taro'].scanTargets)
    assert.ok(face.has('packages/app/src'), '共享屏面必须在:壳渲染的正是 packages/app 的屏')

    const refs = new Set()
    for (const rel of walkRepoFiles('apps/miniapp-taro/src')) {
      const text = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')
      for (const name of shellRefsOf(text)) refs.add(name)
    }
    assert.ok(
      refs.size > 100,
      `端内承载壳枚举异常(现读 ${refs.size} 枚):取不到输入不得当绿,也不得让面静默缩回`,
    )
    for (const name of refs) {
      assert.ok(
        face.has(shellTargetRel(name)),
        `承载壳 ${name} 的落点 ${shellTargetRel(name)} 不在 miniapp-taro 取词面内(整片会被判死)`,
      )
    }

    assert.ok(!face.has(RN_SCREENS_DIR), '不得整目录收 RN 屏目录:RN 专属屏的键会被算成本端存活')
    // 面的 RN 侧必须**恰好落在承载闭包内**:闭包由门 251/词包生成器同一算式算出(import 而非复制)。
    // 不在闭包里的 RN 文件一旦进面,就是"把 apps/mobile-rn 自己的真死键混进 miniapp 的账"。
    const readRepoRel = (rel) => {
      try {
        return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')
      } catch {
        return null
      }
    }
    const { files: closureFiles } = carriedKeysFromRepo({
      readFile: readRepoRel,
      listFiles: (dir) => walkRepoFiles(dir),
    })
    const reachable = new Set(closureFiles)
    const faceRn = [...face].filter((rel) => rel.startsWith('apps/mobile-rn/'))
    assert.ok(faceRn.length > 100, `RN 宿主面枚举异常(现读 ${faceRn.length} 枚),不得静默缩面`)
    for (const rel of faceRn) {
      assert.ok(
        reachable.has(rel),
        `${rel} 不在承载闭包里,却进了取词面(RN 专属键会被倒灌成本端存活)`,
      )
    }
    // 反向样本:RN 专属登录屏只被 RootNavigator 引用、端内零承载 —— 它在面里就是有人把整目录收回来了。
    const loginScreen = `${RN_SCREENS_DIR}/LoginScreen.tsx`
    if (!reachable.has(loginScreen)) {
      assert.ok(!face.has(loginScreen), `${loginScreen} 未被端内承载,却进了取词面`)
    }
  })

  // ── 场景 21-22:all 档与单档的"自相矛盾"缺陷自锁(2026-11-01 立)──
  // 现读现场:`--target all --exit 1` 判 miniapp-taro/mobile-rn 红,而单档**不带旗**跑出 `ok`
  // —— 旧末行标签只映射退出码,把"死键 43 但未启 --exit"印成裸 `ok`;两段读数被并排一比对,
  // 就成了"同码同面同输入、结论相反"。同旗对照实测两面判定本就一致 ⇒ 缺陷本体是结论拼装,
  // 不是判定逻辑。修复 = panelVerdictOf 单源拼装(all 与单档共用),死键计数与旗态编进 token。

  /** 取末行结论(唯一同时含 ` → ` 与 `(判定面:` 的那一行)。 */
  function verdictLine(stdout) {
    const line = stdout.split('\n').find((l) => l.includes(' → ') && l.includes('(判定面:'))
    assert.ok(line, `末行结论缺失:\n${stdout}`)
    return line
  }

  /**
   * 从末行抽出某面板 token(形如 `cli=exit 1(死键1,基线0)`)。
   * token 内部空格只出现在 `exit 1` / `未判定(exit 2)` 这类"空格后接数字/括号"处,
   * 面板边界按"空格 + 下一端名 + ="切;`ok(跳过:…)` 的回填原因已去空格,不误切。
   */
  function panelToken(stdout, name) {
    const line = verdictLine(stdout)
    const start = line.indexOf(`${name}=`)
    assert.ok(start >= 0, `末行没有 ${name} 面板:\n${line}`)
    const rest = line.slice(start)
    const faceIdx = rest.indexOf('(判定面:')
    assert.ok(faceIdx > 0, `末行缺判定面后缀,token 无界可切:\n${line}`)
    const body = rest.slice(0, faceIdx)
    const next = body.search(/ (?=[a-z][a-z0-9-]*=)/)
    return (next > 0 ? body.slice(0, next) : body).trimEnd()
  }

  /** 造一个 cli 带一枚真死键、extension 全清的夹具仓。 */
  function setupDivergenceFixture() {
    setupFixture({
      target: 'cli',
      zhCN: { waiting: { agent: { first: { 0: '正在准备' } } }, nobody: { reads: '没人取' } },
      codeFiles: { 'apps/cli/src/waiting-text.ts': "t('waiting.agent.first.0')" },
    })
    setupFixture({
      target: 'extension',
      zhCN: { ext: { key: '扩展' } },
      codeFiles: { 'apps/extension/src/popup.tsx': "t('ext.key')" },
    })
  }

  test('场景 21:同码同面下,all 档第 i 面板判定 == 单档该面板判定(带旗与不带旗两档逐字锁)', () => {
    setupDivergenceFixture()
    for (const flagArgs of [['--exit', '1'], []]) {
      const all = runCli(['--target', 'all', '--dry-run', ...flagArgs])
      const allLine = verdictLine(all.stdout)
      let worst = 0
      for (const name of ['web', 'miniapp-taro', 'mobile-rn', 'cli', 'extension']) {
        const single = runCli(['--target', name, '--dry-run', ...flagArgs])
        const tok = panelToken(single.stdout, name)
        assert.ok(
          allLine.includes(tok),
          `${name} 在旗态 ${JSON.stringify(flagArgs)} 下 all 档与单档结论分叉:\n` +
            `单档 token: ${tok}\nall 末行:  ${allLine}`,
        )
        assert.equal(
          single.status,
          Number(panelToken(single.stdout, name).split('=')[1].startsWith('exit')),
          `单档退出码必须与它自报的 token 一致(带旗 ${JSON.stringify(flagArgs)})`,
        )
        worst = Math.max(worst, single.status)
      }
      assert.equal(
        all.status,
        worst,
        `all 聚合退出码必须 == 各单档退出码最大值(旗 ${JSON.stringify(flagArgs)})`,
      )
    }
    // 不带旗时 cli 面板有死键:必须点名计数,不得再印裸 ok(缺陷本体的正向对照)
    const silent = runCli(['--target', 'cli', '--dry-run'])
    assert.match(
      verdictLine(silent.stdout),
      /cli=ok\(死键1,带--exit1则红\)/,
      `不带旗的红端必须自曝死键数:\n${silent.stdout}`,
    )
  })

  test('场景 22:反向锁 —— 真死键在 all 档照红、红不串端;结清后归绿(没有把红修成永不响)', () => {
    setupDivergenceFixture()
    const red = runCli(['--target', 'all', '--dry-run', '--exit', '1'])
    assert.equal(red.status, 1, '真死键必须让 all 档整场 exit 1')
    assert.match(red.stdout, /cli=exit 1\(死键1,基线0\)/, '红端要带计数点名')
    assert.match(red.stdout, /extension=ok\(死键0\)/, '干净端不得被红端串成红')
    // 把死键接上引用(仍是一枚无人取的 nobody.reads 之外全清)⇒ all 必须归绿
    const carrier = path.join(tmpDir, 'apps/cli/src/waiting-text.ts')
    fs.writeFileSync(carrier, "t('waiting.agent.first.0')\nt('nobody.reads')\n", 'utf8')
    commitTmpDir('wire the last key')
    const green = runCli(['--target', 'all', '--dry-run', '--exit', '1'])
    assert.equal(green.status, 0, `结清后 all 档必须归绿,实际:\n${green.stdout}${green.stderr}`)
    assert.match(green.stdout, /cli=ok\(死键0\)/, '归绿也要带计数,便于与红档并排比对')
  })
})

/**
 * 契约键声明(scripts/i18n-contract-keys.json)
 *
 * 判据实现一律从 ../_i18n-scan-helpers.mjs import(AGENTS.md §22c:禁止在测试里复制判据实现)。
 * 取证分两层:
 *   ① 纯函数单例(注入假 readHead,零 git 依赖) —— 覆盖 6 类失效码 + 形状校验;
 *   ② 端到端(在 tmpDir 里 git init + commit 一个真仓库) —— 证明走**真实 HEAD 读取器**时
 *      「依据成立 ⇒ 免除死键」「依据漂移 ⇒ 判红且不免除」「真孤儿键照旧判红」三条都成立。
 */
describe('契约键声明:跨端词包契约键 / 被测试钉住的形状键', () => {
  const REPO_ROOT = path.resolve(__dirname, '../..')
  const REASON = '跨端词包契约键,本端无消费方是设计选择而非孤儿(测试用理由)'

  /** 构造 entries Map(复用被测的 contractEntriesFor,避免测试自己解释声明格式) */
  function entriesOf(targetBlock) {
    const { entries } = contractEntriesFor({ targets: { 'mobile-rn': targetBlock } }, 'mobile-rn')
    return entries
  }

  test('单元:依据全部可核验 + 键确为死键 → 免除死键判定', () => {
    const entries = entriesOf({
      'contract.key': {
        reason: REASON,
        evidence: [{ file: 'a.ts', line: 2, contains: 'contract.key' }],
      },
    })
    const { violations, exempted } = verifyContractEntries({
      entries,
      leafKeys: new Set(['contract.key']),
      deadKeys: new Set(['contract.key']),
      readHead: () => 'l1\n// contract.key\n',
      target: 'mobile-rn',
    })
    assert.deepEqual(violations, [])
    assert.deepEqual(
      exempted.map((e) => e.key),
      ['contract.key'],
    )
  })

  test('单元:依据文件不在 HEAD → EVIDENCE_UNVERIFIED 且不免除', () => {
    const entries = entriesOf({
      'contract.key': {
        reason: REASON,
        evidence: [{ file: 'gone.ts', line: 1, contains: 'contract.key' }],
      },
    })
    const { violations, exempted } = verifyContractEntries({
      entries,
      leafKeys: new Set(['contract.key']),
      deadKeys: new Set(['contract.key']),
      readHead: () => null,
      target: 'mobile-rn',
    })
    assert.equal(exempted.length, 0, '依据不成立绝不能免除')
    assert.equal(violations[0].code, 'EVIDENCE_UNVERIFIED')
    assert.match(violations[0].msg, /HEAD 中不存在/)
  })

  test('单元:依据按内容锚定 —— 行号写歪但标识符在文件别处存在仍免除;处处不存在才判红', () => {
    const mk = (ev, head) =>
      verifyContractEntries({
        entries: entriesOf({ 'contract.key': { reason: REASON, evidence: [ev] } }),
        leafKeys: new Set(['contract.key']),
        deadKeys: new Set(['contract.key']),
        readHead: () => head,
        target: 'mobile-rn',
      })
    // 正向锁(§1 禁行号锚的落点):声明行号 99 早已越界/漂移,但标识符真在第 4 行 ⇒ 仍应免除死键判定。
    const lineWrong = mk(
      { file: 'a.ts', line: 99, contains: 'contract.key' },
      'l1\nl2\nl3\n// contract.key\n',
    )
    assert.deepEqual(lineWrong.violations, [], '内容锚点成立就必须免除,不得因行号漂移判红')
    assert.deepEqual(
      lineWrong.exempted.map((e) => e.key),
      ['contract.key'],
    )
    // 反向牙:标识符在该文件任何一行都不存在 ⇒ 判红(假依据绝不橡皮章)。
    const absent = mk({ file: 'a.ts', line: 2, contains: 'moved.away' }, 'l1\n// contract.key\n')
    assert.equal(absent.violations[0].code, 'EVIDENCE_UNVERIFIED')
    assert.match(absent.violations[0].msg, /依据已漂移/)
  })

  test('单元:声明的键不在本端语言包 → KEY_NOT_IN_PACK(防清单腐烂)', () => {
    const { violations } = verifyContractEntries({
      entries: entriesOf({
        'ghost.key': {
          reason: REASON,
          evidence: [{ file: 'a.ts', line: 1, contains: 'ghost.key' }],
        },
      }),
      leafKeys: new Set(['other.key']),
      deadKeys: new Set(),
      readHead: () => '// ghost.key\n',
      target: 'mobile-rn',
    })
    assert.equal(violations[0].code, 'KEY_NOT_IN_PACK')
  })

  test('单元:键已被本端静态引用(不再死) → DECLARATION_UNNEEDED', () => {
    const { violations, exempted } = verifyContractEntries({
      entries: entriesOf({
        'wired.key': {
          reason: REASON,
          evidence: [{ file: 'a.ts', line: 1, contains: 'wired.key' }],
        },
      }),
      leafKeys: new Set(['wired.key']),
      deadKeys: new Set(),
      readHead: () => '// wired.key\n',
      target: 'mobile-rn',
    })
    assert.equal(exempted.length, 0)
    assert.equal(violations[0].code, 'DECLARATION_UNNEEDED')
  })

  test('单元:reason 过短 / line 非整数 / evidence 空 → 形状不合法(不是静默跳过)', () => {
    const { entries, issues } = contractEntriesFor(
      {
        targets: {
          'mobile-rn': {
            'short.reason': {
              reason: '太短',
              evidence: [{ file: 'a.ts', line: 1, contains: 'x' }],
            },
            'bad.line': {
              reason: REASON,
              evidence: [{ file: 'a.ts', line: '1', contains: 'x' }],
            },
            'no.evidence': { reason: REASON, evidence: [] },
          },
        },
      },
      'mobile-rn',
    )
    assert.equal(entries.size, 0, '形状不合法的条目不得进入免除面')
    assert.equal(issues.length, 3)
    assert.deepEqual(issues.map((i) => i.key).sort(), ['bad.line', 'no.evidence', 'short.reason'])
  })

  test('单元:声明里出现未知 target → 点名(拼错的端名没有读者)', () => {
    const bogus = unknownContractTargets({ targets: { 'mobile-rn': {}, 'miniapp-ten': {} } }, [
      'web',
      'mobile-rn',
      'cli',
    ])
    assert.deepEqual(bogus, ['miniapp-ten'])
  })

  /** 在**真仓**跑一次 CLI(cwd 即扫描器 ROOT);--dry-run 不写报告 */
  function runCliOnRealRepo(args) {
    const r = spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 60000,
    })
    return `${r.stdout || ''}${r.stderr || ''}`
  }

  test('装车证明:真仓 scripts/i18n-contract-keys.json 形状合法且无未知端', () => {
    const file = loadContractFile(REPO_ROOT)
    assert.ok(file.exists, '契约声明文件必须入库(缺文件 = 该端重新恒红)')
    const knownTargets = ['web', 'miniapp-taro', 'mobile-rn', 'cli', 'extension', 'desktop']
    assert.deepEqual(unknownContractTargets(file.raw, knownTargets), [])
    for (const target of ['web', 'miniapp-taro', 'mobile-rn', 'cli', 'extension']) {
      const { issues } = contractEntriesFor(file.raw, target)
      assert.deepEqual(issues, [], `${target} 声明形状不合法:${JSON.stringify(issues)}`)
    }
  })

  /**
   * 这条取代了旧断言"清单里必须登记 permissionTier.label"。
   *
   * 那条把一枚**条目**当常量钉死,而清单的语义恰恰是"条目会过期"(硬约束四:键一旦被本端
   * 静态引用,豁免就成了无人复核的假保护)。2026-09-24 真出现这种情况 —— `ChatDisclosure.tsx`
   * 已直接 `t('permissionTier.label')`,扫描器判 DECLARATION_UNNEEDED、`--target all --exit 1`
   * 对全队恒红,而旧测试正要求把那条红着的豁免留在清单里。钉条目必然与判据对撞,
   * 所以改钉不变量:**凡真仓登记着的声明,必须被真仓扫描器认作成立**。
   * 清单为空时本条自然成立(不假装覆盖),三种失效码由上方单测 + 端到端用例分别钉住。
   */
  test('装车证明:真仓登记的每条契约声明都必须被真仓扫描器认作成立', () => {
    const file = loadContractFile(REPO_ROOT)
    const FAILURE_CODES = ['DECLARATION_UNNEEDED', 'EVIDENCE_UNVERIFIED', 'KEY_NOT_IN_PACK']
    let 有登记的面 = 0
    for (const target of ['web', 'miniapp-taro', 'mobile-rn', 'cli', 'extension']) {
      const { entries } = contractEntriesFor(file.raw, target)
      if (entries.size === 0) continue
      有登记的面 += 1
      const out = runCliOnRealRepo(['--target', target, '--dry-run', '--exit', '1'])
      for (const code of FAILURE_CODES) {
        assert.ok(
          !out.includes(code),
          `${target} 登记了 ${entries.size} 条契约声明,扫描器仍判 ${code}:\n${out}`,
        )
      }
    }
    console.log(`   契约声明装车:有登记的端 ${有登记的面} 个(为 0 时本条只校验"清单不自红")`)
  })

  // ── 端到端:真 HEAD 读取器 ────────────────────────────────────────────────

  /**
   * 写夹具 + git init + commit,使依据文件真的存在于 HEAD。
   * @param {Object<string, string|object>} files - 相对路径 → 内容(对象自动 stringify)
   */
  function setupCommittedFixture(files) {
    for (const [rel, content] of Object.entries(files)) {
      const full = path.join(tmpDir, rel)
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.writeFileSync(
        full,
        typeof content === 'string' ? content : JSON.stringify(content, null, 2),
        'utf8',
      )
    }
    commitTmpDir()
  }

  /** 五语齐备的本端语言包(避免"翻译不完整"混进退出码断言) */
  function packsFor() {
    const files = {}
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      files[`packages/i18n/messages/mobile-rn/${locale}.json`] = {
        contract: { key: `${locale} 值` },
        used: { key: `${locale} 另一枚` },
      }
    }
    return files
  }

  const CONTRACT_FILE = 'scripts/i18n-contract-keys.json'

  function contractWith(evidence) {
    return { targets: { 'mobile-rn': { 'contract.key': { reason: REASON, evidence } } } }
  }

  test('端到端:依据在 HEAD 可核验 → 死键被免除,exit 0 且逐条打印理由与依据', () => {
    setupCommittedFixture({
      ...packsFor(),
      'apps/mobile-rn/src/screen.tsx': "t('used.key')",
      'packages/shared/src/chat/contract-owner.ts':
        '// 词表约定:\n//   contract.key\nexport const K = 1\n',
      [CONTRACT_FILE]: contractWith([
        { file: 'packages/shared/src/chat/contract-owner.ts', line: 2, contains: 'contract.key' },
      ]),
    })
    const { status, stdout, stderr } = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(status, 0, `应 exit 0,实际 ${status}\n${stdout}\n${stderr}`)
    assert.match(stdout, /契约键声明/, '必须逐条打印,不得静默')
    assert.match(stdout, /contract\.key/, '命中的键名必须可见')
    assert.match(stdout, /contract-owner\.ts:2/, '依据位置必须可见')
  })

  test('端到端:假依据(HEAD 里没有该文件)→ exit 1 点名,且该键照旧算死键', () => {
    setupCommittedFixture({
      ...packsFor({}),
      'apps/mobile-rn/src/screen.tsx': "t('other.key')",
      [CONTRACT_FILE]: contractWith([
        { file: 'packages/shared/src/chat/never-committed.ts', line: 2, contains: 'contract.key' },
      ]),
    })
    const { status, stderr } = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(status, 1, '依据不可核验必须判红')
    assert.match(stderr, /EVIDENCE_UNVERIFIED/)
    assert.match(stderr, /never-committed\.ts/, '必须点名是哪条依据')
    assert.match(stderr, /声明失效/, '必须明说豁免未生效')
  })

  test('端到端:真孤儿键不被契约声明波及(整端判据未被放宽)', () => {
    setupCommittedFixture({
      ...packsFor({}),
      'apps/mobile-rn/src/screen.tsx': "t('used.key')",
      'packages/shared/src/chat/contract-owner.ts':
        '// 词表约定:\n//   contract.key\nexport const K = 1\n',
      [CONTRACT_FILE]: contractWith([
        { file: 'packages/shared/src/chat/contract-owner.ts', line: 2, contains: 'contract.key' },
      ]),
    })
    // 额外往基准语言包里塞一枚没有任何引用的真孤儿键
    const zh = path.join(tmpDir, 'packages/i18n/messages/mobile-rn/zh-CN.json')
    const obj = JSON.parse(fs.readFileSync(zh, 'utf8'))
    obj.stranded = { orphan: '没人取' }
    fs.writeFileSync(zh, JSON.stringify(obj, null, 2), 'utf8')
    commitTmpDir('orphan key lands in HEAD')
    const { status, stdout } = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(status, 1, '有真孤儿键时必须仍判红 —— 豁免只能是键级的')
    assert.match(stdout, /契约键声明/, '声明那枚照样生效')
    const report = fs
      .readdirSync(path.join(tmpDir, '.ihui-agent/tmp'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => fs.readFileSync(path.join(tmpDir, '.ihui-agent/tmp', f), 'utf8'))
      .join('\n')
    assert.match(report, /stranded\.orphan/, '报告必须点名那枚真孤儿键')
    assert.doesNotMatch(report, /- `contract\.key`(?!\s*—)/m, '被声明的键不得出现在死键列表里')
  })

  test('端到端:声明只免除死键 —— 同键在 en.json 缺失时仍计入翻译不完整', () => {
    setupCommittedFixture({
      ...packsFor({}),
      'apps/mobile-rn/src/screen.tsx': "t('used.key')",
      'packages/shared/src/chat/contract-owner.ts':
        '// 词表约定:\n//   contract.key\nexport const K = 1\n',
      [CONTRACT_FILE]: contractWith([
        { file: 'packages/shared/src/chat/contract-owner.ts', line: 2, contains: 'contract.key' },
      ]),
    })
    const en = path.join(tmpDir, 'packages/i18n/messages/mobile-rn/en.json')
    const obj = JSON.parse(fs.readFileSync(en, 'utf8'))
    delete obj.contract.key
    fs.writeFileSync(en, JSON.stringify(obj, null, 2), 'utf8')
    commitTmpDir('en drops the declared key')
    const { stdout } = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.match(stdout, /翻译不完整 key: 1/, '契约声明不得顺手免掉 parity 判据')
  })

  test('端到端:声明过期(键已被本端引用)→ exit 1 并点名多余条目', () => {
    setupCommittedFixture({
      ...packsFor({}),
      'apps/mobile-rn/src/screen.tsx': "t('contract.key')",
      'packages/shared/src/chat/contract-owner.ts':
        '// 词表约定:\n//   contract.key\nexport const K = 1\n',
      [CONTRACT_FILE]: contractWith([
        { file: 'packages/shared/src/chat/contract-owner.ts', line: 2, contains: 'contract.key' },
      ]),
    })
    const { status, stderr } = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(status, 1, '没有依据的豁免留在清单里就是腐烂,必须响')
    assert.match(stderr, /DECLARATION_UNNEEDED/)
  })

  test('端到端:声明里写了不存在的端名 → exit 1 点名(不会被任何判定读到)', () => {
    setupCommittedFixture({
      ...packsFor({}),
      'apps/mobile-rn/src/screen.tsx': "t('contract.key')",
      [CONTRACT_FILE]: {
        targets: {
          'mobile-rn': {},
          'miniapp-ten': {
            'contract.key': {
              reason: REASON,
              evidence: [{ file: 'x.ts', line: 1, contains: 'x' }],
            },
          },
        },
      },
    })
    const { status, stderr } = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(status, 1)
    assert.match(stderr, /miniapp-ten/)
  })
})

/**
 * isScannableRel —— 磁盘枚举与索引枚举共用的那一份"可扫源码"判据(§22c:只测导出函数,不复制)。
 * 正反成对:每一族排除规则各配一条"必须被收进"的对照,防止判据被顺手放宽。
 */
describe('isScannableRel(两种取材面共用的判据)', () => {
  test('正例:普通源码收进', () => {
    assert.equal(isScannableRel('apps/web/src/page.tsx'), true)
    assert.equal(isScannableRel('packages/shared/src/chat/waiting-pool.ts'), true)
  })
  test('反例:测试/类型声明/非 ts 排除', () => {
    assert.equal(isScannableRel('apps/web/src/a.test.tsx'), false)
    assert.equal(isScannableRel('apps/web/src/a.spec.ts'), false)
    assert.equal(isScannableRel('apps/web/src/a.d.ts'), false)
    assert.equal(isScannableRel('apps/web/src/a.css'), false)
  })
  test('反例:排除目录段(与 walkDir 的剪枝同语义,只看目录段不看文件名段)', () => {
    assert.equal(isScannableRel('apps/web/tests/helper.ts'), false)
    assert.equal(isScannableRel('apps/web/src/__tests__/x.tsx'), false)
    assert.equal(isScannableRel('node_modules/pkg/i.ts'), false)
    // 目录段规则不殃及文件名里含同类词的合法源码(放宽成"子串命中"就会被这条抓住)
    assert.equal(isScannableRel('apps/web/src/latest-trends.ts'), true)
  })
  test('反例:i18n 资源目录本体不当语料(跨平台锚定形态)', () => {
    assert.equal(isScannableRel('packages/i18n/messages/web/keys.ts'), false)
    assert.equal(isScannableRel('apps/web/app/(main)/messages/page.tsx'), true) // 2026-09-10 误伤那型不得回来
  })
})

/**
 * 判定面纪律(三面:缺省 HEAD blob / --staged 索引 blob / --worktree 磁盘,2026-09-28 立,
 * 2026-10-16 按 AGENTS §0.4 把缺省档从磁盘收到 HEAD)
 *
 * 立因(实测):本步作为**批外 blocking** 按磁盘判,并行会话未暂存的半编辑态
 * (apps/web/app/status/page.tsx 短暂 orphan `statusPage.*`)把它判红,而红与本次提交无关 ⇒
 * 各会话唯一出路 --no-verify ⇒ 链上 ~185 道门对该提交全部作废(AGENTS §12e/§12f;
 * 证据 .ihui-agent/state/safe-commit-attestation.jsonl 两条 kind:"not-ours" 点名「🌐 i18n 死 key 扫描」）。
 * 2026-10-16 补另一向:同一把磁盘尺子在共享工作树上把孤儿键 `Menu.d1` 判成绿(`a86e4cc821` 摘掉的
 * 消费者在盘上留了 4 份等字节未跟踪副本),CI 却判红 —— "没判"与"判错"两个方向都得有牙。
 *
 * 取证分两层(§22c):
 *   ① 行为面:在**真 git 临时仓**里造"索引 ≠ HEAD ≠ 磁盘"现场,证明
 *      · 未暂存的磁盘改动只动 --worktree 档,--staged 与缺省(HEAD)档都不为它红(F2);
 *      · 面上被摘掉的消费者留在盘上时,缺省档照旧判红而磁盘档被顶绿(F2b,本次立项现场);
 *      · 索引里真出现的孤儿键照旧判红(收紧没把牙齿磨掉);
 *      · 同一枚提交里"删引用 + 删键"成对落地 ⇒ 绿;
 *      · 面上取不到 ⇒ exit 2 未判定且**不回退磁盘**(私有索引注入非 blob 条目);
 *      · 两旗同给 / 非 git 仓 / 枚举到 0 ⇒ exit 2,不是"没有违规";
 *      · --staged 档不在磁盘上留报告产物。
 *   ② 源码形状锁:hooks 那一行必须真带 `--staged`(本文件顶层无 isDirectRun,只能读源码);
 *      skip env 必须真被读(AGENTS 明令"文档不得写跑不通的出路");helpers/入口必须真调层的
 *      读取入口 `catBatch(`(守门 118 的 half-wired 判序同形);缺省面必须钉在 head(S3)。
 */
describe('判定面纪律(缺省 HEAD blob / --staged 索引 blob / --worktree 磁盘,不回退磁盘,未判定≠通过)', () => {
  const REASON_F = '跨端词包契约键,本端无消费方是设计选择而非孤儿(面纪律套件用)'
  const CONTRACT_FILE_F = 'scripts/i18n-contract-keys.json'
  const contractWithF = (evidence) => ({
    targets: { 'mobile-rn': { 'contract.key': { reason: REASON_F, evidence } } },
  })

  function write(rel, content) {
    const full = path.join(tmpDir, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(
      full,
      typeof content === 'string' ? content : JSON.stringify(content, null, 2),
      'utf8',
    )
  }

  function readJson(rel) {
    return JSON.parse(fs.readFileSync(path.join(tmpDir, rel), 'utf8'))
  }

  /** 写夹具 + git init + commit(取材构造复用模块级 commitTmpDir,本处不再另写一份 git 序列) */
  function setupCommittedFixtureLocal(files) {
    for (const [rel, content] of Object.entries(files)) write(rel, content)
    commitTmpDir()
  }

  /** 五语齐备、`hello.world` 被 screen.tsx 静态引用的最小仓;git init + commit(index==HEAD) */
  function setupFaceRepo() {
    const files = {}
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      files[`packages/i18n/messages/mobile-rn/${locale}.json`] = {
        hello: { world: `${locale} 值` },
      }
    }
    setupCommittedFixtureLocal({
      ...files,
      'apps/mobile-rn/src/screen.tsx':
        "import { t } from 'x'\nexport const A = () => t('hello.world')\n",
    })
  }

  test('F1 索引==HEAD ⇒ --staged exit 0 且大声报用的是哪一面', () => {
    setupFaceRepo()
    const { status, stdout } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(status, 0, `应 exit 0:\n${stdout}`)
    assert.match(
      stdout,
      /判定面: 索引 blob/,
      '必须报出判定面(缺省档同样报,免得把"没判"读成"判过了")',
    )
  })

  test('F2 三面分叉:未暂存磁盘改动只动 --worktree,缺省(HEAD)与 --staged 都不为它红', () => {
    setupFaceRepo()
    // 并行会话把唯一引用改掉,但**没有 git add** —— 危险恰恰在"下一次谁顺手 git add 它才进提交",
    // 而本枚提交带上去的索引与已落地的 HEAD 都仍是好的:门禁若按磁盘判,红的就是别人在飞的现场。
    write('apps/mobile-rn/src/screen.tsx', "export const A = () => 'no i18n here'\n")
    const staged = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(
      staged.status,
      0,
      `--staged 不得被未暂存磁盘改动判红:\n${staged.stdout}${staged.stderr}`,
    )
    const head = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(
      head.status,
      0,
      `缺省全量档判 HEAD blob,盘上半编辑态不得计入(它既不是本次提交的内容,也不是已落地的事实):\n${head.stdout}`,
    )
    assert.match(head.stdout, /判定面: HEAD blob/, '缺省档必须大声报出自己判的是 HEAD 面')
    const disk = runCli(['--target', 'mobile-rn', '--worktree', '--exit', '1'])
    assert.equal(
      disk.status,
      1,
      `同一夹具磁盘档必须判红(这条对照证明判据本身有牙,也证明 --worktree 真吃磁盘):\n${disk.stdout}`,
    )
    assert.match(disk.stdout, /死 key: 1/, '磁盘档计数必须点名有 1 枚死 key')
    const report = fs
      .readdirSync(path.join(tmpDir, '.ihui-agent', 'tmp'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => fs.readFileSync(path.join(tmpDir, '.ihui-agent', 'tmp', f), 'utf8'))
      .join('\n')
    assert.match(report, /hello\.world/, '磁盘档报告要点名那枚被孤立的键')
  })

  test('F2b 残留现场(2026-10-16 实测型):HEAD 摘掉的消费者留在盘上 ⇒ 缺省档照旧判红,磁盘档被它顶绿', () => {
    // 立项事故:`a86e4cc821` 把 5 份零消费者组件从提交面摘掉,对象空间落地不刷工作树,
    // 盘上留下 4 份**逐字节等值**的未跟踪副本。旧缺省档按磁盘扫 ⇒ 那 4 份残留替孤儿键顶绿,
    // CI 在干净检出判红(本地绿 / CI 红,每次都要有人在 CI 上重新发现一遍)。
    setupFaceRepo()
    // 端内还得留一份与 i18n 无关的源码,否则 HEAD 面枚举到 0 = 未判定(那是 F8 的现场,不是本条要的)
    write('apps/mobile-rn/src/keep.ts', 'export const K = 1\n')
    assert.equal(gitInScratch(['add', '--', 'apps/mobile-rn/src/keep.ts']).status, 0)
    assert.equal(
      gitInScratch([
        '-c',
        'user.name=fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '-q',
        '-m',
        'keep a survivor source file',
      ]).status,
      0,
    )
    assert.equal(gitInScratch(['rm', '--cached', '-q', 'apps/mobile-rn/src/screen.tsx']).status, 0)
    const commit = gitInScratch([
      '-c',
      'user.name=fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-q',
      '-m',
      'drop carrier, keep worktree copy',
    ])
    assert.equal(commit.status, 0, `commit 失败:${commit.stderr}`)
    assert.equal(
      fs.existsSync(path.join(tmpDir, 'apps/mobile-rn/src/screen.tsx')),
      true,
      '夹具要造的正是"面上已无、盘上还在"',
    )
    const head = runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(head.status, 1, `HEAD 面必须看见那枚被孤立的键(新缺省档有牙):\n${head.stdout}`)
    assert.match(head.stdout, /死 key: 1/, '缺省档计数必须点名 1 枚')
    const headReport = fs
      .readdirSync(path.join(tmpDir, '.ihui-agent', 'tmp'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => fs.readFileSync(path.join(tmpDir, '.ihui-agent', 'tmp', f), 'utf8'))
      .join('\n')
    assert.match(headReport, /hello\.world/, '报告必须点名是哪枚键')
    const disk = runCli(['--target', 'mobile-rn', '--worktree', '--exit', '1'])
    assert.equal(
      disk.status,
      0,
      `磁盘档被残留顶绿正是本次要登记的失效型(对照,不是许可):\n${disk.stdout}`,
    )
  })

  test('F3 索引里真新增孤儿键 ⇒ --staged exit 1 点名(收紧没把牙齿磨掉)', () => {
    setupFaceRepo()
    const zh = 'packages/i18n/messages/mobile-rn/zh-CN.json'
    const pack = readJson(zh)
    pack.nobody = { reads: '没人取' }
    write(zh, pack)
    assert.equal(gitInScratch(['add', '--', zh]).status, 0)
    const { status, stdout, stderr } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(status, 1, '本次提交带上去的孤儿键必须红')
    assert.match(`${stdout}${stderr}`, /nobody\.reads/, '必须点名是哪枚键')
  })

  test('F4 同一枚提交"删引用+删键"成对落地 ⇒ --staged exit 0(正当重构不误伤)', () => {
    setupFaceRepo()
    write('apps/mobile-rn/src/screen.tsx', 'export const A = () => 1\n')
    const zh = 'packages/i18n/messages/mobile-rn/zh-CN.json'
    const pack = readJson(zh)
    delete pack.hello
    write(zh, pack)
    assert.equal(gitInScratch(['add', '-A']).status, 0)
    const { status, stdout, stderr } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(status, 0, `删干净了的提交不该红:\n${stdout}${stderr}`)
  })

  test('F5 --staged 与 --worktree 同给 ⇒ exit 2(两面旗互斥,取哪面都把另一面洗成假绿)', () => {
    setupFaceRepo()
    const { status, stderr } = runCli(['--target', 'mobile-rn', '--staged', '--worktree'])
    assert.equal(status, 2)
    assert.match(stderr, /不得同用|未判定/)
  })

  test('F6 非 git 目录跑 --staged ⇒ exit 2 未判定,且**没有**偷用磁盘结论', () => {
    // 只写字节、不 git init:磁盘上一切齐备,索引面根本不存在。
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      write(`packages/i18n/messages/mobile-rn/${locale}.json`, { hello: { world: 'v' } })
    }
    write('apps/mobile-rn/src/screen.tsx', "t('hello.world')")
    const { status, stdout, stderr } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(status, 2, '--staged 面取不到 ⇒ 未判定;磁盘数据再全也不许记绿')
    assert.match(`${stdout}${stderr}`, /无法判定/)
    assert.doesNotMatch(`${stdout}${stderr}`, /死 key: 0/, '不得把"没判"印成"判过了且干净"')
  })

  test('F7 私有索引注入非 blob 条目 ⇒ exit 2 并点名(面上"取不到正文"≠"没有违规")', () => {
    setupFaceRepo()
    const head = gitInScratch(['rev-parse', 'HEAD']).stdout.trim()
    const idx = path.join(tmpDir, '.git', 'evidence.idx').split('\\').join('/')
    assert.equal(gitInScratch(['read-tree', 'HEAD'], { GIT_INDEX_FILE: idx }).status, 0)
    // 160000 = gitlink(commit 对象,不是 blob):ls-files 会把它列进语料,cat-file --batch 给不出
    // `blob` 头 ⇒ 面上"取不到正文"。名字以 z 开头排序在批量末尾,不影响其余对象已读对。
    const add = gitInScratch(
      ['update-index', '--add', '--cacheinfo', `160000,${head},apps/mobile-rn/src/zzzevil.ts`],
      { GIT_INDEX_FILE: idx },
    )
    assert.equal(add.status, 0, `注入 gitlink 失败:${add.stderr}`)
    const { status, stdout, stderr } = runCli(
      ['--target', 'mobile-rn', '--staged', '--exit', '1'],
      { env: { GIT_INDEX_FILE: idx } },
    )
    assert.equal(status, 2, '索引条目解不出 blob 正文时必须未判定,不得静默跳过该文件')
    assert.match(`${stdout}${stderr}`, /zzzevil\.ts/, '要点名是哪个条目')
    assert.match(`${stdout}${stderr}`, /不回退磁盘/)
  })

  test('F8 索引面枚举到 0 个语料 ⇒ exit 2 判死(空扫不记绿)', () => {
    const files = {}
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      files[`packages/i18n/messages/mobile-rn/${locale}.json`] = { hello: { world: 'v' } }
    }
    setupCommittedFixtureLocal(files) // 只有语言包,一个源码文件都没有
    const { status, stdout, stderr } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(status, 2, '枚举到 0 个可扫文件 = 判据失明,不是"这一端干净"')
    assert.match(`${stdout}${stderr}`, /0 个可扫源码/)
  })

  test('F9 --staged 档不在磁盘上留报告产物(提交链审计不落新文件)', () => {
    setupFaceRepo()
    const zh = 'packages/i18n/messages/mobile-rn/zh-CN.json'
    const pack = readJson(zh)
    pack.nobody = { reads: '没人取' }
    write(zh, pack)
    assert.equal(gitInScratch(['add', '--', zh]).status, 0)
    const { status } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1']) // 故意不带 --dry-run
    assert.equal(status, 1)
    assert.equal(fs.existsSync(path.join(tmpDir, '.ihui-agent')), false, '--staged 不得写报告文件')
    // 对照:磁盘档不带 --staged 时既有报告行为逐字保留
    runCli(['--target', 'mobile-rn', '--exit', '1'])
    assert.equal(
      fs.existsSync(path.join(tmpDir, '.ihui-agent', 'tmp')),
      true,
      '全量档仍按旧行为写报告',
    )
  })

  test('F10 契约依据在 --staged 档按索引面核验并如实报面名(清单与内容同面)', () => {
    const files = {}
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      files[`packages/i18n/messages/mobile-rn/${locale}.json`] = {
        contract: { key: 'v' },
        used: { key: 'v' },
      }
    }
    setupCommittedFixtureLocal({
      ...files,
      'apps/mobile-rn/src/screen.tsx': "t('used.key')",
      'packages/shared/src/chat/contract-owner.ts':
        '// 词表约定:\n//   contract.key\nexport const K = 1\n',
      [CONTRACT_FILE_F]: contractWithF([
        { file: 'packages/shared/src/chat/contract-owner.ts', line: 2, contains: 'contract.key' },
      ]),
    })
    const { status, stdout } = runCli(['--target', 'mobile-rn', '--staged', '--exit', '1'])
    assert.equal(status, 0, `契约免除在索引面必须照样成立:\n${stdout}`)
    assert.match(stdout, /依据已在 索引面 逐条核验/, '结论文案不得再自称 HEAD 面')
  })

  // ── 源码形状锁(本文件顶层无 isDirectRun 可 import 判序,这类"接线是否真在"只能用源码文本钉) ──

  test('S1 入口/公共层必须真调用取材层的读取入口(守门 118 的 half-wired 判序同形)', () => {
    const entry = fs.readFileSync(SCRIPT_PATH, 'utf8')
    const helpers = fs.readFileSync(HELPERS_PATH, 'utf8')
    assert.match(entry, /from\s*['"]\.\/lib\/face-reader\.mjs['"]/, '入口必须引取材层')
    assert.match(entry, /catBatch\s*\(/, '入口必须真调 catBatch 读内容(只 import 不调用 = 半接线)')
    assert.match(
      helpers,
      /catBatch\s*\(/,
      '公共层批量读必须走层的 catBatch(逐文件 git show = fork 风暴)',
    )
    assert.match(
      helpers,
      /gitRaw\s*\(/,
      'ls-files 枚举走层的 gitRaw(绝对 git + timeout + windowsHide)',
    )
    assert.doesNotMatch(
      entry,
      /loadContractFile\(\s*process\.cwd\(\)\s*\)/,
      '入口不得再以 process.cwd() 定根',
    )
  })

  test('S2 提交链那一行必须真带 --staged,且 skip env 真被读(不许跑不通的出路)', () => {
    const hook = fs.readFileSync(HOOK_PATH, 'utf8')
    assert.match(
      hook,
      /node scripts\/scan-dead-i18n-keys\.mjs --staged --exit 1/,
      'pre-commit 的死 key 步必须走索引面(批外 blocking 按磁盘判 = 本票立项事故)',
    )
    assert.doesNotMatch(
      hook,
      /'node scripts\/scan-dead-i18n-keys\.mjs --exit 1'/,
      '旧的无 --staged 调用形态不得回来',
    )
    // 2026-10-22 门 70b(commit 119085b0ff):web 步从 pre-commit 串行段整体移入守门并行池,
    // 跳门开关不再以 `process.env.HUSKY_SKIP_I18N_DEAD_KEY !== '1'` 的字面量住在 hook 里,
    // 而由「注册条目 skipEnv + 执行器通用读取」承接(同一变量、同一语义)。
    // 这里钉**当前真实的读者**(出路必须真跑得通,§0.8),不钉已被搬走的那个旧字面量。
    const runner = fs.readFileSync(path.resolve(__dirname, '../guardian-runner.mjs'), 'utf8')
    const executor = fs.readFileSync(
      path.resolve(__dirname, '../lib/guardian-executor.mjs'),
      'utf8',
    )
    assert.match(
      runner,
      /script: 'scan-dead-i18n-keys\.mjs'[\s\S]{0,600}?skipEnv: 'HUSKY_SKIP_I18N_DEAD_KEY'/,
      '应急跳门 env 必须由本门自己的注册条目承接(漏登记 ⇒ 该 env 无人读 = 跑不通的出路)',
    )
    assert.match(
      executor,
      /process\.env\[check\.skipEnv\] === '1'/,
      '执行器必须真读注册条目的 skipEnv(否则注册只是注释)',
    )
    // 其余 3 端 warn-only 循环与 web 步同口径收面(否则升级 blocking 那天复刻今天的红)
    assert.match(
      hook,
      /scan-\$\{target\}-dead-i18n-keys\.mjs --staged --exit 1/,
      '4 端循环同样判索引面',
    )
  })

  test('S3 缺省档必须钉在 HEAD 面(磁盘当缺省 = 本地绿/CI 红的根因,不得回潮)', () => {
    const entry = fs.readFileSync(SCRIPT_PATH, 'utf8')
    const helpers = fs.readFileSync(HELPERS_PATH, 'utf8')
    assert.match(
      entry,
      /selectFace\(\{[^}]*def:\s*'head'[^}]*\}\)/,
      '入口缺省面必须是 head;写成 worktree 就等于把全量档退回磁盘',
    )
    assert.match(
      helpers,
      /export function headScannableRels\(root, scanTargets, rev = 'HEAD'\)/,
      'HEAD 面枚举必须保留 HEAD 缺省 rev（父提交归因可显式传 rev，不得改成磁盘面）',
    )
    assert.match(
      helpers,
      /'ls-tree',\s*'-r',\s*'--name-only',\s*'-z',\s*rev,\s*'--'/,
      'HEAD 面清单必须由 git ls-tree -r 枚举（rev 缺省值为 HEAD，拿磁盘目录树当 HEAD 面 = 换一把尺子）',
    )
    assert.match(helpers, /face = 'head'/, 'main() 的缺省 face 参数必须与入口一致(head)')
    assert.doesNotMatch(
      helpers,
      /face = 'worktree',/,
      '公共层不得再把磁盘当缺省面(入口显式传面,磁盘只经 --worktree 到达)',
    )
  })

  test('存量棘轮档(2026-10-31,AGENTS §12e):等于基线放行 / 低于基线判红 / 取不到或形状坏判未判定', () => {
    setupFixture({
      target: 'web',
      zhCN: { about: { title: '关于' }, dead: { a: '甲', b: '乙' } },
      codeFiles: { 'apps/web/src/page.tsx': "t('about.title')" },
    })
    const write = (name, body) => {
      const p = path.join(tmpDir, name)
      fs.writeFileSync(p, body, 'utf8')
      return p
    }
    const atBaseline = write('baseline-eq.json', JSON.stringify({ maxDead: { web: 2 } }))
    assert.equal(
      runCli(['--dry-run', '--exit', '1', '--baseline', atBaseline]).status,
      0,
      '死 key 数 == 基线 ⇒ 只拦新增,应 exit 0',
    )
    const belowBaseline = write('baseline-lt.json', JSON.stringify({ maxDead: { web: 1 } }))
    assert.equal(
      runCli(['--dry-run', '--exit', '1', '--baseline', belowBaseline]).status,
      1,
      '死 key 数 > 基线 ⇒ 新增 1 枚,应 exit 1',
    )
    assert.equal(
      runCli(['--dry-run', '--exit', '1', '--baseline', path.join(tmpDir, 'no-such.json')]).status,
      2,
      '基线取不到 ⇒ 未判定 exit 2,不得回落到 0 假装没有存量',
    )
    const broken = write('baseline-broken.json', JSON.stringify({ maxDead: { web: 'x' } }))
    assert.equal(
      runCli(['--dry-run', '--exit', '1', '--baseline', broken]).status,
      2,
      '基线形状坏 ⇒ 未判定 exit 2',
    )
  })

  // ── 静态依赖面锁(2026-11-04 立,run 41786625799 的 i18n-dead-keys 判红形态) ──

  test('S4 扫描器 import 图只许相对路径 + node 内置模块(零 install 的 cert job 必须能加载)', () => {
    // 现场:8-End Consistency Cert 只做 checkout + setup-node(不跑 pnpm install),而
    // rn-carried-keys.mjs / rn-shell-closure.mjs 在模块加载期静态 `import ts from 'typescript'`
    // ⇒ scan-dead-i18n-keys.mjs 连"扫哪个面"都没走到就先 ERR_MODULE_NOT_FOUND,报告里是一段
    // module 解析栈而不是任何死键。判据不是"能不能变绿",而是**加载期不得有第三方依赖**:
    // AST 解析只在 miniapp-taro 承载闭包那一路需要,已改为调用点 createRequire。
    // 本用例把整条相对 import 闭包走一遍,出现任何非内置裸包即判红(将来再有人静态引库当场拦住)。
    const builtins = new Set(builtinModules)
    const seen = new Set()
    const offenders = []
    const visit = (abs) => {
      if (seen.has(abs)) return
      seen.add(abs)
      // 先剥注释/文档块:这些文件里大量注释提到 "from './lib/xxx.mjs'"、"from 'x'" 之类的字样,
      // 不剥会当成真导入(自测自己误判,同 §0.7 的"判据自己先过反例")。
      const text = fs
        .readFileSync(abs, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^[ \t]*(?:\/\/|\/\/\/\/).*$/gm, '')
      const fromRe = /^[ \t]*(?:import|export)\s[\s\S]*?from[ \t]*['"]([^'"]+)['"]/gm
      const bareRe = /^[ \t]*import[ \t]*['"]([^'"]+)['"]/gm
      const specs = [...text.matchAll(fromRe), ...text.matchAll(bareRe)].map((m) => m[1])
      for (const spec of specs) {
        if (spec.startsWith('.')) {
          const rel = path.resolve(path.dirname(abs), spec)
          if (!fs.existsSync(rel)) {
            offenders.push(`${path.relative(REPO_ROOT, abs)} → 相对导入落点不存在:${spec}`)
            continue
          }
          visit(rel)
          continue
        }
        if (spec.startsWith('node:') || builtins.has(spec)) continue
        offenders.push(`${path.relative(REPO_ROOT, abs)} → 加载期第三方依赖:${spec}`)
      }
    }
    visit(SCRIPT_PATH)
    assert.deepEqual(offenders, [], `扫描器加载期不得依赖任何第三方包:\n${offenders.join('\n')}`)
    // 双保险:AST 消费者不得静态导入 typescript;惰性 require 与缓存只允许住在共享加载器。
    for (const rel of ['../lib/rn-carried-keys.mjs', '../lib/rn-shell-closure.mjs']) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8')
      assert.doesNotMatch(
        src,
        /^[ \t]*import\s+ts\s*(?:,|\s)\s*[^\n]*from\s*['"]typescript['"]/m,
        `${rel} 不得在加载期静态取 typescript`,
      )
      assert.match(src, /loadTypeScript\(\)/, `${rel} 必须通过共享惰性加载器取 typescript`)
    }
    const loader = fs.readFileSync(path.resolve(__dirname, '../lib/typescript-module.mjs'), 'utf8')
    assert.match(loader, /requireFromScriptsLib\(\s*'typescript'\s*\)/, '共享加载器必须在调用点 require typescript')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

