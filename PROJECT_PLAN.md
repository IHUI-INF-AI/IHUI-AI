<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
## 任务
## 号段租约登记区(取号器专用,千段租约制)
- [x] O21 〔千段租约〕 本机=lichunchuan-a47da79b 段=O12~O21(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] G-98 〔千段租约〕 本机=lichunchuan-a47da79b 段=G-89~G-98(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] D94 〔千段租约〕 本机=lichunchuan-a47da79b 段=D85~D94(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)〔同题原号 G-38〕
- [ ] O75 跨智能体历史对话接管（总管可调阅/接手子智能体会话上下文；登记 2026-12-09，等：下一班认领）
- [ ] O74 总管会话改名与搜索（服务端持久化已齐，缺管理入口；登记 2026-12-09，等：下一班认领）
- [x] O46 〔千段租约〕 本机=曹禹-669442d6 段=O37~O46(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [x] O97 〔千段租约〕 本机=WIN-20251101PXT-d4634eb6 段=O88~O97(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)〔同题原号 G-26〕〔同题原号 G-80〕
- [x] RP-10 〔千段租约〕 本机=lichunchuan-a47da79b 段=RP-1~RP-10(取号器专用行:占用面只取本行主键=段尾号 ⇒ 无租约感知的 max+1 落在段外;段内连号自段首起、由持有机取号器递增;段满由取号器另立下一段,占段撞号由 CAS 终止,不是让号自我循环)
- [ ] G-71 [dep-advisory] vm2 依赖安全通告(critical×29,CWE-669)可升至 >=3.11.7(登记@2026-12-05/dep-advisory-radar;证据:pnpm audit critical=27/high=54/moderate=45/low=10)
- [ ] G-26 [dep-advisory] vm2 依赖安全通告(critical×29,CWE-669)可升至 >=3.11.7(登记@2026-12-06/dep-advisory-radar;证据:pnpm audit critical=27/high=54/moderate=45/low=10)〔同题原号 G-71〕
- [ ] G-55 [dep-advisory] decompress 依赖安全通告(critical×4,CWE-22, CWE-59, CWE-732)可升至 >=4.2.2(登记@2026-12-07/dep-advisory-radar;证据:pnpm audit critical=8/high=49/moderate=39/low=10)〔同题原号 G-44〕
- [ ] G-45 [dep-advisory] form-data 依赖安全通告(critical×2,CWE-330)可升至 >=2.5.4(登记@2026-12-07/dep-advisory-radar;证据:pnpm audit critical=8/high=49/moderate=39/low=10)
- [ ] G-46 [dep-advisory] storybook 依赖安全通告(critical×2,CWE-22, CWE-94, CWE-96, CWE-346, CWE-441, CWE-749, CWE-862, CWE-1021)可升至 >=10.6.2(登记@2026-12-07/dep-advisory-radar;证据:pnpm audit critical=8/high=49/moderate=39/low=10)
- [ ] G-29 [dep-advisory] vm2 依赖安全通告(critical×29,CWE-669)可升至 >=3.11.7(登记@2026-12-08/dep-advisory-radar;证据:pnpm audit critical=27/high=57/moderate=45/low=10)〔同题原号 G-71〕〔同题原号 G-71 G-26〕〔同题原号 G-26〕
- [ ] O70 总管 async 编排扩到多智能体模式（现状 async 仅 single；登记 2026-12-09，等：下一班认领）
- [ ] O71 智能体创建完成页加「建完即派活」直达 CTA（登记 2026-12-09，等：下一班认领）
- [ ] O72 总管记忆可视化面板并接通 agent 作用域记忆（master.md 自述未接；登记 2026-12-09，等：下一班认领）
- [ ] O73 智能体预算/权限/记忆策略补前端界面（预算维 maxTurns＋权限维 permissions.mode 已真接线+编辑器 UI 落仓；memoryPolicy 仍死字段，须先接执行层再补 UI 否则违 §0b；登记 2026-12-09，等：下一班认领）
- [ ] O76 总管巨组件拆分（web 1386/1417/1174/803 行、移动 1006/820 行超 250 行约束；登记 2026-12-09，等：下一班认领）
- [ ] G-44 [dep-advisory] decompress 依赖安全通告(critical×4,CWE-22, CWE-59, CWE-732)可升至 >=4.2.2(登记@2026-12-07/dep-advisory-radar;证据:pnpm audit critical=8/high=49/moderate=39/low=10)
- [x] ✅(2026-12-10/自治) O99 测试: 为自动落账补私有索引路径回归,新建 scripts/tests/auto-evolve-private-index-path.test.mjs;验收:node --test scripts/tests/auto-evolve-private-index-path.test.mjs 全绿且不联网。
- [x] O98 测试: 为自动落账的 judgeLandingByTicket 补回归用例(正常/票键缺失/起点不是祖先),新建 scripts/tests/auto-evolve-ticket-landing.test.mjs;验收:node --test scripts/tests/auto-evolve-ticket-landing.test.mjs 全绿且不联网。

- [ ] G-89 [auto-triage] API 5xx 错误签名聚类(POST /api/auth/sms/send 502)(登记@2026-12-10/auto-triage;来源:api-logs 哨兵;证据:现象=24h 同签名 4 次;归属面=apps/api 路由/中间件(api_logs);最小修法=按签名复现该请求并补参数校验/错误处理;最近样本:POST /api/auth/sms/send → 502 POST /api/auth/sms/send -> 502)

- [ ] O12 [auto-triage] API 5xx 错误签名聚类(GET /api/news/hot 500)(登记@2026-12-10/auto-triage;来源:api-logs 哨兵;证据:现象=24h 同签名 3 次;归属面=apps/api 路由/中间件(api_logs);最小修法=按签名复现该请求并补参数校验/错误处理;最近样本:GET /api/news/hot → 500 GET /api/news/hot -> 500 / TypeError: a.publishedAt.toISOString is not a function)

- [ ] O14 [auto-triage] API 5xx 错误签名聚类(POST /api/auth/email/code 500)(登记@2026-12-10/auto-triage;来源:api-logs 哨兵;证据:现象=24h 同签名 2 次;归属面=apps/api 路由/中间件(api_logs);最小修法=按签名复现该请求并补参数校验/错误处理;最近样本:POST /api/auth/email/code → 500 POST /api/auth/email/code -> 500)
