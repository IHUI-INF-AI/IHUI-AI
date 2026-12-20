// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 健康板块 · 3D 解剖图层定义与点选结构解析（Web / RN 共用）。

import { getAnatomyStructure, type AnatomyStructure } from './anatomy-registry'
import { FASCIA_CATEGORY_ZH } from './fascia'
import { getFasciaItem } from './fascia-structures'
import {
  ORGAN_ZH_NAME,
  STRUCTURE_KNOWLEDGE,
  SYSTEM_META,
  type StructureKnowledge,
} from './knowledge'
import { MERIDIAN_BY_ID, type MeridianAcupoint } from './meridians'

export type AnatomyLayerId =
  | 'body'
  | 'organs'
  | 'heart'
  | 'skeleton'
  | 'muscles'
  | 'nerves'
  | 'lymph'
  | 'endocrine'
  | 'reproductive'
  | 'meridians'
  | 'fascia'

export interface AnatomyLayerDef {
  id: AnatomyLayerId
  zhName: string
  /** 对应 /anatomy/<key>.glb；overlay 图层为空数组（由客户端程序化生成） */
  files: string[]
  defaultVisible: boolean
  overlay: boolean
  /** 图例/高亮色 */
  color: string
  hint: string
}

export const ANATOMY_LAYERS: AnatomyLayerDef[] = [
  {
    id: 'body',
    zhName: '体表轮廓',
    files: ['body-shell'],
    defaultVisible: true,
    overlay: false,
    color: '#94a3b8',
    hint: '半透明体表分区，用于定位症状部位',
  },
  {
    id: 'organs',
    zhName: '内脏',
    files: ['digestive', 'respiratory', 'urinary'],
    defaultVisible: true,
    overlay: false,
    color: '#d97706',
    hint: '肝、胃、肠、肺、肾、膀胱等内脏器官',
  },
  {
    id: 'heart',
    zhName: '心脏与血管',
    files: ['cardiovascular'],
    defaultVisible: true,
    overlay: false,
    color: '#dc2626',
    hint: '心脏各腔室、瓣膜、肺动静脉',
  },
  {
    id: 'skeleton',
    zhName: '骨骼',
    files: ['skeletal'],
    defaultVisible: true,
    overlay: false,
    color: '#64748b',
    hint: '全身骨骼支架',
  },
  {
    id: 'muscles',
    zhName: '肌肉',
    files: ['muscular'],
    defaultVisible: false,
    overlay: false,
    color: '#b45309',
    hint: '全身浅深层骨骼肌',
  },
  {
    id: 'nerves',
    zhName: '神经',
    files: ['nervous'],
    defaultVisible: false,
    overlay: false,
    color: '#f59e0b',
    hint: '大脑、小脑、脑干及神经通路',
  },
  {
    id: 'lymph',
    zhName: '淋巴与免疫',
    files: ['lymphatic'],
    defaultVisible: false,
    overlay: false,
    color: '#16a34a',
    hint: '脾、淋巴结、淋巴管与胸腺',
  },
  {
    id: 'endocrine',
    zhName: '内分泌',
    files: ['endocrine'],
    defaultVisible: false,
    overlay: false,
    color: '#db2777',
    hint: '垂体、松果体、甲状腺、肾上腺等',
  },
  {
    id: 'reproductive',
    zhName: '生殖',
    files: ['reproductive'],
    defaultVisible: false,
    overlay: false,
    color: '#a855f7',
    hint: '男性生殖系统（当前模型为男性数据集）',
  },
  {
    id: 'meridians',
    zhName: '经络',
    files: [],
    defaultVisible: false,
    overlay: true,
    color: '#0d9488',
    hint: '十二正经 + 任督二脉（体表示意路径）',
  },
  {
    id: 'fascia',
    zhName: '筋膜与筋骨',
    files: [],
    defaultVisible: false,
    overlay: true,
    color: '#0891b2',
    hint: '12 条筋膜链 + 全身主要筋膜、肌腱、韧带、腱膜与支持带（示意路径）',
  },
]

export const ANATOMY_MODEL_FILES: string[] = ANATOMY_LAYERS.flatMap((l) => l.files)

