// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · 人体结构面板：RN 端 3D 可旋转人体（SVG 投影）+ 全量结构检索与本体，选中后带上下文询问健康智能体。
// 与 Web 端 /hospital 共享同一份器官 / 经络 / 筋膜与筋骨数据；Web 端另提供 GLB 高精度模型。

import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { OptionChip, Tappable } from '@ihui/ui-native'
import {
  ANATOMY_STRUCTURES,
  FASCIA_LINES,
  FASCIA_STRUCTURES,
  MERIDIANS,
  ORGAN_ZH_NAME,
  STRUCTURE_KNOWLEDGE,
  type AnatomySelection,
  type AnatomyStructure,
  type FasciaCategory,
  type StructureBrief,
} from '@ihui/shared/health'
import { SearchInput } from '../../components/SearchInput'
import { HealthBody3D } from './HealthBody3D'
import type { HealthStyles } from './health-styles'

interface HealthBodyPanelProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  colorScheme?: 'light' | 'dark'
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
  colorScheme = 'light',
  selection,
  brief,
  onSelect,
  onAsk,
  onClear,
}: HealthBodyPanelProps) {
  const [category, setCategory] = useState<BodyCategory>('organs')
  const [viewMode, setViewMode] = useState<'3d' | 'list'>('3d')
  const [fasciaCat, setFasciaCat] = useState<'chain' | Exclude<FasciaCategory, 'chain'>>('chain')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const fasciaCategoryLabel = (cat: FasciaCategory) => t(`health.fasciaCat.${cat}`)

  const organItems = useMemo(
    () =>
      ANATOMY_STRUCTURES.filter((s) => s.kind === 'organ' && STRUCTURE_KNOWLEDGE[s.id]).slice(
        0,
        24,
      ),
    [],
  )

  const keywords = query.trim().toLowerCase()
  const searchResults = useMemo(() => {
    if (!keywords) return []
    const hits: Array<{ key: string; selection: AnatomySelection; title: string; sub: string }> = []
    for (const s of ANATOMY_STRUCTURES) {
      const zh = zhLabelOf(s.id, '')
      if (
        s.id.toLowerCase().includes(keywords) ||
        s.name.toLowerCase().includes(keywords) ||
        zh.includes(keywords)
      ) {
        hits.push({
          key: `anatomy-${s.id}`,
          selection: { kind: 'anatomy', id: s.id },
          title: structureLabel(s),
          sub: s.name,
        })
      }
    }
    for (const m of MERIDIANS) {
      if (m.zhName.includes(keywords) || m.id.includes(keywords) || m.organZh.includes(keywords)) {
        hits.push({
          key: `meridian-${m.id}`,
          selection: { kind: 'meridian', id: m.id },
          title: m.zhName,
          sub: `${m.yinYang} · ${m.organZh}`,
        })
      }
    }
    for (const f of FASCIA_LINES) {
      if (
        f.zhName.includes(keywords) ||
        f.enName.toLowerCase().includes(keywords) ||
        f.id.includes(keywords)
      ) {
        hits.push({
          key: `fascia-line-${f.id}`,
          selection: { kind: 'fascia', id: f.id },
          title: f.zhName,
          sub: `${t('health.fasciaCat.chain')} · ${f.enName}`,
        })
      }
    }
    for (const f of FASCIA_STRUCTURES) {
      if (
        f.zhName.includes(keywords) ||
        f.enName.toLowerCase().includes(keywords) ||
        f.id.includes(keywords)
      ) {
        hits.push({
          key: `fascia-structure-${f.id}`,
          selection: { kind: 'fascia', id: f.id },
          title: f.zhName,
          sub: `${fasciaCategoryLabel(f.category)} · ${f.region} · ${f.enName}`,
        })
      }
    }
    return hits.slice(0, 60)
  }, [keywords, t])

  const fasciaSubCats: Array<'chain' | Exclude<FasciaCategory, 'chain'>> = [
    'chain',
    'fascia',
    'tendon',
    'ligament',
    'aponeurosis',
    'retinaculum',
  ]
  const fasciaList =
    fasciaCat === 'chain'
      ? FASCIA_LINES.map((f) => ({ id: f.id, zhName: f.zhName, sub: f.enName }))
      : FASCIA_STRUCTURES.filter((s) => s.category === fasciaCat).map((s) => ({
          id: s.id,
          zhName: s.zhName,
          sub: `${s.region} · ${s.enName}`,
        }))

  return (
    <View style={styles.card}>
      <Text style={styles.subtitle}>{t('health.bodyTitle')}</Text>
      <Text style={styles.muted}>{t('health.bodyHint')}</Text>
      <SearchInput
        colorScheme={colorScheme}
        value={query}
        onChangeText={setQuery}
        placeholder={t('health.searchPlaceholder')}
        voiceEnabled={false}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        panelExtra={
          keywords ? (
            <View>
              {searchResults.length === 0 ? (
                <Text style={styles.muted}>{t('health.noSearchResult')}</Text>
              ) : (
                searchResults.map((hit) => (
                  <Tappable
                    key={hit.key}
                    style={styles.listItem}
                    onPress={() => {
                      onSelect(hit.selection)
                      setQuery('')
                      setSearchOpen(false)
                    }}
                  >
                    <Text style={styles.bodyText}>{hit.title}</Text>
                    <Text style={styles.muted}>{hit.sub}</Text>
                  </Tappable>
                ))
              )}
            </View>
          ) : null
        }
      />

      {!keywords ? (
        <>
          <View style={styles.wrap}>
            <OptionChip
              label={t('health.model3d')}
              selected={viewMode === '3d'}
              onPress={() => setViewMode('3d')}
              variant="soft"
              role="tab"
            />
            <OptionChip
              label={t('health.structureList')}
              selected={viewMode === 'list'}
              onPress={() => setViewMode('list')}
              variant="soft"
              role="tab"
            />
          </View>

          {viewMode === '3d' ? (
            <HealthBody3D
              t={t}
              styles={styles}
              selection={selection}
              briefName={brief?.zhName ?? ''}
              onSelect={onSelect}
            />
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
                      <Text
                        style={styles.muted}
                      >{`${m.yinYang} · ${m.organZh} · ${m.period}`}</Text>
                    </Tappable>
                  ))
                : null}

              {category === 'fascia' ? (
                <>
                  <Text style={styles.muted}>
                    {t('health.fasciaSummary', { lines: FASCIA_LINES.length, structures: FASCIA_STRUCTURES.length })}
                  </Text>
                  <View style={styles.wrap}>
                    {fasciaSubCats.map((cat) => (
                      <OptionChip
                        key={cat}
                        label={fasciaCategoryLabel(cat)}
                        selected={fasciaCat === cat}
                        onPress={() => setFasciaCat(cat)}
                        variant="soft"
                      />
                    ))}
                  </View>
                  {fasciaList.map((f) => (
                    <Tappable
                      key={f.id}
                      style={styles.listItem}
                      onPress={() => onSelect({ kind: 'fascia', id: f.id })}
                    >
                      <Text style={styles.bodyText}>{f.zhName}</Text>
                      <Text style={styles.muted}>{f.sub}</Text>
                    </Tappable>
                  ))}
                </>
              ) : null}
            </>
          )}
        </>
      ) : null}

      {brief ? (
        <View style={styles.card}>
          <Text style={styles.subtitle}>{`${t('health.selectionLabel')} · ${brief.zhName}`}</Text>
          <Text
            style={styles.muted}
          >{`${brief.systemZh}${brief.parentZh ? ` · ${brief.parentZh}` : ''}`}</Text>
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