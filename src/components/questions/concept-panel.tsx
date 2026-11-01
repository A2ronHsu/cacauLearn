"use client";

import React, { useEffect, useState } from "react";
import { FormattedText } from "@/components/math/formatted-text";
import type { ConceptNeighborhood, Question, TopicNode } from "@/types/domain";
import {
  Eye,
  EyeOff,
  Filter,
  GitBranch,
  Layers,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";

interface ConceptPanelProps {
  question: Question;
  revealed: boolean;
  onToggle: () => void;
  onFilterByTopic?: (topic: TopicNode) => void;
}

const LEVEL_LABELS: Record<number, string> = {
  1: "Base / Fundamental",
  2: "Intermediário",
  3: "Avançado",
};

export function ConceptPanel({
  question,
  revealed,
  onToggle,
  onFilterByTopic,
}: ConceptPanelProps) {
  const granularTopics = (question.topics ?? []).filter(
    (link) => link.topic && !link.topic.slug.endsWith("-geral")
  );

  const [focusedTopicId, setFocusedTopicId] = useState<string | null>(null);
  const [neighborhoodCache, setNeighborhoodCache] = useState<
    Record<string, ConceptNeighborhood>
  >({});
  const [loadingGraph, setLoadingGraph] = useState<boolean>(false);

  // Default focused concept to the question's primary topic whenever question changes
  useEffect(() => {
    const primary =
      granularTopics.find((t) => t.isPrimary)?.topicId ??
      granularTopics[0]?.topicId ??
      null;
    setFocusedTopicId(primary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  // Fetch concept neighborhood lazily only AFTER the student clicks "Ver conceitos"
  useEffect(() => {
    if (!revealed || !focusedTopicId || neighborhoodCache[focusedTopicId]) {
      return;
    }

    let cancelled = false;
    setLoadingGraph(true);

    fetch(`/api/topics/${focusedTopicId}/neighborhood`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) {
          setNeighborhoodCache((prev) => ({
            ...prev,
            [focusedTopicId]: json.data,
          }));
        }
      })
      .catch((err) => {
        console.error("Erro ao buscar pré-requisitos do conceito:", err);
      })
      .finally(() => {
        if (!cancelled) setLoadingGraph(false);
      });

    return () => {
      cancelled = true;
    };
  }, [revealed, focusedTopicId, neighborhoodCache]);

  const activeNeighborhood = focusedTopicId
    ? neighborhoodCache[focusedTopicId]
    : undefined;

  return (
    <section className="mt-4 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all">
      {/* Header / Trigger Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-sm">
          {revealed ? (
            <>
              <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span className="font-bold text-slate-900">
                Conceitos Relacionados à Questão
              </span>
              {(question.competencyCode || question.skillCode) && (
                <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono text-xs font-semibold">
                  {question.competencyCode ? `${question.competencyCode} · ` : ""}
                  {question.skillCode ?? ""}
                </span>
              )}
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span className="text-xs sm:text-sm text-slate-600">
                Conceitos ocultos para evitar dicas antes da resolução.
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={revealed}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            revealed
              ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
              : "bg-slate-900 hover:bg-slate-800 text-white"
          }`}
        >
          {revealed ? (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              Ocultar conceitos
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              Ver conceitos
            </>
          )}
        </button>
      </div>

      {/* Expanded Concept Graph Section */}
      {revealed && (
        <div className="border-t border-slate-100 p-5 bg-slate-50/50 space-y-5">
          {granularTopics.length === 0 ? (
            <div className="text-center py-6 px-4 text-slate-500 text-xs">
              <Layers className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold text-slate-700 mb-0.5">
                Conceitos em mapeamento
              </p>
              <p>
                Esta questão ainda não foi classificada nos conceitos granulares da
                disciplina.
              </p>
            </div>
          ) : (
            <>
              {/* Tagged Concepts Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {granularTopics.map((link) => {
                  const topic = link.topic!;
                  const isFocused = topic.id === focusedTopicId;

                  return (
                    <div
                      key={topic.id}
                      onClick={() => setFocusedTopicId(topic.id)}
                      className={`rounded-xl border p-4 transition-all cursor-pointer bg-white ${
                        isFocused
                          ? "border-amber-500 ring-1 ring-amber-500/40 shadow-xs"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                            link.isPrimary
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {link.isPrimary ? "Conceito Principal" : "Conceito Secundário"}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          {LEVEL_LABELS[topic.level] ?? `Nível ${topic.level}`}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 text-sm mb-1">
                        {topic.name}
                      </h4>

                      {topic.description && (
                        <div className="text-xs text-slate-600 leading-relaxed">
                          <FormattedText content={topic.description} />
                        </div>
                      )}

                      {onFilterByTopic && (
                        <div className="mt-3 pt-2 border-t border-slate-100 flex justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFilterByTopic(topic);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
                          >
                            <Filter className="w-3 h-3" />
                            Praticar este conceito
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Knowledge Graph Neighborhood for the Focused Concept */}
              {focusedTopicId && (
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <GitBranch className="w-3.5 h-3.5 text-amber-700" />
                      <span>
                        Conexões no Grafo
                        {activeNeighborhood
                          ? ` · ${activeNeighborhood.node.name}`
                          : ""}
                      </span>
                    </div>
                    {granularTopics.length > 1 && (
                      <span className="text-[11px] text-slate-400">
                        Clique em outro card acima para inspecionar seus pré-requisitos
                      </span>
                    )}
                  </div>

                  {loadingGraph && !activeNeighborhood ? (
                    <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                      <span>Carregando pré-requisitos...</span>
                    </div>
                  ) : activeNeighborhood ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                          Pré-requisitos diretos (revisar antes)
                        </p>
                        {activeNeighborhood.prerequisites.length === 0 ? (
                          <p className="text-slate-400 italic">
                            Conceito de base — não exige pré-requisitos anteriores.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {activeNeighborhood.prerequisites.map((prereq) => (
                              <button
                                key={prereq.id}
                                type="button"
                                onClick={() => onFilterByTopic?.(prereq)}
                                title={prereq.description ?? prereq.name}
                                className="text-left bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer"
                              >
                                {prereq.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {activeNeighborhood.related.length > 0 && (
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                            Conceitos relacionados
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {activeNeighborhood.related.map((rel) => (
                              <button
                                key={rel.id}
                                type="button"
                                onClick={() => onFilterByTopic?.(rel)}
                                title={rel.description ?? rel.name}
                                className="text-left bg-white border border-slate-200 hover:border-amber-400 text-slate-600 hover:text-amber-900 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                              >
                                {rel.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
