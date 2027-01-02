//! Graphics cards: how busy they are and who works them, from how long each of their engines ran for each program.
use std::collections::{HashMap, VecDeque};

/// An engine that worked for a program between two readings.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Work {
    pid: u32,
    card: u64,
    engine: u32,
    /// Of the time, 0–1.
    share: f32,
}
#[derive(Default)]
pub struct Load(Vec<Work>);
impl Load {
    /// Of the busiest engine, as Windows counts it. A card can show a film and draw at the same time.
    fn of(&self, which: impl Fn(&Work) -> bool) -> f32 {
        let mut engines: Vec<(u64, u32, f32)> = vec![];
        for w in self.0.iter().filter(|w| which(w)) {
            match engines.iter_mut().find(|e| (e.0, e.1) == (w.card, w.engine)) {
                Some(e) => e.2 += w.share,
                None => engines.push((w.card, w.engine, w.share)),
            }
        }
        engines.iter().map(|e| e.2).fold(0.0, f32::max).min(1.0)
    }
    pub fn card(&self, card: u64) -> f32 {
        self.of(|w| w.card == card)
    }
    /// What some processes ask of a card together.
    pub fn program(&self, card: u64, pids: &[u32]) -> f32 {
        self.of(|w| w.card == card && pids.contains(&w.pid))
    }
}

/// How long the engines ran so far, to compare the next reading with.
#[derive(Default)]
pub struct Engines {
    at: u64,
    ran: HashMap<(u32, u64, u32), u64>,
}
impl Engines {
    /// The next reading, taken at `at`: the engines and how long they ran, both times in units of 100 ns.
    pub fn next(&mut self, at: u64, all: &[((u32, u64, u32), u64)]) -> Load {
        let time = at.saturating_sub(std::mem::replace(&mut self.at, at));
        let mut load = Load::default();
        for ((pid, card, engine), ran) in all {
            // One that was not there before has nothing to compare with.
            let new = self.ran.get(&(*pid, *card, *engine)).map_or(0, |was| ran.saturating_sub(*was));
            if new > 0 && time > 0 {
                load.0.push(Work { pid: *pid, card: *card, engine: *engine, share: new as f32 / time as f32 });
            }
        }
        self.ran.clear();
        self.ran.extend(all.iter().copied());
        load
    }
}

/// `luid_0x00000000_0x00015462_phys_0` and what follows: which card it is, and which part of one that is several.
fn card(s: &str) -> Option<(u64, u32, &str)> {
    let mut parts = s.strip_prefix("luid_")?.splitn(5, '_');
    let mut hex = || u32::from_str_radix(parts.next()?.strip_prefix("0x")?, 16).ok();
    let id = (hex()? as u64) << 32 | hex()? as u64;
    let part = parts.next().filter(|p| *p == "phys").and(parts.next())?;
    Some((id, part.parse().ok()?, parts.next().unwrap_or("")))
}
/// The card whose memory is counted.
pub fn memory_of(name: &str) -> Option<u64> {
    card(name).map(|c| c.0)
}
/// `pid_1328_luid_…_phys_0_eng_13_engtype_VideoDecode`: a process, a card and an engine of it.
pub fn engine(name: &str) -> Option<(u32, u64, u32)> {
    let (pid, rest) = name.strip_prefix("pid_")?.split_once('_')?;
    let (id, part, rest) = card(rest)?;
    let engine: u32 = rest.strip_prefix("eng_")?.split('_').next()?.parse().ok()?;
    Some((pid.parse().ok()?, id, part << 16 | engine))
}

/// Which card stands for all of them: the busiest, but not a different one with every reading.
#[derive(Default)]
pub struct Choice {
    now: Option<u64>,
    usual: HashMap<u64, f32>,
}
impl Choice {
    /// `cards` with their loads; the first is what counts while nothing goes on.
    pub fn next(&mut self, cards: &[(u64, f32)]) -> Option<u64> {
        self.usual = cards.iter().map(|(id, v)| (*id, self.usual.get(id).map_or(*v, |was| was * 0.7 + v * 0.3))).collect();
        let usual = |id: u64| self.usual[&id];
        let best = cards.iter().map(|c| c.0).reduce(|a, b| if usual(b) > usual(a) { b } else { a })?;
        // One that sleeps gives way to any other that works. Asking for its temperature would wake it up.
        let stays = |now: &u64| self.usual.get(now).is_some_and(|v| usual(best) < if *v < 0.01 { 0.01 } else { v + 0.1 });
        self.now = Some(self.now.filter(stays).unwrap_or(best));
        self.now
    }
    /// Has it had nothing to do lately? Then it may be switched off.
    pub fn sleeps(&self, card: u64) -> bool {
        self.usual.get(&card).is_none_or(|v| *v < 0.01)
    }
}

