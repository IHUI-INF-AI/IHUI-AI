// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-09-28 V3 #72 —— 桌面宿主 git 通道的界面出口:授权当前 workspace → 列本地变更。
//
// 为什么要它:宿主侧 command 此前只存在于 Rust 与它自己的单测里,前端**零消费者** ——
// 机制在位、没有人能够得着(本仓"造好没装车"那一族的又一实例,见守门 64/70/81/115)。
// 票72①把余下两条 command(`git_workspace_diff` / `workspace_index_scan`)也接上车:
// 条目点击看单路径差异;「扫索引」走增量索引,previous 快照由 hook 持有。
//
// **渲染纪律(票面硬性要求)**:宿主的结论有三格,`undetermined` 必须显式渲染成
// 「取不到 / 判不了」并把宿主给的原因原样带出,**禁止与「没有改动」同形**。宿主刻意把
// 两者分家、且在 undetermined 时返回空 entries —— 前端若按"数组为空 ⇒ 干净"折叠回去,
// 就等于把它的判据废掉。因此下面每个分支都按 `state` 判,`entries.length` 只在
// `state === 'facts'` 之内参与渲染。diff / index 两格同纪律。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  GitBranch,
  RefreshCw,
  ShieldCheck,
  CircleSlash,
  TriangleAlert,
  FileDiff,
  FolderTree,
  Search,
  Database,
  X,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { useHostGitWorkspace } from '@/hooks/use-host-git-workspace'
import { Button, TapTarget } from '@ihui/ui-react'

/** 一行结论的语义档:只影响配色,文字与 data-state 才是可分辨信息 */
const STATE_CLASS = {
  facts: 'text-emerald-600 dark:text-emerald-500',
  command_failed: 'text-destructive',
  undetermined: 'text-amber-600 dark:text-amber-500',
  rejected: 'text-destructive',
  pending: 'text-muted-foreground',
} as const

type StateKey = keyof typeof STATE_CLASS

const STATE_ICON: Record<StateKey, typeof GitBranch> = {
  facts: GitBranch,
  command_failed: TriangleAlert,
  undetermined: CircleSlash,
  rejected: TriangleAlert,
  pending: CircleSlash,
}

function StateLine({
  state,
  testId,
  children,
}: {
  state: StateKey
  testId: string
  children: React.ReactNode
}) {
  const Icon = STATE_ICON[state]
  return (
    <div
      className={cn('flex items-start gap-1.5 text-label', STATE_CLASS[state])}
      data-testid={testId}
      data-state={state}
      role="status"
    >
      <Icon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
      <span className="flex-1 break-all">{children}</span>
    </div>
  )
}

