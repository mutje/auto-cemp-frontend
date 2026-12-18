// Cloudflare Pages Function: read-only proxy to Airtable.
// The token never reaches the browser – set these in Pages → Settings → Variables and Secrets:
//   AIRTABLE_TOKEN    (secret, read-only personal access token)
//   AIRTABLE_BASE_ID  (e.g. appXXXXXXXXXXXXXX)

const ALLOWED_TABLES = new Set(['Settings', 'Attempts', 'Rankings']);

export async function onRequestGet({ request, env, params }) {
  const path = params.path ?? [];
  if (path.length !== 1 || !ALLOWED_TABLES.has(path[0])) {
    return new Response('Not found', { status: 404 });
  }

  const { search } = new URL(request.url);
  const target = `https://api.airtable.com/v0/${env.AIRTABLE_BASE_ID}/${encodeURIComponent(path[0])}${search}`;

  const upstream = await fetch(target, {
    headers: { Authorization: `Bearer ${env.AIRTABLE_TOKEN}` },
  });

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // results change at most a few times per block – a minute of caching is plenty
      'Cache-Control': 'public, max-age=60',
    },
  });
}
