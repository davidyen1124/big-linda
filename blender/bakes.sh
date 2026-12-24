#!/bin/zsh
# all bakes, denoise, light files, tree colours: blender/bakes.sh [spp] [which…]   e.g. bakes.sh 256 shell:a movers:b
cd "$(dirname "$0")"; S=${1:-256}; shift; W=("$@"); (( $#W )) || W=(tree:a tree:b shell:a shell:b movers:a movers:b)
./blender.sh -P mask.py 2>&1 | grep -E 'MASK|Error|line '
for w in $W; do a=${w%:*}; g=${w#*:}; ./blender.sh -P bake.py -- atlas=$a g=$g spp=$S 2>&1 | grep -E "BAKED|Error|line "; [ $a = tree ] || (cd .. && uv run -q --with openexr --with numpy --with scipy python Tools/fill.py ${a}_$g); [ $a = tree ] || ./blender.sh -P denoise.py -- in=build/bake/${a}_${g}_f.exr 2>&1 | grep -E "denoised|Error|line "; done
echo BAKES DONE
