// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ANATOMY_LAYERS,
  ANATOMY_MODEL_FILES,
  FASCIA_LINES,
  FASCIA_STRUCTURES,
  HEALTH_METRICS,
  MERIDIANS,
  buildHealthFallbackReply,
  buildHealthChatSystemPrompt,
  buildLocalHealthDeepAnalysis,
  buildHealthReportContent,
  buildMetricsContext,
  buildStructureChatSystemPrompt,
  computeBmi,
  extractHealthReportAdvice,
  isAutoRecordableHealthMessage,
  parseHealthChatResponse,
  parseHealthReportContent,
  serializeHealthReportContent,
  isTransientHealthChatError,
  resolveStructureBrief,
  summarizeHealthRecords,
  type HealthRecord,
} from '../index'

const NOW = new Date('2026-12-20T12:00:00+08:00')

function rec(
  partial: Partial<HealthRecord> & Pick<HealthRecord, 'metric' | 'value'>,
): HealthRecord {
  return {
    id: 'r1',
    metric: partial.metric,
    value: partial.value,
    valueText: null,
    unit: '',
    measuredAt: NOW.toISOString(),
    source: 'manual',
    note: null,
    ...partial,
  }
}

describe('health shared metrics', () => {
  it('提供 13 项指标与 11 个解剖图层（含经络/筋膜叠加层）', () => {
    expect(HEALTH_METRICS).toHaveLength(13)
    expect(ANATOMY_LAYERS).toHaveLength(11)
    expect(ANATOMY_LAYERS.filter((l) => l.overlay).map((l) => l.id)).toEqual([
      'meridians',
      'fascia',
    ])
    expect(ANATOMY_MODEL_FILES).toHaveLength(11)
    expect(MERIDIANS.length).toBeGreaterThanOrEqual(14)
    expect(FASCIA_LINES).toHaveLength(12)
    expect(FASCIA_STRUCTURES.length).toBeGreaterThanOrEqual(150)
    expect(new Set(FASCIA_STRUCTURES.map((s) => s.category))).toEqual(
      new Set(['fascia', 'tendon', 'ligament', 'aponeurosis', 'retinaculum']),
    )
    expect(FASCIA_STRUCTURES.find((s) => s.id === 'acl-ligament')?.paths).toHaveLength(2)
    expect(FASCIA_STRUCTURES.find((s) => s.id === 'linea-alba')?.paths).toHaveLength(1)
  })

  it('汇总最新值、7 天均值并生成高风险提示', () => {
    const summary = summarizeHealthRecords(
      [
        rec({ metric: 'blood_glucose', value: 7.8, unit: 'mmol/L' }),
        rec({
          metric: 'blood_glucose',
          value: 5.2,
          unit: 'mmol/L',
          measuredAt: '2026-12-18T08:00:00+08:00',
        }),
        rec({ metric: 'weight', value: 70, unit: 'kg' }),
      ],
      NOW,
    )
    const glucose = summary.metrics.find((m) => m.metric === 'blood_glucose')
    expect(glucose?.latest?.value).toBe(7.8)
    expect(glucose?.avg7d).toBe(6.5)
    expect(glucose?.status).toBe('high')
    expect(summary.alerts.some((a) => a.metric === 'blood_glucose' && a.level === 'warn')).toBe(
      true,
    )
    expect(buildMetricsContext(summary)).toContain('血糖')
  })

  it('BMI 与文本型症状记录不参与数值判级', () => {
    expect(computeBmi(70, 175)).toBe(22.9)
    expect(computeBmi(null, 175)).toBeNull()
    const summary = summarizeHealthRecords(
      [rec({ metric: 'symptom', value: null, valueText: '头痛' })],
      NOW,
    )
    expect(summary.metrics.find((m) => m.metric === 'symptom')?.status).toBe('unknown')
  })

  it('健康对话自动记录过滤寒暄，并把多条症状最近记录带入上下文', () => {
    expect(isAutoRecordableHealthMessage('你好')).toBe(false)
    expect(isAutoRecordableHealthMessage('谢谢！')).toBe(false)
    expect(isAutoRecordableHealthMessage('左侧小腿外侧发紧伴肉跳')).toBe(true)
    const rows = [
      rec({
        metric: 'symptom',
        value: null,
        valueText: '左侧小腿外侧发紧伴肉跳',
        source: 'ai_chat',
      }),
      rec({
        metric: 'symptom',
        value: null,
        valueText: '走路后脚底发空',
        source: 'ai_chat',
        measuredAt: '2026-12-19T09:00:00+08:00',
      }),
    ]
    const summary = summarizeHealthRecords(rows, NOW)
    const context = buildMetricsContext(summary, { recentRecords: rows })
    expect(context).toContain('左侧小腿外侧发紧伴肉跳')
    expect(context).toContain('走路后脚底发空')
    expect(context).toContain('AI对话自动记录')
  })
})

