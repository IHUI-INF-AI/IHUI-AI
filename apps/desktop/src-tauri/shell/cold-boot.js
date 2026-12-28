// 冷启动带外链参数时的本地轻量引导页：只做一件事 —— 按当前窗口尺寸把右侧停靠区
// 的权威几何上报给 Rust（embedded_browser_dock_bounds），让原生停靠 WebView2 无需
// 等待线上首页 React 渲染就能立即显形；主窗随后由 Rust 切回线上首页。
(function () {
  var last = '';
  function report() {
    var w = window.innerWidth || 1280;
    var h = window.innerHeight || 800;
    var left = Math.max(280, Math.round(w * 0.26));
    var width = Math.max(120, w - left);
    var rect = { x: left, y: 0, width: width, height: h, radius: 12 };
    var key = [rect.x, rect.y, rect.width, rect.height].join(',');
    if (key === last) return;
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function') return;
    last = key;
    try {
      Promise.resolve(internals.invoke('embedded_browser_dock_bounds', rect)).catch(function () {
        last = '';
      });
    } catch (e) {
      last = '';
    }
  }
  window.addEventListener('resize', report);
  report();
  if (window.requestAnimationFrame) window.requestAnimationFrame(report);
  setTimeout(report, 120);
  setTimeout(report, 420);
})();