
"use client";

import { useState, type FormEvent } from "react";

type AppTarget = "google" | "youtube" | "whatsapp";

const APP_CONFIG: Record<
  AppTarget,
  { title: string; description: string; placeholder: string }
> = {
  google: {
    title: "Google Search",
    description: "Search the web in your browser.",
    placeholder: "Search anything on Google…",
  },
  youtube: {
    title: "YouTube",
    description: "Find videos, music, tutorials and channels.",
    placeholder: "Search YouTube videos or music…",
  },
  whatsapp: {
    title: "WhatsApp",
    description: "Open a chat with an optional prefilled message.",
    placeholder: "Enter an international number, e.g. 919876543210",
  },
};

function buildAppUrl(
  target: AppTarget,
  value: string,
  message: string,
): string | null {
  if (target === "google") {
    return `https://www.google.com/search?q=${encodeURIComponent(value)}`;
  }

  if (target === "youtube") {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(value)}`;
  }

  const phone = value.replace(/[\s()+.-]/g, "");

  if (!/^\d{8,15}$/.test(phone)) {
    return null;
  }

  const query = message.trim()
    ? `?text=${encodeURIComponent(message.trim())}`
    : "";

  return `https://wa.me/${phone}${query}`;
}

export default function ExternalAppLauncher() {
  const [target, setTarget] = useState<AppTarget>("google");
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setConfirmation("");

    const input = value.trim();

    if (!input) {
      setError(
        target === "whatsapp"
          ? "Enter a WhatsApp number with its country code."
          : "Enter something to search for.",
      );
      return;
    }

    if (target === "whatsapp" && !/^[\d\s()+.-]+$/.test(input)) {
      setError("Use a phone number with country code, not a contact name.");
      return;
    }

    const url = buildAppUrl(target, input, message);

    if (!url) {
      setError("Enter a valid international phone number (8–15 digits).");
      return;
    }

    // Open directly from the user's click to avoid popup blockers.
    const opened = window.open(url, "_blank", "noopener,noreferrer");

    if (!opened) {
      setError(
        "The browser blocked the new tab. Allow pop-ups for localhost and try again.",
      );
      return;
    }

    setConfirmation(
      target === "whatsapp"
        ? "WhatsApp chat opened. Review the recipient and message in WhatsApp before sending."
        : `${APP_CONFIG[target].title} opened in a new tab.`,
    );
  }

  const config = APP_CONFIG[target];

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-cyan-900/50 bg-[#061323] p-5 text-slate-100 shadow-[0_0_32px_rgba(0,180,255,0.05)] sm:p-6">
      <div className="mb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
          ORVYN / CONNECTED APPLICATIONS
        </p>
        <h2 className="mt-2 text-xl font-semibold">App Launchpad</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          Launch real browser destinations. WhatsApp messages are never sent
          automatically by ORVYN.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["google", "Google", "G"],
            ["youtube", "YouTube", "▶"],
            ["whatsapp", "WhatsApp", "◉"],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTarget(id);
              setValue("");
              setMessage("");
              setError("");
              setConfirmation("");
            }}
            aria-pressed={target === id}
            className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
              target === id
                ? "border-cyan-400/70 bg-cyan-950/60 text-cyan-100"
                : "border-slate-800 bg-[#07101e] text-slate-400 hover:border-cyan-900"
            }`}
          >
            <span className="mb-1 block text-lg" aria-hidden="true">
              {icon}
            </span>
            {label}
          </button>
        ))}
      </div>

      <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor="orvyn-app-query"
            className="mb-2 block text-sm font-medium text-slate-300"
          >
            {target === "whatsapp"
              ? "Recipient phone number"
              : "What would you like to find?"}
          </label>

          <input
            id="orvyn-app-query"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError("");
              setConfirmation("");
            }}
            maxLength={target === "whatsapp" ? 25 : 500}
            inputMode={target === "whatsapp" ? "tel" : "text"}
            autoComplete="off"
            placeholder={config.placeholder}
            className="min-h-12 w-full rounded-xl border border-slate-800 bg-[#020916] px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-cyan-500"
          />
        </div>

        {target === "whatsapp" && (
          <div>
            <label
              htmlFor="orvyn-whatsapp-message"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Optional message
            </label>

            <textarea
              id="orvyn-whatsapp-message"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setError("");
                setConfirmation("");
              }}
              maxLength={2000}
              rows={3}
              placeholder="Type a message to prefill in WhatsApp…"
              className="w-full resize-y rounded-xl border border-slate-800 bg-[#020916] px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-cyan-500"
            />

            <p className="mt-2 text-xs leading-5 text-slate-500">
              Include your country code without the plus sign, for example
              91 followed by the mobile number. Verify the recipient in
              WhatsApp before sending.
            </p>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-800/60 bg-rose-950/30 p-3 text-sm text-rose-200"
          >
            {error}
          </p>
        )}

        {confirmation && (
          <p
            role="status"
            className="rounded-lg border border-emerald-800/60 bg-emerald-950/30 p-3 text-sm text-emerald-200"
          >
            {confirmation}
          </p>
        )}

        <button
          type="submit"
          className="min-h-12 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-3 text-sm font-bold text-[#03101c] transition hover:brightness-110"
        >
          {target === "whatsapp"
            ? "Open WhatsApp chat ↗"
            : `Search ${config.title} ↗`}
        </button>
      </form>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        This launchpad opens official destinations. It does not bypass
        sign-in, browser restrictions, application permissions, or recipient
        confirmation.
      </p>
    </section>
  );
}
