import { Routes } from '@angular/router';
import { AthleteList } from './components/athlete-list/athlete-list';
import { RaceTimer } from './components/race-timer/race-timer';
import { RaceList } from './components/race-list/race-list';
import { Privacy } from './components/privacy/privacy';
import { Terms } from './components/terms/terms';
import { Account } from './components/account/account';

export const routes: Routes = [

    { path: 'athlete-roster', component: AthleteList },

    { path: 'timer', component: RaceTimer },

    { path: 'results', component: RaceList },

    { path: 'race-timer', redirectTo: 'timer', pathMatch: 'full' },

    { path: 'races', redirectTo: 'results', pathMatch: 'full' },

    { path: 'privacy', component: Privacy },

    { path: 'terms', component: Terms },

    { path: 'account', component: Account },

    { path: '', redirectTo: 'timer', pathMatch: 'full' },

    { path: '**', redirectTo: 'timer' }

];
