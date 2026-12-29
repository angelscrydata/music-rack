# pitch map 🎤

Sing into your microphone and watch your pitch draw itself on a scrolling piano roll, live. A tuner, drone, follow-along exercises, a range test and drift stats, for practising singing in tune.

It runs entirely in your browser. Nothing is uploaded. Recordings stay in the tab unless you save them.

## How to use it

1. Open the page on a laptop or desktop and press **listen**.
2. Allow the microphone when your browser asks.
3. Sing. The line is your voice, the blocks underneath are the note you're nearest, and the tuner on the left shows the note and how many cents sharp or flat you are.

Colours: **white** = dead on (within 10¢), **pink** = close (within 25¢), **violet** = off. 100 cents is one semitone.

## Practice modes

- **free sing**: sing anything. "steady" times how long you hold one note within 15¢, and it remembers your longest.
- **drone**: a steady reference note on the key's home note (add the fifth if you like). Sing against it to train your ear.
- **follow along**: notes scroll in from the right, and you sing each one as it crosses the line. Choose 5-note scale, scale up and down, arpeggio, thirds, octave jumps, long tones or one note, at three speeds, from any octave. With **guide** on, it plays each note as it arrives. At the end you get how many notes you hit and how far off you were when you were on them.
- **range test**: slide to your lowest and highest comfortable notes. Only notes you hold count. It shows your range and the closest voice type (a rough guide, not a label).

## Other things

- **key**: tints the lanes that belong to the key, with its home note in violet. The drone and exercises use it too.
- **A4**: reference pitch from 430 to 446 Hz, if you sing with an instrument that isn't at 440.
- **#/b**: spell notes with sharps or flats.
- **- / +**: zoom the roll out or in.
- **rec / play / save**: record a take, play it back with its pitch line, and save it as an audio file.
- **where you drift**: for each note, whether you tend to sit sharp or flat, plus your overall lean.
- Settings are remembered in your browser.

Keyboard: `space` listen, `D` drone, `R` record, `F` follow along.

Use headphones for the drone and guide notes, so the mic only hears you.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
npm start
```

Then open http://localhost:5180. If that port is busy it moves to the next free one and prints the address. To pick a port yourself, run `PORT=3000 npm start`.

The whole app is `index.html`, and `server.js` just serves it. You can also put `index.html` on any static host. The microphone needs an `https://` address or `localhost`.

## How it works

The mic is read 50 times a second. Each 2048-sample window goes through the McLeod pitch method: a normalised autocorrelation whose first strong peak gives the period of the sound, refined between samples with parabolic interpolation. Readings that aren't clearly pitched (breath, noise) are dropped, and a 3-reading median smooths out the odd glitch. On a steady test tone it reads within 0.1¢.

Sister project: [key finder](https://github.com/angelscrydata/key-finder).

---

\* a transmission from [angels cry data](https://angelscrydata.com/) \*
