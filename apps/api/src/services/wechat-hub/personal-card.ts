// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌‌​‌‍‍‌​​​​​‌‍​​‌‍​‌⑩​⁠

/**
 * 总管秘书 · 个人微信日报汇总卡片（2026-12-21 立）。
 *
 * 纯参数渲染，不读库、不接收用户姓名或交易对手：AI 服务把当天汇总数字拼到
 * `GET /api/wechat-hub/personal-secretary/card.png`，微信通道发送图片时由
 * API 进程本机回环拉取这张 PNG，再交给 iLink 上传。
 */

import sharp from 'sharp'
import { z } from 'zod'
import { normalizeDateLabel } from './personal-secretary.js'

export const PERSONAL_CARD_WIDTH = 1080
export const PERSONAL_CARD_HEIGHT = 1350

const countField = z.coerce.number().int().min(0).max(1_000_000_000).catch(0)
const amountField = z.coerce.number().finite().min(0).max(1_000_000_000_000).catch(0)
const dateField = z
  .string()
  .refine((value) => normalizeDateLabel(value) !== null, 'date 须为 YYYY-MM-DD')

const transferCardQuerySchema = z.object({
  kind: z.literal('transfer'),
  date: dateField,
  demo: z.coerce.number().int().min(0).max(1).optional().default(0),
  inCount: countField.optional().default(0),
  inTotal: amountField.optional().default(0),
  inAcceptedCount: countField.optional().default(0),
  inAcceptedTotal: amountField.optional().default(0),
  inPendingCount: countField.optional().default(0),
  inPendingTotal: amountField.optional().default(0),
  outCount: countField.optional().default(0),
  outTotal: amountField.optional().default(0),
  outAcceptedCount: countField.optional().default(0),
})

const groupCardQuerySchema = z.object({
  kind: z.literal('group'),
  date: dateField,
  demo: z.coerce.number().int().min(0).max(1).optional().default(0),
  groups: countField.optional().default(0),
  covered: countField.optional().default(0),
  active: countField.optional().default(0),
  messages: countField.optional().default(0),
  selected: countField.optional().default(0),
})

export const personalCardQuerySchema = z.discriminatedUnion('kind', [
  transferCardQuerySchema,
  groupCardQuerySchema,
])

