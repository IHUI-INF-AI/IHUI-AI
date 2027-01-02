# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""把旧团队任务板存档 data/team_tasks.json 导入 Postgres（AT6-P1-03 切换用，幂等可重跑）。

用法：
  python -m app.scripts.migrate_team_tasks_to_pg             # 读默认存档 → 写 DATABASE_URL
  python -m app.scripts.migrate_team_tasks_to_pg --file <路径>
  python -m app.scripts.migrate_team_tasks_to_pg --dry-run   # 只统计旧档合法行数，不连库

规则：
- 旧档 = {task_id: {id, team_id, title, status, owner, created_at, updated_at}}；
- 逐条 `INSERT ... ON CONFLICT (id) DO NOTHING`：重复跑不会覆盖 PG 里已被认领/改过的行；
- 读不到旧档或文件损坏直接非零退出（不把「读失败」当「没有旧数据」）。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent.parent  # apps/ai-service/
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.services.agent_teams import _TEAM_TASK_FILE  # noqa: E402
from app.services.team_task_store import PgTeamTaskStore  # noqa: E402


def load_legacy_records(file_path: Path) -> list[dict[str, Any]]:
    """读旧 JSON 存档 → 合法记录列表；文件不存在返回 []，内容坏抛 ValueError。"""
    if not file_path.exists():
        return []
    raw = json.loads(file_path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError(f"旧任务板存档不是对象映射: {file_path}")
    records: list[dict[str, Any]] = []
    for value in raw.values():
        if (
            isinstance(value, dict)
            and value.get("id")
            and value.get("team_id")
            and isinstance(value.get("title"), str)
        ):
            records.append(value)
    return records


def migrate(file_path: Path, store: Any) -> dict[str, int]:
    """旧档 → PG（幂等）。返回 total / applied / skipped 三个数。"""
    records = load_legacy_records(file_path)
    applied = store.import_records(records) if records else 0
    return {"total": len(records), "applied": applied, "skipped": len(records) - applied}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="把旧团队任务板存档 data/team_tasks.json 幂等导入 Postgres"
    )
    parser.add_argument("--file", default=str(_TEAM_TASK_FILE), help="旧存档路径")
    parser.add_argument("--dry-run", action="store_true", help="只统计，不写库")
    args = parser.parse_args(argv)
    file_path = Path(args.file)
    try:
        records = load_legacy_records(file_path)
    except (OSError, ValueError) as error:
        print(f"[error] 读取旧任务板存档失败: {error}")
        return 2
    if args.dry_run:
        print(f"[dry-run] 旧档合法任务 {len(records)} 条（未写库）")
        return 0
    store = PgTeamTaskStore()
    if not store.dsn_configured():
        print("[error] 未配置 IHUI_TEAM_TASK_DSN / DATABASE_URL，无法写入（旧档未动）")
        return 1
    applied = store.import_records(records) if records else 0
    print(f"[ok] 旧档 {len(records)} 条，写入 {applied} 条，已存在跳过 {len(records) - applied} 条")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
