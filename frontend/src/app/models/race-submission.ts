import { PerformanceSubmission } from "./performance-submission";

export interface RaceSubmission {
    id? : number;
    raceName: string;
    startTime: string;
    performances: PerformanceSubmission[];
}