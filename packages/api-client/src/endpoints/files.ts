// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文件上传端点(跨端共享:web/mobile-rn/desktop/extension/miniapp-taro)
 *
 * 后端:`POST /api/files/upload/form` (multipart/form-data,字段名 file)
 * 响应:`{ code: 0, data: { file: { id, name, size, mimeType, path, uploadedBy } } }`
 *
 * 实现说明:不走 fetchApi,因为 transport.ts 的 TransportInit.body 类型为 string,
 * fetchOnce 会把 FormData body 转为 undefined。此处直接用 native fetch,
 * RN 与浏览器均原生支持 FormData + multipart 自动 boundary。
 */
import type { ApiResult, ApiResponse } from '@ihui/types'
import { fetchApi, fetchWithAuthRefresh, normalizeUrlPublic } from '../client.js'

/** 后端 /api/files/upload/form 返回的文件信息 */
export interface UploadedFile {
  id: string
  name: string
  size: number
  mimeType: string
  path: string
  uploadedBy: string
}

/** React Native FormData.append 接受的文件对象形态 */
export interface RnFormDataFile {
  uri: string
  type: string
  name: string
}

/** 后端响应数据格式:`data` 可能为 `{ file: UploadedFile }` 或直接 `UploadedFile` */
interface UploadResponseData {
  file?: UploadedFile
}

/**
 * 上传预校验选项(2026-08-25 上传链路审计加固)。
 * 服务端校验为最终防线;客户端预校验用于超大/超类型文件在发起请求前快速失败,
 * 避免把整个文件流上传后才收到 400。
 */
interface UploadOptions {
  /** 文件大小上限(字节)。RN 文件无 size 字段时自动跳过大小校验。 */
  maxSize?: number
  /** 允许的 MIME 类型列表(大小写不敏感)。未传则跳过类型校验。 */
  allowedTypes?: string[]
}

/** GET /api/files/upload/form 返回的上传表单元数据(后端已带 maxSize)。 */
interface UploadFormInfo {
  uploadUrl: string
  method: string
  encoding: string
  field: string
  maxSize: number
}

/** 取上传文件的 MIME 类型(RN 与 Web 统一)。 */
function getFileType(file: RnFormDataFile | File): string {
  if (typeof File !== 'undefined' && file instanceof File) return file.type
  return (file as RnFormDataFile).type
}

/** 取上传文件大小(仅 Web File 可用;RN 对象无 size 字段,返回 undefined)。 */
function getFileSize(file: RnFormDataFile | File): number | undefined {
  if (typeof File !== 'undefined' && file instanceof File) return file.size
  return undefined
}

/**
 * 获取上传表单信息(GET /api/files/upload/form)。
 * 后端在本地存储模式返回 uploadUrl/method/encoding/field/maxSize,
 * 调用方拿到 maxSize 后可传给 uploadFileMultipart 做客户端预校验。
 */
export async function getUploadFormInfo(): Promise<ApiResult<UploadFormInfo>> {
  try {
    const url = normalizeUrlPublic('/api/files/upload/form')
    // 2026-10-26:走包内唯一裸 fetch 出口(注入 Bearer + 401 续期后重放一次)。
    const resp = await fetchWithAuthRefresh(url, {
      method: 'GET',
      credentials: 'include',
    })
    const json = (await resp.json()) as ApiResponse<UploadFormInfo>

    if (!resp.ok || json.code !== 0) {
      return {
        success: false,
        error: json.message || `获取上传配置失败(${resp.status})`,
        status: resp.status,
      }
    }
    return { success: true, data: json.data }
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : '获取上传配置失败',
    }
  }
}

/** 上传请求超时信号：Web/Node 用原生 AbortSignal.timeout；RN 的 abort-controller 补丁没有该静态方法，回退手动 AbortController。 */
function createUploadTimeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms)
  }
  const controller = new AbortController()
  setTimeout(() => controller.abort(), ms)
  return controller.signal
}

/**
 * 通过 multipart/form-data 上传文件到 /api/files/upload/form。
 *
 * @param file - RN 端用 `{ uri, type, name }`;Web 端用 File 对象
 * @param options - 可选客户端预校验(maxSize/allowedTypes),命中即在上传前快速失败
 * @returns ApiResult<UploadedFile>
 */
