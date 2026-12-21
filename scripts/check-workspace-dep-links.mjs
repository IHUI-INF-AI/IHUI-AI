#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 78:workspace 依赖"声明即已链接"对账
 *
 * 成因(2026-09-23 生产停摆实测):apps/extension/package.json 声明了
 * `@ihui/design-tokens: workspace:*`,但 node_modules 里没有对应链接 —— AGENTS.md §12e
 * 记过的那类 `pnpm install --filter <包>` 会把链接剪掉。后果不是"本地报个错",而是
 * **部署环连续失败并反复冷却**:deploy 跑 `pnpm -r build`,wxt 在 rollup 阶段报
 * `Rollup failed to resolve import "@ihui/design-tokens"`,4 次重试全红 → web 不再更新
 * → 线上停在旧提交。而 typecheck/lint/单测全都不会知道(TS 走 tsconfig paths,不看链接)。
 *
 * 判据一(声明↔链接):逐个工作空间包 **+ 仓库根包**,取 dependencies/devDependencies/peerDependencies
 * 中所有 `workspace:` 声明,要求 `<包目录>/node_modules/<依赖>` 可解析(根 node_modules 命中也算,
 * 兼容 publicHoist)。existsSync 跟随符号链接,**悬空链接同样判红** —— 那正是本次故障形态。
 *
 * 根包补入判据(2026-11-05 实测):根 `package.json` 声明 `@ihui/eslint-config: workspace:^`,而
 * `node_modules/@ihui` 被剪成**空目录**(真实目录、无条目,非悬挂链接)。旧判据只收 workspace
 * 通配出的 25 个包、不收根包 ⇒ 门报「✅ 25 个包全部已链接」exit 0,而根配置文件
 * `eslint.config.mjs` import `@ihui/eslint-config` 直接 ERR_MODULE_NOT_FOUND ⇒ lint-staged 必红。
 * 同一时刻 `packages/eslint-config/node_modules` 也是空目录(该包无 workspace: 依赖,判据一不管;
 * 外部依赖又被根 publicHoist 命中,判据六也不报)。故本门把根包纳入判据一取样面。
 *
 * 判据二(链接↔内容,2026-09-24 补):根 + 各包的 `node_modules/<dep>` **符号链接**目标必须是
 * 一个真包(有可 parse 的 package.json)。因为 existsSync 对"指向**空目录**的链接"仍返回 true,
 * 而 2026-09-24 的全机门禁停摆正是这一型:`node_modules/typescript`、`node_modules/eslint`
 * 指向 `.pnpm` 里的空目录,`.bin` 只剩 16 项(无 eslint/tsc/vitest/next)⇒ lint-staged 第一步
 * `✖ eslint --fix` 并阻止提交 ⇒ **每次提交都被迫 --no-verify,约 110 道守门对全队同时失效**,
 * 而 git status / typecheck / 其余守门报告全都看不出来。该维度默认只浅扫(根 + 各包
 * `node_modules/` 的直接链接);`--strict` 档额外深扫 `node_modules/.pnpm/<key>/node_modules/`
 * 下的传递链接(含 @scope 两层形态,判据逐字相同,浅/深计数分列)—— 深扫严禁进提交链,
 * 理由见 findGuttedLinks 头注。
 *
 * 用法:
 *   node scripts/check-workspace-dep-links.mjs            # 全量审计(链接完整性只浅扫,不深扫)
 *   node scripts/check-workspace-dep-links.mjs --strict   # 严格档:深扫 .pnpm 传递闭包 + shim 完整性判红(仅 check:all / CI,严禁接进提交链)
 *   node scripts/check-workspace-dep-links.mjs --staged   # 仅审计 package.json 被暂存的包
 *   node scripts/check-workspace-dep-links.mjs --self-test
 *   node scripts/check-workspace-dep-links.mjs --root=<dir>  # 指定仓库根(自测夹具必须显式注入)
 *
 * 2026-10-08(gitRaw 型 B 收尾批)git 出口收口:本文件唯一 git 派生 helper `git()`(唯一调用点
 * 是 --staged 档的暂存清单枚举)迁取材层 scripts/lib/face-reader.mjs 的 `gitRaw`;
 * `const GIT = process.env.GIT_BIN || 'git'` 与 execFileSync import 随之删除。行为面对照:
 *  · 二进制:旧 `process.env.GIT_BIN || 'git'` → 层内 `resolveGitBin() || 'git'` —— GIT_BIN
 *    环境变量是层候选链的第一格(gitdir.mjs GIT_CANDIDATES)且经 --version 验证,env 逃生舱
 *    语义保留;差异:坏 GIT_BIN 值旧码派生必败(→ 警告后按全量),层会试下一候选仍可能找到
 *    可用 git(净收益,二进制解析更稳;'git' PATH 兜底两态同在)。
 *  · `-c safe.directory=*` + `-C <REPO>` 同;stdio 旧 ['ignore','pipe','pipe'](stdin 置 ignore
 *    防 EBUSY)→ 层无 input 态同形;timeout 旧 60s 显式保留({timeout:60_000});
 *    maxBuffer 旧默认 1MB → 层 64MB(放宽,净收益;本调用 stdout 仅文件清单)。
 *  · 失败折值:catch 仍 console.warn 后按全量判定(不静默放行),措辞一字未动;仅 e?.message
 *    换源(execFileSync 原始错误 → 层 Undetermined 消息,含 git stderr 首行)。
 */
import {
  existsSync,
  readdirSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { toPosixPath as toPosix } from './lib/script-utils.mjs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
import { gitRaw } from './lib/face-reader.mjs'
import {
  danglingLinkSkipReason,
  hostLibc,
  loadLockPlatformFace,
} from './lib/pnpm-lock-platform.mjs'
import { makeThunkCasePusher } from './lib/selftest-registrant.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = dirname(HERE)


/** 解析 pnpm-workspace.yaml 的 packages: 列表(支持 * 与 **,忽略 ! 取反项) */
export function parseWorkspacePatterns(yamlText) {
  return yamlText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) =>
      l
        .slice(2)
        .trim()
        .replace(/^['"]|['"]$/g, ''),
    )
    .filter((p) => p && !p.startsWith('!'))
}

/** 从 rootDir 按 pattern 展开候选包目录(只用 readdirSync,不依赖 pnpm) */
export function expandPatterns(rootDir, patterns) {
  const out = new Set()
  const step = (dir, segs) => {
    if (segs.length === 0) {
      if (existsSync(join(dir, 'package.json'))) out.add(dir)
      return
    }
    const [seg, ...rest] = segs
    if (seg === '**') {
      step(dir, rest)
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) step(join(dir, e.name), segs)
      }
      return
    }
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      if (seg === '*' || e.name === seg) step(join(dir, e.name), rest)
    }
  }
  for (const p of patterns) {
    if (p === '.') step(rootDir, [])
    else step(rootDir, p.split('/'))
  }
  return [...out].sort()
}

/** 一个包目录里所有 `workspace:` 协议声明的依赖名 */
export function workspaceDepsOf(pkgJson) {
  const merged = {
    ...(pkgJson.dependencies || {}),
    ...(pkgJson.devDependencies || {}),
    ...(pkgJson.peerDependencies || {}),
  }
  return Object.entries(merged)
    .filter(([, spec]) => typeof spec === 'string' && spec.trim().startsWith('workspace:'))
    .map(([name]) => name)
}

/**
 * 核心判据。rootDir 下没有 node_modules 时返回 null —— 那是"还没装依赖",
 * 不是"装歪了",由调用方显式提示,既不计红也不静默通过。
 */
export function findMissingLinks(rootDir, pkgDirs) {
  if (!existsSync(join(rootDir, 'node_modules'))) return null
  const missing = []
  for (const dir of pkgDirs) {
    let pkgJson
    try {
      pkgJson = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    } catch {
      continue
    }
    for (const dep of workspaceDepsOf(pkgJson)) {
      const parts = dep.split('/')
      const local = join(dir, 'node_modules', ...parts)
      const hoisted = join(rootDir, 'node_modules', ...parts)
      if (existsSync(local) || existsSync(hoisted)) continue
      missing.push({
        pkg: pkgJson.name || toPosix(relative(rootDir, dir)),
        dep,
        expect: toPosix(relative(rootDir, local)),
      })
    }
  }
  return missing
}

/**
 * 根包判据(2026-11-05 空目录事故后补):根 `package.json` 的 `workspace:` 声明也必须有链接。
 *
 * 实测现场:根 `package.json` 声明 `@ihui/eslint-config: workspace:^`,而 `node_modules/@ihui`
 * 是**真实空目录**(0 条目、非悬挂链接)。旧取样面只收 pnpm-workspace.yaml 通配出的
 * 25 个包、不收根包 ⇒ 门报「✅ 25 个包全部已链接」exit 0;实际根配置 `eslint.config.mjs`
 * import `@ihui/eslint-config` 直接 ERR_MODULE_NOT_FOUND ⇒ lint-staged 必红 ⇒ 全队被迫
 * `--no-verify`。故根包单独成一判据:根 node_modules 里缺任一 workspace: 声明即判红。
 *
 * 只查 `workspace:` 协议(非 workspace 的外部依赖由第六维覆盖,避免重复判红)。
 * 根目录没有 node_modules 时返回 null,与 findMissingLinks 同语义(未安装 ≠ 装歪)。
 */
export function findMissingRootLinks(rootDir) {
  if (!existsSync(join(rootDir, 'node_modules'))) return null
  let pkgJson
  try {
    pkgJson = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'))
  } catch {
    return []
  }
  const missing = []
  for (const dep of workspaceDepsOf(pkgJson)) {
    const target = join(rootDir, 'node_modules', ...dep.split('/'))
    if (existsSync(target)) continue
    missing.push({
      pkg: pkgJson.name || '.',
      dep,
      expect: toPosix(relative(rootDir, target)),
    })
  }
  return missing
}

/**
 * 第六维判据(2026-10-21 构建阻断取证后补):**外部依赖(非 workspace: 协议)的声明↔链接**。
 *
 * 成因(当日实测,非推演):commit 55803300de9 把 plugins-data 下沉 packages/shared 时声明了
 * `lucide-react: 1.37.0`,package.json 与 pnpm-lock.yaml 都干净,唯独
 * `packages/shared/node_modules/lucide-react` 没建链 ⇒ `pnpm --filter @ihui/shared build`
 * 13 条 TS2307 exit 2 ⇒ turbo.json `build.dependsOn: ["^build"]` 把 8 端全部顶死。
 * 而本门当时报「✅ 破损 0 条」exit 0 —— 因为判据一只收 `workspace:` 协议声明,
 * 外部 npm 依赖**整族不在取样面内**,断链没有任何器物能看见(实测移走链接后本门仍全绿)。
 *
 * 取样面纪律(避免假阳,逐条有据):
 *  · 只收 dependencies + devDependencies —— 这两族 pnpm 必装;
 *  · **不收 peerDependencies** —— 是否落地取决于 auto-install-peers,拿它判红是拿配置当事实;
 *  · **不收 optionalDependencies** —— 装不上是设计内的,不是破损;
 *  · 跳过 `workspace:`(判据一已覆盖)与 `link:` `file:`(本地协议,不进 .pnpm)。
 *  · `catalog:` 属外部依赖(lockfile 里解成真版本号),必须收 —— 本仓确有使用。
 *
 * 落点纪律(与 missingBins 同一条理由,不重复论证):并发 `pnpm install` 期间链接会半复制态
 * 闪缺,而本门在提交链上是 blocking ⇒ **默认档只报数,`--strict`(check:all / CI)才判红**。
 * 今天真仓基线 = 420 条声明 / 0 条断链。
 */
