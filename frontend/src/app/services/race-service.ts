import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { RaceSubmission } from '../models/race-submission';

@Injectable({
  providedIn: 'root',
})
export class RaceService {

  // RaceController URL
  private apiUrl: string = 'http://192.168.1.211:8080/api/races';

  // Inject HTTP client
  constructor(private http: HttpClient) {}

  // Send race object to controller
  submitResults(raceSubmission: RaceSubmission): Observable<RaceSubmission> {
    return this.http.post<RaceSubmission>(this.apiUrl, raceSubmission);
  }

}
