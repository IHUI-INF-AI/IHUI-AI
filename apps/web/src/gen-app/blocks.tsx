// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AppSpec 标准区块渲染器：结构化组件 + 数据闭环（表单/列表/详情/表格/图表/统计）。
// button-exempt-file: 生成应用皮肤域——按钮底色/描边/圆角全部取运行时注入的 --gen-primary/--gen-border/--gen-radius，每个生成应用自带品牌色与圆角，宿主主站令牌不适用；另有 rounded-full 选择胶囊与 emerald/rose 审核徽章属语义色。迁移需先立「生成应用品牌色基座」。 @2027-06-30

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  UserRound,
} from 'lucide-react'

import type { GenAppBlock, GenAppField } from '@ihui/shared/gen-app'
import { toast } from 'sonner'
import { usePrompt } from '@/hooks/use-confirm'
import { cn } from '@/lib/utils'
import { useGenAppRender } from './render-context'
import type { GenAppApiRecord } from './types'
import {
  asNumber,
  asString,
  asStringArray,
  blockProp,
  fieldLabel,
  statusLabel,
  statusTone,
} from './spec'
import { TapTarget } from '@ihui/ui-react'

function PrimaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <TapTarget
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[var(--gen-radius)] px-4 py-2.5 text-body font-medium text-white shadow-elevation-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      style={{ background: 'var(--gen-primary)' }}
      {...props}
    >
      {children}
    </TapTarget>
  )
}

function GhostButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white px-4 py-2 text-body font-medium text-slate-700 transition hover:bg-[var(--gen-primary-soft)] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

