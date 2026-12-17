import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';
import {
  DEFAULT_CATALOG_VEHICLES,
  DEMO_OWNER_IDS,
} from '../data/defaultVehicles';
import { normalizeCatalogVehicleId } from '../utils/vehicleDisplay';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const STORAGE_KEY_PREFIX = 'rentwheels_mock_';

interface MockVehicle {
  id: string;
  created_at: string;
  updated_at: string;
  make: string;
  model: string;
  year: number;
  daily_rate: number;
  category: string;
  description: string;
  image_url: string;
  available: boolean;
  owner_id: string;
  location: string;
  type: 'car' | 'bike';
}

interface MockProfile {
  id: string;
  created_at: string;
  updated_at: string;
  first_name: string | null;
  last_name: string | null;
  full_name?: string | null;
  phone: string | null;
  phone_number?: string | null;
  avatar_url: string | null;
  email: string;
}

interface MockBooking {
  id: string;
  created_at: string;
  updated_at: string;
  vehicle_id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: string;
  owner_decision?: string;
  pickup_address: string;
  dropoff_address: string;
  payment_id: string | null;
}

interface MockBookingMessage {
  id: string;
  created_at: string;
  booking_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  content: string;
}

interface MockPayment {
  id: string;
  created_at: string;
  updated_at: string;
  booking_id: string;
  amount: number;
  status: string;
  payment_method: string;
  transaction_id: string | null;
}

interface MockUserRecord {
  id: string;
  email: string;
  password?: string;
  user_metadata: {
    full_name?: string;
    email?: string;
  };
  created_at: string;
}

interface MockDbState {
  vehicles: MockVehicle[];
  profiles: MockProfile[];
  bookings: MockBooking[];
  booking_messages: MockBookingMessage[];
  payments: MockPayment[];
  users: MockUserRecord[];
  currentUserId: string | null;
}

const DEFAULT_VEHICLES: MockVehicle[] = DEFAULT_CATALOG_VEHICLES.map((v) => ({
  id: v.id,
  make: v.make,
  model: v.model,
  year: v.year,
  daily_rate: v.dailyRate,
  category: v.category,
  type: v.type,
  description: v.description,
  image_url: v.imageUrl,
  available: v.available,
  owner_id: v.ownerId,
  location: v.location,
  created_at: v.createdAt,
  updated_at: v.updatedAt,
}));

const DEFAULT_IMAGE_BY_ID = new Map(
  DEFAULT_VEHICLES.map((vehicle) => [vehicle.id, vehicle.image_url])
);

const memoryFallback: { state: MockDbState | null } = { state: null };

function upgradeSeededImages(state: MockDbState): MockDbState {
  if (!Array.isArray(state.vehicles)) return state;
  let changed = false;
  const upgradedVehicles = state.vehicles.map((vehicle) => {
    const normalizedId = normalizeCatalogVehicleId(vehicle.id);
    const normalizedOwnerId =
      vehicle.owner_id === 'demo-owner-1'
        ? DEMO_OWNER_IDS.primary
        : vehicle.owner_id === 'demo-owner-2'
          ? DEMO_OWNER_IDS.partner
          : vehicle.owner_id;
    const studioImage = DEFAULT_IMAGE_BY_ID.get(normalizedId);
    const shouldUpgradeUrl =
      Boolean(studioImage) &&
      (!vehicle.image_url ||
        vehicle.image_url.includes('images.unsplash.com') ||
        vehicle.image_url.includes('images.pexels.com') ||
        vehicle.image_url.startsWith('/src/assets/'));

    if (
      normalizedId !== vehicle.id ||
      normalizedOwnerId !== vehicle.owner_id ||
      shouldUpgradeUrl
    ) {
      changed = true;
      return {
        ...vehicle,
        id: normalizedId,
        owner_id: normalizedOwnerId,
        image_url: shouldUpgradeUrl && studioImage ? studioImage : vehicle.image_url,
      };
    }
    return vehicle;
  });

  const upgradedBookings = Array.isArray(state.bookings)
    ? state.bookings.map((booking) => {
        const normalizedVehicleId = normalizeCatalogVehicleId(booking.vehicle_id);
        if (normalizedVehicleId !== booking.vehicle_id) {
          changed = true;
          return { ...booking, vehicle_id: normalizedVehicleId };
        }
        return booking;
      })
    : state.bookings;

  if (!changed) return state;
  const nextState = {
    ...state,
    vehicles: upgradedVehicles,
    bookings: upgradedBookings,
  };
  saveState(nextState);
  return nextState;
}

