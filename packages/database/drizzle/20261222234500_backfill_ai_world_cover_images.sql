-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 2026-12-22 AI 世界历史空封面回填（李总要求：拿数据/开发必须跟配图同批交付）
-- 使用与 packages/shared/src/constants/ai-world-cover.ts 相同的主题图池，
-- 按 md5(id) 首字节稳定选图；只补 cover_image 为空的行，不覆盖已有封面；重复执行幂等。
UPDATE ai_world_items
SET cover_image = CASE
  WHEN kind = 'paper' THEN
    '/images/content-covers/' || (ARRAY['ai-02','ai-05','math-01','math-02','books-01','books-04','classroom-04','server-01'])[1 + mod(get_byte(decode(md5(id::text), 'hex'), 0), 8)] || '.jpg'
  WHEN kind = 'news' THEN
    '/images/content-covers/' || (ARRAY['ai-01','ai-02','ai-03','ai-05','code-07','art-02','robot-02','news-01'])[1 + mod(get_byte(decode(md5(id::text), 'hex'), 0), 8)] || '.jpg'
  ELSE
    '/images/content-covers/' || (ARRAY['code-01','code-04','code-07','server-01','ai-01','art-02','robot-01','marketing-03'])[1 + mod(get_byte(decode(md5(id::text), 'hex'), 0), 8)] || '.jpg'
END
WHERE cover_image IS NULL OR cover_image = '';
