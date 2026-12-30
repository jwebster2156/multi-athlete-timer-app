import { HttpClient } from '@angular/common/http';
import { Injectable, NgZone } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { RaceSubmission } from '../models/race-submission';
import { RaceRecord } from '../models/race-record';
import { SelectableAthlete } from '../models/selectable-athlete';
import { RaceAthlete } from '../models/race-athlete';
import { environment } from '../../environments/environment';

const RACE_STORAGE_KEY = 'active_race_state_v1';
export const MAX_TIMER_CARDS = 50;

@Injectable({
  providedIn: 'root',
})
export class RaceService {

  raceAthletes: RaceAthlete[] = [];
  cachedRaces: RaceRecord[] | null = null;

  clearCache(): void {
    this.cachedRaces = null;
  }

  masterRunningTime: number = 0;
  isMasterRunning: boolean = false;
  masterStartTimestamp: number | null = null;
  raceStartTimeIso: string | null = null;

  private saveState(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      const payload = {
        raceAthletes: this.raceAthletes,
        masterRunningTime: this.masterRunningTime,
        isMasterRunning: this.isMasterRunning,
        masterStartTimestamp: this.masterStartTimestamp,
        raceStartTimeIso: this.raceStartTimeIso,
      };
      localStorage.setItem(RACE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  private loadState(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      const raw = localStorage.getItem(RACE_STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.raceAthletes)) {
        this.raceAthletes = parsed.raceAthletes;
        this.masterRunningTime = Number(parsed.masterRunningTime) || 0;
        this.isMasterRunning = Boolean(parsed.isMasterRunning);
        this.masterStartTimestamp = parsed.masterStartTimestamp ?? null;
        this.raceStartTimeIso = parsed.raceStartTimeIso ?? null;
        this.updateTimes();
      }
    } catch {
      // Ignore invalid persisted state
    }
  }

