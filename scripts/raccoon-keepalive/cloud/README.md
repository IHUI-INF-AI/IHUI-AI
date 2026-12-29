# 小浣熊号池云端保活

这是 IHUI 生产号池 `raccoon` 账号的无人值守续期器，部署在云主机 `vm` 的 `/home/user/raccoon-keepalive/`。

## 组成

- `renew.js`：连接云主机**现有真实 Chrome** 的 CDP（`http://127.0.0.1:9222`），在隔离浏览器上下文里打开小浣熊桌面授权页，拖动滑块过验证，拿一次性 code 换新 30 天票，再通过生产内部端点写回号池（CAS 版本号）。**不启动任何新浏览器/Chromium**。
- `run.sh`：单次入口；`flock` 防重入、`timeout 900s` 防挂死；写回前备份 `seed.json.bak`。
- `run-loop.sh`：常驻循环，每 30 分钟检查一次；距到期 ≤ 8 天自动续期。`flock` 保证只有一个活动循环，重复拉起者作为热备等待。
- `raccoon-keepalive.gem-supervisor.conf`：部署到云主机 `/opt/gem/supervisord/raccoon-keepalive.conf`，由云主机既有 supervisord 托管，开机自启、退出自动拉起。
- `/home/user/.profile` 持久化自启钩子：在 `/home/user` 持久卷写入守卫块，VM 每次启动由登录 shell 先拉起 `run-loop.sh`；`/opt/gem` 在容器层重建也不会丢保活（supervisord 配置在时形成热备）。
- `boot.sh` / `ensure-supervisor.sh` / `supervisord.conf`：旧版自起 Playwright+Chromium 方案的遗留文件，当前部署**不使用**（违反“禁止自起浏览器内核”）。

## 部署（云主机）

```bash
mkdir -p /home/user/raccoon-keepalive/logs
cd /home/user/raccoon-keepalive
# 放入 renew.js / run.sh / run-loop.sh / seed.json（600，不入库）
chmod 700 run.sh run-loop.sh
chmod 600 seed.json

# 确认云主机现有真实 Chrome 的 CDP 可用（不是新起浏览器）
curl -s http://127.0.0.1:9222/json/version

# 挂载 supervisord（需要 sudo）
sudo cp raccoon-keepalive.gem-supervisor.conf /opt/gem/supervisord/raccoon-keepalive.conf
sudo supervisorctl -c /opt/gem/supervisord.conf reread
sudo supervisorctl -c /opt/gem/supervisord.conf update
sudo supervisorctl -c /opt/gem/supervisord.conf status raccoon-keepalive

# 持久化兜底：/opt/gem 在容器层，VM 重建可能丢配置；/home/user/.profile 在持久卷，追加以下块
cat >> /home/user/.profile <<'PROFILE_EOF'

# IHUI raccoon account-pool keepalive: persistent in /home/user, starts before
# /opt/gem supervisord on VM boot; run-loop flock makes extra invocations hot standby.
if [ -x "$HOME/raccoon-keepalive/run-loop.sh" ]; then
    if ! pgrep -f "[r]accoon-keepalive/run-loop.sh" >/dev/null 2>&1; then
        nohup setsid "$HOME/raccoon-keepalive/run-loop.sh" >>"$HOME/raccoon-keepalive/logs/loop.log" 2>&1 </dev/null &
    fi
fi
PROFILE_EOF
```

`seed.json` 结构（**只放云主机、绝不提交仓库**）：

```json
{
  "secret": "<RACCOON_KEEPALIVE_SECRET>",
  "accounts": [
    {
      "name": "手机号",
      "uid": "pu-...",
      "id": "生产 ai_relay_account_pool.id",
      "apiBase": "https://api.aizhs.top",
      "token": "<当前可用 access token>",
      "refreshToken": "<同 token>",
      "expiresAt": "2027-01-27T00:00:00.000Z",
      "baseVersion": 5
    }
  ]
}
```

生产 `.env` 必须配置 `RACCOON_KEEPALIVE_SECRET`（与 `seed.json.secret` 一致），并重启活跃 API 加载。仓库不保存任何真实密钥/票。

## 手动排查

```bash
cd /home/user/raccoon-keepalive
node renew.js --check
node renew.js --force --account=19944895160
tail -50 logs/run.log
cat status.json
```

## 约束

- 不提交 `seed.json`、`seed.json.bak`、`status.json`、日志与任何真实 token/secret。
- 旧票必须先能通过 `GET https://xiaohuanxiong.com/api/web/auth/v1/user_info` 的 200 校验；401 的账号无法用旧票续期，必须重新登录一次。
- 云端只调用生产写回端点，不直连生产数据库。生产写回成功会把健康态重新置为 `healthy`，本地同步任务会按 `updatedAt` 拉回新票。