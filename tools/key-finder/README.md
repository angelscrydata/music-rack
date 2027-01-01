# key finder 🎵

Play a song out loud and key finder tells you what key it's in, then shows the guitar chords that go with it. Tap a chord to hear it.

**Use it here: https://key-finder.angelscrydata.workers.dev/**

It runs entirely in your browser. Nothing is recorded, saved or uploaded.

## How to use it

1. Open the site on a laptop or desktop and press **listen**.
2. Allow the microphone when your browser asks.
3. Play a song out loud, from speakers or your phone held near the mic.
4. Give it **20–30 seconds**. A first guess shows up after a few seconds, and the **lock** meter fills as it gets more sure.
5. Press **stop** when you're happy, or **start over** for the next song.

No mic, or want something exact? Press **use a file** and pick an audio file (mp3, wav, m4a and most other formats your browser can play). **play example** plays a short demo in G major so you can see how it works.

It works on any music: singing, piano, a full band. Only the chord diagrams are guitar-specific.

## Reading the results

- **The key**, for example "G major", in big letters, with the seven notes of its scale underneath.
- **How sure it is**: *confident*, *fairly sure* or *close call*, plus the runner-up key.
- **home**: every major key shares its notes with a minor key (G major and E minor use the same notes). If the song feels like it "lands" on the other one, tap it to switch. The chords update too.
- **note level**: how much of each note it heard. Pink bars are notes in the key, and the violet bar is the home note.
- **tuning**: how far the recording sits from standard tuning, in cents (100 cents = one semitone). Small numbers are normal.
- **key timeline**: under the readouts on the left, the recording so far as a strip of sections, one per key, each as wide as it lasts. A song that changes key shows a section for each part. While listening, the big key readout follows the section you're in now. For a file, it shows the key the song spends the most time in. Tap a section to see its key, notes and chords. Tap it again to go back.
- **chords**: the chords that belong to the key, as diagrams. Outlined pads are the ones most songs in that key use. Press **how to read** for a quick guide to the diagrams and the roman numerals (I, IV, V…).

## Tips

- **Louder and fuller is better.** Laptop speakers and phone speakers lose the bass, which makes keys harder to tell apart. Real speakers or headphones held close to the mic work best.
- **"close call" usually means major vs minor.** The chords on screen are the same either way. Play along and use **home** to pick the one that feels like where the song rests.
- **Songs that change key** get a section on the timeline for each key. A change needs about 8 seconds in the new key to count, so a passing chord from outside the key doesn't start a new section.
- The microphone needs a desktop browser (Chrome, Firefox, Safari or Edge) on an `https://` address or `localhost`.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
git clone https://github.com/angelscrydata/key-finder.git
cd key-finder
npm start
```

Then open http://localhost:5190 (that's the whole rack, from the repo's top folder). If that port is busy it moves to the next free one and prints the address. To pick a port yourself, run `PORT=3000 npm start`.

This tool is `index.html` in this folder. The rack's `server.js`, at the top of the repo, serves it. You can also put `index.html` on any static host.

## How it works

It takes short slices of the audio, finds the strongest pitches in each, and adds them up into a 12-note profile: how much C, C♯, D… it heard. That profile is compared with the typical note pattern of all 24 major and minor keys (the Krumhansl–Kessler profiles), and the closest match wins. When the top two are a major key and its relative minor, it also looks at which chord the music keeps resolving to. When the audio has little bass, it corrects for overtones, which would otherwise pull the answer a fifth too high.

For key changes, it cuts the audio into 2-second windows and scores each one against all 24 keys, using the 10 seconds around it. It then finds the likeliest run of keys through the song, with a cost for each change, so only a real modulation starts a new section. Each boundary is then moved to where the windows on either side best fit their own keys, and each section's key is settled the same way as a whole song's.

---

\* a transmission from [angels cry data](https://angelscrydata.com/) \*