function SectionShell({
  title,
  description,
  action,
  children,
}: {
  title?: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-5 shadow-elevation-sm sm:p-6">
      {(title || description || action) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-heading font-semibold tracking-tight text-slate-900">{title}</h2>
            )}
            {description && (
              <p className="font-[weight:inherit] mt-1 text-body leading-6 text-slate-500">
                {description}
              </p>
            )}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function HeroBlock({ block }: { block: GenAppBlock }) {
  const title = asString(blockProp(block, 'title'), '欢迎使用')
  const subtitle = asString(blockProp(block, 'subtitle'))
  const description = asString(blockProp(block, 'description'))
  const image = asString(blockProp(block, 'image'))
  const actions = Array.isArray(blockProp(block, 'actions'))
    ? (blockProp(block, 'actions') as Array<{
        label?: string
        href?: string
        page?: string
        style?: string
      }>)
    : []
  const { app, mode } = useGenAppRender()

  const hrefFor = (action: { href?: string; page?: string }) => {
    if (action.href) return action.href
    if (action.page) {
      return mode === 'edit'
        ? `/apps/${app.id}/${action.page.replace(/^\//, '')}`
        : `/s/${app.shortCode}/${action.page.replace(/^\//, '')}`
    }
    return '#'
  }

  return (
    <section
      className="relative overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] px-6 py-10 text-white shadow-elevation-sm sm:px-10 sm:py-14"
      style={{
        background: image
          ? `linear-gradient(90deg, rgba(15,23,42,.78), rgba(15,23,42,.45)), url(${image}) center/cover`
          : 'linear-gradient(120deg, var(--gen-primary), color-mix(in srgb, var(--gen-primary) 72%, #0f172a))',
      }}
    >
      <div className="relative z-10 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-label font-medium backdrop-blur">
          <ShieldCheck className="h-3.5 w-3.5" />
          生成式应用
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-3 text-lg font-medium text-white/90">{subtitle}</p>}
        {description && (
          <p className="font-[weight:inherit] mt-3 max-w-2xl text-body leading-7 text-white/80">
            {description}
          </p>
        )}
        {actions.length > 0 && (
          <div className="mt-7 flex flex-wrap gap-3">
            {actions.map((action, index) =>
              action.href || action.page ? (
                <a
                  key={`${action.label}-${index}`}
                  href={hrefFor(action)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-[var(--gen-radius)] px-4 py-2.5 text-body font-medium transition',
                    action.style === 'ghost'
                      ? 'border border-white/40 text-white hover:bg-white/10'
                      : 'bg-white text-slate-900 hover:bg-white/90',
                  )}
                >
                  {action.label || '查看'}
                  <ArrowRight className="h-4 w-4" />
                </a>
              ) : (
                <span
                  key={`${action.label}-${index}`}
                  className="inline-flex items-center gap-2 rounded-[var(--gen-radius)] bg-white px-4 py-2.5 text-body font-medium text-slate-900"
                >
                  {action.label || '开始'}
                </span>
              ),
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export function TextBlock({ block }: { block: GenAppBlock }) {
  const title = asString(blockProp(block, 'title'))
  const content = asString(blockProp(block, 'content') ?? blockProp(block, 'text'))
  return (
    <section className="rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-6 shadow-elevation-sm">
      {title && <h2 className="text-heading font-semibold text-slate-900">{title}</h2>}
      <div
        className={cn(
          'font-[weight:inherit] whitespace-pre-wrap text-body leading-7 text-slate-600',
          title && 'mt-3',
        )}
      >
        {content || '暂无内容'}
      </div>
    </section>
  )
}

export function RichTextBlock({ block }: { block: GenAppBlock }) {
  const title = asString(blockProp(block, 'title'))
  const content = asString(blockProp(block, 'content') ?? blockProp(block, 'text'))
  return (
    <section className="rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-6 shadow-elevation-sm">
      {title && <h2 className="mb-4 text-heading font-semibold text-slate-900">{title}</h2>}
      <div className="font-[weight:inherit] prose prose-slate max-w-none text-body leading-7">
        {content.split(/\n{2,}/).map((paragraph, index) => (
          <p key={index} className="mb-4 whitespace-pre-wrap text-slate-600">
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  )
}

export function ImageBlock({ block }: { block: GenAppBlock }) {
  const src = asString(blockProp(block, 'src') ?? blockProp(block, 'url'))
  const alt = asString(blockProp(block, 'alt'), '应用图片')
  const caption = asString(blockProp(block, 'caption'))
  if (!src) {
    return (
      <div className="font-[weight:inherit] flex items-center gap-3 rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-slate-50 p-8 text-body text-slate-500">
        <ImageIcon className="h-5 w-5" />
        图片区块还没有配置图片地址
      </div>
    )
  }
  return (
    <figure className="overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="max-h-[560px] w-full object-cover" loading="lazy" />
      {caption && (
        <figcaption className="font-[weight:inherit] px-5 py-3 text-label text-slate-500">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}

export function VideoBlock({ block }: { block: GenAppBlock }) {
  const src = asString(blockProp(block, 'src') ?? blockProp(block, 'url'))
  if (!src) return null
  return (
    <div className="overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-black shadow-elevation-sm">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video src={src} controls className="w-full" preload="metadata" />
    </div>
  )
}

export function CardGridBlock({ block }: { block: GenAppBlock }) {
  const title = asString(blockProp(block, 'title'))
  const description = asString(blockProp(block, 'description'))
  const items = Array.isArray(blockProp(block, 'items'))
    ? (blockProp(block, 'items') as Array<{
        title?: string
        description?: string
        image?: string
        href?: string
        page?: string
        badge?: string
      }>)
    : []
  const { app, mode } = useGenAppRender()
  return (
    <SectionShell title={title} description={description}>
      {items.length === 0 ? (
        <p className="font-[weight:inherit] text-body text-slate-500">暂无卡片内容</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => {
            const href =
              item.href ||
              (item.page
                ? mode === 'edit'
                  ? `/apps/${app.id}/${item.page}`
                  : `/s/${app.shortCode}/${item.page}`
                : undefined)
            const inner = (
              <>
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt=""
                    className="h-36 w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">
                      {item.title || `卡片 ${index + 1}`}
                    </h3>
                    {item.badge && (
                      <span className="rounded-full bg-[var(--gen-primary-soft)] px-2 py-0.5 text-caption font-medium text-[var(--gen-primary-text)]">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="font-[weight:inherit] mt-2 text-body leading-6 text-slate-500">
                      {item.description}
                    </p>
                  )}
                </div>
              </>
            )
            return href ? (
              <a
                key={index}
                href={href}
                className="group ui-lift overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm"
              >
                {inner}
              </a>
            ) : (
              <div
                key={index}
                className="overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm"
              >
                {inner}
              </div>
            )
          })}
        </div>
      )}
    </SectionShell>
  )
}

export function NavBlock({ block }: { block: GenAppBlock }) {
  const links = Array.isArray(blockProp(block, 'links'))
    ? (blockProp(block, 'links') as Array<{ label?: string; page?: string; href?: string }>)
    : []
  const { app, mode } = useGenAppRender()
  return (
    <nav className="flex flex-wrap gap-2 rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-2 shadow-elevation-sm">
      {links.map((link, index) => (
        <a
          key={index}
          href={
            link.href ||
            (link.page
              ? mode === 'edit'
                ? `/apps/${app.id}/${link.page}`
                : `/s/${app.shortCode}/${link.page}`
              : '#')
          }
          className="rounded-[var(--gen-radius)] px-3 py-2 text-body font-medium text-slate-600 transition hover:bg-[var(--gen-primary-soft)] hover:text-[var(--gen-primary-text)]"
        >
          {link.label || `页面 ${index + 1}`}
        </a>
      ))}
    </nav>
  )
}

function useCollectionRecords(collectionKey: string, status?: string, limit = 100) {
  const ctx = useGenAppRender()
  const [items, setItems] = React.useState<GenAppApiRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    if (!collectionKey) return
    setLoading(true)
    setError(null)
    try {
      const result = await ctx.listCollectionRecords(collectionKey, { status, pageSize: limit })
      setItems(result.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : '记录加载失败')
    } finally {
      setLoading(false)
    }
  }, [collectionKey, ctx, limit, status])

  React.useEffect(() => {
    void load()
  }, [load, ctx.reloadKey])

  return { items, loading, error, reload: load, canManage: ctx.canManage }
}

function AssetRef({ field, value }: { field: GenAppField; value: string }) {
  const ctx = useGenAppRender()
  const assetId = value.slice('asset://'.length)
  const [url, setUrl] = React.useState('')
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    setFailed(false)
    void ctx
      .resolveAssetUrl(assetId)
      .then((next) => {
        if (alive) setUrl(next)
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [assetId, ctx])

  if (failed)
    return <span className="font-[weight:inherit] text-label text-slate-400">文件已失效</span>
  if (!url) {
    return (
      <span className="font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-400">
        <Loader2 className="h-3 w-3 animate-spin" />
        加载中
      </span>
    )
  }
  if (field.type === 'image') {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={fieldLabel(field)} className="h-16 w-24 rounded object-cover" />
    )
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-[var(--gen-primary)] underline-offset-2 hover:underline"
    >
      <FileText className="h-3.5 w-3.5" />
      {fieldLabel(field)}
    </a>
  )
}

function RecordValue({ field, value }: { field: GenAppField; value: unknown }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-slate-400">未填写</span>
  }
  if (field.type === 'boolean' || field.type === 'checkbox') {
    return <span>{value === true ? '是' : '否'}</span>
  }
  if ((field.type === 'image' || field.type === 'file') && String(value).startsWith('asset://')) {
    return <AssetRef field={field} value={String(value)} />
  }
  if (field.type === 'image') {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={String(value)} alt={fieldLabel(field)} className="h-16 w-24 rounded object-cover" />
    )
  }
  if (field.type === 'url') {
    return (
      <a
        href={String(value)}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-[var(--gen-primary)] underline-offset-2 hover:underline"
      >
        {String(value)}
        <ExternalLink className="h-3 w-3" />
      </a>
    )
  }
  if (field.type === 'phone') {
    return (
      <a href={`tel:${String(value)}`} className="inline-flex items-center gap-1 text-slate-700">
        <Phone className="h-3.5 w-3.5" />
        {String(value)}
      </a>
    )
  }
  if (field.type === 'email') {
    return (
      <a href={`mailto:${String(value)}`} className="inline-flex items-center gap-1 text-slate-700">
        <Mail className="h-3.5 w-3.5" />
        {String(value)}
      </a>
    )
  }
  if (field.type === 'date' || field.type === 'datetime') {
    return (
      <span className="inline-flex items-center gap-1">
        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
        {String(value)}
      </span>
    )
  }
  if (Array.isArray(value)) return <span>{value.join('、')}</span>
  return <span className="whitespace-pre-wrap">{String(value)}</span>
}

export function RecordListBlock({ block }: { block: GenAppBlock }) {
  const { app } = useGenAppRender()
  const collectionKey = asString(blockProp(block, 'collection'))
  const collection = app.spec.collections.find((item) => item.key === collectionKey)
  const title = asString(blockProp(block, 'title'), collection?.name ?? '记录')
  const description = asString(blockProp(block, 'description'))
  const layout = asString(blockProp(block, 'layout'), 'list')
  const limit = asNumber(blockProp(block, 'limit'), 100)
  const showStatus = blockProp(block, 'showStatus', true) as boolean
  const fields = collection?.fields ?? []
  const visibleFields = asStringArray(blockProp(block, 'fields'))
  const displayFields = visibleFields.length
    ? fields.filter((field) => visibleFields.includes(field.key))
    : fields.slice(0, 6)
  const { items, loading, error, reload, canManage } = useCollectionRecords(
    collectionKey,
    undefined,
    limit,
  )
  const ctx = useGenAppRender()
  const { prompt, PromptDialogRenderer } = usePrompt()

  const review = async (record: GenAppApiRecord, status: 'approved' | 'rejected') => {
    let reason: string | undefined
    if (status === 'rejected') {
      const input = await prompt({
        title: '驳回记录',
        description: '请输入驳回原因，访客可见。',
        placeholder: '例如：信息不完整，请补充联系方式',
        confirmText: '确认驳回',
      })
      if (input === null) return
      reason = input
      if (!reason.trim()) return
    }
    try {
      await ctx.reviewCollectionRecord(record.id, { status, reason })
      await reload()
      ctx.refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : '操作失败'
      toast.error(message)
    }
  }

  return (
    <SectionShell
      title={title}
      description={description}
      action={
        <GhostButton onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          刷新
        </GhostButton>
      }
    >
      <PromptDialogRenderer />
      {loading ? (
        <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-12 text-body text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          加载记录中…
        </div>
      ) : error ? (
        <div className="font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] bg-rose-50 p-4 text-body text-rose-700">
          <CircleAlert className="h-4 w-4" />
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="font-[weight:inherit] rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-slate-50 px-6 py-12 text-center text-body text-slate-500">
          {asString(blockProp(block, 'emptyText'), '还没有记录，提交第一条吧')}
        </div>
      ) : layout === 'table' ? (
        <RecordTable
          records={items}
          fields={displayFields}
          showStatus={showStatus}
          canManage={canManage}
          onReview={review}
        />
      ) : (
        <div className={cn('grid gap-3', layout === 'grid' ? 'sm:grid-cols-2 lg:grid-cols-3' : '')}>
          {items.map((record) => (
            <article
              key={record.id}
              className="rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-4 shadow-elevation-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="font-[weight:inherit] flex flex-wrap gap-x-4 gap-y-2 text-body">
                  {displayFields.map((field) => (
                    <div key={field.key} className="min-w-[120px]">
                      <div className="text-caption font-medium uppercase tracking-wide text-slate-400">
                        {fieldLabel(field)}
                      </div>
                      <div className="mt-0.5 text-slate-700">
                        <RecordValue field={field} value={record.data?.[field.key]} />
                      </div>
                    </div>
                  ))}
                </div>
                {showStatus && (
                  <span
                    className={cn(
                      'shrink-0 rounded-full border px-2 py-0.5 text-caption font-medium',
                      statusTone(record.status),
                    )}
                  >
                    {statusLabel(record.status)}
                  </span>
                )}
              </div>
              {record.reviewReason && (
                <p className="font-[weight:inherit] mt-3 rounded bg-rose-50 px-2 py-1 text-label text-rose-600">
                  驳回原因：{record.reviewReason}
                </p>
              )}
              {canManage && record.status === 'pending' && (
                <div className="mt-3 flex gap-2">
                  <PrimaryButton
                    className="font-[weight:inherit] px-3 py-1.5 text-label"
                    onClick={() => void review(record, 'approved')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    通过
                  </PrimaryButton>
                  <GhostButton
                    className="font-[weight:inherit] px-3 py-1.5 text-label text-rose-600"
                    onClick={() => void review(record, 'rejected')}
                  >
                    驳回
                  </GhostButton>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </SectionShell>
  )
}

function RecordTable({
  records,
  fields,
  showStatus,
  canManage,
  onReview,
}: {
  records: GenAppApiRecord[]
  fields: GenAppField[]
  showStatus: boolean
  canManage: boolean
  onReview: (record: GenAppApiRecord, status: 'approved' | 'rejected') => void
}) {
  return (
    <div className="overflow-x-auto rounded-[var(--gen-radius)] border border-[var(--gen-border)]">
      <table className="font-[weight:inherit] w-full border-collapse text-body">
        <thead className="font-[weight:inherit] bg-slate-50 text-left text-label uppercase tracking-wide text-slate-500">
          <tr>
            {fields.map((field) => (
              <th key={field.key} className="whitespace-nowrap px-3 py-2 font-medium">
                {fieldLabel(field)}
              </th>
            ))}
            {showStatus && <th className="px-3 py-2 font-medium">状态</th>}
            {canManage && <th className="px-3 py-2 font-medium">操作</th>}
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id} className="align-top even:bg-muted/30">
              {fields.map((field) => (
                <td key={field.key} className="max-w-[260px] px-3 py-2 text-slate-700">
                  <RecordValue field={field} value={record.data?.[field.key]} />
                </td>
              ))}
              {showStatus && (
                <td className="px-3 py-2">
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-caption',
                      statusTone(record.status),
                    )}
                  >
                    {statusLabel(record.status)}
                  </span>
                </td>
              )}
              {canManage && (
                <td className="whitespace-nowrap px-3 py-2">
                  {record.status === 'pending' ? (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className="font-[weight:inherit] rounded-md bg-emerald-50 px-2 py-1 text-label text-emerald-700"
                        onClick={() => onReview(record, 'approved')}
                      >
                        通过
                      </button>
                      <button
                        type="button"
                        className="font-[weight:inherit] rounded-md bg-rose-50 px-2 py-1 text-label text-rose-700"
                        onClick={() => onReview(record, 'rejected')}
                      >
                        驳回
                      </button>
                    </div>
                  ) : (
                    <span className="font-[weight:inherit] text-label text-slate-400">已处理</span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function TableBlock({ block }: { block: GenAppBlock }) {
  return <RecordListBlock block={{ ...block, props: { ...block.props, layout: 'table' } }} />
}

function defaultFieldValue(field: GenAppField): unknown {
  if (field.defaultValue !== undefined) return field.defaultValue
  if (field.type === 'boolean' || field.type === 'checkbox') return false
  if (field.type === 'multi_select') return []
  return ''
}

function validateField(field: GenAppField, value: unknown): string | null {
  const empty =
    value === '' ||
    value === null ||
    value === undefined ||
    (Array.isArray(value) && value.length === 0)
  if (field.required && empty) return `请填写${fieldLabel(field)}`
  if (empty) return null
  const prepared = field.validation?.message
  if (field.type === 'phone' && !/^1[3-9]\d{9}$/.test(String(value).replace(/\D/g, ''))) {
    return prepared || '请输入正确的手机号'
  }
  if (field.type === 'email' && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(value))) {
    return prepared || '请输入正确的邮箱'
  }
  if (field.type === 'number' || field.type === 'integer') {
    const number = Number(value)
    if (!Number.isFinite(number)) return prepared || '请输入数字'
    if (field.type === 'integer' && !Number.isInteger(number)) return prepared || '请输入整数'
    if (field.validation?.min !== undefined && number < field.validation.min)
      return prepared || `不能小于 ${field.validation.min}`
    if (field.validation?.max !== undefined && number > field.validation.max)
      return prepared || `不能大于 ${field.validation.max}`
  }
  if (field.validation?.minLength && String(value).length < field.validation.minLength) {
    return prepared || `至少 ${field.validation.minLength} 个字`
  }
  if (field.validation?.maxLength && String(value).length > field.validation.maxLength) {
    return prepared || `最多 ${field.validation.maxLength} 个字`
  }
  return null
}

function FileField({
  field,
  value,
  onChange,
}: {
  field: GenAppField
  value: unknown
  onChange: (value: unknown) => void
}) {
  const ctx = useGenAppRender()
  const [uploading, setUploading] = React.useState(false)
  const [message, setMessage] = React.useState<string | null>(null)
  const text = typeof value === 'string' ? value : ''
  const uploadAllowed =
    ctx.canManage ||
    (ctx.mode === 'public' && ctx.role === 'visitor' && ctx.app.status === 'published')

  async function pick(file: File | undefined) {
    if (!file) return
    setMessage(null)
    setUploading(true)
    try {
      const asset = await ctx.uploadAsset(file)
      onChange(`asset://${asset.assetId}`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '上传失败')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-2 rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-2 text-label font-medium text-slate-700 shadow-elevation-sm ring-1 ring-[var(--gen-border)] hover:bg-slate-100">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileText className="h-3.5 w-3.5" />
          )}
          {uploading ? '上传中…' : field.type === 'image' ? '选择图片' : '选择文件'}
          <input
            type="file"
            className="hidden"
            accept={field.type === 'image' ? 'image/*' : undefined}
            disabled={uploading || !uploadAllowed}
            onChange={(event) => {
              void pick(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
        <span className="text-caption text-slate-400">
          图片 ≤ 10MB，文档 ≤ 50MB；已发布公开页的登录访客也可上传
        </span>
      </div>
      {text.startsWith('asset://') ? (
        <div className="font-[weight:inherit] text-label text-slate-600">
          已上传：
          <AssetRef field={field} value={text} />
        </div>
      ) : null}
      <input
        className="font-[weight:inherit] w-full rounded-md border border-[var(--gen-border)] bg-white px-3 py-2 text-label text-slate-600 outline-none focus:border-[var(--gen-primary)]"
        value={text.startsWith('asset://') ? '' : text}
        placeholder="也可以直接粘贴文件 / 图片 URL"
        disabled={!uploadAllowed}
        onChange={(event) => onChange(event.target.value)}
      />
      {message ? <p className="font-[weight:inherit] text-label text-rose-600">{message}</p> : null}
    </div>
  )
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: GenAppField
  value: unknown
  onChange: (value: unknown) => void
}) {
  const base =
    'w-full rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[var(--gen-primary)] focus:ring-2 focus:ring-[var(--gen-primary)]/15'
  if (field.type === 'long_text' || field.type === 'json') {
    return (
      <textarea
        className={cn(base, 'min-h-24')}
        value={typeof value === 'string' ? value : ''}
        placeholder={field.placeholder || (field.type === 'json' ? '{ }' : undefined)}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }
  if (field.type === 'file' || field.type === 'image') {
    return <FileField field={field} value={value} onChange={onChange} />
  }
  if (field.type === 'select' || field.type === 'radio') {
    return (
      <select
        className={base}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">请选择</option>
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  }
  if (field.type === 'multi_select') {
    const selected = Array.isArray(value) ? value.map(String) : []
    return (
      <div className="flex flex-wrap gap-2">
        {(field.options ?? []).map((option) => {
          const active = selected.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              onClick={() =>
                onChange(
                  active
                    ? selected.filter((item) => item !== option.value)
                    : [...selected, option.value],
                )
              }
              className={cn(
                'rounded-full border px-3 py-1.5 text-label font-medium transition',
                active
                  ? 'border-[var(--gen-primary)] bg-[var(--gen-primary-soft)] text-[var(--gen-primary-text)]'
                  : 'border-[var(--gen-border)] bg-white text-slate-600',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    )
  }
  if (field.type === 'boolean' || field.type === 'checkbox') {
    return (
      <label className="font-[weight:inherit] inline-flex cursor-pointer items-center gap-2 text-body text-slate-700">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-[var(--gen-primary)]"
        />
        是
      </label>
    )
  }
  const inputType =
    field.type === 'number' || field.type === 'integer'
      ? 'number'
      : field.type === 'date'
        ? 'date'
        : field.type === 'datetime'
          ? 'datetime-local'
          : field.type === 'phone'
            ? 'tel'
            : field.type === 'email'
              ? 'email'
              : field.type === 'url'
                ? 'url'
                : 'text'
  return (
    <input
      type={inputType}
      className={base}
      value={String(value ?? '')}
      placeholder={field.placeholder}
      onChange={(event) =>
        onChange(
          field.type === 'number' || field.type === 'integer'
            ? event.target.value === ''
              ? ''
              : Number(event.target.value)
            : event.target.value,
        )
      }
    />
  )
}

export function FormBlock({ block }: { block: GenAppBlock }) {
  const ctx = useGenAppRender()
  const router = useRouter()
  const { app } = ctx
  const collectionKey = asString(blockProp(block, 'collection'))
  const collection = app.spec.collections.find((item) => item.key === collectionKey)
  const title = asString(blockProp(block, 'title'), collection?.name ?? '提交信息')
  const description = asString(blockProp(block, 'description'), collection?.description)
  const submitText = asString(blockProp(block, 'submitText'), '提交')
  const successText = asString(blockProp(block, 'successText'), '提交成功')
  const successPage = asString(blockProp(block, 'successPage'))
  const [values, setValues] = React.useState<Record<string, unknown>>({})
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [submitting, setSubmitting] = React.useState(false)
  const [success, setSuccess] = React.useState<{ status: string; message: string } | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!collection) return
    setValues((current) => {
      if (Object.keys(current).length) return current
      return Object.fromEntries(
        collection.fields.map((field) => [field.key, defaultFieldValue(field)]),
      )
    })
  }, [collection])

  if (!collection) {
    return (
      <div className="font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] border border-dashed border-amber-200 bg-amber-50 p-5 text-body text-amber-700">
        <CircleAlert className="h-4 w-4" />
        表单区块缺少有效的集合配置（{collectionKey || '未填写'}）
      </div>
    )
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const nextErrors: Record<string, string> = {}
    for (const field of collection.fields) {
      const message = validateField(field, values[field.key])
      if (message) nextErrors[field.key] = message
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      const result = await ctx.submitCollectionRecord(collection.key, values)
      setSuccess({
        status: result.status,
        message: result.status === 'pending' ? '已提交，等待管理方审核' : successText,
      })
      setValues(
        Object.fromEntries(collection.fields.map((field) => [field.key, defaultFieldValue(field)])),
      )
      ctx.refresh()
      if (successPage) {
        const base = ctx.mode === 'edit' ? `/apps/${app.id}` : `/s/${app.shortCode}`
        router.push(successPage.startsWith('/') ? successPage : `${base}/${successPage}`)
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '提交失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <SectionShell title={title} description={description}>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-lg font-semibold text-slate-900">{success.message}</p>
          <p className="font-[weight:inherit] text-body text-slate-500">
            审核状态：{statusLabel(success.status)}
          </p>
          <GhostButton onClick={() => setSuccess(null)}>再填一条</GhostButton>
        </div>
      </SectionShell>
    )
  }

  return (
    <SectionShell title={title} description={description}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {collection.fields.map((field) => (
            <div
              key={field.key}
              className={cn(
                field.type === 'long_text' || field.type === 'json' || field.type === 'file'
                  ? 'sm:col-span-2'
                  : '',
              )}
            >
              <label className="mb-1.5 flex items-center gap-1 text-body font-medium text-slate-700">
                {fieldLabel(field)}
                {field.required && <span className="text-rose-500">*</span>}
              </label>
              {field.description && (
                <p className="font-[weight:inherit] mb-1.5 text-label text-slate-400">
                  {field.description}
                </p>
              )}
              <FieldInput
                field={field}
                value={values[field.key]}
                onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
              />
              {errors[field.key] && (
                <p className="font-[weight:inherit] mt-1 text-label text-rose-600">
                  {errors[field.key]}
                </p>
              )}
            </div>
          ))}
        </div>
        {formError && (
          <div className="font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] bg-rose-50 p-3 text-body text-rose-700">
            <CircleAlert className="h-4 w-4" />
            {formError}
          </div>
        )}
        <PrimaryButton type="submit" disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {submitting ? '提交中…' : submitText}
        </PrimaryButton>
        {collection.permissions?.requireReview && (
          <p className="font-[weight:inherit] flex items-center gap-1.5 text-label text-slate-400">
            <Clock3 className="h-3.5 w-3.5" />
            提交后需管理方审核，通过后记录锁定
          </p>
        )}
      </form>
    </SectionShell>
  )
}

export function RecordDetailBlock({ block }: { block: GenAppBlock }) {
  const ctx = useGenAppRender()
  const collectionKey = asString(blockProp(block, 'collection'))
  const collection = ctx.app.spec.collections.find((item) => item.key === collectionKey)
  const [recordId, setRecordId] = React.useState<string | null>(null)
  const [record, setRecord] = React.useState<GenAppApiRecord | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setRecordId(params.get('record') || params.get('id'))
  }, [])

  React.useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!collectionKey) return
      setLoading(true)
      try {
        const result = await ctx.listCollectionRecords(collectionKey, { pageSize: 100 })
        if (cancelled) return
        const target = recordId
          ? result.items.find((item) => item.id === recordId)
          : result.items[0]
        setRecord(target ?? null)
        setError(target ? null : '没有找到这条记录')
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : '记录加载失败')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [collectionKey, ctx, recordId])

  if (!collection) return null
  return (
    <SectionShell
      title={asString(blockProp(block, 'title'), `${collection.name}详情`)}
      description={asString(blockProp(block, 'description'))}
    >
      {loading ? (
        <div className="font-[weight:inherit] flex items-center gap-2 py-10 text-body text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          加载中…
        </div>
      ) : error || !record ? (
        <p className="font-[weight:inherit] text-body text-slate-500">{error || '暂无记录'}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span
              className={cn(
                'rounded-full border px-2.5 py-1 text-label font-medium',
                statusTone(record.status),
              )}
            >
              {statusLabel(record.status)}
            </span>
            <span className="font-[weight:inherit] text-label text-slate-400">
              {new Date(record.createdAt).toLocaleString('zh-CN')}
            </span>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {collection.fields.map((field) => (
              <div
                key={field.key}
                className="rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-slate-50/70 p-4"
              >
                <dt className="text-label font-medium text-slate-400">{fieldLabel(field)}</dt>
                <dd className="font-[weight:inherit] mt-1 text-body text-slate-700">
                  <RecordValue field={field} value={record.data?.[field.key]} />
                </dd>
              </div>
            ))}
          </dl>
          {record.reviewReason && (
            <p className="font-[weight:inherit] rounded bg-rose-50 p-3 text-body text-rose-700">
              驳回原因：{record.reviewReason}
            </p>
          )}
        </div>
      )}
    </SectionShell>
  )
}

export function ChartBlock({ block }: { block: GenAppBlock }) {
  const { app } = useGenAppRender()
  const collectionKey = asString(blockProp(block, 'collection'))
  const collection = app.spec.collections.find((item) => item.key === collectionKey)
  const groupBy = asString(blockProp(block, 'groupBy'), collection?.fields[0]?.key ?? '')
  const title = asString(blockProp(block, 'title'), '数据分布')
  const { items, loading, error } = useCollectionRecords(collectionKey, undefined, 500)

  const groups = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const record of items) {
      const raw = record.data?.[groupBy]
      const key = Array.isArray(raw)
        ? raw.join('、')
        : raw === undefined || raw === null || raw === ''
          ? '未填写'
          : String(raw)
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  }, [groupBy, items])

  const max = Math.max(1, ...groups.map(([, count]) => count))
  return (
    <SectionShell title={title} description={asString(blockProp(block, 'description'))}>
      {loading ? (
        <div className="font-[weight:inherit] flex items-center gap-2 py-10 text-body text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          统计中…
        </div>
      ) : error ? (
        <p className="font-[weight:inherit] text-body text-rose-600">{error}</p>
      ) : groups.length === 0 ? (
        <p className="font-[weight:inherit] text-body text-slate-500">暂无数据</p>
      ) : (
        <div className="space-y-3">
          {groups.map(([label, count]) => (
            <div key={label}>
              <div className="font-[weight:inherit] mb-1 flex items-center justify-between text-label text-slate-600">
                <span>{label}</span>
                <span className="font-medium text-slate-900">{count}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max(4, (count / max) * 100)}%`,
                    background: 'var(--gen-primary)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionShell>
  )
}

export function StatBlock({ block }: { block: GenAppBlock }) {
  const { items, loading } = useCollectionRecords(
    asString(blockProp(block, 'collection')),
    undefined,
    500,
  )
  const title = asString(blockProp(block, 'title'), '记录总数')
  const value = loading ? '…' : String(items.length)
  return (
    <div className="rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-5 shadow-elevation-sm">
      <p className="text-label font-medium uppercase tracking-wide text-slate-400">{title}</p>
      <p className="mt-2 text-3xl font-bold text-[var(--gen-primary-text)]">{value}</p>
      {asString(blockProp(block, 'description')) && (
        <p className="font-[weight:inherit] mt-1 text-label text-slate-500">
          {asString(blockProp(block, 'description'))}
        </p>
      )}
    </div>
  )
}

export function ButtonBlock({ block }: { block: GenAppBlock }) {
  const { app, mode } = useGenAppRender()
  const label = asString(blockProp(block, 'label'), '继续')
  const page = asString(blockProp(block, 'page'))
  const href = asString(blockProp(block, 'href'))
  const target =
    href ||
    (page ? (mode === 'edit' ? `/apps/${app.id}/${page}` : `/s/${app.shortCode}/${page}`) : '')
  return (
    <div className="flex flex-wrap gap-3">
      {target ? (
        <a
          href={target}
          className="inline-flex items-center gap-2 rounded-[var(--gen-radius)] px-4 py-2.5 text-body font-medium text-white shadow-elevation-sm transition hover:brightness-110"
          style={{ background: 'var(--gen-primary)' }}
        >
          {label}
          <ArrowRight className="h-4 w-4" />
        </a>
      ) : (
        <PrimaryButton>{label}</PrimaryButton>
      )}
    </div>
  )
}

export function DividerBlock() {
  return <div className="h-4" />
}

export function PageNav({
  pages,
  currentPath,
  base,
}: {
  pages: Array<{
    id: string
    path: string
    title: string
    nav: { label?: string; hidden: boolean }
  }>
  currentPath: string
  base: string
}) {
  const normalized = currentPath.replace(/^\/+|\/+$/g, '')
  return (
    <nav className="flex flex-wrap items-center gap-1 bg-white/80 px-3 py-2 backdrop-blur">
      {pages
        .filter((page) => !page.nav.hidden)
        .map((page) => {
          const path = page.path.replace(/^\/+|\/+$/g, '')
          const active = path === normalized
          return (
            <a
              key={page.id}
              href={path ? `${base}/${path}` : base}
              className={cn(
                'rounded-full px-3 py-1.5 text-body font-medium transition',
                active
                  ? 'bg-[var(--gen-primary-soft)] text-[var(--gen-primary-text)]'
                  : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              {page.nav.label || page.title}
            </a>
          )
        })}
    </nav>
  )
}

export function iconForField(field: GenAppField): React.ReactNode {
  switch (field.type) {
    case 'phone':
      return <Phone className="h-4 w-4" />
    case 'email':
      return <Mail className="h-4 w-4" />
    case 'date':
    case 'datetime':
      return <CalendarDays className="h-4 w-4" />
    case 'image':
    case 'file':
      return <ImageIcon className="h-4 w-4" />
    case 'long_text':
    case 'json':
      return <FileText className="h-4 w-4" />
    default:
      return <UserRound className="h-4 w-4" />
  }
}

export function EmptyAppState({ message = '这个页面还没有内容' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-white px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--gen-primary-soft)] text-[var(--gen-primary)]">
        <FileText className="h-5 w-5" />
      </div>
      <p className="font-[weight:inherit] text-body text-slate-500">{message}</p>
    </div>
  )
}

export function BlockFallback({ type }: { type: string }) {
  return (
    <div className="font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] border border-dashed border-amber-200 bg-amber-50 p-4 text-body text-amber-700">
      <CircleAlert className="h-4 w-4" />
      暂不支持的区块类型：{type}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
