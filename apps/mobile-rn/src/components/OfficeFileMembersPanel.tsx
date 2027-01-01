// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { EmptyState } from '@ihui/rn-app'
import { Button, Input } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'

type MemberRole = 'viewer' | 'editor' | 'manager'

type MemberRow = {
  id: string
  userId?: string
  username?: string
  nickname?: string
  role?: MemberRole | string
}

const ROLE_LABELS: Record<string, string> = {
  viewer: '查看者',
  editor: '编辑者',
  manager: '管理者',
}

const ROLE_ORDER: MemberRole[] = ['viewer', 'editor', 'manager']

function nextRole(role: string | undefined): MemberRole {
  const index = ROLE_ORDER.indexOf((role ?? 'viewer') as MemberRole)
  return ROLE_ORDER[(index + 1) % ROLE_ORDER.length] ?? 'viewer'
}

/**
 * RN 文件协作成员面板（2026-12-29 新增）。
 * 复用既有 `/api/files/:id/members` GET/POST/DELETE（POST 同用户名即改角色），
 * 与 Web file-share-panel 的 FileMembersSection 同一契约。
 */
export function OfficeFileMembersPanel({ fileId }: { fileId: string }) {
  const { resolvedTheme } = useTheme()
  const [members, setMembers] = useState<MemberRow[] | null>(null)
  const [username, setUsername] = useState('')
  const [role, setRole] = useState<MemberRole>('viewer')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await fetchApi<{ members?: MemberRow[] }>(
        `/api/files/${encodeURIComponent(fileId)}/members`,
      )
      if (!res.success) throw new Error(res.error || '加载协作成员失败')
      setMembers(res.data?.members ?? [])
    } catch (e) {
      setMembers([])
      setError(e instanceof Error ? e.message : '加载协作成员失败')
    }
  }, [fileId])

  useEffect(() => {
    void load()
  }, [load])

  const addMember = useCallback(async (): Promise<void> => {
    const name = username.trim()
    if (!name || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetchApi<{ member?: MemberRow }>(
        `/api/files/${encodeURIComponent(fileId)}/members`,
        { method: 'POST', body: JSON.stringify({ username: name, role }) },
      )
      if (!res.success) throw new Error(res.error || '添加成员失败')
      setUsername('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '添加成员失败')
    } finally {
      setBusy(false)
    }
  }, [busy, fileId, load, role, username])

  const changeRole = useCallback(
    async (member: MemberRow): Promise<void> => {
      if (busy || !member.username) return
      const next = nextRole(member.role)
      setBusy(true)
      setError('')
      try {
        const res = await fetchApi<{ member?: MemberRow }>(
          `/api/files/${encodeURIComponent(fileId)}/members`,
          { method: 'POST', body: JSON.stringify({ username: member.username, role: next }) },
        )
        if (!res.success) throw new Error(res.error || '修改角色失败')
        await load()
      } catch (e) {
        setError(e instanceof Error ? e.message : '修改角色失败')
      } finally {
        setBusy(false)
      }
    },
    [busy, fileId, load],
  )

  const removeMember = useCallback(
    async (memberId: string): Promise<void> => {
      if (busy) return
      setBusy(true)
      setError('')
      try {
        const res = await fetchApi<{ deleted?: boolean }>(
          `/api/files/${encodeURIComponent(fileId)}/members/${encodeURIComponent(memberId)}`,
          { method: 'DELETE' },
        )
        if (!res.success) throw new Error(res.error || '移除成员失败')
        await load()
      } catch (e) {
        setError(e instanceof Error ? e.message : '移除成员失败')
      } finally {
        setBusy(false)
      }
    },
    [busy, fileId, load],
  )

  return (
    <View
      className="mx-2 mb-2 gap-2 rounded-xl border border-line-container p-2"
      testID="office-members-panel"
    >
      {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
      {members === null ? (
        <Text className="text-xs text-muted-foreground">加载协作成员…</Text>
      ) : members.length === 0 ? (
        <EmptyState
          dense
          title="暂无协作成员"
          aiPrompt="我在文件协作成员面板看到暂无协作成员，请告诉我如何添加协作成员或检查文件权限。"
          colorScheme={resolvedTheme}
        />
      ) : (
        members.map((member) => (
          <View key={member.id} className="flex-row items-center gap-2">
            <Text className="flex-1 text-xs text-foreground" numberOfLines={1}>
              {member.nickname || member.username || member.userId || '成员'}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {ROLE_LABELS[member.role ?? 'viewer'] ?? member.role}
            </Text>
            <Button
              variant="ghost"
              size="auto"
              disabled={busy}
              onPress={() => void changeRole(member)}
            >
              <Text className="text-xs text-primary">改角色</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              disabled={busy}
              onPress={() => void removeMember(member.id)}
            >
              <Text className="text-xs text-destructive">移除</Text>
            </Button>
          </View>
        ))
      )}
      <View className="mt-2 flex-row flex-wrap items-center gap-2">
        <Input
          plain
          className="min-w-32 flex-1 rounded-md border border-line-container px-2 py-1 text-xs text-foreground"
          value={username}
          placeholder="输入用户名添加成员"
          onChangeText={setUsername}
        />
        {ROLE_ORDER.map((item) => (
          <Button key={item} variant="ghost" size="auto" onPress={() => setRole(item)}>
            <Text
              className={
                item === role
                  ? 'rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground'
                  : 'rounded-md border border-line-container px-2 py-1 text-xs text-muted-foreground'
              }
            >
              {ROLE_LABELS[item]}
            </Text>
          </Button>
        ))}
        <Button
          variant="ghost"
          size="auto"
          disabled={!username.trim() || busy}
          onPress={() => void addMember()}
        >
          <Text
            className={
              username.trim() && !busy ? 'text-xs text-primary' : 'text-xs text-muted-foreground'
            }
          >
            {busy ? '处理中…' : '添加'}
          </Text>
        </Button>
      </View>
    </View>
  )
}
