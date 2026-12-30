import { ChangeDetectorRef, Component, effect, OnInit } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RaceService } from '../../services/race-service';
import { AthleteService } from '../../services/athlete-service';
import { AuthService } from '../../services/auth-service';
import { ServerStatusService } from '../../services/server-status-service';
import { OfflineSyncService } from '../../services/offline-sync-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';
import { Athlete } from '../../models/athlete';
import { PerformanceRecord, RaceRecord } from '../../models/race-record';
import { RaceSubmission } from '../../models/race-submission';
import { Team } from '../../models/team';
import { StopwatchPipe } from '../../pipes/stopwatch-pipe';
import {
  downloadRaceCsv,
  formatRaceSummaryText,
  formatStopwatch as formatStopwatchUtil
} from '../../utils/race-export';

type RaceSortField = 'date' | 'name' | 'participants';

interface DraftResultEntry {
  key: number;
  athleteId: number;
  firstName: string;
  lastName: string;
  totalTimeMillis: number;
  laps: number[];
  lapInputs: string[];
  invalidLaps: boolean[];
  lapsShowing: boolean;
  relayGroupId?: number;
  relayLeg?: number;
  relayTotalLegs?: number;
  isGuest?: boolean;
}

@Component({
  selector: 'app-race-list',
  imports: [DatePipe, FormsModule, StopwatchPipe, NgTemplateOutlet],
  templateUrl: './race-list.html',
  styleUrl: './race-list.css',
})
export class RaceList implements OnInit {
  races: RaceRecord[] = [];
  rosterAthletes: Athlete[] = [];
  isLoading: boolean = true;
  errorMessage: string | null = null;

  searchQuery: string = '';
  filterValue: string = 'ALL';
  sortField: RaceSortField = 'date';
  sortDirection: 'asc' | 'desc' = 'desc';

  expandedRaceIds = new Set<number>();
  expandedPerfIds = new Set<number>();

  // Add / Edit Race modal state
  isAddModalOpen: boolean = false;
  editingRaceId: number | null = null;
  isEditingDraft: boolean = true;
  isSavingRace: boolean = false;
  draftRaceName: string = '';
  draftStartTime: string = '';
  draftEntries: DraftResultEntry[] = [];
  saveErrorMessage: string | null = null;
  rosterLoadError: string | null = null;
  private nextDraftKey: number = 1;
  private nextRelayGroupId: number = 1;
  private nextGuestId: number = -1;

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

