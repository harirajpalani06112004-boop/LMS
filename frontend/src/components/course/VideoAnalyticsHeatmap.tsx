import React from 'react';
import { 
  BarChart3, Flame, Clock, Users, ArrowUpRight, TrendingUp, AlertCircle, Sparkles 
} from 'lucide-react';

interface VideoAnalyticsHeatmapProps {
  lessonTitle: string;
  durationMinutes?: number;
  totalViews?: number;
  completionRate?: number;
}

export const VideoAnalyticsHeatmap: React.FC<VideoAnalyticsHeatmapProps> = ({
  lessonTitle,
  durationMinutes = 15,
  totalViews = 28,
  completionRate = 86,
}) => {
  // Simulated realistic replay engagement density across 12 timeline segments
  const heatmapSegments = [
    { time: '01:00', density: 35, label: 'Intro' },
    { time: '02:30', density: 45, label: 'Setup' },
    { time: '04:15', density: 92, label: 'Core Logic (High Replay 🔥)' },
    { time: '05:45', density: 88, label: 'Hook Syntax' },
    { time: '07:20', density: 60, label: 'State Sync' },
    { time: '09:00', density: 72, label: 'Async Handling' },
    { time: '10:30', density: 50, label: 'Edge Cases' },
    { time: '12:00', density: 40, label: 'Refactoring' },
    { time: '13:45', density: 30, label: 'Summary' },
    { time: '15:00', density: 25, label: 'Conclusion' },
  ];

  const peakSegment = heatmapSegments.reduce((prev, curr) => (curr.density > prev.density ? curr : prev));

  return (
    <div className="w-full rounded-3xl bg-white/80 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_12px_28px_-6px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] p-5 space-y-4 text-stone-900 animate-fade-in">
      
      {/* ── HEADER ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200/70">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-100/90 text-amber-900 flex items-center justify-center shadow-2xs">
            <BarChart3 size={18} />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-stone-900">
              Video Engagement & Replay Heatmap
            </h4>
            <p className="text-[11px] text-stone-500 font-medium">
              Second-by-second learner replay density and retention analytics
            </p>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold flex items-center gap-1 shadow-2xs">
          <TrendingUp size={12} className="text-emerald-700" />
          <span>{completionRate}% Avg Completion</span>
        </span>
      </div>

      {/* ── STATS ROW ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-0.5">
          <span className="text-[10px] uppercase font-bold text-stone-500">Total Views</span>
          <p className="text-base font-black text-stone-900">{totalViews}</p>
        </div>

        <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-0.5">
          <span className="text-[10px] uppercase font-bold text-stone-500">Duration</span>
          <p className="text-base font-black text-stone-900">{durationMinutes}m 00s</p>
        </div>

        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200/80 space-y-0.5">
          <span className="text-[10px] uppercase font-bold text-amber-800 flex items-center gap-1">
            <Flame size={11} className="text-amber-600" />
            <span>Peak Rewind Spot</span>
          </span>
          <p className="text-sm font-black text-amber-950 font-mono">@{peakSegment.time}</p>
        </div>

        <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-0.5">
          <span className="text-[10px] uppercase font-bold text-stone-500">Retention Alert</span>
          <p className="text-xs font-black text-emerald-700">Healthy (Low drop)</p>
        </div>
      </div>

      {/* ── HEATMAP GRAPH BARS ── */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-[11px] font-bold text-stone-600">
          <span className="flex items-center gap-1">
            <Flame size={12} className="text-amber-600" />
            <span>Replay Density Timeline (Most Rewound Concepts)</span>
          </span>
          <span className="text-[10px] font-mono text-stone-400">00:00 &rarr; {durationMinutes}:00</span>
        </div>

        <div className="h-20 w-full flex items-end gap-1.5 p-2 rounded-2xl bg-stone-100/70 border border-stone-200/80">
          {heatmapSegments.map((seg, idx) => {
            const isHot = seg.density >= 80;
            const isMedium = seg.density >= 50 && seg.density < 80;
            return (
              <div 
                key={idx} 
                className="flex-1 h-full flex flex-col justify-end items-center group relative cursor-pointer"
              >
                {/* Tooltip on hover */}
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-10 pointer-events-none min-w-max">
                  <div className="px-2 py-1 rounded-md bg-stone-900 text-amber-50 font-mono text-[9px] font-bold shadow-md">
                    {seg.time} • {seg.density}% Replays ({seg.label})
                  </div>
                  <div className="w-1.5 h-1.5 bg-stone-900 rotate-45 -mt-1" />
                </div>

                <div
                  style={{ height: `${seg.density}%` }}
                  className={`w-full rounded-t-lg transition-all duration-300 group-hover:opacity-80 ${
                    isHot
                      ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                      : isMedium
                      ? 'bg-amber-400/80'
                      : 'bg-stone-300'
                  }`}
                />
                <span className="text-[8px] font-mono font-bold text-stone-500 mt-1 truncate">
                  {seg.time.split(':')[0]}m
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── ACTIONABLE MENTOR RECOMMENDATION CARD ── */}
      <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5 text-xs">
        <Sparkles size={16} className="text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <h5 className="font-black text-stone-900">
            Mentor Insight: High Replay detected at {peakSegment.time} ({peakSegment.label})
          </h5>
          <p className="text-[11px] text-stone-600 leading-relaxed font-normal">
            Students rewound this segment significantly more than any other section. Recommended to touch upon this specific logic during the next Live Doubt Clearing session!
          </p>
        </div>
      </div>

    </div>
  );
};

