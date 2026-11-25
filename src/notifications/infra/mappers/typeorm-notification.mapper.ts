import { Notification } from '@/notifications/domain/entities/notification.entity';
import { NotificationEntity } from '../entities/typeorm-notification.entity';

export class TypeOrmNotificationMapper {
    static toDomain(e: NotificationEntity): Notification {
        return new Notification(e.id, {
            userId: e.userId,
            type: e.type,
            title: e.title,
            message: e.message,
            readAt: e.readAt,
            createdAt: e.createdAt,
        });
    }

    static toPersistence(n: Notification): NotificationEntity {
        const e = new NotificationEntity();
        e.id = n.id;
        e.userId = n.userId;
        e.type = n.type;
        e.title = n.title;
        e.message = n.message;
        e.readAt = n.readAt;
        e.createdAt = n.createdAt;
        return e;
    }
}
