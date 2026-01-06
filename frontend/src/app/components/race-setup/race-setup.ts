import { ChangeDetectorRef, Component } from '@angular/core';
import { AthleteService } from '../../services/athlete-service';
import { TitleCasePipe } from '@angular/common';
import { SelectableAthlete } from '../../models/selectable-athlete';
import { Router, RouterLink } from "@angular/router";
import { FormsModule } from '@angular/forms';
import { RaceService } from '../../services/race-service';

@Component({
  selector: 'app-race-setup',
  imports: [TitleCasePipe, RouterLink, FormsModule],
  templateUrl: './race-setup.html',
  styleUrl: './race-setup.css',
})
export class RaceSetup {

  selectableAthletes: SelectableAthlete[] = [];
  isLoading: boolean = true;
  selectedCount: number = 0;

  constructor(
    private athleteService: AthleteService,
    private raceService: RaceService,
    private router: Router,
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
          isSelected: false
        }));
        
        this.isLoading = false;

        console.log('Successfully retrieved athletes:', athleteList)

        // Detect changes (so that err doesn't get displayed before data can load)
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading athlete list', err)
      }
    })
  }

  // Check how many athletes have been selected (whenever the user clicks a checkbox)
  updateSelectedCount(): void {
    let count: number = 0;

    for (let athlete of this.selectableAthletes) {
      if (athlete.isSelected === true) {
        count += 1;
      }
    }

    this.selectedCount = count;
  }

  // Fills list with only selected athletes, sends it to the race-service, and navigates to the race timer page
  onConfirmSelection(): void {
    const selectedAthletes = this.selectableAthletes.filter(athlete => athlete.isSelected);
    this.raceService.initializeRace(selectedAthletes);
    this.router.navigate(['race-timer']);
  }

}
