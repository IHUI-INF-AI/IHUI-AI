// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WATERMARK-PLACEHOLDER(本行由 scripts/watermark.mjs inject 替换为横幅)
 */

/**
 * G3 Beyond-Coding 泛化:Artifact 交付物导出端点(2026-10-30 立)。
 *
 * GET /api/artifacts?page=1&pageSize=50
 *  - 枚举当前用户产物:扫 tmp/artifacts/<id>/artifact.json,按 owner.json 归属过滤,
 *    返回 id/kind/name/version/created_at/session_id/payload_ref,created_at 倒序分页。
 *    根目录不存在/条目畸形/归属缺失一律静默跳过(空列表容错,不 500)。
 *
 * GET /api/artifacts/:id/download?fmt=html|md|csv
 *  - html_report → html(自包含 HTML 原样);
 *  - slides      → html 内联预览 或 md 大纲;
 *  - sheet       → csv;
 *  - doc         → md;
 *  - video_ref   → 无导出形态(400)。
 *
 * 存储落法(不建新表):payload 与元数据由 ai-service `create_artifact` 工具落在
 * 仓库根 `tmp/artifacts/<artifact_id>/`(artifact.json 最新元数据 + owner.json 归属
 * + v<n>.<ext> 版本化 payload)。本端点按 artifact_id 直查该目录,归属校验以
 * owner.json 的 user_id 为准(非本人一律 404,与产物枚举不可分辨);出口前复验
 * payload sha256 与元数据 checksum 一致,防盘上篡改/半写。
 * 渲染/转换复用 @ihui/shared/artifact 唯一实现,端内不抄第二份。
 *
 * 注册(由主线程挂 routes/index.ts):
 *   import { artifactRoutes } from './artifacts.js'
 *   server.register(artifactRoutes, { prefix: '/api' })
 */

import type { FastifyPluginAsync } from 'fastify'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import type { Dirent } from 'node:fs'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import {
  artifactSchema,
  artifactToCsv,
  artifactToMarkdown,
  filterAndSortUnifiedArtifacts,
  parseUnifiedArtifactQuery,
  renderArtifactToHtml,
  unifiedArtifactActions,
  type Artifact,
  type ArtifactWithPayload,
  type UnifiedArtifactItem,
} from '@ihui/shared/artifact'
import { authenticate } from '../plugins/auth.js'
import { listUserManagedArtifacts } from '../services/relay-magpie-artifacts-manage.js'
import { error, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'

/** 产物根目录:env ARTIFACTS_DIR 优先;默认仓库根 tmp/artifacts(与 ai-service 同址)。 */
export function artifactsRootDir(): string {
  if (process.env.ARTIFACTS_DIR) return resolve(process.env.ARTIFACTS_DIR)
  // 本文件自身算一段路径:src/routes/artifacts.ts → 上跳 5 级才是仓库根。
  // 旧注释按"所在目录上跳 4 级"少算了一段 artifacts.ts,实际落到 apps/tmp,
  // 与 ai-service 写产物的仓库根 tmp/artifacts 不是同一个目录(2026-11-29 修)。
  const fromModule = resolve(fileURLToPath(import.meta.url), '../../../../../tmp/artifacts')
  const fromCwd = join(process.cwd(), 'tmp', 'artifacts')
  return existsSync(fromModule) ? fromModule : fromCwd
}

const idParamSchema = z.object({ id: z.uuid({ error: '无效的产物 ID' }) })
const querySchema = z.object({
  fmt: z
    .transform((v) => (v === '' ? undefined : v))
    .pipe(z.enum(['html', 'md', 'csv']).optional()),
})
const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
})

/** 枚举端投影行:白名单式点名字段(不下发 checksum/size/mime);
 *  payload_ref 是签名预览链的指针(ai-service /api/artifacts/token?file=...)。
 *  updated_at/status 供总管「当前对话产物」显示真实更新时间和草稿/定稿状态。 */
interface ArtifactListItem {
  id: string
  kind: Artifact['kind']
  name: string
  version: number
  created_at: string
  /** 仅在 includeAudit=true 时下发（总管当前对话产物面板需要真实更新时间/状态）。 */
  updated_at?: string
  status?: Artifact['status']
  session_id: string
  payload_ref: string
  /** 最新 payload 字节数（统一产物列表用于大小/占用列）。 */
  size_bytes?: number
}

