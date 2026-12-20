// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  BACKUP_PROVIDERS,
  downloadRelayBackup,
  ensureRelayBackupScheduler,
  exportRelayBackupEnvelope,
  getBackupSettingsView,
  importRelayBackupEnvelope,
  saveBackupSettings,
  testBackupRemote,
  uploadRelayBackup,
} from '../../services/relay-backup-service.js'

const settingsSchema = z.object({
  provider: z.enum(BACKUP_PROVIDERS).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  autoBackup: z.boolean().optional(),
  intervalMinutes: z.number().int().min(5).max(10080).optional(),
})

const passphraseSchema = z.string().min(6).max(200)

const exportSchema = z.object({ passphrase: passphraseSchema })

const importSchema = z.object({
  envelope: z.unknown(),
  passphrase: passphraseSchema,
  mode: z.enum(['merge', 'replace']).optional(),
})

const uploadSchema = z.object({ passphrase: passphraseSchema.optional() })

const downloadSchema = z.object({
  passphrase: passphraseSchema.optional(),
  mode: z.enum(['merge', 'replace']).optional(),
})

function backupErrorStatus(message: string): number {
  if (
    message.startsWith('BACKUP_PASSPHRASE') ||
    message.startsWith('BACKUP_PROVIDER') ||
    message.startsWith('BACKUP_CONFIG_MISSING') ||
    message.startsWith('BACKUP_INVALID') ||
    message.startsWith('BACKUP_DECRYPT_FAILED')
  ) {
    return 400
  }
  if (message.startsWith('BACKUP_REMOTE')) return 502
  return 500
}

const BACKUP_ERROR_TEXT: Record<string, string> = {
  BACKUP_PASSPHRASE_TOO_SHORT: '备份口令至少 6 位',
  BACKUP_PASSPHRASE_REQUIRED: '请填写备份口令（或在同步设置里保存口令）',
  BACKUP_PROVIDER_NOT_CONFIGURED: '尚未配置远端存储',
  BACKUP_INVALID_ENVELOPE: '备份文件格式不正确',
  BACKUP_DECRYPT_FAILED: '口令错误或备份文件已损坏',
  BACKUP_INVALID_PAYLOAD: '备份内容结构不正确',
  BACKUP_REMOTE_PUT_FAILED: '上传到远端失败',
  BACKUP_REMOTE_GET_FAILED: '从远端读取失败',
}

function backupErrorMessage(raw: string): string {
  const head = raw.split(':')[0] ?? raw
  const text = BACKUP_ERROR_TEXT[head]
  if (!text) return raw
  const detail = raw.slice(head.length + 1)
  return detail ? `${text}（${detail}）` : text
}

/**
 * 中转加密备份与多电脑同步（2026-12-21，对标 Magpie backup & sync）。
 * 端点全部 requireAdmin：设置读写 / 导出信封 / 导入还原 / 上传远端 / 从远端还原 / 连通性测试。
 */
const adminRelayBackupRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  ensureRelayBackupScheduler()

  server.get('/relay/backup/settings', async (_request, reply) => {
    return reply.send(success(await getBackupSettingsView()))
  })

  server.put('/relay/backup/settings', async (request, reply) => {
    const parsed = settingsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const saved = await saveBackupSettings(parsed.data)
      return reply.send(success(saved))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '保存备份设置失败'))
    }
  })

  server.post('/relay/backup/export', async (request, reply) => {
    const parsed = exportSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '备份口令至少 6 位'))
    }
    try {
      const result = await exportRelayBackupEnvelope(parsed.data.passphrase)
      return reply.send(success(result))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'export failed'
      return reply
        .status(backupErrorStatus(message))
        .send(error(backupErrorStatus(message), backupErrorMessage(message)))
    }
  })

  server.post('/relay/backup/import', async (request, reply) => {
    const parsed = importSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '导入参数不正确（口令至少 6 位）'))
    }
    try {
      const result = await importRelayBackupEnvelope(
        parsed.data.envelope,
        parsed.data.passphrase,
        parsed.data.mode ?? 'merge',
      )
      return reply.send(success(result))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'import failed'
      return reply
        .status(backupErrorStatus(message))
        .send(error(backupErrorStatus(message), backupErrorMessage(message)))
    }
  })

  server.post('/relay/backup/upload', async (request, reply) => {
    const parsed = uploadSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, '参数错误'))
    }
    try {
      const result = await uploadRelayBackup(parsed.data.passphrase)
      return reply.send(success(result))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'upload failed'
      return reply
        .status(backupErrorStatus(message))
        .send(error(backupErrorStatus(message), backupErrorMessage(message)))
    }
  })

  server.post('/relay/backup/download', async (request, reply) => {
    const parsed = downloadSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, '参数错误'))
    }
    try {
      const result = await downloadRelayBackup(parsed.data.passphrase, parsed.data.mode ?? 'merge')
      return reply.send(success(result))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'download failed'
      return reply
        .status(backupErrorStatus(message))
        .send(error(backupErrorStatus(message), backupErrorMessage(message)))
    }
  })

  server.post('/relay/backup/test', async (_request, reply) => {
    try {
      const result = await testBackupRemote()
      return reply.send(success(result))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'test failed'
      return reply
        .status(backupErrorStatus(message))
        .send(error(backupErrorStatus(message), backupErrorMessage(message)))
    }
  })
}

export default adminRelayBackupRoutes
