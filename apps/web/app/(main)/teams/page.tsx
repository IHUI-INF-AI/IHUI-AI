// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 协作团队列表 —— 共享屏 TeamsScreen 的 Web 承载器。
 *
 * 屏的 TeamCardItem 与 Web 的 TeamItem 字段逐项一致（id/name/slug/description/
 * memberCount/createdAt），新建表单三字段也一致；唯一差异是列数，屏新增
 * numColumns 可选参数后由这里传 3，对齐原页面的 min-[640px]:2 / min-[1024px]:3。
 * Web 侧只保留登录门、取数与 create 请求、路由跳转、日期格式化。
 */

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { BookOpen, Brain, UsersRound } from 'lucide-react'

import { TeamsScreen, type TeamCreateForm } from '@ihui/rn-app/pilot'

import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { formatDate } from '@/lib/date-utils'

import { createTeam, fetchTeams } from './helpers'
import { TeamDialog } from './TeamDialog'

const EMPTY_FORM: TeamCreateForm = { name: '', slug: '', description: '' }

export default function TeamsPage() {
  const t = useTranslations()
  const tGate = useTranslations('chatHistory')
  const router = useRouter()
  const queryClient = useQueryClient()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const teamTools = [
    { href: '/agent-teams', title: t('agentTeams.title'), icon: UsersRound },
    { href: '/team-memory', title: t('teamMemory.title'), icon: Brain },
    { href: '/team-knowledge', title: t('teamKnowledge.title'), icon: BookOpen },
  ]

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['teams'],
    queryFn: fetchTeams,
    enabled: allow,
  })

  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState<TeamCreateForm>(EMPTY_FORM)
  const [formError, setFormError] = React.useState<string | null>(null)

  const createMutation = useMutation({
    mutationFn: createTeam,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teams'] })
      setCreateOpen(false)
      setForm(EMPTY_FORM)
      setFormError(null)
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const handleOpenChange = (open: boolean) => {
    if (!open && createMutation.isPending) return
    setCreateOpen(open)
    if (!open) {
      setForm(EMPTY_FORM)
      setFormError(null)
    }
  }

  const handleCreate = () => {
    setFormError(null)
    if (!form.name.trim()) {
      setFormError(t('teams.nameRequired'))
      return
    }
    if (!form.slug.trim()) {
      setFormError(t('teams.slugRequired'))
      return
    }
    createMutation.mutate({
      name: form.name.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || undefined,
    })
  }

  const teams = React.useMemo(
    () =>
      (data ?? []).map((team) => ({
        ...team,
        createdAt: formatDate(team.createdAt) || '-',
      })),
    [data],
  )

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            {t('teamsPage.title')}
          </h1>
          <p className="mt-1 text-body text-muted-foreground">{t('teamsPage.subtitle')}</p>
        </div>
        <TeamDialog
          open={createOpen}
          onOpenChange={handleOpenChange}
          name={form.name}
          setName={(v) => setForm((prev) => ({ ...prev, name: v }))}
          slug={form.slug}
          setSlug={(v) => setForm((prev) => ({ ...prev, slug: v }))}
          description={form.description}
          setDescription={(v) => setForm((prev) => ({ ...prev, description: v }))}
          formError={formError}
          onSubmit={(e) => {
            e.preventDefault()
            handleCreate()
          }}
          isPending={createMutation.isPending}
        />
      </header>

      <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-3">
        {teamTools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-label font-medium transition-colors hover:bg-accent"
          >
            <tool.icon className="h-4 w-4 shrink-0 text-primary" />
            <span>{tool.title}</span>
          </Link>
        ))}
      </div>

      <TeamsScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => router.back()}
      loading={isLoading}
      error={error ? (error as Error).message : null}
      teams={teams}
      onRefresh={() => {
        void refetch()
      }}
      onEnterTeam={(teamId) => router.push(`/teams/${teamId}`)}
      createOpen={createOpen}
      onCreateOpenChange={handleOpenChange}
      form={form}
      onFormChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
      formError={formError}
      creating={createMutation.isPending}
      onCreate={handleCreate}
      numColumns={3}
        hideHeader
        hideBackground
        hideActionRow
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
