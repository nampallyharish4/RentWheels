import { supabase } from './supabase';
import type { Booking, BookingMessage } from '../types/index';

export type RealtimeServerEvent =
  | { type: 'authenticated'; userId: string }
  | { type: 'auth_error'; message: string }
  | {
      type: 'room:history';
      bookingId: string;
      messages: BookingMessage[];
      onlineUserIds: string[];
    }
  | {
      type: 'message:created';
      bookingId: string;
      message: BookingMessage;
      clientTempId?: string;
    }
  | {
      type: 'presence:update';
      bookingId: string;
      onlineUserIds: string[];
    }
  | {
      type: 'typing:update';
      bookingId: string;
      userId: string;
      isTyping: boolean;
    }
  | {
      type: 'booking:updated';
      bookingId: string;
      status: Booking['status'];
      ownerDecision: 'pending' | 'accepted' | 'rejected';
    }
  | {
      type: 'error';
      bookingId?: string;
      clientTempId?: string;
      message: string;
    };

export async function getSessionUserAndToken(): Promise<{
  userId: string | null;
  token: string | null;
}> {
  try {
    const authApi = supabase.auth as unknown as {
      getSession?: () => Promise<{
        data?: {
          session?: { access_token?: string; user?: { id?: string } } | null;
        };
      }>;
    };
    if (typeof authApi.getSession !== 'function') {
      return { userId: null, token: null };
    }
    const { data } = await authApi.getSession();
    const token = data?.session?.access_token;
    const userId = data?.session?.user?.id ?? null;
    return {
      userId,
      token: token && token.trim().length > 0 ? token : null,
    };
  } catch {
    return { userId: null, token: null };
  }
}

export async function getAccessToken(): Promise<string | null> {
  const { token } = await getSessionUserAndToken();
  return token;
}

export async function fetchBookingMessages(
  bookingId: string
): Promise<BookingMessage[]> {
  const token = await getAccessToken();
  if (token) {
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(bookingId)}/messages`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (res.ok) {
      const json = (await res.json()) as { messages?: BookingMessage[] };
      return json.messages ?? [];
    }
  }

  // Fallback for local offline mode when Supabase JWT session is absent
  const { data, error } = await supabase
    .from('booking_messages')
    .select('*')
    .eq('booking_id', bookingId)
    .order('created_at', { ascending: true });

  if (error) {
    throw error;
  }

  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    bookingId: String(row.booking_id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name || 'User'),
    senderRole: row.sender_role === 'owner' ? 'owner' : 'renter',
    content: String(row.content || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
  }));
}

export async function sendBookingMessageRest(params: {
  bookingId: string;
  content: string;
  senderId: string;
  senderName: string;
  senderRole: 'owner' | 'renter';
}): Promise<BookingMessage> {
  const token = await getAccessToken();
  if (token) {
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(params.bookingId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: params.content,
          senderRole: params.senderRole,
        }),
      }
    );
    const json = (await res.json()) as {
      message?: BookingMessage;
      error?: string;
    };
    if (!res.ok || !json.message) {
      throw new Error(json.error || 'Failed to send message.');
    }
    return json.message;
  }

  const { data, error } = await supabase
    .from('booking_messages')
    .insert([
      {
        booking_id: params.bookingId,
        sender_id: params.senderId,
        sender_name: params.senderName,
        sender_role: params.senderRole,
        content: params.content,
      },
    ])
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to save message.');
  }

  const row = data as unknown as Record<string, unknown>;
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name || params.senderName),
    senderRole: row.sender_role === 'owner' ? 'owner' : 'renter',
    content: String(row.content),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function submitOwnerBookingDecision(
  bookingId: string,
  action: 'accept' | 'reject'
): Promise<{ status: Booking['status']; ownerDecision: 'accepted' | 'rejected' }> {
  const token = await getAccessToken();
  const nextStatus: Booking['status'] =
    action === 'accept' ? 'confirmed' : 'cancelled';
  const nextDecision: 'accepted' | 'rejected' =
    action === 'accept' ? 'accepted' : 'rejected';

  if (token) {
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(bookingId)}/decision`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      }
    );
    const json = (await res.json()) as {
      booking?: { status: Booking['status']; ownerDecision: 'accepted' | 'rejected' };
      error?: string;
    };
    if (!res.ok || !json.booking) {
      throw new Error(json.error || `Failed to ${action} booking.`);
    }
    return json.booking;
  }

  const { error } = await supabase
    .from('bookings')
    .update({
      status: nextStatus,
      owner_decision: nextDecision,
    })
    .eq('id', bookingId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message || `Failed to ${action} booking.`);
  }

  return { status: nextStatus, ownerDecision: nextDecision };
}

