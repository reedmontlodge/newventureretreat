export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/availability" && request.method === "GET") {
      return handleAvailability(env);
    }

    if (url.pathname === "/api/inquire" && request.method === "POST") {
      return handleInquire(request, env);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
};

async function handleAvailability(env) {
  const icsUrl = env.AIRBNB_ICS_URL;
  if (!icsUrl) {
    return jsonResponse({ source: "none", booked: [] }, 200);
  }

  const res = await fetch(icsUrl);
  if (!res.ok) {
    return jsonResponse({ source: "error", booked: [] }, 502);
  }

  const icsText = await res.text();
  const booked = parseIcsRanges(icsText);
  return jsonResponse({ source: "airbnb", booked }, 200);
}

function parseIcsRanges(icsText) {
  const ranges = [];
  const blocks = icsText.split("BEGIN:VEVENT").slice(1);

  for (const block of blocks) {
    const startMatch = block.match(/DTSTART[^:]*:(\d{8})/);
    const endMatch = block.match(/DTEND[^:]*:(\d{8})/);
    if (startMatch && endMatch) {
      ranges.push({
        start: formatYmd(startMatch[1]),
        end: formatYmd(endMatch[1]),
      });
    }
  }
  return ranges;
}

function formatYmd(ymd) {
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

async function handleInquire(request, env) {
  if (!env.INQUIRIES) {
    return new Response("INQUIRIES binding is missing.", { status: 500 });
  }

  const formData = await request.formData();
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const message = String(formData.get("message") || "").trim();

  if (!name || !email || !message) {
    return new Response("Please fill out name, email, and message.", { status: 400 });
  }

  const timestamp = new Date().toISOString();
  const key = `inquiry:${timestamp}:${crypto.randomUUID().slice(0, 8)}`;
  const entry = [
    `Timestamp: ${timestamp}`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Message: ${message}`,
  ].join("\n");

  await env.INQUIRIES.put(key, entry);

  return new Response("Thanks! Your inquiry has been saved.", {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
