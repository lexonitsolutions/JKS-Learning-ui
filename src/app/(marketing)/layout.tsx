import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { LenisProvider } from "@/lib/motion/lenis-provider";
import { MobileEnrollBar } from "@/components/marketing/mobile-enroll-bar";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <LenisProvider>
      <SiteHeader />
      <main className="flex-1 w-full max-w-full overflow-x-clip">{children}</main>
      <SiteFooter />
      <MobileEnrollBar />
    </LenisProvider>
  );
}
