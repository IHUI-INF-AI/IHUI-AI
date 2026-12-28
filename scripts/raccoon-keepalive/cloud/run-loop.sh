#!/bin/bash
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

# 小浣熊号池云端滚动保活常驻循环（supervisord 与 /home/user/.profile 都可拉起）
# 每 30 分钟检查一次；到期前 8 天由 renew.js 用现有真实 Chrome 的 CDP 完成授权续期并写回生产。
HOME_DIR="${RACCOON_KEEPALIVE_HOME:-/home/user/raccoon-keepalive}"
export RACCOON_KEEPALIVE_HOME="$HOME_DIR"
cd "$HOME_DIR" || exit 1
mkdir -p "$HOME_DIR/logs"
# 单活守护：重复启动者阻塞等待成为热备，不并发打同一账号
exec 8>"$HOME_DIR/.loop.lock"
if ! flock -n 8; then
  flock 8
fi
while true; do
  "$HOME_DIR/run.sh" >> "$HOME_DIR/logs/loop.log" 2>&1
  size=$(stat -c%s "$HOME_DIR/logs/run.log" 2>/dev/null || echo 0)
  if [ "$size" -gt 5242880 ]; then
    tail -n 500 "$HOME_DIR/logs/run.log" > "$HOME_DIR/logs/run.log.tmp" && mv "$HOME_DIR/logs/run.log.tmp" "$HOME_DIR/logs/run.log"
  fi
  sleep 1800
done