describe('health report auto generation', () => {
  it('把本次问答、症状、指标与档案整理为结构化报告，并可序列化回读', () => {
    const rows = [
      rec({ metric: 'blood_glucose', value: 7.8, unit: 'mmol/L' }),
      rec({
        metric: 'symptom',
        value: null,
        valueText: '走路后脚底发空',
        source: 'ai_chat',
        measuredAt: '2026-12-19T09:00:00+08:00',
      }),
    ]
    const summary = summarizeHealthRecords(rows, NOW)
    const content = buildHealthReportContent({
      question: '最近左侧发紧还伴着肉跳',
      answer: '建议先记录发作时间与诱因。\n注意避免长时间保持同一姿势，必要时及时就医复查。',
      model: 'test-model',
      structureName: '肝',
      profile: {
        heightCm: 175,
        birthYear: 1990,
        sex: 'male',
        bloodType: null,
        chronicConditions: '躯体化神经官能症',
        medications: '度洛西汀',
        allergies: null,
        familyHistory: null,
        updatedAt: NOW.toISOString(),
      },
      summary,
      records: rows,
      currentSymptom: { text: '最近左侧发紧还伴着肉跳', measuredAt: NOW.toISOString() },
    })
    expect(content.version).toBe(1)
    expect(content.kind).toBe('ai')
    expect(content.structureName).toBe('肝')
    expect(content.alerts.some((a) => a.includes('血糖'))).toBe(true)
    expect(content.symptoms[0]?.text).toBe('最近左侧发紧还伴着肉跳')
    expect(content.symptoms.some((s) => s.text === '走路后脚底发空')).toBe(true)
    expect(content.metrics.find((m) => m.metric === 'blood_glucose')?.status).toBe('high')
    expect(content.profileNotes.join('')).toContain('度洛西汀')
    expect(content.advice.join('')).toContain('记录发作时间')
    expect(content.advice.some((a) => a.includes('就医') || a.includes('复查'))).toBe(true)

    const parsed = parseHealthReportContent(serializeHealthReportContent(content))
    expect(parsed).toEqual(content)
    expect(parseHealthReportContent('not-json')).toBeNull()
    expect(parseHealthReportContent('{"version":999}')).toBeNull()
  })

  it('模型不可用时标记为本地健康摘要，并确保有可执行建议', () => {
    const content = buildHealthReportContent({
      question: '最近睡眠不好',
      answer: '健康智能体当前较忙，以下为本地结构知识。',
      model: 'health-knowledge',
      fallback: true,
      summary: summarizeHealthRecords([], NOW),
      records: [],
    })
    expect(content.kind).toBe('local')
    expect(content.advice.length).toBeGreaterThan(0)
    expect(content.advice.some((a) => a.includes('及时') || a.includes('就医'))).toBe(true)
    expect(extractHealthReportAdvice('这是一段普通闲聊内容。')).toEqual([])
  })

  it('解析模型返回的深度报告 JSON，并兼容带思考过程与代码围栏的输出', () => {
    const raw = [
      '思考过程：先结合左右交替、抽筋和检查正常来分析。',
      '```json',
      JSON.stringify({
        answer: '你描述的情况需要从筋膜链、姿势控制和用药反应三条线一起看。',
        deepReport: {
          summary: '综合来看，左侧发紧与踩不实同时出现，值得先记录规律再复诊。',
          patternAnalysis: ['左右交替发紧，持续数年，走路后反而放松。'],
          possibleDirections: [
            { title: '筋膜链张力失衡', detail: '左右交替、走动后缓解，支持肌肉筋膜张力参与。' },
          ],
          redFlags: ['突然出现单侧无力、说话含糊或大小便异常时立即就医。'],
          actionPlan: [
            { title: '立即开始', detail: '每天记录发紧侧别、持续时间和诱因。' },
            { title: '2-4周观察', detail: '固定作息并观察用药后症状变化。' },
          ],
          informationGaps: ['检查项目清单尚未提供，无法判断是否已排除神经传导问题。'],
          doctorQuestions: ['是否需要做肌电图和下肢神经传导检查？'],
        },
      }),
      '```',
    ].join('\n')
    const parsed = parseHealthChatResponse(raw)
    expect(parsed?.answer).toContain('三条线')
    expect(parsed?.deep?.summary).toContain('左侧发紧')
    expect(parsed?.deep?.possibleDirections[0]?.title).toBe('筋膜链张力失衡')
    expect(parsed?.deep?.actionPlan).toHaveLength(2)
    expect(parsed?.deep?.doctorQuestions[0]).toContain('肌电图')
    expect(parseHealthChatResponse('只是普通文本回答')?.deep).toBeNull()
    expect(parseHealthChatResponse('   ')).toBeNull()
  })

  it('宽容修复模型漏开引号、加粗标记等 JSON 小毛病，七分区仍完整归一化', () => {
    const raw =
      '{"answer":"先记录症状规律，再带着记录复诊。","deepReport":{"summary":"综合评估：先排查肌筋膜与神经因素。","patternAnalysis":["久坐后起身加重，活动后略缓解。"],"possibleDirections":[{"title":"腰背肌筋膜炎","detail":需考虑。久坐导致软组织僵硬，改变姿势可能缓解。"}],"redFlags":["出现**鞍区麻木**或大小便异常时立即就医。"],"actionPlan":[{"title":"立即开始","detail":"每小时起身活动 5 分钟。"}],"informationGaps":["是否有腿部麻木？"],"doctorQuestions":["是否需要做直腿抬高试验？"]}}'
    const parsed = parseHealthChatResponse(raw)
    expect(parsed?.answer).toBe('先记录症状规律，再带着记录复诊。')
    expect(parsed?.deep?.possibleDirections[0]?.detail).toContain('需考虑。久坐导致')
    expect(parsed?.deep?.redFlags[0]).toBe('出现鞍区麻木或大小便异常时立即就医。')
    expect(parsed?.deep?.actionPlan[0]?.title).toBe('立即开始')
    expect(parsed?.deep?.doctorQuestions[0]).toContain('直腿抬高')
  })

  it('宽容修复模型漏写对象闭合花括号（生产 23:22 实测：actionPlan 最后一项缺少 }）', () => {
    const raw =
      '{"answer":"夜间醒来伴心悸，先排查心律失常和甲功。","deepReport":{"summary":"综合评估：需优先排除心律失常或甲亢。","patternAnalysis":["凌晨三点觉醒伴心跳快。"],"possibleDirections":[{"title":"心律失常","detail":"建议动态心电图排查。"}],"redFlags":["胸痛或晕厥立即就医。"],"actionPlan":[{"title":"立即排查","detail":"挂心内科做动态心电图。"},{"title":"生活记录","detail":"记录咖啡因摄入。"},{"title":"复查沟通","detail":"两周后复诊评估。"],"informationGaps":["是否有高血压病史？"],"doctorQuestions":["需要做动态心电图吗？"]}}'
    const parsed = parseHealthChatResponse(raw)
    expect(parsed?.answer).toContain('夜间醒来')
    expect(parsed?.deep?.summary).toContain('心律失常')
    expect(parsed?.deep?.actionPlan).toHaveLength(3)
    expect(parsed?.deep?.actionPlan[2]?.title).toBe('复查沟通')
    expect(parsed?.deep?.informationGaps[0]).toContain('高血压')
    expect(parsed?.deep?.doctorQuestions[0]).toContain('动态心电图')
  })

  it('深度报告进入健康报告契约：行动建议取自深度方案并可序列化回读', () => {
    const deep = {
      summary: '综合评估内容',
      patternAnalysis: ['模式一'],
      possibleDirections: [{ title: '方向一', detail: '依据说明' }],
      redFlags: ['急症信号'],
      actionPlan: [
        { title: '立即开始', detail: '记录发作时间' },
        { title: '2-4周', detail: '观察用药与症状关系' },
        { title: '复诊准备', detail: '带上检查结果及时就医复查' },
      ],
      informationGaps: ['缺少检查清单'],
      doctorQuestions: ['需要做哪些检查？'],
    }
    const content = buildHealthReportContent({
      question: '左侧发紧',
      answer: '对话回答',
      model: 'test-model',
      summary: summarizeHealthRecords([], NOW),
      records: [],
      deep,
    })
    expect(content.deep?.summary).toBe('综合评估内容')
    expect(content.advice.join('')).toContain('立即开始：记录发作时间')
    expect(content.advice.join('')).toContain('复诊准备')
    const roundtrip = parseHealthReportContent(serializeHealthReportContent(content))
    expect(roundtrip?.deep).toEqual(deep)
    expect(roundtrip?.advice).toEqual(content.advice)
  })

  it('深度报告提示词明确要求 JSON 结构与可执行建议', () => {
    const prompt = buildHealthChatSystemPrompt(null, '体重：70kg')
    expect(prompt).toContain('deepReport')
    expect(prompt).toContain('patternAnalysis')
    expect(prompt).toContain('actionPlan')
    expect(prompt).toContain('doctorQuestions')
    expect(prompt).toContain('体重：70kg')
  })

  it('请求式提问不重复当作症状，兜底报告不把“当前较忙”列为行动建议', () => {
    const question = '请结合我最近左侧身体交替发紧、脚底发空和正在服药的情况，整理一份健康管理建议'
    const rows = [
      rec({
        metric: 'symptom',
        value: null,
        valueText: question,
        source: 'ai_chat',
      }),
      rec({
        metric: 'symptom',
        value: null,
        valueText: '走路后脚底发空',
        source: 'ai_chat',
        measuredAt: '2026-12-19T09:00:00+08:00',
      }),
    ]
    const content = buildHealthReportContent({
      question,
      answer:
        '健康智能体当前较忙，没能及时连上 AI 服务，先给你一份结构知识参考：\n你可以先点选 3D 人体上的器官、经络、筋膜或筋骨结构，我会结合结构知识和你的健康记录给出参考；\n症状持续或加重时请及时线下就医。',
      model: 'health-knowledge',
      fallback: true,
      summary: summarizeHealthRecords(rows, NOW),
      records: rows,
      currentSymptom: { text: question, measuredAt: NOW.toISOString() },
    })
    expect(content.symptoms.map((s) => s.text)).toEqual(['走路后脚底发空'])
    expect(content.advice.join('')).not.toContain('当前较忙')
    expect(content.advice.join('')).not.toContain('点选 3D 人体')
    expect(content.advice.some((a) => a.includes('就医'))).toBe(true)
  })
})

