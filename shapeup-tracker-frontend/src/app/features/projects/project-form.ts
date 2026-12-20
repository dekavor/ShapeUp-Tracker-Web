import { Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PROJECT_LIMITS, Project, ProjectInput } from '../../core/models/project';

/** Presentational form: it validates and emits; the page decides what saving means. */
@Component({
  selector: 'app-project-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-3" novalidate>
      <label class="block">
        <span class="label">Name</span>
        <input class="input" formControlName="name" maxlength="100" />
        @if (showError('name')) {
          <p class="field-error">Name is required (up to {{ limits.nameMax }} characters).</p>
        }
      </label>
      <label class="block">
        <span class="label">Appetite (weeks)</span>
        <input class="input" type="number" formControlName="appetiteWeeks" />
        @if (form.controls.appetiteWeeks.disabled) {
          <p class="muted text-xs">Frozen: the pitch is no longer being shaped.</p>
        }
        @if (showError('appetiteWeeks')) {
          <p class="field-error">Between {{ limits.appetiteMin }} and {{ limits.appetiteMax }} weeks.</p>
        }
      </label>
      <div class="flex gap-2">
        <button class="btn-primary" type="submit" [disabled]="busy()">{{ initial() ? 'Save' : 'Create project' }}</button>
        @if (initial()) {
          <button class="btn-secondary" type="button" (click)="cancelled.emit()">Cancel</button>
        }
      </div>
    </form>
  `,
})
export class ProjectForm implements OnInit {
  readonly initial = input<Project | null>(null);
  readonly busy = input(false);
  readonly saved = output<ProjectInput>();
  readonly cancelled = output<void>();

  protected readonly limits = PROJECT_LIMITS;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(PROJECT_LIMITS.nameMax)]],
    appetiteWeeks: [
      PROJECT_LIMITS.appetiteDefault as number,
      [Validators.required, Validators.min(PROJECT_LIMITS.appetiteMin), Validators.max(PROJECT_LIMITS.appetiteMax)],
    ],
  });

  ngOnInit() {
    const initial = this.initial();
    if (initial) {
      this.form.setValue({ name: initial.name, appetiteWeeks: initial.appetiteWeeks });
      // The appetite is part of what gets bet on, so it only changes while the pitch is being shaped
      if (initial.pitchStatus !== 'SHAPING') {
        this.form.controls.appetiteWeeks.disable();
      }
    }
  }

  /** Called by the page after a successful save, so a failed save keeps what the user typed. */
  reset() {
    this.form.reset();
  }

  protected submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, appetiteWeeks } = this.form.getRawValue();
    this.saved.emit({ name: name.trim(), appetiteWeeks: Number(appetiteWeeks) });
  }

  protected showError(control: 'name' | 'appetiteWeeks') {
    const c = this.form.controls[control];
    return c.invalid && c.touched;
  }
}
