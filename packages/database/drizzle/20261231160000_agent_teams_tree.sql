-- AT6-P2-01 团队树（parent_team_id / depth / path）与广播树
-- 幂等：重复执行不报错；存量团队回填为「自己是根」（depth=0, path=/<id>）。
ALTER TABLE "agent_teams" ADD COLUMN IF NOT EXISTS "parent_team_id" uuid;
ALTER TABLE "agent_teams" ADD COLUMN IF NOT EXISTS "depth" integer NOT NULL DEFAULT 0;
ALTER TABLE "agent_teams" ADD COLUMN IF NOT EXISTS "path" varchar(512) NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'agent_teams_parent_team_id_agent_teams_id_fk'
  ) THEN
    ALTER TABLE "agent_teams"
      ADD CONSTRAINT "agent_teams_parent_team_id_agent_teams_id_fk"
      FOREIGN KEY ("parent_team_id") REFERENCES "agent_teams"("id")
      ON DELETE SET NULL ON UPDATE NO ACTION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_teams_depth_check') THEN
    ALTER TABLE "agent_teams"
      ADD CONSTRAINT "agent_teams_depth_check" CHECK ("depth" >= 0 AND "depth" <= 8);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "agent_teams_parent_idx" ON "agent_teams" ("parent_team_id");
CREATE INDEX IF NOT EXISTS "agent_teams_path_idx" ON "agent_teams" ("path");

-- 存量回填：每个团队都是自己的根（只补空值，幂等）
UPDATE "agent_teams" SET "path" = '/' || "id"::text WHERE "path" = '';
-- 回填后去掉临时默认值：新团队必须显式写 path（服务层按父路径生成），不允许再落空串
ALTER TABLE "agent_teams" ALTER COLUMN "path" DROP DEFAULT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_teams_path_check') THEN
    ALTER TABLE "agent_teams" ADD CONSTRAINT "agent_teams_path_check" CHECK ("path" <> '');
  END IF;
END $$;
