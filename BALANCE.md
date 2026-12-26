# Balance

Two questions. Does running the gym well win belts? And does a good eye win fights?

**The players here are computer stand-ins, not people.** They already know what a habit looks like. Whether a person can spot one on tape is the question only you can answer.

## Running the gym

90 careers a row, 60 weeks each. Belt figures are good to about ±10 points.

| How he runs it | Won a belt | Middle week it came | Gym closed | Won, first three fights | Won, all fights |
|---|---|---|---|---|---|
| Signs whoever rings, same work every week, stays home on fight night | **4%** | 52 | 0% | 61% | 29% |
| Watches tape and calls the fight well, ignores the gym | **11%** | 46 | 0% | 72% | 44% |
| Runs good weeks, never watches tape, sends Walt | **12%** | 46 | 0% | 80% | 55% |
| Good weeks, tape, pads, fixes his own boxers' faults, sends Walt | **57%** | 38 | 0% | 88% | 60% |
| All of that, and works the corner himself | **84%** | 34 | 0% | 90% | 68% |

- **Neither half wins alone.** Great calls with a neglected gym, or a great gym with no tape, win a belt about one time in eight.
- **The corner matters:** 57% with Walt, 84% with you.
- **Nobody goes broke.** The money change went that far: none of 450 careers closed. Going under now takes a gym that has lost its members and spent its tin. If you want money to bite, raise `rent` in `data/career.json`.
- **Too much money late on** is still true.

Run it again: `node tools/manager.ts 90 60` (about two minutes). Raw figures are in `data/manager-results.json`.

# Calling a fight

Bouts are now amateur ones: three two-minute rounds. In a short bout one shout can decide everything, so a called answer scores a little less with the judges and hurts a little less than it did (`bout` in `data/career.json`). The 20 recorded long fights still match to the last number.

1,000 bouts a cell (±3 points), Eddie Marsh, share won:

| Coach | Danny Costa | Teddy Okafor | Marek Sorel |
|---|---|---|---|
| Says nothing | 60% | 44% | 35% |
| Calls at random | 48% | 45% | 27% |
| Right habit, poor timing | 81% | 48% | 35% |
| Right habit, good timing | 95% | 73% | 44% |
| Wrong habit, good timing | 33% | 35% | 29% |

The five targets were set against Teddy Okafor: silence 35–45%, random no better than silence, poor timing 45–55%, good timing 65–75%, the wrong habit no better than silence. All five are met within the margin of error: random calls came out a point above silence here, and two below it on 2,000 fresh bouts (44, 42, 45, 72 and 35%).

## Any boxer you build

Random boxers, 500 bouts a cell (±4 points):

| Opponent | Weight | Flaw | Silent wins | Well-called wins | Silent, stopped | Well called, stopped |
|---|---|---|---|---|---|---|
| Danny Costa | light | no | 60% | **96%** | 1% | 1% |
| Danny Costa | light | yes | 62% | **94%** | 1% | 1% |
| Danny Costa | middle | no | 54% | **92%** | 3% | 4% |
| Danny Costa | middle | yes | 58% | **93%** | 2% | 2% |
| Danny Costa | heavy | no | 50% | **91%** | 7% | 4% |
| Danny Costa | heavy | yes | 54% | **90%** | 5% | 6% |
| Teddy Okafor | light | no | 49% | **77%** | 1% | 2% |
| Teddy Okafor | light | yes | 51% | **77%** | 1% | 1% |
| Teddy Okafor | middle | no | 46% | **72%** | 1% | 3% |
| Teddy Okafor | middle | yes | 45% | **71%** | 2% | 6% |
| Teddy Okafor | heavy | no | 43% | **73%** | 2% | 11% |
| Teddy Okafor | heavy | yes | 45% | **68%** | 6% | 13% |
| Marek Sorel | light | no | 44% | **41%** | 1% | 2% |
| Marek Sorel | light | yes | 42% | **40%** | 1% | 2% |
| Marek Sorel | middle | no | 37% | **45%** | 3% | 6% |
| Marek Sorel | middle | yes | 36% | **46%** | 4% | 8% |
| Marek Sorel | heavy | no | 39% | **54%** | 5% | 14% |
| Marek Sorel | heavy | yes | 35% | **55%** | 6% | 17% |

## What to keep in mind

- **Against Sorel, a lightweight gets nothing from good calls** (44% silent, 41% well called), and middleweights little. It's the price of keeping Okafor on target: with a stronger score for a called answer, good timing beat Okafor 80% of the time or more.
- **Calling well gets your boxer stopped more often than silence does,** most at heavyweight. A call that finds nothing leaves them open.
- **Costa is easy on purpose.** They're there to teach the idea.
- Win rates say nothing about whether it's fun.

Run it again: `node tools/balance.ts 1000 --amateur`, `node tools/fighters.ts 500 --amateur`. Raw counts are in `data/balance-results.json` and `data/fighter-results.json`.
