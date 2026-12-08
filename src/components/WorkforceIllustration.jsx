import React from 'react';
import recruiterImg from '../assets/recruiter-workforce-transparent.png';

/**
 * WorkforceIllustration - Clean, Elegant & Animated HRMS Welcome Showcase
 * Pure visual focus: welcome message + large animated artwork with rotating ambient halo.
 */
const WorkforceIllustration = () => {
  return (
    <div className="relative w-full h-full flex flex-col justify-center items-center text-center p-8 sm:p-12 lg:p-16 select-none overflow-hidden">
      
      {/* ── Multi-layer Ambient Animated Glowing Orbs ── */}
      <div className="absolute top-1/4 left-1/4 w-[420px] h-[420px] bg-indigo-500/20 dark:bg-indigo-600/30 rounded-full blur-[130px] pointer-events-none animate-blob" />
      <div className="absolute bottom-1/4 right-1/4 w-[450px] h-[450px] bg-purple-500/20 dark:bg-purple-600/30 rounded-full blur-[140px] pointer-events-none animate-blob-slow" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-blue-500/15 dark:bg-blue-600/20 rounded-full blur-[150px] pointer-events-none animate-pulse-glow" />

      {/* ── Background Cyber Matrix Grid ── */}
      <div
        className="absolute inset-0 opacity-[0.06] dark:opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '24px 24px'
        }}
      />

      {/* ── Content Container (Vertically & Horizontally Balanced) ── */}
      <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-2xl my-auto">
        
        {/* Welcome Headline */}
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
          Welcome to{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 dark:from-indigo-400 dark:via-purple-300 dark:to-blue-400">
            HRMS
          </span>
        </h1>

        {/* Subtitle */}
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
          Empowering your workforce, streamlining attendance, and managing payroll — all on one unified, intelligent platform.
        </p>

        {/* ── Centerpiece Artwork with Glowing Ambient Halos ── */}
        <div className="relative w-full flex items-center justify-center pt-2">
          {/* Multi-Layer Rotating Halos */}
          <div className="absolute w-[340px] h-[340px] sm:w-[420px] sm:h-[420px] rounded-full bg-gradient-to-tr from-indigo-500/25 via-purple-500/20 to-blue-500/25 blur-3xl animate-spin-slow pointer-events-none" />
          <div className="absolute w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] rounded-full bg-gradient-to-bl from-pink-500/15 via-indigo-500/15 to-emerald-500/15 blur-2xl animate-pulse-glow pointer-events-none" />

          {/* Centered Artwork Container */}
          <div className="relative z-10 animate-float-slow flex items-center justify-center p-2">
            <img
              src={recruiterImg}
              alt="AI Samrat HRMS Workforce"
              className="w-full h-auto max-h-[300px] sm:max-h-[360px] lg:max-h-[420px] object-contain drop-shadow-[0_20px_45px_rgba(0,0,0,0.12)] dark:drop-shadow-[0_30px_60px_rgba(0,0,0,0.65)] transform transition-transform duration-500 hover:scale-[1.03]"
              loading="eager"
            />
          </div>
        </div>

      </div>

    </div>
  );
};

export default WorkforceIllustration;
