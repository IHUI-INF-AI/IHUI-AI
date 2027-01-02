//! Requests to resend tray icons after the tray has regained precedence over Explorer.

/// Keep recovery requests already due, ask missing owners, and refresh existing icon callbacks
/// once after a successful raise. An icon can be out of date even if it is not missing.
pub fn after_raise(mut pending: Vec<isize>, missing: impl IntoIterator<Item = isize>, known: impl IntoIterator<Item = isize>, ours: u32, explorer: u32, pid: impl Fn(isize) -> u32) -> Vec<isize> {
    let refresh = known.into_iter().filter(|w| {
        let owner = pid(*w);
        owner != 0 && owner != ours && owner != explorer
    });
    for w in missing.into_iter().chain(refresh) {
        if !pending.contains(&w) {
            pending.push(w);
        }
    }
    pending
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_icon_that_missed_a_change_is_asked_even_when_it_is_already_known() {
        // Restart and missing-icon requests already exist. Window 42 has a stale icon and would
        // be skipped by the missing-icon PID filter; 43 is another icon of the same process.
        let pid = |w| match w {
            42 | 43 => 7,
            50 => 8,
            80 => 100,
            81 => 101,
            _ => 0,
        };
        assert_eq!(after_raise(vec![43, 10], [10, 50], [42, 42, 43, 80, 81, 99], 100, 101, pid), [43, 10, 50, 42]);
    }

    #[test]
    fn existing_startup_and_restart_requests_are_not_lost() {
        assert_eq!(after_raise(vec![7], [7, 8], [], 1, 2, |_| 0), [7, 8]);
    }
}
