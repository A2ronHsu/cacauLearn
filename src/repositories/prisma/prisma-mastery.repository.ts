import { prisma } from "../../lib/prisma.js";
import type { IMasteryRepository, RecordAttemptDTO } from "../interfaces/mastery.repository.interface.js";
import type { QuestionAttempt, TopicMastery } from "../../types/domain.js";

export class PrismaMasteryRepository implements IMasteryRepository {
  async recordAttempt(dto: RecordAttemptDTO): Promise<QuestionAttempt> {
    return prisma.questionAttempt.create({
      data: {
        userId: dto.userId,
        questionId: dto.questionId,
        selectedAlternativeId: dto.selectedAlternativeId,
        isCorrect: dto.isCorrect,
        timeSpentSeconds: dto.timeSpentSeconds,
      },
    });
  }

  async getTopicMastery(userId: string, topicId: string): Promise<TopicMastery | null> {
    return prisma.topicMastery.findUnique({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
    });
  }

  async getUserMasteries(userId: string): Promise<TopicMastery[]> {
    return prisma.topicMastery.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
  }

  async upsertMastery(userId: string, topicId: string, isCorrect: boolean): Promise<TopicMastery> {
    const existing = await this.getTopicMastery(userId, topicId);

    if (!existing) {
      return prisma.topicMastery.create({
        data: {
          userId,
          topicId,
          totalAttempts: 1,
          correctAttempts: isCorrect ? 1 : 0,
          masteryScore: isCorrect ? 1.0 : 0.0,
        },
      });
    }

    const newTotal = existing.totalAttempts + 1;
    const newCorrect = existing.correctAttempts + (isCorrect ? 1 : 0);
    const newScore = Number((newCorrect / newTotal).toFixed(2));

    return prisma.topicMastery.update({
      where: {
        userId_topicId: {
          userId,
          topicId,
        },
      },
      data: {
        totalAttempts: newTotal,
        correctAttempts: newCorrect,
        masteryScore: newScore,
        lastPracticedAt: new Date(),
      },
    });
  }
}
