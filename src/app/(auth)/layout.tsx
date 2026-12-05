import { ThemeToggle } from "@/components/common/theme-toggle";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] dark:bg-background px-4 pb-6 pt-16 sm:px-6 sm:pt-20 md:px-8 transition-colors duration-300">
      <div className="absolute top-3.5 right-4 sm:top-5 sm:right-6 z-50">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full flex justify-center my-auto py-4 sm:py-6">
        {children}
      </div>
    </div>
  );
}
