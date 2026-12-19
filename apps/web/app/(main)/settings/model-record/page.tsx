// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { buildQs } from '@/lib/edu'
import { ModelRecordScreen, type ModelRecordQueryResult } from '@ihui/rn-app/pilot'

const PAGE_SIZE = 20

const EMPTY_RESULT: ModelRecordQueryResult = {
  items: [],
  total: 0,
  stats: null,
  kindCounts: [],
  batches: [],
}

function trimEmptyToUndefined(v: string): string | undefined {
  const trimmed = v.trim()
  return trimmed ? trimmed : undefined
}

/**
 * 算法备案查询 — 承载器。
 *
 * 渲染体交给共享屏 ModelRecordScreen(与 RN / 小程序同一份);本端只保留取数与平台注入:
 * fetchApi 查询、筛选三格状态、分页、剪贴板复制。Web 没有备案公示图片,images 不传。
 *
 * 顺带修掉原页一个真 bug:切类型/批次下拉时原实现 setState 后立刻用旧闭包值查,
 * 筛选看起来不生效;这里把变更值作为覆盖参数直接带进本次请求。
 */
export default function ModelRecordPage() {
  const t = useTranslations('settings')
  const tRoot = useTranslations()
  const router = useRouter()
  const [keyword, setKeyword] = useState('')
  const [kind, setKind] = useState('')
  const [batch, setBatch] = useState('')
  const [result, setResult] = useState<ModelRecordQueryResult>(EMPTY_RESULT)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const runSearch = useCallback(
    async (targetPage: number, override?: { keyword?: string; kind?: string; batch?: string }) => {
      const q = trimEmptyToUndefined(override?.keyword ?? keyword)
      const k = trimEmptyToUndefined(override?.kind ?? kind)
      const b = trimEmptyToUndefined(override?.batch ?? batch)
      setLoading(true)
      setError('')
      try {
        const res = await fetchApi<ModelRecordQueryResult>(
          '/algorithm-record/search' +
            buildQs({ q, kind: k, batch: b, page: targetPage, pageSize: PAGE_SIZE }),
        )
        if (res.success && res.data) {
          setResult(res.data)
          setPage(targetPage)
        } else {
          setError(t('modelRecordLoadFailed'))
          setResult(EMPTY_RESULT)
        }
      } catch {
        setError(t('modelRecordLoadFailed'))
        setResult(EMPTY_RESULT)
      } finally {
        setLoading(false)
      }
    },
    [keyword, kind, batch, t],
  )

  useEffect(() => {
    void runSearch(1)
    // 组件挂载时首次加载全量(默认无关键字、全部类型、全部批次)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onCopy = useCallback((text: string) => {
    void copyTextToClipboard(text)
  }, [])

  return (
    <ModelRecordScreen
      t={tRoot}
      title={t('modelRecordCardTitle')}
      subtitle={t('modelRecordDesc')}
      onBack={() => router.back()}
      query={{ keyword, kind, batch }}
      onKeywordChange={setKeyword}
      onKindChange={(value) => {
        setKind(value)
        void runSearch(1, { kind: value })
      }}
      onBatchChange={(value) => {
        setBatch(value)
        void runSearch(1, { batch: value })
      }}
      onSearch={() => void runSearch(1)}
      result={result}
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={(target) => void runSearch(target)}
      loading={loading}
      error={error}
      onCopy={onCopy}
    />
  )
}
