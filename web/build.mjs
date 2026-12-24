// Builds the website into web/dist: the game as a .jar for the browser (CheerpJ), its sounds as mp3,
// and a second .jar with everything inside it for people who want to download and run the game.
import { execFileSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";

const web = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(web);
const src = path.join(root, "src");
const work = path.join(web, "work");
const dist = path.join(web, "dist");
const gson = path.join(root, "lib", "gson-2.10.1.jar");
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: "inherit" });

async function files(dir) {
  const all = await readdir(dir, { recursive: true, withFileTypes: true });
  return all.filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
}

async function pool(items, task, size = 4) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await task(queue.shift());
  }));
}

await rm(work, { recursive: true, force: true });
await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, "audio"), { recursive: true });

// Pictures, made smaller. Names and sizes stay, so the game code does not change.
// A picture with no see-through parts becomes a JPEG inside its .png name; Java reads it by its content.
const assets = path.join(work, "res", "assets");
await cp(path.join(src, "assets"), assets, { recursive: true, filter: (f) => !f.endsWith(".java") });
await pool((await files(assets)).filter((f) => /\.(png|jpe?g)$/i.test(f)), async (file) => {
  const input = await readFile(file);
  const { isOpaque } = await sharp(input).stats();
  const out = isOpaque
    ? await sharp(input).removeAlpha().jpeg({ quality: 86, mozjpeg: true }).toBuffer()
    : await sharp(input).png({ palette: true, quality: 90, effort: 7 }).toBuffer();
  if (out.length < input.length) await writeFile(file, out);
});

// Windows ignores upper and lower case in file names, a .jar does not. These two are asked for in another case.
for (const [have, asked] of [
  ["SimonAssets/SImonHurt.png", "SimonAssets/SimonHurt.png"],
  ["Backgrounds/World1DreadbarkTreants.png", "Backgrounds/World1DreadBarkTreants.png"],
]) {
  await cp(path.join(assets, have), path.join(assets, asked)).catch(() => {});
}

// Sounds: mp3 for the page, small mono .wav for the download (Java cannot read mp3).
const sounds = (await files(path.join(src, "audioGUI"))).filter((f) => /\.wav$/i.test(f));
const desktopAudio = path.join(work, "desktop-res", "audioGUI");
await mkdir(desktopAudio, { recursive: true });
await pool(sounds, async (file) => {
  const name = path.basename(file).toLowerCase();
  run(ffmpeg, ["-v", "error", "-y", "-i", file, "-map_metadata", "-1", "-b:a", "96k",
    path.join(dist, "audio", name.replace(/\.wav$/, ".mp3"))]);
  run(ffmpeg, ["-v", "error", "-y", "-i", file, "-map_metadata", "-1", "-ac", "1", "-ar", "22050", "-c:a", "pcm_s16le",
    path.join(desktopAudio, name)]);
});

// Code. The website and the download differ only in SoundUtil. GameTester is a tool for the team.
const sources = (await files(src)).filter((f) => f.endsWith(".java")
  && !f.endsWith("GameTester.java") && !f.endsWith(path.join("utils", "SoundUtil.java")));
async function jar(kind, out, extra) {
  const classes = path.join(work, kind);
  await mkdir(classes, { recursive: true });
  run("javac", ["--release", "17", "-encoding", "UTF-8", "-cp", gson, "-d", classes,
    ...sources, path.join(web, "java", kind, "utils", "SoundUtil.java")]);
  run("jar", ["xf", gson], classes);
  await rm(path.join(classes, "META-INF"), { recursive: true, force: true });
  run("jar", ["--create", "--file", out, "--main-class", "GameGUI.Main", "-C", classes, ".",
    "-C", path.join(work, "res"), ".", ...extra]);
}
await jar("web", path.join(dist, "game.jar"), []);
await jar("desktop", path.join(dist, "TheFinalCompilation.jar"), ["-C", path.join(work, "desktop-res"), "."]);

await cp(path.join(web, "site"), dist, { recursive: true });
await sharp(path.join(src, "assets", "titleScreen", "NewTitleScreen_1.png"))
  .resize(1600).jpeg({ quality: 82 }).toFile(path.join(dist, "title.jpg"));
await sharp(path.join(src, "assets", "GUIButtons", "TheFinalCompilationLogo.png"))
  .resize(720).png({ palette: true }).toFile(path.join(dist, "logo.png"));

const sizes = {};
for (const f of ["game.jar", "TheFinalCompilation.jar"]) sizes[f] = (await stat(path.join(dist, f))).size;
await writeFile(path.join(dist, "sizes.json"), JSON.stringify(sizes));
console.log(sizes);
await rm(work, { recursive: true, force: true });
