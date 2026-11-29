"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { cellAt, type Chart, type Sheet } from "@/lib/sheet/model";
import { toNumber, type Value } from "@/lib/sheet/formula";

/** Categorical colours in their fixed, validated order. */
const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300"];
const MAX_SERIES = 4;
const MAX_POINTS = 30;
const MAX_SLICES = 6;
const W = 360;
const H = 200;
const PAD = { l: 40, r: 8, t: 8, b: 28 };

const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const short = (s: string) => (s.length > 10 ? `${s.slice(0, 9)}…` : s);

/**
 * The first column of the range holds labels and each following numeric column is
 * a series. A first row without numbers is read as the series names.
 */
function readData(sheet: Sheet, chart: Chart, valueAt: (r: number, c: number) => Value) {
  const { r1, c1, r2, c2 } = chart.range;
  const num = (r: number, c: number) => {
    const v = valueAt(r, c);
    return typeof v === "number" ? v : typeof v === "string" ? toNumber(v) : null;
  };
  const single = c1 === c2;
  const firstValue = single ? c1 : c1 + 1;
  const cols = Array.from({ length: c2 - firstValue + 1 }, (_, i) => firstValue + i);
  const headed = r2 > r1 && cols.every((c) => num(r1, c) === null);
  const rows = Array.from({ length: r2 - r1 + 1 }, (_, i) => r1 + i)
    .slice(headed ? 1 : 0)
    .filter((r) => cols.some((c) => num(r, c) !== null))
    .slice(0, MAX_POINTS);
  return {
    labels: rows.map((r) => (single ? `Row ${r + 1}` : String(cellAt(sheet, r, c1)?.v ?? ""))),
    series: cols
      .filter((c) => rows.some((r) => num(r, c) !== null))
      .slice(0, MAX_SERIES)
      .map((c, i) => ({
        name: headed ? String(cellAt(sheet, r1, c)?.v ?? `Series ${i + 1}`) : `Series ${i + 1}`,
        values: rows.map((r) => num(r, c) ?? 0),
        color: SERIES[i],
      })),
  };
}

type Data = ReturnType<typeof readData>;

