import { EFeature } from './feature.enum';
import { EPlan } from './plan.enum';
import { PlanFeatures } from './plan-features';

describe('PLAN_FEATURES (Tabela 28)', () => {
    it('Free não libera nenhuma funcionalidade restrita', () => {
        expect(PlanFeatures.of(EPlan.FREE)).toEqual([]);
    });

    it('Plus libera transferências e análise por categoria', () => {
        expect(PlanFeatures.allows(EPlan.PLUS, EFeature.TRANSFERS)).toBe(true);
        expect(PlanFeatures.allows(EPlan.PLUS, EFeature.CATEGORY_ANALYSIS)).toBe(true);
        expect(PlanFeatures.allows(EPlan.PLUS, EFeature.GOALS)).toBe(false);
        expect(PlanFeatures.allows(EPlan.PLUS, EFeature.NOTIFICATIONS)).toBe(false);
    });

    it('Pro libera tudo', () => {
        for (const feature of Object.values(EFeature)) {
            expect(PlanFeatures.allows(EPlan.PRO, feature)).toBe(true);
        }
    });

    it('cada plano contém as funcionalidades do plano anterior', () => {
        const order = [EPlan.FREE, EPlan.PLUS, EPlan.PRO];

        for (let i = 1; i < order.length; i++) {
            for (const feature of PlanFeatures.of(order[i - 1] as EPlan)) {
                expect(PlanFeatures.allows(order[i] as EPlan, feature)).toBe(true);
            }
        }
    });

    it('informa o menor plano que libera cada funcionalidade', () => {
        expect(PlanFeatures.minimumFor(EFeature.TRANSFERS)).toBe(EPlan.PLUS);
        expect(PlanFeatures.minimumFor(EFeature.CATEGORY_ANALYSIS)).toBe(EPlan.PLUS);
        expect(PlanFeatures.minimumFor(EFeature.GOALS)).toBe(EPlan.PRO);
    });
});
