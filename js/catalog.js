const catalogState = {
  query: "",
  character: "",
  access: "",
  order: "new",
  month: "",
  style: "",
  game: "",
};
const localize = (es, en, pt) => (opt.lang === "pt" ? pt : t(es, en));
const accessLabel = (key) =>
  ({
    free: localize("Gratis", "Free", "Grátis"),
    premium: localize("Premium", "Premium", "Premium"),
    patreon: localize(
      "Consultar en Patreon",
      "See Patreon",
      "Consultar no Patreon",
    ),
  })[key];
const displayDate = (date) =>
  new Intl.DateTimeFormat(opt.lang, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
const records = hub.mods.map(([name, path], i) => ({
  name,
  path,
  i,
  game: "My Hero Ultra Rumble",
  ...catalog[path.split("-").pop()],
}));
const description = (m) =>
  m.description[{ es: 0, en: 1, pt: 2 }[opt.lang] ?? 0];
function modDetail(m) {
  const l = localize;
  openPanel(
    m.name,
    `<div class="stack"><img class="heroMod" id="heroMod" src="${m.gallery[0]}" alt=""><div class="modThumbs"></div>${m.access === "premium" ? "<small>" + l("Vista previa pública de Patreon. La galería completa está en la publicación.", "Public Patreon preview. The full gallery is on the original post.", "Prévia pública do Patreon. A galeria completa está na publicação.") + "</small>" : ""}<p>${description(m)}</p><dl class="specs">${[
      [l("Juego", "Game", "Jogo"), m.game],
      [l("Personaje", "Character", "Personagem"), m.character],
      [l("Estilo", "Style", "Estilo"), m.style],
      [l("Acceso", "Access", "Acesso"), accessLabel(m.access)],
      [l("Publicación", "Published", "Publicação"), displayDate(m.published)],
      [
        l(
          "Última edición de la ficha original",
          "Source post updated",
          "Publicação original atualizada",
        ),
        displayDate(m.updated),
      ],
      [
        l("Versión", "Version", "Versão"),
        m.version ||
          l(
            "Sin número publicado",
            "No published number",
            "Sem número publicado",
          ),
      ],
    ]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
      .join(
        "",
      )}</dl>${ext(hub.links.patreon + "/posts/" + m.path, icon("arrow-up-right") + " Patreon", "pill")}</div>`,
  );
  const select = (i) => {
    const caption = m.name + " · " + (i + 1) + "/" + m.gallery.length;
    $("heroMod").src = m.gallery[i];
    $("heroMod").alt = caption;
    dialog
      .querySelectorAll(".modThumbs button")
      .forEach((b, n) => b.setAttribute("aria-pressed", n === i));
  };
  if (m.gallery.length > 1)
    m.gallery.forEach((src, i) => {
      const b = document.createElement("button");
      b.innerHTML = `<img src="${src}" alt="">`;
      b.ariaLabel = m.name + " · " + (i + 1);
      b.onclick = () => select(i);
      dialog.querySelector(".modThumbs").append(b);
    });
  select(0);
}
function renderCatalog() {
  const l = localize;
  function picker(key, label, values) {
    return `<label>${label}<select id="cat-${key}">${values.map(([v, n]) => `<option value="${v}" ${catalogState[key] === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
  }
  const all = [["", l("Todos", "All", "Todos")]],
    opts = (values) => [...new Set(values)].sort().map((x) => [x, x]);
  $("content").innerHTML =
    `<div class="row"><input class="field" type="search" id="search" aria-label="${t("Buscar mods", "Search mods")}" placeholder="${t("Buscar mods", "Search mods")}">${btn("favorites", "heart", t("Favoritos", "Favorites"))}</div><details class="filters"><summary>${l("Filtros y orden", "Filters and sort", "Filtros e ordem")}</summary><div>${picker("character", l("Personaje", "Character", "Personagem"), all.concat(opts(records.map((m) => m.character))))}${picker("access", l("Acceso", "Access", "Acesso"), all.concat(["free", "premium", "patreon"].map((k) => [k, accessLabel(k)])))}${picker("style", l("Estilo", "Style", "Estilo"), all.concat(opts(records.map((m) => m.style))))}${picker("game", l("Juego", "Game", "Jogo"), all.concat(opts(records.map((m) => m.game))))}${picker("month", l("Mes de publicación", "Publication month", "Mês de publicação"), all.concat(opts(records.map((m) => m.published.slice(0, 7)))))}${picker(
      "order",
      l("Orden", "Sort", "Ordem"),
      [
        ["new", l("Más recientes", "Newest", "Mais recentes")],
        ["old", l("Más antiguos", "Oldest", "Mais antigos")],
        ["name", "A–Z"],
      ],
    )}</div></details><small id="catCount" role="status"></small><div id="results" class="catalogGrid"></div>`;
  $("search").value = catalogState.query;
  function show() {
    const q = catalogState.query.trim().toLowerCase(),
      s = catalogState;
    const matches = records
      .filter(
        (m) =>
          (!filterFav || opt.saved.includes(m.path)) &&
          (!s.access || s.access === m.access) &&
          (!s.game || s.game === m.game) &&
          (!s.character || s.character === m.character) &&
          (!s.style || s.style === m.style) &&
          m.published.startsWith(s.month) &&
          (m.name + " " + description(m) + " MHUR").toLowerCase().includes(q),
      )
      .sort((a, b) =>
        s.order === "name"
          ? a.name.localeCompare(b.name)
          : s.order === "new"
            ? b.published.localeCompare(a.published)
            : a.published.localeCompare(b.published),
      );
    $("favorites").setAttribute("aria-pressed", filterFav);
    $("catCount").textContent =
      matches.length + " / " + records.length + " mods";
    $("results").innerHTML =
      matches
        .map(
          (m) =>
            `<article class="modItem glass"><button class="openMod" data-detail="${m.i}"><img src="${m.gallery[0]}" loading="lazy" alt=""><span>${m.name}</span><small>${accessLabel(m.access)}</small></button>${btn("like" + m.i, "heart", t("Guardar", "Save") + " " + m.name, "fav")}</article>`,
        )
        .join("") || `<p>${t("No hay resultados.", "No results.")}</p>`;
    for (const m of matches) {
      $("results").querySelector('[data-detail="' + m.i + '"]').onclick = () =>
        modDetail(m);
      const f = $("like" + m.i);
      f.setAttribute("aria-pressed", opt.saved.includes(m.path));
      f.onclick = () => {
        toggleFav("saved", m.path);
        show();
        ($("like" + m.i) || $("favorites")).focus();
      };
    }
  }
  $("search").oninput = (e) => {
    catalogState.query = e.target.value;
    show();
  };
  $("favorites").onclick = () => {
    filterFav = !filterFav;
    show();
  };
  for (const select of $("content").querySelectorAll("select"))
    select.onchange = () => {
      catalogState[select.id.slice(4)] = select.value;
      show();
    };
  show();
}