  private formatLocalDateTime(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  private captureRaceStartTimeIfUnset(now: number): void {
    if (!this.raceStartTimeIso) {
      this.raceStartTimeIso = this.formatLocalDateTime(new Date(now));
    }
  }

  get hasRunningTimer(): boolean {
    return this.isMasterRunning || this.raceAthletes.some(athlete => athlete.isRunning);
  }

  get timerCardCount(): number {
    const relayGroups = new Set<number>();
    let individuals = 0;
    for (const athlete of this.raceAthletes) {
      if (athlete.relayGroupId != null) {
        relayGroups.add(athlete.relayGroupId);
      } else {
        individuals++;
      }
    }
    return individuals + relayGroups.size;
  }

  get hasAnyStarted(): boolean {
    return this.isMasterRunning ||
      this.masterRunningTime > 0 ||
      this.raceAthletes.some(athlete => athlete.hasStarted || athlete.runningTime > 0);
  }

  private isEligibleForStartAll(athlete: RaceAthlete): boolean {
    if (athlete.isRunning || athlete.handedOff) {
      return false;
    }
    return !athlete.relayGroupId || athlete.hasStarted || athlete.relayLeg === 1;
  }

  get canStartAll(): boolean {
    return this.raceAthletes.some(athlete => this.isEligibleForStartAll(athlete));
  }
  
  private apiUrl: string = `${environment.apiBaseUrl}/races`;

  constructor(
    private http: HttpClient
  ) {
    this.loadState();
  }

  // Receive selectedAthletes from race-setup component and sync them with raceAthletes,
  // preserving live timer state for athletes already in the race
  initializeRace(selectedAthletes: SelectableAthlete[]): void {
    const existingById = new Map(this.raceAthletes.map(athlete => [athlete.id, athlete]));

    const synced = selectedAthletes.map(athlete => {
      const existing = existingById.get(athlete.id!);
      if (existing) {
        return {
          ...existing,
          firstName: athlete.firstName,
          lastName: athlete.lastName,
          team: athlete.team,
          relayGroupId: athlete.relayGroupId,
          relayLeg: athlete.relayLeg,
          relayTotalLegs: athlete.relayTotalLegs
        };
      }

      return {
        id: athlete.id!,
        firstName: athlete.firstName,
        lastName: athlete.lastName,
        team: athlete.team,
        isRunning: false,
        hasStarted: false,
        runningTime: 0,
        currLapTime: 0,
        lastLapTime: null,
        lapCount: 0,
        laps: [],
        lapsShowing: false,
        relayGroupId: athlete.relayGroupId,
        relayLeg: athlete.relayLeg,
        relayTotalLegs: athlete.relayTotalLegs
      };
    });

    const existingQuickTimers = this.raceAthletes.filter(athlete => athlete.isQuickTimer);

    // Keep individuals above relays by default, preserving relay leg order inside each relay
    const sortedRoster = synced.sort((a, b) => {
      const groupA = a.relayGroupId ?? 0;
      const groupB = b.relayGroupId ?? 0;
      if (groupA !== groupB) {
        return groupA - groupB;
      }
      return (a.relayLeg ?? 0) - (b.relayLeg ?? 0);
    });

    this.raceAthletes = [...sortedRoster, ...existingQuickTimers];

    if (this.isMasterRunning && !this.raceAthletes.some(a => a.isRunning)) {
      const now = Date.now();
      this.masterRunningTime = now - (this.masterStartTimestamp || now);
      this.isMasterRunning = false;
    }

    console.log("Initialized/updated race with athletes:", this.raceAthletes);
    this.saveState();
  }

  private getNextQuickId(): number {
    let minId = 0;
    for (const athlete of this.raceAthletes) {
      if (athlete.id < minId) {
        minId = athlete.id;
      }
    }
    return minId - 1;
  }

  private getNextRelayGroupId(): number {
    const used = new Set(
      this.raceAthletes
        .map(athlete => athlete.relayGroupId)
        .filter((id): id is number => id !== undefined && id !== null)
    );
    let candidate = 1;
    while (used.has(candidate)) {
      candidate++;
    }
    return candidate;
  }

  addQuickTimer(): RaceAthlete {
    const usedNames = new Set(
      this.raceAthletes
        .filter(a => a.isQuickTimer && !a.relayGroupId)
        .map(a => `${a.firstName} ${a.lastName}`.trim().toLowerCase())
    );
    let num = 1;
    while (usedNames.has(`athlete ${num}`)) {
      num++;
    }

    const quick: RaceAthlete = {
      id: this.getNextQuickId(),
      firstName: `Athlete ${num}`,
      lastName: '',
      team: null,
      isRunning: false,
      hasStarted: false,
      runningTime: 0,
      currLapTime: 0,
      lastLapTime: null,
      lapCount: 0,
      laps: [],
      lapsShowing: false,
      isQuickTimer: true,
    };

    // Place new individual quick timer with individuals (before relays)
    const firstRelayIndex = this.raceAthletes.findIndex(a => Boolean(a.relayGroupId));
    if (firstRelayIndex === -1) {
      this.raceAthletes = [...this.raceAthletes, quick];
    } else {
      const copy = [...this.raceAthletes];
      copy.splice(firstRelayIndex, 0, quick);
      this.raceAthletes = copy;
    }

    this.saveState();
    return quick;
  }

  addQuickRelay(legCount: number = 4): number {
    const groupId = this.getNextRelayGroupId();
    let nextId = this.getNextQuickId();
    const members: RaceAthlete[] = [];

    for (let leg = 1; leg <= legCount; leg++) {
      members.push({
        id: nextId--,
        firstName: `Runner ${leg}`,
        lastName: '',
        team: null,
        isRunning: false,
        hasStarted: false,
        runningTime: 0,
        currLapTime: 0,
        lastLapTime: null,
        lapCount: 0,
        laps: [],
        lapsShowing: false,
        relayGroupId: groupId,
        relayLeg: leg,
        relayTotalLegs: legCount,
        isQuickTimer: true,
      });
    }

    this.raceAthletes = [...this.raceAthletes, ...members];
    this.saveState();
    return groupId;
  }

  renameAthlete(id: number, fullName: string): void {
    const trimmed = fullName.trim();
    if (!trimmed) {
      return;
    }
    const athlete = this.raceAthletes.find(a => a.id === id);
    if (!athlete) {
      return;
    }

    const spaceIdx = trimmed.indexOf(' ');
    if (spaceIdx === -1) {
      athlete.firstName = trimmed;
      athlete.lastName = '';
    } else {
      athlete.firstName = trimmed.slice(0, spaceIdx);
      athlete.lastName = trimmed.slice(spaceIdx + 1).trim();
    }
    this.saveState();
  }

  private syncMasterTimerAfterRemoval(): void {
    const now = Date.now();
    if (this.raceAthletes.length === 0) {
      this.masterRunningTime = 0;
      this.isMasterRunning = false;
      this.masterStartTimestamp = null;
      this.raceStartTimeIso = null;
      return;
    }

    if (this.isMasterRunning && !this.raceAthletes.some(a => a.isRunning)) {
      this.masterRunningTime = now - (this.masterStartTimestamp || now);
      this.isMasterRunning = false;
    }
  }

  removeAthlete(id: number): boolean {
    const target = this.raceAthletes.find(a => a.id === id && !a.relayGroupId);
    if (!target) {
      return false;
    }
    this.raceAthletes = this.raceAthletes.filter(a => a.id !== id);
    this.syncMasterTimerAfterRemoval();
    this.saveState();
    return true;
  }

  removeRelay(groupId: number): boolean {
    const members = this.raceAthletes.filter(a => a.relayGroupId === groupId);
    if (members.length === 0) {
      return false;
    }
    this.raceAthletes = this.raceAthletes.filter(a => a.relayGroupId !== groupId);
    this.syncMasterTimerAfterRemoval();
    this.saveState();
    return true;
  }

  // Resets all timers and clears the selected athletes from the active race
  clearRace(): void {
    this.resetAll();
    this.raceAthletes = [];
    this.saveState();
    console.log("Cleared race and deselected all athletes");
  }

  // Starts the timer for a single athlete (when an individual athlete's start button is pressed)
  startAthlete(id: number): void {
    const now = Date.now();
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete && !athlete.isRunning) {
      if (!this.isMasterRunning) {
        this.masterStartTimestamp = now - this.masterRunningTime;
        this.isMasterRunning = true;
        this.captureRaceStartTimeIfUnset(now);
        console.log("Master timer started")
      }

      if (!athlete.hasStarted) {
        athlete.hasStarted = true;
        athlete.lapCount = 1;
      } 

      athlete.startTimestamp = now - athlete.runningTime;
      athlete.lapStartTimestamp = now - athlete.currLapTime;
      athlete.isRunning = true;
      this.saveState();
      
      console.log("Timer started for athlete:", athlete)
    }
  }

