// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OnboardingScreen — 原生新用户接入引导。
 *
 * Web `/onboarding` 是五步 checklist；App 内不再用 WebView 内嵌，改为原生卡片，
 * 每一步直达对应原生屏，完成态只在本机记忆。
 */

import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
import { Tappable } from '@ihui/ui-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

type Step = {
  id: string
  title: string
  description: string
  actionLabel: string
  go: (navigation: NavigationProp) => void
}

const STEPS: Step[] = [
  {
    id: 'model',
    title: '配置模型',
    description: '填入你自己的模型 API Key，或直接使用平台内置渠道。',
    actionLabel: '去设置',
    go: (navigation) => navigation.navigate('ApiSettings'),
  },
  {
    id: 'chat',
    title: '发起首次对话',
    description: '在主对话里说一句话，确认模型、计费与流式输出都正常。',
    actionLabel: '去对话',
    go: (navigation) => navigation.navigate('Main', { screen: 'AiMain' }),
  },
  {
    id: 'agent',
    title: '让 Agent 执行任务',
    description: '创建并管理你的智能体，交给它一件可验收的小事。',
    actionLabel: '去我的智能体',
    go: (navigation) => navigation.navigate('MyAgents'),
  },
  {
    id: 'timeline',
    title: '回放执行时间线',
    description: '在智能体运行页查看每一步工具调用与结果。',
    actionLabel: '去运行页',
    go: (navigation) => navigation.navigate('AgentRuntime'),
  },
  {
    id: 'cost',
    title: '看懂成本与价表',
    description: '核对模型单价、倍率和本次消耗，避免账单意外。',
    actionLabel: '看价目表',
    go: (navigation) => navigation.navigate('ModelsPricing'),
  },
  {
    id: 'mcp',
    title: '接入 MCP 能力',
    description: '从 MCP 商店挑选工具，扩展智能体能做的事。',
    actionLabel: '去 MCP 商店',
    go: (navigation) => navigation.navigate('McpStore'),
  },
]

export function OnboardingScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = tokens
  const [done, setDone] = useState<Record<string, boolean>>({})

  const toggle = useCallback((id: string) => {
    setDone((prev) => ({ ...prev, [id]: !prev[id] }))
  }, [])

  const completed = STEPS.filter((step) => done[step.id]).length

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="新手指引"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>新手指引</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            五步跑通从模型到 Agent 的完整链路（已完成 {completed}/{STEPS.length}）
          </Text>
        </PageShell.Header>
      }
    >
      <ScrollView contentContainerStyle={styles.list}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={'新手指引'}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {STEPS.map((step, index) => {
          const isDone = done[step.id] === true
          return (
            <Tappable
              key={step.id}
              onPress={() => toggle(step.id)}
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: isDone ? tk.stroke.selected : tk.stroke.subtle,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.index, { color: tk.text.secondary }]}>{index + 1}</Text>
                <Text style={[styles.stepTitle, { color: tk.text.primary }]}>{step.title}</Text>
                <Text
                  style={[styles.state, { color: isDone ? tk.text.primary : tk.text.secondary }]}
                >
                  {isDone ? '已完成' : '待完成'}
                </Text>
              </View>
              <Text style={[styles.desc, { color: tk.text.secondary }]}>{step.description}</Text>
              <Tappable
                onPress={() => step.go(navigation)}
                style={[
                  styles.action,
                  { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.default },
                ]}
              >
                <Text style={[styles.actionText, { color: tk.text.primary }]}>
                  {step.actionLabel}
                </Text>
              </Tappable>
            </Tappable>
          )
        })}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.sm },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  list: { paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing['sm-loose'] },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing['md-loose'], gap: rnSpacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
  index: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, width: 18 },
  stepTitle: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  state: { fontSize: rnType.label.size },
  desc: { ...rnType.bodySm },
  action: {
    alignSelf: 'flex-start',
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['xs-loose'],
  },
  actionText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
