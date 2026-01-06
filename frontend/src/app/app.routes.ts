import { Routes } from '@angular/router';
import { RaceSetup } from './components/race-setup/race-setup';
import { AthleteList } from './components/athlete-list/athlete-list';
import { RaceTimer } from './components/race-timer/race-timer';

export const routes: Routes = [

    { path: 'race-setup', component: RaceSetup },

    { path: 'athlete-roster', component: AthleteList },

    { path: 'race-timer', component: RaceTimer},

    { path: '', redirectTo: 'athlete-roster', pathMatch: 'full' },

    { path: '**', redirectTo: 'athlete-roster' }

];
