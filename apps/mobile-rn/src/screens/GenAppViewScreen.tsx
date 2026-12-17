// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GenAppViewScreen — 生成式应用的原生浏览屏。
 *
 * 两种入口共用：`/apps/[appId]` 私有工作区（按 appId 拉 `GET /api/gen-apps/:id`）
 * 与 `/s/[code]` 公开分享（拉 `GET /api/public/gen-apps/:code`）。共用原生区块渲染器，
 * 不再把 Web 工作区塞进 WebView。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { Button, Loading, Tappable } from '@ihui/ui-native'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { GenAppBlocks, type GenAppBlockView } from './GenAppBlocks'
import Empty from '../components/common/Empty'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = {
  key: string
  name: string
  params?: { appId?: string; code?: string; title?: string; pagePath?: string }
}

interface AppPage {
  id?: string
  path?: string
  title?: string
  blocks?: GenAppBlockView[]
}

interface AppSpec {
  name?: string
  description?: string
  pages?: AppPage[]
  blocks?: GenAppBlockView[]
}

interface AppPayload {
  id?: string
  name: string
  description?: string | null
  spec?: AppSpec | string
  publishedSpec?: AppSpec | string | null
}

interface PublicPayload {
  app: AppPayload
  viewer?: { role?: string }
}

function normalizePath(value: string | undefined): string {
  return (value ?? '').replace(/^\/+/, '').replace(/\/+$/, '')
}

function parseSpec(value: AppSpec | string | null | undefined): AppSpec | null {
  if (!value) return null
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as AppSpec
    } catch {
      return null
    }
  }
  return value
}

export function GenAppViewScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const { resolvedTheme } = useTheme()
  const params = route.params ?? {}
  const [payload, setPayload] = useState<AppPayload | null>(null)
  const [role, setRole] = useState('')
  const [pagePath, setPagePath] = useState(normalizePath(params.pagePath))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (params.code) {
        const res = await fetchApi<PublicPayload>(
          `/api/public/gen-apps/${encodeURIComponent(params.code)}`,
        )
        if (!res.success || !res.data?.app) throw new Error(res.error ?? '应用加载失败')
        setPayload(res.data.app)
        setRole(res.data.viewer?.role ?? 'visitor')
      } else if (params.appId) {
        const res = await fetchApi<AppPayload>(`/api/gen-apps/${encodeURIComponent(params.appId)}`)
        if (!res.success || !res.data) throw new Error(res.error ?? '应用加载失败')
        setPayload(res.data)
        setRole('owner')
      } else {
        throw new Error('缺少应用标识')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '应用加载失败')
    } finally {
      setLoading(false)
    }
  }, [params.appId, params.code])

  useEffect(() => {
    void load()
  }, [load])

  const spec = useMemo(
    () => parseSpec(payload?.publishedSpec) ?? parseSpec(payload?.spec),
    [payload],
  )
  const pages = spec?.pages ?? []
  const currentPage =
    pages.find((page) => normalizePath(page.path) === pagePath) ?? pages[0] ?? null
  const blocks = currentPage?.blocks ?? spec?.blocks ?? []
  const tk = tokens

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={params.title || payload?.name || '应用'}
          />
          <Text style={[styles.title, { color: tk.text.primary }]} numberOfLines={1}>
            {payload?.name || params.title || '应用'}
          </Text>
          {payload?.description ? (
            <Text style={[styles.subtitle, { color: tk.text.secondary }]} numberOfLines={2}>
              {payload.description}
            </Text>
          ) : null}
          {role ? (
            <Text style={[styles.role, { color: tk.text.secondary }]}>
              {role === 'owner'
                ? '你是应用所有者'
                : role === 'data_manager'
                  ? '你是数据管理员'
                  : '访客视图'}
            </Text>
          ) : null}
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在打开应用…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            <Text style={[styles.retry, { color: tk.text.primary }]}>重试</Text>
          </Button>
        </View>
      ) : !spec ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>
            应用定义为空或格式不合法，无法在 App 内渲染。
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={payload?.name || params.title || '应用'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          {pages.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pageNav}
            >
              {pages.map((page, index) => {
                const target = normalizePath(page.path)
                const active = normalizePath(currentPage?.path) === target
                return (
                  <Tappable
                    key={page.id || `${target}-${index}`}
                    onPress={() => setPagePath(target)}
                    style={[
                      styles.pageChip,
                      {
                        borderWidth: STROKE_WIDTH.base,
                        backgroundColor: active ? tk.brand.cta : tk.surface.muted,
                        borderColor: tk.stroke.subtle,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? tk.brand.ctaForeground : tk.text.secondary }}>
                      {page.title || `页面 ${index + 1}`}
                    </Text>
                  </Tappable>
                )
              })}
            </ScrollView>
          ) : null}
          {currentPage?.title ? (
            <Text style={[styles.pageTitle, { color: tk.text.primary }]}>{currentPage.title}</Text>
          ) : null}
          {blocks.length === 0 ? (
            <Empty text="这个页面还没有配置区块" bare />
          ) : (
            <GenAppBlocks blocks={blocks} onOpenPage={(path) => setPagePath(normalizePath(path))} />
          )}
          <Text style={[styles.footer, { color: tk.text.secondary }]}>
            由 IHUI 声明式应用在 App 内原生渲染；表单与数据管理请进入应用的数据页。
          </Text>
        </ScrollView>
      )}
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
  subtitle: { ...rnType.bodySm },
  role: { fontSize: rnType.label.size },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  pageNav: { gap: rnSpacing.sm, paddingBottom: rnSpacing['2xs'] },
  pageChip: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  pageTitle: {
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  footer: { ...rnType.label, marginTop: rnSpacing['xs-loose'] },
  hint: { ...rnType.body, textAlign: 'center', paddingHorizontal: rnSpacing['2xl'] },
  retry: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
