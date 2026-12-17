-- RentWheels Supabase Schema Setup
-- Run this script once in your Supabase Dashboard -> SQL Editor:
-- https://supabase.com/dashboard/project/bhqagbdiznxruqunbalv/sql/new

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  first_name text,
  last_name text,
  full_name text,
  phone text,
  phone_number text,
  avatar_url text,
  email text NOT NULL
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number text;

-- 2. Vehicles table
CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  make text NOT NULL,
  model text NOT NULL,
  year integer NOT NULL,
  daily_rate numeric NOT NULL,
  category text NOT NULL DEFAULT 'sedan',
  type text NOT NULL DEFAULT 'car',
  description text NOT NULL DEFAULT '',
  image_url text,
  available boolean NOT NULL DEFAULT true,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  location text NOT NULL
);

ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'car';

-- 3. Bookings table
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  start_date timestamptz NOT NULL,
  end_date timestamptz NOT NULL,
  total_price numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  owner_decision text NOT NULL DEFAULT 'pending',
  pickup_address text NOT NULL,
  dropoff_address text NOT NULL,
  payment_id uuid
);

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS owner_decision text NOT NULL DEFAULT 'pending';

-- 4. Booking Messages table (Real-time chat between renter and vehicle owner)
CREATE TABLE IF NOT EXISTS public.booking_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name text NOT NULL DEFAULT '',
  sender_role text NOT NULL DEFAULT 'renter',
  content text NOT NULL
);

CREATE INDEX IF NOT EXISTS booking_messages_booking_id_created_at_idx
  ON public.booking_messages (booking_id, created_at ASC);

-- 4. Payments table
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  payment_method text NOT NULL,
  transaction_id text
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_payment_id_fkey'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_payment_id_fkey
      FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 5. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id);

-- Vehicles policies
DROP POLICY IF EXISTS "Anyone can view available vehicles" ON public.vehicles;
CREATE POLICY "Anyone can view available vehicles"
  ON public.vehicles FOR SELECT
  USING (available = true OR owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners can insert their own vehicles" ON public.vehicles;
CREATE POLICY "Owners can insert their own vehicles"
  ON public.vehicles FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners can update their own vehicles" ON public.vehicles;
CREATE POLICY "Owners can update their own vehicles"
  ON public.vehicles FOR UPDATE TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners can delete their own vehicles" ON public.vehicles;
CREATE POLICY "Owners can delete their own vehicles"
  ON public.vehicles FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- Bookings policies
DROP POLICY IF EXISTS "Users can view their own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Vehicle owners can view bookings for their vehicles" ON public.bookings;
DROP POLICY IF EXISTS "Users and owners can view relevant bookings" ON public.bookings;
CREATE POLICY "Users and owners can view relevant bookings"
  ON public.bookings FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.vehicles
      WHERE vehicles.id = bookings.vehicle_id AND vehicles.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert their own bookings" ON public.bookings;
CREATE POLICY "Users can insert their own bookings"
  ON public.bookings FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Users and owners can update bookings" ON public.bookings;
CREATE POLICY "Users and owners can update bookings"
  ON public.bookings FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.vehicles
      WHERE vehicles.id = bookings.vehicle_id AND vehicles.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.vehicles
      WHERE vehicles.id = bookings.vehicle_id AND vehicles.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users and owners can delete bookings" ON public.bookings;
CREATE POLICY "Users and owners can delete bookings"
  ON public.bookings FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.vehicles
      WHERE vehicles.id = bookings.vehicle_id AND vehicles.owner_id = auth.uid()
    )
  );

-- Payments policies
DROP POLICY IF EXISTS "Users can view their own payments" ON public.payments;
CREATE POLICY "Users can view their own payments"
  ON public.payments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings
      WHERE bookings.id = payments.booking_id AND bookings.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert their own payments" ON public.payments;
CREATE POLICY "Users can insert their own payments"
  ON public.payments FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.bookings
      WHERE bookings.id = payments.booking_id AND bookings.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users and owners can delete payments" ON public.payments;
