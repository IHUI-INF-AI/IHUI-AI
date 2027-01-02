//! Separate taking a clipboard snapshot from interpreting its contents.

pub(super) fn changed<T, R, G>(last: &mut u32, sequence: impl Fn() -> u32, open: impl FnOnce() -> Option<G>, read: impl FnOnce() -> Option<T>, finish: impl FnOnce(T) -> Option<R>) -> Option<R> {
    let same = |n| n != 0 && n == *last;
    if same(sequence()) {
        return None;
    }
    let (snapshot, taken) = {
        let _open = open()?;
        // Recheck because another program may have filled the clipboard while we waited.
        if same(sequence()) {
            return None;
        }
        (read()?, sequence())
    };
    // The clipboard is closed. A large bitmap can be converted without making
    // other programs wait, and changes while we convert are not marked as read.
    let value = finish(snapshot)?;
    *last = taken;
    Some(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;
    struct Open<'a>(&'a Cell<bool>);
    impl Drop for Open<'_> {
        fn drop(&mut self) {
            self.0.set(false);
        }
    }

    #[test]
    fn conversion_happens_after_the_clipboard_closes() {
        let busy = Cell::new(false);
        let mut last = 0;
        let result = changed(
            &mut last,
            || 9,
            || {
                busy.set(true);
                Some(Open(&busy))
            },
            || {
                assert!(busy.get());
                Some(vec![1, 2, 3])
            },
            |data| {
                assert!(!busy.get(), "conversion must not hold the clipboard");
                Some(data.len())
            },
        );
        assert_eq!((result, last), (Some(3), 9));
    }

    #[test]
    fn duplicate_notifications_do_not_open_the_clipboard() {
        let mut last = 12;
        let opens = Cell::new(0);
        let result = changed(
            &mut last,
            || 12,
            || {
                opens.set(opens.get() + 1);
                Some(())
            },
            || Some(1),
            Some,
        );
        assert_eq!((result, opens.get(), last), (None, 0, 12));
    }

    #[test]
    fn bursts_of_duplicate_notifications_do_not_reopen_the_clipboard() {
        let mut last = 0;
        let opens = Cell::new(0);
        let mut reads = 0;
        for _ in 0..1000 {
            let v = changed(
                &mut last,
                || 45,
                || {
                    opens.set(opens.get() + 1);
                    Some(())
                },
                || Some(1),
                Some,
            );
            reads += usize::from(v.is_some());
        }
        assert_eq!((opens.get(), reads, last), (1, 1, 45));
    }

    #[test]
    fn a_change_during_conversion_does_not_mark_the_new_content_read() {
        let mut last = 0;
        let sequence = Cell::new(10);
        let result = changed(
            &mut last,
            || sequence.get(),
            || Some(()),
            || Some(1),
            |v| {
                sequence.set(11);
                Some(v)
            },
        );
        assert_eq!((result, last), (Some(1), 10));
        assert_eq!(changed(&mut last, || sequence.get(), || Some(()), || Some(2), Some), Some(2));
        assert_eq!(last, 11);
    }

    #[test]
    fn records_the_sequence_after_delayed_rendering() {
        let mut last = 20;
        let sequence = Cell::new(21);
        let result = changed(
            &mut last,
            || sequence.get(),
            || Some(()),
            || {
                sequence.set(22);
                Some(7)
            },
            Some,
        );
        assert_eq!((result, last), (Some(7), 22));
    }

    #[test]
    fn rechecks_sequence_under_the_lock_and_retries_failed_reads() {
        let mut last = 8;
        let sequence = Cell::new(9);
        let result = changed(
            &mut last,
            || sequence.get(),
            || {
                sequence.set(8);
                Some(())
            },
            || panic!("duplicate while locked"),
            Some::<u8>,
        );
        assert_eq!((result, last), (None, 8));
        assert_eq!(changed::<u8, u8, _>(&mut last, || 10, || Some(()), || None, Some), None);
        assert_eq!(last, 8);
        assert_eq!(changed::<u8, u8, _>(&mut last, || 10, || Some(()), || Some(1), |_| None), None);
        assert_eq!(last, 8);
        // Zero means Windows cannot tell, not that the contents are unchanged.
        assert_eq!(changed(&mut last, || 0, || Some(()), || Some(3), Some), Some(3));
        assert_eq!(changed(&mut last, || 0, || Some(()), || Some(4), Some), Some(4));
    }
}
