import { syncMods, validAppearance } from "./sync.js";
const headers = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
export default {
  async scheduled(event, env) {
    await syncMods(env);
  },
  async fetch(req, env) {
    const url = new URL(req.url),
      path = url.pathname;
    // Serve the same public interface with a first-party API. Never forward
    // incoming cookies, credentials, query parameters or arbitrary URLs.
    if (
      req.method === "GET" &&
      (/^\/(?:index\.html|manifest\.webmanifest|(?:js|data|css)\/[\w.-]+\.(?:js|css))?$/.test(
        path,
      ) ||
        path.startsWith("/assets/"))
    ) {
      const target = env.HUB_ORIGIN + path;
      if (path.startsWith("/assets/")) return Response.redirect(target, 302);
      const publicFile = await fetch(target + "?hub=community-32", {
        redirect: "manual",
        cache: "no-store",
      });
      if (!publicFile.ok)
        return new Response("Hub unavailable", { status: 502 });
      const result = new Response(publicFile.body, publicFile);
      result.headers.set("Cache-Control", "no-cache");
      result.headers.set("X-Frame-Options", "DENY");
      result.headers.set("X-Content-Type-Options", "nosniff");
      return result;
    }
    const origin =
      req.headers.get("Origin") ||
      (req.method === "GET" &&
      req.headers.get("Sec-Fetch-Site") === "same-origin"
        ? url.origin
        : null);
    if (origin !== env.HUB_ORIGIN && origin !== url.origin)
      return new Response(null, { status: 403 });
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
      if (path === "/appearance" && req.method === "GET") {
        const row = await db
          .prepare("SELECT revision,settings FROM appearance WHERE id=1")
          .first();
        return reply(
          row
            ? { revision: row.revision, settings: JSON.parse(row.settings) }
            : { revision: 0 },
        );
      }
      if (path === "/catalog" && req.method === "GET") {
        const { results } = await db
          .prepare(
            "SELECT record,checked FROM mod_feed ORDER BY id DESC LIMIT 100",
          )
          .all();
        return reply({
          checked: Math.max(0, ...results.map((r) => r.checked)),
          mods: results.map((r) => JSON.parse(r.record)),
        });
      }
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
      if (["/entries", "/guestbook"].includes(path) && req.method === "GET")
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
        if (
          ["/admin/appearance", "/admin/check"].includes(path) &&
          req.method === "POST"
        ) {
          const settings = await req.json();
          if (!validAppearance(settings)) return reply({}, 400);
          if (path === "/admin/check") return reply({ valid: true });
          const result = await db
            .prepare(
              "INSERT INTO appearance VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET revision=revision+1,settings=excluded.settings RETURNING revision",
            )
            .bind(JSON.stringify(settings))
            .first();
          return reply(result);
        }
        if (path === "/admin/sync" && req.method === "POST") {
          try {
            return reply({ count: await syncMods(env) });
          } catch (e) {
            return reply({ error: e.message.slice(0, 100) }, 502);
          }
        }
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
