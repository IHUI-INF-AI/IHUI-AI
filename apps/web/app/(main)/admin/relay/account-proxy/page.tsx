// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { redirect } from 'next/navigation'

/** 旧「账号代理」独立页与账号池的账号代理列/编辑弹窗重复,统一到账号池。 */
export default function Page() {
  redirect('/admin/relay/account-pool?tab=accounts')
}
