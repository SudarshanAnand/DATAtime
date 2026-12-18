import React from 'react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

export const AdviceBubble = ({ children, className, delay = 0 }: { children: React.ReactNode, className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.9, y: 15 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    transition={{ duration: 0.6, delay, ease: "easeOut" }}
    className={cn(
      "absolute bg-white rounded-2xl p-4 shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-gray-100 flex items-center gap-4 z-10 hover:shadow-lg transition-shadow cursor-default",
      className
    )}
  >
    {children}
  </motion.div>
);
