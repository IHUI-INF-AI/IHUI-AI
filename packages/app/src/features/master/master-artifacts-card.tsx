// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物卡片（2026-12-10 O76 第二十五刀），从产物屏的列表体原样抽出。
 */
import { ExternalLink, FileText } from 'lucide-react-native'
import { Text, View } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { MasterArtifactView } from './use-master-artifacts'
import { formatArtifactTime, kindLabel } from './master-artifacts-meta'
import type { createArtifactStyles } from './master-artifacts-styles'

export function MasterArtifactCard({
  item,
  t,
  tk,
  styles,
  onOpenArtifact,
  onError,
}: {
  item: MasterArtifactView
  t: (key: string, values?: Record<string, unknown>) => string
  tk: AppThemeTokens
  styles: ReturnType<typeof createArtifactStyles>
  onOpenArtifact?: (item: MasterArtifactView) => void | Promise<void>
  onError: (message: string) => void
}) {
              const published = item.status === 'published'
              const statusLabel =
                item.status === 'published'
                  ? t('masterArtifacts.published')
                  : item.status === 'draft'
                    ? t('masterArtifacts.draft')
                    : ''
              const agentLine = item.agentName
                ? t('masterArtifacts.byAgent', { name: item.agentName })
                : ''
              const timeLine = item.updatedAt
                ? t('masterArtifacts.updated', { time: formatArtifactTime(item.updatedAt) })
                : ''

              return (
                <View key={item.id} style={styles.card} testID={`master-artifact-${item.id}`}>
                  <View style={styles.cardTop}>
                    <View style={styles.kindBadge}>
                      <FileText size={12} color={tk.text.secondary} />
                      <Text style={styles.kindText}>{kindLabel(item.kind, t)}</Text>
                    </View>
                    {statusLabel ? (
                      <Text
                        style={[
                          styles.status,
                          { color: published ? tk.success.deepText : tk.text.secondary },
                        ]}
                      >
                        {statusLabel}
                      </Text>
                    ) : null}
                  </View>

                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>

                  {agentLine || timeLine ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {[agentLine, timeLine].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}

                  <View style={styles.cardFoot}>
                    {item.version > 0 ? (
                      <Text style={styles.version}>
                        {t('masterArtifacts.version', { version: item.version })}
                      </Text>
                    ) : (
                      <View />
                    )}
                    {onOpenArtifact ? (
                      <Tappable
                        onPress={() => {
                          onError('')
                          // 打开是宿主的活（下载/预览/唤起系统）。失败只在这里留一行提示，
                          // 不弹原生窗，也不让一条打不开的产物把整屏拖成错误态。
                          try {
                            const result = onOpenArtifact(item)
                            if (result && typeof result.then === 'function') {
                              void result.catch(() =>
                                onError(t('masterArtifacts.openFailed')),
                              )
                            }
                          } catch {
                            onError(t('masterArtifacts.openFailed'))
                          }
                        }}
                        style={styles.openBtn}
                        pressedStyle={styles.openPressed}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('masterArtifacts.open')} ${item.name}`}
                      >
                        <ExternalLink size={12} color={tk.brandAccent.deep} />
                        <Text style={styles.openText}>{t('masterArtifacts.open')}</Text>
                      </Tappable>
                    ) : null}
                  </View>
                </View>
              )
}
