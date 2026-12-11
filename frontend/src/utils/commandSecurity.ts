
export type UrlValidationResult =
  | {
      valid: true;
      url: URL;
      normalizedUrl: string;
    }
  | {
      valid: false;
      reason: string;
    };

export type SearchProvider =
  | "google"
  | "google_images"
  | "youtube";

const MAX_URL_LENGTH = 2048;
const MAX_QUERY_LENGTH = 500;

const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.google",
]);

function invalidUrl(reason: string): UrlValidationResult {
  return { valid: false, reason };
}

function containsControlCharacters(value: string): boolean {
  return /[\u0000-\u001f\u007f-\u009f]/.test(value);
}

function isPrivateIPv4(host: string): boolean {
  const match = host.match(
    /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/,
  );

  if (!match) {
    return false;
  }

  const octets = match.slice(1).map(Number);

  if (octets.some((octet) => octet < 0 || octet > 255)) {
    return true;
  }

  const [a, b] = octets;

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 2) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0) ||
    a >= 224
  );
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");

  if (
    BLOCKED_HOSTS.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".test") ||
    host.endsWith(".invalid") ||
    host.endsWith(".example")
  ) {
    return true;
  }

  if (isPrivateIPv4(host)) {
    return true;
  }

  // This utility intentionally does not allow IP-literal destinations.
  // It avoids accidentally navigating to local IPv6 destinations.
  if (host.startsWith("[") || host.includes(":")) {
    return true;
  }

  // Block common alternative IPv4 representations such as integer,
  // hexadecimal and shortened numeric hostnames.
  if (/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(host)) {
    return true;
  }

  return false;
}

/**
 * Validates an external HTTP(S) URL before browser navigation.
 *
 * This is a client-side safety check, not a replacement for server-side
 * authorization, DNS/IP validation, network egress controls, or an
 * explicit destination allowlist.
 */
export function validateExternalUrl(
  rawUrl: string,
): UrlValidationResult {
  if (typeof rawUrl !== "string") {
    return invalidUrl("The destination URL must be text.");
  }

  const value = rawUrl.trim();

  if (!value) {
    return invalidUrl("A destination URL is required.");
  }

  if (value.length > MAX_URL_LENGTH) {
    return invalidUrl("The URL exceeds the allowed length.");
  }

  if (containsControlCharacters(value)) {
    return invalidUrl("The URL contains invalid control characters.");
  }

  // Do not guess a protocol or silently repair an ambiguous URL.
  if (!/^https?:\/\//i.test(value)) {
    return invalidUrl(
      "The URL must begin with https:// or http://.",
    );
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return invalidUrl("The destination URL is malformed.");
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol.toLowerCase())) {
    return invalidUrl("Only HTTP and HTTPS destinations are allowed.");
  }

  if (!url.hostname) {
    return invalidUrl("The URL must contain a hostname.");
  }

  if (url.username || url.password) {
    return invalidUrl(
      "URLs containing embedded credentials are not allowed.",
    );
  }

  // Reject whitespace and backslashes in the original authority.
  const authorityMatch = value.match(/^https?:\/\/([^/?#]*)/i);
  const authority = authorityMatch?.[1] ?? "";

  if (
    !authority ||
    /[\s\\]/.test(authority) ||
    authority.includes("@")
  ) {
    return invalidUrl(
      "The URL authority contains invalid or ambiguous characters.",
    );
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  if (
    !hostname ||
    hostname.startsWith(".") ||
    hostname.endsWith(".")
  ) {
    return invalidUrl("The hostname is invalid.");
  }

  if (isBlockedHostname(hostname)) {
    return invalidUrl(
      "Local, private, or non-public destinations are not allowed.",
    );
  }

  // A public hostname normally needs a dotted name. IP literals are
  // intentionally rejected by this external navigation utility.
  if (!hostname.includes(".")) {
    return invalidUrl("Use a fully qualified public hostname.");
  }

  url.hostname = hostname;

  return {
    valid: true,
    url,
    normalizedUrl: url.toString(),
  };
}

/**
 * Constructs a URL for a supported search provider.
 */
export function buildSearchUrl(
  provider: SearchProvider,
  query: string,
): string {
  if (typeof query !== "string") {
    throw new Error("The search query must be text.");
  }

  const cleanQuery = query
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanQuery) {
    throw new Error("The search query cannot be empty.");
  }

  if (cleanQuery.length > MAX_QUERY_LENGTH) {
    throw new Error(
      `The search query must be ${MAX_QUERY_LENGTH} characters or fewer.`,
    );
  }

  const encodedQuery = encodeURIComponent(cleanQuery);

  switch (provider) {
    case "google":
      return `https://www.google.com/search?q=${encodedQuery}`;

    case "google_images":
      return `https://www.google.com/search?tbm=isch&q=${encodedQuery}`;

    case "youtube":
      return `https://www.youtube.com/results?search_query=${encodedQuery}`;

    default: {
      const exhaustiveCheck: never = provider;

      throw new Error(
        `Unsupported search provider: ${exhaustiveCheck}`,
      );
    }
  }
}
