'use client';

import React, { useState, useRef, useEffect, useId } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { useDashboardData } from '../../data/DashboardDataContext';

type PresetItem = {
  id: string;
  label: string;
  hint: string;
};

export function DateRangePicker({ className }: { className?: string }) {
  const { start: sharedStart, end: sharedEnd, setRange, dateBounds } = useDashboardData();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState('All imported data');
  const [startDate, setStartDate] = useState(sharedStart ?? dateBounds.minDate ?? '2025-01-01');
  const [endDate, setEndDate] = useState(sharedEnd ?? dateBounds.maxDate ?? '2025-12-31');
  const containerRef = useRef<HTMLDivElement>(null);
  const startId = useId();
  const endId = useId();

  useEffect(() => {
    if (!sharedStart && !sharedEnd) {
      setSelectedLabel('All imported data');
      if (dateBounds.minDate) setStartDate(dateBounds.minDate);
      if (dateBounds.maxDate) setEndDate(dateBounds.maxDate);
    } else {
      setStartDate(sharedStart ?? dateBounds.minDate ?? '2025-01-01');
      setEndDate(sharedEnd ?? dateBounds.maxDate ?? '2025-12-31');
      setSelectedLabel(`${sharedStart ?? '…'} to ${sharedEnd ?? '…'}`);
    }
  }, [sharedStart, sharedEnd, dateBounds.minDate, dateBounds.maxDate]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const anchorEnd = dateBounds.maxDate ?? '2025-12-31';
  const anchorStart = dateBounds.minDate ?? '2025-01-01';
  const anchorYear = anchorEnd.slice(0, 4);

  const presets: PresetItem[] = [
    { id: 'all', label: 'All imported data', hint: `${anchorStart} to ${anchorEnd}` },
    { id: 'last30', label: 'Last 30d of data', hint: `Ends ${anchorEnd}` },
    { id: 'last7', label: 'Last 7d of data', hint: `Ends ${anchorEnd}` },
    { id: 'q1', label: `Q1 ${anchorYear}`, hint: 'Jan to Mar' },
    { id: 'q2', label: `Q2 ${anchorYear} (Jun Peak)`, hint: 'Apr to Jun' },
    { id: 'q3', label: `Q3 ${anchorYear}`, hint: 'Jul to Sep' },
    { id: 'q4', label: `Q4 ${anchorYear} (Nov Peak)`, hint: 'Oct to Dec' },
    { id: 'jun', label: `Jun ${anchorYear} Launch`, hint: 'Top revenue surge' },
    { id: 'nov', label: `Nov ${anchorYear} Peak`, hint: 'Highest sales month' },
  ];

  const shiftDays = (iso: string, delta: number) => {
    const dt = new Date(`${iso}T12:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + delta);
    return dt.toISOString().slice(0, 10);
  };

  const applyPreset = (preset: PresetItem) => {
    if (preset.id === 'all') {
      setRange();
      setSelectedLabel('All imported data');
      setIsOpen(false);
      return;
    }
    let s = anchorStart;
    let e = anchorEnd;
    if (preset.id === 'last30') {
      s = shiftDays(anchorEnd, -29);
    } else if (preset.id === 'last7') {
      s = shiftDays(anchorEnd, -6);
    } else if (preset.id === 'q1') {
      s = `${anchorYear}-01-01`;
      e = `${anchorYear}-03-31`;
    } else if (preset.id === 'q2') {
      s = `${anchorYear}-04-01`;
      e = `${anchorYear}-06-30`;
    } else if (preset.id === 'q3') {
      s = `${anchorYear}-07-01`;
      e = `${anchorYear}-09-30`;
    } else if (preset.id === 'q4') {
      s = `${anchorYear}-10-01`;
      e = `${anchorYear}-12-31`;
    } else if (preset.id === 'jun') {
      s = `${anchorYear}-06-01`;
      e = `${anchorYear}-06-30`;
    } else if (preset.id === 'nov') {
      s = `${anchorYear}-11-01`;
      e = `${anchorYear}-11-30`;
    }
    setStartDate(s);
    setEndDate(e);
    setRange(s, e);
    setSelectedLabel(preset.label);
    setIsOpen(false);
  };

  return (
    <div className={cn('relative', isOpen ? 'z-50' : 'z-30', className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label="Select date range"
        className="flex items-center gap-2 px-3.5 py-2 bg-white border border-gray-200 rounded-xl shadow-sm text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors tnum"
      >
        <Calendar className="w-4 h-4 text-gray-500" aria-hidden="true" />
        <span>{selectedLabel}</span>
        <ChevronDown className={cn('w-4 h-4 text-gray-400 transition-transform duration-200', isOpen && 'rotate-180')} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[360px] max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden z-50"
          >
            <div className="flex flex-col sm:flex-row">
              <div className="sm:w-1/2 p-2.5 border-b sm:border-b-0 sm:border-r border-gray-100 flex flex-col gap-1 max-h-72 overflow-y-auto bg-gray-50/50">
                {presets.map((preset) => {
                  const active = selectedLabel === preset.label;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={cn(
                        'text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
                        active ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100',
                      )}
                    >
                      <div>{preset.label}</div>
                      <div className={cn('text-[10px] font-normal mt-0.5', active ? 'text-gray-300' : 'text-gray-500')}>
                        {preset.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="sm:w-1/2 p-4 flex flex-col gap-3">
                <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Custom Window</div>
                <div>
                  <label htmlFor={startId} className="block text-xs font-medium text-gray-700 mb-1">
                    Start date
                  </label>
                  <input
                    id={startId}
                    type="date"
                    min={anchorStart}
                    max={endDate}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm text-gray-900 tnum"
                  />
                </div>
                <div>
                  <label htmlFor={endId} className="block text-xs font-medium text-gray-700 mb-1">
                    End date
                  </label>
                  <input
                    id={endId}
                    type="date"
                    min={startDate}
                    max={anchorEnd}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm text-gray-900 tnum"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (startDate && endDate && startDate <= endDate) {
                      setRange(startDate, endDate);
                      setSelectedLabel(`${startDate} to ${endDate}`);
                      setIsOpen(false);
                    }
                  }}
                  className="mt-auto w-full py-2 bg-gray-900 text-white rounded-xl text-xs font-semibold hover:bg-gray-800 transition-colors"
                >
                  Apply range
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
