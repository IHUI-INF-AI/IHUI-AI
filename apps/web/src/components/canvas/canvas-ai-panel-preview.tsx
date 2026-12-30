// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import {
  aiPanelPreviewKindOf,
  type CanvasAiPanelPreviewKind as PreviewKind,
} from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'

type CheckState = 'done' | 'active' | 'idle'

const TITLE_CLASS = 'min-w-0 truncate text-size-badge font-medium leading-tight text-muted-foreground/95'
const META_CLASS = 'min-w-0 truncate text-size-badge leading-tight text-muted-foreground/95'
const BODY_CLASS = 'truncate text-size-badge leading-tight text-muted-foreground/95'

function PreviewShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col gap-1.5 overflow-hidden rounded-lg bg-card p-2 text-muted-foreground/95',
        className,
      )}
    >
      {children}
    </div>
  )
}

function PreviewHeader({
  title,
  meta,
  badge,
}: {
  title: string
  meta?: string
  badge?: string
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span className={TITLE_CLASS}>{title}</span>
      {meta ? <span className={META_CLASS}>{meta}</span> : null}
      {badge ? (
        <span className="ml-auto max-w-[48%] shrink-0 truncate rounded-xs border border-line-divider bg-muted-soft px-1.5 py-0.5 text-size-badge leading-none text-muted-foreground/95">
          {badge}
        </span>
      ) : null}
    </div>
  )
}

function Tag({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-1 py-0.5 text-size-badge leading-none',
        strong
          ? 'border-muted-foreground/25 bg-muted-soft text-muted-foreground/95'
          : 'border-line-divider bg-card text-muted-foreground/95',
      )}
    >
      {children}
    </span>
  )
}

function CheckSquare({ state = 'idle' }: { state?: CheckState }) {
  return (
    <span
      className={cn(
        'inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-xs border text-size-badge leading-none',
        state === 'done'
          ? 'border-muted-foreground/35 bg-muted-soft text-muted-foreground/95'
          : state === 'active'
            ? 'border-muted-foreground/30 bg-card text-muted-foreground/95'
            : 'border-line-divider bg-card',
      )}
    >
      {state === 'done' ? (
        <Check className="h-2 w-2" strokeWidth={2.5} aria-hidden="true" />
      ) : state === 'active' ? (
        <span className="h-1 w-1 rounded-full bg-current" />
      ) : null}
    </span>
  )
}

function ProgressLine({ value }: { value: number }) {
  return (
    <span className="block h-1 overflow-hidden rounded-xs bg-muted-foreground/15">
      <span
        className="block h-full rounded-xs bg-muted-foreground/40"
        style={{ width: `${value}%` }}
      />
    </span>
  )
}

const CHAT_MESSAGES = [
  { side: 'right', text: '把这个方案整理成周报' },
  { side: 'left', text: '已整理为 3 段，并列出下一步待办。' },
  { side: 'right', text: '重点保留数据结论' },
  { side: 'left', text: '收到，正在补充图表与结论。' },
] as const

