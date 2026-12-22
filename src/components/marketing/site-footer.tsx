import Link from "next/link";
import { JksLogo } from "@/components/common/jks-logo";
import { SocialLinks } from "@/components/common/social-links";

const COLUMNS = [
  {
    title: "Tracks",
    links: [
      { href: "/courses?track=full-stack", label: "Full Stack" },
      { href: "/courses?track=frontend", label: "Frontend" },
      { href: "/courses?track=sap", label: "SAP" },
    ],
  },
  {
    title: "Product",
    links: [
      { href: "/events", label: "Events & Masterclasses" },
      { href: "/ai-mock-interview", label: "AI Mock Interview" },
      { href: "/success-stories", label: "Success Stories" },
      { href: "/certificate/verify", label: "Verify Certificate" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About Us" },
      { href: "/privacy-policy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Service" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-800 dark:border-slate-800/80 bg-[#0B1020] dark:bg-background text-slate-300">
      <div className="mx-auto max-w-[1280px] px-6 py-16 lg:px-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2">
            <JksLogo size="md" variant="dark" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">
              Hands-on SAP ABAP and S/4HANA training with real project work and
              AI-powered interview readiness for SAP consultant roles.
            </p>
            <p className="mt-6 text-xs font-bold uppercase tracking-wider text-slate-200 dark:text-white">Follow us</p>
            <SocialLinks className="mt-3" />
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 dark:text-white">{col.title}</h4>
              <ul className="mt-4 space-y-3">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-slate-400 transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-slate-800/80 pt-8 text-sm sm:flex-row">
          <p className="text-slate-400">&copy; {new Date().getFullYear()} JKS Learning. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link href="/privacy-policy" className="text-slate-400 transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-slate-400 transition-colors hover:text-white">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
