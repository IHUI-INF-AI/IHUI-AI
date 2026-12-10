// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { notFound } from 'next/navigation'

/**
 * 2026-12-10 页面收敛：帮助文章数据源与 /help 相同，/help 已包含分类、搜索与详情跳转，
 * 会员帮助旧实现是其子集，下线本路由，统一从 /help 进入。
 */
export default function Page(): never {
  notFound()
}
