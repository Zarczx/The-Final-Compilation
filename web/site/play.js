// Starts the Java game with CheerpJ and plays its sounds (see web/java/web/utils/SoundUtil.java).
(() => {
  const $ = (id) => document.getElementById(id);
  const WIDTH = 1280, HEIGHT = 760, SHOWN = 740; // the game leaves the bottom 20 empty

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

  const ready = new Map(); // short sounds already fetched
  async function fetchSounds() {
    if (ready.size) return;
    const names = await (await fetch("sounds.json")).json();
    for (const file of names) {
      const r = await fetch(`audio/${file}`);
      if (r.ok) ready.set(file, URL.createObjectURL(await r.blob()));
    }
  }

  function sound(name, volume, loop) {
    const file = String(name).toLowerCase().replace(/\.wav$/, ".mp3");
    const a = new Audio(ready.get(file) || `audio/${file}`);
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
    async Java_utils_SoundUtil_nativeLoading() {
      $("status").textContent = "Loading";
      $("bar").removeAttribute("value");
      $("loading").hidden = false;
      // Java waits here until the loading screen has been drawn, because drawing stops while it works.
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    },
    async Java_utils_SoundUtil_nativeReady() {
      $("loading").hidden = true;
      fetchSounds().catch(() => {});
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
  let scale = 1;
  function fit() {
    scale = Math.min(1, (innerWidth - 32) / WIDTH, (innerHeight - 170) / SHOWN);
    $("display").style.transform = `scale(${scale})`;
    $("screen").style.width = `${WIDTH * scale}px`;
    $("screen").style.height = `${SHOWN * scale}px`;
  }
  addEventListener("resize", fit);

  // CheerpJ reads the pointer in screen pixels, so on a shrunk screen it must be given game pixels.
  for (const type of ["pointerdown", "pointermove", "pointerup", "pointerenter", "pointerleave", "mousedown", "mousemove", "mouseup", "click", "dblclick", "contextmenu", "wheel"]) {
    addEventListener(type, (event) => {
      if (scale === 1 || !$("display").contains(event.target)) return;
      const { clientX, clientY } = event;
      const at = (value, side) => {
        const origin = $("display").getBoundingClientRect()[side];
        return origin + (value - origin) / scale;
      };
      Object.defineProperties(event, {
        clientX: { get: () => at(clientX, "left") },
        clientY: { get: () => at(clientY, "top") },
      });
    }, true);
  }

  /* ---------- start ---------- */
  function fail(message) {
    $("loading").hidden = false;
    $("bar").hidden = true;
    $("status").textContent = message;
  }
  // The whole game is fetched before it starts, so that nothing has to be downloaded in the middle of play.
  async function download() {
    const response = await fetch("game.jar");
    if (!response.ok) throw new Error(`game.jar: ${response.status}`);
    const { "game.jar": size } = await (await fetch("sizes.json")).json();
    const jar = new Uint8Array(size);
    const reader = response.body.getReader();
    let at = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      jar.set(value, at);
      at += value.length;
      $("bar").value = at / size;
      $("status").textContent = `Loading the game: ${Math.round(at / 1e6)} of ${Math.round(size / 1e6)} MB`;
    }
    return jar.subarray(0, at);
  }
  $("play").onclick = async () => {
    $("home").hidden = true;
    $("stage").hidden = false;
    fit();
    if (typeof cheerpjInit !== "function") {
      return fail("Java could not be loaded. Check your connection and reload, or download the .jar.");
    }
    try {
      const jar = download();
      jar.catch(() => {}); // reported below, once Java is up
      // /files/ is kept in the browser, so save slots and the leaderboard stay after a reload.
      await cheerpjInit({ version: 17, natives, javaProperties: ["user.dir=/files"], status: "splash" });
      cheerpjCreateDisplay(WIDTH, HEIGHT, $("display"));
      cheerpOSAddStringFile("/str/game.jar", await jar);
      $("status").textContent = "Starting Java, this takes a moment";
      $("bar").removeAttribute("value");
      await cheerpjRunJar("/str/game.jar");
      // The game's Exit button ends Java: go back to the front page.
      location.reload();
    } catch (error) {
      console.error(error);
      fail("The game stopped. Reload the page to start again, or download the .jar.");
    }
  };
})();
