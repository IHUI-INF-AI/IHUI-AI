-- AT6-P2-04 观测看板：按创建时间做滚动窗口聚合（吞吐 / p50-p95-p99 / 积压）
-- 没有 created_at 索引时 WHERE created_at >= now() - window 会扫最近一天的分区；
-- 在分区表上建索引会自动传播到全部现有与未来日分区。
CREATE INDEX IF NOT EXISTS agent_messages_created_at_idx
  ON public.agent_messages (created_at);
