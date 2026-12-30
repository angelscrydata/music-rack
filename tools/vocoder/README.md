# vocoder

Sing into your mic and hold a chord: your voice becomes the chord. Part of [music rack](../../README.md).

## Playing chords

- **Pick a key** (and major or minor). The seven chords that belong to it show up as pads, each with its roman numeral, its notes and its key.
- **Play them** by clicking a pad, or with `A` `S` `D` `F` `G` `H` `J` (or `1` to `7`). Hold `shift`, or turn on **7ths**, for the 7th chords. `space` stops the chord.
- **hold** on: a chord keeps playing until you pick another or press it again. Off: it plays only while you hold the key or mouse button, like a piano.
- **low note** adds the chord's root about an octave below. **range** moves the chord lower or higher to suit your voice.
- The keyboard under the pads lights up the notes being played, and the voices move as little as they can from one chord to the next, the way a keyboard player's hand would.
- With the mic off, clicking a chord plays it on a soft piano, so you can learn the chords first.

## Two engines

- **harmonizer**: your own voice, retuned to every note of the chord at once. It finds the length of each cycle of your voice, cuts a grain two cycles long around the newest one, and lays copies down at each chord note's rate. A grain keeps the shape of your vowel, so the voices still sound like you, only many of you. Breaths and "s" sounds pass through, quieter, so words stay clear. The voices trail you by about two of your cycles, around 7 to 10 ms.
- **vocoder**: a synth plays the chord, and 18 band filters on your mic open and close the same bands of the synth, so the synth says your words. The classic robot sound. Talking and whispering work too.

With no chord held, your own voice comes through as it is, with the tone and space faders. Hold a chord and the chord voices take over; the **your voice** fader sets how much of your plain voice stays in under them.

## Settings

- **imogen heap**: the harmonizer with close chords, the low note, a slow slide between chords, a big room and none of your plain voice. Hide and Seek was made with a vocal harmonizer, not a vocoder: her voice and a keyboard, nothing else. Sing long, smooth vowels and change chords slowly.
- **choir**, **close**, **chipmunks**: more harmonizer sounds. **robot** and **synth choir** use the vocoder.

## Faders

your voice (how much plain voice stays in under a chord), chord (the harmony voices), double (a second, slightly different voice on every note), spread (left to right), formant (deeper or smaller sounding without changing the notes), glide (how slowly voices slide to a new chord), space (reverb), tone (warm to bright).

## Feedback

Wear headphones: the mic would hear the harmony from the speakers and feed it back in. With a laptop's own mic and no headphones it starts muted, and the feedback guard from the mic channel dips any note that starts to howl. `M` mutes.

## Inside music rack

The vocoder keeps running when you switch to another unit, and its light in the list blinks while it's on. With **hold** on, the chord keeps sounding while you're somewhere else, so you can sing over it in pitch map. The chord keys only work while you're looking at the vocoder. Come back to it to change the chord or turn it off. **mute mics** in the rack's header mutes it from anywhere.
