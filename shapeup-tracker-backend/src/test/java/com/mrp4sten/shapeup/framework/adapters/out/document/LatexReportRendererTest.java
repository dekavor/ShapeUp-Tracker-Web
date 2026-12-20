package com.mrp4sten.shapeup.framework.adapters.out.document;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.mrp4sten.shapeup.domain.model.Pitch;
import com.mrp4sten.shapeup.domain.model.PitchStatus;
import com.mrp4sten.shapeup.domain.model.Adr;
import com.mrp4sten.shapeup.domain.model.AdrStatus;
import com.mrp4sten.shapeup.domain.model.Project;
import com.mrp4sten.shapeup.domain.model.ProjectReport;
import com.mrp4sten.shapeup.domain.model.Task;
import com.mrp4sten.shapeup.domain.model.UseCase;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class LatexReportRendererTest {

    private final LatexReportRenderer renderer = new LatexReportRenderer();

    private static Project project(String name) {
        return Project.restore(1, name, 6, Pitch.EMPTY, PitchStatus.SHAPING, Instant.EPOCH, Instant.EPOCH);
    }

    @Test
    void escapesEverySpecialCharacter() {
        assertEquals("\\textbackslash{}input\\{x\\} 100\\% \\$ \\& \\# a\\_b \\textasciitilde{}\\textasciicircum{}",
                LatexReportRenderer.escape("\\input{x} 100% $ & # a_b ~^"));
    }

    @Test
    void keepsDoubleHyphens() {
        assertEquals("-{}-{}help", LatexReportRenderer.escape("--help"));
    }

    @Test
    void userTextCannotInjectCommands() {
        var details = UseCase.Details.of("\\input{/etc/passwd}", "a", "s", "l", "pre", "post", "line one\n\nline two", 4);
        var useCase = UseCase.restore(1, 1, details, Instant.EPOCH, Instant.EPOCH);

        String latex = renderer.render(new ProjectReport(project("P"),
                List.of(new ProjectReport.Section(useCase, List.of())), List.of()));

        assertFalse(latex.contains("\\input{"));
        assertTrue(latex.contains("{}line one\n\n{}line two"));
        assertTrue(latex.contains("No tasks yet."));
    }

    @Test
    void listsTasksWithTheirProgress() {
        var details = UseCase.Details.of("Pay", "a", "s", "l", "pre", "post", "flow", 4);
        var useCase = UseCase.restore(1, 1, details, Instant.EPOCH, Instant.EPOCH);
        var task = Task.restore(1, 1, "Build form", "Fields", new com.mrp4sten.shapeup.domain.model.User("ana-id", "ana@example.com", "Ana"), 40, "#3987e5", java.util.List.of(), Instant.EPOCH, Instant.EPOCH);

        String latex = renderer.render(new ProjectReport(project("Billing"),
                List.of(new ProjectReport.Section(useCase, List.of(task))), List.of()));

        assertTrue(latex.contains("\\section*{UC-{}1: Pay}"));
        assertTrue(latex.contains("{}\\textbf{T-{}1} Build form\\newline{\\small Fields} & Ana & 40\\% \\\\"));
        assertTrue(latex.contains("\\textbf{Estimated effort:} 4 h"));
    }

    @Test
    void documentsAdrsAndWhatSupersededThem() {
        var old = adr(10, 1, "Use #sessions", AdrStatus.SUPERSEDED, 11);
        var current = adr(11, 2, "Use tokens", AdrStatus.ACCEPTED, null);

        String latex = renderer.render(new ProjectReport(project("P"), List.of(), List.of(old, current)));

        assertTrue(latex.contains("\\part{Architecture decision records}"));
        assertTrue(latex.contains("\\section*{ADR-001: Use \\#sessions}"));
        assertTrue(latex.contains("{}Superseded by ADR-{}002"));
        assertTrue(latex.contains("{}Accepted"));
    }

    private static Adr adr(int id, int number, String title, AdrStatus status, Integer supersededById) {
        var details = Adr.Details.of(title, status, LocalDate.of(2026, 1, 15), "c", "d", "q", supersededById);
        return Adr.restore(id, 1, number, details, Instant.EPOCH, Instant.EPOCH);
    }

    @Test
    void handlesAProjectWithoutUseCases() {
        String latex = renderer.render(new ProjectReport(project("Empty"), List.of(), List.of()));

        assertTrue(latex.contains("no use cases yet"));
        assertTrue(latex.endsWith("\\end{document}\n"));
    }

    @Test
    void startsWithThePitchAndMarksWhatIsMissing() {
        var pitch = new Pitch("Invoices are late", "", "- tax \\input{x}", "  ");
        var project = Project.restore(1, "P", 6, pitch, PitchStatus.SHAPING, Instant.EPOCH, Instant.EPOCH);

        String latex = renderer.render(new ProjectReport(project, List.of(), List.of()));

        assertTrue(latex.contains("\\section*{Problem}\n{}Invoices are late"));
        assertTrue(latex.contains("\\section*{Solution}\n\\emph{Not defined yet.}"));
        assertTrue(latex.contains("\\subsection*{No-{}gos}") || latex.contains("\\subsection*{No-gos}"));
        assertTrue(latex.contains("\\begin{itemize}"));
        assertFalse(latex.contains("\\input{"));
    }
}
