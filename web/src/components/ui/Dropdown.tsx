import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export const Dropdown = ({ label, options, onSelect }: { label: string, options: string[], onSelect?: (option: string) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState(label);
  useEffect(() => setSelected(label), [label]);
  return (
    <div className="relative">
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="text-gray-400 font-medium flex items-center gap-2 cursor-pointer hover:text-gray-600 transition-colors select-none"
      >
        {selected} <ChevronDown className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")} />
      </div>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute top-full mt-2 left-0 w-48 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-50"
          >
            {options.map(opt => (
              <div
                key={opt}
                onClick={() => { setSelected(opt); setIsOpen(false); onSelect?.(opt); }}
                className="px-4 py-3 hover:bg-gray-50 cursor-pointer text-sm font-medium text-gray-700 transition-colors"
              >
                {opt}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
