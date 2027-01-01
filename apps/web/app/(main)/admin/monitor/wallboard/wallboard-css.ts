// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// ===================== 大屏专属样式(切角/辉光/扫描线/等宽数字) =====================

export const WALLBOARD_CSS = `
.wb-root {
  --wb-font-display: var(--font-sans, 'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif);
  --wb-font-num: 'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  /* 刻意不给底:大屏直接坐在工作区自己的背景上(机主 2026-10-20 定档:灰底 + 网格线是多余的一层壳)。 */
}
.wb-display { font-family: var(--wb-font-display); }
.wb-num {
  font-family: var(--wb-font-num);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}
/* 面板形状只认圆角档位(机主 2026-10-22 定档:切角与 rounded-* 叠在一起,每个容器角都被剪掉一块、
 * 边框在斜切处断开,读起来像渲染坏了)。HUD 感改由下面的内辉光 + 页头扫描线承担。
 * 内辉光单拆成变量:hover 浮起时 .ui-lift 会整条覆盖 box-shadow,若把内辉光写死在同一条声明里,
 * 面板一浮起就会"变平"(辉光消失)。浮起只换**外阴影**那一层。 */
.wb-panel {
  --wb-inset: inset 0 0 24px color-mix(in srgb, var(--color-info) 6%, transparent);
  /* 静止档收回到规范淡影(= --shadow-premium 的 0 2px 8px / black-6)。
     原先这里写的是 0 8px 26px / black-20(2026-10-18 HUD 改版自创,超规范三倍),
     结果是**不 hover 也带着大投影**,而 hover 的 lift 影只比它大 4px —— 差值读不出来,
     机主两轮"没区别/没立体感"的真正根因就在这条静止影上。投影只该属于浮起态。 */
  box-shadow: var(--wb-inset), var(--shadow-elevation-md);
}
.wb-panel.ui-lift:hover {
  box-shadow: var(--wb-inset), var(--lift-shadow);
}
.dark .wb-panel.ui-lift:hover {
  box-shadow: var(--wb-inset), var(--lift-shadow-dark);
}
/* 页头按容器判定,不按视口:三簇 nowrap 实测宽 326(标题)+251(数据源)+331(状态)=997,
 * 嵌进 ~900px 面板时视口 lg: 仍算"宽"⇒ 中文被逐字断行。996 取 N-1 防临界抖动;
 * 再窄(≤ 标题326+状态331+间距32=689)不另设档,由标题/副标题的 truncate 兜底成单行省略号。 */
.wb-header { container-type: inline-size; }
/* 均匀列网格:列数由容器宽决定,不再用视口断点(实测容器宽与视口不同步)。
 * 104 = 实测最大标签需求 99px + 余量;135 = 反算自原设计(容器 914 时 6 栏、gap 10 ⇒ 6×135+5×10=860≤882)。
 * 缺这两条定义 ⇒ display:grid 无列模板会退化成单列竖排(本仓 2026-10-21 实测回归)。 */
/* 读数单行列宽下限的唯一源头:.wb-cells-c3 与两栏阈值都按它复算。
 * 这两层曾各写各的数字(裸档 96 + 620 阈值)⇒ 实测「6天19小时」被切成两行、卡片被撑高。
 * 取值 = 真浏览器实测「单行不溢出所需列宽」(含卡片 px-2.5 内边距与 1px 边框)的最大者:
 *   时长读数五语言最坏「6일 19시간」121px(上一版取 143 已覆盖这一族);
 *   复合读数「12,345 / 67,890」186px —— 号池两组各有一枚 fmtInt(a) 斜杠 fmtInt(b) 的复合读数,
 *   fmtInt 走 toLocaleString 会带千分位。下限小于读数宽时,加了 nowrap 之后不是折行而是
 *   **溢出压邻格**(实测 143 下限三列时把「12345 / 67890」压出卡片 21px),那比折行更糟。 */
.wb-root { --wb-cell-min: 186px; }
.wb-cells { grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); }
.wb-cells-c3 { grid-template-columns: repeat(auto-fit, minmax(var(--wb-cell-min), 1fr)); }
/* 4 格一组(号池):固定 2×2。auto-fit(var(--wb-cell-min)) 在两栏各 ~570 时仍能排 3 列
 * ⇒ 第 4 格单独成行留孤格;2 列让「12,345 / 67,890」这类复合读数和时长读数都有余量
 * (守门 240 不许折不溢)。单格下限跟 --wb-cell-min 同源;容器不足以放两格时退回单列,
 * 宁多一行也不让读数溢出(阈值复算 = 2×186 + 格间距6 + 面板内边距24 = 402,即面板 426)。 */
.wb-cells-c4 { grid-template-columns: repeat(2, minmax(var(--wb-cell-min), 1fr)); }
@container (max-width: 425px) { .wb-cells-c4 { grid-template-columns: minmax(0, 1fr); } }
/* 6 格一组(Redis / 访客):auto-fit 在半宽面板里只能排 5 列 ⇒ 第 6 格单独一行。
 * 这里固定 3 列 ×2 行(总行数与 5+1 相同,但不再出现孤格);<480 落 2 列。 */
.wb-cells-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@container (max-width: 479px) { .wb-cells-6 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* 4 格组(边缘分位):窄面板下 auto-fit 会排成 3+1,孤格单独一行;固定 2×2。 */
@container (max-width: 479px) { .wb-cells-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.wb-cells-lg { grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); }
/* KPI 带按容器宽分档:1440 视口下容器 ~786px,auto-fit(135) 只排 5 列,第 6 张会单独
 * 占一行的 1/5(实测 2026-10-24)。≥900 六列一行、600–899 三列两行、<600 两列。 */
@container (min-width: 900px) { .wb-cells-lg { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
@container (min-width: 600px) and (max-width: 899px) { .wb-cells-lg { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (max-width: 599px) { .wb-cells-lg { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.wb-hdr-title h1, .wb-hdr-title p, .wb-hdr-status, .wb-hdr-sources { white-space: nowrap; }
@container (max-width: 996px) {
  /* 窄容器只收掉文字、保留四个状态点(悬停 Tooltip 给全名),不再整块隐藏数据源 */
  .wb-src-name { display: none; }
}
/* .wb-scroll-host 的 container-type 已迁 app/globals.css(与 .ai-input-toolbar/.account-card 同族);
 * 它原本住在这里 ⇒ 只在 wallboard 视图挂载,面板视图没有容器,@container 会退回按视口判定。
 *
 * 主体网格按容器分档(2026-10-22):原实现靠视口 xl:grid-cols-12,而项目 xl 断点 = 1920px
 * ⇒ 视口 1920 以下整片单列(实测 1600 视口、容器 914 时滚 4 屏)。改为三档:
 *   ≥1150 12 栏 = 原设计三列(3/3/6 · 4/3/5 · 5/7);
 *   620–1149 6 栏 = 两列,映射 3/4/5→半宽、6/7→全宽,按源码顺序零空位;
 *   <620 单列(手机)。
 * 面板内部的两栏(告警/业务)也按面板自身宽度判定(.wb-panel 是容器),不再按视口 md:。 */
.wb-panel { container-type: inline-size; }
.wb-grid { grid-template-columns: repeat(12, minmax(0, 1fr)); }
/* 首屏编排(全宽度生效):流量趋势与业务数据先读,主机/服务、质量/告警顺次后移。
 * 1920 下一行刚好是流量 6 + 业务 6,首屏即可读完这两块;负 order 只改视觉顺序,
 * DOM 顺序不变(读屏仍按 DOM 读,视觉优先是大屏的既定取舍)。 */
.wb-flow-first { order: -2; }
.wb-business-early { order: -1; }
.wb-c3 { grid-column: span 3; }
.wb-c6 { grid-column: span 6; }
.wb-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
/* 长读数两栏面板:阈值按 --wb-cell-min 复算(2×(3×186+2×6)+8=1148),不沿用 .wb-split 的 620 ——
 * 620 时每栏约 300、3 格各 ~96 < 单行需求 ⇒ 读数必断行。窄于 1148 就单列,宁少一栏不折读。
 * 620–1147 段要显式按回单列:上面那条同断点的 .wb-split 会先给这层套两栏,两类选择器
 * (.wb-split.wb-split-c3)才压得住它(同特异度靠源码顺序会漂,不能赌)。 */
@container (min-width: 620px) and (max-width: 1147px) {
  .wb-split.wb-split-c3 { grid-template-columns: minmax(0, 1fr); }
}
@container (min-width: 1148px) {
  .wb-split-c3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 1149px) {
  .wb-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .wb-c3 { grid-column: span 3; }
  .wb-c6 { grid-column: span 6; }
  /* 620–1149 档:这几块内容在 ~370px 半宽里仍可读,两两配对后整页从 4.3 屏压到 ~3.5 屏
   * (质量+告警 / 边缘+访客 / 号池+运行时长)。≥1150 保持全宽,大屏宽度足够时不压缩。 */
  .wb-c3-md { grid-column: span 3; }
}
/* 620–699:两栏各只剩 ~300px,主机仪表/服务列表会被压成逐字换行 ⇒ 退回单列。
 * 只在这一段生效(≤619 已是单列网格,再给 span 6 会造出隐式列)。 */
@container (min-width: 620px) and (max-width: 699px) {
  .wb-c3, .wb-c3-md, .wb-c6 { grid-column: span 6; }
}
@container (max-width: 619px) {
  .wb-grid { grid-template-columns: minmax(0, 1fr); }
  .wb-grid > * { grid-column: auto; }
}
/* 半宽面板(约 440px)内部两栏会把 11px 文本挤成 2-3 字一行 ⇒ 只有面板自身够宽才开两栏 */
@container (min-width: 620px) {
  .wb-split { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
/* 窄容器:状态区落到第二行右对齐并允许换行;只右对齐不换行时,超宽会把最左侧「状态未知」挤出容器裁掉 */
@container (max-width: 1023px) {
  .wb-header { flex-wrap: wrap; }
  .wb-hdr-status { width: 100%; flex-wrap: wrap; justify-content: flex-end; }
}
/* fill-mode 用 backwards 而不是 both:both 会在动画结束后**永久占住 transform**
 * (动画优先级高于普通作者声明),把 hover 浮起的 transform 整个吃掉 —— 实测这些卡片
 * 内联 !important 都改不动 scale/transform。backwards 只在延迟期套首帧,结束即交还。 */
.wb-rise { animation: wb-rise 0.55s ease-out backwards; }
@keyframes wb-rise {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}
/* 大屏的纵向滚动发生在承载它的 .wb-scroll-host 上(它是 .wb-root 的祖先,不在射程内),
 * 原来只写 .wb-root ::-webkit-scrollbar ⇒ 外层滚动条一直是系统默认宽度/配色。
 * 这里把宿主机一并纳入同一档;面板内部滚动条仍由 .wb-root 那条负责。 */
.wb-scroll-host {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--color-muted-foreground) 55%, var(--color-background)) transparent;
}
.wb-root ::-webkit-scrollbar, .wb-scroll-host::-webkit-scrollbar { width: 6px; height: 6px; }
.wb-root ::-webkit-scrollbar-thumb, .wb-scroll-host::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--color-muted-foreground) 55%, var(--color-background));
  border-radius: var(--radius-xs);
}
.wb-root ::-webkit-scrollbar-track, .wb-scroll-host::-webkit-scrollbar-track { background: transparent; }
/* 4K/超宽值班屏:视口 ≥2200 时整体放大 12%,字号与图表一起变,不用逐类改 px。
 * 常规 1920/1440 不触发;不支持 zoom 的浏览器自动退化为当前密度(不做第二套布局)。 */
@media (min-width: 2200px) {
  .wb-root { zoom: 1.12; }
}
`
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
