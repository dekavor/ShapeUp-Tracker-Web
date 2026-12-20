import { Component, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { blobErrorMessage, errorMessage } from '../../core/api/error-message';
import { ExportFormat, ProjectsApi } from '../../core/api/projects.api';
import { TasksApi } from '../../core/api/tasks.api';
import { UseCasesApi } from '../../core/api/use-cases.api';
import { Pitch, PitchMove, Project, ProjectInput, canEdit, canManage, roleLabel, writtenParts } from '../../core/models/project';
import { Task, averageProgress, isCompleted } from '../../core/models/task';
import { UseCase, UseCaseInput, useCaseLabel } from '../../core/models/use-case';
import { Alert } from '../../shared/alert';
import { FileDownloader, fileSlug } from '../../shared/file-downloader';
import { ProgressBar } from '../../shared/progress-bar';
import { TagFilter, TagList, allTags, withTag } from '../../shared/tags';
import { TaskHill } from '../../shared/task-hill';
import { AdrSection } from '../adrs/adr-section';
import { MemberSection } from '../members/member-section';
import { UseCaseForm } from '../use-cases/use-case-form';
import { PitchStatusBadge } from '../../shared/pitch-status-badge';
import { PitchSection } from './pitch-section';
import { ProjectForm } from './project-form';

@Component({
  selector: 'app-project-detail-page',
  imports: [RouterLink, RouterLinkActive, Alert, ProjectForm, UseCaseForm, TaskHill, ProgressBar, AdrSection, PitchSection, TagList, TagFilter, MemberSection, PitchStatusBadge],
  template: `
    <a class="text-sm text-accent hover:underline" routerLink="/projects">← Projects</a>

    @if (error(); as message) {
      <div class="my-4"><app-alert [message]="message" /></div>
    }

    @if (project(); as p) {
      <header class="mb-6 mt-2 flex items-start justify-between gap-4">
        @if (editing()) {
          <div class="card w-full max-w-md">
            <app-project-form [initial]="p" [busy]="saving()" (saved)="saveProject($event)" (cancelled)="editing.set(false)" />
          </div>
        } @else {
          <div>
            <h1 class="flex flex-wrap items-center gap-2 text-2xl font-semibold">
              {{ p.name }}
              <app-pitch-status-badge [status]="p.pitchStatus" />
              @if (p.role !== 'OWNER') {
                <span class="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-normal text-ink-2">{{ roleLabel(p.role) }}</span>
              }
            </h1>
            <p class="muted text-sm">
              Appetite {{ p.appetiteWeeks }} {{ p.appetiteWeeks === 1 ? 'week' : 'weeks' }} · {{ totalHours() }} h estimated
            </p>
          </div>
          <div class="flex flex-wrap justify-end gap-2">
            <button class="btn-secondary" type="button" [disabled]="exporting()" (click)="exportProject(p, 'pdf')">
              {{ exporting() === 'pdf' ? 'Generating…' : 'Export PDF' }}
            </button>
            <button class="btn-secondary" type="button" [disabled]="exporting()" (click)="exportProject(p, 'latex')">Export LaTeX</button>
            @if (canEdit(p.role)) {
              <button class="btn-secondary" type="button" (click)="editing.set(true)">Edit</button>
            }
            @if (canManage(p.role)) {
              <button class="btn-danger" type="button" (click)="removeProject(p)">Delete</button>
            }
          </div>
        }
      </header>

      <nav class="mb-6 flex gap-1 border-b border-line" aria-label="Project sections">
        @for (item of tabs; track item.label) {
          <a
            class="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-ink-2 hover:text-ink"
            [routerLink]="linkTo(p.id, item.path)"
            routerLinkActive="!border-accent !text-ink"
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: true }"
            >{{ item.label }}{{ item.label === 'Pitch' ? ' ' + written(p) + '/4' : '' }}</a
          >
        }
      </nav>

      @if (!tab()) {
      <div class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="tile"><span class="muted text-xs uppercase tracking-wide">Appetite</span><span class="text-2xl font-semibold">{{ p.appetiteWeeks }} <span class="muted text-sm font-normal">wk</span></span></div>
        <div class="tile"><span class="muted text-xs uppercase tracking-wide">Use cases</span><span class="text-2xl font-semibold">{{ useCases().length }}</span></div>
        <div class="tile"><span class="muted text-xs uppercase tracking-wide">Tasks done</span><span class="text-2xl font-semibold">{{ completedCount() }} <span class="muted text-sm font-normal">/ {{ tasks().length }}</span></span></div>
        <div class="tile">
          <span class="muted text-xs uppercase tracking-wide">Progress</span>
          <span class="text-2xl font-semibold">{{ overall() }}%</span>
          <app-progress-bar [value]="overall()" label="Project progress" [showValue]="false" />
        </div>
      </div>

      <section class="card">
        <h2 class="mb-2 text-lg font-semibold">Hill chart</h2>
        <app-task-hill [tasks]="tasks()" [groups]="useCaseNames()" [readonly]="!canEdit(p.role)" (taskUpdated)="replaceTask($event)" (failed)="error.set($event)" />
      </section>
      }

      <!-- Hidden instead of removed, so a half-written pitch survives a tab change -->
      <app-pitch-section class="block" [hidden]="tab() !== 'pitch'" [project]="p" [editable]="canEdit(p.role)" [role]="p.role" [busy]="saving()" (saved)="savePitch($event)" (moved)="movePitch($event)" />

      @if (tab() === 'use-cases') {
      <section>
        <div class="mb-3 flex items-center justify-between">
          <h2 class="text-lg font-semibold">Use cases</h2>
          @if (!adding() && canEdit(p.role)) {
            <button class="btn-primary" type="button" (click)="adding.set(true)">Add use case</button>
          }
        </div>

        @if (adding()) {
          <div class="card mb-4">
            <app-use-case-form [busy]="saving()" (saved)="addUseCase($event)" (cancelled)="adding.set(false)" />
          </div>
        }

        <app-tag-filter [tags]="useCaseTags()" [(selected)]="tagFilter" />

        @if (useCases().length === 0) {
          <p class="card muted">No use cases yet.</p>
        } @else {
          <ul class="grid gap-3 md:grid-cols-2">
            @for (useCase of shownUseCases(); track useCase.id) {
              <li class="card space-y-2 transition hover:border-ink-3">
                <div class="flex items-center justify-between gap-3">
                  <a class="font-medium text-accent hover:underline" [routerLink]="['/use-cases', useCase.id]"><span class="muted mr-1 font-mono text-xs font-normal">{{ useCaseLabel(useCase.id) }}</span>{{ useCase.name }}</a>
                  <span class="muted shrink-0 text-sm">{{ useCase.level }} · {{ useCase.effortTimeHours }} h</span>
                </div>
                <app-tag-list [tags]="useCase.tags" />
                <app-progress-bar [value]="progressOf(useCase.id)" [label]="'Progress of ' + useCase.name" />
                <p class="muted text-xs">{{ doneIn(useCase.id) }} of {{ tasksOf(useCase.id).length }} tasks completed</p>
              </li>
            }
          </ul>
        }
      </section>
      }

      <!-- Hidden instead of removed, so the list is loaded once and a half-written ADR survives a tab change -->
      <app-adr-section class="block" [hidden]="tab() !== 'adrs'" [projectId]="p.id" [editable]="canEdit(p.role)" />

      @if (tab() === 'members') {
        <app-member-section [projectId]="p.id" [role]="p.role" (left)="leftProject()" />
      }
    } @else if (loading()) {
      <p class="muted mt-4">Loading…</p>
    }
  `,
})
export class ProjectDetailPage implements OnInit {
  /** Bound from the route parameter. */
  readonly id = input.required<string>();
  /** Bound from the route parameter. Without it the overview is shown. */
  readonly tab = input<'pitch' | 'use-cases' | 'adrs' | 'members'>();

  protected readonly tabs = [
    { label: 'Overview', path: [] as string[] },
    { label: 'Pitch', path: ['pitch'] },
    { label: 'Use cases', path: ['use-cases'] },
    { label: 'ADRs', path: ['adrs'] },
    { label: 'Members', path: ['members'] },
  ];

  private readonly pitchSection = viewChild(PitchSection);
  protected written(project: Project) {
    return writtenParts(project.pitch);
  }

  private readonly projects = inject(ProjectsApi);
  private readonly useCaseApi = inject(UseCasesApi);
  private readonly taskApi = inject(TasksApi);
  private readonly router = inject(Router);
  private readonly downloader = inject(FileDownloader);

  protected readonly project = signal<Project | null>(null);
  protected readonly useCases = signal<UseCase[]>([]);
  protected readonly tasks = signal<Task[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly editing = signal(false);
  protected readonly adding = signal(false);
  protected readonly exporting = signal<ExportFormat | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly useCaseLabel = useCaseLabel;
  protected readonly canEdit = canEdit;
  protected readonly canManage = canManage;
  protected readonly roleLabel = roleLabel;
  protected readonly tagFilter = signal<string | null>(null);
  protected readonly useCaseTags = computed(() => allTags(this.useCases()));
  protected readonly shownUseCases = computed(() => withTag(this.useCases(), this.tagFilter()));

  protected readonly useCaseNames = computed(() => Object.fromEntries(this.useCases().map((u) => [u.id, u.name])));

  protected readonly completedCount = computed(() => this.tasks().filter(isCompleted).length);
  protected readonly overall = computed(() => averageProgress(this.tasks()));

  protected linkTo(projectId: number, path: string[]) {
    return ['/projects', projectId, ...path];
  }

  protected tasksOf(useCaseId: number) {
    return this.tasks().filter((t) => t.useCaseId === useCaseId);
  }
  protected progressOf(useCaseId: number) {
    return averageProgress(this.tasksOf(useCaseId));
  }
  protected doneIn(useCaseId: number) {
    return this.tasksOf(useCaseId).filter(isCompleted).length;
  }
  protected replaceTask(updated: Task) {
    this.tasks.update((all) => all.map((t) => (t.id === updated.id ? updated : t)));
  }

  protected totalHours() {
    return this.useCases().reduce((sum, u) => sum + u.effortTimeHours, 0);
  }

  ngOnInit() {
    const id = Number(this.id());
    forkJoin({ project: this.projects.get(id), useCases: this.useCaseApi.listByProject(id) }).subscribe({
      next: ({ project, useCases }) => {
        this.project.set(project);
        this.useCases.set(useCases);
        this.loading.set(false);
        this.loadTasks(useCases);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  /** The hill chart is secondary: if tasks fail to load, the rest of the page still works. */
  private loadTasks(useCases: UseCase[]) {
    const requests = useCases.map((u) => this.taskApi.listByUseCase(u.id));
    (requests.length ? forkJoin(requests) : of([] as Task[][])).subscribe({
      next: (lists) => this.tasks.set(lists.flat()),
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  protected saveProject(input: ProjectInput) {
    this.run(this.projects.update(this.project()!.id, input), (updated) => {
      this.project.set(updated);
      this.editing.set(false);
    });
  }

  protected savePitch(pitch: Pitch) {
    this.run(this.projects.updatePitch(this.project()!.id, pitch), (updated) => {
      this.project.set(updated);
      this.pitchSection()?.editing.set(false);
    });
  }

  protected movePitch(move: PitchMove) {
    const project = this.project()!;
    // Betting, shelving and shipping are decisions about the team's time, so ask before making them
    if (move.ownerOnly && !confirm(`${move.action}: "${project.name}"?`)) {
      return;
    }
    this.run(this.projects.changePitchStatus(project.id, move.to), (updated) => this.project.set(updated));
  }

  protected addUseCase(input: UseCaseInput) {
    this.run(this.useCaseApi.create(this.project()!.id, input), (created) => {
      this.useCases.update((all) => [...all, created]);
      this.adding.set(false);
    });
  }

  protected exportProject(project: Project, format: ExportFormat) {
    this.exporting.set(format);
    this.error.set(null);
    this.projects.export(project.id, format).subscribe({
      next: (file) => {
        this.downloader.save(file, `${fileSlug(project.name)}.${format === 'pdf' ? 'pdf' : 'tex'}`);
        this.exporting.set(null);
      },
      error: async (e) => {
        this.error.set(await blobErrorMessage(e));
        this.exporting.set(null);
      },
    });
  }

  protected leftProject() {
    this.router.navigate(['/projects']);
  }

  protected removeProject(project: Project) {
    if (!confirm(`Delete "${project.name}" and everything inside it?`)) {
      return;
    }
    this.run(this.projects.delete(project.id), () => this.router.navigate(['/projects']));
  }

  private run<T>(request: Observable<T>, onSuccess: (value: T) => void) {
    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: (value) => {
        onSuccess(value);
        this.saving.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.saving.set(false);
      },
    });
  }
}
