// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * D29 团队级知识引擎屏(mobile-rn 宿主壳)。
 *
 * 展示层全部来自共享屏 `@ihui/rn-app/features/team-knowledge/TeamKnowledgeScreen`
 * (与 Web 端 /team-knowledge 同一份实现)。本文件只保留平台专属:
 * - 取数:listKnowledgeSpaces / listKnowledgeSpaceMembers / listKnowledgeSpaceItems /
 *   createKnowledgeSpace / createKnowledgeSpaceItem / setKnowledgeItemStatus
 *   (这组端点在失败时 throw,共享屏内部已 try/catch 落行内错误,宿主只管把错往上抛)
 * - teamId 落 AsyncStorage,冷启回填
 * - 新建空间 / 新建条目 / 发布归档的**表单状态与校验全在共享屏**,宿主只实现提交
 * - 发布/归档二次确认走原生 appAlert
 * - 导航壳 NavChrome + NavBar
 *
 * Web 端的成员授权/撤权、条目编辑/历史是富面板,走共享屏的 renderMembers /
 * renderItems 注入位;RN 侧不传,共享屏渲染默认只读列表 —— 这是刻意保留的平台差异,
 * 不是能力缺失。
 */
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  TeamKnowledgeScreen as SharedTeamKnowledgeScreen,
  type TeamKnowledgeConfirmOptions,
  type TeamKnowledgeCreateItemValues,
  type TeamKnowledgeCreateSpaceValues,
  type TeamKnowledgeItemView,
  type TeamKnowledgeKind,
} from '@ihui/rn-app/features/team-knowledge/TeamKnowledgeScreen'
import {
  createKnowledgeSpace,
  createKnowledgeSpaceItem,
  listKnowledgeSpaceItems,
  listKnowledgeSpaceMembers,
  listKnowledgeSpaces,
  setKnowledgeItemStatus,
  type KnowledgeItemDTO,
  type KnowledgeSpaceDTO,
  type KnowledgeSpaceMemberDTO,
} from '@ihui/api-client/endpoints/team-knowledge'
import { appAlert } from '../components/BottomPops'
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'

const TEAM_ID_KEY = 'ihui:team-knowledge:teamId'

export function TeamKnowledgeScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [teamId, setTeamId] = useState('')
  const [spaces, setSpaces] = useState<KnowledgeSpaceDTO[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [members, setMembers] = useState<KnowledgeSpaceMemberDTO[]>([])
  const [items, setItems] = useState<KnowledgeItemDTO[]>([])
  const [kind, setKind] = useState<TeamKnowledgeKind | ''>('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    void (async () => {
      const saved = await AsyncStorage.getItem(TEAM_ID_KEY)
      if (saved) setTeamId(saved)
    })()
  }, [])

  /** 空间下钻:条目 + 成员并行取;失败直接抛给共享屏 */
  const loadItems = useCallback(async (spaceId: string, k: TeamKnowledgeKind | '') => {
    const [rows, memberRows] = await Promise.all([
      listKnowledgeSpaceItems(spaceId, k ? { kind: k } : {}),
      listKnowledgeSpaceMembers(spaceId),
    ])
    setItems(rows)
    setMembers(memberRows)
  }, [])

  /** 按团队取空间列表;选中项失效时回退到首个空间 */
  const onSearch = useCallback(async () => {
    const team = teamId.trim()
    if (!team) return
    void AsyncStorage.setItem(TEAM_ID_KEY, team).catch(() => {})
    setLoading(true)
    try {
      const rows = await listKnowledgeSpaces({ teamId: team })
      setSpaces(rows)
      const nextId =
        selectedId && rows.some((s) => s.id === selectedId) ? selectedId : (rows[0]?.id ?? '')
      setSelectedId(nextId)
      if (nextId) await loadItems(nextId, kind)
      else {
        setItems([])
        setMembers([])
      }
    } finally {
      setLoading(false)
    }
  }, [kind, loadItems, selectedId, teamId])

  const onRefresh = useCallback(async () => {
    await onSearch()
  }, [onSearch])

  const onSelectSpace = useCallback(
    (id: string) => {
      setSelectedId(id)
      void loadItems(id, kind)
    },
    [kind, loadItems],
  )

  const onSelectKind = useCallback(
    (k: TeamKnowledgeKind | '') => {
      setKind(k)
      if (selectedId) void loadItems(selectedId, k)
    },
    [loadItems, selectedId],
  )

  /** 共享屏已判空名,这里只提交 + 刷新;失败抛回让行内 error 显示 */
  const onCreateSpace = useCallback(
    async (values: TeamKnowledgeCreateSpaceValues) => {
      await createKnowledgeSpace({
        teamId: teamId.trim(),
        name: values.name,
        visibility: values.visibility,
      })
      await onSearch()
    },
    [onSearch, teamId],
  )

  /**
   * 条目正文按 Web ItemEditDialog 的形状提交:content = { text } 且同时给 plainText;
   * kind 固定 memory(共享屏默认表单只建 memory 条目)。
   */
  const onCreateItem = useCallback(
    async (values: TeamKnowledgeCreateItemValues) => {
      if (!selectedId) return
      await createKnowledgeSpaceItem(selectedId, {
        kind: 'memory',
        title: values.title,
        content: { text: values.text },
        plainText: values.text,
        tags: [],
      })
      await loadItems(selectedId, kind)
    },
    [kind, loadItems, selectedId],
  )

  const onSetItemStatus = useCallback(
    async (item: TeamKnowledgeItemView, status: 'published' | 'archived') => {
      await setKnowledgeItemStatus(item.id, { status })
      if (selectedId) await loadItems(selectedId, kind)
    },
    [kind, loadItems, selectedId],
  )

  const onConfirm = useCallback(
    (options: TeamKnowledgeConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        appAlert(options.title, options.message, [
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
          {
            text: t('common.confirm'),
            style: options.destructive ? 'destructive' : 'default',
            onPress: () => resolve(true),
          },
        ])
      }),
    [t],
  )

  return (
    <View className={`flex-1 ${resolvedTheme === 'dark' ? 'bg-neutral-950' : 'bg-neutral-50'}`}>
      <NavChrome>
        <NavBar title={t('teamKnowledge.title')} />
      </NavChrome>

      <SharedTeamKnowledgeScreen
        t={t}
        colorScheme={resolvedTheme}
        teamId={teamId}
        onChangeTeamId={setTeamId}
        spaces={spaces.map((s) => ({
          id: s.id,
          name: s.name,
          myRole: s.myRole,
          visibility: s.visibility,
        }))}
        selectedSpaceId={selectedId}
        onSelectSpace={onSelectSpace}
        members={members.map((m) => ({ userId: m.userId, role: m.role }))}
        items={items.map((i) => ({
          id: i.id,
          kind: i.kind,
          title: i.title,
          plainText: i.plainText,
          status: i.status,
          revision: i.revision,
          tags: i.tags,
        }))}
        kind={kind}
        onSelectKind={onSelectKind}
        loading={loading}
        onSearch={onSearch}
        onRefresh={onRefresh}
        onCreateSpace={onCreateSpace}
        onCreateItem={onCreateItem}
        onSetItemStatus={onSetItemStatus}
        onConfirm={onConfirm}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
