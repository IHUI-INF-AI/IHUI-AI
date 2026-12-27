// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 应用广场作者主页：复用统一卡片，修复空 userId 永久加载、收藏失败无提示与空列表缺少空态。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, UserRound } from 'lucide-react'

import { Avatar } from '@/components/data/Avatar'
import { toast } from '@/components/common/Toaster'
import { Loading, Button } from '@ihui/ui-react'
import { getSquareAuthor, toggleFavorite } from './client'
import { SquareAppCard } from './square-app-card'
import type { GenAppSquareAuthor, GenAppSquareItem } from './types'

export function AppSquareAuthorPage() {
  const params = useParams<{ userId?: string }>()
  const userId = typeof params?.userId === 'string' ? params.userId : ''
  const [data, setData] = React.useState<GenAppSquareAuthor | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const requestSeq = React.useRef(0)

  const load = React.useCallback(async () => {
    const seq = ++requestSeq.current
    if (!userId) {
      setData(null)
      setError('作者信息缺失，请从应用广场重新进入。')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await getSquareAuthor(userId)
      if (seq === requestSeq.current) setData(result)
    } catch (err) {
      if (seq === requestSeq.current) setError(toFriendlyOr(err, '作者主页加载失败'))
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [userId])

  React.useEffect(() => {
    void load()
  }, [load])

  const favorite = async (item: GenAppSquareItem) => {
    try {
      const result = await toggleFavorite(item.id)
      setData((current) =>
        current
          ? {
              ...current,
              items: current.items.map((entry) =>
                entry.id === item.id
                  ? { ...entry, favorited: result.favorited, favoritesCount: result.favoritesCount }
                  : entry,
              ),
            }
          : current,
      )
    } catch (err) {
      toast.error(toFriendlyOr(err, '收藏失败'))
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <Link
        href="/app-square"
        className="inline-flex items-center gap-1 text-label font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回应用广场
      </Link>
      {loading ? (
        <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-[calc(var(--spacing-6xl)_+_var(--spacing-lg))] text-body text-slate-500">
          <Loading iconOnly size="md" className="h-5 w-5" />
          正在加载作者主页…
        </div>
      ) : error || !data ? (
        <div className="font-[weight:inherit] rounded-2xl border border-line-danger bg-rose-50 p-6 text-body text-rose-700">
          <p>{error || '作者主页加载失败'}</p>
          {userId && (
            <Button variant="outline" className="mt-3" onClick={() => void load()}>
              重新加载
            </Button>
          )}
        </div>
      ) : (
        <>
          <header className="flex items-center gap-4 rounded-2xl bg-white p-6">
            <Avatar
              src={data.user.avatar ?? undefined}
              name={data.user.name || '应用作者'}
              size="xl"
              className="bg-slate-100 text-slate-500"
              fallback={<UserRound className="h-8 w-8" />}
            />
            <div>
              <h1 className="text-heading font-bold text-slate-900">
                {data.user.name || '应用作者'}
              </h1>
              <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
                {data.total} 个公开应用
              </p>
            </div>
          </header>
          {data.items.length === 0 ? (
            <div className="font-[weight:inherit] rounded-2xl bg-white p-10 text-center text-body text-slate-500">
              <p>这个作者还没有公开应用。</p>
              <Link
                href="/app-square"
                className="mt-3 inline-block text-label font-medium text-slate-900 underline"
              >
                去应用广场看看其他应用
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((item) => (
                <SquareAppCard
                  key={item.id}
                  item={item}
                  onFavorite={(entry) => void favorite(entry)}
                  showAuthor={false}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}