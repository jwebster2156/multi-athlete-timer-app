import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAX_TIMER_CARDS, RaceService } from '../../services/race-service';
import { AthleteService } from '../../services/athlete-service';
import { AuthService } from '../../services/auth-service';
import { OfflineSyncService } from '../../services/offline-sync-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';
import { StopwatchPipe } from '../../pipes/stopwatch-pipe';
import { RaceSetup } from '../race-setup/race-setup';
import { RaceAthlete } from '../../models/race-athlete';
import { Athlete } from '../../models/athlete';
import { RaceSubmission } from '../../models/race-submission';
import {
  downloadRaceCsv,
  formatRaceSummaryText,
  formatStopwatch as formatStopwatchUtil
} from '../../utils/race-export';

interface ResultEntry {
  key: number;
  athleteId: number;
  firstName: string;
  lastName: string;
  teamName?: string | null;
  totalTimeMillis: number;
  laps: number[];
  lapInputs: string[];
  invalidLaps: boolean[];
  lapsShowing: boolean;
  relayGroupId?: number;
  relayLeg?: number;
  relayTotalLegs?: number;
  isQuickTimer?: boolean;
}

@Component({
  selector: 'app-race-timer',
  imports: [StopwatchPipe, NgTemplateOutlet, FormsModule, RaceSetup],
  templateUrl: './race-timer.html',
  styleUrl: './race-timer.css',
})
export class RaceTimer implements OnInit, OnDestroy {

  private animationId: number = 0;
  private wakeLock: WakeLockSentinel | null = null;

