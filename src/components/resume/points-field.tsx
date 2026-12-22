"use client";

import { useState } from "react";

const clean = (text: string) => text.split("\n").filter((l) => l.trim().length > 0);

/** Bullet points, one per line. Keeps the empty line being typed, so Enter starts a new point. */
export function PointsField({
  points,
  onChange,
  placeholder,
  label,
  className,
}: {
  points: string[];
  onChange: (points: string[]) => void;
  placeholder: string;
  label: string;
  className: string;
}) {
  const [text, setText] = useState(points.join("\n"));
  // Changed from outside (upload, sync, AI rewrite): show the new points.
  const outside = clean(points.join("\n")).join("\n");
  const shown = clean(text).join("\n") === outside ? text : outside;
  const rows = shown.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 58)), 0);
  return (
    <textarea
      aria-label={label}
      rows={Math.min(18, Math.max(4, rows + 1))}
      placeholder={placeholder}
      value={shown}
      onChange={(e) => {
        setText(e.target.value);
        onChange(clean(e.target.value));
      }}
      className={className}
    />
  );
}
