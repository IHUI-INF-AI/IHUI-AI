// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DocsScreen — 文档中心（原生）。
 *
 * 对应 Web `/docs/**` 的 20 个目录页：目录结构与 Web 路由一一对应（内置常量，
 * web 增删目录时两处同批）；正文走 `/api/docs?category=` 与 `/api/docs/:slug`
 * —— 与 Web 文档详情同一份已发布文档库。
 *
 * 为什么不是 20 个手写屏：Web 那 20 页的正文是手写 JSX，App 再抄一份必然漂移
 * （AGENTS.md §6 单一真相源）。本屏给的是「真目录 + 真正文来源」，正文未发布时
 * 明确说未发布，不拿占位文案冒充。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BLOG_POSTS, getBlogPost } from '@ihui/shared/data/blog'
import { BrandHero, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Input, Refreshable, Tappable } from '@ihui/ui-native'
import { ChevronRight } from 'lucide-react-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface DocEntry {
  /** 与 web 路由同名的 slug：/docs/<key> 与 /docs/<key> 详情取数同键 */
  key: string
  title: string
  desc: string
  group: '入门' | '手册' | '能力' | '部署'
}

/** 目录常量：与 apps/web/app/(main)/docs 下的 20 个 page.tsx 逐一对应 */
const CATALOG: readonly DocEntry[] = [
  { key: 'docs', title: '文档中心', desc: '全部文档入口与分类导航', group: '入门' },
  { key: 'quickstart', title: '快速开始', desc: '五分钟跑通第一次对话', group: '入门' },
  {
    key: 'manual/getting-started',
    title: '上手手册',
    desc: '账号、工作区与第一条智能体任务',
    group: '入门',
  },
  { key: 'manual', title: '使用手册', desc: '按功能域划分的操作手册总览', group: '手册' },
  {
    key: 'manual/account',
    title: '账号与登录',
    desc: '手机号、第三方登录与安全设置',
    group: '手册',
  },
  { key: 'manual/ai-chat', title: 'AI 对话', desc: '会话、模型切换、附件与产物', group: '手册' },
  { key: 'manual/agent', title: '智能体', desc: '创建、编排、派活与回收', group: '手册' },
  { key: 'manual/knowledge-base', title: '知识库', desc: '上传、切分、检索与引用', group: '手册' },
  { key: 'manual/billing', title: '计费与额度', desc: '积分、订阅与发票', group: '手册' },
  {
    key: 'manual/developer-access',
    title: '开发者接入',
    desc: 'API Key、限流与错误码',
    group: '手册',
  },
  { key: 'manual/faq', title: '常见问题', desc: '高频疑问与排查步骤', group: '手册' },
  { key: 'api', title: 'API 参考', desc: 'OpenAI 兼容端点与鉴权', group: '能力' },
  { key: 'mcp', title: 'MCP 工具', desc: 'Model Context Protocol 接入', group: '能力' },
  { key: 'models', title: '模型矩阵', desc: '可用模型、能力与价格', group: '能力' },
  { key: 'rag', title: 'RAG 检索', desc: '知识增强的取数与召回', group: '能力' },
  { key: 'agent', title: 'Agent 开发', desc: '工具调用、记忆与工作流', group: '能力' },
  { key: 'workflow', title: '工作流', desc: '可视化编排与定时触发', group: '能力' },
  { key: 'team', title: '团队协作', desc: '成员、角色与共享资源', group: '能力' },
  { key: 'self-host', title: '自托管部署', desc: '私有化安装与升级', group: '部署' },
  { key: 'compare', title: '方案对比', desc: '与常见方案的差异说明', group: '部署' },
]

const GROUPS = ['入门', '手册', '能力', '部署'] as const

interface DocRow {
  slug?: string
  title?: string
  content?: string
  category?: string
}

