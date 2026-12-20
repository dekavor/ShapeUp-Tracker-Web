import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/api/error-message';
import { ProjectsApi } from '../../core/api/projects.api';
import { Project, ProjectInput, canManage, roleLabel } from '../../core/models/project';
import { PitchStatusBadge } from '../../shared/pitch-status-badge';
import { Alert } from '../../shared/alert';
import { ProjectForm } from './project-form';

@Component({
  selector: 'app-projects-page',
  imports: [RouterLink, Alert, ProjectForm, PitchStatusBadge],
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Projects</h1>

    <div class="mb-6 grid grid-cols-2 gap-3">
      <div class="tile"><span class="muted text-xs uppercase tracking-wide">Projects</span><span class="text-2xl font-semibold">{{ projects().length }}</span></div>
      <div class="tile"><span class="muted text-xs uppercase tracking-wide">Total appetite</span><span class="text-2xl font-semibold">{{ totalWeeks() }} <span class="muted text-sm font-normal">wk</span></span></div>
    </div>

    @if (error(); as message) {
      <div class="mb-4"><app-alert [message]="message" /></div>
    }

    <div class="grid gap-6 md:grid-cols-3">
      <section class="md:col-span-2">
        @if (loading()) {
          <p class="muted">Loading…</p>
        } @else if (projects().length === 0) {
          <p class="card muted">No projects yet. Create the first one.</p>
        } @else {
          <ul class="space-y-3">
            @for (project of projects(); track project.id) {
              <li class="card flex items-center justify-between">
                <a class="font-medium text-accent hover:underline" [routerLink]="['/projects', project.id]">{{ project.name }}</a>
                <span class="flex items-center gap-3">
                  <app-pitch-status-badge [status]="project.pitchStatus" />
                  @if (project.role !== 'OWNER') {
                    <span class="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-ink-2">{{ roleLabel(project.role) }}</span>
                  }
                  <span class="text-sm muted">{{ project.appetiteWeeks }} {{ project.appetiteWeeks === 1 ? 'week' : 'weeks' }}</span>
                  @if (canManage(project.role)) {
                    <button class="btn-danger" type="button" (click)="remove(project)">Delete</button>
                  }
                </span>
              </li>
            }
          </ul>
        }
      </section>

      <section class="card h-fit">
        <h2 class="mb-3 font-semibold">New project</h2>
        <app-project-form [busy]="saving()" (saved)="create($event)" />
      </section>
    </div>
  `,
})
export class ProjectsPage implements OnInit {
  private readonly api = inject(ProjectsApi);
  private readonly form = viewChild.required(ProjectForm);

  protected readonly canManage = canManage;
  protected readonly roleLabel = roleLabel;
  protected readonly projects = signal<Project[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected totalWeeks() {
    return this.projects().reduce((sum, p) => sum + p.appetiteWeeks, 0);
  }

  ngOnInit() {
    this.api.list().subscribe({
      next: (projects) => {
        this.projects.set(projects);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected create(input: ProjectInput) {
    this.saving.set(true);
    this.error.set(null);
    this.api.create(input).subscribe({
      next: (created) => {
        this.projects.update((all) => [...all, created]);
        this.form().reset();
        this.saving.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.saving.set(false);
      },
    });
  }

  protected remove(project: Project) {
    if (!confirm(`Delete "${project.name}" and everything inside it?`)) {
      return;
    }
    this.error.set(null);
    this.api.delete(project.id).subscribe({
      next: () => this.projects.update((all) => all.filter((p) => p.id !== project.id)),
      error: (e) => this.error.set(errorMessage(e)),
    });
  }
}
