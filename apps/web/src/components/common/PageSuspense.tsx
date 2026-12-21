// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Suspense, type ComponentType, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

/**
 * 页面级 Suspense 边界统一外壳。
 * Next.js 静态导出模式要求使用 useSearchParams() 的页面客户端组件被 <Suspense> 包裹；
 * 全站页面统一复用本组件，避免每个 page.tsx 重复声明同一段 fallback 边界。
 */
export function PageSuspense({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>
}

/** 带加载指示器的页面 Suspense 外壳，用于搜索等需要明确加载反馈的页面。 */
export function PageLoadingSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

/** 用统一 Suspense 外壳包裹无参页面组件，供 page.tsx 壳层复用。 */
export function withPageSuspense(Page: ComponentType): ComponentType {
  return function PageWithSuspense() {
    return (
      <PageSuspense>
        <Page />
      </PageSuspense>
    )
  }
}

/** 用带加载指示器的 Suspense 外壳包裹无参页面组件。 */
export function withPageLoadingSuspense(Page: ComponentType): ComponentType {
  return function PageWithLoadingSuspense() {
    return (
      <PageLoadingSuspense>
        <Page />
      </PageLoadingSuspense>
    )
  }
}
