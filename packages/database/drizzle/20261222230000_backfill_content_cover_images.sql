-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 2026-12-22 16:50 李总反馈「本项目里还有哪些地方应该配图但是没配的 都要处理好」
-- 本迁移只给用户可见且原本为空的封面/头像补站内精选图（来源 Pexels 免费图库，已裁剪落盘到
-- apps/web/public/images/content-covers 与 agent-avatars），全部使用「IS NULL OR = ''」条件，
-- 不覆盖任何已上传封面/头像；重复执行幂等。
-- 覆盖：agents.cover + agents.avatar、resources.cover_image、lessons.cover_image、
-- knowledge_base.cover_image、live_channels.cover_image。

-- 1) 智能体封面：按名称关键词与分类匹配主题图池，同主题内按 agent_id 哈希稳定选图
UPDATE agents a
SET cover = (
  CASE
    WHEN a.name ~ '(视频|剪辑|短视频|B站|抖音|口播)' THEN
      '/images/content-covers/' || (ARRAY['video-01','video-02','video-03','video-04','video-05','live-03'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 6)] || '.jpg'
    WHEN a.name ~ '(音乐|音频|配音|歌曲|播客)' THEN
      '/images/content-covers/' || (ARRAY['music-01','music-02','music-03','music-04','music-05'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 5)] || '.jpg'
    WHEN a.name ~ '(图|绘画|插画|表情|海报|照片|设计)' THEN
      '/images/content-covers/' || (ARRAY['art-01','art-02','art-03','ai-05','ai-06'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 5)] || '.jpg'
    WHEN a.name ~ '(编程|代码|Cursor|Copilot|程序员|开发)' THEN
      '/images/content-covers/' || (ARRAY['code-01','code-02','code-03','code-04','code-05','code-06','code-07','code-08','code-09'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 9)] || '.jpg'
    WHEN a.name ~ '(教育|老师|学习|作业|雅思|高考|古诗|历史|单词|家教|考研|课程|刷题|作文)' THEN
      '/images/content-covers/' || (ARRAY['classroom-01','classroom-02','classroom-03','classroom-04','classroom-05','classroom-06','classroom-07','classroom-08','books-02','books-03'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 10)] || '.jpg'
    WHEN a.name ~ '(头条|搜狐|新闻|热点|资讯|搜索)' THEN
      '/images/content-covers/' || (ARRAY['news-01','news-02','news-03','news-04'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 4)] || '.jpg'
    WHEN a.name ~ '(数据|金融|财报|Excel|表格)' THEN
      '/images/content-covers/' || (ARRAY['marketing-02','marketing-03','marketing-04','code-10'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 4)] || '.jpg'
    WHEN a.name ~ '(文案|写作|文章|公众号|小说|翻译|润色|摘要)' THEN
      '/images/content-covers/' || (ARRAY['writing-01','writing-02','writing-03','writing-04'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 4)] || '.jpg'
    WHEN a.name ~ '(营销|SEO|推广|广告|品牌|电商|运营|销售|获客|客服)' THEN
      '/images/content-covers/' || (ARRAY['marketing-01','marketing-02','marketing-03','marketing-04'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 4)] || '.jpg'
    WHEN (SELECT c.name FROM agent_categories c WHERE c.category_id = a.category_id) ~ '写作' THEN
      '/images/content-covers/' || (ARRAY['writing-01','writing-02','writing-03','writing-04'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 4)] || '.jpg'
    WHEN (SELECT c.name FROM agent_categories c WHERE c.category_id = a.category_id) ~ '绘画' THEN
      '/images/content-covers/' || (ARRAY['art-01','art-02','art-03','ai-05','ai-06'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 5)] || '.jpg'
    WHEN (SELECT c.name FROM agent_categories c WHERE c.category_id = a.category_id) ~ '教育' THEN
      '/images/content-covers/' || (ARRAY['classroom-01','classroom-02','classroom-03','classroom-04','classroom-05','classroom-06','classroom-07','classroom-08'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 8)] || '.jpg'
    WHEN (SELECT c.name FROM agent_categories c WHERE c.category_id = a.category_id) ~ '营销' THEN
      '/images/content-covers/' || (ARRAY['marketing-01','marketing-02','marketing-03','marketing-04'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 4)] || '.jpg'
    WHEN (SELECT c.name FROM agent_categories c WHERE c.category_id = a.category_id) ~ '编程' THEN
      '/images/content-covers/' || (ARRAY['code-01','code-02','code-03','code-04','code-05','code-06','code-07','code-08','code-09'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 9)] || '.jpg'
    ELSE
      '/images/content-covers/' || (ARRAY['ai-01','ai-02','ai-03','ai-05','ai-06','robot-01','robot-02'])[1 + mod(abs(hashtext(a.agent_id::text)::bigint), 7)] || '.jpg'
  END
)
WHERE a.cover IS NULL OR a.cover = '';

