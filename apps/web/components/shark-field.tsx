"use client";

import { useEffect, useRef } from "react";
import { GRID, palette, sharks, specks, type Shark } from "@/lib/shark-art";
import { cn } from "@/lib/utils";

// The Shark and Shark Dark background: four hammerheads made of character tiles.
// The character grid never moves. Each frame asks, for every cell, "which part of a shark is
// here now?", so the sharks swim through the grid the way real ASCII video does.
// They drift and sway on their own, and shy away from the pointer.
// Hidden (and idle) in every other theme: see .shark-field in globals.css.

const CELL_W = 6.058; // one cell in the original artwork
const CELL_H = 9.084;
const ART_H = GRID.rows * CELL_H;
const FPS = 24;
const MARGIN = 5; // extra cells to check around a shark, so it can move outside its box

// Movement, in artwork pixels (one cell is about 6 x 9).
const DRIFT = 5;
const TURN = 0.03; // radians
const TAIL_SWAY = 8;
const SHY = 20; // how far a shark backs away from the pointer
const SHY_RADIUS = 170;

type Point = { x: number; y: number };

const colorIndex = (letter: string) => {
  const code = letter.charCodeAt(0);
  return code >= 97 ? code - 97 : code - 65 + 26;
};

// For the dark theme: pale tiles that melted into white paper must melt into black instead,
// so flip each colour's lightness and keep its hue.
const nightPalette = palette.map((hex) => {
  const rgb = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const light = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11;
  const flipped = 238 - light * 0.88;
  return `rgb(${rgb.map((v) => Math.round(Math.min(255, Math.max(0, flipped + (v - light) * 1.15)))).join(" ")})`;
});

