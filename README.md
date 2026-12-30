# music rack 🎛️

Browser music tools in one rack. Pick a unit on the left and goof off with it. Everything runs in your browser and nothing is uploaded.

**Try it: https://music-rack.angelscrydata.workers.dev**

## The units

- **key finder** `kf-01`: play a song out loud (or load a file) and it tells you the key, plus the guitar chords that fit. [More](tools/key-finder/README.md)
- **pitch map** `pm-01`: sing into your mic and watch your pitch draw itself on a scrolling piano roll. Tuner, drone, exercises, ear training, range test. [More](tools/pitch-map/README.md)
- **mic channel** `mc-01`: your mic through your speakers, live, with ten effects (reverb, echo, harmony, double, drive, robot, old timey radio and more) and presets. Pick your mic and speakers, and record takes. Made for singing while friends jam. [More](tools/mic-channel/README.md)
- **vocoder** `vc-01`: hold a chord with your mouse or keyboard and sing, and your voice becomes the chord. A harmonizer (your own voice, retuned to every note of the chord) and a classic vocoder, with an imogen heap setting. Pick a key and the seven chords that belong to it show up as pads on the A to J keys. [More](tools/vocoder/README.md)

Each unit remembers its own settings. Switching units closes the one you were on, so its mic and sound stop with it. The exception is the mic channel: it keeps running, so your mic doesn't cut out mid-song, and its light blinks in the list while it's live. Each unit has its own link, like `#pitch-map`, if you want to bookmark or share one.

**One mic for the whole rack.** Pick your mic (and speakers) in any unit and every unit uses it. The mic channel can stay on while you use the others, so you can practise in pitch map or play the vocoder hearing yourself with your reverb and effects. While it's on, a **mute mic** button sits in the rail so you can silence it from any unit, and the vocoder sends only the chord, since your voice is already coming out of the mic channel. `rack-mic.js` handles this.

On a laptop or desktop the units sit down the left side, and on small windows they shrink to just their names. On a phone they become a row across the top.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
npm start
```

Then open http://localhost:5190. If that port is busy it moves to the next free one and prints the address. To pick a port yourself, run `PORT=3000 npm start`.

Run this way, settings and recordings are saved in a `saved/` folder here, so they survive clearing the browser or switching ports. On the website they stay in the browser instead. `saved/` is never committed (it's in `.gitignore`) and never uploaded with the site (it's in `.assetsignore`).

It's all static files: `index.html` is the rack, each unit lives in `tools/<name>/index.html`, and `server.js` serves them and handles the saving. You can put the folder on any static host. The microphone needs an `https://` address or `localhost`.

## Adding a unit

1. Make a folder under `tools/` with an `index.html`.
2. Add one line to the `TOOLS` list in `index.html` (id, name, a two-or-three-word descriptor shown under the name, and a one-line description that shows on hover).
3. When the unit is loaded inside the rack it gets an `embedded` class on its `<html>`. Use it to hide its own header and footer, since the rack has them.

---

\* a transmission from [angels cry data](https://angelscrydata.com/) \*
