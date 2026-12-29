import { Injectable, signal } from '@angular/core';
import { createClient, Session, SupabaseClient, User } from '@supabase/supabase-js';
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

    this.supabase.auth.onAuthStateChange((_event, session) => {
      this.session.set(session ?? null);
      this.user.set(session?.user ?? null);
      if (session) {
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

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
    this.session.set(null);
    this.user.set(null);
  }
}