export function SharkField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paper = document.createElement("canvas"); // the faint grid, drawn once per resize
    const pointer: Point & { on: boolean } = { x: 0, y: 0, on: false };
    const away: Point[] = sharks.map(() => ({ x: 0, y: 0 }));
    let frame = 0;
    let last = 0;
    let cellW = 0; // device pixels, whole numbers so tiles stay crisp
    let cellH = 0;
    let tiles = palette;
    let ink = { dash: "", glyph: "", font: "" };

    function resize() {
      const ratio = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = canvas;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      if (!canvas.width || !canvas.height) return;

      const scale = Math.min(2, Math.max(0.8, Math.min(height / ART_H, width / 420)));
      cellW = Math.round(CELL_W * scale * ratio);
      cellH = Math.round(CELL_H * scale * ratio);

      const css = getComputedStyle(canvas);
      tiles = document.documentElement.classList.contains("shark-dark") ? nightPalette : palette;
      ink = { dash: css.getPropertyValue("--shark-dash"), glyph: css.getPropertyValue("--shark-glyph"), font: css.fontFamily };

      paper.width = canvas.width;
      paper.height = canvas.height;
      const p = paper.getContext("2d")!;
      p.fillStyle = css.getPropertyValue("--background");
      p.fillRect(0, 0, paper.width, paper.height);
      p.fillStyle = css.getPropertyValue("--shark-lines");
      for (let x = 0; x < paper.width; x += cellW) p.fillRect(x, 0, Math.ceil(ratio), paper.height);
      p.globalAlpha = 0.45;
      for (let y = 0; y < paper.height; y += cellH) p.fillRect(0, y, paper.width, Math.ceil(ratio));

      draw(last);
    }

    function draw(time: number) {
      const t = still ? 0 : time / 1000;
      const cols = canvas.width / cellW;
      const rows = canvas.height / cellH;
      ctx.drawImage(paper, 0, 0);

      ctx.fillStyle = ink.dash;
      const dashW = Math.max(1, Math.round(cellW * 0.42));
      const dashH = Math.max(1, Math.round(cellH * 0.1));
      for (const [i, [col, row]] of specks.entries()) {
        ctx.globalAlpha = still ? 0.65 : 0.45 + 0.35 * Math.sin(t * 0.9 + i * 2.4);
        const x = Math.round((col / GRID.cols) * cols);
        const y = Math.round((row / GRID.rows) * rows);
        ctx.fillRect(x * cellW + (cellW - dashW) / 2, y * cellH + (cellH - dashH) / 2, dashW, dashH);
      }
      ctx.globalAlpha = 1;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${cellH * 0.76}px ${ink.font}`;
      sharks.forEach((shark, i) => drawShark(shark, i, t, cols, rows));
    }

    function drawShark(shark: Shark, i: number, t: number, cols: number, rows: number) {
      const width = shark.glyphs[0].length;
      const height = shark.glyphs.length;
      // Spread the sharks over any screen shape, keeping their centres where the artwork has them.
      const left = Math.round(((shark.col + width / 2) / GRID.cols) * cols - width / 2);
      const top = Math.round(((shark.row + height / 2) / GRID.rows) * rows - height / 2);

      const turn = still ? 0 : TURN * Math.sin(t * 0.31 + i * 1.7);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const moveX = (still ? 0 : DRIFT * Math.sin(t * 0.37 + i * 2.1)) + away[i].x;
      const moveY = (still ? 0 : DRIFT * Math.sin(t * 0.29 + i * 1.3)) + away[i].y;

      const headX = (shark.head[0] - width / 2) * CELL_W;
      const headY = (shark.head[1] - height / 2) * CELL_H;
      const spineX = (shark.tail[0] - shark.head[0]) * CELL_W;
      const spineY = (shark.tail[1] - shark.head[1]) * CELL_H;
      const length = Math.hypot(spineX, spineY);

      for (let r = -MARGIN; r < height + MARGIN; r++) {
        for (let c = -MARGIN; c < width + MARGIN; c++) {
          // Undo this frame's movement to find the artwork cell that lands here.
          const px = (c + 0.5 - width / 2) * CELL_W - moveX;
          const py = (r + 0.5 - height / 2) * CELL_H - moveY;
          let x = px * cos + py * sin;
          let y = py * cos - px * sin;
          // A wave runs from head to tail and grows on the way, like a swimming fish.
          const along = Math.min(1.1, Math.max(0, ((x - headX) * spineX + (y - headY) * spineY) / length ** 2));
          const sway = still ? 0 : TAIL_SWAY * along * along * Math.sin(t * 1.5 - along * 3 + i * 1.9);
          x += (spineY / length) * sway;
          y -= (spineX / length) * sway;

          const artCol = Math.floor(x / CELL_W + width / 2);
          const artRow = Math.floor(y / CELL_H + height / 2);
          const glyph = shark.glyphs[artRow]?.[artCol];
          if (!glyph || glyph === " ") continue;
          drawCell(glyph, tiles[colorIndex(shark.colors[artRow][artCol])], left + c, top + r);
        }
      }
    }

    function drawCell(glyph: string, color: string, col: number, row: number) {
      const x = col * cellW;
      const y = row * cellH;
      const midX = x + cellW / 2;
      const midY = y + cellH / 2;
      ctx.fillStyle = color;
      if (glyph === "*") {
        ctx.beginPath();
        ctx.arc(midX, midY, cellW * 0.17, 0, Math.PI * 2);
        ctx.fill();
      } else if (glyph === "o") {
        ctx.fillText("o", midX, midY);
      } else {
        const gap = Math.max(1, Math.round(cellW * 0.12));
        ctx.fillRect(x + gap, y + gap, cellW - gap, cellH - gap);
        ctx.fillStyle = ink.glyph;
        ctx.fillText(glyph, midX + gap / 2, midY + gap / 2);
      }
    }

    // Ease every shark towards (or back from) its spot away from the pointer.
    function shy() {
      const box = canvas.getBoundingClientRect();
      const toArt = (CELL_W * (window.devicePixelRatio || 1)) / cellW;
      sharks.forEach((shark, i) => {
        const centreX = ((shark.col + shark.glyphs[0].length / 2) / GRID.cols) * box.width;
        const centreY = ((shark.row + shark.glyphs.length / 2) / GRID.rows) * box.height;
        const dx = (centreX - (pointer.x - box.left)) * toArt;
        const dy = (centreY - (pointer.y - box.top)) * toArt;
        const distance = Math.hypot(dx, dy) || 1;
        const push = pointer.on ? SHY * Math.max(0, 1 - distance / SHY_RADIUS) : 0;
        away[i].x += ((dx / distance) * push - away[i].x) * 0.07;
        away[i].y += ((dy / distance) * push - away[i].y) * 0.07;
      });
    }

    function loop(time: number) {
      frame = requestAnimationFrame(loop);
      if (!canvas.width || !cellW || time - last < 1000 / FPS) return; // hidden, or not measured yet
      last = time;
      shy();
      draw(time);
    }

    function onMove(event: PointerEvent) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.on = true;
    }
    const onLeave = () => (pointer.on = false);

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    // Switching between Shark and Shark Dark changes colours but not size.
    const themeWatcher = new MutationObserver(resize);
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    if (!still) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      themeWatcher.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div aria-hidden className={cn("shark-field pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <canvas ref={ref} className="absolute inset-0 size-full font-mono" />
      <div className="shark-veil absolute inset-0" />
    </div>
  );
}
