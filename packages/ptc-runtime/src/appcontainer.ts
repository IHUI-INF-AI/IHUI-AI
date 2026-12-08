// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Windows AppContainer 内核沙箱。
 *
 * 这是可选的 OS 边界：helper 以 AppContainer 令牌启动 Node worker，
 * 文件/网络由内核按 AppContainer SID 的 ACL 与能力集裁决；Node
 * permission-model 仍可叠加。helper 只负责启动和等待，不读控制帧。
 * 控制帧走 stdin/stderr 的逐行 JSON（见 worker-transport）。
 */
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { PtcInvalidRequestError } from './errors.js'
import { PTC_APPCONTAINER_ACL_SOURCE } from './appcontainer-acl-source.js'
import { PTC_APPCONTAINER_HELPER_SOURCE } from './appcontainer-source.js'
import type { PtcSandboxPolicy } from './types.js'

interface Grant {
  path: string
  recursive: boolean
  write: boolean
}

const GRANT_ACCESS = 1
const REVOKE_ACCESS = 4
const READ_MASK = 0x1200a9
const MODIFY_MASK = 0x1301bf
const INHERIT_OBJECT_AND_CONTAINER = 3

function findCsc(): string {
  const windir = process.env.WINDIR ?? 'C:\\Windows'
  const candidates = [
    join(windir, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    join(windir, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
  ]
  for (const candidate of candidates) if (existsSync(candidate)) return candidate
  throw new PtcInvalidRequestError(
    'osSandbox 需要 Windows .NET Framework csc.exe 编译 AppContainer helper',
  )
}

function compileHelper(csc: string, sourcePath: string, outputPath: string): void {
  try {
    execFileSync(csc, ['/nologo', '/target:exe', `/out:${outputPath}`, sourcePath], {
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new PtcInvalidRequestError(`osSandbox helper 编译失败: ${detail}`)
  }
  if (!existsSync(outputPath)) {
    throw new PtcInvalidRequestError(`osSandbox helper 编译后不存在: ${outputPath}`)
  }
}

export class WindowsAppContainerSandbox {
  readonly helperPath: string
  readonly aclHelperPath: string
  readonly profileName: string
  readonly sid: string
  readonly workerDir: string
  private readonly grants = new Set<string>()
  private readonly grantList: Grant[] = []

  constructor(options: { workerDir: string; executablePath: string }) {
    if (process.platform !== 'win32') {
      throw new PtcInvalidRequestError('osSandbox 目前只实现 Windows AppContainer')
    }
    this.helperPath = join(options.workerDir, 'ihui-appcontainer-helper.exe')
    this.aclHelperPath = join(options.workerDir, 'ihui-acl-helper.exe')
    this.workerDir = options.workerDir
    const sourcePath = join(options.workerDir, 'ihui-appcontainer-helper.cs')
    writeFileSync(sourcePath, PTC_APPCONTAINER_HELPER_SOURCE, 'utf8')
    const aclSourcePath = join(options.workerDir, 'ihui-acl-helper.cs')
    writeFileSync(aclSourcePath, PTC_APPCONTAINER_ACL_SOURCE, 'utf8')
    const csc = findCsc()
    compileHelper(csc, sourcePath, this.helperPath)
    compileHelper(csc, aclSourcePath, this.aclHelperPath)
    this.profileName = `IHUI-PTC-${process.pid}-${randomBytes(6).toString('hex')}`
    try {
      this.sid = execFileSync(
        this.helperPath,
        ['--sid-only', '--name', this.profileName],
        { encoding: 'utf8', timeout: 20_000, windowsHide: true },
      ).trim()
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new PtcInvalidRequestError(`osSandbox AppContainer profile 创建失败: ${detail}`)
    }
    if (!/^S-1-15-2-/.test(this.sid)) {
      throw new PtcInvalidRequestError(`osSandbox 返回了非法 AppContainer SID: ${this.sid}`)
    }
    this.grant(options.workerDir, true, true, true)
    this.grant(options.executablePath, false, false, false)
    this.grant(dirname(options.executablePath), true, false, false)
  }

  prepare(_cwd: string, policy: PtcSandboxPolicy | undefined): void {
    for (const path of policy?.allowedReadPaths ?? []) this.grant(path, true, false, true)
    for (const path of policy?.allowedWritePaths ?? []) this.grant(path, true, true, true)
  }

  dispose(): void {
    for (const grant of this.grantList) {
      try {
        this.applyAcl(grant.path, 0, 0, REVOKE_ACCESS)
      } catch {
        // 清理是 best-effort；失败的 ACL 不应阻塞进程退出。
      }
    }
    this.grants.clear()
    this.grantList.length = 0
    try {
      execFileSync(this.helperPath, ['--delete-profile', '--name', this.profileName], {
        timeout: 10_000,
        windowsHide: true,
        stdio: ['ignore', 'ignore', 'ignore'],
      })
    } catch {
      // profile 删除失败不影响已经结束的 worker。
    }
  }

  private grant(path: string, recursive: boolean, write: boolean, traverse: boolean): void {
    if (!existsSync(path)) {
      throw new PtcInvalidRequestError(`osSandbox 路径不存在: ${path}`)
    }
    const key = `${path}\u0000${recursive ? 1 : 0}\u0000${write ? 1 : 0}`
    if (this.grants.has(key)) return
    this.grants.add(key)
    this.grantList.push({ path, recursive, write })
    const isDirectory = statSync(path).isDirectory()
    const mask = write ? MODIFY_MASK : READ_MASK
    const inheritance = isDirectory && recursive ? INHERIT_OBJECT_AND_CONTAINER : 0
    this.applyAcl(path, mask, inheritance, GRANT_ACCESS)
    if (traverse) this.traverseAncestors(path)
  }

  private traverseAncestors(path: string): void {
    let current = dirname(path)
    while (true) {
      const parent = dirname(current)
      if (parent === current) break // 不授权盘符根;盘符根 ACL 常含不可解析 SID,写入会挂起。
      const key = `traverse\u0000${current}`
      if (!this.grants.has(key)) {
        this.grants.add(key)
        this.grantList.push({ path: current, recursive: false, write: false })
        try {
          this.applyAcl(current, READ_MASK, 0, GRANT_ACCESS)
        } catch {
          // 父链遍历权限是 best-effort;目标目录已授权时通常仍能打开。
        }
      }
      current = parent
    }
  }

  private applyAcl(path: string, mask: number, inheritance: number, mode: number): void {
    try {
      execFileSync(
        this.aclHelperPath,
        [path, this.sid, String(mask), String(inheritance), String(mode)],
        {
          encoding: 'utf8',
          timeout: 10_000,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      )
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new PtcInvalidRequestError(`osSandbox ACL 失败: ${path}: ${detail}`)
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
