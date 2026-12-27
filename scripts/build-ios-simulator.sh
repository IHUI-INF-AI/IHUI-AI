#!/usr/bin/env bash
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# build-ios-simulator.sh — iOS 模拟器 .app 构建唯一出口(2026-12-27 立)
#
# 为什么要有这一层:
#   - 李总没有任何苹果设备、也不走 Apple 开发者账号/付费签名。iOS 只能编成**模拟器版**
#     (iphonesimulator, 免签名)在 macOS 的 iOS 模拟器里跑起来看真实界面(Reims-Go 虚拟机)。
#   - CI 的 mobile-ios-ipa-build.yml 只出真机 IPA(iphoneos),这个口子(模拟器)原先只能手敲,
#     手敲踩过 6 个坑(见 docs/engineering/ios-simulator-build-2026-12-27.md),不沉淀必然复发。
#
# 本脚本只做「编排」,所有取值都来自仓库既有单一真源,不另造第二份:
#   1. 构建环境   = apps/mobile-rn/eas.json 的 build.ios-simulator.env(漏带 env 打出的 JS 包
#                   会指向本机回环,启动即被 [ihui-rn] 拒绝退出)
#   2. 版本号/构建号 = 仓库根 app-version.json + scripts/app-version-code.mjs 的 versionToCode
#                   (1.40.8 → 104008000);Info.plist 必须回填,prebuild 只在生成工程那一刻写死一次
#   3. 构建参数   = ARCHS=x86_64 ONLY_ACTIVE_ARCH=NO(libWeChatSDK.a 只有真机 arm64 切片,
#                   模拟器 arm64 链接必挂;x86_64 模拟器切片可链)、-jobs 3(不加时虚拟机 ~25 分钟 kernel panic)
#
# 用法(在任意目录执行皆可,脚本自推仓库根):
#   bash scripts/build-ios-simulator.sh
#
# 可选环境变量(默认值即 2026-12-27 实测通过的那一组):
#   IHUI_IOS_SIM_SCHEME        scheme 名,默认 AI
#   IHUI_IOS_SIM_DESTINATION   xcodebuild -destination,默认 'platform=iOS Simulator,name=iPhone 17'
#   IHUI_IOS_SIM_ARCH          默认 x86_64
#   IHUI_IOS_SIM_JOBS          默认 3
#   IHUI_IOS_SIM_DERIVED       默认 apps/mobile-rn/ios/build-sim
#   IHUI_IOS_SIM_SKIP_DEPS=1   跳过 workspace 依赖闭包重编(确认共享包 dist 还新时才可跳)
#
# 退出码:0 成功且自检通过 / 1 构建或自检失败 / 2 缺输入(非 macOS、缺 node/pnpm)
#
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MOBILE="$ROOT/apps/mobile-rn"
IOS_DIR="$MOBILE/ios"
SCHEME="${IHUI_IOS_SIM_SCHEME:-AI}"
DEST="${IHUI_IOS_SIM_DESTINATION:-platform=iOS Simulator,name=iPhone 17}"
ARCH="${IHUI_IOS_SIM_ARCH:-x86_64}"
JOBS="${IHUI_IOS_SIM_JOBS:-3}"
DERIVED="${IHUI_IOS_SIM_DERIVED:-$IOS_DIR/build-sim}"

if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "[ios-sim] 需要 macOS + Xcode(xcodebuild 不在 PATH),当前系统不可用" >&2
  exit 2
fi
for bin in node pnpm; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "[ios-sim] 缺 $bin(在 PATH 里找不到)" >&2
    exit 2
  fi
done

# ── 1) 构建环境:唯一来源 eas.json build.ios-simulator.env ────────────────────────────
while IFS=$'\t' read -r k v; do
  [ -n "${k:-}" ] && export "$k=$v"
