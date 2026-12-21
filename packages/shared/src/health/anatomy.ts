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
import type { HealthReportDeepAnalysis, HealthReportDeepItem } from './health-report'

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
 * 健康问答的深度报告版提示词：一次模型调用同时返回对话回答与结构化深度报告。
 * 报告字段与 HealthReportDeepAnalysis 一一对应，由 parseHealthChatResponse 归一化解析。
 */
export function buildHealthChatSystemPrompt(
  brief: StructureBrief | null,
  metricsContext?: string,
  profileContext?: string,
): string {
  const base = buildStructureChatSystemPrompt(brief, metricsContext, profileContext)
  return [
    base,
    '',
    '【本次输出格式（必须严格遵守）】',
    '只输出一个合法 JSON 对象，不要输出 Markdown 代码围栏、不要输出 JSON 之外的任何解释或思考过程。',
    'JSON 结构必须是：',
    '{"answer":"给用户看的对话回答，200-350字，直接回应用户关切，可分点但不要换行过多","deepReport":{"summary":"综合评估：结合本次问题、健康档案和近期记录，说明最值得先关注什么、整体判断依据与不确定性","patternAnalysis":["症状模式分析：时间线、左右或昼夜规律、诱因与缓解因素、与用药/活动的关系，逐条具体分析"],"possibleDirections":[{"title":"可能方向名称","detail":"为什么考虑这个方向、有哪些支持与不支持的信息；明确属于科普分析而非确诊"}],"redFlags":["需要警惕并及时就医的信号；若用户情况稳定可说明目前未见急症信号但出现哪些变化要就医"],"actionPlan":[{"title":"阶段或行动名称","detail":"具体、可执行、可量化的做法，例如记录什么、怎么做、频率多久、何时复评；不要空泛套话"}],"informationGaps":["影响判断但用户还没提供的关键信息，以及为什么需要补充"],"doctorQuestions":["复诊时可以直接问医生的问题，具体到症状和检查"]}}',
    '',
    '【深度要求】',
    '1. 深度报告要让用户看完知道：自己的问题可能怎么形成、哪些信息支持或反对这些方向、接下来能做什么、什么情况要就医。',
    '2. 深度分析必须结合用户已经提供的所有细节（持续时间、左右交替、诱因、缓解方式、用药、检查结果等），逐一回应，不要忽略关键细节，也不要编造用户未提供的信息。',
    '3. 对“检查都正常但症状持续”“正在服用的药物是否相关”等用户真实困惑，要给出有依据的解释思路和复诊沟通建议；涉及处方药只建议与医生讨论，不得建议自行停药、换药或调整剂量。',
    '4. 行动建议至少 3 条，分成立即可以做、接下来 2-4 周观察、何时复诊三类，每条写清楚具体怎么做。',
    '5. 不确定的地方放入 informationGaps 并说明原因；不要用“多休息、保持好心情”这类空话凑数。',
  ].join('\n')
}

/**
 * 模型不可达/超时/返回不走结构化格式时的本地深度报告：
 * 根据用户原话中的时间线、左右交替、诱因、缓解方式、用药与检查信息，
 * 结合点选结构和档案，生成可直接阅读和带去复诊的分区内容。
 * 它不冒充模型诊断，只做健康科普与就医沟通整理，保证“自动出深度报告”不因上游波动失效。
 */
