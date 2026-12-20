package com.mrp4sten.shapeup.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.mrp4sten.shapeup.domain.exception.ConflictException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ProjectLifecycleTest {

    private static final Pitch COMPLETE = new Pitch("Problem", "Solution", "Rabbit holes", "No-gos");

    private static Project shaped() {
        Project project = Project.create("Billing", 6);
        project.writePitch(COMPLETE);
        return project;
    }

    @Test
    void aNewProjectIsBeingShaped() {
        assertEquals(PitchStatus.SHAPING, Project.create("Billing", 6).getPitchStatus());
    }

    @ParameterizedTest
    @CsvSource({
        "SHAPING, PITCHED, true", "SHAPING, BET, false",
        "PITCHED, SHAPING, true", "PITCHED, BET, true", "PITCHED, SHELVED, true", "PITCHED, SHIPPED, false",
        "BET, SHIPPED, true", "BET, SHAPING, false",
        "SHIPPED, SHAPING, false", "SHELVED, SHAPING, true", "SHELVED, BET, false"})
    void onlyTheListedMovesAreAllowed(PitchStatus from, PitchStatus to, boolean allowed) {
        assertEquals(allowed, from.canMoveTo(to));
    }

    @Test
    void betShelveAndShipNeedAnOwner() {
        assertEquals(Permission.EDIT, PitchStatus.PITCHED.permissionToEnter());
        assertEquals(Permission.EDIT, PitchStatus.SHAPING.permissionToEnter());
        assertEquals(Permission.MANAGE, PitchStatus.BET.permissionToEnter());
        assertEquals(Permission.MANAGE, PitchStatus.SHELVED.permissionToEnter());
        assertEquals(Permission.MANAGE, PitchStatus.SHIPPED.permissionToEnter());
    }

    @Test
    void followsTheWholeLifecycle() {
        Project project = shaped();

        project.moveTo(PitchStatus.PITCHED);
        project.moveTo(PitchStatus.BET);
        project.moveTo(PitchStatus.SHIPPED);

        assertEquals(PitchStatus.SHIPPED, project.getPitchStatus());
    }

    @Test
    void refusesAMoveThatSkipsAState() {
        Project project = shaped();

        assertThrows(ConflictException.class, () -> project.moveTo(PitchStatus.BET));
        assertEquals(PitchStatus.SHAPING, project.getPitchStatus());
    }

    @Test
    void anIncompletePitchCannotBePitched() {
        Project project = Project.create("Billing", 6);
        project.writePitch(new Pitch("Problem", "Solution", "", "No-gos"));

        assertFalse(project.getPitch().isComplete());
        assertThrows(ConflictException.class, () -> project.moveTo(PitchStatus.PITCHED));
    }

    @Test
    void thePitchAndAppetiteAreFrozenOutsideShaping() {
        Project project = shaped();
        project.moveTo(PitchStatus.PITCHED);

        assertThrows(ConflictException.class, () -> project.writePitch(Pitch.EMPTY));
        assertThrows(ConflictException.class, () -> project.update("Billing", 8));
        project.update("Billing v2", 6); // the name is not part of the bet
        assertEquals("Billing v2", project.getName());
        assertEquals(COMPLETE, project.getPitch());
    }

    @Test
    void withdrawingAPitchAllowsShapingAgain() {
        Project project = shaped();
        project.moveTo(PitchStatus.PITCHED);
        project.moveTo(PitchStatus.SHAPING);

        project.update("Billing", 8);
        assertTrue(project.getPitchStatus().allowsShaping());
        assertEquals(8, project.getAppetiteWeeks());
    }
}
