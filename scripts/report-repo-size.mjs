#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- CLI 工具需要输出诊断信息 */
/**
 * 远端仓库体积报告（Gitee 已彻底弃用，仅统计 GitHub 与本地仓库）。
 *
 * 用法:
 *   node scripts/report-repo-size.mjs
 *   node scripts/report-repo-size.mjs --json
 *
 * 环境变量:
 *   REPO_SIZE_GITHUB_REPO  默认 IHUI-INF-AI/IHUI-AI
 */
import { spawnSync } from 'node:child_process'
import { get } from 'node:https'

const argv = process.argv.slice(2)
const asJson = argv.includes('--json')
const help = argv.includes('--help') || argv.includes('-h')

const GITHUB_REPO = process.env.REPO_SIZE_GITHUB_REPO || 'IHUI-INF-AI/IHUI-AI'

function git(args, cwd) {
  // 显式 store 助手,避免 Windows Git 的 credential-manager 路径损坏时无法读取
  // 已有的 .git-credentials;公开仓库不触发认证,不受影响。
  const r = spawnSync('git', ['-c', 'credential.helper=store', ...args], { windowsHide: true,
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
  if (r.status !== 0) {
    const detail = (r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' | ')
    throw new Error(`git ${args.join(' ')} 失败: ${detail}`)
  }
  return r.stdout.trim()
}

function githubSize() {
  return new Promise((resolve, reject) => {
    const req = get(
      `https://api.github.com/repos/${GITHUB_REPO}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'IHUI-AI-repo-size-report',
          ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
        },
      },
      (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (c) => (body += c))
        res.on('end', () => {
          if (res.statusCode !== 200) {
            reject(new Error(`GitHub API ${res.statusCode}: ${body.slice(0, 160)}`))
            return
          }
          try {
            const data = JSON.parse(body)
            resolve({ repo: GITHUB_REPO, size_kb: data.size, size_mib: Number((data.size / 1024).toFixed(2)) })
          } catch (e) {
            reject(e)
          }
        })
      }
    )
    req.on('error', reject)
  })
}

function localSize() {
  const head = git(['rev-parse', '--short', 'HEAD'], process.cwd())
  const raw = git(['count-objects', '-v'], process.cwd())
  const packKiB = Number((raw.match(/^size-pack:\s*(\d+)$/m) || [])[1] || 0)
  const looseKiB = Number((raw.match(/^size:\s*(\d+)$/m) || [])[1] || 0)
  const treeRaw = git(['ls-tree', '-r', '-l', 'HEAD'], process.cwd())
  let treeBytes = 0
  let files = 0
  for (const line of treeRaw.split('\n')) {
    const meta = line.split('\t')[0]?.trim().split(/\s+/)
    if (meta?.length >= 4) {
      treeBytes += Number(meta[3])
      files++
    }
  }
  return {
    head,
    scope: 'all-local-refs',
    pack_mib: Number((packKiB / 1024).toFixed(2)),
    loose_mib: Number((looseKiB / 1024).toFixed(2)),
    tree_mib: Number((treeBytes / 1024 / 1024).toFixed(2)),
    tracked_files: files,
  }
}

if (help) {
  console.log(`用法: node scripts/report-repo-size.mjs [--json]`)
  process.exit(0)
}

const result = { generated_at: new Date().toISOString() }
try {
  result.github = await githubSize()
  result.local = localSize()
} catch (e) {
  console.error(`[repo-size] ${e.message}`)
  process.exit(1)
}

if (asJson) {
  console.log(JSON.stringify(result, null, 2))
} else {
  if (result.github) console.log(`GitHub ${result.github.repo}: ${result.github.size_mib} MiB (API size)`)
  if (result.local) {
    console.log(`Local HEAD ${result.local.head}: pack=${result.local.pack_mib} MiB + loose=${result.local.loose_mib} MiB (全部本地 refs)`)
    console.log(`  HEAD 树=${result.local.tree_mib} MiB; ${result.local.tracked_files} 个文件`)
    console.log('  口径=all-local-refs;包含本机额外分支/提交,不等于远端 main-only')
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
