#!/usr/bin/env bash
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI Codex 一键接入脚本（macOS / Linux，面向非技术用户 · 全自动）
# 用法：bash <(curl -fsSL https://www.aizhs.top/downloads/ihui-codex-setup.sh)

set -u

echo "===================================================="
echo "  智汇AI · Codex 一键接入（macOS / Linux · 全自动）"
echo "===================================================="
echo

printf '%s\n' "第 1 步：请粘贴你的「完整接入凭证」"
printf '%s\n' "（在我们平台的「开发者 → API 密钥」页面，创建/重置密钥后点复制；"
printf '%s\n' "  格式形如 ihui_xxxxxxxx.sk_yyyyyyyy，整段一次粘贴）"
printf '> '
IFS= read -r CREDENTIAL
CREDENTIAL="$(printf '%s' "$CREDENTIAL" | tr -d '[:space:]')"

if ! printf '%s' "$CREDENTIAL" | grep -Eq '^ihui_[0-9a-f]+\.sk_[0-9a-f]+$'; then
  echo "✘ 凭证格式不正确（应为 ihui_xxx.sk_yyy）。请回到平台页面重新复制整段。"
  exit 1
fi
echo "✔ 凭证格式正确"
echo

printf '%s\n' "第 2 步：检查 Node.js 环境（Codex 的运行环境）"
if ! command -v node >/dev/null 2>&1; then
  echo "未检测到 Node.js，正在尝试自动安装（约 1-3 分钟）…"
  OS="$(uname -s)"
  if [ "$OS" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    echo "  → 使用 Homebrew 安装 Node.js…"
    brew install node || true
  fi
  if ! command -v node >/dev/null 2>&1; then
    echo "✘ 自动安装未成功。请先安装 Node.js 18+："
    echo "   macOS：先装 Homebrew（https://brew.sh/zh-cn/），再运行 brew install node"
    echo "   Linux：用系统包管理器安装 nodejs（如 sudo apt install -y nodejs npm）"
    echo "   通用下载页：https://nodejs.org/zh-cn/download"
    echo "   安装完成后重新运行本脚本。"
    exit 1
  fi
  echo "✔ Node.js 安装完成"
fi
echo "✔ Node $(node -v) / npm $(npm -v 2>/dev/null || echo '?')"
echo

printf '%s\n' "第 3 步：安装 Codex 命令行工具（首次约 1-2 分钟）"
if command -v codex >/dev/null 2>&1; then
  echo "✔ 已安装：$(codex --version 2>/dev/null || echo codex)"
else
  npm install -g @openai/codex || {
    echo "✘ 安装失败。若提示权限不足，可尝试：sudo npm install -g @openai/codex"
    exit 1
  }
  echo "✔ 安装完成"
fi
echo

printf '%s\n' "第 4 步：写入配置"
mkdir -p "$HOME/.codex"
cat > "$HOME/.codex/config.toml" <<'EOF'
# 智汇AI 网关 · Codex 配置（由一键脚本生成）
model = "deepseek-v4.1-flash-1017"
model_provider = "ihui"

[model_providers.ihui]
name = "IHUI Gateway"
base_url = "https://www.aizhs.top/v1"
env_key = "IHUI_API_KEY"
wire_api = "responses"
EOF
echo "✔ 已写入 $HOME/.codex/config.toml"
echo

printf '%s\n' "第 5 步：保存凭证（写入 shell 配置文件，仅本机）"
PROFILE_FILE=""
case "${SHELL:-}" in
  *zsh) PROFILE_FILE="$HOME/.zshrc" ;;
  *bash) PROFILE_FILE="$HOME/.bash_profile" ;;
  *) PROFILE_FILE="$HOME/.profile" ;;
esac
if ! grep -q 'IHUI_API_KEY' "$PROFILE_FILE" 2>/dev/null; then
  printf '\nexport IHUI_API_KEY=%s\n' "$CREDENTIAL" >> "$PROFILE_FILE"
fi
export IHUI_API_KEY="$CREDENTIAL"
echo "✔ 已写入 $PROFILE_FILE（新开终端生效）"
echo

printf '%s\n' "第 6 步：做一次真实调用验证（约 10-30 秒）"
echo
if printf '\n' | codex exec --skip-git-repo-check --config project_doc_max_bytes=0 "只回复四个字:接入成功" >/dev/null 2>&1; then
  echo "===================================================="
  echo "  ✔ 接入成功！你的 Codex 已经连上智汇AI 模型。"
  echo "===================================================="
  echo
  echo "以后怎么用："
  echo "  1) 打开终端，直接输入：codex"
  echo "  2) 第一次使用若提示登录，选 \"Use API key\" 并粘贴你的凭证（或直接回车）"
  echo
  echo "常用命令："
  echo "  codex                 # 进入交互式对话"
  echo "  codex exec \"你的问题\"  # 一次性提问"
else
  echo "✘ 接入验证失败。请检查网络后重试；若仍失败，把本窗口截图发给客服。"
  exit 1
fi
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
