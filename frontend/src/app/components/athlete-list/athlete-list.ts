import { ChangeDetectorRef, Component, effect, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Athlete } from '../../models/athlete';
import { Team } from '../../models/team';
import { AthletePerformance } from '../../models/athlete-performance';
import { PerformanceRecord } from '../../models/race-record';
import { AthleteService } from '../../services/athlete-service';
import { TeamService } from '../../services/team-service';
import { AuthService } from '../../services/auth-service';
import { ServerStatusService } from '../../services/server-status-service';
import { AthleteSortService } from '../../services/athlete-sort-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';
import { AthleteForm } from '../athlete-form/athlete-form';
import { SortPanel } from '../sort-panel/sort-panel';
import { StopwatchPipe } from '../../pipes/stopwatch-pipe';
import {
  AthleteSortField,
  SortRule,
  filterAndSortAthletes,
  formatSortSummary,
  getDefaultSortRules
} from '../../utils/athlete-filter-sort';

@Component({
  selector: 'app-athlete-list',
  imports: [AthleteForm, FormsModule, SortPanel, DatePipe, StopwatchPipe],
  templateUrl: './athlete-list.html',
  styleUrl: './athlete-list.css',
})
export class AthleteList implements OnInit {

  athletes: Athlete[] = [];
  teams: Team[] = [];
  isLoading: boolean = true;
  errorMessage: string | null = null;
  teamErrorMessage: string | null = null;
  isAddFormVisible: boolean = false;
  isTeamPanelVisible: boolean = false;
  selectedTeamId: string = '';
  editingTeamId: number | null = null;
  teamNameInput: string = '';
  teamColorInput: string = '#0d6efd';
  selectedAthlete: Athlete | null = null;
  teamFilter: string = 'ALL';

  // Athlete history modal state
  historyAthlete: Athlete | null = null;
  athleteHistory: AthletePerformance[] = [];
  isLoadingHistory: boolean = false;
  historyError: string | null = null;
  expandedHistoryLapIds = new Set<number>();
  expandedHistoryRelayIds = new Set<number>();
  expandedRelayLegLapIds = new Set<number>();

  private readonly relayBadgeClasses = [
    'bg-info text-dark',
    'bg-warning text-dark',
    'bg-purple text-white',
    'bg-danger text-white',
  ];

  private readonly relayBorderColors = [
    '#0dcaf0',
    '#ffc107',
    '#6f42c1',
    '#dc3545',
  ];
  isSortPanelOpen: boolean = false;
  readonly allSortFields: AthleteSortField[] = ['team', 'firstName', 'lastName'];

  get sortRules(): SortRule[] {
    return this.athleteSortService.getRules(this.allSortFields);
  }

  get sortSummary(): string {
    return formatSortSummary(this.sortRules);
  }

  get filteredAthletes(): Athlete[] {
    return filterAndSortAthletes(this.athletes, this.teamFilter, this.sortRules);
  }

  toggleSortPanel(): void {
    this.isSortPanelOpen = !this.isSortPanelOpen;
  }

  onSortRulesChange(rules: SortRule[]): void {
    this.athleteSortService.setRules(rules, this.allSortFields);
  }

