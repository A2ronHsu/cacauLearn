import type { IQuestionRepository } from "../repositories/interfaces/question.repository.interface.js";
import type { IMasteryRepository } from "../repositories/interfaces/mastery.repository.interface.js";
import type {
  Question,
  QuestionFilters,
  AlternativeLetter,
} from "../types/domain.js";

export interface AnswerResult {
  isCorrect: boolean;
  correctLetter: AlternativeLetter;
  explanation: string | null;
  selectedAlternativeId: string;
}

export class QuestionService {
  constructor(
    private readonly questionRepo: IQuestionRepository,
    private readonly masteryRepo?: IMasteryRepository
  ) {}

  /**
   * Retrieves a paginated list of questions with optional filters.
   * By default, strips `isCorrect` from alternatives so the client cannot cheat.
   */
  async listQuestions(
    filters: QuestionFilters
  ): Promise<{ questions: Question[]; total: number }> {
    const result = await this.questionRepo.findMany(filters);

    // Sanitize alternatives to avoid exposing the answer key before answering
    const sanitizedQuestions = result.questions.map((q) => ({
      ...q,
      alternatives: q.alternatives.map((alt) => ({
        ...alt,
        isCorrect: false, // hidden until submitted
        explanation: null, // hidden until submitted
      })),
    }));

    return {
      questions: sanitizedQuestions,
      total: result.total,
    };
  }

  /**
   * Retrieves full details of a single question (sanitized).
   */
  async getQuestionById(id: string): Promise<Question | null> {
    const question = await this.questionRepo.findById(id);
    if (!question) return null;

    return {
      ...question,
      alternatives: question.alternatives.map((alt) => ({
        ...alt,
        isCorrect: false,
        explanation: null,
      })),
    };
  }

  /**
   * Evaluates a user's answer submission.
   * Returns verification result and distractor/resolution explanation.
   * If userId is provided and masteryRepo is configured, records the attempt and updates mastery.
   */
  async submitAnswer(params: {
    questionId: string;
    selectedAlternativeId: string;
    userId?: string;
    timeSpentSeconds?: number;
  }): Promise<AnswerResult> {
    const question = await this.questionRepo.findById(params.questionId);
    if (!question) {
      throw new Error(`Question not found with ID: ${params.questionId}`);
    }

    const selectedAlt = question.alternatives.find(
      (a) => a.id === params.selectedAlternativeId
    );
    if (!selectedAlt) {
      throw new Error(
        `Alternative with ID ${params.selectedAlternativeId} does not belong to question ${params.questionId}`
      );
    }

    const correctAlt = question.alternatives.find((a) => a.isCorrect);
    if (!correctAlt) {
      throw new Error(`Question ${params.questionId} has no correct alternative configured.`);
    }

    const isCorrect = selectedAlt.isCorrect;

    // Optional mastery tracking if userId and masteryRepo exist
    if (params.userId && this.masteryRepo) {
      await this.masteryRepo.recordAttempt({
        userId: params.userId,
        questionId: params.questionId,
        selectedAlternativeId: params.selectedAlternativeId,
        isCorrect,
        timeSpentSeconds: params.timeSpentSeconds,
      });

      // Update topic mastery for each associated topic
      if (question.topics?.length) {
        for (const t of question.topics) {
          await this.masteryRepo.upsertMastery(params.userId, t.topicId, isCorrect);
        }
      }
    }

    return {
      isCorrect,
      correctLetter: correctAlt.letter,
      explanation: selectedAlt.explanation || question.explanation,
      selectedAlternativeId: params.selectedAlternativeId,
    };
  }
}
