import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { vi } from 'vitest';
import { AdrsApi } from '../../core/api/adrs.api';
import { MembersApi } from '../../core/api/members.api';
import { ProjectsApi } from '../../core/api/projects.api';
import { TasksApi } from '../../core/api/tasks.api';
import { UseCasesApi } from '../../core/api/use-cases.api';
import {
  InMemoryAdrsApi,
  InMemoryMembersApi,
  InMemoryProjectsApi,
  InMemoryTasksApi,
  InMemoryUseCasesApi,
  apiError,
  sampleUseCaseInput,
} from '../../core/testing/in-memory-apis';
import { Auth } from '../../core/auth/auth';
import { InMemoryAuth } from '../../core/testing/in-memory-auth';
import { FileDownloader } from '../../shared/file-downloader';
import { ProjectDetailPage } from './project-detail-page';

describe('ProjectDetailPage', () => {
  let projects: InMemoryProjectsApi;
  let useCases: InMemoryUseCasesApi;
  let fixture: ComponentFixture<ProjectDetailPage>;
  const el = () => fixture.nativeElement as HTMLElement;

  async function render(id = '1', tab?: 'pitch' | 'use-cases' | 'adrs' | 'members') {
    fixture = TestBed.createComponent(ProjectDetailPage);
    fixture.componentRef.setInput('id', id);
    fixture.componentRef.setInput('tab', tab);
    await fixture.whenStable();
  }

  beforeEach(() => {
    projects = new InMemoryProjectsApi();
    useCases = new InMemoryUseCasesApi();
    projects.create({ name: 'Billing', appetiteWeeks: 6 }).subscribe();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: ProjectsApi, useValue: projects },
        { provide: UseCasesApi, useValue: useCases },
        { provide: TasksApi, useValue: new InMemoryTasksApi() },
        { provide: AdrsApi, useValue: new InMemoryAdrsApi() },
        { provide: MembersApi, useValue: new InMemoryMembersApi() },
        { provide: Auth, useValue: new InMemoryAuth() },
      ],
    });
  });

  it('shows a viewer what the project holds but no way to change it', async () => {
    projects.projects[0] = { ...projects.projects[0], role: 'VIEWER' };
    await render('1', 'use-cases');

    const labels = [...el().querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(el().textContent).toContain('Viewer');
    expect(labels).toContain('Export PDF');
    expect(labels).not.toContain('Edit');
    expect(labels).not.toContain('Delete');
    expect(labels).not.toContain('Add use case');
    expect(labels).not.toContain('Edit pitch');
  });

  it('lets editors change content but not delete the project', async () => {
    projects.projects[0] = { ...projects.projects[0], role: 'EDITOR' };
    await render('1', 'use-cases');

    const labels = [...el().querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(labels).toContain('Edit');
    expect(labels).toContain('Add use case');
    expect(labels).not.toContain('Delete');
  });

  it('shows the members tab', async () => {
    await render('1', 'members');

    expect(el().querySelector('app-member-section')).not.toBeNull();
  });

  it('shows the project with its use cases and total effort', async () => {
    useCases.create(1, sampleUseCaseInput).subscribe();
    useCases.create(1, { ...sampleUseCaseInput, name: 'Refund', effortTimeHours: 4 }).subscribe();
    await render('1', 'use-cases');

    expect(el().textContent).toContain('Billing');
    expect(el().textContent).toContain('Pay an invoice');
    expect(el().textContent).toContain('Refund');
    expect(el().textContent).toContain('20 h estimated');
    expect(el().textContent).toContain('UC-1');
  });

  it('downloads the export with a file name taken from the project', async () => {
    const save = vi.spyOn(TestBed.inject(FileDownloader), 'save').mockImplementation(() => {});
    await render();

    for (const label of ['Export PDF', 'Export LaTeX']) {
      Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!.click();
      await fixture.whenStable();
    }

    expect(save.mock.calls.map((call) => call[1])).toEqual(['billing.pdf', 'billing.tex']);
  });

  it('shows the error when the project does not exist', async () => {
    projects.failNext = apiError('Project 9 not found', 404);
    await render('9');

    expect(el().querySelector('[role=alert]')?.textContent).toContain('Project 9 not found');
  });

  it('edits the project in place', async () => {
    await render();
    [...el().querySelectorAll('button')].find((b) => b.textContent === 'Edit')!.click();
    await fixture.whenStable();

    const name = el().querySelector<HTMLInputElement>('[formControlName=name]')!;
    expect(name.value).toBe('Billing');
    name.value = 'Invoicing';
    name.dispatchEvent(new Event('input'));
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(projects.projects[0].name).toBe('Invoicing');
    expect(el().querySelector('h1')?.textContent).toContain('Invoicing');
  });

  it('adds a use case', async () => {
    await render('1', 'use-cases');
    [...el().querySelectorAll('button')].find((b) => b.textContent === 'Add use case')!.click();
    await fixture.whenStable();

    for (const [control, value] of Object.entries({ ...sampleUseCaseInput, effortTimeHours: '8', tags: 'Billing, API' })) {
      const field = el().querySelector<HTMLInputElement>(`[formControlName=${control}]`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(useCases.useCases).toHaveLength(1);
    expect(useCases.useCases[0]).toMatchObject({ projectId: 1, name: 'Pay an invoice', effortTimeHours: 8, tags: ['billing', 'api'] });
    expect(el().textContent).toContain('Pay an invoice');
  });

  it('deletes the project and goes back to the list', async () => {
    await render();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    [...el().querySelectorAll('button')].find((b) => b.textContent === 'Delete')!.click();
    await fixture.whenStable();

    expect(projects.projects).toHaveLength(0);
    expect(navigate).toHaveBeenCalledWith(['/projects']);
  });

  it('summarises task progress for the project and each use case', async () => {
    useCases.create(1, sampleUseCaseInput).subscribe(); // id 1 in the use case double
    const tasks = TestBed.inject(TasksApi) as InMemoryTasksApi;
    tasks.create(1, { name: 'A' }).subscribe();
    tasks.create(1, { name: 'B' }).subscribe();
    tasks.updateProgress(tasks.tasks[0].id, 100).subscribe();
    await render();

    expect(el().textContent).toContain('1 / 2');
    expect(el().textContent).toContain('50%');
    expect(el().querySelectorAll('[role=slider]').length).toBe(2);

    await render('1', 'use-cases');
    expect(el().textContent).toContain('1 of 2 tasks completed');
  });

  it('keeps the page when moving between tabs', async () => {
    const harness = await RouterTestingHarness.create();
    const overview = await harness.navigateByUrl('/projects/1', ProjectDetailPage);
    const load = vi.spyOn(projects, 'get');

    for (const url of ['/projects/1/pitch', '/projects/1/use-cases', '/projects/1/adrs', '/projects/1']) {
      expect(await harness.navigateByUrl(url, ProjectDetailPage)).toBe(overview);
    }
    expect(load).not.toHaveBeenCalled();
  });

  it('keeps each section on its own screen', async () => {
    useCases.create(1, sampleUseCaseInput).subscribe();

    await render();
    expect(el().textContent).toContain('Hill chart');
    expect(el().textContent).not.toContain('Pay an invoice');
    expect(el().querySelector<HTMLElement>('app-adr-section')!.hidden).toBe(true);

    await render('1', 'adrs');
    expect(el().querySelector<HTMLElement>('app-adr-section')!.hidden).toBe(false);
    expect(el().textContent).not.toContain('Hill chart');
  });

  it('writes the pitch and counts the parts that are done', async () => {
    await render('1', 'pitch');
    expect(el().textContent).toContain('Pitch 0/4');
    [...el().querySelectorAll('button')].find((b) => b.textContent === 'Edit pitch')!.click();
    await fixture.whenStable();

    const all = el().querySelectorAll<HTMLTextAreaElement>('app-pitch-section textarea');
    all[3].value = '- No mobile app';
    all[3].dispatchEvent(new Event('input'));
    el().querySelector('app-pitch-section form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(projects.projects[0].pitch.noGos).toBe('- No mobile app');
    expect(el().querySelector('app-pitch-section form')).toBeNull();
    expect(el().querySelector('app-pitch-section li')?.textContent).toContain('No mobile app');
    expect(el().textContent).toContain('Pitch 1/4');
  });

  it('filters use cases by tag', async () => {
    useCases.create(1, { ...sampleUseCaseInput, tags: ['api'] }).subscribe();
    useCases.create(1, { ...sampleUseCaseInput, name: 'Refund' }).subscribe();
    await render('1', 'use-cases');

    el().querySelector<HTMLButtonElement>('app-tag-filter button')!.click();
    await fixture.whenStable();

    expect(el().textContent).toContain('Pay an invoice');
    expect(el().textContent).not.toContain('Refund');
  });

  describe('pitch lifecycle', () => {
    const buttons = () => [...el().querySelectorAll<HTMLButtonElement>('app-pitch-section button')];
    const button = (text: string) => buttons().find((b) => b.textContent?.trim() === text);
    const complete = { problem: 'P', solution: 'S', rabbitHoles: 'R', noGos: 'N' };

    it('pitches only a complete pitch', async () => {
      await render('1', 'pitch');
      expect(el().querySelector('h1')?.textContent).toContain('Shaping');
      expect(button('Pitch it')!.disabled).toBe(true);

      projects.projects[0] = { ...projects.projects[0], pitch: complete };
      await render('1', 'pitch');
      button('Pitch it')!.click();
      await fixture.whenStable();

      expect(projects.projects[0].pitchStatus).toBe('PITCHED');
      expect(el().querySelector('h1')?.textContent).toContain('Pitched');
      expect(button('Edit pitch')).toBeUndefined();
      expect(el().textContent).toContain('frozen');
    });

    it('suggests reshaping only when that move exists', async () => {
      projects.projects[0] = { ...projects.projects[0], pitch: complete, pitchStatus: 'PITCHED' };
      await render('1', 'pitch');
      expect(el().textContent).toContain('Move it back to shaping');

      projects.projects[0] = { ...projects.projects[0], pitchStatus: 'BET' };
      await render('1', 'pitch');
      expect(el().textContent).toContain('frozen');
      expect(el().textContent).not.toContain('Move it back to shaping');
    });

    it('lets the owner bet after confirming', async () => {
      projects.projects[0] = { ...projects.projects[0], pitch: complete, pitchStatus: 'PITCHED' };
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      await render('1', 'pitch');

      button('Bet on it')!.click();
      await fixture.whenStable();
      expect(projects.projects[0].pitchStatus).toBe('PITCHED');

      confirm.mockReturnValue(true);
      button('Bet on it')!.click();
      await fixture.whenStable();
      expect(projects.projects[0].pitchStatus).toBe('BET');
      expect(button('Mark as shipped')).toBeDefined();
    });

    it('does not offer an editor the owner decisions', async () => {
      projects.projects[0] = { ...projects.projects[0], role: 'EDITOR', pitch: complete, pitchStatus: 'PITCHED' };
      await render('1', 'pitch');

      expect(buttons().map((b) => b.textContent?.trim())).toEqual(['Back to shaping']);
    });

    it('freezes the appetite once pitched', async () => {
      projects.projects[0] = { ...projects.projects[0], pitchStatus: 'BET' };
      await render('1', 'use-cases');
      [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Edit')!.click();
      await fixture.whenStable();

      expect(el().querySelector<HTMLInputElement>('[formControlName=appetiteWeeks]')!.disabled).toBe(true);
    });
  });
});
