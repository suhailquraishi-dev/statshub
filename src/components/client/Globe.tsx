"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Team } from "@/lib/data/types";
import { TeamLogo } from "@/components/TeamLogo";
import { PlayerAvatar } from "./PlayerAvatar";
import { landDots, oceanDots } from "@/lib/geo/land";
import { Chevron } from "@/components/Chevron";
import type { Highlight } from "@/lib/server/highlights";

const RAD = Math.PI / 180;
/** Resting view: over the middle of the United States. */
const HOME_LON = -96;
const SWAY = 13; // degrees either side of the resting longitude
const SWAY_SECONDS = 46;

/** Orthographic projection of a point on the unit sphere, for a globe centred on (lon0, lat0). z > 0 faces the viewer. */
function project(lon: number, lat: number, lon0: number, lat0: number) {
  const l = (lon - lon0) * RAD, p = lat * RAD, p0 = lat0 * RAD;
  const cp = Math.cos(p), sp = Math.sin(p), c0 = Math.cos(p0), s0 = Math.sin(p0), cl = Math.cos(l);
  return { x: cp * Math.sin(l), y: c0 * sp - s0 * cp * cl, z: s0 * sp + c0 * cp * cl };
}

/**
 * League globe: a slowly swaying dotted globe with a numbered marker at each highlight's home city and a
 * callout for each one beside it. Drag to turn it. The callouts are ordinary links, so the section reads
 * and works without the canvas (which is decorative), and the motion can be paused.
 */
