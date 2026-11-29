import React from 'react';

interface FluixLogoProps {
  size?: number;
  className?: string;
  withShadow?: boolean;
}

export const FluixLogo: React.FC<FluixLogoProps> = ({
  size = 40,
  className = '',
  withShadow = true,
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center bg-white rounded-[24%] shrink-0 border border-zinc-200/80 ${
        withShadow ? 'shadow-[0_4px_20px_rgba(0,0,0,0.18)]' : ''
      } ${className}`}
      aria-label="Fluix Launcher Icon"
    >
      <svg
        viewBox="0 0 64 64"
        className="w-[72%] h-[72%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 3L38.4 25.6L61 32L38.4 38.4L32 61L25.6 38.4L3 32L25.6 25.6L32 3Z"
          fill="#09090B"
        />
      </svg>
    </div>
  );
};
