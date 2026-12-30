#!/usr/bin/env node
// 切流前预构建目标色的边缘 JS/CSS 合并包：写 manifest.prebuild-<color>.json，不碰当前活跃色的 manifest.json。
// 任何失败都不阻断部署（退出码恒 0），切流后由边缘/守望按既有路径兜底重建。
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, unlinkSync, appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { argOfValue as argOf } from '../../scripts/lib/script-utils.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
const LOG_DIR = join(REPO_ROOT, 'logs')
const LOG_FILE = join(LOG_DIR, 'edge-bundle-prebuild.log')

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`
  console.log(line)
  try {
    mkdirSync(LOG_DIR, { recursive: true })
    appendFileSync(LOG_FILE, line + '\n')
  } catch {}
}

const NODE = process.execPath
const color = argOf(process.argv, '--color')
const sha = argOf(process.argv, '--sha').toLowerCase()
const port = Number(argOf(process.argv, '--port'))

function fail(reason) {
  log(`WARN ${reason}（不阻断部署，切流后守望会按既有路径重建）`)
  process.exit(0)
}

if ((color !== 'blue' && color !== 'green') || !/^[0-9a-f]{7,40}$/.test(sha) || !(port > 0)) {
  fail(`参数无效 color=${color || '-'} sha=${sha || '-'} port=${port || '-'}`)
}

const jsDir = join(HERE, 'public-edge', 'js-bundles')
const cssDir = join(HERE, 'public-edge', 'css-bundles')
const jsManifest = join(jsDir, `manifest.prebuild-${color}.json`)
const cssManifest = join(cssDir, `manifest.prebuild-${color}.json`)
const expectedBuild = `${color}:${sha}`

function removeIfExists(file) {
  try {
    unlinkSync(file)
  } catch {}
}

function runBuilder(label, script, env, timeoutMs) {
  return new Promise((resolve) => {
    if (!existsSync(script)) {
      resolve({ ok: false, detail: `missing script ${script}` })
      return
    }
    const started = Date.now()
    let stdout = ''
    let stderr = ''
    let settled = false
    const child = spawn(NODE, [script], {
      cwd: REPO_ROOT,
      env: { ...process.env, ...env },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {}
    }, timeoutMs)
    child.stdout.on('data', (d) => {
      stdout += d.toString()
    })
    child.stderr.on('data', (d) => {
      stderr += d.toString()
    })
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      const elapsed = ((Date.now() - started) / 1000).toFixed(2)
      try {
        appendFileSync(LOG_FILE, `--- ${label} stdout ---\n${stdout}\n--- ${label} stderr ---\n${stderr}\n`)
      } catch {}
      resolve(result({ ok: true, elapsed }, { stdout, stderr }))
    }
    child.on('error', (err) => {
      finish(() => ({ ok: false, detail: `${label} spawn error: ${err.message}` }))
    })
    child.on('close', (code, signal) => {
      finish(() => {
        if (code !== 0) {
          const tail = String(stderr || stdout || '').trim().slice(-1200)
          return { ok: false, detail: `${label} exit=${code}${signal ? ' signal=' + signal : ''} tail=${tail}` }
        }
        return { ok: true, elapsed: ((Date.now() - started) / 1000).toFixed(2) }
      })
    })
  })
}

function runBuilderSync(label, script, env, timeoutMs) {
  if (!existsSync(script)) return { ok: false, detail: `missing script ${script}` }
  const started = Date.now()
  const res = spawnSync(NODE, [script], {
    cwd: REPO_ROOT,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  })
  const elapsed = ((Date.now() - started) / 1000).toFixed(2)
  try {
    appendFileSync(LOG_FILE, `--- ${label} stdout ---\n${res.stdout || ''}\n--- ${label} stderr ---\n${res.stderr || ''}\n`)
  } catch {}
  if (res.error) return { ok: false, detail: `${label} spawn error: ${res.error.message}`, elapsed }
  if (res.status !== 0) {
    const tail = String(res.stderr || res.stdout || '').trim().slice(-1200)
    return { ok: false, detail: `${label} exit=${res.status} tail=${tail}`, elapsed }
  }
  return { ok: true, elapsed }
}

function manifestOk(file, kind) {
  try {
    const m = JSON.parse(readFileSync(file, 'utf8'))
    if (!m || m.version !== 1 || m.build !== expectedBuild) return false
    if (kind === 'js') {
      if (!m.core || !m.routes || !Object.keys(m.routes).length) return false
      const names = new Set([m.core, m.idle].filter(Boolean))
      for (const r of Object.values(m.routes)) {
        if (!r) continue
        for (const k of ['head', 'tail', 'extra', 'app']) if (r[k]) names.add(r[k])
      }
      for (const n of names) {
        if (!existsSync(join(jsDir, n)) || !existsSync(join(jsDir, n + '.br')) || !existsSync(join(jsDir, n + '.gz'))) return false
      }
      return true
    }
    if (!m.routes || !Object.keys(m.routes).length) return false
    const names = new Set(Object.values(m.routes).map((r) => r && r.bundle).filter(Boolean))
    if (!names.size) return false
    for (const n of names) {
      if (!existsSync(join(cssDir, n)) || !existsSync(join(cssDir, n + '.br')) || !existsSync(join(cssDir, n + '.gz'))) return false
    }
    return true
  } catch {
    return false
  }
}

async function main() {
  mkdirSync(LOG_DIR, { recursive: true })
  // 先清掉同色旧预构建清单，避免本轮任一步失败时误提升旧清单。
  removeIfExists(jsManifest)
  removeIfExists(cssManifest)
  const start = Date.now()
  log(`PREBUILD start target=${expectedBuild} port=${port}`)
  const env = {
    IHUI_EDGE_TARGET_COLOR: color,
    IHUI_EDGE_TARGET_SHA: sha,
    IHUI_EDGE_TARGET_PORT: String(port),
  }
  // 2026-12-31 极致提速：JS 与 CSS 合并包互不依赖，改为两路并行预构建，
  // 后者不再等 JS 清单写盘；耗时从 JS+CSS 串行 28s 压到两路较大值。
  const [js, css] = await Promise.all([
    runBuilder('js', join(HERE, 'build-edge-js-bundles.mjs'), {
      ...env,
      IHUI_EDGE_MANIFEST_NAME: `manifest.prebuild-${color}.json`,
    }, 180000),
    runBuilder('css', join(HERE, 'build-edge-css-bundles.mjs'), {
      ...env,
      IHUI_EDGE_CSS_MANIFEST_NAME: `manifest.prebuild-${color}.json`,
    }, 90000),
  ])
  if (!js.ok) {
    log(`WARN js 预构建失败: ${js.detail}`)
    removeIfExists(jsManifest)
  } else {
    log(`js 预构建完成 ${js.elapsed}s manifestOk=${manifestOk(jsManifest, 'js')}`)
  }
  if (!css.ok) {
    log(`WARN css 预构建失败: ${css.detail}`)
    removeIfExists(cssManifest)
  } else {
    log(`css 预构建完成 ${css.elapsed}s manifestOk=${manifestOk(cssManifest, 'css')}`)
  }
  if (!manifestOk(jsManifest, 'js') || !manifestOk(cssManifest, 'css')) {
    removeIfExists(jsManifest)
    removeIfExists(cssManifest)
    log(`WARN 预构建产物校验未通过，已清理预构建清单（总耗时 ${((Date.now() - start) / 1000).toFixed(2)}s）`)
    return
  }
  log(`PREBUILD OK target=${expectedBuild} cost=${((Date.now() - start) / 1000).toFixed(2)}s`)
}

try {
  await main()
} catch (err) {
  fail(`异常 ${err && err.message ? err.message : err}`)
}
process.exit(0)