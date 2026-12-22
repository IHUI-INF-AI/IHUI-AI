-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 补齐仍为空或依赖外链的公开配图（幂等：只补空值/种子外链，不覆盖运营已自定义的图片）
-- 1) 社区首页轮播：种子数据使用 picsum 外链，统一替换为站内真实图库横幅
UPDATE "carousels"
SET "image_url" = CASE
    WHEN "image_url" LIKE '%banner-vip%' THEN '/images/community-banners/vip.jpg'
    WHEN "image_url" LIKE '%banner-agent%' THEN '/images/community-banners/agent-course.jpg'
    WHEN "image_url" LIKE '%banner-sd%' THEN '/images/community-banners/sd-contest.jpg'
    WHEN "image_url" LIKE '%banner-community%' THEN '/images/community-banners/developer-community.jpg'
    WHEN "image_url" LIKE '%banner-recharge%' THEN '/images/community-banners/recharge.jpg'
    ELSE "image_url"
  END,
  "updated_at" = now()
WHERE "position" = 'home'
  AND "image_url" LIKE 'https://picsum.photos/seed/banner-%';

-- 2) resources.image 是旧客户端读取的封面别名，从已落盘的 cover_image 同步
UPDATE "resources"
SET "image" = "cover_image",
    "updated_at" = now()
WHERE ("image" IS NULL OR "image" = '')
  AND "cover_image" IS NOT NULL
  AND "cover_image" <> '';

-- 3) 问答分类配图
UPDATE "ask_categories"
SET "image" = CASE "name"
    WHEN '提示工程' THEN '/images/content-covers/ai-02.jpg'
    WHEN 'Agent 开发' THEN '/images/content-covers/ai-05.jpg'
    WHEN 'AI 编程' THEN '/images/content-covers/code-01.jpg'
    WHEN '大模型选型' THEN '/images/content-covers/ai-01.jpg'
    ELSE "image"
  END,
  "updated_at" = now()
WHERE ("image" IS NULL OR "image" = '')
  AND "name" IN ('提示工程', 'Agent 开发', 'AI 编程', '大模型选型');

-- 4) 团队头像兜底
UPDATE "teams"
SET "avatar" = '/images/circle-covers/ai-learning.jpg',
    "updated_at" = now()
WHERE "avatar" IS NULL OR "avatar" = '';

-- 5) 订单商品图：RN 订单列表直接展示 image，按订单类型补站内默认配图
UPDATE "edu_orders"
SET "image" = CASE
    WHEN "order_type" IN ('6', 'api_subscription') THEN '/images/content-covers/server-01.jpg'
    WHEN "order_type" = '10' THEN '/images/content-covers/marketing-03.jpg'
    WHEN "order_type" = '2' THEN '/images/content-covers/ai-06.jpg'
    ELSE '/images/content-covers/ai-01.jpg'
  END
WHERE "image" IS NULL OR "image" = '';

-- 6) 微信智联账号头像兜底
UPDATE "wechat_hub_accounts"
SET "avatar_url" = '/images/default-avatar.jpg',
    "updated_at" = now()
WHERE "avatar_url" IS NULL OR "avatar_url" = '';
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
