"use client";

import { useSyncExternalStore } from "react";
import { SEAL_RATIO, certificateSealUrl } from "@/lib/utils/certificate-seal";

const never = () => () => {};

/** The official gold seal, `width` pixels wide. */
export function CertificateSeal({ width }: { width: number }) {
  const src = useSyncExternalStore(never, certificateSealUrl, () => "");
  const size = { width, height: Math.round(width * SEAL_RATIO) };
  // eslint-disable-next-line @next/next/no-img-element -- drawn in the browser, nothing to optimise
  return src ? <img src={src} alt="Official seal of JKS Learning Technologies" {...size} style={size} /> : <span style={size} />;
}
