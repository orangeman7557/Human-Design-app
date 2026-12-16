// Universal hooks (client and server). Short share links (2026-12-16):
// `/<lang>/i/<code>` renders the chart page and `/<lang>/c/<code>` the
// composite page, keeping the short address in the bar; each page decodes the
// code from the path (short-link.js). The `.json` variants never reach a
// route: the Worker answers them in hooks.server.js.

/** @type {import('@sveltejs/kit').Reroute} */
export function reroute({ url }) {
  const m = /^\/([a-z]{2})\/(i|c)\/[A-Za-z0-9_-]+\/?$/.exec(url.pathname);
  if (m) return `/${m[1]}/${m[2] === 'i' ? 'chart' : 'composite'}`;
}
