SELECT count(*) AS candidates
FROM publish_history h
JOIN publish_tasks t ON t.task_id = h.task_id
WHERE h.success = true
  AND h.platform IN ('zhihu','bilibili','weibo','wechat','douyin','baijiahao','xiaohongshu')
  AND h.platform_content_id IS NOT NULL
  AND h.created_at >= now() - interval '14 days'
  AND NOT EXISTS (
    SELECT 1 FROM publish_metrics m
    WHERE m.task_id = h.task_id
      AND m.platform = h.platform
      AND m.collected_at > now() - interval '6 hours'
  );
