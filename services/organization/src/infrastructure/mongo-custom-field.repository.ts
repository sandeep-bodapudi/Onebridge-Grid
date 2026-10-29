import { TenantScopedRepository, MongoConnectionHandle } from '@onebridge/shared';
import { CustomFieldDoc } from '../domain/custom-field.js';

type CustomFieldFilter = NonNullable<Parameters<TenantScopedRepository<CustomFieldDoc>['replaceOne']>[0]>;
type CustomFieldInsertDoc = Parameters<TenantScopedRepository<CustomFieldDoc>['insertOne']>[0];

export class MongoCustomFieldRepository extends TenantScopedRepository<CustomFieldDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'custom_field_definitions');
  }

  async save(field: CustomFieldDoc): Promise<CustomFieldDoc> {
    const filter = { key: field.key } as CustomFieldFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      field.updatedAt = new Date();
      await this.replaceOne(filter, field);
    } else {
      await this.insertOne(field as CustomFieldInsertDoc);
    }
    return field;
  }

  async findByKey(key: string): Promise<CustomFieldDoc | null> {
    return this.findOne({ key } as CustomFieldFilter);
  }

  async listFields(): Promise<CustomFieldDoc[]> {
    return this.find({} as CustomFieldFilter, { sort: { createdAt: 1 } });
  }

  async deleteByKey(key: string): Promise<boolean> {
    const filter = { key } as CustomFieldFilter;
    const existing = await this.findOne(filter);
    if (!existing) return false;
    await this.deleteOne(filter);
    return true;
  }
}