export function HostGitSection() {
  const t = useTranslations('ide')
  const { workspacePath } = useIDEWorkspace()
  const {
    inHost,
    status,
    info,
    error,
    busy,
    diff,
    index,
    fulltextBuild,
    fulltext,
    authorize,
    refresh,
    getDiff,
    scanIndex,
    buildFulltext,
    searchFulltext,
    clearDiff,
    clearFulltext,
  } = useHostGitWorkspace()
  const [query, setQuery] = React.useState('')

  // 非桌面宿主 ⇒ 这条能力结构性不适用(不是"没有改动",也不是"判不了")。
  // 整块不渲染,以免浏览器里出现一个永远点不动的授权钮。
  if (!inHost) return null

  const root = workspacePath?.trim() ?? ''
  const facts = status?.state === 'facts' ? status : null
  const undetermined = status?.state === 'undetermined' ? status : null
  const commandFailed = status?.state === 'command_failed' ? status : null

  return (
    <div className="shrink-0 space-y-1.5 bg-card px-2 py-1.5" data-testid="host-git-section">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-size-badge font-medium text-muted-foreground">
          {t('hostGit.title')}
        </span>
        <Button
          size="2xs"
          variant="outline"
          type="button"
          onClick={() => void authorize(root)}
          disabled={!root || busy !== null}
          className="inline-flex items-center gap-1 rounded-md border border-stroke-default text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="host-git-authorize-btn"
          data-has-root={root ? 'true' : 'false'}
        >
          <ShieldCheck className="h-3 w-3" aria-hidden />
          <span>{t('hostGit.authorize')}</span>
        </Button>
        <Button
          size="2xs"
          variant="outline"
          type="button"
          onClick={() => void refresh()}
          disabled={busy !== null}
          className="inline-flex items-center gap-1 rounded-md border border-stroke-default text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="host-git-refresh-btn"
        >
          <RefreshCw className="h-3 w-3" aria-hidden />
          <span>{t('hostGit.refresh')}</span>
        </Button>
        <Button
          size="2xs"
          variant="outline"
          type="button"
          onClick={() => void scanIndex()}
          disabled={busy !== null}
          className="inline-flex items-center gap-1 rounded-md border border-stroke-default text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="host-git-index-btn"
        >
          <FolderTree className="h-3 w-3" aria-hidden />
          <span>{t('hostGit.indexScan')}</span>
        </Button>
        <Button
          size="2xs"
          variant="outline"
          type="button"
          onClick={() => void buildFulltext()}
          disabled={!root || busy !== null}
          className="inline-flex items-center gap-1 rounded-md border border-stroke-default text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="host-git-fulltext-build-btn"
        >
          <Database className="h-3 w-3" aria-hidden />
          <span>{t('hostGit.fulltextBuild')}</span>
        </Button>
      </div>

      <form
        className="flex items-center gap-1"
        onSubmit={(event) => {
          event.preventDefault()
          void searchFulltext(query.trim())
        }}
      >
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          disabled={!root || busy !== null}
          placeholder={t('hostGit.fulltextSearchPlaceholder')}
          className="h-6 min-w-0 flex-1 rounded-md border border-stroke-default bg-background px-2 text-label text-foreground placeholder:text-muted-foreground/60 disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="host-git-fulltext-input"
        />
        <Button
          size="2xs"
          variant="outline"
          type="submit"
          disabled={!root || busy !== null || query.trim() === ''}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-stroke-default text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="host-git-fulltext-search-btn"
        >
          <Search className="h-3 w-3" aria-hidden />
          <span>{t('hostGit.fulltextSearch')}</span>
        </Button>
      </form>

      {fulltextBuild && (
        <StateLine state={fulltextBuild.state} testId="host-git-fulltext-build-line">
          {fulltextBuild.state === 'facts' && fulltextBuild.outcome && (
            <>
              {t('hostGit.fulltextBuildDone', {
                total: fulltextBuild.outcome.total_docs,
                added: fulltextBuild.outcome.added,
                updated: fulltextBuild.outcome.updated,
                removed: fulltextBuild.outcome.removed,
              })}
            </>
          )}
          {fulltextBuild.state === 'undetermined' &&
            t('hostGit.fulltextUndetermined', { reason: fulltextBuild.reason })}
          {fulltextBuild.state === 'command_failed' &&
            t('hostGit.fulltextBuildFailed', { reason: fulltextBuild.reason })}
        </StateLine>
      )}

      {fulltext && (
        <div
          className="space-y-1 rounded-md border border-stroke-default p-1.5"
          data-testid="host-git-fulltext-block"
          data-state={fulltext.state}
        >
          <div className="flex items-center gap-1.5">
            <span className="flex-1 truncate text-size-badge font-medium text-muted-foreground">
              {t('hostGit.fulltextSearch')} · {fulltext.query}
            </span>
            <TapTarget
              type="button"
              onClick={clearFulltext}
              aria-label={t('hostGit.fulltextClear')}
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              data-testid="host-git-fulltext-close"
            >
              <X className="h-3 w-3" aria-hidden />
            </TapTarget>
          </div>
          {fulltext.state === 'facts' && fulltext.hits.length === 0 && (
            <div className="text-label text-muted-foreground">
              {t('hostGit.fulltextNoHits', { total: fulltext.total_docs })}
            </div>
          )}
          {fulltext.state === 'facts' && fulltext.hits.length > 0 && (
            <>
              <div className="text-label text-muted-foreground">
                {t('hostGit.fulltextHitCount', {
                  count: fulltext.hits.length,
                  total: fulltext.total_docs,
                })}
              </div>
              <ul
                className="max-h-40 overflow-y-auto text-size-caption"
                data-testid="host-git-fulltext-hits"
              >
                {fulltext.hits.map((hit) => (
                  <li key={hit.path} className="rounded-md px-1 py-0.5 hover:bg-accent">
                    <div className="truncate font-mono text-size-badge text-foreground">
                      {hit.path}
                    </div>
                    <div className="break-all text-muted-foreground">{hit.preview}</div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {fulltext.state === 'undetermined' && (
            <div className="text-label text-amber-600 dark:text-amber-500">
              {t('hostGit.fulltextUndetermined', { reason: fulltext.reason })}
            </div>
          )}
          {fulltext.state === 'command_failed' && (
            <div className="text-label text-destructive">
              {t('hostGit.fulltextBuildFailed', { reason: fulltext.reason })}
            </div>
          )}
        </div>
      )}

      {!root && (
        <StateLine state="pending" testId="host-git-line">
          {t('hostGit.noWorkspace')}
        </StateLine>
      )}

      {error?.kind === 'host-rejected' && (
        <StateLine state="rejected" testId="host-git-line">
          {t('hostGit.hostRejected', { reason: error.message })}
        </StateLine>
      )}

      {!error && !status && root && (
        <StateLine state="pending" testId="host-git-line">
          {t('hostGit.noVerdict')}
        </StateLine>
      )}

      {facts && facts.verdict === 'clean' && (
        <StateLine state="facts" testId="host-git-line">
          {t('hostGit.clean')}
        </StateLine>
      )}

      {facts && facts.verdict !== 'clean' && (
        <>
          <StateLine state="facts" testId="host-git-line">
            <span className="inline-flex items-center gap-1">
              <FileDiff className="h-3 w-3" aria-hidden />
              <span>{t('hostGit.dirty', { count: facts.total })}</span>
            </span>
          </StateLine>
          <ul
            className="max-h-40 overflow-y-auto text-size-caption"
            data-testid="host-git-entry-list"
          >
            {facts.entries.map((entry) => (
              <li key={`${entry.kind}:${entry.path}`} className="rounded-md hover:bg-accent">
                <Tooltip content={t('hostGit.diffTitle', { path: entry.path })}>
                  <button
                    type="button"
                    data-testid="host-git-entry"
                    data-kind={entry.kind}
                    className="flex w-full cursor-pointer items-center gap-1.5 text-left text-muted-foreground hover:text-foreground"
                    onClick={() => void getDiff(entry.path)}
                  >
                    <span className="w-16 shrink-0 font-mono text-size-badge">{entry.kind}</span>
                    <span className="flex-1 truncate">{entry.path}</span>
                    {entry.old_path && (
                      <span className="shrink-0 font-mono text-size-badge text-muted-foreground/70">
                        {entry.old_path}
                      </span>
                    )}
                  </button>
                </Tooltip>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* 差异面板:与 status 同一份三态纪律 —— 取不到(undetermined)/命令失败
          (command_failed)必须显式分格,正文只在 facts+dirty 之内参与渲染。 */}
      {diff && (
        <div
          className="space-y-1 rounded-md border border-stroke-default p-1.5"
          data-testid="host-git-diff-block"
        >
          <div className="flex items-center gap-1.5">
            <span className="flex-1 truncate text-size-badge font-medium text-muted-foreground">
              {t('hostGit.diffTitle', { path: diff.scope || '-' })}
            </span>
            <TapTarget
              type="button"
              onClick={clearDiff}
              aria-label={t('hostGit.diffClose')}
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              data-testid="host-git-diff-close"
            >
              <X className="h-3 w-3" aria-hidden />
            </TapTarget>
          </div>
          {diff.state === 'facts' && diff.verdict === 'dirty' && (
            <pre
              className="max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-size-badge text-muted-foreground"
              data-testid="host-git-diff-panel"
              data-state="facts"
            >
              {diff.text}
            </pre>
          )}
          {diff.state === 'facts' && diff.verdict !== 'dirty' && (
            <StateLine state="facts" testId="host-git-diff-panel">
              {t('hostGit.diffClean')}
            </StateLine>
          )}
          {diff.state === 'undetermined' && (
            <StateLine state="undetermined" testId="host-git-diff-panel">
              {t('hostGit.diffUndetermined', { reason: diff.reason })}
            </StateLine>
          )}
          {diff.state === 'command_failed' && (
            <StateLine state="command_failed" testId="host-git-diff-panel">
              {t('hostGit.diffCommandFailed', {
                reason: diff.reason,
                verdict: diff.verdict,
              })}
            </StateLine>
          )}
        </div>
      )}

      {/* 索引格:同理,facts 才谈数字;undetermined 把宿主原因原样带出。
          delta 只在 hook 传过 previous 时存在 —— "没对比基准"不许说成"没变化"。 */}
      {index && index.state === 'undetermined' && (
        <StateLine state="undetermined" testId="host-git-index-line">
          {t('hostGit.indexUndetermined', { reason: index.reason })}
        </StateLine>
      )}
      {index && index.state === 'facts' && (
        <StateLine state="facts" testId="host-git-index-line">
          {index.delta
            ? t('hostGit.indexDelta', {
                total: index.total,
                added: index.delta.added.length,
                removed: index.delta.removed.length,
                changed: index.delta.changed.length,
              })
            : t('hostGit.indexFirst', { total: index.total })}
          {(index.symlink_dirs_skipped > 0 || index.non_utf8_skipped > 0) && (
            <span className="ml-1 text-size-badge text-muted-foreground/70">
              {t('hostGit.indexSkipped', {
                symlink: index.symlink_dirs_skipped,
                nonUtf8: index.non_utf8_skipped,
              })}
            </span>
          )}
        </StateLine>
      )}

      {commandFailed && (
        <StateLine state="command_failed" testId="host-git-line">
          {t('hostGit.commandFailed', {
            reason: commandFailed.reason,
            verdict: commandFailed.verdict,
          })}
        </StateLine>
      )}

      {/* 这一格是本条存在的主要理由:宿主说"判不了"时,entries 是空的,但界面上
          绝不能出现"干净/没有改动"字样 —— 那是把一次失明写成一次结论。 */}
      {undetermined && (
        <StateLine state="undetermined" testId="host-git-line">
          {t('hostGit.undetermined', { reason: undetermined.reason })}
        </StateLine>
      )}

      {info && (
        <div className="text-size-badge text-muted-foreground/70" data-testid="host-git-binary">
          {info.gitBinary
            ? t('hostGit.binary', { path: info.gitBinary })
            : t('hostGit.binaryMissing')}
        </div>
      )}
    </div>
  )
}

export default HostGitSection
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
