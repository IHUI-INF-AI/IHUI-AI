// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { runCommand } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { Play, Plus, Terminal, Globe, Bug, Check, History } from 'lucide-react'
import { CloseButton, Button, Input } from '@ihui/ui-react'

type ConfigType = 'node' | 'python' | 'web' | 'terminal'

interface AppConfig {
  id: string
  name: string
  type: ConfigType
  command: string
}

interface RunHistoryItem {
  name: string
  time: string
  /** null = 截止先到/未判定(TOOL_TIMEOUT),不是 0 也不是失败退出码 */
  exitCode?: number | null
}

const TYPE_META: Record<ConfigType, { icon: typeof Terminal; color: string }> = {
  node: { icon: Terminal, color: 'text-green-600 dark:text-green-400' },
  python: { icon: Terminal, color: 'text-blue-600 dark:text-blue-400' },
  web: { icon: Globe, color: 'text-purple-600 dark:text-purple-400' },
  terminal: { icon: Terminal, color: 'text-muted-foreground' },
}

const CONFIGS_KEY = 'ide:app-configs'
const HISTORY_KEY = 'ide:app-history'

function getTypeLabel(type: ConfigType, t: (k: string) => string) {
  if (type === 'terminal') return t('applications.typeTerminal')
  if (type === 'node') return 'Node'
  if (type === 'python') return 'Python'
  return 'Web'
}

export function ApplicationsPanel() {
  const t = useTranslations('ide')
  const { activeView, workspacePath } = useIDEWorkspace()
  const [configs, setConfigs] = React.useState<AppConfig[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const saved = localStorage.getItem(CONFIGS_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [history, setHistory] = React.useState<RunHistoryItem[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const saved = localStorage.getItem(HISTORY_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [showForm, setShowForm] = React.useState(false)
  const [form, setForm] = React.useState({ name: '', type: 'node' as ConfigType, command: '' })

  React.useEffect(() => {
    try {
      localStorage.setItem(CONFIGS_KEY, JSON.stringify(configs))
    } catch {
      // ignore
    }
  }, [configs])

  React.useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch {
      // ignore
    }
  }, [history])

  if (activeView !== 'applications') return null

  const runConfig = async (config: AppConfig) => {
    if (!workspacePath) return
    setHistory((prev) =>
      [{ name: config.name, time: t('applications.justNow') }, ...prev].slice(0, 5),
    )
    try {
      const result = await runCommand({
        command: config.command,
        workspacePath,
        mode: 'workspace-write',
      })
      setHistory((prev) =>
        prev.map((h, i) =>
          i === 0 ? { ...h, exitCode: result.success ? result.data.exitCode : -1 } : h,
        ),
      )
    } catch (e) {
      console.error('runConfig error:', e)
      setHistory((prev) => prev.map((h, i) => (i === 0 ? { ...h, exitCode: -1 } : h)))
      toast.error(t('applications.runFailed'))
    }
  }

  const submitForm = () => {
    if (!form.name.trim() || !form.command.trim()) return
    setConfigs((prev) => [...prev, { id: String(Date.now()), ...form }])
    setForm({ name: '', type: 'node', command: '' })
    setShowForm(false)
  }

  return (
    <div className="flex w-[min(18rem,48%)] min-w-0 shrink-0 flex-col bg-muted/20">
      <div className="flex items-center gap-1 px-2 py-1.5">
        <span className="text-label font-medium">{t('applications.title')}</span>
        <Button
          variant="bare"
          size="icon-3xs"
          onClick={() => setShowForm(!showForm)}
          className={cn(
            'ml-auto transition-colors',
            showForm ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50',
          )}
          aria-label={t('applications.newConfig')}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      {showForm && (
        <div className="mx-2 mb-1.5 rounded-md bg-background p-2">
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={t('applications.configNamePlaceholder')}
            className="mb-1 w-full rounded-md border border-line-container bg-background px-1.5 py-1 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
          <div className="mb-1 flex gap-1">
            {(Object.keys(TYPE_META) as ConfigType[]).map((typeKey) => {
              const Icon = TYPE_META[typeKey].icon
              return (
                <Button
                  variant="bare"
                  key={typeKey}
                  onClick={() => setForm({ ...form, type: typeKey })}
                  className={cn(
                    'h-auto',
                    'flex items-center gap-1 rounded-md px-1.5 py-0.5 text-label transition-colors',
                    form.type === typeKey
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50',
                  )}
                >
                  <Icon className={cn('h-3 w-3', TYPE_META[typeKey].color)} />
                  <span>{getTypeLabel(typeKey, t)}</span>
                </Button>
              )
            })}
          </div>
          <Input
            value={form.command}
            onChange={(e) => setForm({ ...form, command: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && submitForm()}
            placeholder={t('applications.commandPlaceholder')}
            className="mb-1.5 w-full rounded-md border border-line-container bg-background px-1.5 py-1 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
          <div className="flex justify-end gap-1">
            <CloseButton aria-label={t('applications.cancel')} onClick={() => setShowForm(false)} />
            <Button
              variant="bare"
              onClick={submitForm}
              className="h-auto flex items-center gap-1 rounded-md bg-foreground px-2 py-1 text-label text-background hover:bg-foreground/90"
            >
              <Check className="h-3 w-3" />
              <span>{t('applications.add')}</span>
            </Button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto p-1">
        <div className="px-2 py-1 text-label font-medium text-muted-foreground">
          {t('applications.launchConfigs')}
        </div>
        {configs.map((config) => {
          const meta = TYPE_META[config.type]
          const Icon = meta.icon
          return (
            <div
              key={config.id}
              className="group flex items-center gap-2 rounded px-2 py-1.5 hover:bg-muted/30"
            >
              <Icon className={cn('h-3.5 w-3.5 shrink-0', meta.color)} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-label font-medium">{config.name}</div>
                <div className="truncate text-label text-muted-foreground">{config.command}</div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <Button
                  variant="bare"
                  size="icon-3xs"
                  onClick={() => runConfig(config)}
                  className="text-green-600 hover:bg-muted/50"
                  aria-label={t('applications.run')}
                >
                  <Play className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="bare"
                  size="icon-3xs"
                  onClick={() => runConfig(config)}
                  className="text-amber-600 hover:bg-muted/50"
                  aria-label={t('applications.debug')}
                >
                  <Bug className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )
        })}

        {history.length > 0 && (
          <div className="mt-3">
            <div className="flex items-center gap-1 px-2 py-1 text-label font-medium text-muted-foreground">
              <History className="h-3 w-3" />
              <span>{t('applications.recentRuns')}</span>
            </div>
            {history.map((h, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded px-2 py-1 text-label hover:bg-muted/30"
              >
                <Play className="h-3 w-3 shrink-0 text-muted-foreground" />
                <span className="truncate">{h.name}</span>
                <span className="ml-auto shrink-0 text-muted-foreground">{h.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
