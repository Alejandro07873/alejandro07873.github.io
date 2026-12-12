async function api(path, method = "GET", body, token) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(hub.api.replace(/\/$/, "") + path, {
    method,
    headers,
    signal: AbortSignal.timeout(12000),
    body: body ? JSON.stringify(body) : undefined,
    keepalive: path === "/event",
  });
  if (!response.ok)
    throw Object.assign(Error(response.status), { status: response.status });
  return response.json();
}
function connect() {
  if (hub.api) {
    const event = (name) => api("/event", "POST", { name }).catch(() => {});
    event("visit");
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (!a) return;
      const k = Object.keys(hub.links).find(
        (n) =>
          hub.links[n] === a.href || hub.links[n] === a.getAttribute("href"),
      );
      if (k) event(k);
      else if (a.href.includes("/posts/")) event("mod");
    });
  }
  if (hub.discordPresence) {
    const refresh = async () => {
      try {
        const r = await fetch(
          "https://api.lanyard.rest/v1/users/" +
            encodeURIComponent(hub.discordPresence),
        );
        const { data, success } = await r.json();
        if (!success) {
          lastStatus = null;
          $("presence").replaceChildren();
          return;
        }
        if (data) {
          lastStatus = data;
          displayPresence(data);
        }
      } catch {
        lastStatus = null;
        $("presence").textContent = "";
      }
    };
    refresh();
    setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
  }
  if (hub.spotify) {
    const a = document.createElement("a");
    a.href = hub.spotify;
    a.textContent = "Spotify";
    a.className = "pill";
    $("presence").after(a);
  }
}
function entryCard(entry) {
  const el = document.createElement("article");
  el.className = "glass info";
  const title = document.createElement("strong"),
    text = document.createElement("p");
  title.textContent =
    entry.author + (entry.project ? " · " + entry.project : "");
  text.textContent = entry.message;
  el.append(title, text);
  return el;
}
async function community() {
  $("content").innerHTML =
    `<div class="row"><h2>${t("Libro de visitas", "Guestbook")}</h2>${btn("admin", "lock", t("Moderación", "Moderation"))}</div><form id="entry" class="stack"><input class="field" name="author" required maxlength="40" placeholder="${t("Nombre", "Name")}" aria-label="${t("Nombre", "Name")}"><select name="project" aria-label="Mod"><option value="">${t("General", "General")}</option>${records.map((m) => "<option>" + m.name + "</option>").join("")}</select><textarea required maxlength="500" name="message" aria-label="${t("Comentario", "Comment")}" placeholder="${t("Deja un comentario", "Leave a comment")}"></textarea><button class="pill">${t("Enviar para revisión", "Submit for review")}</button></form><p id="counts"></p><div id="entries" class="stack"></div>`;
  $("admin").onclick = () => {
    moderate();
    dialog.addEventListener(
      "close",
      () => {
        if (list.isConnected) readEntries();
      },
      { once: true },
    );
  };
  const l = localize,
    form = $("entry"),
    list = $("entries"),
    counts = $("counts");
  form.classList.add("glass", "guestForm");
  form.insertAdjacentHTML("beforeend", '<small role="status"></small>');
  const status = form.querySelector("small");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    if (!body.author.trim() || !body.message.trim()) {
      status.textContent = l(
        "Escribe tu nombre y comentario.",
        "Enter your name and comment.",
        "Digite seu nome e comentário.",
      );
      return;
    }
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      await api("/entries", "POST", body);
      form.reset();
      status.textContent = l(
        "Recibido. Aparecerá cuando se apruebe.",
        "Received. It will appear after approval.",
        "Recebido. Aparecerá após aprovação.",
      );
    } catch (e) {
      status.textContent =
        e.status === 429
          ? l(
              "Espera un minuto antes de volver a enviar.",
              "Wait a minute before submitting again.",
              "Aguarde um minuto antes de reenviar.",
            )
          : l(
              "No se pudo confirmar el envío. Tu texto sigue aquí.",
              "Could not confirm submission. Your draft is still here.",
              "Não foi possível confirmar o envio. Seu texto continua aqui.",
            );
    } finally {
      submit.disabled = false;
    }
  };
  async function readEntries() {
    list.textContent = l(
      "Cargando comentarios…",
      "Loading comments…",
      "Carregando comentários…",
    );
    for (const path of ["/guestbook", "/entries"]) {
      try {
        const entries = await api(path);
        list.replaceChildren(...entries.map(entryCard));
        if (!entries.length)
          list.textContent = l(
            "Sé la primera persona en dejar un comentario.",
            "Be the first to leave a comment.",
            "Deixe o primeiro comentário.",
          );
        return;
      } catch {}
    }
    list.textContent = l(
      "No se pudieron cargar los comentarios.",
      "Could not load comments.",
      "Não foi possível carregar os comentários.",
    );
    const retry = document.createElement("button");
    retry.className = "pill";
    retry.textContent = l("Reintentar", "Retry", "Tentar novamente");
    retry.onclick = readEntries;
    list.append(retry);
  }
  readEntries();
  api("/stats")
    .then((stats) => {
      counts.textContent =
        t("Visitas", "Visits") +
        " · " +
        (stats.find((s) => s.name === "visit")?.total || 0);
    })
    .catch(() => {
      counts.hidden = true;
    });
}
function moderate() {
  openPanel(
    t("Moderación", "Moderation"),
    `<form id="login" class="stack"><input class="field" type="password" required autocomplete="off" aria-label="Token" placeholder="Token"><button class="pill">${t("Acceder", "Sign in")}</button></form><div id="queue" class="stack"></div>`,
  );
  $("login").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      token = form.elements[0].value;
    try {
      const [rows, stats] = await Promise.all([
        api("/admin", "GET", undefined, token),
        api("/stats").catch(() => []),
      ]);
      $("queue").replaceChildren();
      for (const row of rows) {
        const el = entryCard(row);
        for (const method of row.approved ? ["DELETE"] : ["POST", "DELETE"]) {
          const b = document.createElement("button");
          b.className = "pill";
          b.textContent =
            method === "POST"
              ? t("Aprobar", "Approve")
              : t("Eliminar", "Delete");
          b.onclick = async () => {
            try {
              await api("/admin/" + row.id, method, undefined, token);
              form.requestSubmit();
            } catch {
              notify(t("Error", "Error"));
            }
          };
          el.append(b);
        }
        $("queue").append(el);
      }
      if (!rows.length)
        $("queue").textContent = t("Sin comentarios.", "No comments.");
      const totals = document.createElement("article");
      totals.className = "glass info";
      const heading = document.createElement("strong");
      heading.textContent = t("Visitas y clics", "Visits and clicks");
      totals.append(heading);
      for (const item of stats) {
        const line = document.createElement("p");
        line.textContent =
          (item.name === "visit" ? t("Visitas", "Visits") : item.name) +
          " · " +
          item.total;
        totals.append(line);
      }
      $("queue").prepend(totals);
    } catch {
      notify(
        t(
          "Acceso denegado o servicio inaccesible.",
          "Access denied or service unavailable.",
        ),
      );
    }
  };
}
let lastStatus;
function displayPresence(data) {
  const states = {
    online: t("En línea", "Online"),
    idle: t("Ausente", "Idle"),
    dnd: localize("No molestar", "Do not disturb", "Não perturbe"),
    offline: t("Desconectado", "Offline"),
  };
  const status = Object.hasOwn(states, data.discord_status)
    ? data.discord_status
    : "offline";
  const badge = document.createElement("i");
  badge.className = "discordDot " + status;
  badge.setAttribute("aria-hidden", "true");
  $("presence").replaceChildren(badge, "Discord · " + states[status]);
  if (data.listening_to_spotify && data.spotify) {
    const track = data.spotify;
    const caption = "♫ " + track.song + " — " + track.artist;
    $("presence").append(" · ");
    if (/^[a-zA-Z0-9]{22}$/.test(track.track_id || "")) {
      const song = document.createElement("a");
      song.href = "https://open.spotify.com/track/" + track.track_id;
      song.target = "_blank";
      song.rel = "noopener noreferrer";
      song.textContent = caption;
      $("presence").append(song);
    } else $("presence").append(caption);
  }
}
