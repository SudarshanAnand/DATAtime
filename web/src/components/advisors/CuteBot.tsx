import React from 'react';
import { motion } from 'motion/react';

export const CuteBot = () => (
  <motion.div 
    animate={{ y: [-8, 8, -8] }}
    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
    className="relative w-48 h-48 z-20"
  >
    <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-2xl" overflow="visible">
      <defs>
        <radialGradient id="botBody" cx="30%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFAD7A" />
          <stop offset="40%" stopColor="#FA7C35" />
          <stop offset="100%" stopColor="#D95514" />
        </radialGradient>
        <linearGradient id="botFace" x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#1B2B65" />
          <stop offset="50%" stopColor="#0B1336" />
          <stop offset="100%" stopColor="#060A1F" />
        </linearGradient>
      </defs>

      {/* Left Arm/Hand */}
      <motion.path 
        d="M 30 140 Q -15 160 5 190" 
        fill="none" 
        stroke="white" 
        strokeWidth="18" 
        strokeLinecap="round"
        style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.1))', transformOrigin: 'center' }}
        animate={{ rotate: [-5, 10, -5] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Right Arm/Hand */}
      <motion.path 
        d="M 170 80 Q 210 50 185 20" 
        fill="none" 
        stroke="white" 
        strokeWidth="18" 
        strokeLinecap="round"
        style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.1))', transformOrigin: 'center' }}
        animate={{ rotate: [5, -15, 5] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
      />

      {/* Body */}
      <circle cx="100" cy="100" r="85" fill="url(#botBody)" />
      
      {/* Face Shield */}
      <g transform="rotate(-5 100 100)">
        <path 
          d="M 25,100 C 25,160 55,182 100,182 C 145,182 175,160 175,100 C 175,40 145,18 100,18 C 55,18 25,40 25,100 Z" 
          fill="url(#botFace)" 
          stroke="#1AB3ED" 
          strokeWidth="3.5"
        />
        
        {/* Left Eye */}
        <path d="M 60 78 Q 75 60 90 70" fill="none" stroke="white" strokeWidth="12" strokeLinecap="round" />
        
        {/* Right Eye */}
        <path d="M 112 68 Q 128 58 142 72" fill="none" stroke="white" strokeWidth="12" strokeLinecap="round" />
        
        {/* Smile */}
        <path d="M 75 115 C 75 145 125 145 125 115 C 110 123 90 123 75 115 Z" fill="white" />
      </g>
    </svg>
  </motion.div>
);
