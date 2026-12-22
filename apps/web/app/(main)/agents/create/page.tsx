// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { ArrowLeft } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { AgentCreateForm } from './AgentCreateForm'
import { CreatedAgentNextSteps } from './CreatedAgentNextSteps'
import { EMPTY_FORM, api } from './helpers'
import type { AgentForm, CategoriesData } from './types'
import { clearListingDraftPrefill, readListingDraftPrefill } from '@/lib/listing-draft-prefill'

type CreatedAgent = { agentId?: string }

export default function CreateAgentPage() {
  const t = useTranslations('agent')
  const tc = useTranslations('common')
  const router = useRouter()

  const [form, setForm] = React.useState<AgentForm>(EMPTY_FORM)
  const [prefilled, setPrefilled] = React.useState(false)

  // 从技能详情页带 skillId 进入时预选该技能；从变现面板「带上草案去上架页」进来时
  // 把草案预填进对应栏位（读一次即清，避免下次新建被旧草案覆盖）。
  // 用 effect 读 query/会话存储，避免 useSearchParams 在静态导出页触发 Suspense 边界要求。
  React.useEffect(() => {
    const skillId = new URLSearchParams(window.location.search).get('skillId')
    const prefill = readListingDraftPrefill()
    if (prefill) clearListingDraftPrefill()
    if (!skillId && !prefill) return
    setForm((f) => ({
      ...f,
      ...(skillId ? { skillIds: f.skillIds.includes(skillId) ? f.skillIds : [skillId] } : {}),
      ...(prefill
        ? {
            name: prefill.name,
            description: prefill.description,
            price: prefill.price,
            isFree: prefill.isFree,
            remark: prefill.remark,
          }
        : {}),
    }))
    if (prefill) setPrefilled(true)
  }, [])
  const [err, setErr] = React.useState<string | null>(null)
  const [created, setCreated] = React.useState<{ id: string; name: string } | null>(null)

  const { data: catData } = useQuery({
    queryKey: ['agents', 'categories'],
    queryFn: () => api<CategoriesData>(`/api/categories/list?page=1&pageSize=100`),
  })

  const createMut = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        avatar: form.avatar.trim() || undefined,
        cover: form.cover.trim() || undefined,
        categoryId: form.categoryId || undefined,
        status: form.status,
        price: Number(form.price) || 0,
        isFree: form.isFree,
        sort: Number(form.sort) || 0,
        remark: form.remark.trim() || undefined,
        skillIds: form.skillIds,
      }
      return api<CreatedAgent>('/api/agents/create', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: (created) => {
      toast.success(t('createSuccess'))
      const id = created?.agentId
      if (id) {
        // 创建完成页直接提供首个任务入口，不再把用户送到另一个配置流程。
        setCreated({ id, name: form.name.trim() })
      } else {
        router.push('/agents')
      }
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  function update<K extends keyof AgentForm>(key: K, value: AgentForm[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) {
      setErr(t('nameRequired'))
      return
    }
    createMut.mutate()
  }

  function clearPrefill() {
    setForm(EMPTY_FORM)
    setPrefilled(false)
    setErr(null)
  }

  const categories = catData?.list ?? []

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.push('/agents')}>
          <ArrowLeft className="h-4 w-4" />
          {tc('back')}
        </Button>
      </div>

      <div>
        <h1 className="page-heading">{t('createTitle')}</h1>
        <p className="mt-0.5 text-label text-muted-foreground">{t('createSubtitle')}</p>
      </div>

      {prefilled && !created ? (
        <div
          role="status"
          className="flex items-start justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-label"
        >
          <span className="min-w-0 flex-1">
            已带入总管生成的上架草案：名称、简介、价格与备注（发布文案、定价依据、标签、交付清单）都填好了，逐项核对后再提交。
          </span>
          <Button
            type="button"
            variant="ghost"
            size="2xs"
            onClick={clearPrefill}
            className="shrink-0"
          >
            清空带入
          </Button>
        </div>
      ) : null}

      {created ? (
        <CreatedAgentNextSteps agentId={created.id} agentName={created.name} />
      ) : (
        <AgentCreateForm
          form={form}
          update={update}
          categories={categories}
          err={err}
          isPending={createMut.isPending}
          onSubmit={submit}
          onCancel={() => router.push('/agents')}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
