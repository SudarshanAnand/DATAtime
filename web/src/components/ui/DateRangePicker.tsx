'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, X } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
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
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
    originX: 'left' | 'right';
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const startId = useId();
  const endId = useId();
  const dialogTitleId = useId();

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 8;
    const width = Math.min(400, vw - margin * 2);
    const estHeight = popoverRef.current?.offsetHeight || 312;

    let left = rect.left;
    let originX: 'left' | 'right' = 'left';
    if (rect.left + width > vw - margin) {
      left = rect.right - width;
      originX = 'right';
    }
    left = Math.max(margin, Math.min(left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const shouldFlipTop = spaceBelow < Math.min(estHeight, 300) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(220, shouldFlipTop ? spaceAbove : spaceBelow);
    const renderedHeight = Math.min(estHeight, maxHeight);
    const top = shouldFlipTop
      ? Math.max(margin, rect.top - gap - renderedHeight)
      : Math.max(margin, rect.bottom + gap);

    setPopoverPos({
      top,
      left,
      width,
      maxHeight,
      placement: shouldFlipTop ? 'top' : 'bottom',
      originX,
    });
  }, []);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen, isMobile]);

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

  useLayoutEffect(() => {
    if (!isOpen || isMobile || !mounted) {
      setPopoverPos(null);
      return;
    }
    updatePopoverPosition();
    const raf = window.requestAnimationFrame(updatePopoverPosition);
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, { capture: true, passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, { capture: true });
    };
  }, [isOpen, isMobile, mounted, updatePopoverPosition]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target)) &&
        (!modalRef.current || !modalRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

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

  const pickerBody = (
    <div className="flex flex-col sm:flex-row">
      <div className="sm:w-1/2 p-3 sm:p-2.5 border-b sm:border-b-0 sm:border-r border-gray-100 flex flex-col gap-1 max-h-56 sm:max-h-72 overflow-y-auto overscroll-contain bg-gray-50/50">
        {presets.map((preset) => {
          const active = selectedLabel === preset.label;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={cn(
                'shrink-0 text-left min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl sm:rounded-lg text-xs font-semibold transition-colors',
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
            className="w-full min-h-[44px] sm:min-h-0 bg-white border border-gray-300 rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 sm:py-1.5 text-base sm:text-sm text-gray-900 tnum"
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
            className="w-full min-h-[44px] sm:min-h-0 bg-white border border-gray-300 rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 sm:py-1.5 text-base sm:text-sm text-gray-900 tnum"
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
          className="btn-press mt-auto w-full min-h-[44px] sm:min-h-0 py-2.5 sm:py-2 bg-gray-900 text-white rounded-xl text-sm sm:text-xs font-semibold hover:bg-gray-800 transition-colors"
        >
          Apply range
        </button>
      </div>
    </div>
  );

  return (
    <div className={cn('relative', isOpen && !isMobile ? 'z-50' : 'z-30', className)} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label="Select date range"
        className="btn-press flex items-center gap-2 min-h-[40px] sm:min-h-0 px-3.5 py-2 bg-white border border-gray-200 rounded-xl shadow-sm text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors tnum"
      >
        <Calendar className="w-4 h-4 text-gray-500" aria-hidden="true" />
        <span>{selectedLabel}</span>
        <ChevronDown className={cn('w-4 h-4 text-gray-400 transition-transform duration-200', isOpen && 'rotate-180')} aria-hidden="true" />
      </button>

      {mounted && !isMobile &&
        createPortal(
          <AnimatePresence>
            {isOpen && popoverPos && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label="Select date range"
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: popoverPos.placement === 'top' ? 6 : -6, scale: 0.97 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: popoverPos.placement === 'top' ? 4 : -4, scale: 0.97 }
                }
                transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
                style={{
                  position: 'fixed',
                  top: popoverPos.top,
                  left: popoverPos.left,
                  width: popoverPos.width,
                  maxHeight: popoverPos.maxHeight,
                  transformOrigin: `${popoverPos.placement === 'top' ? 'bottom' : 'top'} ${popoverPos.originX}`,
                }}
                className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-y-auto overscroll-contain z-[80]"
              >
                {pickerBody}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {mounted && isMobile &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
                className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
                onClick={() => setIsOpen(false)}
              >
                <motion.div
                  ref={modalRef}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={dialogTitleId}
                  onClick={(e) => e.stopPropagation()}
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                  className="w-full max-w-[360px] max-h-[82dvh] overflow-y-auto overscroll-contain bg-white rounded-3xl shadow-2xl border border-gray-200"
                >
                  <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-white/95 backdrop-blur-sm border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-violet-700" aria-hidden="true" />
                      <h2 id={dialogTitleId} className="text-sm font-semibold text-gray-900">
                        Select Date Range
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      aria-label="Close date range picker"
                      className="w-10 h-10 -mr-1.5 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {pickerBody}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
