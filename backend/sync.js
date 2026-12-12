export async function syncMods(env) {
  const url =
    "https://www.patreon.com/api/posts?filter%5Bcampaign_id%5D=14673994&filter%5Bis_draft%5D=false&sort=-published_at&page%5Bcount%5D=30";
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("Patreon " + response.status);
  const { data } = await response.json();
  const mods = [];
  for (const post of data) {
    const a = post.attributes;
    if (
      post.relationships?.campaign?.data?.id !== "14673994" ||
      !a.published_at ||
      Date.parse(a.published_at) > Date.now() ||
      !/^\d+$/.test(post.id)
    )
      continue;
    const files = (a.attachments_preview_metadata || []).filter((f) =>
      /\.(pak|rar|zip|7z)$/i.test(f.file_name),
    );
    if (!files.length || !a.title) continue;
    const image = a.image?.url || "";
    mods.push({
      id: post.id,
      name: a.title.trim().slice(0, 90),
      published: a.published_at.slice(0, 10),
      updated: (a.edited_at || a.published_at).slice(0, 10),
      files: files.length,
      access: a.current_user_can_view ? "free" : "premium",
      image: /^https:\/\/c10\.patreonusercontent\.com\//.test(image)
        ? image
        : "",
    });
  }
  if (!mods.length) throw Error("Empty feed");
  await env.DB.batch(
    mods.map((m) =>
      env.DB.prepare(
        "INSERT OR REPLACE INTO mod_feed(id,record,checked) VALUES(?,?,?)",
      ).bind(m.id, JSON.stringify(m), Date.now()),
    ),
  );
  return mods.length;
}
export function validAppearance(value) {
  if (!value || typeof value !== "object") return false;
  const valid = {
    theme: [
      "Classic",
      "Dynamic",
      "Arctic",
      "Cyber",
      "Crimson",
      "Sakura",
      "Matrix",
      "Sunset",
      "Mono",
      "RGB",
    ],
    effect: ["stars", "snow", "rain", "sakura", "off"],
  };
  for (const k of Object.keys(valid))
    if (!valid[k].includes(value[k])) return false;
  for (const [k, min, max] of [
    ["blur", 0, 14],
    ["light", 35, 125],
    ["scene", 0, 11],
  ])
    if (!Number.isInteger(value[k]) || value[k] < min || value[k] > max)
      return false;
  return (
    ["random", "rotate", "tilt", "typing", "glitch", "cursor"].every(
      (k) => typeof value[k] === "boolean",
    ) && Object.keys(value).length === 11
  );
}
