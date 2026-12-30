import { Injectable, computed, effect, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RaceSubmission } from '../models/race-submission';
import { RaceService } from './race-service';
import { AuthService } from './auth-service';
import { UiFeedbackService } from './ui-feedback-service';

const PENDING_RACES_KEY = 'pending_races_v1';

export interface PendingRace {
  id: string;
  submission: RaceSubmission;
  queuedAt: string;
}

@Injectable({
  providedIn: 'root',
})
export class OfflineSyncService {
  readonly pendingRaces = signal<PendingRace[]>(this.loadQueue());
  readonly pendingCount = computed(() => this.pendingRaces().length);
  readonly isSyncing = signal<boolean>(false);
  readonly isOnline = signal<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  constructor(
    private raceService: RaceService,
    private auth: AuthService,
    private feedback: UiFeedbackService
  ) {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline.set(true);
        void this.syncPendingRaces();
      });
      window.addEventListener('offline', () => {
        this.isOnline.set(false);
      });
    }

    // Auto-sync whenever user is signed in, online, and has queued races
    effect(() => {
      const ready = this.auth.isInitialized();
      const user = this.auth.user();
      const online = this.isOnline();
      const count = this.pendingCount();
      if (ready && user && online && count > 0 && !this.isSyncing()) {
        void this.syncPendingRaces();
      }
    });
  }

  private loadQueue(): PendingRace[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }
    try {
      const raw = localStorage.getItem(PENDING_RACES_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveQueue(queue: PendingRace[]): void {
    this.pendingRaces.set(queue);
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem(PENDING_RACES_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota errors
    }
  }

  enqueueRace(submission: RaceSubmission): void {
    const entry: PendingRace = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      submission,
      queuedAt: new Date().toISOString(),
    };
    this.saveQueue([...this.pendingRaces(), entry]);
  }

  removePending(id: string): void {
    this.saveQueue(this.pendingRaces().filter((item) => item.id !== id));
  }

  async syncPendingRaces(manual: boolean = false): Promise<number> {
    if (this.isSyncing() || !this.isOnline() || !this.auth.isSignedIn) {
      return 0;
    }

    const queue = [...this.pendingRaces()];
    if (queue.length === 0) {
      return 0;
    }

    this.isSyncing.set(true);
    let syncedCount = 0;

    try {
      for (const item of queue) {
        try {
          await firstValueFrom(this.raceService.submitResults(item.submission));
          this.removePending(item.id);
          syncedCount++;
        } catch (err: unknown) {
          console.error('Failed to sync queued race', err);
          const status = (err as { status?: number })?.status;
          if (status === 0 || !navigator.onLine) {
            break;
          }
          if (manual) {
            this.feedback.showToast(
              `Could not sync "${item.submission.raceName}".`,
              'danger'
            );
          }
        }
      }

      if (syncedCount > 0) {
        this.raceService.clearCache();
        this.feedback.showToast(
          syncedCount === 1
            ? 'Synced 1 saved offline result!'
            : `Synced ${syncedCount} saved offline results!`,
          'success'
        );
      }
    } finally {
      this.isSyncing.set(false);
    }

    return syncedCount;
  }
}
