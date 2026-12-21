#!/usr/bin/env node
// 切流后把目标色预构建清单提升为标准 manifest.json（仅当 build 身份精确匹配且产物齐全）。
// 失败不阻断部署（退出码恒 0），缺失时由守望按既有路径重建。
import { existsSync, readFileSync, writeFileSync, renameSync, copyFileSync, unlinkSync, appendFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
const LOG_FILE = join(REPO_ROOT, 'logs', 'edge-bundle-prebuild.log')

function argOf(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? String(process.argv[i + 1] || '').trim() : ''
}
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`
  console.log(line)
  try {
    mkdirSync(dirname(LOG_FILE), { recursive: true })
    appendFileSync(LOG_FILE, line + '\n')
  } catch {}
}

const color = argOf('--color')
const sha = argOf('--sha').toLowerCase()
const expectedBuild = `${color}:${sha}`

function assetsOk(dir, manifest, kind) {
  if (kind === 'js') {
    const names = new Set([manifest.core, manifest.idle].filter(Boolean))
    for (const r of Object.values(manifest.routes || {})) {
      if (!r) continue
      for (const k of ['head', 'tail', 'extra', 'app']) if (r[k]) names.add(r[k])
    }
    for (const n of names) {
      if (!existsSync(join(dir, n)) || !existsSync(join(dir, n + '.br')) || !existsSync(join(dir, n + '.gz'))) return false
    }
    return true
  }
  const names = new Set(Object.values(manifest.routes || {}).map((r) => r && r.bundle).filter(Boolean))
  for (const n of names) {
    if (!existsSync(join(dir, n)) || !existsSync(join(dir, n + '.br')) || !existsSync(join(dir, n + '.gz'))) return false
  }
  return names.size > 0
}

function promoteOne(kind, dir) {
  const prePath = join(dir, `manifest.prebuild-${color}.json`)
  const stdPath = join(dir, 'manifest.json')
  if (!existsSync(prePath)) {
    log(`PROMOTE ${kind} skip: no prebuild manifest`)
    return false
  }
  let manifest
  try {
    manifest = JSON.parse(readFileSync(prePath, 'utf8'))
  } catch (err) {
    log(`PROMOTE ${kind} skip: bad json ${err.message}`)
    return false
  }
  if (!manifest || manifest.build !== expectedBuild) {
    log(`PROMOTE ${kind} skip: build mismatch (${manifest && manifest.build ? manifest.build : 'none'} != ${expectedBuild})`)
    return false
  }
  if (!assetsOk(dir, manifest, kind)) {
    log(`PROMOTE ${kind} skip: assets missing`)
    return false
  }
  const tmp = `${stdPath}.promote-${process.pid}.tmp`
  try {
    unlinkSync(tmp)
  } catch {}
  try {
    writeFileSync(tmp, readFileSync(prePath))
    try {
      renameSync(tmp, stdPath)
    } catch {
      // Windows 个别文件占用场景 rename 覆盖失败时退回原地覆盖，标准清单始终可读。
      copyFileSync(tmp, stdPath)
      try {
        unlinkSync(tmp)
      } catch {}
    }
    try {
      unlinkSync(prePath)
    } catch {}
    log(`PROMOTE ${kind} OK build=${expectedBuild}`)
    return true
  } catch (err) {
    log(`PROMOTE ${kind} FAIL ${err.message}`)
    try {
      unlinkSync(tmp)
    } catch {}
    return false
  }
}

try {
  if ((color !== 'blue' && color !== 'green') || !/^[0-9a-f]{7,40}$/.test(sha)) {
    log(`PROMOTE skip: invalid args color=${color || '-'} sha=${sha || '-'}`)
  } else {
    log(`PROMOTE start target=${expectedBuild}`)
    promoteOne('js', join(HERE, 'public-edge', 'js-bundles'))
    promoteOne('css', join(HERE, 'public-edge', 'css-bundles'))
    log(`PROMOTE done target=${expectedBuild}`)
  }
} catch (err) {
  log(`PROMOTE WARN ${err && err.message ? err.message : err}`)
}
process.exit(0)