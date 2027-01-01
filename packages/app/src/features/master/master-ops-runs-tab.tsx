// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 运行页签（2026-12-31 Q4-01）。
 * 对应 agent_ops 三个动作：dispatch（单智能体异步派发）、run_cancel（硬取消）、run_artifacts（查看产物引用）。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import { masterStatusLabel } from '@ihui/shared'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { useMasterRuns } from './use-master-ops'
import { OpsField } from './master-ops-field'

type Styles = ReturnType<typeof createMasterStyles>
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ACTIVE_STATUS = new Set(['queued', 'running', 'paused'])

function artifactLabel(item: unknown): string {
  if (typeof item === 'string') return item
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    const row = item as Record<string, unknown>
    for (const key of ['name', 'title', 'path', 'filePath', 'url', 'fileName', 'label']) {
      const value = row[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
  }
  try {
    return JSON.stringify(item).slice(0, 200)
  } catch {
    return String(item)
  }
}

export function MasterOpsRunsTab({
  request,
  styles,
}: {
  request: MasterRequest
  styles: Styles
}) {
  const t = useMasterT()
  const hook = useMasterRuns(request)
  const [agentRef, setAgentRef] = useState('')
  const [goal, setGoal] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [cancelTarget, setCancelTarget] = useState<string | null>(null)

  const submitDispatch = async () => {
    setFormError('')
    setNotice('')
    if (!goal.trim()) {
      setFormError(t('master.opsHub.runs.goalRequired'))
      return
    }
    const ref = agentRef.trim()
    const result = await hook.dispatch(
      UUID_RE.test(ref) ? { goal, definitionId: ref } : { goal, ...(ref ? { name: ref } : {}) },
    )
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    setGoal('')
    setNotice(
      result.value.runId
        ? t('master.opsHub.runs.dispatchDone', { id: result.value.runId })
        : t('master.opsHub.runs.dispatchDoneNoId'),
    )
  }

  return (
    <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
      <Text style={styles.sheetHint}>{t('master.opsHub.runs.dispatchHint')}</Text>
      <View style={{ marginTop: rnSpacing.sm }}>
        <OpsField
          styles={styles}
          label={t('master.opsHub.runs.agentLabel')}
          value={agentRef}
          onChangeText={setAgentRef}
          placeholder={t('master.opsHub.runs.agentPlaceholder')}
          busy={hook.dispatching}
        />
        <OpsField
          styles={styles}
          label={t('master.opsHub.runs.goalLabel')}
          value={goal}
          onChangeText={setGoal}
          placeholder={t('master.opsHub.runs.goalPlaceholder')}
          multiline
          busy={hook.dispatching}
        />
        <Button
          variant="outline"
          size="xs"
          disabled={hook.dispatching}
          onPress={() => void submitDispatch()}
          accessibilityLabel={t('master.opsHub.runs.dispatch')}
        >
          <Text style={styles.headerActionText}>
            {hook.dispatching ? t('master.opsHub.runs.dispatching') : t('master.opsHub.runs.dispatch')}
          </Text>
        </Button>
      </View>
      {formError ? <Text style={styles.sheetHint}>{formError}</Text> : null}
      {notice ? <Text style={styles.sheetHint}>{notice}</Text> : null}

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: rnSpacing.md,
          marginBottom: rnSpacing.xs,
        }}
      >
        <Text style={styles.sheetTitle}>{t('master.opsHub.runs.listTitle')}</Text>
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
      {hook.error ? <Text style={styles.sheetHint}>{hook.error}</Text> : null}
      {hook.loading && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {!hook.loading && !hook.error && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.runs.empty')}</Text>
      ) : null}
      {hook.items.map((run) => {
        const active = ACTIVE_STATUS.has(run.status)
        const busy = hook.busyId === run.id
        const loaded = hook.artifactsByRun[run.id]
        const confirming = cancelTarget === run.id
        return (
          <View key={run.id} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
            <Text style={styles.sheetHint}>
              {masterStatusLabel(run.status)}
              {run.definitionName ? ` · ${run.definitionName}` : ''}
              {run.artifactCount > 0
                ? ` · ${t('master.opsHub.runs.artifactCount', { count: run.artifactCount })}`
                : ''}
            </Text>
            <Text style={styles.sheetTitle} numberOfLines={3}>
              {run.goal || t('master.opsHub.runs.untitled')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm }}>
              <Button
                variant="outline"
                size="xs"
                disabled={busy}
                onPress={() => void hook.loadArtifacts(run.id)}
                accessibilityLabel={t('master.opsHub.runs.artifacts')}
              >
                <Text style={styles.headerActionText}>
                  {busy && !confirming
                    ? t('master.opsHub.common.loading')
                    : t('master.opsHub.runs.artifacts')}
                </Text>
              </Button>
              {active ? (
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onPress={() => setCancelTarget(confirming ? null : run.id)}
                  accessibilityLabel={t('master.opsHub.runs.cancel')}
                >
                  <Text style={styles.headerActionText}>{t('master.opsHub.runs.cancel')}</Text>
                </Button>
              ) : null}
            </View>
            {confirming ? (
              <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
                <Text style={styles.sheetHint}>{t('master.opsHub.runs.cancelConfirm')}</Text>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onPress={async () => {
                    setFormError('')
                    setNotice('')
                    const result = await hook.cancel(run.id)
                    if (!result.ok) {
                      setFormError(result.message)
                      return
                    }
                    setCancelTarget(null)
                    setNotice(t('master.opsHub.runs.cancelDone'))
                  }}
                  accessibilityLabel={t('master.opsHub.common.confirm')}
                >
                  <Text style={styles.headerActionText}>{t('master.opsHub.common.confirm')}</Text>
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onPress={() => setCancelTarget(null)}
                  accessibilityLabel={t('master.opsHub.common.cancel')}
                >
                  <Text style={styles.headerActionText}>{t('master.opsHub.common.cancel')}</Text>
                </Button>
              </View>
            ) : null}
            {loaded ? (
              <View style={{ gap: rnSpacing.xs }}>
                {loaded.items.length === 0 ? (
                  <Text style={styles.sheetHint}>{t('master.opsHub.runs.artifactsEmpty')}</Text>
                ) : (
                  loaded.items.map((item, index) => (
                    <Text key={`${run.id}-artifact-${index}`} style={styles.sheetHint}>
                      · {artifactLabel(item)}
                    </Text>
                  ))
                )}
              </View>
            ) : null}
          </View>
        )
      })}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
