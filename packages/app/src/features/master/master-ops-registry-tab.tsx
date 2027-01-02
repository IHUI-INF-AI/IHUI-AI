// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 定义页签（2026-12-31 Q4-01）。
 * 对应 agent_registry 的 clone（克隆一份，机器名自动避冲突）与 restore（从回收站恢复）。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { useMasterRegistryDefinitions } from './use-master-ops'

type Styles = ReturnType<typeof createMasterStyles>

export function MasterOpsRegistryTab({
  request,
  styles,
}: {
  request: MasterRequest
  styles: Styles
}) {
  const t = useMasterT()
  const [view, setView] = useState<'active' | 'deleted'>('active')
  const hook = useMasterRegistryDefinitions(request, view)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  return (
    <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
      <Text style={styles.sheetHint}>{t('master.opsHub.registry.hint')}</Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: rnSpacing.sm,
          marginVertical: rnSpacing.sm,
        }}
      >
        <Button
          variant={view === 'active' ? 'secondary' : 'outline'}
          size="xs"
          disabled={Boolean(hook.busyId)}
          onPress={() => {
            setNotice('')
            setActionError('')
            setView('active')
          }}
          accessibilityLabel={t('master.opsHub.registry.viewActive')}
          accessibilityState={{ selected: view === 'active' }}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.registry.viewActive')}</Text>
        </Button>
        <Button
          variant={view === 'deleted' ? 'secondary' : 'outline'}
          size="xs"
          disabled={Boolean(hook.busyId)}
          onPress={() => {
            setNotice('')
            setActionError('')
            setView('deleted')
          }}
          accessibilityLabel={t('master.opsHub.registry.viewDeleted')}
          accessibilityState={{ selected: view === 'deleted' }}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.registry.viewDeleted')}</Text>
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={hook.loading || Boolean(hook.busyId)}
          onPress={() => void hook.refresh()}
          accessibilityLabel={t('master.opsHub.common.refresh')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.common.refresh')}</Text>
        </Button>
      </View>
      {actionError ? <Text style={styles.sheetHint}>{actionError}</Text> : null}
      {notice ? <Text style={styles.sheetHint}>{notice}</Text> : null}
      {hook.error ? <Text style={styles.sheetHint}>{hook.error}</Text> : null}
      {hook.loading && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {!hook.loading && !hook.error && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>
          {view === 'deleted'
            ? t('master.opsHub.registry.emptyDeleted')
            : t('master.opsHub.registry.emptyActive')}
        </Text>
      ) : null}
      {hook.items.map((item) => {
        const busy = Boolean(hook.busyId)
        return (
          <View key={item.id} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
            <Text style={styles.sheetTitle}>
              {item.displayName}
              {item.name && item.name !== item.displayName ? `（${item.name}）` : ''}
            </Text>
            <Text style={styles.sheetHint}>
              {item.status}
              {item.role ? ` · ${item.role}` : ''}
              {item.scope ? ` · ${item.scope}` : ''}
              {item.version > 0 ? ` · v${item.version}` : ''}
            </Text>
            {item.description ? <Text style={styles.sheetHint}>{item.description}</Text> : null}
            <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
              {view === 'active' ? (
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onPress={async () => {
                    setNotice('')
                    setActionError('')
                    const result = await hook.clone(item.id)
                    if (!result.ok) {
                      setActionError(result.message)
                      return
                    }
                    setNotice(
                      t('master.opsHub.registry.cloneDone', { name: result.value.displayName }),
                    )
                  }}
                  accessibilityLabel={t('master.opsHub.registry.clone')}
                >
                  <Text style={styles.headerActionText}>{t('master.opsHub.registry.clone')}</Text>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onPress={async () => {
                    setNotice('')
                    setActionError('')
                    const result = await hook.restore(item.id)
                    if (!result.ok) {
                      setActionError(result.message)
                      return
                    }
                    setNotice(
                      t('master.opsHub.registry.restoreDone', {
                        name: result.value.displayName || item.displayName,
                      }),
                    )
                  }}
                  accessibilityLabel={t('master.opsHub.registry.restore')}
                >
                  <Text style={styles.headerActionText}>{t('master.opsHub.registry.restore')}</Text>
                </Button>
              )}
            </View>
          </View>
        )
      })}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
