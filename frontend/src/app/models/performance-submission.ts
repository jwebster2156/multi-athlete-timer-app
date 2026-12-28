export interface PerformanceSubmission {
    athleteId: number;
    laps: number[];
    totalTimeMillis: number;
    relayGroupId?: number;
    relayLeg?: number;
    relayTotalLegs?: number;
}
