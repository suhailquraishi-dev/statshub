/*! ES FanPulse embed loader. Turns
 *    <div class="fanpulse-embed" data-src="https://…/embed/poll/ID" data-height="460"></div>
 *  (or <a class="fanpulse-embed" href="https://…/fanpulse/verdicts/…">) into a lazy iframe.
 *  Space is reserved before the frame loads so the article never jumps, and the
 *  frame resizes itself. Resize messages are accepted only from the frame's origin.
 */
(function () {
  "use strict";
  if (window.__fanpulseEmbed) { window.__fanpulseEmbed.scan(); return; }
  var script = document.currentScript;
  var base = script && script.src ? new URL(script.src, location.href).origin : location.origin;
  var frames = {};
  var seq = 0;

  function toEmbedSrc(el) {
    var src = el.getAttribute("data-src");
    if (src) return new URL(src, base).toString();
    var href = el.getAttribute("href");
    if (!href) return null;
    var u = new URL(href, base);
    var m = u.pathname.match(/^\/fanpulse\/(?:verdicts|nfl\/discussions)\/([A-Za-z0-9_]+)/);
    if (m) return u.origin + "/embed/poll/" + m[1];
    m = u.pathname.match(/^\/fanpulse\/nfl\/matchups\/([A-Za-z0-9_-]+)/);
    if (m) return u.origin + "/embed/compare/" + m[1];
    return null;
  }

  function mount(el) {
    if (el.getAttribute("data-fanpulse-mounted")) return;
    var src = toEmbedSrc(el);
    if (!src) return;
    el.setAttribute("data-fanpulse-mounted", "1");
    var fid = "fp" + (++seq);
    var height = parseInt(el.getAttribute("data-height") || "460", 10);
    var url = new URL(src);
    url.searchParams.set("fid", fid);
    var iframe = document.createElement("iframe");
    iframe.src = url.toString();
    iframe.title = el.getAttribute("data-title") || el.textContent.trim() || "ES FanPulse poll";
    iframe.loading = "lazy";
    iframe.setAttribute("allow", "clipboard-write");
    iframe.style.cssText = "display:block;border:0;width:100%;max-width:100%;height:" + height + "px;color-scheme:normal";
    var holder = document.createElement("div");
    holder.className = "fanpulse-embed-holder";
    holder.style.cssText = "min-height:" + height + "px;margin:16px 0";
    holder.appendChild(iframe);
    el.replaceWith(holder);
    frames[fid] = { iframe: iframe, origin: url.origin };
  }

  function scan() {
    var nodes = document.querySelectorAll(".fanpulse-embed");
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
    // iframes pasted directly (oEmbed html): track them for resizing too.
    var direct = document.querySelectorAll("iframe.fanpulse-embed-frame:not([data-fid])");
    for (var j = 0; j < direct.length; j++) {
      var f = direct[j];
      var u2 = new URL(f.src);
      var id = "fp" + (++seq);
      u2.searchParams.set("fid", id);
      f.setAttribute("data-fid", id);
      f.src = u2.toString();
      frames[id] = { iframe: f, origin: u2.origin };
    }
  }

  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.type !== "fanpulse:resize" || typeof d.height !== "number") return;
    var f = frames[d.fid];
    // Only the frame we created, from its own origin, may resize it.
    if (!f || e.origin !== f.origin || e.source !== f.iframe.contentWindow) return;
    var h = Math.max(160, Math.min(Math.round(d.height), 4000));
    f.iframe.style.height = h + "px";
    if (f.iframe.parentElement && f.iframe.parentElement.className === "fanpulse-embed-holder") f.iframe.parentElement.style.minHeight = h + "px";
  });

  window.__fanpulseEmbed = { scan: scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan); else scan();
})();
