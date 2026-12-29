import { Athlete } from './athlete';

export interface PerformanceRecord {
    id: number;
    athlete: Athlete | null;
    guestName?: string | null;
    totalTimeMillis: number;
    laps: number[];
    relayGroupId?: number | null;
    relayLeg?: number | null;
    relayTotalLegs?: number | null;
}

export interface RaceRecord {
    id: number;
    raceName: string;
    startTime: string;
    performances: PerformanceRecord[];
}
