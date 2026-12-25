# Balance

Two questions. Does running the gym well win belts? And does a good eye win fights?

**The players here are computer stand-ins, not people.** They already know what a habit looks like. Whether a person can spot one on tape is the question only you can answer.

## Running the gym

90 careers a row, 60 weeks each. Belt figures are good to about ±10 points.

| How he runs it | Won a belt | Middle week it came | Gym closed | Won, first three fights | Won, all fights |
|---|---|---|---|---|---|
| Signs whoever rings, same work every week, stays home on fight night | **0%** | – | 4% | 34% | 16% |
| Watches tape and calls the fight well, ignores the gym | **1%** | 56 | 8% | 52% | 34% |
| Runs good weeks, never watches tape, sends Walt | **6%** | 60 | 19% | 76% | 38% |
| Good weeks, tape, pads, fixes his own men's faults, sends Walt | **61%** | 43 | 0% | 76% | 49% |
| All of that, and works the corner himself | **74%** | 40 | 4% | 78% | 57% |

What that says:

- **The game is won outside the ring.** Calling fights brilliantly while ignoring the gym almost never wins a belt. Good weeks, tape and pads win one about three times in five, even with Walt in the corner.
- **Being in the corner yourself still counts:** 74% against 61%. That gap is inside the margin of error for 90 careers, though every run so far has pointed the same way.
- **Tape and pads are what separate a manager from a trainer.** The same good weeks without them win 6%.
- **Too much money late on.** By week 60 the good ones have about $6,000 and little to spend it on.

Run it again: `node tools/manager.ts 90 60` (about two minutes). Raw figures are in `data/manager-results.json`.

# Calling a fight

The fight itself hasn't changed since these were measured: the 20 recorded fights still match to the last number.

Computer stand-ins played whole fights with the same buttons you get. They see only his posture, his hands and the distance, a quarter of a second or more late. They never see the engine's odds.

They know which habit to look for before the bell.

## Against the targets

Opponent 2, Teddy Okafor. Same fighter every time (Eddie Marsh, middleweight, no flaw, chin varies). 1,000 fights a row, so each figure is good to about ±3 points. The last column repeats the test on 1,000 other fights that played no part in the tuning.

| Coach | Target | Won | Met? | Other fights |
|---|---|---|---|---|
| Says nothing | 35–45% | 43% | yes | 45% |
| Calls at random | no better than silence | 38% | yes | 39% |
| Right habit, poor timing | 45–55% | 47% | yes | 47% |
| Right habit, good timing | 65–75% | 73% | yes | 73% |
| Wrong habit, good timing | no better than silence | 34% | yes | 37% |

Draws are about 8–17% of fights against him, so "won" and "lost" don't add up to 100.

"Poor timing" means calling 0.2 to 1.1 seconds later than the good-timing stand-in.

## All three opponents

### 1. Danny Costa

| Coach | Fights | Won | Lost | Drawn | Stoppage wins | Stopped | Calls a fight | Called answers landed | Knockdowns for / against |
|---|---|---|---|---|---|---|---|---|---|
| Says nothing | 1000 | **57.9%** | 29.1% | 13.0% | 1.8% | 3.6% | 0.0 | 0.0 | 0.06 / 0.07 |
| Calls at random | 1000 | **45.5%** | 41.6% | 12.9% | 6.4% | 7.5% | 43.8 | 1.3 | 0.21 / 0.12 |
| Right habit, poor timing | 1000 | **85.4%** | 10.9% | 3.7% | 23.3% | 7.1% | 18.1 | 5.3 | 0.65 / 0.16 |
| Right habit, good timing | 1000 | **94.1%** | 5.6% | 0.3% | 45.2% | 4.8% | 18.0 | 8.9 | 1.18 / 0.11 |
| Wrong habit, good timing | 1000 | **36.0%** | 50.2% | 13.8% | 3.5% | 8.5% | 22.7 | 0.5 | 0.11 / 0.23 |

### 2. Teddy Okafor

| Coach | Fights | Won | Lost | Drawn | Stoppage wins | Stopped | Calls a fight | Called answers landed | Knockdowns for / against |
|---|---|---|---|---|---|---|---|---|---|
| Says nothing | 1000 | **43.4%** | 40.6% | 16.0% | 0.9% | 2.4% | 0.0 | 0.0 | 0.02 / 0.07 |
| Calls at random | 1000 | **38.1%** | 46.3% | 15.6% | 2.0% | 4.2% | 45.9 | 2.5 | 0.09 / 0.10 |
| Right habit, poor timing | 1000 | **47.3%** | 39.7% | 13.0% | 3.0% | 8.4% | 24.7 | 4.2 | 0.16 / 0.24 |
| Right habit, good timing | 1000 | **72.9%** | 19.4% | 7.7% | 10.6% | 9.8% | 26.2 | 8.5 | 0.41 / 0.24 |
| Wrong habit, good timing | 1000 | **34.2%** | 52.3% | 13.5% | 3.2% | 9.1% | 22.0 | 1.8 | 0.14 / 0.26 |

