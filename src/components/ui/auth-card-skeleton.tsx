import { JksLogo } from "@/components/common/jks-logo";
import { AUTH_PAGE } from "@/components/ui/auth-shell";

/* Deliberately plain: the real screen plays its own entrance. */
export function AuthCardSkeleton({ mode = "login" }: { mode?: "login" | "register" }) {
  return (
    <div
      className={`fixed inset-0 z-20 flex items-center justify-center ${AUTH_PAGE}`}
      aria-busy="true"
      aria-label={mode === "login" ? "Loading sign in" : "Loading sign up"}
    >
      <div className="animate-pulse">
        <JksLogo size="lg" />
      </div>
    </div>
  );
}
