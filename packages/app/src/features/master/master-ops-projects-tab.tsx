// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 项目与运维页签（2026-12-31 Q4-01）。
 * 覆盖 project_ops 四动作（status / health / deploy_logs / deploy）与 master_memory.project_brief 项目档案。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { resolveMasterT, useMasterT } from './master-i18n'
import { useMasterProjects, type ProjectOpsAction } from './use-master-ops'
import { OpsField } from './master-ops-field'

type Styles = ReturnType<typeof createMasterStyles>

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : ''
}

function formatOpsResult(action: ProjectOpsAction, data: Record<string, unknown>): string {
  const t = resolveMasterT()
  const out: string[] = []
  if (action === 'status') {
    const repo = asRecord(data.repo)
    if (str(repo.branch)) {
      out.push(`${t('master.opsHub.projects.branch')}: ${str(repo.branch)}`)
    }
    if (str(repo.head)) out.push(`${t('master.opsHub.projects.head')}: ${str(repo.head)}`)
    if (repo.dirtyAvailable === true && typeof repo.dirtyCount === 'number') {
      out.push(`${t('master.opsHub.projects.dirty')}: ${repo.dirtyCount}`)
    } else if (repo.dirtyAvailable === false) {
      out.push(t('master.opsHub.projects.dirtyUnavailable'))
    }
    const deploy = asRecord(data.deploy)
    out.push(
      deploy.pendingRequest
        ? t('master.opsHub.projects.pendingYes')
        : t('master.opsHub.projects.pendingNo'),
    )
    const health = asRecord(data.health)
    out.push(
      health.allServicesOk
        ? t('master.opsHub.projects.servicesOk')
        : t('master.opsHub.projects.servicesDown'),
    )
    if (deploy.deployInProgress) out.push(t('master.opsHub.projects.deploying'))
    return out.join('\n')
  }
  if (action === 'health') {
    const health = data.health ? asRecord(data.health) : data
    out.push(
      health.allServicesOk
        ? t('master.opsHub.projects.servicesOk')
        : t('master.opsHub.projects.servicesDown'),
    )
    const services = Array.isArray(health.services) ? health.services : []
    for (const raw of services) {
      const svc = asRecord(raw)
      const name = str(svc.name) || 'service'
      const ok = svc.ok === true
      out.push(
        `${name}：${ok ? t('master.opsHub.projects.serviceOk') : t('master.opsHub.projects.serviceDown')}${ok ? '' : `（${str(svc.status) || str(svc.error) || t('master.opsHub.projects.serviceDown')}）`}`,
      )
    }
    return out.join('\n')
  }
  if (action === 'deploy_logs') {
    const rows = Array.isArray(data.lines)
      ? data.lines.filter((line): line is string => typeof line === 'string')
      : []
    if (rows.length === 0) return t('master.opsHub.projects.logsEmpty')
    return rows.slice(-40).join('\n')
  }
  if (action === 'deploy') {
    if (data.requested === true) out.push(t('master.opsHub.projects.deployRequestedOk'))
    else out.push(t('master.opsHub.projects.noDeployRequest'))
    if (data.deployInProgress === true) out.push(t('master.opsHub.projects.deploying'))
    if (str(data.currentPhase))
      out.push(`${t('master.opsHub.projects.phase')}: ${str(data.currentPhase)}`)
    if (str(data.currentHead))
      out.push(`${t('master.opsHub.projects.head')}: ${str(data.currentHead)}`)
    if (str(data.note)) out.push(str(data.note))
    const warnings = Array.isArray(data.warnings)
      ? data.warnings.filter((item): item is string => typeof item === 'string')
      : []
    for (const warning of warnings) out.push(`· ${warning}`)
    return out.join('\n')
  }
  return ''
}

