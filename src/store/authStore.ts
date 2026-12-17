import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../lib/supabase';
import { realtimeClient } from '../lib/realtimeClient';

interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  phone_number?: string;
  avatar_url?: string;
  created_at?: string;
}

interface AuthUser {
  id: string;
  email: string;
  emailConfirmed?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
  message: string | null;

  // Auth actions
  login: (email: string, password: string) => Promise<void>;
  signup: (
    email: string,
    password: string,
    profileData?: string | { firstName?: string; lastName?: string }
  ) => Promise<string | void>;
  resendConfirmationEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  loadProfile: () => Promise<void>;
  updateProfile: (profile: Partial<UserProfile>) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      profile: null,
      isLoading: false,
      isInitialized: false,
      error: null,
      message: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null, message: null });

        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

          if (error) {
            set({ error: error.message, isLoading: false });
            throw error;
          }

          if (data.user) {
            set({
              user: {
                id: data.user.id,
                email: data.user.email || email,
                emailConfirmed: Boolean(data.user.email_confirmed_at ?? true),
              },
            });

            try {
              await get().loadProfile();
            } catch {
              set({
                profile: {
                  id: data.user.id,
                  email: data.user.email || email,
                  full_name: data.user.user_metadata?.full_name || undefined,
                  created_at: data.user.created_at,
                },
              });
            }

            set({ isLoading: false, error: null });
            void realtimeClient.refreshAuth();
            return;
          }

          const errorMsg = 'Login failed - no user data received';
          set({ isLoading: false, error: errorMsg });
          throw new Error(errorMsg);
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      signup: async (
        email: string,
        password: string,
        profileData?: string | { firstName?: string; lastName?: string }
      ) => {
        try {
          set({ isLoading: true, error: null, message: null });

          const cleanEmail = email.trim();
          const fullName =
            typeof profileData === 'string'
              ? profileData
              : [profileData?.firstName, profileData?.lastName]
                  .filter(Boolean)
                  .join(' ');

          const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/login`,
              data: {
                email: cleanEmail,
                full_name: fullName || '',
              },
            },
          });

          if (error) {
            set({ error: error.message, isLoading: false });
            throw error;
          }

          const hasSession = Boolean(data.session);

          if (hasSession && data.user) {
            set({
              user: {
                id: data.user.id,
                email: data.user.email || cleanEmail,
                emailConfirmed: true,
              },
            });
            try {
              await get().loadProfile();
            } catch {
              set({
                profile: {
                  id: data.user.id,
                  email: data.user.email || cleanEmail,
                  full_name: fullName || undefined,
                  created_at: data.user.created_at,
                },
              });
            }
            set({
              message: 'Account created! Welcome to RentWheels.',
              isLoading: false,
            });
            void realtimeClient.refreshAuth();
            return '/dashboard';
          }

          set({
            user: data.user
              ? {
                  id: data.user.id,
                  email: data.user.email || cleanEmail,
                  emailConfirmed: Boolean(data.user.email_confirmed_at),
                }
              : null,
            message:
              'Registration successful! Please check your email to verify your account.',
            isLoading: false,
          });
          return '/verify-email';
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      resendConfirmationEmail: async (email: string) => {
        const cleanEmail = email.trim();
        if (!cleanEmail) {
          throw new Error('Please enter your email address first.');
        }
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleanEmail,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
          },
        });
        if (error) {
          throw error;
        }
      },

      logout: async () => {
        try {
          set({ isLoading: true, error: null, message: null });
          const { error } = await supabase.auth.signOut();
          if (error) {
            set({ error: (error as Error).message, isLoading: false });
            throw error;
          }
          realtimeClient.disconnect();
          set({ user: null, profile: null, isLoading: false });
        } catch {
          set({ isLoading: false });
        }
      },

      loadProfile: async () => {
        set({ isLoading: true, error: null, message: null });

        try {
          // First, get the authenticated user from Supabase
          const {
            data: { user: authUser },
            error: userError,
          } = await supabase.auth.getUser();

          if (userError) {
            // Handle "Auth session missing!" as a non-error state
            if (userError.message === 'Auth session missing!') {
              set({ user: null, profile: null, isLoading: false, isInitialized: true, error: null });
              return;
            }
            set({ user: null, profile: null, isLoading: false, isInitialized: true, error: userError.message });
            console.error('Error getting authenticated user:', userError);
            return;
          }

          if (!authUser?.id) {
            // No authenticated user, clear profile state
            set({ user: null, profile: null, isLoading: false, isInitialized: true, error: null });
            return;
          }

          const syncedUser: AuthUser = {
            id: authUser.id,
            email: authUser.email || '',
            emailConfirmed: Boolean(authUser.email_confirmed_at ?? true),
          };

          // If there's an authenticated user, fetch their profile from the 'profiles' table
          const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', authUser.id)
            .single();

          if (profileError) {
            // If profile doesn't exist, create one from auth user data
            if (profileError.code === 'PGRST116') {
              console.log('Profile not found, creating from auth user data');
              const newProfile: UserProfile = {
                id: authUser.id,
                email: authUser.email || '',
                full_name: authUser.user_metadata?.full_name || undefined,
                created_at: authUser.created_at,
              };

              set({
                user: syncedUser,
                profile: newProfile,
                error: null,
                isLoading: false,
                isInitialized: true,
              });
              return;
            }

            set({
              user: syncedUser,
              profile: null,
              error: profileError.message,
              isLoading: false,
              isInitialized: true,
            });
            console.error('Error fetching profile data:', profileError);
            return;
          }

          // If profile data is successfully fetched
          const loaded = profileData as unknown as UserProfile;
          const prevUserId = get().user?.id;
          set({
            user: syncedUser,
            profile: {
              id: loaded.id,
              email: loaded.email,
              full_name: loaded.full_name || undefined,
              phone_number: loaded.phone_number,
              avatar_url: loaded.avatar_url,
              created_at: loaded.created_at,
            },
            error: null,
            isLoading: false,
            isInitialized: true,
          });
          if (prevUserId !== syncedUser.id) {
            void realtimeClient.refreshAuth();
          }
        } catch (error) {
          // Catch any unexpected errors during the process
          console.error('Unexpected error in loadProfile:', error);
          set({
            user: null,
            profile: null,
            error: (error as Error).message,
            isLoading: false,
            isInitialized: true,
          });
        }
      },

      updateProfile: async (updates: Partial<UserProfile>) => {
        const { profile: currentProfile } = get();
        if (!currentProfile?.id) {
          set({ error: 'No profile to update', isLoading: false });
          return;
        }

        set({ isLoading: true, error: null, message: null });

        try {
          const { error } = await supabase
            .from('profiles')
            .update({
              ...updates,
              updated_at: new Date().toISOString(),
            } as never)
            .eq('id', currentProfile.id);

          if (error) {
            set({ error: (error as Error).message, isLoading: false });
            throw error;
          }

          await get().loadProfile();
        } catch {
          set({ isLoading: false });
        }
      },

      deleteAccount: async () => {
        const { profile: currentProfile } = get();
        if (!currentProfile?.id) {
          set({ error: 'No account to delete', isLoading: false });
          return;
        }
        set({ isLoading: true, error: null, message: null });
        try {
          const { error } = await supabase.rpc('delete_user');
          if (error) {
            set({ error: (error as Error).message, isLoading: false });
            throw error;
          }
          realtimeClient.disconnect();
          set({ user: null, profile: null, isLoading: false });
        } catch {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-store',
      partialize: (state) => ({
        user: state.user,
        profile: state.profile,
      }),
    }
  )
);