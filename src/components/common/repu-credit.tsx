import { REPU_WIDGET_KEY } from "@/lib/data/repu-reviews";

/** RepU's free plan requires this credit wherever its reviews appear. */
export function RepuCredit() {
  return (
    <p className="text-[11px] text-text-body">
      Google reviews ·{" "}
      <a
        href={`https://www.repu.ai/powered-by-repu/?utm_source=widget&utm_medium=referral&utm_campaign=powered_by_repu&repu_key=${REPU_WIDGET_KEY}`}
        target="_blank"
        rel="nofollow noopener noreferrer"
        className="font-semibold underline"
      >
        Powered by RepU
      </a>
    </p>
  );
}
