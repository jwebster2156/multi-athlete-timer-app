import { ChangeDetectorRef, Component } from '@angular/core';
import { RaceService } from '../../services/race-service';
import { AthleteService } from '../../services/athlete-service';
import { TitleCasePipe } from '@angular/common';
import { SelectableAthlete } from '../../models/selectable-athlete';
import { RouterLink } from "@angular/router";

@Component({
  selector: 'app-race-setup',
  imports: [TitleCasePipe, RouterLink],
  templateUrl: './race-setup.html',
  styleUrl: './race-setup.css',
})
export class RaceSetup {

  selectableAthletes: SelectableAthlete[] = [];

  constructor(
    private raceService: RaceService,
    private athleteService: AthleteService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAthletes();
  }

  // Loads all athletes from database
  loadAthletes(): void {
    this.athleteService.getAthletes().subscribe({

      // Backend responds with list of athletes which are saved into local variable
      next: (athleteList) => {
        this.selectableAthletes = athleteList.map(athlete => ({
          ...athlete,
          selected: false
        }));

        console.log('Successfully retrieved athletes:', athleteList)

        // Detect changes (so that err doesn't get displayed before data can load)
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading athlete list', err)
      }
    })
  }

}
