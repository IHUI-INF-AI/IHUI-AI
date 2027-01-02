//! What Windows counts for its own tools, in the form its counters answer in (`PerfQueryCounterData`).

const HEADER: usize = 48;
const BLOCK: usize = 16;
const ONE: u32 = 2;
const MANY: u32 = 6;

fn u32_at(b: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?))
}

/// Go through the answer for everything one counter set knows: each thing that is counted, by its name, with the
/// counters `ids` of it. One that is missing is 0. Returns the time of the reading in units of 100 ns, or `None` when
/// the answer is not whole.
pub fn read<const N: usize>(b: &[u8], ids: [u32; N], mut each: impl FnMut(&str, [u64; N])) -> Option<u64> {
    let at = u64::from_le_bytes(b.get(16..24)?.try_into().ok()?);
    let mut name = String::new();
    let mut from = HEADER;
    for _ in 0..u32_at(b, 4)? {
        let (kind, size) = (u32_at(b, from + 4)?, u32_at(b, from + 8)? as usize);
        let block = b.get(from..from + size.max(BLOCK))?;
        from += size.max(BLOCK);
        if kind != ONE && kind != MANY {
            continue;
        }
        // The numbers of the counters come first, once for all.
        let (head, n) = (u32_at(block, BLOCK)? as usize, u32_at(block, BLOCK + 4)? as usize);
        let place = |k: usize| u32_at(block, BLOCK + 8 + 4 * k).and_then(|id| ids.iter().position(|x| *x == id));
        let mut p = BLOCK + head;
        let things = if kind == MANY { u32_at(block, p + 4)? } else { 1 };
        p += if kind == MANY { 8 } else { 0 };
        for _ in 0..things {
            name.clear();
            if kind == MANY {
                let size = u32_at(block, p)? as usize;
                let text = block.get(p + 8..p + size)?.as_chunks::<2>().0.iter().map(|c| u16::from_le_bytes(*c)).take_while(|c| *c != 0);
                name.extend(char::decode_utf16(text).map(|c| c.unwrap_or(char::REPLACEMENT_CHARACTER)));
                p += size;
            }
            let mut values = [0; N];
            for k in 0..n {
                let (len, size) = (u32_at(block, p)? as usize, u32_at(block, p + 4)? as usize);
                if let Some(i) = place(k) {
                    values[i] = block.get(p + 8..p + 8 + len.min(8))?.iter().rev().fold(0, |v, x| v << 8 | *x as u64);
                }
                p += size.max(8);
            }
            each(&name, values);
        }
    }
    Some(at)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn words(v: &[u32]) -> Vec<u8> {
        v.iter().flat_map(|x| x.to_le_bytes()).collect()
    }
    fn answer(kind: u32, body: Vec<u8>) -> Vec<u8> {
        let mut b = words(&[(HEADER + BLOCK + body.len()) as u32, 1, 0, 0, 7000, 0, 0, 0, 0, 0, 0, 0]);
        b.extend(words(&[0, kind, (BLOCK + body.len()) as u32, 0]));
        b.extend(body);
        b
    }
    fn many() -> Vec<u8> {
        let mut b = words(&[16, 2, 4, 9, 0, 2]);
        for (name, small, large) in [("ab", 5, 1u64 << 40), ("ż", 6, 2)] {
            let mut text: Vec<u8> = name.encode_utf16().flat_map(u16::to_le_bytes).collect();
            text.resize(8, 0);
            b.extend(words(&[16, 0]));
            b.extend(text);
            b.extend(words(&[4, 16, small, 0, 8, 16]));
            b.extend(large.to_le_bytes());
        }
        answer(MANY, b)
    }
    type Rows<const N: usize> = Vec<(String, [u64; N])>;
    fn list<const N: usize>(b: &[u8], ids: [u32; N]) -> Option<(u64, Rows<N>)> {
        let mut out = vec![];
        read(b, ids, |n, v| out.push((n.to_owned(), v))).map(|at| (at, out))
    }
    #[test]
    fn each_thing_comes_with_the_counters_that_were_asked_for() {
        assert_eq!(list(&many(), [9, 4]), Some((7000, vec![("ab".into(), [1 << 40, 5]), ("ż".into(), [2, 6])])));
        assert_eq!(list(&many(), [77]).unwrap().1, [("ab".into(), [0]), ("ż".into(), [0])]);
        let one = answer(ONE, words(&[16, 2, 26, 27, 8, 16, 500, 0, 4, 16, 90, 0]));
        assert_eq!(list(&one, [26, 27]), Some((7000, vec![(String::new(), [500, 90])])));
    }
    #[test]
    fn an_answer_that_was_cut_off_does_no_harm() {
        let whole = many();
        for n in 0..whole.len() {
            assert_eq!(read(&whole[..n], [4], |_, _| ()), None, "{n}");
        }
        // Lengths that lie, wherever they are.
        for at in (0..whole.len() - 4).step_by(4) {
            let mut b = whole.clone();
            b[at..at + 4].copy_from_slice(&[0xFF; 4]);
            read(&b, [4, 9], |_, _| ());
        }
    }
}
