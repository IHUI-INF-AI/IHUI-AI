//! A small vocabulary for drawing interface: rounded boxes, text, icons, rings, charts.
//! All coordinates are device-independent pixels.
use crate::gfx::Gfx;
use crate::reading::{reads_rtl, shown, text_direction};
use smooth_shapes::color::Color;
use smooth_shapes::{rect, Rect};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::rc::Rc;
use windows::core::*;
use windows::Win32::Graphics::Direct2D::Common::*;
use windows::Win32::Graphics::Direct2D::*;
use windows::Win32::Graphics::DirectWrite::*;
use windows::Win32::Graphics::Dxgi::Common::DXGI_FORMAT_B8G8R8A8_UNORM;
use windows_numerics::{Matrix3x2, Vector2};

const ICONS: &str = "Segoe Fluent Icons";
/// What Windows 10 has instead. Its glyphs do not sit in the middle of their box, and two are missing.
const OLD_ICONS: &str = "Segoe MDL2 Assets";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Default)]
pub enum Align {
    #[default]
    Left,
    Center,
    Right,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TextStyle {
    pub size: f32,
    pub weight: u16,
    pub align: Align,
    pub color: Color,
    /// Break into lines instead of ending with an ellipsis.
    pub wrap: bool,
}

type Key = (u32, u16, Align, bool, bool, bool);

/// The sign that points the other way, for those that mean "back" and "further".
fn turned(glyph: char) -> char {
    match glyph {
        '\u{e76b}' => '\u{e76c}',
        '\u{e76c}' => '\u{e76b}',
        '\u{e72b}' => '\u{e72a}',
        g => g,
    }
}

/// Fonts; the same for every device.
pub struct Shared {
    dwrite: IDWriteFactory,
    old_icons: bool,
    formats: RefCell<HashMap<Key, IDWriteTextFormat>>,
    family: RefCell<(HSTRING, HSTRING)>,
    /// The language of the texts. It decides which typeface stands in for signs that the chosen one does not have.
    locale: RefCell<HSTRING>,
    /// The first of the ten digits that numbers are shown with.
    zero: Cell<char>,
    round: ID2D1StrokeStyle,
    /// Figures of equal width, so clocks and percentages do not wobble.
    tabular: IDWriteTypography,
    widths: RefCell<Widths>,
    /// Texts that did not fit where they were drawn, once somebody asked for them.
    cut: RefCell<Option<std::collections::BTreeSet<String>>>,
}

/// The size of a line of text, by its text, size, weight and digits.
type Widths = HashMap<(String, u32, u16, char), (f32, f32)>;

impl Shared {
    pub(crate) fn new(factory: &ID2D1Factory1) -> Result<Self> {
        unsafe {
            let cap = D2D1_STROKE_STYLE_PROPERTIES { startCap: D2D1_CAP_STYLE_ROUND, endCap: D2D1_CAP_STYLE_ROUND, lineJoin: D2D1_LINE_JOIN_ROUND, miterLimit: 1.0, ..Default::default() };
            let dwrite: IDWriteFactory = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)?;
            let tabular = dwrite.CreateTypography()?;
            tabular.AddFontFeature(DWRITE_FONT_FEATURE { nameTag: DWRITE_FONT_FEATURE_TAG_TABULAR_FIGURES, parameter: 1 })?;
            let mut s = Self {
                dwrite,
                old_icons: false,
                tabular,
                widths: Default::default(),
                cut: Default::default(),
                formats: Default::default(),
                family: RefCell::new(("Segoe UI Variable Text".into(), "Segoe UI Variable Display".into())),
                locale: Default::default(),
                zero: Cell::new('0'),
                round: factory.cast::<ID2D1Factory>()?.CreateStrokeStyle(&cap, None)?,
            };
            s.old_icons = !s.has_family(ICONS);
            Ok(s)
        }
    }
    /// Empty name: the system's own typeface.
    pub fn set_family(&self, name: &str) {
        let sys = name.is_empty() || !self.has_family(name);
        *self.family.borrow_mut() = if sys { ("Segoe UI Variable Text".into(), "Segoe UI Variable Display".into()) } else { (name.into(), name.into()) };
        self.formats.borrow_mut().clear();
        self.widths.borrow_mut().clear();
    }
    /// Texts that were drawn since the last call and had to be cut. Nothing is collected before the first one.
    pub fn cut(&self) -> Vec<String> {
        self.cut.replace(Some(Default::default())).into_iter().flatten().collect()
    }
    /// A tag such as `ja-JP`, and the first of its digits. Returns whether that is news.
    pub fn set_locale(&self, tag: &str, zero: char) -> bool {
        let news = self.zero.replace(zero) != zero || *self.locale.borrow() != tag;
        if news {
            *self.locale.borrow_mut() = tag.into();
            self.formats.borrow_mut().clear();
            self.widths.borrow_mut().clear();
        }
        news
    }
    /// The typefaces there are, by the names they have in the language of the texts. Those made of signs are left out, since
    /// nobody could read anything in them.
    pub fn families(&self) -> Vec<String> {
        let name = |c: &IDWriteFontCollection, i: u32| -> Result<Option<String>> {
            unsafe {
                let f = c.GetFontFamily(i)?;
                if f.GetFont(0)?.IsSymbolFont().as_bool() {
                    return Ok(None);
                }
                let names = f.GetFamilyNames()?;
                let (mut at, mut ok) = (0, BOOL(0));
                for l in [&*self.locale.borrow(), h!("en-us")] {
                    if !ok.as_bool() {
                        names.FindLocaleName(l, &mut at, &mut ok)?;
                    }
                }
                let at = if ok.as_bool() { at } else { 0 };
                let mut text = vec![0; names.GetStringLength(at)? as usize + 1];
                names.GetString(at, &mut text)?;
                Ok(Some(String::from_utf16_lossy(&text[..text.len() - 1])))
            }
        };
        let mut c = None;
        let count = unsafe { self.dwrite.GetSystemFontCollection(&mut c, true).ok().and(c.as_ref()).map_or(0, |c| c.GetFontFamilyCount()) };
        let mut all: Vec<String> = c.iter().flat_map(|c| (0..count).filter_map(|i| name(c, i).ok().flatten())).collect();
        all.sort_by_cached_key(|n| n.to_lowercase());
        all.dedup();
        all
    }
    pub fn has_family(&self, name: &str) -> bool {
        unsafe {
            let mut c = None;
            let (mut i, mut ok) = (0, BOOL(0));
            self.dwrite.GetSystemFontCollection(&mut c, false).is_ok() && c.is_some_and(|c: IDWriteFontCollection| c.FindFamilyName(&HSTRING::from(name), &mut i, &mut ok).is_ok()) && ok.as_bool()
        }
    }
    fn format(&self, size: f32, weight: u16, align: Align, wrap: bool, icon: bool, rtl: bool) -> Result<IDWriteTextFormat> {
        let key = ((size * 100.0) as u32, weight, align, wrap, icon, rtl);
        if let Some(f) = self.formats.borrow().get(&key) {
            return Ok(f.clone());
        }
        unsafe {
            let fam = self.family.borrow();
            let name = if icon {
                HSTRING::from(if self.old_icons { OLD_ICONS } else { ICONS })
            } else if size >= 18.0 {
                fam.1.clone()
            } else {
                fam.0.clone()
            };
            let f = self.dwrite.CreateTextFormat(&name, None, DWRITE_FONT_WEIGHT(weight as i32), DWRITE_FONT_STYLE_NORMAL, DWRITE_FONT_STRETCH_NORMAL, size, &*self.locale.borrow())?;
            f.SetTextAlignment(match align {
                Align::Left => DWRITE_TEXT_ALIGNMENT_LEADING,
                Align::Center => DWRITE_TEXT_ALIGNMENT_CENTER,
                Align::Right => DWRITE_TEXT_ALIGNMENT_TRAILING,
            })?;
            if rtl {
                f.SetReadingDirection(DWRITE_READING_DIRECTION_RIGHT_TO_LEFT)?;
            }
            f.SetParagraphAlignment(if wrap { DWRITE_PARAGRAPH_ALIGNMENT_NEAR } else { DWRITE_PARAGRAPH_ALIGNMENT_CENTER })?;
            f.SetWordWrapping(if wrap { DWRITE_WORD_WRAPPING_WRAP } else { DWRITE_WORD_WRAPPING_NO_WRAP })?;
            if !icon {
                let dots = self.dwrite.CreateEllipsisTrimmingSign(&f)?;
                f.SetTrimming(&DWRITE_TRIMMING { granularity: DWRITE_TRIMMING_GRANULARITY_CHARACTER, ..Default::default() }, &dots)?;
            }
            self.formats.borrow_mut().insert(key, f.clone());
            Ok(f)
        }
    }
    /// The layout's edge and the direction of its text are independent.
    fn text_format(&self, text: &str, t: TextStyle, mirrored: bool) -> Result<(IDWriteTextFormat, bool)> {
        let (rtl, swap) = text_direction(text, mirrored);
        let align = match t.align {
            Align::Left if swap => Align::Right,
            Align::Right if swap => Align::Left,
            a => a,
        };
        Ok((self.format(t.size, t.weight, align, t.wrap, false, rtl)?, rtl))
    }
    fn layout(&self, text: &str, size: f32, weight: u16, wrap: Option<f32>, rtl: bool) -> Result<IDWriteTextLayout> {
        unsafe {
            let f = self.format(size, weight, Align::Left, wrap.is_some(), false, rtl)?;
            let l = self.dwrite.CreateTextLayout(&text.encode_utf16().collect::<Vec<_>>(), &f, wrap.unwrap_or(1e5), 1e5)?;
            l.SetTypography(&self.tabular, DWRITE_TEXT_RANGE { startPosition: 0, length: u32::MAX })?;
            Ok(l)
        }
    }
    /// Width and height of one line, or of a wrapped paragraph.
    pub fn measure(&self, text: &str, size: f32, weight: u16, wrap: Option<f32>) -> (f32, f32) {
        self.measured(text, size, weight, wrap, self.zero.get())
    }
    fn measured(&self, text: &str, size: f32, weight: u16, wrap: Option<f32>, zero: char) -> (f32, f32) {
        let key = (text.to_string(), (size * 100.0) as u32, weight, zero);
        if let Some(m) = self.widths.borrow().get(&key).filter(|_| wrap.is_none()) {
            return *m;
        }
        let mut m = DWRITE_TEXT_METRICS::default();
        let rtl = reads_rtl(text);
        let Ok(()) = self.layout(&shown(text, zero, rtl), size, weight, wrap, rtl).and_then(|l| unsafe { l.GetMetrics(&mut m) }) else { return (0.0, 0.0) };
        let out = (m.widthIncludingTrailingWhitespace, m.height);
        if wrap.is_none() {
            let mut w = self.widths.borrow_mut();
            if w.len() > 2000 {
                w.clear();
            }
            w.insert(key, out);
        }
        out
    }
    /// How far below the middle of the line its letters stand.
    pub fn baseline(&self, text: &str, size: f32, weight: u16) -> f32 {
        let (mut m, mut n) = ([DWRITE_LINE_METRICS::default()], 0);
        let ok = self.layout(text, size, weight, None, reads_rtl(text)).and_then(|l| unsafe { l.GetLineMetrics(Some(&mut m), &mut n) });
        if ok.is_ok() {
            m[0].baseline - m[0].height / 2.0
        } else {
            0.0
        }
    }
    /// One line of what somebody types, with its own digits. It is exactly as wide as the text, so that places in it count
    /// from its left edge. `rtl`: how it is read.
    fn line(&self, text: &str, size: f32, weight: u16, rtl: bool) -> Result<(IDWriteTextLayout, f32)> {
        unsafe {
            let f = self.format(size, weight, Align::Left, false, false, rtl)?;
            let l = self.dwrite.CreateTextLayout(&text.encode_utf16().collect::<Vec<_>>(), &f, 1e5, 1e5)?;
            // It fits, so a rounding must not end it with an ellipsis.
            l.SetTrimming(&DWRITE_TRIMMING::default(), None)?;
            l.SetTypography(&self.tabular, DWRITE_TEXT_RANGE { startPosition: 0, length: u32::MAX })?;
            let mut m = DWRITE_TEXT_METRICS::default();
            l.GetMetrics(&mut m)?;
            l.SetMaxWidth(m.widthIncludingTrailingWhitespace)?;
            Ok((l, m.widthIncludingTrailingWhitespace))
        }
    }
    /// How wide a typed line is.
    pub fn typed(&self, text: &str, size: f32, weight: u16, rtl: bool) -> f32 {
        self.line(text, size, weight, rtl).map_or(0.0, |l| l.1)
    }
    /// How far from the left edge of a typed line the caret stands behind so many characters.
    pub fn caret_at(&self, text: &str, size: f32, weight: u16, at: usize, rtl: bool) -> f32 {
        let Ok((l, w)) = self.line(text, size, weight, rtl) else { return 0.0 };
        // The ends are at the edges, also when the first or the last word runs the other way.
        if at == 0 || at >= text.chars().count() {
            return if (at == 0) == rtl { w } else { 0.0 };
        }
        // Behind the character before it, as that is where the next one goes.
        let units = |n: usize| text.chars().take(n).map(char::len_utf16).sum::<usize>() as u32;
        let (mut x, mut y, mut m) = (0.0, 0.0, DWRITE_HIT_TEST_METRICS::default());
        match unsafe { l.HitTestTextPosition(units(at - 1), true, &mut x, &mut y, &mut m) } {
            Ok(()) => x,
            Err(_) => 0.0,
        }
    }
    /// Where the characters from `from` to `to` are: left and right edges, counted from the left edge of a typed line. There
    /// are several pieces where words run in both directions.
    pub fn pieces(&self, text: &str, size: f32, weight: u16, (from, to): (usize, usize), rtl: bool) -> Vec<(f32, f32)> {
        let units = |n: usize| text.chars().take(n).map(char::len_utf16).sum::<usize>();
        let (at, end) = (units(from), units(to));
        let Some((l, _)) = self.line(text, size, weight, rtl).ok().filter(|_| at < end) else { return vec![] };
        // Never more pieces than characters.
        let mut found = vec![DWRITE_HIT_TEST_METRICS::default(); end - at];
        let mut n = 0;
        if unsafe { l.HitTestTextRange(at as u32, (end - at) as u32, 0.0, 0.0, Some(&mut found), &mut n) }.is_err() {
            return vec![];
        }
        let mut all: Vec<(f32, f32)> = vec![];
        for m in found.iter().take(n as usize) {
            let (mut left, mut right) = (m.left, m.left + m.width);
            // Pieces that touch are one.
            all.retain(|p| {
                let touch = p.0 <= right + 0.5 && left <= p.1 + 0.5;
                if touch {
                    (left, right) = (left.min(p.0), right.max(p.1));
                }
                !touch
            });
            all.push((left, right));
        }
        all
    }
    /// Which character of a typed line is at `x`, counted from its left edge.
    pub fn char_at(&self, text: &str, size: f32, weight: u16, x: f32, rtl: bool) -> usize {
        unsafe {
            let (mut trail, mut inside, mut m) = (BOOL(0), BOOL(0), DWRITE_HIT_TEST_METRICS::default());
            let Ok((l, w)) = self.line(text, size, weight, rtl) else { return 0 };
            if rtl && (x <= 0.0 || x >= w) {
                return if x <= 0.0 { text.chars().count() } else { 0 };
            }
            if l.HitTestPoint(x, 1.0, &mut trail, &mut inside, &mut m).is_err() {
                return 0;
            }
            let u16s = m.textPosition as usize + if trail.as_bool() { m.length as usize } else { 0 };
            let mut n = 0;
            text.chars()
                .take_while(|c| {
                    n += c.len_utf16();
                    n <= u16s
                })
                .count()
        }
    }
}

