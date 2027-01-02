// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { rnSpacing } from '@ihui/design-tokens'
import { Button, Input } from '@ihui/ui-native'
import { FieldError } from '../../components/FieldError'
import { useAppColorScheme } from '../../theme/color-scheme'
import type { AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

/**
 * 失败任务三选一（Y1-Q2-04）：原样重试 / 换人重跑 / 改要求。
 *
 * 任务卡（master-tasks-card）与总管活动明细抽屉（MasterActivitySheet）共用同一组按钮；
 * 传入 runId + onRetryRun 后，原样重试 / 换人重跑直接 POST 控制面，不再只预填总管输入框；
 * 「改要求」仍原地展开输入框，把新要求交给宿主。
 */
export type MasterRunRecoveryKind = 'retry' | 'reassign' | 'modify'

const ERROR_KEYS: Record<string, string> = {
  AGENT_RUN_NOT_RETRYABLE: 'masterTasks.errorNotRetryable',
  AGENT_RETRY_SNAPSHOT_MISSING: 'masterTasks.errorRetrySnapshotMissing',
  AGENT_REASSIGN_UNSUPPORTED: 'masterTasks.errorReassignUnsupported',
  AGENT_DEFINITION_NOT_FOUND: 'masterTasks.errorDefinitionNotFound',
}

export function MasterRunRecoveryActions({
  t,
  tk,
  initialGoal,
  onFollowup,
  runId,
  onRetryRun,
  onRetried,
  testID,
}: {
  t: TFunction
  tk: AppThemeTokens
  initialGoal: string
  onFollowup?: (kind: MasterRunRecoveryKind, revisedGoal?: string) => void
  /** 传入后原样重试 / 换人重跑直接走控制面。 */
  runId?: string
  onRetryRun?: (runId: string, reassignTo?: string) => Promise<void>
  onRetried?: () => void
  testID?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(initialGoal)
  const [reassigning, setReassigning] = useState(false)
  const [reassignTo, setReassignTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorText, setErrorText] = useState('')
  const colorScheme = useAppColorScheme()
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
        notice: { color: tk.text.secondary },
      }),
    [tk],
  )

  const submit = () => {
    const revised = draft.trim()
    if (!revised) return
    onFollowup?.('modify', revised)
    setEditing(false)
  }

  const executeRetry = async (target?: string) => {
    if (!runId || !onRetryRun || busy) return
    setBusy(true)
    setNotice('')
    setErrorText('')
    try {
      await onRetryRun(runId, target)
      setReassigning(false)
      setReassignTo('')
      setNotice(t('masterTasks.retrySuccess'))
      onRetried?.()
    } catch (error) {
      const raw = error instanceof Error ? error.message : ''
      const code = raw.split(':')[0]?.trim() ?? ''
      const key = ERROR_KEYS[code]
      setErrorText((key ? t(key) : '') || t('masterTasks.retryFailed'))
    } finally {
      setBusy(false)
    }
  }

  const direct = Boolean(runId && onRetryRun)

  return (
    <View style={styles.wrap} testID={testID}>
      <View style={styles.row}>
        <Button
          variant="ghost"
          size="xs"
          disabled={busy}
          onPress={() => {
            if (direct) void executeRetry()
            else onFollowup?.('retry')
          }}
          accessibilityLabel={t('masterTasks.retry')}
          testID={testID ? `${testID}-retry` : undefined}
        >
          {busy && direct ? t('masterTasks.retrying') : t('masterTasks.retry')}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          disabled={busy}
          onPress={() => {
            if (!direct) {
              onFollowup?.('reassign')
              return
            }
            setErrorText('')
            setNotice('')
            setReassigning((value) => !value)
          }}
          accessibilityLabel={t('masterTasks.reassign')}
          testID={testID ? `${testID}-reassign` : undefined}
        >
          {t('masterTasks.reassign')}
        </Button>
        {onFollowup ? (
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
        ) : null}
      </View>
      {reassigning && direct ? (
        <View style={styles.editor}>
          <Input
            value={reassignTo}
            onChangeText={setReassignTo}
            placeholder={t('masterTasks.reassignPlaceholder')}
            accessibilityLabel={t('masterTasks.reassignPlaceholder')}
            style={styles.input}
            testID={testID ? `${testID}-reassign-input` : undefined}
          />
          <View style={styles.editorActions}>
            <Button
              variant="ghost"
              size="xs"
              disabled={busy || reassignTo.trim() === ''}
              onPress={() => void executeRetry(reassignTo.trim())}
              accessibilityLabel={t('masterTasks.reassignSubmit')}
              testID={testID ? `${testID}-reassign-submit` : undefined}
            >
              {t('masterTasks.reassignSubmit')}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              disabled={busy}
              onPress={() => {
                setReassigning(false)
                setReassignTo('')
              }}
              accessibilityLabel={t('masterTasks.reassignCancel')}
            >
              {t('masterTasks.reassignCancel')}
            </Button>
          </View>
        </View>
      ) : null}
      {notice ? (
        <Text style={styles.notice} testID={testID ? `${testID}-notice` : undefined}>
          {notice}
        </Text>
      ) : null}
      <FieldError message={errorText} colorScheme={colorScheme} testID={testID ? `${testID}-error` : undefined} />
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
