const sharedKeys = [
  "theme",
  "blur",
  "light",
  "effect",
  "scene",
  "random",
  "rotate",
  "tilt",
  "typing",
  "glitch",
  "cursor",
];
let latestAppearance,
  applying = false;
function applyPublished(data, force = false) {
  if (!data?.revision || !data.settings) return;
  latestAppearance = data;
  if (!force && (data.revision <= (opt.publishedRevision || 0) || dialog.open))
    return;
  const previous = opt.scene;
  const previousRotation = opt.rotate;
  for (const key of sharedKeys) opt[key] = data.settings[key];
  if (opt.random) opt.scene = previous;
  opt.publishedRevision = data.revision;
  save();
  if (previous !== opt.scene || previousRotation !== opt.rotate) scene();
  else {
    palette();
    particles();
    profileDecor();
  }
}
async function refreshAppearance() {
  if (applying || document.hidden) return;
  applying = true;
  try {
    applyPublished(await api("/appearance"));
  } catch {
  } finally {
    applying = false;
  }
}
function addPublisher() {
  const l = localize;
  const box = document.createElement("details");
  box.className = "publisher";
  box.innerHTML = `<summary>${icon("lock")}${l("Publicar para todos", "Publish for everyone", "Publicar para todos")}</summary>
 <form class="stack"><p>${l("Publica el tema, brillo, desenfoque, fondo y efectos. Cada visitante conserva su idioma, música y favoritos.", "Share theme, brightness, blur, wallpaper and effects. Each visitor keeps language, music and favorites.", "Compartilhe tema, brilho, desfoque, fundo e efeitos. Idioma, música e favoritos são pessoais.")}</p>
 <label>${l("Fondo al entrar", "Wallpaper on arrival", "Fundo ao entrar")}<select name="mode"><option value="random">${l("Aleatorio", "Random", "Aleatório")}</option><option value="fixed">${hub.scenes[opt.scene]}</option></select></label>
 <input type="password" class="field" name="token" required autocomplete="off" aria-label="Token" placeholder="${l("Clave de administrador", "Admin key", "Chave de administrador")}">
 <output class="preview"></output>
 <button type="button" class="pill checkKey">${l("Comprobar clave sin publicar", "Check key without publishing", "Verificar chave sem publicar")}</button>
 <button type="submit" class="pill primary">${icon("send")}${l("Enviar ajustes", "Publish settings", "Enviar ajustes")}</button><div role="status"></div></form>`;
  $("panel").prepend(box);
  const form = box.querySelector("form"),
    status = form.querySelector("[role=status]");
  form.elements.mode.value = opt.random ? "random" : "fixed";
  const check = form.querySelector(".checkKey"),
    submit = form.querySelector(".primary");
  const preview = () => {
    form.querySelector("output").textContent =
      opt.theme +
      " · " +
      l("Brillo", "Brightness", "Brilho") +
      " " +
      opt.light +
      "% · " +
      l("Desenfoque", "Blur", "Desfoque") +
      " " +
      opt.blur +
      " px · " +
      opt.effect;
  };
  preview();
  $("panel").oninput = () => {
    preview();
    status.replaceChildren();
  };
  check.onclick = () => {
    if (form.reportValidity()) send(true);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    send(false);
  };
  async function send(test) {
    const settings = Object.fromEntries(sharedKeys.map((k) => [k, opt[k]]));
    settings.random = form.elements.mode.value === "random";
    const key = form.elements.token.value.trim();
    if (!key) {
      showFailure(status, { status: 401 });
      return;
    }
    submit.disabled = check.disabled = form.elements.token.disabled = true;
    status.textContent = test
      ? l("Comprobando…", "Checking…", "Verificando…")
      : l("Publicando…", "Publishing…", "Publicando…");
    try {
      const result = await api(
        test ? "/admin/check" : "/admin/appearance",
        "POST",
        settings,
        key,
      );
      if (test) {
        status.textContent = l(
          "Clave válida. Todavía no se ha publicado nada.",
          "Valid key. Nothing published yet.",
          "Chave válida. Nada publicado.",
        );
        return;
      }
      form.elements.token.value = "";
      applyPublished({ ...result, settings }, true);
      status.textContent = l(
        "Publicado. Las visitas abiertas se actualizan en un minuto.",
        "Published. Open sessions update within a minute.",
        "Publicado. Sessões abertas serão atualizadas em um minuto.",
      );
    } catch (err) {
      showFailure(status, err);
    } finally {
      submit.disabled = check.disabled = form.elements.token.disabled = false;
    }
  }
}
function runUpdates() {
  refreshAppearance();
  setInterval(refreshAppearance, 60000);
  document.addEventListener("visibilitychange", refreshAppearance);
  dialog.addEventListener("close", () => applyPublished(latestAppearance));
  loadFeed();
  setInterval(
    () => {
      if (!document.hidden) loadFeed();
    },
    15 * 60 * 1000,
  );
}
