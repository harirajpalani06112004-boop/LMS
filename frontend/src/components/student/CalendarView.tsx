import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTimeUtils';

interface CalendarEvent {
  id: number;
  title: string;
  type: 'LIVE_CLASS' | 'ASSIGNMENT' | 'QUIZ';
  datetime: string;
  course_title?: string;
  url?: string;
}

interface CalendarViewProps {
  events: CalendarEvent[];
}

export const CalendarView: React.FC<CalendarViewProps> = ({ events }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  
  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);

  const [selectedDayEvents, setSelectedDayEvents] = useState<CalendarEvent[]>(() => {
    return events.filter(e => {
      const ed = new Date(e.datetime);
      return (
        ed.getDate() === today.getDate() &&
        ed.getMonth() === today.getMonth() &&
        ed.getFullYear() === today.getFullYear()
      );
    });
  });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Days in month
  const totalDays = new Date(year, month + 1, 0).getDate();
  const startDayOfWeek = new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handleSelectDay = (day: number) => {
    const targetDate = new Date(year, month, day);
    setSelectedDate(targetDate);

    const dayEvents = events.filter(event => {
      const eDate = new Date(event.datetime);
      return (
        eDate.getDate() === day &&
        eDate.getMonth() === month &&
        eDate.getFullYear() === year
      );
    });
    setSelectedDayEvents(dayEvents);
  };

  const isSelectedDatePast = selectedDate ? selectedDate < todayMidnight : false;

  return (
    <div className="w-full grid gap-4 lg:grid-cols-12 animate-fade-in text-xs select-none">
      {/* 🗓️ Left Column - Calendar Layout (7 cols) */}
      <div className="lg:col-span-7 p-5 rounded-3xl bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] space-y-4 text-stone-900">
        {/* Navigation header */}
        <div className="flex items-center justify-between border-b border-stone-200/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-stone-100/80 border border-stone-200/60 flex items-center justify-center text-stone-700">
              <Calendar size={15} />
            </div>
            <h3 className="font-black text-sm text-stone-900 tracking-tight">
              {monthNames[month]} {year}
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <button 
              onClick={prevMonth} 
              className="p-1.5 hover:bg-stone-100 rounded-xl transition-all border border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <button 
              onClick={nextMonth} 
              className="p-1.5 hover:bg-stone-100 rounded-xl transition-all border border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1 text-center font-bold text-stone-400 text-[10px] uppercase tracking-wider mb-1">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells for preceding month */}
          {Array.from({ length: startDayOfWeek }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-10 border border-transparent" />
          ))}

          {/* Actual day cells */}
          {Array.from({ length: totalDays }).map((_, idx) => {
            const day = idx + 1;
            const cellDate = new Date(year, month, day);
            const isToday = cellDate.getDate() === today.getDate() && cellDate.getMonth() === today.getMonth() && cellDate.getFullYear() === today.getFullYear();
            const isSelected = selectedDate && cellDate.getDate() === selectedDate.getDate() && cellDate.getMonth() === selectedDate.getMonth() && cellDate.getFullYear() === selectedDate.getFullYear();

            // Find events for this day
            const dayEvents = events.filter(e => {
              const d = new Date(e.datetime);
              return d.getDate() === day && d.getMonth() === month && d.getFullYear() === year;
            });

            // Active dot ONLY appears for today or future sessions, NEVER past days!
            const hasActiveLive = dayEvents.some(e => {
              const d = new Date(e.datetime);
              return d >= todayMidnight;
            });

            return (
              <button
                key={`day-${day}`}
                onClick={() => handleSelectDay(day)}
                className={`h-10 border rounded-xl relative flex flex-col items-center justify-between p-1 transition-all cursor-pointer ${
                  isSelected 
                    ? 'bg-stone-900 text-amber-50 border-stone-900 font-black shadow-xs scale-105 z-10' 
                    : isToday 
                      ? 'bg-amber-100/90 border-amber-300 text-amber-950 font-bold' 
                      : 'border-transparent hover:border-stone-200 hover:bg-white text-stone-700'
                }`}
              >
                <span className="text-[11px] font-bold leading-none self-start ml-1">{day}</span>
                <div className="flex gap-1 justify-center pb-0.5">
                  {hasActiveLive && (
                    <div className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-amber-400' : 'bg-amber-600'} animate-pulse`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Calendar Legend */}
        <div className="flex items-center gap-3 text-[10px] text-stone-500 font-semibold pt-2 border-t border-stone-100">
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-amber-600" />
            <span>Active Scheduled Session (Today / Future)</span>
          </div>
        </div>
      </div>

      {/* 🗓️ Right Column - Selected Day details (5 cols) */}
      <div className="lg:col-span-5 p-5 rounded-3xl bg-white/75 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_8px_20px_-4px_rgba(120,105,90,0.06),inset_0_1px_1px_rgba(255,255,255,1)] space-y-3 text-stone-900 flex flex-col">
        <h3 className="text-xs font-black border-b border-stone-200/60 pb-2.5 text-stone-900 flex items-center justify-between">
          <span>{selectedDate ? `Schedule: ${formatDisplayDate(selectedDate.toISOString())}` : 'Select a Date'}</span>
          {selectedDate && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              isSelectedDatePast 
                ? 'bg-stone-100 text-stone-500 border-stone-200' 
                : 'bg-amber-100/90 text-amber-950 border-amber-300/80'
            }`}>
              {selectedDayEvents.length} Sessions {isSelectedDatePast ? '(Concluded)' : ''}
            </span>
          )}
        </h3>

        <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[340px] pr-1">
          {selectedDayEvents.map(event => {
            const eventDate = new Date(event.datetime);
            const isEventPast = eventDate < todayMidnight;

            return (
              <div
                key={`${event.type}-${event.id}`}
                className="p-3.5 border rounded-2xl space-y-1.5 transition-all bg-white/80 border-stone-200/80 hover:border-stone-300 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isEventPast
                      ? 'bg-stone-100 text-stone-600 border border-stone-200'
                      : 'bg-amber-100/90 text-amber-950 border border-amber-300/80'
                  }`}>
                    {isEventPast ? 'Concluded Doubt Session' : 'Doubt Session'}
                  </span>
                  <div className="flex items-center gap-1 text-[10px] text-stone-500 font-semibold">
                    <Clock size={11} className="text-stone-400" />
                    <span>{formatDisplayTime(event.datetime)}</span>
                  </div>
                </div>
                <h4 className="font-bold text-xs text-stone-900 leading-snug">{event.title}</h4>
                <p className="text-[10px] text-stone-500 font-medium">{event.course_title}</p>
                
                {isEventPast ? (
                  <div className="mt-2 text-[10px] text-stone-500 font-medium flex items-center gap-1">
                    <CheckCircle2 size={11} className="text-emerald-600" />
                    <span>Concluded • Saved in Replays & Resolutions</span>
                  </div>
                ) : (
                  event.type === 'LIVE_CLASS' && event.url && (
                    <a
                      href={event.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-50 font-bold text-[10px] shadow-2xs transition-all cursor-pointer"
                    >
                      <span>Join Live Room</span>
                      <ArrowRight size={11} />
                    </a>
                  )
                )}
              </div>
            );
          })}

          {selectedDate && selectedDayEvents.length === 0 && (
            <div className="text-center py-8 space-y-2 text-stone-400">
              <Calendar size={24} className="mx-auto text-stone-400 opacity-60" />
              <p className="text-xs font-semibold text-stone-600">No sessions scheduled on this date.</p>
              <p className="text-[10px] text-stone-400">
                {isSelectedDatePast 
                  ? 'This date has passed. Check Session Replays below.' 
                  : 'Pick any date with an amber dot to view mentor schedule.'}
              </p>
            </div>
          )}

          {!selectedDate && (
            <p className="text-xs text-stone-400 italic text-center py-8">Pick a day from the calendar to view sessions.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default CalendarView;
