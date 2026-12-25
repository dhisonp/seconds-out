# Decisions

Simple choices made where the brief was open. Newest at the bottom.

| # | Decision | Why |
|---|---|---|
| 1 | The opponent is always on the **left** of the screen, your fighter on the right with his back partly to us. | Both are orthodox, so only the man facing right shows the camera his chest and right hand. On the other side, half the habits would be hidden by his own body. |
| 2 | The camera follows the line between the fighters, slowly, and never leaves the side-on view by more than about 30°. | Keeps silhouettes readable, but the lag lets you see him circle. |
| 3 | 60 engine ticks a second. State is integers only: millimetres, ticks, percent. | Easy to port and check. |
| 4 | Poses live outside the engine but advance once per engine tick. | Tape, replays and live fights animate the same way. |
| 5 | Punches are slower than life: a jab lands in about 0.17 s and is home in 0.45 s. **(guess)** | A real one is too quick to read on a phone. |
| 6 | No referee figure. The count appears as text. | He'd stand in front of the thing you're trying to see. |
| 7 | "Slip, then 3": your man slips to his own left, inside the jab. **(guess)** | It loads the lead hook, and the opponent's right hand is down. The owner may prefer the outside slip. |
