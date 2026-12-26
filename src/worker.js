export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/availability") {
      return handleAvailability(request, env);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(event, env, ctx) {
    if (env.AIRBNB_ICS_URL) {
      ctx.waitUntil(refreshLiveCache(env));
    }
  },
};


async function handleAvailability(request, env) {
  let icsText;
  let source = "dummy";
  const hasUrl = Boolean(env.AIRBNB_ICS_URL);

  if (env.AIRBNB_ICS_URL) {
    try {
      const res = await fetch(env.AIRBNB_ICS_URL, {
        headers: { "User-Agent": "ReedmontLodge-CalendarSync/1.0" },
      });
      if (!res.ok) {
        return jsonResponse(
          { updatedAt: null, source: "airbnb", blockedRanges: [], hasUrl, error: `iCal fetch failed: ${res.status}` },
          502
        );
      }
      icsText = await res.text();
      source = "airbnb";
    } catch (err) {
      return jsonResponse(
        { updatedAt: null, source: "airbnb", blockedRanges: [], hasUrl, error: String(err) },
        502
      );
    }
  } else {
    const dummyUrl = new URL("/dummy.ics", request.url);
    const res = await env.ASSETS.fetch(new Request(dummyUrl));
    if (!res.ok) {
      return jsonResponse(
        { updatedAt: null, source: "dummy", blockedRanges: [], hasUrl, error: "dummy.ics not found" },
        404
      );
    }
    icsText = await res.text();
  }

  return jsonResponse({
    updatedAt: new Date().toISOString(),
    source,
    hasUrl,
    blockedRanges: parseIcsRanges(icsText),
  });
}

async function refreshLiveCache(env) {
  // Placeholder for hourly cron warming once AIRBNB_ICS_URL is added
  await fetch(env.AIRBNB_ICS_URL, {
    headers: { "User-Agent": "ReedmontLodge-CalendarSync/1.0" },
  });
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

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
    },
  });
}
