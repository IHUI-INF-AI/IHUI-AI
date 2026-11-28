-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​‌​​‌‍‍​​‌‌​​‌​‍​⁠
-- 提现终态细分与失败审计：status=3 同时承载“审核驳回”和“已审批后打款失败”。
-- 旧数据 failure_kind 保持 NULL，后台按历史驳回兼容显示；新写入必须落 rejected / payout_failed。
ALTER TABLE "withdrawal_flows" ADD COLUMN IF NOT EXISTS "failure_kind" varchar(20);
ALTER TABLE "withdrawal_flows" ADD COLUMN IF NOT EXISTS "failed_at" timestamp with time zone;
ALTER TABLE "withdrawal_flows" ADD COLUMN IF NOT EXISTS "failed_by" uuid;

DO $$
BEGIN
  ALTER TABLE "withdrawal_flows"
    ADD CONSTRAINT "withdrawal_flows_failed_by_users_fk"
    FOREIGN KEY ("failed_by") REFERENCES "users"("id") ON DELETE SET NULL;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
