import { Component, Input } from '@angular/core';
import { ChangeDetectorRef } from '@angular/core';
import { AthleteService } from '../../services/athlete-service';
import { SelectableAthlete } from '../../models/selectable-athlete';
import { Router, RouterLink } from "@angular/router";
import { FormsModule } from '@angular/forms';
import { MAX_TIMER_CARDS, RaceService } from '../../services/race-service';
import { ServerStatusService } from '../../services/server-status-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';
import { AthleteSortService } from '../../services/athlete-sort-service';
import { SortPanel } from '../sort-panel/sort-panel';
import {
  AthleteSortField,
  SortRule,
  filterAndSortAthletes,
  formatSortSummary,
  getDefaultSortRules,
  getUniqueTeamsFromAthletes
} from '../../utils/athlete-filter-sort';
import { Team } from '../../models/team';

@Component({
  selector: 'app-race-setup',
  imports: [RouterLink, FormsModule, SortPanel],
  templateUrl: './race-setup.html',
  styleUrl: './race-setup.css',
})
export class RaceSetup {

  @Input() embedded: boolean = false;

  selectableAthletes: SelectableAthlete[] = [];
  isLoading: boolean = true;
  errorMessage: string | null = null;
  selectedCount: number = 0;

  relayTeams: { id: number; athleteIds: number[] }[] = [];
  isBuildingRelay: boolean = false;
  draftRelayAthleteIds: number[] = [];
  nextRelayId: number = 1;
  teamFilter: string = 'ALL';
  isSortPanelOpen: boolean = false;
  readonly allSortFields: AthleteSortField[] = ['team', 'firstName', 'lastName', 'selected'];

  get sortRules(): SortRule[] {
    return this.athleteSortService.getRules(this.allSortFields);
  }

  get sortSummary(): string {
    return formatSortSummary(this.sortRules);
  }

  get availableTeams(): Team[] {
    return getUniqueTeamsFromAthletes(this.selectableAthletes);
  }

  get filteredSelectableAthletes(): SelectableAthlete[] {
    return filterAndSortAthletes(
      this.selectableAthletes,
      this.teamFilter,
      this.sortRules,
      (athlete) => {
        const relay = this.getAssignedRelay(athlete.id!);
        if (relay) {
          return 1000 + relay.groupId * 100 + relay.leg;
        }
        if (athlete.isSelected) {
          return 0;
        }
        return 100000;
      }
    );
  }

  toggleSortPanel(): void {
    this.isSortPanelOpen = !this.isSortPanelOpen;
  }

  onSortRulesChange(rules: SortRule[]): void {
    this.athleteSortService.setRules(rules, this.allSortFields);
  }

  private readonly relayBadgeClasses = [
    'bg-info text-dark',
    'bg-warning text-dark',
    'bg-purple text-white',
    'bg-danger text-white'
  ];

  constructor(
    private athleteService: AthleteService,
    private raceService: RaceService,
    public serverStatus: ServerStatusService,
    private athleteSortService: AthleteSortService,
    private feedback: UiFeedbackService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAthletes();
  }

  get hasActiveRace(): boolean {
    return this.raceService.raceAthletes.length > 0;
  }

  getAthleteStatus(id: number): 'running' | 'paused' | null {
    const raceAthlete = this.raceService.raceAthletes.find(athlete => athlete.id === id);
    if (!raceAthlete || !raceAthlete.hasStarted) {
      return null;
    }
    return raceAthlete.isRunning ? 'running' : 'paused';
  }

  private applyLoadedAthletes(athleteList: { id?: number; firstName: string; lastName: string; team: Team | null }[]): void {
    const activeIds = new Set(this.raceService.raceAthletes.map(a => a.id));
    const validIds = new Set(athleteList.map(a => a.id!));

    // Rebuild relay teams from the active race
    const relayMap = new Map<number, { id: number; leg: number }[]>();

    for (const raceAthlete of this.raceService.raceAthletes) {
      if (raceAthlete.relayGroupId && validIds.has(raceAthlete.id)) {
        const members = relayMap.get(raceAthlete.relayGroupId) ?? [];
        members.push({ id: raceAthlete.id, leg: raceAthlete.relayLeg ?? 1 });
        relayMap.set(raceAthlete.relayGroupId, members);
      }
    }

    this.relayTeams = Array.from(relayMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([groupId, members]) => ({
        id: groupId,
        athleteIds: members.sort((a, b) => a.leg - b.leg).map(m => m.id)
      }));
    this.nextRelayId = this.getNextAvailableRelayId();

    this.selectableAthletes = athleteList.map(athlete => ({
      ...athlete,
      isSelected: activeIds.has(athlete.id!)
    }));

    this.updateSelectedCount();
    this.isLoading = false;
  }