/** 目录扫描并发上限(F-42):目录大时也不占满文件句柄、不把事件循环打满。 */
const SCAN_CONCURRENCY = 8

/** 读取单条产物元数据并做归属校验;缺失/畸形/非本人 ⇒ null(静默跳过)。
 *  容错口径:子目录缺 artifact.json / 记录畸形或 id 与目录名不符 /
 *  owner.json 缺失或非本人(与下载端点"不可分辨"语义一致)。 */
async function readOwnedArtifact(
  root: string,
  dirName: string,
  userId: string,
  allowedSessionIds?: ReadonlySet<string>,
  includeAudit = false,
): Promise<ArtifactListItem | null> {
  const dir = join(root, dirName)
  let parsed
  try {
    parsed = artifactSchema.safeParse(
      JSON.parse(await readFile(join(dir, 'artifact.json'), 'utf-8')),
    )
  } catch {
    return null // artifact.json 缺失/畸形
  }
  if (!parsed.success) return null
  const record = parsed.data
  if (record.id !== dirName) return null // 目录名必须与记录 id 一致(防串目录/伪造)
  // 总管「当前对话产物」按会话收口:只认记录上的 session_id(与子 run 的 sessionId 对齐),
  // 不按 payload_ref 或目录名猜。未传白名单时保持全局枚举行为不变。
  if (allowedSessionIds && !allowedSessionIds.has(record.session_id)) return null
  let ownerId = ''
  try {
    ownerId = String(JSON.parse(await readFile(join(dir, 'owner.json'), 'utf-8')).user_id ?? '')
  } catch {
    ownerId = ''
  }
  if (!ownerId || ownerId !== userId) return null // 归属过滤(owner 缺失同样隐匿)
  // 不在列表路径追加 stat：直接用 artifact.json 里的 size_bytes（F-42 控 IO 次数）。
  const sizeBytes = Number.isFinite(record.size_bytes) ? record.size_bytes : 0
  return {
    id: record.id,
    kind: record.kind,
    name: record.title,
    version: record.version,
    created_at: record.created_at,
    ...(includeAudit ? { updated_at: record.updated_at, status: record.status } : {}),
    session_id: record.session_id,
    payload_ref: record.payload_ref,
    size_bytes: sizeBytes,
  }
}

/** 有上限的并发映射:同时在飞的任务不超过 concurrency 个,结果按入参下标还原。 */
async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let cursor = 0
  const worker = async (): Promise<void> => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      const item = items[index]
      if (item !== undefined) results[index] = await fn(item)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker))
  return results
}

/** 扫产物根目录,收集归属 userId 的元数据行(F-42:全异步 + 有上限并发)。
 *  每个条目两次元数据读并发受限,不再在请求路径上做同步 readdir/readFile;
 *  根目录不存在/不可读 ⇒ 空列表(新环境零产物容错)。
 *  注:响应 total 需精确、created_at 倒序也需全量元数据(web hasMore 依赖 total),
 *  故仍遍历全部条目,但单次请求的磁盘 IO 全部异步且并发 ≤ SCAN_CONCURRENCY。 */
export async function collectOwnedArtifacts(
  root: string,
  userId: string,
  allowedSessionIds?: ReadonlySet<string>,
  options?: { includeAudit?: boolean },
): Promise<ArtifactListItem[]> {
  let entries: Dirent[]
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return [] // 根目录不存在/不可读 ⇒ 空列表(新环境零产物容错)
  }
  const names = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  const rows = await mapWithConcurrency(names, SCAN_CONCURRENCY, (name) =>
    readOwnedArtifact(root, name, userId, allowedSessionIds, options?.includeAudit === true),
  )
  return rows.filter((row): row is ArtifactListItem => row !== null)
}

/** kind × fmt 支持矩阵(与功能规格逐字一致;不在表内一律 400)。 */
const SUPPORTED_FMTS: Readonly<Record<Artifact['kind'], readonly ('html' | 'md' | 'csv')[]>> = {
  html_report: ['html'],
  slides: ['html', 'md'],
  sheet: ['csv'],
  doc: ['md'],
  video_ref: [],
}
const DEFAULT_FMT: Partial<Record<Artifact['kind'], 'html' | 'md' | 'csv'>> = {
  html_report: 'html',
  slides: 'html',
  sheet: 'csv',
  doc: 'md',
}
const CONTENT_TYPE_BY_FMT: Record<'html' | 'md' | 'csv', string> = {
  html: 'text/html; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
}

