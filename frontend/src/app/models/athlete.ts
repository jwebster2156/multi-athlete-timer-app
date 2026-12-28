import { Team } from './team';

export interface Athlete {
    id?: number;
    firstName: string;
    lastName: string;
    team: Team | null;
}
