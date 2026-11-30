// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /start 命令栏的“真执行”计划（2026-11-29 立）。
 *
 * 与 intent.ts 的分工：
 *  - intent.ts 只回答“这句话像哪个能力”（可解释打分，不联网）；
 *  - 本模块回答“这个能力现在能不能当场执行、要带什么参数”。
 *
 * 刻意不做的事：
 *  - 不猜用户没说的平台：检测不到就返回 needsPlatforms，让 UI 用账号池里的真实平台补选；
 *  - 不把“这篇 / 上面那段”这类指代词当 brief：没有上下文就不执行，交回对话或编辑页；
 *  - 不把空壳需求当 brief：去掉动词/平台/体裁后不足 4 字，说明用户还没说要讲什么。
 */

import {
  looksLikeStartAutomationList,
  parseStartAutomation,
  parseStartAutomationControl,
  type StartAutomationControlAction,
  type StartAutomationDraft,
} from './start-automation'

/** 能在 /start 首屏当场跑完的能力（其余仍走页面或对话，不假装执行）。 */
export const START_EXECUTABLE_KINDS = [
  'draft',
  'stats',
  'queue',
  'accounts',
  'automation',
  'automation-list',
] as const
export type StartExecutionKind = (typeof START_EXECUTABLE_KINDS)[number]

export interface StartExecutionPlan {
  readonly capabilityId: string
  readonly kind: StartExecutionKind
  /** 出稿用的一句话需求 */
  readonly brief?: string
  /** 目标平台 id；needsPlatforms=true 时为空 */
  readonly platforms?: readonly string[]
  /** 统计窗口（天） */
  readonly days?: number
  /** 只看某一种任务状态（草稿/定时/失败等） */
  readonly status?: string
  /** 平台没识别出来，需要 UI 从账号池补选 */
  readonly needsPlatforms?: boolean
  /** 为什么不能当场执行（给 UI 的原话，不吞输入） */
  readonly blockedReason?: string
  /** 自动化计划（kind=automation 时存在） */
  readonly automation?: StartAutomationDraft
  /** 自动化列表条数上限（kind=automation-list 时存在） */
  readonly automationLimit?: number
  /** 控制已有自动化：立即执行 / 暂停 / 恢复 / 删除（kind=automation-list 时可有） */
  readonly automationAction?: StartAutomationControlAction
  /** 控制哪一条：任务名/时间/说明关键词；null=没点名，UI 列出来让用户选 */
  readonly automationTarget?: string | null
  /** 自动化缺时间计划，需要用户补一句 */
  readonly needsSchedule?: boolean
  /** 写操作：UI 必须先让用户确认，再创建 */
  readonly requiresConfirmation?: boolean
}

interface PlatformAlias {
  readonly id: string
  readonly words: readonly string[]
}

/** 平台 id 与 ai-service 发布适配器一致（packages/database/src/schema/publish-platform.ts）。 */
export const START_PLATFORM_ALIASES: readonly PlatformAlias[] = [
  { id: 'xiaohongshu', words: ['小红书'] },
  { id: 'wechat', words: ['公众号', '微信公众平台', '微信'] },
  { id: 'weibo', words: ['微博'] },
  { id: 'douyin', words: ['抖音'] },
  { id: 'bilibili', words: ['B站', '哔哩哔哩', 'bilibili'] },
  { id: 'zhihu', words: ['知乎'] },
  { id: 'toutiao', words: ['今日头条', '头条'] },
  { id: 'kuaishou', words: ['快手'] },
  { id: 'shipinhao', words: ['视频号'] },
  { id: 'csdn', words: ['CSDN'] },
  { id: 'juejin', words: ['掘金'] },
  { id: 'wordpress', words: ['WordPress'] },
  { id: 'medium', words: ['Medium'] },
  { id: 'youtube', words: ['YouTube'] },
  { id: 'baijiahao', words: ['百家号'] },
  { id: 'qq', words: ['企鹅号'] },
  { id: 'dayihao', words: ['大鱼号'] },
  { id: 'netease', words: ['网易号'] },
  { id: 'sohu', words: ['搜狐号'] },
  { id: 'sina', words: ['新浪号', '新浪看点'] },
  { id: 'jianshu', words: ['简书'] },
  { id: 'cnblogs', words: ['博客园'] },
  { id: 'segmentfault', words: ['SegmentFault'] },
  { id: 'oschina', words: ['开源中国'] },
  { id: 'xigua', words: ['西瓜视频'] },
  { id: 'haokan', words: ['好看视频'] },
]

const ANAPHORA = /(这篇|那段|这个|刚才|上面|前面|刚发|上一条)/

const GENERIC_ONLY = /^(文章|稿子|内容|文案|东西|一下|一篇|一篇稿|文稿)$/

/** 从一句话里识别平台 id，按出现位置排序、去重。 */
export function detectStartPlatforms(text: string): string[] {
  const haystack = text.toLowerCase()
  const hits: Array<{ id: string; at: number }> = []
  for (const alias of START_PLATFORM_ALIASES) {
    for (const word of alias.words) {
      const needle = word.toLowerCase()
      const at = haystack.indexOf(needle)
      if (at >= 0) {
        hits.push({ id: alias.id, at })
        break
      }
    }
  }
  hits.sort((a, b) => a.at - b.at)
  return Array.from(new Set(hits.map((hit) => hit.id)))
}

