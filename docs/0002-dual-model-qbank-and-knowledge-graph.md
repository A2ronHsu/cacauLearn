# 2. Dual-Model Architecture: QBank MVP to Knowledge Graph

Date: 2026-09-23

## Status
Accepted

## Context
CacauLearn is designed to launch first as an ENEM Question Bank (Phase 1) and pivot into an adaptive concept-graph learning platform (Phase 2). 

If we design the initial database schema solely around flat categorization (e.g., `question.subject = "Física"`), transitioning to a knowledge graph later would require a painful schema rewrite and data migration.

## Decision
From Day 1, we adopt a dual-model-ready data schema:
1. **Topic Nodes (`TopicNode`)**: Represent concepts (e.g., *"Função Afim"*, *"Leis de Newton"*).
2. **Topic Edges (`TopicEdge`)**: Represent relationships between concepts (`PREREQUISITE_OF`, `SUBCONCEPT_OF`, `RELATED_TO`).
3. **Questions (`Question`)**: Instead of carrying just static strings, each question associates with one or more `TopicNode` records.
4. **Relational Graph Storage**: Use PostgreSQL (relational database with recursive CTE support) to handle both the core relational QBank entities and graph traversals efficiently without introducing extra database infrastructure upfront.

## Consequences
### Positive
- Zero data restructuring needed when transitioning from Phase 1 to Phase 2.
- The QBank MVP immediately benefits from precise concept filtering and topic tagging.
- Graph traversals (e.g., finding prerequisites for missed questions) can be implemented directly using SQL recursive queries.

### Negative / Trade-offs
- Slightly higher initial modeling effort than a simplistic single-table QBank.
- Requires maintaining concept nodes and edge relationships alongside questions.
