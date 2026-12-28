#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 安装器为 CLI 工具,需 console 输出诊断信息 */
/**
 * Git 钩子安装器(2026-11-12 立)。
 *
 * 立因:`G:\IHUI-AI` 实测 `core.hooksPath` 为空、`.git/hooks` 只有 `.sample`,
 *       `.husky/pre-commit` 等钩子**从未生效** —— 486 枚守门全部空转,于是运行期错误:
 *       一次 `git add -A` 把 9038 件生成物(实验沙箱/日志/副本)直接提交进历史,
 *       全程没有任何一道门报警。事后新增的 `check-staged-artifacts.mjs` 若仍装不上,
 *       等于又立一枚空转的门。
 *
 * 做法:把 `core.hooksPath` 指向仓库内受版本管理的 `.husky`(钩子本体就在那儿,
 *       不再复制到 `.git/hooks`,避免"改钩子要改两处"的老问题),并逐枚校验钩子文件在位。
 *       幂等:重复执行只做对账,不改其它 git 配置。
 *
 * 用法:
 *   node scripts/install-git-hooks.mjs           # 安装/对齐(默认)
 *   node scripts/install-git-hooks.mjs --silent  # 静默(供 postinstall 调用)
 *   node scripts/install-git-hooks.mjs --check   # 只对账:装好 exit 0,没装 exit 1
 *
 * 三态:真 0 = 已安装且钩子齐全;真违规 = 未安装/钩子缺失(--check 时 exit 1);
 *       未判定 = 非 git 仓库或 git 不可用(exit 2,不得报绿)。
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const HOOKS_DIR = '.husky'

/** 必须存在的钩子本体(缺一枚就等于该阶段的门全部空转) */
const REQUIRED_HOOKS = [
  'pre-commit',
  'commit-msg',
  'pre-push',
  // 2026-12-04 补:手工 merge 绕开 git-sync-converge 的 assertNoSilentRevert,
  // 58 个 web 文件整份退回旧版的 007692cae 就是这一步漏的。pre-merge-commit 是 git
  // 唯一在"自动合并成功、创建 merge 提交之前"给钩子的位置。
  'pre-merge-commit',
  'post-commit',
  'post-merge',
  'post-checkout',
  'pre-rebase',
  // 2026-12-04 补:reference-transaction 是 git 里唯一能看见 branch ref 被改写的位置,
  // 也是 `--no-verify` 跳不过的那一个。ref 后退闸(reset --hard 旧提交 / branch -f /
  // update-ref 后退)整段住在这里;它若缺位,pre-commit 与 pre-merge-commit 都看不见,
  // "整份取一边"会从这条缝里整条漏过去。此前本清单只列 8 枚,漏了它 —— 换机/新克隆
  // 时该文件缺失不会报错,闸静默失效。
  'reference-transaction',
]

function git(args, opts = {}) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    ...opts,
  }).trim()
}

function isGitRepo() {
  try {
    git(['rev-parse', '--is-inside-work-tree'])
    return true
  } catch {
    return false
  }
}

function main() {
  const args = process.argv.slice(2)
  const checkOnly = args.includes('--check')
  const silent = args.includes('--silent')

  if (!isGitRepo()) {
    // 净面构建场景:生产 deployloop 用 `git archive` 导出源码(无 .git)做 clean-build,
    // 这种目录装不了钩子、也不需要装(钩子供开发者 commit 用,构建产物不需要)。
    // 默认安装模式 ⇒ 静默跳过(exit 0),绝不能 exit 2 —— 否则 pnpm postinstall 整体失败,
    // 拖垮整个净面构建(2026-11-13 实测:web BUILD_ID 卡死在 10-30,横幅改动上不了生产的根因)。
    // --check 对账模式 ⇒ 仍报未判定(exit 2),因为对账语义要求"取不到输入不得报绿"。
    if (checkOnly) {
      console.error('❌ install-git-hooks:当前目录不是 git 工作树 —— 未判定(exit 2)')
      return 2
    }
    if (!silent) {
      console.log('⏭ install-git-hooks:非 git 工作树(净面构建),跳过钩子安装')
    }
    return 0
  }

  const missing = REQUIRED_HOOKS.filter((name) => !existsSync(join(ROOT, HOOKS_DIR, name)))
  if (missing.length > 0) {
    console.error(
      `❌ install-git-hooks:钩子本体缺失 ${missing.join(', ')}(应位于 ${HOOKS_DIR}/)—— 未判定(exit 2)`,
    )
    return 2
  }

  let current = ''
  try {
    current = git(['config', '--get', 'core.hooksPath'])
  } catch {
    current = ''
  }

  if (current === HOOKS_DIR) {
    if (!silent) console.log(`✅ Git 钩子已生效:core.hooksPath=${HOOKS_DIR}(${REQUIRED_HOOKS.length} 枚钩子在位)`)
    return 0
  }

  if (checkOnly) {
    console.error(
      `❌ install-git-hooks:钩子未生效(core.hooksPath=${current || '(空)'},应为 ${HOOKS_DIR})—— 全部门空转中`,
    )
    console.error('   修复:node scripts/install-git-hooks.mjs')
    return 1
  }

  git(['config', 'core.hooksPath', HOOKS_DIR])
  const after = git(['config', '--get', 'core.hooksPath'])
  if (after !== HOOKS_DIR) {
    console.error(`❌ install-git-hooks:写入后回读不一致(${after})—— 未判定(exit 2)`)
    return 2
  }
  if (!silent) {
    console.log(`✅ Git 钩子已安装:core.hooksPath ${current || '(空)'} → ${HOOKS_DIR}`)
  }
  return 0
}

process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
