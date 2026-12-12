// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { redirect } from 'next/navigation'

/** 旧「会员权限」页与 /admin/permissions 同表重复,统一到权限管理。 */
export default function Page() {
  redirect('/admin/permissions')
}
