// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 健康板块 · 3D 解剖图层定义与点选结构解析（Web / RN 共用）。

import { getAnatomyStructure, type AnatomyStructure } from './anatomy-registry'
import { FASCIA_BY_ID } from './fascia'
import { ORGAN_ZH_NAME, STRUCTURE_KNOWLEDGE, SYSTEM_META, type StructureKnowledge } from './knowledge'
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
  { id: 'body', zhName: '体表轮廓', files: ['body-shell'], defaultVisible: true, overlay: false, color: '#94a3b8', hint: '半透明体表分区，用于定位症状部位' },
  { id: 'organs', zhName: '内脏', files: ['digestive', 'respiratory', 'urinary'], defaultVisible: true, overlay: false, color: '#d97706', hint: '肝、胃、肠、肺、肾、膀胱等内脏器官' },
  { id: 'heart', zhName: '心脏与血管', files: ['cardiovascular'], defaultVisible: true, overlay: false, color: '#dc2626', hint: '心脏各腔室、瓣膜、肺动静脉' },
  { id: 'skeleton', zhName: '骨骼', files: ['skeletal'], defaultVisible: true, overlay: false, color: '#64748b', hint: '全身骨骼支架' },
  { id: 'muscles', zhName: '肌肉', files: ['muscular'], defaultVisible: false, overlay: false, color: '#b45309', hint: '全身浅深层骨骼肌' },
  { id: 'nerves', zhName: '神经', files: ['nervous'], defaultVisible: false, overlay: false, color: '#f59e0b', hint: '大脑、小脑、脑干及神经通路' },
  { id: 'lymph', zhName: '淋巴与免疫', files: ['lymphatic'], defaultVisible: false, overlay: false, color: '#16a34a', hint: '脾、淋巴结、淋巴管与胸腺' },
  { id: 'endocrine', zhName: '内分泌', files: ['endocrine'], defaultVisible: false, overlay: false, color: '#db2777', hint: '垂体、松果体、甲状腺、肾上腺等' },
  { id: 'reproductive', zhName: '生殖', files: ['reproductive'], defaultVisible: false, overlay: false, color: '#a855f7', hint: '男性生殖系统（当前模型为男性数据集）' },
  { id: 'meridians', zhName: '经络', files: [], defaultVisible: false, overlay: true, color: '#0d9488', hint: '十二正经 + 任督二脉（体表示意路径）' },
  { id: 'fascia', zhName: '筋膜链', files: [], defaultVisible: false, overlay: true, color: '#0891b2', hint: '后表线、前表线、侧线、螺旋线、臂线（示意）' },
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
    const f = FASCIA_BY_ID[selection.id]
    if (!f) return null
    return {
      kind: 'fascia',
      id: f.id,
      zhName: f.zhName,
      enName: f.enName,
      system: 'fascia',
      systemZh: SYSTEM_META.fascia?.zhName ?? '筋膜',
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

  const zhName = own ? own.zhName : parentZh ? `${parentZh} ·${zhSideName(struct.name)}` : zhSideName(struct.name)
  const summary = inherited
    ? own
      ? inherited.summary
      : `「${zhName}」是「${inherited.zhName}」的一部分。${inherited.summary}`
    : `「${zhName}」属于${systemZh}的${struct.kind === 'part' ? '组成部分' : struct.kind === 'organ' ? '器官' : '系统'}，当前知识库暂无独立解读，可直接向健康智能体提问。`

  const functions = inherited?.functions ?? [`参与${systemZh}的正常生理活动`, '与其他器官系统协同维持身体机能']
  const commonIssues = inherited?.commonIssues ?? []
  const careTips =
    inherited?.careTips ?? ['保持规律作息、均衡饮食与适度运动', '有持续不适请及时到正规医院就诊']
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
export function buildStructureChatSystemPrompt(brief: StructureBrief | null, metricsContext?: string, profileContext?: string): string {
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
