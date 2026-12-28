// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自定义角色存储的内存替身（2026-12-07，配合落库改造）。
 *
 * 为什么需要它：`apps/api/vitest.config.ts` 的默认 include 面是 mock 测试（真库用例走
 * `*.real.test.ts` + `vitest.real.config.ts`），而三个租户隔离用例要的只是「每次都是干净
 * 存储」。落库后如果直接连真库，会让整个默认档依赖 Postgres。
 *
 * 纪律：这里只换**介质**，不换口径 —— 归属判定（非本人一律当不存在）、租户内 role 唯一、
 * 更新不丢 owner，三条语义与生产实现（`subagents-extended-routes.ts` 的 Db 五函数）一致。
 * 生产侧的最终裁决是 `subagent_custom_roles` 的唯一索引，由真实库验证，不靠本文件。
 */
import { randomUUID } from 'node:crypto'
import type {
  CustomRole,
  CustomRoleInput,
  CustomRoleRepository,
  CustomRoleWriteResult,
} from '../../src/routes/subagents-extended-routes.js'

export type MemoryCustomRoleRepository = CustomRoleRepository & { clear(): void }

export function createMemoryCustomRoleRepository(): MemoryCustomRoleRepository {
  const roles = new Map<string, CustomRole>()

  return {
    clear() {
      roles.clear()
    },

    async list(ownerUserId: string): Promise<CustomRole[]> {
      return Array.from(roles.values())
        .filter((role) => role.ownerUserId === ownerUserId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },

    async get(ownerUserId: string, id: string): Promise<CustomRole | undefined> {
      const role = roles.get(id)
      return role && role.ownerUserId === ownerUserId ? role : undefined
    },

    async create(ownerUserId: string, input: CustomRoleInput): Promise<CustomRoleWriteResult> {
      for (const role of roles.values()) {
        if (role.ownerUserId === ownerUserId && role.role === input.role) {
          return { ok: false, code: 'ROLE_TAKEN', message: `角色技术名 ${input.role} 已存在` }
        }
      }
      const now = new Date().toISOString()
      const created: CustomRole = {
        id: randomUUID(),
        ownerUserId,
        ...input,
        createdAt: now,
        updatedAt: now,
      }
      roles.set(created.id, created)
      return { ok: true, role: created }
    },

    async update(
      ownerUserId: string,
      id: string,
      input: CustomRoleInput,
    ): Promise<CustomRoleWriteResult> {
      const existing = roles.get(id)
      if (!existing || existing.ownerUserId !== ownerUserId) {
        return { ok: false, code: 'NOT_FOUND', message: '角色不存在' }
      }
      for (const role of roles.values()) {
        if (role.id !== id && role.ownerUserId === ownerUserId && role.role === input.role) {
          return { ok: false, code: 'ROLE_TAKEN', message: `角色技术名 ${input.role} 已存在` }
        }
      }
      const updated: CustomRole = { ...existing, ...input, updatedAt: new Date().toISOString() }
      roles.set(id, updated)
      return { ok: true, role: updated }
    },

    async remove(ownerUserId: string, id: string): Promise<boolean> {
      const existing = roles.get(id)
      if (!existing || existing.ownerUserId !== ownerUserId) return false
      return roles.delete(id)
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