  constructor(
    private athleteService: AthleteService,
    private teamService: TeamService,
    public auth: AuthService,
    public serverStatus: ServerStatusService,
    private athleteSortService: AthleteSortService,
    private feedback: UiFeedbackService,
    private cdr: ChangeDetectorRef
  ) {
    effect(() => {
      const ready = this.auth.isInitialized();
      const user = this.auth.user();
      if (!ready) {
        return;
      }
      if (user) {
        this.loadAthletes();
        this.loadTeams();
      } else {
        this.athleteService.clearCache();
        this.teamService.clearCache();
        this.athletes = [];
        this.teams = [];
        this.isLoading = false;
        this.errorMessage = null;
        this.isAddFormVisible = false;
        this.isTeamPanelVisible = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnInit(): void {}

  get selectedTeam(): Team | null {
    if (!this.selectedTeamId) {
      return null;
    }
    return this.teams.find(t => String(t.id) === this.selectedTeamId) ?? null;
  }

  loadAthletes(): void {
    const cached = this.athleteService.cachedAthletes;
    if (cached !== null) {
      this.athletes = cached;
      this.isLoading = false;
    } else {
      this.isLoading = true;
    }
    this.errorMessage = null;

    this.athleteService.getAthletes().subscribe({
      next: (athleteList) => {
        this.athletes = athleteList;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading athlete list', err);
        this.isLoading = false;
        if (this.athletes.length === 0 && this.athleteService.cachedAthletes === null) {
          this.errorMessage = (typeof navigator !== 'undefined' && !navigator.onLine)
            ? "You're offline. Connect to the internet to load your roster — quick timers still work on the Timer page!"
            : "Couldn't load your roster right now. Please try again in a moment.";
        }
        this.cdr.detectChanges();
      }
    });
  }

  loadTeams(): void {
    if (this.teamService.cachedTeams !== null) {
      this.teams = this.teamService.cachedTeams;
    }
    this.teamService.getTeams().subscribe({
      next: (teamList) => {
        this.teams = teamList;
        if (this.selectedTeamId && !this.teams.some(t => String(t.id) === this.selectedTeamId)) {
          this.selectedTeamId = '';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading teams', err);
      }
    });
  }

  getTeamTextColor(hex?: string): string {
    if (!hex || !hex.startsWith('#') || hex.length !== 7) {
      return '#ffffff';
    }
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.6 ? '#000000' : '#ffffff';
  }

  onSaveTeam(): void {
    const trimmed = this.teamNameInput.trim();
    if (!trimmed) {
      return;
    }

    this.teamErrorMessage = null;
    const payload: Team = { name: trimmed, color: this.teamColorInput };

    if (this.editingTeamId !== null) {
      this.teamService.updateTeamById(this.editingTeamId, payload).subscribe({
        next: () => {
          this.editingTeamId = null;
          this.teamNameInput = '';
          this.teamColorInput = '#0d6efd';
          this.feedback.showToast(`Team "${trimmed}" updated!`, 'success');
          this.loadTeams();
          this.loadAthletes();
        },
        error: (err) => {
          console.error('Error updating team', err);
          this.teamErrorMessage = err.status === 409
            ? `Team "${trimmed}" already exists.`
            : 'Failed to update team.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.teamService.addTeam(payload).subscribe({
        next: (created) => {
          this.teamNameInput = '';
          this.teamColorInput = '#0d6efd';
          this.selectedTeamId = created.id != null ? String(created.id) : '';
          this.feedback.showToast(`Team "${trimmed}" created!`, 'success');
          this.loadTeams();
        },
        error: (err) => {
          console.error('Error adding team', err);
          this.teamErrorMessage = err.status === 409
            ? `Team "${trimmed}" already exists.`
            : 'Failed to create team.';
          this.cdr.detectChanges();
        }
      });
    }
  }

  onEditSelectedTeam(): void {
    const team = this.selectedTeam;
    if (!team || team.id == null) {
      return;
    }
    this.teamErrorMessage = null;
    this.editingTeamId = team.id;
    this.teamNameInput = team.name;
    this.teamColorInput = team.color || '#0d6efd';
  }

  onCancelTeamEdit(): void {
    this.editingTeamId = null;
    this.selectedTeamId = '';
    this.teamNameInput = '';
    this.teamColorInput = '#0d6efd';
    this.teamErrorMessage = null;
  }

  async onDeleteSelectedTeam(): Promise<void> {
    const team = this.selectedTeam;
    if (!team || team.id == null) {
      return;
    }

    const confirmed = await this.feedback.confirm(
      `Delete team "${team.name}"? Athletes on this team will be moved to "No Team".`,
      {
        title: 'Delete Team',
        confirmText: 'Delete',
        confirmClass: 'btn-danger',
      }
    );
    if (!confirmed) {
      return;
    }

    this.teamService.deleteTeamById(team.id).subscribe({
      next: () => {
        if (this.editingTeamId === team.id) {
          this.onCancelTeamEdit();
        }
        this.selectedTeamId = '';
        this.feedback.showToast(`Team "${team.name}" deleted.`, 'info');
        this.loadTeams();
        this.loadAthletes();
      },
      error: (err) => {
        console.error('Error deleting team', err);
        this.feedback.showToast('Failed to delete team.', 'danger');
      }
    });
  }

  onEditPressed(athlete: Athlete): void {
    this.selectedAthlete = athlete;
    this.isAddFormVisible = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async onDeletePressed(id: number): Promise<void> {
    const confirmed = await this.feedback.confirm(
      'Are you sure you want to delete this athlete?',
      {
        title: 'Delete Athlete',
        confirmText: 'Delete',
        confirmClass: 'btn-danger',
      }
    );
    if (confirmed) {
      this.athleteService.deleteAthleteById(id).subscribe({
        next: () => {
          this.feedback.showToast('Athlete deleted.', 'info');
          this.loadAthletes();
        },
        error: (err) => {
          console.error('There was an error deleting the athlete:', err);
          this.feedback.showToast('Failed to delete athlete.', 'danger');
        }
      });
    }
  }

  toggleAddForm(): void {
    this.isAddFormVisible = !this.isAddFormVisible;
    if (this.isAddFormVisible) {
      this.selectedAthlete = null;
    }
  }

  toggleTeamPanel(): void {
    this.isTeamPanelVisible = !this.isTeamPanelVisible;
    this.onCancelTeamEdit();
  }

  handleAthleteSaved(): void {
    this.loadAthletes();
    this.isAddFormVisible = false;
    this.selectedAthlete = null;
  }

  handleAthleteCancelled(): void {
    this.isAddFormVisible = false;
    this.selectedAthlete = null;
  }

  onHistoryPressed(athlete: Athlete): void {
    if (athlete.id == null) {
      return;
    }

    this.historyAthlete = athlete;
    this.athleteHistory = [];
    this.isLoadingHistory = true;
    this.historyError = null;
    this.expandedHistoryLapIds.clear();
    this.expandedHistoryRelayIds.clear();
    this.expandedRelayLegLapIds.clear();

    this.athleteService.getAthletePerformances(athlete.id).subscribe({
      next: (performances) => {
        this.athleteHistory = performances;
        this.isLoadingHistory = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading athlete history', err);
        this.isLoadingHistory = false;
        this.historyError = 'Failed to load race history.';
        this.cdr.detectChanges();
      },
    });
  }

  closeHistoryModal(): void {
    this.historyAthlete = null;
    this.athleteHistory = [];
    this.historyError = null;
  }

  toggleHistoryLaps(perfId: number): void {
    if (this.expandedHistoryLapIds.has(perfId)) {
      this.expandedHistoryLapIds.delete(perfId);
    } else {
      this.expandedHistoryLapIds.add(perfId);
    }
  }

  toggleHistoryRelay(perfId: number): void {
    if (this.expandedHistoryRelayIds.has(perfId)) {
      this.expandedHistoryRelayIds.delete(perfId);
    } else {
      this.expandedHistoryRelayIds.add(perfId);
    }
  }

  toggleRelayLegLaps(legPerfId: number): void {
    if (this.expandedRelayLegLapIds.has(legPerfId)) {
      this.expandedRelayLegLapIds.delete(legPerfId);
    } else {
      this.expandedRelayLegLapIds.add(legPerfId);
    }
  }

  getRelayBadgeClass(groupId: number): string {
    return this.relayBadgeClasses[(groupId - 1) % this.relayBadgeClasses.length];
  }

  getRelayBorderColor(groupId: number): string {
    return this.relayBorderColors[(groupId - 1) % this.relayBorderColors.length];
  }

  getRelayTotalTime(legs: PerformanceRecord[]): number {
    return legs.reduce((sum, leg) => sum + leg.totalTimeMillis, 0);
  }

  getCumulativeLapTime(laps: number[], index: number): number {
    let total = 0;
    for (let i = 0; i <= index; i++) {
      total += laps[i];
    }
    return total;
  }

}
