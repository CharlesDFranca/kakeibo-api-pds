import { EFeature } from './feature.enum';
import { EPlan } from './plan.enum';

/** Fonte única do que cada plano libera (Tabela 28 do documento). */
export class PlanFeatures {
    static readonly TABLE: Record<EPlan, readonly EFeature[]> = {
        [EPlan.FREE]: [],
        [EPlan.PLUS]: [EFeature.TRANSFERS, EFeature.CATEGORY_ANALYSIS],
        [EPlan.PRO]: [
            EFeature.TRANSFERS,
            EFeature.CATEGORY_ANALYSIS,
            EFeature.GOALS,
            EFeature.NOTIFICATIONS,
        ],
    };

    private static readonly ORDER: readonly EPlan[] = [
        EPlan.FREE,
        EPlan.PLUS,
        EPlan.PRO,
    ];

    static allows(plan: EPlan, feature: EFeature): boolean {
        return PlanFeatures.TABLE[plan].includes(feature);
    }

    /** Menor plano que libera a funcionalidade (usado na mensagem de erro). */
    static minimumFor(feature: EFeature): EPlan {
        return (
            PlanFeatures.ORDER.find((plan) =>
                PlanFeatures.allows(plan, feature),
            ) ?? EPlan.PRO
        );
    }

    static of(plan: EPlan): EFeature[] {
        return [...PlanFeatures.TABLE[plan]];
    }
}
