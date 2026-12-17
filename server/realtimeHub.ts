import type { Server as HttpServer } from 'node:http';
import type { Express, Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: unknown): id is string {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

export interface AuthenticatedSupabaseUser {
  id: string;
  email: string;
  fullName: string;
}

export interface SerializedBookingMessage {
  id: string;
  bookingId: string;
  senderId: string;
  senderName: string;
  senderRole: 'owner' | 'renter';
  content: string;
  createdAt: string;
}

interface BookingAccessContext {
  bookingId: string;
  renterId: string;
  ownerId: string | null;
  status: string;
  ownerDecision: string;
  viewerRole: 'owner' | 'renter';
  isOwner: boolean;
  isRenter: boolean;
}

interface ClientSocketMeta {
  ws: WebSocket;
  userId: string | null;
  userToken: string | null;
  userName: string | null;
  joinedBookings: Set<string>;
  isAlive: boolean;
}

function getSupabaseRestConfig(): {
  url: string;
  anonKey: string;
} | null {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/$/, ''), anonKey };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

async function verifySupabaseAccessToken(
  token: string
): Promise<AuthenticatedSupabaseUser | null> {
  const cfg = getSupabaseRestConfig();
  if (!cfg || !token) return null;

  try {
    const res = await fetch(`${cfg.url}/auth/v1/user`, {
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      email?: string;
      user_metadata?: { full_name?: string };
    };
    if (!data?.id) return null;

    const email = data.email || '';
    const fullName =
      data.user_metadata?.full_name?.trim() ||
      (email ? email.split('@')[0] : 'RentWheels User');

    return {
      id: data.id,
      email,
      fullName,
    };
  } catch {
    return null;
  }
}

async function authorizeBookingAccess(
  bookingId: string,
  userId: string,
  token: string
): Promise<BookingAccessContext | null> {
  const cfg = getSupabaseRestConfig();
  if (!cfg || !isValidUuid(bookingId)) return null;

  const queryUrl = `${cfg.url}/rest/v1/bookings?id=eq.${encodeURIComponent(
    bookingId.trim()
  )}&select=id,user_id,status,owner_decision,vehicle:vehicles(owner_id)`;

  const res = await fetch(queryUrl, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{
    id: string;
    user_id: string;
    status: string;
    owner_decision?: string | null;
    vehicle?: { owner_id?: string | null } | null;
  }>;

  const row = rows[0];
  if (!row) return null;

  const ownerId = row.vehicle?.owner_id ?? null;
  const isRenter = row.user_id === userId;
  const isOwner = ownerId === userId;

  if (!isRenter && !isOwner) return null;

  return {
    bookingId: row.id,
    renterId: row.user_id,
    ownerId,
    status: row.status,
    ownerDecision: row.owner_decision ?? 'pending',
    viewerRole: isOwner ? 'owner' : 'renter',
    isOwner,
    isRenter,
  };
}

function mapRawMessage(row: {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_name?: string | null;
  sender_role?: string | null;
  content: string;
  created_at: string;
}): SerializedBookingMessage {
  return {
    id: row.id,
    bookingId: row.booking_id,
    senderId: row.sender_id,
    senderName: row.sender_name || 'User',
    senderRole: row.sender_role === 'owner' ? 'owner' : 'renter',
    content: row.content,
    createdAt: row.created_at,
  };
}

async function fetchBookingMessagesFromDb(
  bookingId: string,
  token: string
): Promise<SerializedBookingMessage[]> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return [];

  const url = `${cfg.url}/rest/v1/booking_messages?booking_id=eq.${encodeURIComponent(
    bookingId
  )}&order=created_at.asc`;
  const res = await fetch(url, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to load booking messages (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{
    id: string;
    booking_id: string;
    sender_id: string;
    sender_name?: string | null;
    sender_role?: string | null;
    content: string;
    created_at: string;
  }>;

  return rows.map(mapRawMessage);
}

async function insertBookingMessageToDb(params: {
  bookingId: string;
  senderId: string;
  senderName: string;
  senderRole: 'owner' | 'renter';
  content: string;
  token: string;
}): Promise<SerializedBookingMessage> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) {
    throw new Error('Supabase configuration missing');
  }

  const res = await fetch(`${cfg.url}/rest/v1/booking_messages`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      booking_id: params.bookingId,
      sender_id: params.senderId,
      sender_name: params.senderName,
      sender_role: params.senderRole,
      content: params.content,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to save message (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{
    id: string;
    booking_id: string;
    sender_id: string;
    sender_name?: string | null;
    sender_role?: string | null;
    content: string;
    created_at: string;
  }>;

  if (!rows[0]) {
    throw new Error('Message was not returned after insert');
  }

  return mapRawMessage(rows[0]);
}

async function updateBookingDecisionInDb(params: {
  bookingId: string;
  action: 'accept' | 'reject';
  token: string;
}): Promise<{ id: string; status: string; ownerDecision: string }> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) {
    throw new Error('Supabase configuration missing');
  }

  const nextStatus = params.action === 'accept' ? 'confirmed' : 'cancelled';
  const nextDecision = params.action === 'accept' ? 'accepted' : 'rejected';

  const res = await fetch(
    `${cfg.url}/rest/v1/bookings?id=eq.${encodeURIComponent(params.bookingId)}`,
    {
      method: 'PATCH',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${params.token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        status: nextStatus,
        owner_decision: nextDecision,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to update booking (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{
    id: string;
    status: string;
    owner_decision?: string | null;
  }>;

  if (!rows[0]) {
    throw new Error('Booking update permission denied or booking not found.');
  }

  return {
    id: rows[0].id,
    status: rows[0].status,
    ownerDecision: rows[0].owner_decision ?? nextDecision,
  };
}

export function attachRealtimeHub(app: Express, httpServer: HttpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/realtime' });
  const clients = new Set<ClientSocketMeta>();

  function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function getOnlineUsersInBooking(bookingId: string): string[] {
    const ids = new Set<string>();
    for (const client of clients) {
      if (client.userId && client.joinedBookings.has(bookingId)) {
        ids.add(client.userId);
      }
    }
    return Array.from(ids);
  }

  function broadcastToBookingRoom(
    bookingId: string,
    payload: Record<string, unknown>,
    excludeWs?: WebSocket
  ) {
    for (const client of clients) {
      if (client.ws === excludeWs) continue;
      if (client.joinedBookings.has(bookingId)) {
        sendJson(client.ws, payload);
      }
    }
  }

  function broadcastToParticipants(
    userIds: Array<string | null | undefined>,
    bookingId: string,
    payload: Record<string, unknown>
  ) {
    const targetUsers = new Set(userIds.filter((id): id is string => Boolean(id)));
    for (const client of clients) {
      if (
        (client.userId && targetUsers.has(client.userId)) ||
        client.joinedBookings.has(bookingId)
      ) {
        sendJson(client.ws, payload);
      }
    }
  }

  const heartbeatInterval = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        clients.delete(client);
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      client.ws.ping();
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    const meta: ClientSocketMeta = {
      ws,
      userId: null,
      userToken: null,
      userName: null,
      joinedBookings: new Set<string>(),
      isAlive: true,
    };
    clients.add(meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('close', () => {
      const leftRooms = Array.from(meta.joinedBookings);
      clients.delete(meta);
      for (const bookingId of leftRooms) {
        broadcastToBookingRoom(bookingId, {
          type: 'presence:update',
          bookingId,
          onlineUserIds: getOnlineUsersInBooking(bookingId),
        });
      }
    });

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      const eventType = typeof msg.type === 'string' ? msg.type : '';

      if (eventType === 'authenticate') {
        const token = typeof msg.token === 'string' ? msg.token.trim() : '';
        const user = await verifySupabaseAccessToken(token);
        if (!user) {
          sendJson(ws, { type: 'auth_error', message: 'Invalid or expired session.' });
          return;
        }
        meta.userId = user.id;
        meta.userToken = token;
        meta.userName = user.fullName;
        sendJson(ws, { type: 'authenticated', userId: user.id });
        return;
      }

      if (!meta.userId || !meta.userToken) {
        sendJson(ws, { type: 'auth_error', message: 'Please authenticate first.' });
        return;
      }

      if (eventType === 'join_booking') {
        const bookingId =
          typeof msg.bookingId === 'string' ? msg.bookingId.trim() : '';
        if (!isValidUuid(bookingId)) {
          sendJson(ws, { type: 'error', bookingId, message: 'Invalid booking ID.' });
          return;
        }

        const access = await authorizeBookingAccess(
          bookingId,
          meta.userId,
          meta.userToken
        );
        if (!access) {
          sendJson(ws, {
            type: 'error',
            bookingId,
            message: 'You do not have access to this booking conversation.',
          });
          return;
        }

        meta.joinedBookings.add(bookingId);
        try {
          const messages = await fetchBookingMessagesFromDb(bookingId, meta.userToken);
          const onlineUserIds = getOnlineUsersInBooking(bookingId);
          sendJson(ws, {
            type: 'room:history',
            bookingId,
            messages,
            onlineUserIds,
          });
          broadcastToBookingRoom(
            bookingId,
            {
              type: 'presence:update',
              bookingId,
              onlineUserIds,
            },
            ws
          );
        } catch (err) {
          sendJson(ws, {
            type: 'error',
            bookingId,
            message: (err as Error).message,
          });
        }
        return;
      }

      if (eventType === 'leave_booking') {
        const bookingId =
          typeof msg.bookingId === 'string' ? msg.bookingId.trim() : '';
        if (meta.joinedBookings.delete(bookingId)) {
          broadcastToBookingRoom(bookingId, {
            type: 'presence:update',
            bookingId,
            onlineUserIds: getOnlineUsersInBooking(bookingId),
          });
        }
        return;
      }

      if (eventType === 'typing') {
        const bookingId =
          typeof msg.bookingId === 'string' ? msg.bookingId.trim() : '';
        if (!meta.joinedBookings.has(bookingId)) return;
        broadcastToBookingRoom(
          bookingId,
          {
            type: 'typing:update',
            bookingId,
            userId: meta.userId,
            isTyping: Boolean(msg.isTyping),
          },
          ws
        );
        return;
      }

      if (eventType === 'send_message') {
        const bookingId =
          typeof msg.bookingId === 'string' ? msg.bookingId.trim() : '';
        const content =
          typeof msg.content === 'string' ? msg.content.trim() : '';
        const clientTempId =
          typeof msg.clientTempId === 'string' ? msg.clientTempId : undefined;

        if (!isValidUuid(bookingId) || !content || content.length > 1000) {
          sendJson(ws, {
            type: 'error',
            bookingId,
            clientTempId,
            message: 'Message must be between 1 and 1000 characters.',
          });
          return;
        }

        const access = await authorizeBookingAccess(
          bookingId,
          meta.userId,
          meta.userToken
        );
        if (!access) {
          sendJson(ws, {
            type: 'error',
            bookingId,
            clientTempId,
            message: 'Unauthorized to message on this booking.',
          });
          return;
        }

        const requestedRole =
          msg.senderRole === 'owner' || msg.senderRole === 'renter'
            ? msg.senderRole
            : null;
        const effectiveRole: 'owner' | 'renter' =
          access.isOwner && access.isRenter && requestedRole
            ? requestedRole
            : access.viewerRole;

        try {
          const saved = await insertBookingMessageToDb({
            bookingId,
            senderId: meta.userId,
            senderName: meta.userName || 'User',
            senderRole: effectiveRole,
            content,
            token: meta.userToken,
          });

          broadcastToParticipants(
            [access.renterId, access.ownerId],
            bookingId,
            {
              type: 'message:created',
              bookingId,
              clientTempId,
              message: saved,
            }
          );
        } catch (err) {
          sendJson(ws, {
            type: 'error',
            bookingId,
            clientTempId,
            message: (err as Error).message,
          });
        }
      }
    });
  });

  // REST: Fetch message history for a booking
  app.get('/api/bookings/:bookingId/messages', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const user = await verifySupabaseAccessToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session.' });
    }

    const { bookingId } = req.params;
    const access = await authorizeBookingAccess(bookingId, user.id, token);
    if (!access) {
      return res.status(403).json({ error: 'Forbidden for this booking.' });
    }

    try {
      const messages = await fetchBookingMessagesFromDb(bookingId, token);
      return res.json({ messages });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // REST: Send a booking message (also broadcasts via WebSocket)
  app.post('/api/bookings/:bookingId/messages', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const user = await verifySupabaseAccessToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session.' });
    }

    const { bookingId } = req.params;
    const access = await authorizeBookingAccess(bookingId, user.id, token);
    if (!access) {
      return res.status(403).json({ error: 'Forbidden for this booking.' });
    }

    const rawContent = typeof req.body?.content === 'string' ? req.body.content : '';
    const trimmed = rawContent.trim();
    if (!trimmed || trimmed.length > 1000) {
      return res
        .status(400)
        .json({ error: 'Message must be between 1 and 1000 characters.' });
    }

    const requestedRole =
      req.body?.senderRole === 'owner' || req.body?.senderRole === 'renter'
        ? req.body.senderRole
        : null;
    const effectiveRole: 'owner' | 'renter' =
      access.isOwner && access.isRenter && requestedRole
        ? requestedRole
        : access.viewerRole;

    try {
      const saved = await insertBookingMessageToDb({
        bookingId,
        senderId: user.id,
        senderName: user.fullName,
        senderRole: effectiveRole,
        content: trimmed,
        token,
      });

      broadcastToParticipants(
        [access.renterId, access.ownerId],
        bookingId,
        {
          type: 'message:created',
          bookingId,
          message: saved,
        }
      );

      return res.status(201).json({ message: saved });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // REST: Vehicle owner accepts or rejects a booking (persists + broadcasts live)
  app.patch('/api/bookings/:bookingId/decision', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const user = await verifySupabaseAccessToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session.' });
    }

    const { bookingId } = req.params;
    const access = await authorizeBookingAccess(bookingId, user.id, token);
    if (!access) {
      return res.status(403).json({ error: 'Forbidden for this booking.' });
    }

    if (access.viewerRole !== 'owner') {
      return res
        .status(403)
        .json({ error: 'Only the vehicle owner can accept or reject this booking.' });
    }

    const action = req.body?.action;
    if (action !== 'accept' && action !== 'reject') {
      return res
        .status(400)
        .json({ error: 'Decision action must be "accept" or "reject".' });
    }

    try {
      const updated = await updateBookingDecisionInDb({
        bookingId,
        action,
        token,
      });

      broadcastToParticipants(
        [access.renterId, access.ownerId],
        bookingId,
        {
          type: 'booking:updated',
          bookingId,
          status: updated.status,
          ownerDecision: updated.ownerDecision,
        }
      );

      return res.json({ booking: updated });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });
}
