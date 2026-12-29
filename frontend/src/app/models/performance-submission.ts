export interface PerformanceSubmission {
    athleteId: number | null;
    guestName?: string | null;
    laps: number[];
    totalTimeMillis: number;
    relayGroupId?: number;
    relayLeg?: number;
    relayTotalLegs?: number;
}