  // Starts all individual athletes and the current active leg of each relay (including paused or completed anchor legs)
  startAll(): void {
    const now = Date.now();
    const toStart = this.raceAthletes.filter(athlete =>
      athlete && this.isEligibleForStartAll(athlete)
    );

    if (toStart.length === 0) {
      return;
    }

    if (!this.isMasterRunning) {
      this.masterStartTimestamp = now - this.masterRunningTime;
      this.isMasterRunning = true;
      this.captureRaceStartTimeIfUnset(now);
      console.log("Master timer started")
    }

    toStart.forEach(athlete => {
      if (!athlete.hasStarted) {
        athlete.hasStarted = true;
        athlete.lapCount = 1;
      }

      athlete.startTimestamp = now - athlete.runningTime;
      athlete.lapStartTimestamp = now - athlete.currLapTime;
      athlete.isRunning = true;

      console.log("Timer started for athlete:", athlete)
    });
    this.saveState();
  }

  getNextRelayLeg(athlete: RaceAthlete): RaceAthlete | null {
    if (!athlete.relayGroupId || !athlete.relayLeg) {
      return null;
    }

    return this.raceAthletes.find(
      a => a.relayGroupId === athlete.relayGroupId && a.relayLeg === athlete.relayLeg! + 1
    ) ?? null;
  }

