import { DateRange } from './date-range';

describe('date-range', () => {
    it('data sem hora no início vale 00:00 UTC', () => {
        expect(DateRange.parseStart('2026-11-14').toISOString()).toBe(
            '2026-11-14T00:00:00.000Z',
        );
    });

    it('data sem hora no fim cobre o dia inteiro', () => {
        expect(DateRange.parseEnd('2026-11-14').toISOString()).toBe(
            '2026-11-14T23:59:59.999Z',
        );
    });

    it('timestamp completo é mantido', () => {
        expect(DateRange.parseEnd('2026-11-14T10:30:00.000Z').toISOString()).toBe(
            '2026-11-14T10:30:00.000Z',
        );
        expect(DateRange.parseStart('2026-11-14T10:30:00.000Z').toISOString()).toBe(
            '2026-11-14T10:30:00.000Z',
        );
    });

    it('início e fim do mesmo dia formam um período válido', () => {
        const start = DateRange.parseStart('2026-11-14');
        const end = DateRange.parseEnd('2026-11-14');

        expect(start.getTime() <= end.getTime()).toBe(true);
    });
});
