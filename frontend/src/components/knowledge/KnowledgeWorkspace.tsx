
"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  deleteDocument,
  getDocument,
  getDocuments,
  indexAttachment,
} from "@/services/documentService";

import type {
  IndexedDocument,
  IndexedDocumentDetail,
} from "@/types/document";

import styles from "./KnowledgeWorkspace.module.css";

type StatusFilter = "all" | "ready" | "processing" | "failed";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function getFileKind(mimeType: string): string {
  if (mimeType.includes("pdf")) return "PDF";
  if (mimeType.startsWith("text/")) return "TEXT";
  if (mimeType.includes("word")) return "DOC";
  return "FILE";
}

function StatusBadge({
  status,
}: {
  status: IndexedDocument["status"];
}) {
  const label = {
    ready: "READY",
    processing: "PROCESSING",
    failed: "FAILED",
  }[status];

  return (
    <span className={`${styles.statusBadge} ${styles[status]}`}>
      <span className={styles.statusDot} />
      {label}
    </span>
  );
}

export default function KnowledgeWorkspace() {
  const [documents, setDocuments] = useState<IndexedDocument[]>([]);
  const [selected, setSelected] = useState<IndexedDocumentDetail | null>(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [attachmentId, setAttachmentId] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDocuments = useCallback(async (quiet = false) => {
    if (quiet) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError(null);

    try {
      const result = await getDocuments();
      setDocuments(result);

      setSelected((current) => {
        if (!current) return null;
        const stillExists = result.some((item) => item.id === current.id);
        return stillExists ? current : null;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your document library.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const counts = useMemo(
    () => ({
      all: documents.length,
      ready: documents.filter((item) => item.status === "ready").length,
      processing: documents.filter((item) => item.status === "processing").length,
      failed: documents.filter((item) => item.status === "failed").length,
    }),
    [documents],
  );

  const filteredDocuments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return documents.filter((item) => {
      const matchesStatus = filter === "all" || item.status === filter;
      const matchesQuery =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.mime_type.toLowerCase().includes(normalizedQuery);

      return matchesStatus && matchesQuery;
    });
  }, [documents, filter, query]);

  const openDocument = useCallback(async (item: IndexedDocument) => {
    setSelected(null);
    setDetailLoading(true);
    setError(null);
    setNotice(null);

    try {
      const detail = await getDocument(item.id);
      setSelected(detail);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load document details.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleIndexAttachment = useCallback(async () => {
    const id = attachmentId.trim();

    if (!id) {
      setError("Enter an existing attachment ID first.");
      return;
    }

    setIndexing(true);
    setError(null);
    setNotice(null);

    try {
      const indexed = await indexAttachment(id);

      setNotice(`Indexing request completed for "${indexed.name}".`);
      setAttachmentId("");

      await loadDocuments(true);

      if (indexed.status === "ready") {
        setSelected(indexed);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to index this attachment.",
      );
    } finally {
      setIndexing(false);
    }
  }, [attachmentId, loadDocuments]);

  const handleDelete = useCallback(
    async (item: IndexedDocumentDetail | IndexedDocument) => {
      const confirmed = window.confirm(
        `Delete "${item.name}" from your indexed document library? This cannot be undone.`,
      );

      if (!confirmed) return;

      setDeletingId(item.id);
      setError(null);
      setNotice(null);

      try {
        await deleteDocument(item.id);

        setDocuments((current) =>
          current.filter((documentItem) => documentItem.id !== item.id),
        );

        setSelected((current) => (current?.id === item.id ? null : current));
        setNotice(`"${item.name}" was removed from the indexed library.`);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to delete this document.",
        );
      } finally {
        setDeletingId(null);
      }
    },
    [],
  );

  return (
    <main className={styles.page}>
      <div className={styles.ambient} aria-hidden="true" />

      <header className={styles.topbar}>
        <Link href="/command-center" className={styles.brand}>
          <span className={styles.brandMark}>◈</span>
          <span>
            <strong>ORVYN</strong>
            <small>PERSONAL AI KNOWLEDGE</small>
          </span>
        </Link>

        <div className={styles.topbarActions}>
          <span className={styles.connection}>
            <span className={styles.statusDot} />
            KNOWLEDGE WORKSPACE
          </span>
          <Link href="/memories" className={styles.backLink}>
            Memory Center ↗
          </Link>
          <Link href="/command-center" className={styles.backLink}>
            ← Command Center
          </Link>
        </div>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>ORVYN · RETRIEVAL INTELLIGENCE</p>
          <h1>
            Knowledge <span>Workspace</span>
          </h1>
          <p className={styles.heroText}>
            Manage indexed documents and inspect the text ORVYN can retrieve
            for grounded answers.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => void loadDocuments(true)}
          disabled={refreshing || loading}
        >
          {refreshing ? "Refreshing…" : "↻ Refresh library"}
        </button>
      </section>

      <section className={styles.metrics} aria-label="Document library summary">
        <article className={styles.metricCard}>
          <span>INDEXED DOCUMENTS</span>
          <strong>{counts.all}</strong>
          <small>Total documents in your library</small>
        </article>

        <article className={styles.metricCard}>
          <span>READY FOR RETRIEVAL</span>
          <strong className={styles.metricReady}>{counts.ready}</strong>
          <small>Documents marked ready by the API</small>
        </article>

        <article className={styles.metricCard}>
          <span>PROCESSING</span>
          <strong className={styles.metricProcessing}>{counts.processing}</strong>
          <small>Documents still being processed</small>
        </article>

        <article className={styles.metricCard}>
          <span>FAILED</span>
          <strong className={styles.metricFailed}>{counts.failed}</strong>
          <small>Documents that need attention</small>
        </article>
      </section>

      {error && (
        <div className={styles.errorBanner} role="alert">
          <strong>Something needs attention</strong>
          <p>{error}</p>
          <button type="button" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className={styles.noticeBanner} role="status">
          <span className={styles.statusDot} />
          {notice}
          <button type="button" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      <section className={styles.indexPanel}>
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>INGESTION CONTROL</p>
            <h2>Index an existing attachment</h2>
            <p>
              Use the ID of an attachment already uploaded through ORVYN.
              This does not upload a new file.
            </p>
          </div>
          <span className={styles.panelCode}>RAG-01</span>
        </div>

        <form
          className={styles.indexForm}
          onSubmit={(event) => {
            event.preventDefault();
            void handleIndexAttachment();
          }}
        >
          <label className={styles.inputLabel} htmlFor="attachment-id">
            Attachment ID
          </label>

          <div className={styles.inputRow}>
            <input
              id="attachment-id"
              value={attachmentId}
              onChange={(event) => setAttachmentId(event.target.value)}
              placeholder="Paste an existing attachment ID"
              autoComplete="off"
              spellCheck={false}
              disabled={indexing}
            />

            <button
              type="submit"
              className={styles.primaryButton}
              disabled={indexing || !attachmentId.trim()}
            >
              {indexing ? "Indexing…" : "Index attachment"}
            </button>
          </div>

          <p className={styles.helperText}>
            Indexing is handled by your authenticated ORVYN backend. Only use
            attachments you own.
          </p>
        </form>
      </section>

      <section className={styles.libraryLayout}>
        <div className={styles.libraryPanel}>
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>YOUR KNOWLEDGE BASE</p>
              <h2>Document library</h2>
            </div>
            <span className={styles.resultCount}>
              {filteredDocuments.length} result
              {filteredDocuments.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className={styles.searchBox}>
            <span aria-hidden="true">⌕</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search documents by name or type…"
              aria-label="Search documents"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")}>
                Clear
              </button>
            )}
          </div>

          <div className={styles.filters} aria-label="Filter documents">
            {(
              [
                ["all", "All", counts.all],
                ["ready", "Ready", counts.ready],
                ["processing", "Processing", counts.processing],
                ["failed", "Failed", counts.failed],
              ] as const
            ).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                className={`${styles.filterButton} ${
                  filter === value ? styles.filterActive : ""
                }`}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
              >
                {label} <span>{count}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className={styles.emptyState}>
              <span className={styles.loader} />
              <strong>Connecting to your library</strong>
              <p>Loading authenticated document records…</p>
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyGlyph}>▤</span>
              <strong>
                {documents.length === 0
                  ? "Your knowledge library is empty"
                  : "No matching documents"}
              </strong>
              <p>
                {documents.length === 0
                  ? "Upload a file through an existing ORVYN attachment workflow, then index its attachment ID above."
                  : "Try another search term or status filter."}
              </p>

              {(query || filter !== "all") && (
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className={styles.documentList}>
              {filteredDocuments.map((item) => (
                <article
                  key={item.id}
                  className={`${styles.documentCard} ${
                    selected?.id === item.id ? styles.documentSelected : ""
                  }`}
                >
                  <button
                    type="button"
                    className={styles.documentMain}
                    onClick={() => void openDocument(item)}
                    aria-label={`Inspect ${item.name}`}
                  >
                    <span className={styles.fileGlyph}>
                      {getFileKind(item.mime_type)}
                    </span>

                    <span className={styles.documentCopy}>
                      <strong title={item.name}>{item.name}</strong>
                      <small>
                        {formatBytes(item.size_bytes)} · {item.mime_type}
                      </small>
                      <small>Updated {formatDate(item.updated_at)}</small>
                      {item.status === "failed" && item.error_message && (
                        <small className={styles.documentError}>
                          {item.error_message}
                        </small>
                      )}
                    </span>
                  </button>

                  <div className={styles.documentActions}>
                    <StatusBadge status={item.status} />
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => void handleDelete(item)}
                      disabled={deletingId === item.id}
                      aria-label={`Delete ${item.name}`}
                      title="Remove indexed document"
                    >
                      {deletingId === item.id ? "…" : "×"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className={styles.detailPanel}>
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>DOCUMENT INSPECTOR</p>
              <h2>Extracted content</h2>
            </div>
            <span className={styles.panelCode}>DATA</span>
          </div>

          {detailLoading ? (
            <div className={styles.emptyState}>
              <span className={styles.loader} />
              <strong>Inspecting document</strong>
              <p>Fetching details from the API…</p>
            </div>
          ) : selected ? (
            <div className={styles.detailContent}>
              <div className={styles.detailTitle}>
                <span className={styles.fileGlyph}>
                  {getFileKind(selected.mime_type)}
                </span>
                <div>
                  <h3>{selected.name}</h3>
                  <StatusBadge status={selected.status} />
                </div>
              </div>

              <dl className={styles.metadata}>
                <div>
                  <dt>File size</dt>
                  <dd>{formatBytes(selected.size_bytes)}</dd>
                </div>
                <div>
                  <dt>MIME type</dt>
                  <dd>{selected.mime_type}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatDate(selected.created_at)}</dd>
                </div>
                <div>
                  <dt>Last updated</dt>
                  <dd>{formatDate(selected.updated_at)}</dd>
                </div>
                <div>
                  <dt>Extracted chunks</dt>
                  <dd>{selected.chunks.length}</dd>
                </div>
              </dl>

              {selected.error_message && (
                <div className={styles.chunkWarning}>
                  <strong>Processing error</strong>
                  <p>{selected.error_message}</p>
                </div>
              )}

              <div className={styles.chunksHeading}>
                <h3>Document chunks</h3>
                <span>{selected.chunks.length}</span>
              </div>

              {selected.chunks.length === 0 ? (
                <div className={styles.chunkEmpty}>
                  No extracted chunks are available for this document yet.
                </div>
              ) : (
                <div className={styles.chunkList}>
                  {selected.chunks.map((chunk) => (
                    <article key={chunk.id} className={styles.chunkCard}>
                      <div className={styles.chunkHeader}>
                        <strong>CHUNK {chunk.chunk_index + 1}</strong>
                        <span>
                          {chunk.character_count.toLocaleString()} characters
                        </span>
                      </div>
                      <p>{chunk.content}</p>
                    </article>
                  ))}
                </div>
              )}

              <button
                type="button"
                className={styles.deleteButton}
                onClick={() => void handleDelete(selected)}
                disabled={deletingId === selected.id}
              >
                {deletingId === selected.id
                  ? "Removing…"
                  : "Remove indexed document"}
              </button>
            </div>
          ) : (
            <div className={styles.emptyState}>
              <span className={styles.emptyGlyph}>⌕</span>
              <strong>Select a document</strong>
              <p>
                Choose a document from your library to inspect its metadata and
                extracted chunks.
              </p>
            </div>
          )}
        </aside>
      </section>

      <footer className={styles.footer}>
        <span>ORVYN · PRIVATE KNOWLEDGE LAYER</span>
        <span>AUTHENTICATED · USER-SCOPED DOCUMENTS</span>
      </footer>
    </main>
  );
}
