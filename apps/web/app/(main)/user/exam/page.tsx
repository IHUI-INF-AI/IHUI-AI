// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { redirect } from 'next/navigation'

/** 旧「我的考试」页已并入 /member/exam/record。保留路由供静态导出兜底，服务端由重定向配置 308。 */
export default function Page() {
  redirect('/member/exam/record')
}
