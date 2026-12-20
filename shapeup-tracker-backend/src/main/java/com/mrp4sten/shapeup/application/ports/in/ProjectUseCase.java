package com.mrp4sten.shapeup.application.ports.in;

import java.util.List;

import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.PitchStatus;
import com.mrp4sten.shapeup.domain.model.ProjectWithRole;

public interface ProjectUseCase {

    /** Creates the project with the current user as its owner. */
    ProjectWithRole create(String name, Integer appetiteWeeks);

    ProjectWithRole getById(Integer id);

    /** The projects the current user is a member of, ordered by id. */
    List<ProjectWithRole> getAll();

    ProjectWithRole update(Integer id, String name, Integer appetiteWeeks);

    /** Only while shaping. */
    ProjectWithRole updatePitch(Integer id, Pitch pitch);

    /** Moves the pitch to another state. Who may do it depends on the target state. */
    ProjectWithRole changePitchStatus(Integer id, PitchStatus status);

    void delete(Integer id);
}