-- 2) 智能体头像：仅补空头像（数据类用数据工位头像，其余用机器人/神经网络头像）
UPDATE agents a
SET avatar = CASE
  WHEN a.name ~ '数据' THEN '/images/agent-avatars/data-assistant.jpg'
  WHEN mod(abs(hashtext(a.agent_id::text)::bigint), 2) = 0 THEN '/images/agent-avatars/agent-generic.jpg'
  ELSE '/images/agent-avatars/agent-neural.jpg'
END
WHERE a.avatar IS NULL OR a.avatar = '';

-- 3) 资源库封面：按资源分类分配主题图池
UPDATE resources r
SET cover_image = CASE
  WHEN c.name LIKE '%专家课程%' THEN
    '/images/content-covers/' || (ARRAY['classroom-01','classroom-02','classroom-03','classroom-04','classroom-05','classroom-06','classroom-07','classroom-08','books-01','books-02','books-03','books-04','books-05','math-01','math-02','math-03','ai-01','ai-02','ai-06','code-04'])[1 + mod(abs(hashtext(r.id::text)::bigint), 20)] || '.jpg'
  WHEN c.name LIKE '%MCP%' THEN
    '/images/content-covers/' || (ARRAY['server-01','server-02','code-01','code-02','code-03','code-04','code-06','code-07'])[1 + mod(abs(hashtext(r.id::text)::bigint), 8)] || '.jpg'
  WHEN c.name LIKE '%Cursor%' THEN
    '/images/content-covers/' || (ARRAY['code-02','code-04','code-05','code-07','code-09'])[1 + mod(abs(hashtext(r.id::text)::bigint), 5)] || '.jpg'
  WHEN c.name LIKE '%Claude Code%' THEN
    '/images/content-covers/' || (ARRAY['code-01','code-03','code-06','code-08','code-10'])[1 + mod(abs(hashtext(r.id::text)::bigint), 5)] || '.jpg'
  WHEN c.name LIKE '%Vibe Coding%' THEN
    '/images/content-covers/' || (ARRAY['code-07','code-09','code-04','art-01'])[1 + mod(abs(hashtext(r.id::text)::bigint), 4)] || '.jpg'
  WHEN c.name LIKE '%AI编程社区%' THEN
    '/images/content-covers/' || (ARRAY['code-07','code-08','code-09','code-10','classroom-08'])[1 + mod(abs(hashtext(r.id::text)::bigint), 5)] || '.jpg'
  WHEN c.name LIKE '%AI工具对比%' THEN
    '/images/content-covers/' || (ARRAY['marketing-02','marketing-03','marketing-04','code-05'])[1 + mod(abs(hashtext(r.id::text)::bigint), 4)] || '.jpg'
  WHEN c.name LIKE '%Clawdbot%' OR c.name LIKE '%Agent%' THEN
    '/images/content-covers/' || (ARRAY['robot-01','robot-02','ai-01','ai-02','ai-03','ai-05','ai-06','code-07','server-01'])[1 + mod(abs(hashtext(r.id::text)::bigint), 9)] || '.jpg'
  WHEN c.name LIKE '%提示工程%' THEN
    '/images/content-covers/' || (ARRAY['writing-01','writing-02','writing-03','writing-04','ai-03','ai-05'])[1 + mod(abs(hashtext(r.id::text)::bigint), 6)] || '.jpg'
  WHEN c.name LIKE '%前沿动态%' THEN
    '/images/content-covers/' || (ARRAY['ai-01','ai-02','ai-03','ai-05','ai-06'])[1 + mod(abs(hashtext(r.id::text)::bigint), 5)] || '.jpg'
  ELSE
    '/images/content-covers/' || (ARRAY['ai-01','ai-02','ai-03','ai-05','ai-06','code-07'])[1 + mod(abs(hashtext(r.id::text)::bigint), 6)] || '.jpg'
