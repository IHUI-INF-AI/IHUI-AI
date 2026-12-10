// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { notFound } from 'next/navigation'

/**
 * 2026-12-10 页面收敛：反馈列表/提交已由 /feedback 统一承载（支持图片与回执），
 * 会员侧旧实现与 /feedback 同源同功能，下线本路由，避免两套反馈表单。
 */
export default function Page(): never {
  notFound()
}
