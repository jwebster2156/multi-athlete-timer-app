import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';

@Component({
  selector: 'app-auth-modal',
  imports: [FormsModule],
  templateUrl: './auth-modal.html',
  styleUrl: './auth-modal.css',
})
export class AuthModal {
  mode = signal<'signin' | 'signup'>('signin');
  email = '';
  password = '';
  confirmPassword = '';
  showPassword = signal<boolean>(false);
  showConfirmPassword = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  infoMessage = signal<string | null>(null);

  constructor(
    public auth: AuthService,
    private feedback: UiFeedbackService
  ) {}

  toggleShowPassword(): void {
    this.showPassword.update((v) => !v);
  }

  toggleShowConfirmPassword(): void {
    this.showConfirmPassword.update((v) => !v);
  }

  switchMode(mode: 'signin' | 'signup'): void {
    this.mode.set(mode);
    this.confirmPassword = '';
    this.showConfirmPassword.set(false);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
  }

  close(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.confirmPassword = '';
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.showPassword.set(false);
    this.showConfirmPassword.set(false);
    this.auth.closeAuthModal();
  }

  async onSubmit(): Promise<void> {
    const trimmedEmail = this.email.trim();
    if (!trimmedEmail || !this.password) {
      this.errorMessage.set('Please enter both email and password.');
      return;
    }

    if (this.mode() === 'signup' && this.password !== this.confirmPassword) {
      this.errorMessage.set('Passwords do not match.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);

    if (this.mode() === 'signin') {
      const { error } = await this.auth.signInWithEmail(trimmedEmail, this.password);
      this.isSubmitting.set(false);
      if (error) {
        this.errorMessage.set(error);
        return;
      }
      this.password = '';
      this.feedback.showToast('Signed in!', 'success');
    } else {
      const { error, needsEmailConfirmation } = await this.auth.signUpWithEmail(
        trimmedEmail,
        this.password
      );
      this.isSubmitting.set(false);
      if (error) {
        this.errorMessage.set(error);
        return;
      }
      if (needsEmailConfirmation) {
        this.password = '';
        this.confirmPassword = '';
        this.infoMessage.set('Account created! Check your email to confirm your account, then sign in.');
      } else {
        this.password = '';
        this.confirmPassword = '';
        this.feedback.showToast('Account created & signed in!', 'success');
      }
    }
  }

  async onGoogleSignIn(): Promise<void> {
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    const { error } = await this.auth.signInWithGoogle();
    if (error) {
      this.errorMessage.set(error);
    }
  }
}
