# Seconds Out: handoff

**The question:** is it fun to run a gym where your eye is the edge? You spot a man's habit on tape, drill the answer into your fighter, and find out on Friday whether you were right.

I can't answer that. No person has played it yet. Everything below says the game works and that good management wins.

## Play it

Open **`dist/seconds-out.html`** in a browser, in a wide window on a Mac or an iPad held sideways. It's one file and needs no internet. It saves itself after everything you do. Turn the sound on.

"Take over with Eddie Marsh" on the title screen skips making your first man.

| Key | Does |
|---|---|
| P, T, L, S | Phone, tapes, ladder, shop |
| E | End the week |
| 1–3 | Open a fighter's file |
| 1–6 | In a fight, the six calls |
| T, held | In a fight, throw in the towel |

To change things you need Node 22.18 or newer: `npm install`, then `npm run build`. Every number and every line of text is in `data/`. The game's name is `title` in `data/text.json`.

## How it goes

1. **The gym is where you live.** Up to three men, and you see them doing the work you set: bags, sparring, defense, roadwork, rest.
2. **Three evenings a week**, and more to do than that: an opponent's tape, the pads, watching your own man spar, a meal with him.
3. **The phone** brings fights. Take it, push for more money, or leave it. Rent and wages go out every Friday.
4. **Things go wrong.** Bad hands, visitors at the door, men coming in overweight.
5. **Fight night.** Work the corner yourself, or send Walt and listen on the radio. Then the purse, and the tape of what was really there.
6. **It ends** with a belt (you can carry on) or the locks changed. In computer-run careers a belt took about 40 weeks.

## What I checked

| Check | Result |
|---|---|
| Five to eight weeks played through the real buttons, at each of: Mac 1440×900, laptop 1280×800, big display 2560×1300, smallest window 800×560, and iPads held sideways (mini, older, 11 and 13 inch) | Finishes in all of them. No console errors, no network requests, nothing cut off |
| Same on a phone and an upright iPad | Finishes. Several screens scroll |
| Both endings, belt and locks changed, through the real screens | Reached. Each run started from a late save made by a computer stand-in |
| Close the page and reopen it | The career comes back exactly |
| Fight on screen is the same as the engine's own | Identical in every fight checked |
| Does good management win? 450 computer-run careers | Ignoring the gym wins a belt 1% of the time however well you call. Running it well wins one 61% of the time from home, 74% if you work the corner too. See `BALANCE.md` |
| 24 tests, including recorded fights and careers with checksums | Pass |

The stand-ins already know which habit to look for. People don't.

## Videos

- `media/gameplay.mp4`: one full round, bell to bell, then the stool. Three calls land, the last one for a knockdown.
- `media/tour.mp4`: a gym's first five weeks and first fight, with captions.

Screenshots of every screen are in `media/screens/`.

Both were made one frame at a time so they play at true speed. **They say nothing about how smoothly it runs on your machine.** I haven't tried it on a real iPad or Mac.

## Known problems

- **Money piles up late.** By week 60 a good gym has about $6,000 and little to spend it on.
- **Tall windows are second best.** Phones and upright iPads work, but the gym becomes one long column you scroll.
- The list after a fight scrolls when there are three or more entries. A few pages scroll in the smallest Mac window.
- **Sound was never heard by a person.** I checked levels and timing, not whether it sounds good.
- **Research is second-hand.** The network here blocked the boxing sites, so I worked from search summaries and watched no footage. `RESEARCH.md` says so throughout.
- Every fight is four rounds, title fights included.
- Both fighters are always orthodox, there's no referee figure, and nobody clinches.

## Boxing guesses to check

1. The gym keeps a third of the purse.
2. You take a man's place on the ladder by beating him. A title shot needs a top-three place and five wins.
3. Sweating off weight on the night costs him his legs. Coming in heavy costs a fifth of the purse.
4. Slipping **inside** the jab before the hook, not outside.
5. A jab lands in about 0.17 s, slower than life so you can read it.
6. Circling to his own left walks him into your right hand. Sources disagree on this one.

## Questions for you

1. Which evening did you most hate giving up? If none, three is too many.
2. Did you ever send Walt, and how did the radio feel?
3. Did you spot the habit yourself, and how did it feel when the answer landed?
4. Which punches or movements look wrong?
5. Which habits or answers in the table are wrong?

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

6. What should late money buy?

## Porting to Swift

There's no Swift code yet. What a port needs is kept apart from the browser:

| To port | Where it is |
|---|---|
| The gym, week by week | `src/career/`. Plain data in, plain data out: every tap is one `act(career, action)`. `tests/golden-careers.json` tells you when the port is right |
| The fight | `src/sim/`. Whole numbers, 60 ticks a second. `tests/golden.json` does the same job |
| Every number, word and colour | `data/*.json`, ready for `Codable` |
| How the screen is shared out | `src/view/layout.ts`: window size in, sizes and arrangement out. `tests/layout.test.ts` has windows to check against |
| Fighters | `sprites/` sheets with positions, or port `src/view/man.ts` to draw them from poses |
| The picture | `src/view/` draws into a plain array of colours, so it can go straight to a texture. Keep scaling on nearest neighbour |

How a window is used:
- **Gym, title and radio:** the picture fills the window, controls on top.
- **Fight:** the ring runs right across, calls in a row beneath. Two rows if it's narrow.
- **Tape, pads, sparring, corner, results:** picture left, notebook right.
- **Taller than wide:** one column.

It re-fits on every resize, even mid-round. A sensible smallest Mac window is 800×560. The save is one plain JSON object, so it can move to iCloud as it is.

Still to decide for native: pointer shapes, game controllers, haptics when an answer lands, and VoiceOver.

`DECISIONS.md` says why things are the way they are. `node tools/playthrough.ts mac` (or `ipad-wide`, `laptop` and others listed in the file) plays the game at that size.
