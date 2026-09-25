"use client";

import React, { useEffect, useState, useCallback } from "react";
import { QuestionCard } from "@/components/questions/question-card";
import type { Question, ExamArea } from "@/types/domain";
import { BookOpen, Filter, ArrowLeft, ArrowRight, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";

const AREAS: { key: ExamArea | "ALL"; label: string }[] = [
  { key: "ALL", label: "Todas as Áreas" },
  { key: "MT", label: "Matemática (MT)" },
  { key: "CN", label: "Ciências da Natureza (CN)" },
  { key: "CH", label: "Ciências Humanas (CH)" },
  { key: "LC", label: "Linguagens e Códigos (LC)" },
];

const YEARS = ["TODOS", "2024", "2023", "2022"];

export default function QuestoesPage() {
  const [selectedArea, setSelectedArea] = useState<ExamArea | "ALL">("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("TODOS");
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(5);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedArea !== "ALL") params.set("area", selectedArea);
      if (selectedYear !== "TODOS") params.set("year", selectedYear);
      params.set("limit", pageSize.toString());
      params.set("offset", ((page - 1) * pageSize).toString());

      const res = await fetch(`/api/questions?${params.toString()}`);
      const json = await res.json();

      if (res.ok) {
        setQuestions(json.data);
        setTotal(json.pagination.total);
      }
    } catch (err) {
      console.error("Erro ao carregar questões:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedArea, selectedYear, page, pageSize]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-amber-900 text-xl tracking-tight">
            <Sparkles className="w-5 h-5 text-amber-600" />
            <span>CacauLearn</span>
          </Link>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full">
            <BookOpen className="w-4 h-4 text-amber-700" />
            <span>Banco de Questões ENEM</span>
          </div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Header & Filters */}
        <header className="mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">
            Questões do ENEM
          </h1>
          <p className="text-slate-600 text-sm mb-6">
            Pratique com questões reais do exame, filtre por área do conhecimento e receba retorno imediato.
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
                    setPage(1);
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
                  setPage(1);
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
        </header>

        {/* Question Counter */}
        <div className="flex items-center justify-between text-xs text-slate-500 mb-4 px-1">
          <span>
            Exibindo <strong>{questions.length}</strong> de <strong>{total}</strong> questões encontradas
          </span>
          <span>Página {page} de {totalPages}</span>
        </div>

        {/* Questions Feed */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-amber-700 mb-3" />
            <p className="text-sm font-medium">Carregando questões...</p>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-bold text-slate-800 text-base mb-1">Nenhuma questão encontrada</h3>
            <p className="text-xs text-slate-500">Tente ajustar seus filtros de área ou ano.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {questions.map((q, idx) => (
              <QuestionCard
                key={q.id}
                question={q}
                indexNumber={(page - 1) * pageSize + idx + 1}
              />
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-center gap-4 mt-8 pt-4 border-t border-slate-200">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-sm transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Anterior
            </button>
            <span className="text-xs font-bold text-slate-700">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-sm transition-all"
            >
              Próxima <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
