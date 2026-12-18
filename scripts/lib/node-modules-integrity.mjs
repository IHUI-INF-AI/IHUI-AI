// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `node_modules` 完整性自检(单一真相源)。
 *
 * 背景:同机并发 `pnpm install` 曾把 `.pnpm` 里大量包实体清成残缺目录(实测 42 个包、
 * 479 个文件丢失,webpack/ejs/stylelint/playwright 等 bin 目标全没),症状是 tsc 满屏
 * 假错、dev server 500、CLI 报 ENOENT。入口守卫(`scripts/lib/pnpm-entry-guard.mjs`)
 * 已挡住「再次互相清空」,但**已经坏掉的树**需要一条可重复的诊断命令,而不是靠人肉翻日志。
 *
 * 本模块用 pnpm 自己的 store 索引(`<store>/v<NN>/index.db` 的 `package_index` 表,
 * 每行 data 为 msgpack,含每个文件的 digest/size/mode)与磁盘上的虚拟仓逐包对账:
 *   - missing:      索引里有、磁盘上没有 → 真损坏(exit 1)
 *   - sizeMismatch: 大小不符 → 只警告(项目 postinstall 会合法改写部分包文件)
 *   - dangling:     指向不存在目标的符号链接 → 只统计,按平台可选依赖归因
 *
 * 判据来源单一:文件定位规则(store CAFS 命名 = digest 前 2 位为目录、其余为文件名,
 * 可执行位文件带 `-exec` 后缀)只在这里实现一次。
 */

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const requireBuiltin = createRequire(import.meta.url)

/** MSGPACK 索引行解包:优先仓库内 msgpackr,找不到返回 null(调用方转「未判定」)。 */
export async function loadUnpacker(repoRoot) {
  const direct = path.join(repoRoot, 'node_modules', 'msgpackr')
  const candidates = []
  if (fs.existsSync(direct)) candidates.push(direct)
  const pnpmDir = path.join(repoRoot, 'node_modules', '.pnpm')
  if (fs.existsSync(pnpmDir)) {
    for (const name of fs.readdirSync(pnpmDir)) {
      if (!name.startsWith('msgpackr@')) continue
      const entry = path.join(pnpmDir, name, 'node_modules', 'msgpackr')
      if (fs.existsSync(path.join(entry, 'unpack.js'))) candidates.push(entry)
    }
  }
  for (const dir of candidates) {
    try {
      const mod = await import(pathToFileURL(path.join(dir, 'unpack.js')).href)
      if (typeof mod.unpack === 'function') return mod.unpack
    } catch {
      // 继续尝试下一个候选
    }
  }
  return null
}

