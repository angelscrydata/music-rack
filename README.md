# music rack 🎛️

Browser music tools in one rack. Pick a unit on the left and goof off with it. Everything runs in your browser and nothing is uploaded.

**Try it: https://music-rack.angelscrydata.workers.dev**

## The units

- **key finder** `kf-01`: play a song out loud (or load a file) and it tells you the key, plus the guitar chords that fit, with a timeline of its sections when the key changes. [More](tools/key-finder/README.md)
- **pitch map** `pm-01`: sing into your mic and watch your pitch draw itself on a scrolling piano roll. Tuner, drone, exercises, ear training, range test. [More](tools/pitch-map/README.md)
- **guitar** `gp-01`: tab scrolls past a line in time with a click or drums: chord changes, spider, scales, string skipping, strumming. [More](tools/guitar/README.md)
- **bass** `bp-01`: the same for bass: root fifth octave, walking lines, scales, string crossing, muting. [More](tools/bass/README.md)
- **mic channel** `mc-01`: your mic through your speakers, live, with ten effects (reverb, echo, harmony, double, drive, robot, old timey radio and more) and presets. Made for singing while friends jam. [More](tools/mic-channel/README.md)
- **vocoder** `vc-01`: hold a chord with your mouse or keyboard and sing, and your voice becomes the chord. A harmonizer (your own voice, retuned to every note of the chord) and a classic vocoder, with an imogen heap setting. Pick a key and the seven chords that belong to it show up as pads on the A to J keys; in the rack, **match backing** takes the key and chord backing is playing. [More](tools/vocoder/README.md)
- **instruments** `in-01`: a mic for drums, guitar, bass, keys or the whole room, through your speakers, on one all-round setting that suits any instrument, with bass, clarity, treble, punch and room. [More](tools/instruments/README.md)
- **backing** `bk-01`: something to sing or noodle over: a beat maker with 808, studio and lofi kits, a metronome, chords in any key, and a soundboard you can drop into the beat. [More](tools/backing/README.md)

The units come in two sections: **practice** (key finder, pitch map, guitar, bass) and **mixing** (mic channel, vocoder, instruments, backing). Each unit remembers its own settings. Switching units closes the one you were on, so its mic and sound stop with it. The exceptions are the mixing units: they keep running, so your mic doesn't cut out mid-song (and a chord on hold keeps sounding while you look at pitch map), and their lights blink in the list while they're live. Go back to one to turn it off. Once backing has played, a **now playing** bar under the unit shows its beat and chords from any other unit, lighting each step and chord as it plays, with a button to start or stop it: handy for following the chords on the vocoder. Each unit has its own link, like `#pitch-map`, if you want to bookmark or share one. **fullscreen** in the header fills the screen with the rack; esc leaves.

**The mixer** (the button at the top right) is where mics, speakers, levels and recording live, for every unit at once. It opens as a column down the right side, top to bottom, and the unit moves over to make room, so you can keep playing while it's open:

- **speakers**: one choice for everything.
- **inputs**: one strip per mic plugged in. Give each one a job: **voice** (mic channel, pitch map, vocoder) or **instr** (instruments, key finder, guitar, bass), or **off**. A handheld mic on voice and the laptop's mic by the amp on instrument is the idea. Each mic has a level and a meter, so you can tap a mic and see which one it is. With no mic picked for a job, units use a USB mic if one's plugged in. Pretend mics that apps like Zoom add are hidden unless you ask for them.
- **units**: one strip per unit making sound, with a level, a mute and a meter.
- **record**: records the mixing units (mic channel, vocoder, instruments, backing), each on its own track, lined up. Under each take, a coarse level per track sets how they play together. **save mixed** saves one WAV at those levels; **save tracks** saves each track as its own WAV, all the same length, for mixing in another app. Takes can be renamed, played (click the waveform to jump) and deleted. Practice units' own sounds, like pitch map's drone or key finder's example song, stay out of takes, so you can use them mid-take.

The mic channel can stay on while you use the other units, so you can practise in pitch map or play the vocoder hearing yourself with your reverb and effects. While a mixing unit is on, a **mute mics** button sits in the header at the top and mutes them all at once, from any unit. With the mic channel on, the vocoder sends only the chord, since your voice is already coming out of the mic channel. Each unit still plays straight to the speakers, so the mixer adds no delay to your live voice. `rack-mic.js` and `mixer.js` handle this; opened on their own, outside the rack, the units keep their own mic menus.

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
