import { Component, HostListener, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterModule, RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { Subscription } from 'rxjs';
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
export class App implements OnInit, OnDestroy {
  protected readonly title = signal('frontend');
  isMenuOpen = signal<boolean>(false);
  updateAvailable = signal<boolean>(false);

  private swSub?: Subscription;
  private readonly onVisibilityChange = () => {
    if (!document.hidden && this.swUpdate.isEnabled) {
      this.swUpdate.checkForUpdate().catch(() => {});
    }
  };

  constructor(
    public auth: AuthService,
    private athleteService: AthleteService,
    private teamService: TeamService,
    private raceService: RaceService,
    private feedback: UiFeedbackService,
    private swUpdate: SwUpdate
  ) {}

  ngOnInit(): void {
    if (!this.swUpdate.isEnabled) {
      return;
    }

    this.swSub = this.swUpdate.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') {
        this.updateAvailable.set(true);
      }
    });

    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  ngOnDestroy(): void {
    this.swSub?.unsubscribe();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  async applyUpdate(): Promise<void> {
    try {
      await this.swUpdate.activateUpdate();
    } catch {
      // Fall through to reload so the latest version loads anyway
    }
    window.location.reload();
  }

  dismissUpdate(): void {
    this.updateAvailable.set(false);
  }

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