/**
 * 带 errorCode 的错误信封(对齐 routes/auth.ts 的 registerErrorResponseSchema 先例):
 * buildSchema 默认 errorSchema 只声明 code/message,fast-json-stringify 序列化时
 * 会把未声明的 errorCode 剥掉,手工 catch 出栈的分型码必须显式声明才出得来。
 */
const artifactErrorResponseSchema = {
  type: 'object',
  properties: {
    code: { type: 'number' },
    message: { type: 'string' },
    errorCode: { type: 'string' },
  },
} as const

/** 标题 → 文件名安全片段(保留中英文数字,其余折下划线;空回落 artifact)。 */
function slugifyFilename(title: string): string {
  const slug = title
    .trim()
    .replace(/[\\/:*?"'<>|\s]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60)
  return slug || 'artifact'
}

/** G3 行 → 统一产物 DTO；保留旧字段（id/kind/name/version/created_at/session_id/payload_ref）。 */
function toUnifiedG3(row: ArtifactListItem): UnifiedArtifactItem {
  const kind = row.kind
  const status = row.status === 'final' ? 'final' : 'draft'
  return {
    id: row.id,
    source: 'g3',
    kind,
    title: row.name,
    name: row.name,
    version: row.version,
    created_at: row.created_at,
    updated_at: row.updated_at ?? row.created_at,
    status,
    pinned: false,
    archived: false,
    folder: '',
    session_id: row.session_id,
    payload_ref: row.payload_ref,
    size_bytes: row.size_bytes ?? 0,
    storage_bytes: row.size_bytes ?? 0,
    version_count: row.version,
    ...(kind !== 'video_ref' ? { download_url: `/api/artifacts/${row.id}/download` } : {}),
    actions: unifiedArtifactActions({
      source: 'g3',
      kind,
      hasSession: Boolean(row.session_id),
    }),
  }
}

/** Magpie 打开地址：原站只放行 /a/ 路径；绝对地址仅允许 http/https 且仍须落在 /a/ 下（防 javascript:/跨路径注入）。 */
function safeMagpieOpenUrl(entry: { id: string; url?: string }): string {
  const raw = String(entry.url ?? '').trim()
  if (raw.startsWith('/') && !raw.startsWith('//') && raw.startsWith('/a/')) return raw
  try {
    const parsed = new URL(raw)
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.pathname.startsWith('/a/') &&
      !parsed.username &&
      !parsed.password
    ) {
      return parsed.href
    }
  } catch {
    // 非法/空地址回落到安全站内路径
  }
  return `/a/${encodeURIComponent(entry.id)}/`
}

/** Magpie 管理行 → 统一产物 DTO（kind 固定 'web'，打开地址由 safeMagpieOpenUrl 校验）。 */
function toUnifiedMagpie(
  entry: Awaited<ReturnType<typeof listUserManagedArtifacts>>['artifacts'][number],
): UnifiedArtifactItem {
  const openUrl = safeMagpieOpenUrl(entry)
  return {
    id: entry.id,
    source: 'magpie',
    kind: 'web',
    ...(entry.icon ? { artifactType: entry.icon, icon: entry.icon } : {}),
    title: entry.title,
    name: entry.title,
    ...(entry.description ? { description: entry.description } : {}),
    version: entry.latestVersion,
    created_at: entry.created,
    updated_at: entry.updated,
    status: 'active',
    pinned: entry.pinned,
    archived: entry.archived,
    folder: entry.folder,
    size_bytes: 0,
    storage_bytes: entry.totalBytes,
    version_count: entry.versionCount,
    ...(entry.shared ? { shared_url: entry.shared } : {}),
    ...(entry.sharedVersion !== undefined ? { shared_version: entry.sharedVersion } : {}),
    ...(openUrl ? { open_url: openUrl, preview_url: openUrl } : {}),
    actions: unifiedArtifactActions({
      source: 'magpie',
      kind: 'web',
      archived: entry.archived,
      pinned: entry.pinned,
      shared_url: entry.shared,
    }),
  }
}

export const artifactRoutes: FastifyPluginAsync = async (app) => {
  // ---------------------------------------------------------- 产物枚举 ----
  app.get(
    '/artifacts',
    {
      schema: buildSchema({
        summary: '枚举当前用户产物列表',
        description:
          '扫描产物目录并按 owner 归属过滤,created_at 倒序分页;畸形/缺失/非本人条目静默跳过。',
        tags: ['artifacts'],
        // 错误信封显式声明以保留 errorCode(下载端点同先例:buildSchema 默认
        // errorSchema 只有 code/message,fast-json-stringify 会剥掉未声明键);
        // 200 不声明,走默认序列化原样透传 {code:0,data:{list,total,page,pageSize}} 信封。
        response: {
          400: artifactErrorResponseSchema,
          401: artifactErrorResponseSchema,
        },
      }),
    },
    async (request, reply) => {
      let userId: string
      try {
        userId = String((await authenticate(request)).userId)
      } catch (e) {
        const err = e as { statusCode?: number }
        const code = err.statusCode && err.statusCode >= 400 ? err.statusCode : 401
        return reply.status(code).send(error(code, '未登录或登录已失效'))
      }

      const parsed = listQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '无效参数', 'VALIDATION_FAILED'))
      }
      const { page, pageSize } = parsed.data

      const g3Rows = await collectOwnedArtifacts(artifactsRootDir(), userId, undefined, {
        includeAudit: true,
      })
      let magpieRows: Awaited<ReturnType<typeof listUserManagedArtifacts>>['artifacts'] = []
      try {
        magpieRows = (await listUserManagedArtifacts(userId, process.env)).artifacts
      } catch {
        // Magpie 目录不可读不拖垮 G3 列表（旧能力保底可用）。
        magpieRows = []
      }
      const g3Items = g3Rows.map(toUnifiedG3)
      const magpieItems = magpieRows.map(toUnifiedMagpie)
      const allItems = [...g3Items, ...magpieItems]
      const counts = {
        all: allItems.length,
        g3: g3Items.length,
        magpie: magpieItems.length,
      }
      const folders = [
        ...new Set(magpieItems.map((item) => item.folder).filter((f): f is string => Boolean(f))),
      ].sort((a, b) => a.localeCompare(b, 'zh-CN'))
      const queryRecord = (request.query ?? {}) as Record<string, string | undefined>
      const { filter, sort } = parseUnifiedArtifactQuery(queryRecord)
      const filtered = filterAndSortUnifiedArtifacts(allItems, filter, sort)
      const total = filtered.length
      const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)
      // 兼容旧分页字段 list/total/page/pageSize；新增来源计数与文件夹列表供统一页筛选。
      return reply.send(success({ list: pageItems, total, page, pageSize, counts, folders }))
    },
  )

  // ------------------------------------------------------------ 导出下载 ----
  app.get(
    '/artifacts/:id/download',
    {
      schema: buildSchema({
        summary: '导出 Artifact 交付物',
        description:
          '按 fmt 导出产物:html_report→html;slides→html|md;sheet→csv;doc→md。非本人产物 404,出口前复验 sha256。',
        tags: ['artifacts'],
        // 200 为文件流字符串体(不过 JSON 序列化),只声明错误码信封以保留 errorCode
        response: {
          400: artifactErrorResponseSchema,
          401: artifactErrorResponseSchema,
          404: artifactErrorResponseSchema,
          500: artifactErrorResponseSchema,
        },
      }),
    },
    async (request, reply) => {
      let userId: string
      try {
        userId = String((await authenticate(request)).userId)
      } catch (e) {
        const err = e as { statusCode?: number }
        const code = err.statusCode && err.statusCode >= 400 ? err.statusCode : 401
        return reply.status(code).send(error(code, '未登录或登录已失效'))
      }

      const params = idParamSchema.safeParse(request.params)
      if (!params.success) {
        return reply
          .status(400)
          .send(error(400, params.error.issues[0]?.message ?? '无效参数', 'VALIDATION_FAILED'))
      }
      const query = querySchema.safeParse(request.query)
      if (!query.success) {
        return reply.status(400).send(error(400, 'fmt 仅支持 html/md/csv', 'VALIDATION_FAILED'))
      }

      // id 已过 uuid 校验,直接拼目录;artifact.json 缺失/畸形/非本人一律 404
      const dir = join(artifactsRootDir(), params.data.id)
      const recordFile = join(dir, 'artifact.json')
      if (!existsSync(recordFile)) {
        return reply.status(404).send(error(404, '产物不存在'))
      }
      let parsedRecord
      try {
        parsedRecord = artifactSchema.safeParse(JSON.parse(readFileSync(recordFile, 'utf-8')))
      } catch {
        parsedRecord = { success: false as const }
      }
      if (!parsedRecord.success) {
        return reply.status(404).send(error(404, '产物不存在'))
      }
      const record = parsedRecord.data

      const ownerFile = join(dir, 'owner.json')
      if (!existsSync(ownerFile)) {
        return reply.status(404).send(error(404, '产物不存在'))
      }
      let ownerId = ''
      try {
        ownerId = String(JSON.parse(readFileSync(ownerFile, 'utf-8')).user_id ?? '')
      } catch {
        ownerId = ''
      }
      if (!ownerId || ownerId !== userId) {
        // 归属校验:非本人会话产物按"不存在"处理(不泄露存在性)
        return reply.status(404).send(error(404, '产物不存在'))
      }

      const fmt = query.data.fmt ?? DEFAULT_FMT[record.kind]
      if (!fmt || !SUPPORTED_FMTS[record.kind].includes(fmt)) {
        return reply
          .status(400)
          .send(
            error(
              400,
              `${record.kind} 不支持导出为 ${query.data.fmt ?? '该'} 格式`,
              'UNSUPPORTED_FORMAT',
            ),
          )
      }

      // payload 只认目录内文件名(basename 去路径分隔符,防 payload_ref 被篡改为逃逸路径)
      const payloadPath = join(dir, basename(record.payload_ref.split(/[\\/]/).pop() ?? ''))
      if (isAbsolute(record.payload_ref) || !existsSync(payloadPath)) {
        return reply.status(404).send(error(404, '产物文件不存在'))
      }
      // F-43:payload 走流式读取 + 分块哈希 —— 原 readFileSync 整文件入内存 + 同步 sha256
      // 会阻塞事件循环(大产物内存峰值、GC 与请求卡顿);单遍流式既算出校验和又聚齐响应体,
      // 不额外读盘,响应形状(200/500)与产物字节保持不变。
      const hash = createHash('sha256')
      const chunks: Buffer[] = []
      for await (const rawChunk of createReadStream(payloadPath)) {
        const chunk = rawChunk as Buffer
        hash.update(chunk)
        chunks.push(chunk)
      }
      const digest = hash.digest('hex')
      const buf = Buffer.concat(chunks)
      if (digest !== record.checksum) {
        request.log.warn({ artifactId: record.id }, 'Artifact checksum 校验失败')
        return reply.status(500).send(error(500, '产物完整性校验失败', 'CHECKSUM_MISMATCH'))
      }

      let body: string
      try {
        if (fmt === 'html' && record.kind === 'html_report') {
          body = buf.toString('utf-8')
        } else if (record.kind === 'doc') {
          body = buf.toString('utf-8')
        } else {
          const payload = JSON.parse(buf.toString('utf-8')) as ArtifactWithPayload['payload']
          const hydrated: ArtifactWithPayload = { ...record, payload }
          if (fmt === 'html') body = renderArtifactToHtml(hydrated)
          else if (fmt === 'csv') body = artifactToCsv(hydrated)
          else body = artifactToMarkdown(hydrated)
        }
      } catch (e) {
        request.log.error({ err: e, artifactId: record.id }, 'Artifact 导出渲染失败')
        return reply.status(500).send(error(500, '产物导出失败', 'RENDER_FAILED'))
      }

      const asciiName = `artifact-v${record.version}.${fmt}`
      const utfName = `${slugifyFilename(record.title)}-v${record.version}.${fmt}`
      reply
        .header('Content-Type', CONTENT_TYPE_BY_FMT[fmt])
        .header(
          'Content-Disposition',
          `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(utfName)}`,
        )
        .send(body)
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
