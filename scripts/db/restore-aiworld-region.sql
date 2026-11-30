BEGIN;
UPDATE ai_world_items
SET status = 1, updated_at = now()
WHERE kind IN ('app','tool') AND status = 0 AND metadata->>'region' = 'cn';

UPDATE ai_world_items
SET metadata = jsonb_set(
      COALESCE(metadata, '{}'::jsonb),
      '{region}',
      to_jsonb(CASE WHEN source IN (
        'ihui-ai','deepseek','kimi','doubao','qwen','zhipu','minimax','manus','trae','qoder',
        'kling','hailuo','fishaudio','bailian','volcengine-ark','qianfan','zhipu-open',
        'dify','ragflow','deer-flow','llamafactory','cowagent','astrbot','weknora','fish-speech',
        'hunyuanvideo','wenxin-app','yuanbao','xinghuo-app','tiangong','nami','quark','metaso',
        'jimeng','wanxiang','yige','whee','liblib','vidu','pixverse','tencent-zhijing',
        'xunfei-zhizuo','wps-ai','xunfei-zhiwen','aippt','coze','yuanqi','wenxin-agents',
        'lingma','comate','codegeex','marscode','codebuddy','xiaohuanyou','modelscope','siliconflow'
      ) THEN 'cn' ELSE 'global' END),
      true
    ),
    updated_at = now()
WHERE kind IN ('app','tool') AND status = 1 AND metadata->>'region' IS NULL;
COMMIT;
