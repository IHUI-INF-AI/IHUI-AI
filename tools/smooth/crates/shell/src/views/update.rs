//! A new version: what is new in it, and the button that brings it.
use super::welcome::mark;
use crate::state::*;
use crate::ui::*;
use smooth_compose::painter::Shared;
use smooth_core::i18n::tr;
use smooth_core::release::{Note, Release, Version};
use smooth_core::{rect, Rect};

const W: f32 = 440.0;
const PAD: f32 = 22.0;
const HEAD: f32 = 46.0;
const FOOT: f32 = 38.0;
/// The notes scroll when there are more than fit in here.
const NOTES: f32 = 280.0;

/// Each note with its place in a column of this width, and the height of them all.
fn places<'a>(sh: &Shared, r: &'a Release, w: f32) -> (Vec<(&'a Note, Rect)>, f32) {
    let mut y = 0.0;
    let list = r.notes.iter().enumerate().map(|(i, n)| {
        let (text, x, size, weight, gap) = match n {
            Note::Head(t) => (t, 0.0, 12.5, 600, if i > 0 { 12.0 } else { 0.0 }),
            Note::Item(t) => (t, 16.0, 13.0, 400, 7.0),
            Note::Text(t) => (t, 0.0, 13.0, 400, 7.0),
        };
        let h = sh.measure(text, size, weight, Some(w - x)).1.ceil();
        y += if i > 0 { gap } else { 0.0 };
        let at = rect(x, y, w - x, h);
        y += h;
        (n, at)
    });
    (list.collect(), y)
}
/// Room for what went wrong, if something did.
fn trouble(st: &State, sh: &Shared) -> f32 {
    match &st.update.stage {
        Stage::Failed(e) => 16.0 + sh.measure(e, 12.5, 400, Some(W - 2.0 * PAD)).1.ceil().min(68.0),
        _ => 0.0,
    }
}

pub fn size(st: &State, sh: &Shared, ctx: Ctx) -> (f32, f32) {
    let notes = st.update.release.as_ref().map_or(0.0, |r| places(sh, r, W - 2.0 * PAD).1);
    let notes = if notes > 0.0 { notes.min(NOTES) + 16.0 } else { 0.0 };
    (W, (PAD + HEAD + notes + trouble(st, sh) + 18.0 + FOOT + PAD - 4.0).min(ctx.h - 24.0))
}

pub fn draw(ui: &mut Ui) {
    let (st, c) = (ui.st, ui.c);
    let u = &st.update;
    let mut a = ui.p.area().inset(PAD, PAD);
    a.h += 4.0;
    let mut head = a.cut_top(HEAD);
    ui.icon_button(rect(head.right() - 26.0, head.y - 4.0, 30.0, 30.0), g::CLOSE, tr("Close"), Act::Close);
    head.cut_right(34.0);
    mark(ui, head.cut_left(40.0).center(38.0, 38.0));
    head.cut_left(14.0);
    let own = Version::own();
    let newer = u.newer().is_some();
    let shown = u.release.as_ref().map_or(own, |r| r.version);
    ui.text(&format!("{} {shown}", smooth_core::APP), rect(head.x, head.y + 1.0, head.w, 25.0), 19.0, 600, c.text);
    let sub = match (&u.stage, newer) {
        (_, true) => tr("You have {}").replace("{}", &own.to_string()),
        (Stage::Looking, _) => tr("Looking for a new version…").into(),
        _ => tr("This is the newest version").into(),
    };
    ui.text(&sub, rect(head.x, head.y + 26.0, head.w, 18.0), 12.5, 400, c.dim);

    let mut foot = a.cut_bottom(FOOT);
    a.cut_bottom(18.0);
    if let Stage::Failed(e) = &u.stage {
        let r = a.cut_bottom(trouble(st, ui.p.shared()));
        ui.para(e, rect(r.x, r.y + 16.0, r.w, r.h - 16.0), 12.5, c.bad);
    }
    if let Some(r) = &u.release {
        a.cut_top(16.0);
        let h = places(ui.p.shared(), r, a.w).1;
        if h > 0.0 {
            ui.out.body = Some((a, h));
        }
        if !u.busy() {
            let label = tr("All changes");
            let w = ui.p.measure(label, 13.0, 600) + 26.0;
            // The words, not the invisible button, line up with what is above.
            foot.x -= 13.0;
            foot.w += 13.0;
            ui.button(foot.cut_left(w), None, label, Kind::Quiet, Act::Url(r.page.clone()));
        }
    }
    let part = match u.stage {
        Stage::Fetching(v) => Some((v, tr("Fetching the new version"))),
        Stage::Ready => Some((1.0, tr("Starting it"))),
        _ => None,
    };
    if let Some((v, label)) = part {
        // The button has become as wide as the work is long, and fills up.
        let r = foot;
        let done = r.w * v;
        for (x, w, back, ink) in [(done, r.w - done, c.track, c.text), (0.0, done, c.accent, c.on_accent)] {
            ui.p.clip(rect(r.x + x, r.y, w, r.h));
            ui.p.fill(r, 14.0, back);
            ui.center(label, r, 13.0, 600, ink);
            ui.p.unclip();
        }
        let s = ui.spot(r, label, 14.0, Act::None);
        (s.role, s.value, s.glow) = (Role::Progress, v, None);
        return;
    }
    let mut last = |label: &str, kind, act| {
        let w = (ui.p.measure(label, 13.0, 600) + 36.0).max(92.0);
        ui.button(foot.cut_right(w), None, label, kind, act);
        foot.cut_right(6.0);
    };
    if newer {
        last(if matches!(u.stage, Stage::Failed(_)) { tr("Try again") } else { tr("Update now") }, Kind::Primary, Act::Update);
        last(tr("Not now"), Kind::Quiet, Act::Close);
    } else {
        last(tr("Close"), Kind::Normal, Act::Close);
    }
}

pub fn body(ui: &mut Ui) {
    let (st, c) = (ui.st, ui.c);
    let Some(r) = &st.update.release else { return };
    let w = ui.p.area().w;
    for (n, at) in places(ui.p.shared(), r, w).0 {
        match n {
            Note::Head(t) => ui.text(t, at, 12.5, 600, c.dim),
            Note::Text(t) => drop(ui.para(t, at, 13.0, c.text)),
            Note::Item(t) => {
                ui.p.circle(5.0, at.y + 9.0, 2.2, c.accent);
                ui.para(t, at, 13.0, c.text);
            }
        }
    }
}
