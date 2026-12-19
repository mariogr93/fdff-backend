import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CoachSummary,
  ICoachDirectoryRepository,
} from '../../application/ports/coach-directory.repository';
import { AccountStatus } from '../../domain/enums/account-status.enum';
import { CoachProfileOrmEntity } from './coach-profile.orm-entity';

@Injectable()
export class TypeOrmCoachDirectoryRepository implements ICoachDirectoryRepository {
  constructor(
    @InjectRepository(CoachProfileOrmEntity)
    private readonly coaches: Repository<CoachProfileOrmEntity>,
  ) {}

  async listActive(): Promise<CoachSummary[]> {
    const rows = await this.coaches.find({
      relations: { account: true },
      where: { account: { status: AccountStatus.ACTIVE } },
      order: { displayName: 'ASC' },
    });
    return rows.map((row) => this.toSummary(row));
  }

  async findById(accountId: string): Promise<CoachSummary | null> {
    const row = await this.coaches.findOne({
      relations: { account: true },
      where: { accountId },
    });
    return row ? this.toSummary(row) : null;
  }

  private toSummary(row: CoachProfileOrmEntity): CoachSummary {
    return {
      accountId: row.accountId,
      displayName: row.displayName,
      isActive: row.account?.status === AccountStatus.ACTIVE,
    };
  }
}
