
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { getDocuments } from "@/services/documentService";
import { retrieveRAGContext } from "@/services/ragService";
import type { IndexedDocument } from "@/types/document";
import type { RAGSource } from "@/types/rag";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatSimilarity(value: number): string {
  if (!Number.isFinite(value)) return "N/A";
  return `${(Math.min(1, Math.max(0, value)) * 100).toFixed(1)}%`;
}

function getStatusStyles(status: IndexedDocument["status"]): string {
  switch (status) {
    case "ready":
      return "border-emerald-400/25 bg-emerald-400/10 text-emerald-300";
    case "processing":
      return "border-amber-400/25 bg-amber-400/10 text-amber-300";
    case "failed":
      return "border-rose-400/25 bg-rose-400/10 text-rose-300";
    default:
      return "border-slate-500/25 bg-slate-500/10 text-slate-300";
  }
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

export default function KnowledgeCenterPanel() {
  const [documents, setDocuments] = useState<IndexedDocument[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [documentsError, setDocumentsError] = useState("");

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [sources, setSources] = useState<RAGSource[]>([]);
  const [searched, setSearched] = useState(false);

  const searchSequence = useRef(0);
  const searchInputRef = useRef<HTMLTextAreaElement>(null);

  const loadDocuments = useCallback(async (signal?: AbortSignal) => {
    setLoadingDocuments(true);
    setDocumentsError("");

    try {
      const result = await getDocuments();

      if (!signal?.aborted) {
        setDocuments(result);
      }
    } catch (error: unknown) {
      if (!signal?.aborted) {
        setDocumentsError(
          getErrorMessage(error, "Unable to load your document library."),
        );
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingDocuments(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadDocuments(controller.signal);

    return () => {
      controller.abort();
      searchSequence.current += 1;
    };
  }, [loadDocuments]);

  const handleRefresh = useCallback(() => {
    void loadDocuments();
  }, [loadDocuments]);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanQuery = query.trim();

    if (!cleanQuery || searching) {
      if (!cleanQuery) {
        setSearchError("Enter a question before searching your knowledge base.");
        searchInputRef.current?.focus();
      }
      return;
    }

    const currentSequence = ++searchSequence.current;

    setSearching(true);
    setSearchError("");
    setSources([]);
    setSearched(false);

    try {
      const result = await retrieveRAGContext({ query: cleanQuery });

      if (currentSequence !== searchSequence.current) return;

      setSources(result.sources);
      setSearched(true);
    } catch (error: unknown) {
      if (currentSequence !== searchSequence.current) return;

      setSearchError(
        getErrorMessage(
          error,
          "Knowledge retrieval failed. Check the backend connection and try again.",
        ),
      );
    } finally {
      if (currentSequence === searchSequence.current) {
        setSearching(false);
      }
    }
  }

  function clearSearch() {
    searchSequence.current += 1;
    setQuery("");
    setSources([]);
    setSearchError("");
    setSearched(false);
    setSearching(false);
    searchInputRef.current?.focus();
  }

  const readyCount = documents.filter(
    (document) => document.status === "ready",
  ).length;

  const processingCount = documents.filter(
    (document) => document.status === "processing",
  ).length;

  const failedCount = documents.filter(
    (document) => document.status === "failed",
  ).length;

  const totalSize = documents.reduce(
    (total, document) =>
      Number.isFinite(document.size_bytes) && document.size_bytes >= 0
        ? total + document.size_bytes
        : total,
    0,
  );

  return (
    <section
      aria-labelledby="orvyn-knowledge-heading"
      className="relative min-w-0 overflow-hidden rounded-2xl border border-cyan-800/40 bg-[#061120]/95 p-4 shadow-[0_0_36px_rgba(0,180,255,0.05)] sm:p-6"
    >
      <div
        aria-hidden="true"
        className="absolute left-6 top-0 h-px w-20 bg-cyan-300 shadow-[0_0_12px_rgba(65,229,255,0.8)]"
      />

      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
            ORVYN / KNOWLEDGE ENGINE
          </p>

          <h2
            id="orvyn-knowledge-heading"
            className="mt-2 text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl"
          >
            Knowledge Center
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Search indexed documents and inspect the source passages retrieved
            for your question.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loadingDocuments}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-800/60 bg-[#091a2b] px-4 py-2 text-sm text-cyan-200 transition hover:border-cyan-400/60 hover:bg-cyan-950/40 disabled:cursor-wait disabled:opacity-50"
        >
          <span
            aria-hidden="true"
            className={loadingDocuments ? "animate-spin" : ""}
          >
            ↻
          </span>
          {loadingDocuments ? "Refreshing…" : "Refresh library"}
        </button>
      </header>

      {/* Library summary */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <article className="rounded-xl border border-cyan-900/40 bg-[#08182a] p-4">
          <p className="text-xs text-slate-400">Total documents</p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {loadingDocuments && documents.length === 0 ? "—" : documents.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Your document library</p>
        </article>

        <article className="rounded-xl border border-emerald-900/40 bg-[#071a1b] p-4">
          <p className="text-xs text-slate-400">Ready to search</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-300">
            {loadingDocuments && documents.length === 0 ? "—" : readyCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Indexed and ready</p>
        </article>

        <article className="rounded-xl border border-amber-900/40 bg-[#1a170e] p-4">
          <p className="text-xs text-slate-400">Processing</p>
          <p className="mt-2 text-2xl font-semibold text-amber-300">
            {loadingDocuments && documents.length === 0 ? "—" : processingCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Indexing in progress</p>
        </article>

        <article className="rounded-xl border border-rose-900/40 bg-[#1b1018] p-4">
          <p className="text-xs text-slate-400">Failed</p>
          <p className="mt-2 text-2xl font-semibold text-rose-300">
            {loadingDocuments && documents.length === 0 ? "—" : failedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Needs attention</p>
        </article>
      </div>

      {/* RAG search */}
      <div className="mt-6 rounded-xl border border-cyan-900/40 bg-[#040d19]/90 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-700/40 bg-cyan-950/40 text-xl text-cyan-300">
            ⌕
          </div>

          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-100">
              Ask your knowledge base
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              ORVYN retrieves relevant passages from documents available to
              your account.
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="mt-4">
          <label
            htmlFor="orvyn-knowledge-query"
            className="mb-2 block text-sm font-medium text-slate-300"
          >
            Your question
          </label>

          <textarea
            ref={searchInputRef}
            id="orvyn-knowledge-query"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);

              if (searchError) setSearchError("");
            }}
            maxLength={2000}
            rows={3}
            placeholder="Ask about a document, find a topic, or retrieve a relevant passage…"
            className="min-h-24 w-full resize-y rounded-xl border border-slate-800 bg-[#020916] px-4 py-3 text-sm leading-6 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500/70 focus:ring-2 focus:ring-cyan-500/10"
            aria-describedby="orvyn-knowledge-query-help"
          />

          <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p
              id="orvyn-knowledge-query-help"
              className="text-xs text-slate-500"
            >
              {query.length}/2000 characters · Searches indexed documents
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={clearSearch}
                disabled={!query && !searched && !searchError && !searching}
                className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-300 transition hover:border-slate-500 hover:bg-slate-800/60 disabled:opacity-40"
              >
                Clear
              </button>

              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="inline-flex min-w-32 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-sm font-semibold text-[#03101d] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {searching ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin rounded-full border-2 border-slate-800/30 border-t-slate-900"
                    />
                    Searching…
                  </>
                ) : (
                  <>
                    <span aria-hidden="true">⌕</span>
                    Retrieve sources
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {searchError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-800/60 bg-rose-950/20 p-3 text-sm text-rose-200"
          >
            <strong className="block">Knowledge search failed</strong>
            <p className="mt-1 break-words text-xs leading-5 text-rose-200/80">
              {searchError}
            </p>
          </div>
        ) : null}

        {searched ? (
          <div className="mt-5 border-t border-slate-800 pt-4" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-100">
                Retrieved sources
              </h4>
              <span className="rounded-full border border-cyan-800/40 bg-cyan-950/30 px-3 py-1 text-xs text-cyan-200">
                {sources.length} {sources.length === 1 ? "match" : "matches"}
              </span>
            </div>

            {sources.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5">
                <p className="text-sm font-medium text-slate-200">
                  No matching passages returned
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  Try a more specific question or check that the relevant
                  documents have finished indexing.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {sources.map((source) => (
                  <article
                    key={`${source.document_id}-${source.chunk_id}`}
                    className="min-w-0 rounded-xl border border-cyan-900/40 bg-[#071525] p-4"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-cyan-200">
                          {source.document_name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Passage {source.chunk_index + 1}
                        </p>
                      </div>

                      <span className="w-fit shrink-0 rounded-full border border-cyan-800/40 bg-cyan-950/30 px-2.5 py-1 text-xs text-cyan-200">
                        Similarity {formatSimilarity(source.similarity)}
                      </span>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
                      {source.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Indexed documents */}
      <div className="mt-7">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-400">
              PERSONAL KNOWLEDGE
            </p>
            <h3 className="mt-1 text-base font-semibold text-slate-100">
              Indexed documents
            </h3>
          </div>

          <span className="text-xs text-slate-500">
            {loadingDocuments && documents.length === 0
              ? "Loading library…"
              : `${documents.length} total`}
          </span>
        </div>

        {documentsError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-900/60 bg-rose-950/20 p-4"
          >
            <p className="text-sm font-semibold text-rose-200">
              Unable to load documents
            </p>
            <p className="mt-2 break-words text-xs leading-5 text-rose-200/80">
              {documentsError}
            </p>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loadingDocuments}
              className="mt-3 rounded-lg border border-rose-800/60 px-3 py-2 text-xs text-rose-200 hover:bg-rose-950/40 disabled:opacity-50"
            >
              Try again
            </button>
          </div>
        ) : loadingDocuments && documents.length === 0 ? (
          <div role="status" className="space-y-2">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-16 animate-pulse rounded-xl border border-slate-800 bg-slate-900/50"
              />
            ))}
            <p className="pt-1 text-xs text-slate-500">
              Loading your account’s document library…
            </p>
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 px-5 py-8 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-cyan-900/50 bg-cyan-950/30 text-2xl text-cyan-300">
              ▤
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-200">
              Your knowledge library is empty
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-slate-500">
              Upload a supported file through ORVYN’s existing file workflow
              and index it before searching its contents.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {documents.map((document) => (
              <article
                key={document.id}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#071321]/80 p-4 transition hover:border-cyan-900/60 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-cyan-900/40 bg-cyan-950/25 text-lg text-cyan-300">
                    ▤
                  </div>

                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-slate-200">
                      {document.name}
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {formatBytes(document.size_bytes)}
                      {" · "}
                      Updated {formatDate(document.updated_at)}
                    </p>

                    {document.status === "failed" &&
                    document.error_message ? (
                      <p className="mt-2 break-words text-xs leading-5 text-rose-300">
                        {document.error_message}
                      </p>
                    ) : null}
                  </div>
                </div>

                <span
                  className={`w-fit shrink-0 rounded-full border px-3 py-1 text-xs capitalize ${getStatusStyles(
                    document.status,
                  )}`}
                >
                  <span
                    className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle"
                    aria-hidden="true"
                  />
                  {document.status}
                </span>
              </article>
            ))}
          </div>
        )}

        {!documentsError && documents.length > 0 ? (
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
            <span>
              {readyCount} ready · {processingCount} processing · {failedCount} failed
            </span>
            <span>Library size: {formatBytes(totalSize)}</span>
          </div>
        ) : null}
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-4 text-[10px] uppercase tracking-[0.12em] text-slate-600">
        <span>ORVYN · Retrieval augmented generation</span>
        <span>Account-scoped knowledge</span>
      </footer>
    </section>
  );
}
