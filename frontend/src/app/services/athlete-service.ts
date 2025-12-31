import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Athlete } from '../models/athlete';

@Injectable({
  providedIn: 'root',
})
export class AthleteService {

  // AthleteController URL
  private apiUrl: string = 'http://192.168.1.211:8080/api/athletes';
  
  // Inject HTTP client
  constructor(private http: HttpClient) {}

  // Service methods: send or receive data to or from controller

  getAthletes(): Observable<Athlete[]> {
    return this.http.get<Athlete[]>(this.apiUrl);
  }

  getAthleteById(id: number): Observable<Athlete> {
    return this.http.get<Athlete>(`${this.apiUrl}/${id}`);
  }

  addAthlete(athlete: Athlete): Observable<Athlete> {
    return this.http.post<Athlete>(this.apiUrl, athlete);
  }

  deleteAthleteById(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  updateAthleteById(id: number, athlete: Athlete): Observable<Athlete> {
    return this.http.put<Athlete>(`${this.apiUrl}/${id}`, athlete);
  }
  
}
