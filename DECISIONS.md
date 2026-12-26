# Decisions

Simple choices made where the brief was open. Newest at the bottom.

| # | Decision | Why |
|---|---|---|
| 1 | The opponent is always on the **left** of the screen, your fighter on the right with his back partly to us. | Both are orthodox, so only the man facing right shows us his chest and right hand. On the other side, half the habits would be hidden by his own body. |
| 2 | ~~The camera follows the line between the fighters.~~ Replaced by 9: the view is flat and side-on, and scrolls. | |
| 3 | 60 engine ticks a second. State is integers only: millimetres, ticks, percent. | Easy to port and check. |
| 4 | Poses live outside the engine but advance once per engine tick. | Tape, replays and live fights animate the same way. |
| 5 | Punches are slower than life: a jab lands in about 0.17 s and is home in 0.45 s. **(guess)** | A real one is too quick to read on a phone. |
| 6 | No referee figure. The count appears as text. | He'd stand in front of the thing you're trying to see. |
| 7 | "Slip, hook!": your man slips to his own left, inside the jab. **(guess)** | It loads the lead hook, and the opponent's right hand is down. The owner may prefer the outside slip. |
| 8 | **2D pixel art replaces the low-poly 3D look.** The 3D code and library are gone. | The owner asked for it. |
| 9 | One pixel size for the whole screen: fighters, buttons and lettering all sit on the same grid (2 screen pixels on a phone, 3 on a laptop, 2.5 to 3.5 on an iPad). | Mixed pixel sizes are what make pixel art look fake. |
| 10 | Fighters are drawn by code as sprites from the pose, not from hand-drawn frames. The picture changes every second tick (30 drawings a second), and always on the tick a glove lands. | Every habit, look and weight gets drawn without thousands of frames, and it still moves like sprite animation. `npm run sprites` writes them out as sheets. |
| 11 | The lettering is three small fonts of our own, drawn as pixels in `data/fonts.json`. | Outline fonts blur on a pixel grid, and nothing is borrowed. |
| 12 | A dropped hand hangs **outside** the hip, a little further than life. **(guess)** | In front of the trunks it only changed colour. Now it changes his outline too. |
| 13 | At heavyweight, one punch ends fights less often than first planned, and an opponent goes after your man's flaw less often. | Before this, a flawed heavyweight won only 42% against Okafor even with good calls. The eye has to matter whoever you bring. See `BALANCE.md`. |
| 14 | After the fight, "Watch" starts with the moments you missed, latest first. | The loss should make you think "I should have seen that". |
| 15 | Replays after the fight re-run the recorded presses. | The engine gives the same fight from the same presses, and the playthrough checks it. |
| 16 | **The look follows Game Boy Advance hardware, with our own art.** Every colour sits on one of 32 steps of red, green and blue. Light, smoke and shadow are flat see-through colour instead of dots. Outlines take a dark version of the colour beside them. Menus are tiled backdrops, framed windows and plates. Screens change by going from big blocks to sharp. | The owner asked for it to feel more like GBA. Nothing is copied from any game. |
| 17 | Calls are printed in the upright fight-bill lettering on plates, no longer on strips of tape. The notebook keeps the marker pen. | On a plate the marker's leaning "I" read as a slash. |
| 18 | Menu colours live in `data/theme.json`, and the rules for sharing out the screen in `src/view/layout.ts`, which is numbers in and numbers out. | iPad and Mac come later in Swift. The same data and rules can be read there. |
| 19 | On a display with two dots per point, a picture pixel can be 2.5 or 3.5 points wide. | It's still a whole number of dots, so it stays sharp, and iPads get a bigger picture. |
| 20 | **The gym is the game; the fight is the payoff.** You play a week at a time from a picture of your gym. This overrides the first brief's list of things to leave out: a gym, money, several fighters and rankings are in. | The owner asked for the game to happen outside the ring. |
| 21 | Three evenings a week, up to three boxers, and more to do than evenings to do it in: tape, pads, watching your own boxer, a meal, and jobs around the club. | Choosing what to skip is the management. |
| 22 | The only numbers on show are ones a real trainer has: money, records, weight on the scale, dates and the ranking. Everything else is words ("Heavy legs", "Sharp") or the way he looks. | The first brief: no health bars or ratings. |
| 23 | You can send Walt and hear the fight on the radio. He works the breathing and the cuts but never calls a habit. Drilled answers still come out, just less often. | A manager shouldn't have to work every corner. Being there has to be worth it: see `BALANCE.md`. |
| 24 | **Amateur boxing only.** No purses or professional belts: members' dues pay the rent. Three Fridays running in the red and it closes. **(guess)** | The owner asked for amateurs only, and went negative at once under the first money rules. |
| 25 | Beat a man above you and you take his place. A title shot needs a top-three place and four wins. **(guess)** | Without the four wins, a 2–0 man could fight for the belt. |
| 26 | Bouts are three rounds of two minutes. A called answer scores and hurts a little less than in the long fight. **(guess)** | The owner found fights too long. At the old scoring, one shout decided short bouts. See `BALANCE.md`. |
| 27 | Limits are 135 lb and 160 lb, none at heavyweight. A man drifts up when he rests and comes down on the road. If he's over on the night, sweat it off (it costs his legs) or pull out, and there's no bout. **(guess)** | Making weight is half of a real camp. |
| 28 | Your own men have a bad habit too. You find it by watching them spar, and an evening on the pads makes it rarer. | The same eye, turned on your own side. |
| 29 | A career is its seed, its first man and a list of actions, played by `act()`. The screens only send actions. | It saves as plain data, replays exactly, and ports with a checksum. |
| 30 | Wide windows come first. The gym fills the window with its controls on top; the fight runs right across with the calls beneath; watching puts the picture left and the notebook right. Tall windows get one column. | The owner asked for desktop and landscape iPad. |
| 31 | The three hand-drawn opponents (Costa, Okafor, Sorel) sit at places 9, 5 and champion in your first man's weight. Everyone else is made from parts and a seed. | A ladder of 39 men, and the best three stay special. |
| 32 | You build your first boxer at length. Height, reach and build change only how they look; "why they box" is flavour. Temper has small effects. | More to make your own without new balance problems. |
| 33 | No new faces until your first boxer has won three bouts, then three arrive together. | The owner's "other boxers won't come" read two ways: as a wish or as a bug. This does both. |
| 34 | A fight can run at 2× or 4×, or skip to the bell or the result. | The owner found fights too long. |
| 35 | Walt's tips point at one thing at a time on first visit, and "?" opens all the help. | "Not clear what to do." |
| 36 | "Watch a demo" plays the real game through its own buttons and never writes over your save. | So it can't drift from the game. |
| 37 | Holding the pads is a short timing game. Walt can still do it for you. | "Not enough things to do." |
| 38 | Saves from the earlier version don't load. | The career rules changed too much to carry over. |