/** 从 pnpm 配置推断 store 根目录:.modules.yaml 优先,退回 pnpm-workspace.yaml。 */
export function resolveStoreDir(repoRoot) {
  const modulesYaml = path.join(repoRoot, 'node_modules', '.modules.yaml')
  if (fs.existsSync(modulesYaml)) {
    const matched = fs.readFileSync(modulesYaml, 'utf8').match(/^storeDir:\s*(.+)$/m)
    if (matched) {
      const raw = matched[1].trim().replace(/^['"]|['"]$/g, '')
      if (raw && fs.existsSync(raw)) return raw
    }
  }
  const workspaceYaml = path.join(repoRoot, 'pnpm-workspace.yaml')
  if (fs.existsSync(workspaceYaml)) {
    const matched = fs.readFileSync(workspaceYaml, 'utf8').match(/^\s*storeDir:\s*(.+)$/m)
    if (matched) {
      const raw = matched[1].trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '')
      if (raw && fs.existsSync(raw)) return raw
    }
  }
  return null
}

/** store 版本目录形如 `<store>/v11`(含 index.db 与 files/),按内容探测而不是写死版本号。 */
export function resolveStoreVersionDir(storeDir) {
  if (!storeDir || !fs.existsSync(storeDir)) return null
  for (const name of fs.readdirSync(storeDir)) {
    const dir = path.join(storeDir, name)
    let isDir = false
    try {
      isDir = fs.statSync(dir).isDirectory()
    } catch {
      continue
    }
    if (!isDir) continue
    if (fs.existsSync(path.join(dir, 'index.db')) && fs.existsSync(path.join(dir, 'files'))) {
      return dir
    }
  }
  return null
}

/**
 * 读 store 索引。
 * @returns {Map<string, {files: Record<string, {digest: string, size: number, mode: number}>}>}
 *   key = `name@version`
 */
export function readStoreIndex(versionDir, unpack) {
  // node:sqlite 是 Node 22.5+ 内置模块;低版本抛错由调用方转「未判定」
  const { DatabaseSync } = requireBuiltin('node:sqlite')
  const db = new DatabaseSync(path.join(versionDir, 'index.db'), { readOnly: true })
  const rows = db.prepare('select data from package_index').all()
  db.close()
  const byNv = new Map()
  for (const row of rows) {
    try {
      const parsed = unpack(row.data)
      const manifest = parsed && parsed.manifest
      if (!manifest || !manifest.name || !manifest.version) continue
      const key = `${manifest.name}@${manifest.version}`
      if (!byNv.has(key)) byNv.set(key, { files: parsed.files || {} })
    } catch {
      // 单行损坏不影响整体对账
    }
  }
  return byNv
}

/**
 * 列出虚拟仓里真实存在的包目录。
 * @returns {{dir: string, realDir: string, name: string, version: string}[]}
 */
export function listVirtualPackages(pnpmRoot) {
  const result = []
  const seen = new Set()
  const pushPackage = (dir) => {
    let realDir
    try {
      realDir = fs.realpathSync(dir)
    } catch {
      return
    }
    if (seen.has(realDir)) return
    let manifest
    try {
      manifest = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
    } catch {
      return
    }
    if (!manifest.name || !manifest.version) return
    seen.add(realDir)
    result.push({ dir, realDir, name: manifest.name, version: manifest.version })
  }
  const walkScope = (scopeDir) => {
    let subs
    try {
      subs = fs.readdirSync(scopeDir, { withFileTypes: true })
    } catch {
      return
    }
    for (const sub of subs) {
      if (!sub.isDirectory()) continue
      pushPackage(path.join(scopeDir, sub.name))
    }
  }
  let entries
  try {
    entries = fs.readdirSync(pnpmRoot, { withFileTypes: true })
  } catch {
    return result
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === 'node_modules') continue
    const nodeModules = path.join(pnpmRoot, entry.name, 'node_modules')
    let children
    try {
      children = fs.readdirSync(nodeModules, { withFileTypes: true })
    } catch {
      continue
    }
    for (const child of children) {
      if (child.name.startsWith('.')) continue
      if (child.name.startsWith('@')) {
        walkScope(path.join(nodeModules, child.name))
      } else {
        pushPackage(path.join(nodeModules, child.name))
      }
    }
  }
  return result
}

/** store CAFS 文件定位:可执行位文件优先 `-exec` 后缀。 */
export function storeFilePath(filesDir, meta) {
  const digest = meta.digest
  if (typeof digest !== 'string' || digest.length < 3) return null
  const dir = path.join(filesDir, digest.slice(0, 2))
  const base = digest.slice(2)
  const executable = typeof meta.mode === 'number' ? (meta.mode & 0o111) !== 0 : false
  const order = executable ? [`${base}-exec`, base] : [base, `${base}-exec`]
  for (const name of order) {
    const full = path.join(dir, name)
    if (fs.existsSync(full)) return full
  }
  return null
}

/** 判断磁盘文件是否为 store 文件的严格前缀(截断特征:被中途写断,内容完全一致但更短)。 */
export function isPrefixOf(diskFile, storeFile, diskSize) {
  let fd1
  let fd2
  try {
    fd1 = fs.openSync(diskFile, 'r')
    fd2 = fs.openSync(storeFile, 'r')
    const CHUNK = 1 << 16
    const buf1 = Buffer.alloc(CHUNK)
    const buf2 = Buffer.alloc(CHUNK)
    let offset = 0
    while (offset < diskSize) {
      const want = Math.min(CHUNK, diskSize - offset)
      const n1 = fs.readSync(fd1, buf1, 0, want, offset)
      const n2 = fs.readSync(fd2, buf2, 0, want, offset)
      if (n1 !== n2 || n1 === 0) return false
      if (!buf1.subarray(0, n1).equals(buf2.subarray(0, n2))) return false
      offset += n1
    }
    return true
  } catch {
    return false
  } finally {
    if (fd1 !== undefined) fs.closeSync(fd1)
    if (fd2 !== undefined) fs.closeSync(fd2)
  }
}

/**
 * 逐包对账(纯逻辑,不做 IO 之外的副作用,便于测试注入 expectedByNv)。
 * @returns {{
 *   packagesChecked: number,
 *   filesChecked: number,
 *   unmatched: string[],
 *   missing: {pkg: string, rel: string}[],
 *   sizeMismatch: {pkg: string, rel: string, expected: number, actual: number}[],
 *   storeMissing: {pkg: string, rel: string, digest: string}[],
 * }}
 */
