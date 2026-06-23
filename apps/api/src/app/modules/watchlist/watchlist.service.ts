// watchlist.service.ts
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WatchlistService {
  constructor(private prisma: PrismaService) {}

  async list(userId: string) {
    return this.prisma.watchlist.findMany({
      where: { userId },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async create(userId: string, data: { name: string; colorTag?: string }) {
    const count = await this.prisma.watchlist.count({ where: { userId } });
    return this.prisma.watchlist.create({
      data: { ...data, userId, isDefault: count === 0 },
    });
  }

  async addTicker(watchlistId: string, userId: string, ticker: string, notes?: string) {
    await this.assertOwnership(watchlistId, userId);
    return this.prisma.watchlistItem.upsert({
      where: { watchlistId_ticker: { watchlistId, ticker: ticker.toUpperCase() } },
      create: { watchlistId, ticker: ticker.toUpperCase(), notes },
      update: { notes },
    });
  }

  async removeTicker(watchlistId: string, userId: string, ticker: string) {
    await this.assertOwnership(watchlistId, userId);
    await this.prisma.watchlistItem.delete({
      where: { watchlistId_ticker: { watchlistId, ticker: ticker.toUpperCase() } },
    });
  }

  async reorder(watchlistId: string, userId: string, order: string[]) {
    await this.assertOwnership(watchlistId, userId);
    await Promise.all(
      order.map((ticker, idx) =>
        this.prisma.watchlistItem.updateMany({
          where: { watchlistId, ticker: ticker.toUpperCase() },
          data: { sortOrder: idx },
        }),
      ),
    );
  }

  private async assertOwnership(id: string, userId: string) {
    const wl = await this.prisma.watchlist.findFirst({ where: { id, userId } });
    if (!wl) throw new ForbiddenException('Watchlist not found');
  }
}
