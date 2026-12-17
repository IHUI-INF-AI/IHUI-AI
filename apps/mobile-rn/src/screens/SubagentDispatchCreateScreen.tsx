// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SubagentDispatchCreateScreen — 原生「新建 Subagent 派单」。
 *
 * 与 Web `/subagents/dispatch` 同取 POST /api/subagents/dispatch，
 * 成功按返回 dispatch.id 进原生详情屏；并发上限/循环依赖等结果原样展示。
 */

import { useState } from 'react'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Tappable, Input } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Role = 'researcher' | 'coder' | 'reviewer' | 'architect' | 'debugger'
type Mode = 'pipeline' | 'parallel' | 'dag'
type Priority = 'low' | 'normal' | 'high' | 'urgent'

interface DispatchResult {
  outcome: string
  dispatch?: { id: string }
  error?: string
  [key: string]: unknown
}

const ROLES: { value: Role; label: string }[] = [
  { value: 'researcher', label: '研究' },
  { value: 'coder', label: '编码' },
  { value: 'reviewer', label: '评审' },
  { value: 'architect', label: '架构' },
  { value: 'debugger', label: '调试' },
]
const MODES: { value: Mode; label: string }[] = [
  { value: 'pipeline', label: '流水线' },
  { value: 'parallel', label: '并行' },
  { value: 'dag', label: '有向无环图' },
]
const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'low', label: '低' },
  { value: 'normal', label: '普通' },
  { value: 'high', label: '高' },
  { value: 'urgent', label: '紧急' },
]

function linesToArray(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export function SubagentDispatchCreateScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [goal, setGoal] = useState('')
  const [affectedFiles, setAffectedFiles] = useState('')
  const [constraints, setConstraints] = useState('')
  const [deliverables, setDeliverables] = useState('')
  const [verifyCommands, setVerifyCommands] = useState('')
  const [role, setRole] = useState<Role | ''>('')
  const [mode, setMode] = useState<Mode | ''>('')
  const [priority, setPriority] = useState<Priority | ''>('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setError('')
    if (!goal.trim()) {
      setError('请填写派单目标')
      return
    }
    if (linesToArray(affectedFiles).length === 0) {
      setError('请填写至少一个受影响文件路径')
      return
    }
    setSubmitting(true)
    try {
      const input: Record<string, unknown> = {
        goal: goal.trim(),
        affectedFiles: linesToArray(affectedFiles),
        constraints: constraints.trim(),
        deliverables: deliverables.trim(),
        verifyCommands: linesToArray(verifyCommands),
      }
      if (role) input.agentRole = role
      if (mode) input.orchestration = mode
      if (priority) input.priority = priority
      const res = await fetchApi<DispatchResult>('/api/subagents/dispatch', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      if (!res.success || !res.data) throw new Error(res.error || '派单请求失败')
      const data = res.data
      if (data.outcome === 'success' && data.dispatch?.id) {
        navigation.replace('SubagentDispatchDetail', { id: data.dispatch.id })
        return
      }
      if (data.outcome === 'concurrent_limit') throw new Error(data.error ?? '并发派单数已达上限')
      if (data.outcome === 'cyclic_dependency') throw new Error(data.error ?? 'DAG 存在循环依赖')
      throw new Error(data.error ?? `派单失败：${data.outcome}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : '派单失败')
    } finally {
      setSubmitting(false)
    }
  }

  const tk = tokens
  const fieldStyle = [
    styles.input,
    {
      borderWidth: STROKE_WIDTH.base,
      color: tk.text.primary,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.inputBg,
    },
  ]
  const chipStyle = (active: boolean) => [
    styles.chip,
    {
      borderWidth: STROKE_WIDTH.base,
      borderColor: active ? tk.stroke.selected : tk.stroke.subtle,
      backgroundColor: active ? tk.brand.cta : 'transparent',
    },
  ]
  const chipText = (active: boolean) => ({
    color: active ? tk.brand.ctaForeground : tk.text.secondary,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  })

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="新建派单"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>新建 Subagent 派单</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            配置目标、受影响文件、角色与编排模式
          </Text>
        </PageShell.Header>
      }
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={'新建 Subagent 派单'}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.label, { color: tk.text.secondary }]}>派单目标 *</Text>
        <Input
          plain
          value={goal}
          onChangeText={setGoal}
          multiline
          placeholder="要让子智能体完成什么"
          placeholderTextColor={tk.text.medium}
          style={[fieldStyle, styles.textarea]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>受影响文件（每行一个）*</Text>
        <Input
          plain
          value={affectedFiles}
          onChangeText={setAffectedFiles}
          multiline
          placeholder="apps/web/src/..."
          placeholderTextColor={tk.text.medium}
          style={[fieldStyle, styles.textarea]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>约束</Text>
        <Input
          plain
          value={constraints}
          onChangeText={setConstraints}
          multiline
          placeholder="不许改的文件、风格要求等"
          placeholderTextColor={tk.text.medium}
          style={[fieldStyle, styles.textareaSmall]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>交付物</Text>
        <Input
          plain
          value={deliverables}
          onChangeText={setDeliverables}
          multiline
          placeholder="期望产出"
          placeholderTextColor={tk.text.medium}
          style={[fieldStyle, styles.textareaSmall]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>验证命令（每行一个）</Text>
        <Input
          plain
          value={verifyCommands}
          onChangeText={setVerifyCommands}
          multiline
          placeholder="pnpm test ..."
          placeholderTextColor={tk.text.medium}
          style={[fieldStyle, styles.textareaSmall]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>Agent 角色</Text>
        <View style={styles.chipRow}>
          {ROLES.map((item) => {
            const active = role === item.value
            return (
              <Tappable
                key={item.value}
                onPress={() => setRole(active ? '' : item.value)}
                style={chipStyle(active)}
              >
                <Text style={chipText(active)}>{item.label}</Text>
              </Tappable>
            )
          })}
        </View>

        <Text style={[styles.label, { color: tk.text.secondary }]}>编排模式</Text>
        <View style={styles.chipRow}>
          {MODES.map((item) => {
            const active = mode === item.value
            return (
              <Tappable
                key={item.value}
                onPress={() => setMode(active ? '' : item.value)}
                style={chipStyle(active)}
              >
                <Text style={chipText(active)}>{item.label}</Text>
              </Tappable>
            )
          })}
        </View>

        <Text style={[styles.label, { color: tk.text.secondary }]}>优先级</Text>
        <View style={styles.chipRow}>
          {PRIORITIES.map((item) => {
            const active = priority === item.value
            return (
              <Tappable
                key={item.value}
                onPress={() => setPriority(active ? '' : item.value)}
                style={chipStyle(active)}
              >
                <Text style={chipText(active)}>{item.label}</Text>
              </Tappable>
            )
          })}
        </View>

        {error ? <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text> : null}
        <Button
          disabled={submitting}
          onPress={() => void submit()}
          style={{ marginTop: rnSpacing.md }}
        >
          {submitting ? '提交中…' : '创建派单'}
        </Button>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.label.size },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  label: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    marginTop: rnSpacing['xs-loose'],
  },
  input: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing['sm-loose'],
    fontSize: rnType.body.size,
  },
  textarea: { minHeight: 96, textAlignVertical: 'top' },
  textareaSmall: { minHeight: 64, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  chip: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  error: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  primary: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    alignItems: 'center',
    marginTop: rnSpacing.md,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
