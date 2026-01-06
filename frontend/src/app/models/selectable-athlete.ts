import { Athlete } from "./athlete";

export interface SelectableAthlete extends Athlete {
    isSelected: boolean;
}