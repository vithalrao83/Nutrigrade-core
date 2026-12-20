interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

/**
 * Brand logo inspired by the Nutrigrade design reference:
 * Circular soft mint badge with clean organic emerald leaf + two-tone "Nutrigrade" wordmark.
 */
export function Logo({ size = 'md', showText = true, className = '' }: LogoProps) {
  const badgeDims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
  const textDims = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-3xl' : 'text-[21px]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`${badgeDims} relative inline-flex items-center justify-center rounded-full border shadow-sm`}
        style={{
          background: 'radial-gradient(circle at 30% 25%, #e6f7ed 0%, #bde8cf 100%)',
          borderColor: '#98dab4',
        }}
      >
        <svg viewBox="0 0 64 64" className="h-[68%] w-[68%]" aria-hidden="true">
          <path
            d="M17 47C19 29 30 18 47 17C45 35 34 45 17 47Z"
            fill="none"
            stroke="#0b8a44"
            strokeWidth="4.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 47C23 39 30 33 38 26"
            fill="none"
            stroke="#0b8a44"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showText && (
        <span className={`${textDims} font-display font-bold tracking-tight leading-none`}>
          <span style={{ color: 'var(--brand)' }}>Nutri</span>
          <span style={{ color: 'var(--text-primary)' }}>grade</span>
        </span>
      )}
    </span>
  );
}