type EventListener = (event: RealtimeServerEvent) => void;
type StatusListener = (status: 'connecting' | 'connected' | 'disconnected') => void;

class RealtimeHubClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<EventListener>();
  private statusListeners = new Set<StatusListener>();
  private activeBookings = new Set<string>();
  private status: 'connecting' | 'connected' | 'disconnected' = 'disconnected';
  private isAuthenticated = false;
  private authenticatedUserId: string | null = null;
  private connectingUserId: string | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;

  private setStatus(next: 'connecting' | 'connected' | 'disconnected') {
    this.status = next;
    for (const cb of this.statusListeners) {
      cb(next);
    }
  }

  getStatus() {
    return this.status;
  }

  getAuthenticatedUserId() {
    return this.authenticatedUserId;
  }

  disconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const existing = this.ws;
    this.ws = null;
    this.isAuthenticated = false;
    this.authenticatedUserId = null;
    this.connectingUserId = null;
    this.reconnectAttempt = 0;
    if (existing) {
      try {
        existing.onclose = null;
        existing.close();
      } catch {
        // Ignore close errors
      }
    }
    this.setStatus('disconnected');
  }

  async refreshAuth() {
    this.disconnect();
    if (this.listeners.size > 0 || this.activeBookings.size > 0) {
      await this.ensureConnected();
    }
  }

  subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    void this.ensureConnected();
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  async ensureConnected() {
    if (typeof window === 'undefined') return;
    const { userId, token } = await getSessionUserAndToken();

    if (!token) {
      this.disconnect();
      return;
    }

    const activeSocketUserId = this.authenticatedUserId || this.connectingUserId;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      // Never reuse a WebSocket bound to a different user session
      if (userId && activeSocketUserId && userId !== activeSocketUserId) {
        this.disconnect();
      } else {
        return;
      }
    }

    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.setStatus('connecting');
    this.connectingUserId = userId;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/realtime`);
    this.ws = ws;
    this.isAuthenticated = false;
    this.authenticatedUserId = null;

    ws.onopen = async () => {
      const fresh = await getSessionUserAndToken();
      const activeToken = fresh.token || token;
      this.connectingUserId = fresh.userId || userId;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'authenticate', token: activeToken }));
      }
    };

    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.data)) as RealtimeServerEvent;
        if (parsed.type === 'authenticated') {
          this.isAuthenticated = true;
          this.authenticatedUserId = parsed.userId;
          this.connectingUserId = parsed.userId;
          this.reconnectAttempt = 0;
          this.setStatus('connected');
          for (const bookingId of this.activeBookings) {
            ws.send(JSON.stringify({ type: 'join_booking', bookingId }));
          }
        }
        for (const cb of this.listeners) {
          cb(parsed);
        }
      } catch {
        // Ignore malformed frames
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        this.isAuthenticated = false;
        this.authenticatedUserId = null;
        this.connectingUserId = null;
        this.setStatus('disconnected');
        if (this.listeners.size > 0 || this.activeBookings.size > 0) {
          const delay = Math.min(8000, 800 * Math.pow(1.6, this.reconnectAttempt));
          this.reconnectAttempt += 1;
          this.reconnectTimer = window.setTimeout(() => {
            void this.ensureConnected();
          }, delay);
        }
      }
    };

    ws.onerror = () => {
      // onclose handles backoff reconnection cleanly
    };
  }

  joinBooking(bookingId: string) {
    this.activeBookings.add(bookingId);
    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(JSON.stringify({ type: 'join_booking', bookingId }));
    } else {
      void this.ensureConnected();
    }
  }

  leaveBooking(bookingId: string) {
    this.activeBookings.delete(bookingId);
    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(JSON.stringify({ type: 'leave_booking', bookingId }));
    }
  }

  sendMessage(
    bookingId: string,
    content: string,
    clientTempId?: string,
    senderRole?: 'owner' | 'renter',
    expectedUserId?: string
  ): boolean {
    if (
      expectedUserId &&
      this.authenticatedUserId &&
      this.authenticatedUserId !== expectedUserId
    ) {
      void this.refreshAuth();
      return false;
    }

    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(
        JSON.stringify({
          type: 'send_message',
          bookingId,
          content,
          clientTempId,
          senderRole,
        })
      );
      return true;
    }
    return false;
  }

  sendTyping(bookingId: string, isTyping: boolean) {
    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(JSON.stringify({ type: 'typing', bookingId, isTyping }));
    }
  }
}

export const realtimeClient = new RealtimeHubClient();