export function verifyPackages({ pnpmRoot, filesDir, expectedByNv, packages = listVirtualPackages(pnpmRoot) }) {
  const missing = []
  const sizeMismatch = []
  const storeMissing = []
  const unmatched = []
  let filesChecked = 0
  let packagesChecked = 0

  for (const pkg of packages) {
    const key = `${pkg.name}@${pkg.version}`
    const expected = expectedByNv.get(key)
    if (!expected) {
      unmatched.push(key)
      continue
    }
    packagesChecked += 1
    for (const [rel, meta] of Object.entries(expected.files)) {
      filesChecked += 1
      const target = path.join(pkg.dir, rel)
      let stat
      try {
        stat = fs.lstatSync(target)
      } catch {
        missing.push({ pkg: key, rel })
        continue
      }
      if (!stat.isFile()) {
        missing.push({ pkg: key, rel })
        continue
      }
      if (typeof meta.size === 'number' && stat.size !== meta.size) {
        // 大小不符分两类:磁盘是 store 的严格前缀 = 写断了(判红);否则按项目补丁改写处理(只警告)
        let truncated = false
        if (filesDir && stat.size < meta.size) {
          const src = storeFilePath(filesDir, meta)
          if (src) truncated = isPrefixOf(target, src, stat.size)
        }
        sizeMismatch.push({ pkg: key, rel, expected: meta.size, actual: stat.size, truncated })
        continue
      }
      // 文件在位且大小一致:顺带确认 store 源仍在,便于判断能否就地恢复
      if (filesDir && meta.digest && !storeFilePath(filesDir, meta)) {
        storeMissing.push({ pkg: key, rel, digest: String(meta.digest).slice(0, 12) })
      }
    }
  }

  return { packagesChecked, filesChecked, unmatched, missing, sizeMismatch, storeMissing }
}

/**
 * 从 store 恢复缺失文件(默认只演练,apply=true 才落盘)。
 * 优先硬链接(同卷零拷贝),失败退回复制;不动已存在的文件、不动大小不符的文件
 * (后者由项目 postinstall 合法改写,强盖会破坏补丁)。
 */
export function restoreMissingFiles({ pnpmRoot, filesDir, expectedByNv, packages = listVirtualPackages(pnpmRoot), apply = false, limit = Infinity }) {
  const restored = []
  const failed = []
  const storeMissing = []
  let planned = 0
  let truncatedFixed = 0

  for (const pkg of packages) {
    if (restored.length + failed.length >= limit) break
    const key = `${pkg.name}@${pkg.version}`
    const expected = expectedByNv.get(key)
    if (!expected) continue
    for (const [rel, meta] of Object.entries(expected.files)) {
      if (restored.length + failed.length >= limit) break
      const target = path.join(pkg.dir, rel)
      const source = storeFilePath(filesDir, meta)
      let needsRestore = false

      if (!fs.existsSync(target)) {
        needsRestore = true
      } else if (source && typeof meta.size === 'number') {
        // 已存在但被写断(严格前缀)才覆盖;合法补丁改写(内容不同)一律不动
        let stat
        try {
          stat = fs.lstatSync(target)
        } catch {
          stat = null
        }
        if (stat && stat.isFile() && stat.size < meta.size && isPrefixOf(target, source, stat.size)) {
          needsRestore = true
          truncatedFixed += 1
        }
      }

      if (!needsRestore) continue
      planned += 1
      if (!source) {
        storeMissing.push({ pkg: key, rel, digest: String(meta.digest).slice(0, 12) })
        continue
      }
      if (!apply) {
        restored.push({ pkg: key, rel, mode: 'dry-run' })
        continue
      }
      try {
        fs.mkdirSync(path.dirname(target), { recursive: true })
        try {
          fs.linkSync(source, target)
        } catch {
          fs.rmSync(target, { force: true })
          fs.copyFileSync(source, target)
        }
        if (typeof meta.mode === 'number') {
          try {
            fs.chmodSync(target, meta.mode)
          } catch {
            // Windows 上 chmod 只影响只读位,失败不致命
          }
        }
        restored.push({ pkg: key, rel, mode: 'linked' })
      } catch (error) {
        failed.push({ pkg: key, rel, error: error.message })
      }
    }
  }

  return { planned, truncatedFixed, restored, failed, storeMissing }
}

/** 统计悬空符号链接(只报数,不判红:pnpm 会为非本平台的可选依赖保留链接)。 */
export function scanDanglingLinks(roots) {
  const dangling = []
  let links = 0
  const walk = (dir, depth) => {
    if (depth > 24) return
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      let stat
      try {
        stat = fs.lstatSync(full)
      } catch {
        continue
      }
      if (stat.isSymbolicLink()) {
        links += 1
        if (!fs.existsSync(full)) dangling.push(full)
        continue
      }
      if (stat.isDirectory()) walk(full, depth + 1)
    }
  }
  for (const root of roots) {
    if (fs.existsSync(root)) walk(root, 0)
  }
  return { links, dangling }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
