/**
 * 全站悬浮提示卡唯一表面(2026-12-21 收口)。
 *
 * 所有浮在页面之上的提示窗——顶部悬浮提示条(FloatingBanner)、草稿预览/连通性提示、
 * 更新提示卡(UpdateNoticeCard)、PWA 安装提示、每日签到弹窗、能力应用入口栏——
 * 共用这一份表面定义:12px 圆角 + line-container 细描边 + bg-card 实底 + elevation-lg 投影。
 * 禁止再在组件内手写第二套圆角/描边/投影组合。
 */
export const FLOATING_PROMPT_SURFACE_CLASS =
  'rounded-xl border border-line-container bg-card shadow-elevation-lg'
