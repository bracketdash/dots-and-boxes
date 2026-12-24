# Dots and Boxes Helper

1. Go here: https://bracketdash.github.io/dots-and-boxes/
2. Play the game as normal: tap the gap between two dots to draw a line. Draw the fourth side of a box to take it, and you go again. Red goes first, and the count of boxes shows under whose turn it is. Most boxes wins. The lines drawn on the last turn are edged in yellow.
3. See the best next move as a highlighted line, with how the game will go: a forced win when MinnieMax can see one, or which line holds out longest. The hint also says when the best line finishes a box and earns another turn.
4. To match a game already in progress, tap Edit board, tap lines to draw or erase them, and tap a finished box to change whose it is, then tap Done. Switch whose turn it is at any time and undo moves (on a phone, with the arrow beside whose turn it is).
5. Or play against MinnieMax: the control bar has a row for each player: P1 for Red (who moves first) and P2 for Blue. Choose Low, Mid or High in one row and MinnieMax plays that side by itself, thinking that hard; Manual, the default, is you. *Highlight best move*, under the rows, shows you the best move on your turns; untick it to play on your own. Choose an effort in both rows to watch MinnieMax play itself.

## How it works

The board is 3 × 3 boxes (4 × 4 dots, 24 lines), small enough for MinnieMax to see far ahead on a phone. With 9 boxes, every game has a winner.

The suggestions come from [MinnieMax](https://github.com/bracketdash/minnie-max), which assumes both players play their best, so the suggested move is the one that holds up against the strongest reply. A line that finishes a box earns another turn, so it can see a whole run of boxes being taken. Short of the end of the game it judges a board by the boxes each player has. It tries lines that take a box first, then lines that give nothing away, which finds the good moves sooner. It gets about 1 second to think over a suggestion; when it plays a side, Low, Mid or High gives it about half a second, 1 second or 4.6 seconds, and it looks as many moves ahead as it can in that time.

## Built with

[MinnieMax](https://bracketdash.github.io/minnie-max/) does the thinking and draws the control bar, and [Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the box markers, the help window and the light / dark / system switch. Playset's utils plugin moves between lines and boxes with the arrow keys. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code), `dotsboxes.js` (the rules and scoring) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/dotsboxes.test.js` checks that the last turn's lines are found in random games. It also checks the lines and boxes, extra turns (one line finishing two boxes too), the end of the game, boards set by hand and old saves, plays random games and checks every box goes to whoever finished it, and checks MinnieMax's verdict and best move against a plain search to the end on random endgames. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
