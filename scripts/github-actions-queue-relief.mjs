// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * GitHub Actions 排队疏导器（2026-12-31 立，由 git-guardian 每 4 分钟巡视调用）。
 *
 * 立因（实测）：仓库每次 push 都会触发多条无关工作流（CI / CI Monorepo / Unattended Fix Intake …），
 * 高频提交把 Actions 队列堆到几百上千条；安卓正式包构建 `mobile-apk-official.yml` 的 run
 * 会被排在最后，甚至等半小时以上都拿不到 runner —— 「自动发版」名存实亡。
 *
 * 口径（只动排队中、绝不动在跑的）：
 *   1. 旧提交僵尸：`status=queued` 且 `head_sha != 当前 main` ⇒ 取消（已被新提交取代的废跑）。
 *   2. 发版优先：`mobile-apk-official.yml` 自己在排队且已等 >8 分钟 ⇒ 取消队列里其它排队项
 *      （跳过它自己），给官网发版让出 runner；每轮最多取消 80 条，避免被 GitHub 二级限流。
 *   3. 自动派发兜底：若无在途/排队的发布运行，且 GitHub main 的 app-version.json 版本与
 *      Release `android-nightly` 的 android-version.json 不同（或 Release 缺失）⇒ 自动
 *      workflow_dispatch（不传 force，保留工作流内同版本/6 小时节流语义）。
 *
 * 令牌只经单源 `publish-mobile-ipa.mjs` 的 githubToken() 读取（env 优先→凭据目录），绝不打印。
 * 退出码：0 正常（含无事可做）/ 2 未判定（缺令牌、网络/API 失败）。
 */
import { appendFileSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { githubToken } from './publish-mobile-ipa.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const REPO = 'IHUI-INF-AI/IHUI-AI'
const WORKFLOW_FILE = 'mobile-apk-official.yml'
const WORKFLOW_NAME = 'Build Official Android APK'
const TAG = 'actions-queue-relief'
const MAX_CANCELS_PER_RUN = 80
const OFFICIAL_WAIT_MS = 8 * 60 * 1000
const ACTIVE = new Set(['queued', 'pending', 'waiting', 'requested', 'in_progress'])

const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const STATE_LOG = join(STATE_DIR, 'actions-queue-relief.log')
const LOCK_FILE = join(STATE_DIR, 'actions-queue-relief.lock')
const LOCK_STALE_MS = 3 * 60 * 1000

function acquireLock() {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    try {
      if (Date.now() - statSync(LOCK_FILE).mtimeMs < LOCK_STALE_MS) return false
      unlinkSync(LOCK_FILE)
    } catch {
      /* 没锁 */
    }
    writeFileSync(LOCK_FILE, `${process.pid} ${new Date().toISOString()}`, { flag: 'wx' })
    process.once('exit', () => {
      try {
        unlinkSync(LOCK_FILE)
      } catch {
        /* ignore */
      }
    })
    return true
  } catch {
    return false
  }
}

function stateLog(msg) {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    appendFileSync(STATE_LOG, `[${new Date().toISOString()}] ${msg}\n`, 'utf8')
  } catch {
    /* 状态日志失败不影响疏导本身 */
  }
}

function log(msg) {
  console.info(`[${TAG}] ${msg}`)
  stateLog(msg)
}

async function gh(token, path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(12_000),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const err = new Error(`GitHub API ${init.method || 'GET'} ${path} -> ${res.status} ${text.slice(0, 200)}`)
    err.status = res.status
    throw err
  }
  if (res.status === 204) return null
  const ct = res.headers.get('content-type') || ''
  if (ct.includes('application/json')) return res.json()
  return res.text()
}

/** 纯函数：从排队列表里挑出本轮应取消的 run id（测试用）。 */
export function pickCancels({ queuedRuns, mainSha, officialQueued, maxCancels = MAX_CANCELS_PER_RUN }) {
  const out = []
  const seen = new Set()
  const isOfficial = (r) => r.path === `.github/workflows/${WORKFLOW_FILE}` || r.name === WORKFLOW_NAME
  for (const r of queuedRuns) {
    if (isOfficial(r)) continue
    if (r.status !== 'queued') continue
    if (r.head_sha !== mainSha) {
      if (!seen.has(r.id)) {
        seen.add(r.id)
        out.push(r.id)
      }
    }
  }
  if (officialQueued) {
    for (const r of queuedRuns) {
      if (out.length >= maxCancels) break
      if (isOfficial(r) || r.status !== 'queued') continue
      if (!seen.has(r.id)) {
        seen.add(r.id)
        out.push(r.id)
      }
    }
  }
  return out.slice(0, maxCancels)
}