/// An image in main memory; uploaded once per device.
pub struct Bitmap {
    pub w: u32,
    pub h: u32,
    /// Premultiplied BGRA.
    pub bgra: Vec<u8>,
    gpu: RefCell<Option<(u64, ID2D1Bitmap1)>>,
}

impl Bitmap {
    pub fn new(w: u32, h: u32, bgra: Vec<u8>) -> Rc<Bitmap> {
        assert_eq!(bgra.len(), (w * h * 4) as usize);
        Rc::new(Bitmap { w, h, bgra, gpu: RefCell::new(None) })
    }
}

pub struct Painter<'a> {
    dc: &'a ID2D1DeviceContext,
    gfx: &'a Gfx,
    base: Matrix3x2,
    pub scale: f32,
    pub size: (f32, f32),
    /// What can really be seen of the area; anything outside is not worth drawing.
    seen: Rect,
    clips: Vec<Rect>,
    mirrored: bool,
    /// Texts keep the digits they have.
    verbatim: Cell<bool>,
}

fn c(v: Color) -> D2D1_COLOR_F {
    D2D1_COLOR_F { r: v.r, g: v.g, b: v.b, a: v.a }
}
fn r(v: Rect) -> D2D_RECT_F {
    D2D_RECT_F { left: v.x, top: v.y, right: v.right(), bottom: v.bottom() }
}
fn v2(x: f32, y: f32) -> Vector2 {
    Vector2 { X: x, Y: y }
}

