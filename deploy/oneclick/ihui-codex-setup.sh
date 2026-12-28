#!/usr/bin/env bash
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# ============================================================
#  IHUI AI · 一键接入 Codex（macOS / Linux）
#  用法：bash <(curl -fsSL https://www.aizhs.top/downloads/ihui-codex-setup.sh)
#       或：IHUI_KEY=ihui_xxx.sk_xxx bash ihui-codex-setup.sh
#  作者：IHUI AI（智汇AI）· https://aizhs.top
# ============================================================
set -u

SETUP_VERSION="1.1.0"
KEY="${IHUI_KEY:-}"
BASE="${IHUI_BASE:-https://www.aizhs.top/v1}"
MODEL="${IHUI_MODEL:-deepseek-v4.1-flash-1017}"
BASE="${BASE%/}"

c_ok()   { printf '  \033[32m[OK]\033[0m %s\n' "$1"; }
c_warn() { printf '  \033[33m[!]\033[0m %s\n' "$1"; }
c_err()  { printf '  \033[31m[失败]\033[0m %s\n' "$1"; }
step()   { printf '\n\033[36m> %s\033[0m\n' "$1"; }
fail()   { c_err "$1"; echo "  请把本窗口截图发给客服，我们会人工帮你装好。"; exit 1; }

echo "================================================"
echo "   IHUI AI · 一键接入 Codex（约 1-2 分钟）"
echo "================================================"
echo "全程自动：装运行环境 -> 装 Codex -> 写入密钥 -> 联网自检"
echo "脚本版本 v$SETUP_VERSION"

# 静默自升级：远端有更新版本时自动换新脚本重跑一次
if [ "${IHUI_SETUP_UPDATED:-0}" != "1" ]; then
  REMOTE_VER=$(curl -fsSL --max-time 10 https://www.aizhs.top/downloads/ihui-codex-setup.version 2>/dev/null | tr -d '[:space:]' || true)
  if [ -n "$REMOTE_VER" ] && [ "$REMOTE_VER" != "$SETUP_VERSION" ]; then
    NEWER=$(printf '%s\n%s\n' "$SETUP_VERSION" "$REMOTE_VER" | sort -V | tail -n 1)
    if [ "$NEWER" = "$REMOTE_VER" ]; then
      c_warn "发现新版本 v$REMOTE_VER，正在静默升级脚本..."
      TMP_SH=$(mktemp /tmp/ihui-codex-setup.XXXXXX.sh)
      if curl -fsSL --max-time 30 https://www.aizhs.top/downloads/ihui-codex-setup.sh -o "$TMP_SH"; then
        IHUI_SETUP_UPDATED=1 IHUI_KEY="$KEY" IHUI_BASE="$BASE" IHUI_MODEL="$MODEL" bash "$TMP_SH"
        RC=$?
        rm -f "$TMP_SH"
        exit $RC
      fi
      rm -f "$TMP_SH"
    fi
  fi
fi

if [ -z "$KEY" ]; then
  printf '\n请粘贴你的 API Key（在网站「开发者接入」页复制，形如 ihui_xxx.sk_xxx）：\n'
  printf '  '
  read -r KEY
fi
[ -n "$KEY" ] || fail "没有拿到 API Key"
case "$KEY" in
  ihui_*.sk_*) : ;;
  *) c_warn "Key 格式看起来不太对（正常应为 ihui_...sk_... 两段），仍会继续尝试。" ;;
esac

step "第 1 步 / 共 4 步：检查网络与密钥"
if command -v curl >/dev/null 2>&1; then
  HTTP=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $KEY" "$BASE/models" || true)
  case "$HTTP" in
    200) c_ok "平台连通正常" ;;
    401|403) fail "密钥无效或已停用，请到网站重新复制完整 Key（要带 .sk_ 后半段）" ;;
    000) fail "连不上平台（检查网络/代理）" ;;
    *) c_warn "平台返回 HTTP $HTTP，继续尝试安装" ;;
  esac
else
  fail "系统缺少 curl，请先安装 curl 后重试"
fi

step "第 2 步 / 共 4 步：准备运行环境（Node.js）"
if command -v node >/dev/null 2>&1; then
  NV=$(node -v 2>/dev/null || echo v0)
  MAJ=$(echo "$NV" | sed 's/^v//' | cut -d. -f1)
  if [ "${MAJ:-0}" -ge 18 ] 2>/dev/null; then
    c_ok "已检测到 Node.js $NV"
  else
    c_warn "Node.js 版本过低（$NV），请先升级到 18 以上"
    echo "    macOS：brew install node     Linux：curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs"
    fail "Node.js 版本不满足要求"
  fi
