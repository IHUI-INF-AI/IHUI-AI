-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​‌​​‌‍‍​​‌‌​​‌​‍​⁠
-- 已审批提现登记打款失败时，记录渠道实际退回的流水号/退款单号，供财务核对。
ALTER TABLE "withdrawal_flows" ADD COLUMN IF NOT EXISTS "return_reference" varchar(64);
