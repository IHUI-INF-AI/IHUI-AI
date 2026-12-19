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
import { appVersions } from '@ihui/database'
import { db } from '../db/index.js'
import { success } from '../utils/response.js'
import {
  buildHomeHighlights,
  getRecentFeatureCommits,
  type AppVersionRow,
  type GitCommitRow,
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

export const homeHighlightsRoutes: FastifyPluginAsync = async (server) => {
  server.get('/home/highlights', async (_request, reply) => {
    try {
      const { versions, commits } = await loadHomeHighlightSources()
      return reply.send(success({ list: buildHomeHighlights({ versions, commits }) }))
    } catch {
      // 自动源任何异常都静默为空:首页继续展示后台公告/活动,不报错
      return reply.send(success({ list: [] }))
    }
  })
}