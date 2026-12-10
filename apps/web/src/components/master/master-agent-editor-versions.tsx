// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 版本历史列表（2026-12-10 O76 第十三刀）：
 * 只读版本清单与「回到这版」入口，从 MasterAgentEditor 原样搬出。
 */
'use client'

import { RotateCcw } from 'lucide-react'

import type { AgentEditorModel } from './master-agent-editor-model'

export function AgentEditorVersions({ src }: { src: AgentEditorModel }) {
  const { detail, setRollbackTarget, versions, versionsLoading } = src
  return (
            <div>
              {versionsLoading ? (
                <p className="py-16 text-center text-size-label text-master-ink-faint">
                  正在读取版本…
                </p>
              ) : versions.length === 0 ? (
                <p className="py-16 text-center text-size-label text-master-ink-faint">
                  还没有历史版本。
                </p>
              ) : (
                <ul className="space-y-2">
                  {versions.map((item) => {
                    const current = item.version === detail?.version
                    return (
                      <li
                        key={item.version}
                        className="flex items-start justify-between gap-3 rounded-lg border border-master-soft-4 bg-master-canvas px-3.5 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-size-label font-medium text-master-ink">
                            v{item.version}
                            {current ? ' · 当前' : ''}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-size-caption leading-5 text-master-ink-subtle">
                            {item.changeSummary || '无变更说明'}
                          </p>
                          <p className="mt-0.5 text-size-badge text-master-ink-faint">
                            {new Date(item.createdAt).toLocaleString('zh-CN')}
                          </p>
                        </div>
                        {!current && (
                          <button
                            type="button"
                            onClick={() => setRollbackTarget(item)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                          >
                            <RotateCcw className="h-3 w-3" />
                            回到这版
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
  )
}
