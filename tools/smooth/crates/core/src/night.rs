//! What Windows writes down about its night light. There is no public interface for it, so what is not fully understood
//! is left alone: a record with anything unknown in it gives `None`, and is never written.
//!
//! A record is Bond's Compact Binary: fields in the order of their numbers, each with its type in front.
const HEAD: &[u8] = &[0x43, 0x42, 1, 0, 0x0a, 2, 1, 0, 0x2a, 6];
const MIDDLE: &[u8] = &[0x2a, 0x2b, 0x0e];
const BODY: &[u8] = &[0x43, 0x42, 1, 0];
/// It is on when this field is there, whatever its value.
const ON: &[u8] = &[0x10, 0];
/// Somebody did it by hand, and no schedule.
const BY_HAND: &[u8] = &[0xd0, 10, 2];
const WHEN: &[u8] = &[0xc6, 20];

fn number(d: &mut &[u8]) -> Option<u64> {
    let mut n = 0;
    for i in 0..10 {
        let (&b, rest) = d.split_first()?;
        *d = rest;
        n |= ((b & 127) as u64) << (7 * i);
        if b < 128 {
            return Some(n);
        }
    }
    None
}
fn put(out: &mut Vec<u8>, mut n: u64) {
    while n >= 128 {
        out.push(n as u8 | 128);
        n >>= 7;
    }
    out.push(n as u8);
}
/// Whether the next field is this one.
fn take(d: &mut &[u8], field: &[u8]) -> bool {
    d.strip_prefix(field).map(|rest| *d = rest).is_some()
}

/// When it was written, in seconds since 1970, and whether night light is on.
fn read(state: &[u8]) -> Option<(u64, bool)> {
    let mut d = state.strip_prefix(HEAD)?;
    let written = number(&mut d)?;
    let (&size, body) = d.strip_prefix(MIDDLE)?.strip_suffix(&[0; 3])?.split_first()?;
    let mut d = body.strip_prefix(BODY).filter(|_| size < 128 && size as usize == body.len())?;
    let on = take(&mut d, ON);
    take(&mut d, BY_HAND);
    if take(&mut d, WHEN) {
        number(&mut d)?;
    }
    (d == [0]).then_some((written, on))
}

pub fn on(state: &[u8]) -> Option<bool> {
    Some(read(state)?.1)
}
/// The record that switches it, as if done by hand. `now` is in seconds since 1970.
pub fn switched(state: &[u8], to: bool, now: u64) -> Option<Vec<u8>> {
    let (before, _) = read(state)?;
    let mut body = [BODY, if to { ON } else { &[] }, BY_HAND, WHEN].concat();
    // In steps of 100 nanoseconds since 1601.
    put(&mut body, (now + 11_644_473_600) * 10_000_000);
    body.push(0);
    let mut out = HEAD.to_vec();
    // Windows only looks at a record that is newer than the one before.
    put(&mut out, now.max(before.checked_add(1)?));
    out.extend(MIDDLE);
    out.push(body.len() as u8);
    out.extend(body);
    out.extend([0; 3]);
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    // Written by Windows 11 25H2.
    const OFF: &[u8] = b"\x43\x42\x01\x00\x0a\x02\x01\x00\x2a\x06\x83\xbd\xbc\xd9\x06\x2a\x2b\x0e\x13\x43\x42\x01\x00\xd0\x0a\x02\xc6\x14\xdc\xaa\xe3\xb4\xc2\x9b\xe5\xee\x01\x00\x00\x00\x00";
    const WRITTEN: u64 = 1_798_250_115;

    #[test]
    fn it_can_be_switched() {
        assert_eq!(read(OFF), Some((WRITTEN, false)));
        let lit = switched(OFF, true, WRITTEN + 60).unwrap();
        assert_eq!(read(&lit), Some((WRITTEN + 60, true)));
        // Twice in the same second, and the second time still counts as newer.
        let off = switched(&lit, false, WRITTEN + 60).unwrap();
        assert_eq!(read(&off), Some((WRITTEN + 61, false)));
        // The same as Windows writes, but for the parts of a second.
        let again = switched(OFF, false, WRITTEN - 1).unwrap();
        assert_eq!((again.len(), &again[15..28], &again[32..]), (OFF.len(), &OFF[15..28], &OFF[32..]));
    }

    #[test]
    fn a_schedule_switches_without_a_hand() {
        let mut d = OFF.to_vec();
        d.drain(23..26);
        d[18] -= 3;
        assert_eq!(on(&d), Some(false));
        assert_eq!(on(&switched(&d, true, 0).unwrap()), Some(true));
    }

    #[test]
    fn what_is_not_understood_is_not_touched() {
        for n in 0..OFF.len() {
            assert_eq!(on(&OFF[..n]), None);
            let mut wrong = OFF.to_vec();
            for b in 0..=255 {
                wrong[n] = b;
                assert_eq!(on(&wrong).is_some(), switched(&wrong, true, 0).is_some());
            }
        }
        // One more field, and one with another value.
        let mut more = OFF.to_vec();
        more.splice(23..23, [0x30, 5]);
        more[18] += 2;
        assert_eq!(switched(&more, true, 0), None);
        let mut other = OFF.to_vec();
        other[25] = 1;
        assert_eq!(switched(&other, true, 0), None);
    }
}
