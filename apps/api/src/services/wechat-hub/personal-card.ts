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
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import { escapeXml } from '@ihui/shared/utils/xml-escape'
import { outlineSvgTexts } from '../svg-text-outline.js'
import { normalizeDateLabel } from './personal-secretary.js'

export const PERSONAL_CARD_WIDTH = 1080
export const PERSONAL_CARD_HEIGHT = 1350

const countField = z.coerce.number().int().min(0).max(1_000_000_000).catch(0)
const amountField = z.coerce.number().finite().min(0).max(1_000_000_000_000).catch(0)
const dateField = z
  .string()
  .refine((value) => normalizeDateLabel(value) !== null, 'date 须为 YYYY-MM-DD')
const themeField = z.enum(['dark', 'light']).catch('dark').optional().default('dark')

const transferCardQuerySchema = z.object({
  kind: z.literal('transfer'),
  date: dateField,
  demo: z.coerce.number().int().min(0).max(1).optional().default(0),
  theme: themeField,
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
  theme: themeField,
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

type PersonalCardQuery = z.infer<typeof personalCardQuerySchema>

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

type CardTheme = 'dark' | 'light'

const PALETTES = {
  dark: {
    bg: ['#07111f', '#0e2238', '#164766'],
    glowA: '#38bdf8',
    glowAOpacity: '0.22',
    glowB: '#34d399',
    glowBOpacity: '0.16',
    baseText: '#ffffff',
    chipFill: '#ffffff',
    chipFillOpacity: '0.09',
    chipStroke: '',
    chipDot: '#34d399',
    chipText: '#cfe6f5',
    meta: '#9fb9cf',
    dividerStroke: '#ffffff',
    dividerOpacity: '0.12',
    panelFill: '#ffffff',
    panelOpacity: '0.075',
    panelOpacitySoft: '0.06',
    panelOpacitySubtle: '0.055',
    panelStroke: '',
    label: '#a9c0d5',
    subText: '#b9cddd',
    muted: '#8fa9bf',
    value: '#eaf6ff',
    green: '#34d399',
    blue: '#38bdf8',
    blueSoft: '#9fc7e2',
    warnFill: '#f59e0b',
    warnStrongOpacity: '0.14',
    warnWeakOpacity: '0.06',
    warnStroke: '',
    warnLabel: '#d9b26c',
    warnValue: '#fbbf24',
    warnMuted: '#a7bccb',
    warnAlertFill: '#f59e0b',
    warnAlertOpacity: '0.14',
    warnIconBg: '#f59e0b',
    warnIconText: '#1c1203',
    warnAlertText: '#fcd48b',
    okFill: '#34d399',
    okOpacity: '0.1',
    okStroke: '',
    okDot: '#34d399',
    okCheckStroke: '#052016',
    okText: '#a7f3d0',
    selectedFill: '#34d399',
    selectedOpacity: '0.13',
    selectedStroke: '',
    selectedLabel: '#9dd9c1',
    selectedValue: '#34d399',
    selectedMuted: '#8fbfae',
    footer: '#8ba6bd',
  },
  light: {
    bg: ['#f7fbff', '#eef7ff', '#e3f1fb'],
    glowA: '#0ea5e9',
    glowAOpacity: '0.12',
    glowB: '#10b981',
    glowBOpacity: '0.1',
    baseText: '#0f2740',
    chipFill: '#ffffff',
    chipFillOpacity: '1',
    chipStroke: 'stroke="#cfe2f2" stroke-width="2"',
    chipDot: '#059669',
    chipText: '#2b5d7e',
    meta: '#5d7891',
    dividerStroke: '#c6d9e9',
    dividerOpacity: '1',
    panelFill: '#ffffff',
    panelOpacity: '1',
    panelOpacitySoft: '1',
    panelOpacitySubtle: '1',
    panelStroke: 'stroke="#d7e6f3" stroke-width="2"',
    label: '#526e88',
    subText: '#4e6982',
    muted: '#7a91a6',
    value: '#102a43',
    green: '#059669',
    blue: '#0284c7',
    blueSoft: '#4b7393',
    warnFill: '#fff7e6',
    warnStrongOpacity: '1',
    warnWeakOpacity: '1',
    warnStroke: 'stroke="#f1d49a" stroke-width="2"',
    warnLabel: '#a16207',
    warnValue: '#b45309',
    warnMuted: '#7d6e58',
    warnAlertFill: '#fff4dc',
    warnAlertOpacity: '1',
    warnIconBg: '#d97706',
    warnIconText: '#ffffff',
    warnAlertText: '#92400e',
    okFill: '#e8faf2',
    okOpacity: '1',
    okStroke: 'stroke="#9fe0c4" stroke-width="2"',
    okDot: '#10b981',
    okCheckStroke: '#ffffff',
    okText: '#047857',
    selectedFill: '#e8faf2',
    selectedOpacity: '1',
    selectedStroke: 'stroke="#9fe0c4" stroke-width="2"',
    selectedLabel: '#2f7a61',
    selectedValue: '#059669',
    selectedMuted: '#5c917f',
    footer: '#8297ab',
  },
} as const

type CardPalette = (typeof PALETTES)[CardTheme]

function paletteFor(theme: CardTheme): CardPalette {
  return PALETTES[theme] ?? PALETTES.dark
}

function shellSvg(body: string, theme: CardTheme): string {
  const p = paletteFor(theme)
  return `<svg width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" viewBox="0 0 ${PERSONAL_CARD_WIDTH} ${PERSONAL_CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.bg[0]}"/>
      <stop offset="0.55" stop-color="${p.bg[1]}"/>
      <stop offset="1" stop-color="${p.bg[2]}"/>
    </linearGradient>
    <radialGradient id="glowA" cx="0.18" cy="0.1" r="0.55">
      <stop offset="0" stop-color="${p.glowA}" stop-opacity="${p.glowAOpacity}"/>
      <stop offset="1" stop-color="${p.glowA}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowB" cx="0.9" cy="0.86" r="0.5">
      <stop offset="0" stop-color="${p.glowB}" stop-opacity="${p.glowBOpacity}"/>
      <stop offset="1" stop-color="${p.glowB}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" fill="url(#bg)"/>
  <rect width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" fill="url(#glowA)"/>
  <rect width="${PERSONAL_CARD_WIDTH}" height="${PERSONAL_CARD_HEIGHT}" fill="url(#glowB)"/>
  <g font-family="${IHUI_STATIC_FONT_STACK}" fill="${p.baseText}">
    ${body}
  </g>
</svg>`
}

function header(title: string, date: string, demo: boolean, p: CardPalette): string {
  const dateLabel = escapeXml(`${date || '----'}${demo ? ' · 验收样例' : ''}`)
  return `
    <rect x="72" y="62" width="286" height="52" rx="26" fill="${p.chipFill}" fill-opacity="${p.chipFillOpacity}" ${p.chipStroke}/>
    <circle cx="102" cy="88" r="8" fill="${p.chipDot}"/>
    <text x="122" y="97" font-size="24" font-weight="600" fill="${p.chipText}">智汇AI · 总管秘书</text>
    <text x="72" y="198" font-size="64" font-weight="700" letter-spacing="2">${escapeXml(title)}</text>
    <text x="1008" y="196" font-size="28" font-weight="500" text-anchor="end" fill="${p.meta}">${dateLabel}</text>
    <line x1="72" y1="236" x2="1008" y2="236" stroke="${p.dividerStroke}" stroke-opacity="${p.dividerOpacity}" stroke-width="2"/>
  `
}

function footer(text: string, p: CardPalette): string {
  return `
    <line x1="72" y1="1254" x2="1008" y2="1254" stroke="${p.dividerStroke}" stroke-opacity="${p.dividerOpacity}" stroke-width="2"/>
    <text x="72" y="1306" font-size="25" fill="${p.footer}">${escapeXml(text)}</text>
    <text x="1008" y="1306" font-size="25" text-anchor="end" fill="${p.footer}">www.aizhs.top</text>
  `
}

export function renderTransferCardSvg(
  input: Extract<PersonalCardQuery, { kind: 'transfer' }>,
): string {
  const p = paletteFor(input.theme)
  const inAmount = formatMoney(input.inTotal)
  const acceptedAmount = formatMoney(input.inAcceptedTotal)
  const pendingAmount = formatMoney(input.inPendingTotal)
  const outAmount = formatMoney(input.outTotal)
  const pendingAlert =
    input.inPendingCount > 0
      ? `
    <rect x="72" y="1110" width="936" height="104" rx="28" fill="${p.warnAlertFill}" fill-opacity="${p.warnAlertOpacity}" ${p.warnStroke}/>
    <circle cx="126" cy="1162" r="22" fill="${p.warnIconBg}"/>
    <text x="126" y="1173" font-size="30" font-weight="800" text-anchor="middle" fill="${p.warnIconText}">!</text>
    <text x="164" y="1173" font-size="30" font-weight="600" fill="${p.warnAlertText}">有 ${input.inPendingCount} 笔转账待确认收款，共 ${escapeXml(pendingAmount)}，请及时在微信确认</text>
  `
      : `
    <rect x="72" y="1110" width="936" height="104" rx="28" fill="${p.okFill}" fill-opacity="${p.okOpacity}" ${p.okStroke}/>
    <circle cx="126" cy="1162" r="22" fill="${p.okDot}"/>
    <path d="M115 1162 l8 8 l15 -17" fill="none" stroke="${p.okCheckStroke}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="164" y="1173" font-size="30" font-weight="500" fill="${p.okText}">今日没有待确认收款，转账状态已核对</text>
  `
  const body = `
    ${header('个人微信转账日报', input.date, input.demo === 1, p)}
    <rect x="72" y="270" width="936" height="316" rx="40" fill="${p.panelFill}" fill-opacity="${p.panelOpacity}" ${p.panelStroke}/>
    <text x="116" y="346" font-size="32" font-weight="500" fill="${p.label}">今日收到转账</text>
    <text x="964" y="346" font-size="28" text-anchor="end" fill="${p.meta}">${input.inCount} 笔</text>
    <text x="116" y="482" font-size="${amountFontSize(inAmount, 112)}" font-weight="800" fill="${p.green}">${escapeXml(inAmount)}</text>
    <text x="116" y="548" font-size="29" fill="${p.subText}">${
      input.inCount > 0
        ? `已收款 ${input.inAcceptedCount} 笔 · 待收款 ${input.inPendingCount} 笔`
        : '今天还没有收到转账'
    }</text>

    <rect x="72" y="618" width="450" height="216" rx="34" fill="${p.panelFill}" fill-opacity="${p.panelOpacitySoft}" ${p.panelStroke}/>
    <text x="112" y="682" font-size="29" fill="${p.label}">已收款</text>
    <text x="112" y="772" font-size="${amountFontSize(acceptedAmount, 58)}" font-weight="700" fill="${p.value}">${escapeXml(acceptedAmount)}</text>
    <text x="112" y="812" font-size="25" fill="${p.muted}">${input.inAcceptedCount} 笔</text>

    <rect x="558" y="618" width="450" height="216" rx="34" fill="${p.warnFill}" fill-opacity="${input.inPendingCount > 0 ? p.warnStrongOpacity : p.warnWeakOpacity}" ${p.warnStroke}/>
    <text x="598" y="682" font-size="29" fill="${p.warnLabel}">待收款</text>
    <text x="598" y="772" font-size="${amountFontSize(pendingAmount, 58)}" font-weight="700" fill="${input.inPendingCount > 0 ? p.warnValue : p.value}">${escapeXml(pendingAmount)}</text>
    <text x="598" y="812" font-size="25" fill="${p.warnMuted}">${input.inPendingCount} 笔</text>

    <rect x="72" y="862" width="936" height="212" rx="34" fill="${p.panelFill}" fill-opacity="${p.panelOpacitySoft}" ${p.panelStroke}/>
    <text x="116" y="926" font-size="30" fill="${p.label}">今日发出转账</text>
    <text x="116" y="1004" font-size="${amountFontSize(outAmount, 64)}" font-weight="700" fill="${p.value}">${escapeXml(outAmount)}</text>
    <text x="964" y="926" font-size="27" text-anchor="end" fill="${p.meta}">${
      input.outCount > 0
        ? `${input.outCount} 笔 · 对方已收款 ${input.outAcceptedCount} 笔`
        : '今日没有发出转账'
    }</text>
    <text x="116" y="1044" font-size="24" fill="${p.muted}">统计按转账发起时间（东八区）归属当天</text>

    ${pendingAlert}
    ${footer('数据来自本机个人微信只读摘要 · 不含红包与银行卡收支', p)}
  `
  return shellSvg(body, input.theme)
}

export function renderGroupCardSvg(input: Extract<PersonalCardQuery, { kind: 'group' }>): string {
  const p = paletteFor(input.theme)
  const body = `
    ${header('个人微信群聊精选', input.date, input.demo === 1, p)}
    <rect x="72" y="270" width="936" height="300" rx="40" fill="${p.panelFill}" fill-opacity="${p.panelOpacity}" ${p.panelStroke}/>
    <text x="116" y="344" font-size="32" font-weight="500" fill="${p.label}">今日群消息总览</text>
    <text x="116" y="470" font-size="104" font-weight="800" fill="${p.value}">${input.messages}</text>
    <text x="356" y="466" font-size="36" font-weight="600" fill="${p.blueSoft}">条消息</text>
    <text x="116" y="532" font-size="29" fill="${p.subText}">覆盖 ${input.groups} 个群 · 本地有记录 ${input.covered} 个</text>

    <rect x="72" y="602" width="288" height="226" rx="34" fill="${p.panelFill}" fill-opacity="${p.panelOpacitySoft}" ${p.panelStroke}/>
    <text x="106" y="664" font-size="27" fill="${p.label}">覆盖群聊</text>
    <text x="106" y="766" font-size="68" font-weight="700" fill="${p.value}">${input.groups}</text>
    <text x="106" y="806" font-size="24" fill="${p.muted}">个群</text>

    <rect x="396" y="602" width="288" height="226" rx="34" fill="${p.panelFill}" fill-opacity="${p.panelOpacitySoft}" ${p.panelStroke}/>
    <text x="430" y="664" font-size="27" fill="${p.label}">活跃群聊</text>
    <text x="430" y="766" font-size="68" font-weight="700" fill="${p.blue}">${input.active}</text>
    <text x="430" y="806" font-size="24" fill="${p.muted}">当天有消息</text>

    <rect x="720" y="602" width="288" height="226" rx="34" fill="${p.selectedFill}" fill-opacity="${p.selectedOpacity}" ${p.selectedStroke}/>
    <text x="754" y="664" font-size="27" fill="${p.selectedLabel}">筛出重点</text>
    <text x="754" y="766" font-size="68" font-weight="800" fill="${p.selectedValue}">${input.selected}</text>
    <text x="754" y="806" font-size="24" fill="${p.selectedMuted}">条有价值信息</text>

    <rect x="72" y="866" width="936" height="316" rx="34" fill="${p.panelFill}" fill-opacity="${p.panelOpacitySubtle}" ${p.panelStroke}/>
    <text x="116" y="936" font-size="32" font-weight="600" fill="${p.value}">筛选说明</text>
    <circle cx="126" cy="1010" r="6" fill="${p.blue}"/>
    <text x="154" y="1021" font-size="29" fill="${p.subText}">已过滤广告、红包、接龙、重复刷屏和纯表情</text>
    <circle cx="126" cy="1080" r="6" fill="${p.blue}"/>
    <text x="154" y="1091" font-size="29" fill="${p.subText}">只读本机个人微信摘要，不改动聊天记录</text>
    <circle cx="126" cy="1150" r="6" fill="${p.green}"/>
    <text x="154" y="1161" font-size="29" fill="${p.subText}">重点消息正文见随后推送的文字精选</text>

    ${footer('数据来自本机个人微信只读摘要 · 按价值分本地规则筛选', p)}
  `
  return shellSvg(body, input.theme)
}

export async function renderPersonalSummaryCard(input: PersonalCardQuery): Promise<Buffer> {
  const rawSvg =
    input.kind === 'transfer' ? renderTransferCardSvg(input) : renderGroupCardSvg(input)
  const svg = outlineSvgTexts(rawSvg)
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer()
}