### 3. Marek Sorel

| Coach | Fights | Won | Lost | Drawn | Stoppage wins | Stopped | Calls a fight | Called answers landed | Knockdowns for / against |
|---|---|---|---|---|---|---|---|---|---|
| Says nothing | 1000 | **32.5%** | 53.9% | 13.6% | 0.4% | 4.7% | 0.0 | 0.0 | 0.01 / 0.09 |
| Calls at random | 1000 | **21.5%** | 68.2% | 10.3% | 2.2% | 8.7% | 44.8 | 1.9 | 0.10 / 0.14 |
| Right habit, poor timing | 1000 | **34.6%** | 54.8% | 10.6% | 3.8% | 10.2% | 23.9 | 3.4 | 0.17 / 0.22 |
| Right habit, good timing | 1000 | **58.0%** | 32.2% | 9.8% | 12.1% | 9.9% | 27.7 | 7.6 | 0.42 / 0.24 |
| Wrong habit, good timing | 1000 | **30.0%** | 60.0% | 10.0% | 1.5% | 10.5% | 21.7 | 1.7 | 0.10 / 0.25 |

What stands out:

- **Costa is easy on purpose.** Even late calls win 85%. He's there to teach the idea, and half the good-timing fights end early.
- **Sorel beats a silent corner**, 54% to 33%. Good calls turn that round, 58% to 32%.
- **Shouting at random always costs you.** Your man stops listening: about half of random calls are ignored.

## Any fighter you bring

The first version was only balanced for Eddie Marsh. An automated playthrough with a flawed heavyweight then lost to Okafor six times running. Testing that fighter on his own showed good calls only won him 42%. Two causes: at heavyweight a mistimed call often got him stopped, and a flaw cost far more than its two points were worth.

I made heavyweight punches less final, evened out lightweight, and made opponents go after a flaw less often. That same heavyweight went from 42% to 64% against Okafor with good calls. Eddie Marsh's numbers didn't move.

Random fighters, 500 fights a cell (±4 points):

| Opponent | Weight | Flaw | Silent wins | Well-called wins | Silent, stopped | Well called, stopped |
|---|---|---|---|---|---|---|
| Danny Costa | light | no | 62% | **96%** | 2% | 3% |
| Danny Costa | light | yes | 62% | **98%** | 3% | 2% |
| Danny Costa | middle | no | 57% | **95%** | 5% | 5% |
| Danny Costa | middle | yes | 58% | **93%** | 4% | 6% |
| Danny Costa | heavy | no | 49% | **91%** | 10% | 8% |
| Danny Costa | heavy | yes | 53% | **90%** | 9% | 8% |
| Teddy Okafor | light | no | 45% | **73%** | 2% | 3% |
| Teddy Okafor | light | yes | 44% | **73%** | 1% | 2% |
| Teddy Okafor | middle | no | 39% | **70%** | 2% | 11% |
| Teddy Okafor | middle | yes | 42% | **68%** | 3% | 12% |
| Teddy Okafor | heavy | no | 39% | **63%** | 6% | 24% |
| Teddy Okafor | heavy | yes | 40% | **66%** | 8% | 20% |
| Marek Sorel | light | no | 38% | **50%** | 1% | 2% |
| Marek Sorel | light | yes | 36% | **53%** | 3% | 3% |
| Marek Sorel | middle | no | 34% | **52%** | 4% | 12% |
| Marek Sorel | middle | yes | 32% | **57%** | 6% | 11% |
| Marek Sorel | heavy | no | 29% | **62%** | 10% | 21% |
| Marek Sorel | heavy | yes | 30% | **64%** | 13% | 22% |

## What to keep in mind

- **Calling well gets your man stopped more often than silence does** against Okafor and Sorel, most of all at heavyweight. A call that finds nothing leaves him open. I left it in: it's the price of being wrong.
- **A flaw plus its two points comes out about even.** It may need more bite.
- **Good calls help a lightweight least against Sorel** (38% to 50%).
- Win rates say nothing about whether it's fun.

Run it again: `npm run balance -- 1000`, `npm run fighters -- 500`. Add `--from=50000` to the first for fresh fights. Raw counts are in `data/balance-results.json` and `data/fighter-results.json`.
