package com.mrp4sten.shapeup.application.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mrp4sten.shapeup.application.ports.in.UserUseCase;
import com.mrp4sten.shapeup.application.ports.out.CurrentUserPort;
import com.mrp4sten.shapeup.application.ports.out.ProjectMemberRepositoryPort;
import com.mrp4sten.shapeup.application.ports.out.ProjectRepositoryPort;
import com.mrp4sten.shapeup.application.ports.out.UseCaseRepositoryPort;
import com.mrp4sten.shapeup.domain.exception.AccessDeniedException;
import com.mrp4sten.shapeup.domain.exception.InvalidProjectException;
import com.mrp4sten.shapeup.domain.exception.ProjectNotFoundException;
import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.PitchStatus;
import com.mrp4sten.shapeup.domain.model.Project;
import com.mrp4sten.shapeup.domain.model.ProjectRole;
import com.mrp4sten.shapeup.domain.model.ProjectWithRole;
import com.mrp4sten.shapeup.domain.model.User;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Plain unit tests: the service is exercised through its ports, with no framework and no database. */
class ProjectServiceTest {

    private final ProjectRepositoryPort repository = mock(ProjectRepositoryPort.class);
    private final ProjectMemberRepositoryPort members = mock(ProjectMemberRepositoryPort.class);
    private final CurrentUserPort currentUser = mock(CurrentUserPort.class);
    private final UserUseCase users = mock(UserUseCase.class);
    private final ProjectService service = new ProjectService(
            repository, members, new ProjectAccess(members, mock(UseCaseRepositoryPort.class), currentUser), users);

    ProjectServiceTest() {
        when(currentUser.id()).thenReturn("alice");
        when(users.me()).thenReturn(new User("alice", "alice@example.com", "Alice"));
    }

    private static Project stored(int id, String name, int weeks) {
        return Project.restore(id, name, weeks, Pitch.EMPTY, PitchStatus.SHAPING, Instant.EPOCH, Instant.EPOCH);
    }

    /** Project {@code id} exists and alice has {@code role} in it. */
    private void member(int id, ProjectRole role) {
        when(repository.findById(id)).thenReturn(Optional.of(stored(id, "P" + id, 2)));
        when(members.findRole(id, "alice")).thenReturn(Optional.of(role));
    }

    @Test
    void createMakesTheCreatorItsOwner() {
        when(repository.save(any(Project.class)))
                .thenAnswer(call -> Project.restore(5, "Billing", 6, Pitch.EMPTY, PitchStatus.SHAPING, Instant.EPOCH, Instant.EPOCH));

        ProjectWithRole created = service.create("  Billing ", null);

        assertEquals("Billing", created.project().getName());
        assertEquals(ProjectRole.OWNER, created.role());
        verify(members).save(5, "alice", ProjectRole.OWNER);
    }

    @Test
    void createDoesNotSaveAnInvalidProject() {
        assertThrows(InvalidProjectException.class, () -> service.create(" ", 4));

        verify(repository, never()).save(any());
        verify(members, never()).save(any(), anyString(), any());
    }

    @Test
    void getByIdReturnsTheProjectWithTheUsersRole() {
        member(7, ProjectRole.VIEWER);

        ProjectWithRole found = service.getById(7);

        assertEquals(7, found.project().getId());
        assertEquals(ProjectRole.VIEWER, found.role());
    }

    @Test
    void nonMembersGet404EvenIfTheProjectExists() {
        when(repository.findById(7)).thenReturn(Optional.of(stored(7, "Bob's", 2)));

        assertThrows(ProjectNotFoundException.class, () -> service.getById(7));
        assertThrows(ProjectNotFoundException.class, () -> service.update(7, "Mine now", 4));
        assertThrows(ProjectNotFoundException.class, () -> service.delete(7));
        verify(repository, never()).save(any());
        verify(repository, never()).deleteById(any());
    }

    @Test
    void getAllReturnsTheProjectsTheUserBelongsTo() {
        when(members.findRolesOfUser("alice")).thenReturn(Map.of(1, ProjectRole.OWNER, 2, ProjectRole.VIEWER));
        when(repository.findAllByIds(Set.of(1, 2))).thenReturn(List.of(stored(1, "A", 2), stored(2, "B", 3)));

        List<ProjectWithRole> all = service.getAll();

        assertEquals(List.of(ProjectRole.OWNER, ProjectRole.VIEWER), all.stream().map(ProjectWithRole::role).toList());
    }

    @Test
    void editorsChangeTheProject() {
        member(1, ProjectRole.EDITOR);
        when(repository.save(any(Project.class))).thenAnswer(call -> call.getArgument(0));

        ProjectWithRole updated = service.update(1, "New", 8);

        assertEquals("New", updated.project().getName());
        assertEquals(8, updated.project().getAppetiteWeeks());
        assertEquals(ProjectRole.EDITOR, updated.role());
    }

    @Test
    void viewersCannotChangeTheProjectOrItsPitch() {
        member(1, ProjectRole.VIEWER);

        assertThrows(AccessDeniedException.class, () -> service.update(1, "New", 8));
        assertThrows(AccessDeniedException.class, () -> service.updatePitch(1, Pitch.EMPTY));
        verify(repository, never()).save(any());
    }

    @Test
    void onlyOwnersDeleteTheProject() {
        member(1, ProjectRole.EDITOR);
        assertThrows(AccessDeniedException.class, () -> service.delete(1));
        verify(repository, never()).deleteById(any());

        member(2, ProjectRole.OWNER);
        service.delete(2);
        verify(repository).deleteById(2);
    }

    @Test
    void writingThePitchKeepsTheRestOfTheProject() {
        member(1, ProjectRole.OWNER);
        when(repository.save(any(Project.class))).thenAnswer(call -> call.getArgument(0));

        Project updated = service.updatePitch(1, new Pitch("Slow", null, " ", "  - none  ")).project();

        assertEquals(new Pitch("Slow", "", "", "  - none"), updated.getPitch());
        assertEquals("P1", updated.getName());
    }
}
