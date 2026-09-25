"use client";

import React, { useState } from "react";
import { FormattedText } from "@/components/math/formatted-text";
import type { Question, AlternativeLetter } from "@/types/domain";
import { CheckCircle2, XCircle, HelpCircle, Loader2 } from "lucide-react";

interface QuestionCardProps {
  question: Question;
  indexNumber?: number;
}

interface AnswerResponse {
  isCorrect: boolean;
  correctLetter: AlternativeLetter;
  explanation: string | null;
  selectedAlternativeId: string;
}

const AREA_LABELS: Record<string, string> = {
  CN: "Ciências da Natureza",
  CH: "Ciências Humanas",
  LC: "Linguagens e Códigos",
  MT: "Matemática",
};

export function QuestionCard({ question, indexNumber }: QuestionCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<AnswerResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!selectedId || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/questions/${question.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedAlternativeId: selectedId }),
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.error || "Falha ao enviar resposta");
      }

      setResult(json.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <article className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 mb-6 transition-all">
      {/* Question Header / Meta */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4 text-xs font-medium text-slate-500">
        <div className="flex items-center gap-2">
          <span className="bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded">
            ENEM {question.year}
          </span>
          <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded">
            Questão {question.originalNumber ?? indexNumber ?? ""}
          </span>
          <span className="text-slate-600">
            {AREA_LABELS[question.area] ?? question.area}
          </span>
        </div>
        {question.discipline && (
          <span className="text-amber-800 font-semibold">{question.discipline}</span>
        )}
      </header>

      {/* Context / Support Text (if present) */}
      {question.context && (
        <div className="bg-slate-50 p-4 rounded-lg border-l-4 border-amber-600 text-slate-700 text-sm mb-4">
          <FormattedText content={question.context} />
        </div>
      )}

      {/* Main Statement (Enunciado) & Figures */}
      <div className="text-slate-900 text-base leading-relaxed mb-6 font-normal space-y-4">
        {/* Render question text, splitting on [[placeholder]] to insert local images */}
        {(() => {
          const parts = question.statement.split("[[placeholder]]");
          return parts.map((part, pIdx) => {
            const figureUrl = question.figureUrls?.[pIdx];
            const figureDesc = question.figureDescriptions?.[pIdx];

            return (
              <React.Fragment key={pIdx}>
                {part.trim() && <FormattedText content={part} />}
                {figureUrl && (
                  <div className="my-4 p-2 bg-slate-50 border border-slate-200 rounded-lg flex flex-col items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={figureUrl}
                      alt={figureDesc || `Figura de apoio da questão ${question.originalNumber ?? ""}`}
                      className="max-h-96 object-contain rounded-md"
                      loading="lazy"
                    />
                    {figureDesc && (
                      <details className="w-full mt-2 text-xs text-slate-500 cursor-pointer">
                        <summary className="font-medium text-amber-800 hover:text-amber-900 select-none">
                          Ver audiodescrição da imagem
                        </summary>
                        <p className="mt-1 p-2 bg-white rounded border border-slate-100 text-slate-600 leading-normal">
                          {figureDesc}
                        </p>
                      </details>
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          });
        })()}
      </div>

      {/* Alternatives */}
      <div className="space-y-3 mb-6">
        {question.alternatives.map((alt) => {
          const isSelected = selectedId === alt.id;
          const isSubmitted = !!result;
          const isThisCorrect = result && alt.letter === result.correctLetter;
          const isThisWrongSelection =
            result && isSelected && !result.isCorrect;

          let borderClass = "border-slate-200 hover:border-slate-300 hover:bg-slate-50";
          let badgeClass = "bg-slate-100 text-slate-700";

          if (isSubmitted) {
            if (isThisCorrect) {
              borderClass = "border-emerald-500 bg-emerald-50/50";
              badgeClass = "bg-emerald-600 text-white font-bold";
            } else if (isThisWrongSelection) {
              borderClass = "border-rose-400 bg-rose-50/50";
              badgeClass = "bg-rose-600 text-white font-bold";
            } else {
              borderClass = "border-slate-100 opacity-60";
            }
          } else if (isSelected) {
            borderClass = "border-amber-600 bg-amber-50/40 ring-1 ring-amber-600";
            badgeClass = "bg-amber-700 text-white font-bold";
          }

          return (
            <button
              key={alt.id}
              type="button"
              disabled={isSubmitted || isSubmitting}
              onClick={() => setSelectedId(alt.id)}
              className={`w-full text-left p-3.5 rounded-lg border transition-all flex items-start gap-3.5 cursor-pointer disabled:cursor-default ${borderClass}`}
            >
              <span
                className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${badgeClass}`}
              >
                {alt.letter}
              </span>
              <div className="flex-1 pt-0.5 text-sm">
                <FormattedText content={alt.text} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Submission Action & Feedback */}
      <div className="pt-2 border-t border-slate-100">
        {!result ? (
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              {selectedId ? "Opção selecionada" : "Selecione uma alternativa"}
            </span>
            <button
              type="button"
              disabled={!selectedId || isSubmitting}
              onClick={handleSubmit}
              className="px-5 py-2.5 rounded-lg font-semibold text-sm bg-amber-700 hover:bg-amber-800 disabled:opacity-50 disabled:hover:bg-amber-700 text-white shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Verificando...
                </>
              ) : (
                "Responder"
              )}
            </button>
          </div>
        ) : (
          <div className="rounded-lg p-4 transition-all">
            <div className="flex items-center gap-2 font-bold mb-2">
              {result.isCorrect ? (
                <div className="flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Parabéns, você acertou! (Gabarito: {result.correctLetter})</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-rose-700">
                  <XCircle className="w-5 h-5" />
                  <span>Você errou. A alternativa correta é a {result.correctLetter}.</span>
                </div>
              )}
            </div>

            {result.explanation && (
              <div className="mt-3 p-3 bg-slate-50 rounded-md border border-slate-200 text-xs text-slate-700">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 mb-1">
                  <HelpCircle className="w-4 h-4 text-amber-700" />
                  <span>Comentário Pedagógico:</span>
                </div>
                <FormattedText content={result.explanation} />
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="mt-2 text-xs text-rose-600 font-medium">{error}</p>
        )}
      </div>
    </article>
  );
}
