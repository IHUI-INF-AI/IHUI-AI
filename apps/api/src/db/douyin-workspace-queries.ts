// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抖音作品快照的读写（douyin_workspace_snapshot）。
 *
 * 只做两件事：按天 upsert 一行；按 open_id 取最近 N 天。
 * 不在这里调 CLI —— 采集逻辑在 services/douyin-workspace-analytics.ts，
 * 让查询层保持可被单测/脚本直接调用，不依赖本机是否装了 CLI。
 */
import { and, desc, eq, gte } from 'drizzle-orm'

import { douyinWorkspaceSnapshot, type DouyinWorkspaceSnapshot } from '@ihui/database'

import { db } from './index.js'

export interface DouyinSnapshotInput {
  openId: string
  snapshotDate: string
  videoCount: number
  diggCount: number
  commentCount: number
  shareCount: number
  collectCount: number
}

export async function upsertDouyinSnapshot(
  input: DouyinSnapshotInput,
): Promise<DouyinWorkspaceSnapshot> {
  const now = new Date()
  const rows = await db
    .insert(douyinWorkspaceSnapshot)
    .values({
      openId: input.openId,
      snapshotDate: input.snapshotDate,
      videoCount: input.videoCount,
      diggCount: input.diggCount,
      commentCount: input.commentCount,
      shareCount: input.shareCount,
      collectCount: input.collectCount,
      capturedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [douyinWorkspaceSnapshot.openId, douyinWorkspaceSnapshot.snapshotDate],
      set: {
        videoCount: input.videoCount,
        diggCount: input.diggCount,
        commentCount: input.commentCount,
        shareCount: input.shareCount,
        collectCount: input.collectCount,
        capturedAt: now,
        updatedAt: now,
      },
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('写入抖音快照失败')
  return row
}

export async function hasDouyinSnapshot(openId: string, snapshotDate: string): Promise<boolean> {
  const rows = await db
    .select({ id: douyinWorkspaceSnapshot.id })
    .from(douyinWorkspaceSnapshot)
    .where(
      and(
        eq(douyinWorkspaceSnapshot.openId, openId),
        eq(douyinWorkspaceSnapshot.snapshotDate, snapshotDate),
      ),
    )
    .limit(1)
  return rows.length > 0
}

export async function listDouyinSnapshots(
  openId: string,
  sinceDate: string,
): Promise<DouyinWorkspaceSnapshot[]> {
  return db
    .select()
    .from(douyinWorkspaceSnapshot)
    .where(
      and(
        eq(douyinWorkspaceSnapshot.openId, openId),
        gte(douyinWorkspaceSnapshot.snapshotDate, sinceDate),
      ),
    )
    .orderBy(desc(douyinWorkspaceSnapshot.snapshotDate))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
