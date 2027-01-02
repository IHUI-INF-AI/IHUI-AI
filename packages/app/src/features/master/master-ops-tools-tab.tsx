// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 工具包页签（2027-01-02 Y1-Q4-01 补）。
 * 原生列出工具包、搜索工具、查看入参结构，并在二次确认后调用工具。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { useMasterToolPack } from './use-master-tools'
import { OpsField } from './master-ops-field'

type Styles = ReturnType<typeof createMasterStyles>

function pretty(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export function MasterOpsToolsTab({ request, styles }: { request: MasterRequest; styles: Styles }) {
  const t = useMasterT()
  const hook = useMasterToolPack(request)
  const [query, setQuery] = useState('')
  const [callTool, setCallTool] = useState('')
  const [callArgs, setCallArgs] = useState('{}')
  const [confirming, setConfirming] = useState(false)
  const [pendingCall, setPendingCall] = useState<{
    tool: string
    args: Record<string, unknown>
  } | null>(null)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const prepareCall = () => {
    setFormError('')
    setNotice('')
    const tool = callTool.trim()
    if (!tool) {
      setFormError(t('master.opsHub.tools.toolRequired'))
      return
    }
    let parsed: unknown
    try {
      parsed = callArgs.trim() ? JSON.parse(callArgs) : {}
    } catch {
      setFormError(t('master.opsHub.tools.invalidJson'))
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setFormError(t('master.opsHub.tools.invalidJson'))
      return
    }
    setPendingCall({ tool, args: parsed as Record<string, unknown> })
    setConfirming(true)
  }

  const cancelCall = () => {
    if (hook.calling) return
    setConfirming(false)
    setPendingCall(null)
  }

  const confirmCall = async () => {
    if (!pendingCall || hook.calling) return
    setFormError('')
    setNotice('')
    const result = await hook.runCall(pendingCall.tool, pendingCall.args)
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    setConfirming(false)
    setPendingCall(null)
    setNotice(t('master.opsHub.tools.callDone'))
  }

  return (
    <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
      <Text style={styles.sheetHint}>{t('master.opsHub.tools.hint')}</Text>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: rnSpacing.sm,
          marginVertical: rnSpacing.sm,
        }}
      >
        <Button
          variant="outline"
          size="xs"
          disabled={hook.loading}
          onPress={() => void hook.refresh()}
          accessibilityLabel={t('master.opsHub.common.refresh')}
          testID="master-ops-tools-refresh"
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.common.refresh')}</Text>
        </Button>
        {hook.total !== null ? (
          <Text style={styles.sheetHint}>
            {t('master.opsHub.tools.totalCount', { count: hook.total })}
          </Text>
        ) : null}
      </View>

      {hook.error ? <Text style={styles.sheetHint}>{hook.error}</Text> : null}
      {hook.loading && hook.packs.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {!hook.loading && !hook.error && hook.packs.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.tools.packsEmpty')}</Text>
      ) : null}
      {hook.packs.map((pack) => (
        <View key={pack.name} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>{pack.name}</Text>
          <Text style={styles.sheetHint}>
            {t('master.opsHub.tools.packCount', { count: pack.count })}
            {pack.tools.length > 0 ? ` · ${pack.tools.slice(0, 6).join(', ')}` : ''}
          </Text>
          <Button
            variant="outline"
            size="xs"
            disabled={hook.schemaLoading}
            onPress={() => void hook.loadSchema({ pack: pack.name })}
            accessibilityLabel={`${t('master.opsHub.tools.viewSchema')} ${pack.name}`}
            testID={`master-ops-tools-pack-${pack.name}`}
          >
            <Text style={styles.headerActionText}>{t('master.opsHub.tools.viewSchema')}</Text>
          </Button>
        </View>
      ))}

      <Text style={[styles.sheetTitle, { marginTop: rnSpacing.md }]}>
        {t('master.opsHub.tools.searchTitle')}
      </Text>
      <OpsField
        styles={styles}
        label={t('master.opsHub.tools.searchLabel')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('master.opsHub.tools.searchPlaceholder')}
        busy={hook.searching}
      />
      <Button
        variant="outline"
        size="xs"
        disabled={hook.searching}
        onPress={() => void hook.search(query)}
        accessibilityLabel={t('master.opsHub.tools.searchAction')}
        testID="master-ops-tools-search"
      >
        <Text style={styles.headerActionText}>
          {hook.searching
            ? t('master.opsHub.tools.searching')
            : t('master.opsHub.tools.searchAction')}
        </Text>
      </Button>
      {hook.searchError ? <Text style={styles.sheetHint}>{hook.searchError}</Text> : null}
      {hook.searchTotal !== null || hook.searchItems.length > 0 ? (
        <Text style={styles.sheetHint}>
          {t('master.opsHub.tools.searchResults', {
            count: hook.searchTotal ?? hook.searchItems.length,
          })}
          {hook.searchTruncated ? ` · ${t('master.opsHub.tools.searchTruncated')}` : ''}
        </Text>
      ) : null}
      {hook.searchItems.map((item) => (
        <View key={item.tool} style={{ paddingVertical: rnSpacing.xs, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>{item.tool}</Text>
          {item.description ? <Text style={styles.sheetHint}>{item.description}</Text> : null}
          <Button
            variant="outline"
            size="xs"
            disabled={hook.schemaLoading || confirming || hook.calling}
            onPress={() => {
              setCallTool(item.tool)
              void hook.loadSchema({ tool: item.tool })
            }}
            accessibilityLabel={`${t('master.opsHub.tools.viewSchema')} ${item.tool}`}
            testID={`master-ops-tools-result-${item.tool}`}
          >
            <Text style={styles.headerActionText}>{t('master.opsHub.tools.viewSchema')}</Text>
          </Button>
        </View>
      ))}

      <Text style={[styles.sheetTitle, { marginTop: rnSpacing.md }]}>
        {t('master.opsHub.tools.schemaTitle')}
      </Text>
      {hook.schemaLoading ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {hook.schemaError ? <Text style={styles.sheetHint}>{hook.schemaError}</Text> : null}
      {!hook.schemaLoading &&
      !hook.schemaError &&
      !hook.schemaTool &&
      hook.schemaTools.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.tools.schemaEmpty')}</Text>
      ) : null}
      {hook.schemaPack ? <Text style={styles.sheetHint}>{hook.schemaPack}</Text> : null}
      {hook.schemaTool ? (
        <View style={{ gap: rnSpacing.xs }}>
          {hook.schemaTool.name ? (
            <Text style={styles.sheetTitle}>{hook.schemaTool.name}</Text>
          ) : null}
          {hook.schemaTool.description ? (
            <Text style={styles.sheetHint}>{hook.schemaTool.description}</Text>
          ) : null}
          <Text style={styles.sheetHint}>{pretty(hook.schemaTool.inputSchema)}</Text>
        </View>
      ) : null}
      {hook.schemaTools.map((item, index) => (
        <View
          key={item.name || String(index)}
          style={{ paddingVertical: rnSpacing.xs, gap: rnSpacing.xs }}
        >
          <Text style={styles.sheetTitle}>{item.name}</Text>
          {item.description ? <Text style={styles.sheetHint}>{item.description}</Text> : null}
          <Text style={styles.sheetHint}>{pretty(item.inputSchema)}</Text>
        </View>
      ))}

      <Text style={[styles.sheetTitle, { marginTop: rnSpacing.md }]}>
        {t('master.opsHub.tools.callTitle')}
      </Text>
      <Text style={styles.sheetHint}>{t('master.opsHub.tools.callDesc')}</Text>
      <OpsField
        styles={styles}
        label={t('master.opsHub.tools.toolLabel')}
        value={callTool}
        onChangeText={setCallTool}
        placeholder={t('master.opsHub.tools.toolPlaceholder')}
        busy={hook.calling || confirming}
      />
      <OpsField
        styles={styles}
        label={t('master.opsHub.tools.argsLabel')}
        value={callArgs}
        onChangeText={setCallArgs}
        placeholder={t('master.opsHub.tools.argsPlaceholder')}
        multiline
        busy={hook.calling || confirming}
      />
      {formError ? <Text style={styles.sheetHint}>{formError}</Text> : null}
      {hook.callError ? <Text style={styles.sheetHint}>{hook.callError}</Text> : null}
      {notice ? <Text style={styles.sheetHint}>{notice}</Text> : null}
      {confirming ? (
        <View style={{ gap: rnSpacing.xs, marginTop: rnSpacing.xs }}>
          <Text style={styles.sheetHint}>
            {t('master.opsHub.tools.confirmHint', { tool: pendingCall?.tool ?? '' })}
          </Text>
          <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
            <Button
              variant="outline"
              size="xs"
              disabled={hook.calling}
              onPress={() => void confirmCall()}
              accessibilityLabel={t('master.opsHub.tools.confirmCall')}
              testID="master-ops-tools-call-confirm"
            >
              <Text style={styles.headerActionText}>
                {hook.calling
                  ? t('master.opsHub.tools.calling')
                  : t('master.opsHub.tools.confirmCall')}
              </Text>
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={hook.calling}
              onPress={cancelCall}
              accessibilityLabel={t('master.opsHub.tools.cancel')}
              testID="master-ops-tools-call-cancel"
            >
              <Text style={styles.headerActionText}>{t('master.opsHub.tools.cancel')}</Text>
            </Button>
          </View>
        </View>
      ) : (
        <Button
          variant="outline"
          size="xs"
          disabled={hook.calling}
          onPress={prepareCall}
          accessibilityLabel={t('master.opsHub.tools.callAction')}
          testID="master-ops-tools-call"
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.tools.callAction')}</Text>
        </Button>
      )}
      {hook.callResult !== null ? (
        <View style={{ gap: rnSpacing.xs, marginTop: rnSpacing.sm }}>
          <Text style={styles.sheetHint}>{t('master.opsHub.tools.resultTitle')}</Text>
          <Text style={styles.sheetHint} testID="master-ops-tools-call-result">
            {pretty(hook.callResult)}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
