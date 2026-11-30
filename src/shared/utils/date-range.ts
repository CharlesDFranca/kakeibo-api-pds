export class DateRange {
    private static readonly DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

    static parseStart(value: string): Date {
        return new Date(value);
    }

    static parseEnd(value: string): Date {
        if (DateRange.DATE_ONLY.test(value)) {
            return new Date(`${value}T23:59:59.999Z`);
        }

        return new Date(value);
    }
}
