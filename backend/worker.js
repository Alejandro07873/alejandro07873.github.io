const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin"),
      path = new URL(req.url).pathname;
    if (origin !== env.HUB_ORIGIN) return new Response(null, { status: 403 });
    const cors = {
      ...headers,
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      Vary: "Origin",
    };
    const reply = (value, status = 200) =>
      new Response(JSON.stringify(value), { status, headers: cors });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const db = env.DB;
    try {
      if (path === "/stats" && req.method === "GET")
        return reply(
          (
            await db
              .prepare("SELECT name,total FROM stats ORDER BY total DESC")
              .all()
          ).results,
        );
      if (path === "/event" && req.method === "POST") {
        const { name } = await req.json();
        if (
          ![
            "visit",
            "discord",
            "paypal",
            "kofi",
            "patreon",
            "tiktok",
            "instagram",
            "mod",
          ].includes(name)
        )
          return reply({}, 400);
        await db
          .prepare(
            "INSERT INTO stats VALUES (?,1) ON CONFLICT(name) DO UPDATE SET total=total+1",
          )
          .bind(name)
          .run();
        return reply({ ok: true });
      }
      if (path === "/entries" && req.method === "GET")
        return reply(
          (
            await db
              .prepare(
                "SELECT id,author,message,project FROM entries WHERE approved=1 ORDER BY id DESC LIMIT 100",
              )
              .all()
          ).results,
        );
      if (path === "/entries" && req.method === "POST") {
        if (env.SUBMISSIONS) {
          const result = await env.SUBMISSIONS.limit({
            key: req.headers.get("CF-Connecting-IP") || "anonymous",
          });
          if (!result.success) return reply({ error: "Try again later" }, 429);
        }
        const { author, message, project = "" } = await req.json();
        if (
          typeof author !== "string" ||
          !author.trim() ||
          author.length > 40 ||
          typeof message !== "string" ||
          !message.trim() ||
          message.length > 500 ||
          typeof project !== "string" ||
          project.length > 120
        )
          return reply({}, 400);
        await db
          .prepare("INSERT INTO entries(author,message,project) VALUES (?,?,?)")
          .bind(author.trim(), message.trim(), project)
          .run();
        return reply({ pending: true }, 201);
      }
      if (path.startsWith("/admin")) {
        if (
          !env.ADMIN_TOKEN ||
          req.headers.get("Authorization") !== "Bearer " + env.ADMIN_TOKEN
        )
          return reply({}, 401);
        if (req.method === "GET" && path === "/admin")
          return reply(
            (
              await db
                .prepare(
                  "SELECT * FROM entries ORDER BY approved,id DESC LIMIT 100",
                )
                .all()
            ).results,
          );
        const id = path.match(/^\/admin\/(\d+)$/)?.[1];
        if (!id) return reply({}, 404);
        if (req.method === "DELETE")
          await db.prepare("DELETE FROM entries WHERE id=?").bind(id).run();
        else if (req.method === "POST")
          await db
            .prepare("UPDATE entries SET approved=1 WHERE id=?")
            .bind(id)
            .run();
        else return reply({}, 405);
        return reply({ ok: true });
      }
      return reply({}, 404);
    } catch {
      return reply({ error: "Request failed" }, 400);
    }
  },
};
