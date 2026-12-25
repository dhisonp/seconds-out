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
| 10 | Fighters are drawn by code as sprites from the pose, not from hand-drawn frames. The picture changes every third tick (20 drawings a second), and always on the tick a glove lands. | Every habit, look and weight gets drawn without thousands of frames, and it still moves like sprite animation. `npm run sprites` writes them out as sheets. |
| 11 | The lettering is three small fonts of our own, drawn as pixels in `data/fonts.json`. | Outline fonts blur on a pixel grid, and nothing is borrowed. |
| 12 | A dropped hand hangs **outside** the hip, a little further than life. **(guess)** | In front of the trunks it only changed colour. Now it changes his outline too. |
| 13 | At heavyweight, one punch ends fights less often than first planned, and an opponent goes after your man's flaw less often. | Before this, a flawed heavyweight won only 42% against Okafor even with good calls. The eye has to matter whoever you bring. See `BALANCE.md`. |
| 14 | After the fight, "Watch" starts with the moments you missed, latest first. | The loss should make you think "I should have seen that". |
| 15 | Replays after the fight re-run the recorded presses. | The engine gives the same fight from the same presses, and the playthrough checks it. |
| 16 | **The look follows Game Boy Advance hardware, with our own art.** Every colour sits on one of 32 steps of red, green and blue. Light, smoke and shadow are flat see-through colour instead of dots. Outlines take a dark version of the colour beside them. Menus are tiled backdrops, framed windows and plates. Screens change by going from big blocks to sharp. | The owner asked for it to feel more like GBA. Nothing is copied from any game. |
| 17 | Calls are printed in the upright fight-bill lettering on plates, no longer on strips of tape. The notebook keeps the marker pen. | On a plate the marker's leaning "I" read as a slash. |
| 18 | Menu colours live in `data/theme.json`, and the rules for sharing out the screen in `src/view/layout.ts`, which is numbers in and numbers out. | iPad and Mac come later in Swift. The same data and rules can be read there. |
| 19 | On a display with two dots per point, a picture pixel can be 2.5 or 3.5 points wide. | It's still a whole number of dots, so it stays sharp, and iPads get a bigger picture. |