export function DocsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<Record<'Docs', { slug?: string; blogSlug?: string }>, 'Docs'>>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [keyword, setKeyword] = useState('')
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [openBlog, setOpenBlog] = useState<string | null>(null)
  const [detail, setDetail] = useState<DocRow | null>(null)
  const [detailState, setDetailState] = useState<'idle' | 'loading' | 'ok' | 'missing'>('idle')
  const [published, setPublished] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  const loadCount = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchApi<{ list?: DocRow[] }>('/api/docs')
      setPublished(res.success && Array.isArray(res.data?.list) ? res.data.list.length : 0)
    } catch {
      setPublished(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadCount()
  }, [loadCount])

  const open = useCallback(async (key: string) => {
    setOpenKey(key)
    setDetail(null)
    setDetailState('loading')
    try {
      const res = await fetchApi<{ doc?: DocRow }>(`/api/docs/${encodeURIComponent(key)}`)
      if (res.success && res.data?.doc) {
        setDetail(res.data.doc)
        setDetailState('ok')
        return
      }
      setDetailState('missing')
    } catch {
      setDetailState('missing')
    }
  }, [])

  const visible = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) return CATALOG
    return CATALOG.filter(
      (e) =>
        e.title.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q) || e.key.includes(q),
    )
  }, [keyword])

  const visiblePosts = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) return BLOG_POSTS
    return BLOG_POSTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((tag) => tag.toLowerCase().includes(q)),
    )
  }, [keyword])

  // 深链 docs/:slug 带的是「要看哪一篇」。进来直接把正文拉起来，
  // 停在文档目录上等于让人再点一次——带 slug 却落列表就是深链失效。
  const deepDocSlug = route.params?.slug
  const deepBlogSlug = route.params?.blogSlug
  useEffect(() => {
    if (deepBlogSlug) setOpenBlog(deepBlogSlug)
  }, [deepBlogSlug])
  useEffect(() => {
    if (!deepDocSlug || openKey) return
    void open(deepDocSlug)
  }, [deepDocSlug, openKey, open])

  const card = {
    backgroundColor: tk.surface.card,
    borderColor: tk.stroke.default,
    borderWidth: STROKE_WIDTH.base,
  }

  const renderBody = (content: string) =>
    content
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .slice(0, 400)
      .map((line, i) => {
        const head = /^#{1,6}\s+/.test(line)
        const text = line.replace(/^#{1,6}\s+/, '').replace(/[*`]/g, '')
        return (
          <Text
            key={i}
            style={{
              color: head ? tk.text.primary : tk.text.secondary,
              fontSize: head ? rnType.body.size : rnType.bodySm.size,
              fontWeight: head ? FONT_WEIGHTS.semibold : FONT_WEIGHTS.regular,
            }}
          >
            {text}
          </Text>
        )
      })

  if (openBlog) {
    const post = getBlogPost(openBlog)
    return (
      <PageShell
        title={post?.title ?? '博客'}
        onBack={() => setOpenBlog(null)}
        backLabel="返回"
        colorScheme={resolvedTheme}
      >
        <ScrollView contentContainerStyle={styles.body}>
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={post?.title ?? '博客'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          {post ? (
            <>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                {post.date}
                {post.category ? ` · ${post.category}` : ''} · 约 {post.readMinutes} 分钟
              </Text>
              {post.description ? (
                <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>
                  {post.description}
                </Text>
              ) : null}
              <View style={[styles.card, card]}>{renderBody(post.content)}</View>
            </>
          ) : (
            <View style={[styles.card, card]}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                没有找到这篇博客
              </Text>
            </View>
          )}
        </ScrollView>
      </PageShell>
    )
  }

  if (openKey) {
    const entry = CATALOG.find((e) => e.key === openKey)
    return (
      <PageShell
        title={entry?.title ?? '文档'}
        onBack={() => {
          setOpenKey(null)
          setDetail(null)
          setDetailState('idle')
        }}
        backLabel="返回"
        colorScheme={resolvedTheme}
      >
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>
            {entry?.desc}
          </Text>
          {detailState === 'loading' ? (
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>读取中…</Text>
          ) : null}
          {detailState === 'ok' && detail?.content ? (
            <View style={[styles.card, card]}>{renderBody(detail.content)}</View>
          ) : null}
          {detailState === 'missing' ? (
            <View style={[styles.card, card]}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                这篇正文还没发布到文档库
              </Text>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                本篇在文档库中暂无已发布正文；目录与入口已就绪，待内容同步后可直接在此阅读。
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </PageShell>
    )
  }

  return (
    <PageShell
      title="文档中心"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={<Refreshable refreshing={loading} onRefresh={() => void loadCount()} />}
      >
        <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>
          目录与 Web 文档中心一一对应；点进去读的是同一份已发布文档库
          {published === null ? '' : `（当前 ${published} 篇已发布）`}。
        </Text>

        <Input
          plain
          value={keyword}
          onChangeText={setKeyword}
          placeholder="搜文档标题或关键词"
          style={[styles.search, card]}
        />

        {GROUPS.map((group) => {
          const items = visible.filter((e) => e.group === group)
          if (items.length === 0) return null
          return (
            <View key={group} style={{ gap: rnSpacing['2xs'] }}>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                {group}
              </Text>
              {items.map((entry) => (
                <Tappable
                  key={entry.key}
                  onPress={() => void open(entry.key)}
                  style={[styles.row, card]}
                >
                  <View style={styles.flex1}>
                    <Text
                      style={{
                        color: tk.text.primary,
                        fontSize: rnType.bodySm.size,
                        lineHeight: rnType.bodySm.lineHeight,
                        fontWeight: FONT_WEIGHTS.semibold,
                      }}
                    >
                      {entry.title}
                    </Text>
                    <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                      {entry.desc}
                    </Text>
                  </View>
                  <ChevronRight size={ICON_SIZES.sm} color={tk.text.tertiary} />
                </Tappable>
              ))}
            </View>
          )
        })}

        {visiblePosts.length > 0 ? (
          <View style={{ gap: rnSpacing['2xs'] }}>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>博客</Text>
            {visiblePosts.map((post) => (
              <Tappable
                key={post.slug}
                onPress={() => setOpenBlog(post.slug)}
                style={[styles.row, card]}
              >
                <View style={styles.flex1}>
                  <Text
                    style={{
                      color: tk.text.primary,
                      fontSize: rnType.bodySm.size,
                      lineHeight: rnType.bodySm.lineHeight,
                      fontWeight: FONT_WEIGHTS.semibold,
                    }}
                  >
                    {post.title}
                  </Text>
                  <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                    {post.date} · 约 {post.readMinutes} 分钟
                    {post.description ? ` · ${post.description}` : ''}
                  </Text>
                </View>
                <ChevronRight size={ICON_SIZES.sm} color={tk.text.tertiary} />
              </Tappable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing['2xs'], padding: rnSpacing.md },
  row: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.card,
    flexDirection: 'row',
    gap: rnSpacing.sm,
    padding: rnSpacing.md,
  },
  flex1: { flex: 1, gap: rnSpacing['2xs'] },
  search: {
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