export async function uploadFileMultipart(
  file: RnFormDataFile | File,
  options?: UploadOptions,
): Promise<ApiResult<UploadedFile>> {
  try {
    // 客户端预校验(2026-08-25 上传链路审计加固):服务端仍会二次校验,此处仅为快速失败
    if (options?.allowedTypes && options.allowedTypes.length > 0) {
      const fileType = getFileType(file).toLowerCase()
      if (fileType && !options.allowedTypes.some((t) => t.toLowerCase() === fileType)) {
        return { success: false, error: `不支持的文件类型: ${fileType}` }
      }
    }
    if (options?.maxSize !== undefined) {
      const fileSize = getFileSize(file)
      if (fileSize !== undefined && fileSize > options.maxSize) {
        const mb = (options.maxSize / 1024 / 1024).toFixed(0)
        return { success: false, error: `文件大小超过 ${mb}MB` }
      }
    }

    const formData = new FormData()
    // RN FormData.append 接受 { uri, type, name } 对象;Web FormData.append 接受 File/Blob。
    // TS 标准库 FormData.append 签名不接受 RnFormDataFile,用 as never 绕过(RN 平台特性,非 any 兜底)。
    formData.append('file', file as never)

    const url = normalizeUrlPublic('/api/files/upload/form')
    // 2026-10-26:走包内唯一裸 fetch 出口。multipart 的 FormData 是"条目记录"而不是
    // 一次性流(浏览器/undici/RN 原生 fetch 每次请求都重新序列化一遍),因此可安全重放;
    // 出口内还有一条红线:**不覆盖**已存在的 Content-Type,交给 fetch 生成 multipart boundary。
    // signal 是同一个 AbortSignal.timeout ⇒ 两次尝试共用这一条 120s 预算(不翻倍)。
    const resp = await fetchWithAuthRefresh(url, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      // 无 Bearer token 的会话(刷新页面后 token 尚未恢复、只靠 httpOnly cookie)会走
      // 后端 cookie 认证路径,该路径对 POST 强制要求 X-Requested-With: XMLHttpRequest
      // (CSRF 防护)。包内其他出口都已注入,唯独这条 multipart 裸 fetch 漏了 ⇒ 上传恒 403。
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      signal: createUploadTimeoutSignal(120_000),
    })

    const json = (await resp.json()) as ApiResponse<UploadResponseData>

    if (!resp.ok) {
      return {
        success: false,
        error: json.message || `上传失败(${resp.status})`,
        status: resp.status,
      }
    }

    if (json.code !== 0) {
      return {
        success: false,
        error: json.message || '上传失败',
        status: resp.status,
      }
    }

    // 后端返回 { code: 0, data: { file: {...} } }
    const data = json.data
    const fileData = data?.file
    if (!fileData) {
      return {
        success: false,
        error: '上传响应缺少文件数据',
        status: resp.status,
      }
    }

    return { success: true, data: fileData }
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : '上传失败',
    }
  }
}

/**
 * 把后端返回的 path 解析为可访问的 URL。
 *
 * - path 以 `http(s)://` 开头 → 直接返回(后端返回完整 URL 的场景)
 * - path 以 `/` 开头 → 走 normalizeUrlPublic(命中 /uploads/ 等前缀直传,其余补 /api/)
 * - path 为相对路径 → 补 `/` 前缀后走 normalizeUrlPublic
 */
export function resolveFileUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalized = path.startsWith('/') ? path : `/${path}`
  return normalizeUrlPublic(normalized)
}

// =============================================================================
// base64 上传 + 文档转 Markdown(2026-09-05 新增,M3 web→mobile 对齐:PDF 工具)
// =============================================================================

/** base64 上传响应中的文件信息 */
interface UploadedBase64File {
  id: string
  name: string
  size: number
  mimeType: string
  path: string
  uploadedBy: string
}

/**
 * POST /api/files/upload/base64 — base64 上传文件。
 * 服务端白名单:pdf/doc/docx/xls/xlsx/ppt/pptx/txt/csv/jpg/png/gif/webp + magic number
 * 校验,上限 10MB(CWE-434 防护)。webp 自动转 png。
 */
export async function uploadFileBase64(body: {
  base64: string
  filename: string
  mime: string
}): Promise<ApiResult<{ file: UploadedBase64File }>> {
  return fetchApi('/api/files/upload/base64', {
    method: 'POST',
    body: JSON.stringify(body),
    timeoutMs: 120_000,
  })
}

/**
 * POST /api/files/:id/convert-markdown — 文件转 Markdown 文本。
 * 支持 pdf/docx/xlsx/pptx/txt/md(服务端转换);不支持的类型返回 422。
 */
export async function convertFileToMarkdown(
  fileId: string,
): Promise<ApiResult<{ markdown: string; fileName: string }>> {
  return fetchApi(`/api/files/${encodeURIComponent(fileId)}/convert-markdown`, {
    method: 'POST',
    timeoutMs: 120_000,
  })
}

/**
 * GET /api/workspace/files/:id — 下载工作区文件原始字节(鉴权二进制流)。
 * 供「转可编辑副本」把已存文件回读进 multipart 转换;返回裸 Response,字节解析在展示层。
 */
export async function fetchWorkspaceFileBytes(
  fileId: string,
  signal?: AbortSignal,
): Promise<Response> {
  return fetchWithAuthRefresh(
    normalizeUrlPublic(`/api/workspace/files/${encodeURIComponent(fileId)}`),
    { method: 'GET', credentials: 'include', signal },
  )
}

/** 提取出的文档内嵌资产(前端栅格展示用)。 */
export interface ExtractedFileAsset {
  id: number
  mediaType: string
  originPart: string
  extension: string
  size: number
  url: string
}

/**
 * POST /api/files/:id/extract-assets — 提取文档内嵌图片/对象资产。
 * 支持 doc/docx/pptx/xls/xlsx/ods/odt/odp/rtf/epub;pdf 返回 unsupported:true。
 */
export async function extractFileAssets(
  fileId: string,
): Promise<ApiResult<{ assets: ExtractedFileAsset[]; unsupported: boolean; fileName: string }>> {
  return fetchApi(`/api/files/${encodeURIComponent(fileId)}/extract-assets`, {
    method: 'POST',
    timeoutMs: 120_000,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
