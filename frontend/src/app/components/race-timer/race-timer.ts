import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RaceService } from '../../services/race-service';
import { StopwatchPipe } from '../../pipes/stopwatch-pipe';

@Component({
  selector: 'app-race-timer',
  imports: [StopwatchPipe],
  templateUrl: './race-timer.html',
  styleUrl: './race-timer.css',
})
export class RaceTimer implements OnInit {

  private animationId: number = 0;

  constructor(
    private raceService: RaceService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    const tick = () => {
      this.raceService.updateTimes();
      this.cdr.detectChanges(); 
      this.animationId = requestAnimationFrame(tick); 
    };
  
    this.animationId = requestAnimationFrame(tick);
  }

  ngOnDestroy() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }

  get athletes() {
    return this.raceService.raceAthletes;
  }

  get masterTimer() {
    return this.raceService.masterRunningTime;
  }

  onStart(id: number): void {
    this.raceService.startAthlete(id);
  }

  onStartAll(): void {
    this.raceService.startAll();
  }

  onStop(id: number): void {
    this.raceService.stopAthlete(id);
  }

  onStopAll(): void {
    this.raceService.stopAll()
  }

  onLapAthlete(id: number): void {
    this.raceService.lapAthlete(id);
  }

  onLapAll(): void {
    this.raceService.lapAll();
  }

  onResetAthlete(id: number): void {
    this.raceService.resetAthlete(id);
  }

  onResetAll(): void {
    const confirmed = window.confirm("Are you sure you want to reset all timers?");

    if (confirmed) {
      this.raceService.resetAll();
    }
  }

}
