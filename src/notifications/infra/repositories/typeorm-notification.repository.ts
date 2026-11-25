import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Notification } from '@/notifications/domain/entities/notification.entity';
import type { INotificationRepository } from '@/notifications/domain/repositories/notification-repository.interface';
import { NotificationEntity } from '../entities/typeorm-notification.entity';
import { TypeOrmNotificationMapper } from '../mappers/typeorm-notification.mapper';

@Injectable()
export class TypeOrmNotificationRepository implements INotificationRepository {
    constructor(
        @InjectRepository(NotificationEntity)
        private readonly repository: Repository<NotificationEntity>,
    ) {}

    async create(notification: Notification): Promise<void> {
        await this.repository.save(TypeOrmNotificationMapper.toPersistence(notification));
    }

    async update(notification: Notification): Promise<void> {
        await this.repository.save(TypeOrmNotificationMapper.toPersistence(notification));
    }

    async findAllForUser(
        userId: string,
        filters: { unreadOnly?: boolean } = {},
    ): Promise<Notification[]> {
        const rows = await this.repository.find({
            where: {
                userId,
                ...(filters.unreadOnly ? { readAt: IsNull() } : {}),
            },
            order: { createdAt: 'DESC' },
        });

        return rows.map((row) => TypeOrmNotificationMapper.toDomain(row));
    }

    async findUserNotificationById(
        userId: string,
        id: string,
    ): Promise<Notification | null> {
        const row = await this.repository.findOne({ where: { id, userId } });

        return row ? TypeOrmNotificationMapper.toDomain(row) : null;
    }
}
