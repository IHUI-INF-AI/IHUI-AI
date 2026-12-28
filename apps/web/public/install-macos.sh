#!/bin/bash
# IHUI AI（智汇AI）macOS 一行命令安装脚本
# 用法：curl -fsSL https://www.aizhs.top/install-macos.sh | bash
# 流程：读取官网 desktop-feed.json → 下载通用版 → 校验 SHA256 → 安装到「应用程序」→ 启动

set -euo pipefail

FEED_URL="https://www.aizhs.top/desktop-feed.json"
APP_NAME="智汇AI"

info() { printf '  %s\n' "$*"; }
fail() { printf '\n安装失败：%s\n' "$*" >&2; exit 1; }

printf '\n智汇AI macOS 安装程序\n\n'

[ "$(/usr/bin/uname -s)" = "Darwin" ] || fail "此脚本仅支持 macOS，请在 Mac 上运行。"

MACOS_VERSION="$(/usr/bin/sw_vers -productVersion 2>/dev/null || echo 0)"
MACOS_MAJOR="${MACOS_VERSION%%.*}"
if [ "${MACOS_MAJOR:-0}" -lt 11 ] 2>/dev/null; then
  fail "需要 macOS 11 或更高版本，当前为 ${MACOS_VERSION}。"
fi

if [ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = "1" ]; then
  PLATFORM_KEY="darwin-aarch64"
  CHIP_LABEL="Apple 芯片"
else
  PLATFORM_KEY="darwin-x86_64"
  CHIP_LABEL="Intel 芯片"
fi

info "系统：macOS ${MACOS_VERSION}（${CHIP_LABEL}）"
info "正在读取官网下载信息…"

TMP_DIR="$(/usr/bin/mktemp -d "${TMPDIR:-/tmp}/ihui-install.XXXXXX")" || fail "无法创建临时目录。"
cleanup() { /bin/rm -rf "$TMP_DIR" >/dev/null 2>&1 || true; }
trap cleanup EXIT

FEED_JSON="$(/usr/bin/curl --fail --silent --show-error --location --connect-timeout 15 --max-time 40 --retry 3 --retry-delay 2 "$FEED_URL")" \
  || fail "无法连接官网下载服务，请检查网络后重试。"

FEED_META="$(/usr/bin/osascript -l JavaScript -e '
function run(argv) {
  try {
    var feed = JSON.parse(argv[0]);
    var platform = (feed.platforms || {})[argv[1]];
    if (!platform || !platform.url) return "ERR|当前系统没有可用的安装包";
    return [platform.url, platform.sha256 || "", feed.version || "", platform.size || 0].join("|");
  } catch (e) {
    return "ERR|" + e;
  }
}
' "$FEED_JSON" "$PLATFORM_KEY")" || fail "解析官网下载信息失败。"

case "$FEED_META" in
  ERR\|*) fail "${FEED_META#ERR|}" ;;
esac

IFS='|' read -r DOWNLOAD_URL EXPECTED_SHA VERSION EXPECTED_SIZE <<< "$FEED_META"
[ -n "$DOWNLOAD_URL" ] || fail "官网没有返回当前芯片对应的安装包地址。"
[ -n "$EXPECTED_SHA" ] || fail "官网下载信息缺少 SHA256 校验值，为了安全已停止安装。"

info "准备下载智汇AI ${VERSION:-最新版}…"

DOWNLOAD_ARGS=(--fail --location --show-error --connect-timeout 20 --retry 3 --retry-delay 2)
if [ -t 2 ]; then
  DOWNLOAD_ARGS+=(--progress-bar)
else
  DOWNLOAD_ARGS+=(--silent)
fi

/usr/bin/curl "${DOWNLOAD_ARGS[@]}" -o "$TMP_DIR/ihui.app.tar.gz" "$DOWNLOAD_URL" \
  || fail "安装包下载失败，请检查网络后重试。"

if [ "${EXPECTED_SIZE:-0}" -gt 0 ] 2>/dev/null; then
  ACTUAL_SIZE="$(/usr/bin/stat -f%z "$TMP_DIR/ihui.app.tar.gz" 2>/dev/null || echo 0)"
  [ "$ACTUAL_SIZE" = "$EXPECTED_SIZE" ] || fail "安装包大小不一致（期望 ${EXPECTED_SIZE} 字节，实际 ${ACTUAL_SIZE} 字节），请重试。"
fi

ACTUAL_SHA="$(/usr/bin/shasum -a 256 "$TMP_DIR/ihui.app.tar.gz" | /usr/bin/awk '{print $1}')"
if [ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]; then
  fail "安装包 SHA256 校验失败，文件可能不完整，请重试。"
fi
info "安装包校验通过（SHA256 一致）"

/bin/mkdir -p "$TMP_DIR/extract" || fail "无法解压安装包。"
/usr/bin/tar -xzf "$TMP_DIR/ihui.app.tar.gz" -C "$TMP_DIR/extract" \
  || fail "解压安装包失败。"

APP_SOURCE="$TMP_DIR/extract/${APP_NAME}.app"
if [ ! -d "$APP_SOURCE" ]; then
  APP_SOURCE="$(/usr/bin/find "$TMP_DIR/extract" -maxdepth 3 -type d -name '*.app' 2>/dev/null | /usr/bin/head -n 1)"
fi
[ -n "$APP_SOURCE" ] && [ -d "$APP_SOURCE" ] || fail "安装包里没有找到智汇AI应用。"
EXECUTABLE_NAME="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP_SOURCE/Contents/Info.plist" 2>/dev/null || true)"
[ -n "$EXECUTABLE_NAME" ] && [ -x "$APP_SOURCE/Contents/MacOS/$EXECUTABLE_NAME" ] \
  || fail "安装包里的应用可执行文件缺失。"

if [ -w "/Applications" ]; then
  DEST_DIR="/Applications"
else
  DEST_DIR="$HOME/Applications"
  /bin/mkdir -p "$DEST_DIR" || fail "无法创建用户应用程序目录。"
fi
DEST_APP="$DEST_DIR/${APP_NAME}.app"

info "正在关闭正在运行的智汇AI…"
/usr/bin/osascript -e 'tell application "智汇AI" to quit' >/dev/null 2>&1 || true
/usr/bin/pkill -x "智汇AI" >/dev/null 2>&1 || true
/bin/sleep 1

if [ -e "$DEST_APP" ]; then
  info "正在替换旧版本…"
  if ! /bin/rm -rf "$DEST_APP" 2>/dev/null; then
    info "旧版本需要管理员授权后才能替换，请在弹出的窗口里确认。"
    /usr/bin/osascript -e "do shell script \"/bin/rm -rf '${DEST_APP}'\" with administrator privileges" >/dev/null 2>&1 \
      || fail "没有获得管理员授权，无法替换旧版本。"
  fi
fi

/usr/bin/ditto "$APP_SOURCE" "$DEST_APP" || fail "写入应用程序目录失败。"
[ -d "$DEST_APP/Contents/MacOS" ] || fail "应用安装不完整，请重试。"

/usr/bin/xattr -dr com.apple.quarantine "$DEST_APP" >/dev/null 2>&1 || true

INSTALLED_VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$DEST_APP/Contents/Info.plist" 2>/dev/null || echo "${VERSION:-}")"
printf '\n安装完成：%s（版本 %s）\n' "$DEST_APP" "${INSTALLED_VERSION:-未知}"
info "正在启动智汇AI…"
/usr/bin/open "$DEST_APP" || fail "应用已安装，但自动启动失败，请到「应用程序」里手动打开。"
printf '\n智汇AI 已启动，可以开始使用了。\n\n'