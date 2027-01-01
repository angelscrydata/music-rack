# bass practice `bp-01`

Tab practice for bass, in time.

## How it works

The tab scrolls right to left past a pink line. Play each note as it reaches the line. Each line is a string, G at the top; a number is the fret, 0 is the open string.

- **drill**: **root fifth octave** (over chord progressions), **walking lines** (a 12-bar blues, one note per beat; on hard, the last note of each bar leans into the next chord), **scales** (pentatonic and major), **string crossing** (same fret across strings, octaves, then an arpeggio), **muting** (short notes with gaps, and x dead notes).
- **key**: pick one (and major or minor) and every drill stays in it: root fifth octave and muting follow its chords, walking lines walk its I, IV and V with every note in the key, scales use its pentatonic and full scale, and string crossing becomes arpeggios of its chords. Any key moves around between keys.
- **level**: easy, medium or hard. Each sets a starting tempo (60, 80, 100); slide the tempo to suit you.
- **beat**: a click, a simple drum beat, or nothing.
- **count in**: four clicks before it starts.
- **hear it**: plays the notes along with you, so you know how they should sound.
- **listen**: uses the instrument mic (the **instr** job in the rack's mixer) to check each note. A hit pops the note in a green bubble and flashes the play line green; a miss gets a red box with a slash, a red flash, and a word saying whether it was missed or a wrong note. The score counts them, with your run of hits in a row. Each check needs a fresh attack near the note's time: from a little early to almost half a second late, counting the delay of your speakers and mic, so a strum that feels on the beat isn't marked late. A single note then needs its pitch held (an octave off is fine); a chord or strum has to sound more like that chord than like any other major or minor chord, each compared as a guitar really plays it, so a chord that shares notes with the right one (Em for Am) is caught. "Wrong" only shows when it's sure: a clear attack, well above the room's noise, and clearly other notes. If something was played but it can't tell what, that note isn't scored at all. The click and drums are ignored: they don't ring on the way a string does, and the check skips the first moments after an attack, where they sit. A note still ringing from before doesn't count again. Dead notes are checked by the attack alone, so one that lands on the click or a drum hit isn't scored. Turning listen on turns hear it off, and the other way round, so the mic only hears you.
- **double-click the tab** to jump back (or ahead) to the start of that bar. It counts you in again, and the notes from there are cleared so you can play them again.
- **endless**: on, it keeps making new bars. Off, it repeats four bars so you can drill them.

Space starts and stops. Its sound goes through the rack's mixer (it has a level there) but stays out of recordings, like the other practice units.

Part of [music rack](../../README.md). The engine is shared with the guitar unit, in `tools/tab-practice/`.