  private readonly onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && this.raceService.hasRunningTimer) {
      this.requestWakeLock();
    }
  };

  constructor(
    private raceService: RaceService,
    private athleteService: AthleteService,
    public auth: AuthService,
    public offlineSync: OfflineSyncService,
    private feedback: UiFeedbackService,
    private cdr: ChangeDetectorRef
  ) {}

  // Reorder mode state
  isReorderMode: boolean = false;
  draggingCardIndex: number | null = null;
  dropTargetIndex: number | null = null;

  // Quick timer inline rename & quick relay modal state
  renamingAthleteId: number | null = null;
  renameInputValue: string = '';
  isQuickRelayModalOpen: boolean = false;
  quickRelayLegCount: number = 4;
  readonly quickRelayLegOptions: number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  private dragStartClientX: number = 0;
  private dragStartClientY: number = 0;
  private dragStartScrollY: number = 0;
  private lastDragClientX: number = 0;
  private lastDragClientY: number = 0;
  private dragDeltaX: number = 0;
  private dragDeltaY: number = 0;
  private dragCardRects: DOMRect[] = [];
  private autoScrollRafId: number = 0;

  // Save Race modal state
  isRosterModalOpen: boolean = false;
  isSaveModalOpen: boolean = false;
  isEditingResults: boolean = false;
  isSavingRace: boolean = false;
  hasDraftResults: boolean = false;
  raceNameInput: string = '';
  saveErrorMessage: string | null = null;
  saveSuccessMessage: string | null = null;
  rosterLoadError: string | null = null;
  rosterAthletes: Athlete[] = [];
  resultEntries: ResultEntry[] = [];
  private raceStartTimeSnapshot: string = '';
  private nextResultKey: number = 1;

  ngOnInit(): void {
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (this.raceService.hasRunningTimer) {
      this.raceService.updateTimes();
      this.startLoop();
      this.requestWakeLock();
    }
  }

  ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.stopAutoScroll();
    this.stopLoop();
    this.releaseWakeLock();
  }

  private vibrate(durationMs: number = 25): void {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(durationMs);
    }
  }

  private async requestWakeLock(): Promise<void> {
    if (this.wakeLock || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }

    try {
      this.wakeLock = await navigator.wakeLock.request('screen');
      this.wakeLock.addEventListener('release', () => {
        this.wakeLock = null;
      });
    } catch {
      // Ignore wake lock errors (e.g. unsupported browser, low battery mode, or hidden tab)
    }
  }

  private async releaseWakeLock(): Promise<void> {
    if (!this.wakeLock) {
      return;
    }

    try {
      await this.wakeLock.release();
    } catch {
      // Ignore release errors
    } finally {
      this.wakeLock = null;
    }
  }

  private startLoop(): void {
    if (this.animationId) {
      return;
    }

    const tick = () => {
      this.raceService.updateTimes();
      this.cdr.detectChanges();

      if (this.raceService.hasRunningTimer) {
        this.animationId = requestAnimationFrame(tick);
      } else {
        this.animationId = 0;
      }
    };

    this.animationId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = 0;
    }
  }

  get athletes() {
    return this.raceService.raceAthletes;
  }

  get masterTimer() {
    return this.raceService.masterRunningTime;
  }

  get hasRunningTimer(): boolean {
    return this.raceService.hasRunningTimer;
  }

  get hasAnyStarted(): boolean {
    return this.raceService.hasAnyStarted;
  }

  get canStartAll(): boolean {
    return this.raceService.canStartAll;
  }

  get isAtMaxCards(): boolean {
    return this.raceService.timerCardCount >= MAX_TIMER_CARDS;
  }

  getCumulativeLapTime(laps: number[], index: number): number {
    let total = 0;
    for (let i = 0; i <= index; i++) {
      total += laps[i];
    }
    return total;
  }

  onStart(id: number): void {
    this.vibrate();
    this.hasDraftResults = false;
    this.raceService.startAthlete(id);
    this.startLoop();
    this.requestWakeLock();
  }

  onStartAll(): void {
    this.vibrate();
    this.hasDraftResults = false;
    this.raceService.startAll();
    this.startLoop();
    this.requestWakeLock();
  }

  onStop(id: number): void {
    this.vibrate();
    this.raceService.stopAthlete(id);
    if (!this.raceService.hasRunningTimer) {
      this.releaseWakeLock();
    }
  }

  onStopAll(): void {
    this.vibrate();
    this.raceService.stopAll();
    this.releaseWakeLock();
  }

  private readonly relayBadgeClasses = [
    'bg-info text-dark',
    'bg-warning text-dark',
    'bg-purple text-white',
    'bg-danger text-white'
  ];

  private readonly relayBorderColors = [
    '#0dcaf0',
    '#ffc107',
    '#6f42c1',
    '#dc3545'
  ];

  getRelayBadgeClass(groupId: number): string {
    return this.relayBadgeClasses[(groupId - 1) % this.relayBadgeClasses.length];
  }

  getRelayBorderColor(groupId: number): string {
    return this.relayBorderColors[(groupId - 1) % this.relayBorderColors.length];
  }

  get timerCards(): Array<
    | { key: string; kind: 'individual'; athlete: RaceAthlete }
    | {
        key: string;
        kind: 'relay';
        group: {
          groupId: number;
          athletes: RaceAthlete[];
          activeAthlete: RaceAthlete;
          nextLeg: RaceAthlete | null;
          completedLegs: RaceAthlete[];
          totalTime: number;
          hasStarted: boolean;
          isRunning: boolean;
          isFinished: boolean;
        };
      }
  > {
    const relayMap = new Map<number, RaceAthlete[]>();
    const orderedKeys: string[] = [];
    const seenRelays = new Set<number>();
    const individuals = new Map<number, RaceAthlete>();

    for (const athlete of this.athletes) {
      if (athlete.relayGroupId) {
        const list = relayMap.get(athlete.relayGroupId) ?? [];
        list.push(athlete);
        relayMap.set(athlete.relayGroupId, list);
        if (!seenRelays.has(athlete.relayGroupId)) {
          seenRelays.add(athlete.relayGroupId);
          orderedKeys.push(`relay-${athlete.relayGroupId}`);
        }
      } else {
        individuals.set(athlete.id, athlete);
        orderedKeys.push(`ind-${athlete.id}`);
      }
    }

    return orderedKeys.map(key => {
      if (key.startsWith('ind-')) {
        const id = Number(key.slice(4));
        return { key, kind: 'individual' as const, athlete: individuals.get(id)! };
      }

      const groupId = Number(key.slice(6));
      const sorted = [...(relayMap.get(groupId) ?? [])].sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));
      const running = sorted.find(a => a.isRunning);
      const pausedActive = sorted.find(a => a.hasStarted && !a.handedOff);
      const firstUnstarted = sorted.find(a => !a.hasStarted);
      const activeAthlete = running ?? pausedActive ?? firstUnstarted ?? sorted[sorted.length - 1];
      const nextLeg = this.raceService.getNextRelayLeg(activeAthlete);
      const isFinished = !activeAthlete.isRunning && activeAthlete.hasStarted && !nextLeg && !activeAthlete.handedOff;
      const completedLegs = isFinished
        ? sorted.filter(a => a.handedOff || a.id === activeAthlete.id)
        : sorted.filter(a => a.handedOff);

      return {
        key,
        kind: 'relay' as const,
        group: {
          groupId,
          athletes: sorted,
          activeAthlete,
          nextLeg,
          completedLegs,
          totalTime: sorted.reduce((sum, a) => sum + a.runningTime, 0),
          hasStarted: sorted.some(a => a.hasStarted || a.runningTime > 0),
          isRunning: sorted.some(a => a.isRunning),
          isFinished
        }
      };
    });
  }

  get canReorderCards(): boolean {
    return this.timerCards.length >= 2;
  }

  toggleReorderMode(): void {
    this.isReorderMode = !this.isReorderMode;
    this.resetDragState();
  }

  private stopAutoScroll(): void {
    if (this.autoScrollRafId) {
      cancelAnimationFrame(this.autoScrollRafId);
      this.autoScrollRafId = 0;
    }
  }

  private resetDragState(): void {
    this.stopAutoScroll();
    this.draggingCardIndex = null;
    this.dropTargetIndex = null;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.dragCardRects = [];
  }

  private updateDragPositionAndTarget(): void {
    if (this.draggingCardIndex === null) {
      return;
    }

    const scrolled = window.scrollY - this.dragStartScrollY;
    this.dragDeltaX = this.lastDragClientX - this.dragStartClientX;
    this.dragDeltaY = (this.lastDragClientY - this.dragStartClientY) + scrolled;

    let target = this.draggingCardIndex;
    for (let i = 0; i < this.dragCardRects.length; i++) {
      const rect = this.dragCardRects[i];
      const top = rect.top - scrolled;
      const bottom = rect.bottom - scrolled;
      if (
        this.lastDragClientX >= rect.left &&
        this.lastDragClientX <= rect.right &&
        this.lastDragClientY >= top &&
        this.lastDragClientY <= bottom
      ) {
        target = i;
        break;
      }
    }

    this.dropTargetIndex = target;
    this.cdr.detectChanges();
  }

  private runAutoScroll(): void {
    if (this.draggingCardIndex === null) {
      this.stopAutoScroll();
      return;
    }

    const edgePx = 80;
    const maxSpeed = 14;
    const vh = window.innerHeight;
    let delta = 0;

    if (this.lastDragClientY < edgePx) {
      const strength = (edgePx - this.lastDragClientY) / edgePx;
      delta = -Math.ceil(strength * maxSpeed);
    } else if (this.lastDragClientY > vh - edgePx) {
      const strength = (this.lastDragClientY - (vh - edgePx)) / edgePx;
      delta = Math.ceil(strength * maxSpeed);
    }

    if (delta !== 0) {
      const prevScrollY = window.scrollY;
      window.scrollBy(0, delta);
      if (window.scrollY !== prevScrollY) {
        this.updateDragPositionAndTarget();
      }
      this.autoScrollRafId = requestAnimationFrame(() => this.runAutoScroll());
    } else {
      this.autoScrollRafId = 0;
    }
  }

  getDraggingCardTransform(index: number): string | null {
    if (this.draggingCardIndex !== index) {
      return null;
    }
    return `translate3d(${this.dragDeltaX}px, ${this.dragDeltaY}px, 0)`;
  }

  onCardDragStart(event: PointerEvent, index: number): void {
    if (!this.isReorderMode) {
      return;
    }
    event.preventDefault();
    const cardEls = Array.from(document.querySelectorAll('.timer-grid-card')) as HTMLElement[];

    this.draggingCardIndex = index;
    this.dropTargetIndex = index;
    this.dragStartClientX = event.clientX;
    this.dragStartClientY = event.clientY;
    this.dragStartScrollY = window.scrollY;
    this.lastDragClientX = event.clientX;
    this.lastDragClientY = event.clientY;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.dragCardRects = cardEls.map(el => el.getBoundingClientRect());
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  onCardDragMove(event: PointerEvent): void {
    if (this.draggingCardIndex === null) {
      return;
    }

    this.lastDragClientX = event.clientX;
    this.lastDragClientY = event.clientY;
    this.updateDragPositionAndTarget();

    if (!this.autoScrollRafId) {
      this.autoScrollRafId = requestAnimationFrame(() => this.runAutoScroll());
    }
  }

  onCardDragEnd(): void {
    if (this.draggingCardIndex === null) {
      this.resetDragState();
      return;
    }

    const fromIndex = this.draggingCardIndex;
    const toIndex = this.dropTargetIndex ?? fromIndex;

    if (fromIndex !== toIndex) {
      const cardEls = Array.from(document.querySelectorAll('.timer-grid-card')) as HTMLElement[];
      const currentCards = this.timerCards;
      const prevRects = new Map<string, DOMRect>();
      cardEls.forEach((el, i) => {
        if (currentCards[i]) {
          prevRects.set(currentCards[i].key, el.getBoundingClientRect());
        }
      });

      const keys = currentCards.map(c => c.key);
      const [moved] = keys.splice(fromIndex, 1);
      keys.splice(toIndex, 0, moved);
      this.raceService.reorderTimerCards(keys);
      this.resetDragState();
      this.cdr.detectChanges();

      // Smooth FLIP glide from previous position (or dragged position) into new slot
      const newCardEls = Array.from(document.querySelectorAll('.timer-grid-card')) as HTMLElement[];
      const newCards = this.timerCards;
      newCardEls.forEach((el, i) => {
        const card = newCards[i];
        if (!card) return;
        const prevRect = prevRects.get(card.key);
        if (!prevRect) return;
        const newRect = el.getBoundingClientRect();
        const dx = prevRect.left - newRect.left;
        const dy = prevRect.top - newRect.top;
        if (dx === 0 && dy === 0) return;

        el.style.transition = 'none';
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        void el.offsetHeight;
        el.style.transition = 'transform 220ms cubic-bezier(0.2, 0, 0, 1)';
        el.style.transform = '';
      });
    } else {
      this.resetDragState();
      this.cdr.detectChanges();
    }
  }

  get relayGroups(): {
    groupId: number;
    athletes: RaceAthlete[];
    activeAthlete: RaceAthlete;
    nextLeg: RaceAthlete | null;
    completedLegs: RaceAthlete[];
    totalTime: number;
    hasStarted: boolean;
    isRunning: boolean;
    isFinished: boolean;
  }[] {
    const map = new Map<number, RaceAthlete[]>();

    for (const athlete of this.athletes) {
      if (athlete.relayGroupId) {
        const members = map.get(athlete.relayGroupId) ?? [];
        members.push(athlete);
        map.set(athlete.relayGroupId, members);
      }
    }

    return Array.from(map.entries())
      .map(([groupId, members]) => {
        const sorted = [...members].sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));
        const running = sorted.find(a => a.isRunning);
        const pausedActive = sorted.find(a => a.hasStarted && !a.handedOff);
        const firstUnstarted = sorted.find(a => !a.hasStarted);
        const activeAthlete = running ?? pausedActive ?? firstUnstarted ?? sorted[sorted.length - 1];
        const nextLeg = this.raceService.getNextRelayLeg(activeAthlete);
        const isFinished = !activeAthlete.isRunning && activeAthlete.hasStarted && !nextLeg && !activeAthlete.handedOff;
        const completedLegs = isFinished
          ? sorted.filter(a => a.handedOff || a.id === activeAthlete.id)
          : sorted.filter(a => a.handedOff);

        return {
          groupId,
          athletes: sorted,
          activeAthlete,
          nextLeg,
          completedLegs,
          totalTime: sorted.reduce((sum, a) => sum + a.runningTime, 0),
          hasStarted: sorted.some(a => a.hasStarted || a.runningTime > 0),
          isRunning: sorted.some(a => a.isRunning),
          isFinished
        };
      });
  }

  get individualAthletes(): RaceAthlete[] {
    return this.athletes.filter(athlete => !athlete.relayGroupId);
  }

  isRelayLegCompleted(athlete: RaceAthlete): boolean {
    return this.raceService.isRelayLegCompleted(athlete);
  }

  onStopRelay(groupId: number): void {
    this.vibrate();
    this.raceService.stopRelay(groupId);
    if (!this.raceService.hasRunningTimer) {
      this.releaseWakeLock();
    }
  }

  async onResetRelay(groupId: number): Promise<void> {
    const confirmed = await this.feedback.confirm(`Are you sure you want to reset Relay ${groupId}?`, {
      title: 'Reset Relay',
      confirmText: 'Reset',
      confirmClass: 'btn-info',
    });
    if (confirmed) {
      this.hasDraftResults = false;
      this.raceService.resetRelay(groupId);
      if (!this.raceService.hasRunningTimer) {
        this.releaseWakeLock();
      }
      this.feedback.showToast(`Relay ${groupId} reset.`, 'info');
      this.cdr.detectChanges();
    }
  }

  getNextRelayLeg(athlete: RaceAthlete): RaceAthlete | null {
    return this.raceService.getNextRelayLeg(athlete);
  }

  onHandoff(id: number): void {
    this.vibrate();
    this.raceService.handoffAthlete(id);
  }

  onLapAthlete(id: number): void {
    this.vibrate();
    this.raceService.lapAthlete(id);
  }

  onLapAll(): void {
    this.vibrate();
    this.raceService.lapAll();
  }

  onToggleLaps(id: number): void {
    this.raceService.toggleLaps(id);
  }

  onResetAthlete(id: number): void {
    this.hasDraftResults = false;
    this.raceService.resetAthlete(id);
    if (!this.raceService.hasRunningTimer) {
      this.releaseWakeLock();
    }
  }

  async onResetAll(): Promise<void> {
    const confirmed = await this.feedback.confirm('Are you sure you want to reset all timers?', {
      title: 'Reset All Timers',
      confirmText: 'Reset All',
      confirmClass: 'btn-danger',
    });

    if (confirmed) {
      this.hasDraftResults = false;
      this.resultEntries = [];
      this.raceService.resetAll();
      this.releaseWakeLock();
      this.saveSuccessMessage = null;
      this.feedback.showToast('All timers reset.', 'info');
      this.cdr.detectChanges();
    }
  }

  async onClearAll(): Promise<void> {
    if (this.athletes.length === 0) {
      return;
    }

    const confirmed = await this.feedback.confirm(
      'Remove all timers and athletes from the screen?',
      {
        title: 'Clear All Timers',
        confirmText: 'Clear All',
        confirmClass: 'btn-danger',
      }
    );

    if (confirmed) {
      this.hasDraftResults = false;
      this.resultEntries = [];
      this.isReorderMode = false;
      this.resetDragState();
      this.cancelInlineRename();
      this.raceService.clearRace();
      this.releaseWakeLock();
      this.saveSuccessMessage = null;
      this.feedback.showToast('All timers cleared.', 'info');
      this.cdr.detectChanges();
    }
  }

  openRosterModal(): void {
    if (!this.auth.isSignedIn) {
      this.auth.openAuthModal('Sign in to add athletes and relays from your roster.');
      return;
    }
    this.isRosterModalOpen = true;
  }

  closeRosterModal(): void {
    this.isRosterModalOpen = false;
  }

  onAddQuickTimer(): void {
    if (this.isAtMaxCards) {
      this.feedback.showToast(`Maximum of ${MAX_TIMER_CARDS} timer cards reached.`, 'warning');
      return;
    }
    const added = this.raceService.addQuickTimer();
    this.feedback.showToast(`Added ${added.firstName}`, 'success', 2000);
  }

  openQuickRelayModal(): void {
    if (this.isAtMaxCards) {
      this.feedback.showToast(`Maximum of ${MAX_TIMER_CARDS} timer cards reached.`, 'warning');
      return;
    }
    this.quickRelayLegCount = 4;
    this.isQuickRelayModalOpen = true;
  }

  closeQuickRelayModal(): void {
    this.isQuickRelayModalOpen = false;
  }

  adjustQuickRelayLegCount(delta: number): void {
    const next = this.quickRelayLegCount + delta;
    if (next >= 2 && next <= 12) {
      this.quickRelayLegCount = next;
    }
  }

  onAddQuickRelay(): void {
    if (this.isAtMaxCards) {
      this.isQuickRelayModalOpen = false;
      this.feedback.showToast(`Maximum of ${MAX_TIMER_CARDS} timer cards reached.`, 'warning');
      return;
    }
    const count = Math.max(2, Math.min(12, Math.floor(Number(this.quickRelayLegCount) || 4)));
    const groupId = this.raceService.addQuickRelay(count);
    this.isQuickRelayModalOpen = false;
    this.feedback.showToast(`Added Quick Relay ${groupId} (${count} runners)`, 'info', 2000);
  }

  isQuickRelay(athletes: RaceAthlete[]): boolean {
    return athletes.length > 0 && athletes.every(a => Boolean(a.isQuickTimer));
  }

  async onRemoveAthlete(athlete: RaceAthlete, event?: Event): Promise<void> {
    event?.stopPropagation();

    const name = `${athlete.firstName} ${athlete.lastName}`.trim();
    if (athlete.hasStarted || athlete.runningTime > 0) {
      const confirmed = await this.feedback.confirm(
        `Remove ${name} and discard their recorded time?`,
        {
          title: 'Remove Timer',
          confirmText: 'Remove',
          confirmClass: 'btn-danger',
        }
      );
      if (!confirmed) {
        return;
      }
    }

    if (this.raceService.removeAthlete(athlete.id)) {
      this.hasDraftResults = false;
      if (this.renamingAthleteId === athlete.id) {
        this.cancelInlineRename();
      }
      if (!this.raceService.hasRunningTimer) {
        this.releaseWakeLock();
      }
      this.feedback.showToast(`Removed ${name}.`, 'info', 2000);
      this.cdr.detectChanges();
    }
  }

  async onRemoveRelay(group: { groupId: number; hasStarted: boolean }, event?: Event): Promise<void> {
    event?.stopPropagation();
    if (group.hasStarted) {
      const confirmed = await this.feedback.confirm(
        `Remove Relay ${group.groupId} and discard its recorded times?`,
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

    if (this.raceService.removeRelay(group.groupId)) {
      this.hasDraftResults = false;
      if (this.renamingAthleteId !== null && !this.athletes.some(a => a.id === this.renamingAthleteId)) {
        this.cancelInlineRename();
      }
      if (!this.raceService.hasRunningTimer) {
        this.releaseWakeLock();
      }
      this.feedback.showToast(`Removed Relay ${group.groupId}.`, 'info', 2000);
      this.cdr.detectChanges();
    }
  }

  startInlineRename(athlete: RaceAthlete, event?: Event): void {
    event?.stopPropagation();
    if (!athlete.isQuickTimer || this.isReorderMode) {
      return;
    }
    this.renamingAthleteId = athlete.id;
    this.renameInputValue = `${athlete.firstName} ${athlete.lastName}`.trim();
  }

  commitInlineRename(athlete: RaceAthlete): void {
    if (this.renamingAthleteId !== athlete.id) {
      return;
    }
    if (this.renameInputValue.trim()) {
      this.raceService.renameAthlete(athlete.id, this.renameInputValue);
    }
    this.renamingAthleteId = null;
    this.renameInputValue = '';
  }

  cancelInlineRename(): void {
    this.renamingAthleteId = null;
    this.renameInputValue = '';
  }

  get hasQuickTimersInResults(): boolean {
    return this.resultEntries.some(entry => Boolean(entry.isQuickTimer) || entry.athleteId < 0);
  }

  onRenameResultEntry(entry: ResultEntry, value: string): void {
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

  getResultEntryFullName(entry: ResultEntry): string {
    return `${entry.firstName} ${entry.lastName}`.trim();
  }

  onExportResultsCsv(): void {
    const trimmedName = this.raceNameInput.trim() || 'Race Results';
    const filename = downloadRaceCsv({
      raceName: trimmedName,
      startTime: this.raceStartTimeSnapshot,
      entries: this.resultEntries.map(entry => ({
        firstName: entry.firstName,
        lastName: entry.lastName,
        teamName: entry.teamName,
        totalTimeMillis: entry.totalTimeMillis,
        laps: entry.laps,
        relayGroupId: entry.relayGroupId,
        relayLeg: entry.relayLeg,
        relayTotalLegs: entry.relayTotalLegs,
      })),
    });
    this.feedback.showToast(`Exported ${filename}`, 'success');
  }

  async onCopyResults(): Promise<void> {
    const trimmedName = this.raceNameInput.trim() || 'Race Results';
    const text = formatRaceSummaryText({
      raceName: trimmedName,
      startTime: this.raceStartTimeSnapshot,
      entries: this.resultEntries.map(entry => ({
        firstName: entry.firstName,
        lastName: entry.lastName,
        teamName: entry.teamName,
        totalTimeMillis: entry.totalTimeMillis,
        laps: entry.laps,
        relayGroupId: entry.relayGroupId,
        relayLeg: entry.relayLeg,
        relayTotalLegs: entry.relayTotalLegs,
      })),
    });

    try {
      await navigator.clipboard.writeText(text);
      this.feedback.showToast('Race results copied!', 'success');
    } catch {
      this.feedback.showToast('Could not copy results on this browser.', 'danger');
    }
  }

  private getCurrentLocalDateTime(): string {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  private buildDefaultRaceName(): string {
    const now = new Date();
    return `Race - ${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }

  async onSaveRacePressed(): Promise<void> {
    if (!this.hasAnyStarted) {
      return;
    }

    if (this.hasRunningTimer) {
      const confirmed = await this.feedback.confirm(
        'Timers are still running. Stop all timers and review results to save?',
        {
          title: 'Stop Timers',
          confirmText: 'Stop & Review',
          confirmClass: 'btn-warning',
        }
      );
      if (!confirmed) {
        return;
      }
      this.onStopAll();
      this.hasDraftResults = false;
    } else {
      this.raceService.updateTimes();
    }

    this.saveSuccessMessage = null;
    this.saveErrorMessage = null;
    this.rosterLoadError = null;
    this.isEditingResults = false;
    this.isSavingRace = false;

    if (!this.hasDraftResults) {
      this.raceNameInput = this.buildDefaultRaceName();
      this.raceStartTimeSnapshot = this.raceService.raceStartTimeIso ?? this.getCurrentLocalDateTime();
      this.nextResultKey = 1;

      this.resultEntries = this.athletes
        .filter(athlete => athlete.hasStarted || athlete.runningTime > 0)
        .map(athlete => {
          const laps = athlete.laps.map(lap => Math.round(lap));
          if (athlete.currLapTime > 0) {
            laps.push(Math.round(athlete.currLapTime));
          }

          return {
            key: this.nextResultKey++,
            athleteId: athlete.id,
            firstName: athlete.firstName,
            lastName: athlete.lastName,
            teamName: athlete.team?.name ?? null,
            totalTimeMillis: Math.round(athlete.runningTime),
            laps,
            lapInputs: laps.map(lap => this.formatStopwatch(lap)),
            invalidLaps: laps.map(() => false),
            lapsShowing: false,
            relayGroupId: athlete.relayGroupId,
            relayLeg: athlete.relayLeg,
            relayTotalLegs: athlete.relayTotalLegs,
            isQuickTimer: athlete.isQuickTimer
          };
        });

      this.hasDraftResults = true;
    }

    this.isSaveModalOpen = true;
    this.loadRosterForSwap();
    this.cdr.detectChanges();
  }

  private loadRosterForSwap(): void {
    if (!this.auth.isSignedIn) {
      this.rosterAthletes = [];
      this.rosterLoadError = null;
      return;
    }
    this.athleteService.getAthletes().subscribe({
      next: (athletes) => {
        this.rosterAthletes = athletes;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading roster for athlete swap', err);
        this.rosterLoadError = 'Could not load roster athletes for swapping.';
        this.cdr.detectChanges();
      }
    });
  }

  get resultRelayGroups(): { groupId: number; entries: ResultEntry[]; totalTime: number }[] {
    const map = new Map<number, ResultEntry[]>();

    for (const entry of this.resultEntries) {
      if (entry.relayGroupId) {
        const members = map.get(entry.relayGroupId) ?? [];
        members.push(entry);
        map.set(entry.relayGroupId, members);
      }
    }

    return Array.from(map.entries())
      .map(([groupId, members]) => {
        const sorted = [...members].sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));
        return {
          groupId,
          entries: sorted,
          totalTime: sorted.reduce((sum, entry) => sum + entry.totalTimeMillis, 0)
        };
      });
  }

  get resultIndividualEntries(): ResultEntry[] {
    return this.resultEntries.filter(entry => !entry.relayGroupId);
  }

  toggleEditResults(): void {
    this.isEditingResults = !this.isEditingResults;
  }

  toggleResultLaps(entry: ResultEntry): void {
    entry.lapsShowing = !entry.lapsShowing;
  }

  removeResultEntry(entry: ResultEntry): void {
    const removedGroupId = entry.relayGroupId;
    this.resultEntries = this.resultEntries.filter(item => item.key !== entry.key);

    if (removedGroupId) {
      const remaining = this.resultEntries
        .filter(item => item.relayGroupId === removedGroupId)
        .sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));

      remaining.forEach((member, idx) => {
        member.relayLeg = idx + 1;
        member.relayTotalLegs = remaining.length;
      });
    }
  }

  getAvailableAthletesForSwap(entry: ResultEntry): Athlete[] {
    const available = [...this.rosterAthletes].filter(athlete => athlete.id !== undefined);

    // Ensure the currently assigned athlete stays visible even if roster hasn't finished loading
    if (!available.some(athlete => athlete.id === entry.athleteId)) {
      available.unshift({
        id: entry.athleteId,
        firstName: entry.firstName,
        lastName: entry.lastName,
        team: null
      });
    }

    return available;
  }

  onSwapResultAthlete(entry: ResultEntry, newAthleteIdValue: number | string): void {
    const newAthleteId = Number(newAthleteIdValue);
    if (newAthleteId === entry.athleteId) {
      return;
    }

    const otherEntry = this.resultEntries.find(
      item => item.key !== entry.key && item.athleteId === newAthleteId
    );
    const replacement = this.rosterAthletes.find(athlete => athlete.id === newAthleteId);

    const prevId = entry.athleteId;
    const prevFirstName = entry.firstName;
    const prevLastName = entry.lastName;
    const prevTeamName = entry.teamName ?? null;
    const prevIsQuickTimer = entry.isQuickTimer;

    if (otherEntry) {
      // Swap the two athletes' slots while keeping each slot's time, laps, and relay leg intact
      entry.athleteId = otherEntry.athleteId;
      entry.firstName = otherEntry.firstName;
      entry.lastName = otherEntry.lastName;
      entry.teamName = otherEntry.teamName ?? null;
      entry.isQuickTimer = otherEntry.isQuickTimer;

      otherEntry.athleteId = prevId;
      otherEntry.firstName = prevFirstName;
      otherEntry.lastName = prevLastName;
      otherEntry.teamName = prevTeamName;
      otherEntry.isQuickTimer = prevIsQuickTimer;
      return;
    }

    if (!replacement || replacement.id === undefined) {
      return;
    }

    entry.athleteId = replacement.id;
    entry.firstName = replacement.firstName;
    entry.lastName = replacement.lastName;
    entry.teamName = replacement.team?.name ?? null;
    entry.isQuickTimer = false;
  }

  closeSaveModal(): void {
    if (this.isSavingRace) {
      return;
    }
    this.isSaveModalOpen = false;
    this.isEditingResults = false;
    this.saveErrorMessage = null;
  }

  dismissSaveSuccess(): void {
    this.saveSuccessMessage = null;
  }

  private formatStopwatch(ms: number): string {
    return formatStopwatchUtil(ms);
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

  get hasInvalidResultTimes(): boolean {
    return this.resultEntries.some(entry => entry.invalidLaps.some(Boolean));
  }

  onAddLapToResult(entry: ResultEntry): void {
    entry.laps.push(0);
    entry.lapInputs.push('00:00.00');
    entry.invalidLaps.push(false);
    entry.totalTimeMillis = entry.laps.reduce((sum, lap) => sum + lap, 0);
  }

  onRemoveLapFromResult(entry: ResultEntry, index: number): void {
    if (entry.laps.length <= 1) {
      return;
    }
    entry.laps.splice(index, 1);
    entry.lapInputs.splice(index, 1);
    entry.invalidLaps.splice(index, 1);
    entry.totalTimeMillis = entry.laps.reduce((sum, lap) => sum + lap, 0);
  }

  onLapInputChanged(entry: ResultEntry, index: number, value: string): void {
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

  onConfirmSaveRace(): void {
    if (!this.auth.isSignedIn) {
      this.auth.openAuthModal('Sign in to save races to your account. You can still Copy or Export CSV!');
      return;
    }
    const trimmedName = this.raceNameInput.trim();
    if (!trimmedName || this.resultEntries.length === 0 || this.isSavingRace || this.hasInvalidResultTimes) {
      return;
    }

    const submission: RaceSubmission = {
      raceName: trimmedName,
      startTime: this.raceStartTimeSnapshot,
      performances: this.resultEntries.map(entry => {
        const isGuest = Boolean(entry.isQuickTimer) || entry.athleteId < 0;
        return {
          athleteId: isGuest ? null : entry.athleteId,
          guestName: isGuest ? (this.getResultEntryFullName(entry) || 'Guest') : null,
          laps: entry.laps,
          totalTimeMillis: entry.totalTimeMillis,
          relayGroupId: entry.relayGroupId,
          relayLeg: entry.relayLeg,
          relayTotalLegs: entry.relayTotalLegs
        };
      })
    };

    this.isSavingRace = true;
    this.saveErrorMessage = null;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.offlineSync.enqueueRace(submission);
      this.isSavingRace = false;
      this.isSaveModalOpen = false;
      this.isEditingResults = false;
      this.hasDraftResults = false;
      this.resultEntries = [];
      this.saveSuccessMessage = null;
      this.feedback.showToast('Offline — race saved on this device and will sync when back online.', 'info', 4000);
      this.cdr.detectChanges();
      return;
    }

    this.raceService.submitResults(submission).subscribe({
      next: () => {
        this.raceService.clearCache();
        this.isSavingRace = false;
        this.isSaveModalOpen = false;
        this.isEditingResults = false;
        this.hasDraftResults = false;
        this.resultEntries = [];
        this.saveSuccessMessage = null;
        this.feedback.showToast(`Race "${trimmedName}" saved!`, 'success');
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error saving race', err);
        this.isSavingRace = false;
        if (err?.status === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          this.offlineSync.enqueueRace(submission);
          this.isSaveModalOpen = false;
          this.isEditingResults = false;
          this.hasDraftResults = false;
          this.resultEntries = [];
          this.saveSuccessMessage = null;
          this.feedback.showToast('No connection — race saved on this device and will sync when back online.', 'info', 4000);
        } else {
          this.saveErrorMessage = "Couldn't save race right now. Please try again in a moment.";
        }
        this.cdr.detectChanges();
      }
    });
  }

}
