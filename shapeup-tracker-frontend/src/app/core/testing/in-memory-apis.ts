import { HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { AdrsApi } from '../api/adrs.api';
import { MembersApi } from '../api/members.api';
import { ExportFormat, ProjectsApi } from '../api/projects.api';
import { TasksApi } from '../api/tasks.api';
import { UseCasesApi } from '../api/use-cases.api';
import { Adr, AdrInput } from '../models/adr';
import { Member, UserSummary } from '../models/member';
import { Pitch, PitchStatus, Project, ProjectInput, ProjectRole } from '../models/project';
import { Task, TaskInput } from '../models/task';
import { UseCase, UseCaseInput } from '../models/use-case';

/** Test doubles that behave like the backend, so component specs need no mocks or HTTP. */

const NOW = '2026-01-01T00:00:00Z';

export function apiError(message: string, status = 400): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { message } });
}

abstract class InMemory {
  /** When set, the next call fails with this error. */
  failNext: HttpErrorResponse | null = null;
  protected nextId = 1;

  protected respond<T>(produce: () => T): Observable<T> {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      return throwError(() => error);
    }
    return of(produce());
  }
}

export class InMemoryProjectsApi extends InMemory implements ProjectsApi {
  projects: Project[] = [];

  /** Stores a project with a chosen id and role, e.g. the project a use case under test belongs to. */
  seed(id: number, role: ProjectRole = 'OWNER', name = `Project ${id}`): Project {
    const project: Project = { id, name, appetiteWeeks: 6, pitch: { problem: '', solution: '', rabbitHoles: '', noGos: '' }, createdAt: NOW, updatedAt: NOW, role, pitchStatus: 'SHAPING' };
    this.projects.push(project);
    return project;
  }

  list() {
    return this.respond(() => [...this.projects]);
  }
  get(id: number) {
    return this.respond(() => this.projects.find((p) => p.id === id)!);
  }
  create(input: ProjectInput) {
    return this.respond(() => {
      const project: Project = { id: this.nextId++, ...input, pitch: { problem: '', solution: '', rabbitHoles: '', noGos: '' }, createdAt: NOW, updatedAt: NOW, role: 'OWNER', pitchStatus: 'SHAPING' };
      this.projects.push(project);
      return project;
    });
  }
  update(id: number, input: ProjectInput) {
    return this.respond(() => {
      const index = this.projects.findIndex((p) => p.id === id);
      this.projects[index] = { ...this.projects[index], ...input };
      return this.projects[index];
    });
  }
  updatePitch(id: number, pitch: Pitch) {
    return this.respond(() => {
      const index = this.projects.findIndex((p) => p.id === id);
      this.projects[index] = { ...this.projects[index], pitch };
      return this.projects[index];
    });
  }
  changePitchStatus(id: number, pitchStatus: PitchStatus) {
    return this.respond(() => {
      const index = this.projects.findIndex((p) => p.id === id);
      this.projects[index] = { ...this.projects[index], pitchStatus };
      return this.projects[index];
    });
  }
  delete(id: number) {
    return this.respond(() => {
      this.projects = this.projects.filter((p) => p.id !== id);
    });
  }
  export(id: number, format: ExportFormat) {
    return this.respond(() => new Blob([`${format} of project ${id}`]));
  }
}

export class InMemoryUseCasesApi extends InMemory implements UseCasesApi {
  useCases: UseCase[] = [];

  listByProject(projectId: number) {
    return this.respond(() => this.useCases.filter((u) => u.projectId === projectId));
  }
  get(id: number) {
    return this.respond(() => this.useCases.find((u) => u.id === id)!);
  }
  create(projectId: number, input: UseCaseInput) {
    return this.respond(() => {
      const useCase = { id: this.nextId++, projectId, ...input, createdAt: NOW, updatedAt: NOW };
      this.useCases.push(useCase);
      return useCase;
    });
  }
  update(id: number, input: UseCaseInput) {
    return this.respond(() => {
      const index = this.useCases.findIndex((u) => u.id === id);
      this.useCases[index] = { ...this.useCases[index], ...input };
      return this.useCases[index];
    });
  }
  delete(id: number) {
    return this.respond(() => {
      this.useCases = this.useCases.filter((u) => u.id !== id);
    });
  }
}

export class InMemoryTasksApi extends InMemory implements TasksApi {
  tasks: Task[] = [];
  /** Who an assigneeId refers to, like the project members the backend looks up. */
  users: Record<string, UserSummary> = {};

