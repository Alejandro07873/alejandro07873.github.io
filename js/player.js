const audio = $("audio");
let currentFile = "",
  analyser,
  audioContext,
  bins,
  frame;
const time = (s) =>
  Number.isFinite(s)
    ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")
    : "0:00";
function meter() {
  cancelAnimationFrame(frame);
  const canvas = $("meter");
  if (
    !canvas ||
    !analyser ||
    audio.paused ||
    !activeMotion() ||
    document.hidden
  )
    return;
  const ctx = canvas.getContext("2d");
  analyser.getByteFrequencyData(bins);
  ctx.clearRect(0, 0, 52, 24);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
    "--accent",
  );
  for (let i = 0; i < 9; i++) {
    const h = Math.max(2, bins[i * 2] * 0.085);
    ctx.fillRect(i * 6, 24 - h, 3, h);
  }
  frame = requestAnimationFrame(meter);
}
async function playSong(index = opt.song) {
  const song = hub.songs[index];
  opt.song = index;
  save();
  if (currentFile !== song[2]) {
    currentFile = song[2];
    audio.src = "assets/music/" + encodeURIComponent(currentFile);
  }
  try {
    if (window.AudioContext && !audioContext) {
      audioContext = new AudioContext();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      bins = new Uint8Array(analyser.frequencyBinCount);
      audioContext
        .createMediaElementSource(audio)
        .connect(analyser)
        .connect(audioContext.destination);
    }
    if (audioContext?.state === "suspended") await audioContext.resume();
    await audio.play();
    player();
  } catch (e) {
    if (e.name !== "AbortError")
      notify(
        t("No se pudo reproducir la canción.", "Could not play this track."),
      );
  }
}
function changeSong(step) {
  const count = hub.songs.length;
  playSong(
    (opt.song +
      (opt.shuffle && step > 0
        ? 1 + Math.floor(Math.random() * (count - 1))
        : step) +
      count) %
      count,
  );
}
function updateProgress() {
  if (!$("seek")) return;
  const fraction = audio.duration ? audio.currentTime / audio.duration : 0;
  $("seek").value = fraction * 100;
  $("seek").style.setProperty("--v", fraction * 100 + "%");
  $("elapsed").textContent = time(audio.currentTime);
  $("duration").textContent = time(audio.duration);
}
function playlist() {
  openPanel(
    t("Lista de canciones", "Playlist"),
    '<div class="stack">' +
      hub.songs
        .map(
          ([name, artist, , art], i) =>
            `<button class="card track" data-song="${i}"><img alt="" src="assets/covers/${i}.webp"><div><strong>${name}</strong><small>${artist}</small></div>${icon(i === opt.song ? "music" : "play")}</button>`,
        )
        .join("") +
      "</div>",
  );
  for (const el of $("panel").querySelectorAll("[data-song]"))
    el.onclick = () => {
      dialog.close();
      playSong(Number(el.dataset.song));
    };
}
function player() {
  const [name, artist, , art] = hub.songs[opt.song],
    action = audio.paused ? t("Reproducir", "Play") : t("Pausar", "Pause"),
    key = audio.paused ? "play" : "pause",
    volume = t("Volumen", "Volume");
  audio.volume = opt.volume;
  audio.loop = opt.repeat;
  $("player").classList.toggle("mini", opt.mini);
  $("player").innerHTML =
    `<div class="track"><img alt="" src="assets/covers/${opt.song}.webp"><div><strong>${name}</strong><small>${artist}</small></div><canvas aria-hidden="true" id="meter" width="52" height="24"></canvas>${btn("miniPlay", key, action, "")}${btn("collapse", opt.mini ? "chevron-up" : "chevron-down", t("Expandir o minimizar", "Expand or minimize"), "")}</div><div class="progress"><span id="elapsed"></span><input id="seek" type="range" min="0" max="100" step=".1" aria-label="${t("Posición", "Position")}"><span id="duration"></span></div><div class="controls">${btn("shuffle", "shuffle", t("Aleatorio", "Shuffle"), "")}${btn("prev", "skip-back", t("Anterior", "Previous"), "skip")}${btn("play", key, action, "")}${btn("next", "skip-forward", t("Siguiente", "Next"), "skip")}${btn("repeat", "repeat", t("Repetir", "Repeat"), "")}</div><div class="sub">${btn("mute", audio.muted ? "volume-x" : "volume-2", t("Silenciar o activar", "Mute or unmute"), "")}<input aria-label="${volume}" type="range" id="volume" max="100" value="${opt.volume * 100}">${btn("list", "list-music", t("Lista de canciones", "Playlist"), "")}</div>`;
  $("play").onclick = $("miniPlay").onclick = () =>
    audio.paused ? playSong() : audio.pause();
  $("next").onclick = () => changeSong(1);
  $("prev").onclick = () => changeSong(-1);
  $("list").onclick = playlist;
  for (const k of ["repeat", "shuffle"]) {
    $(k).setAttribute("aria-pressed", opt[k]);
    $(k).onclick = () => {
      opt[k] = !opt[k];
      save();
      player();
      $(k).focus();
    };
  }
  $("collapse").onclick = () => {
    opt.mini = !opt.mini;
    save();
    player();
    $("collapse").focus();
  };
  $("mute").onclick = () => {
    audio.muted = !audio.muted;
    player();
  };
  $("volume").style.setProperty("--v", opt.volume * 100 + "%");
  $("volume").oninput = (e) => {
    audio.volume = opt.volume = e.target.value / 100;
    audio.muted = false;
    $("mute").innerHTML = icon("volume-2");
    e.target.style.setProperty("--v", e.target.value + "%");
    save();
  };
  $("seek").oninput = (e) => {
    if (Number.isFinite(audio.duration))
      audio.currentTime = (audio.duration * e.target.value) / 100;
  };
  updateProgress();
  meter();
}
audio.addEventListener("pause", player);
audio.addEventListener("ended", () => changeSong(1));
audio.addEventListener("timeupdate", updateProgress);
audio.addEventListener("loadedmetadata", updateProgress);
document.addEventListener("visibilitychange", meter);
