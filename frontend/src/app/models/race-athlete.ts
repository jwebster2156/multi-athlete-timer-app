import { Athlete } from "./athlete";

export interface RaceAthlete extends Athlete {
    id: number;
    isRunning: boolean;
    hasStarted: boolean;
    runningTime: number;
    currLapTime: number;
    lastLapTime: number | null;
    lapCount: number;
    laps: number[];
    lapsShowing: boolean;

    startTimestamp?: number;
    lapStartTimestamp?: number;
}