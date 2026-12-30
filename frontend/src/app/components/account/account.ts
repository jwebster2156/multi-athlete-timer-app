import { Component, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserIdentity } from '@supabase/supabase-js';
import { AuthService } from '../../services/auth-service';
import { AthleteService } from '../../services/athlete-service';
import { TeamService } from '../../services/team-service';
import { RaceService } from '../../services/race-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';

@Component({
  selector: 'app-account',
  imports: [FormsModule, RouterLink],
  templateUrl: './account.html',
})
export class Account {
  newPassword = '';
  confirmPassword = '';
  isPasswordOpen = signal<boolean>(false);
  showNewPassword = signal<boolean>(false);
  showConfirmPassword = signal<boolean>(false);
  isUpdatingPassword = signal<boolean>(false);
  passwordError = signal<string | null>(null);
  passwordSuccess = signal<string | null>(null);

  newEmail = '';
  isEmailOpen = signal<boolean>(false);
  isUpdatingEmail = signal<boolean>(false);
  emailError = signal<string | null>(null);
  emailSuccess = signal<string | null>(null);

  isDeleteOpen = signal<boolean>(false);
  isDeletingAccount = signal<boolean>(false);
  deleteAccountError = signal<string | null>(null);

  identities = signal<UserIdentity[]>([]);
  isLoadingIdentities = signal<boolean>(false);
  identityError = signal<string | null>(null);
  busyIdentityId = signal<string | null>(null);

  constructor(
    public auth: AuthService,
    private athleteService: AthleteService,
    private teamService: TeamService,
    private raceService: RaceService,
    private feedback: UiFeedbackService,
    private router: Router
  ) {
    effect(() => {
      const user = this.auth.user();
      if (user) {
        this.loadIdentities();
      } else {
        this.identities.set([]);
      }
    });
  }

  async loadIdentities(): Promise<void> {
    this.isLoadingIdentities.set(true);
    this.identityError.set(null);
    const { identities, error } = await this.auth.getIdentities();
    this.isLoadingIdentities.set(false);
    if (error) {
      this.identityError.set(error);
      return;
    }
    const sorted = [...identities].sort((a, b) => {
      if (a.provider === 'email' && b.provider !== 'email') return -1;
      if (b.provider === 'email' && a.provider !== 'email') return 1;
      return this.formatProvider(a.provider).localeCompare(this.formatProvider(b.provider));
    });
    this.identities.set(sorted);
  }

  get hasGoogleLinked(): boolean {
    return this.identities().some((id) => id.provider === 'google');
  }

  get hasMicrosoftLinked(): boolean {
    return this.identities().some((id) => id.provider === 'azure');
  }

  getIdentityEmail(identity: UserIdentity): string | null {
    const email = identity.identity_data?.['email'];
    return typeof email === 'string' && email.trim() ? email : null;
  }

  async onUnlinkIdentity(identity: UserIdentity): Promise<void> {
    if (this.identities().length <= 1) {
      return;
    }

    const label = this.formatProvider(identity.provider);
    const confirmed = await this.feedback.confirm(
      `Unlink ${label} from your account? You can still sign in using your other linked method.`,
      {
        title: `Unlink ${label}`,
        confirmText: 'Unlink',
        confirmClass: 'btn-danger',
      }
    );
    if (!confirmed) {
      return;
    }

    this.busyIdentityId.set(identity.identity_id);
    this.identityError.set(null);
    const { error } = await this.auth.unlinkIdentity(identity);
    this.busyIdentityId.set(null);

    if (error) {
      this.identityError.set(error);
      return;
    }

    this.feedback.showToast(`${label} unlinked.`, 'info');
    await this.loadIdentities();
  }

  isLinkEmailOpen = signal<boolean>(false);
  linkEmail = '';
  linkPassword = '';
  linkConfirmPassword = '';
  showLinkPassword = signal<boolean>(false);
  showLinkConfirmPassword = signal<boolean>(false);
  isLinkingEmail = signal<boolean>(false);
  linkEmailError = signal<string | null>(null);
  linkEmailSuccess = signal<string | null>(null);

  toggleLinkEmailSection(): void {
    this.isLinkEmailOpen.update((v) => !v);
    if (this.isLinkEmailOpen() && !this.linkEmail) {
      this.linkEmail = this.auth.user()?.email ?? '';
    }
    this.linkEmailError.set(null);
    this.linkEmailSuccess.set(null);
  }

  toggleLinkPassword(): void {
    this.showLinkPassword.update((v) => !v);
  }

  toggleLinkConfirmPassword(): void {
    this.showLinkConfirmPassword.update((v) => !v);
  }

  async onLinkEmail(): Promise<void> {
    this.linkEmailError.set(null);
    this.linkEmailSuccess.set(null);

    const trimmedEmail = this.linkEmail.trim();
    if (!trimmedEmail) {
      this.linkEmailError.set('Please enter an email address.');
      return;
    }
    if (!this.linkPassword || this.linkPassword.length < 6) {
      this.linkEmailError.set('Password must be at least 6 characters.');
      return;
    }
    if (this.linkPassword !== this.linkConfirmPassword) {
      this.linkEmailError.set('Passwords do not match.');
      return;
    }

    this.isLinkingEmail.set(true);
    const currentEmail = (this.auth.user()?.email ?? '').toLowerCase();
    const emailChanged = trimmedEmail.toLowerCase() !== currentEmail;

    const { error } = await this.auth.updateCredentials(
      emailChanged
        ? { email: trimmedEmail, password: this.linkPassword }
        : { password: this.linkPassword }
    );
    if (error) {
      this.isLinkingEmail.set(false);
      this.linkEmailError.set(error);
      return;
    }

    const emailChangedMsg = emailChanged
      ? ' Check your inbox to confirm the new email address.'
      : '';

    this.isLinkingEmail.set(false);
    this.linkPassword = '';
    this.linkConfirmPassword = '';
    this.showLinkPassword.set(false);
    this.showLinkConfirmPassword.set(false);
    this.isLinkEmailOpen.set(false);
    this.linkEmailSuccess.set(`Email login set up!${emailChangedMsg}`);
    this.feedback.showToast(`Email login linked!${emailChangedMsg}`, 'success');
    await this.loadIdentities();
  }

