// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​​​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌​‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面协作条标注层页面脚本(平台独占:Windows 桌面端)。
 *
 * Rust 侧 `desktop_annotation_overlay::annotate` 通过 eval 调用
 * `window.__ihuiAnnotate(payload)`,payload 里的坐标是真实屏幕物理像素;
 * 页面按窗口原点 `originX/originY` 与缩放 `scale` 换算成自身 CSS 坐标。
 * 无 Tauri IPC 调用,独立透明置顶窗口由 Rust 管理显示与隐藏。
 */
(function () {
  'use strict';

  var layer = document.getElementById('layer');
  var currentSeq = 0;
  var hideTimer = 0;
  var persistentItems = [];
  var transientItem = null;

  function cssPoint(payload, x, y) {
    var scale = typeof payload.scale === 'number' && payload.scale > 0 ? payload.scale : 1;
    var originX = typeof payload.originX === 'number' ? payload.originX : 0;
    var originY = typeof payload.originY === 'number' ? payload.originY : 0;
    return { x: (x - originX) / scale, y: (y - originY) / scale };
  }

  /* 自定义配色只认 #RGB / #RRGGBB,与 Rust 侧校验口径一致 */
  function hexRgb(value) {
    if (typeof value !== 'string') return null;
    var hex = value.trim().replace(/^#/, '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16)
    };
  }

  function colorOf(payload, key) {
    var value = payload && payload[key];
    return hexRgb(value) ? String(value).trim() : '';
  }

  function rgbaOf(value, alpha) {
    var rgb = hexRgb(value);
    if (!rgb) return '';
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + alpha + ')';
  }

  function makeLabel(text, left, top, payload) {
    var el = document.createElement('div');
    el.className = 'ann-label';
    el.textContent = text;
    el.style.left = Math.max(4, left) + 'px';
    el.style.top = Math.max(4, top) + 'px';
    var bg = colorOf(payload, 'backgroundColor');
    var fg = colorOf(payload, 'textColor');
    var accent = colorOf(payload, 'accentColor');
    if (bg) el.style.background = bg;
    if (fg) el.style.color = fg;
    if (accent) el.style.borderColor = accent;
    return el;
  }

  function clearAll() {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    persistentItems = [];
    transientItem = null;
    layer.innerHTML = '';
  }

  function drawOne(payload) {
    var kind = payload.kind || 'box';
    var p = cssPoint(payload, payload.x || 0, payload.y || 0);
    var label = typeof payload.label === 'string' ? payload.label : '';
    var accent = colorOf(payload, 'accentColor');
    if (kind === 'box' || kind === 'spotlight') {
      var q = cssPoint(payload, (payload.x || 0) + (payload.width || 0), (payload.y || 0) + (payload.height || 0));
      var left = Math.min(p.x, q.x);
      var top = Math.min(p.y, q.y);
      var width = Math.max(4, Math.abs(q.x - p.x));
      var height = Math.max(4, Math.abs(q.y - p.y));
      var box = document.createElement('div');
      box.className = kind === 'spotlight' ? 'ann-spot' : 'ann-box';
      box.style.left = left + 'px';
      box.style.top = top + 'px';
      box.style.width = width + 'px';
      box.style.height = height + 'px';
      if (accent) {
        box.style.borderColor = accent;
        box.style.background = rgbaOf(accent, kind === 'spotlight' ? 0.1 : 0.12);
        box.style.boxShadow = '0 0 0 ' + (kind === 'spotlight' ? '3px' : '2px') + ' ' +
          rgbaOf(accent, kind === 'spotlight' ? 0.28 : 0.24) + ', 0 0 24px ' +
          rgbaOf(accent, kind === 'spotlight' ? 0.42 : 0.38);
      }
      layer.appendChild(box);
      if (label) layer.appendChild(makeLabel(label, left, top - 30, payload));
      return;
    }
    if (kind === 'arrow') {
      var end = cssPoint(payload, payload.toX || payload.x || 0, payload.toY || payload.y || 0);
      var svgNS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'ann-arrow');
      var line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', p.x);
      line.setAttribute('y1', p.y);
      line.setAttribute('x2', end.x);
      line.setAttribute('y2', end.y);
      if (accent) {
        line.style.stroke = accent;
        line.style.filter = 'drop-shadow(0 0 6px ' + rgbaOf(accent, 0.75) + ')';
      }
      svg.appendChild(line);
      var angle = Math.atan2(end.y - p.y, end.x - p.x);
      var head = 12;
      var spread = 0.48;
      var pointStr = [
        end.x + ',' + end.y,
        (end.x - head * Math.cos(angle - spread)) + ',' + (end.y - head * Math.sin(angle - spread)),
        (end.x - head * Math.cos(angle + spread)) + ',' + (end.y - head * Math.sin(angle + spread))
      ].join(' ');
      var poly = document.createElementNS(svgNS, 'polygon');
      poly.setAttribute('points', pointStr);
      if (accent) {
        poly.style.fill = accent;
        poly.style.filter = 'drop-shadow(0 0 6px ' + rgbaOf(accent, 0.75) + ')';
      }
      svg.appendChild(poly);
      layer.appendChild(svg);
      if (label) layer.appendChild(makeLabel(label, end.x + 12, end.y + 10, payload));
      return;
    }
    if (kind === 'label') {
      var dot = document.createElement('div');
      dot.className = 'ann-dot';
      dot.style.left = p.x + 'px';
      dot.style.top = p.y + 'px';
      if (accent) {
        dot.style.background = accent;
        dot.style.boxShadow = '0 0 0 6px ' + rgbaOf(accent, 0.24) + ', 0 0 18px ' + rgbaOf(accent, 0.5);
      }
      layer.appendChild(dot);
      layer.appendChild(makeLabel(label || '这里', p.x + 14, p.y - 16, payload));
    }
  }

  function renderAll() {
    layer.innerHTML = '';
    for (var i = 0; i < persistentItems.length; i += 1) drawOne(persistentItems[i]);
    if (transientItem) drawOne(transientItem);
  }

  function render(payload) {
    if (!payload || typeof payload !== 'object') return;
    if (payload.persist) {
      persistentItems.push(payload);
      if (persistentItems.length > 12) persistentItems.shift();
      renderAll();
      return;
    }
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    transientItem = payload;
    currentSeq = payload.seq || 0;
    renderAll();
    if (typeof payload.durationMs === 'number') {
      var transSeq = payload.seq || 0;
      /* 临时标注到期只清自己，不碰已常驻的标注；新临时标注替换旧临时标注 */
      hideTimer = window.setTimeout(function () {
        hideTimer = 0;
        if (transientItem && (transientItem.seq || 0) === transSeq) {
          transientItem = null;
          renderAll();
        }
      }, payload.durationMs);
    }
  }

  window.__ihuiClearAnnotations = function () {
    clearAll();
  };

  window.__ihuiAnnotate = function (payload) {
    render(payload);
  };

  var preview = /(?:\?|&)preview=([a-z]+)/.exec(window.location.search);
  if (preview) {
    var demoKind = preview[1];
    var demo = {
      box: { kind: 'box', x: 320, y: 240, width: 360, height: 180, label: '点这里', originX: 0, originY: 0, scale: 1, seq: 1 },
      spotlight: { kind: 'spotlight', x: 360, y: 260, width: 220, height: 90, label: '目标按钮', originX: 0, originY: 0, scale: 1, seq: 1 },
      arrow: { kind: 'arrow', x: 260, y: 420, toX: 610, toY: 300, label: '下一步点这里', originX: 0, originY: 0, scale: 1, seq: 1 },
      label: { kind: 'label', x: 640, y: 360, label: 'AI 正在看这里', originX: 0, originY: 0, scale: 1, seq: 1 },
      custom: {
        kind: 'box', x: 320, y: 240, width: 360, height: 180, label: '点这里',
        accentColor: '#f97316', backgroundColor: '#1f2937', textColor: '#fff7ed',
        originX: 0, originY: 0, scale: 1, seq: 1
      }
    };
    render(demo[demoKind] || demo.box);
  }
})();