import React, { useState } from 'react';
import { resolveAssetUrl } from '../services/api';

const COLORS = [
  'from-blue-600 to-indigo-600',
  'from-violet-600 to-purple-600',
  'from-emerald-600 to-teal-600',
  'from-amber-600 to-orange-600',
  'from-rose-600 to-pink-600',
  'from-cyan-600 to-blue-600'
];

function getGradient(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

function getInitials(name = '') {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return (name[0] || 'U').toUpperCase();
}

export default function Avatar({ src, name = '', size = 'md', className = '' }) {
  const [imageError, setImageError] = useState(false);

  const sizeClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-7 h-7 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-16 h-16 text-base',
    '2xl': 'w-20 h-20 text-lg'
  };

  const selectedSize = sizeClasses[size] || sizeClasses.md;
  const resolvedSrc = resolveAssetUrl(src);
  const showImage = resolvedSrc && !imageError && typeof resolvedSrc === 'string' && resolvedSrc.trim() !== '';

  if (showImage) {
    return (
      <img
        src={resolvedSrc}
        alt={name || 'Avatar'}
        onError={() => setImageError(true)}
        className={`${selectedSize} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 ${className}`}
      />
    );
  }

  const gradient = getGradient(name);
  const initials = getInitials(name);

  return (
    <div
      className={`${selectedSize} rounded-full bg-gradient-to-tr ${gradient} text-white font-bold flex items-center justify-center shrink-0 border border-white/20 select-none shadow-xs ${className}`}
      title={name}
    >
      {initials}
    </div>
  );
}