export function externalDepsOf(pkgJson) {
  const merged = {
    ...(pkgJson.dependencies || {}),
    ...(pkgJson.devDependencies || {}),
  }
  return Object.entries(merged)
    .filter(([, spec]) => {
      if (typeof spec !== 'string') return false
      const s = spec.trim()
      if (s.startsWith('workspace:') || s.startsWith('link:') || s.startsWith('file:')) return false
      return true
    })
    .map(([name]) => name)
}

/**
 * 第六维核心判据。与 findMissingLinks 同构:包内 node_modules 命中或根 node_modules 命中
 * (publicHoist 兼容)即算链接成立;existsSync 跟随符号链接,**悬空链接同样判红**。
 * rootDir 下没有 node_modules 时返回 null(未安装 ≠ 装歪),由调用方显式提示。
 */
export function findMissingExternalLinks(rootDir, pkgDirs) {
  if (!existsSync(join(rootDir, 'node_modules'))) return null
  const missing = []
  let scanned = 0
  for (const dir of pkgDirs) {
    let pkgJson
    try {
      pkgJson = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    } catch {
      continue
    }
    for (const dep of externalDepsOf(pkgJson)) {
      scanned++
      const parts = dep.split('/')
      const local = join(dir, 'node_modules', ...parts)
      const hoisted = join(rootDir, 'node_modules', ...parts)
      if (existsSync(local) || existsSync(hoisted)) continue
      missing.push({
        pkg: pkgJson.name || toPosix(relative(rootDir, dir)),
        dep,
        expect: toPosix(relative(rootDir, local)),
      })
    }
  }
  return { missing, scanned }
}

/**
 * 第二维判据(2026-09-24 全机门禁停摆后补):**"链接在、内容被掏空"**。
 *
 * 为什么既有判据看不见:pnpm 的 `node_modules/<dep>` 是指向 `.pnpm/<pkg>/node_modules/<dep>`
 * 的符号链接,而 `existsSync` 跟随符号链接 —— 只要目标目录**存在**(哪怕是空的)就返回 true。
 * 实测本机 `node_modules/typescript`、`node_modules/eslint` 目标目录条目数 = 0,
 * `node_modules/.bin` 里 eslint/tsc/tsserver/vitest/next 全缺 ⇒ lint-staged 第一步就
 * `✖ eslint --fix` + 「'eslint' 不是内部或外部命令」并阻止提交 ⇒ **每一次提交都只能
 * --no-verify,约 110 道守门对全队同时失效**,而 git status / typecheck 结论 / 守门报告
 * 里没有任何一处能看出这件事。
 *
 * 判据(宁漏不误报):只统计**符号链接**(真目录是 file:/workspace: 直连形态,不参与),
 * 要求目标里有**可 parse 的 package.json**。刻意**不**比 name —— pnpm 的别名安装
 * (`foo@npm:bar`)会在链接名下指向另一个 name 的包,比 name 必产假阳。
 * 两类红点如实分列:`悬空`(目标不存在)/ `掏空`(目标在但无有效清单)。
 *
 * 深扫扩展(2026-09-24 补,`{ deep: true }`):把上面**逐字相同**的判据延伸到
 * `node_modules/.pnpm/<key>/node_modules/*` 的传递符号链接(含 `@scope/*` 两层形态)。
 * 真仓实测:深扫面 10,015 条链接、破损 0、全量约 1.1s —— 成本可接受,今天真仓零红。
 * **落点纪律:深扫只允许挂在 --strict 档(check:all / CI),严禁进入 pre-commit 提交链。**
 * 理由(本仓优先级最高的反面教训):并发 `pnpm install` 正在往 .pnpm 里半复制时,这一维会
 * 一次闪出成百上千条红(浅扫实测也会 0↔113 跳,但浅扫只有 717 条;深扫是 10,015 条量级),
 * 而 78 在提交链上是 blocking ⇒ 恒红门 = 各会话 --no-verify = 其余全部守门作废。
 * 安装中临时键(`_tmp_` / `__tmp__` 形态的 .pnpm 目录)是 pnpm 正在写的中间态,必须跳过并
 * 如实计数 —— 把中间态判成债务就是逼人跳门。浅扫/深扫的扫描面**分列**报告,不得合成一个数,
 * 否则"扫到 0 条判红"的反空扫护栏失去意义。
 */
export function findGuttedLinks(
  rootDir,
  pkgDirs,
  { deep = false, lockFace = null, host = null } = {},
) {
  const nmDirs = [join(rootDir, 'node_modules'), ...pkgDirs.map((d) => join(d, 'node_modules'))]
  const gutted = []
  const missingBins = []
  // 浅扫/深扫计数**分列**返回(见上方落点纪律):合成一个数会让反空扫护栏失去意义
  let scanned = 0
  let deepScanned = 0
  let tmpKeysSkipped = 0
  // 「optional × 平台不匹配」豁免:单源判据在 lib/pnpm-lock-platform.mjs(§0.6,本层不复算)
  let platformSkipped = 0
  const platformSample = []
  const check = (abs, rel, owner, nmDir, name, isDeep = false) => {
    if (isDeep) deepScanned += 1
    else scanned += 1
    if (!existsSync(abs)) {
      if (lockFace && host) {
        const why = danglingLinkSkipReason(abs, lockFace, host, readlinkSync)
        if (why) {
          platformSkipped += 1
          if (platformSample.length < 3) platformSample.push(`${rel} ⇒ ${why}`)
          return
        }
      }
      gutted.push({ kind: '悬空', link: rel, owner })
      return
    }
    let manifest
    try {
      manifest = JSON.parse(readFileSync(join(abs, 'package.json'), 'utf8'))
    } catch {
      gutted.push({ kind: '掏空', link: rel, owner })
      return
    }
    if (typeof manifest.name !== 'string' || !manifest.name) {
      gutted.push({ kind: '掏空', link: rel, owner })
      return
    }
    /**
     * 第三型(2026-09-24 同一场事故的第二个半边,当前**只报数不判红**):包内容完好,
     * 但 `.bin` 里的可执行入口没了 ⇒ 直接跑 `node_modules/eslint/bin/eslint.js --version`
     * 出 v10.8.1,而 lint-staged / `pnpm run typecheck` 通过 PATH 找 `eslint`/`tsc` 仍然
     * 「不是内部或外部命令」。pnpm 在 "Already up to date" 短路时**不会**重建 bin 链接,
     * 所以这一型只有主动对账才看得见。
     *
     * 为什么暂不判红:"每条直接依赖的每个 bin 都必须在 `.bin` 里有 shim" 是不是 pnpm 在本仓
     * 的真实不变量,尚未证明(实测根 + 各包共 119 条缺 shim,其中 apps/api/packages/shared 等
     * 连 `.bin` 目录都不存在)。拿未证明的基线做 blocking = 造一台恒红机 = 各会话合法
     * `--no-verify` 关掉其余全部守门(本仓优先级最高的反面教训)。基线由
     * `pnpm install --force` 重链后的复测确定,证据写在 PROJECT_PLAN 对应票里。
     */
    const bins = manifest.bin
    const names =
      typeof bins === 'string'
        ? [basename(abs)]
        : Array.isArray(bins)
          ? bins.map((b) => (b && typeof b === 'object' && b.name) || '')
          : bins
            ? Object.keys(bins)
            : []
    for (const b of names) {
      if (!b) continue
      // pnpm 只为**该 owner 直接声明的依赖**建 .bin shim;根里 hoist 上来的传递依赖
      // (实测 expo / react-native 就不在根 package.json 里)按定义不该有 shim ——
      // 把它们算进红点就是一台"看起来在报破损、实际在报 pnpm 语义"的假阳机。
      if (!declaredFor(owner).has(name)) continue
      const shim = join(nmDir, '.bin', process.platform === 'win32' ? `${b}.CMD` : b)
      if (!existsSync(shim)) missingBins.push({ link: rel, bin: b, owner })
    }
  }
  const declaredCache = new Map()
  const declaredFor = (owner) => {
    if (declaredCache.has(owner)) return declaredCache.get(owner)
    let set = new Set()
    try {
      const j = JSON.parse(readFileSync(join(rootDir, owner, 'package.json'), 'utf8'))
      set = new Set([
        ...Object.keys(j.dependencies || {}),
        ...Object.keys(j.devDependencies || {}),
        ...Object.keys(j.optionalDependencies || {}),
      ])
    } catch {
      /* owner 没有 package.json(异常形态)⇒ 视为无直接依赖,不据此判红 */
    }
    declaredCache.set(owner, set)
    return set
  }
  const scan = (nm, owner, isDeep = false) => {
    let ents
    try {
      ents = readdirSync(nm, { withFileTypes: true })
    } catch {
      return // 该包没有 node_modules(纯配置包等),不是破损
    }
    for (const e of ents) {
      if (e.name.startsWith('.')) continue // .bin / .pnpm / .modules.yaml 不是"被解析的依赖"
      const abs = join(nm, e.name)
      if (e.isSymbolicLink()) {
        check(abs, toPosix(relative(rootDir, abs)), owner, nm, e.name, isDeep)
      } else if (e.isDirectory() && e.name.startsWith('@')) {
        let sub
        try {
          sub = readdirSync(abs, { withFileTypes: true })
        } catch {
          continue
        }
        for (const s of sub) {
          if (!s.isSymbolicLink()) continue
          check(
            join(abs, s.name),
            toPosix(relative(rootDir, join(abs, s.name))),
            owner,
            nm,
            `${e.name}/${s.name}`,
            isDeep,
          )
        }
      }
    }
  }
  for (const nm of nmDirs) scan(nm, toPosix(relative(rootDir, dirname(nm))) || '.')
  if (deep) {
    // 深扫面:node_modules/.pnpm/<key>/node_modules/* 的传递符号链接(含 @scope 两层形态)。
    // 判据与浅扫逐字相同(scan/check 复用)。owner 记为 `node_modules/.pnpm/<key>`,
    // 该目录下没有 package.json ⇒ declaredFor 为空集 ⇒ 第三维(bin shim)天然不参与深扫 ——
    // .pnpm 内部是传递依赖,按 pnpm 语义本就没有顶层 shim,把它的缺 shim 计进来必假阳。
    const storeDir = join(rootDir, 'node_modules', '.pnpm')
    let keys
    try {
      keys = readdirSync(storeDir, { withFileTypes: true })
    } catch {
      keys = [] // 没有 .pnpm 存储(非 pnpm 布局/未安装):深扫面为 0,如实报数,不报错
    }
    for (const k of keys) {
      if (!k.isDirectory()) continue // lock.yaml / 文件形态
      // `_tmp_` 同时覆盖 `__tmp__`(子串关系):pnpm 安装中的临时键是正在写入的中间态,
      // 判它红 = 逼人 --no-verify;跳过,但计数如实进 tmpKeysSkipped,不静默。
      if (/_tmp_/i.test(k.name)) {
        tmpKeysSkipped += 1
        continue
      }
      scan(join(storeDir, k.name, 'node_modules'), `node_modules/.pnpm/${toPosix(k.name)}`, true)
    }
  }
  return {
    gutted,
    missingBins,
    scanned,
    deepScanned,
    tmpKeysSkipped,
    platformSkipped,
    platformSample,
  }
}

