export function SaffronWave({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`opacity-50 ${className}`}
      viewBox="0 0 1440 96"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M0 28c150-40 290 28 470 8 190-20 300-46 490-16 150 24 300 6 480-34v42c-180 36-330 48-480 28-190-26-300 8-490 26-180 16-320-40-470-6V28Z"
        fill="#FF9933"
      />
      <path
        d="M0 28c150-40 290 28 470 8 190-20 300-46 490-16 150 24 300 6 480-34v14c-180 32-330 42-480 24-190-22-300 6-490 22-180 14-320-32-470-2V28Z"
        fill="#FFC56B"
        opacity="0.65"
      />
    </svg>
  );
}

export function GreenWave({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`opacity-50 ${className}`}
      viewBox="0 0 720 150"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M40 150c90-18 150-62 250-78 120-20 230 8 430-46v124H40Z"
        fill="#138808"
      />
      <path
        d="M86 150c84-28 146-58 246-70 116-14 214 10 388-36v22c-168 40-262 20-372 34-96 12-164 42-262 50Z"
        fill="#3CB44A"
        opacity="0.55"
      />
    </svg>
  );
}

export function HeroGreenWave({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`opacity-50 ${className}`}
      viewBox="0 0 1440 180"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M0 78c180-62 320 18 500 8 190-10 300-70 500-48 160 18 280 42 440 8v134H0V78Z"
        fill="#138808"
      />
      <path
        d="M0 78c180-62 320 18 500 8 190-10 300-70 500-48 160 18 280 42 440 8v28c-160 30-280 8-440-8-200-22-310 40-500 50-180 10-320-64-500-8V78Z"
        fill="#3CB44A"
        opacity="0.65"
      />
    </svg>
  );
}

export function FooterFlagWaves() {
  return (
    <>
      <SaffronWave className="pointer-events-none absolute right-0 top-0 h-10 w-56 sm:h-12 sm:w-80" />
      <GreenWave className="pointer-events-none absolute bottom-0 left-0 h-12 w-44 sm:h-14 sm:w-56" />
    </>
  );
}

export function HomePageWaves() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg
        className="absolute inset-x-0 top-0 h-32 w-full sm:h-40 lg:h-52"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 0h1440v28c-70 46-150 22-250 18-170-8-250 62-430 70C560 124 430 78 280 70 160 64 70 98 0 118V0Z"
          fill="#F8D2B4"
        />
        <path
          d="M0 0h1440v14c-90 40-180 12-290 10-180-4-270 54-440 48C500 66 360 22 210 28 110 32 48 24 0 18V0Z"
          fill="#F4B57A"
        />
        <path
          d="M0 0h640C560 52 470 88 350 104 210 122 96 98 0 78V0Z"
          fill="#FF9A3C"
          opacity="0.88"
        />
        <path
          d="M1040 0h400v30c-78 22-156 8-250-4-70-10-110-18-150-26Z"
          fill="#FF9933"
        />
      </svg>
      <svg
        className="absolute inset-x-0 bottom-0 h-40 w-full sm:h-52 lg:h-60"
        viewBox="0 0 1440 260"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 78c190-78 330-8 500 22 210 36 330-70 540-58 170 10 270 70 400 36v182H0V78Z"
          fill="#E4F3E1"
        />
        <path
          d="M0 128c200-62 340 0 520 22 230 28 340-52 530-36 160 14 260 54 390 22v124H0V128Z"
          fill="#C7E6C2"
        />
        <path
          d="M0 178c220-42 360 16 540 24 250 12 360-34 550-22 150 10 250 32 350 16v64H0v-82Z"
          fill="#9FCB98"
          opacity="0.88"
        />
      </svg>
    </div>
  );
}