/// How busy each card was lately. Another one can stand for all at any time, and it has its own past.
#[derive(Default)]
pub struct Past(HashMap<u64, VecDeque<f32>>);
impl Past {
    /// One more reading of all cards. Of each the last `n` are kept, and nothing of one that is gone.
    pub fn next(&mut self, cards: impl Iterator<Item = (u64, f32)>, n: usize) {
        let mut was = std::mem::take(&mut self.0);
        for (id, load) in cards {
            let mut loads = was.remove(&id).unwrap_or_default();
            loads.push_back(load);
            while loads.len() > n {
                loads.pop_front();
            }
            self.0.insert(id, loads);
        }
    }
    pub fn of(&self, card: u64) -> &VecDeque<f32> {
        static NONE: VecDeque<f32> = VecDeque::new();
        self.0.get(&card).unwrap_or(&NONE)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn names_say_who_works_which_engine() {
        assert_eq!(engine("pid_1328_luid_0x00000000_0x00015462_phys_0_eng_13_engtype_Video Codec 1"), Some((1328, 0x15462, 13)));
        assert_eq!(engine("pid_4_luid_0x00000001_0x0000000A_phys_1_eng_2_engtype_"), Some((4, 0x1_0000_000A, 0x1_0002)));
        assert_eq!(memory_of("luid_0x00000000_0x00015462_phys_0"), Some(0x15462));
        for no in ["", "_Total", "pid_4", "pid_x_luid_0x0_0x1_phys_0_eng_1", "luid_0x0_0x1", "luid_0x0_0x1_eng_0"] {
            assert_eq!((engine(no), memory_of(no)), (None, None), "{no}");
        }
    }
    #[test]
    fn the_busiest_engine_counts_for_the_whole_card() {
        let mut e = Engines::default();
        let one = |pid, engine| (pid, 7, engine);
        assert_eq!(e.next(1000, &[(one(1, 0), 500), (one(2, 0), 500), (one(1, 3), 900)]).card(7), 0.0, "nothing to compare with yet");
        let l = e.next(2000, &[(one(1, 0), 800), (one(2, 0), 700), (one(1, 3), 1300), (one(9, 0), 5000), ((1, 8, 0), 0)]);
        assert_eq!([l.card(7), l.card(8)], [0.5, 0.0]);
        assert_eq!([l.program(7, &[1]), l.program(7, &[2]), l.program(7, &[1, 2]), l.program(7, &[9])], [0.4, 0.2, 0.5, 0.0]);
        // Two clocks that are not read at the very same moment.
        assert_eq!(e.next(2100, &[(one(1, 0), 1000)]).card(7), 1.0);
        assert_eq!(e.next(2100, &[(one(1, 0), 1200)]).card(7), 0.0);
    }
    #[test]
    fn each_card_has_its_own_past() {
        let mut p = Past::default();
        for i in 0..4 {
            p.next([(1, 0.9), (2, i as f32 / 10.0)].into_iter(), 3);
        }
        assert_eq!((p.of(1), p.of(2)), (&VecDeque::from([0.9, 0.9, 0.9]), &VecDeque::from([0.1, 0.2, 0.3])));
        p.next([(2, 0.5)].into_iter(), 3);
        assert_eq!((p.of(1).len(), p.of(2).back()), (0, Some(&0.5)), "the first one was taken out");
    }
    #[test]
    fn a_card_stays_until_another_has_clearly_more_to_do() {
        let mut c = Choice::default();
        assert_eq!(c.next(&[]), None);
        assert_eq!(c.next(&[(1, 0.0), (2, 0.0)]), Some(1));
        assert_eq!(c.next(&[(1, 0.05), (2, 0.1)]), Some(1), "a moment is not enough");
        for _ in 0..5 {
            c.next(&[(1, 0.05), (2, 0.8)]);
        }
        assert_eq!(c.next(&[(1, 0.05), (2, 0.8)]), Some(2));
        assert_eq!(c.next(&[(1, 0.3), (2, 0.6)]), Some(2));
        for _ in 0..20 {
            c.next(&[(1, 0.03), (2, 0.0)]);
        }
        assert_eq!(c.next(&[(1, 0.03), (2, 0.0)]), Some(1), "the other one sleeps");
        assert_eq!([1, 2, 3].map(|id| c.sleeps(id)), [false, true, true]);
        assert_eq!(c.next(&[(2, 0.0)]), Some(2), "it is gone");
    }
}
