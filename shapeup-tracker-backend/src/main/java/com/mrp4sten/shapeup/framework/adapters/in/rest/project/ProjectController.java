package com.mrp4sten.shapeup.framework.adapters.in.rest.project;

import com.mrp4sten.shapeup.application.ports.in.ProjectUseCase;
import com.mrp4sten.shapeup.domain.model.ProjectWithRole;
import com.mrp4sten.shapeup.framework.adapters.in.rest.RequestBodies;
import com.mrp4sten.shapeup.framework.adapters.in.rest.api.ProjectsApi;
import com.mrp4sten.shapeup.framework.adapters.in.rest.mapper.ProjectRestMapper;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.CreateProjectRequest;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.UpdateProjectRequest;
import com.mrp4sten.shapeup.domain.exception.InvalidDataException;
import com.mrp4sten.shapeup.domain.model.PitchStatus;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.PitchBody;
import com.mrp4sten.shapeup.framework.adapters.in.rest.model.PitchStatusRequest;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;
import lombok.RequiredArgsConstructor;

/** Implements the contract generated from src/main/openapi/openapi.yaml. */
@RequiredArgsConstructor
public class ProjectController implements ProjectsApi {

    private final ProjectUseCase projects;

    @Context
    UriInfo uriInfo;

    @Override
    public Response createProject(CreateProjectRequest request) {
        RequestBodies.require(request);
        ProjectWithRole created = projects.create(request.getName(), request.getAppetiteWeeks());
        return Response
                .created(uriInfo.getAbsolutePathBuilder().path(created.project().getId().toString()).build())
                .entity(ProjectRestMapper.toResponse(created))
                .build();
    }

    @Override
    public Response listProjects() {
        return Response.ok(projects.getAll().stream().map(ProjectRestMapper::toResponse).toList()).build();
    }

    @Override
    public Response getProject(Integer id) {
        return Response.ok(ProjectRestMapper.toResponse(projects.getById(id))).build();
    }

    @Override
    public Response updateProject(Integer id, UpdateProjectRequest request) {
        RequestBodies.require(request);
        return Response.ok(ProjectRestMapper.toResponse(
                projects.update(id, request.getName(), request.getAppetiteWeeks()))).build();
    }

    @Override
    public Response updateProjectPitch(Integer id, PitchBody request) {
        RequestBodies.require(request);
        return Response.ok(ProjectRestMapper.toResponse(
                projects.updatePitch(id, ProjectRestMapper.toPitch(request)))).build();
    }

    @Override
    public Response changePitchStatus(Integer id, PitchStatusRequest request) {
        RequestBodies.require(request);
        if (request.getStatus() == null) {
            throw new InvalidDataException("status is required");
        }
        PitchStatus status = PitchStatus.valueOf(request.getStatus().name());
        return Response.ok(ProjectRestMapper.toResponse(projects.changePitchStatus(id, status))).build();
    }

    @Override
    public Response deleteProject(Integer id) {
        projects.delete(id);
        return Response.noContent().build();
    }
}
