import { EGoalStatus } from '../../enums/goal-status.enum';
import { GoalState } from './goal-state';
import { InProgressGoalState } from './in-progress.state';
import { CompletedGoalState } from './completed.state';
import { ExpiredGoalState } from './expired.state';
import { CancelledGoalState } from './cancelled.state';

export { GoalState, type GoalContext } from './goal-state';

export class GoalStateFactory {
    /**
     * Os estados não armazenam dados individuais.
     * Uma instância compartilhada de cada estado é suficiente (Flyweight).
     */
    private static readonly STATES: Readonly<Record<EGoalStatus, GoalState>> = {
        [EGoalStatus.IN_PROGRESS]: new InProgressGoalState(),
        [EGoalStatus.COMPLETED]: new CompletedGoalState(),
        [EGoalStatus.EXPIRED]: new ExpiredGoalState(),
        [EGoalStatus.CANCELLED]: new CancelledGoalState(),
    };

    private constructor() {}

    /**
     * Retorna o objeto de estado correspondente ao status persistido.
     */
    public static goalStateFor(status: EGoalStatus): GoalState {
        return this.STATES[status];
    }
}
