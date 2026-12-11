async function api(path, method = "GET", body, token) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(hub.api.replace(/\/$/, "") + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    keepalive: path === "/event",
  });
  if (!response.ok) throw Error(response.status);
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
          $("presence").replaceChildren();
          return;
        }
        if (data) {
          const s = data.discord_status;
          $("presence").textContent =
            "Discord · " +
            ({
              online: t("En línea", "Online"),
              idle: t("Ausente", "Idle"),
              dnd: t("Ocupado", "Busy"),
              offline: t("Desconectado", "Offline"),
            }[s] || "");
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
      } catch {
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
    `<div class="row"><h2>${t("Libro de visitas", "Guestbook")}</h2>${btn("admin", "lock", t("Moderación", "Moderation"))}</div><form id="entry" class="stack"><input class="field" name="author" required maxlength="40" placeholder="${t("Nombre", "Name")}" aria-label="${t("Nombre", "Name")}"><select name="project" aria-label="Mod"><option value="">${t("General", "General")}</option>${hub.mods.map(([n]) => "<option>" + n + "</option>").join("")}</select><textarea required maxlength="500" name="message" aria-label="${t("Comentario", "Comment")}" placeholder="${t("Deja un comentario", "Leave a comment")}"></textarea><button class="pill">${t("Enviar para revisión", "Submit for review")}</button></form><p id="counts"></p><div id="entries" class="stack"></div>`;
  $("admin").onclick = moderate;
  $("entry").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target,
      b = f.querySelector("button");
    b.disabled = true;
    try {
      await api("/entries", "POST", Object.fromEntries(new FormData(f)));
      f.reset();
      notify(t("Enviado para revisión", "Sent for review"));
    } catch {
      notify(t("Error al enviar", "Could not submit"));
    } finally {
      b.disabled = false;
    }
  };
  try {
    const [entries, stats] = await Promise.all([
      api("/entries"),
      api("/stats"),
    ]);
    if (!$("entries")) return;
    $("entries").replaceChildren(...entries.map(entryCard));
    $("counts").textContent =
      t("Visitas", "Visits") +
      " · " +
      (stats.find((s) => s.name === "visit")?.total || 0);
  } catch {
    if ($("entries"))
      $("entries").textContent = t(
        "Servicio temporalmente inaccesible.",
        "Service temporarily unavailable.",
      );
  }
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
        api("/stats"),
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