/** 模型坐标系身高参照（米）：用于经络/筋膜示意路径与 GLB 对齐。 */
export const ANATOMY_HEIGHT_M = 1.72

export interface AnatomySelection {
  kind: 'anatomy' | 'meridian' | 'fascia'
  id: string
}

export interface StructureBrief {
  kind: AnatomySelection['kind']
  id: string
  zhName: string
  enName: string | null
  system: string
  systemZh: string
  summary: string
  functions: string[]
  commonIssues: string[]
  careTips: string[]
  questions: string[]
  /** 父级器官中文名（子结构时） */
  parentZh?: string
  /** 经络：循行与穴位 */
  pathway?: string
  acupoints?: MeridianAcupoint[]
  /** 筋膜：途经结构 */
  passes?: string[]
  period?: string
}

function zhSideName(name: string): string {
  return name.replace(/\.l$/, '（左）').replace(/\.r$/, '（右）')
}

function findKnowledge(id: string, maxDepth = 4): StructureKnowledge | null {
  let cur: AnatomyStructure | undefined = getAnatomyStructure(id)
  let depth = 0
  while (cur && depth <= maxDepth) {
    const hit = STRUCTURE_KNOWLEDGE[cur.id]
    if (hit) return hit
    if (!cur.parentId) break
    cur = getAnatomyStructure(cur.parentId)
    depth += 1
  }
  return null
}

function parentOrganZh(struct: AnatomyStructure): string | undefined {
  const parent = getAnatomyStructure(struct.parentId)
  if (!parent) return undefined
  return ORGAN_ZH_NAME[parent.id] ?? STRUCTURE_KNOWLEDGE[parent.id]?.zhName ?? parent.name
}

/** 把任意点选（解剖结构 / 经络 / 筋膜链）解析成统一的展示卡数据。 */
export function resolveStructureBrief(selection: AnatomySelection): StructureBrief | null {
  if (selection.kind === 'meridian') {
    const m = MERIDIAN_BY_ID[selection.id]
    if (!m) return null
    return {
      kind: 'meridian',
      id: m.id,
      zhName: m.zhName,
      enName: null,
      system: 'meridians',
      systemZh: SYSTEM_META.meridians?.zhName ?? '经络',
      summary: `${m.shortName}（${m.yinYang}经）· 归属 ${m.organZh}，流注时辰 ${m.period}。`,
      functions: ['循行：' + m.pathway],
      commonIssues: m.indications,
      careTips: ['经络为中医理论体系，路径为示意；身体不适请以正规医疗诊断为准'],
      questions: m.questions,
      pathway: m.pathway,
      acupoints: m.acupoints,
      period: m.period,
    }
  }

  if (selection.kind === 'fascia') {
    const f = getFasciaItem(selection.id)
    if (!f) return null
    if ('category' in f) {
      return {
        kind: 'fascia',
        id: f.id,
        zhName: f.zhName,
        enName: f.enName,
        system: 'fascia',
        systemZh: FASCIA_CATEGORY_ZH[f.category],
        summary: f.summary,
        functions: [`附着 / 覆盖：${f.passes.join('、')}`],
        commonIssues: f.commonIssues,
        careTips: f.careTips,
        questions: f.questions,
        passes: f.passes,
      }
    }
    return {
      kind: 'fascia',
      id: f.id,
      zhName: f.zhName,
      enName: f.enName,
      system: 'fascia',
      systemZh: SYSTEM_META.fascia?.zhName ?? '筋膜链',
      summary: f.summary,
      functions: ['途经：' + f.passes.join(' → ')],
      commonIssues: f.commonIssues,
      careTips: f.careTips,
      questions: f.questions,
      passes: f.passes,
    }
  }

  const struct = getAnatomyStructure(selection.id)
  if (!struct) return null
  const systemZh = SYSTEM_META[struct.system]?.zhName ?? struct.system
  const own = STRUCTURE_KNOWLEDGE[struct.id]
  const inherited = own ?? findKnowledge(struct.id)
  const parentZh = struct.kind === 'part' ? parentOrganZh(struct) : undefined

  const zhName = own
    ? own.zhName
    : parentZh
      ? `${parentZh} ·${zhSideName(struct.name)}`
      : zhSideName(struct.name)
  const summary = inherited
    ? own
      ? inherited.summary
      : `「${zhName}」是「${inherited.zhName}」的一部分。${inherited.summary}`
    : `「${zhName}」属于${systemZh}的${struct.kind === 'part' ? '组成部分' : struct.kind === 'organ' ? '器官' : '系统'}，当前知识库暂无独立解读，可直接向健康智能体提问。`

  const functions = inherited?.functions ?? [
    `参与${systemZh}的正常生理活动`,
    '与其他器官系统协同维持身体机能',
  ]
  const commonIssues = inherited?.commonIssues ?? []
  const careTips = inherited?.careTips ?? [
    '保持规律作息、均衡饮食与适度运动',
    '有持续不适请及时到正规医院就诊',
  ]
  const questions = own?.questions ?? [
    `${zhName}不舒服可能是什么原因？`,
    `日常怎样保护${parentZh ?? zhName}？`,
    `结合我最近的健康记录，${parentZh ?? zhName}方面要注意什么？`,
  ]

  return {
    kind: 'anatomy',
    id: struct.id,
    zhName,
    enName: struct.name,
    system: struct.system,
    systemZh,
    summary,
    functions,
    commonIssues,
    careTips,
    questions,
    parentZh,
  }
}

