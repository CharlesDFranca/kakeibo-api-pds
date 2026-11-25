import { Name } from '@/shared/domain/value-objects/name.vo';
import {
    FinanceFixtures,
} from '../../testing/in-memory-finance';
import { SystemCategoryCannotBeRenamedError } from '../errors/system-category-cannot-be-renamed.error';

describe('Category', () => {
    it('permite renomear uma categoria personalizada', () => {
        const category = FinanceFixtures.makeCategory('c1', 'Food');

        category.rename(new Name('Mercado'));

        expect(category.name.value).toBe('Mercado');
    });

    it('não permite renomear uma categoria de sistema', () => {
        const category = FinanceFixtures.makeCategory('c2', 'transfer', { isSystem: true });

        expect(() => category.rename(new Name('Outro nome'))).toThrow(
            SystemCategoryCannotBeRenamedError,
        );
        expect(category.name.value).toBe('transfer');
    });

    it('categorias de sistema não podem ser removidas', () => {
        expect(
            FinanceFixtures.makeCategory('c3', 'adjustment', { isSystem: true }).canBeRemoved(),
        ).toBe(false);
        expect(FinanceFixtures.makeCategory('c4', 'Food').canBeRemoved()).toBe(true);
    });

    it('pode ser desativada e reativada', () => {
        const category = FinanceFixtures.makeCategory('c5', 'Food');

        category.deactivate();
        expect(category.isActive).toBe(false);

        category.activate();
        expect(category.isActive).toBe(true);
    });
});
