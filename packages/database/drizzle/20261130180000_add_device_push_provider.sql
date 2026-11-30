-- 2026-11-30: 推送厂商通道路由。
-- HMS token 与 FCM token 都是长随机串，不能按 token 形态区分；注册时由客户端
-- 明确写入 huawei/fcm/expo，发送时按此字段路由。旧数据为 NULL，继续走原有分流。
ALTER TABLE "device_tokens" ADD COLUMN IF NOT EXISTS "push_provider" varchar(20);
