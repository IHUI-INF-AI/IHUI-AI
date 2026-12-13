// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 全站跳转表（2026-12-13 旧地址清零后）。
 *
 * 机主口径：被新页替代的旧页、旧页面壳、301/308 兼容规则一律删除；
 * 旧书签、旧外链直接 404 可接受，不再维护第二套同义地址。
 *
 * 这里只保留应用商店后台已经登记、无法由站内改写的两项对外合规契约：
 * - `/privacy`：vivo 商店登记隐私政策地址；
 * - `/terms`：小米/OPPO/荣耀商店登记服务条款地址。
 * 其余任何 `/admin/*`、`/models/*`、`/user/*`、`/edu/*` 等旧别名都不得加回。
 */
export const vueToNextRedirects = [
  { source: '/privacy', destination: '/agreement/privacy-policy', permanent: true },
  { source: '/terms', destination: '/agreement/user-agreement', permanent: true },
]
