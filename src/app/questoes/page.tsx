"use client";

import React, { useEffect, useState, useCallback } from "react";
import { QuestionCard } from "@/components/questions/question-card";
import { ConceptPanel } from "@/components/questions/concept-panel";
import type { Question, ExamArea, TopicNode } from "@/types/domain";
import {
  BookOpen,
  Filter,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";

const AREAS: { key: ExamArea | "ALL"; label: string }[] = [
  { key: "ALL", label: "Todas as Áreas" },
  { key: "MT", label: "Matemática (MT)" },
  { key: "CN", label: "Ciências da Natureza (CN)" },
  { key: "CH", label: "Ciências Humanas (CH)" },
  { key: "LC", label: "Linguagens e Códigos (LC)" },
];

const YEARS = ["TODOS", "2024", "2023", "2022"];
const BATCH_SIZE = 20;

export default function QuestoesPage() {
  const [selectedArea, setSelectedArea] = useState<ExamArea | "ALL">("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("TODOS");
  const [selectedTopic, setSelectedTopic] = useState<TopicNode | null>(null);

  // 0-based index of the single focused question across the filtered set
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [questionNumberInput, setQuestionNumberInput] = useState<string>("1");
  const [conceptsRevealed, setConceptsRevealed] = useState<boolean>(false);

  const [batch, setBatch] = useState<{ start: number; items: Question[] }>({
    start: 0,
    items: [],
  });
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const windowStart = Math.floor(currentIndex / BATCH_SIZE) * BATCH_SIZE;

  const fetchBatch = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedArea !== "ALL") params.set("area", selectedArea);
      if (selectedYear !== "TODOS") params.set("year", selectedYear);
      if (selectedTopic) params.set("topicId", selectedTopic.id);
      params.set("limit", BATCH_SIZE.toString());
      params.set("offset", windowStart.toString());

      const res = await fetch(`/api/questions?${params.toString()}`);
      const json = await res.json();

      if (res.ok) {
        setBatch({ start: windowStart, items: json.data });
        setTotal(json.pagination.total);
      }
    } catch (err) {
      console.error("Erro ao carregar questões:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedArea, selectedYear, selectedTopic, windowStart]);

  useEffect(() => {
    fetchBatch();
  }, [fetchBatch]);

  const activeQuestion =
    batch.start === windowStart
      ? (batch.items[currentIndex - windowStart] ?? null)
      : null;

  const goToIndex = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= total) return;
      setConceptsRevealed(false);
      setCurrentIndex(nextIdx);
    },
    [total]
  );

  useEffect(() => {
    setQuestionNumberInput(String(currentIndex + 1));
  }, [currentIndex]);

  const commitQuestionJump = () => {
    const parsed = Number.parseInt(questionNumberInput.trim(), 10);
    if (Number.isNaN(parsed) || total <= 0) {
      setQuestionNumberInput(String(currentIndex + 1));
      return;
    }
    const clamped = Math.min(Math.max(parsed, 1), total);
    setQuestionNumberInput(String(clamped));
    if (clamped - 1 !== currentIndex) {
      goToIndex(clamped - 1);
    }
  };

  // Keyboard navigation (ArrowLeft / ArrowRight) for quick focus-mode stepping
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      if (e.key === "ArrowLeft" && currentIndex > 0) {
        goToIndex(currentIndex - 1);
      } else if (e.key === "ArrowRight" && currentIndex + 1 < total) {
        goToIndex(currentIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, total, goToIndex]);

  const handleFilterByTopic = (topic: TopicNode) => {
    setSelectedTopic(topic);
    setSelectedArea(topic.area);
    setCurrentIndex(0);
    setConceptsRevealed(false);
  };

  const clearTopicFilter = () => {
    setSelectedTopic(null);
    setCurrentIndex(0);
    setConceptsRevealed(false);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 font-extrabold text-amber-900 text-xl tracking-tight"
          >
            <Sparkles className="w-5 h-5 text-amber-600" />
            <span>CacauLearn</span>
          </Link>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full">
            <BookOpen className="w-4 h-4 text-amber-700" />
            <span>Modo Foco · ENEM</span>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Header & Filters */}
        <header className="mb-6">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">
            Questões do ENEM
          </h1>
          <p className="text-slate-600 text-sm mb-5">
            Resolva uma questão por vez sem distrações e consulte os conceitos e
            pré-requisitos quando desejar.
          </p>

          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Area Filter */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
              <Filter className="w-4 h-4 text-slate-400 flex-shrink-0" />
              {AREAS.map((area) => (
                <button
                  key={area.key}
                  type="button"
                  onClick={() => {
                    setSelectedArea(area.key);
                    if (selectedTopic && area.key !== "ALL" && area.key !== selectedTopic.area) {
                      setSelectedTopic(null);
                    }
                    setCurrentIndex(0);
                    setConceptsRevealed(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedArea === area.key
                      ? "bg-amber-800 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {area.label}
                </button>
              ))}
            </div>

            {/* Year Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Ano:</span>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setCurrentIndex(0);
                  setConceptsRevealed(false);
                }}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-lg px-3 py-1.5 font-medium outline-none focus:border-amber-600"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y === "TODOS" ? "Todos os Anos" : y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Topic Filter Pill */}
          {selectedTopic && (
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold px-3 py-1.5 rounded-full">
                <span>Conceito: {selectedTopic.name}</span>
                <button
                  type="button"
                  onClick={clearTopicFilter}
                  aria-label="Limpar filtro de conceito"
                  className="hover:bg-emerald-200/60 rounded-full p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            </div>
          )}
        </header>

        {/* Top Focus Navigation Bar */}
        {!loading && total > 0 && (
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-4 py-2.5 mb-5 shadow-xs">
            <button
              type="button"
              disabled={currentIndex <= 0}
              onClick={() => goToIndex(currentIndex - 1)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Anterior
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitQuestionJump();
                const input = e.currentTarget.querySelector("input");
                input?.blur();
              }}
              className="flex items-center gap-1.5 text-xs text-slate-600 font-medium"
            >
              <label htmlFor="question-number-input" className="hidden sm:inline">
                Questão
              </label>
              <input
                id="question-number-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                aria-label="Ir para o número da questão"
                value={questionNumberInput}
                onChange={(e) =>
                  setQuestionNumberInput(e.target.value.replace(/\D/g, ""))
                }
                onFocus={(e) => e.currentTarget.select()}
                onBlur={commitQuestionJump}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setQuestionNumberInput(String(currentIndex + 1));
                    e.currentTarget.blur();
                  }
                }}
                className="w-14 px-2 py-1 text-center font-bold text-slate-900 tabular-nums bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition-colors"
              />
              <span>
                de <strong className="text-slate-900 tabular-nums">{total}</strong>
              </span>
            </form>

            <button
              type="button"
              disabled={currentIndex + 1 >= total}
              onClick={() => goToIndex(currentIndex + 1)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              Próxima
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Focus View Body */}
        {loading && !activeQuestion ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-amber-700 mb-3" />
            <p className="text-sm font-medium">Carregando questão...</p>
          </div>
        ) : !activeQuestion ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-bold text-slate-800 text-base mb-1">
              Nenhuma questão encontrada
            </h3>
            <p className="text-xs text-slate-500">
              Tente ajustar seus filtros de área, ano ou conceito.
            </p>
          </div>
        ) : (
          <div>
            <QuestionCard
              key={activeQuestion.id}
              question={activeQuestion}
              indexNumber={currentIndex + 1}
            />

            <ConceptPanel
              question={activeQuestion}
              revealed={conceptsRevealed}
              onToggle={() => setConceptsRevealed((prev) => !prev)}
              onFilterByTopic={handleFilterByTopic}
            />
          </div>
        )}

        {/* Bottom Focus Navigation Controls */}
        {!loading && total > 1 && activeQuestion && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200">
            <button
              type="button"
              disabled={currentIndex <= 0}
              onClick={() => goToIndex(currentIndex - 1)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Questão anterior
            </button>
            <span className="text-xs text-slate-400 hidden sm:inline">
              Dica: use as setas ← e → do teclado para navegar
            </span>
            <button
              type="button"
              disabled={currentIndex + 1 >= total}
              onClick={() => goToIndex(currentIndex + 1)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              Próxima questão <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