  // Stops the active relay leg and starts the next leg at the exact same timestamp
  handoffAthlete(id: number): void {
    const now = Date.now();
    const athlete = this.raceAthletes.find(a => a.id === id);

    if (!athlete || !athlete.isRunning) {
      return;
    }

    const nextLeg = this.getNextRelayLeg(athlete);
    if (!nextLeg) {
      return;
    }

    athlete.runningTime = now - (athlete.startTimestamp || now);
    athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
    athlete.lastLapTime = athlete.currLapTime;
    athlete.isRunning = false;
    athlete.handedOff = true;

    if (!nextLeg.isRunning) {
      if (!nextLeg.hasStarted) {
        nextLeg.hasStarted = true;
        nextLeg.lapCount = 1;
      }
      nextLeg.startTimestamp = now - nextLeg.runningTime;
      nextLeg.lapStartTimestamp = now - nextLeg.currLapTime;
      nextLeg.isRunning = true;
    }

    console.log("Relay handoff:", athlete, "->", nextLeg);
    this.saveState();
  }

  // Stops the timer for a single athlete (when an individual athlete's stop button is pressed)
  stopAthlete(id: number): void {
    const now = Date.now();
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete && athlete.isRunning) {
      athlete.runningTime = now - (athlete.startTimestamp || now);
      athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
      athlete.isRunning = false;
      console.log("Timer stopped for athlete:", athlete)

      const anyStillRunning = this.raceAthletes.some(a => a.isRunning);
      if (!anyStillRunning && this.isMasterRunning) {
        this.masterRunningTime = now - (this.masterStartTimestamp || now);
        this.isMasterRunning = false;
        console.log("Master timer stopped (no athletes running)")
      }
      this.saveState();
    }

  }

  // Stops all athletes
  stopAll(): void {
    const now = Date.now();
    if (this.isMasterRunning) {
      this.masterRunningTime = now - (this.masterStartTimestamp || now);
      this.isMasterRunning = false;
      console.log("Master timer stopped")
    }

    this.raceAthletes.forEach(athlete => {
      if (athlete && athlete.isRunning) {
        athlete.runningTime = now - (athlete.startTimestamp || now);
        athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
        athlete.isRunning = false;
        console.log("Timer stopped for athlete:", athlete)
      }
    })
    this.saveState();
  }

  lapAthlete(id: number): void {
    const now = Date.now();
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete && athlete.isRunning) {
      const completedLap = now - (athlete.lapStartTimestamp || now);
      athlete.lastLapTime = completedLap;
      athlete.laps.push(completedLap);
      athlete.currLapTime = 0;
      athlete.lapCount++;
      athlete.lapStartTimestamp = now;
      this.saveState();
    }
  }

  lapAll(): void {
    const now = Date.now();

    this.raceAthletes.forEach(athlete => {
      if (athlete && athlete.isRunning) {
        const completedLap = now - (athlete.lapStartTimestamp || now);
        athlete.lastLapTime = completedLap;
        athlete.laps.push(completedLap);
        athlete.currLapTime = 0;
        athlete.lapCount++;
        athlete.lapStartTimestamp = now;
      }
    })
    this.saveState();
  }

  toggleLaps(id: number): void {
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete) {
      athlete.lapsShowing = !athlete.lapsShowing;
      this.saveState();
    }
  }

  stopRelay(groupId: number): void {
    const now = Date.now();
    this.raceAthletes
      .filter(athlete => athlete.relayGroupId === groupId && athlete.isRunning)
      .forEach(athlete => {
        athlete.runningTime = now - (athlete.startTimestamp || now);
        athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
        athlete.isRunning = false;
      });

    if (this.isMasterRunning && !this.raceAthletes.some(a => a.isRunning)) {
      this.masterRunningTime = now - (this.masterStartTimestamp || now);
      this.isMasterRunning = false;
    }
    this.saveState();
  }

  reorderTimerCards(orderedKeys: string[]): void {
    const blocks = new Map<string, RaceAthlete[]>();

    for (const athlete of this.raceAthletes) {
      const key = athlete.relayGroupId ? `relay-${athlete.relayGroupId}` : `ind-${athlete.id}`;
      const list = blocks.get(key) ?? [];
      list.push(athlete);
      blocks.set(key, list);
    }

    const nextAthletes: RaceAthlete[] = [];
    for (const key of orderedKeys) {
      const members = blocks.get(key);
      if (members) {
        nextAthletes.push(...members);
        blocks.delete(key);
      }
    }

    // Append any remaining athletes just in case
    for (const members of blocks.values()) {
      nextAthletes.push(...members);
    }

    this.raceAthletes = nextAthletes;
    this.saveState();
  }

  resetAthlete(id: number): void {
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete) {
      athlete.isRunning = false,
      athlete.hasStarted = false,
      athlete.runningTime = 0,
      athlete.currLapTime = 0,
      athlete.lastLapTime = null,
      athlete.lapCount = 0,
      athlete.laps = [],
      athlete.lapsShowing = false,
      athlete.handedOff = false
      
      console.log("Reset athlete:", athlete)
      this.saveState();
    }
  }

  resetRelay(groupId: number): void {
    const now = Date.now();
    this.raceAthletes
      .filter(athlete => athlete.relayGroupId === groupId)
      .forEach(athlete => this.resetAthlete(athlete.id));

    if (this.isMasterRunning && !this.raceAthletes.some(a => a.isRunning)) {
      this.masterRunningTime = now - (this.masterStartTimestamp || now);
      this.isMasterRunning = false;
    }
  }

  isRelayLegCompleted(athlete: RaceAthlete): boolean {
    return Boolean(athlete.relayGroupId && athlete.handedOff);
  }

  resetAll(): void {
    this.masterRunningTime = 0;
    this.isMasterRunning = false;
    this.masterStartTimestamp = null;
    this.raceStartTimeIso = null;

    this.raceAthletes.forEach(athlete => {
      athlete.isRunning = false,
      athlete.hasStarted = false,
      athlete.runningTime = 0,
      athlete.currLapTime = 0,
      athlete.lastLapTime = null,
      athlete.lapCount = 0,
      athlete.laps = [],
      athlete.lapsShowing = false,
      athlete.handedOff = false
      
      console.log("Reset athlete:", athlete)
    })
    this.saveState();
  }


  // Updates the timer for each running athlete (whenever the brower refreshes)
  updateTimes(): void {
    const now = Date.now();
    if (this.isMasterRunning) {
      this.masterRunningTime = now - (this.masterStartTimestamp || now);
    }

    this.raceAthletes.forEach(athlete => {
      if (athlete.isRunning) {
        athlete.runningTime = now - (athlete.startTimestamp || now);
        athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
      }
    });
  }
  

  // Send race object to controller
  submitResults(raceSubmission: RaceSubmission): Observable<RaceRecord> {
    return this.http.post<RaceRecord>(this.apiUrl, raceSubmission);
  }

  getRaces(): Observable<RaceRecord[]> {
    return this.http.get<RaceRecord[]>(this.apiUrl).pipe(
      tap((races) => (this.cachedRaces = races))
    );
  }

  updateRace(id: number, raceSubmission: RaceSubmission): Observable<RaceRecord> {
    return this.http.put<RaceRecord>(`${this.apiUrl}/${id}`, raceSubmission);
  }

  deleteRaceById(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

}
