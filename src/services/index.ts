import { PrismaQuestionRepository } from "@/repositories/prisma/prisma-question.repository";
import { PrismaMasteryRepository } from "@/repositories/prisma/prisma-mastery.repository";
import { QuestionService } from "./question.service";

// Factory instance wired with standard Prisma repositories
const questionRepository = new PrismaQuestionRepository();
const masteryRepository = new PrismaMasteryRepository();

export const questionService = new QuestionService(
  questionRepository,
  masteryRepository
);

export * from "./question.service";
