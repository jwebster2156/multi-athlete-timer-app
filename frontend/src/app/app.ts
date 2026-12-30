import { Component, HostListener, signal } from '@angular/core';
import { RouterModule, RouterOutlet } from '@angular/router';
import { UiFeedback } from './components/ui-feedback/ui-feedback';
import { AuthModal } from './components/auth-modal/auth-modal';
import { AuthService } from './services/auth-service';
import { AthleteService } from './services/athlete-service';
import { TeamService } from './services/team-service';
import { RaceService } from './services/race-service';
import { UiFeedbackService } from './services/ui-feedback-service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterModule, UiFeedback, AuthModal],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('frontend');
  isMenuOpen = signal<boolean>(false);

  constructor(
    public auth: AuthService,
    private athleteService: AthleteService,
    private teamService: TeamService,
    private raceService: RaceService,
    private feedback: UiFeedbackService
  ) {}

  toggleMenu(event: Event): void {
    event.stopPropagation();
    this.isMenuOpen.update((v) => !v);
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.isMenuOpen()) {
      this.closeMenu();
    }
  }

  openSignIn(): void {
    this.closeMenu();
    this.auth.openAuthModal();
  }

  async onSignOut(): Promise<void> {
    this.closeMenu();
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
  }
}
