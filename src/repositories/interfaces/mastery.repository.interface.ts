import type { QuestionAttempt, TopicMastery } from "../../types/domain.js";

export interface RecordAttemptDTO {
  userId: string;
  questionId: string;
  selectedAlternativeId: string;
  isCorrect: boolean;
  timeSpentSeconds?: number;
}

export interface IMasteryRepository {
  /**
   * Record a student's question attempt.
   */
  recordAttempt(dto: RecordAttemptDTO): Promise<QuestionAttempt>;

  /**
   * Get student mastery record for a specific concept topic.
   */
  getTopicMastery(userId: string, topicId: string): Promise<TopicMastery | null>;

  /**
   * Get all mastery scores for a student across an entire discipline or area.
   */
  getUserMasteries(userId: string): Promise<TopicMastery[]>;

  /**
   * Update or initialize mastery score for a concept topic.
   */
  upsertMastery(userId: string, topicId: string, isCorrect: boolean): Promise<TopicMastery>;
}
