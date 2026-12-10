#!/bin/sh
# Process one hero raw sheet (ChatGPT, 6x4 on magenta) to the v2 hero size: idle cell (0,0) = 50 px tall.
#   sh tools/hero/hero_raw.sh hero-a [ref r,c]   (reads ~/er-local/art-raw/v2/hero/<name>-raw.png, writes <name>.png)
H=~/er-local/art-raw/v2/hero
python3 "$(dirname "$0")/v2_raw.py" "$H/$1-raw.png" "$H/$1.png" --height "${HEIGHT:-50}" --ref "${2:-0,0}" --cell 108 \
  --ramps outline,shade,cloak,skin,steel,leather,gold --extra "#f29a32,#ffc65a,#ffe9a6"
