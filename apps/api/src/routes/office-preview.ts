// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌​‌‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { fileExtOf } from '@ihui/shared/utils'
import { EDITABLE_COPY_INPUT_EXTS } from '@ihui/shared/utils/document-capabilities'
import { mimeOfExt } from '@ihui/shared/utils/file-mime'
import { FILE_UPLOAD_BODY_LIMIT } from '../config/body-limits.js'
import { requireAuth } from '../plugins/require-permission.js'
import {
  convertOfficeToEditableCopy,
  convertOfficeToPdf,
  OFFICE_CONVERT_INPUT_EXTS,
  OFFICE_CONVERT_MAX_BYTES,
  OfficeConversionError,
} from '../services/office-converter.js'
import { error } from '../utils/response.js'

function statusOf(code: OfficeConversionError['code']): number {
  switch (code) {
    case 'unsupported':
      return 415
    case 'too-large':
      return 413
    case 'unavailable':
      return 503
    case 'timeout':
      return 504
    default:
      return 500
  }
}

interface UploadedOfficeFile {
  filename: string
  file: { resume(): void }
  toBuffer(): Promise<Buffer>
}

/** 读取上传的单文件;读取失败/缺字段时回 false 并已写好错误响应,调用方直接 return 该响应。 */
async function receiveUploadedFile(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ ok: true; file: UploadedOfficeFile } | { ok: false; reply: FastifyReply }> {
  let file: UploadedOfficeFile | undefined
  try {
    // 单文件先按 50MB 截断,避免 100MB 全读进内存后才在转换器里被拒。
    file = await request.file({ limits: { fileSize: OFFICE_CONVERT_MAX_BYTES } })
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode
    request.log.warn({ err }, '[office-preview] 读取上传文件失败')
    if (status === 413) {
      return { ok: false, reply: reply.status(413).send(error(413, '文件超过 50MB 上限')) }
    }
    return { ok: false, reply: reply.status(400).send(error(400, '无法读取上传文件')) }
  }
  if (!file) {
    return { ok: false, reply: reply.status(400).send(error(400, '缺少文件字段')) }
  }
  return { ok: true, file }
}

/** 去掉扩展名后的文件名主干;副本名在主干后追加可编辑副本后缀,保证与原文件名不同。 */
function fileStem(name: string, ext: string): string {
  return ext && name.toLowerCase().endsWith(`.${ext}`) ? name.slice(0, name.length - ext.length - 1) : name
}

/**
 * 旧版 Office / OpenDocument 的 PDF 预览转换面。
 *
 * 客户端上传的是已经取到手的字节(文档中心/项目文件/IDE/聊天附件都走同一套
 * UniversalFilePreview),服务端不按路径读盘,避免把“用户可控路径”重新引入。
 */
export const officePreviewRoutes: FastifyPluginAsync = async (server) => {
  server.post(
    '/preview',
    { preHandler: requireAuth, bodyLimit: FILE_UPLOAD_BODY_LIMIT },
    async (request, reply) => {
      const received = await receiveUploadedFile(request, reply)
      if (!received.ok) return received.reply
      const { file } = received

      const name = file.filename || 'document.docx'
      const ext = fileExtOf(name)
      if (!OFFICE_CONVERT_INPUT_EXTS.has(ext)) {
        // 拒稿也要把流排空,否则大文件在 keep-alive 连接上可能留下未消费的 body。
        file.file.resume()
        return reply
          .status(415)
          .send(error(415, `不支持的转换格式:${ext || '未知'}`, 'OFFICE_CONVERT_UNSUPPORTED'))
      }

      let buffer: Buffer
      try {
        buffer = await file.toBuffer()
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 413) {
          return reply.status(413).send(error(413, '文件超过 50MB 上限'))
        }
        return reply.status(400).send(error(400, '无法读取上传文件'))
      }

      const startedAt = Date.now()
      try {
        const pdf = await convertOfficeToPdf(buffer, name)
        request.log.info(
          {
            userId: request.userId,
            ext,
            bytes: buffer.length,
            pdfBytes: pdf.length,
            ms: Date.now() - startedAt,
          },
          '[office-preview] converted',
        )
        return reply
          .header('Content-Type', 'application/pdf')
          .header('Content-Disposition', 'inline; filename="preview.pdf"')
          .header('Cache-Control', 'private, max-age=3600')
          .header('X-Content-Type-Options', 'nosniff')
          .send(pdf)
      } catch (err) {
        if (err instanceof OfficeConversionError) {
          const status = statusOf(err.code)
          request.log.warn(
            { userId: request.userId, ext, code: err.code, ms: Date.now() - startedAt },
            '[office-preview] conversion failed',
          )
          return reply
            .status(status)
            .send(error(status, err.message, `OFFICE_CONVERT_${err.code.toUpperCase()}`))
        }
        request.log.error({ err, ext }, '[office-preview] unexpected failure')
        return reply.status(500).send(error(500, '文档转换失败,请稍后重试'))
      }
    },
  )

  server.post(
    '/convert-editable',
    { preHandler: requireAuth, bodyLimit: FILE_UPLOAD_BODY_LIMIT },
    async (request, reply) => {
      const received = await receiveUploadedFile(request, reply)
      if (!received.ok) return received.reply
      const { file } = received

      const name = file.filename || 'document.doc'
      const ext = fileExtOf(name)
      if (!EDITABLE_COPY_INPUT_EXTS.has(ext)) {
        // 拒稿也要把流排空,否则大文件在 keep-alive 连接上可能留下未消费的 body。
        file.file.resume()
        return reply
          .status(415)
          .send(error(415, `不支持的转换格式:${ext || '未知'}`, 'OFFICE_CONVERT_UNSUPPORTED'))
      }

      let buffer: Buffer
      try {
        buffer = await file.toBuffer()
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 413) {
          return reply.status(413).send(error(413, '文件超过 50MB 上限'))
        }
        return reply.status(400).send(error(400, '无法读取上传文件'))
      }

      const startedAt = Date.now()
      try {
        const { buffer: output, targetExt } = await convertOfficeToEditableCopy(buffer, name)
        // 副本文件名 = 原名主干 + 可编辑副本后缀 + 新扩展名,与原文件名明确不同,不覆盖原文件。
        const copyName = `${fileStem(name, ext)}-可编辑副本.${targetExt}`
        request.log.info(
          {
            userId: request.userId,
            ext,
            targetExt,
            bytes: buffer.length,
            outBytes: output.length,
            ms: Date.now() - startedAt,
          },
          '[office-preview] editable copy converted',
        )
        return reply
          .header('Content-Type', mimeOfExt(targetExt))
          .header(
            'Content-Disposition',
            `attachment; filename="copy.${targetExt}"; filename*=UTF-8''${encodeURIComponent(copyName)}`,
          )
          .header('X-Editable-Target-Ext', targetExt)
          .header('Cache-Control', 'private, max-age=3600')
          .header('X-Content-Type-Options', 'nosniff')
          .send(output)
      } catch (err) {
        if (err instanceof OfficeConversionError) {
          const status = statusOf(err.code)
          request.log.warn(
            { userId: request.userId, ext, code: err.code, ms: Date.now() - startedAt },
            '[office-preview] editable copy conversion failed',
          )
          return reply
            .status(status)
            .send(error(status, err.message, `OFFICE_CONVERT_${err.code.toUpperCase()}`))
        }
        request.log.error({ err, ext }, '[office-preview] unexpected failure')
        return reply.status(500).send(error(500, '文档转换失败,请稍后重试'))
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
