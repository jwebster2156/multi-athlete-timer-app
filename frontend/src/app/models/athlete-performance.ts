import { PerformanceRecord } from './race-record';

export interface AthletePerformance {
    performanceId: number;
    raceId: number;
    raceName: string;
    startTime: string;
    totalTimeMillis: number;
    laps: number[];
    relayGroupId?: number | null;
    relayLeg?: number | null;
    relayTotalLegs?: number | null;
    relayLegs: PerformanceRecord[];
}
