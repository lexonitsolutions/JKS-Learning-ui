const COMPANY = "JKS Learning Technologies";

/**
 * The signature block of a certificate. The person is whoever the administrator
 * chose; without a name only the institute is printed.
 */
export function CertificateSignature({
  name,
  role,
  size = "lg",
}: {
  name?: string | null;
  role?: string | null;
  size?: "sm" | "lg";
}) {
  const large = size === "lg";
  return (
    <div className="space-y-0.5 text-right">
      <div className={`break-words font-serif font-black italic text-slate-900 ${large ? "text-sm sm:text-base" : "text-xs sm:text-sm"}`}>
        {name || COMPANY}
      </div>
      {name && role && (
        <div className={`break-words font-bold uppercase tracking-wider text-slate-700 ${large ? "text-[10px] sm:text-[11px]" : "text-[8px]"}`}>
          {role}
        </div>
      )}
      <div className={`text-slate-500 ${large ? "text-[9px]" : "text-[8px]"}`}>{name ? COMPANY : "Authorised signature"}</div>
    </div>
  );
}

/** The same block on the canvas used for PNG downloads, right-aligned at x. */
export function drawCertificateSignature(
  ctx: CanvasRenderingContext2D,
  x: number,
  name?: string | null,
  role?: string | null,
) {
  ctx.textAlign = "right";
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold italic 30px serif";
  ctx.fillText(name || COMPANY, x, 800, 640);

  if (name && role) {
    ctx.fillStyle = "#334155";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(role.toUpperCase(), x, 835, 640);
  }

  ctx.fillStyle = "#64748B";
  ctx.font = "14px sans-serif";
  ctx.fillText(name ? COMPANY : "Authorised signature", x, 865);
}
