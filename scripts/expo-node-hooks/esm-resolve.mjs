// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 构建期 ESM loader：补齐 Expo SDK 57 产物里按 Metro 规则省略的扩展名，
// 并为 node_modules 下的 .ts/.tsx 提供 ESM 侧的类型剥离（Node 22 默认拒绝）。
import { existsSync, readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SUFFIXES = ['.js', '.mjs', '.cjs', '.json', '.ts', '.tsx']
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PNPM_STORE = path.join(REPO_ROOT, 'node_modules', '.pnpm')

// 仓库根的 node_modules 只有软链层，@babel/core 实际只存在于 .pnpm 的副本目录里，按目录名扫描定位
function pnpmPackageDir(name) {
  const prefix = name.replace('/', '+') + '@'
  let dirs = []
  try {
    dirs = readdirSync(PNPM_STORE)
      .filter((dir) => dir.startsWith(prefix))
      .sort()
      .reverse()
  } catch {
    return null
  }
  for (const dir of dirs) {
    const candidate = path.join(PNPM_STORE, dir, 'node_modules', ...name.split('/'))
    if (existsSync(candidate)) return candidate
  }
  return null
}

let babelCore = null
let presetTypescript = null
function ensureBabel() {
  if (babelCore) return
  const coreDir = pnpmPackageDir('@babel/core')
  const presetDir = pnpmPackageDir('@babel/preset-typescript')
  if (!coreDir || !presetDir) throw new Error('@babel/core 或 @babel/preset-typescript 未找到')
  babelCore = createRequire(path.join(coreDir, 'package.json'))(coreDir)
  presetTypescript = createRequire(path.join(presetDir, 'package.json'))(presetDir)
}

function guess(base) {
  for (const suffix of SUFFIXES) {
    const candidate = base + suffix
    if (existsSync(candidate)) {
      return { url: pathToFileURL(candidate).href, shortCircuit: true, format: suffix === '.json' ? 'json' : undefined }
    }
  }
  for (const suffix of SUFFIXES) {
    const candidate = path.join(base, 'index' + suffix)
    if (existsSync(candidate)) {
      return { url: pathToFileURL(candidate).href, shortCircuit: true, format: suffix === '.json' ? 'json' : undefined }
    }
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context)
  } catch (err) {
    const parent = context && context.parentURL
    if (!parent || !parent.startsWith('file:')) throw err

    if (specifier.startsWith('.') || specifier.startsWith('/')) {
      const base = path.resolve(path.dirname(fileURLToPath(parent)), specifier)
      const hit = guess(base)
      if (hit) return hit
      throw err
    }

    // 裸包名里省略扩展名的子路径（如 @react-native/assets-registry/registry）交给 CJS 解析器补齐
    try {
      const resolved = createRequire(parent).resolve(specifier)
      return { url: pathToFileURL(resolved).href, shortCircuit: true }
    } catch {
      // ignore
    }
    for (const suffix of SUFFIXES) {
      try {
        return await nextResolve(specifier + suffix, context)
      } catch {
        // ignore
      }
    }
    throw err
  }
}

export async function load(url, context, nextLoad) {
  const isTs = url.endsWith('.ts') || url.endsWith('.tsx')
  if (!isTs || !url.includes('/node_modules/')) {
    return nextLoad(url, context)
  }
  const filename = fileURLToPath(url)
  const source = await readFile(filename, 'utf8')
  ensureBabel()
  const isTsx = url.endsWith('.tsx')
  const result = babelCore.transformSync(source, {
    filename,
    babelrc: false,
    configFile: false,
    sourceType: 'module',
    presets: [[presetTypescript, { allExtensions: true, isTSX: isTsx, allowDeclareFields: true }]],
  })
  return { format: 'module', source: result.code, shortCircuit: true }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
