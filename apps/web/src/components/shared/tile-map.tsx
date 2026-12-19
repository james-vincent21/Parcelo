"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type MapPin = {
  lat: number;
  lng: number;
  label: string;
  /** pickup: navy, drop: brand red, rider: green. */
  kind: "pickup" | "drop" | "rider";
};

const TILE = 256;
const MAX_ZOOM = 16;
const MIN_ZOOM = 3;

/** Web Mercator: degrees to world pixels at a zoom level. */
function project(lat: number, lng: number, zoom: number) {
  const size = TILE * 2 ** zoom;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

/** Metres one pixel covers at this latitude and zoom. */
const metresPerPixel = (lat: number, zoom: number) =>
  (156_543.034 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

const PIN = {
  pickup: "bg-navy-900 text-white",
  drop: "bg-brand-600 text-white",
  rider: "bg-emerald-500 text-white",
} as const;

/**
 * A small map from OpenStreetMap tiles (no Google, no API key) with our own
 * pins placed exactly, and optionally the search area as a circle around the
 * first pin. Zooms so every pin fits.
 */
export function TileMap({
  pins,
  radiusKm,
  className,
  height = 220,
}: {
  pins: MapPin[];
  /** Draw this radius around the first pin (the pickup). */
  radiusKm?: number;
  className?: string;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry!.contentRect.width)),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const valid = pins.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  const centre = valid[0];

  let content = null;
  if (width > 0 && centre) {
    const pad = 40;
    // The biggest zoom where every pin (and the area circle) fits.
    let zoom = MAX_ZOOM;
    for (; zoom > MIN_ZOOM; zoom--) {
      const points = valid.map((p) => project(p.lat, p.lng, zoom));
      const r = radiusKm ? (radiusKm * 1000) / metresPerPixel(centre.lat, zoom) : 0;
      const c = points[0]!;
      const xs = [...points.map((p) => p.x), c.x - r, c.x + r];
      const ys = [...points.map((p) => p.y), c.y - r, c.y + r];
      if (
        Math.max(...xs) - Math.min(...xs) <= width - pad * 2 &&
        Math.max(...ys) - Math.min(...ys) <= height - pad * 2
      )
        break;
    }
    const points = valid.map((p) => project(p.lat, p.lng, zoom));
    const cx = (Math.max(...points.map((p) => p.x)) + Math.min(...points.map((p) => p.x))) / 2;
    const cy = (Math.max(...points.map((p) => p.y)) + Math.min(...points.map((p) => p.y))) / 2;
    const left = cx - width / 2;
    const top = cy - height / 2;
    const tiles: { x: number; y: number }[] = [];
    const count = 2 ** zoom;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
        if (ty >= 0 && ty < count) tiles.push({ x: tx, y: ty });
      }
    }
    const radiusPx = radiusKm ? (radiusKm * 1000) / metresPerPixel(centre.lat, zoom) : 0;
    const first = points[0]!;

    content = (
      <>
        {tiles.map(({ x, y }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${zoom}/${x}/${y}`}
            src={`https://tile.openstreetmap.org/${zoom}/${((x % count) + count) % count}/${y}.png`}
            alt=""
            width={TILE}
            height={TILE}
            draggable={false}
            className="absolute max-w-none select-none"
            style={{ left: x * TILE - left, top: y * TILE - top }}
          />
        ))}
        {radiusPx > 0 && (
          <span
            aria-hidden="true"
            className="absolute rounded-full border-2 border-dashed border-navy-900/50 bg-navy-900/8"
            style={{
              left: first.x - left - radiusPx,
              top: first.y - top - radiusPx,
              width: radiusPx * 2,
              height: radiusPx * 2,
            }}
          />
        )}
        {valid.map((pin, i) => (
          <span
            key={`${pin.kind}-${i}`}
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{ left: points[i]!.x - left, top: points[i]!.y - top }}
          >
            <span
              className={cn(
                "block rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap shadow-md ring-2 ring-white",
                PIN[pin.kind],
              )}
            >
              {pin.label}
            </span>
            <span className={cn("mx-auto block h-2 w-0.5", PIN[pin.kind])} />
          </span>
        ))}
      </>
    );
  }

  return (
    <div
      ref={box}
      role="img"
      aria-label={`Map: ${valid.map((p) => p.label).join(", ")}`}
      className={cn(
        "relative isolate overflow-hidden rounded-2xl bg-cool-grey ring-1 ring-navy-900/10",
        className,
      )}
      style={{ height }}
    >
      {content}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute right-1 bottom-1 rounded bg-white/85 px-1.5 text-[10px] text-navy-900/70"
      >
        © OpenStreetMap
      </a>
    </div>
  );
}
