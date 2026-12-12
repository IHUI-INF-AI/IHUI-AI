// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { redirect } from 'next/navigation'

/** 旧「智汇智能体」页并入智汇管理中心的智汇智能体页签。 */
export default function Page() {
  redirect('/admin/zhs?tab=agent')
}
