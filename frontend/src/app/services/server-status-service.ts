import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ServerStatusService {
  readonly isWakingUp = signal<boolean>(false);

  private activeRequests = 0;
  private wakeTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly wakeDelayMs = 6000;

  beginRequest(): void {
    this.activeRequests++;
    if (this.activeRequests === 1 && !this.wakeTimer && !this.isWakingUp()) {
      this.wakeTimer = setTimeout(() => {
        this.wakeTimer = null;
        if (this.activeRequests > 0) {
          this.isWakingUp.set(true);
        }
      }, this.wakeDelayMs);
    }
  }

  endRequest(): void {
    if (this.activeRequests > 0) {
      this.activeRequests--;
    }

    if (this.activeRequests === 0) {
      if (this.wakeTimer) {
        clearTimeout(this.wakeTimer);
        this.wakeTimer = null;
      }
      this.isWakingUp.set(false);
    }
  }
}
