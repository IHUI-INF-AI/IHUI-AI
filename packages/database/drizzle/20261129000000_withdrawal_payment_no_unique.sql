-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌‌​‌‍‍‌​​​​​‌‍‍​‌​‌​​‌‌‍‍‌​‌‌‌‌​‍‍‌‌​​‌‌​​‌‌‌​‍‍‌​​​‌​‌‍‍​‌‌‌‌‌‌​‌​​‌‌‍​⁠
-- 线下出款回单号唯一：同一笔银行/渠道流水不能登记到两笔提现，存储层兜住并发重复付款。
-- 现有 payment_no 为 NULL 的历史单不受影响。
CREATE UNIQUE INDEX IF NOT EXISTS "withdrawal_flows_payment_no_uq"
  ON "withdrawal_flows" USING btree ("payment_no")
  WHERE "payment_no" IS NOT NULL;
