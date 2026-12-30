import { Injectable, signal } from '@angular/core';
import { createClient, Session, SupabaseClient, User, UserIdentity } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly supabase: SupabaseClient;

  readonly user = signal<User | null>(null);
  readonly session = signal<Session | null>(null);
  readonly isInitialized = signal<boolean>(false);

  readonly isAuthModalOpen = signal<boolean>(false);
  readonly authModalMessage = signal<string | null>(null);
  readonly isPasswordRecovery = signal<boolean>(false);

  private readonly initPromise: Promise<void>;

  constructor() {
    this.supabase = createClient(
      environment.supabaseUrl,
      environment.supabasePublishableKey
    );

    this.initPromise = this.supabase.auth.getSession().then(({ data }) => {
      this.session.set(data.session ?? null);
      this.user.set(data.session?.user ?? null);
      this.isInitialized.set(true);
    });

    this.supabase.auth.onAuthStateChange((event, session) => {
      this.session.set(session ?? null);
      this.user.set(session?.user ?? null);

      if (event === 'PASSWORD_RECOVERY') {
        this.isPasswordRecovery.set(true);
        this.authModalMessage.set('Enter a new password for your account.');
        this.isAuthModalOpen.set(true);
        return;
      }

      if (session && !this.isPasswordRecovery()) {
        this.isAuthModalOpen.set(false);
        this.authModalMessage.set(null);
      }
    });
  }

  get isSignedIn(): boolean {
    return this.session() !== null;
  }

  async waitUntilReady(): Promise<void> {
    await this.initPromise;
  }

  async getAccessToken(): Promise<string | null> {
    await this.initPromise;
    return this.session()?.access_token ?? null;
  }

  openAuthModal(message?: string): void {
    this.authModalMessage.set(message ?? null);
    this.isAuthModalOpen.set(true);
  }

  closeAuthModal(): void {
    this.isAuthModalOpen.set(false);
    this.authModalMessage.set(null);
    this.isPasswordRecovery.set(false);
  }

  async sendPasswordResetEmail(email: string): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return { error: error?.message ?? null };
  }

  async updatePassword(newPassword: string): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.updateUser({ password: newPassword });
    if (!error) {
      this.isPasswordRecovery.set(false);
      this.isAuthModalOpen.set(false);
      this.authModalMessage.set(null);
    }
    return { error: error?.message ?? null };
  }

  async updateEmail(newEmail: string): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.updateUser({ email: newEmail });
    return { error: error?.message ?? null };
  }

  async updateCredentials(payload: { email?: string; password?: string }): Promise<{ error: string | null }> {
    const { data, error } = await this.supabase.auth.updateUser(payload);
    if (!error && data.user) {
      this.user.set(data.user);
    }
    return { error: error?.message ?? null };
  }

  async getIdentities(): Promise<{ identities: UserIdentity[]; error: string | null }> {
    const { data, error } = await this.supabase.auth.getUserIdentities();
    return {
      identities: data?.identities ?? [],
      error: error?.message ?? null,
    };
  }

  async unlinkIdentity(identity: UserIdentity): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.unlinkIdentity(identity);
    if (!error) {
      const { data } = await this.supabase.auth.getUser();
      if (data.user) {
        this.user.set(data.user);
      }
    }
    return { error: error?.message ?? null };
  }

  async linkGoogleIdentity(): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/account`,
      },
    });
    return { error: error?.message ?? null };
  }

  async linkMicrosoftIdentity(): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.linkIdentity({
      provider: 'azure',
      options: {
        scopes: 'email',
        redirectTo: `${window.location.origin}/account`,
      },
    });
    return { error: error?.message ?? null };
  }

  async signInWithEmail(email: string, password: string): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }

  async signUpWithEmail(
    email: string,
    password: string
  ): Promise<{ error: string | null; needsEmailConfirmation: boolean }> {
    const { data, error } = await this.supabase.auth.signUp({ email, password });
    if (error) {
      return { error: error.message, needsEmailConfirmation: false };
    }
    return {
      error: null,
      needsEmailConfirmation: data.session === null,
    };
  }

  async signInWithGoogle(): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    return { error: error?.message ?? null };
  }

  async signInWithMicrosoft(): Promise<{ error: string | null }> {
    const { error } = await this.supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        scopes: 'email',
        redirectTo: window.location.origin,
      },
    });
    return { error: error?.message ?? null };
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
    this.session.set(null);
    this.user.set(null);
  }

  async deleteAccount(): Promise<{ error: string | null }> {
    const { error } = await this.supabase.schema('app_api').rpc('delete_own_account');
    if (error) {
      return { error: error.message };
    }
    try {
      await this.supabase.auth.signOut({ scope: 'local' });
    } catch {
      // User row is already deleted on the server; clear local state regardless
    }
    this.session.set(null);
    this.user.set(null);
    return { error: null };
  }
}
