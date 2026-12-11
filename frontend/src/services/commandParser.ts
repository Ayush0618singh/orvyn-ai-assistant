
import type {
  CommandActionKind,
  ParsedCommand,
} from "@/types/commandAction";

import { validateExternalUrl } from "@/utils/commandSecurity";

const MAX_COMMAND_LENGTH = 1000;
const MAX_WHATSAPP_MESSAGE_LENGTH = 2000;
const DEFAULT_WHATSAPP_PHONE = "916393307771";

function createCommandId(): string {
  try {
    if (
      typeof globalThis.crypto !== "undefined" &&
      typeof globalThis.crypto.randomUUID === "function"
    ) {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    // Use the fallback below.
  }

  return `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeText(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

function makeCommand(
  originalText: string,
  kind: CommandActionKind,
  title: string,
  description: string,
  options: {
    query?: string;
    url?: string;
    requiresConfirmation?: boolean;
  } = {},
): ParsedCommand {
  return {
    id: createCommandId(),
    originalText,
    kind,
    title,
    description,
    query: options.query,
    url: options.url,
    requiresConfirmation: options.requiresConfirmation ?? false,
  };
}

function createUnsupported(
  originalText: string,
  title: string,
  description: string,
): ParsedCommand {
  return makeCommand(originalText, "unsupported", title, description);
}

function extractUrl(text: string): string | undefined {
  const match = text.match(
    /(?:https?:\/\/|www\.)[^\s<>"'`]+/i,
  );

  return match?.[0].replace(/[),.!?;]+$/g, "");
}

function extractQuery(text: string, patterns: RegExp[]): string {
  let query = text;

  for (const pattern of patterns) {
    query = query.replace(pattern, " ");
  }

  return query
    .replace(/[.,!?;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:for|about|of|ke|ka|ki|k|for the)\s+/i, "")
    .trim();
}

const CHAT_PATTERNS = [
  /\bhello\s+orvyn\b/i,
  /\bhi\s+orvyn\b/i,
  /\bintroduce yourself\b/i,
  /\btell me about yourself\b/i,
  /\bwho are you\b/i,
  /\btalk to orvyn\b/i,
  /\bopen chat(?: workspace)?\b/i,
  /\bchat with orvyn\b/i,
  /\bstart a conversation\b/i,
  /\bopen (?:the )?chat\b/i,
  /नमस्ते/i,
  /ओरविन से बात/i,
  /orvyn से बात/i,
  /चैट खोलो/i,
  /बात करो/i,
];

const YOUTUBE_PREFIX = [
  /\byoutube\b/gi,
  /यूट्यूब/gi,
  /\b(?:please|on|par|pe|mein|me|ko|ke liye)\b/gi,
  /\b(?:play|search|find|open|start|listen to|watch|show)\b/gi,
  /\b(?:song|songs|music|video|videos|track|tracks)\b/gi,
  /\b(?:chalao|chala do|bajao|lagao|sunao|suna do|dikhao|dhoondo|dhundo|karo)\b/gi,
  /(?:पर|पे|में|चलाओ|चला दो|बजाओ|लगा दो|सुनाओ|दिखाओ|ढूंढो|खोजो)/g,
];

const IMAGE_PREFIX = [
  /\b(?:google images?|images on google|image search|photos on google|pictures on google)\b/gi,
  /\b(?:show|find|search|give me|display|open|get|dikhao|dhoondo|dhundo)\b/gi,
  /\b(?:please|for me|some|the|of|on|par|pe|mein|me|ko|karo)\b/gi,
  /(?:गूगल|फोटो|फोटोज|तस्वीर|तस्वीरें|चित्र|दिखाओ|खोजो|ढूंढो)/g,
];

const WEB_PREFIX = [
  /\b(?:search the web|web search|search online|look up|google search|search|google|find online|browse for)\b/gi,
  /\b(?:please|for me|on google|in google|on the web|online|par|pe|mein|me|ko|karo|kijiye)\b/gi,
  /(?:गूगल|सर्च करो|सर्च करना|खोजो|ढूंढो|ढूँढो|पता करो)/g,
];

function isChatRequest(text: string): boolean {
  return CHAT_PATTERNS.some((pattern) => pattern.test(text));
}

function isImageRequest(text: string): boolean {
  return (
    /\b(?:google images?|image search|photos on google|pictures on google)\b/i.test(text) ||
    /(?:गूगल.*(?:फोटो|तस्वीर|चित्र)|(?:फोटो|तस्वीर|चित्र).*गूगल)/i.test(text)
  );
}

function isYoutubeRequest(text: string): boolean {
  return /\byoutube\b|यूट्यूब/i.test(text);
}

function isMusicRequest(text: string): boolean {
  return (
    /\b(?:song|songs|music|track|tracks|play|listen|bajao|chalao|sunao)\b/i.test(text) ||
    /(?:गाना|गाने|संगीत|बजाओ|चलाओ|सुनाओ)/i.test(text)
  );
}

function isSearchRequest(text: string): boolean {
  return (
    /\b(?:search|find|look up|google|show|give me|display|browse|dikhao|dhoondo|dhundo)\b/i.test(text) ||
    /(?:खोजो|ढूंढो|दिखाओ|पता करो|निकालो|सर्च)/i.test(text)
  );
}

function isWhatsAppRequest(text: string): boolean {
  return /\bwhats\s*app\b|\bwhatsapp\b|व्हाट्सऐप|व्हाट्सएप/i.test(text);
}

function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");

  // For India, accept a 10-digit mobile number or country-code form.
  const international =
    digits.length === 10
      ? `91${digits}`
      : digits.startsWith("00")
        ? digits.slice(2)
        : digits;

  if (!/^\d{8,15}$/.test(international)) return null;

  return international;
}

