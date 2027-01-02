//! What was chosen for what was typed, so that the same letters bring the same thing next time.
use crate::search::plain;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Pick {
    typed: String,
    what: String,
    times: u32,
    /// Unix seconds.
    last: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Habits {
    picks: Vec<Pick>,
}

/// More than anyone types in earnest; the ones not used for the longest go first.
const MOST: usize = 400;
/// Nobody types more to find an app, and nothing that can be found has a longer name of its own.
const LONGEST: usize = 260;

/// Typed the same way whatever the capitals, accents and spaces.
fn same(typed: &str) -> String {
    typed.split_whitespace().map(plain).collect::<Vec<_>>().join(" ")
}

impl Habits {
    /// `what` was chosen after `typed`.
    pub fn learn(&mut self, typed: &str, what: &str, now: i64) {
        let typed = same(typed);
        if typed.is_empty() || what.is_empty() || typed.len().max(what.len()) > LONGEST {
            return;
        }
        // A change of mind should not have to be repeated as often as the old habit was.
        for p in self.picks.iter_mut().filter(|p| p.typed == typed && p.what != what) {
            p.times = (p.times / 2).min(2);
        }
        self.picks.retain(|p| p.times > 0);
        match self.picks.iter_mut().find(|p| p.typed == typed && p.what == what) {
            Some(p) => (p.times, p.last) = (p.times.saturating_add(1), now),
            None => self.picks.push(Pick { typed, what: what.into(), times: 1, last: now }),
        }
        if self.picks.len() > MOST {
            self.picks.sort_by_key(|p| std::cmp::Reverse(p.last));
            self.picks.truncate(MOST);
        }
    }

    /// How much higher things belong in the results for `typed`. Once is enough to win among names that match
    /// equally well; three times put it above a name that matches better. Half of it while the word is still
    /// being typed, or was typed further than before.
    pub fn lifts(&self, typed: &str) -> HashMap<&str, i32> {
        let typed = same(typed);
        let mut out = HashMap::new();
        if typed.is_empty() {
            return out;
        }
        // What was once chosen for exactly these letters says more than what was chosen for others.
        let exact = self.picks.iter().any(|p| p.typed == typed);
        for p in &self.picks {
            let full = 120 + 90 * (p.times.clamp(1, 3) as i32 - 1);
            let lift = match p.typed == typed {
                true => full,
                false if !exact && (p.typed.starts_with(&typed) || typed.starts_with(&p.typed)) => full / 2,
                false => continue,
            };
            let most = out.entry(p.what.as_str()).or_insert(lift);
            *most = lift.max(*most);
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn lift(h: &Habits, typed: &str, what: &str) -> i32 {
        h.lifts(typed).get(what).copied().unwrap_or(0)
    }
    #[test]
    fn what_was_chosen_comes_first_next_time() {
        let mut h = Habits::default();
        assert_eq!(lift(&h, "google", "chrome"), 0);
        h.learn("Google", "chrome", 1);
        assert_eq!((lift(&h, "google", "chrome"), lift(&h, "google", "drive")), (120, 0));
        // Fewer letters or more of them: probably the same wish, but less surely.
        assert_eq!((lift(&h, "goo", "chrome"), lift(&h, "google c", "chrome"), lift(&h, "gimp", "chrome")), (60, 60, 0));
        (2..5).for_each(|t| h.learn(" GOOGLE ", "chrome", t));
        assert_eq!(lift(&h, "google", "chrome"), 300);
    }
    #[test]
    fn a_change_of_mind_wins_soon() {
        let mut h = Habits::default();
        (0..9).for_each(|t| h.learn("co", "code", t));
        h.learn("co", "comet", 10);
        assert!(lift(&h, "co", "code") > lift(&h, "co", "comet"));
        (11..13).for_each(|t| h.learn("co", "comet", t));
        assert!(lift(&h, "co", "comet") > lift(&h, "co", "code"));
        // What was typed otherwise keeps its own answer.
        h.learn("cod", "code", 13);
        assert!(lift(&h, "cod", "code") > lift(&h, "cod", "comet"));
    }
    #[test]
    fn it_does_not_grow_without_end() {
        let mut h = Habits::default();
        (0..MOST as i64 + 50).for_each(|t| h.learn(&format!("q{t}"), "x", t));
        assert_eq!((lift(&h, "q0", "x"), lift(&h, &format!("q{}", MOST + 49), "x")), (0, 120));
        for typed in ["", "  ", &"q".repeat(LONGEST + 1)] {
            h.learn(typed, "x", 999);
        }
        assert_eq!(h.picks.len(), MOST);
        assert!(h.picks.iter().all(|p| p.last < 999));
    }
}
