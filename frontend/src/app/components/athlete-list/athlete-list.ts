import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Athlete } from '../../models/athlete';
import { AthleteService } from '../../services/athlete-service';
import { TitleCasePipe } from '@angular/common';
import { AthleteForm } from '../athlete-form/athlete-form';

@Component({
  selector: 'app-athlete-list',
  imports: [AthleteForm, TitleCasePipe],
  templateUrl: './athlete-list.html',
  styleUrl: './athlete-list.css',
})
export class AthleteList implements OnInit {

  athletes: Athlete[] = [];
  isLoading: boolean = true;
  isAddFormVisible: boolean = false;
  selectedAthlete: Athlete | null = null;

  constructor(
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
        this.athletes = athleteList;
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

  onEditPressed(athlete: Athlete): void {
    this.selectedAthlete = athlete;
    this.isAddFormVisible = true;

    // Scroll to top of screen
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Deletes athlete from database when delete button is pressed
  onDeletePressed(id: number): void {
    if (confirm('Are you sure you want delete this athlete?')) {

      // Deletes the athlete by id
      this.athleteService.deleteAthleteById(id).subscribe({

        // Loads the updated athlete list
        next: () => {
          console.log(`Athlete with ID: ${id} deleted successfully`)
          this.loadAthletes();
        },
        error: (err) => {
          console.error('There was an error deleting the athlete:', err)
        }
      })
    }
  }

  toggleAddForm(): void {
    this.isAddFormVisible = !this.isAddFormVisible;
  }

  handleAthleteSaved(): void {
    this.loadAthletes();
    this.isAddFormVisible = false;
    this.selectedAthlete = null;
  }

  handleAthleteCancelled(): void {
    this.isAddFormVisible = false;
    console.log("Athlete changes successfully cancelled");
    this.selectedAthlete = null;
  }

}


