import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import nextConfig from "../next.config.mjs";
import { isToolRoute, toolFrameMarkup, updateStudioToolShell } from "../studio/src/shell/tool-frame.js";
import { routeHash, routeFromHash } from "../studio/src/shell/route-location.js";

test("tool routes are stable Studio links and only embed approved same-origin pages", () => {
  for (const route of ["finance", "coffee"]) {
    assert.equal(isToolRoute(route), true);
    assert.deepEqual(routeFromHash(routeHash(route, {})), { route, params: {} });
  }
  assert.match(toolFrameMarkup("finance"), /src="\/finance\/overview"/);
  assert.match(toolFrameMarkup("coffee"), /src="\/coffee"/);
  assert.equal(toolFrameMarkup("https://outside.invalid"), "");
});

test("sidebar updates keep the active tool frame connected and only switching tools replaces it", () => {
  const window = new JSDOM("<div id='app'></div>", { url: "https://studio.example" }).window;
  const app = window.document.querySelector("#app");
  const markup = (route, side) => `<div class="shell"><nav class="side">${side}</nav>
    <main id="main"><header>Studio</header><div id="main-content">${toolFrameMarkup(route)}</div></main>
    <nav class="bottomnav"></nav></div>`;

  updateStudioToolShell(app, markup("finance", "Expanded projects"), "finance", "light");
  const frame = app.querySelector("iframe");
  const panel = frame.parentElement;
  updateStudioToolShell(app, markup("finance", "Collapsed projects"), "finance", "dark");
  assert.equal(app.querySelector(".side").textContent, "Collapsed projects");
  assert.equal(app.querySelector("iframe"), frame);
  assert.equal(frame.parentElement, panel);
  updateStudioToolShell(app, markup("coffee", "Collapsed projects"), "coffee", "dark");
  assert.equal(frame.isConnected, false);
  assert.equal(app.querySelector("iframe").getAttribute("src"), "/coffee");
  window.close();
});

test("framing is denied by default, except Studio's Finance and Coffee pages on the same origin", async () => {
  const [global, ...exceptions] = await nextConfig.headers();
  assert.equal(global.headers.find(h => h.key === "X-Frame-Options").value, "DENY");
  assert.deepEqual(exceptions.map(item => item.source), ["/finance/:path*", "/coffee"]);
  for (const { headers } of exceptions) {
    assert.equal(headers.find(h => h.key === "X-Frame-Options").value, "SAMEORIGIN");
    assert.equal(headers.find(h => h.key === "Content-Security-Policy").value, "frame-ancestors 'self'");
  }
});