async function collectQueued(token, pages = 3) {
  const all = []
  for (let page = 1; page <= pages; page += 1) {
    const data = await gh(
      token,
      `/repos/${REPO}/actions/runs?status=queued&per_page=100&page=${page}`,
    )
    const runs = Array.isArray(data?.workflow_runs) ? data.workflow_runs : []
    all.push(...runs)
    if (runs.length < 100) break
  }
  return all
}

async function cancelRun(token, id) {
  try {
    await gh(token, `/repos/${REPO}/actions/runs/${id}/cancel`, { method: 'POST' })
    return true
  } catch (e) {
    if (e?.status === 409 || e?.status === 404) return false
    throw e
  }
}

async function main() {
  if (!acquireLock()) {
    log('另一实例运行中 ⇒ 本轮跳过')
    return 0
  }
  const token = githubToken()
  if (!token) {
    console.error(`[${TAG}] 未判定:缺少 GitHub 令牌(env GITHUB_TOKEN 与凭据目录均取不到)`)
    return 2
  }
  try {
    const branch = await gh(token, `/repos/${REPO}/branches/main`)
    const mainSha = branch?.commit?.sha
    if (!mainSha) throw new Error('branches/main 缺 commit.sha')

    const runsResp = await gh(
      token,
      `/repos/${REPO}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=10`,
    )
    const officialRuns = Array.isArray(runsResp?.workflow_runs) ? runsResp.workflow_runs : []
    // 任意在途/排队的官方发版运行都算 active（不必等 head_sha == 当前 main）：
    // 本仓 main 每分钟都在前进，push 触发的发版 run 很快会「旧于 main」，若按 sha 过滤会误判为
    // 没有在途运行而重复 dispatch，反而制造 pending 互卡。
    const activeOfficial = officialRuns.find((r) => ACTIVE.has(r.status))
    const officialQueued =
      activeOfficial?.status === 'queued' &&
      Date.now() - Date.parse(activeOfficial.created_at || activeOfficial.updated_at || 0) >
        OFFICIAL_WAIT_MS

    const queuedRuns = await collectQueued(token)
    const toCancel = pickCancels({ queuedRuns, mainSha, officialQueued })
    let cancelled = 0
    for (let i = 0; i < toCancel.length; i += 8) {
      const batch = toCancel.slice(i, i + 8)
      const res = await Promise.all(batch.map((id) => cancelRun(token, id)))
      cancelled += res.filter(Boolean).length
    }

    // 自动派发兜底:本地版本真源与 GitHub main 同版本时,比对 Release 是否已出包
    let dispatched = false
    let action = 'idle'
    if (activeOfficial) {
      action = `active:${activeOfficial.status}`
    } else {
      const appVerRaw = await gh(token, `/repos/${REPO}/contents/app-version.json?ref=main`)
      const localVersion = JSON.parse(readFileSync(join(ROOT, 'app-version.json'), 'utf8')).version
      const ghVersion = JSON.parse(Buffer.from(String(appVerRaw.content || ''), 'base64').toString('utf8'))
        .version
      const targetVersion = String(ghVersion || localVersion || '').trim()
      let releasedVersion = ''
      try {
        const rel = await gh(token, `/repos/${REPO}/releases/tags/android-nightly`)
        const asset = (rel?.assets || []).find((a) => a.name === 'android-version.json')
        if (asset?.browser_download_url) {
          const docText = await gh(token, `/repos/${REPO}/releases/assets/${asset.id}`, {
            headers: { Accept: 'application/octet-stream' },
          })
          releasedVersion = String(JSON.parse(String(docText || '{}')).version || '').trim()
        }
      } catch (e) {
        if (e?.status !== 404) throw e
      }
      if (!targetVersion) throw new Error('app-version.json 缺 version')
      if (releasedVersion === targetVersion) {
        action = `in-sync:${targetVersion}`
      } else {
        await gh(token, `/repos/${REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`, {
          method: 'POST',
          body: JSON.stringify({ ref: 'main' }),
        })
        dispatched = true
        action = `dispatched:${releasedVersion || 'none'}->${targetVersion}`
      }
    }

    log(
      `main=${mainSha.slice(0, 8)} queued=${queuedRuns.length} cancelled=${cancelled} official=${activeOfficial ? activeOfficial.status : 'none'}${officialQueued ? '(stuck>8m 优先疏通)' : ''} action=${action}`,
    )
    return 0
  } catch (e) {
    const msg = `未判定:${String(e?.message || e).slice(0, 300)}`
    console.error(`[${TAG}] ${msg}`)
    stateLog(msg)
    return 2
  }
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectRun) process.exit(await main())
