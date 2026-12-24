// Starts the Java game with CheerpJ and plays its sounds (see web/java/web/utils/SoundUtil.java).
(() => {
  const $ = (id) => document.getElementById(id);
  const WIDTH = 1280, HEIGHT = 760;

  // The way back to the portfolio keeps the theme the visitor came with.
  const theme = new URLSearchParams(location.search).get("theme") === "light" ? "light" : "dark";
  $("back").href = `https://arcenal.cloud/?from=game&theme=${theme}`;

  fetch("sizes.json").then((r) => r.json())
    .then((s) => { $("size").textContent = `(${Math.round(s["TheFinalCompilation.jar"] / 1e6)} MB)`; })
    .catch(() => {});

  /* ---------- sound ---------- */
  let muted = false;
  const loops = { 1: null, 2: null };
  const sfx = new Set();
  let fading = 0;

  function sound(name, volume, loop) {
    const file = String(name).toLowerCase().replace(/\.wav$/, ".mp3");
    const a = new Audio(`audio/${file}`);
    a.volume = Math.min(1, Math.max(0, volume));
    a.loop = loop;
    a.muted = muted;
    a.play().catch(() => {});
    return a;
  }
  function stop(channel) {
    if (channel === 1) clearInterval(fading);
    loops[channel]?.pause();
    loops[channel] = null;
  }
  const natives = {
    async Java_utils_SoundUtil_nativePlay(lib, name, volume) {
      const a = sound(name, volume, false);
      sfx.add(a);
      a.onended = a.onerror = () => sfx.delete(a);
    },
    async Java_utils_SoundUtil_nativeLoop(lib, channel, name, volume) {
      stop(channel);
      loops[channel] = sound(name, volume, true);
    },
    async Java_utils_SoundUtil_nativeStop(lib, channel) { stop(channel); },
    async Java_utils_SoundUtil_nativeStopSfx() {
      sfx.forEach((a) => a.pause());
      sfx.clear();
    },
    async Java_utils_SoundUtil_nativeFade(lib, ms) {
      const a = loops[1];
      if (!a) return;
      clearInterval(fading);
      const step = a.volume / 50;
      fading = setInterval(() => {
        if (a.volume <= step) stop(1);
        else a.volume -= step;
      }, ms / 50);
    },
  };

  $("mute").onclick = () => {
    muted = !muted;
    [...sfx, loops[1], loops[2]].forEach((a) => { if (a) a.muted = muted; });
    $("mute").textContent = muted ? "Sound off" : "Sound on";
    $("mute").setAttribute("aria-pressed", muted);
  };

  /* ---------- screen ---------- */
  function fit() {
    const full = document.fullscreenElement === $("screen");
    const scale = full
      ? Math.min(innerWidth / WIDTH, innerHeight / HEIGHT)
      : Math.min(1, (innerWidth - 32) / WIDTH, (innerHeight - 170) / HEIGHT);
    $("display").style.transform = `scale(${scale})`;
    $("screen").style.width = `${WIDTH * scale}px`;
    $("screen").style.height = `${HEIGHT * scale}px`;
  }
  addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", fit);
  $("full").onclick = () => $("screen").requestFullscreen?.();

  /* ---------- start ---------- */
  function fail(message) {
    $("status").hidden = false;
    $("status").textContent = message;
  }
  $("play").onclick = async () => {
    $("home").hidden = true;
    $("stage").hidden = false;
    fit();
    if (typeof cheerpjInit !== "function") {
      return fail("Java could not be loaded. Check your connection and reload, or download the .jar.");
    }
    try {
      // /files/ is kept in the browser, so save slots and the leaderboard stay after a reload.
      await cheerpjInit({ version: 17, natives, javaProperties: ["user.dir=/files"], status: "splash" });
      cheerpjCreateDisplay(WIDTH, HEIGHT, $("display"));
      $("status").hidden = true;
      await cheerpjRunJar("/app/game.jar");
      // The game's Exit button ends Java: go back to the front page.
      location.reload();
    } catch (error) {
      console.error(error);
      fail("The game stopped. Reload the page to start again, or download the .jar.");
    }
  };
})();
