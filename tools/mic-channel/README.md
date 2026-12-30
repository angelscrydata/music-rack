# mic channel 🎙️

Your mic through your computer's speakers, live, with reverb, echo and an old timey radio voice. Made for singing while friends jam: plug the mic and the speakers into the computer, hit **mic on**, and sing. You can record takes and play them back.

The effects are the same ones as in [angel hours karaoke](https://github.com/angelscrydata/angel-hours-karaoke), and so is the low-delay setup.

It runs entirely in your browser. Nothing is uploaded. Takes are kept until you delete them: in your browser on the website, or as audio files on your computer when you run it yourself (see below).

## How to use it

1. Open it in Chrome (or Edge or Arc). The **mic** menu starts on *auto*, which uses a plugged-in USB mic if there is one (and switches to it if you plug one in mid-song), or the computer's own mic if not. Pick a mic from the menu to always use that one. Pick your **speakers** too. The menus fill in once the browser is allowed to use the mic.
2. Press **mic on** and allow the microphone.
3. Sing. The **in** meter is your mic, the **out** meter is what goes to the speakers. **clip** lights when the out level is hitting the ceiling, so turn the volume down a little.

**delay** shows how long your voice takes to come out of the speakers. A wired mic and wired speakers keep it low.

## The effects

Ten faders, in the order the sound goes through them. Drag them, scroll on them, or use the arrow keys. Double-click one to put it back.

- **volume**: how loud the mic is, up to 200%.
- **tone**: warmer (down) or brighter (up). The middle is flat.
- **drive**: grit and crunch, for rock vocals.
- **old timey**: turns your voice into a 1930s radio crooner (thin, nasal and a bit gritty, without the record static).
- **robot**: a ring modulator, the classic sci-fi robot voice.
- **double**: two copies of you a hair late, one on each side, like a second take sung along. Makes a voice sound bigger.
- **harmony**: a second voice following you at a set interval. The button under it picks the interval: octave down, 5th down, 4th down, 3rd up, 5th up, octave up, or **chord**, which stacks three voices into a chord around you and fades your plain voice back, like a vocal harmonizer. Harmony voices trail you by a few hundredths of a second; your own voice doesn't wait for them.
- **reverb**: a big room (cathedral).
- **echo**: how much echo, and how long it rings on.
- **echo time**: the gap between echoes. Hit **tap** along to the beat and the echo lands on it.

The buttons above them are presets: **dry**, **karaoke** (the karaoke machine's sound), **cathedral**, **slapback**, **canyon**, **radio**, **stadium**, **choir**, **grunge**, **megaphone**, and **robot**. They set the effects but never touch the volume.

The harmony follows a fixed interval, so the chord is always a major chord built on whatever note you sing. It doesn't know the song's key: on some notes it will sound off, which is part of the fun.

**low cut** removes rumble, bumps and breath pops below 100 Hz. **mute** (or <kbd>M</kbd>) silences the mic in a hurry.

## Recording

Press **rec** (or <kbd>R</kbd>) to record your mic with its effects, and again to stop. Each take shows its waveform: click it to play from that spot. Click a take's name to rename it, **save** downloads it (an .m4a in Chrome), and **×** deletes it (click twice, so a stray tap can't lose one).

Takes record the mic only, not other sound on the computer.

Where they're kept depends on how you open it. On the website, takes and settings stay in that browser (clearing its site data loses them, so **save** the ones you love). Run on your own computer with `npm start`, each take is a real audio file in `saved/mic-channel/`, named after the take, and settings go in `saved/settings.json`. Those survive clearing the browser and changing ports, and renaming or deleting a take renames or deletes its file. Takes recorded in the browser before that move into the folder the first time you open it this way.

## Inside music rack

The mic channel keeps running when you switch to another unit, so your mic doesn't cut out mid-song. Its light in the list blinks while it's live, and blinks faster while it's recording. Come back to it to turn it off.

## Feedback

A laptop's built-in mic sits inches from its speakers and howls almost straight away, so if you turn the mic on with the built-in mic and no headphones, it starts muted and tells you why. Plug in headphones or an external mic, then press **M** to unmute.

**fb guard** is on by default. Feedback is one note ringing louder and louder; the guard listens for a single frequency far louder than everything else that holds steady, and dips just that note with a narrow filter (deeper if it comes back). Your voice has lots of harmonics close in level, so singing doesn't set it off. The screen says when it catches one. Its filters reset when you turn the mic off.

It can't fix a room on its own. If the speakers still howl, turn the volume down, point the speakers away from the mic, or stand behind them. Drive, a bright tone, lots of reverb and harmony all make feedback likelier.

## Across the rack

The mic and speakers you pick here are picked for every unit in the rack, and picking them in another unit switches them here too. The channel keeps running while you use other units: pitch map still follows your plain voice, and the vocoder adds only its chord on top of your voice from here. While it's on, **mute mic** in the rack's rail mutes it from anywhere.
