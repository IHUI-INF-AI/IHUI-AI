-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-28 远程电源状态与审计（RP-60）
-- 新增独立表，不改旧 IoT remote_devices / remote_device_tasks 字段；
-- 与远程控制内存房间表按 user_id + device_id 逻辑关联。
-- 本迁移可重复执行。

CREATE TABLE IF NOT EXISTS remote_host_power (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  device_id varchar(128) NOT NULL,
  power_caps_json jsonb,
  power_state varchar(32) NOT NULL DEFAULT 'offline',
  last_seen_at timestamptz,
  last_wake_request_id varchar(64),
  last_power_action varchar(32),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS remote_host_power_user_device_uidx
  ON remote_host_power (user_id, device_id);
CREATE INDEX IF NOT EXISTS remote_host_power_device_idx
  ON remote_host_power (device_id);
CREATE INDEX IF NOT EXISTS remote_host_power_state_idx
  ON remote_host_power (power_state);

CREATE TABLE IF NOT EXISTS remote_power_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id varchar(64) NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  device_id varchar(128) NOT NULL,
  action varchar(32) NOT NULL,
  status varchar(32) NOT NULL,
  error_code varchar(64),
  delay_sec integer,
  relay_device_id varchar(128),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS remote_power_audit_device_time_idx
  ON remote_power_audit (device_id, created_at);
CREATE INDEX IF NOT EXISTS remote_power_audit_user_time_idx
  ON remote_power_audit (user_id, created_at);
CREATE INDEX IF NOT EXISTS remote_power_audit_status_idx
  ON remote_power_audit (status);

COMMENT ON TABLE remote_host_power IS
  '远程控制主机电源能力快照与最近状态；仅按 user_id+device_id 逻辑关联，不重复造设备台账';
COMMENT ON TABLE remote_power_audit IS
  '远程电源操作审计：动作、状态、白名单错误码、中继设备、时间；不存 token/密码/完整 IP';