/**
 * 第四维(2026-09-24 立,**判红**):pre-commit 第一步要 spawn 的命令必须解析得到。
 *
 * 为什么单独拿 lint-staged 的命令集做判据(而不是"所有直接依赖的 bin 都要有 shim"):
 * 后者是不是 pnpm 在本仓的真实不变量**尚未证明**(实测 119 条缺 shim,含 apps/api、
 * packages/shared 等连 `.bin` 目录都没有的包),拿未证明的基线做 blocking 等于造恒红机。
 * 而 lint-staged 配置里的命令是**每一次提交必然 spawn** 的 —— 解析不到就是今天这种结局:
 * `✖ eslint --fix` → 「'eslint' 不是内部或外部命令」→ 提交被阻止 → 各会话 --no-verify →
 * 其余约 110 道守门同时对全队失效。这一条不需要任何基线假设。
 *
 * 命令名解析:取命令串首 token;`node`/`pnpm`/`npx`/内建 shell 关键字不参与(它们由 PATH 承载)。
 * 解析面(任一命中即通过):`<root>/node_modules/.bin/<cmd>`(POSIX)或 `<cmd>.CMD`(Windows)、
 * 或全局 PATH(`where`/`which` 命中)。**刻意不把"`node_modules/<cmd>` 包目录在"当作通过** ——
 * 今天这场事故恰恰是"包内容完好、shim 没了":`node_modules/eslint/bin/eslint.js --version`
 * 跑得出 v10.8.1,而 lint-staged 按 PATH 找 `eslint` 仍然报「不是内部或外部命令」。
 */
const NON_SHIMMED_COMMANDS = new Set([
  'node',
  'pnpm',
  'npx',
  'sh',
  'bash',
  'cmd',
  'pwsh',
  'powershell',
  'echo',
  'true',
])

export function lintStagedCommands(pkgJson) {
  const cfg = pkgJson && pkgJson['lint-staged']
  const out = []
  const walk = (v) => {
    if (typeof v === 'string') out.push(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x)
  }
  walk(cfg)
  return out
    .map((cmd) => String(cmd).trim().split(/\s+/)[0])
    .filter((tok) => tok && !NON_SHIMMED_COMMANDS.has(tok) && !tok.startsWith('-'))
}

export function findUnresolvableHookCommands(rootDir, cmds) {
  const bad = []
  for (const cmd of new Set(cmds || [])) {
    const winShim = join(rootDir, 'node_modules', '.bin', `${cmd}.CMD`)
    const posixShim = join(rootDir, 'node_modules', '.bin', cmd)
    if (existsSync(winShim) || existsSync(posixShim)) continue
    // 刻意**不**去问全局 PATH:pre-commit 是在钩子进程环境里跑的,那里的 PATH 与本会话不同。
    // 实测本机全局确实装了 eslint(本会话 `where eslint` 命中),而 10:31 的 hook 日志仍然
    // 「'eslint' 不是内部或外部命令」⇒ 拿全局命中当"能解析"会造出一台在故障现场报绿的假尺子。
    bad.push({ cmd })
  }
  return bad
}

/**
 * 第五维(2026-09-24 独立复核后补):shim **指向的入口文件**必须真的存在。
 *
 * 为什么单独要这一维:第四维只验"`node_modules/.bin/<cmd>(.CMD)` 在不在"。复核用夹具证伪过一型:
 * 包体完好、`.CMD` 完好、但 `bin/eslint.js` 被删 ⇒ 四维全绿,而 lint-staged 一 spawn 就
 * `Cannot find module`。也就是说"入口存在"和"入口可执行"是两件事。
 *
 * 判法刻意保守(宁漏不误报):
 *   · 先读 shim 文本,把 pnpm 的 `%~dp0` / `$basedir` 模板剥成真实相对路径 —— **取全部候选**
 *     而不是第一个:实测 pnpm 的 `.CMD` 里第一个带引号候选是 `"%~dp0\node.exe"`(存在性判定
 *     的分支头),按"第一个命中"来判会让每一道门在正常仓库上恒红(写第一版时就是这样,靠真仓
 *     复跑才暴露)。故:任一候选存在即通过,`node.exe`/`node` 这类宿主不算入口候选。
 *   · 候选都不存在(或 shim 里根本没模板)再查包自己的 `manifest.bin[cmd]` 拼包目录 —— 这条路
 *     不依赖 shim 文本格式;两条路互为兜底。
 *   · **两条路都解析不出来 ⇒ 不判(记 unresolved 如实报数)**。这一条是硬要求:
 *     模板没剥净就让判据"永远解析不出目标"= 上线即恒红 = 各会话跳门 = 其余守门全废。
 */
const SHIM_HOST_BASENAMES = new Set(['node.exe', 'node', 'deno.exe', 'deno', 'bun.exe', 'bun'])

