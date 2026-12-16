// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GenAppBlocks — 生成式应用区块的原生只读渲染器。
 *
 * 覆盖首页最常见的 hero / text / rich_text / markdown / image / divider / card_grid /
 * stat / button / nav / tabs；表单、记录列表与自定义 HTML 属于工作区重交互，原生屏先给
 * 明确提示，不冒充已支持。
 */

import { StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnType, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { AppImage, Tappable } from '@ihui/ui-native'
import { tokens } from '../theme/active-tokens'

export interface GenAppBlockView {
  id?: string
  type: string
  hidden?: boolean
  props?: Record<string, unknown>
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function array(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []
}

export function GenAppBlocks({
  blocks,
  onOpenPage,
}: {
  blocks: GenAppBlockView[]
  onOpenPage: (path: string) => void
}) {
  return (
    <View style={styles.wrap}>
      {blocks.map((block, index) => {
        if (block.hidden) return null
        const key = block.id || `${block.type}-${index}`
        const props = block.props ?? {}
        switch (block.type) {
          case 'hero': {
            const image = text(props.image)
            return (
              <View
                key={key}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                {image ? (
                  <AppImage source={{ uri: image }} style={styles.heroImage} resizeMode="cover" />
                ) : null}
                <Text style={[styles.heroTitle, { color: tk.text.primary }]}>
                  {text(props.title, '欢迎使用')}
                </Text>
                {text(props.subtitle) ? (
                  <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
                    {text(props.subtitle)}
                  </Text>
                ) : null}
                {text(props.description) ? (
                  <Text style={[styles.body, { color: tk.text.secondary }]}>
                    {text(props.description)}
                  </Text>
                ) : null}
                {array(props.actions).map((action, i) => (
                  <Tappable
                    key={`${key}-action-${i}`}
                    style={[styles.button, { backgroundColor: tk.brand.cta }]}
                    onPress={() => {
                      const page = text(action.page)
                      if (page) onOpenPage(page)
                    }}
                  >
                    <Text style={{ color: tk.brand.ctaForeground }}>
                      {text(action.label, '进入')}
                    </Text>
                  </Tappable>
                ))}
              </View>
            )
          }
          case 'text':
          case 'rich_text':
          case 'markdown': {
            const title = text(props.title)
            return (
              <View
                key={key}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                {title ? (
                  <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>{title}</Text>
                ) : null}
                <Text style={[styles.body, { color: tk.text.secondary }]}>
                  {text(props.content, text(props.text, '暂无内容'))}
                </Text>
              </View>
            )
          }
          case 'image': {
            const uri = text(props.src, text(props.url))
            return uri ? (
              <AppImage key={key} source={{ uri }} style={styles.image} resizeMode="cover" />
            ) : null
          }
          case 'divider':
            // DSL 里的 divider 块渲染成留白:项目禁分割线(2026-12-14),用间距分组而不是画一条线
            return <View key={key} style={styles.divider} />
          case 'card_grid':
            return (
              <View key={key} style={styles.grid}>
                {text(props.title) ? (
                  <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
                    {text(props.title)}
                  </Text>
                ) : null}
                {array(props.items).map((item, i) => (
                  <View
                    key={`${key}-item-${i}`}
                    style={[
                      styles.card,
                      {
                        borderWidth: 1,
                        backgroundColor: tk.surface.card,
                        borderColor: tk.stroke.subtle,
                      },
                    ]}
                  >
                    <Text style={[styles.itemTitle, { color: tk.text.primary }]}>
                      {text(item.title, `条目 ${i + 1}`)}
                    </Text>
                    {text(item.description) ? (
                      <Text style={[styles.body, { color: tk.text.secondary }]}>
                        {text(item.description)}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )
          case 'stat':
            return (
              <View
                key={key}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
                  {text(props.title, '记录总数')}
                </Text>
                <Text style={[styles.stat, { color: tk.text.primary }]}>
                  {text(props.value, '—')}
                </Text>
                {text(props.description) ? (
                  <Text style={[styles.body, { color: tk.text.secondary }]}>
                    {text(props.description)}
                  </Text>
                ) : null}
              </View>
            )
          case 'button':
            return (
              <Tappable
                key={key}
                style={[styles.button, { backgroundColor: tk.brand.cta }]}
                onPress={() => {
                  const page = text(props.page)
                  if (page) onOpenPage(page)
                }}
              >
                <Text style={{ color: tk.brand.ctaForeground }}>{text(props.label, '继续')}</Text>
              </Tappable>
            )
          case 'nav':
          case 'tabs':
            return (
              <View key={key} style={styles.grid}>
                {array(props.items).map((item, i) => (
                  <Tappable
                    key={`${key}-nav-${i}`}
                    style={[
                      styles.chip,
                      {
                        borderWidth: 1,
                        backgroundColor: tk.surface.muted,
                        borderColor: tk.stroke.subtle,
                      },
                    ]}
                    onPress={() => {
                      const page = text(item.page)
                      if (page) onOpenPage(page)
                    }}
                  >
                    <Text style={{ color: tk.text.secondary }}>
                      {text(item.label, `页面 ${i + 1}`)}
                    </Text>
                  </Tappable>
                ))}
              </View>
            )
          case 'form':
          case 'record_list':
          case 'record_detail':
          case 'table':
          case 'chart':
          case 'modal':
          case 'video':
          case 'custom_html':
          case 'custom_react':
            return (
              <View
                key={key}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <Text style={[styles.body, { color: tk.text.secondary }]}>
                  {block.type === 'form' || block.type === 'record_list'
                    ? '表单与记录区块的数据管理请从应用的数据页进入。'
                    : `「${block.type}」区块暂以只读形态展示，编辑请回 Web 工作台。`}
                </Text>
              </View>
            )
          default:
            return (
              <View
                key={key}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <Text style={[styles.body, { color: tk.text.secondary }]}>
                  未知区块类型：{block.type}
                </Text>
              </View>
            )
        }
      })}
    </View>
  )
}

const tk = tokens

const styles = StyleSheet.create({
  wrap: { gap: rnSpacing['sm-loose'] },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.lg, gap: rnSpacing['xs-loose'] },
  heroImage: {
    width: '100%',
    height: 150,
    borderRadius: rnRadiusFor.card,
    marginBottom: rnSpacing['xs-loose'],
  },
  heroTitle: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  sectionTitle: {
    fontSize: rnType.titleLg.size,
    lineHeight: rnType.titleLg.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  itemTitle: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  body: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
  image: { width: '100%', height: 180, borderRadius: rnRadiusFor.card },
  divider: { height: rnSpacing.md },
  grid: { gap: rnSpacing.sm },
  chip: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  button: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing['sm-loose'],
    alignSelf: 'flex-start',
  },
  stat: {
    fontSize: rnType.displayXl.size,
    lineHeight: rnType.displayXl.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
