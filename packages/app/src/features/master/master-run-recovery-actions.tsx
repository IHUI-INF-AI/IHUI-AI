// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { rnSpacing } from '@ihui/design-tokens'
import { Button, Input } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'

/**
 * 失败任务三选一（Y1-Q2-04）：原样重试 / 换人重跑 / 改要求。
 *
 * 任务卡（master-tasks-card）与总管活动明细抽屉（MasterActivitySheet）共用同一组按钮；
 * 「改要求」原地展开输入框，确认后把新要求一并交给宿主，由宿主走既有预填/发送出口。
 */
export type MasterRunRecoveryKind = 'retry' | 'reassign' | 'modify'

export function MasterRunRecoveryActions({
  t,
  tk,
  initialGoal,
  onFollowup,
  testID,
}: {
  t: (key: string, values?: Record<string, unknown>) => string
  tk: AppThemeTokens
  initialGoal: string
  onFollowup: (kind: MasterRunRecoveryKind, revisedGoal?: string) => void
  testID?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(initialGoal)
  const styles = useMemo(
    () =>
      StyleSheet.create({
        wrap: { gap: rnSpacing.xs },
        row: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: rnSpacing.xs,
        },
        editor: { gap: rnSpacing.xs },
        editorActions: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: rnSpacing.xs,
        },
        input: { color: tk.text.primary },
      }),
    [tk],
  )

  const submit = () => {
    const revised = draft.trim()
    if (!revised) return
    onFollowup('modify', revised)
    setEditing(false)
  }

  return (
    <View style={styles.wrap} testID={testID}>
      <View style={styles.row}>
        <Button
          variant="ghost"
          size="xs"
          onPress={() => onFollowup('retry')}
          accessibilityLabel={t('masterTasks.retry')}
        >
          {t('masterTasks.retry')}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onPress={() => onFollowup('reassign')}
          accessibilityLabel={t('masterTasks.reassign')}
        >
          {t('masterTasks.reassign')}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onPress={() => {
            setDraft(initialGoal)
            setEditing(true)
          }}
          accessibilityLabel={t('masterTasks.modify')}
          testID={testID ? `${testID}-modify` : undefined}
        >
          {t('masterTasks.modify')}
        </Button>
      </View>
      {editing ? (
        <View style={styles.editor}>
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder={t('masterTasks.modifyPlaceholder')}
            accessibilityLabel={t('masterTasks.modifyPlaceholder')}
            style={styles.input}
            testID={testID ? `${testID}-input` : undefined}
          />
          <View style={styles.editorActions}>
            <Button
              variant="ghost"
              size="xs"
              disabled={draft.trim() === ''}
              onPress={submit}
              accessibilityLabel={t('masterTasks.modifySubmit')}
              testID={testID ? `${testID}-submit` : undefined}
            >
              {t('masterTasks.modifySubmit')}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onPress={() => setEditing(false)}
              accessibilityLabel={t('masterTasks.modifyCancel')}
            >
              {t('masterTasks.modifyCancel')}
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  )
}
