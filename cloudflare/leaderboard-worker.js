/*
 * Papan peringkat zuancrisp.web.id (Cloudflare Worker + Workers KV).
 * Pasang: Workers & Pages > Create > Worker, tempel file ini, lalu
 *   - Settings > Bindings > KV namespace: nama variabel SCORES
 *   - Settings > Domains & Routes > Route: zuancrisp.web.id/api/*
 * Tidak ada rahasia di file ini.
 */
const ORIGIN = "https://zuancrisp.web.id";
const BOARDS = {
  "stack":     { max: 5000000, perSecond: 3000 },
  "typing-15": { max: 250 },
  "typing-30": { max: 250 },
  "typing-60": { max: 250 }
};
const NAME_RE = /^[A-Za-z0-9 _.\-]{2,16}$/;

function json(data, status = 200, cache = "no-store") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cache,
      "access-control-allow-origin": ORIGIN,
      "vary": "Origin",
      "x-content-type-options": "nosniff"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/scores") return json({ error: "not_found" }, 404);

    if (request.method === "GET") {
      const board = url.searchParams.get("board");
      if (!BOARDS[board]) return json({ error: "unknown_board" }, 400);
      const top = (await env.SCORES.get("board:" + board, "json")) || [];
      return json({ board, top }, 200, "public, max-age=10");
    }

    if (request.method === "POST") {
      if (request.headers.get("Origin") !== ORIGIN) return json({ error: "forbidden" }, 403);
      const size = Number(request.headers.get("content-length") || 0);
      if (size > 1000) return json({ error: "too_large" }, 413);

      let body;
      try { body = await request.json(); } catch (e) { return json({ error: "bad_json" }, 400); }
      const board = body && body.board, cfg = BOARDS[board];
      if (!cfg) return json({ error: "unknown_board" }, 400);

      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!NAME_RE.test(name)) return json({ error: "bad_name" }, 400);

      const score = body.score;
      if (!Number.isInteger(score) || score < 1 || score > cfg.max) return json({ error: "bad_score" }, 400);

      /* pemeriksaan kewajaran sederhana; skor di browser tidak bisa diverifikasi penuh */
      if (board === "stack") {
        const seconds = Number(body.seconds);
        if (!(seconds >= 5) || score / seconds > cfg.perSecond) return json({ error: "implausible" }, 400);
      } else {
        const accuracy = Number(body.accuracy);
        if (!(accuracy >= 50 && accuracy <= 100)) return json({ error: "implausible" }, 400);
      }

      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      if (await env.SCORES.get("rl:" + ip)) return json({ error: "slow_down" }, 429);
      await env.SCORES.put("rl:" + ip, "1", { expirationTtl: 60 });

      const key = "board:" + board;
      const top = (await env.SCORES.get(key, "json")) || [];
      const entry = { name, score, at: new Date().toISOString().slice(0, 10) };
      top.push(entry);
      top.sort((a, b) => b.score - a.score);
      const kept = top.slice(0, 10);
      await env.SCORES.put(key, JSON.stringify(kept));
      return json({ ok: true, rank: kept.indexOf(entry) + 1, top: kept });
    }

    return json({ error: "method_not_allowed" }, 405);
  }
};
