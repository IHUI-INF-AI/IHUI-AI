#!/bin/sh
# Builds the film from nothing. Run it in the root of the repository, in Git Bash.
set -e
smooth=./target/release/smooth.exe
mkdir -p film/art film/audio film/layers film/out
[ -f film/audio/kv-pool.mp3 ] || { echo "The music is missing: see film/README.md"; exit 1; }

python film/src/art.py
python film/src/walls.py
python film/src/shots.py

root="$(pwd -W)/film"
layers() {
    name=$1
    shift
    "$smooth" --render layers "$root/layers/$name" "cover=$root/art/cover.png" "face=$root/art/face.png" "icon=$root/art/notes.png" "$@"
}
volume=$(for i in $(seq 30 3 72); do printf 'pill-volume:0.%d ' "$i"; done)
layers violet accent=#8b7bff scale=4 bar home start \
    "search:t" "search:ti" "search:tim" "search:time" "search:timer" "search:timer " "search:timer 1" "search:timer 10" \
    switcher:0 switcher:1 switcher:2 switcher:3 switcher:4 switcher:5 windows carried
layers pill accent=#8b7bff scale=10 pill-music pill-toast pill-code pill-timer:599.9 pill-timer:598.9 pill-timer:597.9 $volume
layers coral accent=#ff7d5c scale=4 bar pill-music home quick start
layers mint accent=#2fd0b0 scale=4 bar pill-music home quick start
layers light light accent=#d9486f scale=4 bar pill-music home quick start
layers banner-violet accent=#8b7bff scale=8 bar pill-music pill-toast $volume
layers banner-coral accent=#ff7d5c scale=8 bar pill-music pill-toast $volume
layers banner-mint accent=#2fd0b0 scale=8 bar pill-music pill-toast $volume

python film/src/music.py
python film/src/sound.py
python film/src/banner.py film/out/banner.mp4
ffmpeg -y -v error -i film/out/banner.mp4 -vf "fps=30,scale=1280:360:flags=lanczos" \
    -c:v libwebp_anim -quality 90 -compression_level 5 -preset picture -loop 0 docs/images/banner.webp
python film/src/card.py docs/images/discord.webp
for i in 0 1 2; do python film/src/final.py $i 3 film/out; done
for size in 4k hd; do
    printf "file '%s_%d.mp4'\n" $size 0 $size 1 $size 2 > film/out/$size.txt
    ffmpeg -y -v error -f concat -i film/out/$size.txt -i film/audio/master.wav \
        -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart -t 29.7 film/out/smooth-$size.mp4
done
