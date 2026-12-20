package com.mrp4sten.shapeup.framework.adapters.out.persistence;

import com.mrp4sten.shapeup.application.ports.out.ProjectRepositoryPort;
import com.mrp4sten.shapeup.domain.exception.ProjectNotFoundException;
import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.Project;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;

@ApplicationScoped
@RequiredArgsConstructor
public class ProjectPersistenceAdapter implements ProjectRepositoryPort {

    private static final long SECONDS_PER_WEEK = Duration.ofDays(7).toSeconds();

    private final ProjectPanacheRepository repository;

    @Override
    public Project save(Project project) {
        ProjectEntity entity = project.getId() == null
                ? new ProjectEntity()
                : repository.findByIdOptional(project.getId())
                        .orElseThrow(() -> new ProjectNotFoundException(project.getId()));

        entity.setName(project.getName());
        entity.setAppetite(Duration.ofDays(project.getAppetiteWeeks() * 7L));
        entity.setProblem(project.getPitch().problem());
        entity.setSolution(project.getPitch().solution());
        entity.setRabbitHoles(project.getPitch().rabbitHoles());
        entity.setNoGos(project.getPitch().noGos());
        entity.setPitchStatus(project.getPitchStatus());

        if (project.getId() == null) {
            repository.persist(entity);
        }
        // Flushing fills in the generated id and timestamps before they are mapped back
        repository.flush();
        return toDomain(entity);
    }

    @Override
    public Optional<Project> findById(Integer id) {
        return repository.findByIdOptional(id).map(ProjectPersistenceAdapter::toDomain);
    }

    @Override
    public List<Project> findAllByIds(Collection<Integer> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return repository.list("id in ?1", Sort.by("id"), ids).stream().map(ProjectPersistenceAdapter::toDomain).toList();
    }

    @Override
    public boolean deleteById(Integer id) {
        return repository.deleteById(id);
    }

    private static Project toDomain(ProjectEntity entity) {
        return Project.restore(
                entity.getId(),
                entity.getName(),
                toWeeks(entity.getAppetite()),
                new Pitch(entity.getProblem(), entity.getSolution(), entity.getRabbitHoles(), entity.getNoGos()),
                entity.getPitchStatus(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }

    /** Rounds up, because rows added outside the API may not be whole weeks. */
    private static int toWeeks(Duration appetite) {
        return Math.toIntExact(Math.ceilDiv(appetite.toSeconds(), SECONDS_PER_WEEK));
    }
}
