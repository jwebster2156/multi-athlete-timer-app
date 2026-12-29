import { Routes } from '@angular/router';
import { AthleteList } from './components/athlete-list/athlete-list';
import { RaceTimer } from './components/race-timer/race-timer';
import { RaceList } from './components/race-list/race-list';

export const routes: Routes = [

    { path: 'athlete-roster', component: AthleteList },

    { path: 'race-timer', component: RaceTimer},

    { path: 'races', component: RaceList },

    { path: '', redirectTo: 'race-timer', pathMatch: 'full' },

    { path: '**', redirectTo: 'race-timer' }

];
