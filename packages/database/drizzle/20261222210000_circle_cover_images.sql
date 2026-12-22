-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 圈子封面图补齐（2026-12-22）
-- 立因：社区广场 /community/plaza 圈子卡片此前只画图标未渲染 coverImage，且库内 5 个圈子
--   cover_image 全为 NULL（建圈入口无封面上传），任何圈子列表都看不到真实图片。
-- 处理：为 5 个存量圈子绑定站内封面图（apps/web/public/images/circle-covers/*.jpg，随 Web 部署直出），
--   只在 cover_image 为空时写入，不覆盖运营/管理员已设置的自定义封面。
-- 幂等：重复执行时 WHERE cover_image 为空不再命中。

UPDATE "circles" SET "cover_image" = '/images/circle-covers/ai-learning.jpg', "updated_at" = NOW()
WHERE "slug" = 'c-9v137l' AND ("cover_image" IS NULL OR btrim("cover_image") = '');

UPDATE "circles" SET "cover_image" = '/images/circle-covers/prompt-engineering.jpg', "updated_at" = NOW()
WHERE "slug" = 'c-2rzqp2' AND ("cover_image" IS NULL OR btrim("cover_image") = '');

UPDATE "circles" SET "cover_image" = '/images/circle-covers/indie-developer.jpg', "updated_at" = NOW()
WHERE "slug" = 'c-d2x4yq' AND ("cover_image" IS NULL OR btrim("cover_image") = '');

UPDATE "circles" SET "cover_image" = '/images/circle-covers/parenting-education.jpg', "updated_at" = NOW()
WHERE "slug" = 'c-v6hn39' AND ("cover_image" IS NULL OR btrim("cover_image") = '');

UPDATE "circles" SET "cover_image" = '/images/circle-covers/productivity-tools.jpg', "updated_at" = NOW()
WHERE "slug" = 'c-jyoiiy' AND ("cover_image" IS NULL OR btrim("cover_image") = '');
