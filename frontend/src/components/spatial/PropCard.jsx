import React from 'react';
import { ShieldCheck, Wifi, Sparkles } from 'lucide-react';

export default function PropCard({
  accountName = 'Apex 50K Plan',
  accountSize = '$50,000',
  type = 'Evaluation',
  verdict = 'EVAL CRUSHER',
  accountNumber = '•••• 4821',
  variant = 'obsidian', // 'obsidian' | 'emerald' | 'cyan'
}) {
  const isEmerald = variant === 'emerald';
  const isCyan = variant === 'cyan';

  return (
    <div
      className={`relative w-64 h-36 rounded-2xl p-4 flex flex-col justify-between overflow-hidden select-none transition-transform duration-300 hover:scale-[1.03] cursor-pointer ${
        isEmerald
          ? 'bg-gradient-to-br from-emerald-950/80 via-emerald-900/40 to-black/80 border border-emerald-500/30 shadow-[0_10px_25px_-5px_rgba(16,185,129,0.3)]'
          : isCyan
          ? 'bg-gradient-to-br from-cyan-950/80 via-sky-900/40 to-black/80 border border-cyan-500/30 shadow-[0_10px_25px_-5px_rgba(6,182,212,0.3)]'
          : 'bg-gradient-to-br from-neutral-900/90 via-zinc-900/60 to-black/90 border border-white/15 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.5)]'
      }`}
    >
      {/* Specular Glare Overlay */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />

      {/* Top Header */}
      <div className="flex items-center justify-between z-10">
        <div className="flex items-center space-x-2">
          {/* Golden EMV Chip */}
          <div className="w-8 h-6 rounded bg-gradient-to-tr from-amber-600 via-amber-300 to-amber-500 p-[1px] shadow-sm flex items-center justify-center">
            <div className="w-full h-full rounded-[3px] border border-amber-800/40 grid grid-cols-2 gap-[2px] p-[2px]">
              <div className="bg-amber-400/80 rounded-[1px]" />
              <div className="bg-amber-400/80 rounded-[1px]" />
              <div className="bg-amber-400/80 rounded-[1px]" />
              <div className="bg-amber-400/80 rounded-[1px]" />
            </div>
          </div>
          <Wifi className="w-4 h-4 text-white/40 rotate-90" />
        </div>

        {/* Status Badge */}
        <span
          className={`text-[9px] uppercase tracking-wider font-mono px-2 py-0.5 rounded-full font-bold border ${
            isEmerald
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : 'bg-white/10 text-white/80 border-white/20'
          }`}
        >
          {verdict ? verdict.split(' ')[0] : 'ACTIVE'}
        </span>
      </div>

      {/* Account Info */}
      <div className="z-10 mt-1">
        <div className="text-[11px] font-mono text-white/50 tracking-wider">
          {accountName}
        </div>
        <div className="text-lg font-bold tracking-tight text-white font-mono flex items-center gap-1.5">
          {accountSize}
          <span className="text-[10px] font-normal text-white/60 font-sans">({type})</span>
        </div>
      </div>

      {/* Footer Details */}
      <div className="flex items-end justify-between z-10">
        <div className="text-[10px] font-mono text-white/40 tracking-widest">
          {accountNumber}
        </div>

        {/* Intersecting Brand Circles (Mastercard Style) */}
        <div className="flex items-center -space-x-2">
          <div className="w-5 h-5 rounded-full bg-rose-500/80 backdrop-blur-sm shadow-sm" />
          <div className="w-5 h-5 rounded-full bg-amber-400/80 backdrop-blur-sm mix-blend-screen shadow-sm" />
        </div>
      </div>
    </div>
  );
}

