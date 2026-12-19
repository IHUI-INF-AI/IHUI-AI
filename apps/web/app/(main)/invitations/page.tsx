// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { InvitationsScreen } from '@ihui/rn-app/pilot'

interface Invitation {
  id: string
  code: string
  rewardInviter: number
  rewardInvitee: number
  status: 'unused' | 'used' | 'expired'
  expiresAt: string
}
interface Invitee {
  invitationId: string
  inviteeNickname: string | null
  inviteeEmail: string | null
  status: string
  rewardInviter: number
  rewardInvitee: number
  usedAt: string | null
  createdAt: string
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * 邀请奖励承载器:两段取数(邀请码 / 被邀请人)+ 生成 + 复制,渲染体走共享屏 InvitationsScreen。
 * 屏要的是预格式化行视图(rewardText / expiresText / registeredText),这里按 Web 原页同一套
 * Intl.DateTimeFormat 参数与文案模板拼好再交给屏;复制走 navigator.clipboard(屏回调 id,code)。
 */
export default function InvitationsPage() {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations()
  const qc = useQueryClient()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const codesQ = useQuery({
    queryKey: ['invitations'],
    queryFn: () => apiOrThrow<{ list: Invitation[] }>('/api/invitations').then((d) => d.list ?? []),
    enabled: allow,
  })
  const inviteesQ = useQuery({
    queryKey: ['invitations', 'invitees'],
    queryFn: () =>
      apiOrThrow<{ list: Invitee[] }>('/api/invitations/invitees').then((d) => d.list ?? []),
    enabled: allow,
  })

  const genMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ invitation: Invitation }>('/api/invitations', { method: 'POST' }).then(
        (d) => d.invitation,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations'] }),
  })

  const [copiedId, setCopiedId] = useState<string | null>(null)

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )
  const fmt = useCallback(
    (v?: string | null) => {
      if (!v) return '-'
      const d = new Date(v)
      return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
    },
    [dateFmt],
  )

  const codes = useMemo(
    () =>
      (codesQ.data ?? []).map((c) => ({
        id: c.id,
        code: c.code,
        status: c.status,
        rewardText: t('invitations.rewardValue', {
          inviter: c.rewardInviter,
          invitee: c.rewardInvitee,
        }),
        expiresText: `${t('invitations.expiresAt')}: ${fmt(c.expiresAt)}`,
      })),
    [codesQ.data, t, fmt],
  )

  const invitees = useMemo(
    () =>
      (inviteesQ.data ?? []).map((u) => ({
        id: u.invitationId,
        name: u.inviteeNickname ?? u.inviteeEmail ?? '-',
        registeredText: fmt(u.usedAt ?? u.createdAt),
        rewardText: String(u.rewardInvitee),
      })),
    [inviteesQ.data, fmt],
  )

  const handleCopy = useCallback(async (id: string, code: string) => {
    const ok = await copyTextToClipboard(code)
    if (!ok) {
      setCopiedId(null)
      return
    }
    setCopiedId(id)
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1500)
  }, [])

  const onBack = useCallback(() => router.back(), [router])

  return (
    <InvitationsScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={onBack}
      loginRequiredText={allow ? '' : '请先登录后查看邀请奖励'}
      generating={genMut.isPending}
      generateError={genMut.isError ? messageOf(genMut.error) : null}
      onGenerate={() => genMut.mutate()}
      codesLoading={allow && codesQ.isLoading}
      codesError={codesQ.error ? messageOf(codesQ.error) : null}
      codes={codes}
      copiedId={copiedId}
      onCopy={handleCopy}
      inviteesLoading={allow && inviteesQ.isLoading}
      inviteesError={inviteesQ.error ? messageOf(inviteesQ.error) : null}
      invitees={invitees}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
