/**
 * The JKS learner: someone at a desk, working through a lesson on a laptop. An
 * original, flat vector drawing with a small palette, so it stays sharp, suits
 * both themes (the dark: classes) and can arrive in parts (the auth-* classes in
 * globals.css).
 */

const at = (delay: string) => ({ "--auth-delay": delay }) as React.CSSProperties;

export function AuthLearner({ className }: { className?: string }) {
  return (
    <svg viewBox="52 52 376 354" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden="true" focusable="false">
      {/* Floor shadow */}
      <ellipse cx="242" cy="394" rx="176" ry="7" fill="#0B1F3A" opacity="0.1" className="dark:opacity-40" />

      {/* Lesson window on the wall */}
      <g className="auth-rise" style={at("1.45s")}>
        <rect x="72" y="70" width="156" height="102" rx="12" fill="#FFFFFF" stroke="#D5E0F5" className="dark:fill-[#13244A] dark:stroke-[#2C4373]" />
        <path d="M72 94h156" stroke="#E3EAF8" className="dark:stroke-[#2C4373]" />
        <g fill="#C3D0EA" className="dark:fill-[#46609A]">
          <circle cx="86" cy="82" r="3" />
          <circle cx="96" cy="82" r="3" />
          <circle cx="106" cy="82" r="3" />
        </g>
        <g fill="none" strokeWidth="5" strokeLinecap="round">
          <path d="M88 110h26M102 124h50M102 138h22" stroke="#1E5EFF" className="dark:stroke-[#6F9BFF]" />
          <path d="M122 110h52M160 124h28M132 138h56" stroke="#C3D0EA" className="dark:stroke-[#46609A]" />
          <path d="M88 156h124" stroke="#E3EAF8" className="dark:stroke-[#2C4373]" />
          <path d="M88 156h82" stroke="#16A34A" className="dark:stroke-[#34D399]" />
        </g>
      </g>

      {/* Chair */}
      <g className="auth-rise" style={at("0.6s")}>
        <g fill="none" stroke="#7F93BC" strokeLinecap="round" className="dark:stroke-[#5C74A8]">
          <path d="M383 206q16 38 8 86" strokeWidth="13" />
          <path d="M318 306h72" strokeWidth="13" />
          <path d="M356 312v66" strokeWidth="7" />
          <path d="M322 386q34-18 68 0" strokeWidth="6" />
        </g>
        <g fill="#4A5D85" className="dark:fill-[#8CA2D0]">
          <circle cx="322" cy="389" r="5" />
          <circle cx="390" cy="389" r="5" />
        </g>
      </g>

      {/* The learner */}
      <g className="auth-rise" style={at("0.85s")}>
        {/* far leg */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke="#34466B" className="dark:stroke-[#33466F]">
          <path d="M346 284L242 288" strokeWidth="28" />
          <path d="M242 288L226 378" strokeWidth="21" />
        </g>
        <path d="M236 376v16h-34q0-8 13-11l8-6z" fill="#0F1B33" className="dark:fill-[#7389B8]" />

        {/* near leg */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke="#1F2F50" className="dark:stroke-[#455C8C]">
          <path d="M354 282L267 295" strokeWidth="31" />
          <path d="M267 295L256 377" strokeWidth="23" />
        </g>
        <path d="M267 374v18h-37q0-9 14-12l9-7z" fill="#16233F" className="dark:fill-[#93A8D4]" />

        {/* neck and face, in profile */}
        <path
          d="M325 97c-17 0-28 11-28 25v3l-6 10q-1 3 3 3.500l4 .5-1 4q2 2 1 4l1 4q1 7 10 7l10-1v15h22v-24c8-7 12-15 12-25 0-15-12-26-28-26z"
          fill="#E8B08A"
        />
        <path d="M319 156q11-1 20-10v10q-9 7-20 5z" fill="#C98A66" opacity="0.7" />
        <g className="auth-blink">
          <ellipse cx="305" cy="124" rx="2.200" ry="3" fill="#1B2440" />
        </g>
        <path d="M300 116q6-3 12-1" fill="none" stroke="#2A1E1A" strokeWidth="2.500" strokeLinecap="round" />
        <path d="M299 146q4 1 7-1" fill="none" stroke="#A85F4A" strokeWidth="1.800" strokeLinecap="round" />

        {/* hair */}
        <path
          d="M296 117c-3-17 11-28 31-27 22-1 36 13 33 35-1 13-7 23-17 28l-6-12c2-8 0-18-6-19s-7 6-9 8c-2-9-4-15-2-21-7 5-17 5-24 8z"
          fill="#2A1E1A"
          className="dark:fill-[#4A3730]"
        />
        <ellipse cx="331" cy="131" rx="5" ry="7.500" fill="#E8B08A" />
        <path d="M332 127q-4 4 0 8" fill="none" stroke="#C98A66" strokeWidth="1.500" strokeLinecap="round" />

        {/* shirt */}
        <path d="M321 164q12 7 22-1c18 3 29 16 32 36 5 28 5 59 0 93q-24 7-47 1c-1-28-5-52-10-77-5-24-5-44 3-52z" fill="#1E5EFF" />
        <path d="M321 164q12 7 22-1" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* Desk, plant and laptop */}
      <g className="auth-rise" style={at("0.7s")}>
        <g fill="#8296BF" className="dark:fill-[#566FA3]">
          <rect x="88" y="270" width="8" height="122" rx="3" />
          <rect x="184" y="270" width="8" height="122" rx="3" />
        </g>
        <rect x="64" y="262" width="236" height="11" rx="4" fill="#33497A" className="dark:fill-[#8AA1D2]" />

        <g fill="#16A34A" className="dark:fill-[#34B778]">
          <path d="M99 237q-24-6-23-30 22 4 23 30z" />
          <path d="M99 237q20-12 17-36-20 12-17 36z" opacity="0.8" />
          <path d="M99 237q-8-24 2-44 11 20-2 44z" opacity="0.9" />
        </g>
        <path d="M85 235h28l-3 22q-1 5-6 5H94q-5 0-6-5z" fill="#FFFFFF" stroke="#C3D0EA" className="dark:fill-[#DCE6FA]" />

        <path d="M163 195q-2-5 3-6l4-1q4 0 5 4l28 64-9 3z" fill="#5A6E9A" className="dark:fill-[#C4D2F0]" />
        <rect x="190" y="255" width="80" height="7" rx="3" fill="#A9B8D8" className="dark:fill-[#E3EBFB]" />
      </g>

      {/* Arm and hand on the keyboard */}
      <g className="auth-rise" style={at("1.05s")}>
        <path d="M274 241c-11 0-19 4-27 10q-3 4 3 5h24z" fill="#E8B08A" />
        <g fill="none" strokeLinecap="round" stroke="#4A7FFF">
          <path d="M345 191q-6 29-22 52" strokeWidth="25" />
          <path d="M322 244l-46 4" strokeWidth="19" />
        </g>
        <path d="M276 239v18" stroke="#FFFFFF" strokeWidth="3.500" strokeLinecap="round" />
      </g>
    </svg>
  );
}
