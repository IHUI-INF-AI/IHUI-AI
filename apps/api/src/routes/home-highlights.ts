// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首页「最新动态」全自动播报数据(2026-12-19):
 * GET /api/home/highlights
 * 公开只读、零配置、零人工维护:
 * - 应用更新:读 app_versions 当前 latest 版本;
 * - 能力上新:读近 14 天代码主线 feat 提交并清洗;
 * - 活动/公告由首页既有 /api/activities 与 /api/announcements 负责。
 * 两路数据各自失败只降级为空,接口始终返回 200 + list,不拖垮首页。
 */

import type { FastifyPluginAsync } from 'fastify'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { appVersions, systemConfigs } from '@ihui/database'
import { db } from '../db/index.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import {
  buildHomeHighlights,
  EMPTY_HOME_HIGHLIGHT_OVERRIDES,
  getRecentFeatureCommits,
  normalizeHomeHighlightOverrides,
  type AppVersionRow,
  type GitCommitRow,
  type HomeHighlightOverrides,
} from '../services/home-highlights.js'

/** 供接口复用的只读取数(单测可直接替换) */
export async function loadHomeHighlightSources(): Promise<{
  versions: AppVersionRow[]
  commits: GitCommitRow[]
}> {
  const [versionsRes, commitsRes] = await Promise.allSettled([
    db
      .select({
        platform: appVersions.platform,
        version: appVersions.version,
        buildNumber: appVersions.buildNumber,
        createdAt: appVersions.createdAt,
        status: appVersions.status,
      })
      .from(appVersions)
      .where(eq(appVersions.status, 'latest')),
    getRecentFeatureCommits(),
  ])
  return {
    versions: versionsRes.status === 'fulfilled' ? versionsRes.value : [],
    commits: commitsRes.status === 'fulfilled' ? commitsRes.value : [],
  }
}

const HOME_OVERRIDE_CONFIG_KEY = 'home_highlights_overrides'
const HOME_OVERRIDE_CATEGORY = 'home'

const overridesBodySchema = z.object({
  hidden: z.array(z.string().max(160)).max(50).optional().default([]),
  pinned: z.array(z.string().max(160)).max(50).optional().default([]),
})

/** 读取后台保存的置顶/隐藏配置；配置不存在或损坏时按未配置处理，不影响首页 */
export async function loadHomeHighlightOverrides(): Promise<HomeHighlightOverrides> {
  try {
    const rows = await db
      .select({ value: systemConfigs.value })
      .from(systemConfigs)
      .where(eq(systemConfigs.key, HOME_OVERRIDE_CONFIG_KEY))
      .limit(1)
    const raw = rows[0]?.value
    if (!raw) return { ...EMPTY_HOME_HIGHLIGHT_OVERRIDES }
    return normalizeHomeHighlightOverrides(JSON.parse(raw))
  } catch {
    return { ...EMPTY_HOME_HIGHLIGHT_OVERRIDES }
  }
}

export const homeHighlightsRoutes: FastifyPluginAsync = async (server) => {
  server.get('/home/highlights', async (_request, reply) => {
    try {
      const [{ versions, commits }, overrides] = await Promise.all([
        loadHomeHighlightSources(),
        loadHomeHighlightOverrides(),
      ])
      return reply.send(success({ list: buildHomeHighlights({ versions, commits, overrides }) }))
    } catch {
      // 自动源任何异常都静默为空:首页继续展示后台公告/活动,不报错
      return reply.send(success({ list: [] }))
    }
  })

  // 管理端：查看全部自动动态（含已隐藏项）与当前置顶/隐藏配置
  server.get(
    '/admin/home-highlights',
    { preHandler: [requireAdmin] },
    async (_request, reply) => {
      const { versions, commits } = await loadHomeHighlightSources()
      const list = buildHomeHighlights({ versions, commits })
      const overrides = await loadHomeHighlightOverrides()
      return reply.send(success({ list, overrides }))
    },
  )

  // 管理端：保存自动动态置顶/隐藏配置（立即对首页生效）
  server.put(
    '/admin/home-highlights/overrides',
    { preHandler: [requireAdmin] },
    async (request, reply) => {
      const parsed = overridesBodySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const overrides = normalizeHomeHighlightOverrides(parsed.data)
      const value = JSON.stringify(overrides)
      const [existing] = await db
        .select({ id: systemConfigs.id, value: systemConfigs.value, updatedBy: systemConfigs.updatedBy })
        .from(systemConfigs)
        .where(eq(systemConfigs.key, HOME_OVERRIDE_CONFIG_KEY))
        .limit(1)
      if (existing) {
        const changed: Partial<typeof systemConfigs.$inferInsert> = {}
        if (existing.value !== value) changed.value = value
        if ((existing.updatedBy ?? null) !== (request.userId ?? null)) {
          changed.updatedBy = request.userId ?? null
        }
        if (Object.keys(changed).length > 0) {
          await db
            .update(systemConfigs)
            .set({ ...changed, updatedAt: new Date() })
            .where(eq(systemConfigs.id, existing.id))
        }
      } else {
        await db.insert(systemConfigs).values({
          key: HOME_OVERRIDE_CONFIG_KEY,
          value,
          type: 'json',
          category: HOME_OVERRIDE_CATEGORY,
          description: '首页「动态」自动条目置顶与隐藏配置',
          isPublic: false,
          updatedBy: request.userId ?? null,
        })
      }
      return reply.send(success({ overrides }))
    },
  )
}