  constructor(
    private raceService: RaceService,
    private athleteService: AthleteService,
    public auth: AuthService,
    public serverStatus: ServerStatusService,
    public offlineSync: OfflineSyncService,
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
        this.loadRaces();
      } else {
        this.raceService.clearCache();
        this.races = [];
        this.rosterAthletes = [];
        this.isLoading = false;
        this.errorMessage = null;
        this.isAddModalOpen = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnInit(): void {}

  loadRaces(): void {
    const cached = this.raceService.cachedRaces;
    if (cached !== null) {
      this.races = cached;
      this.isLoading = false;
    } else {
      this.isLoading = true;
    }
    this.errorMessage = null;

    this.raceService.getRaces().subscribe({
      next: (raceList) => {
        this.races = raceList;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading races', err);
        this.isLoading = false;
        if (this.races.length === 0 && this.raceService.cachedRaces === null) {
          this.errorMessage = (typeof navigator !== 'undefined' && !navigator.onLine)
            ? "You're offline. Connect to the internet to load your races — quick timers still work on the Timer page!"
            : "Couldn't load your races right now. Please try again in a moment.";
        }
        this.cdr.detectChanges();
      },
    });
  }

  async onSyncPending(): Promise<void> {
    const synced = await this.offlineSync.syncPendingRaces(true);
    if (synced > 0) {
      this.loadRaces();
    }
  }

  private getCurrentLocalDateTimeForInput(): string {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  private buildDefaultRaceName(): string {
    const now = new Date();
    return `Race - ${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }

  private formatStopwatch(ms: number): string {
    return formatStopwatchUtil(ms);
  }

  private toDateTimeLocalInput(raw: string): string {
    if (!raw) {
      return this.getCurrentLocalDateTimeForInput();
    }
    return raw.length >= 16 ? raw.slice(0, 16) : this.getCurrentLocalDateTimeForInput();
  }

  openAddRaceModal(): void {
    this.isAddModalOpen = true;
    this.editingRaceId = null;
    this.isEditingDraft = true;
    this.isSavingRace = false;
    this.saveErrorMessage = null;
    this.rosterLoadError = null;
    this.draftRaceName = this.buildDefaultRaceName();
    this.draftStartTime = this.getCurrentLocalDateTimeForInput();
    this.draftEntries = [];
    this.nextDraftKey = 1;
    this.nextRelayGroupId = 1;
    this.nextGuestId = -1;

    this.loadRosterForModal();
  }

  openEditRaceModal(race: RaceRecord, event: Event): void {
    event.stopPropagation();
    this.isAddModalOpen = true;
    this.editingRaceId = race.id;
    this.isEditingDraft = true;
    this.isSavingRace = false;
    this.saveErrorMessage = null;
    this.rosterLoadError = null;
    this.draftRaceName = race.raceName;
    this.draftStartTime = this.toDateTimeLocalInput(race.startTime);
    this.nextDraftKey = 1;
    this.nextGuestId = -1;

    let maxRelayGroupId = 0;
    this.draftEntries = (race.performances ?? []).map((perf) => {
      if (perf.relayGroupId != null) {
        maxRelayGroupId = Math.max(maxRelayGroupId, perf.relayGroupId);
      }

      const laps = perf.laps && perf.laps.length > 0
        ? perf.laps.map((lap) => Math.round(lap))
        : [Math.round(perf.totalTimeMillis)];

      const isGuest = perf.athlete === null;
      const fullGuestName = isGuest ? (perf.guestName?.trim() || 'Guest') : '';
      const spaceIdx = fullGuestName.indexOf(' ');
      const firstName = isGuest
        ? (spaceIdx === -1 ? fullGuestName : fullGuestName.slice(0, spaceIdx))
        : perf.athlete!.firstName;
      const lastName = isGuest
        ? (spaceIdx === -1 ? '' : fullGuestName.slice(spaceIdx + 1).trim())
        : perf.athlete!.lastName;

      return {
        key: this.nextDraftKey++,
        athleteId: isGuest ? this.nextGuestId-- : perf.athlete!.id!,
        firstName,
        lastName,
        totalTimeMillis: laps.reduce((sum, lap) => sum + lap, 0),
        laps,
        lapInputs: laps.map((lap) => this.formatStopwatch(lap)),
        invalidLaps: laps.map(() => false),
        lapsShowing: false,
        relayGroupId: perf.relayGroupId ?? undefined,
        relayLeg: perf.relayLeg ?? undefined,
        relayTotalLegs: perf.relayTotalLegs ?? undefined,
        isGuest,
      };
    });
    this.nextRelayGroupId = maxRelayGroupId + 1;

    this.loadRosterForModal();
  }

  private loadRosterForModal(): void {
    this.athleteService.getAthletes().subscribe({
      next: (athletes) => {
        this.rosterAthletes = athletes;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading roster athletes', err);
        this.rosterLoadError = 'Could not load athletes from the roster.';
        this.cdr.detectChanges();
      },
    });
  }

  closeAddRaceModal(): void {
    if (this.isSavingRace) {
      return;
    }
    this.isAddModalOpen = false;
    this.editingRaceId = null;
    this.saveErrorMessage = null;
  }

  toggleEditDraft(): void {
    this.isEditingDraft = !this.isEditingDraft;
  }

  private pickNextUnusedAthlete(): Athlete | null {
    const usedIds = new Set(this.draftEntries.map((e) => e.athleteId));
    return this.rosterAthletes.find((a) => a.id !== undefined && !usedIds.has(a.id)) ?? null;
  }

  onAddDraftIndividual(): void {
    const athlete = this.pickNextUnusedAthlete();
    if (!athlete || athlete.id === undefined) {
      return;
    }

    this.isEditingDraft = true;
    this.draftEntries.push({
      key: this.nextDraftKey++,
      athleteId: athlete.id,
      firstName: athlete.firstName,
      lastName: athlete.lastName,
      totalTimeMillis: 0,
      laps: [0],
      lapInputs: ['00:00.00'],
      invalidLaps: [false],
      lapsShowing: false,
    });
  }

  onAddDraftRelay(): void {
    const usedIds = new Set(this.draftEntries.map((e) => e.athleteId));
    const available = this.rosterAthletes.filter((a) => a.id !== undefined && !usedIds.has(a.id));
    if (available.length < 2) {
      return;
    }

    const groupId = this.nextRelayGroupId++;
    const initialCount = Math.min(4, available.length);
    this.isEditingDraft = true;

    for (let i = 0; i < initialCount; i++) {
      const athlete = available[i];
      this.draftEntries.push({
        key: this.nextDraftKey++,
        athleteId: athlete.id!,
        firstName: athlete.firstName,
        lastName: athlete.lastName,
        totalTimeMillis: 0,
        laps: [0],
        lapInputs: ['00:00.00'],
        invalidLaps: [false],
        lapsShowing: false,
        relayGroupId: groupId,
        relayLeg: i + 1,
        relayTotalLegs: initialCount,
      });
    }
  }

  onAddLegToDraftRelay(groupId: number): void {
    const athlete = this.pickNextUnusedAthlete();
    if (!athlete || athlete.id === undefined) {
      return;
    }

    this.draftEntries.push({
      key: this.nextDraftKey++,
      athleteId: athlete.id,
      firstName: athlete.firstName,
      lastName: athlete.lastName,
      totalTimeMillis: 0,
      laps: [0],
      lapInputs: ['00:00.00'],
      invalidLaps: [false],
      lapsShowing: false,
      relayGroupId: groupId,
      relayLeg: 1,
      relayTotalLegs: 1,
    });
    this.renumberRelayGroup(groupId);
  }

  private renumberRelayGroup(groupId: number): void {
    const members = this.draftEntries
      .filter((item) => item.relayGroupId === groupId)
      .sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));

    members.forEach((member, idx) => {
      member.relayLeg = idx + 1;
      member.relayTotalLegs = members.length;
    });
  }

  get canAddDraftIndividual(): boolean {
    return this.pickNextUnusedAthlete() !== null;
  }

  get canAddDraftRelay(): boolean {
    const usedIds = new Set(this.draftEntries.map((e) => e.athleteId));
    return this.rosterAthletes.filter((a) => a.id !== undefined && !usedIds.has(a.id)).length >= 2;
  }

  get draftRelayGroups(): { groupId: number; entries: DraftResultEntry[]; totalTime: number }[] {
    const map = new Map<number, DraftResultEntry[]>();
    for (const entry of this.draftEntries) {
      if (entry.relayGroupId != null) {
        const list = map.get(entry.relayGroupId) ?? [];
        list.push(entry);
        map.set(entry.relayGroupId, list);
      }
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([groupId, members]) => {
        const sorted = [...members].sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));
        return {
          groupId,
          entries: sorted,
          totalTime: sorted.reduce((sum, entry) => sum + entry.totalTimeMillis, 0),
        };
      });
  }

  get draftIndividualEntries(): DraftResultEntry[] {
    return this.draftEntries.filter((entry) => entry.relayGroupId == null);
  }

  getAvailableAthletesForSwap(entry: DraftResultEntry): Athlete[] {
    const available = [...this.rosterAthletes].filter((athlete) => athlete.id !== undefined);
    if (!available.some((athlete) => athlete.id === entry.athleteId)) {
      available.unshift({
        id: entry.athleteId,
        firstName: entry.firstName,
        lastName: entry.lastName,
        team: null,
      });
    }
    return available;
  }

  getPerfDisplayName(perf: PerformanceRecord): string {
    if (perf.athlete) {
      return `${perf.athlete.firstName} ${perf.athlete.lastName}`.trim();
    }
    return perf.guestName?.trim() || 'Guest';
  }

  getDraftEntryFullName(entry: DraftResultEntry): string {
    return `${entry.firstName} ${entry.lastName}`.trim();
  }

  onRenameDraftEntry(entry: DraftResultEntry, value: string): void {
    const trimmed = value.trim();
    const spaceIdx = trimmed.indexOf(' ');
    if (spaceIdx === -1) {
      entry.firstName = trimmed;
      entry.lastName = '';
    } else {
      entry.firstName = trimmed.slice(0, spaceIdx);
      entry.lastName = trimmed.slice(spaceIdx + 1).trim();
    }
  }

  onSwapDraftAthlete(entry: DraftResultEntry, newAthleteIdValue: number | string): void {
    const newAthleteId = Number(newAthleteIdValue);
    if (newAthleteId === entry.athleteId) {
      return;
    }

    const otherEntry = this.draftEntries.find(
      (item) => item.key !== entry.key && item.athleteId === newAthleteId
    );
    const replacement = this.rosterAthletes.find((athlete) => athlete.id === newAthleteId);

    const prevId = entry.athleteId;
    const prevFirstName = entry.firstName;
    const prevLastName = entry.lastName;
    const prevIsGuest = entry.isGuest;

    if (otherEntry) {
      entry.athleteId = otherEntry.athleteId;
      entry.firstName = otherEntry.firstName;
      entry.lastName = otherEntry.lastName;
      entry.isGuest = otherEntry.isGuest;

      otherEntry.athleteId = prevId;
      otherEntry.firstName = prevFirstName;
      otherEntry.lastName = prevLastName;
      otherEntry.isGuest = prevIsGuest;
      return;
    }

    if (!replacement || replacement.id === undefined) {
      return;
    }

    entry.athleteId = replacement.id;
    entry.firstName = replacement.firstName;
    entry.lastName = replacement.lastName;
    entry.isGuest = false;
  }

  removeDraftEntry(entry: DraftResultEntry): void {
    const removedGroupId = entry.relayGroupId;
    this.draftEntries = this.draftEntries.filter((item) => item.key !== entry.key);
    if (removedGroupId != null) {
      this.renumberRelayGroup(removedGroupId);
    }
  }

  toggleDraftLaps(entry: DraftResultEntry): void {
    entry.lapsShowing = !entry.lapsShowing;
  }

  onAddLapToDraft(entry: DraftResultEntry): void {
    entry.laps.push(0);
    entry.lapInputs.push('00:00.00');
    entry.invalidLaps.push(false);
    entry.totalTimeMillis = entry.laps.reduce((sum, lap) => sum + lap, 0);
  }

  onRemoveLapFromDraft(entry: DraftResultEntry, index: number): void {
    if (entry.laps.length <= 1) {
      return;
    }
    entry.laps.splice(index, 1);
    entry.lapInputs.splice(index, 1);
    entry.invalidLaps.splice(index, 1);
    entry.totalTimeMillis = entry.laps.reduce((sum, lap) => sum + lap, 0);
  }

  private parseStopwatch(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }

    const parts = trimmed.split(':');
    if (parts.length > 3) {
      return null;
    }

    const secPart = parts[parts.length - 1];
    if (!/^\d+(\.\d{1,3})?$/.test(secPart)) {
      return null;
    }

    const [secStr, fracStr = ''] = secPart.split('.');
    const seconds = Number(secStr);
    const millis = fracStr ? Number(fracStr.padEnd(3, '0')) : 0;

    let minutes = 0;
    let hours = 0;

    if (parts.length >= 2) {
      const minStr = parts[parts.length - 2];
      if (!/^\d+$/.test(minStr)) {
        return null;
      }
      minutes = Number(minStr);
    }

    if (parts.length === 3) {
      const hourStr = parts[0];
      if (!/^\d+$/.test(hourStr)) {
        return null;
      }
      hours = Number(hourStr);
    }

    return ((hours * 3600) + (minutes * 60) + seconds) * 1000 + millis;
  }

  get hasInvalidDraftTimes(): boolean {
    return this.draftEntries.some((entry) => entry.invalidLaps.some(Boolean));
  }

  onDraftLapInputChanged(entry: DraftResultEntry, index: number, value: string): void {
    entry.lapInputs[index] = value;
    const parsed = this.parseStopwatch(value);

    if (parsed === null) {
      entry.invalidLaps[index] = true;
      return;
    }

    entry.invalidLaps[index] = false;
    entry.laps[index] = parsed;
    entry.totalTimeMillis = entry.laps.reduce((sum, lap) => sum + lap, 0);
  }

  onSaveDraftRace(): void {
    const trimmedName = this.draftRaceName.trim();
    if (!trimmedName || !this.draftStartTime || this.draftEntries.length === 0 || this.isSavingRace || this.hasInvalidDraftTimes) {
      return;
    }

    const normalizedStartTime = this.draftStartTime.length === 16
      ? `${this.draftStartTime}:00`
      : this.draftStartTime;

    const submission: RaceSubmission = {
      raceName: trimmedName,
      startTime: normalizedStartTime,
      performances: this.draftEntries.map((entry) => {
        const isGuest = Boolean(entry.isGuest) || entry.athleteId < 0;
        return {
          athleteId: isGuest ? null : entry.athleteId,
          guestName: isGuest ? (this.getDraftEntryFullName(entry) || 'Guest') : null,
          laps: entry.laps,
          totalTimeMillis: entry.totalTimeMillis,
          relayGroupId: entry.relayGroupId,
          relayLeg: entry.relayLeg,
          relayTotalLegs: entry.relayTotalLegs,
        };
      }),
    };

    this.isSavingRace = true;
    this.saveErrorMessage = null;

    const request$ = this.editingRaceId !== null
      ? this.raceService.updateRace(this.editingRaceId, submission)
      : this.raceService.submitResults(submission);

    request$.subscribe({
      next: () => {
        const wasEditing = this.editingRaceId !== null;
        this.isSavingRace = false;
        this.isAddModalOpen = false;
        this.editingRaceId = null;
        this.feedback.showToast(
          wasEditing ? `Race "${trimmedName}" updated!` : `Race "${trimmedName}" added!`,
          'success'
        );
        this.loadRaces();
      },
      error: (err) => {
        console.error('Error saving race', err);
        this.isSavingRace = false;
        this.saveErrorMessage = (typeof navigator !== 'undefined' && !navigator.onLine)
          ? "You're offline. Connect to the internet to save changes to this race."
          : "Couldn't save race right now. Please try again in a moment.";
        this.cdr.detectChanges();
      },
    });
  }

  get availableTeams(): Team[] {
    const byId = new Map<number, Team>();
    for (const race of this.races) {
      for (const perf of race.performances ?? []) {
        if (perf.athlete?.team?.id != null && !byId.has(perf.athlete.team.id)) {
          byId.set(perf.athlete.team.id, perf.athlete.team);
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  get filteredAndSortedRaces(): RaceRecord[] {
    const query = this.searchQuery.trim().toLowerCase();

    const filtered = this.races.filter((race) => {
      const perfs = race.performances ?? [];
      const hasRelay = perfs.some((p) => p.relayGroupId != null);
      const hasIndividual = perfs.some((p) => p.relayGroupId == null);

      if (this.filterValue === 'RELAYS' && !hasRelay) return false;
      if (this.filterValue === 'INDIVIDUALS' && !hasIndividual) return false;
      if (this.filterValue === 'NO_TEAM' && !perfs.some((p) => !p.athlete || p.athlete.team === null)) return false;
      if (this.filterValue.startsWith('TEAM:')) {
        const teamId = this.filterValue.slice(5);
        if (!perfs.some((p) => p.athlete?.team?.id != null && String(p.athlete.team.id) === teamId)) {
          return false;
        }
      }

      if (query) {
        const nameMatch = race.raceName.toLowerCase().includes(query);
        const athleteMatch = perfs.some((p) =>
          this.getPerfDisplayName(p).toLowerCase().includes(query)
        );
        if (!nameMatch && !athleteMatch) return false;
      }

      return true;
    });

    const mult = this.sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (this.sortField) {
        case 'name':
          return a.raceName.localeCompare(b.raceName, undefined, { sensitivity: 'base' }) * mult;
        case 'participants':
          return ((a.performances?.length ?? 0) - (b.performances?.length ?? 0)) * mult;
        case 'date':
        default:
          return (new Date(a.startTime).getTime() - new Date(b.startTime).getTime()) * mult;
      }
    });
  }

  toggleSortDirection(): void {
    this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
  }

  toggleRace(raceId: number): void {
    if (this.expandedRaceIds.has(raceId)) {
      this.expandedRaceIds.delete(raceId);
    } else {
      this.expandedRaceIds.add(raceId);
    }
  }

  isRaceExpanded(raceId: number): boolean {
    return this.expandedRaceIds.has(raceId);
  }

  togglePerfLaps(perfId: number): void {
    if (this.expandedPerfIds.has(perfId)) {
      this.expandedPerfIds.delete(perfId);
    } else {
      this.expandedPerfIds.add(perfId);
    }
  }

  isPerfExpanded(perfId: number): boolean {
    return this.expandedPerfIds.has(perfId);
  }

  raceHasRelay(race: RaceRecord): boolean {
    return (race.performances ?? []).some((p) => p.relayGroupId != null);
  }

  getRelayGroups(race: RaceRecord): { groupId: number; entries: PerformanceRecord[]; totalTime: number }[] {
    const map = new Map<number, PerformanceRecord[]>();
    for (const perf of race.performances ?? []) {
      if (perf.relayGroupId != null) {
        const list = map.get(perf.relayGroupId) ?? [];
        list.push(perf);
        map.set(perf.relayGroupId, list);
      }
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([groupId, entries]) => {
        const sorted = [...entries].sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));
        return {
          groupId,
          entries: sorted,
          totalTime: sorted.reduce((sum, p) => sum + p.totalTimeMillis, 0),
        };
      });
  }

  getIndividualPerformances(race: RaceRecord): PerformanceRecord[] {
    return (race.performances ?? [])
      .filter((p) => p.relayGroupId == null)
      .sort((a, b) => a.totalTimeMillis - b.totalTimeMillis);
  }

  getRelayBadgeClass(groupId: number): string {
    return this.relayBadgeClasses[(groupId - 1) % this.relayBadgeClasses.length];
  }

  getRelayBorderColor(groupId: number): string {
    return this.relayBorderColors[(groupId - 1) % this.relayBorderColors.length];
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

  getCumulativeLapTime(laps: number[], index: number): number {
    let total = 0;
    for (let i = 0; i <= index; i++) {
      total += laps[i];
    }
    return total;
  }

  private toExportableRace(race: RaceRecord) {
    return {
      raceName: race.raceName,
      startTime: race.startTime,
      entries: (race.performances ?? []).map(perf => {
        const fullName = this.getPerfDisplayName(perf);
        const spaceIdx = fullName.indexOf(' ');
        return {
          firstName: perf.athlete ? perf.athlete.firstName : (spaceIdx === -1 ? fullName : fullName.slice(0, spaceIdx)),
          lastName: perf.athlete ? perf.athlete.lastName : (spaceIdx === -1 ? '' : fullName.slice(spaceIdx + 1).trim()),
          teamName: perf.athlete?.team?.name ?? (perf.athlete ? null : 'Guest'),
          totalTimeMillis: perf.totalTimeMillis,
          laps: perf.laps ?? [],
          relayGroupId: perf.relayGroupId,
          relayLeg: perf.relayLeg,
          relayTotalLegs: perf.relayTotalLegs,
        };
      }),
    };
  }

  onExportRaceCsv(race: RaceRecord, event: Event): void {
    event.stopPropagation();
    const filename = downloadRaceCsv(this.toExportableRace(race));
    this.feedback.showToast(`Exported ${filename}`, 'success');
  }

  async onCopyRaceResults(race: RaceRecord, event: Event): Promise<void> {
    event.stopPropagation();
    const text = formatRaceSummaryText(this.toExportableRace(race));

    try {
      await navigator.clipboard.writeText(text);
      this.feedback.showToast('Race results copied!', 'success');
    } catch {
      this.feedback.showToast('Could not copy results on this browser.', 'danger');
    }
  }

  async onDeleteRace(race: RaceRecord, event: Event): Promise<void> {
    event.stopPropagation();
    const confirmed = await this.feedback.confirm(
      `Delete race "${race.raceName}"? This cannot be undone.`,
      {
        title: 'Delete Race',
        confirmText: 'Delete',
        confirmClass: 'btn-danger',
      }
    );
    if (!confirmed) {
      return;
    }

    this.raceService.deleteRaceById(race.id).subscribe({
      next: () => {
        this.expandedRaceIds.delete(race.id);
        this.feedback.showToast(`Race "${race.raceName}" deleted.`, 'info');
        this.loadRaces();
      },
      error: (err) => {
        console.error('Error deleting race', err);
        this.feedback.showToast('Failed to delete race.', 'danger');
      },
    });
  }
}
