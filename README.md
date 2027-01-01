# Seconds Out

A single-player boxing game about New York's fight rooms. Take Eddie Marsh from a Bronx gym to the Garden, or keep an amateur club alive and coach a contender of your own.

**Open [dist/seconds-out.html](dist/seconds-out.html) in a modern browser.** The whole game runs locally in one file, including the art, music and sound effects. Click or press a key to start the audio. The gear on the title screen controls sound, music, flashes and coaching tips.

## Get in the ring

Start with **Training** for a six-step lesson, then choose **Arcade Mode**. You're the fighter in white on the right. Tap the buttons or press the keys once for each move.

| Key | Move | Read |
| --- | --- | --- |
| A | Duck | Slip a high punch |
| S | Block | Protect the body |
| J | Jab | Hit the head when the gloves drop |
| K | Body | Go under a high guard |
| L | Smash | Spend three stars on an uppercut |
| P or Esc | Pause | Resume, mute or leave the bout |

Wait for the **last** shot of a combination, then counter. Defending earns a star. Landing a counter earns another. A Smash does the most damage as a counter. Take a breath to refill the green stamina bar. Win by knockout or by having the higher percentage of health left after 60 seconds. A tie favors the opponent.

Each win earns a medal and the first five offer a permanent perk for that run. Lose and you can rematch. The result screen lets you watch the last exchange in slow motion. Winning all six unlocks Hard mode. Select it on the first card of a fresh run.

**Records → NYC Gym tour** opens six illustrated cards. Pick any opponent for a single exhibition with no perks and no effect on your title run. The stub on each arcade fight poster opens the same historical note.

## Run a club

Choose **Gym Career → Quick start** to open the Boiler Room with Eddie Marsh. **New gym** lets you name your club and build a boxer. You can also continue a saved gym or watch the guided demo. In this mode you're the coach. Use the phone to sign fights, choose a weekly workout and spend your evenings studying film, coaching or raising money. On tape, **Find a clue** slows the action before a possible tell. Watch for repetition before committing a note. Drill an answer on the pads and call it at ringside. The post-fight tape shows what you caught and what you missed.

Use the arrows on a boxer’s yellow workout strip to cycle through heavy bag, sparring, defense, rest and roadwork. The gym floor updates with the routine you choose. The three yellow dots at the top show your remaining evenings. Select a fighter’s name to check their file or the cash total to open your books.

The **Club** window contains community work, tournament entry, equipment, weekly staff hires and eight goals. The night cab job trades an evening for cash, even while in debt. Three wins by your first boxer open recruitment. Chase the city title, mind the rent and keep an eye on each fighter's weight and recovery.

| Gym key | Action |
| --- | --- |
| P / T / L | Phone / tapes / ladder |
| C / B / E | Club / books / end week |
| Esc | Close a window or open settings |
| P or Esc during a round | Pause the fight |
| F / B during a round | Change speed / skip to the bell |
| Hold T during a round | Throw in the towel |

Saves live in the current browser, separately for the gym and arcade. Arcade saves the last checkpoint between bouts, including a pending perk choice. A live bout starts over after a reload. If browser storage is blocked, progress lasts only for that session. Moving the file or changing the site, profile or device may give you a fresh save.

## New York research

The matchups, careers and artwork are fictional. The stops on the tour take inspiration from real locations across different decades. The illustrations are artistic interpretations. The cab shift is inspired by Bobby Gleason's second job. The in-game finances and the size of the purse for a shift are game rules.

- [Gleason’s Gym history](https://www.gleasonsgym.com/gym-history) covers the Bronx rent, monthly dues, cab shifts, women’s training and the move to Brooklyn.
- [Sunnyside Garden Arena](https://en.wikipedia.org/wiki/Sunnyside_Garden_Arena) covers the former tennis court, first card and local television.
- [St. Nicholas Rink](https://en.wikipedia.org/wiki/St._Nicholas_Rink) covers the ice rink, televised boxing and closing date.
- [Village Preservation, A Boxing Legend’s Memory Lives on 14th Street](https://villagepreservation.org/2012/01/11/a-boxing-legends-memory-lives-on-14th-street-2/) includes the 1957 photo and the misspelled Gramercy sign.
- [Katie Taylor vs. Amanda Serrano](https://en.wikipedia.org/wiki/Katie_Taylor_vs._Amanda_Serrano) covers the 2022 Garden main event and decision.

The Street Cartoon edition uses custom SVG lettering and icons. The cover, rival portraits and painted rooms were created with OpenAI image generation. The fighters use the game’s 3D skeleton and hand-authored Canvas paths for faces, gloves, clothing and limbs. The same poses drive training, live bouts and replay. The original music loop was generated with Sound. Effects use Web Audio. [Anton](assets/Anton-OFL.txt) is bundled under the SIL Open Font License.

## Development

Use Node 24 or newer. Run `npm ci`, `npm run check`, `npm test` and `npm run build`. The build produces identical offline pages at `dist/seconds-out.html` and `site/index.html`.

Browser tests use Playwright with Chromium. Install Playwright locally or globally and install its Chromium build, or set `CHROMIUM` to a system Chromium executable.

```sh
node tools/arcade-play.mjs
node tools/arcade-play.mjs --touch
node tools/playthrough.ts laptop --weeks=14
node tools/playthrough.ts mac --from=belt
node tools/playthrough.ts phone --from=broke
```

The browser scripts advance the game clock to test full runs, checkpoints and ending scenarios. The career ending tests start from prepared saves. Earlier design notes in HANDOFF, DECISIONS, RESEARCH and BALANCE describe the original management game.
