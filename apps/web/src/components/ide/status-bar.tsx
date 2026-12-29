// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Button } from '@ihui/ui-react'
import { AlertCircle, ChevronUp } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { GitBranch, RefreshCw, AlertTriangle, Bell, Sun, Moon, Check } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'

type GitSyncState = 'synced' | 'unsynced' | 'conflict'

const GIT_SYNC_META: Record<GitSyncState, { dot: string; tipKey: string }> = {
  synced: { dot: 'bg-green-500', tipKey: 'statusBar.synced' },
  unsynced: { dot: 'bg-amber-500', tipKey: 'statusBar.unsynced' },
  conflict: { dot: 'bg-red-500', tipKey: 'statusBar.conflict' },
}

export function StatusBar() {
  const t = useTranslations('ide')
  const { resolvedTheme, setTheme } = useTheme()
  const { gitCurrentBranch, fetchDiffFiles } = useIDEWorkspace()
  const [themeAnim, setThemeAnim] = React.useState(false)
  const errors = 0
  const warnings = 0
  const cursor = { line: 12, col: 34 }
  const selection = 8
  const indent = 'Spaces: 2'
  const gitSync: GitSyncState = 'unsynced'
  const notifications = 3

  const switchTheme = () => {
    setThemeAnim(true)
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
    window.setTimeout(() => setThemeAnim(false), 300)
  }

  const syncMeta = GIT_SYNC_META[gitSync]
  const syncTip = t(syncMeta.tipKey)

  return (
    <div className="flex h-6 shrink-0 items-center gap-3 bg-foreground px-3 text-label text-background">
      <Button variant="bare" size="auto" className="flex items-center gap-1 hover:opacity-80">
        <GitBranch className="h-3 w-3" />
        <span>{gitCurrentBranch}</span>
        <Tooltip content={syncTip}>
          <span className={cn('h-2 w-2 rounded', syncMeta.dot)} aria-label={syncTip} />
        </Tooltip>
      </Button>
      {/* 2026-09-23 a11y 审计:原为无 onClick 的假按钮。接到 ide-workspace store 既有动作
          fetchDiffFiles(重跑 git diff 刷新变更列表)。可见文案随之从"同步"(git pull/push,
          本表面无实现)改为"刷新",与实际动作一致;文案复用既有键 ide.sourceControl.refresh。
          同批的分支钮/错误/警告/通知/Check 仍是假按钮,见 tests/ide-no-fake-affordance.test.tsx 基线。 */}
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => void fetchDiffFiles()}
        className="flex items-center gap-1 hover:opacity-80"
      >
        <RefreshCw className="h-3 w-3" />
        <span>{t('sourceControl.refresh')}</span>
      </Button>
      <div className="flex items-center gap-2">
        <Button variant="bare" size="auto" className="flex items-center gap-0.5 hover:opacity-80">
          <AlertCircle className="h-3 w-3" />
          <span>{errors}</span>
        </Button>
        <Button variant="bare" size="auto" className="flex items-center gap-0.5 hover:opacity-80">
          <AlertTriangle className="h-3 w-3" />
          <span>{warnings}</span>
        </Button>
      </div>

      <div
        className="ml-auto flex items-center gap-3 transition-opacity duration-300"
        style={{ opacity: themeAnim ? 0.5 : 1 }}
      >
        <span>
          {cursor.line}:{cursor.col}
        </span>
        {selection > 0 && (
          <span className="flex items-center gap-0.5">
            <ChevronUp className="h-3 w-3" />
            <span>{selection}</span>
          </span>
        )}
        <span>{indent}</span>
        <span>UTF-8</span>
        <span>LF</span>
        <span>TypeScript</span>
        <Button
          variant="bare"
          size="auto"
          aria-label={t('statusCheckPassed')}
          className="flex items-center gap-0.5 hover:opacity-80"
        >
          <Check className="h-3 w-3" />
        </Button>
        <Button
          variant="bare"
          size="auto"
          className="relative flex items-center gap-0.5 hover:opacity-80"
        >
          <Bell className="h-3 w-3" />
          {notifications > 0 && (
            <span className="ml-0.5 rounded-md bg-background px-1 text-size-badge leading-tight text-foreground">
              {notifications}
            </span>
          )}
        </Button>
        <Button
          variant="bare"
          size="auto"
          onClick={switchTheme}
          className="flex items-center gap-0.5 hover:opacity-80"
          aria-label={t('statusBar.toggleTheme')}
        >
          <span className={cn('transition-transform duration-300', themeAnim && 'rotate-180')}>
            {resolvedTheme === 'dark' ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
          </span>
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
