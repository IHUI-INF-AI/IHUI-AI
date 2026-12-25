-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 图片池瘦身：已引用图片统一转 WebP（960 宽/压缩质量 80），同步数据库引用；同时修复一条指向不存在 share.png 的封面
-- 幂等：只处理四个站内图片池目录下的 .jpg 路径，重复执行不改变结果

UPDATE "ai_world_items"
SET "cover_image" = '/images/content-covers/server-01.webp'
WHERE "cover_image" = '/images/share.png';

UPDATE "ai_world_items"
SET "cover_image" = replace("cover_image", '.jpg', '.webp')
WHERE "cover_image" LIKE '/images/content-covers/%.jpg';

UPDATE "resources"
SET "cover_image" = replace("cover_image", '.jpg', '.webp')
WHERE "cover_image" LIKE '/images/content-covers/%.jpg';

UPDATE "resources"
SET "image" = replace("image", '.jpg', '.webp')
WHERE "image" LIKE '/images/content-covers/%.jpg';

UPDATE "agents"
SET "cover" = replace("cover", '.jpg', '.webp')
WHERE "cover" LIKE '/images/content-covers/%.jpg';

UPDATE "agents"
SET "avatar" = replace("avatar", '.jpg', '.webp')
WHERE "avatar" LIKE '/images/agent-avatars/%.jpg';

UPDATE "circles"
SET "cover_image" = replace("cover_image", '.jpg', '.webp')
WHERE "cover_image" LIKE '/images/circle-covers/%.jpg';

UPDATE "carousels"
SET "image_url" = replace("image_url", '.jpg', '.webp')
WHERE "image_url" LIKE '/images/community-banners/%.jpg';

UPDATE "lessons"
SET "cover_image" = replace("cover_image", '.jpg', '.webp')
WHERE "cover_image" LIKE '/images/content-covers/%.jpg';

UPDATE "knowledge_base"
SET "cover_image" = replace("cover_image", '.jpg', '.webp')
WHERE "cover_image" LIKE '/images/content-covers/%.jpg';

UPDATE "live_channels"
SET "cover_image" = replace("cover_image", '.jpg', '.webp')
WHERE "cover_image" LIKE '/images/content-covers/%.jpg';

UPDATE "ask_categories"
SET "image" = replace("image", '.jpg', '.webp')
WHERE "image" LIKE '/images/content-covers/%.jpg';

UPDATE "teams"
SET "avatar" = replace("avatar", '.jpg', '.webp')
WHERE "avatar" LIKE '/images/circle-covers/%.jpg';

UPDATE "edu_orders"
SET "image" = replace("image", '.jpg', '.webp')
WHERE "image" LIKE '/images/content-covers/%.jpg';
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
