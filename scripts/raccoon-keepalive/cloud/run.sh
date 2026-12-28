#!/bin/sh
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

# 小浣熊云端保活单次入口：flock 防重入、timeout 防挂死；复用云主机现有真实 Chrome 的 CDP。
set -eu
cd "${RACCOON_KEEPALIVE_HOME:-/home/user/raccoon-keepalive}"
exec 9>/tmp/raccoon-keepalive.lock
flock -n 9 || { echo "$(date -Is) already running"; exit 0; }
if [ -f seed.json ]; then cp -p seed.json seed.json.bak; chmod 600 seed.json.bak; fi
exec timeout 900s /opt/nodejs/22/bin/node "${RACCOON_KEEPALIVE_HOME:-/home/user/raccoon-keepalive}/renew.js" "$@"