describe('health structure brief', () => {
  it('解析器官、经络、筋膜链并生成带结构上下文的提示词', () => {
    const liver = resolveStructureBrief({ kind: 'anatomy', id: 'liver' })
    expect(liver?.zhName).toBeTruthy()
    expect(liver?.summary.length).toBeGreaterThan(10)
    const meridian = resolveStructureBrief({ kind: 'meridian', id: MERIDIANS[0].id })
    expect(meridian?.kind).toBe('meridian')
    expect(meridian?.acupoints?.length).toBeGreaterThan(0)
    const fascia = resolveStructureBrief({ kind: 'fascia', id: FASCIA_LINES[0]!.id })
    expect(fascia?.passes?.length).toBeGreaterThan(0)
    const acl = resolveStructureBrief({ kind: 'fascia', id: 'acl-ligament' })
    expect(acl?.zhName).toBe('前交叉韧带')
    expect(acl?.systemZh).toBe('韧带')
    expect(acl?.commonIssues.length).toBeGreaterThan(0)
    expect(resolveStructureBrief({ kind: 'fascia', id: 'not-exist' })).toBeNull()
    expect(resolveStructureBrief({ kind: 'anatomy', id: 'not-exist' })).toBeNull()
    const prompt = buildStructureChatSystemPrompt(liver, '体重：70kg')
    expect(prompt).toContain(liver?.zhName ?? '')
    expect(prompt).toContain('体重：70kg')
    expect(prompt).toContain('IHUI 健康智能体')
    expect(prompt).toContain('线下就医')
  })

  it('上游不可用时生成结构知识兜底文案，并区分临时故障与鉴权/配额错误', () => {
    const liver = resolveStructureBrief({ kind: 'anatomy', id: 'liver' })
    const reply = buildHealthFallbackReply(liver)
    expect(reply).toContain('健康智能体当前较忙')
    expect(reply).toContain('肝')
    expect(reply).toContain('仅供健康科普参考')
    expect(buildHealthFallbackReply(null)).toContain('点选 3D 人体')
    expect(isTransientHealthChatError('api upstream timeout', 504)).toBe(true)
    expect(isTransientHealthChatError('Network request failed')).toBe(true)
    expect(isTransientHealthChatError('请先登录', 401)).toBe(false)
    expect(isTransientHealthChatError('积分不足', 402)).toBe(false)
  })

  it('本地深度报告会引用用户原话细节、生成可执行建议，且不虚构未提及的药名', () => {
    const fascia = resolveStructureBrief({ kind: 'fascia', id: FASCIA_LINES[0]!.id })
    const deep = buildLocalHealthDeepAnalysis({
      question:
        '几年了，左右交替发紧，肉眼能看到抽筋，脚底发空踩不实，走越久越放松，坐下不缓解，使劲蹬脚胳膊会紧张加剧并变麻，检查都做了没问题，一直吃度洛西汀3年。',
      brief: fascia,
      profileContext: '正在用药：度洛西汀',
    })
    expect(deep.summary).toContain('左右交替')
    expect(deep.summary).toContain('不构成诊断')
    expect(deep.summary).toContain(fascia?.zhName ?? '')
    expect(deep.patternAnalysis.length).toBeGreaterThanOrEqual(3)
    expect(deep.patternAnalysis.join('')).toContain('度洛西汀')
    expect(deep.possibleDirections.length).toBe(4)
    expect(deep.actionPlan.length).toBe(4)
    expect(deep.actionPlan.map((a) => a.title).join('')).toContain('7 天症状日记')
    expect(deep.redFlags.length).toBeGreaterThanOrEqual(4)
    expect(deep.informationGaps.length).toBeGreaterThanOrEqual(3)
    expect(deep.doctorQuestions.length).toBeGreaterThanOrEqual(4)

    const noDrug = buildLocalHealthDeepAnalysis({ question: '最近肩膀有点酸，持续三天。' })
    expect(noDrug.summary).not.toContain('度洛西汀')
    expect(noDrug.possibleDirections.map((d) => d.detail).join('')).not.toContain('度洛西汀')
    expect(noDrug.informationGaps.join('')).not.toContain('度洛西汀')
    // 通用兜底不能把某一个案例的“左右交替/踩不实/侧线/蹬腿”串给其他用户。
    const genericText = JSON.stringify(noDrug)
    for (const leaked of ['左右交替', '踩不实', '脚底发空', '侧线样', '蹬腿', '肌电图/神经传导']) {
      expect(genericText).not.toContain(leaked)
    }
    expect(noDrug.summary).toContain('肩')
    expect(noDrug.summary).toContain('病程：三天')
    expect(noDrug.patternAnalysis.join('')).toContain('已持续三天')
    expect(noDrug.patternAnalysis.join('')).not.toContain('持续持续')
    expect(noDrug.possibleDirections).toHaveLength(4)
    expect(noDrug.actionPlan.length).toBeGreaterThanOrEqual(3)
    expect(noDrug.informationGaps.length).toBeGreaterThanOrEqual(3)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