function buildWhatsAppUrl(
  phone: string,
  message?: string,
): string | null {
  const normalizedPhone = normalizePhone(phone);

  if (!normalizedPhone) return null;

  const url = new URL(`https://wa.me/${normalizedPhone}`);

  if (message?.trim()) {
    const cleanMessage = message.trim();

    if (cleanMessage.length > MAX_WHATSAPP_MESSAGE_LENGTH) {
      return null;
    }

    url.searchParams.set("text", cleanMessage);
  }

  // Validate the exact destination before returning it.
  const validation = validateExternalUrl(url.toString());

  if (!validation.valid || validation.url.hostname !== "wa.me") {
    return null;
  }

  return validation.normalizedUrl;
}

function parseWhatsAppCommand(originalText: string): ParsedCommand {
  const text = originalText;

  // Look for an explicitly supplied phone number.
  const phoneMatch = text.match(
    /(?:\+?\d[\d\s().-]{7,}\d)/,
  );

  const phone = phoneMatch
    ? normalizePhone(phoneMatch[0])
    : null;

  if (!phone) {
    return createUnsupported(
      originalText,
      "WhatsApp needs a phone number",
      `Include the recipient's number with country code. For your own number, use ${DEFAULT_WHATSAPP_PHONE}.`,
    );
  }

  // Only remove clear command/recipient phrases. Keep the remaining
  // words as the optional prefilled message.
  let message = text
    .replace(phoneMatch?.[0] ?? "", " ")
    .replace(/\b(?:whatsapp|whats\s*app)\b/gi, " ")
    .replace(/व्हाट्सऐप|व्हाट्सएप/g, " ")
    .replace(/\b(?:please|par|pe|ko|ke|to|message|msg|bhejo|bhej do|send|open|khol|kholo|chat)\b/gi, " ")
    .replace(/(?:पर|पे|को|भेजो|भेज दो|खोलो|खोल|मैसेज|संदेश)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Avoid guessing a message from a vague command.
  if (
    /^(?:karo|kar do|bhejna|send it|message kar do|message bhejo)?$/i.test(
      message,
    )
  ) {
    message = "";
  }

  const url = buildWhatsAppUrl(phone, message);

  if (!url) {
    return createUnsupported(
      originalText,
      "Invalid WhatsApp request",
      "Check the phone number and keep any prefilled message within 2000 characters.",
    );
  }

  return makeCommand(
    originalText,
    "whatsapp_chat",
    message ? "Open WhatsApp with a draft message" : "Open WhatsApp chat",
    message
      ? `Open the WhatsApp chat for ${phone} with a prefilled draft. Review the recipient and message before sending.`
      : `Open the WhatsApp chat for ${phone}. No message will be sent automatically.`,
    {
      url,
      requiresConfirmation: true,
    },
  );
}

export function parseCommand(input: string): ParsedCommand {
  const originalText = normalizeText(input);

  if (!originalText) {
    return createUnsupported(
      "",
      "Empty command",
      "Enter or speak a command before continuing.",
    );
  }

  if (originalText.length > MAX_COMMAND_LENGTH) {
    return createUnsupported(
      originalText,
      "Command too long",
      `Commands must be ${MAX_COMMAND_LENGTH} characters or fewer.`,
    );
  }

  const text = originalText.toLowerCase();

  // Handle explicit chat requests before generic search intents.
  if (isChatRequest(originalText)) {
    return makeCommand(
      originalText,
      "chat_request",
      "Open Chat Workspace",
      "Open the ORVYN chat interface to continue the conversation.",
    );
  }

  // Handle WhatsApp before generic URL and search patterns.
  if (isWhatsAppRequest(originalText)) {
    return parseWhatsAppCommand(originalText);
  }

  // External URLs always require confirmation.
  const url = extractUrl(originalText);

  if (url) {
    return makeCommand(
      originalText,
      "open_url",
      "Open external URL",
      "Review the destination carefully. The execution layer must validate the URL and request confirmation before opening it.",
      {
        url: /^www\./i.test(url) ? `https://${url}` : url,
        requiresConfirmation: true,
      },
    );
  }

  if (isImageRequest(text)) {
    const query = extractQuery(originalText, IMAGE_PREFIX);

    if (!query) {
      return createUnsupported(
        originalText,
        "Image search needs a topic",
        "Tell ORVYN which image, photo or subject you want to find.",
      );
    }

    return makeCommand(
      originalText,
      "google_images",
      "Search Google Images",
      "Prepare a Google Images search for the requested subject.",
      { query },
    );
  }

  if (isYoutubeRequest(text)) {
    const query = extractQuery(originalText, YOUTUBE_PREFIX);

    if (!query) {
      return createUnsupported(
        originalText,
        "YouTube search needs a topic",
        "Say which song, artist or video you want to find.",
      );
    }

    return makeCommand(
      originalText,
      "youtube_search",
      isMusicRequest(text) ? "Find music on YouTube" : "Search YouTube",
      isMusicRequest(text)
        ? "Search YouTube for matching music. Playback depends on video availability and browser restrictions."
        : "Search YouTube for the requested topic.",
      { query },
    );
  }

  if (isSearchRequest(text)) {
    const query = extractQuery(originalText, WEB_PREFIX);

    if (!query) {
      return createUnsupported(
        originalText,
        "Search needs a topic",
        "Tell ORVYN what you want to search for on the web.",
      );
    }

    return makeCommand(
      originalText,
      "web_search",
      "Search the web",
      "Prepare a Google web search for the requested topic.",
      { query },
    );
  }

  return createUnsupported(
    originalText,
    "Command not recognised",
    "Try a YouTube search, Google Images search, web search, WhatsApp chat, external URL or Chat Workspace request.",
  );
}
