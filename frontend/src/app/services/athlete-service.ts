import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Athlete } from '../models/athlete';
import { AthletePerformance } from '../models/athlete-performance';
import { environment } from '../../environments/environment';
import { RosterImportResult, RosterImportRow } from '../utils/roster-import';

@Injectable({
  providedIn: 'root',
})
export class AthleteService {

  // AthleteController URL
  private apiUrl: string = `${environment.apiBaseUrl}/athletes`;
  cachedAthletes: Athlete[] | null = null;

  // Inject HTTP client
  constructor(private http: HttpClient) {}

  clearCache(): void {
    this.cachedAthletes = null;
  }

  // Service methods: send or receive data to or from controller

  getAthletes(): Observable<Athlete[]> {
    return this.http.get<Athlete[]>(this.apiUrl).pipe(
      tap((athletes) => (this.cachedAthletes = athletes))
    );
  }

  getAthleteById(id: number): Observable<Athlete> {
    return this.http.get<Athlete>(`${this.apiUrl}/${id}`);
  }

  addAthlete(athlete: Athlete): Observable<Athlete> {
    return this.http.post<Athlete>(this.apiUrl, athlete);
  }

  importAthletes(rows: RosterImportRow[]): Observable<RosterImportResult> {
    return this.http.post<RosterImportResult>(`${this.apiUrl}/import`, rows);
  }

  deleteAthleteById(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  updateAthleteById(id: number, athlete: Athlete): Observable<Athlete> {
    return this.http.put<Athlete>(`${this.apiUrl}/${id}`, athlete);
  }

  getAthletePerformances(id: number): Observable<AthletePerformance[]> {
    return this.http.get<AthletePerformance[]>(`${this.apiUrl}/${id}/performances`);
  }

}
