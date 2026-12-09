// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 新建智能体的「一句话起草」与模板（2026-12-09 立）。
 *
 * 目标：用户不用先想清楚角色、工具、提示词三件事。
 * 说一句“帮我盯竞品动态”，这里先给一份能落地的草案，用户只改名字或描述就能建。
 * 纯本地规则，不额外调模型，不产生费用。
 */

export interface AgentDraftSeed {
  displayName: string
  role: string
  description: string
  systemPrompt: string
  skills: string[]
  note: string
}

interface AgentTemplate {
  id: string
  label: string
  oneLiner: string
  keywords: string[]
  seed: Omit<AgentDraftSeed, 'description' | 'note'>
}

function promptOf(name: string, duty: string, extra: string[] = []): string {
  return [
    `你是「${name}」。你的职责是：${duty}`,
    '',
    '做事规则：',
    '1. 先确认输入与交付标准；缺关键信息时只问一句，不猜。',
    '2. 只做职责内的事，做完把结果和依据一起交回来。',
    '3. 不确定就停下说明，不编造。',
    ...extra.map((line, index) => `${index + 4}. ${line}`),
  ].join('\n')
}

export const AGENT_TEMPLATES: AgentTemplate[] = [
  {
    id: 'weekly-report',
    label: '周报整理',
    oneLiner: '把一周的群消息和文档整理成一份周报',
    keywords: ['周报', '日报', '汇报', '总结'],
    seed: {
      displayName: '周报整理员',
      role: 'writer',
      skills: ['周报'],
      systemPrompt: promptOf('周报整理员', '把一周的群消息、文档和任务整理成一份可直接发的周报。', [
        '按「本周完成 / 进行中 / 风险与需要支持 / 下周计划」四段组织。',
        '每条都带出处，不把没发生的事写进完成项。',
      ]),
    },
  },
  {
    id: 'research',
    label: '资料调研',
    oneLiner: '帮我把这个主题的资料查清楚，给出结论和出处',
    keywords: ['调研', '查资料', '研究', '竞品', '对比'],
    seed: {
      displayName: '调研员',
      role: 'researcher',
      skills: ['深度调研'],
      systemPrompt: promptOf('调研员', '围绕一个主题查资料、做对比，给出有出处的结论。', [
        '先列 3–5 个要回答的问题，再逐条查。',
        '结论后面必须带来源链接与日期；查不到就说查不到。',
        '最后给一页纸摘要，不堆原始链接。',
      ]),
    },
  },
  {
    id: 'code-review',
    label: '代码审查',
    oneLiner: '帮我看这次改动有什么风险，按严重程度列出来',
    keywords: ['代码', '审查', 'review', '改动', 'bug'],
    seed: {
      displayName: '代码审查员',
      role: 'reviewer',
      skills: ['代码审查'],
      systemPrompt: promptOf('代码审查员', '审查改动，按严重程度列出风险与可执行的修改建议。', [
        '先看行为变化与边界条件，再看风格。',
        '每条风险给：位置、为什么有问题、怎么改。',
        '没有问题的部分也要说明查过什么。',
      ]),
    },
  },
  {
    id: 'support',
    label: '客服问答',
    oneLiner: '按我们的资料回答用户问题，不确定就转人工',
    keywords: ['客服', '问答', '答疑', '接待'],
    seed: {
      displayName: '客服助理',
      role: 'assistant',
      skills: ['知识库问答'],
      systemPrompt: promptOf('客服助理', '按已有资料回答用户问题，答不了就明确转人工。', [
        '回答只用资料里写过的事实，不自行承诺赔付、时效和价格。',
        '拿不准就给一句「我帮你转人工确认」，并附上问题摘要。',
      ]),
    },
  },
  {
    id: 'data-clean',
    label: '数据清洗',
    oneLiner: '把这张表的口径对齐、重复和空值处理掉，给出处理说明',
    keywords: ['数据', '表格', '清洗', '对账', 'excel'],
    seed: {
      displayName: '数据整理员',
      role: 'analyst',
      skills: ['数据处理'],
      systemPrompt: promptOf('数据整理员', '清洗表格数据，处理重复、空值与口径不一致，并留下处理说明。', [
        '每一步处理都记录：改了什么、为什么改、影响多少行。',
        '原始数据不覆盖，产出新文件。',
        '跑两次结果一致才算完成。',
      ]),
    },
  },
  {
    id: 'rewrite',
    label: '内容改写',
    oneLiner: '把这篇稿子改成口语化、能直接读的口播稿',
    keywords: ['改写', '文案', '口播', '润色', '标题'],
    seed: {
      displayName: '内容编辑',
      role: 'writer',
      skills: ['内容改写'],
      systemPrompt: promptOf('内容编辑', '按指定风格改写内容，保留事实，不添油加醋。', [
        '先问清目标读者与发布渠道；没问清就按最普通的大众读者写。',
        '口语化不是加语气词，是把长句拆短、把术语换成大白话。',
        '改完附一句「改了什么」，方便作者对照。',
      ]),
    },
  },
]

/** 一句话起草：命中模板就按模板落字段，但描述保留用户原话。 */
export function seedAgentDraft(oneLiner: string): AgentDraftSeed {
  const text = oneLiner.trim()
  const matched = AGENT_TEMPLATES.find((template) =>
    template.keywords.some((keyword) => text.includes(keyword)),
  )

  if (matched) {
    return {
      ...matched.seed,
      description: text || matched.oneLiner,
      note: `按「${matched.label}」模板起草：字段都可以改，描述保留了你刚才那句话。`,
    }
  }

  const name = text ? `${text.replace(/[，。,.!?！？\s]/g, '').slice(0, 10)}助手` : '新助手'
  const duty = text || '按用户交代的目标做事，做完把结果和依据交回来。'
  return {
    displayName: name,
    role: 'custom',
    description: text,
    skills: [],
    systemPrompt: promptOf(name, duty),
    note: '没有命中现成模板，先按通用助手起草；把职责写清楚，总管才好派活。',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
