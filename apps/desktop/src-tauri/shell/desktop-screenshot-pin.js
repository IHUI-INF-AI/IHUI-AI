// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 截屏贴图置顶窗口页面(平台独占:Windows 桌面端):显示选区成品图,按住拖动窗口,
 * 悬停右上角出现关闭按钮;Esc / 右键 / 双击也可关闭。窗口创建/销毁与原生拖动由 Rust 负责。
 */
;(function () {
  'use strict'

  var img = document.getElementById('pinImage')
  var closeBtn = document.getElementById('pinClose')
  var tipEl = document.getElementById('pinTip')
  var closing = false

  function invoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__
    if (!internals || typeof internals.invoke !== 'function') {
      return Promise.reject(new Error('等待桌面端连接'))
    }
    return internals.invoke(cmd, args || {})
  }

  function errorText(err) {
    if (!err) return '未知错误'
    if (typeof err === 'string') return err
    if (typeof err.message === 'string' && err.message) return err.message
    return String(err)
  }

  function closePin() {
    if (closing) return
    closing = true
    invoke('screenshot_pin_close').catch(function () {
      closing = false
    })
  }

  function startDrag(e) {
    if (e.button !== 0) return
    if (e.target === closeBtn) return
    e.preventDefault()
    invoke('screenshot_pin_drag').catch(function () {})
  }

  document.addEventListener('pointerdown', startDrag)
  document.addEventListener('dblclick', function (e) {
    e.preventDefault()
    closePin()
  })
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault()
    closePin()
  })
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      e.preventDefault()
      closePin()
    }
  })
  closeBtn.addEventListener('pointerdown', function (e) {
    e.stopPropagation()
  })
  closeBtn.addEventListener('click', function (e) {
    e.preventDefault()
    e.stopPropagation()
    closePin()
  })

  invoke('screenshot_pin_init')
    .then(function (data) {
      if (!data || !data.image) throw new Error('贴图画面为空')
      img.onload = function () {
        invoke('screenshot_pin_ready').catch(function () {})
      }
      img.onerror = function () {
        tipEl.textContent = '贴图画面解码失败'
        tipEl.hidden = false
      }
      img.src = String(data.image)
    })
    .catch(function (err) {
      tipEl.textContent = '贴图加载失败：' + errorText(err)
      tipEl.hidden = false
    })
})()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
