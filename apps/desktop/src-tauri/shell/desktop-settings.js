(function () {
  'use strict';

  var previewMode = /(?:\?|&)preview=1(?:&|$)/.test(window.location.search);
  var PREVIEW = {
    actionSpeed: 'balanced',
    hudCorner: 'left',
    customInstructions: '跟我说中文，回答尽量简短；每次操作前先告诉我准备点哪里。'
  };
  var SPEEDS = ['deliberate', 'balanced', 'fast'];
  var CORNERS = ['center', 'left', 'right'];
  var state = { actionSpeed: 'balanced', hudCorner: 'center' };

  var textarea = document.getElementById('custom-instructions');
  var counter = document.getElementById('counter');
  var statusEl = document.getElementById('status');
  var saveBtn = document.getElementById('save');
  var speedButtons = Array.prototype.slice.call(document.querySelectorAll('[data-speed]'));
  var cornerButtons = Array.prototype.slice.call(document.querySelectorAll('[data-corner]'));

  function messageOf(err) {
    if (!err) return '未知错误';
    if (typeof err === 'string') return err;
    return String(err.message || err);
  }

  function setStatus(text, tone) {
    statusEl.textContent = text || '';
    statusEl.className = 'status' + (tone ? ' ' + tone : '');
  }

  function render() {
    speedButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-speed') === state.actionSpeed;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    cornerButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-corner') === state.hudCorner;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    counter.textContent = textarea.value.length + ' / 1200';
  }

  function applySettings(data) {
    var s = data && typeof data === 'object' ? data : {};
    state.actionSpeed = SPEEDS.indexOf(s.actionSpeed) >= 0 ? s.actionSpeed : 'balanced';
    state.hudCorner = CORNERS.indexOf(s.hudCorner) >= 0 ? s.hudCorner : 'center';
    textarea.value = typeof s.customInstructions === 'string' ? s.customInstructions : '';
    render();
  }

  function invoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function') {
      return Promise.reject(new Error('等待桌面端连接'));
    }
    return internals.invoke(cmd, args || {});
  }

  speedButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.actionSpeed = btn.getAttribute('data-speed');
      render();
      setStatus('', 'muted');
    });
  });
  cornerButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.hudCorner = btn.getAttribute('data-corner');
      render();
      setStatus('', 'muted');
    });
  });
  textarea.addEventListener('input', function () {
    render();
    setStatus('', 'muted');
  });

  function persist() {
    if (previewMode) {
      setStatus('预览模式：页面样式验收，不写入本机设置', 'muted');
      return;
    }
    var text = textarea.value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    saveBtn.disabled = true;
    setStatus('正在保存…', 'muted');
    invoke('desktop_hud_action', { action: 'speed:' + state.actionSpeed })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'corner:' + state.hudCorner });
      })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'instructions:' + text });
      })
      .then(function () {
        return invoke('desktop_skydive_settings_get');
      })
      .then(function (data) {
        applySettings(data);
        setStatus('已保存，下次语音操控生效', '');
      })
      .catch(function (err) {
        setStatus('保存失败：' + messageOf(err), 'error');
      })
      .then(function () {
        saveBtn.disabled = false;
      });
  }

  saveBtn.addEventListener('click', persist);

  if (previewMode) {
    applySettings(PREVIEW);
    setStatus('预览模式：页面样式验收，不写入本机设置', 'muted');
    return;
  }

  invoke('desktop_skydive_settings_get')
    .then(function (data) {
      applySettings(data);
      setStatus('', 'muted');
    })
    .catch(function (err) {
      setStatus('读取设置失败：' + messageOf(err), 'error');
    });
})();