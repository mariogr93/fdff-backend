import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import {
  IJudgeProfileRepository,
  JudgeDirectoryStatus,
  JudgeProfileRecord,
  PublicJudge,
} from '../../application/ports/judge-profile.repository';
import { ProfileAuditEntry } from '../../application/ports/profile.repository';
import { JudgeNameTakenException } from '../../domain/exceptions/judge-name-taken.exception';
import { ProfileRequiredException } from '../../domain/exceptions/profile-required.exception';
import { JudgeProfile } from '../../domain/judge-profile.model';
import { AccountProfileOrmEntity } from './account-profile.orm-entity';
import {
  JUDGE_PROFILE_FK,
  JUDGE_SLUG_CONSTRAINT,
  JudgeProfileOrmEntity,
} from './judge-profile.orm-entity';
import { ProfileAuditOrmEntity } from './profile-audit.orm-entity';

/** Judges who agreed to be listed and were not blocked. */
const PUBLISHED =
  'judge.show_in_public_directory = true AND judge.hidden_by_admin = false';

@Injectable()
export class TypeOrmJudgeProfileRepository implements IJudgeProfileRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async findByAccountId(accountId: string): Promise<JudgeProfileRecord | null> {
    const row = await this.dataSource
      .getRepository(JudgeProfileOrmEntity)
      .findOneBy({ accountId });
    return row
      ? {
          judge: JudgeProfile.restore({
            accountId: row.accountId,
            judgeSinceYear: row.judgeSinceYear,
            bio: row.bio,
            showInPublicDirectory: row.showInPublicDirectory,
          }),
          slug: row.slug,
          hiddenByAdmin: row.hiddenByAdmin,
        }
      : null;
  }

  async save(judge: JudgeProfile, slug: string): Promise<void> {
    try {
      // save() writes only the columns given, so hidden_by_admin is untouched.
      await this.dataSource.getRepository(JudgeProfileOrmEntity).save({
        accountId: judge.accountId,
        slug,
        judgeSinceYear: judge.judgeSinceYear,
        bio: judge.bio,
        showInPublicDirectory: judge.showInPublicDirectory,
      });
    } catch (error) {
      // Only code and constraint name are read: the error detail holds the name.
      const driverError = (
        error as { driverError?: { code?: string; constraint?: string } }
      ).driverError;
      if (
        driverError?.code === '23505' &&
        driverError.constraint === JUDGE_SLUG_CONSTRAINT
      ) {
        throw new JudgeNameTakenException();
      }
      if (
        driverError?.code === '23503' &&
        driverError.constraint === JUDGE_PROFILE_FK
      ) {
        throw new ProfileRequiredException();
      }
      throw error;
    }
  }

  async setHidden(
    accountId: string,
    hidden: boolean,
    audit: ProfileAuditEntry,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        JudgeProfileOrmEntity,
        { accountId },
        { hiddenByAdmin: hidden },
      );
      await manager.insert(ProfileAuditOrmEntity, {
        id: randomUUID(),
        ...audit,
        changedFields: [...audit.changedFields],
      });
    });
  }

  async listPublic(
    accountIds: readonly string[],
    page: number,
    limit: number,
  ): Promise<{ rows: PublicJudge[]; total: number }> {
    // `IN ()` is not valid SQL.
    if (accountIds.length === 0) return { rows: [], total: 0 };

    const query = this.publishedJudges().andWhere(
      'judge.account_id IN (:...accountIds)',
      { accountIds: [...accountIds] },
    );
    const total = await query.getCount();
    const rows = await this.selectPublic(query)
      .orderBy('profile.last_name', 'ASC')
      .addOrderBy('profile.first_name', 'ASC')
      // A last, unique key keeps pages stable.
      .addOrderBy('judge.account_id', 'ASC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<PublicJudge>();
    return { rows, total };
  }

  async findPublicBySlug(
    slug: string,
  ): Promise<(PublicJudge & { accountId: string }) | null> {
    const row = await this.selectPublic(
      this.publishedJudges().andWhere('judge.slug = :slug', { slug }),
    )
      .addSelect('judge.account_id', 'accountId')
      .getRawOne<PublicJudge & { accountId: string }>();
    return row ?? null;
  }

  async findDirectoryStatus(
    accountIds: readonly string[],
  ): Promise<JudgeDirectoryStatus[]> {
    if (accountIds.length === 0) return [];
    return this.dataSource
      .getRepository(AccountProfileOrmEntity)
      .createQueryBuilder('profile')
      .leftJoin(
        JudgeProfileOrmEntity,
        'judge',
        'judge.account_id = profile.account_id',
      )
      .select('profile.account_id', 'accountId')
      .addSelect('profile.first_name', 'firstName')
      .addSelect('profile.last_name', 'lastName')
      .addSelect('judge.account_id IS NOT NULL', 'hasJudgeData')
      .addSelect(
        'COALESCE(judge.show_in_public_directory, false)',
        'showInPublicDirectory',
      )
      .addSelect('COALESCE(judge.hidden_by_admin, false)', 'hiddenByAdmin')
      .where('profile.account_id IN (:...accountIds)', {
        accountIds: [...accountIds],
      })
      .getRawMany<JudgeDirectoryStatus>();
  }

  private publishedJudges(): SelectQueryBuilder<JudgeProfileOrmEntity> {
    return this.dataSource
      .getRepository(JudgeProfileOrmEntity)
      .createQueryBuilder('judge')
      .innerJoin(
        AccountProfileOrmEntity,
        'profile',
        'profile.account_id = judge.account_id',
      )
      .where(PUBLISHED);
  }

  /** The only columns a public answer is built from. */
  private selectPublic(
    query: SelectQueryBuilder<JudgeProfileOrmEntity>,
  ): SelectQueryBuilder<JudgeProfileOrmEntity> {
    return query
      .select('judge.slug', 'slug')
      .addSelect('profile.first_name', 'firstName')
      .addSelect('profile.last_name', 'lastName')
      .addSelect('judge.judge_since_year', 'judgeSinceYear')
      .addSelect('judge.bio', 'bio');
  }
}
