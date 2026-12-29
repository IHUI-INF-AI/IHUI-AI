// 短信接收页状态常量(2026-12-19 页面治理：自 page.tsx 拆出)
export type Phase = 'idle' | 'waiting' | 'polling' | 'received' | 'timeout'

/** 自动筛新号轮次上限:防止全是已注册号时无限烧钱(每个验证码约 0.45 元) */
export const MAX_AUTO_ROUNDS = 20

// waiting=手动模式已取号,等待用户点「查询验证码」(不自动轮询);polling=自动筛新号的 5s 轮询
