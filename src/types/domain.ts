export type ExamArea = "CN" | "CH" | "LC" | "MT";

export type ExamEdition = "REGULAR" | "PPL" | "DIGITAL" | "REAPLICATION";

export type AlternativeLetter = "A" | "B" | "C" | "D" | "E";

export type DifficultyLevel = "VERY_EASY" | "EASY" | "MEDIUM" | "HARD" | "VERY_HARD";

export type RelationType = "PREREQUISITE_OF" | "SUBCONCEPT_OF" | "RELATED_TO";

// -----------------------------------------------------------------------------
// Knowledge Graph Domain Entities
// -----------------------------------------------------------------------------

export interface TopicNode {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  area: ExamArea;
  discipline: string;
  level: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TopicEdge {
  id: string;
  sourceTopicId: string;
  targetTopicId: string;
  relationType: RelationType;
  weight: number;
  createdAt: Date;
}

export interface ConceptNeighborhood {
  node: TopicNode;
  prerequisites: TopicNode[];
  subconcepts: TopicNode[];
  related: TopicNode[];
}

export interface CreateTopicNodeDTO {
  slug: string;
  name: string;
  description?: string;
  area: ExamArea;
  discipline: string;
  level?: number;
}

export interface CreateTopicEdgeDTO {
  sourceTopicId: string;
  targetTopicId: string;
  relationType: RelationType;
  weight?: number;
}

// -----------------------------------------------------------------------------
// Question Bank Domain Entities
// -----------------------------------------------------------------------------

export interface Image {
  id: string;
  url: string;
  altText: string;
  description: string | null;
  orderIndex: number;
  questionId: string | null;
  alternativeId: string | null;
  createdAt: Date;
}

export interface CreateImageDTO {
  url: string;
  altText: string;
  description?: string;
  orderIndex: number;
}

export interface Alternative {
  id: string;
  questionId: string;
  letter: AlternativeLetter;
  text: string;
  isCorrect: boolean;
  explanation: string | null;
  images: Image[];
}

export interface QuestionTopicLink {
  topicId: string;
  isPrimary: boolean;
  topic?: TopicNode;
}

export interface Question {
  id: string;
  year: number;
  edition: ExamEdition;
  area: ExamArea;
  discipline: string;
  originalNumber: number | null;
  context: string | null;
  statement: string;
  explanation: string | null;
  competencyCode: string | null;
  skillCode: string | null;
  difficulty: DifficultyLevel | null;
  createdAt: Date;
  updatedAt: Date;
  images: Image[];
  alternatives: Alternative[];
  topics?: QuestionTopicLink[];
}

export interface QuestionFilters {
  area?: ExamArea;
  discipline?: string;
  year?: number;
  edition?: ExamEdition;
  difficulty?: DifficultyLevel;
  topicId?: string;
  skillCode?: string;
  limit?: number;
  offset?: number;
}

export interface CreateAlternativeDTO {
  letter: AlternativeLetter;
  text: string;
  isCorrect: boolean;
  explanation?: string;
  images?: CreateImageDTO[];
}

export interface CreateQuestionDTO {
  year: number;
  edition?: ExamEdition;
  area: ExamArea;
  discipline: string;
  originalNumber?: number;
  context?: string;
  statement: string;
  explanation?: string;
  competencyCode?: string;
  skillCode?: string;
  difficulty?: DifficultyLevel;
  images?: CreateImageDTO[];
  alternatives: CreateAlternativeDTO[];
  topicIds?: { topicId: string; isPrimary?: boolean }[];
}

// -----------------------------------------------------------------------------
// Mastery & Practice Domain Entities
// -----------------------------------------------------------------------------

export interface QuestionAttempt {
  id: string;
  userId: string;
  questionId: string;
  selectedAlternativeId: string;
  isCorrect: boolean;
  timeSpentSeconds: number | null;
  createdAt: Date;
}

export interface TopicMastery {
  id: string;
  userId: string;
  topicId: string;
  masteryScore: number;
  totalAttempts: number;
  correctAttempts: number;
  lastPracticedAt: Date;
  updatedAt: Date;
}
