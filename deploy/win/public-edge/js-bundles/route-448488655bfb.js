// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

;(function () {
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [41770, 94209],
    {
      32939: (e, t, r) => {
        'use strict'
        r.d(t, { T: () => n, a: () => o })
        var i = r(446077)
        let s = (0, i.createContext)({})
        function o({
          children: e,
          size: t,
          color: r,
          strokeWidth: n,
          absoluteStrokeWidth: l,
          className: a,
        }) {
          let u = (0, i.useMemo)(
            () => ({ size: t, color: r, strokeWidth: n, absoluteStrokeWidth: l, className: a }),
            [t, r, n, l, a],
          )
          return (0, i.createElement)(s.Provider, { value: u }, e)
        }
        let n = () => (0, i.useContext)(s)
      },
      528910: (e, t, r) => {
        Promise.resolve().then(r.bind(r, 658595))
      },
      658595: (e, t, r) => {
        'use strict'
        r.d(t, { default: () => l })
        var i = r(446077),
          s = {
            xmlns: 'http://www.w3.org/2000/svg',
            width: 24,
            height: 24,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          },
          o = r(750091),
          n = r(32939)
        let l = (0, i.forwardRef)(
          (
            {
              color: e,
              size: t,
              strokeWidth: r,
              absoluteStrokeWidth: l,
              className: a = '',
              children: u,
              iconNode: d,
              ...h
            },
            c,
          ) => {
            let {
                size: m = 24,
                strokeWidth: k = 2,
                absoluteStrokeWidth: f = !1,
                color: w = 'currentColor',
                className: v = '',
              } = (0, n.T)() ?? {},
              N = (l ?? f) ? (24 * Number(r ?? k)) / Number(t ?? m) : (r ?? k)
            return (0, i.createElement)(
              'svg',
              {
                ref: c,
                ...s,
                width: t ?? m ?? s.width,
                height: t ?? m ?? s.height,
                stroke: e ?? w,
                strokeWidth: N,
                className: (0, o.z)('lucide', v, a),
                ...(!u &&
                  !((e) => {
                    for (let t in e)
                      if (t.startsWith('aria-') || 'role' === t || 'title' === t) return !0
                    return !1
                  })(h) && { 'aria-hidden': 'true' }),
                ...h,
              },
              [...d.map(([e, t]) => (0, i.createElement)(e, t)), ...(Array.isArray(u) ? u : [u])],
            )
          },
        )
      },
      750091: (e, t, r) => {
        'use strict'
        r.d(t, { z: () => i })
        let i = (...e) =>
          e
            .filter((e, t, r) => !!e && '' !== e.trim() && r.indexOf(e) === t)
            .join(' ')
            .trim()
      },
    },
    (e) => {
      ;(e.O(0, [30127, 64910, 77358], () => e((e.s = 528910))), (_N_E = e.O()))
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [42353],
    {
      8378: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('trash-2', [
          ['path', { d: 'M10 11v6', key: 'nco0om' }],
          ['path', { d: 'M14 11v6', key: 'outv1u' }],
          ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', key: 'miytrc' }],
          ['path', { d: 'M3 6h18', key: 'd0wm0j' }],
          ['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2', key: 'e791ji' }],
        ])
      },
      8926: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('code-xml', [
          ['path', { d: 'm18 16 4-4-4-4', key: '1inbqp' }],
          ['path', { d: 'm6 8-4 4 4 4', key: '15zrgr' }],
          ['path', { d: 'm14.5 4-5 16', key: 'e7oirm' }],
        ])
      },
      27745: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('phone', [
          [
            'path',
            {
              d: 'M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384',
              key: '9njp5v',
            },
          ],
        ])
      },
      81176: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('lock', [
          ['rect', { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2', key: '1w4ew1' }],
          ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4', key: 'fwvmzm' }],
        ])
      },
      119986: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('database', [
          ['ellipse', { cx: '12', cy: '5', rx: '9', ry: '3', key: 'msslwz' }],
          ['path', { d: 'M3 5V19A9 3 0 0 0 21 19V5', key: '1wlel7' }],
          ['path', { d: 'M3 12A9 3 0 0 0 21 12', key: 'mv7ke4' }],
        ])
      },
      161365: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('earth', [
          ['path', { d: 'M21.54 15H17a2 2 0 0 0-2 2v4.54', key: '1djwo0' }],
          [
            'path',
            {
              d: 'M7 3.34V5a3 3 0 0 0 3 3a2 2 0 0 1 2 2c0 1.1.9 2 2 2a2 2 0 0 0 2-2c0-1.1.9-2 2-2h3.17',
              key: '1tzkfa',
            },
          ],
          [
            'path',
            { d: 'M11 21.95V18a2 2 0 0 0-2-2a2 2 0 0 1-2-2v-1a2 2 0 0 0-2-2H2.05', key: '14pb5j' },
          ],
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
        ])
      },
      173658: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('wifi', [
          ['path', { d: 'M12 20h.01', key: 'zekei9' }],
          ['path', { d: 'M2 8.82a15 15 0 0 1 20 0', key: 'dnpr2z' }],
          ['path', { d: 'M5 12.859a10 10 0 0 1 14 0', key: '1x1e6c' }],
          ['path', { d: 'M8.5 16.429a5 5 0 0 1 7 0', key: '1bycff' }],
        ])
      },
      211204: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('mail', [
          ['path', { d: 'm22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7', key: '132q7q' }],
          ['rect', { x: '2', y: '4', width: '20', height: '16', rx: '2', key: 'izxlao' }],
        ])
      },
      216428: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('newspaper', [
          ['path', { d: 'M15 18h-5', key: '95g1m2' }],
          ['path', { d: 'M18 14h-8', key: 'sponae' }],
          [
            'path',
            {
              d: 'M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2',
              key: '39pd36',
            },
          ],
          ['rect', { width: '8', height: '4', x: '10', y: '6', rx: '1', key: 'aywv1n' }],
        ])
      },
      221532: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('building-2', [
          ['path', { d: 'M10 12h4', key: 'a56b0p' }],
          ['path', { d: 'M10 8h4', key: '1sr2af' }],
          ['path', { d: 'M14 21v-3a2 2 0 0 0-4 0v3', key: '1rgiei' }],
          [
            'path',
            {
              d: 'M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2',
              key: 'secmi2',
            },
          ],
          ['path', { d: 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16', key: '16ra0t' }],
        ])
      },
      264902: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('wifi-off', [
          ['path', { d: 'M12 20h.01', key: 'zekei9' }],
          ['path', { d: 'M8.5 16.429a5 5 0 0 1 7 0', key: '1bycff' }],
          ['path', { d: 'M5 12.859a10 10 0 0 1 5.17-2.69', key: '1dl1wf' }],
          ['path', { d: 'M19 12.859a10 10 0 0 0-2.007-1.523', key: '4k23kn' }],
          ['path', { d: 'M2 8.82a15 15 0 0 1 4.177-2.643', key: '1grhjp' }],
          ['path', { d: 'M22 8.82a15 15 0 0 0-11.288-3.764', key: 'z3jwby' }],
          ['path', { d: 'm2 2 20 20', key: '1ooewy' }],
        ])
      },
      294153: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('users', [
          ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', key: '1yyitq' }],
          ['path', { d: 'M16 3.128a4 4 0 0 1 0 7.744', key: '16gr8j' }],
          ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87', key: 'kshegd' }],
          ['circle', { cx: '9', cy: '7', r: '4', key: 'nufk8' }],
        ])
      },
      302479: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('clock-3', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['path', { d: 'M12 6v6h4', key: '135r8i' }],
        ])
      },
      305474: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('layout-grid', [
          ['rect', { width: '7', height: '7', x: '3', y: '3', rx: '1', key: '1g98yp' }],
          ['rect', { width: '7', height: '7', x: '14', y: '3', rx: '1', key: '6d4xhi' }],
          ['rect', { width: '7', height: '7', x: '14', y: '14', rx: '1', key: 'nxv5o0' }],
          ['rect', { width: '7', height: '7', x: '3', y: '14', rx: '1', key: '1bb6yr' }],
        ])
      },
      315552: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('user', [
          ['path', { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', key: '975kel' }],
          ['circle', { cx: '12', cy: '7', r: '4', key: '17ys0d' }],
        ])
      },
      334162: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('maximize-2', [
          ['path', { d: 'M15 3h6v6', key: '1q9fwt' }],
          ['path', { d: 'm21 3-7 7', key: '1l2asr' }],
          ['path', { d: 'm3 21 7-7', key: 'tjx5ai' }],
          ['path', { d: 'M9 21H3v-6', key: 'wtvkvv' }],
        ])
      },
      341594: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-clock', [
          [
            'path',
            {
              d: 'M16 22h2a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v2.85',
              key: 'ryk6xj',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['path', { d: 'M8 14v2.2l1.6 1', key: '6m4bie' }],
          ['circle', { cx: '8', cy: '16', r: '6', key: '10v15b' }],
        ])
      },
      365355: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('external-link', [
          ['path', { d: 'M15 3h6v6', key: '1q9fwt' }],
          ['path', { d: 'M10 14 21 3', key: 'gplh6r' }],
          [
            'path',
            { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6', key: 'a6xqqp' },
          ],
        ])
      },
      403755: (e, a, t) => {
        t.d(a, { ai: () => d })
        var h = t(450315),
          y = t(465247)
        function d(e) {
          return h.qG(y.rSt, e)
        }
      },
      450397: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('plus', [
          ['path', { d: 'M5 12h14', key: '1ays0h' }],
          ['path', { d: 'M12 5v14', key: 's699le' }],
        ])
      },
      531781: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-up', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['path', { d: 'M12 12v6', key: '3ahymv' }],
          ['path', { d: 'm15 15-3-3-3 3', key: '15xj92' }],
        ])
      },
      580882: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('circle-check', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['path', { d: 'm16 9-5.5 5.5L8 12', key: 'xofnsj' }],
        ])
      },
      585248: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shopping-bag', [
          ['path', { d: 'M16 10a4 4 0 0 1-8 0', key: '1ltviw' }],
          ['path', { d: 'M3.103 6.034h17.794', key: 'awc11p' }],
          [
            'path',
            {
              d: 'M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z',
              key: 'o988cm',
            },
          ],
        ])
      },
      594325: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shield-check', [
          [
            'path',
            {
              d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
              key: 'oel41y',
            },
          ],
          ['path', { d: 'm9 12 2 2 4-4', key: 'dzmm74' }],
        ])
      },
      619547: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('settings-2', [
          ['path', { d: 'M14 17H5', key: 'gfn3mx' }],
          ['path', { d: 'M19 7h-9', key: '6i9tg' }],
          ['circle', { cx: '17', cy: '17', r: '3', key: '18b49y' }],
          ['circle', { cx: '7', cy: '7', r: '3', key: 'dfmy0x' }],
        ])
      },
      645206: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('rocket', [
          ['path', { d: 'M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5', key: 'qeys4' }],
          [
            'path',
            {
              d: 'M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09',
              key: 'u4xsad',
            },
          ],
          [
            'path',
            {
              d: 'M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z',
              key: '676m9',
            },
          ],
          ['path', { d: 'M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05', key: '92ym6u' }],
        ])
      },
      660493: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('compass', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          [
            'path',
            {
              d: 'm16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z',
              key: '9ktpf1',
            },
          ],
        ])
      },
      717019: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('calendar-days', [
          ['path', { d: 'M8 2v3', key: '1ioesn' }],
          ['path', { d: 'M16 2v3', key: 'otl347' }],
          ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '2', key: 'h1oib' }],
          ['path', { d: 'M3 9h18', key: '1pudct' }],
          ['path', { d: 'M8 13h.01', key: '1sbv64' }],
          ['path', { d: 'M12 13h.01', key: 'y0uutt' }],
          ['path', { d: 'M16 13h.01', key: 'wip0gl' }],
          ['path', { d: 'M8 17h.01', key: 'p3bg7i' }],
          ['path', { d: 'M12 17h.01', key: 'p32p05' }],
          ['path', { d: 'M16 17h.01', key: 'ql8jdd' }],
        ])
      },
      718578: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('image', [
          ['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2', ry: '2', key: '1m3agn' }],
          ['circle', { cx: '9', cy: '9', r: '2', key: 'af1f0g' }],
          ['path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21', key: '1xmnt7' }],
        ])
      },
      720624: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('minimize-2', [
          ['path', { d: 'm14 10 7-7', key: 'oa77jy' }],
          ['path', { d: 'M20 10h-6V4', key: 'mjg0md' }],
          ['path', { d: 'm3 21 7-7', key: 'tjx5ai' }],
          ['path', { d: 'M4 14h6v6', key: 'rmj7iw' }],
        ])
      },
      730131: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-text', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['path', { d: 'M10 9H8', key: 'b1mrlr' }],
          ['path', { d: 'M16 13H8', key: 't4e002' }],
          ['path', { d: 'M16 17H8', key: 'z1uh3a' }],
        ])
      },
      778418: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('bell', [
          ['path', { d: 'M10.268 21a2 2 0 0 0 3.464 0', key: 'vwvbt9' }],
          [
            'path',
            {
              d: 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326',
              key: '11g9vi',
            },
          ],
        ])
      },
      834578: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shield', [
          [
            'path',
            {
              d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
              key: 'oel41y',
            },
          ],
        ])
      },
      891703: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('send', [
          [
            'path',
            {
              d: 'M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z',
              key: '1ffxy3',
            },
          ],
          ['path', { d: 'm21.854 2.147-10.94 10.939', key: '12cjpa' }],
        ])
      },
      896162: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('copy', [
          ['rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2', key: '17jyea' }],
          ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2', key: 'zix9uf' }],
        ])
      },
      910094: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('arrow-left', [
          ['path', { d: 'm12 19-7-7 7-7', key: '1l729n' }],
          ['path', { d: 'M19 12H5', key: 'x3x0zl' }],
        ])
      },
      956166: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('chart-column', [
          ['path', { d: 'M3 3v16a2 2 0 0 0 2 2h16', key: 'c24i48' }],
          ['path', { d: 'M18 17V9', key: '2bz60n' }],
          ['path', { d: 'M13 17V5', key: '1frdt8' }],
          ['path', { d: 'M8 17v-3', key: '17ska0' }],
        ])
      },
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [15478],
    {
      715478: (e, t, r) => {
        r.d(t, { iq: () => O })
        var n = r(446077),
          s = r(233287),
          a = r(167544),
          i = r(355099)
        let o = (0, r(673549).F)(),
          l = (0, a.Pe)({
            transport: o,
            persistKey: 'ihui-user',
            version: 0,
            partialize: (e) => ({
              profile: e.profile,
              statistics: e.statistics,
              following: e.following,
              followers: e.followers,
            }),
          }),
          u = l.setState
        u({
          statistics: null,
          following: 0,
          followers: 0,
          setStatistics: (e) => {
            e
              ? u({ statistics: e, following: e.followingCount, followers: e.fansCount })
              : u({ statistics: e })
          },
          fetchProfile: async () => {
            l.setState({ loading: !0, error: null })
            try {
              let e = await (0, i.E$)()
              if (!e.success) return void l.setState({ loading: !1, error: e.error })
              l.setState({ profile: e.data, loading: !1 })
            } catch (e) {
              l.setState({
                loading: !1,
                error: e instanceof Error ? e.message : '加载用户信息失败',
              })
            }
          },
        })
        let f = l.useUserStore
        var c = r(426277),
          d = r(102069),
          h = r(744909),
          w = r(233705),
          k = r(561683),
          g = r(991642),
          y = r(538970)
        async function p() {
          let e = await (0, w.i)()
          return e ? { accessToken: e, refreshToken: s.n.getState().refreshToken ?? void 0 } : null
        }
        async function m() {
          return !!(
            s.n.getState().isAuthenticated ||
            (0, c.VF)() ||
            (0, c.Yo)() ||
            (0, d.ui)() ||
            (0, g.Bg)()
          )
        }
        let S = [5e3, 15e3],
          T = null,
          v = 0
        function E(e) {
          T ||
            v >= S.length ||
            (T = setTimeout(() => {
              ;((T = null),
                (v += 1),
                e === x &&
                  (0, w.i)()
                    .then((t) => {
                      if (t) {
                        ;(I({ ready: !0, error: null }, e), (v = 0))
                        return
                      }
                      E(e)
                    })
                    .catch(() => E(e)))
            }, S[v]))
        }
        let C = { ready: !1, error: null },
          b = null,
          x = 0,
          N = new Set()
        function I(e, t) {
          if (t === x) for (let t of ((C = e), N)) t(e)
        }
        function O(e) {
          let t = e?.forceAttempt === !0,
            r = (0, s.n)((e) => e.token),
            a = (0, s.n)((e) => e.isAuthenticated),
            i = (0, s.n)((e) => e.setUser),
            o = (0, s.n)((e) => e.setToken),
            l = (0, s.n)((e) => e.expireSession),
            u = (0, s.n)((e) => e.logout),
            d = f((e) => e.fetchProfile),
            [w, S] = n.useState(C)
          n.useEffect(
            () => (
              N.add(S),
              (C.ready || C.error) && S(C),
              () => {
                N.delete(S)
              }
            ),
            [],
          )
          let T = w.ready,
            v = w.error
          return (
            n.useEffect(() => {
              if (!t && (C.ready || b)) return
              let e = !1,
                n = (e) => I({ ...C, ready: e }, x)
              async function a() {
                let a = s.n.persist
                if (a?.rehydrate)
                  try {
                    await a.rehydrate()
                  } catch {}
                if (!(0, k.dB)({ sessionLoggedOut: g.Zn })) {
                  ;(u(), n(!0))
                  return
                }
                let w = r
                if (w) o(w, s.n.getState().refreshToken)
                else {
                  let r = (0, c.VF)()
                  if (r) ((w = r), o(r, s.n.getState().refreshToken))
                  else {
                    if (!(t || (await m()))) return void n(!0)
                    let r = await p()
                    if (e) return
                    if (r) ((w = r.accessToken), o(r.accessToken, r.refreshToken ?? null))
                    else {
                      ;((0, k.n)((0, h.kv)())
                        ? l()
                        : (console.info(
                            '[web-auth] silent refresh hit transient failure (network/5xx), keeping session state; auto-login marker NOT written',
                          ),
                          E(x)),
                        n(!0))
                      return
                    }
                  }
                }
                n(!0)
                try {
                  let t = await (0, h.Zq)('/auth/me')
                  if (e || e) return
                  if (t.success) {
                    let e = t.data.user
                    ;(i({
                      id: e.id,
                      nickname: e.nickname,
                      avatar: e.avatar,
                      phone: e.phone,
                      roleId: e.roleId,
                      username: e.username,
                      status: e.status,
                    }),
                      f.setState({ profile: e, loading: !1 }),
                      'function' == typeof d && (await d()))
                  } else {
                    let t = await p()
                    if (e) return
                    if (t) {
                      o(t.accessToken, t.refreshToken ?? null)
                      let r = await (0, h.Zq)('/auth/me')
                      if (!e && r.success) {
                        let e = r.data.user
                        ;(i({
                          id: e.id,
                          nickname: e.nickname,
                          avatar: e.avatar,
                          phone: e.phone,
                          roleId: e.roleId,
                          username: e.username,
                          status: e.status,
                        }),
                          await d())
                      } else if (!e) {
                        let e = (0, k.EC)(r.status, r.success ? void 0 : r.errorCode)
                        ;(0, k.n)(e)
                          ? l()
                          : console.info(
                              '[web-auth] /auth/me retry failed transiently after refresh, keeping session state; auto-login marker NOT written',
                            )
                      }
                    } else
                      e ||
                        ((0, k.n)((0, h.kv)())
                          ? l()
                          : (console.info(
                              '[web-auth] silent refresh hit transient failure (network/5xx), keeping session state; auto-login marker NOT written',
                            ),
                            E(x)))
                  }
                } catch (r) {
                  let t
                  e || ((t = r instanceof Error ? r.message : '引导失败'), I({ ...C, error: t }, x))
                } finally {
                  e || n(!0)
                }
              }
              let w = {}
              return (
                (b = w),
                (0, y.wW)(),
                (async () => {
                  try {
                    await a()
                  } finally {
                    ;((0, y.y$)(), b === w && (b = null), n(!0))
                  }
                })(),
                () => {
                  e = !0
                }
              )
            }, [t]),
            { ready: T, isAuthenticated: a, error: v }
          )
        }
      },
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [57481],
    {
      157481: (e, t, a) => {
        a.d(t, { MainShell: () => t2 })
        var s = a(32649),
          l = a(446077),
          r = a(210026),
          n = a.n(r),
          i = a(209503),
          o = a(161469),
          d = a(585248),
          c = a(294153),
          m = a(221532),
          p = a(216428),
          h = a(315552),
          x = a(263120),
          u = a(233287),
          b = a(474823),
          f = a(915724),
          g = a(54013),
          y = a(478021),
          v = a(853231),
          j = a(766231)
        function w() {
          let e = (0, o.c)('errors'),
            t = (0, y.HN)((e) => e.errors),
            a = (0, y.HN)((e) => e.dropped),
            l = (0, y.HN)((e) => e.clearError),
            r = (0, y.HN)((e) => e.clearAll)
          return 0 === t.length
            ? null
            : (0, s.jsxs)('div', {
                className: 'flex flex-col gap-1.5 px-3 pt-2',
                role: 'region',
                'aria-label': e('region'),
                children: [
                  t.map((t) =>
                    (0, s.jsxs)(
                      'div',
                      {
                        className:
                          'animate-error-slide-down flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-body text-destructive',
                        role: 'alert',
                        children: [
                          (0, s.jsx)(f.A, { className: 'mt-0.5 h-4 w-4 flex-shrink-0' }),
                          (0, s.jsx)('span', {
                            className: 'flex-1 break-words',
                            children: t.message,
                          }),
                          (0, s.jsx)(j.B, {
                            type: 'button',
                            onClick: () => l(t.id),
                            className:
                              'flex-shrink-0 rounded-md p-0.5 transition-colors hover:bg-destructive/20',
                            'aria-label': e('dismiss'),
                            children: (0, s.jsx)(g.A, { className: 'h-3.5 w-3.5' }),
                          }),
                        ],
                      },
                      t.id,
                    ),
                  ),
                  a > 0
                    ? (0, s.jsx)('div', {
                        'data-testid': 'error-banner-dropped',
                        className: 'text-label text-muted-foreground',
                        role: 'status',
                        children: (0, v.N)(a),
                      })
                    : null,
                  t.length > 1
                    ? (0, s.jsx)('button', {
                        type: 'button',
                        onClick: r,
                        className:
                          'self-end text-label text-muted-foreground transition-colors hover:text-foreground',
                        children: e('clearAll'),
                      })
                    : null,
                ],
              })
        }
        var N = a(264902),
          k = a(173658),
          $ = a(856044),
          C = a(20406),
          A = a(102069)
        async function S(e) {
          let t = performance.now(),
            a = new AbortController(),
            s = setTimeout(() => a.abort(), 5e3)
          try {
            let s = await fetch(e, { cache: 'no-store', signal: a.signal })
            return {
              target: e,
              kind: 'response',
              httpStatus: s.status,
              latencyMs: Math.round(performance.now() - t),
            }
          } catch (a) {
            return a instanceof DOMException && 'AbortError' === a.name
              ? { target: e, kind: 'timeout', latencyMs: Math.round(performance.now() - t) }
              : { target: e, kind: 'unreachable', detail: String(a) }
          } finally {
            clearTimeout(s)
          }
        }
        async function K() {
          return {
            deviceSignal:
              'u' < typeof navigator || 'boolean' != typeof navigator.onLine
                ? 'unknown'
                : navigator.onLine
                  ? 'online'
                  : 'offline',
            samples: [await S(`${(0, A.pi)()}/api/health`)],
          }
        }
        let I = (0, C.f)({ probeRound: K, intervalMs: 3e4, retryIntervalMs: 1e4 }),
          P = {
            offline: 'var(--color-danger)',
            slow: 'var(--color-warning-amber-text)',
            unconfirmed: 'var(--color-info-text)',
          },
          R = { offline: N.A, slow: k.A, unconfirmed: f.A },
          L = { offline: 'deviceOffline', slow: 'slow' }
        function E() {
          let e = (0, o.c)('connectivity'),
            { banner: t, reason: a } = (function () {
              let e = I(),
                { refresh: t } = e
              return (
                l.useEffect(() => {
                  let e = () => t(),
                    a = () => {
                      'visible' === document.visibilityState && t()
                    }
                  return (
                    window.addEventListener('online', e),
                    window.addEventListener('offline', e),
                    document.addEventListener('visibilitychange', a),
                    () => {
                      ;(window.removeEventListener('online', e),
                        window.removeEventListener('offline', e),
                        document.removeEventListener('visibilitychange', a))
                    }
                  )
                }, [t]),
                e
              )
            })()
          if ('none' === t) return null
          let r = R[t],
            n =
              'unconfirmed' === t
                ? 'probe-target-unreachable' === a
                  ? 'serverUnreachable'
                  : 'probeUnavailable'
                : L[t]
          return (0, s.jsx)('div', {
            className:
              'pointer-events-none fixed inset-x-0 top-20 z-[9999] flex justify-center px-4',
            children: (0, s.jsxs)('div', {
              role: 'status',
              'aria-live': 'polite',
              'data-testid': 'connectivity-banner',
              'data-kind': t,
              className:
                'animate-error-slide-down flex max-w-[80%] items-center gap-2 rounded-xl border border-stroke-default px-4 py-2.5 text-body text-foreground shadow-elevation-lg bg-card',
              children: [
                (0, s.jsx)(r, {
                  className: 'h-[18px] w-[18px] shrink-0',
                  style: { color: P[t] },
                  'aria-hidden': !0,
                }),
                (0, s.jsxs)('span', {
                  className: 'flex-1',
                  children: [
                    e(n),
                    'offline' === t &&
                      (0, $.KwR)() &&
                      (0, s.jsx)('span', {
                        className: 'ml-1 opacity-80',
                        children: e('hostLocalAvailable'),
                      }),
                  ],
                }),
              ],
            }),
          })
        }
        var M = a(578411),
          q = a(832333),
          Y = a(720624),
          T = a(365355),
          O = a(305474),
          z = a(81176),
          U = a(450397),
          _ = a(910094),
          D = a(51739),
          B = a(619547),
          V = a(119986),
          F = a(645206),
          H = a(390417),
          W = a(896162),
          J = a(334162),
          G = a(950772),
          Q = a(524566),
          Z = a(570107),
          X = a(878942),
          ee = a(291754),
          et = a(820025),
          ea = a(660493)
        let es = l.createContext(null)
        function el() {
          let e = l.useContext(es)
          if (!e) throw Error('useGenAppRender 必须在 GenAppRenderProvider 内使用')
          return e
        }
        function er({ app: e, mode: t, role: a, collections: r, children: n }) {
          let [i, o] = l.useState(0),
            d = l.useMemo(() => new Map(r.map((e) => [e.key, e])), [r]),
            c = 'edit' === t || 'owner' === a || 'data_manager' === a,
            m = l.useCallback(() => o((e) => e + 1), []),
            p = l.useCallback(
              async (s, l = {}) => {
                if ('edit' === t) {
                  let t = await (0, et.VI)(e.id, { collection: s, ...l })
                  return { items: t.items, total: t.total, canManage: t.canManage ?? c }
                }
                if ('owner' === a || 'data_manager' === a) {
                  let t = await (0, et.VI)(e.id, { collection: s, ...l })
                  return { items: t.items, total: t.total, canManage: !0 }
                }
                let r = await (0, et.cm)(e.shortCode, s, l)
                return { items: r.items, total: r.total, canManage: !1 }
              },
              [e.id, e.shortCode, c, t, a],
            ),
            h = l.useCallback(
              async (a, s) =>
                'edit' === t
                  ? (0, et.eC)(e.id, { collection: a, data: s })
                  : (0, et.bL)(e.shortCode, a, s),
              [e.id, e.shortCode, t],
            ),
            x = l.useCallback(
              async (a, s, l) =>
                'edit' === t ? (0, et.Fo)(e.id, s, l) : (0, et.YB)(e.shortCode, a, s, l),
              [e.id, e.shortCode, t],
            ),
            u = l.useCallback(async (t, a) => (0, et.Ab)(e.id, t, a), [e.id]),
            b = l.useCallback(
              async (s) => {
                if ('edit' !== t && 'visitor' === a)
                  throw Error('公开页访客不能直接发起外网请求，请由应用管理方在编辑态使用')
                let l = await (0, et.jd)(e.id, {
                    blockId: s.blockId,
                    url: s.url,
                    method: s.method ?? 'GET',
                  }),
                  r = Date.now() + 45e3
                for (; Date.now() < r;) {
                  await new Promise((e) => window.setTimeout(e, 1200))
                  let t = (await (0, et.uc)(e.id)).find((e) => e.id === l.id)
                  if (t?.status === 'rejected') throw Error('管理方拒绝了这次外网请求')
                  if (t?.status === 'approved')
                    return (0, et.kD)(e.id, l.id, {
                      url: s.url,
                      method: s.method ?? 'GET',
                      body: s.body,
                    })
                }
                throw Error('管理方未在时限内确认，外网请求已自动拒绝')
              },
              [e.id, t, a],
            ),
            f = l.useCallback(
              async (s) => {
                let l = 'public' === t && 'visitor' === a && 'published' === e.status
                if (!c && !l) throw Error('当前页面不允许上传文件')
                return (0, et.zW)(e.id, s)
              },
              [e.id, e.status, c, t, a],
            ),
            g = l.useCallback(
              async (s) =>
                ('edit' === t || 'owner' === a || 'data_manager' === a
                  ? await (0, et.r)(e.id, s)
                  : await (0, et.uD)(e.shortCode, s)
                ).url,
              [e.id, e.shortCode, t, a],
            ),
            y = l.useMemo(
              () => ({
                app: e,
                mode: t,
                role: a,
                canManage: c,
                collections: r,
                collectionMap: d,
                reloadKey: i,
                refresh: m,
                listCollectionRecords: p,
                submitCollectionRecord: h,
                updateOwnRecord: x,
                reviewCollectionRecord: u,
                requestExternalFetch: b,
                uploadAsset: f,
                resolveAssetUrl: g,
              }),
              [e, t, a, c, r, d, i, m, p, h, x, u, b, f, g],
            )
          return (0, s.jsx)(es.Provider, { value: y, children: n })
        }
        var en = a(834578),
          ei = a(516468)
        let eo = 'ihui-gen-app-bridge',
          ed = 'ihui-gen-app-bridge-result'
        function ec(e) {
          return e
            ? ` nonce="${e.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`
            : ''
        }
        function em(e, t, a) {
          return (e.dataScopes ?? []).some((e) => {
            if (e.collection !== t) return !1
            let s = e.mode ?? 'read'
            return 'readwrite' === s || s === a
          })
        }
        function ep(e) {
          return `<script${ec(e)}>
(() => {
  let seq = 0;
  const pending = new Map();
  const call = (type, payload = {}) => new Promise((resolve, reject) => {
    const id = 'req-' + (++seq);
    pending.set(id, { resolve, reject });
    parent.postMessage({ channel: '${eo}', type, id, payload }, '*');
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); reject(new Error('请求超时')); }
    }, 70000);
  });
  window.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.channel !== '${ed}' || !data.id) return;
    const item = pending.get(data.id);
    if (!item) return;
    pending.delete(data.id);
    if (data.ok) item.resolve(data.data);
    else item.reject(new Error(data.error || '请求失败'));
  });
  window.GenAppBridge = {
    query: (collection, options = {}) => call('query', { collection, ...options }),
    mutate: (collection, data) => call('mutate', { collection, data }),
    navigate: (path) => call('navigate', { path }),
    toast: (message) => call('toast', { message }),
    resize: (height) => call('resize', { height }),
    ui: {
      upload: (file) => call('upload', { file }),
    },
    net: {
      fetch: (url, options = {}) => call('net', { url, ...options }),
    },
  };
})();
<\/script>`
        }
        function eh({ block: e }) {
          let t = el(),
            a = l.useRef(null),
            [r, n] = l.useState(360),
            [i, o] = l.useState(0),
            [d, c] = l.useState(null),
            [m, p] = l.useState(!1),
            [h, x] = l.useState(''),
            u = l.useMemo(() => {
              let t
              return (t = (e.meta ?? {}).manifest) && 'object' == typeof t ? t : {}
            }, [e]),
            b = l.useMemo(
              () =>
                (function (e, t) {
                  var a
                  let s = `<style>
    *{box-sizing:border-box} body{margin:0;font-family:var(--font-sans, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif);color:#0f172a;background:#fff;line-height:1.6}
    button,input,select,textarea{font:inherit} a{color:inherit}
  </style>`,
                    l =
                      ((a = e.code ?? ''),
                      t
                        ? a
                            .replace(/\snonce=("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
                            .replace(/<script\b/gi, `<script${ec(t)}`)
                        : a)
                  if ('custom_html' === e.type) {
                    let e = ep(t)
                    return /<head[\s>]/i.test(l)
                      ? l.replace(/<head([^>]*)>/i, `<head$1>${e}`)
                      : /<html[\s>]/i.test(l)
                        ? l.replace(/<html([^>]*)>/i, `<html$1><head>${e}</head>`)
                        : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${s}${e}</head><body>${l}</body></html>`
                  }
                  let r = 'string' == typeof e.meta?.compiledCode ? e.meta.compiledCode : ''
                  return r
                    ? `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${s}</head><body><div id="root"></div>${ep(t)}<script${ec(t)}>${r.replace(/<\/script/gi, '<\\/script')}<\/script></body></html>`
                    : '<!doctype html><html><body style="display:flex;min-height:240px;align-items:center;justify-content:center;color:#64748b;font-size:var(--text-body, 14px)">React 区块尚未编译，请先在应用设置中发布/编译</body></html>'
                })(e, h),
              [e, h],
            )
          l.useEffect(() => {
            let e = document.querySelector('meta[name="ihui-csp-nonce"]')
            x(e?.getAttribute('content') ?? '')
          }, [])
          let f = l.useCallback((e, t, s, l) => {
            a.current?.contentWindow?.postMessage(
              { channel: ed, id: e, ok: t, data: s, error: l },
              '*',
            )
          }, [])
          return (
            l.useEffect(() => {
              let s = async (s) => {
                if (s.source !== a.current?.contentWindow) return
                let l = s.data
                if (!l || l.channel !== eo || !l.id || !l.type) return
                let r = l.id,
                  i = l.payload ?? {}
                try {
                  if ('query' === l.type) {
                    let e = String(i.collection ?? '')
                    if (!em(u, e, 'read')) throw Error('该区块没有读取此集合的权限')
                    let a = await t.listCollectionRecords(e, { pageSize: 100 })
                    f(r, !0, {
                      items: a.items.map((e) => ({
                        id: e.id,
                        status: e.status,
                        data: e.data,
                        createdAt: e.createdAt,
                      })),
                      total: a.total,
                    })
                    return
                  }
                  if ('mutate' === l.type) {
                    let e = String(i.collection ?? '')
                    if (!em(u, e, 'write')) throw Error('该区块没有写入此集合的权限')
                    let a = i.data && 'object' == typeof i.data ? i.data : {},
                      s = await t.submitCollectionRecord(e, a)
                    ;(f(r, !0, { id: s.id, status: s.status, data: s.data }), t.refresh())
                    return
                  }
                  if ('navigate' === l.type) {
                    let e = String(i.path ?? ''),
                      a = 'edit' === t.mode ? `/apps/${t.app.id}` : `/s/${t.app.shortCode}`,
                      s = e.startsWith('/') ? e : `${a}/${e}`
                    ;(window.location.assign(s), f(r, !0, { ok: !0 }))
                    return
                  }
                  if ('toast' === l.type) {
                    ;((0, Z.toast)(String(i.message ?? '')), f(r, !0, { ok: !0 }))
                    return
                  }
                  if ('resize' === l.type) {
                    let e = Math.max(120, Math.min(2e3, Number(i.height) || 360))
                    ;(n(e), f(r, !0, { ok: !0 }))
                    return
                  }
                  if ('upload' === l.type) {
                    if (!u.assets && 'asset' !== u.storage) throw Error('该区块未申请文件上传权限')
                    let e = i.file
                    if (!(e instanceof File)) throw Error('上传内容不是文件')
                    let a = await t.uploadAsset(e),
                      s = await t.resolveAssetUrl(a.assetId)
                    f(r, !0, { assetId: a.assetId, url: s, mime: a.mime, size: a.sizeBytes })
                    return
                  }
                  if ('net' === l.type) {
                    if (!u.network?.enabled) throw Error('该区块未申请网络权限')
                    let a = String(i.url ?? ''),
                      s = ''
                    try {
                      s = new URL(a).hostname
                    } catch {
                      throw Error('URL 不合法')
                    }
                    let l = u.network.allowedHosts ?? []
                    if (l.length && !l.includes(s)) throw Error(`域名 ${s} 不在权限清单内`)
                    let n = await t.requestExternalFetch({
                      blockId: e.id,
                      url: a,
                      method: String(i.method ?? 'GET').toUpperCase(),
                      body: 'string' == typeof i.body ? i.body : void 0,
                      contentType:
                        i.headers && 'object' == typeof i.headers
                          ? String(i.headers['content-type'] ?? '')
                          : void 0,
                    })
                    f(r, !0, n)
                    return
                  }
                  throw Error(`未知桥接动作：${l.type}`)
                } catch (e) {
                  f(r, !1, null, e instanceof Error ? e.message : '桥接失败')
                }
              }
              return (
                window.addEventListener('message', s),
                () => window.removeEventListener('message', s)
              )
            }, [e.id, t, u, f]),
            (0, s.jsxs)('section', {
              className:
                'overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm',
              children: [
                (0, s.jsxs)('div', {
                  className:
                    'font-[weight:inherit] flex items-center justify-between gap-3 bg-slate-50 px-4 py-2 text-label text-slate-500',
                  children: [
                    (0, s.jsxs)('span', {
                      className: 'inline-flex items-center gap-1.5',
                      children: [
                        (0, s.jsx)(en.A, { className: 'h-3.5 w-3.5' }),
                        '自定义代码沙箱 \xb7 独立源 \xb7 数据桥受权限清单约束',
                      ],
                    }),
                    (0, s.jsxs)('button', {
                      type: 'button',
                      className: 'inline-flex items-center gap-1 hover:text-slate-800',
                      onClick: () => {
                        ;(p(!1), o((e) => e + 1))
                      },
                      children: [
                        (0, s.jsx)(q.A, {
                          className: (0, G.cn)('h-3.5 w-3.5', !m && 'animate-spin'),
                        }),
                        '重载',
                      ],
                    }),
                  ],
                }),
                d &&
                  (0, s.jsxs)('div', {
                    className:
                      'font-[weight:inherit] flex items-center gap-2 bg-rose-50 px-4 py-2 text-label text-rose-700',
                    children: [(0, s.jsx)(ei.A, { className: 'h-3.5 w-3.5' }), d],
                  }),
                !m &&
                  (0, s.jsxs)('div', {
                    className:
                      'font-[weight:inherit] flex items-center justify-center gap-2 py-2 text-label text-slate-400',
                    children: [
                      (0, s.jsx)(M.A, { className: 'h-3.5 w-3.5 animate-spin' }),
                      '沙箱加载中…',
                    ],
                  }),
                (0, s.jsx)(
                  'iframe',
                  {
                    ref: a,
                    title: `自定义区块 ${e.id}`,
                    sandbox:
                      'allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads',
                    srcDoc: b,
                    style: { height: r },
                    className: 'w-full border-0 bg-white',
                    onLoad: () => p(!0),
                    onError: () => c('沙箱加载失败'),
                  },
                  i,
                ),
              ],
            })
          )
        }
        var ex = a(594325),
          eu = a(944371),
          eb = a(718578),
          ef = a(730131),
          eg = a(27745),
          ey = a(211204),
          ev = a(717019),
          ej = a(580882),
          ew = a(891703),
          eN = a(302479),
          ek = a(301123),
          e$ = a(465247),
          eC = a(403755)
        let eA = ['draft', 'published', 'archived', 'deleted'],
          eS = e$.Ikc({
            palette: e$.YjP().min(1).max(64).default('education-green'),
            mode: e$.k5n(['light', 'dark', 'auto']).default('light'),
            radius: e$.k5n(['none', 'sm', 'md', 'lg', 'xl']).default('md'),
            font: e$.YjP().max(64).optional(),
            custom: e$.g1P(e$.YjP(), e$.L5J()).optional(),
          }),
          eK = e$.Ikc({
            label: e$.YjP().min(1),
            value: e$.YjP().min(1),
            color: e$.YjP().optional(),
          }),
          eI = e$.Ikc({
            required: e$.zMY().optional(),
            min: e$.aig().optional(),
            max: e$.aig().optional(),
            minLength: e$.aig().int().nonnegative().optional(),
            maxLength: e$.aig().int().positive().optional(),
            pattern: e$.YjP().max(500).optional(),
            unique: e$.zMY().optional(),
            message: e$.YjP().max(200).optional(),
          }),
          eP = e$.Ikc({
            key: e$
              .YjP()
              .min(1)
              .max(64)
              .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, '字段 key 必须是合法标识符'),
            name: e$.YjP().min(1).max(100),
            type: e$.k5n([
              'text',
              'long_text',
              'number',
              'integer',
              'date',
              'datetime',
              'boolean',
              'phone',
              'email',
              'url',
              'select',
              'multi_select',
              'radio',
              'checkbox',
              'image',
              'file',
              'json',
              'relation',
              'formula',
            ]),
            required: e$.zMY().default(!1),
            description: e$.YjP().max(500).optional(),
            placeholder: e$.YjP().max(200).optional(),
            defaultValue: e$.L5J().optional(),
            options: e$.YOg(eK).max(200).optional(),
            validation: eI.optional(),
            relation: e$
              .Ikc({
                collection: e$.YjP().min(1).max(64),
                field: e$.YjP().min(1).max(64).default('id'),
                multiple: e$.zMY().default(!1),
              })
              .optional(),
            formula: e$.YjP().max(1e3).optional(),
            meta: e$.g1P(e$.YjP(), e$.L5J()).optional(),
          }),
          eR = e$.Ikc({
            key: e$
              .YjP()
              .min(1)
              .max(64)
              .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, '集合 key 必须是合法标识符'),
            name: e$.YjP().min(1).max(100),
            description: e$.YjP().max(1e3).optional(),
            fields: e$.YOg(eP).min(1).max(500),
            indexes: e$.YOg(e$.YjP().min(1).max(64)).max(100).default([]),
            permissions: e$
              .Ikc({
                visitorSubmit: e$.zMY().default(!0),
                visitorEditOwn: e$.zMY().default(!0),
                visitorViewOthers: e$.zMY().default(!1),
                dataManagerViewAll: e$.zMY().default(!0),
                requireReview: e$.zMY().default(!0),
              })
              .default({
                visitorSubmit: !0,
                visitorEditOwn: !0,
                visitorViewOthers: !1,
                dataManagerViewAll: !0,
                requireReview: !0,
              }),
            meta: e$.g1P(e$.YjP(), e$.L5J()).optional(),
          }),
          eL = e$.Ikc({
            id: e$.YjP().min(1).max(64),
            type: e$.k5n([
              'hero',
              'text',
              'image',
              'video',
              'card_grid',
              'divider',
              'rich_text',
              'markdown',
              'nav',
              'tabs',
              'form',
              'record_list',
              'record_detail',
              'table',
              'chart',
              'stat',
              'button',
              'modal',
              'custom_html',
              'custom_react',
            ]),
            props: e$.g1P(e$.YjP(), e$.L5J()).default({}),
            code: e$.YjP().max(2e5).optional(),
            permissionManifest: e$.YjP().max(64).optional(),
            hidden: e$.zMY().default(!1),
            meta: e$.g1P(e$.YjP(), e$.L5J()).optional(),
          }),
          eE = e$.Ikc({
            id: e$.YjP().min(1).max(64),
            path: e$
              .YjP()
              .max(200)
              .regex(/^[a-zA-Z0-9\-_/]*$/, '页面路径只能包含字母、数字、-、_、/'),
            title: e$.YjP().min(1).max(100),
            kind: e$
              .k5n(['home', 'list', 'detail', 'form', 'success', 'dashboard', 'custom'])
              .default('custom'),
            nav: e$
              .Ikc({
                label: e$.YjP().max(40).optional(),
                order: e$.aig().int().default(0),
                hidden: e$.zMY().default(!1),
              })
              .default({ order: 0, hidden: !1 }),
            blocks: e$.YOg(eL).max(200).default([]),
            meta: e$.g1P(e$.YjP(), e$.L5J()).optional(),
          }),
          eM = e$.Ikc({
            submit: e$.zMY().default(!0),
            editOwn: e$.zMY().default(!0),
            viewOwn: e$.zMY().default(!0),
            viewOthers: e$.zMY().default(!1),
          }),
          eq = e$.Ikc({
            viewAll: e$.zMY().default(!0),
            review: e$.zMY().default(!0),
            updateStatus: e$.zMY().default(!0),
            export: e$.zMY().default(!1),
          }),
          eY = e$.Ikc({
            visitor: eM.default({ submit: !0, editOwn: !0, viewOwn: !0, viewOthers: !1 }),
            dataManager: eq.default({ viewAll: !0, review: !0, updateStatus: !0, export: !1 }),
          }),
          eT = e$.Ikc({
            dataAccess: e$.k5n(['none', 'aggregate', 'masked', 'full']).default('aggregate'),
            allowStatusChange: e$.zMY().default(!0),
            requireStatusConfirm: e$.zMY().default(!0),
            requirePublishConfirm: e$.zMY().default(!0),
            showTablesInChat: e$.zMY().default(!0),
          }),
          eO = e$.Ikc({
            collection: e$.YjP().min(1).max(64),
            fields: e$.YOg(e$.YjP().min(1).max(64)).default([]),
            mode: e$.k5n(['none', 'aggregate', 'read', 'readwrite']).default('read'),
          })
        e$.Ikc({
          dataScopes: e$.YOg(eO).max(100).default([]),
          network: e$
            .Ikc({
              enabled: e$.zMY().default(!1),
              allowedHosts: e$.YOg(e$.YjP().min(1).max(255)).max(100).default([]),
              requireApproval: e$.zMY().default(!0),
            })
            .default({ enabled: !1, allowedHosts: [], requireApproval: !0 }),
          actions: e$
            .YOg(e$.k5n(['submit', 'editOwn', 'updateStatus', 'publish', 'navigate', 'upload']))
            .max(20)
            .default([]),
          storage: e$.k5n(['none', 'asset']).default('none'),
        })
        let ez = e$.Ikc({
          schemaVersion: e$.euz(1),
          name: e$.YjP().min(1).max(100),
          description: e$.YjP().max(2e3).optional(),
          icon: e$.YjP().max(500).optional(),
          cover: e$.YjP().max(500).optional(),
          theme: eS.default({ palette: 'education-green', mode: 'light', radius: 'md' }),
          pages: e$.YOg(eE).min(1).max(100),
          collections: e$.YOg(eR).max(100).default([]),
          permissions: eY.default({
            visitor: { submit: !0, editOwn: !0, viewOwn: !0, viewOthers: !1 },
            dataManager: { viewAll: !0, review: !0, updateStatus: !0, export: !1 },
          }),
          ai: eT.default({
            dataAccess: 'aggregate',
            allowStatusChange: !0,
            requireStatusConfirm: !0,
            requirePublishConfirm: !0,
            showTablesInChat: !0,
          }),
          meta: e$.g1P(e$.YjP(), e$.L5J()).optional(),
        })
        function eU(e) {
          return e.replace(/^\/+|\/+$/g, '')
        }
        function e_(e, t, a) {
          let s = e.props?.[t]
          return void 0 === s ? a : s
        }
        function eD(e, t = '') {
          return 'string' == typeof e ? e : t
        }
        function eB(e) {
          return e.name || e.key
        }
        function eV(e) {
          switch (e) {
            case 'approved':
              return '已通过'
            case 'rejected':
              return '已驳回'
            case 'cancelled':
              return '已取消'
            default:
              return '待审核'
          }
        }
        function eF(e) {
          switch (e) {
            case 'approved':
              return 'border-emerald-200 bg-emerald-50 text-emerald-700'
            case 'rejected':
              return 'border-rose-200 bg-rose-50 text-rose-700'
            case 'cancelled':
              return 'border-slate-200 bg-slate-50 text-slate-600'
            default:
              return 'border-amber-200 bg-amber-50 text-amber-700'
          }
        }
        ;(e$.Ikc({
          id: e$.uRe(),
          name: e$.YjP(),
          slug: e$.YjP(),
          shortCode: e$.YjP(),
          status: e$.k5n(eA),
          ownerId: e$.uRe(),
          tenantId: e$.uRe(),
          version: e$.aig().int().nonnegative(),
          pageCount: e$.aig().int().nonnegative(),
          collectionCount: e$.aig().int().nonnegative(),
          createdAt: e$.YjP(),
          updatedAt: e$.YjP(),
          publishedAt: e$.YjP().nullable().optional(),
        }),
          e$.Ikc({
            page: eC.ai().int().min(1).default(1),
            pageSize: eC.ai().int().min(1).max(100).default(20),
            status: e$.k5n(eA).optional(),
            q: e$.YjP().trim().max(100).optional(),
          }))
        let eH = {
          'education-green': {
            primary: '#0f766e',
            primarySoft: '#ecfdf5',
            primaryText: '#134e4a',
            accent: '#f59e0b',
            surface: '#ffffff',
            border: '#d1e7e2',
          },
          'ocean-blue': {
            primary: '#0369a1',
            primarySoft: '#eff6ff',
            primaryText: '#0c4a6e',
            accent: '#f97316',
            surface: '#ffffff',
            border: '#d6e6f5',
          },
          'warm-orange': {
            primary: '#c2410c',
            primarySoft: '#fff7ed',
            primaryText: '#7c2d12',
            accent: '#0ea5e9',
            surface: '#ffffff',
            border: '#f4ddcf',
          },
          violet: {
            primary: '#6d28d9',
            primarySoft: '#f5f3ff',
            primaryText: '#4c1d95',
            accent: '#ec4899',
            surface: '#ffffff',
            border: '#e2daf5',
          },
          slate: {
            primary: '#334155',
            primarySoft: '#f8fafc',
            primaryText: '#0f172a',
            accent: '#0ea5e9',
            surface: '#ffffff',
            border: '#dbe3ec',
          },
        }
        var eW = a(104362),
          eJ = a(915842)
        function eG({ children: e, className: t, ...a }) {
          return (0, s.jsx)(j.B, {
            type: 'button',
            className: (0, G.cn)(
              'inline-flex items-center justify-center gap-2 rounded-[var(--gen-radius)] px-4 py-2.5 text-body font-medium text-white shadow-elevation-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50',
              t,
            ),
            style: { background: 'var(--gen-primary)' },
            ...a,
            children: e,
          })
        }
        function eQ({ children: e, className: t, ...a }) {
          return (0, s.jsx)('button', {
            type: 'button',
            className: (0, G.cn)(
              'inline-flex items-center justify-center gap-2 rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white px-4 py-2 text-body font-medium text-slate-700 transition hover:bg-[var(--gen-primary-soft)] disabled:cursor-not-allowed disabled:opacity-50',
              t,
            ),
            ...a,
            children: e,
          })
        }
        function eZ({ title: e, description: t, action: a, children: l }) {
          return (0, s.jsxs)('section', {
            className:
              'rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-5 shadow-elevation-sm sm:p-6',
            children: [
              (e || t || a) &&
                (0, s.jsxs)('div', {
                  className: 'mb-5 flex flex-wrap items-start justify-between gap-3',
                  children: [
                    (0, s.jsxs)('div', {
                      children: [
                        e &&
                          (0, s.jsx)('h2', {
                            className: 'text-heading font-semibold tracking-tight text-slate-900',
                            children: e,
                          }),
                        t &&
                          (0, s.jsx)('p', {
                            className:
                              'font-[weight:inherit] mt-1 text-body leading-6 text-slate-500',
                            children: t,
                          }),
                      ],
                    }),
                    a,
                  ],
                }),
              l,
            ],
          })
        }
        function eX({ block: e }) {
          let t = eD(e_(e, 'title'), '欢迎使用'),
            a = eD(e_(e, 'subtitle')),
            l = eD(e_(e, 'description')),
            r = eD(e_(e, 'image')),
            n = Array.isArray(e_(e, 'actions')) ? e_(e, 'actions') : [],
            { app: i, mode: o } = el()
          return (0, s.jsx)('section', {
            className:
              'relative overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] px-6 py-10 text-white shadow-elevation-sm sm:px-10 sm:py-14',
            style: {
              background: r
                ? `linear-gradient(90deg, rgba(15,23,42,.78), rgba(15,23,42,.45)), url(${r}) center/cover`
                : 'linear-gradient(120deg, var(--gen-primary), color-mix(in srgb, var(--gen-primary) 72%, #0f172a))',
            },
            children: (0, s.jsxs)('div', {
              className: 'relative z-10 max-w-3xl',
              children: [
                (0, s.jsxs)('span', {
                  className:
                    'inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-label font-medium',
                  children: [(0, s.jsx)(ex.A, { className: 'h-3.5 w-3.5' }), '生成式应用'],
                }),
                (0, s.jsx)('h1', {
                  className: 'mt-5 text-3xl font-bold tracking-tight sm:text-5xl',
                  children: t,
                }),
                a &&
                  (0, s.jsx)('p', {
                    className: 'mt-3 text-lg font-medium text-white/90',
                    children: a,
                  }),
                l &&
                  (0, s.jsx)('p', {
                    className:
                      'font-[weight:inherit] mt-3 max-w-2xl text-body leading-7 text-white/80',
                    children: l,
                  }),
                n.length > 0 &&
                  (0, s.jsx)('div', {
                    className: 'mt-7 flex flex-wrap gap-3',
                    children: n.map((e, t) =>
                      e.href || e.page
                        ? (0, s.jsxs)(
                            'a',
                            {
                              href: e.href
                                ? e.href
                                : e.page
                                  ? 'edit' === o
                                    ? `/apps/${i.id}/${e.page.replace(/^\//, '')}`
                                    : `/s/${i.shortCode}/${e.page.replace(/^\//, '')}`
                                  : '#',
                              className: (0, G.cn)(
                                'inline-flex items-center gap-2 rounded-[var(--gen-radius)] px-4 py-2.5 text-body font-medium transition',
                                'ghost' === e.style
                                  ? 'border border-white/40 text-white hover:bg-white/10'
                                  : 'bg-white text-slate-900 hover:bg-white/90',
                              ),
                              children: [
                                e.label || '查看',
                                (0, s.jsx)(eu.A, { className: 'h-4 w-4' }),
                              ],
                            },
                            `${e.label}-${t}`,
                          )
                        : (0, s.jsx)(
                            'span',
                            {
                              className:
                                'inline-flex items-center gap-2 rounded-[var(--gen-radius)] bg-white px-4 py-2.5 text-body font-medium text-slate-900',
                              children: e.label || '开始',
                            },
                            `${e.label}-${t}`,
                          ),
                    ),
                  }),
              ],
            }),
          })
        }
        function e0({ block: e }) {
          let t = eD(e_(e, 'title')),
            a = eD(e_(e, 'content') ?? e_(e, 'text'))
          return (0, s.jsxs)('section', {
            className:
              'rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-6 shadow-elevation-sm',
            children: [
              t &&
                (0, s.jsx)('h2', {
                  className: 'text-heading font-semibold text-slate-900',
                  children: t,
                }),
              (0, s.jsx)('div', {
                className: (0, G.cn)(
                  'font-[weight:inherit] whitespace-pre-wrap text-body leading-7 text-slate-600',
                  t && 'mt-3',
                ),
                children: a || '暂无内容',
              }),
            ],
          })
        }
        function e1({ block: e }) {
          let t = eD(e_(e, 'title')),
            a = eD(e_(e, 'content') ?? e_(e, 'text'))
          return (0, s.jsxs)('section', {
            className:
              'rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-6 shadow-elevation-sm',
            children: [
              t &&
                (0, s.jsx)('h2', {
                  className: 'mb-4 text-heading font-semibold text-slate-900',
                  children: t,
                }),
              (0, s.jsx)('div', {
                className: 'font-[weight:inherit] prose prose-slate max-w-none text-body leading-7',
                children: a
                  .split(/\n{2,}/)
                  .map((e, t) =>
                    (0, s.jsx)(
                      'p',
                      { className: 'mb-4 whitespace-pre-wrap text-slate-600', children: e },
                      t,
                    ),
                  ),
              }),
            ],
          })
        }
        function e5({ block: e }) {
          let t = eD(e_(e, 'src') ?? e_(e, 'url')),
            a = eD(e_(e, 'alt'), '应用图片'),
            l = eD(e_(e, 'caption'))
          return t
            ? (0, s.jsxs)('figure', {
                className:
                  'overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm',
                children: [
                  (0, s.jsx)('img', {
                    src: t,
                    alt: a,
                    className: 'max-h-[560px] w-full object-cover',
                    loading: 'lazy',
                  }),
                  l &&
                    (0, s.jsx)('figcaption', {
                      className: 'font-[weight:inherit] px-5 py-3 text-label text-slate-500',
                      children: l,
                    }),
                ],
              })
            : (0, s.jsxs)('div', {
                className:
                  'font-[weight:inherit] flex items-center gap-3 rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-slate-50 p-8 text-body text-slate-500',
                children: [
                  (0, s.jsx)(eb.A, { className: 'h-5 w-5' }),
                  '图片区块还没有配置图片地址',
                ],
              })
        }
        function e2({ block: e }) {
          let t = eD(e_(e, 'src') ?? e_(e, 'url'))
          return t
            ? (0, s.jsx)('div', {
                className:
                  'overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-black shadow-elevation-sm',
                children: (0, s.jsx)('video', {
                  src: t,
                  controls: !0,
                  className: 'w-full',
                  preload: 'metadata',
                }),
              })
            : null
        }
        function e4({ block: e }) {
          let t = eD(e_(e, 'title')),
            a = eD(e_(e, 'description')),
            l = Array.isArray(e_(e, 'items')) ? e_(e, 'items') : [],
            { app: r, mode: n } = el()
          return (0, s.jsx)(eZ, {
            title: t,
            description: a,
            children:
              0 === l.length
                ? (0, s.jsx)('p', {
                    className: 'font-[weight:inherit] text-body text-slate-500',
                    children: '暂无卡片内容',
                  })
                : (0, s.jsx)('div', {
                    className: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
                    children: l.map((e, t) => {
                      let a =
                          e.href ||
                          (e.page
                            ? 'edit' === n
                              ? `/apps/${r.id}/${e.page}`
                              : `/s/${r.shortCode}/${e.page}`
                            : void 0),
                        l = (0, s.jsxs)(s.Fragment, {
                          children: [
                            e.image &&
                              (0, s.jsx)('img', {
                                src: e.image,
                                alt: '',
                                className: 'h-36 w-full object-cover',
                                loading: 'lazy',
                              }),
                            (0, s.jsxs)('div', {
                              className: 'p-4',
                              children: [
                                (0, s.jsxs)('div', {
                                  className: 'flex items-start justify-between gap-2',
                                  children: [
                                    (0, s.jsx)('h3', {
                                      className: 'font-semibold text-slate-900',
                                      children: e.title || `卡片 ${t + 1}`,
                                    }),
                                    e.badge &&
                                      (0, s.jsx)('span', {
                                        className:
                                          'rounded-full bg-[var(--gen-primary-soft)] px-2 py-0.5 text-caption font-medium text-[var(--gen-primary-text)]',
                                        children: e.badge,
                                      }),
                                  ],
                                }),
                                e.description &&
                                  (0, s.jsx)('p', {
                                    className:
                                      'font-[weight:inherit] mt-2 text-body leading-6 text-slate-500',
                                    children: e.description,
                                  }),
                              ],
                            }),
                          ],
                        })
                      return a
                        ? (0, s.jsx)(
                            'a',
                            {
                              href: a,
                              className:
                                'group ui-lift overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm',
                              children: l,
                            },
                            t,
                          )
                        : (0, s.jsx)(
                            'div',
                            {
                              className:
                                'overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm',
                              children: l,
                            },
                            t,
                          )
                    }),
                  }),
          })
        }
        function e3({ block: e }) {
          let t = Array.isArray(e_(e, 'links')) ? e_(e, 'links') : [],
            { app: a, mode: l } = el()
          return (0, s.jsx)('nav', {
            className:
              'flex flex-wrap gap-2 rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-2 shadow-elevation-sm',
            children: t.map((e, t) =>
              (0, s.jsx)(
                'a',
                {
                  href:
                    e.href ||
                    (e.page
                      ? 'edit' === l
                        ? `/apps/${a.id}/${e.page}`
                        : `/s/${a.shortCode}/${e.page}`
                      : '#'),
                  className:
                    'rounded-[var(--gen-radius)] px-3 py-2 text-body font-medium text-slate-600 transition hover:bg-[var(--gen-primary-soft)] hover:text-[var(--gen-primary-text)]',
                  children: e.label || `页面 ${t + 1}`,
                },
                t,
              ),
            ),
          })
        }
        function e6(e, t, a = 100) {
          let s = el(),
            [r, n] = l.useState([]),
            [i, o] = l.useState(!0),
            [d, c] = l.useState(null),
            m = l.useCallback(async () => {
              if (e) {
                ;(o(!0), c(null))
                try {
                  let l = await s.listCollectionRecords(e, { status: t, pageSize: a })
                  n(l.items)
                } catch (e) {
                  c(e instanceof Error ? e.message : '记录加载失败')
                } finally {
                  o(!1)
                }
              }
            }, [e, s, a, t])
          return (
            l.useEffect(() => {
              m()
            }, [m, s.reloadKey]),
            { items: r, loading: i, error: d, reload: m, canManage: s.canManage }
          )
        }
        function e7({ field: e, value: t }) {
          let a = el(),
            r = t.slice(8),
            [n, i] = l.useState(''),
            [o, d] = l.useState(!1)
          return (l.useEffect(() => {
            let e = !0
            return (
              d(!1),
              a
                .resolveAssetUrl(r)
                .then((t) => {
                  e && i(t)
                })
                .catch(() => {
                  e && d(!0)
                }),
              () => {
                e = !1
              }
            )
          }, [r, a]),
          o)
            ? (0, s.jsx)('span', {
                className: 'font-[weight:inherit] text-label text-slate-400',
                children: '文件已失效',
              })
            : n
              ? 'image' === e.type
                ? (0, s.jsx)('img', {
                    src: n,
                    alt: eB(e),
                    className: 'h-16 w-24 rounded object-cover',
                  })
                : (0, s.jsxs)('a', {
                    href: n,
                    target: '_blank',
                    rel: 'noreferrer',
                    className:
                      'inline-flex items-center gap-1 text-[var(--gen-primary)] underline-offset-2 hover:underline',
                    children: [(0, s.jsx)(ef.A, { className: 'h-3.5 w-3.5' }), eB(e)],
                  })
              : (0, s.jsxs)('span', {
                  className:
                    'font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-400',
                  children: [(0, s.jsx)(M.A, { className: 'h-3 w-3 animate-spin' }), '加载中'],
                })
        }
        function e9({ field: e, value: t }) {
          return null == t || '' === t
            ? (0, s.jsx)('span', { className: 'text-slate-400', children: '未填写' })
            : 'boolean' === e.type || 'checkbox' === e.type
              ? (0, s.jsx)('span', { children: !0 === t ? '是' : '否' })
              : ('image' === e.type || 'file' === e.type) && String(t).startsWith('asset://')
                ? (0, s.jsx)(e7, { field: e, value: String(t) })
                : 'image' === e.type
                  ? (0, s.jsx)('img', {
                      src: String(t),
                      alt: eB(e),
                      className: 'h-16 w-24 rounded object-cover',
                    })
                  : 'url' === e.type
                    ? (0, s.jsxs)('a', {
                        href: String(t),
                        target: '_blank',
                        rel: 'noreferrer',
                        className:
                          'inline-flex items-center gap-1 text-[var(--gen-primary)] underline-offset-2 hover:underline',
                        children: [String(t), (0, s.jsx)(T.A, { className: 'h-3 w-3' })],
                      })
                    : 'phone' === e.type
                      ? (0, s.jsxs)('a', {
                          href: `tel:${String(t)}`,
                          className: 'inline-flex items-center gap-1 text-slate-700',
                          children: [(0, s.jsx)(eg.A, { className: 'h-3.5 w-3.5' }), String(t)],
                        })
                      : 'email' === e.type
                        ? (0, s.jsxs)('a', {
                            href: `mailto:${String(t)}`,
                            className: 'inline-flex items-center gap-1 text-slate-700',
                            children: [(0, s.jsx)(ey.A, { className: 'h-3.5 w-3.5' }), String(t)],
                          })
                        : 'date' === e.type || 'datetime' === e.type
                          ? (0, s.jsxs)('span', {
                              className: 'inline-flex items-center gap-1',
                              children: [
                                (0, s.jsx)(ev.A, { className: 'h-3.5 w-3.5 text-slate-400' }),
                                String(t),
                              ],
                            })
                          : Array.isArray(t)
                            ? (0, s.jsx)('span', { children: t.join('、') })
                            : (0, s.jsx)('span', {
                                className: 'whitespace-pre-wrap',
                                children: String(t),
                              })
        }
        function e8({ block: e }) {
          var t
          let { app: a } = el(),
            l = eD(e_(e, 'collection')),
            r = a.spec.collections.find((e) => e.key === l),
            n = eD(e_(e, 'title'), r?.name ?? '记录'),
            i = eD(e_(e, 'description')),
            o = eD(e_(e, 'layout'), 'list'),
            d = (function (e, t = 0) {
              return 'number' == typeof e && Number.isFinite(e) ? e : t
            })(e_(e, 'limit'), 100),
            c = e_(e, 'showStatus', !0),
            m = r?.fields ?? [],
            p = Array.isArray((t = e_(e, 'fields'))) ? t.filter((e) => 'string' == typeof e) : [],
            h = p.length ? m.filter((e) => p.includes(e.key)) : m.slice(0, 6),
            { items: x, loading: u, error: b, reload: g, canManage: y } = e6(l, void 0, d),
            v = el(),
            { prompt: j, PromptDialogRenderer: w } = (0, ee.k)(),
            N = async (e, t) => {
              let a
              if ('rejected' === t) {
                let e = await j({
                  title: '驳回记录',
                  description: '请输入驳回原因，访客可见。',
                  placeholder: '例如：信息不完整，请补充联系方式',
                  confirmText: '确认驳回',
                })
                if (null === e || !(a = e).trim()) return
              }
              try {
                ;(await v.reviewCollectionRecord(e.id, { status: t, reason: a }),
                  await g(),
                  v.refresh())
              } catch (t) {
                let e = t instanceof Error ? t.message : '操作失败'
                ek.oR.error(e)
              }
            }
          return (0, s.jsxs)(eZ, {
            title: n,
            description: i,
            action: (0, s.jsxs)(eQ, {
              onClick: () => void g(),
              disabled: u,
              children: [
                (0, s.jsx)(q.A, { className: (0, G.cn)('h-4 w-4', u && 'animate-spin') }),
                '刷新',
              ],
            }),
            children: [
              (0, s.jsx)(w, {}),
              u
                ? (0, s.jsxs)('div', {
                    className:
                      'font-[weight:inherit] flex items-center justify-center gap-2 py-12 text-body text-slate-500',
                    children: [
                      (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' }),
                      '加载记录中…',
                    ],
                  })
                : b
                  ? (0, s.jsxs)('div', {
                      className:
                        'font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] bg-rose-50 p-4 text-body text-rose-700',
                      children: [(0, s.jsx)(f.A, { className: 'h-4 w-4' }), b],
                    })
                  : 0 === x.length
                    ? (0, s.jsx)('div', {
                        className:
                          'font-[weight:inherit] rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-slate-50 px-6 py-12 text-center text-body text-slate-500',
                        children: eD(e_(e, 'emptyText'), '还没有记录，提交第一条吧'),
                      })
                    : 'table' === o
                      ? (0, s.jsx)(te, {
                          records: x,
                          fields: h,
                          showStatus: c,
                          canManage: y,
                          onReview: N,
                        })
                      : (0, s.jsx)('div', {
                          className: (0, G.cn)(
                            'grid gap-3',
                            'grid' === o ? 'sm:grid-cols-2 lg:grid-cols-3' : '',
                          ),
                          children: x.map((e) =>
                            (0, s.jsxs)(
                              'article',
                              {
                                className:
                                  'rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-4 shadow-elevation-sm',
                                children: [
                                  (0, s.jsxs)('div', {
                                    className: 'flex items-start justify-between gap-3',
                                    children: [
                                      (0, s.jsx)('div', {
                                        className:
                                          'font-[weight:inherit] flex flex-wrap gap-x-4 gap-y-2 text-body',
                                        children: h.map((t) =>
                                          (0, s.jsxs)(
                                            'div',
                                            {
                                              className: 'min-w-[120px]',
                                              children: [
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'text-caption font-medium uppercase tracking-wide text-slate-400',
                                                  children: eB(t),
                                                }),
                                                (0, s.jsx)('div', {
                                                  className: 'mt-0.5 text-slate-700',
                                                  children: (0, s.jsx)(e9, {
                                                    field: t,
                                                    value: e.data?.[t.key],
                                                  }),
                                                }),
                                              ],
                                            },
                                            t.key,
                                          ),
                                        ),
                                      }),
                                      c &&
                                        (0, s.jsx)('span', {
                                          className: (0, G.cn)(
                                            'shrink-0 rounded-full border px-2 py-0.5 text-caption font-medium',
                                            eF(e.status),
                                          ),
                                          children: eV(e.status),
                                        }),
                                    ],
                                  }),
                                  e.reviewReason &&
                                    (0, s.jsxs)('p', {
                                      className:
                                        'font-[weight:inherit] mt-3 rounded bg-rose-50 px-2 py-1 text-label text-rose-600',
                                      children: ['驳回原因：', e.reviewReason],
                                    }),
                                  y &&
                                    'pending' === e.status &&
                                    (0, s.jsxs)('div', {
                                      className: 'mt-3 flex gap-2',
                                      children: [
                                        (0, s.jsxs)(eG, {
                                          className: 'font-[weight:inherit] px-3 py-1.5 text-label',
                                          onClick: () => void N(e, 'approved'),
                                          children: [
                                            (0, s.jsx)(ej.A, { className: 'h-3.5 w-3.5' }),
                                            '通过',
                                          ],
                                        }),
                                        (0, s.jsx)(eQ, {
                                          className:
                                            'font-[weight:inherit] px-3 py-1.5 text-label text-rose-600',
                                          onClick: () => void N(e, 'rejected'),
                                          children: '驳回',
                                        }),
                                      ],
                                    }),
                                ],
                              },
                              e.id,
                            ),
                          ),
                        }),
            ],
          })
        }
        function te({ records: e, fields: t, showStatus: a, canManage: l, onReview: r }) {
          return (0, s.jsx)('div', {
            className:
              'overflow-x-auto rounded-[var(--gen-radius)] border border-[var(--gen-border)]',
            children: (0, s.jsxs)('table', {
              className: 'font-[weight:inherit] w-full border-collapse text-body',
              children: [
                (0, s.jsx)('thead', {
                  className:
                    'font-[weight:inherit] bg-slate-50 text-left text-label uppercase tracking-wide text-slate-500',
                  children: (0, s.jsxs)('tr', {
                    children: [
                      t.map((e) =>
                        (0, s.jsx)(
                          'th',
                          { className: 'whitespace-nowrap px-3 py-2 font-medium', children: eB(e) },
                          e.key,
                        ),
                      ),
                      a &&
                        (0, s.jsx)('th', { className: 'px-3 py-2 font-medium', children: '状态' }),
                      l &&
                        (0, s.jsx)('th', { className: 'px-3 py-2 font-medium', children: '操作' }),
                    ],
                  }),
                }),
                (0, s.jsx)('tbody', {
                  children: e.map((e) =>
                    (0, s.jsxs)(
                      'tr',
                      {
                        className: 'align-top even:bg-muted/30',
                        children: [
                          t.map((t) =>
                            (0, s.jsx)(
                              'td',
                              {
                                className: 'max-w-[260px] px-3 py-2 text-slate-700',
                                children: (0, s.jsx)(e9, { field: t, value: e.data?.[t.key] }),
                              },
                              t.key,
                            ),
                          ),
                          a &&
                            (0, s.jsx)('td', {
                              className: 'px-3 py-2',
                              children: (0, s.jsx)('span', {
                                className: (0, G.cn)(
                                  'rounded-full border px-2 py-0.5 text-caption',
                                  eF(e.status),
                                ),
                                children: eV(e.status),
                              }),
                            }),
                          l &&
                            (0, s.jsx)('td', {
                              className: 'whitespace-nowrap px-3 py-2',
                              children:
                                'pending' === e.status
                                  ? (0, s.jsxs)('div', {
                                      className: 'flex gap-1',
                                      children: [
                                        (0, s.jsx)('button', {
                                          type: 'button',
                                          className:
                                            'font-[weight:inherit] rounded-md bg-emerald-50 px-2 py-1 text-label text-emerald-700',
                                          onClick: () => r(e, 'approved'),
                                          children: '通过',
                                        }),
                                        (0, s.jsx)('button', {
                                          type: 'button',
                                          className:
                                            'font-[weight:inherit] rounded-md bg-rose-50 px-2 py-1 text-label text-rose-700',
                                          onClick: () => r(e, 'rejected'),
                                          children: '驳回',
                                        }),
                                      ],
                                    })
                                  : (0, s.jsx)('span', {
                                      className: 'font-[weight:inherit] text-label text-slate-400',
                                      children: '已处理',
                                    }),
                            }),
                        ],
                      },
                      e.id,
                    ),
                  ),
                }),
              ],
            }),
          })
        }
        function tt({ block: e }) {
          return (0, s.jsx)(e8, { block: { ...e, props: { ...e.props, layout: 'table' } } })
        }
        function ta(e) {
          return void 0 !== e.defaultValue
            ? e.defaultValue
            : 'boolean' !== e.type && 'checkbox' !== e.type && ('multi_select' === e.type ? [] : '')
        }
        function ts({ field: e, value: t, onChange: a }) {
          let r = el(),
            [n, i] = l.useState(!1),
            [o, d] = l.useState(null),
            c = 'string' == typeof t ? t : '',
            m =
              r.canManage ||
              ('public' === r.mode && 'visitor' === r.role && 'published' === r.app.status)
          async function p(e) {
            if (e) {
              ;(d(null), i(!0))
              try {
                let t = await r.uploadAsset(e)
                a(`asset://${t.assetId}`)
              } catch (e) {
                d(e instanceof Error ? e.message : '上传失败')
              } finally {
                i(!1)
              }
            }
          }
          return (0, s.jsxs)('div', {
            className:
              'space-y-2 rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-slate-50/60 p-3',
            children: [
              (0, s.jsxs)('div', {
                className: 'flex flex-wrap items-center gap-2',
                children: [
                  (0, s.jsxs)('label', {
                    className:
                      'inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-2 text-label font-medium text-slate-700 shadow-elevation-sm ring-1 ring-[var(--gen-border)] hover:bg-slate-100',
                    children: [
                      n
                        ? (0, s.jsx)(M.A, { className: 'h-3.5 w-3.5 animate-spin' })
                        : (0, s.jsx)(ef.A, { className: 'h-3.5 w-3.5' }),
                      n ? '上传中…' : 'image' === e.type ? '选择图片' : '选择文件',
                      (0, s.jsx)('input', {
                        type: 'file',
                        className: 'hidden',
                        accept: 'image' === e.type ? 'image/*' : void 0,
                        disabled: n || !m,
                        onChange: (e) => {
                          ;(p(e.target.files?.[0]), (e.target.value = ''))
                        },
                      }),
                    ],
                  }),
                  (0, s.jsx)('span', {
                    className: 'text-caption text-slate-400',
                    children: '图片 ≤ 10MB，文档 ≤ 50MB；已发布公开页的登录访客也可上传',
                  }),
                ],
              }),
              c.startsWith('asset://')
                ? (0, s.jsxs)('div', {
                    className: 'font-[weight:inherit] text-label text-slate-600',
                    children: ['已上传：', (0, s.jsx)(e7, { field: e, value: c })],
                  })
                : null,
              (0, s.jsx)('input', {
                className:
                  'font-[weight:inherit] w-full rounded-md border border-[var(--gen-border)] bg-white px-3 py-2 text-label text-slate-600 outline-none focus:border-[var(--gen-primary)]',
                value: c.startsWith('asset://') ? '' : c,
                placeholder: '也可以直接粘贴文件 / 图片 URL',
                disabled: !m,
                onChange: (e) => a(e.target.value),
              }),
              o
                ? (0, s.jsx)('p', {
                    className: 'font-[weight:inherit] text-label text-rose-600',
                    children: o,
                  })
                : null,
            ],
          })
        }
        function tl({ field: e, value: t, onChange: a }) {
          let l =
            'w-full rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[var(--gen-primary)] focus:ring-2 focus:ring-[var(--gen-primary)]/15'
          if ('long_text' === e.type || 'json' === e.type)
            return (0, s.jsx)(eW.T, {
              className: (0, G.cn)(l, 'min-h-24'),
              value: 'string' == typeof t ? t : '',
              placeholder: e.placeholder || ('json' === e.type ? '{ }' : void 0),
              onChange: (e) => a(e.target.value),
            })
          if ('file' === e.type || 'image' === e.type)
            return (0, s.jsx)(ts, { field: e, value: t, onChange: a })
          if ('select' === e.type || 'radio' === e.type)
            return (0, s.jsxs)(eJ.m, {
              className: l,
              value: String(t ?? ''),
              onChange: (e) => a(e.target.value),
              children: [
                (0, s.jsx)('option', { value: '', children: '请选择' }),
                (e.options ?? []).map((e) =>
                  (0, s.jsx)('option', { value: e.value, children: e.label }, e.value),
                ),
              ],
            })
          if ('multi_select' === e.type) {
            let l = Array.isArray(t) ? t.map(String) : []
            return (0, s.jsx)('div', {
              className: 'flex flex-wrap gap-2',
              children: (e.options ?? []).map((e) => {
                let t = l.includes(e.value)
                return (0, s.jsx)(
                  'button',
                  {
                    type: 'button',
                    onClick: () => a(t ? l.filter((t) => t !== e.value) : [...l, e.value]),
                    className: (0, G.cn)(
                      'rounded-full border px-3 py-1.5 text-label font-medium transition',
                      t
                        ? 'border-[var(--gen-primary)] bg-[var(--gen-primary-soft)] text-[var(--gen-primary-text)]'
                        : 'border-[var(--gen-border)] bg-white text-slate-600',
                    ),
                    children: e.label,
                  },
                  e.value,
                )
              }),
            })
          }
          if ('boolean' === e.type || 'checkbox' === e.type)
            return (0, s.jsxs)('label', {
              className:
                'font-[weight:inherit] inline-flex cursor-pointer items-center gap-2 text-body text-slate-700',
              children: [
                (0, s.jsx)('input', {
                  type: 'checkbox',
                  checked: !!t,
                  onChange: (e) => a(e.target.checked),
                  className: 'h-4 w-4 rounded border-slate-300 text-[var(--gen-primary)]',
                }),
                '是',
              ],
            })
          let r =
            'number' === e.type || 'integer' === e.type
              ? 'number'
              : 'date' === e.type
                ? 'date'
                : 'datetime' === e.type
                  ? 'datetime-local'
                  : 'phone' === e.type
                    ? 'tel'
                    : 'email' === e.type
                      ? 'email'
                      : 'url' === e.type
                        ? 'url'
                        : 'text'
          return (0, s.jsx)('input', {
            type: r,
            className: l,
            value: String(t ?? ''),
            placeholder: e.placeholder,
            onChange: (t) =>
              a(
                'number' === e.type || 'integer' === e.type
                  ? '' === t.target.value
                    ? ''
                    : Number(t.target.value)
                  : t.target.value,
              ),
          })
        }
        function tr({ block: e }) {
          let t = el(),
            a = (0, i.useRouter)(),
            { app: r } = t,
            n = eD(e_(e, 'collection')),
            o = r.spec.collections.find((e) => e.key === n),
            d = eD(e_(e, 'title'), o?.name ?? '提交信息'),
            c = eD(e_(e, 'description'), o?.description),
            m = eD(e_(e, 'submitText'), '提交'),
            p = eD(e_(e, 'successText'), '提交成功'),
            h = eD(e_(e, 'successPage')),
            [x, u] = l.useState({}),
            [b, g] = l.useState({}),
            [y, v] = l.useState(!1),
            [j, w] = l.useState(null),
            [N, k] = l.useState(null)
          if (
            (l.useEffect(() => {
              o &&
                u((e) =>
                  Object.keys(e).length
                    ? e
                    : Object.fromEntries(o.fields.map((e) => [e.key, ta(e)])),
                )
            }, [o]),
            !o)
          )
            return (0, s.jsxs)('div', {
              className:
                'font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] border border-dashed border-amber-200 bg-amber-50 p-5 text-body text-amber-700',
              children: [
                (0, s.jsx)(f.A, { className: 'h-4 w-4' }),
                '表单区块缺少有效的集合配置（',
                n || '未填写',
                '）',
              ],
            })
          let $ = async (e) => {
            ;(e.preventDefault(), k(null))
            let s = {}
            for (let e of o.fields) {
              let t = (function (e, t) {
                let a = '' === t || null == t || (Array.isArray(t) && 0 === t.length)
                if (e.required && a) return `请填写${eB(e)}`
                if (a) return null
                let s = e.validation?.message
                if ('phone' === e.type && !/^1[3-9]\d{9}$/.test(String(t).replace(/\D/g, '')))
                  return s || '请输入正确的手机号'
                if ('email' === e.type && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(t)))
                  return s || '请输入正确的邮箱'
                if ('number' === e.type || 'integer' === e.type) {
                  let a = Number(t)
                  if (!Number.isFinite(a)) return s || '请输入数字'
                  if ('integer' === e.type && !Number.isInteger(a)) return s || '请输入整数'
                  if (e.validation?.min !== void 0 && a < e.validation.min)
                    return s || `不能小于 ${e.validation.min}`
                  if (e.validation?.max !== void 0 && a > e.validation.max)
                    return s || `不能大于 ${e.validation.max}`
                }
                return e.validation?.minLength && String(t).length < e.validation.minLength
                  ? s || `至少 ${e.validation.minLength} 个字`
                  : e.validation?.maxLength && String(t).length > e.validation.maxLength
                    ? s || `最多 ${e.validation.maxLength} 个字`
                    : null
              })(e, x[e.key])
              t && (s[e.key] = t)
            }
            if (Object.keys(s).length) return void g(s)
            ;(g({}), v(!0))
            try {
              let e = await t.submitCollectionRecord(o.key, x)
              if (
                (w({
                  status: e.status,
                  message: 'pending' === e.status ? '已提交，等待管理方审核' : p,
                }),
                u(Object.fromEntries(o.fields.map((e) => [e.key, ta(e)]))),
                t.refresh(),
                h)
              ) {
                let e = 'edit' === t.mode ? `/apps/${r.id}` : `/s/${r.shortCode}`
                a.push(h.startsWith('/') ? h : `${e}/${h}`)
              }
            } catch (e) {
              k(e instanceof Error ? e.message : '提交失败，请稍后重试')
            } finally {
              v(!1)
            }
          }
          return j
            ? (0, s.jsx)(eZ, {
                title: d,
                description: c,
                children: (0, s.jsxs)('div', {
                  className: 'flex flex-col items-center gap-3 py-10 text-center',
                  children: [
                    (0, s.jsx)('div', {
                      className:
                        'flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600',
                      children: (0, s.jsx)(ej.A, { className: 'h-7 w-7' }),
                    }),
                    (0, s.jsx)('p', {
                      className: 'section-title text-slate-900',
                      children: j.message,
                    }),
                    (0, s.jsxs)('p', {
                      className: 'font-[weight:inherit] text-body text-slate-500',
                      children: ['审核状态：', eV(j.status)],
                    }),
                    (0, s.jsx)(eQ, { onClick: () => w(null), children: '再填一条' }),
                  ],
                }),
              })
            : (0, s.jsx)(eZ, {
                title: d,
                description: c,
                children: (0, s.jsxs)('form', {
                  onSubmit: $,
                  className: 'space-y-5',
                  children: [
                    (0, s.jsx)('div', {
                      className: 'grid gap-4 sm:grid-cols-2',
                      children: o.fields.map((e) =>
                        (0, s.jsxs)(
                          'div',
                          {
                            className: (0, G.cn)(
                              'long_text' === e.type || 'json' === e.type || 'file' === e.type
                                ? 'sm:col-span-2'
                                : '',
                            ),
                            children: [
                              (0, s.jsxs)('label', {
                                className:
                                  'mb-1.5 flex items-center gap-1 text-body font-medium text-slate-700',
                                children: [
                                  eB(e),
                                  e.required &&
                                    (0, s.jsx)('span', {
                                      className: 'text-rose-500',
                                      children: '*',
                                    }),
                                ],
                              }),
                              e.description &&
                                (0, s.jsx)('p', {
                                  className:
                                    'font-[weight:inherit] mb-1.5 text-label text-slate-400',
                                  children: e.description,
                                }),
                              (0, s.jsx)(tl, {
                                field: e,
                                value: x[e.key],
                                onChange: (t) => u((a) => ({ ...a, [e.key]: t })),
                              }),
                              b[e.key] &&
                                (0, s.jsx)('p', {
                                  className: 'font-[weight:inherit] mt-1 text-label text-rose-600',
                                  children: b[e.key],
                                }),
                            ],
                          },
                          e.key,
                        ),
                      ),
                    }),
                    N &&
                      (0, s.jsxs)('div', {
                        className:
                          'font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] bg-rose-50 p-3 text-body text-rose-700',
                        children: [(0, s.jsx)(f.A, { className: 'h-4 w-4' }), N],
                      }),
                    (0, s.jsxs)(eG, {
                      type: 'submit',
                      disabled: y,
                      children: [
                        y
                          ? (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' })
                          : (0, s.jsx)(ew.A, { className: 'h-4 w-4' }),
                        y ? '提交中…' : m,
                      ],
                    }),
                    o.permissions?.requireReview &&
                      (0, s.jsxs)('p', {
                        className:
                          'font-[weight:inherit] flex items-center gap-1.5 text-label text-slate-400',
                        children: [
                          (0, s.jsx)(eN.A, { className: 'h-3.5 w-3.5' }),
                          '提交后需管理方审核，通过后记录锁定',
                        ],
                      }),
                  ],
                }),
              })
        }
        function tn({ block: e }) {
          let t = el(),
            a = eD(e_(e, 'collection')),
            r = t.app.spec.collections.find((e) => e.key === a),
            [n, i] = l.useState(null),
            [o, d] = l.useState(null),
            [c, m] = l.useState(!0),
            [p, h] = l.useState(null)
          return (l.useEffect(() => {
            let e = new URLSearchParams(window.location.search)
            i(e.get('record') || e.get('id'))
          }, []),
          l.useEffect(() => {
            let e = !1
            return (
              (async () => {
                if (a) {
                  m(!0)
                  try {
                    let s = await t.listCollectionRecords(a, { pageSize: 100 })
                    if (e) return
                    let l = n ? s.items.find((e) => e.id === n) : s.items[0]
                    ;(d(l ?? null), h(l ? null : '没有找到这条记录'))
                  } catch (t) {
                    e || h(t instanceof Error ? t.message : '记录加载失败')
                  } finally {
                    e || m(!1)
                  }
                }
              })(),
              () => {
                e = !0
              }
            )
          }, [a, t, n]),
          r)
            ? (0, s.jsx)(eZ, {
                title: eD(e_(e, 'title'), `${r.name}详情`),
                description: eD(e_(e, 'description')),
                children: c
                  ? (0, s.jsxs)('div', {
                      className:
                        'font-[weight:inherit] flex items-center gap-2 py-10 text-body text-slate-500',
                      children: [(0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' }), '加载中…'],
                    })
                  : p || !o
                    ? (0, s.jsx)('p', {
                        className: 'font-[weight:inherit] text-body text-slate-500',
                        children: p || '暂无记录',
                      })
                    : (0, s.jsxs)('div', {
                        className: 'space-y-4',
                        children: [
                          (0, s.jsxs)('div', {
                            className: 'flex items-center justify-between',
                            children: [
                              (0, s.jsx)('span', {
                                className: (0, G.cn)(
                                  'rounded-full border px-2.5 py-1 text-label font-medium',
                                  eF(o.status),
                                ),
                                children: eV(o.status),
                              }),
                              (0, s.jsx)('span', {
                                className: 'font-[weight:inherit] text-label text-slate-400',
                                children: new Date(o.createdAt).toLocaleString('zh-CN'),
                              }),
                            ],
                          }),
                          (0, s.jsx)('dl', {
                            className: 'grid gap-4 sm:grid-cols-2',
                            children: r.fields.map((e) =>
                              (0, s.jsxs)(
                                'div',
                                {
                                  className:
                                    'rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-slate-50/70 p-4',
                                  children: [
                                    (0, s.jsx)('dt', {
                                      className: 'text-label font-medium text-slate-400',
                                      children: eB(e),
                                    }),
                                    (0, s.jsx)('dd', {
                                      className:
                                        'font-[weight:inherit] mt-1 text-body text-slate-700',
                                      children: (0, s.jsx)(e9, {
                                        field: e,
                                        value: o.data?.[e.key],
                                      }),
                                    }),
                                  ],
                                },
                                e.key,
                              ),
                            ),
                          }),
                          o.reviewReason &&
                            (0, s.jsxs)('p', {
                              className:
                                'font-[weight:inherit] rounded bg-rose-50 p-3 text-body text-rose-700',
                              children: ['驳回原因：', o.reviewReason],
                            }),
                        ],
                      }),
              })
            : null
        }
        function ti({ block: e }) {
          let { app: t } = el(),
            a = eD(e_(e, 'collection')),
            r = t.spec.collections.find((e) => e.key === a),
            n = eD(e_(e, 'groupBy'), r?.fields[0]?.key ?? ''),
            i = eD(e_(e, 'title'), '数据分布'),
            { items: o, loading: d, error: c } = e6(a, void 0, 500),
            m = l.useMemo(() => {
              let e = new Map()
              for (let t of o) {
                let a = t.data?.[n],
                  s = Array.isArray(a) ? a.join('、') : null == a || '' === a ? '未填写' : String(a)
                e.set(s, (e.get(s) ?? 0) + 1)
              }
              return [...e.entries()].sort((e, t) => t[1] - e[1]).slice(0, 12)
            }, [n, o]),
            p = Math.max(1, ...m.map(([, e]) => e))
          return (0, s.jsx)(eZ, {
            title: i,
            description: eD(e_(e, 'description')),
            children: d
              ? (0, s.jsxs)('div', {
                  className:
                    'font-[weight:inherit] flex items-center gap-2 py-10 text-body text-slate-500',
                  children: [(0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' }), '统计中…'],
                })
              : c
                ? (0, s.jsx)('p', {
                    className: 'font-[weight:inherit] text-body text-rose-600',
                    children: c,
                  })
                : 0 === m.length
                  ? (0, s.jsx)('p', {
                      className: 'font-[weight:inherit] text-body text-slate-500',
                      children: '暂无数据',
                    })
                  : (0, s.jsx)('div', {
                      className: 'space-y-3',
                      children: m.map(([e, t]) =>
                        (0, s.jsxs)(
                          'div',
                          {
                            children: [
                              (0, s.jsxs)('div', {
                                className:
                                  'font-[weight:inherit] mb-1 flex items-center justify-between text-label text-slate-600',
                                children: [
                                  (0, s.jsx)('span', { children: e }),
                                  (0, s.jsx)('span', {
                                    className: 'font-medium text-slate-900',
                                    children: t,
                                  }),
                                ],
                              }),
                              (0, s.jsx)('div', {
                                className: 'h-2.5 overflow-hidden rounded-full bg-slate-100',
                                children: (0, s.jsx)('div', {
                                  className: 'h-full rounded-full transition-all',
                                  style: {
                                    width: `${Math.max(4, (t / p) * 100)}%`,
                                    background: 'var(--gen-primary)',
                                  },
                                }),
                              }),
                            ],
                          },
                          e,
                        ),
                      ),
                    }),
          })
        }
        function to({ block: e }) {
          let { items: t, loading: a } = e6(eD(e_(e, 'collection')), void 0, 500),
            l = eD(e_(e, 'title'), '记录总数'),
            r = a ? '…' : String(t.length)
          return (0, s.jsxs)('div', {
            className:
              'rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white p-5 shadow-elevation-sm',
            children: [
              (0, s.jsx)('p', {
                className: 'text-label font-medium uppercase tracking-wide text-slate-400',
                children: l,
              }),
              (0, s.jsx)('p', {
                className: 'mt-2 text-3xl font-bold text-[var(--gen-primary-text)]',
                children: r,
              }),
              eD(e_(e, 'description')) &&
                (0, s.jsx)('p', {
                  className: 'font-[weight:inherit] mt-1 text-label text-slate-500',
                  children: eD(e_(e, 'description')),
                }),
            ],
          })
        }
        function td({ block: e }) {
          let { app: t, mode: a } = el(),
            l = eD(e_(e, 'label'), '继续'),
            r = eD(e_(e, 'page')),
            n =
              eD(e_(e, 'href')) ||
              (r ? ('edit' === a ? `/apps/${t.id}/${r}` : `/s/${t.shortCode}/${r}`) : '')
          return (0, s.jsx)('div', {
            className: 'flex flex-wrap gap-3',
            children: n
              ? (0, s.jsxs)('a', {
                  href: n,
                  className:
                    'inline-flex items-center gap-2 rounded-[var(--gen-radius)] px-4 py-2.5 text-body font-medium text-white shadow-elevation-sm transition hover:brightness-110',
                  style: { background: 'var(--gen-primary)' },
                  children: [l, (0, s.jsx)(eu.A, { className: 'h-4 w-4' })],
                })
              : (0, s.jsx)(eG, { children: l }),
          })
        }
        function tc() {
          return (0, s.jsx)('div', { className: 'h-4' })
        }
        function tm({ pages: e, currentPath: t, base: a }) {
          let l = t.replace(/^\/+|\/+$/g, '')
          return (0, s.jsx)('nav', {
            className: 'flex flex-wrap items-center gap-1 bg-card px-3 py-2',
            children: e
              .filter((e) => !e.nav.hidden)
              .map((e) => {
                let t = e.path.replace(/^\/+|\/+$/g, '')
                return (0, s.jsx)(
                  'a',
                  {
                    href: t ? `${a}/${t}` : a,
                    className: (0, G.cn)(
                      'rounded-full px-3 py-1.5 text-body font-medium transition',
                      t === l
                        ? 'bg-[var(--gen-primary-soft)] text-[var(--gen-primary-text)]'
                        : 'text-slate-600 hover:bg-slate-100',
                    ),
                    children: e.nav.label || e.title,
                  },
                  e.id,
                )
              }),
          })
        }
        function tp({ message: e = '这个页面还没有内容' }) {
          return (0, s.jsxs)('div', {
            className:
              'flex flex-col items-center justify-center gap-3 rounded-[var(--gen-radius)] border border-dashed border-[var(--gen-border)] bg-white px-6 py-16 text-center',
            children: [
              (0, s.jsx)('div', {
                className:
                  'flex h-12 w-12 items-center justify-center rounded-full bg-[var(--gen-primary-soft)] text-[var(--gen-primary)]',
                children: (0, s.jsx)(ef.A, { className: 'h-5 w-5' }),
              }),
              (0, s.jsx)('p', {
                className: 'font-[weight:inherit] text-body text-slate-500',
                children: e,
              }),
            ],
          })
        }
        function th({ type: e }) {
          return (0, s.jsxs)('div', {
            className:
              'font-[weight:inherit] flex items-center gap-2 rounded-[var(--gen-radius)] border border-dashed border-amber-200 bg-amber-50 p-4 text-body text-amber-700',
            children: [(0, s.jsx)(f.A, { className: 'h-4 w-4' }), '暂不支持的区块类型：', e],
          })
        }
        function tx({ app: e, mode: t, role: a, collections: r, pagePath: n }) {
          var i
          let o,
            d,
            c,
            m,
            p = l.useMemo(() => {
              var t
              let a
              return (
                (t = e.spec),
                (a = ez.safeParse(t)).success
                  ? { spec: a.data, error: null }
                  : {
                      spec: null,
                      error: a.error.issues
                        .map((e) => `${e.path.join('.')}: ${e.message}`)
                        .join('；'),
                    }
              )
            }, [e.spec])
          if (!p.spec)
            return (0, s.jsx)('div', {
              className: 'mx-auto max-w-3xl p-6',
              children: (0, s.jsxs)('div', {
                className:
                  'font-[weight:inherit] rounded-2xl border border-rose-200 bg-rose-50 p-5 text-body text-rose-700',
                children: [
                  (0, s.jsxs)('div', {
                    className: 'flex items-center gap-2 font-semibold',
                    children: [(0, s.jsx)(f.A, { className: 'h-4 w-4' }), 'AppSpec 校验失败'],
                  }),
                  (0, s.jsx)('p', {
                    className: 'mt-2 whitespace-pre-wrap leading-6',
                    children: p.error,
                  }),
                ],
              }),
            })
          let h = p.spec,
            x =
              ((c = eU(n)),
              (m = h.pages.find((e) => eU(e.path) === c)) || (c ? null : (h.pages[0] ?? null))),
            u = 'edit' === t ? `/apps/${e.id}` : `/s/${e.shortCode}`,
            b = x?.blocks.some((e) => 'hero' === e.type && !e.hidden)
          return x
            ? (0, s.jsx)(er, {
                app: e,
                mode: t,
                role: a,
                collections: r,
                children: (0, s.jsxs)('div', {
                  className:
                    'min-h-full bg-[radial-gradient(circle_at_top_left,var(--gen-primary-soft),transparent_42%)]',
                  style:
                    ((o = eH[(i = h).theme.palette ?? ''] ?? eH['education-green']),
                    (d =
                      { none: '0px', sm: '6px', md: '10px', lg: '16px', xl: '24px' }[
                        i.theme.radius
                      ] ?? '10px'),
                    {
                      '--gen-primary': o.primary,
                      '--gen-primary-soft': o.primarySoft,
                      '--gen-primary-text': o.primaryText,
                      '--gen-accent': o.accent,
                      '--gen-surface': o.surface,
                      '--gen-border': o.border,
                      '--gen-radius': d,
                    }),
                  children: [
                    h.pages.length > 1 &&
                      (0, s.jsx)('div', {
                        className: 'sticky top-0 z-20 bg-card',
                        children: (0, s.jsx)(tm, { pages: h.pages, currentPath: x.path, base: u }),
                      }),
                    (0, s.jsxs)('div', {
                      className: 'mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8',
                      children: [
                        !b &&
                          (0, s.jsxs)('header', {
                            className: 'px-1 py-3',
                            children: [
                              (0, s.jsxs)('div', {
                                className:
                                  'flex items-center gap-2 text-label font-medium text-[var(--gen-primary)]',
                                children: [(0, s.jsx)(O.A, { className: 'h-3.5 w-3.5' }), h.name],
                              }),
                              (0, s.jsx)('h1', {
                                className: 'mt-2 page-title text-slate-900 sm:text-3xl',
                                children: x.title,
                              }),
                              h.description &&
                                (0, s.jsx)('p', {
                                  className:
                                    'font-[weight:inherit] mt-2 max-w-3xl text-body leading-6 text-slate-500',
                                  children: h.description,
                                }),
                            ],
                          }),
                        0 === x.blocks.length
                          ? (0, s.jsx)(tp, { message: '这个页面还没有配置区块' })
                          : x.blocks.map((e, t) =>
                              (0, s.jsx)(
                                l.Fragment,
                                {
                                  children: (function (e, t) {
                                    if (e.hidden) return null
                                    switch (e.type) {
                                      case 'hero':
                                        return (0, s.jsx)(eX, { block: e })
                                      case 'text':
                                      case 'modal':
                                        return (0, s.jsx)(e0, { block: e })
                                      case 'rich_text':
                                      case 'markdown':
                                        return (0, s.jsx)(e1, { block: e })
                                      case 'image':
                                        return (0, s.jsx)(e5, { block: e })
                                      case 'video':
                                        return (0, s.jsx)(e2, { block: e })
                                      case 'card_grid':
                                        return (0, s.jsx)(e4, { block: e })
                                      case 'divider':
                                        return (0, s.jsx)(tc, {})
                                      case 'nav':
                                      case 'tabs':
                                        return (0, s.jsx)(e3, { block: e })
                                      case 'form':
                                        return (0, s.jsx)(tr, { block: e })
                                      case 'record_list':
                                        return (0, s.jsx)(e8, { block: e })
                                      case 'record_detail':
                                        return (0, s.jsx)(tn, { block: e })
                                      case 'table':
                                        return (0, s.jsx)(tt, { block: e })
                                      case 'chart':
                                        return (0, s.jsx)(ti, { block: e })
                                      case 'stat':
                                        return (0, s.jsx)(to, { block: e })
                                      case 'button':
                                        return (0, s.jsx)(td, { block: e })
                                      case 'custom_html':
                                      case 'custom_react':
                                        return (0, s.jsx)(eh, { block: e })
                                      default:
                                        return (0, s.jsx)(th, { type: String(e.type ?? t) })
                                    }
                                  })(e, t),
                                },
                                e.id || `${x.id}-${t}`,
                              ),
                            ),
                        (0, s.jsxs)('footer', {
                          className:
                            'font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 py-5 text-label text-slate-400',
                          children: [
                            (0, s.jsxs)('span', {
                              className: 'inline-flex items-center gap-1.5',
                              children: [
                                (0, s.jsx)(O.A, { className: 'h-3.5 w-3.5' }),
                                h.name,
                                ' \xb7 由 IHUI AI 生成',
                              ],
                            }),
                            (0, s.jsxs)('span', {
                              children: [
                                'edit' === t ? '编辑预览' : '公开页',
                                ' \xb7 v',
                                e.publishedVersion || e.version,
                              ],
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              })
            : (0, s.jsxs)('div', {
                className: 'mx-auto flex max-w-3xl flex-col items-center gap-4 p-10 text-center',
                children: [
                  (0, s.jsx)('div', {
                    className:
                      'flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--gen-primary-soft)] text-[var(--gen-primary)]',
                    children: (0, s.jsx)(ea.A, { className: 'h-7 w-7' }),
                  }),
                  (0, s.jsxs)('div', {
                    children: [
                      (0, s.jsx)('h1', {
                        className: 'text-heading font-semibold text-slate-900',
                        children: '页面不存在',
                      }),
                      (0, s.jsxs)('p', {
                        className: 'font-[weight:inherit] mt-1 text-body text-slate-500',
                        children: ['地址 `/ ', n, '` 没有匹配到这个应用的页面。'],
                      }),
                    ],
                  }),
                  (0, s.jsx)('div', {
                    className: 'flex flex-wrap justify-center gap-2',
                    children: h.pages.map((e) =>
                      (0, s.jsx)(
                        'a',
                        {
                          href: e.path ? `${u}/${eU(e.path)}` : u,
                          className:
                            'font-[weight:inherit] rounded-full border border-[var(--gen-border)] bg-white px-3 py-1.5 text-body text-slate-600 hover:bg-[var(--gen-primary-soft)]',
                          children: e.title,
                        },
                        e.id,
                      ),
                    ),
                  }),
                ],
              })
        }
        function tu({ message: e = '应用不存在或还没有发布' }) {
          return (0, s.jsxs)('div', {
            className:
              'flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center',
            children: [
              (0, s.jsx)('div', {
                className:
                  'flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400',
                children: (0, s.jsx)(f.A, { className: 'h-7 w-7' }),
              }),
              (0, s.jsxs)('div', {
                children: [
                  (0, s.jsx)('h1', {
                    className: 'text-heading font-semibold text-slate-900',
                    children: '打不开这个应用',
                  }),
                  (0, s.jsx)('p', {
                    className: 'font-[weight:inherit] mt-1 max-w-md text-body text-slate-500',
                    children: e,
                  }),
                ],
              }),
              (0, s.jsxs)('a', {
                href: '/app-square',
                className:
                  'inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-body font-medium text-white',
                children: [(0, s.jsx)(_.A, { className: 'h-4 w-4' }), '去生成应用广场'],
              }),
            ],
          })
        }
        var tb = a(956166),
          tf = a(8926),
          tg = a(778418),
          ty = a(341594),
          tv = a(161365),
          tj = a(8378)
        let tw = { to: '', provider: 'dingtalk', url: '', secret: '' }
        function tN(e, t) {
          return `${e}:${t}`
        }
        function tk(e) {
          let t = e?.provider
          return {
            to: 'string' == typeof e?.to ? e.to : Array.isArray(e?.to) ? e.to.join(',') : '',
            provider: 'feishu' === t || 'wechat' === t ? t : 'dingtalk',
            url:
              'string' == typeof e?.url
                ? e.url
                : 'string' == typeof e?.webhookUrl
                  ? e.webhookUrl
                  : '',
            secret: 'string' == typeof e?.secret ? e.secret : '',
          }
        }
        function t$(e, t) {
          return 'email' === e || 'sms' === e
            ? t.to.trim()
              ? { to: t.to.trim() }
              : {}
            : 'im' === e
              ? {
                  provider: t.provider,
                  url: t.url.trim(),
                  ...(t.secret.trim() ? { secret: t.secret.trim() } : {}),
                }
              : {}
        }
        let tC = [
            { key: 'basic', label: '基本', icon: (0, s.jsx)(B.A, { className: 'h-4 w-4' }) },
            { key: 'pages', label: '页面', icon: (0, s.jsx)(T.A, { className: 'h-4 w-4' }) },
            { key: 'data', label: '数据', icon: (0, s.jsx)(V.A, { className: 'h-4 w-4' }) },
            { key: 'analytics', label: '分析', icon: (0, s.jsx)(tb.A, { className: 'h-4 w-4' }) },
            { key: 'code', label: '代码', icon: (0, s.jsx)(tf.A, { className: 'h-4 w-4' }) },
            { key: 'permissions', label: '权限', icon: (0, s.jsx)(c.A, { className: 'h-4 w-4' }) },
            { key: 'notify', label: '通知', icon: (0, s.jsx)(tg.A, { className: 'h-4 w-4' }) },
            { key: 'versions', label: '版本', icon: (0, s.jsx)(ty.A, { className: 'h-4 w-4' }) },
            { key: 'network', label: '外网', icon: (0, s.jsx)(tv.A, { className: 'h-4 w-4' }) },
          ],
          tA = JSON.stringify(
            {
              dataScopes: [],
              network: { enabled: !1, allowedHosts: [], requireApproval: !0 },
              actions: ['submit', 'editOwn', 'navigate'],
              storage: 'none',
            },
            null,
            2,
          ),
          tS = `<section style="padding:24px;font-family:var(--font-sans, system-ui)">
  <h2 style="margin:0 0 8px">自定义区块</h2>
  <p style="color:#64748b">这段 HTML 在独立沙箱里运行，只能通过数据桥读写被授权的集合。</p>
  <button id="ping" style="margin-top:12px;padding:8px 14px;border:0;border-radius:8px;background:#0f766e;color:#fff">点我</button>
  <p id="out" style="margin-top:10px;color:#0f766e"></p>
  <script>
    document.getElementById('ping').onclick = async () => {
      const out = document.getElementById('out');
      try {
        const res = await GenAppBridge.query('报名记录');
        out.textContent = '已读取 ' + res.total + ' 条记录';
      } catch (err) { out.textContent = err.message; }
    };
  <\/script>
</section>`
        function tK({ children: e, className: t }) {
          return (0, s.jsx)('div', {
            className: (0, G.cn)(
              'rounded-lg border border-slate-200 bg-white p-5 shadow-elevation-sm',
              t,
            ),
            children: e,
          })
        }
        function tI({ label: e, children: t }) {
          return (0, s.jsxs)('label', {
            className: 'block',
            children: [
              (0, s.jsx)('span', {
                className: 'mb-1.5 block text-body font-medium text-slate-700',
                children: e,
              }),
              t,
            ],
          })
        }
        function tP({ app: e, onRefresh: t }) {
          let [a, r] = l.useState('basic'),
            [n, i] = l.useState(e.name),
            [o, d] = l.useState(e.description ?? ''),
            [c, m] = l.useState(e.category ?? ''),
            [p, h] = l.useState(e.listed ?? !0),
            [u, b] = l.useState(''),
            [g, y] = l.useState(null),
            [v, w] = l.useState(null),
            [N, k] = l.useState(null),
            [$, C] = l.useState([]),
            [A, S] = l.useState(null),
            [K, I] = l.useState([]),
            [P, R] = l.useState([]),
            [L, E] = l.useState({}),
            [Y, O] = l.useState([]),
            [z, _] = l.useState([]),
            [D, B] = l.useState(''),
            [V, W] = l.useState([]),
            [J, Q] = l.useState('block-1'),
            [Z, X] = l.useState('html'),
            [ee, ea] = l.useState(e.spec.pages[0]?.path ?? ''),
            [es, el] = l.useState(() =>
              tS.replace('报名记录', e.spec.collections[0]?.key ?? 'records'),
            ),
            [er, en] = l.useState(tA),
            ei = l.useCallback(
              async (t) => {
                ;(y(`load-${t}`), k(null))
                try {
                  if (
                    ('versions' === t && C(await (0, et.yO)(e.id)),
                    'analytics' === t && S(await (0, et.CD)(e.id)),
                    'permissions' === t && I(await (0, et.zA)(e.id)),
                    'notify' === t)
                  ) {
                    let [t, a] = await Promise.all([(0, et.Nz)(e.id), (0, et.Rz)(e.id)])
                    ;(R(t),
                      E((e) => {
                        let a = { ...e }
                        for (let e of t)
                          'site' !== e.channel && (a[tN(e.role, e.channel)] = tk(e.config))
                        return a
                      }),
                      O(a))
                  }
                  ;('network' === t && _(await (0, et.uc)(e.id)),
                    'code' === t && W(await (0, et.QW)(e.id)))
                } catch (e) {
                  k(e instanceof Error ? e.message : '加载失败')
                } finally {
                  y(null)
                }
              },
              [e.id],
            )
          l.useEffect(() => {
            ei(a)
          }, [a, ei])
          let eo = async (e, a, s) => {
            ;(y(e), k(null), w(null))
            try {
              ;(await a(), w('已保存'), s?.refresh !== !1 && t())
            } catch (e) {
              k(e instanceof Error ? e.message : '操作失败')
            } finally {
              y(null)
            }
          }
          return (0, s.jsxs)('div', {
            className: 'mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8',
            children: [
              (0, s.jsxs)('header', {
                className: 'flex flex-wrap items-start justify-between gap-4',
                children: [
                  (0, s.jsxs)('div', {
                    children: [
                      (0, s.jsxs)('div', {
                        className:
                          'flex items-center gap-2 text-label font-medium text-[var(--gen-primary,#0f766e)]',
                        children: [
                          (0, s.jsx)(ex.A, { className: 'h-4 w-4' }),
                          '应用设置 \xb7 ',
                          'published' === e.status ? `已发布 v${e.publishedVersion}` : '草稿',
                        ],
                      }),
                      (0, s.jsx)('h1', {
                        className: 'mt-2 page-title text-slate-900',
                        children: e.name,
                      }),
                      (0, s.jsx)('p', {
                        className: 'font-[weight:inherit] mt-1 text-body text-slate-500',
                        children: '页面、数据、权限、通知和发布都在这里管理。',
                      }),
                    ],
                  }),
                  (0, s.jsxs)('div', {
                    className: 'flex flex-wrap gap-2',
                    children: [
                      (0, s.jsxs)('a', {
                        href: `/s/${e.shortCode}`,
                        target: '_blank',
                        rel: 'noreferrer',
                        className:
                          'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50',
                        children: [(0, s.jsx)(T.A, { className: 'h-4 w-4' }), '公开页'],
                      }),
                      (0, s.jsxs)('button', {
                        type: 'button',
                        onClick: () =>
                          void eo('publish', async () => {
                            let t = await (0, et.nP)(e.id, {
                              listed: p,
                              category: c.trim() || void 0,
                            })
                            w(`已发布 v${t.version.version}`)
                          }),
                        disabled: 'publish' === g,
                        className:
                          'inline-flex items-center gap-2 rounded-xl bg-[var(--gen-primary,#0f766e)] px-4 py-2 text-body font-medium text-white disabled:opacity-50',
                        children: [
                          'publish' === g
                            ? (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' })
                            : (0, s.jsx)(F.A, { className: 'h-4 w-4' }),
                          '发布',
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              (v || N) &&
                (0, s.jsxs)('div', {
                  className: (0, G.cn)(
                    'font-[weight:inherit] flex items-center gap-2 rounded-xl border px-4 py-3 text-body',
                    N
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                  ),
                  children: [
                    N
                      ? (0, s.jsx)(f.A, { className: 'h-4 w-4' })
                      : (0, s.jsx)(H.A, { className: 'h-4 w-4' }),
                    N || v,
                  ],
                }),
              (0, s.jsxs)('div', {
                className: 'grid gap-5 lg:grid-cols-[220px,1fr]',
                children: [
                  (0, s.jsx)('nav', {
                    className:
                      'flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 lg:flex-col',
                    children: tC.map((e) =>
                      (0, s.jsxs)(
                        j.B,
                        {
                          type: 'button',
                          onClick: () => r(e.key),
                          className: (0, G.cn)(
                            'flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-body font-medium transition',
                            a === e.key
                              ? 'bg-[var(--gen-primary-soft,#ecfdf5)] text-[var(--gen-primary-text,#134e4a)]'
                              : 'text-slate-600 hover:bg-slate-50',
                          ),
                          children: [e.icon, e.label],
                        },
                        e.key,
                      ),
                    ),
                  }),
                  (0, s.jsxs)('div', {
                    className: 'min-w-0 space-y-4',
                    children: [
                      'basic' === a &&
                        (0, s.jsxs)(tK, {
                          className: 'space-y-4',
                          children: [
                            (0, s.jsxs)('div', {
                              className: 'flex items-center gap-2 section-title-sm text-slate-900',
                              children: [
                                (0, s.jsx)(x.A, {
                                  className: 'h-4 w-4 text-[var(--gen-primary,#0f766e)]',
                                }),
                                'AI 继续生成',
                              ],
                            }),
                            (0, s.jsx)(eW.T, {
                              value: u,
                              onChange: (e) => b(e.target.value),
                              placeholder:
                                '例如：增加一个“课程安排”页面，字段有课程名、日期、老师；再加一个报名表单，手机号必填。',
                              className:
                                'font-[weight:inherit] min-h-28 w-full rounded-md border border-slate-200 px-3 py-2.5 text-body outline-none focus:border-[var(--gen-primary,#0f766e)]',
                            }),
                            (0, s.jsxs)('div', {
                              className: 'flex flex-wrap gap-2',
                              children: [
                                (0, s.jsxs)('button', {
                                  type: 'button',
                                  onClick: () =>
                                    void eo('generate', async () => {
                                      if (!u.trim()) throw Error('先写一句生成要求')
                                      ;(await (0, et.Vd)(e.id, u.trim()),
                                        b(''),
                                        w('已生成新版本，请检查后发布'))
                                    }),
                                  disabled: 'generate' === g,
                                  className:
                                    'inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-body font-medium text-white disabled:opacity-50',
                                  children: [
                                    'generate' === g
                                      ? (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' })
                                      : (0, s.jsx)(x.A, { className: 'h-4 w-4' }),
                                    '生成新版本',
                                  ],
                                }),
                                (0, s.jsx)('span', {
                                  className:
                                    'font-[weight:inherit] self-center text-label text-slate-400',
                                  children: '生成后先预览，再点右上角发布',
                                }),
                              ],
                            }),
                            (0, s.jsx)('div', { className: 'pt-4' }),
                            (0, s.jsxs)('div', {
                              className: 'grid gap-4 sm:grid-cols-2',
                              children: [
                                (0, s.jsx)(tI, {
                                  label: '应用名称',
                                  children: (0, s.jsx)('input', {
                                    value: n,
                                    onChange: (e) => i(e.target.value),
                                    className:
                                      'font-[weight:inherit] w-full rounded-md border border-slate-200 px-3 py-2.5 text-body',
                                  }),
                                }),
                                (0, s.jsx)(tI, {
                                  label: '分类',
                                  children: (0, s.jsx)('input', {
                                    value: c,
                                    onChange: (e) => m(e.target.value),
                                    placeholder: '教育 / 活动 / 工具',
                                    className:
                                      'font-[weight:inherit] w-full rounded-md border border-slate-200 px-3 py-2.5 text-body',
                                  }),
                                }),
                              ],
                            }),
                            (0, s.jsx)(tI, {
                              label: '简介',
                              children: (0, s.jsx)(eW.T, {
                                value: o,
                                onChange: (e) => d(e.target.value),
                                className:
                                  'font-[weight:inherit] min-h-24 w-full rounded-md border border-slate-200 px-3 py-2.5 text-body',
                              }),
                            }),
                            (0, s.jsxs)('label', {
                              className:
                                'font-[weight:inherit] flex items-center gap-2 text-body text-slate-700',
                              children: [
                                (0, s.jsx)('input', {
                                  type: 'checkbox',
                                  checked: p,
                                  onChange: (e) => h(e.target.checked),
                                }),
                                '发布后自动上架到生成应用广场',
                              ],
                            }),
                            (0, s.jsxs)('button', {
                              type: 'button',
                              onClick: () =>
                                void eo('basic', async () => {
                                  await (0, et.R_)(e.id, {
                                    name: n.trim(),
                                    description: o.trim(),
                                    category: c.trim(),
                                  })
                                }),
                              disabled: 'basic' === g,
                              className:
                                'inline-flex items-center gap-2 rounded-xl bg-[var(--gen-primary,#0f766e)] px-4 py-2 text-body font-medium text-white disabled:opacity-50',
                              children: [
                                'basic' === g
                                  ? (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' })
                                  : (0, s.jsx)(H.A, { className: 'h-4 w-4' }),
                                '保存基本信息',
                              ],
                            }),
                          ],
                        }),
                      'pages' === a &&
                        (0, s.jsxs)(tK, {
                          children: [
                            (0, s.jsxs)('div', {
                              className: 'mb-4 flex items-center justify-between',
                              children: [
                                (0, s.jsxs)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: ['页面（', e.spec.pages.length, '）'],
                                }),
                                (0, s.jsx)('span', {
                                  className: 'font-[weight:inherit] text-label text-slate-400',
                                  children: '页面路径可在 AppSpec 里由 AI 修改',
                                }),
                              ],
                            }),
                            (0, s.jsx)('div', {
                              className: 'space-y-2',
                              children: e.spec.pages.map((t) =>
                                (0, s.jsxs)(
                                  'div',
                                  {
                                    className:
                                      'flex flex-wrap items-center justify-between gap-3 py-3',
                                    children: [
                                      (0, s.jsxs)('div', {
                                        children: [
                                          (0, s.jsxs)('div', {
                                            className:
                                              'flex items-center gap-2 text-body font-medium text-slate-800',
                                            children: [
                                              t.title,
                                              (0, s.jsx)('span', {
                                                className:
                                                  'rounded-full bg-slate-100 px-2 py-0.5 text-caption text-slate-500',
                                                children: t.kind,
                                              }),
                                            ],
                                          }),
                                          (0, s.jsxs)('div', {
                                            className:
                                              'font-[weight:inherit] mt-1 font-mono text-label text-slate-400',
                                            children: ['/', t.path],
                                          }),
                                        ],
                                      }),
                                      (0, s.jsxs)('a', {
                                        href: `/apps/${e.id}/${t.path}`,
                                        className:
                                          'inline-flex items-center gap-1 text-label font-medium text-[var(--gen-primary,#0f766e)] hover:underline',
                                        children: [
                                          '打开',
                                          (0, s.jsx)(T.A, { className: 'h-3 w-3' }),
                                        ],
                                      }),
                                    ],
                                  },
                                  t.id,
                                ),
                              ),
                            }),
                          ],
                        }),
                      'data' === a &&
                        (0, s.jsxs)(tK, {
                          children: [
                            (0, s.jsxs)('div', {
                              className: 'mb-4 flex items-center justify-between',
                              children: [
                                (0, s.jsx)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: '数据集合',
                                }),
                                (0, s.jsx)('a', {
                                  href: `/apps/${e.id}/data/${e.spec.collections[0]?.key ?? ''}`,
                                  className:
                                    'text-label font-medium text-[var(--gen-primary,#0f766e)] hover:underline',
                                  children: '打开数据管理',
                                }),
                              ],
                            }),
                            (0, s.jsxs)('div', {
                              className: 'space-y-2',
                              children: [
                                e.spec.collections.map((t) =>
                                  (0, s.jsxs)(
                                    'a',
                                    {
                                      href: `/apps/${e.id}/data/${t.key}`,
                                      className:
                                        'font-[weight:inherit] flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-body hover:bg-slate-50',
                                      children: [
                                        (0, s.jsxs)('span', {
                                          children: [
                                            (0, s.jsx)('span', {
                                              className: 'font-medium text-slate-800',
                                              children: t.name,
                                            }),
                                            (0, s.jsx)('span', {
                                              className:
                                                'font-[weight:inherit] ml-2 font-mono text-label text-slate-400',
                                              children: t.key,
                                            }),
                                          ],
                                        }),
                                        (0, s.jsxs)('span', {
                                          className:
                                            'font-[weight:inherit] text-label text-slate-400',
                                          children: [t.fields.length, ' 个字段'],
                                        }),
                                      ],
                                    },
                                    t.key,
                                  ),
                                ),
                                0 === e.spec.collections.length &&
                                  (0, s.jsx)('p', {
                                    className: 'font-[weight:inherit] text-body text-slate-500',
                                    children: '还没有数据集合',
                                  }),
                              ],
                            }),
                          ],
                        }),
                      'analytics' === a &&
                        (0, s.jsxs)('div', {
                          className: 'space-y-4',
                          children: [
                            (0, s.jsxs)(tK, {
                              children: [
                                (0, s.jsxs)('div', {
                                  className: 'mb-4 flex items-center justify-between',
                                  children: [
                                    (0, s.jsxs)('div', {
                                      children: [
                                        (0, s.jsx)('h2', {
                                          className: 'section-title-sm text-slate-900',
                                          children: '基础分析',
                                        }),
                                        (0, s.jsx)('p', {
                                          className:
                                            'font-[weight:inherit] mt-1 text-label text-slate-500',
                                          children:
                                            '访问与公开提交为生成应用广场累计口径，转化率 = 公开提交 / 访问。',
                                        }),
                                      ],
                                    }),
                                    (0, s.jsxs)('button', {
                                      type: 'button',
                                      onClick: () => void ei('analytics'),
                                      className:
                                        'font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-500 hover:text-slate-800',
                                      children: [
                                        (0, s.jsx)(q.A, {
                                          className: (0, G.cn)(
                                            'h-3.5 w-3.5',
                                            'load-analytics' === g && 'animate-spin',
                                          ),
                                        }),
                                        '刷新',
                                      ],
                                    }),
                                  ],
                                }),
                                A
                                  ? (0, s.jsxs)(s.Fragment, {
                                      children: [
                                        (0, s.jsxs)('div', {
                                          className: 'grid grid-cols-2 gap-3 sm:grid-cols-4',
                                          children: [
                                            (0, s.jsxs)('div', {
                                              className:
                                                'rounded-xl border border-slate-200 bg-slate-50 p-4',
                                              children: [
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'font-[weight:inherit] text-label text-slate-500',
                                                  children: '访问量',
                                                }),
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'mt-1 text-display font-semibold text-slate-900',
                                                  children: A.summary.views,
                                                }),
                                              ],
                                            }),
                                            (0, s.jsxs)('div', {
                                              className:
                                                'rounded-xl border border-slate-200 bg-slate-50 p-4',
                                              children: [
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'font-[weight:inherit] text-label text-slate-500',
                                                  children: '提交记录',
                                                }),
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'mt-1 text-display font-semibold text-slate-900',
                                                  children: A.summary.recordsTotal,
                                                }),
                                              ],
                                            }),
                                            (0, s.jsxs)('div', {
                                              className:
                                                'rounded-xl border border-slate-200 bg-slate-50 p-4',
                                              children: [
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'font-[weight:inherit] text-label text-slate-500',
                                                  children: '转化率',
                                                }),
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'mt-1 text-display font-semibold text-slate-900',
                                                  children:
                                                    null === A.summary.conversionRate
                                                      ? '—'
                                                      : `${A.summary.conversionRate.toFixed(1)}%`,
                                                }),
                                                null === A.summary.conversionRate &&
                                                  (0, s.jsx)('div', {
                                                    className: 'mt-1 text-badge text-slate-400',
                                                    children: '访问样本不足',
                                                  }),
                                              ],
                                            }),
                                            (0, s.jsxs)('div', {
                                              className:
                                                'rounded-xl border border-slate-200 bg-slate-50 p-4',
                                              children: [
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'font-[weight:inherit] text-label text-slate-500',
                                                  children: '收藏',
                                                }),
                                                (0, s.jsx)('div', {
                                                  className:
                                                    'mt-1 text-display font-semibold text-slate-900',
                                                  children: A.summary.favorites,
                                                }),
                                              ],
                                            }),
                                          ],
                                        }),
                                        (0, s.jsxs)('p', {
                                          className: 'mt-3 text-caption text-slate-400',
                                          children: [
                                            A.meta.viewsSince
                                              ? `访问统计自 ${new Date(A.meta.viewsSince).toLocaleString('zh-CN')} 起累计；`
                                              : '该应用尚未产生广场访问；',
                                            '仅统计生成应用广场公开页，不含编辑态预览。',
                                          ],
                                        }),
                                      ],
                                    })
                                  : (0, s.jsx)('p', {
                                      className:
                                        'font-[weight:inherit] py-6 text-body text-slate-500',
                                      children:
                                        'load-analytics' === g
                                          ? '正在读取分析数据…'
                                          : '暂无分析数据',
                                    }),
                              ],
                            }),
                            A &&
                              (0, s.jsxs)(s.Fragment, {
                                children: [
                                  (0, s.jsxs)(tK, {
                                    children: [
                                      (0, s.jsxs)('div', {
                                        className: 'mb-4 flex items-center justify-between',
                                        children: [
                                          (0, s.jsx)('h2', {
                                            className: 'section-title-sm text-slate-900',
                                            children: '近 14 天提交',
                                          }),
                                          (0, s.jsxs)('span', {
                                            className:
                                              'font-[weight:inherit] text-label text-slate-400',
                                            children: ['共 ', A.summary.recordsTotal, ' 条记录'],
                                          }),
                                        ],
                                      }),
                                      (0, s.jsx)('div', {
                                        className: 'flex h-32 items-end gap-1.5',
                                        children: A.trend.map((e) => {
                                          let t = Math.max(1, ...A.trend.map((e) => e.count))
                                          return (0, s.jsxs)(
                                            'div',
                                            {
                                              className:
                                                'flex min-w-0 flex-1 flex-col items-center gap-1',
                                              title: `${e.date}：${e.count} 条`,
                                              children: [
                                                (0, s.jsx)('div', {
                                                  className: (0, G.cn)(
                                                    'w-full rounded-t-md',
                                                    e.count > 0
                                                      ? 'bg-[var(--gen-primary,#0f766e)]'
                                                      : 'bg-slate-100',
                                                  ),
                                                  style: {
                                                    height: `${Math.max(4, (e.count / t) * 100)}%`,
                                                  },
                                                }),
                                                (0, s.jsx)('span', {
                                                  className: 'text-badge text-slate-400',
                                                  children: e.date.slice(5),
                                                }),
                                              ],
                                            },
                                            e.date,
                                          )
                                        }),
                                      }),
                                    ],
                                  }),
                                  (0, s.jsxs)('div', {
                                    className: 'grid gap-4 sm:grid-cols-2',
                                    children: [
                                      (0, s.jsxs)(tK, {
                                        children: [
                                          (0, s.jsx)('h2', {
                                            className: 'section-title-sm text-slate-900',
                                            children: '记录状态',
                                          }),
                                          (0, s.jsx)('div', {
                                            className: 'mt-4 grid grid-cols-2 gap-3',
                                            children: [
                                              ['待审核', A.summary.pending],
                                              ['已通过', A.summary.approved],
                                              ['已驳回', A.summary.rejected],
                                              ['已取消', A.summary.cancelled],
                                            ].map(([e, t]) =>
                                              (0, s.jsxs)(
                                                'div',
                                                {
                                                  className:
                                                    'rounded-xl border border-slate-200 p-3',
                                                  children: [
                                                    (0, s.jsx)('div', {
                                                      className:
                                                        'font-[weight:inherit] text-label text-slate-500',
                                                      children: e,
                                                    }),
                                                    (0, s.jsx)('div', {
                                                      className:
                                                        'mt-1 text-heading font-semibold text-slate-900',
                                                      children: t,
                                                    }),
                                                  ],
                                                },
                                                String(e),
                                              ),
                                            ),
                                          }),
                                        ],
                                      }),
                                      (0, s.jsxs)(tK, {
                                        children: [
                                          (0, s.jsx)('h2', {
                                            className: 'section-title-sm text-slate-900',
                                            children: '集合分布',
                                          }),
                                          (0, s.jsxs)('div', {
                                            className: 'mt-3 space-y-2',
                                            children: [
                                              A.collections.map((e) =>
                                                (0, s.jsxs)(
                                                  'div',
                                                  {
                                                    className:
                                                      'rounded-xl border border-slate-200 p-3',
                                                    children: [
                                                      (0, s.jsxs)('div', {
                                                        className:
                                                          'font-[weight:inherit] flex items-center justify-between gap-2 text-body',
                                                        children: [
                                                          (0, s.jsx)('span', {
                                                            className:
                                                              'truncate font-medium text-slate-800',
                                                            children: e.name,
                                                          }),
                                                          (0, s.jsxs)('span', {
                                                            className:
                                                              'font-[weight:inherit] shrink-0 text-label text-slate-500',
                                                            children: [e.total, ' 条'],
                                                          }),
                                                        ],
                                                      }),
                                                      (0, s.jsxs)('div', {
                                                        className:
                                                          'mt-1 text-caption text-slate-400',
                                                        children: [
                                                          '待审 ',
                                                          e.pending,
                                                          ' \xb7 通过 ',
                                                          e.approved,
                                                          ' \xb7 驳回',
                                                          ' ',
                                                          e.rejected,
                                                        ],
                                                      }),
                                                    ],
                                                  },
                                                  e.key,
                                                ),
                                              ),
                                              0 === A.collections.length &&
                                                (0, s.jsx)('p', {
                                                  className:
                                                    'font-[weight:inherit] text-body text-slate-500',
                                                  children: '还没有数据集合',
                                                }),
                                            ],
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                          ],
                        }),
                      'permissions' === a &&
                        (0, s.jsxs)(tK, {
                          className: 'space-y-4',
                          children: [
                            (0, s.jsxs)('div', {
                              children: [
                                (0, s.jsx)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: '协作权限',
                                }),
                                (0, s.jsx)('p', {
                                  className: 'font-[weight:inherit] mt-1 text-label text-slate-500',
                                  children:
                                    '创建者可以改页面；数据协作者只能管理数据，不能改页面。',
                                }),
                              ],
                            }),
                            (0, s.jsxs)('div', {
                              className: 'flex flex-wrap gap-2',
                              children: [
                                (0, s.jsx)('input', {
                                  value: D,
                                  onChange: (e) => B(e.target.value),
                                  placeholder: '输入用户 ID',
                                  className:
                                    'font-[weight:inherit] min-w-0 flex-1 rounded-md border border-slate-200 px-3 py-2.5 text-body',
                                }),
                                (0, s.jsxs)('button', {
                                  type: 'button',
                                  onClick: () =>
                                    void eo('permission-add', async () => {
                                      if (!D.trim()) throw Error('请输入用户 ID')
                                      let t = await (0, et.K0)(e.id, {
                                        userId: D.trim(),
                                        role: 'data_manager',
                                      })
                                      ;(I((e) => [...e.filter((e) => e.userId !== t.userId), t]),
                                        B(''))
                                    }),
                                  className:
                                    'inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-body font-medium text-white',
                                  children: [
                                    (0, s.jsx)(U.A, { className: 'h-4 w-4' }),
                                    '添加数据协作者',
                                  ],
                                }),
                              ],
                            }),
                            (0, s.jsxs)('div', {
                              className: 'space-y-2',
                              children: [
                                K.map((t) =>
                                  (0, s.jsxs)(
                                    'div',
                                    {
                                      className:
                                        'font-[weight:inherit] flex items-center justify-between gap-3 py-3 text-body',
                                      children: [
                                        (0, s.jsxs)('div', {
                                          children: [
                                            (0, s.jsx)('span', {
                                              className:
                                                'font-[weight:inherit] font-mono text-label text-slate-700',
                                              children: t.userId,
                                            }),
                                            (0, s.jsx)('span', {
                                              className:
                                                'ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-caption text-slate-500',
                                              children:
                                                'data_manager' === t.role ? '数据协作者' : t.role,
                                            }),
                                          ],
                                        }),
                                        'owner' !== t.role &&
                                          (0, s.jsx)('button', {
                                            type: 'button',
                                            onClick: () =>
                                              void eo(`permission-del-${t.userId}`, async () => {
                                                ;(await (0, et.kM)(e.id, t.userId),
                                                  I((e) => e.filter((e) => e.userId !== t.userId)))
                                              }),
                                            className: 'text-slate-400 hover:text-rose-600',
                                            children: (0, s.jsx)(tj.A, { className: 'h-4 w-4' }),
                                          }),
                                      ],
                                    },
                                    t.id,
                                  ),
                                ),
                                0 === K.length &&
                                  (0, s.jsx)('p', {
                                    className:
                                      'font-[weight:inherit] py-3 text-body text-slate-500',
                                    children: '暂无协作者',
                                  }),
                              ],
                            }),
                          ],
                        }),
                      'notify' === a &&
                        (0, s.jsxs)('div', {
                          className: 'space-y-4',
                          children: [
                            (0, s.jsxs)(tK, {
                              children: [
                                (0, s.jsx)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: '通知规则',
                                }),
                                (0, s.jsx)('p', {
                                  className: 'font-[weight:inherit] mt-1 text-label text-slate-500',
                                  children:
                                    '新提交、审核通过、审核驳回、状态变更会通知对应角色。重要事件即时，普通事件汇总。',
                                }),
                                (0, s.jsx)('div', {
                                  className: 'mt-4 space-y-3',
                                  children: ['visitor', 'data_manager', 'owner'].map((t) =>
                                    (0, s.jsxs)(
                                      'div',
                                      {
                                        className: 'rounded-xl border border-slate-200 p-3',
                                        children: [
                                          (0, s.jsx)('div', {
                                            className: 'mb-2 text-label font-medium text-slate-500',
                                            children:
                                              'visitor' === t
                                                ? '访客'
                                                : 'data_manager' === t
                                                  ? '数据协作者'
                                                  : '创建者',
                                          }),
                                          (0, s.jsx)('div', {
                                            className: 'flex flex-wrap gap-2',
                                            children: ['site', 'email', 'sms', 'im'].map((a) => {
                                              let l = P.find((e) => e.role === t && e.channel === a)
                                              return (0, s.jsx)(
                                                'button',
                                                {
                                                  type: 'button',
                                                  onClick: () =>
                                                    void eo(
                                                      `notify-${t}-${a}`,
                                                      async () => {
                                                        let s = tN(t, a),
                                                          r = L[s] ?? tw,
                                                          n = await (0, et.wB)(e.id, {
                                                            role: t,
                                                            channel: a,
                                                            enabled: !l?.enabled,
                                                            config:
                                                              'site' === a ? void 0 : t$(a, r),
                                                          })
                                                        ;(R((e) => [
                                                          ...e.filter(
                                                            (e) => e.role !== t || e.channel !== a,
                                                          ),
                                                          n,
                                                        ]),
                                                          l?.enabled ||
                                                            'site' === a ||
                                                            E((e) => ({ ...e, [s]: tk(n.config) })))
                                                      },
                                                      { refresh: !1 },
                                                    ),
                                                  className: (0, G.cn)(
                                                    'rounded-full border px-3 py-1.5 text-label font-medium',
                                                    l?.enabled
                                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                      : 'border-slate-200 bg-white text-slate-500',
                                                  ),
                                                  children:
                                                    'site' === a
                                                      ? '站内'
                                                      : 'email' === a
                                                        ? '邮件'
                                                        : 'sms' === a
                                                          ? '短信'
                                                          : 'IM',
                                                },
                                                a,
                                              )
                                            }),
                                          }),
                                          (0, s.jsx)('div', {
                                            className: 'mt-3 space-y-3',
                                            children: P.filter(
                                              (e) =>
                                                e.role === t && 'site' !== e.channel && e.enabled,
                                            ).map((t) => {
                                              let a = tN(t.role, t.channel),
                                                l = L[a] ?? tk(t.config),
                                                r = (e) => E((t) => ({ ...t, [a]: { ...l, ...e } }))
                                              return (0, s.jsxs)(
                                                'div',
                                                {
                                                  className:
                                                    'rounded-lg border border-slate-200 bg-slate-50 p-3',
                                                  children: [
                                                    (0, s.jsxs)('div', {
                                                      className:
                                                        'flex items-center justify-between gap-2',
                                                      children: [
                                                        (0, s.jsx)('span', {
                                                          className:
                                                            'text-label font-medium text-slate-700',
                                                          children:
                                                            'email' === t.channel
                                                              ? '邮件投递目标'
                                                              : 'sms' === t.channel
                                                                ? '短信投递目标'
                                                                : 'IM 机器人',
                                                        }),
                                                        (0, s.jsxs)('button', {
                                                          type: 'button',
                                                          disabled:
                                                            g === `save-notify-${a}` ||
                                                            ('im' === t.channel && !l.url.trim()),
                                                          onClick: () =>
                                                            void eo(
                                                              `save-notify-${a}`,
                                                              async () => {
                                                                if (
                                                                  'im' === t.channel &&
                                                                  !/^https?:\/\//.test(l.url.trim())
                                                                )
                                                                  throw Error(
                                                                    'Webhook 地址必须以 http:// 或 https:// 开头',
                                                                  )
                                                                let a = await (0, et.wB)(e.id, {
                                                                  role: t.role,
                                                                  channel: t.channel,
                                                                  enabled: !0,
                                                                  config: t$(t.channel, l),
                                                                })
                                                                ;(R((e) => [
                                                                  ...e.filter(
                                                                    (e) =>
                                                                      e.role !== t.role ||
                                                                      e.channel !== t.channel,
                                                                  ),
                                                                  a,
                                                                ]),
                                                                  w('通知投递目标已保存'))
                                                              },
                                                              { refresh: !1 },
                                                            ),
                                                          className:
                                                            'font-[weight:inherit] inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-label text-slate-700 disabled:opacity-40',
                                                          children: [
                                                            g === `save-notify-${a}`
                                                              ? (0, s.jsx)(M.A, {
                                                                  className: 'h-3 w-3 animate-spin',
                                                                })
                                                              : (0, s.jsx)(H.A, {
                                                                  className: 'h-3 w-3',
                                                                }),
                                                            '保存',
                                                          ],
                                                        }),
                                                      ],
                                                    }),
                                                    'email' === t.channel || 'sms' === t.channel
                                                      ? (0, s.jsxs)(s.Fragment, {
                                                          children: [
                                                            (0, s.jsx)('input', {
                                                              value: l.to,
                                                              onChange: (e) =>
                                                                r({ to: e.target.value }),
                                                              placeholder:
                                                                'email' === t.channel
                                                                  ? '接收邮箱，多个用逗号分隔；留空使用成员资料邮箱'
                                                                  : '接收手机号，多个用逗号分隔；留空使用成员资料手机号',
                                                              className:
                                                                'font-[weight:inherit] mt-2 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-label',
                                                            }),
                                                            (0, s.jsxs)('p', {
                                                              className:
                                                                'mt-1 text-caption text-slate-500',
                                                              children: [
                                                                '留空时按“',
                                                                'owner' === t.role
                                                                  ? '创建者'
                                                                  : 'data_manager' === t.role
                                                                    ? '数据协作者'
                                                                    : '访客',
                                                                '”的成员资料发送；填写后固定发给该目标。',
                                                              ],
                                                            }),
                                                          ],
                                                        })
                                                      : (0, s.jsxs)('div', {
                                                          className:
                                                            'mt-2 grid gap-2 sm:grid-cols-[110px_1fr]',
                                                          children: [
                                                            (0, s.jsxs)(eJ.m, {
                                                              value: l.provider,
                                                              onChange: (e) =>
                                                                r({ provider: e.target.value }),
                                                              className:
                                                                'font-[weight:inherit] rounded-md border border-slate-200 bg-white px-2 py-1.5 text-label',
                                                              children: [
                                                                (0, s.jsx)('option', {
                                                                  value: 'dingtalk',
                                                                  children: '钉钉',
                                                                }),
                                                                (0, s.jsx)('option', {
                                                                  value: 'feishu',
                                                                  children: '飞书',
                                                                }),
                                                                (0, s.jsx)('option', {
                                                                  value: 'wechat',
                                                                  children: '企业微信',
                                                                }),
                                                              ],
                                                            }),
                                                            (0, s.jsx)('input', {
                                                              value: l.url,
                                                              onChange: (e) =>
                                                                r({ url: e.target.value }),
                                                              placeholder:
                                                                '机器人 Webhook 地址（https://...）',
                                                              className:
                                                                'font-[weight:inherit] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-label',
                                                            }),
                                                            (0, s.jsx)('input', {
                                                              value: l.secret,
                                                              onChange: (e) =>
                                                                r({ secret: e.target.value }),
                                                              placeholder: '签名密钥（可选）',
                                                              className:
                                                                'font-[weight:inherit] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-label sm:col-span-2',
                                                            }),
                                                          ],
                                                        }),
                                                  ],
                                                },
                                                a,
                                              )
                                            }),
                                          }),
                                        ],
                                      },
                                      t,
                                    ),
                                  ),
                                }),
                              ],
                            }),
                            (0, s.jsxs)(tK, {
                              children: [
                                (0, s.jsx)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: '最近通知',
                                }),
                                (0, s.jsxs)('div', {
                                  className: 'mt-3 space-y-2',
                                  children: [
                                    Y.slice(0, 8).map((e) =>
                                      (0, s.jsxs)(
                                        'div',
                                        {
                                          className: 'py-3',
                                          children: [
                                            (0, s.jsxs)('div', {
                                              className:
                                                'font-[weight:inherit] flex items-center justify-between gap-2 text-body',
                                              children: [
                                                (0, s.jsx)('span', {
                                                  className: 'font-medium text-slate-800',
                                                  children: e.title,
                                                }),
                                                (0, s.jsx)('span', {
                                                  className:
                                                    'font-[weight:inherit] text-label text-slate-400',
                                                  children: new Date(e.createdAt).toLocaleString(
                                                    'zh-CN',
                                                  ),
                                                }),
                                              ],
                                            }),
                                            (0, s.jsx)('p', {
                                              className:
                                                'font-[weight:inherit] mt-1 text-label text-slate-500',
                                              children: e.body,
                                            }),
                                          ],
                                        },
                                        e.id,
                                      ),
                                    ),
                                    0 === Y.length &&
                                      (0, s.jsx)('p', {
                                        className:
                                          'font-[weight:inherit] py-3 text-body text-slate-500',
                                        children: '暂无通知',
                                      }),
                                  ],
                                }),
                              ],
                            }),
                          ],
                        }),
                      'versions' === a &&
                        (0, s.jsxs)(tK, {
                          children: [
                            (0, s.jsxs)('div', {
                              className: 'mb-4 flex items-center justify-between',
                              children: [
                                (0, s.jsx)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: '版本历史',
                                }),
                                (0, s.jsxs)('button', {
                                  type: 'button',
                                  onClick: () => void ei('versions'),
                                  className:
                                    'font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-500 hover:text-slate-800',
                                  children: [
                                    (0, s.jsx)(q.A, {
                                      className: (0, G.cn)(
                                        'h-3.5 w-3.5',
                                        'load-versions' === g && 'animate-spin',
                                      ),
                                    }),
                                    '刷新',
                                  ],
                                }),
                              ],
                            }),
                            (0, s.jsxs)('div', {
                              className: 'space-y-2',
                              children: [
                                $.map((t) =>
                                  (0, s.jsxs)(
                                    'div',
                                    {
                                      className:
                                        'font-[weight:inherit] flex items-center justify-between gap-3 py-3 text-body',
                                      children: [
                                        (0, s.jsxs)('div', {
                                          children: [
                                            (0, s.jsxs)('span', {
                                              className: 'font-medium text-slate-800',
                                              children: ['v', t.version],
                                            }),
                                            t.version === e.publishedVersion &&
                                              (0, s.jsx)('span', {
                                                className:
                                                  'ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-caption text-emerald-700',
                                                children: '当前线上',
                                              }),
                                            (0, s.jsx)('div', {
                                              className:
                                                'font-[weight:inherit] mt-1 text-label text-slate-400',
                                              children: new Date(t.createdAt).toLocaleString(
                                                'zh-CN',
                                              ),
                                            }),
                                          ],
                                        }),
                                        (0, s.jsx)('button', {
                                          type: 'button',
                                          onClick: () =>
                                            void eo(`rollback-${t.version}`, async () => {
                                              ;(await (0, et.OE)(e.id, t.version),
                                                w(`已回滚到 v${t.version}`))
                                            }),
                                          className:
                                            'font-[weight:inherit] rounded-md border border-slate-200 px-3 py-1.5 text-label text-slate-600 hover:bg-slate-50',
                                          children: '回滚到此版',
                                        }),
                                      ],
                                    },
                                    t.id,
                                  ),
                                ),
                                0 === $.length &&
                                  (0, s.jsx)('p', {
                                    className:
                                      'font-[weight:inherit] py-3 text-body text-slate-500',
                                    children: '还没有版本记录',
                                  }),
                              ],
                            }),
                          ],
                        }),
                      'code' === a &&
                        (0, s.jsxs)('div', {
                          className: 'space-y-4',
                          children: [
                            (0, s.jsxs)(tK, {
                              className: 'space-y-4',
                              children: [
                                (0, s.jsxs)('div', {
                                  children: [
                                    (0, s.jsx)('h2', {
                                      className: 'section-title-sm text-slate-900',
                                      children: '自定义代码区块',
                                    }),
                                    (0, s.jsx)('p', {
                                      className:
                                        'font-[weight:inherit] mt-1 text-label text-slate-500',
                                      children:
                                        '区块在独立沙箱运行，不能直连外网、不能读宿主存储。数据读写与外网请求都要先在权限清单里声明。',
                                    }),
                                  ],
                                }),
                                (0, s.jsxs)('div', {
                                  className: 'grid gap-3 sm:grid-cols-3',
                                  children: [
                                    (0, s.jsx)(tI, {
                                      label: '区块 ID',
                                      children: (0, s.jsx)('input', {
                                        value: J,
                                        onChange: (e) => Q(e.target.value),
                                        className:
                                          'font-[weight:inherit] w-full rounded-md border border-slate-200 px-3 py-2.5 text-body',
                                      }),
                                    }),
                                    (0, s.jsx)(tI, {
                                      label: '类型',
                                      children: (0, s.jsxs)(eJ.m, {
                                        value: Z,
                                        onChange: (e) => X(e.target.value),
                                        className:
                                          'font-[weight:inherit] w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-body',
                                        children: [
                                          (0, s.jsx)('option', { value: 'html', children: 'HTML' }),
                                          (0, s.jsx)('option', {
                                            value: 'react',
                                            children: 'React（发布前服务端编译）',
                                          }),
                                        ],
                                      }),
                                    }),
                                    (0, s.jsx)(tI, {
                                      label: '插入页面',
                                      children: (0, s.jsx)(eJ.m, {
                                        value: ee,
                                        onChange: (e) => ea(e.target.value),
                                        className:
                                          'font-[weight:inherit] w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-body',
                                        children: e.spec.pages.map((e) =>
                                          (0, s.jsxs)(
                                            'option',
                                            {
                                              value: e.path,
                                              children: [e.title, '（/', e.path, '）'],
                                            },
                                            e.id,
                                          ),
                                        ),
                                      }),
                                    }),
                                  ],
                                }),
                                (0, s.jsx)(tI, {
                                  label: '源码',
                                  children: (0, s.jsx)(eW.T, {
                                    value: es,
                                    onChange: (e) => el(e.target.value),
                                    spellCheck: !1,
                                    className:
                                      'font-[weight:inherit] min-h-64 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-label leading-6 outline-none focus:border-[var(--gen-primary,#0f766e)]',
                                  }),
                                }),
                                (0, s.jsx)(tI, {
                                  label: '权限清单（JSON）',
                                  children: (0, s.jsx)(eW.T, {
                                    value: er,
                                    onChange: (e) => en(e.target.value),
                                    spellCheck: !1,
                                    className:
                                      'font-[weight:inherit] min-h-36 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-label leading-6 outline-none focus:border-[var(--gen-primary,#0f766e)]',
                                  }),
                                }),
                                (0, s.jsxs)('div', {
                                  className: 'flex flex-wrap items-center gap-2',
                                  children: [
                                    (0, s.jsxs)('button', {
                                      type: 'button',
                                      onClick: () =>
                                        void eo('code-save', async () => {
                                          let t
                                          if (!J.trim()) throw Error('请填写区块 ID')
                                          if (!es.trim()) throw Error('请填写源码')
                                          try {
                                            t = JSON.parse(er)
                                          } catch {
                                            throw Error('权限清单不是合法 JSON')
                                          }
                                          let a = await (0, et.i5)(e.id, {
                                            blockId: J.trim(),
                                            kind: Z,
                                            source: es,
                                            manifest: t,
                                            pagePath: ee,
                                          })
                                          if (
                                            (W(await (0, et.QW)(e.id)), 'passed' !== a.checkStatus)
                                          )
                                            throw Error(
                                              '静态检查未通过：' +
                                                JSON.stringify(
                                                  a.checkResult.issues ?? a.checkResult,
                                                ),
                                            )
                                        }),
                                      disabled: 'code-save' === g,
                                      className:
                                        'inline-flex items-center gap-2 rounded-xl bg-[var(--gen-primary,#0f766e)] px-4 py-2 text-body font-medium text-white disabled:opacity-50',
                                      children: [
                                        'code-save' === g
                                          ? (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' })
                                          : (0, s.jsx)(tf.A, { className: 'h-4 w-4' }),
                                        '保存并检查',
                                      ],
                                    }),
                                    (0, s.jsx)('span', {
                                      className: 'font-[weight:inherit] text-label text-slate-400',
                                      children:
                                        '保存后自动插入页面；React 区块还要点“编译”才能预览',
                                    }),
                                  ],
                                }),
                              ],
                            }),
                            (0, s.jsxs)(tK, {
                              children: [
                                (0, s.jsxs)('div', {
                                  className: 'mb-3 flex items-center justify-between',
                                  children: [
                                    (0, s.jsxs)('h2', {
                                      className: 'section-title-sm text-slate-900',
                                      children: ['已保存区块（', V.length, '）'],
                                    }),
                                    (0, s.jsxs)('button', {
                                      type: 'button',
                                      onClick: () => void ei('code'),
                                      className:
                                        'font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-500 hover:text-slate-800',
                                      children: [
                                        (0, s.jsx)(q.A, {
                                          className: (0, G.cn)(
                                            'h-3.5 w-3.5',
                                            'load-code' === g && 'animate-spin',
                                          ),
                                        }),
                                        '刷新',
                                      ],
                                    }),
                                  ],
                                }),
                                (0, s.jsxs)('div', {
                                  className: 'space-y-2',
                                  children: [
                                    V.map((t) =>
                                      (0, s.jsxs)(
                                        'div',
                                        {
                                          className:
                                            'flex flex-wrap items-center justify-between gap-2 py-3',
                                          children: [
                                            (0, s.jsx)('div', {
                                              className: 'min-w-0',
                                              children: (0, s.jsxs)('div', {
                                                className:
                                                  'font-[weight:inherit] flex flex-wrap items-center gap-2 text-body',
                                                children: [
                                                  (0, s.jsx)('span', {
                                                    className:
                                                      'font-[weight:inherit] font-mono text-label text-slate-700',
                                                    children: t.blockId,
                                                  }),
                                                  (0, s.jsx)('span', {
                                                    className:
                                                      'rounded-full bg-slate-100 px-2 py-0.5 text-caption text-slate-500',
                                                    children: 'html' === t.kind ? 'HTML' : 'React',
                                                  }),
                                                  (0, s.jsx)('span', {
                                                    className: (0, G.cn)(
                                                      'rounded-full px-2 py-0.5 text-caption',
                                                      'passed' === t.checkStatus
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-rose-50 text-rose-700',
                                                    ),
                                                    children:
                                                      'passed' === t.checkStatus
                                                        ? '检查通过'
                                                        : '检查未通过',
                                                  }),
                                                  !t.signature &&
                                                    (0, s.jsx)('span', {
                                                      className: 'text-caption text-rose-600',
                                                      children: '未签名',
                                                    }),
                                                ],
                                              }),
                                            }),
                                            (0, s.jsxs)('div', {
                                              className: 'flex gap-2',
                                              children: [
                                                (0, s.jsx)('button', {
                                                  type: 'button',
                                                  onClick: () => {
                                                    ;(Q(t.blockId),
                                                      X(t.kind),
                                                      el(t.source),
                                                      en(JSON.stringify(t.manifest ?? {}, null, 2)))
                                                  },
                                                  className:
                                                    'font-[weight:inherit] rounded-md border border-slate-200 px-3 py-1.5 text-label text-slate-600 hover:bg-slate-50',
                                                  children: '载入',
                                                }),
                                                'react' === t.kind &&
                                                  (0, s.jsxs)('button', {
                                                    type: 'button',
                                                    onClick: () => {
                                                      let a
                                                      ;((a = t.blockId),
                                                        eo(`code-compile-${a}`, async () => {
                                                          ;(await (0, et.M9)(e.id, a),
                                                            W(await (0, et.QW)(e.id)))
                                                        }))
                                                    },
                                                    disabled: g === `code-compile-${t.blockId}`,
                                                    className:
                                                      'font-[weight:inherit] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-label text-slate-600 hover:bg-slate-50 disabled:opacity-50',
                                                    children: [
                                                      g === `code-compile-${t.blockId}` &&
                                                        (0, s.jsx)(M.A, {
                                                          className: 'h-3 w-3 animate-spin',
                                                        }),
                                                      '编译',
                                                    ],
                                                  }),
                                              ],
                                            }),
                                          ],
                                        },
                                        t.id,
                                      ),
                                    ),
                                    0 === V.length &&
                                      (0, s.jsx)('p', {
                                        className:
                                          'font-[weight:inherit] py-3 text-body text-slate-500',
                                        children: '还没有自定义代码区块',
                                      }),
                                  ],
                                }),
                              ],
                            }),
                          ],
                        }),
                      'network' === a &&
                        (0, s.jsxs)(tK, {
                          children: [
                            (0, s.jsxs)('div', {
                              className: 'mb-4',
                              children: [
                                (0, s.jsx)('h2', {
                                  className: 'section-title-sm text-slate-900',
                                  children: '外网请求',
                                }),
                                (0, s.jsx)('p', {
                                  className: 'font-[weight:inherit] mt-1 text-label text-slate-500',
                                  children:
                                    '自定义代码不允许直连外网。每次请求都要管理方确认，超时自动拒绝。',
                                }),
                              ],
                            }),
                            (0, s.jsxs)('div', {
                              className: 'space-y-2',
                              children: [
                                z.map((t) =>
                                  (0, s.jsxs)(
                                    'div',
                                    {
                                      className: 'rounded-xl border border-slate-200 p-3',
                                      children: [
                                        (0, s.jsxs)('div', {
                                          className:
                                            'font-[weight:inherit] flex flex-wrap items-center gap-2 text-body',
                                          children: [
                                            (0, s.jsx)('span', {
                                              className: (0, G.cn)(
                                                'rounded-full border px-2 py-0.5 text-caption',
                                                'pending' === t.status
                                                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                                                  : 'approved' === t.status
                                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                    : 'border-slate-200 bg-slate-50 text-slate-500',
                                              ),
                                              children:
                                                'pending' === t.status
                                                  ? '待确认'
                                                  : 'approved' === t.status
                                                    ? '已通过'
                                                    : 'expired' === t.status
                                                      ? '已超时'
                                                      : '已拒绝',
                                            }),
                                            (0, s.jsxs)('span', {
                                              className:
                                                'font-[weight:inherit] font-mono text-label text-slate-700',
                                              children: [t.method, ' ', t.url],
                                            }),
                                          ],
                                        }),
                                        'pending' === t.status &&
                                          (0, s.jsxs)('div', {
                                            className: 'mt-2 flex gap-2',
                                            children: [
                                              (0, s.jsx)('button', {
                                                type: 'button',
                                                onClick: () =>
                                                  void eo(`net-approve-${t.id}`, async () => {
                                                    let a = await (0, et.Ol)(e.id, t.id, 'approve')
                                                    _((e) => e.map((e) => (e.id === a.id ? a : e)))
                                                  }),
                                                className:
                                                  'font-[weight:inherit] rounded-md bg-emerald-50 px-3 py-1.5 text-label text-emerald-700',
                                                children: '通过',
                                              }),
                                              (0, s.jsx)('button', {
                                                type: 'button',
                                                onClick: () =>
                                                  void eo(`net-reject-${t.id}`, async () => {
                                                    let a = await (0, et.Ol)(e.id, t.id, 'reject')
                                                    _((e) => e.map((e) => (e.id === a.id ? a : e)))
                                                  }),
                                                className:
                                                  'font-[weight:inherit] rounded-md bg-rose-50 px-3 py-1.5 text-label text-rose-700',
                                                children: '拒绝',
                                              }),
                                            ],
                                          }),
                                      ],
                                    },
                                    t.id,
                                  ),
                                ),
                                0 === z.length &&
                                  (0, s.jsx)('p', {
                                    className: 'font-[weight:inherit] text-body text-slate-500',
                                    children: '还没有外网请求',
                                  }),
                              ],
                            }),
                          ],
                        }),
                    ],
                  }),
                ],
              }),
            ],
          })
        }
        var tR = a(812812),
          tL = a(531781),
          tE = a(163857),
          tM = a(627898),
          tq = a(190616)
        function tY({ app: e, collectionKey: t, onBack: a }) {
          let r = e.spec.collections.find((e) => e.key === t),
            [n, i] = l.useState([]),
            [o, d] = l.useState(!0),
            [c, m] = l.useState(null),
            [p, h] = l.useState(''),
            [x, u] = l.useState(''),
            [b, g] = l.useState(null),
            [y, v] = l.useState(null),
            [j, w] = l.useState(!1),
            { prompt: N, PromptDialogRenderer: k } = (0, ee.k)(),
            $ = l.useCallback(async () => {
              if (r) {
                ;(d(!0), m(null))
                try {
                  let t = await (0, et.VI)(e.id, {
                    collection: r.key,
                    status: p || void 0,
                    q: x || void 0,
                    pageSize: 200,
                  })
                  i(t.items)
                } catch (e) {
                  m(e instanceof Error ? e.message : '加载失败')
                } finally {
                  d(!1)
                }
              }
            }, [e.id, r, x, p])
          if (
            (l.useEffect(() => {
              $()
            }, [$]),
            !r)
          )
            return (0, s.jsxs)('div', {
              className: 'font-[weight:inherit] p-8 text-body text-slate-500',
              children: [
                '数据集合不存在。',
                (0, s.jsxs)('button', {
                  type: 'button',
                  onClick: a,
                  className: 'ml-2 text-[var(--gen-primary,#0f766e)] underline',
                  children: [
                    (0, s.jsx)(tR.A, {
                      'aria-hidden': 'true',
                      className: 'inline size-4 align-[-3px]',
                    }),
                    (0, s.jsx)('span', { children: '返回' }),
                  ],
                }),
              ],
            })
          let C = async (t, a) => {
              let s
              if ('rejected' === a) {
                let e = await N({
                  title: '驳回记录',
                  description: '请输入驳回原因，访客可见。',
                  placeholder: '例如：信息不完整，请补充联系方式',
                  confirmText: '确认驳回',
                })
                if (null === e || !(s = e).trim()) return
              }
              ;(g(t.id), m(null))
              try {
                let l = await (0, et.Ab)(e.id, t.id, { status: a, reason: s })
                ;(i((e) => e.map((e) => (e.id === l.id ? l : e))),
                  v('approved' === a ? '已通过' : '已驳回'))
              } catch (e) {
                m(e instanceof Error ? e.message : '审核失败')
              } finally {
                g(null)
              }
            },
            A = async (t) => {
              ;(w(!0), m(null), v(null))
              try {
                let a = await t.text(),
                  { headers: s, rows: l } = (function (e) {
                    let t = e
                      .replace(/\r\n/g, '\n')
                      .split('\n')
                      .filter((e) => e.trim())
                    if (0 === t.length) return { headers: [], rows: [] }
                    let a = (e) => {
                        let t = [],
                          a = '',
                          s = !1
                        for (let l = 0; l < e.length; l += 1) {
                          let r = e[l]
                          '"' === r
                            ? s && '"' === e[l + 1]
                              ? ((a += '"'), (l += 1))
                              : (s = !s)
                            : ',' !== r || s
                              ? (a += r)
                              : (t.push(a), (a = ''))
                        }
                        return (t.push(a), t.map((e) => e.trim()))
                      },
                      s = a(t[0] ?? ''),
                      l = t.slice(1).map((e) => {
                        let t = a(e)
                        return Object.fromEntries(s.map((e, a) => [e, t[a] ?? '']))
                      })
                    return { headers: s, rows: l }
                  })(a)
                if (!s.length) throw Error('CSV 没有表头')
                let n = new Set(r.fields.map((e) => e.key)),
                  i = l.map((e) => {
                    let t = {}
                    for (let [a, s] of Object.entries(e)) n.has(a) && (t[a] = s)
                    return t
                  })
                if (0 === i.length) throw Error('CSV 没有数据行')
                let o = await (0, et.aR)(e.id, {
                  collection: r.key,
                  rows: i,
                  idempotencyKey: `${Date.now()}-${t.name}`,
                })
                ;(v(`导入完成：成功 ${o.imported} 条，跳过 ${o.skipped} 条`), await $())
              } catch (e) {
                m(e instanceof Error ? e.message : '导入失败')
              } finally {
                w(!1)
              }
            },
            S = r.fields.slice(0, 8)
          return (0, s.jsxs)('div', {
            className: 'mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6 lg:p-8',
            children: [
              (0, s.jsx)(k, {}),
              (0, s.jsxs)('header', {
                className: 'flex flex-wrap items-start justify-between gap-3',
                children: [
                  (0, s.jsxs)('div', {
                    children: [
                      (0, s.jsxs)('button', {
                        type: 'button',
                        onClick: a,
                        className:
                          'inline-flex items-center gap-1 text-label font-medium text-slate-500 hover:text-slate-900',
                        children: [(0, s.jsx)(_.A, { className: 'h-3.5 w-3.5' }), '返回应用'],
                      }),
                      (0, s.jsxs)('div', {
                        className:
                          'mt-2 flex items-center gap-2 text-label font-medium text-[var(--gen-primary,#0f766e)]',
                        children: [(0, s.jsx)(V.A, { className: 'h-4 w-4' }), '数据管理'],
                      }),
                      (0, s.jsx)('h1', {
                        className: 'mt-1 page-title text-slate-900',
                        children: r.name,
                      }),
                      (0, s.jsxs)('p', {
                        className: 'font-[weight:inherit] mt-1 text-body text-slate-500',
                        children: [
                          n.length,
                          ' 条记录 \xb7 访客提交后进入审核流，通过后锁定，只能驳回重提。',
                        ],
                      }),
                    ],
                  }),
                  (0, s.jsxs)('div', {
                    className: 'flex flex-wrap gap-2',
                    children: [
                      (0, s.jsxs)('label', {
                        className:
                          'inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50',
                        children: [
                          j
                            ? (0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' })
                            : (0, s.jsx)(tL.A, { className: 'h-4 w-4' }),
                          '导入 CSV',
                          (0, s.jsx)('input', {
                            type: 'file',
                            accept: '.csv,text/csv',
                            className: 'hidden',
                            disabled: j,
                            onChange: (e) => {
                              let t = e.target.files?.[0]
                              ;(t && A(t), (e.target.value = ''))
                            },
                          }),
                        ],
                      }),
                      (0, s.jsxs)(tq.$, {
                        variant: 'bare',
                        type: 'button',
                        onClick: () => void $(),
                        className:
                          'h-auto inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50',
                        children: [
                          (0, s.jsx)(q.A, { className: (0, G.cn)('h-4 w-4', o && 'animate-spin') }),
                          '刷新',
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              (y || c) &&
                (0, s.jsxs)('div', {
                  className: (0, G.cn)(
                    'font-[weight:inherit] flex items-center gap-2 rounded-xl border px-4 py-3 text-body',
                    c
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                  ),
                  children: [
                    c
                      ? (0, s.jsx)(f.A, { className: 'h-4 w-4' })
                      : (0, s.jsx)(ej.A, { className: 'h-4 w-4' }),
                    c || y,
                  ],
                }),
              (0, s.jsxs)('div', {
                className:
                  'flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3',
                children: [
                  (0, s.jsxs)('div', {
                    className: 'relative min-w-[220px] flex-1',
                    children: [
                      (0, s.jsx)(tE.A, {
                        className:
                          'pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400',
                      }),
                      (0, s.jsx)('input', {
                        value: x,
                        onChange: (e) => u(e.target.value),
                        placeholder: '搜索记录内容',
                        className:
                          'font-[weight:inherit] w-full rounded-md border border-slate-200 py-2 pl-9 pr-3 text-body outline-none focus:border-[var(--gen-primary,#0f766e)]',
                      }),
                    ],
                  }),
                  (0, s.jsxs)(eJ.m, {
                    value: p,
                    onChange: (e) => h(e.target.value),
                    className:
                      'font-[weight:inherit] rounded-md border border-slate-200 px-3 py-2 text-body',
                    children: [
                      (0, s.jsx)('option', { value: '', children: '全部状态' }),
                      (0, s.jsx)('option', { value: 'pending', children: '待审核' }),
                      (0, s.jsx)('option', { value: 'approved', children: '已通过' }),
                      (0, s.jsx)('option', { value: 'rejected', children: '已驳回' }),
                      (0, s.jsx)('option', { value: 'cancelled', children: '已取消' }),
                    ],
                  }),
                  (0, s.jsxs)('span', {
                    className:
                      'font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-400',
                    children: [(0, s.jsx)(ex.A, { className: 'h-3.5 w-3.5' }), '普通用户不可导出'],
                  }),
                ],
              }),
              (0, s.jsx)('div', {
                className:
                  'overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-elevation-sm',
                children: o
                  ? (0, s.jsxs)('div', {
                      className:
                        'font-[weight:inherit] flex items-center justify-center gap-2 py-16 text-body text-slate-500',
                      children: [(0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' }), '加载中…'],
                    })
                  : 0 === n.length
                    ? (0, s.jsx)('div', {
                        className:
                          'font-[weight:inherit] py-16 text-center text-body text-slate-500',
                        children: '暂无记录',
                      })
                    : (0, s.jsxs)('table', {
                        className:
                          'font-[weight:inherit] w-full min-w-[1000px] border-collapse text-body',
                        children: [
                          (0, s.jsx)('thead', {
                            className:
                              'font-[weight:inherit] bg-slate-50 text-left text-label uppercase tracking-wide text-slate-500',
                            children: (0, s.jsxs)('tr', {
                              children: [
                                (0, s.jsx)('th', {
                                  className: 'px-4 py-3 font-medium',
                                  children: '状态',
                                }),
                                S.map((e) =>
                                  (0, s.jsx)(
                                    'th',
                                    {
                                      className: 'whitespace-nowrap px-4 py-3 font-medium',
                                      children: eB(e),
                                    },
                                    e.key,
                                  ),
                                ),
                                (0, s.jsx)('th', {
                                  className: 'px-4 py-3 font-medium',
                                  children: '提交时间',
                                }),
                                (0, s.jsx)('th', {
                                  className: 'px-4 py-3 font-medium',
                                  children: '审核',
                                }),
                              ],
                            }),
                          }),
                          (0, s.jsx)('tbody', {
                            children: n.map((e) =>
                              (0, s.jsxs)(
                                'tr',
                                {
                                  className: 'align-top even:bg-muted/30',
                                  children: [
                                    (0, s.jsxs)('td', {
                                      className: 'px-4 py-3',
                                      children: [
                                        (0, s.jsx)('span', {
                                          className: (0, G.cn)(
                                            'inline-flex rounded-full border px-2 py-0.5 text-caption font-medium',
                                            eF(e.status),
                                          ),
                                          children: eV(e.status),
                                        }),
                                        e.reviewReason &&
                                          (0, s.jsx)('p', {
                                            className:
                                              'mt-1 max-w-[160px] text-caption text-rose-600',
                                            children: e.reviewReason,
                                          }),
                                      ],
                                    }),
                                    S.map((t) =>
                                      (0, s.jsx)(
                                        'td',
                                        {
                                          className: 'max-w-[240px] px-4 py-3 text-slate-700',
                                          children: Array.isArray(e.data?.[t.key])
                                            ? e.data[t.key].join('、')
                                            : String(e.data?.[t.key] ?? '—'),
                                        },
                                        t.key,
                                      ),
                                    ),
                                    (0, s.jsx)('td', {
                                      className:
                                        'font-[weight:inherit] whitespace-nowrap px-4 py-3 text-label text-slate-400',
                                      children: new Date(e.createdAt).toLocaleString('zh-CN'),
                                    }),
                                    (0, s.jsx)('td', {
                                      className: 'px-4 py-3',
                                      children:
                                        'pending' === e.status
                                          ? (0, s.jsxs)('div', {
                                              className: 'flex gap-2',
                                              children: [
                                                (0, s.jsxs)(tq.$, {
                                                  variant: 'bare',
                                                  type: 'button',
                                                  disabled: b === e.id,
                                                  onClick: () => void C(e, 'approved'),
                                                  className:
                                                    'h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-label text-emerald-700 disabled:opacity-50',
                                                  children: [
                                                    (0, s.jsx)(ej.A, { className: 'h-3.5 w-3.5' }),
                                                    '通过',
                                                  ],
                                                }),
                                                (0, s.jsxs)(tq.$, {
                                                  variant: 'bare',
                                                  type: 'button',
                                                  disabled: b === e.id,
                                                  onClick: () => void C(e, 'rejected'),
                                                  className:
                                                    'h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-label text-rose-700 disabled:opacity-50',
                                                  children: [
                                                    (0, s.jsx)(tM.A, { className: 'h-3.5 w-3.5' }),
                                                    '驳回',
                                                  ],
                                                }),
                                              ],
                                            })
                                          : (0, s.jsx)('span', {
                                              className:
                                                'font-[weight:inherit] text-label text-slate-400',
                                              children: '已处理',
                                            }),
                                    }),
                                  ],
                                },
                                e.id,
                              ),
                            ),
                          }),
                        ],
                      }),
              }),
            ],
          })
        }
        function tT(e) {
          try {
            return decodeURIComponent(e)
          } catch {
            return e
          }
        }
        function tO(e, t, a = '') {
          let s = 'edit' === e ? `/apps/${t}` : `/s/${t}`
          return a ? `${s}/${a.replace(/^\/+/, '')}` : s
        }
        var tz = a(445301),
          tU = a(783014)
        let t_ = (0, tz.v)()(
            (0, tU.Zr)(
              (e, t) => ({
                tabs: [],
                activeKey: null,
                limitOpen: !1,
                registerTab: (a) => {
                  let s = `${a.mode}:${a.appId ?? a.code ?? ''}`
                  if (t().tabs.find((e) => e.key === s))
                    return (
                      e((e) => ({
                        activeKey: s,
                        tabs: e.tabs.map((e) =>
                          e.key === s
                            ? {
                                ...e,
                                title: a.title || e.title,
                                shortCode: a.shortCode || e.shortCode,
                                pagePath: a.pagePath ?? e.pagePath,
                                lastActiveAt: Date.now(),
                              }
                            : e,
                        ),
                      })),
                      { ok: !0, key: s }
                    )
                  if (t().tabs.length >= 5) return (e({ limitOpen: !0 }), { ok: !1, key: s })
                  let l = {
                    key: s,
                    mode: a.mode,
                    appId: a.appId,
                    code: a.code,
                    title: a.title || '生成应用',
                    shortCode: a.shortCode,
                    pagePath: a.pagePath || '',
                    fullscreen: !1,
                    lastActiveAt: Date.now(),
                  }
                  return (
                    e((e) => ({ tabs: [...e.tabs, l], activeKey: s, limitOpen: !1 })),
                    { ok: !0, key: s }
                  )
                },
                updateTab: (t, a) =>
                  e((e) => ({ tabs: e.tabs.map((e) => (e.key === t ? { ...e, ...a } : e)) })),
                activateTab: (t) =>
                  e((e) => ({
                    activeKey: t,
                    tabs: e.tabs.map((e) => (e.key === t ? { ...e, lastActiveAt: Date.now() } : e)),
                  })),
                closeTab: (a) => {
                  let { tabs: s, activeKey: l } = t(),
                    r = s.findIndex((e) => e.key === a)
                  if (r < 0) return l
                  let n = s.filter((e) => e.key !== a),
                    i = l
                  if (l === a) {
                    let e = n[r - 1] ?? n[r] ?? null
                    i = e?.key ?? null
                  }
                  return (e({ tabs: n, activeKey: i }), i)
                },
                setFullscreen: (t, a) =>
                  e((e) => ({
                    tabs: e.tabs.map((e) => (e.key === t ? { ...e, fullscreen: a } : e)),
                  })),
                setLimitOpen: (t) => e({ limitOpen: t }),
                clearTabs: () => e({ tabs: [], activeKey: null, limitOpen: !1 }),
              }),
              {
                name: 'ihui-gen-app-workspace',
                partialize: (e) => ({ tabs: e.tabs, activeKey: e.activeKey }),
                merge: (e, t) => {
                  let a = Array.isArray(e?.tabs)
                    ? e.tabs.filter((e) => !!e && 'string' == typeof e.key).slice(0, 5)
                    : []
                  return {
                    ...t,
                    tabs: a,
                    activeKey: a.some((t) => t.key === e?.activeKey)
                      ? (e?.activeKey ?? null)
                      : (a[0]?.key ?? null),
                    limitOpen: !1,
                  }
                },
              },
            ),
          ),
          tD = 'gen-app-workspace-fullscreen'
        function tB(e) {
          return 'edit' === e.mode && e.appId
            ? e.pagePath
              ? `/apps/${e.appId}/${e.pagePath}`
              : `/apps/${e.appId}`
            : e.code
              ? e.pagePath
                ? `/s/${e.code}/${e.pagePath}`
                : `/s/${e.code}`
              : '/app-square'
        }
        function tV(e, t) {
          return t && t.length > 0
            ? t
            : e.collections.map((e) => ({
                id: e.key,
                tenantId: '',
                appId: '',
                key: e.key,
                name: e.name,
                description: e.description,
                schema: { fields: e.fields },
                indexes: e.indexes,
                version: 1,
                createdAt: '',
                updatedAt: '',
              }))
        }
        function tF() {
          let e = (0, o.c)('genAppWorkspace'),
            t = (0, i.usePathname)(),
            a = (0, i.useRouter)(),
            { ready: r, allow: d } = (0, X.R)(),
            c = l.useMemo(
              () =>
                (function (e) {
                  let t = e.replace(/\/+$/, ''),
                    a = t.match(/^\/apps\/([^/]+)(?:\/(.*))?$/)
                  if (a?.[1]) {
                    let e = (a[2] ?? '').split('/').filter(Boolean)
                    return 'settings' === e[0]
                      ? { mode: 'edit', appId: tT(a[1]), pagePath: '', section: 'settings' }
                      : 'data' === e[0] && e[1]
                        ? {
                            mode: 'edit',
                            appId: tT(a[1]),
                            pagePath: '',
                            section: 'data',
                            collectionKey: tT(e[1]),
                          }
                        : {
                            mode: 'edit',
                            appId: tT(a[1]),
                            pagePath: e.map(tT).join('/'),
                            section: 'app',
                          }
                  }
                  let s = t.match(/^\/s\/([^/]+)(?:\/(.*))?$/)
                  return s?.[1]
                    ? {
                        mode: 'public',
                        code: tT(s[1]),
                        pagePath: (s[2] ?? '').split('/').filter(Boolean).map(tT).join('/'),
                        section: 'app',
                      }
                    : null
                })(t ?? ''),
              [t],
            ),
            m = l.useRef(null),
            [p, h] = l.useState(!1)
          ;(l.useEffect(() => h(!0), []),
            l.useEffect(() => {
              m.current?.scrollTo({ top: 0, left: 0 })
            }, [c?.mode, c?.appId, c?.code, c?.pagePath, c?.section]))
          let [x, u] = l.useState(null),
            [b, f] = l.useState([]),
            [y, v] = l.useState('owner'),
            [w, N] = l.useState(!0),
            [k, $] = l.useState(null),
            [C, A] = l.useState(!1),
            [S, K] = l.useState(0),
            { prompt: I, PromptDialogRenderer: P } = (0, ee.k)(),
            R = t_((e) => e.tabs),
            L = t_((e) => e.activeKey),
            E = t_((e) => e.limitOpen),
            ea = t_((e) => e.registerTab),
            es = t_((e) => e.activateTab),
            el = t_((e) => e.closeTab),
            er = t_((e) => e.setFullscreen),
            en = t_((e) => e.setLimitOpen),
            ei = R.find((e) => e.key === L) ?? null,
            eo = c ? `${c.mode}:${c.appId ?? c.code ?? ''}` : null,
            ed = !!(ei?.fullscreen && ei.key === eo),
            ec = l.useCallback(async () => {
              if (!c) {
                ;(N(!1), u(null), $(null))
                return
              }
              ;(N(!0), $(null))
              try {
                if ('edit' === c.mode) {
                  let e = await (0, et.mX)(c.appId)
                  ;(u(e), v('owner'))
                  try {
                    f(await (0, et.IM)(e.id))
                  } catch {
                    f(tV(e.spec, null))
                  }
                } else {
                  let e = await (0, et.Jv)(c.code),
                    t = {
                      id: e.app.id,
                      name: e.app.name,
                      slug: e.app.slug,
                      shortCode: e.app.shortCode,
                      description: e.app.description,
                      icon: e.app.icon,
                      cover: e.app.cover,
                      status: 'published',
                      spec: e.app.spec,
                      publishedSpec: e.app.spec,
                      version: e.app.publishedVersion,
                      publishedVersion: e.app.publishedVersion,
                      pageCount: e.app.spec.pages.length,
                      collectionCount: e.app.spec.collections.length,
                      publishedAt: e.app.publishedAt,
                    }
                  ;(u(t), v(e.viewer.role), f(tV(t.spec, e.collections)))
                }
              } catch (t) {
                ;(u(null), $(t instanceof Error ? t.message : e('appLoadFailed')), f([]))
              } finally {
                N(!1)
              }
            }, [c])
          ;(l.useEffect(() => {
            if (r) {
              if (!d) return void N(!1)
              ec()
            }
          }, [d, ec, r, S]),
            l.useEffect(() => {
              if (!c || !x) return
              let e = ea({
                mode: c.mode,
                appId: c.appId,
                code: 'public' === c.mode ? x.shortCode : void 0,
                title: x.name,
                shortCode: x.shortCode,
                pagePath: c.pagePath,
              })
              e.ok && es(e.key)
            }, [es, x, ea, c]),
            l.useEffect(() => {
              if (!ed) return void delete document.documentElement.dataset.workspaceFullscreen
              ;((document.documentElement.dataset.workspaceFullscreen = 'true'), (0, Q.BH)(tD))
              let e = (e) => {
                'Escape' !== e.key || ((0, Q.K8)(tD) && ei && er(ei.key, !1))
              }
              return (
                window.addEventListener('keydown', e),
                () => {
                  ;(window.removeEventListener('keydown', e),
                    (0, Q.yK)(tD),
                    delete document.documentElement.dataset.workspaceFullscreen)
                }
              )
            }, [ei, ed, er]))
          let em = l.useCallback(() => {
              K((e) => e + 1)
            }, []),
            ep = l.useCallback(async () => {
              if (!x) return
              let e = `${window.location.origin}/s/${x.shortCode}`
              try {
                await navigator.clipboard.writeText(e)
              } catch {
                await I({
                  title: '复制公开链接',
                  description: '浏览器未能自动复制，请选中下面这段链接手动复制。',
                  defaultValue: e,
                  confirmText: '知道了',
                })
              }
              ;(A(!0), window.setTimeout(() => A(!1), 1800))
            }, [x, I])
          if (!p || !c) return null
          if (!r)
            return (0, s.jsxs)('div', {
              className:
                'font-[weight:inherit] flex min-h-[60vh] items-center justify-center gap-2 text-body text-slate-500',
              children: [(0, s.jsx)(M.A, { className: 'h-4 w-4 animate-spin' }), e('loadingAuth')],
            })
          if (!d) return (0, s.jsx)(Z.UQ, { message: e('loginToOpen'), className: 'min-h-[60vh]' })
          if (w)
            return (0, s.jsxs)('div', {
              className:
                'font-[weight:inherit] flex min-h-[60vh] flex-col items-center justify-center gap-3 text-body text-slate-500',
              children: [
                (0, s.jsx)(M.A, { className: 'h-5 w-5 animate-spin' }),
                e('openingWorkspace'),
              ],
            })
          if (k || !x)
            return (0, s.jsxs)('div', {
              className: 'p-6',
              children: [
                (0, s.jsx)(tu, { message: k || e('appNotFound') }),
                (0, s.jsxs)('div', {
                  className: 'mt-4 flex justify-center gap-2',
                  children: [
                    (0, s.jsxs)('button', {
                      type: 'button',
                      onClick: () => void ec(),
                      className:
                        'font-[weight:inherit] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-body text-slate-700',
                      children: [(0, s.jsx)(q.A, { className: 'h-4 w-4' }), e('retry')],
                    }),
                    (0, s.jsx)(n(), {
                      href: '/app-square',
                      className:
                        'font-[weight:inherit] inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-body text-white',
                      children: e('createAppSquare'),
                    }),
                  ],
                }),
              ],
            })
          let eh = `${c.mode}:${c.appId ?? c.code ?? ''}`,
            ex = x.spec.pages,
            eu =
              ex.find(
                (e) => e.path.replace(/^\/+|\/+$/g, '') === c.pagePath.replace(/^\/+|\/+$/g, ''),
              ) ?? ex[0],
            eb = tO(c.mode, 'edit' === c.mode ? x.id : x.shortCode)
          return (0, s.jsxs)('div', {
            className: 'relative flex h-full min-h-0 flex-col bg-slate-100',
            children: [
              (0, s.jsx)(P, {}),
              ed &&
                (0, s.jsx)('button', {
                  type: 'button',
                  'aria-label': e('exitFullscreen'),
                  onClick: () => ei && er(ei.key, !1),
                  className:
                    'group fixed inset-x-0 top-0 z-[9999] flex h-2 items-center justify-center bg-transparent hover:h-9 hover:bg-slate-950/85',
                  children: (0, s.jsxs)('span', {
                    className:
                      'pointer-events-none inline-flex items-center gap-1.5 rounded-full bg-slate-950/90 px-3 py-1 text-size-caption font-medium text-white opacity-0 transition group-hover:opacity-100',
                    children: [(0, s.jsx)(Y.A, { className: 'h-3 w-3' }), e('exitFullscreenEsc')],
                  }),
                }),
              (0, s.jsxs)('div', {
                className: 'flex h-10 shrink-0 items-center gap-1 bg-white px-2',
                children: [
                  (0, s.jsxs)('div', {
                    className: 'flex min-w-0 flex-1 items-center gap-1 overflow-x-auto',
                    children: [
                      R.map((t) => {
                        let l = t.key === eh
                        return (0, s.jsxs)(
                          'div',
                          {
                            className: (0, G.cn)(
                              'font-[weight:inherit] group inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-t-lg border border-b-0 px-2.5 py-1.5 text-label transition',
                              l
                                ? 'border-slate-200 bg-slate-50 text-slate-900'
                                : 'border-transparent text-slate-500 hover:bg-slate-50',
                            ),
                            children: [
                              (0, s.jsxs)('button', {
                                type: 'button',
                                onClick: () => a.push(tB(t)),
                                className: 'inline-flex min-w-0 items-center gap-1.5',
                                children: [
                                  'public' === t.mode
                                    ? (0, s.jsx)(T.A, { className: 'h-3.5 w-3.5 shrink-0' })
                                    : (0, s.jsx)(O.A, { className: 'h-3.5 w-3.5 shrink-0' }),
                                  (0, s.jsx)('span', { className: 'truncate', children: t.title }),
                                  'public' === t.mode &&
                                    (0, s.jsx)('span', {
                                      className:
                                        'rounded bg-slate-200 px-1 text-size-badge text-slate-500',
                                      children: e('publicLabel'),
                                    }),
                                ],
                              }),
                              (0, s.jsx)(j.B, {
                                type: 'button',
                                'aria-label': e('closeTab'),
                                onClick: () =>
                                  ((e) => {
                                    let t = el(e),
                                      s = t_.getState().tabs,
                                      l = s.find((e) => e.key === t) ?? null
                                    if (l) a.push(tB(l))
                                    else {
                                      var r
                                      a.push((r = s[s.length - 1] ?? null) ? tB(r) : '/app-square')
                                    }
                                  })(t.key),
                                className:
                                  'rounded p-0.5 opacity-40 hover:bg-slate-200 hover:opacity-100',
                                children: (0, s.jsx)(g.A, { className: 'h-3 w-3' }),
                              }),
                            ],
                          },
                          t.key,
                        )
                      }),
                      (0, s.jsxs)('span', {
                        className: (0, G.cn)(
                          'ml-1 inline-flex shrink-0 items-center gap-1 text-size-caption',
                          R.length >= 5 ? 'text-amber-600' : 'text-slate-400',
                        ),
                        title: e('maxTabsTitle', { max: 5 }),
                        children: [(0, s.jsx)(z.A, { className: 'h-3 w-3' }), R.length, '/', 5],
                      }),
                    ],
                  }),
                  (0, s.jsxs)(j.B, {
                    type: 'button',
                    onClick: () => a.push('/app-square'),
                    className:
                      'font-[weight:inherit] inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-label text-slate-500 hover:bg-slate-50 hover:text-slate-900',
                    children: [(0, s.jsx)(U.A, { className: 'h-3.5 w-3.5' }), e('square')],
                  }),
                ],
              }),
              (0, s.jsxs)('div', {
                className: 'flex shrink-0 flex-wrap items-center gap-2 bg-white px-3 py-2',
                children: [
                  (0, s.jsxs)(n(), {
                    href: '/app-square',
                    className:
                      'font-[weight:inherit] inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-label text-slate-400 hover:text-slate-700',
                    children: [(0, s.jsx)(_.A, { className: 'h-3.5 w-3.5' }), e('workspace')],
                  }),
                  (0, s.jsxs)('div', {
                    className: 'flex min-w-0 items-center gap-2',
                    children: [
                      (0, s.jsx)('span', {
                        className:
                          'flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-label font-bold text-white',
                        children: 'A',
                      }),
                      (0, s.jsx)('span', {
                        className: 'max-w-[240px] truncate section-title-sm text-slate-900',
                        children: x.name,
                      }),
                      (0, s.jsx)('span', {
                        className: (0, G.cn)(
                          'rounded-full border px-2 py-0.5 text-size-badge font-medium',
                          'published' === x.status
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700',
                        ),
                        children:
                          'published' === x.status
                            ? e('publishedVersion', { version: x.publishedVersion })
                            : e('draft'),
                      }),
                    ],
                  }),
                  ex.length > 1 &&
                    (0, s.jsxs)('div', {
                      className: 'relative',
                      children: [
                        (0, s.jsx)(eJ.m, {
                          value: eu?.path ?? '',
                          onChange: (e) =>
                            a.push(
                              tO(c.mode, 'edit' === c.mode ? x.id : x.shortCode, e.target.value),
                            ),
                          className:
                            'font-[weight:inherit] appearance-none rounded-md border border-slate-200 bg-white py-1.5 pl-3 pr-8 text-label text-slate-700 outline-none',
                          children: ex.map((e) =>
                            (0, s.jsx)('option', { value: e.path, children: e.title }, e.id),
                          ),
                        }),
                        (0, s.jsx)(D.A, {
                          className:
                            'pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400',
                        }),
                      ],
                    }),
                  (0, s.jsxs)('div', {
                    className: 'ml-auto flex flex-wrap items-center gap-1',
                    children: [
                      'edit' === c.mode &&
                        (0, s.jsxs)(s.Fragment, {
                          children: [
                            (0, s.jsxs)(j.B, {
                              type: 'button',
                              onClick: () => a.push(`/apps/${x.id}/settings`),
                              className:
                                'font-[weight:inherit] inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-label text-slate-500 hover:bg-slate-50 hover:text-slate-900',
                              children: [
                                (0, s.jsx)(B.A, { className: 'h-3.5 w-3.5' }),
                                e('settings'),
                              ],
                            }),
                            (0, s.jsxs)(j.B, {
                              type: 'button',
                              onClick: () =>
                                a.push(`/apps/${x.id}/data/${x.spec.collections[0]?.key ?? ''}`),
                              className:
                                'font-[weight:inherit] inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-label text-slate-500 hover:bg-slate-50 hover:text-slate-900',
                              children: [(0, s.jsx)(V.A, { className: 'h-3.5 w-3.5' }), e('data')],
                            }),
                            (0, s.jsxs)('button', {
                              type: 'button',
                              onClick: () => a.push(`/apps/${x.id}/settings`),
                              className:
                                'inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-label font-medium text-white hover:bg-slate-800',
                              children: [
                                (0, s.jsx)(F.A, { className: 'h-3.5 w-3.5' }),
                                e('publish'),
                              ],
                            }),
                          ],
                        }),
                      (0, s.jsxs)('button', {
                        type: 'button',
                        onClick: () => void ep(),
                        className:
                          'font-[weight:inherit] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-label text-slate-600 hover:bg-slate-50',
                        children: [
                          C
                            ? (0, s.jsx)(H.A, { className: 'h-3.5 w-3.5 text-emerald-600' })
                            : (0, s.jsx)(W.A, { className: 'h-3.5 w-3.5' }),
                          C ? e('copied') : e('share'),
                        ],
                      }),
                      (0, s.jsx)('button', {
                        type: 'button',
                        onClick: () => ei && er(ei.key, !ei.fullscreen),
                        className:
                          'inline-flex items-center gap-1 rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50',
                        title: ed ? e('exitFullscreen') : e('fullscreen'),
                        children: ed
                          ? (0, s.jsx)(Y.A, { className: 'h-3.5 w-3.5' })
                          : (0, s.jsx)(J.A, { className: 'h-3.5 w-3.5' }),
                      }),
                    ],
                  }),
                ],
              }),
              (0, s.jsxs)('div', {
                ref: m,
                className: 'min-h-0 flex-1 overflow-y-auto overscroll-contain',
                children: [
                  'settings' === c.section && (0, s.jsx)(tP, { app: x, onRefresh: em }),
                  'data' === c.section &&
                    c.collectionKey &&
                    (0, s.jsx)(tY, {
                      app: x,
                      collectionKey: c.collectionKey,
                      onBack: () => a.push(eb),
                    }),
                  'app' === c.section &&
                    (0, s.jsx)(tx, {
                      app: x,
                      mode: c.mode,
                      role: y,
                      collections: b,
                      pagePath: c.pagePath,
                    }),
                ],
              }),
              E &&
                (0, s.jsx)('div', {
                  className:
                    'absolute inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4',
                  children: (0, s.jsxs)('div', {
                    className:
                      'w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-elevation-xl',
                    children: [
                      (0, s.jsxs)('div', {
                        className: 'flex items-start justify-between gap-3',
                        children: [
                          (0, s.jsxs)('div', {
                            children: [
                              (0, s.jsx)('h2', {
                                className: 'text-base font-semibold text-slate-900',
                                children: e('maxTabsTitle', { max: 5 }),
                              }),
                              (0, s.jsx)('p', {
                                className: 'font-[weight:inherit] mt-1 text-body text-slate-500',
                                children: e('maxTabsBody'),
                              }),
                            ],
                          }),
                          (0, s.jsx)(j.B, {
                            type: 'button',
                            onClick: () => en(!1),
                            className: 'rounded-lg p-1 text-slate-400 hover:bg-slate-100',
                            children: (0, s.jsx)(g.A, { className: 'h-4 w-4' }),
                          }),
                        ],
                      }),
                      (0, s.jsx)('div', {
                        className: 'mt-4 space-y-2',
                        children: R.map((t) =>
                          (0, s.jsxs)(
                            'div',
                            {
                              className:
                                'font-[weight:inherit] flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-body',
                              children: [
                                (0, s.jsx)('span', {
                                  className: 'truncate text-slate-700',
                                  children: t.title,
                                }),
                                (0, s.jsx)('button', {
                                  type: 'button',
                                  onClick: () => {
                                    ;(el(t.key),
                                      en(!1),
                                      ea({
                                        mode: c.mode,
                                        appId: c.appId,
                                        code: 'public' === c.mode ? x.shortCode : void 0,
                                        title: x.name,
                                        shortCode: x.shortCode,
                                        pagePath: c.pagePath,
                                      }))
                                  },
                                  className:
                                    'font-[weight:inherit] shrink-0 rounded-md bg-rose-50 px-2.5 py-1 text-label text-rose-700',
                                  children: e('close'),
                                }),
                              ],
                            },
                            t.key,
                          ),
                        ),
                      }),
                    ],
                  }),
                }),
            ],
          })
        }
        let tH = [
            {
              ariaLabel: '知识导航',
              ariaLabelKey: 'knowledgeNavAria',
              items: [
                { href: '/knowledge', label: '记忆搜索', labelKey: 'knowledgeSearch' },
                { href: '/knowledge-base', label: '知识库管理', labelKey: 'knowledgeBaseManage' },
                { href: '/knowledge-rag', label: 'RAG 知识库', labelKey: 'ragKnowledge' },
                { href: '/knowledge-cards', label: '知识卡片', labelKey: 'knowledgeCards' },
                { href: '/knowledge-graph', label: '知识图谱', labelKey: 'knowledgeGraph' },
                { href: '/knowledge-planet', label: '知识星球', labelKey: 'knowledgePlanetNav' },
              ],
            },
            {
              ariaLabel: '记忆与上下文导航',
              ariaLabelKey: 'memoryNavAria',
              items: [
                { href: '/memory', label: '记忆库', labelKey: 'memoryLibrary' },
                { href: '/memory-manager', label: '记忆管理', labelKey: 'memoryManage' },
                { href: '/context', label: '上下文', labelKey: 'contextNav' },
                { href: '/context-compaction', label: '上下文压缩', labelKey: 'contextCompaction' },
              ],
            },
            {
              ariaLabel: '工具与连接导航',
              ariaLabelKey: 'toolsNavAria',
              items: [
                { href: '/tools', label: '工具中心', labelKey: 'toolsCenter' },
                { href: '/web-tools', label: '网页工具', labelKey: 'webTools' },
                { href: '/connectors', label: '连接器', labelKey: 'connectorsNav' },
                { href: '/plugins', label: '插件市场', labelKey: 'pluginMarket' },
                { href: '/mcp-store', label: 'MCP 商店', labelKey: 'mcpStore' },
                { href: '/mcp-projects', label: 'MCP 项目', labelKey: 'mcpProjects' },
              ],
            },
            {
              ariaLabel: '自动化导航',
              ariaLabelKey: 'automationNavAria',
              items: [
                { href: '/workflows', label: '工作流', labelKey: 'workflowsNav' },
                { href: '/automations', label: '自动化', labelKey: 'automationsNav' },
                { href: '/orchestration', label: '编排', labelKey: 'orchestrationNav' },
                { href: '/hooks', label: '钩子', labelKey: 'hooksNav' },
              ],
            },
            {
              ariaLabel: '能力导航',
              ariaLabelKey: 'capabilityNavAria',
              items: [
                {
                  href: '/capability-market',
                  label: '能力总览与市场',
                  labelKey: 'capabilityMarket',
                },
                { href: '/rea-capabilities', label: 'REA 能力', labelKey: 'reaCapabilities' },
                { href: '/feature-center', label: '功能中心', labelKey: 'featureCenter' },
              ],
            },
            {
              ariaLabel: '智能体导航',
              ariaLabelKey: 'agentsNavAria',
              items: [
                { href: '/agents', label: '智能体', labelKey: 'agentsNav' },
                { href: '/subagents', label: '子智能体', labelKey: 'subagentsNav' },
                { href: '/cloud-run', label: '云托管 Agent', labelKey: 'cloudRunAgents' },
                { href: '/super-agent', label: '超级智能体', labelKey: 'superAgent' },
                { href: '/agent-workbench', label: '工作台', labelKey: 'agentWorkbench' },
                { href: '/agent-canvas', label: '画布', labelKey: 'agentCanvas' },
                { href: '/agent-runtime', label: '运行时', labelKey: 'agentRuntime' },
                { href: '/agent-plan', label: '计划', labelKey: 'agentPlan' },
                { href: '/agent-kanban', label: '看板', labelKey: 'agentKanban' },
                { href: '/agent-timeline', label: '活动时间线', labelKey: 'agentTimeline' },
                { href: '/agent-step-recorder', label: '步骤记录', labelKey: 'agentStepRecorder' },
              ],
            },
            {
              ariaLabel: '团队导航',
              ariaLabelKey: 'teamNavAria',
              items: [
                { href: '/teams', label: '团队', labelKey: 'teamsNav' },
                { href: '/agent-teams', label: '智能体团队', labelKey: 'agentTeams' },
                { href: '/team-memory', label: '团队记忆', labelKey: 'teamMemory' },
                { href: '/team-knowledge', label: '团队知识库', labelKey: 'teamKnowledge' },
              ],
            },
            {
              ariaLabel: '应用导航',
              ariaLabelKey: 'appsNavAria',
              items: [
                { href: '/apps', label: '我的应用', labelKey: 'myApps' },
                { href: '/app-square', label: '生成应用广场', labelKey: 'appSquare' },
              ],
            },
            {
              ariaLabel: '技能导航',
              ariaLabelKey: 'skillsNavAria',
              items: [
                { href: '/ai-skills', label: 'AI 技能库', labelKey: 'aiSkillLibrary' },
                { href: '/skills/market', label: '技能市场', labelKey: 'skillMarket' },
              ],
            },
            {
              ariaLabel: '社区导航',
              ariaLabelKey: 'communityNavAria',
              items: [
                { href: '/community', label: '社区', labelKey: 'communityNav' },
                { href: '/plaza', label: '广场', labelKey: 'plazaNav' },
              ],
            },
            {
              ariaLabel: '资讯导航',
              ariaLabelKey: 'newsNavAria',
              items: [
                { href: '/news', label: '行业资讯', labelKey: 'industryNews' },
                { href: '/ai-news', label: 'AI 情报台', labelKey: 'aiNewsDesk' },
              ],
            },
            {
              ariaLabel: '内容导航',
              ariaLabelKey: 'contentNavAria',
              items: [
                { href: '/blog', label: '技术博客', labelKey: 'techBlog' },
                { href: '/articles', label: 'AI 技术文章', labelKey: 'aiArticles' },
              ],
            },
            {
              ariaLabel: '会员服务导航',
              ariaLabelKey: 'memberServiceNavAria',
              items: [
                { href: '/member/dashboard', label: '会员概览', labelKey: 'memberDashboard' },
                { href: '/member/benefits', label: '会员权益', labelKey: 'memberBenefits' },
                { href: '/user/subscription', label: '订阅管理', labelKey: 'subscriptionManage' },
                { href: '/member/coupons', label: '优惠券', labelKey: 'couponsNav' },
                { href: '/favorites', label: '我的收藏', labelKey: 'myFavorites' },
                { href: '/member/history', label: '浏览历史', labelKey: 'browseHistory' },
                { href: '/member/addresses', label: '收货地址', labelKey: 'shippingAddresses' },
                { href: '/member/exam/sign-up', label: '考试报名', labelKey: 'examSignup' },
                { href: '/member/exam/record', label: '考试记录', labelKey: 'examRecords' },
              ],
              extraPrefixes: ['/member'],
            },
            {
              ariaLabel: '学员中心导航',
              ariaLabelKey: 'studentNavAria',
              items: [
                { href: '/student', label: '学员中心', labelKey: 'studentCenter' },
                { href: '/student/my-lessons', label: '我的课程', labelKey: 'myLessons' },
                { href: '/student/notes', label: '学习笔记', labelKey: 'studyNotes' },
                { href: '/student/wrong-book', label: '错题本', labelKey: 'wrongQuestionBook' },
                { href: '/student/papers', label: '试卷', labelKey: 'examPapers' },
                { href: '/student/certificates', label: '证书', labelKey: 'certificates' },
                { href: '/student/my-articles', label: '我的文章', labelKey: 'myArticlesNav' },
                { href: '/student/my-asks', label: '我的问答', labelKey: 'myQa' },
                { href: '/student/my-circles', label: '我的圈子', labelKey: 'myCircles' },
                { href: '/comments', label: '我的评论', labelKey: 'myComments' },
                { href: '/student/my-resources', label: '我的资源', labelKey: 'myResources' },
                { href: '/student/offline-records', label: '线下记录', labelKey: 'offlineRecords' },
              ],
            },
            {
              ariaLabel: '个人主页导航',
              ariaLabelKey: 'profileNavAria',
              items: [
                { href: '/user/profile', label: '个人资料', labelKey: 'profileNav' },
                { href: '/following?tab=followers', label: '粉丝', labelKey: 'fansNav' },
                { href: '/following', label: '关注', labelKey: 'followingNav' },
                {
                  href: '/settings/login-security',
                  label: '账号安全',
                  labelKey: 'accountSecurity',
                },
                { href: '/user/realname', label: '实名认证', labelKey: 'realNameVerify' },
                { href: '/user/qr-code', label: '我的二维码', labelKey: 'myQrCode' },
              ],
            },
            {
              ariaLabel: '发布工作台导航',
              ariaLabelKey: 'publishNavAria',
              items: [
                { href: '/publish/history', label: '发布历史', labelKey: 'publishHistory' },
                { href: '/publish/new', label: '新建发布', labelKey: 'publishNew' },
                { href: '/publish/workspace', label: '发布工作区', labelKey: 'publishWorkspace' },
                { href: '/publish/ai-draft', label: 'AI 草稿', labelKey: 'aiDraft' },
                { href: '/publish/calendar', label: '发布日历', labelKey: 'publishCalendar' },
                { href: '/publish/analytics', label: '数据分析', labelKey: 'publishAnalytics' },
                { href: '/publish/monitor', label: '发布监控', labelKey: 'publishMonitor' },
                { href: '/publish/accounts', label: '账号管理', labelKey: 'accountManage' },
                { href: '/publish/account-pool', label: '账号池', labelKey: 'accountPool' },
              ],
            },
            {
              ariaLabel: '分销导航',
              ariaLabelKey: 'distributionNavAria',
              items: [
                { href: '/distribution', label: '分销总览', labelKey: 'distributionOverview' },
                { href: '/distribution/orders', label: '分销订单', labelKey: 'distributionOrders' },
                { href: '/distribution/commission', label: '佣金', labelKey: 'commissionNav' },
                { href: '/wallet/withdraw', label: '提现', labelKey: 'withdrawNav' },
                {
                  href: '/wallet/withdraw/records',
                  label: '提现记录',
                  labelKey: 'withdrawRecordsNav',
                },
                { href: '/distribution/referrer', label: '推荐人', labelKey: 'referrerNav' },
                { href: '/distribution/team', label: '分销团队', labelKey: 'distributionTeam' },
                { href: '/distribution/token', label: '推广码', labelKey: 'promoCode' },
                { href: '/distribution/company', label: '公司主体', labelKey: 'companyEntity' },
              ],
            },
            {
              ariaLabel: '模型中心导航',
              ariaLabelKey: 'modelsNavAria',
              items: [
                { href: '/models', label: '模型总览', labelKey: 'modelsOverview' },
                { href: '/models/channels', label: '渠道', labelKey: 'modelChannels' },
                { href: '/models/usage', label: '用量', labelKey: 'modelUsage' },
                { href: '/models/eval', label: '测评', labelKey: 'modelEval' },
                { href: '/models/prompts', label: '提示词', labelKey: 'modelPrompts' },
                { href: '/models/trajectory', label: '调用轨迹', labelKey: 'modelTrajectory' },
                { href: '/models/contact', label: '商务联系', labelKey: 'businessContact' },
              ],
            },
            {
              ariaLabel: '会员与定价导航',
              ariaLabelKey: 'membershipNavAria',
              items: [
                { href: '/vip', label: '会员中心', labelKey: 'membershipCenter' },
                { href: '/pricing', label: '会员定价', labelKey: 'membershipPricing' },
                { href: '/models-pricing', label: '模型定价', labelKey: 'modelPricingNav' },
                { href: '/vip/referral', label: '推广中心', labelKey: 'referralCenter' },
                { href: '/vip/trader', label: '交易者方案', labelKey: 'traderPlans' },
              ],
            },
            {
              ariaLabel: '钱包导航',
              ariaLabelKey: 'walletNavAria',
              items: [
                { href: '/assets?tab=wallet', label: '钱包', labelKey: 'walletNav' },
                { href: '/wallet/recharge', label: '充值', labelKey: 'rechargeNav' },
                { href: '/wallet/withdraw', label: '提现', labelKey: 'withdrawNav' },
                {
                  href: '/wallet/withdraw/records',
                  label: '提现记录',
                  labelKey: 'withdrawRecordsNav',
                },
                { href: '/wallet/bank-cards', label: '银行卡', labelKey: 'bankCards' },
              ],
            },
            {
              ariaLabel: '收件箱导航',
              ariaLabelKey: 'inboxNavAria',
              items: [
                {
                  href: '/messages/notice',
                  label: '站内消息',
                  labelKey: 'inboxNav',
                  activePrefix: '/messages',
                },
                { href: '/notifications', label: '通知中心', labelKey: 'notificationCenter' },
              ],
              extraPrefixes: ['/messages'],
            },
          ],
          tW = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
        function tJ(e, t) {
          return e === t || e.startsWith(`${t}/`)
        }
        let tG = {
            padding: '7px 12px',
            textDecoration: 'none',
            whiteSpace: 'nowrap',
            transition: 'color 120ms ease',
          },
          tQ = {
            ...tG,
            color: 'var(--color-text-primary, #0d1117)',
            boxShadow: 'inset 0 -2px 0 0 var(--color-brand-accent-deep, #4A7A96)',
          },
          tZ = { ...tG, color: 'var(--color-text-secondary, #66727d)' }
        function tX() {
          var e
          let t,
            a,
            l =
              (a = (t = (e = (0, i.usePathname)() ?? '/').split('/').filter(Boolean))[0]) &&
              tW.includes(a)
                ? `/${t.slice(1).join('/')}`
                : e || '/',
            r = (0, o.c)('nav'),
            d = (function (e) {
              for (let t of tH)
                if (
                  (function (e, t) {
                    return [...t.items.map((e) => e.href), ...(t.extraPrefixes ?? [])].some((t) =>
                      tJ(e, t),
                    )
                  })(e, t)
                )
                  return t
              return null
            })(l)
          if (!d) return null
          let c = (e, t) => (e && r.has(e) ? r(e) : t),
            m = d.items
              .filter((e) => tJ(l, e.href) || (!!e.activePrefix && tJ(l, e.activePrefix)))
              .reduce((e, t) => (null === e || t.href.length > e.length ? t.href : e), null)
          return (0, s.jsx)('nav', {
            'aria-label': c(d.ariaLabelKey, d.ariaLabel),
            className:
              'flex shrink-0 overflow-x-auto border-b border-stroke-subtle bg-shell-panel px-4 py-2',
            children: (0, s.jsx)('div', {
              className: 'inline-flex items-center gap-1',
              children: d.items.map((e) => {
                let t = e.href === m,
                  a = c(e.labelKey, e.label)
                return t
                  ? (0, s.jsx)(
                      'span',
                      {
                        'aria-current': 'page',
                        className: 'text-body-sm font-semibold',
                        style: tQ,
                        children: a,
                      },
                      e.href,
                    )
                  : (0, s.jsx)(
                      n(),
                      {
                        href: e.href,
                        className: 'text-body-sm font-medium hover:text-foreground',
                        style: tZ,
                        children: a,
                      },
                      e.href,
                    )
              }),
            }),
          })
        }
        let t0 = [
          { href: '/agents', labelKey: 'market', shortKey: 'market', icon: d.A },
          { href: '/community', labelKey: 'aiHome', shortKey: 'aiHome', icon: c.A },
          { href: '/company', labelKey: 'company', shortKey: 'company', icon: m.A },
          { href: '/news', labelKey: 'news', shortKey: 'news', icon: p.A },
          { href: '/user/profile', labelKey: 'mine', shortKey: 'mine', icon: h.A },
        ]
        function t1({ item: e, label: t, active: a }) {
          let l = e.icon
          return (0, s.jsxs)(n(), {
            href: e.href,
            'aria-current': a ? 'page' : void 0,
            className:
              'flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-label transition-colors ' +
              (a
                ? 'bg-secondary text-foreground font-medium'
                : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'),
            children: [
              (0, s.jsx)(l, { className: 'h-5 w-5 shrink-0' }),
              (0, s.jsx)('span', { className: 'max-w-full truncate', children: t }),
            ],
          })
        }
        function t5() {
          let e = (0, o.c)('nav'),
            t = (0, i.usePathname)()
          return (0, s.jsx)('nav', {
            'aria-label': e('mainNav'),
            'data-testid': 'mobile-tab-bar',
            className:
              'border-border bg-shell-panel mt-2 grid shrink-0 grid-cols-6 gap-0.5 rounded-xl border p-0.5 min-[640px]:hidden',
            children: t0.map((a, r) => {
              var n
              return (0, s.jsxs)(
                l.Fragment,
                {
                  children: [
                    (0, s.jsx)(t1, {
                      item: a,
                      label: e(a.shortKey),
                      active: ('/community' === (n = a.href) ? ['/community', '/plaza'] : [n]).some(
                        (e) => t === e || t.startsWith(`${e}/`),
                      ),
                    }),
                    2 === r &&
                      (0, s.jsxs)(tq.$, {
                        variant: 'bare',
                        type: 'button',
                        onClick: () => b.useAiPanelStore.getState().openPanel(),
                        'aria-label': 'AI',
                        'data-testid': 'mobile-ai-button',
                        className:
                          'h-auto text-primary hover:bg-secondary/60 flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-label transition-colors',
                        children: [
                          (0, s.jsx)(x.A, { className: 'h-5 w-5 shrink-0' }),
                          (0, s.jsx)('span', { className: 'max-w-full truncate', children: 'AI' }),
                        ],
                      }),
                  ],
                },
                a.href,
              )
            }),
          })
        }
        function t2({ children: e }) {
          ;(0, u.n)((e) => e.isAuthenticated)
          let t = (0, i.usePathname)(),
            a = l.useRef(null)
          return (
            l.useLayoutEffect(() => {
              let e = a.current
              e && 0 !== e.scrollTop && (e.scrollTop = 0)
            }, [t]),
            (0, s.jsxs)('div', {
              className:
                'flex min-h-0 flex-1 flex-col pb-2 pr-2 pl-2 min-[640px]:pl-[var(--topbar-content-left)] cursor-default',
              children: [
                (0, s.jsx)('div', {
                  className:
                    'bg-shell-panel relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl cursor-default',
                  'data-workspace-card': !0,
                  children: (0, s.jsxs)('main', {
                    ref: a,
                    id: 'main',
                    tabIndex: -1,
                    className: 'no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto',
                    children: [(0, s.jsx)(w, {}), (0, s.jsx)(tF, {}), (0, s.jsx)(tX, {}), e],
                  }),
                }),
                (0, s.jsx)(t5, {}),
                (0, s.jsx)(E, {}),
              ],
            })
          )
        }
      },
      478021: (e, t, a) => {
        a.d(t, { HN: () => o, JK: () => d })
        var s = a(445301),
          l = a(160348),
          r = a(853231),
          n = a(365366)
        let i = 0,
          o = (0, s.v)((e) => ({
            errors: [],
            dropped: 0,
            pushError: (t) => {
              let a = ((i += 1), `err-${Date.now()}-${i}`),
                s = (0, l.r8t)(t, n.n.getState().locale)
              return (
                e((e) => {
                  let { items: t, dropped: l } = (0, r.C)(
                    e.errors,
                    { id: a, message: s, timestamp: Date.now() },
                    5,
                  )
                  return { errors: t, dropped: e.dropped + l }
                }),
                a
              )
            },
            clearError: (t) => e((e) => ({ errors: e.errors.filter((e) => e.id !== t) })),
            clearAll: () => e({ errors: [], dropped: 0 }),
          })),
          d = (e) => o.getState().pushError(e)
      },
      820025: (e, t, a) => {
        a.d(t, {
          Ab: () => C,
          CD: () => m,
          Fo: () => A,
          IM: () => j,
          Jv: () => _,
          K0: () => I,
          L_: () => J,
          M9: () => z,
          Nz: () => R,
          OE: () => y,
          Ol: () => Y,
          QW: () => U,
          R_: () => b,
          Rz: () => E,
          VI: () => k,
          Vd: () => f,
          Xu: () => d,
          YB: () => V,
          aR: () => S,
          bL: () => B,
          bR: () => h,
          cm: () => D,
          dw: () => H,
          eC: () => $,
          fM: () => p,
          i5: () => O,
          iC: () => F,
          jd: () => q,
          kD: () => T,
          kM: () => P,
          mX: () => c,
          nP: () => g,
          pY: () => x,
          r: () => w,
          tt: () => W,
          uD: () => N,
          uc: () => M,
          wB: () => L,
          yO: () => v,
          zA: () => K,
          zW: () => u,
        })
        var s = a(744909)
        let l = '/api/gen-apps',
          r = '/api/public/gen-apps',
          n = '/api/app-square'
        function i(e) {
          let t = new URLSearchParams()
          for (let [a, s] of Object.entries(e)) null != s && '' !== s && t.set(a, String(s))
          let a = t.toString()
          return a ? `?${a}` : ''
        }
        function o(e, t) {
          return {
            method: e,
            headers: { 'Content-Type': 'application/json' },
            body: void 0 === t ? void 0 : JSON.stringify(t),
          }
        }
        async function d(e = {}) {
          return (0, s.q$)(`${l}${i(e)}`)
        }
        async function c(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}`)
        }
        async function m(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/analytics`)
        }
        async function p(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}`, { method: 'DELETE' })
        }
        async function h(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/restore`, o('POST'))
        }
        async function x() {
          return (0, s.q$)(`${l}/trash`)
        }
        async function u(e, t) {
          let a = new FormData()
          a.append('file', t)
          let r = await (0, s.Zq)(`${l}/${encodeURIComponent(e)}/assets`, {
            method: 'POST',
            body: a,
          })
          if (!r.success) throw Error(r.error || '文件上传失败')
          return r.data
        }
        async function b(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}`, o('PATCH', t))
        }
        async function f(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/generate`, o('POST', { prompt: t }))
        }
        async function g(e, t = {}) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/publish`, o('POST', t))
        }
        async function y(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/rollback`, o('POST', { version: t }))
        }
        async function v(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/versions`)
        }
        async function j(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/collections`)
        }
        async function w(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/assets/${encodeURIComponent(t)}/url`)
        }
        async function N(e, t) {
          return (0, s.q$)(`${r}/${encodeURIComponent(e)}/assets/${encodeURIComponent(t)}/url`)
        }
        async function k(e, t = {}) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/records${i(t)}`)
        }
        async function $(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/records`, o('POST', t))
        }
        async function C(e, t, a) {
          return (0, s.q$)(
            `${l}/${encodeURIComponent(e)}/records/${encodeURIComponent(t)}`,
            o('PATCH', a),
          )
        }
        async function A(e, t, a) {
          return (0, s.q$)(
            `${l}/${encodeURIComponent(e)}/records/${encodeURIComponent(t)}/data`,
            o('PATCH', { data: a }),
          )
        }
        async function S(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/imports`, o('POST', t))
        }
        async function K(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/permissions`)
        }
        async function I(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/permissions`, o('PATCH', t))
        }
        async function P(e, t) {
          return (0, s.q$)(
            `${l}/${encodeURIComponent(e)}/permissions/${encodeURIComponent(t)}`,
            o('DELETE'),
          )
        }
        async function R(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/notify-configs`)
        }
        async function L(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/notify-configs`, o('POST', t))
        }
        async function E(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/notifications`)
        }
        async function M(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/external-requests`)
        }
        async function q(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/external-requests`, o('POST', t))
        }
        async function Y(e, t, a) {
          return (0, s.q$)(
            `${l}/${encodeURIComponent(e)}/external-requests/${encodeURIComponent(t)}/${a}`,
            o('POST'),
          )
        }
        async function T(e, t, a) {
          return (0, s.q$)(
            `${l}/${encodeURIComponent(e)}/external-requests/${encodeURIComponent(t)}/proxy`,
            o('POST', a),
          )
        }
        async function O(e, t) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/code-blocks`, o('POST', t))
        }
        async function z(e, t) {
          return (0, s.q$)(
            `${l}/${encodeURIComponent(e)}/code-blocks/${encodeURIComponent(t)}/compile`,
            o('POST'),
          )
        }
        async function U(e) {
          return (0, s.q$)(`${l}/${encodeURIComponent(e)}/code-blocks`)
        }
        async function _(e) {
          return (0, s.q$)(`${r}/${encodeURIComponent(e)}`)
        }
        async function D(e, t, a = {}) {
          return (0, s.q$)(`${r}/${encodeURIComponent(e)}/records/${encodeURIComponent(t)}${i(a)}`)
        }
        async function B(e, t, a) {
          return (0, s.q$)(
            `${r}/${encodeURIComponent(e)}/records/${encodeURIComponent(t)}`,
            o('POST', { data: a }),
          )
        }
        async function V(e, t, a, l) {
          return (0, s.q$)(
            `${r}/${encodeURIComponent(e)}/records/${encodeURIComponent(t)}/${encodeURIComponent(a)}`,
            o('PATCH', { data: l }),
          )
        }
        async function F(e = {}) {
          return (0, s.q$)(`${n}${i(e)}`)
        }
        async function H(e) {
          return (0, s.q$)(`${n}/${encodeURIComponent(e)}/favorite`, o('POST'))
        }
        async function W(e, t) {
          return (0, s.q$)(`${n}/${encodeURIComponent(e)}/report`, o('POST', { reason: t }))
        }
        async function J(e) {
          return (0, s.q$)(`${n}/authors/${encodeURIComponent(e)}`)
        }
      },
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [12393],
    {
      104362: (e, t, r) => {
        r.d(t, { T: () => f })
        var i = r(32649),
          s = r(446077),
          n = r(742815),
          o = r(606737)
        let a = { md: 'rounded-md' },
          l = { 12: 'px-3' },
          u = { sm: 'text-sm' },
          d = { 1: 'border' },
          f = s.forwardRef(({ className: e, ...t }, r) =>
            (0, i.jsx)('textarea', {
              ref: r,
              className: (0, n.cn)(
                'flex w-full bg-transparent py-2 shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:cursor-not-allowed disabled:opacity-50',
                a[o.$q],
                d[o.kM],
                l[o.xl],
                u[o.MV],
                'border-stroke-field',
                e,
              ),
              ...t,
            }),
          )
        f.displayName = 'Textarea'
      },
      606737: (e, t, r) => {
        r.d(t, { $q: () => n, IP: () => s, MV: () => a, kM: () => l, xl: () => o })
        var i = r(742815)
        let s = 36,
          n = 'md',
          o = i.kA.md,
          a = 'sm',
          l = 1
      },
      757236: (e, t, r) => {
        r.d(t, { p: () => c })
        var i = r(32649),
          s = r(446077),
          n = r(742815),
          o = r(606737)
        let a = { 36: 'h-9' },
          l = { md: 'rounded-md' },
          u = { 12: 'px-3' },
          d = { sm: 'text-sm' },
          f = { 1: 'border' },
          c = s.forwardRef(({ className: e, type: t, ...r }, s) =>
            (0, i.jsx)('input', {
              type: t,
              className: (0, n.cn)(
                'flex w-full bg-transparent py-1 shadow-elevation-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:cursor-not-allowed disabled:opacity-50',
                a[o.IP],
                l[o.$q],
                f[o.kM],
                u[o.xl],
                d[o.MV],
                'border-stroke-field',
                e,
              ),
              ref: s,
              ...r,
            }),
          )
        c.displayName = 'Input'
      },
      818178: (e, t, r) => {
        r.d(t, {
          AM: () => o,
          Cr: () => h,
          N1: () => m,
          QR: () => g,
          Su: () => d,
          TF: () => f,
          TW: () => p,
          U1: () => u,
          Zs: () => c,
          du: () => l,
          qV: () => a,
        })
        var i = r(744909)
        let s = { 'Content-Type': 'application/json' }
        function n(e, t) {
          return (0, i.q$)(e, { method: 'POST', headers: s, body: JSON.stringify(t) })
        }
        function o() {
          return (0, i.q$)('/api/v1/ai/sag2/status')
        }
        function a(e) {
          return n('/api/v1/ai/sag2/documents', e)
        }
        function l(e) {
          return (0, i.q$)('/api/v1/ai/sag2/documents', {
            method: 'DELETE',
            headers: s,
            body: JSON.stringify({ path: e }),
          })
        }
        function u(e, t = 1, r = 20, i = {}) {
          let s = { query: e, page: t, per_page: r }
          return (
            i.filters && (s.filters = i.filters),
            void 0 !== i.highlight && (s.highlight = i.highlight),
            n('/api/v1/ai/sag2/search', s)
          )
        }
        function d(e, t = {}) {
          return n('/api/v1/ai/sag2/retrieve', { query: e, ...t })
        }
        function f(e, t = [], r = 60) {
          return n('/api/v1/ai/sag2/fuse', { sag2_results: e, rag_sources: t, k: r })
        }
        function c() {
          return (0, i.q$)('/api/v1/ai/sag2/folders')
        }
        function p(e) {
          return n('/api/v1/ai/sag2/folders', e)
        }
        function h(e, t = !1) {
          return n('/api/v1/ai/sag2/folders/scan', { root: e ?? null, force: t })
        }
        function g(e) {
          return (0, i.q$)(`/api/v1/ai/sag2/folders?root=${encodeURIComponent(e)}`, {
            method: 'DELETE',
          })
        }
        function m(e, t, r = 30) {
          return n('/api/v1/ai/sag2/folders/watch', { root: e, enabled: t, interval_s: r })
        }
      },
      931612: (e, t, r) => {
        r.d(t, { K: () => n })
        var i = r(32649),
          s = r(446077)
        function n({ text: e, spans: t }) {
          let r = (0, s.useMemo)(() => {
            if (!t || 0 === t.length) return null
            let r = [],
              i = 0
            for (let [s, n] of t) {
              let t = Math.max(i, Math.min(s, e.length)),
                o = Math.max(t, Math.min(n, e.length))
              o <= t ||
                (t > i && r.push(e.slice(i, t)),
                r.push({ key: `${t}-${o}`, piece: e.slice(t, o) }),
                (i = o))
            }
            return (i < e.length && r.push(e.slice(i)), r)
          }, [e, t])
          return r
            ? (0, i.jsx)(i.Fragment, {
                children: r.map((e, t) =>
                  'string' == typeof e
                    ? (0, i.jsx)('span', { children: e }, `t${t}`)
                    : (0, i.jsx)(
                        'mark',
                        {
                          className: 'rounded bg-foreground px-0.5 text-background',
                          children: e.piece,
                        },
                        e.key,
                      ),
                ),
              })
            : (0, i.jsx)(i.Fragment, { children: e })
        }
      },
    },
  ])
}).call(self)
;(function () {
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [12076],
    {
      47556: (e, t, n) => {
        'use strict'
        n.d(t, { MasterPageBroadcaster: () => s })
        var r = n(446077),
          a = n(209503),
          l = n(468415),
          o = n(544816)
        function s() {
          let e = (0, a.usePathname)() ?? '/'
          return (
            (0, r.useEffect)(() => {
              ;(0, l.XT)(e)
              let t = !1,
                n = setTimeout(() => {
                  if (t) return
                  let n = (0, o.zT)(e)
                  ;(0, l.XT)(e, {
                    pageName: n.pageName,
                    heading: n.heading,
                    alert: n.alert,
                    entityId: n.entityId,
                    query: n.query,
                  })
                }, 400)
              return () => {
                ;((t = !0), clearTimeout(n))
              }
            }, [e]),
            null
          )
        }
      },
      68459: (e, t, n) => {
        'use strict'
        n.d(t, { GlobalSearchPalette: () => f })
        var r = n(32649),
          a = n(446077),
          l = n(209503),
          o = n(161469),
          s = n(818178),
          i = n(524566),
          u = n(931612),
          c = n(766231)
        let d = 'global-search-palette',
          h = {
            all: void 0,
            text: ['.md', '.txt', '.rst', '.log'],
            office: ['.pdf', '.docx', '.xlsx', '.epub', '.html'],
          }
        function f() {
          let e = (0, o.c)('sag2Lexical'),
            t = (0, l.useRouter)(),
            [n, f] = (0, a.useState)(!1),
            [p, m] = (0, a.useState)(''),
            [g, w] = (0, a.useState)('all'),
            [x, y] = (0, a.useState)([]),
            [b, v] = (0, a.useState)(0),
            [k, S] = (0, a.useState)(0),
            [j, N] = (0, a.useState)(!1),
            [C, T] = (0, a.useState)(''),
            $ = (0, a.useRef)(null)
          ;((0, a.useEffect)(() => {
            let e = (e) => {
              if ((e.metaKey || e.ctrlKey) && ('k' === e.key || 'K' === e.key)) {
                ;(e.preventDefault(), f((e) => !e))
                return
              }
              if ('Escape' === e.key) {
                if (!(0, i.K8)(d)) return
                f(!1)
              }
            }
            return (
              window.addEventListener('keydown', e),
              () => window.removeEventListener('keydown', e)
            )
          }, []),
            (0, a.useEffect)(() => {
              if (n) return ((0, i.BH)(d), () => (0, i.yK)(d))
            }, [n]),
            (0, a.useEffect)(() => {
              if (!n) return
              let e = window.setTimeout(() => $.current?.focus(), 0)
              return () => window.clearTimeout(e)
            }, [n]),
            (0, a.useEffect)(() => {
              n || (m(''), y([]), v(0), T(''), S(0))
            }, [n]),
            (0, a.useEffect)(() => {
              if (!n) return
              let e = p.trim()
              if (!e) {
                ;(y([]), v(0), T(''))
                return
              }
              let t = !1
              N(!0)
              let r = window.setTimeout(() => {
                let n = h[g] ? { ext: h[g] } : void 0
                ;(0, s.U1)(e, 1, 20, { filters: n, highlight: !0 })
                  .then((e) => {
                    t || (y(e.items ?? []), v(e.total_files ?? 0), T(''), S(0))
                  })
                  .catch((e) => {
                    t || (y([]), v(0), T(e instanceof Error ? e.message : String(e)))
                  })
                  .finally(() => {
                    t || N(!1)
                  })
              }, 220)
              return () => {
                ;((t = !0), window.clearTimeout(r))
              }
            }, [p, g, n]))
          let E = (0, a.useCallback)(
            (e) => {
              let n = e ?? x[k],
                r = new URLSearchParams()
              ;(p.trim() && r.set('q', p.trim()),
                n && r.set('path', n.path),
                f(!1),
                t.push(`/sag2${r.toString() ? `?${r.toString()}` : ''}`))
            },
            [k, x, p, t],
          )
          if (!n) return null
          let I = C || (j ? e('loading') : 0 === b ? e('globalSearchEmpty') : '')
          return (0, r.jsx)('div', {
            className:
              'fixed inset-0 z-popover flex items-start justify-center bg-foreground/25 p-4 pt-[12vh]',
            role: 'presentation',
            onMouseDown: (e) => {
              e.target === e.currentTarget && f(!1)
            },
            children: (0, r.jsxs)('div', {
              className:
                'flex w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-background shadow-elevation-xl',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': e('globalSearchTitle'),
              onKeyDown: (e) => {
                'ArrowDown' === e.key
                  ? (e.preventDefault(), S((e) => (x.length ? (e + 1) % x.length : 0)))
                  : 'ArrowUp' === e.key
                    ? (e.preventDefault(), S((e) => (x.length ? (e - 1 + x.length) % x.length : 0)))
                    : 'Enter' === e.key && (e.preventDefault(), E())
              },
              children: [
                (0, r.jsxs)('div', {
                  className: 'flex items-center gap-2 px-4',
                  children: [
                    (0, r.jsx)('input', {
                      ref: $,
                      value: p,
                      onChange: (e) => m(e.target.value),
                      placeholder: e('globalSearchPlaceholder'),
                      'aria-label': e('globalSearchPlaceholder'),
                      className:
                        'w-full border-0 bg-transparent px-4 py-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground',
                    }),
                    (0, r.jsx)('kbd', {
                      className:
                        'shrink-0 rounded border border-border px-1.5 py-0.5 text-size-badge text-muted-foreground',
                      children: 'ESC',
                    }),
                  ],
                }),
                (0, r.jsxs)('div', {
                  className: 'flex items-center gap-1.5 px-4 py-2',
                  children: [
                    ['all', 'text', 'office'].map((t) =>
                      (0, r.jsx)(
                        c.B,
                        {
                          type: 'button',
                          onClick: () => w(t),
                          className: `font-[weight:inherit] rounded-md px-2 py-0.5 text-label transition-colors ${g === t ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`,
                          children: e(`filter_${t}`),
                        },
                        t,
                      ),
                    ),
                    (0, r.jsx)('span', {
                      className: 'font-[weight:inherit] ml-auto text-label text-muted-foreground',
                      children: j ? e('loading') : `${b}`,
                    }),
                  ],
                }),
                (0, r.jsx)('div', {
                  className: 'max-h-[52vh] overflow-y-auto p-2',
                  role: 'listbox',
                  'aria-label': e('globalSearchTitle'),
                  children: I
                    ? (0, r.jsx)('p', {
                        className:
                          'font-[weight:inherit] px-3 py-6 text-center text-body text-muted-foreground',
                        children: I,
                      })
                    : x.map((e, t) =>
                        (0, r.jsxs)(
                          'button',
                          {
                            type: 'button',
                            role: 'option',
                            'aria-selected': t === k,
                            tabIndex: -1,
                            onMouseEnter: () => S(t),
                            onClick: () => E(e),
                            className: `flex cursor-pointer flex-col gap-1 rounded-md px-3 py-2.5 text-left transition-colors w-full ${t === k ? 'bg-muted' : 'hover:bg-muted/60'}`,
                            children: [
                              (0, r.jsxs)('div', {
                                className: 'flex items-baseline gap-2',
                                children: [
                                  (0, r.jsx)('span', {
                                    className: 'truncate text-body font-medium text-foreground',
                                    children: e.title || e.path,
                                  }),
                                  (0, r.jsx)('span', {
                                    className:
                                      'ml-auto shrink-0 text-size-caption text-muted-foreground',
                                    children: e.bm25.toFixed(2),
                                  }),
                                ],
                              }),
                              (0, r.jsx)('p', {
                                className:
                                  'font-[weight:inherit] line-clamp-2 text-label leading-relaxed text-muted-foreground',
                                children: (0, r.jsx)(u.K, { text: e.snippet, spans: e.highlights }),
                              }),
                              (0, r.jsx)('p', {
                                className: 'truncate text-size-caption text-muted-foreground',
                                children: e.path,
                              }),
                            ],
                          },
                          e.path,
                        ),
                      ),
                }),
                (0, r.jsxs)('div', {
                  className:
                    'flex items-center gap-3 px-4 py-2 text-size-caption text-muted-foreground',
                  children: [
                    (0, r.jsx)('span', { children: e('globalSearchHint') }),
                    (0, r.jsxs)('span', {
                      className: 'ml-auto',
                      children: [e('modelCalls'), ': 0'],
                    }),
                  ],
                }),
              ],
            }),
          })
        }
      },
      233705: (e, t, n) => {
        'use strict'
        n.d(t, { i: () => r.id })
        var r = n(649978)
      },
      245886: (e, t, n) => {
        ;(Promise.resolve().then(n.bind(n, 785885)),
          Promise.resolve().then(n.bind(n, 157481)),
          Promise.resolve().then(n.bind(n, 47556)),
          Promise.resolve().then(n.bind(n, 735509)),
          Promise.resolve().then(n.bind(n, 68459)))
      },
      291754: (e, t, n) => {
        'use strict'
        n.d(t, { S: () => d, k: () => h })
        var r = n(32649),
          a = n(446077),
          l = n(161469),
          o = n(710776),
          s = n(757236),
          i = n(190616),
          u = n(555990),
          c = n(664534)
        function d() {
          let e = (0, l.c)('common'),
            [t, n] = a.useState(null),
            o = a.useRef(t)
          o.current = t
          let s = a.useRef(e)
          s.current = e
          let i = a.useCallback(
              (e) =>
                new Promise((t) => {
                  n({ ...e, resolve: t })
                }),
              [],
            ),
            c = a.useCallback((e) => {
              let t = o.current
              ;(n(null), t?.resolve?.(e))
            }, [])
          return {
            confirm: i,
            ConfirmDialogRenderer: a.useMemo(
              () =>
                function () {
                  let e = o.current,
                    t = s.current
                  return e
                    ? (0, r.jsx)(u.T, {
                        open: !0,
                        title: e.title,
                        description: e.description,
                        confirmText: e.confirmText ?? t('confirm'),
                        cancelText: e.cancelText ?? t('cancel'),
                        variant: e.variant,
                        hideCancel: e.hideCancel,
                        onConfirm: () => c(!0),
                        onCancel: () => c(!1),
                      })
                    : null
                },
              [c],
            ),
          }
        }
        function h() {
          let e = (0, l.c)('common'),
            [t, n] = a.useState(null),
            [u, d] = a.useState(''),
            h = a.useRef(t)
          h.current = t
          let f = a.useRef(u)
          f.current = u
          let p = a.useRef(e)
          p.current = e
          let m = a.useCallback(
              (e) =>
                new Promise((t) => {
                  ;(n({ ...e, resolve: t }), d(e.defaultValue ?? ''))
                }),
              [],
            ),
            g = a.useCallback((e) => {
              let t = h.current
              ;(n(null), t?.resolve?.(e))
            }, [])
          return {
            prompt: m,
            PromptDialogRenderer: a.useMemo(
              () =>
                function () {
                  let e = h.current,
                    t = f.current,
                    n = p.current
                  return e
                    ? (0, r.jsx)(o.lG, {
                        open: !0,
                        onOpenChange: (e) => !e && g(null),
                        children: (0, r.jsxs)(o.Cf, {
                          className: c.t,
                          overlayClassName: c.w,
                          children: [
                            (0, r.jsxs)(o.c7, {
                              children: [
                                (0, r.jsx)(o.L3, { children: e.title }),
                                e.description
                                  ? (0, r.jsx)(o.rr, { children: e.description })
                                  : null,
                              ],
                            }),
                            (0, r.jsx)(s.p, {
                              value: t,
                              onChange: (e) => d(e.target.value),
                              placeholder: e.placeholder,
                              autoFocus: !0,
                              onKeyDown: (e) => {
                                'Enter' === e.key && g(t)
                              },
                            }),
                            (0, r.jsxs)(o.Es, {
                              children: [
                                (0, r.jsx)(i.$, {
                                  variant: 'ghost',
                                  onClick: () => g(null),
                                  children: e.cancelText ?? n('cancel'),
                                }),
                                (0, r.jsx)(i.$, {
                                  onClick: () => g(t),
                                  children: e.confirmText ?? n('confirm'),
                                }),
                              ],
                            }),
                          ],
                        }),
                      })
                    : null
                },
              [g],
            ),
          }
        }
      },
      468415: (e, t, n) => {
        'use strict'
        n.d(t, { XT: () => o, qK: () => s, y9: () => i })
        let r = 'ihui.master.page.v1',
          a = 'ihui.master.page.v1'
        function l(e) {
          var t, n
          return (
            !!e &&
            'object' == typeof e &&
            'string' == typeof e.pathname &&
            'number' == typeof e.at &&
            (void 0 === e.snapshot ||
              null === e.snapshot ||
              (!!(t = e.snapshot) &&
                'object' == typeof t &&
                'string' == typeof t.pageName &&
                (null === t.heading || 'string' == typeof t.heading) &&
                (null === t.alert || 'string' == typeof t.alert) &&
                (null === t.entityId || 'string' == typeof t.entityId) &&
                !!(n = t.query) &&
                'object' == typeof n &&
                Object.values(n).every((e) => 'string' == typeof e)))
          )
        }
        function o(e, t) {
          let n = { pathname: e, at: Date.now() }
          t && (n.snapshot = t)
          try {
            window.localStorage.setItem(a, JSON.stringify(n))
          } catch {}
          try {
            let e = new BroadcastChannel(r)
            ;(e.postMessage(n), e.close())
          } catch {}
        }
        function s() {
          try {
            let e = window.localStorage.getItem(a)
            if (!e) return null
            let t = JSON.parse(e)
            return l(t) ? t : null
          } catch {
            return null
          }
        }
        function i(e) {
          let t = !1,
            n = null,
            o = (n) => {
              t || e(n)
            }
          try {
            ;(n = new BroadcastChannel(r)).onmessage = (e) => {
              l(e.data) && o(e.data)
            }
          } catch {
            n = null
          }
          let s = (e) => {
            if (e.key === a && e.newValue)
              try {
                let t = JSON.parse(e.newValue)
                l(t) && o(t)
              } catch {}
          }
          return (
            window.addEventListener('storage', s),
            () => {
              ;((t = !0),
                window.removeEventListener('storage', s),
                n && ((n.onmessage = null), n.close()))
            }
          )
        }
      },
      544816: (e, t, n) => {
        'use strict'
        n.d(t, { Nm: () => s, zT: () => o, Mn: () => r.Mn, qJ: () => r.qJ })
        var r = n(313423)
        let a = new Set([
          'token',
          'access_token',
          'refresh_token',
          'id_token',
          'code',
          'secret',
          'password',
          'passwd',
          'pwd',
          'auth',
          'authorization',
          'key',
          'apikey',
          'api_key',
          'signature',
          'sig',
          'session',
          'sessionid',
          'ticket',
        ])
        function l(e, t) {
          let n = e.replace(/\s+/g, ' ').trim()
          return n.length <= t ? n : `${n.slice(0, t)}…`
        }
        function o(e, t, n) {
          let o,
            s = t ?? ('u' > typeof document ? document : void 0),
            i = n ?? window.location.search,
            { heading: u, alert: c } = (function (e) {
              if (!e) return { heading: null, alert: null }
              let t = e.querySelector('main h1')?.textContent ?? e.querySelector('h1')?.textContent,
                n = t ? l(t, 120) : null,
                r = e.querySelector('[role="alert"], [data-ai-error]')
              return { heading: n || null, alert: r?.textContent ? l(r.textContent, 300) : null }
            })(s)
          return {
            pathname: e.split('?')[0] ?? e,
            pageName: (0, r.qJ)(e),
            heading: u,
            alert: c,
            entityId: (0, r.Mn)(e),
            query:
              ((o = {}),
              i &&
                new URLSearchParams(i.startsWith('?') ? i : `?${i}`).forEach((e, t) => {
                  a.has(t.toLowerCase()) || (e && (o[t] = l(e, 80)))
                }),
              o),
            capturedAt: new Date().toISOString(),
          }
        }
        function s(e) {
          return (function (e) {
            let t = [
              e.pathname
                ? `你现在和我一起在「${e.pageName}」页面(${e.pathname})。`
                : `你现在和我一起在「${e.pageName}」页面。`,
            ]
            ;(e.heading && t.push(`页面标题:${e.heading}`),
              e.entityId &&
                t.push(`当前页面记录 ID:${e.entityId}(要查这条记录就直接用它,不要另问我 ID)`))
            let n = Object.keys(e.query ?? {})
            if (n.length > 0) {
              let r = n.map((t) => `${t}=${e.query?.[t] ?? ''}`).join('、')
              t.push(`当前筛选/查询:${r}`)
            }
            return (
              e.alert && t.push(`页面上正在显示的提示或错误:${e.alert}`),
              t.push(
                '',
                '请先用一两句话说明你判断这个页面是做什么的、我此刻最可能想完成什么;然后给我最多 3 步可执行的操作建议(每一步写清点哪里/填什么)。',
                '如果结论依赖页面里的真实数据(订单、任务、设备、用量等),请调用对应工具去查,不要凭页面名字猜;查不到就直说查不到。',
              ),
              t.join('\n')
            )
          })({
            pageName: e.pageName,
            pathname: e.pathname,
            heading: e.heading,
            entityId: e.entityId,
            alert: e.alert,
            query: e.query,
          })
        }
      },
      664534: (e, t, n) => {
        'use strict'
        n.d(t, { t: () => r, w: () => a })
        let r = 'z-[2300]',
          a = 'z-[2250]'
      },
      735509: (e, t, n) => {
        'use strict'
        n.d(t, { AutoHostStandby: () => i })
        var r = n(446077),
          a = n(208742),
          l = n(370538),
          o = n(856044)
        let s = 'ihui.remote.deviceId'
        function i() {
          return (
            r.useEffect(() => {
              if (
                ((document.documentElement.dataset.autoHostStandby = (0, o.KwR)()
                  ? 'tauri'
                  : 'browser'),
                !(0, o.KwR)())
              )
                return
              let e = !1,
                t = 0,
                n = 0,
                r = async () => {
                  try {
                    let e = await (0, a.invoke)(l.y.remoteTransportStatus)
                    if (e?.connected) n = 0
                    else {
                      let e = await fetch('/ws/ticket', {
                          method: 'POST',
                          credentials: 'include',
                          headers: {
                            'X-Requested-With': 'XMLHttpRequest',
                            'content-type': 'application/json',
                          },
                        }),
                        t = await e.json().catch(() => null),
                        r = t?.data?.wsToken
                      if (r) {
                        let e = (function () {
                            let e = ''
                            try {
                              ;(e = window.localStorage.getItem(s) ?? '') ||
                                ((e = window.crypto?.randomUUID?.() ?? `dev-${Date.now()}`),
                                window.localStorage.setItem(s, e))
                            } catch {
                              e = `dev-${Date.now()}`
                            }
                            let t = navigator.platform || 'windows',
                              n = t.includes('Win')
                            return {
                              id: e,
                              name: `${n ? 'Windows' : t} 桌面`,
                              platform: n ? 'windows' : t.toLowerCase(),
                              width: window.screen?.width ?? 0,
                              height: window.screen?.height ?? 0,
                            }
                          })(),
                          t = new URLSearchParams({
                            role: 'host',
                            token: r,
                            deviceId: e.id,
                            name: e.name,
                            platform: e.platform,
                            width: String(e.width),
                            height: String(e.height),
                          })
                        ;(await (0, a.invoke)(l.y.remoteTransportConnect, {
                          url: `${(function () {
                            let e = 'https://api.aizhs.top'
                            if (e)
                              return e
                                .replace(/\/$/, '')
                                .replace(/^http:/, 'ws:')
                                .replace(/^https:/, 'wss:')
                            let { protocol: t, hostname: n, port: r, host: a } = window.location,
                              l = 'https:' === t ? 'wss' : 'ws'
                            return '3000' === r ? `${l}://${n}:8080` : `${l}://${a}`
                          })()}/ws/remote?${t.toString()}`,
                        }),
                          (n = 0))
                      } else n += 1
                    }
                  } catch {
                    n += 1
                  }
                  if (e) return
                  let o = n ? Math.min(6e4, 5e3 * n) : 15e3
                  t = window.setTimeout(r, o)
                }
              return (
                (t = window.setTimeout(r, 1500)),
                () => {
                  ;((e = !0), window.clearTimeout(t))
                }
              )
            }, []),
            null
          )
        }
      },
      785885: (e, t, n) => {
        'use strict'
        n.d(t, { SkipToMainLink: () => l })
        var r = n(32649),
          a = n(161469)
        function l() {
          let e = (0, a.c)('common')
          return (0, r.jsx)('a', {
            href: '#main',
            className:
              'sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-popover focus:rounded focus:bg-background focus:px-4 focus:py-2 focus:shadow-elevation-md',
            children: e('skipToMain'),
          })
        }
      },
      878942: (e, t, n) => {
        'use strict'
        n.d(t, { R: () => o })
        var r = n(446077),
          a = n(233287),
          l = n(715478)
        function o() {
          let { ready: e } = (0, l.iq)(),
            t = (0, a.n)((e) => e.isAuthenticated),
            [n, o] = r.useState(!1)
          r.useEffect(() => o(!0), [])
          let s = n && e
          return { ready: s, allow: s && t }
        }
      },
      915842: (e, t, n) => {
        'use strict'
        n.d(t, { m: () => h })
        var r = n(32649),
          a = n(446077),
          l = n(742815),
          o = n(606737)
        let s = { 36: 'h-9' },
          i = { md: 'rounded-md' },
          u = { 12: 'px-3' },
          c = { sm: 'text-sm' },
          d = { 1: 'border' },
          h = a.forwardRef(({ className: e, children: t, ...n }, a) =>
            (0, r.jsx)('select', {
              ref: a,
              className: (0, l.cn)(
                'flex w-full cursor-pointer bg-transparent py-1 shadow-elevation-sm transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:cursor-not-allowed disabled:opacity-50',
                s[o.IP],
                i[o.$q],
                d[o.kM],
                u[o.xl],
                c[o.MV],
                'border-stroke-field',
                e,
              ),
              ...n,
              children: t,
            }),
          )
        h.displayName = 'NativeSelect'
      },
    },
    (e) => {
      ;(e.O(
        0,
        [
          37937, 56262, 61469, 14187, 21865, 6236, 98946, 12977, 65741, 76844, 4242, 63247, 42353,
          42815, 49978, 1375, 14007, 60348, 9020, 39724, 33287, 15478, 57481, 12393, 30127, 64910,
          77358,
        ],
        () => e((e.s = 245886)),
      ),
        (_N_E = e.O()))
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [24518],
    {
      32939: (e, t, r) => {
        r.d(t, { T: () => a, a: () => o })
        var l = r(446077)
        let n = (0, l.createContext)({})
        function o({
          children: e,
          size: t,
          color: r,
          strokeWidth: a,
          absoluteStrokeWidth: i,
          className: s,
        }) {
          let u = (0, l.useMemo)(
            () => ({ size: t, color: r, strokeWidth: a, absoluteStrokeWidth: i, className: s }),
            [t, r, a, i, s],
          )
          return (0, l.createElement)(n.Provider, { value: u }, e)
        }
        let a = () => (0, l.useContext)(n)
      },
      174878: (e, t, r) => {
        r.d(t, { A: () => i })
        var l = r(446077),
          n = r(750091)
        let o = (e) => {
          let t = e.replace(/^([A-Z])|[\s-_]+(\w)/g, (e, t, r) =>
            r ? r.toUpperCase() : t.toLowerCase(),
          )
          return t.charAt(0).toUpperCase() + t.slice(1)
        }
        var a = r(658595)
        let i = (e, t) => {
          let r = (0, l.forwardRef)(({ className: r, ...i }, s) =>
            (0, l.createElement)(a.default, {
              ref: s,
              iconNode: t,
              className: (0, n.z)(
                `lucide-${o(e)
                  .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
                  .toLowerCase()}`,
                `lucide-${e}`,
                r,
              ),
              ...i,
            }),
          )
          return ((r.displayName = o(e)), r)
        }
      },
      199689: (e, t, r) => {
        r.d(t, { y: () => n })
        let l = (e) => {
            let t,
              r = new Set(),
              l = (e, l) => {
                let n = 'function' == typeof e ? e(t) : e
                if (!Object.is(n, t)) {
                  let e = t
                  ;((t = (null != l ? l : 'object' != typeof n || null === n)
                    ? n
                    : Object.assign({}, t, n)),
                    r.forEach((r) => r(t, e)))
                }
              },
              n = () => t,
              o = {
                setState: l,
                getState: n,
                getInitialState: () => a,
                subscribe: (e) => (r.add(e), () => r.delete(e)),
              },
              a = (t = e(l, n, o))
            return o
          },
          n = (e) => (e ? l(e) : l)
      },
      209503: (e, t, r) => {
        var l = r(34311)
        ;(r.o(l, 'useParams') &&
          r.d(t, {
            useParams: function () {
              return l.useParams
            },
          }),
          r.o(l, 'usePathname') &&
            r.d(t, {
              usePathname: function () {
                return l.usePathname
              },
            }),
          r.o(l, 'useRouter') &&
            r.d(t, {
              useRouter: function () {
                return l.useRouter
              },
            }),
          r.o(l, 'useSearchParams') &&
            r.d(t, {
              useSearchParams: function () {
                return l.useSearchParams
              },
            }))
      },
      348351: (e, t, r) => {
        r.d(t, { s: () => s })
        var l = r(446077),
          n = Object.defineProperty,
          o = (e, t) => n(e, 'name', { value: t, configurable: !0 })
        function a(e, t) {
          if ('function' == typeof e) return e(t)
          null != e && (e.current = t)
        }
        function i(...e) {
          return (t) => {
            let r = !1,
              l = e.map((e) => {
                let l = a(e, t)
                return (r || 'function' != typeof l || (r = !0), l)
              })
            if (r)
              return () => {
                for (let t = 0; t < l.length; t++) {
                  let r = l[t]
                  'function' == typeof r ? r() : a(e[t], null)
                }
              }
          }
        }
        function s(...e) {
          return l.useCallback(i(...e), e)
        }
        ;(o(a, 'setRef'), o(i, 'composeRefs'), o(s, 'useComposedRefs'))
      },
      445301: (e, t, r) => {
        r.d(t, { P: () => a, v: () => s })
        var l = r(446077),
          n = r(199689)
        let o = (e) => e
        function a(e, t = o) {
          let r = l.useSyncExternalStore(
            e.subscribe,
            l.useCallback(() => t(e.getState()), [e, t]),
            l.useCallback(() => t(e.getInitialState()), [e, t]),
          )
          return (l.useDebugValue(r), r)
        }
        let i = (e) => {
            let t = (0, n.y)(e),
              r = (e) => a(t, e)
            return (Object.assign(r, t), r)
          },
          s = (e) => (e ? i(e) : i)
      },
      658595: (e, t, r) => {
        r.d(t, { default: () => i })
        var l = r(446077),
          n = {
            xmlns: 'http://www.w3.org/2000/svg',
            width: 24,
            height: 24,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          },
          o = r(750091),
          a = r(32939)
        let i = (0, l.forwardRef)(
          (
            {
              color: e,
              size: t,
              strokeWidth: r,
              absoluteStrokeWidth: i,
              className: s = '',
              children: u,
              iconNode: c,
              ...d
            },
            f,
          ) => {
            let {
                size: p = 24,
                strokeWidth: h = 2,
                absoluteStrokeWidth: m = !1,
                color: y = 'currentColor',
                className: b = '',
              } = (0, a.T)() ?? {},
              v = (i ?? m) ? (24 * Number(r ?? h)) / Number(t ?? p) : (r ?? h)
            return (0, l.createElement)(
              'svg',
              {
                ref: f,
                ...n,
                width: t ?? p ?? n.width,
                height: t ?? p ?? n.height,
                stroke: e ?? y,
                strokeWidth: v,
                className: (0, o.z)('lucide', b, s),
                ...(!u &&
                  !((e) => {
                    for (let t in e)
                      if (t.startsWith('aria-') || 'role' === t || 'title' === t) return !0
                    return !1
                  })(d) && { 'aria-hidden': 'true' }),
                ...d,
              },
              [...c.map(([e, t]) => (0, l.createElement)(e, t)), ...(Array.isArray(u) ? u : [u])],
            )
          },
        )
      },
      667351: (e, t, r) => {
        r.d(t, { DX: () => u, Dc: () => d, TL: () => s })
        var l,
          n = r(446077),
          o = r(348351),
          a = Object.defineProperty,
          i = (e, t) => a(e, 'name', { value: t, configurable: !0 })
        function s(e) {
          let t = n.forwardRef((t, r) => {
            let { children: l, ...a } = t,
              i = null,
              s = !1,
              u = []
            ;(b(l) && 'function' == typeof k && (l = k(l._payload)),
              n.Children.forEach(l, (e) => {
                if (m(e)) {
                  s = !0
                  let t = 'child' in e.props ? e.props.child : e.props.children
                  ;(b(t) && 'function' == typeof k && (t = k(t._payload)),
                    (i = f(e, t)),
                    u.push(i?.props?.children))
                } else u.push(e)
              }),
              i
                ? (i = n.cloneElement(i, void 0, u))
                : !s && 1 === n.Children.count(l) && n.isValidElement(l) && (i = l))
            let c = i ? h(i) : void 0,
              d = (0, o.s)(r, c)
            if (!i) {
              if (l || 0 === l) throw Error(s ? S(e) : g(e))
              return l
            }
            let y = p(a, i.props ?? {})
            return (i.type !== n.Fragment && (y.ref = r ? d : c), n.cloneElement(i, y))
          })
          return ((t.displayName = `${e}.Slot`), t)
        }
        i(s, 'createSlot')
        var u = s('Slot'),
          c = Symbol.for('radix.slottable')
        function d(e) {
          let t = i((e) => ('child' in e ? e.children(e.child) : e.children), 'Slottable')
          return ((t.displayName = `${e}.Slottable`), (t.__radixId = c), t)
        }
        i(d, 'createSlottable')
        var f = i((e, t) => {
          if ('child' in e.props) {
            let t = e.props.child
            return n.isValidElement(t)
              ? n.cloneElement(t, void 0, e.props.children(t.props.children))
              : null
          }
          return n.isValidElement(t) ? t : null
        }, 'getSlottableElementFromSlottable')
        function p(e, t) {
          let r = { ...t }
          for (let l in t) {
            let n = e[l],
              o = t[l]
            ;/^on[A-Z]/.test(l)
              ? n && o
                ? (r[l] = (...e) => {
                    let t = o(...e)
                    return (n(...e), t)
                  })
                : n && (r[l] = n)
              : 'style' === l
                ? (r[l] = { ...n, ...o })
                : 'className' === l && (r[l] = [n, o].filter(Boolean).join(' '))
          }
          return { ...e, ...r }
        }
        function h(e) {
          let t = Object.getOwnPropertyDescriptor(e.props, 'ref')?.get,
            r = t && 'isReactWarning' in t && t.isReactWarning
          return r
            ? e.ref
            : (r =
                  (t = Object.getOwnPropertyDescriptor(e, 'ref')?.get) &&
                  'isReactWarning' in t &&
                  t.isReactWarning)
              ? e.props.ref
              : e.props.ref || e.ref
        }
        function m(e) {
          return (
            n.isValidElement(e) &&
            'function' == typeof e.type &&
            '__radixId' in e.type &&
            e.type.__radixId === c
          )
        }
        ;(i(p, 'mergeProps'), i(h, 'getElementRef'), i(m, 'isSlottable'))
        var y = Symbol.for('react.lazy')
        function b(e) {
          return (
            null != e &&
            'object' == typeof e &&
            '$$typeof' in e &&
            e.$$typeof === y &&
            '_payload' in e &&
            v(e._payload)
          )
        }
        function v(e) {
          return 'object' == typeof e && null !== e && 'then' in e
        }
        ;(i(b, 'isLazyComponent'), i(v, 'isPromiseLike'))
        var g = i(
            (e) =>
              `${e} failed to slot onto its children. Expected a single React element child or \`Slottable\`.`,
            'createSlotError',
          ),
          S = i(
            (e) =>
              `${e} failed to slot onto its \`Slottable\`. Expected \`Slottable\` to receive a single React element child.`,
            'createSlottableError',
          ),
          k = (l || (l = r.t(n, 2)))[' use '.trim().toString()]
      },
      750091: (e, t, r) => {
        r.d(t, { z: () => l })
        let l = (...e) =>
          e
            .filter((e, t, r) => !!e && '' !== e.trim() && r.indexOf(e) === t)
            .join(' ')
            .trim()
      },
      772545: (e, t, r) => {
        r.d(t, { F: () => a })
        var l = r(65129)
        let n = (e) => ('boolean' == typeof e ? `${e}` : 0 === e ? '0' : e),
          o = l.$,
          a = (e, t) => (r) => {
            var l
            if ((null == t ? void 0 : t.variants) == null)
              return o(e, null == r ? void 0 : r.class, null == r ? void 0 : r.className)
            let { variants: a, defaultVariants: i } = t,
              s = Object.keys(a).map((e) => {
                let t = null == r ? void 0 : r[e],
                  l = null == i ? void 0 : i[e]
                if (null === t) return null
                let o = n(t) || n(l)
                return a[e][o]
              }),
              u =
                r &&
                Object.entries(r).reduce((e, t) => {
                  let [r, l] = t
                  return (void 0 === l || (e[r] = l), e)
                }, {})
            return o(
              e,
              s,
              null == t || null == (l = t.compoundVariants)
                ? void 0
                : l.reduce((e, t) => {
                    let { class: r, className: l, ...n } = t
                    return Object.entries(n).every((e) => {
                      let [t, r] = e
                      return Array.isArray(r)
                        ? r.includes({ ...i, ...u }[t])
                        : { ...i, ...u }[t] === r
                    })
                      ? [...e, r, l]
                      : e
                  }, []),
              null == r ? void 0 : r.class,
              null == r ? void 0 : r.className,
            )
          }
      },
      832333: (e, t, r) => {
        r.d(t, { A: () => l })
        let l = (0, r(174878).A)('refresh-cw', [
          ['path', { d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8', key: 'v9h5vc' }],
          ['path', { d: 'M21 3v5h-5', key: '1q7to0' }],
          ['path', { d: 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16', key: '3uifl3' }],
          ['path', { d: 'M8 16H3v5', key: '1cv678' }],
        ])
      },
      915724: (e, t, r) => {
        r.d(t, { A: () => l })
        let l = (0, r(174878).A)('circle-alert', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['line', { x1: '12', x2: '12', y1: '8', y2: '12', key: '1pkeuh' }],
          ['line', { x1: '12', x2: '12.01', y1: '16', y2: '16', key: '4dfq90' }],
        ])
      },
    },
  ])
}).call(self)
;(function () {
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [35956],
    {
      190616: (e, t, s) => {
        'use strict'
        s.d(t, { $: () => l })
        var n = s(32649),
          r = s(446077),
          o = s(667351),
          a = s(772545),
          i = s(742815)
        let d = (0, a.F)(
            `inline-flex ${i._} gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0`,
            {
              variants: {
                variant: {
                  ...i.is,
                  default: `${i.is.default} shadow hover:bg-cta/90`,
                  destructive: `${i.is.destructive} shadow-elevation-sm hover:bg-destructive/90`,
                  outline: `${i.is.outline} shadow-elevation-sm hover:bg-accent hover:text-accent-foreground`,
                  ghost: `${i.is.ghost} hover:bg-accent hover:text-accent-foreground`,
                  bare: 'bg-transparent text-foreground font-normal text-[length:inherit] whitespace-normal',
                  'icon-muted':
                    'shrink-0 bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  secondary:
                    'bg-secondary text-secondary-foreground shadow-elevation-sm hover:bg-secondary/80',
                  link: 'text-primary underline-offset-4 hover:underline',
                  success:
                    'bg-success text-success-foreground shadow-elevation-sm hover:bg-success/90',
                  warning:
                    'bg-warning text-warning-foreground shadow-elevation-sm hover:bg-warning/90',
                  'brand-ai':
                    'bg-brand-ai text-brand-ai-foreground shadow-elevation-sm hover:bg-brand-ai/90',
                  send: 'bg-cta text-cta-foreground hover:bg-cta/90 rounded-md px-4 py-2',
                },
                size: {
                  ...i.H5,
                  sm: `${i.H5.sm} rounded-md text-xs`,
                  lg: `${i.H5.lg} rounded-md`,
                  '2xs': 'h-6 rounded-md px-2 text-xs font-normal',
                  xs: 'h-7 rounded-md px-3 text-xs',
                  default: 'h-9 px-4 py-2',
                  'icon-2xs': i.eg['2xs'].box,
                  'icon-3xs': `${i.eg['3xs'].box} ${i.eg['3xs'].svg}`,
                  'icon-xs': i.z8,
                  'icon-sm': i.z8,
                  icon: i.z8,
                  'icon-lg': i.eg.lg.box,
                  'icon-xl': `${i.eg.xl.box} ${i.eg.xl.svg}`,
                },
              },
              defaultVariants: { variant: 'default', size: 'default' },
            },
          ),
          l = r.forwardRef(
            (
              {
                className: e,
                variant: t,
                size: s,
                asChild: a = !1,
                type: l = 'button',
                children: c,
                ...u
              },
              x,
            ) => {
              let g = a ? o.DX : 'button'
              return (0, n.jsx)(g, {
                className: (0, i.cn)(d({ variant: t, size: s, className: e })),
                ref: x,
                ...(a ? {} : { type: l }),
                ...u,
                children: a
                  ? c
                  : r.Children.map(c, (e) =>
                      'string' == typeof e || 'number' == typeof e
                        ? (0, n.jsx)('span', { children: e })
                        : e,
                    ),
              })
            },
          )
        l.displayName = 'Button'
      },
      503304: (e, t, s) => {
        'use strict'
        s.d(t, { lx: () => a, uw: () => d, xT: () => i })
        var n = s(446077),
          r = s(209503),
          o = s(445301)
        let a = (0, o.v)((e) => ({
            pending: !1,
            start: () => e({ pending: !0 }),
            end: () => e({ pending: !1 }),
          })),
          i = (0, o.v)((e) => ({
            href: null,
            set: (t) => e({ href: t }),
            clear: () => e((e) => (null === e.href ? e : { href: null })),
          }))
        function d() {
          let e = (0, r.useRouter)(),
            t = (0, r.usePathname)(),
            s = a((e) => e.start)
          return n.useCallback(
            (n) => {
              ;(n !== t && s(), e.push(n))
            },
            [e, t, s],
          )
        }
      },
      733613: (e, t, s) => {
        'use strict'
        ;(s.r(t), s.d(t, { default: () => c }))
        var n = s(32649),
          r = s(446077),
          o = s(915724),
          a = s(832333),
          i = s(161469),
          d = s(190616),
          l = s(503304)
        function c({ error: e, reset: t }) {
          let s = (0, i.c)('common')
          return (
            (0, r.useEffect)(() => {
              ;(console.error('[main-route-error]', e), l.lx.getState().end())
            }, [e]),
            (0, n.jsxs)('div', {
              className:
                'flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto p-3 text-center',
              children: [
                (0, n.jsx)(o.A, { className: 'h-12 w-12 text-destructive' }),
                (0, n.jsxs)('div', {
                  className: 'space-y-1',
                  children: [
                    (0, n.jsx)('h1', {
                      className: 'text-heading font-semibold',
                      children: s('errorTitle'),
                    }),
                    (0, n.jsx)('p', {
                      className: 'text-body text-muted-foreground',
                      children: s('errorDescription'),
                    }),
                  ],
                }),
                (0, n.jsxs)(d.$, {
                  onClick: t,
                  children: [(0, n.jsx)(a.A, { className: 'h-4 w-4' }), s('retry')],
                }),
              ],
            })
          )
        }
      },
      867637: (e, t, s) => {
        Promise.resolve().then(s.bind(s, 733613))
      },
    },
    (e) => {
      ;(e.O(0, [37937, 61469, 24518, 42815, 30127, 64910, 77358], () => e((e.s = 867637))),
        (_N_E = e.O()))
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [2088, 6455, 28836],
    {
      11777: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-code', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['path', { d: 'M10 12.5 8 15l2 2.5', key: '1tg20x' }],
          ['path', { d: 'm14 12.5 2 2.5-2 2.5', key: 'yinavb' }],
        ])
      },
      12542: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('circle-play', [
          [
            'path',
            {
              d: 'M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z',
              key: 'kmsa83',
            },
          ],
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
        ])
      },
      22449: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('terminal', [
          ['path', { d: 'M12 19h8', key: 'baeox8' }],
          ['path', { d: 'm4 17 6-6-6-6', key: '1yngyt' }],
        ])
      },
      27470: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('message-circle-question-mark', [
          [
            'path',
            {
              d: 'M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719',
              key: '1sd12s',
            },
          ],
          ['path', { d: 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', key: '1u773s' }],
          ['path', { d: 'M12 17h.01', key: 'p32p05' }],
        ])
      },
      29059: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shield-alert', [
          [
            'path',
            {
              d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
              key: 'oel41y',
            },
          ],
          ['path', { d: 'M12 8v4', key: '1got3b' }],
          ['path', { d: 'M12 16h.01', key: '1drbdi' }],
        ])
      },
      37281: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('tag', [
          [
            'path',
            {
              d: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
              key: 'vktsd0',
            },
          ],
          ['circle', { cx: '7.5', cy: '7.5', r: '.5', fill: 'currentColor', key: 'kqv944' }],
        ])
      },
      119986: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('database', [
          ['ellipse', { cx: '12', cy: '5', rx: '9', ry: '3', key: 'msslwz' }],
          ['path', { d: 'M3 5V19A9 3 0 0 0 21 19V5', key: '1wlel7' }],
          ['path', { d: 'M3 12A9 3 0 0 0 21 12', key: 'mv7ke4' }],
        ])
      },
      174731: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('flag', [
          [
            'path',
            {
              d: 'M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528',
              key: '1jaruq',
            },
          ],
        ])
      },
      175874: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('code', [
          ['path', { d: 'm16 18 6-6-6-6', key: 'eg8j8' }],
          ['path', { d: 'm8 6-6 6 6 6', key: 'ppft3o' }],
        ])
      },
      177499: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('credit-card', [
          ['rect', { width: '20', height: '14', x: '2', y: '5', rx: '2', key: 'ynyp8z' }],
          ['line', { x1: '2', x2: '22', y1: '10', y2: '10', key: '1b3vmo' }],
        ])
      },
      184638: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('clipboard-list', [
          ['rect', { width: '8', height: '4', x: '8', y: '2', rx: '1', ry: '1', key: 'tgr4d6' }],
          [
            'path',
            {
              d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2',
              key: '116196',
            },
          ],
          ['path', { d: 'M12 11h4', key: '1jrz19' }],
          ['path', { d: 'M12 16h4', key: 'n85exb' }],
          ['path', { d: 'M8 11h.01', key: '1dfujw' }],
          ['path', { d: 'M8 16h.01', key: '18s6g9' }],
        ])
      },
      203996: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('zap', [
          [
            'path',
            {
              d: 'M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z',
              key: '1v7up4',
            },
          ],
        ])
      },
      216187: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('clock', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['path', { d: 'M12 6v6l4 2', key: 'mmk7yg' }],
        ])
      },
      216428: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('newspaper', [
          ['path', { d: 'M15 18h-5', key: '95g1m2' }],
          ['path', { d: 'M18 14h-8', key: 'sponae' }],
          [
            'path',
            {
              d: 'M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2',
              key: '39pd36',
            },
          ],
          ['rect', { width: '8', height: '4', x: '10', y: '6', rx: '1', key: 'aywv1n' }],
        ])
      },
      228795: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('cpu', [
          ['path', { d: 'M12 20v2', key: '1lh1kg' }],
          ['path', { d: 'M12 2v2', key: 'tus03m' }],
          ['path', { d: 'M17 20v2', key: '1rnc9c' }],
          ['path', { d: 'M17 2v2', key: '11trls' }],
          ['path', { d: 'M2 12h2', key: '1t8f8n' }],
          ['path', { d: 'M2 17h2', key: '7oei6x' }],
          ['path', { d: 'M2 7h2', key: 'asdhe0' }],
          ['path', { d: 'M20 12h2', key: '1q8mjw' }],
          ['path', { d: 'M20 17h2', key: '1fpfkl' }],
          ['path', { d: 'M20 7h2', key: '1o8tra' }],
          ['path', { d: 'M7 20v2', key: '4gnj0m' }],
          ['path', { d: 'M7 2v2', key: '1i4yhu' }],
          ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '2', key: '1vbyd7' }],
          ['rect', { x: '8', y: '8', width: '8', height: '8', rx: '1', key: 'z9xiuo' }],
        ])
      },
      268924: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('folder-open', [
          [
            'path',
            {
              d: 'm6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2',
              key: 'usdka0',
            },
          ],
        ])
      },
      294153: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('users', [
          ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', key: '1yyitq' }],
          ['path', { d: 'M16 3.128a4 4 0 0 1 0 7.744', key: '16gr8j' }],
          ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87', key: 'kshegd' }],
          ['circle', { cx: '9', cy: '7', r: '4', key: 'nufk8' }],
        ])
      },
      303641: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('circle', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
        ])
      },
      305330: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('trending-up', [
          ['path', { d: 'M16 7h6v6', key: 'box55l' }],
          ['path', { d: 'm22 7-8.5 8.5-5-5L2 17', key: '1t1m79' }],
        ])
      },
      310230: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('workflow', [
          ['rect', { width: '8', height: '8', x: '3', y: '3', rx: '2', key: 'by2w9f' }],
          ['path', { d: 'M7 11v4a2 2 0 0 0 2 2h4', key: 'xkn7yn' }],
          ['rect', { width: '8', height: '8', x: '13', y: '13', rx: '2', key: '1cgmvn' }],
        ])
      },
      315552: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('user', [
          ['path', { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', key: '975kel' }],
          ['circle', { cx: '12', cy: '7', r: '4', key: '17ys0d' }],
        ])
      },
      344285: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('book-open', [
          ['path', { d: 'M12 5v16', key: '1f6ucr' }],
          [
            'path',
            {
              d: 'M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z',
              key: '1fyvmf',
            },
          ],
        ])
      },
      360581: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('ticket', [
          [
            'path',
            {
              d: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z',
              key: 'qn84l0',
            },
          ],
          ['path', { d: 'M13 5v2', key: 'dyzc3o' }],
          ['path', { d: 'M13 17v2', key: '1ont0d' }],
          ['path', { d: 'M13 11v2', key: '1wjjxi' }],
        ])
      },
      410828: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-x', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['path', { d: 'm14.5 12.5-5 5', key: 'b62r18' }],
          ['path', { d: 'm9.5 12.5 5 5', key: '1rk7el' }],
        ])
      },
      420909: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('hash', [
          ['line', { x1: '4', x2: '20', y1: '9', y2: '9', key: '4lhtct' }],
          ['line', { x1: '4', x2: '20', y1: '15', y2: '15', key: 'vyu0kd' }],
          ['line', { x1: '10', x2: '8', y1: '3', y2: '21', key: '1ggp8o' }],
          ['line', { x1: '16', x2: '14', y1: '3', y2: '21', key: 'weycgp' }],
        ])
      },
      441826: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('activity', [
          [
            'path',
            {
              d: 'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2',
              key: '169zse',
            },
          ],
        ])
      },
      446390: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('wrench', [
          [
            'path',
            {
              d: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z',
              key: '1ngwbx',
            },
          ],
        ])
      },
      446580: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('list-todo', [
          ['path', { d: 'M13 5h8', key: 'a7qcls' }],
          ['path', { d: 'M13 12h8', key: 'h98zly' }],
          ['path', { d: 'M13 19h8', key: 'c3s6r1' }],
          ['path', { d: 'm3 17 2 2 4-4', key: '1jhpwq' }],
          ['rect', { x: '3', y: '4', width: '6', height: '6', rx: '1', key: 'cif1o7' }],
        ])
      },
      450397: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('plus', [
          ['path', { d: 'M5 12h14', key: '1ays0h' }],
          ['path', { d: 'M12 5v14', key: 's699le' }],
        ])
      },
      478595: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('wand-sparkles', [
          [
            'path',
            {
              d: 'm21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72',
              key: 'ul74o6',
            },
          ],
          ['path', { d: 'm14 7 3 3', key: '1r5n42' }],
          ['path', { d: 'M5 6v4', key: 'ilb8ba' }],
          ['path', { d: 'M19 14v4', key: 'blhpug' }],
          ['path', { d: 'M10 2v2', key: '7u0qdc' }],
          ['path', { d: 'M7 8H3', key: 'zfb6yr' }],
          ['path', { d: 'M21 16h-4', key: '1cnmox' }],
          ['path', { d: 'M11 3H9', key: '1obp7u' }],
        ])
      },
      587272: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('server', [
          ['rect', { width: '20', height: '8', x: '2', y: '2', rx: '2', ry: '2', key: 'ngkwjq' }],
          ['rect', { width: '20', height: '8', x: '2', y: '14', rx: '2', ry: '2', key: 'iecqi9' }],
          ['line', { x1: '6', x2: '6.01', y1: '6', y2: '6', key: '16zg32' }],
          ['line', { x1: '6', x2: '6.01', y1: '18', y2: '18', key: 'nzw8ys' }],
        ])
      },
      594325: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shield-check', [
          [
            'path',
            {
              d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
              key: 'oel41y',
            },
          ],
          ['path', { d: 'm9 12 2 2 4-4', key: 'dzmm74' }],
        ])
      },
      619223: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-diff', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M9 10h6', key: '9gxzsh' }],
          ['path', { d: 'M12 13V7', key: 'h0r20n' }],
          ['path', { d: 'M9 17h6', key: 'r8uit2' }],
        ])
      },
      619516: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('message-square-text', [
          [
            'path',
            {
              d: 'M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z',
              key: '18887p',
            },
          ],
          ['path', { d: 'M7 11h10', key: '1twpyw' }],
          ['path', { d: 'M7 15h6', key: 'd9of3u' }],
          ['path', { d: 'M7 7h8', key: 'af5zfr' }],
        ])
      },
      622669: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-pen', [
          [
            'path',
            {
              d: 'M12.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v9.34',
              key: 'o6klzx',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          [
            'path',
            {
              d: 'M10.378 12.622a1 1 0 0 1 3 3.003L8.36 20.637a2 2 0 0 1-.854.506l-2.867.837a.5.5 0 0 1-.62-.62l.836-2.869a2 2 0 0 1 .506-.853z',
              key: 'zhnas1',
            },
          ],
        ])
      },
      633238: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('wallet', [
          [
            'path',
            {
              d: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1',
              key: '18etb6',
            },
          ],
          ['path', { d: 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4', key: 'xoc0q4' }],
        ])
      },
      635955: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('blocks', [
          [
            'path',
            {
              d: 'M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2',
              key: '1ah6g2',
            },
          ],
          ['rect', { x: '14', y: '2', width: '8', height: '8', rx: '1', key: '88lufb' }],
        ])
      },
      637543: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('user-plus', [
          ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', key: '1yyitq' }],
          ['circle', { cx: '9', cy: '7', r: '4', key: 'nufk8' }],
          ['line', { x1: '19', x2: '19', y1: '8', y2: '14', key: '1bvyxn' }],
          ['line', { x1: '22', x2: '16', y1: '11', y2: '11', key: '1shjgl' }],
        ])
      },
      661449: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shield-x', [
          [
            'path',
            {
              d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
              key: 'oel41y',
            },
          ],
          ['path', { d: 'm14.5 9.5-5 5', key: '17q4r4' }],
          ['path', { d: 'm9.5 9.5 5 5', key: '18nt4w' }],
        ])
      },
      667782: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('message-square', [
          [
            'path',
            {
              d: 'M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z',
              key: '18887p',
            },
          ],
        ])
      },
      670524: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('gauge', [
          ['path', { d: 'm12 14 4-4', key: '9kzdfg' }],
          ['path', { d: 'M3.34 19a10 10 0 1 1 17.32 0', key: '19p75a' }],
        ])
      },
      680866: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('ban', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['path', { d: 'M4.929 4.929 19.07 19.071', key: '196cmz' }],
        ])
      },
      681993: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('plug', [
          ['path', { d: 'M12 22v-5', key: '1ega77' }],
          ['path', { d: 'M15 8V2', key: '18g5xt' }],
          [
            'path',
            {
              d: 'M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z',
              key: '1xoxul',
            },
          ],
          ['path', { d: 'M9 8V2', key: '14iosj' }],
        ])
      },
      697478: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('bot', [
          ['path', { d: 'M12 8V4H8', key: 'hb8ula' }],
          ['rect', { width: '16', height: '12', x: '4', y: '8', rx: '2', key: 'enze0r' }],
          ['path', { d: 'M2 14h2', key: 'vft8re' }],
          ['path', { d: 'M20 14h2', key: '4cs60a' }],
          ['path', { d: 'M15 13v2', key: '1xurst' }],
          ['path', { d: 'M9 13v2', key: 'rq6x2g' }],
        ])
      },
      718578: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('image', [
          ['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2', ry: '2', key: '1m3agn' }],
          ['circle', { cx: '9', cy: '9', r: '2', key: 'af1f0g' }],
          ['path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21', key: '1xmnt7' }],
        ])
      },
      723096: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('calendar-check', [
          ['path', { d: 'M8 2v3', key: '1ioesn' }],
          ['path', { d: 'M16 2v3', key: 'otl347' }],
          ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '2', key: 'h1oib' }],
          ['path', { d: 'M3 9h18', key: '1pudct' }],
          ['path', { d: 'm9 15 2 2 4-4', key: '1grp1n' }],
        ])
      },
      725935: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('rotate-ccw-clock', [
          ['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', key: '1357e3' }],
          ['path', { d: 'M3 3v5h5', key: '1xhq8a' }],
          ['path', { d: 'M12 7v5l4 2', key: '1fdv2h' }],
        ])
      },
      730131: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-text', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['path', { d: 'M10 9H8', key: 'b1mrlr' }],
          ['path', { d: 'M16 13H8', key: 't4e002' }],
          ['path', { d: 'M16 17H8', key: 'z1uh3a' }],
        ])
      },
      778418: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('bell', [
          ['path', { d: 'M10.268 21a2 2 0 0 0 3.464 0', key: 'vwvbt9' }],
          [
            'path',
            {
              d: 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326',
              key: '11g9vi',
            },
          ],
        ])
      },
      798454: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('users-round', [
          ['path', { d: 'M18 21a8 8 0 0 0-16 0', key: '3ypg7q' }],
          ['circle', { cx: '10', cy: '8', r: '5', key: 'o932ke' }],
          ['path', { d: 'M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3', key: '10s06x' }],
        ])
      },
      798611: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('pause', [
          ['rect', { x: '14', y: '3', width: '5', height: '18', rx: '1', key: 'kaeet6' }],
          ['rect', { x: '5', y: '3', width: '5', height: '18', rx: '1', key: '1wsw3u' }],
        ])
      },
      806456: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('mic', [
          ['path', { d: 'M12 19v3', key: 'npa21l' }],
          ['path', { d: 'M19 10v2a7 7 0 0 1-14 0v-2', key: '1vc78b' }],
          ['rect', { x: '9', y: '2', width: '6', height: '13', rx: '3', key: 's6n7sd' }],
        ])
      },
      811236: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('video', [
          [
            'path',
            {
              d: 'm16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5',
              key: 'ftymec',
            },
          ],
          ['rect', { x: '2', y: '6', width: '14', height: '12', rx: '2', key: '158x01' }],
        ])
      },
      811464: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('link-2', [
          ['path', { d: 'M9 17H7A5 5 0 0 1 7 7h2', key: '8i5ue5' }],
          ['path', { d: 'M15 7h2a5 5 0 1 1 0 10h-2', key: '1b9ql8' }],
          ['line', { x1: '8', x2: '16', y1: '12', y2: '12', key: '1jonct' }],
        ])
      },
      823807: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('gift', [
          ['path', { d: 'M12 7v14', key: '1akyts' }],
          ['path', { d: 'M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8', key: '1sqzm4' }],
          [
            'path',
            {
              d: 'M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5',
              key: 'kc0143',
            },
          ],
          ['rect', { x: '3', y: '7', width: '18', height: '4', rx: '1', key: '1hberx' }],
        ])
      },
      834578: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('shield', [
          [
            'path',
            {
              d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
              key: 'oel41y',
            },
          ],
        ])
      },
      898113: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('star', [
          [
            'path',
            {
              d: 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z',
              key: 'r04s7s',
            },
          ],
        ])
      },
      912389: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('life-buoy', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['path', { d: 'm4.93 4.93 4.24 4.24', key: '1ymg45' }],
          ['path', { d: 'm14.83 9.17 4.24-4.24', key: '1cb5xl' }],
          ['path', { d: 'm14.83 14.83 4.24 4.24', key: 'q42g0n' }],
          ['path', { d: 'm9.17 14.83-4.24 4.24', key: 'bqpfvv' }],
          ['circle', { cx: '12', cy: '12', r: '4', key: '4exip2' }],
        ])
      },
      922283: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('monitor', [
          ['rect', { width: '20', height: '14', x: '2', y: '3', rx: '2', key: '48i651' }],
          ['line', { x1: '8', x2: '16', y1: '21', y2: '21', key: '1svkeh' }],
          ['line', { x1: '12', x2: '12', y1: '17', y2: '21', key: 'vw1qmm' }],
        ])
      },
      934438: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('file-search', [
          [
            'path',
            {
              d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
              key: '1oefj6',
            },
          ],
          ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
          ['circle', { cx: '11.5', cy: '14.5', r: '2.5', key: '1bq0ko' }],
          ['path', { d: 'M13.3 16.3 15 18', key: '2quom7' }],
        ])
      },
      947877: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('brain', [
          ['path', { d: 'M12 18V5', key: 'adv99a' }],
          ['path', { d: 'M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4', key: '1e3is1' }],
          ['path', { d: 'M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5', key: '1gqd8o' }],
          ['path', { d: 'M17.997 5.125a4 4 0 0 1 2.526 5.77', key: 'iwvgf7' }],
          ['path', { d: 'M18 18a4 4 0 0 0 2-7.464', key: 'efp6ie' }],
          ['path', { d: 'M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517', key: '1gq6am' }],
          ['path', { d: 'M6 18a4 4 0 0 1-2-7.464', key: 'k1g0md' }],
          ['path', { d: 'M6.003 5.125a4 4 0 0 0-2.526 5.77', key: 'q97ue3' }],
        ])
      },
      952823: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('megaphone', [
          [
            'path',
            {
              d: 'M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
              key: 'q8bfy3',
            },
          ],
          [
            'path',
            { d: 'M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14', key: '1853fq' },
          ],
          ['path', { d: 'M8 6v8', key: '15ugcq' }],
        ])
      },
      956166: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('chart-column', [
          ['path', { d: 'M3 3v16a2 2 0 0 0 2 2h16', key: 'c24i48' }],
          ['path', { d: 'M18 17V9', key: '2bz60n' }],
          ['path', { d: 'M13 17V5', key: '1frdt8' }],
          ['path', { d: 'M8 17v-3', key: '17ska0' }],
        ])
      },
      962738: (e, a, t) => {
        t.d(a, { A: () => h })
        let h = (0, t(174878).A)('globe', [
          ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
          ['path', { d: 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20', key: '13o1zl' }],
          ['path', { d: 'M2 12h20', key: '9i4pu4' }],
        ])
      },
    },
  ])
}).call(self)
;(function () {
  'use strict'
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [31076],
    {
      631076: (e, a, m) => {
        m.d(a, { _R: () => r, ck: () => o, oD: () => d, zp: () => t })
        var s = m(967766)
        let i = (e, a) => ({ name: e, href: a }),
          n = (e, a) => ({ name: e, href: a, adminOnly: !0 }),
          r = [
            {
              id: 'gm',
              domainHref: '/domains/admin',
              domainName: '管理',
              codename: 'GM',
              lead: '你（董事长）',
              iconName: 'Building2',
              pageCount: 26,
              sections: [
                {
                  id: 'cockpit',
                  title: '经营驾驶舱',
                  summary: '一屏看清业务、组织与风险，不用在多个后台之间来回切。',
                  capabilities: [
                    {
                      name: '经营总览',
                      summary: '管理后台总入口，汇总用户、订单、内容与系统状态。',
                      href: '/admin',
                      adminOnly: !0,
                      pages: [
                        i('经营统计', '/admin/statistics'),
                        i('业务驾驶舱', '/admin/bi-dashboard'),
                        i('绩效看板', '/admin/performance-dashboard'),
                        i('错误看板', '/admin/error-dashboard'),
                      ],
                    },
                    {
                      name: '组织治理',
                      summary: '用户、成员、角色与工作流一处编排。',
                      href: '/admin/org-governance',
                      adminOnly: !0,
                      pages: [i('成员管理', '/members'), i('工作流审批', '/admin/workflows')],
                    },
                  ],
                },
                {
                  id: 'governance',
                  title: '制度与审计',
                  summary: '每一次关键操作都留痕，出了问题能追到人和时间。',
                  capabilities: [
                    {
                      name: '审计日志',
                      summary: '管理操作、系统操作与授权审计统一检索。',
                      href: '/admin/logs',
                      adminOnly: !0,
                      pages: [
                        i('系统操作日志', '/admin/system/operation-logs'),
                        i('授权审计', '/admin/oauth-audit-dashboard'),
                      ],
                    },
                    {
                      name: '主题与品牌',
                      summary: '全站视觉、导航与品牌素材的统一配置。',
                      href: '/admin/theme',
                      adminOnly: !0,
                    },
                  ],
                },
                {
                  id: 'collab',
                  title: '跨部门协同',
                  summary: '找不到的功能、要跨部门办的事，从这里进。',
                  capabilities: [
                    {
                      name: '全站功能索引',
                      summary: '913 个用户页按部门与关键词统一检索，不再靠记 URL。',
                      href: '/all',
                    },
                    {
                      name: '生态市场',
                      summary: '应用、广场与外部生态的统一入口。',
                      href: '/ecosystem',
                      pages: [i('AI应用', '/agents'), i('广场', '/plaza')],
                    },
                  ],
                },
              ],
            },
            {
              id: 'edu',
              domainHref: '/domains/edu',
              domainName: '教育',
              codename: 'EDU',
              lead: 'AI 教学总监',
              iconName: 'GraduationCap',
              pageCount: 141,
              sections: [
                {
                  id: 'teaching',
                  title: '教学主流程',
                  summary: '学生从学习、直播、考试到复习，入口只留一条主线。',
                  capabilities: [
                    {
                      name: '学习中心',
                      summary: '课程学习、笔记、问答与进度聚合。',
                      href: '/learn',
                      pages: [
                        i('学习仪表盘', '/dashboard'),
                        i('教育仪表盘', '/edu/attendance'),
                        i('课堂笔记', '/student/notes'),
                        i('学习问答', '/edu/qa'),
                        i('学习进度', '/edu/progress'),
                      ],
                    },
                    {
                      name: '直播课堂',
                      summary: '直播授课与 AI 视频编排。',
                      href: '/live',
                      pages: [i('AI 视频编排', '/edu-ai/video-compose')],
                    },
                    {
                      name: '考试与错题',
                      summary: '考试、错题本与每日复习闭环。',
                      href: '/exam',
                      pages: [
                        i('错题本', '/exam/wrong-questions'),
                        i('教育考试', '/exam'),
                        i('每日复习', '/learn/review'),
                      ],
                    },
                    {
                      name: '课表与出勤',
                      summary: '课表、学生考勤与教务排课。',
                      href: '/schedule',
                      pages: [
                        i('学生课表', '/edu/schedule'),
                        i('我的考勤', '/edu/attendance'),
                        i('教务排课', '/edu/edu-management/schedule'),
                        i('教务考勤', '/edu/edu-management/attendance'),
                      ],
                    },
                  ],
                },
                {
                  id: 'academic',
                  title: '教务管理',
                  summary: '班级、课程、考试、证书与教学财务，后台一次办完。',
                  capabilities: [
                    {
                      name: '教务总台',
                      summary: '排课、考勤、成绩、作业、招生、历史、财务、食堂与采购。',
                      href: '/edu/edu-management/schedule',
                      permission: 'edu:manage',
                      pages: [
                        i('成绩管理', '/edu/edu-management/grades'),
                        i('作业管理', '/edu/edu-management/homework'),
                        i('智能排课', '/edu/edu-management/scheduling'),
                        i('招生管理', '/edu/edu-management/enrollment'),
                        i('历史记录', '/edu/edu-management/history'),
                        i('教育财务', '/edu/edu-management/finance'),
                        i('食堂管理', '/edu/edu-management/meal'),
                        i('学习计划', '/edu/edu-management/study-plan'),
                        i('食堂采购', '/edu/edu-management/procurement'),
                      ],
                    },
                    {
                      name: '班级与课程',
                      summary: '班级、课程与班级成员的后台维护。',
                      href: '/admin/edu',
                      adminOnly: !0,
                      pages: [
                        i('班级管理', '/admin/edu/class'),
                        i('课程管理', '/admin/edu/course'),
                        i('班级成员', '/admin/edu/class/members'),
                        i('班级课表', '/admin/edu/class/schedule'),
                      ],
                    },
                    {
                      name: '考试与证书',
                      summary: '在线答题、编程题、证书模板与签发。',
                      href: '/admin/edu/exam',
                      adminOnly: !0,
                      pages: [
                        i('答题卡', '/admin/edu/answer/card'),
                        i('在线答题', '/admin/edu/answer/online'),
                        i('编程题', '/admin/edu/answer/programming'),
                        i('证书管理', '/admin/edu/certificate'),
                        i('已签发证书', '/admin/edu/certificate/issued'),
                        i('证书模板', '/admin/edu/certificate/templates'),
                      ],
                    },
                  ],
                },
                {
                  id: 'teachers',
                  title: '教师与教研',
                  summary: '讲师、听评课、教研报表与课程审核。',
                  capabilities: [
                    { name: '讲师中心', summary: '讲师资料与课程展示。', href: '/lecturers' },
                    {
                      name: '教研与听评课',
                      summary: '教研报表、听课评课与课程审核。',
                      href: '/admin/edu/reports/lessonstudy',
                      adminOnly: !0,
                      pages: [
                        i('公司学习报表', '/admin/edu/reports/companystudy'),
                        i('学员学习报表', '/admin/edu/reports/memberstudy'),
                        i('报名统计', '/admin/edu/reports/signup'),
                        i('教师审核', '/admin/edu/teacher/review'),
                        i('课程审核', '/admin/edu/course/audit'),
                      ],
                    },
                  ],
                },
                {
                  id: 'edu-ai',
                  title: 'AI 教学',
                  summary: '批改、课程、学习地图、教师认证与家长端。',
                  capabilities: [
                    { name: 'AI 批改', summary: '作业与试卷的 AI 批改。', href: '/edu-ai/marking' },
                    {
                      name: 'AI 课程与学习地图',
                      summary: 'AI 课程、学习地图与 AIGC 教学工具。',
                      href: '/edu-ai/courses',
                      pages: [i('学习地图', '/edu-ai/map'), i('AIGC 工具', '/edu-ai/aigc-tools')],
                    },
                    {
                      name: '教师认证与政策',
                      summary: 'AI 教师认证与教育政策库。',
                      href: '/edu-ai/certification',
                      pages: [i('政策库', '/edu-ai/policy')],
                    },
                    {
                      name: '家长端',
                      summary: '家长绑定学生、查看孩子学习数据。',
                      href: '/edu/parent',
                    },
                    { name: '课程商城', summary: '课程购买与教育商品。', href: '/edu/shop' },
                  ],
                },
              ],
            },
            {
              id: 'content',
              domainHref: '/domains/content',
              domainName: '内容',
              codename: 'CONTENT',
              lead: 'AI 内容主编',
              iconName: 'Newspaper',
              pageCount: 51,
              sections: [
                {
                  id: 'production',
                  title: '内容生产',
                  summary: '公众号、口播、多平台发布与文档工具。',
                  capabilities: [
                    {
                      name: '公众号创作',
                      summary: '选题、写作、排版与公众号群发。',
                      href: '/self-media/wechat',
                    },
                    {
                      name: '口播创作',
                      summary: '口播脚本、数字人与短视频成片。',
                      href: '/self-media/koubo',
                    },
                    {
                      name: '多平台发布',
                      summary: '一份内容分发到 14 个平台，发布记录可回看。',
                      href: '/publish/history',
                    },
                    {
                      name: '文档与音视频工具',
                      summary: '在线文档、PDF 工具与语音转写。',
                      href: '/feature-center/documents',
                      pages: [i('PDF 工具台', '/tools/pdf'), i('语音转写', '/tools/voice-stt')],
                    },
                  ],
                },
                {
                  id: 'community',
                  title: '社区与资讯',
                  summary: '广场、资讯、话题、问答、圈子与资源。',
                  capabilities: [
                    { name: '广场', summary: '全站内容与创作者动态。', href: '/plaza' },
                    {
                      name: '资讯与公告',
                      summary: '资讯发布与站内公告。',
                      href: '/news',
                      pages: [i('公告', '/announcements')],
                    },
                    {
                      name: '话题与问答',
                      summary: '话题讨论与问答。',
                      href: '/topics',
                      pages: [i('问答', '/asks')],
                    },
                    {
                      name: '圈子与资源',
                      summary: '圈子、资源库与标签。',
                      href: '/circles',
                      pages: [i('资源库', '/resources'), i('标签', '/tags')],
                    },
                  ],
                },
                {
                  id: 'messages',
                  title: '消息与协作',
                  summary: '站内消息、私信与群组。',
                  capabilities: [
                    {
                      name: '站内消息',
                      summary: '通知、评论、粉丝、点赞、收藏与私信。',
                      href: '/messages/notice',
                    },
                    {
                      name: '私信与群组',
                      summary: '用户一对一私信与自建群组。',
                      href: '/letters',
                      pages: [i('群组', '/groups')],
                    },
                  ],
                },
                {
                  id: 'assets',
                  title: '企业与内容资产',
                  summary: '企业中心、团队、分销、博客与授权平台。',
                  capabilities: [
                    {
                      name: '企业中心',
                      summary: '企业资料、团队与成员协作。',
                      href: '/enterprise',
                      pages: [i('团队', '/teams')],
                    },
                    { name: '分销推广', summary: '内容分销与推广链接。', href: '/distribution' },
                    { name: '技术博客', summary: '对外技术文章与品牌内容。', href: '/blog' },
                    {
                      name: '授权平台',
                      summary: '第三方应用授权与 OAuth 平台。',
                      href: '/oauth/platform',
                    },
                  ],
                },
              ],
            },
            {
              id: 'marketing',
              domainHref: '/domains/content',
              domainName: '内容',
              codename: 'MKT',
              lead: 'AI 增长负责人',
              iconName: 'Megaphone',
              pageCount: 64,
              sections: [
                {
                  id: 'growth',
                  title: '增长与分发',
                  summary: '分销、邀请、活动与生态流量。',
                  capabilities: [
                    {
                      name: '分销推广',
                      summary: '分销关系、佣金与邀请奖励。',
                      href: '/distribution',
                      pages: [i('邀请奖励', '/invitations')],
                    },
                    { name: '活动运营', summary: '站内活动、报名与奖品。', href: '/activities' },
                    {
                      name: '生态市场',
                      summary: '应用商店、广场与生态合作入口。',
                      href: '/ecosystem',
                      pages: [
                        i('AI应用', '/agents'),
                        i('AI 技能', '/ai-skills'),
                        i('技能市场', '/skills/market'),
                        i('能力市场', '/capability-market'),
                        i('生成应用广场', '/app-square'),
                        i('我的应用', '/apps'),
                        i('MCP 商店', '/mcp-store'),
                        i('插件市场', '/plugins'),
                        i('工具市场', '/tools'),
                        i('模型广场', '/models'),
                        i('模型价格', '/models-pricing'),
                        i('规格中心', '/spec'),
                        i('AI 世界', '/ai-world'),
                        i('广场', '/plaza'),
                      ],
                    },
                  ],
                },
                {
                  id: 'brand',
                  title: '品牌与内容营销',
                  summary: '自媒体矩阵、资讯投放与技术博客。',
                  capabilities: [
                    {
                      name: '自媒体矩阵',
                      summary: '公众号、口播、多平台发布与技术博客。',
                      href: '/self-media/wechat',
                      pages: [
                        i('口播创作', '/self-media/koubo'),
                        i('多平台发布', '/publish/history'),
                        i('技术博客', '/blog'),
                      ],
                    },
                    {
                      name: '资讯投放',
                      summary: '资讯与公告的对外投放。',
                      href: '/news',
                      pages: [i('公告', '/announcements')],
                    },
                  ],
                },
                {
                  id: 'insight',
                  title: '市场洞察',
                  summary: '股票、基金、AI 世界与经营看板。',
                  capabilities: [
                    {
                      name: '股票与基金',
                      summary: '行情分析与基金数据。',
                      href: '/stock',
                      pages: [i('基金数据', '/fund-data')],
                    },
                    {
                      name: 'AI 世界',
                      summary: 'AI 资讯、收藏与趋势观察。',
                      href: '/ai-world',
                      pages: [i('AI 收藏', '/ai-world/favorites')],
                    },
                    {
                      name: '经营看板',
                      summary: '市场与经营数据的统一看板。',
                      href: '/admin/bi-dashboard',
                    },
                  ],
                },
                {
                  id: 'leads',
                  title: '线索与客户',
                  summary: '企业客户、团队与外呼获客。',
                  capabilities: [
                    {
                      name: '企业客户',
                      summary: '企业资料、团队与客户消息。',
                      href: '/enterprise',
                      pages: [i('团队', '/teams'), i('客户消息', '/messages/notice')],
                    },
                    {
                      name: '外呼营销',
                      summary: '批量外呼任务与话术编排。',
                      href: '/edu-ai/outbound',
                    },
                  ],
                },
              ],
            },
            {
              id: 'sales',
              domainHref: '/domains/trade',
              domainName: '交易',
              codename: 'SALES',
              lead: 'AI 销售总监',
              iconName: 'ShoppingBag',
              pageCount: 53,
              sections: [
                {
                  id: 'orders',
                  title: '交易与订单',
                  summary: '下单、支付、钱包与发票。',
                  capabilities: [
                    { name: '订单中心', summary: '全部订单与订单状态。', href: '/orders' },
                    { name: '收银与支付', summary: '收银台与支付方式。', href: '/payment' },
                    {
                      name: '钱包',
                      summary: '余额、充值、提现与流水。',
                      href: '/assets?tab=wallet',
                    },
                    { name: '发票', summary: '开票申请与发票管理。', href: '/invoices' },
                  ],
                },
                {
                  id: 'member',
                  title: '会员与权益',
                  summary: '会员中心、订阅、优惠券、积分与 VIP。',
                  capabilities: [
                    {
                      name: '会员中心',
                      summary: '会员总览、权益、优惠券、地址、收藏、历史、邀请、反馈、帮助与设置。',
                      href: '/member/dashboard',
                      pages: [
                        i('会员权益', '/member/benefits'),
                        i('优惠券', '/member/coupons'),
                        i('收货地址', '/member/addresses'),
                        i('我的收藏', '/favorites'),
                        i('浏览历史', '/member/history'),
                        i('意见反馈', '/feedback'),
                        i('帮助中心', '/help'),
                        i('设置', '/settings'),
                        i('积分', '/assets?tab=points'),
                        i('教育积分', '/assets?tab=edu-points'),
                        i('VIP', '/vip'),
                      ],
                    },
                    {
                      name: '会员订阅',
                      summary: '订阅计划、续费与退款。',
                      href: '/user/subscription',
                      pages: [i('退款', '/refund'), i('邀请奖励', '/invitations')],
                    },
                  ],
                },
                {
                  id: 'channel',
                  title: '渠道与佣金',
                  summary: '收益、交易员、分销与基金股票。',
                  capabilities: [
                    { name: '收益中心', summary: '佣金、收益与提现记录。', href: '/earnings' },
                    {
                      name: '交易员与分销',
                      summary: '交易员入驻、分销关系与邀请奖励。',
                      href: '/traders',
                      pages: [i('分销', '/distribution'), i('邀请奖励', '/invitations')],
                    },
                    {
                      name: '基金与股票',
                      summary: '基金数据与股票行情。',
                      href: '/fund-data',
                      pages: [i('股票分析', '/stock')],
                    },
                  ],
                },
                {
                  id: 'smart-sales',
                  title: '智能销售',
                  summary: '外呼与销售自动化。',
                  capabilities: [
                    {
                      name: '外呼营销',
                      summary: '批量外呼任务、话术与结果回看。',
                      href: '/edu-ai/outbound',
                    },
                  ],
                },
              ],
            },
            {
              id: 'finance',
              domainHref: '/domains/trade',
              domainName: '交易',
              codename: 'FIN',
              lead: 'AI 财务主管',
              iconName: 'Wallet',
              pageCount: 22,
              sections: [
                {
                  id: 'finance-ai',
                  title: '财务 AI',
                  summary: '智能记账、税务申报与财务账套。',
                  capabilities: [
                    { name: '财务 AI', summary: 'AI 记账与税务申报。', href: '/finance-ai' },
                    {
                      name: '账套与申报',
                      summary: '客户、凭证复核、报表结账与税务申报。',
                      href: '/admin/fin-accounting',
                      adminOnly: !0,
                    },
                  ],
                },
                {
                  id: 'cashflow',
                  title: '收支与结算',
                  summary: '钱包、支付、订单、发票与退款。',
                  capabilities: [
                    {
                      name: '收支总览',
                      summary: '钱包余额、收益与流水。',
                      href: '/assets?tab=wallet',
                      pages: [i('收益中心', '/earnings')],
                    },
                    {
                      name: '支付与订单',
                      summary: '支付流水与订单结算。',
                      href: '/payment',
                      pages: [i('订单中心', '/orders')],
                    },
                    {
                      name: '发票与退款',
                      summary: '开票、退款与售后结算。',
                      href: '/invoices',
                      pages: [i('退款', '/refund')],
                    },
                  ],
                },
                {
                  id: 'billing',
                  title: '订阅与计费',
                  summary: '会员订阅与开发者账单。',
                  capabilities: [
                    {
                      name: '会员订阅',
                      summary: '会员订阅计划与续费。',
                      href: '/user/subscription',
                    },
                    {
                      name: '开发者账单',
                      summary: 'API 订阅、账单与用量计费。',
                      href: '/developer/billing',
                      pages: [
                        i('开发者订阅', '/developer/subscription'),
                        i('API 订阅包', '/developer/relay/subscriptions'),
                      ],
                    },
                  ],
                },
              ],
            },
            {
              id: 'hr',
              domainHref: '/domains/hr',
              domainName: '人事部',
              codename: 'HR',
              lead: 'AI 人事经理',
              iconName: 'UsersRound',
              pageCount: 17,
              sections: [
                {
                  id: 'self-service',
                  title: '员工自助',
                  summary: '考勤、请假、工资条、绩效、培训与报销。',
                  capabilities: [
                    {
                      name: '考勤与请假',
                      summary: '我的考勤与请假申请。',
                      href: '/hr/my-attendance',
                      pages: [i('我的请假', '/hr/my-leave')],
                    },
                    { name: '工资条', summary: '每月工资条与明细。', href: '/hr/my-payroll' },
                    {
                      name: '绩效与培训',
                      summary: '我的绩效与培训记录。',
                      href: '/hr/my-perf',
                      pages: [i('我的培训', '/hr/my-training')],
                    },
                    { name: '报销', summary: '费用报销申请与进度。', href: '/hr/my-expense' },
                  ],
                },
                {
                  id: 'hr-admin',
                  title: '人事管理',
                  summary: '考勤、审批、人事数据与员工全周期。',
                  capabilities: [
                    {
                      name: '人事总台',
                      summary: '考勤、审批、数据看板与合同/试用/招聘/离职/发薪闭环。',
                      href: '/admin/hr-attendance',
                      adminOnly: !0,
                      pages: [
                        i('人事审批', '/admin/hr-approval'),
                        i('人事数据', '/admin/hr-data'),
                        i('人事全周期', '/admin/hr-lifecycle'),
                      ],
                    },
                  ],
                },
                {
                  id: 'org',
                  title: '组织与行政',
                  summary: '团队、企业、成员与员工帮助。',
                  capabilities: [
                    {
                      name: '团队与成员',
                      summary: '团队、企业与成员。',
                      href: '/teams',
                      pages: [i('企业中心', '/enterprise'), n('成员管理', '/members')],
                    },
                    {
                      name: '员工帮助',
                      summary: '帮助中心与反馈。',
                      href: '/help',
                      pages: [i('反馈', '/feedback')],
                    },
                  ],
                },
              ],
            },
            {
              id: 'tech',
              domainHref: '/domains/developer',
              domainName: '开发者',
              codename: 'TECH',
              lead: 'AI 首席架构师',
              iconName: 'Code2',
              pageCount: 160,
              sections: [
                {
                  id: 'developer',
                  title: '开发者平台',
                  summary: 'API、密钥、用量、订阅与开发者工具。',
                  capabilities: [
                    {
                      name: '开发者总台',
                      summary: 'API 文档、网关、密钥与用量。',
                      href: '/developer',
                      pages: [
                        i('API 文档', '/developer/api-docs'),
                        i('网关', '/developer/relay'),
                        i('API 密钥', '/developer/relay/keys'),
                        i('API 用量', '/developer/relay/usage'),
                        i('API 订阅包', '/developer/relay/subscriptions'),
                      ],
                    },
                    {
                      name: 'API 工具',
                      summary: '在线测试、Webhook、沙箱、限额、日志、版本与错误码。',
                      href: '/playground',
                      pages: [
                        i('Webhook', '/developer/webhooks'),
                        i('沙箱', '/developer/sandbox'),
                        i('限额', '/developer/limits'),
                        i('调用日志', '/developer/logs'),
                        i('版本', '/developer/versions'),
                        i('错误码', '/developer/error-codes'),
                        i('开发者通知', '/developer/notifications'),
                      ],
                    },
                    {
                      name: '团队与设置',
                      summary: '开发者团队、设置、订阅、账单与购买。',
                      href: '/developer/team',
                      pages: [
                        i('开发者设置', '/developer/settings'),
                        i('开发者账单', '/developer/billing'),
                        i('开发者订阅', '/developer/subscription'),
                        i('购买 API', '/purchase'),
                      ],
                    },
                  ],
                },
                {
                  id: 'ai-engineering',
                  title: 'AI 工程',
                  summary: '模型、智能体、高级 AI 工具与工作区。',
                  capabilities: [
                    {
                      name: '模型中心',
                      summary: '模型总览、业务模型、财务与资源。',
                      href: '/models',
                    },
                    {
                      name: '智能体平台',
                      summary: '智能体、工作台、画布、团队、研发流水线与云端运行。',
                      href: '/agents',
                      pages: [
                        i('智能体工作台', '/agent-workbench'),
                        i('智能体画布', '/agent-canvas'),
                        i('智能体团队', '/agent-teams'),
                        i('研发流水线', '/forge'),
                        i('云端运行', '/cloud-run'),
                      ],
                    },
                    {
                      name: '高级 AI 工具',
                      summary:
                        '记忆、子智能体、上下文、规格、计划、注册中心、A2A、编排与计算机操作。',
                      href: '/memory',
                      pages: [
                        i('子智能体', '/subagents'),
                        i('上下文', '/context'),
                        i('规格', '/spec'),
                        i('计划', '/plan'),
                        i('注册中心', '/registry'),
                        i('A2A', '/a2a'),
                        i('编排', '/orchestration'),
                        i('上下文压缩', '/context-compaction'),
                        i('计算机操作', '/computer-use'),
                      ],
                    },
                    { name: '工作区', summary: '文件、项目与任务工作区。', href: '/workspace' },
                  ],
                },
                {
                  id: 'knowledge',
                  title: '知识与检索',
                  summary: '知识库、RAG、图谱、词法检索与仓库知识。',
                  capabilities: [
                    {
                      name: '知识库',
                      summary: '知识库、RAG、图谱、SAG2、仓库 Wiki、知识卡与团队知识。',
                      href: '/knowledge-base',
                      pages: [
                        i('知识 RAG', '/knowledge-rag'),
                        i('知识图谱', '/knowledge-graph'),
                        i('SAG2 词法检索', '/sag2'),
                        i('仓库 Wiki', '/repo-wiki'),
                        i('知识卡', '/knowledge-cards'),
                        i('团队知识', '/team-knowledge'),
                      ],
                    },
                  ],
                },
                {
                  id: 'ops-device',
                  title: '运维与设备',
                  summary: '账号、声纹、媒体、网页工具与 IoT 设备。',
                  capabilities: [
                    {
                      name: '账号与签到',
                      summary: '账号池与服务端签到。',
                      href: '/checkin',
                      pages: [i('个人号池', '/account-pool')],
                    },
                    {
                      name: '声纹与媒体',
                      summary: '声纹库与媒体任务。',
                      href: '/voices',
                      pages: [i('媒体任务', '/media-tasks')],
                    },
                    {
                      name: '网页与设计工具',
                      summary: '网页抓取与设计稿转码。',
                      href: '/web-tools',
                      pages: [i('设计稿转码', '/figma-import')],
                    },
                    {
                      name: 'IoT 与自进化',
                      summary: 'IoT 设备后台与 Meta-Learner 自进化管理。',
                      href: '/edu-ai/tbox',
                      adminOnly: !0,
                      pages: [i('Meta-Learner', '/admin/meta-learner')],
                    },
                  ],
                },
              ],
            },
            {
              id: 'ops',
              domainHref: '/domains/admin',
              domainName: '管理',
              codename: 'OPS',
              lead: 'AI 运营总监',
              iconName: 'Radio',
              pageCount: 134,
              sections: [
                {
                  id: 'cockpit',
                  title: '运营总览',
                  summary: '经营、监控与错误看板。',
                  capabilities: [
                    {
                      name: '运营后台',
                      summary: '管理后台总入口、经营统计与绩效/错误看板。',
                      href: '/admin',
                      adminOnly: !0,
                      pages: [
                        i('经营统计', '/admin/statistics'),
                        i('绩效看板', '/admin/performance-dashboard'),
                        i('错误看板', '/admin/error-dashboard'),
                      ],
                    },
                    {
                      name: '业务看板',
                      summary: '业务数据驾驶舱。',
                      href: '/admin/bi-dashboard',
                      pages: [n('管理驾驶舱', '/admin/bi-dashboard')],
                    },
                    {
                      name: '监控大屏',
                      summary: '监控大屏、告警、漏斗与系统监控。',
                      href: '/admin/monitor/panels',
                      adminOnly: !0,
                      pages: [
                        i('告警', '/admin/monitor/alerts'),
                        i('漏斗', '/admin/monitor/funnel'),
                        i('系统监控', '/admin/system/monitor'),
                      ],
                    },
                  ],
                },
                {
                  id: 'content-ops',
                  title: '内容与社区运营',
                  summary: '内容审核、直播资讯、社区反馈。',
                  capabilities: [
                    {
                      name: '内容审核',
                      summary: '圈子动态与资讯分类审核。',
                      href: '/admin/circles/dynamics',
                      adminOnly: !0,
                      pages: [i('资讯分类', '/admin/news/categories')],
                    },
                    {
                      name: '直播与资讯',
                      summary: '直播、资讯与公告运营。',
                      href: '/admin/live',
                      adminOnly: !0,
                      pages: [
                        i('资讯管理', '/admin/news'),
                        i('公告管理', '/admin/announcements'),
                        i('直播课堂', '/live'),
                        i('资讯', '/news'),
                      ],
                    },
                    {
                      name: '社区与反馈',
                      summary: '社区、广场与用户反馈。',
                      href: '/community',
                      adminOnly: !0,
                      pages: [i('广场', '/plaza'), i('用户反馈', '/admin/feedbacks')],
                    },
                  ],
                },
                {
                  id: 'growth-ops',
                  title: '增长与活动',
                  summary: '智能体市场、需求广场、活动与分销。',
                  capabilities: [
                    {
                      name: '智能体市场',
                      summary: '智能体、分类、审核、结算与需求广场。',
                      href: '/admin/agents',
                      adminOnly: !0,
                      pages: [
                        i('分类', '/admin/agents/categories'),
                        i('审核', '/admin/agents/examine'),
                        i('结算', '/admin/agents/settlement'),
                        i('需求广场', '/admin/demand-square'),
                      ],
                    },
                    {
                      name: '营销活动',
                      summary: '活动、公告与分销。',
                      href: '/activities',
                      pages: [i('公告', '/announcements'), i('分销', '/distribution')],
                    },
                  ],
                },
                {
                  id: 'system',
                  title: '系统与发布',
                  summary: '工作流、灰度、事件总线、数据库与 API 运维。',
                  capabilities: [
                    {
                      name: '工作流',
                      summary: '运营工作流编排。',
                      href: '/admin/workflows',
                      adminOnly: !0,
                    },
                    {
                      name: '灰度与事件',
                      summary: '灰度发布、事件总线与数据库优化。',
                      href: '/admin/gray-release',
                      adminOnly: !0,
                      pages: [
                        i('事件总线监控', '/admin/event-bus-monitor'),
                        i('数据库优化', '/admin/database-optimization'),
                      ],
                    },
                    {
                      name: 'API 运维',
                      summary: 'API 调试、分组、日志与用量。',
                      href: '/admin/api-debug',
                      adminOnly: !0,
                      pages: [
                        i('API 分组', '/admin/api-groups'),
                        i('API 日志', '/admin/api-logs'),
                        i('API 用量', '/admin/api-usage'),
                      ],
                    },
                  ],
                },
              ],
            },
            {
              id: 'cs',
              domainHref: '/domains/admin',
              domainName: '管理',
              codename: 'CS',
              lead: 'AI 客服与合规官',
              iconName: 'LifeBuoy',
              pageCount: 39,
              sections: [
                {
                  id: 'ticket',
                  title: '工单与反馈',
                  summary: '工单、反馈与帮助中心。',
                  capabilities: [
                    {
                      name: '工单管理',
                      summary: '工单列表与工单回复。',
                      href: '/admin/ticket',
                      adminOnly: !0,
                    },
                    {
                      name: '用户反馈',
                      summary: '后台反馈与用户侧反馈。',
                      href: '/admin/feedbacks',
                      adminOnly: !0,
                      pages: [i('用户反馈', '/feedback')],
                    },
                    {
                      name: '帮助中心',
                      summary: '帮助与支持。',
                      href: '/help',
                      pages: [i('支持', '/support')],
                    },
                  ],
                },
                {
                  id: 'after-sale',
                  title: '售后与退款',
                  summary: '退款审核、订单售后与发票。',
                  capabilities: [
                    {
                      name: '退款审核',
                      summary: '后台退款审核与用户退款申请。',
                      href: '/admin/refund',
                      adminOnly: !0,
                      pages: [i('退款', '/refund')],
                    },
                    {
                      name: '订单售后',
                      summary: '订单与发票售后。',
                      href: '/orders',
                      pages: [i('发票', '/invoices')],
                    },
                  ],
                },
                {
                  id: 'compliance',
                  title: '合规与审计',
                  summary: '安全风控、授权审计、数据权利与人事合规。',
                  capabilities: [
                    {
                      name: '安全风控',
                      summary: '威胁看板、异常与 IP 信誉。',
                      href: '/admin/security/threat-dashboard',
                      adminOnly: !0,
                      pages: [
                        i('安全异常', '/admin/security/anomalies'),
                        i('IP 信誉', '/admin/security/ip-reputation'),
                      ],
                    },
                    {
                      name: '授权审计',
                      summary: 'OAuth 审计、应用与令牌。',
                      href: '/admin/oauth-audit-dashboard',
                      adminOnly: !0,
                      pages: [
                        i('授权应用', '/admin/oauth/apps'),
                        i('授权令牌', '/admin/oauth/tokens'),
                      ],
                    },
                    {
                      name: '数据权利',
                      summary: '数据导出与数据权利。',
                      href: '/settings/data-rights',
                      pages: [i('数据导出', '/settings/data-export')],
                    },
                    {
                      name: '人事合规',
                      summary: '人事审批与操作日志。',
                      href: '/admin/hr-approval',
                      adminOnly: !0,
                      pages: [i('审计日志', '/admin/logs')],
                    },
                  ],
                },
              ],
            },
          ].map((e) => {
            let a = s.zJ[e.id]
            return { ...e, name: a.name, summary: a.summary }
          }),
          d = [
            { href: '/agents', labelKey: 'market' },
            { href: '/plaza', labelKey: 'plaza' },
            { href: '/ecosystem', labelKey: 'ecosystemHub' },
            { href: '/all', labelKey: 'allFeatures' },
            { href: '/settings', labelKey: 'settings' },
          ]
        function t(e) {
          return r.find((a) => a.id === e)
        }
        let o = r.reduce((e, a) => e + a.sections.reduce((e, a) => e + a.capabilities.length, 0), 0)
        ;(r.reduce((e, a) => e + a.pageCount, 0),
          (() => {
            let e = new Set()
            for (let a of r)
              for (let m of a.sections)
                for (let a of m.capabilities)
                  for (let m of (e.add(a.href), a.pages ?? [])) e.add(m.href)
            return e.size
          })())
      },
    },
  ])
}).call(self)
;(function () {
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [16070],
    {
      69881: (e, t, s) => {
        'use strict'
        s.d(t, {
          BA: () => r,
          BB: () => l,
          E1: () => m,
          I0: () => c,
          Qs: () => a,
          bf: () => p,
          j0: () => d,
          lJ: () => x,
          pX: () => i,
          uY: () => u,
          yo: () => o,
          z_: () => h,
          zp: () => n,
        })
        let a = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          r = 'h-4 w-4',
          n =
            'relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card',
          l =
            'pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl',
          i = 'border border-primary/20 bg-primary/10 text-primary shadow-elevation-sm',
          o = `flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${i}`,
          c = 'h-5 w-5',
          d = 'page-heading',
          h = 'mt-1 text-label leading-relaxed text-muted-foreground',
          m = 'h-1.5 w-1.5 rounded-full bg-primary',
          p = 'text-label font-semibold tracking-wide text-foreground',
          u = 'rounded-full bg-muted px-2 py-0.5 text-label tabular-nums text-muted-foreground',
          x =
            'inline-flex items-center gap-1 rounded-full border border-stroke-default bg-background px-2.5 py-0.5 text-label text-muted-foreground'
      },
      108625: (e, t, s) => {
        'use strict'
        s.d(t, { CompanyOverview: () => f })
        var a = s(32649),
          r = s(210026),
          n = s.n(r),
          l = s(161469),
          i = s(263120),
          o = s(944371),
          c = s(221532),
          d = s(190616),
          h = s(69881),
          m = s(200631),
          p = s(802695),
          u = s(899739),
          x = s(146308)
        let g = `请以我的公司 OPC 的总管身份，盘点 ${m.s1.length} 个部门的现状：每个部门最强的能力、最该补的缺口，并按优先级给出本周要推进的 3 件事。第一件请直接开始执行，需要我确认的地方再问我。`
        function f() {
          let e = (0, l.c)('nav'),
            t = (0, x.N)()
          return (0, a.jsxs)('div', {
            className: 'space-y-6 px-4 py-6 min-[768px]:px-6 min-[768px]:py-8',
            children: [
              (0, a.jsxs)('section', {
                className: `${h.zp} p-6 min-[768px]:p-8`,
                children: [
                  (0, a.jsx)('div', { className: h.BB, 'aria-hidden': !0 }),
                  (0, a.jsxs)('div', {
                    className: 'relative',
                    children: [
                      (0, a.jsxs)('span', {
                        className: h.lJ,
                        children: [
                          (0, a.jsx)(i.A, {
                            className: 'h-3.5 w-3.5 text-primary',
                            'aria-hidden': !0,
                          }),
                          (0, a.jsx)('span', { children: 'OPC \xb7 一人公司' }),
                        ],
                      }),
                      (0, a.jsx)('h1', { className: `${h.j0} mt-3`, children: '我的公司' }),
                      (0, a.jsxs)('p', {
                        className: `${h.z_} max-w-2xl`,
                        children: [m.s1.length, ' 个部门，一套 AI 班子。你定方向，部门去执行。'],
                      }),
                      (0, a.jsxs)('div', {
                        className: 'mt-5 flex flex-wrap items-center gap-2',
                        children: [
                          (0, a.jsx)(d.$, {
                            asChild: !0,
                            size: 'sm',
                            children: (0, a.jsxs)(n(), {
                              href: '#departments',
                              children: [
                                (0, a.jsx)('span', { children: '部门大厅' }),
                                (0, a.jsx)(o.A, { 'aria-hidden': !0 }),
                              ],
                            }),
                          }),
                          (0, a.jsx)(d.$, {
                            asChild: !0,
                            size: 'sm',
                            variant: 'outline',
                            children: (0, a.jsx)(n(), {
                              href: '/company/capabilities',
                              children: '能力库',
                            }),
                          }),
                          (0, a.jsx)(u.S, { prompt: g, label: '让 AI 接手公司' }),
                        ],
                      }),
                      (0, a.jsxs)('p', {
                        className: 'mt-2 text-label text-muted-foreground',
                        children: [
                          '找不到具体页面？',
                          (0, a.jsx)(n(), {
                            href: '/company/capabilities?tab=pages',
                            className:
                              'ml-1 font-medium text-foreground underline-offset-4 hover:underline',
                            children: '直接搜全部页面',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              (0, a.jsx)('section', {
                className: 'grid grid-cols-3 gap-3',
                children: [
                  { label: '部门', value: m.s1.length, suffix: '个' },
                  { label: '能力', value: m.kN, suffix: '项' },
                  { label: '用户页面', value: p.BE, suffix: '个' },
                ].map((e) =>
                  (0, a.jsxs)(
                    'div',
                    {
                      className:
                        'rounded-xl border border-stroke-default bg-card p-4 shadow-elevation-sm',
                      children: [
                        (0, a.jsx)('p', {
                          className: 'text-label text-muted-foreground',
                          children: e.label,
                        }),
                        (0, a.jsxs)('p', {
                          className: 'mt-1 text-heading font-bold tabular-nums text-foreground',
                          children: [
                            e.value,
                            (0, a.jsx)('span', {
                              className: 'ml-1 text-label font-normal text-muted-foreground',
                              children: e.suffix,
                            }),
                          ],
                        }),
                      ],
                    },
                    e.label,
                  ),
                ),
              }),
              (0, a.jsxs)('section', {
                className:
                  'flex flex-wrap items-center gap-2 rounded-xl border border-stroke-subtle bg-muted/40 px-4 py-3',
                children: [
                  (0, a.jsx)('span', {
                    className: 'text-label font-semibold text-foreground',
                    children: '指挥链',
                  }),
                  (0, a.jsxs)('span', {
                    className: 'inline-flex items-center gap-1.5 text-label text-muted-foreground',
                    children: [
                      (0, a.jsx)(c.A, { className: 'h-3.5 w-3.5', 'aria-hidden': !0 }),
                      '你（董事长）',
                    ],
                  }),
                  (0, a.jsx)(o.A, {
                    className: 'h-3.5 w-3.5 text-muted-foreground',
                    'aria-hidden': !0,
                  }),
                  (0, a.jsx)('span', {
                    className: 'text-label text-muted-foreground',
                    children: 'AI 总管',
                  }),
                  (0, a.jsx)(o.A, {
                    className: 'h-3.5 w-3.5 text-muted-foreground',
                    'aria-hidden': !0,
                  }),
                  (0, a.jsxs)('span', {
                    className: 'text-label text-muted-foreground',
                    children: [m.s1.length, ' 个部门'],
                  }),
                  (0, a.jsx)('span', {
                    className: 'text-label text-muted-foreground',
                    children: '\xb7 一个目标从总经办下发，部门各自执行并回传结果',
                  }),
                ],
              }),
              (0, a.jsxs)('section', {
                id: 'departments',
                className: 'scroll-mt-6 space-y-4',
                children: [
                  (0, a.jsxs)('div', {
                    className: 'flex flex-wrap items-end justify-between gap-2',
                    children: [
                      (0, a.jsxs)('div', {
                        children: [
                          (0, a.jsxs)('div', {
                            className: 'flex items-center gap-2',
                            children: [
                              (0, a.jsx)('span', { className: h.E1, 'aria-hidden': !0 }),
                              (0, a.jsx)('h2', { className: h.bf, children: '部门大厅' }),
                              (0, a.jsx)('span', { className: h.uY, children: m.s1.length }),
                            ],
                          }),
                          (0, a.jsx)('p', {
                            className: 'mt-1 text-label text-muted-foreground',
                            children: '每个部门一个主入口，点进去看该部门全部能力与页面。',
                          }),
                        ],
                      }),
                      (0, a.jsxs)(n(), {
                        href: '/company/capabilities',
                        className:
                          'inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground',
                        children: [
                          (0, a.jsx)('span', { children: '按能力检索' }),
                          (0, a.jsx)(o.A, { className: 'h-3.5 w-3.5', 'aria-hidden': !0 }),
                        ],
                      }),
                    ],
                  }),
                  (0, a.jsx)('div', {
                    className: 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3',
                    children: m.s1.map((e) => {
                      let s = e.sections
                          .flatMap((e) => e.capabilities)
                          .filter((e) => t.can(e)).length,
                        r = e.icon
                      return (0, a.jsxs)(
                        n(),
                        {
                          href: `/company/departments/${e.id}`,
                          className:
                            'group flex h-full flex-col rounded-2xl border border-stroke-default bg-card p-5 shadow-elevation-sm transition-colors hover:border-stroke-strong',
                          children: [
                            (0, a.jsxs)('div', {
                              className: 'flex items-start justify-between gap-3',
                              children: [
                                (0, a.jsx)('span', {
                                  className: `${h.Qs} border border-stroke-subtle bg-primary/10 text-primary`,
                                  children: (0, a.jsx)(r, { className: h.BA }),
                                }),
                                (0, a.jsx)('span', {
                                  className:
                                    'rounded-md bg-muted px-2 py-0.5 text-label font-medium tracking-wide text-muted-foreground',
                                  children: e.codename,
                                }),
                              ],
                            }),
                            (0, a.jsx)('h3', {
                              className: 'mt-4 text-heading font-bold text-foreground',
                              children: e.name,
                            }),
                            (0, a.jsx)('p', {
                              className: 'mt-0.5 text-label text-muted-foreground',
                              children: e.lead,
                            }),
                            (0, a.jsx)('p', {
                              className:
                                'mt-2 line-clamp-2 text-label leading-relaxed text-muted-foreground',
                              children: e.summary,
                            }),
                            (0, a.jsxs)('div', {
                              className:
                                'mt-auto flex items-center justify-between gap-2 pt-4 text-label',
                              children: [
                                (0, a.jsxs)('span', {
                                  className: 'text-muted-foreground',
                                  children: [s, ' 项能力 \xb7 ', (0, p.bA)(e.id), ' 个页面'],
                                }),
                                (0, a.jsx)(o.A, {
                                  className:
                                    'h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground',
                                  'aria-hidden': !0,
                                }),
                              ],
                            }),
                          ],
                        },
                        e.id,
                      )
                    }),
                  }),
                ],
              }),
              (0, a.jsxs)('section', {
                className: 'space-y-3',
                children: [
                  (0, a.jsxs)('div', {
                    className: 'flex items-center gap-2',
                    children: [
                      (0, a.jsx)('span', { className: h.E1, 'aria-hidden': !0 }),
                      (0, a.jsx)('h2', { className: h.bf, children: '公司公共资产' }),
                      (0, a.jsx)('span', { className: h.uY, children: m.oD.length }),
                    ],
                  }),
                  (0, a.jsx)('div', {
                    className: 'flex flex-wrap gap-2',
                    children: m.oD.map((t) =>
                      (0, a.jsxs)(
                        n(),
                        {
                          href: t.href,
                          className:
                            'inline-flex items-center gap-1.5 rounded-md border border-stroke-subtle bg-card px-3 py-2 text-label text-foreground shadow-elevation-sm transition-colors hover:border-stroke-default',
                          children: [
                            (0, a.jsx)('span', { children: e(t.labelKey) }),
                            (0, a.jsx)(o.A, {
                              className: 'h-3.5 w-3.5 text-muted-foreground',
                              'aria-hidden': !0,
                            }),
                          ],
                        },
                        t.href,
                      ),
                    ),
                  }),
                ],
              }),
              (0, a.jsx)('section', {
                className: 'rounded-xl border border-stroke-subtle bg-muted/40 p-5',
                children: (0, a.jsxs)('div', {
                  className: 'flex flex-wrap items-center justify-between gap-3',
                  children: [
                    (0, a.jsxs)('div', {
                      className: 'min-w-0',
                      children: [
                        (0, a.jsx)('h2', {
                          className: 'text-label font-semibold text-foreground',
                          children: '找不到具体入口？',
                        }),
                        (0, a.jsx)('p', {
                          className: 'mt-1 text-label leading-relaxed text-muted-foreground',
                          children:
                            '按部门浏览，或到能力库按能力、关键词和全部页面检索。原有页面都保留，只是入口收拢到部门。',
                        }),
                      ],
                    }),
                    (0, a.jsxs)(n(), {
                      href: '/company/capabilities?tab=pages',
                      className:
                        'inline-flex shrink-0 items-center gap-1 rounded-md border border-stroke-default bg-background px-3 py-2 text-label text-foreground transition-colors hover:bg-accent',
                      children: [
                        (0, a.jsx)('span', { children: '搜索全部页面' }),
                        (0, a.jsx)(o.A, { className: 'h-3.5 w-3.5', 'aria-hidden': !0 }),
                      ],
                    }),
                  ],
                }),
              }),
            ],
          })
        }
      },
      146308: (e, t, s) => {
        'use strict'
        s.d(t, { N: () => r })
        var a = s(233287)
        function r() {
          let e = (0, a.n)((e) => e.user?.roleId),
            t = (0, a.n)((e) => e.user?.permissions),
            s = 1 === e
          return {
            isAdmin: s,
            can: (e) =>
              !e ||
              ((!e.adminOnly || !!s) &&
                (!e.permission ||
                  !!s ||
                  !!(function (e, t) {
                    if (!e) return !1
                    if (e.includes('*') || e.includes('*:*:*') || e.includes(t)) return !0
                    let s = t.split(':')
                    return e.some((e) => {
                      let t = e.split(':')
                      return t.length === s.length && t.every((e, t) => '*' === e || e === s[t])
                    })
                  })(t, e.permission))),
          }
        }
      },
      200631: (e, t, s) => {
        'use strict'
        s.d(t, { LZ: () => j, eh: () => N, kN: () => v, oD: () => p.oD, s1: () => k })
        var a = s(221532),
          r = s(8926),
          n = s(756234),
          l = s(912389),
          i = s(952823),
          o = s(216428),
          c = s(870908),
          d = s(585248),
          h = s(798454),
          m = s(633238),
          p = s(631076),
          u = s(617789),
          x = s(47241)
        let g = {
            Building2: a.A,
            Code2: r.A,
            GraduationCap: n.A,
            LifeBuoy: l.A,
            Megaphone: i.A,
            Newspaper: o.A,
            Radio: c.A,
            ShoppingBag: d.A,
            UsersRound: h.A,
            Wallet: m.A,
          },
          f = a.A,
          b = (() => {
            let e = new Map()
            for (let t of [...u.Hw, ...u.yX])
              for (let s of (0, u.Me)(t.items)) e.has(s.href) || e.set(s.href, s)
            return e
          })()
        function j(e, t) {
          return b.get(e)?.icon ?? t
        }
        let k = p._R.map((e) => ({ ...e, icon: g[e.iconName] ?? f }))
        function N(e) {
          let t = (0, p.zp)(e)
          if (t) return k.find((e) => e.id === t.id)
        }
        let v = p.ck
        x.C.length
      },
      216070: (e, t, s) => {
        Promise.resolve().then(s.bind(s, 108625))
      },
      802695: (e, t, s) => {
        'use strict'
        s.d(t, { BE: () => h, az: () => d, bA: () => m })
        var a = s(313423),
          r = s(47241),
          n = s(200631)
        let l = new Set([
            '/admin',
            '/login',
            '/callback',
            '/forgot-password',
            '/forbidden',
            '/apple/callback',
            '/google/callback',
            '/agent-step-recorder',
            '/channel-status',
            '/e2e-harness/markdown-stream',
            '/gen-ui-audit-verify',
            '/qoder-reset',
            '/workbuddy-reset',
            '/m/master',
          ]),
          i = ['/en', '/ja', '/ko', '/zh-TW', '/oauth', '/share', '/m/', '/p/', '/s/'],
          o = {
            all: 'gm',
            dashboard: 'gm',
            'bi-dashboard': 'gm',
            'mobile-dashboard': 'gm',
            about: 'marketing',
            contact: 'marketing',
            faq: 'marketing',
            services: 'marketing',
            start: 'marketing',
            compare: 'marketing',
            'use-cases': 'marketing',
            'feature-center': 'marketing',
            'ai-world': 'marketing',
            'free-ai': 'marketing',
            'ai-news': 'marketing',
            'token-value': 'marketing',
            pricing: 'marketing',
            sponsor: 'marketing',
            download: 'marketing',
            edu: 'edu',
            student: 'edu',
            learn: 'edu',
            exam: 'edu',
            'edu-ai': 'edu',
            lecturers: 'edu',
            certificate: 'edu',
            articles: 'content',
            news: 'content',
            blog: 'content',
            publish: 'content',
            'self-media': 'content',
            drama: 'content',
            'image-gen': 'content',
            'ai-generation': 'content',
            'knowledge-planet': 'content',
            'media-tasks': 'content',
            newsletter: 'content',
            member: 'sales',
            members: 'sales',
            vip: 'sales',
            distribution: 'sales',
            orders: 'sales',
            purchase: 'sales',
            products: 'sales',
            points: 'sales',
            commission: 'sales',
            'business-card': 'sales',
            enterprise: 'sales',
            live: 'sales',
            groups: 'sales',
            invitations: 'sales',
            checkin: 'sales',
            'edu-points': 'sales',
            wallet: 'finance',
            payment: 'finance',
            invoices: 'finance',
            subscriptions: 'finance',
            refund: 'finance',
            'cost-dashboard': 'finance',
            'fund-data': 'finance',
            stock: 'finance',
            traders: 'finance',
            'finance-ai': 'finance',
            earnings: 'finance',
            user: 'hr',
            settings: 'hr',
            profile: 'hr',
            hr: 'hr',
            teams: 'hr',
            'team-memory': 'hr',
            'team-knowledge': 'hr',
            personas: 'hr',
            recruitment: 'hr',
            onboarding: 'hr',
            developer: 'tech',
            developers: 'tech',
            docs: 'tech',
            models: 'tech',
            'models-pricing': 'tech',
            agents: 'tech',
            chat: 'tech',
            workspace: 'tech',
            workflows: 'tech',
            automations: 'tech',
            'knowledge-base': 'tech',
            'knowledge-rag': 'tech',
            'knowledge-cards': 'tech',
            'knowledge-graph': 'tech',
            knowledge: 'tech',
            memory: 'tech',
            'memory-manager': 'tech',
            context: 'tech',
            'context-compaction': 'tech',
            tools: 'tech',
            apps: 'tech',
            'app-square': 'tech',
            capabilities: 'tech',
            'capability-apps': 'tech',
            'capability-market': 'tech',
            spec: 'tech',
            skills: 'tech',
            'skills-market': 'tech',
            'mcp-projects': 'tech',
            'mcp-store': 'tech',
            plugins: 'tech',
            connectors: 'tech',
            hooks: 'tech',
            design: 'tech',
            'design-system': 'tech',
            a2a: 'tech',
            'cloud-run': 'tech',
            remote: 'tech',
            'remote-terminal': 'tech',
            'browser-pip': 'tech',
            'computer-use': 'tech',
            forge: 'tech',
            'figma-import': 'tech',
            registry: 'tech',
            subagents: 'tech',
            'super-agent': 'tech',
            'deep-research': 'tech',
            search: 'tech',
            'shared-pilot': 'tech',
            'play-beta': 'tech',
            playground: 'tech',
            sag2: 'tech',
            orchestration: 'tech',
            'task-receiver': 'tech',
            'self-healing': 'tech',
            'security-audit': 'tech',
            'rea-capabilities': 'tech',
            'gen-ui': 'tech',
            'web-tools': 'tech',
            'agent-canvas': 'tech',
            'agent-runtime': 'tech',
            'agent-timeline': 'tech',
            'agent-workbench': 'tech',
            'agent-teams': 'tech',
            'agent-kanban': 'tech',
            'agent-plan': 'tech',
            master: 'tech',
            'master-float': 'tech',
            'ai-skills': 'tech',
            domains: 'ops',
            ecosystem: 'ops',
            plaza: 'ops',
            circles: 'ops',
            asks: 'ops',
            comments: 'ops',
            favorites: 'ops',
            following: 'ops',
            notifications: 'ops',
            messages: 'ops',
            feedback: 'ops',
            help: 'ops',
            support: 'ops',
            status: 'ops',
            ranking: 'ops',
            resources: 'ops',
            assets: 'ops',
            community: 'ops',
            activities: 'ops',
            announcements: 'ops',
            topics: 'ops',
            tags: 'ops',
            letters: 'ops',
            'available-channels': 'ops',
            carte: 'ops',
            company: 'ops',
            legal: 'cs',
            agreement: 'cs',
            'business-license': 'cs',
          },
          c = (() => {
            let e = []
            for (let t of n.s1) {
              let s = t.id
              for (let a of t.sections)
                for (let t of a.capabilities)
                  for (let a of (e.push({ path: t.href, deptId: s }), t.pages ?? []))
                    e.push({ path: a.href, deptId: s })
            }
            return e
          })(),
          d = r.C.filter((e) => {
            var t
            return !(
              '/admin' === (t = e.path) ||
              t.startsWith('/admin/') ||
              l.has(t) ||
              i.some((e) => t === e || t.startsWith(`${e}/`))
            )
          }).map((e) => ({
            path: e.path,
            name: (0, a.qJ)(e.path),
            deptId: (function (e) {
              let t = o[e.split('/')[1] ?? '']
              if (t) return t
              let s = null
              for (let t of c)
                (e === t.path || e.startsWith(`${t.path}/`)) &&
                  (!s || t.path.length > s.path.length) &&
                  (s = t)
              return s?.deptId ?? 'ops'
            })(e.path),
            param: e.param,
          })),
          h = d.length
        function m(e) {
          return d.filter((t) => t.deptId === e).length
        }
        ;(r.C.filter((e) => '/admin' === e.path || e.path.startsWith('/admin/')).length, r.C.length)
      },
      899739: (e, t, s) => {
        'use strict'
        s.d(t, { S: () => o })
        var a = s(32649),
          r = s(209503),
          n = s(263120),
          l = s(190616),
          i = s(592784)
        function o({ prompt: e, label: t, variant: s = 'outline', size: c = 'sm' }) {
          let d = (0, r.useRouter)()
          return (0, a.jsxs)(l.$, {
            size: c,
            variant: s,
            onClick: () => {
              ;(i.useChatStore.setState({ draftInput: e, draftAutoSend: !0 }), d.push('/chat'))
            },
            children: [(0, a.jsx)(n.A, { 'aria-hidden': !0 }), (0, a.jsx)('span', { children: t })],
          })
        }
      },
    },
  ])
}).call(self)
;(function () {
  ;(self.webpackChunk_N_E = self.webpackChunk_N_E || []).push([
    [14371],
    {},
    (_) => {
      ;(_.O(
        0,
        [
          37937, 56262, 61469, 14187, 21865, 6236, 98946, 12977, 65741, 76844, 4242, 63247, 16190,
          2088, 42815, 49978, 1375, 14007, 60348, 9020, 39724, 33287, 17789, 31076, 47241, 16070,
          30127, 64910, 77358,
        ],
        () => _((_.s = 216070)),
      ),
        (_N_E = _.O()))
    },
  ])
}).call(self)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