/** 构造健康智能体的系统提示词（服务端拼装） */
export function buildStructureChatSystemPrompt(
  brief: StructureBrief | null,
  metricsContext?: string,
  profileContext?: string,
): string {
  const parts: string[] = [
    '你是 IHUI 健康智能体，负责用通俗、温和、严谨的中文为用户做健康科普和就医沟通建议。',
    '边界：不给出确诊结论、不开处方药或具体用药剂量；症状持续、加重或出现急症信号时，明确建议线下就医或拨打 120。回答控制在 400 字以内，可用分点。',
  ]
  if (brief) {
    parts.push(
      `【用户当前点选的结构】${brief.zhName}${brief.enName ? `（${brief.enName}）` : ''}，所属：${brief.systemZh}。`,
      `【结构简介】${brief.summary}`,
      `【常见相关不适】${brief.commonIssues.join('；') || '暂无'}`,
    )
  }
  if (profileContext) parts.push(`【用户健康档案】${profileContext}`)
  if (metricsContext) parts.push(`【用户最近健康记录】\n${metricsContext}`)
  return parts.join('\n')
}

/**
 * 健康智能体不可达或超时时，用本地结构知识生成的兜底科普回答。
 * 服务端与 Web / RN 客户端共用同一份文案与结构知识，不冒充模型生成，也不扣积分。
 */
export function buildHealthFallbackReply(brief: StructureBrief | null): string {
  const lines: string[] = ['健康智能体当前较忙，没能及时连上 AI 服务，先给你一份结构知识参考：']
  if (brief) {
    lines.push(`${brief.zhName}（${brief.systemZh}）：${brief.summary}`)
    if (brief.commonIssues.length) {
      lines.push(`常见相关不适：${brief.commonIssues.slice(0, 3).join('；')}`)
    }
    if (brief.careTips.length) {
      lines.push(`日常保养：${brief.careTips.slice(0, 3).join('；')}`)
    }
  } else {
    lines.push(
      '你可以先点选 3D 人体上的器官、经络、筋膜或筋骨结构，我会结合结构知识和你的健康记录给出参考；症状持续或加重时请及时线下就医。',
    )
  }
  lines.push('以上仅供健康科普参考，不能替代医生诊断。')
  return lines.join('\n')
}

/** 判断健康问答失败是否属于上游/网络临时不可用（可本地知识兜底），而非鉴权、配额或参数错误。 */
export function isTransientHealthChatError(error?: string, status?: number): boolean {
  if (status === 401 || status === 402 || status === 403 || status === 400) return false
  if (status === 502 || status === 503 || status === 504) return true
  return /timeout|timed out|超时|upstream|network|fetch failed|failed to fetch|502|503|504/i.test(
    error ?? '',
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
