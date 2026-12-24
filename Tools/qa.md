# Big Linda’s White Elephant: QA checklist

An agent plays the site by this list with agent-device (web-app skill, `references/qa.md`), on the desktop and on the
phone. Each line: what to do → what must be true after. Add a line for every bug David reports.

## First ten seconds (every round, desktop laptop size and iPhone portrait)
- [ ] Fresh load → six animals on the rug and Linda in the doorway within 3 s, sharp, already fidgeting, title readable
- [ ] It’s obvious what to do: Tutorial and Free Play are the only big buttons; tap an animal → you are that animal

## Core flow (every round, desktop and the iPhone in portrait and landscape)
- [ ] Tutorial → nine short lessons done with real keys or thumbs → “That was the lesson.” with a Free Play button
- [ ] Free Play → numbers are dealt → every guest gets a turn, mine says “Your turn!”
- [ ] My turn: Grab a present, Rip until it’s open → its name and one line, and it lands in my chip at the top
- [ ] Steal from someone → tug of war (button turns red, “Pull!”) → the winner has it, the robbed one goes next
- [ ] Last swap → family photo → ranking **stays up until a button is pressed** (play at normal speed: a 3× bot once hid this) → Again and Stay a while both work

## Every beat
- [ ] Use every gift once: something stupid happens (25 gifts)
- [ ] Six special moves: Chomp, Egg, Neck, Charge, Roll, Tongue
- [ ] Tap the room: tree, fire, lights, tv, window, clock, stockings, pictures, lamp, sofa, Linda → each answers
- [ ] Tap a picture or the mirror until it falls → it lands on the floor, and tapping it there makes it hop
- [ ] Throw a present or a cushion → it flies, hits, somebody falls over

## Sound
- [ ] First tap → sound on (heard on the phone); the sound button shows its state; leaving the page silences it

## Sizes and poses
- [ ] Desktop laptop / short / wide / narrow: nothing cut off or overlapping, all six animals on the title
- [ ] iPhone landscape: controls fit beside the notch; Safari’s bars hidden and shown: every control still tappable
- [ ] iPhone turned mid-party, both ways: the same party after each turn, nothing cut off

## Must never happen
- [ ] A guest or a gift stuck outside the room, or a party that never reaches the photo
- [ ] A flying animal or sofa filling the whole screen (it dissolves near the camera)
- [ ] Baked shadows left on something that moved

## Needs the phone or the Mac
- How it sounds on a phone’s speaker (every clip was heard and scored one by one, `docs/SOUND-notes.md`; the mix in play was not)
- Frame rate and heat on a real iPhone, two thumbs at once
