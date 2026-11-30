import { Money } from '@/shared/domain/value-objects/money.vo';
import { EGoalStatus } from '../../enums/goal-status.enum';
import { GoalDeadline } from '../../value-objects/goal-deadline.vo';
import { GoalMustBeInProgressError } from '../../errors/goal-must-be-in-progress.error';
import { OnlyExpiredGoalsCanBeReactivatedError } from '../../errors/only-expired-goals-can-be-reactivated.error';
import { InsufficientGoalBalanceError } from '../../errors/insufficient-goal-balance.error';
import { GoalTargetAmountMustBeReachedError } from '../../errors/goal-target-amount-must-be-reached.error';

export interface GoalContext {
    readonly currentAmount: Money;
    readonly targetAmount: Money;
    readonly deadline: GoalDeadline | undefined;
    setCurrentAmount(amount: Money): void;
    setTargetAmount(amount: Money): void;
    setDeadline(deadline: GoalDeadline | undefined): void;
    transitionTo(status: EGoalStatus): void;
    touch(): void;
}

export abstract class GoalState {
    public abstract readonly status: EGoalStatus;

    public contribute(_ctx: GoalContext, _amount: Money): void {
        throw new GoalMustBeInProgressError();
    }

    public withdraw(ctx: GoalContext, amount: Money): void {
        this.subtractFromBalance(ctx, amount);
        ctx.touch();
    }

    public complete(ctx: GoalContext): void {
        this.completeIfTargetReached(ctx);
    }

    public reactivate(_ctx: GoalContext, _deadline?: GoalDeadline): void {
        throw new OnlyExpiredGoalsCanBeReactivatedError();
    }

    public abstract expire(ctx: GoalContext): void;

    public expireIfDeadlineReached(_ctx: GoalContext, _now: Date): boolean {
        return false;
    }

    public validateCancellation(): void {
    }

    public cancel(ctx: GoalContext): void {
        this.validateCancellation();

        ctx.setCurrentAmount(Money.zero());
        ctx.transitionTo(EGoalStatus.CANCELLED);
        ctx.touch();
    }

    public updateTarget(_ctx: GoalContext, _amount: Money): void {
        throw new GoalMustBeInProgressError();
    }

    public updateDeadline(_ctx: GoalContext, _deadline?: GoalDeadline): void {
        throw new GoalMustBeInProgressError();
    }

    protected subtractFromBalance(ctx: GoalContext, amount: Money): void {
        if (amount.isGreaterThan(ctx.currentAmount)) {
            throw new InsufficientGoalBalanceError();
        }

        ctx.setCurrentAmount(ctx.currentAmount.subtract(amount));
    }

    protected completeIfTargetReached(ctx: GoalContext): void {
        if (ctx.currentAmount.isLessThan(ctx.targetAmount)) {
            throw new GoalTargetAmountMustBeReachedError();
        }

        ctx.transitionTo(EGoalStatus.COMPLETED);
        ctx.setDeadline(undefined);
    }
}
