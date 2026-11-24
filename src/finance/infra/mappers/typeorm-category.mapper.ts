import { Category } from '@/finance/domain/entities/category.entity';
import { CategoryEntity } from '@/finance/infra/entities/typeorm-category.entity';
import { Name } from '@/shared/domain/value-objects/name.vo';
import { NameNormalizer } from '@/shared/utils/normalize-name';

export class TypeOrmCategoryMapper {
    private constructor() {}

    public static toDomain(raw: CategoryEntity): Category {
        return new Category(
            raw.id,
            {
                name: new Name(raw.name),
                userId: raw.userId,
                isSystem: raw.isSystem,
                isActive: raw.isActive,
            },
            raw.createdAt,
            raw.updatedAt,
        );
    }

    public static toPersistence(category: Category): CategoryEntity {
        const categoryEntity = new CategoryEntity();

        categoryEntity.id = category.id;
        categoryEntity.name = category.name.value;
        categoryEntity.normalizedName = NameNormalizer.normalize(category.name.value);
        categoryEntity.userId = category.userId;
        categoryEntity.isSystem = category.isSystem;
        categoryEntity.isActive = category.isActive;
        categoryEntity.createdAt = category.createdAt;
        categoryEntity.updatedAt = category.updatedAt;

        return categoryEntity;
    }
}
