// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AiPersonasScreen — AI 人设目录(原生)。
 *
 * 对应 Web `/personas`:按名称/说明搜索人设,展开查看输入/输出契约。
 * 数据经 api 的 `/api/personas*` 透传 ai-service,不走 WebView。
 */
import BlockLoading from '../components/common/Loading'
import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchText } from '@ihui/api-client'
import { InlineAiAsk, PageShell, SearchInput, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import {
  cardSurface,
  Button,
  Tappable,
} from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { useAuthStore } from '../stores/auth-store'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface Persona {
  name: string
  description: string
}

interface SchemaProperty {
  type?: string
  description?: string
  items?: { type?: string }
}

interface PersonaDetail extends Persona {
  input_schema?: {
    properties?: Record<string, SchemaProperty>
    required?: string[]
    description?: string
  }
  output_schema?: {
    properties?: Record<string, SchemaProperty>
    required?: string[]
    description?: string
  }
}

async function requestJson<T>(path: string): Promise<T> {
  const text = await fetchText(path)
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

export function AiPersonasScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  // 内部角色契约仅管理员/开发者调试可看(2026-12-23 与 Web /personas 同口径)
  const isAdminUser = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)

  const [personas, setPersonas] = useState<Persona[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<PersonaDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await requestJson<{ personas?: Persona[] }>('/api/personas')
      setPersonas(data.personas ?? [])
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isAdminUser) {
      setLoading(false)
      return
    }
    void load()
  }, [isAdminUser, load])

  const toggle = async (name: string) => {
    if (!isAdminUser) return
    if (selected === name) {
      setSelected(null)
      setDetail(null)
      return
    }
    setSelected(name)
    setDetail(null)
    setDetailLoading(true)
    try {
      const data = await requestJson<PersonaDetail>(`/api/personas/${encodeURIComponent(name)}`)
      setDetail(data)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setDetailLoading(false)
    }
  }

  const query = search.trim().toLowerCase()
  const filtered = query
    ? personas.filter(
        (p) => p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query),
      )
    : personas

  if (!isAdminUser) {
    return (
      <PageShell
        title="AI 人设"
        onBack={() => navigation.goBack()}
        backLabel="返回"
        colorScheme={resolvedTheme}
      >
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[styles.lead, { color: tk.text.secondary }]}>
            内部角色契约仅管理员可查看。
          </Text>
        </ScrollView>
      </PageShell>
    )
  }

  return (
    <PageShell
      title="AI 人设"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          每种人设就是一套固定的输入/输出契约，选对人设，AI 才知道该按什么格式交付。
        </Text>
        <SearchInput
          colorScheme={resolvedTheme}
          value={search}
          onChangeText={setSearch}
          placeholder="搜索名称或说明"
          accessibilityLabel="搜索名称或说明"
        />

        {error ? (
          <View
            style={[
              styles.banner,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.line.danger,
              },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <BlockLoading /> : null}
        {!loading && filtered.length === 0 ? (
          <>
            <Text style={{ color: tk.text.secondary }}>
              {query ? '没有匹配的人设。' : '还没有登记人设。'}
            </Text>
            <InlineAiAsk
              prompt={
                query
                  ? '没有匹配到 AI 人设，帮我换个关键词或推荐合适的人设'
                  : '还没有登记 AI 人设，帮我看看怎么创建和使用人设'
              }
              colorScheme={resolvedTheme}
            />
          </>
        ) : null}

        {filtered.map((persona) => {
          const isSelected = selected === persona.name
          return (
            <View key={persona.name} style={styles.section}>
              <Tappable
                onPress={() => void toggle(persona.name)}
                style={[
                  styles.card,
                  {
                    borderWidth: STROKE_WIDTH.base,
                    backgroundColor: tk.surface.card,
                    borderColor: isSelected ? tk.line.selected : tk.line.container,
                  },
                ]}
              >
                <View style={styles.cardHead}>
                  <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{persona.name}</Text>
                  <Text style={{ color: tk.text.tertiary }}>{isSelected ? '收起' : '展开'}</Text>
                </View>
                <Text style={{ color: tk.text.secondary }}>{persona.description || '—'}</Text>
              </Tappable>
              {isSelected ? (
                <View style={[styles.card, cardSurface(tk)]}>
                  {detailLoading ? <BlockLoading /> : null}
                  {detail ? (
                    <>
                      <SchemaView
                        title={t('eduAi.personas.inputSchema')}
                        schema={detail.input_schema}
                        tk={tk}
                      />
                      <SchemaView
                        title={t('eduAi.personas.outputSchema')}
                        schema={detail.output_schema}
                        tk={tk}
                      />
                    </>
                  ) : null}
                </View>
              ) : null}
            </View>
          )
        })}

        <Button variant="secondary" size="sm" onPress={() => void load()}>
          刷新列表
        </Button>
      </ScrollView>
    </PageShell>
  )
}

function SchemaView({
  title,
  schema,
  tk,
}: {
  title: string
  schema?: PersonaDetail['input_schema']
  tk: ReturnType<typeof getTokens>
}) {
  if (!schema || !schema.properties || Object.keys(schema.properties).length === 0) {
    return (
      <View style={{ gap: rnSpacing.xs }}>
        <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{title}</Text>
        <Text style={{ color: tk.text.secondary }}>无字段声明</Text>
      </View>
    )
  }
  return (
    <View style={{ gap: rnSpacing.xs }}>
      <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{title}</Text>
      {schema.description ? (
        <Text style={{ color: tk.text.secondary }}>{schema.description}</Text>
      ) : null}
      {Object.entries(schema.properties).map(([name, prop]) => {
        const required = schema.required?.includes(name)
        const type =
          prop.type === 'array' && prop.items?.type
            ? `array<${prop.items.type}>`
            : (prop.type ?? 'unknown')
        return (
          <View key={name} style={styles.field}>
            <Text style={[styles.fieldName, { color: tk.text.primary }]}>
              {name} · {type} {required ? '（必填）' : '（可选）'}
            </Text>
            {prop.description ? (
              <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>
                {prop.description}
              </Text>
            ) : null}
          </View>
        )
      })}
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
  section: { gap: rnSpacing.xs },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  field: { gap: rnSpacing['2xs'], paddingTop: rnSpacing.xs },
  fieldName: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
