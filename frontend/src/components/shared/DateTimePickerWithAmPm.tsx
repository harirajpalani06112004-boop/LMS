import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { formatDisplayDate } from '../../utils/dateTimeUtils';

interface DateTimePickerWithAmPmProps {
  value: string; // "YYYY-MM-DDTHH:mm" or ISO string
  onChange: (val: string) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
}

export const DateTimePickerWithAmPm: React.FC<DateTimePickerWithAmPmProps> = ({
  value,
  onChange,
  label = 'Meeting Date & Time',
  required = false,
  disabled = false,
}) => {
  // Parse incoming value into date, hour (1-12), minute (00-59), ampm (AM/PM)
  const parseVal = (v: string) => {
    if (!v) {
      const now = new Date();
      now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15);
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      let h = now.getHours();
      const min = String(now.getMinutes() % 60).padStart(2, '0');
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return {
        date: `${y}-${m}-${d}`,
        hour: String(h).padStart(2, '0'),
        minute: min,
        ampm: ampm as 'AM' | 'PM',
      };
    }

    try {
      const parts = v.split('T');
      const datePart = parts[0];
      const timePart = parts[1] ? parts[1].slice(0, 5) : '10:00';
      const [h24Str, minStr] = timePart.split(':');
      const h24 = parseInt(h24Str || '10', 10);
      const min = minStr || '00';
      const ampm = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 || 12;
      return {
        date: datePart,
        hour: String(h12).padStart(2, '0'),
        minute: min,
        ampm: ampm as 'AM' | 'PM',
      };
    } catch {
      return {
        date: '',
        hour: '10',
        minute: '00',
        ampm: 'AM' as 'AM' | 'PM',
      };
    }
  };

  const initial = parseVal(value);
  const [date, setDate] = useState(initial.date);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [ampm, setAmPm] = useState<'AM' | 'PM'>(initial.ampm);

  useEffect(() => {
    if (value) {
      const p = parseVal(value);
      setDate(p.date);
      setHour(p.hour);
      setMinute(p.minute);
      setAmPm(p.ampm);
    }
  }, [value]);

  const emitChange = (newDate: string, newHour: string, newMin: string, newAmPm: 'AM' | 'PM') => {
    if (!newDate) return;
    let h24 = parseInt(newHour, 10);
    if (newAmPm === 'PM' && h24 < 12) h24 += 12;
    if (newAmPm === 'AM' && h24 === 12) h24 = 0;
    const timeFormatted = `${newDate}T${String(h24).padStart(2, '0')}:${newMin}`;
    onChange(timeFormatted);
  };

  const handleDateChange = (newD: string) => {
    setDate(newD);
    emitChange(newD, hour, minute, ampm);
  };

  const handleHourChange = (newH: string) => {
    setHour(newH);
    emitChange(date, newH, minute, ampm);
  };

  const handleMinuteChange = (newM: string) => {
    setMinute(newM);
    emitChange(date, hour, newM, ampm);
  };

  const handleAmPmChange = (newAmPm: 'AM' | 'PM') => {
    setAmPm(newAmPm);
    emitChange(date, hour, minute, newAmPm);
  };

  return (
    <div className="space-y-1.5 text-xs">
      <label className="block text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
        {label} {required && '*'}
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {/* Date Selector */}
        <div className="relative flex items-center">
          <input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            required={required}
            disabled={disabled}
            className="w-full h-10 px-3 pr-2 bg-muted/40 border border-border rounded-xl outline-none font-bold text-foreground text-xs focus:border-primary/50 transition-all cursor-pointer"
          />
        </div>

        {/* Time Selector with 12-Hour, Minute, and AM/PM Selector */}
        <div className="flex items-center gap-1.5">
          {/* Hour Select */}
          <div className="relative flex-1">
            <select
              value={hour}
              onChange={(e) => handleHourChange(e.target.value)}
              disabled={disabled}
              className="w-full h-10 px-2 bg-muted/40 border border-border rounded-xl outline-none font-black text-foreground text-xs text-center cursor-pointer focus:border-primary/50 transition-all"
              title="Hour (1-12)"
            >
              {Array.from({ length: 12 }, (_, i) => {
                const h = String(i + 1).padStart(2, '0');
                return (
                  <option key={h} value={h} className="bg-card text-foreground font-semibold">
                    {h}
                  </option>
                );
              })}
            </select>
          </div>

          <span className="font-black text-muted-foreground text-sm select-none">:</span>

          {/* Minute Select */}
          <div className="relative flex-1">
            <select
              value={minute}
              onChange={(e) => handleMinuteChange(e.target.value)}
              disabled={disabled}
              className="w-full h-10 px-2 bg-muted/40 border border-border rounded-xl outline-none font-black text-foreground text-xs text-center cursor-pointer focus:border-primary/50 transition-all"
              title="Minute (00-59)"
            >
              {[
                '00', '05', '10', '15', '20', '25',
                '30', '35', '40', '45', '50', '55'
              ].map((m) => (
                <option key={m} value={m} className="bg-card text-foreground font-semibold">
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* AM / PM Segmented Toggle */}
          <div className="flex bg-muted/60 p-0.5 rounded-xl border border-border shrink-0 select-none">
            <button
              type="button"
              onClick={() => handleAmPmChange('AM')}
              disabled={disabled}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                ampm === 'AM'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              AM
            </button>
            <button
              type="button"
              onClick={() => handleAmPmChange('PM')}
              disabled={disabled}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                ampm === 'PM'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              PM
            </button>
          </div>
        </div>
      </div>

      {/* Live Formatted Summary Badge */}
      {date && (
        <div className="flex items-center gap-1.5 text-[11px] text-primary font-bold pt-0.5">
          <Clock size={12} className="shrink-0" />
          <span>Scheduled for: {formatDisplayDate(value || date)}, {hour}:{minute} {ampm}</span>
        </div>
      )}
    </div>
  );
};

export default DateTimePickerWithAmPm;

