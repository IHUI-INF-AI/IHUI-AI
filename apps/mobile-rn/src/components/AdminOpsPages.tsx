// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 运维/系统类后台页原生实现：任务详情、IM 渠道、定向通知、角色用户、IP 信誉、登录日志、税务会话、站点地图、无权限页。 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import {
  blockIp,
  fetchApi,
  fetchImAdapters,
  fetchImMessages,
  fetchImPlatforms,
  fetchImStatus,
  getCrewSession,
  getIpReputation,
  listCrewRunArtifacts,
  listCrewSessionMessages,
  listCrewSessionTasks,
  sendImMessage,
  unblockIp,
  upsertImAdapter,
} from '@ihui/api-client'
import { EmptyState, SearchInput } from '@ihui/rn-app'
import { rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import {
  ActionButton,
  ActionRow,
  CardBox,
  FieldLine,
  InputInline,
  LabeledInput,
  LoadingLine,
  Notice,
  PageTitle,
  SegChips,
  asList,
  fmtDate,
  str,
  useAdminUi,
  type AdminPageProps,
} from './admin-extra-ui'
import { ADMIN_PAGES } from '../screens/admin-pages.generated'

type Row = Record<string, unknown>

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchApi<T>(path, init)
  if (!res.success) throw new Error(res.error || '请求失败')
  return res.data as T
}

function rowsOf(data: unknown): Row[] {
  const box = data as { list?: unknown; items?: unknown; total?: unknown } | null
  return asList(box?.list ?? box?.items ?? data)
}

/* ==================== Crew 任务详情 ==================== */

export function AdminCrewDetail({ colorScheme, params, query }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [id, setId] = useState(params.id ?? query.id ?? '')
  const [session, setSession] = useState<Row | null>(null)
  const [tasks, setTasks] = useState<Row[]>([])
  const [messages, setMessages] = useState<Row[]>([])
  const [artifacts, setArtifacts] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const sid = id.trim()
    if (!sid) return setError('请填写任务会话 ID')
    setLoading(true)
    setError('')
    try {
      const [sess, t, m, a] = await Promise.all([
        getCrewSession(sid),
        listCrewSessionTasks(sid),
        listCrewSessionMessages(sid),
        listCrewRunArtifacts(sid),
      ])
      setSession((sess ?? {}) as unknown as Row)
      setTasks(asList(t))
      setMessages(asList(m))
      setArtifacts(asList(a))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setSession(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (id.trim()) void load()
  }, [id, load])

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="智能体团队任务详情" subtitle="查看会话、子任务、消息与产物" />
        <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
          <InputInline
            tk={tk}
            value={id}
            onChangeText={setId}
            placeholder="会话 ID"
            onSubmitEditing={() => void load()}
          />
          <ActionButton label="加载" loading={loading} onPress={() => void load()} />
        </View>
        <Notice tk={tk} text={error} />
        {loading ? <LoadingLine tk={tk} /> : null}
        {session ? (
          <>
            <FieldLine tk={tk} label="标题" value={str(session.title)} />
            <FieldLine
              tk={tk}
              label="用户 / 状态"
              value={`${str(session.userId)} · ${str(session.status)}`}
            />
            <FieldLine
              tk={tk}
              label="创建 / 完成"
              value={`${fmtDate(session.createdAt)} · ${fmtDate(session.completedAt)}`}
            />
            <FieldLine tk={tk} label="输入" value={str(session.inputMessage)} />
            <FieldLine tk={tk} label="输出" value={str(session.outputMessage)} />
          </>
        ) : null}
      </CardBox>
      {session ? (
        <>
          <CardBox tk={tk} card={card}>
            <PageTitle tk={tk} title="子任务" subtitle={`共 ${tasks.length} 条`} />
            {tasks.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                dense
                askAiLabel={false}
                title="暂无子任务"
                desc="刷新或稍后再看"
              />
            ) : (
              tasks.map((t, i) => (
                <View key={String(t.id ?? i)} style={{ gap: rnSpacing.xs }}>
                  <FieldLine
                    tk={tk}
                    label={`#${str(t.taskIndex)} · ${str(t.agentRole)} · ${str(t.status)}`}
                    value={str(t.description)}
                  />
                  <FieldLine
                    tk={tk}
                    label="起止"
                    value={`${fmtDate(t.startedAt)} → ${fmtDate(t.completedAt)}`}
                  />
                  <Notice tk={tk} tone="muted" text={str(t.outputData ?? t.errorMessage ?? '')} />
                </View>
              ))
            )}
          </CardBox>
          <CardBox tk={tk} card={card}>
            <PageTitle tk={tk} title="消息记录" subtitle={`共 ${messages.length} 条`} />
            {messages.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                dense
                askAiLabel={false}
                title="暂无消息"
                desc="智能体产出消息后会出现在这里"
              />
            ) : (
              messages.map((m, i) => (
                <FieldLine
                  key={String(m.id ?? i)}
                  tk={tk}
                  label={`${str(m.role ?? m.sender ?? '消息')} · ${fmtDate(m.createdAt)}`}
                  value={str(m.content ?? m.message ?? m.text)}
                />
              ))
            )}
          </CardBox>
          <CardBox tk={tk} card={card}>
            <PageTitle tk={tk} title="运行产物" subtitle={`共 ${artifacts.length} 个`} />
            {artifacts.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                dense
                askAiLabel={false}
                title="暂无产物"
                desc="任务完成后会列出产物"
              />
            ) : (
              artifacts.map((a, i) => (
                <FieldLine
                  key={String(a.id ?? i)}
                  tk={tk}
                  label={str(a.name ?? a.fileName ?? a.id)}
                  value={str(a.path ?? a.url ?? a.summary ?? a)}
                />
              ))
            )}
          </CardBox>
        </>
      ) : null}
    </>
  )
}

