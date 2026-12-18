// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 引用的可取回性闸（第五十四轮）。
 *
 * 第四十九轮把"重复的只读结果"折叠成一句引用，前提写得很清楚：**必须有一份可随时取回的产物**，
 * 没有产物指针的 commit 直接忽略 —— "内容能取回才算引用，取不回就是丢数据"。
 *
 * 但那条前提当时只是**注释里的承诺**，运行时没人验证过。产物不是永生的：
 *
 *   - 信封落盘带 24h TTL，跨天的长会话里，第 3 轮那句"要重看请读产物 X"到第 40 轮可能已经是一句空话；
 *   - 产物目录在工作区里，`git clean`、清缓存脚本、用户手动删目录都会带走它；
 *   - 路径本身也可能是坏的（越出工作区、指向目录、被改名）。
 *
 * 折叠一次省下的是几千到几万字符，代价是模型再也看不到那次结果 —— 一旦产物取不回，
 * 省下的字符就变成了**永久丢失的信息**。所以这一层把承诺变成运行时闸：折叠前先验一次
 * "这份产物现在真的还能读回来吗"，不能就老老实实退回全量。
 *
 * 四项判据只做能确证的事，不做启发式猜测：
 *
 *   ① 路径解析后必须仍在工作区内（拒绝 `..` 与绝对路径越界）；
 *   ② 必须是普通文件（目录、符号链接指向的目录都不算）；
 *   ③ 大小必须大于 0（0 字节产物等于没落盘）；
 *   ④ 超过 TTL 未更新即视为已被清理（与信封落盘的保留期同一个数）。
 *
 * 不做的：不校验内容哈希。产物可能在保留期内被别的轮次覆写，这里只保证"读得回来"，
 * 不保证"读回来的是当年那份" —— 那件事由 `result-dedup` 自己的内容哈希负责。
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

/** 产物探针（测试可注入，不碰真实磁盘） */
export interface ArtifactProbe {
  stat(absPath: string): { size: number; isFile: boolean; mtimeMs: number } | null
}

/** 生产探针：一次 stat，失败即 null */
export function nodeArtifactProbe(): ArtifactProbe {
  return {
    stat(absPath) {
      try {
        const s = fs.statSync(absPath)
        return { size: s.size, isFile: s.isFile(), mtimeMs: s.mtimeMs }
      } catch {
        return null
      }
    },
  }
}

export type RecoverReason =
  | 'ok'
  | 'outside-workspace'
  | 'not-a-file'
  | 'empty'
  | 'missing'
  | 'expired'

export interface RecoverVerdict {
  ok: boolean
  reason: RecoverReason
  /** 解析后的绝对路径（outside-workspace 时也给，便于报错定位） */
  absPath: string
}

export interface RecoverabilityOptions {
  workspacePath: string
  /** 产物保留期；默认 24h，与信封落盘的 DEFAULT_SPILL_TTL_MS 对齐 */
  ttlMs?: number
  now?: () => number
  probe?: ArtifactProbe
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000

/** 解析产物路径并判定是否仍在工作区内 */
export function resolveWithinWorkspace(
  workspacePath: string,
  artifactPath: string,
): { absPath: string; inside: boolean } {
  const absPath = path.resolve(workspacePath, artifactPath)
  const rel = path.relative(path.resolve(workspacePath), absPath)
  const inside = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
  return { absPath, inside }
}

/** 单次判定（不缓存） */
export function verifyArtifactRecoverable(
  artifactPath: string,
  options: RecoverabilityOptions,
): RecoverVerdict {
  const probe = options.probe ?? nodeArtifactProbe()
  const { absPath, inside } = resolveWithinWorkspace(options.workspacePath, artifactPath)
  if (!inside) return { ok: false, reason: 'outside-workspace', absPath }

  const stat = probe.stat(absPath)
  if (!stat) return { ok: false, reason: 'missing', absPath }
  if (!stat.isFile) return { ok: false, reason: 'not-a-file', absPath }
  if (stat.size <= 0) return { ok: false, reason: 'empty', absPath }

  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS
  const now = (options.now ?? Date.now)()
  if (Number.isFinite(ttlMs) && ttlMs > 0 && stat.mtimeMs > 0 && now - stat.mtimeMs > ttlMs) {
    return { ok: false, reason: 'expired', absPath }
  }

  return { ok: true, reason: 'ok', absPath }
}

/**
 * 绑好工作区与 TTL 的判定器。
 *
 * 刻意做成"每次调用都真查盘"而不是缓存结果：缓存会把"刚被删掉"这件事挡住，
 * 而这个闸存在的全部意义就是发现"刚被删掉"。一次 stat 的成本可以忽略。
 */
export function createArtifactRecoverability(
  options: RecoverabilityOptions,
): (artifactPath: string) => boolean {
  return (artifactPath: string) => verifyArtifactRecoverable(artifactPath, options).ok
}

/** 给人看的一句话（接在退化说明里） */
export function describeUnrecoverable(verdict: RecoverVerdict): string {
  switch (verdict.reason) {
    case 'outside-workspace':
      return '产物路径越出工作区'
    case 'not-a-file':
      return '产物路径不是普通文件'
    case 'empty':
      return '产物是 0 字节'
    case 'missing':
      return '产物已不存在（可能被清理或删除）'
    case 'expired':
      return '产物已超过保留期'
    default:
      return '产物可正常取回'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
