import { PrismaQuestionRepository } from "@/repositories/prisma/prisma-question.repository";
import { PrismaMasteryRepository } from "@/repositories/prisma/prisma-mastery.repository";
import { PrismaGraphRepository } from "@/repositories/prisma/prisma-graph.repository";
import { QuestionService } from "./question.service";
import { GraphService } from "./graph.service";
import { ClassificationService } from "./classification.service";

// Factory instances wired with standard Prisma repositories
const questionRepository = new PrismaQuestionRepository();
const masteryRepository = new PrismaMasteryRepository();
const graphRepository = new PrismaGraphRepository();

export const questionService = new QuestionService(
  questionRepository,
  masteryRepository
);

export const graphService = new GraphService(graphRepository);

export const classificationService = new ClassificationService(
  questionRepository,
  graphRepository
);

export * from "./question.service";
export * from "./graph.service";
export * from "./classification.service";
