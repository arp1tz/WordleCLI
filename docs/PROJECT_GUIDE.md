# Project guide: WordleCLI from zero

This guide explains the whole project in order. No earlier knowledge is assumed. Read it with the code open.

- [1. The project in one minute](#1-the-project-in-one-minute)
- [2. The words you need](#2-the-words-you-need)
- [3. How the files fit together](#3-how-the-files-fit-together)
- [4. One guess, step by step](#4-one-guess-step-by-step)
- [5. The six ideas worth explaining](#5-the-six-ideas-worth-explaining)
- [6. The terminal version](#6-the-terminal-version)
- [7. The browser version](#7-the-browser-version)
- [8. Tests and deployment](#8-tests-and-deployment)
- [9. What changed from version 1](#9-what-changed-from-version-1)
- [10. Questions people may ask](#10-questions-people-may-ask)
- [11. Ideas for what comes next](#11-ideas-for-what-comes-next)

## 1. The project in one minute

> WordleCLI is a word game. You have six tries to find a hidden five-letter word, and after each guess the colours tell you how close you were. It began as a terminal game in Node.js. I then moved the rules into their own file, so the terminal and a website run exactly the same game. It has a daily word, hard mode, statistics, a solver that gives hints and reviews your guesses, automated tests, and it deploys itself whenever I push to GitHub.

To demonstrate it: open the website, play two guesses, then run `npm start` and show the same rules working in a terminal.

## 2. The words you need

| Word | Meaning here |
| --- | --- |
| **CLI** | Command-line interface: a program you use by typing in a terminal |
| **Node.js** | Runs JavaScript outside a browser |
| **npm** | Installs other people's code, listed in `package.json` |
| **Module** | A file that shares functions using `export` and `import` |
| **Pure function** | Its result depends only on its inputs, and it changes nothing else |
| **State** | The facts about the game right now: answer, guesses, won or lost |
| **CI** | Continuous integration: GitHub runs the tests on every push |

## 3. How the files fit together

```text
            data/solutions.txt   data/dictionary.txt
                        \           /
                       src/engine.js          the rules
                       src/solver.js          hints and analysis
                        /           \
              src/cli.js             web/app.js
              src/render.js          web/index.html
              src/storage.js         web/style.css
                   |                      |
               terminal                browser
```

The main decision is that **`engine.js` knows the rules and nothing else**. It never prints, reads a file or touches a web page. That is why two very different screens can use it, and why it is easy to test.

There are two word lists because they do different jobs:

- `solutions.txt` has 920 familiar words that can be the answer.
- `dictionary.txt` has over 12,000 words you are allowed to guess.

With one big list, the answer could be a word nobody knows. With one small list, ordinary guesses would be rejected.

## 4. One guess, step by step

Say the answer is `CRANE` and you type `REACT`.

1. **Input.** The terminal or browser collects five letters. Enter sends them to `submitGuess`.
2. **Checks.** Is the game still going? Five letters? A real word? Not guessed before? Allowed by hard mode? If not, you get an error message and lose no turn.
3. **Score.** `scoreGuess` returns one result per letter: R present, E present, A correct, C present, T absent.
4. **New state.** `submitGuess` returns a new game object with the extra row, and works out whether you have won or lost.
5. **Draw.** The screen is drawn again from that object.

This loop (**input, update the state, draw the state**) is how most games and web apps work.

## 5. The six ideas worth explaining

### Repeated letters

The obvious approach asks "is this letter in the answer?" for each letter. Guess `SHEEP` when the answer is `CRANE`, and both Es light up although there is only one E.

`scoreGuess` goes through the word twice:

1. Mark the exact matches, and count the answer's letters that are left over.
2. For each other letter, mark it "present" only if one is left over, then use it up.

So the first E of `SHEEP` is marked and the second is not. Exact matches go first because they have the strongest claim: with `GEESE`, the last E is correct and the earlier ones are absent.

### The daily word without a server

Everyone needs the same word on the same day, and there is no server to ask. The date itself decides:

1. Count the days since 1 January 2026. That gives the puzzle number.
2. Shuffle the answers with a **seeded** random generator. The same seed always gives the same order.
3. Take the word at that day's position.

No word repeats until all 920 have been used, about two and a half years, and then a new seed gives a new order. The trade-off is that someone who reads the code can work out the answer. For a casual game that is fine.

If you edit `solutions.txt`, the daily order changes for everyone.

### State that is never edited

`submitGuess` returns a new game object instead of changing the old one. Nothing can alter the game by surprise, and tests can compare before and after.

### Hard mode

`hardModeProblem` looks back at each earlier guess. Correct letters must stay in place, and found letters must be used again. It returns a sentence that says exactly what is missing.

### The solver

The solver powers the hint and the analysis after a game. It has three steps:

1. **Filter.** Keep only the answers that would have given exactly the colours seen so far.
2. **Measure a guess.** Sort the remaining words into groups by the colours that guess would produce. Many small groups are good, because the colours then tell you a lot. If the answer is in a group of `n` words, `n` words are left, and that happens for `n` of the words. So the average left is the sum of `n × n`, divided by the number of words.
3. **Choose.** Measure every word in the answer list and take the lowest average.

A small example: nine words are left. Guess A splits them into groups of 7, 1 and 1, so the average is (49 + 1 + 1) / 9 = 5.7. Guess B splits them 3, 3 and 3, so it is (9 + 9 + 9) / 9 = 3. Guess B is better.

If the guess could itself be the answer, the code subtracts one from the sum, because then nothing is left to find. That makes a possible answer win a close contest.

`ARISE` is the best opening for this word list. It cuts 920 words to about 23 on average. Playing its own hints, the solver finds every answer in at most five guesses, usually three. A test plays all 920 games to check that none is lost.

In hard mode it loses 2 of the 920: `TIGHT` and `WATCH`. Once you know `_IGHT`, hard mode lets you change only one letter, and `FIGHT`, `LIGHT`, `MIGHT`, `NIGHT`, `RIGHT` and `SIGHT` all fit. In normal mode you can escape by guessing a word that tests several of those letters at once.

The **analysis** repeats this for each guess you made. It compares averages, not luck: a poor guess can still leave few words by chance.

Two limits are worth knowing. It looks only one guess ahead, so it is a *greedy* algorithm and not proven perfect. It also knows the answer list, which a human player does not. That is why it is stronger than a person.

### Sharing a result

`shareText` turns scores into coloured squares. It uses only the scores, never the letters, so it cannot spoil the word. If you used hints, 💡 and the number are added.

## 6. The terminal version

- **`index.js`** starts the program.
- **`cli.js`** reads options such as `--daily`, shows the menu and runs the game. It uses *raw mode*, where the terminal passes on every key at once instead of waiting for Enter. That is how letters appear in the tiles as you type.
- **`render.js`** builds the text to show. Chalk adds colours and Figlet makes the large title.
- **`themes.js`** holds the colour themes. Each one is a few colours with a name, so adding a theme takes one line.
- **`storage.js`** keeps statistics and settings in `.wordlecli.json` in your home folder. If the file is missing or damaged, you start fresh instead of seeing a crash.
- **`words.js`** loads the lists. Paths are relative to the code, so the game works from any folder.

### How the animation works

A terminal cannot move things, so the game draws the whole screen many times, like a flip book.

1. `flipFrames` makes a list of ten pictures: for each tile, one with its edge (`───`) and one with its colour.
2. `cli.js` draws a picture, waits 80 milliseconds, and draws the next.
3. When you win, `winFrames` makes a star run along the row.

Three details make it feel right:

- **No flicker.** Clearing the screen before each picture would make it blink. Instead, the cursor goes back to the top and the new picture is written over the old one in a single step.
- **No waiting.** Key presses are queued. If you type during a flip, the rest is skipped.
- **No spoilers.** The keyboard changes colour only after the last tile has turned.

`flipFrames` and `winFrames` only make lists, so they can be tested without a screen. The animation is off when the output is not a real terminal, and `--no-animation` turns it off for good.

Allowed guesses are kept in a `Set`. Finding a word in an array means checking entries one by one, while a `Set` goes almost straight to it.

## 7. The browser version

It is plain HTML, CSS and JavaScript, with no framework and no bundler.

- The browser imports the same `engine.js`. `npm run build` just copies the files into `dist/`.
- `localStorage` keeps your statistics, settings and unfinished daily game in your own browser. Nothing is sent anywhere.
- You can use a real keyboard or the on-screen one. Screen readers hear each result in words, and animations switch off for people who prefer less motion.

The terminal and the browser keep separate statistics.

## 8. Tests and deployment

`npm test` runs four sets of tests with Node's built-in test runner:

- **Engine tests** check the rules, including repeated letters, hard mode and streaks.
- **Solver tests** check the filter and the averages, then play every answer.
- **Drawing tests** check the animation frames and the themes.
- **Terminal tests** start the real program, send it key presses and read what it prints.

`.github/workflows/ci.yml` runs on every push to `main`:

```text
push  ->  tests on Linux and Windows  ->  build  ->  publish to GitHub Pages
```

If a test fails, nothing is published, so the live site stays on the last working version.

## 9. What changed from version 1

| Version 1 | Version 2 |
| --- | --- |
| Repeated letters could be coloured wrongly | Two-pass scoring |
| A yellow guess could lose a letter from the history when that key was already green | The board is always drawn from the full score |
| Crashed when started from another folder | Paths relative to the code |
| 670 accepted words | More than 12,000 |
| Repeated answers in the list made some words more likely | 920 unique answers |
| One file mixed rules, input and drawing | A shared engine with small files around it |
| No tests, terminal only | 24 automated tests and a website |

The first version is still in the Git history, which is a good way to show how the project grew.

## 10. Questions people may ask

**Why not use React?** The page has one board and one keyboard. Plain JavaScript is enough and loads quickly. With many screens, a framework would start to pay for itself.

**What was the hardest bug?** Repeated letters. One pass through the word cannot get them right, because an exact match later in the word may need the letter first.

**How fast is the solver?** For the first move it scores 920 guesses against 920 words, about 850,000 scores. When I grew the list from 276 words, that took over three seconds. The work grows with the square of the list, so I wrote `colourCode`, which packs the five colours into one number instead of building arrays. It now takes about 0.2 seconds, and a test checks that it always agrees with `scoreGuess`.

**Can players cheat?** Yes, because the answer is worked out on their own device. A competitive version would keep the answer on a server and send back only the colours.

**How would it handle a million players?** The site is only static files, so the host does the work and there is no database. A global leaderboard would be the first feature to need a server.

**Why does the engine not print anything?** So any screen can use it and tests can call it directly. This is called separation of concerns.

**How do you know it works?** The tests cover the rules and the real terminal program, and must pass before anything is published. The website's own code was checked by hand in a browser and does not have automated tests yet.

## 11. Ideas for what comes next

### Small: an evening each

- **Countdown** to the next daily word.
- **Definition** of the answer after each game, from a free dictionary API.
- **Themes for the site,** to match the terminal.
- **Resume in the terminal.** If you quit a daily word halfway, the guesses are lost. The website already saves them.

### Medium: a weekend each

- **Watch the solver play.** Let it solve a word step by step and explain each choice.
- **Challenge link.** Pick a word and send a friend a link with it lightly encoded.
- **Other lengths,** from four to seven letters.
- **Install on a phone** and play offline, as a progressive web app.
- **Browser tests** with Playwright.

### Large: a project of its own

- **Live races** between two players, using WebSockets and a small server.
- **Accounts and leaderboards,** with answers checked on the server.
- **Other languages,** such as Hindi. Letters there can combine, so the engine would need to split words differently.

### How to revamp it

1. **Give it its own name.** Wordle is a trademark of The New York Times, which has had clones taken down before. An original name makes the project safer and more clearly yours.
2. **Lead with the solver.** It turns "a Wordle clone" into "a game that teaches you to play better". Put it first when you present the project.
3. **Publish it to npm** under the new name, so `npx your-name` is all anyone needs.
