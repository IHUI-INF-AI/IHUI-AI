// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · 人体结构面板：常见器官 / 经络 / 筋膜链检索与点选，选中后带上下文询问健康智能体。
// 完整 3D 可旋转模型由 Web 桌面端 /hospital 承载；移动端以结构化检索 + 点选对话对齐。

import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { Input, OptionChip, Tappable } from '@ihui/ui-native'
import {
  ANATOMY_STRUCTURES,
  FASCIA_LINES,
  MERIDIANS,
  ORGAN_ZH_NAME,
  STRUCTURE_KNOWLEDGE,
  type AnatomySelection,
  type AnatomyStructure,
  type StructureBrief,
} from '@ihui/shared/health'
import type { HealthStyles } from './health-styles'

export interface HealthBodyPanelProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  selection: AnatomySelection | null
  brief: StructureBrief | null
  onSelect: (selection: AnatomySelection) => void
  onAsk: () => void
  onClear: () => void
}

type BodyCategory = 'organs' | 'meridians' | 'fascia'

function zhLabelOf(id: string, fallback: string): string {
  return STRUCTURE_KNOWLEDGE[id]?.zhName ?? ORGAN_ZH_NAME[id] ?? fallback
}

function structureLabel(s: AnatomyStructure): string {
  return zhLabelOf(s.id, s.name)
}

export function HealthBodyPanel({
  t,
  styles,
  selection,
  brief,
  onSelect,
  onAsk,
  onClear,
}: HealthBodyPanelProps) {
  const [category, setCategory] = useState<BodyCategory>('organs')
  const [query, setQuery] = useState('')

  const organItems = useMemo(
    () =>
      ANATOMY_STRUCTURES.filter((s) => s.kind === 'organ' && STRUCTURE_KNOWLEDGE[s.id]).slice(0, 24),
    [],
  )

  const keywords = query.trim().toLowerCase()
  const searchResults = useMemo(() => {
    if (!keywords) return []
    return ANATOMY_STRUCTURES.filter((s) => {
      const zh = zhLabelOf(s.id, '')
      return (
        s.id.toLowerCase().includes(keywords) ||
        s.name.toLowerCase().includes(keywords) ||
        zh.includes(keywords)
      )
    }).slice(0, 30)
  }, [keywords])

  return (
    <View style={styles.card}>
      <Text style={styles.subtitle}>{t('health.bodyTitle')}</Text>
      <Text style={styles.muted}>{t('health.bodyHint')}</Text>
      <Input
        style={styles.input}
        value={query}
        onChangeText={setQuery}
        placeholder={t('health.searchPlaceholder')}
        autoCapitalize="none"
        autoCorrect={false}
      />

      {keywords ? (
        <View>
          {searchResults.length === 0 ? (
            <Text style={styles.muted}>{t('health.noSearchResult')}</Text>
          ) : (
            searchResults.map((s) => (
              <Tappable
                key={s.id}
                style={styles.listItem}
                onPress={() => onSelect({ kind: 'anatomy', id: s.id })}
              >
                <Text style={styles.bodyText}>{structureLabel(s)}</Text>
                <Text style={styles.muted}>{s.name}</Text>
              </Tappable>
            ))
          )}
        </View>
      ) : (
        <>
          <View style={styles.wrap}>
            <OptionChip
              label={t('health.category.organs')}
              selected={category === 'organs'}
              onPress={() => setCategory('organs')}
              variant="soft"
              role="tab"
            />
            <OptionChip
              label={t('health.category.meridians')}
              selected={category === 'meridians'}
              onPress={() => setCategory('meridians')}
              variant="soft"
              role="tab"
            />
            <OptionChip
              label={t('health.category.fascia')}
              selected={category === 'fascia'}
              onPress={() => setCategory('fascia')}
              variant="soft"
              role="tab"
            />
          </View>

          {category === 'organs'
            ? organItems.map((s) => (
                <Tappable
                  key={s.id}
                  style={styles.listItem}
                  onPress={() => onSelect({ kind: 'anatomy', id: s.id })}
                >
                  <Text style={styles.bodyText}>{structureLabel(s)}</Text>
                  <Text style={styles.muted}>{s.name}</Text>
                </Tappable>
              ))
            : null}

          {category === 'meridians'
            ? MERIDIANS.map((m) => (
                <Tappable
                  key={m.id}
                  style={styles.listItem}
                  onPress={() => onSelect({ kind: 'meridian', id: m.id })}
                >
                  <Text style={styles.bodyText}>{m.zhName}</Text>
                  <Text style={styles.muted}>{`${m.yinYang} · ${m.organZh} · ${m.period}`}</Text>
                </Tappable>
              ))
            : null}

          {category === 'fascia'
            ? FASCIA_LINES.map((f) => (
                <Tappable
                  key={f.id}
                  style={styles.listItem}
                  onPress={() => onSelect({ kind: 'fascia', id: f.id })}
                >
                  <Text style={styles.bodyText}>{f.zhName}</Text>
                  <Text style={styles.muted}>{f.enName}</Text>
                </Tappable>
              ))
            : null}
        </>
      )}

      {brief ? (
        <View style={styles.card}>
          <Text style={styles.subtitle}>{`${t('health.selectionLabel')} · ${brief.zhName}`}</Text>
          <Text style={styles.muted}>{`${brief.systemZh}${brief.parentZh ? ` · ${brief.parentZh}` : ''}`}</Text>
          <Text style={styles.bodyText}>{brief.summary}</Text>
          {brief.functions.slice(0, 3).map((line) => (
            <Text key={line} style={styles.muted}>{`· ${line}`}</Text>
          ))}
          {brief.commonIssues.length > 0 ? (
            <Text style={styles.muted}>
              {`${t('health.commonIssues')}: ${brief.commonIssues.slice(0, 4).join('、')}`}
            </Text>
          ) : null}
          {brief.careTips.length > 0 ? (
            <Text style={styles.muted}>
              {`${t('health.careTips')}: ${brief.careTips.slice(0, 2).join('；')}`}
            </Text>
          ) : null}
          <View style={styles.wrap}>
            <OptionChip label={t('health.selectToAsk')} selected onPress={onAsk} role="button" />
            <OptionChip label={t('health.clearSelection')} onPress={onClear} variant="outline" />
          </View>
        </View>
      ) : selection ? (
        <Text style={styles.muted}>{t('health.briefUnavailable')}</Text>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
