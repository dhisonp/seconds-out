> For the current game, controls and build instructions, see [README.md](README.md). This handoff describes the earlier career-only build.

# Seconds Out: handoff

**The question:** is it fun to run a gym where your eye is the edge? You spot a man's habit on tape, drill the answer into your fighter, and find out on Friday whether you were right.

I can't answer that. No person has played it yet. Everything below says the game works and that good management wins.

## Play it

Open **`dist/seconds-out.html`** in a browser, in a wide window on a Mac or an iPad held sideways. It's one file and needs no internet. It saves itself after everything you do. Turn the sound on.

- **New here?** Press **Watch a demo** on the title screen. The game plays itself; stop or take over whenever you like.
- **New game** starts with building your boxer. **Quick start with Eddie Marsh** skips that.
- A save from the earlier version won't load.

| Key | Does |
|---|---|
| P, T, L, C | Phone, tapes, ladder, the club |
| E | End the week |
| H | Help |
| 1–3 | Open a boxer's file |
| 1–6 | In a fight, the six calls (on the pads, the punches) |
| F, B | In a fight: faster, skip to the bell |
| T, held | In a fight, throw in the towel |

To change things you need Node 22.18 or newer: `npm install`, then `npm run build`. Every number and every line of text is in `data/`. The game's name is `title` in `data/text.json`.

## Put it online

Push to a GitHub repository, then set **Settings → Pages → Source → GitHub Actions**. Every push to `main` is checked, built and published (`.github/workflows/pages.yml`). The page is public to anyone with the address. Saves stay in each player's browser and survive updates as long as the address doesn't change.

Any other host: build with `npm run build` and serve the `site` folder.

## Your ten points

| You said | What changed |
|---|---|
| Not enough to do | Holding the pads is a timing game; classes, flyers, club nights, gear, tournaments; goals to chase |
| Budget unclear, negative at once | Start with $400, this week's change under it, tap it for the books |
| Fights too long | Three 2-minute rounds, 2× and 4×, skip to the bell or the result |
| Amateur only | No purses or pro belts |
| Not clear what to do | Walt's tips, a "Next" line in the gym, "?" for help |
| UX polish | Every screen revisited; a "scroll for more" note where a window runs over |
| Animations | Punches jolt what they hit, feet and hands stay busy, a short freeze on a clean one |
| Builder | Seven pages: name, face, body, kit, style, training, card |
| Others don't arrive after three wins | Nobody comes before three bouts won; three turn up right after the third |
| Demo | **Watch a demo** |

## How it goes

1. **Build your boxer.** For a while they're the only one you have.
2. **Three evenings a week**, and more to do than that: an opponent's tape, the pads, sparring, a meal, the club.
3. **The phone** brings bouts. Members' dues pay the rent every Friday.
4. **Three wins** and three kids turn up. You can run up to three boxers.
5. **Fight night.** Work the corner, send Walt and listen on the radio, or just take the result.
6. **It ends** with the city title (you can carry on) or the locks changed.

## What I checked

| Check | Result |
|---|---|
| 6 to 14 weeks through the real buttons: Mac 1440×900, laptop, big display 2560×1300, smallest window 800×560, iPads sideways (mini, older, 11 and 13 inch) | Finishes in all. No console errors, no requests beyond the page itself |
| Same on a phone and an upright iPad | Finishes. Several screens scroll |
| Both endings, city title and locks changed | Reached, each from a prepared late save |
| Close and reopen | The career comes back exactly (see the first known problem) |
| Fight on screen against the engine alone | Identical in every fight checked |
| 450 computer-run careers | See `BALANCE.md` |
| 30 tests, including recorded fights and careers | Pass |

The stand-ins already know which habit to look for. People don't.

## Videos and screenshots

They're large and generated, so they aren't in the repository. `npm run video` films the demo and one round into `media/`, and `node tools/playthrough.ts mac --shots` saves every screen. Both need Playwright (installed globally) and ffmpeg. The videos are made one frame at a time, so **they say nothing about how smoothly it runs on your machine.** I haven't tried it on a real iPad or Mac.

## Known problems

- **Saves in one test browser.** In automated runs, reloading the page opened straight from disk sometimes came back with no save (served over http it never did). I couldn't tell whether real Safari or Chrome can do this. Please close and reopen it once and see that your gym is still there.
- **Money piles up late.** A well run gym has little to spend it on.
- **Against the champion, good calls don't help a lightweight** in the short bouts. See `BALANCE.md`.
- **Tall windows are second best.** Phones and upright iPads work, but the gym becomes one long column you scroll. A few pages also scroll in the smallest Mac window.
- **Sound was never heard by a person.**
- **Research is second-hand.** The network here blocked the boxing sites, so I worked from search summaries and watched no footage. `RESEARCH.md` says so throughout.
- Both fighters are always orthodox, there's no referee figure, and nobody clinches.

## Boxing guesses to check

1. Amateur money: dues, class fees and club nights against rent.
2. You take a man's place on the ladder by beating him. A title shot needs a top-three place and four wins.
3. Sweating off weight on the night costs them their legs. Miss the weight and there's no bout.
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
