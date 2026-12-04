"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Team } from "@/lib/data/types";
import { TeamLogo } from "@/components/TeamLogo";
import { PlayerAvatar } from "./PlayerAvatar";
import { landDots } from "@/lib/geo/land";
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
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const ends = useRef<(SVGCircleElement | null)[]>([]);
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
    const dots = landDots(1.7);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const css = getComputedStyle(st);
    const ink = css.getPropertyValue("--globe-ink").trim() || "#182230";
    const line = css.getPropertyValue("--globe-line").trim() || "#8a97a8";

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
        // A large globe behind the callouts: its top sits in view and it runs off the bottom of the stage.
        R = Math.min(w * 0.36, 470); cy = R + 8; homeLat = 22;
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
      // Sphere: a pale ball with a soft shaded edge.
      // A faint halo outside the rim, then the ball itself: lit from the upper left, darker at the edge.
      const halo = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.07);
      halo.addColorStop(0, "rgba(17,43,80,0.10)"); halo.addColorStop(1, "rgba(17,43,80,0)");
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.07, 0, Math.PI * 2); ctx.fillStyle = halo; ctx.fill();
      const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.5, R * 0.05, cx, cy, R);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.7, "#f6f8fa"); g.addColorStop(0.93, "#e6ebf1"); g.addColorStop(1, "#d3dbe5");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      // Land as dots, fading toward the rim.
      ctx.fillStyle = ink;
      for (const [lo, la] of dots) {
        const q = project(lo, la, lon0, lat0);
        if (q.z <= 0.02) continue;
        const y = cy - q.y * R;
        if (y > h + 2) continue;
        ctx.globalAlpha = 0.12 + 0.6 * q.z * q.z;
        const r = (0.5 + 0.7 * q.z) * (R / 300);
        ctx.beginPath(); ctx.arc(cx + q.x * R, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Markers and their leader lines.
      const pulse = reduce.matches ? 0 : (Math.sin(clock * 2.2) + 1) / 2;
      const idx = order.map((_, i) => i).sort((a, b) => Number(live.current.active === order[a].id) - Number(live.current.active === order[b].id));
      idx.forEach((i) => {
        const it = order[i];
        const q = project(it.lon, it.lat, lon0, lat0);
        const x = cx + q.x * R, y = cy - q.y * R;
        const shown = q.z > 0.08 && y < h - 4 && y > 4 && x > 4 && x < size - 4;
        const on = live.current.active === it.id;
        const ln = lines.current[i], end = ends.current[i];
        if (ln && end) {
          const a = anchors[i];
          if (shown && wide && a) {
            // A gentle curve from the callout's edge to its marker.
            const mx = off.x + x, my = off.y + y;
            const bend = (mx - a.x) * 0.45;
            ln.setAttribute("d", `M${a.x},${a.y} C${a.x + bend},${a.y} ${mx - bend * 0.4},${my} ${mx},${my}`);
            end.setAttribute("cx", String(a.x)); end.setAttribute("cy", String(a.y));
            ln.style.opacity = end.style.opacity = on ? "1" : "0.5";
            ln.style.stroke = end.style.fill = on ? ink : line;
            ln.style.strokeWidth = on ? "1.5" : "1";
          } else ln.style.opacity = end.style.opacity = "0";
        }
        if (!shown) return;
        const color = it.team.colors[0];
        if (wide) {
          // Wide screens: a team-coloured dot; the line shows which callout it belongs to.
          const r = on ? 7 : 5.5;
          ctx.beginPath(); ctx.arc(x, y, r + 5 + (on ? pulse * 7 : 0), 0, Math.PI * 2);
          ctx.globalAlpha = on ? 0.22 * (1 - pulse * 0.5) : 0.14; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
          return;
        }
        // Narrow screens: no lines, so the marker carries the callout's number.
        const r = on ? 11 : 9;
        ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2);
        ctx.globalAlpha = 0.16; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
        ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = color; ctx.stroke();
        ctx.fillStyle = ink; ctx.font = `700 ${on ? 12 : 11}px system-ui, sans-serif`;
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
  const card = (it: Highlight) => {
    const i = order.indexOf(it);
    return (
      <li key={it.id}>
        <Link
          href={it.href}
          className={`fp-globe__card${active === it.id ? " is-active" : ""}`}
          ref={(el) => { cards.current[i] = el; }}
          onPointerEnter={() => setActive(it.id)} onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(it.id)} onBlur={() => setActive(null)}
        >
          <span className="fp-globe__n" aria-hidden="true">{i + 1}</span>
          {it.imageUrl
            ? <span className="fp-globe__face"><PlayerAvatar imageUrl={it.imageUrl} team={it.team as Team} size="sm" /><TeamLogo team={it.team} size="xs" /></span>
            : <TeamLogo team={it.team} size="sm" />}
          <span className="fp-globe__body">
            <span className="fp-globe__kind">{it.kind} · {it.team.city}</span>
            <span className="fp-globe__text">{it.text}</span>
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
      <svg className="fp-globe__lines" aria-hidden="true">
        {order.map((it, i) => <g key={it.id}><path ref={(el) => { lines.current[i] = el; }} /><circle r="3" ref={(el) => { ends.current[i] = el; }} /></g>)}
      </svg>
    </div>
  );
}
