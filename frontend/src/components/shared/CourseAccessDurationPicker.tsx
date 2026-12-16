import React from 'react';
import { Calendar, Clock } from 'lucide-react';
import {
  addDaysToDateInput,
  diffDaysBetweenInputs,
  formatDisplayDate,
  getTodayDateInput,
} from '../../utils/dateTimeUtils';

export const ACCESS_DURATION_PRESETS = [
  { label: '30 Days', val: '30' },
  { label: '90 Days', val: '90' },
  { label: '6 Months', val: '180' },
  { label: '1 Year', val: '365' },
  { label: '2 Years', val: '730' },
];

interface CourseAccessDurationPickerProps {
  label?: string;
  startDate: string;
  endDate: string;
  duration: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onDurationChange: (val: string) => void;
  compact?: boolean;
}

/**
 * Shared two-way date-wise Course/Live Access Duration picker.
 * Syncs Quick Presets & Days <-> Start Date & End Date seamlessly.
 */
export const CourseAccessDurationPicker: React.FC<CourseAccessDurationPickerProps> = ({
  label = 'Course Access Duration',
  startDate,
  endDate,
  duration,
  onStartDateChange,
  onEndDateChange,
  onDurationChange,
  compact = false,
}) => {
  const effectiveStart = startDate || getTodayDateInput();
  const parsedDays = parseInt(duration, 10);
  const effectiveEnd =
    endDate || addDaysToDateInput(effectiveStart, !isNaN(parsedDays) && parsedDays > 0 ? parsedDays : 365);

  const computedDays = diffDaysBetweenInputs(effectiveStart, effectiveEnd);
  const todayStr = getTodayDateInput();
  const isEndInPast = effectiveEnd < todayStr;

  const handlePresetClick = (daysStr: string) => {
    const daysNum = parseInt(daysStr, 10) || 365;
    onDurationChange(daysStr);
    onEndDateChange(addDaysToDateInput(effectiveStart, daysNum));
  };

  const handleDaysInput = (val: string) => {
    onDurationChange(val);
    const daysNum = parseInt(val, 10);
    if (!isNaN(daysNum) && daysNum > 0) {
      onEndDateChange(addDaysToDateInput(effectiveStart, daysNum));
    }
  };

  const handleStartChange = (newStart: string) => {
    onStartDateChange(newStart);
    if (!newStart) return;
    const daysNum = parseInt(duration, 10);
    if (!isNaN(daysNum) && daysNum > 0) {
      onEndDateChange(addDaysToDateInput(newStart, daysNum));
    } else if (effectiveEnd) {
      const diff = diffDaysBetweenInputs(newStart, effectiveEnd);
      if (diff > 0) onDurationChange(String(diff));
    }
  };

  const handleEndChange = (newEnd: string) => {
    onEndDateChange(newEnd);
    if (newEnd && effectiveStart) {
      const diff = diffDaysBetweenInputs(effectiveStart, newEnd);
      if (diff > 0) {
        onDurationChange(String(diff));
      } else {
        onDurationChange('0');
      }
    }
  };

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-[11px] font-bold text-muted-foreground uppercase">
          {label}
        </label>
        {effectiveStart && effectiveEnd && (
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              isEndInPast
                ? 'bg-destructive/10 text-destructive border-destructive/25'
                : 'bg-primary/10 text-primary border-primary/25'
            }`}
          >
            <Clock size={10} />
            {formatDisplayDate(effectiveStart)} → {formatDisplayDate(effectiveEnd)} ({computedDays}{' '}
            {computedDays === 1 ? 'Day' : 'Days'})
          </span>
        )}
      </div>

      {/* Quick Presets */}
      <div className="grid grid-cols-5 gap-2">
        {ACCESS_DURATION_PRESETS.map((p) => (
          <button
            key={p.val}
            type="button"
            onClick={() => handlePresetClick(p.val)}
            className={`py-2 px-1 text-center text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              duration === p.val
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'bg-muted/30 border-border hover:bg-muted text-foreground'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Date-wise Start Date, End Date, and Custom Days */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1 flex items-center gap-1">
            <Calendar size={10} className="text-primary" />
            <span>Start Date</span>
          </label>
          <input
            type="date"
            value={effectiveStart}
            onChange={(e) => handleStartChange(e.target.value)}
            required
            className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs font-mono font-bold outline-none focus:border-primary/50"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1 flex items-center gap-1">
            <Calendar size={10} className="text-primary" />
            <span>End Date</span>
          </label>
          <input
            type="date"
            value={effectiveEnd}
            min={effectiveStart}
            onChange={(e) => handleEndChange(e.target.value)}
            required
            className="w-full h-10 px-3 bg-muted/40 border border-border rounded-xl text-xs font-mono font-bold outline-none focus:border-primary/50"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
            Total Days
          </label>
          <div className="relative">
            <input
              type="number"
              min="1"
              value={duration}
              onChange={(e) => handleDaysInput(e.target.value)}
              placeholder="Days..."
              className="w-full h-10 px-3 pr-12 bg-muted/40 border border-border rounded-xl text-xs font-mono font-bold outline-none focus:border-primary/50"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground font-semibold">
              Days
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseAccessDurationPicker;
