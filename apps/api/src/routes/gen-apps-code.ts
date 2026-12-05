// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 自定义代码区块：保存、四类检查、React 发布时编译成静态 bundle、签名。

import type { FastifyInstance } from 'fastify'
import { createHash } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { genAppCodeBlocks, genApps, withTenant } from '@ihui/database'
import { db } from '../db/index.js'
import { genAppPermissionManifestSchema, genAppSpecSchema } from '@ihui/shared/gen-app'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import { currentUser, findOwnerApp, tenantOf } from '../services/gen-app-helpers.js'

const idParamSchema = z.object({ id: z.uuid({ error: '无效的应用 ID' }) })
const blockParamSchema = z.object({
  id: z.uuid({ error: '无效的应用 ID' }),
  blockId: z.string().min(1).max(64),
})

const saveSchema = z.object({
  blockId: z.string().min(1).max(64),
  kind: z.enum(['html', 'react']),
  source: z.string().min(1).max(120_000),
  manifest: genAppPermissionManifestSchema,
  pagePath: z.string().max(200).optional(),
})

const DANGEROUS = [
  /\beval\s*\(/,
  /\bnew\s+Function\s*\(/,
  /\bdocument\s*\.\s*cookie\b/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bwindow\s*\.\s*parent\b/,
  /\bwindow\s*\.\s*top\b/,
  /\bparent\s*\.\s*document\b/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bimport\s*\(\s*['"]/,
  /\b(?:src|href)\s*=\s*['"]https?:/,
  /\bfrom\s+['"]https?:/,
]

function scanSource(source: string, manifest: { network?: { enabled?: boolean } }): string[] {
  const issues: string[] = []
  for (const pattern of DANGEROUS) {
    if (pattern.test(source)) issues.push(`命中禁止模式 ${pattern.source}`)
  }
  if (!manifest.network?.enabled && /\bfetch\s*\(/.test(source)) {
    issues.push('未申请网络权限却出现 fetch(')
  }
  if (source.length > 120_000) issues.push('源码超过 120KB 上限')
  return issues
}

function signature(source: string, manifest: unknown): string {
  return createHash('sha256').update(source).update(JSON.stringify(manifest)).digest('hex')
}

async function compileReact(source: string): Promise<string> {
  const esbuild = await import('esbuild')
  const result = await esbuild.build({
    stdin: {
      contents: source,
      loader: 'jsx',
      resolveDir: process.cwd(),
      sourcefile: 'gen-app-block.jsx',
    },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    minify: true,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  })
  const output = result.outputFiles?.[0]
  if (!output) throw new Error('编译没有产出')
  return output.text
}

async function injectBlock(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  tenantId: string,
  appId: string,
  input: {
    blockId: string
    kind: 'html' | 'react'
    source: string
    manifest: unknown
    pagePath?: string
  },
) {
  const [app] = await tx
    .select({ spec: genApps.spec })
    .from(genApps)
    .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId)))
    .limit(1)
  if (!app) return
  const spec = genAppSpecSchema.parse(app.spec)
  const type = input.kind === 'html' ? 'custom_html' : 'custom_react'
  let found = false
  for (const page of spec.pages) {
    for (const block of page.blocks) {
      if (block.id !== input.blockId) continue
      block.type = type
      block.code = input.source
      block.meta = { ...(block.meta ?? {}), manifest: input.manifest }
      found = true
    }
  }
  if (!found) {
    const page = spec.pages.find((item) => item.path === (input.pagePath ?? '')) ?? spec.pages[0]
    if (!page) return
    page.blocks.push({
      id: input.blockId,
      type,
      props: {},
      code: input.source,
      hidden: false,
      meta: { manifest: input.manifest },
    })
  }
  const changed = { spec: spec as unknown as Record<string, unknown> }
  await tx
    .update(genApps)
    .set({ ...changed, updatedAt: new Date() })
    .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId)))
}

async function injectCompiled(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  tenantId: string,
  appId: string,
  blockId: string,
  compiledCode: string,
) {
  const [app] = await tx
    .select({ spec: genApps.spec })
    .from(genApps)
    .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId)))
    .limit(1)
  if (!app) return
  const spec = genAppSpecSchema.parse(app.spec)
  let didChange = false
  for (const page of spec.pages) {
    for (const block of page.blocks) {
      if (block.id !== blockId) continue
      block.meta = { ...(block.meta ?? {}), compiledCode }
      didChange = true
    }
  }
  if (didChange) {
    const changed = { spec: spec as unknown as Record<string, unknown> }
    await tx
      .update(genApps)
      .set({ ...changed, updatedAt: new Date() })
      .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId)))
  }
}

