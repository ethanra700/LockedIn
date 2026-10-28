import { useId } from "react";

export default function LockedInLogo() {
  const gradientId = useId();

  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" className="size-24 overflow-visible">
      <defs>
        <linearGradient id={gradientId} x1="28" y1="21" x2="73" y2="85" gradientUnits="userSpaceOnUse">
          <stop stopColor="#40edff" />
          <stop offset="0.48" stopColor="#00c8ff" />
          <stop offset="1" stopColor="#2563ff" />
        </linearGradient>
      </defs>
      {/* A forward-reaching runner, drawn as flowing ribbons of momentum. */}
      <g fill={`url(#${gradientId})`} className="drop-shadow-[0_0_5px_rgba(0,164,255,0.3)]">
        <circle cx="68" cy="26" r="6.5" />
        <path d="M15 48C31 37 43 29 55 33c8 2 12 10 21 9 5 0 9-3 12-7-2 11-8 16-18 17-13 1-21 7-31 17-9 9-19 14-28 16 14-9 26-21 35-32 6-7 10-14 3-16-8-3-21 3-34 11Z" />
        <path d="M47 65c10-10 23-16 28-10 6 8-7 18-24 33 5-8 12-17 14-23 2-5-6-5-18 0Z" />
      </g>
    </svg>
  );
}
