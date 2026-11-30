import { BaseEntity } from '@/shared/domain/entities/base-entity.entity';
import { TransactionType } from '../value-objects/transaction-type.vo';
import { Money } from '@/shared/domain/value-objects/money.vo';
import { InvalidTransactionDateError } from '../errors/invalid-transaction-date.error';
import { ETransactionDirection } from '../enums/transaction-direction.enum';
import { AmountMustBeGreaterThanZeroError } from '@/shared/domain/errors/amount-must-be-greater-than-zero.error';
import { ETransactionType } from '../enums/transaction-type.enum';
import { TransactionTypeNotAllowedError } from '../errors/transaction-type-not-allowed.error';

type TransactionProps = {
    description: string;
    amount: Money;
    type: TransactionType;
    date: Date;
    walletId: string;
    categoryId: string;
    direction?: ETransactionDirection;
};

export type RegisterTransactionData = {
    description: string;
    amount: Money;
    type: TransactionType;
    date: Date;
    walletId: string;
    categoryId: string;
};

export type TransferLegData = {
    walletId: string;
    categoryId: string;
    amount: Money;
    description?: string;
};

export type BalanceImpact = {
    effect: 'CREDIT' | 'DEBIT' | 'NONE';
    amount: Money;
};

export class Transaction extends BaseEntity<TransactionProps> {
    constructor(
        id: string,
        props: TransactionProps,
        createdAt: Date,
        updatedAt: Date,
    ) {
        super(id, props, createdAt, updatedAt);

        if (!this.isValidDate(props.date)) {
            throw new InvalidTransactionDateError(props.date);
        }

        if (props.amount.isZero() && !props.type.isOpeningBalance()) {
            throw new AmountMustBeGreaterThanZeroError();
        }
    }

    public static register(
        id: string,
        data: RegisterTransactionData,
        now: Date,
    ): Transaction {
        if (!data.type.isIncome() && !data.type.isExpense()) {
            throw new TransactionTypeNotAllowedError();
        }

        return new Transaction(
            id,
            {
                description: data.description,
                amount: data.amount,
                type: data.type,
                date: data.date,
                walletId: data.walletId,
                categoryId: data.categoryId,
            },
            now,
            now,
        );
    }

    public static openingBalance(
        id: string,
        data: { walletId: string; categoryId: string; amount: Money },
        now: Date,
    ): Transaction {
        return new Transaction(
            id,
            {
                description: 'Saldo inicial',
                amount: data.amount,
                type: new TransactionType(ETransactionType.OPENING_BALANCE),
                date: now,
                walletId: data.walletId,
                categoryId: data.categoryId,
            },
            now,
            now,
        );
    }

    public static transferOut(
        id: string,
        data: TransferLegData,
        date: Date,
    ): Transaction {
        return Transaction.transferLeg(id, data, ETransactionDirection.OUT, date);
    }

    public static transferIn(
        id: string,
        data: TransferLegData,
        date: Date,
    ): Transaction {
        return Transaction.transferLeg(id, data, ETransactionDirection.IN, date);
    }

    public static transferLeg(
        id: string,
        data: TransferLegData,
        direction: ETransactionDirection,
        date: Date,
    ): Transaction {
        return new Transaction(
            id,
            {
                description: data.description ?? 'Transferência',
                amount: data.amount,
                type: new TransactionType(ETransactionType.TRANSFER),
                direction,
                date,
                walletId: data.walletId,
                categoryId: data.categoryId,
            },
            date,
            date,
        );
    }

    public get description(): string {
        return this.props.description;
    }

    public get amount(): Money {
        return this.props.amount;
    }

    public get type(): TransactionType {
        return this.props.type;
    }

    public get date(): Date {
        return this.props.date;
    }

    public get walletId(): string {
        return this.props.walletId;
    }

    public get categoryId(): string {
        return this.props.categoryId;
    }

    public get direction(): ETransactionDirection | undefined {
        return this.props.direction;
    }

    public isIncome(): boolean {
        return this.type.isIncome();
    }

    public isExpense(): boolean {
        return this.type.isExpense();
    }

    public isTransfer(): boolean {
        return this.type.isTransfer();
    }

    public isOpeningBalance(): boolean {
        return this.type.isOpeningBalance();
    }

    public isAdjustment(): boolean {
        return this.type.isAdjustment();
    }

    public calculateBalanceImpact(): BalanceImpact {
        const amount = this.amount;

        if (this.isIncome() || this.isOpeningBalance()) {
            return { effect: 'CREDIT', amount };
        }

        if (this.isExpense()) return { effect: 'DEBIT', amount };

        if (this.isTransfer() && this.direction === ETransactionDirection.IN) {
            return { effect: 'CREDIT', amount };
        }

        if (this.isTransfer() && this.direction === ETransactionDirection.OUT) {
            return { effect: 'DEBIT', amount };
        }

        return { effect: 'NONE', amount };
    }

    public canBeDeleted(): boolean {
        return this.isIncome() || this.isExpense();
    }
}
