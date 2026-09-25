import { prisma } from "@/lib/prisma";
import type { IQuestionRepository } from "../interfaces/question.repository.interface.js";
import type {
  Question,
  QuestionFilters,
  CreateQuestionDTO,
  Alternative,
} from "../../types/domain.js";
import type { Prisma } from "../../generated/prisma/client.js";

export class PrismaQuestionRepository implements IQuestionRepository {
  async findById(id: string): Promise<Question | null> {
    const raw = await prisma.question.findUnique({
      where: { id },
      include: {
        alternatives: {
          orderBy: { letter: "asc" },
        },
        topics: {
          include: {
            topic: true,
          },
        },
      },
    });

    if (!raw) return null;

    return {
      ...raw,
      topics: raw.topics.map((t) => ({
        topicId: t.topicId,
        isPrimary: t.isPrimary,
        topic: t.topic,
      })),
    };
  }

  async findMany(
    filters: QuestionFilters
  ): Promise<{ questions: Question[]; total: number }> {
    const where: Prisma.QuestionWhereInput = {};

    if (filters.area) where.area = filters.area;
    if (filters.discipline) where.discipline = filters.discipline;
    if (filters.year) where.year = filters.year;
    if (filters.edition) where.edition = filters.edition;
    if (filters.difficulty) where.difficulty = filters.difficulty;
    if (filters.skillCode) where.skillCode = filters.skillCode;

    if (filters.topicId) {
      where.topics = {
        some: {
          topicId: filters.topicId,
        },
      };
    }

    const [total, rawList] = await Promise.all([
      prisma.question.count({ where }),
      prisma.question.findMany({
        where,
        take: filters.limit ?? 20,
        skip: filters.offset ?? 0,
        orderBy: [{ year: "desc" }, { originalNumber: "asc" }],
        include: {
          alternatives: {
            orderBy: { letter: "asc" },
          },
          topics: {
            include: {
              topic: true,
            },
          },
        },
      }),
    ]);

    const questions: Question[] = rawList.map((raw) => ({
      ...raw,
      topics: raw.topics.map((t) => ({
        topicId: t.topicId,
        isPrimary: t.isPrimary,
        topic: t.topic,
      })),
    }));

    return { questions, total };
  }

  async findRandom(filters: QuestionFilters, count: number): Promise<Question[]> {
    const { questions } = await this.findMany({ ...filters, limit: 100 });
    // In-memory shuffle for MVP sample batches
    const shuffled = [...questions].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  }

  async create(dto: CreateQuestionDTO): Promise<Question> {
    const created = await prisma.question.create({
      data: {
        year: dto.year,
        edition: dto.edition ?? "REGULAR",
        area: dto.area,
        discipline: dto.discipline,
        originalNumber: dto.originalNumber,
        context: dto.context,
        statement: dto.statement,
        explanation: dto.explanation,
        competencyCode: dto.competencyCode,
        skillCode: dto.skillCode,
        difficulty: dto.difficulty ?? "MEDIUM",
        figureUrls: dto.figureUrls ?? [],
        figureDescriptions: dto.figureDescriptions ?? [],
        alternatives: {
          create: dto.alternatives.map((alt) => ({
            letter: alt.letter,
            text: alt.text,
            isCorrect: alt.isCorrect,
            explanation: alt.explanation,
          })),
        },
        topics: dto.topicIds?.length
          ? {
              create: dto.topicIds.map((t) => ({
                topicId: t.topicId,
                isPrimary: t.isPrimary ?? false,
              })),
            }
          : undefined,
      },
      include: {
        alternatives: {
          orderBy: { letter: "asc" },
        },
        topics: {
          include: {
            topic: true,
          },
        },
      },
    });

    return {
      ...created,
      topics: created.topics.map((t) => ({
        topicId: t.topicId,
        isPrimary: t.isPrimary,
        topic: t.topic,
      })),
    };
  }

  async findAlternativeById(alternativeId: string): Promise<Alternative | null> {
    return prisma.alternative.findUnique({
      where: { id: alternativeId },
    });
  }

  async count(filters: QuestionFilters): Promise<number> {
    const where: Prisma.QuestionWhereInput = {};
    if (filters.area) where.area = filters.area;
    if (filters.discipline) where.discipline = filters.discipline;
    if (filters.year) where.year = filters.year;
    return prisma.question.count({ where });
  }
}
