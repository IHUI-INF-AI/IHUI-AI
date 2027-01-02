# The film

Half a minute about Smooth, and a short silent loop for the top of a page. Everything you see is drawn by code:
the program paints its own views (`smooth --render layers`), and `src/stage.py` puts them on glass.

## Building it

You need Git Bash, Python with `numpy scipy pillow moderngl soundfile playwright`, ffmpeg, Edge and a graphics card.
Save the music as `film/audio/kv-pool.mp3`, then:

```sh
cargo build --release
sh film/build.sh
```

The result is in `film/out`, and the loop also becomes `docs/images/banner.webp`. A look at a part of it takes seconds:

```sh
python film/src/still.py a.png 960 2 1.0 b4.2 b17        # single frames; b4.2 is the beat 4.2
python film/src/proxy.py a.mp4 1280 6 b16 b28 film/audio/master.wav
```

## Where things are

- `src/film.py`: the shots, from the first to the last. Times are beats of the music, 129 to the minute.
- `src/stage.py`: the camera, the glass, the words, light and exposure. Movement uses the springs of `crates/motion`.
- `src/silk.glsl`: the wallpapers.
- `src/card.py`: the invitation to Discord in the readme. The sign of Discord is from [Simple Icons](https://simpleicons.org).
- `src/sound.py`: clicks, pops and air, all made from noise and sines. `src/music.py` edits the music.
- `win/w.html`: the made-up windows.

## What is staged

The views are the real ones with made-up data. The camera, the light, the colour that spreads in a ring and the way the islands
pour out of the pill are the film's. The windows, their owners and the messages do not exist.

## Music

"Pool" by KV | https://www.youtube.com/c/KVmusicprod
Royalty Free Music by https://www.free-stock-music.com/kv-pool.html
Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/

Shortened: bars 7–15, 30–33 and 70 to the end. The credit has to go wherever the film goes.
