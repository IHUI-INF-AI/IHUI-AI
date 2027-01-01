// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { escapeHtmlLite as escapeHtml } from '@ihui/shared/utils/escape-html'
import { pino } from 'pino'
import { sendEmail } from './email-service.js'

const logger = pino({
  name: 'enterprise-lead-mailer',
  level: process.env.LOG_LEVEL ?? 'info',
})

// 2026-12-09：本文件曾被旁路合并（a0fc3ca34）连带误删，而 vip.ts:64 仍 import 它 ——
// 干净检出构建会直接断在模块解析。这里显式保留并做本笔改动，防止下一次 union 合并
// 把「对侧删除 ∧ 本侧未改动」的删除传播又写回来。

interface EnterpriseLeadMailInput {
  id: string
  companyName: string
  contactName: string
  contactWay: string
  seats?: number | null
  needs?: string | null
  source?: string | null
}

/**
 * 线索通知收件人：默认复用运维管理员邮箱，可用 ENTERPRISE_LEAD_EMAIL_TO 覆盖（逗号分隔）。
 * 不新开独立配置项，避免运维为一条通知再记一套环境变量。
 */
function resolveRecipients(): string[] {
  const raw = process.env.ENTERPRISE_LEAD_EMAIL_TO || process.env.ALERT_EMAIL_TO || ''
  return raw
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter((s) => s.includes('@'))
}

/**
 * 企业线索落库后给销售发一封提醒邮件。
 * 走统一发信服务 sendEmail（支持 Resend，不再要求 SMTP 可用），不因通知失败而丢线索。
 */
export async function sendEnterpriseLeadMail(input: EnterpriseLeadMailInput): Promise<boolean> {
  const recipients = resolveRecipients()
  if (recipients.length === 0) {
    logger.warn('企业线索邮件收件人为空(ENTERPRISE_LEAD_EMAIL_TO/ALERT_EMAIL_TO 均未配)')
    return false
  }

  const lines = [
    `公司/团队:${input.companyName}`,
    `联系人:${input.contactName}`,
    `联系方式:${input.contactWay}`,
    `预计人数:${input.seats ?? '未填'}`,
    `来源:${input.source ?? '未知'}`,
    `诉求:${input.needs ?? '未填'}`,
    `受理编号:${input.id}`,
    '台账:https://aizhs.top/admin/vip-enterprise-leads',
  ]
  const text = lines.join('\n')
  const html = `<div style="font-family:'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;font-size:14px;line-height:1.8">${lines
    .map((line) => `<p style="margin:0 0 4px">${escapeHtml(line)}</p>`)
    .join('')}</div>`
  const subject = `企业版线索:${input.companyName}`

  let sent = false
  for (const to of recipients) {
    const result = await sendEmail({
      to,
      subject,
      text,
      html,
      scene: 'notification',
      templateSlug: 'enterprise-lead',
    })
    if (result.sent) sent = true
    else {
      logger.warn(
        {
          leadId: input.id,
          provider: result.provider,
          error: result.error,
        },
        '企业线索邮件发送失败',
      )
    }
  }
  return sent
}