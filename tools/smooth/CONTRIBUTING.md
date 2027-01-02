# Changing Smooth

Start with [docs/DESIGN.md](docs/DESIGN.md); it is short and says which rules must hold.
Questions about the code are welcome in `#development` on [Discord](https://discord.gg/ypYdthMUR6); bugs and changes belong here on GitHub.

## Building

[Rust](https://rustup.rs) and the Visual Studio C++ build tools are all that is needed.

```
cargo build -p smooth-shell --profile fast     builds in seconds, runs like the release
target\fast\smooth.exe --try                   beside your taskbar, no keys taken
```

Please use `--try` while working. If you do hide the taskbar and something goes wrong, `smooth --restore` brings it back.

## Before you send a change

```
cargo fmt --all
cargo clippy --workspace --all-targets
cargo test --workspace
```

- Logic belongs in `core`, with a test. A bug that can be tested gets a test that failed before the fix.
- A change to a view comes with a picture: `smooth --render home out.png`, dark and light, and once with `de` or `ru`, whose texts are
  longer. It also says which texts did not fit.
- Nothing may run while nothing happens. After a change to timers or animations, look at the processor time of an idle copy.
- Anything near the taskbar must survive `taskkill /F` at any moment.
- `unsafe` stays in `platform`, `compose` and the few window files of `shell`, close to the call that needs it.
- Texts of the interface go through `tr("…")`. English is the key; the other languages are files in `crates/core/src/lang/`, one line each.
  A sentence with a value in it is one text with `{}`, never pieces put together, because the order of words differs.
- New dependencies need a reason. There are few on purpose.

## Languages

A better translation is a change to one line in one file, and very welcome. Another language is a copy of `lang/pl.txt` and its name in
`languages!` in `i18n.rs`; the list in the settings, the detection of the language of Windows and `--render` pick it up, and a test checks that the file has
everything the others have. At the top of a file:

- `@tags`: what Windows calls the language, such as `zh-TW|zh-HK`. Only needed when it is not the name of the file.
- `@plural`: how many forms a number has: `one`, `one-other`, `french`, `latvian`, `czech`, `polish`, `east-slavic`, `lithuanian`,
  `romanian`, `slovenian` or `arabic`. What each of them means stands at `Rule` in `i18n.rs`. The texts with `one|many` as the key need as many forms.
  The number goes in front, or where a form has `{}`. In Arabic, which has six, a form without `{}` stands alone, as "two windows" is one word.
- `@direction`: `rtl` when it is read from right to left. The whole layout turns around then.
- `@digits`: the first of its ten digits, such as `۰`, if they are not `0` to `9`. In the texts themselves write `0` to `9`; they are changed when they are
  shown, and where the region of Windows wants others, it has them.
- `@half_days`: a time in the morning and one in the afternoon on a clock with 12 hours, such as `上午{}|下午{}`. Without it they are `{} AM` and `{} PM`.
- `@long_date`, `@month_year`, `@months` (as in a date), `@months_nominative` (on their own), `@days`, `@days_short`, `@units`.
- `@percent`, `@pair` and `@first_day`, only where they differ: `%{}` in Turkish, `{} : {}` with a no-break space for a name and what is said about it in
  French, which sets the colon apart, and `1er` for the first day of a month.
- `@add_…`: words that are understood when somebody adds an appointment or starts a timer, with commas between them. `@add_short` are those names of days
  that are also ordinary words, `@add_joiners` the words in front of a day or a time ("on", "at"), `@add_at` those of them that only stand before a time.
  `@add_plain` are words that make an hour of a mere number beside a day or at the end ("tomorrow at 5"), `@add_midday` those for 12:00
  (one that needs no day beside it stands in both, such as "ao meio-dia"), and
  `@add_tonight` those for the evening of today ("heute Abend"). `@add_half` adds half an hour behind an hour ("y media"), `@add_more` are words behind it that
  say there is more to come, which is not understood ("a las 9 menos cuarto"), and `@add_endings` what is put behind a number ("15 te").
  `@add_months` are short names of months, besides the ones above, `@add_ordinals` what stands behind the number of a day ("5th"), and `@add_of` what
  stands between the day and the month ("5 de enero"). `@add_date_joiners` go with a date, but not with other days and times ("no dia 5 de março"),
  and `@add_year` stands behind a year. After one of the `@add_articles` a short name of a day is an ordinary word ("the sun", "la mer"). Leave out what the language does not have.

Look at the result with `smooth --render settings-general out.png de`, and at narrow places such as `quick`, `home`, `settings-bar` and `settings-ai`.
The command names the texts that were cut.

## Making a release

1. Write a section `## x.y.z` at the top of [CHANGELOG.md](CHANGELOG.md). It is the text of the release and what people read before they update.
   Use headings, lists and plain sentences; the program shows nothing else.
2. Set the same version in `Cargo.toml`, and run `cargo check` so that `Cargo.lock` follows.
3. Commit, then `git tag vx.y.z` and `git push origin main vx.y.z`.

[The workflow](.github/workflows/release.yml) compares the three, tests, builds, publishes and tells the Discord server. Every copy of Smooth offers the new version within six hours,
so try the build before the tag. To take a release back, delete it on GitHub and publish a higher number: nobody goes back to a lower one.

## Reporting a problem

Say which build of Windows you have (`winver`), how many screens and at what scaling, and whether it also happens with `--try`. If Smooth ended by itself,
add `%LOCALAPPDATA%\Smooth\crash.txt`.

## Licence

Contributions to `motion`, `shapes` and `compose` are under MIT or Apache-2.0, at the choice of whoever uses them; everything else is under GPL-3.0.
