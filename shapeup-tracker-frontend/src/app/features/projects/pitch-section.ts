import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  PITCH_PARTS,
  PITCH_TEXT_MAX,
  Pitch,
  PitchMove,
  Project,
  ProjectRole,
  isPitchComplete,
  pitchMoves,
  pitchStatusInfo,
} from '../../core/models/project';
import { MarkdownText } from '../../shared/markdown-text';
import { PitchStatusBadge } from '../../shared/pitch-status-badge';

/** The Shape Up pitch of a project: read it, or write it part by part. Saving is left to the parent. */
@Component({
  selector: 'app-pitch-section',
  imports: [ReactiveFormsModule, MarkdownText, PitchStatusBadge],
  template: `
    <div class="mb-3 flex items-center justify-between gap-3">
      <div>
        <h2 class="flex items-center gap-2 text-lg font-semibold">
          Pitch <app-pitch-status-badge [status]="project().pitchStatus" />
        </h2>
        <p class="muted text-sm">Appetite: {{ project().appetiteWeeks }} {{ project().appetiteWeeks === 1 ? 'week' : 'weeks' }}</p>
      </div>
      @if (!editing()) {
        <div class="flex flex-wrap justify-end gap-2">
          @if (editable() && shaping()) {
            <button class="btn-secondary" type="button" (click)="edit()">Edit pitch</button>
          }
          @for (move of moves(); track move.to) {
            <button
              class="btn-primary"
              type="button"
              [disabled]="busy() || (move.to === 'PITCHED' && !complete())"
              [title]="move.to === 'PITCHED' && !complete() ? 'Write all four parts first' : pitchStatusInfo(move.to).description"
              (click)="moved.emit(move)"
            >{{ move.action }}</button>
          }
        </div>
      }
    </div>
    @if (!editing() && editable() && !shaping() && project().pitchStatus !== 'SHIPPED') {
      <p class="muted mb-3 text-xs">
        The pitch and appetite are frozen: they are what was pitched.
        @if (canReshape()) { Move it back to shaping to change them. }
      </p>
    }
    @if (!editing() && shaping() && moves().length > 0 && !complete()) {
      <p class="muted mb-3 text-xs">Write all four parts to pitch it.</p>
    }

    @if (editing()) {
      <form class="card space-y-3" [formGroup]="form" (ngSubmit)="submit()">
        @for (part of parts; track part.key) {
          <label class="block">
            <span class="label">{{ part.label }}</span>
            <span class="muted block text-xs">{{ part.hint }}</span>
            <textarea class="input" rows="5" [formControlName]="part.key" [maxlength]="max"></textarea>
          </label>
        }
        <p class="muted text-xs">Every part is optional. Use # for headings, - or 1. for lists.</p>
        <div class="flex gap-2">
          <button class="btn-primary" type="submit" [disabled]="busy()">Save pitch</button>
          <button class="btn-secondary" type="button" (click)="editing.set(false)">Cancel</button>
        </div>
      </form>
    } @else {
      <div class="space-y-3">
        @for (group of groups; track group.title) {
          <section class="card space-y-3">
            <h3 class="font-semibold">{{ group.title }}</h3>
            @for (part of group.parts; track part.key) {
              <div>
                @if (group.parts.length > 1) {
                  <h4 class="label">{{ part.label }}</h4>
                }
                @if (project().pitch[part.key]; as text) {
                  <app-markdown-text [text]="text" />
                } @else {
                  <p class="muted text-sm">Not defined yet. {{ part.hint }}</p>
                }
              </div>
            }
          </section>
        }
      </div>
    }
  `,
})
export class PitchSection {
  readonly project = input.required<Project>();
  readonly busy = input(false);
  /** False for viewers: the pitch is read-only. */
  readonly editable = input(true);
  /** Decides which lifecycle moves are offered (owners bet, shelve and ship). */
  readonly role = input<ProjectRole | null>(null);
  readonly saved = output<Pitch>();
  /** The user asked to move the pitch to another state. */
  readonly moved = output<PitchMove>();

  /** Public so the parent can close the form once the pitch is stored. */
  readonly editing = signal(false);

  protected readonly max = PITCH_TEXT_MAX;
  protected readonly pitchStatusInfo = pitchStatusInfo;
  protected readonly shaping = computed(() => this.project().pitchStatus === 'SHAPING');
  protected readonly complete = computed(() => isPitchComplete(this.project().pitch));
  protected readonly moves = computed(() => pitchMoves(this.project().pitchStatus, this.role()));
  /** A bet pitch cannot go back to shaping, so the page must not suggest it. */
  protected readonly canReshape = computed(() => this.moves().some((move) => move.to === 'SHAPING'));
  protected readonly parts = PITCH_PARTS;
  protected readonly groups = [
    { title: 'Problem', parts: PITCH_PARTS.filter((p) => p.key === 'problem') },
    { title: 'Solution', parts: PITCH_PARTS.filter((p) => p.key === 'solution') },
    { title: 'Risks and boundaries', parts: PITCH_PARTS.filter((p) => p.key === 'rabbitHoles' || p.key === 'noGos') },
  ];
  protected readonly form = inject(FormBuilder).nonNullable.group({ problem: '', solution: '', rabbitHoles: '', noGos: '' });

  protected edit() {
    this.form.setValue({ ...this.project().pitch });
    this.editing.set(true);
  }

  protected submit() {
    this.saved.emit(this.form.getRawValue());
  }
}
