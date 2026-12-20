package com.mrp4sten.shapeup.domain.model;

import com.mrp4sten.shapeup.domain.exception.InvalidProjectException;

/**
 * The Shape Up pitch of a project, apart from the appetite, which the project already has.
 * Every part is optional so an idea can be shaped little by little; an empty text means "not written yet".
 */
public record Pitch(String problem, String solution, String rabbitHoles, String noGos) {

    public static final int MAX_TEXT_LENGTH = 10_000;
    public static final Pitch EMPTY = new Pitch("", "", "", "");

    public Pitch {
        problem = clean("problem", problem);
        solution = clean("solution", solution);
        rabbitHoles = clean("rabbitHoles", rabbitHoles);
        noGos = clean("noGos", noGos);
    }

    /** Every part is written: a pitch is not ready for the betting table before that. */
    public boolean isComplete() {
        return !problem.isEmpty() && !solution.isEmpty() && !rabbitHoles.isEmpty() && !noGos.isEmpty();
    }

    private static String clean(String field, String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        // Leading spaces are kept: they matter for nested Markdown lists
        String trimmed = value.stripTrailing();
        if (trimmed.length() > MAX_TEXT_LENGTH) {
            throw new InvalidProjectException(field + " must be at most " + MAX_TEXT_LENGTH + " characters");
        }
        return trimmed;
    }
}
