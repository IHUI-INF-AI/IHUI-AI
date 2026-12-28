<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 生产 API 事故与恢复记录（2026-12-08）

## 现象

- 公网 `https://api.aizhs.top` 全站 502，持续约 40 分钟。
- 本地蓝实例 8842 `/api/vip/levels` 挂死超时，绿实例 8843 正常。
- 服务控制管理器里两个实例被置为 `SERVICE_PAUSED`，`nssm start/restart`、`sc continue`、`Resume-Service` 均无法恢复。

## 根因

API 启动日志报：

```
SyntaxError: The requested module '@ihui/database' does not provide an export named 'openclawItems'
```

链路是 `apps/api/src/db/openclaw-queries.ts` 引用 `openclawItems`，而运行时解析到的 `@ihui/database` 是生产仓根 `node_modules` 的 junction，指向 **`D:\IHUI-AI\packages\database`**（另一个仓），该仓的 `dist` 产物缺 `openclawItems`。生产仓自身 `packages/database` 的 dist 也缺。

## 修复

1. 生产仓 `D:\DevEnv\ihui-prod\packages\database\src\schema\index.ts` 补 `export * from './openclaw-items.js'`，`pnpm --filter @ihui/database build`。
2. 运行仓 `D:\IHUI-AI\packages\database` 同步 build，使 junction 指向的 dist 含 `openclawItems`（递归搜索 dist 确认 hits=1）。
3. `nssm stop` → 确认状态 → `nssm start` 蓝实例；绿实例随服务恢复自行启动。

## 验证

- 本地 8842 `/api/health` 200、8843 `/api/health` 200。
- 公网 `https://api.aizhs.top/api/health` 200。
- 公网 `/api/vip/levels` 返回 6 档：创作者月付 ¥69、创作者年付 ¥699、创始会员 3 年 ¥1,980、操盘手年付 ¥3,980、专业版月付 ¥199、专业版年付 ¥1,699。

## 事故教训

- 单实例挂死时只能隔离该实例，严禁对健康实例执行 stop/restart，否则会把 SCM 状态机一起拖入 Paused。
- 服务进入 `SERVICE_PAUSED` 后常规指令无效，正确顺序是先修应用层启动错误（日志尾部第一条 SyntaxError），再 `nssm stop` → 等状态归位 → `nssm start`。
- 生产仓存在跨仓 junction（`D:\DevEnv\ihui-prod\node_modules\@ihui\database` → `D:\IHUI-AI\packages\database`），改动数据库包时必须两仓都 build，只 build 一边等于没改。
- `Get-ChildItem dist -Filter *.js` 默认不递归，验证产物必须带 `-Recurse`，否则会把"已修复"误判成"仍缺失"。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