/** 从 shim 文本里抽全部"入口相对路径"候选(Windows `.CMD` 与 POSIX sh 两种模板) */
export function shimEntryCandidates(shimText) {
  const out = []
  const push = (rel) => {
    const clean = String(rel)
      .trim()
      .replace(/^["']+|["']+$/g, '')
    if (!clean) return
    if (SHIM_HOST_BASENAMES.has(basename(clean).toLowerCase())) return
    out.push(clean)
  }
  // pnpm npm-style .CMD: "%~dp0\node.exe"  "%~dp0\..\eslint\bin\eslint.js" %*
  for (const m of shimText.matchAll(/%~?d?p?0%?[\\/]+([^"'()\r\n]+)/g)) push(m[1])
  // POSIX shim: basedir=$(dirname "$(echo "$0" | sed -e 's,\\,/,g')") … "$basedir/../eslint/bin/eslint.js"
  for (const m of shimText.matchAll(/\$basedir[\\/]+([^"'()\r\n]+)/g)) push(m[1])
  return out
}

export function resolveShimEntry(rootDir, cmd) {
  const nmDir = join(rootDir, 'node_modules')
  const shimWin = join(nmDir, '.bin', `${cmd}.CMD`)
  const shimPosix = join(nmDir, '.bin', cmd)
  const shim = existsSync(shimWin) ? shimWin : existsSync(shimPosix) ? shimPosix : null
  if (!shim) return { state: 'no-shim' }
  const binDir = join(nmDir, '.bin')
  // 路径 1:shim 文本(单文件一次读,且是"实际会被执行的那条路径",最贴近真相)
  let text = null
  try {
    text = readFileSync(shim, 'utf8')
  } catch {
    text = null
  }
  const cands = text === null ? [] : shimEntryCandidates(text)
  const resolved = []
  for (const rel of cands) {
    // `%~dp0` / `$basedir` 本身就是 `.bin` 目录,所以候选里的 `..` 已经表达"退出 .bin",
    // 再拼一次 '..' 会多跳一层(第一版就是这么错的:目标算到 node_modules 外面 ⇒ 完好仓库恒红)
    const target = join(binDir, rel.split(/[\\/]/g).join(sep))
    resolved.push(target)
    if (existsSync(target)) return { state: 'ok', via: 'shim', target }
  }
  // 路径 2:包清单的 bin 字段(name→相对路径)。命令名≠包名时靠扫 bin 值找同名键。
  let manifestHit = null
  try {
    for (const e of readdirSync(nmDir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue
      const names = []
      if (e.name.startsWith('@')) {
        try {
          for (const s of readdirSync(join(nmDir, e.name), { withFileTypes: true })) {
            if (s.isSymbolicLink() || s.isDirectory()) names.push(`${e.name}/${s.name}`)
          }
        } catch {
          /* 该 scope 目录读不动:跳过 */
        }
      } else if (e.isSymbolicLink() || e.isDirectory()) names.push(e.name)
      for (const name of names) {
        let man
        try {
          man = JSON.parse(readFileSync(join(nmDir, ...name.split('/'), 'package.json'), 'utf8'))
        } catch {
          continue
        }
        const bins = typeof man.bin === 'string' ? { [man.name || name]: man.bin } : man.bin || {}
        if (!Object.prototype.hasOwnProperty.call(bins, cmd)) continue
        const target = join(nmDir, ...name.split('/'), String(bins[cmd]).replace(/^\.\//, ''))
        if (existsSync(target)) return { state: 'ok', via: 'manifest', target }
        manifestHit = { target, pkg: name }
      }
    }
  } catch {
    /* 根 node_modules 不可读:只能按已有候选下结论 */
  }
  if (manifestHit)
    return { state: 'missing-entry', target: manifestHit.target, pkg: manifestHit.pkg }
  // shim 里有模板但都不存在 ⇒ 入口确实没了;一个模板都没抽到 ⇒ 判不出(不判红)
  if (cands.length) return { state: 'missing-entry', target: resolved[0], pkg: cmd }
  return { state: 'unresolved', shim }
}

/** 返回 { missing, scanned };判据失效一律 exit(1),不返绿灯 */
export function audit({ staged = false, root = REPO, strict = false } = {}) {
  const yamlPath = join(root, 'pnpm-workspace.yaml')
  if (!existsSync(yamlPath)) fail('找不到 pnpm-workspace.yaml,判据无法成立')
  const all = expandPatterns(root, parseWorkspacePatterns(readFileSync(yamlPath, 'utf8')))
  if (all.length === 0) fail('一个 workspace 包都没扫到(patterns 解析失效),不允许报绿灯')

  // 判据一取样面保持 workspace 通配包;根包另有独立判据(见 findMissingRootLinks),
  // 不混入 targets,避免外部依赖/深扫/钩子维度被根包重复取样。
  const targets = all
  let scope = '全量'
  if (staged) {
    // 刻意**不**按暂存集收窄。破损常与"本次提交改了什么"无关:手动删了 node_modules 里
    // 一条链接、他机跑过 pnpm install --filter、清理工具动过依赖树 —— 按 staged 收范围
    // 正好放过这一整类(而它的表现就是部署环恒红)。全量扫 25 个包实测约 1s,成本可忽略。
    let files = null
    try {
      files = gitRaw(['diff', '--cached', '--name-only'], REPO, { timeout: 60_000 })
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    } catch (e) {
      console.warn(`⚠️  git diff --cached 失败(${e?.message}),仍按全量判定 —— 不静默放行`)
    }
    const touched = files
      ? all.filter((d) =>
          new Set(files.map(toPosix)).has(toPosix(relative(root, join(d, 'package.json')))),
        ).length
      : '?'
    scope = `全量(pre-commit 亦不随暂存收窄;暂存触及 ${touched}/${all.length} 个包的 package.json)`
  }

  const missing = findMissingLinks(root, targets)
  if (missing === null) {
    console.log('⚠️  根目录没有 node_modules(依赖未安装)—— 本门无法判定,请先 pnpm install')
    return { missing: [], scanned: targets.length, skipped: true }
  }
  // 根包 workspace: 声明同样必须有链接(2026-11-05 根 node_modules/@ihui 空目录取证)
  const rootMissing = findMissingRootLinks(root)
  if (rootMissing && rootMissing.length) missing.push(...rootMissing)
  // 第六维:外部依赖(非 workspace:)声明↔链接。取样面与落点纪律见 externalDepsOf 头注。
  const ext = findMissingExternalLinks(root, targets)
  if (ext === null) {
    console.log('⚠️  根目录没有 node_modules(依赖未安装)—— 本门无法判定,请先 pnpm install')
    return { missing: [], scanned: targets.length, skipped: true }
  }
  const { missing: missingExternal, scanned: externalScanned } = ext
  const t0 = Date.now()
  // 深扫(.pnpm 传递闭包)只随 --strict 走 —— 落点纪律见 findGuttedLinks 头注:
  // 并发 install 半复制态会闪出成百上千条红,而本门在提交链上是 blocking,
  // 恒红门 = 各会话 --no-verify = 其余全部守门作废。--staged / 默认档行为逐字不变。
  const lockFace = loadLockPlatformFace(root)
  const {
    gutted,
    missingBins = [],
    scanned: linksScanned,
    deepScanned = 0,
    tmpKeysSkipped = 0,
    platformSkipped = 0,
    platformSample = [],
  } = findGuttedLinks(root, targets, {
    deep: strict,
    lockFace,
    host: { platform: process.platform, arch: process.arch, libc: hostLibc() },
  })
  // 第四维(判红):pre-commit 第一步必然 spawn 的命令能不能解析到
  let hookCmds = []
  try {
    hookCmds = lintStagedCommands(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')))
  } catch {
    hookCmds = []
  }
  const hookBad = hookCmds.length === 0 ? [] : findUnresolvableHookCommands(root, hookCmds)
  // 第五维(判红):shim 在,但它指向的入口文件不在 —— 第四维看不见这一型
  const shimBad = []
  let shimUnresolved = 0
  for (const cmd of new Set(hookCmds)) {
    const r = resolveShimEntry(root, cmd)
    if (r.state === 'missing-entry') shimBad.push({ cmd, target: r.target, pkg: r.pkg })
    else if (r.state === 'unresolved') shimUnresolved += 1
  }
  console.log(
    `workspace 依赖链接对账:${scope} / 判定 ${targets.length} 个包 + 根包` +
      (strict
        ? ` | 链接完整性:浅扫 ${linksScanned} 条 / 深扫 ${deepScanned} 条(合计 ${linksScanned + deepScanned} 条;.pnpm 安装中临时键跳过 ${tmpKeysSkipped} 个;平台不匹配的可选变体豁免 ${platformSkipped} 条),破损 ${gutted.length} 条,`
        : ` | 链接完整性:扫 ${linksScanned} 条,破损 ${gutted.length} 条,`) +
      `钩子命令 ${hookCmds.length} 条(解析不到 ${hookBad.length} 条、入口缺失 ${shimBad.length} 条、判不出 ${shimUnresolved} 条)` +
      ` | 外部依赖声明 ${externalScanned} 条,断链 ${missingExternal.length} 条` +
      (strict ? '(严格档判红)' : '(提交链只报数;断链会阻断 turbo build,要判红加 --strict)') +
      `(${Date.now() - t0}ms)`,
  )
  // 豁免必须"量得到",不能静默:放行了多少条、为什么放行、样例是谁,都要现读印出来(§0.3/§0.7)
  if (platformSkipped > 0) {
    console.log(
      `   ℹ️ 「optional × 平台不匹配」豁免 ${platformSkipped} 条 —— pnpm 对 lock 里标 optional 且 os/cpu/libc 排除本机的变体只建链接、不物化 store 目录,` +
        `这是任何平台上的正常终态(判据源 scripts/lib/pnpm-lock-platform.mjs;与门体第一维「拿它判红是拿配置当事实」同一把尺)。样例: ${platformSample.join(' | ')}`,
    )
  }
  if (!lockFace) {
    console.log(
      '   ⚠️ pnpm-lock.yaml 取不到或建档为空 ⇒ 本轮一条也不豁免、全部照旧判红(取不到输入不记绿,也不拿"没判"冒充"判过")',
    )
  }
  if (missingBins.length) {
    // 2026-09-24 取证后的定档:提交链里**只报数**,`--strict`(check:all / CI)才判红。
    // 取证过程(值得留):我一度以为"102 条缺 shim"是未证明的基线、不敢拦人;
    // 直到一轮**完整跑完**的 install 之后复测 = **0 条**,且 25 个包的 `.bin` 全部存在
    // (apps/api 45 项 / web 33 / extension 24 / shared 15 …) —— 说明那 102 条不是"本来就该没有",
    // 而是同一场削损的一部分。但它在并发 install 期间会闪成上百条(实测 0↔113 跳),
    // 而 pre-commit 每天都跑 ⇒ 拿它做 blocking 会在别人装依赖的窗口里把全队逼进 --no-verify
    // (本仓最高反面教训:恒红门=全队关闸)。所以判红放到不在提交链上的严格入口。
    const byOwner = {}
    for (const m of missingBins) byOwner[m.owner] = (byOwner[m.owner] || 0) + 1
    const summary =
      Object.entries(byOwner)
        .slice(0, 6)
        .map(([o, n]) => `${o || '.'}=${n}`)
        .join(' ') +
      (Object.keys(byOwner).length > 6 ? ` …等 ${Object.keys(byOwner).length} 处` : '')
    if (strict) {
      console.error(
        `❌ ${missingBins.length} 条直接依赖声明了 bin 而该处 .bin 无同名 shim(严格模式判红;提交链默认只报数,` +
          `因并发 install 期间会闪红):${summary}`,
      )
      for (const m of missingBins.slice(0, 20))
        console.error(`   [缺可执行入口] ${m.link}  bin: ${m.bin}  ← ${m.owner}`)
      if (missingBins.length > 20) console.error(`   … 另有 ${missingBins.length - 20} 条`)
      console.error('   修复:node scripts/repair-node-bin-links.mjs(根)或全量 pnpm install(包级)。')
    } else {
      console.log(
        `   ℹ️ 另有 ${missingBins.length} 条"声明了 bin 但该处无 shim"(提交链只报数;--strict 判红):${summary}`,
      )
    }
  }
  return {
    missing,
    scanned: targets.length,
    gutted,
    missingBins,
    hookBad,
    shimBad,
    shimUnresolved,
    linksScanned,
    deepScanned,
    tmpKeysSkipped,
    missingExternal,
    externalScanned,
    skipped: false,
  }
}

function fail(msg) {
  console.error(`❌ ${msg}`)
  process.exit(1)
}

function hint() {
  console.error(
    [
      '',
      '  💡 这是"装过但被削掉"或"改了 package.json 没重装",不是代码写错。',
      '     修复:跑 **全量** `pnpm install`(不带 --filter)。',
      '     AGENTS.md §12e:`pnpm install --filter <包>` 会剪掉根 node_modules 的链接,',
      '     曾让 lint-staged 消失、109 道守门全废;本仓 workspace 依赖变更一律全量安装。',
      '     为什么本地看不出来:typecheck 走 tsconfig paths,不看 node_modules;',
      '     只有 vite/rollup 真打包时才 `failed to resolve import` —— 也就是部署环。',
      '     2026-09-24 新增的第二型(比"声明未链接"更隐蔽):链接**在**、目标目录却被**掏空**',
      '     (.pnpm/<pkg>/node_modules/<dep> 变成空目录)—— existsSync 仍返回 true,所以旧判据',
      '     恒绿,而 eslint/tsc 已从 node_modules/.bin 消失 ⇒ lint-staged 失败、每次提交被迫',
      '     --no-verify、约 110 道守门对全队同时失效。修复同样是全量 `pnpm install`,',
      '     恢复判据必须实测:`node_modules/.bin/eslint --version` 与 `tsc --version` 都出版本号。',
      '     ⚠️ 只补内容不够:bin shim 要 **`pnpm install --frozen-lockfile --force`** 才会重建',
      '     (实测 2026-09-24 11:22:56,.CMD shim 正是这一条命令写回来的;普通 `pnpm install`',
      '     与不带 --force 的重跑都只回 "Already up to date",shim 一个都不补)。',
      '     本门对"命令解析不到"判红,对"某包声明 bin 但该处无 shim"只报数(后者不等于坏:',
      '     apps/api 无自身 .bin 而 typecheck 仍经根 .bin 通过 —— 拿未证明的基线拦人=恒红机)。',
      '     单独复验:node scripts/check-workspace-dep-links.mjs',
      '     自检:node scripts/check-workspace-dep-links.mjs --self-test',
      '     紧急跳过(不推荐):HUSKY_SKIP_WORKSPACE_DEP_LINKS=1 git commit ...',
      '',
    ].join('\n'),
  )
}

function run(argv) {
  if (argv.includes('--self-test')) return selfTest()
  // --root 供自测夹具显式注入(教训:自测只改 cwd 会静默扫真仓,产出"看起来全绿"的空转结果)
  const rootArg = argv.find((a) => a.startsWith('--root='))
  const root = rootArg ? rootArg.slice('--root='.length) : REPO
  // --strict:把"声明了 bin 但该处无 shim"计入退出码,并**开启第二维深扫**(.pnpm 传递闭包)。
  // 两者同理,故共用一档:都只在不在提交链上的严格入口(check:all / CI)执行 ——
  // 并发 install 期间这些维度会闪出上百~上千项(实测浅扫也会 0↔113),
  // 而在提交链上拦人 = 各会话 --no-verify = 其余约 110 道守门同时被跳过。
  const strict = argv.includes('--strict')
  const {
    missing,
    scanned,
    gutted = [],
    missingBins = [],
    hookBad = [],
    shimBad = [],
    shimUnresolved = 0,
    linksScanned = 0,
    deepScanned = 0,
    tmpKeysSkipped = 0,
    missingExternal = [],
    skipped,
  } = audit({
    staged: argv.includes('--staged'),
    root,
    strict,
  })
  const redBins = strict ? missingBins.length : 0
  // 第六维同 missingBins 一条理由:并发 install 半复制态会闪缺,提交链上拦人 = 全队 --no-verify。
  const redExternal = strict ? missingExternal.length : 0
  // exit 0 → **exit 2**(2026-09-27,G-268 同批):这一支上面刚打印了"本门无法判定",
  // 却回 exit 0 —— 文档与代码分歧的方向恰好造出**假归因**:safe-commit 的差分拿基线面(隔离
  // 检出里没有 node_modules)与本面对照,一面恒绿、一面按磁盘红 ⇒ 判成"这枚提交引入了红"。
  // 与本仓"取不到判无法判定、不记为通过"的约定对齐(守门 94/103/118 同一条),并让归因层
  // 看见 exit 2 就走"未判定"档(见 lib/commit-gate-attribution.mjs 态①b)。
  if (skipped) return 2
  // 反假绿:一条链接都没扫到 = 判据没跑到东西,绝不记绿(与"扫不到包必须红"同族)。
  // 默认档 deepScanned 恒为 0,故本判据与改前逐字等值;strict 档浅/深任一有链接即算扫到。
  if (linksScanned + deepScanned === 0) {
    console.error('❌ 扫到 0 条 node_modules 链接 —— 判据无从成立,不允许报绿(先确认依赖已安装)')
    return 1
  }
  if (
    missing.length === 0 &&
    gutted.length === 0 &&
    redBins === 0 &&
    redExternal === 0 &&
    hookBad.length === 0 &&
    shimBad.length === 0
  ) {
    console.log(
      `✅ ${scanned} 个包 + 根包声明的 workspace 依赖均已链接,` +
        (strict
          ? `浅扫 ${linksScanned} 条 / 深扫 ${deepScanned} 条(.pnpm 临时键跳过 ${tmpKeysSkipped} 个)链接目标内容完好,`
          : `${linksScanned} 条链接目标内容完好,`) +
        `钩子命令全部可解析且入口在位` +
        (shimUnresolved ? `(另有 ${shimUnresolved} 条 shim 模板解析不出目标,不判红)` : '') +
        (strict
          ? `,直接依赖声明的 bin 均有 shim`
          : `(shim 完整性现测 ${missingBins.length} 条缺失,只报数;要判红加 --strict)`),
    )
    return 0
  }
  if (missing.length) {
    console.error(`❌ ${missing.length} 处声明了 workspace 依赖,但 node_modules 里解析不到:`)
    for (const m of missing) console.error(`   ${m.pkg}  缺 ${m.dep}\n      期望 ${m.expect}`)
  }
  if (gutted.length) {
    const byKind = {}
    for (const x of gutted) byKind[x.kind] = (byKind[x.kind] || 0) + 1
    console.error(
      `❌ ${gutted.length} 条链接目标内容不成立(${Object.entries(byKind)
        .map(([k, v]) => `${k} ${v}`)
        .join(' / ')})—— existsSync 对"指向空目录的链接"仍返回 true,所以这一类旧判据看不见:`,
    )
    for (const x of gutted.slice(0, 25)) console.error(`   [${x.kind}] ${x.link}  ← ${x.owner}`)
    if (gutted.length > 25) console.error(`   … 另有 ${gutted.length - 25} 条`)
    if (strict) {
      const deepHits = gutted.filter((x) => x.link.includes('/.pnpm/')).length
      console.error(
        `   （口径:浅扫面 ${linksScanned} 条 / 深扫面 ${deepScanned} 条分列;红点中深扫面 ${deepHits} 条、浅扫面 ${gutted.length - deepHits} 条）`,
      )
    }
    console.error('   ⚠️ 若此刻有并发 `pnpm install` 在跑,这类红会在装完后自行消失(半复制态)。')
    console.error(
      '      正确反应是**等一等再复跑本门**,不是 --no-verify(那会连带跳过其余全部守门)。',
    )
  }
  if (hookBad.length) {
    console.error(
      `❌ ${hookBad.length} 条 pre-commit 第一步必然 spawn 的 lint-staged 命令解析不到(根 node_modules/.bin 里没有 shim):`,
    )
    for (const x of hookBad)
      console.error(`   [命令不可解析] ${x.cmd}  ⇒ lint-staged 报「'${x.cmd}' 不是内部或外部命令」`)
    console.error('   ⇒ 每一次提交都被迫 --no-verify ⇒ 其余全部守门同时对全队失效。')
  }
  if (shimBad.length) {
    console.error(
      `❌ ${shimBad.length} 条钩子命令的 shim **在位**,但它指向的入口文件不存在(第四维只看 shim 存不存在,看不见这一型):`,
    )
    for (const x of shimBad)
      console.error(`   [入口缺失] ${x.cmd} → ${x.target}${x.pkg ? `  ← ${x.pkg}` : ''}`)
    console.error(
      '   ⇒ lint-staged 能 spawn 到命令,随即 `Cannot find module` —— 症状与"没有 shim"不同,修复动作也不同。',
    )
  }
  if (missingExternal.length) {
    const w = strict ? console.error : console.log
    w(
      strict
        ? `❌ ${missingExternal.length} 处声明了外部(非 workspace:)依赖,但 node_modules 里解析不到:`
        : `⚠️  ${missingExternal.length} 处声明了外部(非 workspace:)依赖,但 node_modules 里解析不到(提交链只报数;要判红加 --strict):`,
    )
    for (const m of missingExternal.slice(0, 25))
      w(`   ${m.pkg}  缺 ${m.dep}\n      期望 ${m.expect}`)
    if (missingExternal.length > 25) w(`   … 另有 ${missingExternal.length - 25} 条`)
    w(
      `   ⇒ 这一型不报在 typecheck 里(TS2307 只在真 build 时才炸):它让 \`pnpm -r build\` 直接失败,` +
        `并经 turbo \`dependsOn: ["^build"]\` 级联打挂全部下游端 —— 2026-10-21 的 lucide-react 断链即此型,当时 8 端全挂而本门全绿。`,
    )
    w('   修复:跑**全量** `pnpm install`(不带 --filter)。')
  }
  hint()
  return 1
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed')
}

/** 自建夹具跑真判据;每一步都断言夹具非空,防"扫了个空"式假绿 */
function selfTest() {
  const root = mkScratch('ihui-dep-link-')
  const cases = []
  const t = makeThunkCasePusher(cases)
  try {
    mkdirSync(join(root, 'packages', 'aa'), { recursive: true })
    mkdirSync(join(root, 'apps', 'bb'), { recursive: true })
    writeFileSync(join(root, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n  - 'packages/*'\n")
    writeFileSync(
      join(root, 'packages', 'aa', 'package.json'),
      JSON.stringify({ name: '@ihui/aa' }),
    )
    writeFileSync(
      join(root, 'apps', 'bb', 'package.json'),
      JSON.stringify({ name: '@ihui/bb', dependencies: { '@ihui/aa': 'workspace:*' } }),
    )
    // 根包夹具:根 package.json 同样可声明 workspace: 依赖(2026-11-05 根包盲区回归用)
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ name: 'root-fixture', devDependencies: { '@ihui/aa': 'workspace:*' } }),
    )

    const pats = parseWorkspacePatterns(readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8'))
    t('patterns 解析出 2 条', () => assert(pats.length === 2, `got ${pats.length}`))
    const dirs = expandPatterns(root, pats)
    t('展开出 2 个包目录(夹具非空)', () => assert(dirs.length === 2, `got ${dirs.length}`))
    t('无 node_modules → null(不是空清单)', () =>
      assert(findMissingLinks(join(root, 'nope'), dirs) === null, 'expected null'),
    )
    t('声明未链接 → 判红并点名包与依赖', () => {
      mkdirSync(join(root, 'node_modules'), { recursive: true })
      const m = findMissingLinks(root, dirs)
      assert(m.length === 1, `expected 1 missing, got ${m.length}`)
      assert(m[0].dep === '@ihui/aa' && m[0].pkg === '@ihui/bb', `got ${JSON.stringify(m[0])}`)
    })
    t('嵌套目录缺失(悬空形态)仍判红', () => {
      mkdirSync(join(root, 'apps', 'bb', 'node_modules', '@ihui'), { recursive: true })
      const m = findMissingLinks(root, dirs)
      assert(m.length === 1, `@ihui 目录存在但 aa 缺失,应判红, got ${m.length}`)
    })
    t('补上链接 → 归零', () => {
      mkdirSync(join(root, 'apps', 'bb', 'node_modules', '@ihui', 'aa'), { recursive: true })
      assert(findMissingLinks(root, dirs).length === 0, 'expected 0')
    })
    t('链接被删 → 再判红(可反复检出)', () => {
      rmSync(join(root, 'apps', 'bb', 'node_modules', '@ihui', 'aa'), {
        recursive: true,
        force: true,
      })
      assert(findMissingLinks(root, dirs).length === 1, 'expected 1')
    })
    t('夹具内先造一条完好链接(供链接完整性判据取正反对照)', () => {
      mkdirSync(join(root, 'apps', 'bb', 'node_modules', '@ihui'), { recursive: true })
      mkdirSync(join(root, 'apps', 'bb', 'node_modules', '@ihui', 'aa'), { recursive: true })
      writeFileSync(
        join(root, 'apps', 'bb', 'node_modules', '@ihui', 'aa', 'package.json'),
        JSON.stringify({ name: '@ihui/aa' }),
      )
      assert(findMissingLinks(root, dirs).length === 0, '夹具链接未生效')
    })
    // 2026-11-05:根包不进取样面 ⇒ 根链接被剪成空目录也报绿。以下三条钉住新判据。
    t('根包声明 workspace 依赖、根 node_modules 无该链接 → 判红(旧取样面盲区)', () => {
      const m = findMissingRootLinks(root)
      assert(m.length === 1, `expected 1(root only), got ${m.length}: ${JSON.stringify(m)}`)
      assert(
        m[0].pkg === 'root-fixture' && m[0].dep === '@ihui/aa',
        `got ${JSON.stringify(m[0])}`,
      )
    })
    t('补上根链接 → 归零(现状修复后必绿)', () => {
      mkdirSync(join(root, 'node_modules', '@ihui', 'aa'), { recursive: true })
      writeFileSync(
        join(root, 'node_modules', '@ihui', 'aa', 'package.json'),
        JSON.stringify({ name: '@ihui/aa' }),
      )
      assert(findMissingRootLinks(root).length === 0, 'expected 0')
    })
    t('清空根链接目录(= 实测故障形态)→ 再判红', () => {
      rmSync(join(root, 'node_modules', '@ihui', 'aa'), { recursive: true, force: true })
      assert(findMissingRootLinks(root).length === 1, 'expected 1')
    })
    /**
     * 2026-09-24 新维度:**"链接在、目标被掏空"** 必须判红。
     * 夹具刻意用符号链接(与 pnpm 布局同形态),并同时钉住"existsSync 对空目标返回 true"
     * 这一尺子前提 —— 否则这条用例会随平台语义变化静默失效。
     */
    t('掏空/悬空链接必须判红,且 existsSync 对掏空仍为 true(旧判据为何失明)', () => {
      const store = join(root, '.pnpm-fixture')
      mkdirSync(join(store, 'typescript@5.9.0', 'node_modules', 'typescript'), { recursive: true })
      writeFileSync(
        join(store, 'typescript@5.9.0', 'node_modules', 'typescript', 'package.json'),
        JSON.stringify({ name: 'typescript', version: '5.9.0' }),
      )
      mkdirSync(join(store, 'eslint@10.8.1', 'node_modules', 'eslint'), { recursive: true }) // 空目录 = 被掏空
      const nm = join(root, 'node_modules')
      mkdirSync(join(nm, '@scope'), { recursive: true })
      const link = (target, name) => {
        const abs = join(nm, name)
        try {
          rmSync(abs, { recursive: true, force: true })
        } catch {
          /* 首次不存在 */
        }
        try {
          symlinkSync(target, abs, 'dir')
          return true
        } catch {
          return false // Windows 无符号链接权限 ⇒ 由下一条用例显式报告
        }
      }
      const okA = link(join(store, 'typescript@5.9.0', 'node_modules', 'typescript'), 'typescript')
      const okB = link(join(store, 'eslint@10.8.1', 'node_modules', 'eslint'), 'eslint')
      const okC = link(join(store, 'nope@1.0.0', 'node_modules', 'nope'), 'dangling-pkg')
      const okD = link(join(store, 'typescript@5.9.0', 'node_modules', 'typescript'), '@scope/real')
      const okE = link(join(store, 'eslint@10.8.1', 'node_modules', 'eslint'), '@scope/aliased')
      assert(okA && okB && okC && okD && okE, '本机无法创建符号链接,链接完整性判据未被真正验证')
      const emptyTarget = join(nm, 'eslint')
      assert(
        existsSync(emptyTarget),
        '前提不成立:existsSync 对掏空目标应返回 true(这正是旧判据失明的原因)',
      )
      const { gutted, scanned } = findGuttedLinks(root, dirs)
      assert(scanned === 5, `夹具应扫到 5 条链接(真目录不参与,只数符号链接), got ${scanned}`)
      const names = gutted.map((x) => x.link).sort()
      assert(
        JSON.stringify(names) ===
          JSON.stringify([
            'node_modules/@scope/aliased',
            'node_modules/dangling-pkg',
            'node_modules/eslint',
          ]),
        `掏空/悬空清单不对: ${names.join(',')}`,
      )
      assert(
        gutted.find((x) => x.link === 'node_modules/eslint').kind === '掏空' &&
          gutted.find((x) => x.link === 'node_modules/dangling-pkg').kind === '悬空',
        '两类红点必须分列(掏空=目标在但无有效清单;悬空=目标不存在)',
      )
      const t = gutted.find((x) => x.link === 'node_modules/@scope/aliased')
      assert(t && t.owner === '.', `scoped 包归属应记为仓库根('.'), got ${t && t.owner}`)
      assert(
        !names.includes('node_modules/typescript') && !names.includes('node_modules/@scope/real'),
        '完好链接不得判红',
      )
    })
    /**
     * 第三型(仅报数)与第四型(判红)都得有双向证明。第四型是 2026-09-24 那场停摆的
     * **直接指纹**:内容完好但 `.bin` 里没有 shim ⇒ lint-staged 第一步就炸,
     * 而"包目录存在"这种判断会当场报绿(尺子必须在故障现场报红)。
     */
    t(
      '第三型"声明 bin 但无 shim"只进 missingBins 不计红,补 shim 后归零;hoist 传递依赖不得算',
      () => {
        const nm = join(root, 'node_modules')
        const store = join(root, '.pnpm-fixture2')
        const mkPkg = (name, bin) => {
          mkdirSync(join(store, `${name}@1.0.0`, 'node_modules', name), { recursive: true })
          writeFileSync(
            join(store, `${name}@1.0.0`, 'node_modules', name, 'package.json'),
            JSON.stringify({ name, bin }),
          )
          try {
            symlinkSync(join(store, `${name}@1.0.0`, 'node_modules', name), join(nm, name), 'dir')
          } catch {
            assert(false, '本机无法创建符号链接,第三型未被真正验证')
          }
        }
        writeFileSync(
          join(root, 'package.json'),
          JSON.stringify({ name: 'fixture-root', dependencies: { mytool: '1.0.0' } }),
        )
        mkPkg('mytool', { mytool: './cli.js' }) // 直接声明 ⇒ 应有 shim
        mkPkg('hoisted', { hoisted: './cli.js' }) // 未声明(根里 hoist 上来的传递依赖)⇒ 按 pnpm 语义不该有 shim
        const r1 = findGuttedLinks(root, dirs)
        assert(
          r1.gutted.every((x) => x.link !== 'node_modules/mytool'),
          '声明 bin 无 shim 不得进 gutted(未证明的基线不拦人)',
        )
        assert(
          r1.missingBins.some((x) => x.link === 'node_modules/mytool' && x.bin === 'mytool'),
          `missingBins 应点名 mytool, got ${JSON.stringify(r1.missingBins)}`,
        )
        assert(
          !r1.missingBins.some((x) => x.link === 'node_modules/hoisted'),
          'hoist 的传递依赖被算进红点 = 假阳机(真仓实测 expo / react-native 正是这一型,不在根 package.json 里)',
        )
        mkdirSync(join(nm, '.bin'), { recursive: true })
        writeFileSync(
          join(nm, '.bin', process.platform === 'win32' ? 'mytool.CMD' : 'mytool'),
          '@ECHO off\n',
        )
        const r2 = findGuttedLinks(root, dirs)
        assert(
          !r2.missingBins.some((x) => x.link === 'node_modules/mytool'),
          '补上 shim 后必须归零(否则该维度是单向断言)',
        )
        rmSync(join(nm, 'mytool'), { recursive: true, force: true })
        rmSync(join(nm, 'hoisted'), { recursive: true, force: true })
        rmSync(join(nm, '.bin', process.platform === 'win32' ? 'mytool.CMD' : 'mytool'), {
          force: true,
        })
        rmSync(join(root, 'package.json'), { force: true })
      },
    )
    t(
      'lintStagedCommands:字符串/数组/嵌套对象三种形态都要提出命令名,且 node/pnpm 首 token 不算',
      () => {
        const cmds = lintStagedCommands({
          'lint-staged': {
            '*.ts': 'eslint --fix',
            '*.js': ['prettier --write', 'node scripts/own-check.mjs'],
            '*.{css,md}': { commands: ['prettier --write'], packageManager: 'pnpm exec' },
          },
        })
        assert(
          cmds.includes('eslint') && cmds.includes('prettier'),
          `漏提命令名: ${cmds.join(',')}`,
        )
        assert(!cmds.includes('node'), '`node x.mjs` 的命令名应是 node 本身以外 ⇒ 不参与 shim 对账')
        assert(!cmds.includes('pnpm'), 'pnpm exec 由 PATH 承载,不要求 .bin shim')
        assert(new Set(cmds).size <= 3, `去重前应≤3 种命令, got ${cmds.join(',')}`)
        assert(lintStagedCommands({}).length === 0, '无 lint-staged 配置应返回空集(不得凭猜测判红)')
      },
    )
    t('第四型判红双向:命令无 shim 必红,补 shim 必绿;且"包目录在而 shim 没了"不得算绿', () => {
      const h = mkScratch('ihui-hook-cmd-')
      try {
        mkdirSync(join(h, 'node_modules', '.bin'), { recursive: true })
        mkdirSync(join(h, 'node_modules', 'eslint', 'node_modules'), { recursive: true })
        writeFileSync(
          join(h, 'node_modules', 'eslint', 'package.json'),
          JSON.stringify({ name: 'eslint' }),
        )
        const bad = findUnresolvableHookCommands(h, ['eslint', 'prettier'])
        assert(
          bad.length === 2 && bad.every((x) => ['eslint', 'prettier'].includes(x.cmd)),
          `包内容在、shim 没了必须判红(这正是 2026-09-24 的现场), got ${JSON.stringify(bad)}`,
        )
        writeFileSync(
          join(h, 'node_modules', '.bin', process.platform === 'win32' ? 'eslint.CMD' : 'eslint'),
          '@ECHO off\n',
        )
        const after = findUnresolvableHookCommands(h, ['eslint', 'prettier'])
        assert(
          after.length === 1 && after[0].cmd === 'prettier',
          `补一个 shim 只应消一个红, got ${JSON.stringify(after)}`,
        )
        assert(findUnresolvableHookCommands(h, []).length === 0, '空命令集不得凭空造红')
      } finally {
        rmScratch(h)
      }
    })
    /**
     * 第五维(入口文件在不在)三段可逆对照。**中间那段"正常 shim 必须判绿"是本用例的全部意义**:
     * pnpm 的 .CMD 里第一个带引号候选是 `"%~dp0\node.exe"`(存在性分支头),第一版判据按"第一个
     * 命中"取值,于是在**完好仓库**上把 eslint 判成入口缺失 —— 一道恒红门。写判据的人自己踩的坑,
     * 必须由反向对照钉住,而不是靠"跑真仓看看"(真仓跑了才知道,但那时已经提交出去了)。
     */
    t(
      '第五维双向:shim 在而入口文件被删必红;pnpm 正常 %~dp0 模板(首个候选是 node.exe)必须判绿',
      () => {
        const h = mkScratch('ihui-shim-entry-')
        try {
          const nm = join(h, 'node_modules')
          const store = join(h, '.pnpm-fixture4')
          mkdirSync(join(store, 'mytool@1.0.0', 'node_modules', 'mytool', 'bin'), {
            recursive: true,
          })
          mkdirSync(nm, { recursive: true })
          mkdirSync(join(nm, '.bin'), { recursive: true })
          writeFileSync(
            join(store, 'mytool@1.0.0', 'node_modules', 'mytool', 'package.json'),
            JSON.stringify({ name: 'mytool', bin: { mytool: './bin/tool.js' } }),
          )
          writeFileSync(
            join(store, 'mytool@1.0.0', 'node_modules', 'mytool', 'bin', 'tool.js'),
            '//\n',
          )
          try {
            symlinkSync(
              join(store, 'mytool@1.0.0', 'node_modules', 'mytool'),
              join(nm, 'mytool'),
              'dir',
            )
          } catch {
            assert(false, '本机无法创建符号链接,第五维未被真正验证')
          }
          // 逐字照抄 pnpm 生成的 .CMD 骨架(第一候选 = %~dp0\node.exe)
          const cmd = process.platform === 'win32' ? 'mytool.CMD' : 'mytool'
          const shimPath = join(nm, '.bin', cmd)
          writeFileSync(
            shimPath,
            '@ECHO off\r\n' +
              '@IF EXIST "%~dp0\\node.exe" (\r\n' +
              '  "%~dp0\\node.exe"  "%~dp0\\..\\mytool\\bin\\tool.js" %*\r\n' +
              ') ELSE (\r\n' +
              '  @SET PATHEXT=%PATHEXT:;.JS;=;%\r\n' +
              '  node  "%~dp0\\..\\mytool\\bin\\tool.js" %*\r\n' +
              ')\r\n',
          )
          const ok = resolveShimEntry(h, 'mytool')
          assert(
            ok.state === 'ok',
            `正常 pnpm shim 必须判绿(否则本门在完好仓库上恒红), got ${JSON.stringify(ok)}`,
          )
          assert(
            shimEntryCandidates(readFileSync(shimPath, 'utf8')).every(
              (c) => !/node\.exe$/i.test(c),
            ),
            'node.exe 不得算入口候选',
          )
          rmSync(join(store, 'mytool@1.0.0', 'node_modules', 'mytool', 'bin', 'tool.js'), {
            force: true,
          })
          const bad = resolveShimEntry(h, 'mytool')
          assert(bad.state === 'missing-entry', `删掉入口文件必须判红, got ${bad.state}`)
          // 无 shim ⇒ 交给第四维,本维不重复计红
          rmSync(shimPath, { force: true })
          assert(resolveShimEntry(h, 'mytool').state === 'no-shim', '没有 shim 应判 no-shim')
          // 无模板 **且** 清单也认领不到这个命令 ⇒ 才算"判不出"(绝不冒红)。
          // 反过来:清单能认领到 bin 时,即使 shim 文本没模板也照样判得准 —— 两条路互为兜底。
          mkdirSync(join(nm, '.bin'), { recursive: true })
          writeFileSync(join(nm, '.bin', cmd), '@ECHO off\r\n@CALL some-weird-launcher\r\n')
          assert(
            resolveShimEntry(h, 'mytool').state === 'missing-entry',
            'shim 无模板但清单认领得到 ⇒ 仍应按清单判(入口此时确实不在)',
          )
          writeFileSync(join(nm, '.bin', 'weird.CMD'), '@ECHO off\r\n@CALL some-weird-launcher\r\n')
          assert(
            resolveShimEntry(h, 'weird').state === 'unresolved',
            '两条路都探不到必须判"判不出"而非红',
          )
          rmSync(join(nm, '.bin', 'weird.CMD'), { force: true })
        } finally {
          rmScratch(h)
        }
      },
    )
    t('第五维端到端:shim 在、入口没了 ⇒ run() 必 exit 1,恢复入口必归零(不靠单元层自证)', () => {
      const h = mkScratch('ihui-shim-e2e-')
      try {
        mkdirSync(join(h, 'packages', 'aa'), { recursive: true })
        writeFileSync(join(h, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n")
        writeFileSync(
          join(h, 'packages', 'aa', 'package.json'),
          JSON.stringify({ name: '@ihui/aa' }),
        )
        writeFileSync(
          join(h, 'package.json'),
          JSON.stringify({
            name: 'e2e-root',
            dependencies: { mytool: '1.0.0' },
            'lint-staged': { '*.ts': 'mytool --fix' },
          }),
        )
        const store = join(h, '.pnpm-fixture5')
        const pkg = join(store, 'mytool@1.0.0', 'node_modules', 'mytool')
        mkdirSync(join(pkg, 'bin'), { recursive: true })
        mkdirSync(join(h, 'node_modules', '.bin'), { recursive: true })
        writeFileSync(
          join(pkg, 'package.json'),
          JSON.stringify({ name: 'mytool', bin: { mytool: './bin/tool.js' } }),
        )
        writeFileSync(join(pkg, 'bin', 'tool.js'), '//\n')
        // 必须走符号链接:findGuttedLinks 只把链接算作"扫到的一条",真目录不参与 ——
        // 用目录搭夹具会让 scanned=0,run() 在"空扫必须红"那一道就 exit 1,本用例就变成自证。
        try {
          symlinkSync(pkg, join(h, 'node_modules', 'mytool'), 'dir')
        } catch {
          assert(false, '本机无法创建符号链接,第五维端到端未被真正验证')
        }
        writeFileSync(
          join(h, 'node_modules', '.bin', 'mytool'),
          '#!/bin/sh\nexec node "$basedir/../mytool/bin/tool.js" "$@"\n',
        )
        const cands = shimEntryCandidates(
          readFileSync(join(h, 'node_modules', '.bin', 'mytool'), 'utf8'),
        )
        assert(
          cands.length === 1 && cands[0].includes('tool.js'),
          `POSIX $basedir 模板应抽出 1 条候选, got ${JSON.stringify(cands)}`,
        )
        assert(run([`--root=${h}`]) === 0, '完好夹具必须绿(否则下面判红无从证明是入口造成的)')
        rmSync(join(pkg, 'bin', 'tool.js'), { force: true })
        assert(run([`--root=${h}`]) === 1, 'shim 在而入口被删必须红(第四维看不见这一型)')
        writeFileSync(join(pkg, 'bin', 'tool.js'), '//\n')
        assert(run([`--root=${h}`]) === 0, '恢复入口必须归零(单向断言不算证明)')
      } finally {
        rmScratch(h)
      }
    })
    t('一条链接都扫不到 ⇒ 判据失效必须红(不许空扫报绿)', () => {
      rmSync(join(root, 'node_modules'), { recursive: true, force: true })
      rmSync(join(root, 'apps', 'bb', 'node_modules'), { recursive: true, force: true })
      mkdirSync(join(root, 'node_modules'), { recursive: true }) // 目录在、链接为 0 条 = "空扫"形态
      // 刻意先把 bb 的 workspace 声明摘掉:否则 exit 1 可能来自"声明未链接"而不是本用例要证的
      // "空扫",断言就变成恒真(自写脚本最容易骗自己的形态)。
      writeFileSync(
        join(root, 'apps', 'bb', 'package.json'),
        JSON.stringify({ name: '@ihui/bb', dependencies: { react: '^19.0.0' } }),
      )
      const { gutted, scanned } = findGuttedLinks(root, dirs)
      assert(gutted.length === 0 && scanned === 0, `夹具未清空: scanned=${scanned}`)
      assert(
        findMissingLinks(root, dirs).length === 0,
        '夹具里 missing 应为 0,否则本用例会因别的原因变红',
      )
      // run() 只"返回退出码"(process.exit 在 isDirectRun 出口层),所以断言取返回值
      const code = run([`--root=${root}`])
      assert(code === 1, `scanned=0 时 run() 应返回 1, got ${code}`)
    })
    t(
      '--strict 开关是**双向**的:同一夹具默认 exit 0、加 --strict 必 exit 1(缺一半就是空开关)',
      () => {
        const h = mkScratch('ihui-strict-switch-')
        try {
          mkdirSync(join(h, 'packages', 'aa'), { recursive: true })
          writeFileSync(join(h, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n")
          writeFileSync(
            join(h, 'package.json'),
            JSON.stringify({ name: 'strict-root', dependencies: { mytool: '1.0.0' } }),
          )
          writeFileSync(
            join(h, 'packages', 'aa', 'package.json'),
            JSON.stringify({ name: '@ihui/aa' }),
          )
          const store = join(h, '.pnpm-fixture3')
          mkdirSync(join(store, 'mytool@1.0.0', 'node_modules', 'mytool'), { recursive: true })
          writeFileSync(
            join(store, 'mytool@1.0.0', 'node_modules', 'mytool', 'package.json'),
            JSON.stringify({ name: 'mytool', bin: { mytool: './cli.js' } }),
          )
          mkdirSync(join(h, 'node_modules'), { recursive: true })
          try {
            symlinkSync(
              join(store, 'mytool@1.0.0', 'node_modules', 'mytool'),
              join(h, 'node_modules', 'mytool'),
              'dir',
            )
          } catch {
            assert(false, '本机无法创建符号链接,--strict 未被真正验证')
          }
          const code1 = run([`--root=${h}`])
          const code2 = run([`--root=${h}`, '--strict'])
          assert(code1 === 0, `默认模式不得因缺 shim 拦人(实得 ${code1})`)
          assert(code2 === 1, `--strict 必须把同一状态判红(实得 ${code2})`)
          // 补上 shim ⇒ 两种模式都归零(证明判的是"有没有",不是"报不报")
          mkdirSync(join(h, 'node_modules', '.bin'), { recursive: true })
          writeFileSync(
            join(h, 'node_modules', '.bin', process.platform === 'win32' ? 'mytool.CMD' : 'mytool'),
            '@ECHO off\n',
          )
          assert(run([`--root=${h}`, '--strict']) === 0, '补 shim 后 strict 仍红 = 判据不成立')
        } finally {
          rmScratch(h)
        }
      },
    )
    /**
     * 深扫(第二维扩面到 .pnpm 传递闭包,2026-09-24)的三段取证。为什么必须显式做:
     * "写了一个没人调的函数"是本仓吃过的亏(§22c),而深扫的落点纪律(**只允许挂 --strict、
     * 严禁进提交链**)决定了它一旦接错档,后果就是并发 install 期一次闪出成百上千条红,
     * 把全队逼进 --no-verify。故除单元层双向对照外,必须有 run() 层的接线方向证明。
     */
    t(
      '深扫双向:.pnpm 传递链接掏空/悬空浅扫必须绿、deep:true 必红且点名;_tmp_ 临时键跳过并计数',
      () => {
        const h = mkScratch('ihui-deep-scan-')
        try {
          mkdirSync(join(h, 'packages', 'aa'), { recursive: true })
          writeFileSync(join(h, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n")
          writeFileSync(join(h, 'package.json'), JSON.stringify({ name: 'deep-root' }))
          writeFileSync(
            join(h, 'packages', 'aa', 'package.json'),
            JSON.stringify({ name: '@ihui/aa' }),
          )
          const dirs = expandPatterns(h, ['packages/*'])
          assert(dirs.length === 1, '夹具未展开出包,后面全是空转')
          const store = join(h, 'node_modules', '.pnpm')
          const good = join(store, 'good@1.0.0', 'node_modules', 'good')
          mkdirSync(good, { recursive: true })
          writeFileSync(join(good, 'package.json'), JSON.stringify({ name: 'good' }))
          const hollow = join(store, 'hollow@1.0.0', 'node_modules', 'hollow')
          mkdirSync(hollow, { recursive: true }) // 空目录 = 掏空形态
          mkdirSync(join(h, 'node_modules'), { recursive: true })
          const link = (target, abs) => {
            try {
              symlinkSync(target, abs, 'dir')
              return true
            } catch {
              return false
            }
          }
          // 浅扫面:一条完好链接(防"空扫必红"抢戏;也证明深扫渗不进浅扫计数)
          assert(
            link(good, join(h, 'node_modules', 'good')),
            '本机无法创建符号链接,深扫未被真正验证',
          )
          // 深扫面:.pnpm/good@1.0.0/node_modules/ 下的传递链接 —— 一好、一掏空、一悬空,再加 scoped 两层形态
          const gnm = join(store, 'good@1.0.0', 'node_modules')
          assert(link(good, join(gnm, 'other-good')), '符号链接创建失败(深扫)')
          link(hollow, join(gnm, 'bad-hollow'))
          link(join(store, 'ghost@1.0.0', 'node_modules', 'ghost'), join(gnm, 'bad-dangling'))
          mkdirSync(join(gnm, '@sc'), { recursive: true })
          link(hollow, join(gnm, '@sc', 'bad-hollow'))
          // 安装中临时键:里面放一条"必红"链接,判据必须整目录跳过(反向对照:中间态≠债务)
          const tmpKey = '_tmp_good@1.0.0_tmp_1234'
          mkdirSync(join(store, tmpKey, 'node_modules'), { recursive: true })
          link(hollow, join(store, tmpKey, 'node_modules', 'in-tmp'))
          // (a) 默认(浅扫)不得被深扫面污染
          const shallow = findGuttedLinks(h, dirs)
          assert(
            shallow.gutted.length === 0 && shallow.scanned === 1 && shallow.deepScanned === 0,
            `浅扫被深扫面污染或计数未分列: ${JSON.stringify(shallow)}`,
          )
          // (b) deep:true 判红且点名,浅/深计数分列,临时键跳过并计数
          const r = findGuttedLinks(h, dirs, { deep: true })
          assert(
            r.deepScanned === 4,
            `深扫应扫到 4 条传递链接(good/hollow/dangling/@sc), got ${r.deepScanned}`,
          )
          assert(r.scanned === 1, '浅扫计数必须与深评分列,不得合成一个数(反空扫护栏依赖它)')
          assert(r.tmpKeysSkipped === 1, `_tmp_ 临时键必须跳过并如实计数, got ${r.tmpKeysSkipped}`)
          const names = r.gutted.map((x) => x.link).sort()
          assert(
            JSON.stringify(names) ===
              JSON.stringify([
                'node_modules/.pnpm/good@1.0.0/node_modules/@sc/bad-hollow',
                'node_modules/.pnpm/good@1.0.0/node_modules/bad-dangling',
                'node_modules/.pnpm/good@1.0.0/node_modules/bad-hollow',
              ]),
            `深扫红点清单不对: ${names.join(' | ')}`,
          )
          assert(
            !names.some((n) => n.includes('_tmp_')),
            '安装中中间态被判成债务 = 逼人 --no-verify',
          )
          assert(
            r.gutted.every((x) => x.kind === '掏空' || x.kind === '悬空'),
            '深扫红点必须沿用维度二同一套 kind 分类',
          )
          assert(
            r.gutted.every((x) => x.owner.startsWith('node_modules/.pnpm/')),
            `深扫红点归属必须点名 .pnpm/<key>, got ${JSON.stringify(r.gutted.map((x) => x.owner))}`,
          )
        } finally {
          rmScratch(h)
        }
      },
    )
    t(
      '深扫接线方向:同一夹具 run() 默认档必绿、--strict 必红(证明深扫真挂在 strict 而非没人调)',
      () => {
        const h = mkScratch('ihui-deep-e2e-')
        try {
          mkdirSync(join(h, 'packages', 'aa'), { recursive: true })
          writeFileSync(join(h, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n")
          writeFileSync(join(h, 'package.json'), JSON.stringify({ name: 'deep-e2e-root' }))
          writeFileSync(
            join(h, 'packages', 'aa', 'package.json'),
            JSON.stringify({ name: '@ihui/aa' }),
          )
          const gnm = join(h, 'node_modules', '.pnpm', 'good@1.0.0', 'node_modules')
          mkdirSync(join(gnm, 'good'), { recursive: true })
          writeFileSync(
            join(gnm, 'good', 'package.json'),
            JSON.stringify({ name: 'good', version: '1.0.0' }),
          )
          mkdirSync(join(gnm, 'hollow'), { recursive: true }) // store 内的空包体
          mkdirSync(join(h, 'node_modules'), { recursive: true })
          try {
            symlinkSync(join(gnm, 'good'), join(h, 'node_modules', 'good'), 'dir')
            symlinkSync(join(gnm, 'hollow'), join(gnm, 'broken-dep'), 'dir')
          } catch {
            assert(false, '本机无法创建符号链接,深扫接线方向未被真正验证')
          }
          assert(
            run([`--root=${h}`]) === 0,
            '默认档不得因 .pnpm 深扫破损拦人(深扫进提交链 = 恒红机,严禁)',
          )
          assert(
            run([`--root=${h}`, '--strict']) === 1,
            '--strict 必须把深扫破损判红(否则深扫是造好没装车,§22c 教训)',
          )
        } finally {
          rmScratch(h)
        }
      },
    )
    t(
      '深扫行为不变:破损只在浅扫层时,默认档与 --strict 的红点集合逐字相同(差异只允许来自深扫新增)',
      () => {
        const h = mkScratch('ihui-deep-nodiff-')
        try {
          mkdirSync(join(h, 'packages', 'aa'), { recursive: true })
          writeFileSync(join(h, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n")
          writeFileSync(join(h, 'package.json'), JSON.stringify({ name: 'nodiff-root' }))
          writeFileSync(
            join(h, 'packages', 'aa', 'package.json'),
            JSON.stringify({ name: '@ihui/aa' }),
          )
          const gnm = join(h, 'node_modules', '.pnpm', 'good@1.0.0', 'node_modules')
          mkdirSync(join(gnm, 'good'), { recursive: true })
          writeFileSync(join(gnm, 'good', 'package.json'), JSON.stringify({ name: 'good' }))
          mkdirSync(join(h, 'node_modules'), { recursive: true })
          try {
            // 深扫面完好的一条(证明深扫真在跑,只是不产出红点)
            symlinkSync(join(gnm, 'good'), join(gnm, 'dep'), 'dir')
            symlinkSync(join(gnm, 'good'), join(h, 'node_modules', 'good'), 'dir')
            // 破损只在浅扫层:根链接指向被掏空的 store 目录
            const hollow = join(
              h,
              'node_modules',
              '.pnpm',
              'hollow@1.0.0',
              'node_modules',
              'hollow',
            )
            mkdirSync(hollow, { recursive: true })
            symlinkSync(hollow, join(h, 'node_modules', 'hollow'), 'dir')
          } catch {
            assert(false, '本机无法创建符号链接,行为不变对账未被真正验证')
          }
          const a1 = audit({ root: h })
          const a2 = audit({ root: h, strict: true })
          assert(
            a1.gutted.length === 1 && a2.gutted.length === 1,
            `浅扫破损两档必须等量, got ${a1.gutted.length}/${a2.gutted.length}`,
          )
          assert(
            a1.gutted[0].link === a2.gutted[0].link,
            `两档红点集合不一致(差异只允许来自深扫新增): ${a1.gutted[0].link} vs ${a2.gutted[0].link}`,
          )
          assert(a1.deepScanned === 0, '默认档不得有深扫计数(深扫渗进默认档 = 落点纪律破了)')
          assert(
            a2.deepScanned === 1 && a2.tmpKeysSkipped === 0,
            `strict 档深扫应扫到 1 条完好传递链接, got ${a2.deepScanned}/${a2.tmpKeysSkipped}`,
          )
          assert(
            run([`--root=${h}`]) === 1 && run([`--root=${h}`, '--strict']) === 1,
            '浅扫破损在两档都必须红(不得因档位在退出码上有差异)',
          )
        } finally {
          rmScratch(h)
        }
      },
    )
    t('真仓不参判据自测(共享工作区在装依赖时链接数会瞬时下跌,写进自检必成 flaky 红)', () => {
      // 真仓规模的"装车证明"放在镜像测试 scripts/tests/check-workspace-dep-links.test.mjs,
      // 那里手动/CI 跑,不进每次提交的自检链(教训:自测夹具不得依赖真仓瞬时状态)。
      assert(
        findGuttedLinks(join(root, 'no-such-dir'), []) instanceof Object,
        'findGuttedLinks 应总返回对象',
      )
    })
    t('非 workspace 协议声明不参与判定', () => {
      writeFileSync(
        join(root, 'apps', 'bb', 'package.json'),
        JSON.stringify({ name: '@ihui/bb', dependencies: { react: '^19.0.0' } }),
      )
      assert(
        findMissingLinks(root, dirs).length === 0,
        `普通依赖不该进本门: ${JSON.stringify(findMissingLinks(root, dirs))}`,
      )
    })
    t('第六维:外部依赖取样面 —— 收 deps/devDeps,跳过 workspace:/link:/file:/peer/optional', () => {
      const got = externalDepsOf({
        dependencies: { react: '^19.0.0', '@ihui/aa': 'workspace:*', 'cat-dep': 'catalog:' },
        devDependencies: { vitest: 'catalog:', 'local-x': 'link:../x', 'tgz-y': 'file:../y' },
        peerDependencies: { 'peer-only': '^1.0.0' },
        optionalDependencies: { 'opt-only': '^1.0.0' },
      })
      const set = new Set(got)
      assert(
        set.has('react') && set.has('cat-dep') && set.has('vitest'),
        `应收 dependencies/devDependencies(含 catalog:): ${got}`,
      )
      assert(
        !set.has('@ihui/aa') && !set.has('local-x') && !set.has('tgz-y'),
        `不该收 workspace:/link:/file:(前者判据一已覆盖,后两者不进 .pnpm): ${got}`,
      )
      assert(
        !set.has('peer-only') && !set.has('opt-only'),
        `不该收 peer/optional —— 是否落地取决于 auto-install-peers 与平台,拿它判红是拿配置当事实: ${got}`,
      )
    })
    t('第六维:外部依赖断链可检出(2026-10-21 lucide-react 构建阻断同型)', () => {
      writeFileSync(
        join(root, 'apps', 'bb', 'package.json'),
        JSON.stringify({ name: '@ihui/bb', dependencies: { 'no-such-pkg-xyz': '1.2.3' } }),
      )
      const r = findMissingExternalLinks(root, dirs)
      assert(r !== null, '根有 node_modules 时应返回对象而非 null')
      const hit = r.missing.filter((m) => m.dep === 'no-such-pkg-xyz')
      assert(hit.length === 1, `断链应恰好命中 1 条, got ${JSON.stringify(r.missing)}`)
      assert(r.scanned >= 1, `应扫到声明并计数, got scanned=${r.scanned}`)
    })
    t('patterns 为空/错 → 判据失效必须红', () => {
      const emptyRoot = mkScratch('ihui-dep-link-empty-')
      try {
        writeFileSync(join(emptyRoot, 'pnpm-workspace.yaml'), 'nodeLinker: isolated\n')
        let code = 0
        const orig = process.exit
        process.exit = (c) => {
          code = c
          throw new Error('__exit__')
        }
        try {
          audit({ root: emptyRoot })
        } catch (e) {
          if (e.message !== '__exit__') throw e
        } finally {
          process.exit = orig
        }
        assert(code === 1, `扫不到包时应 exit 1, got ${code}`)
      } finally {
        rmScratch(emptyRoot)
      }
    })

    let failed = 0
    for (const c of cases) {
      try {
        c.fn()
        console.log(`  ✅ ${c.name}`)
      } catch (e) {
        failed++
        console.log(`  ❌ ${c.name} — ${e.message}`)
      }
    }
    console.log(
      failed === 0
        ? `--self-test ${cases.length}/${cases.length} 通过`
        : `--self-test 失败 ${failed}/${cases.length}`,
    )
    return failed === 0 ? 0 : 1
  } finally {
    rmScratch(root)
  }
}

export const __test__ = {
  parseWorkspacePatterns,
  expandPatterns,
  workspaceDepsOf,
  externalDepsOf,
  findMissingExternalLinks,
  findMissingLinks,
  findGuttedLinks,
  lintStagedCommands,
  findUnresolvableHookCommands,
  resolveShimEntry,
  shimEntryCandidates,
  audit,
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  try {
    process.exit(run(process.argv.slice(2)))
  } catch (e) {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
