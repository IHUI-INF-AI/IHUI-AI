// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import { EduNotesScreen as SharedEduNotesScreen, type EduNoteItem } from '@ihui/rn-app'
import { apiFailureToText } from '@ihui/shared/utils'

import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 后端 GET /api/edu/notes 的行形状（createdAt 是 ISO 串，屏要的是端侧格式化后的文本） */
interface NoteRaw {
  id: string
  title: string
  content: string
  courseName?: string
  createdAt: string
  isPublic?: boolean
}

const PAGE_HINT = 300

/**
 * 教育域笔记列表（mobile-rn 宿主）—— 承载 web `/edu/notes`。
 *
 * 版面（搜索井 / 卡片网格 / 空态 / 错误态 / 未登录提示）全部由共享屏
 * `@ihui/rn-app` 的 EduNotesScreen 输出；本文件只留取数与导航两件事：
 * - `GET /api/edu/notes?search=` → `{ list }`，搜索端侧防抖 300ms；
 * - `DELETE /api/edu/notes/:id` → 成功后重取当前关键词的列表。
 * 日期在端侧按当前 locale 用 Intl 格式化后交给共享屏（与 web 同一套参数）。
 */
export function EduNotesScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const { user } = useAuth()
  const navigation = useNavigation<NavigationProp>()

  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [rows, setRows] = useState<NoteRaw[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), PAGE_HINT)
    return () => clearTimeout(tm)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const qs = debounced ? `?search=${encodeURIComponent(debounced)}` : ''
    const res = await fetchApi<{ list: NoteRaw[] }>(`/api/edu/notes${qs}`)
    if (res.success) {
      setRows(res.data?.list ?? [])
      setError('')
    } else {
      setRows([])
      setError(apiFailureToText(res, t('common.error')))
    }
    setLoading(false)
  }, [debounced, t])

  useEffect(() => {
    if (!user) {
      setRows([])
      setLoading(false)
      setError('')
      return
    }
    void load()
  }, [user, load])

  const onDelete = useCallback(
    async (id: string) => {
      setDeleting(true)
      const res = await fetchApi(`/api/edu/notes/${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.success) setError(apiFailureToText(res, t('common.error')))
      else await load()
      setDeleting(false)
    },
    [load, t],
  )

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )

  const notes = useMemo<EduNoteItem[]>(
    () =>
      rows.map((n) => {
        const d = new Date(n.createdAt)
        return {
          id: n.id,
          title: n.title,
          content: n.content,
          courseName: n.courseName,
          createdAt: Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d),
          isPublic: n.isPublic,
        }
      }),
    [rows, dateFmt],
  )

  return (
    <SharedEduNotesScreen
      t={t}
      colorScheme={resolvedTheme}
      query={search}
      onQueryChange={setSearch}
      notes={notes}
      loading={loading}
      error={error}
      authed={Boolean(user)}
      loginHint={t('eduNotesPage.loginHint')}
      onDelete={(id) => void onDelete(id)}
      deleting={deleting}
      onRetry={() => void load()}
      onBack={() => navigation.goBack()}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