function loadState(): MockDbState {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}db`);
      if (raw) {
        return upgradeSeededImages(JSON.parse(raw) as MockDbState);
      }
    } catch {
      // Ignore storage errors
    }
  }
  if (memoryFallback.state) {
    return memoryFallback.state;
  }
  const initial: MockDbState = {
    vehicles: DEFAULT_VEHICLES,
    profiles: [
      {
        id: DEMO_OWNER_IDS.primary,
        email: 'owner@rentwheels.example',
        first_name: 'Demo',
        last_name: 'Owner',
        full_name: 'Demo Owner',
        phone: null,
        avatar_url: null,
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
      },
      {
        id: DEMO_OWNER_IDS.partner,
        email: 'fleet@rentwheels.example',
        first_name: 'Fleet',
        last_name: 'Partner',
        full_name: 'Fleet Partner',
        phone: null,
        avatar_url: null,
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
      },
    ],
    bookings: [],
    booking_messages: [],
    payments: [],
    users: [],
    currentUserId: null,
  };
  saveState(initial);
  return initial;
}

function saveState(state: MockDbState) {
  memoryFallback.state = state;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        `${STORAGE_KEY_PREFIX}db`,
        JSON.stringify(state)
      );
    } catch {
      // Ignore storage errors
    }
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = Math.floor(Math.random() * 1e12)
    .toString(16)
    .padStart(12, '0');
  return `00000000-0000-4000-8000-${rand}`;
}

type TableName =
  | 'vehicles'
  | 'profiles'
  | 'bookings'
  | 'booking_messages'
  | 'payments';
type RowRecord = Record<string, unknown>;

function createMockQueryBuilder(table: TableName) {
  let operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
  let selectClause = '*';
  let insertPayload: RowRecord[] = [];
  let updatePayload: RowRecord = {};
  const filters: Array<(row: RowRecord) => boolean> = [];
  let orderSpec: { column: string; ascending: boolean } | null = null;
  let limitCount: number | null = null;
  let singleMode = false;

  const hydrateRow = (row: RowRecord, state: MockDbState): RowRecord => {
    if (table !== 'bookings') return { ...row };
    const result: RowRecord = { ...row };
    if (selectClause.includes('vehicle:vehicles')) {
      result.vehicle =
        state.vehicles.find((v) => v.id === row.vehicle_id) ?? null;
    }
    if (selectClause.includes('user:profiles')) {
      result.user = state.profiles.find((p) => p.id === row.user_id) ?? null;
    }
    return result;
  };

  const execute = async (): Promise<{
    data: unknown;
    error: { message: string; code?: string } | null;
  }> => {
    const state = loadState();
    if (!Array.isArray(state.booking_messages)) {
      state.booking_messages = [];
    }
    const rows = state[table] as unknown as RowRecord[];

    if (operation === 'insert') {
      const now = new Date().toISOString();
      const inserted = insertPayload.map((item) => ({
        id: (item.id as string) || generateId(),
        created_at: now,
        updated_at: now,
        ...item,
      }));
      rows.push(...inserted);
      saveState(state);
      if (singleMode) {
        return { data: inserted[0] ?? null, error: null };
      }
      return { data: inserted, error: null };
    }

    if (operation === 'update') {
      const now = new Date().toISOString();
      const updated: RowRecord[] = [];
      for (let i = 0; i < rows.length; i++) {
        if (filters.every((fn) => fn(rows[i]))) {
          rows[i] = { ...rows[i], ...updatePayload, updated_at: now };
          updated.push(rows[i]);
        }
      }
      saveState(state);
      if (singleMode) {
        return { data: updated[0] ?? null, error: null };
      }
      return { data: updated, error: null };
    }

    if (operation === 'delete') {
      const deleted: RowRecord[] = [];
      const kept: RowRecord[] = [];
      for (const row of rows) {
        if (filters.every((fn) => fn(row))) {
          deleted.push(row);
        } else {
          kept.push(row);
        }
      }
      (state[table] as unknown as RowRecord[]) = kept;
      saveState(state);
      return { data: deleted, error: null };
    }

    // select
    let matched = rows
      .filter((row) => filters.every((fn) => fn(row)))
      .map((row) => hydrateRow(row, state));

    if (orderSpec) {
      const { column, ascending } = orderSpec;
      matched.sort((a, b) => {
        const av = a[column];
        const bv = b[column];
        if (av === bv) return 0;
        if (av === undefined || av === null) return 1;
        if (bv === undefined || bv === null) return -1;
        if (av < bv) return ascending ? -1 : 1;
        return ascending ? 1 : -1;
      });
    }

    if (limitCount !== null) {
      matched = matched.slice(0, limitCount);
    }

    if (singleMode) {
      if (matched.length === 0) {
        return {
          data: null,
          error: { message: 'Row not found', code: 'PGRST116' },
        };
      }
      return { data: matched[0], error: null };
    }

    return { data: matched, error: null };
  };

  const builder = {
    select(columns = '*') {
      if (operation === 'select') {
        selectClause = columns;
      }
      return builder;
    },
    insert(payload: RowRecord | RowRecord[]) {
      operation = 'insert';
      insertPayload = Array.isArray(payload) ? payload : [payload];
      return builder;
    },
    update(payload: RowRecord) {
      operation = 'update';
      updatePayload = payload;
      return builder;
    },
    delete() {
      operation = 'delete';
      return builder;
    },
    eq(column: string, value: unknown) {
      filters.push((row) => row[column] === value);
      return builder;
    },
    neq(column: string, value: unknown) {
      filters.push((row) => row[column] !== value);
      return builder;
    },
    gte(column: string, value: unknown) {
      filters.push((row) => Number(row[column]) >= Number(value));
      return builder;
    },
    lte(column: string, value: unknown) {
      filters.push((row) => Number(row[column]) <= Number(value));
      return builder;
    },
    ilike(column: string, pattern: string) {
      const needle = pattern.replace(/%/g, '').toLowerCase();
      filters.push((row) =>
        String(row[column] ?? '')
          .toLowerCase()
          .includes(needle)
      );
      return builder;
    },
    in(column: string, values: unknown[]) {
      filters.push((row) => values.includes(row[column]));
      return builder;
    },
    or(expr: string) {
      if (expr.includes('make.ilike.') || expr.includes('model.ilike.')) {
        const match = expr.match(/%([^%]+)%/);
        const needle = (match?.[1] || '').toLowerCase();
        filters.push(
          (row) =>
            String(row.make ?? '')
              .toLowerCase()
              .includes(needle) ||
            String(row.model ?? '')
              .toLowerCase()
              .includes(needle)
        );
      } else if (expr.includes('start_date.lte.') && expr.includes('end_date.gte.')) {
        const lteMatch = expr.match(/start_date\.lte\.([^,)]+)/);
        const gteMatch = expr.match(/end_date\.gte\.([^,)]+)/);
        if (lteMatch && gteMatch) {
          const reqEnd = new Date(lteMatch[1]).getTime();
          const reqStart = new Date(gteMatch[1]).getTime();
          filters.push((row) => {
            const bStart = new Date(String(row.start_date)).getTime();
            const bEnd = new Date(String(row.end_date)).getTime();
            return bStart <= reqEnd && bEnd >= reqStart;
          });
        }
      }
      return builder;
    },
    order(column: string, opts?: { ascending?: boolean }) {
      orderSpec = { column, ascending: opts?.ascending ?? true };
      return builder;
    },
    limit(count: number) {
      limitCount = count;
      return builder;
    },
    single() {
      singleMode = true;
      return builder;
    },
    then<TResult1 = unknown, TResult2 = never>(
      onfulfilled?: ((value: { data: unknown; error: unknown }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) {
      return execute().then(onfulfilled, onrejected);
    },
  };

  return builder;
}

function createMockSupabaseClient(
  reason: 'missing_env' | 'missing_schema' = 'missing_env'
): SupabaseClient<Database> {
  console.warn(
    reason === 'missing_schema'
      ? '[AI Studio] Supabase database tables not initialized (404/PGRST205) — using localStorage mock client.'
      : '[AI Studio] Supabase environment variables not configured — using localStorage mock client.'
  );

  const mockClient = {
    auth: {
      async getSession() {
        const state = loadState();
        const user = state.users.find((u) => u.id === state.currentUserId) ?? null;
        return {
          data: {
            session: user ? { access_token: '', user } : null,
          },
          error: null,
        };
      },
      async getUser() {
        const state = loadState();
        if (!state.currentUserId) {
          return {
            data: { user: null },
            error: { message: 'Auth session missing!' },
          };
        }
        const user =
          state.users.find((u) => u.id === state.currentUserId) ?? null;
        if (!user) {
          return {
            data: { user: null },
            error: { message: 'Auth session missing!' },
          };
        }
        return { data: { user }, error: null };
      },
      async signInWithPassword({
        email,
        password,
      }: {
        email: string;
        password: string;
      }) {
        const state = loadState();
        let user = state.users.find(
          (u) => u.email.toLowerCase() === email.toLowerCase()
        );
        if (!user) {
          const id = generateId();
          const now = new Date().toISOString();
          user = {
            id,
            email,
            password,
            user_metadata: { full_name: email.split('@')[0], email },
            created_at: now,
          };
          state.users.push(user);
          state.profiles.push({
            id,
            email,
            first_name: email.split('@')[0],
            last_name: null,
            full_name: email.split('@')[0],
            phone: null,
            avatar_url: null,
            created_at: now,
            updated_at: now,
          });
        } else if (user.password && user.password !== password) {
          return {
            data: { user: null, session: null },
            error: { message: 'Invalid login credentials' },
          };
        }
        state.currentUserId = user.id;
        saveState(state);
        return { data: { user, session: { user } }, error: null };
      },
      async signUp({
        email,
        password,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string; email?: string } };
      }) {
        const state = loadState();
        const existing = state.users.find(
          (u) => u.email.toLowerCase() === email.toLowerCase()
        );
        if (existing) {
          return {
            data: { user: null, session: null },
            error: { message: 'User already registered' },
          };
        }
        const id = generateId();
        const now = new Date().toISOString();
        const fullName = options?.data?.full_name || email.split('@')[0];
        const newUser: MockUserRecord & { email_confirmed_at?: string } = {
          id,
          email,
          password,
          user_metadata: { full_name: fullName, email },
          created_at: now,
          email_confirmed_at: now,
        };
        state.users.push(newUser);
        const [firstName, ...rest] = fullName.split(' ');
        state.profiles.push({
          id,
          email,
          first_name: firstName || null,
          last_name: rest.join(' ') || null,
          full_name: fullName,
          phone: null,
          avatar_url: null,
          created_at: now,
          updated_at: now,
        });
        state.currentUserId = id;
        saveState(state);
        return { data: { user: newUser, session: { user: newUser } }, error: null };
      },
      async signOut() {
        const state = loadState();
        state.currentUserId = null;
        saveState(state);
        return { error: null };
      },
      async resend() {
        return { data: {}, error: null };
      },
    },
    from(table: TableName) {
      return createMockQueryBuilder(table);
    },
    async rpc(fnName: string, params?: Record<string, unknown>) {
      const state = loadState();
      if (fnName === 'create_vehicle' && params) {
        const now = new Date().toISOString();
        const newVehicle: MockVehicle = {
          id: generateId(),
          created_at: now,
          updated_at: now,
          make: String(params.make ?? ''),
          model: String(params.model ?? ''),
          year: Number(params.year ?? new Date().getFullYear()),
          daily_rate: Number(params.daily_rate ?? 0),
          category: String(params.category ?? 'sedan'),
          description: String(params.description ?? ''),
          image_url: String(params.image_url ?? ''),
          available: params.available !== undefined ? Boolean(params.available) : true,
          owner_id: String(params.owner_id ?? state.currentUserId ?? ''),
          location: String(params.location ?? ''),
          type: params.type === 'bike' ? 'bike' : 'car',
        };
        state.vehicles.unshift(newVehicle);
        saveState(state);
        return { data: newVehicle, error: null };
      }
      if (fnName === 'delete_user') {
        if (state.currentUserId) {
          const uid = state.currentUserId;
          const deletedVehicleIds = new Set(
            state.vehicles.filter((v) => v.owner_id === uid).map((v) => v.id)
          );
          const deletedBookingIds = new Set(
            state.bookings
              .filter(
                (b) => b.user_id === uid || deletedVehicleIds.has(b.vehicle_id)
              )
              .map((b) => b.id)
          );
          state.users = state.users.filter((u) => u.id !== uid);
          state.profiles = state.profiles.filter((p) => p.id !== uid);
          state.vehicles = state.vehicles.filter((v) => v.owner_id !== uid);
          state.bookings = state.bookings.filter(
            (b) => !deletedBookingIds.has(b.id)
          );
          state.payments = state.payments.filter(
            (p) => !deletedBookingIds.has(p.booking_id)
          );
          state.currentUserId = null;
          saveState(state);
        }
        return { data: null, error: null };
      }
      return { data: null, error: null };
    },
  };

  return mockClient as unknown as SupabaseClient<Database>;
}

function isSchemaOrNetworkFailure(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; status?: number };
  const msg = String(e.message || '');
  return (
    e.code === 'PGRST205' ||
    e.code === '42P01' ||
    e.status === 404 ||
    msg.includes('Could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('Failed to fetch')
  );
}

function createHybridSupabaseClient(
  url: string,
  anonKey: string
): SupabaseClient<Database> {
  const realClient = createClient<Database>(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: 'vehicle-rental-auth',
      storage: window.localStorage,
    },
  });
  let mockClient: SupabaseClient<Database> | null = null;
  let useMockFallback = false;
  let schemaChecked = false;
  let schemaProbePromise: Promise<boolean> | null = null;

  const shouldUseMock = () => useMockFallback;
  const activateMockFallback = () => {
    useMockFallback = true;
  };
  const getMock = () => {
    if (!mockClient) {
      mockClient = createMockSupabaseClient('missing_schema');
    }
    return mockClient;
  };

  const ensureSchemaReady = async (): Promise<boolean> => {
    if (shouldUseMock()) return false;
    if (schemaChecked) return true;
    if (!schemaProbePromise) {
      schemaProbePromise = (async () => {
        try {
          const { error } = await realClient
            .from('vehicles')
            .select('id')
            .limit(1);
          if (error && isSchemaOrNetworkFailure(error)) {
            activateMockFallback();
            return false;
          }
          schemaChecked = true;
          return true;
        } catch {
          activateMockFallback();
          return false;
        }
      })();
    }
    return schemaProbePromise;
  };

  const wrapQueryBuilder = (table: TableName) => {
    const ops: Array<{ method: string; args: unknown[] }> = [];
    let realBuilder: Record<string, (...args: unknown[]) => unknown> | null =
      shouldUseMock()
        ? null
        : ((realClient.from(table) as unknown) as Record<
            string,
            (...args: unknown[]) => unknown
          >);

    const replayOnMock = async () => {
      let mb = (getMock().from(table) as unknown) as Record<
        string,
        (...args: unknown[]) => unknown
      >;
      for (const op of ops) {
        mb = mb[op.method](...op.args) as Record<
          string,
          (...args: unknown[]) => unknown
        >;
      }
      return mb as unknown as Promise<{ data: unknown; error: unknown }>;
    };

    const proxy: Record<string, unknown> = {};
    const chainMethods = [
      'select',
      'insert',
      'update',
      'delete',
      'eq',
      'neq',
      'gte',
      'lte',
      'ilike',
      'in',
      'or',
      'order',
      'limit',
      'single',
    ];

    for (const method of chainMethods) {
      proxy[method] = (...args: unknown[]) => {
        ops.push({ method, args });
        if (
          !shouldUseMock() &&
          realBuilder &&
          typeof realBuilder[method] === 'function'
        ) {
          realBuilder = realBuilder[method](...args) as Record<
            string,
            (...args: unknown[]) => unknown
          >;
        }
        return proxy;
      };
    }

    proxy.then = async (
      onfulfilled?: (value: unknown) => unknown,
      onrejected?: (reason: unknown) => unknown
    ) => {
      try {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock() || !realBuilder) {
          const res = await replayOnMock();
          return Promise.resolve(res).then(onfulfilled, onrejected);
        }
        const res = await (realBuilder as unknown as Promise<{
          data: unknown;
          error: unknown;
        }>);
        if (res && res.error && isSchemaOrNetworkFailure(res.error)) {
          activateMockFallback();
          const mockRes = await replayOnMock();
          return Promise.resolve(mockRes).then(onfulfilled, onrejected);
        }
        return Promise.resolve(res).then(onfulfilled, onrejected);
      } catch (err) {
        if (isSchemaOrNetworkFailure(err)) {
          activateMockFallback();
          const mockRes = await replayOnMock();
          return Promise.resolve(mockRes).then(onfulfilled, onrejected);
        }
        return Promise.reject(err).then(onfulfilled, onrejected);
      }
    };

    return proxy;
  };

  const hybridClient = {
    auth: {
      async getSession() {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock()) {
          return (getMock().auth as unknown as {
            getSession: () => Promise<unknown>;
          }).getSession();
        }
        try {
          const res = await realClient.auth.getSession();
          if (res.error && isSchemaOrNetworkFailure(res.error)) {
            activateMockFallback();
            return (getMock().auth as unknown as {
              getSession: () => Promise<unknown>;
            }).getSession();
          }
          return res;
        } catch (err) {
          if (isSchemaOrNetworkFailure(err)) {
            activateMockFallback();
            return (getMock().auth as unknown as {
              getSession: () => Promise<unknown>;
            }).getSession();
          }
          throw err;
        }
      },
      async getUser() {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock()) return getMock().auth.getUser();
        try {
          const res = await realClient.auth.getUser();
          if (res.error && isSchemaOrNetworkFailure(res.error)) {
            activateMockFallback();
            return getMock().auth.getUser();
          }
          return res;
        } catch (err) {
          if (isSchemaOrNetworkFailure(err)) {
            activateMockFallback();
            return getMock().auth.getUser();
          }
          throw err;
        }
      },
      async signInWithPassword(creds: { email: string; password: string }) {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock())
          return getMock().auth.signInWithPassword(creds);
        try {
          const res = await realClient.auth.signInWithPassword(creds);
          if (res.error && isSchemaOrNetworkFailure(res.error)) {
            activateMockFallback();
            return getMock().auth.signInWithPassword(creds);
          }
          return res;
        } catch (err) {
          if (isSchemaOrNetworkFailure(err)) {
            activateMockFallback();
            return getMock().auth.signInWithPassword(creds);
          }
          throw err;
        }
      },
      async signUp(creds: {
        email: string;
        password: string;
        options?: { emailRedirectTo?: string; data?: Record<string, unknown> };
      }) {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock()) return getMock().auth.signUp(creds);
        try {
          const res = await realClient.auth.signUp(creds);
          if (res.error && isSchemaOrNetworkFailure(res.error)) {
            activateMockFallback();
            return getMock().auth.signUp(creds);
          }
          return res;
        } catch (err) {
          if (isSchemaOrNetworkFailure(err)) {
            activateMockFallback();
            return getMock().auth.signUp(creds);
          }
          throw err;
        }
      },
      async signOut() {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock()) return getMock().auth.signOut();
        try {
          return await realClient.auth.signOut();
        } catch {
          activateMockFallback();
          return getMock().auth.signOut();
        }
      },
      async resend(params: Parameters<SupabaseClient<Database>['auth']['resend']>[0]) {
        const ready = await ensureSchemaReady();
        if (!ready || shouldUseMock()) return getMock().auth.resend(params);
        try {
          return await realClient.auth.resend(params);
        } catch {
          activateMockFallback();
          return getMock().auth.resend(params);
        }
      },
    },
    from(table: TableName) {
      return wrapQueryBuilder(table);
    },
    async rpc(fnName: string, params?: Record<string, unknown>) {
      const ready = await ensureSchemaReady();
      if (!ready || shouldUseMock()) {
        return (getMock() as unknown as {
          rpc: (fn: string, p?: Record<string, unknown>) => Promise<unknown>;
        }).rpc(fnName, params);
      }
      try {
        const res = await (realClient as unknown as {
          rpc: (
            fn: string,
            p?: Record<string, unknown>
          ) => Promise<{ data: unknown; error: unknown }>;
        }).rpc(fnName, params);
        if (res.error && isSchemaOrNetworkFailure(res.error)) {
          activateMockFallback();
          return (getMock() as unknown as {
            rpc: (fn: string, p?: Record<string, unknown>) => Promise<unknown>;
          }).rpc(fnName, params);
        }
        return res;
      } catch (err) {
        if (isSchemaOrNetworkFailure(err)) {
          activateMockFallback();
          return (getMock() as unknown as {
            rpc: (fn: string, p?: Record<string, unknown>) => Promise<unknown>;
          }).rpc(fnName, params);
        }
        throw err;
      }
    },
  };

  return hybridClient as unknown as SupabaseClient<Database>;
}

export const supabase: SupabaseClient<Database> =
  supabaseUrl && supabaseAnonKey
    ? createHybridSupabaseClient(supabaseUrl, supabaseAnonKey)
    : createMockSupabaseClient();
