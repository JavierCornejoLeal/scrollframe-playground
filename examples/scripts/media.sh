#!/usr/bin/env bash
# Downloads the Pexels clips and turns each one into frames in public/<name>.
# Usage: npm run media            all clips
#        npm run media -- ring    only one
set -euo pipefail
only=${1-all}
if (( $# > 1 )) || [[ ! $only =~ ^(all|house|beer|earbuds|ring|skincare)$ ]]; then
  echo 'Usage: npm run media -- [all|house|beer|earbuds|ring|skincare]' >&2
  exit 2
fi
cd "$(dirname "$0")/.."
# The same FFmpeg the Scrollframe CLI would pick: FFMPEG_PATH, the bundled one, then PATH.
bundled=$(node -p 'require("ffmpeg-static")' 2>/dev/null || true)
ffmpeg=${FFMPEG_PATH:-}
if [ -z "$ffmpeg" ]; then if [ -x "$bundled" ]; then ffmpeg=$bundled; else ffmpeg=ffmpeg; fi; fi
mkdir -p .media public

clip() { # name, url, frames, quality, ffmpeg input options, video filter, extra scrollframe options
  local name=$1 url=$2 frames=$3 quality=$4 input=$5 filter=$6 extra=${7-}
  [ -f ".media/$name.src.mp4" ] || { curl -fL --retry 3 "$url" -o ".media/$name.part" && mv ".media/$name.part" ".media/$name.src.mp4"; }
  # shellcheck disable=SC2086
  "$ffmpeg" -v error -y $input -i ".media/$name.src.mp4" -vf "$filter" -an -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p ".media/$name.mp4"
  rm -rf ".media/$name" && mkdir ".media/$name"
  # shellcheck disable=SC2086
  (cd ".media/$name" && ../../node_modules/.bin/scrollframe "../$name.mp4" --frames "$frames" --quality "$quality" $extra -y)
  mkdir -p "public/$name"
  find "public/$name" -mindepth 1 -maxdepth 1 -type d -exec rm -rf {} +
  cp -R ".media/$name/public/sequence/." "public/$name/"
  rm -rf ".media/$name"
  # SKIP_LARGE=1 leaves out the 2560 px sets (dense desktop screens get the 1920 px one) for a lighter upload.
  if [ "${SKIP_LARGE:-}" = 1 ]; then
    node -e '
      const fs=require("fs"),file=process.argv[1]+"/manifest.json",m=JSON.parse(fs.readFileSync(file,"utf8"));
      const keep=s=>s.name!=="large"&&s.base!=="large";
      for(const s of [...m.sets,...(m.lightSets??[])])if(!keep(s))fs.rmSync(process.argv[1]+"/"+s.dir,{recursive:true,force:true});
      m.sets=m.sets.filter(keep);
      if(!m.sets.some(s=>s.maxViewportWidth==null))m.sets.at(-1).maxViewportWidth=null; // the widest one left covers wider screens
      if(m.lightSets)m.lightSets=m.lightSets.filter(keep);
      fs.writeFileSync(file,JSON.stringify(m));' "public/$name"
  fi
}

base=https://videos.pexels.com/video-files
# Colour-corrected (the raw clip is dull and violet) and cropped past a dark line on its edge.
[[ $only =~ ^(all|house)$ ]] && clip house $base/7578540/7578540-uhd_3840_2160_30fps.mp4 180 72 "" \
  "crop=3812:2144:14:8,hqdn3d=2:1.5:3:3,colorbalance=rm=.05:gm=.03:bm=-.07:rh=.05:gh=.03:bh=-.06,curves=all='0/0 0.1/0.05 0.35/0.44 0.55/0.76 0.75/0.93 1/1',eq=saturation=1.1"
# Stops once the beer has cleared; nothing happens after that.
[[ $only =~ ^(all|beer)$ ]] && clip beer $base/5538050/5538050-uhd_4096_2160_25fps.mp4 175 82 "-t 17.4" "null"
# The clips below are 1920x1080 and keep that full resolution: no scaling and no crop of the source.
# Small earbuds in the middle of a black frame; the phone crop (centred) brings them closer.
[[ $only =~ ^(all|earbuds)$ ]] && clip earbuds $base/9636767/9636767-hd_1920_1080_24fps.mp4 180 82 "" "null"
# The whole ring must stay in view on phones, so every size is uncropped and the page fits it on a dark field.
[[ $only =~ ^(all|ring)$ ]] && clip ring $base/4004214/4004214-hd_1920_1080_25fps.mp4 180 84 "" "null" "--widths 1280,1600,1920"
# Starts with the bottle already in hand, so the first frame (poster, reduced motion) shows the product.
# It lands left of centre (about a third across), so the phone and tablet crops follow it there.
[[ $only =~ ^(all|skincare)$ ]] && clip skincare $base/6802248/6802248-hd_1920_1080_30fps.mp4 180 82 "-ss 1.2" "null" "--focus 34%"
exit 0
