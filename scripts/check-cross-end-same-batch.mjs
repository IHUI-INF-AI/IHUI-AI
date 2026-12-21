#!/usr/bin/env node
/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-cross-end-same-batch.mjs — 跨端同批交付守门(2026-12-21 李总定规, blocking)
 *
 * 背景: 2026-12-21 资讯订阅中心「频道流」只在 Web 实现了, RN 移动端事后才补。
 * 旧守门 check-web-rn-sync-contract 只判「新增/删除 Web 页面」, 对已有页面内新增
 * 功能块/面板/订阅流完全失明; check-multi-end-sync 只是 warn-only, 拦不住提交。
 * 本守门补上这个洞: 只要暂存改动包含「面向用户的 Web 功能代码」, 同一次提交里
 * 必须有对应业务域的 RN 移动端实现代码, 否则直接拒提交。
 *
 * 判定面(§0.4):
 *   --staged(默认): 判索引面 => git diff --cached --name-only
 *   --worktree: 仅人工逃生舱 => git diff HEAD --name-only
 *
 * 规则:
 *   W1 Web 用户面代码(apps/web/app/(main)/**, apps/web/src/features/**)改动不含测试文件;
 *      纯桌面运维后台 apps/web/app/(main)/admin/** 豁免(平台独占)。
 *   R1 同一次暂存里必须有 packages/app/** 或 apps/mobile-rn/** 的非测试 .ts/.tsx 改动。
 *   R2 资讯域(严格域 news): RN 改动路径必须包含 news 业务域标识, 不接受无关 RN 文件充数。
 *   R3 只改共享包 packages/shared/** 不算 RN 已同步 —— 必须有真实 RN 原生实现改动。
 *
 * 用法:
 *   node scripts/check-cross-end-same-batch.mjs [--staged|--worktree] [--json]
 *   node scripts/check-cross-end-same-batch.mjs --self-test
 * 退出码: 0 通过 / 1 违约 / 2 未判定(取不到输入或参数错误)
 * 应急: HUSKY_SKIP_CROSS_END_SAME_BATCH=1 git commit ...(纯 Web 运维/兼容修复,
 *       须在提交信息写「跨端:仅Web(原因)」)
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..')

/** 严格业务域: RN 改动路径必须命中同名域标识, 防止用无关 RN 文件敷衍 */
const STRICT_DOMAINS = new Set(['news', 'ai-news'])

function isTestFile(file) {
  const p = file.toLowerCase()
  return (
    /(^|\/)(__tests__|tests?)\//.test(p) ||
    /\.(test|spec)\.[cm]?[jt]sx?$/.test(p)
  )
}

function normalizeDomain(seg) {
  return String(seg || '')
    .toLowerCase()
    .replace(/^\([^)]+\)$/, '')
    .replace(/^[^a-z0-9]+|[^a-z0-9-]+$/g, '')
}

