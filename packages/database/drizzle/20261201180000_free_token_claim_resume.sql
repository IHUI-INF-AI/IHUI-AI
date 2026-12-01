-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-01: 代领任务补「人确认继续」的信号列。
-- 为什么要有它：盯着页面文字消失来判断「人做完了」在有些站不成立——
-- 实名认证横幅常年挂在页面上，人做完了字还在，执行器会一直等到 5 分钟超时，
-- 然后报一个「人工步骤没完成」的假失败。人点了「我已经处理好了」，
-- 就往这一列写时间，执行器轮询到就立刻往下走。
-- 只加一列可空字段，不动任何既有数据。

ALTER TABLE "free_token_claim_runs"
	ADD COLUMN IF NOT EXISTS "resume_requested_at" timestamp with time zone;
