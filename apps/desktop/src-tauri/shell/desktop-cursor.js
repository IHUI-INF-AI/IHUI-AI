// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​​​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面 AI 指针层脚本:零 IPC、零网络,只负责切换动作文案并重播一次指针动画。
// Rust 侧通过 win.eval 调用 window.__ihuiCursorPulse(kind, seq);窗口显示时
// visibilitychange 也会兜底重播,因此首次预热未就绪时的 eval 丢失不影响观感。
(function () {
  var stage = document.getElementById('stage');
  var label = document.getElementById('label');
  var lastKind = 'click';
  var lastSeq = 0;
  var preview = new URLSearchParams(location.search).get('preview');
  var labels = {
    click: '正在点击',
    scroll: '正在滚动',
    move: '正在定位',
    drag: '正在拖动',
    type: '正在输入'
  };
  var labelAi = document.createElement('span');
  labelAi.className = 'label-ai';
  labelAi.textContent = 'AI';
  var labelText = document.createElement('span');
  labelText.className = 'label-text';
  if (label) {
    label.textContent = '';
    label.appendChild(labelAi);
    label.appendChild(labelText);
  }
  function renderLabel(text) {
    labelText.textContent = text;
  }
  function normalized(kind) {
    return ['click', 'scroll', 'move', 'drag', 'type'].indexOf(kind) >= 0 ? kind : 'click';
  }
  function play(kind, seq) {
    if (seq && seq < lastSeq) return;
    if (seq) lastSeq = seq;
    lastKind = normalized(kind);
    stage.dataset.kind = lastKind;
    renderLabel(labels[lastKind]);
    stage.classList.remove('play');
    void stage.offsetWidth;
    stage.classList.add('play');
  }
  if (preview) {
    document.documentElement.dataset.preview = '1';
    play(preview, 0);
  } else {
    play('click', 0);
  }
  window.__ihuiCursorPulse = play;
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !preview) play(lastKind, 0);
  });
})();
