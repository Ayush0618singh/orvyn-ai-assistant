
"use client";

import { useCallback } from "react";
import styles from "./SystemStatusPanel.module.css";
import { useSystemStatus } from "@/hooks/useSystemStatus";

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return "Unavailable";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  if (bytes === 0) return "0 B";

  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  return `${(bytes / 1024 ** exponent).toFixed(exponent >= 3 ? 1 : 0)} ${units[exponent]}`;
}

function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "Unavailable";
  }

  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function metricValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  return `${Math.round(value)}%`;
}

function metricWidth(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "0%";
  return `${Math.min(100, Math.max(0, value))}%`;
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "Unavailable";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function SystemStatusPanel() {
  const { data, loading, refreshing, error, refresh } = useSystemStatus();

  const handleRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  const serverOnline = data?.status === "online";
  const databaseOnline = data?.database === "online";

  return (
    <section
      className={styles.panel}
      aria-labelledby="system-status-heading"
    >
      <div className={styles.topAccent} aria-hidden="true" />

      <header className={styles.heading}>
        <div className={styles.headingCopy}>
          <span className={styles.eyebrow}>
            <span className={styles.headingGlyph}>⌁</span>
            LIVE SYSTEM STATUS
          </span>
          <h2 id="system-status-heading">ORVYN Infrastructure</h2>
          <p className={styles.subtitle}>
            Backend health and resource monitoring
          </p>
        </div>

        <button
          type="button"
          className={styles.refresh}
          onClick={handleRefresh}
          disabled={loading || refreshing}
          aria-label="Refresh system status"
        >
          <span
            className={`${styles.refreshIcon} ${
              refreshing ? styles.spinning : ""
            }`}
            aria-hidden="true"
          >
            ↻
          </span>
          <span>{refreshing ? "Checking" : "Refresh"}</span>
        </button>
      </header>

      {loading && !data ? (
        <div className={styles.loadingState} role="status">
          <span className={styles.loader} aria-hidden="true" />
          <div>
            <strong>Connecting to ORVYN</strong>
            <p>Waiting for the backend status response…</p>
          </div>
        </div>
      ) : null}

      {error && !data ? (
        <div className={styles.errorState} role="alert">
          <span className={styles.errorIcon} aria-hidden="true">
            !
          </span>
          <div className={styles.errorContent}>
            <strong>System status unavailable</strong>
            <p>{error}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={handleRefresh}
              disabled={refreshing}
            >
              {refreshing ? "Retrying…" : "Retry connection"}
            </button>
          </div>
        </div>
      ) : null}

      {data ? (
        <>
          <div className={styles.connectionGrid}>
            <div
              className={`${styles.connectionCard} ${
                serverOnline ? styles.connectionOnline : styles.connectionOffline
              }`}
            >
              <span className={styles.connectionIcon} aria-hidden="true">
                ◉
              </span>
              <div className={styles.connectionCopy}>
                <span>API SERVER</span>
                <strong>{String(data.status).toUpperCase()}</strong>
              </div>
              <span
                className={`${styles.statusDot} ${
                  serverOnline ? styles.green : styles.red
                }`}
                aria-hidden="true"
              />
            </div>

            <div
              className={`${styles.connectionCard} ${
                databaseOnline
                  ? styles.connectionOnline
                  : styles.connectionOffline
              }`}
            >
              <span className={styles.connectionIcon} aria-hidden="true">
                ▤
              </span>
              <div className={styles.connectionCopy}>
                <span>DATABASE</span>
                <strong>{String(data.database).toUpperCase()}</strong>
              </div>
              <span
                className={`${styles.statusDot} ${
                  databaseOnline ? styles.green : styles.red
                }`}
                aria-hidden="true"
              />
            </div>
          </div>

          <div className={styles.sectionLabel}>
            <span>RESOURCE MONITOR</span>
            <span className={styles.sectionLine} />
          </div>

          <div className={styles.metrics}>
            <article className={styles.metric}>
              <div className={styles.metricTop}>
                <span className={styles.metricIcon} aria-hidden="true">
                  ◉
                </span>
                <span className={styles.metricLabel}>CPU USAGE</span>
              </div>

              <strong className={styles.metricValue}>
                {metricValue(data.resources.cpu_percent)}
              </strong>

              <div
                className={styles.track}
                role="progressbar"
                aria-label="CPU usage"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  data.resources.cpu_percent === null
                    ? undefined
                    : Math.min(
                        100,
                        Math.max(0, data.resources.cpu_percent),
                      )
                }
                aria-valuetext={metricValue(data.resources.cpu_percent)}
              >
                <span
                  className={styles.cpuFill}
                  style={{ width: metricWidth(data.resources.cpu_percent) }}
                />
              </div>

              <span className={styles.metricFoot}>
                {data.resources.cpu_percent === null
                  ? "Metric unavailable"
                  : "Processor utilization"}
              </span>
            </article>

            <article className={styles.metric}>
              <div className={styles.metricTop}>
                <span className={styles.metricIcon} aria-hidden="true">
                  ▥
                </span>
                <span className={styles.metricLabel}>MEMORY USAGE</span>
              </div>

              <strong className={styles.metricValue}>
                {metricValue(data.resources.memory_percent)}
              </strong>

              <div
                className={styles.track}
                role="progressbar"
                aria-label="Memory usage"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  data.resources.memory_percent === null
                    ? undefined
                    : Math.min(
                        100,
                        Math.max(0, data.resources.memory_percent),
                      )
                }
                aria-valuetext={metricValue(data.resources.memory_percent)}
              >
                <span
                  className={styles.memoryFill}
                  style={{ width: metricWidth(data.resources.memory_percent) }}
                />
              </div>

              <span className={styles.metricFoot}>
                {data.resources.memory_percent === null
                  ? "Metric unavailable"
                  : "System memory utilization"}
              </span>
            </article>
          </div>

          <div className={styles.sectionLabel}>
            <span>HOST INFORMATION</span>
            <span className={styles.sectionLine} />
          </div>

          <div className={styles.details}>
            <div className={styles.detailItem}>
              <span className={styles.detailIcon} aria-hidden="true">
                ◷
              </span>
              <div>
                <span>Backend uptime</span>
                <strong>{formatUptime(data.uptime_seconds)}</strong>
              </div>
            </div>

            <div className={styles.detailItem}>
              <span className={styles.detailIcon} aria-hidden="true">
                Py
              </span>
              <div>
                <span>Python runtime</span>
                <strong>{data.python_version || "Unavailable"}</strong>
              </div>
            </div>

            <div className={styles.detailItem}>
              <span className={styles.detailIcon} aria-hidden="true">
                ▣
              </span>
              <div>
                <span>Host platform</span>
                <strong>{data.platform || "Unavailable"}</strong>
              </div>
            </div>

            <div className={styles.detailItem}>
              <span className={styles.detailIcon} aria-hidden="true">
                ▤
              </span>
              <div>
                <span>Physical memory</span>
                <strong className={styles.memoryDetail}>
                  {formatBytes(data.resources.memory_used_bytes)}
                  <span className={styles.memoryDivider}> / </span>
                  {formatBytes(data.resources.memory_total_bytes)}
                </strong>
              </div>
            </div>
          </div>

          {!data.resources.available ? (
            <p className={styles.note}>
              CPU and memory metrics require the optional backend psutil
              package. Unavailable values are not estimated.
            </p>
          ) : null}

          {error ? (
            <p className={styles.warningNote} role="status">
              Latest refresh failed. Showing the last successful response.
            </p>
          ) : null}

          <footer className={styles.footer}>
            <span>
              <span className={styles.footerDot} />
              {serverOnline && databaseOnline
                ? "SERVER AND DATABASE ONLINE"
                : "CHECK SYSTEM CONNECTION"}
            </span>
            <span>UPDATED {formatTimestamp(data.timestamp)}</span>
          </footer>
        </>
      ) : null}
    </section>
  );
}
