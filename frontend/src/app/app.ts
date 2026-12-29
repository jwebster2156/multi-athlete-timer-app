import { Component, signal } from '@angular/core';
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

  constructor(
    public auth: AuthService,
    private athleteService: AthleteService,
    private teamService: TeamService,
    private raceService: RaceService,
    private feedback: UiFeedbackService
  ) {}

  async onSignOut(): Promise<void> {
    await this.auth.signOut();
    this.athleteService.clearCache();
    this.teamService.clearCache();
    this.raceService.clearCache();
    this.feedback.showToast('Signed out.', 'info');
  }
}
