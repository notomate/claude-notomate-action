import { readFileSync } from "node:fs";

export interface PayloadWorkspace {
  id: string;
  name: string;
}

export interface PayloadSender {
  id: string;
  name: string;
}

export interface NotomateNote {
  workspace_id: string;
  id: string;
  parent_id: string;
  title: string;
  content: string;
  visibility: string;
  pinned: boolean;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface NotomateComment {
  id: string;
  workspace_id: string;
  note_id: string;
  thread_id: string;
  quoted_text: string;
  body: string;
  edited: boolean;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface NotomateChannel {
  id: string;
  workspace_id: string;
  name: string;
  description: string;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface NotomateMessage {
  id: string;
  workspace_id: string;
  channel_id: string;
  body: string;
  edited: boolean;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
}

export interface EventPayload {
  event: string;
  workspace: PayloadWorkspace;
  sender?: PayloadSender;
  note?: NotomateNote;
  comment?: NotomateComment;
  channel?: NotomateChannel;
  message?: NotomateMessage;
}

/**
 * Reads and parses the workflow event payload from $GITHUB_EVENT_PATH.
 * Notomate's runner (via act) writes the full event JSON there, mirroring
 * GitHub Actions' own convention — this is the only source with comment id /
 * thread id, since the NM_* env vars don't carry them.
 */
export function readEventPayload(): EventPayload {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) {
    throw new Error("GITHUB_EVENT_PATH is not set");
  }
  const raw = readFileSync(eventPath, "utf-8");
  return JSON.parse(raw) as EventPayload;
}

// notomate's comment and channel-message composers (both built on the same
// CommentEditor component) store @mentions inline as "@[Display Name](userId)"
// rather than literal text (see
// web/src/components/commentsidebar/commentMarkdown.ts's mentionToken()) --
// picking "@claude" from the mention autocomplete produces this token, not
// the literal string "@claude". Brackets and backslashes in the name are
// backslash-escaped; older comments have balanced [brackets] unescaped.
const MENTION_TOKEN_RE = /@\[((?:\\.|\[[^\[\]\\]*\]|[^\]\\])+)\]\(([\w-]+)\)/g;

const unescapeLabel = (label: string) => label.replace(/\\([\\[\]])/g, "$1");

/** Finds triggerPhrase in body, as a mention token or else as literal text. */
function findTrigger(body: string, triggerPhrase: string): { start: number; end: number } | null {
  const bareTrigger = triggerPhrase.replace(/^@/, "").toLowerCase();
  for (const match of body.matchAll(MENTION_TOKEN_RE)) {
    if (unescapeLabel(match[1]).trim().toLowerCase() === bareTrigger) {
      return { start: match.index, end: match.index + match[0].length };
    }
  }

  // Other members' mention tokens are blanked out, so their names can't match.
  const text = body.replace(MENTION_TOKEN_RE, (token) => " ".repeat(token.length));
  const phrase = triggerPhrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The phrase must stand alone: not part of an email address ("a@claude.com")
  // or a longer name ("@Claudette", "@claude-bot"). Only Latin letters and
  // digits count, because Chinese and Japanese put no space around it.
  const word = "[\\p{Script=Latin}\\p{N}_]";
  const literal = new RegExp(`(?<!${word}|${word}[.+-])${phrase}(?!${word}|[.-]${word})`, "iu").exec(text);
  return literal && { start: literal.index, end: literal.index + literal[0].length };
}

/**
 * Case-insensitively finds triggerPhrase in body -- either as a notomate
 * mention token whose display name matches the trigger phrase, or as
 * literal text -- and returns the trimmed text after it. When no words follow
 * it ("summarize this @claude"), returns the text before it instead. Returns
 * null if the phrase isn't present or is all there is.
 */
export function extractCommand(
  body: string,
  triggerPhrase: string,
): string | null {
  const trigger = findTrigger(body, triggerPhrase);
  if (!trigger) return null;

  const before = body.slice(0, trigger.start).trim();
  const after = body.slice(trigger.end).trim();
  const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);
  return (!hasWords(after) && hasWords(before) ? before : after) || null;
}
