import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { Athlete } from '../../models/athlete';
import { Team } from '../../models/team';
import { AthleteService } from '../../services/athlete-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';
import { FormsModule } from '@angular/forms';


@Component({
  selector: 'app-athlete-form',
  imports: [FormsModule],
  templateUrl: './athlete-form.html',
  styleUrl: './athlete-form.css',
})
export class AthleteForm implements OnChanges {

  @Output() athleteSaved = new EventEmitter<void>();
  @Output() athleteCancelled = new EventEmitter<void>();
  @Input() athleteToEdit: Athlete | null = null;
  @Input() teams: Team[] = [];

  // Explicit string sentinel so the required select forces picking a team OR "No Team"
  selectedTeamValue: string = '';

  newAthlete: Athlete = {
    firstName: '',
    lastName: '',
    team: null
  };

  ngOnChanges(): void {
    if (this.athleteToEdit != null) {
      this.newAthlete.id = this.athleteToEdit.id;
      this.newAthlete.firstName = this.athleteToEdit.firstName;
      this.newAthlete.lastName = this.athleteToEdit.lastName;
      this.newAthlete.team = this.athleteToEdit.team;
      this.selectedTeamValue = this.athleteToEdit.team?.id != null
        ? String(this.athleteToEdit.team.id)
        : 'NO_TEAM';
    } else {
      this.resetForm();
    }
  }

  constructor(
    private athleteService: AthleteService,
    private feedback: UiFeedbackService
  ) {}

  private buildAthletePayload(): Athlete {
    const team = this.selectedTeamValue === 'NO_TEAM' || !this.selectedTeamValue
      ? null
      : this.teams.find(t => String(t.id) === this.selectedTeamValue) ?? null;

    return {
      ...this.newAthlete,
      team
    };
  }

  onAddAthlete(): void {
    const payload = this.buildAthletePayload();
    this.athleteService.addAthlete(payload).subscribe({
      next: (athlete) => {
        console.log('Athlete successfully added:', athlete);
        this.feedback.showToast(`${athlete.firstName} ${athlete.lastName} added!`, 'success');
        this.resetForm();
        this.athleteSaved.emit();
      },
      error: () => {
        this.feedback.showToast('Failed to add athlete.', 'danger');
      }
    });
  }

  onUpdateAthlete(): void {
    const payload = this.buildAthletePayload();
    this.athleteService.updateAthleteById(payload.id!, payload).subscribe({
      next: (athlete) => {
        console.log('Athlete successfully updated:', athlete);
        this.feedback.showToast(`${athlete.firstName} ${athlete.lastName} updated!`, 'success');
        this.resetForm();
        this.athleteSaved.emit();
      },
      error: () => {
        this.feedback.showToast('Failed to update athlete.', 'danger');
      }
    });
  }

  onCancelAthlete(): void {
    this.resetForm();
    this.athleteCancelled.emit();
  }

  resetForm(): void {
    this.newAthlete = { firstName: '', lastName: '', team: null };
    this.selectedTeamValue = '';
  }
}
