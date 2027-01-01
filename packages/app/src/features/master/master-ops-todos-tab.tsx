// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 公司待办页签（2026-12-31 Q4-01）。
 * 对应 company_ops 三个待办动作：todos_list / todo_claim / todo_resolve（resolved 或 ignored，必须带说明）。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { useMasterTodos } from './use-master-ops'
import { OpsField } from './master-ops-field'

type Styles = ReturnType<typeof createMasterStyles>

export function MasterOpsTodosTab({
  request,
  styles,
}: {
  request: MasterRequest
  styles: Styles
}) {
  const t = useMasterT()
  const hook = useMasterTodos(request)
  const [resolveTarget, setResolveTarget] = useState<{
    id: string
    status: 'resolved' | 'ignored'
  } | null>(null)
  const [note, setNote] = useState('')
  const [actionError, setActionError] = useState('')

  const severityLabel = (severity: string): string => {
    if (severity === 'blocker') return t('master.opsHub.todos.severity.blocker')
    if (severity === 'info') return t('master.opsHub.todos.severity.info')
    return t('master.opsHub.todos.severity.warn')
  }

  return (
    <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: rnSpacing.sm,
        }}
      >
        <Text style={styles.sheetHint}>
          {t('master.opsHub.todos.total', { count: hook.total })}
        </Text>
        <Button
          variant="outline"
          size="xs"
          disabled={hook.loading}
          onPress={() => void hook.refresh()}
          accessibilityLabel={t('master.opsHub.common.refresh')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.common.refresh')}</Text>
        </Button>
      </View>
      {actionError ? <Text style={styles.sheetHint}>{actionError}</Text> : null}
      {hook.error ? <Text style={styles.sheetHint}>{hook.error}</Text> : null}
      {hook.loading && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {!hook.loading && !hook.error && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.todos.empty')}</Text>
      ) : null}
      {hook.items.map((item) => {
        const resolving = resolveTarget?.id === item.id
        const busy = hook.busyId === item.id
        return (
          <View key={item.id} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
            <Text style={styles.sheetHint}>
              {severityLabel(item.severity)}
              {item.sourceType ? ` · ${item.sourceType}` : ''}
              {item.assigneeId ? ` · ${t('master.opsHub.todos.assigned')}` : ''}
            </Text>
            <Text style={styles.sheetTitle}>{item.title}</Text>
            {item.detail ? <Text style={styles.sheetHint}>{item.detail}</Text> : null}
            {item.actionHint ? <Text style={styles.sheetHint}>{item.actionHint}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm }}>
              <Button
                variant="outline"
                size="xs"
                disabled={busy}
                onPress={async () => {
                  setActionError('')
                  const result = await hook.claim(item.id, !item.assigneeId)
                  if (!result.ok) setActionError(result.message)
                }}
                accessibilityLabel={
                  item.assigneeId ? t('master.opsHub.todos.unclaim') : t('master.opsHub.todos.claim')
                }
              >
                <Text style={styles.headerActionText}>
                  {item.assigneeId
                    ? t('master.opsHub.todos.unclaim')
                    : t('master.opsHub.todos.claim')}
                </Text>
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={busy}
                onPress={() => {
                  setActionError('')
                  setNote('')
                  setResolveTarget(
                    resolving && resolveTarget?.status === 'resolved'
                      ? null
                      : { id: item.id, status: 'resolved' },
                  )
                }}
                accessibilityLabel={t('master.opsHub.todos.resolve')}
              >
                <Text style={styles.headerActionText}>{t('master.opsHub.todos.resolve')}</Text>
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={busy}
                onPress={() => {
                  setActionError('')
                  setNote('')
                  setResolveTarget(
                    resolving && resolveTarget?.status === 'ignored'
                      ? null
                      : { id: item.id, status: 'ignored' },
                  )
                }}
                accessibilityLabel={t('master.opsHub.todos.ignore')}
              >
                <Text style={styles.headerActionText}>{t('master.opsHub.todos.ignore')}</Text>
              </Button>
            </View>
            {resolving && resolveTarget ? (
              <View style={{ gap: rnSpacing.xs, marginTop: rnSpacing.xs }}>
                <Text style={styles.sheetHint}>
                  {resolveTarget.status === 'resolved'
                    ? t('master.opsHub.todos.resolveHint')
                    : t('master.opsHub.todos.ignoreHint')}
                </Text>
                <OpsField
                  styles={styles}
                  label={t('master.opsHub.todos.note')}
                  value={note}
                  onChangeText={setNote}
                  multiline
                  busy={busy}
                />
                <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={busy}
                    onPress={async () => {
                      setActionError('')
                      const result = await hook.resolve(item.id, resolveTarget.status, note)
                      if (!result.ok) {
                        setActionError(result.message)
                        return
                      }
                      setResolveTarget(null)
                      setNote('')
                    }}
                    accessibilityLabel={t('master.opsHub.todos.confirm')}
                  >
                    <Text style={styles.headerActionText}>{t('master.opsHub.todos.confirm')}</Text>
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={busy}
                    onPress={() => {
                      setResolveTarget(null)
                      setNote('')
                    }}
                    accessibilityLabel={t('master.opsHub.common.cancel')}
                  >
                    <Text style={styles.headerActionText}>
                      {t('master.opsHub.common.cancel')}
                    </Text>
                  </Button>
                </View>
              </View>
            ) : null}
          </View>
        )
      })}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
