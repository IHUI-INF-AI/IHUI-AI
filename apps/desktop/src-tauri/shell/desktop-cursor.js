// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​​​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面 AI 指针高亮层脚本:零 IPC、零网络,只负责重播一次 CSS 波纹动画。
// Rust 侧通过 win.eval 调用 window.__ihuiCursorPulse(kind, seq);窗口被显示时
// visibilitychange 也会兜底重播,因此首次预热未就绪时的 eval 丢失不影响观感。
(function () {
  var stage = document.getElementById('stage');
  var lastKind = 'click';
  var lastSeq = 0;
  var preview = new URLSearchParams(location.search).get('preview');
  if (preview) {
    document.documentElement.dataset.preview = '1';
    lastKind = ['click', 'scroll', 'move'].indexOf(preview) >= 0 ? preview : 'click';
    stage.dataset.kind = lastKind;
    stage.classList.add('play');
  }
  function play(kind, seq) {
    if (seq && seq < lastSeq) return;
    if (seq) lastSeq = seq;
    lastKind = ['click', 'scroll', 'move'].indexOf(kind) >= 0 ? kind : 'click';
    stage.dataset.kind = lastKind;
    stage.classList.remove('play');
    void stage.offsetWidth;
    stage.classList.add('play');
  }
  window.__ihuiCursorPulse = play;
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !preview) play(lastKind, 0);
  });
  if (!preview) play('click', 0);
})();