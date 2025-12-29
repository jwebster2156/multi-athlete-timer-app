import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Athlete } from '../../models/athlete';
import { AthleteService } from '../../services/athlete-service';
import { FormsModule } from '@angular/forms';


@Component({
  selector: 'app-athlete-form',
  imports: [FormsModule],
  templateUrl: './athlete-form.html',
  styleUrl: './athlete-form.css',
})
export class AthleteForm {

  @Output() athleteSaved = new EventEmitter<void>();
  @Output() athleteCancelled = new EventEmitter<void>();
  @Input() athleteToEdit: Athlete | null = null;

  newAthlete: Athlete = {
    firstName: '',
    lastName: '',
    gender: ''
  }

  // When the parent inputs Athlete object into athleteToEdit, the data is copied to newAthlete so it can be displayed in form.
  // This happens when user hit "Edit" next to an athlete entry on the athlete-list page.
  ngOnChanges(): void {
    if (this.athleteToEdit != null) {
      this.newAthlete.id = this.athleteToEdit.id;
      this.newAthlete.firstName = this.athleteToEdit.firstName;
      this.newAthlete.lastName = this.athleteToEdit.lastName;
      this.newAthlete.gender = this.athleteToEdit.gender;
    }
  }

  // Service injection
  constructor(private athleteService: AthleteService) {}

  // Sends new athlete from html form to database with POST request
  onAddAthlete(): void {
    this.athleteService.addAthlete(this.newAthlete).subscribe({
      next: (athlete) => {
        console.log('Athlete succesfully added:', athlete)

        // Clears the current athlete object
        this.resetForm();

        // Tells athlete-list component that new athlete was added and a refresh is needed
        this.athleteSaved.emit();
      },
      error: (err) => {
        console.log('There was an error adding the athlete')
      }
    });
  }

  // Updates athlete from html form to database with PUT request
  onUpdateAthlete(): void {
    this.athleteService.updateAthleteById(this.newAthlete.id!, this.newAthlete).subscribe({
      next: (athlete) => {
        console.log('Athlete successfully updated:', athlete)

        // Clears the current athlete object
        this.resetForm();

        // Tells athlete-list component that new athlete was added and a refresh is needed
        this.athleteSaved.emit();
      },
      error: (err) => {
        console.log('There was an error updating the athlete')
      }
    });
  }

  // Cancels new athlete creation and notifies the html page 
  onCancelAthlete(): void {
    // Clears the current athlete object
    this.resetForm;

    // Notify athlete-list html page to remove the add athlete form 
    this.athleteCancelled.emit();
  }

  resetForm(): void {
     this.newAthlete = {firstName: '', lastName: '', gender: ''};
   }
}