import React from 'react';
import { TotalInvestmentCard } from './TotalInvestmentCard';
import { AllInvestmentCard } from './AllInvestmentCard';
import { RateOfReturnCard } from './RateOfReturnCard';
import { RevenueLineChartCard } from './RevenueLineChartCard';
import { UsersActiveCard } from './UsersActiveCard';
import type { DashboardSummary } from '../../data/dashboardApi';

export function InvestmentDashboard({ summary }: { summary: DashboardSummary }) {
  return (
    <div className="flex flex-col gap-6 mt-8 mb-8">
      {/* Top Row: 3 Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TotalInvestmentCard summary={summary} />
        <AllInvestmentCard summary={summary} />
        <RateOfReturnCard summary={summary} />
      </div>

      {/* Bottom Row: 2 Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <RevenueLineChartCard summary={summary} />
        <UsersActiveCard summary={summary} />
      </div>
    </div>
  );
}
