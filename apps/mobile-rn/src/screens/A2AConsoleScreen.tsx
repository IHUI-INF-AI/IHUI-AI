// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * A2AConsoleScreen — A2A 智能体协作控制台(原生)。
 *
 * 对应 Web `/a2a` 三 Tab:智能体列表 / 注册智能体 / 发送任务。
 * 数据经 api 的 `/api/a2a/*` 透传 ai-service,不走 WebView。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchText } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Tappable, Loading, Input } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type TabKey = 'agents' | 'register' | 'tasks'

interface A2AAgent {
  agent_id: string
  name: string
  capabilities: string[]
  endpoint?: string
  description?: string
}

interface A2ATask {
  task_id?: string
  id?: string
  status: string
  assigned_agent_id?: string
  result?: unknown
  error?: string
}

const TABS: Array<[TabKey, string]> = [
  ['agents', '智能体'],
  ['register', '注册'],
  ['tasks', '发任务'],
]

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const text = await fetchText(path, init)
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('服务返回的不是 JSON')
  }
  if (json && typeof json === 'object') {
    const record = json as Record<string, unknown>
    if (record.success === false) {
      throw new Error(typeof record.error === 'string' ? record.error : '请求失败')
    }
    if (record.data !== undefined) return record.data as T
  }
  return json as T
}

