-- 2026-12-01 财务金额精度收口。
-- 历史缴费原表存在 37.5、495.2 这类角分级金额，而 edu_payment_record.amount /
-- edu_enrollment.total_fee / paid_amount 原本都是 integer，归一化逐笔四舍五入后
-- 财务页合计 107931，历史事实合计 107929.72，差 1.28；班级与学生汇总也各自取整。
-- 三列统一改成 numeric(12,2)，两套账使用同一精度，不再靠“取整”掩盖差额。
ALTER TABLE edu_payment_record
  ALTER COLUMN amount TYPE numeric(12, 2)
  USING amount::numeric(12, 2);

ALTER TABLE edu_enrollment
  ALTER COLUMN total_fee TYPE numeric(12, 2)
  USING total_fee::numeric(12, 2);

ALTER TABLE edu_enrollment
  ALTER COLUMN paid_amount TYPE numeric(12, 2)
  USING paid_amount::numeric(12, 2);

COMMENT ON COLUMN edu_payment_record.amount IS
  '缴费金额(元,两位小数)。2026-12-01 由 integer 改为 numeric(12,2),与 edu_payment_fact 同精度';
COMMENT ON COLUMN edu_enrollment.total_fee IS
  '应收金额(元,两位小数)。2026-12-01 由 integer 改为 numeric(12,2)';
COMMENT ON COLUMN edu_enrollment.paid_amount IS
  '已缴缓存(元,两位小数)。2026-12-01 由 integer 改为 numeric(12,2),真相源是缴费流水';
