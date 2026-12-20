package com.mrp4sten.shapeup.framework.adapters.out.persistence;

import jakarta.persistence.Column;
import com.mrp4sten.shapeup.domain.model.PitchStatus;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

@Entity
@Table(schema = "objects", name = "projects")
@Getter
@Setter
public class ProjectEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String name;

    @JdbcTypeCode(SqlTypes.INTERVAL_SECOND)
    @Column(nullable = false)
    private Duration appetite;

    @Column(nullable = false)
    private String problem;

    @Column(nullable = false)
    private String solution;

    @Column(name = "rabbit_holes", nullable = false)
    private String rabbitHoles;

    @Column(name = "no_gos", nullable = false)
    private String noGos;

    @Enumerated(EnumType.STRING)
    @Column(name = "pitch_status", nullable = false, length = 16)
    private PitchStatus pitchStatus;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