export function A2AConsoleScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [tab, setTab] = useState<TabKey>('agents')
  const [agents, setAgents] = useState<A2AAgent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    id: '',
    name: '',
    description: '',
    capabilities: '',
    endpoint: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const [taskAgent, setTaskAgent] = useState('')
  const [taskInput, setTaskInput] = useState('{}')
  const [task, setTask] = useState<A2ATask | null>(null)

  const loadAgents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await requestJson<{ agents?: A2AAgent[] }>('/api/a2a/agents')
      setAgents(data.agents ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAgents()
  }, [loadAgents])

  const register = async () => {
    if (!form.id.trim() || !form.name.trim()) {
      setError('智能体 ID 和名称必填')
      return
    }
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      await requestJson('/api/a2a/agents/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: form.id.trim(),
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          capabilities: form.capabilities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          endpoint: form.endpoint.trim() || undefined,
        }),
      })
      setNotice('注册成功')
      setForm({ id: '', name: '', description: '', capabilities: '', endpoint: '' })
      await loadAgents()
      setTab('agents')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSubmitting(false)
    }
  }

  const sendTask = async () => {
    if (!taskAgent.trim()) {
      setError('请填写目标智能体 ID')
      return
    }
    let input: Record<string, unknown>
    try {
      const parsed = JSON.parse(taskInput)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('输入必须是 JSON 对象')
      }
      input = parsed as Record<string, unknown>
    } catch (e) {
      setError(e instanceof Error ? e.message : 'JSON 解析失败')
      return
    }
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      const data = await requestJson<A2ATask>('/api/a2a/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent_id: taskAgent.trim(), input }),
      })
      setTask(data)
      setNotice('任务已提交')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSubmitting(false)
    }
  }

  const refreshTask = async () => {
    const id = task?.task_id ?? task?.id
    if (!id) return
    setLoading(true)
    try {
      const data = await requestJson<A2ATask>(`/api/a2a/tasks/${encodeURIComponent(id)}/status`)
      setTask((prev) => ({ ...prev, ...data, task_id: id }))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageShell
      title="A2A 智能体协作"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          让一个智能体把任务交给另一个智能体：先登记能力，再按能力发任务。
        </Text>

        <View style={styles.tabRow}>
          {TABS.map(([key, label]) => (
            <Tappable
              key={key}
              onPress={() => setTab(key)}
              style={[
                styles.tab,
                {
                  borderWidth: 1,
                  backgroundColor: tab === key ? tk.brand.cta : tk.surface.muted,
                  borderColor: tab === key ? tk.brand.cta : tk.stroke.default,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: tab === key ? tk.brand.ctaForeground : tk.text.secondary },
                ]}
              >
                {label}
              </Text>
            </Tappable>
          ))}
        </View>

        {error ? (
          <View
            style={[
              styles.banner,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT },
            ]}
          >
            <Text style={{ color: tk.danger.DEFAULT }}>{error}</Text>
          </View>
        ) : null}
        {notice ? (
          <View
            style={[
              styles.banner,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
            ]}
          >
            <Text style={{ color: tk.success.deepText }}>{notice}</Text>
          </View>
        ) : null}

        {tab === 'agents' ? (
          <View style={styles.section}>
            {loading ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}
            {agents.length === 0 && !loading ? (
              <Text style={{ color: tk.text.secondary }}>还没有登记智能体。</Text>
            ) : null}
            {agents.map((agent) => (
              <View
                key={agent.agent_id}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.default,
                  },
                ]}
              >
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{agent.name}</Text>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>{agent.agent_id}</Text>
                {agent.description ? (
                  <Text style={{ color: tk.text.secondary }}>{agent.description}</Text>
                ) : null}
                {agent.capabilities.length ? (
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    能力：{agent.capabilities.join(' / ')}
                  </Text>
                ) : null}
                {agent.endpoint ? (
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>{agent.endpoint}</Text>
                ) : null}
              </View>
            ))}
            <Tappable
              onPress={() => void loadAgents()}
              style={[
                styles.action,
                {
                  borderWidth: 1,
                  backgroundColor: tk.surface.muted,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={{ color: tk.text.primary }}>刷新列表</Text>
            </Tappable>
          </View>
        ) : null}

        {tab === 'register' ? (
          <View style={styles.section}>
            <Field
              label="智能体 ID"
              value={form.id}
              onChange={(v) => setForm({ ...form, id: v })}
              tk={tk}
            />
            <Field
              label="名称"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              tk={tk}
            />
            <Field
              label="能力（逗号分隔，可空）"
              value={form.capabilities}
              onChange={(v) => setForm({ ...form, capabilities: v })}
              tk={tk}
            />
            <Field
              label="调用地址（可空）"
              value={form.endpoint}
              onChange={(v) => setForm({ ...form, endpoint: v })}
              tk={tk}
            />
            <Field
              label="说明（可空）"
              value={form.description}
              onChange={(v) => setForm({ ...form, description: v })}
              tk={tk}
              multiline
            />
            <Button onPress={() => void register()} disabled={submitting}>
              {submitting ? '提交中…' : '注册智能体'}
            </Button>
          </View>
        ) : null}

        {tab === 'tasks' ? (
          <View style={styles.section}>
            <Field
              label="目标智能体 ID"
              value={taskAgent}
              onChange={setTaskAgent}
              tk={tk}
              placeholder="例如 research-agent"
            />
            <Field
              label="任务输入（JSON 对象）"
              value={taskInput}
              onChange={setTaskInput}
              tk={tk}
              multiline
            />
            <Tappable
              onPress={() => void sendTask()}
              disabled={submitting}
              style={[
                styles.action,
                { borderWidth: 1, backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
              ]}
            >
              <Text style={{ color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold }}>
                {submitting ? '发送中…' : '发送任务'}
              </Text>
            </Tappable>
            {task ? (
              <View
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.default,
                  },
                ]}
              >
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                  任务 {task.task_id ?? task.id ?? ''}
                </Text>
                <Text style={{ color: tk.text.secondary }}>状态：{task.status}</Text>
                {task.assigned_agent_id ? (
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    执行智能体：{task.assigned_agent_id}
                  </Text>
                ) : null}
                {task.error ? <Text style={{ color: tk.danger.DEFAULT }}>{task.error}</Text> : null}
                {task.result !== undefined ? (
                  <Text style={[styles.mono, { color: tk.text.secondary }]}>
                    {JSON.stringify(task.result, null, 2)}
                  </Text>
                ) : null}
                <Tappable
                  onPress={() => void refreshTask()}
                  style={[
                    styles.action,
                    {
                      borderWidth: 1,
                      backgroundColor: tk.surface.muted,
                      borderColor: tk.stroke.default,
                    },
                  ]}
                >
                  <Text style={{ color: tk.text.primary }}>刷新状态</Text>
                </Tappable>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function Field({
  label,
  value,
  onChange,
  tk,
  multiline,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  tk: ReturnType<typeof getTokens>
  multiline?: boolean
  placeholder?: string
}) {
  return (
    <View style={{ gap: rnSpacing.xs }}>
      <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>{label}</Text>
      <Input
        plain
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={tk.text.tertiary}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          {
            borderWidth: 1,
            backgroundColor: tk.surface.inputBg,
            borderColor: tk.stroke.default,
            color: tk.text.primary,
          },
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  tabRow: { flexDirection: 'row', gap: rnSpacing.xs },
  tab: {
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.xs,
  },
  tabText: { fontSize: rnType.bodySm.size },
  section: { gap: rnSpacing.sm },
  card: { borderRadius: rnRadius.lg, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size },
  mono: {
    fontFamily: 'monospace',
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
  action: {
    alignItems: 'center',
    borderRadius: rnRadius.md,
    padding: rnSpacing.sm,
  },
  input: {
    borderRadius: rnRadius.md,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    padding: rnSpacing.sm,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
