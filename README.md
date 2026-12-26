# Ghost

The word game where you never want to finish a word, against MinnieMax or a friend.

1. Go here: https://bracketdash.github.io/ghost/
2. Take turns adding one letter to the end of the same string: tap it, or type it. The letters so far must always be the start of a real word.
3. Whoever finishes a word of 4 letters or more loses the round and takes a letter of GHOST. Take all five and you've lost the game. Whoever didn't start the last round starts the next.
4. The best letter is marked, with a line saying who can force a win and what the letters could still spell. Turn off **Highlight best move** to play without help.
5. Pick who plays each side: you, or MinnieMax at Low, Mid or High. With MinnieMax on both sides, it plays round after round for you to watch.
6. Playing somewhere else? **Edit letters** puts in the letters so far and whose turn it is, and shows the best one to add.

Turn on *Words of 3 letters count too* for a harder game. Undo takes back a letter, and the game is saved in your browser.

## Words

Words come from the ENABLE word-game list (about 173,000 words, no names), which comes with AnnaGram. Swearing and slurs are left out, so they never end a round. A letter that no word goes on with is refused, so there's no bluffing and nothing to challenge.

## How it works

The words are kept in alphabetical order, so all the ones that start with the same letters are together, and finding which letters can come next takes a few quick looks.

A round of Ghost is small once only real words count: a few thousand positions are worth looking at. So [MinnieMax](https://bracketdash.github.io/minnie-max/) can follow every line to its end in under a tenth of a second, and what it says about forcing a win is certain. (Counting words of 4 letters or more, whoever starts can always win, by opening with H or N. Counting 3, whoever starts always loses to perfect play.)

That would make every level play perfectly, so here its effort sets how many words it has in mind instead: about 8,000 everyday ones at Low, about 32,000 common ones at Mid, and all of them at High. It never finishes a word by mistake if it can help it, but at Low and Mid you can beat it with a word it didn't think of.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the letter tiles, the help window and the light / dark / system switch. [MinnieMax](https://bracketdash.github.io/minnie-max/) finds the best letter, plays either side and keeps the game's history, and [AnnaGram](https://bracketdash.github.io/anna-gram/) brings the word lists. All of it loads from jsDelivr, and the switch for how fast letters arrive comes from [Hatchlings](https://github.com/bracketdash/hatchlings), so the folder is just the page, `app.js` (the page's code), `ghost.js` (the rules and the words) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/ghost.test.js` checks the letters that can come next against a plain look through the list, the rules, saved games, and what MinnieMax says about every letter from dozens of starts against a full search. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