export function buildLocalHealthDeepAnalysis(input: {
  question: string
  brief?: StructureBrief | null
  profileContext?: string
  alerts?: string[]
}): HealthReportDeepAnalysis {
  const text = input.question.replace(/\s+/g, ' ').trim()
  const brief = input.brief ?? null
  const duration = text.match(
    /(?:有|已经|持续|好)?(?:几|好几|[0-9一二三四五六七八九十]+)\s*(?:年|个月|周|天)(?:了)?/,
  )?.[0]
  const hasYears = /几年|多年|好几年|很多年/.test(text)
  const hasAlternate = /左右交替|两侧交替|交替发紧|交替出现|换边/.test(text)
  const hasVisibleTwitch =
    /(肉眼|看到|看见|能看).{0,10}(跳动|抽筋|痉挛)|(跳动|抽筋|痉挛).{0,10}(肉眼|看到|看见)/.test(
      text,
    )
  const hasFootUnsteady = /踩不实|踩空|脚底发空|地面|悬空|蹦着/.test(text)
  const hasWalkRelief = /走越久|走路.{0,10}(放松|缓解)|活动.{0,10}(放松|缓解)/.test(text)
  const hasSitNoRelief = /坐下.{0,8}(没|不|无).{0,4}(缓解|改善|明显)/.test(text)
  const hasExertionNumb = /(使劲|用力|蹬).{0,18}(麻|紧张加剧|抽筋)|哪使劲哪麻/.test(text)
  const hasNormalTests = /(检查|查).{0,10}(啥也没|没查|正常|没问题|没发现)/.test(text)
  const hasMedication = /度洛西汀|服药|吃药|用药|黛力新|抗抑郁/.test(text)
  const medName = text.match(
    /度洛西汀|黛力新|舍曲林|氟西汀|帕罗西汀|文拉法辛|米氮平|普瑞巴林|加巴喷丁|阿米替林/,
  )?.[0]
  const medDuration = text.match(
    /(?:吃|服|用)(?:了)?[^，。；！？]{0,10}?(?:[0-9一二三四五六七八九十]+|几|好几)\s*(?:年|个月|周)/,
  )?.[0]
  const medLabel = medName ?? '目前使用的药物'
  const hasNoWeakness = /脚趾.{0,4}有力|肌力.{0,4}(正常|有力)|都能用力/.test(text)

  const patterns: string[] = []
  if (duration || hasYears || hasAlternate) {
    const timeline = duration ?? (hasYears ? '几年' : '一段时间')
    patterns.push(
      `时间线与规律：你提到症状已持续${timeline}${hasAlternate ? '，并且左右交替出现' : ''}。长期存在、会换边的症状，比单次急性损伤更像是调节模式或张力分布的问题；但这只是线索，仍需医生查体确认。`,
    )
  }
  if (hasFootUnsteady || hasWalkRelief || hasSitNoRelief) {
    const parts: string[] = []
    if (hasFootUnsteady) {
      parts.push(
        '“哪侧紧、哪侧踩不实/脚底发空”把主观紧绷和脚底接触地面的感觉联系了起来，复诊时值得让医生同时看肌张力、关节活动度、本体感觉和步态，而不是只检查某一个压痛点',
      )
    }
    if (hasWalkRelief || hasSitNoRelief) {
      parts.push(
        `${hasWalkRelief ? '走久了反而会放松' : '活动后会有变化'}${hasSitNoRelief ? '，坐下后没有明显缓解' : ''}，这种随活动方式和注意力状态波动的特点，是区分功能性调节问题与固定结构卡压的重要线索，但不能单凭这一点排除神经受压`,
      )
    }
    patterns.push(`紧绷与活动规律：${parts.join('；')}。`)
  }
  if (hasExertionNumb || hasVisibleTwitch) {
    const parts: string[] = []
    if (hasExertionNumb) {
      parts.push(
        '“使劲时麻木、不用劲不麻”提示麻木和肌肉收缩或姿势性压迫关系更近，请记录具体是哪个部位麻、做什么动作出现、多久消退',
      )
    }
    if (hasVisibleTwitch) {
      parts.push(
        '肉眼能看到跳动或抽筋是客观线索，建议用手机拍下发生时的部位、持续时间和当时动作，复诊时直接给医生看',
      )
    }
    patterns.push(`容易捕捉的线索：${parts.join('；')}。`)
  }
  if (hasNormalTests || hasMedication) {
    const parts: string[] = []
    if (hasNormalTests) {
      parts.push(
        '既往检查一直没查出明确异常说明严重结构损伤的可能性相对低，但不等于症状不存在，也不能替代针对当前症状的神经查体和间隔数年的复查评估',
      )
    }
    if (hasMedication) {
      parts.push(
        `你提到正在使用${medLabel}${medDuration ? `（${medDuration}）` : ''}且服药后改善仍有限，建议记录开始服药的缘由、剂量和症状变化，复诊时与开药医生一起复核诊断和用药方案，不要自行停药、减量或换药`,
      )
    }
    patterns.push(`检查与用药：${parts.join('；')}。`)
  }
  if (hasNoWeakness) {
    patterns.push(
      '肌力线索：你提到脚趾仍有力量，这降低了“明显运动神经受损”的紧迫感；不过肌力需要医生现场做对抗测试、看腱反射和感觉分布，线上描述不能替代查体。',
    )
  }
  if (brief && patterns.length < 5) {
    patterns.push(
      `你点选的结构：${brief.zhName}（${brief.systemZh}）——${brief.summary}${brief.commonIssues.length ? `常见相关不适包括${brief.commonIssues.slice(0, 3).join('、')}。` : ''}这只能作为科普参考，具体定位仍需面诊。`,
    )
  }
  if (patterns.length < 3) {
    patterns.push(
      '目前描述里最有价值的线索是症状的持续时间、出现规律、诱因和缓解方式；把这些信息按天记录下来，比只描述“哪里不舒服”更能帮助医生判断。',
      '线上文字无法替代触诊、神经查体和必要的检查，建议把记录整理后到正规医院做一次系统评估。',
    )
  }

  const directions: HealthReportDeepItem[] = [
    {
      title: '肌筋膜张力与姿势代偿',
      detail: `依据是侧线样发紧、哪侧紧哪侧踩不实、活动后波动以及用力时麻木等线索。长期左右不对称的用力方式可能让肌肉和筋膜一直处在高张力状态；需要医生通过触诊、关节活动度、步态和单腿站立等检查判断，并排除局部筋膜炎或髋腰问题。${brief ? `你点选的${brief.zhName}可作为和医生沟通的起点之一，但它不等于病灶定位。` : ''}`,
    },
    {
      title: '功能性神经肌肉调节 / 感觉运动整合',
      detail:
        '多年反复、左右交替、检查基本正常、症状随活动和注意力变化，这些都需要评估神经肌肉控制、本体感觉和紧张-放松调节。它不是“想出来的病”，也不是简单一句“躯体化”就能解释完；建议由神经内科或康复医学科做功能评估。',
    },
    {
      title: '周围神经或腰骶神经根局部卡压待排查',
      detail:
        '麻木和脚底踩不实需要排除神经通路问题，但脚趾有力、坐下不缓解并不能完全排除。关键要核对麻木的具体分布、是否向腿上放射、既往是否做过肌电图/神经传导和腰骶影像，以及检查距今多久。',
    },
    {
      title: '药物、睡眠与情绪因素的叠加影响',
      detail: hasMedication
        ? `你提到正在使用${medLabel}${medDuration ? `（${medDuration}）` : ''}，但感觉改善有限，建议与开药医生复核最初诊断、剂量、疗程和可能的副作用；同时记录睡眠、压力和情绪变化是否会让发紧和跳动加重。任何停药或换药都必须由医生决定。`
        : '如果正在使用影响神经系统的药物，或存在长期失眠、焦虑和压力，建议和医生一起复核它们与发紧、麻木的关系；不要自行停药或调整剂量。',
    },
  ]

  const redFlags = [
    '新出现或加重的肢体无力：脚抬不起来、垂足、拿东西不稳、走路容易绊倒',
    '大小便控制异常、会阴部（鞍区）麻木，或弯腰后症状突然加重',
    '麻木范围快速扩大、持续不恢复，或出现明显烧灼样、电击样疼痛',
    '夜间被痛醒、发热、体重明显下降，或症状在数周内进行性加重',
    '突然无法站立行走，或伴胸痛、呼吸困难、意识异常等急症表现',
  ]
  if (input.alerts?.length) {
    redFlags.unshift(
      `近期记录已有超出参考范围的指标：${input.alerts.slice(0, 2).join('；')}，建议复诊时主动告知医生并复查`,
    )
  }

  const infoGaps: string[] = []
  if (!duration && !hasYears) infoGaps.push('症状大概持续了多久？是每天都在，还是一阵一阵发作？')
  if (!/腰|背|腿|脚|手|臀|髋|肩|颈/.test(text)) {
    infoGaps.push(
      '发紧具体分布在哪些部位（腰背、髋外侧、大腿外侧还是小腿）？左右是同时还是先后交替？',
    )
  }
  infoGaps.push('每次发紧或抽筋持续多久、一天几次？和睡姿、久坐、走路、受凉、情绪压力有什么关系？')
  if (!/麻/.test(text))
    infoGaps.push('有没有麻木、针刺感或烧灼感？如果有，具体范围和持续时间是怎样的？')
  else infoGaps.push('麻木具体在哪些部位、持续多久？只在用力时出现，还是休息时也会有？')
  infoGaps.push(
    '具体做过哪些检查（肌电图、神经传导、腰骶 MRI、甲状腺功能、维生素 B12、血糖等）？结果和检查时间是什么？',
  )
  if (hasMedication)
    infoGaps.push(`${medLabel}的剂量、服用多久、最初因什么诊断开始吃？服药前后症状有没有变化？`)
  else infoGaps.push('目前是否在服用任何药物或保健品？近期睡眠、情绪和压力情况如何？')

  const actionPlan: HealthReportDeepItem[] = [
    {
      title: '本周：做一份 7 天症状日记',
      detail:
        '每天固定记录 3 次（早、中、晚）：哪一侧发紧、具体部位、强度 0-10 分、持续多久；当天走了多少路、坐了多久、有没有做用力蹬腿或拉伸；抽筋和麻木出现的时间、动作、范围和多久消退。用手机拍下肉眼可见的跳动，复诊时带给医生。',
    },
    {
      title: '接下来 2-4 周：规律轻活动，先避开明显诱因',
      detail:
        '每天平路慢走 10-20 分钟，以不引起麻木明显加重为准；每坐 30-40 分钟起身活动 2-3 分钟，换边站立和缓慢摆臂。暂时不要剧烈拉伸、大力蹬腿或长时间单侧负重，观察“走久反而放松”的规律是否稳定；睡眠尽量固定作息。',
    },
    {
      title: '预约神经内科或康复医学科做系统评估',
      detail:
        '带上这份报告、7 天日记和既往所有检查结果，请医生查肌力、肌张力、腱反射、感觉分布、步态、单腿站立和闭眼站立；如果既往没做过或距上次超过 1-2 年，和医生讨论是否需要复查肌电图/神经传导或腰骶影像。',
    },
    {
      title: hasMedication ? '用药只和开药医生讨论' : '如后续涉及用药，先问清目的与风险',
      detail: hasMedication
        ? `记录${medLabel}的服用时间、剂量和症状变化，复诊时询问当前诊断是否仍准确、剂量是否需要评估、是否与麻木或抽筋有关。不要自行停药、减量、加量或换药；如出现明显副作用及时联系医生。`
        : '不要自行购买处方药或保健品来处理这些症状；如果医生建议用药，先问清针对什么问题、预期多久见效、可能有哪些副作用以及何时复诊。',
    },
  ]

  const doctorQuestions = [
    '我的“左右交替发紧、哪侧紧哪侧踩不实、走久反而放松”更像哪类问题？需要做哪些查体来鉴别？',
    '我以前检查基本正常，但已经过去一段时间了，是否需要复查肌电图/神经传导、腰骶影像或血液指标？',
    '用力时才麻木、不用力不麻，可能提示什么？需要观察哪些变化？',
    hasMedication
      ? `我服${medLabel}${medDuration ? `（${medDuration}）` : ''}效果不明显，这个诊断和剂量是否需要重新评估？是否与我的麻木、抽筋有关？`
      : '目前我需要用药吗？有没有药物可能影响这些症状？',
    '平时哪些动作可以做、哪些应避免？是否需要康复训练或物理治疗？',
    '出现哪些变化时我需要尽快复诊或去急诊？',
  ]

  const focus = [
    hasAlternate ? '左右交替' : '',
    hasFootUnsteady ? '踩不实/脚底发空' : '',
    hasExertionNumb ? '用力时麻木' : '',
    hasVisibleTwitch ? '肉眼可见抽动' : '',
    hasNormalTests ? '既往检查未见明显异常' : '',
    hasYears || duration ? '持续多年' : '',
    hasMedication ? '长期服药' : '',
  ].filter(Boolean)
  const summaryParts = [
    `这份本地结构化分析基于你本次的描述${brief ? `和点选的${brief.zhName}` : ''}整理。`,
    focus.length ? `已纳入的关键线索：${focus.join('、')}。` : '',
    '整体更值得从肌筋膜张力与姿势代偿、功能性神经肌肉调节、局部神经卡压和药物/睡眠情绪因素几条线并行梳理，而不是只归到一个诊断上。',
    input.profileContext ? `结合你的健康档案，复诊时也需要一并说明长期用药和既往情况。` : '',
    '建议先完成 7 天症状日记并带齐既往检查，预约神经内科或康复医学科做一次系统查体；如果出现肢体无力、大小便异常或麻木快速加重，尽快就医。本报告为健康科普与就医沟通参考，不构成诊断。',
  ]
  return {
    summary: summaryParts.join(''),
    patternAnalysis: patterns.slice(0, 5),
    possibleDirections: directions,
    redFlags: redFlags.slice(0, 6),
    actionPlan,
    informationGaps: infoGaps.slice(0, 6),
    doctorQuestions: doctorQuestions.slice(0, 6),
  }
}

/**
 * 健康智能体不可达或超时时，用本地结构知识生成的兜底科普回答。
 * 服务端与 Web / RN 客户端共用同一份文案与结构知识，不冒充模型生成，也不扣积分。
 */
export function buildHealthFallbackReply(
  brief: StructureBrief | null,
  localSummary?: string,
): string {
  const lines: string[] = ['健康智能体当前较忙，没能及时连上 AI 服务，先给你一份结构知识参考：']
  if (brief) {
    lines.push(`${brief.zhName}（${brief.systemZh}）：${brief.summary}`)
    if (brief.commonIssues.length) {
      lines.push(`常见相关不适：${brief.commonIssues.slice(0, 3).join('；')}`)
    }
    if (brief.careTips.length) {
      lines.push(`日常保养：${brief.careTips.slice(0, 3).join('；')}`)
    }
  } else if (localSummary) {
    lines.push(localSummary)
  } else {
    lines.push(
      '你可以先点选 3D 人体上的器官、经络、筋膜或筋骨结构，我会结合结构知识和你的健康记录给出参考；症状持续或加重时请及时线下就医。',
    )
  }
  if (localSummary && brief) lines.push(localSummary)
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
