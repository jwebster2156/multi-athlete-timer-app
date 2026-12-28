import { Athlete } from "./athlete";

export interface SelectableAthlete extends Athlete {
    isSelected: boolean;
    relayGroupId?: number;
    relayLeg?: number;
    relayTotalLegs?: number;
}