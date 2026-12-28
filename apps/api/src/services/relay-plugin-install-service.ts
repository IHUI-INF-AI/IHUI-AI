// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件安装管理服务（2026-12-20 立，对标 Magpie 插件市场安装 / 卸载）。
 *
 * 支持两种来源：
 * - `github:owner/repo`：拉取 GitHub 仓库 tarball 解到 `<插件目录>/<repo>`，有 dependencies 时静默忽略脚本安装依赖；
 * - `npm:<pkg>`（含 scoped）：`npm install --ignore-scripts --omit=dev` 到插件目录的 `node_modules`。
 * 覆盖安装 / 卸载 / 启停 / options / 按来源记录一键更新。
 */
import { execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import {
  listPluginModuleEntries,
  readPluginPackageDefaults,
  readPluginState,
  removePluginState,
  resetMiddlewarePluginCache,
  resolvePluginDir,
  updatePluginState,
} from './relay-plugin-middleware.js'
import {
  fetchGithubTarballWithMirror,
  isNpmRetryableError,
  resolveMirrorSettings,
} from './relay-mirror-fallback.js'

const execFileAsync = promisify(execFile)
const GITHUB_SPEC_RE = /^github:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/
const NPM_SPEC_RE = /^npm:((?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+)$/
const NPM_NAME_RE = /^(?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+$/

export interface InstalledPluginInfo {
  name: string
  path: string
  enabled: boolean
  options: Record<string, unknown>
  /** 记录过的安装来源（用于一键更新） */
  source?: string
}

export interface InstallPluginResult {
  source: 'github' | 'npm'
  name: string
  path: string
  dependenciesInstalled: boolean
}

export interface InstallPluginOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function tarExecutable(): string {
  if (process.platform === 'win32') {
    const systemTar = path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
    if (existsSync(systemTar)) return systemTar
  }
  return 'tar'
}

async function runCommand(
  command: string,
  args: string[],
  timeoutMs: number,
): Promise<{ stdout: string; stderr: string }> {
  const res = await execFileAsync(command, args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
    ...(process.platform === 'win32' ? { shell: true } : {}),
  })
  return { stdout: String(res.stdout ?? ''), stderr: String(res.stderr ?? '') }
}

async function npmInstallInto(
  prefix: string,
  spec: string,
  timeoutMs: number,
  registry?: string,
): Promise<void> {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  await runCommand(
    npm,
    [
      'install',
      '--prefix',
      prefix,
      '--ignore-scripts',
      '--omit=dev',
      '--no-audit',
      '--no-fund',
      ...(registry ? ['--registry', registry] : []),
      ...(spec ? [spec] : []),
    ],
    timeoutMs,
  )
}

function packageNameOf(pkg: Record<string, unknown>, fallback: string): string {
  const named = typeof pkg['name'] === 'string' && pkg['name'].trim() ? pkg['name'].trim() : ''
  if (named) return named
  const magpie = pkg['magpie']
  if (magpie && typeof magpie === 'object' && !Array.isArray(magpie)) {
    const mName = (magpie as Record<string, unknown>)['name']
    if (typeof mName === 'string' && mName.trim()) return mName.trim()
  }
  return fallback
}

function hasDependencies(pkg: Record<string, unknown>): boolean {
  const deps = pkg['dependencies']
  return !!deps && typeof deps === 'object' && !Array.isArray(deps) && Object.keys(deps).length > 0
}

async function readPackageJson(dir: string): Promise<Record<string, unknown>> {
  try {
    const raw = await readFile(path.join(dir, 'package.json'), 'utf8')
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

async function installFromGithub(
  owner: string,
  repo: string,
  opts: Required<InstallPluginOptions>,
): Promise<InstallPluginResult> {
  const pluginDir = resolvePluginDir()
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'ihui-plugin-install-'))
  const archive = path.join(tmp, 'plugin.tar.gz')
  const stage = path.join(tmp, 'stage')
  try {
    const mirrorSettings = resolveMirrorSettings()
    const download = await fetchGithubTarballWithMirror(owner, repo, mirrorSettings, opts.fetchImpl)
    await writeFile(archive, Buffer.from(await download.response.arrayBuffer()))
    await mkdir(stage, { recursive: true })
    await runCommand(tarExecutable(), ['-xzf', archive, '-C', stage], opts.timeoutMs)
    const stageEntries = await readdir(stage, { withFileTypes: true })
    let extracted = stage
    if (!existsSync(path.join(stage, 'package.json'))) {
      const dirs = stageEntries.filter((e) => e.isDirectory())
      if (dirs.length !== 1) throw new Error('GitHub 仓库压缩包结构无法识别')
      extracted = path.join(stage, dirs[0]!.name)
    }
    const pkg = await readPackageJson(extracted)
    const pkgName = packageNameOf(pkg, repo)
    const target = path.join(pluginDir, repo)
    await mkdir(pluginDir, { recursive: true })
    await rm(target, { recursive: true, force: true })
    await cp(extracted, target, { recursive: true })
    let dependenciesInstalled = false
    if (hasDependencies(pkg)) {
      try {
        await npmInstallInto(target, '', opts.timeoutMs)
      } catch (firstErr) {
        const firstMessage = errorText(firstErr)
        if (mirrorSettings.enabled && isNpmRetryableError(firstMessage)) {
          try {
            await npmInstallInto(target, '', opts.timeoutMs, mirrorSettings.npmRegistry)
          } catch (mirrorErr) {
            await rm(target, { recursive: true, force: true })
            throw new Error(
              `安装插件依赖失败：官方 ${firstMessage}，镜像（${mirrorSettings.npmRegistry}）${errorText(mirrorErr)}`,
            )
          }
        } else {
          await rm(target, { recursive: true, force: true })
          throw new Error(`安装插件依赖失败：${firstMessage}`)
        }
        dependenciesInstalled = true
      }
      dependenciesInstalled = true
    }
    return {
      source: 'github',
      name: pkgName,
      path: target,
      dependenciesInstalled,
    }
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}

async function installFromNpm(
  pkgName: string,
  opts: Required<InstallPluginOptions>,
): Promise<InstallPluginResult> {
  if (!NPM_NAME_RE.test(pkgName)) throw new Error('npm 包名不合法')
  const pluginDir = resolvePluginDir()
  await mkdir(pluginDir, { recursive: true })
  const mirrors = resolveMirrorSettings()
  try {
    await npmInstallInto(pluginDir, pkgName, opts.timeoutMs)
  } catch (e) {
    const firstMessage = errorText(e)
    if (mirrors.enabled && isNpmRetryableError(firstMessage)) {
      try {
        await npmInstallInto(pluginDir, pkgName, opts.timeoutMs, mirrors.npmRegistry)
      } catch (mirrorErr) {
        throw new Error(
          `npm 安装失败：官方 ${firstMessage}，镜像（${mirrors.npmRegistry}）${errorText(mirrorErr)}`,
        )
      }
    } else {
      throw new Error(`npm 安装失败：${firstMessage}`)
    }
  }
  const target = path.join(pluginDir, 'node_modules', ...pkgName.split('/'))
  if (!existsSync(target)) throw new Error(`npm 安装后未找到包目录：${pkgName}`)
  const pkg = await readPackageJson(target)
  return {
    source: 'npm',
    name: packageNameOf(pkg, pkgName),
    path: target,
    dependenciesInstalled: false,
  }
}

function normalizeSpecSource(trimmed: string): string | null {
  const gh = GITHUB_SPEC_RE.exec(trimmed)
  if (gh) return `github:${gh[1]}/${gh[2]}`
  const npmMatch = NPM_SPEC_RE.exec(trimmed)
  if (npmMatch) return `npm:${npmMatch[1]}`
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) return `github:${trimmed}`
  if (NPM_NAME_RE.test(trimmed)) return `npm:${trimmed}`
  return null
}

function rememberPluginSource(pluginDir: string, name: string, source: string): void {
  try {
    const matched = resolveInstalledEntry(pluginDir, name)
    updatePluginState(matched?.key ?? name, { source })
  } catch {
    // 来源记录失败不影响安装结果
  }
}

/** 安装插件：`github:owner/repo` 或 `npm:pkg`（也接受裸 `owner/repo` 与裸包名）。 */
export async function installPluginFromSpec(
  spec: string,
  options: InstallPluginOptions = {},
): Promise<InstallPluginResult> {
  const trimmed = spec.trim()
  const normalized = normalizeSpecSource(trimmed)
  if (!normalized) throw new Error('不支持的插件来源：请使用 github:owner/repo 或 npm:包名')
  const opts: Required<InstallPluginOptions> = {
    fetchImpl: options.fetchImpl ?? fetch,
    timeoutMs: options.timeoutMs ?? 120_000,
  }
  const result = normalized.startsWith('github:')
    ? await installFromGithub(
        normalized.slice('github:'.length).split('/')[0]!,
        normalized.slice('github:'.length).split('/')[1]!,
        opts,
      )
    : await installFromNpm(normalized.slice('npm:'.length), opts)
  rememberPluginSource(resolvePluginDir(), result.name, normalized)
  return result
}

/** 列出插件目录内已安装的可导入插件入口（含被停用项；enabled/options 来自 plugins.json）。 */
export async function listInstalledPlugins(): Promise<InstalledPluginInfo[]> {
  const dir = resolvePluginDir()
  if (!dir || !existsSync(dir)) return []
  const state = readPluginState()
  return listPluginModuleEntries(dir, { includeDisabled: true }).map((entry) => {
    const saved = state.plugins[entry.fallbackName]
    const defaults = readPluginPackageDefaults(entry.file, dir)
    const mergedOptions = { ...defaults, ...(saved?.options ?? {}) }
    return {
      name: entry.fallbackName,
      path: path.relative(dir, entry.file).split(path.sep).join('/'),
      enabled: saved?.enabled !== false,
      options: mergedOptions,
      ...(saved?.source ? { source: saved.source } : {}),
    }
  })
}

export interface PluginUpdateResult {
  updated: Array<{ name: string; source: string; path: string }>
  failed: Array<{ name: string; error: string }>
}

/** 更新指定插件（缺省更新全部有来源记录的插件）：按 plugins.json 记录的来源重新安装。 */
export async function updatePlugins(
  nameOrPath?: string,
  options: InstallPluginOptions = {},
): Promise<PluginUpdateResult> {
  const dir = resolvePluginDir()
  if (!dir || !existsSync(dir)) throw new Error('插件目录不存在')
  const state = readPluginState()
  const targets: Array<{ name: string; source: string }> = []
  if (nameOrPath?.trim()) {
    const matched = resolveInstalledEntry(dir, nameOrPath)
    if (!matched) throw new Error(`未找到已安装插件：${nameOrPath.trim()}`)
    const source = state.plugins[matched.key]?.source
    if (!source) throw new Error(`插件 ${matched.key} 缺少安装来源，无法自动更新`)
    targets.push({ name: matched.key, source })
  } else {
    for (const entry of listPluginModuleEntries(dir, { includeDisabled: true })) {
      const source = state.plugins[entry.fallbackName]?.source
      if (source) targets.push({ name: entry.fallbackName, source })
    }
    if (targets.length === 0) throw new Error('没有记录了安装来源的插件，无法批量更新')
  }
  const result: PluginUpdateResult = { updated: [], failed: [] }
  for (const target of targets) {
    try {
      const installed = await installPluginFromSpec(target.source, options)
      result.updated.push({ name: target.name, source: target.source, path: installed.path })
    } catch (e) {
      result.failed.push({ name: target.name, error: errorText(e) })
    }
  }
  resetMiddlewarePluginCache()
  return result
}

function resolveInstalledEntry(
  dir: string,
  nameOrPath: string,
): { key: string; rel: string } | null {
  const targetKey = nameOrPath.trim()
  if (!targetKey) return null
  for (const entry of listPluginModuleEntries(dir, { includeDisabled: true })) {
    const rel = path.relative(dir, entry.file).split(path.sep).join('/')
    if (entry.fallbackName === targetKey || rel === targetKey) {
      return { key: entry.fallbackName, rel }
    }
  }
  return null
}

/** 启用 / 停用已安装插件（写 plugins.json；停用后中间件/搜索/auth/pi 扫描均跳过）。 */
export async function setPluginEnabled(
  nameOrPath: string,
  enabled: boolean,
): Promise<{ name: string; enabled: boolean }> {
  const dir = resolvePluginDir()
  if (!dir || !existsSync(dir)) throw new Error('插件目录不存在')
  const matched = resolveInstalledEntry(dir, nameOrPath)
  if (!matched) throw new Error(`未找到已安装插件：${nameOrPath.trim()}`)
  updatePluginState(matched.key, { enabled })
  resetMiddlewarePluginCache()
  return { name: matched.key, enabled }
}

/** 保存插件 options（写 plugins.json，经中间件 ctx.options 下发）。 */
export async function setPluginOptions(
  nameOrPath: string,
  options: Record<string, unknown>,
): Promise<{ name: string; options: Record<string, unknown> }> {
  const dir = resolvePluginDir()
  if (!dir || !existsSync(dir)) throw new Error('插件目录不存在')
  const matched = resolveInstalledEntry(dir, nameOrPath)
  if (!matched) throw new Error(`未找到已安装插件：${nameOrPath.trim()}`)
  updatePluginState(matched.key, { options })
  resetMiddlewarePluginCache()
  return { name: matched.key, options }
}

/** 卸载插件：按已安装入口的项目名或相对路径匹配，只删除插件目录内对应入口。 */
export async function uninstallPlugin(
  nameOrPath: string,
): Promise<{ removed: boolean; name: string }> {
  const dir = resolvePluginDir()
  const targetKey = nameOrPath.trim()
  if (!dir || !targetKey) return { removed: false, name: targetKey }
  const resolvedDir = path.resolve(dir)
  const matched = new Set<string>()
  const matchedNames = new Set<string>([targetKey])
  for (const entry of listPluginModuleEntries(dir, { includeDisabled: true })) {
    const rel = path.relative(dir, entry.file).split(path.sep).join('/')
    if (entry.fallbackName !== targetKey && rel !== targetKey) continue
    matchedNames.add(entry.fallbackName)
    const abs = path.resolve(entry.file)
    if (!abs.startsWith(resolvedDir + path.sep)) continue
    if (rel.startsWith('node_modules/')) {
      const parts = rel.split('/')
      const pkgRel = parts[1]?.startsWith('@') ? parts.slice(1, 3).join('/') : parts[1]
      if (pkgRel) matched.add(path.join(resolvedDir, 'node_modules', ...pkgRel.split('/')))
    } else if (rel.includes('/')) {
      matched.add(path.join(resolvedDir, rel.split('/')[0]!))
    } else {
      matched.add(abs)
    }
  }
  let removed = false
  for (const abs of matched) {
    if (abs === resolvedDir || !abs.startsWith(resolvedDir + path.sep)) continue
    await rm(abs, { recursive: true, force: true })
    removed = true
  }
  if (removed) {
    for (const name of matchedNames) removePluginState(name)
    resetMiddlewarePluginCache()
  }
  return { removed, name: targetKey }
}
