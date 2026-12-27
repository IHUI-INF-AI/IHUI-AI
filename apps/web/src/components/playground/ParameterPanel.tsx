// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 参数调节面板:模型选择 + temperature/maxTokens/topP 滑块 + stream 开关 + API Key 输入。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@ihui/ui-react'
import { fetchPlaygroundModels } from '@/lib/playground-api'
import { PasswordInput } from '@/components/ui/password-input'
import type { PlaygroundParams } from './PlaygroundTypes'

interface ParameterPanelProps {
  params: PlaygroundParams
  onParamsChange: (patch: Partial<PlaygroundParams>) => void
  apiKey: string
  onApiKeyChange: (key: string) => void
  disabled?: boolean
}

const API_KEY_STORAGE_KEY = 'ihui-playground-api-key'

export function ParameterPanel({
  params,
  onParamsChange,
  apiKey,
  onApiKeyChange,
  disabled,
}: ParameterPanelProps) {
  const t = useTranslations('playground')
  const [models, setModels] = React.useState<string[]>([])
  const [loadingModels, setLoadingModels] = React.useState(false)
  const [modelsError, setModelsError] = React.useState<string | null>(null)

  // 首次挂载从 sessionStorage 读取 apiKey;旧版本存在 localStorage 的残值顺手清掉
  // (那次迁移的目的就是把 Key 从持久化存储挪走,不清理等于旧值永远可被 XSS 读到)。
  React.useEffect(() => {
    try {
      window.localStorage.removeItem(API_KEY_STORAGE_KEY)
    } catch {
      // ignore
    }
    try {
      const saved = window.sessionStorage.getItem(API_KEY_STORAGE_KEY)
      if (saved) onApiKeyChange(saved)
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // apiKey 变化时持久化
  const handleApiKeyChange = React.useCallback(
    (key: string) => {
      onApiKeyChange(key)
      try {
        window.sessionStorage.setItem(API_KEY_STORAGE_KEY, key)
      } catch {
        // ignore
      }
    },
    [onApiKeyChange],
  )

  const loadModels = React.useCallback(async () => {
    if (!apiKey.trim()) {
      setModelsError(t('needApiKey'))
      return
    }
    setLoadingModels(true)
    setModelsError(null)
    try {
      const list = await fetchPlaygroundModels(apiKey.trim())
      setModels(list)
      // 若当前未选模型或选中模型不在列表中,默认选第一个
      if (list.length > 0 && !list.includes(params.model)) {
        onParamsChange({ model: list[0] })
      }
    } catch (e) {
      setModelsError(toFriendlyOr(e, t('modelsFetchFailed')))
      setModels([])
    } finally {
      setLoadingModels(false)
    }
  }, [apiKey, params.model, onParamsChange, t])

  // 首次有 apiKey 时自动加载一次
  React.useEffect(() => {
    if (apiKey.trim() && models.length === 0 && !loadingModels) {
      void loadModels()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey])

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-4 p-3">
        {/* API Key */}
        <div className="space-y-1.5">
          <Label htmlFor="pg-api-key" className="text-label font-medium">
            API Key
          </Label>
          <PasswordInput
            id="pg-api-key"
            value={apiKey}
            onChange={(e) => handleApiKeyChange(e.target.value)}
            placeholder="ihui_xxx"
            disabled={disabled}
            className="h-8 text-label"
          />
          <p className="text-size-caption text-muted-foreground">{t('apiKeyHint')}</p>
        </div>

        {/* 模型选择 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-label font-medium">{t('modelLabel')}</Label>
            <Button
              variant="ghost"
              size="icon"
              onClick={loadModels}
              disabled={disabled || loadingModels || !apiKey.trim()}
              aria-label={t('refreshModelsAria')}
            >
              {loadingModels ? (
                <Loading iconOnly size="md" className="h-3 w-3" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
            </Button>
          </div>
          {models.length > 0 ? (
            <Select
              value={params.model}
              onValueChange={(v) => onParamsChange({ model: v })}
              disabled={disabled}
            >
              <SelectTrigger className="h-8 text-label">
                <SelectValue placeholder={t('selectModelPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {models.map((m) => (
                  <SelectItem key={m} value={m} className="text-label">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={params.model}
              onChange={(e) => onParamsChange({ model: e.target.value })}
              placeholder={modelsError ?? t('inputModelOrRefresh')}
              disabled={disabled}
              className="h-8 text-label"
            />
          )}
          {modelsError && <p className="text-size-caption text-destructive">{modelsError}</p>}
        </div>

        {/* temperature */}
        <SliderField
          label="temperature"
          value={params.temperature}
          min={0}
          max={2}
          step={0.1}
          onChange={(v) => onParamsChange({ temperature: v })}
          disabled={disabled}
        />

        {/* max_tokens */}
        <SliderField
          label="max_tokens"
          value={params.maxTokens}
          min={1}
          max={8192}
          step={100}
          onChange={(v) => onParamsChange({ maxTokens: v })}
          disabled={disabled}
        />

        {/* top_p */}
        <SliderField
          label="top_p"
          value={params.topP}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => onParamsChange({ topP: v })}
          disabled={disabled}
        />

        {/* stream 开关 */}
        <div className="flex items-center justify-between">
          <Label htmlFor="pg-stream" className="text-label font-medium">
            {t('streamLabel')}
          </Label>
          <Switch
            id="pg-stream"
            checked={params.stream}
            onCheckedChange={(v) => onParamsChange({ stream: v })}
            disabled={disabled}
          />
        </div>
      </CardContent>
    </Card>
  )
}

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  disabled?: boolean
}

function SliderField({ label, value, min, max, step, onChange, disabled }: SliderFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-label font-medium">{label}</Label>
        <span className="text-label tabular-nums text-muted-foreground">{value}</span>
      </div>
      <Input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="h-4 cursor-pointer p-0"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
