import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AthleteList } from "./components/athlete-list/athlete-list";

@Component({
  selector: 'app-root',
  imports: [AthleteList],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('frontend');
}
