import React from 'react';
import { cn } from '../../lib/utils';

export const Tick = ({ left, label, topLabel }: { left: string, label: string, topLabel?: string }) => (
  <div style={{ left }} className="absolute h-full w-px top-0 -translate-x-1/2 flex flex-col justify-between pointer-events-none">
    <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs font-medium text-gray-400">
      {topLabel && <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 border border-gray-300 rounded-sm inline-block"></span> {topLabel}</span>}
    </div>
    <div className="w-full h-full border-r border-dashed border-gray-200"></div>
    <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 text-sm font-medium text-gray-500 flex items-center gap-1.5 whitespace-nowrap">
      <div className={cn("w-2 h-2 rounded-full border-[1.5px]", topLabel ? "border-cyan-400" : "border-gray-300")}></div>
      {label}
    </div>
  </div>
);