  async onLinkGoogle(): Promise<void> {
    this.identityError.set(null);
    this.busyIdentityId.set('link-google');
    const { error } = await this.auth.linkGoogleIdentity();
    if (error) {
      this.busyIdentityId.set(null);
      this.identityError.set(error);
    }
  }

  async onLinkMicrosoft(): Promise<void> {
    this.identityError.set(null);
    this.busyIdentityId.set('link-microsoft');
    const { error } = await this.auth.linkMicrosoftIdentity();
    if (error) {
      this.busyIdentityId.set(null);
      this.identityError.set(error);
    }
  }

  get connectedProviders(): string[] {
    const user = this.auth.user();
    const providers = user?.app_metadata?.['providers'];
    if (Array.isArray(providers) && providers.length > 0) {
      return providers.map((p) => String(p));
    }
    const single = user?.app_metadata?.['provider'];
    return single ? [String(single)] : [];
  }

  get hasEmailProvider(): boolean {
    if (this.identities().length > 0) {
      return this.identities().some((id) => id.provider === 'email');
    }
    return this.connectedProviders.includes('email');
  }

  formatProvider(provider: string): string {
    if (provider === 'google') return 'Google';
    if (provider === 'azure') return 'Microsoft';
    if (provider === 'email') return 'Email';
    return provider.charAt(0).toUpperCase() + provider.slice(1);
  }

  togglePasswordSection(): void {
    this.isPasswordOpen.update((v) => !v);
    this.passwordError.set(null);
    this.passwordSuccess.set(null);
  }

  toggleEmailSection(): void {
    this.isEmailOpen.update((v) => !v);
    this.emailError.set(null);
    this.emailSuccess.set(null);
  }

  toggleNewPassword(): void {
    this.showNewPassword.update((v) => !v);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update((v) => !v);
  }

  async onUpdatePassword(): Promise<void> {
    this.passwordError.set(null);
    this.passwordSuccess.set(null);

    if (!this.newPassword || this.newPassword.length < 6) {
      this.passwordError.set('Password must be at least 6 characters.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.passwordError.set('Passwords do not match.');
      return;
    }

    this.isUpdatingPassword.set(true);
    const { error } = await this.auth.updatePassword(this.newPassword);
    this.isUpdatingPassword.set(false);

    if (error) {
      this.passwordError.set(error);
      return;
    }

    this.newPassword = '';
    this.confirmPassword = '';
    this.showNewPassword.set(false);
    this.showConfirmPassword.set(false);
    this.passwordSuccess.set('Password updated successfully.');
    this.feedback.showToast('Password updated!', 'success');
  }

  async onUpdateEmail(): Promise<void> {
    this.emailError.set(null);
    this.emailSuccess.set(null);

    const trimmed = this.newEmail.trim();
    if (!trimmed) {
      this.emailError.set('Please enter a new email address.');
      return;
    }
    if (trimmed.toLowerCase() === (this.auth.user()?.email ?? '').toLowerCase()) {
      this.emailError.set('That is already your current email address.');
      return;
    }

    this.isUpdatingEmail.set(true);
    const { error } = await this.auth.updateEmail(trimmed);
    this.isUpdatingEmail.set(false);

    if (error) {
      this.emailError.set(error);
      return;
    }

    this.newEmail = '';
    this.emailSuccess.set('Confirmation email sent! Check your inbox to complete the email change.');
  }

  async onSignOut(): Promise<void> {
    if (this.raceService.hasAnyStarted) {
      const confirmed = await this.feedback.confirm(
        'You have active or unsaved timer results. Signing out will clear your current timers. Continue?',
        {
          title: 'Sign Out',
          confirmText: 'Sign Out',
          confirmClass: 'btn-danger',
        }
      );
      if (!confirmed) {
        return;
      }
    }
    await this.auth.signOut();
    this.raceService.clearRace();
    this.athleteService.clearCache();
    this.teamService.clearCache();
    this.raceService.clearCache();
    this.feedback.showToast('Signed out.', 'info');
    this.router.navigate(['/race-timer']);
  }

  toggleDeleteSection(): void {
    this.isDeleteOpen.update((v) => !v);
    this.deleteAccountError.set(null);
  }

  async onDeleteAccount(): Promise<void> {
    this.deleteAccountError.set(null);
    const confirmed = await this.feedback.confirm(
      'This will permanently delete your account, teams, athletes, and all saved races. This action cannot be undone.',
      {
        title: 'Delete Account',
        confirmText: 'Delete Account',
        confirmClass: 'btn-danger',
      }
    );
    if (!confirmed) {
      return;
    }

    this.isDeletingAccount.set(true);
    const { error } = await this.auth.deleteAccount();
    this.isDeletingAccount.set(false);

    if (error) {
      this.deleteAccountError.set(error);
      return;
    }

    this.raceService.clearRace();
    this.athleteService.clearCache();
    this.teamService.clearCache();
    this.raceService.clearCache();
    this.feedback.showToast('Your account has been deleted.', 'info', 4000);
    this.router.navigate(['/race-timer']);
  }
}