function ChatPreview() {
  return (
    <PreviewShell>
      <div className="flex min-h-0 flex-1 flex-col justify-between gap-1">
        {CHAT_MESSAGES.map((message, index) =>
          message.side === 'left' ? (
            <div key={index} className="flex min-w-0 items-start gap-1.5">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-line-divider bg-muted-soft text-size-badge font-medium leading-none text-muted-foreground/95">
                AI
              </span>
              <p className="line-clamp-2 min-w-0 flex-1 rounded-md border border-line-divider bg-card px-1.5 py-1 text-size-badge leading-tight text-muted-foreground/95">
                {message.text}
              </p>
            </div>
          ) : (
            <p
              key={index}
              className="ml-auto line-clamp-2 max-w-[82%] rounded-md border border-line-divider bg-muted-soft/60 px-2 py-1 text-size-badge leading-tight text-muted-foreground/95"
            >
              {message.text}
            </p>
          ),
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-line-divider bg-card px-2 py-1.5">
        <span className="truncate text-size-badge leading-none text-muted-foreground/95">
          继续补充要求…
        </span>
        <span className="ml-auto inline-flex h-4 shrink-0 items-center rounded-xs bg-muted-soft px-1.5 text-size-badge leading-none text-muted-foreground/95">
          发送
        </span>
      </div>
    </PreviewShell>
  )
}

const GOAL_STEPS: readonly { label: string; state: CheckState; status: string }[] = [
  { label: '梳理现状', state: 'done', status: '已完成' },
  { label: '方案评审', state: 'active', status: '进行中' },
  { label: '上线验收', state: 'idle', status: '待开始' },
]

function GoalPreview() {
  return (
    <PreviewShell>
      <div className="flex shrink-0 items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className={TITLE_CLASS}>完成移动端改版</div>
          <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
            截止 1 月 15 日 · 3 个步骤
          </div>
        </div>
        <Tag strong>68%</Tag>
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-2.5">
        <div className="relative h-[86px] w-[86px] shrink-0">
          <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle
              cx="40"
              cy="40"
              r="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              className="text-muted-foreground/15"
            />
            <circle
              cx="40"
              cy="40"
              r="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeDasharray="128 60"
              className="text-muted-foreground/55"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-size-caption font-medium leading-none text-muted-foreground/95">
            68%
          </span>
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-center gap-1.5">
          {GOAL_STEPS.map((step) => (
            <div key={step.label} className="flex items-center gap-1.5">
              <CheckSquare state={step.state} />
              <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{step.label}</span>
              <span className="shrink-0 text-size-badge leading-none text-muted-foreground/95">
                {step.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </PreviewShell>
  )
}

type StepRow = { title: string; status: string; state: CheckState }
type StepsContent = { title: string; badge: string; items: readonly StepRow[]; footer: string }

const STEPS_CONTENT: Record<string, StepsContent> = {
  plan: {
    title: '本周执行计划',
    badge: '3 步',
    items: [
      { title: '确认需求范围', status: '已确认', state: 'done' },
      { title: '拆分开发任务', status: '待确认', state: 'active' },
      { title: '安排联调验收', status: '待确认', state: 'idle' },
    ],
    footer: '2 项待确认 · 1 项已确认',
  },
  tasks: {
    title: '本周任务',
    badge: '4 项',
    items: [
      { title: '整理会议纪要', status: '已完成', state: 'done' },
      { title: '更新客户清单', status: '进行中', state: 'active' },
      { title: '提交周报', status: '待开始', state: 'idle' },
      { title: '归档项目资料', status: '待开始', state: 'idle' },
    ],
    footer: '1 项已完成 · 1 项进行中',
  },
  unified: {
    title: '统一任务中心',
    badge: '全部 8',
    items: [
      { title: '发送报价单', status: '待办', state: 'idle' },
      { title: '跟进合同审批', status: '进行中', state: 'active' },
      { title: '归档验收资料', status: '已完成', state: 'done' },
    ],
    footer: '进行中 2 · 已完成 3',
  },
}

function StepsPreview({ tab }: { tab: string }) {
  const content = STEPS_CONTENT[tab] ?? STEPS_CONTENT.tasks!
  return (
    <PreviewShell>
      <PreviewHeader title={content.title} badge={content.badge} />
      <div className="flex min-h-0 flex-1 flex-col justify-center rounded-md border border-line-divider bg-card">
        {content.items.map((item, index) => (
          <div
            key={item.title}
            className={cn(
              'flex min-h-0 flex-1 items-center gap-1.5 px-1.5',
              index < content.items.length - 1 && 'border-b border-line-divider/70',
            )}
          >
            <CheckSquare state={item.state} />
            <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{item.title}</span>
            <Tag strong={item.state !== 'idle'}>{item.status}</Tag>
          </div>
        ))}
      </div>
      <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
        {content.footer}
      </div>
    </PreviewShell>
  )
}

const PROGRESS_ROWS = [
  { label: '读取数据', value: 100, status: '完成' },
  { label: '清洗去重', value: 100, status: '完成' },
  { label: '生成图表', value: 60, status: '进行中' },
  { label: '输出报告', value: 0, status: '等待' },
] as const

function ProgressPreview() {
  return (
    <PreviewShell>
      <PreviewHeader title="多步骤执行进度" badge="68%" />
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
        {PROGRESS_ROWS.map((row) => (
          <div key={row.label} className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{row.label}</span>
              <span className="shrink-0 text-size-badge leading-none text-muted-foreground/95">
                {row.value > 0 ? `${row.status} ${row.value}%` : row.status}
              </span>
            </div>
            <ProgressLine value={row.value} />
          </div>
        ))}
      </div>
      <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
        当前：生成图表 · 预计剩余 2 分钟
      </div>
    </PreviewShell>
  )
}

const MEMORY_ITEMS = [
  { tag: '偏好', text: '中文回复，先给结论' },
  { tag: '事实', text: '项目每周三发布新版本' },
  { tag: '经验', text: '改动前先跑全部门禁' },
] as const

const SPEC_ITEMS = [
  { no: '01', title: '登录与权限', desc: '手机号与邮箱两种方式' },
  { no: '02', title: '接口与校验', desc: '字段长度、频率与错误码' },
  { no: '03', title: '验收标准', desc: '5 条主流程全部通过' },
] as const

const WIKI_ITEMS = ['合并前跑全部门禁', '双远端逐 sha 同步推送', '保留真实页面验收截图'] as const

const HOOK_ROWS = [
  { name: '提交前校验', desc: '运行静态检查与单元测试', enabled: true },
  { name: '会话开始', desc: '注入工作区与上下文', enabled: true },
  { name: '任务完成', desc: '生成摘要并发送通知', enabled: false },
] as const

const INTEGRATION_ROWS = [
  { name: 'GitHub', state: '已授权', linked: true },
  { name: '飞书', state: '已授权', linked: true },
  { name: '微信', state: '已授权', linked: true },
  { name: '钉钉', state: '待授权', linked: false },
  { name: '邮箱', state: '已授权', linked: true },
  { name: '日历', state: '待授权', linked: false },
] as const

const WORKSPACE_ROWS = [
  { name: 'src', meta: '12 个文件' },
  { name: 'docs', meta: '6 个文件' },
  { name: 'package.json', meta: '1 个文件' },
] as const

function DocsPreview({ tab }: { tab: string }) {
  if (tab === 'memory') {
    return (
      <PreviewShell>
        <PreviewHeader title="长期记忆" badge="12 条" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 rounded-md border border-line-divider bg-card p-1.5">
          {MEMORY_ITEMS.map((item) => (
            <div key={item.tag} className="flex min-w-0 items-center gap-1.5">
              <Tag strong>{item.tag}</Tag>
              <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{item.text}</span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          最近更新：今天 10:12
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'spec') {
    return (
      <PreviewShell>
        <PreviewHeader title="需求规格" badge="v1.2" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
          {SPEC_ITEMS.map((item) => (
            <div
              key={item.no}
              className="flex min-h-0 flex-1 items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5 py-1"
            >
              <span className="inline-flex h-4 w-5 shrink-0 items-center justify-center rounded-xs border border-line-divider bg-muted-soft text-size-badge leading-none text-muted-foreground/95">
                {item.no}
              </span>
              <div className="min-w-0 flex-1">
                <div className={TITLE_CLASS}>{item.title}</div>
                <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          状态：待确认 · 2 条修订意见
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'wiki') {
    return (
      <PreviewShell>
        <PreviewHeader title="项目知识库" badge="24 篇" />
        <div className="truncate text-size-badge leading-none text-muted-foreground/95">
          仓库 / 文档 / 发布流程
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 rounded-md border border-line-divider bg-card p-1.5">
          <div className={TITLE_CLASS}>发布流程</div>
          {WIKI_ITEMS.map((item) => (
            <div key={item} className="flex min-w-0 items-center gap-1.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-xs bg-muted-foreground/45" />
              <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{item}</span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          最近更新：发布流程 · 今天 09:40
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'hooks') {
    return (
      <PreviewShell>
        <PreviewHeader title="生命周期钩子" badge="3 条" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
          {HOOK_ROWS.map((row) => (
            <div
              key={row.name}
              className="flex min-h-0 flex-1 items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5 py-1"
            >
              <CheckSquare state={row.enabled ? 'done' : 'idle'} />
              <div className="min-w-0 flex-1">
                <div className={TITLE_CLASS}>{row.name}</div>
                <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
                  {row.desc}
                </div>
              </div>
              <Tag strong={row.enabled}>{row.enabled ? '已启用' : '已暂停'}</Tag>
            </div>
          ))}
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'integrations') {
    return (
      <PreviewShell>
        <PreviewHeader title="连接器" badge="6 项" />
        <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-1.5">
          {INTEGRATION_ROWS.map((row) => (
            <div
              key={row.name}
              className={cn(
                'flex min-h-0 min-w-0 flex-col justify-between rounded-md border p-1.5',
                row.linked
                  ? 'border-line-divider bg-card'
                  : 'border-line-divider bg-muted-soft/35',
              )}
            >
              <span className="truncate text-size-badge font-medium leading-none text-muted-foreground/95">
                {row.name}
              </span>
              <span className="flex items-center gap-1 text-size-badge leading-none text-muted-foreground/95">
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-xs',
                    row.linked ? 'bg-muted-foreground/50' : 'bg-muted-foreground/25',
                  )}
                />
                {row.state}
              </span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          4 项已授权 · 2 项待授权
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'workspace') {
    return (
      <PreviewShell>
        <PreviewHeader title="工作区目录" badge="已绑定" />
        <div className="truncate rounded-md border border-line-divider bg-muted-soft/40 px-1.5 py-1 text-size-badge leading-tight text-muted-foreground/95">
          IHUI-AI / apps / web
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
          {WORKSPACE_ROWS.map((row) => (
            <div key={row.name} className="flex min-w-0 items-center gap-1.5">
              <CheckSquare state="done" />
              <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{row.name}</span>
              <span className="shrink-0 text-size-badge leading-none text-muted-foreground/95">
                {row.meta}
              </span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          已选 3 项 · 约 2.4 MB
        </div>
      </PreviewShell>
    )
  }
  return (
    <PreviewShell>
      <PreviewHeader title="内容预览" />
      <div className="flex min-h-0 flex-1 items-center justify-center text-size-badge text-muted-foreground/95">
        暂无内容
      </div>
    </PreviewShell>
  )
}

const GRAPH_NODES = [
  { id: 'pref', label: '用户偏好', x: 24, y: 14, w: 62, h: 22 },
  { id: 'plan', label: '项目计划', x: 109, y: 58, w: 62, h: 24 },
  { id: 'tech', label: '技术方案', x: 194, y: 14, w: 62, h: 22 },
  { id: 'team', label: '成员分工', x: 24, y: 112, w: 62, h: 22 },
  { id: 'release', label: '发布记录', x: 194, y: 112, w: 62, h: 22 },
] as const

const GRAPH_EDGES = [
  ['pref', 'plan'],
  ['tech', 'plan'],
  ['team', 'plan'],
  ['release', 'plan'],
  ['pref', 'tech'],
] as const

function GraphPreview() {
  const byId = new Map(GRAPH_NODES.map((node) => [node.id, node]))
  return (
    <PreviewShell>
      <PreviewHeader title="记忆关系" badge="12 实体" />
      <div className="min-h-0 flex-1 overflow-hidden">
        <svg viewBox="0 0 280 146" className="h-full w-full" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="1" className="text-muted-foreground/30">
            {GRAPH_EDGES.map(([fromId, toId]) => {
              const from = byId.get(fromId)
              const to = byId.get(toId)
              if (!from || !to) return null
              return (
                <line
                  key={`${fromId}-${toId}`}
                  x1={from.x + from.w / 2}
                  y1={from.y + from.h / 2}
                  x2={to.x + to.w / 2}
                  y2={to.y + to.h / 2}
                />
              )
            })}
          </g>
          {GRAPH_NODES.map((node) => (
            <g key={node.id}>
              <rect
                x={node.x}
                y={node.y}
                width={node.w}
                height={node.h}
                rx="6"
                fill="var(--color-card)"
                stroke="currentColor"
                strokeWidth="1"
                className="text-muted-foreground/30"
              />
              <text
                x={node.x + node.w / 2}
                y={node.y + node.h / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9"
                fontWeight="500"
                fill="currentColor"
                className="text-muted-foreground/95"
              >
                {node.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
        项目计划关联 4 个记忆实体
      </div>
    </PreviewShell>
  )
}

const AGENT_ROWS = [
  { name: '研究员', role: '检索资料', state: '运行中', active: true },
  { name: '撰写员', role: '生成初稿', state: '待命', active: false },
  { name: '审校员', role: '核对事实', state: '已完成', active: false },
] as const

const AGENT_PLATFORM_ROWS = [
  { name: '办公助手', desc: '文档 · 表格', online: true },
  { name: '数据分析', desc: '图表 · 洞察', online: true },
  { name: '文案创作', desc: '改写 · 摘要', online: false },
  { name: '代码审查', desc: '规范 · 测试', online: true },
] as const

const BACKGROUND_ROWS = [
  { name: '整理 12 份文档', state: '运行中', value: 65 },
  { name: '同步客户记录', state: '已完成', value: 100 },
  { name: '生成周报摘要', state: '等待中', value: 0 },
] as const

const SWARM_NODES = [
  { id: 'main', label: '主控', x: 109, y: 54, w: 62, h: 24 },
  { id: 'search', label: '检索', x: 14, y: 12, w: 48, h: 22 },
  { id: 'analyze', label: '分析', x: 218, y: 12, w: 48, h: 22 },
  { id: 'write', label: '写作', x: 14, y: 98, w: 48, h: 22 },
  { id: 'verify', label: '校验', x: 218, y: 98, w: 48, h: 22 },
] as const

const ORCHESTRATION_STEPS = [
  { no: '01', title: '接收需求', state: '完成' },
  { no: '02', title: '拆分步骤', state: '完成' },
  { no: '03', title: '并行执行', state: '进行中' },
  { no: '04', title: '汇总交付', state: '等待' },
] as const

const ROUTINE_ROWS = [
  { time: '每天 09:00', name: '生成日报', enabled: true },
  { time: '每周五 17:00', name: '汇总周报', enabled: true },
  { time: '每月 1 日', name: '备份数据', enabled: false },
] as const

function TeamPreview({ tab }: { tab: string }) {
  if (tab === 'agentPlatform') {
    return (
      <PreviewShell>
        <PreviewHeader title="智能体广场" badge="4 个" />
        <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-1.5">
          {AGENT_PLATFORM_ROWS.map((agent) => (
            <div
              key={agent.name}
              className={cn(
                'flex min-h-0 min-w-0 flex-col justify-between rounded-md border p-1.5',
                agent.online
                  ? 'border-line-divider bg-card'
                  : 'border-line-divider bg-muted-soft/35',
              )}
            >
              <div className={cn('min-w-0', TITLE_CLASS)}>{agent.name}</div>
              <div className="truncate text-size-badge leading-none text-muted-foreground/95">
                {agent.desc}
              </div>
              <div className="flex items-center gap-1 text-size-badge leading-none text-muted-foreground/95">
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-xs',
                    agent.online ? 'bg-muted-foreground/50' : 'bg-muted-foreground/25',
                  )}
                />
                {agent.online ? '在线' : '离线'}
              </div>
            </div>
          ))}
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'background') {
    return (
      <PreviewShell>
        <PreviewHeader title="后台任务" badge="2 个运行中" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
          {BACKGROUND_ROWS.map((row) => (
            <div key={row.name} className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{row.name}</span>
                <span className="shrink-0 text-size-badge leading-none text-muted-foreground/95">
                  {row.value > 0 ? `${row.state} ${row.value}%` : row.state}
                </span>
              </div>
              <ProgressLine value={row.value} />
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          完成后自动写入工作区
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'swarm') {
    const byId = new Map(SWARM_NODES.map((node) => [node.id, node]))
    const main = byId.get('main')
    return (
      <PreviewShell>
        <PreviewHeader title="集群协同" badge="4 个在线" />
        <div className="min-h-0 flex-1 overflow-hidden">
          <svg viewBox="0 0 280 132" className="h-full w-full" aria-hidden="true">
            {main ? (
              <g stroke="currentColor" strokeWidth="1" className="text-muted-foreground/30">
                {SWARM_NODES.filter((node) => node.id !== 'main').map((node) => (
                  <line
                    key={node.id}
                    x1={main.x + main.w / 2}
                    y1={main.y + main.h / 2}
                    x2={node.x + node.w / 2}
                    y2={node.y + node.h / 2}
                  />
                ))}
              </g>
            ) : null}
            {SWARM_NODES.map((node) => (
              <g key={node.id}>
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="6"
                  fill="var(--color-card)"
                  stroke="currentColor"
                  strokeWidth="1"
                  className={node.id === 'main' ? 'text-muted-foreground/45' : 'text-muted-foreground/30'}
                />
                <text
                  x={node.x + node.w / 2}
                  y={node.y + node.h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="9"
                  fontWeight="500"
                  fill="currentColor"
                  className="text-muted-foreground/95"
                >
                  {node.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          4 个成员在线 · 1 个任务运行中
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'orchestration') {
    return (
      <PreviewShell>
        <PreviewHeader title="流程编排" badge="运行中" />
        <div className="flex min-h-0 flex-1 items-center gap-1">
          {ORCHESTRATION_STEPS.map((step, index) => (
            <div key={step.no} className="flex min-w-0 flex-1 items-center gap-1">
              <div
                className={cn(
                  'flex h-[92px] min-w-0 flex-1 flex-col justify-between rounded-md border p-1.5',
                  step.state === '进行中'
                    ? 'border-muted-foreground/25 bg-muted-soft/60'
                    : 'border-line-divider bg-card',
                )}
              >
                <span className="text-size-badge leading-none text-muted-foreground/95">
                  {step.no}
                </span>
                <span className="truncate text-size-badge font-medium leading-tight text-muted-foreground/95">
                  {step.title}
                </span>
                <span className="truncate text-size-badge leading-none text-muted-foreground/95">
                  {step.state}
                </span>
              </div>
              {index < ORCHESTRATION_STEPS.length - 1 ? (
                <span className="shrink-0 text-size-caption leading-none text-muted-foreground/95">
                  ›
                </span>
              ) : null}
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          3 个流程 · 12 次运行 · 成功率 92%
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'routines') {
    return (
      <PreviewShell>
        <PreviewHeader title="定时例程" badge="3 条" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
          {ROUTINE_ROWS.map((row) => (
            <div
              key={row.name}
              className="flex min-h-0 flex-1 items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5 py-1"
            >
              <div className="min-w-0 flex-1">
                <div className={TITLE_CLASS}>{row.name}</div>
                <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
                  {row.time}
                </div>
              </div>
              <Tag strong={row.enabled}>{row.enabled ? '已启用' : '已暂停'}</Tag>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          下次触发：明天 09:00
        </div>
      </PreviewShell>
    )
  }
  return (
    <PreviewShell>
      <PreviewHeader title="协作代理" badge="3 个" />
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
        {AGENT_ROWS.map((agent) => (
          <div
            key={agent.name}
            className="flex min-h-0 flex-1 items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5 py-1"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider bg-muted-soft text-size-badge font-medium leading-none text-muted-foreground/95">
              {agent.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className={TITLE_CLASS}>{agent.name}</div>
              <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
                {agent.role}
              </div>
            </div>
            <Tag strong={agent.active || agent.state === '已完成'}>{agent.state}</Tag>
          </div>
        ))}
      </div>
    </PreviewShell>
  )
}

const TRACE_ROWS = [
  { time: '10:01', label: '读取需求', meta: '0.2s' },
  { time: '10:02', label: '调用搜索', meta: '0.9s' },
  { time: '10:04', label: '生成回答', meta: '0.5s' },
  { time: '10:05', label: '校验引用', meta: '0.2s' },
] as const

const RUNTIME_ROWS = [
  { label: '会话 ID', value: 'A8F2' },
  { label: '当前模型', value: '默认对话模型' },
  { label: '权限范围', value: '受限模式' },
  { label: '上下文用量', value: '24.6K / 64K' },
] as const

const INSPECTOR_ROWS = [
  { key: 'event', value: 'message.delta' },
  { key: 'tokens', value: '128' },
  { key: 'latency', value: '420 ms' },
  { key: 'finish', value: 'stop' },
] as const

function TimelinePreview({ tab }: { tab: string }) {
  if (tab === 'runtime') {
    return (
      <PreviewShell>
        <PreviewHeader title="运行时会话" badge="运行中" />
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5">
          {RUNTIME_ROWS.map((row) => (
            <div
              key={row.label}
              className="flex min-h-0 min-w-0 flex-col justify-center rounded-md border border-line-divider bg-card px-1.5 py-1"
            >
              <span className="truncate text-size-badge leading-none text-muted-foreground/95">
                {row.label}
              </span>
              <span className="mt-1 truncate text-size-badge font-medium leading-tight text-muted-foreground/95">
                {row.value}
              </span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          检查点 3 个 · 已恢复 0 次
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'inspector') {
    return (
      <PreviewShell>
        <PreviewHeader title="原始帧" badge="实时" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1 rounded-md border border-line-divider bg-card p-1.5">
          {INSPECTOR_ROWS.map((row) => (
            <div key={row.key} className="flex min-w-0 items-center gap-2">
              <span className="w-12 shrink-0 truncate font-mono text-size-badge leading-none text-muted-foreground/95">
                {row.key}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-size-badge leading-none text-muted-foreground/95">
                {row.value}
              </span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          帧 024 / 128 · 耗时 420 ms
        </div>
      </PreviewShell>
    )
  }
  return (
    <PreviewShell>
      <PreviewHeader title="执行轨迹" badge="4 步 · 1.8s" />
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 rounded-md border border-line-divider bg-card p-1.5">
        {TRACE_ROWS.map((row) => (
          <div key={row.time} className="flex min-w-0 items-center gap-2">
            <span className="w-7 shrink-0 text-size-badge leading-none text-muted-foreground/95">
              {row.time}
            </span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-xs border border-muted-foreground/40 bg-card" />
            <span className={cn('min-w-0 flex-1', BODY_CLASS)}>{row.label}</span>
            <span className="shrink-0 text-size-badge leading-none text-muted-foreground/95">
              {row.meta}
            </span>
          </div>
        ))}
      </div>
    </PreviewShell>
  )
}

const CHECKPOINT_ROWS = [
  { version: 'v4', time: '今天 10:20', change: '3 处改动', current: true },
  { version: 'v3', time: '今天 09:55', change: '2 处改动', current: false },
  { version: 'v2', time: '昨天 18:10', change: '1 处改动', current: false },
] as const

const WORLDS_ROWS = [
  { name: '稳妥推进', score: '72 分', note: '低风险', active: false },
  { name: '快速上线', score: '65 分', note: '周期短', active: false },
  { name: '均衡方案', score: '80 分', note: '推荐', active: true },
] as const

const BESTOF_ROWS = [
  { name: '方案一', score: '82 分', note: '结构清晰', best: false },
  { name: '方案二', score: '91 分', note: '推荐', best: true },
  { name: '方案三', score: '78 分', note: '偏保守', best: false },
  { name: '方案四', score: '85 分', note: '细节完整', best: false },
] as const

function StackPreview({ tab }: { tab: string }) {
  if (tab === 'atomicrollback') {
    return (
      <PreviewShell>
        <PreviewHeader title="整栈回滚" badge="可恢复" />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 rounded-md border border-line-divider bg-muted-soft/35 p-1.5">
          <div className="truncate text-size-badge font-medium leading-tight text-muted-foreground/95">
            影响范围：4 个节点 · 2 个文件
          </div>
          <div className="flex gap-1.5">
            <div className="min-w-0 flex-1 rounded-xs border border-line-divider bg-card px-1.5 py-1">
              <div className="truncate text-size-badge leading-none text-muted-foreground/95">
                代码变更
              </div>
              <div className="mt-1 truncate text-size-badge font-medium leading-none text-muted-foreground/95">
                2 个文件
              </div>
            </div>
            <div className="min-w-0 flex-1 rounded-xs border border-line-divider bg-card px-1.5 py-1">
              <div className="truncate text-size-badge leading-none text-muted-foreground/95">
                配置变更
              </div>
              <div className="mt-1 truncate text-size-badge font-medium leading-none text-muted-foreground/95">
                3 项
              </div>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="inline-flex flex-1 items-center justify-center rounded-md border border-line-divider bg-muted-soft px-2 py-1 text-size-badge font-medium leading-none text-muted-foreground/95">
            恢复到 v4 检查点
          </span>
          <span className="inline-flex shrink-0 items-center justify-center rounded-md border border-line-divider bg-card px-2 py-1 text-size-badge leading-none text-muted-foreground/95">
            对比
          </span>
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'worlds') {
    return (
      <PreviewShell>
        <PreviewHeader title="世界线对比" badge="3 条方案" />
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5">
          {WORLDS_ROWS.map((row) => (
            <div
              key={row.name}
              className={cn(
                'flex min-h-0 min-w-0 flex-col justify-between rounded-md border p-1.5',
                row.active
                  ? 'border-muted-foreground/25 bg-muted-soft/60'
                  : 'border-line-divider bg-card',
              )}
            >
              <span className="truncate text-size-badge font-medium leading-tight text-muted-foreground/95">
                {row.name}
              </span>
              <span className="truncate text-size-badge leading-none text-muted-foreground/95">
                {row.score}
              </span>
              <span className="truncate text-size-badge leading-none text-muted-foreground/95">
                {row.note}
              </span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          当前：均衡方案 · 已对比 3 条
        </div>
      </PreviewShell>
    )
  }
  if (tab === 'bestof') {
    return (
      <PreviewShell>
        <PreviewHeader title="候选结果" badge="4 个候选" />
        <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-1.5">
          {BESTOF_ROWS.map((row) => (
            <div
              key={row.name}
              className={cn(
                'flex min-h-0 min-w-0 flex-col justify-between rounded-md border p-1.5',
                row.best
                  ? 'border-muted-foreground/25 bg-muted-soft/60'
                  : 'border-line-divider bg-card',
              )}
            >
              <div className="flex min-w-0 items-center gap-1">
                <span className="truncate text-size-badge font-medium leading-none text-muted-foreground/95">
                  {row.name}
                </span>
                <span className="ml-auto shrink-0 text-size-badge leading-none text-muted-foreground/95">
                  {row.score}
                </span>
              </div>
              <span className="truncate text-size-badge leading-none text-muted-foreground/95">
                {row.note}
              </span>
            </div>
          ))}
        </div>
        <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
          已选方案二 · 完整度与准确率更优
        </div>
      </PreviewShell>
    )
  }
  return (
    <PreviewShell>
      <PreviewHeader title="会话检查点" badge="3 个版本" />
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
        {CHECKPOINT_ROWS.map((row) => (
          <div
            key={row.version}
            className="flex min-h-0 flex-1 items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5 py-1"
          >
            <span className="inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-xs border border-line-divider bg-muted-soft text-size-badge leading-none text-muted-foreground/95">
              {row.version}
            </span>
            <div className="min-w-0 flex-1">
              <div className={TITLE_CLASS}>{row.time}</div>
              <div className="mt-0.5 truncate text-size-badge leading-tight text-muted-foreground/95">
                {row.change}
              </div>
            </div>
            {row.current ? <Tag strong>当前</Tag> : null}
          </div>
        ))}
      </div>
      <div className="shrink-0 truncate text-size-badge leading-tight text-muted-foreground/95">
        可恢复到任意检查点
      </div>
    </PreviewShell>
  )
}

const BOARD_COLUMNS = [
  { title: '待办', items: ['补充测试用例', '更新接口文档', '确认发布窗口'] },
  { title: '进行中', items: ['修复画布预览', '整理验收截图', '补充回归测试'] },
  { title: '完成', items: ['提交代码', '发布上线', '整理发布记录'] },
] as const

function BoardPreview() {
  return (
    <PreviewShell>
      <PreviewHeader title="任务看板" badge="筛选：全部" />
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5">
        {BOARD_COLUMNS.map((column) => (
          <div
            key={column.title}
            className="flex min-h-0 min-w-0 flex-col gap-1 rounded-md border border-line-divider bg-muted-soft/25 p-1"
          >
            <div className="flex shrink-0 items-center gap-1">
              <span className="truncate text-size-badge font-medium leading-none text-muted-foreground/95">
                {column.title}
              </span>
              <span className="ml-auto shrink-0 text-size-badge leading-none text-muted-foreground/95">
                {column.items.length}
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-1">
              {column.items.map((item) => (
                <div
                  key={item}
                  className="flex min-h-0 items-center rounded-md border border-line-divider bg-card px-1 py-1"
                >
                  <span className="line-clamp-2 text-size-badge leading-tight text-muted-foreground/95">
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PreviewShell>
  )
}

const TOKEN_BARS = [
  { day: '一', value: 42 },
  { day: '二', value: 58 },
  { day: '三', value: 76 },
  { day: '四', value: 64 },
  { day: '五', value: 88 },
  { day: '六', value: 48 },
  { day: '日', value: 34 },
] as const

function BarsPreview() {
  return (
    <PreviewShell>
      <PreviewHeader title="本月用量" badge="12 月" />
      <div className="flex shrink-0 items-baseline gap-1.5">
        <span className="text-size-caption font-medium leading-none text-muted-foreground/95">
          1.28M
        </span>
        <span className="truncate text-size-badge leading-none text-muted-foreground/95">
          tokens · ¥12.60
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-stretch gap-1 pt-1">
        {TOKEN_BARS.map((bar) => (
          <div key={bar.day} className="flex min-h-0 flex-1 flex-col justify-end gap-1">
            <div className="flex min-h-0 flex-1 items-end">
              <span
                className="w-full rounded-xs bg-muted-foreground/35"
                style={{ height: `${bar.value}%` }}
              />
            </div>
            <span className="shrink-0 text-center text-size-badge leading-none text-muted-foreground/95">
              {bar.day}
            </span>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center justify-between text-size-badge leading-none text-muted-foreground/95">
        <span>输入 860K</span>
        <span>输出 420K</span>
      </div>
    </PreviewShell>
  )
}

function PreviewBody({ tab, kind }: { tab: string; kind: PreviewKind }) {
  if (tab === 'chat' || kind === 'chat') return <ChatPreview />
  if (tab === 'goal' || kind === 'goal') return <GoalPreview />
  if (kind === 'steps') return <StepsPreview tab={tab} />
  if (kind === 'progress') return <ProgressPreview />
  if (kind === 'docs') return <DocsPreview tab={tab} />
  if (kind === 'graph') return <GraphPreview />
  if (kind === 'team') return <TeamPreview tab={tab} />
  if (kind === 'timeline') return <TimelinePreview tab={tab} />
  if (kind === 'stack') return <StackPreview tab={tab} />
  if (kind === 'board') return <BoardPreview />
  if (kind === 'bars') return <BarsPreview />
  return <DocsPreview tab={tab} />
}

/** 总览态节点正文的内容型缩略预览:只渲染轻量标记与真实短文本,不挂载真实业务组件 */
export function CanvasAiPanelPreview({
  tab,
  framed = true,
}: {
  tab: string
  /** 低倍率总览直接铺满节点卡片时去掉外层灰底与内边距,避免缩小时仍呈现整块灰底 */
  framed?: boolean
}) {
  const kind = aiPanelPreviewKindOf(tab)
  return (
    <div
      data-testid={`canvas-ai-preview-${tab}`}
      data-preview-kind={kind}
      data-preview-variant={tab}
      aria-hidden="true"
      className={cn('flex h-full min-h-0 overflow-hidden', framed && 'rounded-lg bg-card p-2')}
    >
      <div className="min-h-0 min-w-0 flex-1">
        <PreviewBody tab={tab} kind={kind} />
      </div>
    </div>
  )
}
