// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 原生生成面板（2026-12-06 立）。
 *
 * 背景：Web 端 `POST /api/spec/generate` 早已接通，移动端过去只做模板浏览，
 * 生成按钮把用户甩到 WebView。这里直接复用同一接口与同一默认工作区：
 *   1. `ensureAgentDefaultWorkspace()` 取当前账号的服务端默认工作区；
 *   2. `generateSpec()` 走 Web 完全同形的请求体；
 *   3. 结果在端内渲染，不再打开网页。
 * 不复制 Web 的十页签 UI；先把「生成」这条主链在端内跑通，历史/diff 仍可由
 * WebView 门户承载。没有工作区时如实报错，不伪造本地路径。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'
import { generateSpec, type SpecGenerateOutput, type SpecScopeType } from '@ihui/api-client'
import { ensureAgentDefaultWorkspace } from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'
import type { TFunction } from '@ihui/types'

import { tokens } from '../../theme/active-tokens'

export interface SpecGeneratePanelProps {
  t: TFunction
}

const SCOPES: Array<{ key: SpecScopeType; label: string }> = [
  { key: 'workspace', label: 'spec.scopeWorkspace' },
  { key: 'dir', label: 'spec.scopeDir' },
  { key: 'file', label: 'spec.scopeFile' },
]

export function SpecGeneratePanel({ t }: SpecGeneratePanelProps) {
  const [workspacePath, setWorkspacePath] = useState('')
  const [preparing, setPreparing] = useState(true)
  const [scopeType, setScopeType] = useState<SpecScopeType>('workspace')
  const [scopePath, setScopePath] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [result, setResult] = useState<SpecGenerateOutput | null>(null)
  const workspacePromiseRef = useRef<ReturnType<typeof ensureAgentDefaultWorkspace> | null>(null)

  useEffect(() => {
    // 语言切换会换 t 引用;默认工作区请求只发一次,但每次挂载都重新挂回调,
    // 避免 StrictMode 的「挂载→清理→再挂载」把首次结果丢掉后一直停在 preparing。
    let alive = true
    const pending =
      workspacePromiseRef.current ?? (workspacePromiseRef.current = ensureAgentDefaultWorkspace())
    void pending
      .then((res) => {
        if (!alive) return
        if (res.success && res.data?.workspacePath) {
          // 用户手填的路径优先,不用异步返回覆盖。
          setWorkspacePath((prev) => prev || res.data!.workspacePath)
        } else {
          setError(res.error || t('spec.workspaceFailed'))
        }
      })
      .catch((e) => {
        if (alive) setError(toFriendlyOr(e, t('spec.workspaceFailed')))
      })
      .finally(() => {
        if (alive) setPreparing(false)
      })
    return () => {
      alive = false
    }
  }, [t])

  const onGenerate = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path) {
      setError(t('spec.generateNoWorkspace'))
      return
    }
    if (scopeType !== 'workspace' && !scopePath.trim()) {
      setError(t('spec.generateNoScopePath'))
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await generateSpec({
        workspacePath: path,
        scope: {
          type: scopeType,
          path: scopeType === 'workspace' ? undefined : scopePath.trim(),
        },
      })
      if (!res.success || !res.data) {
        setError(res.error || t('spec.generateFailed'))
        return
      }
      setResult(res.data)
      setNotice(t('spec.generateSuccess'))
    } catch (e) {
      setError(toFriendlyOr(e, t('spec.generateFailed')))
    } finally {
      setBusy(false)
    }
  }, [scopePath, scopeType, t, workspacePath])

  return (
    <View className="mt-5 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
        {t('spec.nativeTitle')}
      </Text>
      <Text className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
        {t('spec.nativeHint')}
      </Text>

      <Text className="mt-3 text-xs font-medium text-neutral-500 dark:text-neutral-400">
        {t('spec.workspaceLabel')}
      </Text>
      <TextInput
        value={workspacePath}
        onChangeText={setWorkspacePath}
        editable={!preparing && !busy}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={t('spec.workspacePlaceholder')}
        placeholderTextColor={tokens.text.secondary}
        className="mt-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
      />
      {preparing ? (
        <View className="mt-2 flex-row items-center">
          <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
          <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
            {t('spec.workspacePreparing')}
          </Text>
        </View>
      ) : null}

      <View className="mt-3 flex-row flex-wrap">
        {SCOPES.map((s) => {
          const active = scopeType === s.key
          return (
            <Pressable
              key={s.key}
              onPress={() => setScopeType(s.key)}
              disabled={busy}
              className={`mb-2 mr-2 rounded-md px-3 py-1.5 ${
                active
                  ? 'bg-neutral-900 dark:bg-neutral-100'
                  : 'bg-neutral-100 dark:bg-neutral-800'
              }`}
            >
              <Text
                className={`text-xs ${
                  active
                    ? 'text-white dark:text-neutral-900'
                    : 'text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {t(s.label)}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {scopeType !== 'workspace' ? (
        <TextInput
          value={scopePath}
          onChangeText={setScopePath}
          editable={!busy}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={t('spec.scopePathPlaceholder')}
          placeholderTextColor={tokens.text.secondary}
          className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
        />
      ) : null}

      {error ? (
        <Text className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</Text>
      ) : null}
      {notice ? (
        <Text className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{notice}</Text>
      ) : null}

      <Pressable
        onPress={() => void onGenerate()}
        disabled={busy || preparing}
        className={`mt-3 flex-row items-center justify-center rounded-lg px-4 py-2.5 ${
          busy || preparing
            ? 'bg-neutral-300 dark:bg-neutral-700'
            : 'bg-neutral-900 dark:bg-neutral-100'
        }`}
      >
        {busy ? (
          <ActivityIndicator size="small" color={tokens.text.inverse} />
        ) : null}
        <Text className="ml-2 text-sm font-semibold text-white dark:text-neutral-900">
          {busy ? t('spec.generating') : t('spec.generate')}
        </Text>
      </Pressable>

      {result ? (
        <View className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('spec.resultTitle')}
          </Text>
          <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('spec.stats', {
              files: result.stats.files,
              symbols: result.stats.symbols,
              duration: result.durationMs,
            })}
          </Text>
          <Text
            selectable
            className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
            style={{
              fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
            }}
          >
            {result.spec}
          </Text>
        </View>
      ) : null}
    </View>
  )
}