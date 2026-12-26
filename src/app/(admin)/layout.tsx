import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { AccessGate } from "@/components/access/access-gate";
import { TableCards } from "@/components/common/table-cards";
import { AmbientPageBackground } from "@/components/ui/ambient-page-background";

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen w-full max-w-full overflow-x-clip text-slate-800 dark:text-slate-100 font-sans font-apple antialiased selection:bg-[#2563EB]/15 selection:text-[#2563EB]">
      <AmbientPageBackground />
      <DashboardSidebar role="admin" />
      <main className="relative flex flex-1 flex-col min-w-0 w-full max-w-full overflow-x-clip">
        <AccessGate><TableCards />{children}</AccessGate>
      </main>
    </div>
  );
}