function normalizePath(file) {
  return String(file || '').replace(/\\/g, '/').replace(/^\.\//, '')
}

/** 判断文件是否属于面向用户的 Web 功能代码, 返回业务域标识(非用户面返回 null) */
export function webDomainOf(rawFile) {
  const file = normalizePath(rawFile)
  const p = file.toLowerCase()
  if (!/\.(ts|tsx)$/.test(p) || isTestFile(p)) return null
  let m = p.match(/^apps\/web\/app\/\(main\)\/(.+)$/)
  if (m) {
    const rest = m[1]
    if (rest === 'admin.tsx' || rest.startsWith('admin/')) return null
    const first = rest.split('/')[0]
    if (/\.(ts|tsx)$/.test(first)) return 'root'
    const domain = normalizeDomain(first)
    return domain || 'root'
  }
  m = p.match(/^apps\/web\/src\/features\/([^/]+)\//)
  if (m) {
    const domain = normalizeDomain(m[1])
    return domain || null
  }
  return null
}

/** 判断文件是否为 RN 移动端实现代码(非测试 .ts/.tsx) */
export function isRnImplementation(rawFile) {
  const file = normalizePath(rawFile)
  const p = file.toLowerCase()
  if (!/\.(ts|tsx)$/.test(p) || isTestFile(p)) return false
  return p.startsWith('packages/app/') || p.startsWith('apps/mobile-rn/')
}

function tokenMatchesDomain(file, domain) {
  const flat = normalizePath(file).toLowerCase().replace(/[^a-z0-9]/g, '')
  const token = String(domain).toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!token) return false
  if (flat.includes(token)) return true
  if (domain === 'ai-news') return flat.includes('news')
  return false
}

/** 纯函数判据: 返回 { ok, violations, webFiles, rnFiles } */
export function evaluate(files) {
  const list = (Array.isArray(files) ? files : []).map(normalizePath).filter(Boolean)
  const webByDomain = new Map()
  for (const file of list) {
    const domain = webDomainOf(file)
    if (!domain) continue
    const bucket = webByDomain.get(domain) || []
    bucket.push(file)
    webByDomain.set(domain, bucket)
  }
  const rnFiles = list.filter(isRnImplementation)
  const violations = []
  if (webByDomain.size > 0) {
    for (const [domain, webFiles] of webByDomain.entries()) {
      let satisfied
      if (STRICT_DOMAINS.has(domain)) {
        satisfied = rnFiles.some((f) => tokenMatchesDomain(f, domain))
      } else if (domain === 'root') {
        satisfied = rnFiles.length > 0
      } else {
        satisfied = rnFiles.some((f) => tokenMatchesDomain(f, domain)) || rnFiles.length > 0
      }
      if (!satisfied) {
        violations.push({
          domain,
          webFiles,
          reason:
            STRICT_DOMAINS.has(domain)
              ? `未见 ${domain} 业务域的 RN 原生实现改动(packages/app/src/features/${domain}/** 或 apps/mobile-rn/** 对应资讯屏)`
              : '未见同批 RN 原生实现改动(packages/app/** 或 apps/mobile-rn/** 非测试代码)',
        })
      }
    }
  }
  return {
    ok: violations.length === 0,
    violations,
    webFiles: [...webByDomain.values()].flat(),
    rnFiles,
  }
}

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function readChangedFiles(face) {
  if (face === 'worktree') {
    return git(['diff', '--name-only', '--diff-filter=ACMRD', 'HEAD', '--'])
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return git(['diff', '--cached', '--name-only', '--diff-filter=ACMRD', '--'])
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function runSelfTest() {
  const cases = [
    {
      name: 'Web 资讯新增组件但无 RN 改动 => 拦',
      files: ['apps/web/app/(main)/news/desks/NewsSubscriptionChannels.tsx'],
      expectOk: false,
    },
    {
      name: 'Web 资讯 + RN 资讯原生实现 => 过',
      files: [
        'apps/web/app/(main)/news/desks/NewsSubscriptionChannels.tsx',
        'packages/app/src/features/news/NewsSubscriptionsBoard.tsx',
      ],
      expectOk: true,
    },
    {
      name: 'Web 资讯 + 只改共享包不带 RN => 拦',
      files: [
        'apps/web/app/(main)/news/desks/NewsSubscriptionChannels.tsx',
        'packages/shared/src/news/feeds.ts',
      ],
      expectOk: false,
    },
    {
      name: 'Web 资讯 + 只改 RN 测试文件 => 拦',
      files: [
        'apps/web/app/(main)/news/desks/NewsSubscriptionChannels.tsx',
        'apps/mobile-rn/src/screens/__tests__/NewsScreen.test.tsx',
      ],
      expectOk: false,
    },
    {
      name: 'Web 资讯 + 无关 RN 页面充数 => 拦',
      files: [
        'apps/web/app/(main)/news/desks/NewsSubscriptionChannels.tsx',
        'packages/app/src/features/points/PointsScreen.tsx',
      ],
      expectOk: false,
    },
    {
      name: '纯桌面运维后台 admin => 豁免',
      files: ['apps/web/app/(main)/admin/news/page.tsx'],
      expectOk: true,
    },
    {
      name: 'Web 测试文件 => 不算用户面改动',
      files: ['apps/web/app/(main)/news/__tests__/desk.test.tsx'],
      expectOk: true,
    },
    {
      name: '其它业务域 Web + 对应 RN 实现 => 过',
      files: [
        'apps/web/src/features/assets/views/fiat-account/index.tsx',
        'packages/app/src/features/assets/AssetsScreen.tsx',
      ],
      expectOk: true,
    },
    {
      name: '其它业务域 Web + 任意 RN 非测试实现 => 过',
      files: [
        'apps/web/src/features/assets/views/fiat-account/index.tsx',
        'packages/app/src/features/wallet/WalletScreen.tsx',
      ],
      expectOk: true,
    },
  ]
  let failed = 0
  for (const c of cases) {
    const res = evaluate(c.files)
    const pass = res.ok === c.expectOk
    console.log(`${pass ? '✅' : '❌'} ${c.name}`)
    if (!pass) {
      failed++
      console.log(`   expected ok=${c.expectOk}, got ok=${res.ok}, violations=${JSON.stringify(res.violations)}`)
    }
  }
  console.log(`self-test: ${cases.length - failed}/${cases.length} 通过`)
  return failed === 0 ? 0 : 1
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) return runSelfTest()
  let face = 'staged'
  let json = false
  for (const a of args) {
    if (a === '--staged') face = 'staged'
    else if (a === '--worktree') face = 'worktree'
    else if (a === '--json') json = true
    else {
      console.error(`未知参数: ${a}`)
      return 2
    }
  }
  let files
  try {
    files = readChangedFiles(face)
  } catch (err) {
    console.error(`❌ 未判定: 取不到 ${face} 面文件清单 (${err?.message || err})`)
    return 2
  }
  const res = evaluate(files)
  if (json) {
    console.log(JSON.stringify({ face, ...res }, null, 2))
  } else if (!res.ok) {
    console.error('❌ 跨端同批交付守门失败(2026-12-21 李总定规, blocking):')
    console.error('本次暂存包含面向用户的 Web 功能代码, 但同一次提交没有对应的 RN 移动端原生实现改动:')
    for (const v of res.violations) {
      console.error(`  - 业务域 [${v.domain}]: ${v.reason}`)
      for (const f of v.webFiles.slice(0, 8)) console.error(`      涉及 Web 文件: ${f}`)
      if (v.webFiles.length > 8) console.error(`      ...共 ${v.webFiles.length} 个文件`)
    }
    console.error('修复方法: 同批补齐 RN 原生实现(packages/app/src/features/** 或 apps/mobile-rn/**),')
    console.error('          共享逻辑/Hook/类型落 @ihui/shared; 禁止只做 Web 后补移动端或 WebView 套壳。')
    console.error('纯桌面运维后台请在交付说明标「平台独占:Web 管理端」; 纯 Web 兼容修复才可:')
    console.error('          HUSKY_SKIP_CROSS_END_SAME_BATCH=1 git commit ... (提交信息写「跨端:仅Web(原因)」)')
  } else if (res.webFiles.length > 0) {
    console.log(`✅ 跨端同批交付守门通过: Web 用户面改动 ${res.webFiles.length} 个, 同批 RN 实现 ${res.rnFiles.length} 个`)
  } else {
    console.log('✅ 跨端同批交付守门通过: 本次无面向用户的 Web 功能改动')
  }
  return res.ok ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main()
}