done < <(node -e '
const cfg = require(process.argv[1]).build["ios-simulator"].env || {};
for (const [k, v] of Object.entries(cfg)) console.log(k + "\t" + v);
' "$MOBILE/eas.json")

# ── 2) 版本号 + 构建号:app-version.json 经唯一换算式 ────────────────────────────────
read -r APP_VERSION APP_BUILD < <(node --input-type=module -e '
import { pathToFileURL } from "node:url";
const m = await import(pathToFileURL(process.argv[1]).href);
const v = m.readAppVersion(process.argv[2]);
console.log(v, m.versionToCode(v));
' "$ROOT/scripts/app-version-code.mjs" "$ROOT")
echo "[ios-sim] 版本 $APP_VERSION → 构建号 $APP_BUILD"

# ── 3) workspace 依赖闭包(packages/* 的 exports 指向 dist,先构建再打 JS 包) ─────────
if [ "${IHUI_IOS_SIM_SKIP_DEPS:-0}" != "1" ]; then
  echo "[ios-sim] 构建 @ihui/mobile-rn 的 workspace 依赖闭包"
  (cd "$ROOT" && pnpm --filter "@ihui/mobile-rn^..." run build)
fi

# ── 4) 原生工程(不存在才生成;源码更新不需要重跑 prebuild) ──────────────────────────
if [ ! -d "$IOS_DIR" ] || [ ! -f "$IOS_DIR/Podfile" ]; then
  echo "[ios-sim] 第一次:expo prebuild 生成 ios 工程"
  (cd "$MOBILE" && npx expo prebuild --platform ios --no-install)
  # RN 0.80+ 移除 RCT-Folly pod,react-native-wechat-lib@3.0.7 仍依赖它 → pod install 会报
  # "Unable to find a specification for RCT-Folly"。只删 podspec 里那行过时依赖。
  PODSPEC="$MOBILE/node_modules/react-native-wechat-lib/react-native-wechat-lib.podspec"
  if [ -f "$PODSPEC" ] && grep -q 'RCT-Folly' "$PODSPEC"; then
    sed -i '' '/RCT-Folly/d' "$PODSPEC"
  fi
  (cd "$IOS_DIR" && pod install)
fi

# ── 5) Info.plist 版本回填(prebuild 把 app.json 的版本写死在 plist 里,发新版后重编不会自更新) ──
PLIST="$(ls "$IOS_DIR"/*/Info.plist 2>/dev/null | head -1 || true)"
if [ -n "$PLIST" ] && /usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$PLIST" >/dev/null 2>&1; then
  /usr/libexec/PlistBuddy \
    -c "Set :CFBundleShortVersionString $APP_VERSION" \
    -c "Set :CFBundleVersion $APP_BUILD" \
    "$PLIST"
  echo "[ios-sim] 已回填 $(basename "$(dirname "$PLIST")")/Info.plist → $APP_VERSION ($APP_BUILD)"
fi

# ── 6) xcodebuild(iphonesimulator, 免签名, x86_64) ───────────────────────────────
WORKSPACE="$(cd "$IOS_DIR" && ls -d ./*.xcworkspace | head -1)"
echo "[ios-sim] xcodebuild $WORKSPACE -scheme $SCHEME -arch $ARCH -jobs $JOBS"
cd "$IOS_DIR"
xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -sdk iphonesimulator \
  -destination "$DEST" \
  -derivedDataPath "$DERIVED" \
  -jobs "$JOBS" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  ARCHS="$ARCH" \
  ONLY_ACTIVE_ARCH=NO \
  build

# ── 7) 构建后自检(不通过直接判失败,不许带病交付) ──────────────────────────────────
APP="$(ls -d "$DERIVED"/Build/Products/Release-iphonesimulator/*.app | head -1)"
if [ -z "$APP" ] || [ ! -d "$APP" ]; then
  echo "[ios-sim] 构建产物 .app 没找到($DERIVED/Build/Products/Release-iphonesimulator/)" >&2
  exit 1
fi

GOT_VER="$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$APP/Info.plist")"
GOT_BUILD="$(/usr/libexec/PlistBuddy -c "Print :CFBundleVersion" "$APP/Info.plist")"
if [ "$GOT_VER" != "$APP_VERSION" ] || [ "$GOT_BUILD" != "$APP_BUILD" ]; then
  echo "[ios-sim] 版本自检失败:产物是 $GOT_VER ($GOT_BUILD),应为 $APP_VERSION ($APP_BUILD)" >&2
  exit 1
fi

# JS 包里的 API 域必须是 eas.json 配的正式域,不能残留本机回环地址
API_HOST="${EXPO_PUBLIC_API_BASE_URL#*://}"
API_HITS="$(strings "$APP/main.jsbundle" | grep -c -F "$API_HOST" || true)"
LOOP_HITS="$(strings "$APP/main.jsbundle" | grep -c -F "localhost:8802" || true)"
if [ "$API_HITS" -lt 1 ] || [ "$LOOP_HITS" -ne 0 ]; then
  echo "[ios-sim] JS 包域名自检失败:正式域 $API_HOST 命中 $API_HITS(应≥1),本机回环命中 $LOOP_HITS(应=0)" >&2
  exit 1
fi

echo "[ios-sim] 构建成功: $APP"
echo "[ios-sim] 自检通过: 版本 $GOT_VER ($GOT_BUILD), JS 包命中 $API_HOST ×$API_HITS, 回环 ×$LOOP_HITS"
echo "[ios-sim] 装机看效果(先确认模拟器已 boot):"
echo "  xcrun simctl uninstall booted ai.ihui.mobile || true"
echo "  xcrun simctl install booted \"$APP\""
echo "  xcrun simctl launch booted ai.ihui.mobile"
echo "  xcrun simctl io booted screenshot \"\$HOME/ihui-sim.png\"   # 先写 \$HOME 再 cp,直接写共享目录会 Cocoa 513"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
