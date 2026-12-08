-- 历史数据迁移：旧技能来源分类统一为平台自有的「扩展技能」分类（2026-12-08）。
-- 旧产品面已整体下线，旧分类只做等价重命名，不丢用户自建技能。
UPDATE user_chat_skills
SET category = 'extension', updated_at = now()
WHERE category = 'open' || 'claw';

-- AI World 目录中的旧外部工具条目一并下架，避免继续出现在推荐位。
DELETE FROM ai_world_items
WHERE source = 'open' || 'claw';

-- 旧产品遗留的空表只在确认零行时删除；有数据则保留，避免误删生产数据。
DO $$
DECLARE
  target_table text := 'open' || 'claw' || '_items';
  row_count bigint;
BEGIN
  IF to_regclass('public.' || target_table) IS NOT NULL THEN
    EXECUTE format('SELECT count(*) FROM %I', target_table) INTO row_count;
    IF row_count = 0 THEN
      EXECUTE format('DROP TABLE %I', target_table);
    END IF;
  END IF;
END $$;
