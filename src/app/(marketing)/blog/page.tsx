import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, PenLine, Search } from "lucide-react";
import { EmptyState } from "@/components/marketing/empty-state";
import { SITE_URL } from "@/lib/site";
import { fetchBlogCategories, fetchBlogPage } from "@/lib/data/blog-api";
import { BlogCardView, CategoryLabel, Cover, Meta } from "@/components/blog/blog-ui";

type SearchParams = { q?: string; category?: string; tag?: string; page?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const sp = await searchParams;
  const filtered = !!(sp.q || sp.category || sp.tag || (sp.page && sp.page !== "1"));
  return {
    title: "Blog – Tech, Careers & Interview Prep | JKS Learning",
    description:
      "Articles on SAP ABAP, S/4HANA, Fiori, interview preparation and career guidance from the JKS Learning team.",
    alternates: { canonical: `${SITE_URL}/blog` },
    // Filtered and paginated views are thin duplicates of the main listing.
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: {
      title: "The JKS Learning Blog",
      description: "Practical guides on tech skills, interviews and careers.",
      url: `${SITE_URL}/blog`,
      type: "website",
    },
  };
}

function href(sp: SearchParams, patch: Partial<SearchParams>) {
  const next = { ...sp, ...patch };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) if (v && !(k === "page" && v === "1")) qs.set(k, v);
  const s = qs.toString();
  return s ? `/blog?${s}` : "/blog";
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [result, categories] = await Promise.all([
    fetchBlogPage({ q: sp.q?.slice(0, 100), category: sp.category, tag: sp.tag, page }),
    fetchBlogCategories(),
  ]);

  const filtered = !!(sp.q || sp.category || sp.tag);
  const showFeatured = !filtered && page === 1 && !!result && result.items.length > 0;
  const featured = showFeatured ? result!.items[0] : null;
  const rest = result ? (showFeatured ? result.items.slice(1) : result.items) : [];
  const activeCategory = categories?.find((c) => c.slug === sp.category);

  return (
    <div className="bg-[#F5F8FF] dark:bg-transparent">
      <section className="relative isolate overflow-hidden bg-[#0B1F3A] text-white">
        <div aria-hidden className="jks-mesh" />
        <div aria-hidden className="jks-grain" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_70%_30%,#000_20%,transparent_70%)]"
        />
        {/* Floating SAP topics, desktop only. */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] lg:block">
          {[
            ["ABAP 7.5", "top-[18%] left-[18%]", "0s"],
            ["CDS Views", "top-[34%] left-[56%]", "1.2s"],
            ["RAP", "top-[58%] left-[26%]", "0.6s"],
            ["OData", "top-[70%] left-[62%]", "1.8s"],
            ["Fiori", "top-[44%] left-[8%]", "2.4s"],
          ].map(([t, pos, d]) => (
            <span key={t} className={`ss-float absolute ${pos} rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-2 text-sm font-semibold text-blue-100 shadow-xl backdrop-blur-md`} style={{ animationDelay: d }}>
              {t}
            </span>
          ))}
        </div>
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-blue-200">The JKS Learning Blog</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">Learn it. Ace the interview. <span className="bg-gradient-to-r from-sky-300 to-violet-300 bg-clip-text text-transparent">Land the role.</span></h1>
          <p className="mt-4 max-w-xl text-base text-blue-100/80">Practical guides on SAP ABAP, S/4HANA, CDS, Fiori and RAP, plus interview and career advice from people who teach it every day.</p>
          <form action="/blog" method="get" role="search" className="mt-7 flex max-w-lg gap-2">
            {sp.category && <input type="hidden" name="category" value={sp.category} />}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="q"
                defaultValue={sp.q ?? ""}
                maxLength={100}
                placeholder="Search articles"
                aria-label="Search articles"
                className="w-full rounded-xl bg-white py-3 pl-10 pr-3 text-sm text-[#222222] outline-none ring-2 ring-transparent placeholder:text-slate-400 focus:ring-[#1E5EFF]"
              />
            </div>
            <button type="submit" className="rounded-xl bg-[#1E5EFF] px-5 text-sm font-semibold text-white hover:bg-[#2167FF]">Search</button>
          </form>
          {/* Signed-out visitors are asked to log in by the dashboard. */}
          <Link
            href="/dashboard/blog"
            prefetch={false}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            <PenLine className="h-4 w-4" /> Write a blog / My blogs
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {categories && categories.length > 0 && (
          <nav aria-label="Categories" className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <Link href={href({ q: sp.q }, {})} aria-current={!sp.category ? "page" : undefined} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${!sp.category ? "bg-[#0B1F3A] text-white dark:bg-[#1E5EFF]" : "bg-white text-[#222222] ring-1 ring-[#E5E7EB] hover:bg-slate-50 dark:bg-surface-elevated dark:text-slate-200 dark:ring-slate-700"}`}>
              All
            </Link>
            {categories.filter((c) => c.count > 0 || c.slug === sp.category).map((c) => (
              <Link key={c.id} href={href({ q: sp.q }, { category: c.slug })} aria-current={sp.category === c.slug ? "page" : undefined} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${sp.category === c.slug ? "bg-[#0B1F3A] text-white dark:bg-[#1E5EFF]" : "bg-white text-[#222222] ring-1 ring-[#E5E7EB] hover:bg-slate-50 dark:bg-surface-elevated dark:text-slate-200 dark:ring-slate-700"}`}>
                {c.name} <span className="opacity-60">{c.count}</span>
              </Link>
            ))}
          </nav>
        )}

        {(sp.q || sp.tag) && (
          <p className="mb-6 text-sm text-[#696969] dark:text-slate-400">
            {result?.total ?? 0} result{result?.total === 1 ? "" : "s"}
            {sp.q ? <> for “<span className="font-semibold text-[#222222] dark:text-white">{sp.q}</span>”</> : null}
            {sp.tag ? <> tagged <span className="font-semibold text-[#222222] dark:text-white">#{sp.tag}</span></> : null}
            {activeCategory ? <> in {activeCategory.name}</> : null}
            {" · "}
            <Link href="/blog" className="font-semibold text-[#1A52E0] hover:underline dark:text-blue-300">Clear</Link>
          </p>
        )}

        {result === null ? (
          <div role="alert">
            <EmptyState icon={BookOpen} title="Articles are taking a moment to load" body="We couldn't reach the blog just now. Please refresh in a moment." primary={{ href: "/blog", label: "Try again" }} />
          </div>
        ) : result.items.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={filtered ? "No articles match your search" : "The first SAP guides are on their way"}
            body={filtered ? "Try a different keyword or browse all categories." : "We're writing practical ABAP, S/4HANA and interview guides. Meanwhile, explore the courses."}
            primary={filtered ? { href: "/blog", label: "Browse all articles" } : { href: "/courses", label: "Explore SAP courses" }}
          />
        ) : (
          <>
            {featured && (
              <article className="group relative mb-10 grid overflow-hidden rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_20px_50px_-30px_rgba(11,31,58,0.35)] dark:border-slate-800 dark:bg-surface-elevated md:grid-cols-2">
                <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800 md:aspect-auto md:min-h-[320px]">
                  <div className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.04]"><Cover post={featured} priority /></div>
                </div>
                <div className="flex flex-col justify-center p-6 sm:p-9">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">Latest</span>
                    <CategoryLabel post={featured} />
                  </div>
                  <h2 className="mt-4 text-2xl font-bold leading-tight text-[#0B1F3A] dark:text-white sm:text-3xl">
                    <Link href={`/blog/${featured.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">{featured.title}</Link>
                  </h2>
                  {featured.excerpt && <p className="mt-3 line-clamp-4 text-base leading-relaxed text-[#696969] dark:text-slate-400">{featured.excerpt}</p>}
                  <div className="mt-5"><Meta post={featured} /></div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1A52E0] dark:text-blue-300">Read article <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
                </div>
              </article>
            )}

            {rest.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p) => <BlogCardView key={p.id} post={p} />)}
              </div>
            )}

            {result.totalPages > 1 && (
              <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-3">
                {page > 1 ? (
                  <Link href={href(sp, { page: String(page - 1) })} rel="prev" className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-surface-elevated">Previous</Link>
                ) : <span className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-sm font-semibold opacity-40 dark:border-slate-700">Previous</span>}
                <span className="text-sm text-[#696969] dark:text-slate-400">Page {result.page} of {result.totalPages}</span>
                {page < result.totalPages ? (
                  <Link href={href(sp, { page: String(page + 1) })} rel="next" className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-surface-elevated">Next</Link>
                ) : <span className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-sm font-semibold opacity-40 dark:border-slate-700">Next</span>}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
