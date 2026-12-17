import type { BookingMessage } from '../types/index';

export const MAX_BOOKING_MESSAGE_LENGTH = 1000;

export function validateMessageContent(raw: string): {
  valid: boolean;
  trimmed: string;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      trimmed: '',
      error: 'Please enter a message before sending.',
    };
  }
  if (trimmed.length > MAX_BOOKING_MESSAGE_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: `Message cannot exceed ${MAX_BOOKING_MESSAGE_LENGTH} characters.`,
    };
  }
  return {
    valid: true,
    trimmed,
    error: null,
  };
}

export function mergeMessagesIdempotently(
  existing: BookingMessage[],
  incoming: BookingMessage[]
): BookingMessage[] {
  if (incoming.length === 0) return existing;

  const byId = new Map<string, BookingMessage>();
  for (const msg of existing) {
    byId.set(msg.id, msg);
  }
  for (const msg of incoming) {
    if (!byId.has(msg.id)) {
      byId.set(msg.id, msg);
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const timeDiff =
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (timeDiff !== 0 && !Number.isNaN(timeDiff)) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

export function replaceOptimisticMessage(
  existing: BookingMessage[],
  tempId: string,
  confirmed: BookingMessage
): BookingMessage[] {
  const withoutTemp = existing.filter((m) => m.id !== tempId);
  return mergeMessagesIdempotently(withoutTemp, [confirmed]);
}

export function canOwnerDecideBooking(params: {
  isOwnerView?: boolean;
  status?: string | null;
  ownerDecision?: string | null;
}): boolean {
  if (!params.isOwnerView) return false;
  const status = (params.status || '').toLowerCase();
  if (status === 'cancelled' || status === 'completed') {
    return false;
  }
  const decision = (params.ownerDecision || 'pending').toLowerCase();
  return decision === 'pending';
}

export function isOwnerConfirmedBooking(params: {
  status?: string | null;
  ownerDecision?: string | null;
}): boolean {
  const status = (params.status || '').toLowerCase();
  const decision = (params.ownerDecision || '').toLowerCase();
  if (decision === 'accepted' || status === 'completed') {
    return true;
  }
  if (decision === 'rejected' || decision === 'pending') {
    return false;
  }
  return status === 'confirmed';
}

export function getInitials(name: string | null | undefined, fallback = 'U'): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getDayKey(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatChatDateDivider(
  isoString: string,
  now: Date = new Date()
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Today';

  const dateKey = getDayKey(isoString);
  const todayKey = getDayKey(now.toISOString());
  if (dateKey === todayKey) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dateKey === getDayKey(yesterday.toISOString())) return 'Yesterday';

  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function formatChatMessageTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export type ChatThreadItem =
  | { kind: 'divider'; id: string; label: string }
  | {
      kind: 'message';
      message: BookingMessage;
      isOwnMessage: boolean;
      isFirstInGroup: boolean;
      isLastInGroup: boolean;
    };

export interface ChatThreadViewerOptions {
  currentUserId: string;
  isOwnerView?: boolean;
  isSelfBooking?: boolean;
}

export function isOwnChatMessage(
  msg: Pick<BookingMessage, 'senderId' | 'senderRole'>,
  options: ChatThreadViewerOptions
): boolean {
  if (options.isSelfBooking) {
    const activeRole: 'owner' | 'renter' = options.isOwnerView
      ? 'owner'
      : 'renter';
    return msg.senderRole === activeRole;
  }
  return msg.senderId === options.currentUserId;
}

function isSameChatSide(
  a: Pick<BookingMessage, 'senderId' | 'senderRole'>,
  b: Pick<BookingMessage, 'senderId' | 'senderRole'>,
  isSelfBooking?: boolean
): boolean {
  if (isSelfBooking) {
    return a.senderRole === b.senderRole;
  }
  return a.senderId === b.senderId;
}

export function buildChatThreadItems(
  messages: BookingMessage[],
  viewer: string | ChatThreadViewerOptions,
  now: Date = new Date()
): ChatThreadItem[] {
  const options: ChatThreadViewerOptions =
    typeof viewer === 'string' ? { currentUserId: viewer } : viewer;
  const items: ChatThreadItem[] = [];
  let lastDayKey = '';

  for (let i = 0; i < messages.length; i += 1) {
    const msg = messages[i];
    const dayKey = getDayKey(msg.createdAt);

    if (dayKey !== lastDayKey) {
      items.push({
        kind: 'divider',
        id: `divider-${dayKey}-${i}`,
        label: formatChatDateDivider(msg.createdAt, now),
      });
      lastDayKey = dayKey;
    }

    const prev = i > 0 ? messages[i - 1] : null;
    const next = i < messages.length - 1 ? messages[i + 1] : null;

    const sameSenderAsPrev =
      prev !== null &&
      isSameChatSide(prev, msg, options.isSelfBooking) &&
      getDayKey(prev.createdAt) === dayKey;
    const sameSenderAsNext =
      next !== null &&
      isSameChatSide(next, msg, options.isSelfBooking) &&
      getDayKey(next.createdAt) === dayKey;

    items.push({
      kind: 'message',
      message: msg,
      isOwnMessage: isOwnChatMessage(msg, options),
      isFirstInGroup: !sameSenderAsPrev,
      isLastInGroup: !sameSenderAsNext,
    });
  }

  return items;
}

