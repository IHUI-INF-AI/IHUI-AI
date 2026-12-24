/*
 * © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
 * Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
 *
 * 桌面操作统计窗口：只读复用 `desktop_hud_status` 的 `computer.metrics`、
 * `computer.modelUsage` 与 `computer.quickUsage`，不新增远程命令、不自己估算延迟；
 * `?preview=1` 用静态样例验收布局。
 * 平台独占：Windows 桌面端。
 */
(function () {
  'use strict';

  var previewMode = /(?:\?|&)preview=1(?:&|$)/.test(window.location.search);
  var PREVIEW_METRICS = {
    sinceMs: Date.now() - 42 * 60 * 1000,
    total: 47,
    ok: 39,
    blocked: 4,
    declined: 2,
    timedOut: 1,
    failed: 1,
    successRate: 83.0,
    avgMs: 186,
    p95Ms: 620,
    maxMs: 1420,
    actions: [
      { action: 'screenshot_screen', label: '截屏', total: 13, ok: 13, blocked: 0, declined: 0, timedOut: 0, failed: 0, successRate: 100.0, avgMs: 142, p95Ms: 238, maxMs: 264 },
      { action: 'mouse_click', label: '点击鼠标', total: 9, ok: 8, blocked: 0, declined: 0, timedOut: 0, failed: 1, successRate: 88.9, avgMs: 96, p95Ms: 180, maxMs: 180 },
      { action: 'keyboard_type', label: '输入文字', total: 8, ok: 6, blocked: 1, declined: 0, timedOut: 0, failed: 1, successRate: 75.0, avgMs: 286, p95Ms: 520, maxMs: 520 },
      { action: 'keyboard_hotkey', label: '组合键', total: 6, ok: 6, blocked: 0, declined: 0, timedOut: 0, failed: 0, successRate: 100.0, avgMs: 74, p95Ms: 118, maxMs: 142 },
      { action: 'active_window', label: '读取前台窗口', total: 5, ok: 4, blocked: 1, declined: 0, timedOut: 0, failed: 0, successRate: 80.0, avgMs: 38, p95Ms: 62, maxMs: 64 },
      { action: 'mouse_scroll', label: '滚动滚轮', total: 4, ok: 2, blocked: 1, declined: 1, timedOut: 0, failed: 0, successRate: 50.0, avgMs: 112, p95Ms: 190, maxMs: 210 },
      { action: 'launch_app', label: '打开应用', total: 2, ok: 0, blocked: 1, declined: 1, timedOut: 1, failed: 0, successRate: 0.0, avgMs: 1420, p95Ms: 1420, maxMs: 1420 }
    ]
  };

  var PREVIEW_MODEL_USAGE = {
    sinceMs: Date.now() - 42 * 60 * 1000,
    calls: 6,
    promptTokens: 18420,
    completionTokens: 3210,
    totalTokens: 21630,
    reasoningTokens: 640,
    reasoningReportedCalls: 4,
    avgDurationMs: 2380,
    p95DurationMs: 5120,
    durationSamples: 6,
    avgFirstTokenMs: 640,
    p95FirstTokenMs: 1180,
    firstTokenSamples: 6,
    costUsd: 0.0186,
    costReportedCalls: 2,
    costMissingCalls: 4,
    lastModel: 'deepseek-v4-flash'
  };

  var PREVIEW_QUICK_USAGE = {
    total: 18,
    ok: 16,
    notExecuted: 2,
    chains: 3,
    lastKind: 'press_key',
    lastOutcome: 'ok'
  };

  var QUICK_KIND_LABELS = {
    launch_app: '打开应用',
    screenshot: '截图',
    scroll: '滚动',
    click_index: '点第几个',
    click_label: '按标签点击',
    hover_label: '按标签悬停',
    hover_index: '按序号悬停',
    type_text: '输入文本',
    clipboard_set: '写剪贴板',
    hotkey: '组合键',
    press_key: '单键',
    close_window: '关闭窗口',
    minimize_window: '最小化窗口',
    maximize_window: '最大化窗口',
    restore_window: '还原窗口',
    topmost_window: '窗口置顶',
    move_window: '移动/调整窗口',
    show_desktop: '显示桌面',
    activate_window: '切到窗口',
    mouse_move: '移动鼠标',
    click_at: '坐标点击',
    drag: '拖拽',
    drag_label: '按标签拖拽',
    chain: '多步链',
    stop: '急停'
  };

  function byId(id) { return document.getElementById(id); }

  function formatMs(ms) {
    var value = Math.max(0, Number(ms) || 0);
    if (value < 1000) return Math.round(value) + ' ms';
    return (value / 1000).toFixed(value >= 10000 ? 0 : 2) + ' s';
  }

  function formatRate(value) {
    var n = Math.max(0, Math.min(100, Number(value) || 0));
    return n.toFixed(n === 0 || n === 100 ? 0 : 1) + '%';
  }

  function formatClock(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function setRateClass(el, rate, total) {
    el.className = '';
    if (!total) return;
    if (rate >= 90) el.className = 'rate-good';
    else if (rate >= 70) el.className = 'rate-mid';
    else el.className = 'rate-low';
  }

  function render(metrics, modelUsage, quickUsage) {
    renderModelUsage(modelUsage);
    renderQuickUsage(quickUsage);
    var data = metrics && typeof metrics === 'object' ? metrics : {};
    var actions = Array.isArray(data.actions) ? data.actions.slice() : [];
    var total = Number(data.total) || 0;
    var ok = Number(data.ok) || 0;
    var rate = Number(data.successRate) || 0;

    byId('kpi-total').textContent = String(total);
    byId('kpi-rate').textContent = formatRate(rate);
    byId('kpi-rate-note').textContent = '成功 ' + ok + ' 次 · 其余为拦截、取消或失败';
    byId('kpi-avg').textContent = formatMs(data.avgMs);
    byId('kpi-p95').textContent = formatMs(data.p95Ms);
    byId('kpi-max-note').textContent = '最大 ' + formatMs(data.maxMs);

    byId('out-ok').textContent = String(Number(data.ok) || 0);
    byId('out-blocked').textContent = String(Number(data.blocked) || 0);
    byId('out-declined').textContent = String(Number(data.declined) || 0);
    byId('out-timeout').textContent = String(Number(data.timedOut) || 0);
    byId('out-failed').textContent = String(Number(data.failed) || 0);

    var since = formatClock(data.sinceMs);
    byId('subtitle').textContent = since
      ? '自 ' + since + ' 起累计 · 延迟与成功率看板'
      : '自本次启动起累计 · 延迟与成功率看板';
    byId('action-count').textContent = actions.length + ' 类动作';

    var tbody = byId('action-rows');
    var empty = byId('empty');
    tbody.textContent = '';
    if (!actions.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    var maxTotal = actions.reduce(function (max, row) {
      return Math.max(max, Number(row.total) || 0);
    }, 1);

    actions.forEach(function (row) {
      var tr = document.createElement('tr');
      var itemTotal = Number(row.total) || 0;
      var itemRate = Number(row.successRate) || 0;

      var nameCell = document.createElement('td');
      var nameWrap = document.createElement('div');
      nameWrap.className = 'action-cell';
      var track = document.createElement('span');
      track.className = 'bar-track';
      var fill = document.createElement('span');
      fill.className = 'bar-fill';
      fill.style.width = Math.max(6, Math.round((itemTotal / maxTotal) * 100)) + '%';
      track.appendChild(fill);
      var texts = document.createElement('span');
      var label = document.createElement('div');
      label.className = 'action-name';
      label.textContent = row.label || row.action || '桌面动作';
      var code = document.createElement('div');
      code.className = 'action-code';
      code.textContent = row.action || '';
      texts.appendChild(label);
      texts.appendChild(code);
      nameWrap.appendChild(track);
      nameWrap.appendChild(texts);
      nameCell.appendChild(nameWrap);
      tr.appendChild(nameCell);

      function numberCell(text, className) {
        var td = document.createElement('td');
        td.textContent = text;
        if (className) td.className = className;
        return td;
      }
      tr.appendChild(numberCell(String(itemTotal)));
      var rateCell = numberCell(formatRate(itemRate));
      setRateClass(rateCell, itemRate, itemTotal);
      rateCell.classList.add('rate');
      tr.appendChild(rateCell);
      tr.appendChild(numberCell(formatMs(row.avgMs)));
      tr.appendChild(numberCell(formatMs(row.p95Ms)));
      tr.appendChild(numberCell(formatMs(row.maxMs)));
      tbody.appendChild(tr);
    });
  }

  function formatTokens(value) {
    var n = Math.max(0, Math.round(Number(value) || 0));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatCost(value, reportedCalls) {
    if (!reportedCalls) return '—';
    var n = Number(value);
    if (!isFinite(n)) return '—';
    if (n === 0) return '$0';
    if (n < 0.0001) return '< $0.0001';
    return '$' + n.toFixed(n < 1 ? 4 : 2);
  }

  function renderModelUsage(usage) {
    var data = usage && typeof usage === 'object' ? usage : {};
    var calls = Number(data.calls) || 0;
    var reported = Number(data.costReportedCalls) || 0;
    var missing = Number(data.costMissingCalls) || 0;
    byId('model-calls').textContent = formatTokens(calls);
    byId('model-tokens').textContent = formatTokens(data.promptTokens) + ' / ' + formatTokens(data.completionTokens);
    var firstSamples = Number(data.firstTokenSamples) || 0;
    var durationSamples = Number(data.durationSamples) || 0;
    var firstText = firstSamples ? formatMs(data.avgFirstTokenMs) : '—';
    var totalText = durationSamples ? formatMs(data.avgDurationMs) : '—';
    byId('model-latency').textContent = firstText + ' · ' + totalText;
    byId('model-cost').textContent = formatCost(data.costUsd, reported);
    var note = byId('model-note');
    if (!calls) {
      note.textContent = '等待对话上报';
    } else {
      note.textContent = (data.lastModel ? '最近 ' + data.lastModel + ' · ' : '') +
        '成本已报 ' + reported + ' 次 / 缺报 ' + missing + ' 次';
    }
    byId('model-empty').hidden = calls > 0;
  }

  function renderQuickUsage(usage) {
    var data = usage && typeof usage === 'object' ? usage : {};
    var total = Number(data.total) || 0;
    var ok = Number(data.ok) || 0;
    var notExecuted = Number(data.notExecuted) || 0;
    var chains = Number(data.chains) || 0;
    byId('quick-total').textContent = formatTokens(total);
    byId('quick-ok').textContent = formatTokens(ok);
    byId('quick-not-executed').textContent = formatTokens(notExecuted);
    byId('quick-chains').textContent = formatTokens(chains);
    var note = byId('quick-note');
    if (!total) {
      note.textContent = '等待本地口令';
    } else {
      var kind = String(data.lastKind || '');
      var kindLabel = QUICK_KIND_LABELS[kind] || kind || '本地口令';
      var outcome = data.lastOutcome === 'ok'
        ? '成功'
        : (data.lastOutcome === 'partial' ? '部分完成' : '未执行');
      note.textContent = '最近：' + kindLabel + ' · ' + outcome + ' · 未调用模型';
    }
    byId('quick-empty').hidden = total > 0;
  }

  function setLive(online, label) {
    byId('live-label').textContent = label;
    byId('live-dot').style.background = online ? '#3ee0a1' : '#ffc857';
    byId('live-dot').style.boxShadow = online ? '0 0 8px #3ee0a1' : 'none';
  }

  function poll() {
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function') {
      setLive(false, '等待桌面端连接');
      return;
    }
    internals.invoke('desktop_hud_status').then(function (status) {
      var computer = (status && status.computer) || {};
      setLive(true, '实时刷新');
      render(computer.metrics || {}, computer.modelUsage || {}, computer.quickUsage || {});
    }).catch(function () {
      setLive(false, '连接中断，稍后重试');
    });
  }

  if (previewMode) {
    setLive(true, '预览数据');
    render(PREVIEW_METRICS, PREVIEW_MODEL_USAGE, PREVIEW_QUICK_USAGE);
  } else {
    poll();
    window.setInterval(poll, 1000);
  }
})();