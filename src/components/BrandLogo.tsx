interface BrandLogoProps {
  variant?: 'light' | 'dark';
}

export function BrandLogo({ variant = 'light' }: BrandLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-slate-900';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="8" fill="url(#crestBg)" />
        {/* Blue-violet smart luminaire illumination cone */}
        <path
          d="M21.5 12.5L29 29H15L21.5 12.5Z"
          fill="url(#violetBeam)"
          opacity="0.95"
        />
        {/* Streetlight pole & arm */}
        <path
          d="M11 30V11.5C11 9.567 12.567 8 14.5 8H22.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Pole base */}
        <path d="M8.5 30H13.5" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
        {/* Glowing blue-violet luminaire head */}
        <rect x="19" y="6.8" width="7" height="3.4" rx="1.7" fill="#A78BFA" />
        <ellipse cx="22.5" cy="11.2" rx="3.2" ry="1.3" fill="#DDD6FE" />
        <defs>
          <linearGradient id="crestBg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1E3A8A" />
            <stop offset="1" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient
            id="violetBeam"
            x1="22"
            y1="12.5"
            x2="22"
            y2="29"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#A78BFA" stopOpacity="0.7" />
            <stop offset="1" stopColor="#60A5FA" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <span className={`text-lg font-bold tracking-tight ${textColor}`}>
        Smart Streetlight
      </span>
    </span>
  );
}
