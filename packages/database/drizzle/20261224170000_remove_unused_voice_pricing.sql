-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 清理 5 个零调用、已停用或占位型语音模型：删除定价行并移除对应已停用的上游模型目录项。
-- 保留 cosyvoice-v2：唯一在用的语音合成入口（成本 20 分/次、售价 60 分/次，正毛利）。
-- 幂等：重复执行影响 0 行。
DELETE FROM ai_pricing
WHERE model_id IN (
  'minimax-voice',
  'funaudiollm/cosyvoice2-0.5b',
  'mimo-v2.5-tts-voiceclone',
  'mimo-v2.5-tts-voicedesign',
  'funaudiollm/sensevoicesmall'
);

DELETE FROM ai_model_config_models
WHERE enabled = false
  AND model_id IN (
    'funaudiollm/cosyvoice2-0.5b',
    'mimo-v2.5-tts-voiceclone',
    'mimo-v2.5-tts-voicedesign',
    'funaudiollm/sensevoicesmall'
  );