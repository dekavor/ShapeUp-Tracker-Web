import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Pitch, PitchStatus, Project, ProjectInput } from '../models/project';
import { API_BASE_URL } from './api-base-url';

export type ExportFormat = 'pdf' | 'latex';

/**
 * What the UI needs from the projects backend. Components depend on this abstraction,
 * so tests (or another transport) can swap the implementation.
 */
export abstract class ProjectsApi {
  abstract list(): Observable<Project[]>;
  abstract get(id: number): Observable<Project>;
  abstract create(input: ProjectInput): Observable<Project>;
  abstract update(id: number, input: ProjectInput): Observable<Project>;
  abstract updatePitch(id: number, pitch: Pitch): Observable<Project>;
  abstract changePitchStatus(id: number, status: PitchStatus): Observable<Project>;
  abstract delete(id: number): Observable<void>;
  /** The project's use cases as a document. */
  abstract export(id: number, format: ExportFormat): Observable<Blob>;
}

@Injectable()
export class HttpProjectsApi extends ProjectsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/projects`;

  list() {
    return this.http.get<Project[]>(this.url);
  }
  get(id: number) {
    return this.http.get<Project>(`${this.url}/${id}`);
  }
  create(input: ProjectInput) {
    return this.http.post<Project>(this.url, input);
  }
  update(id: number, input: ProjectInput) {
    return this.http.put<Project>(`${this.url}/${id}`, input);
  }
  updatePitch(id: number, pitch: Pitch) {
    return this.http.put<Project>(`${this.url}/${id}/pitch`, pitch);
  }
  changePitchStatus(id: number, status: PitchStatus) {
    return this.http.put<Project>(`${this.url}/${id}/pitch/status`, { status });
  }
  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
  export(id: number, format: ExportFormat) {
    return this.http.get(`${this.url}/${id}/export/${format}`, { responseType: 'blob' });
  }
}