/** 一句话 → 出稿 brief：去掉动词、平台名、体裁词，剩下的才是“要讲什么”。 */
export function extractStartBrief(text: string): string {
  let brief = text.trim()
  brief = brief.replace(/^(请|麻烦|帮我|帮忙|给我|我想|想要|要|能|能不能)+/u, '')
  brief = brief.replace(/^(写|生成|创作|做|来|出|整|搞)(一?篇|一?个|一?条|一?份|一?段)?/u, '')
  for (const alias of START_PLATFORM_ALIASES) {
    for (const word of alias.words) {
      brief = brief.split(word).join(' ')
    }
  }
  brief = brief.replace(/(公众号|视频号|文章|稿子|内容|文案|帖子|推文)/gu, ' ')
  brief = brief.replace(/[，。！？、,.!?;；:：\s]+/gu, ' ').trim()
  return brief
}

/** 统计窗口：默认 30 天；“上周/最近一周”=7，“昨天”=1，“本月”=30。 */
export function extractStartDays(text: string): number {
  if (/昨天|昨日|单日/.test(text)) return 1
  if (/上周|最近一周|近一周|这周|本周|七天|7天/.test(text)) return 7
  if (/上月|上个月|近一月|最近一个月|30天/.test(text)) return 30
  if (/三个月|90天|季度/.test(text)) return 90
  return 30
}

/** 队列筛选：草稿/定时/失败/运行；没提就是一种都不筛。 */
export function extractStartQueueStatus(text: string): string | undefined {
  if (/草稿|待确认|没确认|未确认/.test(text)) return 'draft'
  if (/定时|排期/.test(text)) return 'scheduled'
  if (/失败|挂了|出错/.test(text)) return 'failed'
  if (/运行中|正在发|在跑/.test(text)) return 'running'
  if (/成功|已发|发布完成/.test(text)) return 'success'
  return undefined
}

function executableKind(capabilityId: string): StartExecutionKind | null {
  switch (capabilityId) {
    // “写一篇公众号文章”在意图层常落在 content.generate；带平台时升级为“出稿+落草稿”，
    // 因为对用户真正有用的是草稿箱里的那一条，而不是一段复制不走的文本。
    case 'content.generate':
    case 'content.pipeline':
      return 'draft'
    case 'publish.analytics':
      return 'stats'
    case 'publish.queue':
      return 'queue'
    case 'account.list':
      return 'accounts'
    // 自动化不是“跳去自动化页”，而是把这句话编译成可排期的任务；创建前必须人工确认。
    case 'tool.automation.create':
      return 'automation'
    default:
      return null
  }
}

/**
 * 把“能力 + 原话”变成可执行计划；不能执行时返回 null，让调用方沿用原有跳页/对话路径。
 * platformIds 由 UI 在 needsPlatforms 后补选传入（必须是真实账号里的平台）。
 */
export function buildStartExecution(input: {
  readonly text: string
  readonly capabilityId: string
  readonly platformIds?: readonly string[]
  readonly now?: Date
}): StartExecutionPlan | null {
  const kind = executableKind(input.capabilityId)
  if (!kind) return null
  const text = input.text.trim()
  if (!text) return null

  if (kind === 'draft') {
    if (ANAPHORA.test(text)) {
      return {
        capabilityId: input.capabilityId,
        kind,
        blockedReason: '这句话指向“某篇已有内容”，先打开编辑页把正文带进来再执行。',
      }
    }
    const brief = extractStartBrief(text)
    if (!brief || brief.length < 4 || GENERIC_ONLY.test(brief)) {
      return {
        capabilityId: input.capabilityId,
        kind,
        blockedReason: '还没说要讲什么。补一句主题，或去出稿页写清楚再生成。',
      }
    }
    const detected = detectStartPlatforms(text)
    const platforms = Array.from(new Set([...(input.platformIds ?? []), ...detected]))
    if (platforms.length === 0) {
      return { capabilityId: input.capabilityId, kind, brief, needsPlatforms: true }
    }
    return { capabilityId: input.capabilityId, kind, brief, platforms }
  }

  if (kind === 'stats') {
    return { capabilityId: input.capabilityId, kind, days: extractStartDays(text) }
  }
  if (kind === 'queue') {
    return {
      capabilityId: input.capabilityId,
      kind,
      days: extractStartDays(text),
      status: extractStartQueueStatus(text),
    }
  }
  if (kind === 'automation') {
    // “暂停/恢复/删除某条自动化”是控制已有任务，不能拿去做新建计划。
    const control = parseStartAutomationControl(text)
    if (control) {
      return {
        capabilityId: input.capabilityId,
        kind: 'automation-list',
        automationLimit: 20,
        automationAction: control.action,
        automationTarget: control.target,
        requiresConfirmation: true,
      }
    }
    // “看看我的自动化/定时任务”是读操作，不要去猜时间、更不要阻塞成“补时间”。
    if (looksLikeStartAutomationList(text)) {
      return {
        capabilityId: input.capabilityId,
        kind: 'automation-list',
        automationLimit: 20,
      }
    }
    const parsed = parseStartAutomation(text, input.now)
    if (parsed.blockedReason) {
      return {
        capabilityId: input.capabilityId,
        kind,
        blockedReason: parsed.blockedReason,
      }
    }
    if (!parsed.draft) {
      return {
        capabilityId: input.capabilityId,
        kind,
        needsSchedule: true,
        blockedReason: '还没说什么时候跑。补一句“每天9点”“每周一9点”或“明天下午3点”再创建。',
      }
    }
    return {
      capabilityId: input.capabilityId,
      kind,
      automation: parsed.draft,
      requiresConfirmation: true,
    }
  }
  return { capabilityId: input.capabilityId, kind }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
