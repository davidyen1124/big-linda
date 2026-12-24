// Pictures made with image_gen: only flat things (wallpaper, rug, wrapping paper, drawings in frames, paint textures).
export const CUTOUT = ''
export const STYLE = 'Style: hand-painted children\'s picture-book art, gouache and wax crayon on rough cotton paper, visible dry-brush strokes, slightly wonky hand-cut shapes, limited warm palette. No text, no letters, no signature, no watermark.'
const TILE = 'It must be a perfectly SEAMLESS repeating tile: the left edge continues into the right edge and the top edge into the bottom edge. Flat, square-on, evenly lit, no perspective, no shadows, no paper edge, no border, no folds.'
const wrap = (name, prompt) => ({ name: 'wrap-' + name, size: '1024x1024 (square)', prompt: `A seamless wrapping-paper pattern for Christmas presents. ${prompt} Bold, simple, large motifs (each about one fifth of the width), few colours. ${TILE}` })
const drawing = (name, prompt) => ({ name: 'art-' + name, size: '1024x1536 (portrait)', plain: true, prompt: `A very funny drawing by a six-year-old child in wax crayon and felt pen on cream paper, filling the whole sheet: ${prompt} Naive proportions, scribbled colouring that misses the lines, wobbly outlines, earnest and deadpan. Flat scan of the drawing, square-on, no frame, no table, no text, no letters.` })
export const ASSETS = [
  { name: 'wallpaper', size: '1024x1024 (square)', plain: true, prompt: `An old-fashioned English block-printed wallpaper from about 1930, slightly faded: a calm all-over trellis of small leafy sprigs, with peanuts in their shells as the "fruit" and, here and there, a tiny side-view elephant hidden in the foliage. Two or three muted, mid-dark colours only: dusty teal-green ground, slightly lighter sage leaves, faint ochre peanuts. Low contrast, so it stays quiet behind bright characters. ${TILE}` },
  { name: 'rug', size: '1536x1024 (landscape)', plain: true, prompt: 'A worn antique wool Persian-style rug seen exactly from above, filling the whole canvas edge to edge, lying perfectly flat and square to the picture: a deep madder-red field, navy border with cream and ochre ornament, a central medallion; looking closely, the ornaments are stylised elephants and peanuts. Realistic woven wool texture, slightly faded and worn, evenly lit photograph-like scan, no fringe, no floor visible, no shadows, no perspective.' },
  wrap('stars', 'Lopsided cut-paper stars in cream and mustard on a warm tomato red ground.'),
  wrap('trees', 'Wonky little fir trees in two greens with red tubs on a pale mint ground.'),
  wrap('stripe', 'Wide hand-painted diagonal candy stripes in raspberry pink and cream with uneven brushed edges.'),
  wrap('dots', 'Big uneven gouache dots in orange, cream and sky blue on a deep navy ground.'),
  wrap('fish', 'Grumpy sardines wearing tiny Santa hats, all swimming the same way, silver-blue on a sunny yellow ground.'),
  wrap('snow', 'Large childish crayon snowflakes in white on a bright cobalt blue ground.'),
  wrap('peanut', 'Peanuts with little faces and scarves, tan and brown on a teal ground.'),
  wrap('holly', 'Chunky holly leaves and red berries on a lilac ground.'),
  drawing('linda', 'a huge white elephant with rosy cheeks standing in a tiny living room, her head pushing the ceiling lamp sideways, six small alarmed animals at the bottom.'),
  drawing('toast', 'a crocodile in a tie proudly holding one slice of toast like a trophy.'),
  drawing('granny', 'a formal family portrait of a very stern hen grandmother with a pearl necklace and a moustache drawn on later in black pen.'),
  drawing('moon', 'an elephant sitting on a very small moon, eating a sandwich, waving.'),
  { name: 'tex-crayon', size: '1024x1024 (square)', plain: true, prompt: `A greyscale texture: a sheet of rough paper completely covered with dense back-and-forth wax-crayon scribble in mid grey, individual strokes visible in slightly varying diagonal directions, white paper grain showing through in small specks. Greyscale only, average brightness about 60 percent, no motif, no vignette. ${TILE}` },
  { name: 'tex-gouache', size: '1024x1024 (square)', plain: true, prompt: `A greyscale texture: a sheet of cold-press watercolour paper painted all over with one coat of thick grey gouache, broad visible dry-brush strokes in varying directions, slightly uneven coverage, subtle pooling and bristle streaks. Greyscale only, average brightness about 65 percent, low contrast, no motif, no vignette. ${TILE}` },
]
