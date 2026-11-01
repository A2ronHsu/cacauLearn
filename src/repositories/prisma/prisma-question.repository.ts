import { prisma } from "@/lib/prisma";
import type {
  IQuestionRepository,
  QuestionClassificationUpdate,
} from "../interfaces/question.repository.interface.js";
import type {
  Question,
  QuestionFilters,
  CreateQuestionDTO,
  Alternative,
  ExamEdition,
} from "../../types/domain.js";
import type { Prisma } from "../../generated/prisma/client.js";

const questionInclude = {
  images: {
    orderBy: { orderIndex: "asc" as const },
  },
  alternatives: {
    orderBy: { letter: "asc" as const },
    include: {
      images: {
        orderBy: { orderIndex: "asc" as const },
      },
    },
  },
  topics: {
    orderBy: { isPrimary: "desc" as const },
    include: {
      topic: true,
    },
  },
} satisfies Prisma.QuestionInclude;

export class PrismaQuestionRepository implements IQuestionRepository {
  async findById(id: string): Promise<Question | null> {
    const raw = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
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

  async findByExamSlot(
    year: number,
    edition: ExamEdition,
    originalNumber: number
  ): Promise<Question | null> {
    const raw = await prisma.question.findFirst({
      where: { year, edition, originalNumber },
      include: questionInclude,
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
        include: questionInclude,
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
        images: dto.images?.length
          ? {
              create: dto.images.map((img) => ({
                url: img.url,
                altText: img.altText,
                description: img.description,
                orderIndex: img.orderIndex,
              })),
            }
          : undefined,
        alternatives: {
          create: dto.alternatives.map((alt) => ({
            letter: alt.letter,
            text: alt.text,
            isCorrect: alt.isCorrect,
            explanation: alt.explanation,
            images: alt.images?.length
              ? {
                  create: alt.images.map((img) => ({
                    url: img.url,
                    altText: img.altText,
                    description: img.description,
                    orderIndex: img.orderIndex,
                  })),
                }
              : undefined,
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
      include: questionInclude,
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
      include: {
        images: {
          orderBy: { orderIndex: "asc" },
        },
      },
    });
  }

  async count(filters: QuestionFilters): Promise<number> {
    const where: Prisma.QuestionWhereInput = {};
    if (filters.area) where.area = filters.area;
    if (filters.discipline) where.discipline = filters.discipline;
    if (filters.year) where.year = filters.year;
    return prisma.question.count({ where });
  }

  async deleteByYear(year: number, edition?: ExamEdition): Promise<number> {
    const res = await prisma.question.deleteMany({
      where: {
        year,
        ...(edition ? { edition } : {}),
      },
    });
    return res.count;
  }

  async replaceQuestionTopics(
    questionId: string,
    update: QuestionClassificationUpdate
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.questionTopic.deleteMany({
        where: { questionId },
      });

      if (update.topics.length > 0) {
        await tx.questionTopic.createMany({
          data: update.topics.map((t) => ({
            questionId,
            topicId: t.topicId,
            isPrimary: t.isPrimary,
          })),
        });
      }

      if (
        update.competencyCode !== undefined ||
        update.skillCode !== undefined ||
        update.difficulty !== undefined
      ) {
        await tx.question.update({
          where: { id: questionId },
          data: {
            ...(update.competencyCode !== undefined
              ? { competencyCode: update.competencyCode }
              : {}),
            ...(update.skillCode !== undefined ? { skillCode: update.skillCode } : {}),
            ...(update.difficulty !== undefined ? { difficulty: update.difficulty } : {}),
          },
        });
      }
    });
  }
}
