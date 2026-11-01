import type {
  TopicNode,
  TopicEdge,
  ConceptNeighborhood,
  CreateTopicNodeDTO,
  CreateTopicEdgeDTO,
  ExamArea,
  RelationType,
} from "../../types/domain.js";

export interface IGraphRepository {
  /**
   * Find a concept node by its unique ID.
   */
  findTopicById(id: string): Promise<TopicNode | null>;

  /**
   * Find a concept node by its unique URL-friendly slug.
   */
  findTopicBySlug(slug: string): Promise<TopicNode | null>;

  /**
   * List concept nodes, optionally filtered by ENEM area or discipline.
   */
  findTopics(filters?: { area?: ExamArea; discipline?: string }): Promise<TopicNode[]>;

  /**
   * Create a new concept node in the knowledge graph.
   */
  createTopic(dto: CreateTopicNodeDTO): Promise<TopicNode>;

  /**
   * Idempotently create or update a concept node matched by its unique slug.
   */
  upsertTopic(dto: CreateTopicNodeDTO): Promise<TopicNode>;

  /**
   * Create a directional edge between two concepts (e.g., PREREQUISITE_OF).
   */
  createEdge(dto: CreateTopicEdgeDTO): Promise<TopicEdge>;

  /**
   * Idempotently create or update a directional edge matched by (source, target, relationType).
   */
  upsertEdge(dto: CreateTopicEdgeDTO): Promise<TopicEdge>;

  /**
   * Get direct prerequisites for a given concept (nodes that must be mastered first).
   */
  getPrerequisites(topicId: string): Promise<TopicNode[]>;

  /**
   * Get subconcepts of a given concept.
   */
  getSubconcepts(topicId: string): Promise<TopicNode[]>;

  /**
   * Get concepts related to a given concept.
   */
  getRelatedConcepts(topicId: string): Promise<TopicNode[]>;

  /**
   * Fetch the full local neighborhood (node + prerequisites + subconcepts + related).
   */
  getConceptNeighborhood(topicId: string): Promise<ConceptNeighborhood | null>;

  /**
   * Recursive traversal: Get the full prerequisite ancestor tree up to a given depth.
   */
  getPrerequisiteTree(topicId: string, maxDepth?: number): Promise<TopicNode[]>;
}
