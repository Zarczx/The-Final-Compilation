# The Final Compilation

A story RPG written in Java with a Swing window, made as a course project by a team.

## Where things are
- `src/GameGUI/`: the game. `Main.java` starts it; `engine/`, `logic/`, `model/`, `ui/` hold the rest.
- `src/assets/`, `src/audio/`, `src/audioGUI/`: pictures and sounds.
- `lib/gson-2.10.1.jar`: the one library.

## Branches
- `GUItest` is the default branch, where the team works.
- `main` is the live one. It also holds `web/` and `vercel.json`, which run the game in the browser with CheerpJ (Java 17) at https://the-final-compilation-game.vercel.app. It only changes when `GUItest` is merged into it, and every change to it deploys.
- Work on your own branch and open a pull request.

## Rules
- Do not add "Co-Authored-By" or "Generated with Claude Code" lines to commits or pull requests.
- Do not change code in `src/` only to suit the web version; on `main`, `web/` handles that.

## Before pushing
Check that it compiles, then play the part you changed:

`javac -d out -cp lib/gson-2.10.1.jar $(find src -name "*.java")`