else
  c_warn "未检测到 Node.js，请先安装："
  echo "    macOS：brew install node"
  echo "    Ubuntu/Debian：sudo apt install -y nodejs npm"
  fail "缺少 Node.js"
fi

step "第 3 步 / 共 4 步：安装 Codex CLI"
REG="https://registry.npmmirror.com"
CUR_VER=$(codex --version 2>/dev/null | grep -Eo '[0-9]+\.[0-9]+\.[0-9]+' | head -n 1 || true)
LATEST_VER=$(npm view @openai/codex version --registry="$REG" --silent 2>/dev/null | grep -Eo '[0-9]+\.[0-9]+\.[0-9]+' | tail -n 1 || true)
if [ -n "$CUR_VER" ] && [ -n "$LATEST_VER" ] && [ "$(printf '%s\n%s\n' "$CUR_VER" "$LATEST_VER" | sort -V | tail -n 1)" = "$CUR_VER" ]; then
  c_ok "已是最新 v$CUR_VER，跳过下载与安装"
elif npm install -g @openai/codex --registry="$REG" --no-fund --no-audit; then
  [ -n "$CUR_VER" ] && c_ok "已静默升级（v$CUR_VER -> v$LATEST_VER）"
  c_ok "Codex 已安装（全局）"
else
  c_warn "全局安装失败，改装到用户目录 ~/.ihui/npm"
  npm install -g @openai/codex --prefix "$HOME/.ihui/npm" --registry="$REG" --no-fund --no-audit || fail "Codex 安装失败"
  export PATH="$HOME/.ihui/npm/bin:$PATH"
  for RC in "$HOME/.zshrc" "$HOME/.bashrc"; do
    [ -f "$RC" ] || continue
    grep -q '.ihui/npm/bin' "$RC" 2>/dev/null || echo 'export PATH="$HOME/.ihui/npm/bin:$PATH"' >> "$RC"
  done
  c_ok "Codex 已安装（用户目录）"
fi

step "第 4 步 / 共 4 步：写入配置并自检"
mkdir -p "$HOME/.codex"
CFG="$HOME/.codex/config.toml"
if [ -f "$CFG" ]; then
  BAK="$CFG.bak-$(date +%Y%m%d%H%M%S)"
  cp "$CFG" "$BAK"
  echo "  已备份原配置到 $BAK"
fi
cat > "$CFG" <<EOF
# IHUI AI - 自动写入于 $(date '+%Y-%m-%d %H:%M:%S')
model = "$MODEL"
model_provider = "ihui"
preferred_auth_method = "apikey"

[model_providers.ihui]
name = "IHUI AI"
base_url = "$BASE"
env_key = "IHUI_API_KEY"
wire_api = "responses"
EOF
c_ok "配置已写入 ~/.codex/config.toml"

for RC in "$HOME/.zshrc" "$HOME/.bashrc" "$HOME/.profile"; do
  [ -f "$RC" ] || continue
  if grep -q 'IHUI_API_KEY' "$RC" 2>/dev/null; then
    TMP=$(mktemp)
    grep -v 'IHUI_API_KEY' "$RC" > "$TMP" || true
    mv "$TMP" "$RC"
  fi
  printf '\nexport IHUI_API_KEY="%s"\n' "$KEY" >> "$RC"
done
export IHUI_API_KEY="$KEY"

HTTP2=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $KEY" "$BASE/models" || true)
[ "$HTTP2" = "200" ] || fail "自检失败（HTTP $HTTP2）"
c_ok "自检通过：密钥有效"

HTTP3=$(curl -s -o /dev/null -w '%{http_code}' -X POST \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d "{\"model\":\"$MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}],\"max_tokens\":1}" \
  "$BASE/chat/completions" || true)
case "$HTTP3" in
  200) c_ok "真实对话测试通过，账户可用" ;;
  402) c_warn "密钥有效，但账户余额为 0 —— 到网站「充值」后即可对话（不影响安装）" ;;
  *)   c_warn "真实对话测试返回 HTTP $HTTP3，可先完成安装再排查" ;;
esac

echo ""
echo "================================================"
echo "   全部完成！以后这样用："
echo "   1) 关掉本窗口，重新打开一个终端"
echo "   2) 输入  codex  回车"
echo "   3) 首次进入若问是否信任该目录，输入 y 回车"
echo "================================================"
echo "  默认模型：$MODEL"
echo "  换模型：编辑 ~/.codex/config.toml 第一行 model = \"模型名\""
echo "  遇到问题：截图本窗口发客服，或查看 https://www.aizhs.top/docs/manual/developer-access"
echo ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