function Axes({ data, type }: { data: Data; type: "bar" | "line" }) {
  const all = data.series.flatMap((s) => s.values);
  const max = Math.max(0, ...all);
  const min = Math.min(0, ...all);
  const span = max - min || 1;
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + ((max - v) / span) * innerH;
  const slot = innerW / data.labels.length;
  const x = (i: number) => PAD.l + slot * (i + 0.5);
  const every = Math.ceil(data.labels.length / 6);
  const bar = Math.max(1, Math.min(24, (slot - 6) / data.series.length - 2));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${type === "bar" ? "Column" : "Line"} chart`} className="w-full">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const v = min + span * t;
        return (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="#e1e0d9" strokeWidth={1} />
            <text x={PAD.l - 5} y={y(v) + 3} textAnchor="end" fontSize={9} fill="#898781">
              {Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v)}
            </text>
          </g>
        );
      })}
      <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="#c3c2b7" />
      {data.labels.map((label, i) =>
        i % every ? null : (
          <text key={i} x={x(i)} y={H - PAD.b + 14} textAnchor="middle" fontSize={9} fill="#52514e">
            {short(label)}
          </text>
        ),
      )}
      {data.series.map((s, si) =>
        type === "bar" ? (
          s.values.map((v, i) => {
            const width = data.series.length * (bar + 2) - 2;
            const left = x(i) - width / 2 + si * (bar + 2);
            const h = Math.abs(y(v) - y(0));
            const round = Math.min(4, bar / 2, h);
            // Rounded at the data end, square at the baseline.
            const dir = v >= 0 ? 1 : -1;
            const d = `M${left},${y(0)} V${y(v) + dir * round} Q${left},${y(v)} ${left + round},${y(v)} H${left + bar - round} Q${left + bar},${y(v)} ${left + bar},${y(v) + dir * round} V${y(0)} Z`;
            return (
              <path key={`${si}-${i}`} d={d} fill={s.color} className="hover:opacity-80">
                <title>{`${data.labels[i]} · ${s.name}: ${fmt(v)}`}</title>
              </path>
            );
          })
        ) : (
          <g key={si}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={s.color} stroke="#ffffff" strokeWidth={2}>
                <title>{`${data.labels[i]} · ${s.name}: ${fmt(v)}`}</title>
              </circle>
            ))}
          </g>
        ),
      )}
    </svg>
  );
}

function slices(data: Data) {
  const points = data.labels
    .map((label, i) => ({ label, value: data.series[0].values[i] }))
    .filter((p) => p.value > 0);
  if (points.length <= MAX_SLICES) return points;
  const sorted = [...points].sort((a, b) => b.value - a.value);
  const rest = sorted.slice(MAX_SLICES - 1).reduce((s, p) => s + p.value, 0);
  return [...sorted.slice(0, MAX_SLICES - 1), { label: "Other", value: rest }];
}

function Pie({ data }: { data: Data }) {
  const parts = slices(data);
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="p-4 text-xs text-slate-500">A pie chart needs values above zero.</p>;
  const point = (t: number) => `${100 + 90 * Math.sin(t * 2 * Math.PI)},${100 - 90 * Math.cos(t * 2 * Math.PI)}`;
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 200 200" role="img" aria-label="Pie chart" className="w-36 shrink-0">
        {parts.map((p, i) => {
          const from = parts.slice(0, i).reduce((s, q) => s + q.value, 0) / total;
          const size = p.value / total;
          const label = <title>{`${p.label}: ${fmt(p.value)}`}</title>;
          return size > 0.9999 ? (
            <circle key={i} cx={100} cy={100} r={90} fill={SERIES[i]}>{label}</circle>
          ) : (
            <path key={i} d={`M100,100 L${point(from)} A90,90 0 ${size > 0.5 ? 1 : 0} 1 ${point(from + size)} Z`} fill={SERIES[i]} stroke="#ffffff" strokeWidth={2} className="hover:opacity-80">
              {label}
            </path>
          );
        })}
      </svg>
      <ul className="min-w-0 flex-1 space-y-1 text-[11px] text-[#52514e]">
        {parts.map((p, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: SERIES[i] }} />
            <span className="truncate">{p.label || "—"}</span>
            <span className="ml-auto font-semibold text-[#0b0b0b]">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  sheet: Sheet;
  valueAt: (r: number, c: number) => Value;
  onRemove: (id: string) => void;
  onRename: (id: string, title: string) => void;
}

/** The charts of a sheet, shown in a panel beside the grid. */
export function SheetCharts({ sheet, valueAt, onRemove, onRename }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <aside aria-label="Charts" className="flex max-h-72 shrink-0 gap-3 overflow-auto border-t border-slate-200 bg-slate-100 p-3 lg:max-h-none lg:w-[26rem] lg:flex-col lg:border-l lg:border-t-0 dark:border-slate-700 dark:bg-slate-800">
      {sheet.charts.map((chart) => {
        const data = readData(sheet, chart, valueAt);
        return (
          <figure key={chart.id} className="w-80 shrink-0 rounded-xl border border-slate-200 bg-white p-3 lg:w-full">
            <figcaption className="mb-2 flex items-center gap-2">
              <input
                key={chart.title}
                defaultValue={chart.title}
                aria-label="Chart title"
                maxLength={80}
                onFocus={() => setEditing(chart.id)}
                onBlur={(e) => {
                  setEditing(null);
                  if (e.target.value !== chart.title) onRename(chart.id, e.target.value);
                }}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className={`min-w-0 flex-1 rounded border bg-white px-1 text-xs font-bold text-[#0b0b0b] outline-none ${editing === chart.id ? "border-[#2a78d6]" : "border-transparent"}`}
              />
              <button type="button" aria-label="Remove chart" title="Remove chart" onClick={() => onRemove(chart.id)} className="cursor-pointer rounded p-1 text-slate-400 hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </figcaption>
            {!data.series.length || !data.labels.length ? (
              <p className="p-4 text-xs text-slate-500">The selected cells have no numbers to chart.</p>
            ) : chart.type === "pie" ? (
              <Pie data={data} />
            ) : (
              <>
                <Axes data={data} type={chart.type} />
                {data.series.length > 1 && (
                  <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#52514e]">
                    {data.series.map((s) => (
                      <li key={s.name} className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} /> {s.name}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </figure>
        );
      })}
    </aside>
  );
}
