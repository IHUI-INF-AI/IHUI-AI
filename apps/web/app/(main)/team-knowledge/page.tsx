// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * D29 团队级知识引擎页 —— 共享屏 TeamKnowledgeScreen 的 Web 承载器。
 *
 * 2026-12-07 收编：空间列表与整页壳交给共享屏；web 独有的两块富面板（成员授权/撤权、
 * 条目筛选/编辑/修订历史）经屏的 renderMembers / renderItems 整段注入 —— 这两个槽
 * 的源码注释本来就写着「web 独有…整段注入」，所以这里不复制任何渲染逻辑。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { TeamKnowledgeScreen, type TeamKnowledgeSpaceView } from '@ihui/rn-app/pilot'
import {
  createKnowledgeSpace,
  listKnowledgeSpaces,
  type KnowledgeSpaceDTO,
} from '@ihui/api-client'
import { useTheme } from '@/hooks/use-theme'
import { confirmDialog } from '@/components/feedback'
import { SpaceMembersPanel } from './_components/SpaceMembersPanel'
import { KnowledgeItemList } from './_components/KnowledgeItemList'

const TEAM_STORAGE_KEY = 'ihui:team-knowledge:teamId'

export default function TeamKnowledgePage() {
  const t = useTranslations()
  const { resolvedTheme } = useTheme()

  const [teamId, setTeamId] = React.useState('')
  const [spaces, setSpaces] = React.useState<KnowledgeSpaceDTO[]>([])
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const saved = window.localStorage.getItem(TEAM_STORAGE_KEY)
    if (saved) setTeamId(saved)
  }, [])

  const load = React.useCallback(async (team: string) => {
    if (!team.trim()) return
    setLoading(true)
    setError(null)
    try {
      const data = await listKnowledgeSpaces({ teamId: team.trim() })
      setSpaces(data)
      setSelectedId((prev) =>
        prev && data.some((s) => s.id === prev) ? prev : (data[0]?.id ?? null),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleTeamChange = (value: string) => {
    setTeamId(value)
    window.localStorage.setItem(TEAM_STORAGE_KEY, value)
  }

  const spaceViews = React.useMemo<TeamKnowledgeSpaceView[]>(
    () =>
      spaces.map((s) => ({
        id: s.id,
        name: s.name,
        myRole: s.myRole,
        visibility: s.visibility,
      })),
    [spaces],
  )

  return (
    <TeamKnowledgeScreen
      t={t}
      teamId={teamId}
      onChangeTeamId={handleTeamChange}
      spaces={spaceViews}
      selectedSpaceId={selectedId ?? ''}
      onSelectSpace={setSelectedId}
      loading={loading}
      error={error}
      onSearch={() => void load(teamId)}
      onCreateSpace={async (values) => {
        try {
          const created = await createKnowledgeSpace({
            teamId: teamId.trim(),
            name: values.name.trim(),
            visibility: values.visibility === 'restricted' ? 'restricted' : 'team',
          })
          await load(teamId)
          setSelectedId(created.id)
        } catch (e) {
          setError(`${t('teamKnowledge.saveFailed')}:${(e as Error).message}`)
        }
      }}
      renderMembers={(spaceId) => {
        const space = spaces.find((s) => s.id === spaceId)
        return space ? <SpaceMembersPanel key={`members-${space.id}`} space={space} /> : null
      }}
      renderItems={(spaceId) => {
        const space = spaces.find((s) => s.id === spaceId)
        return space ? <KnowledgeItemList key={`items-${space.id}`} space={space} /> : null
      }}
      onConfirm={async (options) =>
        confirmDialog({
          title: options.title,
          content: options.message,
          variant: options.destructive ? 'danger' : 'default',
        })
      }
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
