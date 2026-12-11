const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const defaults = {
  lang: ["es", "pt"].includes(navigator.language.slice(0, 2))
    ? navigator.language.slice(0, 2)
    : "en",
  theme: "Classic",
  paletteRevision: 1,
  scene: 3,
  volume: 0.55,
  song: 0,
  motion: !reduced.matches,
  video: true,
  save: !!navigator.connection?.saveData,
  blur: 0,
  light: 95,
  effect: "stars",
  tilt: true,
  random: false,
  rotate: false,
  favorites: [],
  saved: [],
  repeat: false,
  shuffle: false,
  mini: false,
  sound: false,
  cursor: false,
  glitch: false,
  typing: true,
};
let opt = { ...defaults },
  tab = 0,
  rotation,
  toastTimer,
  sceneToken = 0,
  filterFav = false;
try {
  const previous = JSON.parse(localStorage.getItem("awee-v2"));
  Object.assign(opt, previous);
  if (previous && !previous.paletteRevision && previous.theme === "Dynamic") opt.theme = "Classic";
  opt.paletteRevision = 1;
} catch {}
const save = () => {
  try {
    localStorage.setItem("awee-v2", JSON.stringify(opt));
  } catch {}
};
if (new URLSearchParams(location.search).get("tema") === "original") {
  opt.theme = "Classic";
  save();
  const url = new URL(location.href);
  url.searchParams.delete("tema");
  history.replaceState(null, "", url);
}
const t = (es, en) =>
  opt.lang === "pt" ? ptBR[en] || en : opt.lang === "es" ? es : en;
const icon = (k) => icons[k] || "";
const btn = (id, key, label, cls = "square", txt = "") =>
  `<button type="button" class="${cls}" id="${id}" aria-label="${label}" title="${label}">${icon(key)}${txt}</button>`;
const ext = (url, body, cls = "", label = "") =>
  `<a class="${cls}" href="${url}" target="_blank" rel="noopener noreferrer" ${label ? 'aria-label="' + label + '"' : ""}>${body}</a>`;
