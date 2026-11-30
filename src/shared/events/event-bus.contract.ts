import type { DomainEvent } from './domain-event';

export interface IEventBus {
    publish(event: DomainEvent): void;
}
