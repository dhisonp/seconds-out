# Seconds Out: handoff

**The question:** is it fun to spot an opponent's habit on tape, then call it at the right moment in a live fight?

I can't answer that. Everything below says the game works and that a good eye wins. You have to play it.

## Play it

Open **`dist/seconds-out.html`** in a browser, on a phone or a laptop. It's one file and needs no internet. A session is about ten minutes. Turn the sound on.

On a laptop, keys **1–6** make the six calls and holding **T** throws in the towel.

To change things you need Node 22.18 or newer: `npm install`, then `npm run build`. Every number and every line of text is in `data/`. The game's name is `title` in `data/text.json`.

## What I checked

| Check | Result |
|---|---|
| Whole session through the real buttons, phone (390×844) and laptop (1280×800), all three opponents | Finishes. No console errors, no network requests |
| Does a good eye win? 15,000 computer-played fights, plus 5,000 on fresh fights | All five targets met against opponent 2: silent 43%, random 38%, right habit late 47%, right habit on time 73%, wrong habit 34%. See `BALANCE.md` |
| Other fighters: every weight, with and without a flaw, 18,000 fights | Good calls beat silence in every case. Weakest is a lightweight against Sorel, 38% to 50% |
| 13 tests, including 20 recorded fights with checksums | Pass |
| Fight on screen is the same as the engine's own | Identical, all three opponents |
| Each habit beside its clean version at phone size | I looked at all eight (`media/habits.png`). A test also checks that the outline changes, for all but circling, which shows in where he moves |
| Every screen at both sizes | I looked at screenshots (`media/screens/`) and fixed what overlapped or wrapped |
| Reduced motion | No flashing rays, no shake |

The balance results come from computer stand-ins that already know which habit to look for. No person has played this yet.

## Videos

- `media/gameplay.mp4`: one full round. Three calls land, two find nothing.
- `media/tour.mp4`: every screen in order, with captions.

Both were made one frame at a time so they play at true speed. **They say nothing about how smoothly it runs on your phone.** I haven't tried it on a real one.

## Known problems

- **Sound was never heard by a person.** I checked the levels and timing, not whether it sounds good.
- **Research is second-hand.** The network here blocked the sites, so I worked from search summaries and watched no boxing footage. `RESEARCH.md` says so throughout.
- Calling well also gets your man stopped more often than silence does, most of all at heavyweight.
- A flaw may be too good a deal: with its two extra points it comes out about even.
- The aftermath list scrolls when there are three or more entries.
- Both fighters are orthodox, there's no referee figure, and nobody clinches.

## Boxing guesses to check

1. Slipping **inside** the jab before the hook, not outside.
2. Punch speed: a jab lands in about 0.17 s, slower than life so you can read it.
3. Circling to his own left walks him into your right hand. Sources disagree on this one.
4. Tired: less bounce, hands sinking, mouth open. Hurt: legs go first.
5. A dropped right hand hangs a little wider than life, so it shows in his outline.

## Questions for you

1. Did you spot the habit yourself, and how did it feel when the call landed?
2. Which punches or movements look wrong?
3. Which habits or answers in the table are wrong?

   | He does this | You call | Your man throws |
   |---|---|---|
   | After his jab, drops his right hand | Slip, hook! | slip, lead hook |
   | After his jab, brings the jab back low | Over the top! | right hand |
   | Before his cross, pulls his right hand back | Beat him, 1‑2! | jab, right hand |
   | When he slips, bends forward at the waist | Uppercut! | rear uppercut |
   | When he's pressured, backs up in a straight line | Run him down, 1‑1‑2! | jab, jab, right hand |
   | When he's pressured, covers high, elbows wide | Hook downstairs! | lead hook to the body |
   | After a flurry, drops both hands to breathe | Now, 1‑2‑3! | jab, right hand, lead hook |
   | When he resets, circles to his own left | Right hand! | right hand |

4. Was silence ever the right choice?
5. Did you want a rematch after losing?

## For whoever builds the next version

- `src/sim/` is the engine: plain data and functions, whole numbers only, no browser. `tests/golden.json` has 20 fights with checksums. A port is right when it reproduces all of them.
- `sprites/` has every pose for all eight looks, with positions in `index.json`.
- `npm run` lists the tools. `DECISIONS.md` says why things are the way they are.
