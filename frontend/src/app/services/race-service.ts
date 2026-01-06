import { HttpClient } from '@angular/common/http';
import { Injectable, NgZone } from '@angular/core';
import { Observable } from 'rxjs';
import { RaceSubmission } from '../models/race-submission';
import { SelectableAthlete } from '../models/selectable-athlete';
import { RaceAthlete } from '../models/race-athlete';

@Injectable({
  providedIn: 'root',
})
export class RaceService {

  raceAthletes: RaceAthlete[] = [];

  masterRunningTime: number = 0;
  isMasterRunning: boolean = false;
  masterStartTimestamp: number | null = null;
  
  private apiUrl: string = 'http://192.168.1.211:8080/api/races';

  constructor(
    private http: HttpClient
  ) {}

  // Receive selectedAthletes from race-setup component and map them to raceAthlete model, filling the raceAthletes list
  initializeRace(selectedAthletes: SelectableAthlete[]): void {
    this.raceAthletes = selectedAthletes.map(athlete => ({
      id: athlete.id!,
      firstName: athlete.firstName,
      lastName: athlete.lastName,
      gender: athlete.gender,
      isRunning: false,
      hasStarted: false,
      runningTime: 0,
      currLapTime: 0,
      lastLapTime: null,
      lapCount: 0,
      laps: [],
      lapsShowing: false
    }))
    
    console.log("Initialized race with athletes:", this.raceAthletes);
  }

  // Starts the timer for a single athlete (when an individual athlete's start button is pressed)
  startAthlete(id: number): void {
    const now = Date.now();
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete && !athlete.isRunning) {
      if (!athlete.hasStarted) {
      athlete.hasStarted = true;
      athlete.lapCount = 1;
      } 

      athlete.startTimestamp = now - athlete.runningTime;
      athlete.lapStartTimestamp = now - athlete.currLapTime;
      athlete.isRunning = true;
      
      console.log("Timer started for athlete:", athlete)
    }
  }

  // Starts all athletes if not already running
  startAll(): void {
    const now = Date.now();
    if (!this.isMasterRunning) {
      this.masterStartTimestamp = now - this.masterRunningTime;
      this.isMasterRunning = true;
      console.log("Master timer started")
    }

    this.raceAthletes.forEach(athlete => {
      if (athlete && !athlete.isRunning) {
        if (!athlete.hasStarted) {
        athlete.hasStarted = true;
        athlete.lapCount = 1;
        } 

        athlete.startTimestamp = now - athlete.runningTime;
        athlete.lapStartTimestamp = now - athlete.currLapTime;
        athlete.isRunning = true;
        
        console.log("Timer started for athlete:", athlete)
    }});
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
  }

  lapAthlete(id: number): void {
    const now = Date.now();
    const athlete = this.raceAthletes.find(athlete => athlete.id === id);

    if (athlete && athlete.isRunning) {
      athlete.lastLapTime = athlete.currLapTime;
      athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
      athlete.laps.push(athlete.currLapTime);
      athlete.lapCount++;
      athlete.lapStartTimestamp = now;
    }
  }

  lapAll(): void {
    const now = Date.now();

    this.raceAthletes.forEach(athlete => {
      if (athlete && athlete.isRunning) {
        athlete.lastLapTime = athlete.currLapTime;
        athlete.currLapTime = now - (athlete.lapStartTimestamp || now);
        athlete.laps.push(athlete.currLapTime);
        athlete.lapCount++;
        athlete.lapStartTimestamp = now;
      }
    })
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
      athlete.lapsShowing = false
      
      console.log("Reset athlete:", athlete)
    }
  }

  resetAll(): void {
    this.masterRunningTime = 0;
    this.isMasterRunning = false;
    this.masterStartTimestamp = null;

    this.raceAthletes.forEach(athlete => {
      athlete.isRunning = false,
      athlete.hasStarted = false,
      athlete.runningTime = 0,
      athlete.currLapTime = 0,
      athlete.lastLapTime = null,
      athlete.lapCount = 0,
      athlete.laps = [],
      athlete.lapsShowing = false
      
      console.log("Reset athlete:", athlete)
    })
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
  submitResults(raceSubmission: RaceSubmission): Observable<RaceSubmission> {
    return this.http.post<RaceSubmission>(this.apiUrl, raceSubmission);
  }

}
