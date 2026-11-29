/**
 * A small formula engine: arithmetic, comparisons, text joining, cell ranges and
 * common functions. Nothing is passed to eval. The grammar mirrors the backend
 * check used for Excel export (student-tracker/tracker-formula.ts).
 */
import { columnLetter } from "../utils/grid";

export type Value = number | string | boolean;

class FormulaError extends Error {}
const fail = (code: string): never => {
  throw new FormulaError(code);
};

const TOKEN =
  /\s*(?:("(?:[^"]|"")*")|(\$?[A-Z]{1,2}\$?[1-9]\d{0,3}(?![A-Z0-9_(]))|(\d+(?:\.\d+)?|\.\d+)|([A-Z]+)|(<>|<=|>=|[-+*/^&=<>%(),:]))/iy;

type Kind = "str" | "ref" | "num" | "name" | "op";
interface Token {
  kind: Kind;
  text: string;
}
const KINDS: Kind[] = ["str", "ref", "num", "name", "op"];

function tokenize(source: string): Token[] {
  const out: Token[] = [];
  const text = source.trimEnd();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const match = TOKEN.exec(text) ?? fail("#ERROR!");
    const i = match.slice(1).findIndex((g) => g !== undefined);
    const raw = match[i + 1];
    out.push({ kind: KINDS[i], text: KINDS[i] === "str" ? raw : raw.toUpperCase() });
  }
  return out;
}

export function columnIndex(letters: string): number {
  return [...letters.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

const REF = /^(\$?)([A-Z]{1,2})(\$?)(\d+)$/i;
export function parseRef(ref: string) {
  const m = REF.exec(ref) ?? fail("#REF!");
  return { c: columnIndex(m[2]), r: Number(m[4]) - 1, absCol: m[1] === "$", absRow: m[3] === "$" };
}

/** The raw text of a cell, by zero-based position. */
export type Reader = (r: number, c: number) => string;

export function toNumber(text: string): number | null {
  const s = text.trim().replace(/^₹\s*/, "").replace(/,(?=\d)/g, "");
  if (/^-?(\d+(\.\d+)?|\.\d+)%$/.test(s)) return Number(s.slice(0, -1)) / 100;
  return /^-?(\d+(\.\d+)?|\.\d+)$/.test(s) ? Number(s) : null;
}

const asNumber = (v: Value): number => {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  return v.trim() === "" ? 0 : (toNumber(v) ?? fail("#VALUE!"));
};
const asText = (v: Value) => (typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v));
const asBool = (v: Value) => (typeof v === "string" ? v.toUpperCase() === "TRUE" : Boolean(v));

type Arg = Value | Value[];
const flat = (args: Arg[]) => args.flatMap((a) => (Array.isArray(a) ? a : [a]));
/** Numbers only: blanks and words are skipped, as spreadsheets do. */
const numbers = (args: Arg[]) =>
  flat(args).flatMap((v) => {
    if (typeof v === "number") return [v];
    const n = typeof v === "string" && v !== "" ? toNumber(v) : null;
    return n === null ? [] : [n];
  });
const one = (a: Arg | undefined): Value => (a === undefined || Array.isArray(a) ? fail("#VALUE!") : a);

const FUNCTIONS: Record<string, (args: Arg[]) => Value> = {
  SUM: (a) => numbers(a).reduce((s, n) => s + n, 0),
  PRODUCT: (a) => numbers(a).reduce((s, n) => s * n, 1),
  AVERAGE: (a) => {
    const n = numbers(a);
    return n.length ? n.reduce((s, x) => s + x, 0) / n.length : fail("#DIV/0!");
  },
  MIN: (a) => (numbers(a).length ? Math.min(...numbers(a)) : 0),
  MAX: (a) => (numbers(a).length ? Math.max(...numbers(a)) : 0),
  COUNT: (a) => numbers(a).length,
  COUNTA: (a) => flat(a).filter((v) => v !== "").length,
  ROUND: (a) => {
    const f = 10 ** Math.trunc(a.length > 1 ? asNumber(one(a[1])) : 0);
    return Math.round(asNumber(one(a[0])) * f) / f;
  },
  ABS: (a) => Math.abs(asNumber(one(a[0]))),
  IF: (a) => (asBool(one(a[0])) ? one(a[1]) : a.length > 2 ? one(a[2]) : false),
  AND: (a) => flat(a).every(asBool),
  OR: (a) => flat(a).some(asBool),
  NOT: (a) => !asBool(one(a[0])),
  CONCATENATE: (a) => flat(a).map(asText).join(""),
  LEN: (a) => asText(one(a[0])).length,
  UPPER: (a) => asText(one(a[0])).toUpperCase(),
  LOWER: (a) => asText(one(a[0])).toLowerCase(),
  TRIM: (a) => asText(one(a[0])).trim().replace(/\s+/g, " "),
};
export const FORMULA_FUNCTIONS = Object.keys(FUNCTIONS);

/** Evaluates every formula in a sheet once, detecting circular references. */
export function createEvaluator(read: Reader) {
  const cache = new Map<string, Value>();
  const active = new Set<string>();

  function valueAt(r: number, c: number): Value {
    const raw = read(r, c);
    if (!raw.startsWith("=")) return toNumber(raw) ?? raw;
    const id = `${r},${c}`;
    const known = cache.get(id);
    if (known !== undefined) return known;
    if (active.has(id)) return fail("#CYCLE!");
    active.add(id);
    try {
      const value = run(raw.slice(1));
      cache.set(id, value);
      return value;
    } finally {
      active.delete(id);
    }
  }

  function run(source: string): Value {
    const tokens = tokenize(source);
    let at = 0;
    let depth = 0;
    const take = (...ops: string[]) => {
      const t = tokens[at];
      if (t?.kind === "op" && ops.includes(t.text)) {
        at++;
        return t.text;
      }
      return null;
    };
    const expect = (op: string) => take(op) ?? fail("#ERROR!");

    const range = (from: string, to: string): Value[] => {
      const a = parseRef(from);
      const b = parseRef(to);
      const [r1, r2] = [Math.min(a.r, b.r), Math.max(a.r, b.r)];
      const [c1, c2] = [Math.min(a.c, b.c), Math.max(a.c, b.c)];
      if ((r2 - r1 + 1) * (c2 - c1 + 1) > 120_000) fail("#REF!");
      const out: Value[] = [];
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) out.push(valueAt(r, c));
      return out;
    };

    const primary = (): Value => {
      const t = tokens[at++] ?? fail("#ERROR!");
      if (t.kind === "num") return Number(t.text);
      if (t.kind === "str") return t.text.slice(1, -1).replace(/""/g, '"');
      if (t.kind === "ref") {
        const { r, c } = parseRef(t.text);
        return valueAt(r, c);
      }
      if (t.kind === "name") {
        if (t.text === "TRUE" || t.text === "FALSE") return t.text === "TRUE";
        const fn = Object.hasOwn(FUNCTIONS, t.text) ? FUNCTIONS[t.text] : fail("#NAME?");
        expect("(");
        const args: Arg[] = [];
        if (!take(")")) {
          do {
            if (tokens[at]?.kind === "ref" && tokens[at + 1]?.text === ":" && tokens[at + 2]?.kind === "ref") {
              args.push(range(tokens[at].text, tokens[at + 2].text));
              at += 3;
            } else args.push(expression());
          } while (take(","));
          expect(")");
        }
        return fn(args);
      }
      if (t.text === "(") {
        const v = expression();
        expect(")");
        return v;
      }
      return fail("#ERROR!");
    };
    const unary = (): Value => {
      let sign = 1;
      let signed = false;
      for (let op = take("-", "+"); op; op = take("-", "+")) {
        signed = true;
        if (op === "-") sign = -sign;
      }
      let v = primary();
      if (signed) v = sign * asNumber(v);
      return take("%") ? asNumber(v) / 100 : v;
    };
    const power = (): Value => {
      let v = unary();
      while (take("^")) v = asNumber(v) ** asNumber(unary());
      return v;
    };
    const product = (): Value => {
      let v = power();
      for (let op = take("*", "/"); op; op = take("*", "/")) {
        const n = asNumber(power());
        if (op === "/" && n === 0) fail("#DIV/0!");
        v = op === "*" ? asNumber(v) * n : asNumber(v) / n;
      }
      return v;
    };
    const sum = (): Value => {
      let v = product();
      for (let op = take("+", "-"); op; op = take("+", "-")) {
        const n = asNumber(product());
        v = op === "+" ? asNumber(v) + n : asNumber(v) - n;
      }
      return v;
    };
    const concat = (): Value => {
      let v = sum();
      while (take("&")) v = asText(v) + asText(sum());
      return v;
    };
    function expression(): Value {
      if (++depth > 40) fail("#ERROR!");
      let v = concat();
      const ops = ["=", "<>", "<", ">", "<=", ">="];
      for (let op = take(...ops); op; op = take(...ops)) {
        const w = concat();
        const [a, b] =
          typeof v === "number" || typeof w === "number"
            ? [asNumber(v), asNumber(w)]
            : [asText(v).toLowerCase(), asText(w).toLowerCase()];
        v =
          op === "=" ? a === b : op === "<>" ? a !== b : op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : a >= b;
      }
      depth--;
      return v;
    }

    const result = expression();
    if (at !== tokens.length) fail("#ERROR!");
    if (typeof result === "number" && !Number.isFinite(result)) fail("#NUM!");
    return result;
  }

  /** The value to show for a cell: a result, an error code, or the typed text. */
  return (r: number, c: number): Value => {
    try {
      return read(r, c).startsWith("=") ? valueAt(r, c) : read(r, c);
    } catch (e) {
      return e instanceof FormulaError ? e.message : "#ERROR!";
    }
  };
}

