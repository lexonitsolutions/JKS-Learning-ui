import { AlertTriangle, Bot, Clock, Cpu, Mic, Network, Zap } from "lucide-react";
import type { AiHealth, AiModelUsage, AiServiceStatus } from "@/lib/data/ai-api";

const ICONS: Record<string, typeof Bot> = { groq: Zap, whisper: Mic, nvidia: Cpu, openrouter: Network };

const STATUS: Record<string, { label: string; pill: string; dot: string }> = {
  healthy: {
    label: "Working",
    pill: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  limited: {
    label: "Limit reached",
    pill: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  unconfigured: {
    label: "Not set up",
    pill: "bg-slate-100 text-slate-600 dark:bg-surface-elevated dark:text-slate-300",
    dot: "bg-slate-400",
  },
  error: {
    label: "Not working",
    pill: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    dot: "bg-rose-500",
  },
};

/** "today at 5:30 am (in 3 h 10 min)", in the admin's own time zone. */
function refreshText(at: string, checkedAt: string): string {
  const then = new Date(at);
  const now = new Date(checkedAt);
  const minutes = Math.max(1, Math.round((then.getTime() - now.getTime()) / 60_000));
  const hours = Math.floor(minutes / 60);
  const wait = [hours ? `${hours} h` : "", minutes % 60 ? `${minutes % 60} min` : ""].filter(Boolean).join(" ");
  const day = then.toDateString() === now.toDateString() ? "today" : "tomorrow";
  return `${day} at ${then.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} (in ${wait})`;
}

function ModelRow({ usage: m, checkedAt }: { usage: AiModelUsage; checkedAt: string }) {
  const known = m.limit !== null && m.used !== null && m.remaining !== null;
  const share = known ? Math.min(100, Math.round((m.used! / m.limit!) * 100)) : 0;
  const bar = share >= 100 ? "from-rose-500 to-rose-400" : share >= 80 ? "from-amber-500 to-amber-400" : "from-[#2563EB] to-cyan-400";
  return (
    <li className="rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-700/80">
      <p className="text-sm font-semibold break-words text-slate-900 dark:text-white">{m.model}</p>
      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{m.usedFor}</p>
      {known ? (
        <>
          <dl className="mt-3 flex items-end justify-between gap-3 tabular-nums">
            <div>
              <dt className="text-xs text-slate-600 dark:text-slate-300">Used</dt>
              <dd className="text-lg leading-tight font-extrabold text-slate-900 dark:text-white">{m.used}</dd>
            </div>
            <div className="text-right">
              <dt className="text-xs text-slate-600 dark:text-slate-300">Remaining</dt>
              <dd className="text-lg leading-tight font-extrabold text-slate-900 dark:text-white">
                {m.remaining}
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300"> of {m.limit}</span>
              </dd>
            </div>
          </dl>
          <div
            role="progressbar"
            aria-label={`${m.model}: requests used`}
            aria-valuemin={0}
            aria-valuemax={m.limit!}
            aria-valuenow={Math.min(m.used!, m.limit!)}
            className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700"
          >
            <div className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-700 motion-reduce:transition-none ${bar}`} style={{ width: `${share}%` }} />
          </div>
          <p className="mt-2.5 flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <Clock className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              {m.refreshAt ? `Full again ${refreshText(m.refreshAt, checkedAt)}.` : "Nothing used, the full limit is available."}
              {m.refreshAt && m.oneBackEveryMinutes ? ` One comes back every ${m.oneBackEveryMinutes} min.` : ""}
            </span>
          </p>
        </>
      ) : (
        m.used !== null && (
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            Used today <span className="ml-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">{m.used}</span>
          </p>
        )
      )}
      {m.note && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{m.note}</p>}
      {m.error && <p className="mt-2 text-xs font-semibold break-words text-rose-700 dark:text-rose-300">{m.error}</p>}
    </li>
  );
}

function ServiceCard({ service: s, checkedAt }: { service: AiServiceStatus; checkedAt: string }) {
  const status = STATUS[s.status] ?? STATUS.error;
  const Icon = ICONS[s.provider] ?? Bot;
  const models = s.models ?? [];
  return (
    <li className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-surface-elevated/40">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2563EB] to-cyan-500 text-white shadow-md shadow-blue-500/25">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{s.name ?? s.provider}</h3>
          {s.status === "healthy" && <p className="text-xs text-slate-600 dark:text-slate-300">Answered in {(s.latencyMs / 1000).toFixed(1)} s</p>}
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${status.pill}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden />
          {status.label}
        </span>
      </div>
      {s.error &&
        (s.status === "unconfigured" ? (
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{s.error}</p>
        ) : (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
            <AlertTriangle className="mt-px h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">
              {s.error}
              {s.errorCode ? ` (Error ${s.errorCode})` : ""}
            </span>
          </p>
        ))}
      {models.length > 0 && (
        <ul className="mt-3 space-y-2.5">
          {models.map((m) => (
            // The service's own message already says what is wrong when nothing works.
            <ModelRow key={m.model} usage={s.error ? { ...m, error: undefined } : m} checkedAt={checkedAt} />
          ))}
        </ul>
      )}
      {s.credits && (
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
          Paid credits: ${s.credits.used.toFixed(2)} used, ${s.credits.remaining.toFixed(2)} remaining
        </p>
      )}
    </li>
  );
}

export function AiServicesStatus({ health }: { health: AiHealth }) {
  const down = health.providers.filter((p) => p.status === "error" || p.status === "limited" || p.models?.some((m) => m.error));
  const working = health.overallStatus === "OPERATIONAL";
  return (
    <>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        {!working
          ? "AI is not working on the website right now."
          : down.length
            ? `AI is working. Needs attention: ${down.map((p) => p.name ?? p.provider).join(", ")}.`
            : "Everything is working."}
      </p>
      <ul className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {health.providers.map((p) => (
          <ServiceCard key={p.provider} service={p} checkedAt={health.timestamp} />
        ))}
      </ul>
      <p className="mt-4 text-xs text-slate-600 dark:text-slate-300">
        Numbers are requests, counted for the whole account. Each check uses one request of Groq&apos;s two chat models, NVIDIA and OpenRouter.
      </p>
    </>
  );
}
