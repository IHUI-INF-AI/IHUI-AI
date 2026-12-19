// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

/**
 * 头条双通道姊妹映射(2026-09-29):同一个头条账号有两条出码通道 ——
 * `toutiao` 是纯 HTTP 的微信网页扫码码,`toutiao_app` 是头条 App 原生码。
 * 两码不互通(网页端首登还强制手机验证),但用户不必回平台下拉重开:
 * 弹窗 polling 态一键互切 = 取消当前任务 + 用姊妹通道重新出码。
 * 微信通道每次 start 都拿新鲜 state,后端零改动。
 */
export const SISTER_CHANNEL: Record<string, string> = {
  toutiao: 'toutiao_app',
  toutiao_app: 'toutiao',
}

/**
 * 2026-09-30 用户规则:平台选择面只留一个「今日头条」= App 扫码(toutiao_app)。
 * 微信网页码(toutiao)被头条 need_bind_mobile 策略拦截,不再出现在下拉/网格里,
 * 仅经 polling 态「切换到微信码」按钮(SISTER_CHANNEL)可达。
 */
export const HIDDEN_PLATFORM_KEYS = new Set(['toutiao'])

/** 常用平台 pill 网格(按此顺序取与后端列表的交集),其余平台收进「更多平台」下拉 */
export const COMMON_PLATFORM_KEYS = [
  'toutiao_app',
  'douyin',
  'bilibili',
  'xiaohongshu',
  'zhihu',
  'wechat',
  'weibo',
  'kuaishou',
]

/** pill 显示名净化:「今日头条(App扫码)」→「今日头条」(通道语义对用户是内部细节) */
export function platformDisplayName(name: string): string {
  return name.replace(/\(App扫码\)$/, '').replace(/（App扫码）$/, '')
}
