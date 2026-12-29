#!/usr/bin/env bash
# IHUI AI 情报官 Skill 安装脚本（匿名只读，无付费、无遥测）
set -euo pipefail

BASE="${IHUI_NEWS_BASE:-https://www.aizhs.top}"
TARGET="${IHUI_NEWS_TARGET:-all}"

while [ $# -gt 0 ]; do
  case "$1" in
    --target)
      TARGET="${2:-all}"
      shift 2
      ;;
    --base)
      BASE="${2:-https://www.aizhs.top}"
      shift 2
      ;;
    -h|--help)
      echo "Usage: install.sh [--target all|agents|claude] [--base https://www.aizhs.top]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

case "$TARGET" in
  all|agents|claude) ;;
  *)
    echo "Unknown --target: $TARGET (expected all, agents or claude)" >&2
    exit 2
    ;;
esac

BASE="${BASE%/}"
COMMON_DIR="$HOME/.agents/skills/ihui-ai-news"
CLAUDE_DIR="$HOME/.claude/skills/ihui-ai-news"
TMP_FILE="$(mktemp)"
trap 'rm -f "$TMP_FILE"' EXIT

curl -fsSL "$BASE/api/news/agent/skill" -o "$TMP_FILE"
if [ "$(head -n 1 "$TMP_FILE")" != "---" ]; then
  echo "Downloaded SKILL.md is invalid." >&2
  exit 1
fi

install_skill() {
  local dir="$1"
  mkdir -p "$dir"
  cp "$TMP_FILE" "$dir/SKILL.md"
  echo "installed: $dir/SKILL.md"
}

if [ "$TARGET" = "all" ] || [ "$TARGET" = "agents" ]; then
  install_skill "$COMMON_DIR"
fi

if [ "$TARGET" = "claude" ]; then
  install_skill "$CLAUDE_DIR"
elif [ "$TARGET" = "all" ]; then
  mkdir -p "$(dirname "$CLAUDE_DIR")"
  [ -L "$CLAUDE_DIR" ] && rm -f "$CLAUDE_DIR"
  if ln -sfn "$COMMON_DIR" "$CLAUDE_DIR" 2>/dev/null; then
    echo "linked: $CLAUDE_DIR -> $COMMON_DIR"
  else
    install_skill "$CLAUDE_DIR"
  fi
fi

echo "Done. Open a new agent session and ask: What happened in AI this week?"