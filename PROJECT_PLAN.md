<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
## 任务
- [ ] O91 文档: 生成 2026-12-04 自治环全链路读数日报 docs/engineering/autonomy/2026-12-04.md:读 .ihui-agent/state 的守护者/主线心跳、auto-evolve-ledger.jsonl 与 git log -5,写四步现读与未通过项;验收:文件存在、读数可回查、不碰业务代码。
## 号段租约登记区(取号器专用,千段租约制)
- [x] O46 〔千段租约〕 本机=曹禹-669442d6 段=O37~O46(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] O97 〔千段租约〕 本机=WIN-20251101PXT-d4634eb6 段=O88~O97(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)〔同题原号 G-26〕
- [x] RP-28 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-19~RP-28(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] RP-10 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-1~RP-10(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [ ] O89 [deploy-feedback] [deploy_outcome/alert_firing] build-fail /deploy/build-fail 部署异常 ⇒ 排查链路并修复（登记@2026-12-04/deploy-feedback;来源:deploy_outcome;证据:dims=web action=build-fail 窗口=1440min count=2 first=2026-12-02T19:46:01.540Z last=2026-12-03T12:48:25.844Z route=/deploy/build-fail cause="构建失败,未切流,保持当前在线版本:workspace 包 @ihui/shared dist 重建失败(exit 2)"）
- [ ] O90 [deploy-feedback] [deploy_outcome/alert_firing] pass-unproven /deploy/pass-unproven 部署异常 ⇒ 排查链路并修复（登记@2026-12-04/deploy-feedback;来源:deploy_outcome;证据:dims=api action=pass-unproven 窗口=1440min count=1 first=2026-12-03T07:19:05.666Z last=2026-12-03T07:19:05.666Z route=/deploy/pass-unproven cause="已切流但无任何一轮三项全绿"）
- [ ] R8 真实 Browser Hub 会话回归：已验单测 `tests/test_browser_hub*.py` 137 passed（含 fallback 11 例、tabs、owner scoping、SSRF、degraded）与链路 8801 同源 `/api/browser/sessions` → 8803 返 401 鉴权正常；待验真实登录态收起/展开与收起态关闭重开、新生产安装包。回归目标：`apps/ai-service/app/services/browser_hub.py`。
- [ ] O26 ai-assist 六面 e2e：2026-12-04 已真跑通（隔离栈 api=8809 / web=8814 + 库 ihui_e2e + e2e_admin 与 test@aizhs.top 双账号 + chromium 1.62），9 例 5 通 4 红；**剩余四面待修**：① `/callback` 失败视图运行期崩溃被全局 ErrorBoundary 接成「出错了」，OAuthCallbackHandler 里的 AiDiagnosisCard 未渲染到；② `/search` 错误态无 `ai-diagnosis-card`；③ `/search` 空态无 `ai-assist-button`（该组件现仅 `app/not-found.tsx` 接入）；⑥ `/workspace` 上传失败无诊断卡。复验命令 `.ihui-agent/tmp/run-e2e.ps1`（或同参数 `--stack`），证据 `apps/web/test-results/` 与 `.ihui-agent/tmp/e2e-o26.log`；供给面已固化在 `apps/web/e2e/.env.e2e.local`（gitignored）。
- [ ] O95 测试: 为 scripts/ticket-classes.mjs 补 --self-test 断言(正常/拒绝/幂等至少 3 条,失败退出码非 0);验收:node scripts/ticket-classes.mjs.mjs --self-test 全绿且不联网。