export type PersonalCardQuery = z.infer<typeof personalCardQuerySchema>

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function formatMoney(value: number): string {
  const safe = Number.isFinite(value) && value > 0 ? value : 0
  return `¥${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function amountFontSize(text: string, base: number): number {
  if (text.length <= 11) return base
  return Math.max(56, Math.round(base * (11 / text.length)))
}

function shellSvg(body: string): string {
  return `<svg width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" viewBox="0 0 ${PERSONAL_CARD_WIDTH} ${PERSONAL_CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#07111f"/>
      <stop offset="0.55" stop-color="#0e2238"/>
      <stop offset="1" stop-color="#164766"/>
    </linearGradient>
    <radialGradient id="glowA" cx="0.18" cy="0.1" r="0.55">
      <stop offset="0" stop-color="#38bdf8" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowB" cx="0.9" cy="0.86" r="0.5">
      <stop offset="0" stop-color="#34d399" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#34d399" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" fill="url(#bg)"/>
  <rect width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" fill="url(#glowA)"/>
  <rect width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" fill="url(#glowB)"/>
  <g font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, SimHei, sans-serif" fill="#ffffff">
    ${body}
  </g>
</svg>`
}

function header(title: string, date: string, demo: boolean): string {
  const dateLabel = escapeXml(`${date || '----'}${demo ? ' · 验收样例' : ''}`)
  return `
    <rect x="72" y="62" width="286" height="52" rx="26" fill="#ffffff" fill-opacity="0.09"/>
    <circle cx="102" cy="88" r="8" fill="#34d399"/>
    <text x="122" y="97" font-size="24" font-weight="600" fill="#cfe6f5">智汇AI · 总管秘书</text>
    <text x="72" y="198" font-size="64" font-weight="700" letter-spacing="2">${escapeXml(title)}</text>
    <text x="1008" y="196" font-size="28" font-weight="500" text-anchor="end" fill="#9fb9cf">${dateLabel}</text>
    <line x1="72" y1="236" x2="1008" y2="236" stroke="#ffffff" stroke-opacity="0.12" stroke-width="2"/>
  `
}

function footer(text: string): string {
  return `
    <line x1="72" y1="1254" x2="1008" y2="1254" stroke="#ffffff" stroke-opacity="0.12" stroke-width="2"/>
    <text x="72" y="1306" font-size="25" fill="#8ba6bd">${escapeXml(text)}</text>
    <text x="1008" y="1306" font-size="25" text-anchor="end" fill="#8ba6bd">www.aizhs.top</text>
  `
}

export function renderTransferCardSvg(
  input: Extract<PersonalCardQuery, { kind: 'transfer' }>,
): string {
  const inAmount = formatMoney(input.inTotal)
  const acceptedAmount = formatMoney(input.inAcceptedTotal)
  const pendingAmount = formatMoney(input.inPendingTotal)
  const outAmount = formatMoney(input.outTotal)
  const pendingAlert =
    input.inPendingCount > 0
      ? `
    <rect x="72" y="1110" width="936" height="104" rx="28" fill="#f59e0b" fill-opacity="0.14"/>
    <circle cx="126" cy="1162" r="22" fill="#f59e0b"/>
    <text x="126" y="1173" font-size="30" font-weight="800" text-anchor="middle" fill="#1c1203">!</text>
    <text x="164" y="1173" font-size="30" font-weight="600" fill="#fcd48b">有 ${input.inPendingCount} 笔转账待确认收款，共 ${escapeXml(pendingAmount)}，请及时在微信确认</text>
  `
      : `
    <rect x="72" y="1110" width="936" height="104" rx="28" fill="#34d399" fill-opacity="0.1"/>
    <circle cx="126" cy="1162" r="22" fill="#34d399"/>
    <path d="M115 1162 l8 8 l15 -17" fill="none" stroke="#052016" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="164" y="1173" font-size="30" font-weight="500" fill="#a7f3d0">今日没有待确认收款，转账状态已核对</text>
  `
  const body = `
    ${header('个人微信转账日报', input.date, input.demo === 1)}
    <rect x="72" y="270" width="936" height="316" rx="40" fill="#ffffff" fill-opacity="0.075"/>
    <text x="116" y="346" font-size="32" font-weight="500" fill="#a9c0d5">今日收到转账</text>
    <text x="1008" y="346" font-size="28" text-anchor="end" fill="#9fb9cf">${input.inCount} 笔</text>
    <text x="116" y="482" font-size="${amountFontSize(inAmount, 112)}" font-weight="800" fill="#34d399">${escapeXml(inAmount)}</text>
    <text x="116" y="548" font-size="29" fill="#b9cddd">${
      input.inCount > 0
        ? `已收款 ${input.inAcceptedCount} 笔 · 待收款 ${input.inPendingCount} 笔`
        : '今天还没有收到转账'
    }</text>

    <rect x="72" y="618" width="450" height="216" rx="34" fill="#ffffff" fill-opacity="0.06"/>
    <text x="112" y="682" font-size="29" fill="#a9c0d5">已收款</text>
    <text x="112" y="772" font-size="${amountFontSize(acceptedAmount, 58)}" font-weight="700" fill="#eaf6ff">${escapeXml(acceptedAmount)}</text>
    <text x="112" y="812" font-size="25" fill="#8fa9bf">${input.inAcceptedCount} 笔</text>

    <rect x="558" y="618" width="450" height="216" rx="34" fill="#f59e0b" fill-opacity="${input.inPendingCount > 0 ? '0.14' : '0.06'}"/>
    <text x="598" y="682" font-size="29" fill="#d9b26c">待收款</text>
    <text x="598" y="772" font-size="${amountFontSize(pendingAmount, 58)}" font-weight="700" fill="${input.inPendingCount > 0 ? '#fbbf24' : '#eaf6ff'}">${escapeXml(pendingAmount)}</text>
    <text x="598" y="812" font-size="25" fill="#a7bccb">${input.inPendingCount} 笔</text>

    <rect x="72" y="862" width="936" height="212" rx="34" fill="#ffffff" fill-opacity="0.06"/>
    <text x="116" y="926" font-size="30" fill="#a9c0d5">今日发出转账</text>
    <text x="116" y="1004" font-size="${amountFontSize(outAmount, 64)}" font-weight="700" fill="#eaf6ff">${escapeXml(outAmount)}</text>
    <text x="1008" y="926" font-size="27" text-anchor="end" fill="#9fb9cf">${
      input.outCount > 0
        ? `${input.outCount} 笔 · 对方已收款 ${input.outAcceptedCount} 笔`
        : '今日没有发出转账'
    }</text>
    <text x="116" y="1044" font-size="24" fill="#8fa9bf">统计按转账发起时间（东八区）归属当天</text>

    ${pendingAlert}
    ${footer('数据来自本机个人微信只读摘要 · 不含红包与银行卡收支')}
  `
  return shellSvg(body)
}

export function renderGroupCardSvg(input: Extract<PersonalCardQuery, { kind: 'group' }>): string {
  const body = `
    ${header('个人微信群聊精选', input.date, input.demo === 1)}
    <rect x="72" y="270" width="936" height="300" rx="40" fill="#ffffff" fill-opacity="0.075"/>
    <text x="116" y="344" font-size="32" font-weight="500" fill="#a9c0d5">今日群消息总览</text>
    <text x="116" y="470" font-size="104" font-weight="800" fill="#eaf6ff">${input.messages}</text>
    <text x="356" y="466" font-size="36" font-weight="600" fill="#9fc7e2">条消息</text>
    <text x="116" y="532" font-size="29" fill="#b9cddd">覆盖 ${input.groups} 个群 · 本地有记录 ${input.covered} 个</text>

    <rect x="72" y="602" width="288" height="226" rx="34" fill="#ffffff" fill-opacity="0.06"/>
    <text x="106" y="664" font-size="27" fill="#a9c0d5">覆盖群聊</text>
    <text x="106" y="766" font-size="68" font-weight="700" fill="#eaf6ff">${input.groups}</text>
    <text x="106" y="806" font-size="24" fill="#8fa9bf">个群</text>

    <rect x="396" y="602" width="288" height="226" rx="34" fill="#ffffff" fill-opacity="0.06"/>
    <text x="430" y="664" font-size="27" fill="#a9c0d5">活跃群聊</text>
    <text x="430" y="766" font-size="68" font-weight="700" fill="#38bdf8">${input.active}</text>
    <text x="430" y="806" font-size="24" fill="#8fa9bf">当天有消息</text>

    <rect x="720" y="602" width="288" height="226" rx="34" fill="#34d399" fill-opacity="0.13"/>
    <text x="754" y="664" font-size="27" fill="#9dd9c1">筛出重点</text>
    <text x="754" y="766" font-size="68" font-weight="800" fill="#34d399">${input.selected}</text>
    <text x="754" y="806" font-size="24" fill="#8fbfae">条有价值信息</text>

    <rect x="72" y="866" width="936" height="316" rx="34" fill="#ffffff" fill-opacity="0.055"/>
    <text x="116" y="936" font-size="32" font-weight="600" fill="#eaf6ff">筛选说明</text>
    <circle cx="126" cy="1010" r="6" fill="#38bdf8"/>
    <text x="154" y="1021" font-size="29" fill="#b9cddd">已过滤广告、红包、接龙、重复刷屏和纯表情</text>
    <circle cx="126" cy="1080" r="6" fill="#38bdf8"/>
    <text x="154" y="1091" font-size="29" fill="#b9cddd">只读本机个人微信摘要，不改动聊天记录</text>
    <circle cx="126" cy="1150" r="6" fill="#34d399"/>
    <text x="154" y="1161" font-size="29" fill="#b9cddd">重点消息正文见随后推送的文字精选</text>

    ${footer('数据来自本机个人微信只读摘要 · 按价值分本地规则筛选')}
  `
  return shellSvg(body)
}

export async function renderPersonalSummaryCard(input: PersonalCardQuery): Promise<Buffer> {
  const svg = input.kind === 'transfer' ? renderTransferCardSvg(input) : renderGroupCardSvg(input)
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer()
}
