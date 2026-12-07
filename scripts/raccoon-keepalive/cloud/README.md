<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 小浣熊号池云端保活

这是 IHUI 生产号池 `raccoon` 账号的无人值守续期器，部署在云主机 `vm` 的 `/home/user/raccoon-keepalive/`。

## 组成

- `renew.js`：Playwright + Chromium 打开小浣熊桌面授权页，用旧 `xhx_token` 换新 30 天票，再写回生产 API。
- `run.sh`：生产入口；`flock` 防重入、`timeout 900s` 防挂死、日志与状态落盘。
- `supervisord.conf`：常驻 `raccoon-loop`，每 6 小时兜底执行一次。
- `ensure-supervisor.sh`：cron 每 5 分钟检查守护进程，掉了就拉起。
- `boot.sh`：云主机重启后延迟拉起守护进程。

## 部署（云主机）

```bash
mkdir -p /home/user/raccoon-keepalive/logs
cd /home/user/raccoon-keepalive
# 放入 renew.js / run.sh / supervisord.conf / ensure-supervisor.sh / boot.sh
chmod 700 run.sh ensure-supervisor.sh boot.sh
chmod 600 supervisord.conf

# 配置（不提交真实值）
cat > .env <<'EOF'
API_BASE=https://api.aizhs.top
KEEPALIVE_SECRET=<RACCOON_KEEPALIVE_SECRET>
HEADLESS=1
CHROMIUM_PATH=/usr/local/bin/chromium
EOF
chmod 600 .env

# 首次从加密种子导入状态；之后 state.enc.json 为唯一事实源
# state.key / seed.enc.json 只放在云主机，权限 600

crontab -e
# 15 */6 * * * /home/user/raccoon-keepalive/run.sh >> /home/user/raccoon-keepalive/logs/cron.log 2>&1
# */5 * * * * /home/user/raccoon-keepalive/ensure-supervisor.sh >> /home/user/raccoon-keepalive/logs/watchdog.log 2>&1
# @reboot /home/user/raccoon-keepalive/boot.sh >> /home/user/raccoon-keepalive/logs/boot.log 2>&1

/usr/local/bin/supervisord -c /home/user/raccoon-keepalive/supervisord.conf
/usr/local/bin/supervisorctl -c /home/user/raccoon-keepalive/supervisord.conf status
```

## 手动排查

```bash
cd /home/user/raccoon-keepalive
./run.sh --check
./run.sh --force --account='李总-小浣熊'
tail -50 logs/run.log
cat status.json
```

## 约束

- 旧票必须先能通过 `GET https://xiaohuanxiong.com/api/web/auth/v1/user_info` 的 200 校验；401 的账号无法用旧票续期，必须重新登录一次。
- 不把 `state.key`、`seed.enc.json`、`state.enc.json`、`.env`、日志提交到仓库。
- 云端只调用生产写回端点，不直连生产数据库。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