/* ==================== IM 渠道 ==================== */

const IM_FIELDS: readonly { key: string; label: string }[] = [
  { key: 'webhookSecret', label: 'Webhook 密钥' },
  { key: 'botToken', label: '机器人 Token' },
  { key: 'appId', label: 'App ID' },
  { key: 'appSecret', label: 'App Secret' },
  { key: 'callbackUrl', label: '回调地址' },
]

export function AdminImChannels({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [platforms, setPlatforms] = useState<Row[]>([])
  const [adapters, setAdapters] = useState<Row[]>([])
  const [statuses, setStatuses] = useState<Row[]>([])
  const [messages, setMessages] = useState<Row[]>([])
  const [platform, setPlatform] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [enabled, setEnabled] = useState(true)
  const [useLarkCli, setUseLarkCli] = useState(false)
  const [testChatId, setTestChatId] = useState('test')
  const [testText, setTestText] = useState('ping')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [p, a, s, msgs] = await Promise.all([
        fetchImPlatforms(),
        fetchImAdapters(),
        fetchImStatus(),
        fetchImMessages({ limit: 20, offset: 0 }),
      ])
      setPlatforms(asList(p))
      setAdapters(asList(a))
      setStatuses(asList(s))
      setMessages(asList(msgs.items))
      setPlatform((prev) => prev || String((asList(p)[0] as Row | undefined)?.platform ?? ''))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const currentAdapter = useMemo(
    () => adapters.find((a) => String(a.platform) === platform) ?? null,
    [adapters, platform],
  )

  const pickPlatform = (value: string) => {
    setPlatform(value)
    const a = adapters.find((x) => String(x.platform) === value)
    if (a) {
      setEnabled(Boolean(a.enabled))
      setUseLarkCli(Boolean(a.useLarkCli))
      const next: Record<string, string> = {}
      for (const f of IM_FIELDS) next[f.key] = a[f.key] ? String(a[f.key]) : ''
      setFields(next)
    } else {
      setEnabled(true)
      setUseLarkCli(false)
      setFields({})
    }
  }

  const save = async () => {
    if (!platform) return setError('请先选择平台')
    setBusy('save')
    setError('')
    setOkText('')
    try {
      const input: Record<string, unknown> = { platform, enabled, useLarkCli }
      for (const f of IM_FIELDS) {
        const v = (fields[f.key] ?? '').trim()
        if (v) input[f.key] = v
      }
      await upsertImAdapter(input as unknown as Parameters<typeof upsertImAdapter>[0])
      setOkText('适配器配置已保存')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  const sendTest = async () => {
    if (!platform) return setError('请先选择平台')
    if (!testChatId.trim()) return setError('请填写测试会话 ID')
    setBusy('send')
    setError('')
    setOkText('')
    try {
      const result = await sendImMessage({
        platform: platform as Parameters<typeof sendImMessage>[0]['platform'],
        chatId: testChatId.trim(),
        text: testText.trim(),
        messageType: 'text',
      })
      if (!result.sent) throw new Error(result.error || '发送失败')
      setOkText('测试消息已发送')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '发送失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="IM 渠道管理" subtitle="配置渠道适配器、查看连接状态与测试收发" />
        <SegChips
          tk={tk}
          value={platform}
          options={platforms.map((p) => ({
            value: String(p.platform ?? ''),
            label: String(p.displayName ?? p.platform ?? ''),
          }))}
          onChange={pickPlatform}
        />
        {loading ? <LoadingLine tk={tk} /> : null}
        <ActionRow>
          <ActionButton
            label={currentAdapter ? '保存适配器' : '新增适配器'}
            loading={busy === 'save'}
            onPress={() => void save()}
          />
          <ActionButton label="刷新" variant="outline" onPress={() => void load()} />
        </ActionRow>
        <ActionButton
          label={enabled ? '适配器已启用：点击停用' : '适配器已停用：点击启用'}
          variant="outline"
          onPress={() => setEnabled((v) => !v)}
        />
        <ActionButton
          label={useLarkCli ? '已开启 Lark CLI：点击关闭' : 'Lark CLI：点击开启'}
          variant="outline"
          onPress={() => setUseLarkCli((v) => !v)}
        />
        {IM_FIELDS.map((f) => (
          <LabeledInput
            key={f.key}
            tk={tk}
            label={f.label}
            value={fields[f.key] ?? ''}
            onChangeText={(v) => setFields((prev) => ({ ...prev, [f.key]: v }))}
            placeholder={f.label}
          />
        ))}
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="测试发送" subtitle="指定会话 ID 发送一条文本消息" />
        <LabeledInput
          tk={tk}
          label="会话 ID"
          value={testChatId}
          onChangeText={setTestChatId}
          placeholder="test"
        />
        <LabeledInput
          tk={tk}
          label="消息文本"
          value={testText}
          onChangeText={setTestText}
          placeholder="ping"
        />
        <ActionButton
          label="发送测试消息"
          loading={busy === 'send'}
          onPress={() => void sendTest()}
        />
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="平台状态" subtitle={`共 ${statuses.length} 个平台`} />
        {statuses.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无状态"
            desc="配置适配器后可查看连接状态"
          />
        ) : (
          statuses.map((s, i) => (
            <FieldLine
              key={String(s.platform ?? i)}
              tk={tk}
              label={str(s.platform)}
              value={`启用 ${s.enabled ? '是' : '否'} · 已连接 ${s.connected ? '是' : '否'}${s.lastError ? ` · ${str(s.lastError)}` : ''}`}
            />
          ))
        )}
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="最近消息" subtitle={`共 ${messages.length} 条`} />
        {messages.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无消息"
            desc="收发消息后会显示在这里"
          />
        ) : (
          messages.map((m, i) => (
            <FieldLine
              key={String(m.id ?? i)}
              tk={tk}
              label={`${str(m.platform)} · ${str(m.direction)} · ${fmtDate(m.createdAt)}`}
              value={str(m.text ?? m.content ?? m.message)}
            />
          ))
        )}
      </CardBox>
    </>
  )
}

/* ==================== 定向通知 ==================== */

const NOTIFY_CHANNELS = [
  { value: 'in_app', label: '站内信' },
  { value: 'email', label: '邮件' },
  { value: 'sms', label: '短信' },
] as const

const NOTIFY_MSG_TYPES = ['system', 'order', 'project', 'comment', 'mention', 'follow'] as const

export function AdminNotificationDispatch({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [mode, setMode] = useState<'userIds' | 'roleFilter'>('userIds')
  const [targetText, setTargetText] = useState('')
  const [channels, setChannels] = useState<string[]>(['in_app'])
  const [msgType, setMsgType] = useState('system')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Row | null>(null)

  const toggleChannel = (ch: string) =>
    setChannels((prev) => (prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]))

  const send = async () => {
    if (!title.trim()) return setError('请填写标题')
    if (!content.trim()) return setError('请填写内容')
    if (channels.length === 0) return setError('至少选择一个通知渠道')
    const targets = targetText
      .split(/[\n,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (targets.length === 0) return setError('请填写目标用户 ID 或角色过滤')
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const body =
        mode === 'userIds'
          ? { userIds: targets, roleFilter: null }
          : { userIds: null, roleFilter: targets }
      const data = await apiJson<Row>('/api/admin/notifications/send-targeted', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          ...body,
          channels,
          msgType,
        }),
      })
      setResult(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : '发送失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="定向通知" subtitle="按用户 ID 或角色筛选发送站内信 / 邮件 / 短信" />
      <LabeledInput
        tk={tk}
        label="通知标题"
        value={title}
        onChangeText={setTitle}
        placeholder="标题"
      />
      <LabeledInput
        tk={tk}
        label="通知内容"
        value={content}
        onChangeText={setContent}
        placeholder="正文内容"
        multiline
      />
      <SegChips
        tk={tk}
        value={mode}
        options={[
          { value: 'userIds', label: '指定用户' },
          { value: 'roleFilter', label: '按角色' },
        ]}
        onChange={(v) => {
          setMode(v)
          setTargetText('')
        }}
      />
      <LabeledInput
        tk={tk}
        label={mode === 'userIds' ? '用户 ID（逗号/换行分隔）' : '角色标识（逗号/换行分隔）'}
        value={targetText}
        onChangeText={setTargetText}
        placeholder={mode === 'userIds' ? 'uid1,uid2' : 'admin,teacher'}
        multiline
      />
      <PageTitle tk={tk} title="发送渠道" />
      <SegChips
        tk={tk}
        value={channels[0] ?? 'in_app'}
        options={NOTIFY_CHANNELS.map((c) => ({
          value: c.value,
          label: `${channels.includes(c.value) ? '✓ ' : ''}${c.label}`,
        }))}
        onChange={(v) => toggleChannel(v)}
      />
      <SegChips
        tk={tk}
        value={msgType}
        options={NOTIFY_MSG_TYPES.map((t) => ({ value: t, label: t }))}
        onChange={setMsgType}
      />
      <Notice tk={tk} text={error} />
      <ActionRow>
        <ActionButton label="发送通知" loading={busy} onPress={() => void send()} />
      </ActionRow>
      {result ? (
        <View style={{ gap: rnSpacing.xs }}>
          <PageTitle tk={tk} title="发送结果" />
          <FieldLine tk={tk} label="结果" value={JSON.stringify(result)} />
        </View>
      ) : null}
    </CardBox>
  )
}

/* ==================== 角色用户授权 ==================== */

interface RoleLite {
  id: string
  name?: string
  displayName?: string
}

export function AdminRoleUsers({ colorScheme, params, query, rawRoute, pageKey }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const isSelect = (pageKey ?? rawRoute ?? '').includes('roles/select-user')
  const [roles, setRoles] = useState<RoleLite[]>([])
  const [roleId, setRoleId] = useState(query.roleId ?? params.roleId ?? '')
  const [rows, setRows] = useState<Row[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const loadRoles = useCallback(async () => {
    try {
      const data = await apiJson<unknown>('/api/roles')
      const list = rowsOf(data).map((r) => ({
        id: String(r.id ?? ''),
        name: String(r.name ?? ''),
        displayName: String(r.displayName ?? r.name ?? r.id ?? ''),
      }))
      const clean = list.filter((r) => r.id)
      setRoles(clean)
      setRoleId((prev) => prev || clean[0]?.id || '')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载角色失败')
    }
  }, [])

  const loadUsers = useCallback(async () => {
    const rid = roleId.trim()
    if (!rid) return
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams({ roleId: rid, page: '1', pageSize: '20' })
      if (keyword.trim()) {
        if (isSelect) qs.set('userName', keyword.trim())
        else qs.set('username', keyword.trim())
      }
      const path = isSelect
        ? `/api/admin/roles/${encodeURIComponent(rid)}/unallocated-users?${qs.toString()}`
        : `/api/admin/roles/${encodeURIComponent(rid)}/users?${qs.toString()}`
      const data = await apiJson<unknown>(path)
      setRows(rowsOf(data))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载用户失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [isSelect, keyword, roleId])

  useEffect(() => {
    void loadRoles()
  }, [loadRoles])

  useEffect(() => {
    if (roleId) void loadUsers()
  }, [roleId, loadUsers])

  const grant = async (uid: string) => {
    setBusy(`grant-${uid}`)
    setError('')
    setOkText('')
    try {
      await apiJson(`/api/admin/roles/${encodeURIComponent(roleId)}/users`, {
        method: 'POST',
        body: JSON.stringify({ userIds: [uid] }),
      })
      setOkText('已授权')
      await loadUsers()
    } catch (e) {
      setError(e instanceof Error ? e.message : '授权失败')
    } finally {
      setBusy('')
    }
  }

  const revoke = async (uid: string) => {
    setBusy(`revoke-${uid}`)
    setError('')
    setOkText('')
    try {
      await apiJson(
        `/api/admin/roles/${encodeURIComponent(roleId)}/users/${encodeURIComponent(uid)}`,
        { method: 'DELETE' },
      )
      setOkText('已取消授权')
      await loadUsers()
    } catch (e) {
      setError(e instanceof Error ? e.message : '取消授权失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle
        tk={tk}
        title={isSelect ? '选择用户并授权角色' : '角色已授权用户'}
        subtitle={isSelect ? '从尚未分配该角色的用户中选择授权' : '查看并移除该角色下的用户'}
      />
      <SegChips
        tk={tk}
        value={roleId}
        options={roles.map((r) => ({ value: r.id, label: r.displayName || r.name || r.id }))}
        onChange={setRoleId}
      />
      <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
        <SearchInput
          colorScheme={colorScheme}
          value={keyword}
          onChangeText={setKeyword}
          placeholder="按用户名 / 手机搜索"
          accessibilityLabel="按用户名 / 手机搜索"
          onSubmit={() => void loadUsers()}
          containerStyle={{ flex: 1 }}
        />
        <ActionButton label="搜索" variant="outline" onPress={() => void loadUsers()} />
      </View>
      <Notice tk={tk} text={error} />
      <Notice tk={tk} tone="ok" text={okText} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : rows.length === 0 ? (
        <EmptyState
          colorScheme={colorScheme}
          dense
          askAiLabel={false}
          title={isSelect ? '没有可分配用户' : '该角色暂无用户'}
          desc="可切换角色或修改搜索条件"
        />
      ) : (
        rows.map((u) => {
          const uid = String(u.id ?? '')
          return (
            <View key={uid} style={{ gap: rnSpacing.xs }}>
              <FieldLine
                tk={tk}
                label={str(u.nickname ?? u.nickName ?? u.userName ?? u.username)}
                value={`${str(u.username ?? u.userName)} · ${str(u.phone ?? u.phonenumber)} · ${str(u.email)}`}
              />
              <ActionRow>
                {isSelect ? (
                  <ActionButton
                    label="授权此角色"
                    loading={busy === `grant-${uid}`}
                    onPress={() => void grant(uid)}
                  />
                ) : (
                  <ActionButton
                    label="取消授权"
                    variant="destructive"
                    loading={busy === `revoke-${uid}`}
                    onPress={() => void revoke(uid)}
                  />
                )}
              </ActionRow>
            </View>
          )
        })
      )}
    </CardBox>
  )
}

/* ==================== IP 信誉 ==================== */

const IP_RE = /^(\d{1,3}\.){3}\d{1,3}$/
const DURATIONS = [
  { value: '3600', label: '1 小时' },
  { value: '21600', label: '6 小时' },
  { value: '86400', label: '1 天' },
  { value: '604800', label: '7 天' },
  { value: '2592000', label: '30 天' },
]

export function AdminIpReputation({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [ip, setIp] = useState('')
  const [result, setResult] = useState<{ score: number; source: string; reasons: string[] } | null>(
    null,
  )
  const [duration, setDuration] = useState('3600')
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const check = async () => {
    const clean = ip.trim()
    if (!IP_RE.test(clean)) return setError('请输入合法的 IPv4 地址')
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await getIpReputation(clean)
      if (!res.success) throw new Error(res.error || '查询失败')
      setResult(res.data ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '查询失败')
    } finally {
      setLoading(false)
    }
  }

  const block = async () => {
    const clean = ip.trim()
    if (!IP_RE.test(clean)) return setError('请输入合法的 IPv4 地址')
    setBusy('block')
    setError('')
    setOkText('')
    try {
      const res = await blockIp({
        ip: clean,
        duration: Number(duration),
        reason: reason.trim() || undefined,
      })
      if (!res.success) throw new Error(res.error || '封禁失败')
      setOkText('IP 已封禁')
      await check()
    } catch (e) {
      setError(e instanceof Error ? e.message : '封禁失败')
    } finally {
      setBusy('')
    }
  }

  const unblock = async () => {
    const clean = ip.trim()
    if (!IP_RE.test(clean)) return setError('请输入合法的 IPv4 地址')
    setBusy('unblock')
    setError('')
    setOkText('')
    try {
      const res = await unblockIp(clean)
      if (!res.success) throw new Error(res.error || '解封失败')
      setOkText('IP 已解封')
      await check()
    } catch (e) {
      setError(e instanceof Error ? e.message : '解封失败')
    } finally {
      setBusy('')
    }
  }

  const riskLabel = (score: number) => {
    if (score >= 80) return '极高风险'
    if (score >= 50) return '高风险'
    if (score >= 20) return '中风险'
    return '低风险'
  }

  const blocked = result?.reasons.includes('blacklisted') ?? false

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="IP 信誉与封禁" subtitle="查询 IP 风险评分，支持临时封禁与解封" />
      <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
        <InputInline
          tk={tk}
          value={ip}
          onChangeText={setIp}
          placeholder="如 1.2.3.4"
          onSubmitEditing={() => void check()}
        />
        <ActionButton label="查询" loading={loading} onPress={() => void check()} />
      </View>
      <Notice tk={tk} text={error} />
      <Notice tk={tk} tone="ok" text={okText} />
      {result ? (
        <>
          <FieldLine
            tk={tk}
            label="风险评分"
            value={`${result.score} 分（${riskLabel(result.score)}）`}
          />
          <FieldLine
            tk={tk}
            label="数据来源"
            value={result.source === 'cache' ? '缓存' : '实时查询'}
          />
          <FieldLine
            tk={tk}
            label="判定原因"
            value={result.reasons.length > 0 ? result.reasons.join('、') : '无'}
          />
          <FieldLine tk={tk} label="封禁状态" value={blocked ? '当前已封禁' : '当前未封禁'} />
        </>
      ) : null}
      <PageTitle tk={tk} title="封禁设置" />
      <SegChips tk={tk} value={duration} options={DURATIONS} onChange={setDuration} />
      <LabeledInput
        tk={tk}
        label="封禁原因（可选）"
        value={reason}
        onChangeText={setReason}
        placeholder="如：批量恶意请求"
      />
      <ActionRow>
        <ActionButton
          label="封禁此 IP"
          variant="destructive"
          loading={busy === 'block'}
          onPress={() => void block()}
        />
        <ActionButton
          label="解封此 IP"
          variant="outline"
          loading={busy === 'unblock'}
          onPress={() => void unblock()}
        />
      </ActionRow>
    </CardBox>
  )
}

/* ==================== 登录日志 ==================== */

export function AdminLoginLogs({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [platform, setPlatform] = useState('')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')
  const [confirmClean, setConfirmClean] = useState(false)

  const load = useCallback(
    async (nextPage = page) => {
      setLoading(true)
      setError('')
      try {
        const qs = new URLSearchParams({ page: String(nextPage), pageSize: '20' })
        if (platform.trim()) qs.set('platform', platform.trim())
        if (location.trim()) qs.set('location', location.trim())
        const data = await apiJson<unknown>(`/api/admin/system/login-logs?${qs.toString()}`)
        const box = data as { list?: Row[]; total?: number } | null
        setRows(box?.list ?? rowsOf(data))
        setTotal(box?.total ?? 0)
        setPage(nextPage)
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败')
        setRows([])
      } finally {
        setLoading(false)
      }
    },
    [location, page, platform],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  const removeOne = async (id: string) => {
    setBusy(`del-${id}`)
    setError('')
    setOkText('')
    try {
      await apiJson('/api/admin/system/login-logs', {
        method: 'DELETE',
        body: JSON.stringify({ ids: [id] }),
      })
      setOkText('日志已删除')
      await load(page)
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  const clean = async () => {
    if (!confirmClean) {
      setConfirmClean(true)
      return
    }
    setBusy('clean')
    setError('')
    setOkText('')
    try {
      await apiJson('/api/admin/system/login-logs/clean', { method: 'DELETE' })
      setConfirmClean(false)
      setOkText('日志已清空')
      await load(1)
    } catch (e) {
      setError(e instanceof Error ? e.message : '清空失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="登录日志" subtitle={`共 ${total} 条`} />
      <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
        <InputInline
          tk={tk}
          value={platform}
          onChangeText={setPlatform}
          placeholder="平台"
          onSubmitEditing={() => void load(1)}
        />
        <InputInline
          tk={tk}
          value={location}
          onChangeText={setLocation}
          placeholder="地区"
          onSubmitEditing={() => void load(1)}
        />
        <ActionButton label="搜索" onPress={() => void load(1)} />
      </View>
      <Notice tk={tk} text={error} />
      <Notice tk={tk} tone="ok" text={okText} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : rows.length === 0 ? (
        <EmptyState
          colorScheme={colorScheme}
          dense
          askAiLabel={false}
          title="暂无登录日志"
          desc="调整筛选条件再试"
        />
      ) : (
        rows.map((row) => {
          const id = String(row.id ?? '')
          return (
            <View key={id} style={{ gap: rnSpacing.xs }}>
              <FieldLine
                tk={tk}
                label={`${str(row.loginType)} · ${str(row.platform)} · ${fmtDate(row.loginTime)}`}
                value={`${str(row.ip)} · ${str(row.location)} · ${str(row.message)}`}
              />
              <ActionButton
                label="删除"
                variant="destructive"
                loading={busy === `del-${id}`}
                onPress={() => void removeOne(id)}
              />
            </View>
          )
        })
      )}
      <ActionRow>
        <ActionButton
          label="上一页"
          variant="outline"
          disabled={page <= 1 || loading}
          onPress={() => void load(page - 1)}
        />
        <ActionButton
          label="下一页"
          variant="outline"
          disabled={rows.length < 20 || loading}
          onPress={() => void load(page + 1)}
        />
        <ActionButton
          label={confirmClean ? '再次点击确认清空全部日志' : '清空日志'}
          variant="destructive"
          loading={busy === 'clean'}
          onPress={() => void clean()}
        />
      </ActionRow>
    </CardBox>
  )
}

/* ==================== 税务会话 ==================== */

const TAX_STATE_LABELS: Record<string, string> = {
  healthy: '会话有效',
  degraded: '会话异常',
  reauth_required: '需要重新登录',
  unknown: '尚未确认',
}

export function AdminTaxSession({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [sessions, setSessions] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')
  const [accountKey, setAccountKey] = useState('admin')
  const [loginName, setLoginName] = useState('')
  const [password, setPassword] = useState('')
  const [nsrsbh, setNsrsbh] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [loginPerson, setLoginPerson] = useState('')
  const [djxh, setDjxh] = useState('')
  const [token, setToken] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>('/api/admin/tax-session')
      setSessions(rowsOf(data))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const probe = async (key: string) => {
    setBusy(`probe-${key}`)
    setError('')
    setOkText('')
    try {
      const data = await apiJson<Row>('/api/admin/tax-session/probe', {
        method: 'POST',
        body: JSON.stringify({ accountKey: key }),
      })
      setOkText(`探测完成：${str(data.state)}${data.reason ? `（${str(data.reason)}）` : ''}`)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '探测失败')
    } finally {
      setBusy('')
    }
  }

  const syncBuiltin = async (key: string) => {
    setBusy(`sync-${key}`)
    setError('')
    setOkText('')
    try {
      const data = await apiJson<Row>('/api/admin/tax-session/sync-builtin', {
        method: 'POST',
        body: JSON.stringify({ accountKey: key }),
      })
      setOkText(
        `同步完成：${data.ok ? '成功' : '失败'}，Cookie ${str(data.cookieCount)} 条${data.reason ? `，${str(data.reason)}` : ''}`,
      )
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '同步失败')
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    if (!loginName.trim() || !password.trim() || !nsrsbh.trim()) {
      return setError('登录账号、密码、纳税人识别号为必填')
    }
    setBusy('save')
    setError('')
    setOkText('')
    try {
      await apiJson('/api/admin/tax-session', {
        method: 'POST',
        body: JSON.stringify({
          accountKey: accountKey.trim() || 'admin',
          loginName: loginName.trim(),
          password: password.trim(),
          nsrsbh: nsrsbh.trim(),
          ...(companyName.trim() ? { companyName: companyName.trim() } : {}),
          ...(loginPerson.trim() ? { loginPerson: loginPerson.trim() } : {}),
          ...(djxh.trim() ? { djxh: djxh.trim() } : {}),
          ...(token.trim() ? { token: token.trim() } : {}),
        }),
      })
      setPassword('')
      setToken('')
      setOkText('税务会话凭据已保存')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="税务会话" subtitle="查看会话状态、主动探测与重新接入" />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        {loading ? <LoadingLine tk={tk} /> : null}
        <ActionRow>
          <ActionButton label="刷新列表" variant="outline" onPress={() => void load()} />
        </ActionRow>
      </CardBox>
      {sessions.length === 0 && !loading ? (
        <CardBox tk={tk} card={card}>
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无税务会话"
            desc="使用下方表单重新接入并保存凭据"
          />
        </CardBox>
      ) : (
        sessions.map((s, i) => {
          const key = String(s.accountKey ?? i)
          return (
            <CardBox key={key} tk={tk} card={card}>
              <FieldLine
                tk={tk}
                label={`账号 ${key} · ${str(s.displayName ?? s.platform)}`}
                value={TAX_STATE_LABELS[String(s.sessionState)] ?? str(s.sessionState)}
              />
              <FieldLine
                tk={tk}
                label="登录名 / 税号"
                value={`${str(s.maskedLoginName)} / ${str(s.nsrsbhMasked)}`}
              />
              <FieldLine
                tk={tk}
                label="企业"
                value={`${str(s.companyName)} · ${str(s.loginPerson)}`}
              />
              <FieldLine
                tk={tk}
                label="最近成功 / 失败次数"
                value={`${fmtDate(s.lastOkAt)} · ${str(s.consecutiveFailures)} 次`}
              />
              <FieldLine
                tk={tk}
                label="Cookie / Token"
                value={`${str(s.cookieCount)} 条 · Token ${s.hasToken ? '有' : '无'}`}
              />
              <Notice tk={tk} tone="muted" text={str(s.lastError ?? '')} />
              <ActionRow>
                <ActionButton
                  label="立即探测"
                  loading={busy === `probe-${key}`}
                  onPress={() => void probe(key)}
                />
                <ActionButton
                  label="同步内置会话"
                  variant="outline"
                  loading={busy === `sync-${key}`}
                  onPress={() => void syncBuiltin(key)}
                />
              </ActionRow>
            </CardBox>
          )
        })
      )}
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title="重新接入 / 保存凭据"
          subtitle="凭据加密存储，仅用于税务会话维护"
        />
        <LabeledInput
          tk={tk}
          label="账号键"
          value={accountKey}
          onChangeText={setAccountKey}
          placeholder="admin"
        />
        <LabeledInput
          tk={tk}
          label="登录账号"
          value={loginName}
          onChangeText={setLoginName}
          placeholder="电子税务局登录账号"
        />
        <LabeledInput
          tk={tk}
          label="密码"
          value={password}
          onChangeText={setPassword}
          placeholder="登录密码"
        />
        <LabeledInput
          tk={tk}
          label="纳税人识别号"
          value={nsrsbh}
          onChangeText={setNsrsbh}
          placeholder="统一社会信用代码 / 税号"
        />
        <LabeledInput
          tk={tk}
          label="企业名称（可选）"
          value={companyName}
          onChangeText={setCompanyName}
          placeholder="企业名称"
        />
        <LabeledInput
          tk={tk}
          label="办税人员（可选）"
          value={loginPerson}
          onChangeText={setLoginPerson}
          placeholder="姓名"
        />
        <LabeledInput
          tk={tk}
          label="代理点编号 djxh（可选）"
          value={djxh}
          onChangeText={setDjxh}
          placeholder="djxh"
        />
        <LabeledInput
          tk={tk}
          label="令牌 token（可选）"
          value={token}
          onChangeText={setToken}
          placeholder="已有 token 可直接粘贴"
        />
        <ActionRow>
          <ActionButton label="保存凭据" loading={busy === 'save'} onPress={() => void save()} />
        </ActionRow>
      </CardBox>
    </>
  )
}

/* ==================== 站点地图 ==================== */

export function AdminSiteMap({ colorScheme, onOpenPage }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [keyword, setKeyword] = useState('')
  const entries = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return Object.entries(ADMIN_PAGES)
      .filter(
        ([key, def]) =>
          !kw || def.label.toLowerCase().includes(kw) || key.toLowerCase().includes(kw),
      )
      .sort(([a], [b]) => a.localeCompare(b))
  }, [keyword])

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle
        tk={tk}
        title="站点地图"
        subtitle={`后台全部页面索引，共 ${Object.keys(ADMIN_PAGES).length} 个入口`}
      />
      <SearchInput
        colorScheme={colorScheme}
        value={keyword}
        onChangeText={setKeyword}
        placeholder="搜索页面名称或路由"
        accessibilityLabel="搜索页面名称或路由"
      />
      {entries.length === 0 ? (
        <EmptyState
          colorScheme={colorScheme}
          dense
          askAiLabel={false}
          title="没有匹配的页面"
          desc="换个关键词试试"
        />
      ) : (
        entries.map(([key, def]) => (
          <Tappable
            key={key}
            onPress={() => onOpenPage(key)}
            style={{ paddingVertical: rnSpacing.xs }}
          >
            <Text
              style={{
                color: tk.text.primary,
                fontSize: rnType.bodySm.size,
                lineHeight: rnType.bodySm.lineHeight,
              }}
            >
              {def.label} · {key || 'dashboard'}
            </Text>
          </Tappable>
        ))
      )}
    </CardBox>
  )
}

/* ==================== 无权限页 ==================== */

export function AdminUnauthorized({ colorScheme, onOpenPage }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const navigation = useNavigation()
  return (
    <CardBox tk={tk} card={card}>
      <PageTitle
        tk={tk}
        title="401 · 无访问权限"
        subtitle="当前账号没有访问该页面的权限，或登录状态已失效。"
      />
      <ActionRow>
        <ActionButton
          label="返回上一页"
          variant="outline"
          onPress={() => {
            if (navigation.canGoBack()) navigation.goBack()
            else onOpenPage('')
          }}
        />
        <ActionButton label="返回管理首页" onPress={() => onOpenPage('')} />
      </ActionRow>
      <Notice
        tk={tk}
        tone="muted"
        text="如果持续出现，请退出后重新登录，或联系管理员分配对应权限。"
      />
    </CardBox>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
