-- CreateEnum
CREATE TYPE "ExamArea" AS ENUM ('CN', 'CH', 'LC', 'MT');

-- CreateEnum
CREATE TYPE "ExamEdition" AS ENUM ('REGULAR', 'PPL', 'DIGITAL', 'REAPLICATION');

-- CreateEnum
CREATE TYPE "AlternativeLetter" AS ENUM ('A', 'B', 'C', 'D', 'E');

-- CreateEnum
CREATE TYPE "DifficultyLevel" AS ENUM ('VERY_EASY', 'EASY', 'MEDIUM', 'HARD', 'VERY_HARD');

-- CreateEnum
CREATE TYPE "RelationType" AS ENUM ('PREREQUISITE_OF', 'SUBCONCEPT_OF', 'RELATED_TO');

-- CreateTable
CREATE TABLE "topic_nodes" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "area" "ExamArea" NOT NULL,
    "discipline" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_edges" (
    "id" TEXT NOT NULL,
    "sourceTopicId" TEXT NOT NULL,
    "targetTopicId" TEXT NOT NULL,
    "relationType" "RelationType" NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_edges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questions" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "edition" "ExamEdition" NOT NULL DEFAULT 'REGULAR',
    "area" "ExamArea" NOT NULL,
    "discipline" TEXT NOT NULL,
    "originalNumber" INTEGER,
    "context" TEXT,
    "statement" TEXT NOT NULL,
    "explanation" TEXT,
    "competencyCode" TEXT,
    "skillCode" TEXT,
    "difficulty" "DifficultyLevel" DEFAULT 'MEDIUM',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alternatives" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "letter" "AlternativeLetter" NOT NULL,
    "text" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "explanation" TEXT,

    CONSTRAINT "alternatives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_topics" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_attempts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedAlternativeId" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "timeSpentSeconds" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_masteries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "masteryScore" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "totalAttempts" INTEGER NOT NULL DEFAULT 0,
    "correctAttempts" INTEGER NOT NULL DEFAULT 0,
    "lastPracticedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_masteries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "topic_nodes_slug_key" ON "topic_nodes"("slug");

-- CreateIndex
CREATE INDEX "topic_nodes_area_discipline_idx" ON "topic_nodes"("area", "discipline");

-- CreateIndex
CREATE INDEX "topic_edges_sourceTopicId_idx" ON "topic_edges"("sourceTopicId");

-- CreateIndex
CREATE INDEX "topic_edges_targetTopicId_idx" ON "topic_edges"("targetTopicId");

-- CreateIndex
CREATE UNIQUE INDEX "topic_edges_sourceTopicId_targetTopicId_relationType_key" ON "topic_edges"("sourceTopicId", "targetTopicId", "relationType");

-- CreateIndex
CREATE INDEX "questions_area_discipline_idx" ON "questions"("area", "discipline");

-- CreateIndex
CREATE INDEX "questions_year_edition_idx" ON "questions"("year", "edition");

-- CreateIndex
CREATE INDEX "alternatives_questionId_idx" ON "alternatives"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "alternatives_questionId_letter_key" ON "alternatives"("questionId", "letter");

-- CreateIndex
CREATE INDEX "question_topics_topicId_idx" ON "question_topics"("topicId");

-- CreateIndex
CREATE INDEX "question_topics_questionId_idx" ON "question_topics"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "question_topics_questionId_topicId_key" ON "question_topics"("questionId", "topicId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "question_attempts_userId_questionId_idx" ON "question_attempts"("userId", "questionId");

-- CreateIndex
CREATE INDEX "question_attempts_questionId_idx" ON "question_attempts"("questionId");

-- CreateIndex
CREATE INDEX "topic_masteries_userId_idx" ON "topic_masteries"("userId");

-- CreateIndex
CREATE INDEX "topic_masteries_topicId_idx" ON "topic_masteries"("topicId");

-- CreateIndex
CREATE UNIQUE INDEX "topic_masteries_userId_topicId_key" ON "topic_masteries"("userId", "topicId");

-- AddForeignKey
ALTER TABLE "topic_edges" ADD CONSTRAINT "topic_edges_sourceTopicId_fkey" FOREIGN KEY ("sourceTopicId") REFERENCES "topic_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_edges" ADD CONSTRAINT "topic_edges_targetTopicId_fkey" FOREIGN KEY ("targetTopicId") REFERENCES "topic_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternatives" ADD CONSTRAINT "alternatives_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_topics" ADD CONSTRAINT "question_topics_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_topics" ADD CONSTRAINT "question_topics_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topic_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_attempts" ADD CONSTRAINT "question_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_attempts" ADD CONSTRAINT "question_attempts_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_attempts" ADD CONSTRAINT "question_attempts_selectedAlternativeId_fkey" FOREIGN KEY ("selectedAlternativeId") REFERENCES "alternatives"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_masteries" ADD CONSTRAINT "topic_masteries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_masteries" ADD CONSTRAINT "topic_masteries_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topic_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