export function MasterOpsProjectsTab({
  request,
  styles,
}: {
  request: MasterRequest
  styles: Styles
}) {
  const t = useMasterT()
  const hook = useMasterProjects(request)
  const [briefPath, setBriefPath] = useState('')
  const [keyword, setKeyword] = useState('')
  const [deployOpen, setDeployOpen] = useState(false)
  const [deployReason, setDeployReason] = useState('')
  const [deployError, setDeployError] = useState('')

  const run = async (
    action: ProjectOpsAction,
    extra?: { confirm?: boolean; reason?: string; lines?: number; keyword?: string },
  ): Promise<boolean> => {
    setDeployError('')
    const result = await hook.runOps(action, extra)
    if (!result.ok) {
      hook.setResult(result.message)
      return false
    }
    hook.setResult(formatOpsResult(action, result.value))
    return true
  }

  const confirmDeploy = async () => {
    if (deployReason.trim().length < 2) {
      setDeployError(t('master.opsHub.projects.deployReasonRequired'))
      return
    }
    const ok = await run('deploy', { confirm: true, reason: deployReason.trim() })
    if (!ok) return
    setDeployOpen(false)
    setDeployReason('')
  }

  return (
    <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
      <Text style={styles.sheetTitle}>{t('master.opsHub.projects.opsTitle')}</Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: rnSpacing.sm,
          marginVertical: rnSpacing.sm,
        }}
      >
        <Button
          variant="outline"
          size="xs"
          disabled={hook.busy}
          onPress={() => void run('status')}
          accessibilityLabel={t('master.opsHub.projects.status')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.projects.status')}</Text>
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={hook.busy}
          onPress={() => void run('health')}
          accessibilityLabel={t('master.opsHub.projects.health')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.projects.health')}</Text>
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={hook.busy}
          onPress={() =>
            void run('deploy_logs', {
              lines: 40,
              ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
            })
          }
          accessibilityLabel={t('master.opsHub.projects.logs')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.projects.logs')}</Text>
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={hook.busy}
          onPress={() => setDeployOpen((prev) => !prev)}
          accessibilityLabel={t('master.opsHub.projects.deploy')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.projects.deploy')}</Text>
        </Button>
      </View>
      <OpsField
        styles={styles}
        label={t('master.opsHub.projects.keyword')}
        value={keyword}
        onChangeText={setKeyword}
        busy={hook.busy}
      />
      {deployOpen ? (
        <View style={{ marginBottom: rnSpacing.md, gap: rnSpacing.xs }}>
          <OpsField
            styles={styles}
            label={t('master.opsHub.projects.deployReason')}
            value={deployReason}
            onChangeText={setDeployReason}
            busy={hook.busy}
          />
          {deployError ? <Text style={styles.sheetHint}>{deployError}</Text> : null}
          <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
            <Button
              variant="outline"
              size="xs"
              disabled={hook.busy}
              onPress={() => void confirmDeploy()}
              accessibilityLabel={t('master.opsHub.projects.deployConfirm')}
            >
              <Text style={styles.headerActionText}>
                {t('master.opsHub.projects.deployConfirm')}
              </Text>
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={hook.busy}
              onPress={() => setDeployOpen(false)}
              accessibilityLabel={t('master.opsHub.common.cancel')}
            >
              <Text style={styles.headerActionText}>{t('master.opsHub.common.cancel')}</Text>
            </Button>
          </View>
        </View>
      ) : null}
      {hook.result ? (
        <View style={{ marginBottom: rnSpacing.md, gap: rnSpacing.xs }}>
          <Text style={styles.sheetHint}>{t('master.opsHub.projects.resultTitle')}</Text>
          <Text selectable style={styles.sheetHint}>
            {hook.result}
          </Text>
        </View>
      ) : null}

      <Text style={styles.sheetTitle}>{t('master.opsHub.projects.catalogTitle')}</Text>
      {hook.treeTruncated ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.projects.truncated')}</Text>
      ) : null}
      {hook.loading && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {hook.error ? <Text style={styles.sheetHint}>{hook.error}</Text> : null}
      {!hook.loading && !hook.error && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.projects.empty')}</Text>
      ) : null}
      {hook.items.map((item) => (
        <View key={item.path} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>{item.name}</Text>
          <Text style={styles.sheetHint}>{item.path}</Text>
          {item.branch || item.head ? (
            <Text style={styles.sheetHint}>
              {t('master.opsHub.projects.branch')}: {item.branch || '-'}
              {item.head ? ` · ${item.head.slice(0, 12)}` : ''}
            </Text>
          ) : null}
          <Text style={styles.sheetHint}>
            {t('master.opsHub.projects.plan', {
              open: item.openCount,
              closed: item.closedCount,
            })}
          </Text>
          <Button
            variant="outline"
            size="xs"
            disabled={hook.briefBusy}
            onPress={() => {
              const next = briefPath === item.path ? '' : item.path
              setBriefPath(next)
              if (next) void hook.loadBrief(next)
            }}
            accessibilityLabel={t('master.opsHub.projects.loadBrief')}
          >
            <Text style={styles.headerActionText}>{t('master.opsHub.projects.loadBrief')}</Text>
          </Button>
          {briefPath === item.path && hook.brief ? (
            <View style={{ gap: rnSpacing.xs }}>
              <Text style={styles.sheetHint}>{t('master.opsHub.projects.briefTitle')}</Text>
              <Text selectable style={styles.sheetHint}>
                {hook.brief.brief || t('master.opsHub.projects.noBrief')}
              </Text>
            </View>
          ) : null}
        </View>
      ))}
      <Button
        variant="outline"
        size="xs"
        disabled={hook.loading || hook.busy}
        onPress={() => void hook.refresh()}
        accessibilityLabel={t('master.opsHub.common.refresh')}
      >
        <Text style={styles.headerActionText}>{t('master.opsHub.common.refresh')}</Text>
      </Button>
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