CREATE POLICY "Users and owners can delete payments"
  ON public.payments FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings
      LEFT JOIN public.vehicles ON vehicles.id = bookings.vehicle_id
      WHERE bookings.id = payments.booking_id
        AND (bookings.user_id = auth.uid() OR vehicles.owner_id = auth.uid())
    )
  );

-- Booking Messages policies (participants: booking renter OR vehicle owner)
DROP POLICY IF EXISTS "Participants can view booking messages" ON public.booking_messages;
CREATE POLICY "Participants can view booking messages"
  ON public.booking_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings
      LEFT JOIN public.vehicles ON vehicles.id = bookings.vehicle_id
      WHERE bookings.id = booking_messages.booking_id
        AND (bookings.user_id = auth.uid() OR vehicles.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Participants can send booking messages" ON public.booking_messages;
CREATE POLICY "Participants can send booking messages"
  ON public.booking_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings
      LEFT JOIN public.vehicles ON vehicles.id = bookings.vehicle_id
      WHERE bookings.id = booking_messages.booking_id
        AND (bookings.user_id = auth.uid() OR vehicles.owner_id = auth.uid())
    )
  );

-- 6. Triggers & RPC functions
CREATE OR REPLACE FUNCTION public.update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_modtime ON public.profiles;
CREATE TRIGGER update_profiles_modtime
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

DROP TRIGGER IF EXISTS update_vehicles_modtime ON public.vehicles;
CREATE TRIGGER update_vehicles_modtime
  BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

DROP TRIGGER IF EXISTS update_bookings_modtime ON public.bookings;
CREATE TRIGGER update_bookings_modtime
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

DROP TRIGGER IF EXISTS update_payments_modtime ON public.payments;
CREATE TRIGGER update_payments_modtime
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

-- Auto-create profile when a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- RPC: create_vehicle
CREATE OR REPLACE FUNCTION public.create_vehicle(
  make text,
  model text,
  year integer,
  daily_rate numeric,
  category text,
  description text,
  image_url text,
  available boolean,
  owner_id uuid,
  location text,
  type text DEFAULT 'car'
) RETURNS public.vehicles AS $$
DECLARE
  new_vehicle public.vehicles;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> owner_id THEN
    RAISE EXCEPTION 'Unauthorized vehicle creation';
  END IF;

  INSERT INTO public.vehicles (
    make, model, year, daily_rate, category, description,
    image_url, available, owner_id, location, type, created_at, updated_at
  ) VALUES (
    make, model, year, daily_rate, category, description,
    image_url, available, owner_id, location, type, NOW(), NOW()
  )
  RETURNING * INTO new_vehicle;

  RETURN new_vehicle;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.create_vehicle(
  text, text, integer, numeric, text, text, text, boolean, uuid, text, text
) TO authenticated;

-- RPC: delete_user
CREATE OR REPLACE FUNCTION public.delete_user()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    return false;
  END IF;

  DELETE FROM public.booking_messages
  WHERE booking_id IN (
    SELECT id FROM public.bookings
    WHERE user_id = v_user_id
       OR vehicle_id IN (SELECT id FROM public.vehicles WHERE owner_id = v_user_id)
  )
  OR sender_id = v_user_id;
  DELETE FROM public.payments
  WHERE booking_id IN (
    SELECT id FROM public.bookings
    WHERE user_id = v_user_id
       OR vehicle_id IN (SELECT id FROM public.vehicles WHERE owner_id = v_user_id)
  );
  DELETE FROM public.bookings
  WHERE user_id = v_user_id
     OR vehicle_id IN (SELECT id FROM public.vehicles WHERE owner_id = v_user_id);
  DELETE FROM public.vehicles WHERE owner_id = v_user_id;
  DELETE FROM public.profiles WHERE id = v_user_id;
  DELETE FROM auth.users WHERE id = v_user_id;

  return true;
EXCEPTION
  WHEN others THEN
    return false;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user() FROM public;
REVOKE ALL ON FUNCTION public.delete_user() FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_user() TO authenticated;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