/**
 * Rewrites references after cells move. "row"/"col" shift references at or after
 * an inserted (amount > 0) or deleted (amount < 0) position; "both" moves
 * relative references when a formula is copied by (rows, columns).
 */
export function shiftFormula(formula: string, axis: "row" | "col", at: number, amount: number): string;
export function shiftFormula(formula: string, axis: "both", rows: number, cols: number): string;
export function shiftFormula(formula: string, axis: "row" | "col" | "both", a: number, b: number): string {
  // Quoted text is left exactly as typed.
  return formula
    .split(/("(?:[^"]|"")*")/)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(/(?<![A-Z0-9_])\$?[A-Z]{1,2}\$?[1-9]\d{0,3}(?![A-Z0-9_(])/gi, (ref) => {
            const p = parseRef(ref);
            if (axis === "both") {
              if (!p.absRow) p.r += a;
              if (!p.absCol) p.c += b;
            } else {
              const i2 = axis === "row" ? p.r : p.c;
              let next = i2;
              if (b > 0 && i2 >= a) next = i2 + b;
              else if (b < 0 && i2 >= a) {
                if (i2 < a - b) return "#REF!";
                next = i2 + b;
              }
              if (axis === "row") p.r = next;
              else p.c = next;
            }
            if (p.r < 0 || p.c < 0) return "#REF!";
            return `${p.absCol ? "$" : ""}${columnLetter(p.c)}${p.absRow ? "$" : ""}${p.r + 1}`;
          }),
    )
    .join("");
}
