-- AlterTable
ALTER TABLE "questions" ADD COLUMN     "figureDescriptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "figureUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
