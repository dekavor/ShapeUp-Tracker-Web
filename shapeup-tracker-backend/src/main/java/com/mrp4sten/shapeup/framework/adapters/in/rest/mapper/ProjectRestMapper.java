package com.mrp4sten.shapeup.framework.adapters.in.rest.mapper;

import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.Project;
import com.mrp4sten.shapeup.domain.model.ProjectWithRole;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.PitchBody;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.ErrorResponse;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.ProjectResponse;
import lombok.experimental.UtilityClass;

/** Maps the domain to the DTOs generated from the OpenAPI contract. */
@UtilityClass
public class ProjectRestMapper {

    public static ProjectResponse toResponse(ProjectWithRole projectWithRole) {
        Project project = projectWithRole.project();
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getAppetiteWeeks(),
                toBody(project.getPitch()),
                project.getCreatedAt(),
                project.getUpdatedAt(),
                MemberRestMapper.toContract(projectWithRole.role()),
                com.mrp4sten.shapeup.framework.adapters.in.rest.model.PitchStatus.fromValue(
                        project.getPitchStatus().name()));
    }

    public static Pitch toPitch(PitchBody body) {
        return new Pitch(body.getProblem(), body.getSolution(), body.getRabbitHoles(), body.getNoGos());
    }

    private static PitchBody toBody(Pitch pitch) {
        return new PitchBody()
                .problem(pitch.problem())
                .solution(pitch.solution())
                .rabbitHoles(pitch.rabbitHoles())
                .noGos(pitch.noGos());
    }

    public static ErrorResponse toError(String message) {
        return new ErrorResponse(message);
    }
}
