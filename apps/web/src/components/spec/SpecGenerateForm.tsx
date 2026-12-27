// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Loading,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
  Switch,
  Checkbox,
  SelectableCard,
} from '@ihui/ui-react'
import {
  SPEC_BUILTIN_TEMPLATES,
  type SpecGenerateInput,
  type SpecGenerateResult,
  type SpecScopeType,
  type SpecTemplate,
} from '@ihui/shared/spec/index'
import { generateSpec } from '@/lib/spec-api'
import { cn } from '@/lib/utils'

interface SpecGenerateFormProps {
  defaultWorkspacePath?: string
  defaultTemplateId?: string
  onGenerated?: (result: SpecGenerateResult) => void
}

const scopeOptions: Array<{ value: SpecScopeType; labelKey: string; descKey: string }> = [
  { value: 'file', labelKey: 'scopeFile', descKey: 'scopeFileDesc' },
  { value: 'dir', labelKey: 'scopeDir', descKey: 'scopeDirDesc' },
  { value: 'workspace', labelKey: 'scopeWorkspace', descKey: 'scopeWorkspaceDesc' },
]

const languageOptions = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java']

/** Spec 生成表单:workspacePath + scope 选择 + 依赖/语言 + 模板快速选择 */
export function SpecGenerateForm({
  defaultWorkspacePath = '',
  defaultTemplateId,
  onGenerated,
}: SpecGenerateFormProps) {
  const t = useTranslations('specUi')
  const [workspacePath, setWorkspacePath] = React.useState(defaultWorkspacePath)
  const [scopeType, setScopeType] = React.useState<SpecScopeType>('workspace')
  const [scopePath, setScopePath] = React.useState('')
  const [includeDependencies, setIncludeDependencies] = React.useState(false)
  const [languages, setLanguages] = React.useState<string[]>([])
  const [selectedTemplate, setSelectedTemplate] = React.useState<SpecTemplate | null>(
    () => SPEC_BUILTIN_TEMPLATES.find((t) => t.id === defaultTemplateId) ?? null,
  )
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const toggleLanguage = (lang: string) => {
    setLanguages((prev) => (prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!workspacePath.trim()) {
      setError(t('workspacePathRequired'))
      return
    }
    setLoading(true)
    try {
      const input: SpecGenerateInput = {
        workspacePath: workspacePath.trim(),
        scope: {
          type: scopeType,
          ...(scopePath.trim() ? { path: scopePath.trim() } : {}),
        },
        includeDependencies,
        ...(languages.length > 0 ? { languages } : {}),
      }
      const result = await generateSpec(input)
      onGenerated?.(result)
    } catch (err) {
      setError(toFriendlyOr(err, t('generateFailed')))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4" />
          {t('generateSpecTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <div className="font-[weight:inherit] form-error">{error}</div>}

          <div className="space-y-2">
            <Label htmlFor="spec-workspace-path">{t('workspacePathLabel')}</Label>
            <Input
              id="spec-workspace-path"
              value={workspacePath}
              onChange={(e) => setWorkspacePath(e.target.value)}
              placeholder="/path/to/project"
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('scopeLabel')}</Label>
            <div className="grid grid-cols-1 gap-2 min-[768px]:grid-cols-3">
              {scopeOptions.map((opt) => (
                <SelectableCard
                  key={opt.value}
                  layout="block"
                  variant="ring"
                  selected={scopeType === opt.value}
                  onClick={() => setScopeType(opt.value)}
                  className={cn(
                    'px-3 py-2',
                    scopeType !== opt.value && 'bg-background text-muted-foreground',
                  )}
                >
                  <div className="text-body font-medium">{t(opt.labelKey)}</div>
                  <div className="font-[weight:inherit] text-label opacity-70">{t(opt.descKey)}</div>
                </SelectableCard>
              ))}
            </div>
            {scopeType !== 'workspace' && (
              <Input
                value={scopePath}
                onChange={(e) => setScopePath(e.target.value)}
                placeholder={scopeType === 'file' ? t('filePathPlaceholder') : t('dirPathPlaceholder')}
                disabled={loading}
              />
            )}
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="spec-deps" className="font-[weight:inherit] text-body">
                {t('includeDeps')}
              </Label>
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('includeDepsDesc')}
              </p>
            </div>
            <Switch
              id="spec-deps"
              checked={includeDependencies}
              onCheckedChange={setIncludeDependencies}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('languageFilter')}</Label>
            <div className="flex flex-wrap gap-3">
              {languageOptions.map((lang) => (
                <label
                  key={lang}
                  className="font-[weight:inherit] flex cursor-pointer items-center gap-1.5 text-body text-muted-foreground"
                >
                  <Checkbox
                    checked={languages.includes(lang)}
                    onCheckedChange={() => toggleLanguage(lang)}
                    disabled={loading}
                  />
                  {lang}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('quickTemplate')}</Label>
            <div className="grid grid-cols-2 gap-2">
              {SPEC_BUILTIN_TEMPLATES.map((tpl) => (
                <SelectableCard
                  key={tpl.id}
                  layout="block"
                  selected={selectedTemplate?.id === tpl.id}
                  onClick={() => setSelectedTemplate(tpl)}
                  disabled={loading}
                  className={cn(
                    'px-3 py-2',
                    selectedTemplate?.id === tpl.id
                      ? 'text-foreground'
                      : 'border-line-container bg-background hover:bg-accent',
                  )}
                >
                  <div className="text-body font-medium text-foreground">{tpl.name}</div>
                  <div className="font-[weight:inherit] text-label text-muted-foreground">
                    {tpl.description}
                  </div>
                </SelectableCard>
              ))}
            </div>
            {selectedTemplate && (
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('selectedTemplateHint', { name: selectedTemplate.name })}
              </p>
            )}
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading && <Loading iconOnly size="md" className="h-4 w-4" />}
            {loading ? t('generating') : t('generateSpec')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