export async function genAppCodeRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.post(
    '/:id/code-blocks',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '保存自定义代码并做静态检查',
        body: saveSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(saveSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权修改'))
        const issues = scanSource(body.source, body.manifest)
        const checkStatus = issues.length ? 'failed' : 'passed'
        const sourceHash = createHash('sha256').update(body.source).digest('hex')
        const sig = signature(body.source, body.manifest)
        const [row] = await tx
          .insert(genAppCodeBlocks)
          .values({
            tenantId,
            appId: id,
            blockId: body.blockId,
            kind: body.kind,
            source: body.source,
            sourceHash,
            manifest: body.manifest,
            checkStatus,
            checkResult: { issues, checkedAt: new Date().toISOString() },
            signature: sig,
          })
          .onConflictDoUpdate({
            target: [genAppCodeBlocks.appId, genAppCodeBlocks.blockId],
            set: {
              kind: body.kind,
              source: body.source,
              sourceHash,
              manifest: body.manifest,
              checkStatus,
              checkResult: { issues, checkedAt: new Date().toISOString() },
              signature: sig,
              updatedAt: new Date(),
            },
          })
          .returning()
        await injectBlock(tx, tenantId, id, {
          blockId: body.blockId,
          kind: body.kind,
          source: body.source,
          manifest: body.manifest,
          pagePath: body.pagePath,
        })
        return success({ id: row!.id, checkStatus, checkResult: row!.checkResult, signature: sig })
      })
    },
  )

  server.post(
    '/:id/code-blocks/:blockId/compile',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '编译 React 自定义区块' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id, blockId } = parseOrThrow(blockParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权编译'))
        const [row] = await tx
          .select()
          .from(genAppCodeBlocks)
          .where(and(eq(genAppCodeBlocks.appId, id), eq(genAppCodeBlocks.blockId, blockId)))
          .limit(1)
        if (!row) return reply.status(404).send(error(404, '代码区块不存在'))
        if (row.checkStatus !== 'passed')
          return reply.status(400).send(error(400, '静态检查没有通过，不能编译'))

        let compiledCode = row.source
        if (row.kind === 'react') {
          try {
            compiledCode = await compileReact(row.source)
          } catch (err) {
            return reply
              .status(400)
              .send(error(400, `编译失败：${err instanceof Error ? err.message : '未知错误'}`))
          }
        }
        const changed = { compiledCode }
        await tx
          .update(genAppCodeBlocks)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(genAppCodeBlocks.id, row.id))
        await injectCompiled(tx, tenantId, id, blockId, compiledCode)
        return success({ compiledCode, checkStatus: row.checkStatus, signature: row.signature })
      })
    },
  )

  server.get(
    '/:id/code-blocks',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '列出代码区块检查状态' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const rows = await tx
          .select({
            id: genAppCodeBlocks.id,
            blockId: genAppCodeBlocks.blockId,
            kind: genAppCodeBlocks.kind,
            source: genAppCodeBlocks.source,
            manifest: genAppCodeBlocks.manifest,
            checkStatus: genAppCodeBlocks.checkStatus,
            checkResult: genAppCodeBlocks.checkResult,
            signature: genAppCodeBlocks.signature,
            updatedAt: genAppCodeBlocks.updatedAt,
          })
          .from(genAppCodeBlocks)
          .where(eq(genAppCodeBlocks.appId, id))
        return success(rows)
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
