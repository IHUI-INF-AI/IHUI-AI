// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import nodemailer from 'nodemailer'
import { pino } from 'pino'
import { resolveBrandSmtpFrom } from './email-templates.js'

const logger = pino({
  name: 'enterprise-lead-mailer',
  level: process.env.LOG_LEVEL ?? 'info',
})

const SMTP_TIMEOUT_MS = 10_000

// 2026-12-09：本文件曾被旁路合并（a0fc3ca34）连带误删，而 vip.ts:64 仍 import 它 ——
// 干净检出构建会直接断在模块解析。这里显式保留并做本笔改动，防止下一次 union 合并
// 把「对侧删除 ∧ 本侧未改动」的删除传播又写回来。

export interface EnterpriseLeadMailInput {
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * 企业线索落库后给销售发一封提醒邮件。
 * 缺 SMTP 配置或收件人时返回 false 并打日志，绝不抛错——留资不能因为通知失败而丢。
 */
export async function sendEnterpriseLeadMail(
  input: EnterpriseLeadMailInput
): Promise<boolean> {
  const host = process.env.SMTP_HOST
  const port = process.env.SMTP_PORT
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if (!host || !port || !user || !pass) {
    logger.warn('SMTP 未配置,跳过企业线索邮件')
    return false
  }

  const recipients = resolveRecipients()
  if (recipients.length === 0) {
    logger.warn('企业线索邮件收件人为空(ENTERPRISE_LEAD_EMAIL_TO/ALERT_EMAIL_TO 均未配)')
    return false
  }

  const from = resolveBrandSmtpFrom(process.env.SMTP_FROM, user)
  if (from === '') {
    logger.warn('SMTP_FROM/SMTP_USER 均取不到发件地址,跳过企业线索邮件')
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
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.8">${lines
    .map((line) => `<p style="margin:0 0 4px">${escapeHtml(line)}</p>`)
    .join('')}</div>`

  try {
    // family 是 nodemailer 透给 net.connect 的运行时旋钮,@types/nodemailer 未登记,具名变量 spread
    const runtimeOnly: { family: 4 } = { family: 4 }
    const transporter = nodemailer.createTransport({
      host,
      port: Number.parseInt(port, 10) || 465,
      secure: Number.parseInt(port, 10) === 465,
      auth: { user, pass },
      ...runtimeOnly,
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    })
    await transporter.sendMail({
      from,
      to: recipients.join(','),
      subject: `企业版线索:${input.companyName}`,
      text,
      html,
    })
    return true
  } catch (err) {
    logger.warn(
      {
        leadId: input.id,
        error: errorMessage(err),
      },
      '企业线索邮件发送失败'
    )
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
