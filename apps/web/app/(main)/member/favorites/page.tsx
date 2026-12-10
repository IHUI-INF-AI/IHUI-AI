// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { notFound } from 'next/navigation'

/**
 * 2026-12-10 页面收敛：本路由与 /favorites 完全重复（同一实现，仅别名渲染），
 * 按页面治理口径下线，保留 URL 返回 404，避免同一收藏页出现两份入口。
 */
export default function Page(): never {
  notFound()
}