impl<'a> Painter<'a> {
    pub(crate) fn new(dc: &'a ID2D1DeviceContext, gfx: &'a Gfx, base: Matrix3x2, scale: f32, size: (f32, f32)) -> Self {
        unsafe {
            dc.SetTransform(&base);
            dc.SetTextAntialiasMode(D2D1_TEXT_ANTIALIAS_MODE_GRAYSCALE);
        }
        Self { dc, gfx, base, scale, size, seen: rect(0.0, 0.0, size.0, size.1), clips: vec![], mirrored: false, verbatim: Cell::new(false) }
    }
    /// Lay everything out from right to left. Who draws goes on counting from the left; only here it is turned around.
    /// Pictures, rings and the letters themselves stay as they are.
    pub fn mirror(&mut self, on: bool) {
        self.mirrored = on;
    }
    pub fn mirrored(&self) -> bool {
        self.mirrored
    }
    /// Draws what somebody has copied: with the digits it has, whatever the language.
    pub fn verbatim(&self, draw: impl FnOnce()) {
        let before = self.verbatim.replace(true);
        draw();
        self.verbatim.set(before);
    }
    fn zero(&self) -> char {
        if self.verbatim.get() {
            '0'
        } else {
            self.gfx.shared.zero.get()
        }
    }
    /// Where something really goes.
    fn at(&self, a: Rect) -> Rect {
        if self.mirrored {
            a.mirror(self.size.0)
        } else {
            a
        }
    }
    fn at_x(&self, x: f32) -> f32 {
        if self.mirrored {
            self.size.0 - x
        } else {
            x
        }
    }
    pub fn shared(&self) -> &'a Shared {
        &self.gfx.shared
    }
    pub fn area(&self) -> Rect {
        rect(0.0, 0.0, self.size.0, self.size.1)
    }
    /// Whether any of `a` shows.
    pub fn sees(&self, a: Rect) -> bool {
        let a = self.at(a);
        a.x < self.seen.right() && a.right() > self.seen.x && a.y < self.seen.bottom() && a.bottom() > self.seen.y
    }
    fn brush(&self, col: Color) -> Option<ID2D1SolidColorBrush> {
        unsafe { self.dc.CreateSolidColorBrush(&c(col), None).ok() }
    }
    fn gradient(&self, stops: &[(f32, Color)], a: (f32, f32), b: (f32, f32)) -> Option<ID2D1LinearGradientBrush> {
        unsafe {
            let s: Vec<_> = stops.iter().map(|s| D2D1_GRADIENT_STOP { position: s.0, color: c(s.1) }).collect();
            let col = self.dc.cast::<ID2D1RenderTarget>().ok()?.CreateGradientStopCollection(&s, D2D1_GAMMA_2_2, D2D1_EXTEND_MODE_CLAMP).ok()?;
            self.dc.CreateLinearGradientBrush(&D2D1_LINEAR_GRADIENT_BRUSH_PROPERTIES { startPoint: v2(a.0, a.1), endPoint: v2(b.0, b.1) }, None, &col).ok()
        }
    }
    pub fn fill(&self, a: Rect, radius: f32, col: Color) {
        if col.a <= 0.0 || a.w <= 0.0 || a.h <= 0.0 || !self.sees(a) {
            return;
        }
        let a = self.at(a);
        let q = radius.min(a.w / 2.0).min(a.h / 2.0);
        if let Some(b) = self.brush(col) {
            unsafe { self.dc.FillRoundedRectangle(&D2D1_ROUNDED_RECT { rect: r(a), radiusX: q, radiusY: q }, &b) }
        }
    }
    pub fn fill_gradient(&self, a: Rect, radius: f32, stops: &[(f32, Color)], horizontal: bool) {
        let q = radius.min(a.w / 2.0).min(a.h / 2.0);
        let start = (self.at_x(a.x), a.y);
        let end = if horizontal { (self.at_x(a.right()), a.y) } else { (start.0, a.bottom()) };
        let a = self.at(a);
        if let Some(b) = self.gradient(stops, start, end) {
            unsafe { self.dc.FillRoundedRectangle(&D2D1_ROUNDED_RECT { rect: r(a), radiusX: q, radiusY: q }, &b) }
        }
    }
    pub fn stroke(&self, a: Rect, radius: f32, width: f32, col: Color) {
        let a = self.at(a).inset(width / 2.0, width / 2.0);
        let q = (radius - width / 2.0).max(0.0).min(a.w / 2.0).min(a.h / 2.0);
        if let Some(b) = self.brush(col) {
            unsafe { self.dc.DrawRoundedRectangle(&D2D1_ROUNDED_RECT { rect: r(a), radiusX: q, radiusY: q }, &b, width, None) }
        }
    }
    pub fn circle(&self, x: f32, y: f32, radius: f32, col: Color) {
        if let Some(b) = self.brush(col) {
            unsafe { self.dc.FillEllipse(&D2D1_ELLIPSE { point: v2(self.at_x(x), y), radiusX: radius, radiusY: radius }, &b) }
        }
    }
    fn path(&self, build: impl FnOnce(&ID2D1GeometrySink)) -> Option<ID2D1PathGeometry1> {
        unsafe {
            let g = self.gfx.factory.CreatePathGeometry().ok()?;
            let s = g.Open().ok()?;
            build(&s);
            s.Close().ok()?;
            Some(g)
        }
    }
    /// An arc from twelve o'clock, clockwise; `from` and `to` in 0..=1.
    #[allow(clippy::too_many_arguments)]
    pub fn arc(&self, x: f32, y: f32, radius: f32, width: f32, from: f32, to: f32, col: Color) {
        let len = (to - from).clamp(0.0, 1.0);
        if len <= 0.002 {
            return;
        }
        // It begins at the top and runs like a clock in every language.
        let x = self.at_x(x);
        if len >= 0.999 {
            if let Some(b) = self.brush(col) {
                unsafe { self.dc.DrawEllipse(&D2D1_ELLIPSE { point: v2(x, y), radiusX: radius, radiusY: radius }, &b, width, None) }
            }
            return;
        }
        let at = |t: f32| {
            let (s, c) = (t * std::f32::consts::TAU).sin_cos();
            v2(x + radius * s, y - radius * c)
        };
        let g = self.path(|s| unsafe {
            s.BeginFigure(at(from), D2D1_FIGURE_BEGIN_HOLLOW);
            s.AddArc(&D2D1_ARC_SEGMENT {
                point: at(from + len),
                size: D2D_SIZE_F { width: radius, height: radius },
                rotationAngle: 0.0,
                sweepDirection: D2D1_SWEEP_DIRECTION_CLOCKWISE,
                arcSize: if len > 0.5 { D2D1_ARC_SIZE_LARGE } else { D2D1_ARC_SIZE_SMALL },
            });
            s.EndFigure(D2D1_FIGURE_END_OPEN);
        });
        if let (Some(g), Some(b)) = (g, self.brush(col)) {
            unsafe { self.dc.DrawGeometry(&g, &b, width, &self.gfx.shared.round) }
        }
    }
    /// Closed outlines filled with a colour, counted from the corner of `a`. One inside of another is a hole.
    pub fn contours(&self, all: &[Vec<(f32, f32)>], a: Rect, col: Color) {
        let a = self.at(a);
        let g = self.path(|s| unsafe {
            for o in all {
                let Some((first, rest)) = o.split_first() else { continue };
                s.BeginFigure(v2(a.x + first.0, a.y + first.1), D2D1_FIGURE_BEGIN_FILLED);
                rest.iter().for_each(|p| s.AddLine(v2(a.x + p.0, a.y + p.1)));
                s.EndFigure(D2D1_FIGURE_END_CLOSED);
            }
        });
        if let (Some(g), Some(b)) = (g, self.brush(col)) {
            unsafe { self.dc.FillGeometry(&g, &b, None) }
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub fn ring(&self, x: f32, y: f32, radius: f32, width: f32, value: f32, col: Color, track: Color) {
        self.arc(x, y, radius, width, 0.0, 1.0, track);
        self.arc(x, y, radius, width, 0.0, value.clamp(0.0, 1.0), col);
    }
    /// A smooth line through `values` (0..=1, in the order one reads), optionally with a soft fill below.
    pub fn chart(&self, a: Rect, values: &[f32], width: f32, col: Color, fill: bool) {
        if values.len() < 2 {
            return;
        }
        let step = a.w / (values.len() - 1) as f32;
        let p = |i: usize| (self.at_x(a.x + i as f32 * step), a.bottom() - values[i].clamp(0.0, 1.0) * a.h);
        let curve = |s: &ID2D1GeometrySink| unsafe {
            for i in 1..values.len() {
                let (p0, p1) = (p(i - 1), p(i));
                let mx = (p0.0 + p1.0) / 2.0;
                s.AddBezier(&D2D1_BEZIER_SEGMENT { point1: v2(mx, p0.1), point2: v2(mx, p1.1), point3: v2(p1.0, p1.1) });
            }
        };
        if fill {
            let g = self.path(|s| unsafe {
                s.BeginFigure(v2(p(0).0, a.bottom()), D2D1_FIGURE_BEGIN_FILLED);
                s.AddLine(v2(p(0).0, p(0).1));
                curve(s);
                s.AddLine(v2(p(values.len() - 1).0, a.bottom()));
                s.EndFigure(D2D1_FIGURE_END_CLOSED);
            });
            if let (Some(g), Some(b)) = (g, self.gradient(&[(0.0, col.alpha(col.a * 0.35)), (1.0, col.alpha(0.0))], (a.x, a.y), (a.x, a.bottom()))) {
                unsafe { self.dc.FillGeometry(&g, &b, None) }
            }
        }
        let g = self.path(|s| unsafe {
            s.BeginFigure(v2(p(0).0, p(0).1), D2D1_FIGURE_BEGIN_HOLLOW);
            curve(s);
            s.EndFigure(D2D1_FIGURE_END_OPEN);
        });
        if let (Some(g), Some(b)) = (g, self.brush(col)) {
            unsafe { self.dc.DrawGeometry(&g, &b, width, &self.gfx.shared.round) }
        }
    }
    /// One line, vertically centred in `a`, ending with an ellipsis when it does not fit.
    pub fn text(&self, s: &str, a: Rect, t: TextStyle) {
        if let Some(cut) = self.gfx.shared.cut.borrow_mut().as_mut() {
            let (w, h) = self.gfx.shared.measured(s, t.size, t.weight, t.wrap.then_some(a.w), self.zero());
            if a.w > 0.0 && if t.wrap { h > a.h + 0.5 } else { w > a.w + 0.05 } {
                cut.insert(s.to_string());
            }
        }
        if s.is_empty() || a.w <= 0.0 || !self.sees(a) {
            return;
        }
        let Some(b) = self.brush(t.color) else { return };
        unsafe {
            let sh = &self.gfx.shared;
            let Ok((f, rtl)) = sh.text_format(s, t, self.mirrored) else { return };
            let shown = shown(s, self.zero(), rtl);
            let a = self.at(a);
            let utf: Vec<u16> = shown.encode_utf16().collect();
            let Ok(l) = sh.dwrite.CreateTextLayout(&utf, &f, a.w, a.h) else { return };
            let _ = l.SetTypography(&sh.tabular, DWRITE_TEXT_RANGE { startPosition: 0, length: utf.len() as u32 });
            // The marks above and below Arabic letters may stick out of a line; its sides are kept by the ellipsis.
            let clip = if rtl && !t.wrap { D2D1_DRAW_TEXT_OPTIONS_NONE } else { D2D1_DRAW_TEXT_OPTIONS_CLIP };
            self.dc.DrawTextLayout(v2(a.x, a.y), &l, &b, D2D1_DRAW_TEXT_OPTIONS_ENABLE_COLOR_FONT | clip);
        }
    }
    /// What somebody has typed or copied: whole, with the digits it has, and from the side where the layout begins. It is laid
    /// out just as `caret_at` and `pieces` see it, so a space at the end counts too.
    pub fn typed(&self, s: &str, a: Rect, size: f32, weight: u16, col: Color, rtl: bool) {
        let (Some(b), Ok((l, w))) = (self.brush(col), self.gfx.shared.line(s, size, weight, rtl)) else { return };
        let at = self.at(rect(a.x, a.y, w, a.h));
        unsafe {
            let _ = l.SetMaxHeight(at.h);
            // As in `text`, what sticks out on the left is cut off, and nothing on the right.
            let clip = if rtl || l.SetMaxWidth(w + 1000.0).is_err() { D2D1_DRAW_TEXT_OPTIONS_NONE } else { D2D1_DRAW_TEXT_OPTIONS_CLIP };
            self.dc.DrawTextLayout(v2(at.x, at.y), &l, &b, D2D1_DRAW_TEXT_OPTIONS_ENABLE_COLOR_FONT | clip);
        }
    }
    pub fn measure(&self, s: &str, size: f32, weight: u16) -> f32 {
        self.gfx.shared.measured(s, size, weight, None, self.zero()).0
    }
    /// How high the text gets when it is broken into lines of this width.
    pub fn height(&self, s: &str, size: f32, weight: u16, w: f32) -> f32 {
        self.gfx.shared.measured(s, size, weight, Some(w), self.zero()).1
    }
    /// A glyph from the system icon font, centred in `a`.
    pub fn icon(&self, glyph: char, a: Rect, size: f32, col: Color) {
        if !self.sees(a) {
            return;
        }
        let Some(b) = self.brush(col) else { return };
        unsafe {
            let sh = &self.gfx.shared;
            let Ok(f) = sh.format(size, 400, Align::Center, false, true, false) else { return };
            let mut buf = [0u16; 2];
            let mut grow = self.at(a).inset(-size, -size);
            let glyph = match if self.mirrored { turned(glyph) } else { glyph } {
                '\u{eea0}' if sh.old_icons => '\u{e7f1}',
                '\u{ed1a}' if sh.old_icons => '\u{e7b3}',
                g => g,
            };
            let text = glyph.encode_utf16(&mut buf);
            if sh.old_icons {
                if let Ok(o) = sh.dwrite.CreateTextLayout(text, &f, grow.w, grow.h).and_then(|l| l.GetOverhangMetrics()) {
                    grow = grow.offset((o.left - o.right) / 2.0, (o.top - o.bottom) / 2.0);
                }
            }
            self.dc.DrawText(text, &f, &r(grow), &b, D2D1_DRAW_TEXT_OPTIONS_NONE, DWRITE_MEASURING_MODE_NATURAL);
        }
    }
    fn upload(&self, b: &Bitmap) -> Option<ID2D1Bitmap1> {
        let gen = self.gfx.generation();
        if let Some((g, x)) = b.gpu.borrow().as_ref() {
            if *g == gen {
                return Some(x.clone());
            }
        }
        let made = unsafe {
            self.dc.CreateBitmap(
                D2D_SIZE_U { width: b.w, height: b.h },
                Some(b.bgra.as_ptr() as _),
                b.w * 4,
                &D2D1_BITMAP_PROPERTIES1 {
                    pixelFormat: D2D1_PIXEL_FORMAT { format: DXGI_FORMAT_B8G8R8A8_UNORM, alphaMode: D2D1_ALPHA_MODE_PREMULTIPLIED },
                    dpiX: 96.0,
                    dpiY: 96.0,
                    ..Default::default()
                },
            )
        }
        .ok()?;
        *b.gpu.borrow_mut() = Some((gen, made.clone()));
        Some(made)
    }
    /// The image covering `a` (cropped, never stretched), with rounded corners.
    pub fn image(&self, b: &Bitmap, a: Rect, radius: f32, opacity: f32) {
        if !self.sees(a) {
            return;
        }
        let Some(img) = self.upload(b) else { return };
        let a = self.at(a);
        let k = (a.w / b.w as f32).max(a.h / b.h as f32);
        let (w, h) = (b.w as f32 * k, b.h as f32 * k);
        let m = Matrix3x2 { M11: k, M12: 0.0, M21: 0.0, M22: k, M31: a.cx() - w / 2.0, M32: a.cy() - h / 2.0 };
        unsafe {
            let props = D2D1_BITMAP_BRUSH_PROPERTIES1 { extendModeX: D2D1_EXTEND_MODE_CLAMP, extendModeY: D2D1_EXTEND_MODE_CLAMP, interpolationMode: D2D1_INTERPOLATION_MODE_HIGH_QUALITY_CUBIC };
            let bp = D2D1_BRUSH_PROPERTIES { opacity, transform: m };
            if let Ok(br) = self.dc.CreateBitmapBrush(&img, Some(&props), Some(&bp)) {
                self.dc.FillRoundedRectangle(&D2D1_ROUNDED_RECT { rect: r(a), radiusX: radius, radiusY: radius }, &br);
            }
        }
    }
    /// The whole image inside `a`, keeping its shape.
    pub fn image_fit(&self, b: &Bitmap, a: Rect, opacity: f32) {
        if !self.sees(a) {
            return;
        }
        let Some(img) = self.upload(b) else { return };
        let k = (a.w / b.w as f32).min(a.h / b.h as f32);
        let to = r(self.at(a).center(b.w as f32 * k, b.h as f32 * k));
        unsafe { self.dc.DrawBitmap(&img, Some(&to), opacity, D2D1_INTERPOLATION_MODE_HIGH_QUALITY_CUBIC, None, None) }
    }
    /// Draw inside `r` as if it were a painter of its own.
    pub fn inner(&mut self, r: Rect, draw: impl FnOnce(&mut Painter)) {
        let r = self.at(r);
        let base = Matrix3x2 { M31: self.base.M31 + r.x * self.scale, M32: self.base.M32 + r.y * self.scale, ..self.base };
        let mut p = Painter::new(self.dc, self.gfx, base, self.scale, (r.w, r.h));
        // Things may stick out of `r`, so only the outer limits count.
        p.seen = self.seen.offset(-r.x, -r.y);
        p.mirrored = self.mirrored;
        draw(&mut p);
        drop(p);
        unsafe { self.dc.SetTransform(&self.base) }
    }
    pub fn clip(&mut self, a: Rect) {
        let a = self.at(a);
        unsafe { self.dc.PushAxisAlignedClip(&r(a), D2D1_ANTIALIAS_MODE_PER_PRIMITIVE) }
        self.clips.push(self.seen);
        let s = self.seen;
        let (x, y) = (s.x.max(a.x), s.y.max(a.y));
        self.seen = rect(x, y, (s.right().min(a.right()) - x).max(0.0), (s.bottom().min(a.bottom()) - y).max(0.0));
    }
    pub fn unclip(&mut self) {
        if let Some(s) = self.clips.pop() {
            self.seen = s;
            unsafe { self.dc.PopAxisAlignedClip() }
        }
    }
    /// Black pixels of a rounded, blurred box: the shadow texture.
    pub(crate) fn raw(&self, w: u32, h: u32, bgra: &[u8]) {
        let b = Bitmap { w, h, bgra: bgra.to_vec(), gpu: RefCell::new(None) };
        if let Some(img) = self.upload(&b) {
            unsafe { self.dc.DrawBitmap(&img, Some(&r(rect(0.0, 0.0, w as f32 / self.scale, h as f32 / self.scale))), 1.0, D2D1_INTERPOLATION_MODE_NEAREST_NEIGHBOR, None, None) }
        }
    }
}

impl Drop for Painter<'_> {
    fn drop(&mut self) {
        while !self.clips.is_empty() {
            self.unclip();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_format_reads_both_languages_without_moving_the_layout_edge() -> Result<()> {
        let fonts = Gfx::fonts()?;
        for (locale, mirrored) in [("en-US", false), ("ar-SA", true)] {
            fonts.set_locale(locale, '0');
            for (s, rtl) in [("Smooth שלום!", true), ("مرحبا (12%)", true), ("Settings", false), ("482 913", false)] {
                for align in [Align::Left, Align::Center, Align::Right] {
                    let style = TextStyle { size: 14.0, weight: 400, align, color: Color::WHITE, wrap: false };
                    let (format, reading) = fonts.text_format(s, style, mirrored)?;
                    let expected_alignment = match align {
                        Align::Center => DWRITE_TEXT_ALIGNMENT_CENTER,
                        Align::Left if mirrored == rtl => DWRITE_TEXT_ALIGNMENT_LEADING,
                        Align::Right if mirrored != rtl => DWRITE_TEXT_ALIGNMENT_LEADING,
                        _ => DWRITE_TEXT_ALIGNMENT_TRAILING,
                    };
                    assert_eq!(reading, rtl);
                    unsafe {
                        assert_eq!(format.GetReadingDirection(), if rtl { DWRITE_READING_DIRECTION_RIGHT_TO_LEFT } else { DWRITE_READING_DIRECTION_LEFT_TO_RIGHT });
                        assert_eq!(format.GetTextAlignment(), expected_alignment);
                    }
                }
            }
        }
        Ok(())
    }
}
