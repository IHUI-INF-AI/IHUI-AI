// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { notFound } from 'next/navigation'

/**
 * 2026-12-10 页面收敛：通知与隐私设置已由 /settings/notifications、/settings/privacy 完整承载，
 * 会员侧旧页是同一组接口的精简副本，下线本路由，统一从 /settings 进入。
 */
export default function Page(): never {
  notFound()
}
