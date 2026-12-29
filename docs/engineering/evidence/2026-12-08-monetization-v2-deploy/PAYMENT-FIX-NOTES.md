<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 微信 APP 支付打通记录（2026-12-08）

## 现象
生产 `POST /api/vip/order` + `paymentMethod=wechat_android` 恒返回 `mock:true`、`method:'jsapi'`，App 端拿不到真实预下单参数。

## 定位过程
1. 先怀疑代码：`D:\IHUI-AI`（并行工作流仓）三文件 hash 已与目标一致，但行为不变。
2. 用非法值 `paymentMethod=zzz_test` 判白名单：返回 **200** 说明跑的是**旧代码**（新代码应 400）。
3. 决定性证据来自 `nssm get IHUI-API-GREEN AppDirectory` = **`D:\DevEnv\ihui-prod\apps\api`** —— 生产 API 真实运行根不是 `D:\IHUI-AI`。
4. 在运行根直接跑 `appPrepay` 诊断脚本，四组参数二分（as-route / 无 notify / 小金额 / ASCII 描述）证明**参数组合本身没问题**（as-route 用真实订单号 + ¥3980 + 中文描述预下单成功）。
5. 由此锁定差异只在环境变量：工作树 `.env` 的 `WX_APP_APPID` 仍是旧值 `wx3c37d94ee8f70148`（与 App 侧 `wx85fa429a9331b5c8` 不一致），微信返回 `APPID_MCHID_NOT_MATCH`。

## 修复
- 文件：`D:\DevEnv\ihui-prod\apps\api\.env`（备份 `.env.bak-20261208-appid`）
- 变更：`WX_APP_APPID=wx3c37d94ee8f70148` → `WX_APP_APPID=wx85fa429a9331b5c8`
- 重启：`IHUI-API-GREEN`（蓝绿 active=green, 8843；约 40-45 秒就绪）
- 同步：`D:\IHUI-AI\apps\api\.env` 同值（备份 `.env.bak-20261208-appid`），保持两仓一致

## 验证结果（真实返回，非 mock）
`POST https://api.aizhs.top/api/vip/order`，`vipLevelId=e4b41103-8a11-4de8-ae98-4d774ac1e2fb`（操盘手年付 ¥3,980/144,000 点）：

```
mock=false
method='android'
prepayid=wx38841266518021bf450000039720263000
appid=wx85fa429a9331b5c8
partnerid=1714645682
sign 长度=344
amount=398000
orderNo=WX35FCBD951796683415226
```

支付宝通道同样可用：`paymentMethod=alipay` 返回 `mock:false` + 真实 `payUrl=https://openapi.alipay.com/gateway.do?...`

白名单生效验证：`paymentMethod=zzz_test` 返回 400（新代码）。

## 回滚方法
1. 把 `.env` 的 `WX_APP_APPID` 改回 `wx3c37d94ee8f70148`（或从 `.env.bak-20261208-appid` 恢复）。
2. 重启 `IHUI-API-GREEN`。
3. 注意：回滚后 `wechat_android` 会重新失败（微信拒单），App 端已内置"自动降级支付宝"双通道。

## 环境事实（供后续排障）
- 生产 API 真实运行根 = `D:\DevEnv\ihui-prod`（nssm AppDirectory 实证）
- 蓝绿状态：`D:\DevEnv\ihui-prod\deploy\run\api-bluegreen.json`（blue 8842 / green 8843）
- 服务启动链：`run-api-green.ps1` → `run-api.ps1`（`node --import tsx src/index.ts`）
- 日志：`D:\DevEnv\logs\svc-api-green-nssm*.log`
- 三个微信 appid 各司其职：`WX_APP_APPID`（App 支付，`wx85fa429a9331b5c8`）、`WX_MINI_APPID`（小程序 `wx27028e276ffdbc5d`）、商户号 `1714645682`
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
