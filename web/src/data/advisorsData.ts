import { TrendingUp, ShieldAlert, Zap, LucideIcon } from 'lucide-react';

export type Advisor = {
  id: number;
  name: string;
  description: string;
  icon: LucideIcon;
  status: 'concept';
  impact: string;
  color: string;
  bg: string;
};

export const advisors: Advisor[] = [
  {
    id: 1,
    name: 'Budget Scaler',
    description: 'Concept: could suggest budget changes when Meta ROAS exceeds a configured threshold.',
    icon: TrendingUp,
    status: 'concept',
    impact: 'No measured impact',
    color: 'text-emerald-400',
    bg: 'bg-emerald-400/10'
  },
  {
    id: 2,
    name: 'ROAS Guardian',
    description: 'Concept: could flag campaigns whose Meta ROAS falls below a configured threshold.',
    icon: ShieldAlert,
    status: 'concept',
    impact: 'No measured impact',
    color: 'text-blue-400',
    bg: 'bg-blue-400/10'
  },
  {
    id: 3,
    name: 'Creative Rotator',
    description: 'Concept: could recommend a creative review when link CTR falls below a configured threshold.',
    icon: Zap,
    status: 'concept',
    impact: 'No measured impact',
    color: 'text-amber-400',
    bg: 'bg-amber-400/10'
  }
];