  private assignee(input: TaskInput): UserSummary | null {
    return input.assigneeId ? (this.users[input.assigneeId] ?? { id: input.assigneeId, name: input.assigneeId }) : null;
  }

  listByUseCase(useCaseId: number) {
    return this.respond(() => this.tasks.filter((t) => t.useCaseId === useCaseId));
  }
  create(useCaseId: number, input: TaskInput) {
    return this.respond(() => {
      const task: Task = {
        id: this.nextId++,
        useCaseId,
        name: input.name,
        description: input.description ?? null,
        assignee: this.assignee(input),
        progress: 0,
        color: '#3987e5',
        tags: input.tags ?? [],
        createdAt: NOW,
        updatedAt: NOW,
      };
      this.tasks.push(task);
      return task;
    });
  }
  update(id: number, input: TaskInput) {
    return this.respond(() => {
      const index = this.tasks.findIndex((t) => t.id === id);
      this.tasks[index] = {
        ...this.tasks[index],
        name: input.name,
        description: input.description ?? null,
        assignee: this.assignee(input),
        tags: input.tags ?? [],
      };
      return this.tasks[index];
    });
  }
  updateProgress(id: number, progress: number) {
    return this.respond(() => {
      const index = this.tasks.findIndex((t) => t.id === id);
      this.tasks[index] = { ...this.tasks[index], progress };
      return this.tasks[index];
    });
  }
  delete(id: number) {
    return this.respond(() => {
      this.tasks = this.tasks.filter((t) => t.id !== id);
    });
  }
}

export class InMemoryAdrsApi extends InMemory implements AdrsApi {
  adrs: Adr[] = [];

  listByProject(projectId: number) {
    return this.respond(() => this.adrs.filter((a) => a.projectId === projectId));
  }
  get(id: number) {
    return this.respond(() => this.adrs.find((a) => a.id === id)!);
  }
  create(projectId: number, input: AdrInput) {
    return this.respond(() => {
      const number = Math.max(0, ...this.adrs.filter((a) => a.projectId === projectId).map((a) => a.number)) + 1;
      const adr = { id: this.nextId++, projectId, number, ...input, createdAt: NOW, updatedAt: NOW };
      this.adrs.push(adr);
      return adr;
    });
  }
  update(id: number, input: AdrInput) {
    return this.respond(() => {
      const index = this.adrs.findIndex((a) => a.id === id);
      this.adrs[index] = { ...this.adrs[index], ...input };
      return this.adrs[index];
    });
  }
  delete(id: number) {
    return this.respond(() => {
      this.adrs = this.adrs.filter((a) => a.id !== id);
    });
  }
}

export class InMemoryMembersApi extends InMemory implements MembersApi {
  /** Members per project id. */
  members: Record<number, Member[]> = {};
  /** People who have signed in, by email: only they can be added. */
  knownUsers: Record<string, { id: string; name: string }> = {};

  list(projectId: number) {
    return this.respond(() => [...(this.members[projectId] ?? [])]);
  }
  add(projectId: number, email: string, role: ProjectRole) {
    const known = this.knownUsers[email.trim().toLowerCase()];
    if (!known) {
      return throwError(() => apiError(`No user with email ${email} has signed in yet.`, 404));
    }
    return this.respond(() => {
      const member: Member = { user: { ...known, email: email.trim().toLowerCase() }, role };
      this.members[projectId] = [...(this.members[projectId] ?? []), member];
      return member;
    });
  }
  changeRole(projectId: number, userId: string, role: ProjectRole) {
    return this.respond(() => {
      const list = this.members[projectId] ?? [];
      const changed = { ...list.find((m) => m.user.id === userId)!, role };
      this.members[projectId] = list.map((m) => (m.user.id === userId ? changed : m));
      return changed;
    });
  }
  remove(projectId: number, userId: string) {
    return this.respond(() => {
      this.members[projectId] = (this.members[projectId] ?? []).filter((m) => m.user.id !== userId);
    });
  }
}

export const sampleAdrInput: AdrInput = {
  title: 'Use Keycloak',
  status: 'ACCEPTED',
  decidedOn: '2026-01-15',
  context: 'Several users',
  decision: 'Delegate authentication',
  consequences: 'One more service',
  supersededById: null,
};

export const sampleUseCaseInput: UseCaseInput = {
  name: 'Pay an invoice',
  actors: 'Customer',
  scope: 'Billing',
  level: 'User goal',
  flowPreconditions: 'An open invoice',
  flowPostconditions: 'Invoice paid',
  flowBriefCourseAction: 'Pick and pay',
  effortTimeHours: 16,
  tags: [],
};
