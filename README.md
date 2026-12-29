# WordleCLI

[![Test and deploy](https://github.com/arp1tz/WordleCLI/actions/workflows/ci.yml/badge.svg)](https://github.com/arp1tz/WordleCLI/actions/workflows/ci.yml)

A five-letter word game for your terminal, with a browser version that runs on the same engine.

**[Play it in your browser](https://arp1tz.github.io/WordleCLI/)**, or in a terminal with [Node.js](https://nodejs.org) 20 or newer:

```bash
npx https://github.com/arp1tz/WordleCLI/archive/main.tar.gz
```

To keep it, install it once and then type `cli-wordle` in any folder. Run the same command again to update, because `npx` keeps using the first copy it downloaded.

```bash
npm install -g --prefer-online https://github.com/arp1tz/WordleCLI/archive/main.tar.gz
```

| Terminal | Browser |
| --- | --- |
| ![A recorded game in the terminal: choosing a theme, guessing, taking a hint and winning](docs/images/demo.gif) | ![The same game in the browser](docs/images/web.png) |

## Features

- **Daily word:** the same word for everyone each day, worked out without a server
- **900+ answers:** about two and a half years before a daily word repeats
- **Random words:** play as many as you like
- **Hard mode:** every hint you find must be used in later guesses
- **Hints:** press `?` (or the Hint button) for the guess that rules out the most words
- **Guess analysis:** after a game, see how many words each guess left and what would have been better
- **Statistics:** games, win rate, streaks and how many guesses you needed
- **Shareable results:** an emoji grid that does not give the word away
- **Animated tiles:** they flip one by one, and never slow down fast typing (terminal and browser)
- **Five terminal themes,** remembered between games
- **High contrast:** orange and blue tiles; the terminal also uses brackets when colour is off
- **12,000+ accepted guesses**, with repeated letters scored correctly

## Options

```text
-d, --daily      play today's word
-r, --random     start a random word straight away
-H, --hard       hints must be used in later guesses
-t, --theme      classic, contrast, dracula, gruvbox or ocean
-c, --contrast   the same as --theme contrast
    --no-animation   show results at once
-s, --stats      show your statistics
-h, --help       show all options
```

With no options you get a menu. In a cloned copy, pass options after `--`, for example `npm start -- --daily --hard`.

![The five themes](docs/images/themes.png)

Your theme and animation choices are remembered. You can also change them from the menu.

## Work on it

```bash
git clone https://github.com/arp1tz/WordleCLI.git
cd WordleCLI
npm install
npm start        # terminal game
npm run web      # browser game at http://localhost:4173
npm test
```

```text
index.js          starts the terminal game
src/engine.js     the rules, shared by both versions
src/solver.js     hints and guess analysis, also shared
src/cli.js        keyboard input and game flow
src/render.js     terminal drawing
src/themes.js     terminal colours
src/storage.js    saves statistics and settings to ~/.wordlecli.json
src/words.js      loads the word lists
data/             possible answers and accepted guesses
web/              the browser version
test/             automated tests
```

The [project guide](docs/PROJECT_GUIDE.md) explains how everything works, from the beginning, and lists ideas for what to build next.

## Credits

Made by [arp1tz](https://github.com/arp1tz) with Node.js, [Chalk](https://github.com/chalk/chalk) and [Figlet](https://github.com/patorjk/figlet.js). Most accepted guesses come from [an-array-of-english-words](https://github.com/words/an-array-of-english-words) (MIT).

This is a fan-made learning project. It is not affiliated with The New York Times, which owns Wordle.

[ISC licence](LICENSE)
