import { Routes } from '@angular/router';
import { RaceSetup } from './components/race-setup/race-setup';
import { AthleteList } from './components/athlete-list/athlete-list';

export const routes: Routes = [

    { path: 'race-setup', component: RaceSetup },

    { path: 'athlete-roster', component: AthleteList },

    { path: '', redirectTo: 'athlete-roster', pathMatch: 'full' },

    { path: '**', redirectTo: 'athlete-roster' }

];
