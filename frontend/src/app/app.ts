import { Component, signal } from '@angular/core';
import { RouterModule, RouterOutlet } from '@angular/router';
import { UiFeedback } from './components/ui-feedback/ui-feedback';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterModule, UiFeedback],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('frontend');
}
