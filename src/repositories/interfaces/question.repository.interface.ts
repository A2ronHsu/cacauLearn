import type {
  Question,
  QuestionFilters,
  CreateQuestionDTO,
  Alternative,
  ExamEdition,
} from "../../types/domain.js";

export interface IQuestionRepository {
  /**
   * Find a question by its unique ID, including its alternatives and tagged topics.
   */
  findById(id: string): Promise<Question | null>;

  /**
   * Search and filter questions by area, discipline, year, topic, or skill.
   */
  findMany(filters: QuestionFilters): Promise<{ questions: Question[]; total: number }>;

  /**
   * Fetch a random batch of questions for practice or mock exams.
   */
  findRandom(filters: QuestionFilters, count: number): Promise<Question[]>;

  /**
   * Create a new ENEM question along with its 5 alternatives and concept associations.
   */
  create(dto: CreateQuestionDTO): Promise<Question>;

  /**
   * Fetch the specific alternative chosen for a question.
   */
  findAlternativeById(alternativeId: string): Promise<Alternative | null>;

  /**
   * Count total questions matching filters.
   */
  count(filters: QuestionFilters): Promise<number>;

  /**
   * Delete existing questions for a given year (and optional edition) prior to re-ingestion.
   */
  deleteByYear(year: number, edition?: ExamEdition): Promise<number>;
}