  // Loads all athletes from database
  loadAthletes(): void {
    const cached = this.athleteService.cachedAthletes;
    if (cached !== null) {
      this.applyLoadedAthletes(cached);
    } else {
      this.isLoading = true;
    }
    this.errorMessage = null;

    this.athleteService.getAthletes().subscribe({

      // Backend responds with list of athletes which are saved into local variable
      next: (athleteList) => {
        this.applyLoadedAthletes(athleteList);

        console.log('Successfully retrieved athletes:', athleteList)

        // Detect changes (so that err doesn't get displayed before data can load)
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading athlete list', err);
        this.isLoading = false;
        this.errorMessage = (typeof navigator !== 'undefined' && !navigator.onLine)
          ? "You're offline. Connect to the internet to load your athletes — quick timers still work on the Timer page!"
          : "Couldn't load your athletes right now. Please try again in a moment.";
        this.cdr.detectChanges();
      }
    })
  }

  getRelayBadgeClass(groupId: number): string {
    return this.relayBadgeClasses[(groupId - 1) % this.relayBadgeClasses.length];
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

  getAssignedRelay(athleteId: number): { groupId: number; leg: number; total: number } | null {
    for (const team of this.relayTeams) {
      const idx = team.athleteIds.indexOf(athleteId);
      if (idx !== -1) {
        return { groupId: team.id, leg: idx + 1, total: team.athleteIds.length };
      }
    }
    return null;
  }

  getDraftLeg(athleteId: number): number | null {
    const idx = this.draftRelayAthleteIds.indexOf(athleteId);
    return idx === -1 ? null : idx + 1;
  }

  startRelayBuilder(): void {
    this.isBuildingRelay = true;
    this.draftRelayAthleteIds = [];
  }

  cancelRelayBuilder(): void {
    this.isBuildingRelay = false;
    this.draftRelayAthleteIds = [];
  }

  async toggleIndividualAthlete(athlete: SelectableAthlete): Promise<void> {
    if (this.getAssignedRelay(athlete.id!)) {
      return;
    }

    const status = this.getAthleteStatus(athlete.id!);
    if (athlete.isSelected && status !== null) {
      const statusText = status === 'running' ? 'racing' : 'stopped';
      const confirmed = await this.feedback.confirm(
        `${athlete.firstName} ${athlete.lastName} is currently ${statusText}. Remove them from the race?`,
        {
          title: 'Remove Athlete',
          confirmText: 'Remove',
          confirmClass: 'btn-danger',
        }
      );
      if (!confirmed) {
        return;
      }
    }

    if (!athlete.isSelected && this.raceService.timerCardCount >= MAX_TIMER_CARDS) {
      this.feedback.showToast(`Maximum of ${MAX_TIMER_CARDS} timer cards reached.`, 'warning');
      return;
    }

    athlete.isSelected = !athlete.isSelected;
    this.updateSelectedCount();
    this.syncRace();
    this.cdr.detectChanges();
  }

  toggleDraftRelayAthlete(athleteId: number): void {
    if (this.getAssignedRelay(athleteId)) {
      return;
    }

    const idx = this.draftRelayAthleteIds.indexOf(athleteId);
    if (idx !== -1) {
      this.draftRelayAthleteIds.splice(idx, 1);
      return;
    }

    const athlete = this.selectableAthletes.find(a => a.id === athleteId);
    if (athlete?.isSelected) {
      this.toggleIndividualAthlete(athlete);
      return;
    }

    this.draftRelayAthleteIds.push(athleteId);
  }

  private getNextAvailableRelayId(): number {
    const usedIds = new Set(this.relayTeams.map(team => team.id));
    for (const raceAthlete of this.raceService.raceAthletes) {
      if (raceAthlete.relayGroupId != null) {
        usedIds.add(raceAthlete.relayGroupId);
      }
    }
    let candidate = 1;
    while (usedIds.has(candidate)) {
      candidate++;
    }
    return candidate;
  }

  saveRelay(): void {
    if (this.draftRelayAthleteIds.length < 2) {
      return;
    }
    if (this.raceService.timerCardCount >= MAX_TIMER_CARDS) {
      this.feedback.showToast(`Maximum of ${MAX_TIMER_CARDS} timer cards reached.`, 'warning');
      return;
    }

    const newRelay = {
      id: this.getNextAvailableRelayId(),
      athleteIds: [...this.draftRelayAthleteIds]
    };
    this.relayTeams.push(newRelay);
    this.relayTeams.sort((a, b) => a.id - b.id);
    this.nextRelayId = this.getNextAvailableRelayId();

    const relayIdSet = new Set(newRelay.athleteIds);
    for (const athlete of this.selectableAthletes) {
      if (relayIdSet.has(athlete.id!)) {
        athlete.isSelected = true;
      }
    }

    this.isBuildingRelay = false;
    this.draftRelayAthleteIds = [];
    this.updateSelectedCount();
    this.syncRace();
  }

  async removeRelay(groupId: number): Promise<void> {
    const team = this.relayTeams.find(t => t.id === groupId);
    if (!team) {
      return;
    }

    const isRelayRunning = team.athleteIds.some(id => this.getAthleteStatus(id) === 'running');
    const isRelayStarted = team.athleteIds.some(id => this.getAthleteStatus(id) !== null);
    if (isRelayStarted) {
      const statusText = isRelayRunning ? 'currently racing' : 'stopped with recorded time';
      const confirmed = await this.feedback.confirm(
        `Relay ${groupId} is ${statusText}. Remove it from the race?`,
        {
          title: 'Remove Relay',
          confirmText: 'Remove',
          confirmClass: 'btn-danger',
        }
      );
      if (!confirmed) {
        return;
      }
    }

    const memberIds = new Set(team.athleteIds);
    this.relayTeams = this.relayTeams.filter(t => t.id !== groupId);
    this.nextRelayId = this.getNextAvailableRelayId();

    for (const athlete of this.selectableAthletes) {
      if (memberIds.has(athlete.id!)) {
        athlete.isSelected = false;
      }
    }

    this.updateSelectedCount();
    this.syncRace();
    this.cdr.detectChanges();
  }

  // Check how many athletes have been selected (individual + relay members)
  updateSelectedCount(): void {
    const selectedIds = new Set<number>();

    for (const team of this.relayTeams) {
      for (const id of team.athleteIds) {
        selectedIds.add(id);
      }
    }

    for (const athlete of this.selectableAthletes) {
      if (athlete.isSelected === true && athlete.id !== undefined) {
        selectedIds.add(athlete.id);
      }
    }

    this.selectedCount = selectedIds.size;
  }

  // Syncs the current individual and relay selections straight into RaceService
  private syncRace(): void {
    const selectedAthletes: SelectableAthlete[] = [];
    const relayAssignedIds = new Set<number>();

    for (const team of this.relayTeams) {
      team.athleteIds.forEach((athleteId, index) => {
        const athlete = this.selectableAthletes.find(a => a.id === athleteId);
        if (athlete) {
          relayAssignedIds.add(athleteId);
          selectedAthletes.push({
            ...athlete,
            isSelected: true,
            relayGroupId: team.id,
            relayLeg: index + 1,
            relayTotalLegs: team.athleteIds.length
          });
        }
      });
    }

    for (const athlete of this.selectableAthletes) {
      if (athlete.isSelected && !relayAssignedIds.has(athlete.id!)) {
        selectedAthletes.push({
          ...athlete,
          relayGroupId: undefined,
          relayLeg: undefined,
          relayTotalLegs: undefined
        });
      }
    }

    this.raceService.initializeRace(selectedAthletes);
  }

  // Deselects all athletes and resets the active race
  async onResetRace(): Promise<void> {
    const confirmed = await this.feedback.confirm(
      'Are you sure you want to reset the current race and deselect all athletes?',
      {
        title: 'Reset Race',
        confirmText: 'Reset Race',
        confirmClass: 'btn-danger',
      }
    );
    if (!confirmed) {
      return;
    }

    this.raceService.clearRace();
    this.relayTeams = [];
    this.draftRelayAthleteIds = [];
    this.isBuildingRelay = false;
    this.nextRelayId = 1;
    this.selectableAthletes.forEach(athlete => athlete.isSelected = false);
    this.updateSelectedCount();
    this.feedback.showToast('Race reset.', 'info');
    this.cdr.detectChanges();
  }

}