export function LeagueGlobe({ items }: { items: Highlight[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const [paused, setPaused] = useState(false);
  // The callout under the pointer or with focus; otherwise the one whose turn it is (they take turns).
  const [held, setHeld] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const [cycling, setCycling] = useState(false);
  const live = useRef({ paused: false, active: null as string | null });

  // West of the middle goes to the left column, east to the right; north to south within a column.
  const { left, right, order } = useMemo(() => {
    const byLon = [...items].sort((a, b) => a.lon - b.lon);
    const half = Math.ceil(byLon.length / 2);
    const col = (list: Highlight[]) => [...list].sort((a, b) => b.lat - a.lat);
    const l = col(byLon.slice(0, half)), r = col(byLon.slice(half));
    return { left: l, right: r, order: [...l, ...r] };
  }, [items]);
  const active = held ?? (cycling ? order[turn % Math.max(1, order.length)]?.id ?? null : null);
  live.current = { paused, active };
  const setActive = setHeld;

  // Each callout is picked out in turn, unless the reader paused the motion or asked for less of it.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (paused || reduce || held || order.length < 2) { setCycling(!paused && !reduce && order.length > 0); return; }
    setCycling(true);
    const id = window.setInterval(() => { if (!document.hidden) setTurn((t) => t + 1); }, 4200);
    return () => window.clearInterval(id);
  }, [paused, held, order.length]);

  useEffect(() => {
    const cv = canvas.current, st = stage.current;
    if (!cv || !st) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dots = landDots(1.25);
    const sea = oceanDots(2600);
    // Club logos for the markers; each one that arrives asks for a fresh frame.
    const logos = new Map<string, HTMLImageElement>();
    for (const it of order) {
      if (!it.team.logoUrl || logos.has(it.team.id)) continue;
      const im = new Image(); im.decoding = "async"; im.src = it.team.logoUrl;
      im.onload = () => st.dispatchEvent(new Event("fp-globe-wake"));
      logos.set(it.team.id, im);
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const css = getComputedStyle(st);
    const navy = css.getPropertyValue("--globe-ink").trim() || "#112B50";
    const action = css.getPropertyValue("--globe-action").trim() || "#1746A2";

    let homeLat = 24, lon0 = HOME_LON, lat0 = homeLat, size = 0, R = 0, cx = 0, cy = 0, started = false;
    let off = { x: 0, y: 0 };
    let anchors: { x: number; y: number }[] = [];
    let wide = false, visible = true, raf = 0, last = performance.now(), clock = 0, idleAt = 0;
    let drag: { x: number; y: number; id: number } | null = null;

    const measure = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth, h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = st.getBoundingClientRect(), c = cv.getBoundingClientRect();
      off = { x: c.left - s.left, y: c.top - s.top };
      wide = window.matchMedia("(min-width: 1000px)").matches;
      size = w; cx = w / 2;
      if (wide) {
        // The whole globe, centred in the gap between the two columns of callouts.
        const l = st.querySelector(".fp-globe__col--left")?.getBoundingClientRect();
        const r = st.querySelector(".fp-globe__col--right")?.getBoundingClientRect();
        const gap = l && r ? r.left - l.right : w * 0.4;
        // It may run a little under the cards' inner edges; the cards sit on top.
        R = Math.max(220, Math.min(gap / 2 + 60, h * 0.45)); cy = h * 0.48; homeLat = 32;
      } else {
        // A window onto the globe, close in on the United States.
        R = w * 0.86; cy = h * 0.5; homeLat = 37;
      }
      if (!started) { lat0 = homeLat; started = true; }
      anchors = cards.current.map((el) => {
        if (!el) return { x: 0, y: 0 };
        const r = el.getBoundingClientRect();
        const onLeft = r.left + r.width / 2 < c.left + c.width / 2;
        return { x: (onLeft ? r.right : r.left) - s.left, y: r.top + r.height / 2 - s.top };
      });
      draw();
    };

    const draw = () => {
      const h = cv.clientHeight;
      ctx.clearRect(0, 0, size, h);
      // Ground shadow (wide screens, where the whole globe shows), then the ball: lit from the upper left.
      if (wide) {
        const sh = ctx.createRadialGradient(cx, cy + R * 1.06, 0, cx, cy + R * 1.06, R * 0.8);
        sh.addColorStop(0, "rgba(17,43,80,0.16)"); sh.addColorStop(1, "rgba(17,43,80,0)");
        ctx.save(); ctx.translate(cx, cy + R * 1.06); ctx.scale(1, 0.12); ctx.translate(-cx, -(cy + R * 1.06));
        ctx.beginPath(); ctx.arc(cx, cy + R * 1.06, R * 0.8, 0, Math.PI * 2); ctx.fillStyle = sh; ctx.fill(); ctx.restore();
      }
      const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.05, cx, cy, R);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.65, "#f7f9fc"); g.addColorStop(0.92, "#e9eef5"); g.addColorStop(1, "#dce3ec");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(17,43,80,0.10)"; ctx.stroke();
      // Ocean: an even, faint grid of dots over the whole sphere.
      ctx.fillStyle = navy;
      for (const [lo, la] of sea) {
        const q = project(lo, la, lon0, lat0);
        if (q.z <= 0.05) continue;
        const y = cy - q.y * R;
        if (y > h + 2) continue;
        ctx.globalAlpha = 0.05 + 0.08 * q.z;
        ctx.fillRect(cx + q.x * R - 0.6, y - 0.6, 1.2, 1.2);
      }
      // Land: denser, darker dots, fading toward the rim.
      const dr = Math.max(0.9, R / 260);
      for (const [lo, la] of dots) {
        const q = project(lo, la, lon0, lat0);
        if (q.z <= 0.02) continue;
        const y = cy - q.y * R;
        if (y > h + 2) continue;
        ctx.globalAlpha = 0.18 + 0.62 * q.z * q.z;
        ctx.beginPath(); ctx.arc(cx + q.x * R, y, dr * (0.55 + 0.45 * q.z), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Markers and their leader lines; the active one is drawn last so it sits on top.
      const pulse = reduce.matches ? 0 : (Math.sin(clock * 2.2) + 1) / 2;
      const idx = order.map((_, i) => i).sort((a, b) => Number(live.current.active === order[a].id) - Number(live.current.active === order[b].id));
      // True screen spots, then nudge apart any markers that would overlap (East Coast clubs sit close).
      const spots = order.map((it) => {
        const q = project(it.lon, it.lat, lon0, lat0);
        return { tx: cx + q.x * R, ty: cy - q.y * R, x: cx + q.x * R, y: cy - q.y * R, z: q.z };
      });
      const minD = wide ? 34 : 25;
      for (let pass = 0; pass < 12; pass++) {
        for (let a = 0; a < spots.length; a++) for (let b = a + 1; b < spots.length; b++) {
          const A = spots[a], B = spots[b];
          if (A.z <= 0.08 || B.z <= 0.08) continue;
          let dx = B.x - A.x, dy = B.y - A.y; let d = Math.hypot(dx, dy);
          if (d >= minD) continue;
          if (d < 0.01) { dx = 1; dy = 0; d = 1; }
          const push = (minD - d) / 2;
          A.x -= (dx / d) * push; A.y -= (dy / d) * push; B.x += (dx / d) * push; B.y += (dy / d) * push;
        }
      }
      idx.forEach((i) => {
        const it = order[i];
        const sp = spots[i];
        const x = sp.x, y = sp.y;
        const q = { z: sp.z };
        const shown = q.z > 0.08 && y < h - 4 && y > 4 && x > 4 && x < size - 4;
        if (shown && Math.hypot(sp.tx - x, sp.ty - y) > 3) {
          // A marker moved off its city keeps a short tick and a pin dot at the true spot.
          ctx.beginPath(); ctx.moveTo(sp.tx, sp.ty); ctx.lineTo(x, y); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(17,43,80,0.35)"; ctx.stroke();
          ctx.beginPath(); ctx.arc(sp.tx, sp.ty, 2, 0, Math.PI * 2); ctx.fillStyle = navy; ctx.fill();
        }
        const on = live.current.active === it.id;
        const a = anchors[i];
        if (shown && wide && a) {
          // A gentle curve from the callout's edge to its marker (the canvas spans the whole stage here).
          const ax = a.x - off.x, ay = a.y - off.y;
          const bend = (x - ax) * 0.5;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.bezierCurveTo(ax + bend, ay, x - bend * 0.3, y, x, y);
          ctx.lineWidth = on ? 1.5 : 1; ctx.strokeStyle = on ? action : "rgba(83,97,116,0.38)"; ctx.stroke();
          ctx.beginPath(); ctx.arc(ax, ay, on ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fillStyle = on ? action : "rgba(83,97,116,0.6)"; ctx.fill();
        }
        if (!shown) return;
        const logo = logos.get(it.team.id);
        if (wide) {
          // Wide screens: a white disc with the club's logo; the active one gets a blue ring and a slow pulse.
          const r = on ? 17 : 14;
          if (on && pulse) {
            ctx.beginPath(); ctx.arc(x, y, r + 4 + pulse * 8, 0, Math.PI * 2);
            ctx.globalAlpha = 0.18 * (1 - pulse); ctx.fillStyle = action; ctx.fill(); ctx.globalAlpha = 1;
          }
          ctx.save(); ctx.shadowColor = "rgba(17,43,80,0.28)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.restore();
          ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? action : "rgba(17,43,80,0.14)"; ctx.stroke();
          if (logo?.complete && logo.naturalWidth) { const k = r * 1.35; ctx.drawImage(logo, x - k / 2, y - k / 2, k, k); }
          else { ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fillStyle = it.team.colors[0]; ctx.fill(); }
          return;
        }
        // Narrow screens: no lines, so the marker carries the callout's number.
        const r = on ? 12 : 10;
        ctx.save(); ctx.shadowColor = "rgba(17,43,80,0.25)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = on ? action : "#fff"; ctx.fill(); ctx.restore();
        ctx.lineWidth = 1.5; ctx.strokeStyle = on ? action : navy; ctx.stroke();
        ctx.fillStyle = on ? "#fff" : navy; ctx.font = `700 ${on ? 12 : 11}px system-ui, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), x, y + 0.5);
      });
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const moving = !live.current.paused && !reduce.matches && !drag && now > idleAt;
      if (moving) {
        clock += dt;
        // Ease toward a slow sway around the resting view, so a spun globe drifts home.
        const target = HOME_LON + SWAY * Math.sin((clock / SWAY_SECONDS) * Math.PI * 2);
        const d = ((target - lon0 + 540) % 360) - 180;
        lon0 += d * Math.min(1, dt * 0.6);
        lat0 += (homeLat - lat0) * Math.min(1, dt * 0.6);
      }
      draw();
      if (visible && !document.hidden && (moving || drag || now <= idleAt)) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture(e.pointerId); cv.dataset.drag = "on"; wake(); };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const k = 180 / (Math.PI * R);
      lon0 -= (e.clientX - drag.x) * k;
      lat0 = Math.max(-20, Math.min(72, lat0 + (e.clientY - drag.y) * k));
      drag = { ...drag, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) { drag = null; delete cv.dataset.drag; idleAt = performance.now() + 3500; wake(); } };

    const ro = new ResizeObserver(measure); ro.observe(st);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); }); io.observe(st);
    const onVis = () => wake();
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    document.addEventListener("visibilitychange", onVis);
    st.addEventListener("fp-globe-wake", wake);
    measure(); wake();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", onVis);
      st.removeEventListener("fp-globe-wake", wake);
    };
  }, [order]);

  // A state change (pause, highlighted callout) needs one more frame even when the globe is still.
  useEffect(() => { stage.current?.dispatchEvent(new Event("fp-globe-wake")); }, [paused, active]);

  if (items.length === 0) return null;
  const cta = (href: string) => (href.includes("/discussions/") ? "Join discussion" : href.includes("/matchups/") ? "Compare teams" : "Team page");
  const card = (it: Highlight) => {
    const i = order.indexOf(it);
    const props = {
      className: `fp-globe__card${it.story ? " fp-globe__card--story" : ""}${active === it.id ? " is-active" : ""}`,
      ref: (el: HTMLAnchorElement | null) => { cards.current[i] = el; },
      onPointerEnter: () => setActive(it.id), onPointerLeave: () => setActive(null),
      onFocus: () => setActive(it.id), onBlur: () => setActive(null),
    };
    const n = <span className="fp-globe__n" aria-hidden="true">{i + 1}</span>;
    if (it.story) {
      return (
        <li key={it.id}>
          <a href={it.href} {...props}>
            {n}
            <span className="fp-globe__thumb">
              {/* eslint-disable-next-line @next/next/no-img-element -- the story's own photo on the EssentiallySports image host */}
              {it.story.photo ? <img src={it.story.photo} alt="" width={96} height={72} loading="lazy" decoding="async" /> : null}
              <TeamLogo team={it.team} size="xs" />
            </span>
            <span className="fp-globe__body">
              <span className="fp-globe__kind">{it.team.name}{it.story.ago ? ` · ${it.story.ago}` : ""}</span>
              <span className="fp-globe__text">{it.text}</span>
              <span className="fp-globe__src">EssentiallySports <Chevron /></span>
            </span>
          </a>
        </li>
      );
    }
    return (
      <li key={it.id}>
        <Link href={it.href} {...props}>
          {n}
          {it.imageUrl
            ? <span className="fp-globe__thumb fp-globe__thumb--face"><PlayerAvatar imageUrl={it.imageUrl} team={it.team as Team} size="md" /><TeamLogo team={it.team} size="xs" /></span>
            : <span className="fp-globe__thumb fp-globe__thumb--logo"><TeamLogo team={it.team} size="md" /></span>}
          <span className="fp-globe__body">
            <span className="fp-globe__kind">{it.kind} · {it.team.city}</span>
            <span className="fp-globe__text">{it.text}</span>
            <span className="fp-globe__src">{cta(it.href)} <Chevron /></span>
          </span>
        </Link>
      </li>
    );
  };
  return (
    <div className="fp-globe" ref={stage}>
      <ul className="fp-globe__col fp-globe__col--left">{left.map(card)}</ul>
      <div className="fp-globe__ball">
        <canvas ref={canvas} className="fp-globe__canvas" aria-hidden="true" />
        <button type="button" className="fp-globe__pause" onClick={() => setPaused((v) => !v)}>
          {paused ? "Play" : "Pause"}<span className="sr-only"> the globe&apos;s movement</span>
        </button>
      </div>
      <ul className="fp-globe__col fp-globe__col--right">{right.map(card)}</ul>
    </div>
  );
}