END
FROM resource_categories c
WHERE c.id = r.category_id
  AND (r.cover_image IS NULL OR r.cover_image = '');

-- 4) 学习课程封面：22 门缺图课程逐门匹配主题图
UPDATE lessons
SET cover_image = CASE
  WHEN title LIKE '3Blue1Brown%' THEN '/images/content-covers/math-01.jpg'
  WHEN title LIKE '浙江大学%' THEN '/images/content-covers/classroom-04.jpg'
  WHEN title LIKE '清华大学%' THEN '/images/content-covers/classroom-01.jpg'
  WHEN title LIKE 'Stanford%' THEN '/images/content-covers/classroom-02.jpg'
  WHEN title LIKE '上海交通大学%' THEN '/images/content-covers/classroom-03.jpg'
  WHEN title LIKE '北京大学%' THEN '/images/content-covers/classroom-05.jpg'
  WHEN title LIKE '李宏毅%' THEN '/images/content-covers/classroom-06.jpg'
  WHEN title LIKE '李沐%' THEN '/images/content-covers/ai-01.jpg'
  WHEN title LIKE '周志华%' THEN '/images/content-covers/books-03.jpg'
  WHEN title LIKE '专家系列 DeepBook%' THEN '/images/content-covers/books-02.jpg'
  WHEN title LIKE 'Andrew Ng 系 MCP%' THEN '/images/content-covers/server-01.jpg'
  WHEN title LIKE 'DeepLearning.AI MCP%' THEN '/images/content-covers/code-07.jpg'
  WHEN title LIKE 'Cursor Vibe Coding%' THEN '/images/content-covers/code-09.jpg'
  WHEN title LIKE 'Cursor 完整%' THEN '/images/content-covers/code-04.jpg'
  WHEN title LIKE 'GitHub Copilot 实战%' THEN '/images/content-covers/code-05.jpg'
  WHEN title LIKE 'GitHub Copilot 课程%' THEN '/images/content-covers/code-03.jpg'
  WHEN title LIKE 'LangChain%' THEN '/images/content-covers/code-08.jpg'
  WHEN title LIKE 'Coursera AI Agents%' THEN '/images/content-covers/classroom-07.jpg'
  WHEN title LIKE 'AI Agent 开发实战%' THEN '/images/content-covers/code-01.jpg'
  WHEN title LIKE 'Andrew Ng 大模型系列%' THEN '/images/content-covers/ai-03.jpg'
  WHEN title LIKE 'Andrew Ng 经典机器学习%' THEN '/images/content-covers/ai-02.jpg'
  WHEN title LIKE 'DeepSeek 教程%' THEN '/images/content-covers/ai-05.jpg'
  ELSE '/images/content-covers/ai-06.jpg'
END
WHERE cover_image IS NULL OR cover_image = '';

-- 5) 知识库封面：按 8 个主题分配（种子数据中同主题两条相同封面，保持一致）
UPDATE knowledge_base
SET cover_image = CASE
  WHEN title LIKE '%AI Agent 与工具调用%' THEN '/images/content-covers/code-07.jpg'
  WHEN title LIKE '%AI 入门%' THEN '/images/content-covers/ai-05.jpg'
  WHEN title LIKE '%AI 安全与内容合规%' THEN '/images/content-covers/server-02.jpg'
  WHEN title LIKE '%Prompt 工程%' THEN '/images/content-covers/writing-02.jpg'
  WHEN title LIKE '%RAG 检索%' THEN '/images/content-covers/books-04.jpg'
  WHEN title LIKE '%多模态模型%' THEN '/images/content-covers/art-02.jpg'
  WHEN title LIKE '%效率工具%' THEN '/images/content-covers/code-05.jpg'
  WHEN title LIKE '%模型微调%' THEN '/images/content-covers/ai-02.jpg'
  ELSE '/images/content-covers/ai-01.jpg'
END
WHERE cover_image IS NULL OR cover_image = '';

-- 6) 直播频道封面：补齐唯一缺图频道
UPDATE live_channels
SET cover_image = '/images/content-covers/live-01.jpg'
WHERE cover_image IS NULL OR cover_image = '';
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
