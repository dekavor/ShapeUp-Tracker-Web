package com.mrp4sten.shapeup.domain.model;

import java.util.Map;
import java.util.Set;

/**
 * Where a project's pitch is in the Shape Up lifecycle. It is a small state machine: only the moves listed in
 * {@link #canMoveTo} are allowed, so a pitch cannot, say, ship without having been bet on.
 *
 * <pre>
 * SHAPING ──pitch──▶ PITCHED ──bet──▶ BET ──ship──▶ SHIPPED
 *    ▲                 │  │
 *    └───withdraw──────┘  └──shelve──▶ SHELVED ──reshape──▶ SHAPING
 * </pre>
 */
public enum PitchStatus {
    /** The idea is being written. The only state in which the pitch and the appetite can change. */
    SHAPING,
    /** Finished and waiting for the betting table. */
    PITCHED,
    /** Someone with the last word decided to build it: the team works on its use cases and tasks. */
    BET,
    /** Built and released. Final. */
    SHIPPED,
    /** Not bet on for now. It can be shaped again later. */
    SHELVED;

    private static final Map<PitchStatus, Set<PitchStatus>> NEXT = Map.of(
            SHAPING, Set.of(PITCHED),
            PITCHED, Set.of(SHAPING, BET, SHELVED),
            BET, Set.of(SHIPPED),
            SHIPPED, Set.of(),
            SHELVED, Set.of(SHAPING));

    public boolean canMoveTo(PitchStatus next) {
        return NEXT.get(this).contains(next);
    }

    /**
     * What it takes to move a pitch into this state. Writing and pitching are editors' work; betting, shelving and
     * shipping are decisions about where the team's time goes, so they belong to owners.
     */
    public Permission permissionToEnter() {
        return switch (this) {
            case SHAPING, PITCHED -> Permission.EDIT;
            case BET, SHELVED, SHIPPED -> Permission.MANAGE;
        };
    }

    /** The pitch and appetite are what gets bet on, so they are frozen once the pitch leaves shaping. */
    public boolean allowsShaping() {
        return this == SHAPING;
    }
}
