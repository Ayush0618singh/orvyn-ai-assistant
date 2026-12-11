
import type {
  CommandActionResult,
  ParsedCommand,
} from "@/types/commandAction";

import {
  buildSearchUrl,
  validateExternalUrl,
} from "@/utils/commandSecurity";

const MAX_QUERY_LENGTH = 500;
const MAX_URL_LENGTH = 2048;

const WHATSAPP_HOSTS = new Set([
  "wa.me",
  "api.whatsapp.com",
]);

function createResult(
  command: ParsedCommand,
  status: CommandActionResult["status"],
  message: string,
): CommandActionResult {
  return {
    commandId: command.id,
    status,
    message,
    completedAt: new Date().toISOString(),
  };
}

function isValidQuery(
  query: string | undefined,
): query is string {
  return (
    typeof query === "string" &&
    query.trim().length > 0 &&
    query.trim().length <= MAX_QUERY_LENGTH
  );
}

/**
 * Do not depend on window.open() returning a Window:
 * with noopener, browsers can return null even when a tab opens.
 * A successful call means the navigation was requested, not verified.
 */
function requestExternalNavigation(url: string): boolean {
  if (typeof window === "undefined") return false;

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.referrerPolicy = "no-referrer";
    anchor.style.display = "none";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    return true;
  } catch {
    return false;
  }
}

function executeSearch(
  command: ParsedCommand,
  provider: "youtube" | "google" | "google_images",
): CommandActionResult {
  const query = command.query?.trim();

  if (!isValidQuery(query)) {
    return createResult(
      command,
      "failed",
      "Enter a valid search query of up to 500 characters.",
    );
  }

  let targetUrl: string;

  try {
    targetUrl = buildSearchUrl(provider, query);
  } catch {
    return createResult(
      command,
      "failed",
      "Could not construct a valid search URL.",
    );
  }

  const validation = validateExternalUrl(targetUrl);

  if (!validation.valid) {
    return createResult(
      command,
      "blocked",
      validation.reason || "The search destination was blocked.",
    );
  }

  if (!requestExternalNavigation(validation.normalizedUrl)) {
    return createResult(
      command,
      "failed",
      "The browser could not request a new tab. Check browser pop-up settings.",
    );
  }

  const providerName =
    provider === "youtube"
      ? "YouTube"
      : provider === "google_images"
        ? "Google Images"
        : "Google";

  return createResult(
    command,
    "success",
    `${providerName} search requested for "${query}". The browser may still block the new tab.`,
  );
}

function validateWhatsAppDestination(
  rawUrl: string,
): string | null {
  if (!rawUrl || rawUrl.length > MAX_URL_LENGTH) {
    return null;
  }

  const validation = validateExternalUrl(rawUrl);

  if (!validation.valid) return null;

  const url = validation.url;
  const hostname = url.hostname.toLowerCase();

  if (!WHATSAPP_HOSTS.has(hostname)) return null;

  if (hostname === "wa.me") {
    if (!/^\/\d{8,15}\/?$/.test(url.pathname)) return null;

    // Keep only a prefilled text message, if present.
    for (const key of url.searchParams.keys()) {
      if (key !== "text") return null;
    }

    const text = url.searchParams.get("text");
    if (text && text.length > 2000) return null;

    return url.toString();
  }

  if (hostname === "api.whatsapp.com") {
    if (url.pathname !== "/send") return null;

    const phone = url.searchParams.get("phone") ?? "";
    if (!/^\d{8,15}$/.test(phone)) return null;

    for (const key of url.searchParams.keys()) {
      if (key !== "phone" && key !== "text") return null;
    }

    const text = url.searchParams.get("text");
    if (text && text.length > 2000) return null;

    return url.toString();
  }

  return null;
}

export async function executeBrowserAction(
  command: ParsedCommand,
): Promise<CommandActionResult> {
  if (typeof window === "undefined") {
    return createResult(
      command,
      "failed",
      "Browser actions are only available in the browser.",
    );
  }

  if (!command || typeof command !== "object") {
    return {
      commandId: "unknown",
      status: "blocked",
      message: "Invalid command.",
      completedAt: new Date().toISOString(),
    };
  }

  try {
    switch (command.kind) {
      case "youtube_search":
        return executeSearch(command, "youtube");

      case "web_search":
        return executeSearch(command, "google");

      case "google_images":
        return executeSearch(command, "google_images");

      case "open_url": {
        const rawUrl = command.url?.trim();

        if (!rawUrl) {
          return createResult(
            command,
            "failed",
            "No destination URL was provided.",
          );
        }

        if (rawUrl.length > MAX_URL_LENGTH) {
          return createResult(
            command,
            "blocked",
            "The destination URL is too long.",
          );
        }

        const validation = validateExternalUrl(rawUrl);

        if (!validation.valid) {
          return createResult(
            command,
            "blocked",
            validation.reason || "The destination URL is not permitted.",
          );
        }

        if (!command.requiresConfirmation) {
          return createResult(
            command,
            "blocked",
            "External navigation requires explicit user confirmation.",
          );
        }

        if (!requestExternalNavigation(validation.normalizedUrl)) {
          return createResult(
            command,
            "failed",
            "The browser could not request a new tab. Check pop-up settings.",
          );
        }

        return createResult(
          command,
          "success",
          `Navigation requested for ${validation.url.hostname}. The browser may still block the new tab.`,
        );
      }

      case "whatsapp_chat": {
        const rawUrl = command.url?.trim();

        if (!rawUrl) {
          return createResult(
            command,
            "failed",
            "A WhatsApp chat destination is required.",
          );
        }

        if (!command.requiresConfirmation) {
          return createResult(
            command,
            "blocked",
            "Opening a WhatsApp chat requires explicit confirmation.",
          );
        }

        const destination = validateWhatsAppDestination(rawUrl);

        if (!destination) {
          return createResult(
            command,
            "blocked",
            "This WhatsApp destination is invalid or not allowed. Use a valid wa.me phone-number link.",
          );
        }

        if (!requestExternalNavigation(destination)) {
          return createResult(
            command,
            "failed",
            "The browser could not request WhatsApp to open. Check pop-up settings.",
          );
        }

        return createResult(
          command,
          "success",
          "WhatsApp chat navigation requested. Verify the recipient and review the message in WhatsApp before sending.",
        );
      }

      case "chat_request":
        return createResult(
          command,
          "blocked",
          "Chat requests must be handled by the connected Chat Workspace.",
        );

      case "unsupported":
        return createResult(
          command,
          "blocked",
          "This command does not have a supported browser action.",
        );

      default: {
        const exhaustiveCheck: never = command.kind;

        return createResult(
          command,
          "blocked",
          `Unsupported command type: ${exhaustiveCheck}`,
        );
      }
    }
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unknown browser action error.";

    console.error("[ORVYN Browser Action]", message);

    return createResult(
      command,
      "failed",
      "The browser action failed. Check the destination and try again.",
    );
  }
}

export function validateHttpUrl(rawUrl: string): boolean {
  try {
    return validateExternalUrl(rawUrl).valid;
  } catch {
    return false;
  }
}
