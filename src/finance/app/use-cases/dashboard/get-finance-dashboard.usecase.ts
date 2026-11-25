import { Inject, Injectable } from '@nestjs/common';

import { FINANCE_TOKENS } from '@/finance/finance.tokens';

import {
    FinanceDashboardDetails,
    FinanceDashboardFilters,
} from '@/finance/app/contracts/finance-dashboard-details.type';
import type { IFinanceDashboardQuery } from '../../contracts/finance-dashboard-query.interface';
import { EPlan } from '@/shared/plans/plan.enum';
import { EFeature } from '@/shared/plans/feature.enum';
import { PlanFeatures } from '@/shared/plans/plan-features';
import { InvalidDateRangeError } from '@/finance/app/errors/invalid-date-range.error';

type GetFinanceDashboardInput = {
    userId: string;
    plan: EPlan;
    startDate?: Date;
    endDate?: Date;
};

type GetFinanceDashboardOutput = FinanceDashboardDetails;

@Injectable()
export class GetFinanceDashboardUseCase {
    constructor(
        @Inject(FINANCE_TOKENS.FINANCE_DASHBOARD_QUERY)
        private readonly financeDashboardQuery: IFinanceDashboardQuery,
    ) {}

    async execute(
        input: GetFinanceDashboardInput,
    ): Promise<GetFinanceDashboardOutput> {
        if (
            (input.startDate && !input.endDate) ||
            (!input.startDate && input.endDate)
        ) {
            throw new InvalidDateRangeError();
        }

        if (
            input.startDate &&
            input.endDate &&
            input.startDate.getTime() > input.endDate.getTime()
        ) {
            throw new InvalidDateRangeError();
        }

        const filters =
            input.startDate && input.endDate
                ? {
                      startDate: input.startDate,
                      endDate: input.endDate,
                  }
                : undefined;

        const [
            balance,
            financialEvolution,
            expensesByCategory,
            recentTransactions,
        ] = await Promise.all([
            this.financeDashboardQuery.getBalance(input.userId, filters),
            this.financeDashboardQuery.getFinancialEvolution(
                input.userId,
                filters,
            ),
            // Análise de despesas por categoria: Plus e Pro (Tabela 28)
            PlanFeatures.allows(input.plan, EFeature.CATEGORY_ANALYSIS)
                ? this.financeDashboardQuery.getExpensesByCategory(
                      input.userId,
                      filters,
                  )
                : Promise.resolve(null),
            this.financeDashboardQuery.getRecentTransactions(input.userId, 5),
        ]);

        return {
            balance,
            financialEvolution,
            expensesByCategory,
            recentTransactions,
        };
    }
}