function notify(msg) {
  const n = $("toast");
  (dialog.open ? $("panel") : document.body).append(n);
  n.textContent = msg;
  n.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => n.classList.remove("show"), 2500);
}
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    notify(t("Copiado", "Copied"));
  } catch {
    prompt(t("Copia este texto", "Copy this text"), value);
  }
}
function openPanel(title, body) {
  document.body.append($("toast"));
  $("toast").classList.remove("show");
  dialog.querySelector("h2").textContent = title;
  $("panel").innerHTML = body;
  if (!dialog.open) dialog.showModal();
}
$("close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (
    e.target === dialog &&
    !dialog.getBoundingClientRect().containsPoint?.(e)
  ) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
};
const themes = {
  Classic: "#38bdf8",
  Dynamic: "",
  Arctic: "#84d9ff",
  Cyber: "#bf96ff",
  Crimson: "#ff8695",
  Sakura: "#ffb3db",
  Matrix: "#89f6ae",
  Sunset: "#ffb180",
  Mono: "#eeeeff",
  RGB: "",
};
const colors = [
  "#ffba70",
  "#ff9db8",
  "#b5b6ff",
  "#c3b3ff",
  "#dfa6fc",
  "#9af1fe",
  "#f0afb6",
  "#ffbe90",
  "#f4dd96",
  "#e7a0ff",
  "#b2eed1",
  "#ff94ed",
];
const activeMotion = () => opt.motion && !reduced.matches;
function palette() {
  document.documentElement.dataset.theme = opt.theme;
  document.documentElement.style.setProperty(
    "--accent",
    themes[opt.theme] || colors[opt.scene],
  );
  document.body.classList.toggle("quiet", !activeMotion());
  document.body.classList.toggle("rgb", opt.theme === "RGB" && activeMotion());
  $("scene").style.filter = `brightness(${opt.light}%) blur(${opt.blur}px)`;
}
function particles() {
  const f = $("fx");
  f.replaceChildren();
  f.dataset.mode = opt.effect;
  if (!activeMotion() || opt.effect === "off" || opt.save) return;
  for (let i = 0; i < 32; i++) {
    const el = document.createElement("i"),
      size = 1 + Math.random() * 3;
    el.style.cssText = `left:${Math.random() * 110}%;width:${size}px;height:${size}px;opacity:${0.15 + Math.random() * 0.6};animation-duration:${opt.effect === "rain" ? 1 + Math.random() : 10 + Math.random() * 20}s;animation-delay:-${Math.random() * 24}s`;
    f.append(el);
  }
}
function nextScene() {
  return (
    (opt.scene + 1 + Math.floor(Math.random() * (hub.scenes.length - 1))) %
    hub.scenes.length
  );
}
let explicitVideo = false;
function syncVideoButton() {
  const v = $("film"),
    button = $("pauseBg");
  if (!button) return;
  const playing = !v.paused && !v.ended && !v.error;
  const label = playing
    ? t("Pausar fondo", "Pause background")
    : t("Reproducir fondo", "Play background");
  button.innerHTML = icon(playing ? "pause" : "play");
  button.title = label;
  button.ariaLabel = label;
}
function sceneBar() {
  $("sceneBar").innerHTML =
    btn(
      "gallery",
      "images",
      t("Fondos", "Wallpapers"),
      "pill",
      hub.scenes[opt.scene],
    ) +
    btn(
      "pauseBg",
      opt.video && activeMotion() && !opt.save ? "pause" : "play",
      t("Animar o pausar fondo", "Play or pause background"),
    );
  $("gallery").onclick = gallery;
  $("pauseBg").onclick = () => {
    const v = $("film");
    if (!v.paused && !v.error) {
      explicitVideo = false;
      opt.video = false;
      save();
      v.pause();
      clearInterval(rotation);
      syncVideoButton();
      return;
    }
    explicitVideo = true;
    opt.video = true;
    scene();
  };
  syncVideoButton();
}
function scene() {
  const v = $("film"),
    n = opt.scene,
    token = ++sceneToken;
  save();
  profileDecor();
  palette();
  particles();
  sceneBar();
  clearInterval(rotation);
  v.pause();
  v.style.opacity = 0;
  v.removeAttribute("src");
  v.load();
  $("still").style.backgroundImage = `url("assets/posters/${n}.webp")`;
  if (!opt.video || (!explicitVideo && (!activeMotion() || opt.save))) return;
  if (opt.rotate)
    rotation = setInterval(() => {
      if (!document.hidden && !dialog.open) {
        opt.scene = nextScene();
        scene();
      }
    }, 90000);
  v.muted = true;
  v.src = `assets/${matchMedia("(max-width: 900px)").matches || opt.save ? "mobile" : "video"}/${n}.mp4`;
  v.onplaying = () => {
    if (token === sceneToken) {
      v.style.opacity = 1;
      syncVideoButton();
    }
  };
  v.onerror = () => {
    v.style.opacity = 0;
    syncVideoButton();
    notify(
      t(
        "No se pudo cargar el fondo. Pulsa para reintentar.",
        "Background unavailable. Press play to retry.",
      ),
    );
  };
  v.onpause = syncVideoButton;
  if (!document.hidden)
    v.play().catch(() => {
      if (token === sceneToken) syncVideoButton();
    });
}
document.addEventListener("visibilitychange", () => {
  const v = $("film");
  if (document.hidden) v.pause();
  else if (opt.video && v.hasAttribute("src")) v.play().catch(() => {});
  for (const el of $("fx").children)
    el.style.animationPlayState = document.hidden ? "paused" : "running";
});
reduced.addEventListener("change", () => {
  explicitVideo = false;
  scene();
});
function check(key, label) {
  return `<label class="option">${label}<input data-opt="${key}" type="checkbox" ${opt[key] ? "checked" : ""}></label>`;
}
function select(key, label, map) {
  return `<label class="option">${label}<select data-opt="${key}">${Object.entries(
    map,
  )
    .map(
      ([k, v]) =>
        `<option value="${k}" ${opt[key] === k ? "selected" : ""}>${v}</option>`,
    )
    .join("")}</select></label>`;
}
function range(key, label, min, max) {
  return `<label class="option">${label}<input data-opt="${key}" type="range" min="${min}" max="${max}" value="${opt[key]}"></label>`;
}
function preferences() {
  for (const el of $("panel").querySelectorAll("[data-opt]"))
    el.oninput = () => {
      const k = el.dataset.opt;
      opt[k] =
        el.type === "checkbox"
          ? el.checked
          : el.type === "range"
            ? Number(el.value)
            : el.value;
      save();
      if (["blur", "light", "theme"].includes(k)) palette();
      else if (k === "effect") particles();
      else if (["video", "motion", "save", "rotate"].includes(k)) {
        explicitVideo = false;
        scene();
      } else if (["cursor", "glitch", "typing"].includes(k)) profileDecor();
      if (k === "lang") {
        render();
        settings();
      }
    };
}
function settings() {
  openPanel(
    t("Ajustes", "Settings"),
    select("lang", t("Idioma", "Language"), {
      es: "Español",
      en: "English",
      pt: "Português",
    }) +
      select(
        "theme",
        t("Tema", "Theme"),
        Object.fromEntries(Object.keys(themes).map((k) => [k, k === "Classic" ? localize("Original (V1)","Original (V1)","Original (V1)") : k])),
      ) +
      select("effect", t("Partículas", "Particles"), {
        stars: t("Estrellas", "Stars"),
        snow: t("Nieve", "Snow"),
        rain: t("Lluvia", "Rain"),
        sakura: "Sakura",
        off: t("Ninguna", "None"),
      }) +
      range("light", t("Brillo", "Brightness"), 35, 125) +
      range("blur", t("Desenfoque", "Blur"), 0, 14) +
      check("motion", t("Animaciones", "Animations")) +
      check("cursor", t("Cursor de estrella", "Star cursor")) +
      check("glitch", t("Glitch en el nombre", "Name glitch")) +
      check("typing", t("Animar biografía", "Animate bio")) +
      check("tilt", t("Tarjetas 3D", "3D cards")) +
      check("sound", t("Sonido al pulsar", "Click sounds")) +
      check("video", t("Vídeo de fondo", "Background video")) +
      check("save", t("Ahorrar datos", "Save data")) +
      `<p class="dim">${t("El ahorro de datos y el movimiento reducido del sistema desactivan el inicio automático del vídeo y las partículas.", "Data saver and system reduced motion disable video autoplay and particles.")}</p><br>` +
      btn(
        "reset",
        "rotate-ccw",
        t("Restablecer ajustes", "Reset settings"),
        "pill",
        t("Restablecer ajustes", "Reset settings"),
      ),
  );
  preferences();
  $("reset").onclick = () => {
    opt = {
      ...defaults,
      favorites: opt.favorites,
      saved: opt.saved,
      song: opt.song,
    };
    save();
    render();
    scene();
    settings();
  };
}
function toggleFav(list, n) {
  opt[list] = opt[list].includes(n)
    ? opt[list].filter((i) => i !== n)
    : [...opt[list], n];
  save();
}
function gallery() {
  openPanel(
    t("Fondos", "Wallpapers"),
    btn(
      "randomNow",
      "shuffle",
      t("Al azar", "Random"),
      "pill",
      t("Al azar", "Random"),
    ) +
      `<div class="grid">${hub.scenes.map((name, i) => `<div class="tile"><button class="${i === opt.scene ? "chosen" : ""}" data-scene="${i}"><img alt="" src="assets/thumbs/${i}.webp">${name}</button>${btn("fav" + i, "heart", t("Favorito", "Favorite") + " · " + name, "fav")}</div>`).join("")}</div>` +
      check("random", t("Fondo aleatorio al entrar", "Random on arrival")) +
      check(
        "rotate",
        t("Cambiar cada 90 s con vídeo", "Rotate every 90 s with video"),
      ),
  );
  preferences();
  function choose(i) {
    opt.scene = i;
    opt.random = false;
    scene();
    dialog.close();
  }
  $("randomNow").onclick = () => choose(nextScene());
  document.querySelectorAll("[data-scene]").forEach((el) => {
    const i = Number(el.dataset.scene);
    el.onclick = () => choose(i);
    const f = $("fav" + i);
    f.setAttribute("aria-pressed", opt.favorites.includes(i));
    f.onclick = () => {
      toggleFav("favorites", i);
      f.setAttribute("aria-pressed", opt.favorites.includes(i));
    };
  });
}
function share() {
  const label = t("Compartir", "Share");
  openPanel(
    label,
    `<div class="stack"><img class="qr" src="assets/qr.png" alt="QR · Project_Aweeoppoe"><div class="actions">${btn("copyLink", "link", label, "pill", t("Copiar enlace", "Copy link"))}<a class="pill" href="assets/qr.png" download="Aweeoppoe.png">${icon("download")} QR</a>${navigator.share ? btn("native", "share-2", label, "pill", label) : ""}</div></div>`,
  );
  $("copyLink").onclick = () => copy(hub.url);
  if ($("native"))
    $("native").onclick = () =>
      navigator.share({ title: document.title, url: hub.url }).catch((e) => {
        if (e.name !== "AbortError") copy(hub.url);
      });
}
function links() {
  const items = [
    ["discord", "Discord", "#969eff"],
    ["patreon", t("Tienda de Patreon", "Patreon Shop"), "#ff907d"],
    ["kofi", t("Invítame un Ko-fi", "Buy me a Ko-fi"), "#ff9dba"],
    ["paypal", t("Apoyar con PayPal", "Support via PayPal"), "#74c6ff"],
    ["email", t("Copiar mi correo", "Copy my email"), "var(--accent)"],
  ];
  $("content").innerHTML = items
    .map(([k, name, color]) => {
      const body = `<span class="brand" style="--brand:${color}">${icon(k)}</span>${name}<span class="end">${icon(k === "email" ? "copy" : "arrow-up-right")}</span>`;
      return k === "email"
        ? `<button class="card" id="email">${body}</button>`
        : ext(hub.links[k], body, "card");
    })
    .join("");
  $("email").onclick = () => copy(hub.email);
}
function about() {
  $("content").innerHTML =
    `<div class="glass info"><h2>${t("¡Hola!", "Hi!")}</h2><p>${t("Soy Project_Aweeoppoe. Creo mods y skins para My Hero Ultra Rumble. En Patreon encontrarás mis diseños y los detalles de cada mod.", "I’m Project_Aweeoppoe. I create mods and skins for My Hero Ultra Rumble. Find my designs and details about each mod on Patreon.")}</p><p>${t("¿Tienes una pregunta sobre un mod? Escríbeme por Discord o por correo.", "Questions about a mod? Reach me on Discord or by email.")}</p></div>` +
    ext(hub.links.discord, icon("discord") + " Discord", "card") +
    `<a class="card" href="mailto:${hub.email}">${icon("mail")}${t("Enviar correo", "Send email")}</a>` +
    btn(
      "news",
      "sparkles",
      t("Novedades", "What’s new"),
      "pill",
      t("Novedades", "What’s new"),
    );
  $("news").onclick = () =>
    openPanel(
      t("Novedades", "What’s new"),
      '<div class="stack">' +
        hub.releases
          .map(
            (r) =>
              '<article class="glass info"><time>' +
              displayDate(r.date) +
              "</time><h3>" +
              r.version +
              "</h3><p>" +
              r[opt.lang] +
              "</p></article>",
          )
          .join("") +
        "</div>",
    );
}
function page() {
  const names = [t("Enlaces", "Links"), "Mods", t("Sobre mí", "About me")];
  if (hub.api) names.push(t("Comunidad", "Community"));
  $("tabs").innerHTML = names
    .map(
      (n, i) =>
        `<button class="${i === tab ? "active" : ""}" aria-pressed="${i === tab}">${n}</button>`,
    )
    .join("");
  [...$("tabs").children].forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i;
        history.replaceState(
          null,
          "",
          location.pathname + location.search + (i === 1 ? "#mods" : ""),
        );
        page();
        $("tabs").children[i].focus({ preventScroll: true });
      }),
  );
  if (tab === 0) links();
  else if (tab === 1) renderCatalog();
  else if (tab === 2) about();
  else community();
}
function profileDecor() {
  for (const key of ["cursor", "glitch", "typing"])
    document.body.classList.toggle(key, opt[key] && activeMotion());
  $("profileBadges").textContent = hub.profile.badge;
  $("creatorStatus").textContent = hub.profile.status[opt.lang] || "";
}
function render() {
  document.documentElement.lang = opt.lang;
  $("bio").textContent = t(
    "Creador de mods · My Hero Ultra Rumble",
    "Mod creator · My Hero Ultra Rumble",
  );
  $("tools").innerHTML =
    btn(
      "language",
      "globe",
      { es: "English", en: "Português", pt: "Español" }[opt.lang],
      "pill",
      opt.lang.toUpperCase(),
    ) + btn("settings", "settings-2", t("Ajustes", "Settings"));
  $("language").onclick = () => {
    opt.lang = { es: "en", en: "pt", pt: "es" }[opt.lang];
    save();
    render();
  };
  $("settings").onclick = settings;
  $("close").innerHTML = icon("x");
  $("close").ariaLabel = t("Cerrar", "Close");
  $("social").innerHTML =
    ["instagram", "tiktok", "x"]
      .filter((k) => hub.links[k])
      .map((k) => ext(hub.links[k], icon(k), "square", k))
      .join("") +
    btn(
      "share",
      "share-2",
      t("Compartir", "Share"),
      "pill",
      t("Compartir", "Share"),
    );
  $("share").onclick = share;
  profileDecor();
  page();
  sceneBar();
  player();
}
document.addEventListener("pointermove", (e) => {
  const c = e.target.closest(".card");
  if (!c || e.pointerType !== "mouse" || !activeMotion() || !opt.tilt) return;
  const r = c.getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width;
  c.style.setProperty("--mouse", x * 100 + "%");
  c.style.transform = `perspective(700px) rotateY(${(x - 0.5) * 5}deg)`;
  c.onpointerleave = () => (c.style.transform = "");
});
let soundContext;
document.addEventListener("click", (e) => {
  if (!opt.sound || !e.target.closest("a,button") || !window.AudioContext)
    return;
  soundContext ??= new AudioContext();
  const c = soundContext,
    o = c.createOscillator(),
    g = c.createGain();
  o.frequency.value = 660;
  g.gain.value = 0.025;
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.07);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + 0.08);
});
window.addEventListener("DOMContentLoaded", () => {
  if (location.hash === "#mods") tab = 1;
  if (opt.random && !opt.favorites.length) opt.scene = nextScene();
  else if (opt.random)
    opt.scene = opt.favorites[Math.floor(Math.random() * opt.favorites.length)];
  render();
  scene();
  connect();
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker.register("./sw.js").catch(() => {});
});
