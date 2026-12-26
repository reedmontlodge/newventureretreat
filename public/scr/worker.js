export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/availability") {
      return handleAvailability(request, env, ctx);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshCalendarCache(env));
  },
};

async function refreshCalendarCache(env) {
  if (!env.AIRBNB_ICS_URL) {
    return { updatedAt: null, blockedRanges: [], error: "AIRBNB_ICS_URL not set" };
  }

  const res = await fetch(env.AIRBNB_ICS_URL, {
    headers: { "User-Agent": "ReedmontLodge-CalendarSync/1.0" },
  });
  if (!res.ok) {
    throw new Error(`iCal fetch failed: ${res.status}`);
  }

  const icsText = await res.text();
  const blockedRanges = parseIcsRanges(icsText);
  const payload = {
    updatedAt: new Date().toISOString(),
    blockedRanges,
  };

  const cache = caches.default;
  const cacheKey = new Request("https://cache.local/airbnb-availability");
  await cache.put(
    cacheKey,
    new Response(JSON.stringify(payload), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    })
  );

  return payload;
}

async function handleAvailability(request, env, ctx) {
  const cache = caches.default;
  const cacheKey = new Request("https://cache.local/airbnb-availability");
  let cached = await cache.match(cacheKey);

  if (!cached) {
    try {
      const fresh = await refreshCalendarCache(env);
      cached = new Response(JSON.stringify(fresh), {
        headers: { "content-type": "application/json; charset=utf-8" },
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ updatedAt: null, blockedRanges: [], error: String(err) }),
        { status: 502, headers: { "content-type": "application/json; charset=utf-8" } }
      );
    }
  }

  const headers = new Headers(cached.headers);
  headers.set("access-control-allow-origin", "*");
  return new Response(cached.body, { status: 200, headers });
}

function parseIcsRanges(ics) {
  const unfolded = ics.replace(/\r?\n[ \t]/g, "");
  const events = unfolded.split("BEGIN:VEVENT").slice(1);
  const ranges = [];

  for (const block of events) {
    const startMatch = block.match(/DTSTART[^:]*:(\d{8})/);
    const endMatch = block.match(/DTEND[^:]*:(\d{8})/);
    if (!startMatch) continue;

    const start = formatYmd(startMatch[1]);
    const end = endMatch ? formatYmd(endMatch[1]) : start;
    ranges.push({ start, end });
  }
  return ranges;
}

function formatYmd(yyyymmdd) {
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}
