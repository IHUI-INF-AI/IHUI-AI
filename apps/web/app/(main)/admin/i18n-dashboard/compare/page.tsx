// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Loader2, GitCompare } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { AdminPageContainer } from '@/components/common/AdminPageContainer'
import { AdminTable } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

interface CompareEntry {
  key: string
  namespace: string
  left?: string
  right?: string
}

interface CompareData {
  entries: CompareEntry[]
  leftLocale: string
  rightLocale: string
}

const LOCALES = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'zh-TW', label: '繁體中文' },
]

export default function I18nComparePage() {
  const [left, setLeft] = React.useState('zh-CN')
  const [right, setRight] = React.useState('en')

  const { data, isLoading, error } = useQuery<CompareData>({
    queryKey: ['i18n', 'compare', left, right],
    queryFn: async () => {
      const qs = new URLSearchParams({ left, right })
      return apiOrThrow<CompareData>(`/api/admin/i18n-dashboard/compare?${qs.toString()}`)
    },
    staleTime: 60_000,
  })

  const entries = data?.entries ?? []

  const selectClass =
    'h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-elevation-sm transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

  return (
    <AdminPageContainer>
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <Link
          href="/admin/i18n-dashboard"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          返回概览
        </Link>

        <header className="space-y-1">
          <div className="flex items-center gap-2">
            <GitCompare className="h-6 w-6 text-primary" />
            <AdminPageTitle>语言对比</AdminPageTitle>
          </div>
          <p className="text-label text-muted-foreground">选择两种语言并排查看 Key-Value 翻译</p>
        </header>

        <Card>
          <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
            <div className="flex items-center gap-2">
              <span className="text-body text-muted-foreground">语言 A</span>
              <select
                value={left}
                onChange={(e) => setLeft(e.target.value)}
                className={selectClass}
              >
                {LOCALES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <GitCompare className="h-4 w-4 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <span className="text-body text-muted-foreground">语言 B</span>
              <select
                value={right}
                onChange={(e) => setRight(e.target.value)}
                className={selectClass}
              >
                {LOCALES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            加载中...
          </div>
        ) : error ? (
          <div className="form-error-box">{(error as Error).message}</div>
        ) : (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">对比结果({entries.length} 条)</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <AdminTable className="w-full text-body">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium text-muted-foreground">Key</th>
                      <th className="px-4 py-2 text-left font-medium text-muted-foreground">
                        {LOCALES.find((l) => l.value === left)?.label ?? left}
                      </th>
                      <th className="px-4 py-2 text-left font-medium text-muted-foreground">
                        {LOCALES.find((l) => l.value === right)?.label ?? right}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                          该语言对暂无对比数据
                        </td>
                      </tr>
                    ) : (
                      entries.map((e) => {
                        const missing = !e.left || !e.right
                        return (
                          <tr
                            key={`${e.namespace}-${e.key}`}
                            className={cn(
                              'transition-colors hover:bg-muted/30',
                              missing && 'bg-amber-500/5',
                            )}
                          >
                            <td className="px-4 py-2">
                              <div className="font-mono text-label text-muted-foreground">
                                {e.namespace}
                              </div>
                              <div className="font-mono text-body">{e.key}</div>
                            </td>
                            <td className="px-4 py-2">
                              {e.left ? (
                                <span>{e.left}</span>
                              ) : (
                                <span className="text-label text-amber-600">缺失</span>
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {e.right ? (
                                <span>{e.right}</span>
                              ) : (
                                <span className="text-label text-amber-600">缺失</span>
                              )}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </AdminTable>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
