# pitch map 🎤

Sing into your microphone and watch your pitch draw itself on a scrolling piano roll, live. A tuner, drone, scrolling exercises, ear training, a range test and drift stats, for practising singing in tune.

It runs entirely in your browser. Nothing is uploaded. Recordings stay in the tab unless you save them.

## How to use it

1. Open the page on a laptop or desktop and press **listen**. The **mic** menu under it starts on *auto*, which uses a plugged-in USB mic if there is one. Pick a mic to always use that one; you can switch mid-exercise.
2. Allow the microphone when your browser asks.
3. Sing. The line is your voice, the blocks underneath are the note you're nearest, and the tuner on the left shows the note and how many cents sharp or flat you are.

Colours: **white** = dead on (within 10¢), **pink** = close (within 25¢), **violet** = off. 100 cents is one semitone.

## The roll

- **Click a note name** down the left edge to hear it. **Double-click** one to drone it: a steady tone you can sing against, shown as a dashed line. A box at the top of the roll shows the drone, with **+5th** to add the fifth and **✕** to stop. One click on any note name also stops it. While it drones, the tuner names the interval you're singing (major 3rd, 5th, octave…) and says when it's in tune. In match and exercises, clicking a note doesn't count as you finding it: the mic stops listening while it plays. A drone on the answer doesn't count either.
- **Drag** the roll to look back in time or up and down. **back to now** (or double-clicking the roll) jumps back. Let go and it goes back to now by itself after a few seconds, or straight away in a game.

## Practice

Pick **your voice** first (low, mid-low, mid-high, high). Exercises and match are built around the key's home note in that range, and the range test can set it for you. Any octave counts in both, so if a note is too low or high for you, sing it an octave up or down.

- **sing**: sing anything. "steady" times how long you hold one note within 15¢, and it remembers your longest.
- **exercises**: notes scroll in from the right, and you sing each one as it crosses the line. Pick from 5-note scale, scale up and down, arpeggio, thirds, octave jumps, long tones or one note, at three speeds.
  - **guide**: *call & response* plays each note for as long as you'll hold it, then goes quiet while you sing it back, so the speaker never covers you while you're being scored. *first note only* gives you a starting pitch. *off* is all you.
  - **then**: stop, repeat, or *step up* / *step down* a half step each round (a classic warm-up), up to an octave.
  - Note chips fill in as you go: pink for a hit, white for dead on, crossed out for a miss. At the end you get your score, how far off you were on the notes you hit, and your best for that exercise.
- **match**: ear training. It plays a note, and you find it by ear and hold it for a moment. There's no time limit: take as long as you need, or press *skip* to see the note and move on. Ten rounds, scored on how many you found, how fast, and how in tune. While it plays, the tuner and roll ignore the speaker so they don't give it away. *plays for* sets the note length (0.5 to 5 seconds), *hear it again* replays it, *in key only* gives easier notes, and *show the note* shows the target.
- **range**: slide to your lowest and highest comfortable notes. Only notes you hold count. It shows your range and the closest voice type (a rough guide, not a label). *set my voice from this* picks your voice for exercises and match.

## Other things

- **key**: tints the lanes that belong to the key, with its home note in violet. Exercises and match use it too.
- **A4**: reference pitch from 430 to 446 Hz, if you sing with an instrument that isn't at 440.
- **#/b**: spell notes with sharps or flats.
- **- / +**: zoom the roll out or in.
- **rec / play / save**: record a take, play it back with its pitch line, and save it as an audio file.
- **where you drift**: for each note, whether you tend to sit sharp or flat, plus your overall lean.
- Settings are remembered in your browser.

Keyboard: `space` listen, `D` drone your home note, `R` record, `F` exercises, `M` match.

Use headphones for the drone and guide notes, so the mic only hears you.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
npm start
```

Then open http://localhost:5190 (that's the whole rack, from the repo's top folder). If that port is busy it moves to the next free one and prints the address. To pick a port yourself, run `PORT=3000 npm start`.

This tool is `index.html` in this folder. The rack's `server.js`, at the top of the repo, serves it. You can also put `index.html` on any static host. The microphone needs an `https://` address or `localhost`.

## How it works

The mic is read 50 times a second. Each 2048-sample window goes through the McLeod pitch method: a normalised autocorrelation whose first strong peak gives the period of the sound, refined between samples with parabolic interpolation. Readings that aren't clearly pitched (breath, noise) are dropped, and a 3-reading median smooths out the odd glitch. On a steady test tone it reads within 0.1¢.

Sister project: [key finder](https://github.com/angelscrydata/key-finder).

---

\* a transmission from [angels cry data](https://angelscrydata.com/) \*
