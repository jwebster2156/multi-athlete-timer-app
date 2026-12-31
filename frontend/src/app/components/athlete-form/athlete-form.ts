import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Athlete } from '../../models/athlete';
import { Team } from '../../models/team';
import { AthleteService } from '../../services/athlete-service';
import { UiFeedbackService } from '../../services/ui-feedback-service';

@Component({
  selector: 'app-athlete-form',
  imports: [FormsModule],
  templateUrl: './athlete-form.html',
  styleUrl: './athlete-form.css',
})
export class AthleteForm implements OnChanges, AfterViewInit {
  @ViewChild('firstNameInput') firstNameInput?: ElementRef<HTMLInputElement>;

  @Output() athleteSaved = new EventEmitter<void>();
  @Output() athleteCancelled = new EventEmitter<void>();
  @Input() athleteToEdit: Athlete | null = null;
  @Input() teams: Team[] = [];

  // Explicit string sentinel so the required select forces picking a team OR "No Team"
  selectedTeamValue: string = '';

  newAthlete: Athlete = {
    firstName: '',
    lastName: '',
    team: null,
  };

  isSubmitting: boolean = false;
  errorMessage: string | null = null;
  private backdropMouseDown: boolean = false;

  constructor(
    private athleteService: AthleteService,
    private feedback: UiFeedbackService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['athleteToEdit']) {
      return;
    }

    this.errorMessage = null;
    this.isSubmitting = false;

    if (this.athleteToEdit != null) {
      this.newAthlete = {
        id: this.athleteToEdit.id,
        firstName: this.athleteToEdit.firstName,
        lastName: this.athleteToEdit.lastName,
        team: this.athleteToEdit.team,
      };
      this.selectedTeamValue =
        this.athleteToEdit.team?.id != null ? String(this.athleteToEdit.team.id) : 'NO_TEAM';
    } else {
      this.resetForm();
    }
  }

  ngAfterViewInit(): void {
    queueMicrotask(() => {
      this.firstNameInput?.nativeElement.focus();
    });
  }

  get isEditMode(): boolean {
    return this.athleteToEdit !== null;
  }

  get isFormValid(): boolean {
    return (
      this.newAthlete.firstName.trim().length > 0 &&
      this.newAthlete.lastName.trim().length > 0 &&
      this.selectedTeamValue.length > 0
    );
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (!this.isSubmitting) {
      this.onCancelAthlete();
    }
  }

  onBackdropMouseDown(event: MouseEvent): void {
    this.backdropMouseDown = event.target === event.currentTarget;
  }

  onBackdropClick(event: MouseEvent): void {
    if (this.backdropMouseDown && event.target === event.currentTarget && !this.isSubmitting) {
      this.onCancelAthlete();
    }
    this.backdropMouseDown = false;
  }

  private buildAthletePayload(): Athlete {
    const team =
      this.selectedTeamValue === 'NO_TEAM' || !this.selectedTeamValue
        ? null
        : this.teams.find((t) => String(t.id) === this.selectedTeamValue) ?? null;

    return {
      ...this.newAthlete,
      firstName: this.newAthlete.firstName.trim(),
      lastName: this.newAthlete.lastName.trim(),
      team,
    };
  }

  onSubmit(): void {
    if (!this.isFormValid || this.isSubmitting) {
      return;
    }

    if (this.isEditMode) {
      this.onUpdateAthlete();
    } else {
      this.onAddAthlete();
    }
  }

  onAddAthlete(): void {
    this.isSubmitting = true;
    this.errorMessage = null;
    const payload = this.buildAthletePayload();

    this.athleteService.addAthlete(payload).subscribe({
      next: (athlete) => {
        this.isSubmitting = false;
        this.feedback.showToast(`${athlete.firstName} ${athlete.lastName} added!`, 'success');
        this.resetForm();
        this.athleteSaved.emit();
      },
      error: (err) => {
        console.error('Error adding athlete', err);
        this.isSubmitting = false;
        this.errorMessage =
          err?.error?.message ||
          (typeof navigator !== 'undefined' && !navigator.onLine
            ? "You're offline. Connect to the internet to add an athlete."
            : 'Failed to add athlete. Please try again.');
        this.cdr.detectChanges();
      },
    });
  }

  onUpdateAthlete(): void {
    this.isSubmitting = true;
    this.errorMessage = null;
    const payload = this.buildAthletePayload();

    this.athleteService.updateAthleteById(payload.id!, payload).subscribe({
      next: (athlete) => {
        this.isSubmitting = false;
        this.feedback.showToast(`${athlete.firstName} ${athlete.lastName} updated!`, 'success');
        this.resetForm();
        this.athleteSaved.emit();
      },
      error: (err) => {
        console.error('Error updating athlete', err);
        this.isSubmitting = false;
        this.errorMessage =
          err?.error?.message ||
          (typeof navigator !== 'undefined' && !navigator.onLine
            ? "You're offline. Connect to the internet to update this athlete."
            : 'Failed to update athlete. Please try again.');
        this.cdr.detectChanges();
      },
    });
  }

  onCancelAthlete(): void {
    if (this.isSubmitting) {
      return;
    }
    this.resetForm();
    this.athleteCancelled.emit();
  }

  resetForm(): void {
    this.newAthlete = { firstName: '', lastName: '', team: null };
    this.selectedTeamValue = '';
    this.errorMessage = null;
    this.isSubmitting = false;
  }
}
