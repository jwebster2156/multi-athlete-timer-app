import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RaceService } from '../../services/race-service';
import { AthleteService } from '../../services/athlete-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';
import { Athlete } from '../../models/athlete';
import { PerformanceRecord, RaceRecord } from '../../models/race-record';
import { RaceSubmission } from '../../models/race-submission';
import { Team } from '../../models/team';
import { StopwatchPipe } from '../../pipes/stopwatch-pipe';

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
    private feedback: UiFeedbackService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadRaces();
  }

  loadRaces(): void {
    this.isLoading = true;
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
        this.errorMessage = 'Failed to load races. Make sure the backend server is running.';
        this.cdr.detectChanges();
      },
    });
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
    const safe = Math.max(0, Math.round(ms));
    const hundredths = Math.floor((safe % 1000) / 10);
    const seconds = Math.floor((safe / 1000) % 60);
    const minutes = Math.floor((safe / (1000 * 60)) % 60);
    const hours = Math.floor(safe / (1000 * 60 * 60));

    const m = minutes.toString().padStart(2, '0');
    const s = seconds.toString().padStart(2, '0');
    const cs = hundredths.toString().padStart(2, '0');

    if (hours >= 1) {
      return `${hours.toString().padStart(2, '0')}:${m}:${s}.${cs}`;
    }
    return `${m}:${s}.${cs}`;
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

    let maxRelayGroupId = 0;
    this.draftEntries = (race.performances ?? []).map((perf) => {
      if (perf.relayGroupId != null) {
        maxRelayGroupId = Math.max(maxRelayGroupId, perf.relayGroupId);
      }

      const laps = perf.laps && perf.laps.length > 0
        ? perf.laps.map((lap) => Math.round(lap))
        : [Math.round(perf.totalTimeMillis)];

      return {
        key: this.nextDraftKey++,
        athleteId: perf.athlete.id!,
        firstName: perf.athlete.firstName,
        lastName: perf.athlete.lastName,
        totalTimeMillis: laps.reduce((sum, lap) => sum + lap, 0),
        laps,
        lapInputs: laps.map((lap) => this.formatStopwatch(lap)),
        invalidLaps: laps.map(() => false),
        lapsShowing: false,
        relayGroupId: perf.relayGroupId ?? undefined,
        relayLeg: perf.relayLeg ?? undefined,
        relayTotalLegs: perf.relayTotalLegs ?? undefined,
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

    if (otherEntry) {
      entry.athleteId = otherEntry.athleteId;
      entry.firstName = otherEntry.firstName;
      entry.lastName = otherEntry.lastName;

      otherEntry.athleteId = prevId;
      otherEntry.firstName = prevFirstName;
      otherEntry.lastName = prevLastName;
      return;
    }

    if (!replacement || replacement.id === undefined) {
      return;
    }

    entry.athleteId = replacement.id;
    entry.firstName = replacement.firstName;
    entry.lastName = replacement.lastName;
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
      performances: this.draftEntries.map((entry) => ({
        athleteId: entry.athleteId,
        laps: entry.laps,
        totalTimeMillis: entry.totalTimeMillis,
        relayGroupId: entry.relayGroupId,
        relayLeg: entry.relayLeg,
        relayTotalLegs: entry.relayTotalLegs,
      })),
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
        this.saveErrorMessage = 'Failed to save race. Make sure the backend server is running and try again.';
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
      if (this.filterValue === 'NO_TEAM' && !perfs.some((p) => p.athlete?.team === null)) return false;
      if (this.filterValue.startsWith('TEAM:')) {
        const teamId = this.filterValue.slice(5);
        if (!perfs.some((p) => p.athlete?.team?.id != null && String(p.athlete.team.id) === teamId)) {
          return false;
        }
      }

      if (query) {
        const nameMatch = race.raceName.toLowerCase().includes(query);
        const athleteMatch = perfs.some((p) =>
          `${p.athlete?.firstName ?? ''} ${p.athlete?.lastName ?? ''}`.toLowerCase().includes(query)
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

  private csvEscape(value: string): string {
    if (/[",\n\r]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private formatRaceDateShort(raw: string): string {
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return raw;
    }
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  private slugifyFilename(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'race-results';
  }

  onExportRaceCsv(race: RaceRecord, event: Event): void {
    event.stopPropagation();

    const relayGroups = this.getRelayGroups(race);
    const individuals = this.getIndividualPerformances(race);
    const allPerfs = [
      ...relayGroups.flatMap(g => g.entries),
      ...individuals,
    ];
    const maxLaps = allPerfs.reduce((max, p) => Math.max(max, p.laps?.length ?? 0), 0);

    const headers = [
      'Race Name',
      'Date',
      'Type',
      'Leg',
      'Athlete',
      'Team',
      'Total Time',
      'Relay Total',
    ];
    for (let i = 1; i <= maxLaps; i++) {
      headers.push(`Lap ${i}`);
    }

    const formattedDate = this.formatRaceDateShort(race.startTime);
    const rows: string[][] = [headers];

    for (const group of relayGroups) {
      const relayTotal = this.formatStopwatch(group.totalTime);
      for (const perf of group.entries) {
        const row = [
          race.raceName,
          formattedDate,
          `Relay ${group.groupId}`,
          `${perf.relayLeg ?? ''} of ${perf.relayTotalLegs ?? group.entries.length}`,
          `${perf.athlete.firstName} ${perf.athlete.lastName}`,
          perf.athlete.team ? perf.athlete.team.name : 'No Team',
          this.formatStopwatch(perf.totalTimeMillis),
          relayTotal,
        ];
        for (let i = 0; i < maxLaps; i++) {
          row.push(perf.laps?.[i] !== undefined ? this.formatStopwatch(perf.laps[i]) : '');
        }
        rows.push(row);
      }
    }

    for (const perf of individuals) {
      const row = [
        race.raceName,
        formattedDate,
        'Individual',
        '',
        `${perf.athlete.firstName} ${perf.athlete.lastName}`,
        perf.athlete.team ? perf.athlete.team.name : 'No Team',
        this.formatStopwatch(perf.totalTimeMillis),
        '',
      ];
      for (let i = 0; i < maxLaps; i++) {
        row.push(perf.laps?.[i] !== undefined ? this.formatStopwatch(perf.laps[i]) : '');
      }
      rows.push(row);
    }

    const csvContent = rows
      .map(row => row.map(cell => this.csvEscape(cell)).join(','))
      .join('\r\n');

    const dateStamp = race.startTime ? race.startTime.slice(0, 10) : 'results';
    const filename = `${this.slugifyFilename(race.raceName)}-${dateStamp}.csv`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    this.feedback.showToast(`Exported ${filename}`, 'success');
  }

  async onCopyRaceResults(race: RaceRecord, event: Event): Promise<void> {
    event.stopPropagation();

    const lines: string[] = [
      `${race.raceName} (${this.formatRaceDateShort(race.startTime)})`,
    ];

    const relayGroups = this.getRelayGroups(race);
    const individuals = this.getIndividualPerformances(race);

    for (const group of relayGroups) {
      lines.push('');
      lines.push(`Relay ${group.groupId} — ${this.formatStopwatch(group.totalTime)}`);
      for (const perf of group.entries) {
        const name = `${perf.athlete.firstName} ${perf.athlete.lastName}`;
        const total = this.formatStopwatch(perf.totalTimeMillis);
        const splits = (perf.laps?.length ?? 0) > 1
          ? ` (${perf.laps.map(l => this.formatStopwatch(l)).join(', ')})`
          : '';
        lines.push(`  #${perf.relayLeg} ${name}: ${total}${splits}`);
      }
    }

    if (individuals.length > 0) {
      lines.push('');
      for (const perf of individuals) {
        const name = `${perf.athlete.firstName} ${perf.athlete.lastName}`;
        const team = perf.athlete.team ? ` [${perf.athlete.team.name}]` : '';
        const total = this.formatStopwatch(perf.totalTimeMillis);
        const splits = (perf.laps?.length ?? 0) > 1
          ? ` (${perf.laps.map(l => this.formatStopwatch(l)).join(', ')})`
          : '';
        lines.push(`${name}${team}: ${total}${splits}`);
      }
    }

    const text = lines.join('\n');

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
