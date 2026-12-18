// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用文件资产：上传校验、私有落盘、短期签名 URL、按令牌下载。

import type { FastifyInstance } from 'fastify'
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { genAppAssets, genApps, withTenant } from '@ihui/database'
import { fileExtOf } from '@ihui/shared/utils'
import { db } from '../db/index.js'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import { currentUser, findReadableApp, roleForUser, tenantOf } from '../services/gen-app-helpers.js'
import { readAssetObject, writeAssetObject } from '../services/gen-app-asset-storage.js'
import { assetQuotaState } from '../services/gen-app-quota.js'
import { scanGenAppAsset } from '../services/clamav-scanner.js'

const idParamSchema = z.object({ id: z.uuid({ error: '无效的应用 ID' }) })
const assetParamSchema = z.object({ assetId: z.uuid({ error: '无效的资产 ID' }) })

const IMAGE_MIME = /^image\/(jpeg|png|gif|webp|bmp)$/i

function assetSecret(): string {
  return (
    process.env.GEN_APP_ASSET_SECRET || process.env.JWT_SECRET || 'dev-only-gen-app-asset-secret'
  )
}

export function signAsset(assetId: string): { expiresAt: number; sig: string } {
  const expiresAt = Math.floor(Date.now() / 1000) + 600
  const sig = createHmac('sha256', assetSecret())
    .update(`${assetId}:${expiresAt}`)
    .digest('base64url')
  return { expiresAt, sig }
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)}GB`
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
  return `${Math.max(0, Math.round(bytes))}B`
}

export function signedUrl(assetId: string, expiresAt: number, sig: string): string {
  return `/api/public/gen-app-assets/${assetId}?exp=${expiresAt}&sig=${encodeURIComponent(sig)}`
}

export async function genAppAssetRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.post(
    '/:id/assets',
    {
      preHandler: [server.createUploadPreHandler({ maxSize: 50 * 1024 * 1024 })],
      schema: buildSchema({ tags: ['生成式应用'], summary: '上传应用文件资产（multipart）' }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const file = request.scannedFile
      if (!file) return reply.status(400).send(error(400, '未检测到上传文件'))

      const maxSize = IMAGE_MIME.test(file.mimetype) ? 10 * 1024 * 1024 : 50 * 1024 * 1024
      if (file.size > maxSize) {
        return reply
          .status(400)
          .send(
            error(400, IMAGE_MIME.test(file.mimetype) ? '图片不能超过 10MB' : '文档不能超过 50MB'),
          )
      }

      return withTenant(db, tenantId, async (tx) => {
        let app = await findReadableApp(tx, id, tenantId, user.userId)
        let role: 'owner' | 'data_manager' | 'visitor' = app
          ? await roleForUser(tx, app, user.userId)
          : 'visitor'
        if (!app) {
          // 公开页登录访客不是 tenant_members 里的协作者，findReadableApp 会返回 null；
          // 这里只放行“已发布”应用，草稿仍不可见。
          const [published] = await tx
            .select()
            .from(genApps)
            .where(
              and(
                eq(genApps.id, id),
                eq(genApps.tenantId, tenantId),
                eq(genApps.status, 'published'),
                isNull(genApps.deletedAt),
              ),
            )
            .limit(1)
          if (!published) return reply.status(404).send(error(404, '应用不存在或未发布'))
          app = published
          role = 'visitor'
        }
        // 已发布应用的公开表单允许登录访客上传附件;草稿/未发布应用仍只对管理方开放。
        if (role === 'visitor' && app.status !== 'published') {
          return reply.status(403).send(error(403, '访客不能向未发布应用上传文件'))
        }

        const quota = await assetQuotaState(tx, id, tenantId)
        if (quota.limit > 0 && quota.current + file.size > quota.limit) {
          return reply
            .status(413)
            .send(
              error(
                413,
                `该应用附件空间已用 ${formatBytes(quota.current)} / ${formatBytes(quota.limit)}，本次文件放不下`,
                'APP_ASSET_QUOTA_EXCEEDED',
              ),
            )
        }

        const fileExt = fileExtOf(file.filename)
        const ext = fileExt ? `.${fileExt}` : ''
        const storageKey = `${tenantId}/${id}/${randomUUID()}${ext}`

        // ClamAV 已配置但不可用/超时：fail-closed 拒绝上传，不能把未知文件写成 passed。
        let scan: Awaited<ReturnType<typeof scanGenAppAsset>>
        try {
          scan = await scanGenAppAsset(file.buffer)
        } catch (err) {
          request.log.error({ err, appId: id }, '生成式应用资产病毒扫描失败，已拒绝上传')
          return reply.status(503).send(error(503, '文件安全扫描暂不可用，请稍后重试'))
        }
        if (scan.verdict === 'infected') {
          request.log.warn(
            { appId: id, signature: scan.signature },
            '生成式应用资产命中病毒特征，已拒绝上传',
          )
          return reply
            .status(400)
            .send(error(400, `文件未通过安全扫描${scan.signature ? `：${scan.signature}` : ''}`))
        }

        await writeAssetObject(storageKey, file.buffer, file.mimetype)
        const sha256 = createHash('sha256').update(file.buffer).digest('hex')
        const [asset] = await tx
          .insert(genAppAssets)
          .values({
            tenantId,
            appId: id,
            uploaderId: user.userId,
            storageKey,
            mime: file.mimetype,
            sizeBytes: file.size,
            sha256,
            scanStatus: scan.verdict === 'passed' ? 'passed' : 'skipped',
            metadata: {
              originalName: file.filename,
              avEngine: scan.engine,
              avVerdict: scan.verdict,
              avSignature: scan.signature ?? null,
              avDetail: scan.detail ?? null,
            },
          })
          .returning()
        if (!asset) return reply.status(500).send(error(500, '资产写入失败'))
        const { expiresAt, sig } = signAsset(asset.id)
        return reply.status(201).send(
          success({
            assetId: asset.id,
            mime: asset.mime,
            sizeBytes: asset.sizeBytes,
            sha256: asset.sha256,
            signedUrl: signedUrl(asset.id, expiresAt, sig),
            expiresAt,
          }),
        )
      })
    },
  )

  server.get(
    '/:id/assets/:assetId/url',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '重新签发资产下载地址' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id, assetId } = parseOrThrow(
        z.object({ id: z.uuid(), assetId: z.uuid() }),
        request.params,
      )

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const role = await roleForUser(tx, app, user.userId)
        if (role === 'visitor') return reply.status(403).send(error(403, '访客不能读取应用资产'))
        const [asset] = await tx
          .select({ id: genAppAssets.id })
          .from(genAppAssets)
          .where(
            and(
              eq(genAppAssets.id, assetId),
              eq(genAppAssets.appId, id),
              eq(genAppAssets.tenantId, tenantId),
            ),
          )
          .limit(1)
        if (!asset) return reply.status(404).send(error(404, '资产不存在'))
        const { expiresAt, sig } = signAsset(asset.id)
        return success({ url: signedUrl(asset.id, expiresAt, sig), expiresAt })
      })
    },
  )
}

export async function publicGenAppAssetRoutes(server: FastifyInstance) {
  server.get(
    '/:assetId',
    { schema: buildSchema({ tags: ['生成式应用公开页'], summary: '按签名令牌下载资产' }) },
    async (request, reply) => {
      const { assetId } = parseOrThrow(assetParamSchema, request.params)
      const query = request.query as { exp?: string; sig?: string }
      const exp = Number(query.exp)
      const sig = typeof query.sig === 'string' ? query.sig : ''
      if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000) || !sig) {
        return reply.status(403).send(error(403, '签名链接无效或已过期'))
      }
      const expected = createHmac('sha256', assetSecret())
        .update(`${assetId}:${exp}`)
        .digest('base64url')
      if (!safeEqual(sig, expected))
        return reply.status(403).send(error(403, '签名链接无效或已过期'))

      const [asset] = await db
        .select()
        .from(genAppAssets)
        .where(
          and(
            eq(genAppAssets.id, assetId),
            inArray(genAppAssets.scanStatus, ['passed', 'skipped']),
          ),
        )
        .limit(1)
      if (!asset) return reply.status(404).send(error(404, '资产不存在'))
      try {
        const buffer = await readAssetObject(asset.storageKey)
        return reply
          .header('Cache-Control', 'private, max-age=300')
          .header(
            'Content-Disposition',
            `inline; filename="${encodeURIComponent(String((asset.metadata as { originalName?: string }).originalName ?? 'asset'))}"`,
          )
          .type(asset.mime)
          .send(buffer)
      } catch {
        return reply.status(404).send(error(404, '资产文件不存在'))
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
