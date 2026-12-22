import React from "react";
import { AboutHeroSection } from "@/components/marketing/about/about-hero-section";
import { AboutWhyStickySection } from "@/components/marketing/about/about-why-sticky-section";
import { AboutJourneyHorizontal } from "@/components/marketing/about/about-journey-horizontal";
import { AboutVisionSection } from "@/components/marketing/about/about-vision-section";
import { AboutFinalCta } from "@/components/marketing/about/about-final-cta";
import { VideoShowcase } from "@/components/video/video-showcase";

export const metadata = {
  title: "About JKS Learning — Learn Today. Build Tomorrow.",
  description:
    "JKS Learning is a modern ed-tech ecosystem built to help students develop practical knowledge, real-world skills, and the confidence to create their future.",
};

export default function AboutPage() {
  return (
    <div className="relative min-h-screen bg-bg-light dark:bg-background text-text-heading dark:text-white selection:bg-cyan-500 selection:text-slate-950 transition-colors duration-300">
      {/* 01 — Hero / Introduction */}
      <AboutHeroSection />

      {/* 02 — Why JKS Learning (Sticky Storytelling) */}
      <AboutWhyStickySection />

      {/* 04 — The JKS Learning Experience (Cinematic Journey) */}
      <AboutJourneyHorizontal />

      {/* 06 — Our Vision */}
      <AboutVisionSection />

      <VideoShowcase placement="ABOUT" eyebrow="Watch" title="JKS Learning on video" className="py-16" />

      {/* 07 — Final CTA */}
      <AboutFinalCta />
    </div>
  );
}
