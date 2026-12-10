// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 一条待确认申请卡（2026-12-10 O76 第二十六刀），从屏内列表体原样抽出。
 */
import { Check, ShieldAlert, X } from 'lucide-react-native'
import { Pressable, Text, TextInput, View, type ViewStyle } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { impactLine, shortWhen, type MasterApprovalSummary } from './master-approvals-meta'
import type { createApprovalStyles } from './master-approvals-styles'

export function MasterApprovalItemCard({
  item,
  t,
  tk,
  styles,
  locale,
  openId,
  typedName,
  setTypedName,
  busy,
  failure,
  nameFocused,
  setNameFocused,
  setOpenId,
  setFailure,
  submit,
}: {
  item: MasterApprovalSummary
  t: (key: string, values?: Record<string, unknown>) => string
  tk: AppThemeTokens
  styles: ReturnType<typeof createApprovalStyles>
  locale: string
  openId: string
  typedName: string
  setTypedName: (value: string) => void
  busy: string
  failure: { id: string; message: string } | null
  nameFocused: boolean
  setNameFocused: (value: boolean) => void
  setOpenId: (value: string) => void
  setFailure: (value: { id: string; message: string } | null) => void
  submit: (kind: 'approve' | 'reject', item: MasterApprovalSummary) => Promise<void>
}) {
            const open = openId === item.id
            const matched = typedName.trim() === item.definitionName
            const when = shortWhen(item.expiresAt, locale)
            const impact = impactLine(item.impactFindings ?? [])
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <ShieldAlert size={14} color={tk.warning.amberText} />
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {t('masterApprovals.deleteTitle', { name: item.definitionName })}
                  </Text>
                </View>

                {impact ? <Text style={styles.meta}>{impact}</Text> : null}
                {when ? <Text style={styles.meta}>{when}</Text> : null}
                {item.reason ? (
                  <Text style={styles.meta} numberOfLines={2}>
                    {t('masterApprovals.reasonLabel')}
                    {item.reason}
                  </Text>
                ) : null}

                {failure?.id === item.id ? (
                  <Text style={styles.error}>{failure.message}</Text>
                ) : null}

                {open ? (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmHint}>
                      {t('masterApprovals.confirmHint', { name: item.definitionName })}
                    </Text>
                    <TextInput
                      value={typedName}
                      onChangeText={setTypedName}
                      placeholder={item.definitionName}
                      placeholderTextColor={tk.text.tertiary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[styles.input, nameFocused ? styles.inputFocused : null] as never}
                      onFocus={() => setNameFocused(true)}
                      onBlur={() => setNameFocused(false)}
                      accessibilityLabel={t('masterApprovals.confirmHint', {
                        name: item.definitionName,
                      })}
                    />
                    {typedName.length > 0 && !matched ? (
                      <Text style={styles.mismatch}>{t('masterApprovals.mismatch')}</Text>
                    ) : null}
                    <View style={styles.confirmFoot}>
                      <Pressable
                        onPress={() => void submit('reject', item)}
                        disabled={busy !== ''}
                        style={styles.ghostButton as ViewStyle}
                        accessibilityRole="button"
                      >
                        <X size={13} color={tk.text.secondary} />
                        <Text style={styles.ghostText}>{t('masterApprovals.reject')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void submit('approve', item)}
                        disabled={!matched || busy !== ''}
                        style={[
                          styles.dangerButton,
                          !matched || busy !== '' ? styles.disabled : null,
                        ]}
                        accessibilityRole="button"
                      >
                        <Check size={13} color="#fff" />
                        <Text style={styles.dangerText}>
                          {busy === `${item.id}:approve`
                            ? t('masterApprovals.busy')
                            : t('masterApprovals.approve')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.cardFoot}>
                    <Pressable
                      onPress={() => {
                        setOpenId(item.id)
                        setTypedName('')
                        setFailure(null)
                      }}
                      style={styles.ghostButton as ViewStyle}
                      accessibilityRole="button"
                    >
                      <Text style={styles.ghostText}>{t('masterApprovals.review')}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )
}
