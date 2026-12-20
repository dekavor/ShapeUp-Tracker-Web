package com.mrp4sten.shapeup.domain.model;

import com.mrp4sten.shapeup.domain.exception.ConflictException;
import com.mrp4sten.shapeup.domain.exception.InvalidProjectException;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Project {

    public static final int DEFAULT_APPETITE_WEEKS = 6;
    public static final int MIN_APPETITE_WEEKS = 1;
    public static final int MAX_APPETITE_WEEKS = 52;
    public static final int MAX_NAME_LENGTH = 100;

    private final Integer id;
    private String name;
    private int appetiteWeeks;
    private Pitch pitch;
    private PitchStatus pitchStatus;
    private final Instant createdAt;
    private final Instant updatedAt;

    /**
     * Creates a new project. A null appetite falls back to the default. Who may use it is not part of the
     * project: it is decided by its members (see {@link ProjectMember}).
     */
    public static Project create(String name, Integer appetiteWeeks) {
        int weeks = appetiteWeeks == null ? DEFAULT_APPETITE_WEEKS : appetiteWeeks;
        return new Project(null, validName(name), validAppetite(weeks), Pitch.EMPTY, PitchStatus.SHAPING, null, null);
    }

    /** Rebuilds a project that is already stored, so the rules are not applied again. */
    public static Project restore(
            Integer id,
            String name,
            int appetiteWeeks,
            Pitch pitch,
            PitchStatus pitchStatus,
            Instant createdAt,
            Instant updatedAt) {
        return new Project(id, name, appetiteWeeks, pitch, pitchStatus, createdAt, updatedAt);
    }

    /** Replaces the editable fields. Both values are required; the appetite can only change while shaping. */
    public void update(String name, Integer appetiteWeeks) {
        if (appetiteWeeks == null) {
            throw new InvalidProjectException("appetiteWeeks is required");
        }
        String validatedName = validName(name);
        int validatedWeeks = validAppetite(appetiteWeeks);
        if (validatedWeeks != this.appetiteWeeks) {
            requireShaping("appetite");
        }
        this.appetiteWeeks = validatedWeeks;
        this.name = validatedName;
    }

    public void writePitch(Pitch pitch) {
        requireShaping("pitch");
        this.pitch = pitch;
    }

    /** Moves the pitch along its lifecycle (see {@link PitchStatus}). Only a complete pitch can be pitched. */
    public void moveTo(PitchStatus next) {
        if (!pitchStatus.canMoveTo(next)) {
            throw new ConflictException("A " + pitchStatus + " pitch cannot become " + next);
        }
        if (next == PitchStatus.PITCHED && !pitch.isComplete()) {
            throw new ConflictException("Write the problem, solution, rabbit holes and no-gos before pitching");
        }
        this.pitchStatus = next;
    }

    private void requireShaping(String what) {
        if (!pitchStatus.allowsShaping()) {
            throw new ConflictException(
                    "The " + what + " can only change while shaping; this pitch is " + pitchStatus);
        }
    }

    private static String validName(String name) {
        if (name == null || name.isBlank()) {
            throw new InvalidProjectException("name is required");
        }
        String trimmed = name.trim();
        if (trimmed.length() > MAX_NAME_LENGTH) {
            throw new InvalidProjectException("name must be at most " + MAX_NAME_LENGTH + " characters");
        }
        return trimmed;
    }

    private static int validAppetite(int weeks) {
        if (weeks < MIN_APPETITE_WEEKS || weeks > MAX_APPETITE_WEEKS) {
            throw new InvalidProjectException(
                    "appetiteWeeks must be between " + MIN_APPETITE_WEEKS + " and " + MAX_APPETITE_WEEKS);
        }
        return weeks;
    }
}
