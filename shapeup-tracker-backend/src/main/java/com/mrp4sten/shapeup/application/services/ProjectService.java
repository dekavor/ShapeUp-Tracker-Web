package com.mrp4sten.shapeup.application.services;

import java.util.List;
import java.util.Map;

import com.mrp4sten.shapeup.application.ports.in.ProjectUseCase;
import com.mrp4sten.shapeup.application.ports.in.UserUseCase;
import com.mrp4sten.shapeup.application.ports.out.ProjectMemberRepositoryPort;
import com.mrp4sten.shapeup.application.ports.out.ProjectRepositoryPort;
import com.mrp4sten.shapeup.domain.exception.ProjectNotFoundException;
import com.mrp4sten.shapeup.domain.model.Permission;
import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.PitchStatus;
import com.mrp4sten.shapeup.domain.model.Project;
import com.mrp4sten.shapeup.domain.model.ProjectRole;
import com.mrp4sten.shapeup.domain.model.ProjectWithRole;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;

@ApplicationScoped
@RequiredArgsConstructor
public class ProjectService implements ProjectUseCase {

    private final ProjectRepositoryPort repository;
    private final ProjectMemberRepositoryPort members;
    private final ProjectAccess access;
    private final UserUseCase users;

    /** One transaction: a project is never stored without its owner. */
    @Override
    @Transactional
    public ProjectWithRole create(String name, Integer appetiteWeeks) {
        Project project = Project.create(name, appetiteWeeks);
        // The membership points at the user's row, so make sure it exists first
        String userId = users.me().id();
        Project saved = repository.save(project);
        members.save(saved.getId(), userId, ProjectRole.OWNER);
        return new ProjectWithRole(saved, ProjectRole.OWNER);
    }

    @Override
    public ProjectWithRole getById(Integer id) {
        return load(id, Permission.READ);
    }

    @Override
    public List<ProjectWithRole> getAll() {
        // Two queries in total (roles, then projects), however many projects the user has
        Map<Integer, ProjectRole> roles = members.findRolesOfUser(users.me().id());
        return repository.findAllByIds(roles.keySet()).stream()
                .map(project -> new ProjectWithRole(project, roles.get(project.getId())))
                .toList();
    }

    @Override
    @Transactional
    public ProjectWithRole update(Integer id, String name, Integer appetiteWeeks) {
        ProjectWithRole current = load(id, Permission.EDIT);
        current.project().update(name, appetiteWeeks);
        return new ProjectWithRole(repository.save(current.project()), current.role());
    }

    @Override
    @Transactional
    public ProjectWithRole updatePitch(Integer id, Pitch pitch) {
        ProjectWithRole current = load(id, Permission.EDIT);
        current.project().writePitch(pitch);
        return new ProjectWithRole(repository.save(current.project()), current.role());
    }

    @Override
    @Transactional
    public ProjectWithRole changePitchStatus(Integer id, PitchStatus status) {
        ProjectWithRole current = load(id, status.permissionToEnter());
        current.project().moveTo(status);
        return new ProjectWithRole(repository.save(current.project()), current.role());
    }

    @Override
    @Transactional
    public void delete(Integer id) {
        load(id, Permission.MANAGE);
        repository.deleteById(id);
    }

    private ProjectWithRole load(Integer id, Permission permission) {
        ProjectRole role = access.require(id, permission);
        Project project = repository.findById(id).orElseThrow(() -> new ProjectNotFoundException(id));
        return new ProjectWithRole(project, role);
    }
}
